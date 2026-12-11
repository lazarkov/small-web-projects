import { ultimateRuler, type Dataset } from './dataset';
import { isEnglish, LANG, LANGUAGES, t } from './i18n';
import type { ComponentMeta, Scale, Weights } from './types';

/**
 * One composite index over a set of components, CINC-style.
 *
 * TOTAL scale (the power index, and technology as capacity):
 *   every series becomes a country's share of that year's world total, a
 *   component is the mean of its series' shares, and the index is the weighted
 *   mean of the components, renormalised so a year sums to 1. Working in
 *   within-year shares is what makes the units irrelevant: military spending is
 *   in current pounds before 1914 and current dollars after, CoW energy is in
 *   coal-ton equivalents and the Energy Institute's in TWh, but a share of the
 *   world total in one year is dimensionless either way. It also means no
 *   value is ever compared across years, which those units could not support.
 *   Ruled territories roll up into their sovereign and are not ranked.
 *
 * PER-CAPITA scale (technology as sophistication):
 *   every series becomes a country's amount per person relative to the world
 *   average per person that year (1 = average). Components and the index are
 *   geometric means, so one runaway ratio - Iceland's internet hosts - cannot
 *   swamp everything else. No empire rollup: sophistication belongs to a
 *   place, and averaging Britain with India would describe neither.
 *
 * Missing data is handled per series: absent means unmeasured, so it drops out
 * and the remaining weights renormalise - a country measured on two components
 * is scored on those two, and the UI says so. Series in `zeroIfAbsent` (nuclear
 * warheads) treat absence as a true zero instead.
 */

/** Floor for per-capita ratios, so "has none" stays finite under a log. */
const RATIO_FLOOR = 0.01;
/** Per-capita rankings skip microstates, which lead almost every per-person list. */
const MIN_RANKED_POP = 1000; // thousands

export interface IndexModelOptions {
  label: string;
  scale: Scale;
  components: ComponentMeta[];
  /** Series whose absence means zero rather than unmeasured. */
  zeroIfAbsent?: ReadonlySet<string>;
  /** Components fed by another model's scores instead of by series. */
  external?: Record<string, IndexModel>;
  /** Which quality array marks this index's estimated values. */
  qualityKey: 'quality' | 'techQuality';
  /** Display names for series, for the detail panel. */
  seriesLabels?: Record<string, string>;
  /**
   * Per series, the population series to divide by on the per-capita scale,
   * where the source counts different ground from today's country. Falls back
   * to modern population in years the matching series is absent.
   */
  denominators?: Record<string, string>;
}

export class IndexModel {
  readonly label: string;
  readonly scale: Scale;
  readonly components: ComponentMeta[];
  /** Components with any measured data, per year. Refreshed by recompute(). */
  activeByYear: string[][];

  /** Per component: within-year share (total) or ratio to average (per capita). */
  private readonly compValue = new Map<string, Float32Array>();
  /** Per series: the scored raw value (empire-aggregated on the total scale). */
  private readonly seriesValue = new Map<string, Float64Array>();
  /** Per series: the share or ratio derived from it. */
  private readonly seriesScore = new Map<string, Float32Array>();
  private readonly ownActive: string[][];
  private readonly scores: Float32Array;

  constructor(
    private readonly ds: Dataset,
    private readonly opts: IndexModelOptions
  ) {
    this.label = opts.label;
    this.scale = opts.scale;
    this.components = opts.components;
    const { Y, N } = ds;
    this.scores = new Float32Array(Y * N);
    this.ownActive = Array.from({ length: Y }, () => []);
    this.activeByYear = this.ownActive;

    for (const comp of this.components) {
      if (opts.external?.[comp.key]) continue;
      for (const key of comp.series) this.scoreSeries(key);

      // A component is the mean (total) or geometric mean (per capita) of its
      // series that are present for that country in that year.
      const out = new Float32Array(Y * N).fill(Number.NaN);
      const parts = comp.series.map((k) => this.seriesScore.get(k)!);
      for (let i = 0; i < Y * N; i++) {
        let acc = 0;
        let n = 0;
        for (const p of parts) {
          const v = p[i];
          if (Number.isNaN(v)) continue;
          acc += this.scale === 'total' ? v : Math.log(Math.max(RATIO_FLOOR, v));
          n++;
        }
        if (n) out[i] = this.scale === 'total' ? acc / n : Math.exp(acc / n);
      }
      this.compValue.set(comp.key, out);

      for (let y = 0; y < Y; y++) {
        const base = y * N;
        for (let n = 0; n < N; n++) {
          if (!Number.isNaN(out[base + n])) {
            this.ownActive[y].push(comp.key);
            break;
          }
        }
      }
    }
  }

  private scoreSeries(key: string): void {
    if (this.seriesScore.has(key)) return;
    const { ds } = this;
    const { Y, N } = ds;
    const own = ds.series(key);
    const values = new Float64Array(Y * N).fill(Number.NaN);
    const scores = new Float32Array(Y * N).fill(Number.NaN);
    const zero = this.opts.zeroIfAbsent?.has(key) ?? false;

    if (this.scale === 'total') {
      const agg = new Float64Array(N);
      const present = new Uint8Array(N);
      for (let y = 0; y < Y; y++) {
        const base = y * N;
        agg.fill(0);
        present.fill(0);
        // A sovereign's own capability...
        for (let n = 0; n < N; n++) {
          if (ds.sovereign[base + n] !== 1) continue;
          const v = own[base + n];
          if (Number.isNaN(v)) continue;
          agg[n] += v;
          present[n] = 1;
        }
        // ...plus everything it ruled that year.
        const pairs = ds.rollup[y];
        for (let k = 0; k < pairs.length; k += 2) {
          const v = own[base + pairs[k]];
          if (Number.isNaN(v)) continue;
          agg[pairs[k + 1]] += v;
          present[pairs[k + 1]] = 1;
        }
        let total = 0;
        for (let n = 0; n < N; n++) if (present[n] && agg[n] > 0) total += agg[n];
        if (total <= 0) continue;
        for (let n = 0; n < N; n++) {
          if (ds.sovereign[base + n] !== 1) continue; // ruled: scored via its ruler
          if (present[n]) {
            values[base + n] = agg[n];
            scores[base + n] = agg[n] / total;
          } else if (zero) {
            values[base + n] = 0;
            scores[base + n] = 0;
          }
        }
      }
    } else {
      const modern = ds.series('pop');
      const matched = this.opts.denominators?.[key]
        ? ds.series(this.opts.denominators[key])
        : null;
      const popAt = (i: number): number =>
        matched && matched[i] > 0 ? matched[i] : modern[i];
      for (let y = 0; y < Y; y++) {
        const base = y * N;
        let sum = 0;
        let people = 0;
        for (let n = 0; n < N; n++) {
          const v = own[base + n];
          const p = popAt(base + n);
          if (Number.isNaN(v) || !(p > 0)) continue;
          sum += v;
          people += p;
        }
        if (!(sum > 0) || !(people > 0)) continue;
        const average = sum / people;
        for (let n = 0; n < N; n++) {
          const v = own[base + n];
          const p = popAt(base + n);
          if (Number.isNaN(v) || !(p > 0)) continue;
          values[base + n] = v;
          scores[base + n] = v / p / average;
        }
      }
    }
    this.seriesValue.set(key, values);
    this.seriesScore.set(key, scores);
  }

  /** Recompute the weighted index. Call whenever weights change. */
  recompute(weights: Weights): void {
    const { Y, N } = this.ds;
    const ext = this.opts.external ?? {};
    const extKeys = Object.keys(ext);

    // External components are active wherever their source scored anything.
    this.activeByYear = this.ownActive.map((own, y) => {
      const extra = extKeys.filter((k) => ext[k].hasScores(y));
      return extra.length ? [...own, ...extra] : own;
    });

    for (let y = 0; y < Y; y++) {
      const active = this.activeByYear[y].filter((k) => weights[k] > 0);
      const base = y * N;
      if (active.length === 0) {
        this.scores.fill(0, base, base + N);
        continue;
      }
      const arrays = active.map((k) => ext[k]?.scores ?? this.compValue.get(k)!);
      const w = active.map((k) => weights[k]);

      let yearSum = 0;
      for (let n = 0; n < N; n++) {
        let acc = 0;
        let wsum = 0;
        let measured = 0;
        for (let c = 0; c < arrays.length; c++) {
          const v = arrays[c][base + n];
          if (Number.isNaN(v)) continue;
          measured++;
          // External sources are already shares; ruled entities carry 0 there.
          if (ext[active[c]] && !(this.ds.sovereign[base + n] === 1)) continue;
          acc += this.scale === 'total' ? w[c] * v : w[c] * Math.log(Math.max(RATIO_FLOOR, v));
          wsum += w[c];
        }
        // Per capita, a country needs at least half of the year's indicators:
        // scored on urbanisation alone, 1850 Iraq ranked above Germany.
        const thin = this.scale === 'perCapita' && measured * 2 < arrays.length;
        const v = wsum > 0 && !thin
          ? (this.scale === 'total' ? acc / wsum : Math.exp(acc / wsum))
          : 0;
        this.scores[base + n] = v;
        yearSum += v;
      }
      // Renormalise so a year's scores read as shares of the world.
      if (this.scale === 'total' && yearSum > 0) {
        for (let n = 0; n < N; n++) this.scores[base + n] /= yearSum;
      }
    }
  }

  private hasScores(y: number): boolean {
    const { N } = this.ds;
    for (let n = 0; n < N; n++) if (this.scores[y * N + n] > 0) return true;
    return false;
  }

  // ------------------------------------------------------------------ reads

  /** The index feeding a component, for components that are another index. */
  externalModel(key: string): IndexModel | undefined {
    return this.opts.external?.[key];
  }

  get years(): number[] {
    return this.ds.years;
  }

  yearIndex(year: number): number {
    return this.ds.yearIndex(year);
  }

  name(id: string, yearIdx?: number): string {
    return this.ds.name(id, yearIdx);
  }

  flag(id: string, yearIdx: number): string | null {
    return this.ds.flag(id, yearIdx);
  }

  quality(id: string, yearIdx: number): number {
    return this.ds.data.entities[id]?.[this.opts.qualityKey]?.[yearIdx] ?? 0;
  }

  score(id: string, yearIdx: number): number {
    const n = this.ds.idIndex.get(id);
    return n === undefined ? 0 : this.scores[yearIdx * this.ds.N + n];
  }

  /** Full history for one entity, for sparklines. */
  history(id: string): Float32Array {
    const n = this.ds.idIndex.get(id);
    const out = new Float32Array(this.ds.Y);
    if (n === undefined) return out;
    for (let y = 0; y < this.ds.Y; y++) out[y] = this.scores[y * this.ds.N + n];
    return out;
  }

  /** Share (total) or ratio to world average (per capita) for one component. */
  componentValue(id: string, comp: string, yearIdx: number): number {
    const n = this.ds.idIndex.get(id);
    if (n === undefined) return Number.NaN;
    const ext = this.opts.external?.[comp];
    if (ext) {
      const v = ext.score(id, yearIdx);
      return this.ds.sovereign[yearIdx * this.ds.N + n] === 1 && v > 0 ? v : Number.NaN;
    }
    return this.compValue.get(comp)?.[yearIdx * this.ds.N + n] ?? Number.NaN;
  }

  /** The value actually scored for one series: empire-aggregated on the total scale. */
  seriesRaw(id: string, key: string, yearIdx: number): number | null {
    const n = this.ds.idIndex.get(id);
    if (n === undefined) return null;
    const v = this.seriesValue.get(key)?.[yearIdx * this.ds.N + n];
    return v === undefined || Number.isNaN(v) ? null : v;
  }

  /** Labels of the series measured for this component, country and year. */
  measuredSeries(id: string, comp: ComponentMeta, yearIdx: number): string[] {
    const n = this.ds.idIndex.get(id);
    if (n === undefined) return [];
    return comp.series
      .filter((k) => !Number.isNaN(this.seriesScore.get(k)?.[yearIdx * this.ds.N + n] ?? Number.NaN))
      .map((k) => this.opts.seriesLabels?.[k] ?? k);
  }

  /** Components a country is actually measured on in a year. */
  measuredOn(id: string, yearIdx: number): string[] {
    return this.activeByYear[yearIdx].filter(
      (k) => !Number.isNaN(this.componentValue(id, k, yearIdx))
    );
  }

  /** Number of territories whose capability rolls into this entity. */
  subjects(id: string, yearIdx: number): number {
    if (this.scale !== 'total') return 0;
    const n = this.ds.idIndex.get(id);
    return n === undefined ? 0 : this.ds.subjectCount[yearIdx * this.ds.N + n];
  }

  /** Ranked entities for a year, strongest first, zero scores dropped. */
  ranking(yearIdx: number): { id: string; score: number }[] {
    const { N } = this.ds;
    const base = yearIdx * N;
    const pop = this.scale === 'perCapita' ? this.ds.series('pop') : null;
    const rows: { id: string; score: number }[] = [];
    for (let n = 0; n < N; n++) {
      const s = this.scores[base + n];
      if (!(s > 0)) continue;
      if (pop && !(pop[base + n] >= MIN_RANKED_POP)) continue;
      rows.push({ id: this.ds.ids[n], score: s });
    }
    rows.sort((a, b) => b.score - a.score);
    return rows;
  }

  /**
   * Which entity's score paints `territory` in `year`.
   *
   * On the total scale this is the sovereign at the top of the chain of rule -
   * the same entity the territory's capability was rolled into, so the colour
   * on the ground and the number in the ranking are always the same figure.
   * Per capita, every territory speaks for itself.
   */
  ownerOf(territory: string, year: number): string | null {
    const yi = this.yearIndex(year);
    if (this.scale === 'perCapita') return this.score(territory, yi) > 0 ? territory : null;
    const top = ultimateRuler(this.ds.territories, territory, year);
    if (this.score(top, yi) > 0) return top;
    if (this.score(territory, yi) > 0) return territory;
    return top === territory ? null : top;
  }

  /** Position on the colour ramp, 0..1, given the year's strongest score. */
  rampPosition(score: number, max: number): number {
    if (!(score > 0) || !(max > 0)) return 0;
    if (this.scale === 'total') {
      // sqrt eases the ramp: without it a single hegemon flattens everyone
      // else into the darkest two steps.
      return Math.sqrt(score / max);
    }
    // Per-capita ratios span orders of magnitude, so the ramp is logarithmic
    // over the two decades below the year's leader.
    return Math.max(0, 1 + Math.log10(score / max) / 2);
  }

  /** The score as people read it: "12.3%" or "2.4×". */
  format(score: number): string {
    return this.scale === 'total' ? fmtShare(score) : fmtRatio(score);
  }

  /** Phrase completing "<value> ..." for the score. */
  get scoreNoun(): string {
    return this.scale === 'total'
      ? t('of world {label}', { label: this.label })
      : t('the world average per person');
  }
}

/** Other languages write their own decimals (and percent signs): "12,3 %". */
const LOCALE = isEnglish ? 'en-US' : LANGUAGES.find((l) => l.code === LANG)!.tags[0];
const fixed1 = (v: number): string =>
  isEnglish ? v.toFixed(1) : v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pct1 = (v: number): string =>
  isEnglish ? `${(v * 100).toFixed(1)}%` : v.toLocaleString(LOCALE, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function fmtShare(v: number): string {
  if (!(v > 0)) return '—';
  if (v < 0.001) return `<${pct1(0.001)}`;
  return pct1(v);
}

export function fmtRatio(v: number): string {
  if (!(v > 0)) return '—';
  if (v < 0.1) return `<${fixed1(0.1)}×`;
  return v < 10 ? `${fixed1(v)}×` : `${Math.round(v)}×`;
}

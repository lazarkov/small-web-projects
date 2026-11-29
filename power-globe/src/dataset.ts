import type { MetricsFile, TerritoryRow } from './types';

/**
 * Everything the indexes share: the year axis, the entity list, every source
 * series expanded to a dense year x entity array, and who ruled whom.
 */

export interface TerritoryIndex {
  map: Map<string, { ruler: string; from: number; to: number; span: number }[]>;
}

export function buildTerritoryIndex(rows: TerritoryRow[]): TerritoryIndex {
  const map = new Map<string, { ruler: string; from: number; to: number; span: number }[]>();
  for (const [territory, ruler, from, to] of rows) {
    let list = map.get(territory);
    if (!list) map.set(territory, (list = []));
    list.push({ ruler, from, to, span: to - from });
  }
  // Shortest span first so a brief occupation beats a long colonial span.
  for (const list of map.values()) list.sort((a, b) => a.span - b.span);
  return { map };
}

/** The power that controlled `territory` in `year`, or null if self-ruled. */
export function rulerOf(index: TerritoryIndex, territory: string, year: number): string | null {
  const rows = index.map.get(territory);
  if (!rows) return null;
  for (const r of rows) if (year >= r.from && year <= r.to) return r.ruler;
  return null;
}

/**
 * Follow the chain of rule to the sovereign at the top.
 *
 * Rule nests: South West Africa was held by South Africa while South Africa was
 * itself held by Britain, so one hop would credit Namibia to a dependency. The
 * hop limit also guards against a cycle slipping into the territory table.
 */
export function ultimateRuler(index: TerritoryIndex, territory: string, year: number): string {
  let current = territory;
  for (let hop = 0; hop < 6; hop++) {
    const next = rulerOf(index, current, year);
    if (!next || next === current) return current;
    current = next;
  }
  return current;
}

export class Dataset {
  readonly years: number[];
  readonly ids: string[];
  readonly idIndex = new Map<string, number>();
  readonly territories: TerritoryIndex;
  readonly Y: number;
  readonly N: number;

  /** 1 where an entity rules itself in that year, 0 where another power does. */
  readonly sovereign: Uint8Array;
  /** How many territories roll up into this entity in that year. */
  readonly subjectCount: Uint16Array;
  /** Per year, flat [subject, ruler, subject, ruler, ...] entity-index pairs. */
  readonly rollup: number[][];

  private readonly denseCache = new Map<string, Float64Array>();
  private readonly nameRows = new Map<string, [string, number, number][]>();
  private readonly flagRows = new Map<string, [string, number, number][]>();

  constructor(readonly data: MetricsFile) {
    this.years = Array.from(
      { length: data.yearMax - data.yearMin + 1 },
      (_, i) => data.yearMin + i
    );
    this.ids = Object.keys(data.entities).sort();
    this.ids.forEach((id, i) => this.idIndex.set(id, i));
    this.territories = buildTerritoryIndex(data.territories);
    for (const [table, rows] of [
      [this.nameRows, data.names],
      [this.flagRows, data.flags],
    ] as const) {
      for (const [iso, value, from, to] of rows) {
        let list = table.get(iso);
        if (!list) table.set(iso, (list = []));
        list.push([value, from, to]);
      }
    }
    this.Y = this.years.length;
    this.N = this.ids.length;

    // A ruled territory's capability is credited to its ruler, not scored
    // separately - otherwise British India would appear in the 1900 ranking as
    // an independent power while its ground is painted as Britain's.
    const { Y, N } = this;
    this.sovereign = new Uint8Array(Y * N);
    this.subjectCount = new Uint16Array(Y * N);
    this.rollup = Array.from({ length: Y }, () => []);
    for (let y = 0; y < Y; y++) {
      for (let n = 0; n < N; n++) {
        const id = this.ids[n];
        const top = ultimateRuler(this.territories, id, this.years[y]);
        const ri = top === id ? undefined : this.idIndex.get(top);
        // A ruler we carry no series for cannot absorb anything, so the
        // territory keeps its own capability rather than having it disappear.
        this.sovereign[y * N + n] = ri === undefined ? 1 : 0;
        if (ri !== undefined) {
          this.rollup[y].push(n, ri);
          this.subjectCount[y * N + ri]++;
        }
      }
    }
  }

  yearIndex(year: number): number {
    return Math.min(this.Y - 1, Math.max(0, year - this.data.yearMin));
  }

  /** What the entity was called in a year: "Mughal Empire" in 1700, not India. */
  name(id: string, yearIdx?: number): string {
    if (yearIdx !== undefined) {
      const year = this.years[yearIdx];
      for (const [name, from, to] of this.nameRows.get(id) ?? []) {
        if (year >= from && year <= to) return name;
      }
    }
    return this.data.entities[id]?.name ?? id;
  }

  /**
   * The flag the entity flew in a year, or null. States with a curated flag
   * history show nothing outside it - Italy before 1861 had no national flag -
   * and everything else shows its modern flag.
   */
  flag(id: string, yearIdx: number): string | null {
    const rows = this.flagRows.get(id);
    if (!rows) return this.data.flagDefault[id] ?? null;
    const year = this.years[yearIdx];
    for (const [path, from, to] of rows) if (year >= from && year <= to) return path;
    return null;
  }

  /**
   * One series as a dense [year * N + entity] array, NaN where unmeasured.
   * Series ship trimmed to [firstYearIndex, ...values] to keep the file small.
   */
  series(key: string): Float64Array {
    let arr = this.denseCache.get(key);
    if (arr) return arr;
    const { Y, N } = this;
    arr = new Float64Array(Y * N).fill(Number.NaN);
    for (let n = 0; n < N; n++) {
      const s = this.data.entities[this.ids[n]].series[key];
      if (!s) continue;
      const start = s[0] as number;
      for (let k = 1; k < s.length; k++) {
        const v = s[k];
        if (v != null) arr[(start + k - 1) * N + n] = v;
      }
    }
    this.denseCache.set(key, arr);
    return arr;
  }
}

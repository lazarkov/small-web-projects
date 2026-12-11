import { isEnglish, LANG, LANGUAGES, num, t } from './i18n';
import { fmtShare, type IndexModel } from './index-model';
import { INK, POWER_RED, sequential } from './palette';
import type { ComponentKey } from './types';

/** The index's line wears the map's own hue, so it reads as the same measure. */
const INDEX_LINE = POWER_RED;

const UNIT_FORMATTERS: Record<ComponentKey, (v: number) => string> = {
  // Stored in millions of 2011 international dollars.
  gdp: (v) => money(v * 1e6),
  // Stored in thousands of people.
  pop: (v) => count(v * 1e3),
  exports: (v) => money(v * 1e6),
  nukes: (v) => t('{n} warheads', { n: whole(v) }),
  // Stored in thousands of personnel.
  milper: (v) => t('{n} personnel', { n: count(v * 1e3) }),
  // Stored in thousands of the year's current currency.
  milex: (v) => t('{n} (current)', { n: money(v * 1e3, '') }),
};

const LOCALE = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
/** Fixed decimals (English exactly as toFixed writes them; other languages their own way). */
const fixed = (v: number, d: number): string =>
  isEnglish ? v.toFixed(d) : v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
/** A whole number with grouping (English as the browser groups it, as before). */
const whole = (v: number): string => (isEnglish ? Math.round(v).toLocaleString() : num(Math.round(v)));

function money(v: number, prefix = '$'): string {
  const a = Math.abs(v);
  const usd = prefix === '$';
  if (a >= 1e12) return usd ? t('${n}T', { n: fixed(v / 1e12, 2) }) : t('{n}T', { n: fixed(v / 1e12, 2) });
  if (a >= 1e9) return usd ? t('${n}B', { n: fixed(v / 1e9, 1) }) : t('{n}B', { n: fixed(v / 1e9, 1) });
  if (a >= 1e6) return usd ? t('${n}M', { n: fixed(v / 1e6, 1) }) : t('{n}M', { n: fixed(v / 1e6, 1) });
  return `${prefix}${whole(v)}`;
}

function count(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return t('{n}bn', { n: fixed(v / 1e9, 2) });
  if (a >= 1e6) return t('{n}m', { n: fixed(v / 1e6, 1) });
  if (a >= 1e3) return t('{n}k', { n: fixed(v / 1e3, 0) });
  return whole(v);
}

export const QUALITY_LABEL: Record<number, string> = {
  0: t('no data'),
  1: t('observed'),
  2: t('interpolated between observations'),
  3: t('carried forward from the last observation'),
};
/** The detail note's sentence for a value's quality. */
const QUALITY_NOTE: Record<number, string> = {
  2: t('Values interpolated between observations.'),
  3: t('Values carried forward from the last observation.'),
};

/**
 * The flag a state flew that year. An empty frame stands in when there is none
 * (Italy before 1861 had no national flag) so names stay aligned.
 */
export function flagEl(model: IndexModel, id: string, yearIdx: number, size = 'sm'): HTMLElement {
  const src = model.flag(id, yearIdx);
  if (!src) {
    const blank = document.createElement('span');
    blank.className = `flag flag-${size} flag-none`;
    blank.setAttribute('aria-hidden', 'true');
    return blank;
  }
  const img = document.createElement('img');
  img.className = `flag flag-${size}`;
  img.src = src;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  return img;
}

// ---------------------------------------------------------------------------
// Ranked list
// ---------------------------------------------------------------------------

export interface RankingOptions {
  model: IndexModel;
  yearIdx: number;
  year: number;
  limit: number;
  selected: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

/**
 * Ranked bar list. One hue per the sequential ramp, matched to the globe so the
 * list doubles as the map's legend; the value is directly labelled on every
 * row, which is also the relief channel for the darker ramp steps.
 */
export function renderRanking(host: HTMLOListElement, opts: RankingOptions): void {
  const { model, yearIdx, year, limit, selected } = opts;
  const rows = model.ranking(yearIdx).slice(0, limit);
  host.replaceChildren();

  if (rows.length === 0) {
    const li = document.createElement('li');
    li.className = 'rank-empire';
    li.textContent = t('No country is measured in this year.');
    host.append(li);
    return;
  }

  const max = rows[0].score;

  rows.forEach((row, i) => {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rank-row';
    if (row.id === selected) btn.setAttribute('aria-current', 'true');

    const ord = document.createElement('span');
    ord.className = 'rank-ord';
    ord.textContent = String(i + 1);

    const main = document.createElement('span');
    main.className = 'rank-main';
    const name = document.createElement('span');
    name.className = 'rank-name';
    name.textContent = model.name(row.id, yearIdx);
    const bar = document.createElement('span');
    bar.className = 'rank-bar';
    bar.style.width = `${Math.max(2, (row.score / max) * 100)}%`;
    bar.style.background = sequential(model.rampPosition(row.score, max));
    main.append(name, bar);

    const value = document.createElement('span');
    value.className = 'rank-value';
    value.textContent = model.format(row.score);

    btn.append(ord, flagEl(model, row.id, yearIdx), main, value);
    btn.addEventListener('click', () => opts.onSelect(row.id));
    btn.addEventListener('pointerenter', () => opts.onHover(row.id));
    btn.addEventListener('pointerleave', () => opts.onHover(null));
    btn.title = t('{name} in {year}: {score} {noun}', { name: model.name(row.id, yearIdx), year, score: model.format(row.score), noun: model.scoreNoun });
    li.append(btn);
    host.append(li);
  });
}

// ---------------------------------------------------------------------------
// Country detail
// ---------------------------------------------------------------------------

export interface DetailOptions {
  model: IndexModel;
  id: string;
  year: number;
  yearIdx: number;
  /** Territory the user clicked, when it differs from the ruling power. */
  viaTerritory?: string | null;
}

export function renderDetail(host: HTMLElement, opts: DetailOptions): void {
  const { model, id, year, yearIdx } = opts;
  const score = model.score(id, yearIdx);
  const ranking = model.ranking(yearIdx);
  const rank = ranking.findIndex((r) => r.id === id) + 1;
  const measured = new Set(model.measuredOn(id, yearIdx));
  const quality = model.quality(id, yearIdx);

  const frag = document.createDocumentFragment();

  const name = document.createElement('p');
  name.className = 'detail-name';
  name.append(flagEl(model, id, yearIdx, 'md'), document.createTextNode(model.name(id, yearIdx)));
  frag.append(name);

  if (opts.viaTerritory && opts.viaTerritory !== id) {
    const via = document.createElement('p');
    via.className = 'rank-empire';
    via.textContent = t('Ruling {name} in {year}', { name: model.name(opts.viaTerritory, yearIdx), year });
    frag.append(via);
  }

  const value = document.createElement('p');
  value.className = 'detail-score';
  value.textContent = model.format(score);
  frag.append(value);

  const sub = document.createElement('p');
  sub.className = 'detail-sub';
  sub.textContent = score > 0
    ? rank > 0
      ? t('{noun} in {year} · rank {rank} of {total}', { noun: model.scoreNoun, year, rank, total: ranking.length })
      : t('{noun} in {year}', { noun: model.scoreNoun, year })
    : t('not measured in {year}', { year });
  frag.append(sub);

  // Component breakdown. Rows the country is not measured on are kept visible
  // and marked, rather than hidden, so a thin basis is obvious. Power
  // components show the figure actually scored - for an empire that includes
  // its territories, said plainly below the table. Composite components show
  // which of their series were measured instead, since those have no one unit.
  const table = document.createElement('table');
  table.className = 'breakdown';
  const tbody = document.createElement('tbody');
  for (const comp of model.components) {
    const active = model.activeByYear[yearIdx].includes(comp.key);
    const tr = document.createElement('tr');
    if (!measured.has(comp.key)) tr.classList.add('absent');

    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = comp.label;

    const detail = document.createElement('td');
    if (!active) {
      detail.textContent = t('not yet measured');
    } else if (comp.series.length === 1 && UNIT_FORMATTERS[comp.key]) {
      const v = model.seriesRaw(id, comp.series[0], yearIdx);
      detail.textContent = v == null ? t('no data') : UNIT_FORMATTERS[comp.key](v);
    } else if (comp.series.length === 0) {
      detail.textContent = measured.has(comp.key) ? t('share of world technology') : t('no data');
      detail.className = 'bd-basis';
    } else {
      const parts = model.measuredSeries(id, comp, yearIdx);
      detail.textContent = parts.length ? parts.join(', ') : t('no data');
      detail.className = 'bd-basis';
    }

    const share = document.createElement('td');
    share.className = 'bd-share';
    const s = model.componentValue(id, comp.key, yearIdx);
    share.textContent = Number.isNaN(s) ? '—' : model.format(s);

    tr.append(th, detail, share);
    tbody.append(tr);

    // A component fed by another index (technology inside power) lists that
    // index's own breakdown beneath it, so the one number is not a black box.
    const inner = model.externalModel(comp.key);
    if (inner && active) {
      for (const sub of inner.components) {
        const value = inner.componentValue(id, sub.key, yearIdx);
        const row = document.createElement('tr');
        row.className = 'bd-sub';
        if (Number.isNaN(value)) row.classList.add('absent');
        const h = document.createElement('th');
        h.scope = 'row';
        h.textContent = sub.label;
        const basis = document.createElement('td');
        basis.className = 'bd-basis';
        const parts = inner.measuredSeries(id, sub, yearIdx);
        basis.textContent = inner.activeByYear[yearIdx].includes(sub.key)
          ? parts.join(', ') || t('no data')
          : t('not yet measured');
        const v = document.createElement('td');
        v.className = 'bd-share';
        v.textContent = Number.isNaN(value) ? '—' : inner.format(value);
        row.append(h, basis, v);
        tbody.append(row);
      }
    }
  }
  table.append(tbody);
  frag.append(table);

  frag.append(sparkline(model, id, year));

  const note = document.createElement('p');
  note.className = 'note';
  const parts = [
    t('Scored on {n} of {total} components in {year}.', { n: measured.size, total: model.components.length, year }),
  ];
  const subjects = model.subjects(id, yearIdx);
  if (subjects > 0) {
    parts.push(subjects === 1 ? t('Figures include 1 ruled territory.') : t('Figures include {n} ruled territories.', { n: subjects }));
  }
  if (quality > 1) parts.push(QUALITY_NOTE[quality] ?? `Values ${QUALITY_LABEL[quality]}.`);
  note.textContent = parts.join(' ');
  frag.append(note);

  host.replaceChildren(frag);
}

// ---------------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------------

const SPARK_W = 288;
const SPARK_H = 54;

/** Single-series line, so no legend box - the label above names it. */
function sparkline(model: IndexModel, id: string, year: number): HTMLElement {
  const wrap = document.createElement('div');
  wrap.className = 'spark-wrap';

  const label = document.createElement('div');
  label.className = 'spark-label';
  const left = document.createElement('span');
  left.textContent = model.scale === 'total'
    ? t('Share of world {label}', { label: model.label })
    : t('{label} per person', { label: `${model.label[0].toUpperCase()}${model.label.slice(1)}` });
  const right = document.createElement('span');
  const history = model.history(id);
  const max = Math.max(...history);
  const peakIdx = history.indexOf(max);
  right.textContent = t('peak {value} in {year}', { value: model.format(max), year: model.years[peakIdx] });
  label.append(left, right);

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${SPARK_W} ${SPARK_H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'spark');
  svg.setAttribute('role', 'img');
  svg.setAttribute(
    'aria-label',
    t('{name}: {measure} from {from} to {to}, peaking at {value} in {year}', {
      name: model.name(id),
      measure: left.textContent,
      from: model.years[0],
      to: model.years.at(-1) ?? '',
      value: model.format(max),
      year: model.years[peakIdx],
    })
  );

  const top = max || 1;
  const x = (i: number) => (i / (history.length - 1)) * SPARK_W;
  const y = (v: number) => SPARK_H - (v / top) * (SPARK_H - 4) - 1;

  // Baseline (recessive).
  const base = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  base.setAttribute('x1', '0');
  base.setAttribute('x2', String(SPARK_W));
  base.setAttribute('y1', String(SPARK_H - 1));
  base.setAttribute('y2', String(SPARK_H - 1));
  base.setAttribute('stroke', INK.muted);
  base.setAttribute('stroke-width', '1');
  base.setAttribute('opacity', '0.35');
  svg.append(base);

  const area: string[] = [`M 0 ${SPARK_H - 1}`];
  const line: string[] = [];
  for (let i = 0; i < history.length; i++) {
    const px = x(i).toFixed(1);
    const py = y(history[i]).toFixed(1);
    area.push(`L ${px} ${py}`);
    line.push(`${i ? 'L' : 'M'} ${px} ${py}`);
  }
  area.push(`L ${SPARK_W} ${SPARK_H - 1} Z`);

  const fill = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  fill.setAttribute('d', area.join(' '));
  fill.setAttribute('fill', INDEX_LINE);
  fill.setAttribute('opacity', '0.16');
  svg.append(fill);

  const stroke = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  stroke.setAttribute('d', line.join(' '));
  stroke.setAttribute('fill', 'none');
  stroke.setAttribute('stroke', INDEX_LINE);
  stroke.setAttribute('stroke-width', '2');
  stroke.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(stroke);

  // Current-year marker, >= 8px, with a surface ring so it reads over the line.
  const i = model.yearIndex(year);
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('cx', String(x(i)));
  dot.setAttribute('cy', String(y(history[i])));
  dot.setAttribute('r', '4');
  dot.setAttribute('fill', POWER_RED);
  dot.setAttribute('stroke', '#1a1a19');
  dot.setAttribute('stroke-width', '2');
  svg.append(dot);

  wrap.append(label, svg);
  return wrap;
}

export { fmtShare };

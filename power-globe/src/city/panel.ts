import { num, t } from '../i18n';
import { formatYear } from '../timescale';
import { $, renderKey, renderSources } from '../timelines/common';
import { cityDataUrl } from './current';
import type { CityStage } from './stage';
import type { CityView } from './types';
import { setupCityControls } from './ui-controls';
import { at, eraAt, km2, people, ringKm2, type Series } from './ui-data';
import { spark } from './ui-spark';

/**
 * A city's side panel - "Tokyo in 1923": the era, the people, the city's
 * built-up area, its tallest landmark and building - built once and updated
 * in place as the year on show travels (numbers count, sparkline dots ride
 * their lines). Also fills the info sheet and puts the city controls (day and
 * night, reset view, compass) over the stage. The city's facts come from its
 * CityConfig (name, eras, panel).
 */

interface PanelEvent {
  year: number;
  panel?: { population?: number; area?: number };
}

type Ring = [number, number][];

async function file<T>(name: string): Promise<T | null> {
  try {
    const r = await fetch(cityDataUrl(name));
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Merge point values into a series (the points win at their years). */
function merged(base: Series, points: Series): Series {
  if (!points.length) return base;
  const years = new Set(points.map(([y]) => Math.round(y * 10)));
  return [...base.filter(([y]) => !years.has(Math.round(y * 10))), ...points].sort((a, b) => a[0] - b[0]);
}

/** Running record holders: each entry is taller than everything before it. */
type Bld = { name: string; h: number; y: number; to?: number };
function records(list: Bld[]): Bld[] {
  // With demolitions (entries with `to`) the tallest standing can fall again: keep them all and pick at lookup.
  if (list.some((b) => b.to != null)) return [...list].sort((a, b) => a.y - b.y);
  const out: Bld[] = [];
  for (const b of [...list].sort((a, b) => a.y - b.y)) if (!out.length || b.h > out[out.length - 1].h + 0.5) out.push(b);
  return out;
}

export function setupCityPanel(opts: {
  stage: CityStage;
  events: unknown[];
  year: () => number;
  /** Where "reset view" flies (the timeline's overview). */
  overview?: CityView;
}): { update(year: number): void } {
  const { stage } = opts;
  const city = stage.city;
  const P = city.panel;
  const FIRST = P.first;
  const LAST = P.last;
  const TALLEST = P.landmarks;
  // Early years need their era (52 BC, AD 47); four-digit years stay plain numbers.
  const spanYear = (y: number): string | number => (y >= 1000 ? y : formatYear(y));
  const events = opts.events as PanelEvent[];
  const fromEvents = (k: 'population' | 'area'): Series =>
    events.filter((e) => typeof e.panel?.[k] === 'number').map((e) => [e.year, e.panel![k]!] as [number, number]);

  let population = merged(P.populationFallback, fromEvents('population'));
  let area = merged(P.areaFallback, fromEvents('area'));
  let buildings = records(P.buildingsFallback);

  // ------------------------------------------------------------ the rows
  const host = $<HTMLOListElement>('ranking');
  host.replaceChildren();
  host.classList.add('tokyo-panel');
  const row = (label: string) => {
    const li = document.createElement('li');
    li.className = 'tokyo-stat';
    const k = document.createElement('span');
    k.className = 'tokyo-stat-label';
    k.textContent = label;
    const v = document.createElement('span');
    v.className = 'tokyo-stat-value';
    const sub = document.createElement('span');
    sub.className = 'tokyo-stat-sub';
    li.append(k, v, sub);
    host.append(li);
    return { li, v, sub };
  };
  const set = (e: HTMLElement, s: string) => {
    if (e.textContent !== s) e.textContent = s;
  };

  const era = row(t('Era'));
  const pop = row(t('Population'));
  const popSpark = spark({ label: t('People, {from}–{to}', { from: spanYear(FIRST), to: spanYear(LAST) }), from: FIRST, to: LAST, format: people });
  pop.li.append(popSpark.root);
  const ar = row(t('Built-up area'));
  const areaSpark = spark({ label: t('Built-up area, {from}–{to}', { from: spanYear(FIRST), to: spanYear(LAST) }), from: FIRST, to: LAST, format: km2 });
  ar.li.append(areaSpark.root);
  const tall = row(t('Tallest landmark'));
  const bld = row(t('Tallest building'));
  const note = document.createElement('li');
  note.className = 'rank-empire territory-note';
  note.textContent = P.note;
  host.append(note);
  popSpark.setSeries(population);
  areaSpark.setSeries(area);

  // The compact line on phones, where the panel is hidden.
  const mini = document.createElement('div');
  mini.className = 'tokyo-mini';
  mini.setAttribute('aria-hidden', 'true');
  document.getElementById('app')?.append(mini);

  let last = Number.NaN;
  function update(year: number): void {
    if (!Number.isFinite(year)) return;
    last = year;
    set($('ranking-title'), t('{city} in {year}', { city: city.name(year), year: formatYear(Math.floor(year)) }));
    const e = eraAt(city.eras, year);
    set(era.v, e.title);
    set(era.sub, e.to > LAST ? t('since {year}', { year: spanYear(e.from) }) : `${spanYear(e.from)}–${spanYear(e.to)}`);
    const p = at(population, year);
    set(pop.v, people(p));
    popSpark.setYear(year);
    const a = at(area, year);
    set(ar.v, km2(a));
    set(ar.sub, t('about {n} people per km²', { n: num(Math.round(p / Math.max(1, a) / 100) * 100) }));
    areaSpark.setYear(year);
    const s = TALLEST.find((x) => year >= x.from && year < x.to) ?? TALLEST[TALLEST.length - 1];
    tall.li.hidden = !s;
    if (s) {
      set(tall.v, s.h ? t('{n} m', { n: s.h }) : s.name);
      set(tall.sub, s.h ? s.name : '');
    }
    let b: (typeof buildings)[number] | null = null;
    for (const x of buildings) if (x.y <= year && !(x.to != null && x.to <= year) && (!b || x.h > b.h + 0.5)) b = x;
    bld.li.hidden = !b;
    if (b) {
      set(bld.v, t('{n} m', { n: Math.round(b.h) }));
      set(bld.sub, t('{name}, {year}', { name: b.name, year: Math.floor(b.y) }));
    }
    set(mini, `${e.title} · ${t('{n} people', { n: people(p) })} · ${km2(a)}`);
  }

  // ------------------------------------------------- data files, when they exist
  void (async () => {
    const [pf, ef, tf] = await Promise.all([
      file<Series>('population.json'),
      file<{ year: number; rings: Ring[] }[]>('extent.json'),
      file<{ h: number; y: number; name: string | null }[]>('towers.json'),
    ]);
    if (Array.isArray(pf) && pf.length > 3) population = merged(pf.slice().sort((a, b) => a[0] - b[0]), fromEvents('population'));
    if (P.areaFromExtent !== false && Array.isArray(ef) && ef.length > 3) {
      const s: Series = ef.map((x) => [x.year, x.rings.reduce((sum, r) => sum + ringKm2(r), 0)] as [number, number]).sort((a, b) => a[0] - b[0]);
      if (s[s.length - 1][0] < LAST) s.push([LAST, s[s.length - 1][1]]);
      area = merged(s, fromEvents('area'));
    }
    if (Array.isArray(tf) && tf.length) {
      // Towers you cannot live or work in are landmarks, not buildings.
      const notBuilding = /chimney|煙突|mast|antenna/i;
      const named = tf
        .filter((x) => x.name && x.h < 400 && !notBuilding.test(x.name) && !P.notBuilding?.test(x.name) && x.y >= 1900 && x.y <= LAST)
        .map((x) => ({ name: x.name as string, h: x.h, y: x.y }));
      const from = P.buildingsFromFile ?? 1960;
      buildings = records([...P.buildingsFallback.filter((x) => x.y < from), ...named]);
    }
    popSpark.setSeries(population);
    areaSpark.setSeries(area);
    if (Number.isFinite(last)) update(last);
  })();

  // ------------------------------------------------ the info sheet
  $('how').innerHTML = [t('<h3>How this timeline works</h3>'), ...P.how].join('\n      ');
  const legend = document.getElementById('legend');
  if (legend) {
    legend.hidden = true;
    const scale = legend.nextElementSibling as HTMLElement | null;
    if (scale?.classList.contains('legend-scale')) scale.hidden = true;
    const h = legend.previousElementSibling;
    if (h?.tagName === 'H3') h.textContent = t('Reading the city');
  }
  const spin = document.getElementById('toggle-spin')?.closest('label');
  if (spin) spin.style.display = 'none';
  renderKey([
    ['key-life', P.keyLabel],
    ['key-dot', t('event mark - click, or press Play')],
  ]);
  renderSources(P.sources);
  $('caveats').textContent = P.caveats;

  setupCityControls({ stage, overview: opts.overview });
  return { update };
}

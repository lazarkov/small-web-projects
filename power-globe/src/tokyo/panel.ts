import { num, t } from '../i18n';
import { formatYear } from '../timescale';
import { $, renderKey, renderSources } from '../timelines/common';
import type { TokyoStage } from './stage';
import type { CityView } from './types';
import { setupCityControls } from './ui-controls';
import {
  AREA_FALLBACK,
  POPULATION_FALLBACK,
  TALLEST,
  TALLEST_BUILDING_FALLBACK,
  at,
  cityName,
  eraAt,
  km2,
  people,
  ringKm2,
  type Series,
} from './ui-data';
import { spark } from './ui-spark';

/**
 * The Tokyo side panel - "Tokyo in 1923": the era, the people, the city's
 * built-up area, its tallest landmark and building - built once and updated
 * in place as the year on show travels (numbers count, sparkline dots ride
 * their lines). Also fills the info sheet and puts the city controls (day and
 * night, reset view, compass) over the stage.
 */

const FIRST = 1457;
const LAST = 2025;

interface PanelEvent {
  year: number;
  panel?: { population?: number; area?: number };
}

type Ring = [number, number][];

async function file<T>(name: string): Promise<T | null> {
  try {
    const r = await fetch(new URL(`data/tokyo/${name}`, document.baseURI));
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
function records(list: { name: string; h: number; y: number }[]): { name: string; h: number; y: number }[] {
  const out: { name: string; h: number; y: number }[] = [];
  for (const b of [...list].sort((a, b) => a.y - b.y)) if (!out.length || b.h > out[out.length - 1].h + 0.5) out.push(b);
  return out;
}

export function setupTokyoPanel(opts: {
  stage: TokyoStage;
  events: unknown[];
  year: () => number;
  /** Where "reset view" flies (the timeline's overview). */
  overview?: CityView;
}): { update(year: number): void } {
  const { stage } = opts;
  const events = opts.events as PanelEvent[];
  const fromEvents = (k: 'population' | 'area'): Series =>
    events.filter((e) => typeof e.panel?.[k] === 'number').map((e) => [e.year, e.panel![k]!] as [number, number]);

  let population = merged(POPULATION_FALLBACK, fromEvents('population'));
  let area = merged(AREA_FALLBACK, fromEvents('area'));
  let buildings = records(TALLEST_BUILDING_FALLBACK);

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
  const popSpark = spark({ label: t('People, {from}–{to}', { from: FIRST, to: LAST }), from: FIRST, to: LAST, format: people });
  pop.li.append(popSpark.root);
  const ar = row(t('Built-up area'));
  const areaSpark = spark({ label: t('Built-up area, {from}–{to}', { from: FIRST, to: LAST }), from: FIRST, to: LAST, format: km2 });
  ar.li.append(areaSpark.root);
  const tall = row(t('Tallest landmark'));
  const bld = row(t('Tallest building'));
  const note = document.createElement('li');
  note.className = 'rank-empire territory-note';
  note.textContent = t('Edo, then Tokyo City, then the Metropolis: the city as it was at the time. Figures before 1870 and areas are estimates.');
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
    set($('ranking-title'), t('{city} in {year}', { city: cityName(year), year: formatYear(Math.floor(year)) }));
    const e = eraAt(year);
    set(era.v, e.title);
    set(era.sub, e.to > LAST ? t('since {year}', { year: e.from }) : `${e.from}–${e.to}`);
    const p = at(population, year);
    set(pop.v, people(p));
    popSpark.setYear(year);
    const a = at(area, year);
    set(ar.v, km2(a));
    set(ar.sub, t('about {n} people per km²', { n: num(Math.round(p / Math.max(1, a) / 100) * 100) }));
    areaSpark.setYear(year);
    const s = TALLEST.find((x) => year >= x.from && year < x.to) ?? TALLEST[TALLEST.length - 1];
    set(tall.v, s.h ? t('{n} m', { n: s.h }) : s.name);
    set(tall.sub, s.h ? s.name : '');
    let b: (typeof buildings)[number] | null = null;
    for (const x of buildings) if (x.y <= year) b = x;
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
    if (Array.isArray(ef) && ef.length > 3) {
      const s: Series = ef.map((x) => [x.year, x.rings.reduce((sum, r) => sum + ringKm2(r), 0)] as [number, number]).sort((a, b) => a[0] - b[0]);
      if (s[s.length - 1][0] < LAST) s.push([LAST, s[s.length - 1][1]]);
      area = merged(s, fromEvents('area'));
    }
    if (Array.isArray(tf) && tf.length) {
      // Towers you cannot live or work in are landmarks, not buildings.
      const notBuilding = /tokyo tower|skytree|東京タワー|スカイツリー|chimney|煙突|mast|antenna/i;
      const named = tf
        .filter((x) => x.name && x.h < 400 && !notBuilding.test(x.name) && x.y >= 1900 && x.y <= LAST)
        .map((x) => ({ name: x.name as string, h: x.h, y: x.y }));
      buildings = records([...TALLEST_BUILDING_FALLBACK.filter((x) => x.y < 1960), ...named]);
    }
    popSpark.setSeries(population);
    areaSpark.setSeries(area);
    if (Number.isFinite(last)) update(last);
  })();

  // ------------------------------------------------ the info sheet
  $('how').innerHTML = [
    t('<h3>How this timeline works</h3>'),
    t(`<p class="hint">Drag the slider from 1457 to today and the city grows with it: Edo Castle and its moats, the castle town of the shōguns, the Meiji capital and its railways, the city rebuilt after the 1923 earthquake and again after 1945, the expressways and skyscrapers. Things rise from the ground as their year comes. Press Play for a guided tour - each card flies to its place and some act out their moment.</p>`),
    t(`<p class="hint">Move around like a map: drag to pan, right-drag (or two fingers) to rotate and tilt, scroll or pinch to zoom; W A S D pan too. The buttons on the right switch between day and night, return to the whole city, and the compass turns the view back to north.</p>`),
    t(`<p class="hint">Ordinary city blocks are drawn procedurally from the extent of the city at the time; tall buildings use their real footprints and heights, landmarks are modelled one by one. It is a reconstruction, not a survey.</p>`),
  ].join('\n      ');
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
    ['key-life', t('an era of Tokyo’s history')],
    ['key-dot', t('event mark - click, or press Play')],
  ]);
  renderSources([
    { label: t('Geography, rivers, railways and buildings'), cite: t('© OpenStreetMap contributors, Open Database License (ODbL); heights from OSM tags, estimated from storeys where missing') },
    { label: t('The city’s extent over time'), cite: t('Traced approximately from historical maps of Edo and Tokyo (Edo-zu, Meiji survey maps, post-war maps); land reclamation dates from the Tokyo Metropolitan Government’s port histories') },
    { label: t('Population'), cite: t('Estimates for Edo (townspeople counts plus samurai), Tokyo City and Tokyo Metropolis census figures, rounded') },
    { label: t('Event images'), cite: t('The lead image of each event’s Wikipedia article, used only where it is freely licensed on Wikimedia Commons; each image is credited on its card') },
  ]);
  $('caveats').textContent = t(
    'The city before 1900 is a reconstruction from period maps; its extent, areas and early population figures are approximate. Ordinary buildings are representative, not individual houses. Disasters and war are shown as their aftermath - burned ground and rebuilding - not as harm to people.'
  );

  setupCityControls({ stage, overview: opts.overview });
  return { update };
}

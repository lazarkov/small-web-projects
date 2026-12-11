import { track } from '../analytics';
import { cachedJson } from '../cache';
import { isEnglish, LANG, LANGUAGES, num, t } from '../i18n';
import { Lifelines } from '../lifelines';
import { sequential } from '../palette';
import { PLANETS, formation, orbitAU, planet, status, type PlanetId } from '../solar/model';
import { bombardment, chicxulub, sl9, theiaImpact } from '../solar/effects';
import { CARD_MOMENTS } from '../solar/moments';
import { SolarStage, type BodyId } from '../solar/stage';
import { formatYear, momentIn, piecewiseScale, type TimeScale } from '../timescale';
import type { TourStop } from '../tour';
import { $, placeTooltip, renderKey, renderLegend, renderSources } from './common';
import { SOLAR_META } from './meta';
import type { TimelineDef } from './types';

/**
 * The Solar System: 4.6 billion years, from the gas cloud to today, on a
 * stage of its own instead of the globe (src/solar/stage.ts). The panel
 * lists the planets - how formed, how far from the Sun - at the slider's
 * year; the strip above the slider shows Earth's geological eons.
 */

interface SolarEvent {
  year: number;
  title: string;
  place: string;
  story: string;
  body: BodyId;
  article?: string;
  approx?: boolean;
  debated?: boolean;
  when?: [number, number, number];
  dateLabel?: string;
  image: string | null;
  credit: { artist: string; license: string; url: string } | null;
}

const NOW = 2025;
const G = 1e9;

const LOCALE = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
/** Fixed decimals (English exactly as toFixed writes them). */
const fixed = (v: number, d: number): string =>
  isEnglish ? v.toFixed(d) : v.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });

/** Most of the story is in the first 100 million years: the slider gives it room. */
function solarScale(): TimeScale {
  const s = piecewiseScale([
    [-4.6 * G, 0],
    [-4.569 * G, 0.04],
    [-4.555 * G, 0.3],
    [-4.5 * G, 0.42],
    [-4.4 * G, 0.5],
    [-3.8 * G, 0.6],
    [-2.4 * G, 0.7],
    [-541e6, 0.82],
    [-66e6, 0.9],
    [1950, 0.95],
    [NOW, 1],
  ]);
  return {
    ...s,
    ticks: [-4.6 * G, -4.56 * G, -4.5 * G, -4 * G, -3 * G, -2 * G, -1 * G, -66e6, NOW],
    tickLabel: (y) =>
      y >= NOW
        ? t('Today')
        : -y >= G
          ? t('{n}B', { n: isEnglish ? String(+(-y / G).toFixed(3)) : num(-y / G, 3) })
          : t('{n}M', { n: Math.round(-y / 1e6) }),
  };
}

/** Earth's eons, and two spans worth seeing on the strip. */
const SPANS = [
  { id: 'forming', from: -4.5668 * G, to: -4.535 * G, title: t('The planets form'), detail: t('Jupiter first; Earth over some tens of millions of years') },
  { id: 'hadean', from: -4.567 * G, to: -4.031 * G, title: t('Hadean eon'), detail: t('Earth’s first eon: magma, then the first crust and oceans') },
  { id: 'lhb', from: -4.1 * G, to: -3.8 * G, title: t('Late Heavy Bombardment'), detail: t('A storm of impacts on the Moon and the inner planets (debated)') },
  { id: 'archean', from: -4.031 * G, to: -2.5 * G, title: t('Archean eon'), detail: t('The first life, in oceans under an oxygen-free sky') },
  { id: 'proterozoic', from: -2.5 * G, to: -538.8e6, title: t('Proterozoic eon'), detail: t('Oxygen builds up; Snowball Earth; the first complex cells') },
  { id: 'phanerozoic', from: -538.8e6, to: null, title: t('Phanerozoic eon'), detail: t('Animals and plants: from the Cambrian to today') },
];

const BODY_KIND: Record<string, string> = {
  sun: t('The Sun'), moon: t('The Moon'), cloud: t('The solar nebula'), disk: t('The young disk'), belt: t('The asteroid belt'),
  kuiper: t('The Kuiper belt'), oort: t('The Oort cloud'), whole: t('The Solar System'),
};

export const SOLAR: TimelineDef = {
  ...SOLAR_META,
  ownStage: true,

  async mount(ctx) {
    const { globe, tour } = ctx;
    ctx.progress(t('Loading the Solar System'), 0.4);
    const data = await cachedJson<{ events: SolarEvent[] }>('history-solar', 'data/history/solar.json');
    const events = data.events;
    ctx.progress(t('Building the planets'), 0.75);

    globe.setHidden(true);
    const stage = new SolarStage($('globe'));
    if (import.meta.env.DEV) Object.assign(window, { __solar: stage });
    const scale = solarScale();
    let selected: PlanetId | null = null;

    // ------------------------------------------------------------ strip
    const strip = new Lifelines(
      $('event-ticks'),
      SPANS.map((s) => ({
        ...s,
        marks: events.filter((e) => e.year >= s.from && e.year <= (s.to ?? NOW)).map((e) => e.year),
      })),
      {
        scale,
        now: NOW,
        year: () => ctx.year(),
        tooltip: $('tooltip'),
        placeTooltip,
        onSelect: (id) => {
          const s = SPANS.find((x) => x.id === id);
          if (!s) return;
          track('eon_select', { eon: id });
          tour.stop();
          ctx.setYear(s.from + 1);
        },
        label: t('Earth’s eons and the age of the planets: each a bar over its years, with a dot for each event'),
      }
    );

    // ------------------------------------------------------------ panel
    const fmtAU = (au: number) => t('{n} AU', { n: fixed(au, au < 10 ? 2 : 1) });

    /** The list's rows, built once and updated in place as the years go by (bars slide, numbers count). */
    const rows = new Map<PlanetId, { btn: HTMLButtonElement; meta: HTMLElement; bar: HTMLElement; value: HTMLElement }>();
    function buildList(): void {
      const host = $<HTMLOListElement>('ranking');
      host.replaceChildren();
      for (const p of PLANETS) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'rank-row';
        const main = document.createElement('span');
        main.className = 'rank-main';
        const name = document.createElement('span');
        name.className = 'rank-name';
        name.textContent = p.dwarf ? t('{name} (dwarf)', { name: p.name }) : p.name;
        const meta = document.createElement('span');
        meta.className = 'rank-meta';
        const bar = document.createElement('span');
        bar.className = 'rank-bar';
        main.append(name, meta, bar);
        const value = document.createElement('span');
        value.className = 'rank-value';
        btn.append(document.createElement('span'), document.createElement('span'), main, value);
        btn.addEventListener('click', () => select(p.id, 'list'));
        li.append(btn);
        host.append(li);
        rows.set(p.id, { btn, meta, bar, value });
      }
      const note = document.createElement('li');
      note.className = 'rank-empire territory-note';
      note.textContent = t('Distance from the Sun in AU (1 AU = Earth’s distance, 150 million km). The bar: how much of its mass each had gathered.');
      host.append(note);
    }

    function renderList(year: number): void {
      if (!rows.size) buildList();
      $('ranking-title').textContent = t('The planets, {year}', { year: formatYear(year) });
      for (const p of PLANETS) {
        const r = rows.get(p.id)!;
        const f = formation(p.id, year);
        if (p.id === selected) r.btn.setAttribute('aria-current', 'true');
        else r.btn.removeAttribute('aria-current');
        r.btn.classList.toggle('is-unformed', f <= 0);
        const meta = status(p.id, year);
        if (r.meta.textContent !== meta) r.meta.textContent = meta;
        r.bar.style.width = `${Math.max(f > 0 ? 3 : 0, f * 100)}%`;
        r.bar.style.background = sequential(0.25 + 0.75 * f);
        const value = f > 0 ? fmtAU(orbitAU(p.id, year)) : '-';
        if (r.value.textContent !== value) r.value.textContent = value;
      }
    }

    /** What the detail card was last built for, and its line for the year on show. */
    let detailFor = '';
    let detailNow: HTMLElement | null = null;
    function renderDetail(year: number): void {
      if (!selected) {
        $('detail').hidden = true;
        detailFor = '';
        return;
      }
      const p = planet(selected);
      // Mid-journey only the year line moves; the card is rebuilt when the planet or its state changes.
      const key = `${p.id}|${status(p.id, year)}`;
      if (key === detailFor && detailNow) {
        detailNow.textContent = `${formatYear(year)}: ${status(p.id, year)}`;
        return;
      }
      detailFor = key;
      $('detail').hidden = false;
      $('detail-title').textContent = p.facts.kind;
      const body = $('detail-body');
      body.replaceChildren();
      const name = document.createElement('p');
      name.className = 'detail-name';
      name.textContent = p.name;
      const now = document.createElement('p');
      now.className = 'detail-sub';
      now.textContent = `${formatYear(year)}: ${status(p.id, year)}`;
      detailNow = now;
      const h = document.createElement('p');
      h.className = 'detail-section';
      h.textContent = t('Today');
      const dl = document.createElement('dl');
      dl.className = 'detail-facts';
      for (const [k, v] of [
        [t('Diameter'), p.facts.diameter],
        [t('Mass'), p.facts.mass],
        [t('Distance from the Sun'), p.facts.distance],
        [t('A day'), p.facts.day],
        [t('A year'), p.facts.year],
        [t('Moons'), p.facts.moons],
      ]) {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        dl.append(dt, dd);
      }
      body.append(name, now, h, dl);
      const list = events
        .map((e, i) => ({ e, i }))
        .filter(({ e }) => e.body === p.id || (p.id === 'earth' && e.body === 'moon'));
      if (list.length) {
        const h2 = document.createElement('p');
        h2.className = 'detail-section';
        h2.textContent = t('Its story');
        const ul = document.createElement('ul');
        ul.className = 'detail-discoveries';
        for (const { e, i } of list) {
          const li = document.createElement('li');
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'link-btn';
          b.textContent = `${e.dateLabel ?? formatYear(e.year)} · ${e.title}`;
          b.addEventListener('click', () => {
            track('event_open', { stop_title: e.title, stop_year: e.year, method: 'planet_detail', planet: p.id });
            tour.stop();
            void tour.visit(i);
          });
          li.append(b);
          ul.append(li);
        }
        body.append(h2, ul);
      }
    }

    function select(id: PlanetId | null, from: string): void {
      if (id) track('planet_select', { planet: id, year: Math.round(ctx.year()), from });
      else if (selected) track('detail_close', { planet: selected, from });
      selected = id;
      stage.highlight(id);
      detailFor = '';
      renderList(stage.shownYear);
      renderDetail(stage.shownYear);
      if (id) {
        tour.stop();
        void stage.fly(id, 1600);
      }
    }

    stage.onPick = (id) => {
      if (id in BODY_KIND) {
        track('solar_body_click', { body: id, year: Math.round(ctx.year()) });
        tour.stop();
        void stage.fly(id, 1600);
      } else select(id as PlanetId, 'stage');
    };

    // ------------------------------------------------ moments acted out
    const MOMENTS: { year: number; title: string; play: () => void }[] = [
      { year: -4.51 * G, title: 'The Moon is born', play: () => theiaImpact(stage) },
      { year: -66e6, title: 'The Chicxulub impact', play: () => chicxulub(stage) },
      { year: 1994, title: 'Shoemaker–Levy 9 hits Jupiter', play: () => sl9(stage) },
    ];
    const playMoment = (m: (typeof MOMENTS)[number], how: string) => {
      track('solar_moment', { moment: m.title, how });
      m.play();
    };
    // On its card, the card's main actor acts it out - until the card closes...
    tour.onCard = (stop) => {
      const act = stop && CARD_MOMENTS[stop.en ?? stop.title];
      if (!act) return;
      track('solar_moment', { moment: stop.en ?? stop.title, how: 'card' });
      act(stage, () => tour.openStop === stop);
    };
    // ...or when the slider is dragged across it.
    let lastYear = -4.6 * G;
    bombardment(stage, () => ctx.year() >= -4.1 * G && ctx.year() <= -3.8 * G);

    stage.onOverview = () => {
      track('solar_overview', { from: selected ?? 'tour', year: Math.round(ctx.year()) });
      select(null, 'overview');
    };
    // The first look around (drag) and the first zoom of a visit; the first hover on each planet.
    const once = new Set<string>();
    const first = (name: string, params: Record<string, string | number>, key = name) => {
      if (once.has(key)) return;
      once.add(key);
      track(name, params);
    };
    stage.controls.addEventListener('start', () => first('solar_explore', { how: 'drag', year: Math.round(ctx.year()) }));
    stage.renderer.domElement.addEventListener('wheel', () => first('solar_zoom', { year: Math.round(ctx.year()) }), { passive: true });
    stage.onHover = (id, x, y) => {
      const tip = $('tooltip');
      if (id) first('planet_hover', { body: id }, `hover:${id}`);
      if (!id) {
        tip.hidden = true;
        return;
      }
      const year = ctx.year();
      const isPlanet = PLANETS.some((p) => p.id === id);
      tip.replaceChildren();
      const b = document.createElement('strong');
      b.textContent = isPlanet ? planet(id as PlanetId).name : BODY_KIND[id] ?? id;
      const line = document.createElement('span');
      line.className = 'tooltip-sub';
      line.textContent = isPlanet
        ? formation(id as PlanetId, year) > 0
          ? t('{status} · {au} from the Sun - click to fly there', { status: status(id as PlanetId, year), au: fmtAU(orbitAU(id as PlanetId, year)) })
          : t('{status} - click to fly there', { status: status(id as PlanetId, year) })
        : t('click to fly there');
      tip.append(b, document.createElement('br'), line);
      tip.hidden = false;
      placeTooltip(tip, { clientX: x, clientY: y } as PointerEvent);
    };

    // The panel follows the year the stage is showing, through its journeys - a few times a second.
    let panelAt = 0;
    stage.onShownYear = (shown) => {
      const now = performance.now();
      if (now - panelAt < 90 && shown !== ctx.year()) return;
      panelAt = now;
      renderList(shown);
      renderDetail(shown);
    };

    function update(year: number): void {
      stage.setYear(year);
      if (!tour.playing && !tour.openStop) {
        for (const m of MOMENTS) if (lastYear < m.year && year >= m.year) playMoment(m, 'slider');
      }
      lastYear = year;
      if (!tour.playing && !tour.openStop && !selected) stage.frameFor(year);
      const formed = PLANETS.filter((p) => !p.dwarf && formation(p.id, year) >= 1).length;
      const made = events.filter((e) => e.year <= year).length;
      $('year-note').textContent = t('{formed} of 8 planets formed · {n} of {total} events', { formed, n: made, total: events.length });
      strip.draw();
    }

    // ------------------------------------------------------------ tour
    const bodyOf = new Map<TourStop, BodyId>();
    tour.flyer = {
      fly: (stop, duration, onProgress) => stage.fly(stop ? bodyOf.get(stop) ?? 'whole' : 'whole', duration, onProgress),
      cancel: () => stage.cancel(),
    };

    // ------------------------------------------------ "How it works" sheet
    $('how').innerHTML = [
      '',
      t('<h3>How this timeline works</h3>'),
      t(`<p class="hint">Drag the slider through 4.6 billion years and the Solar System changes with it: the cloud collapses into a spinning disk, the planets grow and wander, the gas clears, Earth melts and gains its Moon, oceans and life. Press Play for a guided tour, or click a planet - on the stage or in the list - to fly to it and see its facts; hover one to light up its orbit. Drag to look around; scroll or pinch to zoom.</p>`),
      t(`<p class="hint">Some moments play out as you reach them - by the tour or by dragging the slider past: Theia striking Earth and the Moon gathering from the debris, the Late Heavy Bombardment, the asteroid that ended the dinosaurs, and comet Shoemaker-Levy 9 hitting Jupiter.</p>`),
      t(`<p class="hint">Not to scale: distances are drawn on a square-root scale and planets far larger than they are, so all of it fits on one screen.</p>`),
    ].join('\n      ');
    renderLegend(t('just begun'), t('fully formed'));
    renderKey([
      ['key-life', t('an eon of Earth’s history, or a span of the Solar System’s')],
      ['key-dot', t('event mark - click, or press Play')],
    ]);
    renderSources([
      { label: t('Events and dates'), cite: t('Written for this timeline from the scientific literature summarised on Wikipedia (first solids: Connelly et al. 2012; Jupiter: Kruijer et al. 2017; Mars: Dauphas & Pourmand 2011; zircons: Wilde et al. 2001)') },
      { label: t('Planet facts'), cite: t('NASA planetary fact sheets; moon counts as of 2025') },
      { label: t('Planet, Sun, ring and Milky Way maps'), cite: t('Solar System Scope (solarsystemscope.com), CC BY 4.0, based on NASA mission data; Earth’s day and night maps: NASA Blue Marble and Black Marble') },
      { label: t('Geological eons'), cite: t('International Commission on Stratigraphy chart') },
      { label: t('Event images'), cite: t('The lead image of each event’s Wikipedia article, used only where it is freely licensed on Wikimedia Commons') },
    ]);
    $('caveats').textContent = t(
      'Dates this old are estimates, most with uncertainties of millions of years. The Grand Tack (Jupiter’s early wandering) and the Nice model (the giant planets’ later shuffle) are leading but debated explanations, drawn here as illustrations; so are the Late Heavy Bombardment and the age of Saturn’s rings. Planets’ looks are impressions, not maps.'
    );

    $('detail-close').addEventListener('click', () => select(null, 'close_button'));
    ctx.onEscape(() => select(null, 'escape'));

    ctx.onYear(update);
    ctx.setScale(scale, -4.6 * G);
    tour.setStops(
      events.map((e) => {
        const [m, d, h] = e.when ?? [6, 21, 12];
        const stop: TourStop = {
          year: e.year,
          lon: 0,
          lat: 0,
          title: e.title,
          place: e.place,
          story: e.story,
          image: e.image ?? '',
          credit: e.credit ?? { artist: '', license: '', url: '' },
          kind: e.debated
            ? t('{body} · debated', { body: BODY_KIND[e.body] ?? planet(e.body as PlanetId).name })
            : BODY_KIND[e.body] ?? planet(e.body as PlanetId).name,
          // Deep time has no calendar: the clock keeps a fixed day (it is hidden here).
          moment: e.when ? momentIn(e.year, m, d, h) : momentIn(2000, 6, 21, 12),
          dateLabel: e.dateLabel ?? (e.approx ? t('c. {year}', { year: formatYear(e.year) }) : formatYear(e.year)),
          article: e.article,
        };
        bodyOf.set(stop, e.body);
        return stop;
      })
    );
  },
};

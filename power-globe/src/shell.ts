import { redirectToChosenLanguage, setupLanguagePicker } from './lang-picker';
import { isEnglish, LANG, LANG_PATH, t } from './i18n';
import './style.css';
import { initAnalytics, settle, track, trackAllClicks, trackBeforeLeaving, trackErrors } from './analytics';
import { cachedJson } from './cache';
import { Clock } from './clock';
import { TravelFx } from './fx';
import { Globe } from './globe';
import { LabelLayer } from './labels';
import { SurfacePainter } from './texture';
import { DEEP_TIME, formatYear, linearScale, type TimeScale } from './timescale';
import { eventSlugs, FEATURED, SEO } from './timelines/meta';
import { probeFrameRate, QUALITY, setReturnTo } from './quality';
import { setupSettings } from './settings';
import { TIMELINES } from './timelines/registry';
import type { TimelineContext, TimelineDef } from './timelines/types';
import { setupHome } from './home';
import { leaveTo } from './leave';
import { setupMobile } from './mobile';
import { setupQuiz } from './quiz';
import { setupScenes } from './scenes/stage';
import { setupSpace } from './space';
import { setupCardShare, setupShare } from './share';
import { Tour } from './tour';
import type { Topology } from 'topojson-specification';

import type { WorldTopology } from './types';

/**
 * The shell around every timeline: the globe, the clock, the slider, the
 * tour, the picker and the loading screen. A timeline is chosen with
 * ?timeline=<id>; choosing another reloads the page into it, so each one
 * starts from a clean slate.
 */

/** Slider resolution: positions per full range. */
const SLIDER_STEPS = 1000;

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/**
 * Each timeline has its own page in the built site, /<slug>/, written by
 * scripts/seo-pages.ts with data-timeline on <html>. The dev server has one
 * page, so there a timeline is ?timeline=<id>. Links are relative: the built
 * timeline pages set <base href="../">, so they resolve from the site root.
 */
const PAGE_TIMELINE = document.documentElement.dataset.timeline;
/** An event's page (/world-war-2/1941-attack-on-pearl-harbor/) opens at its card. */
const PAGE_EVENT = document.documentElement.dataset.event ?? new URLSearchParams(location.search).get('event');
// Links stay in the page's language: /de/... pages link to /de/... (the dev server keeps ?lang=).
const DEV_LANG = isEnglish ? '' : `&lang=${LANG}`;
function timelineHref(t: TimelineDef | null, extra?: string): string {
  if (import.meta.env.DEV) return t ? `?timeline=${t.id}${extra ? `&${extra}` : ''}${DEV_LANG}` : isEnglish ? './' : `?lang=${LANG}`;
  return t ? `${LANG_PATH}${SEO[t.id]?.slug ?? t.id}/${extra ? `?${extra}` : ''}` : `./${LANG_PATH}`;
}
function eventHref(timelineId: string, slug: string): string {
  if (import.meta.env.DEV) return `?timeline=${timelineId}&event=${slug}${DEV_LANG}`;
  return `${LANG_PATH}${SEO[timelineId]?.slug ?? timelineId}/${slug}/`;
}
/** Whether the tour may start by itself: not for people who prefer reduced motion. */
const motionOk = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches;

async function main(): Promise<void> {
  const id = PAGE_TIMELINE || new URLSearchParams(location.search).get('timeline');
  const def = TIMELINES.find((t) => t.id === id || (id && t.aliases?.includes(id))) ?? null;
  // Old ?timeline= links move to the timeline's own page, which search
  // engines index (the redirect keeps the link's credit with that page).
  if (!import.meta.env.DEV && !PAGE_TIMELINE && def) {
    location.replace(new URL(timelineHref(def), document.baseURI).href);
    return;
  }
  if (redirectToChosenLanguage()) return;
  setupLanguagePicker();
  setupSettings();
  const started = performance.now();
  void initAnalytics(def?.id ?? null);
  trackAllClicks();
  trackErrors();
  if (id && !def) track('timeline_not_found', { requested: id });
  setupPicker(def);

  const loading = $('loading');
  const bar = $<HTMLElement>('loading-bar');
  const step = $('loading-step');
  const progress = (text: string, done: number): void => {
    step.textContent = text;
    bar.style.width = `${Math.round(Math.min(1, done) * 100)}%`;
  };
  $('loading-title').textContent = def ? def.title : t('Timelines');
  progress(t('Loading the globe'), 0.05);

  const world = await cachedJson<WorldTopology>('world', 'data/world.json');
  const painter = new SurfacePainter(world);
  const globe = new Globe($('globe'), painter);
  const fx = new TravelFx($('app'));
  const clock = new Clock(
    globe,
    { date: $('clock-date'), time: $('clock-time'), local: $('clock-local') },
    2025
  );
  const labels = new LabelLayer(globe, $('city-labels'));
  globe.onFrame(() => clock.tick());

  // ------------------------------------------------------------ the slider
  let scale: TimeScale = linearScale(1700, 2025, [1700, 2025]);
  let year = 2025;
  const yearListeners: ((y: number) => void)[] = [];
  const escapeListeners: (() => void)[] = [];
  const borderListeners: (() => void)[] = [];

  // ------------------------------------------------- historical borders
  // The world's borders at the latest snapshot on or before the year
  // (historical-basemaps, 3000 BC - 2010), swapped in as the year moves.
  const snapshots = await cachedJson<number[]>('borders-index', 'data/borders/index.json').catch(() => []);
  let shownSnapshot: number | null = null;
  let wantedSnapshot: number | null = null;
  const snapshotFor = (y: number): number | null => {
    if (!snapshots.length) return null;
    let s = snapshots[0];
    for (const v of snapshots) if (v <= y) s = v;
    return s;
  };
  async function syncBorders(y: number): Promise<void> {
    const snap = def?.bordersAt?.(y) ?? snapshotFor(y);
    if (snap == null || snap === wantedSnapshot) return;
    wantedSnapshot = snap;
    const topo = await cachedJson<Topology>(`borders-${snap}`, `data/borders/${snap}.json`);
    // A later year may have asked for another snapshot while this one loaded.
    if (wantedSnapshot !== snap || shownSnapshot === snap) return;
    painter.setBorders(topo, snap);
    shownSnapshot = snap;
    for (const cb of borderListeners) cb();
  }
  const slider = $<HTMLInputElement>('year');
  slider.min = '0';
  slider.max = String(SLIDER_STEPS);

  const setYear = (next: number): void => {
    const y = Math.min(scale.max, Math.max(scale.min, Math.round(next))) || 1;
    if (y === year) return;
    year = y;
    slider.value = String(Math.round(scale.toPos(year) * SLIDER_STEPS));
    $('year-readout').textContent = formatYear(year);
    clock.setYear(year);
    globe.setEra(year);
    $('era-veil').style.opacity = String(Math.min(1, Math.max(0, (1960 - year) / 260)));
    if (clock.travelling) rollYear();
    $('year-readout').classList.toggle('is-deep', year < DEEP_TIME);
    if (!def?.ownStage) void syncBorders(year);
    for (const cb of yearListeners) cb(year);
  };

  const tour = new Tour({ globe, fx, clock, getYear: () => year, setYear, scale: () => scale });
  // A change of graphics quality reloads the page: back to the card on show, if one is.
  setReturnTo(() => {
    const stop = tour.openStop;
    if (!def || !stop) return null;
    const slugs = eventSlugs(tour.allStops.map((s) => ({ ...s, title: s.en ?? s.title })));
    const slug = slugs[tour.allStops.indexOf(stop)];
    return slug ? eventHref(def.id, slug) : null;
  });

  slider.addEventListener('input', () => {
    tour.stop();
    setYear(scale.toYear(Number(slider.value) / SLIDER_STEPS));
  });
  // Where a drag or a run of key presses settled, not every step on the way.
  slider.addEventListener('change', () => track('year_change', { year, method: 'slider' }));
  const keyedYear = settle(() => track('year_change', { year, method: 'keyboard' }), 1200);

  const ctx: TimelineContext = {
    globe,
    painter,
    fx,
    clock,
    labels,
    tour,
    year: () => year,
    setYear,
    onYear: (cb) => yearListeners.push(cb),
    setScale: (s, start) => {
      scale = s;
      const marks = $('slider-scale');
      marks.replaceChildren();
      for (const y of s.ticks) {
        const m = document.createElement('span');
        m.style.left = `${s.toPos(y) * 100}%`;
        m.textContent = (s.tickLabel ?? formatYear)(y);
        marks.append(m);
      }
      year = Number.NaN;
      setYear(start);
    },
    progress,
    onEscape: (cb) => escapeListeners.push(cb),
    onBorders: (cb) => borderListeners.push(cb),
  };

  // ------------------------------------------------------------ controls
  // Info: a see-through layer over the view, toggled from beside the menu.
  const setInfo = (open: boolean, method = 'button'): void => {
    if (open === $('controls').hidden) track(open ? 'info_open' : 'info_close', { method });
    $('controls').hidden = !open;
    $('toggle-info').setAttribute('aria-expanded', String(open));
  };
  $('toggle-info').addEventListener('click', () => setInfo($('controls').hidden));
  $('info-close').addEventListener('click', () => setInfo(false));
  $<HTMLInputElement>('toggle-spin').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    globe.setAutoRotate(on);
    track('auto_rotate', { enabled: on });
  });
  window.addEventListener('keydown', (e) => {
    // The quiz has its own keys (1-4, Enter, Escape).
    if (!def || isPickerOpen() || document.body.classList.contains('quiz-mode')) return;
    if (e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowLeft') { tour.stop(); setYear(year - (e.shiftKey ? 10 : 1)); keyedYear(); }
    else if (e.key === 'ArrowRight') { tour.stop(); setYear(year + (e.shiftKey ? 10 : 1)); keyedYear(); }
    else if (e.key === ' ') { e.preventDefault(); track('key_shortcut', { key: 'space' }); tour.toggle(); }
    else if (e.key === 'Escape') {
      track('key_shortcut', { key: 'escape' });
      if (!$('controls').hidden) return setInfo(false, 'escape');
      void tour.hideStory();
      for (const cb of escapeListeners) cb();
    }
  });

  globe.start();
  setupShare(def);

  if (!def) {
    // No timeline yet: a slowly turning Earth behind the home page's choices.
    painter.paint({ ownerOf: () => null, colorFor: () => null, alphaFor: () => 0, hatchFor: () => false });
    globe.refreshSurface();
    globe.setAutoRotate(true);
    document.body.classList.add('no-timeline');
    finishLoading(loading);
    track('picker_landing', { load_ms: Math.round(performance.now() - started) });
    setupHome({ timelines: TIMELINES, timelineHref: (t, extra) => timelineHref(t, extra), eventHref, openPicker: () => openPicker(false) });
    return;
  }

  // Built pages carry a title written for search results; keep it.
  if (!PAGE_TIMELINE) document.title = t('{title} · Timelines', { title: def.title });
  $('timeline-title').textContent = def.title;
  if (def.ownStage) document.body.classList.add('own-stage');
  await def.mount(ctx);
  setupMobile(tour, globe);
  if (!def.ownStage) {
    setupSpace({ globe, clock, tour, year: () => year });
    setupScenes(globe, tour);
  }
  setupQuiz(tour, def);
  // A quiz link (?quiz) wins over an event page's card. A shared event's
  // link plays from its card: the flight there, its scene, then on.
  const quiz = document.body.classList.contains('quiz-mode');
  // After the timeline's intro, if it has one: the tour and a shared card wait for it.
  void (def.intro ?? Promise.resolve()).then(() => {
    setupCardShare(tour, def, quiz ? null : PAGE_EVENT, motionOk());
    if (!quiz && !PAGE_EVENT && motionOk()) autoplay(tour);
  });
  progress(t('Ready'), 1);
  track('timeline_load', {
    load_ms: Math.round(performance.now() - started),
    start_year: Math.round(year),
    via_alias: id !== def.id,
    quality: QUALITY,
  });
  finishLoading(loading);
}

/**
 * Arriving on a timeline starts its tour after a moment - unless the visitor
 * has already reached for the globe, the slider or a key.
 */
function autoplay(tour: Tour): void {
  // Tests open Tokyo with ?nointro: no tour either.
  if (new URLSearchParams(location.search).has('nointro')) return;
  let touched = false;
  const touch = () => (touched = true);
  const events = ['pointerdown', 'keydown', 'wheel'] as const;
  for (const e of events) window.addEventListener(e, touch, { once: true, capture: true });
  window.setTimeout(() => {
    for (const e of events) window.removeEventListener(e, touch, { capture: true });
    if (touched || tour.playing || tour.openStop || isPickerOpen()) return;
    track('tour_autoplay', { stops: tour.allStops.length });
    void tour.start(0);
  }, 1400);
}

function finishLoading(loading: HTMLElement): void {
  // The first visit measures how the device copes, for the graphics quality.
  probeFrameRate((fps, next) => track('quality_probe', { fps, picked: QUALITY, next }));
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 500);
}

/** Restart the counter's roll animation for each new year while travelling. */
function rollYear(): void {
  const el = $('year-readout');
  el.classList.remove('rolling');
  void el.offsetWidth;
  el.classList.add('rolling');
}

// ------------------------------------------------------------------ picker

let pickerOpen = false;
const isPickerOpen = () => pickerOpen;

function openPicker(start = false): void {
  const picker = $('picker');
  picker.hidden = false;
  picker.classList.toggle('is-start', start);
  pickerOpen = true;
  if (!start) track('picker_open');
  const search = $<HTMLInputElement>('picker-search');
  search.value = '';
  search.dispatchEvent(new Event('input'));
  search.focus();
}

function closePicker(): void {
  if (pickerOpen) track('picker_close');
  $('picker').hidden = true;
  pickerOpen = false;
  $('switch-timeline').focus();
}

/** A searchable list of timelines; choosing one loads it. */
function setupPicker(current: TimelineDef | null): void {
  const list = $<HTMLUListElement>('picker-list');
  const search = $<HTMLInputElement>('picker-search');
  const items = TIMELINES.map((t) => {
    const li = document.createElement('li');
    // A real link, so search engines (and middle-clicks) can follow it.
    const btn = document.createElement('a');
    btn.href = timelineHref(t);
    btn.className = 'picker-item';
    if (t.id === current?.id) btn.setAttribute('aria-current', 'true');
    const title = document.createElement('span');
    title.className = 'picker-title';
    title.textContent = t.title;
    const span = document.createElement('span');
    span.className = 'picker-span';
    span.textContent = t.span;
    const summary = document.createElement('span');
    summary.className = 'picker-summary';
    summary.textContent = t.summary;
    btn.append(title, span, summary);
    btn.addEventListener('click', (e) => {
      // Let modified clicks open a new tab as usual.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      choose(t, 'click');
    });
    li.append(btn);
    list.append(li);
    return { t, li, btn, haystack: `${t.title} ${t.summary} ${t.keywords}`.toLowerCase() };
  });

  const choose = (t: TimelineDef, method: 'click' | 'enter'): void => {
    // Sent from the page it opens (this one unloads before GA's batch goes).
    (t.id === current?.id ? track : trackBeforeLeaving)('timeline_select', {
      selected_timeline: t.id,
      from_timeline: current?.id ?? 'picker',
      method,
      search_term: search.value.trim() || undefined,
      same: t.id === current?.id,
    });
    if (t.id === current?.id) return closePicker();
    leaveTo(new URL(timelineHref(t), document.baseURI).href, t.title);
  };

  // GA's own `search` event, once typing pauses.
  const reportSearch = settle((results: number) => {
    const term = search.value.trim();
    if (term) track('search', { search_term: term, results });
  }, 1200);

  // Under the featured list: how many more there are, and a few to try.
  const more = $('picker-more');
  const hidden = TIMELINES.filter((t) => !FEATURED.includes(t.id));
  more.textContent = t('{n} more timelines - search for them, e.g. {examples}.', {
    n: hidden.length,
    examples: hidden
      .slice(0, 3)
      .map((x) => x.title.replace(/^The /, ''))
      .join(', '),
  });

  search.addEventListener('input', () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const it of items) {
      // Before typing, only the featured few (and the open timeline); a
      // search looks through all of them.
      const match = words.length
        ? words.every((w) => it.haystack.includes(w))
        : FEATURED.includes(it.t.id) || it.t.id === current?.id;
      it.li.hidden = !match;
      if (match) shown++;
    }
    $('picker-empty').hidden = shown > 0;
    $('picker-more').hidden = words.length > 0;
    reportSearch(shown);
  });

  // Arrow keys move through the visible results; Enter picks the first.
  $('picker').addEventListener('keydown', (e) => {
    const visible = items.filter((it) => !it.li.hidden).map((it) => it.btn);
    const at = visible.indexOf(document.activeElement as HTMLAnchorElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      visible[Math.min(visible.length - 1, at + 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (at <= 0) search.focus();
      else visible[at - 1].focus();
    } else if (e.key === 'Enter' && document.activeElement === search) {
      e.preventDefault();
      const first = items.find((it) => !it.li.hidden);
      if (first) choose(first.t, 'enter');
    } else if (e.key === 'Escape') {
      closePicker();
    }
  });

  $('switch-timeline').addEventListener('click', () => openPicker(false));
  // On the home page, closing goes back to its choices.
  $('picker-close').addEventListener('click', () => closePicker());
}

main().catch((err) => {
  console.error(err);
  track('timeline_load_failed', { description: String((err as Error)?.message ?? err) });
  const el = document.getElementById('loading-step');
  if (el) el.textContent = t('Could not load this timeline. Run `npm run data` first.');
});

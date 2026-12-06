import { track, trackBeforeLeaving } from './analytics';
import { formatYear } from './timescale';
import { PICKER_ORDER } from './timelines/meta';
import type { TimelineDef } from './timelines/types';

/**
 * The home page: a choice, not a menu. Three timelines to watch or to quiz
 * on, each with a still from its scenes; what happened on this day; and the
 * full list behind one button. Nothing of a timeline loads until one is
 * chosen - this page reads only data/on-this-day.json.
 */

const CHOICES: { id: string; blurb: string }[] = [
  { id: 'usa', blurb: 'From Jamestown to the Moon' },
  { id: 'ww2', blurb: 'Six years that remade the world' },
  { id: 'rome', blurb: 'A city that became an empire' },
];

/** [month, day, year, title, timeline id, event slug, image] - see scripts/on-this-day.ts. */
type Row = [number, number, number, string, string, string, string];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

export function setupHome(opts: {
  timelines: TimelineDef[];
  timelineHref: (t: TimelineDef, extra?: string) => string;
  eventHref: (timelineId: string, slug: string) => string;
  openPicker: () => void;
}): void {
  const { timelines, timelineHref, eventHref, openPicker } = opts;
  const byId = new Map(timelines.map((t) => [t.id, t]));
  const home = el('section', 'home');
  home.id = 'home';
  home.setAttribute('aria-label', 'Choose a timeline');

  const head = el('div', 'home-head');
  head.append(el('h2', 'home-title', 'Travel through history'), el('p', 'home-lede', 'Pick a story. Watch it unfold on a 3D globe, or test yourself.'));

  const grid = el('ul', 'home-choices');
  for (const c of CHOICES) {
    const t = byId.get(c.id);
    if (!t) continue;
    const li = el('li', 'home-choice');
    const watch = el('a', 'home-pic');
    watch.href = timelineHref(t);
    watch.setAttribute('aria-label', `Watch ${t.title}`);
    const img = el('img');
    img.src = `home/${c.id}.jpg`;
    img.alt = '';
    img.decoding = 'async';
    const play = el('span', 'home-play');
    play.setAttribute('aria-hidden', 'true');
    watch.append(img, play);
    const text = el('div', 'home-text');
    text.append(el('h2', '', t.title), el('p', 'home-span', `${c.blurb} · ${t.span}`));
    const actions = el('div', 'home-actions');
    const go = el('a', 'home-btn is-primary', 'Watch');
    go.href = timelineHref(t);
    const quiz = el('a', 'home-btn', 'Quiz');
    quiz.href = timelineHref(t, 'quiz');
    actions.append(go, quiz);
    text.append(actions);
    li.append(watch, text);
    for (const [a, how] of [[watch, 'picture'], [go, 'watch'], [quiz, 'quiz']] as const) {
      a.addEventListener('click', () => trackBeforeLeaving('home_choice', { selected_timeline: t.id, action: how }));
    }
    grid.append(li);
  }

  const today = el('section', 'home-today');
  today.hidden = true;

  const all = el('button', 'home-all', `Browse all ${timelines.length} timelines`);
  all.type = 'button';
  all.addEventListener('click', () => {
    track('home_browse_all');
    openPicker();
  });

  home.append(head, grid, today, all);
  document.getElementById('app')!.append(home);
  void fillToday(today, byId, eventHref);
}

/**
 * Today's events (same day and month, any year). On a day with none, the
 * nearest days around it - "this week in history" - so it is never empty.
 */
async function fillToday(box: HTMLElement, byId: Map<string, TimelineDef>, eventHref: (id: string, slug: string) => string): Promise<void> {
  let rows: Row[];
  try {
    const res = await fetch(new URL('data/on-this-day.json', document.baseURI));
    if (!res.ok) return;
    rows = await res.json();
  } catch {
    return;
  }
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const rank = (id: string) => {
    const i = PICKER_ORDER.indexOf(id);
    return i < 0 ? 99 : i;
  };
  // Days from today, both ways, wrapping the year.
  const dayOf = (mm: number, dd: number) => Math.round((Date.UTC(2001, mm - 1, dd) - Date.UTC(2001, 0, 1)) / 864e5);
  const t0 = dayOf(m, d);
  const gap = (r: Row) => {
    const g = Math.abs(dayOf(r[0], r[1]) - t0);
    return Math.min(g, 365 - g);
  };
  const usable = rows.filter((r) => byId.has(r[4]));
  let picked = usable.filter((r) => r[0] === m && r[1] === d);
  const exact = picked.length > 0;
  if (!exact) picked = usable.filter((r) => gap(r) <= 3);
  if (!picked.length) return;
  // One row per event (the same day can sit in several timelines), the
  // best-known timelines first, with pictures before those without.
  const seen = new Set<string>();
  picked = picked
    .sort((a, b) => gap(a) - gap(b) || rank(a[4]) - rank(b[4]) || Number(!a[6]) - Number(!b[6]))
    .filter((r) => {
      const key = `${r[2]}|${r[3]}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);

  const title = el('h2', 'home-today-title');
  title.append(el('span', 'home-kicker', exact ? 'On this day' : 'This week in history'), document.createTextNode(` ${d} ${MONTHS[m - 1]}`));
  const list = el('ul', 'home-today-list');
  for (const r of picked) {
    const [rm, rd, year, name, tid, slug, image] = r;
    const t = byId.get(tid)!;
    const a = el('a', 'home-event');
    a.href = eventHref(tid, slug);
    if (image) {
      const img = el('img');
      img.src = image;
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      a.append(img);
    } else a.append(el('span', 'home-event-dot'));
    const text = el('span', 'home-event-text');
    const when = exact ? formatYear(year) : `${rd} ${MONTHS[rm - 1].slice(0, 3)} ${formatYear(year)}`;
    text.append(el('strong', '', name), el('span', 'home-event-meta', `${when} · ${t.title}`));
    a.append(text, el('span', 'home-event-go', '›'));
    a.addEventListener('click', () => trackBeforeLeaving('on_this_day_click', { selected_timeline: tid, stop_title: name, stop_year: year, exact }));
    list.append(el('li', '', undefined));
    list.lastElementChild!.append(a);
  }
  box.append(title, list);
  box.hidden = false;
  track('on_this_day_view', { events: picked.length, exact });
}

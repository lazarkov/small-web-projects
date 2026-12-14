import { isEnglish, LANG, LANGUAGES, localUrl, num, t } from './i18n';
import { track, trackBeforeLeaving } from './analytics';
import { leaveTo, plainClick } from './leave';
import { formatYear } from './timescale';
import { PICKER_ORDER } from './timelines/meta';
import { recommended } from './recommend';
import type { TimelineDef } from './timelines/types';

/**
 * The home page: a choice, not a menu. Five timelines, picked for where the visitor is, to watch or to quiz
 * on, each with a still from its scenes; what happened on this day; and the
 * full list behind one button. Nothing of a timeline loads until one is
 * chosen - this page reads only data/on-this-day.json.
 */

type Pic = { image: string; alt: string; credit: string };

/**
 * Hand-picked pictures and lines for the best-known timelines - freely
 * licensed on Wikimedia Commons, credited on the picture. The others take
 * their picture from data/timeline-cards.json and their summary as the line.
 */
const CHOICES: (Pic & { id: string; blurb: string })[] = [
  {
    id: 'usa', blurb: t('From Jamestown to the Moon'),
    image: 'history/usa/1773-the-boston-tea-party.jpg', alt: t('The Boston Tea Party, a historical lithograph'),
    credit: t('Historical lithograph via Wikimedia Commons · Public domain'),
  },
  {
    id: 'ww2', blurb: t('Six years that remade the world'),
    image: 'history/ww2/1944-d-day.jpg', alt: t('US troops wading ashore on Omaha Beach, D-Day, 6 June 1944'),
    credit: 'Into the Jaws of Death · Robert F. Sargent, US Coast Guard · Public domain',
  },
  {
    id: 'rome', blurb: t('A city that became an empire'),
    image: 'history/rome/80-the-colosseum.jpg', alt: t('The Colosseum in Rome'),
    credit: t('Photo via Wikimedia Commons (FeaturedPics) · CC BY-SA 4.0'),
  },
  {
    id: 'tokyo', blurb: t('From a castle town to the largest city on Earth'),
    image: 'history/tokyo/1958-tokyo-tower.jpg', alt: t('Tokyo Tower'),
    credit: 'Akonnchiroll · CC BY-SA 4.0',
  },
  {
    id: 'new-york', blurb: t('From a Dutch fort to the city of skyscrapers'),
    image: 'history/new-york/1931-the-empire-state-building.jpg', alt: t('The Empire State Building'),
    credit: 'Sam Valadi · Public domain',
  },
  {
    id: 'paris', blurb: t('From Roman Lutetia to the Eiffel Tower'),
    image: 'history/paris/1889-the-eiffel-tower.jpg', alt: t('The Eiffel Tower'),
    credit: 'Benh LIEU SONG · Public domain',
  },
  {
    id: 'london', blurb: t('Two thousand years on the Thames'),
    image: 'history/london/1894-tower-bridge.jpg', alt: t('Tower Bridge at dawn'),
    credit: 'Fuzzypiggy · CC BY-SA 3.0',
  },
  {
    id: 'san-francisco', blurb: t('From the Gold Rush to the Golden Gate'),
    image: 'history/san-francisco/1937-the-golden-gate-bridge.jpg', alt: t('The Golden Gate Bridge'),
    credit: 'Frank Schulenburg · CC BY-SA 4.0',
  },
  {
    id: 'los-angeles', blurb: t('From a Spanish pueblo to a city of 4 million'),
    image: 'history/los-angeles/1935-griffith-observatory.jpg', alt: t('Griffith Observatory'),
    credit: 'Matthew Field · CC BY 2.5',
  },
  {
    id: 'shanghai', blurb: t('From a walled town to the towers of Pudong'),
    image: 'history/shanghai/2025-shanghai-today.jpg', alt: t('The Pudong skyline across the Huangpu'),
    credit: 'xiquinhosilva · CC BY 2.0',
  },
];

/** [month, day, year, title, timeline id, event slug, image] - see scripts/on-this-day.ts. */
type Row = [number, number, number, string, string, string, string];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LOCALE = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
/** "4 July" (or "4 Jul"), in the page's language. */
function dayMonth(m: number, d: number, short = false): string {
  if (isEnglish) return `${d} ${short ? MONTHS[m - 1].slice(0, 3) : MONTHS[m - 1]}`;
  return new Date(Date.UTC(2001, m - 1, d)).toLocaleDateString(LOCALE, { day: 'numeric', month: short ? 'short' : 'long', timeZone: 'UTC' });
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

/** Each timeline's picture (data/timeline-cards.json), fetched once. */
let cardsP: Promise<Map<string, Pic>> | null = null;
function cards(): Promise<Map<string, Pic>> {
  cardsP ??= fetch(new URL(localUrl('data/timeline-cards.json'), document.baseURI))
    .then((res) => (res.ok ? res.json() : []))
    .then((list: (Pic & { id: string })[]) => new Map(list.map((x) => [x.id, x])))
    .catch(() => new Map());
  return cardsP;
}

/** Put a picture (and its credit) into a card's picture box. */
function fillPic(box: HTMLElement, pic: Pic): void {
  const img = el('img');
  img.src = pic.image;
  img.alt = pic.alt;
  img.decoding = 'async';
  img.loading = 'lazy';
  box.prepend(img);
  if (pic.credit) box.append(el('span', 'home-credit', pic.credit));
}

export function setupHome(opts: {
  timelines: TimelineDef[];
  timelineHref: (t: TimelineDef, extra?: string) => string;
  eventHref: (timelineId: string, slug: string) => string;
  openPicker: () => void;
}): void {
  const { timelines, timelineHref, eventHref } = opts;
  const byId = new Map(timelines.map((t) => [t.id, t]));
  const home = el('section', 'home');
  home.id = 'home';
  home.setAttribute('aria-label', t('Choose a timeline'));

  const head = el('div', 'home-head');
  head.append(el('h2', 'home-title', t('Travel through history')), el('p', 'home-lede', t('Pick a story. Watch it unfold on a 3D globe, or test yourself.')));

  const grid = el('ul', 'home-choices');

  /** A card: the picture with a play mark, the name and a line - all one link to the timeline. */
  const card = (tl: TimelineDef, pic: { image: string; alt: string; credit: string }, line: string, how: string): HTMLLIElement => {
    const li = el('li', 'home-choice');
    const a = el('a', 'home-card');
    a.href = timelineHref(tl);
    a.setAttribute('aria-label', t('Watch {title}', { title: tl.title }));
    const picture = el('span', 'home-pic');
    const play = el('span', 'home-play');
    play.setAttribute('aria-hidden', 'true');
    picture.append(play);
    if (pic.image) fillPic(picture, pic);
    const text = el('span', 'home-text');
    text.append(el('strong', 'home-name', tl.title), el('span', 'home-span', line));
    a.append(picture, text);
    a.addEventListener('click', (e) => {
      trackBeforeLeaving('home_choice', { selected_timeline: tl.id, action: how });
      if (!plainClick(e)) return;
      e.preventDefault();
      leaveTo(a.href, tl.title);
    });
    li.append(a);
    return li;
  };

  // Five for where the visitor is (src/recommend.ts): two large, three below.
  const { ids: picks, audience } = recommended(new Set(byId.keys()));
  grid.classList.add('home-featured');
  const waiting: { id: string; pic: HTMLElement }[] = [];
  for (const id of picks) {
    const tl = byId.get(id)!;
    const c = CHOICES.find((x) => x.id === id);
    const li = card(tl, c ?? { image: '', alt: '', credit: '' }, c ? `${c.blurb} · ${tl.span}` : `${tl.span} · ${tl.summary}`, 'featured');
    if (!c) waiting.push({ id, pic: li.querySelector('.home-pic')! });
    grid.append(li);
  }
  track('home_recommend', { audience, picks: picks.join(',') });
  if (waiting.length)
    void cards().then((m) => {
      for (const w of waiting) {
        const p = m.get(w.id);
        if (p) fillPic(w.pic, p);
      }
    });

  const today = el('section', 'home-today');
  today.hidden = true;

  // The rest, six at a time, with pictures from data/timeline-cards.json (fetched on the first press).
  const more = el('ul', 'home-choices home-more');
  more.hidden = true;
  const rest = timelines.filter((t) => !picks.includes(t.id));
  let shown = 0;
  const all = el('button', 'home-all', t('Load more'));
  all.type = 'button';
  all.addEventListener('click', async () => {
    all.disabled = true;
    const pictures = await cards();
    const next = rest.slice(shown, shown + 6);
    for (const t of next) {
      const pic = CHOICES.find((c) => c.id === t.id) ?? pictures.get(t.id) ?? { image: '', alt: '', credit: '' };
      const li = card(t, pic, `${t.span} · ${t.summary}`, 'more');
      li.classList.add('is-new');
      more.append(li);
    }
    more.hidden = false;
    shown += next.length;
    track('home_load_more', { shown: picks.length + shown, total: timelines.length });
    all.disabled = false;
    all.hidden = shown >= rest.length;
    all.textContent = t('Load more ({n} left)', { n: num(rest.length - shown) });
  });
  all.textContent = t('Load more ({n} more timelines)', { n: num(rest.length) });

  // The five, on this day, then the rest as they are loaded, with Load more below them.
  home.append(head, grid, today, more, all);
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
    const res = await fetch(new URL(localUrl('data/on-this-day.json'), document.baseURI));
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
  title.append(el('span', 'home-kicker', exact ? t('On this day') : t('This week in history')), document.createTextNode(` ${dayMonth(m, d)}`));
  const list = el('ul', 'home-today-list');
  for (const r of picked) {
    const [rm, rd, year, name, tid, slug, image] = r;
    const tl = byId.get(tid)!;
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
    const when = exact ? formatYear(year) : `${dayMonth(rm, rd, true)} ${formatYear(year)}`;
    text.append(el('strong', '', name), el('span', 'home-event-meta', `${when} · ${tl.title}`));
    a.append(text, el('span', 'home-event-go', '›'));
    a.addEventListener('click', (e) => {
      trackBeforeLeaving('on_this_day_click', { selected_timeline: tid, stop_title: name, stop_year: year, exact });
      if (!plainClick(e)) return;
      e.preventDefault();
      leaveTo(a.href, tl.title);
    });
    list.append(el('li', '', undefined));
    list.lastElementChild!.append(a);
  }
  box.append(title, list);
  box.hidden = false;
  track('on_this_day_view', { events: picked.length, exact });
}

/**
 * Google Analytics through Firebase.
 *
 * `track(name, params)` can be called from anywhere at any time: Firebase is
 * loaded lazily (it is not needed to draw the globe), and events sent before
 * it is ready wait in a queue. Every event carries the open timeline.
 *
 * In `npm run dev` nothing is sent, so local work does not pollute the
 * reports. Add `?analytics=debug` to the URL to send events anyway, flagged
 * for Firebase's DebugView.
 *
 * Firebase web config is public by design: it names the project, it does not
 * grant access to it.
 */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDGr46Yynpiu2_U9DMDtbdrCsR5wDRkxU0',
  authDomain: 'timelines-e5e84.firebaseapp.com',
  projectId: 'timelines-e5e84',
  storageBucket: 'timelines-e5e84.firebasestorage.app',
  messagingSenderId: '945004854578',
  appId: '1:945004854578:web:f3f6b4b678b129c0d9eb2b',
  measurementId: 'G-PHMG5J5RQR',
};

type Params = Record<string, string | number | boolean | null | undefined>;
type Send = (name: string, params: Params) => void;

const debug = new URLSearchParams(location.search).get('analytics') === 'debug';
const enabled = !import.meta.env.DEV || debug;

let send: Send | null = null;
/** Sent with every event: which timeline the visitor is in. */
let timeline = 'picker';
const queue: [string, Params][] = [];

/** Record one event. Undefined and null params are dropped; strings are cut to GA's 100 characters. */
export function track(name: string, params: Params = {}): void {
  if (!enabled) return;
  const clean: Params = { timeline_id: timeline };
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 100) : v;
  }
  if (debug) clean.debug_mode = true;
  if (send) send(name, clean);
  else queue.push([name, clean]);
}

const PENDING = 'timelines:pending-events';

/**
 * For a click that leaves the page (a home card, an on-this-day link, a
 * timeline in the picker): GA sends in batches, and the unload would drop
 * it. Kept for the page it leads to, which sends it on arrival - still
 * marked with the timeline (or page) it was clicked on.
 */
export function trackBeforeLeaving(name: string, params: Params = {}): void {
  if (!enabled) return;
  try {
    const list: [string, Params][] = JSON.parse(sessionStorage.getItem(PENDING) ?? '[]');
    list.push([name, { timeline_id: timeline, ...params }]);
    sessionStorage.setItem(PENDING, JSON.stringify(list.slice(-10)));
  } catch {
    track(name, params);
  }
}

/** Start Firebase and tag every later event with the open timeline. */
export async function initAnalytics(timelineId: string | null): Promise<void> {
  timeline = timelineId ?? 'picker';
  if (!enabled) return;
  // Events from the click that brought the visitor here.
  try {
    const pending: [string, Params][] = JSON.parse(sessionStorage.getItem(PENDING) ?? '[]');
    sessionStorage.removeItem(PENDING);
    for (const [name, params] of pending) track(name, params);
  } catch {
    // Storage blocked: nothing was kept.
  }
  try {
    const [{ initializeApp }, fa] = await Promise.all([import('firebase/app'), import('firebase/analytics')]);
    if (!(await fa.isSupported())) return;
    const analytics = fa.getAnalytics(initializeApp(FIREBASE_CONFIG));
    fa.setUserProperties(analytics, {
      screen_size: `${screen.width}x${screen.height}`,
      first_timeline: timeline,
      reduced_motion: String(matchMedia('(prefers-reduced-motion: reduce)').matches),
    });
    send = (name, params) => fa.logEvent(analytics, name, params);
    for (const [name, params] of queue.splice(0)) send(name, params);
  } catch (err) {
    // Blocked by an ad blocker or offline: the site works the same without it.
    console.warn('Analytics unavailable', err);
  }
}

/** A short, stable name for a clicked control: its id, else its label or text. */
function controlName(el: Element): string {
  if (el.id) return el.id;
  const label = el.getAttribute('aria-label') ?? el.textContent ?? '';
  const cls = el.classList[0] ?? el.tagName.toLowerCase();
  return `${cls}: ${label.replace(/\s+/g, ' ').trim()}`;
}

/**
 * Every click on a button, link or input, as `ui_click` - a catch-all next to
 * the named events, so nothing clicked goes unseen.
 */
export function trackAllClicks(): void {
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest('button, a, input, select, [role="button"], summary');
      if (!el) return;
      const link = el instanceof HTMLAnchorElement ? el.href : undefined;
      track('ui_click', { control: controlName(el), link_url: link });
    },
    { capture: true }
  );
}

/** Uncaught errors, as GA's `exception` event. */
export function trackErrors(): void {
  window.addEventListener('error', (e) =>
    track('exception', { description: `${e.message} @ ${e.filename}:${e.lineno}`, fatal: false })
  );
  window.addEventListener('unhandledrejection', (e) =>
    track('exception', { description: String(e.reason?.message ?? e.reason), fatal: false })
  );
}

/** Calls `fn` once the calls stop for `ms`: a slider drag reports where it settled, not every step. */
export function settle<A extends unknown[]>(fn: (...args: A) => void, ms: number): (...args: A) => void {
  let timer = 0;
  return (...args: A) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  };
}

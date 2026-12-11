/**
 * Google Analytics through Firebase (the same setup as power-globe's).
 *
 * `track(name, params)` can be called from anywhere at any time: Firebase is
 * loaded lazily (the game does not need it to start), and events sent before
 * it is ready wait in a queue. Every event carries where the player is
 * (`screen`: title, story, command, battle, solar, debrief, end) and the
 * war's difficulty once one is on.
 *
 * In `npm run dev` nothing is sent, so local play does not pollute the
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
  appId: '1:945004854578:web:6dce4a84ec3fb315d9eb2b',
  measurementId: 'G-N7DVLEDQYW',
};

type Params = Record<string, string | number | boolean | null | undefined>;
type Send = (name: string, params: Params) => void;

const debug = new URLSearchParams(location.search).get('analytics') === 'debug';
const enabled = !import.meta.env.DEV || debug;

let send: Send | null = null;
const context: Params = { screen: 'title' };
const queue: [string, Params][] = [];

/** Where the player is now, and the war's difficulty: sent with every later event. */
export function setContext(screen: string, difficulty?: string): void {
  context.screen = screen;
  if (difficulty) context.difficulty = difficulty;
}

/** Record one event. Undefined and null params are dropped; strings are cut to GA's 100 characters. */
export function track(name: string, params: Params = {}): void {
  if (!enabled) return;
  const clean: Params = { ...context };
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    clean[k] = typeof v === 'string' ? v.slice(0, 100) : v;
  }
  for (const k of Object.keys(clean)) if (clean[k] === undefined) delete clean[k];
  if (debug) clean.debug_mode = true;
  if (send) send(name, clean);
  else queue.push([name, clean]);
}

/** Start Firebase; events tracked before this are sent once it is up. */
export async function initAnalytics(): Promise<void> {
  if (!enabled) return;
  try {
    const [{ initializeApp }, fa] = await Promise.all([import('firebase/app'), import('firebase/analytics')]);
    if (!(await fa.isSupported())) return;
    const analytics = fa.getAnalytics(initializeApp(FIREBASE_CONFIG));
    fa.setUserProperties(analytics, {
      screen_size: `${screen.width}x${screen.height}`,
      touch: String(matchMedia('(pointer: coarse)').matches),
    });
    send = (name, params) => fa.logEvent(analytics, name, params);
    for (const [name, params] of queue.splice(0)) send(name, params);
  } catch (err) {
    // Blocked by an ad blocker or offline: the game plays the same without it.
    console.warn('Analytics unavailable', err);
  }
}

/** A short, stable name for a clicked control: its data action, else its id, label or text. */
function controlName(el: Element): string {
  const ds = (el as HTMLElement).dataset ?? {};
  const action = Object.entries(ds).find(([k]) => k !== 'tip' && k !== 'cost');
  if (action) return `${action[0]}: ${action[1]}`;
  if (el.id) return el.id;
  const label = el.getAttribute('aria-label') ?? el.textContent ?? '';
  const cls = el.classList[0] ?? el.tagName.toLowerCase();
  return `${cls}: ${label.replace(/\s+/g, ' ').trim()}`;
}

/** Every click on a button, as `ui_click`: a catch-all next to the named events. */
export function trackAllClicks(): void {
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as Element | null)?.closest('button, a, [role="button"]');
      if (el) track('ui_click', { control: controlName(el) });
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

/**
 * Google Analytics through Firebase (the same Firebase project as invaders-of-space, its own web app).
 *
 * `track(name, params)` can be called from anywhere at any time: Firebase is loaded lazily (the game
 * does not need it to start), and events sent before it is ready wait in a queue. Every event carries
 * where the player is (`screen`), their level and wanted stars.
 *
 * Most gameplay events come from `watchGame(game)`, called once a frame: it compares the game's state
 * with the last frame and reports what changed (level ups, stars, cars, buildings, skills, jobs started,
 * weapons, districts, deaths, game over). Things a diff cannot see (a job completed vs failed, a shop
 * purchase, loot, menu choices) call `track` where they happen.
 *
 * In `npm run dev` nothing is sent, so local play does not pollute the reports. Add `?analytics=debug`
 * to the URL to send events anyway, flagged for Firebase's DebugView.
 *
 * Never sent: the fighter's name or anything typed. Firebase web config is public by design: it names
 * the project, it does not grant access to it.
 */
import type { Game } from './game/game';
import { CARS, WEAPONS, isLawCar } from './game/types';
import { SLOTS, QUALITY, type Item } from './game/gear';
import { SKILLS } from './game/skills';

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDGr46Yynpiu2_U9DMDtbdrCsR5wDRkxU0',
  authDomain: 'timelines-e5e84.firebaseapp.com',
  projectId: 'timelines-e5e84',
  storageBucket: 'timelines-e5e84.firebasestorage.app',
  messagingSenderId: '945004854578',
  appId: '1:945004854578:web:bf2ada3e9996e62dd9eb2b',
  measurementId: 'G-MZQGTM8B7K',
};

type Params = Record<string, string | number | boolean | null | undefined>;
type Send = (name: string, params: Params) => void;

const debug = new URLSearchParams(location.search).get('analytics') === 'debug';
const enabled = !import.meta.env.DEV || debug;

let send: Send | null = null;
const context: Params = { screen: 'loading' };
const queue: [string, Params][] = [];

/** Where the player is now (title, create, play, paused, over, map, skills, inventory, indoors). */
export function setScreen(screen: string): void {
  context.screen = screen;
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

/** Uncaught errors, as GA's `exception` event. */
export function trackErrors(): void {
  window.addEventListener('error', (e) =>
    track('exception', { description: `${e.message} @ ${e.filename}:${e.lineno}`, fatal: false })
  );
  window.addEventListener('unhandledrejection', (e) =>
    track('exception', { description: String(e.reason?.message ?? e.reason), fatal: false })
  );
}

/** A gear item as event params. */
export const itemParams = (it: Item): Params => ({
  item: it.name, slot: SLOTS[it.slot], quality: QUALITY[it.q].name, item_level: it.ilvl,
});

// ------------------------------------------------------------------ state watcher

interface Seen {
  phase: string; level: number; wanted: number; peak: number; car: number; carType: number;
  interior: number; inT: number; overlay: string | null; skills: number; job: string | null;
  ammo: number[]; lives: number; waypoint: string | null; districts: number; runT: number; bestCombo: number;
}
let seen: Seen | null = null;

/** Takedowns this run (knocked out and killed), sent with deaths and game over rather than one event each. */
let takedowns = 0, kills = 0;
export function noteTakedown(dead: boolean): void { takedowns++; if (dead) kills++; }

const snapshot = (g: Game): Seen => ({
  phase: g.phase, level: g.progress.level, wanted: g.wanted, peak: 0,
  car: g.player.car?.id ?? -1, carType: g.player.car?.type ?? -1,
  interior: g.interior?.building ?? -1, inT: 0, overlay: g.overlay,
  skills: g.progress.owned.size, job: g.progress.missions.run?.job.id ?? null,
  ammo: [...g.ammo], lives: g.lives, waypoint: null, districts: g.progress.districts.size, runT: 0, bestCombo: 0,
});

/** Compare the game with the last frame and report what changed. Call once a frame. */
export function watchGame(g: Game, dt: number): void {
  if (!enabled) return;
  const s = seen ?? (seen = snapshot(g));
  const pr = g.progress, p = g.player;
  context.level = pr.level;
  context.wanted = g.wanted;
  const playing = g.phase === 'play';
  if (playing && !g.overlay) s.runT += dt;
  if (g.combo > s.bestCombo) s.bestCombo = g.combo;

  // Deaths, arrests, game over.
  if (g.phase !== s.phase) {
    if (g.phase === 'wasted' || g.phase === 'busted') {
      track('player_down', { cause: g.phase, takedowns, kills, stars: s.wanted, lives_left: g.lives, in_car: s.car >= 0, indoors: s.interior >= 0 });
    } else if (g.phase === 'over') {
      track('game_over', { score: g.score, level: pr.level, money: g.money, play_seconds: Math.round(s.runT), best_combo: s.bestCombo, takedowns, kills });
    }
    if (s.phase === 'attract' && playing) { s.runT = 0; s.bestCombo = 0; takedowns = 0; kills = 0; }
    s.phase = g.phase;
  }

  // Level ups.
  if (pr.level > s.level) track('level_up', { level: pr.level, character: 'player' });
  s.level = pr.level;

  // Wanted stars: every new star, and getting away (stars back to zero while still free).
  if (g.wanted > s.wanted && playing) track('wanted_up', { stars: g.wanted });
  if (g.wanted > s.peak) s.peak = g.wanted;
  if (g.wanted === 0 && s.peak > 0) {
    if (playing) track('wanted_escape', { stars: s.peak });
    s.peak = 0;
  }
  s.wanted = g.wanted;

  // Cars.
  const car = p.car?.id ?? -1;
  if (car !== s.car) {
    if (car >= 0 && p.car) {
      const law = isLawCar(p.car.type);
      track('car_enter', { car: CARS[p.car.type]?.name, law_car: law });
      s.carType = p.car.type;
    } else if (s.carType >= 0 && playing) track('car_exit', { car: CARS[s.carType]?.name });
    s.car = car;
  }

  // Buildings.
  const inside = g.interior?.building ?? -1;
  if (inside !== s.interior) {
    if (inside >= 0 && g.interior) {
      track('building_enter', { building: g.interior.name, building_type: g.interior.type, public_place: g.interior.public });
      s.inT = 0;
    } else if (s.interior >= 0) track('building_exit', { seconds: Math.round(s.inT) });
    s.interior = inside;
  }
  if (inside >= 0) s.inT += dt;

  // Overlays: world map, skill tree, gear.
  if (g.overlay !== s.overlay) {
    if (g.overlay) track('overlay_open', { overlay: g.overlay });
    s.overlay = g.overlay;
  }

  // Skills learned (from the tree; the dev menu does not run in production).
  if (pr.owned.size !== s.skills) {
    if (pr.owned.size > s.skills && learnedReady) {
      for (const n of SKILLS) {
        if (pr.owned.has(n.id) && !learned.has(n.id)) track('skill_learn', { skill: n.name, branch: n.branch, cost: n.cost, combo_move: !!n.move });
      }
    }
    s.skills = pr.owned.size;
    learned.clear();
    for (const id of pr.owned) learned.add(id);
  }
  if (!learnedReady) { for (const id of pr.owned) learned.add(id); learnedReady = true; }

  // Jobs started (completion and failure are tracked in missions.ts).
  const job = pr.missions.run?.job ?? null;
  if ((job?.id ?? null) !== s.job) {
    if (job) track('job_start', { job: job.name, job_kind: job.kind, job_level: job.level });
    s.job = job?.id ?? null;
  }

  // New weapons in hand.
  for (let i = 1; i < g.ammo.length; i++) {
    if (g.ammo[i] > 0 && !(s.ammo[i] > 0) && playing) track('weapon_get', { weapon: WEAPONS[i].name });
    s.ammo[i] = g.ammo[i];
  }

  // Waypoints set on the world map (a place's name, or MARKER for open ground).
  const wp = pr.waypoint && pr.waypoint.poi !== 'job' ? pr.waypoint.label : null;
  if (wp !== s.waypoint) {
    if (wp) track('map_waypoint', { target: wp, place: !!pr.waypoint?.poi });
    s.waypoint = wp;
  }

  // Extra lives.
  if (g.lives > s.lives && playing) track('extra_life', { lives: g.lives, score: g.score });
  s.lives = g.lives;

  // Districts seen for the first time.
  if (pr.districts.size > s.districts) {
    const names = [...pr.districts];
    for (const d of names.slice(s.districts)) track('district_discover', { district: d });
  }
  s.districts = pr.districts.size;
}

const learned = new Set<string>();
let learnedReady = false;

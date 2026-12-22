/**
 * Jobs: small, data-driven missions placed at real spots on the map. Each kind has a giver marker
 * (a 'mission' POI), a level requirement and rewards that scale with your level. Several are on offer
 * at once (more slots as you level); one runs at a time. Walk into a marker and press E.
 *
 *  delivery  pick up at a shop or restaurant, reach another door in time
 *  cash      collect the cash drops scattered around a district in time
 *  gang      beat N gang members in their turf (Yakuza, later Bosozoku)
 *  race      drive through checkpoints along the streets in time (needs a car)
 *  steal     find a specific car type and bring it to a garage (car park)
 *  escape    the police get a tip-off: survive and lose N stars
 *
 * Which place a job uses is picked from a seed per (kind, slot, serial); the serial goes up when the
 * job is completed (failing lets you retry the same job). Progress persists the serials.
 */
import { AK, ENTRY, RC } from '../map';
import { PAL } from '../palette';
import { hash1, rng } from '../util';
import { startWalk } from './chars';
import type { Game } from './game';
import type { Poi, Progress } from './progress';
import { AI, CAR, CARS, KIND, ST, type Car } from './types';
import { track } from '../analytics';

export type JobKind = 'delivery' | 'cash' | 'gang' | 'race' | 'steal' | 'escape';

interface KindDef { kind: JobKind; level: number; xp: number; yen: number; name: string; color: string; }
export const JOB_KINDS: readonly KindDef[] = [
  { kind: 'delivery', level: 1, xp: 70, yen: 400, name: 'DELIVERY', color: '#ffe040' },
  { kind: 'cash', level: 2, xp: 80, yen: 300, name: 'CASH DROP', color: '#5dff7a' },
  { kind: 'gang', level: 3, xp: 110, yen: 600, name: 'TURF WAR', color: '#ff4f9a' },
  { kind: 'race', level: 5, xp: 120, yen: 700, name: 'STREET RACE', color: '#2ee6ff' },
  { kind: 'steal', level: 7, xp: 150, yen: 900, name: 'CAR THEFT', color: '#ff8a2a' },
  { kind: 'escape', level: 9, xp: 160, yen: 800, name: 'HOT PURSUIT', color: '#a66bff' },
];
const BIKER_LEVEL = 9;
const SLOT2_LEVEL = 13;
const SLOT3_LEVEL = 30;
const ELITE_LEVEL = 40;
/** Car types you may be asked to steal, from a level. */
const STEAL_CARS: readonly [number, number][] = [[CAR.taxi, 7], [CAR.kei, 7], [CAR.van, 7], [CAR.sedan, 7], [CAR.rocket, 16], [CAR.police, 24], [CAR.gang, 34]];
/** Stars for HOT PURSUIT from a level. */
const ESCAPE_STARS: readonly [number, number][] = [[2, 9], [3, 20], [4, 34], [5, 44]];

/** Job-related lines for the level-up banner and the map's ladder. */
export function jobUnlocks(l: number): string[] {
  const out: string[] = [];
  for (const k of JOB_KINDS) if (k.level === l && l > 1) out.push(`NEW JOB: ${k.name}`);
  if (l === BIKER_LEVEL) out.push('TURF WAR: BOSOZOKU');
  if (l === SLOT2_LEVEL || l === SLOT3_LEVEL) out.push('MORE JOBS ON OFFER');
  if (l === ELITE_LEVEL) out.push('ELITE JOBS: x1.5 PAY');
  for (const [t, lv] of STEAL_CARS) if (lv === l && lv > 7) out.push(`CAR THEFT: ${CARS[t].name}`);
  for (const [s, lv] of ESCAPE_STARS) if (lv === l && lv > 9) out.push(`HOT PURSUIT: ${s} STARS`);
  return out;
}

export interface Job {
  id: string; kind: JobKind; key: string; name: string; color: string;
  /** Who gives it / where, shown on the map and the prompt. */
  title: string; giver: string; brief: string;
  x: number; z: number; level: number; xp: number; yen: number; time: number;
  /** Destination (delivery, gang turf centre, steal garage). */
  tx: number; tz: number; tr: number; dest: string;
  /** Flat x, z list: cash drops or race checkpoints. */
  pts: number[];
  count: number; who: number; car: number; stars: number;
  promptOpen: string; promptLocked: string;
}

interface Run { job: Job; left: number; stage: number; got: number; idx: number; car: Car | null; scanT: number; spawnT: number; taken: Uint8Array; }

const NONE = NaN;

/** Names for the HUD: at most ~20 characters, cut at a word. */
function short(s: string): string {
  if (s.length <= 20) return s;
  const cut = s.lastIndexOf(' ', 20);
  return s.slice(0, cut > 8 ? cut : 20);
}

export class Missions {
  offers: Job[] = [];
  run: Run | null = null;
  /** The offer the player stands on, or null. */
  near: Job | null = null;
  /** Current objective line ('' when no job runs), and its target (NaN when there is none). */
  objective = '';
  tx = NONE;
  tz = NONE;
  private poiList: Poi[] = [];
  private scratch: number[] = [];
  private lots: { x: number; z: number }[] | null = null;

  constructor(readonly g: Game, readonly prog: Progress) {}

  /** Seconds left on the running job. */
  get left(): number { return this.run ? Math.max(0, this.run.left) : 0; }

  pois(): Poi[] { return this.poiList; }

  // ---------------------------------------------------------------- offers

  /** Rebuilds the jobs on offer for the current level (call on load, level-up, and when a job ends). */
  refresh(): void {
    const L = this.prog.level;
    const slots = L >= SLOT3_LEVEL ? 3 : L >= SLOT2_LEVEL ? 2 : 1;
    const offers: Job[] = [];
    JOB_KINDS.forEach((def, ki) => {
      if (def.level > L + 6) return;
      const n = def.level <= L ? slots : 1;
      for (let s = 0; s < n; s++) {
        const key = `${def.kind}${s}`;
        const serial = this.prog.serial[key] ?? 0;
        for (let tries = 0; tries < 5; tries++) {
          const j = this.make(def, ki, s, serial, tries, L);
          if (!j) continue;
          if (offers.some((o) => Math.hypot(o.x - j.x, o.z - j.z) < 45)) continue;
          offers.push(j);
          break;
        }
      }
    });
    this.offers = offers;
    this.poiList = offers.map((j) => ({ id: j.id, kind: 'mission', name: j.title, x: j.x, z: j.z, unlockLevel: j.level, building: -1 }));
  }

  private make(def: KindDef, ki: number, slot: number, serial: number, tries: number, L: number): Job | null {
    const g = this.g;
    const r = rng(Math.floor(hash1(ki * 7919 + slot * 131 + serial * 17 + tries * 7 + 3) * 0xffffffff) | 1);
    const elite = L >= ELITE_LEVEL ? 1.5 : 1;
    const scale = 1 + 0.14 * (L - 1);
    const j: Job = {
      id: `job:${def.kind}${slot}`, kind: def.kind, key: `${def.kind}${slot}`, name: def.name, color: def.color,
      title: def.name, giver: def.name, brief: '', x: 0, z: 0, level: def.level,
      xp: Math.round(def.xp * scale * elite / 5) * 5, yen: Math.round(def.yen * (1 + 0.1 * (L - 1)) * elite / 10) * 10, time: 0,
      tx: NONE, tz: NONE, tr: 0, dest: '', pts: [], count: 0, who: -1, car: -1, stars: 0, promptOpen: '', promptLocked: '',
    };
    const lvl = Math.max(L, def.level);
    const doors = g.indoor.doors;
    switch (def.kind) {
      case 'delivery': {
        const from = doors.filter((d) => !d.gun && (d.type === ENTRY.restaurant || d.type === ENTRY.konbini || d.type === ENTRY.cafe) && this.prog.doorUnlocked(d.type, false));
        if (!from.length) return null;
        const a = from[Math.floor(r() * from.length)];
        const dmin = 220 + Math.min(450, lvl * 12), dmax = dmin + 320;
        const to = doors.filter((d) => d !== a && d.pub && !d.gun && d.name.length <= 22 && d.type !== ENTRY.library && d.type !== ENTRY.shrine && (() => { const dd = Math.hypot(d.x - a.x, d.z - a.z); return dd > dmin && dd < dmax; })());
        if (!to.length) return null;
        const b = to[Math.floor(r() * to.length)];
        const p = this.outside(a.x, a.z, a.angle);
        const q = this.outside(b.x, b.z, b.angle);
        if (!p || !q) return null;
        [j.x, j.z] = p; [j.tx, j.tz] = q;
        const dist = Math.hypot(q[0] - p[0], q[1] - p[1]);
        j.time = Math.round(dist * 1.45 / 6.2 * Math.max(0.7, 1.08 - lvl * 0.008) + 20);
        j.giver = short(a.name); j.dest = short(b.name);
        j.title = `DELIVERY: ${j.giver}`;
        j.brief = `Rush this order to ${j.dest}. You've got ${j.time} seconds!`;
        break;
      }
      case 'cash': {
        const ds = g.map.districts;
        if (!ds.length) return null;
        const d = ds[Math.floor(r() * ds.length)];
        const p = this.sidewalk(d.x, d.z, 8, 60, r);
        if (!p) return null;
        [j.x, j.z] = p;
        j.count = Math.min(10, 4 + Math.floor(lvl / 8));
        for (let k = 0; k < 40 && j.pts.length < j.count * 2; k++) {
          const q = this.sidewalk(d.x, d.z, 20, 130 + Math.min(60, lvl * 2), r);
          if (!q) continue;
          let ok = Math.hypot(q[0] - j.x, q[1] - j.z) > 15;
          for (let i = 0; ok && i < j.pts.length; i += 2) if (Math.hypot(j.pts[i] - q[0], j.pts[i + 1] - q[1]) < 25) ok = false;
          if (ok) j.pts.push(q[0], q[1]);
        }
        j.count = j.pts.length / 2;
        if (j.count < 3) return null;
        j.time = 55 + j.count * 13;
        j.giver = short(d.name); j.dest = j.giver;
        j.title = `CASH DROP: ${j.giver}`;
        j.brief = `Someone dropped a bag full of yen all over ${d.name}. ${j.count} bundles. Grab them before the cops do!`;
        break;
      }
      case 'gang': {
        const turfs = g.turfs.filter((t) => t.kind === KIND.yakuza || L >= BIKER_LEVEL);
        if (!turfs.length) return null;
        const t = turfs[(slot + serial) % turfs.length];
        const ang = r() * Math.PI * 2, rr = t.r + 25 + r() * 30;
        const p = this.sidewalk(t.x + Math.cos(ang) * rr, t.z + Math.sin(ang) * rr, 0, 45, r);
        if (!p) return null;
        [j.x, j.z] = p; j.tx = t.x; j.tz = t.z; j.tr = t.r;
        j.who = t.kind;
        j.count = Math.min(10, 3 + Math.floor(lvl / 7));
        j.time = 150 + j.count * 15;
        const gang = t.kind === KIND.yakuza ? 'YAKUZA' : 'BOSOZOKU';
        j.giver = gang; j.dest = gang;
        j.title = `TURF WAR: ${gang}`;
        j.brief = `The ${gang === 'YAKUZA' ? 'Yakuza' : 'Bosozoku'} are squeezing the shops. Go put ${j.count} of them on the pavement.`;
        break;
      }
      case 'race': {
        const ds = g.map.districts;
        if (!ds.length) return null;
        const d = ds[Math.floor(r() * ds.length)];
        const G = g.drive;
        const edges = G.near(d.x, d.z, 0, 220, this.scratch).filter((e) => G.cls[e] <= RC.tertiary && !G.dead[e]);
        if (!edges.length) return null;
        let e = edges[Math.floor(r() * edges.length)];
        const [sx, sz] = g.lanePoint(e, 0.5);
        const p = this.sidewalk(sx, sz, 0, 25, r);
        if (!p) return null;
        [j.x, j.z] = p;
        const n = Math.min(10, 5 + Math.floor(lvl / 10));
        const gap = 120 + Math.min(60, lvl * 2);
        let acc = 0, total = 0, lx = sx, lz = sz;
        for (let k = 0; k < 400 && j.pts.length < n * 2; k++) {
          acc += G.len[e];
          if (acc >= gap) {
            acc = 0;
            const [cx, cz] = g.lanePoint(e, 1);
            total += Math.hypot(cx - lx, cz - lz) * 1.25;
            lx = cx; lz = cz;
            j.pts.push(cx, cz);
          }
          const nx = G.next(e, r(), (o) => (G.cls[o] <= RC.tertiary ? 1 : 0) + (G.dead[o] ? -5 : 0) + r());
          if (nx < 0) break;
          e = nx;
        }
        j.count = j.pts.length / 2;
        if (j.count < 3) return null;
        j.time = Math.round(total / (12 + Math.min(8, lvl * 0.15)) + 15);
        j.giver = short(d.name); j.dest = j.giver;
        j.title = `STREET RACE: ${j.giver}`;
        j.brief = `${j.count} checkpoints round ${d.name} in ${j.time} seconds. Bring your own wheels.`;
        break;
      }
      case 'steal': {
        const lots = this.carParks();
        if (!lots.length) return null;
        const lot = lots[Math.floor(r() * lots.length)];
        const p = this.sidewalk(lot.x, lot.z, 0, 30, r);
        if (!p) return null;
        [j.x, j.z] = p; j.tx = lot.x; j.tz = lot.z;
        const cars = STEAL_CARS.filter(([, lv]) => lv <= lvl);
        j.car = cars[Math.floor(r() * cars.length)][0];
        j.time = 240;
        j.giver = 'GARAGE'; j.dest = 'THE GARAGE';
        j.title = `CAR THEFT: ${CARS[j.car].name}`;
        j.brief = `I've got a buyer for a ${CARS[j.car].name.toLowerCase()}. Find one and bring it here. Fewer dents, more yen.`;
        break;
      }
      case 'escape': {
        const ds = g.map.districts;
        if (!ds.length) return null;
        const d = ds[Math.floor(r() * ds.length)];
        const p = this.sidewalk(d.x, d.z, 20, 120, r);
        if (!p) return null;
        [j.x, j.z] = p;
        let s = 2;
        for (const [st, lv] of ESCAPE_STARS) if (lv <= lvl) s = st;
        j.stars = s;
        j.time = 150 + s * 40;
        j.giver = d.name; j.dest = '';
        j.title = `HOT PURSUIT: ${s} STARS`;
        j.brief = `Someone tipped off the police about you. ${s} stars, ${j.time} seconds: shake them off and stay alive.`;
        break;
      }
    }
    j.promptOpen = `E: ${j.title} - \u00a5${j.yen} +${j.xp} XP`;
    j.promptLocked = `${j.name}: LOCKED - LEVEL ${j.level}`;
    return j;
  }

  /** A point just outside a door (3 m out along its normal), or the nearest sidewalk. */
  private outside(x: number, z: number, ang: number): [number, number] | null {
    const g = this.g;
    for (const d of [3.2, 2.2, 4.5]) {
      const px = x + Math.cos(ang) * d, pz = z + Math.sin(ang) * d;
      if (!g.cityGrid.blocked(px, pz, 0.5)) return [px, pz];
    }
    const e = g.walk.closest(x, z);
    return e >= 0 ? g.sidewalkPoint(e, 0.5, 1) : null;
  }

  /** A free sidewalk spot between r0 and r1 from (x, z). */
  private sidewalk(x: number, z: number, r0: number, r1: number, r: () => number): [number, number] | null {
    const g = this.g;
    const edges = g.walk.near(x, z, r0, r1, this.scratch);
    for (let k = 0; k < 8 && edges.length; k++) {
      const e = edges[Math.floor(r() * edges.length)];
      if (g.walk.cls[e] === RC.steps) continue;
      const p = g.sidewalkPoint(e, 0.25 + r() * 0.5, r() < 0.5 ? 1 : -1);
      if (!g.cityGrid.blocked(p[0], p[1], 0.5)) return p;
    }
    return null;
  }

  private carParks(): { x: number; z: number }[] {
    if (this.lots) return this.lots;
    const g = this.g, out: { x: number; z: number }[] = [];
    for (const a of g.map.areas) {
      if (a.kind !== AK.parking) continue;
      const rg = a.ring;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < rg.length; i += 2) { x0 = Math.min(x0, rg[i]); x1 = Math.max(x1, rg[i]); z0 = Math.min(z0, rg[i + 1]); z1 = Math.max(z1, rg[i + 1]); }
      if ((x1 - x0) * (z1 - z0) < 300) continue;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (g.cityGrid.blocked(cx, cz, 1.5)) continue;
      out.push({ x: cx, z: cz });
    }
    // No car parks: a quiet street corner will do.
    if (!out.length) for (const d of g.map.districts) { const e = g.drive.closest(d.x, d.z); if (e >= 0) { const [x, z] = g.lanePoint(e, 0.5); out.push({ x, z }); } }
    return (this.lots = out);
  }

  // ---------------------------------------------------------------- running

  /** E pressed: start the job you stand on. True if the key was used. */
  tryStart(): boolean {
    const g = this.g, j = this.near;
    if (this.run || !j || g.interior) return false;
    if (j.level > this.prog.level) {
      g.say('JOB BOARD', `Not for rookies. Come back at level ${j.level}.`, j.color, -1);
      g.sfx.denied();
      return true;
    }
    const p = g.player;
    if (j.kind === 'race' && !p.car) { g.say(j.giver, 'You need wheels for this one. Go grab a car.', j.color, -1); g.sfx.denied(); return true; }
    this.run = { job: j, left: j.time, stage: 0, got: 0, idx: 0, car: null, scanT: 0, spawnT: 0, taken: new Uint8Array(j.pts.length / 2) };
    g.say(j.giver, j.brief, j.color, -1);
    g.msg(j.name, j.color, true);
    g.sfx.coin();
    if (j.kind === 'escape') g.setWanted(Math.max(g.wanted, j.stars));
    this.objective = '';
    return true;
  }

  update(dt: number): void {
    const g = this.g, p = g.player;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    if (!this.run) {
      this.near = null;
      if (g.interior) return;
      const R = p.car ? 5 : 2.6;
      for (const j of this.offers) {
        if (Math.abs(j.x - px) < R && Math.abs(j.z - pz) < R && Math.hypot(j.x - px, j.z - pz) < R) { this.near = j; break; }
      }
      const j = this.near;
      if (j && !g.prompt && !g.indoor.busy) g.prompt = j.level > this.prog.level ? j.promptLocked : j.kind === 'race' && !p.car ? 'RACE: GET A CAR FIRST' : j.promptOpen;
      return;
    }
    const run = this.run, j = run.job;
    run.left -= dt;
    if (run.left <= 0 && j.kind !== 'escape') { this.fail('OUT OF TIME'); return; }
    if (g.interior && j.kind !== 'escape' && j.kind !== 'delivery') return;
    const car = p.car;
    switch (j.kind) {
      case 'delivery': {
        if (g.interior) return;
        this.setObjective(`DELIVER TO ${j.dest}`, j.tx, j.tz);
        if (Math.hypot(j.tx - px, j.tz - pz) < (car ? 7 : 4)) this.complete();
        break;
      }
      case 'cash': {
        let best = -1, bd = Infinity;
        const R = car ? 3.5 : 2;
        for (let i = 0; i < run.taken.length; i++) {
          if (run.taken[i]) continue;
          const d = Math.hypot(j.pts[i * 2] - px, j.pts[i * 2 + 1] - pz);
          if (d < R) {
            run.taken[i] = 1; run.got++;
            g.earn(Math.round(j.yen * 0.12 / 10) * 10, j.pts[i * 2], j.pts[i * 2 + 1]);
            g.sfx.coin();
            g.fx.emit(6, j.pts[i * 2], 1, j.pts[i * 2 + 1], 12);
            continue;
          }
          if (d < bd) { bd = d; best = i; }
        }
        if (run.got >= j.count) { this.complete(); return; }
        this.setObjective(`CASH ${run.got}/${j.count}`, j.pts[best * 2], j.pts[best * 2 + 1]);
        break;
      }
      case 'gang': {
        const inTurf = Math.hypot(px - j.tx, pz - j.tz) < j.tr;
        if (!inTurf) { this.setObjective(`GO TO THE ${j.dest} TURF ${run.got}/${j.count}`, j.tx, j.tz); break; }
        run.scanT -= dt; run.spawnT -= dt;
        if (run.scanT <= 0) {
          run.scanT = 0.5;
          let best: { x: number; z: number } | null = null, bd = 90, n = 0;
          for (const c of g.chars) {
            if (!c.active || c.kind !== j.who || c.state === ST.dead || c.room !== g.room) continue;
            const d = Math.hypot(c.x - px, c.z - pz);
            if (d < 75) n++;
            if (d < bd) { bd = d; best = c; }
          }
          if (n < 3 && run.spawnT <= 0) { run.spawnT = 2.5; this.spawnGang(j, px, pz); }
          this.setObjective(`BEAT THE ${j.dest} ${run.got}/${j.count}`, best ? best.x : NONE, best ? best.z : NONE);
        }
        break;
      }
      case 'race': {
        const cx = j.pts[run.idx * 2], cz = j.pts[run.idx * 2 + 1];
        this.setObjective(`CHECKPOINT ${run.idx + 1}/${j.count}`, cx, cz);
        if (Math.hypot(cx - px, cz - pz) < 10) {
          run.idx++;
          g.sfx.tick();
          g.fx.emit(6, cx, 1.5, cz, 14);
          if (run.idx >= j.count) { this.complete(); return; }
          run.left += 2;
        }
        break;
      }
      case 'steal': {
        const want = CARS[j.car].name;
        if (car && car.type === j.car && car.hp > 0) {
          if (run.car !== car) { run.car = car; g.msg('NOW TO THE GARAGE', j.color, false); if (j.car === CAR.police) g.crime(150, px, pz); }
          this.setObjective(`BRING THE ${want} TO THE GARAGE`, j.tx, j.tz);
          if (Math.hypot(j.tx - px, j.tz - pz) < 10 && Math.hypot(car.vx, car.vz) < 5) this.deliverCar(car);
          break;
        }
        if (run.car && (!run.car.active || run.car.hp <= 0)) { run.car = null; g.msg(`FIND ANOTHER ${want}`, '#ff6a6a', false); }
        run.scanT -= dt; run.spawnT -= dt;
        if (run.scanT <= 0) {
          run.scanT = 0.5;
          const c = run.car && run.car.active ? run.car : this.nearestCar(j.car, px, pz, 350);
          if (!c && run.spawnT <= 0) { run.spawnT = 4; this.plantCar(j.car, px, pz); }
          this.setObjective(run.car ? `GET BACK IN THE ${want}` : `FIND A ${want}`, c ? c.x : NONE, c ? c.z : NONE);
        }
        break;
      }
      case 'escape': {
        if (run.stage === 0 && g.wanted >= Math.min(j.stars, 1)) run.stage = 1;
        if (run.stage === 1 && g.wanted === 0) { this.complete(); return; }
        if (run.left <= 0) { this.fail('THEY GOT YOUR SCENT'); return; }
        this.setObjective('LOSE THE COPS', NONE, NONE);
        break;
      }
    }
  }

  /** The player killed someone of `kind`. */
  onKill(kind: number): void {
    const run = this.run;
    if (!run || run.job.kind !== 'gang' || kind !== run.job.who) return;
    const j = run.job, p = this.g.player;
    if (Math.hypot(p.x - j.tx, p.z - j.tz) > j.tr + 40) return;
    run.got++;
    if (run.got >= j.count) this.complete();
    else { this.objective = ''; run.scanT = 0; }
  }

  private setObjective(text: string, x: number, z: number): void {
    const pr = this.prog;
    this.tx = x; this.tz = z;
    if (text !== this.objective) {
      this.objective = text;
      const w = pr.waypoint;
      if (x === x) {
        // A job's waypoint replaces anything except a place the player clicked since.
        if (!w || w.poi === 'job' || w.poi === null) pr.waypoint = { x, z, label: text, poi: 'job' };
      } else if (w && w.poi === 'job') pr.waypoint = null;
    } else {
      const w = pr.waypoint;
      if (w && w.poi === 'job') { if (x === x) { w.x = x; w.z = z; } else pr.waypoint = null; }
      else if (!w && x === x) pr.waypoint = { x, z, label: text, poi: 'job' };
    }
  }

  private spawnGang(j: Job, px: number, pz: number): void {
    const g = this.g;
    const edges = g.walk.near(px, pz, 40, 65, this.scratch);
    for (let k = 0; k < 6 && edges.length; k++) {
      const e = edges[Math.floor(Math.random() * edges.length)];
      const side = Math.random() < 0.5 ? 1 : -1;
      const [x, z] = g.sidewalkPoint(e, 0.2 + Math.random() * 0.6, side);
      if (g.cityGrid.blocked(x, z, 0.35) || Math.hypot(x - j.tx, z - j.tz) > j.tr) continue;
      const c = g.newChar(j.who);
      if (!c) return;
      c.x = x; c.z = z; c.edge = e; c.side = side;
      startWalk(g, c);
      c.hostile = true; c.state = ST.chase;
      return;
    }
  }

  private nearestCar(type: number, x: number, z: number, r: number): Car | null {
    let best: Car | null = null, bd = r;
    for (const c of this.g.cars) {
      if (!c.active || c.type !== type || c.hp <= 0) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  /** No car of the wanted type around: turn an ordinary one just off-screen into it. */
  private plantCar(type: number, x: number, z: number): void {
    const g = this.g;
    const r0 = g.viewR * 0.9;
    let pick: Car | null = null, bd = Infinity;
    for (const c of g.cars) {
      if (!c.active || c === g.player.car || c.hp <= 0 || c.type === CAR.police || c.siren) continue;
      if (c.ai !== AI.parked && c.ai !== AI.traffic) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < r0 || d > 260) continue;
      const s = d + (c.ai === AI.parked ? 0 : 40);
      if (s < bd) { bd = s; pick = c; }
    }
    if (!pick) return;
    pick.type = type;
    pick.spec = CARS[type];
    pick.hp = pick.spec.hp;
    if (type === CAR.police) pick.color = 0xf4f2ff;
    else if (type === CAR.taxi) pick.color = 0xfff19e;
    if (pick.driver && type === CAR.police) pick.driver.kind = KIND.cop;
  }

  private deliverCar(car: Car): void {
    const g = this.g, p = g.player;
    const cond = Math.max(0.4, Math.min(1, car.hp / car.spec.hp));
    car.vx = car.vz = 0; car.angVel = 0;
    for (const side of [1, -1]) {
      const x = car.x - Math.sin(car.heading) * (car.spec.wid / 2 + 0.6) * side;
      const z = car.z + Math.cos(car.heading) * (car.spec.wid / 2 + 0.6) * side;
      if (!g.grid.blocked(x, z, 0.3)) { p.x = x; p.z = z; break; }
    }
    car.driver = null;
    car.ai = AI.parked;
    p.car = null; p.state = ST.walk; p.stateT = 0; p.vx = p.vz = 0;
    if (this.run) this.run.job = { ...this.run.job, yen: Math.round(this.run.job.yen * cond / 10) * 10 };
    if (cond < 0.99) g.msg(`CONDITION ${Math.round(cond * 100)}%`, PAL.brass, false);
    this.complete();
  }

  private complete(): void {
    const run = this.run;
    if (!run) return;
    const g = this.g, p = g.player, j = run.job, pr = this.prog;
    this.run = null;
    this.endObjective();
    g.msg('JOB COMPLETE!', '#5dff7a', true);
    track('job_complete', { job: j.name, job_kind: j.kind, job_level: j.level, yen: j.yen, xp: j.xp, seconds_left: Math.round(run.left) });
    g.sfx.kaching();
    g.earn(j.yen, p.x + 1, p.z, 'JOB');
    pr.jobs[j.kind] = (pr.jobs[j.kind] ?? 0) + 1;
    pr.serial[j.key] = (pr.serial[j.key] ?? 0) + 1;
    pr.addXp(j.xp, p.x, p.z - 1, 'JOB');
    pr.gear.onJob(g, p.x + 1.2, p.z + 0.6);
    g.addScore(500 + j.level * 50, p.x, p.z, 'JOB');
    this.refresh();
    pr.refreshPois();
    pr.save();
  }

  /** A running job fails (WASTED, BUSTED, out of time…). */
  fail(why: string): void {
    if (!this.run) return;
    const g = this.g, j = this.run.job;
    track('job_fail', { job: j.name, job_kind: j.kind, job_level: j.level, reason: why });
    this.run = null;
    this.endObjective();
    g.msg('JOB FAILED', '#ff4f7a', true);
    g.msg(why, '#ff6a6a', false);
    g.sfx.denied();
  }

  /** Drops the running job silently (reset, new game). */
  cancel(): void { this.run = null; this.endObjective(); }

  private endObjective(): void {
    this.objective = ''; this.tx = this.tz = NONE;
    const w = this.prog.waypoint;
    if (w && w.poi === 'job') this.prog.waypoint = null;
  }
}

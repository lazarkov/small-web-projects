import { angDiff, rand } from '../util';
import { attack } from './combat';
import type { Game } from './game';
import { CELL } from '../grid';
import { RC } from '../map';
import { isLaw, KIND, ST, WEAPON, WEAPONS, type Char, strideRate } from './types';

const R = 0.3;
const NUDGE = [1, 0, -1, 0, 0, 1, 0, -1];
const SAMPLES = [0.3, 0.5, 0.7];
const WINDOW_R = [1.4, 2.2, 3];
const WALK_FEEL = [0.6, -0.6, 1.2, -1.2, 1.8, -1.8];
const CHASE_FEEL = [0.8, -0.8, 1.6, -1.6];

/** Moves a character by its velocity, sliding along walls. */
export function moveChar(g: Game, c: Char, dt: number): void {
  const nx = c.x + c.vx * dt, nz = c.z + c.vz * dt;
  if (!g.grid.blocked(nx, nz, R)) { c.x = nx; c.z = nz; return; }
  if (!g.grid.blocked(nx, c.z, R)) { c.x = nx; c.vz *= 0.5; return; }
  if (!g.grid.blocked(c.x, nz, R)) { c.z = nz; c.vx *= 0.5; return; }
  c.vx = c.vz = 0;
  // Stuck inside a wall (spawned or pushed in): nudge out along the cheapest axis.
  if (g.grid.blocked(c.x, c.z, R * 0.5)) {
    for (let k = 0; k < 8; k += 2) {
      const ox = NUDGE[k], oz = NUDGE[k + 1];
      if (!g.grid.blocked(c.x + ox, c.z + oz, R)) { c.x += ox * 0.3; c.z += oz * 0.3; break; }
    }
  }
}

/** Steers toward a desired velocity (dvx, dvz) and turns to face it. */
function steer(c: Char, dvx: number, dvz: number, dt: number, accel = 10): void {
  const k = Math.min(1, accel * dt);
  c.vx += (dvx - c.vx) * k;
  c.vz += (dvz - c.vz) * k;
  const sp = Math.hypot(dvx, dvz);
  if (sp > 0.1) c.heading += angDiff(c.heading, Math.atan2(dvz, dvx)) * Math.min(1, dt * 10);
  c.anim += strideRate(Math.hypot(c.vx, c.vz)) * dt;
}

// ------------------------------------------------------------ street life
//
// People walk the walk graph on the sidewalk: from a point a little past the junction at the start of
// an edge (leg 1) to one just short of the junction at its end (leg 0), where they choose the next
// street. If the way on crosses a road they wait at the kerb (ST.idle, pause < 0) for the light and a
// gap in traffic. Now and then they stop to look in a shop window, check their phone or chat.

/** Metres along walk edge e of the projection of (x, z). */
function along(g: Game, e: number, x: number, z: number): number {
  const w = g.walk;
  const a = w.from[e], b = w.to[e];
  const l = w.len[e] || 1;
  return ((x - w.x(a)) * (w.x(b) - w.x(a)) + (z - w.z(a)) * (w.z(b) - w.z(a))) / l;
}

const PUSH_DIR = [1, 0, 0.7071, 0.7071, 0, 1, -0.7071, 0.7071, -1, 0, -0.7071, -0.7071, 0, -1, 0.7071, -0.7071];
const _push = [0, 0];
/** A nudge (unit-ish, into _push) away from any wall within about half a metre: people keep off facades. */
function wallPush(g: Game, c: Char): void {
  let px = 0, pz = 0;
  const grid = g.grid;
  for (let k = 0; k < 16; k += 2) {
    const ux = PUSH_DIR[k], uz = PUSH_DIR[k + 1];
    if (grid.solid(c.x + ux * 0.55, c.z + uz * 0.55)) { px -= ux; pz -= uz; }
  }
  const l = Math.hypot(px, pz);
  if (l > 0) { px = (px / l) * 0.7; pz = (pz / l) * 0.7; }
  _push[0] = px; _push[1] = pz;
}

/**
 * Which way to run from (fx, fz): of 16 directions, the one most directly away that has room to run
 * (clear 1.5 and 3 m out), preferring pavement to the carriageway and not doubling back past the danger.
 */
function fleeDir(g: Game, c: Char): number {
  const grid = g.grid;
  let ax = c.x - c.fx, az = c.z - c.fz;
  const d = Math.hypot(ax, az) || 1;
  ax /= d; az /= d;
  let best = Math.atan2(az, ax), bs = -Infinity;
  const turn = c.seed < 0.5 ? 0.02 : -0.02;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + turn;
    const ux = Math.cos(a), uz = Math.sin(a);
    let sc = ux * ax + uz * az + (ux * Math.cos(c.heading) + uz * Math.sin(c.heading)) * 0.25;
    if (grid.blocked(c.x + ux * 1.2, c.z + uz * 1.2, 0.4)) sc -= 4;
    else if (grid.blocked(c.x + ux * 3, c.z + uz * 3, 0.4)) sc -= 1.2;
    if (grid.at(c.x + ux * 2, c.z + uz * 2) === CELL.road) sc -= 0.2;
    if (sc > bs) { bs = sc; best = a; }
  }
  return best;
}

// Flow field toward the player for chasers who can't see them: 1 m cells, 96 m square, breadth-first
// from the player's cell through cells a person fits in. Rebuilt lazily (at most every 0.4 s).
const FN = 96, FH = FN / 2;
const flowDist = new Uint16Array(FN * FN);
const flowQ = new Int32Array(FN * FN);
let flowX = 1e9, flowZ = 1e9, flowT = -1e9, flowRoom = -1;
const NB8 = [1, 0, -1, 0, 0, 1, 0, -1, 1, 1, 1, -1, -1, 1, -1, -1];

function buildFlow(g: Game, tx: number, tz: number): void {
  const grid = g.grid;
  flowX = Math.round(tx); flowZ = Math.round(tz); flowT = g.time; flowRoom = g.room;
  const x0 = flowX - FH, z0 = flowZ - FH;
  // 0xffff = wall, 0xfffe = open but not reached yet.
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) flowDist[j * FN + i] = grid.blocked(x0 + i + 0.5, z0 + j + 0.5, 0.3) ? 0xffff : 0xfffe;
  let h = 0, t = 0;
  const s = FH * FN + FH;
  flowDist[s] = 0; flowQ[t++] = s;
  while (h < t) {
    const k = flowQ[h++], i = k % FN, j = (k / FN) | 0, dv = flowDist[k] + 1;
    for (let n = 0; n < 16; n += 2) {
      const ni = i + NB8[n], nj = j + NB8[n + 1];
      if (ni < 0 || nj < 0 || ni >= FN || nj >= FN) continue;
      const nk = nj * FN + ni;
      if (flowDist[nk] !== 0xfffe) continue;
      // Diagonals only where both sides are open (no squeezing through a corner).
      if (n >= 8 && (flowDist[j * FN + ni] === 0xffff || flowDist[nj * FN + i] === 0xffff)) continue;
      flowDist[nk] = dv; flowQ[t++] = nk;
    }
  }
}

/** Direction (into _push) down the flow field toward (tx, tz); false if off the field or cut off. */
function flowDir(g: Game, c: Char, tx: number, tz: number): boolean {
  if (g.room !== flowRoom || Math.hypot(tx - flowX, tz - flowZ) > 2 || g.time - flowT > 0.4) {
    buildFlow(g, tx, tz);
  }
  const fi = Math.floor(c.x - (flowX - FH)), fj = Math.floor(c.z - (flowZ - FH));
  if (fi < 1 || fj < 1 || fi >= FN - 1 || fj >= FN - 1) return false;
  // From a wall cell (hugging a facade) any reached neighbour will do.
  let best = Math.min(0xfffe, flowDist[fj * FN + fi]), bi = -1, bj = -1;
  for (let n = 0; n < 16; n += 2) {
    const ni = fi + NB8[n], nj = fj + NB8[n + 1];
    const v = flowDist[nj * FN + ni];
    if (v < best) { best = v; bi = ni; bj = nj; }
  }
  if (bi < 0) return false;
  const x = flowX - FH + bi + 0.5, z = flowZ - FH + bj + 0.5;
  const dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz) || 1;
  _push[0] = dx / l; _push[1] = dz / l;
  return true;
}

let walledOf: unknown = null;
let walledE: Int8Array | null = null;
/**
 * Does walk edge e run through a building (a footway mapped through a concourse, an arcade with no
 * opening in the footprints)? Then nobody walks it. Sampled once per edge on first use.
 */
export function walled(g: Game, e: number): boolean {
  const w = g.walk;
  if (walledOf !== w) { walledOf = w; walledE = new Int8Array(w.count).fill(-1); }
  const W = walledE!;
  if (W[e] >= 0) return W[e] === 1;
  const a = w.from[e], b = w.to[e];
  const ax = w.x(a), az = w.z(a), dx = w.x(b) - ax, dz = w.z(b) - az;
  const n = Math.max(1, Math.ceil(w.len[e] / 0.5));
  let hit = 0;
  for (let k = 0; k <= n && !hit; k++) if (g.cityGrid.blocked(ax + (dx * k) / n, az + (dz * k) / n, 0.25)) hit = 1;
  W[e] = hit;
  const r = w.reverse(e);
  if (r >= 0) W[r] = hit;
  return hit === 1;
}

/** Clearance people keep from walls when they can. */
const CLEAR = 0.5;
/** Scratch output of freePoint. */
export const _free = [0, 0];

/**
 * The point on walk edge e, s metres from its start, `want` metres to `side` (+1 left of travel) of
 * the centre line, pulled in toward the centre until it is clear of walls (by CLEAR, else by 0.35).
 * On a narrow street with no pavement that is the edge of the carriageway, not the middle of the lane.
 * Into _free; returns the offset used.
 */
export function freePoint(g: Game, e: number, s: number, side: number, want: number): number {
  const w = g.walk, grid = g.cityGrid;
  const a = w.from[e], b = w.to[e];
  const ax = w.x(a), az = w.z(a);
  const l = w.len[e] || 1;
  const dx = (w.x(b) - ax) / l, dz = (w.z(b) - az) / l;
  const x = ax + dx * s, z = az + dz * s;
  for (let pass = 0; pass < 2; pass++) {
    const r = pass === 0 ? CLEAR : 0.35;
    for (let off = want; off > -0.01; off -= 0.3) {
      const o = Math.max(0, off);
      const px = x + dz * o * side, pz = z - dx * o * side;
      if (grid.blocked(px, pz, r)) continue;
      // Reachable from the centre line without crossing a wall (not a pocket behind a building).
      let ok = true;
      for (let t = 0.5; t < o && ok; t += 0.5) if (grid.solid(x + dz * t * side, z - dx * t * side)) ok = false;
      if (ok) { _free[0] = px; _free[1] = pz; return o; }
    }
  }
  _free[0] = x; _free[1] = z;
  return 0;
}

/** How far from the centre line of walk edge e this person likes to walk. */
function wantOffset(g: Game, c: Char, e: number): number {
  const w = g.walk;
  return w.cls[e] >= RC.foot ? 0.45 + (c.seed - 0.5) * 0.5 : w.width[e] / 2 + 0.9 + (c.seed - 0.5) * 0.9;
}

/** Point on walk edge e, s metres from its start, on the sidewalk on `side` (+1 left of travel): into (tx, tz). */
function kerbPoint(g: Game, c: Char, e: number, s: number, side: number): void {
  freePoint(g, e, s, side, wantOffset(g, c, e));
  c.tx = _free[0]; c.tz = _free[1];
}

function setback(g: Game, e: number, atEnd: boolean): number {
  const w = g.walk;
  return Math.min(w.setback[atEnd ? w.to[e] : w.from[e]], w.len[e] * 0.45);
}

function aimEnd(g: Game, c: Char): void {
  c.leg = 0;
  kerbPoint(g, c, c.edge, g.walk.len[c.edge] - setback(g, c.edge, true), c.side);
}

/** Back on the graph after fleeing, a fight or being shoved: the nearest street, heading the way we face, on our side of it. */
function rejoin(g: Game, c: Char): void {
  const w = g.walk;
  let e = w.closestDir(c.x, c.z, Math.hypot(c.vx, c.vz) > 0.3 ? Math.atan2(c.vz, c.vx) : c.heading);
  if (e < 0) e = w.closest(c.x, c.z);
  c.edge = e;
  if (e < 0) return;
  const a = w.from[e], b = w.to[e];
  const dx = w.x(b) - w.x(a), dz = w.z(b) - w.z(a);
  // Which side of the centre line are we on? (+1 is (dz, -dx), the left of travel.)
  const cr = (c.x - w.x(a)) * dz - (c.z - w.z(a)) * dx;
  c.side = cr >= 0 ? 1 : -1;
  aimEnd(g, c);
}

/** Does the straight walk from (x0,z0) to (x1,z1) step onto a carriageway? */
function crossesRoad(g: Game, x0: number, z0: number, x1: number, z1: number): boolean {
  for (const t of SAMPLES) if (g.grid.at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t) === CELL.road) return true;
  return false;
}

/** At the end of an edge: pick the next street and the sidewalk on it, then walk on or wait at the kerb. */
function arrive(g: Game, c: Char, noCross: boolean): void {
  const w = g.walk;
  const node = w.to[c.edge], back = w.from[c.edge];
  const opts = w.out[node];
  const h = w.angle(c.edge);
  const sig = w.signals;
  const scramble = !!sig && sig.cluster[node] >= 0 && sig.scramble[sig.cluster[node]];
  let best = -1, bs = -Infinity, bestSide = c.side, bestX = 0, bestZ = 0, bestCross = false;
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    if ((w.to[o] === back && opts.length > 1) || walled(g, o)) continue;
    const s0 = setback(g, o, false);
    // The nearer sidewalk of the next street (or, at the Scramble, sometimes the far one: the diagonal).
    kerbPoint(g, c, o, s0, 1);
    const x1 = c.tx, z1 = c.tz;
    kerbPoint(g, c, o, s0, -1);
    const x2 = c.tx, z2 = c.tz;
    const d1 = Math.hypot(x1 - c.x, z1 - c.z), d2 = Math.hypot(x2 - c.x, z2 - c.z);
    const far = scramble && rand() < 0.35;
    const side = (d1 <= d2) !== far ? 1 : -1;
    const x = side > 0 ? x1 : x2, z = side > 0 ? z1 : z2;
    const cross = crossesRoad(g, c.x, c.z, x, z);
    if (noCross && cross) continue;
    // Mostly straight on, rarely into a dead end, a little randomness; crowds drift toward the Scramble.
    let sc = rand() * 1.3 + Math.cos(angDiff(h, w.angle(o))) * 0.6 - w.dead[o] * 1.2;
    if (scramble && cross) sc += 0.4;
    if (sc > bs) { bs = sc; best = o; bestSide = side; bestX = x; bestZ = z; bestCross = cross; }
  }
  if (best < 0) {
    if (noCross) { const r = w.reverse(c.edge); if (r >= 0) { c.edge = r; c.side = -c.side; aimEnd(g, c); } return; }
    arrive(g, c, true);
    return;
  }
  c.edge = best; c.side = bestSide; c.tx = bestX; c.tz = bestZ; c.leg = 1;
  // Already out in the street (a lane with no pavement): just carry on.
  if (bestCross && g.grid.at(c.x, c.z) !== CELL.road) {
    c.state = ST.idle; c.pause = -1; c.stateT = 0;
    c.fx = bestX; c.fz = bestZ;
  } else if (rand() < (c.kind === KIND.ped ? 0.05 : 0.12)) pauseHere(g, c, 2 + rand() * 6);
}

/** May a waiting pedestrian step off the kerb now? The light (if any) and a gap in the traffic. */
function canCross(g: Game, c: Char): boolean {
  const w = g.walk;
  // The crossing runs from here to (fx, fz). Its light (if any) is at the nearer end of our street.
  const tx = c.fx, tz = c.fz;
  const a = w.from[c.edge], b = w.to[c.edge];
  const da = Math.hypot(w.x(a) - c.x, w.z(a) - c.z), db = Math.hypot(w.x(b) - c.x, w.z(b) - c.z);
  const node = da <= db ? (da < 25 ? a : -1) : (db < 25 ? b : -1);
  const sig = w.signals;
  const ang = Math.atan2(tz - c.z, tx - c.x);
  const lit = !!sig && node >= 0 && sig.cluster[node] >= 0;
  if (lit) {
    const scramble = sig!.scramble[sig!.cluster[node]];
    if (scramble ? !sig!.scrambling(node, g.time) : !sig!.walk(node, ang, g.time)) return false;
  }
  const mx = (c.x + tx) / 2, mz = (c.z + tz) / 2;
  const sx = tx - c.x, sz = tz - c.z, sl = sx * sx + sz * sz || 1;
  for (const car of g.cars) {
    if (!car.active || car.hp <= 0) continue;
    const rx = mx - car.x, rz = mz - car.z;
    const d2 = rx * rx + rz * rz;
    if (d2 > 900) continue;
    const sp = Math.hypot(car.vx, car.vz);
    // A car on (or right by) the crossing: let it clear the junction first.
    const u = Math.max(0, Math.min(1, ((car.x - c.x) * sx + (car.z - c.z) * sz) / sl));
    const qx = c.x + sx * u - car.x, qz = c.z + sz * u - car.z;
    if (qx * qx + qz * qz < 9 && car.driver) return false;
    // A car already waiting for people to cross gets its turn: nobody new steps out in front of it
    // (unless its own light is red, when it is just stopped at the line).
    if (car.driver && car.yieldT > 0.6 && d2 < 196) {
      const ca = Math.cos(car.heading), sa = Math.sin(car.heading);
      const lx = rx * ca + rz * sa;
      if (lx > 0 && lx < 12) return false;
    }
    if (sp < 1) continue;
    const along = (rx * car.vx + rz * car.vz) / sp;
    const lat = Math.abs((rx * car.vz - rz * car.vx) / sp);
    if (along > 0 && lat < 4.5 && along / sp < (lit ? 2.2 : 3.5)) return false;
  }
  return true;
}

/** Stop for a while: a shop window if there is one beside us, else the phone; sometimes a friend stops too. */
function pauseHere(g: Game, c: Char, t: number): void {
  if (g.grid.at(c.x, c.z) === CELL.road) return; // nobody stops for a chat in the traffic
  c.state = ST.idle; c.pause = t; c.stateT = 0;
  const w = g.walk;
  const fx = Math.cos(c.heading), fz = Math.sin(c.heading);
  // Outward (away from the road) is our sidewalk side: (dz, -dx) * side of the edge direction.
  let ox = 0, oz = 0;
  if (c.edge >= 0) { const a = w.angle(c.edge); ox = Math.sin(a) * c.side; oz = -Math.cos(a) * c.side; }
  if (ox || oz) {
    for (const r of WINDOW_R) if (g.grid.solid(c.x + ox * r, c.z + oz * r)) { c.fx = c.x + ox * 3; c.fz = c.z + oz * 3; return; }
  }
  c.fx = c.x + fx; c.fz = c.z + fz;
  // A chat: grab someone walking right by.
  if (rand() < 0.45) {
    for (const o of g.chars) {
      if (o === c || !o.active || o.state !== ST.walk || o.kind !== c.kind || o.hostile || o.room !== c.room) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      if (dx * dx + dz * dz > 6.25 || g.grid.at(o.x, o.z) === CELL.road) continue;
      o.state = ST.idle; o.pause = t + rand(); o.stateT = 0;
      o.fx = c.x; o.fz = c.z;
      c.fx = o.x; c.fz = o.z;
      break;
    }
  }
}

/** A freshly spawned walker: on its way along `edge` on `side`. */
export function startWalk(g: Game, c: Char): void {
  c.state = ST.walk; c.pause = 0; c.stateT = 0;
  if (c.edge < 0) rejoin(g, c); else aimEnd(g, c);
}

let densityOf: unknown = null;
let density: Float32Array | null = null;
let doorCells: Map<number, number> | null = null;

/**
 * How busy a walk edge is, about 0.3..3: the Scramble Crossing and Center Gai are packed, shopping
 * streets (lots of doors nearby) busy, back streets quiet. Computed per edge on first use.
 */
export function pedDensity(g: Game, e: number): number {
  const w = g.walk;
  if (densityOf !== w) {
    densityOf = w;
    density = new Float32Array(w.count).fill(-1);
    doorCells = new Map();
    for (const b of g.map.buildings) {
      if (!b.entry) continue;
      const k = Math.floor(b.entry.x / 32) * 4096 + Math.floor(b.entry.z / 32);
      doorCells.set(k, (doorCells.get(k) ?? 0) + 1);
    }
  }
  const D = density!;
  if (D[e] >= 0) return D[e];
  const mx = (w.x(w.from[e]) + w.x(w.to[e])) / 2, mz = (w.z(w.from[e]) + w.z(w.to[e])) / 2;
  const ci = Math.floor(mx / 32), cj = Math.floor(mz / 32);
  let doors = 0;
  for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) doors += doorCells!.get(i * 4096 + j) ?? 0;
  const r0 = Math.hypot(mx, mz);
  const v = 0.3 + Math.min(1.4, doors * 0.12) + 1.6 * Math.exp(-r0 / 140) + (w.cls[e] >= RC.foot ? 0.2 : 0) - (w.cls[e] <= RC.primary ? 0.2 : 0);
  D[e] = Math.max(0.2, v);
  return D[e];
}

/** Gangs jump anyone in their turf who comes close; cops answer to the wanted level. True if it turned on the player. */
function aggro(g: Game, c: Char, px: number, pz: number): boolean {
  const p = g.player;
  if (c.hostile && (isLaw(c.kind) || c.kind === KIND.yakuza || c.kind === KIND.biker || c.kind === KIND.ped)) { c.state = ST.chase; return true; }
  if (g.phase !== 'play' || !p.active || p.state === ST.dead) return false;
  const dx = px - c.x, dz = pz - c.z;
  if (dx * dx + dz * dz > 3025) return false;
  const dp = Math.hypot(dx, dz);
  if (c.kind === KIND.yakuza && dp < 9 && !p.car) { c.hostile = true; c.state = ST.chase; return true; }
  // (Once they have lost you, only one who actually sees you joins in.)
  if (isLaw(c.kind) && g.wanted > 0 && dp < 55 && (g.unseenT <= 3 || g.grid.ray(c.x, c.z, px, pz) >= 1)) {
    c.hostile = true; c.state = ST.chase;
    if (c.kind === KIND.cop) c.weapon = g.wanted >= 4 ? WEAPON.smg : g.wanted >= 3 ? WEAPON.pistol : WEAPON.fists;
    return true;
  }
  return false;
}

export function updateChars(g: Game, dt: number): void {
  const p = g.player;
  const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
  for (const c of g.chars) {
    if (!c.active || c.room !== g.room) continue;
    c.stateT += dt;
    c.hitT = Math.max(0, c.hitT - dt);
    c.cooldown = Math.max(0, c.cooldown - dt);
    c.attackT = Math.max(0, c.attackT - dt);
    if (c.state === ST.inCar) {
      if (c.car) { c.x = c.car.x; c.z = c.car.z; c.heading = c.car.heading; }
      continue;
    }
    if (c === p) continue; // player.ts moves the player
    // Indoors, src/interior walks people around (and out of the door when they flee).
    if (c.room !== 0 && (c.state === ST.walk || c.state === ST.idle || c.state === ST.flee)) continue;

    switch (c.state) {
      case ST.dead:
      case ST.down: {
        c.vx *= 1 - Math.min(1, dt * 6);
        c.vz *= 1 - Math.min(1, dt * 6);
        moveChar(g, c, dt);
        if (c.state === ST.down && c.stateT > 1.6) {
          c.state = c.hostile ? ST.chase : ST.flee;
          c.stateT = 0;
          c.fx = px; c.fz = pz;
        }
        break;
      }
      case ST.idle: {
        if (aggro(g, c, px, pz)) break;
        wallPush(g, c);
        steer(c, _push[0] * 0.5, _push[1] * 0.5, dt, 8);
        c.heading += angDiff(c.heading, Math.atan2(c.fz - c.z, c.fx - c.x)) * Math.min(1, dt * 5);
        moveChar(g, c, dt);
        if (c.pause > 0) {
          // Shoved or wandered into the road: move along.
          if (g.grid.at(c.x, c.z) === CELL.road) c.pause = Math.min(c.pause, dt);
          c.pause -= dt;
          if (c.pause <= 0) { c.pause = 0; c.state = ST.walk; c.stateT = 0; if (c.edge < 0) rejoin(g, c); }
        } else if (c.edge < 0 || c.pause === 0) { c.state = ST.walk; c.pause = 0; c.stateT = 0; rejoin(g, c); }
        // Waiting to cross but already standing in the road (a lane with no pavement, shoved off the
        // kerb): no point blocking it, go.
        else if (canCross(g, c) || (g.grid.at(c.x, c.z) === CELL.road && c.stateT > 0.4)) { c.state = ST.walk; c.pause = 0; c.stateT = 0; }
        else if (c.stateT > ((g.walk.signals?.cluster[g.walk.from[c.edge]] ?? -1) >= 0 ? 45 : 14)) {
          // Waited too long: go another way that needs no crossing.
          c.state = ST.walk; c.pause = 0; c.stateT = 0;
          const r = g.walk.reverse(c.edge);
          // Step back onto the street we came along (its end is where we stand) and choose again.
          if (r >= 0) { c.edge = r; arrive(g, c, true); if (c.state === ST.idle && c.pause < 0) { c.state = ST.walk; c.pause = 0; } }
        }
        break;
      }
      case ST.walk: {
        if (aggro(g, c, px, pz)) break;
        if (c.edge < 0) rejoin(g, c);
        if (c.edge < 0) break;
        if (Math.hypot(c.tx - c.x, c.tz - c.z) < 0.7) {
          if (c.leg === 1) aimEnd(g, c);
          else { arrive(g, c, false); if (c.state !== ST.walk) break; }
        }
        // Now and then: a shop window, the phone. Gangs loiter more.
        if (rand() < dt * (c.kind === KIND.ped ? 0.025 : c.kind === KIND.cop ? 0.02 : 0.07)) {
          pauseHere(g, c, c.kind === KIND.ped ? 2.5 + rand() * 6 : 5 + rand() * 10);
          break;
        }
        // Along a street: aim a couple of metres ahead on our line (pulled in wherever a building
        // juts out), not straight at the far kerb, so nobody cuts a corner through a wall.
        let ax = c.tx, az = c.tz;
        if (c.leg === 0) {
          const s0 = along(g, c.edge, c.x, c.z) + 2.2;
          if (s0 < g.walk.len[c.edge] - setback(g, c.edge, true) - 1) { freePoint(g, c.edge, s0, c.side, wantOffset(g, c, c.edge)); ax = _free[0]; az = _free[1]; }
        }
        let dx = ax - c.x, dz = az - c.z;
        const d = Math.hypot(c.tx - c.x, c.tz - c.z) || 1;
        const da = Math.hypot(dx, dz) || 1;
        dx /= da; dz /= da;
        // Feel ahead and slip round corners and lamp-post-sized snags instead of grinding into them.
        if (g.grid.blocked(c.x + dx * 0.8, c.z + dz * 0.8, R)) {
          const base = Math.atan2(dz, dx);
          for (const off of WALK_FEEL) {
            const a = base + off * (c.seed < 0.5 ? 1 : -1);
            if (!g.grid.blocked(c.x + Math.cos(a) * 0.9, c.z + Math.sin(a) * 0.9, R)) { dx = Math.cos(a); dz = Math.sin(a); break; }
          }
        }
        wallPush(g, c);
        dx += _push[0]; dz += _push[1];
        { const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; }
        // About to step off the pavement mid-street (a footway that crosses the road, a kerb that
        // runs out): look for a gap in the traffic first, like at any crossing.
        if (c.leg === 0 && g.grid.at(c.x, c.z) !== CELL.road && g.grid.at(c.x + dx * 0.9, c.z + dz * 0.9) === CELL.road) {
          for (let t = 1.5; t < 26; t += 0.75) {
            if (g.grid.at(c.x + dx * t, c.z + dz * t) === CELL.road) continue;
            c.fx = c.x + dx * (t + 0.5); c.fz = c.z + dz * (t + 0.5);
            if (!canCross(g, c)) { c.state = ST.idle; c.pause = -1; c.stateT = 0; steer(c, 0, 0, dt, 10); }
            break;
          }
          if (c.state !== ST.walk) break;
        }
        // Brisk across the road, ease off arriving at the kerb.
        const sp = c.speed * ((c.leg === 1 || g.walk.cls[c.edge] >= RC.foot) && g.grid.at(c.x, c.z) === CELL.road ? 1.5 : 1) * Math.min(1, 0.45 + d * 0.5);
        steer(c, dx * sp, dz * sp, dt, 5);
        moveChar(g, c, dt);
        // Blocked (a wall the graph runs through, a crowd): turn round and go back the way we came.
        if (Math.hypot(c.vx, c.vz) > c.speed * 0.35) c.stateT = 0;
        else if (c.stateT > 1.8) {
          c.stateT = 0;
          if (g.walk.distTo(c.edge, c.x, c.z) > 8) rejoin(g, c);
          else {
            const r = g.walk.reverse(c.edge);
            if (r >= 0) { c.edge = r; c.side = -c.side; aimEnd(g, c); } else rejoin(g, c);
          }
        }
        break;
      }
      case ST.flee: {
        // Which way to run: re-chosen a few times a second (kept in tx while fleeing).
        if (c.stateT < 0.02 || ((c.id + Math.floor(g.time * 60)) & 3) === 0) c.tx = fleeDir(g, c);
        const ang = c.tx;
        wallPush(g, c);
        let ux = Math.cos(ang) + _push[0] * 0.5, uz = Math.sin(ang) + _push[1] * 0.5;
        { const l = Math.hypot(ux, uz) || 1; ux /= l; uz /= l; }
        // Sprint, then tire to a jog as the danger falls behind.
        const sp = (4 + c.seed * 1.6) * (c.stateT < 2.5 ? 1 : 0.7);
        steer(c, ux * sp, uz * sp, dt, 8);
        moveChar(g, c, dt);
        if (c.stateT > 4.5 + c.seed * 3) {
          c.stateT = 0; c.edge = -1;
          // Some stop to call it in (or film it), the rest walk on.
          if (c.kind === KIND.ped && rand() < 0.3) { c.state = ST.idle; c.pause = 2 + rand() * 3; } // faces (fx, fz): the trouble
          else { c.state = ST.walk; rejoin(g, c); }
        }
        break;
      }
      case ST.chase: {
        if (!p.active || g.phase !== 'play' || p.state === ST.dead) { c.state = ST.walk; c.hostile = false; c.edge = -1; c.pause = 0; break; }
        const giveUp = isLaw(c.kind) ? g.wanted === 0 : Math.hypot(px - c.x, pz - c.z) > 70;
        if (giveUp) { c.state = ST.walk; c.hostile = false; c.edge = -1; c.pause = 0; break; }
        // The law, having lost sight of the player, searches where they were last seen.
        const lost = isLaw(c.kind) && g.unseenT > 3;
        const hx = lost ? g.seenX : px, hz = lost ? g.seenZ : pz;
        const dx = hx - c.x, dz = hz - c.z, d = Math.hypot(dx, dz) || 1;
        // The player themselves: for line of sight, arrests and shots.
        const pdx = px - c.x, pdz = pz - c.z, dP = Math.hypot(pdx, pdz) || 1;
        const spec = WEAPONS[c.weapon];
        const los = dP < 30 && g.grid.ray(c.x, c.z, px, pz) >= 1;
        const shooter = !spec.melee;
        // Shotguns close in; the riot squad and soldiers hold a little further back than street cops.
        const want = lost && !los ? 2.5 : shooter ? (los ? (c.weapon === WEAPON.shotgun ? 6 : c.kind === KIND.soldier ? 13 : 9) : 0) : 0.9;
        let tx = dx / d, tz = dz / d;
        // Round walls: straight at the player in the open, else down the flow field (shortest way
        // round the block), else feel left and right.
        if (!los && !lost && d > 1.5 && flowDir(g, c, px, pz)) { tx = _push[0]; tz = _push[1]; }
        else if (g.grid.blocked(c.x + tx * 1.3, c.z + tz * 1.3, R)) {
          const a = Math.atan2(tz, tx);
          for (const off of CHASE_FEEL) {
            const b = a + off * (c.seed < 0.5 ? 1 : -1);
            if (!g.grid.blocked(c.x + Math.cos(b) * 1.5, c.z + Math.sin(b) * 1.5, R)) { tx = Math.cos(b); tz = Math.sin(b); break; }
          }
        }
        wallPush(g, c);
        { tx += _push[0] * 0.6; tz += _push[1] * 0.6; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; }
        const sp = d > want ? (c.kind === KIND.cop ? 5.2 : c.kind === KIND.swat ? 5.0 : 4.8) : 0;
        steer(c, tx * sp, tz * sp, dt, 8);
        if (sp === 0) c.heading += angDiff(c.heading, Math.atan2(dz, dx)) * Math.min(1, dt * 10);
        moveChar(g, c, dt);
        if (p.car) {
          // Cops drag a stopped driver out of the car.
          const sp2 = Math.hypot(p.car.vx, p.car.vz);
          if (c.kind === KIND.cop && dP < 3 && sp2 < 1.5 && g.wanted <= 3) {
            c.grabT += dt;
            if (c.grabT > 0.8) g.busted();
          } else c.grabT = 0;
          if (shooter && los && c.cooldown <= 0) { c.heading = Math.atan2(pdz, pdx); attack(g, c); }
          break;
        }
        if (shooter) {
          if (los && c.cooldown <= 0 && rand() < 0.5) { c.heading = Math.atan2(pdz, pdx); attack(g, c); }
        } else if (dP < 1.25) {
          if (c.kind === KIND.cop && g.wanted <= 2) {
            // Low wanted level: cops arrest rather than beat you.
            c.grabT += dt;
            if (c.grabT > 0.9) g.busted();
          } else if (c.cooldown <= 0) {
            c.heading = Math.atan2(pdz, pdx);
            attack(g, c);
          }
        } else c.grabT = Math.max(0, c.grabT - dt);
        break;
      }
    }
  }

  // Cheap crowd separation: people don't stack on one spot (also pushes the player gently).
  const list = g.chars;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.active || a.state === ST.inCar || a.state === ST.dead || a.room !== g.room) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!b.active || b.state === ST.inCar || b.state === ST.dead) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      if (dx > 0.6 || dx < -0.6 || dz > 0.6 || dz < -0.6) continue;
      const d = Math.hypot(dx, dz);
      if (d < 0.55 && d > 1e-4) {
        const push = (0.55 - d) * 0.5;
        const ux = dx / d, uz = dz / d;
        if (!g.grid.blocked(a.x - ux * push, a.z - uz * push, R)) { a.x -= ux * push; a.z -= uz * push; }
        if (!g.grid.blocked(b.x + ux * push, b.z + uz * push, R)) { b.x += ux * push; b.z += uz * push; }
      }
    }
  }
}

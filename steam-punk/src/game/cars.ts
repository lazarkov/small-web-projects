import { laneOffset, singleTrack, SPEED_LIMIT, type Graph } from '../graph';
import { CELL } from '../grid';
import { AK, RC } from '../map';
import { PFX } from '../render/fx';
import { angDiff, clamp, pointInRing, rand } from '../util';
import { alarm, damageCar, damageChar, explode } from './combat';
import type { Game } from './game';
import { AI, CAR, isLawCar, KIND, ST, WEAPON, type Car, type Char } from './types';

const _pts: number[] = new Array(16).fill(0);
/** Footprint sample points in units of half length / half width: corners, then mid-sides. */
const OUT_U = [1, 1, 1, -1, -1, 1, -1, -1, 1, 0, -1, 0, 0, 1, 0, -1];
const HALF = [-0.25, 0.25];

/** Corner and mid-side points of the car's footprint at (x, z, h). */
function outline(car: Car, x: number, z: number, h: number): number[] {
  const ca = Math.cos(h), sa = Math.sin(h);
  const hl = car.spec.len / 2, hw = car.spec.wid / 2;
  let k = 0;
  for (let i = 0; i < 16; i += 2) {
    const u = OUT_U[i] * hl, v = OUT_U[i + 1] * hw;
    _pts[k++] = x + u * ca - v * sa;
    _pts[k++] = z + u * sa + v * ca;
  }
  return _pts;
}

export function carBlocked(g: Game, car: Car, x: number, z: number, h: number): boolean {
  const p = outline(car, x, z, h);
  for (let i = 0; i < 16; i += 2) if (g.grid.solid(p[i], p[i + 1])) return true;
  return false;
}

/**
 * Arcade car physics, GTA II style: throttle along the heading, lateral grip that lets go on the
 * handbrake, steering that weakens with speed. Walls bounce; hard hits hurt.
 */
export function driveCar(g: Game, car: Car, throttle: number, steerIn: number, handbrake: boolean, dt: number): void {
  const s = car.spec;
  const wreck = car.hp <= 0;
  if (wreck) { throttle = 0; steerIn *= 0.3; }
  // The player's driving skills (progress.ts): faster, grippier, tougher.
  const mine = car.driver === g.player;
  const st = g.progress.stats;
  const accel = mine ? s.accel * st.carSpeed : s.accel, max = mine ? s.max * st.carSpeed : s.max;
  const grip = mine ? s.grip * st.carGrip : s.grip;
  let fx = Math.cos(car.heading), fz = Math.sin(car.heading);
  let vF = car.vx * fx + car.vz * fz;
  let vR = -car.vx * fz + car.vz * fx;

  if (throttle > 0) vF += (vF < -0.5 ? 22 : accel * (1 - Math.max(0, vF) / max)) * throttle * dt;
  else if (throttle < 0) vF += (vF > 0.5 ? -22 : -accel * 0.6 * (vF > -8 ? 1 : 0)) * -throttle * dt;
  else vF -= Math.sign(vF) * Math.min(Math.abs(vF), (2 + Math.abs(vF) * 0.15) * dt);
  if (handbrake) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 9 * dt);

  car.steer += (steerIn - car.steer) * Math.min(1, dt * 8);
  const steerAng = car.steer * 0.62 / (1 + Math.abs(vF) / 16);
  const yaw = (vF * Math.tan(steerAng)) / (s.len * 0.62) * (handbrake ? 1.45 : 1);
  car.angVel += (yaw - car.angVel) * Math.min(1, dt * 12);
  car.heading += car.angVel * dt;
  vR *= Math.exp(-(handbrake ? grip * 0.18 : grip) * dt);

  fx = Math.cos(car.heading); fz = Math.sin(car.heading);
  car.vx = fx * vF - fz * vR;
  car.vz = fz * vF + fx * vR;
  if (handbrake && Math.abs(vR) > 4) g.fx.emit(PFX.smoke, car.x - fx * s.len * 0.4, 0.3, car.z - fz * s.len * 0.4, 1, 0.5, '#d8c8f0');

  const nx = car.x + car.vx * dt, nz = car.z + car.vz * dt;
  if (!carBlocked(g, car, nx, nz, car.heading)) { car.x = nx; car.z = nz; return; }
  // Already touching a wall (spawned against a kerb, shoved by a crash): let it drive out.
  if (carBlocked(g, car, car.x, car.z, car.heading)) { car.x = nx; car.z = nz; return; }
  // Slide along the wall if one axis is free, else bounce.
  const speed = Math.hypot(car.vx, car.vz);
  if (!carBlocked(g, car, nx, car.z, car.heading)) { car.x = nx; car.vz *= -0.2; }
  else if (!carBlocked(g, car, car.x, nz, car.heading)) { car.z = nz; car.vx *= -0.2; }
  else { car.vx *= -0.3; car.vz *= -0.3; car.angVel *= -0.3; }
  if (carBlocked(g, car, car.x, car.z, car.heading)) {
    // Turned into a wall: undo the turn.
    car.heading -= car.angVel * dt * 1.5;
    car.angVel = 0;
  }
  if (speed > 5) {
    damageCar(g, car, (speed - 5) * 1.6 * (mine ? st.carArmor : 1), car.driver);
    g.fx.emit(PFX.spark, car.x + fx * s.len * 0.5, 0.6, car.z + fz * s.len * 0.5, 4);
    if (car.driver === g.player) { g.sfx.crash(speed); g.shake = Math.min(1, g.shake + speed * 0.02); }
  }
}

// ------------------------------------------------------------ parking

interface Lot { x: number; z: number; ring: Float32Array; ang: number; x0: number; z0: number; x1: number; z1: number; }
let lots: Lot[] | null = null;
let lotsOf: unknown = null;

/** A free bay in a car park between rIn and rOut from (fx, fz), as [x, z, heading], or null. Parked cars stay off the lanes. */
export function parkingSpot(g: Game, fx: number, fz: number, rIn: number, rOut: number): [number, number, number] | null {
  if (lotsOf !== g.map) {
    lotsOf = g.map;
    lots = [];
    for (const a of g.map.areas) {
      if (a.kind !== AK.parking) continue;
      const r = a.ring, n = r.length / 2;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, best = 0, ang = 0;
      for (let i = 0; i < n; i++) {
        const x = r[i * 2], z = r[i * 2 + 1];
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        const j = (i + 1) % n, l = Math.hypot(r[j * 2] - x, r[j * 2 + 1] - z);
        if (l > best) { best = l; ang = Math.atan2(r[j * 2 + 1] - z, r[j * 2] - x); }
      }
      if ((x1 - x0) * (z1 - z0) < 60) continue;
      lots.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, ring: r, ang, x0, z0, x1, z1 });
    }
  }
  const near: Lot[] = [];
  for (const l of lots!) { const d = Math.hypot(l.x - fx, l.z - fz); if (d >= rIn && d <= rOut) near.push(l); }
  if (!near.length) return null;
  const l = near[Math.floor(rand() * near.length)];
  for (let k = 0; k < 6; k++) {
    const x = l.x0 + rand() * (l.x1 - l.x0), z = l.z0 + rand() * (l.z1 - l.z0);
    if (!pointInRing(x, z, l.ring) || g.cityGrid.at(x, z) !== CELL.road || g.cityGrid.blocked(x, z, 2.6)) continue;
    // Not on a street running through the lot.
    const e = g.drive.closest(x, z);
    if (e >= 0 && g.drive.distTo(e, x, z) < g.drive.width[e] / 2 + 1.5) continue;
    return [x, z, l.ang + (rand() < 0.5 ? Math.PI / 2 : -Math.PI / 2)];
  }
  return null;
}

/** Room to park at the left kerb of drive edge e without sticking into its lane? */
export function kerbParking(g: Game, e: number): number {
  const G = g.drive;
  const lane = laneOffset(G, e);
  // At the kerb as built (clear of any facade that overhangs the street), leaving the lane free.
  const off = Math.min(G.width[e] / 2 - 1.1, (G.solid ? G.roomL[e] : 99) - 1.05);
  if (G.cls[e] >= RC.service && G.width[e] >= 4 && !G.twoWay[e]) return off - lane >= 2.3 ? off : -1;
  return off - lane >= 2.4 ? off : -1;
}

// ------------------------------------------------------------ traffic AI
//
// Drivers follow the lane (the left of each drive edge) by pure pursuit: they aim at a point a speed-
// dependent distance ahead along this edge and the next one, which they pick early so they can brake
// for the corner. They stop at red lights (Signals in graph.ts), queue behind cars going their way,
// give way to anyone on the carriageway, overtake what is parked or wrecked, and break standoffs.
// `stuckT` only grows when a car is held up by something that won't clear on its own; spawn() in
// game.ts despawns long-stuck cars out of view.

/** Next edge after e: never a U-turn unless forced, rarely a dead end or a service road; chasers head for the player. */
function pickNext(G: Graph, e: number, chase: boolean, px: number, pz: number, avoid = -1): number {
  const back = G.from[e];
  const opts = G.out[G.to[e]];
  if (opts.length === 0) return -1;
  const h = G.angle(e);
  let best = -1, bs = -Infinity;
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    if (G.to[o] === back && opts.length > 1) continue;
    const sc = chase
      ? -Math.hypot(G.x(G.to[o]) - px, G.z(G.to[o]) - pz) - G.dead[o] * 30 - G.tight[o] * 60
      : rand() + Math.cos(angDiff(h, G.angle(o))) * 0.5 - G.dead[o] * 3 - (G.cls[o] >= RC.service ? 1.2 : 0) - (o === avoid ? 2 : 0) - (singleTrack(G, o) ? 0.7 : 0) - G.tight[o] * 40;
    if (sc > bs) { bs = sc; best = o; }
  }
  return best >= 0 ? best : opts[0];
}

/** Lane point on edge e, s metres along it (clamped), shifted `shift` metres toward the centre line: into _lane. */
const _lane = [0, 0];
function laneAt(g: Game, e: number, s: number, shift: number): number[] {
  const G = g.drive;
  const a = G.from[e], b = G.to[e];
  const ax = G.x(a), az = G.z(a);
  const l = G.len[e] || 1;
  const dx = (G.x(b) - ax) / l, dz = (G.z(b) - az) / l;
  const off = laneOffset(G, e) - shift;
  const t = Math.max(0, Math.min(l, s));
  _lane[0] = ax + dx * t + dz * off; _lane[1] = az + dz * t - dx * off;
  return _lane;
}

/** Metres along edge e of the projection of (x, z). */
function along(G: Graph, e: number, x: number, z: number): number {
  const a = G.from[e], b = G.to[e];
  const l = G.len[e] || 1;
  return ((x - G.x(a)) * (G.x(b) - G.x(a)) + (z - G.z(a)) * (G.z(b) - G.z(a))) / l;
}

function trafficControls(g: Game, car: Car, dt: number, chase: boolean): [number, number] {
  const G = g.drive;
  const p = g.player;
  // Chasers who have lost sight of the player head for where they were last seen.
  const lost = chase && g.unseenT > 3;
  const px = lost ? g.seenX : p.car ? p.car.x : p.x, pz = lost ? g.seenZ : p.car ? p.car.z : p.z;
  if (car.edge < 0 || G.distTo(car.edge, car.x, car.z) > 12) {
    // Off the road (spawned, shoved, done reversing): the nearest edge running our way.
    car.edge = G.closestDir(car.x, car.z, car.heading);
    car.next = -1;
    if (car.edge < 0) return [0, 0];
  }
  if (car.next < 0 || G.from[car.next] !== G.to[car.edge]) car.next = pickNext(G, car.edge, chase, px, pz);
  // Advance past edges we have driven off the end of (short OSM segments come in runs).
  let u = along(G, car.edge, car.x, car.z);
  for (let k = 0; k < 4 && car.next >= 0 && u > G.len[car.edge] - 0.8; k++) {
    car.edge = car.next;
    car.next = pickNext(G, car.edge, chase, px, pz);
    u = along(G, car.edge, car.x, car.z);
  }
  const sp = Math.hypot(car.vx, car.vz);
  const ca = Math.cos(car.heading), sa = Math.sin(car.heading);
  const vF = car.vx * ca + car.vz * sa;
  const len = G.len[car.edge];
  const rem = len - u;
  car.pass = Math.max(0, car.pass - dt);
  const shift = car.pass > 0 ? car.passShift : 0;

  // Pure pursuit: aim a little way ahead along this lane, carrying on into the next.
  const L = 3.2 + Math.abs(vF) * 0.5;
  const lp = rem > L || car.next < 0 ? laneAt(g, car.edge, u + L, shift) : laneAt(g, car.next, Math.min(G.len[car.next], L - rem), shift);
  let aimX = lp[0], aimZ = lp[1];
  const dp = Math.hypot(px - car.x, pz - car.z);
  if (chase && dp < 40 && g.grid.ray(car.x, car.z, px, pz) >= 1) {
    aimX = px + (p.car ? p.car.vx * 0.5 : 0);
    aimZ = pz + (p.car ? p.car.vz * 0.5 : 0);
  }
  const want = Math.atan2(aimZ - car.z, aimX - car.x);
  const diff = angDiff(car.heading, want);
  let steer = clamp(diff * 2.6, -1, 1);

  // Speed: the limit, eased for the coming corner, and for how far we are off our line.
  const limit = chase ? car.spec.max * 0.92 : Math.min(car.spec.max * 0.8, SPEED_LIMIT[G.cls[car.edge]] * (0.68 + car.seed * 0.2));
  let target = limit * (Math.abs(diff) > 1.1 ? 0.3 : Math.abs(diff) > 0.5 ? 0.6 : 1);
  if (car.next >= 0) {
    const turn = Math.abs(angDiff(G.angle(car.edge), G.angle(car.next)));
    if (turn > 0.2) {
      const k = 1 - turn / Math.PI;
      const vc = (chase ? 6 : 3.5) + 11 * k * k;
      target = Math.min(target, Math.sqrt(vc * vc + 2 * 4 * Math.max(0, rem - 2)));
    }
  }

  // Traffic lights: stop at the line on red (and on amber if we comfortably can). Not inside a big junction.
  let held = false;
  const sig = G.signals;
  if (!chase && sig && len > 6) {
    const node = G.to[car.edge], cl = sig.cluster[node];
    if (cl >= 0 && sig.cluster[G.from[car.edge]] !== cl) {
      const st = sig.car(node, G.angle(car.edge), g.time);
      if (st > 0) {
        const stop = rem - (G.setback[node] + 1.3) - car.spec.len / 2;
        if (stop > -0.6 && !(st === 1 && stop < vF * 0.9)) {
          target = Math.min(target, Math.sqrt(2 * 4.5 * Math.max(0, stop - 0.4)));
          if (stop < 6) held = true;
        }
      }
    }
  }

  // A single-track street next, with a car already coming down it that we can't squeeze past: go
  // another way if there is one, else wait at the mouth for it to come out.
  let mouth = false;
  if (!chase && car.next >= 0 && rem < 14 && singleTrack(G, car.next) && !singleTrack(G, car.edge)) {
    // Anyone already in the single-track stretch ahead (up to the next junction), coming our way?
    if (oncomingIn(g, car, car.next)) {
      const alt = pickNext(G, car.edge, chase, px, pz, car.next);
      if (alt !== car.next && !(singleTrack(G, alt) && oncomingIn(g, car, alt))) car.next = alt;
      else if (car.waitT < 6) {
        // (Not for ever: if it doesn't come out, it is stuck itself, and we go and sort it out.)
        target = Math.min(target, Math.sqrt(2 * 4 * Math.max(0, rem - 2.5 - car.spec.len / 2)));
        held = mouth = true;
      }
    }
  }
  car.waitT = mouth ? car.waitT + dt : 0;

  // Look ahead for cars and people. Each blocker is judged by how it is moving relative to us.
  const look = 4 + Math.abs(vF) * 0.9;
  const hw = car.spec.wid / 2;
  let block = Infinity, stuckOn = false, staticAhead = false, standoff = false, squeeze = false, passNeed = 0, oncomingNear = false, obstGap = Infinity;
  for (const o of g.cars) {
    if (!o.active || o === car) continue;
    const rx = o.x - car.x, rz = o.z - car.z;
    if (rx * rx + rz * rz > 900) continue;
    const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
    if (lx <= 0 || lx > look + car.spec.len) continue;
    const cosH = Math.cos(o.heading - car.heading);
    const osp = Math.hypot(o.vx, o.vz);
    const isPlayer = o === p.car;
    const still = osp < 0.5;
    const queued = !isPlayer && o.ai === AI.traffic && !!o.driver && still && o.stuckT === 0; // waiting at a light: queue behind
    let gap: number;
    if (cosH > 0.5) {
      if (Math.abs(lz) > hw + o.spec.wid / 2 - 0.1) continue;
      gap = lx - (car.spec.len + o.spec.len) / 2;
      if (still && !queued) {
        // Parked, abandoned, wrecked, or the player: pull out round it (toward the centre line).
        staticAhead = true;
        const clear = hw + o.spec.wid / 2 + 0.35;
        passNeed = Math.max(passNeed, shift + lz + clear);
        if (gap < obstGap) obstGap = gap;
        if (car.pass > 0) {
          // Going round it: past once we are clear sideways; edge out slowly until then.
          if (Math.abs(lz) >= clear - 0.25 && lz < 0) continue;
          target = Math.min(target, gap > 1.5 ? 3 : 1.2);
          continue;
        }
      }
      if (still && o.stuckT > 0) stuckOn = true;
    } else if (cosH < -0.5) {
      // Oncoming: only if we would actually meet. Where the street is tight both pull over to their
      // left kerb and squeeze by slowly, if the two fit side by side at all; if not, one backs off.
      const meet = Math.abs(lz) < hw + o.spec.wid / 2 + 0.3;
      // Overtaking something: wait for oncoming traffic on the other side to go by first.
      if (car.pass > 0 && o.driver && osp > 1 && lx < 35 && Math.abs(lz) < hw + o.spec.wid / 2 + 2.5) oncomingNear = true;
      if (meet && o.driver && o.hp > 0 && !isPlayer && lx < 25 && o.ai !== AI.parked) {
        if (G.roomL[car.edge] + G.roomR[car.edge] >= car.spec.wid + o.spec.wid + 0.4) {
          // Both pull over to their left and roll past at walking pace, even nose to nose.
          squeeze = true;
          if (Math.abs(lz) > (hw + o.spec.wid / 2) * 0.45 || lx - (car.spec.len + o.spec.len) / 2 > 1.2) continue;
          target = Math.min(target, 0.9);
          continue;
        }
        // Nose to nose (a right-turner and someone coming straight on, a car that strayed): the
        // higher id backs off a little so both can pull over.
        if ((car.id > o.id || car.waitT > 0.5) && lx - (car.spec.len + o.spec.len) / 2 < (squeeze ? 1.2 : 5) && sp < 1 && car.reverseT <= 0 && (car.stuckT > 0.6 || car.waitT > 0.5)) {
          car.reverseT = (squeeze ? 0.8 : 1.4) + rand() * 0.5; car.stuckT = 0.01;
        }
      }
      if (Math.abs(lz) > hw + o.spec.wid / 2 - 0.2) continue;
      if (!isPlayer && car.stuckT > 1.5 && car.id < o.id && !(o.driver && o.hp > 0)) continue;
      gap = lx - (car.spec.len + o.spec.len) / 2;
      standoff = true;
      if (still && (o.ai === AI.parked || !o.driver || o.hp <= 0)) staticAhead = true;
    } else {
      // Crossing our path. Of two cars heading for the same spot, the one that gets there first
      // goes (ties: the lower id); the other gives way. Both work it out the same way, so they agree.
      if (Math.abs(lz) > hw + 1.4) continue;
      if (!isPlayer && o.driver && o.hp > 0) {
        const oca = Math.cos(o.heading), osa = Math.sin(o.heading);
        const cr = ca * osa - sa * oca;
        if (Math.abs(cr) > 0.25) {
          const sA = (rx * osa - rz * oca) / cr, sB = (rx * sa - rz * ca) / cr;
          const tA = Math.max(0, sA) / Math.max(1.5, vF), tB = sB / Math.max(1.5, o.vx * oca + o.vz * osa);
          const first = tA < tB - 0.4 || (Math.abs(tA - tB) <= 0.4 && car.id < o.id);
          // We go first, and it is still short of the crossing point: carry on (it will wait for us).
          if (first && sB > o.spec.len / 2 + hw + 0.4) continue;
        }
      }
      if (!isPlayer && car.stuckT > 2 && car.id < o.id) continue;
      gap = lx - car.spec.len / 2 - o.spec.wid / 2;
      standoff = true;
    }
    if (isPlayer && rand() < dt * 0.4 && gap < 3) g.sfx.horn();
    if (gap < block) block = gap;
  }
  // The furthest the car may pull out: up to the far side of the street as built.
  const maxShift = laneOffset(G, car.edge) + G.roomR[car.edge] - hw - 0.1;
  if (car.pass > 0) {
    if (passNeed > car.passShift + 0.1) car.passShift = Math.min(maxShift, passNeed);
    if (oncomingNear && obstGap > 0.8) {
      // Not out yet and someone is coming the other way: wait behind it until they are by.
      target = Math.min(target, Math.sqrt(2 * 4 * Math.max(0, obstGap - 0.8)));
      held = true;
      car.pass = Math.max(car.pass, 1.5);
    }
  }
  let pedHeld = false, dodge = 0, pedTarget = Infinity;
  if (!chase) {
    const reach = Math.max(1.5, vF);
    for (const c of g.chars) {
      if (!c.active || c.state === ST.inCar || c.state === ST.dead) continue;
      const rx = c.x - car.x, rz = c.z - car.z;
      if (rx * rx + rz * rz > 400) continue;
      const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
      if (lx <= 0 || lx > look + car.spec.len / 2 || Math.abs(lz) > hw + 0.6) continue;
      // People on the pavement (waiting at the kerb, window shopping) don't stop traffic; anyone on the road does.
      if (c !== p && g.grid.at(c.x, c.z) !== CELL.road) continue;
      const gap = lx - car.spec.len / 2 - 0.3;
      if (c === p) {
        // The player stood in the road: honk, then go round (a person who won't move is an obstacle).
        if (car.pass > 0 && Math.abs(lz) > hw * 0.5) continue;
        if (gap < block) block = gap;
        staticAhead = true;
        passNeed = Math.max(passNeed, shift + lz + hw + 0.6);
        if (rand() < dt * 0.8) g.sfx.horn();
        continue;
      }
      // Velocity across our path. Someone crossing who will be clear of our lane before we get there
      // doesn't stop us (drivers roll on behind a pedestrian, they don't wait for the far kerb).
      const vlat = -c.vx * sa + c.vz * ca, vlon = c.vx * ca + c.vz * sa;
      if (Math.abs(vlat) > 0.5 && Math.abs(vlat) > Math.abs(vlon)) {
        const out = hw + 0.5 + (vlat > 0 ? -lz : lz);
        if (out / Math.abs(vlat) < Math.max(0, gap) / reach * 0.9) continue;
      }
      // Someone walking along a narrow street with no pavement: they step to the side, we edge over
      // and squeeze by slowly (or follow at walking pace if there is no room at all).
      if (c.state === ST.walk && Math.abs(vlon) >= Math.abs(vlat)) {
        const need = hw + 0.4 - Math.abs(lz);
        if (need > 0) {
          const side = lz >= 0 ? 1 : -1;
          if (gap < 9) {
            const k = 1.4 * dt;
            const nx = c.x - sa * side * k, nz = c.z + ca * side * k;
            if (!g.grid.blocked(nx, nz, 0.35)) { c.x = nx; c.z = nz; }
          }
          if (Math.abs(need) > Math.abs(dodge)) dodge = -side * Math.min(1.3, need);
          pedTarget = Math.min(pedTarget, gap > 0.4 ? Math.max(0, vlon) + 0.6 + gap * 0.4 : 0);
        } else pedTarget = Math.min(pedTarget, 3.5 + gap * 0.5);
        continue;
      }
      pedTarget = Math.min(pedTarget, Math.sqrt(2 * 5 * Math.max(0, gap - 1.0)));
    }
  }
  // Give way to people, but never for long: after a moment edge forward at a crawl (they step aside,
  // and nobody new steps out in front of a car that is waiting, see canCross in chars.ts).
  pedHeld = pedTarget < 0.8;
  car.yieldT = pedHeld && sp < 2 ? car.yieldT + dt : Math.max(0, car.yieldT - dt);
  if (car.yieldT > 1.4) pedTarget = Math.max(pedTarget, 1.3);
  target = Math.min(target, pedTarget);
  if (squeeze) {
    // Hug the left kerb to let the oncoming car by.
    const off = laneOffset(G, car.edge) - shift;
    dodge = Math.min(dodge, off - (G.roomL[car.edge] - hw - 0.15));
    target = Math.min(target, 2.6);
  }
  if (dodge !== 0) {
    // Edge over (within the street as built) to pass someone at the side of the road.
    const off = laneOffset(G, car.edge) - shift;
    const d2 = clamp(off - dodge, -(G.roomR[car.edge] - hw - 0.15), G.roomL[car.edge] - hw - 0.15) - off;
    const lp2 = laneAt(g, car.edge, u + L, shift - d2);
    steer = clamp(angDiff(car.heading, Math.atan2(lp2[1] - car.z, lp2[0] - car.x)) * 2.6, -1, 1);
  }
  if (chase && dp < 12 && !p.car) target = 0;
  // A tank stops to shoot once it has the player in its sights.
  if (chase && car.type === CAR.tank && dp < 24 && g.grid.ray(car.x, car.z, px, pz) >= 1) target = 0;
  if (block < look) target = Math.min(target, Math.sqrt(2 * 5 * Math.max(0, block - 1.2)));

  // Stuck: reverse out with the wheel turned the other way, then pick another way on.
  if (car.reverseT > 0) {
    car.reverseT -= dt;
    // Not into a wall (or whoever is behind us).
    const bx = car.x - ca * 0.6, bz = car.z - sa * 0.6;
    if (car.reverseT > 0 && (carBlocked(g, car, bx, bz, car.heading) || somethingBehind(g, car, ca, sa))) car.reverseT = 0;
    if (car.reverseT <= 0) { car.edge = G.closestDir(car.x, car.z, car.heading); car.next = car.edge >= 0 ? pickNext(G, car.edge, chase, px, pz, car.next) : -1; }
    return [-0.7, -steer];
  }
  const limitT = chase ? 1.2 : 2.2;
  // Held up by something that won't clear by itself? (A red light, a queue at one, or a person crossing will.)
  const slow = sp < 0.6;
  const blockedByCar = block < look;
  const legit = held || (pedHeld && !blockedByCar) || (blockedByCar && !staticAhead && !stuckOn && !standoff);
  if (slow && !legit && (target > 0.8 || blockedByCar)) car.stuckT += dt;
  else if (!slow) car.stuckT = Math.max(0, car.stuckT - dt * 2);
  if (slow && legit && !blockedByCar) car.stuckT = Math.max(0, car.stuckT - dt);
  if (!chase && staticAhead && car.pass <= 0 && (car.stuckT > 0.6 || (block < 6 && sp < 2))) {
    // Room to get round it inside the street as built? Then go round; else back off and re-route.
    if (passNeed <= maxShift) { car.pass = 4; car.passShift = Math.max(0.5, passNeed); car.stuckT = 0.01; }
    else car.stuckT = Math.max(car.stuckT, limitT + 0.01);
  }
  if (car.stuckT > limitT && (!blockedByCar || car.stuckT > limitT * 2) && car.reverseT <= 0) {
    // Back up and choose another way, if there is room behind; else try to edge round whatever it is.
    // Each try gets a fresh second or so to work; `fails` counts the tries (spawn() in game.ts removes
    // a car that keeps failing once it is out of view).
    car.fails++;
    car.stuckT = chase ? 0 : limitT - 1.2;
    if (!carBlocked(g, car, car.x - ca * 0.6, car.z - sa * 0.6, car.heading) && !somethingBehind(g, car, ca, sa)) {
      car.reverseT = 0.9 + rand() * 0.6;
    } else if (car.pass <= 0 && !chase) { car.pass = 3; car.passShift = Math.max(0.5, Math.min(maxShift, 1.6)); }
  }
  // Driving freely again: the slate is clean.
  if (sp > 4 && car.fails > 0 && car.stuckT === 0) car.fails = 0;

  let throttle: number;
  if (target < 0.3 && vF < 0.6) throttle = 0;
  else if (vF < target) throttle = clamp((target - vF) * 0.6 + 0.15, 0, 1);
  else throttle = vF > target + 0.4 ? -clamp((vF - target) * 0.35, 0.15, 1) : 0;
  // Kerbs and corners: if the line we are steering would put the car into a wall in a moment, take
  // the nearest steering that doesn't (tight junctions, a facade that juts out at a bend).
  if (throttle > 0 && !chase && !carBlocked(g, car, car.x, car.z, car.heading)) {
    const d = Math.max(0.7, vF * 0.4);
    if (wallAhead(g, car, steer, d, vF)) {
      let best = steer, bd = Infinity;
      for (const s2 of STEER_TRY) {
        if (Math.abs(s2 - steer) >= bd || wallAhead(g, car, s2, d, vF)) continue;
        bd = Math.abs(s2 - steer); best = s2;
      }
      if (bd < Infinity) steer = best;
      else throttle = Math.min(throttle, 0.35); // nothing clear: ease in and let the car slide along it
    }
  }
  if (Math.abs(steer) < 0.03) steer = 0;
  return [throttle, steer];
}

const _stretch: number[] = [];
/**
 * Is a car (other than `car`) already driving the other way down the single-track stretch that starts
 * with edge e? The stretch runs on through plain bends (no junction) for up to 80 m.
 */
function oncomingIn(g: Game, car: Car, e: number): boolean {
  const G = g.drive;
  _stretch.length = 0;
  let len = 0;
  for (let k = 0; k < 12 && e >= 0 && len < 80 && singleTrack(G, e); k++) {
    const r = G.reverse(e);
    if (r >= 0) _stretch.push(r);
    len += G.len[e];
    const node = G.to[e];
    if (G.nbr[node] !== 2) break;
    const o = G.out[node];
    let nx = -1;
    for (let i = 0; i < o.length; i++) if (G.to[o[i]] !== G.from[e]) { nx = o[i]; break; }
    e = nx;
  }
  if (!_stretch.length) return false;
  for (const o of g.cars) {
    if (!o.active || o === car || !o.driver || o.edge < 0 || o.ai === AI.parked) continue;
    const inside = _stretch.indexOf(o.edge) >= 0;
    // About to come in at the far end at the same moment: the lower id goes first.
    const coming = !inside && o.next >= 0 && _stretch.indexOf(o.next) >= 0 && o.id < car.id
      && Math.hypot(G.x(G.from[o.next]) - o.x, G.z(G.from[o.next]) - o.z) < 16;
    if ((inside || coming) && car.spec.wid + o.spec.wid > G.roomL[_stretch[0]] + G.roomR[_stretch[0]] - 0.4) return true;
  }
  return false;
}

/** Anyone (car or person) right behind the car, in the way of backing up? */
function somethingBehind(g: Game, car: Car, ca: number, sa: number): boolean {
  const hl = car.spec.len / 2, hw = car.spec.wid / 2;
  for (const o of g.cars) {
    if (!o.active || o === car) continue;
    const rx = o.x - car.x, rz = o.z - car.z;
    if (rx * rx + rz * rz > 64) continue;
    const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
    if (lx < 0 && lx > -(hl + o.spec.len / 2 + 1) && Math.abs(lz) < hw + o.spec.wid / 2) return true;
  }
  for (const c of g.chars) {
    if (!c.active || c.state === ST.inCar || c.state === ST.dead) continue;
    const rx = c.x - car.x, rz = c.z - car.z;
    if (rx * rx + rz * rz > 36) continue;
    const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
    if (lx < 0 && lx > -(hl + 1.2) && Math.abs(lz) < hw + 0.4) return true;
  }
  return false;
}

const STEER_TRY = [-1, -0.6, -0.3, 0, 0.3, 0.6, 1];
/** Would the car, steered `steer` and driven `d` metres on, touch a wall? */
function wallAhead(g: Game, car: Car, steer: number, d: number, vF: number): boolean {
  const steerAng = steer * 0.62 / (1 + Math.abs(vF) / 16);
  const dh = (d * Math.tan(steerAng)) / (car.spec.len * 0.62);
  const h = car.heading + dh * 0.5;
  return carBlocked(g, car, car.x + Math.cos(h) * d, car.z + Math.sin(h) * d, car.heading + dh);
}

export function updateCars(g: Game, dt: number): void {
  const p = g.player;
  if (!g.drive.solid) { const cg = g.cityGrid; g.drive.fitAll((x, z) => cg.solid(x, z)); }
  for (const car of g.cars) {
    if (!car.active) continue;
    car.touched += dt;
    const isPlayer = car.driver === p && p.car === car;
    if (isPlayer) car.touched = 0;

    if (car.hp <= 0 && car.hp > -999) {
      car.burnT -= dt;
      g.fx.emit(PFX.fire, car.x, 1.2, car.z, 1, 1.2);
      if (rand() < 0.5) g.fx.emit(PFX.smoke, car.x, 1.8, car.z, 1, 1);
      if (car.burnT <= 0) explode(g, car);
    } else if (car.hp > 0 && car.hp < car.spec.hp * 0.35 && rand() < 0.3) {
      g.fx.emit(PFX.smoke, car.x + Math.cos(car.heading) * car.spec.len * 0.4, 1, car.z + Math.sin(car.heading) * car.spec.len * 0.4, 1, 0.4);
    }

    if (!isPlayer) {
      let throttle = 0, steer = 0;
      if (car.driver && car.hp > 0 && (car.ai === AI.traffic || car.ai === AI.chase)) {
        const chase = car.ai === AI.chase && g.phase === 'play' && g.wanted > 0;
        if (car.ai === AI.chase && !chase && g.wanted === 0) { car.ai = AI.traffic; car.siren = false; }
        [throttle, steer] = trafficControls(g, car, dt, chase);
        // Police: close to a player on foot, get out and run. (Tank crews stay buttoned up.)
        if (chase && car.type !== CAR.tank && !p.car && Math.hypot(p.x - car.x, p.z - car.z) < 12 && Math.hypot(car.vx, car.vz) < 2) {
          const d = car.driver;
          const riot = car.type === CAR.swatVan;
          car.driver = null;
          d.car = null;
          d.state = ST.chase;
          d.hostile = true;
          d.x = car.x - Math.sin(car.heading) * 1.6;
          d.z = car.z + Math.cos(car.heading) * 1.6;
          if (!riot) d.weapon = g.wanted >= 4 ? WEAPON.smg : g.wanted >= 3 ? WEAPON.pistol : WEAPON.fists;
          car.ai = AI.parked;
          // A partner from the passenger side; the riot van's back doors let out a squad.
          for (let k = 0; k < (riot ? 3 : 1); k++) {
            const mate = g.newChar(riot ? KIND.swat : KIND.cop);
            if (!mate) break;
            const side = k === 0 ? 1 : 0, back = k === 0 ? 0 : car.spec.len / 2 + 0.8;
            mate.x = car.x + Math.sin(car.heading) * 1.6 * side - Math.cos(car.heading) * back + (k === 2 ? Math.sin(car.heading) * 0.8 : 0);
            mate.z = car.z - Math.cos(car.heading) * 1.6 * side - Math.sin(car.heading) * back - (k === 2 ? Math.cos(car.heading) * 0.8 : 0);
            mate.state = ST.chase; mate.hostile = true;
            if (!riot) mate.weapon = d.weapon;
            if (g.grid.blocked(mate.x, mate.z, 0.3)) { mate.x = d.x; mate.z = d.z; }
          }
        }
      }
      driveCar(g, car, throttle, steer, false, dt);
    }

    // Brass chimney: steam puffs, more when accelerating.
    const sp = Math.hypot(car.vx, car.vz);
    if (car.hp > 0 && rand() < (isPlayer ? 0.5 : 0.12) + sp * 0.01) {
      const ca = Math.cos(car.heading), sa = Math.sin(car.heading);
      const bx = car.x - ca * car.spec.len * 0.42 - sa * car.spec.wid * 0.25;
      const bz = car.z - sa * car.spec.len * 0.42 + ca * car.spec.wid * 0.25;
      g.fx.emit(PFX.steam, bx, 0.3 + car.spec.height * 0.62 + 0.75, bz, 1, 0.1);
    }

    hitPeople(g, car, sp);
  }
  collideCars(g);
}

/** A moving car versus everyone on foot: knocked over, run over, or just shoved. */
function hitPeople(g: Game, car: Car, sp: number): void {
  const ca = Math.cos(car.heading), sa = Math.sin(car.heading);
  const hl = car.spec.len / 2 + 0.3, hw = car.spec.wid / 2 + 0.3;
  const byPlayer = car.driver === g.player;
  for (const c of g.chars) {
    if (!c.active || c.state === ST.inCar) continue;
    const rx = c.x - car.x, rz = c.z - car.z;
    if (rx * rx + rz * rz > 16) {
      // Peds dive out of the way of a speeding car heading at them.
      if (byPlayer && sp > 8 && c.kind === KIND.ped && c.state === ST.walk && rx * rx + rz * rz < 100) {
        const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
        if (lx > 0 && Math.abs(lz) < 3 && rand() < 0.3) { c.state = ST.flee; c.stateT = 0; c.fx = car.x; c.fz = car.z; }
      }
      continue;
    }
    const lx = rx * ca + rz * sa, lz = -rx * sa + rz * ca;
    if (Math.abs(lx) > hl || Math.abs(lz) > hw) continue;
    // Push out sideways.
    const side = lz >= 0 ? 1 : -1;
    const push = hw - Math.abs(lz) + 0.05;
    const ox = -sa * side * push, oz = ca * side * push;
    if (!g.grid.blocked(c.x + ox, c.z + oz, 0.3)) { c.x += ox; c.z += oz; }
    if (sp > 3.5 && c.state !== ST.dead) {
      const dmg = sp * 4.5;
      const from: Char | null = byPlayer ? g.player : car.driver;
      const wasAlive = c.state !== ST.dead;
      damageChar(g, c, dmg, from, car.vx / sp, car.vz / sp, true);
      c.vx += car.vx * 0.6; c.vz += car.vz * 0.6;
      if (c.state !== ST.dead) { c.state = ST.down; c.stateT = 0; }
      if (byPlayer && wasAlive && c.state === ST.dead) g.addScore(50, c.x, c.z, 'SPLAT');
      g.sfx.punch();
      if (byPlayer) alarm(g, c.x, c.z, 20, 0.7);
    }
  }
}

/** Cars as two circles each: push apart and trade some momentum, hard hits dent both. */
function collideCars(g: Game): void {
  const cs = g.cars;
  for (let i = 0; i < cs.length; i++) {
    const a = cs[i];
    if (!a.active) continue;
    for (let j = i + 1; j < cs.length; j++) {
      const b = cs[j];
      if (!b.active) continue;
      const dx0 = b.x - a.x, dz0 = b.z - a.z;
      if (dx0 * dx0 + dz0 * dz0 > 49) continue;
      for (const ua of HALF) for (const ub of HALF) {
        const ax = a.x + Math.cos(a.heading) * a.spec.len * ua, az = a.z + Math.sin(a.heading) * a.spec.len * ua;
        const bx = b.x + Math.cos(b.heading) * b.spec.len * ub, bz = b.z + Math.sin(b.heading) * b.spec.len * ub;
        const r = (a.spec.wid + b.spec.wid) * 0.5;
        const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
        if (d >= r || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d;
        const pen = (r - d) / 2;
        if (!carBlocked(g, a, a.x - nx * pen, a.z - nz * pen, a.heading)) { a.x -= nx * pen; a.z -= nz * pen; }
        if (!carBlocked(g, b, b.x + nx * pen, b.z + nz * pen, b.heading)) { b.x += nx * pen; b.z += nz * pen; }
        const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (rel <= 0) continue;
        const ma = a.spec.hp, mb = b.spec.hp;
        const imp = (rel * 1.3) / (1 / ma + 1 / mb);
        a.vx -= (imp / ma) * nx; a.vz -= (imp / ma) * nz;
        b.vx += (imp / mb) * nx; b.vz += (imp / mb) * nz;
        if (rel > 4 || (rel > 1.5 && (a.type === CAR.tank) !== (b.type === CAR.tank))) {
          const p = g.player;
          const by = a.driver === p ? p : b.driver === p ? p : null;
          const armor = g.progress.stats.carArmor;
          // A tank rolling into a car crushes it.
          const crushA = b.type === CAR.tank && a.type !== CAR.tank ? 6 : 1, crushB = a.type === CAR.tank && b.type !== CAR.tank ? 6 : 1;
          damageCar(g, a, rel * 2.2 * crushA * (a.driver === p ? armor : 1), by ?? (crushA > 1 ? b.driver : null));
          damageCar(g, b, rel * 2.2 * crushB * (b.driver === p ? armor : 1), by ?? (crushB > 1 ? a.driver : null));
          g.fx.emit(PFX.spark, (ax + bx) / 2, 0.7, (az + bz) / 2, 6);
          if (by) {
            g.sfx.crash(rel);
            g.shake = Math.min(1, g.shake + rel * 0.03);
            const other = a.driver === p ? b : a;
            if (isLawCar(other.type)) g.crime(rel * 4, other.x, other.z);
          }
        }
      }
    }
  }
}

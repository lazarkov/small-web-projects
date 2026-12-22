import { PFX } from '../render/fx';
import { angDiff, rand } from '../util';
import { alarm, blast, damageCar, damageChar } from './combat';
import type { Game } from './game';
import { AI, CAR, KIND, ST, type Car, type Char } from './types';

/**
 * Five stars: the army. Helicopters fly over the streets (climbing over rooftops), circle the player with a
 * searchlight and rake them with bursts; they can be shot down and crash in a fireball. Tanks are cars
 * (CAR.tank, driven by the traffic AI in cars.ts); this module turns their turrets and flies their
 * shells. Everything lives in small fixed pools.
 */
export interface Heli {
  active: boolean;
  x: number; z: number; y: number;
  vx: number; vz: number;
  heading: number;
  hp: number;
  /** Rotor angle (render), searchlight spot on the ground. */
  rotor: number;
  lightX: number; lightZ: number;
  orbit: number;
  /** Seconds to the next burst, rounds left in this one, time to the next round. */
  gunT: number; shots: number; shotT: number;
  /** Shot down: spinning to the ground for fallT seconds. */
  down: boolean; fallT: number;
  /** Called off (the heat is gone): flying out of town. */
  leave: boolean;
  hitT: number;
  lastHit: Char | null;
  seed: number;
}

/**
 * Anything explosive in flight: a tank shell, an RPG rocket (both explode on contact) or a thrown
 * grenade (arcs, bounces off walls and the ground, goes off when its fuse runs out).
 */
export interface Shell {
  active: boolean; x: number; z: number; vx: number; vz: number; life: number; from: Char | null; car: Car | null;
  kind: 'shell' | 'rocket' | 'grenade';
  y: number; vy: number; spin: number;
}
const blankShell = (): Shell => ({ active: false, x: 0, z: 0, vx: 0, vz: 0, life: 0, from: null, car: null, kind: 'shell', y: 1.5, vy: 0, spin: 0 });

export const HELI_HP = 420;
const HELI_Y = 12;
const HELI_SPEED = 19;
/** The searchlight's radius on the ground (times the hidden look factor) and how fast it can slew. */
const LIGHT_R = 5;
const LIGHT_SPEED = 10.5;
const SHELL_SPEED = 42;

function blankHeli(): Heli {
  return {
    active: false, x: 0, z: 0, y: HELI_Y, vx: 0, vz: 0, heading: 0, hp: HELI_HP, rotor: 0, lightX: 0, lightZ: 0, orbit: 0,
    gunT: 3, shots: 0, shotT: 0, down: false, fallT: 0, leave: false, hitT: 0, lastHit: null, seed: 0,
  };
}

/**
 * Rooftops for the helicopters: the tallest building in each 4 m cell (plus a cell's margin round it),
 * built once from the map. Pilots look ahead along their track and climb over anything in the way.
 */
const SKY_CELL = 4;
interface Sky { x0: number; z0: number; w: number; h: number; top: Float32Array }
let sky: Sky | null = null;
function skyline(g: Game): Sky {
  if (sky) return sky;
  const [minX, minZ, maxX, maxZ] = g.map.extent;
  const w = Math.ceil((maxX - minX) / SKY_CELL) + 1, h = Math.ceil((maxZ - minZ) / SKY_CELL) + 1;
  const top = new Float32Array(w * h);
  for (const b of g.map.buildings) {
    const r = b.ring;
    let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
    for (let i = 0; i < r.length; i += 2) { ax = Math.min(ax, r[i]); bx = Math.max(bx, r[i]); az = Math.min(az, r[i + 1]); bz = Math.max(bz, r[i + 1]); }
    // Bounding box, grown by a cell: a little safety margin and no need for exact polygon fill.
    const i0 = Math.max(0, Math.floor((ax - minX) / SKY_CELL) - 1), i1 = Math.min(w - 1, Math.floor((bx - minX) / SKY_CELL) + 1);
    const j0 = Math.max(0, Math.floor((az - minZ) / SKY_CELL) - 1), j1 = Math.min(h - 1, Math.floor((bz - minZ) / SKY_CELL) + 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (top[j * w + i] < b.h) top[j * w + i] = b.h;
  }
  return (sky = { x0: minX, z0: minZ, w, h, top });
}
function roofAt(s: Sky, x: number, z: number): number {
  const i = Math.floor((x - s.x0) / SKY_CELL), j = Math.floor((z - s.z0) / SKY_CELL);
  return i < 0 || j < 0 || i >= s.w || j >= s.h ? 0 : s.top[j * s.w + i];
}
/** Clearance kept over rooftops, and how fast a helicopter can climb or sink (m/s). */
const ROOF_CLEAR = 6, CLIMB = 16, SINK = 4;

export class Army {
  readonly helis: Heli[] = [blankHeli(), blankHeli()];
  readonly shells: Shell[] = Array.from({ length: 24 }, blankShell);
  private thumpT = 0;

  reset(): void {
    for (const h of this.helis) h.active = false;
    for (const s of this.shells) s.active = false;
  }

  /** Helicopters in the air and still on the job. */
  hunting(): number {
    let n = 0;
    for (const h of this.helis) if (h.active && !h.down && !h.leave) n++;
    return n;
  }

  /** A helicopter coming in from off-screen, toward (fx, fz). */
  spawnHeli(g: Game, fx: number, fz: number): void {
    const h = this.helis.find((x) => !x.active);
    if (!h) return;
    Object.assign(h, blankHeli());
    const a = rand() * Math.PI * 2, r = g.viewR * 1.7;
    h.active = true; h.seed = rand();
    h.x = fx + Math.cos(a) * r; h.z = fz + Math.sin(a) * r;
    h.heading = a + Math.PI;
    h.y = Math.max(HELI_Y, roofAt(skyline(g), h.x, h.z) + ROOF_CLEAR);
    h.lightX = h.x; h.lightZ = h.z;
    h.orbit = a;
    h.gunT = 4 + rand() * 2;
  }

  /** Is the player standing in a searchlight? (Helicopters see over the rooftops.) */
  spotted(g: Game, px: number, pz: number, look: number): boolean {
    if (g.interior) return false;
    const r = LIGHT_R * look;
    for (const h of this.helis) {
      if (!h.active || h.down || h.leave) continue;
      const dx = px - h.lightX, dz = pz - h.lightZ;
      if (dx * dx + dz * dz < r * r) return true;
    }
    return false;
  }

  update(g: Game, dt: number): void {
    const p = g.player;
    const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    const live = g.phase === 'play' && p.active && p.state !== ST.dead;
    const look = g.lookFactor();
    let near = Infinity;

    for (const h of this.helis) {
      if (!h.active) continue;
      h.rotor += dt * (h.down ? 18 : 32);
      h.hitT = Math.max(0, h.hitT - dt);
      if (h.down) { this.fall(g, h, dt); continue; }
      // Called off when the stars drop (or the run ends): out of town and gone.
      if (!live || g.wanted < 5) h.leave = true;
      // They hunt where you were last seen; once lost, they circle there and sweep the light round it.
      const lost = g.unseenT > 0.6;
      const hx = lost ? g.seenX : px, hz = lost ? g.seenZ : pz;
      let tx: number, tz: number;
      if (h.leave) {
        const ax = h.x - g.focusX, az = h.z - g.focusZ, l = Math.hypot(ax, az) || 1;
        tx = h.x + (ax / l) * 60; tz = h.z + (az / l) * 60;
        if (l > g.viewR * 2.4) { h.active = false; continue; }
      } else {
        // Circle the player at a stand-off, a little ahead of where they are going.
        h.orbit += dt * (0.28 + h.seed * 0.12) * (h.seed < 0.5 ? 1 : -1);
        const R = 15 + h.seed * 6;
        const lead = lost ? 0 : p.car ? 0.8 : 0.3;
        tx = hx + (p.car ? p.car.vx : p.vx) * lead + Math.cos(h.orbit) * R;
        tz = hz + (p.car ? p.car.vz : p.vz) * lead + Math.sin(h.orbit) * R;
      }
      let dvx = (tx - h.x) * 0.9, dvz = (tz - h.z) * 0.9;
      const dl = Math.hypot(dvx, dvz), max = h.leave ? 24 : HELI_SPEED;
      if (dl > max) { dvx *= max / dl; dvz *= max / dl; }
      const k = Math.min(1, dt * 1.4);
      h.vx += (dvx - h.vx) * k; h.vz += (dvz - h.vz) * k;
      // Look ahead along the track (and a little either side of the rotor) for the tallest roof coming
      // up, and hold enough height to clear it; climb hard, come back down gently once past.
      const s = skyline(g);
      let roof = 0;
      for (const t of [0, 0.4, 0.8, 1.3, 1.9, 2.6]) {
        const fx = h.x + h.vx * t, fz = h.z + h.vz * t;
        roof = Math.max(roof, roofAt(s, fx, fz), roofAt(s, fx + 3, fz), roofAt(s, fx - 3, fz), roofAt(s, fx, fz + 3), roofAt(s, fx, fz - 3));
      }
      const cruise = h.leave ? HELI_Y + 6 : HELI_Y + Math.sin(g.time * 0.9 + h.seed * 9) * 0.6;

      // Never fly into a wall: if the roof ahead is above the skids, hold position and climb first.
      const nx = h.x + h.vx * dt, nz = h.z + h.vz * dt;
      const ahead = Math.max(roofAt(s, nx + Math.sign(h.vx) * 3, nz), roofAt(s, nx, nz + Math.sign(h.vz) * 3), roofAt(s, nx, nz));
      if (ahead + 1.5 > h.y) {
        // Slide along whichever axis is still clear, otherwise hover.
        if (roofAt(s, nx + Math.sign(h.vx) * 3, h.z) + 1.5 <= h.y) { h.x = nx; h.vz *= 0.5; }
        else if (roofAt(s, h.x, nz + Math.sign(h.vz) * 3) + 1.5 <= h.y) { h.z = nz; h.vx *= 0.5; }
        else { h.vx *= 0.5; h.vz *= 0.5; }
      } else { h.x = nx; h.z = nz; }
      const wantY = Math.max(cruise, roof + ROOF_CLEAR, ahead + ROOF_CLEAR);
      const dy = wantY - h.y;
      h.y += dy > 0 ? Math.min(dy, CLIMB * dt) : Math.max(dy, -SINK * dt);
      // Nose toward the player (or away, leaving).
      const face = h.leave ? Math.atan2(h.vz, h.vx) : Math.atan2(hz - h.z, hx - h.x);
      h.heading += angDiff(h.heading, face) * Math.min(1, dt * 1.6);

      // The searchlight slews after the player; a fast car outruns it.
      const sweep = lost ? 6 + 6 * Math.sin(g.time * 0.37 + h.seed * 5) : 0, sa = g.time * 0.9 + h.seed * 6;
      const lx = (h.leave ? h.x : hx + Math.cos(sa) * sweep) - h.lightX, lz = (h.leave ? h.z : hz + Math.sin(sa) * sweep) - h.lightZ, ll = Math.hypot(lx, lz);
      const step = Math.min(ll, LIGHT_SPEED * dt);
      if (ll > 1e-3) { h.lightX += (lx / ll) * step; h.lightZ += (lz / ll) * step; }
      // Keep the spot under the helicopter's reach (it can't light what it is far from).
      const sx = h.lightX - h.x, sz = h.lightZ - h.z, sl = Math.hypot(sx, sz);
      if (sl > 34) { h.lightX = h.x + (sx / sl) * 34; h.lightZ = h.z + (sz / sl) * 34; }

      // Bursts at whoever is in the light.
      if (!h.leave && live && !g.interior) {
        const inLight = Math.hypot(px - h.lightX, pz - h.lightZ) < LIGHT_R * look + 1.5;
        const d = Math.hypot(px - h.x, pz - h.z);
        if (h.shots > 0) {
          h.shotT -= dt;
          if (h.shotT <= 0) { h.shotT = 0.085; h.shots--; this.heliShot(g, h, px, pz); }
          if (!inLight) h.shots = Math.min(h.shots, 2);
        } else if (inLight && d < 42) {
          h.gunT -= dt;
          if (h.gunT <= 0) { h.shots = 8; h.shotT = 0; h.gunT = 2.6 + rand() * 1.6; }
        }
      }
      near = Math.min(near, Math.hypot(h.x - g.focusX, h.z - g.focusZ));
    }

    // Rotor thump, louder the nearer the nearest helicopter.
    this.thumpT -= dt;
    if (this.thumpT <= 0 && near < 130) { this.thumpT = 0.11; g.sfx.rotor(0.22 * (1 - near / 130)); }

    // Tanks: turn the turret toward the player, fire when on target with a clear line.
    for (const car of g.cars) {
      if (!car.active || car.type !== CAR.tank) continue;
      car.gunT = Math.max(0, car.gunT - dt);
      if (car.hp <= 0) continue;
      const mine = car.driver === p && p.car === car;
      let want = car.heading;
      const hunting = !mine && !!car.driver && car.ai === AI.chase && live && g.wanted > 0 && !g.interior;
      const d = Math.hypot(px - car.x, pz - car.z);
      if (hunting && d < 60) want = Math.atan2(pz - car.z, px - car.x);
      const diff = angDiff(car.turret, want);
      car.turret += Math.max(-1.25 * dt, Math.min(1.25 * dt, diff));
      if (hunting && car.gunT <= 0 && Math.abs(diff) < 0.07 && d < 48 && d > 5 && g.grid.ray(car.x, car.z, px, pz) >= 1) {
        fireShell(g, car);
        car.gunT = 3.4 + rand() * 1.6;
      }
    }

    // Shells in flight.
    for (const s of this.shells) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.kind === 'grenade') { this.grenade(g, s, dt); continue; }
      const n = s.kind === 'rocket' ? 4 : 3;
      let hit = s.life <= 0;
      for (let k = 0; k < n && !hit; k++) {
        s.x += (s.vx * dt) / n; s.z += (s.vz * dt) / n;
        if (g.grid.solid(s.x, s.z)) { hit = true; break; }
        for (const c of g.cars) {
          if (!c.active || c === s.car || c.hp <= -999) continue;
          const rx = s.x - c.x, rz = s.z - c.z;
          if (rx * rx + rz * rz > 16) continue;
          const ca = Math.cos(c.heading), sa = Math.sin(c.heading);
          if (Math.abs(rx * ca + rz * sa) < c.spec.len / 2 + 0.2 && Math.abs(-rx * sa + rz * ca) < c.spec.wid / 2 + 0.2) { hit = true; break; }
        }
        if (hit) break;
        for (const c of g.chars) {
          if (!c.active || c.state === ST.inCar || c.state === ST.dead || c === s.from) continue;
          const rx = s.x - c.x, rz = s.z - c.z;
          if (rx * rx + rz * rz < 0.6) { hit = true; break; }
        }
        // A rocket can bring down a gunship.
        if (!hit && s.kind === 'rocket') for (const h of this.helis) {
          if (h.active && !h.down && (s.x - h.x) ** 2 + (s.z - h.z) ** 2 < 9) { damageHeli(g, h, 260, s.from); hit = true; break; }
        }
      }
      if (s.kind === 'rocket') {
        g.fx.emit(PFX.smoke, s.x, 1.5, s.z, 2, 0.3, '#d8d0e0');
        if (rand() < 0.6) g.fx.emit(PFX.fire, s.x - s.vx * 0.02, 1.5, s.z - s.vz * 0.02, 1, 0.1);
      } else if (rand() < 0.7) g.fx.emit(PFX.smoke, s.x, 1.4, s.z, 1, 0.2, '#b8b0c8');
      if (hit) {
        s.active = false;
        if (s.kind === 'rocket') { explode(g, s.x, s.z, s.from, 6.5, 150, 7.5, 170); continue; }
        g.fx.emit(PFX.fire, s.x, 1, s.z, 26, 2.4);
        g.fx.emit(PFX.smoke, s.x, 1.8, s.z, 10, 2.4);
        g.fx.emit(PFX.spark, s.x, 1, s.z, 16, 1);
        g.fx.decal(s.x, s.z, 2.2, '#2a1f45');
        g.sfx.explosion();
        g.shake = Math.min(1, g.shake + Math.max(0, 0.8 - Math.hypot(s.x - g.focusX, s.z - g.focusZ) / 60));
        blast(g, s.x, s.z, s.from, 5.5, 70, 6.5, 85, null);
      }
    }
  }

  /** A grenade's flight: gravity, bounces off walls and the ground, then the bang. */
  private grenade(g: Game, s: Shell, dt: number): void {
    s.vy -= 22 * dt;
    s.y += s.vy * dt;
    if (s.y < 0.15) { s.y = 0.15; s.vy = Math.abs(s.vy) > 2 ? -s.vy * 0.4 : 0; s.vx *= 0.6; s.vz *= 0.6; if (Math.abs(s.vy) > 1) g.sfx.tick(); }
    const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt;
    if (g.grid.solid(nx, s.z)) s.vx = -s.vx * 0.5; else s.x = nx;
    if (g.grid.solid(s.x, nz)) s.vz = -s.vz * 0.5; else s.z = nz;
    s.spin += dt * 14;
    if (s.life <= 0) { s.active = false; explode(g, s.x, s.z, s.from, 6, 110, 6.5, 120); }
  }

  /** One round from a helicopter's chin gun, landing around the player. */
  private heliShot(g: Game, h: Heli, px: number, pz: number): void {
    const p = g.player;
    const lead = p.car ? 0.25 : 0.1;
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * (p.car ? 2.6 : 1.9);
    const ix = px + (p.car ? p.car.vx : p.vx) * lead + Math.cos(a) * r, iz = pz + (p.car ? p.car.vz : p.vz) * lead + Math.sin(a) * r;
    const mx = h.x + Math.cos(h.heading) * 1.6, mz = h.z + Math.sin(h.heading) * 1.6;
    g.fx.tracer(mx, mz, ix, iz, '#e8f070', KIND.soldier, h.y - 0.9, 0.3);
    g.fx.emit(PFX.spark, ix, 0.3, iz, 3);
    if (h.shots % 2 === 0) g.sfx.shot(3);
    const dx = ix - h.x, dz = iz - h.z, dl = Math.hypot(dx, dz) || 1;
    if (p.car) {
      const c = p.car, ca = Math.cos(c.heading), sa = Math.sin(c.heading), rx = ix - c.x, rz = iz - c.z;
      if (Math.abs(rx * ca + rz * sa) < c.spec.len / 2 && Math.abs(-rx * sa + rz * ca) < c.spec.wid / 2) damageCar(g, c, 7, null);
    }
    for (const c of g.chars) {
      if (!c.active || c.state === ST.inCar || c.state === ST.dead) continue;
      const rx = c.x - ix, rz = c.z - iz;
      if (rx * rx + rz * rz < (c === p ? 0.8 : 0.45)) damageChar(g, c, 5.5, null, dx / dl, dz / dl, false);
    }
    alarm(g, ix, iz, 18, 0.5);
  }

  /** Shot down: spin, trail smoke, hit the street and blow. */
  private fall(g: Game, h: Heli, dt: number): void {
    h.fallT += dt;
    h.heading += dt * (4 + h.fallT * 4);
    h.x += h.vx * dt * 0.6; h.z += h.vz * dt * 0.6;
    h.y -= dt * (2.5 + h.fallT * 7);
    g.fx.emit(PFX.smoke, h.x, h.y, h.z, 2, 0.8);
    if (rand() < 0.6) g.fx.emit(PFX.fire, h.x, h.y, h.z, 1, 0.6);
    if (h.y > 0.8) return;
    h.active = false;
    g.fx.emit(PFX.fire, h.x, 1, h.z, 60, 4);
    g.fx.emit(PFX.smoke, h.x, 2, h.z, 26, 4);
    g.fx.emit(PFX.spark, h.x, 1, h.z, 30, 1.5);
    g.fx.decal(h.x, h.z, 4.2, '#2a1f45');
    g.sfx.explosion(); g.sfx.explosion();
    g.shake = 1;
    blast(g, h.x, h.z, h.lastHit, 8, 100, 9, 120, null);
  }
}

/** Damage to a helicopter (bullets, blasts). The player gets the glory if it comes down. */
export function damageHeli(g: Game, h: Heli, dmg: number, from: Char | null): void {
  if (!h.active || h.down) return;
  h.hp -= dmg;
  h.hitT = 0.1;
  if (from) h.lastHit = from;
  g.fx.emit(PFX.spark, h.x, h.y, h.z, 3);
  if (from?.kind === KIND.player) g.crime(dmg * 0.4, h.x, h.z);
  if (h.hp > 0) return;
  h.down = true; h.fallT = 0;
  if (from?.kind === KIND.player) {
    g.addScore(3000, h.x, h.z, 'HELI DOWN');
    g.progress.addXp(40, h.x, h.z - 1.5);
    g.crime(400, h.x, h.z);
    g.earn(500, h.x + 1.5, h.z, 'SALVAGE');
  }
}

/** Fire, smoke, a scorch mark and the blast itself. */
function explode(g: Game, x: number, z: number, from: Char | null, r: number, dmg: number, carR: number, carDmg: number): void {
  g.fx.emit(PFX.fire, x, 1, z, 28, 2.6);
  g.fx.emit(PFX.smoke, x, 1.8, z, 12, 2.6);
  g.fx.emit(PFX.spark, x, 1, z, 18, 1.2);
  g.fx.decal(x, z, 2.4, '#2a1f45');
  g.sfx.explosion();
  g.shake = Math.min(1, g.shake + Math.max(0, 0.85 - Math.hypot(x - g.focusX, z - g.focusZ) / 60));
  blast(g, x, z, from, r, dmg, carR, carDmg, null);
  for (const h of g.army.helis) if (h.active && !h.down && Math.hypot(h.x - x, h.z - z) < r) damageHeli(g, h, dmg * 0.5, from);
}

/** Throws a grenade from c towards (tx, tz): a lob that lands about there, fuse 1.7 s. */
export function throwGrenade(g: Game, c: Char, tx: number, tz: number): boolean {
  const s = g.army.shells.find((x) => !x.active);
  if (!s) return false;
  const dx = tx - c.x, dz = tz - c.z, d = Math.max(2, Math.min(18, Math.hypot(dx, dz)));
  const a = Math.atan2(dz, dx), T = 0.75; // seconds in the air before the first bounce
  Object.assign(s, { active: true, kind: 'grenade', from: c, car: null, x: c.x + Math.cos(a) * 0.5, z: c.z + Math.sin(a) * 0.5, y: 1.5,
    vx: (Math.cos(a) * d) / T, vz: (Math.sin(a) * d) / T, vy: (11 * T * T - 1.5) / T, life: 1.7, spin: 0 });
  g.sfx.whoosh();
  return true;
}

/** An RPG rocket from c along `ang`. */
export function fireRocket(g: Game, c: Char, ang: number): boolean {
  const s = g.army.shells.find((x) => !x.active);
  if (!s) return false;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  Object.assign(s, { active: true, kind: 'rocket', from: c, car: c.car, x: c.x + ca * 1.1, z: c.z + sa * 1.1, y: 1.5,
    vx: ca * 34, vz: sa * 34, vy: 0, life: 2.1, spin: 0 });
  // Back-blast out of the tube.
  g.fx.jet(PFX.smoke, c.x - ca * 0.8, 1.5, c.z - sa * 0.8, -ca * 6, 0.5, -sa * 6, '#e8e0f0', 1);
  g.fx.emit(PFX.flash, s.x, 1.5, s.z, 3, 0.3);
  g.sfx.cannon();
  return true;
}

/** The tank's cannon: a shell from the muzzle along the turret (callers check car.gunT). */
export function fireShell(g: Game, car: Car): void {
  const s = g.army.shells.find((x) => !x.active);
  if (!s) return;
  const ca = Math.cos(car.turret), sa = Math.sin(car.turret);
  s.active = true;
  s.kind = 'shell'; s.y = 1.5; s.vy = 0;
  s.x = car.x + ca * 3.3; s.z = car.z + sa * 3.3;
  s.vx = ca * SHELL_SPEED; s.vz = sa * SHELL_SPEED;
  s.life = 1.45;
  s.from = car.driver; s.car = car;
  g.fx.emit(PFX.flash, s.x, 1.6, s.z, 4, 0.4);
  g.fx.emit(PFX.smoke, s.x, 1.6, s.z, 6, 1);
  g.sfx.cannon();
  car.vx -= ca * 1.2; car.vz -= sa * 1.2;
  const d = Math.hypot(car.x - g.focusX, car.z - g.focusZ);
  g.shake = Math.min(1, g.shake + Math.max(0, 0.5 - d / 80));
  if (car.driver === g.player) { g.crime(20, car.x, car.z); alarm(g, car.x, car.z, 40, 1); }
}

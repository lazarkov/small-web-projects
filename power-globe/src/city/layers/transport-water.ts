import { InstancedMesh, Vector3 } from 'three';

import type { BufferGeometry } from 'three';

import type { Fleet, Squadron } from '../config';
import { groundAt, hasGround } from '../ground';
import { shipGeometry, type ShipType } from './transport-models';
import { litMaterial } from './transport-mat';
import { Path, sample, type XZ } from './transport-path';
import type { LandData, LL } from './transport-data';
import { clamp, rng, WATER_Y, yawMatrix, type Shared } from './transport-common';
import type { LandMask } from './transport-fx';

/**
 * The harbour and the rivers: the city's fleets (CityConfig.transport.fleet,
 * on its shipping lanes, old shore routes, ferry routes and rivers - Tokyo:
 * Edo's cargo ships under their one great sail, small boats and lantern-hung
 * yakatabune on the Sumida, Meiji steamers, then cargo ships, container
 * ships, ferries and the river's water buses). Ships keep to water (routes
 * are clipped where the land begins), sail bow first, and turn about at the
 * ends of their runs. A squadron (transport.squadrons; Tokyo: Perry's black
 * ships of 1853 - two paddle frigates under smoke, two sloops) lies at
 * anchor in its years and comes in on its card's moment.
 */

interface Route {
  path: Path;
  /** Water level: the sea, or a river (drawn a little higher by the land layer). */
  y: number;
}

/** A ship model by name: the built-in ones, or a fleet's own. */
type Model = { geo: BufferGeometry; length: number; funnels: [number, number, number][] };

interface Ship {
  type: string;
  route: Route;
  from: number;
  to: number;
  speed: number;
  dwell: number;
  phase: number;
  off: number;
  smokeT: number;
}

interface Pose {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

const RIVER_Y = 0.04;

const BUILT_IN = new Set<string>(['kaisen', 'wasen', 'yakata', 'steamer', 'frigate', 'sloop', 'cargo', 'container', 'ferry', 'waterbus']);

/** Without a fleet of its own, a city with lanes gets the modern port's ships. */
const DEFAULT_FLEET: Fleet[] = [
  { type: 'steamer', on: 'old', n: 3, from: 1850, to: 1915, speed: 1.0, off: 10 },
  { type: 'steamer', on: 'lanes', n: 3, from: 1870, to: 1960, speed: 1.0, off: 10 },
  { type: 'cargo', on: 'lanes', n: 4, from: 1946, to: 1995, speed: 1.1, off: 14 },
  { type: 'container', on: 'lanes', n: 5, from: 1967, to: 1e4, speed: 1.3, off: 22, dwell: 40 },
  { type: 'ferry', on: 'ferries', n: 3, from: 1950, to: 1e4, speed: 1.2, off: 4, dwell: 30 },
];

export class Water {
  private ships: Ship[] = [];
  private meshes = new Map<string, InstancedMesh>();
  private funnels = new Map<string, [number, number, number][]>();
  private lengths = new Map<string, number>();
  private year = 2024;
  private squads: { def: Squadron; path: Path; t0: number | null; smoke: number[] }[] = [];
  private hills = false;
  private time = 0;
  private readonly s = sample();
  private readonly pose: Pose = { x: 0, z: 0, dx: 1, dz: 0 };

  private readonly right: boolean;

  constructor(private readonly sh: Shared) {
    this.right = sh.ctx.city.transport?.drive === 'right';
  }

  private route(ll: LL[], mask: LandMask | null, minLen = 150, y = WATER_Y): Route | null {
    const { ctx } = this.sh;
    let path = new Path(ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ), false, 3);
    if (mask) {
      // Sail in from the first point; stop short of the first land met.
      let end = path.length;
      for (let q = 0; q < path.length; q += 4) {
        const p = path.at(q, this.s);
        const [lon, lat] = ctx.toLonLat(p.x, p.z);
        if (!mask.clear(lon, lat, 2)) {
          end = q - 25;
          break;
        }
      }
      if (end < minLen) return null;
      if (end < path.length) {
        const pts: XZ[] = [];
        for (let q = 0; q < end; q += 6) {
          const p = path.at(q, this.s);
          pts.push([p.x, p.z]);
        }
        path = new Path(pts, false, 3);
      }
    }
    return { path, y };
  }

  init(land: LandData | null): void {
    const { lite, ctx } = this.sh;
    const cfg = ctx.city.transport ?? {};
    this.hills = hasGround();
    const lanes = (cfg.lanes ?? []).map((r) => this.route(r, this.sh.land)).filter((r): r is Route => !!r);
    const old = (cfg.oldLanes ?? []).map((r) => this.route(r, this.sh.oldLand ?? this.sh.land)).filter((r): r is Route => !!r);
    const ferries = (cfg.ferries ?? []).map((r) => this.route(r, this.sh.land, 40)).filter((r): r is Route => !!r);
    const river = (re: RegExp, fb: LL[] | undefined): Route | null => {
      const cands = (land?.rivers ?? []).filter((r) => re.test(r.name ?? '') && r.line.length > 1);
      cands.sort((a, b) => b.line.length - a.line.length);
      const ll = cands[0]?.line ?? fb;
      return ll ? this.route(ll, null, 20, RIVER_Y) : null;
    };
    const routes = new Map<string, Route[]>([['lanes', lanes], ['old', old], ['ferries', ferries]]);
    for (const rv of cfg.rivers ?? []) {
      const r = river(rv.match, rv.fallback);
      routes.set(rv.id, r ? [r] : []);
    }
    const models = new Map<string, () => Model>();
    const r = rng(1853);
    const add = (f: Fleet) => {
      const all = routes.get(f.on) ?? [];
      const rs = f.pick ? all.slice(f.pick[0], f.pick[1]) : all;
      if (f.model) models.set(f.type, f.model);
      if (!rs.length) return;
      const dwell = f.dwell ?? 25;
      const count = Math.max(1, Math.round(f.n * (lite ? 0.5 : 1)));
      for (let i = 0; i < count; i++) {
        const route = rs[i % rs.length];
        const T = (2 * route.path.length) / f.speed + 2 * dwell;
        this.ships.push({ type: f.type, route, from: f.from, to: f.to, speed: f.speed * (0.85 + r() * 0.3), dwell, phase: r() * T, off: f.off * (i % 2 ? 1 : 0.6), smokeT: 0 });
      }
    };
    for (const f of cfg.fleet ?? DEFAULT_FLEET) add(f);

    for (const sq of cfg.squadrons ?? []) {
      const bp = this.route(sq.route, this.sh.oldLand ?? this.sh.land, 80);
      if (bp) this.squads.push({ def: sq, path: bp.path, t0: null, smoke: sq.ships.map(() => 0) });
    }
    const types = new Set(this.ships.map((s) => s.type));
    for (const sq of this.squads) for (const s of sq.def.ships) types.add(s.type);
    for (const type of types) {
      const own = models.get(type);
      if (!own && !BUILT_IN.has(type)) continue;
      const { geo, funnels, length } = own ? own() : shipGeometry(type as ShipType);
      const n = this.ships.filter((s) => s.type === type).length + this.squads.reduce((a, sq) => a + sq.def.ships.filter((s) => s.type === type).length, 0);
      const mesh = new InstancedMesh(geo, litMaterial(`ship-${type}`), Math.max(1, Math.ceil(n)));
      mesh.frustumCulled = false;
      mesh.castShadow = !lite;
      mesh.receiveShadow = !lite;
      mesh.count = 0;
      ctx.root.add(mesh);
      this.meshes.set(type, mesh);
      this.funnels.set(type, funnels);
      this.lengths.set(type, length);
    }
    this.ships = this.ships.filter((s) => this.meshes.has(s.type));
  }

  /** Where a squadron lies at anchor (for the camera). */
  anchorage(moment?: string): Vector3 | null {
    const b = this.squads.find((q) => !moment || q.def.moment === moment);
    if (!b) return null;
    const p = b.path.at(b.path.length - 20, this.s);
    return new Vector3(p.x, 0, p.z);
  }

  /** The card moments this part acts out (CityConfig.transport.squadrons). */
  handles(id: string): boolean {
    return this.squads.some((q) => q.def.moment === id);
  }

  setYear(y: number): void {
    this.year = y;
  }

  moment(id: string): boolean {
    const b = this.squads.find((q) => q.def.moment === id);
    if (!b) return false;
    b.t0 = this.time;
    return true;
  }

  /** A ship's pose at time t on its run: out, turn about, back, turn about. */
  private place(sh: Ship, t: number): Pose {
    const P = this.pose;
    const path = sh.route.path;
    const L = path.length;
    const run = L / sh.speed;
    const T = 2 * run + 2 * sh.dwell;
    const tau = (((sh.phase + t) % T) + T) % T;
    // Ships pass to port of each other (keep right) where the city drives on the right, to starboard where it keeps left.
    const off = this.right ? -sh.off : sh.off;
    const s = this.s;
    if (tau < run || (tau >= run + sh.dwell && tau < 2 * run + sh.dwell)) {
      const fwd = tau < run;
      const q = fwd ? tau * sh.speed : L - (tau - run - sh.dwell) * sh.speed;
      path.at(q, s);
      const dx = fwd ? s.dx : -s.dx;
      const dz = fwd ? s.dz : -s.dz;
      P.x = s.x + dz * off;
      P.z = s.z - dx * off;
      P.dx = dx;
      P.dz = dz;
      return P;
    }
    // Turning about at an end.
    const atEnd = tau < run + sh.dwell;
    const u = atEnd ? (tau - run) / sh.dwell : (tau - 2 * run - sh.dwell) / sh.dwell;
    path.at(atEnd ? L : 0, s);
    const gx = atEnd ? s.dx : -s.dx;
    const gz = atEnd ? s.dz : -s.dz;
    const e = 0.5 - 0.5 * Math.cos(Math.PI * u);
    const c = Math.cos(Math.PI * e);
    const sn = Math.sin(Math.PI * e);
    // left(g) = (gz, -gx), right(g) = (-gz, gx)
    P.dx = c * gx + sn * -gz;
    P.dz = c * gz + sn * gx;
    P.x = s.x + gz * off * c + gx * off * 0.6 * sn;
    P.z = s.z - gx * off * c + gz * off * 0.6 * sn;
    return P;
  }

  update(t: number, dt: number): void {
    this.time = t;
    const y = this.year;
    const { lights, smoke, ctx } = this.sh;
    const night = ctx.night();
    const counts = new Map<string, number>();
    for (const k of this.meshes.keys()) counts.set(k, 0);
    const put = (type: string, p: Pose, scale: number, wy = WATER_Y) => {
      const mesh = this.meshes.get(type);
      if (!mesh) return;
      const i = counts.get(type)!;
      if (i >= mesh.instanceMatrix.count) return;
      counts.set(type, i + 1);
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, p.x, wy, p.z, p.dx, p.dz, scale, scale, scale);
    };
    const puff = (sh: { smokeT: number }, type: string, p: Pose, scale: number, every: number, big: number, grey: number) => {
      sh.smokeT -= dt;
      if (sh.smokeT > 0) return;
      sh.smokeT = every * (this.sh.lite ? 2 : 1);
      for (const f of this.funnels.get(type) ?? []) smoke.emit(p.x + p.dx * f[0] * scale, WATER_Y + f[1] * scale, p.z + p.dz * f[0] * scale, 0.4 * big, 2.8 * big, 9, grey, 0.4, 0.45);
    };

    for (const sh of this.ships) {
      if (y < sh.from || y >= sh.to) continue;
      const p = this.place(sh, t);
      // Shrink in at the very start of a ship's era rather than pop.
      const k = clamp((y - sh.from) * 4, 0.05, 1);
      // A river on hills runs at its ground's height.
      put(sh.type, p, k, this.hills && sh.route.y !== WATER_Y ? sh.route.y + groundAt(p.x, p.z) : sh.route.y);
      if (this.funnels.get(sh.type)?.length) puff(sh, sh.type, p, k, sh.type === 'steamer' ? 0.35 : 0.6, sh.type === 'steamer' ? 1 : 0.8, sh.type === 'steamer' ? 0.35 : 0.55);
      if (night > 0.05) {
        const len = this.lengths.get(sh.type) ?? 5;
        if (sh.type === 'kaisen' || sh.type === 'wasen') lights.add(p.x - p.dx * len * 0.45, WATER_Y + 0.4, p.z - p.dz * len * 0.45, 1, 0.7, 0.35, 0.5);
        else if (sh.type === 'yakata') lights.add(p.x, WATER_Y + 0.25, p.z, 1, 0.45, 0.25, 2.2);
        else {
          lights.add(p.x + p.dx * len * 0.35, WATER_Y + len * 0.12, p.z + p.dz * len * 0.35, 1, 1, 0.95, 0.9);
          lights.add(p.x - p.dx * len * 0.3, WATER_Y + len * 0.1, p.z - p.dz * len * 0.3, 1, 0.85, 0.6, Math.min(1.4, len * 0.12));
        }
      }
    }

    // Squadrons: at anchor in their years; on the moment, in from offshore.
    for (const b of this.squads) {
      const def = b.def;
      if (b.t0 !== null && (y < def.from - 3 || y > def.to + 1.4)) b.t0 = null;
      if (!(b.t0 !== null || (y >= def.from && y < def.to))) continue;
      const L = b.path.length;
      let lead = L - 2;
      if (b.t0 !== null) {
        const u = clamp((t - b.t0) / 60, 0, 1);
        const D = Math.min(L - 60, 520);
        lead = L - 2 - D * (1 - u) ** 2;
        if (t - b.t0 > 240) b.t0 = null;
      }
      // Seen from the city they are far off: keep them legible, a little larger with distance.
      const cam = ctx.camera.position;
      let q = lead;
      def.ships.forEach((s, i) => {
        q -= s.gap;
        const p = b.path.at(Math.max(0, q), this.s);
        const pose: Pose = { x: p.x, z: p.z, dx: p.dx, dz: p.dz };
        const dist = Math.hypot(cam.x - p.x, cam.y, cam.z - p.z);
        const k = clamp(dist / 900, 1, 2.2);
        put(s.type, pose, k);
        if (this.funnels.get(s.type)?.length) {
          const moving = b.t0 !== null && t - b.t0 < 60;
          const o = { smokeT: b.smoke[i] };
          puff(o, s.type, pose, k, moving ? 0.22 : 0.5, moving ? 1.5 : 1.0, 0.25);
          b.smoke[i] = o.smokeT;
        }
        if (night > 0.05) lights.add(p.x - p.dx * 3.5 * k, WATER_Y + 0.8 * k, p.z - p.dz * 3.5 * k, 1, 0.75, 0.4, 0.7 * k);
      });
    }

    for (const [type, mesh] of this.meshes) {
      mesh.count = counts.get(type) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

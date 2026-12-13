import { InstancedMesh, Vector3 } from 'three';

import { shipGeometry, type ShipType } from './transport-models';
import { litMaterial } from './transport-mat';
import { Path, sample, type XZ } from './transport-path';
import { BAY_ROUTES, BLACK_SHIPS_ROUTE, NIHONBASHI_RIVER, OLD_BAY_ROUTES, SUMIDA, type LandData, type LL } from './transport-data';
import { clamp, rng, WATER_Y, yawMatrix, type Shared } from './transport-common';
import type { LandMask } from './transport-fx';

/**
 * The bay and the rivers: Edo's cargo ships (higaki-kaisen) under their one
 * great sail, small boats and lantern-hung yakatabune on the Sumida, Meiji
 * steamers, then cargo ships, container ships, ferries and the river's
 * water buses. Ships keep to water (routes are clipped where the land
 * begins), sail bow first, and turn about at the ends of their runs.
 * And in 1853 Perry's black ships - two paddle frigates under smoke, two
 * sloops - come up the bay.
 */

interface Route {
  path: Path;
  /** Water level: the sea, or a river (drawn a little higher by the land layer). */
  y: number;
}

interface Ship {
  type: ShipType;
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

const BLACK: { type: ShipType; gap: number }[] = [
  { type: 'frigate', gap: 0 }, // Susquehanna (flagship), towing
  { type: 'sloop', gap: 11 }, // Saratoga
  { type: 'frigate', gap: 13 }, // Mississippi, towing
  { type: 'sloop', gap: 11 }, // Plymouth
];

export class Water {
  private ships: Ship[] = [];
  private meshes = new Map<ShipType, InstancedMesh>();
  private funnels = new Map<ShipType, [number, number, number][]>();
  private year = 2024;
  private black: { path: Path; t0: number | null; smoke: number[] } | null = null;
  private time = 0;
  private readonly s = sample();
  private readonly pose: Pose = { x: 0, z: 0, dx: 1, dz: 0 };

  constructor(private readonly sh: Shared) {}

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
    const bay = BAY_ROUTES.map((r) => this.route(r, this.sh.land)).filter((r): r is Route => !!r);
    const old = OLD_BAY_ROUTES.map((r) => this.route(r, this.sh.oldLand ?? this.sh.land)).filter((r): r is Route => !!r);
    const river = (re: RegExp, fb: LL[]): Route | null => {
      const cands = (land?.rivers ?? []).filter((r) => re.test(r.name ?? '') && r.line.length > 1);
      cands.sort((a, b) => b.line.length - a.line.length);
      const ll = cands[0]?.line ?? fb;
      return this.route(ll, null, 20, RIVER_Y);
    };
    const sumida = river(/sumida|隅田/i, SUMIDA);
    const nihonbashi = river(/nihonbashi|日本橋/i, NIHONBASHI_RIVER);
    const r = rng(1853);
    const add = (type: ShipType, routes: (Route | null)[], n: number, from: number, to: number, speed: number, off: number, dwell = 25) => {
      const rs = routes.filter((x): x is Route => !!x);
      if (!rs.length) return;
      const count = Math.max(1, Math.round(n * (lite ? 0.5 : 1)));
      for (let i = 0; i < count; i++) {
        const route = rs[i % rs.length];
        const T = (2 * route.path.length) / speed + 2 * dwell;
        this.ships.push({ type, route, from, to, speed: speed * (0.85 + r() * 0.3), dwell, phase: r() * T, off: off * (i % 2 ? 1 : 0.6), smokeT: 0 });
      }
    };
    add('kaisen', old, 6, 1600, 1895, 0.7, 6);
    add('wasen', [sumida], 6, 1590, 1935, 0.35, 3, 12);
    add('wasen', [nihonbashi], 3, 1600, 1930, 0.3, 0.8, 10);
    add('wasen', old, 4, 1590, 1930, 0.4, 3, 15);
    add('yakata', [sumida], 3, 1680, 1925, 0.3, 3.5, 20);
    add('yakata', [sumida], 2, 1960, 1e4, 0.35, 3.5, 20);
    add('yakata', bay.slice(0, 2), 2, 1975, 1e4, 0.4, 8, 20);
    add('steamer', old, 4, 1868, 1940, 1.0, 10);
    add('steamer', bay, 2, 1910, 1960, 1.0, 10);
    add('cargo', bay, 4, 1946, 1995, 1.1, 14);
    add('container', bay, 5, 1967, 1e4, 1.3, 22, 40);
    add('ferry', bay, 2, 1971, 1e4, 1.5, 18, 40);
    add('waterbus', [sumida], 3, 1950, 1e4, 0.8, 3.5, 15);

    for (const type of new Set(this.ships.map((s) => s.type)).add('frigate').add('sloop')) {
      const { geo, funnels } = shipGeometry(type);
      const n = this.ships.filter((s) => s.type === type).length + (type === 'frigate' || type === 'sloop' ? 2 : 0);
      const mesh = new InstancedMesh(geo, litMaterial(`ship-${type}`), Math.max(1, n));
      mesh.frustumCulled = false;
      mesh.castShadow = !lite;
      mesh.receiveShadow = !lite;
      mesh.count = 0;
      ctx.root.add(mesh);
      this.meshes.set(type, mesh);
      this.funnels.set(type, funnels);
    }
    const bp = this.route(BLACK_SHIPS_ROUTE, this.sh.oldLand ?? this.sh.land, 80);
    if (bp) this.black = { path: bp.path, t0: null, smoke: [0, 0, 0, 0] };
  }

  /** Where the black ships lie at anchor (for the camera). */
  anchorage(): Vector3 | null {
    if (!this.black) return null;
    const p = this.black.path.at(this.black.path.length - 20, this.s);
    return new Vector3(p.x, 0, p.z);
  }

  setYear(y: number): void {
    this.year = y;
  }

  moment(id: string): boolean {
    if (id !== 'black-ships' || !this.black) return false;
    this.black.t0 = this.time;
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
    const off = sh.off;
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
    const counts = new Map<ShipType, number>();
    for (const k of this.meshes.keys()) counts.set(k, 0);
    const put = (type: ShipType, p: Pose, scale: number, wy = WATER_Y) => {
      const mesh = this.meshes.get(type)!;
      const i = counts.get(type)!;
      if (i >= mesh.instanceMatrix.count) return;
      counts.set(type, i + 1);
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, p.x, wy, p.z, p.dx, p.dz, scale, scale, scale);
    };
    const puff = (sh: { smokeT: number }, type: ShipType, p: Pose, scale: number, every: number, big: number, grey: number) => {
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
      put(sh.type, p, k, sh.route.y);
      if (this.funnels.get(sh.type)?.length) puff(sh, sh.type, p, k, sh.type === 'steamer' ? 0.35 : 0.6, sh.type === 'steamer' ? 1 : 0.8, sh.type === 'steamer' ? 0.35 : 0.55);
      if (night > 0.05) {
        const len = ({ kaisen: 3, wasen: 0.9, yakata: 1.6, steamer: 6, frigate: 7.8, sloop: 4.7, cargo: 12, container: 25, ferry: 17, waterbus: 3 } as const)[sh.type];
        if (sh.type === 'kaisen' || sh.type === 'wasen') lights.add(p.x - p.dx * len * 0.45, WATER_Y + 0.4, p.z - p.dz * len * 0.45, 1, 0.7, 0.35, 0.5);
        else if (sh.type === 'yakata') lights.add(p.x, WATER_Y + 0.25, p.z, 1, 0.45, 0.25, 2.2);
        else {
          lights.add(p.x + p.dx * len * 0.35, WATER_Y + len * 0.12, p.z + p.dz * len * 0.35, 1, 1, 0.95, 0.9);
          lights.add(p.x - p.dx * len * 0.3, WATER_Y + len * 0.1, p.z - p.dz * len * 0.3, 1, 0.85, 0.6, Math.min(1.4, len * 0.12));
        }
      }
    }

    // Perry's squadron: at anchor through 1853-54; on the moment, in from the south.
    const b = this.black;
    if (b && b.t0 !== null && (y < 1850 || y > 1856)) b.t0 = null;
    if (b && (b.t0 !== null || (y >= 1853 && y < 1854.6))) {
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
      BLACK.forEach((s, i) => {
        q -= s.gap;
        const p = b.path.at(Math.max(0, q), this.s);
        const pose: Pose = { x: p.x, z: p.z, dx: p.dx, dz: p.dz };
        const dist = Math.hypot(cam.x - p.x, cam.y, cam.z - p.z);
        const k = clamp(dist / 900, 1, 2.2);
        put(s.type, pose, k);
        if (s.type === 'frigate') {
          const moving = b.t0 !== null && t - b.t0 < 60;
          const o = { smokeT: b.smoke[i] };
          puff(o, 'frigate', pose, k, moving ? 0.22 : 0.5, moving ? 1.5 : 1.0, 0.25);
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

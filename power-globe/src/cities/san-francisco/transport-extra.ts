import { Color, InstancedMesh, type BufferGeometry } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import { railClass, type LandData, type LL, type RailLine } from '../../city/layers/transport-data';
import { assignDirections, joinPieces, makeTrack, openRanges, type Piece, type Track } from '../../city/layers/transport-chain';
import { clamp, forwardMatrix, rng, WATER_Y, yawMatrix } from '../../city/layers/transport-common';
import { LandMask, Smoke } from '../../city/layers/transport-fx';
import { Lights, litMaterial } from '../../city/layers/transport-mat';
import { Path, Path3, sample, type XZ } from '../../city/layers/transport-path';
import { sfShip } from './transport-ships';
import { vehicleGeometry, type CarType } from './transport-vehicles';
import { ANCHORAGE, CLIPPER_BASES, FERRIES, type FerryRoute } from './transport-data';
import { transportConfig } from './transport';

/**
 * San Francisco's own vehicles, beside the engine's transport layer:
 *
 * - The cable cars on rail.json's cable lines, while each stretch is open:
 *   Hallidie's grip car and its trailer on Clay Street (2 August 1873) and
 *   the other companies' first lines, their combination cars from the 1890s,
 *   the Powell Street cars (1888) and the California Street cars (1878) -
 *   pitched with the hills they climb, keeping right, at the cable's steady
 *   9.5 mph. None run while the system was rebuilt (September 1982 - June
 *   1984); all stop when an earthquake strikes (the 'quake-1906' and
 *   'loma-prieta-1989' moments, watched but not claimed).
 * - The bay's ferries between their slips (transport-data.ts FERRIES): the
 *   side-wheelers of the 1850s-80s, the great double-ended white ferries to
 *   the Oakland and Alameda moles, the Key System's, the auto ferries,
 *   Sausalito, Tiburon, Golden Gate Transit's boats to Larkspur, the Alcatraz
 *   launch and excursion boats, the catamarans of today; the double-enders
 *   reverse without turning about, and steam until 1958.
 * - The Gold Rush anchorage: the hundreds of ships abandoned in Yerba Buena
 *   Cove in 1849-50 as their crews left for the diggings - a forest of bare
 *   masts (the 'gold-rush-1849' card), sinking into the landfill as the cove
 *   is filled over them (reclaim.json), the rest broken up by the mid-1850s.
 * - The Pan Am Clippers' flying boats taking off for Honolulu and Manila,
 *   from Alameda (November 1935) and Treasure Island (1939-1944).
 *
 * It claims no card moment (moment() returns false); put it after the
 * engine's transport() (it uses that layer's night and scale uniforms) and
 * before the moments layer, which acts out the quakes.
 */

/** The cable's speed: 9.5 mph. */
const CABLE_SPEED = 0.425;
/** Track per car (one way), metres / 10. */
const CAR_SPACING = 38;
/** The system closed for rebuilding: 21 September 1982 - 21 June 1984. */
const REBUILD: [number, number] = [1982.72, 1984.47];
/** Combination cars replace the grip-and-trailer trains. */
const COMBO_FROM = 1890;
/** Moments that stop the cable cars: [id, seconds]. */
const HALTS: Record<string, number> = { 'quake-1906': 45, 'loma-prieta-1989': 45 };

/** The cable companies' colours (instance tints; the Powell and California cars carry their own). */
const LINE_TINT: [RegExp, string][] = [
  [/Clay Street/i, '#c8a050'],
  [/Sutter/i, '#4a6a4a'],
  [/Geary/i, '#8a5a2a'],
  [/Market Street/i, '#c49a3a'],
  [/Union Street/i, '#7a3a2a'],
  [/Castro/i, '#3a4a6a'],
  [/Washington|Jackson|O'Farrell|Hyde/i, '#7a2a22'],
];

interface CableRun {
  path: Path;
  top: Float32Array;
  dir: 1 | -1;
  /** Sideways offset (single-track lines: both ways, side by side). */
  off: number;
  loop: boolean;
  cars: number[];
}

interface CableTrack {
  name: string;
  t: Track;
  years: number[];
  runs: Map<number, CableRun[]>;
  live: CableRun[];
  tint: Color;
}

interface Ferry {
  def: FerryRoute;
  path: Path;
  phase: number;
  smokeT: number;
}

interface Hulk {
  x: number;
  z: number;
  dx: number;
  dz: number;
  from: number;
  /** Buried in the fill / broken up. */
  to: number;
  scale: number;
}

const DOUBLE = new Set(['sidewheel', 'bayFerry', 'keyFerry', 'autoFerry']);
const STEAM_UNTIL: Record<string, number> = { sidewheel: 1e4, bayFerry: 1e4, keyFerry: 1e4, autoFerry: 1e4, launch: 0 };
const FERRY_TYPES = ['sidewheel', 'bayFerry', 'keyFerry', 'autoFerry', 'ggFerry', 'catamaran', 'smallFerry', 'launch'];

export function transportExtra(): CityLayer {
  let ctx: CityContext;
  let lite = false;
  let year = 2024;
  let ready = false;
  const s1 = sample();
  const s2 = sample();
  const col = new Color();
  const lights = new Lights(5000);
  const smoke = new Smoke(240);
  const pos = [0, 0, 0];
  const fwd = [1, 0, 0];

  // Cable cars.
  const cable: CableTrack[] = [];
  const carMesh = new Map<CarType, InstancedMesh>();
  const carLen = new Map<CarType, number>();
  let clock = 0;
  let haltUntil = -1;
  let now = 0;

  // Ferries.
  const ferries: Ferry[] = [];
  const ferryMesh = new Map<string, InstancedMesh>();
  const ferryInfo = new Map<string, { length: number; funnels: [number, number, number][] }>();

  // The Gold Rush anchorage.
  const hulks: Hulk[] = [];
  let hulkMesh: InstancedMesh | null = null;
  let hulkYear = NaN;

  // The Clippers.
  let clipper: InstancedMesh | null = null;
  const flights: { from: number; to: number; path: Path3; moor: [number, number, number, number] }[] = [];

  const instanced = (geo: BufferGeometry, key: string, n: number, shadows = true) => {
    const m = new InstancedMesh(geo, litMaterial(`sf-${key}`), Math.max(1, n));
    m.name = `sf-${key}`;
    m.frustumCulled = false;
    m.castShadow = shadows && !lite;
    m.receiveShadow = !lite;
    m.count = 0;
    m.setColorAt(0, col.set('#ffffff'));
    ctx.root.add(m);
    return m;
  };
  const xz = (ll: LL[]) => ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ);

  // ---------------------------------------------------------------- build

  function initCable(rail: RailLine[]): void {
    const cfg = ctx.city.transport ?? transportConfig;
    const groups = new Map<string, Piece[]>();
    for (const d of rail) {
      if (!d.line || d.line.length < 2 || (d as { tunnel?: boolean }).tunnel) continue;
      if (railClass(d.kind, cfg) !== 'cablecar') continue;
      const key = d.name ?? '';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push({ pts: xz(d.line), opened: d.opened ?? 1950, closed: d.closed ?? 1e4, elevated: false });
    }
    let total = 0;
    for (const [name, pieces] of groups) {
      const tracks = joinPieces(pieces).map((ch) => makeTrack(ch, 0.035, 0.9));
      assignDirections(tracks);
      const tint = new Color(LINE_TINT.find(([re]) => re.test(name))?.[1] ?? '#ffffff');
      for (const t of tracks) {
        const L = t.cum[t.cum.length - 1];
        if (L < 3) continue;
        const years = [...new Set(t.opened)];
        for (const c of t.closed) if (c < 1e4) years.push(c);
        years.sort((a, b) => a - b);
        cable.push({ name, t, years, runs: new Map(), live: [], tint });
        total += (Math.ceil(L / (CAR_SPACING * (lite ? 2 : 1))) + 2) * (t.dir === 0 ? 2 : 1);
      }
    }
    for (const type of ['powell', 'california', 'combo', 'grip', 'trailer'] as CarType[]) {
      const { geo, length } = vehicleGeometry(type);
      carMesh.set(type, instanced(geo, `cable-${type}`, total + 4));
      carLen.set(type, length);
    }
  }

  /** A cable track's open stretches in a year, with its cars (built once per opening year). */
  function runsFor(ct: CableTrack, y: number): CableRun[] {
    let key = -1e4;
    for (const v of ct.years) if (v <= y) key = v;
    if (key === -1e4) return [];
    const cached = ct.runs.get(key);
    if (cached) return cached;
    const { t } = ct;
    const out: CableRun[] = [];
    const r = rng(Math.floor(t.pts[0][0] * 37 + t.pts[0][1] * 13 + key));
    for (const [a, b] of openRanges(t, key + 0.001, 25)) {
      const loop = a === 0 && b === t.pts.length - 1 && t.loop;
      const path = new Path(t.pts.slice(a, b + 1), loop, 1.2);
      const L = path.length;
      const top = new Float32Array(Math.ceil(L) + 2);
      const c0 = t.cum[a];
      const span = t.cum[b] - c0 || 1;
      let m = a;
      for (let q = 0; q < top.length; q++) {
        const s = c0 + (q / (L || 1)) * span;
        while (m < b - 1 && t.cum[m + 1] < s) m++;
        const u = clamp((s - t.cum[m]) / (t.cum[m + 1] - t.cum[m] || 1), 0, 1);
        top[q] = t.top[m] + (t.top[m + 1] - t.top[m]) * u;
      }
      const n = Math.max(1, Math.round(L / (CAR_SPACING * (lite ? 2 : 1))));
      const R = loop ? L : L + 20;
      const cars = () => Array.from({ length: n }, (_, i) => (i / n) * R + r() * 6);
      // Right-hand running: against the engine's left-hand direction. A single track carries both ways side by side.
      if (t.dir === 0) {
        out.push({ path, top, dir: 1, off: -0.13, loop, cars: cars() });
        out.push({ path, top, dir: -1, off: -0.13, loop, cars: cars() });
      } else out.push({ path, top, dir: t.dir === 1 ? -1 : 1, off: 0, loop, cars: cars() });
    }
    ct.runs.set(key, out);
    return out;
  }

  function initFerries(): void {
    const r = rng(1898);
    const per = new Map<string, number>();
    for (const def of FERRIES) {
      const path = new Path(xz(def.route), false, 3);
      const n = Math.max(1, Math.round(def.n * (lite ? 0.5 : 1)));
      const T = 2 * (path.length / def.speed) + 2 * def.dwell;
      for (let i = 0; i < n; i++) ferries.push({ def, path, phase: (i / n) * T + r() * 10, smokeT: r() });
      for (const [, , type] of def.eras) per.set(type, (per.get(type) ?? 0) + n);
    }
    for (const type of FERRY_TYPES) {
      const n = per.get(type) ?? 0;
      if (!n) continue;
      const { geo, length, funnels } = sfShip(type);
      ferryMesh.set(type, instanced(geo, `ferry-${type}`, n));
      ferryInfo.set(type, { length, funnels });
    }
  }

  function initAnchorage(land: LandData | null, reclaim: { year: number; ring: LL[] }[]): void {
    if (!land?.land?.length) return;
    // The shore of 1849: today's land, less everything filled from 1850 on.
    const fills = reclaim.filter((f) => f.year >= 1850);
    const mask = new LandMask(land, fills.map((f) => f.ring));
    const inside = (p: LL, ring: LL[]) => {
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const r = rng(1849);
    const [w, s, e, n] = ANCHORAGE.box;
    const cands: { p: LL; d: number; fill: number | null }[] = [];
    const cove: LL = [-122.398, 37.7935];
    for (let lat = s; lat <= n; lat += ANCHORAGE.step) {
      for (let lon = w; lon <= e; lon += ANCHORAGE.step * 1.25) {
        const p: LL = [lon + (r() - 0.5) * ANCHORAGE.step, lat + (r() - 0.5) * ANCHORAGE.step * 0.8];
        if (!mask.clear(p[0], p[1], 1)) continue;
        const f = fills.find((q) => inside(p, q.ring));
        const d = Math.hypot((p[0] - cove[0]) * 0.79, p[1] - cove[1]);
        cands.push({ p, d: d * (0.7 + r() * 0.6), fill: f ? f.year : null });
      }
    }
    // The nearest the old waterfront first: the cove was packed, the outer anchorage thinner.
    cands.sort((a, b) => a.d - b.d);
    const max = lite ? 36 : 110;
    for (const c of cands.slice(0, max)) {
      const [x, z] = ctx.toXZ(c.p[0], c.p[1]);
      // Swung to the flood tide: heads roughly west-south-west, each a little different.
      const a = Math.PI * (1.08 + (r() - 0.5) * 0.35);
      // In through the winter of 1848-49 (the card's year is 1849): crews off to the diggings, the ships left to swing at anchor.
      const from = 1848.5 + r() * 0.6;
      // Buried where the cove was filled over them (the land spreads over the six years before the fill's date, 1849-55), else broken up or sailed by the mid-1850s.
      const to = c.fill !== null && c.fill < 1860 ? c.fill - 0.6 - r() * 3.4 : 1850.5 + r() * 6;
      hulks.push({ x, z, dx: Math.cos(a), dz: -Math.sin(a), from, to, scale: r() < 0.3 ? 0.65 + r() * 0.2 : 0.9 + r() * 0.2 });
    }
    if (hulks.length) hulkMesh = instanced(sfShip('hulk').geo, 'hulk', hulks.length);
  }

  function initClippers(): void {
    for (const b of CLIPPER_BASES) {
      const [ax, az] = ctx.toXZ(b.run[0][0], b.run[0][1]);
      const [lx, lz] = ctx.toXZ(b.run[1][0], b.run[1][1]);
      const pts: [number, number, number, number][] = [
        [ax, WATER_Y + 0.02, az, 0.4],
        [ax + (lx - ax) * 0.3, WATER_Y + 0.02, az + (lz - az) * 0.3, 2.2],
        [lx, WATER_Y + 0.05, lz, 4.2],
      ];
      for (const [lon, lat, h] of b.out) {
        const [x, z] = ctx.toXZ(lon, lat);
        pts.push([x, h / 10, z, 5 + h / 200]);
      }
      const dl = Math.hypot(lx - ax, lz - az) || 1;
      flights.push({ from: b.from, to: b.to, path: new Path3(pts, 3), moor: [ax, az, (lx - ax) / dl, (lz - az) / dl] });
    }
    clipper = instanced(vehicleGeometry('clipper').geo, 'clipper', 1);
  }

  // ---------------------------------------------------------------- per frame

  function carType(name: string, y: number): CarType | 'train' {
    if (/Powell/i.test(name)) return 'powell';
    if (/California/i.test(name)) return 'california';
    return y < COMBO_FROM ? 'train' : 'combo';
  }

  function updateCable(night: number): void {
    const counts = new Map<CarType, number>();
    for (const k of carMesh.keys()) counts.set(k, 0);
    const closed = year >= REBUILD[0] && year < REBUILD[1];
    const put = (type: CarType, r: CableRun, s: number, tint: Color) => {
      const mesh = carMesh.get(type)!;
      const i = counts.get(type)!;
      if (i >= mesh.instanceMatrix.count) return;
      const len = carLen.get(type)!;
      const P = r.path;
      const L = P.length;
      const sf = clamp(s + r.dir * len * 0.35, 0, L);
      const sb = clamp(s - r.dir * len * 0.35, 0, L);
      const f = P.at(sf, s1);
      const fx = f.x;
      const fz = f.z;
      const b = P.at(sb, s2);
      const yf = r.top[Math.round(clamp(sf, 0, r.top.length - 1))];
      const yb = r.top[Math.round(clamp(sb, 0, r.top.length - 1))];
      let dx = fx - b.x;
      let dz = fz - b.z;
      let dy = yf - yb;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      const h = Math.hypot(dx, dz) || 1;
      // Right of the heading is (-dz, dx).
      const x = (fx + b.x) / 2 - (dz / h) * r.off * r.dir;
      const z = (fz + b.z) / 2 + (dx / h) * r.off * r.dir;
      pos[0] = x;
      pos[1] = (yf + yb) / 2;
      pos[2] = z;
      fwd[0] = dx;
      fwd[1] = dy;
      fwd[2] = dz;
      forwardMatrix(mesh.instanceMatrix.array as Float32Array, i, pos, fwd, 1);
      mesh.setColorAt(i, tint);
      counts.set(type, i + 1);
      if (night > 0.05) {
        lights.add(x, pos[1] + 0.2, z, 1, 0.84, 0.58, 0.5);
        lights.add(x + dx * len * 0.5, pos[1] + 0.25, z + dz * len * 0.5, 1, 0.96, 0.85, 0.35);
      }
    };
    if (!closed) {
      const white = col.set('#ffffff').clone();
      for (const ct of cable) {
        if (!ct.live.length) continue;
        const kind = carType(ct.name, year);
        const tint = kind === 'powell' || kind === 'california' ? white : ct.tint;
        for (const r of ct.live) {
          const L = r.path.length;
          const R = r.loop ? L : L + 20;
          for (const phase of r.cars) {
            const q = (((phase + CABLE_SPEED * clock) % R) + R) % R;
            const head = r.loop ? q : q - 10;
            let s = r.dir > 0 ? head : L - head;
            if (r.loop) s = ((s % L) + L) % L;
            else if (s < 0.5 || s > L - 0.5) continue;
            if (kind === 'train') {
              put('grip', r, s, tint);
              const gap = (carLen.get('grip')! + carLen.get('trailer')!) / 2 + 0.05;
              const st = s - r.dir * gap;
              if (r.loop || (st > 0.5 && st < L - 0.5)) put('trailer', r, r.loop ? ((st % L) + L) % L : st, tint);
            } else put(kind, r, s, tint);
          }
        }
      }
    }
    for (const [type, mesh] of carMesh) {
      mesh.count = counts.get(type) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateFerries(t: number, dt: number, night: number): void {
    const counts = new Map<string, number>();
    for (const f of ferries) {
      const era = f.def.eras.find(([a, b]) => year >= a && year < b);
      if (!era) continue;
      const type = era[2];
      const mesh = ferryMesh.get(type);
      const info = ferryInfo.get(type);
      if (!mesh || !info) continue;
      const i = counts.get(type) ?? 0;
      if (i >= mesh.instanceMatrix.count) continue;
      const { path } = f;
      const Lp = path.length;
      const { speed, dwell } = f.def;
      const run = Lp / speed;
      const T = 2 * run + 2 * dwell;
      const tau = (((f.phase + t) % T) + T) % T;
      let q: number;
      let out: boolean;
      let turn = 0;
      if (tau < run) {
        // Ease out of and into the slips.
        const u = tau / run;
        q = Lp * (u < 0.08 ? (u * u) / 0.16 : u > 0.92 ? 1 - ((1 - u) * (1 - u)) / 0.16 : u);
        out = true;
      } else if (tau < run + dwell) {
        q = Lp;
        out = true;
        turn = (tau - run) / dwell;
      } else if (tau < 2 * run + dwell) {
        const u = (tau - run - dwell) / run;
        q = Lp * (1 - (u < 0.08 ? (u * u) / 0.16 : u > 0.92 ? 1 - ((1 - u) * (1 - u)) / 0.16 : u));
        out = false;
      } else {
        q = 0;
        out = false;
        turn = (tau - 2 * run - dwell) / dwell;
      }
      path.at(clamp(q, 0.3, Lp - 0.3), s1);
      let dx = s1.dx;
      let dz = s1.dz;
      if (!DOUBLE.has(type)) {
        if (!out) {
          dx = -dx;
          dz = -dz;
        }
        if (turn > 0) {
          const a = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * turn));
          const c = Math.cos(a);
          const sn = Math.sin(a);
          const ndx = dx * c - dz * sn;
          dz = dx * sn + dz * c;
          dx = ndx;
        }
      }
      // Keep right of the route's centre line, out and back (fading in by the route's opening).
      const off = (out ? 1 : -1) * 2.6;
      const px = s1.x - s1.dz * off;
      const pz = s1.z + s1.dx * off;
      const k = clamp((year - era[0]) * 4, 0.05, 1);
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, px, WATER_Y, pz, dx, dz, k, k, k);
      counts.set(type, i + 1);
      if (info.funnels.length && year < (STEAM_UNTIL[type] ?? 0)) {
        f.smokeT -= dt;
        if (f.smokeT <= 0) {
          f.smokeT = lite ? 0.8 : 0.4;
          for (const fp of info.funnels) smoke.emit(px + dx * fp[0] * k, WATER_Y + fp[1] * k, pz + dz * fp[0] * k, 0.15, 1.3, 7, 0.38, 0.3, 0.4);
        }
      }
      if (night > 0.05) {
        const len = info.length * k;
        lights.add(px, WATER_Y + Math.min(1, len * 0.12), pz, 1, 0.9, 0.7, Math.min(2.4, len * 0.32));
        lights.add(px + dx * len * 0.45, WATER_Y + 0.5, pz + dz * len * 0.45, 1, 1, 0.95, 0.6);
      }
    }
    for (const [type, mesh] of ferryMesh) {
      mesh.count = counts.get(type) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** The anchorage follows the year only (static ships): rebuilt when the year moves. */
  function updateHulks(): void {
    if (!hulkMesh || year === hulkYear) return;
    hulkYear = year;
    let n = 0;
    if (year > 1848.5 && year < 1857) {
      const arr = hulkMesh.instanceMatrix.array as Float32Array;
      for (const h of hulks) {
        if (year < h.from || year >= h.to) continue;
        const grow = clamp((year - h.from) / 0.12, 0.05, 1);
        // Settling into the mud and the fill in its last months.
        const sink = clamp((h.to - year) / 0.25, 0, 1);
        const sc = h.scale * grow;
        pos[0] = h.x;
        pos[1] = WATER_Y - (1 - sink) * 0.45 * h.scale;
        pos[2] = h.z;
        fwd[0] = h.dx;
        fwd[1] = (1 - sink) * 0.06;
        fwd[2] = h.dz;
        const l = Math.hypot(fwd[0], fwd[1], fwd[2]);
        fwd[0] /= l;
        fwd[1] /= l;
        fwd[2] /= l;
        forwardMatrix(arr, n++, pos, fwd, sc, (1 - sink) * 0.12);
      }
    }
    hulkMesh.count = n;
    hulkMesh.instanceMatrix.needsUpdate = true;
  }

  function updateClipper(t: number, night: number): void {
    if (!clipper) return;
    clipper.count = 0;
    const f = flights.find((q) => year >= q.from && year < q.to);
    if (!f) return;
    const k = clamp((year - f.from) * 4, 0.05, 1);
    // A departure every few minutes: moored, the run, the climb out through the Gate.
    const T = f.path.duration + 70;
    const tau = (t + 40) % T;
    const arr = clipper.instanceMatrix.array as Float32Array;
    if (tau < 70) {
      const [ax, az, dx, dz] = f.moor;
      yawMatrix(arr, 0, ax - dx * 3, WATER_Y + 0.02, az - dz * 3, dx, dz, k, k, k);
    } else {
      f.path.at(tau - 70, pos, fwd);
      forwardMatrix(arr, 0, pos, fwd, k);
      if (night > 0.05) {
        lights.add(pos[0], pos[1] + 0.3, pos[2], 1, 0.25, 0.2, 0.6);
        lights.add(pos[0] + fwd[0] * 1.4, pos[1], pos[2] + fwd[2] * 1.4, 1, 1, 0.95, 0.8);
      }
    }
    clipper.count = 1;
    clipper.instanceMatrix.needsUpdate = true;
  }

  return {
    id: 'transport-san-francisco',

    async init(c: CityContext) {
      ctx = c;
      lite = c.lite;
      const [rail, land, reclaim] = await Promise.all([
        c.data<RailLine[]>('rail.json'),
        c.data<LandData>('land.json'),
        c.data<{ year: number; ring: LL[] }[]>('reclaim.json'),
      ]);
      initCable(rail ?? []);
      initFerries();
      initAnchorage(land, reclaim ?? []);
      initClippers();
      c.root.add(smoke.mesh, lights.points);
      ready = true;
      this.setYear(year);
    },

    setYear(y: number) {
      year = y;
      if (!ready) return;
      for (const ct of cable) ct.live = runsFor(ct, y);
      updateHulks();
    },

    update(t: number, dt: number) {
      if (!ready) return;
      now = t;
      if (t >= haltUntil) clock += dt;
      const night = ctx.night();
      lights.points.visible = night > 0.02;
      lights.begin();
      updateCable(night);
      updateFerries(t, dt, night);
      updateClipper(t, night);
      lights.end();
      smoke.update(dt);
    },

    moment(id: string) {
      // The quakes stop the cable cars (the moments layer acts them out).
      const halt = HALTS[id];
      if (halt) haltUntil = now + halt;
      return false;
    },
  };
}

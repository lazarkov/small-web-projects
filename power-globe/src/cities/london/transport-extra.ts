import { Color, InstancedMesh, Mesh, type BufferGeometry } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import type { LL, RailLine, RoadLine } from '../../city/layers/transport-data';
import { groundAt } from '../../city/ground';
import { isLand } from '../../city/layers/land';
import { Kit } from '../../city/layers/transport-build';
import { joinPieces, type Piece } from '../../city/layers/transport-chain';
import { clamp, rng, WATER_Y, yawMatrix } from '../../city/layers/transport-common';
import { Smoke } from '../../city/layers/transport-fx';
import { Lights, litMaterial } from '../../city/layers/transport-mat';
import { shipGeometry } from '../../city/layers/transport-models';
import { Path, sample, type XZ } from '../../city/layers/transport-path';
import { londonShip } from './transport-ships';
import { vehicleGeometry, type VehicleType } from './transport-vehicles';
import {
  BELFAST, CABLE_BUILD, CABLE_CAR, CABLE_H, CABLE_OPEN, DOCK_CLOSED, DOCKS_FALLBACK, FERRIES, MARINAS, STAIRS, thawed, type FerryRoute,
} from './transport-data';

/**
 * London's own vehicles, beside the engine's transport layer:
 *  - the street traffic on roads.json's arterials (each from its opening
 *    year, only where the city is built up that year - extent.json - and not
 *    on the bridges, which the landmarks draw): carts from Londinium on,
 *    coaches and hackney carriages from the 17th century, the horse
 *    omnibuses (1829-1914), the open-top motor buses (1905-1930s), the
 *    covered double-deckers (the RT, the Routemaster; red from 1907), the
 *    buses of today, motor cars, black cabs and lorries - keeping left,
 *    with dimmed lamps in the blackout (1939-45);
 *  - the trolleybuses that replaced north London's trams (1936-62), on
 *    their lines (rail.json's tram streets closed in 1938);
 *  - the ferries across the river (transport-data.ts: Woolwich, Lambeth's
 *    horse ferry, Greenwich, Rotherhithe) and the watermen's wherries
 *    plying between the stairs (to 1880) - none while the river is frozen;
 *  - ships at the quays of the enclosed docks (reclaim.json's dock basins)
 *    from the year each was dug until it closed (1967-81): East Indiamen,
 *    brigs and clippers, then steamers, then freighters, the lighters
 *    alongside; yachts in the marinas after; HMS Belfast off the Tower (1971);
 *  - the cable car across the river (2012): its towers rising through
 *    2011-12, the cabins on their rope.
 * Lights at night. It acts out no card moment (moment() returns false); it
 * uses the transport layer's night and scale uniforms, so keep the engine's
 * transport() in the list too.
 */

// ------------------------------------------------------------------ street traffic

interface Way {
  path: Path;
  /** Per unit along: the year it opens. */
  from: Float32Array;
  /** Per unit along: which extent snapshots (bit i) contain it. */
  built: Uint16Array;
  /** Per unit along: over the water (a bridge): no vehicles drawn. */
  wet: Uint8Array;
  /** A trolleybus route (from rail.json's trams). */
  trolley: boolean;
}

interface Vehicle {
  way: Way;
  lane: number;
  s0: number;
  speed: number;
  share: number;
  pick: number;
  hue: number;
}

type Kind = Exclude<VehicleType, 'gondola'>;
const KINDS: Kind[] = ['wagon', 'coach', 'omnibus', 'btype', 'rt', 'modern', 'trolleybus', 'car', 'cab', 'truck'];
const SHADOWED = new Set<Kind>(['omnibus', 'btype', 'rt', 'modern', 'trolleybus', 'truck']);

const CAR_COLOURS: Record<string, string[]> = {
  early: ['#1a1a1a', '#2a2e2a', '#3a2622', '#22263a', '#4a3a2a', '#1a1a1a'],
  mid: ['#1a1a1a', '#1a1a1a', '#2a3a4a', '#5a2a22', '#3a4a3a', '#6a6a66'],
  // The Minis, Anglias and Cortinas: cream, pale blue, British racing green, red, grey.
  postwar: ['#e8e2d0', '#8ab0c8', '#2a4a32', '#c84a3a', '#8a9094', '#1a1a1a', '#d8ccb0', '#3a4a5a'],
  modern: ['#f0f0f0', '#c8cacc', '#1a1a1c', '#8a9096', '#7a1c1c', '#2a3e6a', '#5a5e62', '#e8e4dc'],
};
const OMNIBUS_COLOURS = ['#3d5a3f', '#6a2a22', '#c8a040', '#2a3a6a', '#5a3a24', '#8a2a22'];
const COACH_COLOURS = ['#1a1a1a', '#2a3a2e', '#3a1e1a', '#1e2638', '#2a2420'];
const WAGON_COLOURS = ['#a88a6a', '#8a6a4a', '#c8b898', '#6a5a4a'];
const BUS_RED = '#b8231c';

/** How busy the streets are (0-1), from the carts of Londinium to the traffic of today. */
function density(y: number): number {
  if (y < 50) return 0;
  if (y < 410) return 0.05;
  if (y < 880) return 0.015;
  if (y < 1500) return 0.03 + ((y - 880) / 620) * 0.06;
  if (y < 1700) return 0.09 + ((y - 1500) / 200) * 0.1;
  if (y < 1800) return 0.19 + ((y - 1700) / 100) * 0.08;
  if (y < 1900) return 0.27 + ((y - 1800) / 100) * 0.3;
  if (y < 1960) return 0.57 + ((y - 1900) / 60) * 0.4;
  return 0.97;
}
/** The blackout (September 1939 - April 1945): masked headlamps, thinner traffic at night. */
const BLACKOUT: [number, number] = [1939.67, 1945.3];
/** Trolleybuses on north London's old tram routes: the first conversions 1935-36, the last trolleybus 8 May 1962. */
const TROLLEY: [number, number] = [1936.0, 1962.35];

// ------------------------------------------------------------------ the docks

interface Berth {
  x: number;
  z: number;
  dx: number;
  dz: number;
  /** The dock's working years, and when its marina opened (yachts), if it became one. */
  from: number;
  to: number;
  marina: number;
  /** Ships of this length (units) fit. */
  room: number;
  seed: number;
}

/** What lies at a quay in a year (by the berth's seed). */
function berthType(y: number, room: number, seed: number): string {
  if (y < 1840) return seed < 0.35 && room >= 5 ? 'indiaman' : seed < 0.7 ? 'collier' : 'barge';
  if (y < 1880) return seed < 0.3 && room >= 7 ? 'clipper' : seed < 0.55 && room >= 6 ? 'steamer' : seed < 0.8 ? 'collier' : 'lighter';
  if (y < 1930) return seed < 0.6 && room >= 6 ? 'steamer' : seed < 0.85 ? 'lighter' : 'barge';
  return seed < 0.65 && room >= 12 ? 'cargo' : seed < 0.7 && room >= 6 ? 'steamer' : 'lighter';
}
const BERTH_TYPES = ['indiaman', 'collier', 'barge', 'clipper', 'steamer', 'lighter', 'cargo', 'yacht'];

// ------------------------------------------------------------------ the river

/** The river surface the land layer draws (river ribbons). */
const RIVER_Y = 0.04;
const DOUBLE = new Set(['paddleFerry', 'woolwichFerry', 'horseferry']);

interface Ferry {
  def: FerryRoute;
  path: Path;
  phase: number;
  smokeT: number;
  /** The years it runs (the frosts cut out). */
  open: [number, number][];
}

export function transportExtra(): CityLayer {
  let ctx: CityContext;
  let lite = false;
  let year = 2024;
  const s = sample();
  const col = new Color();
  const lights = new Lights(9000);
  const smoke = new Smoke(240);

  const instanced = (geo: BufferGeometry, key: string, n: number, shadows: boolean) => {
    const m = new InstancedMesh(geo, litMaterial(`london-${key}`), Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = shadows && !lite;
    m.receiveShadow = !lite;
    m.count = 0;
    m.visible = false;
    m.setColorAt(0, col.set('#ffffff'));
    ctx.root.add(m);
    return m;
  };
  const xz = (ll: LL[]) => ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ);
  const finish = (mesh: InstancedMesh, n: number) => {
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // Traffic.
  const ways: Way[] = [];
  const vehicles: Vehicle[] = [];
  const kindMesh = new Map<Kind, InstancedMesh>();
  const kindLen = new Map<Kind, number>();
  let snapYears: number[] = [];

  // River and docks.
  const ferries: Ferry[] = [];
  const crossings: { path: Path; phase: number; open: [number, number][] }[] = [];
  const shipMesh = new Map<string, InstancedMesh>();
  const shipLen = new Map<string, number>();
  const berths: Berth[] = [];
  let belfast: InstancedMesh | null = null;
  let belfastPose: { x: number; z: number; dx: number; dz: number } | null = null;

  // The cable car.
  let cableFrame: Mesh | null = null;
  let cabins: InstancedMesh | null = null;
  let rope: { x: number[]; z: number[]; h: number[]; cum: number[]; len: number } | null = null;

  // ---------------------------------------------------------------- init

  function initTraffic(roads: RoadLine[] | null, rail: RailLine[] | null, extent: { year: number; rings: LL[][] }[] | null): void {
    const snaps = (extent ?? []).slice().sort((a, b) => a.year - b.year).slice(0, 16);
    snapYears = snaps.map((e) => e.year);
    const rings = snaps.map((e) =>
      e.rings.filter((r) => r.length > 2).map((r) => {
        let w = 180, so = 90, ea = -180, n = -90;
        for (const [lon, lat] of r) {
          w = Math.min(w, lon);
          ea = Math.max(ea, lon);
          so = Math.min(so, lat);
          n = Math.max(n, lat);
        }
        return { r, box: [w, so, ea, n] };
      }),
    );
    const inside = (lon: number, lat: number, r: LL[]) => {
      let c = false;
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const [xi, yi] = r[i];
        const [xj, yj] = r[j];
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    };
    const builtMask = (x: number, z: number): number => {
      if (!snaps.length) return 0xffff;
      const [lon, lat] = ctx.toLonLat(x, z);
      let m = 0;
      rings.forEach((rs, i) => {
        for (const { r, box } of rs) if (lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3] && inside(lon, lat, r)) {
          m |= 1 << i;
          break;
        }
      });
      return m;
    };

    const addWay = (pieces: { pts: XZ[]; opened: number }[], trolley: boolean) => {
      const pts: XZ[] = [];
      const marks: { at: number; opened: number }[] = [];
      let acc = 0;
      for (const p of pieces) {
        for (let i = 0; i < p.pts.length; i++) {
          const q = p.pts[i];
          const last = pts[pts.length - 1];
          if (last) acc += Math.hypot(q[0] - last[0], q[1] - last[1]);
          if (i === 0) marks.push({ at: acc, opened: p.opened });
          if (!last || Math.hypot(q[0] - last[0], q[1] - last[1]) > 0.2) pts.push(q);
        }
      }
      if (pts.length < 2 || acc < 8) return;
      const path = new Path(pts, false, 2);
      const L = path.length;
      const n = Math.ceil(L) + 2;
      const from = new Float32Array(n);
      const built = new Uint16Array(n);
      const wet = new Uint8Array(n);
      let mi = 0;
      let mask = 0;
      for (let q = 0; q < n; q++) {
        const d = (q / (L || 1)) * acc;
        while (mi < marks.length - 1 && marks[mi + 1].at <= d) mi++;
        from[q] = marks[mi].opened;
        path.at(Math.min(q, L), s);
        if (q % 3 === 0) mask = builtMask(s.x, s.z);
        built[q] = mask;
        wet[q] = isLand(s.x, s.z, 1e4) ? 0 : 1;
      }
      // Widen the wet stretches a little (the bridge's ramps and abutments).
      for (let q = 0; q < n; q++) if (wet[q] === 1) for (let e = -2; e <= 2; e++) if (q + e >= 0 && q + e < n && !wet[q + e]) wet[q + e] = 2;
      ways.push({ path, from, built, wet, trolley });
    };

    // roads.json's arterials within reach of the centre (joined end to end).
    const [ox, oz] = ctx.toXZ(ctx.city.origin[0], ctx.city.origin[1]);
    const R = lite ? 700 : 1100;
    const pieces: Piece[] = [];
    for (const r of roads ?? []) {
      if (r.kind !== 'arterial' || !r.line || r.line.length < 2 || (r as { tunnel?: boolean }).tunnel || (r as { elevated?: boolean }).elevated) continue;
      const p = xz(r.line);
      if (!p.some(([x, z]) => Math.hypot(x - ox, z - oz) < R)) continue;
      pieces.push({ pts: p, opened: r.opened ?? -1e4, closed: 1e4, elevated: false });
    }
    for (const chain of joinPieces(pieces)) addWay(chain.map((c) => ({ pts: c.pts, opened: c.opened })), false);
    // The trolleybus routes: north London's tram streets (closed to trams in 1938).
    const trams: Piece[] = [];
    for (const l of rail ?? []) {
      if (l.kind !== 'tram' || l.closed !== 1938 || !l.line || l.line.length < 2) continue;
      const p = xz(l.line);
      if (!p.some(([x, z]) => Math.hypot(x - ox, z - oz) < R)) continue;
      trams.push({ pts: p, opened: TROLLEY[0], closed: 1e4, elevated: false });
    }
    for (const chain of joinPieces(trams)) addWay(chain.map((c) => ({ pts: c.pts, opened: c.opened })), true);

    // The vehicles, shared out by length (more in the centre).
    const r = rng(1829);
    const weight = (w: Way) => {
      w.path.at(w.path.length / 2, s);
      const d = Math.hypot(s.x - ox, s.z - oz);
      return w.path.length * (w.trolley ? 0.5 : d < 350 ? 2.4 : d < 650 ? 1 : 0.45);
    };
    const ws = ways.map(weight);
    const total = ws.reduce((a, b) => a + b, 0) || 1;
    const N = lite ? 650 : 2800;
    ways.forEach((w, i) => {
      const n = Math.round((N * ws[i]) / total);
      for (let k = 0; k < n; k++) vehicles.push({ way: w, lane: Math.floor(r() * 3.999), s0: r() * w.path.length, speed: 0.7 + r() * 0.5, share: r(), pick: r(), hue: Math.floor(r() * 64) });
    });
    const nTrolley = vehicles.filter((v) => v.way.trolley).length;
    for (const kind of KINDS) {
      const { geo, length } = vehicleGeometry(kind);
      kindMesh.set(kind, instanced(geo, `veh-${kind}`, kind === 'trolleybus' ? nTrolley : vehicles.length, SHADOWED.has(kind)));
      kindLen.set(kind, length);
    }
  }

  function initRiver(reclaim: { year: number; name?: string; kind?: string; dug?: number; filled?: number | null; water?: LL[] }[] | null): void {
    const r = rng(1889);
    // Ferries.
    const per = new Map<string, number>();
    for (const def of FERRIES) {
      const path = new Path(xz(def.route), false, 1);
      const n = Math.max(1, Math.round(def.n * (lite ? 0.5 : 1)));
      const T = 2 * (path.length / def.speed) + 2 * def.dwell;
      const first = Math.min(...def.eras.map((e) => e[0]));
      const last = Math.max(...def.eras.map((e) => e[1]));
      for (let i = 0; i < n; i++) ferries.push({ def, path, phase: (i / n) * T + r() * 10, smokeT: r(), open: thawed(first, last) });
      for (const [, , type] of def.eras) per.set(type, Math.max(per.get(type) ?? 0, n));
    }
    // The watermen's stairs: a wherry or two on each crossing, 1200-1880.
    const nCross = lite ? 1 : 2;
    for (const [a, b] of STAIRS) {
      const path = new Path(xz([a, b]), false, 1);
      for (let i = 0; i < nCross; i++) crossings.push({ path, phase: r() * 200, open: thawed(1200, 1880) });
    }
    per.set('wherry', (per.get('wherry') ?? 0) + crossings.length);
    // The docks' quays.
    const docks = (reclaim ?? []).filter((d) => d.kind === 'dock' && d.water && d.water.length > 2).map((d) => ({ name: d.name ?? '', dug: d.dug ?? d.year, filled: d.filled ?? null, water: d.water! }));
    for (const d of docks.length ? docks : DOCKS_FALLBACK.map((d) => ({ ...d, filled: null }))) {
      const closed = DOCK_CLOSED.find(([re]) => re.test(d.name))?.[1] ?? 1980;
      const marina = MARINAS.find(([re]) => re.test(d.name))?.[1] ?? 1e4;
      const pts = xz(d.water);
      // The basin's long axis (principal axis of its outline) and extent across it.
      let cx = 0, cz = 0;
      for (const [x, z] of pts) {
        cx += x / pts.length;
        cz += z / pts.length;
      }
      let sxx = 0, szz = 0, sxz = 0;
      for (const [x, z] of pts) {
        sxx += (x - cx) ** 2;
        szz += (z - cz) ** 2;
        sxz += (x - cx) * (z - cz);
      }
      const a = 0.5 * Math.atan2(2 * sxz, sxx - szz);
      const ux = Math.cos(a), uz = Math.sin(a);
      let l0 = Infinity, l1 = -Infinity, w0 = Infinity, w1 = -Infinity;
      for (const [x, z] of pts) {
        const u = (x - cx) * ux + (z - cz) * uz;
        const v = -(x - cx) * uz + (z - cz) * ux;
        l0 = Math.min(l0, u); l1 = Math.max(l1, u);
        w0 = Math.min(w0, v); w1 = Math.max(w1, v);
      }
      if (l1 - l0 < 6) continue;
      const inRing = (x: number, z: number) => {
        let c = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, zi] = pts[i];
          const [xj, zj] = pts[j];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
        }
        return c;
      };
      const at = (u: number, v: number): XZ => [cx + ux * u - uz * v, cz + uz * u + ux * v];
      // Along the basin, a ship every so often at each quay (one, mid-basin, where it is narrow).
      const gap = clamp((l1 - l0) * 0.36, 4, 15);
      for (let u = l0 + gap * 0.6; u < l1 - gap * 0.5; u += gap) {
        // The water across the basin here.
        let v0 = Infinity;
        let v1 = -Infinity;
        for (let v = w0; v <= w1; v += 0.5) {
          const [x, z] = at(u, v);
          if (inRing(x, z)) {
            v0 = Math.min(v0, v);
            v1 = Math.max(v1, v);
          }
        }
        const width = v1 - v0;
        if (!(width >= 2.5)) continue;
        // Each ship must have its length of water: check its ends.
        const sides = width > 9 ? [v0 + 1.6, v1 - 1.6] : [(v0 + v1) / 2];
        for (const v of sides) {
          let room = Math.min(gap * 0.95, 14);
          while (room > 2 && !(inRing(...at(u - room / 2, v)) && inRing(...at(u + room / 2, v)))) room -= 1;
          if (room <= 2) continue;
          const [x, z] = at(u, v);
          berths.push({ x, z, dx: ux, dz: uz, from: d.dug + 0.5, to: d.filled ? Math.min(closed, d.filled) : closed, marina: d.filled ? 1e4 : marina, room, seed: r() });
        }
      }
    }
    for (const type of BERTH_TYPES) per.set(type, (per.get(type) ?? 0) + berths.length);
    // One mesh per model: London's own, and the engine's steamer and freighter at the quays.
    for (const [type, n] of per) {
      const m = type === 'steamer' || type === 'cargo' ? shipGeometry(type) : londonShip(type);
      shipLen.set(type, m.length);
      shipMesh.set(type, instanced(m.geo, `ship-${type}`, n, true));
    }
    // HMS Belfast.
    const [bx, bz] = ctx.toXZ(BELFAST.at[0], BELFAST.at[1]);
    const [tx, tz] = ctx.toXZ(BELFAST.toward[0], BELFAST.toward[1]);
    const bl = Math.hypot(tx - bx, tz - bz) || 1;
    belfastPose = { x: bx, z: bz, dx: (tx - bx) / bl, dz: (tz - bz) / bl };
    belfast = instanced(londonShip('belfast').geo, 'belfast', 1, true);
  }

  function initCableCar(rail: RailLine[] | null): void {
    const line = rail?.find((l) => l.kind === 'cablecar')?.line ?? CABLE_CAR;
    const pts = xz(line.length === CABLE_H.length ? line : CABLE_CAR);
    const x = pts.map((p) => p[0]);
    const z = pts.map((p) => p[1]);
    const g = pts.map(([px, pz]) => groundAt(px, pz));
    const h = CABLE_H.map((m, i) => m / 10 + g[i]);
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    rope = { x, z, h, cum, len: cum[cum.length - 1] };
    const ux = (x[x.length - 1] - x[0]) / rope.len;
    const uz = (z[z.length - 1] - z[0]) / rope.len;
    const ry = -Math.atan2(uz, ux);
    const k = new Kit();
    // The towers: white steel lattice-like masts, twisted, tapering; a head frame for the ropes.
    for (let i = 1; i < pts.length - 1; i++) {
      const tall = h[i] - g[i];
      for (const side of [-1, 1]) k.box(x[i] - uz * side * 0.5, g[i] + tall / 2, z[i] + ux * side * 0.5, 0.5, tall, 0.5, 0xeef0f2, 0, ry, side * 0.035);
      for (let q = 1; q < 6; q++) k.box(x[i], g[i] + (tall * q) / 6, z[i], 0.3, 0.12, 1.2 - q * 0.08, 0xd8dcdf, 0, ry);
      k.box(x[i], h[i] + 0.15, z[i], 0.6, 0.35, 2.4, 0xc8ccd0, 0, ry);
    }
    // The terminals: glazed sheds round the bullwheels.
    for (const i of [0, pts.length - 1]) {
      k.box(x[i], g[i] + 0.6, z[i], 3.2, 1.2, 2.6, 0xd8dcdf, 0, ry).box(x[i], g[i] + 0.6, z[i], 3.24, 0.6, 2.64, 0x2a3440, 0.6, ry).box(x[i], g[i] + 1.35, z[i], 3.6, 0.2, 3.0, 0xe8eaec, 0, ry);
    }
    // The ropes, sagging between the towers.
    for (const side of [-1.1, 1.1]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const n = 10;
        for (let q = 0; q < n; q++) {
          const f0 = q / n;
          const f1 = (q + 1) / n;
          const y0 = ropeY(i, f0);
          const y1 = ropeY(i, f1);
          const ax = x[i] + (x[i + 1] - x[i]) * f0 - uz * side;
          const az = z[i] + (z[i + 1] - z[i]) * f0 + ux * side;
          const bx2 = x[i] + (x[i + 1] - x[i]) * f1 - uz * side;
          const bz2 = z[i] + (z[i + 1] - z[i]) * f1 + ux * side;
          const len = Math.hypot(bx2 - ax, bz2 - az);
          k.box((ax + bx2) / 2, (y0 + y1) / 2, (az + bz2) / 2, Math.hypot(len, y1 - y0), 0.04, 0.04, 0x2a2a2a, 0, ry, Math.atan2(y1 - y0, len));
        }
      }
    }
    cableFrame = new Mesh(k.build(), litMaterial('london-cablecar'));
    cableFrame.castShadow = !lite;
    cableFrame.receiveShadow = !lite;
    cableFrame.visible = false;
    ctx.root.add(cableFrame);
    cabins = instanced(vehicleGeometry('gondola').geo, 'gondola', lite ? 16 : 34, true);
  }

  /** The rope's height in span i at fraction f: a sagging chord between the two supports. */
  function ropeY(i: number, f: number): number {
    const P = rope!;
    const chord = P.h[i] + (P.h[i + 1] - P.h[i]) * f;
    const span = P.cum[i + 1] - P.cum[i];
    return chord - 4 * f * (1 - f) * Math.min(2.5, span * 0.012);
  }

  // ---------------------------------------------------------------- per frame

  function updateTraffic(t: number, night: number): void {
    const y = year;
    let si = -1;
    for (let i = 0; i < snapYears.length; i++) if (snapYears[i] <= y) si = i;
    if (si < 0 && snapYears.length) si = 0;
    const horse = y < 1900 ? 1 : y < 1925 ? 1 - (y - 1900) / 25 : 0;
    const blackout = y >= BLACKOUT[0] && y < BLACKOUT[1];
    const dens = density(y) * (blackout ? 0.75 : 1);
    const trolleyYears = y >= TROLLEY[0] && y < TROLLEY[1];
    const counts = new Map<Kind, number>();
    for (const k of KINDS) counts.set(k, 0);
    const palette = y < 1930 ? CAR_COLOURS.early : y < 1950 ? CAR_COLOURS.mid : y < 1980 ? CAR_COLOURS.postwar : CAR_COLOURS.modern;
    const lamp = blackout ? 0.25 : 1;
    for (const v of vehicles) {
      const w = v.way;
      if (w.trolley) {
        if (!trolleyYears || v.share > 0.5) continue;
      } else if (v.share > dens) continue;
      const L = w.path.length;
      // Two lanes each way; keep left.
      const dir: 1 | -1 = v.lane % 2 ? 1 : -1;
      const lane = w.trolley ? 0.3 : v.lane < 2 ? 0.24 : 0.55;
      const sp = v.speed * (horse > 0.5 ? 0.35 : 1) * (w.trolley ? 0.7 : 1);
      const q = (((v.s0 + sp * t) % L) + L) % L;
      const sAt = dir > 0 ? q : L - q;
      const k = Math.min(w.from.length - 1, Math.round(sAt));
      if (y < w.from[k] || w.wet[k] || (si >= 0 && !((w.built[k] >> si) & 1))) continue;
      // What it is, by the year.
      const p = v.pick;
      let kind: Kind;
      if (w.trolley) kind = 'trolleybus';
      else if (p >= 1 - horse) {
        const coach = y >= 1625 ? 0.32 : y >= 1550 ? 0.1 : 0;
        const omni = y >= 1829.5 && y < 1914.8 ? 0.2 : 0;
        const u = (p - (1 - horse)) / (horse || 1);
        kind = u < omni ? 'omnibus' : u < omni + coach ? 'coach' : 'wagon';
      } else {
        const u = p / (1 - horse || 1);
        const busShare = y < 1905 ? 0 : 0.13;
        const taxi = y < 1905 ? 0 : 0.16;
        if (u < busShare) {
          if (y < 1932) kind = 'btype';
          else if (y < 1979) kind = 'rt';
          else kind = v.hue / 64 < (y - 1979) / 26 ? 'modern' : 'rt';
        } else if (u < busShare + taxi) kind = y < 1950 && v.hue % 3 === 0 ? 'car' : 'cab';
        else if (u > 0.88 && y >= 1910) kind = 'truck';
        else kind = 'car';
      }
      const mesh = kindMesh.get(kind)!;
      const i = counts.get(kind)!;
      if (i >= mesh.instanceMatrix.count) continue;
      w.path.at(sAt, s);
      const dx = s.dx * dir;
      const dz = s.dz * dir;
      // Left-hand side: left of heading (dx, dz) is (dz, -dx).
      const x = s.x + dz * lane;
      const z = s.z - dx * lane;
      // Shrink in at the ends of a street, and at a bridge's ends, rather than pop.
      const e = clamp(Math.min(sAt, L - sAt) / 3, 0, 1) * (w.wet[Math.min(w.wet.length - 1, k + 1)] || w.wet[Math.max(0, k - 1)] ? 0.5 : 1);
      if (e <= 0.02) continue;
      counts.set(kind, i + 1);
      const gy = groundAt(x, z) + 0.004;
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, gy, z, dx, dz, e, e, e);
      switch (kind) {
        case 'car':
          col.set(palette[v.hue % palette.length]);
          break;
        case 'cab':
          col.set(y < 1980 || v.hue % 5 ? '#141414' : ['#5a1c22', '#2a3a5a', '#e8e8e8'][v.hue % 3]);
          break;
        case 'btype':
          col.set(y < 1907 ? OMNIBUS_COLOURS[v.hue % OMNIBUS_COLOURS.length] : BUS_RED);
          break;
        case 'rt':
        case 'modern':
        case 'trolleybus':
          col.set(BUS_RED);
          break;
        case 'truck':
          col.set(['#e8e4dc', '#3a5a8a', '#8a2a22', '#e8e4dc', '#4a5a3a'][v.hue % 5]);
          break;
        case 'omnibus':
          col.set(y >= 1907 && v.hue % 3 ? BUS_RED : OMNIBUS_COLOURS[v.hue % OMNIBUS_COLOURS.length]);
          break;
        case 'coach':
          col.set(COACH_COLOURS[v.hue % COACH_COLOURS.length]);
          break;
        default:
          col.set(WAGON_COLOURS[v.hue % WAGON_COLOURS.length]);
      }
      mesh.setColorAt(i, col);
      if (night > 0.05) {
        const len = (kindLen.get(kind) ?? 0.46) * e;
        if (kind === 'omnibus' || kind === 'wagon' || kind === 'coach') {
          if (y >= 1700 || v.hue % 3 === 0) lights.add(x, gy + 0.2, z, 1, 0.75, 0.4, 0.3 * lamp);
        } else {
          lights.add(x + dx * len * 0.5, gy + 0.07, z + dz * len * 0.5, 1, 0.93, 0.78, 0.45 * lamp);
          lights.add(x - dx * len * 0.5, gy + 0.08, z - dz * len * 0.5, 1, 0.12, 0.05, 0.35 * lamp);
          if (kind === 'rt' || kind === 'modern' || kind === 'trolleybus' || kind === 'btype') lights.add(x, gy + 0.3, z, 1, 0.9, 0.7, 0.5 * lamp);
        }
      }
    }
    for (const [k, mesh] of kindMesh) finish(mesh, counts.get(k) ?? 0);
  }

  const shipCounts = new Map<string, number>();
  const putShip = (type: string, x: number, y: number, z: number, dx: number, dz: number, k: number): boolean => {
    const mesh = shipMesh.get(type);
    if (!mesh) return false;
    const i = shipCounts.get(type) ?? 0;
    if (i >= mesh.instanceMatrix.count) return false;
    shipCounts.set(type, i + 1);
    yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, y, z, dx, dz, k, k, k);
    return true;
  };
  const isOpen = (spans: [number, number][]) => spans.some(([a, b]) => year >= a && year < b);

  function updateRiver(t: number, dt: number, night: number): void {
    shipCounts.clear();
    // Ferries: out and back between their slips; the double-enders without turning.
    for (const f of ferries) {
      if (!isOpen(f.open)) continue;
      const era = f.def.eras.find(([a, b]) => year >= a && year < b);
      if (!era) continue;
      const type = era[2];
      const { path } = f;
      const Lp = path.length;
      const run = Lp / f.def.speed;
      const dwell = f.def.dwell;
      const T = 2 * run + 2 * dwell;
      const tau = (((f.phase + t) % T) + T) % T;
      let q: number;
      let fwd: boolean;
      let turn = 0;
      if (tau < run) {
        q = tau * f.def.speed;
        fwd = true;
      } else if (tau < run + dwell) {
        q = Lp;
        fwd = true;
        turn = (tau - run) / dwell;
      } else if (tau < 2 * run + dwell) {
        q = Lp - (tau - run - dwell) * f.def.speed;
        fwd = false;
      } else {
        q = 0;
        fwd = false;
        turn = (tau - 2 * run - dwell) / dwell;
      }
      path.at(clamp(q, 0.3, Lp - 0.3), s);
      let dx = s.dx;
      let dz = s.dz;
      if (!DOUBLE.has(type)) {
        if (!fwd) {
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
      const k = clamp((year - era[0]) * 4, 0.05, 1);
      // The double-enders cross broadside-on to the stream, the ferry's long axis along the route.
      if (!putShip(type, s.x, RIVER_Y, s.z, dx, dz, k)) continue;
      const len = shipLen.get(type) ?? 3;
      if ((type === 'paddleFerry' || (type === 'woolwichFerry' && year < 2018.8)) && !lite) {
        f.smokeT -= dt;
        if (f.smokeT <= 0) {
          f.smokeT = 0.5;
          smoke.emit(s.x, RIVER_Y + 1.4, s.z, 0.3, 2, 8, type === 'paddleFerry' ? 0.3 : 0.5, 0.35, 0.45);
        }
      }
      if (night > 0.05) {
        lights.add(s.x, RIVER_Y + len * 0.18, s.z, 1, 0.9, 0.7, Math.min(2, len * 0.3));
        lights.add(s.x + dx * len * 0.45, RIVER_Y + 0.4, s.z + dz * len * 0.45, 1, 1, 0.95, 0.5);
      }
    }
    // The watermen's wherries between the stairs.
    for (const c of crossings) {
      if (!isOpen(c.open)) continue;
      const Lp = c.path.length;
      const run = Lp / 0.22;
      const T = 2 * run + 40;
      const tau = (((c.phase + t) % T) + T) % T;
      const out = tau < run + 20;
      const u = out ? clamp(tau / run, 0, 1) : clamp((tau - run - 20) / run, 0, 1);
      const q = out ? u * Lp : (1 - u) * Lp;
      c.path.at(clamp(q, 0.2, Lp - 0.2), s);
      // Rowed across a little upstream of the line, swept down by the tide: a slight crab.
      const dx = out ? s.dx : -s.dx;
      const dz = out ? s.dz : -s.dz;
      if (!putShip('wherry', s.x, RIVER_Y, s.z, dx, dz, 1)) continue;
      if (night > 0.05) lights.add(s.x - dx * 0.35, RIVER_Y + 0.12, s.z - dz * 0.35, 1, 0.7, 0.35, 0.3);
    }
    // Ships at the quays of the docks.
    for (const b of berths) {
      const working = year >= b.from && year < b.to;
      const yacht = year >= b.marina;
      if (!working && !yacht) continue;
      if (!working && b.seed > 0.75) continue;
      const type = working ? berthType(year, b.room, b.seed) : 'yacht';
      const len = shipLen.get(type) ?? 3;
      // Larger ships than the quay holds are left out (the engine's freighter is 120 m).
      if (len > b.room * 1.05) continue;
      const k = clamp((year - (working ? b.from : b.marina)) * 3, 0.05, 1) * (working ? clamp((b.to - year) * 3, 0.05, 1) : 1);
      const flip = b.seed > 0.5 ? 1 : -1;
      if (!putShip(type, b.x, WATER_Y, b.z, b.dx * flip, b.dz * flip, k)) continue;
      if (night > 0.05) lights.add(b.x, WATER_Y + Math.min(1.2, len * 0.12), b.z, 1, 0.82, 0.55, Math.min(1.2, len * 0.14));
    }
    for (const [type, mesh] of shipMesh) finish(mesh, shipCounts.get(type) ?? 0);
    // HMS Belfast, off the Tower (towed up to her berth in October 1971).
    if (belfast && belfastPose) {
      const on = year >= BELFAST.from;
      if (on) {
        const p = belfastPose;
        const k = clamp((year - BELFAST.from) * 6, 0.05, 1);
        yawMatrix(belfast.instanceMatrix.array as Float32Array, 0, p.x, RIVER_Y, p.z, p.dx, p.dz, k, k, k);
        if (night > 0.05) {
          for (const f of [-0.4, 0, 0.35]) lights.add(p.x + p.dx * 18 * f, RIVER_Y + 1.2, p.z + p.dz * 18 * f, 1, 0.85, 0.6, 0.7);
        }
      }
      finish(belfast, on ? 1 : 0);
    }
  }

  function updateCableCar(t: number, night: number): void {
    if (!cableFrame || !cabins || !rope) return;
    // The towers rise from the summer of 2011; the cabins run from 28 June 2012.
    const k = clamp((year - CABLE_BUILD) / 0.8, 0, 1);
    cableFrame.visible = k > 0;
    cableFrame.scale.set(1, k || 1e-3, 1);
    if (year < CABLE_OPEN) {
      finish(cabins, 0);
      return;
    }
    const P = rope;
    const n = cabins.instanceMatrix.count;
    const loop = 2 * P.len;
    const speed = 0.6; // 6 m/s
    const ux = (P.x[P.x.length - 1] - P.x[0]) / P.len;
    const uz = (P.z[P.z.length - 1] - P.z[0]) / P.len;
    const arr = cabins.instanceMatrix.array as Float32Array;
    col.set('#f2f2f0');
    let m = 0;
    for (let c = 0; c < n; c++) {
      const d0 = ((((t * speed + (c / n) * loop) % loop) + loop) % loop);
      const back = d0 > P.len;
      const d = back ? loop - d0 : d0;
      if (d < 0.8 || d > P.len - 0.8) continue;
      let i = 0;
      while (i < P.cum.length - 2 && P.cum[i + 1] < d) i++;
      const f = (d - P.cum[i]) / (P.cum[i + 1] - P.cum[i] || 1);
      const side = back ? 1.1 : -1.1;
      const x = P.x[i] + (P.x[i + 1] - P.x[i]) * f - uz * side;
      const z = P.z[i] + (P.z[i + 1] - P.z[i]) * f + ux * side;
      const h = ropeY(i, f);
      yawMatrix(arr, m, x, h, z, back ? -ux : ux, back ? -uz : uz, 1, 1, 1);
      cabins.setColorAt(m, col);
      m++;
      if (night > 0.05) lights.add(x, h - 0.4, z, 1, 0.92, 0.8, 0.45);
    }
    finish(cabins, m);
    // The towers' lights at night.
    if (night > 0.05) for (let i = 1; i < P.x.length - 1; i++) lights.add(P.x[i], P.h[i] + 0.4, P.z[i], 1, 0.25, 0.2, 1.0);
  }

  return {
    id: 'transport-london',

    async init(c: CityContext) {
      ctx = c;
      lite = c.lite;
      const [roads, rail, extent, reclaim] = await Promise.all([
        c.data<RoadLine[]>('roads.json'),
        c.data<RailLine[]>('rail.json'),
        c.data<{ year: number; rings: LL[][] }[]>('extent.json'),
        c.data<{ year: number; name?: string; kind?: string; dug?: number; filled?: number | null; water?: LL[] }[]>('reclaim.json'),
      ]);
      initTraffic(roads, rail, extent);
      initRiver(reclaim);
      initCableCar(rail);
      c.root.add(lights.points, smoke.mesh);
      if (import.meta.env.DEV) (window as unknown as { __londonTransport?: unknown }).__londonTransport = { ways, vehicles, berths, ferries, crossings, kindMesh, shipMesh };
    },

    setYear(y: number) {
      year = y;
    },

    update(t: number, dt: number) {
      if (!ctx || !kindMesh.size) return;
      const night = ctx.night();
      lights.points.visible = night > 0.02;
      lights.begin();
      updateTraffic(t, night);
      updateRiver(t, dt, night);
      updateCableCar(t, night);
      lights.end();
      smoke.update(dt);
    },

    moment() {
      return false;
    },
  };
}

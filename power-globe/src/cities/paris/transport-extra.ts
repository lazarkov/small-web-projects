import { Color, InstancedMesh, Mesh, type BufferGeometry } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import type { LL, RoadLine } from '../../city/layers/transport-data';
import { groundAt } from '../../city/ground';
import { Kit } from '../../city/layers/transport-build';
import { joinPieces, type Piece } from '../../city/layers/transport-chain';
import { clamp, forwardMatrix, rng, yawMatrix } from '../../city/layers/transport-common';
import { Lights, litMaterial } from '../../city/layers/transport-mat';
import { Path, sample, type XZ } from '../../city/layers/transport-path';
import { parisShip } from './transport-ships';
import { vehicleGeometry, type VehicleType } from './transport-vehicles';
import {
  BALLOONS_1783, FUNICULAR, FUNICULAR_RISE, PARADE, PARADE_YEARS, SEINE_CORE, SIEGE_BALLOONS, STREETS,
} from './transport-data';

/**
 * Paris's own vehicles, beside the engine's transport layer: the street
 * traffic of every age on the city's streets (STREETS and roads.json's
 * arterials, each from its opening year and only where the city is built
 * up that year - extent.json): carts from Roman Lutetia on, coaches and
 * fiacres from the 17th century, the horse omnibuses with their impériale
 * (1828-1913), the motor omnibus (1906-1913), the green-and-cream platform
 * buses (1913-1971), city buses, motor cars, taxis, lorries - keeping
 * right, thinned out under the Occupation (1940-44); the Montmartre
 * funicular's two cars (1900; rebuilt 1935 and 1991); the boats moored at
 * the quais - the floating mills of the medieval bridges, the
 * bateaux-lavoirs (1600s-1930s), the houseboats (from the 1950s); the
 * balloons of 1783 and of the siege of 1870-71 rising from Montmartre; the
 * teams' boats of the Olympic opening on the Seine, 26 July 2024. Lights
 * at night.
 *
 * It acts out no card moment of its own (moment() returns false, so the
 * moments layer keeps 'olympics-2024'); the parade shows by the year (that
 * evening). It uses the transport layer's night and scale uniforms, so keep
 * the engine's transport() in the list too.
 */

// ------------------------------------------------------------------ street traffic

interface Way {
  path: Path;
  /** Per unit along: the year it opens. */
  from: Float32Array;
  /** Per unit along: which extent snapshots (bit i) contain it. */
  built: Uint16Array;
  bus: boolean;
  narrow: boolean;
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

type Kind = Exclude<VehicleType, 'funicular' | 'balloon' | 'montgolfier'>;
const KINDS: Kind[] = ['wagon', 'coach', 'omnibus', 'motordd', 'platform', 'bus', 'car', 'taxi', 'truck'];
const SHADOWED = new Set<Kind>(['omnibus', 'motordd', 'platform', 'bus', 'truck']);

const CAR_COLOURS: Record<string, string[]> = {
  early: ['#1a1a1a', '#2a2e2a', '#3a2622', '#22263a', '#4a3a2a', '#1a1a1a'],
  mid: ['#1a1a1a', '#1a1a1a', '#2a3a4a', '#5a2a22', '#3a4a3a', '#6a6a66'],
  // The 2CV's grey, the DS's black and aubergine, the 4CV's beige, the Dauphine's pale blue and red...
  postwar: ['#8a9094', '#8a9094', '#1a1a1a', '#4a2a3a', '#d8ccb0', '#8ab0c8', '#c84a3a', '#e8e2d0', '#3a4a5a'],
  modern: ['#f0f0f0', '#c8cacc', '#1a1a1c', '#8a9096', '#7a1c1c', '#2a3e6a', '#5a5e62', '#e8e4dc'],
};
const OMNIBUS_COLOURS = ['#c8a040', '#6a4a2a', '#3d5a3f', '#8a2a22', '#d8c890', '#5a3a24'];
const COACH_COLOURS = ['#1a1a1a', '#2a3a2e', '#3a1e1a', '#1e2638', '#2a2420'];
const WAGON_COLOURS = ['#a88a6a', '#8a6a4a', '#c8b898', '#6a5a4a'];

/** How busy the streets are (0-1), from the carts of Lutetia to the traffic of today. */
function density(y: number): number {
  if (y < -52) return 0;
  if (y < 400) return 0.05;
  if (y < 1100) return 0.035;
  if (y < 1600) return 0.05 + ((y - 1100) / 500) * 0.07;
  if (y < 1800) return 0.12 + ((y - 1600) / 200) * 0.1;
  if (y < 1900) return 0.22 + ((y - 1800) / 100) * 0.3;
  if (y < 1960) return 0.52 + ((y - 1900) / 60) * 0.45;
  return 0.97;
}

/** The Occupation: hardly any motor traffic (petrol rationed; bicycles, vélo-taxis, carts). */
const OCCUPATION: [number, number] = [1940.5, 1945];

// ------------------------------------------------------------------ moored boats

interface Moored {
  type: 'mill' | 'lavoir' | 'houseboat';
  /** Fraction along SEINE_CORE (Austerlitz 0 to Bir-Hakeim 1). */
  at: number;
  /** Units from the centre line, + to the left bank (south). */
  off: number;
  from: number;
  to: number;
}

const MOORED: Moored[] = [
  // Floating mills by the Grand Pont and the Pont Notre-Dame (12th - 18th c.).
  { type: 'mill', at: 0.268, off: -2.6, from: 1150, to: 1790 },
  { type: 'mill', at: 0.278, off: -2.6, from: 1150, to: 1790 },
  { type: 'mill', at: 0.29, off: -2.6, from: 1200, to: 1760 },
  { type: 'mill', at: 0.3, off: 2.4, from: 1200, to: 1700 },
  { type: 'mill', at: 0.238, off: 2.4, from: 1250, to: 1720 },
  // Bateaux-lavoirs along the quais (about eighty in 1850; the last went in the 1930s-40s).
  { type: 'lavoir', at: 0.06, off: -4.2, from: 1620, to: 1937 },
  { type: 'lavoir', at: 0.1, off: 4.0, from: 1640, to: 1930 },
  { type: 'lavoir', at: 0.2, off: -2.4, from: 1660, to: 1900 },
  { type: 'lavoir', at: 0.34, off: 4.0, from: 1680, to: 1920 },
  { type: 'lavoir', at: 0.37, off: -4.0, from: 1680, to: 1925 },
  { type: 'lavoir', at: 0.44, off: 4.0, from: 1700, to: 1937 },
  { type: 'lavoir', at: 0.58, off: -4.0, from: 1750, to: 1930 },
  { type: 'lavoir', at: 0.68, off: 4.0, from: 1780, to: 1935 },
  // Houseboats moored at the ports (from the 1950s).
  { type: 'houseboat', at: 0.035, off: 4.0, from: 1960, to: 1e4 },
  { type: 'houseboat', at: 0.05, off: 4.0, from: 1965, to: 1e4 },
  { type: 'houseboat', at: 0.12, off: -4.0, from: 1958, to: 1e4 },
  { type: 'houseboat', at: 0.135, off: -4.0, from: 1962, to: 1e4 },
  { type: 'houseboat', at: 0.62, off: -4.0, from: 1955, to: 1e4 },
  { type: 'houseboat', at: 0.64, off: -4.0, from: 1960, to: 1e4 },
  { type: 'houseboat', at: 0.66, off: -4.0, from: 1970, to: 1e4 },
  { type: 'houseboat', at: 0.84, off: 4.0, from: 1958, to: 1e4 },
  { type: 'houseboat', at: 0.86, off: 4.0, from: 1966, to: 1e4 },
  { type: 'houseboat', at: 0.93, off: 4.0, from: 1975, to: 1e4 },
];

/** The river surface the land layer draws (river ribbons). */
const RIVER_Y = 0.04;

export function transportExtra(): CityLayer {
  let ctx: CityContext;
  let lite = false;
  let year = 2024;
  const s = sample();
  const col = new Color();
  const lights = new Lights(9000);
  let now = 0;
  /** When the Olympic card's moment began (the parade sails from then), or null. */
  let paradeT0: number | null = null;

  const instanced = (geo: BufferGeometry, key: string, n: number, shadows: boolean) => {
    const m = new InstancedMesh(geo, litMaterial(`paris-${key}`), Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = shadows && !lite;
    m.receiveShadow = !lite;
    m.count = 0;
    m.setColorAt(0, col.set('#ffffff'));
    ctx.root.add(m);
    return m;
  };
  const xz = (ll: LL[]) => ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ);

  // Traffic.
  const ways: Way[] = [];
  const vehicles: Vehicle[] = [];
  const kindMesh = new Map<Kind, InstancedMesh>();
  const kindLen = new Map<Kind, number>();
  let snapYears: number[] = [];

  // The funicular.
  let funTrack: Mesh | null = null;
  let funCars: InstancedMesh | null = null;
  const fun = { x0: 0, y0: 0, z0: 0, ux: 0, uy: 0, uz: 0, hx: 1, hz: 0, len: 1 };

  // Moored boats, the parade, balloons.
  const moorMesh = new Map<string, InstancedMesh>();
  let moorPose: { m: Moored; x: number; z: number; dx: number; dz: number }[] = [];
  let parade: Path | null = null;
  const paradeMesh = new Map<string, InstancedMesh>();
  const paradeInfo = new Map<string, number>();
  let balloons: InstancedMesh | null = null;
  let montgolfier: InstancedMesh | null = null;

  // ---------------------------------------------------------------- init

  function initTraffic(roads: RoadLine[] | null, extent: { year: number; rings: LL[][] }[] | null): void {
    // The extent snapshots, each ring with its box, for the built-up test.
    const snaps = (extent ?? []).slice(0, 16).sort((a, b) => a.year - b.year);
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

    const addWay = (pieces: { pts: XZ[]; opened: number }[], bus: boolean, narrow: boolean) => {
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
      let mi = 0;
      let mask = 0;
      for (let q = 0; q < n; q++) {
        const d = (q / (L || 1)) * acc;
        while (mi < marks.length - 1 && marks[mi + 1].at <= d) mi++;
        from[q] = marks[mi].opened;
        if (q % 3 === 0) {
          path.at(q, s);
          mask = builtMask(s.x, s.z);
        }
        built[q] = mask;
      }
      ways.push({ path, from, built, bus, narrow });
    };

    // roads.json's arterials in and around the city (joined end to end), and the old streets.
    const [ox, oz] = ctx.toXZ(ctx.city.origin[0], ctx.city.origin[1]);
    const pieces: Piece[] = [];
    for (const r of roads ?? []) {
      if (r.kind !== 'arterial' || !r.line || r.line.length < 2) continue;
      const p = xz(r.line);
      if (!p.some(([x, z]) => Math.hypot(x - ox, z - oz) < 800)) continue;
      pieces.push({ pts: p, opened: r.opened ?? -1e4, closed: 1e4, elevated: false });
    }
    for (const chain of joinPieces(pieces)) addWay(chain.map((c) => ({ pts: c.pts, opened: c.opened })), true, false);
    for (const st of STREETS) addWay([{ pts: xz(st.line), opened: st.opened }], !!st.bus, st.opened < 1800 && !/quais/.test(st.name));

    // The vehicles, shared out by length (more in the centre).
    const r = rng(1828);
    const weight = (w: Way) => {
      w.path.at(w.path.length / 2, s);
      return w.path.length * (Math.hypot(s.x - ox, s.z - oz) < 380 ? 2.6 : 0.4);
    };
    const ws = ways.map(weight);
    const total = ws.reduce((a, b) => a + b, 0) || 1;
    const N = lite ? 700 : 3200;
    ways.forEach((w, i) => {
      const n = Math.round((N * ws[i]) / total);
      for (let k = 0; k < n; k++) vehicles.push({ way: w, lane: Math.floor(r() * 3.999), s0: r() * w.path.length, speed: 0.7 + r() * 0.5, share: r(), pick: r(), hue: Math.floor(r() * 64) });
    });
    for (const kind of KINDS) {
      const { geo, length } = vehicleGeometry(kind);
      kindMesh.set(kind, instanced(geo, `veh-${kind}`, vehicles.length, SHADOWED.has(kind)));
      kindLen.set(kind, length);
    }
  }

  function initFunicular(): void {
    const [a, b] = FUNICULAR.map(([lon, lat]) => ctx.toXZ(lon, lat));
    const g0 = groundAt(a[0], a[1]);
    const g1 = Math.max(groundAt(b[0], b[1]), g0 + FUNICULAR_RISE / 10);
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const h = Math.hypot(dx, dz) || 1;
    const rise = g1 - g0;
    const len = Math.hypot(h, rise);
    Object.assign(fun, { x0: a[0], y0: g0, z0: a[1], ux: dx / len, uy: rise / len, uz: dz / len, hx: dx / h, hz: dz / h, len });
    // The track bed: two tracks side by side, a stone bed stepping up the slope.
    const k = new Kit();
    const ry = -Math.atan2(dz, dx);
    const pitch = Math.atan2(rise, h);
    for (const side of [-0.17, 0.17]) {
      const cx = (a[0] + b[0]) / 2 - (dz / h) * side;
      const cz = (a[1] + b[1]) / 2 + (dx / h) * side;
      k.box(cx, (g0 + g1) / 2 + 0.02, cz, len, 0.06, 0.26, 0x8a8478, 0, ry, pitch);
      for (const e of [-0.06, 0.06]) k.box(cx - (dz / h) * e, (g0 + g1) / 2 + 0.06, cz + (dx / h) * e, len, 0.015, 0.015, 0x3a3a3a, 0, ry, pitch);
    }
    // The stations: the lower one by the Square Louise-Michel, the upper by the Sacré-Cœur.
    k.box(a[0] - (dx / h) * 0.4, g0 + 0.3, a[1] - (dz / h) * 0.4, 0.9, 0.6, 0.9, 0xd8cfb8, 0, ry);
    k.box(b[0] + (dx / h) * 0.4, g1 + 0.3, b[1] + (dz / h) * 0.4, 0.9, 0.6, 0.9, 0xd8cfb8, 0, ry);
    funTrack = new Mesh(k.build(), litMaterial('paris-funicular-track'));
    funTrack.receiveShadow = !lite;
    funTrack.castShadow = !lite;
    funTrack.visible = false;
    ctx.root.add(funTrack);
    funCars = instanced(vehicleGeometry('funicular').geo, 'funicular', 2, true);
  }

  function initRiver(): void {
    const path = new Path(xz(SEINE_CORE), false, 2);
    const L = path.length;
    moorPose = MOORED.map((m) => {
      path.at(m.at * L, s);
      // + to the left bank: downstream the left (south) bank lies to the left of the direction.
      return { m, x: s.x + s.dz * m.off, z: s.z - s.dx * m.off, dx: s.dx, dz: s.dz };
    });
    for (const type of ['mill', 'lavoir', 'houseboat']) {
      const n = MOORED.filter((m) => m.type === type).length;
      moorMesh.set(type, instanced(parisShip(type).geo, `moor-${type}`, n, true));
    }
    parade = new Path(xz(PARADE), false, 2);
    const nP = lite ? 16 : 40;
    for (const type of ['mouche', 'tourboat', 'batobus']) {
      const m = parisShip(type);
      paradeMesh.set(type, instanced(m.geo, `parade-${type}`, nP, true));
      paradeInfo.set(type, m.length);
    }
    balloons = instanced(vehicleGeometry('balloon').geo, 'balloon', 3, true);
    montgolfier = instanced(vehicleGeometry('montgolfier').geo, 'montgolfier', 1, true);
  }

  // ---------------------------------------------------------------- per frame

  function updateTraffic(t: number, night: number): void {
    const y = year;
    let si = -1;
    for (let i = 0; i < snapYears.length; i++) if (snapYears[i] <= y) si = i;
    if (si < 0 && snapYears.length) si = 0;
    const horse = y < 1895 ? 1 : y < 1925 ? 1 - (y - 1895) / 30 : 0;
    const occupied = y >= OCCUPATION[0] && y < OCCUPATION[1];
    const dens = density(y);
    const counts = new Map<Kind, number>();
    for (const k of KINDS) counts.set(k, 0);
    const palette = y < 1930 ? CAR_COLOURS.early : y < 1950 ? CAR_COLOURS.mid : y < 1980 ? CAR_COLOURS.postwar : CAR_COLOURS.modern;
    for (const v of vehicles) {
      if (v.share > dens) continue;
      const w = v.way;
      const L = w.path.length;
      // Two lanes each way on the boulevards, one on the old streets; keep right.
      const dir: 1 | -1 = v.lane % 2 ? 1 : -1;
      const lane = w.narrow ? 0.18 : v.lane < 2 ? 0.24 : 0.55;
      const sp = v.speed * (horse > 0.5 ? 0.35 : 1);
      const q = (((v.s0 + sp * t) % L) + L) % L;
      const sAt = dir > 0 ? q : L - q;
      const k = Math.min(w.from.length - 1, Math.round(sAt));
      if (y < w.from[k] || (si >= 0 && !((w.built[k] >> si) & 1))) continue;
      // What it is, by the year and the street.
      const p = v.pick;
      let kind: Kind;
      let motorShare = 1 - horse;
      if (occupied) motorShare *= 0.15;
      if (p >= motorShare) {
        if (occupied && v.share > dens * 0.35) continue;
        const coach = y >= 1600 ? 0.3 : 0;
        const omni = w.bus && y >= 1828 && y < 1913.5 ? 0.16 : 0;
        const u = (p - motorShare) / (1 - motorShare || 1);
        kind = u < omni ? 'omnibus' : u < omni + coach ? 'coach' : 'wagon';
      } else {
        const u = p / (motorShare || 1);
        const busShare = y < 1906 ? 0 : w.bus ? 0.1 : 0.03;
        const taxi = y < 1905 ? 0 : 0.17;
        if (u < busShare) kind = y < 1913.5 ? 'motordd' : y < 1971 ? 'platform' : 'bus';
        else if (u < busShare + taxi) kind = 'taxi';
        else if (u > 0.88 && y >= 1910) kind = 'truck';
        else kind = 'car';
      }
      const mesh = kindMesh.get(kind)!;
      const i = counts.get(kind)!;
      if (i >= mesh.instanceMatrix.count) continue;
      w.path.at(sAt, s);
      const dx = s.dx * dir;
      const dz = s.dz * dir;
      // Right-hand side: right of heading (dx, dz) is (-dz, dx).
      const x = s.x - dz * lane;
      const z = s.z + dx * lane;
      // Shrink in at the ends of a street rather than pop.
      const e = clamp(Math.min(sAt, L - sAt) / 3, 0, 1);
      if (e <= 0.02) continue;
      counts.set(kind, i + 1);
      const gy = groundAt(x, z) + 0.004;
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, gy, z, dx, dz, e, e, e);
      switch (kind) {
        case 'car':
          col.set(palette[v.hue % palette.length]);
          break;
        case 'taxi':
          col.set(y < 1930 ? (v.hue % 2 ? '#7a2a22' : '#2a3a6a') : y < 1975 ? '#1a1a1a' : ['#1a1a1c', '#e8e8e8', '#8a9096', '#1a1a1c'][v.hue % 4]);
          break;
        case 'motordd':
          col.set('#4a6a4a');
          break;
        case 'platform':
          col.set('#3f6a4a');
          break;
        case 'bus':
          col.set(y < 1992 ? '#6a9a7a' : '#e6eae8');
          break;
        case 'truck':
          col.set(['#e8e4dc', '#3a5a8a', '#8a2a22', '#e8e4dc', '#4a5a3a'][v.hue % 5]);
          break;
        case 'omnibus':
          col.set(OMNIBUS_COLOURS[v.hue % OMNIBUS_COLOURS.length]);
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
          if (y >= 1700 || v.hue % 3 === 0) lights.add(x, gy + 0.2, z, 1, 0.75, 0.4, 0.3);
        } else {
          lights.add(x + dx * len * 0.5, gy + 0.07, z + dz * len * 0.5, 1, 0.93, 0.78, 0.45);
          lights.add(x - dx * len * 0.5, gy + 0.08, z - dz * len * 0.5, 1, 0.12, 0.05, 0.35);
        }
      }
    }
    for (const [k, mesh] of kindMesh) {
      mesh.count = counts.get(k) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  const pos = [0, 0, 0];
  const fwd = [1, 0, 0];

  function updateFunicular(t: number, night: number): void {
    if (!funTrack || !funCars) return;
    funTrack.visible = year >= 1900;
    funCars.count = 0;
    funCars.visible = false;
    // Water-ballast cars 1900-1931, closed for rebuilding to 1935, electric cars to 1990, today's from 1991.
    const open = (year >= 1900 && year < 1932) || year >= 1935;
    if (!open) return;
    const run = 75;
    const dwell = 30;
    const T = 2 * (run + dwell);
    const arr = funCars.instanceMatrix.array as Float32Array;
    col.set(year < 1935 ? '#3d5a3f' : year < 1991 ? '#d8c8a0' : '#e8ecee');
    // The two cars balance each other: one up as the other comes down.
    for (let c = 0; c < 2; c++) {
      const tau = (((t + c * (run + dwell)) % T) + T) % T;
      let u = tau < run ? tau / run : tau < run + dwell ? 1 : tau < 2 * run + dwell ? 1 - (tau - run - dwell) / run : 0;
      u = 0.5 - 0.5 * Math.cos(Math.PI * u);
      const d = 0.45 + u * (fun.len - 0.9);
      const side = c === 0 ? 0.17 : -0.17;
      pos[0] = fun.x0 + fun.ux * d - fun.hz * side;
      pos[1] = fun.y0 + fun.uy * d + 0.06;
      pos[2] = fun.z0 + fun.uz * d + fun.hx * side;
      fwd[0] = fun.ux;
      fwd[1] = fun.uy;
      fwd[2] = fun.uz;
      forwardMatrix(arr, c, pos, fwd, 1);
      funCars.setColorAt(c, col);
      if (night > 0.05) lights.add(pos[0], pos[1] + 0.2, pos[2], 1, 0.9, 0.7, 0.6);
    }
    funCars.count = 2;
    funCars.visible = true;
    funCars.instanceMatrix.needsUpdate = true;
    if (funCars.instanceColor) funCars.instanceColor.needsUpdate = true;
  }

  function updateRiver(t: number, night: number): void {
    // Moored boats: there in their years (they grow in over a few months rather than pop).
    const counts = new Map<string, number>();
    for (const p of moorPose) {
      if (year < p.m.from || year >= p.m.to) continue;
      const mesh = moorMesh.get(p.m.type)!;
      const i = counts.get(p.m.type) ?? 0;
      counts.set(p.m.type, i + 1);
      const k = clamp((year - p.m.from) * 2, 0.05, 1) * clamp((p.m.to - year) * 2, 0.05, 1);
      // A slow rock at the mooring.
      const bob = Math.sin(t * 0.6 + i * 1.7) * 0.006;
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, p.x, RIVER_Y + groundAt(p.x, p.z) + bob, p.z, p.dx, p.dz, k, k, k);
      if (night > 0.05 && p.m.type !== 'mill') lights.add(p.x, RIVER_Y + 0.35, p.z, 1, 0.78, 0.45, 0.6);
    }
    for (const [type, mesh] of moorMesh) {
      mesh.count = counts.get(type) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }

    // The Olympic parade: the teams' boats in procession, Austerlitz to the Trocadéro.
    for (const mesh of paradeMesh.values()) {
      mesh.count = 0;
      mesh.visible = false;
    }
    if (paradeT0 !== null && (year < PARADE_YEARS[0] || year >= PARADE_YEARS[1] || t - paradeT0 > 1200)) paradeT0 = null;
    if (parade && paradeT0 !== null) {
      const L = parade.length;
      const nP = lite ? 16 : 40;
      const gap = lite ? 16 : 8;
      const types = ['mouche', 'tourboat', 'batobus', 'tourboat'];
      const pc = new Map<string, number>();
      // The head of the procession is nearly at the Trocadéro when the card opens; the rest follow it in.
      const head = L - 30 + (t - paradeT0) * 0.4;
      for (let i = 0; i < nP; i++) {
        const d = head - i * gap;
        if (d < 0 || d > L) continue;
        const type = types[i % types.length];
        const mesh = paradeMesh.get(type)!;
        const j = pc.get(type) ?? 0;
        if (j >= mesh.instanceMatrix.count) continue;
        pc.set(type, j + 1);
        parade.at(d, s);
        const k = clamp(Math.min(d, L - d) / 10, 0.05, 1);
        const off = ((i % 3) - 1) * 0.9;
        const x = s.x + s.dz * off;
        const z = s.z - s.dx * off;
        yawMatrix(mesh.instanceMatrix.array as Float32Array, j, x, RIVER_Y + groundAt(x, z), z, s.dx, s.dz, k, k, k);
        mesh.setColorAt(j, col.set('#ffffff'));
        if (night > 0.05) {
          const len = (paradeInfo.get(type) ?? 3) * k;
          // Each boat lit, its flags and lights in colour.
          const hue = (i * 0.137) % 1;
          col.setHSL(hue, 0.8, 0.6);
          lights.add(x, RIVER_Y + 0.5, z, col.r, col.g, col.b, Math.min(2.2, len * 0.45));
          lights.add(x + s.dx * len * 0.4, RIVER_Y + 0.3, z + s.dz * len * 0.4, 1, 0.95, 0.85, 0.7);
          lights.add(x - s.dx * len * 0.4, RIVER_Y + 0.3, z - s.dz * len * 0.4, 1, 0.95, 0.85, 0.7);
        }
      }
      for (const [type, mesh] of paradeMesh) {
        mesh.count = pc.get(type) ?? 0;
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  function updateBalloons(t: number, night: number): void {
    if (!balloons || !montgolfier) return;
    let n = 0;
    const arr = balloons.instanceMatrix.array as Float32Array;
    // The siege: a balloon rising from Montmartre now and then, drifting off over the Prussian lines.
    if (year >= SIEGE_BALLOONS.from && year < SIEGE_BALLOONS.to) {
      const [bx, bz] = ctx.toXZ(SIEGE_BALLOONS.at[0], SIEGE_BALLOONS.at[1]);
      const g = groundAt(bx, bz);
      for (let c = 0; c < 2; c++) {
        const T = 140;
        const tau = (((t + c * 70) % T) + T) % T;
        const h = 0.3 + 70 * (1 - Math.exp(-tau / 35));
        const drift = tau * 2.2;
        const a = 2.4 + c * 0.5;
        const x = bx + Math.cos(a) * drift;
        const z = bz - Math.sin(a) * drift;
        const k = clamp(tau / 4, 0.05, 1) * clamp((T - tau) / 12, 0.05, 1) * clamp(1 + drift / 400, 1, 1.8);
        yawMatrix(arr, n, x, g + h, z, 1, 0, k, k, k);
        balloons.setColorAt(n, col.set(c ? '#d8c8a0' : '#e8e0c8'));
        n++;
      }
    }
    // 1783: the first manned flights - the Montgolfiers' hot-air balloon (21 November), Charles's hydrogen balloon (1 December).
    let nm = 0;
    for (const [bi, b] of BALLOONS_1783.entries()) {
      if (Math.floor(year) !== Math.floor(b.at)) continue;
      const [ax, az] = ctx.toXZ(b.from[0], b.from[1]);
      const [ex, ez] = ctx.toXZ(b.to[0], b.to[1]);
      const T = 160;
      const u = ((((t + bi * 50) % T) + T) % T) / T;
      const x = ax + (ex - ax) * u;
      const z = az + (ez - az) * u;
      const h = groundAt(x, z) + 0.2 + 90 * Math.sin(Math.PI * u) ** 0.7;
      const k = clamp(Math.min(u, 1 - u) * 30, 0.05, 1) * 1.4;
      if (bi === 0) {
        yawMatrix(montgolfier.instanceMatrix.array as Float32Array, 0, x, h, z, 1, 0, k, k, k);
        nm = 1;
      } else if (n < balloons.instanceMatrix.count) {
        yawMatrix(arr, n, x, h, z, 1, 0, k, k, k);
        balloons.setColorAt(n, col.set('#d8a030'));
        n++;
      }
      if (night > 0.05) lights.add(x, h + 0.4, z, 1, 0.7, 0.35, 0.5);
    }
    balloons.count = n;
    balloons.visible = n > 0;
    balloons.instanceMatrix.needsUpdate = true;
    if (balloons.instanceColor) balloons.instanceColor.needsUpdate = true;
    montgolfier.count = nm;
    montgolfier.visible = nm > 0;
    montgolfier.instanceMatrix.needsUpdate = true;
  }

  return {
    id: 'transport-paris',

    async init(c: CityContext) {
      ctx = c;
      lite = c.lite;
      const [roads, extent] = await Promise.all([c.data<RoadLine[]>('roads.json'), c.data<{ year: number; rings: LL[][] }[]>('extent.json')]);
      initTraffic(roads, extent);
      initFunicular();
      initRiver();
      if (import.meta.env.DEV) (window as unknown as { __parisTransport?: unknown }).__parisTransport = { ways, vehicles, snapYears, kindMesh, lights };
      c.root.add(lights.points);
    },

    setYear(y: number) {
      year = y;
    },

    update(t: number) {
      now = t;
      if (!ctx || !kindMesh.size) return;
      const night = ctx.night();
      lights.points.visible = night > 0.02;
      lights.begin();
      updateTraffic(t, night);
      updateFunicular(t, night);
      updateRiver(t, night);
      updateBalloons(t, night);
      lights.end();
    },

    moment(id: string) {
      // The opening ceremony: the parade sails, but the moments layer keeps the card (its fireworks) - never claim it.
      if (id === 'olympics-2024') paradeT0 = now;
      return false;
    },
  };
}

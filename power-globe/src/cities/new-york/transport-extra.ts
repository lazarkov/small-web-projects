import { Color, InstancedMesh, Mesh, type BufferGeometry } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import type { LL } from '../../city/layers/transport-data';
import { groundAt } from '../../city/ground';
import { Kit } from '../../city/layers/transport-build';
import { clamp, rng, WATER_Y, yawMatrix } from '../../city/layers/transport-common';
import { Smoke } from '../../city/layers/transport-fx';
import { Lights, litMaterial } from '../../city/layers/transport-mat';
import { Path, sample, type XZ } from '../../city/layers/transport-path';
import { nyShip } from './transport-ships';
import { vehicleGeometry, type VehicleType } from './transport-vehicles';
import * as L from './transport-lines';

/**
 * New York's own vehicles, beside the engine's transport layer: the ferries
 * (the periaugers of the 17th and 18th centuries, Fulton's steam ferries of
 * 1812-14, the side-wheelers, the railroads' ferries to Hoboken and Jersey
 * City until 1949-67, the Staten Island ferries - city-run from 1905,
 * orange from 1926 - the Governors, Ellis and Liberty Island boats, NY
 * Waterway from 1986 and the East River / NYC Ferry catamarans from 2011)
 * shuttling between their slips, the double-enders without turning; the
 * street traffic on the avenues - horse omnibuses and carts, the Fifth
 * Avenue double-deckers (1907-1953), motor cars, taxicabs (yellow from the
 * 1920s, all of them from 1967), buses, lorries - keeping right, two-way
 * until each avenue went one-way (1951-66); the Brooklyn Bridge's trains
 * (the cable railway 1883-1898, then the els' trains to 1944) and the
 * trolleys on its roadways (1898-1950), on the deck's own curve; the
 * Roosevelt Island Tramway (1976). Lights at night. Ferries stay at their
 * slips while Hurricane Sandy closes the harbour (29-31 October 2012).
 *
 * It acts out no card moment of its own (moment() returns false), so it may
 * stand anywhere in the layer list; it uses the transport layer's night and
 * scale uniforms, so keep the engine's transport() in the list too.
 */

// ------------------------------------------------------------------ ferries

interface FerryDef {
  route: LL[];
  /** [from, to, model] - what runs on it when. */
  eras: [number, number, string][];
  n: number;
  /** Units per second. */
  speed: number;
  /** Seconds at each slip. */
  dwell: number;
}

const FERRIES: FerryDef[] = [
  // Staten Island: sail ferries from the 1710s, Vanderbilt's steam ferries from 1817, the city's ferries from 1905.
  { route: L.F_SI, eras: [[1713, 1817.5, 'periauger'], [1817.5, 1905.8, 'sidewheel'], [1905.8, 1e4, 'siFerry']], n: 2, speed: 1.4, dwell: 30 },
  { route: L.F_GOV, eras: [[1880, 1e4, 'smallFerry']], n: 1, speed: 0.5, dwell: 45 },
  { route: L.F_LIBERTY, eras: [[1886.8, 1950, 'smallFerry'], [1950, 1e4, 'excursion']], n: 2, speed: 0.8, dwell: 40 },
  { route: L.F_ELLIS, eras: [[1892, 1954.9, 'smallFerry'], [1976.4, 1e4, 'excursion']], n: 1, speed: 0.7, dwell: 40 },
  // The Hudson: Hoboken (Stevens's Juliana, 1811; the Lackawanna's ferries to 1967), Paulus Hook / Jersey City (Fulton's 1812; the Pennsylvania's to 1949).
  { route: L.F_HOBOKEN, eras: [[1661, 1811, 'periauger'], [1811, 1880, 'sidewheel'], [1880, 1967.9, 'rrFerry'], [1989.8, 1e4, 'catamaran']], n: 2, speed: 1.0, dwell: 30 },
  { route: L.F_PAULUS, eras: [[1764, 1812.5, 'periauger'], [1812.5, 1880, 'sidewheel'], [1880, 1949.5, 'rrFerry'], [1986.8, 1e4, 'catamaran']], n: 2, speed: 0.8, dwell: 30 },
  // The East River: the Brooklyn ferry from the 1640s, Fulton's steam ferry (1814) to 1924; the South Ferry to Atlantic Avenue (1836-1933).
  { route: L.F_DUMBO, eras: [[1642, 1814.4, 'periauger'], [1814.4, 1924.1, 'sidewheel'], [2011.5, 1e4, 'catamaran']], n: 2, speed: 0.6, dwell: 30 },
  { route: L.F_SOUTH, eras: [[1836, 1880, 'sidewheel'], [1880, 1933, 'rrFerry'], [2017.4, 1e4, 'catamaran']], n: 1, speed: 0.6, dwell: 30 },
  // NY Waterway (1986) and the East River / NYC Ferry routes (2011, 2017).
  { route: L.F_HOB14, eras: [[1986.8, 1e4, 'catamaran']], n: 1, speed: 1.2, dwell: 25 },
  { route: L.F_IMPERIAL, eras: [[1986.8, 1e4, 'catamaran']], n: 1, speed: 1.2, dwell: 25 },
  { route: L.F_LIC, eras: [[2011.5, 1e4, 'catamaran']], n: 1, speed: 1.0, dwell: 25 },
  { route: L.F_WILLIAMSBURG, eras: [[2011.5, 1e4, 'catamaran']], n: 1, speed: 1.2, dwell: 25 },
  { route: L.F_CORLEARS, eras: [[2018.6, 1e4, 'catamaran']], n: 1, speed: 1.2, dwell: 25 },
  { route: L.F_BAYRIDGE, eras: [[2017.4, 1e4, 'catamaran']], n: 1, speed: 1.6, dwell: 25 },
  { route: L.F_SUNSET, eras: [[2017.4, 1e4, 'catamaran']], n: 1, speed: 1.6, dwell: 25 },
  { route: L.F_ROCKAWAY, eras: [[2017.4, 1e4, 'catamaran']], n: 2, speed: 2.0, dwell: 25 },
  { route: L.F_ASTORIA, eras: [[2017.6, 1e4, 'catamaran']], n: 1, speed: 1.0, dwell: 25 },
  { route: L.F_NAVY, eras: [[2017.6, 1e4, 'catamaran']], n: 1, speed: 1.4, dwell: 25 },
];

/** Double-ended ferries reverse at the slip without turning about. */
const DOUBLE = new Set(['sidewheel', 'rrFerry', 'siFerry', 'smallFerry']);
/** Steam (smoke) until: by model. */
const STEAM_UNTIL: Record<string, number> = { sidewheel: 1e4, rrFerry: 1967, siFerry: 1965, smallFerry: 1950 };
const FERRY_TYPES = ['periauger', 'sidewheel', 'rrFerry', 'siFerry', 'smallFerry', 'excursion', 'catamaran'];
/** Hurricane Sandy: the harbour closed. */
const SANDY: [number, number] = [2012.822, 2012.836];

/** The ferries' colours (instanceColor over white bodies): the Staten Island boats' maroon and white, orange from 1926. */
function ferryTint(type: string, y: number, out: Color): Color {
  if (type === 'siFerry') return y < 1926 ? out.set('#efe6d6') : out.set('#f0802a');
  if (type === 'rrFerry') return out.set('#e9e0cc');
  return out.set('#ffffff');
}

interface Ferry {
  def: FerryDef;
  path: Path;
  phase: number;
  smokeT: number;
}

// ------------------------------------------------------------------ street traffic

interface Avenue {
  line: LL[];
  /** Year it went one-way, and which way along the line (+1 as drawn, -1 against). */
  oneWay?: [number, 1 | -1];
  /** Fifth Avenue: the double-deckers. */
  fifth?: boolean;
  /** Broadway and Fifth: the horse omnibuses. */
  stages?: boolean;
  /** Brooklyn (a later start). */
  brooklyn?: boolean;
}

// The lines run south to north (avenues) and east to west (crosstown streets).
const AVENUES: Avenue[] = [
  { line: L.BROADWAY, oneWay: [1962, -1], stages: true },
  { line: L.FIFTH, oneWay: [1966.05, -1], fifth: true, stages: true },
  { line: L.MADISON, oneWay: [1966.05, 1] },
  { line: L.PARK },
  { line: L.LEX, oneWay: [1960, -1] },
  { line: L.THIRD_AVE, oneWay: [1960, 1] },
  { line: L.SECOND_AVE, oneWay: [1951.5, -1] },
  { line: L.FIRST, oneWay: [1951.5, 1] },
  { line: L.SIXTH_AVE, oneWay: [1963, 1] },
  { line: L.SEVENTH, oneWay: [1954, -1] },
  { line: L.EIGHTH, oneWay: [1954, 1] },
  { line: L.ST42 },
  { line: L.ST23 },
  { line: L.ST125 },
  { line: L.FLATBUSH, brooklyn: true },
];

interface Vehicle {
  ave: number;
  path: Path;
  /** Slot: two lanes each way while two-way (0-3), five lanes one way. */
  lane: number;
  s0: number;
  speed: number;
  share: number;
  pick: number;
  hue: number;
}

type Kind = Exclude<VehicleType, 'railcar' | 'trolley' | 'cabin'> | 'taxi';

/** The northern edge of the built city by year (latitude): streets beyond it are still farms. */
function builtTo(y: number, brooklyn: boolean): number {
  if (brooklyn) return y < 1860 ? 0 : y < 1890 ? 40.67 : 90;
  const P: [number, number][] = [[1790, 40.712], [1820, 40.725], [1840, 40.735], [1860, 40.76], [1880, 40.78], [1900, 40.83]];
  if (y >= 1900) return 90;
  let v = 0;
  for (const [a, lat] of P) if (y >= a) v = lat;
  return v;
}

const CAR_COLOURS: Record<string, string[]> = {
  early: ['#1a1a1a', '#1a1a1a', '#2a2e2a', '#3a2622', '#22263a', '#1a1a1a'],
  mid: ['#1a1a1a', '#2a3a4a', '#5a2a22', '#3a4a3a', '#8a8a86', '#1a1a1a', '#c8c0a8'],
  fifties: ['#e8e2d0', '#8ab0c8', '#c84a3a', '#2a3a5a', '#7aa08a', '#1a1a1a', '#e8c86a', '#d8d4cc'],
  modern: ['#f2f2f2', '#d0d2d4', '#1a1a1c', '#9aa0a6', '#8a1c1c', '#2a3e6a', '#5a5e62', '#3a4a3a'],
};

// ------------------------------------------------------------------ the Brooklyn Bridge

/**
 * The Brooklyn Bridge's deck (the same curve as the landmark's model,
 * landmarks-early-harbour.ts): metres above the water at s along the
 * bridge from midspan (Manhattan +s, Brooklyn -s).
 */
const BB = { centre: [-73.996345, 40.705686] as LL, heading: 136.3, half: 243, side: 283, anchor: 39, approachB: 296, approachM: 476 };
function deckY(s: number): number {
  const a = Math.abs(s);
  if (a <= BB.half) return 36 + 5 * (1 - (s / BB.half) ** 2);
  if (a <= BB.half + BB.side) return 36 - 9 * ((a - BB.half) / BB.side);
  if (a <= BB.half + BB.side + BB.anchor) return 27 - (a - BB.half - BB.side) / BB.anchor;
  const len = s < 0 ? BB.approachB : BB.approachM;
  return Math.max(3, 26 - 23 * ((a - BB.half - BB.side - BB.anchor) / len));
}
const BB_ENDS: [number, number] = [-(BB.half + BB.side + BB.anchor + BB.approachB) + 40, BB.half + BB.side + BB.anchor + BB.approachM - 60];

// ------------------------------------------------------------------ the Roosevelt Island Tramway

/** Cable heights (metres) at the OSM tramway's points: the 2nd Avenue station, the towers, the Roosevelt Island station. */
const TRAM_H = [20, 42, 76, 76, 16];
const TRAM_OPEN = 1976.38;

export function transportExtra(): CityLayer {
  let ctx: CityContext;
  let lite = false;
  let year = 2024;
  const s = sample();
  const col = new Color();
  const lights = new Lights(6000);
  const smoke = new Smoke(260);

  // Ferries.
  const ferries: Ferry[] = [];
  const ferryMesh = new Map<string, InstancedMesh>();
  const ferryInfo = new Map<string, { length: number; funnels: [number, number, number][] }>();

  // Traffic.
  const vehicles: Vehicle[] = [];
  const kindMesh = new Map<string, InstancedMesh>();
  const kindLen = new Map<string, number>();
  const avePaths: Path[] = [];

  // Bridge trains.
  let bbCars: InstancedMesh | null = null;
  let bbTrolleys: InstancedMesh | null = null;
  const bb = { ox: 0, oz: 0, zx: 0, zz: 0, xx: 0, xz: 0 };

  // Tramway.
  let tramFrame: Mesh | null = null;
  let cabins: InstancedMesh | null = null;
  let tramPath: { x: number[]; z: number[]; h: number[]; cum: number[]; len: number } | null = null;

  const instanced = (geo: BufferGeometry, key: string, n: number, shadows: boolean) => {
    const m = new InstancedMesh(geo, litMaterial(`ny-${key}`), Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = shadows && !lite;
    m.receiveShadow = !lite;
    m.count = 0;
    m.setColorAt(0, col.set('#ffffff'));
    ctx.root.add(m);
    return m;
  };
  const xzPath = (ll: LL[], step = 2) => new Path(ll.map(([lon, lat]) => ctx.toXZ(lon, lat) as XZ), false, step);

  function initFerries(): void {
    const r = rng(1817);
    const per = new Map<string, number>();
    for (const def of FERRIES) {
      if (def.route.length < 2) continue;
      const path = xzPath(def.route, 3);
      const n = Math.max(1, Math.round(def.n * (lite ? 0.5 : 1)));
      for (let i = 0; i < n; i++) {
        const T = 2 * (path.length / def.speed) + 2 * def.dwell;
        ferries.push({ def, path, phase: (i / n) * T + r() * 10, smokeT: r() });
      }
      for (const [, , type] of def.eras) per.set(type, (per.get(type) ?? 0) + n);
    }
    for (const type of FERRY_TYPES) {
      const n = per.get(type) ?? 0;
      if (!n) continue;
      const { geo, length, funnels } = nyShip(type);
      ferryMesh.set(type, instanced(geo, `ferry-${type}`, n, true));
      ferryInfo.set(type, { length, funnels });
    }
  }

  function initTraffic(): void {
    const r = rng(1907);
    const total = AVENUES.reduce((a, av) => a + lengthOf(av.line), 0);
    const N = lite ? 520 : 2400;
    AVENUES.forEach((av, ai) => {
      const path = xzPath(av.line, 2);
      avePaths.push(path);
      const n = Math.round((N * lengthOf(av.line)) / total);
      for (let i = 0; i < n; i++) {
        vehicles.push({ ave: ai, path, lane: Math.floor(r() * 4.999), s0: r() * path.length, speed: 0.75 + r() * 0.5, share: r(), pick: r(), hue: Math.floor(r() * 64) });
      }
    });
    const kinds: [Kind, VehicleType][] = [['car', 'car'], ['taxi', 'car'], ['bus', 'bus'], ['dd', 'dd'], ['truck', 'truck'], ['omnibus', 'omnibus'], ['wagon', 'wagon']];
    // Taxis share the car model, in their own mesh (their own colour each frame is cheaper as one more draw call).
    for (const [kind, type] of kinds) {
      const { geo, length } = vehicleGeometry(type);
      kindMesh.set(kind, instanced(geo, `veh-${kind}`, vehicles.length, kind === 'bus' || kind === 'dd' || kind === 'truck'));
      kindLen.set(kind, length);
    }
  }

  function initBridge(): void {
    const [cx, cz] = ctx.toXZ(BB.centre[0], BB.centre[1]);
    const h = (BB.heading * Math.PI) / 180;
    // local +z (toward Manhattan) and +x in the scene, as the landmark kit places it.
    bb.ox = cx;
    bb.oz = cz;
    bb.zx = -Math.sin(h);
    bb.zz = Math.cos(h);
    bb.xx = Math.cos(h);
    bb.xz = Math.sin(h);
    bbCars = instanced(vehicleGeometry('railcar').geo, 'bb-car', 2 * 2 * 5, true);
    bbTrolleys = instanced(vehicleGeometry('trolley').geo, 'bb-trolley', 6, true);
  }

  function initTramway(): void {
    const pts = L.TRAMWAY.map(([lon, lat]) => ctx.toXZ(lon, lat));
    const x = pts.map((p) => p[0]);
    const z = pts.map((p) => p[1]);
    const h = TRAM_H.map((m, i) => m / 10 + groundAt(x[i], z[i]));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]));
    tramPath = { x, z, h, cum, len: cum[cum.length - 1] };
    // Towers (steel, tapering), the two stations' sheds, two pairs of track ropes.
    const k = new Kit();
    const dx = x[x.length - 1] - x[0];
    const dz = z[z.length - 1] - z[0];
    const dl = Math.hypot(dx, dz) || 1;
    const ux = dx / dl;
    const uz = dz / dl;
    const ry = -Math.atan2(uz, ux);
    for (let i = 1; i < pts.length - 1; i++) {
      const g = groundAt(x[i], z[i]);
      const top = h[i];
      const tall = top - g;
      k.box(x[i], g + tall / 2, z[i], 0.9, tall, 2.0, 0x8a9096, 0, ry).box(x[i], top + 0.15, z[i], 0.7, 0.3, 2.6, 0x6a7076, 0, ry);
    }
    for (const i of [0, pts.length - 1]) {
      const g = groundAt(x[i], z[i]);
      k.box(x[i], g + (h[i] - g) / 2, z[i], 2.2, h[i] - g, 2.0, 0x9aa0a6, 0, ry).box(x[i], h[i] + 0.3, z[i], 2.6, 0.5, 2.6, 0x6a7076, 0, ry);
    }
    for (const side of [-0.55, 0.55]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const ax = x[i] + -uz * side;
        const az = z[i] + ux * side;
        const bx = x[i + 1] + -uz * side;
        const bz = z[i + 1] + ux * side;
        const len = Math.hypot(bx - ax, bz - az);
        const pitch = Math.atan2(h[i + 1] - h[i], len);
        k.box((ax + bx) / 2, (h[i] + h[i + 1]) / 2, (az + bz) / 2, Math.hypot(len, h[i + 1] - h[i]), 0.05, 0.05, 0x2a2a2a, 0, ry, pitch);
      }
    }
    tramFrame = new Mesh(k.build(), litMaterial('ny-tramway'));
    tramFrame.castShadow = !lite;
    tramFrame.receiveShadow = !lite;
    tramFrame.visible = false;
    ctx.root.add(tramFrame);
    cabins = instanced(vehicleGeometry('cabin').geo, 'tram-cabin', 2, true);
  }

  const lengthOf = (ll: LL[]) => {
    let a = 0;
    for (let i = 1; i < ll.length; i++) a += Math.hypot((ll[i][0] - ll[i - 1][0]) * 84330, (ll[i][1] - ll[i - 1][1]) * 111000);
    return a;
  };

  // ---------------------------------------------------------------- per frame

  function updateFerries(t: number, dt: number, night: number): void {
    const counts = new Map<string, number>();
    const closed = year >= SANDY[0] && year < SANDY[1];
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
      const run = Lp / f.def.speed;
      const dwell = f.def.dwell;
      const T = 2 * run + 2 * dwell;
      let tau = (((f.phase + t) % T) + T) % T;
      if (closed) tau = run + dwell * 0.5;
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
      // Ease in and out of the slips.
      path.at(clamp(q, 0.5, Lp - 0.5), s);
      let dx = s.dx;
      let dz = s.dz;
      const double = DOUBLE.has(type);
      if (!double) {
        if (!fwd) {
          dx = -dx;
          dz = -dz;
        }
        if (turn > 0) {
          // Turn about at the slip.
          const a = Math.PI * (0.5 - 0.5 * Math.cos(Math.PI * turn));
          const c = Math.cos(a);
          const sn = Math.sin(a);
          const ndx = dx * c - dz * sn;
          const ndz = dx * sn + dz * c;
          dx = ndx;
          dz = ndz;
        }
      }
      // Keep to the right of the route's centre line (going out and back).
      const off = (fwd ? 1 : -1) * 0.8;
      const px = s.x - s.dz * off;
      const pz = s.z + s.dx * off;
      const k = clamp((year - era[0]) * 4, 0.05, 1);
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, px, WATER_Y, pz, dx, dz, k, k, k);
      mesh.setColorAt(i, ferryTint(type, year, col));
      counts.set(type, i + 1);
      const fun = info.funnels;
      if (fun.length && year < (STEAM_UNTIL[type] ?? 0) && !closed) {
        f.smokeT -= dt;
        if (f.smokeT <= 0) {
          f.smokeT = lite ? 0.8 : 0.4;
          for (const fp of fun) smoke.emit(px + dx * fp[0] * k, WATER_Y + fp[1] * k, pz + dz * fp[0] * k, 0.3, 2.2, 8, 0.35, 0.35, 0.45);
        }
      }
      if (night > 0.05) {
        const len = info.length * k;
        lights.add(px, WATER_Y + len * 0.22, pz, 1, 0.9, 0.7, Math.min(2.2, len * 0.3));
        lights.add(px + dx * len * 0.45, WATER_Y + len * 0.1, pz + dz * len * 0.45, 1, 1, 0.95, 0.6);
      }
    }
    for (const [type, mesh] of ferryMesh) {
      mesh.count = counts.get(type) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateTraffic(t: number, night: number): void {
    const y = year;
    const horse = y < 1900 ? 1 : y < 1925 ? 1 - (y - 1900) / 25 : 0;
    // How busy the streets are, from the carts of the 1700s to the jams of the 1950s on.
    const density = y < 1700 ? 0 : y < 1800 ? 0.04 + ((y - 1700) / 100) * 0.08 : y < 1900 ? 0.12 + ((y - 1800) / 100) * 0.3 : y < 1950 ? 0.42 + ((y - 1900) / 50) * 0.5 : 0.92;
    const counts = new Map<string, number>();
    for (const k of kindMesh.keys()) counts.set(k, 0);
    const palette = y < 1930 ? CAR_COLOURS.early : y < 1950 ? CAR_COLOURS.mid : y < 1975 ? CAR_COLOURS.fifties : CAR_COLOURS.modern;
    const dimmed = y >= SANDY[0] && y < SANDY[1] ? 0.35 : 1;
    for (const v of vehicles) {
      if (v.share > density * dimmed) continue;
      const av = AVENUES[v.ave];
      const path = v.path;
      const Lp = path.length;
      const oneWay = av.oneWay && y >= av.oneWay[0] ? av.oneWay[1] : 0;
      // Lanes: two each way (right-hand traffic), or five one way.
      let dir: 1 | -1;
      let lane: number;
      if (oneWay) {
        dir = oneWay;
        lane = (v.lane - 2) * 0.33;
      } else {
        dir = v.lane % 2 ? 1 : -1;
        lane = v.lane < 2 ? 0.2 : 0.52;
      }
      const sp = (v.speed * (y < 1910 ? 0.35 : 1)) * (oneWay ? 1.1 : 1);
      const q = (((v.s0 + sp * t) % Lp) + Lp) % Lp;
      const sAt = dir > 0 ? q : Lp - q;
      path.at(sAt, s);
      const dx = s.dx * dir;
      const dz = s.dz * dir;
      // Right-hand side: right of heading (dx, dz) is (-dz, dx).
      const x = s.x - dz * lane;
      const z = s.z + dx * lane;
      const [, lat] = ctx.toLonLat(x, z);
      if (lat > builtTo(y, !!av.brooklyn)) continue;
      // What it is: by the year and the avenue.
      let kind: Kind;
      const p = v.pick;
      if (p < horse) kind = av.stages && y >= 1831 && y < (av.fifth ? 1907.5 : 1885) && p < horse * 0.35 ? 'omnibus' : 'wagon';
      else {
        const u = (p - horse) / (1 - horse || 1);
        const ddEra = av.fifth && y >= 1907.5 && y < 1953.5;
        const taxi = y < 1915 ? 0.06 : y < 1967 ? 0.22 : 0.42;
        if (u < (ddEra ? 0.16 : y >= 1920 ? 0.07 : 0)) kind = ddEra ? 'dd' : 'bus';
        else if (u < 0.2 + taxi && y >= 1907) kind = 'taxi';
        else if (u > 0.88 && y >= 1912) kind = 'truck';
        else kind = y >= 1903 ? 'car' : 'wagon';
      }
      const mesh = kindMesh.get(kind)!;
      const i = counts.get(kind)!;
      if (i >= mesh.instanceMatrix.count) continue;
      counts.set(kind, i + 1);
      const gy = groundAt(x, z) + 0.004;
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, gy, z, dx, dz, 1, 1, 1);
      switch (kind) {
        case 'car':
          col.set(palette[v.hue % palette.length]);
          break;
        case 'taxi':
          col.set(y < 1915 ? (v.hue % 2 ? '#7a2a22' : '#2a4a2e') : '#f0c020');
          break;
        case 'bus':
          col.set(y < 1962 ? '#3d6b4a' : y < 1990 ? '#e2e0d6' : '#eceef0');
          break;
        case 'dd':
          col.set('#2f5a3a');
          break;
        case 'truck':
          col.set(['#e8e4dc', '#3a5a8a', '#8a2a22', '#e8e4dc', '#4a5a3a'][v.hue % 5]);
          break;
        case 'omnibus':
          col.set(['#e0c890', '#d8b070', '#e8dcc0'][v.hue % 3]);
          break;
        default:
          col.set(['#a88a6a', '#8a6a4a', '#c8b898', '#6a5a4a'][v.hue % 4]);
      }
      mesh.setColorAt(i, col);
      if (night > 0.05) {
        const len = kindLen.get(kind) ?? 0.46;
        if (kind === 'omnibus' || kind === 'wagon') lights.add(x, gy + 0.2, z, 1, 0.75, 0.4, 0.35);
        else {
          lights.add(x + dx * len * 0.5, gy + 0.07, z + dz * len * 0.5, 1, 0.93, 0.78, 0.45);
          lights.add(x - dx * len * 0.5, gy + 0.08, z - dz * len * 0.5, 1, 0.12, 0.05, 0.35);
        }
      }
    }
    for (const [k, mesh] of kindMesh) {
      mesh.count = counts.get(k) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** A point on the Brooklyn Bridge: local x (metres across), s (metres along, Manhattan +), lift above the deck. */
  function onBridge(xm: number, sm: number): [number, number, number] {
    const x = bb.ox + (bb.xx * xm + bb.zx * sm) / 10;
    const z = bb.oz + (bb.xz * xm + bb.zz * sm) / 10;
    return [x, (deckY(sm) + 0.4) / 10, z];
  }

  function updateBridge(t: number, night: number): void {
    if (!bbCars || !bbTrolleys) return;
    const y = year;
    let nCars = 0;
    let nTrol = 0;
    const cars = bbCars.instanceMatrix.array as Float32Array;
    const trol = bbTrolleys.instanceMatrix.array as Float32Array;
    const [s0, s1] = BB_ENDS;
    const span = s1 - s0;
    if (y >= 1883.68 && y < 1944.2) {
      // The cable railway's trains (1883-1898), then the els' trains through to Park Row.
      const cable = y < 1898.5;
      const nCar = cable ? (y < 1887 ? 2 : 3) : lite ? 3 : 5;
      const carM = cable ? 14 : 15;
      const speed = cable ? 5 : 8;
      col.set(cable ? '#8a5a32' : '#3a4a34');
      for (const side of [1, -1]) {
        // side +1: toward Brooklyn on the track to its right.
        for (let k = 0; k < 2; k++) {
          const cycle = span + nCar * carM + 120;
          const head = ((((t * speed + k * cycle * 0.5 + (side > 0 ? 0 : cycle * 0.27)) % cycle) + cycle) % cycle) - 60;
          for (let c = 0; c < nCar; c++) {
            const d = head - c * (carM + 0.6);
            if (d < 0 || d > span) continue;
            const sm = side > 0 ? s1 - d : s0 + d;
            const ds = side > 0 ? -1 : 1;
            // Right-hand running: Brooklyn-bound trains (toward -s) on the track at local x +6.3.
            const xm = side > 0 ? 6.3 : -6.3;
            const a = onBridge(xm, sm - ds * 3);
            const b = onBridge(xm, sm + ds * 3);
            const ddx = b[0] - a[0];
            const ddz = b[2] - a[2];
            const l = Math.hypot(ddx, ddz) || 1;
            const m = onBridge(xm, sm);
            if (nCars < bbCars.instanceMatrix.count) {
              yawMatrix(cars, nCars, m[0], m[1], m[2], ddx / l, ddz / l, carM / 13.4, 1, 1);
              bbCars.setColorAt(nCars, col);
              nCars++;
            }
            if (night > 0.05) lights.add(m[0], m[1] + 0.25, m[2], 1, 0.82, 0.55, 0.7);
          }
        }
      }
    }
    if (y >= 1898.5 && y < 1950.25) {
      // The trolleys on the roadways (1898-1950).
      col.set('#7a2a22');
      for (const side of [1, -1]) {
        for (let k = 0; k < (lite ? 1 : 3); k++) {
          const cycle = span + 140;
          const d = ((((t * 4 + k * (cycle / 3) + (side > 0 ? 0 : 90)) % cycle) + cycle) % cycle) - 70;
          if (d < 0 || d > span) continue;
          const sm = side > 0 ? s1 - d : s0 + d;
          const ds = side > 0 ? -1 : 1;
          const xm = side > 0 ? 10.2 : -10.2;
          const a = onBridge(xm, sm - ds * 3);
          const b = onBridge(xm, sm + ds * 3);
          const ddx = b[0] - a[0];
          const ddz = b[2] - a[2];
          const l = Math.hypot(ddx, ddz) || 1;
          const m = onBridge(xm, sm);
          if (nTrol < bbTrolleys.instanceMatrix.count) {
            yawMatrix(trol, nTrol, m[0], m[1], m[2], ddx / l, ddz / l, 1, 1, 1);
            bbTrolleys.setColorAt(nTrol, col);
            nTrol++;
          }
          if (night > 0.05) lights.add(m[0], m[1] + 0.25, m[2], 1, 0.85, 0.6, 0.6);
        }
      }
    }
    for (const [mesh, n] of [[bbCars, nCars], [bbTrolleys, nTrol]] as const) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateTramway(t: number, night: number): void {
    if (!tramFrame || !cabins || !tramPath) return;
    // The towers rise through 1975 and the cabins run from May 1976.
    const k = clamp((year - 1975.0) / 1.2, 0, 1);
    tramFrame.visible = k > 0;
    tramFrame.scale.set(1, k || 1e-3, 1);
    cabins.count = 0;
    if (year < TRAM_OPEN) return;
    const P = tramPath;
    const run = 130;
    const dwell = 25;
    const T = 2 * (run + dwell);
    const arr = cabins.instanceMatrix.array as Float32Array;
    col.set('#c8282a');
    const ux = (P.x[P.x.length - 1] - P.x[0]) / P.len;
    const uz = (P.z[P.z.length - 1] - P.z[0]) / P.len;
    for (let c = 0; c < 2; c++) {
      const tau = (((t + c * (run + dwell)) % T) + T) % T;
      let u = tau < run ? tau / run : tau < run + dwell ? 1 : tau < 2 * run + dwell ? 1 - (tau - run - dwell) / run : 0;
      u = 0.5 - 0.5 * Math.cos(Math.PI * u);
      const d = u * P.len;
      let i = 0;
      while (i < P.cum.length - 2 && P.cum[i + 1] < d) i++;
      const f = (d - P.cum[i]) / (P.cum[i + 1] - P.cum[i] || 1);
      const side = c === 0 ? 0.55 : -0.55;
      const x = P.x[i] + (P.x[i + 1] - P.x[i]) * f - uz * side;
      const z = P.z[i] + (P.z[i + 1] - P.z[i]) * f + ux * side;
      const h = P.h[i] + (P.h[i + 1] - P.h[i]) * f;
      yawMatrix(arr, c, x, h, z, ux, uz, 1, 1, 1);
      cabins.setColorAt(c, col);
      if (night > 0.05) lights.add(x, h - 0.6, z, 1, 0.9, 0.75, 0.9);
    }
    cabins.count = 2;
    cabins.instanceMatrix.needsUpdate = true;
    if (cabins.instanceColor) cabins.instanceColor.needsUpdate = true;
  }

  return {
    id: 'transport-new-york',

    init(c: CityContext) {
      ctx = c;
      lite = c.lite;
      initFerries();
      initTraffic();
      initBridge();
      initTramway();
      c.root.add(smoke.mesh, lights.points);
    },

    setYear(y: number) {
      year = y;
    },

    update(t: number, dt: number) {
      const night = ctx.night();
      lights.points.visible = night > 0.02;
      lights.begin();
      updateFerries(t, dt, night);
      updateTraffic(t, night);
      updateBridge(t, night);
      updateTramway(t, night);
      lights.end();
      smoke.update(dt);
    },

    moment() {
      return false;
    },
  };
}

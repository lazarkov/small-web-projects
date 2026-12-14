import { Color, InstancedMesh, type BufferGeometry } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import type { LL, RoadLine } from '../../city/layers/transport-data';
import { groundAt } from '../../city/ground';
import { isLand } from '../../city/layers/land';
import { joinPieces, type Piece } from '../../city/layers/transport-chain';
import { clamp, rng, WATER_Y, yawMatrix } from '../../city/layers/transport-common';
import { Lights, litMaterial } from '../../city/layers/transport-mat';
import { Path, sample, type XZ } from '../../city/layers/transport-path';
import { laShip } from './transport-ships';
import { VEHICLE_TYPES, vehicleGeometry, type VehicleType } from './transport-vehicles';
import { BATTLE_FLEET, TERMINAL_FERRY } from './transport-data';

/**
 * Los Angeles's own vehicles, beside the engine's transport layer (which
 * draws the railways and their trains, the freeways and their traffic, the
 * harbour's ships and the airports' aircraft from CityConfig.transport):
 *
 * - The street traffic on roads.json's arterials and old roads, each from its
 *   opening year and only where the city is built up that year (extent.json):
 *   the ox carts (carretas) of the pueblo and the ranchos, the horse wagons and
 *   buggies of the American town, then the motor cars that made Los Angeles -
 *   the tall Model T era of 1905-1930 (the city had more cars per head than
 *   anywhere by the 1920s), the rounded sedans of the 1930s-40s, the long finned
 *   cars of the 1950s-60s, today's cars and SUVs, lorries; the double-deck buses
 *   of Wilshire Boulevard (1920s-40s), city buses in their operators' colours.
 *   Keeping right; headlights and tail lights at night. The traffic stops for
 *   the shaking of the 'northridge-1994' moment (watched, not claimed).
 * - The San Pedro - Terminal Island ferry shuttling across the Main Channel
 *   (from the early 1900s until the Vincent Thomas Bridge, November 1963), a
 *   double-ender that never turns about.
 * - The Battle Fleet's battleships at anchor in the outer harbour and off Long
 *   Beach (August 1919 - spring 1940), swinging slowly at their moorings, lit
 *   at night.
 *
 * It claims no card moment (moment() returns false). Put it after the
 * engine's transport() in the layer list: it uses that layer's night and
 * scale uniforms.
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
  /** Wilshire Boulevard: its double-deck buses. */
  wilshire: boolean;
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

const SHADOWED = new Set<VehicleType>(['deck', 'bus', 'truck']);

const CAR_COLOURS: Record<string, string[]> = {
  // Black above all, and the dark greens, blues and maroons of the 1910s-20s.
  early: ['#141414', '#141414', '#1a1a1a', '#22301f', '#1e2434', '#3a1c1a', '#141414'],
  // The 1930s-40s: darker paints, two-tones, the first pastels.
  mid: ['#1a1a1a', '#2a3a4a', '#4a2a24', '#3a4a3a', '#6a6a62', '#8a7a5a', '#1a1a1a', '#2a2e3a'],
  // The 1950s-60s: two-tone pastels, turquoise, coral, cream, red and white.
  postwar: ['#7ac8c0', '#e88a7a', '#e8e2cc', '#c83a32', '#f2f2ee', '#6a9ad0', '#2a2a2a', '#d8c070', '#5a8a5a', '#8a2a3a'],
  // Today: white, silver, black and grey, a few reds and blues.
  modern: ['#f2f2f0', '#f2f2f0', '#c8cacc', '#b8bcc0', '#1a1a1c', '#1a1a1c', '#6a6e72', '#7a1c1c', '#2a3e6a', '#e8e4dc'],
};
const CARRETA_COLOURS = ['#8a6a48', '#7a5a3a', '#9a7a56'];
const WAGON_COLOURS = ['#a88a6a', '#3a2a22', '#6a4a32', '#2a2a2a', '#c8b898'];
const TRUCK_COLOURS = ['#e8e4dc', '#3a5a8a', '#8a2a22', '#e8e4dc', '#4a5a3a', '#d8b040'];
/** The double-deckers (painted in their operator's colours; here a deep green over cream). */
const DECK_GREEN = '#2f5a3a';

/** A city bus's colours by year: Los Angeles Railway and Transit Lines, the MTA, the RTD, Metro. */
function busColour(y: number, hue: number): string {
  if (y < 1945) return '#c8a032';
  if (y < 1958) return '#d4aa30';
  if (y < 1964.8) return '#5a8a5a';
  if (y < 2000) return '#ece8dc';
  return hue % 4 ? '#e2632a' : '#b8262a';
}

/** How busy the streets are (0-1). */
function density(y: number): number {
  if (y < 1781) return 0;
  // The pueblo's few streets are short: a larger share of its vehicles so the carts are seen at all.
  if (y < 1850) return 0.08 + ((y - 1781) / 69) * 0.04;
  if (y < 1885) return 0.12 + ((y - 1850) / 35) * 0.04;
  if (y < 1905) return 0.16 + ((y - 1885) / 20) * 0.04;
  if (y < 1930) return 0.2 + ((y - 1905) / 25) * 0.45;
  if (y < 1960) return 0.65 + ((y - 1930) / 30) * 0.3;
  return 0.95;
}

/** The quake's shaking stops the traffic: [moment, seconds]. */
const HALTS: Record<string, number> = { 'northridge-1994': 40 };

export function transportExtra(): CityLayer {
  let ctx: CityContext;
  let lite = false;
  let year = 2024;
  let ready = false;
  const s = sample();
  const col = new Color();
  let lights: Lights;

  const instanced = (geo: BufferGeometry, key: string, n: number, shadows: boolean) => {
    const m = new InstancedMesh(geo, litMaterial(`la-${key}`), Math.max(1, n));
    m.name = `la-${key}`;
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
  const kindMesh = new Map<VehicleType, InstancedMesh>();
  const kindLen = new Map<VehicleType, number>();
  let snapYears: number[] = [];
  let clock = 0;
  let haltUntil = -1;
  let now = 0;

  // The ferry and the fleet.
  let ferryMesh: InstancedMesh | null = null;
  let ferryPath: Path | null = null;
  let ferryLen = 4.6;
  let fleetMesh: InstancedMesh | null = null;
  const moorings: { x: number; z: number; a: number; seed: number }[] = [];
  let fleetLen = 19;

  // ---------------------------------------------------------------- init

  function initTraffic(roads: RoadLine[] | null, extent: { year: number; rings: LL[][] }[] | null): void {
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
        for (const { r, box } of rs) {
          if (lon >= box[0] && lon <= box[2] && lat >= box[1] && lat <= box[3] && inside(lon, lat, r)) {
            m |= 1 << i;
            break;
          }
        }
      });
      return m;
    };

    const addWay = (pieces: { pts: XZ[]; opened: number }[], wilshire: boolean) => {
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
      let dry = 1;
      for (let q = 0; q < n; q++) {
        const d = (q / (L || 1)) * acc;
        while (mi < marks.length - 1 && marks[mi + 1].at <= d) mi++;
        from[q] = marks[mi].opened;
        path.at(Math.min(q, L), s);
        if (q % 4 === 0) {
          mask = builtMask(s.x, s.z);
          dry = isLand(s.x, s.z, 1e4) ? 0 : 1;
        }
        built[q] = mask;
        wet[q] = dry;
      }
      ways.push({ path, from, built, wet, wilshire });
    };

    // roads.json's arterials, street by street, joined end to end.
    const byName = new Map<string, Piece[]>();
    for (const r of roads ?? []) {
      if (r.kind !== 'arterial' || !r.line || r.line.length < 2 || (r as { tunnel?: boolean }).tunnel || (r as { elevated?: boolean }).elevated) continue;
      const key = r.name ?? '';
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key)!.push({ pts: xz(r.line), opened: r.opened ?? -1e4, closed: 1e4, elevated: false });
    }
    for (const [name, pieces] of byName) {
      const wil = /Wilshire/i.test(name);
      for (const chain of joinPieces(pieces)) addWay(chain.map((c) => ({ pts: c.pts, opened: c.opened })), wil);
    }

    // The vehicles, shared out by length - more downtown and in Hollywood, fewer out in the basin.
    const r = rng(1781);
    const [ox, oz] = ctx.toXZ(ctx.city.origin[0], ctx.city.origin[1]);
    const [hx, hz] = ctx.toXZ(-118.33, 34.1);
    const weight = (w: Way) => {
      w.path.at(w.path.length / 2, s);
      const d = Math.min(Math.hypot(s.x - ox, s.z - oz), Math.hypot(s.x - hx, s.z - hz) * 1.4);
      return w.path.length * (d < 250 ? 6 : d < 600 ? 3 : d < 1200 ? 1.4 : d < 2200 ? 0.8 : 0.4) * (w.wilshire ? 1.5 : 1);
    };
    const ws = ways.map(weight);
    const total = ws.reduce((a, b) => a + b, 0) || 1;
    const N = lite ? 2200 : 9000;
    ways.forEach((w, i) => {
      const n = Math.round((N * ws[i]) / total);
      for (let k = 0; k < n; k++) vehicles.push({ way: w, lane: Math.floor(r() * 3.999), s0: r() * w.path.length, speed: 0.75 + r() * 0.5, share: r(), pick: r(), hue: Math.floor(r() * 64) });
    });
    const nWil = vehicles.filter((v) => v.way.wilshire).length;
    for (const kind of VEHICLE_TYPES) {
      const { geo, length } = vehicleGeometry(kind);
      const cap = kind === 'deck' ? Math.ceil(nWil * 0.25) + 2 : kind === 'bus' || kind === 'truck' ? Math.ceil(vehicles.length * 0.2) + 4 : vehicles.length;
      kindMesh.set(kind, instanced(geo, `veh-${kind}`, cap, SHADOWED.has(kind)));
      kindLen.set(kind, length);
    }
  }

  function initHarbour(): void {
    const f = laShip('ferryboat');
    ferryPath = new Path(xz(TERMINAL_FERRY.route), false, 1);
    ferryLen = f.length;
    ferryMesh = instanced(f.geo, 'ferryboat', 2, true);
    const b = laShip('battleship');
    fleetLen = b.length;
    const r = rng(1919);
    const list = lite ? BATTLE_FLEET.moorings.filter((_, i) => i % 2 === 0) : BATTLE_FLEET.moorings;
    for (const [lon, lat, hdg] of list) {
      const [x, z] = ctx.toXZ(lon, lat);
      moorings.push({ x, z, a: (hdg * Math.PI) / 180, seed: r() * 100 });
    }
    fleetMesh = instanced(b.geo, 'battleship', moorings.length, true);
  }

  // ---------------------------------------------------------------- per frame

  function kindFor(v: Vehicle, y: number, horse: number, ox: number): VehicleType {
    const p = v.pick;
    if (p >= 1 - horse) {
      const u = (p - (1 - horse)) / (horse || 1);
      return u < ox ? 'carreta' : 'wagon';
    }
    const u = p / (1 - horse || 1);
    if (v.way.wilshire && y >= 1923 && y < 1946 && u < 0.14) return 'deck';
    if (y >= 1925 && u < (y < 1950 ? 0.06 : 0.07)) return 'bus';
    if (y >= 1912 && u > (y < 1950 ? 0.9 : 0.88)) return 'truck';
    // The car of its time, with older ones lingering a few years.
    const age = (v.hue / 64) * 7;
    const made = y - age;
    if (made < 1931) return 'modelT';
    if (made < 1955) return 'sedan';
    if (made < 1977) return 'finned';
    if (y >= 1992 && u > 0.62) return 'suv';
    return 'car';
  }

  function updateTraffic(night: number): void {
    const y = year;
    let si = -1;
    for (let i = 0; i < snapYears.length; i++) if (snapYears[i] <= y) si = i;
    if (si < 0 && snapYears.length) si = 0;
    // Horses and oxen give way to motor cars between 1905 and 1925.
    const horse = y < 1905 ? 1 : y < 1925 ? 1 - (y - 1905) / 20 : 0;
    // The carretas of the pueblo and the ranchos, giving way to wagons after 1850.
    const ox = y < 1850 ? 0.8 : y < 1880 ? 0.8 * (1 - (y - 1850) / 30) : 0;
    const dens = density(y);
    const counts = new Map<VehicleType, number>();
    for (const k of VEHICLE_TYPES) counts.set(k, 0);
    // Lights only near the camera: the buffer is finite, and far ones are below a pixel anyway.
    const cam = ctx.camera.position;
    const reach = Math.max(250, cam.y * 4);
    const reach2 = reach * reach;
    const palette = y < 1930 ? CAR_COLOURS.early : y < 1950 ? CAR_COLOURS.mid : y < 1975 ? CAR_COLOURS.postwar : CAR_COLOURS.modern;
    for (const v of vehicles) {
      if (v.share > dens) continue;
      const w = v.way;
      const L = w.path.length;
      // Two lanes each way; keep right.
      const dir: 1 | -1 = v.lane % 2 ? 1 : -1;
      const lane = v.lane < 2 ? 0.24 : 0.55;
      const sp = v.speed * (horse > 0.5 ? 0.35 : 1);
      const q = (((v.s0 + sp * clock) % L) + L) % L;
      const sAt = dir > 0 ? q : L - q;
      const k = Math.min(w.from.length - 1, Math.round(sAt));
      if (y < w.from[k] || w.wet[k] || (si >= 0 && !((w.built[k] >> si) & 1))) continue;
      const kind = kindFor(v, y, horse, ox);
      const mesh = kindMesh.get(kind)!;
      const i = counts.get(kind)!;
      if (i >= mesh.instanceMatrix.count) continue;
      w.path.at(sAt, s);
      const dx = s.dx * dir;
      const dz = s.dz * dir;
      // Right of the heading (dx, dz) is (-dz, dx).
      const x = s.x - dz * lane;
      const z = s.z + dx * lane;
      // Shrink in at the ends of a street rather than pop.
      const e = clamp(Math.min(sAt, L - sAt) / 3, 0, 1);
      if (e <= 0.02) continue;
      counts.set(kind, i + 1);
      const gy = groundAt(x, z) + 0.004;
      yawMatrix(mesh.instanceMatrix.array as Float32Array, i, x, gy, z, dx, dz, e, e, e);
      switch (kind) {
        case 'carreta':
          col.set(CARRETA_COLOURS[v.hue % CARRETA_COLOURS.length]);
          break;
        case 'wagon':
          col.set(WAGON_COLOURS[v.hue % WAGON_COLOURS.length]);
          break;
        case 'deck':
          col.set(DECK_GREEN);
          break;
        case 'bus':
          col.set(busColour(y, v.hue));
          break;
        case 'truck':
          col.set(TRUCK_COLOURS[v.hue % TRUCK_COLOURS.length]);
          break;
        default:
          col.set(palette[v.hue % palette.length]);
      }
      mesh.setColorAt(i, col);
      if (night > 0.05 && (x - cam.x) ** 2 + (z - cam.z) ** 2 < reach2) {
        const len = (kindLen.get(kind) ?? 0.46) * e;
        if (kind === 'carreta' || kind === 'wagon') {
          if (v.hue % 3 === 0) lights.add(x, gy + 0.2, z, 1, 0.75, 0.4, 0.5);
        } else {
          lights.add(x + dx * len * 0.55, gy + 0.08, z + dz * len * 0.55, 1, 0.93, 0.78, 0.95);
          lights.add(x - dx * len * 0.55, gy + 0.09, z - dz * len * 0.55, 1, 0.12, 0.05, 0.6);
          if (kind === 'bus' || kind === 'deck') lights.add(x, gy + 0.3, z, 1, 0.9, 0.7, 0.8);
        }
      }
    }
    for (const [k, mesh] of kindMesh) finish(mesh, counts.get(k) ?? 0);
  }

  function updateHarbour(t: number, night: number): void {
    // The Terminal Island ferry: two boats, out and back without turning.
    if (ferryMesh && ferryPath) {
      let n = 0;
      const { from, to } = TERMINAL_FERRY;
      if (year >= from && year < to) {
        const P = ferryPath;
        const Lp = P.length;
        const speed = 0.22;
        const dwell = 35;
        const run = Lp / speed;
        const T = 2 * run + 2 * dwell;
        const k = clamp(Math.min((year - from) * 4, (to - year) * 4), 0.05, 1);
        for (let b = 0; b < (lite ? 1 : 2); b++) {
          const tau = (((t + b * (T / 2)) % T) + T) % T;
          let q: number;
          if (tau < run) q = (tau / run) * Lp;
          else if (tau < run + dwell) q = Lp;
          else if (tau < 2 * run + dwell) q = Lp - ((tau - run - dwell) / run) * Lp;
          else q = 0;
          // Ease into and out of the slips.
          const u = q / Lp;
          q = Lp * (u * u * (3 - 2 * u));
          P.at(clamp(q, 0.2, Lp - 0.2), s);
          // Side by side when they pass: each keeps to its right of the line.
          const side = b ? 1.2 : -1.2;
          const x = s.x - s.dz * side;
          const z = s.z + s.dx * side;
          yawMatrix(ferryMesh.instanceMatrix.array as Float32Array, n++, x, WATER_Y, z, s.dx, s.dz, k, k, k);
          if (night > 0.05) {
            lights.add(x, WATER_Y + 0.6 * k, z, 1, 0.88, 0.65, 1.2 * k);
            lights.add(x + s.dx * ferryLen * 0.45, WATER_Y + 0.4, z + s.dz * ferryLen * 0.45, 1, 1, 0.95, 0.5);
          }
        }
      }
      finish(ferryMesh, n);
    }
    // The Battle Fleet at anchor, swinging slowly to the wind and the tide.
    if (fleetMesh) {
      let n = 0;
      const { from, to } = BATTLE_FLEET;
      if (year >= from && year < to) {
        const k = clamp(Math.min((year - from) * 3, (to - year) * 3), 0.05, 1);
        for (const m of moorings) {
          const a = m.a + Math.sin(t * 0.004 + m.seed) * 0.12;
          // Compass heading a: east is sin a, north (-z) is cos a.
          const dx = Math.sin(a);
          const dz = -Math.cos(a);
          yawMatrix(fleetMesh.instanceMatrix.array as Float32Array, n++, m.x, WATER_Y, m.z, dx, dz, k, k, k);
          if (night > 0.05) {
            lights.add(m.x, WATER_Y + 1.2 * k, m.z, 1, 0.85, 0.6, 1.6 * k);
            lights.add(m.x + dx * fleetLen * 0.45, WATER_Y + 1.0 * k, m.z + dz * fleetLen * 0.45, 1, 0.95, 0.85, 0.7 * k);
            lights.add(m.x - dx * fleetLen * 0.45, WATER_Y + 0.9 * k, m.z - dz * fleetLen * 0.45, 1, 0.95, 0.85, 0.7 * k);
            lights.add(m.x + dx * 2.6, WATER_Y + 4.4 * k, m.z + dz * 2.6, 1, 1, 0.9, 0.6 * k);
          }
        }
      }
      finish(fleetMesh, n);
    }
  }

  return {
    id: 'transport-los-angeles',

    async init(c: CityContext) {
      ctx = c;
      lite = c.lite;
      lights = new Lights(lite ? 3500 : 11000);
      const [roads, extent] = await Promise.all([
        c.data<RoadLine[]>('roads.json'),
        c.data<{ year: number; rings: LL[][] }[]>('extent.json'),
      ]);
      initTraffic(roads, extent);
      initHarbour();
      c.root.add(lights.points);
      ready = true;
      this.setYear(c.year());
    },

    setYear(y: number) {
      year = y;
    },

    update(t: number, dt: number) {
      if (!ready) return;
      now = t;
      if (t >= haltUntil) clock += dt;
      const night = ctx.night();
      lights.points.visible = night > 0.02;
      lights.begin();
      updateTraffic(night);
      updateHarbour(t, night);
      lights.end();
    },

    moment(id: string) {
      // The quake halts the traffic (the moments layer acts it out).
      const halt = HALTS[id];
      if (halt) haltUntil = now + halt;
      return false;
    },
  };
}

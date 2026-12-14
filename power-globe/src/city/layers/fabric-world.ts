/**
 * The city fabric's picture of the ground: where and when the city is built
 * (extent.json, smoothed into a year-of-first-building per 50 m cell, growing
 * outward from the older city between the snapshots), where it never can be
 * (water, rivers, parks), when the land itself was made (reclaim.json), the
 * areas each disaster destroyed (destruction.json), the main roads and
 * railways to keep clear, the towers' footprints and the landmarks' ground.
 * All in scene units (10 m), as rasters and spatial hashes for fast lookups.
 * What to keep clear and how wide, and the fallbacks until the data files
 * exist, come from the city's FabricStyle.
 */
import { BOUNDS, toXZ } from '../geo';
import type { CityContext } from '../types';
import { isLand } from './land';
import { fallbackExtent, fallbackLand, splitReclaim, type Extent, type LandData, type Reclaim, type Ring } from './land-data';
import { loadTowers, type Tower } from './towers-data';
import { reservedGround } from '../current';
import { NEVER } from './fabric-const';
import type { FabricStyle } from './fabric-style';

export interface Destruction {
  id: string;
  year: number;
  rebuilt: number;
  rings: Ring[];
}
interface Rail {
  name?: string;
  kind: string;
  opened: number | null;
  closed?: number | null;
  line: [number, number][];
}
interface Road {
  kind: string;
  opened: number | null;
  line: [number, number][];
}

/** A kept-clear strip: segment a-b, half width (units), from year (lots older than it end then). */
interface Seg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  hw: number;
  from: number;
  road: boolean;
}

export { NEVER };

/** Half-widths kept clear (metres) by rail / road kind when the style says nothing. */
const CLEAR_RAIL: Record<string, number> = { subway: 0, tram: 0, monorail: 8, default: 13 };
const CLEAR_ROAD: Record<string, number> = { expressway: 14, default: 15 };

/** A grid over BOUNDS. */
export class Grid {
  readonly x0: number;
  readonly z0: number;
  readonly nx: number;
  readonly nz: number;
  constructor(readonly cell: number) {
    const [x0, z1] = toXZ(BOUNDS[0], BOUNDS[1]);
    const [x1, z0] = toXZ(BOUNDS[2], BOUNDS[3]);
    this.x0 = x0;
    this.z0 = z0;
    this.nx = Math.ceil((x1 - x0) / cell);
    this.nz = Math.ceil((z1 - z0) / cell);
  }
  index(x: number, z: number): number {
    const i = Math.floor((x - this.x0) / this.cell);
    const j = Math.floor((z - this.z0) / this.cell);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return -1;
    return j * this.nx + i;
  }
  /** Even-odd fill of a set of rings (scene coords): fn(cell index) for each cell centre inside. */
  fill(rings: [number, number][][], fn: (k: number) => void): void {
    let zmin = Infinity, zmax = -Infinity;
    for (const r of rings) for (const p of r) {
      if (p[1] < zmin) zmin = p[1];
      if (p[1] > zmax) zmax = p[1];
    }
    const j0 = Math.max(0, Math.floor((zmin - this.z0) / this.cell));
    const j1 = Math.min(this.nz - 1, Math.ceil((zmax - this.z0) / this.cell));
    const xs: number[] = [];
    for (let j = j0; j <= j1; j++) {
      const zc = this.z0 + (j + 0.5) * this.cell;
      xs.length = 0;
      for (const r of rings) {
        for (let k = 0, n = r.length; k < n; k++) {
          const a = r[k], b = r[(k + 1) % n];
          if ((a[1] <= zc) !== (b[1] <= zc)) xs.push(a[0] + ((zc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - this.x0) / this.cell - 0.5));
        const i1 = Math.min(this.nx - 1, Math.floor((xs[k + 1] - this.x0) / this.cell - 0.5));
        for (let i = i0; i <= i1; i++) fn(j * this.nx + i);
      }
    }
  }
  /** Cells within hw of the segment (walked along it, so long diagonals stay cheap). */
  stroke(ax: number, az: number, bx: number, bz: number, hw: number, fn: (k: number) => void): void {
    const c = this.cell;
    const len = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(len / (c * 0.7)));
    const r = Math.ceil((hw + c * 0.35) / c);
    const r2 = (hw + c * 0.35) ** 2;
    for (let s = 0; s <= steps; s++) {
      const px = ax + ((bx - ax) * s) / steps, pz = az + ((bz - az) * s) / steps;
      const ci = Math.floor((px - this.x0) / c), cj = Math.floor((pz - this.z0) / c);
      for (let j = cj - r; j <= cj + r; j++) {
        if (j < 0 || j >= this.nz) continue;
        for (let i = ci - r; i <= ci + r; i++) {
          if (i < 0 || i >= this.nx) continue;
          const x = this.x0 + (i + 0.5) * c - px, z = this.z0 + (j + 0.5) * c - pz;
          if (x * x + z * z <= r2) fn(j * this.nx + i);
        }
      }
    }
  }
}

export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

function hash2(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Two-pass chamfer distance (in cells) from the cells where src is true, inside the rect. */
function chamfer(src: (k: number) => boolean, nx: number, i0: number, i1: number, j0: number, j1: number, out: Float32Array): void {
  const D = 1.4142;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out[j * nx + i] = src(j * nx + i) ? 0 : 1e9;
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      const k = j * nx + i;
      let v = out[k];
      if (i > i0) v = Math.min(v, out[k - 1] + 1);
      if (j > j0) {
        v = Math.min(v, out[k - nx] + 1);
        if (i > i0) v = Math.min(v, out[k - nx - 1] + D);
        if (i < i1) v = Math.min(v, out[k - nx + 1] + D);
      }
      out[k] = v;
    }
  for (let j = j1; j >= j0; j--)
    for (let i = i1; i >= i0; i--) {
      const k = j * nx + i;
      let v = out[k];
      if (i < i1) v = Math.min(v, out[k + 1] + 1);
      if (j < j1) {
        v = Math.min(v, out[k + nx] + 1);
        if (i < i1) v = Math.min(v, out[k + nx + 1] + D);
        if (i > i0) v = Math.min(v, out[k + nx - 1] + D);
      }
      out[k] = v;
    }
}

export class FabricWorld {
  /** Fine grid (25 m; 50 m when lite): land year, flags, roads. */
  readonly fine: Grid;
  /** 0: always land; a year: reclaimed then; 65535: water. */
  readonly landYear: Uint16Array;
  /** bit 0 park, bit 1 river/water body, bit 2 main road, bit 3 railway. */
  readonly flags: Uint8Array;
  /** Year the road/rail at this cell opened (0 if none). */
  readonly wayYear: Uint16Array;
  /** Coarse grid (50 m / 100 m): the year the city first builds here. */
  readonly coarse: Grid;
  readonly birth: Float32Array;
  /** Per coarse cell, a bit per destruction. */
  readonly destBits: Uint8Array;
  readonly destructions: Destruction[];
  readonly reserved: { x: number; z: number; r: number; from: number; to: number }[] = [];
  private readonly segHash = new Map<number, Seg[]>();
  private readonly towerHash = new Map<number, { t: Tower; x0: number; z0: number; x1: number; z1: number }[]>();
  private static HC = 5;
  private static TC = 20;

  private constructor(lite: boolean, land: LandData, reclaim: Reclaim[], extent: Extent[], destr: Destruction[], rail: Rail[], roads: Road[], towers: Tower[], style: FabricStyle) {
    const P = (r: Ring) => r.map(([lon, lat]) => toXZ(lon, lat));
    this.fine = new Grid(lite ? 5 : 2.5);
    this.coarse = new Grid(lite ? 10 : 5);
    const nf = this.fine.nx * this.fine.nz;
    this.landYear = new Uint16Array(nf).fill(65535);
    this.flags = new Uint8Array(nf);
    this.wayYear = new Uint16Array(nf);
    const ly = this.landYear;
    this.fine.fill(land.land.map(P), (k) => (ly[k] = 0));
    if (land.holes?.length) this.fine.fill(land.holes.map(P), (k) => (ly[k] = 65535));
    const earliest = style.landfill === 'earliest';
    for (const r of reclaim) {
      if (!r.ring || r.ring.length < 3) continue;
      const y = Math.round(r.year);
      this.fine.fill([P(r.ring)], (k) => {
        if (ly[k] !== 65535 && (earliest ? ly[k] === 0 || y < ly[k] : ly[k] < y)) ly[k] = y;
      });
    }
    // The land layer's own idea of the old shore (land it fills in later, where the style says): follow it,
    // so nothing stands in water the ground still shows as sea.
    const shore = style.shore;
    const [bx, bz] = shore ? toXZ(shore.probe[0], shore.probe[1]) : [0, 0];
    if (shore && !isLand(bx, bz, 2024)) {
      const G = this.fine;
      G.fill([P(shore.ring)], (k) => {
        if (ly[k] === 65535) return;
        const i = k % G.nx, j = (k - i) / G.nx;
        const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell;
        if (!isLand(x, z, 2030)) return void (ly[k] = 65535);
        if (isLand(x, z, Math.max(1500, ly[k]))) return;
        let lo = Math.max(1500, ly[k]), hi = 2030;
        while (hi - lo > 2) {
          const m = (lo + hi) / 2;
          if (isLand(x, z, m)) hi = m;
          else lo = m;
        }
        ly[k] = Math.round(hi);
      });
    }
    const fl = this.flags;
    for (const p of land.parks ?? []) if (p.ring?.length > 2) this.fine.fill([P(p.ring)], (k) => (fl[k] |= 1));
    const rivers = land.rivers?.length ? land.rivers : style.fallback?.rivers ?? [];
    for (const rv of rivers) {
      const pts = P(rv.line);
      const hw = Math.max(1, (rv.width || 20) / 20);
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        this.addSeg({ ax, az, bx, bz, hw: hw + 0.6, from: -1e4, road: false });
        if (hw > 1.6) this.fine.stroke(ax, az, bx, bz, hw, (k) => (fl[k] |= 2));
      }
    }
    const clearRail = style.clear?.rail ?? CLEAR_RAIL, clearRoad = style.clear?.road ?? CLEAR_ROAD;
    for (const r of rail) {
      if (!r.line || r.line.length < 2) continue;
      const hw = (clearRail[r.kind] ?? clearRail.default ?? CLEAR_RAIL.default) / 10;
      if (!(hw > 0)) continue;
      const pts = r.line.map(([lon, lat]) => toXZ(lon, lat));
      const from = r.opened ?? 1900;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        this.addSeg({ ax, az, bx, bz, hw, from, road: false });
        this.fine.stroke(ax, az, bx, bz, hw * 0.6, (k) => {
          fl[k] |= 8;
          if (!this.wayYear[k] || this.wayYear[k] > from) this.wayYear[k] = from;
        });
      }
    }
    for (const r of roads) {
      if (!r.line || r.line.length < 2) continue;
      const pts = r.line.map(([lon, lat]) => toXZ(lon, lat));
      const hw = (clearRoad[r.kind] ?? clearRoad.default ?? CLEAR_ROAD.default) / 10;
      if (!(hw > 0)) continue;
      const from = r.opened ?? -1e4;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        this.addSeg({ ax, az, bx, bz, hw, from, road: true });
        this.fine.stroke(ax, az, bx, bz, hw * 0.7, (k) => {
          fl[k] |= 4;
          const y = Math.max(1, from);
          if (!this.wayYear[k] || this.wayYear[k] > y) this.wayYear[k] = y;
        });
      }
    }

    // The year of first building, per coarse cell: inside each snapshot but not the last, spread
    // between their years by how far a cell lies from the older city (it grows outward).
    const c = this.coarse;
    const nc = c.nx * c.nz;
    this.birth = new Float32Array(nc).fill(NEVER);
    const birth = this.birth;
    const snaps = [...extent].filter((e) => e.rings?.length).sort((a, b) => a.year - b.year);
    const inPrev = new Uint8Array(nc);
    const inCur = new Uint8Array(nc);
    const d1 = new Float32Array(nc);
    const d2 = new Float32Array(nc);
    let prevYear = 0;
    for (let s = 0; s < snaps.length; s++) {
      const snap = snaps[s];
      inCur.set(inPrev);
      let i0 = c.nx, i1 = -1, j0 = c.nz, j1 = -1;
      c.fill(snap.rings.map(P), (k) => {
        inCur[k] = 1;
        const i = k % c.nx, j = (k - i) / c.nx;
        if (i < i0) i0 = i;
        if (i > i1) i1 = i;
        if (j < j0) j0 = j;
        if (j > j1) j1 = j;
      });
      if (i1 < 0) continue;
      i0 = Math.max(0, i0 - 2); j0 = Math.max(0, j0 - 2);
      i1 = Math.min(c.nx - 1, i1 + 2); j1 = Math.min(c.nz - 1, j1 + 2);
      if (s === 0) {
        // The first town grows out from its middle over a few decades.
        chamfer((k) => !inCur[k], c.nx, i0, i1, j0, j1, d2);
        let m = 0;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) m = Math.max(m, d2[j * c.nx + i]);
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const k = j * c.nx + i;
            if (inCur[k]) birth[k] = snap.year - 30 * (d2[k] / Math.max(1, m));
          }
      } else {
        const hasPrev = inPrev.some((v) => v === 1);
        if (hasPrev) chamfer((k) => inPrev[k] === 1, c.nx, i0, i1, j0, j1, d1);
        chamfer((k) => !inCur[k], c.nx, i0, i1, j0, j1, d2);
        const span = snap.year - prevYear;
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const k = j * c.nx + i;
            if (!inCur[k] || inPrev[k]) continue;
            const a = hasPrev ? d1[k] : 1;
            const b = d2[k];
            let f = a / (a + b + 1e-6);
            f = Math.min(1, Math.max(0, f * 0.85 + (hash2(i, j) - 0.5) * 0.25 + 0.08));
            birth[k] = prevYear + span * f;
          }
      }
      inPrev.set(inCur);
      prevYear = snap.year;
    }

    this.destructions = destr.slice(0, 8);
    this.destBits = new Uint8Array(nc);
    this.destructions.forEach((d, bit) => {
      if (d.rings?.length) c.fill(d.rings.map(P), (k) => (this.destBits[k] |= 1 << bit));
    });

    for (const t of towers) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const [x, z] of t.ring) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        z0 = Math.min(z0, z); z1 = Math.max(z1, z);
      }
      const e = { t, x0, z0, x1, z1 };
      const H = FabricWorld.TC;
      for (let i = Math.floor(x0 / H); i <= Math.floor(x1 / H); i++)
        for (let j = Math.floor(z0 / H); j <= Math.floor(z1 / H); j++) {
          const key = i * 65536 + j;
          let l = this.towerHash.get(key);
          if (!l) this.towerHash.set(key, (l = []));
          l.push(e);
        }
    }
    this.refreshReserved();
  }

  /** Re-read the landmarks' reserved ground (they may add to it as they build). Returns true if it changed. */
  refreshReserved(): boolean {
    const all = reservedGround();
    if (all.length === this.reservedCount) return false;
    this.reservedCount = all.length;
    this.reserved.length = 0;
    for (const [lon, lat, rm, from, to] of all) {
      const [x, z] = toXZ(lon, lat);
      this.reserved.push({ x, z, r: rm / 10, from, to: to ?? NEVER });
    }
    return true;
  }
  private reservedCount = -1;

  private addSeg(s: Seg): void {
    const H = FabricWorld.HC;
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
    const n = Math.max(1, Math.ceil(len / H));
    for (let p = 0; p < n; p++) {
      const t0 = p / n, t1 = (p + 1) / n;
      const q: Seg = { ...s, ax: s.ax + (s.bx - s.ax) * t0, az: s.az + (s.bz - s.az) * t0, bx: s.ax + (s.bx - s.ax) * t1, bz: s.az + (s.bz - s.az) * t1 };
      const i0 = Math.floor((Math.min(q.ax, q.bx) - q.hw) / H), i1 = Math.floor((Math.max(q.ax, q.bx) + q.hw) / H);
      const j0 = Math.floor((Math.min(q.az, q.bz) - q.hw) / H), j1 = Math.floor((Math.max(q.az, q.bz) + q.hw) / H);
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const key = i * 65536 + j;
          let l = this.segHash.get(key);
          if (!l) this.segHash.set(key, (l = []));
          l.push(q);
        }
    }
  }

  /** The year first built at [x, z] (NEVER if outside the city of any year). */
  birthAt(x: number, z: number): number {
    const k = this.coarse.index(x, z);
    return k < 0 ? NEVER : this.birth[k];
  }
  /** Land year: 0 always land, a year reclaimed, 65535 water. */
  landAt(x: number, z: number): number {
    const k = this.fine.index(x, z);
    return k < 0 ? 65535 : this.landYear[k];
  }
  flagsAt(x: number, z: number): number {
    const k = this.fine.index(x, z);
    return k < 0 ? 0 : this.flags[k];
  }
  destAt(x: number, z: number): number {
    const k = this.coarse.index(x, z);
    return k < 0 ? 0 : this.destBits[k];
  }
  /**
   * A footprint of half-size r at [x, z] against the kept-clear strips: the year from which it must
   * be gone (NEVER if never; -1e4 if always). nearRoad: distance to the nearest main road (units, capped).
   */
  clearance(x: number, z: number, r: number): { gone: number; nearRoad: number; roadFrom: number } {
    const H = FabricWorld.HC;
    let gone = NEVER;
    let nearRoad = 99;
    let roadFrom = NEVER;
    const q = Math.max(r, 1) + 3;
    const i0 = Math.floor((x - q) / H), i1 = Math.floor((x + q) / H);
    const j0 = Math.floor((z - q) / H), j1 = Math.floor((z + q) / H);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = this.segHash.get(i * 65536 + j);
        if (!l) continue;
        for (const s of l) {
          const d = segDist(x, z, s.ax, s.az, s.bx, s.bz);
          if (d < s.hw + r && s.from < gone) gone = s.from;
          if (s.road && d - s.hw < nearRoad) {
            nearRoad = d - s.hw;
            roadFrom = s.from;
          }
        }
      }
    return { gone, nearRoad, roadFrom };
  }
  /** The earliest year a tower takes this ground (NEVER if none). */
  towerAt(x: number, z: number, r: number): number {
    const H = FabricWorld.TC;
    const l = this.towerHash.get(Math.floor(x / H) * 65536 + Math.floor(z / H));
    if (!l) return NEVER;
    let y = NEVER;
    for (const e of l) {
      if (x + r < e.x0 || x - r > e.x1 || z + r < e.z0 || z - r > e.z1) continue;
      if (inRing(x, z, e.t.ring) || inRing(x + r, z + r, e.t.ring) || inRing(x - r, z + r, e.t.ring) || inRing(x + r, z - r, e.t.ring) || inRing(x - r, z - r, e.t.ring) || inRing((e.x0 + e.x1) / 2, (e.z0 + e.z1) / 2, [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]))
        y = Math.min(y, e.t.y);
    }
    return y;
  }
  /** Reserved landmark ground over the footprint: [from, to] periods. */
  reservedAt(x: number, z: number, r: number): { from: number; to: number }[] {
    const out: { from: number; to: number }[] = [];
    for (const v of this.reserved) if (Math.hypot(x - v.x, z - v.z) < v.r + r) out.push(v);
    return out;
  }

  static async load(ctx: CityContext, style: FabricStyle): Promise<{ world: FabricWorld; missing: string[] }> {
    const [land, reclaim, extent, destr, rail, roads, towers] = await Promise.all([
      ctx.data<LandData>('land.json'),
      ctx.data<Reclaim[]>('reclaim.json'),
      ctx.data<Extent[]>('extent.json'),
      ctx.data<Destruction[]>('destruction.json'),
      ctx.data<Rail[]>('rail.json'),
      ctx.data<Road[]>('roads.json'),
      loadTowers(ctx),
    ]);
    return FabricWorld.make(ctx.lite, { land, reclaim, extent, destr, rail, roads }, towers, style);
  }

  static make(
    lite: boolean,
    f: { land: LandData | null; reclaim: Reclaim[] | null; extent: Extent[] | null; destr: Destruction[] | null; rail: Rail[] | null; roads: Road[] | null },
    towers: Tower[],
    style: FabricStyle,
  ): { world: FabricWorld; missing: string[] } {
    const missing: string[] = [];
    const ok = <T>(v: T | null, name: string): v is T => {
      if (v == null) missing.push(name);
      return v != null;
    };
    const land = ok(f.land, 'land.json') && f.land.land?.length ? f.land : fallbackLand();
    // Dug water is not landfill; a dock filled in again is land made in its year (splitReclaim).
    const reclaim = ok(f.reclaim, 'reclaim.json') ? splitReclaim(f.reclaim).made : [];
    const extent = ok(f.extent, 'extent.json') && f.extent.length ? f.extent : fallbackExtent();
    const destr = ok(f.destr, 'destruction.json') ? f.destr : style.fallback?.destruction ?? [];
    const rail = ok(f.rail, 'rail.json') ? f.rail : style.fallback?.rail ?? [];
    const roads = ok(f.roads, 'roads.json') ? f.roads : [];
    if (!towers.length) missing.push('towers.json');
    return { world: new FabricWorld(lite, land, reclaim, extent, destr, rail, roads, towers, style), missing };
  }
}

export function inRing(x: number, z: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * The city fabric's plan: districts (a jittered Voronoi of the style's
 * district cells, each with its own kind and street grid), blocks within
 * them, lots along their streets, and for every lot the buildings that stand
 * on it over the centuries - with the city's disasters (destruction.json)
 * cutting them down and the rebuilding after. What the districts, blocks and
 * buildings are comes from the city's FabricStyle (fabric-style.ts); this
 * file knows no city.
 *
 * Everything is a pure function of position: a chunk (400 m square) can be
 * generated on its own, at any time, the same way each time.
 */
import { ORIGIN, metresPerDegree, toLonLat } from '../geo';
import { NEVER, type FabricWorld } from './fabric-world';
import { inArea, type Area, type BlockSize, type DistrictKind, type FabricStyle, type Fill, type Pass, type PickCtx, type Quarter, type Role } from './fabric-style';

export const CHUNK = 40;
/** Gens per lot in the shader. */
export const MAX_GENS = 8;

interface Gen {
  s: number;
  e: number;
  type: number;
  floors: number;
  burn: boolean;
}

export interface ChunkData {
  key: number;
  cx: number;
  cz: number;
  n: number;
  /** x, z, yaw, seed */
  lot: Float32Array;
  /** w, d (units) */
  dim: Float32Array;
  s0: Float32Array;
  s1: Float32Array;
  e0: Float32Array;
  e1: Float32Array;
  p0: Float32Array;
  p1: Float32Array;
  nt: number;
  /** x, z, size, seed */
  tree: Float32Array;
  /** birth, death */
  tlife: Float32Array;
}

// ---------------------------------------------------------------- noise & rng
function hash2(i: number, j: number, s = 0): number {
  let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x: number, z: number, s: number): number {
  const i = Math.floor(x), j = Math.floor(z);
  const fx = x - i, fz = z - j;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j, s), b = hash2(i + 1, j, s), c = hash2(i, j + 1, s), d = hash2(i + 1, j + 1, s);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const DEG = Math.PI / 180;
/** Style metres to scene units. */
const U = (m: number) => m / 10;

// ---------------------------------------------------------------- districts
interface District {
  id: number;
  sx: number;
  sz: number;
  cos: number;
  sin: number;
  kind: string;
  K: DistrictKind;
  up: boolean;
  born: number;
  /** Compounds broken up into lots / an estate built. */
  subdiv: number;
  bu: number;
  bv: number;
  street: number;
  warp: number;
  temple: number;
  /** The quarter whose reach it is in, and that quarter's subdivision year here. */
  near: Quarter | null;
  qsub: number;
  /** Its street grid (index into the style's grids; -1: none, its own angle). */
  grid: number;
}

interface Proto {
  u: number;
  v: number;
  /** Relative to the district's frame. */
  yaw: number;
  w: number;
  d: number;
  role: Role;
  from?: number;
  spread?: number;
  until?: number;
  floors?: number;
  tree?: boolean;
  /** Only inside (or only outside) this zone. */
  zone?: string;
  inside?: boolean;
}
type Emit = (p: Proto) => void;
type Lot = { x: number; z: number; yaw: number; seed: number; w: number; d: number; gens: Gen[] };

export class FabricPlan {
  private readonly districts = new Map<number, District>();
  private readonly DS: number;
  private readonly kmx: number;
  private readonly kmz: number;
  private readonly typeIndex = new Map<string, number>();
  private readonly fallbackKind: string;
  private readonly kindIndex = new Map<string, number>();
  /** FabricStyle.edges 'gap': plain seed cells, a gap left along their edges. */
  private readonly gapEdges: boolean;
  /** The grid a district of a kind would have at a place (2-unit cells), cached per kind and ground: see gridAt. */
  private readonly gridCache = new Map<number, Map<number, number>>();

  constructor(private readonly world: FabricWorld, private readonly lite: boolean, private readonly S: FabricStyle) {
    this.DS = U(S.districtSize ?? 900);
    const [mx, mz] = metresPerDegree();
    [this.kmx, this.kmz] = S.kmPerDegree ?? [mx / 1000, mz / 1000];
    S.types.forEach((t, i) => this.typeIndex.set(t.id, i));
    this.fallbackKind = 'suburb' in S.kinds ? 'suburb' : Object.keys(S.kinds)[0];
    Object.keys(S.kinds).forEach((k, i) => this.kindIndex.set(k, i));
    this.gapEdges = S.edges === 'gap';
  }

  /** The street grid (index into S.grids, -1 none) a district of this kind would follow at scene [x, z]. */
  private gridAt(kind: string, up: boolean, x: number, z: number): number {
    const G = this.S.grids;
    if (!G?.length) return -1;
    const ix = Math.floor(x / 2), iz = Math.floor(z / 2);
    // Small integer keys (cells within 160 km of the origin).
    const key = (ix + 4096) * 8192 + (iz + 4096);
    const kk = (this.kindIndex.get(kind) ?? 255) * 2 + (up ? 1 : 0);
    let cache = this.gridCache.get(kk);
    if (!cache) this.gridCache.set(kk, (cache = new Map()));
    let g = cache.get(key);
    if (g === undefined) {
      const [lon, lat] = toLonLat(ix * 2 + 1, iz * 2 + 1);
      g = G.findIndex((r) => (!r.kinds || r.kinds.includes(kind)) && (r.ground == null || (r.ground === 'upland') === up) && this.area(r.area, lon, lat));
      if (cache.size > 1_000_000) cache.clear();
      cache.set(key, g);
    }
    return g;
  }

  private area(a: Area | string | undefined, lon: number, lat: number): boolean {
    if (a == null) return true;
    if (typeof a === 'string') {
      const z = this.S.zones?.[a];
      return z ? inArea(z, lon, lat, this.kmx, this.kmz) : false;
    }
    return inArea(a, lon, lat, this.kmx, this.kmz);
  }

  /** How central (dense, tall) the city is at a place in a year, 0..1. */
  private centrality(lon: number, lat: number, year: number): number {
    const S = this.S;
    let c = 0;
    for (const [cl, ca, km, from, w] of S.cores ?? []) {
      const dx = (lon - cl) * this.kmx, dz = (lat - ca) * this.kmz;
      const d2 = (dx * dx + dz * dz) / (km * km);
      c = Math.max(c, w * smooth(from - 5, from + 25, year) * Math.exp(-d2));
    }
    if (S.inner) {
      // The whole inner city densifies, less so outward.
      const I = S.inner;
      const dp = Math.hypot((lon - ORIGIN[0]) * this.kmx, (lat - ORIGIN[1]) * this.kmz);
      c = Math.max(c, smooth(I.years[0], I.years[1], year) * I.level * (1 - smooth(I.km[0], I.km[1], dp)));
    }
    return Math.min(1, c);
  }

  private seedPos(i: number, j: number): [number, number] {
    const DS = this.DS;
    return [(i + 0.15 + 0.7 * hash2(i, j, 1)) * DS, (j + 0.15 + 0.7 * hash2(i, j, 2)) * DS];
  }

  private district(i: number, j: number): District {
    const key = (i + 4096) * 8192 + (j + 4096);
    let d = this.districts.get(key);
    if (d) return d;
    const S = this.S;
    const [sx, sz] = this.seedPos(i, j);
    const [lon, lat] = toLonLat(sx, sz);
    const h = hash2(i, j, 3), h2 = hash2(i, j, 4), h3 = hash2(i, j, 5);
    const up = S.upland?.(lon, lat) ?? false;
    let born = this.world.birthAt(sx, sz);
    if (born >= NEVER) {
      // A seed in the water or outside the city: its district takes the earliest year around it.
      for (const [ox, oz] of [[30, 0], [-30, 0], [0, 30], [0, -30], [20, 20], [-20, -20], [20, -20], [-20, 20]]) born = Math.min(born, this.world.birthAt(sx + ox, sz + oz));
      if (born >= NEVER) born = 1990;
    }
    const dPal = Math.hypot(sx, sz);
    const rule = S.districts.find(
      (r) =>
        (r.ground == null || (r.ground === 'upland') === up) &&
        (r.born == null || (born > r.born[0] && born < r.born[1])) &&
        (r.share == null || h < r.share) &&
        (r.minKm == null || dPal > r.minKm * 100) &&
        (r.maxKm == null || dPal < r.maxKm * 100) &&
        this.area(r.zone, lon, lat) &&
        this.area(r.area, lon, lat) &&
        r.kind in S.kinds,
    );
    const kind = rule?.kind ?? this.fallbackKind;
    const K = S.kinds[kind];

    const gi = S.grids?.findIndex((g) => (!g.kinds || g.kinds.includes(kind)) && (g.ground == null || (g.ground === 'upland') === up) && this.area(g.area, lon, lat)) ?? -1;
    const grid = gi >= 0 ? S.grids![gi] : undefined;
    let ang = grid ? grid.angle * DEG + (h2 - 0.5) * grid.jitter * DEG : h2 * Math.PI;
    if (K.angle) ang = Math.round(ang / (K.angle.snap * DEG)) * (K.angle.snap * DEG) + K.angle.offset * DEG;
    const wp = (up ? K.warp?.up : K.warp?.low) ?? (up ? [22, 15] : [8, 10]);
    const warp = U(wp[0]) + U(wp[1]) * h3;
    const B: BlockSize = (up && K.upBlock) || K.block;
    const bu = U(B.u[0]) + h3 * U(B.u[1]), bv = U(B.v[0]) + h2 * U(B.v[1]), street = U(B.street);
    const Rl = S.religious;
    let temple = Rl?.share ?? 0;
    if (Rl) {
      for (const [tl, ta, km] of Rl.towns ?? []) if (Math.hypot((lon - tl) * this.kmx, (lat - ta) * this.kmz) < km) temple = Rl.townShare ?? temple;
      if (Rl.after && born >= Rl.after[0]) temple = Rl.after[1];
    }
    let subdiv = born;
    if (K.subdiv) {
      const sd = K.subdiv;
      subdiv = sd.near && dPal < sd.near[0] * 100 ? sd.near[1] + h3 * sd.near[2] : sd.from + h3 * sd.spread;
      if (sd.notBeforeBorn) subdiv = Math.max(born, subdiv);
    }
    let near: Quarter | null = null;
    for (const q of S.quarters ?? []) {
      if (Math.hypot((lon - q.reach[0]) * this.kmx, (lat - q.reach[1]) * this.kmz) < q.reach[2]) {
        near = q;
        break;
      }
    }
    const qsub = near ? near.sub[0] + hash2(i, j, 8) * near.sub[1] : 0;
    d = { id: key, sx, sz, cos: Math.cos(ang), sin: Math.sin(ang), kind, K, up, born, subdiv, bu, bv, street, warp, temple, near, qsub, grid: gi };
    this.districts.set(key, d);
    return d;
  }

  private readonly near9 = Array.from({ length: 9 }, () => ({ d: 0, i: 0, j: 0 }));
  /** The last owner() call's margin: second-nearest seed's distance less the nearest's. */
  private gap = 0;

  /**
   * The district a point belongs to: the nearest seed whose street grid is
   * the one the style gives this place (so a grid's area - Manhattan's grid,
   * the Village, the two grids either side of Market Street - ends at its
   * own edge, not where the seeds happen to fall); the nearest seed if none
   * around has it.
   */
  private owner(x: number, z: number): District {
    const DS = this.DS;
    const i0 = Math.floor(x / DS), j0 = Math.floor(z / DS);
    const c = this.near9;
    let k = 0;
    let best = Infinity, second = Infinity, bk = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const [sx, sz] = this.seedPos(i, j);
        const e = c[k];
        e.d = Math.hypot(x - sx, z - sz);
        e.i = i;
        e.j = j;
        if (e.d < best) (second = best), (best = e.d), (bk = k);
        else if (e.d < second) second = e.d;
        k++;
      }
    this.gap = second - best;
    const first = this.district(c[bk].i, c[bk].j);
    if (!this.S.grids?.length || this.gapEdges || this.gridAt(first.kind, first.up, x, z) === first.grid) return first;
    c.sort((a, b) => a.d - b.d);
    for (let m = 1; m < 9; m++) {
      const D = this.district(c[m].i, c[m].j);
      if (this.gridAt(D.kind, D.up, x, z) === D.grid) return D;
    }
    return first;
  }

  /**
   * Does a lot (centre, yaw, width along its front, depth back from it, in
   * units) lie wholly in district D, `m` clear of its edge (half the street
   * that runs along the edge)? Its four corners, pushed out by m, must be D's.
   */
  private fits(D: District, x: number, z: number, yaw: number, w: number, d: number, m: number): boolean {
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    const hw = w / 2 + m, hd = d / 2 + m;
    const corners = CORNERS.map(([a, b]) => [x + a * hw * c - b * hd * sn, z + a * hw * sn + b * hd * c]);
    // Quick: D's seed is the nearest to every corner (the centre's margin over the next seed is wide enough) and
    // its grid holds at each corner.
    const own = this.owner(x, z);
    if (own.id === D.id && this.gap > 2 * Math.hypot(hw, hd) + 0.01) {
      const G = this.S.grids?.length;
      let ok = true;
      if (G) for (const [px, pz] of corners) if (this.gridAt(D.kind, D.up, px, pz) !== D.grid) ok = false;
      if (ok) return true;
    }
    for (const [px, pz] of corners) if (this.owner(px, pz).id !== D.id) return false;
    return true;
  }

  /** Build one chunk of the city. */
  chunk(ci: number, cj: number): ChunkData {
    const DS = this.DS;
    const x0 = ci * CHUNK, z0 = cj * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    const lots: Lot[] = [];
    const trees: number[] = [];

    const di0 = Math.floor(x0 / DS) - 1, di1 = Math.floor(x1 / DS) + 1;
    const dj0 = Math.floor(z0 / DS) - 1, dj1 = Math.floor(z1 / DS) + 1;
    for (let di = di0; di <= di1; di++)
      for (let dj = dj0; dj <= dj1; dj++) {
        const D = this.district(di, dj);
        // Is the chunk near this district at all?
        const cx = Math.max(x0, Math.min(x1, D.sx)), cz = Math.max(z0, Math.min(z1, D.sz));
        if (Math.hypot(cx - D.sx, cz - D.sz) > DS * 1.6) continue;
        // The chunk in the district's frame.
        let umin = Infinity, umax = -Infinity, vmin = Infinity, vmax = -Infinity;
        for (const [px, pz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
          const u = (px - D.sx) * D.cos + (pz - D.sz) * D.sin;
          const v = -(px - D.sx) * D.sin + (pz - D.sz) * D.cos;
          umin = Math.min(umin, u); umax = Math.max(umax, u);
          vmin = Math.min(vmin, v); vmax = Math.max(vmax, v);
        }
        const m = D.warp * 1.5 + 3;
        umin -= m; umax += m; vmin -= m; vmax += m;

        const emit = (p: Proto) => {
          // Local -> world, with the district's gentle warp of its streets.
          let wx = D.sx + p.u * D.cos - p.v * D.sin;
          let wz = D.sz + p.u * D.sin + p.v * D.cos;
          let yaw = p.yaw;
          if (D.warp > 0.5) {
            const L = 32;
            const nx = (vnoise(wx / L, wz / L, D.id & 1023) - 0.5) * 2 * D.warp;
            const nz = (vnoise(wx / L, wz / L, (D.id & 1023) + 7) - 0.5) * 2 * D.warp;
            const ex = (vnoise((wx + D.cos) / L, (wz + D.sin) / L, (D.id & 1023) + 7) - 0.5) * 2 * D.warp - nz;
            yaw += Math.atan2(ex, 1) * 0.9;
            wx += nx;
            wz += nz;
          }
          if (wx < x0 || wx >= x1 || wz < z0 || wz >= z1) return;
          if (this.owner(wx, wz).id !== D.id) return;
          const wy = D_YAW(D) + yaw;
          if (this.gapEdges) {
            if (this.gap >= 2 * (Math.max(p.w, p.d) * 0.4 + 0.35)) this.place(D, p, wx, wz, wy, lots, trees);
            return;
          }
          if (p.tree) {
            const r = p.w + edge;
            if (this.fits(D, wx, wz, 0, r, r, 0)) this.place(D, p, wx, wz, wy, lots, trees);
            return;
          }
          // Where districts meet, a street runs along the edge: lots reach it and stop, cut back (shallower from
          // the back, or narrower) rather than crossing into the next district or leaving a ragged gap.
          const c = Math.cos(wy), sn = Math.sin(wy);
          for (const [fw, side, fd] of TRIMS) {
            const w = p.w * fw, d = p.d * fd;
            if (w < Math.min(p.w, 0.4) || d < Math.min(p.d, 0.3)) continue;
            // Kept: the front edge (local +z, the street), and one end when narrower.
            const du = side * (p.w - w) * 0.5, dv = (p.d - d) * 0.5;
            const cx = wx + du * c - dv * sn, cz = wz + du * sn + dv * c;
            if (!this.fits(D, cx, cz, wy, w, d, edge)) continue;
            this.place(D, fw === 1 && fd === 1 ? p : { ...p, w, d }, cx, cz, wy, lots, trees);
            return;
          }
        };
        // Half the street along the district's edge.
        const edge = Math.max(0.35, D.street * 0.5);

        const blocks = (bu: number, bv: number, street: number, salt: number, f: (u0: number, v0: number, u1: number, v1: number, bi: number, bj: number) => void) => {
          const line = (k: number, b: number, s: number) => k * b + (hash2(k, D.id, s) - 0.5) * 0.28 * b;
          const i0 = Math.floor(umin / bu) - 1, i1 = Math.ceil(umax / bu) + 1;
          const j0 = Math.floor(vmin / bv) - 1, j1 = Math.ceil(vmax / bv) + 1;
          for (let i = i0; i < i1; i++)
            for (let j = j0; j < j1; j++) {
              const wu = (i % 5 === 0 ? 0.8 : 0) + street, wv = (j % 4 === 0 ? 0.7 : 0) + street;
              const u0 = line(i, bu, salt) + wu / 2, u1 = line(i + 1, bu, salt) - wu / 2;
              const v0 = line(j, bv, salt + 1) + wv / 2, v1 = line(j + 1, bv, salt + 1) - wv / 2;
              if (u1 - u0 < 1 || v1 - v0 < 1) continue;
              f(u0, v0, u1, v1, i, j);
            }
        };

        const pass = (P: Pass, sub: number, inQuarter: boolean) => {
          if (P.bornBefore != null && !(D.born < P.bornBefore)) return;
          const bu = P.block ? U(P.block.u[0]) : D.bu, bv = P.block ? U(P.block.v[0]) : D.bv, st = P.block ? U(P.block.street) : D.street;
          blocks(bu, bv, st, P.salt, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + (P.seed ?? 0)) * 4294967296);
            for (let k = 0; k < P.fill.length; k++) {
              const F = P.fill[k];
              const chance = F.religious != null ? D.temple * F.religious : F.share;
              if (chance != null && k < P.fill.length - 1 && !(R() < chance)) continue;
              // Around a quarter every district leaves the quarter's zone to the quarter's own passes.
              const only = inQuarter ? { zone: D.near!.zone, inside: true } : F.only ?? (D.near ? { zone: D.near.zone, inside: false } : null);
              const em: Emit = only ? (p) => emit(p.zone ? p : { ...p, zone: only.zone, inside: only.inside }) : emit;
              layout(F, u0, v0, u1, v1, R, D, sub, em);
              return;
            }
          });
        };
        for (const P of D.K.passes) pass(P, D.subdiv, false);
        if (D.near) for (const P of D.near.passes) pass(P, D.qsub, true);
      }

    const n = lots.length;
    const out: ChunkData = {
      key: ci * 65536 + cj,
      cx: x0 + CHUNK / 2,
      cz: z0 + CHUNK / 2,
      n,
      lot: new Float32Array(n * 4),
      dim: new Float32Array(n * 2),
      s0: new Float32Array(n * 4),
      s1: new Float32Array(n * 4),
      e0: new Float32Array(n * 4),
      e1: new Float32Array(n * 4),
      p0: new Float32Array(n * 4),
      p1: new Float32Array(n * 4),
      nt: trees.length / 6,
      tree: new Float32Array((trees.length / 6) * 4),
      tlife: new Float32Array((trees.length / 6) * 2),
    };
    lots.forEach((l, k) => {
      out.lot.set([l.x, l.z, l.yaw, l.seed], k * 4);
      out.dim.set([l.w, l.d], k * 2);
      for (let g = 0; g < MAX_GENS; g++) {
        const G = l.gens[g];
        const S = g < 4 ? out.s0 : out.s1, E = g < 4 ? out.e0 : out.e1, P = g < 4 ? out.p0 : out.p1;
        const o = k * 4 + (g % 4);
        S[o] = G ? G.s : NEVER;
        E[o] = G ? G.e : NEVER;
        P[o] = G ? G.type * 32 + Math.min(31, Math.max(1, Math.round(G.floors))) + (G.burn ? 1024 : 0) : 0;
      }
    });
    for (let k = 0; k < out.nt; k++) {
      out.tree.set(trees.slice(k * 6, k * 6 + 4), k * 4);
      out.tlife.set(trees.slice(k * 6 + 4, k * 6 + 6), k * 2);
    }
    return out;
  }

  /** A proto-lot placed in the world: checks the ground and writes its history. */
  private place(D: District, p: Proto, x: number, z: number, yaw: number, lots: Lot[], trees: number[]): void {
    const W = this.world;
    if (this.lite && p.role === 'back' && hash2(Math.floor(x * 7), Math.floor(z * 7), 9) < 0.5) return;
    const land = W.landAt(x, z);
    if (land === 65535) return;
    const fl = W.flagsAt(x, z);
    if (fl & 3) return;
    let birth = W.birthAt(x, z);
    if (birth >= NEVER) return;
    const seedI = (Math.floor(x * 13.1) * 92821) ^ Math.floor(z * 17.3);
    const R = rng(seedI);
    if (land > 0) birth = Math.max(birth, land + 2 + R() * 6);
    birth += (R() - 0.5) * 3;
    if (p.from) birth = Math.max(birth, p.from + R() * (p.spread ?? 4));
    let end = p.until ?? NEVER;

    if (p.tree) {
      if (fl & 12) return;
      trees.push(x, z, p.w, R(), birth, end);
      return;
    }
    const r = Math.max(p.w, p.d) * 0.5;
    const cl = W.clearance(x, z, r * 0.75);
    if (cl.gone <= birth) return;
    end = Math.min(end, cl.gone - 0.5);
    const ty = W.towerAt(x, z, r * 0.7);
    if (ty - 2 <= birth) return;
    end = Math.min(end, ty - 2.5);
    if (end <= birth + 1) return;

    // Disasters and the landmarks' periods.
    const gaps: { y: number; rebuilt: number }[] = [];
    const bits = W.destAt(x, z);
    W.destructions.forEach((d, i) => {
      if (bits & (1 << i) && d.year > birth) gaps.push({ y: d.year + (R() - 0.5) * 0.01, rebuilt: d.rebuilt });
    });
    for (const v of W.reservedAt(x, z, r)) {
      if (v.from <= birth) {
        if (v.to >= NEVER) return;
        birth = Math.max(birth, v.to + R() * 3);
      } else if (v.from < end) {
        if (v.to >= NEVER) end = Math.min(end, v.from);
        else gaps.push({ y: v.from, rebuilt: v.to + 3 });
      }
    }
    if (end <= birth + 1) return;
    const [lon, lat] = toLonLat(x, z);
    if (p.zone && this.area(p.zone, lon, lat) !== p.inside) return;
    const zones = new Map<string, boolean>();
    const ctx: PickCtx = {
      lon,
      lat,
      R,
      up: D.up,
      nearRoad: cl.nearRoad,
      roadFrom: cl.roadFrom,
      base: p.floors ?? 0,
      k: 0,
      zone: (name) => {
        let v = zones.get(name);
        if (v === undefined) zones.set(name, (v = this.area(name, lon, lat)));
        return v;
      },
    };
    const gens = this.history(p.role, birth, end, gaps, ctx);
    if (!gens.length) return;
    lots.push({ x, z, yaw, seed: R(), w: p.w, d: p.d, gens });
  }

  // ---------------------------------------------------------------- history of a lot
  private pick(role: Role, y: number, c: PickCtx): { type: number; floors: number } {
    let k = this.centrality(c.lon, c.lat, y);
    const rb = this.S.roadBoost;
    if (rb && c.nearRoad < U(rb.within) && y >= c.roadFrom && y > rb.after) k = Math.min(1, k + rb.add);
    c.k = k;
    const p = this.S.pick(role, y, c);
    const type = this.typeIndex.get(p.type);
    if (type === undefined) throw new Error(`fabric: unknown building type "${p.type}"`);
    return { type, floors: p.floors };
  }

  /** When a lot is rebuilt anyway (not by disaster). */
  private renewals(role: Role, birth: number, c: PickCtx): number[] {
    const out: number[] = [];
    const R = c.R;
    const k = this.centrality(c.lon, c.lat, this.S.renewYear ?? 1990);
    for (const [a, b, p, pk, before] of this.S.renew?.[role] ?? []) {
      if (before != null && !(birth < before)) continue;
      if (R() < p + (pk ?? 0) * k) out.push(a + R() * (b - a));
    }
    return out.sort((a, b) => a - b);
  }

  private history(role: Role, birth: number, end: number, gaps: { y: number; rebuilt: number }[], c: PickCtx): Gen[] {
    const ev: { y: number; d: boolean; rebuilt: number }[] = gaps.map((g) => ({ y: g.y, d: true, rebuilt: g.rebuilt }));
    for (const y of this.renewals(role, birth, c)) ev.push({ y, d: false, rebuilt: 0 });
    ev.sort((a, b) => a.y - b.y);
    const gens: Gen[] = [];
    const start = (s: number) => {
      const p = this.pick(role, s, c);
      gens.push({ s, e: NEVER, type: p.type, floors: p.floors, burn: false });
    };
    start(birth);
    let skipUntil = -1e9;
    for (const e of ev) {
      if (e.y >= end) break;
      const last = gens[gens.length - 1];
      if (e.d) {
        if (last.s >= e.y) {
          // Still unbuilt from the last fire: it waits for this one too.
          last.s = Math.max(last.s, e.y + 0.3 + c.R() * (e.rebuilt - e.y));
          continue;
        }
        last.e = e.y;
        last.burn = true;
        const s = e.y + 0.3 + Math.pow(c.R(), 0.8) * Math.max(0.3, e.rebuilt - e.y - 0.3);
        skipUntil = s + 4;
        if (s < end - 0.5) start(s);
        else return gens.length > MAX_GENS ? gens.slice(0, MAX_GENS) : gens;
      } else {
        if (e.y < skipUntil || e.y < last.s + 6) continue;
        const p = this.pick(role, e.y, c);
        if (p.type === last.type && Math.abs(p.floors - last.floors) < 1) continue;
        last.e = e.y;
        gens.push({ s: e.y + 0.6, e: NEVER, type: p.type, floors: p.floors, burn: false });
      }
    }
    gens[gens.length - 1].e = Math.min(gens[gens.length - 1].e, end);
    if (gens.length > MAX_GENS) gens.splice(1, gens.length - MAX_GENS);
    return gens;
  }
}

const D_YAW = (D: District) => Math.atan2(D.sin, D.cos);
const CORNERS: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/** A lot at a district's edge, cut to fit: [width share, which end kept (-1, 0, 1), depth share]; the first that fits stands. */
const TRIMS: [number, number, number][] = [
  [1, 0, 1],
  [1, 0, 0.7],
  [0.65, -1, 1],
  [0.65, 1, 1],
  [1, 0, 0.45],
  [0.65, -1, 0.7],
  [0.65, 1, 0.7],
  [0.4, -1, 1],
  [0.4, 1, 1],
];

/** Fill one block with a layout. */
function layout(F: Fill, u0: number, v0: number, u1: number, v1: number, R: () => number, D: District, sub: number, em: Emit): void {
  const from = F.fromSubdiv != null ? sub + F.fromSubdiv : 0;
  switch (F.layout) {
    case 'perimeter':
      return perimeter(u0, v0, u1, v1, R, em, F);
    case 'rows':
      return houses(u0, v0, u1, v1, R, from, F.flat ? false : D.up, em, F);
    case 'compound':
      return yashiki(u0, v0, u1, v1, R, sub + (F.untilSubdiv ?? 0), em);
    case 'precinct':
      return templeBlock(u0, v0, u1, v1, R, em);
    case 'offices':
      return offices(u0, v0, u1, v1, R, from, em);
    case 'slabs':
      return danchi(u0, v0, u1, v1, R, F.fromSubdiv != null ? from : sub, em, F.floors ?? 4);
    case 'sheds':
      return factories(u0, v0, u1, v1, R, em);
  }
}

// ---------------------------------------------------------------- block layouts (local u, v; units)

/** Lots along one side of a block: frontage along the side, facing out. */
function side(ax: number, av: number, len: number, dirU: number, dirV: number, inU: number, inV: number, yaw: number, R: () => number, wMin: number, wMax: number, dMin: number, dMax: number, role: Role, emit: Emit, extra?: (cu: number, cv: number, w: number) => void) {
  let t = 0;
  while (t < len - wMin * 0.8) {
    const w = Math.min(len - t, wMin + R() * (wMax - wMin));
    const d = dMin + R() * (dMax - dMin);
    const cu = ax + dirU * (t + w / 2) + inU * (d / 2);
    const cv = av + dirV * (t + w / 2) + inV * (d / 2);
    emit({ u: cu, v: cv, yaw, w: w - 0.04, d, role });
    extra?.(ax + dirU * (t + w / 2), av + dirV * (t + w / 2), w);
    t += w;
  }
}

/** A perimeter block: shop-houses along all four streets, back buildings behind, rows of tenements filling the middle. */
function perimeter(u0: number, v0: number, u1: number, v1: number, R: () => number, emit: Emit, F: Extract<Fill, { layout: 'perimeter' }>) {
  const wMin = F.lot ? U(F.lot[0]) : 0.5, wMax = F.lot ? U(F.lot[1]) : 1.05;
  const dep = (F.depth ? U(F.depth[0]) : 1.4) + R() * (F.depth ? U(F.depth[1]) : 0.6);
  const backShare = F.back ?? 0.35;
  const back = (cu: number, cv: number, inU: number, inV: number, yaw: number) => {
    if (R() < backShare) emit({ u: cu + inU * (dep + 0.85), v: cv + inV * (dep + 0.85), yaw, w: 0.45 + R() * 0.15, d: 0.6 + R() * 0.15, role: 'back' });
  };
  // North and south sides run the block's full length; east and west fit between.
  side(u0, v0, u1 - u0, 1, 0, 0, 1, Math.PI, R, wMin, wMax, dep, dep + 0.3, 'front', emit, (cu, cv) => back(cu, cv, 0, 1, Math.PI));
  side(u0, v1, u1 - u0, 1, 0, 0, -1, 0, R, wMin, wMax, dep, dep + 0.3, 'front', emit, (cu, cv) => back(cu, cv, 0, -1, 0));
  side(u0, v0 + dep + 0.3, v1 - v0 - 2 * (dep + 0.3), 0, 1, 1, 0, Math.PI / 2, R, wMin, wMax, dep, dep + 0.2, 'front', emit);
  side(u1, v0 + dep + 0.3, v1 - v0 - 2 * (dep + 0.3), 0, 1, -1, 0, -Math.PI / 2, R, wMin, wMax, dep, dep + 0.2, 'front', emit);
  if (F.rows === false) return;
  // Back-alley tenements: rows of them filling the middle, alleys between,
  // now and then an open yard left in the centre.
  const iu0 = u0 + dep + 1.25, iu1 = u1 - dep - 1.25, iv0 = v0 + dep + 1.25, iv1 = v1 - dep - 1.25;
  if (iu1 - iu0 > 1.5 && iv1 - iv0 > 0.6) {
    const yard = R() < 0.3;
    const rows = Math.max(1, Math.floor((iv1 - iv0) / 0.85));
    for (let k = 0; k < rows; k++) {
      if (R() < 0.15) continue;
      const v = iv0 + ((k + 0.5) / rows) * (iv1 - iv0);
      let t = iu0;
      while (t < iu1 - 0.8) {
        const len = Math.min(iu1 - t, 1.0 + R() * 1.6);
        const cu = t + len / 2;
        const mid = yard && Math.abs(cu - (u0 + u1) / 2) < (u1 - u0) * 0.15 && Math.abs(v - (v0 + v1) / 2) < (v1 - v0) * 0.15;
        if (!mid && len > 0.6) emit({ u: cu, v, yaw: k % 2 ? 0 : Math.PI, w: len - 0.05, d: 0.36 + R() * 0.08, role: 'row' });
        t += len + 0.15 + R() * 0.2;
      }
    }
  }
}

/** A walled compound: a wall with barracks along it, the halls inside, a garden of trees. Until broken up. */
function yashiki(u0: number, v0: number, u1: number, v1: number, R: () => number, until: number, emit: Emit) {
  const i = 0.25;
  const a = u0 + i, b = u1 - i, c = v0 + i, d = v1 - i;
  const wall = (u: number, v: number, len: number, yaw: number) => emit({ u, v, yaw, w: len, d: 0.07, role: 'wall', until });
  wall((a + b) / 2, c, b - a, 0);
  wall((a + b) / 2, d, b - a, 0);
  wall(a, (c + d) / 2, d - c, Math.PI / 2);
  wall(b, (c + d) / 2, d - c, Math.PI / 2);
  // Barracks along the front wall, with its gate in the middle.
  const bl = (b - a) * 0.42;
  const fl = R() < 0.4 ? 2 : 1;
  emit({ u: a + 0.1 + bl / 2, v: c + 0.45, yaw: 0, w: bl, d: 0.7, role: 'barracks', until, floors: fl });
  emit({ u: b - 0.1 - bl / 2, v: c + 0.45, yaw: 0, w: bl, d: 0.7, role: 'barracks', until, floors: fl });
  if (R() < 0.6) emit({ u: a + 0.45, v: (c + d) / 2, yaw: Math.PI / 2, w: (d - c) * 0.6, d: 0.7, role: 'barracks', until, floors: 1 });
  // Halls: the main hall and its wings, a little toward the front.
  const W = b - a, D = d - c;
  const hu = a + W * (0.35 + R() * 0.3), hv = c + D * (0.38 + R() * 0.12);
  const hw = W * (0.28 + R() * 0.12), hd = D * (0.18 + R() * 0.08);
  emit({ u: hu, v: hv, yaw: 0, w: hw, d: hd, role: 'hall', until });
  emit({ u: hu + hw * 0.35, v: hv + hd * 0.5 + 0.8, yaw: Math.PI / 2, w: hd * 1.4, d: hw * 0.3, role: 'hall', until });
  if (R() < 0.7) emit({ u: hu - hw * 0.5 - 0.6, v: hv + 0.3, yaw: 0, w: hw * 0.45, d: hd * 0.8, role: 'hall', until });
  // The garden behind.
  const nt = Math.floor(W * D * 0.11);
  for (let k = 0; k < nt; k++) {
    const back = R() < 0.8;
    const tu = a + 0.5 + R() * (W - 1), tv = back ? c + D * 0.62 + R() * (D * 0.38 - 0.5) : c + 1.0 + R() * (D * 0.6 - 1.0);
    emit({ u: tu, v: tv, yaw: 0, w: 0.35 + R() * 0.45, d: 0, role: 'hall', tree: true, until: until + 4 + R() * 20 });
  }
}

function templeBlock(u0: number, v0: number, u1: number, v1: number, R: () => number, E: Emit) {
  const W = u1 - u0, H = v1 - v0;
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  const hw = Math.min(W * 0.5, 1.4 + R() * 1.4), hd = Math.min(H * 0.45, hw * (0.75 + R() * 0.2));
  E({ u: cu, v: cv - H * 0.05, yaw: 0, w: hw, d: hd, role: 'religious' });
  E({ u: cu, v: v1 - 0.35, yaw: 0, w: 0.7, d: 0.4, role: 'gate' });
  if (W > 4) E({ u: cu + hw * 0.5 + 0.8, v: cv + 0.6, yaw: Math.PI / 2, w: hd * 0.7, d: 0.8, role: 'hall' });
  E({ u: cu, v: v0 + 0.2, yaw: 0, w: W - 0.4, d: 0.07, role: 'wall' });
  for (let k = 0; k < Math.floor(W * H * 0.08); k++) {
    const tu = u0 + 0.4 + R() * (W - 0.8), tv = v0 + 0.4 + R() * (H - 0.8);
    if (Math.abs(tu - cu) < hw * 0.6 + 0.3 && Math.abs(tv - cv) < hd * 0.6 + 0.3) continue;
    E({ u: tu, v: tv, yaw: 0, w: 0.4 + R() * 0.5, d: 0, role: 'religious', tree: true });
  }
}

/** Two rows of house lots back to back, small gardens. */
function houses(u0: number, v0: number, u1: number, v1: number, R: () => number, from: number, up: boolean, emit: Emit, F: Extract<Fill, { layout: 'rows' }>) {
  const half = (v1 - v0) / 2;
  const dense = !up && R() < (F.dense ?? 0.6);
  const dw = F.denseLot ? U(F.denseLot[0]) : 0.6, dr = F.denseLot ? U(F.denseLot[1]) : 0.4;
  const hw = F.lot ? U(F.lot[0]) : 0.85, hr = F.lot ? U(F.lot[1]) : 0.6;
  for (const [vEdge, inV, yaw] of [[v0, 1, Math.PI], [v1, -1, 0]] as [number, number, number][]) {
    let t = 0;
    const len = u1 - u0;
    while (t < len - 0.5) {
      const w = Math.min(len - t, dense ? dw + R() * dr : hw + R() * hr);
      const lotD = half;
      const bw = w - (dense ? 0.08 : 0.15 + R() * 0.15);
      const bd = Math.min(lotD - 0.15, dense ? lotD * (0.75 + R() * 0.2) : 0.65 + R() * 0.35);
      const set = dense ? 0.02 : 0.1 + R() * 0.15;
      const cu = u0 + t + w / 2;
      const cv = vEdge + inV * (set + bd / 2);
      emit({ u: cu, v: cv, yaw, w: bw, d: bd, role: dense ? 'row' : 'house', from: from || undefined, spread: 12 });
      if (!dense && R() < (up ? 0.45 : 0.25)) emit({ u: cu + (R() - 0.5) * w * 0.6, v: vEdge + inV * (set + bd + 0.2 + R() * 0.15), yaw: 0, w: 0.25 + R() * 0.3, d: 0, role: 'house', tree: true, from: from || undefined });
      t += w;
    }
  }
}

function offices(u0: number, v0: number, u1: number, v1: number, R: () => number, from: number, emit: Emit) {
  const W = u1 - u0, H = v1 - v0;
  const split = R() < 0.5 ? 1 : 2;
  for (let k = 0; k < split; k++) {
    const a = u0 + (k / split) * W + 0.15, b = u0 + ((k + 1) / split) * W - 0.15;
    emit({ u: (a + b) / 2, v: (v0 + v1) / 2, yaw: 0, w: b - a, d: H - 0.3, role: 'office', from, spread: 20 });
  }
}

function danchi(u0: number, v0: number, u1: number, v1: number, R: () => number, from: number, emit: Emit, floors: number) {
  const H = v1 - v0, W = u1 - u0;
  const rows = Math.max(1, Math.floor(H / 3.2));
  const fl = floors + (R() < 0.4 ? 1 : 0);
  for (let k = 0; k < rows; k++) {
    const v = v0 + ((k + 0.5) / rows) * H;
    const len = Math.min(W - 1, 4 + R() * 3);
    emit({ u: u0 + W / 2 + (R() - 0.5) * (W - len - 1), v, yaw: 0, w: len, d: 0.95, role: 'slab', from, spread: 3, floors: fl });
    for (let t = 0; t < 3; t++) emit({ u: u0 + 0.5 + R() * (W - 1), v: v + 1.5, yaw: 0, w: 0.35 + R() * 0.3, d: 0, role: 'slab', tree: true, from: from + 3 });
  }
}

function factories(u0: number, v0: number, u1: number, v1: number, R: () => number, emit: Emit) {
  const W = u1 - u0, H = v1 - v0;
  const n = 1 + Math.floor(R() * 3);
  for (let k = 0; k < n; k++) {
    const a = u0 + (k / n) * W + 0.3, b = u0 + ((k + 1) / n) * W - 0.3;
    const d = H * (0.5 + R() * 0.4);
    emit({ u: (a + b) / 2, v: v0 + 0.3 + d / 2, yaw: 0, w: b - a, d, role: 'factory' });
    if (R() < 0.6) emit({ u: (a + b) / 2, v: v1 - 0.6, yaw: 0, w: Math.min(3, b - a), d: 0.9, role: 'back' });
  }
}

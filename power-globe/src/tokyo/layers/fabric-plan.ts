/**
 * The city fabric's plan: districts (a jittered Voronoi of ~900 m cells, each
 * with its own street grid - Edo's 60-ken blocks around Nihonbashi at the old
 * grid's angle, daimyō compounds on the uplands, winding lanes of the later
 * suburbs, danchi estates, bay-side factories), blocks within them, lots
 * along their streets, and for every lot the buildings that stand on it over
 * the centuries (Edo machiya, Meiji two-storey shops, brick Ginza, 1930s
 * concrete, the postwar wooden rebuild, mid-rise Tokyo) - with the fires,
 * the earthquake and the air raids cutting them down and the rebuilding after.
 *
 * Everything is a pure function of position: a chunk (400 m square) can be
 * generated on its own, at any time, the same way each time.
 */
import { toLonLat } from '../geo';
import { NEVER, type FabricWorld } from './fabric-world';

export const CHUNK = 40;
/** Gens per lot in the shader. */
export const MAX_GENS = 8;

export const T = {
  MACHIYA: 0,
  KURA: 1,
  HALL: 2,
  WALL: 3,
  TEMPLE: 4,
  WOOD2: 5,
  BRICK: 6,
  STONE: 7,
  CONC: 8,
  HOUSE: 9,
  MID: 10,
  DANCHI: 11,
  HOUSE2: 12,
  SHOP: 13,
  OFFICE: 14,
  FACTORY: 15,
  NAGAYA: 16,
  GATE: 17,
} as const;

type Role = 'front' | 'back' | 'house' | 'row' | 'hall' | 'wall' | 'barracks' | 'temple' | 'gate' | 'office' | 'danchi' | 'factory';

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

// ---------------------------------------------------------------- geography
/** The edge of the Musashino terrace, lowland to its east: [lat, lon of the edge]. */
const BLUFF: [number, number][] = [
  [35.45, 139.64],
  [35.55, 139.69],
  [35.6, 139.728],
  [35.62, 139.735],
  [35.655, 139.745],
  [35.668, 139.75],
  [35.685, 139.758],
  [35.7, 139.765],
  [35.712, 139.772],
  [35.738, 139.762],
  [35.755, 139.737],
  [35.78, 139.72],
  [35.8, 139.66],
  [35.86, 139.6],
];
function upland(lon: number, lat: number): boolean {
  for (let i = 0; i + 1 < BLUFF.length; i++) {
    const [la, oa] = BLUFF[i], [lb, ob] = BLUFF[i + 1];
    if (lat >= la && lat <= lb) return lon < oa + ((lat - la) / (lb - la)) * (ob - oa);
  }
  return false;
}
const DEG = Math.PI / 180;
/** The old town's grid: Nihonbashi to Ginza runs about 32 degrees west of south. */
const EDO_ANGLE = Math.atan2(1365, -851);

/** Centres of the city, [lon, lat, radius km, from year, weight]. */
const CORES: [number, number, number, number, number][] = [
  [139.7744, 35.684, 2.2, 1600, 1],
  [139.765, 35.6717, 1.3, 1872, 0.95],
  [139.764, 35.681, 0.9, 1890, 1],
  [139.77, 35.695, 1.3, 1600, 0.75],
  [139.774, 35.709, 1.0, 1700, 0.6],
  [139.796, 35.712, 1.0, 1700, 0.65],
  [139.7, 35.69, 1.7, 1925, 1],
  [139.701, 35.658, 1.3, 1930, 0.9],
  [139.711, 35.73, 1.3, 1950, 0.85],
  [139.739, 35.628, 0.9, 1960, 0.6],
  [139.735, 35.665, 1.3, 1960, 0.7],
  [139.814, 35.697, 0.8, 1960, 0.55],
  [139.716, 35.562, 0.9, 1960, 0.45],
  [139.58, 35.703, 0.8, 1960, 0.45],
  [139.7, 35.531, 1.2, 1960, 0.6],
  [139.668, 35.706, 0.7, 1960, 0.45],
  [139.773, 35.7, 0.8, 1950, 0.7],
];
function centrality(lon: number, lat: number, year: number): number {
  let c = 0;
  for (const [cl, ca, km, from, w] of CORES) {
    const dx = (lon - cl) * 90.4, dz = (lat - ca) * 110.95;
    const d2 = (dx * dx + dz * dz) / (km * km);
    c = Math.max(c, w * smooth(from - 5, from + 25, year) * Math.exp(-d2));
  }
  // Postwar: the whole inner city goes mid-rise, less so outward.
  const dp = Math.hypot((lon - 139.7528) * 90.4, (lat - 35.6852) * 110.95);
  c = Math.max(c, smooth(1955, 1990, year) * 0.55 * (1 - smooth(3, 13, dp)));
  return Math.min(1, c);
}
const inBox = (lon: number, lat: number, b: [number, number, number, number]) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
const GINZA: [number, number, number, number] = [139.759, 35.665, 139.772, 35.677];
const MARUNOUCHI: [number, number, number, number] = [139.757, 35.674, 139.768, 35.691];
const KASUMIGASEKI: [number, number, number, number] = [139.743, 35.67, 139.756, 35.678];
const TEMPLE_TOWNS: [number, number, number][] = [
  [139.793, 35.713, 0.9],
  [139.748, 35.657, 0.7],
  [139.77, 35.725, 0.9],
  [139.722, 35.687, 0.7],
  [139.8, 35.674, 0.7],
  [139.735, 35.703, 0.6],
  [139.733, 35.638, 0.7],
];

// ---------------------------------------------------------------- districts
type Kind = 'chonin' | 'yashiki' | 'office' | 'suburb' | 'danchi' | 'industrial';
interface District {
  id: number;
  sx: number;
  sz: number;
  cos: number;
  sin: number;
  kind: Kind;
  up: boolean;
  born: number;
  /** Yashiki broken up into lots / an estate built. */
  subdiv: number;
  bu: number;
  bv: number;
  street: number;
  warp: number;
  temple: number;
}
const DS = 90;

export class FabricPlan {
  private readonly districts = new Map<number, District>();
  constructor(private readonly world: FabricWorld, private readonly lite: boolean) {}

  private seedPos(i: number, j: number): [number, number] {
    return [(i + 0.15 + 0.7 * hash2(i, j, 1)) * DS, (j + 0.15 + 0.7 * hash2(i, j, 2)) * DS];
  }

  private district(i: number, j: number): District {
    const key = (i + 4096) * 8192 + (j + 4096);
    let d = this.districts.get(key);
    if (d) return d;
    const [sx, sz] = this.seedPos(i, j);
    const [lon, lat] = toLonLat(sx, sz);
    const h = hash2(i, j, 3), h2 = hash2(i, j, 4), h3 = hash2(i, j, 5);
    const up = upland(lon, lat);
    let born = this.world.birthAt(sx, sz);
    if (born >= NEVER) {
      // A seed in the water or outside the city: its district takes the earliest year around it.
      for (const [ox, oz] of [[30, 0], [-30, 0], [0, 30], [0, -30], [20, 20], [-20, -20], [20, -20], [-20, 20]]) born = Math.min(born, this.world.birthAt(sx + ox, sz + oz));
      if (born >= NEVER) born = 1990;
    }
    const dPal = Math.hypot(sx, sz);
    let kind: Kind;
    if (inBox(lon, lat, MARUNOUCHI) || inBox(lon, lat, KASUMIGASEKI)) kind = 'office';
    else if (born < 1868) {
      const castle = dPal < 160 && lon < 139.768;
      kind = castle ? 'yashiki' : up ? (h < 0.72 ? 'yashiki' : 'chonin') : h < 0.12 && dPal > 250 ? 'yashiki' : 'chonin';
    } else if (born < 1985 && born > 1952 && h < 0.13 && dPal > 500) kind = 'danchi';
    else if (!up && born > 1895 && born < 1965 && (lon > 139.8 || lat < 35.6) && h < 0.4) kind = 'industrial';
    else kind = 'suburb';

    let ang: number;
    if (kind === 'chonin' && !up && Math.hypot(lon - 139.772, (lat - 35.682) * 1.23) < 0.03) ang = EDO_ANGLE + (h2 - 0.5) * 8 * DEG;
    else if (!up && lon > 139.795 && lon < 139.86 && lat > 35.66 && lat < 35.72) ang = (h2 - 0.5) * 6 * DEG; // Honjo-Fukagawa's grid
    else ang = h2 * Math.PI;
    const warp = up ? (kind === 'yashiki' ? 3 : 2.2 + 1.5 * h3) : kind === 'chonin' ? 0.3 : 0.8 + h3;
    let bu = 6, bv = 3.8, street = 0.55;
    if (kind === 'chonin') (bu = 11.2 + h3 * 1.6), (bv = 11.2 + h2 * 1.6), (street = 0.9);
    else if (kind === 'yashiki') (bu = 17 + h3 * 9), (bv = 15 + h2 * 7), (street = 1.1);
    else if (kind === 'office') (bu = 10), (bv = 10), (street = 1.6), (ang = Math.round(ang / (Math.PI / 2)) * (Math.PI / 2) + EDO_ANGLE * 0 + (-12 * DEG));
    else if (kind === 'danchi') (bu = 15), (bv = 9), (street = 1);
    else if (kind === 'industrial') (bu = 14 + h3 * 4), (bv = 9 + h2 * 3), (street = 1.2);
    else if (!up) (bu = 6 + h3 * 2), (bv = 3.4 + h2 * 0.8), (street = 0.5);
    else (bu = 5 + h3 * 3), (bv = 3.4 + h2 * 1.2), (street = 0.5);
    let temple = 0.03;
    for (const [tl, ta, km] of TEMPLE_TOWNS) if (Math.hypot((lon - tl) * 90.4, (lat - ta) * 110.95) < km) temple = 0.3;
    if (born >= 1868) temple = 0.015;
    const subdiv = kind === 'yashiki' ? (dPal < 200 ? 1874 + h3 * 22 : 1872 + h3 * 38) : kind === 'office' ? 1890 + h3 * 8 : kind === 'danchi' ? Math.max(born, 1956 + h3 * 18) : born;
    d = { id: key, sx, sz, cos: Math.cos(ang), sin: Math.sin(ang), kind, up, born, subdiv, bu, bv, street, warp, temple };
    this.districts.set(key, d);
    return d;
  }

  /** The nearest and second-nearest district seeds of a point. */
  private owner(x: number, z: number): { d: District; gap: number } {
    const i0 = Math.floor(x / DS), j0 = Math.floor(z / DS);
    let best = Infinity, second = Infinity, bi = 0, bj = 0;
    for (let i = i0 - 1; i <= i0 + 1; i++)
      for (let j = j0 - 1; j <= j0 + 1; j++) {
        const [sx, sz] = this.seedPos(i, j);
        const dd = Math.hypot(x - sx, z - sz);
        if (dd < best) (second = best), (best = dd), (bi = i), (bj = j);
        else if (dd < second) second = dd;
      }
    return { d: this.district(bi, bj), gap: second - best };
  }

  /** Build one chunk of the city. */
  chunk(ci: number, cj: number): ChunkData {
    const x0 = ci * CHUNK, z0 = cj * CHUNK, x1 = x0 + CHUNK, z1 = z0 + CHUNK;
    const lots: { x: number; z: number; yaw: number; seed: number; w: number; d: number; gens: Gen[] }[] = [];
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

        const emit = (p: Proto, _d: District) => {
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
          const r = Math.max(p.w, p.d) * 0.5;
          const own = this.owner(wx, wz);
          if (own.d.id !== D.id || own.gap < 2 * (r * 0.8 + 0.35)) return;
          this.place(D, p, wx, wz, D_YAW(D) + yaw, lots, trees);
        };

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

        const K = D.kind;
        // Around Marunouchi and Kasumigaseki every district leaves the office quarter to the office pass.
        const [slon, slat] = toLonLat(D.sx, D.sz);
        const officeNear = Math.hypot((slon - 139.757) * 90.4, (slat - 35.68) * 110.95) < 2.6;
        const em = (p: Proto) => emit(officeNear && !p.only ? { ...p, only: 'other' } : p, D);
        const emT = (p: Proto) => em(p);
        if (K === 'chonin') {
          blocks(D.bu, D.bv, D.street, 11, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id) * 4294967296);
            if (R() < D.temple) return templeBlock(u0, v0, u1, v1, R, emT);
            chonin(u0, v0, u1, v1, R, em);
          });
        } else if (K === 'yashiki' || K === 'office') {
          blocks(D.bu, D.bv, D.street, 21, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 5) * 4294967296);
            if (D.born < 1868) {
              if (R() < D.temple * 0.7) return templeBlock(u0, v0, u1, v1, R, emT);
              yashiki(u0, v0, u1, v1, R, D.subdiv, em);
            }
          });
          blocks(5.5, 4, 0.55, 41, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 13) * 4294967296);
            houses(u0, v0, u1, v1, R, D.subdiv + 2, D.up, (p) => emit({ ...p, only: 'other' }, D));
          });
        } else if (K === 'danchi') {
          blocks(D.bu, D.bv, D.street, 51, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 17) * 4294967296);
            if (R() < 0.25) return houses(u0, v0, u1, v1, R, 0, D.up, em);
            danchi(u0, v0, u1, v1, R, D.subdiv, em);
          });
        } else if (K === 'industrial') {
          blocks(D.bu, D.bv, D.street, 61, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 19) * 4294967296);
            if (R() < 0.3) return houses(u0, v0, u1, v1, R, 0, false, em);
            factories(u0, v0, u1, v1, R, em);
          });
        } else {
          blocks(D.bu, D.bv, D.street, 71, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 23) * 4294967296);
            if (R() < D.temple) return templeBlock(u0, v0, u1, v1, R, emT);
            houses(u0, v0, u1, v1, R, 0, D.up, em);
          });
        }
        if (officeNear) {
          // The office quarter: daimyō compounds in Edo (the daimyō-kōji), then Meiji brick, then offices.
          const sub = 1888 + hash2(di, dj, 8) * 8;
          if (D.born < 1868)
            blocks(18, 16, 1.2, 81, (u0, v0, u1, v1, bi, bj) => {
              const R = rng(hash2(bi, bj, D.id + 29) * 4294967296);
              yashiki(u0, v0, u1, v1, R, sub, (p) => emit({ ...p, only: 'office' }, D));
            });
          blocks(10, 10, 1.6, 31, (u0, v0, u1, v1, bi, bj) => {
            const R = rng(hash2(bi, bj, D.id + 9) * 4294967296);
            offices(u0, v0, u1, v1, R, sub + 2, (p) => emit({ ...p, only: 'office' }, D));
          });
        }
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
  private place(D: District, p: Proto, x: number, z: number, yaw: number, lots: { x: number; z: number; yaw: number; seed: number; w: number; d: number; gens: Gen[] }[], trees: number[]): void {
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
    if (p.only && (inBox(lon, lat, MARUNOUCHI) || inBox(lon, lat, KASUMIGASEKI)) !== (p.only === 'office')) return;
    const ctx: PickCtx = { lon, lat, R, ginza: inBox(lon, lat, GINZA), up: D.up, nearRoad: cl.nearRoad, roadFrom: cl.roadFrom, base: p.floors ?? 0 };
    const gens = history(p.role, birth, end, gaps, ctx);
    if (!gens.length) return;
    lots.push({ x, z, yaw, seed: R(), w: p.w, d: p.d, gens });
  }
}

const D_YAW = (D: District) => Math.atan2(D.sin, D.cos);

// ---------------------------------------------------------------- history of a lot
interface PickCtx {
  lon: number;
  lat: number;
  R: () => number;
  ginza: boolean;
  up: boolean;
  nearRoad: number;
  roadFrom: number;
  base: number;
}

function pick(role: Role, y: number, c: PickCtx): { type: number; floors: number } {
  const r = c.R();
  let k = centrality(c.lon, c.lat, y);
  if (c.nearRoad < 2.5 && y >= c.roadFrom && y > 1930) k = Math.min(1, k + 0.35);
  switch (role) {
    case 'front':
    case 'row':
      if (y < 1868) {
        if (role === 'row') return { type: T.NAGAYA, floors: 1 };
        return { type: T.MACHIYA, floors: r < (y < 1720 ? 0.3 : 0.62) ? 2 : 1 };
      }
      if (y < 1923) {
        if (c.ginza && y >= 1872 && r < 0.85) return { type: T.BRICK, floors: 2 };
        if (k > 0.7 && r < 0.08 + Math.max(0, y - 1890) / 160) return { type: r < 0.5 ? T.BRICK : T.STONE, floors: 3 };
        if (role === 'row' && r < 0.5) return { type: T.NAGAYA, floors: 1 + (r < 0.2 ? 1 : 0) };
        return { type: T.WOOD2, floors: r < 0.78 ? 2 : 1 };
      }
      if (y < 1945) {
        if (r < 0.03 + 0.45 * k * k) return { type: T.CONC, floors: 3 + Math.floor(c.R() * 3.4 * k) };
        return { type: T.WOOD2, floors: r < 0.85 ? 2 : 1 };
      }
      if (y < 1958) {
        if (k > 0.55 && r < 0.3 * k) return { type: T.CONC, floors: 3 + Math.floor(c.R() * 3) };
        return { type: T.WOOD2, floors: r < 0.7 ? 2 : 1 };
      }
      {
        const pm = Math.min(0.93, 0.04 + 0.95 * k * (y > 1975 ? 1 : 0.75));
        if (r < pm) return { type: T.MID, floors: 4 + Math.floor(c.R() * (3 + 7 * k)) };
        if (r < pm + 0.22) return { type: T.SHOP, floors: 3 + Math.floor(c.R() * 3) };
        return { type: y > 1988 ? T.HOUSE2 : T.HOUSE, floors: c.R() < 0.85 ? 2 : 3 };
      }
    case 'back':
      if (y < 1868) return r < 0.42 ? { type: T.KURA, floors: 2 } : { type: T.NAGAYA, floors: 1 };
      if (y < 1923) return r < 0.25 ? { type: T.KURA, floors: 2 } : { type: r < 0.6 ? T.NAGAYA : T.WOOD2, floors: r < 0.8 ? 1 : 2 };
      if (y < 1958) return r < 0.15 * k ? { type: T.CONC, floors: 3 } : { type: T.WOOD2, floors: r < 0.6 ? 2 : 1 };
      if (r < 0.65 * k) return { type: T.MID, floors: 3 + Math.floor(c.R() * 6 * k) };
      return { type: y > 1988 ? T.HOUSE2 : T.HOUSE, floors: c.R() < 0.7 ? 2 : 3 };
    case 'house':
      if (y < 1868) return { type: T.WOOD2, floors: 1 };
      if (y < 1958) return { type: T.WOOD2, floors: r < (c.up ? 0.35 : 0.6) ? 2 : 1 };
      if (r < 0.03 + 0.5 * k) return { type: T.MID, floors: 3 + Math.floor(c.R() * (2 + 5 * k)) };
      if (r < 0.06 + 0.6 * k) return { type: T.SHOP, floors: 3 };
      return { type: y > 1988 ? T.HOUSE2 : T.HOUSE, floors: c.R() < 0.88 ? 2 : 3 };
    case 'hall':
      return { type: T.HALL, floors: 1 };
    case 'wall':
      return { type: T.WALL, floors: 1 };
    case 'barracks':
      return { type: T.NAGAYA, floors: c.base || 1 };
    case 'temple':
      return { type: T.TEMPLE, floors: 1 };
    case 'gate':
      return { type: T.GATE, floors: 1 };
    case 'office':
      if (y < 1923) return r < 0.65 ? { type: T.BRICK, floors: 3 } : { type: T.STONE, floors: 4 };
      if (y < 1958) return { type: T.OFFICE, floors: 6 + Math.floor(r * 3) };
      return { type: T.OFFICE, floors: 8 + Math.floor(r * 2) };
    case 'danchi':
      if (y < 1995) return { type: T.DANCHI, floors: c.base || 4 + Math.floor(r * 2) };
      return { type: T.MID, floors: 8 + Math.floor(r * 7) };
    case 'factory':
      if (y < 1980) return { type: T.FACTORY, floors: r < 0.8 ? 1 : 2 };
      return r < 0.5 ? { type: T.MID, floors: 6 + Math.floor(c.R() * 8) } : { type: T.FACTORY, floors: 1 };
  }
}

/** When a lot is rebuilt anyway (not by disaster): [from, to, probability] by role. */
function renewals(role: Role, birth: number, c: PickCtx): number[] {
  const out: number[] = [];
  const R = c.R;
  const add = (a: number, b: number, p: number) => {
    if (R() < p) out.push(a + R() * (b - a));
  };
  const k = centrality(c.lon, c.lat, 1990);
  switch (role) {
    case 'front':
    case 'row':
    case 'back':
      if (birth < 1868) add(1872, 1915, role === 'back' ? 0.4 : 0.7);
      add(1955, 1985, 0.25 + 0.7 * k);
      add(1986, 2018, 0.3 + 0.3 * k);
      break;
    case 'house':
      add(1955, 1975, 0.5);
      add(1980, 2020, 0.6);
      break;
    case 'office':
      add(1926, 1938, 0.6);
      add(1958, 1975, 0.85);
      break;
    case 'danchi':
      add(1998, 2022, 0.3);
      break;
    case 'factory':
      add(1980, 2015, 0.45);
      break;
  }
  return out.sort((a, b) => a - b);
}

function history(role: Role, birth: number, end: number, gaps: { y: number; rebuilt: number }[], c: PickCtx): Gen[] {
  const ev: { y: number; d: boolean; rebuilt: number }[] = gaps.map((g) => ({ y: g.y, d: true, rebuilt: g.rebuilt }));
  for (const y of renewals(role, birth, c)) ev.push({ y, d: false, rebuilt: 0 });
  ev.sort((a, b) => a.y - b.y);
  const gens: Gen[] = [];
  const start = (s: number) => {
    const p = pick(role, s, c);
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
      const p = pick(role, e.y, c);
      if (p.type === last.type && Math.abs(p.floors - last.floors) < 1) continue;
      last.e = e.y;
      gens.push({ s: e.y + 0.6, e: NEVER, type: p.type, floors: p.floors, burn: false });
    }
  }
  gens[gens.length - 1].e = Math.min(gens[gens.length - 1].e, end);
  if (gens.length > MAX_GENS) gens.splice(1, gens.length - MAX_GENS);
  return gens;
}

// ---------------------------------------------------------------- block layouts (local u, v; units)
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
  /** Only inside (or only outside) the office districts. */
  only?: 'office' | 'other';
}
type Emit = (p: Proto) => void;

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

/** An Edo block: machiya along all four streets, kura and back-alley nagaya behind, the open middle. */
function chonin(u0: number, v0: number, u1: number, v1: number, R: () => number, emit: Emit) {
  const dep = 1.4 + R() * 0.6;
  const kura = (cu: number, cv: number, inU: number, inV: number, yaw: number) => {
    if (R() < 0.35) emit({ u: cu + inU * (dep + 0.85), v: cv + inV * (dep + 0.85), yaw, w: 0.45 + R() * 0.15, d: 0.6 + R() * 0.15, role: 'back' });
  };
  // North and south sides run the block's full length; east and west fit between.
  side(u0, v0, u1 - u0, 1, 0, 0, 1, Math.PI, R, 0.5, 1.05, dep, dep + 0.3, 'front', emit, (cu, cv) => kura(cu, cv, 0, 1, Math.PI));
  side(u0, v1, u1 - u0, 1, 0, 0, -1, 0, R, 0.5, 1.05, dep, dep + 0.3, 'front', emit, (cu, cv) => kura(cu, cv, 0, -1, 0));
  side(u0, v0 + dep + 0.3, v1 - v0 - 2 * (dep + 0.3), 0, 1, 1, 0, Math.PI / 2, R, 0.5, 1.05, dep, dep + 0.2, 'front', emit);
  side(u1, v0 + dep + 0.3, v1 - v0 - 2 * (dep + 0.3), 0, 1, -1, 0, -Math.PI / 2, R, 0.5, 1.05, dep, dep + 0.2, 'front', emit);
  // Back-alley tenements (ura-nagaya): rows of them filling the middle, alleys between,
  // now and then an open yard (the kaisho) left in the centre.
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

/** A daimyō compound: a wall with barracks along it, the halls inside, a garden of trees. Until broken up. */
function yashiki(u0: number, v0: number, u1: number, v1: number, R: () => number, until: number, emit: Emit) {
  const i = 0.25;
  const a = u0 + i, b = u1 - i, c = v0 + i, d = v1 - i;
  const wall = (u: number, v: number, len: number, yaw: number) => emit({ u, v, yaw, w: len, d: 0.07, role: 'wall', until });
  wall((a + b) / 2, c, b - a, 0);
  wall((a + b) / 2, d, b - a, 0);
  wall(a, (c + d) / 2, d - c, Math.PI / 2);
  wall(b, (c + d) / 2, d - c, Math.PI / 2);
  // Barracks (nagaya) along the front wall, with its gate in the middle.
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
  E({ u: cu, v: cv - H * 0.05, yaw: 0, w: hw, d: hd, role: 'temple' });
  E({ u: cu, v: v1 - 0.35, yaw: 0, w: 0.7, d: 0.4, role: 'gate' });
  if (W > 4) E({ u: cu + hw * 0.5 + 0.8, v: cv + 0.6, yaw: Math.PI / 2, w: hd * 0.7, d: 0.8, role: 'hall' });
  E({ u: cu, v: v0 + 0.2, yaw: 0, w: W - 0.4, d: 0.07, role: 'wall' });
  for (let k = 0; k < Math.floor(W * H * 0.08); k++) {
    const tu = u0 + 0.4 + R() * (W - 0.8), tv = v0 + 0.4 + R() * (H - 0.8);
    if (Math.abs(tu - cu) < hw * 0.6 + 0.3 && Math.abs(tv - cv) < hd * 0.6 + 0.3) continue;
    E({ u: tu, v: tv, yaw: 0, w: 0.4 + R() * 0.5, d: 0, role: 'temple', tree: true });
  }
}

/** Suburban blocks: two rows of house lots back to back, small gardens. */
function houses(u0: number, v0: number, u1: number, v1: number, R: () => number, from: number, up: boolean, emit: Emit) {
  const half = (v1 - v0) / 2;
  const dense = !up && R() < 0.6;
  for (const [vEdge, inV, yaw] of [[v0, 1, Math.PI], [v1, -1, 0]] as [number, number, number][]) {
    let t = 0;
    const len = u1 - u0;
    while (t < len - 0.5) {
      const w = Math.min(len - t, dense ? 0.6 + R() * 0.4 : 0.85 + R() * 0.6);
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

function danchi(u0: number, v0: number, u1: number, v1: number, R: () => number, from: number, emit: Emit) {
  const H = v1 - v0, W = u1 - u0;
  const rows = Math.max(1, Math.floor(H / 3.2));
  const fl = 4 + (R() < 0.4 ? 1 : 0);
  for (let k = 0; k < rows; k++) {
    const v = v0 + ((k + 0.5) / rows) * H;
    const len = Math.min(W - 1, 4 + R() * 3);
    emit({ u: u0 + W / 2 + (R() - 0.5) * (W - len - 1), v, yaw: 0, w: len, d: 0.95, role: 'danchi', from, spread: 3, floors: fl });
    for (let t = 0; t < 3; t++) emit({ u: u0 + 0.5 + R() * (W - 1), v: v + 1.5, yaw: 0, w: 0.35 + R() * 0.3, d: 0, role: 'danchi', tree: true, from: from + 3 });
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

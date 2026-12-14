import { BoxGeometry, Color, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, Vector4, type Material, type Mesh } from 'three';

import { reservedGround } from '../../city/current';
import { groundAt } from '../../city/ground';
import { isLand } from '../../city/layers/land';
import type { CityContext, CityLayer } from '../../city/types';

/**
 * Shanghai's housing estates seen from afar: the workers' new villages
 * (1952-1990, five- and six-storey walk-up slabs in rows) and the tower-block
 * estates (xiaoqu) of the megacity (1990-, rows of 11- to 33-storey towers
 * facing south) that cover the outer districts - Pudong beyond Lujiazui,
 * Minhang, Baoshan, Jiading, Songjiang - and replace some of the old lanes.
 *
 * The ordinary city (the fabric layer) builds real streets and lots only
 * within a few kilometres of where the camera looks; beyond that it is a flat
 * carpet of roofs, which for a city of high-rise estates reads as grey ground.
 * This layer stands the estates up there: one instanced box per building,
 * placed in 190 m compounds over the built-up extent of each year
 * (extent.json), kept off water, parks, airports, the main roads and
 * railways, the real towers (towers.json) and the landmarks' ground. Each
 * rises from the ground in its year, and sinks away where the fabric's
 * detailed city takes over (the same focus circle), so the two never stand
 * on each other. Lit windows at night. setYear moves one uniform.
 */

type Ring = [number, number][];
interface Extent {
  year: number;
  rings: Ring[];
}
interface Line {
  kind: string;
  line: [number, number][];
}

const CELL = 19; // compound, scene units (190 m)
const BUDGET = 110_000;
const BUDGET_LITE = 26_000;
const TILE = 300; // instanced meshes of 3 km squares, for culling
/** Tiles nearer than this (units) draw all their buildings; farther ones thin out. */
const FULL = 900;

/** Areas without housing estates: [w, s, e, n] and the share of compounds still built there. */
const SPARSE: [number, number, number, number, number][] = [
  [121.492, 31.226, 121.518, 31.249, 0], // Lujiazui: the real towers and the business district's own plan
  [121.479, 31.2335, 121.4875, 31.2475, 0], // the Bund
  [121.32, 31.18, 121.355, 31.21, 0], // Hongqiao airport
  [121.295, 31.185, 121.322, 31.205, 0.1], // Hongqiao station and hub
  [121.76, 31.1, 121.84, 31.21, 0], // Pudong airport
  [121.65, 31.13, 121.685, 31.16, 0], // Shanghai Disney Resort
  [121.41, 31.37, 121.52, 31.43, 0.05], // Baosteel
  [121.56, 31.32, 121.67, 31.38, 0.1], // Waigaoqiao: the port and the free-trade zone
  [121.42, 30.98, 121.49, 31.03, 0.05], // Wujing's chemical works
  [121.575, 31.24, 121.635, 31.28, 0.45], // Jinqiao's export zone
  [121.57, 31.18, 121.63, 31.215, 0.35], // Zhangjiang's science park
  [121.38, 31.16, 121.41, 31.18, 0.4], // Caohejing's science park
  [121.465, 31.165, 121.505, 31.195, 0.15], // the Expo grounds
  [121.18, 31.08, 121.23, 31.12, 0.3], // Sheshan's hills and villas
  [121.555, 31.205, 121.58, 31.225, 0.2], // Century Park and the Science and Technology Museum
];
/** The French Concession: its villas and lanes are kept; few towers. */
const FRENCH: [number, number, number, number] = [121.43, 31.2, 121.475, 31.226];

function hash(a: number, b: number, s = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth value noise over cells of `size` units. */
function noise(x: number, z: number, size: number, s: number): number {
  const fx = x / size, fz = z / size;
  const i = Math.floor(fx), j = Math.floor(fz);
  let u = fx - i, v = fz - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** Inside intervals of a horizontal line z through rings (even-odd), sorted x pairs. */
function crossings(rings: Ring[], z: number): number[] {
  const xs: number[] = [];
  for (const r of rings)
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [xi, zi] = r[i], [xj, zj] = r[j];
      if (zi > z !== zj > z) xs.push(xi + ((z - zi) * (xj - xi)) / (zj - zi));
    }
  return xs.sort((a, b) => a - b);
}
const inside = (xs: number[], x: number) => {
  let n = 0;
  for (const v of xs) if (v < x) n++;
  return (n & 1) === 1;
};

function inRing(x: number, z: number, r: Ring): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Segments in a hash of 20-unit cells, for "is this near a road or railway". */
class SegHash {
  private m = new Map<number, number[]>();
  add(ax: number, az: number, bx: number, bz: number, hw: number) {
    const H = 20;
    const i0 = Math.floor((Math.min(ax, bx) - hw) / H), i1 = Math.floor((Math.max(ax, bx) + hw) / H);
    const j0 = Math.floor((Math.min(az, bz) - hw) / H), j1 = Math.floor((Math.max(az, bz) + hw) / H);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 400) return;
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const k = i * 65536 + j;
        let l = this.m.get(k);
        if (!l) this.m.set(k, (l = []));
        l.push(ax, az, bx, bz, hw);
      }
  }
  near(x: number, z: number, r: number): boolean {
    const l = this.m.get(Math.floor(x / 20) * 65536 + Math.floor(z / 20));
    if (!l) return false;
    for (let k = 0; k < l.length; k += 5) {
      const ax = l[k], az = l[k + 1], bx = l[k + 2], bz = l[k + 3];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(x - ax - t * dx, z - az - t * dz) < l[k + 4] + r) return true;
    }
    return false;
  }
}

/** Box hash (towers.json footprints, parks' bounding boxes). */
class BoxHash {
  private m = new Map<number, number[]>();
  add(x0: number, z0: number, x1: number, z1: number) {
    const H = 20;
    for (let i = Math.floor(x0 / H); i <= Math.floor(x1 / H); i++)
      for (let j = Math.floor(z0 / H); j <= Math.floor(z1 / H); j++) {
        const k = i * 65536 + j;
        let l = this.m.get(k);
        if (!l) this.m.set(k, (l = []));
        l.push(x0, z0, x1, z1);
      }
  }
  hit(x: number, z: number, r: number): boolean {
    const l = this.m.get(Math.floor(x / 20) * 65536 + Math.floor(z / 20));
    if (!l) return false;
    for (let k = 0; k < l.length; k += 4) if (x + r > l[k] && x - r < l[k + 2] && z + r > l[k + 1] && z - r < l[k + 3]) return true;
    return false;
  }
}

/** One building: centre, yaw, size (metres), floors, years, tint. */
interface B {
  x: number;
  z: number;
  yaw: number;
  w: number;
  d: number;
  floors: number;
  floorH: number;
  from: number;
  to: number;
  tint: string;
  pri: number;
  /** A row of n towers of width tw (metres) as one box, the gaps cut by the shader (n = 1: one building). */
  n: number;
  tw: number;
}

const TOWER_TINTS = ['#ece8de', '#e4dccb', '#d6d4ce', '#f0eee9', '#ddd2bc', '#e6dfc8', '#c9cccc', '#d9c6b0', '#e0ddd6', '#cfcac0'];
const WALKUP_TINTS = ['#dcd5c4', '#d2c9b2', '#c8c2b4', '#d0bca6', '#d8d1c0', '#c4bcaa'];
const OFFICE_TINTS = ['#9fb0bc', '#8d9aa6', '#b8bfc4', '#7d8c98'];

export function estates(): CityLayer {
  let ctx: CityContext;
  const meshes: InstancedMesh[] = [];
  const u = {
    uYear: { value: 2025 },
    uNight: { value: 0 },
    uFocus: { value: new Vector4(0, 0, 230, 180) },
  };
  let focus: Vector4 | null = null;
  let look = 0;
  const fwd = new Vector3();

  function plan(ext: Extent[], towersJson: { fp: [number, number][] }[], roads: Line[], rail: Line[], parks: { ring: [number, number][] }[]): B[] {
    const P = (r: [number, number][]): Ring => r.map(([lon, lat]) => ctx.toXZ(lon, lat));
    const snaps = ext.filter((e) => e.year >= 1949 && e.rings?.length).sort((a, b) => a.year - b.year).map((e) => ({ year: e.year, rings: e.rings.map(P) }));
    if (!snaps.length) return [];
    const last = snaps[snaps.length - 1];
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of last.rings) for (const [x, z] of r) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z));

    const ways = new SegHash();
    const CLEAR: Record<string, number> = { expressway: 3.2, arterial: 2.2, mainline: 2.2, highspeed: 2.6, commuter: 1.8, monorail: 1.6 };
    for (const r of [...roads, ...rail]) {
      const hw = CLEAR[r.kind];
      if (!hw || !r.line || r.line.length < 2) continue;
      const pts = P(r.line);
      for (let i = 0; i + 1 < pts.length; i++) ways.add(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], hw);
    }
    const tall = new BoxHash();
    for (const t of towersJson) {
      if (!t.fp?.length) continue;
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
      for (const [lon, lat] of t.fp) {
        const [x, z] = ctx.toXZ(lon, lat);
        (a = Math.min(a, x)), (b = Math.min(b, z)), (c = Math.max(c, x)), (d = Math.max(d, z));
      }
      tall.add(a - 1.5, b - 1.5, c + 1.5, d + 1.5);
    }
    const parkRings = parks
      .filter((p) => p.ring?.length > 2)
      .map((p) => {
        const r = P(p.ring);
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
        for (const [x, z] of r) (a = Math.min(a, x)), (b = Math.min(b, z)), (c = Math.max(c, x)), (d = Math.max(d, z));
        return { r, a, b, c, d };
      });
    const inPark = (x: number, z: number) => parkRings.some((p) => x > p.a && x < p.c && z > p.b && z < p.d && inRing(x, z, p.r));
    const reserved = reservedGround().map(([lon, lat, rm, from]) => {
      const [x, z] = ctx.toXZ(lon, lat);
      return { x, z, r: rm / 10 + 3, from };
    });
    const sparse = SPARSE.map(([w, s, e, n, share]) => {
      const [a, d] = ctx.toXZ(w, s), [c, b] = ctx.toXZ(e, n);
      return { a, b, c, d, share };
    });
    const [fa, fd] = ctx.toXZ(FRENCH[0], FRENCH[1]), [fc, fb] = ctx.toXZ(FRENCH[2], FRENCH[3]);

    const out: B[] = [];
    const ni = Math.ceil((x1 - x0) / CELL), nj = Math.ceil((z1 - z0) / CELL);
    for (let j = 0; j < nj; j++) {
      const zc = z0 + (j + 0.5) * CELL;
      const rows = snaps.map((s) => crossings(s.rings, zc));
      for (let i = 0; i < ni; i++) {
        const xc = x0 + (i + 0.5) * CELL;
        let s = -1;
        for (let k = 0; k < snaps.length; k++)
          if (inside(rows[k], xc)) {
            s = k;
            break;
          }
        if (s < 0) continue;
        const h = hash(i, j, 1), h2 = hash(i, j, 2), h3 = hash(i, j, 3), h4 = hash(i, j, 4);
        // The year the compound is first built: the old city (inside the 1949 extent) is older.
        const prev = s > 0 ? snaps[s - 1].year : 1900;
        const birth = s === 0 ? 1900 : prev + (snaps[s].year - prev) * (0.15 + 0.85 * (0.6 * h + 0.4 * noise(xc, zc, 160, 9)));
        let keep = 1;
        for (const q of sparse) if (xc > q.a && xc < q.c && zc > q.b && zc < q.d) keep = Math.min(keep, q.share);
        if (h4 >= keep) continue;
        if (!isLand(xc, zc, 2025) || inPark(xc, zc)) continue;
        if (reserved.some((v) => Math.hypot(xc - v.x, zc - v.z) < v.r + CELL * 0.4)) continue;

        // What the compound is. Neighbourhoods cluster (noise), compounds vary (hash).
        const hood = noise(xc, zc, 220, 5);
        const tallHood = noise(xc, zc, 300, 7);
        const french = xc > fa && xc < fc && zc > fb && zc < fd;
        const km = Math.hypot(xc, zc) / 100;
        let kind: 'none' | 'walkup' | 'towers' | 'slabs' | 'office' = 'none';
        let from = birth + 0.5 + h2 * 2;
        let replaced = NaN;
        if (s === 0) {
          // The old city: some lane blocks are cleared for towers from the 1990s.
          const p = (french ? 0.12 : 0.32) * (0.5 + hood);
          if (h < p) {
            kind = h3 < 0.2 ? 'office' : 'towers';
            from = 1994 + h2 * 24;
          }
        } else if (birth < 1990) {
          // The workers' new villages: rows of walk-ups; a few cleared again for towers after 2000.
          if (h < 0.62 * (0.6 + 0.8 * hood)) {
            kind = 'walkup';
            from = Math.max(1952, birth + 1 + h2 * 3);
            if (h3 < 0.22) replaced = 2001 + h2 * 18;
          }
        } else {
          // The megacity: tower estates, the 1990s' slab blocks and walk-ups, offices by the main roads.
          const late = birth >= 2000;
          const p = (late ? 0.72 : 0.6) * (0.6 + 0.8 * hood) * (km > 22 ? 0.8 : 1);
          if (h < p) kind = h3 < 0.06 ? 'office' : h3 < (late ? 0.22 : 0.45) ? 'walkup' : h3 < (late ? 0.42 : 0.75) ? 'slabs' : 'towers';
          from = birth + 0.5 + h2 * 3;
        }
        if (kind === 'none') continue;

        // The compound's frame: a little off the compass (estates face south), set back from its roads.
        const yaw = (h2 - 0.5) * 0.28 + (noise(xc, zc, 400, 11) - 0.5) * 0.3;
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const half = CELL * 0.5 - 1.6 - h3 * 0.8;
        const free = (lu: number, lv: number, r: number) => {
          const x = xc + lu * cs - lv * sn, z = zc + lu * sn + lv * cs;
          return isLand(x, z, 2025) && !ways.near(x, z, r) && !tall.hit(x, z, r);
        };
        const put = (lu: number, lv: number, w: number, d: number, floors: number, floorH: number, f: number, t: number, tint: string, n = 1, tw = w) => {
          const x = xc + lu * cs - lv * sn, z = zc + lu * sn + lv * cs;
          if (n === 1 && !free(lu, lv, Math.max(w, d) / 20)) return;
          out.push({ x, z, yaw, w, d, floors, floorH, from: f, to: t, tint, pri: hash(out.length, i + j, 23), n, tw });
        };
        const R = (k: number) => hash(i * 7 + k, j * 13 - k, 17);
        if (kind === 'walkup') {
          const tint = WALKUP_TINTS[Math.floor(h4 * 997) % WALKUP_TINTS.length];
          const rowsN = 5;
          for (let r = 0; r < rowsN; r++) {
            const v = -half + ((r + 0.5) / rowsN) * half * 2;
            const n = R(r) < 0.5 ? 2 : 1;
            for (let k = 0; k < n; k++) {
              const len = n === 2 ? 52 + R(r + 9) * 14 : 70 + R(r + 9) * 30;
              const uc = n === 2 ? (k ? 1 : -1) * (len / 20 + 0.8) : (R(r + 3) - 0.5) * 2;
              put(uc, v, len, 10 + R(r + 5) * 2, from < 1975 ? 5 : 6, 2.9, from + R(r + 7) * 1.5, Number.isNaN(replaced) ? 1e5 : replaced - 1, tint);
            }
          }
          if (!Number.isNaN(replaced)) towersIn(replaced);
        } else if (kind === 'slabs') {
          const tint = TOWER_TINTS[Math.floor(h4 * 991) % TOWER_TINTS.length];
          const fl = 11 + Math.floor(h2 * 8);
          for (let r = 0; r < 3; r++) {
            const v = -half + ((r + 0.5) / 3) * half * 2;
            for (let k = 0; k < 2; k++) put((k ? 1 : -1) * (3.4 + R(r) * 0.6), v, 42 + R(r + k) * 16, 13, fl + Math.floor(R(r * 3 + k) * 3), 2.9, from + R(r + k + 7) * 1.2, 1e5, tint);
          }
        } else if (kind === 'office') {
          const n = 1 + Math.floor(h2 * 2.4);
          for (let k = 0; k < n; k++) {
            const tint = OFFICE_TINTS[Math.floor(R(k) * 97) % OFFICE_TINTS.length];
            put((k - (n - 1) / 2) * 6.5, (R(k + 2) - 0.5) * 6, 32 + R(k + 4) * 18, 26 + R(k + 5) * 12, 14 + Math.floor(R(k + 6) * 22), 3.9, from + R(k + 7), 1e5, tint);
          }
        } else towersIn(from);

        // Rows of point towers: three or four rows about 50 m apart, three to five towers in each.
        function towersIn(start: number) {
          const tint = TOWER_TINTS[Math.floor(h4 * 983) % TOWER_TINTS.length];
          const base = start < 2000 ? 14 + Math.floor(tallHood * 10) : 16 + Math.floor(tallHood * 16 + h3 * 4);
          const rowsN = 3 + (R(40) < 0.4 ? 1 : 0);
          const per = 3 + Math.floor(R(41) * 1.6);
          const w = 20 + R(42) * 8, d = 14 + R(43) * 3;
          const wU = w / 10, pitch = (half * 2 - wU) / (per - 1); // units
          for (let r = 0; r < rowsN; r++) {
            const v = -half + ((r + 0.5) / rowsN) * half * 2 + (R(r + 50) - 0.5) * 0.6;
            const fl = Math.min(34, base + Math.floor((R(r * 7 + 70) - 0.5) * 6));
            const at = (k: number) => -half + wU / 2 + k * pitch;
            const f = start + R(r * 5 + 80) * 1.8;
            let ok = true;
            for (let k = 0; k < per && ok; k++) ok = free(at(k), v, Math.max(w, d) / 20);
            // A whole row as one box (the shader cuts the gaps), or the towers one by one where a road or a tower is in the way.
            if (ok) put(0, v, ((per - 1) * pitch + wU) * 10, d, fl, 3.0, f, 1e5, tint, per, w);
            else for (let k = 0; k < per; k++) put(at(k), v, w, d, fl, 3.0, f + R(k + 90), 1e5, tint);
          }
        }
      }
    }
    return out;
  }

  function material(): MeshStandardMaterial {
    const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.02 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader =
        /* glsl */ `
        attribute vec4 aLife; attribute vec4 aLook;
        uniform float uYear; uniform vec4 uFocus;
        varying vec3 vLoc; varying vec3 vObjN; varying vec4 vLife; varying vec4 vLook; varying float vLen;
        ` +
        sh.vertexShader.replace(
          '#include <begin_vertex>',
          /* glsl */ `#include <begin_vertex>
          vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) * 10.0;
          float grow = clamp((uYear - aLife.x) / 1.6, 0.0, 1.0) * (1.0 - clamp((uYear - aLife.y) / 0.8, 0.0, 1.0));
          vec2 ic = (modelMatrix * instanceMatrix[3]).xz;
          float vis = grow * smoothstep(uFocus.w, uFocus.z, length(ic - uFocus.xy));
          transformed.y *= vis;
          if (vis < 0.003) transformed = vec3(0.0);
          vLoc = vec3(position.x * sc.x, transformed.y * sc.y, position.z * sc.z);
          vObjN = normal; vLife = aLife; vLook = aLook; vLen = sc.x;`,
        );
      sh.fragmentShader =
        /* glsl */ `
        uniform float uYear; uniform float uNight;
        varying vec3 vLoc; varying vec3 vObjN; varying vec4 vLife; varying vec4 vLook; varying float vLen;
        float eh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        ` +
        sh.fragmentShader
          .replace(
            '#include <color_fragment>',
            /* glsl */ `#include <color_fragment>
            vec3 tint = vLook.rgb;
            float floorH = vLook.a;
            float roof = step(0.5, vObjN.y);
            float along = abs(vObjN.x) > 0.5 ? vLoc.z : vLoc.x;
            float office = step(3.5, floorH);
            vec2 cellP = vec2(along / mix(3.4, 1.8, office), vLoc.y / floorH);
            vec2 f = fract(cellP);
            float win = step(mix(0.2, 0.1, office), f.x) * step(f.x, mix(0.74, 0.92, office)) * step(0.32, f.y) * step(f.y, mix(0.82, 0.92, office));
            // Balconies on the south (and north) faces of the flats: a pale band under each window row.
            float bal = (1.0 - office) * step(0.5, abs(vObjN.z)) * step(0.12, f.y) * step(f.y, 0.3) * step(0.12, f.x) * step(f.x, 0.8);
            float px = length(fwidth(cellP));
            float far = smoothstep(0.35, 1.1, px);
            float winA = mix(win, mix(0.3, 0.55, office), far);
            float balA = mix(bal, 0.12 * (1.0 - office) * step(0.5, abs(vObjN.z)), far);
            vec3 glass = mix(vec3(0.05, 0.07, 0.09), vec3(0.12, 0.17, 0.22), office);
            vec3 col = mix(tint, glass, winA * 0.7);
            col = mix(col, tint * 1.12, balA);
            // A darker base (shops, lobbies) and a band of plant at the top.
            col *= mix(0.72, 1.0, smoothstep(3.0, 6.0, vLoc.y));
            col = mix(col, vec3(0.2, 0.2, 0.2) + tint * 0.25, roof);
            col *= 0.86 + 0.28 * eh(vec2(vLife.w, 3.1));
            diffuseColor.rgb = col;`,
          )
          .replace(
            '#include <emissivemap_fragment>',
            /* glsl */ `#include <emissivemap_fragment>
            {
              float lit = mix(0.25, 0.42, smoothstep(1975.0, 2000.0, uYear));
              float on = step(eh(floor(cellP) + vLife.w * 17.0), lit) * win;
              float onA = mix(on, winA * lit, far);
              vec3 lc = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.86, 0.68), step(0.45, eh(floor(cellP) + 5.3)) * smoothstep(1985.0, 2005.0, uYear));
              lc = mix(lc, vec3(0.82, 0.9, 1.0), office * 0.7);
              totalEmissiveRadiance += lc * onA * uNight * (1.0 - roof) * mix(1.8, 1.0, far);
            }`,
          );
    };
    mat.customProgramCacheKey = () => 'shanghai-estates';
    return mat;
  }

  function build(list: B[]) {
    const geo = new BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = material();
    const tiles = new Map<number, B[]>();
    for (const b of list) {
      const k = Math.floor(b.x / TILE) * 65536 + Math.floor(b.z / TILE);
      let l = tiles.get(k);
      if (!l) tiles.set(k, (l = []));
      l.push(b);
    }
    const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), c = new Color();
    // Each tile has its own attributes: its own copy of the box.
    for (const l of tiles.values()) {
      // In random order, so that drawing the first n of a far tile is an even thinning of it.
      l.sort((a, b) => a.pri - b.pri);
      const g = geo.clone();
      const mesh = new InstancedMesh(g, mat, l.length);
      const life = new Float32Array(l.length * 4);
      const look = new Float32Array(l.length * 4);
      l.forEach((b, k) => {
        p.set(b.x, groundAt(b.x, b.z) - 0.05, b.z);
        q.setFromAxisAngle(up, -b.yaw);
        s.set(b.w / 10, (b.floors * b.floorH + 1.5) / 10, b.d / 10);
        mesh.setMatrixAt(k, m4.compose(p, q, s));
        life.set([b.from, b.to, b.n + Math.min(0.999, b.tw / 1000), b.pri], k * 4);
        c.set(b.tint).convertSRGBToLinear();
        look.set([c.r, c.g, c.b, b.floorH], k * 4);
      });
      g.setAttribute('aLife', new InstancedBufferAttribute(life, 4));
      g.setAttribute('aLook', new InstancedBufferAttribute(look, 4));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.name = 'estates';
      const sp = mesh.boundingSphere!;
      mesh.userData.tile = { x: sp.center.x, z: sp.center.z, r: sp.radius, n: l.length };
      meshes.push(mesh);
      ctx.root.add(mesh);
    }
    geo.dispose();
  }

  /** The fabric's focus circle (where its detailed city stands): its own uniform if it can be found, else the same rule. */
  function findFocus(): Vector4 | null {
    let v: Vector4 | null = null;
    ctx.scene.traverse((o) => {
      if (v) return;
      const m = (o as Mesh).material as Material | undefined;
      if (!m || Array.isArray(m) || typeof m.customProgramCacheKey !== 'function') return;
      const key = m.customProgramCacheKey();
      if (!key.startsWith('city-fabric-carpet')) return;
      const props = ctx.renderer.properties.get(m) as { uniforms?: Record<string, { value: unknown }> };
      const f = props?.uniforms?.uFocus?.value;
      if (f instanceof Vector4) v = f;
    });
    return v;
  }
  function ownFocus(): void {
    const cam = ctx.camera;
    cam.getWorldDirection(fwd);
    const p = cam.position;
    let fx = p.x, fz = p.z;
    if (fwd.y < -0.02) {
      const t = Math.min(-p.y / fwd.y, 20000);
      fx = p.x + fwd.x * t;
      fz = p.z + fwd.z * t;
    }
    const d = Math.hypot(p.x - fx, p.y, p.z - fz);
    const r = Math.max(ctx.lite ? 100 : 230, Math.min(ctx.lite ? 190 : 430, d * 1.15));
    u.uFocus.value.set(fx, fz, r, r * 0.78);
  }

  return {
    id: 'estates',
    async init(c: CityContext) {
      ctx = c;
      const [ext, tw, roads, rail, land] = await Promise.all([
        c.data<Extent[]>('extent.json'),
        c.data<{ fp: [number, number][] }[]>('towers.json'),
        c.data<Line[]>('roads.json'),
        c.data<Line[]>('rail.json'),
        c.data<{ parks?: { ring: [number, number][] }[] }>('land.json'),
      ]);
      if (!ext) return;
      let list = plan(ext, tw ?? [], roads ?? [], rail ?? [], land?.parks ?? []);
      const budget = c.lite ? BUDGET_LITE : BUDGET;
      if (list.length > budget) {
        // Thin the buildings evenly.
        const cut = budget / list.length;
        list = list.filter((b) => b.pri < cut);
      }
      build(list);
      const y = c.year();
      if (!Number.isNaN(y)) u.uYear.value = y;
    },
    setYear(y: number) {
      u.uYear.value = y;
    },
    update() {
      if (!ctx) return;
      u.uNight.value = ctx.night();
      if (!focus && look-- <= 0) {
        focus = findFocus();
        look = 60;
      }
      if (focus) u.uFocus.value.copy(focus);
      else ownFocus();
      // Tiles inside the detailed city draw nothing; far tiles draw fewer of their buildings.
      const F = u.uFocus.value, cp = ctx.camera.position;
      for (const m of meshes) {
        const t = m.userData.tile as { x: number; z: number; r: number; n: number };
        if (Math.hypot(t.x - F.x, t.z - F.y) + t.r < F.w) {
          m.count = 0;
          continue;
        }
        const d = Math.max(0, Math.hypot(t.x - cp.x, t.z - cp.z, cp.y) - t.r);
        m.count = Math.ceil(t.n * Math.max(0.6, Math.min(1, Math.pow(FULL / Math.max(d, 1), 1.2))));
      }
    },
    dispose() {
      for (const m of meshes) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      meshes.length = 0;
    },
  };
}

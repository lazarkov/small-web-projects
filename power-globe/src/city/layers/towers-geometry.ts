import { BufferAttribute, BufferGeometry, Color, ShapeUtils, Vector2 } from 'three';

import type { Tower } from './towers-data';

/**
 * All the towers as one merged geometry. Each vertex carries its building's
 * birth year, height, seed and part (wall, roof, plant, crane) so the shader
 * can raise the city with a single uniform, plus the facade coordinates (in
 * metres along the wall and up it) that the window grid is drawn from.
 */

export const PART_WALL = 0;
export const PART_ROOF = 1;
export const PART_PLANT = 2;
export const PART_CRANE = 3;

/** Glass curtain wall, punched concrete windows, ribbon windows in stone or tile. */
const GLASS = 0;
const PUNCHED = 1;
const RIBBON = 2;

const GLASS_TINTS = ['#2f4a55', '#3b4f66', '#59656e', '#2a3036', '#4f7480', '#6a7880', '#5d5448', '#3d5a4f', '#46586e', '#7b8a92'];
const GLASS_80S = ['#5a4a3a', '#3e3a36', '#4a5560', '#6e6455', '#4c4038'];
const STONE_TINTS = ['#d6d3cb', '#c2b8a3', '#a89a82', '#8a6f58', '#7a6a5c', '#b5b0a6', '#9c9184', '#cfc6b4', '#6f6a64', '#e2dfd8', '#a3876b'];

function rand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

interface Arrays {
  pos: number[];
  nor: number[];
  b: number[];
  k: number[];
  f: number[];
  tint: number[];
  /** The ground under each vertex's tower. */
  g: number[];
  idx: number[];
}

export interface TowerGeometry {
  geometry: BufferGeometry;
  /** Aviation light points: position + [birth, height (units), seed, 0]. */
  lights: { pos: number[]; b: number[] };
}

export function buildTowers(towers: Tower[], opts: { cranes: boolean; plants: boolean }): TowerGeometry {
  const A: Arrays = { pos: [], nor: [], b: [], k: [], f: [], tint: [], g: [], idx: [] };
  const lights = { pos: [] as number[], b: [] as number[] };
  const col = new Color();

  towers.forEach((t, i) => {
    const cx0 = t.ring.reduce((s, p) => s + p[0], 0) / t.ring.length;
    const cz0 = t.ring.reduce((s, p) => s + p[1], 0) / t.ring.length;
    const r = rand(Math.floor(cx0 * 7919 + cz0 * 104729 + i * 31) ^ 0x9e3779b9);
    const seed = r();
    const H = t.h / 10;
    let ring = t.ring.slice();
    if (signedArea(ring) < 0) ring.reverse();

    // The look: older towers are concrete and tile, newer ones glass.
    const u = r();
    const kind = t.y < 1975 ? (u < 0.55 ? PUNCHED : RIBBON) : t.y < 1995 ? (u < 0.35 ? GLASS : u < 0.75 ? RIBBON : PUNCHED) : u < 0.62 ? GLASS : u < 0.82 ? RIBBON : PUNCHED;
    const palette = kind === GLASS ? (t.y < 1995 ? GLASS_80S : GLASS_TINTS) : STONE_TINTS;
    col.set(palette[Math.floor(r() * palette.length)]);
    col.multiplyScalar(0.75 + r() * 0.35);
    const residential = kind === PUNCHED && r() < 0.6;
    const floorH = residential ? 3.1 : kind === GLASS ? 4.0 : 3.8;
    const colW = kind === GLASS ? 1.5 + r() * 0.6 : kind === RIBBON ? 1.6 + r() * 0.6 : 2.4 + r() * 1.2;
    const area = Math.abs(signedArea(ring)) * 100; // m²
    const heli = t.h >= 100 && area > 900 && r() < 0.65 ? 1 : 0;
    const kAttr = [kind, colW, floorH, heli];
    const tint = [col.r, col.g, col.b];
    const birth = t.y + (r() - 0.5) * 0.6;
    const base = t.base ?? 0;

    const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number, fu: number, fv: number, part: number) => {
      A.pos.push(x, y, z);
      A.nor.push(nx, ny, nz);
      A.b.push(birth, H, seed, part);
      A.k.push(...kAttr);
      A.f.push(fu, fv);
      A.tint.push(...tint);
      A.g.push(base);
      return A.pos.length / 3 - 1;
    };
    /** A triangle facing along n. */
    const tri = (a: number, b: number, c: number, nx: number, ny: number, nz: number) => {
      const P = A.pos;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const d = (uy * vz - uz * vy) * nx + (uz * vx - ux * vz) * ny + (ux * vy - uy * vx) * nz;
      if (d >= 0) A.idx.push(a, b, c);
      else A.idx.push(a, c, b);
    };
    const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, part: number, fx = 0, fz = 0) => {
      const faces: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
      for (const [nx, ny, nz] of faces) {
        const q: number[] = [];
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          // Two axes span the face; the third sits on the face's side.
          const [px, py, pz] = nx ? [nx, a, b] : ny ? [a, ny, b] : [a, b, nz];
          const vx = x + (px * sx) / 2, vy = y + (py * sy) / 2, vz = z + (pz * sz) / 2;
          q.push(push(vx, vy, vz, nx, ny, nz, part === PART_CRANE ? fx : (vx - x) * 10, part === PART_CRANE ? fz : (vy - y) * 10 + (vz - z) * 10, part));
        }
        tri(q[0], q[1], q[2], nx, ny, nz);
        tri(q[0], q[2], q[3], nx, ny, nz);
      }
    };

    // Tiers: very tall towers step back near the top.
    const tiers: [number, number, number][] = [[-0.5, H, 1]];
    let shape = ring;
    if (t.h >= 150 && r() < 0.8) {
      const star = starShaped(ring, cx0, cz0);
      const hull = star ? ring : convexHull(ring);
      const fits = star || Math.abs(signedArea(ring)) > 0.8 * Math.abs(signedArea(hull));
      if (fits) {
        shape = hull;
        const v = r();
        tiers.length = 0;
        if (v < 0.4) tiers.push([-0.5, H * 0.7, 1], [H * 0.7, H * 0.88, 0.88], [H * 0.88, H, 0.74]);
        else if (v < 0.7) tiers.push([-0.5, H * 0.82, 1], [H * 0.82, H, 0.84]);
        else tiers.push([-0.5, H * 0.94, 1], [H * 0.94, H, 0.6]);
      }
    }
    let top = ring;
    let u0 = seed * 97;
    for (const [y0, y1, s] of tiers) {
      const src = s === 1 ? ring : shape;
      const hx = src.reduce((a, p) => a + p[0], 0) / src.length;
      const hz = src.reduce((a, p) => a + p[1], 0) / src.length;
      const rg = s === 1 ? ring : src.map(([x, z]) => [hx + (x - hx) * s, hz + (z - hz) * s] as [number, number]);
      top = rg;
      let along = u0;
      for (let j = 0; j < rg.length; j++) {
        const [ax, az] = rg[j];
        const [bx, bz] = rg[(j + 1) % rg.length];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 1e-4) continue;
        const nx = (bz - az) / len;
        const nz = -(bx - ax) / len;
        const l = len * 10;
        const a0 = push(ax, y0, az, nx, 0, nz, along, y0 * 10, PART_WALL);
        const b0 = push(bx, y0, bz, nx, 0, nz, along + l, y0 * 10, PART_WALL);
        const b1 = push(bx, y1, bz, nx, 0, nz, along + l, y1 * 10, PART_WALL);
        const a1 = push(ax, y1, az, nx, 0, nz, along, y1 * 10, PART_WALL);
        tri(a0, b0, b1, nx, 0, nz);
        tri(a0, b1, a1, nx, 0, nz);
        // Restart the grid on each wall, so a corner is a column line.
        along = Math.ceil((along + l) / colW) * colW;
      }
      u0 = along;
      // Roof cap of this tier.
      const contour = rg.map(([x, z]) => new Vector2(x, z));
      const tris = ShapeUtils.triangulateShape(contour, []);
      const base = A.pos.length / 3;
      for (const [x, z] of rg) push(x, y1, z, 0, 1, 0, (x - cx0) * 10, (z - cz0) * 10, PART_ROOF);
      for (const [a, b, c] of tris) tri(base + a, base + b, base + c, 0, 1, 0);
    }

    // Roof plant (when there's no helipad) and aviation lights.
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of top) {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    }
    const bw = maxX - minX;
    const bd = maxZ - minZ;
    if (opts.plants && !heli && bw > 1 && bd > 1) {
      const n = 1 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const px = cx0 + (r() - 0.5) * bw * 0.45;
        const pz = cz0 + (r() - 0.5) * bd * 0.45;
        if (!inside(top, px, pz)) continue;
        const sx = Math.min(bw, bd) * (0.15 + r() * 0.2);
        const sz = Math.min(bw, bd) * (0.15 + r() * 0.25);
        const sy = 0.25 + r() * 0.4;
        box(px, H + sy / 2, pz, sx, sy, sz, PART_PLANT);
      }
    }
    if (t.h >= 60) {
      // A light on the corners furthest out; mid-height ones too on the tallest.
      const pts = [
        top.reduce((a, p) => (p[0] < a[0] ? p : a)),
        top.reduce((a, p) => (p[0] > a[0] ? p : a)),
        top.reduce((a, p) => (p[1] < a[1] ? p : a)),
        top.reduce((a, p) => (p[1] > a[1] ? p : a)),
      ];
      const seen = new Set<string>();
      for (const [x, z] of pts) {
        const key = `${x.toFixed(1)},${z.toFixed(1)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const ix = x + (cx0 - x) * 0.04;
        const iz = z + (cz0 - z) * 0.04;
        lights.pos.push(ix, H + 0.15 + base, iz);
        lights.b.push(birth, H, seed, 0);
        if (t.h >= 150 && tiers.length === 1) {
          lights.pos.push(x + (x - cx0) * 0.01, H * 0.5 + base, z + (z - cz0) * 0.01);
          lights.b.push(birth, H, (seed + 0.37) % 1, 0);
        }
      }
    }
    // A tower crane on top while it rises.
    if (opts.cranes && t.h >= 45) {
      const mastH = 2.2 + r() * 1.2;
      const jib = Math.max(2.5, Math.min(5, Math.max(bw, bd) * 0.7));
      const f: [number, number] = [cx0, cz0];
      box(cx0, H + mastH / 2, cz0, 0.22, mastH, 0.22, PART_CRANE, ...f);
      box(cx0 + jib / 2 - 0.6, H + mastH + 0.1, cz0, jib + 1.2, 0.18, 0.16, PART_CRANE, ...f);
      box(cx0 - 1.0, H + mastH - 0.05, cz0, 0.5, 0.35, 0.3, PART_CRANE, ...f);
      box(cx0, H + mastH + 0.55, cz0, 0.12, 0.9, 0.12, PART_CRANE, ...f);
    }
  });

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(A.pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(A.nor), 3));
  g.setAttribute('aB', new BufferAttribute(new Float32Array(A.b), 4));
  g.setAttribute('aK', new BufferAttribute(new Float32Array(A.k), 4));
  g.setAttribute('aF', new BufferAttribute(new Float32Array(A.f), 2));
  g.setAttribute('aTint', new BufferAttribute(new Float32Array(A.tint), 3));
  g.setAttribute('aG', new BufferAttribute(new Float32Array(A.g), 1));
  g.setIndex(new BufferAttribute(A.pos.length / 3 > 65535 ? new Uint32Array(A.idx) : new Uint16Array(A.idx), 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return { geometry: g, lights };
}

function signedArea(ring: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    a += x0 * z1 - x1 * z0;
  }
  return a / 2;
}

/** Every edge seen from the centroid turns the same way (so shrinking about it is safe). */
function starShaped(ring: [number, number][], cx: number, cz: number): boolean {
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    if ((x0 - cx) * (z1 - cz) - (x1 - cx) * (z0 - cz) < -1e-6) return false;
  }
  return true;
}

function inside(ring: [number, number][], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

/** Convex hull (counter-clockwise in this file's sense, like the rings). */
function convexHull(pts: [number, number][]): [number, number][] {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [];
  for (const q of p) {
    while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop();
    lo.push(q);
  }
  const up: [number, number][] = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop();
    up.push(q);
  }
  const h = lo.slice(0, -1).concat(up.slice(0, -1));
  return signedArea(h) < 0 ? h.reverse() : h;
}

import type { Kit, V } from '../../city/layers/modern-kit';
import type { Life } from '../../city/layers/modern-sites';

/**
 * Small helpers for San Francisco's modern landmarks, on top of the shared
 * Kit (src/city/layers/modern-kit.ts). Models are in metres in their own
 * frame: x along the building, y up, z across; a site's heading is the
 * compass bearing of local -z. North of Market the street grid runs about
 * 9 degrees west of north (NORTH_GRID); south of Market it is turned to
 * Market Street, about 46 degrees west of north (SOMA_GRID).
 */

export const NORTH_GRID = -9;
export const SOMA_GRID = -46;
export const INF = Number.POSITIVE_INFINITY;

/** A part built over [b0, b1] and standing ever since. */
export const standing = (b0: number, b1: number): Life[] => [[b0, b1, INF, INF]];

/** Gone at once on a date (no fall shown): absent from `at` on. */
export const goneAt = (b0: number, b1: number, at: number): Life[] => [[b0, b1, at, at + 0.0005]];

/** A frustum over a rectangle: (x0..x1, z0..z1) at y0 to (X0..X1, Z0..Z1) at y1, lid on top. */
export function frustum(k: Kit, b: [number, number, number, number], t: [number, number, number, number], y0: number, y1: number, lid = true): void {
  const [x0, x1, z0, z1] = b, [X0, X1, Z0, Z1] = t;
  const a: V = [x0, y0, z0], bb: V = [x1, y0, z0], c: V = [x1, y0, z1], d: V = [x0, y0, z1];
  const A: V = [X0, y1, Z0], B: V = [X1, y1, Z0], C: V = [X1, y1, Z1], D: V = [X0, y1, Z1];
  k.quad(a, bb, B, A);
  k.quad(bb, c, C, B);
  k.quad(c, d, D, C);
  k.quad(d, a, A, D);
  if (lid) k.quad(A, B, C, D);
}

/** A square pyramid on a rectangle centred at cx, cz. */
export function pyramid(k: Kit, cx: number, y: number, cz: number, sx: number, sz: number, h: number): void {
  const hx = sx / 2, hz = sz / 2, top: V = [cx, y + h, cz];
  const p = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([dx, dz]) => [cx + dx, y, cz + dz] as V);
  for (let i = 0; i < 4; i++) k.tri(p[i], p[(i + 1) % 4], top);
}

/** A round shaft or cone from r0 at y0 to r1 at y1 (flat-sided when seg <= 8). */
export function cyl(k: Kit, x: number, z: number, y0: number, y1: number, r0: number, r1 = r0, seg = 12): void {
  k.lathe([[r0, y0], [r1, y1]], seg, { cx: x, cz: z, flat: seg <= 8 });
}

/** A flat disc lid (horizontal) of radius r at height y. */
export function lid(k: Kit, x: number, y: number, z: number, r: number, seg = 16): void {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    k.tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r]);
  }
}

/** A rounded rectangle as a ring (for prismRing): half sizes hx, hz, corner radius r. */
export function roundRect(hx: number, hz: number, r: number, n = 4): [number, number][] {
  const out: [number, number][] = [];
  const c: [number, number, number][] = [[hx - r, -hz + r, -Math.PI / 2], [hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI]];
  for (const [cx, cz, a0] of c) for (let i = 0; i <= n; i++) {
    const a = a0 + (i / n) * (Math.PI / 2);
    out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return out;
}

/** A ring shrunk toward its centroid by f (0..1). */
export function shrink(ring: [number, number][], f: number): [number, number][] {
  let cx = 0, cz = 0;
  for (const [x, z] of ring) {
    cx += x / ring.length;
    cz += z / ring.length;
  }
  return ring.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f]);
}

/** A lofted solid between two rings of the same length (y0 ring a, y1 ring b), no lids. */
export function loft(k: Kit, a: [number, number][], y0: number, b: [number, number][], y1: number): void {
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    k.quad([a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]]);
  }
}

/** A ring of columns (round, seg sides) on a circle of radius R from y0 to y1. */
export function colonnade(k: Kit, cx: number, cz: number, R: number, n: number, y0: number, y1: number, r: number, a0 = 0, a1 = Math.PI * 2, seg = 6): void {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const m = full ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, m);
    cyl(k, cx + Math.cos(a) * R, cz + Math.sin(a) * R, y0, y1, r, r * 0.85, seg);
  }
}

/** A curved wall band: an annular sector r0..r1 about (cx, cz) over angles a0..a1, from y0 to y1, with a lid. */
export function arcBlock(k: Kit, cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, seg: number): void {
  const P = (r: number, a: number, y: number): V => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  for (let i = 0; i < seg; i++) {
    const s0 = a0 + ((a1 - a0) * i) / seg, s1 = a0 + ((a1 - a0) * (i + 1)) / seg;
    k.quad(P(r1, s0, y0), P(r1, s1, y0), P(r1, s1, y1), P(r1, s0, y1));
    k.quad(P(r0, s1, y0), P(r0, s0, y0), P(r0, s0, y1), P(r0, s1, y1));
    k.quad(P(r0, s0, y1), P(r1, s0, y1), P(r1, s1, y1), P(r0, s1, y1));
  }
  k.quad(P(r0, a0, y0), P(r1, a0, y0), P(r1, a0, y1), P(r0, a0, y1));
  k.quad(P(r1, a1, y0), P(r0, a1, y0), P(r0, a1, y1), P(r1, a1, y1));
}

/** A barrel vault roof along x, from x0 to x1, half-width hz, springing at y, rise h. */
export function barrel(k: Kit, x0: number, x1: number, cz: number, hz: number, y: number, h: number, seg = 8): void {
  for (let i = 0; i < seg; i++) {
    const a0 = Math.PI * (i / seg), a1 = Math.PI * ((i + 1) / seg);
    const z0 = cz - Math.cos(a0) * hz, y0 = y + Math.sin(a0) * h, z1 = cz - Math.cos(a1) * hz, y1 = y + Math.sin(a1) * h;
    k.quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0]);
  }
}

/** A gable (triangular pediment) across z at x, base width w at y, height h, depth d. */
export function pediment(k: Kit, x: number, y: number, cz: number, w: number, h: number, d: number): void {
  const a: V = [x, y, cz - w / 2], b: V = [x, y, cz + w / 2], c: V = [x, y + h, cz];
  const a2: V = [x + d, y, cz - w / 2], b2: V = [x + d, y, cz + w / 2], c2: V = [x + d, y + h, cz];
  k.tri(a, c, b);
  k.tri(a2, b2, c2);
  k.quad(a, a2, c2, c);
  k.quad(c, c2, b2, b);
}

/** A parabolic cable from a to b sagging to `low` at its middle, as struts; returns its points. */
export function cable(k: Kit, a: V, b: V, sag: number, w: number, steps: number): V[] {
  const pts: V[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  for (let i = 0; i < steps; i++) k.strut(pts[i], pts[i + 1], w);
  return pts;
}

/** A deterministic pseudo-random sequence. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

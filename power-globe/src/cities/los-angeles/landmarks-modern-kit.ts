import type { Kit, V } from '../../city/layers/modern-kit';
import type { Life, SiteSpec } from '../../city/layers/modern-sites';

/**
 * Small helpers for Los Angeles's modern landmarks, on top of the shared Kit
 * (src/city/layers/modern-kit.ts). Models are in metres in their own frame:
 * x along the building, y up, z across; a site's heading is the compass
 * bearing of local -z (so local +x points to heading + 90). Downtown's
 * street grid runs 38 degrees east of north (Spring, Broadway, Hill, Flower)
 * and 128 degrees (the numbered streets).
 */

export type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];
export type Ring = [number, number][];

export const INF = Number.POSITIVE_INFINITY;
/** Downtown's avenues (Main, Spring, Broadway, Hill, Grand, Flower, Figueroa) run at this bearing. */
export const GRID = 38;

/** A part built over [b0, b1] and standing ever since. */
export const standing = (b0: number, b1: number): Life[] => [[b0, b1, INF, INF]];

/** Built over [b0, b1], then gone from `at` (taken down over `span` years: the clipping plane sinks, nothing collapses). */
export const until = (b0: number, b1: number, at: number, span = 0.3): Life[] => [[b0, b1, at, at + span]];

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

/** A flat disc lid (horizontal) of radius r at height y (rx, rz: an ellipse). */
export function lid(k: Kit, x: number, y: number, z: number, r: number, seg = 16, rz = r): void {
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    k.tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * rz], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * rz]);
  }
}

/** A flat lid over a ring (star-shaped about its centroid). */
export function ringLid(k: Kit, ring: Ring, y: number): void {
  let cx = 0, cz = 0;
  for (const [x, z] of ring) {
    cx += x / ring.length;
    cz += z / ring.length;
  }
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    k.tri([cx, y, cz], [x1, y, z1], [x0, y, z0]);
  }
}

/** A rounded rectangle as a ring (for prismRing): half sizes hx, hz, corner radius r. */
export function roundRect(hx: number, hz: number, r: number, n = 4): Ring {
  const out: Ring = [];
  const c: [number, number, number][] = [[hx - r, -hz + r, -Math.PI / 2], [hx - r, hz - r, 0], [-hx + r, hz - r, Math.PI / 2], [-hx + r, -hz + r, Math.PI]];
  for (const [cx, cz, a0] of c)
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  return out;
}

/** A rectangle with its corners cut by c (an octagon): half sizes hx, hz. */
export function chamfer(hx: number, hz: number, c: number): Ring {
  return [[-hx + c, -hz], [hx - c, -hz], [hx, -hz + c], [hx, hz - c], [hx - c, hz], [-hx + c, hz], [-hx, hz - c], [-hx, -hz + c]];
}

/** An ellipse as a ring. */
export function ellipse(a: number, b: number, n: number, cx = 0, cz = 0): Ring {
  const out: Ring = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    out.push([cx + Math.cos(t) * a, cz + Math.sin(t) * b]);
  }
  return out;
}

/** A ring scaled about its centroid by f (0..1 shrinks). */
export function shrink(ring: Ring, f: number): Ring {
  let cx = 0, cz = 0;
  for (const [x, z] of ring) {
    cx += x / ring.length;
    cz += z / ring.length;
  }
  return ring.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f]);
}

/** A ring grown outward by d metres (for a convex ring: each point pushed away from the centroid). */
export function grow(ring: Ring, d: number): Ring {
  let cx = 0, cz = 0;
  for (const [x, z] of ring) {
    cx += x / ring.length;
    cz += z / ring.length;
  }
  return ring.map(([x, z]) => {
    const l = Math.hypot(x - cx, z - cz) || 1;
    return [x + ((x - cx) / l) * d, z + ((z - cz) / l) * d];
  });
}

/** A lofted solid between two rings of the same length (ring a at y0, ring b at y1), no lids. */
export function loft(k: Kit, a: Ring, y0: number, b: Ring, y1: number): void {
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    k.quad([a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]]);
  }
}

/** A ring of columns (round, seg sides) on an ellipse (R, Rz) from y0 to y1, over angles a0..a1. */
export function colonnade(k: Kit, cx: number, cz: number, R: number, n: number, y0: number, y1: number, r: number, a0 = 0, a1 = Math.PI * 2, seg = 6, Rz = R): void {
  const full = Math.abs(a1 - a0 - Math.PI * 2) < 1e-6;
  const m = full ? n : n - 1;
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / Math.max(1, m);
    cyl(k, cx + Math.cos(a) * R, cz + Math.sin(a) * Rz, y0, y1, r, r * 0.9, seg);
  }
}

/** A curved wall band: an annular sector r0..r1 about (cx, cz) over angles a0..a1, from y0 to y1, with a lid. */
export function arcBlock(k: Kit, cx: number, cz: number, r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, seg: number): void {
  const P = (r: number, a: number, y: number): V => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  for (let i = 0; i < seg; i++) {
    const s0 = a0 + ((a1 - a0) * i) / seg, s1 = a0 + ((a1 - a0) * (i + 1)) / seg;
    k.quad(P(r1, s0, y0), P(r1, s1, y0), P(r1, s1, y1), P(r1, s0, y1));
    if (r0 > 0.01) k.quad(P(r0, s1, y0), P(r0, s0, y0), P(r0, s0, y1), P(r0, s1, y1));
    k.quad(P(r0, s0, y1), P(r1, s0, y1), P(r1, s1, y1), P(r0, s1, y1));
  }
  k.quad(P(r0, a0, y0), P(r1, a0, y0), P(r1, a0, y1), P(r0, a0, y1));
  k.quad(P(r1, a1, y0), P(r0, a1, y0), P(r0, a1, y1), P(r1, a1, y1));
}

/**
 * A stadium's stands: elliptical bands from the inner ring (a0, b0) at y0 up
 * to the outer ring (a1, b1) at y1, over angles t0..t1, in `tiers` bands of
 * alternating colours; with an outer wall down to the ground and a lip.
 */
export function stands(
  k: Kit,
  o: { a0: number; b0: number; a1: number; b1: number; y0: number; y1: number; seg: number; t0?: number; t1?: number; colors: number[]; wall?: number; wallMat?: string; cx?: number; cz?: number; base?: number },
): void {
  const t0 = o.t0 ?? 0, t1 = o.t1 ?? Math.PI * 2, cx = o.cx ?? 0, cz = o.cz ?? 0;
  const n = o.colors.length;
  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 1) / n;
    const L = (u: number): [number, number, number] => [o.a0 + (o.a1 - o.a0) * u, o.b0 + (o.b1 - o.b0) * u, o.y0 + (o.y1 - o.y0) * Math.pow(u, 0.92)];
    k.use('matte', o.colors[i]);
    k.rings([L(u0), L(u1)], o.seg, t0, t1, cx, cz);
  }
  if (o.wall !== undefined) {
    k.use(o.wallMat ?? 'glass', o.wall);
    k.rings([[o.a1, o.b1, o.y1 + 1.2], [o.a1, o.b1, o.base ?? 0]], o.seg, t0, t1, cx, cz);
    k.use('stone', 0xd8d3c8);
    k.rings([[o.a1 - 1.5, o.b1 - 1.5, o.y1 + 1.2], [o.a1 + 0.3, o.b1 + 0.3, o.y1 + 1.2]], o.seg, t0, t1, cx, cz);
  }
}

/** A barrel vault roof along x, from x0 to x1, half-width hz, springing at y, rise h. */
export function barrel(k: Kit, x0: number, x1: number, cz: number, hz: number, y: number, h: number, seg = 8): void {
  for (let i = 0; i < seg; i++) {
    const a0 = Math.PI * (i / seg), a1 = Math.PI * ((i + 1) / seg);
    const z0 = cz - Math.cos(a0) * hz, y0 = y + Math.sin(a0) * h, z1 = cz - Math.cos(a1) * hz, y1 = y + Math.sin(a1) * h;
    k.quad([x0, y0, z0], [x0, y1, z1], [x1, y1, z1], [x1, y0, z0]);
  }
}

/** A gable roof along x over [x0, x1] x [cz - hz, cz + hz] from eaves y, ridge h higher, with the gable ends closed. */
export function gable(k: Kit, x0: number, x1: number, cz: number, hz: number, y: number, h: number): void {
  const r0: V = [x0, y + h, cz], r1: V = [x1, y + h, cz];
  k.quad([x0, y, cz - hz], [x1, y, cz - hz], r1, r0);
  k.quad([x1, y, cz + hz], [x0, y, cz + hz], r0, r1);
  k.tri([x0, y, cz - hz], r0, [x0, y, cz + hz]);
  k.tri([x1, y, cz + hz], r1, [x1, y, cz - hz]);
}

/** A round arch (a band of voussoirs) in the x-y plane at depth z0..z1: centre (cx, cy), radius r, thickness t. */
export function archBand(k: Kit, cx: number, cy: number, r: number, t: number, z0: number, z1: number, seg = 10): void {
  for (let i = 0; i < seg; i++) {
    const a0 = (Math.PI * i) / seg, a1 = (Math.PI * (i + 1)) / seg;
    const P = (rr: number, a: number, z: number): V => [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z];
    k.quad(P(r, a0, z0), P(r + t, a0, z0), P(r + t, a1, z0), P(r, a1, z0));
    k.quad(P(r, a1, z1), P(r + t, a1, z1), P(r + t, a0, z1), P(r, a0, z1));
    k.quad(P(r, a0, z0), P(r, a1, z0), P(r, a1, z1), P(r, a0, z1));
    k.quad(P(r + t, a1, z0), P(r + t, a0, z0), P(r + t, a0, z1), P(r + t, a1, z1));
  }
}

/** A parabolic cable from a to b sagging by `sag` at its middle, as struts; returns its points. */
export function cable(k: Kit, a: V, b: V, sag: number, w: number, steps: number): V[] {
  const pts: V[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - 4 * sag * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  for (let i = 0; i < steps; i++) k.strut(pts[i], pts[i + 1], w);
  return pts;
}

/** A polyline's points in a site's frame, with their running lengths. */
export function path(loc: (lon: number, lat: number) => [number, number], line: [number, number][]): { pts: [number, number][]; acc: number[]; len: number } {
  const pts = line.map(([lo, la]) => loc(lo, la));
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, acc, len: acc[acc.length - 1] };
}

/** A deterministic pseudo-random sequence. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

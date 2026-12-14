import type { Kit, V } from '../../city/layers/modern-kit';
import type { Life, SiteSpec } from '../../city/layers/modern-sites';

/**
 * Small helpers for New York's modern landmarks (on top of the shared Kit in
 * src/city/layers/modern-kit.ts). Landmarks are modelled in metres in their
 * own frame: on the Manhattan grid (heading 29) local -z runs uptown along
 * the avenues and +x east along the streets.
 */

export type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];

/** The Manhattan grid's bearing: the avenues run 29 degrees east of true north. */
export const GRID = 29;

/** A part built over [b0, b1] and standing ever since. */
export const standing = (b0: number, b1: number): Life[] => [[b0, b1, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY]];

/** A part built over [b0, b1] and taken down over [g0, g1]. */
export const razed = (b0: number, b1: number, g0: number, g1: number): Life[] => [[b0, b1, g0, g1]];

/** Gone at once on a date (no fall shown): absent from `at` on. */
export const goneAt = (b0: number, b1: number, at: number): Life[] => [[b0, b1, at, at + 0.0005]];

/** An axis-aligned box between corners (x0..x1, z0..z1) from y0 to y1. */
export function slab(k: Kit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): void {
  k.block(x0, y0, z0, x1, y1, z1);
}

/** A thin projecting band (cornice, string course) round a box's outline. */
export function band(k: Kit, x0: number, x1: number, z0: number, z1: number, y: number, h = 1, out = 0.6): void {
  k.block(x0 - out, y, z0 - out, x1 + out, y + h, z1 + out);
}

/** A frustum over a rectangle: (x0..x1, z0..z1) at y0 to (X0..X1, Z0..Z1) at y1, lid on top. */
export function frustum(k: Kit, b: [number, number, number, number], t: [number, number, number, number], y0: number, y1: number): void {
  const [x0, x1, z0, z1] = b, [X0, X1, Z0, Z1] = t;
  const a: V = [x0, y0, z0], bb: V = [x1, y0, z0], c: V = [x1, y0, z1], d: V = [x0, y0, z1];
  const A: V = [X0, y1, Z0], B: V = [X1, y1, Z0], C: V = [X1, y1, Z1], D: V = [X0, y1, Z1];
  k.quad(a, bb, B, A);
  k.quad(bb, c, C, B);
  k.quad(c, d, D, C);
  k.quad(d, a, A, D);
  k.quad(A, B, C, D);
}

/** A square pyramid (or hipped top) on a rectangle centred at cx, cz. */
export function pyramid(k: Kit, cx: number, y: number, cz: number, sx: number, sz: number, h: number): void {
  const hx = sx / 2, hz = sz / 2, top: V = [cx, y + h, cz];
  const p = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([dx, dz]) => [cx + dx, y, cz + dz] as V);
  for (let i = 0; i < 4; i++) k.tri(p[i], p[(i + 1) % 4], top);
}

/** A cone or tapered round shaft (spire, mast) from r0 at y0 to r1 at y1. */
export function cone(k: Kit, x: number, z: number, y0: number, y1: number, r0: number, r1: number, seg = 8): void {
  k.lathe([[r0, y0], [r1, y1]], seg, { cx: x, cz: z, flat: seg <= 8 });
}

/** A rectangle with its corners cut by c, as a ring for prismRing. */
export function chamfer(cx: number, cz: number, sx: number, sz: number, c: number): [number, number][] {
  const hx = sx / 2, hz = sz / 2;
  return [
    [cx - hx + c, cz - hz], [cx + hx - c, cz - hz], [cx + hx, cz - hz + c], [cx + hx, cz + hz - c],
    [cx + hx - c, cz + hz], [cx - hx + c, cz + hz], [cx - hx, cz + hz - c], [cx - hx, cz - hz + c],
  ];
}

/** Vertical piers standing proud of a box's four faces, every `step` metres (Art Deco ribs, Gothic piers). */
export function piers(k: Kit, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, step: number, w = 0.8, d = 0.5): void {
  const along = (a0: number, a1: number, put: (a: number) => void) => {
    const n = Math.max(1, Math.round((a1 - a0) / step));
    for (let i = 0; i <= n; i++) put(a0 + ((a1 - a0) * i) / n);
  };
  along(x0, x1, (x) => {
    k.block(x - w / 2, y0, z0 - d, x + w / 2, y1, z0);
    k.block(x - w / 2, y0, z1, x + w / 2, y1, z1 + d);
  });
  along(z0, z1, (z) => {
    k.block(x0 - d, y0, z - w / 2, x0, y1, z + w / 2);
    k.block(x1, y0, z - w / 2, x1 + d, y1, z + w / 2);
  });
}

/** A ring of round columns (a colonnade or a tempietto): n columns of radius r on a circle of radius R. */
export function colonnade(k: Kit, cx: number, cz: number, R: number, n: number, y0: number, y1: number, r: number, seg = 6): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    cone(k, cx + Math.cos(a) * R, cz + Math.sin(a) * R, y0, y1, r, r * 0.88, seg);
  }
}

/** A row of round columns from a to b (x, z), n columns. */
export function columnRow(k: Kit, a: [number, number], b: [number, number], n: number, y0: number, y1: number, r: number, seg = 6): void {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    cone(k, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, y0, y1, r, r * 0.88, seg);
  }
}

/** A half-disc standing in a vertical plane: centre c, facing horizontal direction (nx, nz), radius r (an arch's tympanum). */
export function halfDisc(k: Kit, c: V, nx: number, nz: number, r: number, seg = 10, alt?: (i: number) => void): void {
  const l = Math.hypot(nx, nz) || 1;
  const ux = -nz / l, uz = nx / l;
  for (let i = 0; i < seg; i++) {
    alt?.(i);
    const a0 = (i / seg) * Math.PI, a1 = ((i + 1) / seg) * Math.PI;
    const p0: V = [c[0] + ux * Math.cos(a0) * r, c[1] + Math.sin(a0) * r, c[2] + uz * Math.cos(a0) * r];
    const p1: V = [c[0] + ux * Math.cos(a1) * r, c[1] + Math.sin(a1) * r, c[2] + uz * Math.cos(a1) * r];
    k.tri(c, p0, p1);
  }
}

/** Points along a polyline every `step` metres (lamps on a cable, a deck's lights). */
export function along(pts: V[], step: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(L / step));
    for (let j = 0; j < n; j++) {
      const u = j / n;
      out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Four aviation beacons round a roof and one on top. */
export function roofBeacons(x0: number, x1: number, z0: number, z1: number, y: number, top?: V): V[] {
  const b: V[] = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  if (top) b.push(top);
  return b;
}

/** A convex ring pushed outward by d metres (a cornice round an odd footprint). */
export function offsetRing(ring: [number, number][], d: number): [number, number][] {
  const n = ring.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % n];
    area += x0 * z1 - x1 * z0;
  }
  const s = area > 0 ? -1 : 1;
  const nrm = (a: [number, number], b: [number, number]): [number, number] => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [(s * -dz) / l, (s * dx) / l];
  };
  return ring.map((p, i) => {
    const a = nrm(ring[(i - 1 + n) % n], p), b = nrm(p, ring[(i + 1) % n]);
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml;
    mz /= ml;
    const k = Math.min(4, 1 / Math.max(0.25, mx * a[0] + mz * a[1]));
    return [p[0] + mx * d * k, p[1] + mz * d * k];
  });
}

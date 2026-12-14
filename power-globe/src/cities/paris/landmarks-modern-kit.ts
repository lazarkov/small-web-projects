import type { Kit, V } from '../../city/layers/modern-kit';
import { INF, type Life, type SiteSpec } from '../../city/layers/modern-sites';

/**
 * Small shape helpers for Paris's modern landmarks (on top of the engine's
 * modern Kit): barrel vaults, frustums, superellipse plans, colonnades,
 * stadium bowls and roof shells. Everything is in metres in a model's own
 * frame (x along the building, y up, z across).
 */

export type Frame = (site: SiteSpec) => (lon: number, lat: number) => [number, number];
export type Ring = [number, number][];

/** One life: rises b0..b1, stands, falls g0..g1 (default: still standing). */
export const life = (b0: number, b1: number, g0 = INF, g1 = INF): Life[] => [[b0, b1, g0, g1]];

/**
 * A barrel vault along x from x0 to x1, centred on z = cz, `w` wide, springing at
 * y and rising `rise` (a half-ellipse), with closed ends when `ends`.
 */
export function barrel(k: Kit, x0: number, x1: number, cz: number, w: number, y: number, rise: number, seg: number, ends = false): void {
  const row = (x: number): V[] => {
    const r: V[] = [];
    for (let j = 0; j <= seg; j++) {
      const t = (Math.PI * j) / seg;
      r.push([x, y + Math.sin(t) * rise, cz + (Math.cos(t) * w) / 2]);
    }
    return r;
  };
  k.grid([row(x0), row(x1)]);
  if (ends)
    for (const x of [x0, x1]) {
      const r = row(x);
      for (let j = 0; j < seg; j++) k.tri([x, y, cz], r[j], r[j + 1]);
    }
}

/** A barrel vault along z (the same, turned). */
export function barrelZ(k: Kit, z0: number, z1: number, cx: number, w: number, y: number, rise: number, seg: number, ends = false): void {
  const row = (z: number): V[] => {
    const r: V[] = [];
    for (let j = 0; j <= seg; j++) {
      const t = (Math.PI * j) / seg;
      r.push([cx + (Math.cos(t) * w) / 2, y + Math.sin(t) * rise, z]);
    }
    return r;
  };
  k.grid([row(z0), row(z1)]);
  if (ends)
    for (const z of [z0, z1]) {
      const r = row(z);
      for (let j = 0; j < seg; j++) k.tri([cx, y, z], r[j], r[j + 1]);
    }
}

/** A superellipse plan (p = 2: an ellipse; larger: squarer), n points, turned by rot. */
export function superRing(a: number, b: number, p: number, n: number, cx = 0, cz = 0, rot = 0): Ring {
  const out: Ring = [];
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const ct = Math.cos(t), st = Math.sin(t);
    const x = a * Math.sign(ct) * Math.abs(ct) ** (2 / p), z = b * Math.sign(st) * Math.abs(st) ** (2 / p);
    out.push([cx + x * c - z * s, cz + x * s + z * c]);
  }
  return out;
}

/** A rectangle ring with its corners cut by c. */
export function chamfer(cx: number, cz: number, sx: number, sz: number, c: number): Ring {
  const hx = sx / 2, hz = sz / 2;
  return [
    [cx - hx + c, cz - hz], [cx + hx - c, cz - hz], [cx + hx, cz - hz + c], [cx + hx, cz + hz - c],
    [cx + hx - c, cz + hz], [cx - hx + c, cz + hz], [cx - hx, cz + hz - c], [cx - hx, cz - hz + c],
  ];
}

/** Sloped walls between a bottom ring at y0 and a top ring (same point count) at y1, with a lid on top. */
export function frustum(k: Kit, bot: Ring, y0: number, top: Ring, y1: number, lid = true): void {
  const n = bot.length;
  let cx = 0, cz = 0;
  for (const [x, z] of top) {
    cx += x / n;
    cz += z / n;
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    k.quad([bot[i][0], y0, bot[i][1]], [bot[j][0], y0, bot[j][1]], [top[j][0], y1, top[j][1]], [top[i][0], y1, top[i][1]]);
    if (lid) k.tri([cx, y1, cz], [top[j][0], y1, top[j][1]], [top[i][0], y1, top[i][1]]);
  }
}

/** Round columns (8 sides) of radius r at points, from y0 up h. */
export function columns(k: Kit, pts: [number, number][], y0: number, h: number, r: number, seg = 8): void {
  for (const [x, z] of pts) k.lathe([[r, y0], [r * 0.92, y0 + h]], seg, { cx: x, cz: z, flat: true });
}

/** n evenly spaced points on a line a..b (ends included). */
export function along(a: [number, number], b: [number, number], n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
  return out;
}

/** A polyline offset to both sides by w/2: a band ring (for curved wings). */
export function band(line: [number, number][], w: number): Ring {
  const L: Ring = [], R: Ring = [];
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    L.push([line[i][0] - dz * (w / 2), line[i][1] + dx * (w / 2)]);
    R.push([line[i][0] + dz * (w / 2), line[i][1] - dx * (w / 2)]);
  }
  return [...L, ...R.reverse()];
}

/** Walls along a band (each segment a box-like quad strip): an extruded curved wing with a flat roof. */
export function wing(k: Kit, line: [number, number][], w: number, y0: number, y1: number): void {
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const ry = -Math.atan2(bz - az, bx - ax);
    k.box((ax + bx) / 2, y0, (az + bz) / 2, len + w * 0.02 + 0.6, y1 - y0, w, ry);
  }
}

/** A ring of points (beacons, lamps) at height y. */
export function ringPts(n: number, a: number, b: number, y: number, t0 = 0): V[] {
  const out: V[] = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + (i / n) * Math.PI * 2;
    out.push([Math.cos(t) * a, y, Math.sin(t) * b]);
  }
  return out;
}

/** Points along a polyline of V, every `step` metres. */
export function linePts(pts: V[], step: number): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const n = Math.max(1, Math.round(L / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * A stadium bowl: elliptical outer wall (a, b) to height h, raked stands
 * falling to the pitch's edge (ia, ib), and a green pitch (px by pz).
 */
export function bowl(k: Kit, a: number, b: number, h: number, ia: number, ib: number, px: number, pz: number, seg: number, wall: number, stand: number): void {
  k.use('stone', wall);
  k.rings([[a, b, 0], [a, b, h]], seg);
  k.use('matte', stand);
  k.rings([[a, b, h], [a - 3, b - 3, h], [ia, ib, 2]], seg);
  k.use('matte', 0x4f7d3a);
  k.box(0, 0.05, 0, px, 0.4, pz);
}

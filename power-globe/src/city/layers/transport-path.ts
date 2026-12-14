/**
 * Paths for the transport layer: a polyline in the scene's x/z plane,
 * smoothed (centripetal Catmull-Rom) and resampled, that a train, a car or a
 * ship follows by distance; and a 3D path a plane follows by time.
 */

export type XZ = [number, number];

export interface Sample {
  x: number;
  z: number;
  /** Unit direction of travel. */
  dx: number;
  dz: number;
}

export const sample = (): Sample => ({ x: 0, z: 0, dx: 1, dz: 0 });

/** Drop points closer than `min` to the previous one. */
function dedupe(pts: XZ[], min: number): XZ[] {
  const out: XZ[] = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) >= min) out.push(p);
  }
  return out;
}

/** Centripetal Catmull-Rom through the points, no segment longer than `step`. */
export function smooth(input: XZ[], loop: boolean, step: number): XZ[] {
  const pts = dedupe(input, 0.3);
  if (loop && pts.length > 2) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 3) pts.pop();
  }
  const n = pts.length;
  if (n < 3) return pts;
  const get = (i: number): XZ => (loop ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: XZ[] = [];
  const segs = loop ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(1, Math.ceil(len / step));
    // Centripetal parameterisation (alpha 0.5) - no cusps or overshoot on uneven spacing.
    const d01 = Math.max(1e-4, Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])));
    const d12 = Math.max(1e-4, Math.sqrt(len));
    const d23 = Math.max(1e-4, Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])));
    for (let j = 0; j < k; j++) {
      const u = j / k;
      if (k === 1) {
        out.push([p1[0], p1[1]]);
        continue;
      }
      const t0 = 0;
      const t1 = t0 + d01;
      const t2 = t1 + d12;
      const t3 = t2 + d23;
      const t = t1 + (t2 - t1) * u;
      const lerp = (a: XZ, b: XZ, ta: number, tb: number): XZ => {
        const w = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w];
      };
      const a1 = lerp(p0, p1, t0, t1);
      const a2 = lerp(p1, p2, t1, t2);
      const a3 = lerp(p2, p3, t2, t3);
      const b1 = lerp(a1, a2, t0, t2);
      const b2 = lerp(a2, a3, t1, t3);
      out.push(lerp(b1, b2, t1, t2));
    }
  }
  if (!loop) out.push(pts[n - 1]);
  return out;
}

/** Douglas-Peucker: the fewest points within `tol` of the line. */
export function simplify(pts: XZ[], tol: number): XZ[] {
  const keep = simplifyKeep(pts, tol);
  return pts.filter((_, i) => keep[i]);
}

/** Douglas-Peucker, as a mask of the points kept. */
export function simplifyKeep(pts: XZ[], tol: number): Uint8Array {
  if (pts.length < 3) return new Uint8Array(pts.length).fill(1);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, az] = pts[a];
    const [bx, bz] = pts[b];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz || 1e-9;
    let worst = -1;
    let wd = tol * tol;
    for (let i = a + 1; i < b; i++) {
      const [px, pz] = pts[i];
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
      const ex = ax + dx * u - px;
      const ez = az + dz * u - pz;
      const d = ex * ex + ez * ez;
      if (d > wd) {
        wd = d;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return keep;
}

/** A smoothed polyline sampled by distance along it. */
export class Path {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly cum: Float32Array;
  readonly length: number;
  readonly loop: boolean;
  readonly pts: XZ[];

  constructor(points: XZ[], loop = false, step = 2) {
    const pts = smooth(points, loop, step);
    if (loop && pts.length > 1) pts.push([pts[0][0], pts[0][1]]);
    this.pts = pts;
    this.loop = loop;
    const n = pts.length;
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    this.cum = new Float32Array(n);
    let s = 0;
    for (let i = 0; i < n; i++) {
      this.x[i] = pts[i][0];
      this.z[i] = pts[i][1];
      if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      this.cum[i] = s;
    }
    this.length = s;
  }

  /** The point and heading at distance s (wrapped on a loop, clamped otherwise). */
  at(s: number, out: Sample): Sample {
    const L = this.length;
    const n = this.cum.length;
    if (n < 2 || L <= 0) {
      out.x = this.x[0] ?? 0;
      out.z = this.z[0] ?? 0;
      return out;
    }
    if (this.loop) s = ((s % L) + L) % L;
    else s = Math.max(0, Math.min(L, s));
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const seg = this.cum[hi] - this.cum[lo] || 1e-6;
    const u = (s - this.cum[lo]) / seg;
    const dx = this.x[hi] - this.x[lo];
    const dz = this.z[hi] - this.z[lo];
    const l = Math.hypot(dx, dz) || 1;
    out.x = this.x[lo] + dx * u;
    out.z = this.z[lo] + dz * u;
    out.dx = dx / l;
    out.dz = dz / l;
    return out;
  }

  /** The same path the other way round. */
  reversed(): Path {
    return new Path(this.pts.slice().reverse(), this.loop, 1e9);
  }
}

/** A 3D path with a speed at each point, sampled by time (planes). */
export class Path3 {
  readonly p: Float32Array;
  readonly time: Float32Array;
  readonly duration: number;

  /** pts: [x, y, z, speed (units/s)] */
  constructor(pts: [number, number, number, number][], step = 4) {
    // Smooth x/z and y together by resampling each coordinate with the same scheme.
    const xz = smooth(pts.map((q) => [q[0], q[2]] as XZ), false, step);
    // Altitude and speed follow the original points by nearest progress.
    const cumO: number[] = [0];
    for (let i = 1; i < pts.length; i++) cumO.push(cumO[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    const cumS: number[] = [0];
    for (let i = 1; i < xz.length; i++) cumS.push(cumS[i - 1] + Math.hypot(xz[i][0] - xz[i - 1][0], xz[i][1] - xz[i - 1][1]));
    const totO = cumO[cumO.length - 1] || 1;
    const totS = cumS[cumS.length - 1] || 1;
    const n = xz.length;
    this.p = new Float32Array(n * 3);
    this.time = new Float32Array(n);
    const interp = (f: number, k: 1 | 3) => {
      const s = f * totO;
      let i = 0;
      while (i < cumO.length - 2 && cumO[i + 1] < s) i++;
      const u = Math.max(0, Math.min(1, (s - cumO[i]) / (cumO[i + 1] - cumO[i] || 1)));
      // Smoothstep between the points: altitude eases rather than kinks.
      const e = u * u * (3 - 2 * u);
      return pts[i][k] + (pts[i + 1][k] - pts[i][k]) * (k === 1 ? e : u);
    };
    let t = 0;
    for (let i = 0; i < n; i++) {
      const f = cumS[i] / totS;
      this.p[i * 3] = xz[i][0];
      this.p[i * 3 + 1] = interp(f, 1);
      this.p[i * 3 + 2] = xz[i][1];
      if (i) {
        const d = Math.hypot(xz[i][0] - xz[i - 1][0], xz[i][1] - xz[i - 1][1], this.p[i * 3 + 1] - this.p[i * 3 - 2]);
        const v = Math.max(0.3, (interp(f, 3) + interp(cumS[i - 1] / totS, 3)) / 2);
        t += d / v;
      }
      this.time[i] = t;
    }
    this.duration = t;
  }

  /** Position and unit forward vector at time t (clamped). */
  at(t: number, pos: number[], fwd: number[]): void {
    const n = this.time.length;
    t = Math.max(0, Math.min(this.duration, t));
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.time[mid] <= t) lo = mid;
      else hi = mid;
    }
    const u = (t - this.time[lo]) / (this.time[hi] - this.time[lo] || 1e-6);
    for (let k = 0; k < 3; k++) {
      const a = this.p[lo * 3 + k];
      const b = this.p[hi * 3 + k];
      pos[k] = a + (b - a) * u;
      fwd[k] = b - a;
    }
    const l = Math.hypot(fwd[0], fwd[1], fwd[2]) || 1;
    fwd[0] /= l;
    fwd[1] /= l;
    fwd[2] /= l;
  }
}

/** Distance of a point from a polyline's start along it, and how far off it lies (for matching data to places). */
export function nearestEnd(pts: XZ[], x: number, z: number): { end: 0 | 1; d: number } {
  const a = pts[0];
  const b = pts[pts.length - 1];
  const da = Math.hypot(a[0] - x, a[1] - z);
  const db = Math.hypot(b[0] - x, b[1] - z);
  return da <= db ? { end: 0, d: da } : { end: 1, d: db };
}

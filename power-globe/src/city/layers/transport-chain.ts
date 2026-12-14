import { simplifyKeep, type XZ } from './transport-path';
import { groundAt, hasGround } from '../ground';

/**
 * The data's lines come as pieces - one per track (OSM maps each track of a
 * double line on its own), split wherever the opening year or the
 * elevation changes. This joins the pieces of a line into continuous
 * tracks a train can run along, densified, with a height at every point:
 * on the ground, or up on a viaduct with ramps between.
 */

export interface Piece {
  pts: XZ[];
  opened: number;
  closed: number;
  elevated: boolean;
}

export interface Track {
  pts: XZ[];
  /** Per segment (i to i+1). */
  opened: number[];
  closed: number[];
  elevated: boolean[];
  /** Per point: the rail (or deck) top. */
  top: number[];
  /** Per point: distance along. */
  cum: number[];
  loop: boolean;
  /** Which way trains run along it (+1 with the points, -1 against), keeping left of the track beside it; 0 if single. */
  dir: 1 | -1 | 0;
}

const JOIN = 2.6; // 26 m
const SIDE = 0.22; // a join may not step sideways more than this (the other track is 0.4 away)

function unit(x: number, z: number): XZ {
  const l = Math.hypot(x, z) || 1;
  return [x / l, z / l];
}

/** Join pieces end to end into tracks. */
export function joinPieces(pieces: Piece[]): Piece[][] {
  const used = new Uint8Array(pieces.length);
  const order = pieces.map((p, i) => ({ i, l: len(p.pts) })).sort((a, b) => b.l - a.l);
  // A coarse grid of the ends.
  const cell = (x: number, z: number) => `${Math.floor(x / JOIN)},${Math.floor(z / JOIN)}`;
  const grid = new Map<string, { i: number; end: 0 | 1 }[]>();
  pieces.forEach((p, i) => {
    for (const end of [0, 1] as const) {
      const q = end ? p.pts[p.pts.length - 1] : p.pts[0];
      const k = cell(q[0], q[1]);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push({ i, end });
    }
  });
  const near = (x: number, z: number) => {
    const out: { i: number; end: 0 | 1 }[] = [];
    const cx = Math.floor(x / JOIN);
    const cz = Math.floor(z / JOIN);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(grid.get(`${cx + a},${cz + b}`) ?? []));
    return out;
  };
  // From the tail of a chain (point P, heading D), the best piece to continue with, oriented.
  const next = (P: XZ, D: XZ): Piece | null => {
    let best: { i: number; end: 0 | 1; score: number } | null = null;
    for (const c of near(P[0], P[1])) {
      if (used[c.i]) continue;
      const pts = pieces[c.i].pts;
      const Q = c.end ? pts[pts.length - 1] : pts[0];
      const Q2 = c.end ? pts[pts.length - 2] : pts[1];
      const C = unit(Q2[0] - Q[0], Q2[1] - Q[1]);
      if (C[0] * D[0] + C[1] * D[1] < 0.8) continue;
      const gx = Q[0] - P[0];
      const gz = Q[1] - P[1];
      const g = Math.hypot(gx, gz);
      if (g > JOIN) continue;
      const lat = Math.abs(gx * D[1] - gz * D[0]);
      const lon = gx * D[0] + gz * D[1];
      if (lat > SIDE || lon < -0.5) continue;
      const score = lat * 4 + g;
      if (!best || score < best.score) best = { i: c.i, end: c.end, score };
    }
    if (!best) return null;
    used[best.i] = 1;
    const p = pieces[best.i];
    return best.end ? { ...p, pts: p.pts.slice().reverse() } : p;
  };
  const chains: Piece[][] = [];
  for (const { i } of order) {
    if (used[i]) continue;
    used[i] = 1;
    const chain: Piece[] = [pieces[i]];
    for (;;) {
      const last = chain[chain.length - 1].pts;
      const P = last[last.length - 1];
      const Pm = last[last.length - 2];
      const n = next(P, unit(P[0] - Pm[0], P[1] - Pm[1]));
      if (!n) break;
      chain.push(n);
    }
    for (;;) {
      const first = chain[0].pts;
      const P = first[0];
      const P2 = first[1];
      const n = next(P, unit(P[0] - P2[0], P[1] - P2[1]));
      if (!n) break;
      chain.unshift({ ...n, pts: n.pts.slice().reverse() });
    }
    chains.push(chain);
  }
  return chains;
}

function len(pts: XZ[]): number {
  let s = 0;
  for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return s;
}

/**
 * A chain of pieces as one densified track with heights: `ground` the rail
 * top on the ground, `high` up on a viaduct; elevated stretches shorter than
 * `minRun` stay on the ground; ramps at `slope`.
 */
export function makeTrack(chain: Piece[], ground: number, high: number, step = 4, minRun = 30, slope = 0.04): Track {
  const pts: XZ[] = [];
  const opened: number[] = [];
  const closed: number[] = [];
  const elevated: boolean[] = [];
  for (const p of chain) {
    for (let i = 0; i < p.pts.length; i++) {
      const q = p.pts[i];
      const prev = pts[pts.length - 1];
      if (prev) {
        const d = Math.hypot(q[0] - prev[0], q[1] - prev[1]);
        if (d < 0.05) continue;
        const k = Math.ceil(d / step);
        for (let j = 1; j <= k; j++) {
          pts.push([prev[0] + ((q[0] - prev[0]) * j) / k, prev[1] + ((q[1] - prev[1]) * j) / k]);
          opened.push(p.opened);
          closed.push(p.closed);
          elevated.push(p.elevated);
        }
      } else pts.push(q);
    }
  }
  const n = pts.length;
  const cum = [0];
  for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  // Short elevated stretches stay down.
  for (let i = 0; i < n - 1; ) {
    if (!elevated[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < n - 1 && elevated[j]) j++;
    if (cum[j] - cum[i] < minRun) for (let k = i; k < j; k++) elevated[k] = false;
    i = j;
  }
  const top = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? elevated[i - 1] : elevated[0];
    const b = i < n - 1 ? elevated[i] : elevated[n - 2];
    top[i] = a && b ? high : ground;
  }
  for (let i = 1; i < n; i++) top[i] = Math.min(top[i], top[i - 1] + slope * (cum[i] - cum[i - 1]));
  for (let i = n - 2; i >= 0; i--) top[i] = Math.min(top[i], top[i + 1] + slope * (cum[i + 1] - cum[i]));
  // On hills, the whole track follows the ground (ramps and viaducts above it).
  if (hasGround()) for (let i = 0; i < n; i++) top[i] += groundAt(pts[i][0], pts[i][1]);
  const a = pts[0];
  const b = pts[n - 1];
  const loop = n > 10 && Math.hypot(a[0] - b[0], a[1] - b[1]) < JOIN && cum[n - 1] > 200;
  return { pts, opened, closed, elevated, top, cum, loop, dir: 0 };
}

/**
 * Keep left (or right): for each track, which way trains run along it,
 * judged from the track beside it (within `gap`): it is the left-hand track
 * for the way where its neighbour lies to the right (`right`: the
 * right-hand track, its neighbour to the left).
 */
export function assignDirections(tracks: Track[], gap = 0.75, right = false): void {
  const cellSize = 2;
  const grid = new Map<string, [number, number][]>();
  tracks.forEach((t, ti) =>
    t.pts.forEach((p, pi) => {
      const k = `${Math.floor(p[0] / cellSize)},${Math.floor(p[1] / cellSize)}`;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push([ti, pi]);
    }),
  );
  tracks.forEach((t, ti) => {
    let vote = 0;
    const n = t.pts.length;
    const samples = Math.min(24, Math.max(3, Math.floor(n / 6)));
    for (let s = 1; s <= samples; s++) {
      const i = Math.min(n - 2, Math.floor((s / (samples + 1)) * n));
      const p = t.pts[i];
      const d = unit(t.pts[i + 1][0] - p[0], t.pts[i + 1][1] - p[1]);
      let best = gap;
      let side = 0;
      const cx = Math.floor(p[0] / cellSize);
      const cz = Math.floor(p[1] / cellSize);
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const [oj, oi] of grid.get(`${cx + a},${cz + b}`) ?? []) {
            if (oj === ti) continue;
            const q = tracks[oj].pts[oi];
            const gx = q[0] - p[0];
            const gz = q[1] - p[1];
            const dd = Math.hypot(gx, gz);
            if (dd < best && dd > 0.15) {
              best = dd;
              // left of d is (dz, -dx): positive means the neighbour is on the left.
              side = gx * d[1] - gz * d[0];
            }
          }
      if (side) vote += (right ? side > 0 : side < 0) ? 1 : -1;
    }
    t.dir = vote > 0 ? 1 : vote < 0 ? -1 : 0;
  });
}

/** The stretches of a track open in a year: [from point, to point] index ranges. */
export function openRanges(t: Track, year: number, minLen: number): [number, number][] {
  const out: [number, number][] = [];
  const n = t.pts.length;
  let i = 0;
  while (i < n - 1) {
    if (!(t.opened[i] <= year && year < t.closed[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j < n - 1 && t.opened[j] <= year && year < t.closed[j]) j++;
    if (t.cum[j] - t.cum[i] >= minLen) out.push([i, j]);
    i = j;
  }
  return out;
}

/** Points [i..j] of a track worth sweeping: the bends, and every point of a ramp. */
export function sweepPoints(t: Track, i: number, j: number, tol = 0.03): number[] {
  const keep = simplifyKeep(t.pts.slice(i, j + 1), tol);
  const out: number[] = [];
  for (let k = i; k <= j; k++) {
    const ramp = (k > 0 && t.top[k] !== t.top[k - 1]) || (k < t.pts.length - 1 && t.top[k] !== t.top[k + 1]);
    if (keep[k - i] || ramp) out.push(k);
  }
  return out;
}

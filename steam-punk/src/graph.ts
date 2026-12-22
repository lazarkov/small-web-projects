import { drivable, PROP, RC, type CityMap } from './map';

/**
 * Street networks the AI follows, straight from OSM's shared nodes:
 * `drive` is directed (one-way streets respected; Japan drives on the left, see laneOffset),
 * `walk` is undirected and also has footpaths and steps. Each graph buckets its edges into
 * 64 m cells so the spawner can find streets just off-screen.
 */
export class Graph {
  readonly from: Int32Array;
  readonly to: Int32Array;
  readonly width: Float32Array;
  readonly cls: Uint8Array;
  readonly twoWay: Uint8Array;
  readonly len: Float32Array;
  /** Outgoing edge ids per node. */
  readonly out: Int32Array[];
  readonly buckets = new Map<number, number[]>();
  readonly count: number;
  /** 1 if following this edge can only end in a dead end (a U-turn), or leads only into streets too
   * tight for a car (see fitAll): traffic avoids these. */
  readonly dead: Uint8Array;
  /** 1 if the street as built is too tight for any car (an alley the OSM width oversells). */
  readonly tight: Uint8Array;
  /** Per node: distinct neighbours (in or out), so 3+ is a junction. */
  readonly nbr: Uint8Array;
  /** Per node: how far before the node people stop at the kerb / cars at the stop line (0 on plain bends). */
  setback: Float32Array;
  /** Traffic lights, shared by both graphs (indexed by map vertex). */
  signals: Signals | null = null;
  /**
   * Walls (buildings, water), once the collision grid is known: lets laneOffset fit each lane into the
   * street as it is actually built (OSM centre lines are often off-centre, and footprints overhang).
   */
  solid: ((x: number, z: number) => boolean) | null = null;
  /** Per edge, fitted lazily: lane offset (NaN = not yet), free room left / right of the centre line. */
  readonly lane: Float32Array;
  readonly roomL: Float32Array;
  readonly roomR: Float32Array;

  constructor(readonly V: Float32Array, edges: [number, number, number, number, number][], nodeCount: number) {
    const n = edges.length;
    this.count = n;
    this.from = new Int32Array(n); this.to = new Int32Array(n); this.width = new Float32Array(n);
    this.cls = new Uint8Array(n); this.twoWay = new Uint8Array(n); this.len = new Float32Array(n);
    const outs: number[][] = Array.from({ length: nodeCount }, () => []);
    edges.forEach(([a, b, w, c, tw], i) => {
      this.from[i] = a; this.to[i] = b; this.width[i] = w; this.cls[i] = c; this.twoWay[i] = tw;
      this.len[i] = Math.hypot(V[b * 2] - V[a * 2], V[b * 2 + 1] - V[a * 2 + 1]);
      outs[a].push(i);
      const k = Graph.key((V[a * 2] + V[b * 2]) / 2, (V[a * 2 + 1] + V[b * 2 + 1]) / 2);
      let list = this.buckets.get(k);
      if (!list) this.buckets.set(k, (list = []));
      list.push(i);
    });
    this.out = outs.map((o) => Int32Array.from(o));
    this.lane = new Float32Array(n).fill(NaN);
    this.roomL = new Float32Array(n);
    this.roomR = new Float32Array(n);
    // Distinct neighbours per node.
    this.nbr = new Uint8Array(nodeCount);
    this.setback = new Float32Array(nodeCount);
    // Neighbours: outgoing ends plus incoming starts, counted once each.
    const inc: number[][] = Array.from({ length: nodeCount }, () => []);
    for (let i = 0; i < n; i++) inc[this.to[i]].push(this.from[i]);
    for (let v = 0; v < nodeCount; v++) {
      const o = this.out[v], ins = inc[v];
      let k = 0;
      for (let i = 0; i < o.length; i++) {
        let dup = false;
        for (let j = 0; j < i; j++) if (this.to[o[j]] === this.to[o[i]]) { dup = true; break; }
        if (!dup) k++;
      }
      for (let i = 0; i < ins.length; i++) {
        let dup = false;
        for (let j = 0; j < o.length; j++) if (this.to[o[j]] === ins[i]) { dup = true; break; }
        for (let j = 0; j < i && !dup; j++) if (ins[j] === ins[i]) dup = true;
        if (!dup) k++;
      }
      this.nbr[v] = Math.min(255, k);
    }
    // Dead ends: an edge is dead if every way on from its end is dead (or a U-turn). Iterate to a fixed point.
    this.dead = new Uint8Array(n);
    this.tight = new Uint8Array(n);
    this.markDead();
  }

  private markDead(): void {
    const n = this.count;
    for (let e = 0; e < n; e++) this.dead[e] = this.tight[e];
    for (let pass = 0, changed = true; changed && pass < 400; pass++) {
      changed = false;
      for (let e = 0; e < n; e++) {
        if (this.dead[e]) continue;
        const o = this.out[this.to[e]];
        let live = false;
        for (let k = 0; k < o.length; k++) if (this.to[o[k]] !== this.from[e] && !this.dead[o[k]]) { live = true; break; }
        if (!live) { this.dead[e] = 1; changed = true; }
      }
    }
  }

  /**
   * Once the walls are known (`solid`): fit every lane, mark streets no car fits down as tight, and
   * redo the dead ends with those closed. About 10-20 ms, once.
   */
  fitAll(solid: (x: number, z: number) => boolean): void {
    if (this.solid) return;
    this.solid = solid;
    for (let e = 0; e < this.count; e++) {
      laneOffset(this, e);
      if (this.roomL[e] + this.roomR[e] < 2.5) this.tight[e] = 1;
    }
    this.markDead();
  }

  static key(x: number, z: number): number {
    return (Math.floor(x / 64) + 512) * 4096 + (Math.floor(z / 64) + 512);
  }

  x(node: number): number { return this.V[node * 2]; }
  z(node: number): number { return this.V[node * 2 + 1]; }

  /** Next edge after arriving at `edge`'s end: never a U-turn unless it is a dead end. `prefer` scores options (highest wins). */
  next(edge: number, rnd: number, prefer?: (e: number) => number): number {
    const back = this.from[edge];
    const opts = this.out[this.to[edge]];
    if (opts.length === 0) return -1;
    let n = 0;
    for (let i = 0; i < opts.length; i++) if (this.to[opts[i]] !== back) n++;
    if (n === 0) return opts[0];
    if (prefer) {
      let best = -1, bs = -Infinity;
      for (let i = 0; i < opts.length; i++) {
        const e = opts[i];
        if (this.to[e] === back) continue;
        const s = prefer(e);
        if (s > bs) { bs = s; best = e; }
      }
      return best;
    }
    let k = Math.floor(rnd * n);
    for (let i = 0; i < opts.length; i++) if (this.to[opts[i]] !== back && k-- === 0) return opts[i];
    return opts[0];
  }

  /** The edge from b back to a, if there is one. */
  reverse(edge: number): number {
    const a = this.from[edge], b = this.to[edge];
    const o = this.out[b];
    for (let i = 0; i < o.length; i++) if (this.to[o[i]] === a) return o[i];
    return -1;
  }

  /** Edges whose midpoint lies between rMin and rMax from (x, z). */
  near(x: number, z: number, rMin: number, rMax: number, out: number[]): number[] {
    out.length = 0;
    const c0 = Math.floor((x - rMax) / 64), c1 = Math.floor((x + rMax) / 64);
    const d0 = Math.floor((z - rMax) / 64), d1 = Math.floor((z + rMax) / 64);
    for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) {
      const list = this.buckets.get((i + 512) * 4096 + (j + 512));
      if (!list) continue;
      for (const e of list) {
        const a = this.from[e], b = this.to[e];
        const mx = (this.V[a * 2] + this.V[b * 2]) / 2 - x, mz = (this.V[a * 2 + 1] + this.V[b * 2 + 1]) / 2 - z;
        const d = Math.hypot(mx, mz);
        if (d >= rMin && d <= rMax) out.push(e);
      }
    }
    return out;
  }

  /** The edge closest to (x, z) that runs roughly along `heading` (a wrong-way edge costs 6 m, a dead one 4 m). */
  closestDir(x: number, z: number, heading: number): number {
    let best = -1, bd = Infinity;
    const ci = Math.floor(x / 64), cj = Math.floor(z / 64);
    const hx = Math.cos(heading), hz = Math.sin(heading);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const list = this.buckets.get((i + 512) * 4096 + (j + 512));
      if (!list) continue;
      for (const e of list) {
        const a = this.from[e], b = this.to[e], l = this.len[e] || 1;
        const dot = ((this.V[b * 2] - this.V[a * 2]) * hx + (this.V[b * 2 + 1] - this.V[a * 2 + 1]) * hz) / l;
        const d = this.distTo(e, x, z) + (1 - dot) * 3 + this.dead[e] * 4 + this.tight[e] * 20;
        if (d < bd) { bd = d; best = e; }
      }
    }
    return best;
  }

  /** Heading of edge e (radians). */
  angle(e: number): number {
    const a = this.from[e], b = this.to[e];
    return Math.atan2(this.V[b * 2 + 1] - this.V[a * 2 + 1], this.V[b * 2] - this.V[a * 2]);
  }

  /** The edge closest to (x, z), searching the 3x3 buckets around it. */
  closest(x: number, z: number): number {
    let best = -1, bd = Infinity;
    const ci = Math.floor(x / 64), cj = Math.floor(z / 64);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      const list = this.buckets.get((i + 512) * 4096 + (j + 512));
      if (!list) continue;
      for (const e of list) {
        const d = this.distTo(e, x, z);
        if (d < bd) { bd = d; best = e; }
      }
    }
    return best;
  }

  distTo(e: number, x: number, z: number): number {
    const a = this.from[e], b = this.to[e];
    const ax = this.V[a * 2], az = this.V[a * 2 + 1], dx = this.V[b * 2] - ax, dz = this.V[b * 2 + 1] - az;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(ax + dx * u - x, az + dz * u - z);
  }
}

/** Half a car's width plus a little air: how close a lane's centre may come to a wall. */
const LANE_CLEAR = 1.2;

/**
 * Distance left of the centre line a car keeps (Japan drives on the left): a quarter of the width on
 * two-way streets, the middle of one-way ones, then fitted to the free space beside the centre line.
 */
export function laneOffset(g: Graph, e: number): number {
  const want = g.twoWay[e] ? Math.min(g.width[e] * 0.25, 2.6) : 0;
  if (!g.solid) return want;
  if (Number.isNaN(g.lane[e])) fitLane(g, e, want);
  return g.lane[e];
}

/** Two-way, but too tight for two cars to pass side by side: traffic takes turns. */
export function singleTrack(g: Graph, e: number): boolean {
  if (!g.twoWay[e] || !g.solid) return false;
  if (Number.isNaN(g.lane[e])) laneOffset(g, e);
  return g.roomL[e] + g.roomR[e] < 4.6;
}

function fitLane(g: Graph, e: number, want: number): void {
  const solid = g.solid!;
  const a = g.from[e], b = g.to[e];
  const ax = g.x(a), az = g.z(a), l = g.len[e] || 1;
  const dx = (g.x(b) - ax) / l, dz = (g.z(b) - az) / l;
  const nx = dz, nz = -dx; // left of travel
  // Room either side of the centre line: up to the first wall, and no further than the kerb (cars
  // stay on the carriageway even where the pavement or a plaza beside it is open).
  const max = g.width[e] / 2 + 0.3;
  let L = max, R = max;
  // Sample along the edge, clear of the junctions at its ends (corners are open there anyway).
  const end = Math.min(4, l * 0.3);
  const n = Math.max(1, Math.round((l - 2 * end) / 2));
  for (let k = 0; k <= n; k++) {
    const t = n === 0 ? l / 2 : end + ((l - 2 * end) * k) / n;
    const x = ax + dx * t, z = az + dz * t;
    if (solid(x, z)) continue; // the centre line under a building: an arcade, a bridge; ignore
    let fl = 0, fr = 0;
    while (fl < max && !solid(x + nx * (fl + 0.25), z + nz * (fl + 0.25))) fl += 0.25;
    while (fr < max && !solid(x - nx * (fr + 0.25), z - nz * (fr + 0.25))) fr += 0.25;
    if (fl < L) L = fl;
    if (fr < R) R = fr;
  }
  g.roomL[e] = L; g.roomR[e] = R;
  // Two-way: the left half of the free corridor (so both directions agree on where the middle is);
  // one-way: its middle. Never closer than LANE_CLEAR to a wall where there is room for that.
  const c0 = (L - R) / 2, H = (L + R) / 2;
  const lane = g.twoWay[e] ? c0 + Math.min(want, H / 2) : c0 * 0.5;
  const lo = -(R - LANE_CLEAR), hi = L - LANE_CLEAR;
  g.lane[e] = lo <= hi ? Math.max(lo, Math.min(hi, lane)) : c0;
}

/**
 * Traffic lights at signalled junctions (OSM signal nodes and big junctions; the map builder put a
 * signal prop on each approach). Nearby signal nodes form one cluster that shares a cycle, so a wide
 * junction never shows green on one node and red on the next. Two groups of approaches, split by the
 * cluster's main axis; around the Scramble Crossing every cycle also has an all-walk phase.
 */
export class Signals {
  /** Per node: cluster id, or -1 for no light. */
  readonly cluster: Int32Array;
  readonly axis: number[] = [];
  readonly offset: number[] = [];
  readonly scramble: boolean[] = [];
  readonly cx: number[] = [];
  readonly cz: number[] = [];

  constructor(nodeCount: number) { this.cluster = new Int32Array(nodeCount).fill(-1); }

  static readonly GREEN = 11;
  static readonly AMBER = 2.5;
  static readonly ALLRED = 1.5;
  static readonly WALK = 14;

  /** Seconds into cluster c's cycle. */
  private phase(c: number, time: number): number {
    const cyc = HALF * 2 + (this.scramble[c] ? Signals.WALK : 0);
    return (((time + this.offset[c] * cyc) % cyc) + cyc) % cyc;
  }

  /** Which approach group a direction belongs to at cluster c. */
  group(c: number, ang: number): number {
    let d = Math.abs(((ang - this.axis[c]) % Math.PI + Math.PI) % Math.PI);
    if (d > Math.PI / 2) d = Math.PI - d;
    return d < Math.PI / 4 ? 0 : 1;
  }

  /** For a car heading `ang` into `node`: 0 green, 1 amber, 2 red, -1 no light. Also how long the state lasts. */
  car(node: number, ang: number, time: number): number {
    const c = this.cluster[node];
    if (c < 0) return -1;
    const u = this.phase(c, time), half = HALF;
    const s = this.group(c, ang) === 0 ? u : u - half;
    if (s < 0 || s >= half) return 2;
    return s < Signals.GREEN ? 0 : s < Signals.GREEN + Signals.AMBER ? 1 : 2;
  }

  /** May a pedestrian start crossing at `node` in direction `ang`? Walk with the parallel traffic's green, or in the scramble. */
  walk(node: number, ang: number, time: number): boolean {
    const c = this.cluster[node];
    if (c < 0) return true;
    const u = this.phase(c, time), half = HALF;
    if (u >= half * 2) return u < half * 2 + Signals.WALK - 6;
    const s = this.group(c, ang) === 0 ? u : u - half;
    return s >= 0.5 && s < Signals.GREEN - 3;
  }

  /** True during the all-walk phase (peds may cross diagonally). */
  scrambling(node: number, time: number): boolean {
    const c = this.cluster[node];
    if (c < 0 || !this.scramble[c]) return false;
    const u = this.phase(c, time), half = HALF;
    return u >= half * 2 && u < half * 2 + Signals.WALK - 6;
  }
}

/** One group's green + amber + all-red. */
const HALF = 11 + 2.5 + 1.5;

export const SPEED_LIMIT = [22, 18, 15, 13, 11, 8, 6, 3, 2];

export function buildGraphs(map: CityMap): { drive: Graph; walk: Graph; degree: Uint8Array } {
  const nodes = map.verts.length / 2;
  const drive: [number, number, number, number, number][] = [];
  const walk: [number, number, number, number, number][] = [];
  const degree = new Uint8Array(nodes);
  for (const r of map.roads) {
    if (r.elevated) continue;
    for (let i = 0; i + 1 < r.v.length; i++) {
      const a = r.v[i], b = r.v[i + 1];
      if (a === b) continue;
      degree[a]++; degree[b]++;
      walk.push([a, b, r.w, r.cls, 1], [b, a, r.w, r.cls, 1]);
      if (!drivable(r)) continue;
      if (r.oneway >= 0) drive.push([a, b, r.w, r.cls, r.oneway === 0 ? 1 : 0]);
      if (r.oneway <= 0) drive.push([b, a, r.w, r.cls, r.oneway === 0 ? 1 : 0]);
    }
  }
  const D = new Graph(map.verts, drive, nodes), W = new Graph(map.verts, walk, nodes);
  const V = map.verts;
  // Kerb setbacks: at a junction people wait (and cars stop) clear of the widest road through it.
  const setback = new Float32Array(nodes);
  for (let e = 0; e < W.count; e++) {
    const a = W.from[e];
    if (W.nbr[a] < 3 || W.cls[e] >= RC.foot) continue;
    setback[a] = Math.max(setback[a], W.width[e] / 2 + 1.2);
  }
  W.setback = setback; D.setback = setback;
  // Signals: drive junctions with a signal prop on an approach.
  const sig = new Signals(nodes);
  const sp = map.props.filter((p) => p.kind === PROP.signal);
  const cell = new Map<number, number[]>();
  sp.forEach((p, i) => { const k = Graph.key(p.x, p.z); let l = cell.get(k); if (!l) cell.set(k, (l = [])); l.push(i); });
  const nearSignal = (x: number, z: number, r: number) => {
    const ci = Math.floor(x / 64), cj = Math.floor(z / 64);
    for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
      for (const k of cell.get((i + 512) * 4096 + (j + 512)) ?? []) if (Math.hypot(sp[k].x - x, sp[k].z - z) < r) return true;
    }
    return false;
  };
  for (let v = 0; v < nodes; v++) {
    if (D.nbr[v] < 3) continue;
    const x = V[v * 2], z = V[v * 2 + 1];
    let maxW = 0, bestE = -1;
    for (const e of D.out[v]) if (D.width[e] > maxW) { maxW = D.width[e]; bestE = e; }
    if (bestE < 0 || !nearSignal(x, z, maxW / 2 + 7)) continue;
    let c = -1;
    for (let k = 0; k < sig.cx.length; k++) if (Math.hypot(sig.cx[k] - x, sig.cz[k] - z) < 32) { c = k; break; }
    if (c < 0) {
      c = sig.cx.length;
      sig.cx.push(x); sig.cz.push(z);
      sig.axis.push(D.angle(bestE));
      sig.scramble.push(Math.hypot(x, z) < 45);
      sig.offset.push(Math.hypot(x, z) < 45 ? 0 : ((v * 2654435761) >>> 0) / 4294967296);
    }
    sig.cluster[v] = c;
  }
  D.signals = sig; W.signals = sig;
  return { drive: D, walk: W, degree };
}

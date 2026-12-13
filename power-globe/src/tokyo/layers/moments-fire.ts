import { Mode, type Pool } from './moments-particles';

/**
 * A spreading fire: the burned area (rings in scene x/z) is sampled into
 * cells; each catches at a time set by its distance from the outbreaks,
 * stretched downwind (fires run with the wind, creep against it), burns a
 * few seconds and goes out. Burning cells feed the particle pools - ground
 * glow, flames, embers, a smoke column and the high pall - and three
 * clusters of cells steer the point lights.
 */

export type XZ = [number, number];

export interface FireSpec {
  rings: XZ[][];
  /** Outbreaks: where and when (seconds into the moment). */
  origins: { x: number; z: number; t: number }[];
  /** Unit vector the wind blows toward (x, z). */
  wind: XZ;
  /** Cells catch over this many seconds after the first outbreak. */
  spread: number;
  /** How long a cell burns, seconds. */
  burn: number;
  cells: number;
  /** Extra cells that must burn, e.g. the castle. */
  extra?: { x: number; z: number; t: number; power?: number }[];
  /** 1 = full flames; lower for daylight or a smaller fire. */
  power?: number;
  /** Smoke colour. */
  smoke?: [number, number, number];
  /** How much of the high pall to make (0..1+). */
  pall?: number;
}

interface Cell {
  x: number;
  z: number;
  t: number;
  dur: number;
  p: number;
  acc: Float32Array;
  k: number;
}

export function inRing(x: number, z: number, ring: XZ[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** n random points inside the rings (by area, by rejection). */
export function sample(rings: XZ[][], n: number): XZ[] {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of rings) for (const [x, z] of r) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  const out: XZ[] = [];
  if (!rings.length) return out;
  for (let tries = 0; out.length < n && tries < n * 60; tries++) {
    const x = x0 + Math.random() * (x1 - x0);
    const z = z0 + Math.random() * (z1 - z0);
    if (rings.some((r) => inRing(x, z, r))) out.push([x, z]);
  }
  return out;
}

const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export class Fire {
  private readonly cells: Cell[] = [];
  /** Light clusters: centroid and burning strength, refreshed each frame. */
  readonly lights = [0, 1, 2].map(() => ({ x: 0, z: 0, w: 0 }));
  readonly end: number;
  private readonly power: number;
  private readonly smoke: [number, number, number];
  private readonly pall: number;

  constructor(spec: FireSpec, budget: number) {
    this.power = spec.power ?? 1;
    this.smoke = spec.smoke ?? [0.1, 0.095, 0.09];
    this.pall = spec.pall ?? 1;
    const pts = sample(spec.rings, spec.cells);
    const [wx, wz] = spec.wind;
    const effs: number[][] = pts.map(([x, z]) =>
      spec.origins.map((o) => {
        const dx = x - o.x, dz = z - o.z;
        const along = dx * wx + dz * wz;
        const cross = Math.abs(dx * wz - dz * wx);
        return (along > 0 ? along : -along * 3) + cross * 1.4;
      }),
    );
    const speed = Math.max(1, ...effs.map((e) => Math.min(...e))) / spec.spread;
    const t0 = Math.min(...spec.origins.map((o) => o.t));
    pts.forEach(([x, z], i) => {
      const t = t0 + Math.min(...spec.origins.map((o, j) => o.t - t0 + effs[i][j] / speed)) + Math.random() * 0.6;
      this.cells.push({ x, z, t, dur: spec.burn * (0.75 + Math.random() * 0.5), p: 0.7 + Math.random() * 0.6, acc: new Float32Array(5), k: 0 });
    });
    for (const e of spec.extra ?? []) this.cells.push({ x: e.x, z: e.z, t: e.t, dur: spec.burn * 1.2, p: e.power ?? 2, acc: new Float32Array(5), k: 0 });
    // Three clusters by k-means for the lights.
    const cs = [0, 1, 2].map((i) => {
      const c = this.cells[Math.floor((i / 3) * this.cells.length)] ?? { x: 0, z: 0 };
      return { x: c.x, z: c.z };
    });
    for (let it = 0; it < 6; it++) {
      const acc = cs.map(() => ({ x: 0, z: 0, n: 0 }));
      for (const c of this.cells) {
        let bi = 0, bd = Infinity;
        cs.forEach((m, j) => {
          const d = (c.x - m.x) ** 2 + (c.z - m.z) ** 2;
          if (d < bd) { bd = d; bi = j; }
        });
        c.k = bi;
        acc[bi].x += c.x; acc[bi].z += c.z; acc[bi].n++;
      }
      acc.forEach((a, j) => { if (a.n) cs[j] = { x: a.x / a.n, z: a.z / a.n }; });
    }
    this.end = Math.max(0, ...this.cells.map((c) => c.t + c.dur)) + 0.5;
    // Particle rates scale with the pools: fewer cells burn brighter each.
    this.rate = Math.min(2, budget / Math.max(60, this.cells.length));
  }

  private readonly rate: number;
  private readonly plume = [0, 0, 0];

  /** Feed the pools for time `t` (seconds into the moment). */
  step(t: number, dt: number, light: Pool, smoke: Pool, night: number): void {
    for (const l of this.lights) { l.x = 0; l.z = 0; l.w = 0; }
    const P = this.power;
    const day = 1 - night;
    for (const c of this.cells) {
      if (t < c.t || t > c.t + c.dur) continue;
      const e = smooth(c.t, c.t + 0.7, t) * (1 - smooth(c.t + c.dur * 0.6, c.t + c.dur, t)) * c.p;
      const L = this.lights[c.k];
      L.x += c.x * e; L.z += c.z * e; L.w += e;
      const r = this.rate * e * dt;
      // 0 glow, 1 flame, 2 ember, 3 smoke column, 4 pall
      c.acc[0] += r * 1.6;
      c.acc[1] += r * 5 * P;
      c.acc[2] += r * 3 * P;
      c.acc[3] += r * 3.5;
      c.acc[4] += r * 0.8 * this.pall;
      while (c.acc[0] >= 1) {
        c.acc[0]--;
        light.emit({ x: c.x + (Math.random() - 0.5) * 30, y: 8, z: c.z + (Math.random() - 0.5) * 30, life: 1.2 + Math.random(), s0: 60, s1: 80, r: 1.0, g: 0.32, b: 0.07, a: (0.07 + 0.35 * night) * P, mode: Mode.Flicker });
      }
      while (c.acc[1] >= 1) {
        c.acc[1]--;
        light.emit({ x: c.x + (Math.random() - 0.5) * 26, y: 2, z: c.z + (Math.random() - 0.5) * 26, vy: 7 + Math.random() * 6, life: 0.6 + Math.random() * 0.5, s0: 18 + Math.random() * 10, s1: 6, r: 1.6, g: 0.62, b: 0.18, a: 0.5 + 0.3 * day, drag: 1.5, wind: 0.6, mode: Mode.Flicker });
      }
      while (c.acc[2] >= 1) {
        c.acc[2]--;
        light.emit({ x: c.x + (Math.random() - 0.5) * 20, y: 6, z: c.z + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 8, vy: 14 + Math.random() * 16, vz: (Math.random() - 0.5) * 8, life: 1.5 + Math.random() * 1.5, s0: 3.5, s1: 1.5, r: 2.0, g: 0.8, b: 0.3, a: 0.9, drag: 0.9, buoy: -2, wind: 1.2, mode: Mode.Spark });
      }
      const [sr, sg, sb] = this.smoke;
      while (c.acc[3] >= 1) {
        c.acc[3]--;
        const g = 0.8 + Math.random() * 0.4;
        smoke.emit({ x: c.x + (Math.random() - 0.5) * 20, y: 12, z: c.z + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 3, vy: 16 + Math.random() * 10, vz: (Math.random() - 0.5) * 3, life: 7 + Math.random() * 3, s0: 24, s1: 150, r: sr * g, g: sg * g, b: sb * g, a: 0.85, drag: 0.35, buoy: 3.5, wind: 1, mode: Mode.Plain });
      }
      while (c.acc[4] >= 1) {
        c.acc[4]--;
        const g = 0.7 + Math.random() * 0.3;
        smoke.emit({ x: c.x + (Math.random() - 0.5) * 120, y: 160 + Math.random() * 140, z: c.z + (Math.random() - 0.5) * 120, vy: 2, life: 7 + Math.random() * 3, s0: 140, s1: 300, r: sr * g, g: sg * g, b: sb * g, a: 0.4, wind: 1.6, mode: Mode.Plain });
      }
    }
    for (const l of this.lights) if (l.w > 0) { l.x /= l.w; l.z /= l.w; }
    // The great plumes: billows rising from the heart of each burning district.
    const [sr, sg, sb] = this.smoke;
    this.lights.forEach((l, i) => {
      if (l.w <= 0) return;
      this.plume[i] += dt * Math.min(1, l.w / 15) * 5 * this.pall * Math.min(1.5, this.rate);
      while (this.plume[i] >= 1) {
        this.plume[i]--;
        const g = 0.75 + Math.random() * 0.4;
        smoke.emit({ x: l.x + (Math.random() - 0.5) * 140, y: 30, z: l.z + (Math.random() - 0.5) * 140, vx: (Math.random() - 0.5) * 6, vy: 40 + Math.random() * 20, vz: (Math.random() - 0.5) * 6, life: 9 + Math.random() * 3, s0: 90, s1: 380, r: sr * g, g: sg * g, b: sb * g, a: 0.6, drag: 0.22, buoy: 2, wind: 1.3, mode: Mode.Plain });
      }
    });
  }
}

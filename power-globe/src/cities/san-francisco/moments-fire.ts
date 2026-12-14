import type { MomentKit, MomentRun } from '../../city/layers/moments';
import { inRing, sample, type Fire, type FireSpec, type XZ } from '../../city/layers/moments-fire';
import { Mode, type Pool } from '../../city/layers/moments-particles';

/**
 * San Francisco's fires (1849-51, 1906, the Marina in 1989), sized to their
 * ground. The engine's Fire (src/city/layers/moments-fire.ts) draws every
 * burning cell's glow as a 600-800 m sprite, scattered 300 m around it, so
 * that from above the glow spreads far past the burned area - right for a
 * Tokyo firestorm over square miles, an orange blob over a few blocks. Here
 * the same spreading fire (cells catching from the outbreaks, downwind
 * faster), but the ground glow and the flames are sized to the spacing of
 * the cells and kept inside the burned rings (destruction.json); only the
 * smoke - the columns, the plumes and the high pall - is big.
 */

interface Cell {
  x: number;
  z: number;
  t: number;
  dur: number;
  p: number;
  acc: Float32Array;
  k: number;
}

const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

function ringArea(r: XZ[]): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
  return Math.abs(a) / 2;
}

export class LocalFire {
  private readonly cells: Cell[] = [];
  /** Light clusters (as the engine's Fire): centroid and burning strength, each frame. */
  readonly lights = [0, 1, 2].map(() => ({ x: 0, z: 0, w: 0 }));
  private readonly rings: XZ[][];
  private readonly power: number;
  private readonly smoke: [number, number, number];
  private readonly pall: number;
  private readonly rate: number;
  /** Mean spacing of the cells, scene units. */
  private readonly gap: number;
  private readonly plume = [0, 0, 0];

  constructor(spec: FireSpec, budget: number) {
    this.rings = spec.rings;
    this.power = spec.power ?? 1;
    this.smoke = spec.smoke ?? [0.1, 0.095, 0.09];
    this.pall = spec.pall ?? 1;
    const pts = sample(spec.rings, spec.cells);
    const area = spec.rings.reduce((s, r) => s + ringArea(r), 0);
    this.gap = Math.sqrt(area / Math.max(1, pts.length));
    const [wx, wz] = spec.wind;
    const effs = pts.map(([x, z]) =>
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
          if (d < bd) (bd = d), (bi = j);
        });
        c.k = bi;
        acc[bi].x += c.x;
        acc[bi].z += c.z;
        acc[bi].n++;
      }
      acc.forEach((a, j) => {
        if (a.n) cs[j] = { x: a.x / a.n, z: a.z / a.n };
      });
    }
    this.rate = Math.min(2, budget / Math.max(60, this.cells.length));
  }

  /** A point near the cell, inside the burned ground (else the cell itself). */
  private near(c: Cell, r: number): XZ {
    const x = c.x + (Math.random() - 0.5) * 2 * r, z = c.z + (Math.random() - 0.5) * 2 * r;
    return this.rings.some((g) => inRing(x, z, g)) ? [x, z] : [c.x, c.z];
  }

  step(t: number, dt: number, light: Pool, smoke: Pool, night: number): void {
    for (const l of this.lights) (l.x = 0), (l.z = 0), (l.w = 0);
    const P = this.power;
    const day = 1 - night;
    const g = this.gap;
    // Ground glow about two cells across, flames about one: a block's fire lights its block.
    const glowS = Math.max(4, Math.min(26, g * 1.7));
    const flameS = Math.max(3, Math.min(16, g * 0.9));
    const [sr, sg, sb] = this.smoke;
    for (const c of this.cells) {
      if (t < c.t || t > c.t + c.dur) continue;
      const e = smooth(c.t, c.t + 0.7, t) * (1 - smooth(c.t + c.dur * 0.6, c.t + c.dur, t)) * c.p;
      const L = this.lights[c.k];
      L.x += c.x * e;
      L.z += c.z * e;
      L.w += e;
      const r = this.rate * e * dt;
      c.acc[0] += r * 2.2;
      c.acc[1] += r * 5 * P;
      c.acc[2] += r * 3 * P;
      c.acc[3] += r * 3.5;
      c.acc[4] += r * 0.8 * this.pall;
      while (c.acc[0] >= 1) {
        c.acc[0]--;
        const [x, z] = this.near(c, g * 0.45);
        light.emit({ x, y: 3, z, life: 1.0 + Math.random(), s0: glowS, s1: glowS * 1.2, r: 1.0, g: 0.34, b: 0.08, a: (0.06 + 0.3 * night) * P, mode: Mode.Flicker });
      }
      while (c.acc[1] >= 1) {
        c.acc[1]--;
        const [x, z] = this.near(c, g * 0.4);
        light.emit({ x, y: 1.5, z, vy: 5 + Math.random() * 5, life: 0.6 + Math.random() * 0.5, s0: flameS * (0.8 + Math.random() * 0.5), s1: flameS * 0.35, r: 1.6, g: 0.62, b: 0.18, a: 0.5 + 0.3 * day, drag: 1.5, wind: 0.6, mode: Mode.Flicker });
      }
      while (c.acc[2] >= 1) {
        c.acc[2]--;
        light.emit({ x: c.x + (Math.random() - 0.5) * g * 0.6, y: 5, z: c.z + (Math.random() - 0.5) * g * 0.6, vx: (Math.random() - 0.5) * 8, vy: 14 + Math.random() * 16, vz: (Math.random() - 0.5) * 8, life: 1.5 + Math.random() * 1.5, s0: 3, s1: 1.2, r: 2.0, g: 0.8, b: 0.3, a: 0.9, drag: 0.9, buoy: -2, wind: 1.2, mode: Mode.Spark });
      }
      while (c.acc[3] >= 1) {
        c.acc[3]--;
        const k = 0.8 + Math.random() * 0.4;
        smoke.emit({ x: c.x + (Math.random() - 0.5) * g, y: 10, z: c.z + (Math.random() - 0.5) * g, vx: (Math.random() - 0.5) * 3, vy: 16 + Math.random() * 10, vz: (Math.random() - 0.5) * 3, life: 7 + Math.random() * 3, s0: Math.max(12, g * 1.2), s1: 150, r: sr * k, g: sg * k, b: sb * k, a: 0.85, drag: 0.35, buoy: 3.5, wind: 1, mode: Mode.Plain });
      }
      while (c.acc[4] >= 1) {
        c.acc[4]--;
        const k = 0.7 + Math.random() * 0.3;
        smoke.emit({ x: c.x + (Math.random() - 0.5) * 120, y: 160 + Math.random() * 140, z: c.z + (Math.random() - 0.5) * 120, vy: 2, life: 7 + Math.random() * 3, s0: 140, s1: 300, r: sr * k, g: sg * k, b: sb * k, a: 0.4, wind: 1.6, mode: Mode.Plain });
      }
    }
    for (const l of this.lights) if (l.w > 0) (l.x /= l.w), (l.z /= l.w);
    this.lights.forEach((l, i) => {
      if (l.w <= 0) return;
      this.plume[i] += dt * Math.min(1, l.w / 15) * 5 * this.pall * Math.min(1.5, this.rate);
      while (this.plume[i] >= 1) {
        this.plume[i]--;
        const k = 0.75 + Math.random() * 0.4;
        smoke.emit({ x: l.x + (Math.random() - 0.5) * 140, y: 30, z: l.z + (Math.random() - 0.5) * 140, vx: (Math.random() - 0.5) * 6, vy: 40 + Math.random() * 20, vz: (Math.random() - 0.5) * 6, life: 9 + Math.random() * 3, s0: 90, s1: 380, r: sr * k, g: sg * k, b: sb * k, a: 0.6, drag: 0.22, buoy: 2, wind: 1.3, mode: Mode.Plain });
      }
    });
  }
}

/**
 * A fire run on LocalFire. `rate`: the particle budget (the engine's k.budget()
 * is ~240); `level`: the fire lights' strength - the engine's lamps hang 600 m
 * up with a 9 km reach, so they tint the whole city: kept low, the glow on the
 * ground is the sprites'; `glow`: the most the fire may tint the smoke.
 */
export function localFire(k: MomentKit, spec: FireSpec, o: { end: number; rate: number; level?: number; glow?: number }): MomentRun {
  const fire = new LocalFire(spec, o.rate * (k.ctx.lite ? 0.375 : 1));
  return {
    end: o.end,
    step(t, dt) {
      const n = Math.max(k.ctx.night(), k.fx.dim);
      fire.step(t, dt, k.light, k.smoke, n);
      k.fx.fireGlow = Math.max(k.fx.fireGlow, Math.min(o.glow ?? 0.5, fire.lights.reduce((s, l) => s + l.w, 0) / 40));
      k.setLamps(fire as unknown as Fire, (o.level ?? 0.12) * (0.5 + 0.5 * n));
    },
  };
}

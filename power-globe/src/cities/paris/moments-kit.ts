import { groundAt } from '../../city/ground';
import { env, rnd, type MomentKit, type MomentRun } from '../../city/layers/moments';
import type { Fire, XZ } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';

/**
 * Paris's own particle effects for its moments, on top of the engine's
 * (src/city/layers/moments*.ts): fireworks in chosen colours from any
 * height (bridges, the tower's platforms), the ripple of a ringing bell,
 * water arcs (fire hoses, illuminated fountains), glows placed on a shape,
 * the fire lights steered to a point, and several runs played as one.
 * Everything is in scene units (10 m).
 */

export type RGB = [number, number, number];

/** Blue, white and red, as bright additive sparks. */
export const TRICOLOUR: RGB[] = [
  [0.35, 0.75, 2.6],
  [2.3, 2.2, 2.1],
  [2.6, 0.35, 0.3],
];
/** Gold and silver. */
export const GOLD: RGB[] = [
  [2.4, 1.6, 0.5],
  [2.2, 2.1, 1.9],
];

/** Bearing (degrees from north) to a scene direction [x, z]. */
export const bearing = (deg: number): XZ => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];

/** Ground height (scene units) under [lon, lat] in scene x/z. */
export const ground = (x: number, z: number) => groundAt(x, z);

/** Several runs as one (the longest end); each stops being stepped after its own end. */
export function together(...runs: MomentRun[]): MomentRun {
  return {
    end: Math.max(...runs.map((r) => r.end)),
    step(t, dt) {
      for (const r of runs) if (t <= r.end) r.step(t, dt);
    },
    stop() {
      for (const r of runs) r.stop?.();
    },
  };
}

/**
 * A night moment shown by day: the sky dims in over the first second and
 * back out over the last 1.7 s.
 */
export function nightRun(k: MomentKit, end: number, depth = 1): MomentRun {
  return {
    end,
    step(t) {
      k.fx.dim = Math.max(k.fx.dim, depth * env(t, -0.5, 1.2, end - 1.7, end));
    },
  };
}

/** Steer the moments' fire lights to a few points (x, z, strength ~0..40); phones get one, already doubled by the engine, so less. */
export function lampsAt(k: MomentKit, pts: { x: number; z: number; w: number }[], level: number): void {
  const lights = [0, 1, 2].map((i) => pts[i] ?? { x: 0, z: 0, w: 0 });
  k.setLamps({ lights } as unknown as Fire, level * (k.ctx.lite ? 0.4 : 1));
}

/**
 * One firework: a rising spark from (x, y0, z), a burst of `colours` (one
 * picked) at about `rise` units above it, and a drift of smoke. `size`
 * scales the burst.
 */
export function burst(k: MomentKit, x: number, y0: number, z: number, delay: number, colours: RGB[], rise = 32, size = 1): void {
  const tf = rnd(1.1, 1.4);
  const kk = 0.9;
  const v0 = (rise * kk) / (1 - Math.exp(-kk * tf));
  const y = y0 + rise;
  k.light.emit({ x, y: y0, z, vy: v0, drag: kk, life: tf, s0: 3, s1: 2.2, r: 2, g: 1.6, b: 1, a: 1, mode: Mode.Spark, delay });
  const [r, g, b] = colours[Math.floor(Math.random() * colours.length)];
  const n = Math.round((k.ctx.lite ? 45 : 100) * Math.min(1.3, size));
  const sp = rnd(26, 34) * size;
  for (let i = 0; i < n; i++) {
    const u = rnd(-1, 1),
      a = rnd(0, 6.283),
      s = Math.sqrt(1 - u * u);
    k.light.emit({
      x,
      y,
      z,
      vx: Math.cos(a) * s * sp,
      vy: u * sp,
      vz: Math.sin(a) * s * sp,
      drag: 1.6,
      buoy: -4,
      life: rnd(1.6, 2.3),
      s0: 4.5 * size,
      s1: 2.4 * size,
      r,
      g,
      b,
      a: 1,
      mode: Mode.Spark,
      delay: delay + tf,
    });
  }
  k.smoke.emit({ x, y, z, life: 6, s0: 14 * size, s1: 50 * size, r: 0.8, g: 0.8, b: 0.8, a: 0.18, wind: 1, delay: delay + tf });
}

/** n fireworks over [t0, t0 + span] from launch points [x, y0, z] (picked in turn, scattered within `spread`). */
export function burstsAlong(
  k: MomentKit,
  sites: [number, number, number][],
  n: number,
  t0: number,
  span: number,
  colours: RGB[],
  o: { rise?: [number, number]; spread?: number; size?: number } = {},
): void {
  const [r0, r1] = o.rise ?? [26, 40];
  const sp = o.spread ?? 6;
  for (let i = 0; i < n; i++) {
    const [x, y, z] = sites[Math.floor(Math.random() * sites.length)];
    burst(k, x + rnd(-sp, sp), y, z + rnd(-sp, sp), t0 + (i / n) * span + rnd(0, 0.25), colours, rnd(r0, r1), o.size ?? 1);
  }
}

/** A ringing bell, as a soft golden ripple of light spreading from the belfry at (x, y, z). */
export function bellRipple(k: MomentKit, x: number, y: number, z: number, delay: number, a = 0.5): void {
  const n = k.ctx.lite ? 20 : 36;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * 6.283 + rnd(-0.05, 0.05);
    k.light.emit({ x, y, z, vx: Math.cos(ang) * 11, vy: rnd(-0.3, 0.3), vz: Math.sin(ang) * 11, drag: 1.1, life: 1.8, s0: 1.3, s1: 2.2, r: 1.5, g: 1.15, b: 0.6, a: a * 0.35, delay });
  }
  k.light.emit({ x, y, z, life: 0.7, s0: 3, s1: 5, r: 1.6, g: 1.2, b: 0.6, a: a * 0.6, delay });
}

/**
 * A water arc from (x0, y0, z0) landing near (x1, y1, z1) in `time`
 * seconds under gravity g: `rate` drops a second for dt. Returns nothing;
 * call each frame with the jet's strength (0..1).
 */
export function waterArc(
  k: MomentKit,
  from: [number, number, number],
  to: [number, number, number],
  time: number,
  g: number,
  rate: number,
  dt: number,
  strength: number,
  acc: { n: number },
  look: { r: number; g: number; b: number; a: number; s0: number; s1: number; light?: boolean },
): void {
  acc.n += rate * dt * strength;
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  while (acc.n >= 1) {
    acc.n--;
    const T = time * rnd(0.9, 1.1);
    const vx = (x1 - x0) / T + rnd(-0.3, 0.3),
      vz = (z1 - z0) / T + rnd(-0.3, 0.3);
    const vy = (y1 - y0 + 0.5 * g * T * T) / T + rnd(-0.3, 0.3);
    const pool = look.light ? k.light : k.smoke;
    pool.emit({ x: x0, y: y0, z: z0, vx, vy, vz, buoy: -g, life: T * rnd(1, 1.15), s0: look.s0, s1: look.s1, r: look.r, g: look.g, b: look.b, a: look.a, wind: 0.15 });
  }
}

/** Glows held on a set of points: each frame re-light a share so the shape stays lit (rate ~ points/s). */
export function holdGlow(
  k: MomentKit,
  pts: [number, number, number][],
  dt: number,
  level: number,
  acc: { n: number },
  look: { r: number; g: number; b: number; a: number; s: number; life: number; mode?: Mode },
): void {
  if (level <= 0 || !pts.length) return;
  acc.n += (pts.length / look.life) * 1.2 * dt;
  while (acc.n >= 1) {
    acc.n--;
    const [x, y, z] = pts[Math.floor(Math.random() * pts.length)];
    k.light.emit({ x, y, z, life: look.life * rnd(0.8, 1.2), s0: look.s, s1: look.s * 0.8, r: look.r, g: look.g, b: look.b, a: look.a * level, mode: look.mode ?? Mode.Flicker });
  }
}

/** Soft smoke puffs (powder smoke, a burning cart) at (x, y, z): n puffs now, spread over `span` seconds from `delay`. */
export function puffs(
  k: MomentKit,
  x: number,
  y: number,
  z: number,
  n: number,
  delay: number,
  span: number,
  o: { grey: number; size: number; spread: number; a?: number; rise?: number; out?: XZ; life?: number },
): void {
  for (let i = 0; i < n; i++) {
    const g = o.grey * rnd(0.9, 1.08);
    const [ox, oz] = o.out ?? [0, 0];
    k.smoke.emit({
      x: x + rnd(-o.spread, o.spread),
      y: y + rnd(0, 0.6),
      z: z + rnd(-o.spread, o.spread),
      vx: ox * rnd(4, 8) + rnd(-0.6, 0.6),
      vy: (o.rise ?? 1.2) * rnd(0.7, 1.3),
      vz: oz * rnd(4, 8) + rnd(-0.6, 0.6),
      drag: 0.8,
      life: (o.life ?? 7) * rnd(0.8, 1.2),
      s0: o.size,
      s1: o.size * 4.5,
      r: g,
      g: g * 0.98,
      b: g * 0.95,
      a: o.a ?? 0.45,
      wind: 1,
      delay: delay + rnd(0, span),
    });
  }
}

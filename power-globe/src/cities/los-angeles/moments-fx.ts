import { groundAt, hasGround } from '../../city/ground';
import type { XZ } from '../../city/layers/moments-fire';
import { env, rnd, type Ambient, type MomentKit } from '../../city/layers/moments';
import { Mode, type Pool } from '../../city/layers/moments-particles';

/**
 * Los Angeles's own effect pieces for its moments, on top of the engine's
 * kits (src/city/layers/moments.ts):
 *
 * - `grounded(k)`: the same kit, but every particle is born on the ground
 *   under it. The engine's fire, dust and fireworks emit at fixed heights
 *   above y = 0; Los Angeles has hills (the Santa Monica Mountains, the
 *   San Fernando Valley floor), so its fires must burn on the slopes, not
 *   under them.
 * - `beamsSweep`: searchlights fanned around a place, crossing over it (a
 *   Hollywood premiere, an Olympic night).
 * - `torch`: a big flame on a cauldron (the Coliseum's peristyle torch).
 * - `doves`: a flock of white birds rising and circling out of a stadium.
 * - `flashes`: the blue-green flashes of transformers failing across a
 *   valley in a night quake - light only.
 * - `salute`: puffs of white smoke from a gun salute (no shot, no target).
 */

/** A pool whose particles are born on the ground under their x/z. */
function groundedPool(p: Pool): Pool {
  const g = Object.create(p) as Pool;
  g.emit = (e) => p.emit({ ...e, y: e.y + groundAt(e.x, e.z) });
  return g;
}

const groundedKits = new WeakMap<MomentKit, MomentKit>();

/** The kit with both particle pools set on the ground (the kit itself when the city is flat). */
export function grounded(k: MomentKit): MomentKit {
  if (!hasGround()) return k;
  let g = groundedKits.get(k);
  if (!g) {
    g = { ...k, light: groundedPool(k.light), smoke: groundedPool(k.smoke) };
    groundedKits.set(k, g);
  }
  return g;
}

/** An ambient whose particles sit on the ground. */
export function groundedAmbient(a: Ambient): Ambient {
  return { init: a.init && ((k) => a.init?.(grounded(k))), step: (k, dt) => a.step(grounded(k), dt) };
}

/** Searchlights fanned around (cx, cz) at `r0..r1`, sweeping and crossing high over it. Returns a step and a stop. */
export function beamsSweep(k: MomentKit, cx: number, cz: number, o: { r0: number; r1: number; alpha: number; env: [number, number, number, number]; tilt?: number; length?: number }) {
  const { beams } = k;
  const n = beams.beams.length;
  const bases = beams.beams.map((_, i) => {
    const a = (i / n) * 6.283 + rnd(-0.2, 0.2);
    const r = rnd(o.r0, o.r1);
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    return { x, z, y: groundAt(x, z) + 1, ph: rnd(0, 6.283), sp: rnd(0.25, 0.45) };
  });
  beams.group.visible = true;
  const tilt = o.tilt ?? 0.35;
  const len = o.length ?? 1400;
  return {
    step(t: number) {
      beams.material.uniforms.uAlpha.value = o.alpha * env(t, ...o.env);
      beams.beams.forEach((b, i) => {
        const p = bases[i];
        b.position.set(p.x, p.y, p.z);
        // Lean toward the centre and swing to either side of it, so the beams cross overhead.
        const toC = Math.atan2(cz - p.z, cx - p.x);
        const az = toC + Math.sin(t * p.sp + p.ph) * 0.9;
        const el = 1.05 + tilt * Math.sin(t * p.sp * 1.3 + p.ph * 2);
        b.lookAt(p.x + Math.cos(az) * Math.cos(el), p.y + Math.sin(el), p.z + Math.sin(az) * Math.cos(el));
        b.scale.set(45, 45, len);
      });
    },
    stop() {
      beams.group.visible = false;
      beams.material.uniforms.uAlpha.value = 0;
    },
  };
}

/** A cauldron's flame at (x, y, z) (y above the ground), burning over the envelope. Call each frame. */
export function torch(k: MomentKit, x: number, y: number, z: number, e4: [number, number, number, number]) {
  let acc = 0;
  const lite = k.ctx.lite;
  return (t: number, dt: number) => {
    const e = env(t, ...e4);
    if (e <= 0) return;
    acc += dt * e * (lite ? 40 : 90);
    while (acc >= 1) {
      acc--;
      const glow = Math.random() < 0.15;
      if (glow) {
        k.light.emit({ x, y: y + 1, z, life: 0.8, s0: 14, s1: 18, r: 1, g: 0.45, b: 0.12, a: 0.25, mode: Mode.Flicker });
        continue;
      }
      k.light.emit({ x: x + rnd(-0.6, 0.6), y, z: z + rnd(-0.6, 0.6), vx: rnd(-0.4, 0.4), vy: rnd(3, 5), vz: rnd(-0.4, 0.4), life: rnd(0.5, 0.9), s0: rnd(3, 4.5), s1: 1, r: 1.7, g: 0.75, b: 0.25, a: 0.8, drag: 0.8, wind: 0.3, mode: Mode.Flicker });
      if (Math.random() < 0.1) k.smoke.emit({ x, y: y + 4, z, vy: 2.5, life: 4, s0: 3, s1: 12, r: 0.35, g: 0.33, b: 0.32, a: 0.25, wind: 0.8 });
    }
  };
}

/** A flock of n white birds released at (x, z) at t0 seconds: they rise, circle and drift off. */
export function doves(k: MomentKit, x: number, z: number, n: number, t0: number): void {
  for (let i = 0; i < n; i++) {
    const g = rnd(0.9, 1);
    // Spiral: vx radius, vy turn rate, vz rise; drag = radius growth.
    k.smoke.emit({ x: x + rnd(-8, 8), y: 2, z: z + rnd(-6, 6), vx: rnd(2, 6), vy: rnd(0.9, 1.6) * (Math.random() < 0.5 ? -1 : 1), vz: rnd(2.2, 3.6), drag: rnd(2, 4), life: rnd(8, 11), s0: 1.4, s1: 1.1, r: g, g, b: g, a: 0.95, mode: Mode.Spiral, delay: t0 + rnd(0, 1.2) });
  }
}

/** Puffs of white smoke from a gun salute: one every `gap` seconds from t0, at the points given. */
export function salute(k: MomentKit, pts: XZ[], shots: number, t0: number, gap: number): void {
  for (let i = 0; i < shots; i++) {
    const [x, z] = pts[i % pts.length];
    const d = t0 + i * gap;
    k.light.emit({ x, y: 1.5, z, life: 0.18, s0: 6, s1: 3, r: 2, g: 1.6, b: 1, a: 0.9, delay: d });
    for (let j = 0; j < 4; j++) k.smoke.emit({ x: x + rnd(-1, 1), y: 1.5, z: z + rnd(-1, 1), vx: rnd(-2, 2), vy: rnd(1, 2.5), vz: rnd(-2, 2), drag: 0.8, life: rnd(5, 7), s0: 3, s1: 16, r: 0.92, g: 0.92, b: 0.9, a: 0.55, wind: 0.8, delay: d });
  }
}

/** Blue-green flashes of failing transformers at the points, between t0 and t1 seconds (light only). */
export function flashes(k: MomentKit, pts: XZ[], t0: number, t1: number): void {
  for (const [x, z] of pts) {
    const d = rnd(t0, t1);
    const s = rnd(0.6, 1.3);
    k.light.emit({ x, y: 6, z, life: rnd(0.25, 0.45), s0: 180 * s, s1: 120 * s, r: 0.35, g: 1.0, b: 1.4, a: 0.55, delay: d });
    k.light.emit({ x, y: 2, z, life: rnd(0.15, 0.3), s0: 30 * s, s1: 18 * s, r: 1.2, g: 1.6, b: 2.0, a: 1, delay: d });
    // Sometimes a second flicker as the line re-closes.
    if (Math.random() < 0.4) k.light.emit({ x, y: 6, z, life: 0.2, s0: 140 * s, s1: 100 * s, r: 0.35, g: 1.0, b: 1.4, a: 0.45, delay: d + rnd(0.35, 0.7) });
  }
}

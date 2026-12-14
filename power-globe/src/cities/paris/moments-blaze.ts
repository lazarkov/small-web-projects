import { rnd, smoothstep, type MomentKit, type MomentRun } from '../../city/layers/moments';
import { sample, type XZ } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';
import { ground, lampsAt } from './moments-kit';

/**
 * Buildings on fire, at the scale of single palaces and blocks (the
 * engine's Fire is made for burning districts a few kilometres across: its
 * glows alone are 600 m wide). Each ring catches at its own time and burns
 * from that point outward; flames stand on the roofs, smoke rises in
 * columns and leans into a pall downwind, embers fly. The three fire
 * lights follow the three brightest rings.
 */

export interface BlazeSpec {
  rings: XZ[][];
  /** When each ring catches (seconds; by index, the last repeats). */
  start: number[];
  /** Seconds a point burns; how fast fire crosses a ring (units/s). */
  burn: number;
  speed: number;
  /** Roof height to put the flames at (scene units). */
  roof: number;
  /** Total flame points (fewer on phones). */
  cells: number;
  smoke?: [number, number, number];
  /** Fire lights' level (0..1). */
  lamps?: number;
  /** When the fires start dying down. */
  fade?: [number, number];
}

interface Cell {
  x: number;
  z: number;
  y: number;
  t: number;
  dur: number;
  ring: number;
}

export function blaze(k: MomentKit, o: BlazeSpec, end: number): MomentRun {
  const lite = k.ctx.lite;
  const total = Math.round(o.cells * (lite ? 0.45 : 1));
  const areas = o.rings.map((r) => {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
    return Math.sqrt(Math.abs(a / 2));
  });
  const sum = areas.reduce((s, a) => s + a, 0) || 1;
  const cells: Cell[] = [];
  const centres: XZ[] = [];
  o.rings.forEach((ring, i) => {
    const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length,
      cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    centres.push([cx, cz]);
    const t0 = o.start[Math.min(i, o.start.length - 1)];
    // From one end of the building: the point farthest from the centre on a random side.
    const a = rnd(0, 6.283);
    const sx = cx + Math.cos(a) * 30,
      sz = cz + Math.sin(a) * 30;
    const n = Math.max(3, Math.round((areas[i] / sum) * total));
    for (const [x, z] of sample([ring], n)) {
      const d = Math.max(0, Math.hypot(x - sx, z - sz) - 22);
      cells.push({ x, z, y: ground(x, z) + o.roof * rnd(0.8, 1.1), t: t0 + d / o.speed + rnd(0, 0.4), dur: o.burn * rnd(0.8, 1.2), ring: i });
    }
  });
  const [sr, sg, sb] = o.smoke ?? [0.12, 0.11, 0.1];
  const acc = new Float32Array(4);
  const ringW = new Float32Array(o.rings.length);
  const [f0, f1] = o.fade ?? [end - 3, end];
  return {
    end,
    step(t, dt) {
      const night = Math.max(k.ctx.night(), k.fx.dim);
      const die = 1 - smoothstep(f0, f1, t);
      ringW.fill(0);
      let burning = 0;
      for (const c of cells) {
        const e = smoothstep(c.t, c.t + 0.8, t) * (1 - 0.6 * smoothstep(c.t + c.dur * 0.7, c.t + c.dur, t)) * die;
        if (e <= 0.01) continue;
        burning += e;
        ringW[c.ring] += e;
        acc[0] += dt * e * 7; // flames
        acc[1] += dt * e * 1.4; // embers
        acc[2] += dt * e * 2.2; // smoke columns
        acc[3] += dt * e * 0.25; // pall
        while (acc[0] >= 1) {
          acc[0]--;
          k.light.emit({
            x: c.x + rnd(-0.8, 0.8),
            y: c.y + rnd(-0.5, 0.2),
            z: c.z + rnd(-0.8, 0.8),
            vy: rnd(1.5, 3.5),
            drag: 1.2,
            life: rnd(0.5, 0.9),
            s0: rnd(2.4, 3.8),
            s1: 1,
            r: 1.7,
            g: 0.62,
            b: 0.16,
            a: 0.6 + 0.2 * (1 - night),
            wind: 0.25,
            mode: Mode.Flicker,
          });
          if (Math.random() < 0.15) k.light.emit({ x: c.x, y: c.y, z: c.z, life: rnd(0.8, 1.2), s0: 9, s1: 11, r: 1, g: 0.34, b: 0.08, a: 0.05 + 0.12 * night, mode: Mode.Flicker });
        }
        while (acc[1] >= 1) {
          acc[1]--;
          k.light.emit({
            x: c.x,
            y: c.y + 0.4,
            z: c.z,
            vx: rnd(-1.2, 1.2),
            vy: rnd(4, 8),
            vz: rnd(-1.2, 1.2),
            drag: 0.8,
            buoy: -1,
            life: rnd(1.4, 2.4),
            s0: 0.5,
            s1: 0.25,
            r: 2,
            g: 0.85,
            b: 0.35,
            a: 0.9,
            wind: 1,
            mode: Mode.Spark,
          });
        }
        while (acc[2] >= 1) {
          acc[2]--;
          const g = rnd(0.8, 1.15);
          k.smoke.emit({
            x: c.x + rnd(-1, 1),
            y: c.y + 0.6,
            z: c.z + rnd(-1, 1),
            vx: rnd(-0.6, 0.6),
            vy: rnd(5, 9),
            vz: rnd(-0.6, 0.6),
            drag: 0.4,
            buoy: 0.8,
            life: rnd(7, 10),
            s0: 3,
            s1: rnd(22, 36),
            r: sr * g,
            g: sg * g,
            b: sb * g,
            a: 0.6,
            wind: rnd(0.8, 1.2),
          });
        }
        while (acc[3] >= 1) {
          acc[3]--;
          const g = rnd(0.75, 1.05);
          k.smoke.emit({ x: c.x + rnd(-8, 8), y: c.y + rnd(18, 32), z: c.z + rnd(-8, 8), vy: 0.8, life: rnd(8, 11), s0: 30, s1: 80, r: sr * g, g: sg * g, b: sb * g, a: 0.3, wind: 1.4 });
        }
      }
      // The lights on the three brightest fires.
      const top = [...ringW.keys()].sort((a, b) => ringW[b] - ringW[a]).slice(0, 3);
      lampsAt(
        k,
        top.map((i) => ({ x: centres[i][0], z: centres[i][1], w: ringW[i] * 1.5 })),
        (o.lamps ?? 0.15) * (0.5 + 0.5 * night),
      );
      k.fx.fireGlow = Math.min(0.6, burning / 150);
    },
  };
}

import { Color, InstancedMesh, Matrix4, Object3D, PointLight, Quaternion, Vector2, Vector3, type Group, type Scene } from 'three';

import type { CityContext, CityLayer } from '../types';
import { Fire, inRing, sample, type FireSpec, type XZ } from './moments-fire';
import { Mode, Pool } from './moments-particles';
import { aircraft, bomberGeometry, drones, jetGeometry, searchlights } from './moments-sky';

/**
 * The moments orchestrator: events acted out on the city when their card
 * comes up, generic over a city's handlers. It owns the effect kits - two
 * particle pools (light: flames, sparks, fireworks; smoke), a few fire
 * lights, searchlights, a bomber stream and a jet formation, an optional
 * drone show - and the effects every moment can drive: camera shake, the
 * quakes' sway (the building layers' root groups are sheared, x += k*y, so
 * tall things move and the ground stays), a dimmed sky and the fires' glow.
 *
 * A city gives handlers (moment id -> a function making a run); each run
 * lasts `end` seconds and ends cleanly. Leaving for another time (more than
 * 3 years away) ends it. Between moments: the city's ambient life (chimney
 * smoke, hearth smoke over roofs...).
 *
 *   momentsLayer({
 *     handlers: {
 *       'great-fire': (k) => fireRun(k, 'great-fire', { rings: k.ringsFor('great-fire'), origins: [k.at(-0.085, 51.51, 0)],
 *         wind: [0.8, 0.6], spread: 6, burn: 4, cells: k.budget() }, { end: 11 }),
 *       'quake-1906': (k) => quakeRun(k, 'quake-1906', { strength: 1.2, shakeEnd: 3, dust: k.ringsFor('quake-1906'), dustN: 120, swayK: 0.015, end: 10 }),
 *     },
 *     ambient: [chimneySmoke([[-0.03, 51.5]], [1820, 1840, 1950, 1970])],
 *   })
 *
 * Camera shake and the dark are applied around the render (scene.onBeforeRender
 * / after), so the stage's controls never see them.
 */

type LL = [number, number];

/** A burned or destroyed area (destruction.json), by moment id. */
export interface Destruction {
  id: string;
  year: number;
  rebuilt: number;
  rings: LL[][];
}

export interface MomentRun {
  /** Seconds the moment lasts. */
  end: number;
  /** Each frame: t seconds into the moment. */
  step(t: number, dt: number): void;
  stop?(): void;
}

/** What the moment drives this frame (reset between moments; a run sets them in step). */
export interface Effects {
  /** Camera shake, as a fraction of the camera's distance to the ground it looks at. */
  shake: number;
  /** Shake frequency, Hz-ish. */
  shakeFreq: number;
  /** The sway: shear of the building layers (x += shearX*y, z += shearZ*y). */
  shearX: number;
  shearZ: number;
  /** 0..1: darken the day to night (a night moment shown by day). */
  dim: number;
  /** 0..1: the fires' glow tinting the smoke. */
  fireGlow: number;
}

/** The kit a handler works with. */
export interface MomentKit {
  ctx: CityContext;
  /** Flames, sparks, fireworks (additive). */
  light: Pool;
  /** Smoke and dust. */
  smoke: Pool;
  beams: ReturnType<typeof searchlights>;
  bombers: InstancedMesh;
  jets: InstancedMesh;
  /** The drone show, if the layer was given `drones`. */
  show: ReturnType<typeof drones> | null;
  /** The wind the particles drift on (scene units/s); relaxes to the breeze between moments. */
  wind: Vector3;
  fx: Effects;
  year(): number;
  /** Seconds since the stage started. */
  clock(): number;
  /** [lon, lat] to scene [x, z]. */
  xz(ll: LL): XZ;
  /** An outbreak or point at [lon, lat], t seconds in. */
  at(lon: number, lat: number, t: number): { x: number; z: number; t: number };
  /** Every burned area recorded for a moment id in destruction.json (optionally only those before a date). */
  ringsFor(id: string, before?: number): XZ[][];
  /** The built-up city (extent.json) at a year, in scene x/z (null: no file). */
  extentAt(year: number): XZ[][] | null;
  /** Fire cells to spend (fewer on phones). */
  budget(): number;
  /** Where the camera looks on the ground, and how far it is. */
  look(): { x: number; z: number; d: number };
  /** Steer the fire lights to a fire's hottest clusters. */
  setLamps(fire: Fire | null, level: number): void;
}

export type MomentHandler = (k: MomentKit) => MomentRun;

/** Ambient life between and during moments. */
export interface Ambient {
  init?(k: MomentKit): void;
  step(k: MomentKit, dt: number): void;
}

export interface MomentsOptions {
  /** Moment id -> its run. */
  handlers: Record<string, MomentHandler>;
  /** Burned areas until destruction.json has them (the file's win, per moment id). */
  fallback?: Destruction[];
  ambient?: Ambient[];
  /** A drone show's place: [lon, lat], height and radius in scene units. */
  drones?: { at: LL; y: number; radius: number };
  /** Root groups the sway shears, by name (default: fabric, towers, transport and every 'landmarks*' layer). */
  swayLayers?: string[];
  /** The breeze between moments (scene units/s, x and z). Default [2.5, 1.5]. */
  breeze?: XZ;
}

// ---- helpers -----------------------------------------------------------

export const smoothstep = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** 0 -> 1 over [a, b], held, 1 -> 0 over [c, d]. */
export const env = (t: number, a: number, b: number, c: number, d: number) => smoothstep(a, b, t) * (1 - smoothstep(c, d, t));
export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** A rough ring of n points around (x, z). */
export const ringAround = (x: number, z: number, rx: number, rz = rx, n = 10): XZ[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * rx, z + Math.sin((i / n) * 6.283) * rz] as XZ);

const fireGlowOf = (fire: Fire) => Math.min(1, fire.lights.reduce((s, l) => s + l.w, 0) / 40);

// ---- the effect kits: building blocks for a city's handlers --------------

/** A spreading fire over its rings (e.g. a great fire; a raid's fires). */
export function fireRun(k: MomentKit, spec: FireSpec, opts: { end: number; extra?: (t: number, dt: number) => void; level?: number }): MomentRun {
  const fire = new Fire(spec, k.budget());
  return {
    end: opts.end,
    step(t, dt) {
      const n = Math.max(k.ctx.night(), k.fx.dim);
      fire.step(t, dt, k.light, k.smoke, n);
      k.fx.fireGlow = fireGlowOf(fire);
      k.setLamps(fire, (opts.level ?? 1) * (0.5 + 0.5 * n));
      opts.extra?.(t, dt);
    },
  };
}

/** Dust and smoke puffs rising over rings between t0 and t1 seconds. */
export function dustPuffs(k: MomentKit, rings: XZ[][], n: number, t0: number, t1: number, tint: [number, number, number], big = 1): void {
  for (const [x, z] of sample(rings, n)) {
    const g = rnd(0.85, 1.1);
    k.smoke.emit({ x, y: 12 * big, z, vx: rnd(-3, 3), vy: rnd(3, 7), vz: rnd(-3, 3), life: rnd(4.5, 7), s0: 30 * big, s1: 110 * big, r: tint[0] * g, g: tint[1] * g, b: tint[2] * g, a: 0.35, drag: 0.4, wind: 0.6, delay: rnd(t0, t1) });
  }
}

export interface QuakeOpts {
  /** A night quake: the day is dimmed. */
  night?: boolean;
  /** Camera shake strength (1: strong). */
  strength: number;
  /** Seconds the shaking lasts. */
  shakeEnd: number;
  /** Fires that break out after it. */
  fire?: FireSpec;
  /** Where the dust rises, and how many puffs. */
  dust: XZ[][];
  dustN: number;
  end: number;
  /** The buildings' sway (shear per unit height). */
  swayK: number;
  extra?: (t: number, dt: number) => void;
}

/** An earthquake: shake, sway, dust - and the fires after. */
export function quakeRun(k: MomentKit, o: QuakeOpts): MomentRun {
  let fire: Fire | null = null;
  dustPuffs(k, o.dust, o.dustN, 0.2, o.shakeEnd * 0.8, [0.3, 0.26, 0.21]);
  return {
    end: o.end,
    step(t, dt) {
      const fx = k.fx;
      if (o.night) fx.dim = env(t, -1, 0, o.end - 1.5, o.end);
      const e = env(t, 0, 0.25, o.shakeEnd * 0.45, o.shakeEnd);
      fx.shake = 0.009 * o.strength * e;
      fx.shakeFreq = 11;
      fx.shearX = o.swayK * e * Math.sin(t * Math.PI * 2 * 1.7);
      fx.shearZ = o.swayK * 0.6 * e * Math.sin(t * Math.PI * 2 * 1.25 + 1);
      if (o.fire) {
        fire ??= new Fire(o.fire, k.budget());
        const n = Math.max(k.ctx.night(), fx.dim);
        fire.step(t, dt, k.light, k.smoke, n);
        fx.fireGlow = fireGlowOf(fire);
        k.setLamps(fire, 0.5 + 0.5 * n);
      }
      o.extra?.(t, dt);
    },
  };
}

/** A distant quake's long, slow, rolling sway - the towers swing most. */
export function swayRun(k: MomentKit, o: { end: number; swayX: number; swayZ: number; periodX: number; periodZ: number; shake: number }): MomentRun {
  return {
    end: o.end,
    step(t) {
      const e = env(t, 0, 3, o.end - 4.5, o.end);
      k.fx.shearX = o.swayX * e * Math.sin(t * ((Math.PI * 2) / o.periodX));
      k.fx.shearZ = o.swayZ * e * Math.sin(t * ((Math.PI * 2) / o.periodZ) + 0.8);
      k.fx.shake = o.shake * e;
      k.fx.shakeFreq = 1.1;
    },
  };
}

/** A spinning column of flame and smoke at (x, z) (a fire whirl), as a run's `extra`. */
export function fireWhirl(k: MomentKit, x: number, z: number, env4: [number, number, number, number]): (t: number, dt: number) => void {
  let acc = 0;
  return (t, dt) => {
    const e = env(t, ...env4);
    if (e <= 0) return;
    acc += dt * e * (k.ctx.lite ? 50 : 130);
    while (acc >= 1) {
      acc--;
      const flame = Math.random() < 0.55;
      const pool = flame ? k.light : k.smoke;
      pool.emit({
        x, y: 2, z,
        vx: rnd(6, 14), vy: rnd(2.5, 4), vz: rnd(18, 32), drag: 0.25,
        life: flame ? rnd(1.6, 2.6) : rnd(3, 5),
        s0: flame ? 14 : 18, s1: flame ? 5 : 60,
        r: flame ? 1.7 : 0.17, g: flame ? 0.6 : 0.15, b: flame ? 0.15 : 0.14, a: flame ? 0.7 : 0.55,
        mode: Mode.Spiral,
      });
    }
  };
}

export interface RaidOpts {
  /** Where the fires centre, scene x/z. */
  target: XZ;
  /** The burned area. */
  fire: FireSpec;
  /** The bomber stream's heading (scene x, z; normalized here). */
  dir: XZ;
  end: number;
}

/**
 * A night air raid, non-graphic: the day darkens, searchlights sweep from
 * around the target, a distant bomber stream crosses high over it, and the
 * fires spread below - glow and smoke, no harm shown.
 */
export function raidRun(k: MomentKit, o: RaidOpts): MomentRun {
  const [tx, tz] = o.target;
  const { beams, bombers } = k;
  const bases: XZ[] = Array.from({ length: beams.beams.length }, (_, i) => {
    const a = (i / beams.beams.length) * 6.283 + 0.3;
    return [tx + Math.cos(a) * rnd(350, 700), tz + Math.sin(a) * rnd(300, 600)];
  });
  const phase = bases.map(() => rnd(0, 6.283));
  beams.group.visible = true;
  const dir = new Vector3(o.dir[0], 0, o.dir[1]).normalize();
  const side = new Vector3(-dir.z, 0, dir.x);
  const count = bombers.count;
  const planes = Array.from({ length: count }, (_, i) => ({ t0: 0.3 + i * (5 / count) + rnd(-0.1, 0.1), lat: rnd(-160, 160), y: rnd(170, 260) }));
  const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), dir);
  bombers.visible = true;
  const fire = new Fire(o.fire, k.budget());
  const dummy = new Object3D();
  return {
    end: o.end,
    step(t, dt) {
      k.fx.dim = env(t, 0, 1.2, o.end - 1.7, o.end);
      const n = Math.max(k.ctx.night(), k.fx.dim);
      fire.step(t, dt, k.light, k.smoke, n);
      k.fx.fireGlow = fireGlowOf(fire);
      k.setLamps(fire, 0.6 + 0.4 * n);
      beams.material.uniforms.uAlpha.value = 0.17 * env(t, 0.3, 1.5, o.end - 2.5, o.end - 0.5);
      beams.beams.forEach((b, i) => {
        const [x, z] = bases[i];
        b.position.set(x, 1, z);
        const az = phase[i] + Math.sin(t * 0.35 + phase[i]) * 1.1;
        const el = 0.9 + 0.3 * Math.sin(t * 0.5 + phase[i] * 2);
        b.lookAt(x + Math.cos(az) * Math.cos(el), 1 + Math.sin(el), z + Math.sin(az) * Math.cos(el));
        b.scale.set(55, 55, 1500);
      });
      planes.forEach((p, i) => {
        const s = (t - p.t0) * 160 - 900;
        if (t < p.t0 || s > 900) dummy.scale.setScalar(0);
        else dummy.scale.setScalar(1);
        dummy.position.set(tx + dir.x * s + side.x * p.lat, p.y, tz + dir.z * s + side.z * p.lat);
        dummy.quaternion.copy(q);
        dummy.updateMatrix();
        bombers.setMatrixAt(i, dummy.matrix);
      });
      bombers.instanceMatrix.needsUpdate = true;
    },
    stop() {
      beams.group.visible = false;
      bombers.visible = false;
    },
  };
}

const FW_COLORS: [number, number, number][] = [[2.2, 0.5, 0.4], [0.5, 1.2, 2.4], [2.2, 1.8, 0.6], [0.6, 2.2, 0.8], [2.2, 2.0, 2.0], [1.8, 0.6, 2.0]];

/** One firework from (x, z), launched `delay` seconds from now: a rising spark, a coloured burst, a drift of smoke. */
export function firework(k: MomentKit, x: number, z: number, delay: number): void {
  const v0 = rnd(48, 58);
  const kk = 0.9;
  const tf = rnd(1.3, 1.6);
  const y = 3 + (v0 * (1 - Math.exp(-kk * tf))) / kk;
  k.light.emit({ x, y: 3, z, vy: v0, drag: kk, life: tf, s0: 4, s1: 3, r: 2, g: 1.6, b: 1, a: 1, mode: Mode.Spark, delay });
  const [r, g, b] = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
  const n = k.ctx.lite ? 50 : 110;
  const sp = rnd(50, 62);
  for (let i = 0; i < n; i++) {
    const u = rnd(-1, 1), a = rnd(0, 6.283), s = Math.sqrt(1 - u * u);
    k.light.emit({ x, y, z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, drag: 1.5, buoy: -6, life: rnd(1.8, 2.5), s0: 6.5, s1: 3.5, r, g, b, a: 1, mode: Mode.Spark, delay: delay + tf });
  }
  k.smoke.emit({ x, y, z, life: 6, s0: 25, s1: 80, r: 0.85, g: 0.85, b: 0.85, a: 0.2, wind: 1, delay: delay + tf });
}

/** n fireworks over [t0, t0 + span] seconds, from launch sites [x, z, weight] (scattered within `spread`). */
export function fireworks(k: MomentKit, sites: [number, number, number][], n: number, t0: number, span: number, spread = 50): void {
  const total = sites.reduce((s, x) => s + x[2], 0);
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total;
    let site = sites[sites.length - 1];
    for (const s of sites) {
      if ((r -= s[2]) < 0) {
        site = s;
        break;
      }
    }
    firework(k, site[0] + rnd(-spread, spread), site[1] + rnd(-spread, spread), t0 + (i / n) * span + rnd(0, 0.3));
  }
}

/** A jet team (up to 5) line abreast on a sweeping arc around (cx, cz), trailing coloured smoke. */
export function jetsRun(k: MomentKit, o: { center: XZ; radius: number; height: number; colours: [number, number, number][]; start: number; rate: number; flyUntil: number; end: number }): MomentRun {
  const { jets } = k;
  const [cx, cz] = o.center;
  const last = o.colours.map(() => new Vector3(Number.NaN, 0, 0));
  const dummy = new Object3D();
  const tmp = new Vector3();
  const mid = (o.colours.length - 1) / 2;
  jets.visible = true;
  return {
    end: o.end,
    step(t) {
      const a = o.start + o.rate * t;
      const fly = t < o.flyUntil;
      for (let i = 0; i < jets.count; i++) {
        const c = o.colours[i];
        if (!c) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          jets.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const r = o.radius + (i - mid) * 22;
        const p = tmp.set(cx + Math.cos(a) * r, o.height + i * 1.5, cz + Math.sin(a) * r);
        dummy.position.copy(p);
        dummy.lookAt(cx + Math.cos(a + 0.05) * r, o.height + i * 1.5, cz + Math.sin(a + 0.05) * r);
        dummy.rotateY(Math.PI); // the jet's nose is -z; lookAt points +z
        dummy.rotateZ(-0.35); // banked into the turn
        dummy.scale.setScalar(fly ? 2 : 0);
        dummy.updateMatrix();
        jets.setMatrixAt(i, dummy.matrix);
        if (!fly) continue;
        const L = last[i];
        if (Number.isNaN(L.x)) L.copy(p);
        const dist = L.distanceTo(p);
        const steps = Math.floor(dist / 2.5);
        for (let s = 1; s <= steps; s++) {
          const q = L.clone().lerp(p, s / steps);
          k.smoke.emit({ x: q.x, y: q.y, z: q.z, vy: -0.3, life: 11 - t * 0.6 + rnd(0, 1), s0: 3, s1: 16, r: c[0], g: c[1], b: c[2], a: 0.85, wind: 0.25 });
        }
        if (steps) L.copy(p);
      }
      jets.instanceMatrix.needsUpdate = true;
    },
    stop() {
      jets.visible = false;
    },
  };
}

/** The drone show (needs `drones` in the layer's options): a dimmed sky, the swarm gathering into its shape and turning. */
export function droneRun(k: MomentKit, o: { end: number }): MomentRun {
  const show = k.show;
  if (show) show.points.visible = true;
  return {
    end: o.end,
    step(t) {
      if (!show) return;
      const u = show.material.uniforms;
      k.fx.dim = env(t, 0, 1, o.end - 1.5, o.end);
      u.uAlpha.value = env(t, 0.3, 1.2, o.end - 2, o.end - 0.2);
      u.uMix.value = smoothstep(1, 5.5, t);
      u.uRot.value = t * 0.35;
      u.uTime.value = t;
      u.uPx.value = (k.ctx.lite ? 3 : 3.6) * k.ctx.renderer.getPixelRatio();
    },
    stop() {
      if (show) show.points.visible = false;
    },
  };
}

// ---- ambient life ------------------------------------------------------

/** Factory chimneys at sites [lon, lat] (three each), smoking over the years [up from, up to, down from, gone]. */
export function chimneySmoke(sites: LL[], years: [number, number, number, number]): Ambient {
  const chimneys: { x: number; z: number; acc: number }[] = [];
  return {
    init(k) {
      for (const ll of sites) {
        const [x, z] = k.xz(ll);
        for (let i = 0; i < 3; i++) chimneys.push({ x: x + rnd(-60, 60), z: z + rnd(-60, 60), acc: Math.random() });
      }
    },
    step(k, dt) {
      const year = k.year();
      const fac = smoothstep(years[0], years[1], year) * (1 - smoothstep(years[2], years[3], year));
      if (fac <= 0 || k.look().d >= 4000) return;
      for (const c of chimneys) {
        c.acc += dt * fac * 2.2;
        while (c.acc >= 1) {
          c.acc--;
          const g = rnd(0.28, 0.4);
          k.smoke.emit({ x: c.x, y: 9, z: c.z, vx: rnd(-0.5, 0.5), vy: rnd(3, 4.5), vz: rnd(-0.5, 0.5), life: rnd(8, 11), s0: 3, s1: 22, r: g, g: g * 0.97, b: g * 0.92, a: 0.22, drag: 0.15, wind: 1.3 });
        }
      }
    },
  };
}

/** Kitchen and bath-house smoke over the roofs of the built-up city (extent.json; else within `radius` of the origin), close up, over the years [up from, up to, down from, gone]. */
export function hearthSmoke(years: [number, number, number, number], radius = 450): Ambient {
  let acc = 0;
  let rings: XZ[][] | null = null;
  let ringsYear = Number.NaN;
  return {
    step(k, dt) {
      const year = k.year();
      const lk = k.look();
      const on = smoothstep(years[0], years[1], year) * (1 - smoothstep(years[2], years[3], year));
      if (on <= 0 || lk.d >= 1600) return;
      if (Math.abs(year - ringsYear) > 10) {
        rings = k.extentAt(year);
        ringsYear = year;
      }
      acc += dt * on * (k.ctx.lite ? 4 : 9);
      while (acc >= 1) {
        acc--;
        const r = Math.min(700, lk.d * 0.6);
        const x = lk.x + rnd(-r, r), z = lk.z + rnd(-r, r);
        if (rings ? !rings.some((ring) => inRing(x, z, ring)) : Math.hypot(x, z) > radius) continue;
        const g = rnd(0.5, 0.65);
        k.smoke.emit({ x, y: 2, z, vy: rnd(1.2, 2), life: rnd(5, 8), s0: 2, s1: 16, r: g, g, b: g, a: 0.2, drag: 0.1, wind: 0.6 });
      }
    },
  };
}

// ---- the layer ----------------------------------------------------------

const DEFAULT_SWAY = ['fabric', 'towers', 'transport'];

export function momentsLayer(opts: MomentsOptions): CityLayer {
  let ctx: CityContext;
  let kit: MomentKit;
  let light: Pool;
  let smoke: Pool;
  let lamps: PointLight[] = [];
  const fallback = opts.fallback ?? [];
  let destruction: Destruction[] = fallback;
  let extent: { year: number; rings: LL[][] }[] | null = null;
  const ambient = opts.ambient ?? [];
  const breeze = new Vector3(opts.breeze?.[0] ?? 2.5, 0, opts.breeze?.[1] ?? 1.5);

  let clock = 0;
  let run: MomentRun | null = null;
  let runT0 = 0;
  let runYear = 0;
  let year = 2024;
  const fx: Effects = { shake: 0, shakeFreq: 9, shearX: 0, shearZ: 0, dim: 0, fireGlow: 0 };
  const wind = new Vector3();
  const offset = new Vector3();
  let applied = false;
  const sway: Group[] = [];
  const shear = new Matrix4();
  const tmpV = new Vector3();
  const drawSize = new Vector2();
  const savedBg = new Color();
  const savedFog = new Color();
  const NIGHT_BG = new Color(0x070b16);
  let saved = { sun: 0, sky: 0, bg: false, fog: false };

  const swayed = (name: string) => (opts.swayLayers ? opts.swayLayers.includes(name) : DEFAULT_SWAY.includes(name) || name.startsWith('landmarks'));

  /** Where the camera looks on the ground, and how far it is. */
  function look(): { x: number; z: number; d: number } {
    const cam = ctx.camera;
    cam.getWorldDirection(tmpV);
    const p = cam.position;
    const k = tmpV.y < -0.05 ? -p.y / tmpV.y : 3000;
    return { x: p.x + tmpV.x * k, z: p.z + tmpV.z * k, d: Math.hypot(tmpV.x * k, p.y, tmpV.z * k) };
  }

  function setLamps(fire: Fire | null, level: number) {
    lamps.forEach((l, i) => {
      const L = fire?.lights[i];
      if (!L || L.w <= 0) {
        l.intensity = 0;
        return;
      }
      l.position.set(L.x, 60, L.z);
      const flick = 0.85 + 0.15 * Math.sin(clock * 17 + i * 3) * Math.sin(clock * 5.3 + i);
      l.intensity = Math.min(1, L.w / 25) * level * flick * 2.4e5 * (ctx.lite ? 2 : 1);
    });
  }

  function resetEffects() {
    fx.shake = 0;
    fx.shearX = fx.shearZ = 0;
    fx.dim = 0;
    fx.fireGlow = 0;
    for (const l of lamps) l.intensity = 0;
    for (const g of sway) g.matrixAutoUpdate = true;
    for (const g of sway) g.updateMatrix();
  }

  function stop() {
    run?.stop?.();
    run = null;
    resetEffects();
  }

  // ---- render hooks: the shake and the dark, only while drawing ---------

  function hook(scene: Scene) {
    const before = scene.onBeforeRender.bind(scene);
    const after = scene.onAfterRender.bind(scene);
    scene.onBeforeRender = (r, s, c, g, m, gr) => {
      before(r, s, c, g, m, gr);
      if (applied) return;
      applied = true;
      offset.set(0, 0, 0);
      if (fx.shake > 0) {
        const lk = look();
        const d = ctx.camera.position.distanceTo(tmpV.set(lk.x, 0, lk.z));
        const k = clock * fx.shakeFreq;
        offset.set(Math.sin(k * 1.3) + 0.5 * Math.sin(k * 2.9 + 1), 0.6 * Math.sin(k * 1.7 + 2) + 0.3 * Math.sin(k * 3.7), Math.sin(k * 1.1 + 4) + 0.5 * Math.sin(k * 2.3 + 3)).multiplyScalar(fx.shake * d);
        ctx.camera.position.add(offset);
        ctx.camera.updateMatrixWorld();
      }
      const n = ctx.night();
      const dk = fx.dim * (1 - n);
      saved = { sun: ctx.sun.intensity, sky: ctx.sky.intensity, bg: false, fog: false };
      if (dk > 0) {
        ctx.sun.intensity *= 1 - 0.93 * dk;
        ctx.sky.intensity *= 1 - 0.85 * dk;
        if (s.background instanceof Color) {
          savedBg.copy(s.background);
          s.background.lerp(NIGHT_BG, dk);
          saved.bg = true;
        }
        if (s.fog) {
          savedFog.copy(s.fog.color);
          s.fog.color.lerp(NIGHT_BG, dk);
          saved.fog = true;
        }
      }
    };
    scene.onAfterRender = (r, s, c, g, m, gr) => {
      after(r, s, c, g, m, gr);
      if (!applied) return;
      applied = false;
      if (offset.lengthSq() > 0) {
        ctx.camera.position.sub(offset);
        ctx.camera.updateMatrixWorld();
        offset.set(0, 0, 0);
      }
      ctx.sun.intensity = saved.sun;
      ctx.sky.intensity = saved.sky;
      if (saved.bg && s.background instanceof Color) s.background.copy(savedBg);
      if (saved.fog && s.fog) s.fog.color.copy(savedFog);
    };
  }

  return {
    id: 'moments',
    async init(c) {
      ctx = c;
      light = new Pool(c.lite ? 4500 : 12000, false);
      smoke = new Pool(c.lite ? 3000 : 8000, true);
      c.root.add(smoke.points, light.points);
      lamps = Array.from({ length: c.lite ? 1 : 3 }, () => {
        const l = new PointLight(0xff7a2e, 0, 900, 2);
        l.castShadow = false;
        c.root.add(l);
        return l;
      });
      const beams = searchlights(c.lite ? 6 : 10);
      c.root.add(beams.group);
      const bombers = aircraft(bomberGeometry(), c.lite ? 18 : 36, 0x8a8d92, 0x111214);
      const jets = aircraft(jetGeometry(), 5, 0xc9ccd2, 0x202226);
      c.root.add(bombers, jets);
      let show: MomentKit['show'] = null;
      if (opts.drones) {
        const [dx, dz] = c.toXZ(opts.drones.at[0], opts.drones.at[1]);
        show = drones(c.lite ? 600 : 1400, new Vector3(dx, opts.drones.y, dz), opts.drones.radius);
        c.root.add(show.points);
      }
      const xz = (ll: LL): XZ => c.toXZ(ll[0], ll[1]);
      kit = {
        ctx: c,
        light,
        smoke,
        beams,
        bombers,
        jets,
        show,
        wind,
        fx,
        year: () => year,
        clock: () => clock,
        xz,
        at: (lon, lat, t) => {
          const [x, z] = c.toXZ(lon, lat);
          return { x, z, t };
        },
        ringsFor(id, before = Infinity) {
          const all = destruction.filter((d) => d.id === id);
          const some = all.filter((d) => d.year < before);
          return (some.length ? some : all).flatMap((d) => d.rings.map((r) => r.map(xz)));
        },
        extentAt(y) {
          if (!extent?.length) return null;
          let best = extent[0];
          for (const e of extent) if (e.year <= y) best = e;
          return best.rings.map((r) => r.map(xz));
        },
        budget: () => (c.lite ? 90 : 240),
        look,
        setLamps,
      };
      for (const a of ambient) a.init?.(kit);
      hook(c.scene);
      const [d, e] = await Promise.all([c.data<Destruction[]>('destruction.json'), c.data<{ year: number; rings: LL[][] }[]>('extent.json')]);
      if (Array.isArray(d) && d.length) {
        // Use the file's rings; keep the fallback for any moment it lacks.
        destruction = [...d, ...fallback.filter((f) => !d.some((x) => x.id === f.id))];
      }
      if (Array.isArray(e)) extent = e;
    },
    setYear(y) {
      year = y;
      // Leaving for another time ends it (the first seconds may still be the journey to its year).
      if (run && clock - runT0 < 3) runYear = y;
      else if (run && Math.abs(y - runYear) > 3) stop();
    },
    update(t, dt) {
      clock = t;
      ctx.renderer.getDrawingBufferSize(drawSize);
      const scale = drawSize.y / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360));
      light.update(t, scale);
      smoke.update(t, scale);
      // Run the moment.
      fx.shake = 0;
      if (run) {
        const mt = t - runT0;
        if (mt > run.end) stop();
        else run.step(mt, dt);
      }
      // The wind relaxes to a breeze between moments.
      if (!run) wind.lerp(breeze, 1 - Math.exp(-dt / 3));
      smoke.material.uniforms.uWind.value.copy(wind);
      light.material.uniforms.uWind.value.copy(wind);
      const n = Math.max(ctx.night(), fx.dim);
      smoke.material.uniforms.uLight.value = 1 - 0.85 * n;
      (smoke.material.uniforms.uTint.value as Color).setRGB(0.55, 0.2, 0.05).multiplyScalar(fx.fireGlow * (0.08 + 0.3 * n));
      // The sway: shear the building layers' roots (x += k*y).
      if (fx.shearX || fx.shearZ) {
        if (!sway.length) for (const g of ctx.scene.children) if (swayed(g.name)) sway.push(g as Group);
        shear.set(1, fx.shearX, 0, 0, 0, 1, 0, 0, 0, fx.shearZ, 1, 0, 0, 0, 0, 1);
        for (const g of sway) {
          g.matrixAutoUpdate = false;
          g.updateMatrix();
          g.matrix.premultiply(shear);
          g.matrixWorldNeedsUpdate = true;
        }
      } else if (sway.some((g) => !g.matrixAutoUpdate)) {
        for (const g of sway) g.matrixAutoUpdate = true;
      }
      for (const a of ambient) a.step(kit, dt);
    },
    moment(id) {
      const make = opts.handlers[id];
      if (!make || !ctx || !kit) return false;
      stop();
      run = make(kit);
      runT0 = clock;
      runYear = year;
      return run.end;
    },
    endMoment() {
      stop();
    },
    dispose() {
      stop();
      light?.dispose();
      smoke?.dispose();
    },
  };
}

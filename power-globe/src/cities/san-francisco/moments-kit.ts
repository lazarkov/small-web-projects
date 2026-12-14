import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  ShaderMaterial,
  type IUniform,
  type Material,
  type Object3D,
  type Scene,
} from 'three';

import type { CityContext } from '../../city/types';
import { groundAt } from '../../city/ground';
import { env, rnd, type Ambient, type MomentKit, type MomentRun } from '../../city/layers/moments';
import type { Emit, Pool } from '../../city/layers/moments-particles';
import { Fire, type FireSpec, type XZ } from '../../city/layers/moments-fire';
import { SHARED } from '../../city/layers/modern-kit';
import { U as RAIL_U } from '../../city/layers/transport-mat';

/**
 * San Francisco's own effect kits for its moments, on top of the engine's
 * (src/city/layers/moments*.ts):
 *
 * - grounded(k): the same kit, but every particle is born on the hills. The
 *   engine's fires, dust and smoke start at y = 0-12, which on a flat city
 *   is the street; here Nob Hill is 10 units up, Twin Peaks 28. The proxy
 *   pools add groundAt(x, z) to each particle's height, so the engine's
 *   fireRun / quakeRun / dustPuffs / fireworks all stand on the terrain.
 * - groundedAmbient(): the same for ambient life (chimneys, hearths).
 * - together(), nightFor(): several runs as one; a night moment shown by day.
 * - Beams: coloured searchlights (the 1915 Scintillator).
 * - Blackout: the city's electric light going out (Loma Prieta, 1989),
 *   applied around the render only, so the layers never see it.
 */

// ---- terrain-aware particles ------------------------------------------------

class GroundPool {
  constructor(private readonly p: Pool) {}
  emit(e: Emit): void {
    e.y += groundAt(e.x, e.z);
    this.p.emit(e);
  }
}

const groundedKits = new WeakMap<MomentKit, MomentKit>();

/** The kit with terrain-aware particle pools (same fx, wind, beams, clock...). */
export function grounded(k: MomentKit): MomentKit {
  let g = groundedKits.get(k);
  if (!g) {
    g = { ...k, light: new GroundPool(k.light) as unknown as Pool, smoke: new GroundPool(k.smoke) as unknown as Pool };
    groundedKits.set(k, g);
  }
  return g;
}

/** An ambient whose particles stand on the hills. */
export function groundedAmbient(a: Ambient): Ambient {
  return {
    init: (k) => a.init?.(grounded(k)),
    step: (k, dt) => a.step(grounded(k), dt),
  };
}

/** Ground height (scene units) at scene x/z. */
export const ground = (x: number, z: number) => groundAt(x, z);

/** A compass bearing (degrees) as a scene x/z unit vector (x east, z south). */
export const bearing = (deg: number): XZ => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];

// ---- runs ---------------------------------------------------------------------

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

/** A night moment shown by day: dims in over [a, b], out over [end - 1.7, end]. */
export function nightFor(k: MomentKit, t: number, end: number, depth = 1, a = -0.5, b = 1.2): void {
  k.fx.dim = Math.max(k.fx.dim, depth * env(t, a, b, end - 1.7, end));
}

/** Little flickering lights scattered over points (candles, lanterns, flashlights), `rate` a second. */
export function glimmers(k: MomentKit, pts: XZ[], dt: number, acc: { v: number }, rate: number, colour: [number, number, number], size = 2.2): void {
  if (!pts.length) return;
  acc.v += dt * rate;
  while (acc.v >= 1) {
    acc.v--;
    const [x, z] = pts[Math.floor(Math.random() * pts.length)];
    k.light.emit({ x: x + rnd(-6, 6), y: 1.2, z: z + rnd(-6, 6), life: rnd(1.6, 2.6), s0: size, s1: size * 0.8, r: colour[0], g: colour[1], b: colour[2], a: 0.9, mode: 1 });
  }
}

// ---- coloured searchlights ------------------------------------------------------

const BEAM_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying float vAlong;
varying vec3 vN;
varying vec3 vV;
void main() {
  vAlong = uv.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const BEAM_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uAlpha;
uniform vec3 uColor;
varying float vAlong;
varying vec3 vN;
varying vec3 vV;
void main() {
  #include <logdepthbuf_fragment>
  // Guarded: a NaN here (a zero normal, vAlong a hair over 1) spreads through the bloom into a black block.
  float edge = pow(clamp(abs(dot(normalize(vN + 1e-6), normalize(vV + 1e-6))), 0.0, 1.0), 1.6);
  float a = clamp(uAlpha * edge * pow(max(1.0 - vAlong, 0.0), 1.3) * smoothstep(0.0, 0.02, vAlong), 0.0, 1.0);
  gl_FragColor = vec4(uColor * a, a);
  #include <colorspace_fragment>
}`;

/** Searchlight beams, one colour each (a few materials, one shared cone). Aim with aim(); fade with set(). */
export class Beams {
  readonly group = new Group();
  readonly beams: Mesh[] = [];
  private readonly mats: ShaderMaterial[] = [];
  private readonly geo: CylinderGeometry;

  constructor(colours: [number, number, number][], n: number) {
    this.geo = new CylinderGeometry(1, 0.012, 1, 16, 1, true);
    this.geo.translate(0, 0.5, 0);
    this.geo.rotateX(Math.PI / 2);
    for (const c of colours)
      this.mats.push(
        new ShaderMaterial({
          uniforms: { uAlpha: { value: 0 }, uColor: { value: new Color(...c) } },
          vertexShader: BEAM_VERT,
          fragmentShader: BEAM_FRAG,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
        }),
      );
    for (let i = 0; i < n; i++) {
      const m = new Mesh(this.geo, this.mats[i % this.mats.length]);
      m.frustumCulled = false;
      m.renderOrder = 7;
      this.group.add(m);
      this.beams.push(m);
    }
    this.group.visible = false;
  }

  /** Beam i from (x, y, z) toward azimuth `az` (radians, scene x/z) and elevation `el`, `len` long and `w` wide at the far end. */
  aim(i: number, x: number, y: number, z: number, az: number, el: number, len: number, w: number): void {
    const b = this.beams[i];
    b.position.set(x, y, z);
    b.lookAt(x + Math.cos(az) * Math.cos(el), y + Math.sin(el), z + Math.sin(az) * Math.cos(el));
    b.scale.set(w, w, len);
  }

  set(alpha: number): void {
    this.group.visible = alpha > 0.001;
    for (const m of this.mats) m.uniforms.uAlpha.value = alpha;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.geo.dispose();
    for (const m of this.mats) m.dispose();
  }
}

// ---- the city's lights going out ------------------------------------------------

type Uniforms = Record<string, IUniform | undefined>;
const LIT = (name: string) => name === 'fabric' || name === 'towers' || name === 'transport' || name.startsWith('landmarks');

/**
 * The electric light going out: the layers' night uniforms (windows, street
 * lights, floodlights) and the sky's light pollution are scaled by 1 - out
 * around the render, and put back afterwards.
 */
export class Blackout {
  /** 0..1: how much of the city's light is out. */
  out = 0;
  private ctx: CityContext | null = null;
  private readonly nights = new Set<IUniform<number>>();
  private readonly glows = new Set<Color>();
  private readonly sky = new Set<IUniform<number>>();
  private readonly savedN: [IUniform<number>, number][] = [];
  private readonly savedC: [Color, number, number, number][] = [];
  private scanAt = -1;
  private applied = false;

  init(ctx: CityContext): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.hook(ctx.scene);
  }

  /** Each frame while used: rescan now and then (the city streams in). */
  step(clock: number): void {
    if (!this.ctx || this.out <= 0.001 || clock < this.scanAt) return;
    this.scanAt = clock + 2;
    const props = this.ctx.renderer.properties;
    this.nights.clear();
    this.glows.clear();
    this.sky.clear();
    this.nights.add(SHARED.uNight as IUniform<number>);
    this.nights.add(RAIL_U.uNight as IUniform<number>);
    const uniformsOf = (m: Material): Uniforms | undefined => ((m as ShaderMaterial).uniforms as Uniforms | undefined) ?? (props.get(m) as { uniforms?: Uniforms }).uniforms;
    for (const g of this.ctx.scene.children) {
      const sky = g.name === 'atmosphere';
      if (!sky && !LIT(g.name)) continue;
      const lm = g.name.startsWith('landmarks');
      g.traverse((o: Object3D) => {
        const mat = (o as Mesh).material as Material | Material[] | undefined;
        if (!mat) return;
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          const u = uniformsOf(m);
          if (sky) {
            if (u?.uLightPol && typeof u.uLightPol.value === 'number') this.sky.add(u.uLightPol as IUniform<number>);
            if (u?.uGlow?.value instanceof Color) this.glows.add(u.uGlow.value);
            continue;
          }
          if (u?.uNight && typeof u.uNight.value === 'number') this.nights.add(u.uNight as IUniform<number>);
          if (lm) {
            const e = (m as Material & { emissive?: Color }).emissive;
            if (e instanceof Color) this.glows.add(e);
          }
        }
      });
    }
  }

  private hook(scene: Scene): void {
    const before = scene.onBeforeRender.bind(scene);
    const after = scene.onAfterRender.bind(scene);
    scene.onBeforeRender = (r, s, c, g, m, gr) => {
      before(r, s, c, g, m, gr);
      if (this.applied) return;
      this.applied = true;
      if (this.out <= 0.001) return;
      const keep = 1 - this.out;
      for (const u of [...this.nights, ...this.sky]) {
        this.savedN.push([u, u.value]);
        u.value *= keep;
      }
      for (const col of this.glows) {
        this.savedC.push([col, col.r, col.g, col.b]);
        col.multiplyScalar(keep);
      }
    };
    scene.onAfterRender = (r, s, c, g, m, gr) => {
      after(r, s, c, g, m, gr);
      if (!this.applied) return;
      this.applied = false;
      for (const [u, v] of this.savedN) u.value = v;
      for (const [col, rr, gg, bb] of this.savedC) col.setRGB(rr, gg, bb);
      this.savedN.length = this.savedC.length = 0;
    };
  }
}

// ---- a fire sized to its ground ------------------------------------------------

/**
 * The engine's spreading fire (fireRun), with its particle rate set by the
 * burned area: the engine spends the same particles on any fire, so a few
 * blocks (1851, the Marina in 1989) would burn as one white-hot blob. `rate`
 * is the particle budget the fire spends (the engine's is k.budget(), ~240,
 * right for Tokyo's square miles); `level` the fire lights' strength; `glow`
 * the most it may tint the whole sky and city (1: as the engine's fires do).
 */
export function smallFire(k: MomentKit, spec: FireSpec, o: { end: number; rate: number; level?: number; glow?: number }): MomentRun {
  const fire = new Fire(spec, o.rate * (k.ctx.lite ? 0.375 : 1));
  return {
    end: o.end,
    step(t, dt) {
      const n = Math.max(k.ctx.night(), k.fx.dim);
      fire.step(t, dt, k.light, k.smoke, n);
      k.fx.fireGlow = Math.max(k.fx.fireGlow, Math.min(o.glow ?? 1, fire.lights.reduce((s, l) => s + l.w, 0) / 40));
      k.setLamps(fire, (o.level ?? 0.4) * (0.5 + 0.5 * n));
    },
  };
}

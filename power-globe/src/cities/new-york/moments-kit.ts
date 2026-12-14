import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LineSegments,
  Mesh,
  PointLight,
  Points,
  ShaderMaterial,
  Vector3,
  type IUniform,
  type Material,
  type Object3D,
  type Scene,
} from 'three';

import type { CityContext } from '../../city/types';
import type { MomentKit, MomentRun } from '../../city/layers/moments';
import { SHARED } from '../../city/layers/modern-kit';
import { U as RAIL_U } from '../../city/layers/transport-mat';

/**
 * New York's own effect kits for its moments, on top of the engine's
 * (src/city/layers/moments*.ts):
 *
 * - CityLights: the city's electric light going out (the 1977 blackout,
 *   Sandy's dark Lower Manhattan) or switched on for a night moment shown by
 *   day. The engine has no "lights" control, so it scales the layers' night
 *   uniforms (fabric, towers, landmarks, transport) and the sky's light
 *   pollution around the render, and puts them back afterwards - the layers
 *   never see it.
 * - Columns: soft vertical columns of light (the Tribute in Light).
 * - Rain: streaks of rain falling round the camera.
 * - together(): several runs as one.
 */

type Kind = 'fabric' | 'towers' | 'landmarks' | 'transport' | 'sky';
const KINDS: Kind[] = ['fabric', 'towers', 'landmarks', 'transport', 'sky'];

const kindOf = (name: string): Kind | null =>
  name === 'fabric' ? 'fabric' : name === 'towers' ? 'towers' : name === 'transport' ? 'transport' : name === 'atmosphere' ? 'sky' : name.startsWith('landmarks') ? 'landmarks' : null;

type Uniforms = Record<string, IUniform | undefined>;

export class CityLights {
  /** 0..1 per kind of light: how much of it is out. */
  readonly out: Record<Kind, number> = { fabric: 0, towers: 0, landmarks: 0, transport: 0, sky: 0 };
  /** 0..1: light the windows as at night (a night moment shown by day). */
  boost = 0;

  private ctx: CityContext | null = null;
  private readonly nights: Record<Kind, Set<IUniform<number>>> = { fabric: new Set(), towers: new Set(), landmarks: new Set(), transport: new Set(), sky: new Set() };
  /** Emissive colours of the landmarks (floodlights, lit glass). */
  private readonly glows = new Set<Color>();
  /** The sky's and clouds' city-glow colours. */
  private readonly skyGlows = new Set<Color>();
  private readonly lamps = new Set<PointLight>();
  private readonly fades = new Set<Material>();
  private scanAt = -1;
  private applied = false;
  private readonly savedN: [IUniform<number>, number][] = [];
  private readonly savedC: [Color, number, number, number][] = [];
  private readonly savedL: [PointLight, number][] = [];
  private readonly savedM: [Material, number][] = [];

  init(ctx: CityContext): void {
    this.ctx = ctx;
    this.hook(ctx.scene);
  }

  reset(): void {
    for (const k of KINDS) this.out[k] = 0;
    this.boost = 0;
  }

  /** Everything out by `level` (0..1). */
  setAll(level: number): void {
    for (const k of KINDS) this.out[k] = level;
  }

  private active(): boolean {
    return this.boost > 0.001 || KINDS.some((k) => this.out[k] > 0.001);
  }

  /** Each frame (the moments' clock): find the materials again now and then while the lights are touched (the city streams in). */
  step(clock: number): void {
    if (!this.ctx || !this.active() || clock < this.scanAt) return;
    this.scanAt = clock + 2;
    this.scan();
  }

  private scan(): void {
    const ctx = this.ctx!;
    const props = ctx.renderer.properties;
    for (const k of KINDS) this.nights[k].clear();
    this.glows.clear();
    this.skyGlows.clear();
    this.lamps.clear();
    this.fades.clear();
    this.nights.landmarks.add(SHARED.uNight);
    this.nights.transport.add(RAIL_U.uNight);
    // A ShaderMaterial's own uniforms, or (onBeforeCompile) the compiled program's - the same uniform objects the layer writes.
    const uniformsOf = (m: Material): Uniforms | undefined => {
      const own = (m as ShaderMaterial).uniforms as Uniforms | undefined;
      if (own) return own;
      return (props.get(m) as { uniforms?: Uniforms }).uniforms;
    };
    for (const g of ctx.scene.children) {
      const kind = kindOf(g.name);
      if (!kind) continue;
      g.traverse((o: Object3D) => {
        if (kind === 'landmarks' && o instanceof PointLight) this.lamps.add(o);
        const mat = (o as Mesh).material as Material | Material[] | undefined;
        if (!mat) return;
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          const u = uniformsOf(m);
          if (kind === 'sky') {
            if (u?.uLightPol && typeof u.uLightPol.value === 'number') this.nights.sky.add(u.uLightPol as IUniform<number>);
            if (u?.uGlow?.value instanceof Color) this.skyGlows.add(u.uGlow.value);
            continue;
          }
          if (u?.uNight && typeof u.uNight.value === 'number') this.nights[kind].add(u.uNight as IUniform<number>);
          if (kind === 'landmarks') {
            const e = (m as Material & { emissive?: Color }).emissive;
            if (e instanceof Color) this.glows.add(e);
            if (o instanceof Points || (m.transparent && m.blending === AdditiveBlending)) this.fades.add(m);
          }
        }
      });
    }
  }

  private apply(): void {
    const lift = Math.max(this.ctx!.night(), this.boost);
    for (const k of KINDS) {
      const keep = 1 - this.out[k];
      for (const u of this.nights[k]) {
        this.savedN.push([u, u.value]);
        u.value = k === 'sky' ? u.value * keep : Math.max(u.value, lift) * keep;
      }
    }
    const keepS = 1 - this.out.sky;
    if (keepS < 0.999)
      for (const c of this.skyGlows) {
        this.savedC.push([c, c.r, c.g, c.b]);
        c.multiplyScalar(keepS);
      }
    const keepL = 1 - this.out.landmarks;
    if (keepL < 0.999) {
      for (const c of this.glows) {
        this.savedC.push([c, c.r, c.g, c.b]);
        c.multiplyScalar(keepL);
      }
      for (const l of this.lamps) {
        this.savedL.push([l, l.intensity]);
        l.intensity *= keepL;
      }
      for (const m of this.fades) {
        this.savedM.push([m, m.opacity]);
        m.opacity *= keepL;
      }
    }
  }

  private restore(): void {
    for (const [u, v] of this.savedN) u.value = v;
    for (const [c, r, g, b] of this.savedC) c.setRGB(r, g, b);
    for (const [l, v] of this.savedL) l.intensity = v;
    for (const [m, v] of this.savedM) m.opacity = v;
    this.savedN.length = this.savedC.length = this.savedL.length = this.savedM.length = 0;
  }

  /** Applied around the render only (once per frame, like the engine's moments hook), so the layers never see it. */
  private hook(scene: Scene): void {
    const before = scene.onBeforeRender.bind(scene);
    const after = scene.onAfterRender.bind(scene);
    scene.onBeforeRender = (r, s, c, g, m, gr) => {
      before(r, s, c, g, m, gr);
      if (this.applied) return;
      this.applied = true;
      if (this.active()) this.apply();
    };
    scene.onAfterRender = (r, s, c, g, m, gr) => {
      after(r, s, c, g, m, gr);
      if (!this.applied) return;
      this.applied = false;
      this.restore();
    };
  }
}

// ---- columns of light ------------------------------------------------------

const COLUMN_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  vY = position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const COLUMN_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uAlpha;
uniform float uFall;
uniform float uTime;
uniform vec3 uColor;
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  #include <logdepthbuf_fragment>
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
  float haze = 0.82 + 0.18 * sin(vY * 0.013 - uTime * 0.7) * sin(vY * 0.0041 + uTime * 0.31);
  float a = uAlpha * edge * exp(-vY / uFall) * haze * smoothstep(0.0, 4.0, vY);
  gl_FragColor = vec4(uColor * a, a);
  #include <colorspace_fragment>
}`;

/** Soft vertical columns of light from the ground (each a core and a wide haze), additive, fading with height. */
export class Columns {
  readonly group = new Group();
  private readonly core: ShaderMaterial;
  private readonly halo: ShaderMaterial;

  constructor(radius: number, height: number, color: [number, number, number]) {
    const mk = (fall: number) =>
      new ShaderMaterial({
        vertexShader: COLUMN_VERT,
        fragmentShader: COLUMN_FRAG,
        uniforms: { uAlpha: { value: 0 }, uFall: { value: fall }, uTime: { value: 0 }, uColor: { value: new Color(...color) } },
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: AdditiveBlending,
      });
    this.core = mk(height * 0.45);
    this.halo = mk(height * 0.25);
    const g1 = new CylinderGeometry(radius, radius * 1.25, height, 16, 1, true).translate(0, height / 2, 0);
    const g2 = new CylinderGeometry(radius * 4, radius * 6, height * 0.7, 16, 1, true).translate(0, height * 0.35, 0);
    this.geos = [g1, g2];
    this.group.visible = false;
  }

  private readonly geos: BufferGeometry[];

  /** Columns at scene [x, z] (y: the ground). */
  place(at: [number, number, number][]): void {
    this.group.clear();
    for (const [x, y, z] of at) {
      const a = new Mesh(this.geos[0], this.core);
      const b = new Mesh(this.geos[1], this.halo);
      for (const m of [a, b]) {
        m.position.set(x, y, z);
        m.frustumCulled = false;
        m.renderOrder = 7;
        this.group.add(m);
      }
    }
  }

  set(alpha: number, t: number): void {
    this.group.visible = alpha > 0.001;
    this.core.uniforms.uAlpha.value = alpha;
    this.halo.uniforms.uAlpha.value = alpha * 0.3;
    this.core.uniforms.uTime.value = this.halo.uniforms.uTime.value = t;
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    this.core.dispose();
    this.halo.dispose();
  }
}

// ---- rain ------------------------------------------------------------------

const RAIN_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uOrigin;
uniform float uBox;
uniform float uTime;
uniform vec3 uVel;
uniform float uLen;
attribute float aEnd;
varying float vA;
void main() {
  vec3 p = position * uBox + uVel * uTime;
  p = mod(p - uOrigin, uBox) + uOrigin - 0.5 * uBox;
  p -= uVel * (aEnd * uLen);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = length(p - cameraPosition);
  vA = smoothstep(3.0, 12.0, d) * (1.0 - smoothstep(0.2 * uBox, 0.5 * uBox, d)) * (1.0 - 0.7 * aEnd);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const RAIN_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uAlpha;
uniform vec3 uColor;
varying float vA;
void main() {
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(uColor, uAlpha * vA);
  #include <colorspace_fragment>
}`;

/** Rain: streaks falling in a box round the camera (wrapped, so it never runs out). */
export class Rain {
  readonly mesh: LineSegments;
  private readonly mat: ShaderMaterial;

  constructor(n: number) {
    const pos = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random();
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2 + 1] = 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new BufferAttribute(end, 1));
    this.mat = new ShaderMaterial({
      vertexShader: RAIN_VERT,
      fragmentShader: RAIN_FRAG,
      uniforms: {
        uOrigin: { value: new Vector3() },
        uBox: { value: 200 },
        uTime: { value: 0 },
        uVel: { value: new Vector3(0, -40, 0) },
        uLen: { value: 0.022 },
        uAlpha: { value: 0 },
        uColor: { value: new Color(0.72, 0.76, 0.8) },
      },
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new LineSegments(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  /** Each frame: around the camera, falling at vel (scene units/s), box size by the camera's height. */
  step(k: MomentKit, t: number, alpha: number, vel: Vector3): void {
    const u = this.mat.uniforms;
    this.mesh.visible = alpha > 0.002;
    if (!this.mesh.visible) return;
    const cam = k.ctx.camera.position;
    const box = Math.max(40, Math.min(260, cam.y * 0.5));
    if (Math.abs(box - u.uBox.value) > box * 0.4) u.uBox.value = box;
    (u.uOrigin.value as Vector3).copy(cam);
    (u.uVel.value as Vector3).copy(vel);
    u.uTime.value = t;
    u.uAlpha.value = alpha * 0.45 * (1 - 0.4 * k.ctx.night());
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

// ---- runs ------------------------------------------------------------------

/** Several runs as one (the longest end). */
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

import {
  AdditiveBlending, Color, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, OrthographicCamera,
  PlaneGeometry, Scene, ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type WebGLRenderer,
} from 'three';

import { type Car, type Char } from '../game/types';
import { cityUniforms } from './materials';

/**
 * Light on the streets at night, the 2D-game way: every street lamp, kanban, lit shopfront and car
 * headlight is a soft additive splat drawn into a small top-down texture that follows the camera.
 * The ground and the bottoms of walls read it (materials.ts, lightAt), so the city glows without a
 * single real light. Technique after Threejs-Punk (MIT, Anderson Mancini and Sunag), which also lights
 * its alley with emissive values and no point lights.
 *
 * A second texture holds the reflections: each light as a narrow streak on the ground where a puddle
 * would mirror it for our camera. The camera looks north from high in the south, so a light h metres up
 * shows in the water about 0.3 h south of its foot, smeared along the view by the ripples.
 */

/** Static emitters gathered while the city is built: x, z, sx, sz, r, g, b, shape. */
const POOLS: number[] = [];
const GLINTS: number[] = [];

/** A round pool of light on the ground. */
export function addLight(x: number, z: number, radius: number, col: Color, gain = 1): void {
  POOLS.push(x, z, radius, radius, col.r * gain, col.g * gain, col.b * gain, 0);
}

/** The reflection of a light h metres up, w wide, in wet ground. */
export function addGlint(x: number, z: number, h: number, w: number, col: Color, gain = 1): void {
  const len = 0.6 + h * 0.32;
  GLINTS.push(x, z + h * 0.3, w / 2, len, col.r * gain, col.g * gain, col.b * gain, 2);
}

/** Short-lived lights from gunfire and explosions (Fx pushes them; lighting fades them out). */
export interface Flash { x: number; z: number; t: number; life: number; r: number; g: number; b: number; rad: number }

/** World metres the textures cover, and their resolution (about 0.47 m a texel). */
const SPAN = 240;
const RES = 512;
const MAX_DYN = 320;

const VERT = /* glsl */ `
  attribute vec4 aLight;   // r, g, b, shape (0 round pool, 1 headlight cone, 2 reflection streak)
  varying vec2 vUv;
  varying vec4 vLight;
  void main() {
    vUv = uv;
    vLight = aLight;
    gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vLight;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float a;
    if (vLight.a < 0.5) {
      a = pow(max(0.0, 1.0 - length(p)), 2.2);
    } else if (vLight.a < 1.5) {
      // Cone: the lamp sits at p.x = -1 and throws forward along +x, widening.
      float t = p.x * 0.5 + 0.5;
      float w = mix(0.18, 1.0, t);
      a = (1.0 - smoothstep(w * 0.55, w, abs(p.y))) * smoothstep(0.0, 0.12, t) * pow(1.0 - t, 1.3);
    } else {
      // A reflection: narrow across, long along the view, brightest a little north of its middle.
      a = exp(-p.x * p.x * 5.0) * pow(max(0.0, 1.0 - abs(p.y + 0.25) / 1.25), 1.6);
    }
    gl_FragColor = vec4(vLight.rgb * a, 1.0);
  }
`;

/** One layer: a static instanced mesh (built once) plus a per-frame one, rendered into a target. */
class Layer {
  readonly target = new WebGLRenderTarget(RES, RES, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  readonly scene = new Scene();
  readonly dyn: InstancedMesh;
  readonly attr: InstancedBufferAttribute;
  k = 0;

  constructor(stat: number[], mat: ShaderMaterial, quad: PlaneGeometry) {
    const n = stat.length / 8;
    if (n) {
      const g = quad.clone();
      const attr = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
      g.setAttribute('aLight', attr);
      const mesh = new InstancedMesh(g, mat, n);
      for (let i = 0; i < n; i++) {
        const o = i * 8;
        _m.makeScale(stat[o + 2], 1, stat[o + 3]).setPosition(stat[o], 0, stat[o + 1]);
        mesh.setMatrixAt(i, _m);
        attr.setXYZW(i, stat[o + 4], stat[o + 5], stat[o + 6], stat[o + 7]);
      }
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    const dg = quad.clone();
    this.attr = new InstancedBufferAttribute(new Float32Array(MAX_DYN * 4), 4);
    dg.setAttribute('aLight', this.attr);
    this.dyn = new InstancedMesh(dg, mat, MAX_DYN);
    this.dyn.frustumCulled = false;
    this.dyn.count = 0;
    this.scene.add(this.dyn);
  }

  /** Add a per-frame splat: centre, half sizes (sx across / along ang, sz), angle, colour, shape. */
  put(x: number, z: number, sx: number, sz: number, ang: number, r: number, g: number, b: number, shape: number): void {
    if (this.k >= MAX_DYN) return;
    _m.makeRotationY(-ang).scale(_s.set(sx, 1, sz)).setPosition(x, 0, z);
    this.dyn.setMatrixAt(this.k, _m);
    this.attr.setXYZW(this.k, r, g, b, shape);
    this.k++;
  }

  render(renderer: WebGLRenderer, cam: OrthographicCamera): void {
    this.dyn.count = this.k;
    this.dyn.instanceMatrix.needsUpdate = true;
    this.attr.needsUpdate = true;
    renderer.setRenderTarget(this.target);
    renderer.clear(true, false, false);
    renderer.render(this.scene, cam);
    this.k = 0;
  }
}

export class Lighting {
  private cam = new OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 100);
  private pools: Layer;
  private glints: Layer;
  readonly flashes: Flash[] = [];

  constructor() {
    this.cam.up.set(0, 0, -1);
    const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, blending: AdditiveBlending, depthTest: false, depthWrite: false, transparent: true });
    const quad = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.pools = new Layer(POOLS, mat, quad);
    this.glints = new Layer(GLINTS, mat, quad);
    cityUniforms.uLight.value = this.pools.target.texture;
    cityUniforms.uGlint.value = this.glints.target.texture;
  }

  flash(x: number, z: number, hex: Color, rad: number, life: number): void {
    if (this.flashes.length > 48) this.flashes.shift();
    this.flashes.push({ x, z, t: 0, life, r: hex.r, g: hex.g, b: hex.b, rad });
  }

  /** Re-centre on the camera's ground focus, add this frame's car lights and flashes, render. */
  update(renderer: WebGLRenderer, cx: number, cz: number, cars: Car[], time: number, dt: number, player: Char | null): void {
    // Snap to whole texels so the static pools never shimmer while scrolling.
    const tex = SPAN / RES;
    const sx = Math.round(cx / tex) * tex, sz = Math.round(cz / tex) * tex;
    this.cam.position.set(sx, 50, sz);
    this.cam.lookAt(sx, 0, sz);
    this.cam.updateMatrixWorld();
    (cityUniforms.uLightRect.value as Vector4).set(sx - SPAN / 2, sz - SPAN / 2, 1 / SPAN, 1 / SPAN);

    const P = this.pools, G = this.glints;
    const half = SPAN / 2 + 10;
    for (const c of cars) {
      if (!c.active || Math.abs(c.x - sx) > half || Math.abs(c.z - sz) > half) continue;
      const fx = Math.cos(c.heading), fz = Math.sin(c.heading);
      const L2 = c.spec.len / 2;
      if (c.hp <= 0) {
        if (c.burnT > 0) { P.put(c.x, c.z, 6, 6, 0, 1.6, 0.6, 0.15, 0); G.put(c.x, c.z + 1, 1.2, 2.5, 0, 2, 0.8, 0.2, 2); }
        continue;
      }
      // Headlights throw a cone forward; tail lamps leave a red glow behind; both shine in the wet.
      P.put(c.x + fx * (L2 + 7), c.z + fz * (L2 + 7), 7.5, 3.6, c.heading, 1.15, 1.05, 0.85, 1);
      P.put(c.x - fx * (L2 + 0.8), c.z - fz * (L2 + 0.8), 2.6, 2.6, 0, 0.9, 0.08, 0.1, 0);
      const W = c.spec.wid * 0.33;
      for (const sd of [-1, 1]) {
        const hx = c.x + fx * L2 - fz * W * sd, hz = c.z + fz * L2 + fx * W * sd;
        G.put(hx, hz + 0.45, 0.22, 0.8, 0, 2.2, 2.0, 1.6, 2);
        const tx = c.x - fx * L2 - fz * W * sd, tz = c.z - fz * L2 + fx * W * sd;
        G.put(tx, tz + 0.45, 0.22, 0.8, 0, 2.2, 0.15, 0.2, 2);
      }
      if (c.siren) {
        const red = Math.sin(time * 14 + c.seed * 6) > 0;
        const r = red ? 1.6 : 0.15, g = red ? 0.1 : 0.35, b = red ? 0.2 : 1.7;
        P.put(c.x, c.z, 7, 7, 0, r, g, b, 0);
        G.put(c.x, c.z + 0.6, 0.5, 1.1, 0, r * 1.6, g * 1.6, b * 1.6, 2);
      }
    }
    // The player carries a faint glow, so they never vanish into a dark alley.
    if (player && !player.car) P.put(player.x, player.z, 4.5, 4.5, 0, 0.42, 0.38, 0.5, 0);
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      if (f.t >= f.life) { this.flashes.splice(i, 1); continue; }
      const a = 1 - f.t / f.life;
      P.put(f.x, f.z, f.rad, f.rad, 0, f.r * a, f.g * a, f.b * a, 0);
      G.put(f.x, f.z + 0.5, f.rad * 0.15, f.rad * 0.3, 0, f.r * a * 2, f.g * a * 2, f.b * a * 2, 2);
    }

    const prev = renderer.getRenderTarget();
    renderer.getClearColor(_clear);
    const alpha = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 1);
    P.render(renderer, this.cam);
    G.render(renderer, this.cam);
    renderer.setRenderTarget(prev);
    renderer.setClearColor(_clear, alpha);
  }
}

const _m = new Matrix4();
const _s = new Vector3();
const _clear = new Color();

import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2 } from 'three';

import type { CityContext } from '../../city/types';
import { smoothstep, type Ambient, type MomentKit } from '../../city/layers/moments';

/**
 * The Bay Lights (Leo Villareal, 5 March 2013): 25,000 white LEDs on the
 * vertical suspender cables of the Bay Bridge's western spans, from the San
 * Francisco anchorage on Rincon Hill to Yerba Buena Island, playing slow
 * computed patterns - sweeps along the span, light falling down the cables
 * like rain, twinkles, breathing waves. Lit nightly from March 2013 to March
 * 2023, and again (a permanent replacement) from 2025.
 *
 * One Points draw: each LED knows where it is along the span (metres) and up
 * its cable (0 at the deck, 1 at the main cable); the vertex shader works out
 * its brightness. Phones get one LED in three.
 *
 * Geometry (general references): two suspension bridges end to end with a
 * concrete centre anchorage, each a 704 m main span between 354 m side spans,
 * towers about 150 m above the water, the upper deck about 58 m. The centre
 * anchorage and the bridge's axis are the landmark's (landmarks-modern-sites:
 * SITES.bayWest, -z bearing -49.7 deg, so the span runs at 40.3 deg).
 */

const CENTRE: [number, number] = [-122.37787, 37.79817];
const AXIS_DEG = 40.3;
const HALF = 1440; // metres from the centre anchorage to each end of the lit spans
const DECK = 58;
const TOP = 150;
const MID = 68; // the main cable's lowest point
const STEP = 9.8; // metres between suspenders
/** Years the lights were on: the original (2013.17-2023.2) and the replacement (2025.2-). */
export const BAY_LIGHT_YEARS: [number, number][] = [[2013.17, 2023.2], [2025.2, 1e4]];

/** The main cable's height (metres above the water) at s metres from the centre anchorage. */
function cable(s: number): number {
  const a = Math.abs(s);
  const t1 = 30 + 352; // inner tower
  const t2 = 30 + 352 + 704; // outer tower
  if (a <= 30) return DECK + 2;
  if (a <= t1) {
    const u = (a - 30) / (t1 - 30);
    return DECK + 2 + (TOP - DECK - 2) * u * u; // the inner side span, sagging toward the anchorage
  }
  if (a <= t2) {
    const u = (a - t1) / (t2 - t1);
    return MID + (TOP - MID) * (2 * u - 1) * (2 * u - 1);
  }
  const u = Math.min(1, (a - t2) / (HALF - t2));
  return TOP - (TOP - DECK - 2) * (1 - (1 - u) * (1 - u)); // the outer side span, down to its anchorage
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uTime;
uniform float uAlpha;
uniform float uReveal;
uniform float uScale;
uniform float uSize;
attribute vec3 aL; // s (metres along, -HALF..HALF), h (0 deck .. 1 cable), seed
varying float vB;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  float s = aL.x, h = aL.y, seed = aL.z;
  float col = floor((s + ${HALF.toFixed(1)}) / ${STEP.toFixed(2)});
  float t = uTime;
  // Four patterns, cross-faded every few seconds.
  float sweep = smoothstep(0.82, 1.0, sin(s * 0.0045 - t * 1.4)) + 0.6 * smoothstep(0.9, 1.0, sin(s * 0.011 + t * 2.1 + h * 1.5));
  float rainT = fract(h * 0.9 + t * (0.25 + 0.35 * hash(col)) + hash(col * 1.7));
  float rain = pow(rainT, 10.0) * 1.6;
  float twinkle = step(0.9, hash(seed * 97.0 + floor(t * 7.0 + seed * 3.0))) * 1.3;
  float breathe = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(s * 0.007 + h * 2.5 - t * 0.9), 3.0);
  float phase = mod(t / 4.5, 4.0);
  float w0 = clamp(1.0 - abs(phase - 0.0), 0.0, 1.0) + clamp(phase - 3.0, 0.0, 1.0);
  float w1 = clamp(1.0 - abs(phase - 1.0), 0.0, 1.0);
  float w2 = clamp(1.0 - abs(phase - 2.0), 0.0, 1.0);
  float w3 = clamp(1.0 - abs(phase - 3.0), 0.0, 1.0);
  float b = w0 * sweep + w1 * rain + w2 * twinkle + w3 * breathe;
  // The switch-on: the lights come up from San Francisco toward the island.
  float rev = smoothstep(-0.05, 0.05, uReveal - (s / ${(2 * HALF).toFixed(1)} + 0.5));
  vB = uAlpha * rev * (0.07 + b);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * uScale / max(1.0, -mv.z), 1.4, 6.0);
  #include <logdepthbuf_vertex>
}`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying float vB;
void main() {
  #include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0 || vB <= 0.003) discard;
  float a = vB * (exp(-d * 3.0) - 0.05);
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * a, a);
  #include <colorspace_fragment>
}`;

export class BayLights {
  readonly points: Points;
  readonly material: ShaderMaterial;
  /** 0..1 forced on by the moment (the ambient takes the max of it and the night). */
  force = 0;
  reveal = 1;
  private readonly size = new Vector2();

  constructor(private readonly ctx: CityContext) {
    const lite = ctx.lite;
    const [cx, cz] = ctx.toXZ(CENTRE[0], CENTRE[1]);
    const a = (AXIS_DEG * Math.PI) / 180;
    const ax = Math.sin(a), az = -Math.cos(a);
    // The lights hang on the north (north-west) side's suspenders, about 14 m off the axis.
    const sx = -Math.cos(a) * 1.4, sz = -Math.sin(a) * 1.4;
    const pos: number[] = [];
    const lab: number[] = [];
    const dh = lite ? 4.5 : 1.5;
    for (let s = -HALF + 4; s <= HALF - 4; s += STEP) {
      if (Math.abs(s) < 30) continue; // the centre anchorage
      const top = cable(s);
      for (let y = DECK + 1; y < top; y += dh) {
        pos.push(cx + (ax * s) / 10 + sx, y / 10, cz + (az * s) / 10 + sz);
        lab.push(s, (y - DECK) / Math.max(1, top - DECK), Math.random());
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('aL', new BufferAttribute(new Float32Array(lab), 3));
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uReveal: { value: 1 }, uScale: { value: 800 }, uSize: { value: lite ? 0.55 : 0.35 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    this.points.visible = false;
    ctx.root.add(this.points);
  }

  /** Each frame: `on` 0..1 from the years and the night. */
  step(clock: number, on: number): void {
    const a = Math.max(on, this.force);
    this.points.visible = a > 0.002;
    if (!this.points.visible) return;
    const u = this.material.uniforms;
    this.ctx.renderer.getDrawingBufferSize(this.size);
    u.uScale.value = this.size.y / (2 * Math.tan((this.ctx.camera.fov * Math.PI) / 360));
    u.uTime.value = clock;
    u.uAlpha.value = a;
    u.uReveal.value = this.force > 0 ? this.reveal : 1;
  }
}

/** Holds the one BayLights per stage: the ambient makes it; the moment drives it. */
export class BayLightsHolder {
  lights: BayLights | null = null;

  /** Lit nightly in its years. */
  ambient(): Ambient {
    return {
      init: (k: MomentKit) => {
        this.lights = new BayLights(k.ctx);
      },
      step: (k: MomentKit) => {
        const L = this.lights;
        if (!L) return;
        const y = k.year();
        let on = 0;
        for (const [a, b] of BAY_LIGHT_YEARS) on = Math.max(on, smoothstep(a - 0.05, a, y) * (1 - smoothstep(b, b + 0.05, y)));
        on *= smoothstep(0.35, 0.8, Math.max(k.ctx.night(), k.fx.dim));
        L.step(k.clock(), on * 0.85);
      },
    };
  }
}

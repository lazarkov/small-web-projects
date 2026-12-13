import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three';

/**
 * A pool of GPU particles for the moments: each particle is written once when
 * it is born (where, how fast, how long, how big, what colour) and the vertex
 * shader moves and fades it from then on, so a city on fire costs one draw
 * call and a few hundred attribute writes a frame. Two kinds: light (additive
 * - flames, embers, sparks, glows) and smoke (soft, alpha-blended, darkened
 * at night and lit orange from below by the fires).
 */

export const enum Mode {
  /** Plain: drift, fade in, fade out. */
  Plain = 0,
  /** Flame: flickers. */
  Flicker = 1,
  /** Firework spark: twinkles as it dies. */
  Spark = 2,
  /** Fire whirl: spins around its birth point (vx = radius, vy = turn rate, vz = rise; drag = radius growth). */
  Spiral = 3,
}

export interface Emit {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life: number;
  /** Size at birth and at death, scene units. */
  s0: number;
  s1: number;
  r: number;
  g: number;
  b: number;
  a: number;
  /** Velocity decay per second. */
  drag?: number;
  /** Vertical acceleration (negative falls). */
  buoy?: number;
  /** How much the wind carries it. */
  wind?: number;
  mode?: Mode;
  /** Born this many seconds from now. */
  delay?: number;
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uTime;
uniform float uScale;
uniform vec3 uWind;
uniform float uLight;
uniform vec3 uTint;
uniform float uSmoke;
attribute vec4 aP;
attribute vec4 aV;
attribute vec4 aC;
attribute vec4 aS;
attribute vec4 aM;
varying vec4 vC;
varying float vSeed;
void main() {
  float age = uTime - aP.w;
  float life = aV.w;
  if (age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); vSeed = 0.0; return; }
  float u = age / life;
  float mode = aM.y;
  vec3 pos;
  if (mode > 2.5) {
    float ang = aM.z * 6.2832 + aV.y * age;
    float r = aV.x * (1.0 + aS.z * age);
    pos = aP.xyz + vec3(cos(ang) * r, aV.z * age, sin(ang) * r);
  } else {
    float k = aS.z;
    float f = k > 0.0 ? (1.0 - exp(-k * age)) / k : age;
    pos = aP.xyz + aV.xyz * f + vec3(0.0, 0.5 * aS.w * age * age, 0.0) + uWind * aM.x * age;
  }
  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  float size = mix(aS.x, aS.y, sqrt(u));
  gl_PointSize = clamp(size * uScale / max(1.0, -mv.z), 0.0, 600.0);
  float fade = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.5, 1.0, u));
  if (mode > 0.5 && mode < 1.5) fade *= 0.6 + 0.4 * sin(uTime * 23.0 + aM.z * 40.0) * sin(uTime * 7.3 + aM.z * 13.0);
  if (mode > 1.5 && mode < 2.5) fade = (1.0 - u * u) * (u > 0.6 ? 0.5 + 0.5 * sin(uTime * 40.0 + aM.z * 50.0) : 1.0);
  vec3 col = aC.rgb;
  if (uSmoke > 0.5) {
    // Smoke: lit by the day, and from below by the fires.
    col = col * uLight + uTint * exp(-max(0.0, pos.y) / 90.0);
  }
  vC = vec4(col, aC.a * fade);
  vSeed = aM.z;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uSmoke;
varying vec4 vC;
varying float vSeed;
void main() {
  #include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = dot(q, q);
  if (d > 1.0 || vC.a <= 0.002) discard;
  float a;
  if (uSmoke > 0.5) {
    a = (1.0 - d);
    a *= a;
    float n = sin(q.x * 4.0 + vSeed * 31.0) * sin(q.y * 3.5 + vSeed * 17.0) + 0.5 * sin((q.x + q.y) * 7.0 + vSeed * 9.0);
    a *= clamp(0.75 + 0.3 * n, 0.0, 1.0);
  } else {
    a = exp(-d * 4.0) - 0.0183;
  }
  gl_FragColor = vec4(vC.rgb, vC.a * a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Pool {
  readonly points: Points;
  readonly material: ShaderMaterial;
  private readonly geo = new BufferGeometry();
  private readonly attrs: BufferAttribute[];
  private readonly arr: Float32Array[];
  private cursor = 0;
  private lo = Infinity;
  private hi = -1;
  private wrapped = false;
  /** The pool's clock (seconds). */
  time = 0;

  constructor(
    readonly size: number,
    smoke: boolean,
  ) {
    const names = ['aP', 'aV', 'aC', 'aS', 'aM'];
    this.arr = names.map(() => new Float32Array(size * 4));
    // Everything starts dead (born far in the future).
    for (let i = 0; i < size; i++) this.arr[0][i * 4 + 3] = 1e9;
    this.attrs = names.map((n, i) => {
      const a = new BufferAttribute(this.arr[i], 4);
      a.setUsage(35048); // DynamicDrawUsage
      this.geo.setAttribute(n, a);
      return a;
    });
    // `position` is required by three for draw counts; aP stands in for it.
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array(size * 3), 3));
    this.geo.boundingSphere = null;
    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uScale: { value: 800 },
        uWind: { value: new Vector3() },
        uLight: { value: 1 },
        uTint: { value: new Color(0, 0, 0) },
        uSmoke: { value: smoke ? 1 : 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: smoke ? NormalBlending : AdditiveBlending,
    });
    this.points = new Points(this.geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = smoke ? 5 : 6;
  }

  emit(e: Emit): void {
    const i = this.cursor;
    const o = i * 4;
    const [p, v, c, s, m] = this.arr;
    p[o] = e.x;
    p[o + 1] = e.y;
    p[o + 2] = e.z;
    p[o + 3] = this.time + (e.delay ?? 0);
    v[o] = e.vx ?? 0;
    v[o + 1] = e.vy ?? 0;
    v[o + 2] = e.vz ?? 0;
    v[o + 3] = e.life;
    c[o] = e.r;
    c[o + 1] = e.g;
    c[o + 2] = e.b;
    c[o + 3] = e.a;
    s[o] = e.s0;
    s[o + 1] = e.s1;
    s[o + 2] = e.drag ?? 0;
    s[o + 3] = e.buoy ?? 0;
    m[o] = e.wind ?? 0;
    m[o + 1] = e.mode ?? 0;
    m[o + 2] = Math.random();
    m[o + 3] = 0;
    if (i < this.lo) this.lo = i;
    if (i > this.hi) this.hi = i;
    this.cursor = (i + 1) % this.size;
    if (this.cursor === 0) this.wrapped = true;
  }

  /** Upload what was born this frame and move the clock. */
  update(time: number, scale: number): void {
    this.time = time;
    this.material.uniforms.uTime.value = time;
    this.material.uniforms.uScale.value = scale;
    if (this.hi < 0) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      if (this.wrapped) a.addUpdateRange(0, this.size * 4);
      else a.addUpdateRange(this.lo * 4, (this.hi - this.lo + 1) * 4);
      a.needsUpdate = true;
    }
    this.lo = Infinity;
    this.hi = -1;
    this.wrapped = false;
  }

  /** Kill every particle at once. */
  clear(): void {
    for (let i = 0; i < this.size; i++) this.arr[0][i * 4 + 3] = 1e9;
    this.lo = 0;
    this.hi = this.size - 1;
  }

  dispose(): void {
    this.geo.dispose();
    this.material.dispose();
  }
}

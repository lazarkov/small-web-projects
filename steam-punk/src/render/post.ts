import {
  AddEquation, BufferGeometry, CustomBlending, Float32BufferAttribute, HalfFloatType, Mesh, OrthographicCamera, LinearFilter, NoBlending, OneFactor, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget,
  type Camera, type Scene, type Texture, type WebGLRenderer,
} from 'three';

/**
 * The night look, after Threejs-Punk's post stack (MIT, Anderson Mancini and Sunag), rebuilt for WebGL
 * and a top-down camera:
 *  1. the scene renders into a half-float target, so neon can be brighter than white; the city shaders
 *     write how wet each pixel is into alpha (1 = dry);
 *  2. a bright pass and a dual-filter blur pyramid make the bloom;
 *  3. the bright pass is smeared down the screen into wet pixels: the long neon reflections of a rainy
 *     street (from above, a sign's reflection falls below it on screen);
 *  4. one look pass adds both, grades (violet tint, held-back green), rolls highlights off softly,
 *     fringes colour at the screen edges only (the centre, where you play, stays sharp) and adds grain.
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const BRIGHT = /* glsl */ `
  uniform sampler2D tIn;
  uniform vec2 uTexel;
  uniform float uThreshold, uKnee;
  varying vec2 vUv;
  vec3 pick(vec2 uv) {
    vec3 c = texture2D(tIn, uv).rgb;
    float l = max(c.r, max(c.g, c.b));
    float s = clamp(l - uThreshold + uKnee, 0.0, 2.0 * uKnee);
    s = s * s / (4.0 * uKnee + 1e-4);
    return c * max(s, l - uThreshold) / max(l, 1e-4);
  }
  void main() {
    // A 4-tap box while halving the resolution: no fireflies.
    vec2 o = uTexel * 0.5;
    vec3 c = pick(vUv + vec2(-o.x, -o.y)) + pick(vUv + vec2(o.x, -o.y)) + pick(vUv + vec2(-o.x, o.y)) + pick(vUv + vec2(o.x, o.y));
    gl_FragColor = vec4(min(c * 0.25, vec3(24.0)), 1.0);
  }
`;

const DOWN = /* glsl */ `
  uniform sampler2D tIn;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec2 o = uTexel;
    vec3 c = texture2D(tIn, vUv).rgb * 4.0;
    c += texture2D(tIn, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tIn, vUv + vec2(o.x, -o.y)).rgb;
    c += texture2D(tIn, vUv + vec2(-o.x, o.y)).rgb + texture2D(tIn, vUv + vec2(o.x, o.y)).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }
`;

const UP = /* glsl */ `
  uniform sampler2D tIn;
  uniform vec2 uTexel;
  uniform float uGain;
  varying vec2 vUv;
  void main() {
    vec2 o = uTexel;
    vec3 c = texture2D(tIn, vUv + vec2(-o.x * 2.0, 0.0)).rgb + texture2D(tIn, vUv + vec2(o.x * 2.0, 0.0)).rgb;
    c += texture2D(tIn, vUv + vec2(0.0, -o.y * 2.0)).rgb + texture2D(tIn, vUv + vec2(0.0, o.y * 2.0)).rgb;
    c += (texture2D(tIn, vUv + vec2(-o.x, o.y)).rgb + texture2D(tIn, vUv + vec2(o.x, o.y)).rgb) * 2.0;
    c += (texture2D(tIn, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tIn, vUv + vec2(o.x, -o.y)).rgb) * 2.0;
    gl_FragColor = vec4(c / 12.0 * uGain, 1.0);
  }
`;

const STREAK = /* glsl */ `
  uniform sampler2D tIn;
  uniform vec2 uTexel;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    // Gather the bright things above this pixel on screen, nearer ones stronger, with a slight
    // horizontal shiver like light broken up on rippling water.
    vec3 s = vec3(0.0);
    float wsum = 0.0;
    for (int i = 1; i <= 16; i++) {
      float fi = float(i);
      float w = exp(-fi * 0.17);
      float j = sin(vUv.y * 340.0 + fi * 2.1 + uTime * 3.0) * uTexel.x * 0.9;
      s += texture2D(tIn, vUv + vec2(j, fi * uTexel.y * 2.2)).rgb * w;
      wsum += w;
    }
    gl_FragColor = vec4(s / wsum, 1.0);
  }
`;

const LOOK = /* glsl */ `
  uniform sampler2D tScene, tBloom, tStreak;
  uniform float uBloom, uStreak, uTime, uCA, uVig, uGrain, uMix, uSat, uContrast, uGreen;
  uniform vec3 uTint, uOffset;
  varying vec2 vUv;
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  void main() {
    vec2 o = vUv - 0.5;
    float d = length(o);
    // Edge chromatic aberration: nothing in the middle, red and blue pulled apart toward the rim.
    float m = uCA * (1.0 - 1.0 / (1.0 + pow(d * 3.5, 2.0)));
    vec4 s = texture2D(tScene, vUv);
    vec3 c = vec3(texture2D(tScene, 0.5 + o * (1.0 + m * 0.015)).r, s.g, texture2D(tScene, 0.5 + o * (1.0 - m * 0.015)).b);
    float wet = clamp(1.0 - s.a, 0.0, 1.0);
    c += texture2D(tStreak, vUv).rgb * wet * uStreak;
    c += texture2D(tBloom, vUv).rgb * uBloom;
    // Grade: a violet tint, green held back toward grey, a little more saturation and contrast.
    vec3 g = c * uTint + uOffset;
    g.g = mix(g.g, luma(g), uGreen);
    g = mix(vec3(luma(g)), g, uSat);
    g = max(mix(vec3(0.18), g, uContrast), 0.0);
    c = mix(c, g, uMix);
    // Soft shoulder on the brightest channel, hue kept: neon brighter than white stays pink or cyan
    // instead of clipping to flat white (the bloom carries the brightness).
    float mx = max(c.r, max(c.g, c.b));
    if (mx > 0.8) { float k = mx - 0.8; c *= (0.8 + k / (1.0 + k * 5.0)) / mx; }
    c *= 1.0 - smoothstep(0.45, 1.0, d * 1.5) * uVig;
    c += (hash(vUv * 1024.0 + fract(uTime) * 97.0) - 0.5) * uGrain;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const LEVELS = 5;

export class Post {
  readonly scene: WebGLRenderTarget;
  private bright: WebGLRenderTarget[] = [];
  private streak: WebGLRenderTarget;
  private quad = new FullScreenQuad();
  private mBright = mat(BRIGHT, { tIn: null, uTexel: new Vector2(), uThreshold: 1.2, uKnee: 0.25 });
  private mDown = mat(DOWN, { tIn: null, uTexel: new Vector2() });
  private mUp = mat(UP, { tIn: null, uTexel: new Vector2(), uGain: 1 });
  private mStreak = mat(STREAK, { tIn: null, uTexel: new Vector2(), uTime: 0 });
  readonly look = mat(LOOK, {
    tScene: null, tBloom: null, tStreak: null,
    uBloom: 0.32, uStreak: 1.3, uTime: 0, uCA: 0.3, uVig: 0.3, uGrain: 0.045,
    uMix: 0.75, uSat: 1.1, uContrast: 1.06, uGreen: 0.3, uTint: [1.02, 0.95, 1.05], uOffset: [0.0, -0.004, 0.006],
  });

  constructor(private renderer: WebGLRenderer, msaa: boolean) {
    const opts = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.scene = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: msaa ? 4 : 0, minFilter: LinearFilter, magFilter: LinearFilter });
    for (let i = 0; i < LEVELS; i++) this.bright.push(new WebGLRenderTarget(1, 1, opts));
    this.streak = new WebGLRenderTarget(1, 1, opts);
    this.mUp.blending = CustomBlending;
    this.mUp.blendEquation = AddEquation;
    this.mUp.blendSrc = OneFactor;
    this.mUp.blendDst = OneFactor;
    const u = this.look.uniforms;
    u.tScene.value = this.scene.texture;
    u.tBloom.value = this.bright[0].texture;
    u.tStreak.value = this.streak.texture;
    this.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
  }

  setSize(w: number, h: number, dpr: number): void {
    const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
    this.scene.setSize(W, H);
    for (let i = 0; i < LEVELS; i++) this.bright[i].setSize(Math.max(1, W >> (i + 1)), Math.max(1, H >> (i + 1)));
    this.streak.setSize(Math.max(1, W >> 2), Math.max(1, H >> 2));
  }

  render(scene: Scene, camera: Camera, time: number): void {
    const r = this.renderer;
    r.setRenderTarget(this.scene);
    r.clear();
    r.render(scene, camera);

    const B = this.bright;
    this.pass(this.mBright, this.scene.texture, B[0], 1 / this.scene.width, 1 / this.scene.height);
    for (let i = 1; i < LEVELS; i++) this.pass(this.mDown, B[i - 1].texture, B[i], 1 / B[i - 1].width, 1 / B[i - 1].height);
    // Up the pyramid, adding each blurrier level onto the sharper one.
    this.mUp.uniforms.uGain.value = 0.6;
    for (let i = LEVELS - 1; i > 0; i--) this.pass(this.mUp, B[i].texture, B[i - 1], 1 / B[i].width, 1 / B[i].height);
    this.mStreak.uniforms.uTime.value = time;
    // Reflections come from level 1 (quarter res), already softened by the bloom chain.
    this.pass(this.mStreak, B[1].texture, this.streak, 1 / B[1].width, 1 / B[1].height);

    this.look.uniforms.uTime.value = time;
    this.quad.material = this.look;
    r.setRenderTarget(null);
    this.quad.render(r);
  }

  /** Draw one full-screen pass (every pixel is written, so no clear; UP adds onto what is there). */
  private pass(m: ShaderMaterial, src: Texture, dst: WebGLRenderTarget, tx: number, ty: number): void {
    m.uniforms.tIn.value = src;
    (m.uniforms.uTexel.value as Vector2).set(tx, ty);
    this.quad.material = m;
    this.renderer.setRenderTarget(dst);
    this.quad.render(this.renderer);
  }

  dispose(): void {
    this.scene.dispose();
    for (const b of this.bright) b.dispose();
    this.streak.dispose();
    this.quad.dispose();
  }
}

/** One big triangle over the screen. */
class FullScreenQuad {
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mesh: Mesh;
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    this.mesh = new Mesh(g);
  }
  set material(m: ShaderMaterial) { this.mesh.material = m; }
  render(r: WebGLRenderer): void { r.render(this.mesh, this.cam); }
  dispose(): void { this.mesh.geometry.dispose(); }
}

function mat(frag: string, uniforms: Record<string, unknown>): ShaderMaterial {
  const u: Record<string, { value: unknown }> = {};
  for (const [k, v] of Object.entries(uniforms)) u[k] = { value: Array.isArray(v) ? new Vector3(v[0], v[1], v[2]) : v };
  return new ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, blending: NoBlending });
}

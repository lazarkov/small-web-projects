import {
  CustomBlending, DoubleSide, OneFactor, ZeroFactor, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3,
  type Scene,
} from 'three';

import { cityUniforms } from './materials';

/**
 * Rain, with no CPU work per frame: every drop's whole life is a function of its index and the time, so
 * the vertex shader places it (falling, then a ring where it lands). Streaks pick up the colour of the
 * light they fall through. After Threejs-Punk's GPU rain (MIT, Anderson Mancini and Sunag), which needs
 * compute shaders; this stateless version runs on WebGL 2 and suits a camera looking down.
 */

const COMMON = /* glsl */ `
  attribute float aId;
  uniform float uTime, uTop, uSpeed, uLen, uPx;
  uniform vec2 uTarget, uCamXZ, uArea, uWind;
  uniform vec3 uCamPos;
  uniform sampler2D uLight;
  uniform vec4 uLightRect;
  float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
  vec3 lightAt(vec2 xz) {
    vec2 uv = (xz - uLightRect.xy) * uLightRect.zw; uv.y = 1.0 - uv.y; // the light camera looks down with north at the top
    vec2 e = smoothstep(0.0, 0.05, uv) * smoothstep(1.0, 0.95, uv);
    return texture(uLight, uv).rgb * e.x * e.y;
  }
  // This drop's cycle: where it lands (xz), how far through the fall it is (u), its speed.
  void drop(float id, float cyc, out vec2 xz, out float sp) {
    sp = uSpeed * (0.9 + 0.2 * h1(id * 3.1));
    xz = vec2(h1(id + cyc * 17.13), h1(id * 7.7 + cyc * 3.91)) * uArea;
  }
  // Keep the drop inside the box the camera sees at height y: world-anchored, wrapped around it.
  vec2 wrap(vec2 xz, float y) {
    vec2 c = mix(uTarget, uCamXZ, clamp(y / uCamPos.y, 0.0, 0.9));
    return c + (fract((xz - c) / uArea + 0.5) - 0.5) * uArea;
  }
`;

const STREAK_VERT = /* glsl */ `
  ${COMMON}
  varying vec2 vUv;
  varying vec3 vCol;
  void main() {
    float id = aId;
    float sp0 = uSpeed * (0.9 + 0.2 * h1(id * 3.1));
    float c = uTime * sp0 / uTop + h1(id * 1.7);
    float k = floor(c), u = fract(c);
    vec2 xz; float sp;
    drop(id, k, xz, sp);
    float y = uTop * (1.0 - u);
    xz = wrap(xz + uWind * (y / sp), y);
    vec3 base = vec3(xz.x, y, xz.y);
    vec3 dir = normalize(vec3(uWind.x, -sp, uWind.y));
    vec3 side = normalize(cross(dir, normalize(uCamPos - base)));
    float w = max(0.035, distance(uCamPos, base) * uPx * 1.4);
    vec3 p = base + side * position.x * w - dir * position.y * uLen;
    vUv = vec2(position.x + 0.5, position.y);
    // Drops catch the neon and lamp light they fall through.
    vCol = vec3(0.32, 0.36, 0.48) + lightAt(xz) * 0.9;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }
`;
const STREAK_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vCol;
  void main() {
    float a = pow(1.0 - abs(vUv.x - 0.5) * 2.0, 1.5) * smoothstep(0.0, 0.08, vUv.y) * (1.0 - vUv.y);
    gl_FragColor = vec4(vCol * a * uOpacity, 1.0);
  }
`;

const SPLASH_VERT = /* glsl */ `
  ${COMMON}
  varying vec2 vUv;
  varying float vLife;
  varying vec3 vCol;
  void main() {
    float id = aId;
    float sp0 = uSpeed * (0.9 + 0.2 * h1(id * 3.1));
    float c = uTime * sp0 / uTop + h1(id * 1.7);
    float k = floor(c), u = fract(c);
    // The ring of the drop that just landed (the previous cycle), for the first moments of this one.
    vec2 xz; float sp;
    drop(id, k - 1.0, xz, sp);
    float t = u * uTop / sp;           // seconds since it landed
    vLife = t / 0.32;
    xz = wrap(xz, 0.0);
    float r = mix(0.12, 0.55, sqrt(clamp(vLife, 0.0, 1.0)));
    vUv = position.xz * 2.0;
    vCol = vec3(0.45, 0.5, 0.65) + lightAt(xz) * 1.2;
    vec3 p = vec3(xz.x + position.x * r * 2.0, 0.09, xz.y + position.z * r * 2.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    if (vLife > 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;
const SPLASH_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec2 vUv;
  varying float vLife;
  varying vec3 vCol;
  void main() {
    float d = length(vUv);
    float ring = smoothstep(0.16, 0.0, abs(d - 0.8)) * (1.0 - vLife);
    gl_FragColor = vec4(vCol * ring * uOpacity, 1.0);
  }
`;

export class Rain {
  private streaks: Mesh;
  private splashes: Mesh;
  private uniforms = {
    uTime: { value: 0 }, uTop: { value: 52 }, uSpeed: { value: 32 }, uLen: { value: 2.6 }, uPx: { value: 0.001 },
    uTarget: { value: new Vector2() }, uCamXZ: { value: new Vector2() }, uArea: { value: new Vector2(90, 70) }, uWind: { value: new Vector2(2.5, 1.5) },
    uCamPos: { value: new Vector3() }, uLight: cityUniforms.uLight, uLightRect: cityUniforms.uLightRect, uOpacity: { value: 0.55 },
  };

  constructor(scene: Scene, count: number) {
    const ids = new Float32Array(count).map((_, i) => i);
    const make = (geo: PlaneGeometry, vert: string, frag: string, opacity: number, order: number) => {
      const g = new InstancedBufferGeometry();
      g.index = geo.index;
      g.setAttribute('position', geo.getAttribute('position'));
      g.setAttribute('aId', new InstancedBufferAttribute(ids, 1));
      g.instanceCount = count;
      const u = { ...this.uniforms, uOpacity: { value: opacity } };
      // Added light only: alpha (the wetness the post pass reads) is left as the ground wrote it.
      const mat = new ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: u, blending: CustomBlending, transparent: true, depthWrite: false, side: DoubleSide });
      mat.blendSrc = OneFactor; mat.blendDst = OneFactor;
      mat.blendSrcAlpha = ZeroFactor; mat.blendDstAlpha = OneFactor;
      const m = new Mesh(g, mat);
      m.frustumCulled = false;
      m.renderOrder = order;
      scene.add(m);
      return m;
    };
    this.streaks = make(new PlaneGeometry(1, 1).translate(0, 0.5, 0), STREAK_VERT, STREAK_FRAG, 0.55, 12);
    this.splashes = make(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), SPLASH_VERT, SPLASH_FRAG, 0.35, 11);
  }

  set visible(v: boolean) { this.streaks.visible = this.splashes.visible = v; }

  update(time: number, camPos: Vector3, targetX: number, targetZ: number, pxWorld: number): void {
    const u = this.uniforms;
    u.uTime.value = time;
    u.uCamPos.value.copy(camPos);
    u.uTarget.value.set(targetX, targetZ);
    u.uCamXZ.value.set(camPos.x, camPos.z);
    u.uPx.value = pxWorld;
  }
}

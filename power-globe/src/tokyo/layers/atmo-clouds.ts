import {
  Color,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from 'three';

/**
 * A few fair-weather cumulus, 1.3-2.3 km up, around the city rather than over
 * its heart (so they frame the aerial view without hiding it): each cloud a
 * cluster of soft camera-facing puffs, one instanced draw. Lit from the sun's
 * side, grey underneath, fading into the far haze; dark by night, lit from
 * below by the city's glow in the electric era.
 */

export interface Clouds {
  mesh: Mesh;
  update(
    t: number,
    cam: PerspectiveCamera,
    sunDir: Vector3,
    sunCol: Color,
    sunI: number,
    skyCol: Color,
    skyI: number,
    fog: Color,
    night: number,
    lightPol: number,
  ): void;
}

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aPuff; // centre xyz, radius
attribute float aSeed;
uniform float uTime;
uniform vec3 uWind;
varying vec2 vUv;
varying float vSeed;
varying float vDist;
varying float vLow;
varying vec3 vViewSun;
uniform vec3 uSunDir;
void main() {
  vec3 c = aPuff.xyz + uWind * uTime;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float r = aPuff.w;
  mv.xy += position.xy * r * 2.0;
  vUv = position.xy * 2.0;
  vSeed = aSeed;
  vDist = -mv.z;
  vLow = clamp((position.y * 2.0 * r + (aPuff.y - 130.0) * 0.6) / (r + 60.0), -1.0, 1.0);
  vViewSun = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}
`;

const FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 vUv;
varying float vSeed;
varying float vDist;
varying float vLow;
varying vec3 vViewSun;
uniform vec3 uSunCol, uAmb, uFog, uGlow;
uniform float uNight, uAirLen;
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  #include <logdepthbuf_fragment>
  float r = length(vUv);
  if (r > 1.0) discard;
  vec2 q = vUv * 2.2 + vSeed * 17.0;
  float n = n2(q) * 0.55 + n2(q * 2.3) * 0.3 + n2(q * 5.1) * 0.15;
  float a = smoothstep(1.0, 0.35, r + (n - 0.5) * 0.7);
  // A rounded puff: a sphere's normal, lit by the sun from its side.
  vec3 nrm = normalize(vec3(vUv * 0.9, sqrt(max(0.0, 1.0 - r * r)) + 0.2));
  float lam = clamp(dot(nrm, vViewSun) * 0.5 + 0.55, 0.0, 1.0);
  float top = 0.5 + 0.5 * vLow;
  vec3 col = uAmb * (0.7 + 0.3 * top) + uSunCol * lam * (0.45 + 0.55 * top) * (0.8 + 0.4 * n);
  col = mix(col, uGlow * (1.2 - 0.6 * top) + uAmb * 0.6, uNight);
  col = mix(col, uFog, 1.0 - exp(-vDist / uAirLen));
  a *= smoothstep(120.0, 700.0, vDist);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a * 0.9);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

export function makeClouds(lite: boolean): Clouds {
  const rand = rng(1964);
  const clusters = lite ? 16 : 34;
  const puffs: number[] = [];
  const seeds: number[] = [];
  for (let k = 0; k < clusters; k++) {
    const ang = rand() * Math.PI * 2;
    const rad = 2600 + rand() ** 0.8 * 11000;
    const cx = Math.cos(ang) * rad, cz = Math.sin(ang) * rad;
    const base = 130 + rand() * 90;
    const size = 50 + rand() * 120;
    const count = lite ? 8 : 10 + Math.floor(rand() * 10);
    for (let i = 0; i < count; i++) {
      const u = rand() * 2 - 1, v = rand() * 2 - 1;
      const pr = size * (0.35 + rand() * 0.4) * (1 - 0.35 * Math.hypot(u, v));
      const lift = (1 - Math.hypot(u, v) * 0.7) * size * 0.45 * rand();
      puffs.push(cx + u * size, base + pr * 0.6 + lift, cz + v * size * 0.8, pr);
      seeds.push(rand());
    }
  }
  const g = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(1, 1);
  g.index = quad.index;
  g.setAttribute('position', quad.getAttribute('position'));
  g.setAttribute('aPuff', new InstancedBufferAttribute(new Float32Array(puffs), 4));
  g.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(seeds), 1));
  g.instanceCount = seeds.length;
  const mat = new ShaderMaterial({
    name: 'TokyoClouds',
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: new Vector3(0.35, 0, 0.12) },
      uSunDir: { value: new Vector3(0, 1, 0) },
      uSunCol: { value: new Color() },
      uAmb: { value: new Color() },
      uFog: { value: new Color() },
      uGlow: { value: new Color() },
      uNight: { value: 0 },
      uAirLen: { value: 9000 },
    },
  });
  const mesh = new Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  mesh.name = 'clouds';
  const u = mat.uniforms;
  return {
    mesh,
    update(t, _cam, sunDir, sunCol, sunI, skyCol, skyI, fog, night, lightPol) {
      u.uTime.value = t;
      u.uSunDir.value.copy(sunDir);
      (u.uSunCol.value as Color).copy(sunCol).multiplyScalar(sunI * 0.6);
      (u.uAmb.value as Color).copy(skyCol).multiplyScalar(skyI * 0.5);
      (u.uFog.value as Color).copy(fog);
      (u.uGlow.value as Color).setRGB(0.09, 0.055, 0.035).multiplyScalar(lightPol);
      u.uNight.value = night;
      u.uAirLen.value = 14000;
    },
  };
}

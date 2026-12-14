import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial } from 'three';

import type { V } from '../../city/layers/modern-kit';

/**
 * The Tower of Jewels' novagems (1915): cut-glass jewels in ruby, emerald,
 * sapphire, amber and clear, glittering by day and blazing under the
 * searchlights at night - a point cloud with a small shader (one draw call,
 * animated by a time uniform, so it costs nothing on the CPU).
 */

const VERT = /* glsl */ `
attribute float aRand;
uniform float uSize;
uniform float uPx;
varying float vRand;
varying float vFade;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vRand = aRand;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // Screen-size points, larger up close; far away they crowd together, so each is dimmer.
  gl_PointSize = uPx * uSize * clamp(250.0 / -mv.z, 0.7, 2.2);
  vFade = clamp(150.0 / -mv.z, 0.06, 1.0);
  #include <logdepthbuf_vertex>
}
`;

const JEWEL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOn;
uniform float uBoost;
varying float vRand;
varying float vFade;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c);
  if (d > 0.25) discard;
  float core = 1.0 - smoothstep(0.0, 0.25, d);
  float k = fract(vRand * 7.31);
  vec3 col = k < 0.2 ? vec3(1.0, 0.25, 0.3) : k < 0.4 ? vec3(0.3, 1.0, 0.5) : k < 0.6 ? vec3(0.35, 0.55, 1.0) : k < 0.8 ? vec3(1.0, 0.75, 0.3) : vec3(1.0);
  float tw = pow(0.5 + 0.5 * sin(uTime * (2.0 + vRand * 5.0 + uBoost * 4.0) + vRand * 40.0), 6.0);
  gl_FragColor = vec4(col * core * vFade * uOn * (0.25 + 1.2 * tw) * (1.0 + 0.4 * uBoost), 1.0);
}
`;

export interface LightCloud {
  points: Points;
  mat: ShaderMaterial;
}

function cloud(pts: V[], frag: string, size: number, px: number): LightCloud {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pts.flat(), 3));
  let s = 11;
  const rnd = pts.map(() => ((s = (s * 16807) % 2147483647) / 2147483647));
  geo.setAttribute('aRand', new Float32BufferAttribute(rnd, 1));
  geo.computeBoundingSphere();
  const mat = new ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: frag,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uBoost: { value: 0 }, uSize: { value: size }, uPx: { value: px } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.visible = false;
  return { points, mat };
}

export const jewelsCloud = (pts: V[], px: number): LightCloud => cloud(pts, JEWEL_FRAG, 2.2, px);

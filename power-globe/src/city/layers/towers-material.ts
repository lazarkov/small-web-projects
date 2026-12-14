import { AdditiveBlending, Color, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, ShaderMaterial } from 'three';

/**
 * The towers' facade shader: MeshStandardMaterial (so sun, sky and shadows
 * light it like everything else) with the facade drawn per fragment - a
 * window grid sized to floors, mullions and spandrels, a fake sky
 * reflection by Fresnel on the glass, windows lit at night - and the city's
 * growth in the vertex stage: each building rises over ~1.5 years around its
 * year built, driven by one uniform.
 */

export interface TowerUniforms {
  uYear: { value: number };
  uTime: { value: number };
  uNight: { value: number };
  uZenith: { value: Color };
  uHorizon: { value: Color };
  uGround: { value: Color };
  uPx: { value: number };
}

export function towerUniforms(): TowerUniforms {
  return {
    uYear: { value: 2025 },
    uTime: { value: 0 },
    uNight: { value: 0 },
    uZenith: { value: new Color(0.18, 0.34, 0.62) },
    uHorizon: { value: new Color(0.55, 0.68, 0.82) },
    uGround: { value: new Color(0.12, 0.12, 0.12) },
    uPx: { value: 1 },
  };
}

/** Rise: 1.25 years before the year built to a quarter after. */
const GROW = /* glsl */ `
attribute vec4 aB;
attribute vec2 aF;
uniform float uYear;
uniform float uTime;
float towerProgress() { return clamp((uYear - aB.x + 1.25) / 1.5, 0.0, 1.0); }
vec3 towerGrow(vec3 p, float g) {
  float H = aB.y;
  if (aB.w > 2.5) {
    // The crane: rides the rising top, slewing slowly; gone once topped out.
    float show = step(0.001, g) * step(g, 0.97);
    float a = aB.z * 6.2832 + uTime * 0.05 * (aB.z > 0.5 ? 1.0 : -1.0);
    vec2 d = p.xz - aF;
    float c = cos(a), s = sin(a);
    p.xz = aF + vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    p.y = p.y - H + H * g;
    return p * show;
  }
  if (g <= 0.0) return vec3(0.0);
  p.y *= g;
  return p;
}
/** Grown, then stood on its ground (aG: the ground's height under the tower). */
attribute float aG;
vec3 towerPlace(vec3 p, float g) {
  vec3 q = towerGrow(p, g);
  q.y += aG;
  return q;
}
`;

export function towerMaterial(u: TowerUniforms, lite: boolean): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${GROW}
attribute vec4 aK;
attribute vec3 aTint;
varying vec4 vB;
varying vec4 vK;
varying vec2 vF;
varying vec3 vTint;
varying vec3 vWP;
varying vec3 vWN;
varying float vP;`,
      )
      .replace(
        '#include <begin_vertex>',
        `float tg = towerProgress();
vec3 transformed = towerPlace(position, tg);
vB = aB; vK = aK; vTint = aTint; vP = tg;
vF = aB.w < 0.5 ? vec2(aF.x, aF.y * tg) : aF;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWN = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNight;
uniform float uTime;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
varying vec4 vB;
varying vec4 vK;
varying vec2 vF;
varying vec3 vTint;
varying vec3 vWP;
varying vec3 vWN;
varying float vP;
float th21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tband(float x, float a, float b, float w) { return smoothstep(a - w, a + w, x) - smoothstep(b - w, b + w, x); }
// A grid line pattern that stays readable far off: when cells shrink under a
// few pixels it draws every 2nd, 4th... cell instead, blended between levels.
float tlod(float x, float f, float lo, float hi) {
  float l = log2(max(f / 0.3, 1.0));
  float l0 = floor(l);
  float k0 = exp2(l0);
  float a = tband(fract(x / k0), lo, hi, f / k0 * 0.35);
  float b = tband(fract(x / (2.0 * k0)), lo, hi, f / (2.0 * k0) * 0.35);
  float v = mix(a, b, l - l0);
  return mix(min(1.0, hi - lo), v, 1.0 / (1.0 + 0.3 * l));
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float tPart = floor(vB.w + 0.5);
float tKind = floor(vK.x + 0.5);
float tSeed = vB.z;
vec3 tBase = vTint;
float tRough = 0.85;
float tRefl = 0.0;
vec3 tEmis = vec3(0.0);
float tVar = 1.0;
if (tPart < 0.5) {
  float fh = vK.z;
  float cw = vK.y;
  // Per-building pattern: mullion width, spandrel depth, window size, piers.
  float s1 = fract(tSeed * 17.13), s2 = fract(tSeed * 29.71), s3 = fract(tSeed * 41.37), s4 = fract(tSeed * 5.77);
  vec2 g = vec2(vF.x / cw, vF.y / fh);
  vec2 id = floor(g);
  vec2 fr = fract(g);
  vec2 fw = fwidth(g) + 1e-4;
  vec2 aa = fw * 0.35;
  // Detail fades only once a cell is under ~1.5 pixels.
  float farX = smoothstep(0.65, 1.25, fw.x);
  float farY = smoothstep(0.65, 1.25, fw.y);
  float far = max(farX, farY);
  vec4 wb;
  if (tKind < 0.5) {
    float m = 0.03 + 0.09 * s1;
    wb = vec4(m, 1.0 - m, 0.1 + 0.32 * s2, 0.985);
  } else if (tKind < 1.5) {
    float w = 0.4 + 0.35 * s1;
    wb = vec4(0.5 - w * 0.5, 0.5 + w * 0.5, 0.22 + 0.08 * s2, 0.6 + 0.25 * s2);
  } else {
    wb = vec4(0.02, 0.98, 0.3 + 0.12 * s2, 0.84);
  }
  // The lobby floor is all glass; below ground nothing.
  float lobby = step(0.0, vF.y) * step(vF.y, fh * 1.4);
  if (lobby > 0.5) wb = vec4(0.04, 0.96, -1.0, 2.0);
  // Solid piers every few columns on some buildings.
  float n = 2.0 + floor(s3 * 4.0);
  float pierOn = step(0.45, s4) * (1.0 - lobby);
  float pier = pierOn * (1.0 - step(0.5, mod(id.x, n)));
  float wx = tlod(g.x, fw.x, wb.x, wb.y) * mix(1.0 - pier, 1.0 - pierOn / n, farX);
  float wy = tlod(g.y, fw.y, wb.z, wb.w);
  float win = wx * wy;
  float rnd = th21(id + tSeed * 91.0);
  float fl = th21(vec2(id.y, tSeed * 53.0));
  // Groups of floors differ a little (fit-outs, blinds), so far towers aren't flat.
  float macro = 0.9 + 0.2 * th21(vec2(floor(id.y / 5.0), tSeed * 7.0));
  // The panes: dark tinted glass; some blinds drawn.
  vec3 pane = (tKind < 0.5 ? vTint * 0.12 : vec3(0.025, 0.03, 0.035) + vTint * 0.04) * macro;
  pane = mix(pane, vec3(0.3, 0.3, 0.28), step(0.88, rnd) * 0.3 * (1.0 - far));
  // Glass towers: dark fritted spandrels and aluminium mullions; others: their stone.
  float mullion = tKind < 0.5 ? (1.0 - tband(fr.x, wb.x, wb.y, aa.x)) * (1.0 - farX) : 0.0;
  vec3 frame = tKind < 0.5 ? mix(vTint * 1.1 + 0.1, vec3(0.5, 0.51, 0.52), mix(mullion, 0.3 * s1, farX)) : vTint * macro;
  float frameRefl = tKind < 0.5 ? 0.08 : 0.03;
  // Floors still being clad near the rising top: bare concrete frame.
  float topM = vB.y * 10.0 * vP;
  if (vP < 0.999 && vF.y > topM - 3.0 * fh) {
    frame = vec3(0.5, 0.49, 0.47);
    pane = vec3(0.05);
    frameRefl = 0.0;
    win *= 0.85;
  } else if (vF.y > topM - 1.3 * fh && vB.y > 8.0) {
    // A plant-room screen band at the top.
    win *= 0.25;
    frame *= tKind < 0.5 ? 0.8 : 0.92;
  }
  tVar = mix(0.9 + 0.2 * rnd, 1.0, smoothstep(0.2, 0.5, max(fw.x, fw.y)));
  tBase = mix(frame, pane, win);
  // Ambient occlusion: darker at the foot, where the street shades it.
  float ao = 0.55 + 0.45 * smoothstep(-2.0, 30.0, vF.y);
  // ...and the sky in the glass brightens toward the top.
  float hgt = clamp(vF.y / max(topM, 1.0), 0.0, 1.0);
  tBase *= ao * mix(0.88, 1.08, hgt);
  tVar *= ao * mix(0.7, 1.2, hgt);
  tRough = mix(tKind < 0.5 ? 0.4 : 0.85, 0.06, win);
  tRefl = mix(frameRefl, 1.0, win);
  // Windows lit at night: by floor (offices) and by window, warm and cool.
  float litFrac = 0.2 + 0.35 * fract(tSeed * 7.3);
  float lit = step(fl * 0.55 + rnd * 0.45, litFrac);
  // Medium range: whole floors on or off; far: the building's average.
  lit = mix(lit, step(fl, litFrac), farX);
  lit = mix(lit, litFrac * 0.8, farY);
  lit = max(lit, lobby * 0.5);
  float warm = step(0.5 + 0.35 * (fract(tSeed * 3.1) - 0.5), th21(vec2(id.y * 0.37 + id.x * 0.01, tSeed)));
  vec3 lc = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.72, 0.42), mix(warm, 0.5, far));
  float on = vP > 0.999 ? 1.0 : 0.0;
  tEmis = lc * win * lit * on * mix(0.35 + 0.9 * rnd, 0.8, farX) * 0.9;
} else if (tPart < 1.5) {
  // Roof: concrete deck; a helipad on many tall ones.
  tBase = vec3(0.36, 0.36, 0.34) * (0.85 + 0.3 * tSeed);
  tRough = 0.9;
  if (vK.w > 0.5) {
    float r = length(vF);
    float w = fwidth(r) + 0.05;
    float pad = 1.0 - smoothstep(10.0 - w, 10.0 + w, r);
    tBase = mix(tBase, vec3(0.2, 0.22, 0.2), pad);
    float ring = tband(r, 8.0, 8.8, w);
    vec2 q = abs(vF);
    float hm = max(step(abs(q.x - 2.6), 0.55) * step(q.y, 4.0), step(q.x, 2.6) * step(q.y, 0.5));
    tBase = mix(tBase, vec3(0.8, 0.8, 0.76), max(ring, hm) * pad);
  }
} else if (tPart < 2.5) {
  tBase = vec3(0.52, 0.53, 0.52) * (0.9 + 0.2 * fract(tSeed * 13.0));
  tRough = 0.55;
} else {
  tBase = tSeed > 0.5 ? vec3(0.85, 0.6, 0.08) : vec3(0.7, 0.12, 0.08);
  tRough = 0.6;
}
diffuseColor.rgb = tBase;`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = tRough;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += tEmis * uNight;`)
      .replace(
        '#include <opaque_fragment>',
        `{
  // The sky in the glass: a reflected gradient, stronger at grazing angles.
  vec3 V = normalize(vWP - cameraPosition);
  vec3 N = normalize(vWN);
  vec3 R = reflect(V, N);
  // A clear blue sky over the haze, darker than the pale fog colour.
  vec3 hor = mix(uHorizon, vec3(0.32, 0.42, 0.55), 0.5) * 0.7;
  vec3 zen = vec3(0.06, 0.14, 0.32);
  vec3 env = R.y > 0.0 ? mix(hor, zen, pow(R.y, 0.6)) : mix(hor * 0.5, uGround * 0.5, min(1.0, -R.y * 5.0));
  // Other towers across the street: a ragged dark band just above the horizon.
  float az = floor(atan(R.x, R.z) * 9.0);
  float skyl = 0.02 + 0.16 * th21(vec2(az, 7.0)) * th21(vec2(az, 3.0));
  env = mix(hor * 0.35, env, smoothstep(skyl, skyl + 0.015, R.y));
  env *= tVar * (1.0 - 0.85 * uNight);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(-V, N), 0.0), 5.0);
  float k = tRefl * mix(tKind < 0.5 ? 0.3 : 0.15, 0.7, fres);
  // Tinted glass colours what it reflects.
  env *= mix(vec3(1.0), clamp(vTint * 2.2, 0.0, 1.2), 0.5 * step(tKind, 0.5));
  vec3 em = tEmis * uNight;
  outgoingLight = mix(outgoingLight - em, env, k) + em;
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => `tokyo-towers-${lite ? 1 : 0}`;
  return m;
}

/** The shadow pass sees the towers only as tall as they've grown. */
export function towerDepthMaterial(u: TowerUniforms): MeshDepthMaterial {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uYear = u.uYear;
    sh.uniforms.uTime = u.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${GROW}`)
      .replace('#include <begin_vertex>', `vec3 transformed = towerPlace(position, towerProgress());`);
  };
  m.customProgramCacheKey = () => 'tokyo-towers-depth';
  return m;
}

/** Red aviation lights, blinking on the tops of towers above 60 m. */
export function aviationMaterial(u: TowerUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uYear: u.uYear, uTime: u.uTime, uNight: u.uNight, uPx: u.uPx },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aB;
uniform float uYear;
uniform float uTime;
uniform float uNight;
uniform float uPx;
varying float vA;
void main() {
  float g = clamp((uYear - aB.x + 1.25) / 1.5, 0.0, 1.0);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float ph = fract(uTime * 0.7 + aB.z);
  float blink = smoothstep(0.0, 0.04, ph) * (1.0 - smoothstep(0.3, 0.45, ph));
  vA = step(0.999, g) * blink * mix(0.2, 1.0, smoothstep(0.15, 0.6, uNight));
  float d = max(1.0, -mv.z);
  gl_PointSize = vA < 0.01 ? 0.0 : uPx * clamp(2400.0 / d, 2.5, 10.0);
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying float vA;
void main() {
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.0, 1.0, r));
  float core = 1.0 - smoothstep(0.0, 0.35, r);
  gl_FragColor = vec4(vec3(1.0, 0.1 + 0.5 * core, 0.04 + 0.3 * core), a * a * vA);
}`,
  });
}

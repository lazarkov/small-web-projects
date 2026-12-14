import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';

/**
 * The sky dome: Preetham's daylight model (Rayleigh + Mie scattering, the
 * sun's disc) - the same maths as three's Sky example, done per pixel - with
 * a band of haze at the horizon that is exactly the scene's fog colour (so
 * the land melts into the sky), a thin layer of fair-weather cloud, and a
 * night sky: stars (fewer as the city's lights grow), the Milky Way over the old city,
 * the moon, and the glow of the city on the horizon.
 */

export interface SkyParams {
  sun: Vector3;
  turbidity: number;
  rayleigh: number;
  mie: number;
  mieG: number;
  /** Brightness of the daylight sky (an exposure). */
  scale: number;
}

const SHARED = /* glsl */ `
const float PI = 3.141592653589793;
const vec3 totalRayleigh = vec3(5.804542996261093E-6, 1.3562911419845635E-5, 3.0265902468824876E-5);
const vec3 MieConst = vec3(1.8399918514433978E14, 2.7798023919660528E14, 4.0790479543861094E14);
const float cutoffAngle = 1.6110731556870734;
const float steepness = 1.5;
const float EE = 1000.0;
uniform vec3 uSun;
uniform float uTurb, uRay, uMie, uMieG, uScale;

vec3 preetham(vec3 dir, out vec3 Fex, out float sunE) {
  float sunfade = uSun.y >= 0.0 ? 1.0 : exp(uSun.y * 4.0);
  sunE = EE * max(0.0, 1.0 - exp(-((cutoffAngle - acos(clamp(uSun.y, -1.0, 1.0))) / steepness)));
  vec3 betaR = totalRayleigh * (uRay - (1.0 - sunfade));
  vec3 betaM = 0.434 * (0.2 * uTurb * 10E-18) * MieConst * uMie;
  float zen = acos(max(0.0, dir.y));
  float inv = 1.0 / (cos(zen) + 0.15 * pow(93.885 - zen * 180.0 / PI, -1.253));
  Fex = exp(-(betaR * 8.4E3 * inv + betaM * 1.25E3 * inv));
  float c = dot(dir, uSun);
  float u = c * 0.5 + 0.5;
  float rPhase = 0.05968310365946075 * (1.0 + u * u);
  float g2 = uMieG * uMieG;
  float mPhase = 0.07957747154594767 * (1.0 - g2) / pow(1.0 - 2.0 * uMieG * c + g2, 1.5);
  vec3 bt = (betaR * rPhase + betaM * mPhase) / (betaR + betaM);
  vec3 Lin = pow(sunE * bt * (1.0 - Fex), vec3(1.5));
  Lin *= mix(vec3(1.0), pow(sunE * bt * Fex, vec3(0.5)), clamp(pow(1.0 - uSun.y, 5.0), 0.0, 1.0));
  vec3 L0 = vec3(0.1) * Fex;
  vec3 tex = (Lin + L0) * 0.04 + vec3(0.0, 0.0003, 0.00075);
  return pow(tex, vec3(1.0 / (1.2 + 1.2 * sunfade))) * uScale;
}
`;

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
  gl_Position.z = gl_Position.w * 0.99999;
}
`;

const FRAG = /* glsl */ `
${SHARED}
varying vec3 vDir;
uniform vec3 uFog;
uniform float uBand;
uniform float uNight;
uniform float uLightPol;
uniform vec3 uGlow;
uniform vec3 uNightZenith, uNightHorizon;
uniform vec3 uMoon;
uniform float uTime;
uniform float uCloud;
uniform vec3 uSunCol;
uniform vec3 uAmbient;
uniform float uWarm;
uniform float uDim;

float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
}
float fbm2(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * noise2(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), u.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), u.x), u.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), u.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), u.x), u.y), u.z);
}

void main() {
  vec3 dir = normalize(vDir);
  float h = dir.y;
  vec3 Fex; float sunE;
  vec3 col = preetham(vec3(dir.x, max(h, 0.0), dir.z), Fex, sunE) * (1.0 - 0.92 * uNight);
  // The sun's disc (bright enough for the bloom to flare).
  float c = dot(dir, uSun);
  float disc = smoothstep(0.99995, 0.999965, c);
  vec3 fe = Fex / max(max(Fex.r, Fex.g), max(Fex.b, 1e-4));
  col += fe * fe * disc * 24.0 * smoothstep(0.0, 50.0, sunE);
  // A low sun warms the air around the horizon.
  col *= mix(vec3(1.0), vec3(1.3, 0.97, 0.72), uWarm * (1.0 - smoothstep(0.0, 0.45, h)) * (0.55 + 0.45 * max(c, 0.0)));

  // Night: a dark blue dome, stars, the Milky Way, the moon, the city's glow.
  if (uNight > 0.001) {
    vec3 n = mix(uNightHorizon, uNightZenith, smoothstep(0.0, 0.55, h));
    n += uGlow * uLightPol * (exp(-max(h, 0.0) * 9.0) * 0.8 + exp(-max(h, 0.0) * 2.5) * 0.2);
    float clear = 1.0 - uLightPol * 0.9;
    // Stars: one per cell at most, brightness skewed so few are bright; the city drowns the faint ones.
    vec3 p = dir * 260.0;
    vec3 cell = floor(p);
    float hs = hash3(cell);
    vec3 sp = vec3(hash3(cell + 3.1), hash3(cell + 7.7), hash3(cell + 1.9)) * 0.7 + 0.15;
    float d = length(fract(p) - sp);
    float mag = pow(hs, 14.0) * 3.0;
    float limit = mix(1.1, 0.04, clear * clear);
    float star = smoothstep(0.22, 0.0, d) * mag * smoothstep(limit, limit * 1.6, mag) * smoothstep(0.0, 0.15, h);
    vec3 tint = mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.85, 1.0), hash3(cell + 5.5));
    n += star * tint;
    // The Milky Way: a ragged band across the sky, only where the night is dark.
    vec3 mwN = normalize(vec3(0.42, 0.55, -0.72));
    float band = exp(-pow(dot(dir, mwN) * 5.0, 2.0));
    float mw = band * (0.45 + 0.55 * noise3(dir * 6.0)) * (0.6 + 0.4 * noise3(dir * 19.0));
    n += vec3(0.04, 0.043, 0.055) * mw * clear * clear * smoothstep(0.0, 0.25, h);
    // The moon, with its halo.
    float m = dot(dir, uMoon);
    float mdisc = smoothstep(0.99997, 0.999985, m);
    vec3 mt = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0)));
    vec2 muv = vec2(dot(dir - uMoon, mt), dot(dir - uMoon, cross(mt, uMoon))) * 180.0;
    float maria = 0.75 + 0.25 * noise2(muv * 3.0 + 4.0);
    n += vec3(1.6, 1.58, 1.5) * mdisc * maria;
    n += vec3(0.05, 0.06, 0.08) * (pow(max(m, 0.0), 800.0) * 0.6 + pow(max(m, 0.0), 40.0) * 0.08);
    col += n * uNight;
  }

  // A thin layer of fair-weather cloud, drawn on a plane overhead.
  if (uCloud > 0.0 && h > 0.015) {
    vec2 uv = dir.xz / (h + 0.06) * 4.0 + vec2(uTime * 0.006, uTime * 0.002);
    float f = fbm2(uv);
    float cov = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.28, f);
    float thick = smoothstep(1.0 - uCloud, 1.0, fbm2(uv + vec2(0.06, 0.04)));
    float g = 0.75;
    float ph = 0.08 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
    vec3 lit = uSunCol * (0.55 + ph) + uAmbient;
    vec3 cc = mix(lit, uAmbient * 1.1, thick * 0.6);
    cc = cc * (1.0 - uNight) + (uGlow * uLightPol * 1.4 + vec3(0.01, 0.012, 0.018)) * uNight;
    float fade = smoothstep(0.03, 0.3, h);
    col = mix(col, cc, cov * fade * 0.92);
  }

  // The haze at the horizon is the fog itself - except toward a low sun, where the glow shows through.
  col *= uDim;
  vec3 hz = mix(uFog, col, clamp(pow(max(c, 0.0), 6.0) * 0.6 * (1.0 - uNight), 0.0, 1.0));
  col = mix(hz, col, smoothstep(-0.01, uBand, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function makeSky(): { mesh: Mesh; mat: ShaderMaterial } {
  const mat = new ShaderMaterial({
    name: 'CitySky',
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uSun: { value: new Vector3(0, 1, 0) },
      uTurb: { value: 2.5 },
      uRay: { value: 1.2 },
      uMie: { value: 0.005 },
      uMieG: { value: 0.8 },
      uScale: { value: 0.5 },
      uFog: { value: new Color() },
      uBand: { value: 0.1 },
      uNight: { value: 0 },
      uLightPol: { value: 0 },
      uGlow: { value: new Color(0.1, 0.06, 0.035) },
      uNightZenith: { value: new Color(0.0015, 0.0025, 0.007) },
      uNightHorizon: { value: new Color(0.006, 0.009, 0.018) },
      uMoon: { value: new Vector3(0.5, 0.5, 0.5).normalize() },
      uTime: { value: 0 },
      uCloud: { value: 0.32 },
      uSunCol: { value: new Color(1, 1, 1) },
      uAmbient: { value: new Color(0.3, 0.35, 0.45) },
      uWarm: { value: 0 },
      uDim: { value: 1 },
    },
  });
  const mesh = new Mesh(new SphereGeometry(30_000, 48, 24), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1e6;
  mesh.name = 'sky';
  return { mesh, mat };
}

// ---- The same daylight model on the CPU, for the fog colour at the horizon ----

const TR = [5.804542996261093e-6, 1.3562911419845635e-5, 3.0265902468824876e-5];
const MC = [1.8399918514433978e14, 2.7798023919660528e14, 4.0790479543861094e14];

/** Linear radiance of the daylight sky in a direction (no sun disc). */
export function preethamCPU(dir: Vector3, p: SkyParams, out: number[]): number[] {
  const s = p.sun;
  const sunfade = s.y >= 0 ? 1 : Math.exp(s.y * 4);
  const sunE = 1000 * Math.max(0, 1 - Math.exp(-((1.6110731556870734 - Math.acos(Math.max(-1, Math.min(1, s.y)))) / 1.5)));
  const zen = Math.acos(Math.max(0, dir.y));
  const inv = 1 / (Math.cos(zen) + 0.15 * Math.pow(93.885 - (zen * 180) / Math.PI, -1.253));
  const c = dir.dot(s);
  const u = c * 0.5 + 0.5;
  const rPhase = 0.05968310365946075 * (1 + u * u);
  const g2 = p.mieG * p.mieG;
  const mPhase = (0.07957747154594767 * (1 - g2)) / Math.pow(1 - 2 * p.mieG * c + g2, 1.5);
  const mix = Math.min(1, Math.max(0, Math.pow(1 - s.y, 5)));
  for (let i = 0; i < 3; i++) {
    const bR = TR[i] * (p.rayleigh - (1 - sunfade));
    const bM = 0.434 * (0.2 * p.turbidity * 10e-18) * MC[i] * p.mie;
    const fex = Math.exp(-(bR * 8.4e3 * inv + bM * 1.25e3 * inv));
    const bt = (bR * rPhase + bM * mPhase) / (bR + bM);
    let lin = Math.pow(sunE * bt * (1 - fex), 1.5);
    lin *= 1 + (Math.pow(sunE * bt * fex, 0.5) - 1) * mix;
    const tex = (lin + 0.1 * fex) * 0.04 + [0, 0.0003, 0.00075][i];
    out[i] = Math.pow(tex, 1 / (1.2 + 1.2 * sunfade)) * p.scale;
  }
  return out;
}

/** The mean colour of the sky just above the horizon, all the way round (linear). */
export function horizonColour(p: SkyParams, elevation: number, target: Color): Color {
  const d = new Vector3();
  const o = [0, 0, 0];
  let r = 0, g = 0, b = 0;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    d.set(Math.cos(a) * Math.cos(elevation), Math.sin(elevation), Math.sin(a) * Math.cos(elevation));
    preethamCPU(d, p, o);
    r += o[0];
    g += o[1];
    b += o[2];
  }
  return target.setRGB(r / N, g / N, b / N);
}

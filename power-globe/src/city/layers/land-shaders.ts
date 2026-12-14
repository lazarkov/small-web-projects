/**
 * The land layer's GLSL: the shared mask lookups (is this land, this year?),
 * the ground's colours (fields, the city, parks, new landfill) and the water.
 */

/** Uniforms and helpers both the ground and the water use. */
export const COMMON = /* glsl */ `
uniform sampler2D uGMask;
uniform sampler2D uDMask;
uniform vec4 uGRect;
uniform vec4 uDRect;
uniform float uDOn;
uniform float uYear;
/** How far the landfill outline is roughened, scene units (CityLand.coastRoughen / 10). */
uniform float uRough;
uniform sampler2D uShore;

float lhash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float lnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lhash(i), b = lhash(i + vec2(1.0, 0.0)), c = lhash(i + vec2(0.0, 1.0)), d = lhash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float lfbm(vec2 p) {
  return lnoise(p) * 0.5 + lnoise(p * 2.03 + 17.1) * 0.3 + lnoise(p * 4.1 + 31.7) * 0.2;
}

/** The masks at scene xz: the detailed central one blended into the whole region's. */
vec4 landMask(vec2 p) {
  vec4 m = texture2D(uGMask, (p - uGRect.xy) / (uGRect.zw - uGRect.xy));
  if (uDOn > 0.5) {
    vec2 du = (p - uDRect.xy) / (uDRect.zw - uDRect.xy);
    vec2 e = min(du, 1.0 - du);
    float w = smoothstep(0.0, 0.02, min(e.x, e.y));
    if (w > 0.0) m = mix(m, texture2D(uDMask, clamp(du, 0.0, 1.0)), w);
  }
  return m;
}

/** The water dug in the city's time (the masks of land-mask.ts): 1 where it is still land this year, 0 elsewhere. */
uniform sampler2D uGDug;
uniform sampler2D uDDug;
uniform float uDugOn;
float dugCode(vec2 p) {
  if (uDOn > 0.5) {
    vec2 du = (p - uDRect.xy) / (uDRect.zw - uDRect.xy);
    if (du.x > 0.002 && du.y > 0.002 && du.x < 0.998 && du.y < 0.998) return texture2D(uDDug, du).r;
  }
  return texture2D(uGDug, (p - uGRect.xy) / (uGRect.zw - uGRect.xy)).r;
}
float dugLand(vec2 p) {
  if (uDugOn < 0.5) return 0.0;
  float d = dugCode(p);
  if (d < 0.5 / 255.0) return 0.0;
  float y = 1400.0 + (d * 255.0 - 1.0) / 254.0 * 700.0;
  // Dug out over its last year, unevenly.
  return 1.0 - smoothstep(-1.0, 0.0, uYear - y + (lnoise(p * 0.15) - 0.5) * 0.8);
}

/** The masks with the reclaimed land's outline roughened, so drawn shapes read as coast. */
vec4 landMaskW(vec2 p) {
  vec4 m = landMask(p);
  vec2 w = vec2(lnoise(p * 0.006), lnoise(p * 0.006 + 7.3)) - 0.5 + (vec2(lnoise(p * 0.03 + 3.1), lnoise(p * 0.03 + 9.7)) - 0.5) * 0.35;
  // Only ever widen the landfill (max), so the modern coast keeps no strip of 'always land'.
  m.g = max(m.g, landMask(p + w * uRough).g);
  return m;
}

/** Years since this ground was made (huge if always land). */
float landAge(float g) {
  if (g < 0.6 / 255.0) return 1e4;
  return uYear - (1400.0 + (g * 255.0 - 1.0) / 254.0 * 700.0);
}

/** How far the landfill has come: 0 still bay, 1 land - spreading over ~6 years before its date. */
float landFill(vec2 p, float age) {
  if (age > 50.0) return 1.0;
  float n = lnoise(p * 0.012) * 0.6 + lnoise(p * 0.06) * 0.4;
  float e = clamp((age + 6.0) / 6.0, 0.0, 1.0);
  return smoothstep(n - 0.05, n + 0.05, e * 1.12 - 0.06);
}
`;

/** The ground: a MeshStandardMaterial whose colour and roughness come from here. */
export const GROUND_PARS = /* glsl */ `
varying vec3 vLandPos;
uniform vec2 uLate;
${COMMON}
vec3 srgb(vec3 c) { return pow(c, vec3(2.2)); }

/** The countryside: paddies in the eastern lowland, dry fields and Musashino woods on the western upland. */
vec3 fields(vec2 p, float fp, out float rough) {
  float lowland = smoothstep(-500.0, 600.0, p.x + (lnoise(p * 0.0012) - 0.5) * 900.0);
  float ang = (lnoise(p * 0.0011 + 3.0) - 0.5) * 2.4;
  mat2 R = mat2(cos(ang), sin(ang), -sin(ang), cos(ang));
  vec2 q = R * p;
  vec2 cell = mix(vec2(9.0, 5.0), vec2(6.0, 3.0), lowland);
  vec2 c = floor(q / cell);
  vec2 f = fract(q / cell);
  float h = lhash(c);
  float h2 = lhash(c + 71.3);
  vec3 paddy = mix(srgb(vec3(0.36, 0.46, 0.20)), srgb(vec3(0.45, 0.50, 0.24)), h2);
  vec3 dry = mix(srgb(vec3(0.50, 0.42, 0.29)), srgb(vec3(0.40, 0.44, 0.24)), h2);
  vec3 veg = srgb(vec3(0.28, 0.38, 0.17));
  vec3 col = h < mix(0.35, 0.75, lowland) ? paddy : (h < 0.88 ? dry : veg);
  float d = min(min(f.x, 1.0 - f.x) * cell.x, min(f.y, 1.0 - f.y) * cell.y);
  float levee = 1.0 - smoothstep(0.12, 0.32, d);
  col *= 0.9 + 0.2 * lnoise(p * 0.7 + h * 13.0);
  col = mix(col, srgb(vec3(0.52, 0.50, 0.38)), levee * 0.55);
  // Far away the plots blur into their average.
  vec3 avg = mix(srgb(vec3(0.44, 0.44, 0.27)), srgb(vec3(0.40, 0.47, 0.24)), lowland);
  col = mix(col, avg, smoothstep(0.25, 1.2, fp / cell.y));
  // Woods and the farm villages' groves.
  float wood = smoothstep(0.66, 0.74, lfbm(p * 0.006 + 5.0) + (1.0 - lowland) * 0.1);
  float grove = smoothstep(0.86, 0.9, lnoise(p * 0.045 + 11.0)) * 0.8;
  vec3 forest = mix(srgb(vec3(0.20, 0.29, 0.13)), srgb(vec3(0.28, 0.36, 0.17)), lnoise(p * 0.4));
  col = mix(col, forest, max(wood, grove));
  // A village roof or two in the grove.
  float roofs = step(0.885, lnoise(p * 0.045 + 11.0)) * step(0.7, lhash(floor(p * 0.5)));
  col = mix(col, srgb(vec3(0.42, 0.38, 0.32)), roofs * (1.0 - smoothstep(0.5, 2.0, fp)));
  rough = 0.95;
  return col;
}

/** Under the city: packed earth in the old city, asphalt and concrete from the 20th century. */
vec3 cityGround(vec2 p, float fp) {
  float modern = smoothstep(1890.0, 1965.0, uYear);
  float n = lnoise(p * 0.25) * 0.5 + lnoise(p * 0.03) * 0.5;
  vec3 earth = mix(srgb(vec3(0.50, 0.44, 0.35)), srgb(vec3(0.44, 0.39, 0.31)), n);
  vec3 tarmac = mix(srgb(vec3(0.33, 0.33, 0.33)), srgb(vec3(0.40, 0.39, 0.37)), n);
  return mix(earth, tarmac, modern);
}

vec3 parkGround(vec2 p) {
  float canopy = lfbm(p * 0.12);
  vec3 lawn = srgb(vec3(0.33, 0.43, 0.20));
  vec3 trees = srgb(vec3(0.16, 0.25, 0.10));
  vec3 c = mix(lawn, trees, smoothstep(0.4, 0.62, canopy));
  return c * (0.85 + 0.3 * lnoise(p * 2.7) * lnoise(p * 0.9 + 4.0));
}
`;

export const GROUND_MAIN = /* glsl */ `
  vec2 lp = vLandPos.xz;
  vec4 lm = landMaskW(lp);
  float age = landAge(lm.g);
  // Ground still undug (a dock, a canal, a park lake to come): old land, whatever the water's later story.
  float dl = dugLand(lp);
  if (dl > 0.5) age = 1e4;
  float land = max(lm.r * landFill(lp, age), dl);
  if (land < 0.5) discard;
  float fp = length(fwidth(lp));
  float gRough;
  vec3 gcol = fields(lp, fp, gRough);
  bool modernFill = age < 200.0 && uYear - age > 1850.0;
  if (modernFill) {
    // Made ground, not farmland: bare fill seeding to rough grass.
    float wild = smoothstep(2.0, 20.0, age) * smoothstep(0.3, 0.7, lnoise(lp * 0.05));
    gcol = mix(srgb(vec3(0.52, 0.49, 0.41)), srgb(vec3(0.42, 0.45, 0.30)), wild);
  }
  float urbanYear = 1400.0 + lm.b * 700.0;
  float urban = smoothstep(-6.0, 10.0, uYear - urbanYear + (lnoise(lp * 0.008) - 0.5) * 18.0);
  // Modern landfill is wharves, factories and new towns once it has settled.
  if (modernFill) urban = max(urban, smoothstep(4.0, 18.0, age));
  // After the war the whole bay shore turns to wharves, refineries and factories.
  float coast = 1.0 - smoothstep(0.72, 0.92, texture2D(uShore, (lp - uGRect.xy) / (uGRect.zw - uGRect.xy)).r);
  urban = max(urban, coast * smoothstep(1950.0, 1975.0, uYear + (lnoise(lp * 0.004) - 0.5) * 16.0));
  gcol = mix(gcol, cityGround(lp, fp), urban);
  gRough = mix(gRough, 0.88, urban);
  float parkK = smoothstep(0.15, 0.4, lm.a) * (lm.a < 0.75 ? smoothstep(uLate.x, uLate.y, uYear) : 1.0);
  gcol = mix(gcol, parkGround(lp), parkK);
  // The shore: a band of sand and mud where no embankment has been built.
  float shore = 1.0 - smoothstep(0.5, 0.62, land);
  gcol = mix(gcol, srgb(vec3(0.58, 0.53, 0.42)), shore * (1.0 - urban * 0.8));
  // New landfill: raw earth and sand, greening or built over in the years after.
  float fresh = age < 50.0 ? 1.0 - smoothstep(0.0, 12.0, age) : 0.0;
  gcol = mix(gcol, mix(srgb(vec3(0.55, 0.50, 0.40)), srgb(vec3(0.40, 0.37, 0.31)), lnoise(lp * 0.2)), fresh * 0.85);
  diffuseColor.rgb *= gcol;
`;

export const WATER_VERT = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
attribute float aRiver;
attribute float aBirth;
attribute float aAcross;
varying vec3 vWPos;
varying float vRiver;
varying float vBirth;
varying float vAcross;
void main() {
  vRiver = aRiver;
  vBirth = aBirth;
  vAcross = aAcross;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWPos = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`;

export const WATER_FRAG = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
${COMMON}
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyZenith;
uniform float uAmbient;
uniform float uNight;
uniform float uLite;
uniform vec3 uDeep;
uniform vec3 uShelf;
uniform vec3 uRiverCol;
varying vec3 vWPos;
varying float vRiver;
varying float vBirth;
varying float vAcross;

/** The slope of a few travelling wave trains, faded out where they would alias. */
vec2 waveSlope(vec2 p, float fp) {
  vec2 s = vec2(0.0);
  float t = uTime;
  // wavelength (units), amplitude-ish, direction angle, speed
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float wl = 60.0 * pow(0.52, fi);
    float ang = 0.9 + fi * 1.7 + sin(fi * 3.1) * 0.6;
    vec2 d = vec2(cos(ang), sin(ang));
    float k = 6.2832 / wl;
    float sp = sqrt(9.8 * k / 10.0) * 2.0;
    float fade = 1.0 - smoothstep(wl * 0.15, wl * 0.5, fp);
    float ph = dot(d, p) * k - t * sp + lnoise(p / wl * 0.7 + fi) * 2.5;
    s += d * cos(ph) * k * wl * 0.011 * fade;
    if (uLite > 0.5 && i >= 3) break;
  }
  // Fine ripples from noise.
  float rf = 1.0 - smoothstep(0.4, 1.6, fp);
  vec2 q = p * 1.3 + vec2(t * 0.35, -t * 0.22);
  float e = 0.15;
  float n0 = lnoise(q);
  s += vec2(lnoise(q + vec2(e, 0.0)) - n0, lnoise(q + vec2(0.0, e)) - n0) / e * 0.08 * rf;
  return s;
}

void main() {
  #include <logdepthbuf_fragment>
  vec2 p = vWPos.xz;
  float river = vRiver;
  if (river > 0.5) {
    float born = clamp((uYear - vBirth + 4.0) / 4.0, 0.0, 1.0);
    if (born < lnoise(p * 0.05) * 0.9 + 0.05) discard;
  }
  vec4 lm = landMaskW(p);
  float age = landAge(lm.g);
  float under = lm.r * landFill(p, age);
  float land = river > 0.5 ? 0.0 : under;

  vec3 V = normalize(cameraPosition - vWPos);
  float dist = length(cameraPosition - vWPos);
  float fp = length(fwidth(p));
  vec2 sl = waveSlope(p, fp) * (river > 0.5 ? mix(1.0, 0.45, smoothstep(0.3, 0.7, under)) : 1.0);
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y));
  // The far bay flattens into a mirror of the sky.
  N = normalize(mix(N, vec3(0.0, 1.0, 0.0), smoothstep(2500.0, 12000.0, dist) * 0.7));
  vec3 R = reflect(-V, N);
  R.y = abs(R.y);

  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 sky = mix(uSkyHorizon, uSkyZenith, pow(clamp(R.y, 0.0, 1.0), 0.55));

  // The water itself (CityConfig.water): by default a murky green-blue bay, shallower and siltier near the shore, darker rivers.
  float shelfK = texture2D(uShore, (p - uGRect.xy) / (uGRect.zw - uGRect.xy)).r;
  float shallow = max(smoothstep(0.0, 0.5, land), smoothstep(0.05, 0.6, shelfK));
  vec3 body = mix(uDeep, uShelf, shallow);
  if (river > 0.5) body = mix(body, uRiverCol, smoothstep(0.3, 0.7, under));
  // Landfill rising under the surface in the years before it breaks through.
  if (river < 0.5 && age > -14.0 && age < 2.0 && lm.r > 0.4) {
    float rise = smoothstep(-14.0, 0.0, age);
    body = mix(body, vec3(0.16, 0.15, 0.10), rise * 0.75);
  }
  float lit = uAmbient + max(uSunDir.y, 0.0) * 0.6;
  vec3 col = body * lit;
  col = mix(col, sky, fres);

  // The sun's glint and its broad sheen.
  float sd = max(dot(R, uSunDir), 0.0);
  float sharp = 1.0 - smoothstep(1.0, 8.0, fp);
  col += uSunCol * (pow(sd, mix(120.0, 900.0, sharp)) * mix(0.6, 6.0, sharp) + pow(sd, 60.0) * 0.15) * (1.0 - uNight * 0.9);

  // Foam on the shore and along the banks.
  float foamLine = river > 0.5 ? smoothstep(0.9, 1.0, abs(vAcross)) * 0.4 * step(0.5, under) : smoothstep(0.12, 0.48, land);
  float foam = foamLine * smoothstep(0.35, 0.75, lnoise(p * 0.6 + uTime * 0.3)) * (1.0 - smoothstep(30.0, 600.0, dist));
  col = mix(col, vec3(0.6, 0.63, 0.62) * lit, foam * 0.35);

  // At night the city's lights shimmer on the water near built-up shores.
  if (uNight > 0.01) {
    float urban = 1.0 - smoothstep(0.0, 25.0, (1400.0 + landMask(p + sl * 20.0).b * 700.0) - uYear + 20.0);
    float sh = smoothstep(0.55, 0.95, lnoise(p * vec2(0.9, 0.25) + vec2(0.0, uTime * 0.6)));
    float nearK = 1.0 - smoothstep(0.6, 3.0, fp);
    col += vec3(1.0, 0.72, 0.42) * urban * (0.015 + sh * 0.1 * nearK) * uNight * smoothstep(1870.0, 1960.0, uYear) * (0.3 + shallow);
  }

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`;

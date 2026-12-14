import { Color, DoubleSide, Fog, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

import type { CityContext, CityLayer } from '../../city/types';

/**
 * San Francisco's fog: the bank of sea fog that stands off the coast and
 * pours in through the Golden Gate - the city's signature. Cold water
 * welling up along the coast chills the moist Pacific air into a low
 * stratus deck, a few hundred metres thick; the hot inland valleys draw it
 * in through the one gap in the hills, so it streams through the Gate
 * under the bridge's towers and over the Headlands and the Presidio, and
 * spreads out over the bay toward Alcatraz and Angel Island, while the
 * city east of Twin Peaks stays in the sun.
 *
 * Drawn as soft camera-facing puffs in one instanced draw (like the
 * engine's clouds, atmo-clouds.ts): the deck over the ocean, drifting
 * slowly toward the shore and thinning out at the beaches; the tongue
 * through the Gate, flowing east and fading over the bay. Lit by the sun
 * from its side and white on top, grey beneath; by night a dim blue-grey,
 * warmed from below by the city's lights once it has electric light. It
 * thins as the camera comes into it, so a flight through stays clear. The
 * same in every year - the fog is older than the city.
 */

const VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aP; // phase, speed (cycles / s), radius, seed
uniform float uTime;
uniform vec3 uSunDir;
varying vec2 vUv;
varying float vSeed;
varying float vDist;
varying float vAlpha;
varying float vY;
varying vec3 vViewSun;
void main() {
  float f = fract(aP.x + aP.y * uTime);
  vec3 c = mix(aA, aB, f);
  float r = aP.z * (0.85 + 0.3 * sin(f * 6.2831 + aP.w * 40.0));
  // Born at the start of its run, gone at the end: the deck thins at the shore, the tongue over the bay.
  vAlpha = smoothstep(0.0, 0.18, f) * (1.0 - smoothstep(0.72, 1.0, f));
  // A flat sheet lying on the air (the stratus deck is far wider than it is thick), turned by its seed.
  float ang = aP.w * 6.2831;
  vec2 d = vec2(cos(ang), sin(ang));
  vec2 o = position.xy * r * 2.4;
  vec3 w = c + vec3(o.x * d.x - o.y * d.y, 0.0, o.x * d.y + o.y * d.x);
  vec4 mv = viewMatrix * vec4(w, 1.0);
  vUv = position.xy * 2.0;
  vSeed = aP.w;
  vDist = -mv.z;
  vY = c.y;
  vViewSun = uSunDir;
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
varying float vAlpha;
varying float vY;
varying vec3 vViewSun;
uniform vec3 uSunCol, uAmb, uFog, uGlow;
uniform float uNight, uAirLen, uOpacity;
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
  vec2 q = vUv * 1.2 + vSeed * 23.0;
  float n = n2(q) * 0.5 + n2(q * 2.3) * 0.3 + n2(q * 5.3) * 0.2;
  float a = smoothstep(1.0, 0.15, r + (n - 0.5) * 0.5) * (0.75 + 0.5 * n);
  // The deck's top: white where the sun falls on its billows, softly grey in their hollows.
  float bil = n2(q * 3.1 + 7.0);
  float lam = clamp(vViewSun.y * 0.35 + 0.65, 0.0, 1.0);
  vec3 col = uAmb * (0.9 + 0.15 * bil) + uSunCol * lam * (0.75 + 0.4 * bil);
  col = mix(col, uGlow * 0.9 + uAmb * 0.55, uNight);
  col = mix(col, uFog, 1.0 - exp(-vDist / uAirLen));
  // Soft where it meets the water (no hard line along the sea) and thin as the camera enters it.
  a *= smoothstep(60.0, 420.0, vDist);
  a *= vAlpha * uOpacity;
  if (a < 0.008) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}

type LL = [number, number];

/** The coast the deck stops at (Ocean Beach, Lands End, the Headlands, Point Bonita, the Marin coast): [lat, lon]. */
const COAST: [number, number][] = [
  [37.6, -122.505], [37.7, -122.505], [37.735, -122.512], [37.77, -122.513], [37.78, -122.514], [37.79, -122.5],
  [37.8, -122.49], [37.815, -122.53], [37.83, -122.545], [37.86, -122.575], [37.89, -122.62], [37.92, -122.66], [37.95, -122.72],
];
function coastAt(lat: number): number {
  if (lat <= COAST[0][0]) return COAST[0][1];
  for (let i = 0; i < COAST.length - 1; i++)
    if (lat <= COAST[i + 1][0]) {
      const u = (lat - COAST[i][0]) / (COAST[i + 1][0] - COAST[i][0]);
      return COAST[i][1] + (COAST[i + 1][1] - COAST[i][1]) * u;
    }
  return COAST[COAST.length - 1][1];
}

/** The tongue's runs: from the sea outside the Gate, through it, into the bay. [start, end, lateral spread m at the start, at the end, share]. */
const TONGUE: [LL, LL, number, number, number][] = [
  // Through the Gate to Alcatraz.
  [[-122.6, 37.803], [-122.44, 37.826], 1700, 1500, 0.55],
  // Over the Headlands' saddle toward Sausalito and Richardson Bay.
  [[-122.58, 37.825], [-122.47, 37.85], 1400, 1300, 0.25],
  // Over Lands End and the Presidio's bluffs, thinning over the Marina.
  [[-122.57, 37.79], [-122.455, 37.8], 900, 900, 0.2],
];

export function fogBank(): CityLayer {
  let mesh: Mesh | null = null;
  let mat: ShaderMaterial | null = null;
  let ctx: CityContext;
  const sunDir = new Vector3();
  return {
    id: 'sf-fog',
    init(c: CityContext) {
      ctx = c;
      const rand = rng(1937);
      const A: number[] = [];
      const B: number[] = [];
      const P: number[] = [];
      const put = (a: [number, number, number], b: [number, number, number], speed: number, radius: number) => {
        A.push(...a);
        B.push(...b);
        P.push(rand(), speed, radius, rand());
      };
      const deck = c.lite ? 140 : 460;
      const tongue = c.lite ? 110 : 340;
      // The deck over the ocean: runs eastward from far offshore to the coast, 150-350 m thick.
      for (let i = 0; i < deck; i++) {
        const lat = 37.62 + rand() * 0.32;
        const coast = coastAt(lat) + 0.004 + rand() * 0.01;
        const west = coast - 0.16 - rand() * 0.14;
        const y = 8 + rand() * 18;
        const [x0, z0] = c.toXZ(west, lat);
        const [x1, z1] = c.toXZ(coast, lat + (rand() - 0.5) * 0.01);
        // Metres per second over the run's length, as a cycle rate: the deck creeps at 2-4 m/s.
        const len = Math.hypot(x1 - x0, z1 - z0) * 10;
        put([x0, y, z0], [x1, y + 2, z1], (2 + rand() * 2) / len, 70 + rand() * 60);
      }
      // The tongue: faster (5-8 m/s, the afternoon's sea breeze through the Gate), lower over the water, thinner as it spreads.
      for (let i = 0; i < tongue; i++) {
        let k = rand();
        const run = TONGUE.find((r) => (k -= r[4]) <= 0) ?? TONGUE[0];
        const [a, b, sa, sb] = run;
        const [ax, az] = c.toXZ(a[0], a[1]);
        const [bx, bz] = c.toXZ(b[0], b[1]);
        // The lateral offset, across the run.
        const dx = bx - ax, dz = bz - az;
        const l = Math.hypot(dx, dz);
        const nx = -dz / l, nz = dx / l;
        const u = (rand() + rand() + rand()) / 1.5 - 1;
        const oa = (u * sa) / 10, ob = (u * sb) / 10;
        const y = 4.5 + rand() * 7;
        put([ax + nx * oa, y + 5, az + nz * oa], [bx + nx * ob, y, bz + nz * ob], (5 + rand() * 3) / (l * 10), 38 + rand() * 30);
      }
      const g = new InstancedBufferGeometry();
      const quad = new PlaneGeometry(1, 1);
      g.index = quad.index;
      g.setAttribute('position', quad.getAttribute('position'));
      g.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(A), 3));
      g.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(B), 3));
      g.setAttribute('aP', new InstancedBufferAttribute(new Float32Array(P), 4));
      g.instanceCount = P.length / 4;
      mat = new ShaderMaterial({
        name: 'SfFog',
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uSunDir: { value: new Vector3(0, 1, 0) },
          uSunCol: { value: new Color() },
          uAmb: { value: new Color() },
          uFog: { value: new Color() },
          uGlow: { value: new Color() },
          uNight: { value: 0 },
          uAirLen: { value: 16000 },
          uOpacity: { value: 0.55 },
        },
      });
      mesh = new Mesh(g, mat);
      mesh.frustumCulled = false;
      // After the clouds' own order, so the fog lies over the water and under nothing else that is transparent.
      mesh.renderOrder = 9;
      mesh.name = 'sf-fog';
      c.root.add(mesh);
    },
    setYear() {},
    update(t: number) {
      if (!mat) return;
      const u = mat.uniforms;
      u.uTime.value = t;
      sunDir.copy(ctx.sun.position).sub(ctx.sun.target.position).normalize();
      u.uSunDir.value.copy(sunDir);
      // Daylight on the fog: the sun's colour (dimmed as it sets) and the sky's.
      (u.uSunCol.value as Color).copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity * 0.42);
      (u.uAmb.value as Color).copy(ctx.sky.color).multiplyScalar(ctx.sky.intensity * 0.55);
      const fog = ctx.scene.fog as Fog | null;
      if (fog) (u.uFog.value as Color).copy(fog.color);
      const night = ctx.night();
      u.uNight.value = night;
      // By night the city's lights warm it from below - from the electric city on.
      const y = ctx.year();
      const lit = Math.max(0, Math.min(1, (y - 1880) / 60));
      (u.uGlow.value as Color).setRGB(0.1, 0.07, 0.05).multiplyScalar(0.25 + 0.75 * lit);
      u.uOpacity.value = 0.55 - 0.18 * night;
    },
    dispose() {
      mesh?.geometry.dispose();
      mat?.dispose();
      mesh?.removeFromParent();
    },
  };
}

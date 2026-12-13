import { BufferAttribute, BufferGeometry, Color, Mesh, MeshLambertMaterial } from 'three';

import { BOUNDS, toLonLat, toXZ } from '../geo';

/**
 * The mountains on Tokyo's horizon, beyond the city's map: Mount Fuji 100 km
 * to the west-south-west, Hakone and the Tanzawa range in front of it, the
 * Okutama and Chichibu mountains to the north-west, Tsukuba's twin peaks to
 * the north-east, and the low hills of the Bōsō and Miura peninsulas across
 * the bay. They sink with the Earth's curve and fade into the air with
 * distance (their own aerial perspective, toward the horizon's fog colour).
 */

const UNIT = 10;
/** Earth's radius in units, with standard refraction (k = 1/7). */
const R_EFF = (6_371_000 / UNIT) * (7 / 6);
const FUJI: [number, number] = [138.7274, 35.3606];
/** Fuji stands a little taller than life, as it does in the eye (and every print of it). */
const FUJI_LIFT = 1.25;

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** Ridged fractal noise, 0..1: mountain crests. */
function ridged(x: number, y: number): number {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < 5; i++) {
    const n = 1 - Math.abs(noise(x * f, y * f) * 2 - 1);
    s += a * n * n;
    f *= 2.1;
    a *= 0.5;
  }
  return s;
}
/** A soft blob in degrees: 1 at the centre, 0 by r. */
function blob(lon: number, lat: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (lon - cx) / rx, dy = (lat - cy) / ry;
  return Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) ** 1.5;
}

/** Land outside the map (coarse coasts: Sagami Bay, the Uraga channel, the bay's Chiba shore). */
function isLand(lon: number, lat: number): number {
  // Miura peninsula: between Sagami Bay and the Uraga channel.
  if (lat < 35.45 && lat > 35.13 && lon > 139.58 && lon < 139.72 - (35.45 - lat) * 0.15) return smooth(35.13, 35.18, lat);
  // Bōsō: east of the bay's Chiba shore.
  const chibaCoast = lat < 35.31 ? 139.83 : 139.83 + (lat - 35.31) * 1.0;
  if (lon > chibaCoast + 0.01 && lat < 35.65) return smooth(chibaCoast, chibaCoast + 0.04, lon) * smooth(34.9, 34.98, lat);
  // Sagami Bay coast, Kamakura to Odawara, then down Izu's east coast.
  const sagami = lon > 139.15 ? 35.31 + (lon - 139.15) * 0.0 : 35.25 + (139.15 - lon) * 0.0;
  if (lon < 139.58 && lat > sagami) return smooth(sagami, sagami + 0.03, lat);
  if (lon < 139.12 && lon > 138.6 && lat > 34.9) return smooth(139.12, 139.08, lon); // Izu, Hakone and Fuji's foothills
  if (lat >= 35.45 && !(lat > 35.4 && lon > 139.75 && lon < 139.95 && lat < 35.65)) return 1; // the Kanto plain
  return 0;
}

/** Height in metres of the land beyond the map (Fuji itself is its own mesh). */
function relief(lon: number, lat: number): number {
  let h = 0;
  const r = ridged(lon * 22, lat * 22);
  // Tanzawa: a knot of peaks to 1,670 m.
  h += 1500 * blob(lon, lat, 139.17, 35.47, 0.2, 0.1) * (0.45 + 0.75 * r);
  // Hakone's caldera rim and its central cones.
  const hk = Math.hypot((lon - 139.02) / 0.09, (lat - 35.23) / 0.07);
  h += 1050 * Math.exp(-((hk - 1) ** 2) * 6) * (0.7 + 0.4 * r) + 1100 * Math.exp(-hk * hk * 6);
  // Okutama, Chichibu, the Kanto mountains to 2,000 m, rising west of the Tama hills.
  const west = smooth(139.33, 139.05, lon) * smooth(35.5, 35.65, lat);
  h += west * (650 + 1300 * smooth(139.2, 138.8, lon)) * (0.2 + 1.1 * r);
  // Tsukuba's twin peaks (877 m) over the plain.
  h += 820 * Math.exp(-(((lon - 140.1) / 0.035) ** 2 + ((lat - 36.225) / 0.03) ** 2)) * (0.85 + 0.3 * r);
  // Bōsō hills: low, folded, 150-400 m.
  h += 330 * smooth(35.42, 35.2, lat) * smooth(139.84, 139.92, lon) * (0.3 + 0.9 * r);
  // Miura: hills to 240 m.
  h += 210 * blob(lon, lat, 139.65, 35.27, 0.08, 0.15) * (0.4 + 0.8 * r);
  // Izu's mountains, south of Hakone.
  h += 900 * smooth(35.15, 35.0, lat) * smooth(139.15, 139.0, lon) * (0.4 + 0.7 * r);
  // Fuji's lower slopes and the Misaka hills behind it.
  h += 1200 * blob(lon, lat, 138.75, 35.55, 0.3, 0.12) * (0.4 + 0.7 * r);
  return h;
}

/** Low ground sinks under the land layer's own ground: only hills stand on the horizon. */
function sink(m: number): number {
  return 30 * (1 - smooth(60, 380, m));
}

function curve(x: number, z: number): number {
  return (x * x + z * z) / (2 * R_EFF);
}

const FOREST = new Color(0x3b4a33);
const FOOT = new Color(0x6a6c44);
const SCRUB = new Color(0x4a4a3c);
const ROCK = new Color(0x4b4a50);
const SNOW = new Color(0xeef2f8);

/** One mesh for the ranges: a grid around the map, keeping only the triangles above the sea. */
function ranges(lite: boolean): BufferGeometry {
  const [x0] = toXZ(138.55, 0), [x1] = toXZ(140.35, 0);
  const [, z0] = toXZ(0, 36.35), [, z1] = toXZ(0, 34.9);
  const step = lite ? 160 : 90;
  const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1;
  const [bx0, bz1] = toXZ(BOUNDS[0], BOUNDS[1]);
  const [bx1, bz0] = toXZ(BOUNDS[2], BOUNDS[3]);
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  const c = new Color();
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      const [lon, lat] = toLonLat(x, z);
      // Inside the map the land layer draws the ground; the hills rise from its edge.
      const edge = Math.min(Math.min(x - bx0, bx1 - x), Math.min(z - bz0, bz1 - z));
      const m = relief(lon, lat) * isLand(lon, lat) * smooth(0, -600, edge);
      const y = (m > 2 ? m / UNIT - sink(m) : -40) - curve(x, z);
      const k = (j * nx + i) * 3;
      pos[k] = x;
      pos[k + 1] = y;
      pos[k + 2] = z;
      // Farmland at the foot (like the plain's ground, so the hills grow out of it), forest, then scrub.
      c.copy(FOOT).lerp(FOREST, smooth(300, 1100, m) * 0.85).lerp(SCRUB, smooth(900, 1700, m + 200 * noise(lon * 80, lat * 80)));
      col[k] = c.r;
      col[k + 1] = c.g;
      col[k + 2] = c.b;
    }
  const idx: number[] = [];
  const up = (k: number) => pos[k * 3 + 1] + curve(pos[k * 3], pos[k * 3 + 2]) > -1;
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, c2 = a + nx, d = c2 + 1;
      if (up(a) || up(b) || up(c2) || up(d)) idx.push(a, c2, b, b, c2, d);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('color', new BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Fuji: a concave cone, 3,776 m, its crater, its gullies, snow down to ~2,300 m in spring. */
function fuji(lite: boolean): BufferGeometry {
  const [cx, cz] = toXZ(FUJI[0], FUJI[1]);
  const NA = lite ? 128 : 256, NR = lite ? 40 : 72;
  const RMAX = 22; // km
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new Color();
  const profile = (rk: number) => {
    if (rk < 12) return 3776 - 2900 * (rk / 12) ** 0.9;
    return 876 * Math.exp(-(rk - 12) / 4.5);
  };
  for (let j = 0; j <= NR; j++) {
    const rk = RMAX * (j / NR) ** 1.6;
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const gully = noise(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10) * 0.5 + noise(a * 14, rk * 0.6) * 0.5;
      let h = profile(rk);
      h -= 160 * smooth(0.45, 0.1, rk); // the crater
      h -= (gully - 0.5) * 140 * smooth(0.5, 3, rk) * smooth(16, 6, rk);
      // Hōei crater's bulge on the south-east flank.
      const hx = rk * Math.cos(a) - 2.8, hz = rk * Math.sin(a) - 2.0;
      h += 260 * Math.exp(-(hx * hx + hz * hz) / 1.6);
      const x = cx + Math.cos(a) * rk * 100, z = cz + Math.sin(a) * rk * 100;
      pos.push(x, (h * FUJI_LIFT) / UNIT - sink(h) - curve(x, z), z);
      const snowLine = 2300 + (gully - 0.5) * 900 + 200 * Math.sin(a + 1.2);
      c.copy(FOREST).lerp(ROCK, smooth(1700, 2500, h)).lerp(SNOW, smooth(snowLine - 60, snowLine + 60, h));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < NR; j++)
    for (let i = 0; i < NA; i++) {
      const a = j * NA + i, b = j * NA + ((i + 1) % NA), c2 = a + NA, d = b + NA;
      idx.push(a, b, c2, b, d, c2);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface Mountains {
  meshes: Mesh[];
  /** Aerial perspective: 1/e distance in units, and how much the far air lifts toward the horizon colour. */
  uniforms: { uAirLen: { value: number } };
}

export function makeMountains(lite: boolean): Mountains {
  const uniforms = { uAirLen: { value: 9000 } };
  const mat = new MeshLambertMaterial({ vertexColors: true, fog: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uAirLen = uniforms.uAirLen;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAirDown;')
      .replace(
        '#include <fog_vertex>',
        `#include <fog_vertex>
         vec4 aw = modelMatrix * vec4(transformed, 1.0);
         vAirDown = (cameraPosition.y - aw.y) / max(length(cameraPosition - aw.xyz), 1.0);`,
      );
    // Seen across the horizon the far air is its own (an exponential haze, so
    // Fuji shows at 100 km); seen from high above, it matches the ground's fog.
    s.fragmentShader = s.fragmentShader
      .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform float uAirLen;\nvarying float vAirDown;')
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
           float air = mix(1.0 - exp(-vFogDepth / uAirLen), smoothstep(fogNear, fogFar, vFogDepth), smoothstep(0.03, 0.12, vAirDown));
           gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, air);
         #endif`,
      );
  };
  const meshes = [new Mesh(ranges(lite), mat), new Mesh(fuji(lite), mat)];
  for (const m of meshes) {
    m.frustumCulled = false;
    m.receiveShadow = false;
    m.castShadow = false;
  }
  meshes[1].name = 'fuji';
  return { meshes, uniforms };
}

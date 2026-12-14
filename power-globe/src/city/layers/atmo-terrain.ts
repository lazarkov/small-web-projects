import { BufferAttribute, BufferGeometry, Color, Mesh, MeshLambertMaterial } from 'three';

import type { CityConfig, TerrainPeak } from '../config';
import { BOUNDS, toLonLat, toXZ } from '../geo';

/**
 * The land on the city's horizon, beyond its map: the city's own
 * CityConfig.terrain(lon, lat) (hills and mountain ranges, as one mesh over
 * terrainExtent) and its peaks (lone great mountains - Tokyo's Fuji - each
 * its own finer mesh). They sink with the Earth's curve and fade into the
 * air with distance (their own aerial perspective, toward the horizon's fog
 * colour). A city without either has a plain horizon.
 *
 * The noise helpers are exported for the cities' terrain functions.
 */

const UNIT = 10;
/** Earth's radius in units, with standard refraction (k = 1/7). */
const R_EFF = (6_371_000 / UNIT) * (7 / 6);

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
/** Value noise, 0..1. */
export function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** Ridged fractal noise, 0..1: mountain crests. */
export function ridged(x: number, y: number): number {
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
export function blob(lon: number, lat: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (lon - cx) / rx, dy = (lat - cy) / ry;
  return Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) ** 1.5;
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
function ranges(lite: boolean, terrain: (lon: number, lat: number) => number, extent: [number, number, number, number]): BufferGeometry {
  const [eW, eS, eE, eN] = extent;
  const [x0] = toXZ(eW, 0), [x1] = toXZ(eE, 0);
  const [, z0] = toXZ(0, eN), [, z1] = toXZ(0, eS);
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
      const m = terrain(lon, lat) * smooth(0, -600, edge);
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

/** A peak: rings of points around its summit, finer near the top. */
function peakGeometry(pk: TerrainPeak, lite: boolean): BufferGeometry {
  const [cx, cz] = toXZ(pk.at[0], pk.at[1]);
  const NA = lite ? 128 : 256, NR = lite ? 40 : 72;
  const RMAX = pk.radius; // km
  const lift = pk.lift ?? 1;
  const [r0, r1] = pk.rock ?? [1700, 2500];
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const c = new Color();
  for (let j = 0; j <= NR; j++) {
    const rk = RMAX * (j / NR) ** 1.6;
    for (let i = 0; i < NA; i++) {
      const a = (i / NA) * Math.PI * 2;
      const h = pk.height(rk, a);
      const x = cx + Math.cos(a) * rk * 100, z = cz + Math.sin(a) * rk * 100;
      pos.push(x, (h * lift) / UNIT - sink(h) - curve(x, z), z);
      c.copy(FOREST).lerp(ROCK, smooth(r0, r1, h));
      if (pk.snowLine) {
        const snowLine = pk.snowLine(rk, a);
        c.lerp(SNOW, smooth(snowLine - 60, snowLine + 60, h));
      }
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

export function makeMountains(lite: boolean, city: CityConfig): Mountains {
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
    // a great peak shows at 100 km); seen from high above, it matches the ground's fog.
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
  const meshes: Mesh[] = [];
  if (city.terrain) {
    const [W, S, E, N] = BOUNDS;
    const extent = city.terrainExtent ?? [W - 0.9, S - 0.7, E + 0.9, N + 0.7];
    const m = new Mesh(ranges(lite, city.terrain, extent), mat);
    m.name = 'terrain';
    meshes.push(m);
  }
  for (const pk of city.peaks ?? []) {
    const m = new Mesh(peakGeometry(pk, lite), mat);
    m.name = pk.name;
    meshes.push(m);
  }
  for (const m of meshes) {
    m.frustumCulled = false;
    m.receiveShadow = false;
    m.castShadow = false;
  }
  return { meshes, uniforms };
}

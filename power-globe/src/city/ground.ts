import { currentCity } from './current';
import { BOUNDS, toLonLat, toXZ, UNIT } from './geo';

/**
 * The ground's height inside the map, from the city's `ground(lon, lat)`
 * hook (CityConfig.ground, metres): everything that stands on the ground -
 * the land mesh, the city fabric, towers, landmarks, roads, railways, labels
 * - asks here. A city without the hook is flat (y = 0 everywhere) and these
 * cost nothing.
 *
 * The hook is sampled once per city onto a grid (about 40 m, bilinear in
 * between), so asking is cheap enough for every building's corner and every
 * train each frame, and every layer gets the same answer.
 */

interface Grid {
  city: string;
  x0: number;
  z0: number;
  cell: number;
  nx: number;
  nz: number;
  h: Float32Array;
}

let grid: Grid | null = null;
const MAX_CELLS = 1400;

function build(): Grid | null {
  const city = currentCity();
  const fn = city.ground;
  if (!fn) return null;
  const [W, S, E, N] = BOUNDS;
  const [x0, z1] = toXZ(W, S);
  const [x1, z0] = toXZ(E, N);
  const cell = Math.max(4, (x1 - x0) / MAX_CELLS, (z1 - z0) / MAX_CELLS);
  const nx = Math.ceil((x1 - x0) / cell) + 1;
  const nz = Math.ceil((z1 - z0) / cell) + 1;
  const h = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [lon, lat] = toLonLat(x0 + i * cell, z0 + j * cell);
      const m = fn(lon, lat);
      h[j * nx + i] = Number.isFinite(m) ? m / UNIT : 0;
    }
  return { city: city.id, x0, z0, cell, nx, nz, h };
}

function current(): Grid | null {
  let id: string;
  try {
    id = currentCity().id;
  } catch {
    return null;
  }
  if (!grid || grid.city !== id) grid = build() ?? { city: id, x0: 0, z0: 0, cell: 1, nx: 0, nz: 0, h: new Float32Array(0) };
  return grid.nx ? grid : null;
}

/**
 * Forget the sampled grid, so the next ask samples the hook again: for a city
 * whose `ground` hook depends on data its own layer loads (call it once that
 * data is in, before the land layer builds). The camera asks every frame, so
 * without this a grid sampled before the data came would stay flat.
 */
export function resetGround(): void {
  grid = null;
}

/** Does the city on show have hills at all? (false: groundAt is 0 everywhere; skip the work.) */
export function hasGround(): boolean {
  return current() !== null;
}

/** The ground's height at scene [x, z], in scene units (10 m). 0 for a flat city; outside the map, the edge's height. */
export function groundAt(x: number, z: number): number {
  const g = current();
  if (!g) return 0;
  const fx = Math.max(0, Math.min(g.nx - 1.001, (x - g.x0) / g.cell));
  const fz = Math.max(0, Math.min(g.nz - 1.001, (z - g.z0) / g.cell));
  const i = Math.floor(fx);
  const j = Math.floor(fz);
  const u = fx - i;
  const v = fz - j;
  const k = j * g.nx + i;
  const h = g.h;
  return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + g.nx] * (1 - u) + h[k + g.nx + 1] * u) * v;
}

/** The ground's height at [lon, lat], in scene units. */
export function groundAtLonLat(lon: number, lat: number): number {
  const [x, z] = toXZ(lon, lat);
  return groundAt(x, z);
}

/** The lowest ground under a footprint (scene [x, z] points): what a building on a slope stands on. */
export function groundUnder(pts: [number, number][]): number {
  if (!hasGround() || !pts.length) return 0;
  let m = Infinity;
  for (const [x, z] of pts) m = Math.min(m, groundAt(x, z));
  return m;
}

import { isLand } from '../../city/layers/land';
import type { XZ } from '../../city/layers/moments-fire';

/**
 * Where the Thames is, for the moments that play on it (the frost fair's ice,
 * the fireworks barges, the festival's festoon lights along the banks): a
 * grid over a stretch of the river sampled from the land layer's mask
 * (isLand, which knows the wider river before the Embankment).
 */

type LL = [number, number];

export interface RiverGrid {
  /** Scene rect and cell size (scene units). */
  x0: number;
  z0: number;
  step: number;
  w: number;
  h: number;
  /** 1 = water, row-major from (x0, z0). */
  water: Uint8Array;
}

/** The river between lon0 and lon1 (south..north lat), as water cells in `year`. */
export function riverGrid(toXZ: (lon: number, lat: number) => XZ, sw: LL, ne: LL, year: number, step = 2): RiverGrid {
  const [x0, z1] = toXZ(sw[0], sw[1]);
  const [x1, z0] = toXZ(ne[0], ne[1]);
  const w = Math.max(1, Math.ceil((x1 - x0) / step));
  const h = Math.max(1, Math.ceil((z1 - z0) / step));
  const water = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    const z = z0 + (j + 0.5) * step;
    for (let i = 0; i < w; i++) water[j * w + i] = isLand(x0 + (i + 0.5) * step, z, year) ? 0 : 1;
  }
  return { x0, z0, step, w, h, water };
}

export const wet = (g: RiverGrid, i: number, j: number) => i >= 0 && j >= 0 && i < g.w && j < g.h && g.water[j * g.w + i] === 1;

/** Is scene (x, z) on the river? */
export const onRiver = (g: RiverGrid, x: number, z: number) => wet(g, Math.floor((x - g.x0) / g.step), Math.floor((z - g.z0) / g.step));

/** n points down the middle of the river, west to east, spread evenly by x (null where the column is dry). */
export function midstream(g: RiverGrid, n: number): XZ[] {
  const out: XZ[] = [];
  for (let k = 0; k < n; k++) {
    const i = Math.min(g.w - 1, Math.floor(((k + 0.5) / n) * g.w));
    // The longest run of water in this column: the river, not a dock or a pond.
    let best = [-1, -1];
    let run = -1;
    for (let j = 0; j <= g.h; j++) {
      if (j < g.h && wet(g, i, j)) {
        if (run < 0) run = j;
      } else if (run >= 0) {
        if (j - run > best[1] - best[0]) best = [run, j];
        run = -1;
      }
    }
    if (best[0] < 0) continue;
    out.push([g.x0 + (i + 0.5) * g.step, g.z0 + ((best[0] + best[1]) / 2) * g.step]);
  }
  return out;
}

/** Land cells at the water's edge (the river walls, both banks), thinned to about one per `spacing` scene units. */
export function riverbanks(g: RiverGrid, spacing = 4): XZ[] {
  const out: XZ[] = [];
  const taken = new Set<string>();
  for (let j = 0; j < g.h; j++) {
    for (let i = 0; i < g.w; i++) {
      if (wet(g, i, j)) continue;
      if (!(wet(g, i, j - 1) || wet(g, i, j + 1) || wet(g, i - 1, j) || wet(g, i + 1, j))) continue;
      const x = g.x0 + (i + 0.5) * g.step;
      const z = g.z0 + (j + 0.5) * g.step;
      const key = `${Math.floor(x / spacing)},${Math.floor(z / spacing)}`;
      if (taken.has(key)) continue;
      taken.add(key);
      out.push([x, z]);
    }
  }
  return out;
}

/** The nearest water cell to (x, z) within r scene units (or the point itself if none). */
export function snapToWater(g: RiverGrid, x: number, z: number, r = 40): XZ {
  const ci = Math.floor((x - g.x0) / g.step);
  const cj = Math.floor((z - g.z0) / g.step);
  const R = Math.ceil(r / g.step);
  let best: XZ = [x, z];
  let bd = Infinity;
  for (let dj = -R; dj <= R; dj++) {
    for (let di = -R; di <= R; di++) {
      if (!wet(g, ci + di, cj + dj)) continue;
      // Prefer cells with water all round (mid-river, not the edge).
      const inner = wet(g, ci + di + 2, cj + dj) && wet(g, ci + di - 2, cj + dj) && wet(g, ci + di, cj + dj + 2) && wet(g, ci + di, cj + dj - 2);
      const d = di * di + dj * dj + (inner ? 0 : 30);
      if (d < bd) {
        bd = d;
        best = [g.x0 + (ci + di + 0.5) * g.step, g.z0 + (cj + dj + 0.5) * g.step];
      }
    }
  }
  return best;
}

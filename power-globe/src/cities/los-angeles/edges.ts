import type { Extent, LandData, Ring } from '../../city/layers/land-data';
import { BOUNDS } from '../../city/geo';

/**
 * The map's edges. Beyond the map the engine's land layer stretches its
 * edge pixels outward (flat quads out to 40 km, the land, city and park
 * masks clamped to their edge): land that crosses the edge runs on as a
 * straight band to the horizon. On Los Angeles's south edge (33.72°N) that
 * is the tip of San Pedro and the Huntington Beach shore - bands of land
 * across the open Pacific - and on every edge the built-up city's and the
 * parks' outlines - stripes of city and green across the hills beyond.
 *
 * A stopgap until the engine clamps to something better (see the config
 * agent's report): trim, in place and before any layer reads them, the land
 * along the south edge (the sea beyond is then sea) and the city's extent
 * and the parks along all four edges (the land beyond is then plain
 * countryside): the land and the parks by a strip a few mask pixels wide
 * (~150 m) - nothing you can see inside the map; the city's extent by ~800 m, as its mask is blurred
 * (the built-up city then ends a little short of the map's far edges, as
 * the countryside beyond begins).
 *
 * TODO(engine): drop once land.ts / land-mask.ts draw beyond the map from
 * something other than the clamped edge (e.g. sea outside the land rings'
 * extent, countryside outside extent.json).
 */

/** Degrees: the land and the parks (sharp in the masks) by ~150 m, the city's extent (blurred ~250 m in its mask) by ~800 m. */
const MARGIN = 0.0015;
const EXTENT_MARGIN = 0.008;

type Edge = 'w' | 's' | 'e' | 'n';

/** Sutherland-Hodgman: the ring clipped to one side of an axis-aligned line. */
function clipEdge(ring: Ring, edge: Edge, v: number): Ring {
  const inside = (p: [number, number]) => (edge === 'w' ? p[0] >= v : edge === 'e' ? p[0] <= v : edge === 's' ? p[1] >= v : p[1] <= v);
  const cut = (a: [number, number], b: [number, number]): [number, number] => {
    if (edge === 'w' || edge === 'e') {
      const t = (v - a[0]) / (b[0] - a[0]);
      return [v, a[1] + (b[1] - a[1]) * t];
    }
    const t = (v - a[1]) / (b[1] - a[1]);
    return [a[0] + (b[0] - a[0]) * t, v];
  };
  const out: Ring = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[(i + ring.length - 1) % ring.length];
    const b = ring[i];
    const ia = inside(a),
      ib = inside(b);
    if (ib) {
      if (!ia) out.push(cut(a, b));
      out.push(b);
    } else if (ia) out.push(cut(a, b));
  }
  return out;
}

function clip(ring: Ring, edges: Edge[], m = MARGIN): Ring {
  const [W, S, E, N] = BOUNDS;
  const at: Record<Edge, number> = { w: W + m, s: S + m, e: E - m, n: N - m };
  let r = ring;
  for (const e of edges) {
    if (r.length < 3) break;
    r = clipEdge(r, e, at[e]);
  }
  return r;
}

const done = new WeakSet<object>();

/** Trims land.json's land (south edge) and parks (all edges), and extent.json's rings (all edges), in place. */
export function trimEdges(land: LandData | null, extent: Extent[] | null): void {
  const ALL: Edge[] = ['w', 's', 'e', 'n'];
  if (land && !done.has(land)) {
    done.add(land);
    if (land.land) land.land = land.land.map((r) => clip(r, ['s'])).filter((r) => r.length >= 3);
    if (land.parks) land.parks = land.parks.map((p) => ({ ...p, ring: clip(p.ring, ALL) })).filter((p) => p.ring.length >= 3);
    marinaDelRey(land);
  }
  if (extent && !done.has(extent)) {
    done.add(extent);
    for (const e of extent) e.rings = e.rings.map((r) => clip(r, ALL, EXTENT_MARGIN)).filter((r) => r.length >= 3);
  }
}

/**
 * Marina del Rey, dug out of the Ballona wetlands in 1960-65: land.json has
 * today's basins as a lake (water in every year), and the engine has no
 * "dug" water that appears in its year. Its basins become strips of river
 * opened in 1962 instead (rivers appear in their year; the fabric keeps off
 * them always, which is right for the wetlands before).
 * TODO(engine): reclaim.json entries with `dug: true` (water from the year).
 */
function marinaDelRey(land: LandData): void {
  const holes = land.holes;
  if (!holes) return;
  const k = holes.findIndex((r) => {
    if (r.length < 30) return false;
    let x = 0, y = 0;
    for (const [a, b] of r) { x += a / r.length; y += b / r.length; }
    return Math.abs(x + 118.4507) < 0.004 && Math.abs(y - 33.9759) < 0.004;
  });
  if (k < 0) return;
  const ring = holes[k];
  holes.splice(k, 1);
  let y0 = Infinity, y1 = -Infinity;
  for (const [, b] of ring) { y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  const step = 0.00032; // ~35 m between strips, each 60 m wide
  const strips: { name: string; width: number; line: [number, number][]; opened: number }[] = [];
  for (let lat = y0 + step / 2; lat < y1; lat += step) {
    // Where this parallel crosses the basins' outline.
    const xs: number[] = [];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > lat !== yj > lat) xs.push(xi + ((lat - yi) * (xj - xi)) / (yj - yi));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const pad = 0.0002;
      if (xs[i + 1] - xs[i] < 0.0003) continue;
      strips.push({ name: '', width: 60, line: [[xs[i] + pad, lat], [xs[i + 1] - pad, lat]], opened: 1962 });
    }
  }
  (land.rivers ??= []).push(...strips);
}

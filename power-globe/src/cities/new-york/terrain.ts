import type { CityContext, CityLayer } from '../../city/types';
import { resetGround } from '../../city/ground';
import type { LandData } from '../../city/layers/land-data';
import { BOUNDS, metresPerDegree } from '../../city/geo';
import { smooth } from '../../city/layers/atmo-terrain';

/**
 * New York's ground, in metres (real heights, rounded):
 *
 * In the map (CityConfig.ground) - mostly low, with a few real hills:
 * - the Hudson Palisades: the trap-rock cliff on the river's west bank,
 *   from Bergen Hill in Jersey City (30 m) by Weehawken (55 m) and Fort Lee
 *   (90 m) to Alpine (160 m), falling gently west to the Hackensack meadows;
 *   Castle Point in Hoboken; Snake Hill in the meadows;
 * - Manhattan's spine (Murray Hill, the Upper West Side), Morningside
 *   Heights over Harlem, and the schist ridge of Washington Heights - Bennett
 *   Park, 81 m, the island's highest ground - with Fort Tryon and Inwood Hill;
 * - the Bronx's Riverdale and Fordham ridges, rising into Yonkers;
 * - the terminal moraine across Brooklyn and Queens: Battle Hill in
 *   Green-Wood (66 m), Lookout Hill in Prospect Park, Highland Park, Forest
 *   Park; Brooklyn Heights' bluff;
 * - Staten Island's serpentine ridge to Todt Hill (125 m);
 * - the First Watchung Mountain beyond Newark (Eagle Rock, 185 m), on the
 *   map's western edge.
 * The ground is 0 on and along the water (from land.json, by the
 * `nyGround` layer, which must run before the land layer) and falls to 0 at
 * the map's edge.
 *
 * Beyond the map (CityConfig.terrain): the Watchungs, the Ramapos and the
 * Hudson Highlands (Bear Mountain, Storm King), the Palisades to Hook
 * Mountain, the New Jersey Highlands and the Kittatinny ridge far to the
 * west, Long Island's moraine (Jayne's Hill), the Atlantic Highlands by
 * Sandy Hook.
 */

/**
 * The hills inside the map (Washington Heights, the Palisades, Fort Lee,
 * Union City, Brooklyn's moraine, Staten Island's ridge): on - the city
 * fabric stands on the ground. `?flat` in the URL turns them off.
 */
export const NY_HILLS = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('flat'));

type Pt = [number, number, number, number]; // lon, lat, height m, half-width m

const KX = 84_400; // metres per degree of longitude at 40.7°N
const KY = 111_030;

/** A ridge: heights along a line, falling off across it (cosine² over the half-width). */
function ridge(pts: Pt[]): { box: [number, number, number, number]; at(lon: number, lat: number): number } {
  let w = Infinity,
    s = Infinity,
    e = -Infinity,
    n = -Infinity;
  for (const [lon, lat, , hw] of pts) {
    w = Math.min(w, lon - hw / KX);
    e = Math.max(e, lon + hw / KX);
    s = Math.min(s, lat - hw / KY);
    n = Math.max(n, lat + hw / KY);
  }
  return {
    box: [w, s, e, n],
    at(lon, lat) {
      if (lon < w || lon > e || lat < s || lat > n) return 0;
      let best = 0;
      const one = pts.length === 1;
      for (let i = 0; i < (one ? 1 : pts.length - 1); i++) {
        const a = pts[i];
        const b = one ? a : pts[i + 1];
        const ax = (a[0] - lon) * KX,
          ay = (a[1] - lat) * KY;
        const dx = (b[0] - a[0]) * KX,
          dy = (b[1] - a[1]) * KY;
        const l2 = dx * dx + dy * dy;
        const u = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
        const px = ax + dx * u,
          py = ay + dy * u;
        const d = Math.hypot(px, py);
        const hw = a[3] + (b[3] - a[3]) * u;
        if (d >= hw) continue;
        const h = a[2] + (b[2] - a[2]) * u;
        const c = Math.cos((d / hw) * Math.PI * 0.5);
        best = Math.max(best, h * c * c);
      }
      return best;
    },
  };
}

// ------------------------------------------------------------------ in the map

/** The Palisades' cliff line [lat, lon] and the cliff top's height (m) there. */
const CLIFF: [number, number, number][] = [
  [40.7, -74.06, 22], [40.72, -74.054, 30], [40.73, -74.048, 35], [40.74, -74.041, 45], [40.75, -74.033, 55],
  [40.76, -74.025, 55], [40.77, -74.0185, 60], [40.78, -74.0085, 62], [40.79, -74.0005, 68], [40.8, -73.9955, 72],
  [40.81, -73.9875, 78], [40.82, -73.9795, 82], [40.83, -73.9735, 86], [40.84, -73.9705, 88], [40.85, -73.9645, 92],
  [40.86, -73.9585, 100], [40.87, -73.9545, 108], [40.88, -73.9495, 118], [40.89, -73.9445, 125], [40.9, -73.9395, 132],
  [40.92, -73.9315, 142], [40.94, -73.925, 150], [40.96, -73.918, 155], [40.98, -73.911, 160], [41.0, -73.905, 160],
];

function cliffAt(lat: number): [number, number] | null {
  if (lat < CLIFF[0][0] - 0.02 || lat > CLIFF[CLIFF.length - 1][0]) return null;
  for (let i = 0; i < CLIFF.length - 1; i++) {
    const a = CLIFF[i],
      b = CLIFF[i + 1];
    if (lat <= b[0]) {
      const u = Math.max(0, (lat - a[0]) / (b[0] - a[0]));
      return [a[1] + (b[1] - a[1]) * u, (a[2] + (b[2] - a[2]) * u) * smooth(40.68, 40.71, lat)];
    }
  }
  return null;
}

/** The Palisades: a steep east face, a broad top falling gently west to the meadows. */
function palisades(lon: number, lat: number): number {
  if (lon > -73.89 || lon < -74.12) return 0;
  const c = cliffAt(lat);
  if (!c) return 0;
  const d = (c[0] - lon) * KX; // metres west of the cliff's edge
  if (d < -200 || d > 3800) return 0;
  return c[1] * smooth(-170, 20, d) * (1 - 0.75 * smooth(500, 2600, d)) * (1 - smooth(2600, 3800, d));
}

const RIDGES = [
  // Manhattan's spine: the Battery, the Village, Murray Hill, the Upper West Side.
  ridge([[-74.013, 40.704, 5, 450], [-74.005, 40.716, 8, 700], [-73.996, 40.735, 10, 900], [-73.982, 40.749, 24, 900], [-73.973, 40.768, 25, 900], [-73.965, 40.785, 30, 800], [-73.958, 40.796, 22, 700]]),
  // Morningside Heights, its escarpment over Harlem.
  ridge([[-73.972, 40.795, 24, 500], [-73.964, 40.806, 40, 420], [-73.959, 40.815, 38, 400], [-73.954, 40.82, 30, 380]]),
  // Hamilton Heights, Washington Heights to Bennett Park (81 m), Fort Tryon, Inwood Hill.
  ridge([[-73.953, 40.818, 36, 420], [-73.947, 40.83, 52, 450], [-73.941, 40.843, 68, 450], [-73.9375, 40.854, 81, 420], [-73.9325, 40.862, 72, 380], [-73.927, 40.869, 58, 330], [-73.925, 40.873, 60, 300]]),
  // The Bronx: Riverdale's ridge into Yonkers; the Fordham ridge; the Grand Concourse.
  ridge([[-73.914, 40.876, 40, 600], [-73.909, 40.89, 70, 700], [-73.905, 40.905, 82, 700], [-73.9, 40.92, 75, 700], [-73.893, 40.945, 95, 800], [-73.885, 40.975, 110, 900]]),
  ridge([[-73.925, 40.832, 28, 600], [-73.907, 40.853, 45, 700], [-73.895, 40.875, 50, 700], [-73.884, 40.9, 58, 800], [-73.872, 40.94, 70, 900], [-73.865, 40.975, 80, 1000]]),
  ridge([[-73.85, 40.9, 30, 1600], [-73.81, 40.94, 50, 1800], [-73.78, 40.975, 60, 1800]]),
  // The terminal moraine: Bay Ridge, Green-Wood's Battle Hill (66 m), Prospect Park, Highland Park, Forest Park, into Long Island.
  ridge([
    [-74.03, 40.633, 25, 700], [-74.006, 40.647, 45, 800], [-73.99, 40.656, 66, 600], [-73.971, 40.662, 58, 700],
    [-73.963, 40.673, 55, 650], [-73.935, 40.676, 40, 700], [-73.905, 40.681, 45, 700], [-73.887, 40.688, 60, 700],
    [-73.86, 40.699, 55, 800], [-73.83, 40.706, 50, 800], [-73.8, 40.712, 45, 900], [-73.77, 40.72, 55, 1000],
    [-73.72, 40.735, 62, 1100], [-73.66, 40.75, 70, 1200],
  ]),
  // The outwash plain south of it, falling to the sea.
  ridge([[-73.99, 40.645, 14, 2200], [-73.93, 40.665, 16, 2600], [-73.86, 40.69, 18, 2600], [-73.76, 40.715, 22, 2800], [-73.67, 40.74, 24, 2800]]),
  // Brooklyn Heights' bluff over the East River.
  ridge([[-73.998, 40.689, 18, 380], [-73.996, 40.697, 20, 330], [-73.993, 40.702, 12, 280]]),
  // Northern Queens: Astoria, the hills of Flushing and Bayside.
  ridge([[-73.92, 40.765, 18, 1500], [-73.85, 40.755, 22, 2000], [-73.78, 40.76, 35, 2400], [-73.73, 40.77, 40, 2200]]),
  // Staten Island: the serpentine ridge from St. George by Grymes Hill to Todt Hill (125 m) and LaTourette; its rolling ground.
  ridge([[-74.077, 40.638, 55, 700], [-74.09, 40.621, 90, 900], [-74.104, 40.606, 115, 1000], [-74.112, 40.597, 125, 1100], [-74.126, 40.583, 100, 1000], [-74.146, 40.566, 50, 900]]),
  ridge([[-74.15, 40.62, 20, 3500], [-74.2, 40.56, 18, 3000], [-74.22, 40.52, 15, 2600]]),
  // Hudson County's Bergen Hill, south of the Palisades, down to Bayonne.
  ridge([[-74.118, 40.655, 14, 800], [-74.093, 40.684, 24, 800], [-74.072, 40.713, 30, 750]]),
  // Castle Point, Hoboken; Snake Hill in the meadows.
  ridge([[-74.0245, 40.7445, 30, 260]]),
  ridge([[-74.078, 40.769, 48, 380]]),
  // The First Watchung Mountain: South Mountain, Eagle Rock (185 m), Garret Mountain; the piedmont below it.
  ridge([[-74.39, 40.69, 150, 900], [-74.32, 40.735, 162, 900], [-74.27, 40.765, 172, 900], [-74.246, 40.8, 185, 900], [-74.226, 40.83, 172, 900], [-74.205, 40.87, 160, 900], [-74.183, 40.9, 152, 800], [-74.17, 40.93, 140, 800], [-74.17, 41.0, 120, 800]]),
  ridge([[-74.4, 40.66, 70, 4500], [-74.33, 40.72, 85, 4500], [-74.28, 40.78, 90, 4200], [-74.25, 40.84, 85, 4000], [-74.22, 40.9, 70, 3500]]),
];

/** Height of the land in the map (metres) before the water's edge and the map's edge take it down. */
function relief(lon: number, lat: number): number {
  let h = palisades(lon, lat);
  for (const r of RIDGES) {
    const v = r.at(lon, lat);
    if (v > h) h = v;
  }
  return h;
}

// The water mask: metres from the nearest water, on a grid over the map (made from land.json by nyGround()).
let shore: { w: number; h: number; d: Float32Array; cell: [number, number] } | null = null;

function shoreDistance(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, , , N] = BOUNDS;
  const fx = (lon - W) / shore.cell[0];
  const fy = (N - lat) / shore.cell[1];
  const i = Math.max(0, Math.min(shore.w - 1, Math.round(fx)));
  const j = Math.max(0, Math.min(shore.h - 1, Math.round(fy)));
  return shore.d[j * shore.w + i];
}

/** CityConfig.ground: metres at [lon, lat] inside the map; 0 on the water and along it, and at the map's edge. */
export function nyGround(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, S, E, N] = BOUNDS;
  const edge = Math.min((lon - W) * KX, (E - lon) * KX, (lat - S) * KY, (N - lat) * KY);
  if (edge <= 0) return 0;
  const h = relief(lon, lat);
  if (h <= 0.05) return 0;
  return h * smooth(30, 200, shoreDistance(lon, lat)) * smooth(0, 2500, edge);
}

/**
 * Reads land.json and measures every point's distance from the water (the
 * sea, the rivers and the kills) so that nyGround keeps the shore at sea
 * level. Draws nothing; list it before land() in the layers.
 */
export function groundMask(): CityLayer {
  return {
    id: 'ny-ground',
    async init(ctx: CityContext) {
      if (!NY_HILLS) return;
      const data = await ctx.data<LandData>('land.json');
      if (!data?.land?.length) {
        shore = null;
        return;
      }
      const [W, S, E, N] = BOUNDS;
      const [mx, mz] = metresPerDegree();
      const CELL = 40; // metres
      const w = Math.ceil(((E - W) * mx) / CELL) + 1;
      const h = Math.ceil(((N - S) * mz) / CELL) + 1;
      const cell: [number, number] = [(E - W) / (w - 1), (N - S) / (h - 1)];
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext('2d', { willReadFrequently: true })!;
      const px = (lon: number) => (lon - W) / cell[0] + 0.5;
      const py = (lat: number) => (N - lat) / cell[1] + 0.5;
      const path = (ring: [number, number][]) => {
        g.beginPath();
        ring.forEach(([lon, lat], i) => (i ? g.lineTo(px(lon), py(lat)) : g.moveTo(px(lon), py(lat))));
        g.closePath();
      };
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff';
      for (const r of data.land) {
        path(r);
        g.fill();
      }
      g.fillStyle = '#000';
      for (const r of data.holes ?? []) {
        path(r);
        g.fill();
      }
      g.strokeStyle = '#000';
      g.lineCap = 'round';
      g.lineJoin = 'round';
      for (const r of data.rivers ?? []) {
        g.lineWidth = Math.max(1, (r.width || 20) / CELL);
        g.beginPath();
        r.line.forEach(([lon, lat], i) => (i ? g.lineTo(px(lon), py(lat)) : g.moveTo(px(lon), py(lat))));
        g.stroke();
      }
      const img = g.getImageData(0, 0, w, h).data;
      canvas.width = canvas.height = 0;
      // Distance from the water: a two-pass chamfer transform, in metres.
      const d = new Float32Array(w * h);
      for (let k = 0; k < w * h; k++) d[k] = img[k * 4] > 127 ? 1e6 : 0;
      const A = CELL,
        B = CELL * Math.SQRT2;
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const k = j * w + i;
          let v = d[k];
          if (v === 0) continue;
          if (i > 0) v = Math.min(v, d[k - 1] + A);
          if (j > 0) {
            v = Math.min(v, d[k - w] + A);
            if (i > 0) v = Math.min(v, d[k - w - 1] + B);
            if (i < w - 1) v = Math.min(v, d[k - w + 1] + B);
          }
          d[k] = v;
        }
      for (let j = h - 1; j >= 0; j--)
        for (let i = w - 1; i >= 0; i--) {
          const k = j * w + i;
          let v = d[k];
          if (v === 0) continue;
          if (i < w - 1) v = Math.min(v, d[k + 1] + A);
          if (j < h - 1) {
            v = Math.min(v, d[k + w] + A);
            if (i < w - 1) v = Math.min(v, d[k + w + 1] + B);
            if (i > 0) v = Math.min(v, d[k + w - 1] + B);
          }
          d[k] = v;
        }
      shore = { w, h, d, cell };
      // The ground's grid may have been sampled (flat) before the mask was in.
      resetGround();
    },
    setYear() {},
  };
}

// ------------------------------------------------------------------ beyond the map

/** Land or sea beyond the map (coarse coasts): the ocean off Long Island and New Jersey, the Lower Bay, Long Island Sound, the Hudson. */
function landShare(lon: number, lat: number): number {
  // The Atlantic south of Long Island's barrier beaches.
  if (lon > -73.95 && lat < 40.58 + (lon + 73.95) * 0.1) return 0;
  // The Lower Bay and Raritan Bay.
  if (lat < 40.5 && lat > 40.43 && lon > -74.27 && lon < -73.95) return 0;
  // The ocean off the Jersey Shore.
  if (lat < 40.43 && lon > -74.0 - (40.43 - lat) * 0.12) return 0;
  // Long Island Sound, between Long Island's north shore and Connecticut's.
  if (lon > -73.78) {
    const li = lon < -73.5 ? 40.8 + ((lon + 73.78) / 0.28) * 0.1 : 40.9 + ((lon + 73.5) / 0.75) * 0.07;
    const ct = lon < -73.4 ? 40.88 + ((lon + 73.78) / 0.38) * 0.19 : 41.07 + ((lon + 73.4) / 0.65) * 0.2;
    if (lat > li && lat < ct) return 0;
  }
  // The Hudson above the map, the Tappan Zee wide.
  if (lat > 40.98 && lat < 41.5) {
    const c = lat < 41.1 ? -73.905 + (lat - 40.98) * 0.1 : lat < 41.2 ? -73.893 - (lat - 41.1) * 0.55 : -73.948 - (lat - 41.2) * 0.1;
    const half = lat > 41.03 && lat < 41.17 ? 0.025 : 0.008;
    if (Math.abs(lon - c) < half) return 0;
  }
  return 1;
}

const FAR = [
  // The Watchungs beyond the map: the First and Second mountains to the south-west.
  ridge([[-74.39, 40.69, 150, 1200], [-74.47, 40.64, 140, 1200], [-74.58, 40.58, 130, 1200]]),
  ridge([[-74.2, 40.98, 180, 1200], [-74.25, 40.9, 200, 1300], [-74.31, 40.82, 200, 1300], [-74.37, 40.75, 190, 1300], [-74.46, 40.68, 170, 1300], [-74.6, 40.61, 150, 1300]]),
  // The Palisades north to Hook Mountain and High Tor.
  ridge([[-73.906, 41.0, 160, 1200], [-73.915, 41.06, 150, 1300], [-73.91, 41.12, 220, 1600], [-73.98, 41.18, 250, 1800]]),
  // The Ramapo Mountains and the Hudson Highlands: Bear Mountain (390 m), Storm King, Breakneck Ridge.
  ridge([[-74.35, 41.02, 330, 5000], [-74.22, 41.12, 380, 6000], [-74.08, 41.24, 400, 6500], [-73.98, 41.31, 390, 6000], [-73.95, 41.42, 420, 5500], [-73.85, 41.48, 380, 5000]]),
  // The New Jersey Highlands, and the Kittatinny ridge far to the west.
  ridge([[-74.95, 40.6, 300, 9000], [-74.75, 40.82, 400, 10000], [-74.55, 41.05, 420, 9000], [-74.4, 41.25, 380, 8000]]),
  ridge([[-75.2, 40.92, 450, 2500], [-75.0, 41.05, 460, 2500], [-74.8, 41.22, 480, 2500], [-74.65, 41.35, 500, 2500]]),
  ridge([[-74.75, 40.47, 170, 3500]]),
  // Westchester and Connecticut's rolling hills.
  ridge([[-73.85, 41.05, 150, 9000], [-73.65, 41.15, 200, 10000], [-73.3, 41.3, 250, 12000], [-72.95, 41.45, 280, 12000]]),
  // Long Island's moraines: Jayne's Hill (122 m), the north shore's hills.
  ridge([[-73.66, 40.75, 70, 2500], [-73.52, 40.79, 100, 3000], [-73.42, 40.81, 122, 3000], [-73.2, 40.84, 90, 3000], [-72.95, 40.87, 80, 3000], [-72.75, 40.9, 70, 3000]]),
  ridge([[-73.6, 40.86, 60, 3500], [-73.3, 40.89, 70, 3500], [-73.0, 40.93, 60, 3000]]),
  // The Atlantic Highlands by Sandy Hook (Mount Mitchill, 81 m).
  ridge([[-74.0, 40.41, 80, 2500], [-74.08, 40.4, 65, 3000], [-74.18, 40.39, 40, 3500]]),
];

/** CityConfig.terrain: the land beyond the map, in metres. */
export function nyTerrain(lon: number, lat: number): number {
  let h = palisades(lon, lat);
  for (const r of FAR) {
    const v = r.at(lon, lat);
    if (v > h) h = v;
  }
  return h * landShare(lon, lat);
}

/** Where the terrain is drawn: out to the Kittatinny ridge, the Highlands and the middle of Long Island. */
export const NY_TERRAIN_EXTENT: [number, number, number, number] = [-75.25, 39.95, -72.75, 41.6];

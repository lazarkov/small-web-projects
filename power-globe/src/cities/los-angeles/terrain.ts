import type { TerrainPeak } from '../../city/config';
import { resetGround } from '../../city/ground';
import type { CityContext, CityLayer } from '../../city/types';
import type { Extent, LandData, Reclaim } from '../../city/layers/land-data';
import { BOUNDS, metresPerDegree, toXZ } from '../../city/geo';
import { noise, ridged, smooth } from '../../city/layers/atmo-terrain';
import { trimEdges } from './edges';

/**
 * Los Angeles's ground, in metres - the hills over the basin's floor (real
 * heights from USGS topographic maps, rounded and smoothed, less the height
 * of the plain they rise from: the basin itself is drawn flat, so the
 * Valley's 250 m and the coast's 0 m are the same level here).
 *
 * In the map (CityConfig.ground):
 * - the Santa Monica Mountains from Malibu's coast east to Griffith Park:
 *   Temescal Ridge and San Vicente Mountain over Pacific Palisades and
 *   Brentwood, Sepulveda Pass (the 405) and the Getty's hill, Bel Air,
 *   Beverly Hills' canyons, Laurel Canyon, the Hollywood Hills with
 *   Cahuenga Peak and Mount Lee, Cahuenga Pass (the 101) and the Hollywood
 *   Bowl's canyon, Mount Hollywood with the Observatory on its shoulder;
 * - the San Gabriel Mountains' front over the San Fernando and San Gabriel
 *   valleys: Mount Lukens (1,547 m) over Tujunga and La Crescenta, Mount
 *   Lowe and Echo Mountain over Altadena, Mount Wilson (1,740 m) over
 *   Pasadena and Sierra Madre, Monrovia Peak;
 * - the Verdugo Mountains, the San Rafael Hills, Mount Washington and the
 *   Repetto, Montecito and Ascot hills, Elysian Park's ridge round Chavez
 *   Ravine;
 * - the Baldwin Hills (152 m), the Ballona bluffs under Westchester and
 *   LAX's mesa, Santa Monica's palisades, Signal Hill and the Dominguez
 *   Hills on the Newport-Inglewood fault, the Montebello and Puente Hills
 *   east of Whittier Narrows, the Santa Susana and Simi Hills' feet at the
 *   Valley's north-west corner;
 * - the Palos Verdes Hills (San Pedro Hill, 450 m) on their peninsula.
 * The ground is 0 at sea and on the landfills (measured from land.json and
 * reclaim.json by the `groundMask` layer, which runs before land()), sinks
 * into a valley round the lakes and rivers (the reservoirs lie in canyons),
 * and falls to 0 at the map's edge.
 *
 * Beyond the map (CityConfig.terrain): the Santa Monica Mountains on west to
 * Point Mugu (Sandstone Peak, 948 m), the Simi Hills and the Santa Susana
 * Mountains (Oat Mountain), the San Gabriels' high country (Mount Islip,
 * Mount Baden-Powell, and Mount San Antonio - "Old Baldy", 3,068 m, with
 * spring snow - its own peak), Cucamonga Peak, the San Jose and Chino
 * Hills, the Santa Ana Mountains (Santiago Peak, 1,734 m) over Orange
 * County, the San Joaquin Hills above Laguna, and Santa Catalina Island
 * (Mount Orizaba, 648 m) out on the Pacific.
 *
 * `?flat` turns the hills off (for comparing).
 */

export const LA_HILLS = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('flat'));

const KX = 92_220; // metres per degree of longitude at 34.05°N
const KY = 110_950;

const smoothFall = (q: number) => (q >= 1 ? 0 : (1 - q * q) * (1 - q * q));

interface Shape {
  box: [number, number, number, number];
  at(lon: number, lat: number): number;
}

// ------------------------------------------------------------------ belts

/**
 * A mountain belt: stations west to east [lon, south foot lat, crest lat,
 * north foot lat, crest height m], linearly between them; the slope rises
 * steeply from each foot (the basin's alluvial plain meets the mountains
 * abruptly) and rounds over the crest. Canyons and spurs come from the noise.
 */
type Station = [number, number, number, number, number];

function belt(st: Station[], grain = 55): Shape {
  let s = Infinity,
    n = -Infinity;
  for (const x of st) (s = Math.min(s, x[1])), (n = Math.max(n, x[3]));
  return {
    box: [st[0][0], s, st[st.length - 1][0], n],
    at(lon, lat) {
      let i = 0;
      while (i < st.length - 2 && lon > st[i + 1][0]) i++;
      const a = st[i],
        b = st[i + 1];
      const u = Math.max(0, Math.min(1, (lon - a[0]) / (b[0] - a[0])));
      const S = a[1] + (b[1] - a[1]) * u;
      const C = a[2] + (b[2] - a[2]) * u;
      const N = a[3] + (b[3] - a[3]) * u;
      const H = a[4] + (b[4] - a[4]) * u;
      if (lat <= S || lat >= N || H <= 0) return 0;
      const t = lat < C ? (lat - S) / (C - S) : (N - lat) / (N - C);
      const shape = (1 - (1 - t) ** 1.6) * smooth(0, 0.1, t);
      const r = ridged(lon * grain + 7.1, lat * grain + 3.3);
      const r2 = ridged(lon * grain * 2.7 + 2.9, lat * grain * 2.7 + 5.1);
      return H * shape * (0.5 + 0.95 * r) * (0.82 + 0.36 * r2);
    },
  };
}

/** The Santa Monica Mountains and the Hollywood Hills, Point Mugu to the Los Angeles River at Griffith Park. */
const SANTA_MONICA: Station[] = [
  [-119.1, 34.1, 34.12, 34.16, 0],
  [-119.05, 34.088, 34.12, 34.17, 420],
  [-118.95, 34.05, 34.11, 34.175, 760], // Sandstone Peak (948 m)
  [-118.85, 34.025, 34.085, 34.15, 640],
  [-118.75, 34.034, 34.09, 34.155, 600],
  [-118.66, 34.036, 34.1, 34.155, 600], // Saddle Peak over Malibu
  [-118.62, 34.037, 34.105, 34.16, 560], // Topanga
  [-118.58, 34.038, 34.1, 34.163, 540],
  [-118.54, 34.041, 34.105, 34.165, 600], // Temescal Ridge (645 m) over Pacific Palisades
  [-118.515, 34.048, 34.125, 34.16, 520], // San Vicente Mountain
  [-118.495, 34.056, 34.127, 34.158, 400],
  [-118.478, 34.068, 34.125, 34.155, 250], // Sepulveda Pass
  [-118.45, 34.077, 34.13, 34.152, 370], // Bel Air
  [-118.42, 34.085, 34.13, 34.148, 350], // Coldwater Canyon, over Beverly Hills
  [-118.38, 34.095, 34.125, 34.143, 330], // Laurel Canyon
  [-118.352, 34.102, 34.123, 34.138, 170], // Cahuenga Pass
  [-118.33, 34.105, 34.134, 34.15, 420], // Cahuenga Peak, Mount Lee
  [-118.3, 34.108, 34.128, 34.152, 380], // Mount Hollywood, the Observatory's shoulder
  [-118.28, 34.115, 34.13, 34.145, 210], // Griffith Park's east end
  [-118.266, 34.126, 34.134, 34.14, 0], // down to the river at the Glendale Narrows
];

/** The San Gabriel Mountains' front range, Sylmar to Azusa and on to Cajon Pass (the far side falls away slowly into the high country). */
const SAN_GABRIEL: Station[] = [
  [-118.62, 34.36, 34.4, 34.5, 0],
  [-118.5, 34.315, 34.36, 34.52, 700], // over Sylmar and the Newhall Pass
  [-118.42, 34.292, 34.335, 34.52, 850], // over Lakeview Terrace
  [-118.33, 34.263, 34.3, 34.5, 950], // over Sunland and Tujunga
  [-118.25, 34.236, 34.268, 34.5, 1080], // Mount Lukens (1,547 m) over La Crescenta
  [-118.19, 34.216, 34.255, 34.5, 1050], // over La Cañada Flintridge
  [-118.13, 34.198, 34.235, 34.5, 1330], // Mount Lowe, Echo Mountain, over Altadena
  [-118.065, 34.178, 34.224, 34.5, 1420], // Mount Wilson (1,740 m) over Pasadena and Sierra Madre
  [-118.0, 34.168, 34.222, 34.5, 1350], // Monrovia Peak
  [-117.93, 34.153, 34.212, 34.5, 1250], // over Duarte and Azusa
  [-117.85, 34.14, 34.21, 34.5, 1250], // over Glendora
  [-117.75, 34.13, 34.215, 34.48, 1450], // over Claremont
  [-117.62, 34.15, 34.225, 34.45, 2100], // Cucamonga Peak (2,700 m)
  [-117.5, 34.16, 34.24, 34.42, 1800],
  [-117.4, 34.2, 34.27, 34.4, 1100], // Cajon Pass
  [-117.3, 34.22, 34.28, 34.4, 900],
];

// ------------------------------------------------------------------ ridges and domes

/** A ridge: points [lon, lat, crest height m, half-width m], falling off across it to 0 at the half-width. */
type RidgePt = [number, number, number, number];
/** A dome: centre [lon, lat], radii [east-west, north-south] metres, height m (Gaussian, about 0 beyond 2.5 radii). */
type Dome = [number, number, number, number, number];

function ridge(pts: RidgePt[], grain = 0): Shape {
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
      let best = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const ax = (lon - a[0]) * KX,
          ay = (lat - a[1]) * KY;
        const dx = (b[0] - a[0]) * KX,
          dy = (b[1] - a[1]) * KY;
        const l2 = dx * dx + dy * dy;
        const u = Math.max(0, Math.min(1, (ax * dx + ay * dy) / l2));
        const d = Math.hypot(ax - dx * u, ay - dy * u);
        const hw = a[3] + (b[3] - a[3]) * u;
        if (d >= hw) continue;
        best = Math.max(best, (a[2] + (b[2] - a[2]) * u) * smoothFall(d / hw));
      }
      if (grain && best > 0) best *= 0.7 + 0.55 * ridged(lon * grain + 1.7, lat * grain + 9.2);
      return best;
    },
  };
}

function dome([lon, lat, rx, ry, h]: Dome): Shape {
  const ex = (rx * 2.6) / KX;
  const ey = (ry * 2.6) / KY;
  return {
    box: [lon - ex, lat - ey, lon + ex, lat + ey],
    at(x, y) {
      const u = ((x - lon) * KX) / rx;
      const v = ((y - lat) * KY) / ry;
      return h * Math.exp(-(u * u + v * v) * 1.1);
    },
  };
}

const DOMES: Dome[] = [
  [-118.4745, 34.0788, 520, 420, 150], // the Getty Center's hill, over Brentwood
  [-118.215, 34.103, 1000, 900, 165], // Mount Washington
  [-118.196, 34.087, 900, 700, 115], // Montecito Heights
  [-118.18, 34.07, 900, 600, 95], // the Ascot Hills
  [-118.178, 34.098, 1100, 800, 90], // the Monterey Hills and El Sereno
  [-118.145, 34.06, 1800, 900, 75], // the Repetto Hills, Monterey Park
  [-118.276, 34.101, 900, 650, 65], // the Silver Lake hills
  [-118.262, 34.083, 600, 500, 45], // Echo Park's hills
  [-118.105, 34.036, 1600, 900, 85], // the Montebello Hills
  [-118.168, 33.8045, 700, 650, 100], // Signal Hill
  [-118.255, 33.866, 1300, 1000, 40], // the Dominguez Hills
  [-118.66, 34.255, 4200, 4000, 360], // the Simi Hills, Chatsworth's rocks
  [-118.105, 34.215, 2200, 1600, 260], // the San Gabriels' front: Echo Mountain's spur
];

const RIDGES: { pts: RidgePt[]; grain?: number }[] = [
  // The Verdugo Mountains, Tujunga to Glendale (Verdugo Peak, 950 m).
  { pts: [[-118.375, 34.255, 280, 1300], [-118.335, 34.24, 560, 1900], [-118.297, 34.226, 660, 2100], [-118.265, 34.206, 500, 1800], [-118.243, 34.188, 230, 1200]], grain: 70 },
  // The San Rafael Hills (Flint Peak, 593 m), between Glendale and the Arroyo Seco.
  { pts: [[-118.222, 34.208, 140, 1000], [-118.203, 34.188, 270, 1400], [-118.193, 34.168, 240, 1300], [-118.188, 34.15, 90, 900]], grain: 70 },
  // Elysian Park's ridge, north of Chavez Ravine.
  { pts: [[-118.258, 34.09, 90, 700], [-118.245, 34.083, 110, 700], [-118.232, 34.077, 75, 600]] },
  // The Baldwin Hills (152 m) over Culver City.
  { pts: [[-118.392, 34.022, 85, 1000], [-118.378, 34.015, 120, 1300], [-118.36, 34.005, 110, 1300], [-118.343, 33.992, 45, 900]], grain: 90 },
  // The Palos Verdes Hills: San Pedro Hill (450 m) and the peninsula's crest.
  {
    pts: [[-118.418, 33.79, 160, 2500], [-118.385, 33.772, 330, 3600], [-118.345, 33.752, 430, 3800], [-118.31, 33.739, 300, 3000], [-118.288, 33.728, 110, 1800]],
    grain: 60,
  },
  // The Puente Hills, east of Whittier Narrows, on into the Chino Hills.
  {
    pts: [[-118.065, 34.027, 110, 1500], [-118.03, 34.02, 250, 2200], [-117.99, 34.005, 320, 2600], [-117.95, 33.99, 370, 2800], [-117.88, 33.965, 400, 3000], [-117.8, 33.95, 420, 3500], [-117.72, 33.93, 450, 4000]],
    grain: 60,
  },
  // The Santa Susana Mountains (Oat Mountain, 1,140 m) north of Chatsworth and Porter Ranch.
  { pts: [[-118.78, 34.3, 480, 4000], [-118.66, 34.31, 650, 4200], [-118.585, 34.33, 850, 4500], [-118.52, 34.335, 700, 4200], [-118.47, 34.34, 450, 3500]], grain: 50 },
];

/** Passes and canyons cut through the shapes above: [lon, lat] lines, depth 0..1, half-width m. */
const CUTS: { line: [number, number][]; depth: number; hw: number }[] = [
  // Sepulveda Pass, along the 405.
  { line: [[-118.466, 34.072], [-118.474, 34.0825], [-118.4776, 34.0978], [-118.4815, 34.1104], [-118.4817, 34.1175], [-118.4752, 34.1266], [-118.4713, 34.1369], [-118.4679, 34.1526]], depth: 0.7, hw: 330 },
  // Cahuenga Pass, along the 101, and the Hollywood Bowl's canyon beside it.
  { line: [[-118.3333, 34.1094], [-118.3361, 34.1127], [-118.3387, 34.1199], [-118.3437, 34.1247], [-118.3518, 34.1327], [-118.3654, 34.1397], [-118.3726, 34.1483]], depth: 0.85, hw: 520 },
  // Chavez Ravine.
  { line: [[-118.247, 34.068], [-118.24, 34.0739], [-118.233, 34.079]], depth: 0.8, hw: 350 },
  // The Arroyo Seco, out of the mountains past the Rose Bowl.
  { line: [[-118.175, 34.215], [-118.172, 34.19], [-118.168, 34.165], [-118.17, 34.14]], depth: 0.75, hw: 450 },
];

/** The Ballona bluffs: the edge of the Westchester mesa over the creek's old wetlands, Playa del Rey to the Baldwin Hills. */
const BLUFF: [number, number][] = [[-118.452, 33.957], [-118.432, 33.967], [-118.41, 33.975], [-118.39, 33.984], [-118.372, 33.992]];

function mesa(lon: number, lat: number): number {
  if (lon < -118.47 || lon > -118.33 || lat < 33.86 || lat > 34.0) return 0;
  // Latitude of the bluff at this longitude.
  let b = BLUFF[BLUFF.length - 1][1];
  if (lon <= BLUFF[0][0]) b = BLUFF[0][1];
  else
    for (let i = 0; i < BLUFF.length - 1; i++)
      if (lon <= BLUFF[i + 1][0]) {
        const u = (lon - BLUFF[i][0]) / (BLUFF[i + 1][0] - BLUFF[i][0]);
        b = BLUFF[i][1] + (BLUFF[i + 1][1] - BLUFF[i][1]) * u;
        break;
      }
  const south = (b - lat) * KY; // metres south of the bluff's edge
  if (south <= -40) return 0;
  return 34 * smooth(-40, 280, south) * smooth(33.87, 33.93, lat) * smooth(-118.33, -118.37, lon) * smooth(-118.47, -118.455, lon);
}

/** Santa Monica's palisades: the city's mesa over the beach, from the pier north to Pacific Palisades. */
function palisades(lon: number, lat: number): number {
  if (lat < 34.0 || lat > 34.06 || lon < -118.54 || lon > -118.43) return 0;
  return 30 * smooth(34.005, 34.0135, lat) * smooth(-118.43, -118.46, lon);
}

const SHAPES: Shape[] = [belt(SANTA_MONICA), belt(SAN_GABRIEL, 40), ...DOMES.map(dome), ...RIDGES.map((r) => ridge(r.pts, r.grain))];

// ------------------------------------------------------------------ beyond the map only

const FAR: Shape[] = [
  // The San Gabriels' high country: Strawberry Peak, Mount Islip, Mount Hawkins, Mount Baden-Powell, Baldy's ridges, Cucamonga.
  ridge(
    [
      [-118.3, 34.33, 1350, 7000], [-118.12, 34.3, 1500, 7000], [-117.94, 34.33, 2050, 7500], [-117.84, 34.345, 2300, 7500],
      [-117.765, 34.357, 2550, 7000], [-117.7, 34.32, 2450, 6000], [-117.646, 34.289, 2650, 5500], [-117.586, 34.245, 2300, 5000],
      [-117.48, 34.26, 1700, 6000], [-117.38, 34.28, 1250, 6000],
    ],
    30,
  ),
  // Sierra Pelona and the Topatopa Mountains, north and north-west beyond the Santa Clarita valley.
  ridge([[-118.75, 34.5, 900, 9000], [-118.5, 34.55, 1050, 9000], [-118.3, 34.55, 900, 8000]], 25),
  ridge([[-119.3, 34.48, 1300, 9000], [-119.05, 34.45, 1100, 8000], [-118.85, 34.45, 900, 8000]], 25),
  // The San Jose Hills, Pomona.
  ridge([[-117.92, 34.05, 260, 2500], [-117.84, 34.045, 330, 2800], [-117.76, 34.04, 280, 2500]], 60),
  // The Santa Ana Mountains over Orange County: Sierra Peak, Santiago Peak (1,734 m), on to the south.
  ridge(
    [[-117.73, 33.9, 600, 6000], [-117.66, 33.84, 950, 7000], [-117.59, 33.77, 1250, 8000], [-117.533, 33.711, 1650, 8000], [-117.46, 33.63, 1300, 8000], [-117.38, 33.53, 1050, 8000]],
    35,
  ),
  // The San Joaquin Hills above Newport and Laguna.
  ridge([[-117.87, 33.63, 220, 4000], [-117.8, 33.585, 330, 4500], [-117.72, 33.53, 250, 4000]], 60),
];

/** Santa Catalina Island, 35 km out (Mount Orizaba, 648 m; Black Jack): its height, with its own coast. */
const CATALINA = ridge(
  [[-118.6, 33.478, 200, 2200], [-118.54, 33.455, 450, 3200], [-118.47, 33.41, 600, 4800], [-118.42, 33.385, 640, 5500], [-118.36, 33.355, 520, 4800], [-118.31, 33.32, 300, 3200], [-118.29, 33.31, 120, 1800]],
  55,
);

/** The mainland beyond the map, west of Point Mugu to Dana Point, coarsely (the map has its own coast in land.json). */
const MAINLAND: [number, number][] = [
  [-119.6, 34.42], [-119.3, 34.28], [-119.2, 34.15], [-119.06, 34.085], [-118.95, 34.045], [-118.83, 34.012], [-118.806, 34.0],
  [-118.75, 34.032], [-118.62, 34.037], [-118.52, 34.035], [-118.5, 34.012], [-118.47, 33.99], [-118.445, 33.95], [-118.42, 33.88],
  [-118.395, 33.83], [-118.41, 33.795], [-118.43, 33.77], [-118.41, 33.74], [-118.33, 33.72], [-118.29, 33.705], [-118.25, 33.725],
  [-118.2, 33.75], [-118.1, 33.74], [-118.0, 33.655], [-117.9, 33.6], [-117.78, 33.54], [-117.7, 33.46], [-117.6, 33.38], [-117.4, 33.2],
  [-117.0, 33.0], [-116.6, 33.0], [-116.6, 35.0], [-119.6, 35.0],
];

function inside(ring: [number, number][], lon: number, lat: number): boolean {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i],
      [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

const CUT_BOXES = CUTS.map((c) => {
  const lo = c.line.map((p) => p[0]),
    la = c.line.map((p) => p[1]);
  return { ...c, box: [Math.min(...lo) - c.hw / KX, Math.min(...la) - c.hw / KY, Math.max(...lo) + c.hw / KX, Math.max(...la) + c.hw / KY] };
});

function cutFactor(lon: number, lat: number): number {
  let f = 1;
  for (const c of CUT_BOXES) {
    const b = c.box;
    if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    let best = Infinity;
    for (let i = 0; i < c.line.length - 1; i++) {
      const a = c.line[i],
        b = c.line[i + 1];
      const ax = (lon - a[0]) * KX,
        ay = (lat - a[1]) * KY;
      const dx = (b[0] - a[0]) * KX,
        dy = (b[1] - a[1]) * KY;
      const u = Math.max(0, Math.min(1, (ax * dx + ay * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(ax - dx * u, ay - dy * u));
    }
    if (best < c.hw) f *= 1 - c.depth * smoothFall(best / c.hw);
  }
  return f;
}

function combine(shapes: Shape[], lon: number, lat: number, top0 = 0): number {
  let top = top0;
  let rest = 0;
  for (const s of shapes) {
    const b = s.box;
    if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    const h = s.at(lon, lat);
    if (h <= 0) continue;
    if (h > top) {
      rest += top;
      top = h;
    } else rest += h;
  }
  // The highest shape, with a little of the others under it (shoulders and saddles join up).
  return top + Math.min(rest * 0.22, top * 0.35 + 8);
}

/** The hills' height in metres at [lon, lat] before the water, the shore and the map's edge take it down. */
function relief(lon: number, lat: number): number {
  let g = combine(SHAPES, lon, lat, Math.max(mesa(lon, lat), palisades(lon, lat)));
  // A metre or two over the sea everywhere, and a fine texture of gullies on the slopes.
  const base = 1.5 + (noise(lon * 90, lat * 90) - 0.5);
  if (g < 0.05) return base;
  g *= cutFactor(lon, lat);
  return base + g * (1 + 0.1 * (ridged(lon * 220, lat * 220) - 0.5));
}

// ------------------------------------------------------------------ the water mask

// Metres from the sea (and the landfills) and from the lakes and rivers, on a grid over the map (made by groundMask()).
let mask: { w: number; h: number; sea: Float32Array; inland: Float32Array; cell: [number, number] } | null = null;

function sample(d: Float32Array, lon: number, lat: number): number {
  const m = mask!;
  const [W, , , N] = BOUNDS;
  const fx = Math.max(0, Math.min(m.w - 1.001, (lon - W) / m.cell[0]));
  const fy = Math.max(0, Math.min(m.h - 1.001, (N - lat) / m.cell[1]));
  const i = Math.floor(fx),
    j = Math.floor(fy);
  const u = fx - i,
    v = fy - j;
  const k = j * m.w + i;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + m.w] * (1 - u) + d[k + m.w + 1] * u) * v;
}

// The relief over the map on an 80 m grid, made on first use: the engine samples the ground a couple of million times as a city opens.
let reliefGrid: { key: [number, number, number, number]; w: number; h: number; cell: [number, number]; v: Float32Array } | null = null;

function reliefAt(lon: number, lat: number): number {
  const [W, S, E, N] = BOUNDS;
  const kb = reliefGrid?.key;
  if (!reliefGrid || kb![0] !== W || kb![1] !== S || kb![2] !== E || kb![3] !== N) {
    const key: [number, number, number, number] = [W, S, E, N];
    const w = Math.ceil(((E - W) * KX) / 80) + 1;
    const h = Math.ceil(((N - S) * KY) / 80) + 1;
    const cell: [number, number] = [(E - W) / (w - 1), (N - S) / (h - 1)];
    const v = new Float32Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) v[j * w + i] = relief(W + i * cell[0], N - j * cell[1]);
    reliefGrid = { key, w, h, cell, v };
  }
  const g = reliefGrid;
  const fx = Math.max(0, Math.min(g.w - 1.001, (lon - W) / g.cell[0]));
  const fy = Math.max(0, Math.min(g.h - 1.001, (N - lat) / g.cell[1]));
  const i = Math.floor(fx),
    j = Math.floor(fy);
  const u = fx - i,
    t = fy - j;
  const k = j * g.w + i;
  const d = g.v;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - t) + (d[k + g.w] * (1 - u) + d[k + g.w + 1] * u) * t;
}

/** CityConfig.ground: metres at [lon, lat] inside the map; 0 at sea and on the landfills, and at the map's edge. */
export function laGround(lon: number, lat: number): number {
  const [W, S, E, N] = BOUNDS;
  const edge = Math.min((lon - W) * KX, (E - lon) * KX, (lat - S) * KY, (N - lat) * KY);
  if (edge <= 0) return 0;
  let sea: number;
  let inland = 1e6;
  if (mask) {
    sea = sample(mask.sea, lon, lat);
    inland = sample(mask.inland, lon, lat);
  } else sea = inside(MAINLAND, lon, lat) ? 1e6 : 0;
  if (sea <= 0) return 0;
  const h = reliefAt(lon, lat);
  // A low shore first (the beaches), then the hills - steep where they meet the sea (Malibu, Palos Verdes, the palisades).
  const low = Math.min(h, 2);
  const shore = low * smooth(5, 40, sea) + (h - low) * smooth(20, 260, sea);
  // The lakes and rivers lie in their valleys: the hills fall to them over several hundred metres (the reservoirs fill canyons).
  const wet = smooth(0, 60, inland) * (0.25 + 0.75 * smooth(30, 700, inland));
  return Math.min(shore, low + (h - low) * wet) * smooth(0, 1100, edge);
}

/** Chamfer distance transform in place (metres): cells at 0 are the water. */
function chamfer(d: Float32Array, w: number, h: number, cell: number): void {
  const A = cell;
  const B = cell * Math.SQRT2;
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
  // The water itself reads as 0; the shore's first cell as half a cell out.
  for (let k = 0; k < w * h; k++) if (d[k] > 0) d[k] -= cell / 2;
}

/**
 * Reads land.json and reclaim.json and measures every point's distance from
 * the sea and the landfills (kept at the sea's level) and from the lakes
 * and rivers, so that laGround keeps the shores low and lays the reservoirs
 * in their canyons; and trims the files' outlines along the map's edges
 * (edges.ts). Draws nothing; list it first in the layers.
 */
export function groundMask(): CityLayer {
  return {
    id: 'la-ground',
    async init(ctx: CityContext) {
      mask = null;
      const [data, fill, extent] = await Promise.all([ctx.data<LandData>('land.json'), ctx.data<Reclaim[]>('reclaim.json'), ctx.data<Extent[]>('extent.json')]);
      // The map's edges, before any layer reads the files (edges.ts).
      trimEdges(data, extent);
      if (!LA_HILLS) return;
      if (!data?.land?.length) return;
      const [W, S, E, N] = BOUNDS;
      const [mx, mz] = metresPerDegree();
      const CELL = 50; // metres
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
      // Red: land, not sea and not landfill. Green: not a lake or a river.
      g.fillStyle = '#000';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ff0000';
      for (const r of data.land) {
        path(r);
        g.fill();
      }
      g.fillStyle = '#000';
      for (const r of fill ?? []) {
        path(r.ring);
        g.fill();
      }
      const seaImg = g.getImageData(0, 0, w, h).data;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, w, h);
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
      const wetImg = g.getImageData(0, 0, w, h).data;
      canvas.width = canvas.height = 0;
      const sea = new Float32Array(w * h);
      const inland = new Float32Array(w * h);
      for (let k = 0; k < w * h; k++) {
        sea[k] = seaImg[k * 4] > 127 ? 1e6 : 0;
        inland[k] = wetImg[k * 4] > 127 ? 1e6 : 0;
      }
      chamfer(sea, w, h, CELL);
      chamfer(inland, w, h, CELL);
      mask = { w, h, sea, inland, cell };
      // The ground's grid may have been sampled (flat) before the mask was in.
      resetGround();
    },
    setYear() {},
  };
}

// ------------------------------------------------------------------ the horizon

/** CityConfig.terrain: the land beyond the map, in metres. */
export function laTerrain(lon: number, lat: number): number {
  let h = 0;
  if (inside(MAINLAND, lon, lat)) {
    h = combine(FAR, lon, lat, combine(SHAPES, lon, lat));
    h *= cutFactor(lon, lat);
    // The high desert beyond the San Gabriels and the Santa Clarita valley fall away to the plain.
    h *= 1 - 0.8 * smooth(34.48, 34.62, lat) * smooth(-118.7, -118.4, lon);
  } else {
    const c = CATALINA.at(lon, lat);
    if (c > 0) h = 40 + c;
  }
  if (h <= 0) return 0;
  // The engine eases the horizon in over 6 km past the map's edge; ease it in over about 1 km instead, so the
  // mountains the map's edge cuts through (the San Gabriels, the Santa Monicas) carry on beyond it at their height.
  const [W, S, E, N] = BOUNDS;
  const [bx0, bz1] = toXZ(W, S);
  const [bx1, bz0] = toXZ(E, N);
  const [x, z] = toXZ(lon, lat);
  const edge = Math.min(Math.min(x - bx0, bx1 - x), Math.min(z - bz0, bz1 - z));
  if (edge < 0) {
    const f = smooth(0, -600, edge);
    if (f > 0 && f < 1) h *= Math.min(1 / f, 1 / 0.04) * smooth(0, -90, edge);
  }
  return h;
}

/** Where the terrain is drawn: Point Mugu to Cajon Pass, the Antelope Valley's rim to Catalina. */
export const LA_TERRAIN_EXTENT: [number, number, number, number] = [-119.35, 33.25, -117.25, 34.62];

/** Mount San Antonio ("Old Baldy", 3,068 m): a bare grey summit on the eastern horizon, with spring snow in its bowls. */
export const BALDY: TerrainPeak = {
  name: 'baldy',
  at: [-117.6464, 34.2889],
  radius: 7,
  height(rk, a) {
    // A broad, rounded summit (the "bald" top) and steep flanks cut by bowls - the Baldy Bowl on the south-east.
    const g = noise(Math.cos(a) * 2.5 + 20, Math.sin(a) * 2.5 + 20) * 0.6 + noise(a * 9, rk * 0.8) * 0.4;
    let h = 3068 - 260 * (rk / 1.6) ** 2;
    if (rk > 1.6) h = 2808 - 1500 * ((rk - 1.6) / 5.4) ** 0.85;
    h -= (g - 0.45) * 380 * smooth(0.4, 2, rk);
    // The ridges out to Mount Harwood (west) and Thunder Mountain (north-east) hold their height.
    h += 260 * Math.exp(-(((a - Math.PI) / 0.35) ** 2)) * smooth(0.6, 2.5, rk) * smooth(7, 3, rk);
    h += 200 * Math.exp(-(((a + 0.9) / 0.4) ** 2)) * smooth(0.6, 2.5, rk) * smooth(7, 3, rk);
    return Math.max(900, h);
  },
  // Spring snow: down to about 2,300 m in the bowls and gullies, higher on the sunny south faces.
  snowLine: (rk, a) => 2450 + 250 * Math.sin(a) + (noise(a * 9, rk * 0.8) - 0.5) * 500,
  rock: [1900, 2500],
};

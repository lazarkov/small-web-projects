import type { CityContext, CityLayer } from '../../city/types';
import type { LandData, Reclaim } from '../../city/layers/land-data';
import { BOUNDS, metresPerDegree } from '../../city/geo';
import { blob, noise, ridged, smooth } from '../../city/layers/atmo-terrain';
import { resetGround } from '../../city/ground';

/**
 * San Francisco's ground, in metres above the bay (real heights, rounded and
 * smoothed, from USGS topographic maps).
 *
 * In the map (CityConfig.ground) - a city of hills ("forty-three" or
 * "forty-four", by local count):
 * - the central massif: Mount Sutro (277 m), Twin Peaks (282 m), Mount
 *   Davidson (283 m, the city's highest), Diamond Heights and Glen Canyon
 *   between them, Golden Gate Heights and Forest Hill on the west, Tank
 *   Hill, Mount Olympus, Corona Heights and Buena Vista Park stepping down
 *   north-east toward the Haight;
 * - the old town's hills by the bay: Nob Hill (113 m), Russian Hill (90 m),
 *   Telegraph Hill (84 m) and Rincon Hill (cut down to 30 m in 1869);
 * - Pacific Heights' ridge (Lafayette Park, Alta Plaza, 110-115 m), Presidio
 *   Heights and the Presidio's wooded hills, the bluffs at Fort Point, Lands
 *   End and Lincoln Park, Lone Mountain;
 * - the sand dunes of the Sunset and the Richmond sloping down to Ocean
 *   Beach, the bluffs of Fort Funston;
 * - Potrero Hill (90 m), Bernal Heights (132 m), McLaren Park's ridge, the
 *   Bayview's hill and Hunters Point, Merced Heights;
 * - San Bruno Mountain (400 m) on the county line, Daly City's hills,
 *   Sweeney Ridge (370 m) and the Peninsula's hills above Pacifica;
 * - Yerba Buena Island (105 m), Alcatraz (41 m), Angel Island's Mount
 *   Livermore (240 m);
 * - the Marin Headlands (Hawk Hill, Hill 88, 270-280 m), the hills behind
 *   Sausalito, Tiburon's ridge and Ring Mountain, and Mount Tamalpais
 *   (784 m) over Mill Valley;
 * - the East Bay hills along the Hayward Fault: Grizzly Peak (535 m),
 *   Vollmer Peak (581 m), Round Top, Redwood Peak, falling to the flat
 *   Oakland and Berkeley plain; Albany Hill, Point Richmond's knobs.
 * The ground is 0 on and along the water (the bay, the ocean, the lakes and
 * creeks from land.json - and the landfills of reclaim.json, which stay flat
 * at the water's level: they were the bay) - measured by the `groundMask`
 * layer, which runs before land() - and falls to 0 at the map's edge.
 *
 * Beyond the map (CityConfig.terrain): Mount Diablo (1,173 m) to the east,
 * the East Bay hills on to Mission Peak, the Santa Cruz Mountains down the
 * Peninsula to Loma Prieta, the Diablo Range and Mount Hamilton, Bolinas
 * Ridge and Point Reyes' Inverness Ridge, Marin's Big Rock Ridge and Mount
 * Burdell, Sonoma Mountain; the Pacific to the west.
 */

/**
 * The hills inside the map are on by default: San Francisco is its hills.
 * `?flat` turns them off (for comparing; the city fabric does not yet stand
 * on CityConfig.ground - see the config agent's report - so until the engine
 * lifts each lot to groundUnder(its corners), the ordinary houses on a hill
 * sit under its slope).
 */
export const SF_HILLS = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('flat'));

const KX = 88_010; // metres per degree of longitude at 37.78°N
const KY = 110_950;

/** A dome: centre [lon, lat], radii [east-west, north-south] metres, height m (Gaussian, about 0 beyond 2.5 radii). */
type Dome = [number, number, number, number, number];
/** A ridge: points [lon, lat, crest height m, half-width m], falling off across it to 0 at the half-width. */
type RidgePt = [number, number, number, number];

const DOMES: Dome[] = [
  // ---- The central massif
  [-122.452, 37.75, 1700, 2100, 170],
  [-122.4582, 37.7583, 520, 430, 277], // Mount Sutro
  [-122.4477, 37.7546, 300, 280, 277], // Twin Peaks, north peak
  [-122.4474, 37.7522, 300, 280, 282], // Twin Peaks, south peak (Eureka)
  [-122.4536, 37.7381, 480, 480, 283], // Mount Davidson
  [-122.4425, 37.7425, 600, 520, 205], // Diamond Heights
  [-122.4718, 37.7563, 420, 380, 203], // Golden Gate Heights (Grandview Park)
  [-122.4635, 37.7495, 700, 500, 175], // Forest Hill
  [-122.4475, 37.7598, 240, 240, 198], // Tank Hill
  [-122.4452, 37.7629, 260, 260, 174], // Mount Olympus
  [-122.4386, 37.7651, 240, 240, 159], // Corona Heights
  [-122.4413, 37.7684, 360, 300, 175], // Buena Vista Park
  [-122.432, 37.7555, 700, 650, 95], // Noe Valley's and Eureka Valley's slopes
  [-122.468, 37.7175, 750, 520, 110], // Merced Heights
  // ---- The dunes of the Sunset and the Richmond, sloping to Ocean Beach
  [-122.47, 37.752, 2500, 1700, 80],
  [-122.478, 37.7805, 2700, 900, 45],
  [-122.4508, 37.7779, 320, 300, 125], // Lone Mountain
  [-122.4757, 37.7684, 260, 260, 125], // Strawberry Hill, Golden Gate Park
  [-122.5015, 37.7835, 900, 480, 95], // Lincoln Park and Lands End
  [-122.5105, 37.7785, 200, 180, 60], // Sutro Heights
  [-122.501, 37.718, 380, 1500, 55], // Fort Funston's bluffs
  // ---- The old town's hills
  [-122.4122, 37.7923, 480, 430, 113], // Nob Hill
  [-122.4185, 37.8003, 460, 560, 90], // Russian Hill
  [-122.4058, 37.8024, 270, 300, 84], // Telegraph Hill
  [-122.3925, 37.7853, 280, 240, 30], // Rincon Hill
  [-122.4108, 37.7975, 300, 260, 50], // the saddle between Nob and Russian Hills
  // ---- Pacific Heights and the Presidio
  [-122.435, 37.7915, 1500, 430, 100],
  [-122.4278, 37.7915, 300, 280, 115], // Lafayette Park
  [-122.4375, 37.7911, 300, 280, 106], // Alta Plaza
  [-122.452, 37.789, 800, 380, 110], // Presidio Heights
  [-122.4625, 37.7925, 1400, 750, 100], // the Presidio's hills
  [-122.4755, 37.8045, 520, 480, 75], // the bluffs over Fort Point
  [-122.4825, 37.792, 450, 650, 70], // Baker Beach's bluffs
  [-122.4245, 37.7845, 1300, 500, 45], // the Western Addition's rise (Cathedral Hill)
  // ---- The south and east of the city
  [-122.4, 37.7585, 650, 850, 90], // Potrero Hill
  [-122.4148, 37.743, 600, 420, 132], // Bernal Heights
  [-122.4195, 37.7185, 1300, 850, 150], // McLaren Park's ridge
  [-122.3956, 37.7144, 380, 330, 125], // Bayview Hill
  [-122.378, 37.728, 800, 420, 60], // Hunters Point
  [-122.405, 37.725, 1000, 900, 40], // the Bayview and Silver Terrace
  // ---- South of the city: Daly City, San Bruno Mountain, the Peninsula's hills
  [-122.47, 37.696, 2000, 1500, 110],
  [-122.434, 37.6874, 900, 650, 400], // San Bruno Mountain's summit
  [-122.485, 37.641, 700, 600, 200], // Milagra Ridge
  [-122.425, 37.6, 2200, 3200, 160], // the hills above San Bruno and Millbrae
  // ---- The islands
  [-122.3655, 37.8095, 380, 330, 105], // Yerba Buena Island
  [-122.4229, 37.8268, 120, 85, 41], // Alcatraz
  [-122.4325, 37.8615, 900, 850, 240], // Angel Island: Mount Livermore
  [-122.465, 37.87, 380, 400, 90], // Belvedere Island
  // ---- Marin
  [-122.4995, 37.8255, 500, 400, 281], // Hawk Hill
  [-122.4905, 37.8325, 450, 400, 280], // Slacker Hill
  [-122.537, 37.834, 600, 500, 274], // Hill 88
  [-122.49, 37.85, 900, 1300, 230], // the hills behind Sausalito (Wolfback Ridge)
  [-122.515, 37.843, 2200, 1200, 200], // the Headlands
  [-122.5774, 37.9293, 900, 700, 784], // Mount Tamalpais, East Peak
  [-122.5965, 37.9235, 900, 700, 784], // Mount Tamalpais, West Peak
  [-122.585, 37.92, 3600, 2600, 470], // the mountain's shoulders
  [-122.55, 37.895, 2600, 1500, 260], // Coyote Ridge and the hills above Mill Valley
  [-122.545, 37.935, 1300, 900, 320], // Larkspur's ridge (Baltimore Canyon)
  [-122.47, 37.885, 1000, 2400, 180], // the Tiburon Peninsula
  [-122.4878, 37.9095, 600, 600, 183], // Ring Mountain
  [-122.535, 37.975, 700, 500, 180], // San Rafael Hill
  [-122.49, 37.995, 2500, 900, 220], // the San Pedro Ridge
  // ---- The East Bay
  [-122.2235, 37.8225, 1000, 800, 120], // Piedmont
  [-122.3005, 37.8965, 260, 300, 100], // Albany Hill
  [-122.385, 37.922, 900, 600, 120], // Point Richmond's hills (Nicholl Knob)
  [-122.29, 37.925, 1200, 1000, 140], // the El Cerrito and Kensington hills
];

const RIDGES: RidgePt[][] = [
  // San Bruno Mountain's long ridge, from Daly City to Brisbane.
  [[-122.468, 37.6925, 260, 1200], [-122.445, 37.6885, 370, 1300], [-122.425, 37.687, 380, 1300], [-122.405, 37.6885, 260, 1100]],
  // Sweeney Ridge and the hills above Pacifica, toward Montara Mountain.
  [[-122.475, 37.645, 220, 1300], [-122.462, 37.62, 370, 1500], [-122.45, 37.595, 330, 1600], [-122.46, 37.565, 420, 1800]],
  // The Marin Headlands' spine, Point Bonita to the Waldo Grade.
  [[-122.53, 37.82, 90, 500], [-122.525, 37.833, 260, 900], [-122.505, 37.84, 270, 900], [-122.49, 37.85, 250, 900]],
  // The East Bay hills: Wildcat Peak, Grizzly Peak, Vollmer Peak, Round Top, Redwood Peak, the Oakland and San Leandro hills.
  [
    [-122.305, 37.958, 200, 2200], [-122.268, 37.918, 380, 3200], [-122.243, 37.892, 520, 3600], [-122.2185, 37.884, 581, 4000],
    [-122.195, 37.853, 535, 4300], [-122.172, 37.822, 470, 4300], [-122.152, 37.79, 450, 4300], [-122.13, 37.758, 420, 4300],
    [-122.105, 37.728, 400, 4300],
  ],
];

interface Shape {
  box: [number, number, number, number];
  at(lon: number, lat: number): number;
}

const smoothFall = (q: number) => (q >= 1 ? 0 : (1 - q * q) * (1 - q * q));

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

function ridge(pts: RidgePt[]): Shape {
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
      return best;
    },
  };
}

const SHAPES: Shape[] = [...DOMES.map(dome), ...RIDGES.map(ridge)];

/** Height of the land in the map (metres) before the water's edge and the map's edge take it down. */
function relief(lon: number, lat: number): number {
  let top = 0;
  let rest = 0;
  for (const s of SHAPES) {
    const b = s.box;
    if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    const h = s.at(lon, lat);
    if (h > top) {
      rest += top;
      top = h;
    } else rest += h;
  }
  // The highest shape, with a little of the others under it (shoulders and saddles join up).
  let g = top + Math.min(rest * 0.22, top * 0.35 + 8);
  // A few metres over the shore everywhere, and an uneven texture: gullies and spurs on the hills.
  g += 3 + 2 * (noise(lon * 90, lat * 90) - 0.5) + g * 0.1 * (ridged(lon * 220, lat * 220) - 0.5);
  return g;
}

// The water mask: metres from the nearest water, on a grid over the map (made from land.json and reclaim.json by groundMask()).
let shore: { w: number; h: number; d: Float32Array; cell: [number, number] } | null = null;

function shoreDistance(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, , , N] = BOUNDS;
  const fx = Math.max(0, Math.min(shore.w - 1.001, (lon - W) / shore.cell[0]));
  const fy = Math.max(0, Math.min(shore.h - 1.001, (N - lat) / shore.cell[1]));
  const i = Math.floor(fx),
    j = Math.floor(fy);
  const u = fx - i,
    v = fy - j;
  const d = shore.d;
  const k = j * shore.w + i;
  return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + shore.w] * (1 - u) + d[k + shore.w + 1] * u) * v;
}

/** CityConfig.ground: metres at [lon, lat] inside the map; 0 on the water and the landfills, and at the map's edge. */
export function sfGround(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, S, E, N] = BOUNDS;
  const edge = Math.min((lon - W) * KX, (E - lon) * KX, (lat - S) * KY, (N - lat) * KY);
  if (edge <= 0) return 0;
  const d = shoreDistance(lon, lat);
  if (d <= 0) return 0;
  const h = relief(lon, lat);
  // A low shore first (beaches, the waterfront's few metres), then the hills - steep where they meet the water (Lands End, Telegraph Hill's quarried cliff).
  const low = Math.min(h, 3);
  return (low * smooth(6, 40, d) + (h - low) * smooth(25, 240, d)) * smooth(0, 2000, edge);
}

/**
 * Reads land.json and reclaim.json and measures every point's distance from
 * the water (the bay, the ocean, lakes, reservoirs and creeks - and the
 * landfills, which keep the bay's level) so that sfGround keeps the shores
 * low. Draws nothing; list it before land() in the layers.
 */
export function groundMask(): CityLayer {
  return {
    id: 'sf-ground',
    async init(ctx: CityContext) {
      shore = null;
      if (!SF_HILLS) return;
      const [data, fill] = await Promise.all([ctx.data<LandData>('land.json'), ctx.data<Reclaim[]>('reclaim.json')]);
      if (!data?.land?.length) return;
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
      for (const r of fill ?? []) {
        path(r.ring);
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
      const A = CELL;
      const B = CELL * Math.SQRT2;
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
      for (let k = 0; k < w * h; k++) if (d[k] > 0) d[k] -= CELL / 2;
      shore = { w, h, d, cell };
      // The camera may have asked for the ground before this mask was in (and got a flat grid): sample it again.
      resetGround();
    },
    setYear() {},
  };
}

// ------------------------------------------------------------------ beyond the map

/** A ridge beyond the map: [lon, lat, crest m, half-width km]. */
type FarPt = [number, number, number, number];

const FAR_RIDGES: FarPt[][] = [
  // The East Bay hills, on past the map's corner: Las Trampas, Hayward's hills, the Sunol ridge to Mission Peak (767 m).
  [[-122.13, 37.76, 420, 4.5], [-122.06, 37.69, 380, 5], [-121.98, 37.6, 520, 5], [-121.92, 37.545, 680, 5], [-121.8805, 37.5126, 767, 4.5], [-121.83, 37.44, 650, 5]],
  [[-122.1, 37.86, 480, 3.5], [-122.03, 37.8, 520, 4], [-121.98, 37.74, 600, 4]], // Las Trampas Ridge and Rocky Ridge
  // The Santa Cruz Mountains down the Peninsula: Montara Mountain, Kings Mountain, the Skyline, Black Mountain, Mount Umunhum, Loma Prieta.
  [
    [-122.49, 37.575, 420, 3], [-122.477, 37.548, 580, 4], [-122.43, 37.5, 560, 5], [-122.33, 37.465, 610, 6], [-122.27, 37.41, 700, 7],
    [-122.15, 37.32, 850, 8], [-122.03, 37.22, 900, 8], [-121.898, 37.16, 1055, 7], [-121.8413, 37.1113, 1155, 7], [-121.75, 37.05, 900, 7],
  ],
  // The Diablo Range, east of the South Bay, to Mount Hamilton (1,283 m).
  [[-121.82, 37.6, 700, 9], [-121.72, 37.48, 950, 12], [-121.6425, 37.3414, 1283, 12], [-121.55, 37.2, 1050, 14]],
  // Bolinas Ridge, north-west from Mount Tamalpais.
  [[-122.62, 37.935, 500, 2.5], [-122.69, 37.975, 480, 3], [-122.76, 38.03, 420, 3], [-122.82, 38.08, 330, 3]],
  // Inverness Ridge on Point Reyes (Mount Wittenberg, 427 m).
  [[-122.8, 37.98, 280, 3], [-122.83, 38.04, 427, 3.5], [-122.87, 38.1, 380, 3], [-122.92, 38.16, 250, 2.5]],
  // Marin's hills north of the map: Loma Alta, Big Rock Ridge (560 m), Mount Burdell.
  [[-122.64, 38.0, 450, 3], [-122.6, 38.06, 560, 3.5], [-122.55, 38.09, 400, 3], [-122.59, 38.145, 480, 2.5]],
  // The hills north of San Pablo Bay and the Napa valley's flanks; Sonoma Mountain.
  [[-122.6, 38.25, 500, 4], [-122.58, 38.32, 700, 4], [-122.55, 38.4, 600, 4]],
  [[-122.38, 38.2, 300, 3], [-122.4, 38.35, 600, 4], [-122.45, 38.5, 750, 5]], // the Mayacamas' southern end
  [[-122.2, 38.2, 350, 4], [-122.15, 38.35, 600, 5], [-122.1, 38.5, 700, 5]], // the Vaca Mountains' southern end
];

const farRidges = FAR_RIDGES.map((pts) => ridge(pts.map(([lon, lat, h, km]) => [lon, lat, h, km * 1000] as RidgePt)));

/** The Pacific: land east of the coast (Point Reyes to Año Nuevo, roughly), 0 west of it. */
function coastLon(lat: number): number {
  const C: [number, number][] = [
    [36.9, -122.05], [37.1, -122.3], [37.25, -122.41], [37.45, -122.45], [37.5, -122.5], [37.6, -122.51], [37.78, -122.515],
    [37.81, -122.53], [37.85, -122.56], [37.9, -122.65], [37.92, -122.72], [37.97, -122.8], [37.995, -122.98],
    [38.03, -123.02], [38.12, -122.97], [38.25, -123.0], [38.35, -123.07], [38.5, -123.2], [38.8, -123.5],
  ];
  if (lat <= C[0][0]) return C[0][1];
  for (let i = 0; i < C.length - 1; i++)
    if (lat <= C[i + 1][0]) {
      const u = (lat - C[i][0]) / (C[i + 1][0] - C[i][0]);
      return C[i][1] + (C[i + 1][1] - C[i][1]) * u;
    }
  return C[C.length - 1][1];
}

/** CityConfig.terrain: the land beyond the map, in metres (0 at sea). */
export function sfTerrain(lon: number, lat: number): number {
  const coast = coastLon(lat);
  if (lon < coast) return 0;
  const r = ridged(lon * 24, lat * 24);
  let h = 0;
  for (const s of farRidges) {
    const b = s.box;
    if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
    h = Math.max(h, s.at(lon, lat));
  }
  h *= 0.78 + 0.35 * r;
  // Mount Diablo (1,173 m) and its North Peak, alone over the valleys to the east.
  h = Math.max(h, 1173 * Math.pow(blob(lon, lat, -121.914, 37.8816, 0.075, 0.06), 1.3) * (0.92 + 0.12 * r));
  h = Math.max(h, 1030 * Math.pow(blob(lon, lat, -121.905, 37.897, 0.04, 0.03), 1.4));
  // The Diablo foothills and the Berkeley Hills' eastern spurs (Briones, Lafayette): rolling ground at 200-400 m.
  h = Math.max(h, (220 + 160 * r) * smooth(-122.12, -122.05, lon) * smooth(-121.8, -121.9, lon) * smooth(37.7, 37.78, lat) * smooth(38.02, 37.96, lat));
  // The Peninsula's foothills, under the Skyline.
  h = Math.max(h, (120 + 120 * r) * smooth(37.58, 37.5, lat) * smooth(37.2, 37.3, lat) * smooth(-122.2, -122.3, lon - (37.5 - lat) * 0.9) * smooth(-122.5, -122.42, lon));
  // Fade at the coast, so the land meets the ocean in bluffs, not walls.
  return h * smooth(0, 0.02, lon - coast);
}

/** Where the terrain is drawn: Point Reyes to Loma Prieta, the Pacific to the Diablo Range. */
export const SF_TERRAIN_EXTENT: [number, number, number, number] = [-123.3, 36.95, -121.45, 38.6];

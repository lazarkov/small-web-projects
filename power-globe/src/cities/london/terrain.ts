import type { CityContext, CityLayer } from '../../city/types';
import { resetGround } from '../../city/ground';
import type { LandData } from '../../city/layers/land-data';
import { BOUNDS, metresPerDegree } from '../../city/geo';
import { blob, noise, ridged, smooth } from '../../city/layers/atmo-terrain';

/**
 * London's ground, in metres above the Thames (real heights, rounded; the
 * river's banks lie at about 5 m above Ordnance Datum).
 *
 * In the map (CityConfig.ground) - a broad, gentle bowl of London clay and
 * gravel terraces, the Thames and the Lea in its floor:
 * - the Northern Heights: the slope up from the Euston Road through Kentish
 *   Town to Primrose Hill (63 m), Parliament Hill (98 m), Hampstead Heath's
 *   summit by Whitestone Pond (134 m) and Highgate (136 m), on to Muswell
 *   Hill and Alexandra Palace (100 m);
 * - Harrow on the Hill (124 m), a lone hill; Harrow Weald and Stanmore
 *   (150 m); the Mill Hill, Totteridge and Barnet ridge (130 m);
 * - Epping Forest's ridge in the north-east (High Beach, 110 m);
 * - south of the river: Denmark Hill and Herne Hill (60 m), One Tree Hill
 *   and Forest Hill (90 m), the Norwood and Sydenham ridge to Crystal Palace
 *   (112 m), Streatham Common (75 m), Wimbledon Common's plateau (55 m),
 *   Richmond Hill (50 m), Greenwich Park's hill over the river (47 m) and
 *   Blackheath, Shooters Hill (132 m), the Plumstead and Bostall heights;
 * - the North Downs' dip slope south of Croydon, rising toward the map's
 *   southern edge (Addington Hills 140 m, Kenley and Biggin Hill 170-210 m).
 * The ground is 0 on and along the water (the Thames, the Lea, the docks and
 * reservoirs, from land.json - measured by the `groundMask` layer, which
 * runs before land()) and falls to 0 at the map's edge.
 *
 * Beyond the map (CityConfig.terrain): the North Downs' chalk escarpment
 * across Surrey and Kent (Box Hill, Reigate Hill, Botley Hill 268 m), the
 * Greensand Ridge behind it (Leith Hill, 294 m, the highest point in the
 * south-east), the Chilterns' escarpment to the north-west (Coombe Hill
 * 260 m, Ivinghoe Beacon), the low Hertfordshire and Essex hills (Langdon,
 * Danbury), and the Thames estuary widening to the sea. London's horizon is
 * low and soft: the engine sinks distant land under 380 m, so the Downs show
 * as a faint blue line beyond the suburbs, as they do from Parliament Hill.
 */

/**
 * The hills inside the map (Hampstead, Highgate, Crystal Palace, Shooters
 * Hill...): on - the city fabric stands on the ground. `?flat` in the URL
 * turns them off.
 */
export const LONDON_HILLS = !(typeof location !== 'undefined' && new URLSearchParams(location.search).has('flat'));

const KX = 69_400; // metres per degree of longitude at 51.5°N
const KY = 111_250;

/** A hill: centre [lon, lat], radii [east-west, north-south] metres, height m; 'dome' rounded, 'mesa' flat-topped. */
type Hill = [number, number, number, number, number, ('dome' | 'mesa')?];

const HILLS: Hill[] = [
  // The Northern Heights: the long slope up from the Euston Road (20-30 m) to Kentish Town and Belsize (50-60 m).
  [-0.155, 51.553, 5200, 2600, 52],
  // Primrose Hill.
  [-0.1606, 51.5396, 380, 330, 18],
  // Hampstead: the heath's summit at Whitestone Pond, the village on its south slope.
  [-0.1775, 51.5627, 1500, 1300, 90],
  // Parliament Hill, on the heath's south-east.
  [-0.1605, 51.56, 600, 500, 22],
  // Highgate village and its hill; Kenwood's ridge between them.
  [-0.147, 51.571, 1300, 1100, 104],
  [-0.164, 51.571, 900, 600, 66],
  // Muswell Hill and Alexandra Palace.
  [-0.13, 51.592, 1700, 1100, 70],
  // Hendon and Mill Hill, the Totteridge ridge, Barnet's hill.
  [-0.235, 51.613, 2600, 1300, 98, 'mesa'],
  [-0.2, 51.645, 3000, 1500, 112, 'mesa'],
  // Harrow on the Hill: a lone hill over the plain.
  [-0.3375, 51.5726, 650, 900, 84],
  // Harrow Weald Common and Stanmore: the clay ridge on the map's north-west.
  [-0.325, 51.622, 3200, 1600, 128, 'mesa'],
  // Epping Forest's ridge: Chingford to High Beach, falling south to Woodford.
  [0.04, 51.645, 2200, 4400, 92, 'mesa'],
  [0.02, 51.6, 2600, 2600, 45],
  // Denmark Hill, Herne Hill and Champion Hill.
  [-0.088, 51.465, 1500, 1000, 48],
  // One Tree Hill, Honor Oak and Forest Hill; Telegraph Hill.
  [-0.053, 51.448, 1300, 1600, 72],
  [-0.041, 51.466, 450, 400, 30],
  // The Norwood and Sydenham ridge, Dulwich Wood to Crystal Palace (112 m), running north-west to south-east.
  [-0.085, 51.426, 2600, 1500, 100],
  [-0.072, 51.42, 900, 900, 44],
  // Streatham Common and Norbury's hill.
  [-0.12, 51.42, 1300, 1000, 58],
  // Wimbledon Common, Putney Heath and Coombe Hill's plateau.
  [-0.235, 51.428, 2800, 2200, 48, 'mesa'],
  // Richmond Hill and Richmond Park's plateau.
  [-0.28, 51.445, 2600, 2000, 40, 'mesa'],
  // Greenwich Park's hill over the river, and Blackheath beyond it.
  [-0.0015, 51.4769, 700, 450, 28],
  [0.005, 51.466, 1700, 1100, 36, 'mesa'],
  // Shooters Hill: Eltham Common to Oxleas Wood.
  [0.0734, 51.4687, 1500, 1100, 124],
  // Plumstead Common, Bostall Heath, Lesnes Abbey woods over the marshes.
  [0.12, 51.478, 3000, 900, 52, 'mesa'],
  // Eltham's ridge and Chislehurst.
  [0.06, 51.43, 4200, 2800, 52, 'mesa'],
  // The North Downs' dip slope south of Croydon: Addington Hills, Sanderstead, Kenley, Biggin Hill.
  [-0.04, 51.36, 1600, 1100, 108],
  [-0.06, 51.32, 13000, 3400, 150, 'mesa'],
  [0.03, 51.305, 6000, 2400, 185, 'mesa'],
  [-0.25, 51.31, 7000, 2600, 110, 'mesa'],
];

const hills = HILLS.map(([lon, lat, rx, ry, h, kind]) => ({ lon, lat, rx, ry, h, mesa: kind === 'mesa' }));

/** Height of the land in the map (metres) before the water's edge and the map's edge take it down. */
function relief(lon: number, lat: number): number {
  let rounded = 0;
  let flat = 0;
  for (const h of hills) {
    const u = ((lon - h.lon) * KX) / h.rx;
    const v = ((lat - h.lat) * KY) / h.ry;
    const q = u * u + v * v;
    if (q > 9) continue;
    if (h.mesa) flat = Math.max(flat, h.h * (1 - smooth(0.45, 1.05, Math.sqrt(q))));
    else rounded += h.h * Math.exp(-q * 1.4);
  }
  let g = Math.max(flat, rounded) + 0.25 * Math.min(flat, rounded);
  // The terraces: a few metres over the floodplain, and a gentle, uneven texture everywhere.
  g += 4 + 3 * (noise(lon * 60, lat * 60) - 0.5) + g * 0.06 * (noise(lon * 160, lat * 160) - 0.5);
  return g;
}

// The water mask: metres from the nearest water, on a grid over the map (made from land.json by groundMask()).
let shore: { w: number; h: number; d: Float32Array; cell: [number, number] } | null = null;

function shoreDistance(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, , , N] = BOUNDS;
  const i = Math.max(0, Math.min(shore.w - 1, Math.round((lon - W) / shore.cell[0])));
  const j = Math.max(0, Math.min(shore.h - 1, Math.round((N - lat) / shore.cell[1])));
  return shore.d[j * shore.w + i];
}

/** CityConfig.ground: metres at [lon, lat] inside the map; 0 on the water and along it, and at the map's edge. */
export function londonGround(lon: number, lat: number): number {
  if (!shore) return 0;
  const [W, S, E, N] = BOUNDS;
  const edge = Math.min((lon - W) * KX, (E - lon) * KX, (lat - S) * KY, (N - lat) * KY);
  if (edge <= 0) return 0;
  // The Thames' floodplain rises from the quays; the hills' slopes start some way back.
  const d = shoreDistance(lon, lat);
  const h = relief(lon, lat);
  const quay = Math.min(h, 4);
  return (quay * smooth(10, 60, d) + (h - quay) * smooth(60, 500, d)) * smooth(0, 3000, edge);
}

/**
 * Reads land.json and measures every point's distance from the water (the
 * Thames, the Lea, the canals, docks, lakes and reservoirs) so that
 * londonGround keeps the banks at the river's level. Draws nothing; list it
 * before land() in the layers. Costs nothing with `?flat`.
 */
export function groundMask(): CityLayer {
  return {
    id: 'london-ground',
    async init(ctx: CityContext) {
      shore = null;
      if (!LONDON_HILLS) return;
      const data = await ctx.data<LandData>('land.json');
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
      shore = { w, h, d, cell };
      // The ground's grid may have been sampled (flat) before the mask was in.
      resetGround();
    },
    setYear() {},
  };
}

// ------------------------------------------------------------------ beyond the map

/** A ridge along [lon, lat, height m] points, `back` km down its dip slope (toward `dip`: +1 north, -1 south), `face` km down its steep scarp. */
function scarp(pts: [number, number, number][], back: number, face: number, dip: 1 | -1, lon: number, lat: number): number {
  if (lon < pts[0][0] - 0.1 || lon > pts[pts.length - 1][0] + 0.1) return 0;
  let i = 0;
  while (i < pts.length - 2 && lon > pts[i + 1][0]) i++;
  const a = pts[i];
  const b = pts[i + 1];
  const u = Math.max(0, Math.min(1, (lon - a[0]) / (b[0] - a[0])));
  const crest = a[1] + (b[1] - a[1]) * u;
  const top = (a[2] + (b[2] - a[2]) * u) * smooth(pts[0][0] - 0.1, pts[0][0] + 0.05, lon) * smooth(pts[pts.length - 1][0] + 0.1, pts[pts.length - 1][0] - 0.05, lon);
  const dk = ((lat - crest) * KY) / 1000 * dip; // km toward the dip slope
  if (dk >= 0) return top * (1 - smooth(0, back, dk) * 0.75) * (1 - smooth(back * 0.7, back, dk));
  return top * (1 - smooth(0, face, -dk));
}

/** The North Downs' crest, Guildford to the Medway and on into Kent: [lon, lat, height m]. */
const DOWNS: [number, number, number][] = [
  [-0.9, 51.23, 150], [-0.62, 51.235, 165], [-0.5, 51.24, 180], [-0.33, 51.255, 215], [-0.2, 51.262, 235],
  [-0.08, 51.27, 250], [-0.02, 51.28, 268], [0.07, 51.29, 250], [0.2, 51.31, 215], [0.33, 51.315, 200],
  [0.42, 51.33, 140], [0.5, 51.32, 120], [0.6, 51.3, 195], [0.8, 51.27, 190], [1.0, 51.22, 170],
];

/** The Chilterns' crest, the Thames at Goring to Ivinghoe and Dunstable: lat, lon along the scarp. */
const CHILTERNS: [number, number, number][] = [
  [-1.15, 51.53, 170], [-1.0, 51.6, 230], [-0.88, 51.68, 245], [-0.77, 51.75, 260], [-0.64, 51.82, 230],
  [-0.55, 51.86, 240], [-0.42, 51.92, 200],
];

/** The Chilterns run south-west to north-east, so they are measured across their own line, not by latitude. */
function chilterns(lon: number, lat: number): number {
  let best = 0;
  for (let i = 0; i < CHILTERNS.length - 1; i++) {
    const a = CHILTERNS[i];
    const b = CHILTERNS[i + 1];
    const ax = (lon - a[0]) * KX, ay = (lat - a[1]) * KY;
    const dx = (b[0] - a[0]) * KX, dy = (b[1] - a[1]) * KY;
    const l2 = dx * dx + dy * dy;
    const u = Math.max(0, Math.min(1, (ax * dx + ay * dy) / l2));
    const ex = ax - dx * u, ey = ay - dy * u;
    // Positive on the south-east (dip) side.
    const side = Math.sign(dx * ey - dy * ex) || 1;
    const dk = (Math.hypot(ex, ey) / 1000) * -side;
    const top = a[2] + (b[2] - a[2]) * u;
    const h = dk >= 0 ? top * (1 - 0.6 * smooth(0, 18, dk)) * (1 - smooth(14, 22, dk)) : top * (1 - smooth(0, 2.5, -dk));
    best = Math.max(best, h);
  }
  return best;
}

/** Land outside the map: 0 on the Thames estuary and the sea. */
function landShare(lon: number, lat: number): number {
  if (lon < 0.34) return 1;
  // The estuary, Gravesend to the Nore: between the Essex shore (north) and the Kent shore (south), widening east.
  const north = 51.46 + Math.max(0, lon - 0.4) * 0.22;
  const south = 51.44 - Math.max(0, lon - 0.45) * 0.03;
  if (lat > south && lat < north && lon > 0.34) {
    const w = smooth(0.34, 0.45, lon);
    return 1 - w * smooth(south, south + 0.006, lat) * smooth(north, north - 0.006, lat);
  }
  // The open sea beyond Foulness and Sheppey.
  if (lon > 0.95 && lat > 51.4 && lat < 51.62) return smooth(1.0, 0.95, lon);
  return 1;
}

/** CityConfig.terrain: the land beyond the map, in metres. */
export function londonTerrain(lon: number, lat: number): number {
  const r = ridged(lon * 30, lat * 30);
  let h = scarp(DOWNS, 9, 2.2, 1, lon, lat) * (0.8 + 0.3 * r);
  // The Greensand Ridge, south of the Downs: Leith Hill (294 m), Holmbury, Toys Hill, Ide Hill.
  h = Math.max(h, 270 * blob(lon, lat, -0.4, 51.18, 0.12, 0.03) * (0.75 + 0.35 * r));
  h = Math.max(h, 210 * blob(lon, lat, 0.12, 51.235, 0.14, 0.025) * (0.75 + 0.35 * r));
  // The Weald beyond: low ridges and the High Weald's sandstone (Crowborough, 240 m).
  h = Math.max(h, (60 + 90 * r) * smooth(51.2, 51.12, lat) * smooth(50.95, 51.02, lat));
  h = Math.max(h, 220 * blob(lon, lat, 0.15, 51.06, 0.3, 0.06) * (0.6 + 0.5 * r));
  // The South Downs, far to the south.
  h = Math.max(h, 230 * smooth(50.82, 50.88, lat) * smooth(50.97, 50.91, lat) * (0.7 + 0.4 * r));
  // The Chilterns.
  h = Math.max(h, chilterns(lon, lat) * (0.8 + 0.3 * r));
  // The Hertfordshire plateau north of the map, and Essex's low hills: Langdon Hills, Danbury.
  h = Math.max(h, (90 + 40 * r) * smooth(51.73, 51.8, lat) * smooth(-0.6, -0.3, lon) * smooth(0.4, 0.1, lon));
  h = Math.max(h, 110 * blob(lon, lat, 0.43, 51.56, 0.06, 0.03));
  h = Math.max(h, 105 * blob(lon, lat, 0.58, 51.72, 0.08, 0.04));
  return h * landShare(lon, lat);
}

/** Where the terrain is drawn: the Chilterns to the Weald, Reading to the Medway. */
export const LONDON_TERRAIN_EXTENT: [number, number, number, number] = [-1.3, 50.8, 1.1, 52.15];

import type { TerrainPeak } from '../../city/config';
import { blob, noise, ridged, smooth } from '../../city/layers/atmo-terrain';

/**
 * The mountains on Tokyo's horizon, beyond the city's map: Mount Fuji 100 km
 * to the west-south-west (its own mesh, a peak), Hakone and the Tanzawa
 * range in front of it, the Okutama and Chichibu mountains to the
 * north-west, Tsukuba's twin peaks to the north-east, and the low hills of
 * the Bōsō and Miura peninsulas across the bay.
 */

/** Land outside the map (coarse coasts: Sagami Bay, the Uraga channel, the bay's Chiba shore). */
function landShare(lon: number, lat: number): number {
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

/** CityConfig.terrain: the land beyond the map, in metres. */
export function tokyoTerrain(lon: number, lat: number): number {
  return relief(lon, lat) * landShare(lon, lat);
}

/** Where the terrain is drawn. */
export const TOKYO_TERRAIN_EXTENT: [number, number, number, number] = [138.55, 34.9, 140.35, 36.35];

/** Fuji's gullies at (rk km, a): 0..1. */
const gully = (rk: number, a: number) => noise(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10) * 0.5 + noise(a * 14, rk * 0.6) * 0.5;
const profile = (rk: number) => {
  if (rk < 12) return 3776 - 2900 * (rk / 12) ** 0.9;
  return 876 * Math.exp(-(rk - 12) / 4.5);
};

/** Fuji: a concave cone, 3,776 m, its crater, its gullies, snow down to ~2,300 m in spring. */
export const FUJI: TerrainPeak = {
  name: 'fuji',
  at: [138.7274, 35.3606],
  radius: 22,
  // Fuji stands a little taller than life, as it does in the eye (and every print of it).
  lift: 1.25,
  height(rk, a) {
    const gl = gully(rk, a);
    let h = profile(rk);
    h -= 160 * smooth(0.45, 0.1, rk); // the crater
    h -= (gl - 0.5) * 140 * smooth(0.5, 3, rk) * smooth(16, 6, rk);
    // Hōei crater's bulge on the south-east flank.
    const hx = rk * Math.cos(a) - 2.8, hz = rk * Math.sin(a) - 2.0;
    h += 260 * Math.exp(-(hx * hx + hz * hz) / 1.6);
    return h;
  },
  snowLine: (rk, a) => 2300 + (gully(rk, a) - 0.5) * 900 + 200 * Math.sin(a + 1.2),
};

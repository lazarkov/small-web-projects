import type { Reserved } from '../../city/config';
import type { SiteSpec } from '../../city/layers/modern-sites';

/**
 * Where Shanghai's landmarks stand (OpenStreetMap footprints and Nominatim,
 * WGS 84 - not the offset GCJ-02 of Chinese web maps). heading: the compass bearing of each model's local -z axis
 * (the front). The Bund's buildings face east, onto the Huangpu.
 */
const g = (lon: number, lat: number, heading = 0): SiteSpec => ({ lon, lat, heading });

export const SITES = {
  // Lujiazui.
  pearl: g(121.49526, 31.24195),
  jinmao: g(121.50139, 31.23726, 0),
  swfc: g(121.50299, 31.23659, 0),
  shTower: g(121.50131, 31.23554, 0),
  // The Bund, south to north (fronts east, onto the river).
  hsbc: g(121.48545, 31.238, 90),
  customs: g(121.48564, 31.23863, 90),
  sassoon: g(121.48534, 31.24108, 90),
  bankOfChina: g(121.48526, 31.24152, 90),
  broadway: g(121.48546, 31.24633, 180),
  gardenBridge: g(121.48574, 31.24531, 280),
  // The city.
  parkHotel: g(121.46699, 31.2356, 180),
  exhibition: g(121.44804, 31.2261, 180),
  cathedral: g(121.4315, 31.193, 90),
  chinaPavilion: g(121.48993, 31.18648, 0),
  // Bridges over the Huangpu: local x along the deck.
  nanpu: g(121.5012, 31.2077, 24),
  yangpu: g(121.54125, 31.25725, 43),
} satisfies Record<string, SiteSpec>;

/** Ground the modern landmarks hold: [lon, lat, radius m, from, to | null]. */
export const RESERVED_MODERN: Reserved[] = [
  [SITES.pearl.lon, SITES.pearl.lat, 75, 1990.5, null],
  [SITES.jinmao.lon, SITES.jinmao.lat, 60, 1994, null],
  [SITES.swfc.lon, SITES.swfc.lat, 55, 1997, null],
  [SITES.shTower.lon, SITES.shTower.lat, 60, 2008, null],
  [SITES.hsbc.lon, SITES.hsbc.lat, 45, 1921, null],
  [SITES.customs.lon, SITES.customs.lat, 35, 1925, null],
  [SITES.sassoon.lon, SITES.sassoon.lat, 32, 1926, null],
  [SITES.bankOfChina.lon, SITES.bankOfChina.lat, 25, 1935, null],
  [SITES.broadway.lon, SITES.broadway.lat, 40, 1930, null],
  [SITES.parkHotel.lon, SITES.parkHotel.lat, 25, 1932, null],
  [SITES.exhibition.lon, SITES.exhibition.lat, 120, 1954, null],
  [SITES.cathedral.lon, SITES.cathedral.lat, 55, 1904, null],
  [SITES.chinaPavilion.lon, SITES.chinaPavilion.lat, 110, 2007.8, null],
];

/** Ground the old landmarks hold. */
export const RESERVED_OLD: Reserved[] = [
  [121.44735, 31.1756, 60, 977, null], // Longhua Pagoda
  [121.44735, 31.1772, 70, 977, null], // Longhua Temple's halls
  [121.48819, 31.22787, 45, 1403, null], // City God Temple
  [121.48781, 31.22889, 75, 1559, null], // Yu Garden and the Huxinting pond
  [121.44079, 31.22522, 40, 1216, null], // Jing'an Temple
  [121.43978, 31.24369, 45, 1882, null], // Jade Buddha Temple
];

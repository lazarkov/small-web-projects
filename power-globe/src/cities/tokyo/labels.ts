import type { CityLabels, LabelPlace, LabelRiver } from '../../city/config';

/**
 * Tokyo's names: the places that complete districts.json (Edo Castle
 * becoming the Imperial Palace, heights of the tall landmarks), the rivers
 * until land.json has them, and the canals dug in the city's time.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

/** Until districts.json exists. */
const PLACES: LabelPlace[] = [
  { name: 'Edo Castle', lon: 139.7528, lat: 35.6875, from: 1457, to: 1868.8, kind: 'landmark', h: 40, major: true },
  { name: 'Imperial Palace', lon: 139.7528, lat: 35.6852, from: 1868.8, kind: 'landmark', major: true },
  { name: 'Sensō-ji', lon: 139.7967, lat: 35.7148, from: 1457, kind: 'landmark', h: 30 },
  { name: 'Zōjō-ji', lon: 139.7482, lat: 35.6576, from: 1598, kind: 'landmark' },
  { name: 'Kan’ei-ji', lon: 139.7745, lat: 35.7188, from: 1625, kind: 'landmark' },
  { name: 'Ryōunkaku', lon: 139.7942, lat: 35.7139, from: 1890.8, to: 1923.67, kind: 'landmark', h: 52 },
  { name: 'Tokyo Station', lon: 139.7671, lat: 35.6812, from: 1914.9, kind: 'landmark' },
  { name: 'Meiji Shrine', lon: 139.6993, lat: 35.6764, from: 1920.9, kind: 'landmark' },
  { name: 'National Diet', lon: 139.745, lat: 35.6759, from: 1936.9, kind: 'landmark', h: 65 },
  { name: 'Tokyo Tower', lon: 139.7454, lat: 35.6586, from: 1958.9, kind: 'landmark', h: 333, major: true },
  { name: 'National Stadium', lon: 139.7146, lat: 35.678, from: 1958, kind: 'landmark' },
  { name: 'Tokyo Metropolitan Government', lon: 139.6917, lat: 35.6896, from: 1991, kind: 'landmark', h: 243 },
  { name: 'Rainbow Bridge', lon: 139.7635, lat: 35.6366, from: 1993.7, kind: 'landmark', h: 126 },
  { name: 'Tokyo Skytree', lon: 139.8107, lat: 35.7101, from: 2012.2, kind: 'landmark', h: 634, major: true },
  { name: 'Nihonbashi', lon: 139.7745, lat: 35.6838, from: 1603, kind: 'district' },
  { name: 'Kanda', lon: 139.7708, lat: 35.6943, from: 1590, kind: 'district' },
  { name: 'Ginza', lon: 139.7671, lat: 35.6717, from: 1612, kind: 'district' },
  { name: 'Asakusa', lon: 139.7966, lat: 35.7119, from: 1457, kind: 'district' },
  { name: 'Ueno', lon: 139.7745, lat: 35.7128, from: 1625, kind: 'district' },
  { name: 'Shinagawa', lon: 139.7387, lat: 35.6197, from: 1601, kind: 'district' },
  { name: 'Fukagawa', lon: 139.7995, lat: 35.6727, from: 1630, kind: 'district' },
  { name: 'Ryōgoku', lon: 139.7932, lat: 35.6962, from: 1659, kind: 'district' },
  { name: 'Yoshiwara', lon: 139.7948, lat: 35.7233, from: 1657, to: 1958, kind: 'district' },
  { name: 'Tsukiji', lon: 139.7707, lat: 35.6654, from: 1658, kind: 'district' },
  { name: 'Akasaka', lon: 139.7365, lat: 35.6727, from: 1630, kind: 'district' },
  { name: 'Naitō-Shinjuku', lon: 139.7105, lat: 35.6895, from: 1698, to: 1885, kind: 'district' },
  { name: 'Shinjuku', lon: 139.7006, lat: 35.6905, from: 1885, kind: 'district' },
  { name: 'Shibuya', lon: 139.7016, lat: 35.658, from: 1885, kind: 'district' },
  { name: 'Ikebukuro', lon: 139.7109, lat: 35.7295, from: 1903, kind: 'district' },
  { name: 'Marunouchi', lon: 139.7638, lat: 35.6812, from: 1890, kind: 'district' },
  { name: 'Roppongi', lon: 139.7313, lat: 35.6628, from: 1890, kind: 'district' },
  { name: 'Tsukishima', lon: 139.7826, lat: 35.6631, from: 1892, kind: 'district' },
  { name: 'Toyosu', lon: 139.7962, lat: 35.6549, from: 1937, kind: 'district' },
  { name: 'Odaiba', lon: 139.7753, lat: 35.6267, from: 1996, kind: 'district' },
  { name: 'Chiyoda', lon: 139.7536, lat: 35.694, from: 1947.2, kind: 'ward' },
  { name: 'Chūō', lon: 139.772, lat: 35.6706, from: 1947.2, kind: 'ward' },
  { name: 'Minato', lon: 139.7454, lat: 35.6498, from: 1947.2, kind: 'ward' },
  { name: 'Shinjuku', lon: 139.7036, lat: 35.7006, from: 1947.2, kind: 'ward' },
  { name: 'Taitō', lon: 139.7828, lat: 35.7126, from: 1947.2, kind: 'ward' },
  { name: 'Sumida', lon: 139.8105, lat: 35.7107, from: 1947.2, kind: 'ward' },
  { name: 'Kōtō', lon: 139.8174, lat: 35.6595, from: 1947.2, kind: 'ward' },
  { name: 'Shibuya', lon: 139.6936, lat: 35.6629, from: 1947.2, kind: 'ward' },
  { name: 'Shinagawa', lon: 139.7302, lat: 35.6089, from: 1947.2, kind: 'ward' },
  { name: 'Meguro', lon: 139.6982, lat: 35.6337, from: 1947.2, kind: 'ward' },
  { name: 'Ōta', lon: 139.7161, lat: 35.5614, from: 1947.2, kind: 'ward' },
  { name: 'Setagaya', lon: 139.6533, lat: 35.6464, from: 1947.2, kind: 'ward' },
  { name: 'Nakano', lon: 139.6638, lat: 35.7074, from: 1947.2, kind: 'ward' },
  { name: 'Suginami', lon: 139.6366, lat: 35.6995, from: 1947.2, kind: 'ward' },
  { name: 'Toshima', lon: 139.7155, lat: 35.7328, from: 1947.2, kind: 'ward' },
  { name: 'Kita', lon: 139.7337, lat: 35.7528, from: 1947.2, kind: 'ward' },
  { name: 'Arakawa', lon: 139.7834, lat: 35.7361, from: 1947.2, kind: 'ward' },
  { name: 'Itabashi', lon: 139.7095, lat: 35.7512, from: 1947.2, kind: 'ward' },
  { name: 'Nerima', lon: 139.6517, lat: 35.7356, from: 1947.2, kind: 'ward' },
  { name: 'Adachi', lon: 139.8045, lat: 35.7752, from: 1947.2, kind: 'ward' },
  { name: 'Katsushika', lon: 139.8471, lat: 35.7436, from: 1947.2, kind: 'ward' },
  { name: 'Edogawa', lon: 139.8682, lat: 35.7067, from: 1947.2, kind: 'ward' },
  { name: 'Bunkyō', lon: 139.7516, lat: 35.7081, from: 1947.2, kind: 'ward' },
];

/** Until land.json exists. */
const RIVERS: LabelRiver[] = [
  { name: 'Sumida River', line: [[139.7735, 35.651], [139.7835, 35.669], [139.7892, 35.684], [139.7935, 35.698], [139.7995, 35.712], [139.8005, 35.728], [139.7935, 35.742], [139.7745, 35.752]] },
  { name: 'Arakawa River', from: 1924, line: [[139.8415, 35.645], [139.8475, 35.681], [139.8445, 35.712], [139.8295, 35.748], [139.7895, 35.776], [139.7495, 35.786]] },
  { name: 'Kanda River', line: [[139.7915, 35.6955], [139.7735, 35.6995], [139.7555, 35.7018], [139.7275, 35.7105], [139.7025, 35.7118]] },
  { name: 'Edo River', line: [[139.8995, 35.645], [139.8905, 35.685], [139.8975, 35.725], [139.8935, 35.765]] },
  { name: 'Tama River', line: [[139.7745, 35.53], [139.7195, 35.555], [139.6795, 35.583], [139.6395, 35.615]] },
  { name: 'Meguro River', line: [[139.7395, 35.6115], [139.7195, 35.6255], [139.6965, 35.6415]] },
  { name: 'Nihonbashi River', line: [[139.7875, 35.677], [139.7755, 35.6838], [139.7655, 35.6895], [139.7555, 35.6995]] },
];

/** Tall landmarks in districts.json: named at their tops. */
const HEIGHTS: Record<string, number> = { 'Tokyo Skytree': 634, 'Tokyo Tower': 333, 'Tokyo Metropolitan Government': 243, 'Rainbow Bridge': 126, 'Edo Castle': 40, Ryōunkaku: 52, 'National Diet': 65 };
const MAJOR = /skytree|tokyo tower|imperial palace|edo castle/i;
/** Rivers and canals dug or cut in the city's time (named from then). */
const RIVER_FROM: [RegExp, number][] = [
  [/floodway/i, 1924],
  [/shin-naka/i, 1963],
  [/onagi/i, 1590],
  [/tate river/i, 1659],
  [/nihonbashi river|shiodome|oyoko|sendaibori/i, 1600],
  [/asashio/i, 1900],
];
export const TOKYO_LABELS: CityLabels = { places: PLACES, rivers: RIVERS, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };

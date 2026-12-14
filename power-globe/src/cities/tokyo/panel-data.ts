import { t } from '../../i18n';

/**
 * Tokyo's panel facts: built-in fallbacks for the figures until (or unless)
 * public/data/tokyo/ supplies better, and the info sheet's text.
 */

/**
 * Edo, then Tokyo City (1889-1943), then the Metropolis: the people of the
 * city as it was at the time. Rounded; Edo's figures are estimates (the
 * townspeople were counted, the samurai were not).
 */
export const POPULATION_FALLBACK: [number, number][] = [
  [1457, 3000], [1590, 10000], [1609, 150000], [1640, 400000], [1695, 800000], [1721, 1100000],
  [1800, 1150000], [1850, 1150000], [1869, 600000], [1880, 960000], [1900, 1500000], [1920, 3700000],
  [1923.6, 4050000], [1924, 3860000], [1940, 7350000], [1945.7, 3490000], [1950, 6280000], [1960, 9680000],
  [1970, 11410000], [1980, 11620000], [1990, 11860000], [2000, 12060000], [2010, 13160000], [2020, 14050000],
  [2025, 14180000],
];

/** Built-up area in km², roughly (the city's extent on period maps); replaced by extent.json when it exists. */
export const AREA_FALLBACK: [number, number][] = [
  [1457, 1], [1590, 4], [1640, 30], [1700, 55], [1800, 70], [1868, 75], [1900, 95], [1923, 160], [1940, 420],
  [1946, 330], [1960, 700], [1980, 1050], [2000, 1250], [2024, 1350], [2025, 1350],
];

/** The tallest landmark (towers, keeps, pagodas - not masts or chimneys), with when it stood. Heights before 1900 approximate. */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('Edo Castle'), h: null, from: 1457, to: 1607 },
  { name: t('Edo Castle keep'), h: 58, from: 1607, to: 1657.05 },
  { name: t('Kan’ei-ji pagoda, Ueno'), h: 36, from: 1657.05, to: 1890.8 },
  { name: t('Ryōunkaku, Asakusa'), h: 52, from: 1890.8, to: 1923.67 },
  { name: t('Marunouchi Building'), h: 31, from: 1923.67, to: 1936.9 },
  { name: t('National Diet Building'), h: 65, from: 1936.9, to: 1958.9 },
  { name: t('Tokyo Tower'), h: 333, from: 1958.9, to: 2012.2 },
  { name: t('Tokyo Skytree'), h: 634, from: 2012.2, to: 9999 },
];

/** The tallest building (to be lived or worked in), until towers.json can say. */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('Marunouchi Building'), h: 31, y: 1923 },
  { name: t('National Diet Building'), h: 65, y: 1936.9 },
  { name: t('Hotel New Otani'), h: 72, y: 1964 },
  { name: t('Kasumigaseki Building'), h: 147, y: 1968 },
  { name: t('World Trade Center Building'), h: 163, y: 1970 },
  { name: t('Keio Plaza Hotel'), h: 179, y: 1971 },
  { name: t('Shinjuku Mitsui Building'), h: 225, y: 1974 },
  { name: t('Sunshine 60'), h: 240, y: 1978 },
  { name: t('Tokyo Metropolitan Government Building'), h: 243, y: 1991 },
  { name: t('Midtown Tower'), h: 248, y: 2007 },
  { name: t('Toranomon Hills Mori Tower'), h: 256, y: 2014 },
  { name: t('Azabudai Hills Mori JP Tower'), h: 325, y: 2023 },
];

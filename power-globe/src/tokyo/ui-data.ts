import { isEnglish, LANG, num, t } from '../i18n';

/**
 * The numbers behind the Tokyo panel: population, built-up area, the tallest
 * structure and building, the era - each a series over the years, with
 * built-in fallbacks until (or unless) public/data/tokyo/ supplies better.
 */

export type Series = [number, number][];

/**
 * Edo, then Tokyo City (1889-1943), then the Metropolis: the people of the
 * city as it was at the time. Rounded; Edo's figures are estimates (the
 * townspeople were counted, the samurai were not).
 */
export const POPULATION_FALLBACK: Series = [
  [1457, 3000], [1590, 10000], [1609, 150000], [1640, 400000], [1695, 800000], [1721, 1100000],
  [1800, 1150000], [1850, 1150000], [1869, 600000], [1880, 960000], [1900, 1500000], [1920, 3700000],
  [1923.6, 4050000], [1924, 3860000], [1940, 7350000], [1945.7, 3490000], [1950, 6280000], [1960, 9680000],
  [1970, 11410000], [1980, 11620000], [1990, 11860000], [2000, 12060000], [2010, 13160000], [2020, 14050000],
  [2025, 14180000],
];

/** Built-up area in km², roughly (the city's extent on period maps); replaced by extent.json when it exists. */
export const AREA_FALLBACK: Series = [
  [1457, 1], [1590, 4], [1640, 30], [1700, 55], [1800, 70], [1868, 75], [1900, 95], [1923, 160], [1940, 420],
  [1946, 330], [1960, 700], [1980, 1050], [2000, 1250], [2024, 1350], [2025, 1350],
];

/** The tallest landmark (towers, keeps, pagodas - not masts or chimneys), with when it stood. Heights before 1900 approximate. */
export const TALLEST: { name: string; h: number | null; from: number; to: number }[] = [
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

export const ERAS = [
  { from: 1457, to: 1573, title: t('Sengoku period') },
  { from: 1573, to: 1603, title: t('Azuchi–Momoyama period') },
  { from: 1603, to: 1868, title: t('Edo period') },
  { from: 1868, to: 1912, title: t('Meiji era') },
  { from: 1912, to: 1926, title: t('Taishō era') },
  { from: 1926, to: 1989, title: t('Shōwa era') },
  { from: 1989, to: 2019, title: t('Heisei era') },
  { from: 2019, to: 9999, title: t('Reiwa era') },
];

export const eraAt = (year: number) => ERAS.find((e) => year >= e.from && year < e.to) ?? ERAS[ERAS.length - 1];

/** The city's name at the time. */
export const cityName = (year: number): string => (year < 1868.7 ? t('Edo') : t('Tokyo'));

/** Linear between the series' points, clamped at its ends. */
export function at(s: Series, year: number): number {
  if (!s.length) return 0;
  if (year <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    if (year <= s[i][0]) {
      const [y0, v0] = s[i - 1];
      const [y1, v1] = s[i];
      return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0 || 1);
    }
  }
  return s[s.length - 1][1];
}

/** 14,180,000 -> "14.2 million"; 600,000 -> "600,000". */
export function people(n: number): string {
  // Chinese and Japanese count in 万 (10^4): 1420万, not 14.2百万.
  if ((LANG === 'zh' || LANG === 'ja') && n >= 1e4) return `${num(Math.round(n / (n >= 1e7 ? 1e5 : 1e4)) * (n >= 1e7 ? 10 : 1))}万`;
  if (n >= 1e6) return t('{n} million', { n: isEnglish ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) : num(n / 1e6, n >= 1e7 ? 1 : 2) });
  const r = n >= 1e5 ? Math.round(n / 1e4) * 1e4 : n >= 1e4 ? Math.round(n / 1e3) * 1e3 : Math.round(n / 100) * 100;
  return num(r);
}

export function km2(a: number): string {
  return t('{n} km²', { n: num(a >= 100 ? Math.round(a / 5) * 5 : a >= 10 ? Math.round(a) : a, a < 10 ? 1 : 0) });
}

/** Area of a [lon, lat] ring in km² (local flat frame - fine at a city's size). */
export function ringKm2(ring: [number, number][]): number {
  const kx = 111.32 * Math.cos((35.68 * Math.PI) / 180);
  const ky = 110.95;
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] * kx) * (ring[i][1] * ky) - (ring[i][0] * kx) * (ring[j][1] * ky);
  }
  return Math.abs(a) / 2;
}

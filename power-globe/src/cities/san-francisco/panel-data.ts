import { t } from '../../i18n';
import INDEX from '../../timelines/san-francisco-index.json';

/**
 * San Francisco's panel facts: built-in fallbacks for the figures until (or
 * unless) public/data/san-francisco/ supplies better (population.json,
 * extent.json, towers.json), and the tallest landmark by period.
 */

/**
 * The people of San Francisco: the presidio and the mission (the mission's
 * Ohlone neophytes counted), Yerba Buena's few hundred, the 1847 town
 * census (459), the Gold Rush, then the census for the city (the City and
 * County from 1856). The same series as the history build's META.panel
 * (scripts/lib/san-francisco.mjs), through src/timelines/san-francisco-index.json.
 */
export const POPULATION_FALLBACK: [number, number][] = (INDEX.panel?.population as [number, number][] | undefined) ?? [
  [1776, 200], [1800, 900], [1820, 1300], [1835, 200], [1846, 300], [1847, 459], [1848, 1000], [1849, 25000],
  [1852, 36151], [1860, 56802], [1870, 149473], [1880, 233959], [1890, 298997], [1900, 342782], [1906, 400000],
  [1910, 416912], [1920, 506676], [1930, 634394], [1940, 634536], [1950, 775357], [1960, 740316], [1970, 715674],
  [1980, 678974], [1990, 723959], [2000, 776733], [2010, 805235], [2020, 873965], [2022, 808000], [2025, 827000],
];

/**
 * The built-up city in km², roughly (from period maps): the presidio and the
 * mission, Yerba Buena's cove, the Gold Rush town, the city spreading west
 * over the dunes, all the city and county's land (about 121 km²) built over
 * by about 1950. Replaced by extent.json when it exists.
 */
export const AREA_FALLBACK: [number, number][] = (INDEX.panel?.area as [number, number][] | undefined) ?? [
  [1776, 0.2], [1835, 0.2], [1847, 0.4], [1849, 2], [1852, 4], [1860, 8], [1870, 15], [1880, 25], [1890, 35],
  [1900, 45], [1906, 45], [1920, 70], [1930, 90], [1940, 100], [1950, 112], [1970, 118], [2025, 121],
];

/**
 * The tallest landmark (towers, spires, domes, bridge towers - not chimneys
 * or masts), with when it stood. Heights before 1900 approximate. The Tower
 * of Jewels stood only for the Exposition (opened 20 Feb 1915, pulled down
 * in 1916); Sutro Tower, a broadcast tower on Mount Sutro, counts as Tokyo
 * Tower does for Tokyo.
 */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('The Presidio'), h: null, from: 1776, to: 1791 },
  { name: t('Mission Dolores'), h: 11, from: 1791, to: 1854 },
  { name: t('Old St. Mary’s Church, its tower'), h: 27, from: 1854, to: 1875.75 },
  { name: t('Palace Hotel'), h: 37, from: 1875.75, to: 1890 },
  { name: t('Chronicle Building'), h: 66, from: 1890, to: 1898 },
  { name: t('Call Building'), h: 96, from: 1898, to: 1915.13 },
  { name: t('Tower of Jewels'), h: 132, from: 1915.13, to: 1916 },
  { name: t('Call Building'), h: 96, from: 1916, to: 1925 },
  { name: t('Pacific Telephone Building'), h: 133, from: 1925, to: 1936.87 },
  { name: t('Bay Bridge, its towers'), h: 160, from: 1936.87, to: 1937.4 },
  { name: t('Golden Gate Bridge, its towers'), h: 227, from: 1937.4, to: 1972 },
  { name: t('Transamerica Pyramid'), h: 260, from: 1972, to: 1973.5 },
  { name: t('Sutro Tower'), h: 298, from: 1973.5, to: 2018 },
  { name: t('Salesforce Tower'), h: 326, from: 2018, to: 9999 },
];

/** The tallest building (to be lived or worked in), until towers.json can say (it does from 1960). */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('Montgomery Block'), h: 15, y: 1853 },
  { name: t('Palace Hotel'), h: 37, y: 1875 },
  { name: t('Chronicle Building'), h: 66, y: 1890 },
  { name: t('Call Building'), h: 96, y: 1898 },
  { name: t('Pacific Telephone Building'), h: 133, y: 1925 },
  { name: t('Hartford Building'), h: 142, y: 1964 },
  { name: t('Bank of America Center'), h: 237, y: 1969 },
  { name: t('Transamerica Pyramid'), h: 260, y: 1972 },
  { name: t('Salesforce Tower'), h: 326, y: 2018 },
];

/** Names in towers.json that are landmarks, not buildings (masts, chimneys and antennas are always left out). */
export const NOT_BUILDING = /sutro tower|coit tower|golden gate|bay bridge|tower of jewels|palace of fine arts|city hall|grace cathedral|cathedral|church|mission dolores|sather|campanile|lighthouse|stadium|park$|oracle|chase center/i;

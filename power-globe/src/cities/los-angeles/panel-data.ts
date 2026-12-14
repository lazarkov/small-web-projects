import { t } from '../../i18n';
import INDEX from '../../timelines/los-angeles-index.json';

/**
 * Los Angeles's panel facts: built-in fallbacks for the figures until (or
 * unless) public/data/los-angeles/ supplies better (population.json,
 * extent.json, towers.json), and the tallest landmark by period. The
 * series are the history build's META.panel (scripts/lib/los-angeles.mjs),
 * through src/timelines/los-angeles-index.json.
 */

/** The people of the City of Los Angeles within its limits of the day: the pueblo's counts, then the US census. */
export const POPULATION_FALLBACK: [number, number][] = (INDEX.panel?.population as [number, number][] | undefined) ?? [
  [1781, 44], [1800, 315], [1820, 650], [1850, 1610], [1870, 5728], [1890, 50395], [1900, 102479], [1910, 319198],
  [1920, 576673], [1930, 1238048], [1940, 1504277], [1950, 1970358], [1960, 2479015], [1970, 2816061], [1980, 2966850],
  [1990, 3485398], [2000, 3694820], [2010, 3792621], [2020, 3898747], [2025, 3880000],
];

/** The built-up city in km², roughly; replaced by extent.json when it exists. */
export const AREA_FALLBACK: [number, number][] = (INDEX.panel?.area as [number, number][] | undefined) ?? [
  [1781, 0.1], [1850, 1], [1880, 4], [1900, 30], [1920, 180], [1930, 400], [1950, 650], [1970, 950], [2025, 1010],
];

/**
 * The tallest landmark (the modelled churches, civic towers and skyscrapers),
 * with when it stood. Heights before 1900 approximate. City Hall was kept
 * the tallest by the city's 150-foot height limit, which it alone was
 * exempted from, until the limit went in 1957.
 */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('The Tongva village of Yaanga'), h: null, from: 1700, to: 1781.67 },
  { name: t('The pueblo’s adobe chapel'), h: null, from: 1781.67, to: 1822.95 },
  { name: t('The Plaza Church'), h: 12, from: 1822.95, to: 1876 },
  { name: t('St. Vibiana’s Cathedral'), h: 35, from: 1876, to: 1891 },
  { name: t('The Red Sandstone Courthouse'), h: 49, from: 1891, to: 1928.3 },
  { name: t('Los Angeles City Hall'), h: 138, from: 1928.3, to: 1973 },
  { name: t('Aon Center'), h: 262, from: 1973, to: 1989.5 },
  { name: t('U.S. Bank Tower'), h: 310, from: 1989.5, to: 2017.5 },
  { name: t('Wilshire Grand Center'), h: 335, from: 2017.5, to: 9999 },
];

/** The tallest building (to be lived or worked in) until towers.json takes over (from 1968). */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('Avila Adobe'), h: 5, y: 1818 },
  { name: t('Pico House'), h: 15, y: 1870 },
  { name: t('Baker Block'), h: 20, y: 1878 },
  { name: t('Braly Building'), h: 53, y: 1904 },
  { name: t('Los Angeles City Hall'), h: 138, y: 1928.3 },
];

/** Names in towers.json that are landmarks, not buildings. */
export const NOT_BUILDING = /observatory|stadium|coliseum|theme building|cathedral|church|campanile|tower of|watts towers|bowl|arena|pier|crane/i;

import { t } from '../../i18n';
import INDEX from '../../timelines/paris-index.json';

/**
 * Paris's panel facts: built-in fallbacks for the figures until (or unless)
 * public/data/paris/ supplies better (population.json, extent.json,
 * towers.json), and the tallest landmark by period.
 */

/**
 * The people of Paris: the town within its walls, then the twenty
 * arrondissements from 1860. Roman and medieval figures are historians'
 * estimates; from 1801 the census. The same series as the history build's
 * META.panel (scripts/lib/paris.mjs), through src/timelines/paris-index.json.
 */
export const POPULATION_FALLBACK: [number, number][] = (INDEX.panel?.population as [number, number][] | undefined) ?? [
  [-52, 2000], [150, 8000], [500, 15000], [1000, 25000], [1250, 160000], [1328, 200000], [1420, 100000], [1550, 275000],
  [1637, 415000], [1700, 510000], [1789, 640000], [1801, 546856], [1846, 1053897], [1861, 1696141], [1901, 2714068],
  [1921, 2906472], [1946, 2725374], [1954, 2850189], [1975, 2299830], [1999, 2125246], [2011, 2249975], [2021, 2133111], [2025, 2090000],
];

/**
 * The town's area in km², roughly: the Roman town, the walled city
 * (Philippe Auguste's wall 2.5 km², Charles V's 4.4, the Farmers-General
 * wall 34), the twenty arrondissements (78 km² in 1860, 105 with the two
 * woods from 1929); replaced by extent.json's built-up area when it exists.
 */
export const AREA_FALLBACK: [number, number][] = (INDEX.panel?.area as [number, number][] | undefined) ?? [
  [-52, 0.2], [150, 1], [280, 0.1], [1000, 0.8], [1190, 2.5], [1370, 4.4], [1640, 5.7], [1700, 11], [1785, 34], [1860, 78], [1929, 105], [2025, 105],
];

/**
 * The tallest landmark (towers, spires, domes - not masts or chimneys),
 * with when it stood. h null: shown by name only (heights before 1200 are
 * unknown).
 */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('The forum and temple of Lutetia'), h: null, from: -52, to: 360 },
  { name: t('The walls of the Île de la Cité'), h: null, from: 360, to: 1000 },
  { name: t('Saint-Germain-des-Prés, the bell tower'), h: null, from: 1000, to: 1250 },
  { name: t('Notre-Dame de Paris, the towers'), h: 69, from: 1250, to: 1706 },
  { name: t('Dôme des Invalides'), h: 107, from: 1706, to: 1888.98 },
  { name: t('Eiffel Tower'), h: 300, from: 1888.98, to: 1957 },
  { name: t('Eiffel Tower, with its antenna'), h: 320, from: 1957, to: 2000 },
  { name: t('Eiffel Tower, with its antenna'), h: 324, from: 2000, to: 2022 },
  { name: t('Eiffel Tower, with its antenna'), h: 330, from: 2022, to: 9999 },
];

/** The tallest building (to be lived or worked in) until towers.json takes over (from 1950). */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('Grand Palais'), h: 45, y: 1900 },
  { name: t('Hôpital Beaujon'), h: 47.5, y: 1935 },
  { name: t('Tour Albert'), h: 67, y: 1960 },
  { name: t('Tour Nobel'), h: 105, y: 1966 },
  { name: t('Tour Montparnasse'), h: 210, y: 1973 },
  { name: t('Tour First'), h: 231, y: 2011 },
];

/** Names in towers.json that are landmarks, not buildings. */
export const NOT_BUILDING = /eiffel|sacré|notre-dame|tour saint-jacques|panthéon|invalides/i;

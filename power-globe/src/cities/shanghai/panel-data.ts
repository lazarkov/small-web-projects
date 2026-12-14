import { t } from '../../i18n';
import INDEX from '../../timelines/shanghai-index.json';

/**
 * Shanghai's panel facts: fallbacks until public/data/shanghai/ supplies
 * better (population.json, extent.json), and the tallest landmark and
 * building by period.
 */

/** The same series as the history build's META.panel (scripts/lib/shanghai.mjs), through shanghai-index.json. */
export const POPULATION_FALLBACK: [number, number][] = (INDEX.panel?.population as [number, number][] | undefined) ?? [[1291, 30000], [1843, 230000], [1949, 5060000], [2025, 24800000]];
export const AREA_FALLBACK: [number, number][] = (INDEX.panel?.area as [number, number][] | undefined) ?? [[1291, 0.3], [1843, 3.7], [1949, 74], [2025, 1315]];

/** The tallest landmark (pagodas, spires, towers - not masts or chimneys). */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('Longhua Pagoda'), h: 40, from: 1291, to: 1910.8 },
  { name: t('St. Ignatius Cathedral, Xujiahui'), h: 57, from: 1910.8, to: 1927.9 },
  { name: t('Customs House'), h: 79, from: 1927.9, to: 1934.9 },
  { name: t('Park Hotel'), h: 84, from: 1934.9, to: 1955.2 },
  { name: t('Sino-Soviet Friendship Building'), h: 110, from: 1955.2, to: 1994.75 },
  { name: t('Oriental Pearl Tower'), h: 468, from: 1994.75, to: 2007.9 },
  { name: t('Shanghai World Financial Center'), h: 492, from: 2007.9, to: 2014.6 },
  { name: t('Shanghai Tower'), h: 632, from: 2014.6, to: 9999 },
];

/**
 * The tallest building (to be lived or worked in). Kept by hand to today:
 * towers.json's own records stop at 400 m in the panel, below Shanghai's
 * three supertall towers.
 */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('HSBC Building'), h: 53, y: 1923 },
  { name: t('Customs House'), h: 79, y: 1927 },
  { name: t('Park Hotel'), h: 84, y: 1934 },
  { name: t('Shanghai Union Building'), h: 107, y: 1985 },
  { name: t('Hilton Shanghai'), h: 143, y: 1988 },
  { name: t('Shanghai New Jinjiang Hotel'), h: 153, y: 1990 },
  { name: t('Shanghai International Trade Centre'), h: 142, y: 1987 },
  { name: t('Jin Mao Tower'), h: 421, y: 1999 },
  { name: t('Shanghai World Financial Center'), h: 492, y: 2008 },
  { name: t('Shanghai Tower'), h: 632, y: 2015 },
];

/**
 * Names in towers.json the panel leaves out: the landmarks that are not
 * buildings, and every name in Chinese characters (OSM's names here are
 * mostly Chinese only, and the panel would show them untranslated; the
 * hand-kept list above covers the records).
 */
export const NOT_BUILDING = /东方明珠|oriental pearl|电视塔|tv tower|exhibition|[\u3400-\u9fff]/i;

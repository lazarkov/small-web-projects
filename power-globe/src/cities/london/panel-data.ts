import { t } from '../../i18n';
import INDEX from '../../timelines/london-index.json';

/**
 * London's panel facts: built-in fallbacks for the figures until (or unless)
 * public/data/london/ supplies better (population.json, extent.json,
 * towers.json), and the tallest landmark by period.
 */

/**
 * The people of London: Roman Londinium and Southwark, Saxon Lundenwic, the
 * medieval City and Westminster (historians' estimates), then from 1801 the
 * census for the area of today's Greater London. The same series as the
 * history build's META.panel (scripts/lib/london.mjs), through
 * src/timelines/london-index.json.
 */
export const POPULATION_FALLBACK: [number, number][] = (INDEX.panel?.population as [number, number][] | undefined) ?? [
  [47, 1000], [60, 10000], [62, 3000], [120, 30000], [200, 25000], [300, 15000], [410, 5000], [450, 500], [600, 2000],
  [700, 7000], [886, 5000], [1000, 12000], [1100, 15000], [1200, 25000], [1300, 80000], [1348, 75000], [1350, 40000],
  [1500, 50000], [1600, 200000], [1650, 375000], [1665, 460000], [1666, 380000], [1700, 575000], [1750, 675000],
  [1801, 1011157], [1851, 2286609], [1901, 6226494], [1939, 8615000], [1951, 8164416], [1981, 6608513], [2001, 7172036],
  [2011, 8173941], [2021, 8799800], [2025, 9100000],
];

/**
 * The built-up town in km², roughly: the Roman walled city (1.3 km²) and
 * Southwark, Lundenwic (0.6), the medieval City and Westminster, then the
 * spreading metropolis, held from 1938 by the Green Belt (rough estimates
 * from period maps). Replaced by extent.json when it exists.
 */
export const AREA_FALLBACK: [number, number][] = (INDEX.panel?.area as [number, number][] | undefined) ?? [
  [47, 0.2], [60, 0.6], [62, 0.4], [120, 1.4], [200, 1.6], [410, 1], [500, 0.1], [700, 0.6], [886, 1], [1100, 1.5],
  [1300, 3], [1550, 4], [1600, 6], [1666, 10], [1700, 14], [1750, 18], [1800, 30], [1850, 70], [1880, 160], [1900, 250],
  [1914, 400], [1939, 1100], [1965, 1200], [2025, 1300],
];

/**
 * The tallest landmark (towers, keeps, spires - not masts or chimneys), with
 * when it stood. Heights before 1700 approximate: Old St Paul's spire is
 * given as 149 m (489 ft) by its 17th-century measurers, modern estimates
 * say 150-160 m; lightning burned it on 4 June 1561.
 */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('London Bridge'), h: null, from: 47, to: 100 },
  { name: t('The forum basilica, Londinium'), h: 25, from: 100, to: 300 },
  { name: t('The London Wall and its gates'), h: null, from: 300, to: 410 },
  { name: t('The ruins of Londinium'), h: null, from: 410, to: 604 },
  { name: t('St Paul’s, the first cathedral'), h: null, from: 604, to: 1065 },
  { name: t('Westminster Abbey (Edward the Confessor’s)'), h: null, from: 1065, to: 1100 },
  { name: t('The White Tower, Tower of London'), h: 27, from: 1100, to: 1221 },
  { name: t('Old St Paul’s Cathedral, its tower'), h: null, from: 1221, to: 1314 },
  { name: t('Old St Paul’s Cathedral, its spire'), h: 149, from: 1314, to: 1561.42 },
  { name: t('Old St Paul’s Cathedral, its tower'), h: 87, from: 1561.42, to: 1666.67 },
  { name: t('Southwark Cathedral, its tower'), h: 55, from: 1666.67, to: 1677 },
  { name: t('The Monument'), h: 62, from: 1677, to: 1680 },
  { name: t('St Mary-le-Bow'), h: 72, from: 1680, to: 1710 },
  { name: t('St Paul’s Cathedral'), h: 111, from: 1710, to: 1964.8 },
  { name: t('Post Office Tower (BT Tower)'), h: 177, from: 1964.8, to: 1980 },
  { name: t('NatWest Tower (Tower 42)'), h: 183, from: 1980, to: 1991 },
  { name: t('One Canada Square'), h: 235, from: 1991, to: 2012 },
  { name: t('The Shard'), h: 310, from: 2012, to: 9999 },
];

/** The tallest building (to be lived or worked in), until towers.json can say (it does from 1960). */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number }[] = [
  { name: t('Queen Anne’s Mansions'), h: 47, y: 1873 },
  { name: t('Shell Mex House'), h: 58, y: 1931 },
  { name: t('Senate House'), h: 64, y: 1937 },
  { name: t('Shell Centre'), h: 107, y: 1961 },
  { name: t('Millbank Tower'), h: 118, y: 1963 },
  { name: t('NatWest Tower (Tower 42)'), h: 183, y: 1980 },
  { name: t('One Canada Square'), h: 235, y: 1991 },
  { name: t('The Shard'), h: 310, y: 2012 },
];

/** Names in towers.json that are landmarks, not buildings (masts, chimneys and antennas are always left out). */
export const NOT_BUILDING = /bt tower|post office tower|london eye|orbit|elizabeth tower|big ben|monument|st paul|westminster abbey|queen.s tower|crystal palace|wembley|emirates air line/i;

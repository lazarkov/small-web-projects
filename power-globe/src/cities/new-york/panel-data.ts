import { t } from '../../i18n';

/**
 * New York's panel facts: built-in fallbacks for the figures until (or
 * unless) public/data/new-york/ supplies better (population.json,
 * extent.json), the tallest landmark and building through the years, and
 * the info sheet's text.
 */

/**
 * The people of the city as it was at the time: New Amsterdam, the colonial
 * town, the City of New York (Manhattan, with the Bronx's western part from
 * 1874) and, from 1898, the five boroughs. Censuses from 1790 (rounded
 * estimates before; 1776-83 the wartime flight and the British garrison).
 */
export const POPULATION_FALLBACK: [number, number][] = [
  [1624, 30], [1626, 270], [1630, 300], [1643, 500], [1656, 1000], [1664, 1500], [1698, 4937], [1731, 8622],
  [1756, 13046], [1771, 21863], [1776, 25000], [1783, 12000], [1790, 33131], [1800, 60515], [1810, 96373],
  [1820, 123706], [1830, 202589], [1840, 312710], [1850, 515547], [1860, 813669], [1870, 942292], [1880, 1206299],
  [1890, 1515301], [1897.9, 2000000], [1898, 3350000], [1900, 3437202], [1910, 4766883], [1920, 5620048],
  [1930, 6930446], [1940, 7454995], [1950, 7891957], [1960, 7781984], [1970, 7894862], [1980, 7071639],
  [1990, 7322564], [2000, 8008278], [2010, 8175133], [2020, 8804190], [2025, 8480000],
];

/** Built-up area in km², roughly (the city's extent on period maps); replaced by extent.json when it exists. */
export const AREA_FALLBACK: [number, number][] = [
  [1624, 0.05], [1653, 0.3], [1664, 0.4], [1700, 0.7], [1776, 2.5], [1800, 4], [1825, 8], [1850, 20], [1875, 45],
  [1900, 140], [1930, 450], [1960, 700], [1990, 770], [2025, 780],
];

/**
 * The tallest landmark - steeples, towers, the statue, the skyscrapers (not
 * masts or chimneys) - with when it stood. To the tip of the spire or the
 * torch; the Empire State Building without its mast (1950).
 */
export const TALLEST_LANDMARK: { name: string; h: number | null; from: number; to: number }[] = [
  { name: t('Fort Amsterdam'), h: null, from: 1624, to: 1626 },
  { name: t('Fort Amsterdam'), h: 8, from: 1626, to: 1642 },
  { name: t('St. Nicholas Church, Fort Amsterdam'), h: 25, from: 1642, to: 1698 },
  { name: t('Trinity Church'), h: 53, from: 1698, to: 1776.72 },
  // Trinity burned in the Great Fire of 1776; the Dutch churches' steeples stood over the occupied town.
  { name: t('Middle Dutch Church'), h: null, from: 1776.72, to: 1790 },
  { name: t('Trinity Church'), h: 61, from: 1790, to: 1796 },
  { name: t('St. Paul’s Chapel'), h: 66, from: 1796, to: 1846.4 },
  { name: t('Trinity Church'), h: 86, from: 1846.4, to: 1853.5 },
  { name: t('Latting Observatory'), h: 96, from: 1853.5, to: 1856.7 },
  { name: t('Trinity Church'), h: 86, from: 1856.7, to: 1886.82 },
  { name: t('Statue of Liberty'), h: 93, from: 1886.82, to: 1890.95 },
  { name: t('New York World Building'), h: 94, from: 1890.95, to: 1899 },
  { name: t('Park Row Building'), h: 119, from: 1899, to: 1908 },
  { name: t('Singer Building'), h: 187, from: 1908, to: 1909 },
  { name: t('Metropolitan Life Tower'), h: 213, from: 1909, to: 1913.3 },
  { name: t('Woolworth Building'), h: 241, from: 1913.3, to: 1930.3 },
  { name: t('40 Wall Street'), h: 283, from: 1930.3, to: 1930.4 },
  { name: t('Chrysler Building'), h: 319, from: 1930.4, to: 1931.33 },
  { name: t('Empire State Building'), h: 381, from: 1931.33, to: 1972 },
  { name: t('World Trade Center'), h: 417, from: 1972, to: 2001.69 },
  { name: t('Empire State Building'), h: 381, from: 2001.69, to: 2013.35 },
  { name: t('One World Trade Center'), h: 541, from: 2013.35, to: 9999 },
];

/**
 * The tallest building (to be lived or worked in) as each first rose above
 * all before it. The panel takes these alone (buildingsFromFile is past the
 * last year): towers.json lacks the buildings since demolished (the Singer,
 * the twin towers) and its height cap would drop the supertalls.
 */
export const TALLEST_BUILDING_FALLBACK: { name: string; h: number; y: number; to?: number }[] = [
  { name: t('Equitable Life Building'), h: 40, y: 1870 },
  { name: t('New-York Tribune Building'), h: 79, y: 1875 },
  { name: t('New York World Building'), h: 94, y: 1890.95 },
  { name: t('Manhattan Life Insurance Building'), h: 106, y: 1894 },
  { name: t('Park Row Building'), h: 119, y: 1899 },
  { name: t('Singer Building'), h: 187, y: 1908 },
  { name: t('Metropolitan Life Tower'), h: 213, y: 1909 },
  { name: t('Woolworth Building'), h: 241, y: 1913.3 },
  { name: t('40 Wall Street'), h: 283, y: 1930.3 },
  { name: t('Chrysler Building'), h: 319, y: 1930.4 },
  { name: t('Empire State Building'), h: 381, y: 1931.33 },
  { name: t('World Trade Center'), h: 417, y: 1972, to: 2001.69 },
  { name: t('One World Trade Center'), h: 541, y: 2014.83 },
];

import type { CityLabels, LabelPlace, LabelRiver } from '../../city/config';

/**
 * Paris's names: districts.json carries the quarters, the arrondissements
 * and the landmarks with their years; this completes it - the river names
 * until land.json has them, a few heights, the landmarks named from across
 * the city, and the canals dug in the city's time.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

/** Names districts.json lacks. */
const PLACES: LabelPlace[] = [
  { name: 'Lutetia', lon: 2.3445, lat: 48.8465, from: -52, to: 360, kind: 'district' },
];

/** Until land.json has rivers. */
const RIVERS: LabelRiver[] = [
  { name: 'Seine', line: [[2.41, 48.815], [2.3775, 48.8358], [2.3605, 48.8492], [2.3468, 48.8567], [2.3248, 48.8619], [2.2997, 48.8633], [2.2787, 48.8495], [2.2603, 48.832]] },
  { name: 'Marne', line: [[2.52, 48.81], [2.49, 48.825], [2.46, 48.816], [2.43, 48.808], [2.41, 48.8]] },
  { name: 'Canal Saint-Martin', from: 1825, line: [[2.3711, 48.8838], [2.3634, 48.875], [2.3633, 48.874]] },
];

/** Landmarks named at their tops (metres) when districts.json gives no height. */
const HEIGHTS: Record<string, number> = {
  'Eiffel Tower': 330,
  'Notre-Dame de Paris': 96,
  'Sacré-Cœur': 83,
  'Tour Montparnasse': 210,
  'Grande Arche': 110,
  'Tour First': 231,
  'Les Invalides': 107,
  Panthéon: 83,
  'Arc de Triomphe': 50,
};

/** Named from across the city. */
const MAJOR = /eiffel|notre-dame de paris|sacré-cœur|arc de triomphe$|louvre (museum|palace)|les invalides|panthéon|montparnasse$|grande arche|opéra garnier|versailles/i;

/** Canals dug in the city's time (named from then). */
const RIVER_FROM: [RegExp, number][] = [
  [/canal de l.ourcq/i, 1822],
  [/canal saint-denis/i, 1821],
  [/canal saint-martin/i, 1825],
  [/canal de chelles/i, 1848],
];

export const PARIS_LABELS: CityLabels = { places: PLACES, rivers: RIVERS, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };

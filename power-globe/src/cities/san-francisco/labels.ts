import type { CityLabels, LabelPlace, LabelRiver } from '../../city/config';

/**
 * San Francisco's names: districts.json carries the neighbourhoods, the
 * towns around the bay and the landmarks with their years and heights;
 * this completes it - the water and the hills the file lacks, the heights
 * of landmarks it gives none for, and the creeks until land.json names them.
 * Labels stand on the ground (the hills), so a hill's name sits on its top.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

const PLACES: LabelPlace[] = [
  // The water.
  { name: 'Golden Gate', lon: -122.4935, lat: 37.8125, from: 1846.5, kind: 'district' },
  { name: 'San Francisco Bay', lon: -122.345, lat: 37.765, from: 1776, kind: 'ward' },
  { name: 'Pacific Ocean', lon: -122.56, lat: 37.745, from: 1776, kind: 'ward' },
  { name: 'Yerba Buena Cove', lon: -122.398, lat: 37.7935, from: 1776, to: 1853, kind: 'district' },
  { name: 'Richardson Bay', lon: -122.49, lat: 37.874, from: 1776, kind: 'district' },
  { name: 'Lake Merced', lon: -122.4935, lat: 37.7245, from: 1776, kind: 'district' },
  // The hills the file lacks.
  { name: 'San Bruno Mountain', lon: -122.434, lat: 37.6874, from: 1776, kind: 'landmark' },
  { name: 'Marin Headlands', lon: -122.505, lat: 37.83, from: 1776, kind: 'district' },
  { name: 'Mount Livermore', lon: -122.4325, lat: 37.8615, from: 1776, kind: 'landmark' },
  { name: 'Grizzly Peak', lon: -122.2385, lat: 37.8812, from: 1776, kind: 'landmark' },
];

/** Until land.json names them: the creeks of the old city, buried or culverted as it grew. */
const RIVERS: LabelRiver[] = [];

/** Landmarks named at their tops (metres) when districts.json gives no height. */
const HEIGHTS: Record<string, number> = {
  'Presidio': 10,
  'Cliff House': 25,
  'Sutro Baths': 20,
  'Cable Car Barn': 18,
  'Kezar Stadium': 20,
  'Candlestick Park': 35,
  'Oracle Park': 40,
  'Chase Center': 35,
  'Moscone Center': 20,
  'Pier 39': 12,
  'Ghirardelli Square': 25,
  'Fort Mason': 15,
  'Embarcadero Freeway': 20,
};

/** Canals and channels dug in the city's time: named from then. */
const RIVER_FROM: [RegExp, number][] = [[/tidal canal/i, 1902]];

export const SF_LABELS: CityLabels = {
  places: PLACES,
  rivers: RIVERS,
  heights: HEIGHTS,
  riverFrom: RIVER_FROM,
};

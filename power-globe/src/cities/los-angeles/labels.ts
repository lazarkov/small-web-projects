import type { CityLabels, LabelPlace } from '../../city/config';

/**
 * Los Angeles's names that complete districts.json: the water, the
 * mountains and hills (named at their crests, on the ground), and the
 * heights of the tall landmarks so their names sit at their tops.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

const PLACES: LabelPlace[] = [
  // The water.
  { name: 'Pacific Ocean', lon: -118.6, lat: 33.86, from: 1781, kind: 'ward' },
  { name: 'Santa Monica Bay', lon: -118.53, lat: 33.93, from: 1781, kind: 'ward' },
  { name: 'San Pedro Bay', lon: -118.17, lat: 33.725, from: 1781, kind: 'district' },
  // The mountains and hills.
  { name: 'Santa Monica Mountains', lon: -118.56, lat: 34.105, from: 1781, kind: 'ward' },
  { name: 'Hollywood Hills', lon: -118.36, lat: 34.125, from: 1910, kind: 'district' },
  { name: 'Griffith Park', lon: -118.295, lat: 34.135, from: 1896, kind: 'district' },
  { name: 'San Gabriel Mountains', lon: -118.12, lat: 34.255, from: 1781, kind: 'ward' },
  { name: 'Mount Wilson', lon: -118.0647, lat: 34.2236, from: 1781, kind: 'landmark' },
  { name: 'Mount Lukens', lon: -118.2383, lat: 34.2683, from: 1781, kind: 'landmark' },
  { name: 'Verdugo Mountains', lon: -118.3, lat: 34.226, from: 1781, kind: 'district' },
  { name: 'Baldwin Hills', lon: -118.372, lat: 34.012, from: 1781, kind: 'district' },
  { name: 'Palos Verdes Hills', lon: -118.35, lat: 33.758, from: 1781, kind: 'district' },
  { name: 'Puente Hills', lon: -117.99, lat: 34.005, from: 1781, kind: 'district' },
];

/** Landmarks named at their tops (metres). */
const HEIGHTS: Record<string, number> = {
  'Plaza Church': 12,
  'Mission San Gabriel': 12,
  'Mission San Fernando': 10,
  'Los Angeles City Hall': 138,
  'US Bank Tower': 310,
  'U.S. Bank Tower': 310,
  'Wilshire Grand Center': 335,
  'Aon Center': 262,
  'Capitol Records Building': 46,
  'Griffith Observatory': 25,
  'Union Station': 38,
  'Los Angeles Memorial Coliseum': 40,
  'Rose Bowl': 25,
  'Dodger Stadium': 35,
  'SoFi Stadium': 60,
  'Walt Disney Concert Hall': 45,
  'Getty Center': 25,
  'Queen Mary': 55,
  'Watts Towers': 30,
  'Santa Monica Pier': 15,
};

/** Named from across the city. */
const MAJOR = /^(Los Angeles City Hall|Griffith Observatory|Union Station|Los Angeles Memorial Coliseum|Dodger Stadium|Wilshire Grand Center|Santa Monica Pier|Plaza)$/;

/** The Venice canals (1905) and Marina del Rey (1962-65), dug in the city's time. */
const RIVER_FROM: [RegExp, number][] = [
  [/^(grand|carroll|howland|linnie|sherman) canal$/i, 1905],
  [/^(naples|rivo alto) canal$/i, 1906],
  [/alamitos bay/i, 1906],
];

export const LA_LABELS: CityLabels = { places: PLACES, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };

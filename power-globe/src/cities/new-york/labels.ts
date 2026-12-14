import type { CityLabels, LabelPlace } from '../../city/config';

/**
 * New York's names: districts.json (built with the city's data) carries the
 * boroughs, neighbourhoods and landmarks with their years; this completes
 * it - heights of tall landmarks the file leaves out (named at their tops),
 * the landmarks named from across the city, and the canals dug in the
 * city's time. (scripts/i18n-extract.mjs collects every `name: '...'` here
 * for translation.)
 */

/** Names the file lacks. */
const PLACES: LabelPlace[] = [
  { name: 'Manahatta', lon: -73.97, lat: 40.78, from: 1500, to: 1625, kind: 'ward' },
  { name: 'New Amsterdam', lon: -74.0115, lat: 40.7045, from: 1625, to: 1664.7, kind: 'district' },
  { name: 'Singer Building', lon: -74.0105, lat: 40.7097, from: 1908, to: 1968.3, kind: 'landmark', h: 187 },
  { name: 'Metropolitan Life Tower', lon: -73.9874, lat: 40.7414, from: 1909, kind: 'landmark', h: 213 },
  { name: '432 Park Avenue', lon: -73.9721, lat: 40.7616, from: 2015, kind: 'landmark', h: 426 },
  { name: 'Central Park Tower', lon: -73.9809, lat: 40.7663, from: 2020, kind: 'landmark', h: 472 },
  { name: 'One Vanderbilt', lon: -73.9786, lat: 40.7531, from: 2020.7, kind: 'landmark', h: 427 },
  { name: 'Hudson Yards', lon: -74.0014, lat: 40.7539, from: 2019.2, kind: 'district' },
];

/** Tall landmarks in districts.json without a height: named at their tops. */
const HEIGHTS: Record<string, number> = {
  'Federal Hall': 20,
  'City Hall': 34,
  "St. Paul's Chapel": 66,
  'Madison Square Garden': 46,
  'New York Public Library': 30,
  'Unisphere': 43,
  'The Cloisters': 50,
  'Pennsylvania Station': 46,
};

/** Named from across the city. */
const MAJOR = /empire state|one world trade|^world trade center|statue of liberty|brooklyn bridge|central park|times square|chrysler|george washington bridge|verrazzano|central park tower/i;

/** Canals dug in the city's time (named from then). */
const RIVER_FROM: [RegExp, number][] = [
  [/gowanus/i, 1869],
  [/harlem river ship canal/i, 1895],
  [/morris canal/i, 1836],
];

export const NY_LABELS: CityLabels = { places: PLACES, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };

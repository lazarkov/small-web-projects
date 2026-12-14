import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of San Francisco: not on the globe, but in the city itself.
 * It opens on the planet, flies down over the Golden Gate, and hands over
 * to a 3D city (src/city/ + src/cities/san-francisco/) that grows with the
 * years - the presidio and the mission, Yerba Buena's cove and the Gold
 * Rush port, the cable cars and Victorians on the hills, the earthquake and
 * fire of 1906, the great bridges, the towers of today.
 */

/**
 * Moments acted out at night (the next card goes back to day): the fire of
 * May 1851, the Exposition's illuminations, the Bay Lights - from moments.ts
 * (Loma Prieta brings its own dusk and blackout).
 */
export const SAN_FRANCISCO_NIGHT_MOMENTS = ['fires-1851', 'expo-1915', 'loma-prieta-1989', 'bay-lights'];

/** The year it opens on: the eve of the earthquake - the Victorian city at its height, the Call Building, the Ferry Building, cable cars on every hill. */
const START = 1905;

/**
 * The whole city: where the intro lands and "reset view" goes. From over
 * the bay off Mission Bay, looking north-west: the waterfront, the Ferry
 * Building and downtown in front, Rincon, Nob, Russian and Telegraph Hills,
 * the Bay Bridge on the right, the Golden Gate and the Marin Headlands with
 * Mount Tamalpais beyond, Twin Peaks on the left (the target sits a little
 * east of downtown, so the city clears the side panel).
 */
const OVERVIEW = { at: [-122.418, 37.792] as [number, number], distance: 1050, heading: 310, pitch: 30 };

export const SAN_FRANCISCO = cityTimeline({
  meta: CITY_META['san-francisco'],
  city: () => import('../cities/san-francisco/config').then((m) => m.SAN_FRANCISCO_CITY),
  now: 2025,
  // Two and a half centuries on one slider, spread by the events: the mission and presidio years narrow, the Gold Rush's crowded decade wide.
  scale: [[1776, 0], [1835, 0.07], [1848, 0.15], [1856, 0.25], [1906, 0.42], [1945, 0.64], [1989, 0.83], [2025, 1]],
  start: START,
  overview: OVERVIEW,
  night: SAN_FRANCISCO_NIGHT_MOMENTS,
  loading: t('Loading {city}', { city: t('San Francisco') }),
  kind: t('San Francisco'),
  stripLabel: t('The eras of San Francisco’s history, with a dot for each event'),
});

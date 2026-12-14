import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of Los Angeles: not on the globe, but in the city itself. It
 * opens on the planet, flies down over Santa Monica Bay, and hands over to
 * a 3D city (src/city/ + src/cities/los-angeles/) that grows with the years
 * - the pueblo by the river, the missions and ranchos, the railroads and
 * the oil boom, the Red Cars, Hollywood and City Hall, the freeways and the
 * suburbs filling the basin, the towers of downtown - under the Santa
 * Monica Mountains and the San Gabriels.
 */

/** Moments acted out at night (the next card goes back to day): Watts, the 1984 Games' finale, Northridge at 4:31 am, the fires of January 2025. */
export const LOS_ANGELES_NIGHT_MOMENTS = ['watts-1965', 'olympics-1984', 'northridge-1994', 'fires-2025'];

/** The year it opens on: the Olympic summer of 1932 - City Hall alone over the Deco city, the Red Cars at their height, oil derricks, Hollywood in its golden age, no freeways yet. */
const START = 1932;

/**
 * The whole city: where the intro lands and "reset view" goes. From high
 * over the basin south-west of downtown, looking north-north-east: the
 * grid of the city in front, downtown's towers and City Hall, the
 * Hollywood Hills and Griffith Park on the left, the Verdugos, Pasadena
 * under the San Gabriels' wall beyond, Mount Baldy on the right of the
 * horizon (the target sits east of downtown, so the city clears the side
 * panel).
 */
const OVERVIEW = { at: [-118.252, 34.058] as [number, number], distance: 1300, heading: 28, pitch: 19 };

export const LOS_ANGELES = cityTimeline({
  meta: CITY_META['los-angeles'],
  city: () => import('../cities/los-angeles/config').then((m) => m.LOS_ANGELES_CITY),
  now: 2025,
  // Two and a half centuries on one slider, spread by the events: the pueblo's quiet decades narrow, the boom city and the metropolis wide.
  scale: [[1769, 0], [1781, 0.04], [1850, 0.2], [1876, 0.27], [1900, 0.34], [1913, 0.42], [1945, 0.66], [1990, 0.86], [2025, 1]],
  start: START,
  overview: OVERVIEW,
  night: LOS_ANGELES_NIGHT_MOMENTS,
  loading: t('Loading {city}', { city: t('Los Angeles') }),
  kind: t('Los Angeles'),
  stripLabel: t('The eras of Los Angeles’s history, with a dot for each event'),
});

import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of Shanghai: it opens on the planet, flies down onto the
 * Huangpu and hands over to a 3D city (src/city/ + src/cities/shanghai/)
 * that grows with the years - the walled county town, the treaty port and
 * the Bund, war and revolution, the workers' villages and the towers of
 * Pudong.
 */

/** Moments acted out at night: the attack on Zhabei, the Expo's opening night, the skyline's lights. */
export const SHANGHAI_NIGHT_MOMENTS = ['battle-1932', 'expo-2010', 'bund-lights'];

/** The year it opens on: the Bund complete - the banks, the Customs House, Sassoon House, the Park Hotel - before the war. */
const START = 1935;

/**
 * The whole city: from over Pudong, looking west-north-west across the
 * Huangpu at the Bund, with the Old City to the left and the settlements
 * behind (the target sits a little east so the city clears the side panel).
 */
const OVERVIEW = { at: [121.4915, 31.235] as [number, number], distance: 700, heading: 290, pitch: 28 };

export const SHANGHAI = cityTimeline({
  meta: CITY_META['shanghai'],
  city: () => import('../cities/shanghai/config').then((m) => m.SHANGHAI_CITY),
  now: 2025,
  // Seven centuries on one slider: the county town in its first quarter, the crowded modern decades wider.
  scale: [[1291, 0], [1553, 0.08], [1843, 0.2], [1900, 0.32], [1937, 0.46], [1949, 0.55], [1990, 0.72], [2025, 1]],
  start: START,
  overview: OVERVIEW,
  night: SHANGHAI_NIGHT_MOMENTS,
  loading: t('Loading {city}', { city: t('Shanghai') }),
  kind: t('Shanghai'),
  stripLabel: t('The eras of Shanghai’s history, with a dot for each event'),
});

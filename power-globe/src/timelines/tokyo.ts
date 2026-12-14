import { t } from '../i18n';
import { cityTimeline } from './city';
import { TOKYO_META } from './meta';

/**
 * The History of Tokyo: not on the globe, but in the city itself. It opens
 * on the planet, flies down onto Tokyo Bay, and hands over to a 3D city
 * (src/city/ + src/cities/tokyo/) that grows with the years - Edo's castle
 * town, the Meiji capital, the fires and the earthquake, the war, the
 * Olympics, the skyline.
 */

/** The city's centre (as in its config), for the intro without loading the city. */
const ORIGIN: [number, number] = [139.7528, 35.6852];
const [lon, lat] = ORIGIN;

export const TOKYO = cityTimeline({
  meta: TOKYO_META,
  city: () => import('../cities/tokyo/config').then((m) => m.TOKYO_CITY),
  now: 2025,
  scale: [
    [1457, 0], [1590, 0.07], [1603, 0.1], [1700, 0.24], [1868, 0.44], [1923, 0.6], [1945, 0.7], [1964, 0.78], [1990, 0.88], [2025, 1],
  ],
  start: 1603,
  // The whole city, seen from above the bay.
  overview: { at: [lon + 0.01, lat - 0.02], distance: 2600, heading: 330, pitch: 48 },
  night: ['ansei-quake', 'air-raids-1945', 'olympics-2021'],
  loading: t('Loading Tokyo'),
  kind: t('Tokyo'),
  stripLabel: t('The eras of Tokyo’s history, with a dot for each event'),
});

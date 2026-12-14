import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of Paris: not on the globe, but in the city itself. It opens
 * on the planet, flies down onto the Seine, and hands over to a 3D city
 * (src/city/ + src/cities/paris/) that grows with the years - Lutetia on its
 * island, Notre-Dame and the walled medieval city, the Louvre, the
 * Revolution, Haussmann's boulevards, the Eiffel Tower, La Défense.
 */

export const PARIS = cityTimeline({
  meta: CITY_META['paris'],
  city: () => import('../cities/paris/config').then((m) => m.PARIS_CITY),
  now: 2025,
  // Two thousand years on one slider: the Roman and early medieval town in its first fifth, the dense modern centuries spread out.
  scale: [
    [-52, 0], [486, 0.07], [987, 0.13], [1163, 0.18], [1515, 0.28], [1607, 0.33], [1789, 0.47], [1853, 0.57], [1889, 0.64],
    [1914, 0.7], [1945, 0.78], [1973, 0.86], [2000, 0.93], [2025, 1],
  ],
  // The eve of the Revolution: the royal city at its fullest, inside the new Farmers-General wall.
  start: 1789,
  // The whole city from above the Gare de Lyon, looking north-west down the Seine: the islands and Notre-Dame in the
  // middle, the Louvre, the Tuileries and the Eiffel Tower beyond, Montmartre on the right, La Défense on the horizon
  // (the target sits south-west of the centre so the city clears the side panel).
  overview: { at: [2.331, 48.8535], distance: 820, heading: 300, pitch: 34 },
  // Moments acted out at night (the next card goes back to day).
  night: ['commune-1871', 'expo-1889', 'notre-dame-2019', 'olympics-2024'],
  loading: t('Loading {city}', { city: t('Paris') }),
  kind: t('Paris'),
  stripLabel: t('The eras of the history of Paris, with a dot for each event'),
});

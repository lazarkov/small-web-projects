import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of New York: not on the globe, but in the city itself. It
 * opens on the planet, flies down onto the harbour, and hands over to a 3D
 * city (src/city/ + src/cities/new-york/) that grows with the years - the
 * Dutch town at the tip of Manhattan, the colonial port, the grid, the
 * bridges and the els, the skyscrapers, the city of today.
 */

export const NEW_YORK = cityTimeline({
  meta: CITY_META['new-york'],
  city: () => import('../cities/new-york/config').then((m) => m.NEW_YORK_CITY),
  now: 2025,
  scale: [
    [1609, 0], [1664, 0.12], [1783, 0.27], [1825, 0.36], [1898, 0.52], [1945, 0.72], [2001, 0.89], [2025, 1],
  ],
  // New Amsterdam at its fullest, as the Castello Plan drew it: the fort, the canal, the wall.
  start: 1660,
  // The skyline from low over the Upper Bay: the Battery and downtown in front, Midtown behind, the Hudson and the East River either side.
  overview: { at: [-74.0, 40.728], distance: 900, heading: 28, pitch: 16 },
  // The bridge's opening night, the blackout, the millennium, the Tribute in Light, Sandy.
  night: ['bridge-1883', 'blackout-1977', 'millennium-2000', 'tribute-2001', 'sandy-2012'],
  loading: t('Loading New York'),
  kind: t('New York'),
  stripLabel: t('The eras of New York’s history, with a dot for each event'),
});

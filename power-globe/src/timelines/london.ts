import { t } from '../i18n';
import { cityTimeline } from './city';
import { CITY_META } from './meta';

/**
 * The History of London: not on the globe, but in the city itself. It opens
 * on the planet, flies down onto the Thames, and hands over to a 3D city
 * (src/city/ + src/cities/london/) that grows with the years - Roman
 * Londinium at its bridge, the walled medieval City and Westminster, the
 * Great Fire and Wren's St Paul's, the docks and the Victorian metropolis,
 * the Blitz, and the towers of the City and Canary Wharf.
 */

/** Moments acted out at night (the next card goes back to day): the Blitz, the millennium's midnight, the Olympic opening ceremony. */
export const LONDON_NIGHT_MOMENTS = ['blitz-1940', 'millennium-2000', 'olympics-2012'];

/** The year it opens on: the eve of the Great Plague and the Great Fire - the walled City, Old St Paul's, the bridge with its houses, the Tower. */
const START = 1665;

/**
 * The whole city: where the intro lands and "reset view" goes. From over
 * Rotherhithe, looking north-west up the Thames: the Tower, London Bridge
 * and the City in front, St Paul's on its hill, the river bending past the
 * Strand to Westminster, Southwark on the left, the Northern Heights on the
 * horizon (the target sits a little south of the City so the city clears
 * the side panel).
 */
const OVERVIEW = { at: [-0.1, 51.506] as [number, number], distance: 650, heading: 300, pitch: 26 };

export const LONDON = cityTimeline({
  meta: CITY_META['london'],
  city: () => import('../cities/london/config').then((m) => m.LONDON_CITY),
  now: 2025,
  // Two thousand years on one slider, spread by the events: Roman and Saxon London in its first fifth, the crowded modern centuries wider.
  scale: [
    [47, 0], [410, 0.1], [1066, 0.2], [1485, 0.31], [1666, 0.43], [1714, 0.49], [1837, 0.6], [1901, 0.7], [1945, 0.78],
    [1981, 0.85], [2025, 1],
  ],
  start: START,
  overview: OVERVIEW,
  night: LONDON_NIGHT_MOMENTS,
  loading: t('Loading {city}', { city: t('London') }),
  kind: t('London'),
  stripLabel: t('The eras of London’s history, with a dot for each event'),
});

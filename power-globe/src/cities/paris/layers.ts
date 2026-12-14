import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { ponds } from './terrain-ponds';
import { landmarksEarly } from './landmarks-early';
import { landmarksModern } from './landmarks-modern';
import { transportExtra } from './transport';
import { moments } from './moments';

/**
 * Paris's layers, in drawing order: the land and the Seine, and the ponds
 * up on the hills; the ordinary city (fabric-style.ts); the tall buildings
 * (towers.json); the landmarks before 1900 (walls, churches, palaces, the
 * Eiffel Tower) and the modern ones; the railways, ships and planes, and
 * the city's own traffic (the streets' carriages and buses, the Seine's
 * boats, the funicular, the balloons); the moments (the Bastille, the
 * Commune, the Exposition, the flood, the Liberation, Notre-Dame's fire,
 * the Olympics); the sky and the light; the names.
 */
export const parisLayers = (): CityLayer[] => [
  land(),
  ponds(),
  // The ordinary city, standing on the buttes (the engine's fabric follows CityConfig.ground).
  fabric(),
  towers(),
  landmarksEarly(),
  landmarksModern(),
  transport(),
  transportExtra(),
  moments(),
  atmosphere(),
  labels(),
];

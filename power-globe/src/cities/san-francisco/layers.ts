import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { groundMask } from './terrain';
import { fogBank } from './fog';
import { countryside } from './countryside';
import { transportExtra } from './transport-extra';
import { moments } from './moments';
import { landmarksEarly } from './landmarks-early';
import { landmarksModern } from './landmarks-modern';

/**
 * San Francisco's layers, in drawing order: the ground's water mask
 * (terrain.ts; draws nothing - it measures the shores so the hills meet the
 * bay at its level); the land, the bay and its landfills, and the
 * grass, scrub and dunes before the city (countryside.ts); the ordinary
 * city (fabric-style.ts); the tall buildings (towers.json); the landmarks
 * before and after 1906; the railways, ferries, ships and planes, and the
 * city's own traffic (transport-extra.ts: the cable cars, the Gold Rush
 * anchorage); the moments (the Gold Rush, the fires of 1851, 1906, the
 * Exposition, the Golden Gate's opening, Loma Prieta, the Bay Lights);
 * the fog bank off the Golden Gate (fog.ts); the sky and the light; the
 * names.
 */
export const sanFranciscoLayers = (): CityLayer[] => [
  groundMask(),
  land(),
  // The grass, scrub and dunes before the city (countryside.ts), in place of the engine's farmland.
  countryside(),
  // The ordinary city, standing on the hills (the engine's fabric follows CityConfig.ground).
  fabric(),
  towers(),
  landmarksEarly(),
  landmarksModern(),
  transport(),
  transportExtra(),
  moments(),
  fogBank(),
  atmosphere(),
  labels(),
];

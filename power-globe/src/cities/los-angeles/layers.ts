import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { groundMask } from './terrain';
import { hillCover } from './hills';
import { landmarksEarly } from './landmarks-early';
import { landmarksModern } from './landmarks-modern';
import { transportExtra } from './transport-extra';
import { moments } from './moments';

/**
 * Los Angeles's layers, in drawing order: the ground's water mask
 * (terrain.ts; draws nothing - it measures the shores so the hills meet the
 * sea at its level); the land, the coast, the river and the port's fills;
 * the hills' chaparral and grass (hills.ts);
 * the ordinary city (fabric-style.ts), lifted onto the hills; the tall
 * buildings (towers.json); the pueblo's and the Victorian town's landmarks,
 * then the modern ones (City Hall to the Wilshire Grand, the stadiums, the
 * Observatory, the bridges); the railways, ships and planes, and the
 * streets' traffic (transport-extra.ts); the moments (oil, the aqueduct,
 * the Olympics, Watts, Northridge, the fires of 2025); the sky and the
 * light; the names.
 */
export const losAngelesLayers = (): CityLayer[] => [
  groundMask(),
  land(),
  // The chaparral, grass and rock of the hills over the land's own ground (hills.ts).
  hillCover(),
  // The ordinary city, standing on the hills (the engine's fabric follows CityConfig.ground).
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

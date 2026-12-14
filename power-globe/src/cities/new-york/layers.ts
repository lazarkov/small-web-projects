import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { groundMask } from './terrain';
import { landmarksEarly } from './landmarks-early';
import { landmarksModern } from './landmarks-modern';
import { transportExtra } from './transport-extra';
import { moments } from './moments';

/**
 * New York's layers, in drawing order: the water mask for the hills (reads
 * land.json; draws nothing - before the land, which raises its ground from
 * it); the land, the harbour and the landfill; the city fabric of ordinary
 * blocks; the tall buildings; the early landmarks (Fort Amsterdam to the
 * Brooklyn Bridge) and the modern ones (the skyscrapers, the bridges); the
 * railways, els, subways, ships and planes, then the city's own ferries,
 * street traffic and the bridge's trains; the moments (the great fires,
 * the bridge's and the statue's fireworks, the blackout, the Tribute in
 * Light, Sandy); the sky and the light; the names.
 */
export const newYorkLayers = (): CityLayer[] => [
  groundMask(),
  land(),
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

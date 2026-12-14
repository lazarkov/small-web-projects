import type { CityLayer } from '../types';

import { land } from './land';
import { fabric } from './fabric';
import { towers } from './towers';
import { transport } from './transport';
import { atmosphere } from './atmosphere';
import { labels } from './labels';

/** The engine's generic layers, for a city's CityConfig.layers() to list (with its own between them). */
export { atmosphere, fabric, labels, land, towers, transport };

/** Frameworks a city builds its own layers with: modelled landmarks (landmarks.ts), baked old landmarks (landmarks-old.ts), moments (moments.ts). */
export { landmarksLayer } from './landmarks';
export { oldLandmarksLayer } from './landmarks-old';
export { momentsLayer } from './moments';

/**
 * A city with no layers of its own yet: the land and water, the city fabric,
 * the tall buildings, the railways and roads, the sky and the names - in
 * drawing order. A city's own landmarks go after towers, its moments after
 * transport (as Tokyo's do: src/cities/tokyo/layers.ts).
 */
export const genericCityLayers = (): CityLayer[] => [land(), fabric(), towers(), transport(), atmosphere(), labels()];

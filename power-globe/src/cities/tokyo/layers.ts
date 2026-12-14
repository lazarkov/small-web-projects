import type { CityLayer } from '../../city/types';

import { land } from '../../city/layers/land';
import { fabric } from '../../city/layers/fabric';
import { towers } from '../../city/layers/towers';
import { transport } from '../../city/layers/transport';
import { atmosphere } from '../../city/layers/atmosphere';
import { labels } from '../../city/layers/labels';
import { landmarksOld } from './landmarks-old';
import { landmarksModern } from './landmarks-modern';
import { moments } from './moments';

/**
 * Tokyo's layers, in drawing order: the land and the bay; the city fabric of
 * ordinary streets; the tall buildings; the old and the modern landmarks;
 * the railways, ships and planes; the moments (fires, earthquakes,
 * fireworks); the sky and the light; the names.
 */
export const tokyoLayers = (): CityLayer[] => [land(), fabric(), towers(), landmarksOld(), landmarksModern(), transport(), moments(), atmosphere(), labels()];

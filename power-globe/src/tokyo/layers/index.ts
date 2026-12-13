import type { CityLayer } from '../types';

import { land } from './land';
import { fabric } from './fabric';
import { towers } from './towers';
import { landmarksOld } from './landmarks-old';
import { landmarksModern } from './landmarks-modern';
import { transport } from './transport';
import { moments } from './moments';
import { atmosphere } from './atmosphere';
import { labels } from './labels';

/**
 * The city's layers, in drawing order. Each file is one part of Tokyo, owned
 * on its own: the land and the bay; the city fabric of ordinary streets; the
 * tall buildings; the old and the modern landmarks; the railways, ships and
 * planes; the moments (fires, earthquakes, fireworks); the sky and the light.
 */
export const LAYERS: (() => CityLayer)[] = [land, fabric, towers, landmarksOld, landmarksModern, transport, moments, atmosphere, labels];

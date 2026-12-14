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
 * Shanghai's layers, in drawing order: the land, the Huangpu and Suzhou
 * Creek; the ordinary city (fabric-style.ts); the tall buildings
 * (towers.json); the old landmarks (the wall, the temples, Yu Garden,
 * Longhua Pagoda) and the modern ones (the Bund, the bridges, Lujiazui); the
 * railways, ships and planes; the moments; the sky and the light; the names.
 */
export const shanghaiLayers = (): CityLayer[] => [land(), fabric(), towers(), landmarksOld(), landmarksModern(), transport(), moments(), atmosphere(), labels()];

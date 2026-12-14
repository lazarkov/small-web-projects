import type { CityLabels, LabelRiver } from '../../city/config';

/**
 * Shanghai's names: districts.json carries the quarters, the settlements and
 * the landmarks with their years; this completes it - the rivers until
 * land.json has them, the landmarks named from across the city, and the
 * channels dug in the city's time.
 * (scripts/i18n-extract.mjs collects every `name: '...'` here for translation.)
 */

const RIVERS: LabelRiver[] = [
  { name: 'Huangpu River', line: [[121.5006, 31.392], [121.5307, 31.3321], [121.5608, 31.2871], [121.5257, 31.2601], [121.4925, 31.2475], [121.491, 31.228], [121.4805, 31.192], [121.4454, 31.1419]] },
  { name: 'Suzhou Creek', line: [[121.486, 31.2463], [121.4654, 31.2444], [121.4454, 31.2494], [121.4254, 31.2433], [121.3954, 31.2263]] },
];

const HEIGHTS: Record<string, number> = {
  'Oriental Pearl Tower': 468,
  'Jin Mao Tower': 421,
  'Shanghai World Financial Center': 492,
  'Shanghai Tower': 632,
  'Park Hotel': 84,
  'Customs House': 79,
  'Longhua Pagoda': 40,
};

const MAJOR = /oriental pearl|shanghai tower|jin mao|world financial|the bund|yu garden|longhua pagoda|park hotel/i;

const RIVER_FROM: [RegExp, number][] = [
  [/dianpu/i, 1978],
  [/chuanyang/i, 1978],
  [/dazhi/i, 1978],
];

export const SHANGHAI_LABELS: CityLabels = { rivers: RIVERS, heights: HEIGHTS, major: MAJOR, riverFrom: RIVER_FROM };

import type { SiteSpec } from '../../city/layers/modern-sites';

/**
 * Where modern Tokyo's landmarks stand - positions and axes from
 * OpenStreetMap's footprints (heading: the compass bearing of each model's
 * local -z axis).
 */

export const SITES = {
  tokyoStation: { lon: 139.765922, lat: 35.681218, heading: 13 },
  wako: { lon: 139.765024, lat: 35.671637, heading: 42 },
  diet: { lon: 139.74507, lat: 35.675933, heading: 167 },
  ryounkaku: { lon: 139.7942, lat: 35.7139, heading: 0 },
  rokumeikan: { lon: 139.757, lat: 35.6716, heading: 10 },
  tokyoTower: { lon: 139.745446, lat: 35.65859, heading: 34 },
  yoyogi: { lon: 139.7001295, lat: 35.667633, heading: -7.9 },
  budokan: { lon: 139.74987, lat: 35.69336, heading: 0 },
  tmg: { lon: 139.691713, lat: 35.6895, heading: -11 },
  fujiTv: { lon: 139.77427, lat: 35.626729, heading: -34 },
  rainbow: { lon: 139.763315, lat: 35.636601, heading: 20.9 },
  bigSight: { lon: 139.794071, lat: 35.629785, heading: -33 },
  skytree: { lon: 139.810714, lat: 35.710045, heading: -9 },
  stadium: { lon: 139.714546, lat: 35.677826, heading: -6 },
} satisfies Record<string, SiteSpec>;

/** Ground the modern landmarks hold: [lon, lat, radius m, from, to]. */
export const RESERVED_MODERN: [number, number, number, number, number | null][] = [
  [SITES.tokyoStation.lon, SITES.tokyoStation.lat, 175, 1908, null],
  [SITES.wako.lon, SITES.wako.lat, 25, 1930.5, null],
  [SITES.diet.lon, SITES.diet.lat, 125, 1920, null],
  [SITES.ryounkaku.lon, SITES.ryounkaku.lat, 14, 1890.3, 1923.75],
  [SITES.rokumeikan.lon, SITES.rokumeikan.lat, 32, 1881.5, 1941],
  [SITES.tokyoTower.lon, SITES.tokyoTower.lat, 62, 1957.4, null],
  [SITES.yoyogi.lon, SITES.yoyogi.lat, 125, 1963, null],
  [139.69858, 35.66645, 60, 1963, null],
  [SITES.budokan.lon, SITES.budokan.lat, 58, 1963.3, null],
  [SITES.tmg.lon, SITES.tmg.lat, 75, 1988, null],
  [139.69208, 35.687996, 60, 1988, null],
  [139.6929, 35.6897, 80, 1988, null],
  [SITES.fujiTv.lon, SITES.fujiTv.lat, 125, 1993.4, null],
  [139.7559, 35.6373, 140, 1987.5, null],
  [SITES.bigSight.lon, SITES.bigSight.lat, 75, 1994, null],
  [139.795036, 35.628774, 115, 1994, null],
  [SITES.skytree.lon, SITES.skytree.lat, 205, 2008.5, null],
  [SITES.stadium.lon, SITES.stadium.lat, 175, 1923, null],
];

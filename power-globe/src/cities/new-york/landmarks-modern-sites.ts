import type { SiteSpec } from '../../city/layers/modern-sites';
import { GRID } from './landmarks-modern-kit';

/**
 * Where New York's 20th- and 21st-century landmarks stand: positions from
 * OpenStreetMap's footprints and building parts (heading: the compass bearing
 * of each model's local -z axis; 29 is the Manhattan grid, uptown). Bridges
 * are placed between their towers' OSM `bridge:support=pylon` footprints.
 * Lost buildings (the Singer Building, Penn Station, the Twin Towers, the old
 * ballparks) stand where historic maps and their memorial markers put them.
 */

type LL = [number, number];

const g = (lon: number, lat: number, heading = GRID): SiteSpec => ({ lon, lat, heading });

export const SITES = {
  flatiron: g(-73.989579, 40.741032),
  timesTower: g(-73.986495, 40.756214),
  singer: g(-74.01028, 40.70972),
  metLife: g(-73.987359, 40.741267),
  woolworth: g(-74.008335, 40.712454),
  municipal: g(-74.003646, 40.712961),
  grandCentral: g(-73.977283, 40.752654),
  penn: g(-73.992872, 40.750261),
  msg: g(-73.993491, 40.750528),
  williamsburgh: g(-73.977718, 40.685512, -6.5),
  chrysler: g(-73.975339, 40.751596),
  wall40: g(-74.009802, 40.707028),
  esb: g(-73.985659, 40.748442),
  rock30: g(-73.979649, 40.759164),
  un: g(-73.968097, 40.748928),
  unGA: g(-73.9673, 40.75, GRID),
  seagram: g(-73.972001, 40.758384),
  panAm: g(-73.976658, 40.753506),
  guggenheim: g(-73.958886, 40.783002),
  wtcNorth: g(-74.013176, 40.712139),
  wtcSouth: g(-74.013081, 40.71103),
  oneWtc: g(-74.013189, 40.712999),
  oculus: g(-74.011414, 40.711549, 37.6),
  citigroup: g(-73.9699, 40.758316),
  park432: g(-73.971851, 40.761695),
  one57: g(-73.978953, 40.765538),
  cpt: g(-73.981026, 40.766413),
  w57: g(-73.977546, 40.764847),
  vanderbilt: g(-73.978542, 40.752971),
  hy30: g(-74.000573, 40.753938),
  hy10: g(-74.001571, 40.752702),
  vessel: g(-74.00211, 40.75375),
  // Ballparks: the site is home plate, -z points to centre field.
  ebbets: g(-73.95849, 40.66461, 315),
  yankeeOld: g(-73.9283, 40.8268, 60),
  yankeeNew: g(-73.926927, 40.829424, 55),
  shea: g(-73.848356, 40.755655, 68),
  citiField: g(-73.846071, 40.756599, 27),
  unisphere: g(-73.845076, 40.746396, 0),
  nysPavilion: g(-73.844984, 40.743906, 0),
  parachute: g(-73.984397, 40.572978, 0),
} satisfies Record<string, SiteSpec>;

/** Bridge towers and anchorages (OSM bridge:support footprints). */
export const BRIDGES = {
  williamsburg: { towers: [[-73.97482, 40.714394], [-73.969459, 40.712758]] as LL[], anchors: [[-73.977006, 40.715064], [-73.967269, 40.712102]] as LL[] },
  manhattan: { towers: [[-73.991554, 40.708833], [-73.989436, 40.705116]] as LL[] },
  queensboro: { piers: [[-73.96059, 40.759515], [-73.95913, 40.758877], [-73.955417, 40.757267], [-73.953452, 40.756408], [-73.950357, 40.755072], [-73.948926, 40.754441]] as LL[] },
  hellGate: { towers: [[-73.923383, 40.783592], [-73.920608, 40.781506]] as LL[] },
  gwb: { towers: [[-73.958774, 40.852866], [-73.946531, 40.850467]] as LL[] },
  verrazzano: { towers: [[-74.052506, 40.604056], [-74.038377, 40.608618]] as LL[] },
};

/** A bridge's site: midway between two points, its local +x running from a to b. Also the half distance in metres. */
export function between(a: LL, b: LL): { site: SiteSpec; half: number } {
  const lat = (a[1] + b[1]) / 2;
  const mx = 111320 * Math.cos((lat * Math.PI) / 180), my = 110574;
  const dx = (b[0] - a[0]) * mx, dy = (b[1] - a[1]) * my;
  const bearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  return { site: { lon: (a[0] + b[0]) / 2, lat, heading: bearing - 90 }, half: Math.hypot(dx, dy) / 2 };
}

type R = [number, number, number, number, number | null];
const S = SITES;
const at = (s: SiteSpec, r: number, from: number, to: number | null = null): R => [s.lon, s.lat, r, from, to];

/** Ground the modern landmarks hold: [lon, lat, radius m, from, to]. The city fabric keeps clear of it. */
export const RESERVED_MODERN: R[] = [
  at(S.flatiron, 30, 1901.2),
  at(S.timesTower, 22, 1903),
  at(S.singer, 34, 1906.3, 1968.6),
  at(S.metLife, 18, 1907),
  at(S.woolworth, 36, 1910.7),
  at(S.municipal, 60, 1909.6),
  at(S.grandCentral, 75, 1903.4),
  at(S.penn, 125, 1904.5, 1966.3),
  at(S.msg, 70, 1964.8),
  at(S.williamsburgh, 32, 1927.5),
  at(S.chrysler, 34, 1928.7),
  at(S.wall40, 36, 1929.3),
  at(S.esb, 66, 1930.1),
  at(S.rock30, 80, 1931.4),
  at(S.un, 48, 1948.9),
  at(S.unGA, 60, 1949.9),
  at(S.seagram, 40, 1956.5),
  at(S.panAm, 58, 1960.5),
  at(S.guggenheim, 30, 1956.5),
  at(S.wtcNorth, 44, 1966.5),
  at(S.wtcSouth, 44, 1966.5),
  at(S.oneWtc, 40, 2006.2),
  at(S.oculus, 58, 2013.8),
  at(S.citigroup, 56, 1974.5),
  at(S.park432, 24, 2011.5),
  at(S.one57, 32, 2009.9),
  at(S.cpt, 34, 2014.7),
  at(S.w57, 22, 2014.4),
  at(S.vanderbilt, 36, 2016.9),
  at(S.hy30, 60, 2015.9),
  at(S.hy10, 48, 2013.8),
  at(S.vessel, 26, 2017.3),
  at(S.ebbets, 120, 1912.1, 1960.6),
  at(S.yankeeOld, 135, 1922.3, 2010.4),
  at(S.yankeeNew, 135, 2006.5),
  at(S.shea, 125, 1962.2, 2009.2),
  at(S.citiField, 130, 2006.8),
  at(S.unisphere, 45, 1963.3),
  at(S.nysPavilion, 70, 1963.2),
  at(S.parachute, 22, 1938.3),
  // Bridge anchorages and towers on land.
  [-73.977006, 40.715064, 45, 1896.8, null],
  [-73.967269, 40.712102, 45, 1896.8, null],
  [-73.96059, 40.759515, 40, 1901.4, null],
  [-73.948926, 40.754441, 40, 1901.4, null],
  [-73.923383, 40.783592, 30, 1912.3, null],
  [-73.946531, 40.850467, 30, 1927.7, null],
];

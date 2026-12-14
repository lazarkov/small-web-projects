import { Color } from 'three';

import type { CityTransport, Fleet, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import { shipModel } from './transport-ships';
import { LANES, OAK, OAK_EXTRA, OLD_LANES, SFO, SFO_EXTRA } from './transport-data';

/**
 * San Francisco's railways, ships and planes (CityConfig.transport): the
 * rolling stock of rail.json's lines by line and year, the bay's ships by
 * age, the airports. The cable cars themselves, the ferries, the Gold Rush
 * anchorage and the Pan Am Clippers are drawn by transport-extra.ts.
 *
 * Rolling stock:
 * - Streetcars: the Market Street Railroad's steam dummies (1860) and horse
 *   cars (1867-1883); the Market Street Railway's cars (1906-1944, dark green
 *   and cream); Muni's own (from 28 Dec 1912: grey with maroon trim, blue and
 *   gold from 1939, green and cream with the PCC cars of 1948-1982); the Muni
 *   Metro's Boeing LRVs (1980, white and orange-red), the Breda cars (1996,
 *   silver and red), the Siemens S200s (2017); the F line's heritage PCCs.
 * - BART (11 Sep 1972): the aluminium A/B/C cars, the Fleet of the Future (2018).
 * - The Key System (1903-1958): orange interurbans, the articulated bridge
 *   units of 1937-39 orange and grey. The Northwestern Pacific's Marin
 *   electrics (1903-1941), steam before. The State Belt Railroad's freight.
 * - Caltrain and the Southern Pacific's Peninsula commute: steam to 1957, the
 *   SP's stainless gallery cars, Caltrain's (1985), the electric trains of
 *   21 Sep 2024. The main lines: steam to the mid-1950s, then the freight
 *   railroads' diesels and Amtrak (1971). SMART (2017). AirTrain (2003).
 * - The cable cars: drawn by transport-extra.ts (pitched on the hills),
 *   so their livery here runs no cars.
 */

const { TEAK, CREAM } = LIVERY_COLOURS;
const C = (hex: string | number) => new Color(hex);

const STEEL = C('#bfc4c8');
const BART_ALU = C('#c9cdd1');
const BART_BLUE = C('#2a6fb0');
const KEY_ORANGE = C('#d9822b');
const KEY_GREY = C('#9aa0a4');
const MSR_GREEN = C('#2f4a36');
const MUNI_GREY = C('#8e9088');
const MUNI_MAROON = C('#6a2420');
const MUNI_BLUE = C('#2a4a7a');
const MUNI_GOLD = C('#d0a648');
const MUNI_GREEN = C('#3c6a48');
const BOEING_WHITE = C('#ece9e0');
const BOEING_ORANGE = C('#c8502a');
const LRV_RED = C('#c8282a');
const HORSECAR = C('#c09a48');
const PULLMAN = C('#2f3a2c');
const FREIGHT = C('#5a3326');
const CALTRAIN_RED = C('#e31837');
const NWP_RED = C('#5a2a22');
const SMART_GREEN = C('#3a7a4a');

const train = (cars: number, len: number, w: number, h: number, style: number, body: Color, stripe: Color, windows: number, speed: number, steam = false): Livery => ({ cars, len, w, h, style, body, stripe, windows, steam, nose: null, speed });

/** No cars of the engine's own (the line's cars are drawn elsewhere). */
const NONE: Livery = { ...train(1, 1, 0.2, 0.3, 0, TEAK, TEAK, 0, 0), cars: 0 };

type Tag = 'cable' | 'muniMetro' | 'fline' | 'msrr' | 'msry' | 'muniCar' | 'bart' | 'key' | 'nwp' | 'belt' | 'caltrain' | 'amtrak' | 'smart' | null;
const tags = new WeakMap<LiveryLine, Tag>();

function tagOf(l: LiveryLine): Tag {
  if (tags.has(l)) return tags.get(l)!;
  const n = l.name;
  let t: Tag = null;
  if (l.class === 'cablecar' || /Cable Car|Cable Railway|Hill Railroad|Park & Ocean|Sutter Street Railway/i.test(n)) t = 'cable';
  else if (/^Muni Metro|Central Subway/i.test(n)) t = 'muniMetro';
  else if (/^F Market/i.test(n)) t = 'fline';
  else if (/^Market Street Railroad/i.test(n)) t = 'msrr';
  else if (/\(Muni\)|^Geary streetcar/i.test(n)) t = 'muniCar';
  else if (/streetcar/i.test(n)) t = 'msry';
  else if (/^BART|bart/i.test(n) || l.kind === 'bart') t = 'bart';
  else if (/Key System|Bay Bridge Railway/i.test(n)) t = 'key';
  else if (/Northwestern Pacific|North Pacific Coast/i.test(n)) t = 'nwp';
  else if (/State Belt/i.test(n)) t = 'belt';
  else if (/Caltrain|Peninsula/i.test(n)) t = 'caltrain';
  else if (/Amtrak/i.test(n)) t = 'amtrak';
  else if (/SMART/i.test(n)) t = 'smart';
  tags.set(l, t);
  return t;
}

/** Muni's streetcars by year (its own lines from 1912, the Market Street Railway's after the 1944 merger). */
function muniCar(y: number): Livery {
  if (y < 1939) return train(1, 1.4, 0.26, 0.34, 6, MUNI_GREY, MUNI_MAROON, 10, 0.55);
  if (y < 1948) return train(1, 1.4, 0.26, 0.34, 6, MUNI_BLUE, MUNI_GOLD, 10, 0.55);
  return train(1, 1.5, 0.26, 0.33, 6, CREAM, MUNI_GREEN, 10, 0.6);
}

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery | undefined {
  const tag = tagOf(l);
  const col = l.color;
  switch (tag) {
    case 'cable':
      return NONE;
    case 'muniMetro':
      // Streetcars on the surface until the Market Street subway (1980), then the light-rail vehicles in pairs.
      if (y < 1980.1) return muniCar(y);
      if (y < 2000) return train(lite ? 1 : 2, 2.27, 0.27, 0.36, 4, BOEING_WHITE, BOEING_ORANGE, 12, 0.9);
      if (y < 2019) return train(lite ? 1 : 2, 2.3, 0.27, 0.36, 6, STEEL, LRV_RED, 12, 0.95);
      return train(lite ? 1 : 2, 2.25, 0.27, 0.36, 6, C('#d4d8db'), LRV_RED, 12, 1.0);
    case 'fline':
      // The heritage streetcars: PCCs in the colours of the cities that ran them; drawn in Muni's own green and cream.
      return train(1, 1.5, 0.26, 0.33, 6, CREAM, MUNI_GREEN, 10, 0.5);
    case 'msrr':
      // Steam dummies on Market Street (1860), horse cars from 1867.
      if (y < 1867) return train(1, 0.9, 0.22, 0.3, 5, TEAK, TEAK, 6, 0.3);
      return train(1, 0.75, 0.21, 0.29, 0, HORSECAR, C('#6a2a1c'), 6, 0.22);
    case 'muniCar':
      return muniCar(y);
    case 'msry':
      // The Market Street Railway's cars (1906-1944), then Muni's.
      if (y < 1944.7) return train(1, 1.35, 0.25, 0.34, 6, MSR_GREEN, CREAM, 10, 0.55);
      return muniCar(y);
    case 'bart': {
      const cars = lite ? 4 : y < 1990 ? 6 : 9;
      if (y < 2018) return train(cars, 2.13, 0.32, 0.33, 1, BART_ALU, BART_BLUE, 8, 2.3);
      return train(cars, 2.13, 0.32, 0.34, 1, C('#e4e6e8'), C('#0099d8'), 8, 2.4);
    }
    case 'key':
      if (y < 1937) return train(lite ? 2 : 3, 1.75, 0.29, 0.38, 6, KEY_ORANGE, CREAM, 11, 1.1);
      return train(lite ? 2 : 3, 1.9, 0.29, 0.37, 6, KEY_ORANGE, KEY_GREY, 11, 1.2);
    case 'nwp':
      if (y < 1903) return train(4, 1.1, 0.24, 0.32, 5, TEAK, TEAK, 7, 0.8, true);
      return train(lite ? 2 : 3, 1.6, 0.27, 0.36, 0, NWP_RED, NWP_RED, 10, 1.1);
    case 'belt':
      // Freight along the Embarcadero, steam until the diesels of the late 1940s.
      return train(lite ? 3 : 5, 1.2, 0.29, 0.38, 0, FREIGHT, FREIGHT, 0, 0.35, y < 1947);
    case 'caltrain': {
      const cars = lite ? 4 : y < 1920 ? 5 : 6;
      if (y < 1957) return train(cars, y < 1900 ? 1.3 : 1.85, 0.29, 0.38, y < 1900 ? 5 : 0, y < 1900 ? TEAK : PULLMAN, y < 1900 ? TEAK : PULLMAN, 10, 1.2, true);
      if (y < 1985.5) return train(cars, 2.6, 0.31, 0.44, 1, STEEL, C('#8a3a2a'), 12, 1.6);
      if (y < 2024.72) return train(cars, 2.6, 0.31, 0.44, 1, STEEL, CALTRAIN_RED, 12, 1.7);
      return train(lite ? 4 : 7, 2.6, 0.31, 0.44, 6, C('#eeeeec'), CALTRAIN_RED, 12, 2.0);
    }
    case 'amtrak':
      if (y < 1955) return train(lite ? 4 : 7, 2.2, 0.3, 0.4, 0, PULLMAN, PULLMAN, 11, 1.4, true);
      if (y < 1971.3) return train(lite ? 4 : 7, 2.4, 0.31, 0.42, 1, STEEL, C('#b8482a'), 12, 1.7);
      return train(lite ? 4 : 7, 2.6, 0.31, 0.44, 1, STEEL, C('#2a4a9a'), 12, 1.8);
    case 'smart':
      return train(2, 2.6, 0.31, 0.42, 6, C('#dcdedf'), SMART_GREEN, 12, 1.6);
    default:
      break;
  }
  if (l.class === 'mainline') {
    // The Southern Pacific, Western Pacific and Santa Fe: steam to the mid-1950s, freight behind diesels after.
    if (y < 1900) return train(6, 1.2, 0.26, 0.34, 5, TEAK, TEAK, 8, 1.0, true);
    if (y < 1955) return train(lite ? 4 : 8, 1.3, 0.29, 0.38, 0, FREIGHT, FREIGHT, 0, 0.8, true);
    return train(lite ? 5 : 10, 1.3, 0.29, 0.39, 0, FREIGHT, col ?? FREIGHT, 0, 0.9);
  }
  return undefined;
}

const model = shipModel;

/** The bay's ships by age (fleet order seeds their places). Lanes: see transport-data.ts. */
const FLEET: Fleet[] = [
  // The Spanish supply ships to the presidio (the San Carlos, 1775) and the Mexican years' hide traders and whalers.
  { type: 'brig', model: model('brig'), on: 'old', pick: [0, 2], n: 1, from: 1775.6, to: 1822, speed: 0.4, off: 4, dwell: 120 },
  { type: 'brig', model: model('brig'), on: 'old', pick: [0, 3], n: 3, from: 1822, to: 1849, speed: 0.45, off: 6, dwell: 90 },
  // The Gold Rush and after: square-riggers and clippers in through the Gate (round the Horn), the grain ships to the 1890s.
  { type: 'squareRig', model: model('squareRig'), on: 'old', pick: [0, 2], n: 8, from: 1848.9, to: 1856, speed: 0.6, off: 10, dwell: 40 },
  { type: 'squareRig', model: model('squareRig'), on: 'old', pick: [0, 2], n: 4, from: 1856, to: 1880, speed: 0.6, off: 10, dwell: 50 },
  { type: 'squareRig', model: model('squareRig'), on: 'lanes', pick: [1, 2], n: 2, from: 1880, to: 1915, speed: 0.6, off: 10, dwell: 60 },
  // The Pacific Mail's side-wheelers to Panama (28 Feb 1849, the California) until the railroad.
  { type: 'pacificMail', model: model('pacificMail'), on: 'old', pick: [0, 2], n: 2, from: 1849.15, to: 1875, speed: 0.9, off: 12, dwell: 60 },
  // The scow schooners of the bay, the river steamers to Sacramento and Stockton.
  { type: 'scow', model: model('scow'), on: 'old', pick: [3, 4], n: 4, from: 1850, to: 1925, speed: 0.4, off: 8, dwell: 30 },
  { type: 'scow', model: model('scow'), on: 'old', pick: [0, 3], n: 2, from: 1850, to: 1910, speed: 0.4, off: 14, dwell: 30 },
  { type: 'riverboat', model: model('riverboat'), on: 'old', pick: [3, 4], n: 2, from: 1850, to: 1880, speed: 0.8, off: 6, dwell: 40 },
  { type: 'riverboat', model: model('riverboat'), on: 'lanes', pick: [6, 7], n: 2, from: 1880, to: 1941, speed: 0.8, off: 6, dwell: 40 },
  // Ocean steamers, then Matson's white liners to Hawaii and the Dollar Line's round the world.
  { type: 'steamer', on: 'old', pick: [0, 2], n: 2, from: 1866, to: 1890, speed: 0.9, off: 12 },
  { type: 'steamer', on: 'lanes', pick: [0, 2], n: 4, from: 1890, to: 1960, speed: 1.0, off: 12 },
  { type: 'liner', model: model('liner'), on: 'lanes', pick: [0, 1], n: 1, from: 1910, to: 1971, speed: 1.1, off: 16, dwell: 80 },
  { type: 'liner', model: model('liner'), on: 'lanes', pick: [1, 2], n: 1, from: 1927, to: 1960, speed: 1.1, off: 14, dwell: 80 },
  // Tugs; freighters; the container ships to Oakland (1962) and the Seventh Street terminal (1968).
  { type: 'tug', model: model('tug'), on: 'lanes', n: 4, from: 1870, to: 1e4, speed: 0.7, off: 5, dwell: 25 },
  { type: 'cargo', on: 'lanes', pick: [0, 5], n: 5, from: 1920, to: 1995, speed: 1.0, off: 14 },
  { type: 'cargo', on: 'lanes', pick: [1, 2], n: 1, from: 1995, to: 1e4, speed: 0.9, off: 10, dwell: 90 },
  { type: 'container', on: 'lanes', pick: [2, 3], n: 4, from: 1962, to: 1e4, speed: 1.2, off: 6, dwell: 50 },
  { type: 'container', on: 'lanes', pick: [3, 4], n: 1, from: 1975, to: 1e4, speed: 1.1, off: 6, dwell: 60 },
  // The navy: the Pacific Fleet's cruisers through the war years, Hunters Point (1941-1994) and Alameda.
  { type: 'navy', model: model('navy'), on: 'lanes', pick: [4, 5], n: 2, from: 1941.9, to: 1994, speed: 0.9, off: 10, dwell: 90 },
  { type: 'navy', model: model('navy'), on: 'lanes', pick: [3, 4], n: 1, from: 1941.9, to: 1997, speed: 0.9, off: 14, dwell: 90 },
  // Tankers to Richmond's refinery.
  { type: 'cargo', on: 'lanes', pick: [5, 6], n: 1, from: 1910, to: 1e4, speed: 0.9, off: 8, dwell: 80 },
  // Cruise ships at the northern piers.
  { type: 'cruise', model: model('cruise'), on: 'lanes', pick: [0, 1], n: 1, from: 1985, to: 1e4, speed: 1.0, off: 12, dwell: 100 },
  // Sails on the bay.
  { type: 'yacht', model: model('yacht'), on: 'lanes', pick: [0, 2], n: 4, from: 1927, to: 1950, speed: 0.5, off: 24, dwell: 15 },
  { type: 'yacht', model: model('yacht'), on: 'lanes', pick: [0, 6], n: 10, from: 1950, to: 1e4, speed: 0.5, off: 26, dwell: 15 },
];

/** No flights: the grounding after 11 September 2001; the near-empty skies of spring 2020. */
const GROUNDED: [number, number, number][] = [[2001.69, 2001.703, 0], [2020.2, 2020.6, 1]];
function traffic(steps: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  const at = (y: number) => {
    let n = 1;
    for (const [f, k] of steps) if (y >= f) n = k;
    return n;
  };
  const all = [...steps.map(([f]) => f), ...GROUNDED.flatMap(([a, b]) => [a, b])].sort((a, b) => a - b);
  for (const f of all) {
    const g = GROUNDED.find(([a, b]) => f >= a && f < b);
    out.push([f, g ? Math.min(g[2], at(f)) : at(f)]);
  }
  return out;
}

export const transportConfig: CityTransport = {
  kinds: {
    cablecar: 'cablecar',
    tram: 'tram',
    streetcar: 'tram',
    // BART at grade and on its aerials (the tunnels are left out): drawn as a railway, painted as BART.
    bart: 'commuter',
    interurban: 'commuter',
    commuter: 'commuter',
    mainline: 'mainline',
    monorail: 'monorail',
  },
  livery,
  // Brick arches for nothing: the Bay Area's viaducts are steel and concrete.
  brickUntil: 1860,
  airports: [
    { name: 'San Francisco', opened: 1927.45, runways: SFO, extra: SFO_EXTRA, traffic: traffic([[1927.45, 1], [1946, 2], [1958, 3], [1966, 5], [1980, 6], [2000, 8]]), side: 1 },
    { name: 'Oakland', opened: 1927.7, runways: OAK, extra: OAK_EXTRA, traffic: traffic([[1927.7, 1], [1962, 2], [1985, 3], [2000, 4]]), side: -1 },
  ],
  lanes: LANES,
  oldLanes: OLD_LANES,
  fleet: FLEET,
};

/** The same, under the name the other cities use. */
export const SAN_FRANCISCO_TRANSPORT = transportConfig;

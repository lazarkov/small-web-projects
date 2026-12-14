import { Color } from 'three';

import type { CityTransport, Fleet, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import { shipModel } from './transport-ships';
import { BRITISH_1776, ELS, ENGLISH_1664, ERIE_1825, EWR, EWR_EXTRA, HISTORIC_RAIL, JFK, JFK_EXTRA, LANES, LGA, LIBERTY_1886, OLD_LANES } from './transport-data';

/**
 * New York's railways, ships and planes (CityConfig.transport): rail.json's
 * lines and the els and streetcars gone from today's map
 * (transport-data.ts), with the rolling stock by line and year - the els'
 * steam dummies (1871-1903) and wooden cars, then electric trains until
 * they came down; the subway where it runs in the open: the IRT's narrow
 * cars and the BMT / IND's wide ones, dark red and green, the painted
 * R-types, the stainless trains from 1964, the IRT's "Redbirds" (1984-2003)
 * and today's stainless cars in the line colours; the railroads - steam,
 * then the Pennsylvania's Tuscan red, the New York Central's Pullman green,
 * the stainless commuter trains of the LIRR, Metro-North and NJ Transit;
 * PATH, the Staten Island Railway, the light rail, AirTrain; the
 * streetcars: horsecars from 1832, the cable cars of Broadway and
 * Lexington Avenue (1893-1901), the electric cars, Brooklyn's PCCs. The
 * harbour's ships by age (Dutch fluyts, the Royal Navy, merchantmen and
 * Hudson sloops, the packets and clippers of South Street, the Hudson's
 * side-wheel steamboats, the four- and three-funnelled liners, tugs, cargo
 * and container ships, cruise ships); the English frigates of 1664, the
 * British fleet of 1776-83, the Erie Canal flotilla of 1825, the boats at
 * Liberty's unveiling in 1886; Newark (1928), LaGuardia (1939) and
 * Idlewild / JFK (1948), with no flights on 11-13 September 2001 and while
 * Sandy closed the airports. Ferries, street traffic, the bridge trains and
 * the Roosevelt Island Tramway: transport-extra.ts.
 */

const { TEAK, CREAM, RED } = LIVERY_COLOURS;
const C = (hex: string | number) => new Color(hex);

const STEEL = C('#b9bec4');
const IRT_RED = C('#6a2420');
const BMT_GREEN = C('#2f4a36');
const R_TYPE = C('#4f5f58');
const REDBIRD = C('#b3281e');
const TUSCAN = C('#6e2a22');
const PULLMAN = C('#2c3b2c');
const EL_GREEN = C('#3a4a34');
const BRT_MAROON = C('#5a2a22');
const HORSECAR = C('#c09a48');
const TROLLEY = C('#7a2a22');
const PCC_GREEN = C('#3c6a48');
const LIRR_BLUE = C('#24407a');
const MNR_RED = C('#b3282e');
const NJT_ORANGE = C('#e8742a');
const PATH_BLUE = C('#1e5aa8');

type Tag = 'irt' | 'bmt' | 'ind' | 'lirr' | 'mnr' | 'nj' | 'amtrak' | 'path' | 'sir' | 'airtrain' | 'brooklynEl' | 'cable' | 'brooklynCar' | 'freight' | null;
const tags = new WeakMap<LiveryLine, Tag>();

/** Which railway a line belongs to, from its name in rail.json (OSM route names) or transport-data. */
function tagOf(l: LiveryLine): Tag {
  if (tags.has(l)) return tags.get(l)!;
  const n = l.name;
  let t: Tag = null;
  if (/AirTrain/i.test(n)) t = 'airtrain';
  else if (/^IRT|\bIRT\b|Flushing|Lenox|Pelham|White Plains|Jerome|Dyre|Nostrand|New Lots|Broadway.Seventh/i.test(n)) t = 'irt';
  else if (/^BMT|Jamaica Line|Canarsie|Brighton|Culver|Sea Beach|West End|Astoria|Franklin|Chrystie|60th Street Tunnel/i.test(n)) t = 'bmt';
  else if (/^IND|Rockaway Line|Concourse|Queens Boulevard|Crosstown|Eighth Avenue Line|Fulton Street Line/i.test(n)) t = 'ind';
  else if (/Myrtle Avenue El|Fulton Street El|Lexington Avenue El|Fifth Avenue El|Brooklyn Bridge/i.test(n)) t = 'brooklynEl';
  else if (/^PATH|Hudson (and|&) Manhattan|H&M/i.test(n)) t = 'path';
  else if (/Staten Island Rail/i.test(n)) t = 'sir';
  else if (/^Northeast Corridor Line$|NJ ?Transit|Morris|Essex|Montclair|Boonton|Bergen|Pascack|Meadowlands|Raritan|North Jersey|Lackawanna|DL&W|Erie|Central Railroad of New Jersey|Lehigh/i.test(n)) t = 'nj';
  else if (/Long Island|LIRR|Atlantic Branch|Port Washington|Far Rockaway|Montauk|Hempstead|Babylon/i.test(n)) t = 'lirr';
  else if (/Metro.North|Harlem Line|Hudson Line|New Haven|New York Central|Park Avenue|Grand Central/i.test(n)) t = 'mnr';
  else if (/Amtrak|Northeast Corridor|Hell Gate|Empire Connection/i.test(n)) t = 'amtrak';
  else if (/High Line|West Side Line|freight|Industrial|Secondary|Running Track|Branch No/i.test(n) || l.kind === 'freight') t = 'freight';
  else if (/^(Broadway|Lexington Avenue|Third Avenue) line$/i.test(n)) t = 'cable';
  else if (/Flatbush|Brooklyn|Church Avenue/i.test(n) && l.class === 'tram') t = 'brooklynCar';
  tags.set(l, t);
  return t;
}

/** A train of `cars`; the rest from the base. */
const train = (cars: number, len: number, w: number, h: number, style: number, body: Color, stripe: Color, windows: number, speed: number, steam = false): Livery => ({ cars, len, w, h, style, body, stripe, windows, steam, nose: null, speed });

/** The subway's cars where they run in the open (on viaducts, embankments, in cuts), PATH, AirTrain JFK. */
function subway(tag: Tag, col: Color | null, y: number, lite: boolean): Livery {
  if (tag === 'path') {
    if (y < 1965) return train(lite ? 3 : 5, 1.48, 0.27, 0.36, 0, C('#3a2420'), C('#3a2420'), 9, 1.1);
    return train(lite ? 4 : 7, 1.56, 0.28, 0.36, 1, STEEL, col ?? PATH_BLUE, 9, 1.3);
  }
  if (tag === 'airtrain') return train(lite ? 2 : 3, 1.75, 0.3, 0.36, 1, STEEL, col ?? C('#2a5aa8'), 8, 1.6);
  const irt = tag === 'irt';
  const len = irt ? 1.55 : y < 1975 ? 1.83 : 2.0;
  const w = irt ? 0.27 : 0.305;
  const cars = lite ? 4 : y < 1920 ? 5 : irt ? 10 : 8;
  // Steam on the Brooklyn els and the excursion railroads to Coney Island before electrification (1890s-1900).
  if (y < 1900 && tag !== 'irt') return train(lite ? 3 : 4, 1.3, 0.26, 0.33, 5, TEAK, TEAK, 8, 0.75, true);
  if (y < 1949) return train(cars, len, w, 0.36, 0, irt ? IRT_RED : BMT_GREEN, irt ? IRT_RED : BMT_GREEN, irt ? 9 : 10, 1.1);
  if (y < 1964) return train(cars, len, w, 0.36, 0, R_TYPE, R_TYPE, 10, 1.2);
  if (irt && y >= 1984 && y < 2003) return train(cars, len, w, 0.36, 4, REDBIRD, C('#1a1a1a'), 10, 1.25);
  if (y < 2000) return train(cars, len, w, 0.36, 1, STEEL, STEEL, 10, 1.25);
  return train(cars, len, w, 0.36, 1, STEEL, col ?? C('#3a6ab0'), 10, 1.3);
}

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery | undefined {
  const tag = tagOf(l);
  const col = l.color;
  // The Brooklyn Bridge's trains run on its deck (transport-extra.ts), not on the engine's low viaduct.
  if (/Brooklyn Bridge/i.test(l.name)) return { ...train(1, 1, 0.2, 0.3, 0, TEAK, TEAK, 0, 0), cars: 0 };
  if (l.class === 'subway' || tag === 'irt' || tag === 'bmt' || tag === 'ind' || tag === 'path' || tag === 'airtrain') return subway(tag, col, y, lite);
  switch (l.class) {
    case 'elevated': {
      // The els: Harvey's cable car (1868-71), steam dummies with wooden cars, electric from 1902-03.
      const bk = tag === 'brooklynEl';
      if (y < 1871) return train(1, 1.2, 0.26, 0.32, 5, TEAK, TEAK, 7, 0.35);
      const electric = bk ? 1899.5 : 1902.8;
      if (y < electric) return train(lite ? 3 : 4, 1.3, 0.26, 0.33, 5, TEAK, TEAK, 8, 0.7, true);
      const cars = lite ? 3 : y < 1920 ? 5 : 6;
      if (bk) return train(cars, 1.45, 0.26, 0.34, y < 1958 ? 5 : 0, BRT_MAROON, BRT_MAROON, 9, 0.9);
      return train(cars, 1.45, 0.26, 0.34, 0, EL_GREEN, EL_GREEN, 9, 0.95);
    }
    case 'tram': {
      // Newark's City Subway (1935; PCC cars 1954-2001), the light rail of today (Newark 2001, Hudson-Bergen 2000).
      if (/Newark/i.test(l.name) && y < 2001) return train(1, 1.4, 0.26, 0.33, 6, C('#e6dcc0'), C('#8a2a22'), 10, 0.8);
      if (/light rail|Hudson.Bergen|Newark/i.test(l.name)) return train(lite ? 1 : 2, 2.7, 0.27, 0.36, 6, C('#f2f2f0'), col ?? C('#1d5aa8'), 12, 1.0);
      // Horsecars (1832 on), the cable cars of Broadway, Lexington and Third Avenues (1893-1901), the electric cars, Brooklyn's PCCs.
      if (tag === 'cable' && y >= 1893 && y < 1901) return train(1, 1.0, 0.24, 0.31, 0, C('#b8862e'), CREAM, 8, 0.45);
      if (y < (tag === 'brooklynCar' ? 1893 : 1898)) return train(1, 0.75, 0.21, 0.29, 0, HORSECAR, C('#6a2a1c'), 6, 0.22);
      if (tag === 'brooklynCar' && y >= 1936) return train(1, 1.4, 0.26, 0.33, 6, PCC_GREEN, CREAM, 10, 0.6);
      return train(1, 1.25, 0.24, 0.33, 6, TROLLEY, CREAM, 9, 0.5);
    }
    case 'cablecar':
      return undefined;
    default:
      break;
  }
  // Railroads: commuter and main lines, freight.
  const cars = lite ? 4 : y < 1910 ? 5 : y < 1950 ? 7 : 9;
  if (tag === 'freight') {
    // The West Side Line's freight trains: a locomotive and boxcars (steam until the 1950s; the engine's loco).
    return train(lite ? 4 : 7, 1.25, 0.29, 0.38, 0, C('#5a3326'), C('#5a3326'), 0, 0.5, y < 1955);
  }
  // Steam until electrification: the LIRR 1905-10, the New York Central near Grand Central 1906-13, the Pennsylvania 1910;
  // the New Jersey lines and the freight branches until the diesels of the 1950s (drawn as steam until then).
  const electrified = tag === 'lirr' ? 1908 : tag === 'mnr' ? 1910 : tag === 'amtrak' ? 1917 : tag === 'sir' ? 1925 : tag === 'nj' ? 1931 : 1950;
  if (y < electrified) {
    const early = y < 1880;
    return train(early ? 4 : 6, early ? 0.9 : 1.5, early ? 0.24 : 0.28, early ? 0.31 : 0.36, 5, TEAK, TEAK, early ? 5 : 9, early ? 0.9 : 1.2, true);
  }
  switch (tag) {
    case 'lirr':
      if (y < 1968) return train(cars, 1.95, 0.3, 0.4, 0, TUSCAN, TUSCAN, 11, 1.5);
      return train(cars, 2.6, 0.31, 0.42, 1, STEEL, LIRR_BLUE, 12, 1.8);
    case 'mnr':
      if (y < 1971) return train(cars, 2.0, 0.3, 0.4, 0, PULLMAN, PULLMAN, 11, 1.5);
      return train(cars, 2.6, 0.31, 0.42, 1, STEEL, y < 1983 ? C('#2a4a9a') : MNR_RED, 12, 1.8);
    case 'amtrak':
      if (y < 1976) return train(cars, 2.4, 0.31, 0.42, 0, TUSCAN, TUSCAN, 12, 1.9);
      return train(lite ? 5 : 8, 2.6, 0.31, 0.42, 1, STEEL, C('#2a4a9a'), 12, 2.4);
    case 'sir':
      if (y < 1973) return train(lite ? 2 : 4, 2.0, 0.3, 0.4, 0, C('#3a4a5a'), C('#3a4a5a'), 11, 1.4);
      return train(lite ? 2 : 4, 2.0, 0.31, 0.38, 1, STEEL, C('#2a4a9a'), 11, 1.5);
    case 'nj':
      if (y < 1983) return train(cars, 2.2, 0.3, 0.4, 0, tag === 'nj' && /Lackawanna|Morris|Essex|Montclair|Boonton/i.test(l.name) ? PULLMAN : TUSCAN, TUSCAN, 11, 1.5);
      return train(cars, 2.6, 0.31, 0.42, 1, STEEL, NJT_ORANGE, 12, 1.8);
    default:
      if (l.class === 'mainline') {
        if (y < 1976) return train(cars, 2.2, 0.3, 0.4, 0, TUSCAN, TUSCAN, 11, 1.6);
        return train(cars, 2.4, 0.31, 0.42, 1, STEEL, col ?? C('#2a4a9a'), 12, 2.0);
      }
      if (y < 1970) return train(cars, 2.0, 0.3, 0.4, 0, col ?? RED, col ?? RED, 11, 1.5);
      return train(cars, 2.4, 0.31, 0.42, 1, STEEL, col ?? C('#2a4a9a'), 12, 1.7);
  }
}

const model = shipModel;

/** The harbour's ships by age (fleet order seeds their places). */
const FLEET: Fleet[] = [
  // New Netherland (1614-1674): Dutch fluyts at anchor off the fort and out through the Narrows.
  { type: 'fluyt', model: model('fluyt'), on: 'old', pick: [0, 2], n: 3, from: 1614, to: 1700, speed: 0.5, off: 5, dwell: 60 },
  // Hudson River sloops (to the steamboats' age), merchantmen, then the packets and clippers of South Street.
  { type: 'sloop', model: model('sloop'), on: 'old', pick: [2, 3], n: 4, from: 1630, to: 1880, speed: 0.4, off: 6, dwell: 40 },
  { type: 'sloop', model: model('sloop'), on: 'old', pick: [0, 2], n: 2, from: 1660, to: 1860, speed: 0.4, off: 9, dwell: 40 },
  { type: 'merchantman', model: model('merchantman'), on: 'old', pick: [0, 2], n: 4, from: 1680, to: 1830, speed: 0.55, off: 7, dwell: 50 },
  { type: 'manowar', model: model('manowar'), on: 'old', pick: [3, 4], n: 1, from: 1700, to: 1776, speed: 0.5, off: 6, dwell: 80 },
  { type: 'clipper', model: model('clipper'), on: 'old', pick: [0, 2], n: 5, from: 1818, to: 1885, speed: 0.75, off: 9, dwell: 50 },
  // The Hudson River steamboats (Fulton's Clermont, 1807) and the Sound steamers up the East River.
  { type: 'steamboat', model: model('steamboat'), on: 'old', pick: [2, 3], n: 3, from: 1807.6, to: 1870, speed: 0.9, off: 10, dwell: 30 },
  { type: 'steamboat', model: model('steamboat'), on: 'lanes', pick: [4, 5], n: 3, from: 1870, to: 1950, speed: 1.0, off: 10, dwell: 30 },
  { type: 'steamboat', model: model('steamboat'), on: 'lanes', pick: [1, 2], n: 2, from: 1835, to: 1940, speed: 1.0, off: 8, dwell: 30 },
  // Ocean steamships, then the liners at the Hudson piers, then the cruise ships.
  { type: 'steamer', on: 'old', pick: [0, 2], n: 2, from: 1848, to: 1900, speed: 0.9, off: 12 },
  { type: 'steamer', on: 'lanes', pick: [0, 4], n: 4, from: 1880, to: 1960, speed: 1.0, off: 12 },
  { type: 'liner4', model: model('liner4'), on: 'lanes', pick: [0, 1], n: 2, from: 1900, to: 1936, speed: 1.1, off: 16, dwell: 60 },
  { type: 'liner3', model: model('liner3'), on: 'lanes', pick: [0, 1], n: 2, from: 1935, to: 1975, speed: 1.2, off: 18, dwell: 60 },
  { type: 'cruise', model: model('cruise'), on: 'lanes', pick: [0, 1], n: 1, from: 1985, to: 1e4, speed: 1.1, off: 18, dwell: 80 },
  { type: 'cruise', model: model('cruise'), on: 'lanes', pick: [3, 4], n: 1, from: 2006, to: 1e4, speed: 1.1, off: 14, dwell: 80 },
  // Tugs everywhere, steam then diesel.
  { type: 'tug', model: model('tug'), on: 'lanes', n: 6, from: 1865, to: 1960, speed: 0.7, off: 5, dwell: 20 },
  { type: 'tugD', model: model('tugD'), on: 'lanes', n: 6, from: 1950, to: 1e4, speed: 0.7, off: 5, dwell: 20 },
  // Freighters, then the container ships of Port Newark and Elizabeth (1962) and Red Hook.
  { type: 'cargo', on: 'lanes', pick: [0, 4], n: 5, from: 1920, to: 1990, speed: 1.0, off: 14 },
  { type: 'cargo', on: 'lanes', pick: [5, 6], n: 2, from: 1946, to: 1e4, speed: 0.8, off: 10, dwell: 90 },
  { type: 'container', on: 'lanes', pick: [2, 3], n: 4, from: 1962, to: 1e4, speed: 1.2, off: 6, dwell: 50 },
  { type: 'container', on: 'lanes', pick: [3, 4], n: 1, from: 1981, to: 1e4, speed: 1.1, off: 6, dwell: 60 },
  // The Erie Canal boat sails only with the 1825 flotilla (a squadron): its model, on no route of its own.
  { type: 'canalboat', model: model('canalboat'), on: 'none', n: 0, from: 1825, to: 1826, speed: 0.5, off: 0 },
];

/** No flights: the grounding after 11 September 2001, the 1977 blackout's night, Sandy (October 2012). */
const GROUNDED: [number, number][] = [[1977.533, 1977.538], [2001.69, 2001.703], [2012.822, 2012.836]];
function traffic(steps: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  const at = (y: number) => {
    let n = 1;
    for (const [f, k] of steps) if (y >= f) n = k;
    return n;
  };
  const all = [...steps.map(([f]) => f), ...GROUNDED.flat()].sort((a, b) => a - b);
  for (const f of all) {
    const grounded = GROUNDED.some(([a, b]) => f >= a && f < b);
    out.push([f, grounded ? 0 : at(f)]);
  }
  return out;
}

export const transportConfig: CityTransport = {
  // Until rail.json exists: the els, the High Line and the streetcars alone. With it (it carries the els itself):
  // the streetcars and the High Line's freight trains, gone from today's map.
  rail: [...ELS, ...HISTORIC_RAIL],
  historicRail: HISTORIC_RAIL,
  kinds: {
    el: 'elevated',
    elevated: 'elevated',
    streetcar: 'tram',
    trolley: 'tram',
    light_rail: 'tram',
    'light-rail': 'tram',
    lightrail: 'tram',
    freight: 'mainline',
    subway: 'subway',
    // Subway tracks at grade (rail.json): drawn on ballast like a railway, painted as the subway (livery).
    'subway-surface': 'commuter',
    path: 'subway',
    airtrain: 'subway',
    lirr: 'commuter',
    'metro-north': 'commuter',
    njt: 'commuter',
    commuter: 'commuter',
    railroad: 'mainline',
    amtrak: 'mainline',
    jr: 'mainline',
    private: 'commuter',
  },
  livery,
  // The Park Avenue viaduct (1897) and the Harlem's stone embankments; steel after.
  brickUntil: 1900,
  airports: [
    { name: 'Newark', opened: 1928.8, runways: EWR, extra: EWR_EXTRA, traffic: traffic([[1929, 1], [1950, 2], [1962, 3], [1975, 4], [2000, 6]]), side: 1 },
    { name: 'LaGuardia', opened: 1939.9, runways: LGA, traffic: traffic([[1940, 1], [1950, 2], [1962, 3], [1980, 4], [2000, 5]]), side: -1 },
    { name: 'Idlewild / JFK', opened: 1948.5, runways: JFK, extra: JFK_EXTRA, traffic: traffic([[1948.5, 2], [1958, 3], [1966, 5], [1980, 6], [2000, 8]]), side: 1 },
  ],
  lanes: LANES,
  oldLanes: OLD_LANES,
  fleet: FLEET,
  squadrons: [
    // Colonel Nicolls's four frigates anchor off the Brooklyn shore and Governors Island; New Amsterdam surrenders (August-September 1664).
    { moment: 'english-1664', route: ENGLISH_1664, ships: [{ type: 'manowar', gap: 0 }, { type: 'manowar', gap: 9 }, { type: 'manowar', gap: 9 }, { type: 'merchantman', gap: 8 }], from: 1664.62, to: 1664.78 },
    // The British fleet off Staten Island (July 1776), then in the harbour through the occupation until Evacuation Day (25 November 1783).
    {
      moment: 'british-fleet-1776',
      route: BRITISH_1776,
      ships: [
        { type: 'manowar', gap: 0 }, { type: 'manowar', gap: 9 }, { type: 'merchantman', gap: 8 }, { type: 'manowar', gap: 9 },
        { type: 'merchantman', gap: 7 }, { type: 'merchantman', gap: 7 }, { type: 'manowar', gap: 9 }, { type: 'merchantman', gap: 7 },
        { type: 'merchantman', gap: 7 }, { type: 'manowar', gap: 9 },
      ],
      from: 1776.5,
      to: 1783.9,
    },
    // The Erie Canal's flotilla down the Hudson behind the Seneca Chief, for the Wedding of the Waters (4 November 1825).
    {
      moment: 'erie-1825',
      route: ERIE_1825,
      ships: [{ type: 'steamboat', gap: 0 }, { type: 'canalboat', gap: 7 }, { type: 'steamboat', gap: 9 }, { type: 'steamboat', gap: 9 }, { type: 'steamboat', gap: 9 }, { type: 'sloop', gap: 6 }, { type: 'steamboat', gap: 8 }],
      from: 1825.83,
      to: 1825.87,
    },
    // A harbour full of boats for the Statue of Liberty's dedication (28 October 1886).
    {
      moment: 'liberty-flotilla-1886',
      route: LIBERTY_1886,
      ships: [
        { type: 'steamboat', gap: 0 }, { type: 'steamer', gap: 8 }, { type: 'tug', gap: 6 }, { type: 'steamboat', gap: 8 }, { type: 'sloop', gap: 4 },
        { type: 'steamer', gap: 7 }, { type: 'tug', gap: 5 }, { type: 'clipper', gap: 7 }, { type: 'steamboat', gap: 8 }, { type: 'tug', gap: 5 },
      ],
      from: 1886.79,
      to: 1886.86,
    },
  ],
};

/** The same, under the name the other cities use. */
export const NEW_YORK_TRANSPORT = transportConfig;

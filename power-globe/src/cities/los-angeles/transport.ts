import { Color } from 'three';

import { t } from '../../i18n';
import type { CityTransport, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import { shipModel } from './transport-ships';
import { AIRPORTS, GRAND_CANAL, LANES, OLD_LANES, MAIN_STREET_STATION, METRO_CENTER } from './transport-data';

/**
 * Los Angeles's railways, ships and planes (CityConfig.transport): the
 * rolling stock of rail.json's lines by line and year, the harbour's ships
 * by age, the airports. Street traffic, the Terminal Island ferry and the
 * Battle Fleet at anchor are drawn by transport-extra.ts.
 *
 * Rolling stock (rail.json's kinds: mainline, commuter = Metrolink,
 * lightrail = Metro's light rail, subway, interurban = the Pacific Electric,
 * tram = the Los Angeles Railway, cablecar = Angels Flight, monorail = the
 * LAX people mover):
 * - The Pacific Electric "Red Cars" (1901/02 - 9 April 1961): the wooden
 *   interurbans of Huntington's lines, the steel 1100s and the "Hollywood"
 *   cars of the 1920s, the long "Blimps" of the 1940s-50s - dark red, one to
 *   three cars, the fastest things on the streets.
 * - The Los Angeles Railway "Yellow Cars" (horse cars 1874, electric from
 *   the late 1880s - 31 March 1963): small horse cars, the yellow "California
 *   cars" with their open ends, the PCC streamliners of 1937. Mount Lowe's
 *   mountain trolleys (1893-1938). The Waterfront Red Car's replicas (2003).
 * - The steam railroads: the Los Angeles & San Pedro (1869) and the Southern
 *   Pacific (1876) in varnished wood and Pullman green, the Santa Fe (1885/88)
 *   and the Salt Lake route (1905); steam until the early 1950s. The
 *   streamliners: the Santa Fe's stainless Super Chief (1937-38), the Union
 *   Pacific's yellow City of Los Angeles (1936), the Southern Pacific's red and
 *   orange Daylight (1937-1971, steam-hauled until the mid-1950s); then the
 *   freight railroads' diesels with their box cars, Amtrak (1 May 1971,
 *   stainless, the tall Superliners from 1979), Metrolink's double-deckers
 *   (26 Oct 1992), the Alameda Corridor's double-stack container trains (2002).
 * - Metro Rail (14 July 1990): the light-rail cars, white and grey with the
 *   line's colour; the subway's stainless cars where it runs in the open.
 * - Angels Flight's two funicular cars (the engine's cable car, in the
 *   railway's orange) - Sinai and Olivet, 1901-1969 and from 1996.
 */

const { TEAK, CREAM } = LIVERY_COLOURS;
const C = (hex: string | number) => new Color(hex);

const PE_RED = C('#8e2a1e');
const PE_DARK = C('#3a1a14');
const LARY_YELLOW = C('#d8a62a');
const LARY_CREAM = C('#e8dcb4');
const PCC_GREEN = C('#4f6e46');
const PULLMAN = C('#2f3a2c');
const BOXCAR = C('#6a3424');
const FREIGHT_MIX = C('#5a4636');
const DAYLIGHT_ORANGE = C('#e0742c');
const DAYLIGHT_RED = C('#b2271c');
const SP_GREY = C('#8e9294');
const UP_YELLOW = C('#e2bc3a');
const UP_GREY = C('#8a8c86');
const SANTA_FE_RED = C('#b22a20');
const STEEL = C('#bfc4c8');
const AMTRAK_RED = C('#c8202a');
const METROLINK_WHITE = C('#e9eae6');
const METROLINK_BLUE = C('#1b5aa8');
const METRO_WHITE = C('#e2e3e0');
const STACKS = C('#7a3a2a');

const train = (cars: number, len: number, w: number, h: number, style: number, body: Color, stripe: Color, windows: number, speed: number, steam = false): Livery => ({ cars, len, w, h, style, body, stripe, windows, steam, nose: null, speed });

/** The Southern Pacific's lines the Coast Daylight and the San Joaquin Daylight ran on. */
const DAYLIGHT = /Coast Line|San Fernando|River line/;

type Road = 'sp' | 'santafe' | 'up' | 'early' | 'corridor' | 'freight' | 'amtrak' | 'metrolink';
type Tag = 'pe' | 'lary' | 'lowe' | 'waterfront' | Road | 'metro' | 'subway' | null;
const tags = new WeakMap<LiveryLine, Tag>();

function tagOf(l: LiveryLine): Tag {
  if (tags.has(l)) return tags.get(l)!;
  const n = l.name;
  let tg: Tag = null;
  if (/^Waterfront Red Car/i.test(n)) tg = 'waterfront';
  else if (/Pacific Electric|Old railway right of way/i.test(n) || l.kind === 'interurban') tg = 'pe';
  else if (/Los Angeles Railway/i.test(n)) tg = 'lary';
  else if (/Mount Lowe/i.test(n)) tg = 'lowe';
  else if (/^Metro [A-Z] Line/i.test(n)) tg = l.class === 'subway' ? 'subway' : 'metro';
  else if (/^Metrolink/i.test(n)) tg = 'metrolink';
  else if (/^Amtrak/i.test(n)) tg = 'amtrak';
  else if (/Alameda Corridor/i.test(n)) tg = 'corridor';
  else if (/Santa Fe/i.test(n)) tg = 'santafe';
  else if (/Union Pacific|Salt Lake/i.test(n)) tg = 'up';
  else if (/Los Angeles & (San Pedro|Independence)/i.test(n)) tg = 'early';
  else if (/Southern Pacific/i.test(n)) tg = 'sp';
  else if (l.class === 'mainline') tg = 'freight';
  tags.set(l, tg);
  return tg;
}

/** A steam train of the 19th century: a 4-4-0 and its short wooden cars. */
const steamEarly = (lite: boolean) => train(lite ? 3 : 4, 0.9, 0.24, 0.31, 5, TEAK, TEAK, 5, 0.8, true);
/** Steam with heavyweight Pullman-green cars, 1900s-1940s. */
const steamHeavy = (lite: boolean, y: number) => train(lite ? 4 : y < 1920 ? 6 : 8, 2.1, 0.3, 0.4, 0, PULLMAN, PULLMAN, 12, 1.2, true);
/** A freight train: box cars behind steam or (from the 1950s) diesels. */
const freight = (lite: boolean, y: number) =>
  y < 1952 ? train(lite ? 6 : 10, 1.3, 0.3, 0.4, 0, BOXCAR, BOXCAR, 0, 0.8, true) : train(lite ? 6 : 11, 1.5, 0.31, 0.42, 0, y < 1985 ? BOXCAR : FREIGHT_MIX, BOXCAR, 0, 0.9);

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery | undefined {
  const tag = tagOf(l);
  switch (tag) {
    case 'pe':
      // Freight only on what is left after the last Red Car (9 April 1961; the Santa Ana Branch's passengers ended in 1950).
      if (y >= 1961.3 || (l.class === 'mainline' && y >= 1950.5)) return freight(lite, y);
      // Wooden interurbans to the 1910s, the steel cars of the Great Merger (1911) on, the long "Blimps" of the 1940s.
      if (y < 1912) return train(lite ? 1 : 2, 1.45, 0.27, 0.36, 0, PE_DARK, CREAM, 9, 1.2);
      if (y < 1940) return train(lite ? 1 : 2, 1.65, 0.28, 0.37, 0, PE_RED, PE_RED, 10, 1.35);
      return train(lite ? 1 : y < 1950 ? 3 : 2, 2.1, 0.29, 0.38, 0, PE_RED, PE_RED, 12, 1.4);
    case 'lary':
      // Horse cars until the late 1880s; the yellow cars with their open ends; the PCCs from 1937.
      if (y < 1888) return train(1, 0.7, 0.2, 0.28, 5, C('#a8763a'), TEAK, 6, 0.3);
      if (y < 1937) return train(1, 1.25, 0.24, 0.33, 4, LARY_CREAM, LARY_YELLOW, 9, 0.55);
      return train(1, 1.5, 0.26, 0.34, 4, y < 1958 ? LARY_CREAM : C('#e6e2c8'), y < 1958 ? LARY_YELLOW : PCC_GREEN, 10, 0.65);
    case 'lowe':
      return train(1, 1.0, 0.22, 0.3, 5, C('#7a3324'), CREAM, 7, 0.35);
    case 'waterfront':
      return train(1, 1.4, 0.26, 0.35, 0, PE_RED, PE_RED, 9, 0.35);
    case 'metro':
      return train(lite ? 2 : y < 2010 ? 2 : 3, 2.7, 0.27, 0.38, 6, METRO_WHITE, l.color ?? C('#0072bc'), 12, 1.6);
    case 'subway':
      return train(lite ? 4 : 6, 2.3, 0.3, 0.38, 1, STEEL, l.color ?? C('#e3131b'), 10, 1.9);
    case 'metrolink':
      if (y < 1992.8) return y < 1971.3 ? (y < 1952 ? steamHeavy(lite, y) : train(lite ? 4 : 7, 2.4, 0.3, 0.4, 6, DAYLIGHT_ORANGE, DAYLIGHT_RED, 12, 1.8)) : freight(lite, y);
      return train(lite ? 3 : 5, 2.6, 0.31, 0.49, 6, METROLINK_WHITE, METROLINK_BLUE, 10, 1.7);
    case 'amtrak':
      if (y < 1971.3) return y < 1952 ? steamHeavy(lite, y) : train(lite ? 4 : 8, 2.4, 0.3, 0.4, 6, DAYLIGHT_ORANGE, DAYLIGHT_RED, 12, 1.8);
      return train(lite ? 4 : 7, 2.6, 0.31, y < 1979 ? 0.42 : 0.49, 1, STEEL, AMTRAK_RED, 12, 1.9);
    case 'corridor':
      // Double-stack container trains to and from the ports.
      return train(lite ? 6 : 11, 2.2, 0.3, 0.6, 0, STACKS, STACKS, 0, 1.0);
    case 'early':
      return y < 1900 ? steamEarly(lite) : freight(lite, y);
    case 'sp':
      if (y < 1890) return steamEarly(lite);
      if (y < 1937) return steamHeavy(lite, y);
      // The Daylights on the coast route (1937; diesel from the mid-1950s), then the SP's grey passenger trains; freight only after Amtrak.
      if (!DAYLIGHT.test(l.name)) return y < 1952 ? steamHeavy(lite, y) : freight(lite, y);
      if (y < 1955) return { ...train(lite ? 5 : 9, 2.3, 0.3, 0.4, 6, DAYLIGHT_ORANGE, DAYLIGHT_RED, 12, 1.6), steam: true };
      if (y < 1971.3) return train(lite ? 4 : 8, 2.4, 0.3, 0.4, 6, SP_GREY, DAYLIGHT_RED, 12, 1.8);
      return freight(lite, y);
    case 'santafe':
      if (y < 1890) return steamEarly(lite);
      if (y < 1938) return steamHeavy(lite, y);
      // The stainless Super Chief and El Capitan behind their warbonnet diesels.
      if (y < 1971.3) return train(lite ? 4 : 9, 2.4, 0.3, 0.4, 1, STEEL, SANTA_FE_RED, 12, 2.0);
      return freight(lite, y);
    case 'up':
      if (y < 1936) return steamHeavy(lite, y);
      // The City of Los Angeles in Armour yellow and grey.
      if (y < 1971.3) return train(lite ? 4 : 9, 2.3, 0.3, 0.4, 6, UP_YELLOW, UP_GREY, 12, 1.9);
      return freight(lite, y);
    case 'freight':
      return y < 1890 ? steamEarly(lite) : freight(lite, y);
    default:
      // Angels Flight, the people mover: the engine's own.
      return undefined;
  }
}

export const transportConfig: CityTransport = {
  kinds: { interurban: 'commuter', lightrail: 'commuter' },
  livery,
  // Los Angeles built no brick-arch viaducts: steel trestles and concrete.
  brickUntil: 0,
  airports: AIRPORTS,
  lanes: LANES,
  oldLanes: OLD_LANES,
  rivers: [{ id: 'venice', match: /^Grand Canal$/, fallback: GRAND_CANAL }],
  fleet: [
    // The hide-and-tallow brigs off San Pedro (from the 1820s; Dana's Pilgrim, 1835), until the 1860s.
    { type: 'brig', model: shipModel('brig'), on: 'old', pick: [0, 1], n: 2, from: 1822, to: 1868, speed: 0.45, off: 4, dwell: 90 },
    // The lumber schooners from the Pacific Northwest: San Pedro, Santa Monica, Redondo; then inside the new harbour.
    { type: 'schooner', model: shipModel('schooner'), on: 'old', n: 4, from: 1868, to: 1912, speed: 0.55, off: 6, dwell: 60 },
    { type: 'schooner', model: shipModel('schooner'), on: 'lanes', pick: [0, 1], n: 3, from: 1905, to: 1932, speed: 0.55, off: 4, dwell: 50 },
    // Coastal steamers (the Pacific Coast Steamship Company), at the roadstead and the long wharves, then in the port.
    { type: 'steamer', on: 'old', n: 3, from: 1868, to: 1914, speed: 0.9, off: 8, dwell: 40 },
    { type: 'steamer', on: 'lanes', pick: [0, 4], n: 3, from: 1912, to: 1960, speed: 0.9, off: 8, dwell: 40 },
    // The white steamers to Catalina Island from Wilmington (the Avalon 1920, the Catalina 1924-1975).
    { type: 'catalina', model: shipModel('catalina'), on: 'lanes', pick: [0, 1], n: 1, from: 1920, to: 1975.8, speed: 1.0, off: 3, dwell: 60 },
    // Oil tankers at Long Beach and the Los Angeles side (Signal Hill, 1921; the Wilmington field, 1932).
    { type: 'tanker', model: shipModel('tanker'), on: 'lanes', pick: [3, 4], n: 2, from: 1923, to: 1e4, speed: 0.9, off: 5, dwell: 70 },
    { type: 'cargo', on: 'lanes', pick: [0, 4], n: 4, from: 1946, to: 1995, speed: 1.0, off: 8, dwell: 40 },
    // Container ships: the first container berths in the early 1960s; today's twin ports, the busiest in the Americas.
    { type: 'container', on: 'lanes', pick: [1, 3], n: 6, from: 1962, to: 1e4, speed: 1.1, off: 10, dwell: 50 },
    { type: 'container', on: 'lanes', pick: [0, 1], n: 1, from: 1975, to: 1e4, speed: 1.1, off: 4, dwell: 60 },
    // Cruise ships at the San Pedro terminal (the engine's big white ship).
    { type: 'ferry', on: 'lanes', pick: [0, 1], n: 1, from: 1963, to: 1e4, speed: 1.0, off: 3, dwell: 80 },
    // Sailing yachts out of Marina del Rey (opened 1965).
    { type: 'yacht', model: shipModel('yacht'), on: 'lanes', pick: [4, 5], n: 5, from: 1965, to: 1e4, speed: 0.45, off: 2.5, dwell: 20 },
    // Gondolas on the Venice canals (1905), until the canals declined in the late 1920s.
    { type: 'gondola', model: shipModel('gondola'), on: 'venice', n: 3, from: 1905.5, to: 1929, speed: 0.12, off: 0.3, dwell: 10 },
  ],
  // First runs, if the cards carry these moments (see the transport notes): the Long Beach line's
  // first Red Car leaving the Pacific Electric's station at 6th and Main (4 July 1902), and the
  // Metro Blue Line's first train south to Long Beach (14 July 1990) on the same right of way.
  debuts: [
    { moment: 'red-cars-1902', at: MAIN_STREET_STATION, toward: [-118.19, 33.77], year: 1902.6, class: 'commuter', prefer: /Long Beach line/, label: t('The first Red Car to Long Beach, 4 July 1902') },
    { moment: 'metro-1990', at: METRO_CENTER, toward: [-118.19, 33.77], year: 1990.6, class: 'commuter', prefer: /Metro A Line/, label: t('The Blue Line, Metro’s first train, 14 July 1990') },
  ],
};

import { Color } from 'three';

import type { CityTransport, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import {
  BAY_ROUTES,
  BLACK_SHIPS_ROUTE,
  FALLBACK_RAIL,
  FALLBACK_ROADS,
  HISTORIC_TRAMS,
  NIHONBASHI_RIVER,
  OLD_BAY_ROUTES,
  RUNWAY_D,
  RUNWAYS,
  SUMIDA,
  TOKYO_STATION,
} from './transport-data';

/**
 * Tokyo's railways, ships and planes: rail.json's kinds (JR, private lines,
 * the shinkansen), the rolling stock by line and year - Meiji steam, the
 * brown electric cars of the Taishō and Shōwa years, the painted commuter
 * trains in their line colours (Yamanote yellow-green, Chūō orange, the
 * Shōnan orange and green on the Tōkaidō), the stainless trains of today;
 * the 0 Series shinkansen of 1964, the N700; the monorail to Haneda; the
 * toden trams - the bay's ships and the Sumida's boats, Perry's black ships,
 * the first Hikari, Haneda.
 */

const { BROWN, TEAK, CREAM, IVORY, BLUE0, GREEN_SHONAN, ORANGE_SHONAN, RED } = LIVERY_COLOURS;
const C = (hex: string | number) => new Color(hex);

const tags = new WeakMap<LiveryLine, { tokaido: boolean; yamanote: boolean; chuo: boolean }>();
function tagsOf(l: LiveryLine) {
  let t = tags.get(l);
  if (!t) {
    t = { tokaido: /t[oō]kaid[oō]|東海道/i.test(l.name), yamanote: /yamanote|山手/i.test(l.name), chuo: /ch[uū][oō]|中央/i.test(l.name) };
    tags.set(l, t);
  }
  return t;
}

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery {
  const { tokaido, yamanote, chuo } = tagsOf(l);
  const col = l.color ?? (l.class === 'commuter' ? RED : C('#5a8ac0'));
  switch (l.class) {
    case 'highspeed': {
      const zero = y < 2000;
      const stripe = tokaido || !l.color ? BLUE0 : col;
      return { cars: lite ? 8 : y < 1970 ? 12 : 16, len: 2.5, w: 0.338, h: 0.4, style: zero ? 2 : 3, body: IVORY, stripe, windows: 14, steam: false, nose: zero ? 'zero' : 'n700', speed: zero ? 4.2 : 5.2 };
    }
    case 'monorail':
      return y < 1990
        ? { cars: 4, len: 1.55, w: 0.3, h: 0.36, style: 4, body: IVORY, stripe: C('#1c5aa8'), windows: 8, steam: false, nose: null, speed: 2 }
        : { cars: 6, len: 1.55, w: 0.3, h: 0.36, style: 6, body: C('#f2f2f0'), stripe: C('#1c5aa8'), windows: 8, steam: false, nose: null, speed: 2.2 };
    case 'tram':
      if (y < 1945) return { cars: 1, len: 1.1, w: 0.22, h: 0.32, style: 0, body: C('#5e3a28'), stripe: CREAM, windows: 9, steam: false, nose: null, speed: 0.5 };
      return { cars: 1, len: 1.25, w: 0.22, h: 0.33, style: 6, body: CREAM, stripe: y < 1978 ? RED : C('#2a5aa8'), windows: 9, steam: false, nose: null, speed: 0.55 };
    case 'mainline': {
      const steamUntil = tokaido ? 1915 : 1909;
      if (y < steamUntil) {
        const early = y < 1890;
        return { cars: early ? 5 : 7, len: early ? 0.75 : 1.35, w: early ? 0.23 : 0.26, h: early ? 0.3 : 0.34, style: 5, body: TEAK, stripe: TEAK, windows: early ? 4 : 9, steam: true, nose: null, speed: early ? 0.9 : 1.2 };
      }
      const paintFrom = yamanote ? 1963 : 1957;
      const steelFrom = chuo ? 2007 : 1986;
      const cars = lite ? 6 : y < 1930 ? 3 : y < 1950 ? 5 : y < 1970 ? 8 : yamanote ? 11 : 10;
      if (y < paintFrom) return { cars, len: y < 1930 ? 1.65 : 1.95, w: 0.28, h: 0.37, style: 0, body: BROWN, stripe: BROWN, windows: 9, steam: false, nose: null, speed: 1.4 };
      if (y < steelFrom) {
        if (tokaido) return { cars, len: 2, w: 0.29, h: 0.38, style: 4, body: ORANGE_SHONAN, stripe: GREEN_SHONAN, windows: 10, steam: false, nose: null, speed: 1.9 };
        return { cars, len: 2, w: 0.29, h: 0.38, style: 0, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.7 };
      }
      return { cars, len: 2, w: 0.29, h: 0.38, style: 1, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.8 };
    }
    default: {
      // Private lines (and the subway where it runs in the open).
      const cars = lite ? 4 : y < 1930 ? 2 : y < 1955 ? 4 : y < 1975 ? 6 : 8;
      if (y < 1912) return { cars: 4, len: 1.1, w: 0.25, h: 0.33, style: 5, body: TEAK, stripe: TEAK, windows: 7, steam: true, nose: null, speed: 1 };
      if (y < 1955) return { cars, len: 1.6, w: 0.27, h: 0.36, style: 0, body: C('#5a2e24'), stripe: CREAM, windows: 9, steam: false, nose: null, speed: 1.3 };
      if (y < 1985) return { cars, len: 1.9, w: 0.28, h: 0.37, style: 6, body: CREAM, stripe: col, windows: 10, steam: false, nose: null, speed: 1.6 };
      return { cars, len: 2, w: 0.28, h: 0.37, style: 1, body: col, stripe: col, windows: 10, steam: false, nose: null, speed: 1.7 };
    }
  }
}

export const TOKYO_TRANSPORT: CityTransport = {
  rail: FALLBACK_RAIL,
  roads: FALLBACK_ROADS,
  // The old toden network is gone from today's maps: its main lines.
  historicRail: HISTORIC_TRAMS,
  kinds: { jr: 'mainline', private: 'commuter', shinkansen: 'highspeed' },
  livery,
  airports: [{ name: 'Haneda', opened: 1931, runways: RUNWAYS, extra: [{ a: RUNWAY_D[0], b: RUNWAY_D[1], width: 6, from: 2010 }] }],
  lanes: BAY_ROUTES,
  oldLanes: OLD_BAY_ROUTES,
  rivers: [
    { id: 'sumida', match: /sumida|隅田/i, fallback: SUMIDA },
    { id: 'nihonbashi', match: /nihonbashi|日本橋/i, fallback: NIHONBASHI_RIVER },
  ],
  fleet: [
    { type: 'kaisen', on: 'old', n: 6, from: 1600, to: 1895, speed: 0.7, off: 6 },
    { type: 'wasen', on: 'sumida', n: 6, from: 1590, to: 1935, speed: 0.35, off: 3, dwell: 12 },
    { type: 'wasen', on: 'nihonbashi', n: 3, from: 1600, to: 1930, speed: 0.3, off: 0.8, dwell: 10 },
    { type: 'wasen', on: 'old', n: 4, from: 1590, to: 1930, speed: 0.4, off: 3, dwell: 15 },
    { type: 'yakata', on: 'sumida', n: 3, from: 1680, to: 1925, speed: 0.3, off: 3.5, dwell: 20 },
    { type: 'yakata', on: 'sumida', n: 2, from: 1960, to: 1e4, speed: 0.35, off: 3.5, dwell: 20 },
    { type: 'yakata', on: 'lanes', pick: [0, 2], n: 2, from: 1975, to: 1e4, speed: 0.4, off: 8, dwell: 20 },
    { type: 'steamer', on: 'old', n: 4, from: 1868, to: 1940, speed: 1.0, off: 10 },
    { type: 'steamer', on: 'lanes', n: 2, from: 1910, to: 1960, speed: 1.0, off: 10 },
    { type: 'cargo', on: 'lanes', n: 4, from: 1946, to: 1995, speed: 1.1, off: 14 },
    { type: 'container', on: 'lanes', n: 5, from: 1967, to: 1e4, speed: 1.3, off: 22, dwell: 40 },
    { type: 'ferry', on: 'lanes', n: 2, from: 1971, to: 1e4, speed: 1.5, off: 18, dwell: 40 },
    { type: 'waterbus', on: 'sumida', n: 3, from: 1950, to: 1e4, speed: 0.8, off: 3.5, dwell: 15 },
  ],
  // Perry's squadron: in from the south down the bay, at anchor off Uraga and Shinagawa through 1853-54.
  squadrons: [
    {
      moment: 'black-ships',
      route: BLACK_SHIPS_ROUTE,
      ships: [
        { type: 'frigate', gap: 0 }, // Susquehanna (flagship), towing
        { type: 'sloop', gap: 11 }, // Saratoga
        { type: 'frigate', gap: 13 }, // Mississippi, towing
        { type: 'sloop', gap: 11 }, // Plymouth
      ],
      from: 1853,
      to: 1854.6,
    },
  ],
  // The first Hikari leaves Tokyo Station southbound, 1 October 1964.
  debuts: [
    {
      moment: 'shinkansen-1964',
      at: TOKYO_STATION,
      toward: [TOKYO_STATION[0], TOKYO_STATION[1] - 0.5],
      year: 1964,
      class: 'highspeed',
      prefer: /t[oō]kaid[oō]|東海道/i,
      label: 'Hikari 1 - the first shinkansen, 1 October 1964',
    },
  ],
};

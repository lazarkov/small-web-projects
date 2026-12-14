import { Color } from 'three';

import type { CityTransport, Fleet, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import { parisShip } from './transport-ships';
import {
  BOURGET, BOURGET_EXTRA, CANAL_ST_MARTIN, CDG, CDG_EXTRA, FLOOD_1910, HISTORIC_TRAMS, NO_MATCH, ORLY, ORLY_EXTRA, SEINE, SEINE_CORE, SEINE_OLD, SEINE_SOUTH,
} from './transport-data';

export { transportExtra } from './transport-extra';

/**
 * Paris's railways, boats and planes (CityConfig.transport). Rail.json's
 * lines in their rolling stock by line and year: the Métro where it runs in
 * the open (the viaducts of lines 2, 5 and 6) - the wooden cars of 1900,
 * the green Sprague-Thomson trains with their red first-class car
 * (1908-1983), the rubber-tyred MP 73 on line 6 (1974), the MF 67 and MF 01;
 * the suburban lines in steam until each was electrified (the Invalides -
 * Versailles line in 1902, the Saint-Lazare lines in the 1920s, the
 * Vincennes line not until it became the RER A in 1969), the green electric
 * cars, the stainless "petits gris", the RER's white, blue and red; the
 * main lines' steam, then the green and the Corail grey; the TGV - orange
 * in 1981, silver and blue from 1989, carmillon from 2013; Eurostar and
 * Thalys on the LGV Nord; the old horse trams and electric trams
 * (1855-1937) and the new ones (1992). The Seine's boats by age
 * (transport-ships.ts); Le Bourget, Orly and Charles-de-Gaulle.
 */

const { CREAM, TEAK } = LIVERY_COLOURS;
const C = (hex: string) => new Color(hex);

const VERT = C('#3c5446');
const VERT_DARK = C('#2e4638');
const RED_1ST = C('#a8322a');
const PETIT_GRIS = C('#a2aaae');
const WHITE = C('#ecedeb');
const IDF_BLUE = C('#2a4a8a');
const TGV_ORANGE = C('#e0661c');
const TGV_SILVER = C('#c4cad0');
const TGV_BLUE = C('#24407a');
const CARMILLON = C('#a41e3c');
const LILAS = C('#7a4a8a');
const CORAIL = C('#c3c6c4');
const CORAIL_BAND = C('#e47a2c');
const FREIGHT = C('#6a4a3a');

/** The year each suburban or main line left steam (electrified; the Est and Nord suburbs with the 1960s). */
const STEAM: [RegExp, number][] = [
  [/Invalides-Versailles|RER C \(VMI\)|Viroflay|Invalides-Orsay/, 1902],
  [/Orsay-Austerlitz|Paris-Orléans|Dourdan|^RER C$/, 1926],
  [/Saint-Germain|Rive Droite|Saint-Nom|Auteuil|Argenteuil|Transilien U|La Défense links/, 1927],
  [/Transilien N|Massy-Chartres|Montparnasse/, 1937],
  [/Sceaux|^RER B/, 1938],
  [/Paris-Lyon|RER D|Corbeil|Villeneuve-Montargis|Évry|Transilien R/, 1950],
  [/Nord|Pontoise|Ermont|Montsoult|Roissy|Soissons|La Plaine|Paris-Lille|Transilien [HK]/, 1959],
  [/Strasbourg|Mulhouse|RER E|Transilien P/, 1962],
  [/Le Havre|Mantes|Achères|Transilien J|Transilien L/, 1966],
  [/Vincennes|Bastille line|^RER A/, 1969],
  [/Ceinture|freight|Railway links/, 1950],
];

const tags = new WeakMap<LiveryLine, { steam: number; metro: number; rer: boolean; freight: boolean; lgv: string }>();
function tagsOf(l: LiveryLine) {
  let t = tags.get(l);
  if (!t) {
    const n = l.name;
    let steam = 1930;
    for (const [re, y] of STEAM) if (re.test(n)) {
      steam = y;
      break;
    }
    const m = /^Métro (\d+)/.exec(n);
    t = {
      steam,
      metro: m ? +m[1] : 0,
      rer: /^RER/.test(n),
      freight: /Ceinture|freight/.test(n),
      lgv: /LGV Nord|Roissy TGV/.test(n) ? 'nord' : /LGV Est/.test(n) ? 'est' : /Atlantique/.test(n) ? 'atl' : 'se',
    };
    tags.set(l, t);
  }
  return t;
}

const L = (cars: number, len: number, w: number, h: number, style: number, body: Color, stripe: Color, windows: number, speed: number, steam = false, nose: Livery['nose'] = null): Livery =>
  ({ cars, len, w, h, style, body, stripe, windows, steam, nose, speed });

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery | undefined {
  const t = tagsOf(l);
  const col = l.color ?? IDF_BLUE;
  switch (l.class) {
    case 'subway':
    case 'elevated': {
      // The Métro in the open: five cars of 14.4 m (lines 2 and 6 on their viaducts).
      const n = lite ? 4 : 5;
      if (y < 1908) return L(n - 2, 1.1, 0.24, 0.32, 5, TEAK, TEAK, 6, 0.9);
      const sprague = t.metro === 6 ? 1974 : t.metro === 2 ? 1981 : t.metro === 5 ? 1978 : 1983;
      if (y < sprague) return L(n, 1.44, 0.24, 0.33, 0, VERT, RED_1ST, 7, 1.0);
      // MP 73 (line 6), MF 67 (lines 2, 5); MF 01 from 2008 (line 2) / 2011 (line 5).
      const mf01 = t.metro === 2 ? 2008.5 : t.metro === 5 ? 2011.5 : 1e4;
      if (y < mf01) return L(n, 1.52, 0.245, 0.34, 6, WHITE, t.metro === 6 ? C('#2a5aa8') : IDF_BLUE, 7, 1.1);
      return L(n, 1.52, 0.245, 0.34, 1, WHITE, col, 8, 1.15);
    }
    case 'tram': {
      if (y < 1992) {
        // The old network: horse trams with their impériale until the 1890s, then electric cars, green and cream.
        if (y < 1898) return L(1, 0.85, 0.22, 0.36, 5, C('#5a3a28'), CREAM, 6, 0.32);
        return L(1, 1.05, 0.22, 0.33, 0, C('#3d5a3f'), CREAM, 8, 0.5);
      }
      // Today's trams: the TFS of T1 (1992), the Citadis - white with the line's colour.
      const tfs = /T1$/.test(l.name) && y < 2025;
      return L(1, tfs ? 2.95 : 3.3, 0.24, 0.33, 6, WHITE, tfs ? C('#3a6a9a') : col, 18, 0.6);
    }
    case 'highspeed': {
      // The TGV: two power cars and eight trailers; Duplex from 1996 a little taller.
      const cars = lite ? 6 : 10;
      const h = y < 1996 ? 0.36 : 0.4;
      if (t.lgv === 'nord') {
        if (y < 1996) return L(cars, 1.95, 0.29, h, 4, C('#f0efe8'), C('#f2c500'), 10, 4.6, false, 'n700');
        return L(cars, 1.95, 0.29, h, 4, C('#a3172c'), C('#6a6e72'), 10, 4.6, false, 'n700');
      }
      if (t.lgv === 'est') return L(cars, 1.95, 0.29, h, 4, TGV_SILVER, y < 2013 ? LILAS : CARMILLON, 10, 4.8, false, 'n700');
      if (y < 1989 || (t.lgv === 'se' && y < 1996)) return L(cars, 1.95, 0.29, h, 4, TGV_ORANGE, C('#f2efe6'), 10, 4.4, false, 'n700');
      if (y < 2013) return L(cars, 1.95, 0.29, h, 4, TGV_SILVER, TGV_BLUE, 10, 4.6, false, 'n700');
      return L(cars, 1.95, 0.29, h, 4, TGV_SILVER, CARMILLON, 10, 4.8, false, 'n700');
    }
    case 'mainline': {
      if (t.freight) {
        const n = lite ? 8 : 14;
        return L(n, 1.2, 0.28, 0.33, 0, FREIGHT, FREIGHT, 0, 0.8, y < t.steam);
      }
      if (y < t.steam) {
        const early = y < 1880;
        return L(early ? 5 : 8, early ? 0.8 : 1.6, early ? 0.24 : 0.27, early ? 0.3 : 0.35, 5, early ? TEAK : VERT_DARK, early ? TEAK : VERT_DARK, early ? 4 : 9, early ? 0.9 : 1.3, true);
      }
      const cars = lite ? 6 : y < 1950 ? 8 : 10;
      if (y < 1975) return L(cars, 2.2, 0.28, 0.37, 0, VERT, VERT, 10, 1.6);
      if (y < 2010) return L(cars, 2.4, 0.29, 0.38, 4, CORAIL, CORAIL_BAND, 11, 1.8);
      return L(cars, 2.4, 0.29, 0.38, 1, C('#d6d8da'), col, 11, 1.9);
    }
    case 'commuter': {
      const cars = lite ? 4 : y < 1930 ? 4 : y < 1960 ? 6 : 8;
      if (t.freight) {
        // The Petite Ceinture: its passenger trains (1854-1934), then a goods train now and then.
        if (y < 1934.5) return L(lite ? 4 : 6, 1.3, 0.26, 0.34, 5, VERT_DARK, VERT_DARK, 8, 1.0, true);
        return L(lite ? 6 : 10, 1.2, 0.28, 0.33, 0, FREIGHT, FREIGHT, 0, 0.6, y < 1960);
      }
      if (y < t.steam) {
        const early = y < 1880;
        return L(early ? 5 : 7, early ? 0.8 : 1.3, early ? 0.24 : 0.26, early ? 0.3 : 0.34, 5, early ? TEAK : VERT_DARK, early ? TEAK : VERT_DARK, early ? 4 : 8, early ? 0.9 : 1.1, true);
      }
      // The RER's own: the MS 61 (RER A, 1970), the MI 79 (RER B, 1980) - white, blue and red; the MI 09 (2011).
      if (t.rer && (/^RER [AB]/.test(l.name))) {
        if (y < 2011) return L(cars, 2.4, 0.29, 0.4, 6, WHITE, y < 1985 ? IDF_BLUE : col, 10, 1.9);
        return L(cars, 2.4, 0.29, 0.42, 6, WHITE, col, 10, 2.0);
      }
      if (y < 1962) return L(cars, 2.0, 0.28, 0.37, 0, VERT, VERT, 10, 1.5);
      if (y < 1988) return L(cars, 2.2, 0.29, 0.38, 1, PETIT_GRIS, PETIT_GRIS, 10, 1.7);
      if (y < 2009) return L(cars, 2.4, 0.29, 0.4, 6, WHITE, col, 10, 1.8);
      // The Francilien (2009) and the Regio 2N: grey, the line's colour at the doors.
      return L(cars, 2.4, 0.29, 0.4, 1, C('#b8bec2'), col, 11, 1.9);
    }
  }
  return undefined;
}

/** River fleets that stop for the 1910 flood: split round it. */
function flood(f: Fleet): Fleet[] {
  if (f.from >= FLOOD_1910[1] || f.to <= FLOOD_1910[0]) return [f];
  return [
    { ...f, to: FLOOD_1910[0] },
    { ...f, from: FLOOD_1910[1] },
  ];
}

const model = (type: string) => () => parisShip(type);
const boat = (type: string, f: Omit<Fleet, 'type' | 'model'>): Fleet[] => flood({ type, model: model(type), ...f });

export const transportConfig: CityTransport = {
  // The tram network gone from today's map (1855-1937).
  historicRail: HISTORIC_TRAMS,
  livery,
  airports: [
    { name: 'Le Bourget', opened: 1919, runways: BOURGET, extra: BOURGET_EXTRA, traffic: [[1919, 1], [1930, 2], [1950, 3], [1961, 2], [1977, 1]] },
    { name: 'Orly', opened: 1932, runways: ORLY, extra: ORLY_EXTRA, traffic: [[1932, 1], [1950, 2], [1961, 4], [1975, 3], [1995, 4]], side: -1 },
    { name: 'Charles-de-Gaulle', opened: 1974, runways: CDG, extra: CDG_EXTRA, traffic: [[1974, 3], [1985, 5], [2000, 7], [2010, 8]] },
  ],
  rivers: [
    { id: 'seine', match: NO_MATCH, fallback: SEINE },
    { id: 'seine-core', match: NO_MATCH, fallback: SEINE_CORE },
    { id: 'seine-old', match: NO_MATCH, fallback: SEINE_OLD },
    { id: 'seine-south', match: NO_MATCH, fallback: SEINE_SOUTH },
    { id: 'canal', match: NO_MATCH, fallback: CANAL_ST_MARTIN },
  ],
  fleet: [
    // The Parisii's boatmen and Rome's (the nautae).
    ...boat('gallic', { on: 'seine-old', n: 5, from: -60, to: 520, speed: 0.25, off: 1.6, dwell: 30 }),
    ...boat('gallic', { on: 'seine', n: 4, from: -60, to: 520, speed: 0.3, off: 2.2, dwell: 30 }),
    // The Northmen: Ragnar's raid of 845, and the great siege of 885-886 - the river full of ships round the Cité.
    ...boat('longship', { on: 'seine-old', n: 6, from: 844.7, to: 845.4, speed: 0.35, off: 1.4, dwell: 20 }),
    ...boat('longship', { on: 'seine-old', n: 14, from: 884.75, to: 886.95, speed: 0.22, off: 1.8, dwell: 20 }),
    ...boat('longship', { on: 'seine-south', n: 6, from: 884.75, to: 886.95, speed: 0.22, off: 0.8, dwell: 20 }),
    ...boat('longship', { on: 'seine', n: 10, from: 884.75, to: 886.95, speed: 0.3, off: 2.4, dwell: 20 }),
    // River barges under a square sail, from the Merovingians to the railways.
    ...boat('barque', { on: 'seine-old', n: 4, from: 520, to: 1860, speed: 0.28, off: 1.6, dwell: 40 }),
    ...boat('barque', { on: 'seine', n: 8, from: 520, to: 1880, speed: 0.32, off: 2.4, dwell: 40 }),
    // The bachots that ferried across and fished.
    ...boat('bachot', { on: 'seine-old', n: 6, from: -60, to: 1930, speed: 0.18, off: 2.4, dwell: 25 }),
    ...boat('bachot', { on: 'seine-south', n: 3, from: 400, to: 1900, speed: 0.15, off: 0.6, dwell: 25 }),
    // The coches d'eau, passenger barges up and down the river (and the galiote to Saint-Cloud).
    ...boat('coche', { on: 'seine', n: 3, from: 1550, to: 1855, speed: 0.3, off: 1.8, dwell: 50 }),
    // The steam bateaux-mouches and bateaux-omnibus (the 1867 Exposition - 1934).
    ...boat('steammouche', { on: 'seine-core', n: 5, from: 1867.3, to: 1934, speed: 0.55, off: 1.4, dwell: 25 }),
    ...boat('steammouche', { on: 'seine', n: 3, from: 1867.3, to: 1934, speed: 0.6, off: 2.2, dwell: 25 }),
    // The péniches (from the Freycinet gauge, 1879), on the Seine and the canal.
    ...boat('peniche', { on: 'seine', n: 9, from: 1880, to: 1e4, speed: 0.42, off: 2.6, dwell: 40 }),
    ...boat('peniche', { on: 'seine-core', n: 2, from: 1880, to: 1975, speed: 0.38, off: 1.6, dwell: 40 }),
    ...boat('peniche', { on: 'canal', n: 1, from: 1880, to: 1975, speed: 0.15, off: 0, dwell: 60 }),
    ...boat('barque', { on: 'canal', n: 1, from: 1825.5, to: 1880, speed: 0.12, off: 0, dwell: 60 }),
    ...boat('tourboat', { on: 'canal', n: 1, from: 1975, to: 1e4, speed: 0.15, off: 0, dwell: 60 }),
    // The bateaux-mouches of today (1949) and the Batobus (1989).
    ...boat('mouche', { on: 'seine-core', n: 6, from: 1949.4, to: 1e4, speed: 0.48, off: 1.5, dwell: 30 }),
    ...boat('batobus', { on: 'seine-core', n: 3, from: 1989.4, to: 1e4, speed: 0.55, off: 1.0, dwell: 20 }),
    ...boat('tourboat', { on: 'seine-south', n: 1, from: 1980, to: 1e4, speed: 0.3, off: 0.4, dwell: 25 }),
  ],
};

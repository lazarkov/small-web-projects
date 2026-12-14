import { Color } from 'three';

import type { CityTransport, Fleet, Livery, LiveryLine } from '../../city/config';
import { LIVERY_COLOURS } from '../../city/layers/transport-rail';
import { shipModel } from './transport-ships';
import { CITY_AIRPORT, CROYDON, HEATHROW, HEATHROW_EXTRA, REACHES, thawed, WAR } from './transport-data';

export { transportExtra } from './transport-extra';

/**
 * London's railways, ships and planes (CityConfig.transport).
 *
 * Rail.json's lines in their rolling stock by line and year. The
 * Underground where it runs in the open (kind 'subway', drawn on its own
 * ballast like any railway): the Metropolitan's and District's steam trains
 * of varnished teak (1863-1905), the brown and red electric cars, the
 * tube's red Standard and 1938 stock, the unpainted aluminium trains of the
 * 1960s-80s, the white, red and blue of today; the deep tubes' smaller cars.
 * The main lines: steam in the companies' colours - the Great Western's
 * chocolate and cream, the North Western's plum and white, the Midland's
 * crimson, varnished teak on the Great Northern and Great Eastern - until
 * electrification (the south London lines 1909-1930s, the Southern's green)
 * or the diesels of the 1960s; British Railways' crimson and cream, green,
 * then blue (1966-86), Network SouthEast, the colours of today; Eurostar on
 * High Speed 1 (2007); the Overground's white and orange (2007), the
 * Elizabeth line's purple (2017), the DLR (1987); the trams - horse cars,
 * the London County Council's maroon and primrose double-deckers (1901-52),
 * Tramlink (2000). The cable car's line is the cabins' (transport-extra.ts).
 *
 * The Thames's ships by age, on its reaches (transport-data.ts): Roman
 * merchantmen, Saxon traders, medieval cogs, Tudor galleons, East
 * Indiamen and the collier brigs that crowded the Pool, Thames sailing
 * barges, the watermen's wherries (gone from the river in the frosts),
 * clippers, paddle steamers, tugs and lighters, steam cargo ships and the
 * freighters of the docks to their closing, flat-irons, sightseeing boats,
 * the Thames Clippers (1999). Airports: Croydon (1920-59), Heathrow (1946),
 * London City (1987); no civil flights at Croydon in the war. Street
 * traffic, buses, trolleybuses, ferries, the docks' ships, HMS Belfast and
 * the cable car: transport-extra.ts.
 */

const { TEAK, CREAM } = LIVERY_COLOURS;
const C = (hex: string | number) => new Color(hex);

const SILVER = C('#b9bec4');
const LU_RED = C('#a8241c');
const DISTRICT_RED = C('#7a2a22');
const GATE_BROWN = C('#5a2a20');
const CORP_WHITE = C('#f0f0ee');
const CORP_RED = C('#c8282a');
const GWR_BROWN = C('#5a2e1e');
const GWR_CREAM = C('#e8dcc0');
const LNWR_PLUM = C('#4a2030');
const MIDLAND = C('#6e1e1e');
const UMBER = C('#5a3a26');
const SR_GREEN = C('#2f5a34');
const BR_CRIMSON = C('#7a1e1e');
const BR_GREEN = C('#2a4a32');
const BR_BLUE = C('#2c4a7a');
const NSE_WHITE = C('#e9e9e9');
const NSE_BLUE = C('#1e3a7a');
const OVERGROUND = C('#ee7c0e');
const LCC_MAROON = C('#5a1f2e');
const PRIMROSE = C('#e6d9a8');

type Tag =
  | 'met' | 'district' | 'tube' | 'cslr'
  | 'south' | 'southSW' | 'southLB' | 'slondon'
  | 'gw' | 'lnw' | 'mid' | 'gn' | 'ge' | 'lts' | 'nll' | 'chiltern' | 'heathrow'
  | 'overground' | 'elizabeth' | 'dlr' | 'hs1' | 'broad' | 'tramlink' | 'lcc' | 'cable' | null;
const tags = new WeakMap<LiveryLine, Tag>();

/** Which railway a line belongs to, from its kind and name in rail.json (scripts/cities/london.geo.mjs). */
function tagOf(l: LiveryLine): Tag {
  if (tags.has(l)) return tags.get(l)!;
  const n = l.name;
  let t: Tag = null;
  if (l.kind === 'cablecar') t = 'cable';
  else if (l.kind === 'subway' || l.kind === 'underground') {
    if (/^(Metropolitan|Hammersmith|Circle)/.test(n)) t = 'met';
    else if (/^District/.test(n)) t = 'district';
    else if (/^Northern/.test(n)) t = 'cslr';
    else t = 'tube';
  } else if (l.kind === 'dlr') t = 'dlr';
  else if (l.kind === 'highspeed') t = 'hs1';
  else if (l.kind === 'tram') t = /Tramlink/.test(n) ? 'tramlink' : 'lcc';
  else if (/Broad Street/.test(n)) t = 'broad';
  else if (/Elizabeth/.test(n)) t = 'elizabeth';
  else if (/^(Mildmay|Windrush|Weaver|Suffragette|Lioness|Liberty) line$/.test(n)) t = 'overground';
  else if (/South London/.test(n)) t = 'slondon';
  else if (/South Western|Windsor|Hounslow|Kingston|Shepperton|Guildford|Chessington|Mole Valley|Nine Elms|^South Western Railway$/.test(n)) t = 'southSW';
  else if (/Brighton|Crystal Palace|Sutton|Tattenham|^Southern$/.test(n)) t = 'southLB';
  else if (/South Eastern|North Kent|Bexleyheath|Dartford|Mid-Kent|Catford|Chatham|Maidstone|Herne Hill|Greenwich|^Southeastern$/.test(n)) t = 'south';
  else if (/Heathrow/.test(n)) t = 'heathrow';
  else if (/Great Western|New North|^GWR$/.test(n)) t = 'gw';
  else if (/West Coast|Euston/.test(n)) t = 'lnw';
  else if (/Midland|Dudding|Thameslink/.test(n)) t = 'mid';
  else if (/East Coast|Hertford|Northern City|Alexandra|^Great Northern$/.test(n)) t = 'gn';
  else if (/Great Eastern|Lea Valley|West Anglia|Shenfield|Felixstowe|Greater Anglia/.test(n)) t = 'ge';
  else if (/Tilbury|Upminster/.test(n)) t = 'lts';
  else if (/North London|Gospel Oak/.test(n)) t = 'nll';
  else if (/Chiltern/.test(n)) t = 'chiltern';
  tags.set(l, t);
  return t;
}

const train = (cars: number, len: number, w: number, h: number, style: number, body: Color, stripe: Color, windows: number, speed: number, steam = false): Livery => ({ cars, len, w, h, style, body, stripe, windows, steam, nose: null, speed });

/** The Underground where it runs in the open. */
function underground(tag: Tag, y: number, lite: boolean): Livery {
  if (tag === 'met' || tag === 'district') {
    // Steam on the sub-surface lines until electrification (1905); then the District's red cars, the Metropolitan's varnished ones.
    if (y < 1905.5) return train(lite ? 4 : 6, 1.2, 0.26, 0.33, 5, TEAK, TEAK, 7, 0.9, true);
    const cars = lite ? 4 : y < 1930 ? 6 : 8;
    if (y < 1935) return tag === 'met' ? train(cars, 1.6, 0.28, 0.36, 5, TEAK, TEAK, 9, 1.2) : train(cars, 1.5, 0.28, 0.36, 0, DISTRICT_RED, DISTRICT_RED, 9, 1.2);
    if (y < 1961) return train(cars, 1.65, 0.29, 0.37, 0, LU_RED, LU_RED, 9, 1.3);
    if (y < 1990) return train(cars, 1.7, 0.29, 0.37, 1, SILVER, SILVER, 9, 1.35);
    if (y < 2010.6) return train(cars, 1.7, 0.29, 0.37, 6, CORP_WHITE, CORP_RED, 9, 1.4);
    // The S stock (2010-17): seven or eight walk-through cars.
    return train(lite ? 4 : 8, 1.7, 0.29, 0.37, 6, CORP_WHITE, NSE_BLUE, 9, 1.45);
  }
  // The deep tubes' smaller cars: the City & South London's little locomotives and "padded cells" (1890-1924), the gate stock, red, aluminium, the corporate colours.
  const cars = lite ? 4 : 7;
  if (tag === 'cslr' && y < 1924) return train(lite ? 3 : 4, 0.95, 0.24, 0.28, 5, TEAK, GATE_BROWN, 5, 0.7);
  if (y < 1923) return train(cars, 1.5, 0.26, 0.29, 0, GATE_BROWN, GATE_BROWN, 8, 1.0);
  if (y < 1960) return train(cars, 1.6, 0.26, 0.29, 0, LU_RED, LU_RED, 8, 1.2);
  if (y < 1990) return train(cars, 1.6, 0.26, 0.29, 1, SILVER, SILVER, 8, 1.3);
  return train(cars, 1.6, 0.26, 0.29, 6, CORP_WHITE, CORP_RED, 8, 1.35);
}

/** When steam gave way to electric (or diesel) trains on each railway. */
const STEAM_UNTIL: Partial<Record<NonNullable<Tag>, number>> = {
  slondon: 1909, southLB: 1925, southSW: 1916, south: 1926, nll: 1916, broad: 1916, ge: 1949, lts: 1962,
  lnw: 1962, gw: 1960, mid: 1960, gn: 1961, chiltern: 1961, heathrow: 1900, overground: 1916, elizabeth: 1949,
};

/** The main lines' steam trains in their companies' colours (to 1948), then British Railways'. */
function steamTrain(tag: Tag, y: number, lite: boolean): Livery {
  const early = y < 1870;
  const cars = lite ? 4 : early ? 5 : 7;
  const len = early ? 0.8 : y < 1900 ? 1.2 : 1.6;
  const w = early ? 0.24 : 0.27;
  const h = early ? 0.3 : 0.35;
  const sp = early ? 0.8 : 1.15;
  if (y >= 1948) return train(cars, 1.95, 0.28, 0.37, 4, BR_CRIMSON, PRIMROSE, 9, 1.3, true);
  const big4 = y >= 1923;
  switch (tag) {
    case 'gw':
      return train(cars, len, w, h, 4, GWR_BROWN, GWR_CREAM, 8, sp, true);
    case 'lnw':
    case 'mid':
    case 'lts':
      // The North Western's plum and white, the Midland's crimson lake (the LMS's from 1923).
      return tag === 'lnw' && !big4 ? train(cars, len, w, h, 4, LNWR_PLUM, GWR_CREAM, 8, sp, true) : train(cars, len, w, h, 0, MIDLAND, MIDLAND, 8, sp, true);
    case 'south':
    case 'southLB':
    case 'southSW':
    case 'slondon':
      // The southern companies' umber, salmon and teak; the Southern Railway's green from 1923.
      if (big4) return train(cars, len, w, h, 0, SR_GREEN, SR_GREEN, 8, sp, true);
      if (tag === 'south') return train(cars, len, w, h, 5, TEAK, TEAK, 8, sp, true);
      return train(cars, len, w, h, 4, UMBER, tag === 'southSW' ? C('#d8a88a') : CREAM, 8, sp, true);
    default:
      // Varnished teak: the Great Northern, the Great Eastern, the LNER.
      return train(cars, len, w, h, 5, TEAK, TEAK, 8, sp, true);
  }
}

/** The rolling stock a line runs in a year. */
function livery(l: LiveryLine, y: number, lite: boolean): Livery | undefined {
  const tag = tagOf(l);
  const col = l.color;
  switch (tag) {
    case 'cable':
      // The cable car is the cabins on their rope (transport-extra.ts), not a train.
      return { ...train(1, 1, 0.2, 0.3, 0, TEAK, TEAK, 0, 0), cars: 0 };
    case 'met':
    case 'district':
    case 'tube':
    case 'cslr':
      return underground(tag, y, lite);
    case 'dlr':
      // The Docklands Light Railway (1987): two- and three-unit trains, white with a red band, the line's turquoise from 2008.
      return train(lite ? 2 : 3, 2.8, 0.265, 0.34, 6, CORP_WHITE, y < 2008 ? CORP_RED : (col ?? C('#00a4a7')), 12, 1.5);
    case 'hs1':
      // High Speed 1 (2007): Eurostar's long white trains with their yellow noses and navy band; the domestic Javelins from 2009.
      return { cars: lite ? 8 : 14, len: 2.0, w: 0.29, h: 0.37, style: 6, body: CORP_WHITE, stripe: C('#1d2a5a'), windows: 12, steam: false, nose: 'n700', speed: 4.0 };
    case 'tramlink':
      return train(1, 3.0, 0.265, 0.36, 6, C('#f2f2f2'), col ?? C('#6fc42a'), 16, 0.8);
    case 'lcc':
      // Horse trams (1870-1901), then the electric double-deckers in the LCC's maroon and primrose.
      if (y < 1901) return train(1, 0.75, 0.21, 0.36, 6, C('#5a3a24'), C('#d8c890'), 6, 0.25);
      return train(1, 1.05, 0.21, 0.48, 6, LCC_MAROON, PRIMROSE, 8, 0.5);
    default:
      break;
  }
  if (l.class === 'tram' || l.class === 'cablecar' || l.class === 'highspeed') return undefined;
  // The East London line through Brunel's tunnel was the Underground's (1913-2007) before the Overground.
  if (tag === 'overground' && /Windrush/.test(l.name) && y >= 1913 && y < 2007.9) return underground('met', y, lite);
  const steamTo = (tag && STEAM_UNTIL[tag]) ?? 1960;
  if (y < steamTo) return steamTrain(tag, y, lite);
  const cars = lite ? 4 : y < 1950 ? 6 : 8;
  // Today's colours.
  if (tag === 'overground' && y >= 2007.9) return train(lite ? 4 : 5, 2.0, 0.28, 0.37, 6, CORP_WHITE, y >= 2024.9 && col ? col : OVERGROUND, 10, 1.6);
  if (tag === 'elizabeth' && y >= 2017.4) return train(lite ? 5 : 9, 2.2, 0.28, 0.37, 6, CORP_WHITE, col ?? C('#6950a1'), 11, 1.8);
  if (tag === 'heathrow') return train(lite ? 4 : 5, 2.3, 0.28, 0.37, 1, C('#5a6066'), col ?? C('#532e63'), 11, 2.4);
  const southern = tag === 'south' || tag === 'southSW' || tag === 'southLB' || tag === 'slondon';
  if (y < 1923) return train(cars, 1.7, 0.27, 0.36, 4, UMBER, CREAM, 9, 1.3); // the first electric trains (the LBSC's, the LSWR's, the LNWR's)
  if (y < 1948) return southern ? train(cars, 1.9, 0.28, 0.37, 0, SR_GREEN, SR_GREEN, 9, 1.4) : train(cars, 1.9, 0.28, 0.37, 0, MIDLAND, MIDLAND, 9, 1.4);
  if (y < 1966) return train(cars, 2.0, 0.28, 0.37, 0, southern ? SR_GREEN : BR_GREEN, southern ? SR_GREEN : BR_GREEN, 10, 1.6);
  if (y < 1986) return train(cars, 2.0, 0.28, 0.38, 0, BR_BLUE, BR_BLUE, 10, 1.7);
  if (y < 1996) return train(cars, 2.0, 0.28, 0.38, 6, NSE_WHITE, NSE_BLUE, 10, 1.75);
  const now = tag === 'southLB' ? C('#5aa04a') : tag === 'south' ? C('#1d4f91') : tag === 'southSW' ? CORP_RED : tag === 'ge' ? C('#c8282a') : tag === 'gw' ? C('#0b4a3a') : tag === 'lnw' ? C('#e05a1a') : tag === 'mid' || tag === 'gn' ? C('#e6007e') : null;
  return train(cars, 2.0, 0.28, 0.38, 1, now && tag === 'gw' ? now : SILVER, col ?? now ?? BR_BLUE, 10, 1.8);
}

const model = shipModel;
const R = REACHES;

/** A fleet entry for each spell between the frosts (the river frozen over, 1608-1814). */
const iced = (f: Fleet): Fleet[] => thawed(f.from, f.to).map(([from, to]) => ({ ...f, from, to }));

/**
 * The Thames's ships by age (the order seeds their places). Routes: the
 * reaches of transport-data.ts, as rivers (CityConfig.transport.rivers).
 */
const FLEET: Fleet[] = [
  // Londinium's port (c. 50-410), at the quays below the bridge.
  { type: 'roman', model: model('roman'), on: 'sea', n: 3, from: 52, to: 410, speed: 0.4, off: 3, dwell: 80 },
  { type: 'roman', model: model('roman'), on: 'pool', n: 2, from: 60, to: 400, speed: 0.35, off: 2, dwell: 120 },
  // Lundenwic, the Saxon trading town on the Strand (c. 600-886), then Alfred's walled city, and the Danes.
  { type: 'saxon', model: model('saxon'), on: 'limehouse', n: 3, from: 620, to: 1100, speed: 0.4, off: 2.5, dwell: 60 },
  { type: 'saxon', model: model('saxon'), on: 'sea', n: 2, from: 700, to: 1150, speed: 0.45, off: 3, dwell: 80 },
  // Medieval cogs to the quays of Billingsgate and Queenhithe.
  { type: 'cog', model: model('cog'), on: 'sea', n: 4, from: 1150, to: 1520, speed: 0.45, off: 4, dwell: 70 },
  { type: 'cog', model: model('cog'), on: 'pool', n: 2, from: 1200, to: 1500, speed: 0.4, off: 3, dwell: 90 },
  // Tudor and Stuart merchant galleons; then the East Indiamen down to Blackwall (the Company's yard), 1600-1834.
  ...iced({ type: 'galleon', model: model('galleon'), on: 'sea', n: 4, from: 1500, to: 1700, speed: 0.5, off: 5, dwell: 70 }),
  ...iced({ type: 'indiaman', model: model('indiaman'), on: 'blackwall', n: 3, from: 1620, to: 1834, speed: 0.5, off: 6, dwell: 90 }),
  // The collier brigs from Newcastle that crowded the Pool (1600s-1880s).
  ...iced({ type: 'collier', model: model('collier'), on: 'sea', n: 5, from: 1600, to: 1880, speed: 0.5, off: 5, dwell: 60 }),
  ...iced({ type: 'collier', model: model('collier'), on: 'pool', n: 3, from: 1650, to: 1870, speed: 0.4, off: 4, dwell: 90 }),
  // Thames sailing barges (the spritsail barge, 1700s-1960s).
  ...iced({ type: 'barge', model: model('barge'), on: 'sea', n: 4, from: 1720, to: 1965, speed: 0.45, off: 4, dwell: 50 }),
  ...iced({ type: 'barge', model: model('barge'), on: 'inner', n: 3, from: 1740, to: 1950, speed: 0.35, off: 3, dwell: 40 }),
  ...iced({ type: 'barge', model: model('barge'), on: 'city', n: 4, from: 1760, to: 1950, speed: 0.3, off: 3.5, dwell: 50 }),
  ...iced({ type: 'barge', model: model('barge'), on: 'upper', n: 2, from: 1760, to: 1930, speed: 0.3, off: 2, dwell: 40 }),
  // The watermen's wherries: London's river taxis, thousands of them until the 19th century.
  ...iced({ type: 'wherry', model: model('wherry'), on: 'city', n: 16, from: 1200, to: 1880, speed: 0.3, off: 2.5, dwell: 15 }),
  ...iced({ type: 'wherry', model: model('wherry'), on: 'upper', n: 5, from: 1300, to: 1870, speed: 0.28, off: 1.5, dwell: 20 }),
  ...iced({ type: 'wherry', model: model('wherry'), on: 'pool', n: 4, from: 1400, to: 1880, speed: 0.3, off: 2.5, dwell: 15 }),
  // Clippers in the tea and wool trades (1845-1890), up to the docks.
  { type: 'clipper', model: model('clipper'), on: 'sea', n: 2, from: 1845, to: 1890, speed: 0.7, off: 7, dwell: 70 },
  // Paddle steamers: the Gravesend and Margate boats from the Pool (1815), the "penny steamers" on the river through London.
  { type: 'paddle', model: model('paddle'), on: 'sea', n: 3, from: 1815.5, to: 1966, speed: 0.9, off: 6, dwell: 40 },
  { type: 'paddle', model: model('paddle'), on: 'reach', n: 5, from: 1832, to: 1905, speed: 0.8, off: 4, dwell: 30 },
  // Ocean steamers to the Pool and the docks (1840s-1960s), the freighters after them until the docks closed (1981).
  { type: 'steamer', on: 'sea', n: 4, from: 1850, to: 1960, speed: 0.8, off: 7, dwell: 50 },
  { type: 'cargo', on: 'lower', n: 3, from: 1946, to: 1982, speed: 0.9, off: 9, dwell: 60 },
  // Tugs and their strings of lighters, the Pool's working boats (1830s-1980s), and the flat-iron colliers to the power stations upriver.
  { type: 'tug', model: model('tug'), on: 'pool', n: 4, from: 1835, to: 1965, speed: 0.6, off: 3, dwell: 30 },
  { type: 'tugD', model: model('tugD'), on: 'pool', n: 3, from: 1955, to: 1e4, speed: 0.6, off: 3, dwell: 40 },
  { type: 'lighter', model: model('lighter'), on: 'city', n: 8, from: 1700, to: 1985, speed: 0.25, off: 4, dwell: 60 },
  { type: 'lighter', model: model('lighter'), on: 'pool', n: 6, from: 1750, to: 1985, speed: 0.25, off: 5, dwell: 80 },
  { type: 'tug', model: model('tug'), on: 'city', n: 3, from: 1850, to: 1965, speed: 0.5, off: 3, dwell: 40 },
  { type: 'tugD', model: model('tugD'), on: 'city', n: 2, from: 1960, to: 1e4, speed: 0.5, off: 3, dwell: 50 },
  { type: 'steamer', on: 'pool', n: 3, from: 1850, to: 1960, speed: 0.6, off: 6, dwell: 80 },
  { type: 'flatiron', model: model('flatiron'), on: 'clipper', n: 2, from: 1925, to: 1983, speed: 0.6, off: 4, dwell: 60 },
  // Sightseeing boats (from the 1950s), the Thames Clippers' catamarans (1999), and the occasional visiting cruise ship and coaster today.
  { type: 'tourboat', model: model('tourboat'), on: 'reach', n: 4, from: 1950, to: 1e4, speed: 0.6, off: 4, dwell: 40 },
  { type: 'tourboat', model: model('tourboat'), on: 'upper', n: 1, from: 1955, to: 1e4, speed: 0.5, off: 2, dwell: 40 },
  { type: 'clipperCat', model: model('clipperCat'), on: 'clipper', n: 4, from: 1999.5, to: 1e4, speed: 1.4, off: 4, dwell: 30 },
  { type: 'cargo', on: 'lower', n: 1, from: 1982, to: 1e4, speed: 0.8, off: 8, dwell: 90 },
];

export const transportConfig: CityTransport = {
  kinds: {
    // The Underground in the open: drawn on ballast like any railway (rail.json marks its tunnels), painted as the Underground.
    subway: 'commuter',
    underground: 'commuter',
    dlr: 'commuter',
    mainline: 'mainline',
    commuter: 'commuter',
    highspeed: 'highspeed',
    tram: 'tram',
    cablecar: 'cablecar',
  },
  livery,
  // The brick viaducts of the railway age (the Greenwich viaduct of 1836, the City lines of the 1860s); steel and concrete after.
  brickUntil: 1900,
  airports: [
    { name: 'Croydon', opened: 1920.25, runways: CROYDON, traffic: [[1920.25, 1], [1928, 2], [WAR[0], 0], [WAR[1], 1], [1955, 1]], side: 1 },
    { name: 'Heathrow', opened: 1946.41, runways: HEATHROW, extra: HEATHROW_EXTRA, traffic: [[1946.41, 1], [1952, 2], [1958, 3], [1966, 5], [1980, 6], [2000, 8]], side: 1 },
    { name: 'London City', opened: 1987.82, runways: CITY_AIRPORT, traffic: [[1987.82, 1], [2005, 2]], side: -1 },
  ],
  rivers: Object.entries(R).map(([id, line]) => ({ id, match: /(?!)/, fallback: line })),
  fleet: FLEET,
};

/** The same, under the name the other cities use. */
export const LONDON_TRANSPORT = transportConfig;

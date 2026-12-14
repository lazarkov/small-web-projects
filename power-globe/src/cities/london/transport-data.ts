import type { RunwayEra, LL } from '../../city/layers/transport-data';

/**
 * London's transport data (CityConfig.transport and transport-extra.ts):
 * the Thames's centre line from Richmond to the edge of the map (OSM's
 * river line, as land.json draws it) and its reaches; the ferries; the
 * airports - Croydon (1920-59), Heathrow (1946), London City (1987) - by
 * runway era; the cable car across the river (2012); the years each
 * enclosed dock worked; the frosts that froze the river.
 */

/** The Thames from Richmond (west) to the edge of the map below Erith (east), mid-river. */
export const THAMES: LL[] = [[-0.33056, 51.44170], [-0.32908, 51.44319], [-0.32816, 51.44368], [-0.32040, 51.44588], [-0.31554, 51.44643], [-0.30833, 51.44808], [-0.30544, 51.44947], [-0.30383, 51.45103], [-0.30325, 51.45264], [-0.30388, 51.45439], [-0.30608, 51.45681], [-0.30806, 51.45816], [-0.31392, 51.46032], [-0.32003, 51.46416], [-0.32080, 51.46539], [-0.31996, 51.46703], [-0.31971, 51.46856], [-0.31878, 51.47085], [-0.31733, 51.47159], [-0.31127, 51.47357], [-0.30720, 51.47541], [-0.30567, 51.47666], [-0.30438, 51.47841], [-0.30275, 51.47995], [-0.29912, 51.48288], [-0.29514, 51.48538], [-0.29165, 51.48641], [-0.28816, 51.48701], [-0.28613, 51.48681], [-0.28384, 51.48624], [-0.28272, 51.48572], [-0.28194, 51.48494], [-0.27917, 51.48382], [-0.27716, 51.48222], [-0.27630, 51.48119], [-0.27407, 51.47695], [-0.27209, 51.47472], [-0.27010, 51.47322], [-0.26712, 51.47177], [-0.26555, 51.47131], [-0.26297, 51.47088], [-0.25971, 51.47086], [-0.25729, 51.47126], [-0.25479, 51.47220], [-0.25336, 51.47313], [-0.25190, 51.47476], [-0.25071, 51.47723], [-0.25024, 51.48251], [-0.24943, 51.48402], [-0.24814, 51.48525], [-0.24470, 51.48703], [-0.24265, 51.48842], [-0.24050, 51.48924], [-0.23741, 51.48968], [-0.23363, 51.48952], [-0.23028, 51.48811], [-0.22729, 51.48565], [-0.22571, 51.48211], [-0.22563, 51.47756], [-0.22507, 51.47584], [-0.22176, 51.47233], [-0.21895, 51.47001], [-0.21639, 51.46836], [-0.21164, 51.46645], [-0.20387, 51.46451], [-0.20102, 51.46415], [-0.19519, 51.46390], [-0.19041, 51.46428], [-0.18552, 51.46584], [-0.18289, 51.46753], [-0.18153, 51.46918], [-0.17902, 51.47342], [-0.17764, 51.47680], [-0.17776, 51.47758], [-0.17523, 51.47998], [-0.17228, 51.48134], [-0.16801, 51.48219], [-0.15002, 51.48453], [-0.14625, 51.48461], [-0.14039, 51.48386], [-0.13756, 51.48386], [-0.13286, 51.48468], [-0.12936, 51.48596], [-0.12676, 51.48800], [-0.12404, 51.49119], [-0.12259, 51.49553], [-0.12126, 51.50422], [-0.12069, 51.50586], [-0.11924, 51.50742], [-0.11781, 51.50840], [-0.11496, 51.50931], [-0.11107, 51.50980], [-0.10361, 51.50985], [-0.09573, 51.50928], [-0.09193, 51.50836], [-0.08192, 51.50719], [-0.07350, 51.50505], [-0.07072, 51.50388], [-0.06579, 51.50245], [-0.06046, 51.50168], [-0.05785, 51.50195], [-0.05487, 51.50279], [-0.04550, 51.50793], [-0.04393, 51.50837], [-0.03962, 51.50863], [-0.03417, 51.50759], [-0.03150, 51.50644], [-0.03036, 51.50542], [-0.02966, 51.50406], [-0.02937, 51.50269], [-0.03002, 51.49841], [-0.03014, 51.49467], [-0.02982, 51.49303], [-0.02785, 51.49005], [-0.02469, 51.48748], [-0.02108, 51.48577], [-0.01765, 51.48477], [-0.01337, 51.48452], [-0.01060, 51.48474], [-0.00575, 51.48581], [-0.00390, 51.48661], [-0.00218, 51.48768], [-0.00078, 51.48932], [-0.00045, 51.49091], [-0.00083, 51.49266], [-0.00453, 51.49834], [-0.00509, 51.50012], [-0.00504, 51.50146], [-0.00433, 51.50324], [-0.00277, 51.50494], [-0.00132, 51.50587], [0.00048, 51.50650], [0.00270, 51.50677], [0.00418, 51.50670], [0.00760, 51.50551], [0.00992, 51.50408], [0.01622, 51.49881], [0.01919, 51.49736], [0.02192, 51.49652], [0.02401, 51.49615], [0.02905, 51.49609], [0.03494, 51.49682], [0.04419, 51.49737], [0.04951, 51.49717], [0.05863, 51.49643], [0.06619, 51.49677], [0.07319, 51.49786], [0.07486, 51.49838], [0.07710, 51.49949], [0.08027, 51.50216], [0.08495, 51.50749], [0.08805, 51.50968], [0.09095, 51.51099], [0.09400, 51.51155], [0.09971, 51.51190], [0.10819, 51.51156], [0.11659, 51.51314], [0.12110, 51.51459], [0.12440, 51.51532], [0.12823, 51.51554], [0.13270, 51.51521], [0.13904, 51.51377], [0.14809, 51.51037], [0.15326, 51.50925], [0.16173, 51.50845], [0.16691, 51.50693], [0.16990, 51.50557], [0.17300, 51.50329], [0.17495, 51.50115], [0.17689, 51.49704], [0.17835, 51.49184], [0.18055, 51.48828], [0.18333, 51.48623], [0.18727, 51.48465], [0.19197, 51.48415], [0.19631, 51.48421], [0.19928, 51.48442], [0.20770, 51.48570], [0.21031, 51.48588], [0.21382, 51.48563], [0.21718, 51.48491], [0.22574, 51.48133], [0.24078, 51.47248], [0.24520, 51.47019], [0.25275, 51.46687], [0.26201, 51.46342], [0.27047, 51.45919], [0.27342, 51.45817], [0.27602, 51.45763], [0.28287, 51.45755], [0.28429, 51.45777], [0.28724, 51.45870], [0.29046, 51.46054], [0.29939, 51.46687], [0.30400, 51.46952], [0.30784, 51.47002], [0.31072, 51.47013], [0.31339, 51.47011], [0.31544, 51.46976], [0.31972, 51.46822], [0.32321, 51.46558], [0.32712, 51.46111], [0.33284, 51.45283], [0.33482, 51.45166], [0.34000, 51.44987]];

/** The nearest point of THAMES to p. */
function nearest(p: LL): number {
  let bi = 0;
  let bd = Infinity;
  THAMES.forEach(([x, y], i) => {
    const d = ((x - p[0]) * 0.62) ** 2 + (y - p[1]) ** 2;
    if (d < bd) {
      bd = d;
      bi = i;
    }
  });
  return bi;
}

/** The river between two places, in the order given (a route sails from a to b and back). */
function reach(a: LL, b: LL): LL[] {
  const i = nearest(a);
  const j = nearest(b);
  const s = THAMES.slice(Math.min(i, j), Math.max(i, j) + 1);
  return i <= j ? s : s.reverse();
}

// Places along the river (mid-river).
const RICHMOND: LL = [-0.3306, 51.4417];
const PUTNEY: LL = [-0.2164, 51.4684];
const CHELSEA: LL = [-0.168, 51.4822];
const VAUXHALL: LL = [-0.1268, 51.488];
const WESTMINSTER: LL = [-0.1213, 51.5042];
const BLACKFRIARS: LL = [-0.1036, 51.5099];
const LONDON_BRIDGE: LL = [-0.0880, 51.5080];
const POOL: LL = [-0.0790, 51.5065];
const LIMEHOUSE: LL = [-0.0342, 51.5076];
const GREENWICH: LL = [-0.0058, 51.4858];
const BLACKWALL: LL = [0.0099, 51.5041];
const WOOLWICH: LL = [0.0662, 51.4968];
const EAST: LL = [0.34, 51.4499];

/**
 * The reaches the ships use (CityConfig.transport.rivers' fallbacks; no
 * land.json river matches, so these are the routes):
 *  - sea: from the edge of the map up to the Pool of London below London Bridge (sea-going ships, every age);
 *  - pool: Greenwich to the Pool (colliers, lighters, tugs, barges);
 *  - city: Westminster to the Tower, through the bridge (wherries, barges, steamboats; the river's busy street);
 *  - upper: Richmond to Westminster (wherries, barges, pleasure boats);
 *  - reach: Putney to Greenwich (passenger steamers, sightseeing boats, the Thames Clippers);
 *  - lower: the edge of the map to Woolwich (big ships of today, turning off the Royal Docks).
 */
export const REACHES: Record<string, LL[]> = {
  sea: reach(EAST, POOL),
  pool: reach(GREENWICH, POOL),
  city: reach(WESTMINSTER, POOL),
  upper: reach(RICHMOND, WESTMINSTER),
  inner: reach(CHELSEA, LONDON_BRIDGE),
  reach: reach(PUTNEY, GREENWICH),
  clipper: reach(VAUXHALL, WOOLWICH),
  lower: reach(EAST, WOOLWICH),
  blackwall: reach(EAST, BLACKWALL),
  limehouse: reach(LIMEHOUSE, BLACKFRIARS),
};

/** Where the river froze over (the frost fairs): years when nothing sails above the bridge. */
export const FROSTS: [number, number][] = [
  [1608.0, 1608.12],
  [1683.92, 1684.16], // the Great Frost: the river frozen for two months, the fair of January 1684
  [1715.95, 1716.12],
  [1739.97, 1740.15],
  [1788.98, 1789.05],
  [1814.07, 1814.12], // the last frost fair, February 1814
];

/** Year ranges [from, to) with the frosts cut out. */
export function thawed(from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  let a = from;
  for (const [f0, f1] of FROSTS) {
    if (f1 <= a || f0 >= to) continue;
    if (f0 > a) out.push([a, f0]);
    a = Math.max(a, f1);
  }
  if (a < to) out.push([a, to]);
  return out;
}

/** The longitude of Old London Bridge (1209-1831) and of Rennie's bridge after it: big ships stop below. */
export const BRIDGE_LON = -0.0877;

// ------------------------------------------------------------------ ferries

export interface FerryRoute {
  name: string;
  /** Slip to slip, [lon, lat]. */
  route: LL[];
  /** [from, to, model] - what runs on it when. */
  eras: [number, number, string][];
  n: number;
  /** Units per second. */
  speed: number;
  /** Seconds at each slip. */
  dwell: number;
}

/**
 * Ferries across the river: the Woolwich ferry (a ferry here since the 14th
 * century; the free ferry from 23 March 1889 - paddle steamers to 1963, the
 * diesel ferries of 1963-2018, the Ben Woollacott and Dame Vera Lynn from
 * 2018); the Lambeth horse ferry (1513 - Westminster Bridge, 1750); the
 * Greenwich ferry to the Isle of Dogs; the Rotherhithe-Canary Wharf ferry
 * (from 1997).
 */
export const FERRIES: FerryRoute[] = [
  { name: 'Woolwich Ferry', route: [[0.0648, 51.4938], [0.0641, 51.4956], [0.0633, 51.4977]], eras: [[1308, 1889.22, 'horseferry'], [1889.22, 1963.3, 'paddleFerry'], [1963.3, 2018.8, 'woolwichFerry'], [2018.8, 1e4, 'woolwichFerry']], n: 2, speed: 0.35, dwell: 40 },
  { name: 'Horseferry', route: [[-0.1208, 51.4953], [-0.1229, 51.4955], [-0.1250, 51.4957]], eras: [[1513, 1750.88, 'horseferry']], n: 1, speed: 0.25, dwell: 50 },
  { name: 'Greenwich ferry', route: [[-0.0094, 51.4842], [-0.0094, 51.4855], [-0.0096, 51.4868]], eras: [[1676, 1902.6, 'wherryFerry']], n: 1, speed: 0.25, dwell: 40 },
  { name: 'Rotherhithe ferry', route: [[-0.0361, 51.5053], [-0.0338, 51.5068], [-0.0318, 51.5079]], eras: [[1997.5, 1e4, 'clipperCat']], n: 1, speed: 0.4, dwell: 40 },
];

/**
 * The watermen's stairs: crossing places where wherries took fares over the
 * river ([north stairs, south stairs]), from Westminster to the Tower -
 * thousands of watermen until the bridges and steamboats of the 19th century.
 */
export const STAIRS: [LL, LL][] = [
  [[-0.1238, 51.5030], [-0.1190, 51.5025]], // Westminster Stairs - Lambeth Marsh
  [[-0.1215, 51.5085], [-0.1175, 51.5060]], // Whitehall / Hungerford - the Narrow Wall
  [[-0.1140, 51.5104], [-0.1110, 51.5080]], // Savoy Stairs
  [[-0.1083, 51.5113], [-0.1058, 51.5085]], // Temple Stairs
  [[-0.1012, 51.5110], [-0.1005, 51.5085]], // Paul's Wharf - Bankside
  [[-0.0938, 51.5098], [-0.0952, 51.5075]], // Three Cranes - Bankside
  [[-0.0812, 51.5083], [-0.0806, 51.5053]], // Tower Stairs - St Olave's (below the bridge)
  [[-0.0560, 51.5060], [-0.0545, 51.5030]], // Wapping Old Stairs - Rotherhithe
];

// ------------------------------------------------------------------ the docks

/**
 * The enclosed docks (dug: reclaim.json) and the year each stopped working
 * as a port: the East India Docks 1967, St Katharine 1968, the London Docks
 * 1969, the Surrey Docks 1970, the West India and Millwall Docks 1980, the
 * Royal Docks 1981. St Katharine became a marina in 1973, and yachts lie in
 * the old basins from then.
 */
export const DOCK_CLOSED: [RegExp, number][] = [
  [/East India/, 1967],
  [/St Katharine/, 1968],
  [/London Docks|Hermitage|Shadwell/, 1969],
  [/Surrey|Greenland|Howland|Canada Dock|South Dock \(Surrey/, 1970],
  [/Regent's Canal Dock/, 1969],
  [/West India|Blackwall Basin|Poplar|Millwall|South Dock \(West India/, 1980],
  [/Royal|King George/, 1981],
];
/** Marinas in the old docks: [name pattern, from]. */
export const MARINAS: [RegExp, number][] = [
  [/St Katharine/, 1973],
  [/Regent's Canal Dock/, 1990],
  [/South Dock \(Surrey/, 1990],
];
/** Fallback dock basins while reclaim.json lacks them: [name, dug, ring]. */
export const DOCKS_FALLBACK: { name: string; dug: number; water: LL[] }[] = [
  { name: 'West India Docks, Import Dock', dug: 1802, water: [[-0.0241, 51.5073], [-0.0129, 51.5059], [-0.0121, 51.5046], [-0.0244, 51.5063]] },
  { name: 'Royal Victoria Dock', dug: 1855, water: [[0.0172, 51.5078], [0.0395, 51.5072], [0.0395, 51.5055], [0.0172, 51.5059]] },
];

/** HMS Belfast, moored off the Tower since 21 October 1971 (a museum ship): bow upstream, [lon, lat]. */
export const BELFAST = { at: [-0.0813, 51.5066] as LL, toward: [-0.0860, 51.5074] as LL, from: 1971.8 };

// ------------------------------------------------------------------ the cable car

/**
 * The cable car across the river (the Emirates Air Line, opened 28 June
 * 2012): Greenwich Peninsula terminal, the south tower (86.5 m), the north
 * tower (90 m), Royal Victoria Dock terminal (as rail.json's line); cable
 * heights in metres at each.
 */
export const CABLE_CAR: LL[] = [[0.00838, 51.49988], [0.01206, 51.50279], [0.01617, 51.50581], [0.01858, 51.50774]];
export const CABLE_H = [14, 86, 90, 14];
export const CABLE_OPEN = 2012.49;
/** The towers rose from the summer of 2011. */
export const CABLE_BUILD = 2011.6;

// ------------------------------------------------------------------ airports

/**
 * Heathrow (London Airport from 31 May 1946): the westerly runways, landings
 * from the east over London - 27R on the first runway (1946), 27L and 27R
 * from 1955 (arrivals on one, departures on the other).
 */
export const HEATHROW: RunwayEra[] = [
  { from: 1946.41, to: 1955, arrive: [[-0.4430, 51.4776], [-0.4859, 51.4775]], depart: [[-0.4430, 51.4776], [-0.4859, 51.4775]], width: 4.5 },
  { from: 1955, to: 1e4, arrive: [[-0.4332, 51.4776], [-0.4859, 51.4775]], depart: [[-0.4339, 51.4648], [-0.4831, 51.4647]], width: 5 },
];
/** The cross runways of the 1940s-50s layout (no flights of their own). */
export const HEATHROW_EXTRA = [
  { a: [-0.4700, 51.4850] as LL, b: [-0.4450, 51.4620] as LL, width: 4, from: 1947, to: 1990 },
  { a: [-0.4800, 51.4640] as LL, b: [-0.4520, 51.4850] as LL, width: 4, from: 1947, to: 1970 },
];
/** Croydon Airport (1920 - 30 September 1959): London's first airport, a grass field; take-offs to the south-west. */
export const CROYDON: RunwayEra[] = [{ from: 1920.25, to: 1959.75, arrive: [[-0.1105, 51.3602], [-0.1235, 51.3538]], depart: [[-0.1105, 51.3602], [-0.1235, 51.3538]], width: 3.5 }];
/** London City Airport (26 October 1987) between the Royal Albert and King George V Docks; 1,199 m, lengthened to 1,508 m in 1992. */
export const CITY_AIRPORT: RunwayEra[] = [
  { from: 1987.82, to: 1992, arrive: [[0.0680, 51.5052], [0.0507, 51.5046]], depart: [[0.0680, 51.5052], [0.0507, 51.5046]], width: 3 },
  { from: 1992, to: 1e4, arrive: [[0.0690, 51.5052], [0.0473, 51.5045]], depart: [[0.0690, 51.5052], [0.0473, 51.5045]], width: 3 },
];

/** No civil flights at Croydon in the war (an RAF fighter station, 1939-46). */
export const WAR: [number, number] = [1939.68, 1946.1];

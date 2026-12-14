import type { LL, RailLine, RunwayEra } from '../../city/layers/transport-data';
import * as L from './transport-lines';

/**
 * New York's transport data: the els and streetcar lines gone from today's
 * map (drawn with rail.json, or alone until it exists), the harbour's
 * shipping lanes (the Ambrose Channel and the Narrows to the Hudson piers,
 * the East River, Red Hook, Port Newark and Elizabeth through the Kill van
 * Kull; the age of sail's routes to South Street and the North River
 * wharves; the Hudson upriver), the runways of Newark (1928), LaGuardia
 * (1939) and Idlewild / JFK (1948) as OpenStreetMap maps them, and the routes
 * of the fleets that came in: the English frigates of 1664, the British
 * fleet of 1776-83, the Erie Canal flotilla of 1825, the harbour full of
 * boats at Liberty's unveiling in 1886. [lon, lat] everywhere.
 *
 * Dates: the els - Ninth Avenue 1868 (Charles Harvey's cable test over
 * Greenwich Street) to 1940; Sixth Avenue 1878-1938; Third Avenue 1878-1955
 * in Manhattan, its Bronx line 1886-1973; Second Avenue 1880-1942; Brooklyn's
 * Fulton Street el 1888-1940 (east of Rockaway Avenue to 1956), Myrtle Avenue
 * el 1888-1969. The West Side elevated freight line (the High Line) 1934-1980.
 * Streetcars from the New York and Harlem's horsecars of 1832 to the last
 * Manhattan lines of 1946-47 and Brooklyn's to the 1950s.
 */

/** Split a line at the vertex nearest `at`: [up to it, from it]. */
function splitAt(line: LL[], at: LL): [LL[], LL[]] {
  let best = 0;
  let bd = Infinity;
  line.forEach(([lon, lat], i) => {
    const d = Math.hypot((lon - at[0]) * 0.76, lat - at[1]);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return [line.slice(0, best + 1), line.slice(best)];
}

const el = (name: string, line: LL[], opened: number, closed: number): RailLine => ({ name, kind: 'el', opened, closed, color: null, elevated: true, line });
const car = (name: string, line: LL[], opened: number, closed: number): RailLine => ({ name, kind: 'streetcar', opened, closed, color: null, elevated: false, line });

const SOUTH_FERRY: LL[] = [[-74.0128, 40.7014], [-74.0138, 40.7031], [-74.0146, 40.7044]];

const [NINTH_LOW, NINTH_HIGH] = splitAt(L.NINTH_N, [-73.98478, 40.76919]); // 59th Street
const [NINTH_A, NINTH_B] = splitAt(NINTH_LOW, [-73.99815, 40.75087]); // 30th Street
const [THIRD_LOW, THIRD_HIGH] = splitAt(L.THIRD, [-73.97445, 40.75077]); // 42nd Street
const [THIRD_BX_A, THIRD_BX_B] = splitAt(L.THIRD_BX, [-73.9178, 40.8162]); // 149th Street (the Hub)
const [THIRD_BX_B1, THIRD_BX_C] = splitAt(THIRD_BX_B, [-73.8975, 40.8475]); // Tremont Avenue
const [FULTON_A, FULTON_REST] = splitAt(L.FULTON_BK, [-73.9506, 40.6804]); // Nostrand Avenue
const [FULTON_B, FULTON_C] = splitAt(FULTON_REST, [-73.9119, 40.6784]); // Rockaway Avenue
const [HIGH_GANS, HIGH_REST] = [L.HIGH_LINE_S, L.HIGH_LINE];

/** The els: iron viaducts over the avenues, steam until 1902-03, then electric. */
export const ELS: RailLine[] = [
  el('Ninth Avenue El', L.NINTH_S, 1868.5, 1940.45),
  el('Ninth Avenue El', L.NINTH_M, 1870.3, 1940.45),
  el('Ninth Avenue El', NINTH_A, 1870.3, 1940.45),
  el('Ninth Avenue El', NINTH_B, 1876.5, 1940.45),
  el('Ninth Avenue El', NINTH_HIGH, 1879.5, 1940.45),
  el('Sixth Avenue El', [...SOUTH_FERRY, [-74.015, 40.7055], ...L.SIXTH], 1878.4, 1938.92),
  el('Third Avenue El', THIRD_LOW, 1878.6, 1955.36),
  el('Third Avenue El', THIRD_HIGH, 1878.95, 1955.36),
  el('Third Avenue El (Bronx)', THIRD_BX_A, 1886.5, 1973.3),
  el('Third Avenue El (Bronx)', THIRD_BX_B1, 1891.4, 1973.3),
  el('Third Avenue El (Bronx)', THIRD_BX_C, 1901.5, 1973.3),
  el('Second Avenue El', L.SECOND, 1880.6, 1942.45),
  el('Fulton Street El', FULTON_A, 1888.3, 1940.4),
  el('Fulton Street El', FULTON_B, 1889.0, 1940.4),
  el('Fulton Street El', FULTON_C, 1889.0, 1956.3),
  el('Myrtle Avenue El', L.MYRTLE, 1888.3, 1969.76),
];

/** The West Side elevated freight line over the Meatpacking District and Chelsea (1934): its south end to St. John's Park came down in 1960, the last train ran in 1980. */
export const FREIGHT: RailLine[] = [
  { name: 'West Side Line (High Line)', kind: 'freight', opened: 1934.5, closed: 1960.5, color: null, elevated: true, line: HIGH_GANS },
  { name: 'West Side Line (High Line)', kind: 'freight', opened: 1934.5, closed: 1980.9, color: null, elevated: true, line: HIGH_REST },
];

/** Streetcar lines (horse, then cable on Broadway, Lexington and Third Avenue, then electric), centre lines. */
export const STREETCARS: RailLine[] = [
  car('New York and Harlem horsecar', [[-73.9935, 40.7222], [-73.9921, 40.7255], [-73.9908, 40.7285], [-73.9903, 40.7310], [-73.9897, 40.7345]], 1832.9, 1898),
  car('Broadway line', L.BROADWAY, 1885.2, 1936.4),
  car('Sixth Avenue line', L.SIXTH_AVE, 1852, 1936.2),
  car('Seventh Avenue line', L.SEVENTH, 1864, 1936.2),
  car('Eighth Avenue line', L.EIGHTH, 1852, 1935.9),
  car('Madison Avenue line', L.MADISON, 1870, 1935.6),
  car('Lexington Avenue line', L.LEX, 1895.3, 1936.2),
  car('Third Avenue line', L.THIRD_AVE, 1853.5, 1947.6),
  car('Second Avenue line', L.SECOND_AVE, 1853, 1933.5),
  car('42nd Street crosstown', L.ST42, 1870, 1946.7),
  car('23rd Street crosstown', L.ST23, 1872, 1936.2),
  car('125th Street crosstown', L.ST125, 1885, 1947),
  car('Flatbush Avenue line', L.FLATBUSH, 1860, 1951.3),
];

/** Lines gone from today's map that rail.json does not carry (it has the els): drawn along with it. */
export const HISTORIC_RAIL: RailLine[] = [...FREIGHT, ...STREETCARS];

// --- The harbour --------------------------------------------------------------

/** In from the sea: the Ambrose Channel, the Lower Bay, the Narrows. */
const SEA: LL[] = [[-73.87, 40.452], [-73.93, 40.49], [-73.985, 40.53], [-74.025, 40.567], [-74.044, 40.6], [-74.05, 40.625]];

/** Shipping lanes, offshore to port (clipped at today's land). Order matters: the fleet picks by index. */
export const LANES: LL[][] = [
  // 0: the Hudson piers - the liners at Chelsea (1910) and the Luxury Liner Row (W 44th-54th Streets).
  [...SEA, [-74.048, 40.65], [-74.04, 40.675], [-74.027, 40.695], [-74.021, 40.71], [-74.017, 40.725], [-74.0125, 40.742], [-74.0085, 40.758], [-74.004, 40.771]],
  // 1: the East River, past the Battery and under the bridges to the Navy Yard.
  [...SEA, [-74.046, 40.65], [-74.033, 40.672], [-74.018, 40.69], [-74.0065, 40.6985], [-73.9975, 40.7055], [-73.987, 40.7085], [-73.976, 40.7115]],
  // 2: Port Newark and Port Elizabeth, through the Kill van Kull and Newark Bay.
  [...SEA, [-74.058, 40.638], [-74.072, 40.6455], [-74.09, 40.6465], [-74.11, 40.6448], [-74.13, 40.6458], [-74.145, 40.652], [-74.15, 40.664], [-74.148, 40.676]],
  // 3: Red Hook and the Brooklyn piers.
  [...SEA, [-74.042, 40.65], [-74.03, 40.665], [-74.021, 40.676]],
  // 4: up the Hudson, past the Palisades (river steamboats, sloops, barges).
  [[-74.025, 40.695], [-74.02, 40.712], [-74.0155, 40.73], [-74.0105, 40.75], [-74.002, 40.772], [-73.991, 40.795], [-73.976, 40.82], [-73.962, 40.845], [-73.947, 40.875], [-73.932, 40.905], [-73.92, 40.935], [-73.91, 40.975]],
  // 5: the Upper Bay anchorage off Bayonne and Staten Island (cargo, tankers).
  [...SEA, [-74.055, 40.645], [-74.06, 40.66], [-74.055, 40.672]],
];

/** The age of sail: to the old East River wharves at South Street and the North River's at the Battery. */
export const OLD_LANES: LL[][] = [
  [...SEA, [-74.045, 40.645], [-74.034, 40.67], [-74.02, 40.69], [-74.008, 40.699], [-74.0005, 40.7048], [-73.996, 40.707]],
  [...SEA, [-74.047, 40.65], [-74.038, 40.675], [-74.027, 40.693], [-74.02, 40.705], [-74.0165, 40.716]],
  // Up the Hudson (sloops, then steamboats).
  [[-74.022, 40.698], [-74.019, 40.712], [-74.0155, 40.73], [-74.0105, 40.75], [-74.002, 40.772], [-73.991, 40.795], [-73.976, 40.82], [-73.962, 40.845], [-73.947, 40.875], [-73.932, 40.905], [-73.92, 40.935], [-73.91, 40.975]],
  // Through the Narrows to the Gravesend Bay anchorage and out again.
  [...SEA.slice(0, 4), [-74.02, 40.59], [-74.012, 40.6]],
];

/** Squadrons' routes: in through the Narrows to their anchorage. */
export const ENGLISH_1664: LL[] = [...SEA, [-74.045, 40.65], [-74.035, 40.67], [-74.026, 40.682], [-74.022, 40.688]];
export const BRITISH_1776: LL[] = [...SEA.slice(0, 5), [-74.052, 40.618], [-74.06, 40.632], [-74.062, 40.646], [-74.058, 40.66], [-74.05, 40.672], [-74.042, 40.683]];
export const ERIE_1825: LL[] = [[-73.995, 40.84], [-74.0, 40.81], [-74.008, 40.78], [-74.014, 40.755], [-74.018, 40.735], [-74.021, 40.715], [-74.022, 40.703], [-74.025, 40.695]];
export const LIBERTY_1886: LL[] = [...SEA, [-74.05, 40.65], [-74.046, 40.668], [-74.04, 40.679], [-74.034, 40.6865], [-74.03, 40.694]];

// --- The airports ---------------------------------------------------------------

/** Newark (1928): runway 4R/22L landings from the north-east, 4L/22R take-offs (OSM). */
export const EWR: RunwayEra[] = [
  { from: 1928.8, to: 1952, arrive: [[-74.1625, 40.6955], [-74.1735, 40.678]], depart: [[-74.1625, 40.6955], [-74.1735, 40.678]], width: 3 },
  { from: 1952, to: 1970, arrive: [[-74.15854, 40.7023], [-74.17426, 40.67758]], depart: [[-74.15854, 40.7023], [-74.17426, 40.67758]], width: 4.6 },
  { from: 1970, to: 1e4, arrive: [[-74.15854, 40.7023], [-74.17426, 40.67758]], depart: [[-74.16177, 40.7032], [-74.17944, 40.67538]], width: 4.6 },
];
export const EWR_EXTRA = [
  { a: [-74.15655, 40.70121] as LL, b: [-74.1807, 40.7028] as LL, width: 4.6, from: 1952 },
];

/** LaGuardia (1939): runway 22 landings over Flushing Bay, 13 take-offs (OSM). */
export const LGA: RunwayEra[] = [
  { from: 1939.9, to: 1966, arrive: [[-73.8727, 40.7832], [-73.8834, 40.7702]], depart: [[-73.8771, 40.7816], [-73.8602, 40.7735]], width: 4.6 },
  { from: 1966, to: 1e4, arrive: [[-73.87068, 40.78544], [-73.88412, 40.76917]], depart: [[-73.87852, 40.7823], [-73.85711, 40.77208]], width: 4.6 },
];

/** Idlewild (1948), JFK from 1963: the Canarsie approach onto 13L, take-offs from 13R (OSM). */
export const JFK: RunwayEra[] = [
  { from: 1948.5, to: 1e4, arrive: [[-73.79024, 40.65777], [-73.75927, 40.64373]], depart: [[-73.81671, 40.64837], [-73.77178, 40.628]], width: 6.1 },
];
export const JFK_EXTRA = [
  { a: [-73.78558, 40.62203] as LL, b: [-73.76332, 40.65051] as LL, width: 6.1, from: 1948.5 },
  { a: [-73.77035, 40.62544] as LL, b: [-73.75487, 40.64524] as LL, width: 6.1, from: 1948.5 },
];

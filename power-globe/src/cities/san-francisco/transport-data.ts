import type { LL, RunwayEra } from '../../city/layers/transport-data';

/**
 * San Francisco's transport data, [lon, lat] everywhere: the shipping lanes
 * in through the Golden Gate (to the Embarcadero's finger piers, China Basin
 * and Mission Bay, Hunters Point, the Oakland outer harbour and the estuary,
 * Richmond, and down from the Carquinez Strait - the river steamers to
 * Sacramento and Stockton); the age of sail's routes to Yerba Buena Cove and
 * Sausalito's whalers' anchorage; the ferry routes from the foot of Market
 * Street (the Ferry Building, 1898; its wooden ferry house before); the
 * runways of San Francisco (Mills Field, 1927) and Oakland (1927) airports;
 * the Gold Rush anchorage, and the Pan Am Clippers' water runways off Alameda
 * and Treasure Island. Routes run from offshore (start) to port (end); the
 * transport layer clips them where they meet the land.
 *
 * Dates (general history): the Oakland ferry of the San Francisco & Oakland
 * Railroad (1863) and the Central Pacific's Oakland Long Wharf (1869) and Mole
 * (1882), the last Southern Pacific ferry from the Oakland Mole (1958); the
 * Alameda ferries (1864, the South Pacific Coast's Alameda Mole 1884) to 1939;
 * the Key System's pier and ferries (1903-1939); the Sausalito ferries (1868)
 * and the Northwestern Pacific's to Sausalito and Tiburon (1884) until 1941;
 * the Golden Gate Ferry Company's auto ferries from the Hyde Street Pier
 * (1922-1941); Golden Gate Transit's ferries to Sausalito (1970) and Larkspur
 * (1976); the Alcatraz boats (the prison's launch 1934-1963, the tours from
 * 1973); the Oakland-Alameda ferry revived after the Loma Prieta earthquake
 * (1989).
 */

/** Off the Ferry Building's slips, at the foot of Market Street. */
export const FERRY_SLIPS: LL = [-122.3905, 37.7958];

/** In from the Pacific: the bar, the Golden Gate, inside the Gate off Fort Point. */
const GATE: LL[] = [[-122.62, 37.772], [-122.56, 37.785], [-122.515, 37.803], [-122.49, 37.812], [-122.475, 37.8135], [-122.455, 37.8135]];

/** Shipping lanes, offshore to port. */
export const LANES: LL[][] = [
  // 0 The Embarcadero's northern finger piers (Piers 15-45).
  [...GATE, [-122.43, 37.8145], [-122.41, 37.8125], [-122.398, 37.8075], [-122.392, 37.803]],
  // 1 South of the Bay Bridge: the southern piers, China Basin and Mission Bay.
  [...GATE, [-122.43, 37.8145], [-122.405, 37.8135], [-122.385, 37.803], [-122.381, 37.79], [-122.382, 37.777], [-122.385, 37.771]],
  // 2 The Oakland outer harbour (the container terminals from 1962).
  [...GATE, [-122.43, 37.8145], [-122.405, 37.812], [-122.38, 37.8015], [-122.355, 37.8015], [-122.335, 37.805], [-122.322, 37.808]],
  // 3 The Oakland estuary (the inner harbour, Alameda's shipyards).
  [...GATE, [-122.43, 37.8145], [-122.405, 37.812], [-122.38, 37.801], [-122.35, 37.797], [-122.325, 37.7955], [-122.31, 37.7965], [-122.297, 37.7975], [-122.285, 37.7955]],
  // 4 Islais Creek and Hunters Point (the dry docks; the naval shipyard 1940-1994).
  [...GATE, [-122.43, 37.8145], [-122.405, 37.8125], [-122.38, 37.802], [-122.374, 37.785], [-122.372, 37.765], [-122.366, 37.745], [-122.362, 37.73]],
  // 5 Richmond (the Standard Oil wharf, 1902; the Kaiser yards 1940-45).
  [...GATE, [-122.44, 37.82], [-122.415, 37.84], [-122.4, 37.87], [-122.395, 37.9], [-122.405, 37.92]],
  // 6 Down the bay from San Pablo Bay and the Carquinez Strait to the city's piers (the river boats).
  [[-122.37, 37.99], [-122.39, 37.95], [-122.395, 37.9], [-122.405, 37.86], [-122.408, 37.83], [-122.4, 37.812], [-122.393, 37.802]],
];

/** The age of sail: to Yerba Buena Cove (its old shore) and to the anchorage off Sausalito. */
export const OLD_LANES: LL[][] = [
  [...GATE, [-122.43, 37.8145], [-122.41, 37.8115], [-122.397, 37.802], [-122.392, 37.796], [-122.392, 37.79]],
  [...GATE, [-122.43, 37.815], [-122.405, 37.8135], [-122.388, 37.805], [-122.386, 37.795]],
  [...GATE.slice(0, 4), [-122.478, 37.83], [-122.475, 37.845], [-122.476, 37.856]],
  // Down from the Carquinez Strait: the river steamers and the schooners of the bay.
  [[-122.37, 37.99], [-122.39, 37.95], [-122.395, 37.9], [-122.405, 37.86], [-122.408, 37.83], [-122.4, 37.812], [-122.394, 37.8]],
];

/** A ferry route: its slips (from the first point to the last) and what ran on it when. */
export interface FerryRoute {
  name: string;
  route: LL[];
  /** [from, to, model]. */
  eras: [number, number, string][];
  /** Boats at once (halved on phones). */
  n: number;
  /** Units per second. */
  speed: number;
  /** Seconds at each slip. */
  dwell: number;
}

const FB = FERRY_SLIPS;

export const FERRIES: FerryRoute[] = [
  // The Oakland ferries: the SF & Oakland Railroad's (1863), the Central Pacific's to the Long Wharf (1869) and the Mole (1882), to 1958.
  { name: 'Oakland Mole', route: [FB, [-122.375, 37.801], [-122.355, 37.8035], [-122.341, 37.8063]], eras: [[1863.7, 1888, 'sidewheel'], [1888, 1958.55, 'bayFerry']], n: 3, speed: 1.1, dwell: 30 },
  // Alameda: the SF & Alameda (1864), the South Pacific Coast's Alameda Mole (1884), to 1939.
  { name: 'Alameda Mole', route: [FB, [-122.375, 37.797], [-122.35, 37.793], [-122.338, 37.7918]], eras: [[1864.6, 1888, 'sidewheel'], [1888, 1939.1, 'bayFerry']], n: 2, speed: 1.1, dwell: 30 },
  // The Key System's pier (1903-1939): orange-trimmed ferries to the trains.
  { name: 'Key System Pier', route: [FB, [-122.375, 37.803], [-122.36, 37.8115], [-122.343, 37.8192]], eras: [[1903.8, 1939.1, 'keyFerry']], n: 2, speed: 1.2, dwell: 25 },
  // Sausalito: the first steam ferries (1868), the North Pacific Coast's and Northwestern Pacific's to 1941; Golden Gate Transit from 1970.
  { name: 'Sausalito', route: [FB, [-122.4, 37.807], [-122.425, 37.8185], [-122.45, 37.831], [-122.466, 37.845], [-122.476, 37.8562]], eras: [[1868.3, 1890, 'sidewheel'], [1890, 1941.2, 'bayFerry'], [1970.6, 1998, 'ggFerry'], [1998, 1e4, 'catamaran']], n: 2, speed: 1.3, dwell: 30 },
  // The Golden Gate Ferry Company's car ferries, Hyde Street to Sausalito (1922-1941).
  { name: 'Hyde Street - Sausalito', route: [[-122.4215, 37.8095], [-122.44, 37.822], [-122.46, 37.836], [-122.474, 37.8545]], eras: [[1922.4, 1941.6, 'autoFerry']], n: 2, speed: 1.0, dwell: 30 },
  // Tiburon: the San Francisco & North Pacific's ferries (1884) to 1941; the Red and White Fleet's from 1962.
  { name: 'Tiburon', route: [FB, [-122.4, 37.808], [-122.42, 37.835], [-122.435, 37.857], [-122.448, 37.869]], eras: [[1884.4, 1941.2, 'bayFerry'], [1962, 1e4, 'smallFerry']], n: 1, speed: 1.2, dwell: 35 },
  // Larkspur (Golden Gate Transit, December 1976), round Angel Island's east side.
  { name: 'Larkspur', route: [FB, [-122.395, 37.81], [-122.405, 37.845], [-122.41, 37.885], [-122.43, 37.91], [-122.455, 37.925], [-122.48, 37.936], [-122.5, 37.944]], eras: [[1976.95, 1998, 'ggFerry'], [1998, 1e4, 'catamaran']], n: 2, speed: 1.7, dwell: 30 },
  // Alcatraz: the prison's launch from Fort Mason (1934-1963), the island's tours from Pier 41 / 33 (1973).
  { name: 'Alcatraz', route: [[-122.4045, 37.8095], [-122.412, 37.8175], [-122.4205, 37.8255]], eras: [[1934.6, 1963.25, 'launch'], [1973.8, 1e4, 'smallFerry']], n: 1, speed: 0.6, dwell: 50 },
  // The East Bay across the estuary: the Contra Costa ferry (1851-1869); the Oakland-Alameda ferry after the 1989 earthquake.
  { name: 'Oakland - Alameda', route: [FB, [-122.36, 37.797], [-122.345, 37.7955]], eras: [[1851, 1869, 'sidewheel'], [1989.8, 2000, 'ggFerry'], [2000, 1e4, 'catamaran']], n: 1, speed: 1.3, dwell: 30 },
];

/** The Gold Rush anchorage: where the abandoned ships lay (1849-1850s), searched for open water at runtime. */
export const ANCHORAGE: { box: [number, number, number, number]; step: number } = { box: [-122.404, 37.784, -122.378, 37.812], step: 0.0011 };

/**
 * San Francisco International (Mills Field, opened June 1927): a runway is
 * [threshold, far end]; landings come in over the bay from the east on 28L/R,
 * take-offs leave north on 1L/R. The bay-fill runways reached their length in 1956.
 */
const SFO_28R: [LL, LL] = [[-122.3571, 37.6132], [-122.3934, 37.6286]];
const SFO_1R: [LL, LL] = [[-122.3807, 37.6072], [-122.369, 37.6255]];
export const SFO: RunwayEra[] = [
  { from: 1927.45, to: 1937, arrive: [[-122.3755, 37.6205], [-122.3895, 37.6262]], depart: [[-122.3755, 37.6205], [-122.3895, 37.6262]], width: 2.5 },
  { from: 1937, to: 1956, arrive: [[-122.369, 37.6185], [-122.3934, 37.6286]], depart: [[-122.3825, 37.6105], [-122.3735, 37.625]], width: 4 },
  { from: 1956, to: 1e4, arrive: SFO_28R, depart: SFO_1R, width: 6 },
];
/** The parallel runways 28L and 1L, 230 m off the others. */
export const SFO_EXTRA = [
  { a: [-122.3583, 37.6114] as LL, b: [-122.3913, 37.6255] as LL, width: 6, from: 1956 },
  { a: [-122.383, 37.6082] as LL, b: [-122.3713, 37.6265] as LL, width: 5, from: 1956 },
];

/** Oakland (September 1927): the North Field on Bay Farm Island, then the South Field's long runway on bay fill (1962). */
export const OAK: RunwayEra[] = [
  { from: 1927.7, to: 1962, arrive: [[-122.2105, 37.7255], [-122.2275, 37.7322]], depart: [[-122.2105, 37.7255], [-122.2275, 37.7322]], width: 3 },
  { from: 1962, to: 1e4, arrive: [[-122.2105, 37.7005], [-122.2405, 37.7172]], depart: [[-122.2105, 37.7005], [-122.2405, 37.7172]], width: 6 },
];
export const OAK_EXTRA = [{ a: [-122.2105, 37.7255] as LL, b: [-122.2275, 37.7322] as LL, width: 3.5, from: 1962 }];

/**
 * The Pan Am Clippers' flying boats (the China Clipper's first transpacific
 * mail flight, 22 November 1935): from the Alameda base (1935-1939), then
 * Treasure Island (1939-1944). `run` is the take-off run on the water [start,
 * lift-off]; `out` the climb-out, [lon, lat, metres], west through the Gate.
 */
export const CLIPPER_BASES: { from: number; to: number; run: [LL, LL]; out: [number, number, number][] }[] = [
  {
    from: 1935.85, to: 1939.1, run: [[-122.345, 37.7805], [-122.372, 37.7845]],
    out: [[-122.383, 37.79, 60], [-122.388, 37.806, 160], [-122.405, 37.818, 230], [-122.44, 37.822, 300], [-122.478, 37.818, 330], [-122.53, 37.805, 450], [-122.62, 37.78, 600]],
  },
  {
    from: 1939.1, to: 1944.5, run: [[-122.381, 37.815], [-122.405, 37.8295]],
    out: [[-122.418, 37.836, 70], [-122.44, 37.834, 170], [-122.465, 37.826, 260], [-122.482, 37.818, 320], [-122.53, 37.805, 450], [-122.62, 37.78, 600]],
  },
];

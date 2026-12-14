import type { Airport } from '../../city/config';

/**
 * Los Angeles's water routes, airports and anchorages, [lon, lat]. Lanes run
 * from offshore (the map's southern edge, inside the breakwater) to a berth;
 * the engine clips each where it meets the land (lanes on today's shore,
 * the old lanes on the shore before the harbour was dredged and filled).
 * The channel lines follow the water in land.json (OpenStreetMap).
 */

type LL = [number, number];

/**
 * Today's shipping lanes (CityConfig.transport.lanes), in this order (fleets pick them by index):
 * 0 the Port of Los Angeles's Main Channel past San Pedro to the West Basin and Wilmington
 *   (the Catalina steamers' and the cruise ships' channel);
 * 1 the outer harbour to the container terminals on Terminal Island and Pier 300;
 * 2 Long Beach: through Queen's Gate to the Middle Harbor (Piers E-J);
 * 3 Long Beach: the oil and bulk berths off Pier T and the Back Channel;
 * 4 Marina del Rey's entrance channel (1962-65) to its basins.
 */
export const LANES: LL[][] = [
  [[-118.2625, 33.7203], [-118.2697, 33.7215], [-118.2707, 33.7245], [-118.2718, 33.7275], [-118.2733, 33.7295], [-118.2738, 33.7315],
    [-118.2752, 33.7335], [-118.2763, 33.7355], [-118.2768, 33.7385], [-118.2763, 33.7425], [-118.2743, 33.7455], [-118.2733, 33.7475],
    [-118.2718, 33.7495], [-118.2698, 33.7515], [-118.2690, 33.7560], [-118.2715, 33.7600]],
  [[-118.2450, 33.7203], [-118.2420, 33.7300], [-118.2370, 33.7380], [-118.2310, 33.7450], [-118.2280, 33.7490]],
  [[-118.1850, 33.7203], [-118.1860, 33.7330], [-118.1830, 33.7450], [-118.1800, 33.7560]],
  [[-118.2050, 33.7203], [-118.2070, 33.7330], [-118.2080, 33.7430], [-118.2090, 33.7480]],
  [[-118.4700, 33.9575], [-118.4600, 33.9615], [-118.4545, 33.9645], [-118.4510, 33.9670], [-118.4490, 33.9700], [-118.4475, 33.9740], [-118.4465, 33.9770]],
];

/**
 * The age of sail and the first steamers (CityConfig.transport.oldLanes), before the
 * harbour was dredged (1871 on) and the breakwater built (1899-1912):
 * 0 the open roadstead off San Pedro, where the hide ships of the 1820s-40s and the
 *   coasting steamers anchored and lighters carried goods ashore at Timms' Landing;
 * 1 Port Los Angeles, the Southern Pacific's Long Wharf below Santa Monica Canyon
 *   (1893-1913), the mile-long pier where coastal steamers berthed;
 * 2 Redondo Beach's wharves (1889-1920s), the Santa Fe's lumber and passenger port.
 */
export const OLD_LANES: LL[][] = [
  [[-118.2480, 33.7203], [-118.2580, 33.7240], [-118.2660, 33.7290], [-118.2720, 33.7330]],
  [[-118.6100, 33.9950], [-118.5800, 34.0130], [-118.5560, 34.0280]],
  [[-118.4550, 33.8150], [-118.4250, 33.8300], [-118.4060, 33.8395]],
];

/** The Venice canals' Grand Canal (1905): the gondolas of Abbot Kinney's "Venice of America". */
export const GRAND_CANAL: LL[] = [[-118.4690, 33.9855], [-118.4660, 33.9840], [-118.4630, 33.9825], [-118.4605, 33.9805]];

/**
 * The San Pedro - Terminal Island ferry across the Main Channel (from the early 1900s;
 * the Municipal Ferry of 1941 ran until the Vincent Thomas Bridge opened in November 1963).
 * Its slips: the foot of 6th Street, San Pedro, and the ferry building on Terminal Island.
 */
export const TERMINAL_FERRY: { route: LL[]; from: number; to: number } = {
  route: [[-118.2788, 33.7392], [-118.2763, 33.7394], [-118.2742, 33.7398]],
  from: 1905,
  to: 1963.87,
};

/**
 * The United States Fleet's battleships at anchor (the Battle Fleet based at San Pedro and
 * Long Beach from August 1919 until it moved to Pearl Harbor in spring 1940): moorings
 * in the outer harbour and off Long Beach, inside the breakwater. [lon, lat, heading deg].
 */
export const BATTLE_FLEET: { from: number; to: number; moorings: [number, number, number][] } = {
  from: 1919.6,
  to: 1940.35,
  moorings: [
    [-118.2380, 33.7262, 250], [-118.2290, 33.7252, 252], [-118.2200, 33.7262, 248],
    [-118.2080, 33.7248, 255], [-118.1980, 33.7268, 250], [-118.1700, 33.7290, 245],
    [-118.1600, 33.7265, 250], [-118.1500, 33.7290, 248],
  ],
};

// ------------------------------------------------------------------ airports

/**
 * LAX: Mines Field (1928; the city's municipal airport from 1930, the airlines from 1946),
 * its runways of the late 1940s and 1950s, the jet age's four parallel runways (1961).
 * Thresholds at the east ends: in the usual west flow, aircraft land toward the ocean and
 * take off over it, turning left (south) after.
 */
const LAX: Airport = {
  name: 'Los Angeles International Airport',
  opened: 1928.8,
  side: -1,
  runways: [
    { from: 1928.8, to: 1946, arrive: [[-118.3830, 33.9352], [-118.4010, 33.9336]], depart: [[-118.3830, 33.9352], [-118.4010, 33.9336]], width: 4 },
    { from: 1946, to: 1961, arrive: [[-118.3840, 33.9366], [-118.4160, 33.9336]], depart: [[-118.3830, 33.9393], [-118.4150, 33.9363]], width: 5 },
    // 24R lands, 25R takes off (the outer runway of the north pair, the inner of the south pair).
    { from: 1961, to: 1e4, arrive: [[-118.4016, 33.9522], [-118.4316, 33.9493]], depart: [[-118.3792, 33.9395], [-118.4192, 33.9357]], width: 6 },
  ],
  extra: [
    { a: [-118.3994, 33.9502], b: [-118.4335, 33.9468], width: 6, from: 1961 },
    { a: [-118.3828, 33.9366], b: [-118.4191, 33.9332], width: 6, from: 1961 },
  ],
  traffic: [[1928.8, 1], [1946, 2], [1953, 3], [1961, 5], [1970, 7], [1985, 8], [2000, 10]],
};

/** The Union Air Terminal, Burbank (May 1930; Lockheed's next door): landings on 8, departures on 15. */
const BURBANK: Airport = {
  name: 'Burbank',
  opened: 1930.4,
  side: -1,
  runways: [
    { from: 1930.4, to: 1e4, arrive: [[-118.3690, 34.1992], [-118.3505, 34.1984]], depart: [[-118.3650, 34.2085], [-118.3505, 34.1950]], width: 4.5 },
  ],
  traffic: [[1930.4, 1], [1960, 2], [1985, 3]],
};

/** Long Beach's Daugherty Field (1923-24): runway 30, from the south-east. */
const LONG_BEACH: Airport = {
  name: 'Long Beach',
  opened: 1924,
  runways: [
    { from: 1924, to: 1e4, arrive: [[-118.1436, 33.8114], [-118.1667, 33.8291]], depart: [[-118.1436, 33.8114], [-118.1667, 33.8291]], width: 4.5 },
  ],
  traffic: [[1924, 1], [1960, 2]],
};

/** The Grand Central Air Terminal, Glendale (1923; the terminal of 1929; closed to flights in 1959). */
const GRAND_CENTRAL: Airport = {
  name: 'Grand Central Air Terminal',
  opened: 1923,
  runways: [
    { from: 1923, to: 1959, arrive: [[-118.2898, 34.1555], [-118.2918, 34.1690]], depart: [[-118.2898, 34.1555], [-118.2918, 34.1690]], width: 3.5 },
  ],
  traffic: [[1923, 1], [1929, 2], [1950, 1]],
};

/** Clover Field, Santa Monica (1922; Douglas Aircraft's field): runway 21, out over the ocean. */
const SANTA_MONICA: Airport = {
  name: 'Santa Monica',
  opened: 1922,
  runways: [
    { from: 1922, to: 1e4, arrive: [[-118.4459, 34.0208], [-118.4568, 34.0108]], depart: [[-118.4459, 34.0208], [-118.4568, 34.0108]], width: 3.5 },
  ],
  traffic: [[1922, 1]],
};

export const AIRPORTS: Airport[] = [LAX, BURBANK, LONG_BEACH, GRAND_CENTRAL, SANTA_MONICA];

/** The Pacific Electric Building's station at 6th and Main (1905; the Long Beach line's terminal from 1902). */
export const MAIN_STREET_STATION: LL = [-118.2496, 34.0446];
/** The Blue Line's first northern terminal, 7th Street/Metro Center (1990). */
export const METRO_CENTER: LL = [-118.2588, 34.0486];

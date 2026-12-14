import type { RailLine, RunwayEra, LL } from '../../city/layers/transport-data';

/**
 * Paris's transport data, [lon, lat]: the Seine as the boats sail it (the
 * centre lines of land.json, by the main arm north of the islands; the
 * bateaux-mouches' stretch from Austerlitz to the Eiffel Tower), the Canal
 * Saint-Martin, the streets the traffic drives (the Roman and medieval
 * roads, the quais, the rue de Rivoli, Haussmann's boulevards - beside
 * roads.json's arterials), the lost tram network (1855-1937), the
 * Montmartre funicular, the runways of Le Bourget, Orly and
 * Charles-de-Gaulle (OpenStreetMap), the Olympic parade of 26 July 2024.
 */

// ------------------------------------------------------------------ the Seine

/** Downstream, Alfortville to Saint-Cloud: the main arm, north of the Île Saint-Louis (bras Marie) and of the Cité. */
export const SEINE: LL[] = [
  [2.41738, 48.799654], [2.414586, 48.800684], [2.40979, 48.804841], [2.409324, 48.805704], [2.408814, 48.807473], [2.408844, 48.808504],
  [2.410242, 48.813933], [2.410129, 48.815702], [2.409361, 48.816634], [2.399078, 48.820334], [2.396374, 48.821549], [2.387642, 48.82754],
  [2.377521, 48.835834], [2.372903, 48.840025], [2.361402, 48.84847], [2.360946, 48.84931], [2.360275, 48.851589], [2.359814, 48.851875],
  [2.353882, 48.853964], [2.35223, 48.854678], [2.350591, 48.855458], [2.346804, 48.856728], [2.330609, 48.85989], [2.324782, 48.861883],
  [2.318994, 48.863543], [2.317278, 48.863761], [2.310406, 48.86375], [2.299496, 48.863343], [2.295698, 48.862193], [2.291758, 48.860009],
  [2.288737, 48.857206], [2.278131, 48.849334], [2.26093, 48.831985], [2.252138, 48.825994], [2.250122, 48.824957], [2.245504, 48.823443],
  [2.24238, 48.822697], [2.239951, 48.822623], [2.238003, 48.822979], [2.235548, 48.823923], [2.22833, 48.827705], [2.226347, 48.830647],
  [2.225763, 48.832681], [2.223524, 48.835988], [2.222908, 48.83757], [2.222861, 48.838758], [2.22546, 48.847064], [2.22542, 48.849572],
  [2.224335, 48.852953], [2.22415, 48.854964], [2.224466, 48.856232], [2.225116, 48.858268], [2.228271, 48.865179],
];

/** Index range of SEINE: Austerlitz to Bir-Hakeim (the bateaux-mouches, the Olympic parade). */
const CORE_FROM = 13;
const CORE_TO = 30;
export const SEINE_CORE: LL[] = SEINE.slice(CORE_FROM, CORE_TO + 1);

/** The old city's stretch, from the Arsenal to the Louvre (medieval boats, the Vikings round the Cité). */
export const SEINE_OLD: LL[] = SEINE.slice(12, 24);

/** The south arm round the islands (bras de la Monnaie), Austerlitz to the Pont des Arts. */
export const SEINE_SOUTH: LL[] = [
  [2.372903, 48.840025], [2.361402, 48.84847], [2.353857, 48.851186], [2.352798, 48.851299], [2.350401, 48.851924], [2.348457, 48.852636],
  [2.347222, 48.853217], [2.344551, 48.854065], [2.34403, 48.854294], [2.342838, 48.85495], [2.34084, 48.856571], [2.338589, 48.857827],
  [2.33847, 48.858236], [2.330609, 48.85989],
];

/** The Canal Saint-Martin's open northern reach, the Rotonde de la Villette to the Temple (1825). */
export const CANAL_ST_MARTIN: LL[] = [[2.37106, 48.88384], [2.363423, 48.874981], [2.363187, 48.874508], [2.363265, 48.873967]];

/** Never matches a land.json river: the boats take the routes above. */
export const NO_MATCH = /(?!)/;

// ------------------------------------------------------------------ geometry helpers (lon/lat, no frame)

const M_LAT = 110950;
const mLon = (lat: number) => 111320 * Math.cos((lat * Math.PI) / 180);

/** A line offset sideways by d metres (positive: to the left of the direction of the points). */
export function offsetLL(line: LL[], d: number | ((i: number) => number)): LL[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)];
    const b = line[Math.min(line.length - 1, i + 1)];
    const k = mLon(p[1]);
    const dx = (b[0] - a[0]) * k;
    const dy = (b[1] - a[1]) * M_LAT;
    const l = Math.hypot(dx, dy) || 1;
    const off = typeof d === 'number' ? d : d(i);
    // left of (dx, dy) is (-dy, dx)
    return [p[0] + ((-dy / l) * off) / k, p[1] + ((dx / l) * off) / M_LAT] as LL;
  });
}

/** Half the river's width at SEINE's points (land.json's widths: 75 m by the islands, 105 m in Paris, 130 m beyond). */
function seineHalf(p: LL): number {
  if (p[0] > 2.405 || p[0] < 2.252) return 65;
  if (p[0] > 2.338 && p[0] < 2.373 && p[1] > 48.845) return 30;
  return 52;
}

// The quais: the roads along the banks, 25 m beyond the water's edge.
const DOWN_CORE = SEINE.slice(9, 31);
/** The right bank, Bercy to Passy (downstream: the right bank is the river's right, so offset to the right = negative). */
export const QUAI_RIGHT: LL[] = offsetLL(DOWN_CORE, (i) => -(seineHalf(DOWN_CORE[i]) + 26));
/** The left bank, Austerlitz to the Champ de Mars, by the south arm. */
const LEFT_SRC: LL[] = [...SEINE_SOUTH, ...SEINE.slice(23, 31)];
export const QUAI_LEFT: LL[] = offsetLL(LEFT_SRC, (i) => {
  const p = LEFT_SRC[i];
  const half = p[0] > 2.3384 && p[0] < 2.3540 && p[1] > 48.8505 ? 20 : seineHalf(p);
  return half + 26;
});

// ------------------------------------------------------------------ streets

/** A street the traffic drives: its line, the year it was opened (or there from the start). */
export interface Street {
  name: string;
  line: LL[];
  opened: number;
  /** Omnibus routes: the horse omnibuses (1828-1913) and the buses after them. */
  bus?: boolean;
}

/**
 * The streets of the old city and Haussmann's that roads.json does not
 * carry (it has the boulevards): drawn along their real lines.
 */
export const STREETS: Street[] = [
  // The Roman cardo: rue Saint-Jacques, the Petit Pont, the Cité, the Pont Notre-Dame, rue Saint-Martin and its faubourg.
  {
    name: 'Rue Saint-Jacques - rue Saint-Martin', opened: -52, bus: true,
    line: [[2.3405, 48.8396], [2.3420, 48.8425], [2.3437, 48.8466], [2.3453, 48.8495], [2.3466, 48.8514], [2.3472, 48.8525], [2.3478, 48.854], [2.3494, 48.8563], [2.3502, 48.8578], [2.3515, 48.8605], [2.3527, 48.8635], [2.354, 48.866], [2.3558, 48.869]],
  },
  { name: 'Rue du Faubourg-Saint-Martin', opened: 1650, line: [[2.3558, 48.869], [2.3585, 48.8735], [2.3612, 48.8785], [2.3655, 48.8835], [2.3695, 48.8838]] },
  // Rue Saint-Denis, the road to the abbey.
  { name: 'Rue Saint-Denis', opened: 600, bus: true, line: [[2.3472, 48.859], [2.3484, 48.8618], [2.3497, 48.8648], [2.351, 48.8675], [2.3524, 48.8697]] },
  { name: 'Rue du Faubourg-Saint-Denis', opened: 1650, line: [[2.3524, 48.8697], [2.3545, 48.874], [2.3567, 48.879], [2.3585, 48.883]] },
  // Rue Saint-Antoine, the road east to Vincennes, and its faubourg.
  { name: 'Rue Saint-Antoine', opened: 1000, bus: true, line: [[2.353, 48.8562], [2.3555, 48.8555], [2.36, 48.8547], [2.364, 48.8538], [2.3685, 48.8532]] },
  { name: 'Rue du Faubourg-Saint-Antoine', opened: 1630, bus: true, line: [[2.37, 48.853], [2.376, 48.8517], [2.383, 48.8503], [2.39, 48.849], [2.3958, 48.8484]] },
  // Rue Saint-Honoré, the road west.
  {
    name: 'Rue Saint-Honoré', opened: 1200, bus: true,
    line: [[2.346, 48.8605], [2.342, 48.8615], [2.3385, 48.8628], [2.336, 48.8636], [2.333, 48.865], [2.33, 48.8662], [2.327, 48.8675], [2.325, 48.8687], [2.32, 48.8705], [2.316, 48.872], [2.31, 48.874], [2.305, 48.876], [2.299, 48.8785]],
  },
  // The quais.
  { name: 'Right-bank quais', opened: 1650, line: QUAI_RIGHT },
  { name: 'Left-bank quais', opened: 1700, line: QUAI_LEFT },
  // Rue de Rivoli: the Tuileries arcades (1802-35), east to Saint-Paul in 1855.
  { name: 'Rue de Rivoli (west)', opened: 1810, bus: true, line: [[2.3225, 48.8657], [2.327, 48.8645], [2.332, 48.8632], [2.337, 48.862]] },
  { name: 'Rue de Rivoli (east)', opened: 1855, bus: true, line: [[2.337, 48.862], [2.341, 48.8607], [2.345, 48.8593], [2.348, 48.8582], [2.351, 48.8573], [2.354, 48.8562], [2.358, 48.855], [2.3605, 48.8546]] },
  // Haussmann's cross: Sébastopol (1858) and Saint-Michel (1859) through the Cité (boulevard du Palais).
  {
    name: 'Boulevard de Sébastopol - Saint-Michel', opened: 1858, bus: true,
    line: [[2.3373, 48.8409], [2.3405, 48.8465], [2.3426, 48.8503], [2.3441, 48.8534], [2.346, 48.855], [2.3465, 48.8565], [2.347, 48.8578], [2.3482, 48.8595], [2.35, 48.8625], [2.3515, 48.8652], [2.353, 48.8676], [2.3543, 48.8693], [2.3574, 48.8748]],
  },
  { name: 'Avenue de l’Opéra', opened: 1876, bus: true, line: [[2.3318, 48.8706], [2.3335, 48.868], [2.335, 48.8655], [2.3368, 48.8633]] },
  { name: 'Rue de Rennes', opened: 1868, bus: true, line: [[2.333, 48.8538], [2.33, 48.8505], [2.327, 48.847], [2.3245, 48.8436]] },
  { name: 'Boulevard Voltaire', opened: 1862, bus: true, line: [[2.3657, 48.8668], [2.371, 48.8628], [2.376, 48.859], [2.381, 48.8555], [2.387, 48.852], [2.393, 48.849], [2.3958, 48.8484]] },
];

// ------------------------------------------------------------------ the lost trams (1855-1937)

const tram = (name: string, opened: number, closed: number, line: LL[]): RailLine => ({ name, kind: 'tram', opened, closed, color: null, elevated: false, line });

/**
 * The tram network gone from today's map: Loubat's "American railway" along
 * the quais to Sèvres (1855), the Tramways Nord and Sud (1873-), electric
 * from about 1898, the last car on 14 August 1937. Main lines only.
 */
export const HISTORIC_TRAMS: RailLine[] = [
  tram('Louvre - Saint-Cloud - Sèvres (the American railway)', 1855, 1934, offsetLL(SEINE.slice(20, 36), (i) => -(seineHalf(SEINE[20 + i]) + 24))),
  tram('Étoile - La Villette (the boulevards extérieurs)', 1877, 1934, [
    [2.2987, 48.8781], [2.3086, 48.8803], [2.3155, 48.8812], [2.3267, 48.8835], [2.3326, 48.8836], [2.3397, 48.8819], [2.345, 48.883], [2.3495, 48.8838], [2.3583, 48.8843], [2.3648, 48.8845], [2.3701, 48.8826], [2.3704, 48.8784], [2.3768, 48.8721], [2.3829, 48.867], [2.3873, 48.8629], [2.3894, 48.8584], [2.3943, 48.8564], [2.3986, 48.8512], [2.3992, 48.8482],
  ]),
  tram('Montrouge - Gare de l’Est', 1873, 1935, [
    [2.327, 48.8195], [2.3285, 48.826], [2.3305, 48.8308], [2.3325, 48.8338], [2.3355, 48.8375], [2.3373, 48.8409], [2.3405, 48.8465], [2.3426, 48.8503], [2.3441, 48.8534], [2.346, 48.855], [2.3465, 48.8565], [2.347, 48.8578], [2.3482, 48.8595], [2.35, 48.8625], [2.3515, 48.8652], [2.353, 48.8676], [2.3543, 48.8693], [2.3574, 48.8748],
  ]),
  tram('Bastille - Saint-Germain-des-Prés - Porte Maillot', 1877, 1931, [
    [2.3684, 48.8529], [2.3613, 48.8508], [2.3568, 48.8494], [2.3505, 48.8496], [2.3441, 48.8511], [2.3333, 48.8538], [2.3277, 48.8553], [2.3245, 48.8571], [2.3197, 48.8622], [2.319, 48.8625],
  ]),
  tram('Bastille - Vincennes', 1875, 1937, [[2.37, 48.853], [2.376, 48.8517], [2.383, 48.8503], [2.39, 48.849], [2.3958, 48.8484], [2.3992, 48.8482], [2.4111, 48.8471], [2.422, 48.8467], [2.432, 48.8455]]),
  tram('Montparnasse - Bastille (the southern boulevards)', 1880, 1935, [
    [2.3141, 48.8512], [2.3166, 48.8468], [2.3197, 48.8453], [2.3243, 48.8437], [2.3348, 48.8402], [2.343, 48.8392], [2.351, 48.8372], [2.358, 48.8395], [2.3645, 48.8438], [2.3665, 48.8455], [2.3672, 48.8495], [2.3684, 48.8529],
  ]),
  tram('Étoile - Neuilly - Courbevoie', 1878, 1934, [[2.295, 48.8738], [2.2895, 48.8758], [2.2826, 48.8781], [2.2772, 48.8795], [2.2649, 48.8834], [2.2585, 48.8856], [2.2505, 48.8895]]),
  tram('Gare de l’Est - Montmartre - Saint-Ouen', 1878, 1934, [[2.3574, 48.8748], [2.3545, 48.879], [2.3495, 48.8838], [2.3496, 48.8916], [2.3445, 48.898], [2.338, 48.9075]]),
];

// ------------------------------------------------------------------ Montmartre

/** The Montmartre funicular (1900): foot to top, OpenStreetMap. Its rise: 36 m. */
export const FUNICULAR: [LL, LL] = [[2.3426992, 48.8846951], [2.3425898, 48.8856599]];
export const FUNICULAR_RISE = 36;

/** The siege balloons left from the Place Saint-Pierre, below the butte (23 September 1870 - 28 January 1871). */
export const SIEGE_BALLOONS = { at: [2.3433, 48.8843] as LL, from: 1870, to: 1871 };
/** The first manned flights: the Montgolfiers' balloon from La Muette (21 November 1783), Charles and Robert's from the Tuileries (1 December 1783). */
export const BALLOONS_1783 = [
  { from: [2.2685, 48.8585] as LL, to: [2.352, 48.8265] as LL, at: 1783.89 },
  { from: [2.3275, 48.8635] as LL, to: [2.36, 48.92] as LL, at: 1783.92 },
];

// ------------------------------------------------------------------ the airports (OpenStreetMap runways)

/** Le Bourget (1919): landings on 27 from the east; the paved runways from 1937. */
export const BOURGET: RunwayEra[] = [
  { from: 1919, to: 1937, arrive: [[2.4455, 48.9651], [2.4315, 48.9643]], depart: [[2.4455, 48.9651], [2.4315, 48.9643]], width: 3.5 },
  { from: 1937, to: 1e4, arrive: [[2.4455524, 48.9650519], [2.4214976, 48.9637313]], depart: [[2.4455524, 48.9650519], [2.4214976, 48.9637313]], width: 4.5 },
];
export const BOURGET_EXTRA = [
  { a: [2.4468647, 48.9709596] as LL, b: [2.4240835, 48.9648577] as LL, width: 4.5, from: 1950 },
  { a: [2.4405731, 48.9682738] as LL, b: [2.4283913, 48.950891] as LL, width: 4.5, from: 1960 },
];

/** Orly (civil from 1932): landings on 25, take-offs on 24 from 1961. */
export const ORLY: RunwayEra[] = [
  { from: 1932, to: 1948, arrive: [[2.389, 48.725], [2.373, 48.722]], depart: [[2.389, 48.725], [2.373, 48.722]], width: 3.5 },
  { from: 1948, to: 1961, arrive: [[2.4020672, 48.7274297], [2.358608, 48.7194114]], depart: [[2.4020672, 48.7274297], [2.358608, 48.7194114]], width: 4.5 },
  { from: 1961, to: 1e4, arrive: [[2.4020672, 48.7274297], [2.358608, 48.7194114]], depart: [[2.3606593, 48.7354496], [2.3169146, 48.7199738]], width: 4.5 },
];
export const ORLY_EXTRA = [
  { a: [2.3606593, 48.7354496] as LL, b: [2.3169146, 48.7199738] as LL, width: 4.5, from: 1961 },
  { a: [2.3766778, 48.7175353] as LL, b: [2.3869485, 48.7380092] as LL, width: 6, from: 1954 },
];

/** Charles-de-Gaulle (March 1974): 27L, then the south runway (1982), the outer pair (1998, 2000). Landings from the east. */
const CDG_27L: [LL, LL] = [[2.5621072, 49.0232529], [2.5130694, 49.0206191]];
const CDG_26R: [LL, LL] = [[2.602013, 48.9983216], [2.5527456, 48.9956867]];
const CDG_27R: [LL, LL] = [[2.5616864, 49.026687], [2.5248814, 49.0247313]];
export const CDG: RunwayEra[] = [
  { from: 1974, to: 1982, arrive: CDG_27L, depart: CDG_27L, width: 4.5 },
  { from: 1982, to: 2000, arrive: CDG_26R, depart: CDG_27L, width: 4.5 },
  { from: 2000, to: 1e4, arrive: CDG_27R, depart: CDG_27L, width: 6 },
];
export const CDG_EXTRA = [
  { a: CDG_27L[0], b: CDG_27L[1], width: 4.5, from: 1974 },
  { a: CDG_26R[0], b: CDG_26R[1], width: 4.5, from: 1982 },
  { a: [2.6024373, 48.9948831] as LL, b: [2.5656415, 48.9929148] as LL, width: 6, from: 1998 },
];

// ------------------------------------------------------------------ the Olympic parade

/** The teams' boats, 26 July 2024: down the Seine from the Pont d'Austerlitz to the Trocadéro (Pont d'Iéna). */
export const PARADE: LL[] = SEINE.slice(CORE_FROM, 30);
/** The evening on show: 2024.5655 is 26 July. */
/** The years the parade may show in (it sails on the card's moment). */
export const PARADE_YEARS: [number, number] = [2024, 2025];

/** The great flood: navigation stopped (21 January - mid-March 1910). */
export const FLOOD_1910: [number, number] = [1910, 1910.75];

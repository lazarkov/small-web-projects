import type { CityContext } from '../../city/types';
import { groundUnder } from '../../city/ground';
import { UNIT, type Kit, type Life } from '../../city/layers/old-kit';

/**
 * Where San Francisco's landmarks before 1900 stand ([lon, lat], from
 * OpenStreetMap's footprints and street lines where the building survives,
 * from period maps and descriptions where it is gone) and the compass
 * bearing each model's front faces. The streets north of Market run about
 * 9 degrees west of north; those south of Market are square to Market Street
 * (bearing 45).
 */

export type LL = [number, number];

export const SITES = {
  // Spanish and Mexican
  missionChurch: [-122.42672, 37.76415] as LL, // Misión San Francisco de Asís, facade on Dolores Street
  missionGothic: [-122.42674, 37.76432] as LL, // the brick church of 1876, where the basilica now stands
  missionFirst: [-122.4226, 37.7646] as LL, // the first chapel of 1776 by the Laguna de los Dolores (Camp and Albion streets)
  presidio: [-122.4592, 37.798] as LL, // the Presidio's quadrangle on today's Main Post
  castillo: [-122.4771, 37.81051] as LL, // Castillo de San Joaquín on the Cantil Blanco, then Fort Point
  customHouse: [-122.40575, 37.7952] as LL, // the Mexican custom house on the plaza (Portsmouth Square)
  richardson: [-122.4066, 37.7949] as LL, // William Richardson's house, 1835, on the Calle de la Fundación (Grant Avenue)
  // Gold Rush and after
  montgomeryBlock: [-122.40289, 37.79512] as LL, // Montgomery and Washington, where the Transamerica Pyramid stands
  stMarys: [-122.40578, 37.79245] as LL, // Old St. Mary's, California Street and Grant Avenue
  telegraph: [-122.40584, 37.80237] as LL, // the summit of Telegraph Hill
  alcatrazCitadel: [-122.42299, 37.82665] as LL,
  alcatrazLight: [-122.4223, 37.82625] as LL,
  alcatrazSallyPort: [-122.4223, 37.82721] as LL,
  alcatraz: [-122.4228, 37.8267] as LL, // the island's middle (for a fallback rock when the ground hook has no island)
  mint: [-122.40712, 37.7827] as LL, // the Old Mint, Fifth and Mission
  palace: [-122.40195, 37.78797] as LL, // the Palace Hotel, Market and New Montgomery
  lotta: [-122.4033, 37.78794] as LL, // Lotta's Fountain, Market, Kearny and Geary
  // the old City Hall: its triangle between Larkin Street, McAllister Street and City Hall Avenue, and the dome
  hallA: [-122.41648, 37.7804] as LL,
  hallB: [-122.41622, 37.77815] as LL,
  hallC: [-122.41345, 37.78082] as LL,
  hallDome: [-122.41493, 37.77956] as LL,
  ferry: [-122.39336, 37.79553] as LL, // the Ferry Building at the foot of Market Street
  mills: [-122.40205, 37.79132] as LL, // the Mills Building, Montgomery and Bush
  temple: [-122.40785, 37.78962] as LL, // Temple Emanu-El on Sutter Street (450 Sutter today)
  flood: [-122.4114, 37.79215] as LL, // the Flood Mansion, Nob Hill (the Pacific-Union Club)
  hopkins: [-122.41035, 37.79158] as LL, // the Mark Hopkins house, California and Mason
  stanford: [-122.4097, 37.79165] as LL, // the Leland Stanford house, California and Powell
  cliffHouse: [-122.51404, 37.77855] as LL,
  sutroBaths: [-122.5141, 37.78012] as LL,
  conservatory: [-122.46018, 37.77259] as LL, // the Conservatory of Flowers, Golden Gate Park
};

/** The years the 1906 earthquake's fires burned out (18-21 April 1906), and how fast what burned goes. */
export const QUAKE = 1906.305;
export const QF = 0.05;

/** Life shorthand. */
export const L = (from: number, rise = 2, to: number | null = null, fall = 1, burn: 0 | 1 | 2 = 0): Life => ({ from, rise, to, fall, burn });

/** Places a landmark on the ground and gives its pieces their lives, with bases measured from the site's ground. */
export class Site {
  /** The site's ground, world units. */
  y = 0;
  x = 0;
  z = 0;
  heading = 0;
  constructor(
    readonly kit: Kit,
    readonly c: CityContext,
  ) {}
  /** Place the model's origin at ll on the ground under the 2r x 2r metre square round it (see lift; at least min metres up), its front facing `heading`. */
  at(ll: LL, heading: number, r: number, min = 0): this {
    [this.x, this.z] = this.c.toXZ(ll[0], ll[1]);
    this.heading = heading;
    this.lift(0, 0, 2 * r, 2 * r);
    if (this.y < min / UNIT) {
      this.y = min / UNIT;
      this.kit.place(this.x, this.y, this.z, heading);
    }
    return this;
  }
  /**
   * For a part of a large site on a slope: keep the site's origin and heading, but stand what follows on the
   * ground under the w x d metre footprint centred at the local point (lx, lz) (the model's frame; w along
   * local x): a little above its lowest point, so a plinth a few metres deep covers the downhill side.
   * Call before life().
   */
  lift(lx: number, lz: number, w: number, d = w): this {
    const a = (-this.heading * Math.PI) / 180;
    const ca = Math.cos(a), sa = Math.sin(a);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= 4; i++)
      for (let j = 0; j <= 2; j++) {
        const px = lx + (i / 4 - 0.5) * w, pz = lz + (j / 2 - 0.5) * d;
        const g = groundUnder([[this.x + (px * ca + pz * sa) / UNIT, this.z + (-px * sa + pz * ca) / UNIT]]);
        lo = Math.min(lo, g);
        hi = Math.max(hi, g);
      }
    this.y = lo + Math.min((hi - lo) * 0.5, 0.3);
    this.kit.place(this.x, this.y, this.z, this.heading);
    return this;
  }
  /** What follows lives `l`, rising from (and sinking to) `baseM` metres above the site's ground. */
  life(l: Life, baseM = 0): this {
    this.kit.piece(l, this.y + baseM / UNIT);
    return this;
  }
  /** ll in this site's frame (metres, before its heading turn: x east, z south). */
  offset(ll: LL): [number, number] {
    const [x, z] = this.c.toXZ(ll[0], ll[1]);
    return [(x - this.x) * UNIT, (z - this.z) * UNIT];
  }
}

const hallLerp = (a: LL, b: LL, f: number): LL => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];

/**
 * Ground the early landmarks hold, [lon, lat, radius m, from, to (null: still there)]: the city fabric and
 * trees keep clear of it while the landmark stands.
 */
export const RESERVED_EARLY: [number, number, number, number, number | null][] = [
  [...SITES.missionChurch, 28, 1782, null],
  [-122.4266, 37.7638, 38, 1795, 1856], // the mission's convento and quadrangle, south along Dolores Street
  [...SITES.missionGothic, 26, 1875, 1913.6],
  [...SITES.missionFirst, 12, 1776.4, 1792],
  [...SITES.presidio, 64, 1776.5, 1866],
  [-122.45912, 37.79755, 26, 1776.5, null], // the Comandancia: the Officers' Club
  [...SITES.castillo, 55, 1776, null],
  [...SITES.customHouse, 16, 1844.4, 1851.4],
  [...SITES.richardson, 9, 1835.3, 1851.4],
  [...SITES.montgomeryBlock, 30, 1853, 1959.6],
  [...SITES.stMarys, 30, 1853, null],
  [...SITES.telegraph, 28, 1849.5, 1903.6],
  [...SITES.alcatrazCitadel, 36, 1857.5, 1909.7],
  [...SITES.alcatrazLight, 10, 1853.5, 1909.9],
  [...SITES.alcatrazSallyPort, 16, 1856.5, null],
  [...SITES.mint, 44, 1869, null],
  [...SITES.palace, 72, 1873.5, 1907.7],
  [...hallLerp(SITES.hallA, SITES.hallB, 0.25), 30, 1871.5, 1909.7],
  [...hallLerp(SITES.hallA, SITES.hallB, 0.75), 30, 1871.5, 1909.7],
  [...hallLerp(SITES.hallA, SITES.hallC, 0.33), 30, 1871.5, 1909.7],
  [...hallLerp(SITES.hallA, SITES.hallC, 0.75), 30, 1871.5, 1909.7],
  [...hallLerp(SITES.hallB, SITES.hallC, 0.2), 30, 1880, 1909.7],
  [...hallLerp(SITES.hallB, SITES.hallC, 0.8), 30, 1880, 1909.7],
  [...SITES.hallDome, 32, 1880, 1909.7],
  [-122.41538, 37.77979, 60, 1871.5, 1909.7], // the courtyards inside the triangle
  [...hallLerp(SITES.hallA, SITES.hallDome, 0.5), 45, 1871.5, 1909.7], // the courts inside
  [-122.39398, 37.79625, 34, 1896, null], // the Ferry Building, along its length
  [-122.39357, 37.79577, 34, 1896, null],
  [-122.39315, 37.79529, 34, 1896, null],
  [-122.39274, 37.79481, 34, 1896, null],
  [...SITES.mills, 36, 1890, null],
  [...SITES.temple, 30, 1864, 1926.6],
  [...SITES.flood, 26, 1885, null],
  [...SITES.hopkins, 30, 1876.5, 1906.4],
  [...SITES.stanford, 26, 1874.5, 1906.4],
  [...SITES.cliffHouse, 36, 1863, 1907.7],
  [...SITES.sutroBaths, 85, 1894, 1966.5],
  [...SITES.conservatory, 50, 1878, null],
  [-122.4598, 37.7726, 30, 1878, null], // its wings
  [-122.4606, 37.77255, 30, 1878, null],
];

import type { CityLayer } from '../../city/types';
import type { Reserved } from '../../city/config';
import { currentCity } from '../../city/current';
import { groundAtLonLat, hasGround } from '../../city/ground';
import { landmarksLayer, type Frame } from '../../city/layers/landmarks';
import type { ModelDef } from '../../city/layers/modern-sites';
import { RESERVED_MODERN } from './landmarks-modern-sites';
import { alexandre3, austerlitz, birHakeim, chaillot, gareDeLyon, grandPalais, mosque, orsay, petitPalais } from './landmarks-modern-belle';
import { cnit, montparnasse, parcPrinces, pompidou, radio, unesco } from './landmarks-modern-postwar';
import { arena, bastille, bnf, cite, finances, geode, grandeArche, halles, ima, pyramid, stadeDeFrance } from './landmarks-modern-grands';
import { aquatics, branly, philharmonie, seineMusicale, triangle, tribunal, vuitton } from './landmarks-modern-new';

/**
 * Paris's landmarks of 1900 to today, modelled at their true places, sizes
 * and silhouettes (src/cities/paris/landmarks-modern-*.ts):
 *  - 1900-1940 (belle): the 1900 Exposition's Grand and Petit Palais, Pont
 *    Alexandre III and Gare d'Orsay; the Gare de Lyon and its clock tower;
 *    the Métro's Seine viaducts (Bir-Hakeim, Austerlitz); the Grande
 *    Mosquée; the Palais de Chaillot of 1937;
 *  - 1955-1977 (postwar): UNESCO, the CNIT, the Maison de la Radio, the
 *    Tour Montparnasse, the Parc des Princes, the Centre Pompidou;
 *  - 1979-1998 (grands): the Forum des Halles, the Louvre Pyramid, the
 *    Grande Arche, the Géode and the Cité des Sciences, the Opéra Bastille,
 *    the IMA, the Bercy arena and Finance Ministry, the BnF, the Stade de
 *    France;
 *  - since 2000 (new): the Quai Branly, the Fondation Louis Vuitton, the
 *    Philharmonie, the Tribunal de Paris, La Seine Musicale, the Olympic
 *    Aquatics Centre and the Tour Triangle.
 * Each rises through its construction years with cranes on top, stands and
 * lights up at night (floodlit stone, lit windows, stadium lamps, aviation
 * beacons). A building that was demolished is simply gone after its date
 * (the Halles pavilions, 2011) - nothing collapses.
 *
 * The Eiffel Tower belongs to the early landmarks (landmarks-early.ts). The
 * models finished in 1900 (the Grand and Petit Palais, the Pont Alexandre
 * III, Orsay, the Gare de Lyon) step aside if another landmark layer already
 * holds their ground - a CityConfig.reserved() row within 45 m of the site,
 * starting within 6 years of theirs - so nothing is drawn twice.
 *
 * No moment is claimed.
 */

export { RESERVED_MODERN };
/** The same list under Tokyo's name. */
export const RESERVED: Reserved[] = RESERVED_MODERN;

/** Tallest of these by period (for CityConfig.panel.landmarks; the Eiffel Tower, taller throughout, is the early layer's). */
export const MODERN_TALLEST: { name: string; h: number; from: number; to: number | null }[] = [
  { name: 'Gare de Lyon clock tower', h: 67, from: 1900, to: 1963 },
  { name: 'Maison de la Radio', h: 68, from: 1963, to: 1973 },
  { name: 'Tour Montparnasse', h: 210, from: 1973, to: null },
];

/** Models that may yield to another landmark layer, with the year their ground was first taken. */
const YIELDS: Record<string, number> = { 'grand-palais': 1897, 'petit-palais': 1897, 'alexandre-iii': 1896, orsay: 1898, 'gare-de-lyon': 1895 };

function taken(def: ModelDef, from: number): boolean {
  let rows: Reserved[] = [];
  try {
    rows = currentCity().reserved?.() ?? [];
  } catch {
    return false;
  }
  const key = (r: Reserved) => r.slice(0, 4).join(',');
  const mine = new Set(RESERVED_MODERN.map(key));
  const kx = 111320 * Math.cos((def.site.lat * Math.PI) / 180), ky = 110950;
  for (const r of rows) {
    if (mine.has(key(r))) continue;
    const d = Math.hypot((r[0] - def.site.lon) * kx, (r[1] - def.site.lat) * ky);
    if (d < 45 && Math.abs(r[3] - from) <= 6) return true;
  }
  return false;
}

function models(lite: boolean, frame: Frame): ModelDef[] {
  const all = [
    grandPalais(lite),
    petitPalais(lite),
    alexandre3(lite),
    orsay(lite),
    gareDeLyon(lite, frame),
    birHakeim(lite),
    austerlitz(lite),
    mosque(lite, frame),
    chaillot(lite),
    unesco(lite),
    cnit(lite, frame),
    radio(lite),
    montparnasse(lite),
    pompidou(lite),
    parcPrinces(lite),
    halles(lite),
    pyramid(lite),
    grandeArche(lite),
    geode(lite),
    cite(lite),
    bastille(lite),
    ima(lite),
    arena(lite),
    finances(lite),
    bnf(lite, frame),
    stadeDeFrance(lite),
    branly(lite),
    vuitton(lite),
    philharmonie(lite),
    tribunal(lite),
    seineMusicale(lite),
    aquatics(lite),
    triangle(lite),
  ];
  return all.filter((d) => {
    const from = YIELDS[d.id];
    if (from === undefined || !taken(d, from)) return true;
    console.info(`landmarks-modern: ${d.id} is modelled by another layer`);
    return false;
  });
}

export function landmarksModern(): CityLayer {
  return landmarksLayer({
    id: 'landmarks-modern',
    models,
    groundAt: (lon, lat) => (hasGround() ? groundAtLonLat(lon, lat) * 10 : 0),
  });
}

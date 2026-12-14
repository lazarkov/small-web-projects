import type { SiteSpec } from '../../city/layers/modern-sites';

/**
 * Where Paris's modern landmarks stand. Positions and axes are from
 * OpenStreetMap footprints (oriented bounding boxes of the buildings' ways);
 * heading is the compass bearing of each model's local -z axis, so a model's
 * local +x points to heading + 90.
 */

const at = (lon: number, lat: number, heading: number): SiteSpec => ({ lon, lat, heading });

export const SITES = {
  grandPalais: at(2.312272, 48.86615, -90.5),
  petitPalais: at(2.31473, 48.86601, -90),
  alexandre3: at(2.313546, 48.863648, -89),
  orsay: at(2.326499, 48.860178, 21),
  gareDeLyon: at(2.373192, 48.844313, 40.5),
  birHakeim: at(2.287614, 48.855689, 57.5),
  austerlitz: at(2.367874, 48.843549, -41.5),
  mosque: at(2.355105, 48.842073, 79),
  chaillot: at(2.28845, 48.86215, 134),
  unesco: at(2.306378, 48.849733, 46.5),
  cnit: at(2.239487, 48.89274, 0),
  radio: at(2.27833, 48.85252, 0),
  montparnasse: at(2.321979, 48.842112, -50.5),
  pompidou: at(2.352414, 48.860536, -70.5),
  parcPrinces: at(2.253081, 48.841374, 84.5),
  halles: at(2.345391, 48.862202, -71),
  pyramid: at(2.335853, 48.861012, 20.5),
  arche: at(2.235875, 48.892564, 32),
  geode: at(2.388656, 48.894568, 0),
  cite: at(2.387966, 48.895687, -37.5),
  bastille: at(2.370892, 48.85158, 73),
  ima: at(2.357229, 48.848994, 46),
  arena: at(2.378848, 48.838619, -40),
  finances: at(2.376808, 48.839917, -39.5),
  bnf: at(2.375777, 48.833625, 50),
  stadeDeFrance: at(2.360133, 48.924469, 79),
  branly: at(2.297724, 48.860918, -21.5),
  vuitton: at(2.263316, 48.876646, 4.5),
  philharmonie: at(2.394156, 48.891913, 81.5),
  tribunal: at(2.309564, 48.894848, 63.5),
  seineMusicale: at(2.22957, 48.825957, 42),
  aquatics: at(2.355394, 48.92359, -9),
  triangle: at(2.285944, 48.831647, -45),
} satisfies Record<string, SiteSpec>;

export type SiteId = keyof typeof SITES;

/**
 * Ground the modern landmarks hold, [lon, lat, radius m, from year, to year
 * (null: still there)]: the city fabric and trees keep clear of it. The
 * first column of each row's comment is the model id in landmarks-modern*.ts.
 */
export const RESERVED_MODERN: [number, number, number, number, number | null][] = [
  [SITES.grandPalais.lon, SITES.grandPalais.lat, 135, 1897, null], // grand-palais
  [SITES.petitPalais.lon, SITES.petitPalais.lat, 80, 1897, null], // petit-palais
  [SITES.orsay.lon, SITES.orsay.lat, 115, 1898, null], // orsay
  [2.37285, 48.84435, 70, 1895, null], // gare-de-lyon (head building and clock tower)
  [2.3755, 48.8439, 120, 1895, null], // gare-de-lyon (train shed)
  [SITES.mosque.lon, SITES.mosque.lat, 65, 1922, null], // mosque
  [SITES.chaillot.lon, SITES.chaillot.lat, 110, 1935, null], // chaillot (the parvis and pavilions)
  [2.2866, 48.8619, 95, 1935, null], // chaillot (Passy wing)
  [2.2895, 48.8607, 95, 1935, null], // chaillot (Paris wing)
  [SITES.unesco.lon, SITES.unesco.lat, 85, 1955, null], // unesco
  [SITES.cnit.lon, SITES.cnit.lat, 130, 1956, null], // cnit
  [SITES.radio.lon, SITES.radio.lat, 85, 1960, null], // radio
  [SITES.montparnasse.lon, SITES.montparnasse.lat, 45, 1969, null], // montparnasse
  [SITES.pompidou.lon, SITES.pompidou.lat, 95, 1971, null], // pompidou
  [SITES.parcPrinces.lon, SITES.parcPrinces.lat, 125, 1970, null], // parc-des-princes
  [SITES.halles.lon, SITES.halles.lat, 90, 1979, null], // halles
  [SITES.pyramid.lon, SITES.pyramid.lat, 45, 1985, null], // pyramid
  [SITES.arche.lon, SITES.arche.lat, 75, 1985, null], // grande-arche
  [SITES.geode.lon, SITES.geode.lat, 35, 1983, null], // geode
  [SITES.cite.lon, SITES.cite.lat, 150, 1981, null], // cite-des-sciences
  [SITES.bastille.lon, SITES.bastille.lat, 150, 1984, null], // opera-bastille
  [SITES.ima.lon, SITES.ima.lat, 45, 1981, null], // ima
  [SITES.arena.lon, SITES.arena.lat, 125, 1979, null], // bercy-arena
  [SITES.finances.lon, SITES.finances.lat, 60, 1982, null], // finances (middle)
  [2.3785, 48.8408, 50, 1982, null], // finances (NE end)
  [2.3752, 48.8391, 50, 1982, null], // finances (SW end, over the quay)
  [SITES.bnf.lon, SITES.bnf.lat, 190, 1990, null], // bnf
  [SITES.stadeDeFrance.lon, SITES.stadeDeFrance.lat, 170, 1995, null], // stade-de-france
  [SITES.branly.lon, SITES.branly.lat, 130, 2002, null], // quai-branly
  [SITES.vuitton.lon, SITES.vuitton.lat, 70, 2008, null], // vuitton
  [SITES.philharmonie.lon, SITES.philharmonie.lat, 95, 2010, null], // philharmonie
  [SITES.tribunal.lon, SITES.tribunal.lat, 100, 2013, null], // tribunal
  [SITES.seineMusicale.lon, SITES.seineMusicale.lat, 150, 2014, null], // seine-musicale
  [SITES.aquatics.lon, SITES.aquatics.lat, 70, 2021, null], // aquatics
  [SITES.triangle.lon, SITES.triangle.lat, 105, 2021, null], // triangle
];

import type { CityContext, CityLayer } from '../../city/types';
import type { Kit } from '../../city/layers/old-kit';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import { QUALITY } from './landmarks-early-parts';
import { brooklynBridge, boroughHall, castleClinton, castleWilliams, ellis, fortJay, highBridge, highBridgeTower, liberty, RESERVED_HARBOUR } from './landmarks-early-harbour';
import {
  RESERVED_SITES,
  cityHall,
  crystalPalace,
  federalHall,
  fortAmsterdam,
  fraunces,
  fultonMarket,
  grandCentralDepot,
  latting,
  merchants,
  reservoir,
  stPatricks,
  stPauls,
  stadtHuys,
  trinity,
  tweed,
  wallStreet,
  washingtonArch,
} from './landmarks-early-sites';

/**
 * New York's landmarks before 1900, baked by the generic old-landmarks layer
 * (src/city/layers/landmarks-old.ts: one mesh per material, the year one
 * uniform, so setYear costs nothing). Each rises through its building years
 * and sinks when it burned or was pulled down; windows and lamps light at night.
 *
 * - New Amsterdam: Fort Amsterdam (1626-1790) with its church and governor's
 *   house (burned 1741), the windmill, the Stadt Huys (1642-1699), the Wall
 *   Street palisade (1653-1699); Government House (1790-1815).
 * - Churches: Trinity (1698, burned in the Great Fire of 1776; 1790-1839;
 *   Upjohn's 1846), St Paul's Chapel (1766, steeple 1794), St Patrick's
 *   Cathedral (1858-79, spires 1888).
 * - The civic city: Fraunces Tavern (1719), City Hall/Federal Hall
 *   (1700-1812) and the Custom House (1842), City Hall (1812), the Merchants'
 *   Exchanges (1827, burned 1835; 1842), Fulton Market (1822; 1883-1948),
 *   the Tweed Courthouse (1881), Grand Central Depot (1871-1910).
 * - Uptown: the Croton Reservoir (1842-1899), the Crystal Palace (1853-58),
 *   the Latting Observatory (1853-56), the Washington Square Arch (1892).
 * - The harbour and the bridges: Castle Clinton and Castle William (1811,
 *   Castle Garden's roof 1845, the Aquarium storey 1896-1941), Fort Jay, the
 *   Brooklyn Bridge (1869-83), the Statue of Liberty on Fort Wood (1886),
 *   Ellis Island (1892, burned 1897; 1900), Brooklyn City Hall (1848), the
 *   High Bridge (1848; its steel river arch 1928).
 *
 * Trinity's first church burns down a few seconds into the Great Fire of
 * 1776 moment ('great-fire-1776'); the moments layer plays the fire itself.
 */
export function landmarksEarly(): CityLayer {
  return oldLandmarksLayer({
    id: 'landmarks-early',
    build(kit: Kit, c: CityContext) {
      const lite = c.lite;
      QUALITY.lite = lite;
      fortAmsterdam(kit, lite);
      stadtHuys(kit);
      fraunces(kit);
      wallStreet(kit, lite);
      trinity(kit, lite);
      stPauls(kit);
      federalHall(kit);
      cityHall(kit, lite);
      tweed(kit);
      merchants(kit);
      fultonMarket(kit);
      stPatricks(kit, lite);
      reservoir(kit);
      crystalPalace(kit, lite);
      latting(kit);
      grandCentralDepot(kit, lite);
      washingtonArch(kit);
      brooklynBridge(kit, lite);
      liberty(kit, lite);
      castleClinton(kit);
      castleWilliams(kit);
      fortJay(kit);
      ellis(kit);
      boroughHall(kit);
      highBridge(kit, lite);
      highBridgeTower(kit);
    },
    burn: { moment: 'great-fire-1776', window: [1776.55, 1776.95], delay: 4, duration: 8 },
  });
}

/** Ground the early landmarks hold, [lon, lat, radius m, from, to | null]: the city fabric and trees keep clear of it. */
export const RESERVED_EARLY: [number, number, number, number, number | null][] = [...RESERVED_SITES, ...RESERVED_HARBOUR];

/**
 * The tallest of these landmarks through the years (for CityPanel.landmarks: {name, h metres, from, to}).
 * After 1890 the New York World Building (94 m) and the skyscrapers take over.
 */
export const TALLEST_EARLY: { name: string; h: number | null; from: number; to: number }[] = [
  { name: 'Fort Amsterdam', h: 8, from: 1626, to: 1642 },
  { name: 'St Nicholas Church, Fort Amsterdam', h: 25, from: 1642, to: 1698 },
  { name: 'Trinity Church', h: 53, from: 1698, to: 1776.7 },
  { name: 'Trinity Church', h: 61, from: 1790, to: 1796 },
  { name: 'St Paul’s Chapel', h: 66, from: 1796, to: 1846.4 },
  { name: 'Trinity Church', h: 86, from: 1846.4, to: 1853.5 },
  { name: 'Latting Observatory', h: 96, from: 1853.5, to: 1856.7 },
  { name: 'Trinity Church', h: 86, from: 1856.7, to: 1890 },
];

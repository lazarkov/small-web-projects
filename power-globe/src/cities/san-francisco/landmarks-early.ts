import type { CityContext, CityLayer } from '../../city/types';
import type { Kit } from '../../city/layers/old-kit';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import { RESERVED_EARLY as RESERVED, Site } from './landmarks-early-sites';
import { goldenGateForts, missionDolores, presidio, yerbaBuena } from './landmarks-early-spanish';
import { alcatraz, cityHall, conservatory, ferryBuilding, landsEnd, millsBuilding, mint, montgomeryBlock, nobHill, palace, stMarys, telegraphHill, templeEmanuEl } from './landmarks-early-victorian';

/**
 * San Francisco's landmarks before 1900, at their true places and sizes:
 * Mission Dolores, the Presidio, the Castillo de San Joaquín and Fort Point,
 * Yerba Buena's custom house and its flags, the Montgomery Block, Old
 * St. Mary's, Telegraph Hill's signal station, Alcatraz's lighthouse and
 * citadel, the Mint, the Palace Hotel, the old City Hall, the Ferry Building,
 * the Mills Building, Temple Emanu-El, the Nob Hill mansions, the Cliff
 * House, the Sutro Baths and the Conservatory of Flowers.
 *
 * Baked by the generic old-landmarks layer (src/city/layers/landmarks-old.ts):
 * one mesh per material, the year a single uniform, so setYear costs
 * nothing. Each piece rises through its building years and sinks when it is
 * demolished or burns; windows light up at night. What the fire of 1906
 * destroyed burns down a few seconds into the 'quake-1906' moment (the
 * moments layer plays the fire itself); the shells it left stand until they
 * were cleared. Sites stand on the city's ground (CityConfig.ground), so
 * the hills carry them.
 */
export function landmarksEarly(): CityLayer {
  return oldLandmarksLayer({
    id: 'landmarks-early',
    build(kit: Kit, c: CityContext) {
      const s = new Site(kit, c);
      const lite = c.lite;
      missionDolores(s, lite);
      presidio(s, lite);
      goldenGateForts(s, lite);
      yerbaBuena(s, lite);
      montgomeryBlock(s, lite);
      stMarys(s, lite);
      telegraphHill(s, lite);
      alcatraz(s, lite);
      mint(s, lite);
      palace(s, lite);
      cityHall(s, lite);
      ferryBuilding(s, lite);
      millsBuilding(s, lite);
      templeEmanuEl(s, lite);
      nobHill(s, lite);
      landsEnd(s, lite);
      conservatory(s, lite);
    },
    // The fire after the earthquake of 18 April 1906: the Palace Hotel, City Hall, the Nob Hill mansions and the rest go a few seconds in.
    burn: { moment: 'quake-1906', window: [1905.9, 1906.6], delay: 4, duration: 9 },
  });
}

/** Ground the early landmarks hold, [lon, lat, radius m, from, to | null]: list it in CityConfig.reserved(). */
export const RESERVED_EARLY: [number, number, number, number, number | null][] = RESERVED;

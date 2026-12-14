import type { CityContext, CityLayer } from '../../city/types';
import { groundAt } from '../../city/ground';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import type { Kit, Life } from '../../city/layers/old-kit';
import {
  EARLY,
  adobeChurch,
  avilaAdobe,
  bakerBlock,
  banningHouse,
  bradbury,
  cityHall1888,
  courthouse,
  drumBarracks,
  firehouse,
  fortMoore,
  garnierBlock,
  laGrande,
  longWharf,
  lummis,
  masonicHall,
  mercedTheatre,
  missionQuad,
  molino,
  montereyAdobe,
  picoHouse,
  plazaChurch,
  sanFernandoConvento,
  sanGabriel,
  sepulvedaHouse,
  templeMarket,
  vibiana,
  type EarlySite,
} from './landmarks-early-sites';
import { buildFields, FIELDS_RESERVED } from './landmarks-early-fields';

/**
 * Los Angeles before 1900: the pueblo's Plaza Church and Avila Adobe, the
 * Italianate and Second Empire blocks round the Plaza, downtown's market
 * house, City Hall, court house, cathedral and the Bradbury Building, La
 * Grande Station, Fort Moore, the missions of San Gabriel and San Fernando,
 * the ranchos and Wilmington's houses, and the Long Wharf at Santa Monica.
 * Each rises through its building years and sinks when it was demolished;
 * windows and clock faces light up at night. Baked by the generic
 * old-landmarks layer (one mesh per material, the year a single uniform),
 * so setYear costs nothing.
 */
export function landmarksEarly(): CityLayer {
  return oldLandmarksLayer({
    id: 'landmarks-early',
    build(kit: Kit, c: CityContext) {
      buildEarly(kit, c);
    },
  });
}

function buildEarly(kit: Kit, c: CityContext): void {
  const lite = c.lite;
  /** Place a site's model (its frame and base on the ground) and start a piece with this life. */
  const at = (s: EarlySite, life: Life): number => {
    const [x, z] = c.toXZ(s.lon, s.lat);
    const y = groundAt(x, z);
    kit.place(x, y, z, s.heading);
    kit.piece(life, y);
    return y;
  };
  const E = EARLY;

  // the pueblo
  at(E.plazaChurch, { from: 1822.9, rise: 4.5 });
  plazaChurch(kit);
  at(E.avila, { from: 1818.6, rise: 1.2 });
  avilaAdobe(kit);

  // round the Plaza
  at(E.masonic, { from: 1858.7, rise: 0.8 });
  masonicHall(kit);
  at(E.pico, { from: 1870.5, rise: 1.3 });
  picoHouse(kit);
  at(E.merced, { from: 1870.8, rise: 1 });
  mercedTheatre(kit);
  at(E.baker, { from: 1878.6, to: 1942.2, rise: 1.5, fall: 0.6 });
  bakerBlock(kit, lite);
  at(E.firehouse, { from: 1884.6, rise: 0.8 });
  firehouse(kit);
  at(E.sepulveda, { from: 1887.6, rise: 0.8 });
  sepulvedaHouse(kit);
  at(E.garnier, { from: 1890.6, rise: 0.8 });
  garnierBlock(kit);

  // downtown
  at(E.templeMarket, { from: 1859.8, to: 1925.6, rise: 1, fall: 0.6 });
  templeMarket(kit);
  at(E.cityHall1888, { from: 1888.8, to: 1928.3, rise: 1.2, fall: 0.5 });
  cityHall1888(kit);
  at(E.courthouse, { from: 1891.1, to: 1935.8, rise: 2.8, fall: 0.9 });
  courthouse(kit, lite);
  at(E.vibiana, { from: 1876.3, rise: 4.8 });
  vibiana(kit);
  at(E.bradbury, { from: 1893.5, rise: 1.5 });
  bradbury(kit);
  {
    const y = at(E.laGrande, { from: 1893.8, rise: 0.8 });
    laGrande(kit, { from: 1893.8, to: 1946.5, rise: 0.8, fall: 0.5 }, { from: 1893.8, to: 1933.3, rise: 0.8, fall: 0.3 }, y);
  }

  // Fort Moore: thrown up in 1847, eroding away by the mid-1850s
  {
    const y = at(E.fortMoore, { from: 1847.55, rise: 0.4 });
    fortMoore(kit, { from: 1847.55, to: 1849, rise: 0.4, fall: 6 }, { from: 1847.5, to: 1853, rise: 0.1, fall: 0.4 }, y);
  }

  // the missions
  {
    const y = at(E.sanGabriel, { from: 1805, rise: 9 });
    sanGabriel(kit, { from: 1805, rise: 9 }, { from: 1805, to: 1812.95, rise: 3, fall: 0.05 }, { from: 1816, rise: 3 }, y);
    at(E.sanGabrielQuad, { from: 1800, rise: 12 });
    missionQuad(kit, 56, 8, 5, ['n', 's', 'e'], lite);
  }
  at(E.sanFernando, { from: 1822, rise: 10 });
  sanFernandoConvento(kit);
  at(E.sanFernandoChurch, { from: 1806.5, rise: 2.5 });
  adobeChurch(kit, 10, 50, 8.5);
  at(E.molino, { from: 1816.5, rise: 1 });
  molino(kit);

  // ranchos, Wilmington, the coast
  at(E.cerritos, { from: 1844.6, rise: 1.2 });
  montereyAdobe(kit, 30, 9, 22, 7, lite);
  at(E.ranchito, { from: 1853, rise: 1.5 });
  montereyAdobe(kit, 22, 8, 12, 6.5, lite);
  at(E.banning, { from: 1864.5, rise: 1 });
  banningHouse(kit);
  if (!lite) {
    at(E.drum, { from: 1862.5, rise: 0.8 });
    drumBarracks(kit);
  }
  at(E.lummis, { from: 1910, rise: 13 });
  lummis(kit);
  at(E.longWharf, { from: 1894.3, to: 1920.5, rise: 1.2, fall: 1 });
  longWharf(kit, lite);

  // the vineyards, orchards and zanjas round the pueblo (landmarks-early-fields.ts)
  buildFields(kit, c);
}

/** Ground this file's landmarks stand on, [lon, lat, radius in metres, from year, to year (null: still there)]: the city fabric keeps clear of it. */
export const RESERVED_EARLY: [number, number, number, number, number | null][] = Object.values(EARLY)
  .filter((s) => s.r > 0)
  .map((s): [number, number, number, number, number | null] => [s.lon, s.lat, s.r, s.from, s.to])
  // The vineyards' ground, built on only once they are subdivided.
  .concat(FIELDS_RESERVED);

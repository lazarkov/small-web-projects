import type { CityAir, CitySky, CityWater } from '../../city/config';
import { airBump, airRamp } from '../../city/layers/atmosphere';

/**
 * London's air and water - the grey city.
 *
 * The air: a damp island sky, softly hazy even on a clear day. London burned
 * sea coal from the 13th century (Edward I's ban of 1306 did not hold), and
 * by the 17th the smoke hung over the City (John Evelyn's "Fumifugium",
 * 1661); the Victorian metropolis of coal fires, gasworks and steam had its
 * "pea-soupers", yellow-brown fogs, worst from the 1870s to the 1950s - the
 * Great Smog of December 1952 the darkest. The Clean Air Act of 1956 ended
 * the coal smoke, and the air cleared through the 1960s and 70s; today's is
 * a light, pearly haze.
 *
 * The light: oil lamps on the streets from 1694, the world's first gas
 * street lighting on Pall Mall in 1807 and across the city by the 1820s,
 * electric light from the 1880s - and the blackout of September 1939 to
 * April 1945 (dimmed from September 1944), when the city went dark.
 *
 * The colours: a soft, pale blue sky, a pearl-grey horizon, a cool grey fog;
 * the Thames a tidal grey-green, brown with silt.
 */

export const LONDON_SKY: CitySky = {
  air(y: number): CityAir {
    // The haze: damp air always; the coal city's thick air from the 17th century, thickest 1870-1955; clearing after 1956.
    const haze =
      0.74 +
      0.1 * airRamp(1550, 1700, y) +
      0.22 * airRamp(1820, 1880, y) * (1 - airRamp(1956, 1975, y)) +
      0.12 * airBump(1946, 1950, 1953, 1958, y) -
      0.06 * airRamp(1985, 2015, y);
    // The smoke's brown: the old city's coal smoke, the Victorian pea-soupers, the post-war smogs to the Clean Air Act.
    let smog =
      0.05 * airRamp(1600, 1700, y) +
      0.17 * airBump(1830, 1875, 1940, 1960, y) +
      0.12 * airBump(1945, 1950, 1953, 1962, y) +
      0.06 * airBump(1960, 1965, 1970, 1980, y);
    smog *= 1 - 0.85 * airRamp(1956, 1972, y);
    // The light: oil lamps, then gas from 1807, electric from the 1880s, the modern city's glow.
    let lightPol =
      0.02 +
      0.04 * airRamp(1694, 1760, y) +
      0.1 * airRamp(1807, 1850, y) +
      0.16 * airRamp(1880, 1935, y) +
      0.62 * airRamp(1950, 1990, y);
    // The blackout: lights out from September 1939, the "dim-out" from September 1944, lit again in April 1945.
    lightPol -= 0.24 * airBump(1939.6, 1939.75, 1944.6, 1945.3, y);
    return { haze, smog: Math.max(0, smog), lightPol: Math.max(0, Math.min(1, lightPol)) };
  },
  // A low northern sun: midday from the south, then the long afternoon west toward a sunset over Windsor.
  clock: [
    [0, 42, 195],
    [0.22, 25, 225],
    [0.38, 7.5, 247],
    [0.5, 1.2, 256],
    [0.58, -2.5, 262],
    [0.72, -8, 271],
    [1, -22, 288],
  ],
  // The moon over the river to the south-east (over Greenwich, seen from the City).
  moon: [32, 135],
  // A pale, washed blue; a cool, silvery golden hour; a grey-blue night.
  daySky: 0xb4c6dc,
  goldSky: 0xd9c2b0,
  nightSky: 0x2c3a58,
  dayGround: 0x6f6a60,
  cityGround: 0x4a3a2c,
  // The pea-souper's yellow-brown.
  smog: 0x8a7a58,
  // London's grey: the horizon cooled and dulled.
  fogTint: 0xe8ebef,
};

/** The Thames: a tidal river, grey-green and brown with silt; the docks and canals darker and stiller. Linear RGB. */
export const LONDON_WATER: CityWater = {
  deep: [0.028, 0.05, 0.052],
  shelf: [0.05, 0.075, 0.068],
  river: [0.036, 0.058, 0.054],
};

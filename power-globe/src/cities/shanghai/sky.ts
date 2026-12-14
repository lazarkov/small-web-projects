import type { CityAir, CitySky, CityWater } from '../../city/config';
import { airBump, airRamp } from '../../city/layers/atmosphere';

/**
 * Shanghai's air and water. The air: the damp haze of the delta over the old
 * town, the coal smoke of the treaty port's mills and steamers (1880s-1940s),
 * the heavy industrial smog of the planned economy (1950s-1990s), the worst
 * of it around 2013, clearer since. Light: oil lamps, gas on the Bund from
 * 1865, electric light from 1882, the darkened city of the war and its
 * aftermath (1937-1949), then the blaze of the reform city. The Huangpu and
 * Suzhou Creek: brown-green, silty.
 */
export const SHANGHAI_SKY: CitySky = {
  air(y: number): CityAir {
    const haze = 0.78 + 0.18 * airRamp(1870, 1930, y) + 0.32 * airBump(1955, 1975, 2000, 2016, y) - 0.14 * airRamp(2014, 2022, y);
    const smog = 0.12 * airBump(1880, 1910, 1940, 1955, y) + 0.36 * airBump(1958, 1975, 2005, 2018, y);
    let lightPol = 0.02 + 0.06 * airRamp(1865, 1882, y) + 0.16 * airRamp(1882, 1935, y) + 0.7 * airRamp(1985, 2012, y) + 0.06 * airRamp(1950, 1980, y);
    lightPol -= 0.12 * airBump(1937.6, 1938, 1948, 1950, y);
    return { haze, smog, lightPol: Math.max(0, Math.min(1, lightPol)) };
  },
  daySky: 0xb4c4d6,
  goldSky: 0xe2c2a4,
  nightSky: 0x2b3554,
  dayGround: 0x6e6a58,
  cityGround: 0x4a3e30,
  smog: 0x8e8670,
  fogTint: 0xeef0ee,
};

/** The Huangpu: brown-green and silty; the Yangtze's estuary muddier still. Linear RGB. */
export const SHANGHAI_WATER: CityWater = {
  deep: [0.05, 0.06, 0.045],
  shelf: [0.08, 0.085, 0.06],
  river: [0.055, 0.065, 0.048],
};

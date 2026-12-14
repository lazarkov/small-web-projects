import type { CityAir, CitySky, CityWater } from '../../city/config';
import { airBump, airRamp } from '../../city/layers/atmosphere';

/**
 * Paris's air and water. The air: clear over the old city (wood smoke
 * only), the coal smoke of the railways and the factories of the
 * faubourgs and the banlieue (1850s-1950s), a little of the 1960s' smog
 * (less than London's or Tokyo's: Paris had little heavy industry inside
 * the walls), clearer since the 1980s; a soft, silvery haze over the
 * limestone city. Light: the oil lanterns of 1667, the gas lamps of the
 * "Ville Lumière" from the 1830s, electric light from the 1880s - and the
 * blackout of 1939-1944, when the city's lights were dimmed. The Seine: a
 * green-grey river.
 */
export const PARIS_SKY: CitySky = {
  air(y: number): CityAir {
    const haze = 0.66 + 0.22 * airRamp(1850, 1910, y) + 0.4 * airBump(1945, 1958, 1970, 1988, y) - 0.12 * airRamp(1985, 2015, y);
    const smog = 0.1 * airBump(1855, 1900, 1935, 1958, y) + 0.32 * airBump(1950, 1960, 1970, 1988, y);
    let lightPol = 0.02 + 0.05 * airRamp(1667, 1760, y) + 0.1 * airRamp(1830, 1870, y) + 0.18 * airRamp(1885, 1937, y) + 0.62 * airRamp(1950, 1990, y);
    // The blackout and the occupation: lights dimmed from September 1939 to the Liberation.
    lightPol -= 0.2 * airBump(1939.6, 1939.8, 1944.6, 1945.2, y);
    return { haze, smog, lightPol: Math.max(0, Math.min(1, lightPol)) };
  },
  // A soft blue sky; a pearl-grey horizon over the river; warm limestone under it.
  daySky: 0xb6cbe6,
  goldSky: 0xe4bea6,
  nightSky: 0x2f3f63,
  dayGround: 0x766a5a,
  cityGround: 0x4e3a28,
  smog: 0x8c7c64,
  fogTint: 0xf4f5f8,
};

/** The Seine: green-grey, a little silty; the canals darker. Linear RGB. */
export const PARIS_WATER: CityWater = {
  deep: [0.03, 0.06, 0.065],
  shelf: [0.05, 0.085, 0.08],
  river: [0.034, 0.066, 0.064],
};

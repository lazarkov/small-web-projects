import type { CityAir, CitySky, CityWater } from '../../city/config';
import { airBump, airRamp } from '../../city/layers/atmosphere';

/**
 * San Francisco's air and water - the fog city.
 *
 * The air: clean Pacific air off the ocean, cool and damp - the marine layer
 * softens the far hills even on a clear day, and in summer the fog bank
 * stands off the coast and pours in through the Golden Gate and over the
 * hills each afternoon (the fog itself: fog.ts). The city never burned
 * much coal (it had none; its fuel came by ship); its smoke was the Gold
 * Rush town's stoves and the fires of 1849-51 and 1906 (the moments), and
 * the Bay Area's car smog of the 1950s-70s, cleared by California's air
 * laws (the Bay Area Air Pollution Control District from 1955, catalytic
 * converters from 1975).
 *
 * The light: the Gold Rush town's whale-oil and camphene lamps, gas street
 * lamps from 1854 (the San Francisco Gas Company), the California Electric
 * Light Company's arc lamps from 1879 - the first company in the country to
 * sell electric light - and the electric city from the 1890s; the West
 * Coast's wartime dim-out from August 1942 to the autumn of 1943.
 *
 * The colours: a clear, cool Californian blue, a pearl-white fog on the
 * horizon, a warm gold at sunset over the Pacific, a blue night; the bay a
 * cold grey-green, the ocean a deeper slate blue.
 */

export const SF_SKY: CitySky = {
  air(y: number): CityAir {
    // The marine layer's haze always; the Gold Rush town's stove smoke; the post-war car smog; clearer since the 1980s.
    const haze =
      0.8 +
      0.06 * airBump(1849, 1852, 1870, 1900, y) +
      0.1 * airBump(1945, 1955, 1968, 1985, y) -
      0.05 * airRamp(1985, 2010, y);
    const smog =
      0.04 * airBump(1849, 1851, 1880, 1910, y) +
      0.03 * airBump(1880, 1900, 1930, 1945, y) +
      0.12 * airBump(1945, 1955, 1966, 1982, y);
    // The light: oil and camphene lamps, gas from 1854, electric arc lamps from 1879, the electric city, the modern glow.
    let lightPol =
      0.02 +
      0.05 * airRamp(1849, 1853, y) +
      0.08 * airRamp(1854, 1875, y) +
      0.16 * airRamp(1879, 1915, y) +
      0.62 * airRamp(1945, 1990, y);
    // The wartime dim-out of the Pacific coast (August 1942 - October 1943).
    lightPol -= 0.12 * airBump(1942.55, 1942.7, 1943.7, 1943.85, y);
    return { haze, smog: Math.max(0, smog), lightPol: Math.max(0, Math.min(1, lightPol)) };
  },
  // The afternoon sun from the south-west (it models the hills), then on west to a sunset over the Pacific, beyond the Golden Gate.
  clock: [
    [0, 44, 226],
    [0.22, 30, 245],
    [0.38, 14, 262],
    [0.5, 3.5, 274],
    [0.58, -2.5, 281],
    [0.72, -8, 290],
    [1, -21, 305],
  ],
  // The moon rising over the East Bay hills, seen from the city.
  moon: [30, 115],
  // A clear, cool Californian blue; a warm Pacific sunset; a deep blue night.
  daySky: 0xa8c4e6,
  goldSky: 0xe8c2a2,
  nightSky: 0x26365c,
  // The summer-gold grass of the hills.
  dayGround: 0x7c7258,
  cityGround: 0x4a3c2e,
  smog: 0x9a8a68,
  // The fog's pearl white on the horizon.
  fogTint: 0xeef2f7,
};

/** The bay: cold, grey-green and silty; the Pacific a deeper slate blue; the creeks and lakes still and dark. Linear RGB. */
export const SF_WATER: CityWater = {
  deep: [0.022, 0.05, 0.068],
  shelf: [0.05, 0.08, 0.08],
  river: [0.03, 0.055, 0.055],
};

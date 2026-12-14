import type { CityAir, CitySky, CityWater } from '../../city/config';
import { airBump, airRamp } from '../../city/layers/atmosphere';

/**
 * Los Angeles's air, light and water.
 *
 * The air: the clear, dry air of the pueblo and the ranchos (dust from the
 * cattle and the river bed in the dry season); the smoke of the oil boom's
 * boilers and the brick kilns from the 1890s; then the smog - first noticed
 * as a "gas attack" in July 1943, at its worst from the 1950s to the early
 * 1970s, the brown layer held under the basin's inversion against the San
 * Gabriels; cleared step by step by California's air laws (the Air
 * Pollution Control District from 1947, catalytic converters from 1975,
 * reformulated fuels in the 1990s), though a summer haze is still there.
 *
 * The light: the pueblo's candles and oil lamps; gas street lamps from
 * 1867; the electric arc lamps on their tall masts from 1882 (Los Angeles
 * was among the first cities lit electrically); the electric streets and
 * signs of the boom city; the West Coast's wartime dim-out (August 1942 to
 * the autumn of 1943); then the vast orange grid of the postwar basin seen
 * from the hills.
 *
 * The colours: a warm, pale Californian blue, the gold and rose of a sunset
 * over Santa Monica Bay, a deep blue night; the dry, golden-olive hills.
 * The Pacific is a deep blue, greener over the shallows of the bay.
 */
export const LA_SKY: CitySky = {
  air(y: number): CityAir {
    const haze =
      0.7 +
      0.05 * airRamp(1880, 1920, y) +
      0.12 * airBump(1920, 1935, 1940, 1945, y) +
      0.42 * airBump(1943, 1955, 1972, 1995, y) -
      0.1 * airRamp(1995, 2020, y);
    const smog =
      0.06 * airBump(1892, 1905, 1925, 1940, y) +
      0.12 * airBump(1938, 1943.5, 1948, 1952, y) +
      0.45 * airBump(1947, 1955, 1970, 1992, y) +
      0.06 * airBump(1990, 2000, 2030, 2040, y);
    let lightPol =
      0.02 +
      0.05 * airRamp(1867, 1880, y) +
      0.1 * airRamp(1882, 1900, y) +
      0.18 * airRamp(1900, 1930, y) +
      0.62 * airRamp(1946, 1985, y);
    // The Pacific coast's wartime dim-out.
    lightPol -= 0.14 * airBump(1942.55, 1942.7, 1943.7, 1943.85, y);
    return { haze, smog: Math.max(0, smog), lightPol: Math.max(0, Math.min(1, lightPol)) };
  },
  // The afternoon sun from the south-west over the basin (it models the hills), then down into the Pacific off Santa Monica Bay.
  clock: [
    [0, 46, 215],
    [0.22, 32, 238],
    [0.38, 16, 255],
    [0.5, 4, 266],
    [0.58, -2.5, 272],
    [0.72, -8, 282],
    [1, -21, 300],
  ],
  // The moon rising over the San Gabriels and the desert, seen from the basin.
  moon: [32, 110],
  daySky: 0xaac4e2,
  goldSky: 0xf0bf96,
  nightSky: 0x24304f,
  // The golden-olive grass and chaparral of the hills.
  dayGround: 0x8a7a56,
  cityGround: 0x55412c,
  // Los Angeles smog's yellow-brown.
  smog: 0xa48c62,
  // A warm, dusty haze on the horizon.
  fogTint: 0xf6efe4,
};

/** The Pacific: deep blue offshore, a greener shelf over the bay's shallows; the concrete river and the creeks thin and grey-green. Linear RGB. */
export const LA_WATER: CityWater = {
  deep: [0.012, 0.042, 0.078],
  shelf: [0.035, 0.085, 0.095],
  river: [0.045, 0.062, 0.055],
};

import type { CitySky, CityWater } from '../../city/config';
import { airBump, airRamp, industrialAir } from '../../city/layers/atmosphere';

/**
 * New York's air and water. Clear sea air over the Dutch and colonial town;
 * the coal smoke of the gaslit and industrial city from the 1850s (the
 * harbour's steamers, the gasworks, the els' locomotives to 1903); the smog
 * of the 1950s and 60s (the Thanksgiving smog of 1966, the apartment-house
 * incinerators) and the Clean Air Act's clearer air after 1970; light
 * pollution from the gas lamps of the 1820s to the electric city. A
 * sea-light tint on the haze, a little bluer than an inland city's.
 */
export const NY_SKY: CitySky = {
  air(y) {
    const a = industrialAir(y);
    // Steam and coal earlier and heavier in the port; 1966's smog the worst; cleaner faster after 1970.
    a.haze += 0.1 * airBump(1850, 1880, 1920, 1950, y) + 0.12 * airBump(1960, 1965, 1967, 1972, y);
    a.smog += 0.06 * airBump(1850, 1880, 1930, 1955, y) + 0.08 * airBump(1960, 1965, 1967, 1971, y) - 0.12 * airRamp(1970, 1985, y) * airRamp(1960, 1970, y);
    a.smog = Math.max(0, a.smog);
    // Gas lamps on the streets from 1825, earlier than the generic curve.
    a.lightPol = Math.min(1, a.lightPol + 0.05 * airRamp(1825, 1880, y) * (1 - airRamp(1900, 1935, y)));
    return a;
  },
  // An afternoon sun from the south-west (lighting the skyline seen from the harbour), setting west over New Jersey.
  clock: [
    [0, 50, 205],
    [0.22, 28, 235],
    [0.38, 8, 260],
    [0.5, 1.2, 270],
    [0.58, -2.5, 276],
    [0.72, -8, 284],
    [1, -22, 298],
  ],
  // The moon rising over Brooklyn and Queens, seen from the harbour.
  moon: [30, 125],
  fogTint: 0xf0f4fa,
};

/** The harbour: the grey-green of a tidal estuary meeting the Atlantic; the rivers a touch browner. Linear RGB. */
export const NY_WATER: CityWater = {
  deep: [0.016, 0.05, 0.066],
  shelf: [0.04, 0.085, 0.085],
  river: [0.024, 0.055, 0.056],
};

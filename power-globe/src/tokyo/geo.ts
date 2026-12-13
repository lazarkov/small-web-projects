/**
 * Tokyo's local frame: a flat plane around the Imperial Palace, 1 unit = 10 m,
 * x east and z south. Over the city's 60 km the error of treating the Earth
 * as flat here is under a metre - nothing a viewer could see.
 */
export const ORIGIN: [number, number] = [139.7528, 35.6852];
const M_PER_DEG_LAT = 110_950;
const M_PER_DEG_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);
/** Metres per scene unit. */
export const UNIT = 10;

export function toXZ(lon: number, lat: number): [number, number] {
  return [((lon - ORIGIN[0]) * M_PER_DEG_LON) / UNIT, (-(lat - ORIGIN[1]) * M_PER_DEG_LAT) / UNIT];
}
export function toLonLat(x: number, z: number): [number, number] {
  return [ORIGIN[0] + (x * UNIT) / M_PER_DEG_LON, ORIGIN[1] - (z * UNIT) / M_PER_DEG_LAT];
}
/** The area the stage draws: Tokyo Bay to the Tama hills, [west, south, east, north]. */
export const BOUNDS: [number, number, number, number] = [139.45, 35.45, 140.1, 35.85];

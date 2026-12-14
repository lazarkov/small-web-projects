/**
 * A city's local frame: a flat plane around the city's historic centre,
 * 1 unit = 10 m, x east and z south. Over a city's 60 km the error of
 * treating the Earth as flat here is under a metre - nothing a viewer could see.
 *
 * The frame is set per city at runtime (`setFrame`, called by the stage
 * before any layer is built). `ORIGIN` and `BOUNDS` are live bindings: read
 * them when you need them (in init or later), never copy them into a
 * module-level constant - the module may be loaded before the frame is set.
 */
export let ORIGIN: [number, number] = [0, 0];
/** The area the stage draws, [west, south, east, north]. */
export let BOUNDS: [number, number, number, number] = [0, 0, 0, 0];
const M_PER_DEG_LAT = 110_950;
let M_PER_DEG_LON = 111_320;
/** Metres per scene unit. */
export const UNIT = 10;

/** Put the frame on a city: its origin [lon, lat] and the area drawn [w, s, e, n]. */
export function setFrame(origin: [number, number], bounds: [number, number, number, number]): void {
  ORIGIN = [origin[0], origin[1]];
  BOUNDS = [bounds[0], bounds[1], bounds[2], bounds[3]];
  M_PER_DEG_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);
}

/** Metres per degree of longitude and latitude at the frame's origin. */
export function metresPerDegree(): [number, number] {
  return [M_PER_DEG_LON, M_PER_DEG_LAT];
}

export function toXZ(lon: number, lat: number): [number, number] {
  return [((lon - ORIGIN[0]) * M_PER_DEG_LON) / UNIT, (-(lat - ORIGIN[1]) * M_PER_DEG_LAT) / UNIT];
}
export function toLonLat(x: number, z: number): [number, number] {
  return [ORIGIN[0] + (x * UNIT) / M_PER_DEG_LON, ORIGIN[1] - (z * UNIT) / M_PER_DEG_LAT];
}

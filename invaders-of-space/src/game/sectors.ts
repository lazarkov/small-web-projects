import { Vector3 } from 'three';

/**
 * Space round a world, cut into eight sectors: four slices of longitude,
 * north and south of the equator. Defences are deployed into a sector;
 * attacks come in over one. Earth's sectors are named for the ground
 * below them, and each has three cities to protect.
 */

/** A world's radius in the battle's units: every orbit and range is measured against it. */
export const R = 10;

export const SECTORS = 8;
export type SectorId = number;

/** Western edge of each slice of longitude, degrees. */
const LON0 = [-140, -30, 60, 150];
const SLICE = ['AMERICAS', 'EURAFRICA', 'ASIA', 'PACIFIC'];

export interface SectorDef {
  id: SectorId;
  name: string;
  short: string;
  north: boolean;
  lon0: number;
  /** Width of the slice, degrees. */
  width: number;
  /** Centre: latitude and longitude, degrees. */
  lat: number;
  lon: number;
}

export const SECTOR_DEFS: SectorDef[] = Array.from({ length: SECTORS }, (_, id) => {
  const slice = id % 4;
  const north = id < 4;
  return {
    id,
    name: `${north ? 'N' : 'S'}. ${SLICE[slice]}`,
    short: `${'ABCD'[slice]}${north ? 1 : 2}`,
    north,
    lon0: LON0[slice],
    width: (LON0[(slice + 1) % 4] - LON0[slice] + 360) % 360,
    lat: north ? 35 : -35,
    lon: LON0[slice] + ((LON0[(slice + 1) % 4] - LON0[slice] + 360) % 360) / 2,
  };
});

/** Which sector a latitude and longitude falls in. */
export function sectorAt(lat: number, lon: number): SectorId {
  let l = lon;
  while (l < -140) l += 360;
  while (l >= 220) l -= 360;
  const slice = l < -30 ? 0 : l < 60 ? 1 : l < 150 ? 2 : 3;
  return slice + (lat >= 0 ? 0 : 4);
}

/**
 * A point on a sphere of radius r at a latitude and longitude, matching
 * how three.js wraps an equirectangular map round a SphereGeometry.
 */
export function onSphere(lat: number, lon: number, r: number, out = new Vector3()): Vector3 {
  const phi = ((lon + 180) * Math.PI) / 180;
  const la = (lat * Math.PI) / 180;
  return out.set(-Math.cos(phi) * Math.cos(la) * r, Math.sin(la) * r, Math.sin(phi) * Math.cos(la) * r);
}

/** Latitude and longitude of a direction from the centre. */
export function latLonOf(v: Vector3): { lat: number; lon: number } {
  const r = v.length() || 1;
  const lat = (Math.asin(v.y / r) * 180) / Math.PI;
  const phi = Math.atan2(v.z, -v.x);
  let lon = (phi * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  return { lat, lon };
}

export interface CityDef {
  name: string;
  lat: number;
  lon: number;
  sector: SectorId;
}

const CITY_LIST: [string, number, number][] = [
  ['NEW YORK', 40.7, -74], ['LOS ANGELES', 34, -118.2], ['MEXICO CITY', 19.4, -99.1],
  ['SAO PAULO', -23.5, -46.6], ['BUENOS AIRES', -34.6, -58.4], ['LIMA', -12, -77],
  ['LONDON', 51.5, -0.1], ['CAIRO', 30, 31.2], ['LAGOS', 6.5, 3.4],
  ['JOHANNESBURG', -26.2, 28], ['KINSHASA', -4.3, 15.3], ['CAPE TOWN', -33.9, 18.4],
  ['TOKYO', 35.7, 139.7], ['BEIJING', 39.9, 116.4], ['MUMBAI', 19, 72.8],
  ['JAKARTA', -6.2, 106.8], ['PERTH', -31.9, 115.9], ['DARWIN', -12.5, 130.8],
  ['HONOLULU', 21.3, -157.8], ['ANCHORAGE', 61.2, -149.9], ['KAMCHATKA', 53, 158.6],
  ['SYDNEY', -33.9, 151.2], ['AUCKLAND', -36.8, 174.7], ['SUVA', -18.1, 178.4],
];

export const CITIES: CityDef[] = CITY_LIST.map(([name, lat, lon]) => ({ name, lat, lon, sector: sectorAt(lat, lon) }));
export const CITY_HP = 100;

/** Orbits, as multiples of the world's radius. */
export const ORBIT = { low: 1.5, high: 2.15, fleet: 2.9 };

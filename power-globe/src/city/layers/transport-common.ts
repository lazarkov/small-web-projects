import type { CityContext } from '../types';
import type { Lights } from './transport-mat';
import type { Mesher } from './transport-build';
import type { Smoke, LandMask } from './transport-fx';

/** What the transport layer's parts share. */
export interface Shared {
  ctx: CityContext;
  lite: boolean;
  /** Tracks, decks, runways - one merged mesh. */
  mesher: Mesher;
  piers: PierSpec[];
  lights: Lights;
  smoke: Smoke;
  /** Present-day land (null until land.json exists). */
  land: LandMask | null;
  /** Land as it was before the reclamations of modern times (the old shore). */
  oldLand: LandMask | null;
}

/** A pier under a deck: where, which way along, how tall/wide, built when. */
export interface PierSpec {
  x: number;
  /** The ground at its foot (0 on flat ground). */
  y?: number;
  z: number;
  dx: number;
  dz: number;
  h: number;
  w: number;
  len: number;
  opened: number;
  closed: number;
  frac: number;
  color: number;
}

/** The surface water lies at (the land layer's sea level). */
export const WATER_Y = -0.12;

/**
 * Write a yawed, scaled matrix (local x along (dx, dz), y up) into an
 * instance-matrix array at slot i: scale (lx, ly, lz), position (x, y, z).
 */
export function yawMatrix(e: Float32Array | number[], i: number, x: number, y: number, z: number, dx: number, dz: number, lx: number, ly: number, lz: number): void {
  const o = i * 16;
  e[o] = dx * lx;
  e[o + 1] = 0;
  e[o + 2] = dz * lx;
  e[o + 3] = 0;
  e[o + 4] = 0;
  e[o + 5] = ly;
  e[o + 6] = 0;
  e[o + 7] = 0;
  e[o + 8] = -dz * lz;
  e[o + 9] = 0;
  e[o + 10] = dx * lz;
  e[o + 11] = 0;
  e[o + 12] = x;
  e[o + 13] = y;
  e[o + 14] = z;
  e[o + 15] = 1;
}

/** A matrix with local x along a 3D forward vector (pitched), y as near up as it can be, uniform scale s. */
export function forwardMatrix(e: Float32Array, i: number, p: number[], f: number[], s: number, roll = 0): void {
  // y' = up - (up.f) f
  let ux = -f[1] * f[0];
  let uy = 1 - f[1] * f[1];
  let uz = -f[1] * f[2];
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul;
  uy /= ul;
  uz /= ul;
  // z' = f x y'
  let zx = f[1] * uz - f[2] * uy;
  let zy = f[2] * ux - f[0] * uz;
  let zz = f[0] * uy - f[1] * ux;
  if (roll) {
    const c = Math.cos(roll);
    const sn = Math.sin(roll);
    const nux = ux * c + zx * sn;
    const nuy = uy * c + zy * sn;
    const nuz = uz * c + zz * sn;
    zx = zx * c - ux * sn;
    zy = zy * c - uy * sn;
    zz = zz * c - uz * sn;
    ux = nux;
    uy = nuy;
    uz = nuz;
  }
  const o = i * 16;
  e[o] = f[0] * s;
  e[o + 1] = f[1] * s;
  e[o + 2] = f[2] * s;
  e[o + 3] = 0;
  e[o + 4] = ux * s;
  e[o + 5] = uy * s;
  e[o + 6] = uz * s;
  e[o + 7] = 0;
  e[o + 8] = zx * s;
  e[o + 9] = zy * s;
  e[o + 10] = zz * s;
  e[o + 11] = 0;
  e[o + 12] = p[0];
  e[o + 13] = p[1];
  e[o + 14] = p[2];
  e[o + 15] = 1;
}

/** A seeded random number generator (stable layouts between reloads). */
export function rng(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

import type { ColorRepresentation } from 'three';

import { toXZ } from '../geo';
import type { Kit, MatOpts, V } from './modern-kit';

/**
 * The shared shape of a modelled landmark's description: where it stands
 * (heading: the compass bearing of each model's local -z axis), its parts
 * and their lives. Each city lists its own sites (e.g. src/cities/tokyo/sites.ts).
 */

export interface SiteSpec {
  lon: number;
  lat: number;
  /** Bearing of the model's local -z axis, degrees. */
  heading: number;
}

/** [build start, built, demolition start, gone] in years (Infinity: still standing). */
export type Life = [number, number, number, number];

export interface PartDef {
  kit: Kit;
  opts?: MatOpts;
  /** The part's height range, metres: construction rises from y0 to y1. */
  y0: number;
  y1: number;
  life?: Life[];
  /** Instead of `life`: the built height in metres for a year (null: not there). */
  curve?: (year: number) => number | null;
  /** 'x2': built out from both ends of the local x range [x0, x1] toward the middle (a bridge deck). */
  cut?: 'y' | 'x2';
  x0?: number;
  x1?: number;
  /** Red aviation lights. */
  beacons?: V[];
  /** Points of light (lamps along cables): size in pixels. */
  glowPts?: { pts: V[]; color: ColorRepresentation; size: number; day?: number }[];
  /** Tower cranes that ride the construction's top while it rises. */
  cranes?: { x: number; z: number; ry: number; ride?: boolean }[];
  tag?: string;
}

export interface ModelDef {
  id: string;
  site: SiteSpec;
  parts: PartDef[];
}

/** Metres in a site's model frame for a [lon, lat]. */
export function frame(site: SiteSpec): (lon: number, lat: number) => [number, number] {
  const [ox, oz] = toXZ(site.lon, site.lat);
  const a = (-site.heading * Math.PI) / 180;
  const c = Math.cos(a), s = Math.sin(a);
  return (lon, lat) => {
    const [x, z] = toXZ(lon, lat);
    const wx = (x - ox) * 10, wz = (z - oz) * 10;
    return [wx * c - wz * s, wx * s + wz * c];
  };
}

export const INF = Number.POSITIVE_INFINITY;

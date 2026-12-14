import { groundUnder } from '../ground';
import type { CityContext } from '../types';

/** One entry of public/data/<city>/towers.json. */
export interface TowerEntry {
  fp: [number, number][];
  h: number;
  y: number | null;
  name: string | null;
  landmark?: boolean;
}

/** A tower ready to build: footprint in scene units (x, z), height in metres, year built. */
export interface Tower {
  ring: [number, number][];
  h: number;
  y: number;
  name: string | null;
  /** The ground it stands on (scene units; the lowest under its footprint, 0 in a flat city). */
  base: number;
}

/**
 * The towers to build: towers.json (landmarks left to their own layers) or
 * the city's fallback set (CityConfig.towers.fallback); heights capped at
 * towers.maxHeight (default 650 m) against data errors.
 */
export async function loadTowers(ctx: CityContext): Promise<Tower[]> {
  const file = await ctx.data<TowerEntry[]>('towers.json');
  const entries = Array.isArray(file) && file.length ? file : (ctx.city.towers?.fallback?.() ?? []);
  const cap = ctx.city.towers?.maxHeight ?? 650;
  const out: Tower[] = [];
  for (const e of entries) {
    if (e.landmark || !Array.isArray(e.fp) || !(e.h > 0)) continue;
    const ring: [number, number][] = [];
    for (const [lon, lat] of e.fp) {
      const p = ctx.toXZ(lon, lat);
      const q = ring[ring.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05) ring.push(p);
    }
    if (ring.length > 2 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 0.05) ring.pop();
    if (ring.length < 3) continue;
    out.push({ ring, h: Math.min(e.h, cap), y: typeof e.y === 'number' && e.y > 1900 ? e.y : 1995, name: e.name ?? null, base: groundUnder(ring) });
  }
  return out;
}

/**
 * The land layer's data: the shapes it reads from public/data/<city>/, and
 * what to draw while they are missing (the city's own fallbacks from
 * CityConfig.land, else plain land and a growing disc of city).
 */
import { currentCity } from '../current';
import { BOUNDS, ORIGIN, metresPerDegree } from '../geo';

export type LonLat = [number, number];
export type Ring = LonLat[];

export interface LandData {
  land: Ring[];
  holes?: Ring[];
  rivers?: { name: string; width: number; line: LonLat[]; opened?: number | null }[];
  parks?: { name: string; ja?: string; ring: Ring }[];
}
export interface Reclaim {
  year: number;
  ring: Ring;
  name?: string;
  /**
   * Water dug in the city's time (a dock, a canal basin, a reservoir, a park
   * lake): land inside the ring (or `water`) until this year (true: `year`),
   * water from then. Not landfill.
   */
  dug?: boolean | number;
  /** A dug water's outline, when `ring` is empty. */
  water?: Ring;
  /** A dug water filled in again (a closed dock): land from this year. */
  filled?: number | null;
}

/** Water dug in the city's time: land inside `ring` before `year`, water from then (until `filled`, if ever). */
export interface Dug {
  year: number;
  ring: Ring;
  filled?: number;
}

/**
 * reclaim.json split into the land made from the water (with closed docks as
 * land made in the year they were filled) and the water dug from the land.
 */
export function splitReclaim(list: Reclaim[] | null | undefined): { made: Reclaim[]; dug: Dug[] } {
  const made: Reclaim[] = [];
  const dug: Dug[] = [];
  for (const r of list ?? []) {
    if (r.dug != null && r.dug !== false) {
      const ring = r.water?.length ? r.water : r.ring;
      const year = typeof r.dug === 'number' ? r.dug : r.year;
      if (!ring || ring.length < 3 || !Number.isFinite(year)) continue;
      const filled = r.filled ?? undefined;
      dug.push({ year, ring, filled });
      if (filled != null) made.push({ year: filled, ring, name: r.name });
    } else if (r.ring?.length >= 3) made.push(r);
  }
  return { made, dug };
}

/**
 * When a river or canal of land.json was dug: its own `opened`, else the
 * city's CityConfig.land.riverOpened, else (for a city without that hook)
 * the labels' riverFrom years. -1e4: always there.
 */
export function riverBirth(r: { name?: string; opened?: number | null; line: LonLat[] }, i = 0): number {
  if (r.opened != null) return r.opened;
  const city = currentCity();
  const [lon, lat] = r.line[Math.min(i, r.line.length - 1)] ?? [0, 0];
  const hook = city.land?.riverOpened;
  if (hook) return hook(r.name ?? '', lon, lat) ?? -1e4;
  const name = r.name ?? '';
  for (const [re, y] of city.labels?.riverFrom ?? []) if (name && re.test(name)) return y;
  return -1e4;
}
export interface Extent {
  year: number;
  rings: Ring[];
}

let fallback: { city: string; bounds: typeof BOUNDS; land: LandData } | null = null;

/**
 * The land if land.json is missing: the city's own (CityConfig.land.fallback)
 * or simply land everywhere. Made on first use; the same object until the
 * city or its frame changes, so callers may compare it.
 */
export function fallbackLand(): LandData {
  const city = currentCity();
  if (fallback?.bounds !== BOUNDS || fallback.city !== city.id) fallback = { city: city.id, bounds: BOUNDS, land: city.land?.fallback?.() ?? allLand() };
  return fallback.land;
}

function allLand(): LandData {
  const [W, S, E, N] = BOUNDS;
  return {
    land: [
      [
        [W - 0.2, S - 0.3],
        [E + 0.2, S - 0.3],
        [E + 0.2, N + 0.3],
        [W - 0.2, N + 0.3],
      ],
    ],
  };
}

/** The built-up city by year if extent.json is missing: the city's own, or a disc around the origin. */
export function fallbackExtent(): Extent[] {
  const own = currentCity().land?.fallbackExtent?.();
  if (own) return own;
  const [lon, lat] = ORIGIN;
  const [mx, my] = metresPerDegree();
  const circle = (km: number): Ring => {
    const r: Ring = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      r.push([lon + (Math.cos(a) * km * 1000) / mx, lat + (Math.sin(a) * km * 1000) / my]);
    }
    return r;
  };
  return [
    [1600, 0.5],
    [1800, 2],
    [1900, 5],
    [1950, 9],
    [2000, 15],
  ].map(([year, km]) => ({ year, rings: [circle(km)] }));
}

/** The shore before modern reclamation (CityConfig.land.oldShore), or null. */
export function oldShore(): { ring: Ring; floor: number; late: number } | null {
  return currentCity().land?.oldShore ?? null;
}


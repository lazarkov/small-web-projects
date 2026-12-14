import type { CityConfig, Reserved } from './config';
import { setFrame } from './geo';

/**
 * The city on show, for engine code that has no CityContext at hand (module
 * helpers, data fetches). Set by the stage before any layer is made; the
 * frame (geo.ts) is set with it.
 */
let current: CityConfig | null = null;

export function setCity(cfg: CityConfig): void {
  current = cfg;
  setFrame(cfg.origin, cfg.bounds);
}

export function currentCity(): CityConfig {
  if (!current) throw new Error('city: no city set (the stage sets it first)');
  return current;
}

/** A data file of the city on show: public/data/<id>/<file>. */
export function cityDataUrl(file: string): URL {
  return new URL(`data/${currentCity().id}/${file}`, document.baseURI);
}

/** Ground the city's landmarks hold (kept clear of fabric and trees). */
export function reservedGround(): Reserved[] {
  return current?.reserved?.() ?? [];
}

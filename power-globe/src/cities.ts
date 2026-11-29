/**
 * Historical cities: the world's large cities, sized by their population in
 * the chosen year (interpolated between 5-year steps), named as they were
 * then - Edo, not Tokyo, in 1800.
 */

export interface CityFile {
  yearMin: number;
  step: number;
  cities: {
    n: string;
    lat: number;
    lon: number;
    /** First 5-year step with a value. */
    f: number;
    /** Population in thousands per step from `f`. */
    p: number[];
    /** Historical names: [name, fromYear, toYear]. */
    h?: [string, number, number][];
  }[];
}

export interface CityAt {
  name: string;
  lon: number;
  lat: number;
  /** Thousands. */
  pop: number;
}

export class Cities {
  constructor(private readonly file: CityFile) {}

  /** Cities alive in `year`, largest first. */
  at(year: number): CityAt[] {
    const { yearMin, step, cities } = this.file;
    const pos = (year - yearMin) / step;
    const i0 = Math.floor(pos);
    const t = pos - i0;
    const out: CityAt[] = [];
    for (const c of cities) {
      const a = c.p[i0 - c.f];
      const b = c.p[i0 + 1 - c.f];
      let pop: number;
      if (a > 0 && b > 0) pop = Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * t);
      else pop = (a ?? 0) > 0 ? a : t > 0.5 && (b ?? 0) > 0 ? b : 0;
      if (!(pop > 0)) continue;
      out.push({ name: nameAt(c, year), lon: c.lon, lat: c.lat, pop });
    }
    return out.sort((x, y) => y.pop - x.pop);
  }
}

function nameAt(c: CityFile['cities'][number], year: number): string {
  for (const [name, from, to] of c.h ?? []) if (year >= from && year <= to) return name;
  return c.n;
}

export function fmtPop(thousands: number): string {
  return thousands >= 1000 ? `${(thousands / 1000).toFixed(1)}m` : `${Math.round(thousands)}k`;
}

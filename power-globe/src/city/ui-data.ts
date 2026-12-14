import { isEnglish, LANG, num, t } from '../i18n';
import type { CityEra } from './config';
import { ORIGIN } from './geo';

/**
 * The numbers behind a city's panel: population, built-up area, the tallest
 * structure and building, the era - each a series over the years. The city's
 * built-in fallbacks are in its CityConfig.panel, until (or unless)
 * public/data/<id>/ supplies better.
 */

export type Series = [number, number][];

/** The era at a year (the last one if past them all). */
export function eraAt(eras: CityEra[], year: number): { from: number; to: number; title: string } {
  const list = eras.map((e) => ({ from: e.from, to: e.to ?? 9999, title: e.title }));
  return list.find((e) => year >= e.from && year < e.to) ?? list[list.length - 1];
}

/** Linear between the series' points, clamped at its ends. */
export function at(s: Series, year: number): number {
  if (!s.length) return 0;
  if (year <= s[0][0]) return s[0][1];
  for (let i = 1; i < s.length; i++) {
    if (year <= s[i][0]) {
      const [y0, v0] = s[i - 1];
      const [y1, v1] = s[i];
      return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0 || 1);
    }
  }
  return s[s.length - 1][1];
}

/** 14,180,000 -> "14.2 million"; 600,000 -> "600,000". */
export function people(n: number): string {
  // Chinese and Japanese count in 万 (10^4): 1420万, not 14.2百万.
  if ((LANG === 'zh' || LANG === 'ja') && n >= 1e4) return `${num(Math.round(n / (n >= 1e7 ? 1e5 : 1e4)) * (n >= 1e7 ? 10 : 1))}万`;
  if (n >= 1e6) return t('{n} million', { n: isEnglish ? (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) : num(n / 1e6, n >= 1e7 ? 1 : 2) });
  const r = n >= 1e5 ? Math.round(n / 1e4) * 1e4 : n >= 1e4 ? Math.round(n / 1e3) * 1e3 : n >= 100 ? Math.round(n / 100) * 100 : Math.round(n);
  return num(r);
}

export function km2(a: number): string {
  return t('{n} km²', { n: num(a >= 100 ? Math.round(a / 5) * 5 : a >= 10 ? Math.round(a) : a, a < 10 ? 1 : 0) });
}

/** Area of a [lon, lat] ring in km² (local flat frame - fine at a city's size). */
export function ringKm2(ring: [number, number][]): number {
  const kx = 111.32 * Math.cos((ORIGIN[1] * Math.PI) / 180);
  const ky = 110.95;
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[j][0] * kx) * (ring[i][1] * ky) - (ring[i][0] * kx) * (ring[j][1] * ky);
  }
  return Math.abs(a) / 2;
}

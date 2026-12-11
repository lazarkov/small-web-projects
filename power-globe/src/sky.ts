/**
 * Where the sun is, for a moment in history.
 *
 * Returns the subsolar point - the spot on Earth with the sun directly
 * overhead - from the date and UTC time, using the standard low-precision
 * formulas (declination and equation of time, both good to well under a
 * degree). That is plenty to put the day/night line in the right place; the
 * Gregorian calendar is used throughout, as JavaScript dates are.
 */

import { isEnglish, LANG, LANGUAGES, t } from './i18n';
import { formatYear, fromAstronomical } from './timescale';

const DEG = Math.PI / 180;
const DAY_MS = 86_400_000;

function dayOfYear(t: Date): number {
  // setUTCFullYear, not Date.UTC, which reads years 0-99 as 1900-1999.
  const start = new Date(0);
  start.setUTCFullYear(t.getUTCFullYear(), 0, 1);
  return (t.getTime() - start.getTime()) / DAY_MS; // fractional, 0-based
}

/** Subsolar [longitude, latitude] in degrees. */
export function subsolarPoint(t: Date): [number, number] {
  const n = dayOfYear(t);
  // Solar declination: +23.44 at the June solstice, -23.44 in December.
  const declination = -23.44 * Math.cos((2 * Math.PI * (n + 10)) / 365.24);
  // Equation of time, minutes: how far the real sun runs ahead of clock noon.
  const b = (2 * Math.PI * (n - 81)) / 364;
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  const utcHours = t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600;
  let lon = -15 * (utcHours - 12 + eot / 60);
  lon = ((lon + 540) % 360) - 180;
  return [lon, declination];
}

/** Local solar time at a longitude, as hours 0..24. */
export function solarHours(t: Date, lon: number): number {
  const [sunLon] = subsolarPoint(t);
  return (((lon - sunLon) / 15 + 12) % 24 + 24) % 24;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');

/** "Tue 29 Oct 1929", "Sat 21 Jun 300 BC" (proleptic Gregorian calendar). */
export function formatDate(when: Date): string {
  const y = fromAstronomical(when.getUTCFullYear());
  if (isEnglish) {
    const year = y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : String(y);
    return `${WEEKDAYS[when.getUTCDay()]} ${when.getUTCDate()} ${MONTHS[when.getUTCMonth()]} ${year}`;
  }
  // Weekday, day and month as the language writes them; the year (BC/AD) from formatYear.
  const tag = LANGUAGES.find((l) => l.code === LANG)!.tags[0];
  const date = when.toLocaleDateString(tag, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return t('{date} {year}', { date, year: formatYear(y) });
}

/** "14:32:07 UTC" */
export function formatTime(t: Date): string {
  return `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())} UTC`;
}

/** "09:32" for a fractional hour. */
export function formatHours(h: number): string {
  return `${pad(h)}:${pad((h % 1) * 60)}`;
}

export { DEG };

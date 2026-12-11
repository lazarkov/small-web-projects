import { isEnglish, LANG, num, t } from './i18n';

/**
 * How years map onto the slider. Years are historical: -300 is 300 BC and
 * there is no year 0 (1 BC is followed by AD 1).
 */
export interface TimeScale {
  min: number;
  max: number;
  /** Year to slider position, 0..1. */
  toPos(year: number): number;
  /** Slider position to the nearest year. */
  toYear(pos: number): number;
  /** Labelled years under the slider. */
  ticks: number[];
  /** How a tick is labelled, if not formatYear (deep time: "4.6B"). */
  tickLabel?: (year: number) => string;
}

export function linearScale(min: number, max: number, ticks: number[]): TimeScale {
  return {
    min,
    max,
    ticks,
    toPos: (y) => (y - min) / (max - min),
    toYear: (p) => noZero(Math.floor(min + p * (max - min) + 1e-6)),
  };
}

/**
 * Piecewise-linear: each [year, position] stop pins a year to a point on the
 * slider, so antiquity can be compressed and the crowded modern era widened.
 */
export function piecewiseScale(stops: [number, number][]): TimeScale {
  const at = (x: number, from: 0 | 1, to: 0 | 1): number => {
    for (let i = 0; i < stops.length - 1; i++) {
      const a = stops[i];
      const b = stops[i + 1];
      if (x <= b[from] || i === stops.length - 2) {
        const t = (x - a[from]) / (b[from] - a[from]);
        return a[to] + Math.min(1, Math.max(0, t)) * (b[to] - a[to]);
      }
    }
    return stops[stops.length - 1][to];
  };
  return {
    min: stops[0][0],
    max: stops[stops.length - 1][0],
    // Tick labels are whole years; a stop may sit late in a year (1945.99).
    ticks: [...new Set(stops.map(([y]) => Math.floor(y)))],
    toPos: (y) => at(y, 0, 1),
    // A year runs from January to December: 1944.9 is still 1944 - which is
    // where the strip places a December 1944 event.
    toYear: (p) => noZero(Math.floor(at(p, 1, 0) + 1e-6)),
  };
}

/** There is no year 0: it rounds to AD 1. */
function noZero(y: number): number {
  return y === 0 ? 1 : y;
}

/** Past this, a year is told as time ago: "4.567 billion years ago". */
export const DEEP_TIME = -100_000;

/** Fixed decimals, without trailing zeros after the point: 4.500 -> 4.5, 400 stays 400. */
const trimmed = (v: number, digits: number): string => {
  const t = v.toFixed(digits);
  return t.includes('.') ? t.replace(/\.?0+$/, '') : t;
};

/** "300 BC", "AD 628", "1610" - and, in deep time, "66 million years ago". */
export function formatYear(y: number): string {
  if (y < DEEP_TIME) {
    const ago = -y;
    // English keeps its own digits (toFixed); other languages write numbers their way.
    const dec = (v: number, digits: number) => (isEnglish ? trimmed(v, digits) : num(v, digits));
    // Chinese and Japanese count in 万 (10^4) and 亿/億 (10^8): "46亿年前", "6600万年前".
    if (LANG === 'zh' || LANG === 'ja') {
      const yi = LANG === 'zh' ? '亿' : '億';
      if (ago >= 1e8) return `${trimmed(ago / 1e8, 2)}${yi}年前`;
      if (ago >= 1e4) return `${trimmed(ago / 1e4, ago >= 1e6 ? 0 : 1)}万年前`;
    }
    if (ago >= 1e9) return t('{n} billion years ago', { n: dec(ago / 1e9, 3) });
    if (ago >= 1e6) return t('{n} million years ago', { n: dec(ago / 1e6, ago >= 1e8 ? 0 : 1) });
    return t('{n} years ago', { n: num(Math.round(ago / 1000) * 1000) });
  }
  if (y < 0) return t('{n} BC', { n: -y });
  if (y < 1000) return t('AD {n}', { n: y });
  return String(y);
}

/** Historical year to the astronomical numbering JavaScript dates use (1 BC = 0). */
export function toAstronomical(y: number): number {
  return y < 0 ? y + 1 : y;
}

/** Astronomical year (from a Date) back to the historical one. */
export function fromAstronomical(y: number): number {
  return y <= 0 ? y - 1 : y;
}

/** A UTC moment in a historical year. Date.UTC would read years 0-99 as 1900-1999. */
export function momentIn(year: number, month: number, day: number, hours: number): Date {
  const d = new Date(0);
  d.setUTCFullYear(toAstronomical(year), month - 1, day);
  d.setUTCHours(Math.floor(hours), Math.round((hours % 1) * 60), 0, 0);
  return d;
}

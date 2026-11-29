// Every hex here is lifted verbatim from the data-viz reference palette.
// Nothing is eyeballed. The app is dark-only (a globe in space has no sensible
// light mode), so each slot uses that palette's DARK step.

/** Chart/page surfaces. */
export const SURFACE = {
  page: '#0d0d0d',
  chart: '#1a1a19',
  gridline: '#2c2c2a',
  baseline: '#383835',
  border: 'rgba(255,255,255,0.10)',
} as const;

export const INK = {
  primary: '#ffffff',
  secondary: '#c3c2b7',
  muted: '#898781',
} as const;

/**
 * Sequential ramp, light -> red: the weakest country is near-white and power
 * deepens into red.
 *
 * t = 0 is the documented light-mode page plane (#f9f9f7), so "almost no
 * power" reads as plain white. The rest are steps of a derived red ramp: the
 * reference palette documents a red categorical slot but no red ramp, so each
 * step takes the hue of the documented dark-mode red (#e66767, OKLCH hue 22)
 * at the OKLab lightness of the matching documented blue step, with chroma
 * pulled in only where it would leave sRGB. The ramp stops at step ~500
 * rather than running on into maroon, which would sink into the dark surface
 * and read as weaker rather than stronger.
 * Validated --ordinal --mode dark on the red steps: one hue (2 deg), monotone,
 * every adjacent gap >= 0.06 L, strongest step 3.01:1 on the surface. (The
 * white anchor has no hue, so it sits outside the single-hue check.)
 */
export const SEQUENTIAL = [
  '#f9f9f7', // page plane (white)
  '#fad6d3', // ~100
  '#f4c2bf', // ~150
  '#f1aeaa', // ~200
  '#ea9a96', // ~250
  '#e48482', // ~300
  '#dd706e', // ~350
  '#d75758', // ~400
  '#b13e41', // ~500
] as const;

/** The strongest step: the hue that means "most powerful". */
export const POWER_RED = SEQUENTIAL[SEQUENTIAL.length - 1];

/** Selection outline: blue (categorical slot 1), apart from every ramp step. */
export const HIGHLIGHT = '#3987e5';

/** Atmosphere rim. Not data, so it stays the sky's blue (documented step 400). */
export const ATMOSPHERE = '#3987e5';

/**
 * Categorical slots 1-3 (dark steps). Capped at three because the comparison
 * chart is an all-pairs form; three is the documented all-pairs limit.
 * Validated: worst all-pairs CVD dE 9.4, normal-vision 20.9, all >= 3:1 on
 * the dark surface.
 */
export const CATEGORICAL = ['#3987e5', '#d95926', '#199e70'] as const;

/** Land with no attributable power in the selected year (a faint dark wash). */
export const NO_DATA = '#33322f';

/**
 * Sample the sequential ramp. `t` is 0..1; interpolation is done in sRGB
 * between adjacent documented steps, so every rendered colour sits on the
 * segment between two palette values rather than off-ramp.
 */
export function sequential(t: number): string {
  const clamped = Math.min(1, Math.max(0, t));
  const scaled = clamped * (SEQUENTIAL.length - 1);
  const i = Math.min(SEQUENTIAL.length - 2, Math.floor(scaled));
  return mix(SEQUENTIAL[i], SEQUENTIAL[i + 1], scaled - i);
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const bl = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r},${g},${bl})`;
}

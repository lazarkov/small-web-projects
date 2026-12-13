/**
 * Graphics quality: low, mid or high, for every 3D view on the site (the
 * globe, the LEGO scenes, the Solar System and Tokyo).
 *
 * The first time someone visits, the device picks: a guess from the GPU's
 * name, memory and screen, then a few seconds of measured frame rate that
 * may step it down. After that the choice is the visitor's, in Settings, and
 * changing it rebuilds the views at once (a reload that comes back to the
 * same card) so the difference shows.
 */

export type Quality = 'low' | 'mid' | 'high';
export const QUALITIES: Quality[] = ['low', 'mid', 'high'];

export interface Graphics {
  /** Cap on the device pixel ratio. */
  dpr: number;
  antialias: boolean;
  /** Bloom and other post-processing. */
  post: boolean;
  shadows: boolean;
  shadowSize: number;
  /** Fewer, simpler objects (Tokyo's city, sphere detail). */
  lite: boolean;
  /** Earth texture size. */
  earth: 2048 | 4096;
}

const PROFILES: Record<Quality, Graphics> = {
  low: { dpr: 1, antialias: false, post: false, shadows: false, shadowSize: 512, lite: true, earth: 2048 },
  mid: { dpr: 1.5, antialias: true, post: false, shadows: true, shadowSize: 1024, lite: true, earth: 4096 },
  high: { dpr: 2, antialias: true, post: true, shadows: true, shadowSize: 2048, lite: false, earth: 4096 },
};

const KEY = 'tl-quality';
/** Set while the first visit's frame-rate check may still step the quality down. */
const PROBE_KEY = 'tl-quality-probe';

const store = {
  get: (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string | null): void => {
    try {
      if (v === null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch {
      /* private mode: this visit only */
    }
  },
};

/** What the hardware suggests, before anything is measured. */
function guess(): Quality {
  if (typeof document === 'undefined') return 'high';
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = String((ext && gl?.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl?.getParameter(gl.RENDERER) || '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    /* no WebGL info */
  }
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency || 4;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;
  if (/swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(gpu)) return 'low';
  if (memory <= 2 || cores <= 2) return 'low';
  if (phone) return memory <= 4 || cores <= 4 ? 'low' : 'mid';
  if (/apple m\d|apple gpu|nvidia|geforce|rtx|quadro|radeon (rx|pro)|amd radeon(?! (r[2-7]|graphics))|arc/i.test(gpu)) return 'high';
  if (/intel|mali|adreno|powervr|radeon/i.test(gpu)) return 'mid';
  return memory >= 8 && cores >= 8 ? 'high' : 'mid';
}

function initial(): { q: Quality; auto: boolean } {
  const saved = store.get(KEY);
  if (saved && (QUALITIES as string[]).includes(saved)) return { q: saved as Quality, auto: store.get(`${KEY}-auto`) === '1' };
  const q = guess();
  store.set(KEY, q);
  store.set(`${KEY}-auto`, '1');
  store.set(PROBE_KEY, '1');
  return { q, auto: true };
}

// ?quality=low - for testing; not saved.
const forced = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('quality') : null;
const start = forced && (QUALITIES as string[]).includes(forced) ? { q: forced as Quality, auto: false } : initial();

/** This page's quality. */
export const QUALITY: Quality = start.q;
/** Whether the device picked it (the visitor hasn't chosen). */
export const QUALITY_AUTO = start.auto;
export const GFX: Graphics = PROFILES[QUALITY];
/** The pixel ratio to render at. */
export const pixelRatio = (): number => Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, GFX.dpr);

/** Where to come back to after a reload: set by the shell (the open card's page). */
let returnTo: (() => string | null) | null = null;
export function setReturnTo(fn: () => string | null): void {
  returnTo = fn;
}

/** The visitor's choice: saved, then the views rebuilt at the new quality. */
export function setQuality(q: Quality): void {
  if (q === QUALITY && !forced) return;
  store.set(KEY, q);
  store.set(`${KEY}-auto`, null);
  store.set(PROBE_KEY, null);
  const url = new URL(returnTo?.() ?? location.href, document.baseURI);
  url.searchParams.delete('quality');
  location.replace(url.href);
}

/**
 * The first visit's check: for a few seconds once the page is showing, the
 * frame rate. Well under 30 fps steps the quality down a level, for the
 * next page; done once.
 */
export function probeFrameRate(onResult?: (fps: number, next: Quality) => void): void {
  if (forced || store.get(PROBE_KEY) === null) return;
  const times: number[] = [];
  let last = 0;
  let started = 0;
  const tick = (now: number) => {
    if (document.hidden) {
      last = 0;
      requestAnimationFrame(tick);
      return;
    }
    if (!started) started = now;
    if (last && now - started > 1500) times.push(now - last);
    last = now;
    if (now - started < 6500) requestAnimationFrame(tick);
    else finish();
  };
  const finish = () => {
    if (times.length < 10) return;
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)];
    const fps = 1000 / median;
    const i = QUALITIES.indexOf(QUALITY);
    const next = fps < 30 && i > 0 ? QUALITIES[i - 1] : QUALITY;
    store.set(KEY, next);
    store.set(PROBE_KEY, null);
    onResult?.(Math.round(fps), next);
  };
  // After the loading screen, when the view is drawing.
  setTimeout(() => requestAnimationFrame(tick), 1200);
}

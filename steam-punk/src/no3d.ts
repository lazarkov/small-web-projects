import { track } from './analytics';

/**
 * When the browser won't start 3D ("Error creating WebGL context"): hardware
 * acceleration off, a blocklisted GPU or driver, too many 3D tabs, a crashed
 * GPU process - or a link preview or bot with no GPU at all. three.js needs
 * WebGL 2. Checked before loading anything heavy; a failure while starting
 * gets one retry at low settings; then a screen that says what to do.
 */

/** Low settings, asked for by the retry (?lite). */
export const LITE = new URLSearchParams(location.search).has('lite');

/** Thrown when the check before loading finds no WebGL 2. */
export class NoWebGL extends Error {}

/** Whether this browser gives a WebGL 2 context at all (a throwaway canvas, released at once). */
export function webgl2Works(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export const isWebGLError = (err: unknown): boolean =>
  err instanceof NoWebGL || /WebGL|webglcontext|context lost/i.test(String((err as Error)?.message ?? err));

/** 3D failed while starting: reload once at low settings. False if that was already tried. */
export function retryLite(err: unknown): boolean {
  if (LITE || err instanceof NoWebGL) return false;
  track('webgl_retry_lite', { description: String((err as Error)?.message ?? err) });
  const url = new URL(location.href);
  url.searchParams.set('lite', '1');
  // A moment for the event to leave.
  setTimeout(() => location.replace(url.href), 600);
  return true;
}

type Browser = 'chrome' | 'edge' | 'firefox' | 'safari' | 'other';
function browser(): Browser {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'edge';
  if (/Firefox\//.test(ua)) return 'firefox';
  if (/Chrome\/|CriOS\//.test(ua)) return 'chrome';
  if (/Safari\//.test(ua)) return 'safari';
  return 'other';
}

const STEPS: Record<Browser, string> = {
  chrome: 'Chrome: Settings → System → turn on “Use graphics acceleration when available”, then press Relaunch.',
  edge: 'Edge: Settings → System and performance → turn on “Use graphics acceleration when available”, then restart Edge.',
  firefox: 'Firefox: Settings → General → Performance → untick “Use recommended performance settings”, tick “Use hardware acceleration when available”, then restart Firefox.',
  safari: 'Safari: update to the latest macOS or iOS - WebGL 2 is built in since Safari 15.',
  other: 'Turn on hardware (graphics) acceleration in your browser’s settings and restart it, or use an up-to-date Chrome, Edge, Firefox or Safari.',
};

/** The screen shown instead of the game. */
export function showNo3D(err: unknown, game: { name: string; image: string }): void {
  const b = browser();
  track('webgl_unavailable', { description: String((err as Error)?.message ?? err).slice(0, 100), method: err instanceof NoWebGL ? 'check' : LITE ? 'after_retry' : 'failed', browser: b });

  const box = document.createElement('section');
  box.className = 'no3d';
  box.setAttribute('role', 'alert');
  const inner = document.createElement('div');
  inner.className = 'no3d-inner';
  const h = document.createElement('h1');
  h.textContent = 'NO 3D IN THIS BROWSER';
  const lede = document.createElement('p');
  lede.textContent = `${game.name} is played in 3D, and this browser didn’t start 3D graphics. Usually it is a setting:`;
  const list = document.createElement('ul');
  const phone = matchMedia('(pointer: coarse)').matches;
  const tips = [STEPS[b], 'Many tabs open with 3D or games? Close some, or restart the browser.', phone ? 'Or try another browser, or a computer.' : 'Or open this page on your phone.'];
  for (const s of tips) {
    const li = document.createElement('li');
    li.textContent = s;
    list.append(li);
  }
  const actions = document.createElement('div');
  actions.className = 'no3d-actions';
  const again = document.createElement('button');
  again.type = 'button';
  again.textContent = 'TRY AGAIN';
  again.addEventListener('click', () => {
    track('webgl_try_again');
    const url = new URL(location.href);
    url.searchParams.delete('lite');
    setTimeout(() => location.replace(url.href), 300);
  });
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'no3d-secondary';
  copy.textContent = 'COPY LINK';
  copy.addEventListener('click', async () => {
    const url = new URL(location.href);
    url.search = '';
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent = 'COPIED';
    } catch {
      copy.textContent = url.host;
    }
    track('webgl_copy_link');
  });
  actions.append(again, copy);
  const pic = document.createElement('img');
  pic.src = game.image;
  pic.alt = `${game.name}, as it looks with 3D on`;
  pic.decoding = 'async';
  inner.append(h, lede, list, actions, pic);
  box.append(inner);
  document.body.append(box);
  again.focus({ preventScroll: true });
}

import '@fontsource/press-start-2p';
import './style.css';

import { initAnalytics, trackAllClicks, trackErrors } from './analytics';
import { isWebGLError, NoWebGL, retryLite, showNo3D, webgl2Works } from './no3d';

/**
 * The entry: analytics, then the game (src/game-main.ts) - unless the browser
 * has no 3D, which is checked first and caught if starting it fails, so the
 * visitor gets a screen that says what to do instead of a blank page.
 */

trackErrors();
trackAllClicks();
void initAnalytics();

async function start(): Promise<void> {
  if (!webgl2Works()) throw new NoWebGL('WebGL 2 unavailable (checked before loading)');
  await import('./game-main');
}

start().catch((err) => {
  if (!isWebGLError(err)) throw err;
  console.error(err);
  if (retryLite(err)) return;
  document.querySelector('.theater')?.remove();
  showNo3D(err, { name: 'Earth Invaders', image: 'og.jpg' });
});

/**
 * Going to another timeline is a new page. Rather than cut away, this page
 * fades into the same loading screen the next page opens on - its name, an
 * empty bar - and only then navigates, so the move reads as one smooth
 * screen (index.html styles that screen inline for the first paint).
 */

import { t } from './i18n';

const FADE_MS = 240;

export function leaveTo(url: string, title: string): void {
  const screen = document.createElement('div');
  screen.className = 'loading is-leaving';
  screen.setAttribute('role', 'status');
  const card = document.createElement('div');
  card.className = 'loading-card';
  const kicker = document.createElement('p');
  kicker.className = 'loading-kicker';
  kicker.textContent = t('Preparing timeline');
  const h2 = document.createElement('h2');
  h2.textContent = title;
  const track = document.createElement('div');
  track.className = 'loading-track';
  const bar = document.createElement('span');
  bar.className = 'loading-bar';
  track.append(bar);
  const step = document.createElement('p');
  step.className = 'loading-step';
  step.textContent = t('Starting…');
  card.append(kicker, h2, track, step);
  screen.append(card);
  screen.style.opacity = '0';
  screen.style.transition = `opacity ${FADE_MS}ms ease-out`;
  document.body.append(screen);
  requestAnimationFrame(() => (screen.style.opacity = '1'));
  window.setTimeout(() => location.assign(url), FADE_MS);
}

/** Back from the next page out of the browser's cache: lift the screen this page left up. */
window.addEventListener('pageshow', (e) => {
  if (e.persisted) for (const el of document.querySelectorAll('.loading.is-leaving')) el.remove();
});

/** A plain click (no new tab or window wanted): ours to animate. */
export const plainClick = (e: MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0);

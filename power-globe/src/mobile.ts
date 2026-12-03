import { track } from './analytics';
import type { Globe } from './globe';
import type { Tour } from './tour';

/**
 * The phone layout. On a small screen the desktop furniture - the ranking
 * panel, the lifelines strip, the event marks, the story card beside the
 * globe - either covers the globe or is too small to touch. Phones get one
 * card at the bottom instead:
 *
 *   - the year's top three, mirrored from the timeline's own list (top
 *     powers, people alive, leaders in power), so every timeline gets it
 *     without code of its own; tapping one taps the original
 *   - the tour stop on screen, compact
 *   - the year slider
 *   - Prev / Play-Pause / Next, big enough for a thumb
 *
 * The story card and the slider are moved into the card rather than copied,
 * so all their behaviour comes with them, and moved back if the screen grows.
 */

/** Phones, and phones held sideways. Must match the CSS (search: m-card). */
export const MOBILE_QUERY = '(max-width: 700px), (pointer: coarse) and (max-height: 500px)';

const TOP = 3;

const $ = (id: string): HTMLElement => document.getElementById(id)!;

/** Held sideways, the card is a panel on the right instead. Matches the CSS. */
const SIDEWAYS_QUERY = '(orientation: landscape) and (max-height: 500px)';
/** How far to move the globe clear of the card: up in portrait, left sideways. */
const LIFT = { x: 0, y: 0.17 };
const SIDEWAYS_SHIFT = { x: 0.22, y: 0 };

export function setupMobile(tour: Tour, globe: Globe): void {
  const mq = matchMedia(MOBILE_QUERY);
  const sideways = matchMedia(SIDEWAYS_QUERY);
  const card = $('m-card');
  const moved = [$('story'), $('year')].map((el) => ({ el, parent: el.parentElement!, next: el.nextSibling }));
  const slots = [$('m-story-slot'), $('m-slider-slot')];

  const apply = (): void => {
    const mobile = mq.matches;
    document.body.classList.toggle('is-mobile', mobile);
    card.hidden = !mobile;
    const shift = !mobile ? { x: 0, y: 0 } : sideways.matches ? SIDEWAYS_SHIFT : LIFT;
    globe.setViewShift(shift.x, shift.y);
    moved.forEach(({ el, parent, next }, i) => {
      if (mobile) slots[i].append(el);
      else parent.insertBefore(el, next);
    });
    if (mobile) mirror();
  };

  // ------------------------------------------------------ the top three
  const ranking = $('ranking');
  const top = $('m-top');
  const mirror = (): void => {
    if (!mq.matches) return;
    $('m-title').textContent = $('ranking-title').textContent ?? '';
    const rows = [...ranking.querySelectorAll<HTMLElement>('.rank-row')].slice(0, TOP);
    top.replaceChildren(
      ...rows.map((row, i) => {
        const li = document.createElement('li');
        const copy = row.cloneNode(true) as HTMLElement;
        copy.removeAttribute('id');
        copy.addEventListener('click', () => {
          track('mobile_top_click', { position: i + 1, name: row.querySelector('.rank-name')?.textContent ?? '' });
          row.click();
        });
        li.append(copy);
        return li;
      })
    );
    top.hidden = rows.length === 0;
  };
  // The timelines redraw their list on every year; follow it, once per frame.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      mirror();
    });
  }).observe(ranking, { childList: true, subtree: true, characterData: true, attributes: true });

  // ----------------------------------------------------------- controls
  $('m-play').addEventListener('click', () => tour.toggle());
  $('m-next').addEventListener('click', () => tour.step(1));
  $('m-prev').addEventListener('click', () => tour.step(-1));

  // The story is clamped to a few lines on a phone; a tap opens the rest.
  $('story-text').addEventListener('click', () => $('story-text').classList.toggle('is-open'));

  mq.addEventListener('change', apply);
  sideways.addEventListener('change', apply);
  apply();
}

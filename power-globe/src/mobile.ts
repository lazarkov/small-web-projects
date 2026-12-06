import type { Globe } from './globe';
import type { Tour } from './tour';

/**
 * The phone layout. On a small screen the desktop furniture - the ranking
 * panel, the lifelines strip, the event marks and slider - either covers the
 * globe or is too small to touch. Phones get one thing at the bottom: the
 * card of the stop on screen, when there is one, above a single row of
 * buttons - previous, play/pause, next, quiz. The globe is the timeline.
 *
 * The story card is moved into place rather than copied, so all its
 * behaviour comes with it, and moved back if the screen grows.
 */

/** Phones, and phones held sideways. Must match the CSS (search: m-card). */
export const MOBILE_QUERY = '(max-width: 700px), (pointer: coarse) and (max-height: 500px)';
/** Held sideways, the card is a panel on the right instead. Matches the CSS. */
const SIDEWAYS_QUERY = '(orientation: landscape) and (max-height: 500px)';
/** How far to move the globe clear of the controls: up in portrait, left sideways. */
const LIFT = { x: 0, y: 0.1 };
const SIDEWAYS_SHIFT = { x: 0.22, y: 0 };

const $ = (id: string): HTMLElement => document.getElementById(id)!;

export function setupMobile(tour: Tour, globe: Globe): void {
  const mq = matchMedia(MOBILE_QUERY);
  const sideways = matchMedia(SIDEWAYS_QUERY);
  const card = $('m-card');
  const story = $('story');
  const home = { parent: story.parentElement!, next: story.nextSibling };
  const slot = $('m-story-slot');

  const apply = (): void => {
    const mobile = mq.matches;
    document.body.classList.toggle('is-mobile', mobile);
    card.hidden = !mobile;
    const shift = !mobile ? { x: 0, y: 0 } : sideways.matches ? SIDEWAYS_SHIFT : LIFT;
    globe.setViewShift(shift.x, shift.y);
    if (mobile) slot.append(story);
    else home.parent.insertBefore(story, home.next);
  };

  $('m-play').addEventListener('click', () => tour.toggle());
  $('m-next').addEventListener('click', () => tour.step(1));
  $('m-prev').addEventListener('click', () => tour.step(-1));
  // Share: the open card's event when there is one, otherwise the timeline.
  $('m-share').addEventListener('click', () => (tour.openStop ? $('story-share') : $('share')).click());

  // The story is clamped to a few lines on a phone; a tap opens the rest.
  $('story-text').addEventListener('click', () => $('story-text').classList.toggle('is-open'));

  mq.addEventListener('change', apply);
  sideways.addEventListener('change', apply);
  apply();
}

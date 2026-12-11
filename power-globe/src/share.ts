import { track } from './analytics';
import { LANG_PATH, t } from './i18n';
import { formatYear } from './timescale';
import { eventSlugs, SEO } from './timelines/meta';
import type { Tour } from './tour';

/**
 * Sharing: the system share sheet where the browser has one (phones, Safari,
 * Edge), otherwise the link is copied and a short "Link copied" note shows.
 *
 * Links point at the page's canonical address - https://www.timelines.my/
 * world-war-2/ - not at whatever the address bar holds, so a shared link is
 * always the indexed page; `quiz` adds ?quiz, which opens straight into the
 * quiz. On the dev server, with no canonical link, the current address is used.
 */

let toastTimer = 0;

export function toast(text: string): void {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  el.classList.remove('is-out');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.classList.add('is-out');
    toastTimer = window.setTimeout(() => (el.hidden = true), 300);
  }, 2200);
}

/** The address to share: the page's canonical URL, with ?quiz for a quiz. */
export function shareUrl(quiz = false): string {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  const url = new URL(canonical ?? location.href);
  if (!canonical) url.searchParams.delete('quiz');
  if (quiz) url.searchParams.set('quiz', '');
  // "?quiz=" reads worse than "?quiz".
  return url.href.replace(/([?&]quiz)=(?=&|$)/, '$1');
}

/** Share `url` with a message; resolves to how it went. */
export async function share(opts: {
  title: string;
  text: string;
  url: string;
  /** For analytics: what was shared. */
  content: string;
}): Promise<'native' | 'copied' | 'cancelled' | 'failed'> {
  const { title, text, url, content } = opts;
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      track('share', { method: 'native', content, link_url: url });
      return 'native';
    } catch (err) {
      // Closing the share sheet is not a failure.
      if ((err as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`.trim());
    track('share', { method: 'copy', content, link_url: url });
    toast(t('Link copied - paste it anywhere'));
    return 'copied';
  } catch {
    // No clipboard (an insecure origin, or permission refused): show the link.
    window.prompt(t('Copy this link:'), url);
    track('share', { method: 'prompt', content, link_url: url });
    return 'failed';
  }
}

/** The share button in the top bar: the current timeline, or the site. */
export function setupShare(timeline: { title: string } | null): void {
  const button = document.getElementById('share');
  if (!button) return;
  button.setAttribute('aria-label', timeline ? t('Share {title}', { title: timeline.title }) : t('Share Timelines'));
  button.addEventListener('click', () => {
    const quiz = document.body.classList.contains('quiz-mode');
    void share({
      title: timeline ? t('{title} · Timelines', { title: timeline.title }) : t('Timelines'),
      text: timeline
        ? quiz
          ? t('Try the {title} quiz on Timelines.', { title: timeline.title })
          : t('{title} on an interactive 3D globe.', { title: timeline.title })
        : t('Travel through history on an interactive 3D globe.'),
      url: shareUrl(quiz),
      content: quiz ? 'quiz' : timeline ? 'timeline' : 'site',
    });
  });
}

/**
 * An event's own page: https://www.timelines.my/world-war-2/1941-attack-on-pearl-harbor/
 * (on the dev server, ?timeline=ww2&event=...). It opens the timeline at that card.
 */
export function eventUrl(timelineId: string, slug: string): string {
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  if (!canonical) {
    const url = new URL(location.origin + location.pathname);
    url.searchParams.set('timeline', timelineId);
    url.searchParams.set('event', slug);
    return url.href;
  }
  return `${new URL(canonical).origin}/${LANG_PATH}${SEO[timelineId]?.slug ?? timelineId}/${slug}/`;
}

/** Every card's Share button, and opening the card an event page names. */
export function setupCardShare(tour: Tour, timeline: { id: string; title: string }, openSlug: string | null, play = false): void {
  // Event pages are named from the English titles, in every language.
  const slugs = eventSlugs(tour.allStops.map((s) => ({ ...s, title: s.en ?? s.title })));
  document.getElementById('story-share')?.addEventListener('click', () => {
    const stop = tour.openStop;
    if (!stop) return;
    const slug = slugs[tour.allStops.indexOf(stop)];
    void share({
      title: `${stop.title} · ${timeline.title}`,
      text: t('{event} ({date}) - {title} on Timelines.', { event: stop.title, date: stop.dateLabel ?? formatYear(stop.year), title: timeline.title }),
      url: eventUrl(timeline.id, slug),
      content: 'event',
    });
  });
  if (openSlug) {
    const i = slugs.indexOf(openSlug);
    if (i >= 0) {
      track('event_open', { stop_title: tour.allStops[i].title, stop_year: tour.allStops[i].year, method: 'link' });
      // Played from there (its scene, then the rest of the tour), or just opened.
      void (play ? tour.start(i) : tour.visit(i));
    }
  }
}

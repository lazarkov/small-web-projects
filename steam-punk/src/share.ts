/**
 * Sharing the game: the phone/OS share sheet where there is one (navigator.share), else the link and a
 * line of text copied to the clipboard. Must run inside a key press or click (browsers require it).
 */
import { track } from './analytics';

const URL_BASE = 'https://steampunk.wtf/';

export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

/** Share `text` with a link to the game. `from` says where (pause, game_over) for analytics. */
export async function shareGame(text: string, from: string): Promise<ShareResult> {
  // Tagged so shared visits show up as their own source in Analytics.
  const url = `${URL_BASE}?utm_source=share&utm_medium=${from}`;
  const data = { title: 'STEAM PUNK', text, url };
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      track('share', { method: 'share_sheet', content_type: from });
      return 'shared';
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') { track('share_cancel', { content_type: from }); return 'cancelled'; }
      // Fall through to the clipboard (e.g. share sheet not allowed here).
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    track('share', { method: 'clipboard', content_type: from });
    return 'copied';
  } catch {
    track('share_failed', { content_type: from });
    return 'failed';
  }
}

/** What the screen says after a share attempt. */
export const shareNote = (r: ShareResult): string =>
  r === 'shared' ? 'THANKS FOR SHARING!' : r === 'copied' ? 'LINK COPIED - PASTE IT ANYWHERE' : r === 'cancelled' ? '' : 'COULD NOT SHARE - LINK: STEAMPUNK.WTF';

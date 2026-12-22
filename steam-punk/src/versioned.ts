declare const __BUILD_ID__: string;

/**
 * A data file's address tagged with this build ("?v=…"), so browsers can keep it for a day (vercel.json)
 * and a new deploy still fetches a fresh copy.
 */
export function versioned(url: string): string {
  const u = new URL(url, document.baseURI);
  u.searchParams.set('v', __BUILD_ID__);
  return u.href;
}

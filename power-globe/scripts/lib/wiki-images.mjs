// Lead images of Wikipedia articles, used only when the file is on
// Wikimedia Commons with a free licence (shared by build-history.mjs and
// build-solar.mjs). Lookups are cached in a JSON file, so a rerun only
// fetches what is new.

import { access, writeFile } from 'node:fs/promises';

// Wikimedia asks automated clients to identify themselves with a contact.
const UA = { 'User-Agent': 'power-globe-build/0.1 (https://github.com/lazarkov/small-web-projects)' };
const THUMB_WIDTH = 960;
/** Licences we accept: public domain, CC0, CC BY, CC BY-SA, the UK and Hong Kong Open Government Licences, the Free Art Licence. */
const FREE = /public domain|pd|cc0|cc[ -]by|no restrictions|attribution|copyrighted free use|gfdl|ogl|open government|\bfal\b|free art/i;

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const exists = (p) => access(p).then(() => true, () => false);
const stripHtml = (s) => {
  const text = s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return text.replace(/^(.+?)\s*\1$/, '$1');
};
export const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA, redirect: 'follow' });
    if (res.ok) return res;
    if (res.status !== 429 || attempt >= 8) throw new Error(`${res.status} for ${url}`);
    const wait = Number(res.headers.get('retry-after')) * 1000 || 6000 * attempt;
    process.stdout.write(`  rate-limited, waiting ${Math.round(wait / 1000)}s\n`);
    await sleep(wait);
  }
}

const api = async (host, params) => {
  const q = new URLSearchParams({ format: 'json', formatversion: '2', ...params });
  return (await get(`https://${host}/w/api.php?${q}`)).json();
};

/** article -> { file, thumb, page, artist, license } or { none: reason }. */
export async function resolveImages(articles, cache, cacheFile) {
  const todo = [...new Set(articles)].filter((a) => !cache[a]);
  for (let i = 0; i < todo.length; i += 40) {
    const batch = todo.slice(i, i + 40);
    // Lead image of each article (following redirects).
    const d = await api('en.wikipedia.org', {
      action: 'query', prop: 'pageimages', piprop: 'name', redirects: '1', titles: batch.join('|'),
    });
    const alias = new Map();
    for (const n of d.query.normalized ?? []) alias.set(n.to, n.from);
    for (const r of d.query.redirects ?? []) alias.set(r.to, alias.get(r.from) ?? r.from);
    const lead = new Map();
    for (const p of d.query.pages) lead.set(alias.get(p.title) ?? p.title, p.pageimage ?? null);

    // Is each lead image on Commons, and freely licensed?
    const files = [...lead.values()].filter(Boolean);
    const info = new Map();
    if (files.length) {
      const c = await api('commons.wikimedia.org', {
        action: 'query', prop: 'imageinfo', iiprop: 'url|extmetadata', iiurlwidth: String(THUMB_WIDTH),
        iiextmetadatafilter: 'Artist|LicenseShortName', titles: files.map((f) => `File:${f}`).join('|'),
      });
      const back = new Map((c.query.normalized ?? []).map((n) => [n.to, n.from]));
      for (const p of c.query.pages) {
        const name = (back.get(p.title) ?? p.title).replace(/^File:/, '');
        if (p.missing || !p.imageinfo) continue;
        info.set(name, p.imageinfo[0]);
      }
    }
    for (const a of batch) {
      const file = lead.get(a);
      const ii = file ? info.get(file) : null;
      const license = ii?.extmetadata?.LicenseShortName?.value ?? '';
      if (!file) cache[a] = { none: 'article has no lead image' };
      else if (!ii) cache[a] = { none: `lead image ${file} is not on Commons (likely fair use)` };
      else if (!FREE.test(license)) cache[a] = { none: `licence "${license}" is not free` };
      else {
        cache[a] = {
          file,
          thumb: ii.thumburl ?? ii.url,
          page: ii.descriptionurl,
          artist: stripHtml(ii.extmetadata?.Artist?.value ?? 'Unknown'),
          license,
        };
      }
    }
    await writeFile(cacheFile, JSON.stringify(cache, null, 1));
    await sleep(1500);
  }
}


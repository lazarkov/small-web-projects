#!/usr/bin/env node
// Builds the country-history timelines from scripts/lib/histories.mjs:
//
//   public/data/history/<id>.json      leaders and events, with image credits
//   public/history/<id>/...            one thumbnail per event
//   src/timelines/history-index.json   titles and settings, for the picker
//
// Each event's image is the lead image of the Wikipedia article it names,
// used only when that file is on Wikimedia Commons with a free licence -
// articles about recent events often lead with a fair-use image, and those
// are skipped. Lookups are cached in data/raw/history-images.json, so a
// rerun only fetches what is new.

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { HISTORIES } from './lib/histories.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'raw', 'history-images.json');
// Wikimedia asks automated clients to identify themselves with a contact.
const UA = { 'User-Agent': 'power-globe-build/0.1 (https://github.com/lazarkov/small-web-projects)' };
const THUMB_WIDTH = 960;
/** Licences we accept: public domain, CC0, CC BY, CC BY-SA, the UK and Hong Kong Open Government Licences, the Free Art Licence. */
const FREE = /public domain|pd|cc0|cc[ -]by|no restrictions|attribution|copyrighted free use|gfdl|ogl|open government|\bfal\b|free art/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (p) => access(p).then(() => true, () => false);
const stripHtml = (s) => {
  const text = s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return text.replace(/^(.+?)\s*\1$/, '$1');
};
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function get(url) {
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
async function resolveImages(articles, cache) {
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
    await writeFile(CACHE, JSON.stringify(cache, null, 1));
    await sleep(1500);
  }
}

async function main() {
  const cache = (await exists(CACHE)) ? JSON.parse(await readFile(CACHE, 'utf8')) : {};
  await resolveImages(HISTORIES.flatMap((h) => h.events.map((e) => e.article)), cache);

  const index = [];
  for (const h of HISTORIES) {
    const dir = join(ROOT, 'public', 'history', h.id);
    await mkdir(dir, { recursive: true });
    const events = [];
    const missing = [];
    for (const e of h.events) {
      const img = cache[e.article];
      let image = null;
      let credit = null;
      if (img && !img.none) {
        const ext = img.thumb.match(/\.(jpe?g|png|gif|webp|svg)(\.png)?(\?|$)/i);
        const type = img.thumb.toLowerCase().includes('.svg.png') ? 'png' : (ext?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
        const stamp = e.year < 0 ? `bc${-e.year}` : String(e.year);
        let name = `${stamp}-${slug(e.title)}.${type}`;
        // optimize-images.mjs turns PNG and GIF thumbnails into JPEG: keep that copy.
        const optimised = name.replace(/\.\w+$/, '.jpg');
        if (await exists(join(dir, optimised))) name = optimised;
        const dest = join(dir, name);
        if (!(await exists(dest))) {
          process.stdout.write(`  fetching ${h.id}/${name}\n`);
          await sleep(4000);
          await writeFile(dest, Buffer.from(await (await get(img.thumb)).arrayBuffer()));
        }
        image = `history/${h.id}/${name}`;
        credit = { artist: img.artist, license: img.license, url: img.page };
      } else {
        missing.push(`${e.title} (${img?.none ?? 'unresolved'})`);
      }
      // `article` stays: the quiz's "look it up" help opens it.
      events.push({ ...e, image, credit });
    }
    await mkdir(join(ROOT, 'public', 'data', 'history'), { recursive: true });
    await writeFile(
      join(ROOT, 'public', 'data', 'history', `${h.id}.json`),
      JSON.stringify({ leaders: h.leaders, events })
    );
    const { leaders: _l, events: _e, ...meta } = h;
    index.push(meta);
    console.log(`  ${h.id}: ${events.length} events, ${events.length - missing.length} with images`);
    for (const m of missing) console.log(`    no image: ${m}`);
  }
  await writeFile(join(ROOT, 'src', 'timelines', 'history-index.json'), JSON.stringify(index, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

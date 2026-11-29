#!/usr/bin/env node
// Writes public/data/events.json for the guided tour and saves one thumbnail
// per event in public/events/, with the author and licence Commons records.
//
// Commons rate-limits aggressively, so files are resolved in one API call,
// downloaded one at a time with a pause, and cached: a rerun only fetches
// what is missing.

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { EVENTS } from './lib/events.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMG_DIR = join(ROOT, 'public', 'events');
const OUT = join(ROOT, 'public', 'data', 'events.json');
const CREDITS = join(ROOT, 'data', 'raw', 'event-credits.json');
// Wikimedia asks automated clients to identify themselves with a contact.
const UA = { 'User-Agent': 'power-globe-build/0.1 (https://github.com/lazarkov/small-web-projects)' };
const THUMB_WIDTH = 960;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const exists = (p) => access(p).then(() => true, () => false);
const stripHtml = (s) => {
  const text = s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  // Commons often repeats the author in a hidden span: "Unknown authorUnknown author".
  return text.replace(/^(.+?)\s*\1$/, '$1');
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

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

async function main() {
  await mkdir(IMG_DIR, { recursive: true });
  const credits = (await exists(CREDITS)) ? JSON.parse(await readFile(CREDITS, 'utf8')) : {};

  // One API call for every file still missing a credit.
  const unresolved = EVENTS.map((e) => e.image).filter((f) => !credits[f]);
  if (unresolved.length) {
    const q = new URLSearchParams({
      action: 'query', format: 'json', prop: 'imageinfo',
      iiprop: 'url|extmetadata', iiurlwidth: String(THUMB_WIDTH),
      iiextmetadatafilter: 'Artist|LicenseShortName',
      titles: unresolved.map((f) => `File:${f}`).join('|'),
    });
    const d = await (await get(`https://commons.wikimedia.org/w/api.php?${q}`)).json();
    const back = new Map((d.query.normalized ?? []).map((n) => [n.to, n.from]));
    for (const page of Object.values(d.query.pages)) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      const file = (back.get(page.title) ?? page.title).replace(/^File:/, '');
      credits[file.replace(/_/g, ' ')] = {
        thumb: info.thumburl ?? info.url,
        page: info.descriptionurl,
        artist: stripHtml(info.extmetadata?.Artist?.value ?? 'Unknown'),
        license: info.extmetadata?.LicenseShortName?.value ?? 'see source',
      };
    }
    await writeFile(CREDITS, JSON.stringify(credits, null, 1));
  }

  const out = [];
  for (const e of EVENTS) {
    const credit = credits[e.image];
    if (!credit) throw new Error(`Commons file not found: ${e.image}`);
    const ext = credit.thumb.match(/\.(jpe?g|png)(\?|$)/i)?.[1]?.toLowerCase() ?? 'jpg';
    const name = `${e.year}-${slug(e.title)}.${ext === 'jpeg' ? 'jpg' : ext}`;
    const dest = join(IMG_DIR, name);
    if (!(await exists(dest))) {
      process.stdout.write(`  fetching ${name}\n`);
      await sleep(10000);
      await writeFile(dest, Buffer.from(await (await get(credit.thumb)).arrayBuffer()));
    }
    const { image: _file, ...rest } = e;
    out.push({
      ...rest,
      image: `events/${name}`,
      credit: { artist: credit.artist, license: credit.license, url: credit.page },
    });
  }
  await writeFile(OUT, JSON.stringify(out));
  console.log(`  wrote ${out.length} events`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

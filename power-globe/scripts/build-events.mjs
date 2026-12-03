#!/usr/bin/env node
// Writes the guided tours - public/data/events.json (power) and
// public/data/science/discoveries.json - and saves one thumbnail per stop,
// with the author and licence Commons records.
//
// Commons rate-limits aggressively, so files are resolved in one API call,
// downloaded one at a time with a pause, and cached: a rerun only fetches
// what is missing.

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DISCOVERIES } from './lib/discoveries.mjs';
import { EVENTS } from './lib/events.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOURS = [
  { list: EVENTS, out: join(ROOT, 'public', 'data', 'events.json'), dir: 'events' },
  { list: DISCOVERIES, out: join(ROOT, 'public', 'data', 'science', 'discoveries.json'), dir: 'science' },
];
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
  const credits = (await exists(CREDITS)) ? JSON.parse(await readFile(CREDITS, 'utf8')) : {};
  for (const tour of TOURS) await buildTour(tour, credits);
}

async function buildTour({ list, out: outFile, dir }, credits) {
  const imgDir = join(ROOT, 'public', dir);
  await mkdir(imgDir, { recursive: true });

  // One API call per 50 files still missing a credit (the API's batch limit).
  const missing = list.map((e) => e.image).filter((f) => !credits[f]);
  for (let i = 0; i < missing.length; i += 50) {
    const unresolved = missing.slice(i, i + 50);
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
  for (const e of list) {
    const credit = credits[e.image];
    if (!credit) throw new Error(`Commons file not found: ${e.image}`);
    const ext = credit.thumb.match(/\.(jpe?g|png|gif|webp)(\?|$)/i)?.[1]?.toLowerCase() ?? 'jpg';
    // BC years as "bc1650": a leading dash reads as an option to every CLI tool.
    const stamp = e.year < 0 ? `bc${-e.year}` : String(e.year);
    let name = `${stamp}-${slug(e.title)}.${ext === 'jpeg' ? 'jpg' : ext}`;
    // optimize-images.mjs turns PNG and GIF thumbnails into JPEG: keep that copy.
    const optimised = name.replace(/\.\w+$/, '.jpg');
    if (await exists(join(imgDir, optimised))) name = optimised;
    const dest = join(imgDir, name);
    if (!(await exists(dest))) {
      process.stdout.write(`  fetching ${name}\n`);
      await sleep(10000);
      await writeFile(dest, Buffer.from(await (await get(credit.thumb)).arrayBuffer()));
    }
    const { image: _file, ...rest } = e;
    out.push({
      ...rest,
      image: `${dir}/${name}`,
      credit: { artist: credit.artist, license: credit.license, url: credit.page },
    });
  }
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, JSON.stringify(out));
  console.log(`  wrote ${out.length} stops to ${outFile.slice(ROOT.length + 1)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

#!/usr/bin/env node
// Builds the Solar System timeline from scripts/lib/solar.mjs:
//
//   public/data/history/solar.json   its events, with image credits
//   public/history/solar/...         one thumbnail per event
//   src/timelines/solar-index.json   title, search and SEO fields
//
// Images as for the history timelines: the lead image of each event's
// Wikipedia article, only when it is freely licensed on Wikimedia Commons.
// Run scripts/optimize-images.mjs after it to shrink new thumbnails.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SOLAR } from './lib/solar.mjs';
import { exists, get, resolveImages, sleep, slug } from './lib/wiki-images.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'raw', 'history-images.json');

const cache = (await exists(CACHE)) ? JSON.parse(await readFile(CACHE, 'utf8')) : {};
await resolveImages(SOLAR.events.map((e) => e.article), cache, CACHE);

const dir = join(ROOT, 'public', 'history', 'solar');
await mkdir(dir, { recursive: true });
const events = [];
const missing = [];
for (const e of SOLAR.events) {
  const img = cache[e.article];
  let image = null;
  let credit = null;
  if (img && !img.none) {
    const ext = img.thumb.match(/\.(\w+)(?:\?.*)?$/);
    const type = img.thumb.toLowerCase().includes('.svg.png') ? 'png' : (ext?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    let name = `${slug(e.title)}.${type}`;
    const optimised = name.replace(/\.\w+$/, '.jpg');
    if (await exists(join(dir, optimised))) name = optimised;
    const dest = join(dir, name);
    if (!(await exists(dest))) {
      process.stdout.write(`  fetching solar/${name}\n`);
      await sleep(4000);
      await writeFile(dest, Buffer.from(await (await get(img.thumb)).arrayBuffer()));
    }
    image = `history/solar/${name}`;
    credit = { artist: img.artist, license: img.license, url: img.page };
  } else {
    missing.push(`${e.title} (${img?.none ?? 'unresolved'})`);
  }
  events.push({ ...e, image, credit });
}
await mkdir(join(ROOT, 'public', 'data', 'history'), { recursive: true });
await writeFile(join(ROOT, 'public', 'data', 'history', 'solar.json'), JSON.stringify({ leaders: [], events }));
const { events: _e, ...meta } = SOLAR;
await writeFile(join(ROOT, 'src', 'timelines', 'solar-index.json'), JSON.stringify(meta, null, 1));
console.log(`  solar: ${events.length} events, ${events.length - missing.length} with images`);
for (const m of missing) console.log(`    no image: ${m}`);

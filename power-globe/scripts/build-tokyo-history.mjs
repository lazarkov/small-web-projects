#!/usr/bin/env node
// Builds the History of Tokyo from scripts/lib/tokyo.mjs:
//
//   public/data/history/tokyo.json   its events, with image credits
//   public/history/tokyo/...         one thumbnail per event
//   src/timelines/tokyo-index.json   title, search and SEO fields
//
// As scripts/build-solar.mjs. --no-fetch: only cached and downloaded images.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TOKYO } from './lib/tokyo.mjs';
import { exists, get, resolveImages, sleep, slug } from './lib/wiki-images.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'raw', 'history-images.json');
const offline = process.argv.includes('--no-fetch');

const cache = (await exists(CACHE)) ? JSON.parse(await readFile(CACHE, 'utf8')) : {};
if (!offline) await resolveImages(TOKYO.events.map((e) => e.article), cache, CACHE);

const dir = join(ROOT, 'public', 'history', 'tokyo');
await mkdir(dir, { recursive: true });
const events = [];
const missing = [];
for (const e of TOKYO.events) {
  const img = cache[e.article];
  let image = null;
  let credit = null;
  if (img && !img.none) {
    const ext = img.thumb.match(/\.(\w+)(?:\?.*)?$/);
    const type = img.thumb.toLowerCase().includes('.svg.png') ? 'png' : (ext?.[1] ?? 'jpg').toLowerCase().replace('jpeg', 'jpg');
    const stamp = e.year < 0 ? `bc${-e.year}` : String(e.year);
    let name = `${stamp}-${slug(e.title)}.${type}`;
    const optimised = name.replace(/\.\w+$/, '.jpg');
    if (await exists(join(dir, optimised))) name = optimised;
    const dest = join(dir, name);
    if (!(await exists(dest)) && !offline) {
      process.stdout.write(`  fetching tokyo/${name}\n`);
      await sleep(4000);
      await writeFile(dest, Buffer.from(await (await get(img.thumb)).arrayBuffer()));
    }
    if (await exists(dest)) {
      image = `history/tokyo/${name}`;
      credit = { artist: img.artist, license: img.license, url: img.page };
    } else missing.push(`${e.title} (not fetched yet)`);
  } else {
    missing.push(`${e.title} (${img?.none ?? 'unresolved'})`);
  }
  events.push({ ...e, image, credit });
}
await mkdir(join(ROOT, 'public', 'data', 'history'), { recursive: true });
await writeFile(join(ROOT, 'public', 'data', 'history', 'tokyo.json'), JSON.stringify({ leaders: TOKYO.leaders ?? [], events }));
const { events: _e, leaders: _l, ...meta } = TOKYO;
await writeFile(join(ROOT, 'src', 'timelines', 'tokyo-index.json'), JSON.stringify(meta, null, 1));
console.log(`  tokyo: ${events.length} events, ${events.length - missing.length} with images`);
for (const m of missing) console.log(`    no image: ${m}`);

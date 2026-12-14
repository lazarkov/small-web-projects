#!/usr/bin/env node
// Builds a city's history (its event cards) from scripts/lib/<id>.mjs:
//
//   public/data/history/<id>.json   its events, with image credits
//   public/history/<id>/...         one thumbnail per event
//   src/timelines/<id>-index.json   title, search and SEO fields (and the panel's figures)
//
//   node scripts/build-city-history.mjs <id>            (resolve and download new images, then build)
//   node scripts/build-city-history.mjs <id> --no-fetch (only cached lookups and downloaded images)
//
// The lib exports META (id, title, span, summary, keywords, seo, panel...), EVENTS and optionally LEADERS -
// or one object with { ...meta, events, leaders } (as scripts/lib/tokyo.mjs's TOKYO). See scripts/cities/README.md.
// Images: each event's Wikipedia article's lead image, used only if the file is on Wikimedia Commons with a
// free licence (scripts/lib/wiki-images.mjs), credited with its artist, licence and file page.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { exists, get, resolveImages, sleep, slug } from './lib/wiki-images.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'raw', 'history-images.json');

/** { meta, events, leaders } from a city's lib module. */
function readLib(lib, id) {
  if (lib.META && lib.EVENTS) return { meta: lib.META, events: lib.EVENTS, leaders: lib.LEADERS ?? [] };
  const all = Object.values(lib).find((v) => v && typeof v === 'object' && Array.isArray(v.events) && v.id === id);
  if (!all) throw new Error(`scripts/lib/${id}.mjs: export META and EVENTS (or one object with id '${id}' and events)`);
  const { events, leaders, ...meta } = all;
  return { meta, events, leaders: leaders ?? [] };
}

/** Build city `id`; args as on the command line. */
export async function main(id, args = []) {
  if (!id || id.startsWith('-')) throw new Error('usage: node scripts/build-city-history.mjs <city id> [--no-fetch]');
  const offline = args.includes('--no-fetch');
  const { meta, events: src, leaders } = readLib(await import(pathToFileURL(join(ROOT, 'scripts', 'lib', `${id}.mjs`)).href), id);

  const cache = (await exists(CACHE)) ? JSON.parse(await readFile(CACHE, 'utf8')) : {};
  if (!offline) await resolveImages(src.filter((e) => e.article).map((e) => e.article), cache, CACHE);

  const dir = join(ROOT, 'public', 'history', id);
  await mkdir(dir, { recursive: true });
  const events = [];
  const missing = [];
  for (const e of src) {
    const img = e.article ? cache[e.article] : null;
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
        process.stdout.write(`  fetching ${id}/${name}\n`);
        await sleep(4000);
        await writeFile(dest, Buffer.from(await (await get(img.thumb)).arrayBuffer()));
      }
      if (await exists(dest)) {
        image = `history/${id}/${name}`;
        credit = { artist: img.artist, license: img.license, url: img.page };
      } else missing.push(`${e.title} (not fetched yet)`);
    } else {
      missing.push(`${e.title} (${e.article ? (img?.none ?? 'unresolved') : 'no article'})`);
    }
    events.push({ ...e, image, credit });
  }
  await mkdir(join(ROOT, 'public', 'data', 'history'), { recursive: true });
  await writeFile(join(ROOT, 'public', 'data', 'history', `${id}.json`), JSON.stringify({ leaders, events }));
  await writeFile(join(ROOT, 'src', 'timelines', `${id}-index.json`), JSON.stringify(meta, null, 1));
  console.log(`  ${id}: ${events.length} events, ${events.length - missing.length} with images`);
  for (const m of missing) console.log(`    no image: ${m}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2], process.argv.slice(3));

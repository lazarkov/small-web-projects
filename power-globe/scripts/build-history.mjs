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

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { HISTORIES } from './lib/histories.mjs';
import { exists, get, resolveImages, sleep, slug } from './lib/wiki-images.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'data', 'raw', 'history-images.json');

async function main() {
  const cache = (await exists(CACHE)) ? JSON.parse(await readFile(CACHE, 'utf8')) : {};
  // --no-fetch: only what is already cached and downloaded (quick, and safe to run alongside others).
  const offline = process.argv.includes('--no-fetch');
  if (!offline) await resolveImages(HISTORIES.flatMap((h) => h.events.map((e) => e.article)), cache, CACHE);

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
        if (offline && !(await exists(dest))) {
          missing.push(`${e.title} (not fetched yet)`);
          events.push({ ...e, image: null, credit: null });
          continue;
        }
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

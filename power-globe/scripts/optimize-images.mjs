#!/usr/bin/env node
// Shrinks the tour-card images to what a card needs: at most 800 px wide,
// progressive JPEG (PNG and GIF thumbnails from Commons become JPEG too), and
// points the data files at the new names. A card shows the image at about
// 240 px, 480 on a 2x screen; Commons' 960 px PNGs ran to megabytes each.
//
// Runs last in `npm run data`; files already optimised are left alone, so a
// rerun only touches new images.

import { readdir, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUB = join(ROOT, 'public');
const MAX_WIDTH = 800;
const QUALITY = 74;
/** A JPEG at most MAX_WIDTH wide and this small (or progressive) is taken as already done. */
const DONE_BYTES = 160_000;

/** Image folders, and the data files whose `image` fields point into them. */
const SETS = [
  { dir: 'history', data: async () => (await readdir(join(PUB, 'data', 'history'))).map((f) => `data/history/${f}`) },
  { dir: 'science', data: async () => ['data/science/discoveries.json'] },
  { dir: 'events', data: async () => ['data/events.json'] },
];

async function files(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await files(p)));
    else if (/\.(jpe?g|png|gif|webp)$/i.test(entry.name)) out.push(p);
  }
  return out;
}

async function main() {
  let before = 0;
  let after = 0;
  let changed = 0;
  for (const set of SETS) {
    const renamed = new Map(); // old public path -> new public path
    for (const file of await files(join(PUB, set.dir))) {
      const size = (await stat(file)).size;
      before += size;
      const ext = extname(file).toLowerCase();
      const meta = await sharp(file, { animated: false }).metadata();
      // Our own output is progressive; re-encoding it again would only lose quality.
      const done = (meta.width ?? 0) <= MAX_WIDTH && (meta.isProgressive || size <= DONE_BYTES);
      if ((ext === '.jpg' || ext === '.jpeg') && done) {
        after += size;
        continue;
      }
      const out = file.replace(/\.(jpe?g|png|gif|webp)$/i, '.jpg');
      const tmp = `${out}.tmp`;
      await sharp(file, { animated: false })
        .resize({ width: MAX_WIDTH, withoutEnlargement: true })
        // Transparent PNGs (diagrams, logos) sit on the card's black.
        .flatten({ background: '#000000' })
        .jpeg({ quality: QUALITY, progressive: true, mozjpeg: true })
        .toFile(tmp);
      if (out !== file) await unlink(file);
      await rename(tmp, out);
      after += (await stat(out)).size;
      changed++;
      if (out !== file) renamed.set(file.slice(PUB.length + 1), out.slice(PUB.length + 1));
    }
    if (!renamed.size) continue;
    for (const rel of await set.data()) {
      const path = join(PUB, rel);
      let text = await readFile(path, 'utf8');
      for (const [from, to] of renamed) text = text.split(JSON.stringify(from)).join(JSON.stringify(to));
      await writeFile(path, text);
    }
  }
  console.log(
    `  images: ${changed} optimised, ${(before / 1e6).toFixed(1)} MB -> ${(after / 1e6).toFixed(1)} MB`
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

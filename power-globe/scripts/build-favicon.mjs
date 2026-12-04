#!/usr/bin/env node
// Writes public/favicon.ico (16, 32 and 48 px, PNG-encoded) from public/favicon.svg.
// Crawlers and older tools ask for /favicon.ico whatever the page links; the
// .ico format can hold PNG images directly, so this just packs three PNGs.
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = [16, 32, 48];

const svg = await readFile(join(ROOT, 'public', 'favicon.svg'));
const pngs = await Promise.all(SIZES.map((s) => sharp(svg, { density: 384 }).resize(s, s).png().toBuffer()));

// ICONDIR, then one 16-byte ICONDIRENTRY per image, then the images.
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(pngs.length, 4);
let offset = 6 + 16 * pngs.length;
const entries = pngs.map((png, k) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(SIZES[k] % 256, 0); // width (0 = 256)
  e.writeUInt8(SIZES[k] % 256, 1); // height
  e.writeUInt8(0, 2); // palette size
  e.writeUInt8(0, 3); // reserved
  e.writeUInt16LE(1, 4); // colour planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(png.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += png.length;
  return e;
});
await writeFile(join(ROOT, 'public', 'favicon.ico'), Buffer.concat([header, ...entries, ...pngs]));
console.log(`  favicon.ico: ${SIZES.join(', ')} px`);

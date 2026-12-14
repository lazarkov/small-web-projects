#!/usr/bin/env node
// Renders the images search engines and social sites show for the site:
//
//   public/icons/   favicon-48, apple-touch-icon (180), icon-192, icon-512 and a
//                   maskable 512, from public/favicon.svg (Twemoji, CC BY 4.0)
//   public/og/      one 1200x630 preview per page: a screenshot of the real
//                   globe, used for og:image and twitter:image
//
// Needs a build (`npm run build`) and Chrome; run with `npm run og`, then
// build again so the pages point at the new images. `--only=history-of-paris,history-of-london` renders just those
// previews (and skips the icons).

import { spawn } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 4319;
// [image, page, longitude to light]: the globe shows the time of day the
// page is opened at, so each preview is taken at local noon over its region.
// Every page in the built sitemap gets one; the home page, which opens on the
// picker, borrows the Power of Nations globe.
const VIEW_LON = {
  'power-of-nations': -70, 'science-and-discovery': 25, 'us-history': -95, 'history-of-canada': -95,
  'history-of-the-united-kingdom': 0, 'history-of-china': 105, 'history-of-russia': 60, 'history-of-germany': 10,
};
async function slugs() {
  const sitemap = await readFile(join(ROOT, 'dist', 'sitemap.xml'), 'utf8');
  const index = JSON.parse(await readFile(join(ROOT, 'src', 'timelines', 'history-index.json'), 'utf8'));
  for (const h of index) if (h.seo) VIEW_LON[h.seo.slug] = h.view[0];
  // The cities in 3D: each one's meta in src/timelines/<id>-index.json (ids from CITY_IDS in meta.ts).
  const metaSrc = await readFile(join(ROOT, 'src', 'timelines', 'meta.ts'), 'utf8');
  for (const [, id] of metaSrc.match(/CITY_IDS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)) {
    const c = JSON.parse(await readFile(join(ROOT, 'src', 'timelines', `${id}-index.json`), 'utf8').catch(() => 'null'));
    if (c?.seo && c.view) VIEW_LON[c.seo.slug] = c.view[0];
  }
  const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => new URL(m[1]).pathname.split('/').filter(Boolean)[0])
    .filter(Boolean)
    // Event pages sit under their timeline's: one image per timeline. Other languages'
    // pages (/de/...) share the English images.
    .filter((s) => !LANGS.has(s))
    .filter((s, i, all) => all.indexOf(s) === i);
  return [['home', 'power-of-nations/', -70], ...pages.map((s) => [s, `${s}/`, VIEW_LON[s] ?? 0])];
}
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const BG = '#0d0d0d';
const LANGS = new Set(['es', 'it', 'de', 'ru', 'uk', 'hi', 'zh', 'sh', 'ja']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function icons(browser) {
  const svg = await readFile(join(ROOT, 'public', 'favicon.svg'), 'utf8');
  const dir = join(ROOT, 'public', 'icons');
  await mkdir(dir, { recursive: true });
  // [file, size, background, padding share]
  const sets = [
    ['favicon-48.png', 48, null, 0],
    ['icon-192.png', 192, null, 0.04],
    ['icon-512.png', 512, null, 0.04],
    ['apple-touch-icon.png', 180, BG, 0.14],
    // Maskable icons are cropped to a circle: keep the art in the middle 80%.
    ['icon-512-maskable.png', 512, BG, 0.2],
  ];
  const page = await browser.newPage();
  for (const [file, size, bg, pad] of sets) {
    await page.setViewportSize({ width: size, height: size });
    const inner = Math.round(size * (1 - 2 * pad));
    const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
    const off = Math.round(size * pad);
    await page.setContent(
      `<html><body style="margin:0;overflow:hidden;background:${bg ?? 'transparent'}">
        <img src="${src}" width="${inner}" height="${inner}" style="position:absolute;left:${off}px;top:${off}px" /></body></html>`
    );
    await page.screenshot({ path: join(dir, file), omitBackground: !bg, clip: { x: 0, y: 0, width: size, height: size } });
  }
  await page.close();
  console.log(`  icons: ${sets.length} written`);
}

async function previews(browser) {
  const dir = join(ROOT, 'public', 'og');
  await mkdir(dir, { recursive: true });
  for (const [slug, path, lon] of (await slugs()).filter(([s]) => !ONLY || ONLY.includes(s))) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    const noon = new Date(Date.UTC(2025, 5, 21, 12) - (lon / 15) * 3600e3);
    await page.clock.install({ time: noon });
    try {
      // Not 'networkidle': a page whose tour starts on arrival keeps fetching.
      await page.goto(`http://localhost:${PORT}/${path}`, { waitUntil: 'load', timeout: 60000 });
      await page.waitForFunction(() => !document.getElementById('loading'), { timeout: 60000 });
    } catch {
      // A page that will not load is reported, not fatal: the rest still render.
      console.warn(`  og: ${path} did not finish loading - skipped`);
      await page.close();
      continue;
    }
    // Let the camera settle and the borders and clouds load.
    await sleep(4500);
    await page.screenshot({ path: join(dir, `${slug}.jpg`), type: 'jpeg', quality: 82 });
    console.log(`  og: ${slug}.jpg`);
    await page.close();
  }
}

async function main() {
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  try {
    await sleep(2500);
    const browser = await chromium.launch({ channel: 'chrome', args: ['--use-gl=angle', '--ignore-gpu-blocklist'] });
    if (!ONLY) await icons(browser);
    await previews(browser);
    await browser.close();
  } finally {
    server.kill();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

// Load the page and report errors and a screenshot: node scripts/probe.mjs [port]
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5288';
const found = execSync('find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f 2>/dev/null | sort | tail -1').toString().trim();
const browser = await chromium.launch({ executablePath: found || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 720, height: 450 } });
page.on('pageerror', (e) => console.log('pageerror:', e.message));
page.on('console', (m) => console.log(m.type() + ':', m.text().slice(0, 300)));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(15000);
console.log('fps', await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => (++n, performance.now() - t0 < 3000 ? requestAnimationFrame(f) : r(n / 3)); requestAnimationFrame(f); })));
await page.screenshot({ path: '/tmp/ios-shots/probe.png', timeout: 90000 });
await browser.close();

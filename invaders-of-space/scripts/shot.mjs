// Screenshots of the game's screens, for checking the look: node scripts/shot.mjs [width] [height] [port]
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
const [, , w = '1440', h = '900', port = '5288'] = process.argv;
const found = execSync('find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f 2>/dev/null | sort | tail -1').toString().trim();
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || found || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, hasTouch: +w < 800 });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const shot = (n) => page.screenshot({ path: `/tmp/ios-shots/${n}-${w}.png` });
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForSelector('[data-a="normal"]', { state: 'visible', timeout: 30000 });
await page.waitForTimeout(3000);
await shot('title');
await page.click('[data-a="normal"]');
await page.waitForTimeout(400);
await page.keyboard.press('Space');
await page.waitForTimeout(200);
await page.keyboard.press('Space');
await page.waitForSelector('.command .go', { timeout: 20000 });
await page.waitForTimeout(1500);
await shot('plan');
// Deploy kinetic sats in four sectors.
for (const sec of [0, 1, 2, 5]) {
  await page.click(`.sectors [data-sector="${sec}"]`);
  await page.waitForTimeout(300);
  await page.click('[data-deploy="ksat"]');
  await page.click('[data-deploy="ksat"]');
}
await page.waitForTimeout(1200);
await shot('deployed');
await page.click('[data-act="start"]');
await page.click('[data-speed="3"]');
await page.waitForFunction(() => document.querySelector('.status')?.textContent.match(/HOSTILES (\d+)/)?.[1] > 4, null, { timeout: 120000 });
await page.waitForTimeout(4000);
await shot('battle1');
// Close in on the fighting.
await page.mouse.move(900, 450);
for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -200);
await page.waitForTimeout(2500);
await shot('battle2');
await page.evaluate(() => window.ios.win());
await page.waitForSelector('.debrief .go', { timeout: 30000 });
await page.waitForTimeout(1500);
await shot('debrief');
await page.click('.debrief .go');
await page.waitForTimeout(1500);
await page.evaluate(() => window.ios.jump('moon', 1, 10));
await page.waitForTimeout(20000);
await shot('assault');
console.log('errors:', errs.slice(0, 10).join('\n'));
await browser.close();

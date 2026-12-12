// Walk the tutorial (with a wave won by the dev hook): node scripts/tut-shot.mjs [port]
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5288';
const found = execSync('find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f 2>/dev/null | sort | tail -1').toString().trim();
const browser = await chromium.launch({ executablePath: found || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => console.log('pageerror:', e.message));
const note = async (n) => {
  await page.waitForTimeout(2500);
  const t = await page.$eval('.tutorial', (e) => (e.hidden ? '(hidden)' : e.querySelector('p').textContent));
  const lit = await page.$$eval('.tut-glow', (e) => e.map((x) => x.textContent.trim().slice(0, 20)));
  console.log(n, '|', t, '| glow:', lit.join(', '));
  await page.screenshot({ path: `/tmp/ios-shots/tut-${n}.png` });
};
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.clear());
await page.waitForSelector('[data-a="normal"]', { state: 'visible' });
await page.click('[data-a="normal"]');
await page.keyboard.press('Space');
await page.keyboard.press('Space');
await page.waitForSelector('.tutorial:not([hidden])');
for (let i = 0; i < 10; i++) {
  await note(`1-${i}`);
  if (await page.$eval('.tutorial', (e) => !/^EARTH HAS/.test(e.querySelector('p').textContent))) await page.click('.tut-glow');
  else break;
}
await note('2');
await page.click('.tut-glow');
await page.waitForSelector('.status');
await note('3');
await page.click('.tut-glow');
await note('3-after');
await page.evaluate(() => window.ios.win());
await page.waitForSelector('.debrief .go', { timeout: 400000 });
while (await page.$('.screen')) {
  await page.click('.debrief .go').catch(() => {});
  await page.waitForTimeout(3000);
}
for (let i = 0; i < 14; i++) {
  await note(`4-${i}`);
  if (!(await page.$('.tut-glow'))) break;
  await page.click('.tut-glow');
}
await browser.close();
console.log('done');

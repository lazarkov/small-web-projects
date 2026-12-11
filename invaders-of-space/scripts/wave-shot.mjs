// Plan screen with the forecast, then a wave in progress: node scripts/wave-shot.mjs [port]
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
const port = process.argv[2] ?? '5288';
const found = execSync('find ~/Library/Caches/ms-playwright -name chrome-headless-shell -type f 2>/dev/null | sort | tail -1').toString().trim();
const browser = await chromium.launch({ executablePath: found || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => console.log('pageerror:', e.message));
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
await page.evaluate(() => localStorage.clear());
await page.waitForSelector('[data-a="normal"]', { state: 'visible' });
await page.click('[data-a="normal"]');
await page.keyboard.press('Space');
await page.keyboard.press('Space');
await page.waitForSelector('.forecast .tag');
const secs = await page.$$eval('.forecast .tag', (b) => b.map((x) => x.dataset.sector));
console.log('expected', secs);
for (const sec of secs) {
  await page.click(`.sectors [data-sector="${sec}"]`);
  for (let i = 0; i < 3; i++) await page.click('[data-deploy="ksat"]');
}
await page.waitForTimeout(8000);
await page.screenshot({ path: '/tmp/ios-shots/wave-plan.png' });
await page.click('[data-act="start"]');
await page.click('[data-speed="3"]');
await page.waitForFunction(() => /HOSTILES [1-9]/.test(document.querySelector('.status')?.textContent ?? ''), null, { timeout: 400000, polling: 2000 });
await page.waitForTimeout(15000);
await page.screenshot({ path: '/tmp/ios-shots/wave-fight.png' });
console.log(await page.$eval('.status', (e) => e.textContent));
await browser.close();
console.log('done');

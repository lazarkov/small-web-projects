#!/usr/bin/env node
/**
 * Tell IndexNow search engines (Bing, Yandex, Seznam, Naver…) that the site changed, so they recrawl it in
 * minutes instead of weeks. Run it after a deploy is live, and only when the page's text or meta changed:
 *
 *   npm run indexnow
 *
 * Google does not use IndexNow; it reads sitemap.xml (submitted in Search Console). The key file is
 * public/<key>.txt and is public by design.
 */
const KEY = '86150cb9346a2677cde4b4ebdbfbe914';
const HOST = 'steampunk.wtf';
const urlList = [`https://${HOST}/`];
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});
console.log(`indexnow: ${urlList.length} page(s) → ${res.status} ${res.statusText}`);
if (!res.ok) process.exitCode = 1;

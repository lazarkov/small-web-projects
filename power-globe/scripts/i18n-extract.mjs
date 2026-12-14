#!/usr/bin/env node
// Writes everything a translator needs, in English, to i18n/en/:
//
//   ui.json        { "<English>": "<English>" } - every t('...') key in src/,
//                  the static text of index.html, and the scene captions
//   meta.json      per timeline: title, summary, span, SEO texts, the panel's
//                  notes and power names; and the site's own texts
//   history/<id>.json  per history timeline: leaders [name, role] and events
//                  { title, place, story }, in data order
//   solar.json     the Solar System's events, planet facts and FAQ
//   science.json   discoveries { title, byLabel, place, story } and people { name }
//   power.json     the Power of Nations events
//
// A translation is the same files under i18n/<lang>/, with the values
// translated and the structure (keys, order, array lengths) unchanged.
// scripts/build-i18n.mjs turns them into public/data/<lang>/.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createServer } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'i18n', 'en');
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const write = (p, v) => {
  mkdirSync(dirname(join(OUT, p)), { recursive: true });
  writeFileSync(join(OUT, p), `${JSON.stringify(v, null, 1)}\n`);
};

// ------------------------------------------------------------ ui strings
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? sourceFiles(join(dir, d.name)) : /\.ts$/.test(d.name) ? [join(dir, d.name)] : []
  );
}
const ui = new Set();
const unq = (s, q) => s.slice(1, -1).replace(new RegExp(`\\\\${q}`, 'g'), q).replace(/\\n/g, '\n');
for (const f of [...sourceFiles(join(ROOT, 'src')), join(ROOT, 'scripts', 'seo-pages.ts')]) {
  const src = readFileSync(f, 'utf8');
  // t('...'), t("..."), t(`...`) - a plain literal first argument.
  for (const m of src.matchAll(/\bt\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`$]*`)/g)) ui.add(unq(m[1], m[1][0]));
  // The armies on a war's fronts ("Soviet", "Central Powers"): shown through t() by the front layer.
  if (/[/\\](ww1|ww2-sides|coldwar)\.ts$/.test(f)) for (const m of src.matchAll(/\b(?:allied|axis): '([^']+)'/g)) ui.add(m[1]);
  // Scene captions: shown through t() by the stage.
  if (/[/\\]scenes[/\\]/.test(f)) for (const m of src.matchAll(/caption:\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g)) ui.add(unq(m[1], m[1][0]));
}
// index.html's own text (translated in the page by translateDom).
{
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
  for (const m of html.matchAll(/>([^<>]+)</g)) {
    const s = m[1].trim().replace(/\s+/g, ' ');
    if (/[A-Za-z]{2}/.test(s)) ui.add(s);
  }
  for (const m of html.matchAll(/\b(?:aria-label|title|placeholder|alt)="([^"]+)"/g)) if (/[A-Za-z]{2}/.test(m[1])) ui.add(m[1]);
}
// The sciences' names (a discovery's field, a scientist's), shown through t().
for (const p of ['public/data/science/discoveries.json', 'public/data/science/people.json']) for (const x of read(p)) if (x.field) ui.add(x.field);
// The cities' map labels (wards, districts, landmarks, rivers), shown through t() by the label layer:
// names in the engine's label layer and any src/cities/<id>/labels*.ts, and each city's districts.json
// and land.json rivers (skipped while a city has no data yet).
const CITY_IDS = [...readFileSync(join(ROOT, 'src', 'timelines', 'meta.ts'), 'utf8').match(/CITY_IDS = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const readIf = (p) => (existsSync(join(ROOT, p)) ? read(p) : null);
const labelFiles = [join(ROOT, 'src', 'city', 'layers', 'labels.ts')];
for (const id of CITY_IDS) {
  const dir = join(ROOT, 'src', 'cities', id);
  if (existsSync(dir)) for (const f of readdirSync(dir)) if (/^labels.*\.ts$/.test(f)) labelFiles.push(join(dir, f));
}
for (const f of labelFiles) if (existsSync(f)) for (const m of readFileSync(f, 'utf8').matchAll(/\bname: '([^']+)'/g)) ui.add(m[1]);
for (const id of CITY_IDS) {
  for (const x of readIf(`public/data/${id}/districts.json`) ?? []) if (x.name) ui.add(x.name);
  for (const r of readIf(`public/data/${id}/land.json`)?.rivers ?? []) if (r.name) ui.add(r.name);
}
write('ui.json', Object.fromEntries([...ui].filter(Boolean).sort().map((s) => [s, s])));

// ------------------------------------------------------------ timeline metadata
const server = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, entries: [] }, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', root: ROOT });
const metaMod = await server.ssrLoadModule('/src/timelines/meta.ts');
const facts = await server.ssrLoadModule('/src/solar/facts.ts');
await server.close();

const SERIES = ['territory', 'casualties', 'soldiers', 'population', 'gdp'];
const pickSeo = (s) => s && { titleTag: s.titleTag, description: s.description, intro: s.intro };
const meta = { site: { titleTag: metaMod.SITE.titleTag, description: metaMod.SITE.description, intro: metaMod.SITE.intro } };
for (const m of metaMod.ALL_META) {
  const out = { title: m.title, summary: m.summary };
  if (m.span) out.span = m.span;
  if (m.people) out.people = { heading: m.people.heading, prefix: m.people.prefix, active: m.people.active };
  for (const k of SERIES) if (m[k]) out[k] = { note: m[k].note, powers: m[k].powers.map((p) => ({ label: p.name, ...(p.endLabel ? { endLabel: p.endLabel } : {}) })) };
  const seo = pickSeo(m.seo ?? metaMod.SEO[m.id]);
  if (seo) out.seo = seo;
  meta[m.id] = out;
}
write('meta.json', meta);

// ------------------------------------------------------------ content
for (const h of [...read('src/timelines/history-index.json'), ...CITY_IDS.map((id) => ({ id }))]) {
  const d = readIf(`public/data/history/${h.id}.json`);
  if (!d) continue;
  write(`history/${h.id}.json`, {
    leaders: (d.leaders ?? []).map(([name, role]) => [name, role]),
    events: d.events.map((e) => ({ title: e.title, place: e.place, story: e.story })),
  });
}
{
  const d = read('public/data/history/solar.json');
  write('solar.json', {
    events: d.events.map((e) => ({ title: e.title, place: e.place, story: e.story })),
    facts: facts.FACTS,
    faq: facts.SOLAR_FAQ,
  });
}
write('science.json', {
  discoveries: read('public/data/science/discoveries.json').map((e) => ({ title: e.title, byLabel: e.byLabel ?? '', place: e.place, story: e.story })),
  people: read('public/data/science/people.json').map((p) => ({ name: p.name })),
});
write('power.json', { events: read('public/data/events.json').map((e) => ({ title: e.title, place: e.place, story: e.story })) });

const words = (v) => (typeof v === 'string' ? v.split(/\s+/).length : Array.isArray(v) ? v.reduce((a, x) => a + words(x), 0) : v && typeof v === 'object' ? Object.values(v).reduce((a, x) => a + words(x), 0) : 0);
let total = 0;
for (const f of ['ui.json', 'meta.json', 'solar.json', 'science.json', 'power.json', ...readdirSync(join(OUT, 'history')).map((f) => `history/${f}`)]) total += words(JSON.parse(readFileSync(join(OUT, f), 'utf8')));
console.log(`  i18n: ${ui.size} ui strings; ${Object.keys(meta).length} timelines; about ${total.toLocaleString('en-US')} words in i18n/en/`);
process.exit(0);

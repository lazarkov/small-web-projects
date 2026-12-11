#!/usr/bin/env node
// Checks a translation against the English: `node scripts/i18n-check.mjs de`.
// Every file in i18n/en/ must exist in i18n/<lang>/ with the same shape - the
// same keys, the same array lengths - every value a non-empty string where the
// English has one, {placeholders} and HTML tags kept. Prints what is wrong or
// missing (and how much is still identical to the English), exit code 1 if any.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const lang = process.argv[2];
if (!lang) {
  console.error('usage: node scripts/i18n-check.mjs <lang>');
  process.exit(2);
}
const EN = join(ROOT, 'i18n', 'en');
const TR = join(ROOT, 'i18n', lang);
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(join(dir, d.name)) : d.name.endsWith('.json') ? [join(dir, d.name)] : []));

const problems = [];
let strings = 0;
let same = 0;
const tokens = (s) => [...s.matchAll(/\{\w+\}|<\/?[a-z][^>]*>/gi)].map((m) => m[0].replace(/\s+class="[^"]*"/, '')).sort().join(' ');

function walk(en, tr, path, file) {
  if (typeof en === 'string') {
    // Empty in English (a discovery with no "by" line): nothing to translate.
    if (!en.trim()) return;
    strings++;
    if (typeof tr !== 'string' || !tr.trim()) return problems.push(`${file} ${path}: missing`);
    if (tokens(en) !== tokens(tr)) problems.push(`${file} ${path}: placeholders/tags differ - "${en.slice(0, 60)}" → "${tr.slice(0, 60)}"`);
    // Long English left as is (short names and numbers may rightly stay the same).
    if (tr === en && /[a-z]{3,}.*\s.*[a-z]{3,}/i.test(en) && en.length > 24) same++;
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(tr)) return problems.push(`${file} ${path}: should be an array`);
    if (tr.length !== en.length) problems.push(`${file} ${path}: ${tr.length} items, English has ${en.length}`);
    en.forEach((v, i) => walk(v, tr[i], `${path}[${i}]`, file));
    return;
  }
  if (en && typeof en === 'object') {
    if (!tr || typeof tr !== 'object') return problems.push(`${file} ${path}: should be an object`);
    for (const k of Object.keys(en)) walk(en[k], tr[k], path ? `${path}.${k}` : k, file);
  }
}

for (const f of files(EN)) {
  const rel = relative(EN, f);
  const t = join(TR, rel);
  if (!existsSync(t)) {
    problems.push(`${rel}: file missing`);
    continue;
  }
  let tr;
  try {
    tr = JSON.parse(readFileSync(t, 'utf8'));
  } catch (e) {
    problems.push(`${rel}: invalid JSON - ${e.message}`);
    continue;
  }
  walk(JSON.parse(readFileSync(f, 'utf8')), tr, '', rel);
}
for (const p of problems.slice(0, 200)) console.log(p);
if (problems.length > 200) console.log(`... and ${problems.length - 200} more`);
console.log(`${lang}: ${strings} strings checked, ${problems.length} problems, ${same} long strings identical to English`);
process.exit(problems.length ? 1 : 0);

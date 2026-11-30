#!/usr/bin/env node
// Builds public/data/science/people.json: the people behind the discoveries
// in scripts/lib/discoveries.mjs - when they were born and died, where they
// were born, and which discoveries are theirs.
//
// Life dates and birthplaces come from Laouenan et al., A cross-verified
// database of notable people, 3500 BC - 2018 AD, Scientific Data (2022),
// CC BY-SA 4.0. Its gaps are filled by hand below: a few ancient figures with
// no birth year, four people it does not list, and deaths after its 2018
// cut-off.

import { createReadStream } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGunzip } from 'node:zlib';

import { DISCOVERIES } from './lib/discoveries.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT_DIR = join(ROOT, 'public', 'data', 'science');

/**
 * Corrections and additions: name -> { birth, death, lat, lon }. Years before
 * AD 1 are negative; a value given here wins over the database's.
 */
const FIXES = {
  Imhotep: { birth: -2690, death: -2610 },
  Pythagoras: { birth: -570 },
  Euclid: { birth: -325, death: -265, lat: 31.2, lon: 29.92 },
  Leucippus: { birth: -480, death: -420 },
  // Not in the database.
  Ernst_Chain: { birth: 1906, death: 1979, lat: 52.52, lon: 13.4 },
  Ted_Hoff: { birth: 1937, lat: 43.16, lon: -77.61 },
  Sheperd_Doeleman: { birth: 1967, lat: 49.28, lon: -123.12 },
  John_Jumper: { birth: 1985, lat: 36.17, lon: -86.78 },
  // Died after the database's 2018 cut-off.
  Arno_Allan_Penzias: { death: 2024 },
  Peter_Higgs: { death: 2024 },
  Rainer_Weiss: { death: 2025 },
  James_Watson: { death: 2025 },
};

/** Lifespan assumed when the database has a birth but no death and the person is long dead. */
const ASSUMED_LIFESPAN = 70;
/** Born after this with no death year: treated as living. */
const LIVING_IF_BORN_AFTER = 1925;

const wanted = new Set(DISCOVERIES.flatMap((d) => d.by ?? []));

async function extract() {
  const cache = join(RAW, 'people-discoverers.tsv');
  try {
    return (await readFile(cache, 'utf8')).split('\n');
  } catch { /* build it */ }
  process.stdout.write('  finding the discoverers in notable-people (one-off)...\n');
  const stream = createReadStream(join(RAW, 'notable-people.csv.gz')).pipe(createGunzip());
  stream.setEncoding('utf8');
  let header = null;
  let col = {};
  const out = [];
  let row = [];
  let field = '';
  let quoted = false;
  const emit = () => {
    if (!header) {
      header = row;
      col = Object.fromEntries(header.map((h, i) => [h, i]));
      return;
    }
    if (!wanted.has(row[col.name])) return;
    out.push(
      [row[col.name], row[col.birth], row[col.death], row[col.bpla1], row[col.bplo1], row[col.wikidata_code], row[col.ranking_visib_5criteria]].join('\t')
    );
  };
  for await (const chunk of stream) {
    for (let i = 0; i < chunk.length; i++) {
      const c = chunk[i];
      if (quoted) {
        if (c === '"') {
          if (chunk[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); emit(); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
  }
  await writeFile(cache, out.join('\n'));
  return out;
}

const num = (v) => (v === '' || v == null || v === 'Missing' ? null : Math.round(Number(v)));

async function main() {
  const found = new Map();
  for (const line of await extract()) {
    const [name, b, d, lat, lon, qid, rank] = line.split('\t');
    const prev = found.get(name);
    // Namesakes: keep the more notable record.
    if (prev && prev.rank <= Number(rank)) continue;
    found.set(name, { b: num(b), d: num(d), lat: Number(lat), lon: Number(lon), qid, rank: Number(rank) });
  }

  const people = [];
  const missing = [];
  for (const key of wanted) {
    const db = found.get(key) ?? {};
    const fix = FIXES[key] ?? {};
    const birth = fix.birth ?? db.b;
    if (birth == null) {
      missing.push(key);
      continue;
    }
    let death = fix.death ?? db.d ?? null;
    if (death == null && birth <= LIVING_IF_BORN_AFTER) death = birth + ASSUMED_LIFESPAN;
    const lat = fix.lat ?? (Number.isFinite(db.lat) ? db.lat : null);
    const lon = fix.lon ?? (Number.isFinite(db.lon) ? db.lon : null);
    const works = DISCOVERIES.map((x, i) => ((x.by ?? []).includes(key) ? i : -1)).filter((i) => i >= 0);
    // A person's field is the field of most of their discoveries.
    const tally = {};
    for (const i of works) tally[DISCOVERIES[i].field] = (tally[DISCOVERIES[i].field] ?? 0) + 1;
    const field = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0];
    people.push({
      key,
      name: key.replace(/_\(.*\)$/, '').replace(/_/g, ' '),
      field,
      birth,
      death,
      lat: lat == null ? null : +lat.toFixed(2),
      lon: lon == null ? null : +lon.toFixed(2),
      qid: db.qid ?? null,
      works,
    });
  }
  if (missing.length) throw new Error(`no birth year for: ${missing.join(', ')}`);
  people.sort((a, b) => a.birth - b.birth);

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(OUT_DIR, 'people.json'), JSON.stringify(people));
  const fromDb = people.filter((p) => found.has(p.key)).length;
  console.log(`  discoverers: ${people.length} (${fromDb} from notable-people, ${people.length - fromDb} added by hand)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

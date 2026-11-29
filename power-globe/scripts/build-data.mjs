#!/usr/bin/env node
// Downloads the source datasets, joins them into one dense year x entity x
// metric cube, and writes the two files the app loads at runtime:
//
//   public/data/metrics.json  - entities, per-year metrics, territory timeline
//   public/data/world.json    - country polygons keyed by ISO3, as TopoJSON so
//                               neighbours share border arcs and the app can
//                               dissolve the borders inside an empire
//
// Raw downloads are cached in data/raw/. Delete that directory (or run
// `npm run data:clean`) to refetch.

import { mkdir, readFile, writeFile, access, copyFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { topology } from 'topojson-server';

import { COW_TO_ISO, COW_EXCLUDED } from './lib/cow-iso.mjs';
import { TERRITORIES, buildTerritoryIndex, rulerOf } from './lib/territories.mjs';
import { FLAGS, NAMES } from './lib/history.mjs';
import {
  TECH_COMPONENTS, TECH_RAW, TECH_SERIES, TECH_SOURCES, buildTech, makeNameResolver,
} from './lib/tech.mjs';

const exec = promisify(execFile);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'public', 'data');

export const YEAR_MIN = 1700;
export const YEAR_MAX = 2025;
const YEARS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MIN + i);

// From this year on, trade comes from the World Bank series instead of CEPII.
const TRADE_SPLICE_YEAR = 1960;

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

const OWID = (slug) =>
  `https://ourworldindata.org/grapher/${slug}.csv?useColumnShortNames=true`;

const SOURCES = [
  {
    file: 'population.csv',
    url: OWID('population'),
    label: 'Population',
    cite: 'HYDE (2023), Gapminder (2022), UN WPP (2024) via Our World in Data',
  },
  {
    file: 'gdp-per-capita.csv',
    url: OWID('gdp-per-capita-maddison-project-database'),
    label: 'GDP per capita',
    cite: 'Maddison Project Database 2023 (Bolt & van Zanden) via Our World in Data',
  },
  {
    file: 'exports-share-gdp.csv',
    url: OWID('merchandise-exports-gdp-cepii'),
    label: 'Merchandise exports (% of GDP)',
    cite: 'Fouquin & Hugot, CEPII TRADHIST (2016) via Our World in Data',
  },
  {
    file: 'exports-wb.csv',
    url: OWID('exports-of-goods-and-services-constant-2010-us'),
    label: 'Exports of goods & services',
    cite: 'World Bank World Development Indicators (2025) via Our World in Data',
  },
  {
    file: 'nuclear-warheads.csv',
    url: OWID('nuclear-warhead-stockpiles'),
    label: 'Nuclear warheads',
    cite: 'Federation of American Scientists (2025) via Our World in Data',
  },
  {
    file: 'NMC-70-abridged.csv',
    url: null, // extracted from the CoW zip below
    label: 'Military personnel & expenditure',
    cite: 'Correlates of War National Material Capabilities v7.0 (1816-2022)',
  },
  {
    file: 'ne_50m.geojson',
    url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson',
    label: 'Country borders',
    cite: 'Natural Earth 1:50m Admin 0 Countries (public domain)',
  },
];

const COW_ZIP = 'https://correlatesofwar.org/wp-content/uploads/NMCv7.zip';

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

async function fetchToFile(url, dest) {
  process.stdout.write(`  fetching ${url.slice(0, 78)}...\n`);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Fetch from Wikimedia Commons politely: paced, with an identifying
 * User-Agent, retrying with backoff when it answers 429 Too Many Requests.
 */
async function fetchCommons(path) {
  const url = path.startsWith('http') ? path : `https://commons.wikimedia.org/wiki/${path}`;
  for (let attempt = 1; ; attempt++) {
    await sleep(1200);
    const res = await fetch(url, {
      headers: { 'User-Agent': 'power-globe-build/0.1 (offline data build; small-web-projects)' },
      redirect: 'follow',
    });
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    if (res.status !== 429 || attempt >= 8) throw new Error(`${res.status} for ${url}`);
    // Honour Retry-After when the server sends one.
    const wait = Number(res.headers.get('retry-after')) * 1000 || 5000 * attempt;
    await sleep(wait);
  }
}

/** Direct upload.wikimedia.org URL for a Commons file, resolved in batches. */
const commonsUrls = new Map();
async function commonsUrl(file) {
  if (!commonsUrls.has(file)) {
    const pending = [file];
    const q = new URLSearchParams({
      action: 'query', format: 'json', prop: 'imageinfo', iiprop: 'url',
      titles: pending.map((f) => `File:${f}`).join('|'),
    });
    const d = JSON.parse((await fetchCommons(`https://commons.wikimedia.org/w/api.php?${q}`)).toString());
    for (const page of Object.values(d.query.pages)) {
      const url = page.imageinfo?.[0]?.url;
      if (url) commonsUrls.set(file, url);
    }
    if (!commonsUrls.has(file)) throw new Error(`Commons file not found: ${file}`);
  }
  return commonsUrls.get(file);
}

async function ensureRaw() {
  await mkdir(RAW, { recursive: true });
  for (const s of SOURCES) {
    const dest = join(RAW, s.file);
    if (await exists(dest)) continue;
    if (s.url) {
      await fetchToFile(s.url, dest);
    } else {
      // Correlates of War ships a zip containing a zip.
      const zip = join(RAW, 'NMCv7.zip');
      if (!(await exists(zip))) await fetchToFile(COW_ZIP, zip);
      await exec('unzip', ['-o', '-q', zip, '-d', RAW]);
      await exec('unzip', ['-o', '-q', join(RAW, 'NMCv7', 'NMC-v7-abridged.zip'), '-d', RAW]);
    }
  }
  for (const s of TECH_RAW) {
    const dest = join(RAW, s.file);
    if (await exists(dest)) continue;
    if (s.url) {
      await fetchToFile(s.url, dest);
    } else {
      const zip = join(RAW, s.file + '.zip');
      await fetchToFile(s.zip, zip);
      await exec('unzip', ['-o', '-q', zip, s.file, '-d', RAW]);
    }
  }
}

// ---------------------------------------------------------------------------
// CSV parsing (RFC 4180 enough for these files - OWID quotes names with commas)
// ---------------------------------------------------------------------------

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows
    .filter((r) => r.length === header.length)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
}

const readCsv = async (file) => parseCsv(await readFile(join(RAW, file), 'utf8'));

/**
 * Trim a dense series to [firstIndex, ...values through the last value], or
 * null when it is empty. Most technology series cover a fraction of the 326
 * years, and padding them out with nulls would roughly double the file.
 */
function sparse(values) {
  let a = values.findIndex((v) => v != null);
  if (a < 0) return null;
  let b = values.length - 1;
  while (values[b] == null) b--;
  return [a, ...values.slice(a, b + 1)];
}

// ---------------------------------------------------------------------------
// Series assembly
// ---------------------------------------------------------------------------

/** Sparse observations for one entity+metric: Map<year, value>. */
function addObs(store, id, year, value) {
  if (!Number.isFinite(value)) return;
  if (!store.has(id)) store.set(id, new Map());
  store.get(id).set(year, value);
}

/**
 * Densify sparse observations across YEARS.
 *
 * Returns { values, flags } where flags mark provenance per year:
 *   0 = no data, 1 = observed, 2 = interpolated between observations,
 *   3 = carried forward past the last observation.
 *
 * Gaps longer than `maxGap` are left empty rather than interpolated, so a
 * single 1700 benchmark and a single 1850 benchmark do not silently become a
 * confident 150-year trend line.
 */
function densify(obs, { maxGap = 60, carryForward = 0 } = {}) {
  const values = new Array(YEARS.length).fill(null);
  const flags = new Uint8Array(YEARS.length);
  if (!obs || obs.size === 0) return { values, flags };

  const pts = [...obs.entries()]
    .filter(([y]) => y >= YEAR_MIN - 200 && y <= YEAR_MAX)
    .sort((a, b) => a[0] - b[0]);
  if (pts.length === 0) return { values, flags };

  const idx = (y) => y - YEAR_MIN;

  for (const [y, v] of pts) {
    if (y >= YEAR_MIN) { values[idx(y)] = v; flags[idx(y)] = 1; }
  }

  for (let k = 0; k < pts.length - 1; k++) {
    const [y0, v0] = pts[k];
    const [y1, v1] = pts[k + 1];
    const gap = y1 - y0;
    if (gap <= 1 || gap > maxGap) continue;
    for (let y = y0 + 1; y < y1; y++) {
      if (y < YEAR_MIN || y > YEAR_MAX) continue;
      const t = (y - y0) / gap;
      values[idx(y)] = v0 + (v1 - v0) * t;
      flags[idx(y)] = 2;
    }
  }

  if (carryForward > 0) {
    const [lastYear, lastVal] = pts[pts.length - 1];
    for (let y = lastYear + 1; y <= Math.min(YEAR_MAX, lastYear + carryForward); y++) {
      if (y < YEAR_MIN) continue;
      values[idx(y)] = lastVal;
      flags[idx(y)] = 3;
    }
  }

  return { values, flags };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log('power-globe data build');
  console.log(`  range ${YEAR_MIN}-${YEAR_MAX} (${YEARS.length} years)`);
  await ensureRaw();
  await mkdir(OUT, { recursive: true });

  const names = new Map();
  const pop = new Map();
  const gdppc = new Map();
  const expShare = new Map();
  const expAbs = new Map();
  const nukes = new Map();
  const milper = new Map();
  const milex = new Map();
  const irst = new Map();
  const pec = new Map();
  const tpop = new Map();
  const owidNames = [];

  // --- Population -----------------------------------------------------------
  for (const r of await readCsv('population.csv')) {
    const iso = r.code;
    if (!iso || iso.length !== 3) continue;
    const y = +r.year;
    if (y < YEAR_MIN - 200 || y > YEAR_MAX) continue;
    if (!names.has(iso)) owidNames.push([r.entity, iso]);
    names.set(iso, r.entity);
    addObs(pop, iso, y, +r.population_historical);
  }

  // --- GDP per capita (2011 international $) -------------------------------
  for (const r of await readCsv('gdp-per-capita.csv')) {
    const iso = r.code;
    if (!iso || iso.length !== 3) continue;
    const y = +r.year;
    if (y < YEAR_MIN - 200 || y > YEAR_MAX) continue;
    if (!names.has(iso)) names.set(iso, r.entity);
    addObs(gdppc, iso, y, +r.gdp_per_capita);
  }

  // --- Merchandise exports as % of GDP -------------------------------------
  {
    const rows = await readCsv('exports-share-gdp.csv');
    const col = Object.keys(rows[0]).find((k) => k !== 'entity' && k !== 'code' && k !== 'year');
    for (const r of rows) {
      const iso = r.code;
      if (!iso || iso.length !== 3) continue;
      addObs(expShare, iso, +r.year, +r[col]);
    }
  }

  // --- Exports, absolute (World Bank, 1960-) -------------------------------
  // Spliced in from TRADE_SPLICE_YEAR onward. The two series use different
  // units (constant 2010 US$ vs the 2011 int-$ implied by Maddison x CEPII),
  // which is harmless because the index only ever compares countries *within*
  // a single year, never a value across years.
  for (const r of await readCsv('exports-wb.csv')) {
    const iso = r.code;
    if (!iso || iso.length !== 3) continue;
    addObs(expAbs, iso, +r.year, +r.ne_exp_gnfs_kd);
  }

  // --- Nuclear warheads -----------------------------------------------------
  for (const r of await readCsv('nuclear-warheads.csv')) {
    const iso = r.code;
    if (!iso || iso.length !== 3) continue;
    addObs(nukes, iso, +r.year, +r.number_of_warheads);
  }

  // --- Correlates of War: military personnel & expenditure -----------------
  // Several CoW codes map to one ISO3 (West + East Germany, North + South
  // Vietnam, the two Yemens), so values are summed rather than overwritten.
  const cowSum = (store, id, year, value) => {
    if (!Number.isFinite(value) || value < 0) return;
    if (!store.has(id)) store.set(id, new Map());
    const m = store.get(id);
    m.set(year, (m.get(year) ?? 0) + value);
  };
  let cowUnmapped = new Set();
  for (const r of await readCsv('NMC-70-abridged.csv')) {
    const ccode = +r.ccode;
    if (COW_EXCLUDED.has(ccode)) continue;
    const iso = COW_TO_ISO[ccode];
    if (!iso) { cowUnmapped.add(`${r.stateabb}:${ccode}`); continue; }
    const y = +r.year;
    if (y < YEAR_MIN || y > YEAR_MAX) continue;
    // CoW uses -9 for missing.
    const mp = +r.milper;
    const mx = +r.milex;
    if (mp >= 0) cowSum(milper, iso, y, mp);
    if (mx >= 0) cowSum(milex, iso, y, mx);
    // Iron & steel (thousand tons) and primary energy (thousand coal-ton
    // equivalents) feed the technology index.
    if (+r.irst >= 0) cowSum(irst, iso, y, +r.irst);
    if (+r.pec >= 0) cowSum(pec, iso, y, +r.pec);
    if (+r.tpop >= 0) cowSum(tpop, iso, y, +r.tpop);
  }
  if (cowUnmapped.size) {
    console.warn(`  ! unmapped CoW codes: ${[...cowUnmapped].join(', ')}`);
  }

  // --- Geometry -------------------------------------------------------------
  const geo = JSON.parse(await readFile(join(RAW, 'ne_50m.geojson'), 'utf8'));
  const round = (n, p = 2) => Math.round(n * 10 ** p) / 10 ** p;
  const roundCoords = (c) =>
    typeof c[0] === 'number' ? [round(c[0]), round(c[1])] : c.map(roundCoords);

  const features = [];
  // ISO2 -> ISO3, for WIPO's office codes. Dissolved states map to their core
  // successor, as everywhere else.
  const iso2 = new Map([['SU', 'RUS'], ['DD', 'DEU'], ['YU', 'SRB'], ['CS', 'CZE'], ['ZR', 'COD']]);
  // OA is OAPI, a regional office for 17 states; it has no single country to credit.
  for (const f of geo.features) {
    const p = f.properties;
    let iso = p.ISO_A3_EH && p.ISO_A3_EH !== '-99' ? p.ISO_A3_EH : p.ADM0_ISO;
    if (!iso || iso === '-99') continue;
    if (iso === 'KOS') iso = 'XKX';
    const a2 = p.ISO_A2_EH && p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2;
    if (a2 && a2 !== '-99' && !iso2.has(a2)) iso2.set(a2, iso);
    if (p.TYPE === 'Dependency' || p.TYPE === 'Indeterminate') continue;
    features.push({
      type: 'Feature',
      id: iso,
      properties: { name: p.NAME, continent: p.CONTINENT },
      geometry: { type: f.geometry.type, coordinates: roundCoords(f.geometry.coordinates) },
    });
    if (!names.has(iso)) names.set(iso, p.NAME);
  }
  console.log(`  geometry: ${features.length} polygons`);

  // Only keep entities we can actually draw or that rule something we can draw.
  const drawable = new Set(features.map((f) => f.id));
  const rulers = new Set(TERRITORIES.map(([, ruler]) => ruler));
  const keep = (id) => drawable.has(id) || rulers.has(id);

  // --- Build the cube -------------------------------------------------------
  const ids = [...new Set([...pop.keys(), ...gdppc.keys(), ...milper.keys()])]
    .filter(keep)
    .sort();

  // Pass 1: densify every series and derive total GDP.
  const dense = new Map();
  for (const id of ids) {
    const d = {
      P: densify(pop.get(id), { maxGap: 60, carryForward: 2 }),
      C: densify(gdppc.get(id), { maxGap: 60, carryForward: 3 }),
      E: densify(expShare.get(id), { maxGap: 30, carryForward: 0 }),
      EA: densify(expAbs.get(id), { maxGap: 10, carryForward: 1 }),
      N: densify(nukes.get(id), { maxGap: 5, carryForward: 0 }),
      MP: densify(milper.get(id), { maxGap: 10, carryForward: 3 }),
      MX: densify(milex.get(id), { maxGap: 10, carryForward: 3 }),
      gdp: new Array(YEARS.length).fill(null),
      gdpFlags: new Uint8Array(YEARS.length),
    };
    for (let i = 0; i < YEARS.length; i++) {
      if (d.P.values[i] != null && d.C.values[i] != null) {
        d.gdp[i] = d.C.values[i] * d.P.values[i] / 1e6; // millions of 2011 int-$
        d.gdpFlags[i] = Math.max(d.P.flags[i], d.C.flags[i]);
      }
    }
    dense.set(id, d);
  }

  // Pass 2: chain-link the two trade series.
  //
  // Maddison x CEPII yields exports in 2011 int-$; the World Bank series is in
  // constant 2010 US$. Those are different units, so letting some countries use
  // one and some the other inside a single year would corrupt that year's
  // shares. Instead, for each year in the overlap, derive a scale factor from
  // the countries reporting in BOTH series and convert the CEPII-derived values
  // onto the World Bank scale before filling gaps with them.
  const tradeScale = new Array(YEARS.length).fill(1);
  for (let i = 0; i < YEARS.length; i++) {
    if (YEAR_MIN + i < TRADE_SPLICE_YEAR) continue;
    let sumWb = 0;
    let sumCepii = 0;
    for (const d of dense.values()) {
      const wb = d.EA.values[i];
      const cepii = d.gdp[i] != null && d.E.values[i] != null
        ? d.gdp[i] * d.E.values[i] / 100
        : null;
      if (wb != null && cepii != null && cepii > 0) {
        sumWb += wb / 1e6;
        sumCepii += cepii;
      }
    }
    tradeScale[i] = sumCepii > 0 ? sumWb / sumCepii : 1;
  }

  // Technology series, on the same entity keys.
  const { resolve, unmatched } = makeNameResolver(owidNames);
  const wipoUnmatched = new Set();
  const tech = await buildTech({
    raw: RAW,
    years: YEARS,
    readCsv,
    parseCsv,
    densify,
    resolve,
    isoFrom2: (code) => {
      const iso = iso2.get(code);
      if (!iso) wipoUnmatched.add(code);
      return iso ?? null;
    },
    dense,
    cow: { irst, pec, tpop },
  });
  if (unmatched.size) console.warn(`  ! unmatched country names: ${[...unmatched].join(', ')}`);
  if (wipoUnmatched.size) console.warn(`  ! unmatched WIPO offices: ${[...wipoUnmatched].join(', ')}`);

  // Pass 3: assemble the output cube.
  const entities = {};
  let liveCells = 0;
  for (const id of ids) {
    const { P, C: _C, E, EA, N, MP, MX, gdp: gdpRaw, gdpFlags } = dense.get(id);
    const gdp = gdpRaw.map((v) => (v == null ? null : round(v, 1)));
    const exports = new Array(YEARS.length).fill(null);

    for (let i = 0; i < YEARS.length; i++) {
      const cepii = gdpRaw[i] != null && E.values[i] != null
        ? gdpRaw[i] * E.values[i] / 100
        : null;
      if (YEAR_MIN + i >= TRADE_SPLICE_YEAR) {
        if (EA.values[i] != null) exports[i] = round(EA.values[i] / 1e6, 1);
        else if (cepii != null) exports[i] = round(cepii * tradeScale[i], 1);
      } else if (cepii != null) {
        exports[i] = round(cepii, 1);
      }
    }

    const series = {
      pop: P.values.map((v) => (v == null ? null : Math.round(v / 1e3))), // thousands
      gdp,
      exports,
      nukes: N.values.map((v) => (v == null ? null : Math.round(v))),
      milper: MP.values.map((v) => (v == null ? null : Math.round(v))), // thousands
      milex: MX.values.map((v) => (v == null ? null : Math.round(v))), // thousands, current
    };

    const t = tech.get(id);
    if (t) Object.assign(series, t.series);

    const anyData = Object.values(series).some((s) => s.some((v) => v != null));
    if (!anyData) continue;

    // Provenance: 1 observed, 2 interpolated, 3 carried forward. Reported at
    // the year level as the weakest flag among the metrics present, because
    // that is what the UI needs to warn about.
    const quality = new Array(YEARS.length).fill(0);
    for (let i = 0; i < YEARS.length; i++) {
      const fs = [gdpFlags[i], P.flags[i], MP.flags[i], N.flags[i]].filter((f) => f > 0);
      quality[i] = fs.length ? Math.max(...fs) : 0;
      if (quality[i] > 0) liveCells++;
    }

    const sparseSeries = {};
    for (const [key, values] of Object.entries(series)) {
      const sp = sparse(values);
      if (sp) sparseSeries[key] = sp;
    }
    entities[id] = {
      name: names.get(id) ?? id,
      series: sparseSeries,
      quality,
      techQuality: t ? Array.from(t.flags) : new Array(YEARS.length).fill(0),
    };
  }

  console.log(`  entities: ${Object.keys(entities).length}, populated year-cells: ${liveCells}`);

  const metrics = {
    yearMin: YEAR_MIN,
    yearMax: YEAR_MAX,
    power: [
      // Default weights follow the realist view of power (Mearsheimer, The
      // Tragedy of Great Power Politics; Waltz, Theory of International
      // Politics): wealth is the base everything else is bought with, military
      // power is what counts in the end, and trade is a weak, liberal-flavoured
      // proxy for either. Each weight ships with its reason for the UI.
      {
        key: 'gdp', label: 'GDP', unit: 'million 2011 int-$', defaultWeight: 3,
        why: 'Wealth is the foundation of power: it pays for armies and sustains a long war.',
      },
      {
        key: 'milex', label: 'Military spending', unit: 'thousands, current', defaultWeight: 2.5,
        why: 'Wealth actually turned into force. Latent power only counts once it is mobilised.',
      },
      {
        key: 'milper', label: 'Military personnel', unit: 'thousands', defaultWeight: 1.5,
        why: 'Land power decides wars, but headcount alone overrates large, badly equipped armies.',
      },
      {
        key: 'pop', label: 'Population', unit: 'thousands', defaultWeight: 1,
        why: 'The pool armies are drawn from. Necessary, but a big poor country is not a great power.',
      },
      {
        key: 'nukes', label: 'Nuclear warheads', unit: 'warheads', defaultWeight: 1,
        why: 'A secure second strike guarantees survival, but warheads beyond it add little power.',
      },
      {
        key: 'exports', label: 'Exports', unit: 'million 2011 int-$', defaultWeight: 0.5,
        why: 'Trade mostly re-counts GDP, and dependence on it is a vulnerability as much as a lever.',
      },
      {
        // Not a series: the app feeds the technology index's own result in.
        key: 'tech', label: 'Technology', unit: 'share', defaultWeight: 1.5,
        why: 'Better technology multiplies force, but realists count it mostly through the wealth and arms it yields.',
      },
    ].map((c) => ({ ...c, series: c.key === 'tech' ? [] : [c.key] })),
    tech: TECH_COMPONENTS.map((c) => ({
      ...c,
      series: TECH_SERIES.filter((s) => s.comp === c.key).map((s) => s.key),
    })),
    techSeries: Object.fromEntries(TECH_SERIES.map((s) => [s.key, s.label])),
    techDenominators: Object.fromEntries(
      TECH_SERIES.filter((s) => s.denom).map((s) => [s.key, s.denom])
    ),
    sources: [...SOURCES, ...TECH_SOURCES].map(({ label, cite }) => ({ label, cite })),
    territories: TERRITORIES,
    names: NAMES,
    entities,
  };

  await writeFile(join(OUT, 'metrics.json'), JSON.stringify(metrics));
  // Quantised to ~0.004 degrees: finer than the texture's ~0.18 degree pixel,
  // and it snaps neighbours' near-identical vertices onto shared arcs.
  const world = topology({ countries: { type: 'FeatureCollection', features } }, 1e5);
  await writeFile(join(OUT, 'world.json'), JSON.stringify(world));

  // --- Sanity report --------------------------------------------------------
  const tIndex = buildTerritoryIndex();
  const sample = [1700, 1800, 1850, 1900, 1945, 1990, 2020];
  console.log('\n  coverage check (polygons with an owner that has data):');
  for (const y of sample) {
    const i = y - YEAR_MIN;
    let painted = 0;
    for (const f of features) {
      const owner = rulerOf(tIndex, f.id, y) ?? f.id;
      const e = entities[owner];
      if (e && e.quality[i] > 0) painted++;
    }
    const pct = ((painted / features.length) * 100).toFixed(0);
    console.log(`    ${y}: ${String(painted).padStart(3)}/${features.length} (${pct}%)`);
  }

  // --- Flags ------------------------------------------------------------------
  // Modern flags are copied from the flag-icons package; historical ones are
  // fetched once from Wikimedia Commons and cached alongside them.
  const iso3to2 = new Map([...iso2].filter(([a2]) => a2.length === 2).map(([a2, a3]) => [a3, a2]));
  const flagRows = [];
  const flagFile = async (value) => {
    if (/^[a-z]{2}$/.test(value)) {
      const dest = join(OUT, '..', 'flags', `${value}.svg`);
      if (!(await exists(dest))) {
        await mkdir(dirname(dest), { recursive: true });
        await copyFile(join(ROOT, 'node_modules', 'flag-icons', 'flags', '4x3', `${value}.svg`), dest);
      }
      return `flags/${value}.svg`;
    }
    const slug = value.normalize('NFKD').replace(/[^A-Za-z0-9.()-]+/g, '_');
    const dest = join(OUT, '..', 'flags', 'h', slug);
    if (!(await exists(dest))) {
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, await fetchCommons(await commonsUrl(value)));
    }
    return `flags/h/${slug}`;
  };
  const curated = new Set(FLAGS.map(([iso]) => iso));
  for (const [iso, value, from, to] of FLAGS) flagRows.push([iso, await flagFile(value), from, to]);
  // Everything else shows its modern flag.
  const flagDefault = {};
  for (const id of Object.keys(entities)) {
    const a2 = iso3to2.get(id)?.toLowerCase();
    if (curated.has(id) || !a2) continue;
    try {
      flagDefault[id] = await flagFile(a2);
    } catch { /* no flag-icons entry */ }
  }
  metrics.flags = flagRows;
  metrics.flagDefault = flagDefault;
  await writeFile(join(OUT, 'metrics.json'), JSON.stringify(metrics));

  const { size } = await import('node:fs').then((m) => m.promises.stat(join(OUT, 'metrics.json')));
  console.log(`\n  wrote public/data/metrics.json (${(size / 1e6).toFixed(1)} MB)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

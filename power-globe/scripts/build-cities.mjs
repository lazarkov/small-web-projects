#!/usr/bin/env node
// Builds public/data/cities.json: the world's large cities with a population
// for every 5th year from 1700 to 2025, for the city lights and labels.
//
// Sources, joined on name + position:
//   Chandler (1987) via Reba, Reitsma & Seto, Spatializing 6,000 years of
//     global urbanization, Scientific Data (2016), CC BY 4.0 - to 1975
//   Natural Earth populated places (public domain), pop_max - about 2010
//
// Both count the metropolitan area. The same release's Modelski (2003) 2000
// figures are left out: they count the city proper, so Tokyo would fall from
// 23 million in 1975 to 8 million in 2000 and back up to 36 million.
//
// Between benchmarks populations are interpolated on a log scale (cities grow
// roughly exponentially), and a value implausibly far from both neighbours -
// Chandler has Philadelphia at 17.6 million in 1914 - is dropped.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'public', 'data', 'cities.json');

const YEAR_MIN = 1700;
const YEAR_MAX = 2025;
const STEP = 5;
/** A city is kept if it reaches this size (thousands) at any point. */
const KEEP_THOUSANDS = 250;
/** Longest gap interpolated across; beyond it the city drops out. */
const MAX_GAP = 125;
/** Years a last observation is carried forward. */
const CARRY = 20;

/**
 * Names a city went by, for labels. Chandler uses modern names throughout;
 * Edo was not Tokyo until 1868.
 */
const HISTORICAL_NAMES = {
  Tokyo: [['Edo', YEAR_MIN, 1867]],
  Istanbul: [['Constantinople', YEAR_MIN, 1929]],
  'Saint Petersburg': [['Petrograd', 1914, 1923], ['Leningrad', 1924, 1991]],
  Mumbai: [['Bombay', YEAR_MIN, 1994]],
  Chennai: [['Madras', YEAR_MIN, 1995]],
  Kolkata: [['Calcutta', YEAR_MIN, 2000]],
  Jakarta: [['Batavia', YEAR_MIN, 1941]],
  'Ho Chi Minh': [['Saigon', YEAR_MIN, 1975]],
  'Ho Chi Minh City': [['Saigon', YEAR_MIN, 1975]],
  Kinshasa: [['Léopoldville', 1881, 1965]],
  Oslo: [['Christiania', YEAR_MIN, 1924]],
  Volgograd: [['Tsaritsyn', YEAR_MIN, 1924], ['Stalingrad', 1925, 1960]],
  Yangon: [['Rangoon', YEAR_MIN, 1988]],
  Beijing: [['Peking', YEAR_MIN, 1927], ['Peiping', 1928, 1948]],
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift();
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

const norm = (s) => s.normalize('NFKD').replace(/[^\w ]/g, '').toLowerCase().trim();

async function main() {
  /** @type {Map<string, { name, lat, lon, obs: Map<number, number> }>} */
  const cities = [];
  const findCity = (name, lat, lon) => {
    const n = norm(name);
    return cities.find(
      (c) => (c.key === n || c.alt === n) && Math.abs(c.lat - lat) < 1 && Math.abs(c.lon - lon) < 1
    );
  };
  const add = (name, other, lat, lon, year, pop) => {
    if (!(pop > 0) || !Number.isFinite(lat) || !Number.isFinite(lon)) return;
    let c = findCity(name, lat, lon) ?? (other ? findCity(other, lat, lon) : undefined);
    if (!c) {
      c = { name, key: norm(name), alt: other ? norm(other) : null, lat, lon, obs: new Map() };
      cities.push(c);
    }
    c.obs.set(year, pop);
  };

  // Chandler. Only years from 1650 matter: 1650 gives the 1700 values a left
  // neighbour to interpolate and outlier-check against.
  for (const file of ['chandlerV2.csv']) {
    const rows = parseCsv(await readFile(join(RAW, file), 'latin1'));
    for (const r of rows) {
      for (const [col, v] of Object.entries(r)) {
        const m = col.match(/^AD_(\d+)$/);
        if (!m || +m[1] < 1650 || v === '') continue;
        add(r.City, r.OtherName, +r.Latitude, +r.Longitude, +m[1], +v);
      }
    }
  }

  // Natural Earth, around 2010.
  const ne = JSON.parse(await readFile(join(RAW, 'ne_populated_places.geojson'), 'utf8'));
  for (const f of ne.features) {
    const p = f.properties;
    if (!(p.pop_max >= 300_000)) continue;
    add(p.name, p.nameascii, p.latitude, p.longitude, 2010, p.pop_max);
  }

  const years = [];
  for (let y = YEAR_MIN; y <= YEAR_MAX; y += STEP) years.push(y);

  const out = [];
  let dropped = 0;
  for (const c of cities) {
    let pts = [...c.obs.entries()].sort((a, b) => a[0] - b[0]);
    // Outliers: an interior value more than 4x away from BOTH neighbours, on
    // a log scale. Endpoints are kept - a city quadrupling between 1975 and
    // 2010 (Lagos, Dhaka) is growth, not an error.
    pts = pts.filter(([, v], i) => {
      const prev = pts[i - 1]?.[1];
      const next = pts[i + 1]?.[1];
      if (prev == null || next == null) return true;
      const far = (a) => Math.abs(Math.log(v / a)) > Math.log(4);
      const bad = far(prev) && far(next);
      if (bad) dropped++;
      return !bad;
    });
    if (pts.length === 0) continue;

    const series = years.map((y) => {
      if (y < pts[0][0]) return null;
      const last = pts[pts.length - 1];
      if (y > last[0]) return y - last[0] <= CARRY ? last[1] : null;
      for (let k = 0; k < pts.length - 1; k++) {
        const [y0, v0] = pts[k];
        const [y1, v1] = pts[k + 1];
        if (y === y0) return v0;
        if (y > y0 && y < y1) {
          if (y1 - y0 > MAX_GAP) return null;
          const t = (y - y0) / (y1 - y0);
          return Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * t);
        }
      }
      return last[1];
    });
    const peak = Math.max(...series.map((v) => v ?? 0));
    if (peak < KEEP_THOUSANDS * 1000) continue;

    const first = series.findIndex((v) => v != null);
    let lastIdx = series.length - 1;
    while (series[lastIdx] == null) lastIdx--;
    const entry = {
      n: c.name,
      lat: +c.lat.toFixed(2),
      lon: +c.lon.toFixed(2),
      // Thousands, from step `f` on.
      f: first,
      p: series.slice(first, lastIdx + 1).map((v) => (v == null ? 0 : Math.round(v / 1000))),
    };
    if (HISTORICAL_NAMES[c.name]) entry.h = HISTORICAL_NAMES[c.name];
    out.push(entry);
  }

  await writeFile(
    OUT,
    JSON.stringify({ yearMin: YEAR_MIN, step: STEP, cities: out })
  );
  console.log(`  cities: ${out.length} kept of ${cities.length} (${dropped} outlier values dropped)`);
  for (const y of [1700, 1800, 1900, 1950, 2000, 2025]) {
    const i = (y - YEAR_MIN) / STEP;
    const top = out
      .map((c) => [c.n, c.p[i - c.f] ?? 0])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([n, v]) => `${n} ${(v / 1000).toFixed(1)}m`);
    console.log(`    ${y}: ${top.join(', ')}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

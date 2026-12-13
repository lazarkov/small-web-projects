#!/usr/bin/env node
// Builds the present-day geography of Tokyo for the "History of Tokyo" city stage:
//   public/data/tokyo/land.json   - land polygons (from the coastline), lakes/moats, rivers, parks
//   public/data/tokyo/rail.json   - main railway, subway, monorail and tram lines, with opening years
//   public/data/tokyo/roads.json  - the Shuto expressway network and main arterial roads
//   public/data/tokyo/towers.json - building footprints 40 m+ with heights and years built
//
// Source: OpenStreetMap, via the Overpass API (https://overpass-api.de).
// Data (c) OpenStreetMap contributors, available under the Open Database License (ODbL 1.0),
// https://www.openstreetmap.org/copyright. Opening years of lines/expressways and estimated
// construction years of towers that lack an OSM start_date are added here from general history.
//
// Every Overpass response is cached in data/raw/tokyo/; delete a file there to refetch it.
//   node scripts/build-tokyo-geo.mjs            (fetch what is missing, then build)
//   node scripts/build-tokyo-geo.mjs --no-fetch (build from the cache only)
//   --only=land,rail,roads,towers builds just those outputs (and fetches only queries with those name prefixes)
//
// Extra fields beyond the shared format: rivers[].opened (channels dug after Edo: Arakawa floodway 1930 ...),
// rail/roads tunnel:true (underground), rail key:true (main subway lines), towers landmark:true (modelled by
// the landmark layers - skip), est:1 (height from building:levels), min (part starts at this height, m).

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw', 'tokyo');
const OUT = join(ROOT, 'public', 'data', 'tokyo');
// overpass-api.de first; public mirrors when it is at capacity.
const APIS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const NO_FETCH = process.argv.includes('--no-fetch');
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',');

/** Same as src/tokyo/geo.ts: [west, south, east, north]. */
const BOUNDS = [139.45, 35.45, 140.1, 35.85];
/** The 23 special wards, roughly. */
const WARDS = [139.56, 35.52, 139.92, 35.82];
const ORIGIN = [139.7528, 35.6852];
const M_LAT = 110_950;
const M_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);

const exists = (p) => access(p).then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Overpass bbox: south,west,north,east. */
const bb = ([w, s, e, n]) => `${s},${w},${n},${e}`;

// ---------------------------------------------------------------- fetching

async function overpass(name, query) {
  const file = join(RAW, `${name}.json`);
  if (await exists(file)) return JSON.parse(await readFile(file, 'utf8'));
  if (NO_FETCH) throw new Error(`missing cache ${file} (run without --no-fetch)`);
  for (let attempt = 0; attempt < 40; attempt++) {
    const t0 = Date.now();
    console.log(`fetch ${name} (try ${attempt + 1})`);
    try {
      const API = APIS[attempt % APIS.length];
      console.log(`  ${API}`);
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'User-Agent': 'timelines-build', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      });
      if (res.status === 429 || res.status === 504 || res.status === 503 || res.status === 502) {
        const wait = 10_000 * 2 ** Math.min(Math.floor(attempt / APIS.length), 4);
        console.log(`  ${res.status}, waiting ${wait / 1000}s`);
        await sleep(wait);
        continue;
      }
      const text = await res.text();
      if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`);
      const json = JSON.parse(text);
      if (json.remark && /runtime error|timed out|out of memory/i.test(json.remark)) {
        console.log(`  remark: ${json.remark}`);
        await sleep(30_000);
        continue;
      }
      await writeFile(file, text);
      console.log(`  ok ${(text.length / 1e6).toFixed(1)} MB, ${json.elements.length} elements, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      await sleep(3000);
      return json;
    } catch (err) {
      console.log(`  error ${err.message}`);
      await sleep(15_000 * Math.min(attempt + 1, 6));
    }
  }
  throw new Error(`gave up on ${name}`);
}

const Q = (body, timeout = 120, mb = 128) => `[out:json][timeout:${timeout}][maxsize:${mb * 1048576}];\n${body}`;

const QUERIES = {
  coastline: Q(`way["natural"="coastline"](${bb(BOUNDS)});out geom;`),
  water: Q(`(
    way["natural"="water"](${bb(WARDS)});
    relation["natural"="water"](${bb(WARDS)});
    way["landuse"="reservoir"](${bb(WARDS)});
  );out geom;`),
  waterways: Q(`(
    way["waterway"~"^(river|canal)$"](${bb(BOUNDS)});
  );out tags geom;`),
  parks: Q(`(
    way["leisure"~"^(park|garden)$"](${bb(WARDS)});
    relation["leisure"~"^(park|garden)$"](${bb(WARDS)});
    nwr["name"~"^(皇居|明治神宮|赤坂御用地|皇居外苑|東御苑|皇居東御苑)$"](${bb(WARDS)});
  );out geom;`),
  railways: Q(`way["railway"~"^(rail|subway|light_rail|monorail|tram|narrow_gauge|construction)$"]["service"!~"."](${bb(BOUNDS)});out tags geom;`, 180, 256),
  routes: Q(`relation["route"~"^(train|subway|monorail|light_rail|tram|railway)$"](${bb(BOUNDS)});out body;`),
  motorways: Q(`way["highway"~"^(motorway|motorway_link)$"](${bb(BOUNDS)});out tags geom;`),
  arterials: Q(`way["highway"~"^(trunk|primary)$"](${bb(WARDS)});out tags geom;`),
};
// Tall buildings, tiled: the 23 wards are too heavy for one query.
const TALL_H = '^([4-9][0-9]|[1-9][0-9][0-9])([.][0-9]+)?( ?m)?$';
const TALL_L = '^(1[2-9]|[2-9][0-9]|1[0-9][0-9])$';
const BIG_H = '^([8-9][0-9]|[1-9][0-9][0-9])([.][0-9]+)?( ?m)?$';
const BIG_L = '^(2[2-9]|[3-9][0-9]|1[0-9][0-9])$';
function tallQuery(box, h, l) {
  return Q(`(
    way["building"]["height"~"${h}"](${bb(box)});
    way["building"]["building:levels"~"${l}"](${bb(box)});
    relation["building"]["height"~"${h}"](${bb(box)});
    relation["building"]["building:levels"~"${l}"](${bb(box)});
  );out geom;`, 180, 256);
}
{
  const nx = 4, ny = 3;
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const w = WARDS[0] + ((WARDS[2] - WARDS[0]) * i) / nx, e = WARDS[0] + ((WARDS[2] - WARDS[0]) * (i + 1)) / nx;
      const s = WARDS[1] + ((WARDS[3] - WARDS[1]) * j) / ny, n = WARDS[1] + ((WARDS[3] - WARDS[1]) * (j + 1)) / ny;
      QUERIES[`tall-${i}-${j}`] = tallQuery([w, s, e, n], TALL_H, TALL_L);
    }
  // Tall building:parts (towers mapped as a podium outline plus parts that carry the heights).
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      const w = 139.62 + 0.15 * i, s = 35.57 + 0.12 * j;
      QUERIES[`parts-${i}-${j}`] = Q(`way["building:part"]["height"~"${TALL_H}"](${bb([w, s, w + 0.15, s + 0.12])});out geom;`, 180, 256);
    }
  // Bay front outside the wards: Yokohama/Kawasaki to the south-west, Urayasu/Makuhari to the east.
  QUERIES['tall-yokohama'] = tallQuery([139.6, 35.45, 139.8, 35.52], BIG_H, BIG_L);
  QUERIES['tall-chiba'] = tallQuery([139.92, 35.6, 140.1, 35.7], BIG_H, BIG_L);
}

async function fetchAll() {
  await mkdir(RAW, { recursive: true });
  const out = {};
  for (const [name, q] of Object.entries(QUERIES)) {
    if (ONLY && !ONLY.some((o) => name.startsWith(o))) continue;
    out[name] = await overpass(name, q);
  }
  return out;
}

if (process.argv.includes('--fetch-only')) {
  await fetchAll();
  process.exit(0);
}

// ---------------------------------------------------------------- geometry helpers

const r6 = (v) => Math.round(v * 1e6) / 1e6;
const q6 = (pts) => pts.map(([x, y]) => [r6(x), r6(y)]);
const key = (p) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;
const geomPts = (g) => (g ?? []).map((p) => [p.lon, p.lat]);
const toM = ([lon, lat]) => [(lon - ORIGIN[0]) * M_LON, (lat - ORIGIN[1]) * M_LAT];

/** Douglas-Peucker in metres. */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const m = pts.map(toM);
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = m[a], [bx, by] = m[b];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = m[i];
      let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > best) { best = d; bi = i; }
    }
    if (best > t2) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
/** Simplify a closed ring (first point may or may not repeat). */
function simplifyRing(ring, tol) {
  let r = ring;
  if (r.length > 1 && key(r[0]) === key(r[r.length - 1])) r = r.slice(0, -1);
  if (r.length < 4) return r;
  // split at the point farthest from the first so both halves are real lines
  const m0 = toM(r[0]);
  let far = 1, fd = 0;
  r.forEach((p, i) => { const [x, y] = toM(p); const d = (x - m0[0]) ** 2 + (y - m0[1]) ** 2; if (d > fd) { fd = d; far = i; } });
  const a = simplify(r.slice(0, far + 1), tol), b = simplify([...r.slice(far), r[0]], tol);
  return [...a, ...b.slice(1, -1)];
}
/** Signed area in m² (positive = counter-clockwise, x east y north). */
function area(ring) {
  let s = 0;
  const m = ring.map(toM);
  for (let i = 0, j = m.length - 1; i < m.length; j = i++) s += (m[j][0] - m[i][0]) * (m[j][1] + m[i][1]);
  return s / 2;
}
function length(line) {
  let s = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = toM(line[i - 1]), [bx, by] = toM(line[i]);
    s += Math.hypot(bx - ax, by - ay);
  }
  return s;
}
function centroid(ring) {
  let x = 0, y = 0;
  for (const p of ring) { x += p[0]; y += p[1]; }
  return [x / ring.length, y / ring.length];
}
const inBox = ([x, y], [w, s, e, n]) => x >= w && x <= e && y >= s && y <= n;

/**
 * Join line pieces sharing end points into longer chains. directed: only
 * end->start joins (coastlines); otherwise pieces may be reversed.
 */
function mergeLines(pieces, directed = false) {
  const lines = pieces.filter((p) => p.length >= 2).map((p) => [...p]);
  const byStart = new Map(), byEnd = new Map();
  const add = (m, k, v) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
  const del = (m, k, v) => { m.get(k)?.delete(v); };
  const alive = new Set();
  for (const l of lines) { alive.add(l); add(byStart, key(l[0]), l); add(byEnd, key(l[l.length - 1]), l); }
  const pick = (m, k, not) => { for (const v of m.get(k) ?? []) if (v !== not && alive.has(v)) return v; return null; };
  const out = [];
  for (const l of lines) {
    if (!alive.has(l)) continue;
    alive.delete(l); del(byStart, key(l[0]), l); del(byEnd, key(l[l.length - 1]), l);
    let chain = l;
    // extend at the end
    for (;;) {
      const k = key(chain[chain.length - 1]);
      if (k === key(chain[0])) break;
      let n = pick(byStart, k, null), rev = false;
      if (!n && !directed) { n = pick(byEnd, k, null); rev = true; }
      if (!n) break;
      alive.delete(n); del(byStart, key(n[0]), n); del(byEnd, key(n[n.length - 1]), n);
      chain = chain.concat((rev ? [...n].reverse() : n).slice(1));
    }
    // extend at the start
    for (;;) {
      const k = key(chain[0]);
      if (k === key(chain[chain.length - 1])) break;
      let n = pick(byEnd, k, null), rev = false;
      if (!n && !directed) { n = pick(byStart, k, null); rev = true; }
      if (!n) break;
      alive.delete(n); del(byStart, key(n[0]), n); del(byEnd, key(n[n.length - 1]), n);
      chain = (rev ? [...n].reverse() : n).slice(0, -1).concat(chain);
    }
    out.push(chain);
  }
  return out;
}
const closed = (l) => l.length > 3 && key(l[0]) === key(l[l.length - 1]);

/** Outer rings of an OSM way/relation (out geom). */
function outerRings(el) {
  if (el.type === 'way') { const p = geomPts(el.geometry); return closed(p) ? [p] : []; }
  if (el.type !== 'relation') return [];
  const outers = (el.members ?? []).filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => geomPts(m.geometry));
  return mergeLines(outers).filter(closed);
}

/** Clip a polyline to a box; returns pieces with the box-perimeter positions where each enters/leaves. */
function clipLine(line, box) {
  const [w, s, e, n] = box;
  const pieces = [];
  let cur = null;
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i];
    // Liang-Barsky
    let t0 = 0, t1 = 1;
    const dx = x1 - x0, dy = y1 - y0;
    const p = [-dx, dx, -dy, dy], q = [x0 - w, e - x0, y0 - s, n - y0];
    let ok = true;
    for (let k = 0; k < 4; k++) {
      if (p[k] === 0) { if (q[k] < 0) { ok = false; break; } continue; }
      const t = q[k] / p[k];
      if (p[k] < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { if (cur) { pieces.push(cur); cur = null; } continue; }
    const a = [x0 + t0 * dx, y0 + t0 * dy], b = [x0 + t1 * dx, y0 + t1 * dy];
    if (!cur) cur = [a];
    else if (t0 > 0) { pieces.push(cur); cur = [a]; }
    cur.push(b);
    if (t1 < 1) { pieces.push(cur); cur = null; }
  }
  if (cur) pieces.push(cur);
  return pieces;
}
/** Position of a boundary point along the box perimeter, counter-clockwise from the south-west corner, 0..4. */
function perim([x, y], [w, s, e, n]) {
  const eps = 1e-9;
  if (Math.abs(y - s) < eps) return (x - w) / (e - w);
  if (Math.abs(x - e) < eps) return 1 + (y - s) / (n - s);
  if (Math.abs(y - n) < eps) return 2 + (e - x) / (e - w);
  if (Math.abs(x - w) < eps) return 3 + (n - y) / (n - s);
  return NaN;
}
const CORNERS = (b) => [[b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]; // at t = 1, 2, 3, 4(0)

/** Polygon clipped to a box (Sutherland-Hodgman; fine for islands crossing the edge). */
function clipRing(ring, [w, s, e, n]) {
  const edges = [
    (p) => p[0] >= w, (p) => p[0] <= e, (p) => p[1] >= s, (p) => p[1] <= n,
  ];
  const cut = [
    (a, b) => [w, a[1] + ((b[1] - a[1]) * (w - a[0])) / (b[0] - a[0])],
    (a, b) => [e, a[1] + ((b[1] - a[1]) * (e - a[0])) / (b[0] - a[0])],
    (a, b) => [a[0] + ((b[0] - a[0]) * (s - a[1])) / (b[1] - a[1]), s],
    (a, b) => [a[0] + ((b[0] - a[0]) * (n - a[1])) / (b[1] - a[1]), n],
  ];
  let out = ring;
  for (let k = 0; k < 4; k++) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const a = inp[(i + inp.length - 1) % inp.length], b = inp[i];
      const ia = edges[k](a), ib = edges[k](b);
      if (ib) { if (!ia) out.push(cut[k](a, b)); out.push(b); }
      else if (ia) out.push(cut[k](a, b));
    }
    if (!out.length) break;
  }
  return out;
}

/** Land rings from coastline ways (land on the left), clipped to box. */
function coastToLand(ways, box) {
  const chains = mergeLines(ways.map((w) => geomPts(w.geometry)), true);
  const islands = [], lakes = [], pieces = [];
  for (const c of chains) {
    if (closed(c)) {
      const r = c.slice(0, -1);
      const a = area(r);
      if (r.every((p) => inBox(p, box))) (a > 0 ? islands : lakes).push(r);
      else if (a > 0) { const cr = clipRing(r, box); if (cr.length > 2) islands.push(cr); }
      continue;
    }
    for (const p of clipLine(c, box)) {
      const tin = perim(p[0], box), tout = perim(p[p.length - 1], box);
      if (Number.isNaN(tin) || Number.isNaN(tout)) { console.warn(`  coast piece not on the box edge (${p.length} pts) - dropped`); continue; }
      pieces.push({ pts: p, tin, tout });
    }
  }
  const used = new Set();
  const rings = [];
  for (const start of pieces) {
    if (used.has(start)) continue;
    let ring = [], cur = start;
    for (let guard = 0; guard < 10000; guard++) {
      used.add(cur);
      ring.push(...cur.pts);
      // next entry counter-clockwise from cur.tout
      let best = null, bd = Infinity;
      for (const p of pieces) {
        if (used.has(p) && p !== start) continue;
        let d = (p.tin - cur.tout + 4) % 4;
        if (d < 1e-12 && p !== start) d = 1e-12;
        if (d < bd) { bd = d; best = p; }
      }
      // corners between cur.tout and best.tin
      const corners = CORNERS(box);
      for (let c = 1; c <= 4; c++) {
        const tc = c % 4 === 0 ? 4 : c;
        let d = (tc - cur.tout + 4) % 4;
        if (d === 0) d = 4;
        if (d < bd) ring.push({ d, p: corners[c - 1] });
      }
      // sort the corner markers we just pushed by distance
      const tail = [];
      while (ring.length && !Array.isArray(ring[ring.length - 1])) tail.push(ring.pop());
      tail.sort((a, b) => a.d - b.d).forEach((t) => ring.push(t.p));
      if (!best || best === start) break;
      cur = best;
    }
    rings.push(ring);
  }
  return { land: [...rings, ...islands], lakes };
}

// ---------------------------------------------------------------- land.json

/**
 * Rivers drawn as lines: OSM name -> English name, width in metres, and the
 * year a man-made channel was dug (floodways, canals) where it is younger than Edo.
 */
const RIVERS = {
  隅田川: ['Sumida River', 180],
  荒川: ['Arakawa River', 450, null],
  江戸川: ['Edo River', 300],
  旧江戸川: ['Old Edo River', 200],
  多摩川: ['Tama River', 300],
  中川: ['Naka River', 130],
  新中川: ['Shin-Naka River', 90, 1963],
  旧中川: ['Old Naka River', 50],
  綾瀬川: ['Ayase River', 60],
  新河岸川: ['Shingashi River', 60],
  神田川: ['Kanda River', 20],
  日本橋川: ['Nihonbashi River', 35],
  目黒川: ['Meguro River', 20],
  渋谷川: ['Shibuya River', 12],
  古川: ['Furu River', 20],
  石神井川: ['Shakujii River', 15],
  呑川: ['Nomi River', 15],
  善福寺川: ['Zenpukuji River', 10],
  妙正寺川: ['Myoshoji River', 10],
  小名木川: ['Onagi Canal', 40],
  竪川: ['Tate River', 30],
  横十間川: ['Yokojukken River', 30],
  亀島川: ['Kameshima River', 25],
  朝潮運河: ['Asashio Canal', 60, 1930],
  京浜運河: ['Keihin Canal', 150, 1930],
  鶴見川: ['Tsurumi River', 120],
  大横川: ['Oyoko River', 30],
  北十間川: ['Kitajukken River', 25],
  仙台堀川: ['Sendaibori River', 30],
  汐留川: ['Shiodome River', 20],
  外濠: ['Outer Moat', 40],
};
/** The Arakawa below Iwabuchi is the floodway dug 1913-1930; above it the river is old. */
const ARAKAWA_FLOODWAY = 1930;

/** Parks to keep regardless of size: OSM name -> English name. */
const PARKS = {
  皇居: 'Imperial Palace',
  皇居東御苑: 'Imperial Palace East Gardens',
  東御苑: 'Imperial Palace East Gardens',
  皇居外苑: 'Kokyo Gaien National Garden',
  北の丸公園: 'Kitanomaru Park',
  上野恩賜公園: 'Ueno Park',
  代々木公園: 'Yoyogi Park',
  明治神宮: 'Meiji Jingu',
  新宿御苑: 'Shinjuku Gyoen',
  日比谷公園: 'Hibiya Park',
  浜離宮恩賜庭園: 'Hama-rikyu Gardens',
  旧芝離宮恩賜庭園: 'Kyu-Shiba-rikyu Gardens',
  小石川後楽園: 'Koishikawa Korakuen',
  小石川植物園: 'Koishikawa Botanical Garden',
  六義園: 'Rikugien',
  芝公園: 'Shiba Park',
  隅田公園: 'Sumida Park',
  清澄庭園: 'Kiyosumi Gardens',
  赤坂御用地: 'Akasaka Estate',
  明治神宮外苑: 'Meiji Jingu Gaien',
  新宿中央公園: 'Shinjuku Central Park',
  有栖川宮記念公園: 'Arisugawa Park',
  戸山公園: 'Toyama Park',
  駒沢オリンピック公園: 'Komazawa Olympic Park',
  砧公園: 'Kinuta Park',
  葛西臨海公園: 'Kasai Rinkai Park',
  夢の島公園: 'Yumenoshima Park',
  水元公園: 'Mizumoto Park',
  舎人公園: 'Toneri Park',
  光が丘公園: 'Hikarigaoka Park',
  お台場海浜公園: 'Odaiba Seaside Park',
  猿江恩賜公園: 'Sarue Park',
  林試の森公園: 'Rinshi-no-mori Park',
  井の頭恩賜公園: 'Inokashira Park',
  東京都立木場公園: 'Kiba Park',
  木場公園: 'Kiba Park',
  旧古河庭園: 'Kyu-Furukawa Gardens',
  飛鳥山公園: 'Asukayama Park',
  洗足池公園: 'Senzokuike Park',
  東京港野鳥公園: 'Tokyo Port Wild Bird Park',
  シンボルプロムナード公園: 'Symbol Promenade Park',
  潮風公園: 'Shiokaze Park',
  豊洲ぐるり公園: 'Toyosu Gururi Park',
  若洲海浜公園: 'Wakasu Seaside Park',
  城南島海浜公園: 'Jonanjima Seaside Park',
  東京臨海広域防災公園: 'Tokyo Rinkai Disaster Prevention Park',
  海の森公園: 'Umi-no-Mori Park',
};

const enName = (t) => t?.['name:en'] ?? t?.name ?? null;

/** 20th-century channels: their water areas are left out of holes (the river lines carry an `opened` year). */
const YOUNG = /^(荒川|中川|新中川|江戸川放水路)$/;
let youngLines = [];
function nearYoung(p) {
  const [px, py] = toM(p);
  for (const l of youngLines)
    for (let i = 1; i < l.length; i++) {
      const [ax, ay] = l[i - 1], [bx, by] = l[i];
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      if (Math.hypot(ax + t * dx - px, ay + t * dy - py) < 450) return true;
    }
  return false;
}

function buildLand(raw) {
  console.log('land');
  youngLines = raw.waterways.elements
    .filter((e) => YOUNG.test(e.tags?.name ?? ''))
    .map((e) => geomPts(e.geometry).map(toM));
  const { land, lakes } = coastToLand(raw.coastline.elements.filter((e) => e.type === 'way'), BOUNDS);
  const landOut = land.map((r) => simplifyRing(r, 12)).filter((r) => r.length > 2 && Math.abs(area(r)) > 2000);
  console.log(`  ${landOut.length} land rings (${land.length} raw), ${lakes.length} coastline lakes`);

  // Holes: lakes, ponds, moats, reservoirs (not river areas - rivers are lines).
  const holes = [];
  const seen = new Set();
  for (const el of raw.water.elements) {
    const t = el.tags ?? {};
    const moat = t.water === 'moat' || /濠|堀|壕|淵$/.test(t.name ?? '');
    const channel = /^(river|canal|riverbank)$/.test(t.water ?? '') || t.waterway === 'riverbank';
    if (!moat && /^(stream|ditch|drain|wastewater|fishpond|basin|lock|harbour|bay|reflecting_pool|pool)$/.test(t.water ?? '')) continue;
    for (const r0 of outerRings(el)) {
      const r = r0.slice(0, -1);
      const a = Math.abs(area(r));
      // River and canal areas (the Sumida, the canals between the reclaimed islands) are kept as
      // holes too, except the channels dug in the 20th century, which the river lines date instead.
      if (channel && (YOUNG.test(t.name ?? '') || nearYoung(centroid(r)))) continue;
      if (a < (moat ? 1500 : 8000)) continue;
      const k = key(r[0]) + r.length;
      if (seen.has(k)) continue;
      seen.add(k);
      holes.push({ ring: simplifyRing(r, moat ? 3 : 6), name: enName(t), moat, a });
    }
  }
  for (const r of lakes) holes.push({ ring: simplifyRing(r, 6), name: null, moat: false, a: Math.abs(area(r)) });
  console.log(`  ${holes.length} holes (${holes.filter((h) => h.moat).length} moats)`);

  // Rivers: named lines merged per name.
  const byName = new Map();
  for (const el of raw.waterways.elements) {
    const t = el.tags ?? {};
    const nm = t.name?.replace(/\s*[（(].*$/, '');
    if (!nm || !(nm in RIVERS)) continue;
    if (!byName.has(nm)) byName.set(nm, []);
    byName.get(nm).push(geomPts(el.geometry));
  }
  const rivers = [];
  for (const [nm, pieces] of byName) {
    const [en, width, dug] = RIVERS[nm];
    for (const line of mergeLines(pieces)) {
      for (const p of clipLine(line, BOUNDS)) {
        const s = simplify(p, Math.min(15, Math.max(4, width / 8)));
        if (length(s) < 300) continue;
        // The Arakawa below Iwabuchi (~35.783 N) is the floodway; split it off from the old river upstream.
        const runs = [];
        if (nm === '荒川') {
          for (const pt of s) {
            const fw = pt[1] < 35.783 && pt[0] > 139.71;
            const last = runs[runs.length - 1];
            if (last && last.fw === fw) last.pts.push(pt);
            else runs.push({ fw, pts: last ? [last.pts[last.pts.length - 1], pt] : [pt] });
          }
        } else runs.push({ fw: false, pts: s });
        for (const run of runs) {
          if (run.pts.length < 2) continue;
          const r = { name: run.fw ? 'Arakawa River (floodway)' : en, ja: nm, width, line: q6(run.pts) };
          if (dug) r.opened = dug;
          if (run.fw) r.opened = ARAKAWA_FLOODWAY;
          rivers.push(r);
        }
      }
    }
  }
  console.log(`  ${rivers.length} river lines: ${[...byName.keys()].join(' ')}`);

  // Parks: named list plus any big park in the wards.
  const parks = [];
  const pseen = new Set();
  for (const el of raw.parks.elements) {
    const t = el.tags ?? {};
    const listed = PARKS[t.name];
    for (const r0 of outerRings(el)) {
      const r = r0.slice(0, -1);
      const a = Math.abs(area(r));
      if (!listed && (a < 60_000 || t.leisure !== 'park')) continue;
      if (!listed && t.access === 'private') continue;
      if (!listed && nearYoung(centroid(r))) continue; // riverside grounds on the 1930 floodway banks
      const k = key(r[0]) + r.length;
      if (pseen.has(k)) continue;
      pseen.add(k);
      parks.push({ name: listed ?? enName(t) ?? null, ja: t.name ?? null, ring: q6(simplifyRing(r, 6)), a });
    }
  }
  parks.sort((a, b) => b.a - a.a);
  parks.forEach((p) => delete p.a);
  console.log(`  ${parks.length} parks`);

  return {
    land: landOut.map(q6),
    holes: holes.sort((a, b) => b.a - a.a).map((h) => q6(h.ring)),
    rivers,
    parks,
  };
}

// ---------------------------------------------------------------- rail.json

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not
 * drawn again). match: regexp on the route relation's name. opened: a year, or
 * a function of a track's midpoint [lon, lat] for lines built in stages.
 */
const LINES = [
  { name: 'Tōkaidō Shinkansen', match: /東海道新幹線/, kind: 'shinkansen', color: '#1e50a2', opened: 1964 },
  { name: 'Tōhoku Shinkansen', match: /東北新幹線/, kind: 'shinkansen', color: '#00a960', opened: ([, y]) => (y < 35.712 ? 1991 : 1985) },
  {
    name: 'Yamanote Line', match: /山手線/, kind: 'jr', color: '#9acd32',
    // Shinagawa-Shinjuku-Akabane 1885, Ikebukuro-Tabata 1903, Ueno-Tabata (Tōhoku line) 1883,
    // Shinbashi-Shinagawa (the 1872 railway), Yūrakuchō viaduct 1910, Tokyo-Kanda 1919, loop closed Kanda-Ueno 1925.
    opened: ([x, y]) =>
      x < 139.716 ? 1885 : y > 35.72 && x < 139.759 ? 1903 : y > 35.713 ? 1883 : y > 35.692 ? 1925 : y > 35.681 ? 1919
        : y > 35.665 ? 1910 : x < 139.735 ? 1885 : 1872,
  },
  { name: 'Keihin-Tōhoku Line', match: /京浜東北/, kind: 'jr', color: '#00b2e5', opened: ([, y]) => (y > 35.713 ? 1883 : 1914) },
  {
    name: 'Chūō Line (Rapid)', match: /中央線快速|中央本線|中央線\(快速\)|中央快速/, kind: 'jr', color: '#f15a22',
    // Shinjuku-Tachikawa 1889, Iidamachi 1895, Ochanomizu 1904, Manseibashi 1912, Tokyo 1919.
    opened: ([x, y]) => (x < 139.7 ? 1889 : x < 139.745 ? 1895 : x < 139.765 ? 1904 : y > 35.693 ? 1912 : 1919),
  },
  {
    name: 'Chūō-Sōbu Line', match: /中央・総武|中央総武|総武線各駅|中央・総武緩行/, kind: 'jr', color: '#ffd400',
    // Sōbu railway reached Honjo (Kinshichō) 1894 and Ryōgoku 1904; Ryōgoku-Ochanomizu viaduct 1932.
    opened: ([x]) => (x > 139.81 ? 1894 : x > 139.79 ? 1904 : x > 139.765 ? 1932 : x < 139.7 ? 1889 : x < 139.745 ? 1895 : 1904),
  },
  { name: 'Sōbu Line (Rapid)', match: /総武快速|総武本線|横須賀・総武/, kind: 'jr', color: '#0067c0', opened: ([x]) => (x < 139.815 ? 1972 : 1894) },
  { name: 'Tōkaidō Line', match: /東海道線|東海道本線|上野東京ライン/, kind: 'jr', color: '#f68b1e', opened: ([, y]) => (y > 35.666 ? 1914 : 1872) },
  { name: 'Yokosuka Line', match: /横須賀線/, kind: 'jr', color: '#0067c0', opened: ([, y]) => (y > 35.62 ? 1976 : 1889) },
  { name: 'Utsunomiya / Takasaki Line', match: /宇都宮線|高崎線|東北本線/, kind: 'jr', color: '#f68b1e', opened: 1883 },
  { name: 'Jōban Line', match: /常磐線/, kind: 'jr', color: '#00b261', opened: ([x]) => (x < 139.775 ? 1905 : 1896) },
  { name: 'Saikyō Line', match: /埼京線|りんかい線直通/, kind: 'jr', color: '#00ac9a', opened: ([, y]) => (y < 35.73 ? 1885 : 1985) },
  { name: 'Keiyō Line', match: /京葉線/, kind: 'jr', color: '#c9242f', opened: ([x]) => (x < 139.83 ? 1990 : 1988) },
  { name: 'Musashino Line', match: /武蔵野線/, kind: 'jr', color: '#eb5a28', opened: 1973 },
  { name: 'Nambu Line', match: /南武線/, kind: 'jr', color: '#ffd400', opened: 1927 },
  { name: 'Tokyo Monorail', match: /東京モノレール/, kind: 'monorail', color: '#005bac', opened: ([, y]) => (y < 35.555 ? 1993 : 1964) },
  { name: 'Yurikamome', match: /ゆりかもめ/, kind: 'monorail', color: '#1a5aa9', opened: ([x, y]) => (x > 139.786 && y > 35.642 ? 2006 : 1995) },
  { name: 'Rinkai Line', match: /りんかい線/, kind: 'private', color: '#00418e', opened: ([x]) => (x < 139.775 ? 2002 : 1996) },
  { name: 'Tsukuba Express', match: /つくばエクスプレス|首都圏新都市鉄道/, kind: 'private', color: '#c1272d', opened: 2005 },
  { name: 'Nippori-Toneri Liner', match: /日暮里・舎人/, kind: 'monorail', color: '#e85298', opened: 2008 },
  { name: 'Toden Arakawa Line', match: /都電荒川線|東京さくらトラム/, kind: 'tram', color: '#e85298', opened: ([x]) => (x < 139.72 ? 1930 : 1913) },
  { name: 'Tōkyū Setagaya Line', match: /世田谷線/, kind: 'tram', color: '#fcc800', opened: 1925 },
  { name: 'Tōkyū Tōyoko Line', match: /東横線/, kind: 'private', color: '#da0442', opened: 1927 },
  { name: 'Tōkyū Den-en-toshi Line', match: /田園都市線/, kind: 'private', color: '#20a288', opened: 1977 },
  { name: 'Tōkyū Meguro Line', match: /目黒線/, kind: 'private', color: '#009cd2', opened: 1923 },
  { name: 'Tōkyū Ikegami Line', match: /池上線/, kind: 'private', color: '#ee86a7', opened: 1927 },
  { name: 'Tōkyū Ōimachi Line', match: /大井町線/, kind: 'private', color: '#f18c43', opened: 1929 },
  { name: 'Tōkyū Tamagawa Line', match: /東急多摩川線/, kind: 'private', color: '#ae0378', opened: 1923 },
  { name: 'Keiō Line', match: /^京王線|京王電鉄京王線|京王京王線|京王線[（(]/, kind: 'private', color: '#dd0077', opened: 1915 },
  { name: 'Keiō Inokashira Line', match: /井の頭線/, kind: 'private', color: '#000088', opened: 1933 },
  { name: 'Odakyū Odawara Line', match: /小田原線/, kind: 'private', color: '#2288cc', opened: 1927 },
  { name: 'Seibu Ikebukuro Line', match: /西武池袋線/, kind: 'private', color: '#f39700', opened: 1915 },
  { name: 'Seibu Shinjuku Line', match: /西武新宿線/, kind: 'private', color: '#00a0de', opened: ([x]) => (x < 139.70 ? 1927 : 1952) },
  { name: 'Tōbu Tōjō Line', match: /東上線/, kind: 'private', color: '#004098', opened: 1914 },
  { name: 'Tōbu Skytree Line', match: /スカイツリーライン|伊勢崎線/, kind: 'private', color: '#0f6cc3', opened: ([, y]) => (y < 35.715 ? 1931 : 1902) },
  { name: 'Tōbu Kameido Line', match: /亀戸線/, kind: 'private', color: '#0f6cc3', opened: 1904 },
  { name: 'Keisei Main Line', match: /京成本線/, kind: 'private', color: '#005aaa', opened: ([x]) => (x < 139.79 ? 1933 : x < 139.85 ? 1931 : 1916) },
  { name: 'Keisei Oshiage Line', match: /押上線/, kind: 'private', color: '#005aaa', opened: 1912 },
  { name: 'Keikyū Main Line', match: /京急本線|京浜急行本線/, kind: 'private', color: '#e5171f', opened: ([, y]) => (y > 35.61 ? 1924 : 1905) },
  { name: 'Keikyū Airport Line', match: /空港線/, kind: 'private', color: '#e5171f', opened: ([x]) => (x > 139.75 ? 1998 : 1902) },
  // Subways - all underground; `key` marks the ones worth showing first.
  { name: 'Ginza Line', match: /銀座線/, kind: 'subway', color: '#ff9500', key: true, opened: ([x, y]) => (y > 35.70 ? 1927 : x > 139.756 ? 1934 : 1939) },
  { name: 'Marunouchi Line', match: /丸ノ内線/, kind: 'subway', color: '#f62e36', key: true, opened: ([x, y]) => (x > 139.72 && y > 35.70 ? 1954 : x > 139.74 ? 1957 : x > 139.695 ? 1959 : 1962) },
  { name: 'Hibiya Line', match: /日比谷線/, kind: 'subway', color: '#b5b5ac', key: true, opened: ([, y]) => (y > 35.70 ? 1962 : 1964) },
  { name: 'Tōzai Line', match: /東西線/, kind: 'subway', color: '#009bbf', key: true, opened: ([x]) => (x < 139.745 ? 1964 : x < 139.77 ? 1966 : x < 139.82 ? 1967 : 1969) },
  { name: 'Chiyoda Line', match: /千代田線/, kind: 'subway', color: '#00bb85', opened: 1971 },
  { name: 'Yūrakuchō Line', match: /有楽町線/, kind: 'subway', color: '#c1a470', opened: ([, y]) => (y > 35.70 ? 1974 : 1988) },
  { name: 'Hanzōmon Line', match: /半蔵門線/, kind: 'subway', color: '#8f76d6', opened: ([x]) => (x > 139.79 ? 2003 : x > 139.74 ? 1989 : 1978) },
  { name: 'Namboku Line', match: /南北線/, kind: 'subway', color: '#00ac9b', opened: ([, y]) => (y > 35.72 ? 1991 : 2000) },
  { name: 'Fukutoshin Line', match: /副都心線/, kind: 'subway', color: '#9c5e31', opened: 2008 },
  { name: 'Toei Asakusa Line', match: /浅草線/, kind: 'subway', color: '#e85298', key: true, opened: ([, y]) => (y > 35.69 ? 1960 : 1968) },
  { name: 'Toei Mita Line', match: /三田線/, kind: 'subway', color: '#0079c2', opened: ([, y]) => (y > 35.69 ? 1968 : 1973) },
  { name: 'Toei Shinjuku Line', match: /都営新宿線/, kind: 'subway', color: '#6cbb5a', opened: ([x]) => (x < 139.76 ? 1980 : 1978) },
  { name: 'Toei Ōedo Line', match: /大江戸線/, kind: 'subway', color: '#b6007a', key: true, opened: ([x, y]) => (x < 139.70 && y > 35.69 ? 1991 : 2000) },
];

const isElevated = (t, len) =>
  (t.bridge && t.bridge !== 'no' && (len > 120 || t.bridge === 'viaduct')) || (+t.layer >= 1 && t.tunnel !== 'yes' && len > 120);
const isTunnel = (t) => t.tunnel && t.tunnel !== 'no';

function buildRail(raw) {
  console.log('rail');
  const ways = new Map();
  for (const el of raw.railways.elements) if (el.type === 'way') ways.set(el.id, el);
  const rels = raw.routes.elements.filter((e) => e.type === 'relation');
  const claimed = new Set();
  const out = [];
  const unmatched = new Map();
  for (const r of rels) {
    const nm = r.tags?.name ?? '';
    if (!LINES.some((L) => L.match.test(nm))) unmatched.set(nm, (unmatched.get(nm) ?? 0) + 1);
  }
  for (const L of LINES) {
    const mine = rels.filter((r) => L.match.test(r.tags?.name ?? ''));
    const ids = new Set();
    // Through-running services list each other's tracks: subways claim only subway tracks, other lines only the rest.
    const fits = (w) => (w.tags?.railway === 'subway') === (L.kind === 'subway');
    for (const r of mine)
      for (const m of r.members)
        if (m.type === 'way' && !/stop|platform/.test(m.role) && ways.has(m.ref) && !claimed.has(m.ref) && fits(ways.get(m.ref))) ids.add(m.ref);
    if (!ids.size) { console.warn(`  ${L.name}: no tracks (${mine.length} relations)`); continue; }
    // Group ways by (opened, elevated, tunnel), merge each group into chains.
    const groups = new Map();
    for (const id of ids) {
      claimed.add(id);
      const w = ways.get(id), t = w.tags ?? {};
      const pts = geomPts(w.geometry);
      const len = length(pts);
      const mid = pts[Math.floor(pts.length / 2)];
      const opened = typeof L.opened === 'function' ? L.opened(mid) : L.opened;
      const elevated = !isTunnel(t) && (isElevated(t, len) || L.kind === 'monorail');
      const tunnel = isTunnel(t) || (L.kind === 'subway' && !t.bridge);
      const k = `${opened}|${elevated}|${tunnel}`;
      if (!groups.has(k)) groups.set(k, { opened, elevated, tunnel, pieces: [] });
      groups.get(k).pieces.push(pts);
    }
    let n = 0;
    for (const g of groups.values()) {
      for (const chain of mergeLines(g.pieces)) {
        for (const p of clipLine(chain, BOUNDS)) {
          const s = simplify(p, 6);
          if (length(s) < 60) continue;
          const e = { name: L.name, kind: L.kind, opened: g.opened, closed: null, line: q6(s), color: L.color, elevated: g.elevated };
          if (g.tunnel) e.tunnel = true;
          if (L.key) e.key = true;
          out.push(e);
          n++;
        }
      }
    }
    console.log(`  ${L.name}: ${mine.length} rel, ${ids.size} ways -> ${n} lines`);
  }
  const top = [...unmatched].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => `${k}(${v})`);
  console.log(`  unmatched relations: ${top.join(', ')}`);
  return out;
}

// ---------------------------------------------------------------- roads.json

/** Expressways by OSM way name: English name and opening year (or a function of a segment's midpoint). */
const EXPRESSWAYS = [
  { match: /東京高速道路|KK線/, name: 'Tokyo Expressway (KK Line)', opened: 1959 },
  { match: /都心環状/, name: 'Shuto C1 Inner Circular', opened: ([x, y]) => (x > 139.755 && y < 35.676 ? 1962 : 1964) },
  { match: /羽田線/, name: 'Shuto Route 1 Haneda', opened: 1964 },
  { match: /上野線/, name: 'Shuto Route 1 Ueno', opened: 1969 },
  { match: /目黒線/, name: 'Shuto Route 2 Meguro', opened: 1967 },
  { match: /渋谷線/, name: 'Shuto Route 3 Shibuya', opened: ([x]) => (x > 139.69 ? 1964 : 1971) },
  { match: /新宿線/, name: 'Shuto Route 4 Shinjuku', opened: ([x]) => (x > 139.68 ? 1964 : 1976) },
  { match: /池袋線/, name: 'Shuto Route 5 Ikebukuro', opened: ([, y]) => (y < 35.74 ? 1969 : y < 35.78 ? 1977 : 1994) },
  { match: /向島線/, name: 'Shuto Route 6 Mukōjima', opened: 1971 },
  { match: /三郷線/, name: 'Shuto Route 6 Misato', opened: 1985 },
  { match: /小松川線/, name: 'Shuto Route 7 Komatsugawa', opened: 1971 },
  { match: /深川線/, name: 'Shuto Route 9 Fukagawa', opened: 1980 },
  { match: /晴海線/, name: 'Shuto Route 10 Harumi', opened: 2009 },
  { match: /台場線/, name: 'Shuto Route 11 Daiba', opened: 1993 },
  { match: /湾岸線/, name: 'Shuto Bayshore Route', opened: ([x]) => (x < 139.70 ? 2001 : x < 139.75 ? 1994 : 1978) },
  { match: /中央環状/, name: 'Shuto C2 Central Circular', opened: ([x, y]) => (x > 139.79 ? 1982 : y > 35.73 ? 1990 : y > 35.66 ? 2010 : 2015) },
  { match: /川口線/, name: 'Shuto S1 Kawaguchi', opened: 1987 },
  { match: /横羽線/, name: 'Shuto K1 Yokohane', opened: 1968 },
  { match: /三ツ沢線/, name: 'Shuto K2 Mitsuzawa', opened: 1978 },
  { match: /大黒線/, name: 'Shuto K5 Daikoku', opened: 1994 },
  { match: /川崎線/, name: 'Shuto K6 Kawasaki', opened: 2002 },
  { match: /横浜北西線/, name: 'Shuto K7 Yokohama-Hokusei', opened: 2020 },
  { match: /横浜北線/, name: 'Shuto K7 Yokohama-Hokusen', opened: 2017 },
  { match: /埼玉大宮線/, name: 'Shuto S2 Saitama-Ōmiya', opened: 1998 },
  { match: /首都高速|首都高/, name: 'Shuto Expressway', opened: 1990 },
  { match: /東名/, name: 'Tōmei Expressway', opened: 1968 },
  { match: /中央自動車道|中央道/, name: 'Chūō Expressway', opened: ([x]) => (x > 139.6 ? 1976 : 1967) },
  { match: /関越/, name: 'Kan-Etsu Expressway', opened: 1971 },
  { match: /東関東/, name: 'Higashi-Kantō Expressway', opened: 1971 },
  { match: /京葉道路/, name: 'Keiyō Road', opened: 1960 },
  { match: /第三京浜/, name: 'Daisan-Keihin Road', opened: 1965 },
  { match: /外環|外かく環状/, name: 'Tokyo Gaikan Expressway', opened: ([x]) => (x > 139.84 ? 2018 : 1992) },
  { match: /東京湾アクアライン|アクア/, name: 'Tokyo Bay Aqua-Line', opened: 1997 },
  { match: /常磐自動車道/, name: 'Jōban Expressway', opened: 1985 },
  { match: /保土ヶ谷バイパス/, name: 'Hodogaya Bypass', opened: 1973 },
  { match: /館山自動車道/, name: 'Tateyama Expressway', opened: 1985 },
  { match: /横浜横須賀道路/, name: 'Yokohama-Yokosuka Road', opened: 1985 },
];

/** Arterials by OSM name (or ref): English name and the year the modern road was cut (null = an old Edo-era route). */
const ARTERIALS = [
  { match: /^中央通り$/, name: 'Chūō-dōri', opened: null },
  { match: /^靖国通り$/, name: 'Yasukuni-dōri', opened: 1930 },
  { match: /^外堀通り$/, name: 'Sotobori-dōri', opened: 1910 },
  { match: /^内堀通り$/, name: 'Uchibori-dōri', opened: null },
  { match: /^日比谷通り$/, name: 'Hibiya-dōri', opened: null },
  { match: /^晴海通り$/, name: 'Harumi-dōri', opened: 1930 },
  { match: /^昭和通り$/, name: 'Shōwa-dōri', opened: 1930 },
  { match: /^明治通り$/, name: 'Meiji-dōri', opened: 1935 },
  { match: /^山手通り$/, name: 'Yamate-dōri', opened: 1950 },
  { match: /^環状七号線$|^環七/, name: 'Kan-nana-dōri', opened: 1970 },
  { match: /^環状八号線$|^環八/, name: 'Kanpachi-dōri', opened: 1975 },
  { match: /^青山通り$/, name: 'Aoyama-dōri', opened: 1964 },
  { match: /^新宿通り$/, name: 'Shinjuku-dōri', opened: null },
  { match: /^甲州街道$/, name: 'Kōshū Kaidō', opened: null },
  { match: /^第一京浜$/, name: 'Daiichi Keihin', opened: null },
  { match: /^第二京浜$/, name: 'Daini Keihin', opened: 1940 },
  { match: /^中山道$/, name: 'Nakasendō', opened: null },
  { match: /^日光街道$/, name: 'Nikkō Kaidō', opened: null },
  { match: /^水戸街道$/, name: 'Mito Kaidō', opened: null },
  { match: /^白山通り$/, name: 'Hakusan-dōri', opened: 1920 },
  { match: /^春日通り$/, name: 'Kasuga-dōri', opened: 1920 },
  { match: /^言問通り$/, name: 'Kototoi-dōri', opened: 1930 },
  { match: /^蔵前橋通り$/, name: 'Kuramaebashi-dōri', opened: 1930 },
  { match: /^清澄通り$/, name: 'Kiyosumi-dōri', opened: 1930 },
  { match: /^永代通り$/, name: 'Eitai-dōri', opened: 1926 },
  { match: /^京葉道路$/, name: 'Keiyō-dōri', opened: null },
  { match: /^目白通り$/, name: 'Mejiro-dōri', opened: null },
  { match: /^六本木通り$/, name: 'Roppongi-dōri', opened: 1960 },
  { match: /^桜田通り$/, name: 'Sakurada-dōri', opened: null },
  { match: /^外苑東通り$/, name: 'Gaien-higashi-dōri', opened: 1930 },
  { match: /^外苑西通り$/, name: 'Gaien-nishi-dōri', opened: 1960 },
  { match: /^玉川通り$/, name: 'Tamagawa-dōri', opened: 1964 },
  { match: /^駒沢通り$/, name: 'Komazawa-dōri', opened: 1930 },
  { match: /^目黒通り$/, name: 'Meguro-dōri', opened: 1930 },
  { match: /^新目白通り$/, name: 'Shin-Mejiro-dōri', opened: 1970 },
  { match: /^不忍通り$/, name: 'Shinobazu-dōri', opened: null },
  { match: /^浅草通り$/, name: 'Asakusa-dōri', opened: 1930 },
  { match: /^新大橋通り$/, name: 'Shin-Ōhashi-dōri', opened: 1930 },
  { match: /^海岸通り$/, name: 'Kaigan-dōri', opened: 1960 },
  { match: /^湾岸道路$/, name: 'Wangan-dōri', opened: 1976 },
  { match: /^環状二号線$/, name: 'Kanjō 2-gō (Loop 2)', opened: 2014 },
  { match: /^環状三号線$/, name: 'Gaien-higashi-dōri', opened: 1930 },
  { match: /^環状四号線$/, name: 'Gaien-nishi-dōri', opened: 1960 },
  { match: /^環状五/, name: 'Meiji-dōri', opened: 1935 },
  { match: /^環状六号線$/, name: 'Yamate-dōri', opened: 1950 },
];

function roadGroups(ways, classify, tol, minLen) {
  const groups = new Map();
  for (const w of ways) {
    const t = w.tags ?? {};
    const c = classify(t);
    if (!c) continue;
    const pts = geomPts(w.geometry);
    const len = length(pts);
    const mid = pts[Math.floor(pts.length / 2)];
    const opened = typeof c.opened === 'function' ? c.opened(mid) : c.opened;
    const elevated = isElevated(t, len);
    const tunnel = isTunnel(t);
    const k = `${c.name}|${opened}|${elevated}|${tunnel}`;
    if (!groups.has(k)) groups.set(k, { name: c.name, opened, elevated, tunnel, pieces: [] });
    groups.get(k).pieces.push(pts);
  }
  const out = [];
  for (const g of groups.values())
    for (const chain of mergeLines(g.pieces))
      for (const p of clipLine(chain, BOUNDS)) {
        const s = simplify(p, tol);
        if (length(s) < minLen) continue;
        const e = { name: g.name, opened: g.opened, line: q6(s), elevated: g.elevated };
        if (g.tunnel) e.tunnel = true;
        out.push(e);
      }
  return out;
}

function buildRoads(raw) {
  console.log('roads');
  const mw = raw.motorways.elements.filter((e) => e.type === 'way' && e.tags?.highway === 'motorway');
  const unknown = new Map();
  const ex = roadGroups(mw, (t) => {
    const nm = `${t.name ?? ''} ${t['official_name'] ?? ''} ${t['name:ja'] ?? ''}`;
    const c = EXPRESSWAYS.find((E) => E.match.test(nm));
    if (!c) unknown.set(t.name ?? t.ref ?? '?', (unknown.get(t.name ?? t.ref ?? '?') ?? 0) + 1);
    return c ?? { name: t['name:en'] ?? t.name ?? 'Expressway', opened: null };
  }, 10, 150).map((e) => ({ kind: 'expressway', ...e }));
  console.log(`  ${ex.length} expressway lines; unmatched names: ${[...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}(${v})`).join(', ')}`);
  // The Tokyo Expressway (KK line, 1959) over the old Ginza moats is tagged trunk, not motorway.
  const kk = raw.arterials.elements.filter((e) => e.type === 'way' && /東京高速道路/.test(e.tags?.name ?? ''));
  ex.push(...roadGroups(kk, () => EXPRESSWAYS[0], 8, 100).map((e) => ({ kind: 'expressway', ...e })));
  const ar = raw.arterials.elements.filter((e) => e.type === 'way' && !/東京高速道路/.test(e.tags?.name ?? ''));
  const arOut = roadGroups(ar, (t) => {
    const c = ARTERIALS.find((A) => A.match.test(t.name ?? '') || A.match.test(t.official_name ?? ''));
    if (c) return c;
    if (t.highway === 'trunk' || (t.highway === 'primary' && t.ref)) return { name: t['name:en'] ?? t.name ?? (t.ref ? `Route ${t.ref}` : 'Road'), opened: null };
    return null;
  }, 12, 400).map((e) => ({ kind: 'arterial', ...e }));
  console.log(`  ${arOut.length} arterial lines`);
  return [...ex, ...arOut];
}

// ---------------------------------------------------------------- towers.json

/** Towers the landmark layers model themselves: kept but flagged so the towers layer can skip them. */
const LANDMARKS = /東京都庁|都庁第[一二]|東京都議会議事堂|日本武道館|FCGビル|MUFGスタジアム|国立競技場|フジテレビ|東京スカイツリー(?!.*イースト)|東京タワー|Tokyo Metropolitan Government|Fuji Television|Tokyo Skytree|Tokyo Tower$/i;

/** [[lon, lat], radius m, min height]: any tall footprint here belongs to a modelled landmark. */
const LANDMARK_SITES = [
  [[139.74543, 35.65858], 70, 40], // Tokyo Tower
  [[139.8107, 35.71005], 45, 40], // Tokyo Skytree
  [[139.69172, 35.68956], 130, 100], // Tokyo Metropolitan Government Buildings 1 & 2
  [[139.77629, 35.62691], 70, 40], // Fuji TV
];
/** Towers often mapped only as parts: [[lon, lat], radius m, name, year]. */
const SITES = [
  [[139.71816, 35.72941], 50, 'サンシャイン60', 1978],
];
function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const dist = (a, b) => { const [ax, ay] = toM(a), [bx, by] = toM(b); return Math.hypot(ax - bx, ay - by); };

/** Year built for well-known towers lacking a start_date: [regexp on name / name:en, year]. */
const KNOWN = [
  [/霞が関ビル|霞が関ビルディング|Kasumigaseki Building/, 1968], [/世界貿易センタービル|World Trade Center/, 1970],
  [/京王プラザ/, 1971], [/新宿住友ビル|Shinjuku Sumitomo/, 1974], [/新宿三井ビル|Shinjuku Mitsui/, 1974],
  [/KDDIビル|KDDI Building/, 1974], [/損保ジャパン|安田火災|SOMPO/, 1976], [/新宿野村ビル|Nomura Building/, 1978],
  [/サンシャイン60|Sunshine 60/, 1978], [/新宿センタービル|Shinjuku Center/, 1979], [/新宿NSビル/, 1982],
  [/京王プラザホテル南館/, 1980], [/ヒルトン東京|Hilton Tokyo/, 1984], [/アークヒルズ|アーク森ビル|ARK Mori/, 1986],
  [/センチュリータワー/, 1991], [/新宿パークタワー|Shinjuku Park Tower/, 1994], [/新宿アイランド|Shinjuku i-Land/, 1995],
  [/東京オペラシティ|Opera City/, 1996], [/恵比寿ガーデンプレイスタワー|Yebisu Garden Place/, 1994],
  [/聖路加タワー|St\. Luke/, 1994], [/文京シビックセンター|Bunkyo Civic/, 1994], [/東京ビッグサイト|Big Sight/, 1996],
  [/東京国際フォーラム|International Forum/, 1996], [/品川インターシティ|Shinagawa Intercity/, 1998],
  [/セルリアンタワー|Cerulean/, 2001], [/晴海アイランド|トリトン|Triton/, 2001], [/丸の内ビルディング|丸ビル|Marunouchi Building/, 2002],
  [/電通本社|カレッタ汐留|Dentsu/, 2002], [/汐留シティセンター|Shiodome City Center/, 2003], [/日本テレビタワー|Nippon TV Tower/, 2003],
  [/六本木ヒルズ|Roppongi Hills/, 2003], [/品川グランドコモンズ/, 2003], [/汐留住友ビル/, 2004], [/東京汐留ビルディング/, 2005],
  [/日本橋三井タワー|Nihonbashi Mitsui Tower/, 2005], [/新丸の内ビルディング|新丸ビル|Shin-Marunouchi/, 2007],
  [/東京ミッドタウン日比谷|Midtown Hibiya/, 2018], [/東京ミッドタウン八重洲|Midtown Yaesu/, 2022], [/東京ミッドタウン|Tokyo Midtown|ミッドタウン・タワー/, 2007],
  [/グラントウキョウ|GranTokyo/, 2007], [/モード学園コクーン|Cocoon Tower/, 2008], [/赤坂サカス|赤坂Bizタワー|Akasaka Biz/, 2008],
  [/丸の内パークビル/, 2009], [/JPタワー|JP Tower/, 2012], [/渋谷ヒカリエ|Hikarie/, 2012], [/東京スクエアガーデン/, 2013],
  [/大手町タワー|Otemachi Tower/, 2014], [/虎ノ門ヒルズステーションタワー/, 2023], [/虎ノ門ヒルズ森タワー|虎ノ門ヒルズ$|Toranomon Hills Mori/, 2014],
  [/虎ノ門ヒルズビジネスタワー/, 2020], [/虎ノ門ヒルズレジデンシャル/, 2022], [/渋谷スクランブルスクエア|Shibuya Scramble Square/, 2019],
  [/渋谷ストリーム|Shibuya Stream/, 2018], [/渋谷フクラス/, 2019], [/渋谷サクラステージ|Sakura Stage/, 2023],
  [/常盤橋タワー|Tokiwabashi Tower/, 2021], [/Torch Tower|トーチタワー/, 2028], [/森JPタワー|麻布台ヒルズ|Azabudai Hills/, 2023],
  [/東京ワールドゲート/, 2020], [/東京ポートシティ竹芝|Tokyo Portcity Takeshiba/, 2020], [/ホテルニューオータニ|New Otani/, 1964],
  [/ランドマークタワー|Landmark Tower/, 1993], [/クイーンズスクエア|Queen's Square/, 1997], [/^国会議事堂$|National Diet Building/, 1936],
  [/東京ドームホテル|Tokyo Dome Hotel/, 2000], [/中野セントラルパーク/, 2012], [/Brillia|ブリリア/, 2012],
  [/パレスサイドビル/, 1966], [/ホテルオークラ|Okura/, 2019], [/帝国ホテル|Imperial Hotel/, 1983],
  [/新宿モノリス|Monolith/, 1990], [/新宿エルタワー|L Tower/, 1989], [/新宿ワシントンホテル/, 1983],
  [/ハイアット|Hyatt Regency Tokyo/, 1980], [/新宿第一生命/, 1980], [/新宿グリーンタワー/, 1986], [/工学院大学/, 1989],
  [/新宿スクエアタワー/, 1994], [/ミライナタワー/, 2016], [/新宿グランドタワー/, 2011], [/新宿フロントタワー/, 2011],
  [/新宿セントラルパークタワー/, 2010], [/新宿ガーデンタワー/, 2019], [/Dタワー西新宿/, 2017], [/西新宿タワー60/, 2017],
  [/新宿ファーストタワー/, 1994], [/シティタワー新宿新都心/, 2008], [/コンシェリア西新宿/, 2009], [/新宿イーストサイドスクエア/, 2012],
  [/住友不動産西新宿ビル/, 1998], [/新宿オークタワー/, 2003], [/新宿マインズタワー/, 1995], [/新宿南口|サザンテラス/, 1998],
  [/丸の内トラストタワー/, 2008], [/パシフィックセンチュリー/, 2001], [/丸の内永楽ビル/, 2012], [/丸の内二重橋ビル/, 2018],
  [/みずほ丸の内タワー/, 2020], [/丸の内北口ビル/, 2004], [/汐留メディアタワー/, 2003], [/汐留タワー/, 2003], [/アクティ汐留/, 2004],
  [/汐留ビルディング/, 2007], [/横浜メディアタワー/, 2000], [/中野四季/, 2012], [/池袋サンシャイン|サンシャインシティ/, 1978],
  [/天王洲/, 1993], [/品川シーズンテラス/, 2015],
  [/グランパークタワー/, 1996], [/浜離宮建設プラザ|浜離宮/, 2004], [/ワールドシティタワーズ/, 2007], [/東京ツインパークス/, 2002],
];
/** Condominium tower brands of the "tower mansion" boom: built 1998-2024. */
const CONDO = /ザ・パークハウス|パークハウス|シティタワー|プラウド|ブリリア|Brillia|コンシェリア|パークコート|ザ・タワー|タワーレジデンス|レジデンス|ドゥ・トゥール|キャピタルゲート|クレストタワー|ベイズ|ザ・東京タワーズ|パークタワー.+|ライオンズ|ザ・ライオンズ|ワールドシティ|THE TOKYO|ディアマークス|アップルタワー|スカイズ|SKY|サウザンドタワー|リバーシティ|ガーデンタワー|ビーコンタワー|ベイクレスト|エアライズ|グランドタワー/;


/** District boxes [w, s, e, n] -> year range for towers in them without a date: tall (h >= split) / shorter. */
const DISTRICTS = [
  { box: [139.686, 35.684, 139.700, 35.697], name: 'Nishi-Shinjuku', tall: [1995, 2020], short: [1975, 2018], split: 120 }, // the 1971-91 classics are named in KNOWN
  { box: [139.756, 35.676, 139.773, 35.692], name: 'Marunouchi/Otemachi', tall: [2002, 2022], short: [1965, 2015], split: 100 },
  { box: [139.755, 35.659, 139.766, 35.668], name: 'Shiodome', tall: [2002, 2006], short: [2002, 2010], split: 60 },
  { box: [139.735, 35.655, 139.750, 35.672], name: 'Toranomon/Kasumigaseki', tall: [2005, 2023], short: [1968, 2015], split: 120 },
  { box: [139.725, 35.655, 139.742, 35.672], name: 'Roppongi/Akasaka', tall: [2000, 2023], short: [1975, 2015], split: 120 },
  { box: [139.695, 35.654, 139.708, 35.664], name: 'Shibuya', tall: [2012, 2024], short: [1975, 2018], split: 100 },
  { box: [139.736, 35.618, 139.752, 35.634], name: 'Shinagawa Konan', tall: [1998, 2010], short: [1995, 2015], split: 80 },
  { box: [139.765, 35.615, 139.835, 35.665], name: 'Bay front (Odaiba/Ariake/Toyosu/Harumi)', tall: [1995, 2021], short: [1993, 2021], split: 100 },
  { box: [139.770, 35.660, 139.795, 35.675], name: 'Tsukishima/Kachidoki', tall: [2000, 2020], short: [1995, 2020], split: 100 },
  { box: [139.630, 35.450, 139.645, 35.465], name: 'Minato Mirai', tall: [1991, 2015], short: [1995, 2020], split: 100 },
  { box: [140.02, 35.635, 140.06, 35.66], name: 'Makuhari', tall: [1989, 2000], short: [1989, 2010], split: 100 },
];

const hash = (n) => { let x = n >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const num = (v) => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(v ?? ''); return m ? +m[1] : NaN; };
const yearOf = (v) => { const m = /(1[6-9]\d\d|20[0-4]\d)/.exec(v ?? ''); return m ? +m[1] : null; };

function estimateYear(id, h, [x, y]) {
  const u = hash(id);
  const d = DISTRICTS.find((D) => inBox([x, y], D.box));
  if (d) { const [a, b] = h >= d.split ? d.tall : d.short; return Math.round(a + (b - a) * u); }
  // Tokyo kept a 31 m height limit until 1963-70, so towers are post-1965; the very tall mostly post-1990.
  const [a, b] = h > 200 ? [1995, 2023] : h > 150 ? [1985, 2022] : h > 100 ? [1975, 2020] : h > 60 ? [1968, 2020] : [1965, 2022];
  // skew towards later years: the stock of tall buildings grew steadily
  return Math.round(a + (b - a) * Math.sqrt(u));
}

function buildTowers(raw) {
  console.log('towers');
  const seen = new Set();
  const all = [];
  let dated = 0, known = 0;
  for (const [nm, data] of Object.entries(raw)) {
    if (!nm.startsWith('tall-')) continue;
    for (const el of data.elements) {
      const id = `${el.type}${el.id}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const t = el.tags ?? {};
      if (/^(construction|proposed|demolished|ruins|roof|no)$/.test(t.building ?? '') || t.disused || t['demolished:building']) continue;
      let h = num(t.height);
      const lv = num(t['building:levels']);
      if (!(h > 0) && lv > 0) h = lv * 3.5 + 2;
      if (!(h >= 40) || h > 700) continue;
      const rings = outerRings(el);
      if (!rings.length) continue;
      const ring = rings.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0].slice(0, -1);
      const a = Math.abs(area(ring));
      if (a < 80 || a > 200_000) continue;
      const c = centroid(ring);
      const name = t.name ?? t['name:en'] ?? null;
      const names = `${t.name ?? ''}|${t['name:en'] ?? ''}|${t['name:ja'] ?? ''}`;
      let yr = yearOf(t.start_date) ?? yearOf(t['construction_date']) ?? yearOf(t['opening_date']) ?? yearOf(t['building:start_date']);
      if (yr) dated++;
      else {
        const k = KNOWN.find(([re]) => re.test(names));
        // Parts of one complex share a name, so seed the estimate with it to give them one year.
        const seed = name ? [...name].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7) : el.id;
        if (k) { yr = k[1]; known++; }
        else if (CONDO.test(names)) yr = Math.round(1998 + 26 * Math.sqrt(hash(seed)));
        else yr = estimateYear(seed, h, c);
      }
      const fp = simplifyRing(ring, 1.2);
      if (fp.length < 3) continue;
      const e = { fp: q6(fp), h: Math.round(h * 10) / 10, y: yr, name };
      if (!/イーストタワー|East Tower/i.test(names) && LANDMARKS.test(names) || LANDMARK_SITES.some(([p, r, hmin]) => h >= hmin && dist(c, p) < r)) e.landmark = true;
      if (!t.height) e.est = 1; // height from levels
      all.push(e);
    }
  }
  // building:parts: add tall parts that no kept footprint of about their height already covers.
  const parts = [];
  for (const [nm, data] of Object.entries(raw)) {
    if (!nm.startsWith('parts-')) continue;
    for (const el of data.elements) {
      const id = `${el.type}${el.id}`;
      if (seen.has(id) || el.type !== 'way') continue;
      seen.add(id);
      const t = el.tags ?? {};
      const h = num(t.height);
      if (!(h >= 40) || h > 700) continue;
      const ring = geomPts(el.geometry);
      if (!closed(ring)) continue;
      const r = ring.slice(0, -1);
      const a = Math.abs(area(r));
      if (a < 80 || a > 100_000) continue;
      parts.push({ el, t, h, ring: r, c: centroid(r) });
    }
  }
  parts.sort((a, b) => b.h - a.h);
  const bbox = (fp) => fp.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);
  const index = all.map((e) => ({ e, b: bbox(e.fp) }));
  let addedParts = 0;
  for (const p of parts) {
    const covered = index.some(({ e, b }) => e.h >= p.h - 10 && inBox(p.c, b) && pointInRing(p.c, e.fp));
    if (covered) continue;
    const names = `${p.t.name ?? ''}|${p.t['name:en'] ?? ''}`;
    const site = SITES.find(([q, r]) => dist(p.c, q) < r);
    const name = p.t.name ?? site?.[2] ?? null;
    let yr = yearOf(p.t.start_date) ?? site?.[3] ?? KNOWN.find(([re]) => re.test(names))?.[1];
    if (!yr) yr = estimateYear(p.el.id, p.h, p.c);
    const e = { fp: q6(simplifyRing(p.ring, 1.2)), h: Math.round(p.h * 10) / 10, y: yr, name };
    if (num(p.t.min_height) > 0) e.min = Math.round(num(p.t.min_height));
    if (LANDMARK_SITES.some(([q, r, hmin]) => p.h >= hmin && dist(p.c, q) < r) || LANDMARKS.test(names)) e.landmark = true;
    all.push(e);
    index.push({ e, b: bbox(e.fp) });
    addedParts++;
  }
  console.log(`  + ${addedParts} building:parts (of ${parts.length})`);

  all.sort((a, b) => b.h - a.h || (b.name ? 1 : 0) - (a.name ? 1 : 0));
  // The same tower mapped twice (way and relation): drop near-identical copies.
  const uniq = [];
  const cents = [];
  for (const e of all) {
    const c = centroid(e.fp);
    if (cents.some(([q, h]) => Math.abs(h - e.h) < 3 && dist(c, q) < 8)) continue;
    cents.push([c, e.h]);
    uniq.push(e);
  }
  const MAX = 5000;
  const out = uniq.length > MAX ? uniq.filter((e, i) => i < MAX || e.landmark) : uniq;
  console.log(`  ${all.length} tall buildings (${dated} dated in OSM, ${known} from the named list) -> kept ${out.length}, min h ${out[out.length - 1]?.h}`);
  console.log(`  tallest: ${out.slice(0, 12).map((e) => `${e.name ?? '?'} ${e.h}m ${e.y}${e.landmark ? ' [L]' : ''}`).join('; ')}`);
  return out;
}

// ---------------------------------------------------------------- main

async function loadCached(names) {
  const out = {};
  for (const n of names) {
    const f = join(RAW, `${n}.json`);
    out[n] = (await exists(f)) ? JSON.parse(await readFile(f, 'utf8')) : { elements: [] };
    if (!(await exists(f))) console.warn(`  (no cache for ${n} - empty)`);
  }
  return out;
}
async function save(name, data) {
  await mkdir(OUT, { recursive: true });
  const text = JSON.stringify(data);
  await writeFile(join(OUT, name), text);
  console.log(`wrote ${name}: ${(text.length / 1024).toFixed(0)} KB`);
}

if (!NO_FETCH) await fetchAll();
const raw = await loadCached(Object.keys(QUERIES));
const want = (n) => !ONLY || ONLY.includes(n);
if (want('land')) await save('land.json', buildLand(raw));
if (want('rail') && typeof buildRail === 'function') await save('rail.json', buildRail(raw));
if (want('roads') && typeof buildRoads === 'function') await save('roads.json', buildRoads(raw));
if (want('towers') && typeof buildTowers === 'function') await save('towers.json', buildTowers(raw));

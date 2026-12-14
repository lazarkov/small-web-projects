#!/usr/bin/env node
// Builds a city's present-day geography for its 3D city stage (src/city/):
//   public/data/<id>/land.json   - land polygons (from the coastline), lakes/moats, rivers, parks
//   public/data/<id>/rail.json   - railway, subway, monorail and tram lines, with opening years
//   public/data/<id>/roads.json  - expressways and main arterial roads, with opening years
//   public/data/<id>/towers.json - building footprints 40 m+ with heights and years built
//
//   node scripts/build-city-geo.mjs <id>            (fetch what is missing, then build)
//   node scripts/build-city-geo.mjs <id> --no-fetch (build from the cache only)
//   --only=land,rail,roads,towers builds just those outputs (and fetches only queries with those name prefixes)
//   --fetch-only fetches and stops.
//
// Per-city settings in scripts/cities/<id>.geo.mjs (see scripts/cities/README.md): the frame and query
// areas, rivers, parks, railway lines, expressways and arterials (with opening years), modelled landmarks,
// and how to date towers OSM does not date.
//
// Source: OpenStreetMap, via the Overpass API (https://overpass-api.de).
// Data (c) OpenStreetMap contributors, available under the Open Database License (ODbL 1.0),
// https://www.openstreetmap.org/copyright. Opening years of lines/expressways and estimated
// construction years of towers that lack an OSM start_date are added from general history (the settings).
//
// Every Overpass response is cached in data/raw/<id>/; delete a file there to refetch it.
//
// Extra fields beyond the shared format: rivers[].opened (channels dug later: Tokyo's Arakawa floodway 1930 ...),
// rail/roads tunnel:true (underground), rail key:true (main subway lines), towers landmark:true (modelled by
// the landmark layers - skip), est:1 (height from building:levels), min (part starts at this height, m).

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// overpass-api.de first; public mirrors when it is at capacity.
const APIS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const M_LAT = 110_950;

// Set by main() for the city being built.
let S, RAW, OUT, NO_FETCH, ONLY, BOUNDS, ORIGIN, M_LON, QUERIES;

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

// Tall buildings: 40 m+ or 12+ levels in the core; 80 m+ or 22+ levels in the big tiles.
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

/** The Overpass queries for a city's settings, by cache name (the order matters: towers dedupe in it). */
function queries(S) {
  const B = S.bounds, C = S.core ?? S.bounds;
  const named = S.parkNames?.length ? `\n    nwr["name"~"^(${S.parkNames.join('|')})$"](${bb(C)});` : '';
  const q = {
    coastline: Q(`way["natural"="coastline"](${bb(B)});out geom;`),
    water: Q(`(
    way["natural"="water"](${bb(C)});
    relation["natural"="water"](${bb(C)});
    way["landuse"="reservoir"](${bb(C)});
  );out geom;`),
    waterways: Q(`(
    way["waterway"~"^(river|canal)$"](${bb(B)});
  );out tags geom;`),
    parks: Q(`(
    way["leisure"~"^(park|garden)$"](${bb(C)});
    relation["leisure"~"^(park|garden)$"](${bb(C)});${named}
  );out geom;`),
    railways: Q(`way["railway"~"^(rail|subway|light_rail|monorail|tram|narrow_gauge|construction)$"]["service"!~"."](${bb(B)});out tags geom;`, 180, 256),
    routes: Q(`relation["route"~"^(train|subway|monorail|light_rail|tram|railway)$"](${bb(B)});out body;`),
    motorways: Q(`way["highway"~"^(motorway|motorway_link)$"](${bb(B)});out tags geom;`),
    arterials: Q(`way["highway"~"^(trunk|primary)$"](${bb(C)});out tags geom;`),
  };
  // Tall buildings, tiled: a big city's core is too heavy for one query.
  const [nx, ny] = S.tallTiles ?? [1, 1];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < ny; j++) {
      const w = C[0] + ((C[2] - C[0]) * i) / nx, e = C[0] + ((C[2] - C[0]) * (i + 1)) / nx;
      const s = C[1] + ((C[3] - C[1]) * j) / ny, n = C[1] + ((C[3] - C[1]) * (j + 1)) / ny;
      q[`tall-${i}-${j}`] = tallQuery([w, s, e, n], TALL_H, TALL_L);
    }
  // Tall building:parts (towers mapped as a podium outline plus parts that carry the heights).
  if (S.partTiles) {
    const { from, size, n } = S.partTiles;
    for (let i = 0; i < n[0]; i++)
      for (let j = 0; j < n[1]; j++) {
        const w = from[0] + size[0] * i, s = from[1] + size[1] * j;
        q[`parts-${i}-${j}`] = Q(`way["building:part"]["height"~"${TALL_H}"](${bb([w, s, w + size[0], s + size[1]])});out geom;`, 180, 256);
      }
  }
  // Very tall buildings outside the core.
  for (const [name, box] of Object.entries(S.bigTiles ?? {})) q[`tall-${name}`] = tallQuery(box, BIG_H, BIG_L);
  return q;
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

const enName = (t) => t?.['name:en'] ?? t?.name ?? null;

let youngLines = [];
/** Within 450 m of a young channel's line. */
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
    .filter((e) => S.young && S.young.test(e.tags?.name ?? ''))
    .map((e) => geomPts(e.geometry).map(toM));
  const { land, lakes } = coastToLand(raw.coastline.elements.filter((e) => e.type === 'way'), BOUNDS);
  const landOut = land.map((r) => simplifyRing(r, 12)).filter((r) => r.length > 2 && Math.abs(area(r)) > 2000);
  console.log(`  ${landOut.length} land rings (${land.length} raw), ${lakes.length} coastline lakes`);

  // Holes: lakes, ponds, moats, reservoirs (not river areas - rivers are lines).
  const holes = [];
  const seen = new Set();
  for (const el of raw.water.elements) {
    const t = el.tags ?? {};
    const moat = t.water === 'moat' || (!!S.moat && S.moat.test(t.name ?? ''));
    const channel = /^(river|canal|riverbank)$/.test(t.water ?? '') || t.waterway === 'riverbank';
    if (!moat && /^(stream|ditch|drain|wastewater|fishpond|basin|lock|harbour|bay|reflecting_pool|pool)$/.test(t.water ?? '')) continue;
    for (const r0 of outerRings(el)) {
      const r = r0.slice(0, -1);
      const a = Math.abs(area(r));
      // River and canal areas (the Sumida, the canals between the reclaimed islands) are kept as
      // holes too, except the channels dug in the 20th century, which the river lines date instead.
      if (channel && ((S.young && S.young.test(t.name ?? '')) || nearYoung(centroid(r)))) continue;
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
    if (!nm || !(nm in S.RIVERS)) continue;
    if (!byName.has(nm)) byName.set(nm, []);
    byName.get(nm).push(geomPts(el.geometry));
  }
  const rivers = [];
  for (const [nm, pieces] of byName) {
    const [en, width, dug] = S.RIVERS[nm];
    for (const line of mergeLines(pieces)) {
      for (const p of clipLine(line, BOUNDS)) {
        const s = simplify(p, Math.min(15, Math.max(4, width / 8)));
        if (length(s) < 300) continue;
        // A river with a new course (S.riverSplits, e.g. a floodway): split it off from the old river.
        const runs = [];
        const split = S.riverSplits?.[nm];
        if (split) {
          for (const pt of s) {
            const fw = split.test(pt);
            const last = runs[runs.length - 1];
            if (last && last.fw === fw) last.pts.push(pt);
            else runs.push({ fw, pts: last ? [last.pts[last.pts.length - 1], pt] : [pt] });
          }
        } else runs.push({ fw: false, pts: s });
        for (const run of runs) {
          if (run.pts.length < 2) continue;
          const r = { name: run.fw ? split.name : en, ja: nm, width, line: q6(run.pts) };
          if (dug) r.opened = dug;
          if (run.fw) r.opened = split.opened;
          rivers.push(r);
        }
      }
    }
  }
  console.log(`  ${rivers.length} river lines: ${[...byName.keys()].join(' ')}`);

  // Parks: named list plus any big park in the core.
  const parks = [];
  const pseen = new Set();
  for (const el of raw.parks.elements) {
    const t = el.tags ?? {};
    const listed = S.PARKS[t.name];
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
    if (!S.LINES.some((L) => L.match.test(nm))) unmatched.set(nm, (unmatched.get(nm) ?? 0) + 1);
  }
  for (const L of S.LINES) {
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
    const c = S.EXPRESSWAYS.find((E) => E.match.test(nm));
    if (!c) unknown.set(t.name ?? t.ref ?? '?', (unknown.get(t.name ?? t.ref ?? '?') ?? 0) + 1);
    return c ?? { name: t['name:en'] ?? t.name ?? 'Expressway', opened: null };
  }, 10, 150).map((e) => ({ kind: 'expressway', ...e }));
  console.log(`  ${ex.length} expressway lines; unmatched names: ${[...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k}(${v})`).join(', ')}`);
  // Expressways tagged trunk, not motorway (S.trunkExpressways; Tokyo: the KK line over the old Ginza moats).
  const trunkEx = S.trunkExpressways ?? [];
  for (const { test, road } of trunkEx) {
    const ways = raw.arterials.elements.filter((e) => e.type === 'way' && test.test(e.tags?.name ?? ''));
    ex.push(...roadGroups(ways, () => road, 8, 100).map((e) => ({ kind: 'expressway', ...e })));
  }
  const ar = raw.arterials.elements.filter((e) => e.type === 'way' && !trunkEx.some(({ test }) => test.test(e.tags?.name ?? '')));
  const arOut = roadGroups(ar, (t) => {
    const c = S.ARTERIALS.find((A) => A.match.test(t.name ?? '') || A.match.test(t.official_name ?? ''));
    if (c) return c;
    if (t.highway === 'trunk' || (t.highway === 'primary' && t.ref)) return { name: t['name:en'] ?? t.name ?? (t.ref ? `Route ${t.ref}` : 'Road'), opened: null };
    return null;
  }, 12, 400).map((e) => ({ kind: 'arterial', ...e }));
  console.log(`  ${arOut.length} arterial lines`);
  return [...ex, ...arOut];
}

// ---------------------------------------------------------------- towers.json

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const dist = (a, b) => { const [ax, ay] = toM(a), [bx, by] = toM(b); return Math.hypot(ax - bx, ay - by); };

const hash = (n) => { let x = n >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16; x = Math.imul(x, 0x45d9f3b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const num = (v) => { const m = /^\s*(\d+(?:\.\d+)?)/.exec(v ?? ''); return m ? +m[1] : NaN; };
const yearOf = (v) => { const m = /(1[6-9]\d\d|20[0-4]\d)/.exec(v ?? ''); return m ? +m[1] : null; };

function estimateYear(id, h, [x, y]) {
  const u = hash(id);
  const d = (S.DISTRICTS ?? []).find((D) => inBox([x, y], D.box));
  if (d) { const [a, b] = h >= d.split ? d.tall : d.short; return Math.round(a + (b - a) * u); }
  const [, a, b] = (S.heightYears ?? [[-Infinity, 1965, 2022]]).find(([min]) => h > min);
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
        const k = S.KNOWN.find(([re]) => re.test(names));
        // Parts of one complex share a name, so seed the estimate with it to give them one year.
        const seed = name ? [...name].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) | 0, 7) : el.id;
        if (k) { yr = k[1]; known++; }
        else if (S.CONDO && S.CONDO.test(names)) yr = Math.round(S.condoYears[0] + (S.condoYears[1] - S.condoYears[0]) * Math.sqrt(hash(seed)));
        else yr = estimateYear(seed, h, c);
      }
      const fp = simplifyRing(ring, 1.2);
      if (fp.length < 3) continue;
      const e = { fp: q6(fp), h: Math.round(h * 10) / 10, y: yr, name };
      if (!(S.NOT_LANDMARK && S.NOT_LANDMARK.test(names)) && S.LANDMARKS.test(names) || S.LANDMARK_SITES.some(([p, r, hmin]) => h >= hmin && dist(c, p) < r)) e.landmark = true;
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
    const site = S.SITES.find(([q, r]) => dist(p.c, q) < r);
    const name = p.t.name ?? site?.[2] ?? null;
    let yr = yearOf(p.t.start_date) ?? site?.[3] ?? S.KNOWN.find(([re]) => re.test(names))?.[1];
    if (!yr) yr = estimateYear(p.el.id, p.h, p.c);
    const e = { fp: q6(simplifyRing(p.ring, 1.2)), h: Math.round(p.h * 10) / 10, y: yr, name };
    if (num(p.t.min_height) > 0) e.min = Math.round(num(p.t.min_height));
    if (S.LANDMARK_SITES.some(([q, r, hmin]) => p.h >= hmin && dist(p.c, q) < r) || S.LANDMARKS.test(names)) e.landmark = true;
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
  const MAX = S.maxTowers ?? 5000;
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

/** Build city `id` from its settings in scripts/cities/<id>.geo.mjs; args as on the command line. */
export async function main(id, args = []) {
  if (!id || id.startsWith('-')) throw new Error('usage: node scripts/build-city-geo.mjs <city id> [--no-fetch] [--only=land,rail,roads,towers] [--fetch-only]');
  S = { ...(await import(pathToFileURL(join(ROOT, 'scripts', 'cities', `${id}.geo.mjs`)).href)) };
  S.RIVERS ??= {};
  S.PARKS ??= {};
  S.LINES ??= [];
  S.EXPRESSWAYS ??= [];
  S.ARTERIALS ??= [];
  S.KNOWN ??= [];
  S.LANDMARK_SITES ??= [];
  S.SITES ??= [];
  S.LANDMARKS ??= /^$/;
  S.condoYears ??= [1998, 2024];
  RAW = join(ROOT, 'data', 'raw', id);
  OUT = join(ROOT, 'public', 'data', id);
  NO_FETCH = args.includes('--no-fetch');
  ONLY = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
  BOUNDS = S.bounds;
  ORIGIN = S.origin;
  M_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);
  QUERIES = queries(S);
  if (args.includes('--fetch-only')) {
    await fetchAll();
    return;
  }
  if (!NO_FETCH) await fetchAll();
  const raw = await loadCached(Object.keys(QUERIES));
  const want = (n) => !ONLY || ONLY.includes(n);
  if (want('land')) await save('land.json', buildLand(raw));
  if (want('rail')) await save('rail.json', buildRail(raw));
  if (want('roads')) await save('roads.json', buildRoads(raw));
  if (want('towers')) await save('towers.json', buildTowers(raw));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2], process.argv.slice(3));

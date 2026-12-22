#!/usr/bin/env node
// The playable map: Shibuya and Harajuku at street level, built from OpenStreetMap.
//
//   node scripts/build-map.mjs [--no-fetch]
//
// Fetches (and caches in data/raw/) every building, street, park, waterway, railway and street tree
// inside BOUNDS, projects it onto a flat local frame (1 unit = 1 m, x east, z south, origin at the
// Scramble Crossing), simplifies it and writes public/data/shibuya.json.
//
// Building heights: OSM height / building:levels first, then the tower heights the power-globe
// project's Tokyo stage uses (data/power-globe/tokyo-towers.json), then a seeded guess from the
// footprint. The Overpass fetcher and the local frame are power-globe's (scripts/build-city-geo.mjs,
// src/city/geo.ts), cut down for one district.
//
// Data (c) OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'public', 'data', 'shibuya.json');
const NO_FETCH = process.argv.includes('--no-fetch');

/** [west, south, east, north]: Shibuya station to Meiji Jingu and Omotesando. */
const BOUNDS = [139.69, 35.651, 139.716, 35.676];
/** The Scramble Crossing. */
const ORIGIN = [139.70055, 35.6595];
const M_LAT = 110_950;
const M_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);

const APIS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const exists = (p) => access(p).then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bb = ([w, s, e, n]) => `${s},${w},${n},${e}`;
const Q = (body) => `[out:json][timeout:180][maxsize:${256 * 1048576}];\n${body}`;

async function overpass(name, query) {
  const file = join(RAW, `${name}.json`);
  if (await exists(file)) return JSON.parse(await readFile(file, 'utf8'));
  if (NO_FETCH) throw new Error(`missing cache ${file} (run without --no-fetch)`);
  for (let attempt = 0; attempt < 30; attempt++) {
    const API = APIS[attempt % APIS.length];
    console.log(`fetch ${name} (try ${attempt + 1}) ${API}`);
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'User-Agent': 'steam-punk-map-build', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      });
      if ([429, 502, 503, 504].includes(res.status)) {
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
      console.log(`  ok ${(text.length / 1e6).toFixed(1)} MB, ${json.elements.length} elements`);
      await sleep(2000);
      return json;
    } catch (err) {
      console.log(`  error ${err.message}`);
      await sleep(15_000 * Math.min(attempt + 1, 6));
    }
  }
  throw new Error(`gave up on ${name}`);
}

const B = bb(BOUNDS);
/** The ring of real city around the district, drawn dimmed outside the border (about 380 m each side). */
const SCENERY_BOUNDS = [BOUNDS[0] - 0.0042, BOUNDS[1] - 0.0034, BOUNDS[2] + 0.0042, BOUNDS[3] + 0.0034];
const SB = bb(SCENERY_BOUNDS);

const QUERIES = {
  buildings: Q(`(way["building"](${B});relation["building"]["type"="multipolygon"](${B}););out geom;`),
  highways: Q(`way["highway"](${B});out geom;`),
  areas: Q(`(
    way["leisure"~"^(park|garden|pitch|playground|stadium|sports_centre)$"](${B});
    relation["leisure"~"^(park|garden)$"](${B});
    way["landuse"~"^(grass|forest|cemetery|railway|religious|recreation_ground|construction)$"](${B});
    relation["landuse"~"^(forest|religious)$"](${B});
    way["natural"~"^(water|wood|scrub|grassland)$"](${B});
    relation["natural"~"^(water|wood)$"](${B});
    way["amenity"="parking"](${B});
    way["waterway"](${B});
  );out geom;`),
  rail: Q(`way["railway"~"^(rail|light_rail|subway|platform)$"](${B});out geom;`),
  // Out-of-bounds scenery: buildings, streets and railways in the ring around the district.
  scenery: Q(`(
    way["building"](${SB});
    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian)(_link)?$"](${SB});
    way["railway"="rail"](${SB});
  );out geom;`),
  trees: Q(`node["natural"="tree"](${B});out;`),
  pois: Q(`(
    node["railway"="station"](${B});
    nwr["amenity"~"^(police|hospital|clinic|fire_station)$"](${B});
  );out center;`),
  // Enterable places: shops, food, hotels, offices, stations (new cache name; the old pois cache stays).
  places: Q(`(
    nw["shop"](${B});
    nw["amenity"~"^(library|cafe|restaurant|fast_food|bar|pub|karaoke_box|cinema|place_of_worship|bank)$"](${B});
    nw["tourism"~"^(hotel|hostel|museum|gallery)$"](${B});
    nw["office"](${B});
    nw["leisure"="amusement_arcade"](${B});
    nwr["railway"="station"](${B});
    nwr["public_transport"="station"](${B});
  );out center;`),
  // Street furniture.
  furniture: Q(`(
    node["highway"~"^(traffic_signals|crossing|street_lamp|bus_stop)$"](${B});
    node["amenity"~"^(vending_machine|bench|bicycle_parking|post_box|telephone|waste_basket)$"](${B});
    way["amenity"="bicycle_parking"](${B});
    node["emergency"="fire_hydrant"](${B});
    node["power"="pole"](${B});
    node["barrier"="bollard"](${B});
  );out center;`),
};

// ---------------------------------------------------------------- geometry

const toXZ = (lon, lat) => [(lon - ORIGIN[0]) * M_LON, -(lat - ORIGIN[1]) * M_LAT];
const geomXZ = (geom) => geom.map((p) => toXZ(p.lon, p.lat));
const dm = (v) => Math.round(v * 10);

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = pts[a], [bx, bz] = pts[b];
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    let best = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = len < 1e-6 ? Math.hypot(pts[i][0] - ax, pts[i][1] - az) : Math.abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / len;
      if (d > best) { best = d; bi = i; }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function ringArea(r) {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]);
  return a / 2;
}

/** A closed ring without its repeated last point, simplified, wound the same way every time. */
function cleanRing(pts, tol) {
  let r = pts.slice();
  if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
  if (r.length < 3) return null;
  r.push(r[0]);
  r = simplify(r, tol);
  r.pop();
  if (r.length < 3) return null;
  if (ringArea(r) < 0) r.reverse();
  return r;
}

/** Joins a relation's outer member ways into closed rings. */
function joinOuters(members, inner = false) {
  const segs = members.filter((m) => m.type === 'way' && (m.role === 'inner') === inner && m.geometry).map((m) => geomXZ(m.geometry));
  const rings = [];
  const key = (p) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
  while (segs.length) {
    let ring = segs.shift();
    let guard = 0;
    while (key(ring[0]) !== key(ring[ring.length - 1]) && guard++ < 500) {
      const end = key(ring[ring.length - 1]);
      const i = segs.findIndex((s) => key(s[0]) === end || key(s[s.length - 1]) === end);
      if (i < 0) break;
      const s = segs.splice(i, 1)[0];
      ring = ring.concat(key(s[0]) === end ? s.slice(1) : s.reverse().slice(1));
    }
    rings.push(ring);
  }
  return rings;
}

function pointInRing(x, z, r) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, zi] = r[i], [xj, zj] = r[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function hash(n) {
  let s = (n * 2654435761) >>> 0;
  s ^= s >>> 15; s = Math.imul(s, 2246822519) >>> 0; s ^= s >>> 13;
  return (s >>> 0) / 4294967296;
}

const flat = (pts) => pts.flatMap(([x, z]) => [dm(x), dm(z)]);
const inBox = ([x, z], m = 0) => {
  const [w, n] = toXZ(BOUNDS[0], BOUNDS[3]), [e, s] = toXZ(BOUNDS[2], BOUNDS[1]);
  return x >= w - m && x <= e + m && z >= n - m && z <= s + m;
};

// ---------------------------------------------------------------- layers

/** Kind codes shared with src/world/map.ts. */
const BK = { generic: 0, house: 1, station: 2, shrine: 3, commercial: 4, tower: 5, school: 6 };

function parseMetres(v) {
  if (!v) return null;
  const n = parseFloat(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n < 700 ? n : null;
}

const CSS = {
  black: '#000000', white: '#ffffff', grey: '#808080', gray: '#808080', silver: '#c0c0c0', red: '#ff0000', maroon: '#800000',
  orange: '#ffa500', yellow: '#ffff00', olive: '#808000', lime: '#00ff00', green: '#008000', aqua: '#00ffff', cyan: '#00ffff',
  teal: '#008080', blue: '#0000ff', navy: '#000080', fuchsia: '#ff00ff', magenta: '#ff00ff', purple: '#800080', pink: '#ffc0cb',
  brown: '#a52a2a', beige: '#f5f5dc', tan: '#d2b48c', ivory: '#fffff0', cream: '#fffdd0', gold: '#ffd700', khaki: '#f0e68c',
  wheat: '#f5deb3', lightgrey: '#d3d3d3', lightgray: '#d3d3d3', darkgrey: '#a9a9a9', darkgray: '#a9a9a9', dimgray: '#696969',
  dimgrey: '#696969', gainsboro: '#dcdcdc', whitesmoke: '#f5f5f5', snow: '#fffafa', linen: '#faf0e6', lavender: '#e6e6fa',
  salmon: '#fa8072', coral: '#ff7f50', tomato: '#ff6347', crimson: '#dc143c', darkred: '#8b0000', indigo: '#4b0082',
  violet: '#ee82ee', plum: '#dda0dd', orchid: '#da70d6', turquoise: '#40e0d0', skyblue: '#87ceeb', lightblue: '#add8e6',
  steelblue: '#4682b4', royalblue: '#4169e1', darkblue: '#00008b', darkgreen: '#006400', lightgreen: '#90ee90',
  sienna: '#a0522d', chocolate: '#d2691e', peru: '#cd853f', rosybrown: '#bc8f8f', sandybrown: '#f4a460', burlywood: '#deb887',
  slategray: '#708090', slategrey: '#708090', darkslategray: '#2f4f4f', lightyellow: '#ffffe0', antiquewhite: '#faebd7',
};
/** OSM colour tag -> '#rrggbb' (hex with or without '#', 3- or 6-digit, CSS names; first of a ';' list). */
function colour(v) {
  if (!v) return null;
  const s = String(v).split(/[;,]/)[0].trim().toLowerCase().replace(/[\s_-]/g, '');
  if (CSS[s]) return CSS[s];
  let m = s.match(/^#?([0-9a-f]{6})$/);
  if (m) return '#' + m[1];
  m = s.match(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (m) return '#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  return null;
}

async function buildBuildings(raw) {
  const pgTowers = JSON.parse(await readFile(join(ROOT, 'data', 'power-globe', 'tokyo-towers.json'), 'utf8'))
    .map((t) => ({ ring: t.fp.map(([lon, lat]) => toXZ(lon, lat)), h: t.h, name: t.name }))
    .filter((t) => t.ring.some((p) => inBox(p, 200)));
  console.log(`power-globe towers in the district: ${pgTowers.length}`);

  const out = [];
  const meta = [];
  const stats = { tag: 0, levels: 0, pg: 0, guess: 0, colour: 0, roof: 0, lv: 0 };
  for (const el of raw.elements) {
    const tags = el.tags ?? {};
    if (tags.location === 'underground' || tags.building === 'roof' || tags.layer?.startsWith('-')) continue;
    const rings = el.type === 'way' ? [geomXZ(el.geometry ?? [])] : joinOuters(el.members ?? []);
    // Courtyards (multipolygon inner rings): Meiji Jingu's honden, Miyashita Park, apartment blocks.
    const inners = el.type === 'relation' ? joinOuters(el.members ?? [], true).map((q) => cleanRing(q, 0.35)).filter((q) => q && Math.abs(ringArea(q)) > 60) : [];
    for (const pts of rings) {
      const r = cleanRing(pts, 0.35);
      if (!r || !r.some((p) => inBox(p))) continue;
      const holes = inners.filter((q) => pointInRing(q[0][0], q[0][1], r));
      const area = Math.abs(ringArea(r));
      if (area < 12) continue;
      const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
      let h = parseMetres(tags.height);
      if (h) stats.tag++;
      if (!h && tags['building:levels']) {
        const l = parseFloat(tags['building:levels']);
        if (l > 0 && l < 90) { h = l * 3.4 + 1; stats.levels++; }
      }
      if (!h) {
        const t = pgTowers.find((t) => pointInRing(cx, cz, t.ring) || pointInRing(t.ring[0][0], t.ring[0][1], r));
        if (t) { h = t.h; stats.pg++; }
      }
      const b = tags.building;
      let kind = BK.generic;
      if (b === 'house' || b === 'detached' || b === 'residential' && area < 160) kind = BK.house;
      else if (b === 'train_station' || tags.railway === 'station') kind = BK.station;
      else if (b === 'shrine' || b === 'temple' || tags.amenity === 'place_of_worship') kind = BK.shrine;
      else if (b === 'commercial' || b === 'retail' || b === 'office') kind = BK.commercial;
      else if (b === 'school' || b === 'university') kind = BK.school;
      if (!h) {
        stats.guess++;
        const s = hash(el.id);
        if (kind === BK.house) h = 6 + s * 4;
        else if (kind === BK.shrine) h = 7 + s * 3;
        else if (area < 120) h = 8 + s * 9;
        else if (area < 400) h = 12 + s * 16;
        else h = 15 + s * 24;
      }
      if (h > 60) kind = kind === BK.station ? kind : BK.tower;
      const name = tags['name:en'] ?? tags.name ?? null;
      const c = colour(tags['building:colour']), rc = colour(tags['roof:colour']);
      const lv = parseFloat(tags['building:levels']);
      const l = lv > 0 && lv < 90 ? Math.round(lv) : null;
      if (c) stats.colour++;
      if (rc) stats.roof++;
      if (l) stats.lv++;
      out.push({ p: flat(r), ...(holes.length ? { ho: holes.map(flat) } : {}), h: dm(h), k: kind, ...(name && h > 40 ? { n: name } : {}), ...(c ? { c } : {}), ...(rc ? { rc } : {}), ...(l ? { l } : {}) });
      // Floats above the street (a deck, a bridge, a mall over the road)? building:min_level / min_height.
      const ml = parseFloat(tags['building:min_level']);
      let mh = parseMetres(tags.min_height) ?? (ml > 0 && ml < 60 ? ml * 3.4 + 1 : 0);
      if (!mh && b === 'bridge') mh = 5.5;
      meta.push({ r, tags, id: el.id, type: el.type, area, cx, cz, h, mh: mh && mh < h - 2 ? mh : 0, layer: +tags.layer || 0 });
    }
  }
  console.log(`buildings: ${out.length} (heights: ${stats.tag} tagged, ${stats.levels} from levels, ${stats.pg} from power-globe, ${stats.guess} guessed)`);
  console.log(`  colour ${stats.colour}, roof colour ${stats.roof}, levels ${stats.lv}`);
  return { buildings: out, meta };
}

/**
 * Buildings that streets run under. OSM maps malls, station concourses and decks over roads; drawn
 * as solid ground-floor blocks they are invisible walls across the carriageway (and AI cars get stuck).
 * A building with an explicit min_level floats from there; one a street runs at least 4 m under is
 * lifted to 4.5 m if it is tall, and dropped if it is a low shed (bad data). Returns the kept lists.
 */
function liftOverRoads(buildings, meta) {
  const cover = new Float64Array(meta.length);
  const grid = new Map();
  const C = 40;
  meta.forEach((m, i) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of m.r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    m.bb = [x0, z0, x1, z1];
    for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) for (let gz = Math.floor(z0 / C); gz <= Math.floor(z1 / C); gz++) {
      const k = gx * 100000 + gz;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
  });
  for (const w of roadWays) {
    if (w.elevated || (w.cls > RC.service && w.hw !== 'pedestrian')) continue;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0.5; s < L; s += 1) {
        const x = ax + ((bx - ax) * s) / L, z = az + ((bz - az) * s) / L;
        for (const bi of grid.get(Math.floor(x / C) * 100000 + Math.floor(z / C)) ?? []) {
          const b = meta[bi].bb;
          if (x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3] && pointInRing(x, z, meta[bi].r)) cover[bi] += 1;
        }
      }
    }
  }
  const keepB = [], keepM = [];
  let lifted = 0, explicit = 0, dropped = 0;
  meta.forEach((m, i) => {
    let mh = m.mh;
    if (mh) explicit++;
    if (!mh && cover[i] >= 4) {
      if (m.h >= 9) { mh = Math.min(4.5 + Math.max(0, m.layer - 1) * 3.4, m.h - 3); lifted++; }
      else { dropped++; return; }
    }
    if (mh) buildings[i].mh = dm(mh);
    keepB.push(buildings[i]);
    keepM.push(m);
  });
  console.log(`buildings over streets: ${explicit} explicit min_level, ${lifted} lifted to 4.5 m, ${dropped} low ones dropped`);
  return { buildings: keepB, meta: keepM };
}

/**
 * Back alleys too tight for a car between mapped walls (a car needs ~1.3 m either side of the
 * centreline) become paved footways: traffic AI never routes into them and gets stuck, and they are
 * drawn as the paved lanes they really are. Only service roads and minor streets are touched.
 */
function narrowAlleys(roads, meta) {
  const C = 30, grid = new Map();
  meta.forEach((m, i) => {
    if (m.mh) return;
    const [x0, z0, x1, z1] = m.bb;
    for (let gx = Math.floor(x0 / C); gx <= Math.floor(x1 / C); gx++) for (let gz = Math.floor(z0 / C); gz <= Math.floor(z1 / C); gz++) {
      const k = gx * 100000 + gz;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(i);
    }
  });
  const clearance = (x, z, lim) => {
    let best = lim;
    for (let gx = Math.floor((x - lim) / C); gx <= Math.floor((x + lim) / C); gx++) for (let gz = Math.floor((z - lim) / C); gz <= Math.floor((z + lim) / C); gz++) {
      for (const bi of grid.get(gx * 100000 + gz) ?? []) {
        const m = meta[bi], b = m.bb;
        if (x < b[0] - lim || x > b[2] + lim || z < b[1] - lim || z > b[3] + lim) continue;
        if (pointInRing(x, z, m.r)) return 0;
        for (let k = 0; k < m.r.length; k++) {
          const [ax, az] = m.r[k], [bx, bz] = m.r[(k + 1) % m.r.length];
          best = Math.min(best, segDist(x, z, ax, az, bx, bz).d);
        }
      }
    }
    return best;
  };
  let n = 0, metres = 0;
  for (const w of roadWays) {
    if (w.elevated || w.out === undefined || (w.cls !== RC.service && w.cls !== RC.minor)) continue;
    let tot = 0, tight = 0;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0.5; s < L; s += 1) {
        tot++;
        if (clearance(ax + ((bx - ax) * s) / L, az + ((bz - az) * s) / L, 1.3) < 1.3) tight++;
      }
    }
    if (tot && tight / tot > 0.25) {
      const r = roads[w.out];
      r.c = RC.foot;
      delete r.o;
      w.cls = RC.foot;
      n++;
      metres += tot;
    }
  }
  console.log(`alleys too tight to drive, now footways: ${n} (${metres} m)`);
}

/** Road class codes shared with src/world/map.ts. */
const RC = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5, service: 6, foot: 7, steps: 8 };
const ROAD = {
  motorway: [RC.motorway, 14], motorway_link: [RC.motorway, 7], trunk: [RC.trunk, 18], trunk_link: [RC.trunk, 7],
  primary: [RC.primary, 15], primary_link: [RC.primary, 7], secondary: [RC.secondary, 12], secondary_link: [RC.secondary, 6],
  tertiary: [RC.tertiary, 9], tertiary_link: [RC.tertiary, 6], unclassified: [RC.minor, 6.5], residential: [RC.minor, 5.5],
  living_street: [RC.minor, 5], service: [RC.service, 4.2], pedestrian: [RC.foot, 6], footway: [RC.foot, 2.4],
  path: [RC.foot, 2], cycleway: [RC.foot, 2.2], steps: [RC.steps, 2.6], track: [RC.service, 3.5],
};

/** Every kept road way in metres, for door and street-furniture placement. */
const roadWays = [];

function buildRoads(raw) {
  // Shared vertex table: OSM nodes that several ways use become graph junctions at runtime.
  const verts = [];
  const vid = new Map();
  const roads = [];
  for (const el of raw.elements) {
    const t = el.tags ?? {};
    const spec = ROAD[t.highway];
    if (!spec || !el.geometry || !el.nodes) continue;
    if (t.tunnel === 'yes' || t.tunnel === 'building_passage' || t.indoor === 'yes' || t.level?.startsWith('-')) continue;
    if (t.service === 'parking_aisle' || t.service === 'drive-through') continue;
    if (t.footway === 'sidewalk' || t.footway === 'crossing') continue; // the road ribbons draw these
    if (t.area === 'yes' && spec[0] !== RC.foot) continue;
    const [cls, w0] = spec;
    const lanes = parseInt(t.lanes, 10);
    let w = parseMetres(t.width) ?? (lanes > 0 && cls <= RC.tertiary ? Math.max(w0 * 0.6, lanes * 3.3) : w0);
    w = Math.min(w, 30);
    const elevated = cls <= RC.trunk && (t.bridge === 'yes' || +t.layer > 0) && /首都高|Shuto|Expressway/i.test(t.name ?? t['name:en'] ?? '') || cls === RC.motorway;
    roadWays.push({ pts: geomXZ(el.geometry), nodes: el.nodes, cls, w, elevated, oneway: t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : 0, hw: t.highway, id: el.id });
    const idx = [];
    el.geometry.forEach((g, i) => {
      const id = el.nodes[i];
      let v = vid.get(id);
      if (v === undefined) {
        v = verts.length / 2;
        vid.set(id, v);
        const [x, z] = toXZ(g.lon, g.lat);
        verts.push(dm(x), dm(z));
      }
      if (idx[idx.length - 1] !== v) idx.push(v);
    });
    if (idx.length < 2) continue;
    const oneway = t.oneway === 'yes' || t.oneway === '1' ? 1 : t.oneway === '-1' ? -1 : t.junction === 'roundabout' ? 1 : 0;
    const name = t['name:en'] ?? t.name ?? undefined;
    roadWays[roadWays.length - 1].out = roads.length;
    roads.push({ v: idx, w: Math.round(w * 10), c: cls, ...(oneway ? { o: oneway } : {}), ...(elevated ? { e: 1 } : {}), ...(name && cls <= RC.tertiary ? { n: name } : {}) });
  }
  console.log(`roads: ${roads.length}, vertices: ${verts.length / 2}`);
  return { verts, roads };
}

/** Area kind codes shared with src/world/map.ts. */
const AK = { park: 0, forest: 1, water: 2, parking: 3, rail: 4, pitch: 5, shrine: 6, construction: 7 };

function buildAreas(raw) {
  const areas = [];
  const rivers = [];
  for (const el of raw.elements) {
    const t = el.tags ?? {};
    if (t.waterway) {
      if (t.tunnel || t.layer?.startsWith('-') || !el.geometry) continue;
      rivers.push({ p: flat(simplify(geomXZ(el.geometry), 0.5)), w: Math.round((parseMetres(t.width) ?? (t.waterway === 'river' ? 12 : 4)) * 10) });
      continue;
    }
    let k = null;
    if (t.natural === 'water') k = AK.water;
    else if (t.natural === 'wood' || t.landuse === 'forest') k = AK.forest;
    else if (t.leisure === 'pitch' || t.leisure === 'stadium' || t.leisure === 'sports_centre') k = AK.pitch;
    else if (t.leisure || t.landuse === 'grass' || t.landuse === 'recreation_ground' || t.natural === 'scrub' || t.natural === 'grassland' || t.landuse === 'cemetery') k = AK.park;
    else if (t.amenity === 'parking') k = AK.parking;
    else if (t.landuse === 'railway') k = AK.rail;
    else if (t.landuse === 'religious') k = AK.shrine;
    else if (t.landuse === 'construction') k = AK.construction;
    if (k === null) continue;
    if (t.parking === 'underground' || t.parking === 'multi-storey' || t.layer?.startsWith('-')) continue;
    const rings = el.type === 'way' ? [geomXZ(el.geometry ?? [])] : joinOuters(el.members ?? []);
    for (const pts of rings) {
      const r = cleanRing(pts, 0.6);
      if (!r || Math.abs(ringArea(r)) < 30 || !r.some((p) => inBox(p, 50))) continue;
      areas.push({ p: flat(r), k, ...(t['name:en'] || t.name ? { n: t['name:en'] ?? t.name } : {}) });
    }
  }
  // Draw order: big first, so gardens sit on parks and ponds on both.
  areas.sort((a, b) => Math.abs(ringArea(unflat(b.p))) - Math.abs(ringArea(unflat(a.p))));
  console.log(`areas: ${areas.length}, waterways: ${rivers.length}`);
  return { areas, rivers };
}
const unflat = (f) => { const o = []; for (let i = 0; i < f.length; i += 2) o.push([f[i] / 10, f[i + 1] / 10]); return o; };

function buildRail(raw) {
  const rail = [];
  const platforms = [];
  for (const el of raw.elements) {
    const t = el.tags ?? {};
    if (!el.geometry || t.tunnel === 'yes' || t.layer?.startsWith('-') || t.location === 'underground') continue;
    if (t.railway === 'platform') {
      const r = cleanRing(geomXZ(el.geometry), 0.4);
      if (r && Math.abs(ringArea(r)) > 20) platforms.push(flat(r));
      continue;
    }
    if (t.usage === 'industrial' || t.service === 'siding' || t.service === 'yard' || t.service === 'spur') continue;
    const name = t['name:en'] ?? t.name ?? '';
    rail.push({ p: flat(simplify(geomXZ(el.geometry), 0.3)), ...(t.bridge === 'yes' || +t.layer > 0 ? { e: 1 } : {}), ...(name ? { n: name } : {}) });
  }
  console.log(`rail: ${rail.length}, platforms: ${platforms.length}`);
  return { rail, platforms };
}

function buildTrees(raw) {
  const trees = [];
  for (const el of raw.elements) {
    const [x, z] = toXZ(el.lon, el.lat);
    trees.push(dm(x), dm(z));
  }
  console.log(`street trees: ${trees.length / 2}`);
  return trees;
}

function buildPois(raw) {
  const pois = [];
  for (const el of raw.elements) {
    const t = el.tags ?? {};
    const lon = el.lon ?? el.center?.lon, lat = el.lat ?? el.center?.lat;
    if (lon == null) continue;
    const kind = t.railway === 'station' ? 'station' : t.amenity;
    if (kind === 'station' && t.station === 'subway') continue;
    const [x, z] = toXZ(lon, lat);
    pois.push({ k: kind, x: Math.round(x), z: Math.round(z), n: t['name:en'] ?? t.name ?? '' });
  }
  console.log(`pois: ${pois.length}`);
  return pois;
}

/** Neighbourhood names, shown GTA II style as you walk into them. */
const DISTRICTS = [
  ['SHIBUYA STATION', 139.7016, 35.658],
  ['SCRAMBLE CROSSING', 139.70055, 35.6595],
  ['CENTER GAI', 139.6985, 35.6605],
  ['DOGENZAKA', 139.6965, 35.6575],
  ['SHIBUYA 109', 139.6988, 35.6592],
  ['UDAGAWACHO', 139.6975, 35.6625],
  ['JINNAN', 139.6995, 35.6655],
  ['SHOTO', 139.6925, 35.6600],
  ['KAMIYAMACHO', 139.6910, 35.6650],
  ['MIYASHITA PARK', 139.7020, 35.6620],
  ['SHIBUYA HIKARIE', 139.7037, 35.6590],
  ['SHIBUYA STREAM', 139.7025, 35.6555],
  ['SAKURAGAOKA', 139.6995, 35.6550],
  ['SHIBUYA 2-CHOME', 139.7080, 35.6595],
  ['AOYAMA', 139.7135, 35.6630],
  ['OMOTESANDO', 139.7090, 35.6665],
  ['CAT STREET', 139.7050, 35.6650],
  ['JINGUMAE', 139.7060, 35.6690],
  ['TAKESHITA STREET', 139.7040, 35.6715],
  ['HARAJUKU', 139.7027, 35.6702],
  ['YOYOGI PARK', 139.6950, 35.6710],
  ['NHK HALL', 139.6955, 35.6650],
  ['YOYOGI STADIUM', 139.6995, 35.6675],
  ['MEIJI JINGU', 139.6993, 35.6740],
  ['URA-HARAJUKU', 139.7075, 35.6720],
  ['SENDAGAYA', 139.7125, 35.6740],
  ['TOMIGAYA', 139.6900, 35.6690],
  ['HIGASHI', 139.7090, 35.6540],
].map(([n, lon, lat]) => { const [x, z] = toXZ(lon, lat); return { n, x: Math.round(x), z: Math.round(z) }; });

// ---------------------------------------------------------------- doors and street furniture

/** Entry type codes shared with src/map.ts (ENTRY). */
const ENTRY = {
  konbini: 0, shop: 1, department: 2, cafe: 3, restaurant: 4, library: 5, station: 6, hotel: 7, office: 8,
  shrine: 9, karaoke: 10, arcade: 11, museum: 12,
};
/** Which type wins when several apply to one building (earlier wins). */
const ENTRY_RANK = [ENTRY.station, ENTRY.department, ENTRY.hotel, ENTRY.library, ENTRY.museum, ENTRY.arcade, ENTRY.karaoke,
  ENTRY.konbini, ENTRY.cafe, ENTRY.restaurant, ENTRY.shop, ENTRY.shrine, ENTRY.office];
const rankOf = (t) => ENTRY_RANK.indexOf(t);
/** Prop kind codes shared with src/map.ts (PROP). */
const PROP = {
  signal: 0, vending: 1, bench: 2, lamp: 3, pole: 4, busStop: 5, bikes: 6, postbox: 7, phone: 8, bin: 9,
  sign: 10, hydrant: 11, crossing: 12, bollard: 13,
};

/** Entry type from a POI's (or a building's own) tags, or null. */
function entryFromTags(t, isBuilding) {
  const name = t.name ?? '';
  if (t.railway === 'station' || t.public_transport === 'station') return t.station === 'subway' ? null : ENTRY.station;
  const notStation = /police|fire|警察|消防|gas|petrol/i.test(name + (t['name:en'] ?? '')) || t.amenity === 'police' || t.amenity === 'fire_station';
  if (isBuilding && !notStation && (t.building === 'train_station' || /駅$|Station$/i.test(name) || /Station$/i.test(t['name:en'] ?? ''))) return ENTRY.station;
  if (t.shop === 'department_store' || t.shop === 'mall') return ENTRY.department;
  if (t.tourism === 'hotel' || t.tourism === 'hostel' || isBuilding && (t.building === 'hotel' || /hotel|ホテル/i.test(name + (t['name:en'] ?? '')))) return ENTRY.hotel;
  if (t.amenity === 'library') return ENTRY.library;
  if (t.tourism === 'museum' || t.tourism === 'gallery' || isBuilding && t.building === 'museum') return ENTRY.museum;
  if (t.leisure === 'amusement_arcade') return ENTRY.arcade;
  if (t.amenity === 'karaoke_box') return ENTRY.karaoke;
  if (t.shop === 'convenience') return ENTRY.konbini;
  if (t.amenity === 'cafe') return ENTRY.cafe;
  if (/^(restaurant|fast_food|bar|pub)$/.test(t.amenity ?? '')) return ENTRY.restaurant;
  if (t.shop || t.amenity === 'cinema' || t.amenity === 'bank' || isBuilding && t.building === 'retail') return ENTRY.shop;
  if (t.amenity === 'place_of_worship' || isBuilding && (t.building === 'shrine' || t.building === 'temple')) return ENTRY.shrine;
  if (t.office || isBuilding && (t.building === 'office' || t.building === 'commercial')) return ENTRY.office;
  return null;
}

/** A uniform grid of item indices, for "what is near (x, z)". */
function makeGrid(cell) {
  const m = new Map();
  const key = (i, j) => i * 100003 + j;
  return {
    addBox(id, x0, z0, x1, z1) {
      for (let i = Math.floor(x0 / cell); i <= Math.floor(x1 / cell); i++)
        for (let j = Math.floor(z0 / cell); j <= Math.floor(z1 / cell); j++) {
          const k = key(i, j);
          let a = m.get(k);
          if (!a) m.set(k, (a = []));
          a.push(id);
        }
    },
    near(x, z, r) {
      const out = new Set();
      for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++)
        for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) for (const id of m.get(key(i, j)) ?? []) out.add(id);
      return out;
    },
  };
}

/** Distance from (px, pz) to segment a-b, and the nearest point's parameter. */
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const qx = ax + dx * t, qz = az + dz * t;
  return { d: Math.hypot(px - qx, pz - qz), t, qx, qz };
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cdeg = (a) => { let d = Math.round((a * 180 / Math.PI) * 100); if (d <= -18000) d += 36000; return d; };

function buildEntriesAndProps(buildings, meta, rawPlaces, rawFurniture) {
  // --- spatial indices
  const bgrid = makeGrid(40);
  meta.forEach((m, i) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of m.r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    m.box = [x0, z0, x1, z1];
    bgrid.addBox(i, x0, z0, x1, z1);
  });
  const insideBuilding = (x, z, except = -1) => {
    for (const i of bgrid.near(x, z, 0)) {
      if (i === except) continue;
      const b = meta[i].box;
      if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue;
      if (pointInRing(x, z, meta[i].r)) return i;
    }
    return -1;
  };
  const buildingAt = (x, z) => insideBuilding(x, z);

  // Road segments (ground level only), with class, width and an id for the way.
  const segs = [];
  const sgrid = makeGrid(40);
  roadWays.forEach((w, wi) => {
    if (w.elevated) return;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
      const s = { ax, az, bx, bz, cls: w.cls, w: w.w, wi };
      sgrid.addBox(segs.length, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      segs.push(s);
    }
  });
  /** On a drivable carriageway (plus margin)? */
  const onCarriageway = (x, z, margin = 0.3) => {
    for (const si of sgrid.near(x, z, 16)) {
      const s = segs[si];
      if (s.cls > RC.service) continue;
      if (segDist(x, z, s.ax, s.az, s.bx, s.bz).d < s.w / 2 + margin) return true;
    }
    return false;
  };
  /** Nearest drivable road centre point to (x, z) within r. */
  const nearestRoad = (x, z, r, maxCls = RC.service) => {
    let best = null;
    for (const si of sgrid.near(x, z, r)) {
      const s = segs[si];
      if (s.cls > maxCls) continue;
      const q = segDist(x, z, s.ax, s.az, s.bx, s.bz);
      if (q.d <= r && (!best || q.d < best.d)) best = { ...q, s };
    }
    return best;
  };
  const [ex0, ez0] = toXZ(BOUNDS[0], BOUNDS[3]), [ex1, ez1] = toXZ(BOUNDS[2], BOUNDS[1]);
  const inExtent = (x, z) => x > ex0 + 2 && x < ex1 - 2 && z > ez0 + 2 && z < ez1 - 2;

  // --- classify buildings
  const byId = new Map(); // 'way/123' -> building indices
  meta.forEach((m, i) => {
    const k = `${m.type}/${m.id}`;
    if (!byId.has(k)) byId.set(k, []);
    byId.get(k).push(i);
  });
  const cand = new Map(); // building index -> { type, name, poi }
  const offer = (bi, type, tags) => {
    if (type == null) return;
    const name = tags['name:en'] ?? tags.name ?? '';
    const cur = cand.get(bi);
    const pois = (cur?.pois ?? 0) + 1;
    if (!cur || rankOf(type) < rankOf(cur.type) || rankOf(type) === rankOf(cur.type) && !cur.name && name) cand.set(bi, { type, name, pois });
    else cur.pois = pois;
  };
  for (const [i, m] of meta.entries()) {
    // Relations: only their largest ring takes the entry.
    const sib = byId.get(`${m.type}/${m.id}`);
    if (sib.length > 1 && sib.some((j) => meta[j].area > m.area)) continue;
    if (m.tags.location === 'underground' || m.area < 25) continue;
    offer(i, entryFromTags(m.tags, true), m.tags);
  }
  let snapped = 0;
  for (const el of rawPlaces.elements) {
    const t = el.tags ?? {};
    const type = entryFromTags(t, false);
    if (type == null) continue;
    if (t.level && /^-/.test(t.level)) continue; // underground malls
    let targets = byId.get(`${el.type}/${el.id}`);
    if (!targets) {
      const lon = el.lon ?? el.center?.lon, lat = el.lat ?? el.center?.lat;
      if (lon == null) continue;
      const [x, z] = toXZ(lon, lat);
      let bi = buildingAt(x, z);
      if (bi < 0) {
        // A node just outside a footprint: snap within 6 m.
        let bd = 6;
        for (const j of bgrid.near(x, z, 6)) {
          const r = meta[j].r;
          for (let k = 0; k < r.length; k++) {
            const [ax, az] = r[k], [bx, bz] = r[(k + 1) % r.length];
            const d = segDist(x, z, ax, az, bx, bz).d;
            if (d < bd) { bd = d; bi = j; }
          }
        }
        if (bi >= 0) snapped++;
      }
      if (bi < 0) continue;
      // A station node inside a small shop is a subway entrance's neighbour, not the station.
      if (type === ENTRY.station && meta[bi].area < 400) continue;
      targets = [bi];
    }
    const big = targets.reduce((a, b) => (meta[b].area > meta[a].area ? b : a));
    if (meta[big].tags.location === 'underground' || meta[big].area < 25) continue;
    offer(big, type, t);
  }
  console.log(`entry candidates: ${cand.size} (${snapped} POIs snapped to a nearby footprint)`);

  // --- door placement
  const STREET_PENALTY = (cls) => (cls <= RC.minor ? 0 : cls === RC.service ? 6 : cls === RC.foot ? 10 : 99);
  function placeDoor(bi) {
    const r = meta[bi].r;
    const opts = [];
    for (let k = 0; k < r.length; k++) {
      const [ax, az] = r[k], [bx, bz] = r[(k + 1) % r.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1.6) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      let nx = tz, nz = -tx;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (pointInRing(mx + nx * 0.3, mz + nz * 0.3, r)) { nx = -nx; nz = -nz; }
      // Nearest street in front of this edge.
      let best = null;
      for (const si of sgrid.near(mx, mz, 45)) {
        const s = segs[si];
        const pen = STREET_PENALTY(s.cls);
        if (pen >= 99) continue;
        const q = segDist(mx, mz, s.ax, s.az, s.bx, s.bz);
        if (q.d > 45) continue;
        const front = ((q.qx - mx) * nx + (q.qz - mz) * nz) / Math.max(q.d, 1e-6);
        if (front < 0.35) continue;
        const score = q.d / front + pen - Math.min(len, 12) * 0.3 + (s.cls <= RC.tertiary ? -3 : 0);
        if (!best || score < best.score) best = { score, q, s };
      }
      if (!best) continue;
      // The point on the edge nearest the street, kept off the corners.
      const proj = (best.q.qx - ax) * tx + (best.q.qz - az) * tz;
      const along = Math.max(Math.min(0.8, len / 2), Math.min(len - Math.min(0.8, len / 2), proj));
      const dx = ax + tx * along + nx * 0.2, dz = az + tz * along + nz * 0.2;
      opts.push({ score: best.score, x: dx, z: dz, nx, nz, cls: best.s.cls, ax, az, tx, tz, len, along });
    }
    opts.sort((a, b) => a.score - b.score);
    for (const o of opts) {
      if (insideBuilding(o.x, o.z, bi) >= 0 || insideBuilding(o.x + o.nx * 1, o.z + o.nz * 1, bi) >= 0) continue;
      if (onCarriageway(o.x, o.z, 0)) continue;
      return o;
    }
    return null;
  }

  const placed = [];
  for (const [bi, c] of cand) {
    const door = placeDoor(bi);
    if (!door) continue;
    placed.push({ bi, ...c, door });
  }
  // Keep the district's landmarks, cap the long tail: offices to ~80, shops and food to the
  // ones on bigger streets, named, or with several POIs inside.
  const score = (p) => -p.door.cls * 2 + (p.name ? 3 : 0) + Math.min(p.pois, 6) + Math.log10(meta[p.bi].area) + hash(meta[p.bi].id) * 0.5;
  const CAPS = { [ENTRY.office]: 70, [ENTRY.shop]: 80, [ENTRY.restaurant]: 60, [ENTRY.cafe]: 35, [ENTRY.hotel]: 55, [ENTRY.konbini]: 100, [ENTRY.shrine]: 35 };
  const keep = [];
  for (let type = 0; type <= 12; type++) {
    const list = placed.filter((p) => p.type === type).sort((a, b) => score(b) - score(a));
    const cap = CAPS[type] ?? Infinity;
    if (list.length <= cap) { keep.push(...list); continue; }
    // Spread them out: first pass skips anything within 35 m of one already kept.
    const got = [], rest = [];
    for (const p of list) {
      if (got.length >= cap) break;
      if (got.some((g) => Math.hypot(g.door.x - p.door.x, g.door.z - p.door.z) < 35)) rest.push(p);
      else got.push(p);
    }
    keep.push(...got, ...rest.slice(0, cap - got.length));
  }
  const counts = {};
  const NAMES = Object.keys(ENTRY);
  for (const p of keep) {
    const d = p.door;
    buildings[p.bi].e = [p.type, dm(d.x), dm(d.z), cdeg(Math.atan2(d.nz, d.nx)), String(p.name).slice(0, 48)];
    counts[NAMES[p.type]] = (counts[NAMES[p.type]] ?? 0) + 1;
  }
  console.log(`entries: ${keep.length} of ${placed.length} placed`, counts);

  // --- props
  const props = [];
  const pgrid = makeGrid(10);
  const pcount = new Array(14).fill(0);
  /** Adds a prop unless it is inside a building, on a carriageway, or crowding another of its kind. */
  function addProp(kind, x, z, angle, { gap = 1.2, sameGap = 0, road = true } = {}) {
    if (!inExtent(x, z)) return false;
    if (insideBuilding(x, z) >= 0) return false;
    if (road && onCarriageway(x, z)) return false;
    const r = Math.max(gap, sameGap);
    for (const pi of pgrid.near(x, z, r)) {
      const p = props[pi];
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < gap || p.kind === kind && d < sameGap) return false;
    }
    pgrid.addBox(props.length, x, z, x, z);
    props.push({ kind, x, z, a: angle });
    pcount[kind]++;
    return true;
  }
  /** Faces (x, z) toward the nearest road; returns [angle, road hit]. */
  const faceRoad = (x, z, r = 25) => {
    const q = nearestRoad(x, z, r);
    return q ? [Math.atan2(q.qz - z, q.qx - x), q] : [hash(Math.round(x * 7 + z * 13)) * Math.PI * 2 - Math.PI, null];
  };
  /** Pushes a point that sits on a carriageway out to its kerb. */
  const toKerb = (x, z, extra = 1.2) => {
    const q = nearestRoad(x, z, 16);
    if (!q || q.d >= q.s.w / 2 + 0.3) return [x, z];
    let ox = x - q.qx, oz = z - q.qz;
    let l = Math.hypot(ox, oz);
    if (l < 0.05) { const dx = q.s.bx - q.s.ax, dz = q.s.bz - q.s.az, L = Math.hypot(dx, dz) || 1; ox = -dz / L; oz = dx / L; l = 1; }
    return [q.qx + (ox / l) * (q.s.w / 2 + extra), q.qz + (oz / l) * (q.s.w / 2 + extra)];
  };

  // Junction graph: drivable, ground-level ways per OSM node.
  const nodeWays = new Map(); // node id -> [{ wi, i }]
  const nodePos = new Map();
  roadWays.forEach((w, wi) => {
    if (w.elevated || w.cls > RC.service) return;
    w.nodes.forEach((id, i) => {
      if (!nodeWays.has(id)) nodeWays.set(id, []);
      nodeWays.get(id).push({ wi, i });
      nodePos.set(id, w.pts[i]);
    });
  });
  /** Unit direction leaving the node along way wi from index i, stepping `step` (+1/-1), measured ~8 m out. */
  function approachDir(wi, i, step) {
    const p = roadWays[wi].pts;
    const [x0, z0] = p[i];
    let j = i + step;
    while (j >= 0 && j < p.length) {
      if (Math.hypot(p[j][0] - x0, p[j][1] - z0) >= 8 || j === 0 || j === p.length - 1) break;
      j += step;
    }
    if (j < 0 || j >= p.length) return null;
    const dx = p[j][0] - x0, dz = p[j][1] - z0, l = Math.hypot(dx, dz);
    return l < 0.5 ? null : [dx / l, dz / l];
  }
  function approaches(id, maxCls = RC.service) {
    const out = [];
    for (const { wi, i } of nodeWays.get(id) ?? []) {
      const w = roadWays[wi];
      if (w.cls > maxCls) continue;
      for (const step of [-1, 1]) {
        if (i + step < 0 || i + step >= w.pts.length) continue;
        // Traffic arrives at the node from i+step; on a one-way it only does if it flows toward i.
        if (w.oneway === 1 && step === 1 || w.oneway === -1 && step === -1) continue;
        const d = approachDir(wi, i, step);
        if (d) out.push({ d, w });
      }
    }
    return out;
  }

  // 1. Traffic signals: OSM signal nodes on roads, plus junctions of three or more tertiary+ approaches.
  const furn = rawFurniture.elements;
  const signalNodes = new Set();
  for (const el of furn) if (el.type === 'node' && el.tags?.highway === 'traffic_signals' && nodeWays.has(el.id)) signalNodes.add(el.id);
  let junctions = 0;
  for (const [id, list] of nodeWays) {
    const major = approaches(id, RC.tertiary);
    const ways = new Set(list.filter((l) => roadWays[l.wi].cls <= RC.tertiary).map((l) => l.wi));
    const all = list.reduce((n, l) => n + (l.i > 0) + (l.i < roadWays[l.wi].pts.length - 1), 0);
    if (ways.size >= 2 && all >= 3 && major.length >= 2) { signalNodes.add(id); junctions++; }
  }
  for (const id of signalNodes) {
    const [x, z] = nodePos.get(id);
    const list = approaches(id, RC.minor);
    const maxW = Math.max(...(nodeWays.get(id) ?? []).map((l) => roadWays[l.wi].w));
    for (const { d, w } of list) {
      // Driver comes in heading -d; Japan drives on the left, so their left kerb is (-dz, dx).
      const lx = -d[1], lz = d[0];
      const back = maxW / 2 + 2.5;
      for (const extra of [1.2, 2.2]) {
        const px = x + d[0] * back + lx * (w.w / 2 + extra), pz = z + d[1] * back + lz * (w.w / 2 + extra);
        if (addProp(PROP.signal, px, pz, Math.atan2(d[1], d[0]), { gap: 1, sameGap: 4 })) break;
      }
    }
  }

  // 2. OSM street furniture where mapped.
  const OSM_KIND = (t) =>
    t.highway === 'street_lamp' ? PROP.lamp : t.highway === 'bus_stop' ? PROP.busStop : t.amenity === 'vending_machine' ? PROP.vending
      : t.amenity === 'bench' ? PROP.bench : t.amenity === 'bicycle_parking' ? PROP.bikes : t.amenity === 'post_box' ? PROP.postbox
        : t.amenity === 'telephone' ? PROP.phone : t.amenity === 'waste_basket' ? PROP.bin : t.emergency === 'fire_hydrant' ? PROP.hydrant
          : t.power === 'pole' ? PROP.pole : t.barrier === 'bollard' ? PROP.bollard : t.highway === 'crossing' ? PROP.crossing : null;
  for (const el of furn) {
    const t = el.tags ?? {};
    const kind = OSM_KIND(t);
    if (kind == null || t.level?.startsWith('-') || t.location === 'underground' || t.indoor === 'yes') continue;
    const lon = el.lon ?? el.center?.lon, lat = el.lat ?? el.center?.lat;
    if (lon == null) continue;
    let [x, z] = toXZ(lon, lat);
    if (kind === PROP.crossing) {
      // A crossing is a road marking: keep it on the road node, angled along the road.
      if (!nodeWays.has(el.id)) continue;
      const ap = approaches(el.id, RC.service).concat();
      const { wi, i } = nodeWays.get(el.id)[0];
      const d = approachDir(wi, i, i + 1 < roadWays[wi].pts.length ? 1 : -1) ?? ap[0]?.d;
      if (!d) continue;
      addProp(kind, x, z, Math.atan2(d[1], d[0]), { gap: 0.5, sameGap: 3, road: false });
      continue;
    }
    if (kind === PROP.bollard) { addProp(kind, x, z, faceRoad(x, z)[0], { gap: 0.5, road: false }); continue; }
    [x, z] = toXZ(lon, lat);
    if (onCarriageway(x, z)) [x, z] = toKerb(x, z, kind === PROP.busStop ? 1.6 : 1.0);
    let ok = addProp(kind, x, z, faceRoad(x, z)[0], { gap: 0.8 });
    if (!ok && insideBuilding(x, z) >= 0) {
      // Mapped against a wall: nudge it toward the street.
      const q = nearestRoad(x, z, 30);
      if (q) {
        const l = q.d || 1;
        for (const s of [1.5, 3, 4.5]) {
          const px = x + ((q.qx - x) / l) * s, pz = z + ((q.qz - z) / l) * s;
          if ((ok = addProp(kind, px, pz, Math.atan2(q.qz - pz, q.qx - px), { gap: 0.8 }))) break;
        }
      }
    }
  }
  const osmCounts = pcount.slice(); // (signals already include the junction rule)

  // Walks a road way, calling fn(x, z, nx, nz, tx, tz) every `step` metres (n = the way's left normal).
  function walk(w, step, offset0, fn) {
    let carry = offset0;
    for (let i = 0; i + 1 < w.pts.length; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1e-3) continue;
      const tx = (bx - ax) / len, tz = (bz - az) / len;
      let s = carry;
      while (s < len) { fn(ax + tx * s, az + tz * s, tz, -tx, tx, tz); s += step; }
      carry = s - len;
    }
  }
  const rnd = mulberry(0x5157);

  // 3. Street lamps: both kerbs of primary..tertiary roads, every ~25 m.
  for (const w of roadWays) {
    if (w.elevated || w.cls < RC.primary || w.cls > RC.tertiary) continue;
    walk(w, 25, 6 + hash(w.id) * 12, (x, z, nx, nz) => {
      for (const side of [1, -1]) {
        const off = w.w / 2 + 1.5;
        const px = x + nx * side * off, pz = z + nz * side * off;
        addProp(PROP.lamp, px, pz, Math.atan2(-nz * side, -nx * side), { gap: 1.2, sameGap: 10 });
      }
    });
  }
  // 4. Utility poles: one side of minor streets, every ~30 m (the side flips per street).
  for (const w of roadWays) {
    if (w.elevated || w.cls !== RC.minor) continue;
    const side = hash(w.id + 7) < 0.5 ? 1 : -1;
    walk(w, 30, 4 + hash(w.id + 3) * 20, (x, z, nx, nz) => {
      for (const sd of [side, -side]) {
        const off = w.w / 2 + 0.5;
        const px = x + nx * sd * off, pz = z + nz * sd * off;
        if (addProp(PROP.pole, px, pz, Math.atan2(-nz * sd, -nx * sd), { gap: 1.2, sameGap: 12 })) break;
      }
    });
  }
  // 5. Hydrants: one side of tertiary+ roads, every ~110 m.
  for (const w of roadWays) {
    if (w.elevated || w.cls < RC.primary || w.cls > RC.tertiary) continue;
    walk(w, 110, 30 + hash(w.id + 11) * 60, (x, z, nx, nz) => {
      const sd = hash(Math.round(x * 3 + z)) < 0.5 ? 1 : -1, off = w.w / 2 + 0.9;
      addProp(PROP.hydrant, x + nx * sd * off, z + nz * sd * off, Math.atan2(-nz * sd, -nx * sd), { gap: 1, sameGap: 40 });
    });
  }
  // 6. Bus stops: where OSM has none within ~300 m along primary/secondary roads.
  for (const w of roadWays) {
    if (w.elevated || w.cls < RC.primary || w.cls > RC.secondary) continue;
    walk(w, 260, 80 + hash(w.id + 5) * 120, (x, z, nx, nz) => {
      const off = w.w / 2 + 1.6;
      addProp(PROP.busStop, x + nx * off, z + nz * off, Math.atan2(-nz, -nx), { gap: 1.5, sameGap: 220 });
    });
  }

  // Wall-side spots: in front of a building edge facing a street, `out` metres off the wall.
  function wallSpot(o, along, out) {
    return [o.ax + o.tx * along + o.nx * out, o.az + o.tz * along + o.nz * out];
  }
  const doorOf = new Map(keep.map((p) => [p.bi, p.door]));

  // 7. Vending machines: pairs against walls facing the street; always beside konbini.
  let pairs = 0;
  const vendPair = (o, along, withBin) => {
    const ang = Math.atan2(o.nz, o.nx);
    const a = wallSpot(o, along, 0.55), b = wallSpot(o, along + 1.0, 0.55);
    if (along < 0.5 || along + 1.5 > o.len) return false;
    if (!addProp(PROP.vending, a[0], a[1], ang, { gap: 0.9, sameGap: 0.9 })) return false;
    addProp(PROP.vending, b[0], b[1], ang, { gap: 0.9, sameGap: 0.9 });
    if (withBin) { const c = wallSpot(o, along + 1.9, 0.45); addProp(PROP.bin, c[0], c[1], ang, { gap: 0.6 }); }
    pairs++;
    return true;
  };
  for (const p of keep) {
    if (p.type !== ENTRY.konbini) continue;
    const o = p.door;
    if (!vendPair(o, o.along + 1.6, true)) vendPair(o, o.along - 3.0, true);
    const c = wallSpot(o, o.along - 1.4, 0.5);
    addProp(PROP.bin, c[0], c[1], Math.atan2(o.nz, o.nx), { gap: 0.6 });
  }
  const order = meta.map((_, i) => i).sort((a, b) => hash(meta[a].id + 99) - hash(meta[b].id + 99));
  for (const bi of order) {
    if (pairs >= 170) break;
    const m = meta[bi];
    if (m.area < 40 || m.area > 3000 || rnd() > 0.35) continue;
    const o = doorOf.get(bi) ?? placeDoor(bi);
    if (!o || o.cls > RC.minor || o.len < 4) continue;
    const along = o.along > o.len / 2 ? Math.max(0.6, o.along - 3) : Math.min(o.len - 2, o.along + 1.5);
    vendPair(o, along, rnd() < 0.4);
  }

  // 8. Bicycle parking, phones and bins around the stations; bollards where footpaths meet roads.
  const stations = keep.filter((p) => p.type === ENTRY.station);
  for (const st of stations) {
    const { cx, cz } = meta[st.bi];
    const big = meta[st.bi].area > 3000;
    let n = 0;
    for (let k = 0; k < 80 && n < (big ? 14 : 6); k++) {
      const a = rnd() * Math.PI * 2, d = 25 + rnd() * (big ? 110 : 50);
      let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const q = nearestRoad(x, z, 30, RC.minor);
      if (!q) continue;
      // Onto the sidewalk of that road.
      const ox = x - q.qx, oz = z - q.qz, l = Math.hypot(ox, oz) || 1;
      x = q.qx + (ox / l) * (q.s.w / 2 + 2); z = q.qz + (oz / l) * (q.s.w / 2 + 2);
      if (addProp(PROP.bikes, x, z, Math.atan2(-oz, -ox), { gap: 2, sameGap: 10 })) {
        n++;
        if (rnd() < 0.3) addProp(PROP.bin, x + (oz / l) * 2.5, z - (ox / l) * 2.5, Math.atan2(-oz, -ox), { gap: 0.8 });
      }
    }
    const o = st.door;
    for (const s of [-4, 4]) {
      const c = wallSpot(o, o.along + s, 1.2);
      addProp(PROP.phone, c[0], c[1], Math.atan2(o.nz, o.nx), { gap: 1, sameGap: 3 });
    }
    const c = wallSpot(o, o.along + 6.5, 1.5);
    addProp(PROP.postbox, c[0], c[1], Math.atan2(o.nz, o.nx), { gap: 1, sameGap: 20 });
  }
  // Bollards: three across each footpath/pedestrian street where it opens onto a drivable road.
  const footEnds = new Map();
  for (const w of roadWays) {
    if (w.elevated || w.cls !== RC.foot || !/^(pedestrian|footway)$/.test(w.hw)) continue;
    for (const [i, s] of [[0, 1], [w.pts.length - 1, -1]]) if (nodeWays.has(w.nodes[i])) footEnds.set(`${w.id}/${i}`, { w, i, s });
  }
  for (const { w, i, s } of footEnds.values()) {
    if (hash(w.id + i) > 0.6) continue;
    const d = approachDir(roadWays.indexOf(w), i, s);
    if (!d) continue;
    const road = nodeWays.get(w.nodes[i]).map((l) => roadWays[l.wi]).reduce((a, b) => (a.w > b.w ? a : b));
    const [x, z] = w.pts[i];
    const bx = x + d[0] * (road.w / 2 + 1.0), bz = z + d[1] * (road.w / 2 + 1.0);
    const span = Math.min(w.w, 3) / 2;
    for (const k of [-1, 0, 1]) addProp(PROP.bollard, bx - d[1] * k * span, bz + d[0] * k * span, Math.atan2(-d[1], -d[0]), { gap: 0.6 });
  }
  // Postboxes, benches and bins: sparse along tertiary+ kerbs where OSM is thin.
  for (const w of roadWays) {
    if (w.elevated || w.cls < RC.primary || w.cls > RC.tertiary) continue;
    walk(w, 140, 50 + hash(w.id + 21) * 80, (x, z, nx, nz) => {
      const sd = hash(Math.round(x + z * 5)) < 0.5 ? 1 : -1, off = w.w / 2 + 1.8;
      const px = x + nx * sd * off, pz = z + nz * sd * off, ang = Math.atan2(-nz * sd, -nx * sd);
      const r = rnd();
      addProp(r < 0.3 ? PROP.postbox : r < 0.6 ? PROP.bench : PROP.bin, px, pz, ang, { gap: 1.2, sameGap: 60 });
    });
  }
  // Street-name signs at a share of junctions.
  for (const [id] of nodeWays) {
    const ap = approaches(id, RC.minor);
    if (ap.length < 3 || hash(id) > 0.25) continue;
    const [x, z] = nodePos.get(id);
    const { d, w } = ap[0];
    const lx = d[1], lz = -d[0];
    addProp(PROP.sign, x + d[0] * (w.w / 2 + 3) + lx * (w.w / 2 + 1), z + d[1] * (w.w / 2 + 3) + lz * (w.w / 2 + 1), Math.atan2(d[1], d[0]), { gap: 1, sameGap: 20 });
  }

  const PN = Object.keys(PROP);
  console.log(`signals: ${signalNodes.size} signalised nodes (${junctions} from junction rule)`);
  console.log(`props: ${props.length}`, Object.fromEntries(PN.map((k, i) => [k, `${pcount[i]} (osm ${osmCounts[i]})`])));
  // Nothing solid-looking stands in a lane: cars would drive through it. Crossings are paint.
  const clear = props.filter((p) => p.kind === PROP.crossing || !onCarriageway(p.x, p.z, -0.2));
  console.log(`props in a lane dropped: ${props.length - clear.length}`);
  return clear.flatMap((p) => [p.kind, dm(p.x), dm(p.z), cdeg(p.a)]);
}

// ---------------------------------------------------------------- the edge of the district

/**
 * Makes the playable district a clean rectangle (map.extent) that sits on top of the surrounding city:
 *  - roads are cut exactly at the border; each cut is a gate (map.gates: flat [x dm, z dm, side, width dm,
 *    class], side 0 east, 1 west, 2 south, 3 north) where the game puts a road-closed barricade,
 *  - areas are clipped to the rectangle, rivers / rail / trees / props / platforms outside it dropped,
 *  - buildings whose centre is outside are flagged `o` (drawn dimmed, never entered),
 *  - map.scenery holds the city around it (buildings, streets, railways), drawn dimmed out of bounds.
 * The elevated expressway and viaducts are left whole: they fly over the border.
 */
function clipToPlayArea(map, sceneryRaw, mainIds) {
  const [X0, Z0, X1, Z1] = map.extent;
  const IN = (x, z) => x > X0 && x < X1 && z > Z0 && z < Z1;
  /** Where the segment from a (inside) to b (outside) leaves the rectangle, and which side. */
  const exit = (ax, az, bx, bz) => {
    let t = 1, side = 0;
    const tryT = (u, sd) => { if (u >= 0 && u < t) { t = u; side = sd; } };
    if (bx > X1) tryT((X1 - ax) / (bx - ax), 0);
    if (bx < X0) tryT((X0 - ax) / (bx - ax), 1);
    if (bz > Z1) tryT((Z1 - az) / (bz - az), 2);
    if (bz < Z0) tryT((Z0 - az) / (bz - az), 3);
    return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, side };
  };
  /** Splits a polyline (metres) into runs inside and outside the rectangle. */
  const split = (pts) => {
    const ins = [], outs = [];
    let cur = [pts[0]], cin = IN(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const a = cur[cur.length - 1], b = pts[i], bin = IN(b[0], b[1]);
      if (bin === cin) { cur.push(b); continue; }
      const h = cin ? exit(a[0], a[1], b[0], b[1]) : exit(b[0], b[1], a[0], a[1]);
      cur.push([h.x, h.z]);
      (cin ? ins : outs).push(cur);
      cur = [[h.x, h.z], b]; cin = bin;
    }
    (cin ? ins : outs).push(cur);
    return { ins: ins.filter((r) => r.length > 1), outs: outs.filter((r) => r.length > 1) };
  };
  const un = (f) => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i] / 10, f[i + 1] / 10]); return o; };
  const centre = (r) => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length];

  // Roads: cut at the border, a new vertex and a gate where each one crosses.
  const V = map.verts, P = (v) => [V[v * 2] / 10, V[v * 2 + 1] / 10];
  const roads = [], gates = [];
  for (const r of map.roads) {
    if (r.e) { roads.push(r); continue; }
    let run = [r.v[0]], cin = IN(...P(r.v[0]));
    const flush = () => { if (cin && run.length > 1) roads.push({ ...r, v: run }); };
    for (let i = 1; i < r.v.length; i++) {
      const a = P(run[run.length - 1]), bv = r.v[i], b = P(bv), bin = IN(b[0], b[1]);
      if (bin === cin) { run.push(bv); continue; }
      const h = cin ? exit(a[0], a[1], b[0], b[1]) : exit(b[0], b[1], a[0], a[1]);
      V.push(dm(h.x), dm(h.z));
      const hv = V.length / 2 - 1;
      run.push(hv); flush();
      gates.push(dm(h.x), dm(h.z), h.side, r.w, r.c);
      run = [hv, bv]; cin = bin;
    }
    flush();
  }
  console.log(`border: roads ${map.roads.length} -> ${roads.length} inside, ${gates.length / 5} gates`);
  map.roads = roads;
  map.gates = gates;

  // Ground areas: clipped to the rectangle (Sutherland-Hodgman against its four sides).
  const clipPoly = (poly) => {
    const sides = [[(p) => p[0] >= X0, (a, b) => [X0, a[1] + (b[1] - a[1]) * (X0 - a[0]) / (b[0] - a[0])]],
      [(p) => p[0] <= X1, (a, b) => [X1, a[1] + (b[1] - a[1]) * (X1 - a[0]) / (b[0] - a[0])]],
      [(p) => p[1] >= Z0, (a, b) => [a[0] + (b[0] - a[0]) * (Z0 - a[1]) / (b[1] - a[1]), Z0]],
      [(p) => p[1] <= Z1, (a, b) => [a[0] + (b[0] - a[0]) * (Z1 - a[1]) / (b[1] - a[1]), Z1]]];
    let out = poly;
    for (const [ok, cut] of sides) {
      const inp = out; out = [];
      for (let i = 0; i < inp.length; i++) {
        const a = inp[(i + inp.length - 1) % inp.length], b = inp[i];
        if (ok(b)) { if (!ok(a)) out.push(cut(a, b)); out.push(b); } else if (ok(a)) out.push(cut(a, b));
      }
      if (!out.length) return null;
    }
    return out.length >= 3 ? out : null;
  };
  map.areas = map.areas.flatMap((a) => {
    const c = clipPoly(un(a.p));
    return c && Math.abs(ringArea(c)) > 30 ? [{ ...a, p: flat(c) }] : [];
  });
  map.rivers = map.rivers.flatMap((r) => split(un(r.p)).ins.map((q) => ({ ...r, p: flat(q) })));
  map.rail = map.rail.flatMap((r) => (r.e ? [r] : split(un(r.p)).ins.map((q) => ({ ...r, p: flat(q) }))));
  map.platforms = map.platforms.filter((p) => IN(...centre(un(p))));
  const trees = [];
  for (let i = 0; i + 1 < map.trees.length; i += 2) if (IN(map.trees[i] / 10, map.trees[i + 1] / 10)) trees.push(map.trees[i], map.trees[i + 1]);
  map.trees = trees;
  const props = [];
  for (let i = 0; i + 3 < map.props.length; i += 4) if (IN(map.props[i + 1] / 10, map.props[i + 2] / 10)) props.push(...map.props.slice(i, i + 4));
  map.props = props;
  let flagged = 0;
  for (const b of map.buildings) if (!IN(...centre(un(b.p)))) { b.o = 1; flagged++; }

  // Scenery: the city around the district, outside the rectangle only.
  const sb = [], sr = [], srl = [];
  for (const el of sceneryRaw.elements) {
    const t = el.tags ?? {};
    if (!el.geometry || t.tunnel === 'yes' || t.layer?.startsWith('-') || t.location === 'underground') continue;
    if (t.building) {
      if (mainIds.has(el.id) || t.building === 'roof') continue;
      const r = cleanRing(geomXZ(el.geometry), 0.8);
      if (!r || Math.abs(ringArea(r)) < 40 || IN(...centre(r))) continue;
      const lv = parseFloat(t['building:levels']);
      const h = parseMetres(t.height) ?? (lv > 0 && lv < 90 ? lv * 3.4 + 1 : 6 + hash(el.id) * (Math.abs(ringArea(r)) > 600 ? 30 : 12));
      sb.push({ p: flat(r), h: dm(h) });
    } else if (t.highway) {
      const spec = ROAD[t.highway];
      if (!spec || t.bridge === 'yes' && spec[0] <= RC.trunk) continue;
      for (const q of split(simplify(geomXZ(el.geometry), 0.5)).outs) sr.push({ p: flat(q), w: dm(spec[1]), c: spec[0] });
    } else if (t.railway === 'rail') {
      if (t.service) continue;
      for (const q of split(simplify(geomXZ(el.geometry), 0.5)).outs) srl.push(flat(q));
    }
  }
  map.scenery = { b: sb, r: sr, rl: srl };
  console.log(`border: ${flagged} edge buildings flagged; scenery ${sb.length} buildings, ${sr.length} streets, ${srl.length} rail lines`);
}

// ---------------------------------------------------------------- main

await mkdir(RAW, { recursive: true });
const raw = {};
for (const [name, q] of Object.entries(QUERIES)) raw[name] = await overpass(name, q);

const [w, n] = toXZ(BOUNDS[0], BOUNDS[3]);
const [e, s] = toXZ(BOUNDS[2], BOUNDS[1]);
const built = await buildBuildings(raw.buildings);
const roadsOut = buildRoads(raw.highways);
const { buildings, meta } = liftOverRoads(built.buildings, built.meta);
narrowAlleys(roadsOut.roads, meta);
const props = buildEntriesAndProps(buildings, meta, raw.places, raw.furniture);
const map = {
  v: 1,
  attribution: 'Map data (c) OpenStreetMap contributors, ODbL',
  origin: ORIGIN,
  /** Playable area in metres: [minX, minZ, maxX, maxZ]. */
  extent: [Math.floor(w), Math.floor(n), Math.ceil(e), Math.ceil(s)],
  buildings,
  ...roadsOut,
  ...buildAreas(raw.areas),
  ...buildRail(raw.rail),
  trees: buildTrees(raw.trees),
  pois: buildPois(raw.pois),
  districts: DISTRICTS,
  props,
};
clipToPlayArea(map, raw.scenery, new Set(meta.map((m) => m.id)));
await mkdir(dirname(OUT), { recursive: true });
const text = JSON.stringify(map);
await writeFile(OUT, text);
console.log(`wrote ${OUT} ${(text.length / 1e6).toFixed(2)} MB, extent ${map.extent.join(' ')}`);

// Traces New York's lost els along today's OSM street centre lines and writes scripts/cities/new-york.els.mjs.
// node scripts/cities/new-york.els-build.mjs  (fetches data/raw/new-york/el-streets.json from Overpass once)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
const CACHE = `${ROOT}/data/raw/new-york/el-streets.json`;
const NAMES = [
  'Battery Place', 'Greenwich Street', 'Gansevoort Street', '9th Avenue', 'Columbus Avenue', 'Cathedral Parkway', 'West 110th Street',
  'Frederick Douglass Boulevard', 'West 155th Street', 'Trinity Place', 'Church Street', 'Murray Street', 'West Broadway', 'West 3rd Street',
  '6th Avenue', 'Avenue of the Americas', 'West 53rd Street', 'Pearl Street', 'State Street', 'Bowery', 'Park Row', 'Saint James Place',
  '3rd Avenue', 'Division Street', 'Allen Street', '1st Avenue', 'East 23rd Street', '2nd Avenue', 'Third Avenue Bridge', 'Webster Avenue',
  'Fulton Street', 'Old Fulton Street', 'Cadman Plaza West', 'Sands Street', 'Myrtle Avenue', 'Lexington Avenue', 'Hudson Avenue', 'Park Avenue',
  'Grand Avenue', 'Flatbush Avenue', '5th Avenue', 'Brooklyn Bridge', 'Queensboro Bridge', 'Ed Koch Queensboro Bridge', 'York Street', 'Adams Street',
  'Water Street', 'Front Street', 'Whitehall Street', 'South Street', 'Coenties Slip', 'Third Avenue', 'Fulton Mall',
];
const box = [40.62, -74.03, 40.885, -73.86];

if (!existsSync(CACHE)) {
  const q = `[out:json][timeout:180];way["highway"]["name"~"^(${NAMES.join('|')})$"](${box.join(',')});out tags geom;`;
  for (let i = 0; i < 20; i++) {
    const api = i % 3 === 2 ? 'https://maps.mail.ru/osm/tools/overpass/api/interpreter' : 'https://overpass-api.de/api/interpreter';
    const res = await fetch(api, { method: 'POST', headers: { 'User-Agent': 'timelines-build', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) });
    if (res.ok) {
      const t = await res.text();
      const j = JSON.parse(t);
      if (j.elements?.length) { writeFileSync(CACHE, t); console.log('fetched', j.elements.length); break; }
    }
    console.log('retry', res.status);
    await new Promise((r) => setTimeout(r, 20000));
  }
}
const data = JSON.parse(readFileSync(CACHE, 'utf8'));
const M_LON = 111320 * Math.cos((40.706 * Math.PI) / 180), M_LAT = 110950;
const toM = ([x, y]) => [x * M_LON, y * M_LAT];
const byName = new Map();
for (const e of data.elements) {
  if (/^(footway|cycleway|service|steps|path|busway|primary_link|secondary_link)$/.test(e.tags.highway)) continue;
  const n = e.tags.name;
  if (!byName.has(n)) byName.set(n, []);
  byName.get(n).push(e.geometry.map((p) => [p.lon, p.lat]));
}
/** Nearest point on a polyline set: {piece, i (segment), t, p, d}. */
function nearest(pieces, q) {
  const [qx, qy] = toM(q);
  let best = null;
  pieces.forEach((pc, k) => {
    for (let i = 1; i < pc.length; i++) {
      const [ax, ay] = toM(pc[i - 1]), [bx, by] = toM(pc[i]);
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / L)) : 0;
      const d = Math.hypot(ax + t * dx - qx, ay + t * dy - qy);
      if (!best || d < best.d) best = { k, i, t, d, p: [pc[i - 1][0] + t * (pc[i][0] - pc[i - 1][0]), pc[i - 1][1] + t * (pc[i][1] - pc[i - 1][1])] };
    }
  });
  return best;
}
/** Pieces of a street joined end to end (dual carriageways give two; we take the chain nearest the run). */
function chains(name) {
  const pcs = byName.get(name);
  if (!pcs) throw new Error(`no street ${name}`);
  const key = (p) => p[0].toFixed(6) + ',' + p[1].toFixed(6);
  const left = pcs.map((p) => [...p]);
  const out = [];
  while (left.length) {
    let c = left.pop();
    for (let grew = true; grew;) {
      grew = false;
      for (let i = 0; i < left.length; i++) {
        const p = left[i];
        if (key(p[0]) === key(c[c.length - 1])) c = c.concat(p.slice(1));
        else if (key(p[p.length - 1]) === key(c[c.length - 1])) c = c.concat([...p].reverse().slice(1));
        else if (key(p[p.length - 1]) === key(c[0])) c = p.slice(0, -1).concat(c);
        else if (key(p[0]) === key(c[0])) c = [...p].reverse().slice(0, -1).concat(c);
        else continue;
        left.splice(i, 1); grew = true; break;
      }
    }
    out.push(c);
  }
  return out;
}
/** The street between two points near it, following its centre line (hopping across gaps between pieces). */
function along(name, a, b) {
  const cs = chains(name);
  const [bx, by] = toM(b);
  const db = (p) => { const [x, y] = toM(p); return Math.hypot(x - bx, y - by); };
  let cur = nearest(cs, a);
  if (cur.d > 120) console.warn(`  ${name}: start ${cur.d.toFixed(0)} m off the street`);
  const out = [cur.p];
  const used = new Set();
  for (let hop = 0; hop < 300; hop++) {
    used.add(cur.k);
    const c = cs[cur.k];
    const nb = nearest([c], b);
    const fwd = nb.d < 260 ? nb.i + nb.t >= cur.i + cur.t : db(c[c.length - 1]) < db(c[0]);
    // walk this chain towards b
    if (nb.d < 260) {
      if (fwd) for (let i = cur.i; i < nb.i; i++) out.push(c[i]);
      else for (let i = cur.i - 1; i >= nb.i; i--) out.push(c[i]);
      out.push(nb.p);
      return out;
    }
    if (fwd) for (let i = cur.i; i < c.length; i++) out.push(c[i]);
    else for (let i = cur.i - 1; i >= 0; i--) out.push(c[i]);
    const end = out[out.length - 1];
    // hop to the nearest unused piece that gets us closer to b
    const rest = cs.map((cc, k) => (used.has(k) ? null : cc));
    let best = null;
    rest.forEach((cc, k) => {
      if (!cc) return;
      const n = nearest([cc], end);
      // only pieces that lead on towards b
      if (n.d < 1500 && db(n.p) < db(end) + 30 && Math.max(db(cc[0]), db(cc[cc.length - 1])) > 0 && (!best || n.d < best.d)) best = { ...n, k };
    });
    if (!best) { console.warn(`  ${name}: ran out of street ${db(end).toFixed(0)} m short`); out.push(b); return out; }
    cur = best;
    out.push(cur.p);
  }
  return out;
}
/** A route: runs [street, [lon, lat], [lon, lat]] or bare points [lon, lat] joined by straight links. */
function route(steps) {
  const out = [];
  for (const s of steps) {
    const pts = typeof s[0] === 'string' ? along(s[0], s[1], s[2]) : [s];
    for (const p of pts) {
      const l = out[out.length - 1];
      if (!l || Math.hypot(...toM([p[0] - l[0], p[1] - l[1]])) > 3) out.push(p);
    }
  }
  return out.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);
}
/** Douglas-Peucker in metres. */
function simplify(pts, tol = 4) {
  if (pts.length < 3) return pts;
  const m = pts.map(toM), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let bd = -1, bi = -1;
    for (let i = a + 1; i < b; i++) {
      const [ax, ay] = m[a], [bx, by] = m[b], [px, py] = m[i];
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
      const d = Math.hypot(ax + t * dx - px, ay + t * dy - py);
      if (d > bd) { bd = d; bi = i; }
    }
    if (bd > tol) { keep[bi] = 1; st.push([a, bi], [bi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Places (approximate; each run snaps them onto its street).
const P = {
  southFerry: [-74.0137, 40.7016],
  batteryPlWest: [-74.0168, 40.7052], greenwichBattery: [-74.0146, 40.7059], greenwichCortlandt: [-74.0127, 40.7103],
  greenwichGansevoort: [-74.0083, 40.7393], ninth14: [-74.0050, 40.7409], ninth30: [-73.9990, 40.7505], ninth53: [-73.9886, 40.7660],
  ninth59: [-73.9858, 40.7700], col61: [-73.9846, 40.7712], col110: [-73.9611, 40.8001], fdb110: [-73.9583, 40.7995], fdb155: [-73.9375, 40.8302],
  trinityMorris: [-74.0145, 40.7065], churchLiberty: [-74.0115, 40.7095], churchMurray: [-74.0094, 40.7140], wbMurray: [-74.0110, 40.7151],
  wb3rd: [-73.9997, 40.7295], w3rd6th: [-74.0006, 40.7313], sixth3rd: [-74.0007, 40.7314], sixth53: [-73.9802, 40.7614], w53_9th: [-73.9875, 40.7652],
  pearlState: [-74.0128, 40.7031], pearlChatham: [-73.9989, 40.7124], boweryChatham: [-73.9975, 40.7139], boweryCooper: [-73.9909, 40.7287],
  third7: [-73.9899, 40.7292], third42: [-73.9739, 40.7500], third57: [-73.9670, 40.7600], third129: [-73.9344, 40.8077],
  divChatham: [-73.9966, 40.7139], divAllen: [-73.9918, 40.7145], allenDiv: [-73.9915, 40.7148], allenHouston: [-73.9886, 40.7222],
  first1: [-73.9868, 40.7232], first23: [-73.9785, 40.7364], e23first: [-73.9785, 40.7364], e23second: [-73.9809, 40.7377],
  second23: [-73.9809, 40.7377], second57: [-73.9645, 40.7590], second59: [-73.9633, 40.7604], second127: [-73.9330, 40.8045],
  qbManhattan: [-73.9602, 40.7598], qbQueens: [-73.9432, 40.7524], queensboroPlaza: [-73.9402, 40.7509],
  bxThird135: [-73.9286, 40.8097], bxThird149: [-73.9172, 40.8163], bxThird169: [-73.9045, 40.8336], bxThirdFordham: [-73.8890, 40.8615],
  webFordham: [-73.8899, 40.8619], webGunHill: [-73.8729, 40.8756],
  bbManhattan: [-74.0040, 40.7116], bbBrooklyn: [-73.9925, 40.7031], sandsTerminal: [-73.9886, 40.6996],
  fultonFerry: [-73.9935, 40.7028], fultonBoroughHall: [-73.9900, 40.6930], fultonFlatbush: [-73.9809, 40.6889], fultonNostrand: [-73.9505, 40.6806],
  fultonRockaway: [-73.9075, 40.6783],
  myrtleJay: [-73.9866, 40.6935], myrtleGrand: [-73.9652, 40.6928], myrtleBroadway: [-73.9358, 40.6970],
  hudsonYork: [-73.9809, 40.7012], hudsonPark: [-73.9806, 40.6967], parkHudson: [-73.9806, 40.6967], parkGrand: [-73.9652, 40.6966],
  grandPark: [-73.9652, 40.6966], grandLex: [-73.9625, 40.6862], lexGrand: [-73.9625, 40.6862], lexBroadway: [-73.9244, 40.6908],
  flatbushFulton: [-73.9803, 40.6879], flatbushFifth: [-73.9779, 40.6835], fifthAtlantic: [-73.9779, 40.6835], fifth36: [-73.9978, 40.6567],
  third38: [-74.0060, 40.6575], third65: [-74.0255, 40.6375],
};
const el = (name, color, opened, closed, steps) => ({ name, kind: 'elevated', opened, closed, color, elevated: true, lost: true, line: simplify(route(steps)) });
const NINTH = '#8c6d46', SIXTH = '#a86a32', THIRD = '#6b4f3a', SECOND = '#7d6a55', BKLYN = '#866a4b';
const lines = [
  // The Ninth Avenue El: Charles Harvey's cable railway up Greenwich Street (1868), steam from 1871; Ninth Ave to 61st St
  // 1876, Columbus Ave and Eighth Ave to 155th St 1879. Closed 11 June 1940.
  el('Ninth Avenue El', NINTH, 1868, 1940, [P.southFerry, ['Battery Place', P.batteryPlWest, P.greenwichBattery], ['Greenwich Street', P.greenwichBattery, P.greenwichCortlandt]]),
  el('Ninth Avenue El', NINTH, 1870, 1940, [['Greenwich Street', P.greenwichCortlandt, P.greenwichGansevoort], ['9th Avenue', P.ninth14, P.ninth30]]),
  el('Ninth Avenue El', NINTH, 1876, 1940, [['9th Avenue', P.ninth30, P.ninth59], ['Columbus Avenue', P.ninth59, P.col61]]),
  el('Ninth Avenue El', NINTH, 1879, 1940, [['Columbus Avenue', P.col61, P.col110], ['West 110th Street', P.col110, P.fdb110], ['Frederick Douglass Boulevard', P.fdb110, P.fdb155]]),
  // The Sixth Avenue El: Trinity Place, Church St, West Broadway, West 3rd St and Sixth Ave, opened 5 June 1878; closed 4 Dec 1938.
  el('Sixth Avenue El', SIXTH, 1878, 1938, [['Trinity Place', P.trinityMorris, P.churchLiberty], ['Church Street', P.churchLiberty, P.churchMurray], ['Murray Street', P.churchMurray, P.wbMurray],
    ['West Broadway', P.wbMurray, P.wb3rd], ['West 3rd Street', P.wb3rd, P.w3rd6th], ['6th Avenue', P.sixth3rd, P.sixth53], ['West 53rd Street', P.sixth53, P.w53_9th]]),
  // The Third Avenue El: South Ferry-Grand Central and on to 129th St, 1878; closed in Manhattan 12 May 1955.
  el('Third Avenue El', THIRD, 1878, 1955, [P.southFerry, ['Pearl Street', P.pearlState, P.pearlChatham], ['Bowery', P.boweryChatham, P.boweryCooper], ['3rd Avenue', P.third7, P.third129]]),
  // In the Bronx: across the Harlem River 1886, 169th St 1888, Fordham 1901, Gun Hill Road 1920; the south end closed with
  // Manhattan's in 1955, the rest 29 April 1973.
  el('Third Avenue El', THIRD, 1886, 1955, [P.third129, [-73.9312, 40.8085], P.bxThird149]),
  el('Third Avenue El', THIRD, 1888, 1973, [['Third Avenue', P.bxThird149, P.bxThird169]]),
  el('Third Avenue El', THIRD, 1901, 1973, [['Third Avenue', P.bxThird169, P.bxThirdFordham]]),
  el('Third Avenue El', THIRD, 1920, 1973, [['Webster Avenue', P.webFordham, P.webGunHill]]),
  // The Second Avenue El: Division and Allen Streets, First Ave, Second Ave, 1880. North of 57th St closed 1940,
  // the rest 13 June 1942; its Queensboro Bridge branch ran 1917-1942.
  el('Second Avenue El', SECOND, 1880, 1942, [['Division Street', P.divChatham, P.divAllen], ['Allen Street', P.allenDiv, P.allenHouston], ['1st Avenue', P.first1, P.first23],
    ['East 23rd Street', P.e23first, P.e23second], ['2nd Avenue', P.second23, P.second57]]),
  el('Second Avenue El', SECOND, 1880, 1940, [['2nd Avenue', P.second57, P.second127]]),
  el('Second Avenue El (Queensboro Bridge)', SECOND, 1917, 1942, [['2nd Avenue', P.second57, P.second59], P.qbManhattan, P.qbQueens, P.queensboroPlaza]),
  // The Brooklyn Bridge trains: cable-hauled cars from 1883, el trains from 1898, ended 1944.
  el('Brooklyn Bridge railway', BKLYN, 1883, 1944, [['Brooklyn Bridge', P.bbManhattan, P.bbBrooklyn], P.sandsTerminal]),
  // Brooklyn's els: the Lexington Ave line (1885-1950), the Myrtle Ave line downtown (1888-1969), the Fulton St line
  // (1888-89; west of Rockaway Ave closed 1940), the Fifth Ave line (1888-1940).
  el('Lexington Avenue El', BKLYN, 1885, 1950, [P.sandsTerminal, P.hudsonYork, ['Hudson Avenue', P.hudsonYork, P.hudsonPark], ['Park Avenue', P.parkHudson, P.parkGrand],
    ['Grand Avenue', P.grandPark, P.grandLex], ['Lexington Avenue', P.lexGrand, P.lexBroadway]]),
  el('Myrtle Avenue El', BKLYN, 1888, 1969, [P.sandsTerminal, ['Myrtle Avenue', P.myrtleJay, P.myrtleBroadway]]),
  el('Fulton Street El', BKLYN, 1888, 1940, [P.fultonFerry, [-73.9921, 40.6985], P.fultonBoroughHall, [-73.9855, 40.6905], ['Fulton Street', P.fultonFlatbush, P.fultonNostrand]]),
  el('Fulton Street El', BKLYN, 1889, 1940, [['Fulton Street', P.fultonNostrand, P.fultonRockaway]]),
  el('Fifth Avenue El', BKLYN, 1888, 1940, [['Flatbush Avenue', P.flatbushFulton, P.flatbushFifth], ['5th Avenue', P.fifthAtlantic, P.fifth36], P.third38, ['3rd Avenue', P.third38, P.third65]]),
];
const src = `// New York's lost elevated railways for scripts/cities/new-york.geo.mjs: traced along today's street centre lines
// from OpenStreetMap (data (c) OpenStreetMap contributors, ODbL) - the els stood over these streets - with their
// opening and closing years from the lines' histories. Generated by new-york.els-build.mjs - edit the routes there.
export const HISTORIC_RAIL = ${JSON.stringify(lines).replace(/\{"name"/g, '\n  {"name"').replace(/\]\]\}\]$/, ']]}\n]')};
`;
writeFileSync(`${ROOT}/scripts/cities/new-york.els.mjs`, src);
for (const l of lines) console.log(l.name, l.opened, l.closed, l.line.length, 'pts');

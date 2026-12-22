// Bakes the stylised greater-Tokyo layer of the world map (key M) into src/ui/tokyo-map-data.ts:
// rail lines, expressways and the Sumida from data/power-globe/tokyo-transport-data.ts, the tallest
// towers from data/power-globe/tokyo-towers.json, plus a hand-drawn bay shore, rivers, parks,
// stations, landmarks and the locked chapter districts. Everything in the game's metre frame
// (x east, z south, origin the Scramble Crossing). Run: node scripts/bake-tokyo-map.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const ORIGIN = [139.70055, 35.6595];
const M_LAT = 110_950;
const M_LON = 111_320 * Math.cos((ORIGIN[1] * Math.PI) / 180);
const xz = ([lon, lat]) => [Math.round((lon - ORIGIN[0]) * M_LON), Math.round(-(lat - ORIGIN[1]) * M_LAT)];
const line = (pts) => pts.map(xz).flat();

// The transport module is TypeScript with type annotations only on its declarations: strip them.
let src = readFileSync(new URL('../data/power-globe/tokyo-transport-data.ts', import.meta.url), 'utf8');
src = src.replace(/^import type .*$/m, '').replace(/^(export )?const (\w+)\s*:[^=]+=/gm, (_m, e, n) => `${e ?? ''}const ${n} =`);
const T = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);

const rail = T.FALLBACK_RAIL.filter((l) => !l.closed).map((l) => ({ name: l.name, color: l.color ?? '#c7a6ff', kind: l.kind, pts: line(l.line) }));
const roads = T.FALLBACK_ROADS.map((r) => ({ name: r.name, pts: line(r.line) }));

// Shore of Tokyo Bay, west (Haneda) to east (Urayasu), closed off below the map.
const BAY = [
  [139.765, 35.47], [139.78, 35.54], [139.80, 35.545], [139.805, 35.56], [139.785, 35.57], [139.765, 35.575], [139.757, 35.585],
  [139.765, 35.6], [139.758, 35.615], [139.752, 35.623], [139.757, 35.637], [139.762, 35.652], [139.767, 35.657], [139.773, 35.66],
  [139.777, 35.654], [139.776, 35.645], [139.783, 35.641], [139.776, 35.632], [139.771, 35.627], [139.778, 35.619], [139.787, 35.612],
  [139.8, 35.604], [139.815, 35.61], [139.818, 35.625], [139.83, 35.637], [139.85, 35.632], [139.865, 35.635], [139.885, 35.633],
  [139.91, 35.62], [139.96, 35.6], [139.96, 35.47],
];
const rivers = [
  { name: 'SUMIDA', w: 160, pts: line(T.SUMIDA) },
  { name: '', w: 50, pts: line(T.NIHONBASHI_RIVER) },
  { name: 'ARAKAWA', w: 420, pts: line([[139.70, 35.79], [139.72, 35.785], [139.74, 35.775], [139.77, 35.765], [139.8, 35.755], [139.825, 35.745], [139.84, 35.73], [139.845, 35.7], [139.85, 35.68], [139.855, 35.655], [139.86, 35.634]]) },
  { name: 'TAMA', w: 340, pts: line([[139.56, 35.645], [139.6, 35.628], [139.63, 35.61], [139.67, 35.59], [139.7, 35.575], [139.73, 35.555], [139.765, 35.545], [139.785, 35.538]]) },
  { name: 'KANDA', w: 40, pts: line([[139.64, 35.7], [139.67, 35.703], [139.7, 35.712], [139.72, 35.71], [139.745, 35.703], [139.765, 35.7], [139.79, 35.6955]]) },
  { name: 'MEGURO', w: 30, pts: line([[139.67, 35.648], [139.69, 35.645], [139.7, 35.64], [139.715, 35.631], [139.74, 35.62], [139.752, 35.62]]) },
  { name: 'EDOGAWA', w: 260, pts: line([[139.875, 35.79], [139.885, 35.75], [139.89, 35.72], [139.9, 35.68], [139.91, 35.64], [139.915, 35.62]]) },
];
// Parks: centre lon/lat and half-sizes in metres.
const parks = [
  ['IMPERIAL PALACE', 139.7528, 35.6852, 800, 750], ['SHINJUKU GYOEN', 139.71, 35.6852, 600, 300], ['UENO PARK', 139.7715, 35.7155, 400, 500],
  ['AOYAMA CEMETERY', 139.7225, 35.6655, 300, 400], ['HAMA-RIKYU', 139.7633, 35.66, 250, 220], ['KASAI RINKAI', 139.861, 35.64, 600, 300],
  ['KOMAZAWA PARK', 139.6618, 35.6268, 350, 350], ['ODAIBA SEASIDE', 139.776, 35.6295, 300, 150], ['SHIBA PARK', 139.749, 35.6565, 200, 300],
  ['KOISHIKAWA', 139.7495, 35.7055, 250, 200], ['RIKUGIEN', 139.7465, 35.7325, 200, 200], ['TOYAMA PARK', 139.705, 35.705, 250, 300],
].map(([n, lon, lat, rx, rz]) => { const [x, z] = xz([lon, lat]); return { name: n, x, z, rx, rz }; });

const STATIONS = [
  ['TOKYO', 139.7671, 35.6812], ['KANDA', 139.7708, 35.6918], ['AKIHABARA', 139.7741, 35.6984], ['OKACHIMACHI', 139.7747, 35.7075],
  ['UENO', 139.777, 35.7138], ['UGUISUDANI', 139.778, 35.7215], ['NIPPORI', 139.771, 35.7281], ['NISHI-NIPPORI', 139.7668, 35.732],
  ['TABATA', 139.761, 35.7381], ['KOMAGOME', 139.7468, 35.7365], ['SUGAMO', 139.7393, 35.7334], ['OTSUKA', 139.7286, 35.7318],
  ['IKEBUKURO', 139.7109, 35.7295], ['MEJIRO', 139.7066, 35.7212], ['TAKADANOBABA', 139.7038, 35.7126], ['SHIN-OKUBO', 139.7003, 35.7012],
  ['SHINJUKU', 139.7006, 35.6896], ['YOYOGI', 139.702, 35.683], ['HARAJUKU', 139.7027, 35.6702], ['SHIBUYA', 139.7016, 35.658],
  ['EBISU', 139.7101, 35.6467], ['MEGURO', 139.7158, 35.634], ['GOTANDA', 139.7238, 35.6262], ['OSAKI', 139.7286, 35.6197],
  ['SHINAGAWA', 139.7387, 35.6285], ['TAKANAWA GW', 139.7404, 35.6355], ['TAMACHI', 139.7476, 35.6457], ['HAMAMATSUCHO', 139.7572, 35.6555],
  ['SHIMBASHI', 139.7584, 35.6663], ['YURAKUCHO', 139.7631, 35.6751],
  ['ROPPONGI', 139.7314, 35.6627], ['GINZA', 139.7671, 35.6717], ['ASAKUSA', 139.7967, 35.7101], ['OSHIAGE', 139.8128, 35.7101],
  ['DAIBA', 139.7765, 35.6259], ['SHIMOKITAZAWA', 139.6681, 35.6616], ['NAKAMEGURO', 139.6987, 35.6441], ['KINSHICHO', 139.8146, 35.6966],
  ['RYOGOKU', 139.7934, 35.6965], ['IIDABASHI', 139.7451, 35.7021], ['OCHANOMIZU', 139.765, 35.6995], ['YOTSUYA', 139.7302, 35.686],
  ['TOYOSU', 139.7962, 35.6549], ['NAKANO', 139.6657, 35.7056], ['KICHIJOJI', 139.5799, 35.7032], ['FUTAKO-TAMAGAWA', 139.6266, 35.6116],
  ['SANGENJAYA', 139.6703, 35.6437], ['OMOTESANDO', 139.7123, 35.6652],
].map(([n, lon, lat]) => { const [x, z] = xz([lon, lat]); return { name: n, x, z }; });

// Landmarks: a sprite kind each (tower, needle, twin, tall, dome, temple, bridge, castle).
const LANDMARKS = [
  ['TOKYO TOWER', 'tower', 139.7454, 35.6586], ['SKYTREE', 'needle', 139.8107, 35.7101], ['TOCHO', 'twin', 139.6917, 35.6896],
  ['SUNSHINE 60', 'tall', 139.7178, 35.7295], ['ROPPONGI HILLS', 'tall', 139.7298, 35.6605], ['TOKYO DOME', 'dome', 139.7519, 35.7056],
  ['SENSO-JI', 'temple', 139.7966, 35.7148], ['RAINBOW BRIDGE', 'bridge', 139.7645, 35.636], ['IMPERIAL PALACE', 'castle', 139.7528, 35.6852],
  ['AZABUDAI HILLS', 'tall', 139.7403, 35.661], ['KABUKICHO TOWER', 'tall', 139.7008, 35.6956], ['GUNDAM', 'mech', 139.7756, 35.6249],
].map(([n, k, lon, lat]) => { const [x, z] = xz([lon, lat]); return { name: n, kind: k, x, z }; });

// Locked districts: future chapters. r = blob radius in metres.
const DISTRICTS = [
  ['SHINJUKU', 2, 139.699, 35.693, 1300], ['ROPPONGI', 3, 139.733, 35.662, 1000], ['GINZA', 4, 139.766, 35.672, 900],
  ['AKIHABARA', 5, 139.773, 35.7, 850], ['ASAKUSA', 6, 139.797, 35.713, 950], ['IKEBUKURO', 7, 139.712, 35.73, 1100],
  ['ODAIBA', 8, 139.778, 35.624, 1000], ['SHINAGAWA', 9, 139.74, 35.624, 900], ['SHIMOKITAZAWA', 10, 139.668, 35.661, 850],
  ['UENO', 11, 139.776, 35.713, 650], ['EBISU', 12, 139.711, 35.645, 650],
].map(([n, ch, lon, lat, r]) => { const [x, z] = xz([lon, lat]); return { name: n, chapter: ch, x, z, r }; });

// Towers: the tallest few hundred, as a skyline texture (x, z, height in m).
const towers = JSON.parse(readFileSync(new URL('../data/power-globe/tokyo-towers.json', import.meta.url), 'utf8'));
const W = [139.5, 35.5, 140.0, 35.82];
const tw = [];
const seen = new Set();
for (const t of towers.sort((a, b) => b.h - a.h)) {
  if (t.h < 80) break;
  let lon = 0, lat = 0;
  for (const p of t.fp) { lon += p[0]; lat += p[1]; }
  lon /= t.fp.length; lat /= t.fp.length;
  if (lon < W[0] || lon > W[2] || lat < W[1] || lat > W[3]) continue;
  const [x, z] = xz([lon, lat]);
  const key = `${Math.round(x / 60)},${Math.round(z / 60)}`;
  if (seen.has(key)) continue;
  seen.add(key);
  tw.push(x, z, Math.round(t.h));
}

const out = `// Generated by scripts/bake-tokyo-map.mjs from data/power-globe (do not edit by hand).
// Metres in the game frame: x east, z south, origin the Scramble Crossing.
export interface TLine { name: string; color: string; kind: string; pts: number[]; }
export const RAIL: TLine[] = ${JSON.stringify(rail)};
export const EXPRESSWAYS: { name: string; pts: number[] }[] = ${JSON.stringify(roads)};
export const BAY: number[] = ${JSON.stringify(line(BAY))};
export const RIVERS: { name: string; w: number; pts: number[] }[] = ${JSON.stringify(rivers)};
export const PARKS: { name: string; x: number; z: number; rx: number; rz: number }[] = ${JSON.stringify(parks)};
export const STATIONS: { name: string; x: number; z: number }[] = ${JSON.stringify(STATIONS)};
export const LANDMARKS: { name: string; kind: string; x: number; z: number }[] = ${JSON.stringify(LANDMARKS)};
export const DISTRICTS: { name: string; chapter: number; x: number; z: number; r: number }[] = ${JSON.stringify(DISTRICTS)};
/** Flat x, z, height (m). */
export const TOWERS: number[] = ${JSON.stringify(tw)};
`;
writeFileSync(new URL('../src/ui/tokyo-map-data.ts', import.meta.url), out);
console.log('rail', rail.length, 'towers', tw.length / 3, 'bytes', out.length);

#!/usr/bin/env node
// Builds public/data/borders/: the world's political borders at each snapshot
// year of the historical-basemaps project (Ourednik, GPL-3.0) from 3000 BC to
// 2010, simplified to TopoJSON for the globe.
//
// Each polygon keeps its name (n), its controller (r, from SUBJECTO - the
// state ruling a colony), the larger state it belongs to (p, from PARTOF), the
// power-index entity its controller maps to (i), and the modern country its
// own name maps to (m), via border-names.mjs.

import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { geoArea, geoContains } from 'd3-geo';
import { quantize } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';

import { HISTORIC_ISO, RULER_SUFFIX } from './lib/border-names.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RAW = join(ROOT, 'data', 'raw', 'borders');
const OUT = join(ROOT, 'public', 'data', 'borders');
const SOURCE = 'https://raw.githubusercontent.com/aourednik/historical-basemaps/master/geojson';

/** Snapshot years used (historical-basemaps file names: bc500, 1279, ...). */
export const SNAPSHOTS = [
  -3000, -2000, -1500, -1000, -700, -500, -400, -323, -300, -200, -100, -1,
  100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1279, 1300, 1400,
  1492, 1500, 1530, 1600, 1650, 1700, 1715, 1783, 1800, 1815, 1880, 1900, 1914,
  1920, 1930, 1938, 1945, 1960, 1994, 2000, 2010,
];
/** Keep this share of each snapshot's vertex weights: plenty for a globe texture. */
const KEEP = 0.12;

const fileName = (y) => `world_${y < 0 ? `bc${-y}` : y}.geojson`;
const exists = (p) => access(p).then(() => true, () => false);
/**
 * d3 reads a ring's winding as which side is inside, and some snapshot
 * polygons are wound backwards - read that way, "Australian aboriginal
 * hunter-gatherers" covers the whole globe except Australia. Flip any polygon
 * that claims more than a hemisphere.
 */
function rewind(geometry) {
  const fix = (rings) => {
    const poly = { type: 'Polygon', coordinates: rings };
    return geoArea(poly) > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings;
  };
  if (geometry.type === 'Polygon') return { ...geometry, coordinates: fix(geometry.coordinates) };
  return { ...geometry, coordinates: geometry.coordinates.map(fix) };
}

const norm = (s) => (s ?? '').toLowerCase().replace(/_/g, ' ').trim();
/** Whether a feature (rewound) covers a point. */
const geoContainsPoint = (f, pt) => geoContains({ ...f, geometry: rewind(f.geometry) }, pt);

/**
 * Fixes to the source data, by snapshot year. The 1930 file has no USSR: its
 * whole territory is labelled "White Russia" (Belarus), so the Soviet Union
 * vanished from the globe from 1930 to 1937. It gets the 1938 USSR instead
 * (its borders barely moved between the two), Belarus inside it as it was.
 */
async function patch(year, geo) {
  // 1920 carries the 1938 USSR as well as its own (which leaves out the Far
  // Eastern Republic, separate until 1922): the two overlap, and merged into one
  // region they cancel out - the Soviet Union went blank. Keep the 1920 one.
  if (year === 1920) {
    const ussr = geo.features.filter((f) => f.properties?.NAME === 'USSR');
    const far = ussr.find((f) => JSON.stringify(f.geometry.coordinates).includes('131.9') || geoContainsPoint(f, [131.9, 43.1]));
    if (far && ussr.length > 1) geo.features = geo.features.filter((f) => f !== far);
    return;
  }
  if (year !== 1930) return;
  const later = JSON.parse(await readFile(join(RAW, fileName(1938)), 'utf8'));
  const ussr = later.features.filter((f) => f.properties?.NAME === 'USSR');
  geo.features = geo.features.filter((f) => f.properties?.NAME !== 'White Russia').concat(ussr);
}

async function main() {
  await mkdir(RAW, { recursive: true });
  await mkdir(OUT, { recursive: true });

  // Modern country names -> ISO3, for controllers that are just a modern state.
  const modern = new Map();
  const pop = await readFile(join(ROOT, 'data', 'raw', 'population.csv'), 'utf8');
  for (const line of pop.split('\n').slice(1)) {
    const m = line.match(/^("([^"]*)"|[^,]*),([A-Z]{3}),/);
    if (m) modern.set(norm(m[2] ?? m[1]), m[3]);
  }
  const isoOf = (name) => {
    const n = norm(name);
    if (!n) return null;
    if (HISTORIC_ISO[n]) return HISTORIC_ISO[n];
    if (modern.has(n)) return modern.get(n);
    const suffix = n.match(/\(([^)]+)\)\s*$/)?.[1];
    return suffix ? RULER_SUFFIX[suffix] ?? null : null;
  };

  let total = 0;
  for (const year of SNAPSHOTS) {
    const raw = join(RAW, fileName(year));
    if (!(await exists(raw))) {
      process.stdout.write(`  fetching ${fileName(year)}\n`);
      const res = await fetch(`${SOURCE}/${fileName(year)}`);
      if (!res.ok) throw new Error(`${res.status} for ${fileName(year)}`);
      await writeFile(raw, Buffer.from(await res.arrayBuffer()));
    }
    const geo = JSON.parse(await readFile(raw, 'utf8'));
    await patch(year, geo);
    const features = geo.features
      .filter((f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
      .map((f, k) => {
        const p = f.properties;
        const name = p.NAME || p.ABBREVN || '';
        const ruler = p.SUBJECTO || name;
        return {
          type: 'Feature',
          id: `s${k}`,
          // m: the polygon's own name as a modern country (Brazil, Canada), so the
          // app's curated empire table - not the snapshot's controller, which
          // has errors (1900 lists Brazil under Portugal) - decides who ruled it.
          properties: { n: name, r: ruler, p: p.PARTOF || '', i: isoOf(ruler) ?? isoOf(name), m: isoOf(name) },
          geometry: rewind(f.geometry),
        };
      });
    let topo = topology({ states: { type: 'FeatureCollection', features } }, 1e5);
    topo = presimplify(topo);
    topo = simplify(topo, quantile(topo, 1 - KEEP));
    // Simplifying leaves full-precision floats; quantise again so the file
    // stores small integers (1e4 steps: ~0.04 degrees, finer than a texel).
    topo = quantize(topo, 1e4);
    const text = JSON.stringify(topo);
    await writeFile(join(OUT, `${year}.json`), text);
    total += text.length;
  }
  await writeFile(join(OUT, 'index.json'), JSON.stringify(SNAPSHOTS));
  console.log(`  borders: ${SNAPSHOTS.length} snapshots, ${(total / 1e6).toFixed(1)} MB`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

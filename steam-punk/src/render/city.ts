import { buildBorder, hazed } from './border';
import { BufferAttribute, Color, Group, Mesh, PlaneGeometry, ShapeUtils, Vector2 } from 'three';

import { CELL, type Grid } from '../grid';
import { AK, BK, RC, type CityMap } from '../map';
import { PAL } from '../palette';
import { hash1, pointInRing, ringArea, rng } from '../util';
import { GeoBuilder, GMAT, INTERIOR, SURF, type Chunk } from './geo-builder';
import { buildLandmarks, landmarkStyles, scrambleNode } from './landmarks';
import { addGlint, addLight } from './lighting';
import { groundMaterial, solidMaterial } from './materials';
import { offerFor, WORD_LEN } from './signs';
import { buildDoors, buildProps } from './props';

const CHUNK = 200;

/** Where the streets are busiest: [x, z, radius, weight]. Shibuya station, Center Gai, Takeshita-dori, Harajuku, Omotesando (calmer). */
const HOT: [number, number, number, number][] = [[0, 0, 950, 1], [-180, -110, 450, 1], [267, -1331, 330, 1], [450, -1250, 300, 0.8], [780, -850, 420, 0.4]];
export function busy(x: number, z: number): number {
  let b = 0;
  for (const [hx, hz, r, w] of HOT) b = Math.max(b, (1 - Math.hypot(x - hx, z - hz) / r) * w);
  return b;
}

/** OSM building:colour, softened a touch (pure white walls in the sun read as plastic). */
function osmColor(s: string | undefined): Color | null {
  if (!s) return null;
  const v = s.trim().toLowerCase();
  if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(v) && !(v in Color.NAMES)) return null;
  const c = new Color(v);
  return c.lerp(new Color(0.62, 0.62, 0.6), 0.12).multiplyScalar(0.96);
}

/**
 * The whole district as static merged meshes, cut into 200 m chunks so the frustum culls all but a
 * handful: two draw calls per visible chunk (ground and solids), whatever the number of buildings.
 * Street furniture, doors and landmarks are merged into the same chunks; overhead wires add one
 * LineSegments draw for the whole map.
 */
export function buildCity(map: CityMap, grid: Grid, degree: Uint8Array): Group {
  const chunks = new Map<string, Chunk>();
  const chunk = (x: number, z: number): Chunk => {
    const k = `${Math.floor(x / CHUNK)},${Math.floor(z / CHUNK)}`;
    let c = chunks.get(k);
    if (!c) chunks.set(k, (c = { solid: new GeoBuilder(), ground: new GeoBuilder() }));
    return c;
  };
  const C = (hex: string) => new Color(hex);
  // Viaduct pillars stand where nothing drives or walks (they are not in the collision grid).
  const clearOfStreet = (x: number, z: number) => {
    for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = grid.at(x + ox, z + oz); if (c === CELL.road || c === CELL.foot || c === CELL.rail) return false; }
    return true;
  };
  const stages: string[] = [];
  let lastT = 0;
  const stage = (name: string) => {
    let t = 0;
    for (const c of chunks.values()) t += (c.solid.idx.length + c.ground.idx.length) / 3;
    stages.push(`${name} ${((t - lastT) / 1000).toFixed(0)}k`);
    lastT = t;
  };

  // ------------------------------------------------------------ ground areas
  const areaCol: Record<number, Color> = {
    [AK.park]: C(PAL.park), [AK.forest]: C(PAL.forest), [AK.water]: C(PAL.water), [AK.parking]: C(PAL.parking),
    [AK.rail]: C(PAL.railBed), [AK.pitch]: C(PAL.pitch), [AK.shrine]: C(PAL.shrine), [AK.construction]: C(PAL.construction),
  };
  const areaMat: Record<number, number> = {
    [AK.park]: GMAT.grass, [AK.forest]: GMAT.grass, [AK.water]: GMAT.water, [AK.parking]: GMAT.asphalt,
    [AK.rail]: GMAT.gravel, [AK.pitch]: GMAT.grass, [AK.shrine]: GMAT.gravel, [AK.construction]: GMAT.soil,
  };
  // Every kind on its own layer (3 mm apart is plenty at this depth range), so overlapping areas never z-fight.
  const areaY: Record<number, number> = { [AK.shrine]: 0.006, [AK.park]: 0.009, [AK.forest]: 0.012, [AK.construction]: 0.015, [AK.rail]: 0.018, [AK.pitch]: 0.021, [AK.parking]: 0.024, [AK.water]: 0.028 };
  for (const a of map.areas) {
    const n = a.ring.length / 2;
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += a.ring[i * 2]; cz += a.ring[i * 2 + 1]; }
    const g = chunk(cx / n, cz / n).ground;
    g.gmat = areaMat[a.kind] ?? GMAT.plain;
    polygon(g, a.ring, areaY[a.kind] ?? 0.02, areaCol[a.kind] ?? C(PAL.plaza));
  }

  stage('areas');
  // ------------------------------------------------------------ rivers, rail
  const water = C(PAL.water);
  for (const r of map.rivers) { const g = chunk(r.pts[0], r.pts[1]).ground; g.gmat = GMAT.water; ribbon(g, r.pts, r.w, 0.03, water, true); }
  const bed = C(PAL.railBed), steel = C(PAL.rail), deck = C(PAL.deck), sleeper = C(PAL.sleeper);
  for (const r of map.rail) {
    const c = chunk(r.pts[0], r.pts[1]);
    if (r.elevated) {
      elevatedLine(c.solid, r.pts, 5, 6.2, deck, 22, clearOfStreet);
      ribbon(c.solid, r.pts, 3.2, 6.25, bed, false);
      offsetLines(c.solid, r.pts, 0.72, 0.18, 6.3, steel);
      c.solid.gmat = 0;
    } else {
      c.ground.gmat = GMAT.gravel;
      ribbon(c.ground, r.pts, 3.4, 0.045, bed, false);
      ribbon(c.ground, r.pts, 2.3, 0.047, sleeper, false);
      c.ground.gmat = GMAT.plain;
      offsetLines(c.ground, r.pts, 0.72, 0.12, 0.05, steel);
    }
  }
  const plat = C(PAL.plaza);
  for (const p of map.platforms) {
    let cx = 0, cz = 0;
    for (let i = 0; i < p.length; i += 2) { cx += p[i]; cz += p[i + 1]; }
    const g = chunk(cx / (p.length / 2), cz / (p.length / 2)).ground;
    g.gmat = GMAT.paving;
    polygon(g, p, 0.055, plat);
  }

  stage('rail');
  // ------------------------------------------------------------ roads
  const V = map.verts;
  const roadCol = (cls: number) => C(cls <= RC.tertiary ? PAL.road : cls <= RC.minor ? PAL.roadMinor : cls === RC.service ? PAL.service : cls === RC.steps ? PAL.steps : PAL.foot);
  const nodeWidth = new Float32Array(V.length / 2);
  for (const r of map.roads) if (!r.elevated && r.cls < RC.foot) for (const v of r.v) nodeWidth[v] = Math.max(nodeWidth[v], r.w);
  const polyOf = (r: { v: number[] }) => {
    const pts = new Float32Array(r.v.length * 2);
    r.v.forEach((v, i) => { pts[i * 2] = V[v * 2]; pts[i * 2 + 1] = V[v * 2 + 1]; });
    return pts;
  };
  // Pavements: a paved band either side of every bigger street, under everything else.
  const walk = C(PAL.sidewalk);
  for (const r of map.roads) {
    if (r.elevated || r.cls > RC.tertiary || r.w < 6) continue;
    const pts = polyOf(r);
    const g = chunk(pts[0], pts[1]).ground;
    g.gmat = GMAT.paving;
    ribbon(g, pts, r.w + 5.5, 0.034, walk, true);
  }
  stage('sidewalks');
  // Footways under streets, streets by class, minor first so arterials draw on top.
  const order = map.roads.filter((r) => !r.elevated).sort((a, b) => b.cls - a.cls);
  for (const r of order) {
    const pts = polyOf(r);
    const y = r.cls >= RC.foot ? 0.04 : 0.05 + (RC.foot - r.cls) * 0.002;
    const c = chunk(pts[0], pts[1]);
    c.ground.gmat = r.cls >= RC.foot ? GMAT.paving : GMAT.asphalt;
    ribbon(c.ground, pts, r.w, y, roadCol(r.cls), true);
    if (r.cls === RC.steps) stepsStripes(c.ground, pts, r.w, y + 0.003);
  }
  stage('roads');
  // Markings: centre, lane and edge lines, kerbs, stop lines, zebra crossings at junctions.
  const mark = C(PAL.mark), yellow = C(PAL.markYellow), zebra = C(PAL.zebra), kerb = C(PAL.kerb);
  for (const r of map.roads) {
    if (r.elevated || r.cls > RC.minor) continue;
    const major = r.cls <= RC.tertiary;
    for (let i = 0; i + 1 < r.v.length; i++) {
      const a = r.v[i], b = r.v[i + 1];
      const ax = V[a * 2], az = V[a * 2 + 1], bx = V[b * 2], bz = V[b * 2 + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      const skipA = degree[a] >= 3 ? nodeWidth[a] * 0.5 + 4 : 0;
      const skipB = degree[b] >= 3 ? nodeWidth[b] * 0.5 + 4 : 0;
      const g = chunk(ax, az).ground;
      const side = (o: number, w: number, y: number, col: Color, s: number, e: number) => {
        if (e > s + 0.5) strip(g, ax + dx * s - dz * o, az + dz * s + dx * o, ax + dx * e - dz * o, az + dz * e + dx * o, w, y, col);
      };
      // Kerbs: a pale concrete edge where the asphalt meets the pavement.
      if (major && r.w >= 6) {
        g.gmat = GMAT.plain;
        const ka = degree[a] >= 3 ? nodeWidth[a] * 0.5 + 0.5 : 0, kb = degree[b] >= 3 ? nodeWidth[b] * 0.5 + 0.5 : 0;
        for (const sd of [-1, 1]) side((r.w / 2 + 0.15) * sd, 0.3, 0.038, kerb, ka, len - kb);
      }
      g.gmat = GMAT.paint;
      if (r.w >= 7 && major && r.oneway === 0) {
        // Yellow solid centre (no overtaking) on the arterials, white dashes elsewhere.
        const solid = r.cls <= RC.secondary;
        for (let s = skipA; s < len - skipB; s += solid ? 4 : 10) {
          const e = Math.min(s + (solid ? 4 : 5), len - skipB);
          if (e > s) {
            if (solid && r.w >= 12) { side(0.18, 0.13, 0.07, yellow, s, e); side(-0.18, 0.13, 0.07, yellow, s, e); }
            else strip(g, ax + dx * s, az + dz * s, ax + dx * e, az + dz * e, 0.15, 0.07, solid ? yellow : mark);
          }
        }
      }
      if (r.w >= 13 && major) {
        // Lane dashes.
        for (const o of r.oneway ? [-r.w / 6, r.w / 6] : [-r.w / 4, r.w / 4]) {
          for (let s = skipA; s < len - skipB; s += 10) side(o, 0.13, 0.07, mark, s, Math.min(s + 5, len - skipB));
        }
      }
      if (r.w >= 4) {
        const o = r.w / 2 - (major ? 0.5 : 0.45);
        for (const sd of [-1, 1]) side(o * sd, major ? 0.13 : 0.12, 0.07, mark, skipA, len - skipB);
      }
      // Zebra crossings across this road just outside each big junction, a stop line behind them.
      if (r.w >= 5) {
        for (const [node, from, sgn] of [[a, 0, 1], [b, len, -1]] as const) {
          if (degree[node] < 3 || nodeWidth[node] < 7) continue;
          const d = nodeWidth[node] * 0.5 + 1.8;
          if (len < d + 4) continue;
          const px = ax + dx * (from + sgn * d), pz = az + dz * (from + sgn * d);
          zebraAcross(g, px, pz, dx, dz, r.w, zebra);
          if (major) {
            // Traffic keeps left: the approach lane is on the driver's left.
            const sx = ax + dx * (from + sgn * (d + 2.6)), sz = az + dz * (from + sgn * (d + 2.6));
            const lx = sgn > 0 ? -dz : dz, lz = sgn > 0 ? dx : -dx;
            const w0 = r.oneway ? -r.w / 2 + 0.6 : 0.3, w1 = r.w / 2 - 0.6;
            strip(g, sx + lx * w0, sz + lz * w0, sx + lx * w1, sz + lz * w1, 0.45, 0.072, mark);
          }
        }
      }
    }
  }
  // The Scramble Crossing: the junction nearest the origin gets its famous diagonals, and the glare
  // of the shopfronts and screens round it (the brightest spot in Shibuya, never a dark plaza).
  const scr = scrambleNode(map, degree);
  if (scr) {
    const flood = [C('#dfe8ff'), C('#ffc7a0'), C('#ff9ad8'), C('#8fd8ff')];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + 0.3;
      addLight(scr.x + Math.cos(a) * 24, scr.z + Math.sin(a) * 24, 16, flood[k % 4], 0.38);
    }
    addLight(scr.x, scr.z, 22, flood[0], 0.3);
    const g = chunk(scr.x, scr.z).ground;
    g.gmat = GMAT.paint;
    for (const ang of [Math.PI / 4 + 0.15, -Math.PI / 4 + 0.15]) {
      const dx = Math.cos(ang), dz = Math.sin(ang);
      for (let s = -21; s <= 21; s += 1.1) {
        if (Math.abs(s) < 2) continue;
        zebraStripe(g, scr.x + dx * s, scr.z + dz * s, dx, dz, 4.2, 0.55, zebra);
      }
    }
  }

  stage('markings');
  // ------------------------------------------------------------ elevated expressway
  const barrier = C('#b4b2ac');
  for (const r of map.roads) {
    if (!r.elevated) continue;
    const pts = polyOf(r);
    const c = chunk(pts[0], pts[1]).solid;
    elevatedLine(c, pts, r.w, 11, deck, 30, clearOfStreet);
    ribbon(c, pts, r.w - 1, 11.05, C(PAL.road), false);
    offsetLines(c, pts, r.w / 2 - 1.0, 0.15, 11.08, mark);
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ax = pts[i], az = pts[i + 1], bx = pts[i + 2], bz = pts[i + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const nx = -(bz - az) / len, nz = (bx - ax) / len, ang = Math.atan2(bz - az, bx - ax);
      for (const sd of [-1, 1]) {
        const o = (r.w / 2 - 0.2) * sd;
        c.box((ax + bx) / 2 + nx * o, (az + bz) / 2 + nz * o, 11, 12.1, len / 2 + 0.1, 0.12, ang, barrier);
      }
    }
  }

  stage('expressway');
  // ------------------------------------------------------------ buildings
  const styles = landmarkStyles(map);
  const acCol = C('#c9cbc7'), acDark = C('#9fa3a3'), tankCols = [C('#d6dad6'), C('#8ea5b3'), C('#b9c2c4')], frame = C('#3c3e42');
  const neonCols = PAL.neon.map(C);
  const accentCols = PAL.facadeAccents.map(C), floorCols = PAL.floors.map(C);
  const brass = C(PAL.brass), brassDark = C('#6b4a22'), steamCol = C('#f4f1ec');
  const shopLight = C(PAL.night.shop), signBack = C('#1a1820');
  type Edge = { ax: number; az: number; dx: number; dz: number; nx: number; nz: number; len: number };
  const spots = signSpots();
  const fronts: Edge[] = [];
  const isStreet = (x: number, z: number) => { const c = grid.at(x, z); return c === CELL.road || c === CELL.foot; };
  for (let bi = 0; bi < map.buildings.length; bi++) {
    const b = map.buildings[bi];
    const s = hash1(bi * 7 + 3), s2 = hash1(bi * 31 + 17);
    const r = b.ring;
    const n = r.length / 2;
    const area = Math.abs(ringArea(r));
    const bz = busy(b.cx, b.cz);
    const lm = styles.get(bi);
    const houseLike = b.kind === BK.house || (b.kind === BK.generic && b.h <= 9.5 && area < 140 && bz < 0.3 && !b.color);
    let tower = b.kind === BK.tower || b.h > 55 || (b.h > 35 && s2 < 0.35);
    let base: Color;
    let roof: Color;
    if (b.kind === BK.shrine) { base = C(PAL.shrineWall); roof = C(PAL.shrineRoof); }
    else if (b.kind === BK.station) { base = C(PAL.stationWall); roof = C(PAL.stationRoof); }
    else if (b.kind === BK.school) { base = C(PAL.schoolWall); roof = C(PAL.roofs[Math.floor(s2 * PAL.roofs.length)]); }
    else if (houseLike) { base = C(PAL.houses[Math.floor(s * PAL.houses.length)]); roof = C(PAL.houseRoofs[Math.floor(s2 * 97) % PAL.houseRoofs.length]); }
    else if (tower) {
      const ti = Math.floor(s * PAL.towers.length);
      base = C(PAL.towers[ti]);
      if (ti >= 5) tower = false;
      roof = C(PAL.roofs[Math.floor(s2 * PAL.roofs.length)]);
    } else {
      const s3 = hash1(bi * 53 + 11);
      base = s3 < 0.34 ? accentCols[Math.floor(hash1(bi * 59 + 5) * accentCols.length)].clone() : C(PAL.buildings[Math.floor(s * PAL.buildings.length)]);
      roof = C(PAL.roofs[Math.floor(s2 * PAL.roofs.length)]);
    }
    base = osmColor(b.color) ?? base;
    roof = osmColor(b.roofColor) ?? roof;
    // Edge buildings whose centre is out of bounds: hazed like the scenery around the district.
    if (b.out) { base = hazed(base); roof = hazed(roof); }
    if (lm?.wall) base = lm.wall;
    if (lm?.roof) roof = lm.roof;
    const shopOK = !b.out && !houseLike && b.kind !== BK.shrine && b.kind !== BK.school
      && (b.kind === BK.commercial || b.kind === BK.station || bz > 0.05 || (b.h > 12 && s2 < 0.5));
    // What it sells, if anything: drives every sign on it.
    const offer = shopOK || b.entry ? offerFor(b, hash1(bi * 71 + 9)) : -1;
    const g = chunk(b.cx, b.cz).solid;
    const R0 = rng(bi * 17 + 5);
    const ccw = ringArea(r) > 0;
    // Lifted buildings span a street: walls start at their underside.
    const y0 = b.minH && b.minH > 2.5 ? b.minH : 0;
    // Flat roofs get a parapet: the walls run 0.9 m past the slab (free: same quads, taller).
    const flatRoof = !(houseLike && n === 4) && b.kind !== BK.shrine && !lm?.bare;
    const wallTop = flatRoof ? b.h + 0.9 : b.h;
    fronts.length = 0;
    let signs = 0;
    let longest: Edge | null = null;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz2 = r[j * 2 + 1];
      const len = Math.hypot(bx - ax, bz2 - az);
      if (len < 0.01) continue;
      const dx = (bx - ax) / len, dz = (bz2 - az) / len;
      const nx = ccw ? dz : -dz, nz = ccw ? -dx : dx;
      const mx = (ax + bx) / 2, mz = (az + bz2) / 2;
      const front = len > 2.5 && (isStreet(mx + nx * 1.5, mz + nz * 1.5) || isStreet(mx + nx * 3.5, mz + nz * 3.5) || isStreet(mx + nx * 6, mz + nz * 6));
      const e: Edge = { ax, az, dx, dz, nx, nz, len };
      if (front) fronts.push(e);
      if (!longest || len > longest.len) longest = e;
      let surf: number = tower ? SURF.glass : houseLike ? SURF.house : front && shopOK ? SURF.shop : SURF.wall;
      if (b.kind === BK.shrine) surf = SURF.plain;
      if (lm?.surf !== undefined) surf = lm.surf;
      const hEnc = (surf === SURF.wall && front ? b.h + 1000 : b.h) + 2000 * (offer + 1);
      // u runs left to right as you face the wall, so shop names read the right way round.
      const ltr = dx * nz - dz * nx >= 0;
      g.wall(ax, az, bx, bz2, y0, wallTop, nx, nz, base, ltr ? u : -u, ltr ? u + len : -u - len, hEnc, surf + s * 0.98);
      if (surf === SURF.shop && front && len > 3.2 && y0 === 0) {
        awnings(g, e, R0);
        // Fronts the camera looks at get a sign tipped back over the pavement, readable from above.
        if (offer >= 0 && nz > 0.55 && len > 4.5 && b.h > 5 && signs < 2) {
          // Big letters or none: a frontage too short for the word gets the pictogram alone.
          const word = offer * 3 + (signs === 0 ? 0 : 1 + Math.floor(hash1(bi * 7 + i) * 2));
          let cs = Math.min(1.7, 1.25 + hash1(bi * 3 + i) * 0.45, (len - 1) / (WORD_LEN[word] + 0.3));
          const pict = cs < 1.1;
          if (pict) cs = Math.min(2.2, len - 1);
          const cells = pict ? 1 : WORD_LEN[word];
          const w = cs * (cells + 0.3), h = cs / 0.76, lean = 0.95;
          const tt = Math.min(len - w / 2 - 0.3, Math.max(w / 2 + 0.3, len * (0.3 + hash1(bi * 5 + i) * 0.4)));
          const out = Math.sin(lean) * h + 0.05;
          const sx = ax + dx * tt + nx * out, sz = az + dz * tt + nz * out;
          // It must hang over open street along its whole width, not into the building next door.
          // OSM splits a straight frontage into several edges, and maps many buildings twice (outline and
          // parts): keep every sign clear of the others, or two in one plane flicker into noise.
          const free = [-0.5, 0, 0.5].every((f) => [0, Math.max(0, out - 0.6)].every((o) =>
            grid.at(sx + nz * w * f - nx * o, sz - nx * w * f - nz * o) !== CELL.building))
            && spots.clear(sx, sz, w);
          if (free) {
            signs++;
            spots.add(sx, sz, w);
            const seed = hash1(bi * 67 + i) * 0.98;
            g.tiltSign(sx, sz, 4.0, w, h, lean, signBack, pict ? offer * 3 + 256 : word, SURF.sign + seed, nx, nz);
            const nc = neonCols[neonIndex(seed)];
            addLight(sx + nx * 1.5, sz + nz * 1.5, 5.5, nc, 0.55);
            addGlint(sx, sz, 4.4, w * Math.abs(nz) + 0.5, nc, 1.6);
          }
        }
        // Lit shopfronts spill warm light over the pavement.
        for (let t = 2; t < len - 1; t += 5) {
          addLight(ax + dx * t + nx * 2.4, az + dz * t + nz * 2.4, 4.8, shopLight, 0.4);
          addGlint(ax + dx * t + nx * 0.3, az + dz * t + nz * 0.3, 3.4, Math.min(4, len) * Math.abs(nz) + 0.6, shopLight, 0.9);
        }
      }
      u += len;
    }
    // Roof: pitched on small houses, flat concrete slabs elsewhere.
    if (houseLike && n === 4) hipRoof(g, r, b.h, roof, s);
    else polygon(g, r, b.h, roof, SURF.roof + s * 0.98, b.holes);
    // Courtyard walls face into the courtyard.
    for (const hr of b.holes ?? []) {
      const hn = hr.length / 2, hccw = ringArea(hr) > 0;
      let hu = 0;
      for (let i = 0; i < hn; i++) {
        const j = (i + 1) % hn;
        const ax = hr[i * 2], az = hr[i * 2 + 1], bx = hr[j * 2], bz2 = hr[j * 2 + 1];
        const len = Math.hypot(bx - ax, bz2 - az);
        if (len < 0.01) continue;
        const dx = (bx - ax) / len, dz = (bz2 - az) / len;
        g.wall(ax, az, bx, bz2, y0, wallTop, hccw ? -dz : dz, hccw ? dx : -dx, base, hu, hu + len, b.h, (b.kind === BK.shrine ? SURF.plain : SURF.wall) + s * 0.98);
        hu += len;
      }
    }
    if (!longest) continue;
    // The floor plan the cutaway shows: rooms, partitions and furniture, aligned with the long wall.
    if (y0 === 0) {
      const ik = houseLike ? INTERIOR.house : b.kind === BK.shrine ? INTERIOR.shrine : b.kind === BK.station ? INTERIOR.station
        : tower || b.h > 30 ? INTERIOR.office : shopOK && fronts.length ? INTERIOR.shop : INTERIOR.generic;
      const fc = ik === INTERIOR.house ? floorCols[s2 < 0.5 ? 1 : 3] : ik === INTERIOR.shrine ? floorCols[5] : ik === INTERIOR.office ? floorCols[s2 < 0.6 ? 2 : 6]
        : ik === INTERIOR.station ? floorCols[4] : ik === INTERIOR.shop ? floorCols[s2 < 0.6 ? 0 : 4] : floorCols[Math.floor(s2 * floorCols.length)];
      // aFac.z = kind + 10 x height: the shader moves the plan up to the clip plane on clipped towers.
      floorPlan(g, r, 0.1, fc, longest.ax, longest.az, longest.dx, longest.dz, ik + 10 * Math.round(b.h), SURF.floor + s * 0.98, b.holes);
    }
    const ang = Math.atan2(longest.dz, longest.dx);
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const R = rng(bi * 13 + 1);
    const fits = (px: number, pz: number, hx: number, hz: number) => {
      for (const [u0, v0] of [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]) if (!pointInRing(px + u0 * ca - v0 * sa, pz + u0 * sa + v0 * ca, r)) return false;
      return true;
    };
    const rad = Math.sqrt(area) * 0.32;
    // Rooftop clutter: lift housings, water tanks, rows of AC condensers.
    if (!houseLike && !lm?.bare && area > 80 && b.h > 6 && b.kind !== BK.shrine) {
      if (b.h > 14 && area > 220 && R() < 0.75) {
        for (let t = 0; t < 3; t++) {
          const px = b.cx + (R() - 0.5) * rad, pz = b.cz + (R() - 0.5) * rad;
          const hx = 1.4 + R() * 1.6, hz = 1.4 + R() * 1.2;
          if (!fits(px, pz, hx, hz)) continue;
          g.box(px, pz, b.h, b.h + 2.6 + R() * 1.2, hx, hz, ang, base.clone().multiplyScalar(0.92), SURF.plain, roof.clone().multiplyScalar(0.95));
          break;
        }
      }
      if (R() < 0.4) {
        const px = b.cx + (R() - 0.5) * 2 * rad, pz = b.cz + (R() - 0.5) * 2 * rad;
        const hx = 0.7 + R() * 0.5;
        if (fits(px, pz, hx, hx)) g.box(px, pz, b.h, b.h + 1.6 + R() * 1.2, hx, hx * 0.9, ang, tankCols[Math.floor(R() * 3)]);
      }
      const rows = Math.min(4, 1 + Math.floor(area / 320 + R()));
      for (let k = 0; k < rows; k++) {
        const px = b.cx + (R() - 0.5) * 2 * rad, pz = b.cz + (R() - 0.5) * 2 * rad;
        const half = 0.8 + R() * 1.6;
        if (!fits(px, pz, half, 0.4)) continue;
        g.box(px, pz, b.h, b.h + 0.75, half, 0.32, ang, k % 2 ? acCol : acDark, SURF.plain, acCol);
      }
      // A light steampunk touch: brass boiler chimneys puffing steam on some mid-rise roofs.
      if (b.h < 45 && R() < 0.14) {
        const px = b.cx + (R() - 0.5) * 2 * rad, pz = b.cz + (R() - 0.5) * 2 * rad;
        if (fits(px, pz, 0.5, 0.5)) {
          const top = b.h + 2.2 + R() * 2;
          g.cyl(px, pz, b.h, top, 0.26, 6, brass, SURF.metal, brassDark);
          g.cyl(px, pz, top - 0.35, top, 0.36, 6, brassDark, SURF.plain, brassDark);
          g.blob(px, top + 1.1, pz, 0.9, 1.6, steamCol, SURF.steam + R() * 0.98);
        }
      }
    }
    if (houseLike || b.kind === BK.shrine || b.kind === BK.school || lm?.bare) continue;
    // Night neon seen from above: tubes along the parapets over the street, and word signs on the
    // roof, leaning back to face the camera.
    if (shopOK && !b.out && flatRoof && b.h > 6 && hash1(bi * 41 + 7) < 0.35 + bz * 0.9) {
      const tc = neonCols[Math.floor(hash1(bi * 43 + 1) * neonCols.length)];
      for (const e of fronts) {
        if (e.len < 3) continue;
        const mx = e.ax + e.dx * e.len / 2 - e.nx * 0.12, mz = e.az + e.dz * e.len / 2 - e.nz * 0.12;
        g.box(mx, mz, wallTop, wallTop + 0.14, e.len / 2, 0.08, Math.atan2(e.dz, e.dx), tc, SURF.tube + hash1(bi * 47) * 0.98);
      }
    }
    if (offer >= 0 && !b.out && flatRoof && b.h > 7 && b.h < 40 && area > 90 && hash1(bi * 53 + 3) < 0.25 + bz * 0.7) {
      // The offer's lead word with its pictogram, or now and then the pictogram alone, big.
      const pict = hash1(bi * 59 + 2) < 0.3;
      const word = offer * 3;
      const n = pict ? 1 : WORD_LEN[word];
      const cs = (pict ? 3 : 1.4) + hash1(bi * 61) * 1.2;
      const w = cs * (n + 0.3), h = cs / 0.76, lean = 0.85;
      const depth = Math.sin(lean) * h;
      for (const oz of [rad * 0.7, rad * 0.35, 0]) {
        const cx = b.cx, cz = b.cz + oz + depth / 2;
        if (!(pointInRing(cx - w / 2, cz, r) && pointInRing(cx + w / 2, cz, r) && pointInRing(cx - w / 2, cz - depth, r) && pointInRing(cx + w / 2, cz - depth, r))) continue;
        const y0 = b.h + 0.9;
        for (const ox of [-w * 0.4, w * 0.4]) {
          g.box(cx + ox, cz - 0.1, b.h, y0 + 0.05, 0.07, 0.07, 0, frame);
          g.box(cx + ox, cz - depth + 0.15, b.h, y0 + Math.cos(lean) * h, 0.07, 0.07, 0, frame);
        }
        g.tiltSign(cx, cz, y0, w, h, lean, signBack, word + (pict ? 256 : 0), SURF.sign + hash1(bi * 67 + 5) * 0.98);
        break;
      }
    }
    // Busy streets: vertical sign towers (flat billboards are gone: seen this steeply they squash into
    // noise; the tipped-back signs replace them).
    const usable = fronts.filter((e) => e.len > 4);
    // Blade signs stand out from the wall: only readable on walls seen side-on (east or west).
    const sideOn = usable.filter((e) => Math.abs(e.nz) < 0.55);
    if (!usable.length || bz <= 0) continue;
    if (b.h > 9 && shopOK) {
      // Narrow zakkyo buildings always carry at least one vertical kanban, like the real side streets.
      // At most two, so the busy streets stay readable.
      const count = Math.max(Math.min(2, Math.floor(bz * 2.4 + s2 * 0.8)), area < 260 && b.h > 11 && s < 0.75 ? 1 : 0);
      for (let k = 0; k < (sideOn.length ? count : 0); k++) {
        const e = sideOn[k % sideOn.length];
        const t = 1 + ((Math.floor(k / sideOn.length) + 0.5 + (hash1(bi * 5 + k) - 0.5) * 0.6) / Math.ceil(count / sideOn.length)) * (e.len - 2);
        const neon = neonCols[Math.floor(hash1(bi * 5 + k * 3) * neonCols.length)];
        const top = Math.min(b.h - 0.5, 4 + 5 + hash1(bi * 9 + k) * 13);
        if (top < 7) continue;
        const kx = e.ax + e.dx * t + e.nx * 0.75, kz = e.az + e.dz * t + e.nz * 0.75;
        if (!spots.clear(kx, kz, 1.6)) continue;
        spots.add(kx, kz, 1.6);
        g.box(e.ax + e.dx * t + e.nx * 0.75, e.az + e.dz * t + e.nz * 0.75, 3.9, top, 0.62, 0.17, Math.atan2(e.nz, e.nx), neon, SURF.neon + hash1(bi * 3 + k) * 0.98, undefined, top + 1000 * (offer + 1));
        addLight(e.ax + e.dx * t + e.nx * 2.2, e.az + e.dz * t + e.nz * 2.2, 6, neon, 0.6);
        addGlint(e.ax + e.dx * t + e.nx * 0.75, e.az + e.dz * t + e.nz * 0.75, (3.9 + top) / 2, 1.3, neon, 2.4);
      }
    }

  }

  stage('buildings');
  // ------------------------------------------------------------ trees
  const treeCols = PAL.tree.map(C);
  const plant = (x: number, z: number, R: () => number, big: number, street: boolean) => {
    const g = chunk(x, z).solid;
    const k = R();
    // Lifted from the daylight palette, or the crowns sink to black holes in the night grade.
    const col = treeCols[k < 0.02 ? 4 : street && k < 0.08 ? 5 : Math.floor(R() * 4)].clone().multiplyScalar(1.8);
    const rad = (1.6 + R() * 1.6) * big;
    g.blob(x, 3 + R() * 2.5 * big, z, rad, rad * 1.5, col, SURF.foliage + R() * 0.98);
  };
  const TR = rng(77);
  for (let i = 0; i < map.trees.length; i += 2) {
    const x = map.trees[i], z = map.trees[i + 1];
    if (grid.at(x, z) !== CELL.building) plant(x, z, TR, 1, true);
  }
  for (const a of map.areas) {
    if (a.kind !== AK.park && a.kind !== AK.forest && a.kind !== AK.shrine) continue;
    const area = Math.abs(ringArea(a.ring));
    const per = a.kind === AK.forest ? 55 : a.kind === AK.shrine ? 160 : 140;
    const count = Math.min(9000, Math.floor(area / per));
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < a.ring.length; i += 2) {
      minX = Math.min(minX, a.ring[i]); maxX = Math.max(maxX, a.ring[i]);
      minZ = Math.min(minZ, a.ring[i + 1]); maxZ = Math.max(maxZ, a.ring[i + 1]);
    }
    for (let k = 0, tries = 0; k < count && tries < count * 4; tries++) {
      const x = minX + TR() * (maxX - minX), z = minZ + TR() * (maxZ - minZ);
      if (!pointInRing(x, z, a.ring)) continue;
      const cell = grid.at(x, z);
      if (cell !== CELL.park && cell !== CELL.ground) continue;
      k++;
      plant(x, z, TR, a.kind === AK.forest ? 1.25 : 1, false);
    }
  }

  stage('trees');
  // ------------------------------------------------------------ props, doors, landmarks
  const wires = buildProps(map, grid, degree, chunk);
  stage('props');
  buildDoors(map, chunk);
  buildLandmarks(map, degree, chunk);
  stage('doors+landmarks');
  buildBorder(map, chunk);
  stage('border+scenery');

  // ------------------------------------------------------------ meshes
  const group = new Group();
  const solidMat = solidMaterial();
  const groundMat = groundMaterial();
  const [minX, minZ, maxX, maxZ] = map.extent;
  const base = new Mesh(new PlaneGeometry(maxX - minX, maxZ - minZ).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2), groundMat);
  setColor(base, PAL.ground, GMAT.paving);
  group.add(base);
  const beyond = new Mesh(new PlaneGeometry(8000, 8000).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, -0.1, (minZ + maxZ) / 2), groundMat);
  setColor(beyond, PAL.beyond, GMAT.plain);
  group.add(beyond);
  let tris = 0;
  for (const c of chunks.values()) {
    const gg = c.ground.build(false);
    if (gg) { group.add(new Mesh(gg, groundMat)); tris += c.ground.idx.length / 3; }
    const sg = c.solid.build(true);
    if (sg) { group.add(new Mesh(sg, solidMat)); tris += c.solid.idx.length / 3; }
  }
  if (wires) group.add(wires);
  for (const m of group.children) m.matrixAutoUpdate = false;
  console.info(`city: ${chunks.size} chunks, ${(tris / 1e6).toFixed(2)}M triangles, ${map.props.length} props (${stages.join(', ')})`);
  return group;
}

/** Signs placed so far, binned by 16 m cell: clear() says whether a new one of width w fits at (x, z). */
function signSpots() {
  const bins = new Map<number, number[]>();
  const key = (i: number, j: number) => i * 100003 + j;
  return {
    clear(x: number, z: number, w: number): boolean {
      const ci = Math.floor(x / 16), cj = Math.floor(z / 16);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) {
        const b = bins.get(key(i, j));
        if (b) for (let q = 0; q < b.length; q += 3) if (Math.hypot(b[q] - x, b[q + 1] - z) < (b[q + 2] + w) / 2 + 0.6) return false;
      }
      return true;
    },
    add(x: number, z: number, w: number): void {
      const k = key(Math.floor(x / 16), Math.floor(z / 16));
      let b = bins.get(k);
      if (!b) bins.set(k, (b = []));
      b.push(x, z, w);
    },
  };
}

/** The palette entry the shader's neonCol(seed) picks, so a sign's light matches its tubes. */
function neonIndex(k: number): number {
  return k < 0.18 ? 0 : k < 0.36 ? 1 : k < 0.52 ? 2 : k < 0.68 ? 3 : k < 0.84 ? 4 : 5;
}

/** Shop awnings along one street frontage: a few coloured canvas strips over the pavement, 2.55 m up. */
function awnings(g: GeoBuilder, e: { ax: number; az: number; dx: number; dz: number; nx: number; nz: number; len: number }, R: () => number): void {
  const cols = PAL.awnings;
  const ang = Math.atan2(e.dz, e.dx);
  let t = 0.5 + R() * 1.5;
  let made = 0;
  while (t < e.len - 2.5 && made < 4) {
    const w = 2.4 + R() * 2.8;
    if (t + w > e.len - 0.4) break;
    if (R() < 0.5) {
      const col = new Color(cols[Math.floor(R() * cols.length)]);
      const m = t + w / 2, d = 0.42 + R() * 0.25;
      const cx = e.ax + e.dx * m + e.nx * (d + 0.03), cz = e.az + e.dz * m + e.nz * (d + 0.03);
      g.box(cx, cz, 2.5, 2.72, w / 2, d, ang, col.clone().multiplyScalar(0.8), SURF.plain, col);
      made++;
    }
    t += w + 0.6 + R() * 2;
  }
}

/** The interior floor under a building, with local axes along its longest wall for the floor-plan shader. */
function floorPlan(g: GeoBuilder, ring: Float32Array, y: number, col: Color, ox: number, oz: number, dx: number, dz: number, kind: number, type: number, holes?: Float32Array[]): void {
  const t = triangulate(ring, holes);
  if (!t) return;
  const { pts, tris } = t;
  const base = g.vertexCount;
  for (const p of pts) {
    const rx = p.x - ox, rz = p.y - oz;
    g.vert(p.x, y, p.y, 0, 1, 0, col, rx * dx + rz * dz, -rx * dz + rz * dx, kind, type);
  }
  for (const tr of tris) g.tri(base + tr[0], base + tr[1], base + tr[2], 0, 1, 0);
}

/** A hipped roof on a four-cornered house: a ridge along the long side, tiles sloping to every wall. */
function hipRoof(g: GeoBuilder, r: Float32Array, y: number, col: Color, s: number): void {
  let p = [0, 1, 2, 3].map((i) => [r[i * 2], r[i * 2 + 1]]);
  const l01 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), l12 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
  if (l12 > l01) p = [p[1], p[2], p[3], p[0]];
  const short = Math.min(l01, l12);
  const m03 = [(p[0][0] + p[3][0]) / 2, (p[0][1] + p[3][1]) / 2], m12 = [(p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2];
  const L = Math.hypot(m12[0] - m03[0], m12[1] - m03[1]) || 1;
  const ux = (m12[0] - m03[0]) / L, uz = (m12[1] - m03[1]) / L;
  const inset = Math.min(short / 2, L / 2 - 0.05);
  const rise = Math.min(2.2, short * 0.32);
  const R0 = [m03[0] + ux * inset, y + rise, m03[1] + uz * inset], R1 = [m12[0] - ux * inset, y + rise, m12[1] - uz * inset];
  const P = p.map(([x, z]) => [x, y, z]);
  const type = SURF.roof + s * 0.98;
  const face = (pts: number[][]) => {
    const [a, b, c] = pts;
    let nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
    let ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    let nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const ids = pts.map((q) => g.vert(q[0], q[1], q[2], nx, ny, nz, col, 0, 0, 0, type));
    for (let k = 1; k + 1 < ids.length; k++) g.tri(ids[0], ids[k], ids[k + 1], nx, ny, nz);
  };
  face([P[0], P[1], R1, R0]);
  face([P[2], P[3], R0, R1]);
  face([P[1], P[2], R1]);
  face([P[3], P[0], R0]);
}

function setColor(m: Mesh, hex: string, mat: number): void {
  const g = m.geometry;
  const n = g.attributes.position.count;
  const c = new Color(hex);
  const a = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r * 255; a[i * 3 + 1] = c.g * 255; a[i * 3 + 2] = c.b * 255; }
  g.setAttribute('color', new BufferAttribute(a, 3, true));
  g.setAttribute('aMat', new BufferAttribute(new Uint8Array(n).fill(mat), 1));
}

// ---------------------------------------------------------------- primitives

/** Triangulates a ring with optional holes; the points come back contour first, then each hole. */
function triangulate(ring: Float32Array, holes?: Float32Array[]): { pts: Vector2[]; tris: number[][] } | null {
  const toV = (r: Float32Array) => { const o: Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new Vector2(r[i], r[i + 1])); return o; };
  const pts = toV(ring);
  const hs = (holes ?? []).map(toV);
  try {
    const tris = ShapeUtils.triangulateShape(pts, hs);
    return { pts: pts.concat(...hs), tris };
  } catch { return null; }
}

export function polygon(g: GeoBuilder, ring: Float32Array, y: number, col: Color, type: number = SURF.plain, holes?: Float32Array[]): void {
  const t = triangulate(ring, holes);
  if (!t) return;
  const { pts, tris } = t;
  const base = g.vertexCount;
  for (const p of pts) g.vert(p.x, y, p.y, 0, 1, 0, col, 0, 0, 0, type);
  for (const t of tris) g.tri(base + t[0], base + t[1], base + t[2], 0, 1, 0);
}

/** A flat band of width w along a polyline, with round joints (discs) so corners close. */
export function ribbon(g: GeoBuilder, pts: Float32Array, w: number, y: number, col: Color, joints: boolean): void {
  const h = w / 2;
  const n = pts.length / 2;
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const ox = (-(bz - az) / len) * h, oz = ((bx - ax) / len) * h;
    g.flat4([ax + ox, bx + ox, bx - ox, ax - ox], [az + oz, bz + oz, bz - oz, az - oz], y, col);
  }
  if (!joints || w < 1.5) return;
  const seg = w > 8 ? 12 : 8;
  for (let i = 0; i < n; i++) {
    const cx = pts[i * 2], cz = pts[i * 2 + 1];
    const c0 = g.vert(cx, y, cz, 0, 1, 0, col);
    const first = g.vertexCount;
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2;
      g.vert(cx + Math.cos(a) * h, y, cz + Math.sin(a) * h, 0, 1, 0, col);
    }
    for (let k = 0; k < seg; k++) g.tri(c0, first + k, first + ((k + 1) % seg), 0, 1, 0);
  }
}

/** Two thin lines either side of a polyline (rails, barriers). */
function offsetLines(g: GeoBuilder, pts: Float32Array, off: number, w: number, y: number, col: Color): void {
  const n = pts.length / 2;
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const px = -(bz - az) / len, pz = (bx - ax) / len;
    for (const s of [-1, 1]) strip(g, ax + px * off * s, az + pz * off * s, bx + px * off * s, bz + pz * off * s, w, y, col);
  }
}

function strip(g: GeoBuilder, ax: number, az: number, bx: number, bz: number, w: number, y: number, col: Color): void {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.01) return;
  const ox = (-(bz - az) / len) * (w / 2), oz = ((bx - ax) / len) * (w / 2);
  g.flat4([ax + ox, bx + ox, bx - ox, ax - ox], [az + oz, bz + oz, bz - oz, az - oz], y, col);
}

function zebraStripe(g: GeoBuilder, x: number, z: number, dx: number, dz: number, len: number, w: number, col: Color): void {
  // A stripe lying across direction (dx, dz): len along the perpendicular, w along (dx, dz).
  const px = -dz, pz = dx;
  strip(g, x - px * len / 2, z - pz * len / 2, x + px * len / 2, z + pz * len / 2, w, 0.075, col);
}

/** A crossing: stripes parallel to the road, spaced across its whole width. */
function zebraAcross(g: GeoBuilder, x: number, z: number, dx: number, dz: number, roadW: number, col: Color): void {
  const px = -dz, pz = dx;
  for (let s = -roadW / 2 + 0.5; s <= roadW / 2 - 0.4; s += 1.0) {
    const cx = x + px * s, cz = z + pz * s;
    strip(g, cx - dx * 1.6, cz - dz * 1.6, cx + dx * 1.6, cz + dz * 1.6, 0.5, 0.075, col);
  }
}

function stepsStripes(g: GeoBuilder, pts: Float32Array, w: number, y: number): void {
  const dark = new Color(PAL.steps).multiplyScalar(0.8);
  const n = pts.length / 2;
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const len = Math.hypot(bx - ax, bz - az);
    const dx = (bx - ax) / (len || 1), dz = (bz - az) / (len || 1);
    for (let s = 0.4; s < len; s += 0.8) {
      const cx = ax + dx * s, cz = az + dz * s;
      strip(g, cx + dz * w / 2, cz - dx * w / 2, cx - dz * w / 2, cz + dx * w / 2, 0.2, y, dark);
    }
  }
}

/** A deck on pillars along a polyline: viaducts and the elevated expressway. */
function elevatedLine(g: GeoBuilder, pts: Float32Array, w: number, y: number, col: Color, every: number, ok: (x: number, z: number) => boolean): void {
  const n = pts.length / 2;
  let acc = every / 2;
  const pillar = col.clone().multiplyScalar(0.85);
  for (let i = 0; i + 1 < n; i++) {
    const ax = pts[i * 2], az = pts[i * 2 + 1], bx = pts[i * 2 + 2], bz = pts[i * 2 + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.01) continue;
    const ang = Math.atan2(bz - az, bx - ax);
    g.box((ax + bx) / 2, (az + bz) / 2, y - 1, y, len / 2 + 0.3, w / 2, ang, col);
    while (acc < len) {
      const t = acc / len;
      const px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      if (ok(px, pz)) { g.box(px, pz, 0, y - 1, 0.8, 0.8, ang, pillar); acc += every; }
      else acc += 3; // slide along until the pillar clears the street
    }
    acc -= len;
  }
}

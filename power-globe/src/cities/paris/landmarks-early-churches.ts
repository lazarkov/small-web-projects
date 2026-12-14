import { Vector3 } from 'three';
import type { Mat } from '../../city/layers/old-kit';

import { FLOOD, P, SLATE, arched, box, colonnade, dome, drum, flyer, frustum, recess, ring, roof, rose, spire, sub, windows } from './landmarks-early-parts';
import { NOW, Site, type Ctx } from './landmarks-early-site';

/**
 * Paris's churches before 1900, modelled at their true places and sizes:
 * Notre-Dame (and the Merovingian cathedral of Saint-Étienne before it), the
 * Sainte-Chapelle, Saint-Denis, Saint-Germain-des-Prés, the abbey of
 * Sainte-Geneviève and its Tour Clovis, Saint-Étienne-du-Mont,
 * Saint-Germain-l'Auxerrois, Saint-Gervais, Saint-Eustache, Saint-Sulpice,
 * the Tour Saint-Jacques, the domes of the Sorbonne, the Val-de-Grâce, the
 * Invalides and the Panthéon, the Madeleine, Saint-Augustin and Sacré-Cœur.
 * Local frames: -z toward `heading` (the apse, for a church), +z the
 * west front; metres.
 */

const LEAD = P.lead;

// ---------------------------------------------------------------- a Gothic church

interface Gothic {
  /** Central vessel half-width, wall and ridge height; z from front to the apse's centre. */
  hw: number;
  wall: number;
  ridge: number;
  z0: number;
  z1: number;
  /** Aisles' outer half-width and height (0: none); a second, lower aisle or chapels. */
  aisle: number;
  aisleH: number;
  chapel?: number;
  chapelH?: number;
  /** Transept: centre z, half-length along z, arms' half-span in x (0: none). */
  tz?: number;
  td?: number;
  tx?: number;
  /** Apse: round (true) or flat east end. */
  apse?: boolean;
  /** Flying buttresses every this many metres (0: none). */
  flyers?: number;
  stone?: number;
  roofCol?: number;
  /** Clerestory and aisle windows. */
  lancets?: boolean;
}

/** The body of a Gothic church: nave and choir, aisles, chapels, transept, apse, buttresses; without its roofs (gothicRoofs). */
function gothicBody(kit: Ctx['kit'], g: Gothic, lite: boolean): void {
  const col = g.stone ?? P.lime;
  const L = g.z0 - g.z1;
  const zc = (g.z0 + g.z1) / 2;
  box(kit, FLOOD, col, g.hw * 2, g.wall, L, 0, 0, zc);
  if (g.apse) drum(kit, FLOOD, col, g.hw, g.wall, 0, 0, g.z1, 9, g.hw, Math.PI, Math.PI / 2);
  if (g.aisle > g.hw) {
    for (const s of [-1, 1]) box(kit, FLOOD, col, g.aisle - g.hw, g.aisleH, L, (s * (g.aisle + g.hw)) / 2, 0, zc);
    if (g.apse) drum(kit, FLOOD, col, g.aisle, g.aisleH, 0, 0, g.z1, 11, g.aisle, Math.PI, Math.PI / 2);
  }
  if (g.chapel && g.chapel > g.aisle) {
    for (const s of [-1, 1]) box(kit, FLOOD, col, g.chapel - g.aisle, g.chapelH ?? 10, L, (s * (g.chapel + g.aisle)) / 2, 0, zc);
    if (g.apse) drum(kit, FLOOD, col, g.chapel, g.chapelH ?? 10, 0, 0, g.z1, 13, g.chapel, Math.PI, Math.PI / 2);
  }
  if (g.tx && g.tz !== undefined && g.td) {
    box(kit, FLOOD, col, g.tx * 2, g.wall, g.td * 2, 0, 0, g.tz);
    if (!lite)
      for (const s of [-1, 1]) {
        rose(kit, Math.min(g.td * 0.45, g.wall * 0.2), [s * g.tx, g.wall * 0.68, g.tz], s, 0);
        recess(kit, { axis: 'z', at: s * g.tx, dir: s as 1 | -1, from: 0, to: 0 }, g.tz, g.td * 0.5, 0, g.wall * 0.32);
      }
  }
  if (g.lancets !== false && !lite) {
    const cl = { y0: g.wall * 0.66, pitch: 0, rows: 1, bay: 6.5, w: 2.6, h: g.wall * 0.26, top: 'point' as const };
    for (const s of [-1, 1] as const) {
      windows(kit, { axis: 'z', at: s * g.hw, dir: s, from: g.z1, to: g.z0 }, { ...cl, skip: (i) => g.tz !== undefined && !!g.td && Math.abs(g.z1 + (i + 0.5) * 6.5 - g.tz) < g.td });
      const ow = Math.max(g.aisle, g.chapel ?? 0);
      if (ow > g.hw) windows(kit, { axis: 'z', at: s * ow, dir: s, from: g.z1, to: g.z0 }, { y0: 2.5, pitch: 0, rows: 1, bay: 6.5, w: 2.8, h: Math.max(g.aisleH, g.chapelH ?? 0) * 0.55, top: 'point', skip: (i) => g.tz !== undefined && !!g.td && Math.abs(g.z1 + (i + 0.5) * 6.5 - g.tz) < g.td + 1 });
    }
  }
}

/** A Gothic church's flying buttresses and their piers (skipZ: bays left without). */
function gothicFlyers(kit: Ctx['kit'], g: Gothic, lite: boolean, skipZ?: (z: number) => boolean): void {
  const col = g.stone ?? P.lime;
  const outer = Math.max(g.aisle, g.chapel ?? 0);
  if (g.flyers && outer > g.hw) {
    const pierH = Math.max(g.aisleH, g.chapelH ?? 0) + 5;
    for (let z = g.z0 - 4; z > g.z1 + 2; z -= g.flyers) {
      if (g.tz !== undefined && g.td && Math.abs(z - g.tz) < g.td + 2) continue;
      if (skipZ?.(z)) continue;
      for (const s of [-1, 1]) {
        box(kit, FLOOD, col, 1.6, pierH, 2.6, s * (outer + 0.4), 0, z);
        if (!lite) kit.cyl(FLOOD, col, 0, 0.9, 3.5, s * (outer + 0.4), pierH, z, 4);
        flyer(kit, FLOOD, col, [s * (outer + 0.2), pierH - 1, z], [s * (g.hw + 0.4), g.wall - 2, z], 1.0);
      }
    }
    if (g.apse)
      for (let k = 1; k < 7; k++) {
        const ang = (Math.PI * k) / 7;
        const px = Math.cos(ang) * (outer + 0.4), pz = g.z1 - Math.sin(ang) * (outer + 0.4);
        box(kit, FLOOD, col, 1.6, pierH, 2.6, px, 0, pz, -ang + Math.PI / 2);
        flyer(kit, FLOOD, col, [px * 0.99, pierH - 1, g.z1 + (pz - g.z1) * 0.99], [Math.cos(ang) * (g.hw + 0.3), g.wall - 2, g.z1 - Math.sin(ang) * (g.hw + 0.3)], 1.0);
      }
  }
}

/** The roofs of a Gothic church (a separate piece: they burn, they are rebuilt). */
function gothicRoofs(kit: Ctx['kit'], g: Gothic): void {
  const rc = g.roofCol ?? LEAD;
  const L = g.z0 - g.z1;
  const zc = (g.z0 + g.z1) / 2;
  const rh = g.ridge - g.wall;
  roof(kit, SLATE, rc, g.hw * 2 + 0.8, L, rh, 0, g.wall, zc, 0, FLOOD, g.stone ?? P.lime);
  if (g.apse) spire(kit, SLATE, rc, g.hw + 0.4, rh, 0, g.wall, g.z1, 9);
  if (g.tx && g.tz !== undefined && g.td) sub(kit, 0, 0, g.tz, Math.PI / 2, () => roof(kit, SLATE, rc, g.td! * 2 + 0.8, g.tx! * 2, rh, 0, g.wall, 0, 0, FLOOD, g.stone ?? P.lime));
  if (g.aisle > g.hw) for (const s of [-1, 1]) roof(kit, SLATE, rc, g.aisle - g.hw + 0.6, L, 2.2, (s * (g.aisle + g.hw)) / 2, g.aisleH, zc, 0, FLOOD, g.stone ?? P.lime);
  if (g.chapel && g.chapel > g.aisle) for (const s of [-1, 1]) roof(kit, SLATE, rc, g.chapel - g.aisle + 0.6, L, 1.8, (s * (g.chapel + g.aisle)) / 2, g.chapelH ?? 10, zc, 0, FLOOD, g.stone ?? P.lime);
}

/** A square Gothic tower: w x d, from y to y + h, louvred lancets, corner buttresses; flat top with a parapet. */
function gothicTower(kit: Ctx['kit'], x: number, z: number, w: number, d: number, y: number, h: number, col: number, lite: boolean): void {
  box(kit, FLOOD, col, w, h, d, x, y, z);
  box(kit, FLOOD, col, w + 0.8, 1.4, d + 0.8, x, y + h, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(kit, FLOOD, col, 1.6, h * 0.92, 1.6, x + (sx * w) / 2, y, z + (sz * d) / 2);
  if (!lite)
    for (const s of [-1, 1] as const) {
      windows(kit, { axis: 'x', at: z + (s * d) / 2, dir: s, from: x - w / 2, to: x + w / 2 }, { y0: y + h * 0.12, pitch: 0, rows: 1, bay: w / 2, w: 2.1, h: h * 0.68, top: 'point', color: P.dark, mat: 'stone' });
      windows(kit, { axis: 'z', at: x + (s * w) / 2, dir: s, from: z - d / 2, to: z + d / 2 }, { y0: y + h * 0.12, pitch: 0, rows: 1, bay: d / 2, w: 2.1, h: h * 0.68, top: 'point', color: P.dark, mat: 'stone' });
    }
}

// ---------------------------------------------------------------- Notre-Dame

const ND: Gothic = { hw: 6.5, wall: 33, ridge: 43, z0: -12, z1: -106, aisle: 15, aisleH: 21, chapel: 24, chapelH: 11.5, tz: -67, td: 7, tx: 25, apse: true, flyers: 7 };

/** The spire over the crossing: an octagonal lead spire on a gabled base (Viollet-le-Duc's of 1859: 96 m; the 13th-century one: 78 m). */
function ndSpire(kit: Ctx['kit'], top: number): void {
  const b = ND.ridge - 1;
  drum(kit, SLATE, LEAD, 4.4, 13, 0, b, ND.tz!, 8);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    spire(kit, SLATE, LEAD, 0.9, 7, Math.cos(a) * 4.6, b + 10, ND.tz! + Math.sin(a) * 4.6, 4);
  }
  spire(kit, SLATE, LEAD, 3.9, top - b - 13, 0, b + 13, ND.tz!, 8);
}

export function notreDame({ kit, lite }: Ctx): void {
  // The west front's centre, looking along the nave to the apse (bearing 116).
  const s = new Site(kit, 2.34921, 48.85322, 116);

  // Saint-Étienne, the Merovingian cathedral under today's parvis (c. 540), pulled down as Notre-Dame rose.
  s.life({ from: 560, rise: 20, to: 1196, fall: 25 });
  box(kit, 'stone', P.roman, 14, 17, 62, 0, 0, 44);
  roof(kit, 'tile', P.terracotta, 14.8, 62, 6, 0, 17, 44, 0, 'stone', P.roman);
  for (const sx of [-1, 1]) {
    box(kit, 'stone', P.roman, 9, 9, 62, sx * 11.5, 0, 44);
    roof(kit, 'tile', P.terracotta, 9.6, 62, 2.2, sx * 11.5, 9, 44, 0, 'stone', P.roman);
  }
  drum(kit, 'stone', P.roman, 7, 17, 0, 0, 13, 9, 7, Math.PI, Math.PI / 2);

  // The choir and apse (1163-1182), then the nave (1182-1208).
  const choir: typeof ND = { ...ND, z0: -60 };
  const nave: typeof ND = { ...ND, z1: -60, apse: false, tz: undefined, tx: 0 };
  s.life({ from: 1182, rise: 19 });
  gothicBody(kit, { ...choir, chapel: 15, flyers: 0, tz: undefined, tx: 0 }, lite);
  s.life({ from: 1208, rise: 24 });
  gothicBody(kit, { ...nave, chapel: 15, flyers: 0 }, lite);
  // The transept and its rose windows (rebuilt 1250-1260).
  s.life({ from: 1260, rise: 35 });
  box(kit, FLOOD, P.lime, ND.tx! * 2, ND.wall, ND.td! * 2, 0, 0, ND.tz!);
  if (!lite)
    for (const sx of [-1, 1] as const) {
      rose(kit, 6.5, [sx * ND.tx!, 24, ND.tz!], sx, 0);
      recess(kit, { axis: 'z', at: sx * ND.tx!, dir: sx, from: 0, to: 0 }, ND.tz!, 6, 0, 12.5);
      windows(kit, { axis: 'z', at: sx * ND.tx!, dir: sx, from: ND.tz! - 6, to: ND.tz! + 6 }, { y0: 15, pitch: 0, rows: 1, bay: 1.5, w: 0.9, h: 3, top: 'point' });
    }
  // The chapels between the buttresses (1235-1320) and the flying buttresses of the 14th century.
  s.life({ from: 1320, rise: 85 });
  for (const sx of [-1, 1]) box(kit, FLOOD, P.lime, 9, 11.5, 94, sx * 19.5, 0, -59);
  drum(kit, FLOOD, P.lime, 24, 11.5, 0, 0, ND.z1, 15, 24, Math.PI, Math.PI / 2);
  s.life({ from: 1345, rise: 40 });
  gothicFlyers(kit, ND, lite);

  // The west front (1200-1250) and its towers (1220-1250).
  s.life({ from: 1225, rise: 26 });
  box(kit, FLOOD, P.limeWarm, 41, 43, 12.5, 0, 0, -6.2);
  for (const sx of [-1, 1]) box(kit, FLOOD, P.limeWarm, 2.4, 43, 14, sx * 20.6, 0, -6);
  box(kit, FLOOD, P.limeWarm, 42, 1.6, 13.5, 0, 16.5, -6.2);
  box(kit, FLOOD, P.limeWarm, 42, 1.2, 13.5, 0, 33.5, -6.2);
  if (!lite) {
    const F = { axis: 'x' as const, at: 0, dir: 1 as const, from: 0, to: 0 };
    recess(kit, F, 0, 8.4, 0, 14.5);
    recess(kit, F, -13.6, 7, 0, 12.5);
    recess(kit, F, 13.6, 7, 0, 12.5);
    // the Gallery of Kings, the great rose and the open gallery
    windows(kit, { ...F, from: -20, to: 20 }, { y0: 17.6, pitch: 0, rows: 1, bay: 1.43, w: 1.0, h: 3.6, top: 'round', color: P.dark, mat: 'stone' });
    rose(kit, 4.8, [0, 27.2, 0.05], 0, 1);
    for (const sx of [-1, 1]) windows(kit, { ...F, from: sx * 13.6 - 3.5, to: sx * 13.6 + 3.5 }, { y0: 22, pitch: 0, rows: 1, bay: 3.5, w: 2.2, h: 9, top: 'point' });
    windows(kit, { ...F, from: -20, to: 20 }, { y0: 35.2, pitch: 0, rows: 1, bay: 1.33, w: 0.75, h: 7, top: 'point', color: P.dark, mat: 'stone' });
  }
  s.life({ from: 1250, rise: 25 }, 43);
  for (const sx of [-1, 1]) gothicTower(kit, sx * 13.6, -6.2, 14.2, 12.5, 43, 25.5, P.limeWarm, lite);

  // The roofs: the "forest" of oak under lead (c. 1220), burned on 15 April 2019, and the new one of 2024.
  s.life({ from: 1220, rise: 40, to: 2019.3, fall: 0.06, burn: 2 }, ND.wall);
  gothicRoofs(kit, ND);
  s.life({ from: 2023.95, rise: 2 }, ND.wall);
  gothicRoofs(kit, ND);
  // The spires: the 13th-century one (taken down in 1786), Viollet-le-Duc's (1859, fell in the fire) and its copy (2024).
  s.life({ from: 1250, rise: 5, to: 1786, fall: 1 }, ND.ridge);
  ndSpire(kit, 78);
  s.life({ from: 1859.5, rise: 1.5, to: 2019.3, fall: 0.04, burn: 2 }, ND.ridge);
  ndSpire(kit, 96);
  s.life({ from: 2023.95, rise: 1 }, ND.ridge);
  ndSpire(kit, 96);
  // Scaffolding round the spire for its restoration (2018), kept through the fire and the rebuilding.
  if (!lite) {
    s.life({ from: 2018.7, rise: 0.4, to: 2023.55, fall: 0.4 }, ND.wall);
    scaffold(kit, 0, ND.tz!, 18, 16, ND.wall - 1, 72);
  }
}

/** A scaffold: a w x d frame of tubes from y0 to y1 round (x, z). */
export function scaffold(kit: Ctx['kit'], x: number, z: number, w: number, d: number, y0: number, y1: number): void {
  const col = 0x8d8f8c;
  const V = (a: number, b: number, y: number) => new Vector3(x + a, y, z + b);
  const xs = [-w / 2, -w / 6, w / 6, w / 2], zs = [-d / 2, -d / 6, d / 6, d / 2];
  for (const a of xs)
    for (const b of [zs[0], zs[3]]) kit.beam('metal', col, V(a, b, y0), V(a, b, y1), 0.25, 0.25);
  for (const b of zs.slice(1, 3)) for (const a of [xs[0], xs[3]]) kit.beam('metal', col, V(a, b, y0), V(a, b, y1), 0.25, 0.25);
  for (let y = y0 + 2; y <= y1; y += 4) {
    kit.beam('metal', col, V(-w / 2, -d / 2, y), V(w / 2, -d / 2, y), 0.2, 0.2);
    kit.beam('metal', col, V(-w / 2, d / 2, y), V(w / 2, d / 2, y), 0.2, 0.2);
    kit.beam('metal', col, V(-w / 2, -d / 2, y), V(-w / 2, d / 2, y), 0.2, 0.2);
    kit.beam('metal', col, V(w / 2, -d / 2, y), V(w / 2, d / 2, y), 0.2, 0.2);
  }
}

// ---------------------------------------------------------------- shared classical pieces

/** A temple front: n columns across w at z (facing +z), height colH from y, entablature and pediment. */
function portico(kit: Ctx['kit'], w: number, n: number, z: number, y: number, colH: number, depth: number, col: number, lite: boolean, rows = 1): void {
  const r = Math.min(1.1, (w / n) * 0.16);
  for (let k = 0; k < rows; k++) colonnade(kit, FLOOD, col, n, -w / 2 + r * 1.5, w / 2 - r * 1.5, z - r * 1.5 - (k * depth) / Math.max(1, rows), y, colH, r, lite ? 6 : 10);
  box(kit, FLOOD, col, w + 0.6, colH * 0.2, depth, 0, y + colH, z - depth / 2);
  roof(kit, SLATE, P.lead, w + 0.6, depth, colH * 0.32, 0, y + colH * 1.2, z - depth / 2, 0, FLOOD, col);
}

/** A dome on a drum: drum radius r from y (height dh) ringed by n columns, the dome (height h), a lantern to `top`. */
function domeOn(kit: Ctx['kit'], x: number, z: number, y: number, r: number, dh: number, h: number, top: number, o: { n?: number; mat?: Mat; color?: number; ribs?: number; stone?: number; lite: boolean }): void {
  const stone = o.stone ?? P.lime;
  drum(kit, FLOOD, stone, r, dh, x, y, z, o.lite ? 14 : 22);
  if (o.n && !o.lite) ring(kit, FLOOD, stone, o.n, r + 1.4, y, dh * 0.82, 0.55, x, z);
  if (o.n) drum(kit, FLOOD, stone, r + 2, dh * 0.18, x, y + dh * 0.82, z, o.lite ? 14 : 22);
  const mat = o.mat ?? SLATE;
  dome(kit, mat, o.color ?? P.lead, r * 1.02, h, x, y + dh, z, o.lite ? 14 : 22);
  if (o.ribs && !o.lite)
    for (let k = 0; k < o.ribs; k++) {
      const a = (k / o.ribs) * Math.PI * 2;
      for (let j = 0; j < 4; j++) {
        const t0 = (j / 4) * (Math.PI / 2), t1 = ((j + 1) / 4) * (Math.PI / 2);
        const p0 = new Vector3(x + Math.cos(a) * Math.cos(t0) * r * 1.04, y + dh + Math.sin(t0) * h * 1.02, z + Math.sin(a) * Math.cos(t0) * r * 1.04);
        const p1 = new Vector3(x + Math.cos(a) * Math.cos(t1) * r * 1.04, y + dh + Math.sin(t1) * h * 1.02, z + Math.sin(a) * Math.cos(t1) * r * 1.04);
        kit.beam('metal', P.gold, p0, p1, 0.5, 0.35);
      }
    }
  const ly = y + dh + h * 0.96;
  const lr = Math.max(1.2, r * 0.17);
  const lh = (top - ly) * 0.45;
  drum(kit, FLOOD, stone, lr, lh, x, ly, z, 8);
  dome(kit, mat, o.color ?? P.lead, lr * 1.1, lh * 0.5, x, ly + lh, z, 10);
  spire(kit, 'metal', P.gold, lr * 0.35, top - ly - lh * 1.5, x, ly + lh * 1.5, z, 6);
}

// ---------------------------------------------------------------- the Sainte-Chapelle

export function sainteChapelle({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.345029, 48.855386, 120);
  s.life({ from: 1247.95, rise: 6 });
  box(kit, FLOOD, P.lime, 17, 30, 30, 0, 0, 3);
  drum(kit, FLOOD, P.lime, 8.5, 30, 0, 0, -12, 7, 8.5, Math.PI, Math.PI / 2);
  for (let z = 15; z > -12; z -= 6) for (const sx of [-1, 1]) box(kit, FLOOD, P.lime, 1.6, 31, 2.4, sx * 9.2, 0, z);
  box(kit, FLOOD, P.lime, 17.4, 15, 4, 0, 0, 20);
  roof(kit, SLATE, P.lead, 17.6, 4.2, 4, 0, 15, 20, 0, FLOOD, P.lime);
  for (const sx of [-1, 1]) {
    drum(kit, FLOOD, P.lime, 1.7, 33, sx * 8.8, 0, 18, 8);
    spire(kit, SLATE, P.lead, 1.9, 7, sx * 8.8, 33, 18, 8);
  }
  if (!lite) {
    for (const sx of [-1, 1] as const) {
      windows(kit, { axis: 'z', at: sx * 8.5, dir: sx, from: -12, to: 18 }, { y0: 12, pitch: 0, rows: 1, bay: 6, w: 4.4, h: 16, top: 'point', color: 0x2c2a44 });
      windows(kit, { axis: 'z', at: sx * 8.5, dir: sx, from: -12, to: 18 }, { y0: 2.5, pitch: 0, rows: 1, bay: 6, w: 2.2, h: 4, top: 'point' });
    }
    rose(kit, 4.6, [0, 23, 18.05], 0, 1, 0x2c2a44);
  }
  s.life({ from: 1247.95, rise: 3 }, 30);
  roof(kit, SLATE, 0x5e6a80, 17.8, 30.5, 12.5, 0, 30, 3, 0, FLOOD, P.lime);
  spire(kit, SLATE, 0x5e6a80, 8.9, 12.5, 0, 30, -12, 7);
  // the flèche over the roof: burned 1630, rebuilt 1671, pulled down 1793, Lassus's of 1853
  for (const [from, to] of [[1248.4, 1630], [1671, 1793], [1853, NOW]] as [number, number][]) {
    s.life({ from, rise: 1.5, to, fall: 0.5 }, 40);
    drum(kit, SLATE, 0x5e6a80, 2.4, 7, 0, 40, 0, 8);
    spire(kit, SLATE, 0x5e6a80, 2.2, 28, 0, 47, 0, 8);
    spire(kit, 'metal', P.gold, 0.35, 3, 0, 74.5, 0, 4);
  }
}

// ---------------------------------------------------------------- Saint-Denis

export function saintDenis({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.359757, 48.935477, 112);
  const G: Gothic = { hw: 6.5, wall: 29, ridge: 38, z0: 47, z1: -45, aisle: 14, aisleH: 13, chapel: 18, chapelH: 10, tz: -8, td: 7, tx: 24, apse: true, flyers: 7, stone: P.limeOld };
  // Suger's choir (1140-1144), the nave and transept (1231-1281)
  s.life({ from: 1144, rise: 4 });
  gothicBody(kit, { ...G, z0: -15, tz: undefined, tx: 0, flyers: 0 }, lite);
  s.life({ from: 1281, rise: 50 });
  gothicBody(kit, { ...G, z1: -15, apse: false }, lite);
  gothicFlyers(kit, G, lite);
  s.life({ from: 1281, rise: 30 }, G.wall);
  gothicRoofs(kit, G);
  // the west front (1140) and its towers; the north tower and its spire, struck by storms, were taken down in 1846
  s.life({ from: 1140, rise: 5 });
  box(kit, FLOOD, P.limeOld, 34, 31, 10, 0, 0, 52);
  if (!lite) {
    const F = { axis: 'x' as const, at: 57, dir: 1 as const, from: 0, to: 0 };
    for (const x of [-10, 0, 10]) recess(kit, F, x, x ? 4.5 : 6, 0, x ? 9 : 11);
    rose(kit, 3.5, [0, 21, 57], 0, 1);
  }
  s.life({ from: 1150, rise: 10 }, 31);
  gothicTower(kit, 10, 52, 10, 10, 31, 27, P.limeOld, lite);
  s.life({ from: 1219, rise: 15, to: 1846.6, fall: 0.6 }, 31);
  gothicTower(kit, -10, 52, 10, 10, 31, 22, P.limeOld, lite);
  spire(kit, FLOOD, P.limeOld, 5.6, 33, -10, 53, 52, 8);
}

// ---------------------------------------------------------------- the old abbeys and parish churches

export function saintGermainDesPres({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.33446, 48.85396, 99);
  const nave: Gothic = { hw: 5, wall: 19, ridge: 26, z0: 28, z1: -10, aisle: 10, aisleH: 10, stone: P.limeOld, lancets: true };
  const choir: Gothic = { hw: 5, wall: 21, ridge: 28, z0: -10, z1: -30, aisle: 10, aisleH: 11, chapel: 13, chapelH: 8, apse: true, flyers: 5, stone: P.limeOld };
  s.life({ from: 1014, rise: 24 });
  gothicBody(kit, nave, lite);
  gothicRoofs(kit, nave);
  box(kit, FLOOD, P.limeOld, 10, 35, 10, 0, 0, 33);
  if (!lite) recess(kit, { axis: 'x', at: 38, dir: 1, from: 0, to: 0 }, 0, 3.5, 0, 6);
  s.life({ from: 1000, rise: 30 }, 35);
  spire(kit, SLATE, P.slate, 5.2, 15, 0, 35, 33, 8);
  s.life({ from: 1163, rise: 18 });
  gothicBody(kit, choir, lite);
  gothicFlyers(kit, choir, lite);
  gothicRoofs(kit, choir);
  // the two towers either side of the choir (taken down in 1822)
  s.life({ from: 1163, rise: 18, to: 1822, fall: 1 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.limeOld, 6, 28, 6, sx * 8, 0, -12);
    spire(kit, SLATE, P.slate, 4.2, 8, sx * 8, 28, -12, 4);
  }
}

export function sainteGenevieve({ kit, lite }: Ctx): void {
  // Clovis's church of the Holy Apostles (c. 510), where he and Geneviève were buried; burned by the Vikings in 857.
  const s = new Site(kit, 2.3474, 48.84612, 100);
  s.life({ from: 520, rise: 15, to: 857, fall: 2, burn: 1 });
  box(kit, 'stone', P.roman, 13, 13, 42, 0, 0, 0);
  roof(kit, 'tile', P.terracotta, 13.6, 42, 5, 0, 13, 0, 0, 'stone', P.roman);
  // the abbey church (rebuilt from 1100, its nave cut by the rue Clovis in 1807)
  const G: Gothic = { hw: 6, wall: 18, ridge: 27, z0: 34, z1: -28, aisle: 11, aisleH: 10, apse: true, stone: P.limeOld };
  s.life({ from: 1180, rise: 70, to: 1802, fall: 4 });
  gothicBody(kit, G, lite);
  gothicRoofs(kit, G);
  // the Tour Clovis, its bell tower, still standing in the Lycée Henri-IV
  const t = new Site(kit, 2.34766, 48.84598, 100);
  t.life({ from: 1150, rise: 50 });
  box(kit, FLOOD, P.limeOld, 9, 27, 9);
  t.life({ from: 1420, rise: 30 }, 27);
  gothicTower(kit, 0, 0, 8, 8, 27, 14, P.limeOld, lite);
  spire(kit, SLATE, P.slate, 5, 6, 0, 42.4, 0, 4);
}

export function saintEtienneDuMont({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.34808, 48.84653, 104);
  const G: Gothic = { hw: 7, wall: 24, ridge: 33, z0: 28, z1: -28, aisle: 12.5, aisleH: 18, apse: true, flyers: 0 };
  s.life({ from: 1586, rise: 90 });
  gothicBody(kit, G, lite);
  s.life({ from: 1590, rise: 50 }, G.wall);
  gothicRoofs(kit, G);
  s.life({ from: 1622, rise: 12 });
  box(kit, FLOOD, P.limeWarm, 18, 30, 4, 0, 0, 30);
  roof(kit, FLOOD, P.limeWarm, 18, 4, 8, 0, 30, 30, 0);
  if (!lite) {
    recess(kit, { axis: 'x', at: 32, dir: 1, from: 0, to: 0 }, 0, 4.5, 0, 9);
    rose(kit, 2.6, [0, 19, 32], 0, 1);
  }
  s.life({ from: 1530, rise: 30 });
  box(kit, FLOOD, P.limeWarm, 7, 40, 7, -11.5, 0, 24);
  drum(kit, FLOOD, P.limeWarm, 2.6, 5, -11.5, 40, 24, 8);
  dome(kit, SLATE, P.slate, 2.8, 2.6, -11.5, 45, 24, 10);
}

export function saintGermainAuxerrois({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.3408, 48.8597, 115);
  const G: Gothic = { hw: 6.5, wall: 20, ridge: 29, z0: 30, z1: -34, aisle: 12, aisleH: 13, chapel: 17, chapelH: 9, apse: true, flyers: 0 };
  s.life({ from: 1440, rise: 80 });
  gothicBody(kit, G, lite);
  gothicRoofs(kit, G);
  // the porch facing the Louvre (1435-1439) and the Romanesque bell tower whose bell rang on 24 August 1572
  s.life({ from: 1439, rise: 4 });
  arched(kit, FLOOD, P.limeOld, 26, 7, 10, [-8, -4, 0, 4, 8].map((at) => ({ at, span: 3, spring: 4.5, rise: 1.5 })), 0, 0, 33.5, 4, P.dark);
  roof(kit, SLATE, P.slate, 26.5, 7.5, 3, 0, 10, 33.5, 0.3);
  s.life({ from: 1170, rise: 20 });
  box(kit, FLOOD, P.limeOld, 7, 32, 7, 14.5, 0, -8);
  spire(kit, SLATE, P.slate, 5, 7, 14.5, 32, -8, 4);
}

export function saintGervais({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.35473, 48.8555, 123);
  const G: Gothic = { hw: 7, wall: 26, ridge: 35, z0: 34, z1: -36, aisle: 14, aisleH: 14, apse: true, flyers: 7 };
  s.life({ from: 1620, rise: 120 });
  gothicBody(kit, G, lite);
  gothicFlyers(kit, G, lite);
  gothicRoofs(kit, G);
  // the first classical front in Paris (1616-1620): three orders, one over another
  s.life({ from: 1621, rise: 5 });
  box(kit, FLOOD, P.limeWarm, 20, 14, 4, 0, 0, 36);
  box(kit, FLOOD, P.limeWarm, 15, 13, 4, 0, 14, 36);
  box(kit, FLOOD, P.limeWarm, 10, 12, 4, 0, 27, 36);
  roof(kit, FLOOD, P.limeWarm, 10.4, 4.2, 4, 0, 39, 36);
  if (!lite) {
    colonnade(kit, FLOOD, P.limeWarm, 8, -9, 9, 38.4, 0, 13, 0.55);
    colonnade(kit, FLOOD, P.limeWarm, 6, -6.8, 6.8, 38.4, 14, 12, 0.5);
    colonnade(kit, FLOOD, P.limeWarm, 4, -4.4, 4.4, 38.4, 27, 11, 0.45);
  }
  s.life({ from: 1520, rise: 40 });
  gothicTower(kit, 13, -6, 8, 8, 0, 40, P.limeOld, lite);
}

export function saintEustache({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.345198, 48.863395, 98);
  const G: Gothic = { hw: 7, wall: 33, ridge: 46, z0: 44, z1: -40, aisle: 15, aisleH: 22, chapel: 22, chapelH: 12, tz: 6, td: 7, tx: 23, apse: true, flyers: 7 };
  s.life({ from: 1632, rise: 100 });
  gothicBody(kit, G, lite);
  gothicFlyers(kit, G, lite);
  s.life({ from: 1640, rise: 80 }, G.wall);
  gothicRoofs(kit, G);
  drum(kit, SLATE, P.lead, 2.6, 6, 0, G.ridge - 1, G.tz!, 8);
  spire(kit, SLATE, P.lead, 2.6, 10, 0, G.ridge + 5, G.tz!, 8);
  // the classical west front (1754-1788), its north tower finished, the south one never
  s.life({ from: 1788, rise: 34 });
  box(kit, FLOOD, P.limeWarm, 44, 30, 8, 0, 0, 48);
  if (!lite) {
    colonnade(kit, FLOOD, P.limeWarm, 4, -6, 6, 52.6, 0, 14, 0.8);
    colonnade(kit, FLOOD, P.limeWarm, 4, -6, 6, 52.6, 15, 12, 0.7);
    recess(kit, { axis: 'x', at: 52, dir: 1, from: 0, to: 0 }, 0, 5, 0, 10);
  }
  roof(kit, FLOOD, P.limeWarm, 16, 8, 5, 0, 30, 48);
  s.life({ from: 1788, rise: 20 }, 30);
  box(kit, FLOOD, P.limeWarm, 10, 22, 8, -15, 30, 48);
  box(kit, FLOOD, P.limeWarm, 10, 4, 8, 15, 30, 48);
}

export function saintSulpice({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.334889, 48.851006, 83);
  const G: Gothic = { hw: 8, wall: 30, ridge: 38, z0: 45, z1: -52, aisle: 17, aisleH: 18, chapel: 24, chapelH: 12, tz: -5, td: 9, tx: 29, apse: true, flyers: 0, lancets: false };
  s.life({ from: 1745, rise: 99 });
  gothicBody(kit, G, lite);
  if (!lite)
    for (const sx of [-1, 1] as const) windows(kit, { axis: 'z', at: sx * 8, dir: sx, from: -52, to: 45 }, { y0: 20, pitch: 0, rows: 1, bay: 8, w: 3.5, h: 7, top: 'round' });
  s.life({ from: 1745, rise: 60 }, G.wall);
  gothicRoofs(kit, G);
  // Servandoni's front (1732-1745): a two-storey colonnade between two towers (1749-1780)
  s.life({ from: 1745, rise: 13 });
  box(kit, FLOOD, P.limeWarm, 58, 34, 10, 0, 0, 50);
  box(kit, 'stone', P.dark, 34, 24, 0.4, 0, 3, 55.1);
  colonnade(kit, FLOOD, P.limeWarm, lite ? 8 : 14, -17, 17, 56.5, 0, 12.5, 0.8, lite ? 6 : 8);
  colonnade(kit, FLOOD, P.limeWarm, lite ? 8 : 14, -17, 17, 56.5, 14, 11, 0.7, lite ? 6 : 8);
  box(kit, FLOOD, P.limeWarm, 36, 1.5, 4, 0, 12.5, 55.5);
  box(kit, FLOOD, P.limeWarm, 36, 2, 4, 0, 25, 55.5);
  for (const [sx, top, from] of [[-1, 73, 1777], [1, 68, 1749]] as [number, number, number][]) {
    s.life({ from, rise: from === 1777 ? 28 : 10 }, 34);
    box(kit, FLOOD, P.limeWarm, 12, 12, 12, sx * 22, 34, 50);
    drum(kit, FLOOD, P.limeWarm, 5.2, top - 49, sx * 22, 46, 50, 16);
    drum(kit, FLOOD, P.limeWarm, 5.8, 1.5, sx * 22, top - 3, 50, 16);
    if (!lite) ring(kit, FLOOD, P.limeWarm, 12, 6, 46, 8, 0.5, sx * 22, 50);
  }
}

export function tourSaintJacques({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.348916, 48.857997, 111);
  // the church of Saint-Jacques-de-la-Boucherie, sold and pulled down in 1797; its tower (1509-1523) kept
  s.life({ from: 1300, rise: 60, to: 1797, fall: 0.5 });
  box(kit, FLOOD, P.limeOld, 22, 19, 58, 0, 0, -32);
  roof(kit, SLATE, P.slate, 22.6, 58, 10, 0, 19, -32, 0);
  s.life({ from: 1523, rise: 14 });
  gothicTower(kit, 0, 0, 10, 10, 0, 46, P.limeWarm, lite);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) spire(kit, FLOOD, P.limeWarm, 0.9, 6, sx * 4.6, 47.4, sz * 4.6, 6);
  box(kit, FLOOD, P.limeWarm, 2.2, 4.5, 2.2, 3, 47.4, 3);
}

// ---------------------------------------------------------------- the domes

export function sorbonne({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.34336, 48.84887, 104);
  s.life({ from: 1642, rise: 7 });
  box(kit, FLOOD, P.lime, 16, 20, 50, 0, 0, 0);
  box(kit, FLOOD, P.lime, 40, 20, 16, 0, 0, -2);
  roof(kit, SLATE, P.slate, 16.6, 50, 7, 0, 20, 0, 0);
  sub(kit, 0, 0, -2, Math.PI / 2, () => roof(kit, SLATE, P.slate, 16.6, 40, 7, 0, 20, 0, 0));
  box(kit, FLOOD, P.lime, 22, 26, 3, 0, 0, 26);
  roof(kit, FLOOD, P.lime, 22, 3, 5, 0, 26, 26);
  if (!lite) colonnade(kit, FLOOD, P.lime, 4, -6, 6, 28, 0, 12, 0.6);
  domeOn(kit, 0, -2, 22, 7.5, 9, 9, 44, { lite, mat: SLATE, color: P.lead });
}

export function valDeGrace({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.341886, 48.840599, 145);
  s.life({ from: 1660, rise: 15 });
  box(kit, FLOOD, P.lime, 18, 22, 60, 0, 0, 0);
  box(kit, FLOOD, P.lime, 40, 22, 18, 0, 0, -12);
  roof(kit, SLATE, P.slate, 18.6, 60, 6, 0, 22, 0, 0);
  box(kit, FLOOD, P.lime, 26, 28, 4, 0, 0, 31);
  roof(kit, FLOOD, P.lime, 26, 4, 5, 0, 28, 31);
  portico(kit, 14, 4, 34.5, 0, 14, 3, P.lime, lite);
  s.life({ from: 1667, rise: 7 }, 22);
  domeOn(kit, 0, -12, 22, 9, 9, 9, 43, { n: 16, ribs: 16, lite });
}

export function pantheon({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.346082, 48.846202, 108);
  // Soufflot's church of Sainte-Geneviève (1758-1790): a Greek cross, its windows walled up by the Revolution
  s.life({ from: 1780, rise: 22 });
  box(kit, FLOOD, P.lime, 36, 26, 94, 0, 0, -7);
  box(kit, FLOOD, P.lime, 84, 26, 36, 0, 0, -7);
  box(kit, FLOOD, P.lime, 37, 2.5, 95, 0, 26, -7);
  box(kit, FLOOD, P.lime, 85, 2.5, 37, 0, 26, -7);
  sub(kit, 0, 0, 48, 0, () => portico(kit, 40, 6, 8, 0, 19, 16, P.lime, lite, 3));
  s.life({ from: 1790, rise: 10 }, 28);
  box(kit, FLOOD, P.lime, 32, 3, 32, 0, 28, -7);
  domeOn(kit, 0, -7, 31, 15, 18, 13, 83, { n: lite ? 16 : 32, lite, mat: SLATE, color: P.lead });
}

export function invalidesDome({ kit, lite }: Ctx): void {
  // Hardouin-Mansart's royal chapel (1677-1706): its gilded dome, 107 m, the tallest in Paris until the Eiffel Tower
  const s = new Site(kit, 2.312542, 48.855048, 5);
  s.life({ from: 1690, rise: 13 });
  box(kit, FLOOD, P.lime, 56, 26, 56);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(kit, FLOOD, P.lime, 14, 28, 14, sx * 21, 0, sz * 21);
  sub(kit, 0, 0, 28, 0, () => {
    box(kit, FLOOD, P.lime, 26, 30, 3, 0, 0, 1.5);
    colonnade(kit, FLOOD, P.lime, 6, -11, 11, 3.6, 0, 13, 0.7, lite ? 6 : 8);
    colonnade(kit, FLOOD, P.lime, 4, -7, 7, 3.6, 15, 11, 0.6, lite ? 6 : 8);
    roof(kit, FLOOD, P.lime, 16, 4, 5, 0, 30, 1.5);
  });
  s.life({ from: 1706, rise: 10 }, 28);
  box(kit, FLOOD, P.lime, 32, 4, 32, 0, 28, 0);
  domeOn(kit, 0, 0, 32, 13, 20, 19, 107, { n: lite ? 16 : 40, ribs: 12, lite, mat: 'metal', color: P.gold });
}

export function madeleine({ kit, lite }: Ctx): void {
  // A Roman temple to Napoleon's army (1806), finished as a church in 1842
  const s = new Site(kit, 2.324466, 48.870028, 26);
  s.life({ from: 1842, rise: 34 });
  box(kit, FLOOD, P.lime, 43, 7, 108);
  box(kit, FLOOD, P.lime, 30, 6, 8, 0, 0, 58);
  box(kit, FLOOD, P.lime, 28, 22, 92, 0, 7, 0);
  const n = lite ? 6 : 8, side = lite ? 10 : 18, r = 1.0;
  colonnade(kit, FLOOD, P.lime, n, -19.5, 19.5, 52.5, 7, 19.5, r, lite ? 6 : 10);
  colonnade(kit, FLOOD, P.lime, n, -19.5, 19.5, -52.5, 7, 19.5, r, lite ? 6 : 10);
  for (const sx of [-1, 1]) sub(kit, sx * 19.5, 0, 0, Math.PI / 2, () => colonnade(kit, FLOOD, P.lime, side, -50, 50, 0, 7, 19.5, r, lite ? 6 : 10));
  box(kit, FLOOD, P.lime, 43, 3.6, 108, 0, 26.5, 0);
  roof(kit, SLATE, P.zinc, 43, 108, 7, 0, 30.1, 0, 0, FLOOD, P.lime);
}

export function saintAugustin({ kit, lite }: Ctx): void {
  const s = new Site(kit, 2.318902, 48.876209, 335);
  s.life({ from: 1871, rise: 11 });
  frustum(kit, FLOOD, P.lime, 22, 66, 34, 66, 0.01, 0, 0, 12);
  box(kit, FLOOD, P.lime, 22, 24, 66, 0, 0, 12);
  for (const sx of [-1, 1]) box(kit, FLOOD, P.lime, 7, 14, 52, sx * 13, 0, 6);
  roof(kit, SLATE, P.slate, 22.6, 66, 8, 0, 24, 12, 0);
  box(kit, FLOOD, P.lime, 32, 30, 4, 0, 0, 46);
  if (!lite) {
    rose(kit, 4, [0, 21, 48.1], 0, 1);
    for (const x of [-8, 0, 8]) recess(kit, { axis: 'x', at: 48, dir: 1, from: 0, to: 0 }, x, 4, 0, 9);
  }
  for (const sx of [-1, 1]) {
    drum(kit, FLOOD, P.lime, 2.2, 36, sx * 14, 0, 46, 8);
    dome(kit, SLATE, P.slate, 2.4, 3, sx * 14, 36, 46, 10);
  }
  box(kit, FLOOD, P.lime, 34, 26, 26, 0, 0, -28);
  domeOn(kit, 0, -28, 26, 12, 16, 15, 72, { n: lite ? 0 : 16, lite, mat: SLATE, color: P.slate });
}

export function sacreCoeur({ kit, lite }: Ctx): void {
  // Abadie's basilica on the top of Montmartre (1875-1914), in white Château-Landon stone
  const s = new Site(kit, 2.343018, 48.886796, 356);
  const W = P.white;
  s.life({ from: 1891, rise: 10 });
  box(kit, FLOOD, W, 62, 9, 86, 0, -9, -2);
  box(kit, FLOOD, W, 36, 28, 36);
  box(kit, FLOOD, W, 28, 26, 22, 0, 0, 29);
  box(kit, FLOOD, W, 28, 26, 14, 0, 0, -25);
  drum(kit, FLOOD, W, 14, 26, 0, 0, -32, 16, 14, Math.PI, Math.PI / 2);
  for (const sx of [-1, 1]) box(kit, FLOOD, W, 12, 24, 26, sx * 24, 0, 0);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI / 2 + Math.PI * (k + 0.5) / 5;
    const x = Math.sin(a) * 15, z = -32 + Math.cos(a) * 15;
    drum(kit, FLOOD, W, 3, 30, x, 0, z, 10);
    dome(kit, FLOOD, W, 3.1, 4, x, 30, z, 10);
  }
  if (!lite) for (const sx of [-1, 1] as const) windows(kit, { axis: 'z', at: sx * 30, dir: sx, from: -12, to: 12 }, { y0: 8, pitch: 0, rows: 1, bay: 6, w: 2.4, h: 8, top: 'round' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    drum(kit, FLOOD, W, 3.8, 9, sx * 15, 28, sz * 15, 12);
    dome(kit, FLOOD, W, 3.9, 7, sx * 15, 37, sz * 15, 12);
    spire(kit, FLOOD, W, 0.6, 3, sx * 15, 43.6, sz * 15, 6);
  }
  s.life({ from: 1899, rise: 7 }, 28);
  drum(kit, FLOOD, W, 12, 14, 0, 28, 0, lite ? 16 : 24);
  if (!lite) ring(kit, FLOOD, W, 16, 12.8, 28, 12, 0.6);
  drum(kit, FLOOD, W, 11, 8, 0, 42, 0, lite ? 16 : 24);
  dome(kit, FLOOD, W, 11.2, 20, 0, 50, 0, lite ? 16 : 24);
  drum(kit, FLOOD, W, 2.6, 6, 0, 69, 0, 10);
  dome(kit, FLOOD, W, 2.8, 4, 0, 75, 0, 10);
  spire(kit, 'metal', P.gold, 0.4, 4, 0, 79, 0, 4);
  // the porch and its two equestrian saints; the campanile (1904-1912), 84 m
  s.life({ from: 1914, rise: 6 });
  arched(kit, FLOOD, W, 28, 7, 17, [-8, 0, 8].map((at) => ({ at, span: 5, spring: 7, rise: 2.5 })), 0, 0, 43.5, 5);
  for (const sx of [-1, 1]) {
    drum(kit, FLOOD, W, 3, 10, sx * 11, 17, 43.5, 10);
    dome(kit, FLOOD, W, 3.1, 5.5, sx * 11, 27, 43.5, 10);
  }
  box(kit, FLOOD, W, 40, 1, 16, 0, -1, 55);
  s.life({ from: 1912, rise: 8 });
  box(kit, FLOOD, W, 10, 60, 10, 0, 0, -50);
  drum(kit, FLOOD, W, 4.4, 12, 0, 60, -50, 12);
  dome(kit, FLOOD, W, 4.6, 8, 0, 72, -50, 12);
  spire(kit, 'metal', P.gold, 0.4, 4, 0, 80, -50, 4);
}

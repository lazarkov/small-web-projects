import { Matrix4, Vector3, type ColorRepresentation } from 'three';

import { Kit, roof, rng, stoneWall, type Mat, type XZ } from '../../city/layers/old-kit';

/**
 * The old landmarks' building blocks, each modelled in metres around its own
 * origin (the centre of its footprint at ground level, its front facing local
 * -z): castle turrets and the great keep, gates, temple halls, pagodas,
 * palace halls, bridges and fire watchtowers.
 */

export const C = {
  white: 0xf1eee6,
  black: 0x26231f,
  timber: 0x3b2d22,
  timberLight: 0x7a5a3e,
  verm: 0xc0381f,
  vermDark: 0x8f2a18,
  tile: 0x464b52,
  tileDark: 0x34373c,
  leadTile: 0x9aa2a4,
  copper: 0x6e9f88,
  copperOld: 0x5f8a74,
  copperBrown: 0x6b5644,
  stone: 0xbcb5a8,
  granite: 0xcfcac0,
  gold: 0xd8ad4a,
  earth: 0x8b8466,
  gravel: 0xc9c2b0,
  thatch: 0x8a7552,
  board: 0x6e6559,
  paper: 0xf4ecd8,
};

const r3 = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Windows (dark latticed openings) along all four faces of a w x d body, at height y. */
export function windows(kit: Kit, w: number, d: number, y: number, h: number, every: number, color: ColorRepresentation = C.black, mat: Mat = 'wood', ww = 1.4): void {
  for (const [len, other, axis] of [
    [w, d, 0],
    [d, w, 1],
  ] as const) {
    const n = Math.max(1, Math.floor(len / every));
    for (let i = 0; i < n; i++) {
      const t = -len / 2 + (len / n) * (i + 0.5);
      for (const s of [-1, 1]) {
        if (axis === 0) kit.box(mat, color, ww, h, 0.25, t, y, (s * other) / 2);
        else kit.box(mat, color, 0.25, h, ww, (s * other) / 2, y, t);
      }
    }
  }
}

/** A battered stone base, w x d (metres) at the top, h high. */
export function stoneBase(kit: Kit, w: number, d: number, h: number, batter: number, top: ColorRepresentation = C.gravel, color: ColorRepresentation = C.stone, y0 = 0): void {
  const ring: XZ[] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  stoneWall(kit, ring, { y0, y1: y0 + h, batter, top: Math.min(w, d) / 2 - 0.01, fill: true, fillColor: top, color, local: true });
}

/** A plastered parapet wall (dobei) with a tiled coping, along x from x0 to x1. */
export function dobei(kit: Kit, x0: number, x1: number, h = 2.2, z = 0): void {
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  kit.box('plaster', C.white, L, h, 0.45, cx, 0, z);
  kit.box('wood', C.timber, L, 0.35, 0.5, cx, 0, z);
  kit.box('tile', C.tileDark, L, 0.18, 1.2, cx, h, z);
  kit.box('tile', C.tileDark, L, 0.3, 0.5, cx, h + 0.15, z);
}

// ---------------------------------------------------------------- castle

export interface Floor {
  w: number;
  d: number;
  h: number;
}

export interface TowerStyle {
  wall: ColorRepresentation;
  wallMat?: Mat;
  roofMat?: Mat;
  roof: ColorRepresentation;
  band?: ColorRepresentation;
  windows?: ColorRepresentation;
  over?: number;
  roofH?: number;
  chidori?: number[];
  ends?: 'shachi' | 'oni';
  detail?: number;
}

/** A small gable (chidori-hafu) set on a roof slope: front triangle, two tiled slopes. */
export function gablet(kit: Kit, w: number, h: number, depth: number, y: number, z: number, st: TowerStyle): void {
  const half = w / 2;
  const m = st.roofMat ?? 'tile';
  // two slopes as thin boxes
  const sl = Math.hypot(half, h);
  const ang = Math.atan2(h, half);
  for (const s of [-1, 1]) {
    kit.push(new Matrix4().makeTranslation((s * half) / 2, y + h / 2, z - depth / 2).multiply(new Matrix4().makeRotationZ(-s * ang)));
    kit.box(m, st.roof, sl + 0.6, 0.35, depth, 0, -0.17, 0);
    kit.pop();
  }
  // the front triangle
  kit.push(new Matrix4().makeTranslation(0, y, z - 0.05));
  const tri = [r3(-half, 0, 0), r3(half, 0, 0), r3(0, h, 0)];
  kit.beam('plaster', st.wall, tri[0], tri[1], 0.3, 0.3);
  kit.box('plaster', st.wall, w * 0.7, h * 0.55, 0.3, 0, 0, 0);
  kit.box('plaster', st.wall, w * 0.35, h * 0.95, 0.3, 0, 0, 0);
  kit.pop();
}

/** A castle tower (yagura or keep): stacked plastered floors, each with its skirt roof, an irimoya roof on top. */
export function tower(kit: Kit, floors: Floor[], st: TowerStyle, y0 = 0): number {
  let y = y0;
  const over = st.over ?? 1.6;
  const detail = st.detail ?? 6;
  floors.forEach((f, i) => {
    const top = i === floors.length - 1;
    kit.box(st.wallMat ?? 'plaster', st.wall, f.w, f.h, f.d, 0, y);
    if (st.band) kit.box('wood', st.band, f.w + 0.08, Math.min(1.6, f.h * 0.3), f.d + 0.08, 0, y);
    windows(kit, f.w + 0.1, f.d + 0.1, y + f.h * 0.42, Math.min(1.5, f.h * 0.28), 3.2, st.windows ?? C.black, 'wood', 1.2);
    y += f.h;
    const rh = st.roofH ?? Math.max(1.8, Math.min(f.w, f.d) * 0.2);
    if (top) {
      roof(kit, { w: f.w, d: f.d, over: over * 1.15, h: Math.max(rh * 1.6, Math.min(f.w, f.d) * 0.42), gable: 0.5, mat: st.roofMat, color: st.roof, gableColor: st.wall, ends: st.ends ?? 'oni', y, detail });
    } else {
      roof(kit, { w: f.w, d: f.d, over, h: rh, gable: 1, mat: st.roofMat, color: st.roof, y: y - 0.2, detail, hips: true });
      if (st.chidori?.includes(i)) {
        const n = floors[i + 1];
        gablet(kit, Math.min(f.w * 0.4, 8), rh * 1.1, (f.d - n.d) / 2 + over, y - 0.4, -n.d / 2, st);
        kit.push(new Matrix4().makeRotationY(Math.PI));
        gablet(kit, Math.min(f.w * 0.4, 8), rh * 1.1, (f.d - n.d) / 2 + over, y - 0.4, -n.d / 2, st);
        kit.pop();
      }
      y -= 0.2;
    }
  });
  return y;
}

/** The great keep (tenshu), on its own: the Keichō (white, 1607) or the Kan'ei (black and copper, 1638) design. Base at y0. */
export function keep(kit: Kit, style: 'white' | 'black', y0: number): void {
  const floors: Floor[] = [
    { w: 36, d: 32, h: 9.2 },
    { w: 31, d: 27, h: 8.2 },
    { w: 26, d: 22, h: 7.6 },
    { w: 20, d: 17, h: 7 },
    { w: 15, d: 12, h: 6.6 },
  ];
  const st: TowerStyle =
    style === 'white'
      ? { wall: C.white, roof: C.leadTile, band: C.timber, roofMat: 'tile', over: 2.4, roofH: 3.6, chidori: [0, 2], ends: 'shachi', detail: 8 }
      : { wall: C.black, wallMat: 'wood', roof: C.copper, band: 0x1a1816, windows: 0x0d0c0b, roofMat: 'copper', over: 2.4, roofH: 3.6, chidori: [0, 2], ends: 'shachi', detail: 8 };
  tower(kit, floors, st, y0);
}

/** Masugata gate: a kōraimon in front, the watari-yagura gate house behind it, stone and parapets round a square court. */
export function masugata(kit: Kit, size = 24, h = 7): void {
  const half = size / 2;
  // stone blocks either side of the passage under the yagura (at the back)
  for (const s of [-1, 1]) {
    kit.push(new Matrix4().makeTranslation(s * (half * 0.55 + 2.5), 0, half));
    stoneBase(kit, half * 1.1 - 5, 9, h, 1.2, C.gravel);
    kit.pop();
  }
  kit.push(new Matrix4().makeTranslation(0, 0, half));
  tower(kit, [{ w: size + 6, d: 9, h: 6.5 }], { wall: C.white, roof: C.tile, band: C.timber, over: 1.6 }, h);
  kit.box('wood', C.timber, 5.6, h, 0.6, 0, 0, -3.2);
  kit.box('wood', 0x2a211a, 4.8, h - 0.5, 0.3, 0, 0, 0.5);
  kit.pop();
  // court parapets
  for (const s of [-1, 1]) {
    kit.push(new Matrix4().makeTranslation(s * half, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2)));
    stoneBase(kit, size, 1.5, 1.2, 0.2);
    kit.pop();
    kit.push(new Matrix4().makeTranslation(s * half, 1.2, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2)));
    dobei(kit, -half, half);
    kit.pop();
  }
  // the kōraimon in front
  kit.push(new Matrix4().makeTranslation(0, 0, -half));
  koraimon(kit, 6);
  kit.pop();
  for (const s of [-1, 1]) {
    kit.push(new Matrix4().makeTranslation(0, 0, -half));
    dobei(kit, s > 0 ? 3.6 : -half, s > 0 ? half : -3.6);
    kit.pop();
  }
}

/** A kōraimon: two great posts, a beam, a small roof, the doors (opening w metres). */
export function koraimon(kit: Kit, w: number): void {
  for (const s of [-1, 1]) {
    kit.box('wood', C.timber, 0.75, 5.5, 0.75, (s * w) / 2, 0, 0);
    kit.box('wood', C.timber, 0.5, 4, 0.5, (s * w) / 2, 0, 2.6);
    kit.box('wood', 0x2b231c, w / 2 - 0.4, 4.6, 0.18, (s * w) / 4, 0, 0.2);
  }
  kit.box('wood', C.timber, w + 1.6, 0.7, 0.8, 0, 5.2, 0);
  roof(kit, { w: w + 1.4, d: 1.4, over: 1.1, h: 1.6, gable: 0.01, color: C.tile, y: 5.9, detail: 4, hips: false, ends: 'oni' });
}

// ---------------------------------------------------------------- temples and shrines

export interface HallStyle {
  pillar: ColorRepresentation;
  pillarMat?: Mat;
  wall: ColorRepresentation;
  wallMat?: Mat;
  roof: ColorRepresentation;
  roofMat?: Mat;
  base?: ColorRepresentation;
  soffit?: ColorRepresentation;
  gable?: ColorRepresentation;
}

export const TEMPLE: HallStyle = { pillar: C.verm, pillarMat: 'lacquer', wall: C.white, roof: C.tile, base: C.granite, soffit: C.vermDark, gable: C.verm };

/** A temple or palace hall: stone platform, perimeter columns, an inset wall, a great curved roof. */
export function hall(kit: Kit, w: number, d: number, wallH: number, roofH: number, st: HallStyle, opts: { gable?: number; over?: number; base?: number; bays?: number; detail?: number; front?: boolean; glow?: boolean; low?: boolean } = {}): number {
  const base = opts.base ?? 1.2;
  kit.box('stone', st.base ?? C.granite, w + 3, base, d + 3);
  const bays = opts.bays ?? Math.max(3, Math.round(w / 4.5));
  const dbays = Math.max(2, Math.round((bays * d) / w));
  const pr = Math.min(0.45, w / 60 + 0.18);
  for (let i = 0; i <= bays; i++)
    for (let j = 0; j <= dbays; j++) {
      if (i !== 0 && i !== bays && j !== 0 && j !== dbays) continue;
      const x = -w / 2 + (w * i) / bays, z = -d / 2 + (d * j) / dbays;
      if (opts.low) kit.box(st.pillarMat ?? 'lacquer', st.pillar, pr * 1.8, wallH, pr * 1.8, x, base, z);
      else kit.cyl(st.pillarMat ?? 'lacquer', st.pillar, pr, pr, wallH, x, base, z, 8);
    }
  kit.box(st.wallMat ?? 'plaster', st.wall, w - 2.2, wallH, d - 2.2, 0, base);
  if (opts.glow) kit.box('glow', C.paper, w - 2.0, wallH * 0.55, d - 2.0, 0, base + 0.4);
  // beams round the top of the columns
  kit.box(st.pillarMat ?? 'lacquer', st.pillar, w + 0.6, 0.8, d + 0.6, 0, base + wallH - 0.8);
  kit.box('wood', st.soffit ?? C.timber, w + 0.2, 0.9, d + 0.2, 0, base + wallH);
  const y = base + wallH + 0.9;
  roof(kit, { w, d, over: opts.over ?? Math.max(2, Math.min(w, d) * 0.16), h: roofH, gable: opts.gable ?? 0.5, mat: st.roofMat, color: st.roof, soffit: st.soffit, gableColor: st.gable, ends: 'oni', y, detail: opts.detail ?? 7, hips: !opts.low });
  if (opts.front) {
    // the kōhai: a canopy over the front steps
    roof(kit, { w: w * 0.35, d: 4, over: 0.8, h: 1.6, gable: 1, mat: st.roofMat, color: st.roof, soffit: st.soffit, y: base + wallH * 0.75, detail: 4, hips: false });
    kit.push(new Matrix4().makeTranslation(0, 0, -d / 2 - 2.6));
    for (const s of [-1, 1]) kit.cyl(st.pillarMat ?? 'lacquer', st.pillar, 0.3, 0.3, wallH * 0.75, (s * w * 0.35) / 2, base, 0, 8);
    kit.box('stone', st.base ?? C.granite, w * 0.36, base * 0.6, 5, 0, 0, -0.5);
    kit.pop();
  }
  return y + roofH;
}

/** A two-storey temple gate (Hōzōmon, Zōjō-ji's Sanmon): w x d, total height about h. */
export function twoStoreyGate(kit: Kit, w: number, d: number, h: number, st: HallStyle): void {
  const h1 = h * 0.3;
  const base = 0.8;
  kit.box('stone', st.base ?? C.granite, w + 2, base, d + 2);
  const bays = 5;
  for (let i = 0; i <= bays; i++)
    for (const j of [-1, 0, 1]) kit.cyl(st.pillarMat ?? 'lacquer', st.pillar, 0.5, 0.5, h1, -w / 2 + (w * i) / bays, base, (j * d) / 2, 10);
  // side bays closed (the guardian kings stand there)
  for (const s of [-1, 1]) kit.box(st.wallMat ?? 'plaster', st.pillar, w / bays - 0.4, h1 * 0.8, d * 0.9, (s * (w / 2 - w / bays / 2)), base);
  kit.box(st.pillarMat ?? 'lacquer', st.pillar, w + 0.6, 1.0, d + 0.6, 0, base + h1 - 1);
  let y = base + h1;
  roof(kit, { w, d, over: 3, h: h * 0.08, gable: 1, mat: st.roofMat, color: st.roof, soffit: st.soffit, y, detail: 6 });
  y += h * 0.07;
  // the upper storey, with a balcony
  kit.box('wood', st.soffit ?? C.vermDark, w + 1.6, 0.4, d + 1.6, 0, y);
  for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) kit.box('lacquer', st.pillar, 0.15, 1, 0.15, -w / 2 - 0.7 + ((w + 1.4) * i) / 12, y + 0.4, s * (d / 2 + 0.7));
  kit.box('lacquer', st.pillar, w + 1.6, 0.15, d + 1.6, 0, y + 1.35);
  const h2 = h * 0.22;
  kit.box('lacquer', st.pillar, w - 1.4, h2, d - 1.4, 0, y);
  kit.box('plaster', st.wall, w - 1.2, h2 * 0.45, d - 1.2, 0, y + h2 * 0.28);
  windows(kit, w - 1.1, d - 1.1, y + h2 * 0.3, h2 * 0.35, 3, C.timber, 'wood', 1.6);
  kit.box('wood', st.soffit ?? C.vermDark, w - 0.8, 0.9, d - 0.8, 0, y + h2);
  y += h2 + 0.9;
  roof(kit, { w: w - 1.4, d: d - 1.4, over: 3.4, h: h - y - 0.5, gable: 0.5, mat: st.roofMat, color: st.roof, soffit: st.soffit, gableColor: st.gable, ends: 'oni', y, detail: 7 });
}

/** A five-storey pagoda: square tiers, wide upswept eaves, the bronze sōrin spire. */
export function pagoda(kit: Kit, total: number, st: HallStyle, tiers = 5): void {
  const base = 1.6;
  const w0 = total * 0.14;
  kit.box('stone', st.base ?? C.granite, w0 * 1.7, base, w0 * 1.7);
  const spire = total * 0.28;
  const tierH = (total - spire - base) / tiers;
  let y = base;
  for (let i = 0; i < tiers; i++) {
    const w = w0 * (1 - i * 0.07);
    const bh = tierH * 0.55;
    kit.box('lacquer', st.pillar, w, bh, w, 0, y);
    kit.box('plaster', st.wall, w + 0.06, bh * 0.4, w + 0.06, 0, y + bh * 0.25);
    kit.box('wood', st.soffit ?? C.vermDark, w * 1.15, tierH * 0.12, w * 1.15, 0, y + bh);
    y += bh + tierH * 0.12;
    roof(kit, { w: w * 1.15, d: w * 1.15, over: w * 0.48, h: tierH * 0.33, gable: 1, mat: st.roofMat, color: st.roof, soffit: st.soffit, y, sori: w * 0.16, detail: 5 });
    y += tierH * 0.33;
  }
  y -= tierH * 0.05;
  kit.box('metal', 0x5b5248, 1.4, 1.2, 1.4, 0, y);
  kit.cyl('metal', 0x6d6152, 0.25, 0.32, spire, 0, y, 0, 8);
  for (let i = 0; i < 9; i++) kit.cyl('metal', 0x6d6152, 1.1 - i * 0.04, 1.1 - i * 0.04, 0.22, 0, y + 2 + i * (spire * 0.06), 0, 12);
  kit.cyl('metal', C.gold, 0.1, 0.5, 1.6, 0, y + spire * 0.82, 0, 8);
}

/** A palace or mansion compound: halls of many sizes, corridors, a wall round it (all in metres, about rx x rz). */
export function palace(kit: Kit, rx: number, rz: number, seed: number, st: HallStyle, opts: { wall?: boolean; detail?: number; glow?: boolean; dense?: boolean; sparse?: boolean } = {}): void {
  const r = rng(seed);
  const cell = opts.dense ? 26 : 30;
  const nx = Math.floor((rx * 2) / cell);
  const nz = Math.floor((rz * 2) / cell);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      if (r() < (opts.dense ? 0.08 : 0.22) + (opts.sparse ? 0.4 : 0)) continue;
      const cx = -rx + cell * (i + 0.5) + (r() - 0.5) * 4;
      const cz = -rz + cell * (j + 0.5) + (r() - 0.5) * 4;
      const big = r() < 0.25;
      const w = big ? 24 + r() * 6 : 12 + r() * 10;
      const d = big ? 18 + r() * 6 : 9 + r() * 8;
      const rot = r() < 0.5;
      kit.push(new Matrix4().makeTranslation(cx, 0, cz).multiply(new Matrix4().makeRotationY(rot ? Math.PI / 2 : 0)));
      hall(kit, w, d, big ? 5 : 4, big ? 6.5 : 4.5, st, { base: 0.8, gable: 0.55, over: 2, detail: opts.detail ?? 4, bays: Math.round(w / 6), glow: opts.glow, low: true });
      kit.pop();
      // a roofed corridor to the next hall east
      if (i < nx - 1 && r() < 0.6) {
        kit.push(new Matrix4().makeTranslation(cx + cell / 2, 0, cz));
        kit.box('plaster', st.wall, cell - 16, 2.6, 3, 0, 0.6);
        roof(kit, { w: cell - 14, d: 3, over: 0.8, h: 1.2, gable: 1, mat: st.roofMat, color: st.roof, soffit: st.soffit, y: 3.2, detail: 2, hips: false });
        kit.pop();
      }
    }
  if (opts.wall) {
    for (const s of [-1, 1]) {
      kit.push(new Matrix4().makeTranslation(0, 0, s * rz));
      dobei(kit, -rx, rx);
      kit.pop();
      kit.push(new Matrix4().makeTranslation(s * rx, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI / 2)));
      dobei(kit, -rz, rz);
      kit.pop();
    }
  }
}

/** The modern Imperial Palace (1968): long low halls with broad copper roofs round the East Garden. */
export function modernPalace(kit: Kit): void {
  const st: HallStyle = { pillar: 0x9a8f7c, pillarMat: 'stone', wall: 0xd8cfbf, roof: C.copperBrown, roofMat: 'copper', base: 0xcfc6b5, soffit: 0x6a5a48, gable: 0xd8cfbf };
  const block = (x: number, z: number, w: number, d: number, h: number, rot: number) => {
    kit.push(new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(rot)));
    kit.box('stone', 0xcfc6b5, w + 4, 1, d + 4);
    kit.box('plaster', st.wall, w, h, d, 0, 1);
    kit.box('glow', 0x3c4044, w + 0.1, h * 0.55, d + 0.1, 0, 1.6);
    for (let i = 0; i <= Math.round(w / 6); i++) for (const s of [-1, 1]) kit.box('stone', st.pillar, 0.9, h, 0.9, -w / 2 + (w * i) / Math.round(w / 6), 1, (s * d) / 2 + s * 0.3);
    roof(kit, { w, d, over: 5, h: Math.min(w, d) * 0.16, gable: 0.6, mat: 'copper', color: st.roof, soffit: st.soffit, gableColor: st.gable, y: h + 1, detail: 6, sori: 0.6 });
    kit.pop();
  };
  // Chōwaden (east, long), Seiden (north), Hōmeiden (west), the private wing
  block(55, 0, 160, 22, 9, Math.PI / 2);
  block(-5, -70, 70, 34, 13, 0);
  block(-35, -5, 60, 26, 9, Math.PI / 2);
  block(-30, 60, 40, 22, 8, 0);
  kit.box('stone', 0xd9d2c4, 70, 0.3, 120, 10, 0, 0);
}

// ---------------------------------------------------------------- bridges

/** The wooden Nihonbashi: a gentle arched deck on timber piles, railings with bronze giboshi. Span along local z. */
export function woodBridge(kit: Kit, L: number, W: number, rise: number, yDeck: number, yFoot: number): void {
  const N = 12;
  const yAt = (t: number) => yDeck + rise * Math.sin(Math.PI * t);
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const p = r3(0, yAt(t0), -L / 2 + L * t0), q = r3(0, yAt(t1), -L / 2 + L * t1);
    kit.beam('wood', C.timberLight, p, q, W, 0.45);
    for (const s of [-1, 1]) {
      kit.beam('wood', C.timber, p.clone().setX((s * W) / 2).setY(p.y + 1.1), q.clone().setX((s * W) / 2).setY(q.y + 1.1), 0.22, 0.22);
      kit.box('wood', C.timber, 0.25, 1.1, 0.25, (s * W) / 2, p.y, p.z);
    }
  }
  for (const s of [-1, 1]) for (const e of [0, 1]) kit.cyl('metal', 0x5f7464, 0.05, 0.28, 0.6, (s * W) / 2, yAt(e) + 1.2, -L / 2 + L * e, 8);
  // piles
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    const z = -L / 2 + L * t;
    for (const x of [-W * 0.4, -W * 0.13, W * 0.13, W * 0.4]) kit.cyl('wood', C.timber, 0.28, 0.28, yAt(t) - yFoot, x, yFoot, z, 6);
    kit.box('wood', C.timber, W + 0.6, 0.5, 0.5, 0, yAt(t) - 0.9, z);
  }
}

/** A stone twin-arch bridge (Nihonbashi 1911, Nijūbashi's Seimon Ishibashi 1887). Span along local z. */
export function stoneBridge(kit: Kit, L: number, W: number, yDeck: number, yFoot: number, ornate: boolean): void {
  const H = yDeck - yFoot;
  const N = 16;
  const arch = (t: number) => {
    // two elliptical arches over the span, a pier in the middle
    const half = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    const x = (half - 0.5) / 0.44;
    return Math.abs(x) < 1 ? H * 0.78 * Math.sqrt(1 - x * x) : 0;
  };
  // the spandrel walls and the vault, slice by slice
  for (let i = 0; i < N * 2; i++) {
    const t = (i + 0.5) / (N * 2);
    const z = -L / 2 + L * t;
    const a = arch(t);
    const h = H - a;
    kit.box('stone', C.granite, W, h, L / (N * 2) + 0.02, 0, yFoot + a, z);
  }
  kit.box('stone', 0xb8b2a6, W + 0.6, 0.5, L + 1, 0, yDeck - 0.5);
  kit.box('stone', 0x8a8680, W - 3, 0.06, L, 0, yDeck);
  // abutments into the banks
  for (const e of [-1, 1]) kit.box('stone', C.granite, W + 1, H, 6, 0, yFoot, e * (L / 2 + 3));
  for (const s of [-1, 1]) {
    kit.box('stone', C.granite, 0.6, 1.2, L, (s * W) / 2 - 0.3, yDeck);
    if (ornate) {
      for (const t of [0, 0.5, 1]) {
        const z = -L / 2 + L * t;
        kit.box('stone', C.granite, 1.6, 2.4, 1.6, (s * W) / 2 - 0.3, yDeck, z);
        kit.cyl('metal', 0x3d4a40, 0.18, 0.25, 4.5, (s * W) / 2 - 0.3, yDeck + 2.4, z, 8);
        kit.box('metal', 0x3d4a40, 1.8, 0.2, 0.3, (s * W) / 2 - 0.3, yDeck + 6.2, z);
        for (const k of [-1, 1]) kit.cyl('glow', C.paper, 0.32, 0.32, 0.8, (s * W) / 2 - 0.3 + k * 0.8, yDeck + 6.4, z, 8);
      }
    } else {
      for (const t of [0, 1]) kit.cyl('metal', 0x2f2f2f, 0.15, 0.2, 4, (s * W) / 2 - 0.3, yDeck + 1.2, -L / 2 + L * t, 8);
    }
  }
}

// ---------------------------------------------------------------- the town

/** A fire watchtower (hinomi-yagura): four raked posts, bracing, a platform with a bell under a little roof. */
export function hinomi(kit: Kit, h: number): void {
  const b = 1.6, t = 0.8;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) kit.beam('wood', C.timber, r3(sx * b, 0, sz * b), r3(sx * t, h, sz * t), 0.25, 0.25);
  for (const k of [0.3, 0.6]) {
    const y = h * k;
    const s = b + (t - b) * k;
    kit.box('wood', C.timber, s * 2, 0.15, 0.15, 0, y, -s);
    kit.box('wood', C.timber, s * 2, 0.15, 0.15, 0, y, s);
    kit.box('wood', C.timber, 0.15, 0.15, s * 2, -s, y, 0);
    kit.box('wood', C.timber, 0.15, 0.15, s * 2, s, y, 0);
  }
  kit.box('wood', C.timberLight, 2.2, 0.2, 2.2, 0, h);
  kit.box('wood', C.timber, 2.2, 0.8, 0.08, 0, h + 0.2, 1.1);
  kit.box('wood', C.timber, 2.2, 0.8, 0.08, 0, h + 0.2, -1.1);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) kit.box('wood', C.timber, 0.12, 1.8, 0.12, sx * 1, h, sz * 1);
  kit.cyl('metal', 0x4b4033, 0.25, 0.35, 0.6, 0, h + 1.1, 0, 8);
  roof(kit, { w: 2.2, d: 2.2, over: 0.5, h: 0.9, gable: 1, color: C.board, mat: 'wood', y: h + 1.8, detail: 2, hips: false });
}

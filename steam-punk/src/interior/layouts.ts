import { ENTRY } from '../map';
import { rng } from '../util';
import { G, Plan, ROLE, S, T } from './plan';

/**
 * Procedural interiors, one generator per ENTRY type. Everything is boxes in local metres
 * (see Plan): x across, z deep, the street door in the middle of the south wall (z = d).
 */

const hx = (s: string) => parseInt(s.slice(1), 16);
type R = () => number;
const pickc = (r: R, a: readonly string[]) => a[Math.floor(r() * a.length) % a.length];

// Real-world-ish colours.
const DRINKS = ['#e8352b', '#f29a1d', '#2e9e4f', '#7a4a2a', '#2f6fd6', '#f2e14b', '#ffffff', '#b8e0f0', '#d94f8a'];
const SNACKS = ['#e84a3a', '#f2c230', '#3a8fd9', '#f28c28', '#5cb85c', '#e8e0d0', '#8a5a3a', '#d64fa0', '#ffffff'];
const CLOTHES = ['#1f2a44', '#e8e4da', '#8a1f2c', '#3e5a3a', '#c9b48a', '#2b2b2b', '#6f8fb8', '#d97a8a', '#f2d27a', '#7a5a8a'];
const BOOKS = ['#7a2a2a', '#2a4a7a', '#2f5a3a', '#8a6a2a', '#5a2a5a', '#c9b48a', '#1f1f2a', '#a8452f', '#d8cfb8', '#3a6a7a'];

/** Floor, three tall walls, a low street wall with the door gap and a mat. */
function shell(p: Plan, a: string, b: string, tile: number, wall: string, h = 3, planks = false): void {
  const { w, d } = p;
  p.box(0, 0, w, d, -0.1, 0, a, T);
  if (tile > 0) {
    for (let z = 0, j = 0; z < d - 1e-3; z += tile, j++) {
      if (planks) { if (j % 2) p.patch(0, z, w, Math.min(d, z + tile), b, 0.002); continue; }
      for (let x = (j % 2) * tile, i = 0; x < w - 1e-3; x += tile * 2, i++) p.patch(x, z, Math.min(w, x + tile), Math.min(d, z + tile), b, 0.002);
    }
  }
  p.box(-0.35, -0.35, w + 0.35, 0, 0, h, wall);
  p.box(-0.35, 0, 0, d + 0.35, 0, h, wall);
  p.box(w, 0, w + 0.35, d + 0.35, 0, h, wall);
  const g0 = p.doorX - p.doorW / 2, g1 = p.doorX + p.doorW / 2;
  // The street wall stays low so the camera sees in; glass shopfront strips on top.
  p.box(0, d, g0, d + 0.35, 0, 0.55, wall);
  p.box(g1, d, w, d + 0.35, 0, 0.55, wall);
  p.box(0, d + 0.12, g0, d + 0.22, 0.55, 0.7, '#cfe8f2', G);
  p.box(g1, d + 0.12, w, d + 0.22, 0.55, 0.7, '#cfe8f2', G);
  p.box(g0 - 0.15, d, g0, d + 0.35, 0, 2.4, '#8a8f96');
  p.box(g1, d, g1 + 0.15, d + 0.35, 0, 2.4, '#8a8f96');
  p.patch(g0, d - 1.0, g1, d + 0.35, '#77716a', 0.01);
  p.patch(g0 + 0.1, d + 0.2, g1 - 0.1, d + 0.35, '#5fe08a', 0.014, true);
  if (p.farX >= 0) {
    const f0 = p.farX - 1.5, f1 = p.farX + 1.5;
    p.patch(f0, -0.35, f1, 1.2, '#3a3836', 0.01);
    p.patch(f0 + 0.1, -0.35, f1 - 0.1, -0.2, '#5fe08a', 0.014, true);
    p.box(f0 - 0.6, -0.4, f1 + 0.6, -0.3, 2.4, 3.1, '#ffd400', G);
    p.box(f0 + 0.6, -0.42, f1 - 0.6, -0.3, 2.5, 3.0, '#1d1d1d', G);
  }
}

/** Little coloured boxes along a shelf face: products, books, folded clothes. */
function goods(p: Plan, r: R, x0: number, x1: number, z0: number, z1: number, ys: number[], hgt: number, pal: readonly string[], minW = 0.12, maxW = 0.3, glow = false, alongZ = false): void {
  for (const y of ys) {
    const a0 = alongZ ? z0 : x0, a1 = alongZ ? z1 : x1;
    for (let a = a0; a < a1 - minW;) {
      const wd = Math.min(a1 - a, minW + r() * (maxW - minW));
      const hh = hgt * (0.7 + r() * 0.3);
      const c = pickc(r, pal);
      if (alongZ) p.box(x0, a, x1, a + wd - 0.02, y, y + hh, c, glow ? G : 0);
      else p.box(a, z0, a + wd - 0.02, z1, y, y + hh, c, glow ? G : 0);
      a += wd;
    }
  }
}

function plant(p: Plan, x: number, z: number, s = 0.6): void {
  p.box(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 0.5, '#6b4a32');
  p.box(x - s * 0.7, z - s * 0.7, x + s * 0.7, z + s * 0.7, 0.5, 1.3, '#3f8a4a', 0);
  p.box(x - s * 0.45, z - s * 0.45, x + s * 0.45, z + s * 0.45, 1.3, 1.7, '#57a35c', 0);
}

/** A table with chairs on the given sides; returns seat spots. */
function table(p: Plan, x: number, z: number, tw: number, td: number, top: string, chair: string, seats: [number, number, number][]): void {
  p.box(x - tw / 2, z - td / 2, x + tw / 2, z + td / 2, 0, 0.74, top);
  for (const [sx, sz, h] of seats) {
    p.box(x + sx - 0.2, z + sz - 0.2, x + sx + 0.2, z + sz + 0.2, 0, 0.45, chair, 0);
    p.spot(x + sx, z + sz, h, true);
  }
}

const uni = (shirt: string, pants: string, hair?: string) => ({ shirt: hx(shirt), pants: hx(pants), hair: hair ? hx(hair) : undefined });

// ------------------------------------------------------------------ the types

function konbini(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#eeefeb', '#e1e3df', 0.6, '#f6f6f2', 2.8);
  // Drinks fridge along the back wall: backlit, rows of bottles.
  const fx0 = w * 0.3;
  p.box(fx0, 0, w - 0.2, 0.4, 0, 2.3, '#b8c2cc', 0);
  p.box(fx0, 0, w - 0.2, 1.0, 0, 0.01, '#000000', T | S);
  p.box(fx0, 0.4, w - 0.2, 1.0, 0, 0.2, '#9aa4ae', 0);
  p.box(fx0, 0.4, w - 0.2, 1.0, 2.15, 2.3, '#b8c2cc', 0);
  p.box(fx0 + 0.05, 0.4, w - 0.25, 0.45, 0.2, 2.15, '#eaf9ff', G);
  goods(p, r, fx0 + 0.1, w - 0.3, 0.5, 0.95, [0.25, 0.7, 1.15, 1.6], 0.32, DRINKS, 0.07, 0.14, true);
  for (let x = fx0; x < w - 0.3; x += 0.9) p.box(x, 0.95, x + 0.06, 1.05, 0, 2.3, '#9aa4ae', 0);
  p.box(fx0, 0.9, w - 0.2, 1.05, 2.15, 2.3, '#2f8f4f', G);
  // Gondola shelves.
  const g0 = 5.6, g1 = w - 1.8;
  const n = Math.max(1, Math.floor((g1 - g0) / 2.3));
  const z0 = 2.5, z1 = d - 4.6;
  for (let k = 0; k < n; k++) {
    const cx = g0 + 0.45 + k * 2.3;
    p.box(cx - 0.45, z0, cx + 0.45, z1, 0, 0.12, '#d8d8d4');
    p.box(cx - 0.28, z0, cx + 0.28, z1, 0.12, 1.45, '#f2f2f0', 0);
    goods(p, r, cx - 0.44, cx - 0.28, z0 + 0.05, z1 - 0.05, [0.12, 0.55, 1.0], 0.3, SNACKS, 0.15, 0.35, false, true);
    goods(p, r, cx + 0.28, cx + 0.44, z0 + 0.05, z1 - 0.05, [0.12, 0.55, 1.0], 0.3, SNACKS, 0.15, 0.35, false, true);
    p.box(cx - 0.1, z0, cx + 0.1, z1, 1.45, 1.5, '#ffd84a', G);
    p.spot(cx + 1.15, (z0 + z1) / 2 + (r() - 0.5) * 2, Math.PI * (r() < 0.5 ? 0 : 1));
  }
  // Magazine rack by the window (east wall).
  p.box(w - 0.7, 2.4, w, d - 3.8, 0, 1.15, '#d8d8d4');
  goods(p, r, w - 0.65, w - 0.1, 2.5, d - 3.9, [1.15], 0.05, ['#e84a3a', '#2f6fd6', '#f2c230', '#ffffff', '#d64fa0', '#5cb85c'], 0.3, 0.32, false, true);
  p.spot(w - 1.2, d * 0.5, 0);
  // ATM by the door.
  p.box(w - 1.1, d - 3.2, w - 0.15, d - 2.3, 0, 1.6, '#c9ced4');
  p.box(w - 1.15, d - 3.05, w - 1.1, d - 2.45, 1.0, 1.4, '#6ad0ff', G);
  // Register counter (west, by the door), back shelf behind the clerk.
  p.box(0, d - 5.0, 4.8, d - 4.2, 0, 1.0, '#e6e0d6');
  p.box(0, d - 5.0, 4.8, d - 4.9, 1.0, 1.05, '#8a7f70', 0);
  p.box(1.0, d - 4.95, 1.5, d - 4.55, 1.0, 1.3, '#3a3d42', 0);
  p.box(1.05, d - 4.58, 1.45, d - 4.5, 1.15, 1.3, '#7fd0ff', G);
  p.box(3.2, d - 4.95, 3.7, d - 4.55, 1.0, 1.3, '#3a3d42', 0);
  p.box(2.0, d - 4.95, 2.9, d - 4.45, 1.0, 1.45, '#ffc46b', G);
  goods(p, r, 2.05, 2.85, d - 4.9, d - 4.5, [1.05, 1.25], 0.12, ['#c98a3a', '#e8b060', '#a85a2a'], 0.15, 0.25, true);
  p.box(0, d - 7.0, 4.8, d - 6.5, 0, 1.9, '#e9e6e0');
  goods(p, r, 0.1, 4.7, d - 6.5, d - 6.38, [0.2, 0.7, 1.2], 0.35, SNACKS, 0.1, 0.25);
  p.box(0, d - 6.5, 0.4, d - 5.0, 0, 1.0, '#e6e0d6');
  p.box(0, d - 4.2, 0.4, d - 2.2, 0, 1.0, '#d0cac0');
  p.spot(2.4, d - 3.5, -Math.PI / 2);
  p.spot(w * 0.6, 1.5, -Math.PI / 2);
  p.person({ x: 2.4, z: d - 5.75, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'CLERK', color: '#6ad0ff', ...uni('#4f86d6', '#2b2b33'),
    lines: ['Irasshaimase!', 'Would you like your bento warmed up?', 'Do you have a point card?', 'Oden is on special today!', 'Arigatou gozaimashita!'] });
  p.crowd = 3 + Math.floor(r() * 3);
  p.view = 22;
}

function shop(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#d9c4a3', '#cfb894', 0.5, '#f4efe7', 3, true);
  // Cubbies of folded clothes on the back and west walls.
  p.box(0, 0, w, 0.55, 0, 2.2, '#e8e0d4');
  goods(p, r, 0.7, w - 0.2, 0.55, 0.68, [0.3, 0.8, 1.3, 1.8], 0.3, CLOTHES, 0.3, 0.45);
  p.box(0, 0.55, 0.55, d - 2.5, 0, 2.2, '#e8e0d4');
  goods(p, r, 0.55, 0.68, 0.7, d - 2.6, [0.3, 0.8, 1.3, 1.8], 0.3, CLOTHES, 0.3, 0.45, false, true);
  // Clothes rails in rows, garments hanging off them.
  for (let z = 3.2; z < d - 5; z += 3) {
    for (let x = 2.2; x < w - 3.2; x += 3.6) {
      const x1 = Math.min(w - 2, x + 2.4);
      p.box(x, z, x + 0.06, z + 0.06, 0, 1.45, '#9a9a9a', 0);
      p.box(x1 - 0.06, z, x1, z + 0.06, 0, 1.45, '#9a9a9a', 0);
      p.box(x, z, x1, z + 0.06, 1.4, 1.45, '#b0b0b0', 0);
      for (let gx = x + 0.1; gx < x1 - 0.1; gx += 0.11) p.box(gx, z - 0.24, gx + 0.08, z + 0.3, 0.55 + r() * 0.2, 1.38, pickc(r, CLOTHES), 0);
      p.box(x, z - 0.25, x1, z + 0.3, 0, 0.01, '#000000', T | S);
      p.spot((x + x1) / 2 + (r() - 0.5), z + 1.2, -Math.PI / 2);
    }
  }
  // Display table and mannequins by the window.
  const tz = d - 3.2;
  p.box(1.5, tz - 0.6, 4.5, tz + 0.6, 0, 0.8, '#efe8dc');
  goods(p, r, 1.6, 4.4, tz - 0.5, tz + 0.5, [0.8], 0.25, CLOTHES, 0.4, 0.6);
  for (const mx of [w - 3.5, w - 2.2]) {
    p.box(mx - 0.25, d - 1.6, mx + 0.25, d - 1.1, 0, 0.1, '#2b2b2b', S);
    p.box(mx - 0.05, d - 1.4, mx + 0.05, d - 1.3, 0.1, 0.9, '#2b2b2b', 0);
    p.box(mx - 0.25, d - 1.55, mx + 0.25, d - 1.15, 0.9, 1.6, pickc(r, CLOTHES), 0);
    p.box(mx - 0.12, d - 1.45, mx + 0.12, d - 1.25, 1.6, 1.85, '#f0e6dc', 0);
  }
  // Counter at the back right.
  p.box(w - 4.6, 1.3, w - 0.6, 2.0, 0, 1.0, '#3b3b3b');
  p.box(w - 4.6, 1.3, w - 0.6, 2.0, 1.0, 1.04, '#d9cbb0', 0);
  p.box(w - 2.0, 1.4, w - 1.5, 1.8, 1.04, 1.3, '#2a2a2a', 0);
  p.box(w - 0.5, 2.5, w, 5.5, 0, 2.2, '#8a2b3a');
  p.person({ x: w - 2.6, z: 0.95, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'SHOP ASSISTANT', color: '#ff9ac8', ...uni('#2b2b2b', '#2b2b2b'),
    lines: ['Irasshaimase! Take your time.', 'That colour really suits you.', 'Everything on that rack is 30% off.', 'Would you like to try it on?'] });
  p.person({ x: 3.0, z: tz + 1.0, h: -Math.PI / 2, role: ROLE.staff, tag: 'clerk2', name: 'SHOP ASSISTANT', color: '#ff9ac8', ...uni('#e8e4da', '#2b2b2b'),
    lines: ['Irasshaimase!', 'These came in this morning.', 'We have that in a medium too.'] });
  p.crowd = 3 + Math.floor(r() * 3);
}

function department(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#f1ece3', '#e6dfd2', 1.2, '#f3eee6', 3.4);
  p.patch(w / 2 - 1.6, 0, w / 2 + 1.6, d, '#d9cfc0', 0.008);
  // Cosmetics islands: glass counters with brand colours.
  const brands = ['#111111', '#f4c6d4', '#c9a45a', '#ffffff', '#8a1f2c', '#2b4a7a'];
  let bi = 0;
  const cols = [3.2, w / 2 - 6.2, w / 2 + 2.6, w - 6.4].filter((x, i, a) => x > 2.5 && x + 3.6 < w - 5.5 && (i === 0 || x - a[i - 1] > 3.8));
  for (let z = 5; z < d - 6; z += 4.8) {
    for (const x of cols) {
      if (Math.abs(x + 1.8 - w / 2) < 3.4) continue;
      const brand = brands[bi++ % brands.length];
      p.box(x, z, x + 3.6, z + 1.6, 0, 0.95, brand);
      p.box(x + 0.4, z + 0.4, x + 3.2, z + 1.2, 0, 0.98, '#fbf3f6', G);
      goods(p, r, x + 0.45, x + 3.15, z + 0.45, z + 1.15, [0.98], 0.12, ['#d64f7a', '#f2c6b0', '#c9a45a', '#ffffff', '#8a1f2c', '#2b2b2b'], 0.08, 0.16);
      p.box(x + 1.5, z + 0.7, x + 2.1, z + 0.9, 0.98, 2.2, brand, 0);
      p.box(x + 1.3, z + 0.65, x + 2.3, z + 0.95, 2.2, 2.6, '#ffffff', G);
      if (bi <= 3) p.person({ x: x + 1.8, z: z + 0.75, h: Math.PI / 2, role: ROLE.staff, tag: 'ba', name: 'BEAUTY ADVISOR', color: '#ff9ac8', ...uni('#1a1a1a', '#1a1a1a'),
        lines: ['Would you like to try our new lipstick?', 'This serum is our best seller.', 'Let me find a shade that suits you.'] });
      else p.spot(x + 1.8, z + 2.2, -Math.PI / 2);
      p.spot(x - 0.7, z + 0.8, 0);
    }
  }
  // Handbags along the west wall.
  p.box(0, 2, 0.6, d - 3, 0, 1.6, '#e8e0d4');
  goods(p, r, 0.6, 0.75, 2.2, d - 3.2, [0.5, 1.0], 0.35, ['#5a3a26', '#1a1a1a', '#c9a45a', '#8a1f2c', '#e8e0d4'], 0.35, 0.5, false, true);
  // Escalators in the back right corner, rising north to the next floor.
  const ex = w - 5.2;
  for (const [x0, up] of [[ex, true], [ex + 1.6, false]] as [number, boolean][]) {
    p.box(x0 - 0.15, 1, x0, 10, 0, 1.1, '#cfe3f2', G);
    p.box(x0 + 1.2, 1, x0 + 1.35, 10, 0, 1.1, '#cfe3f2', G);
    for (let k = 0; k < 18; k++) {
      const z1 = 10 - k * 0.5;
      p.box(x0, z1 - 0.5, x0 + 1.2, z1, 0, 0.12 + k * 0.17, k % 2 ? '#8a9098' : '#9aa1a9', S);
    }
    p.box(x0, 10, x0 + 1.2, 10.2, 0.03, 0.05, up ? '#5fe08a' : '#ffb000', T | G);
  }
  p.box(ex - 0.15, 0.4, ex + 2.95, 0.6, 2.4, 3.0, '#2b4a7a', G);
  p.person({ x: ex - 0.8, z: 10.6, h: Math.PI / 2, role: ROLE.staff, tag: 'esc', name: 'FLOOR GUIDE', color: '#9ad0ff', ...uni('#2b4a7a', '#2b4a7a', '#17141a'),
    lines: ['Please hold the handrail.', 'Going up! Women\'s fashion on two, menswear on three.', 'The food hall is in the basement.'] });
  // Information desk by the door.
  p.box(2, d - 5.2, 6.5, d - 4.4, 0, 1.0, '#f4f0e8');
  p.box(2, d - 5.2, 6.5, d - 5.1, 1.0, 1.05, '#c9a45a', 0);
  p.box(2.2, d - 5.6, 6.3, d - 5.5, 1.6, 2.4, '#c9a45a', G);
  p.person({ x: 4.2, z: d - 5.75, h: Math.PI / 2, role: ROLE.staff, tag: 'info', name: 'INFORMATION', color: '#ffe08a', ...uni('#c94f6a', '#2b2b33'),
    lines: [`Irasshaimase. Welcome to ${p.name}.`, 'Women\'s fashion is on the second floor.', 'The food hall is in the basement, on your left.', 'Have a wonderful day of shopping.'] });
  p.spot(w / 2, d * 0.4, 0); p.spot(w / 2, 2, -Math.PI / 2); p.spot(ex - 1.5, 11.5, -Math.PI / 2);
  plant(p, 1.2, d - 1.4); plant(p, w - 1.2, d - 1.4);
  p.crowd = 8 + Math.floor(r() * 4);
  p.view = 30;
}

function cafe(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#b68a5d', '#a97f55', 0.45, '#efe4d2', 3, true);
  // Counter along the back, green tile splashback, brass espresso machine.
  p.box(0, 0, w, 0.4, 0.9, 2.6, '#3f6b55', 0);
  p.box(0, 0, w, 0.45, 0, 0.9, '#d8c7a8');
  goods(p, r, 0.3, w - 0.3, 0.4, 0.5, [1.6, 2.1], 0.25, ['#e8e4da', '#c9a45a', '#5a3a26', '#ffffff'], 0.1, 0.2);
  p.box(2, 1.4, w - 2, 2.1, 0, 1.05, '#5b3b28');
  p.box(2, 1.4, w - 2, 2.1, 1.05, 1.1, '#d8c7a8', 0);
  p.box(2.4, 1.5, 4.4, 2.05, 1.1, 1.55, '#fff0d0', G);
  goods(p, r, 2.5, 4.3, 1.6, 1.95, [1.12, 1.33], 0.12, ['#e8b060', '#8a4a2a', '#f2e0c0', '#d64f7a', '#5cb85c'], 0.15, 0.25, true);
  const mx = w - 5;
  p.box(mx, 1.5, mx + 1.2, 2.0, 1.1, 1.7, '#c9a45a', 0);
  p.box(mx + 0.2, 1.45, mx + 1.0, 1.5, 1.4, 1.6, '#3a3a3a', 0);
  p.box(mx + 0.5, 1.6, mx + 0.7, 1.8, 1.7, 2.1, '#e8b54a', 0);
  p.steam.push(mx + 0.6, 2.2, 1.7);
  p.box(w / 2 - 2, 0.42, w / 2 + 2, 0.46, 1.7, 2.6, '#2b2b2b', 0);
  goods(p, r, w / 2 - 1.8, w / 2 + 1.8, 0.46, 0.47, [1.85, 2.1, 2.35], 0.05, ['#f4f0e8', '#ffd27a'], 0.4, 0.9, true);
  p.box(1, 2.1, 2, 2.8, 0, 1.05, '#5b3b28');
  p.person({ x: w / 2, z: 0.95, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'BARISTA', color: '#8affc1', ...uni('#2f5a3a', '#2b2b2b'),
    lines: ['Hi! What can I get you?', 'One steam latte, coming right up.', 'Our matcha cake is fresh today.', 'Sit anywhere you like!'] });
  p.spot(w / 2 - 0.5, 2.9, -Math.PI / 2); p.spot(w / 2 + 0.8, 3.3, -Math.PI / 2);
  // Tables.
  for (let z = 4.6; z < d - 3.4; z += 2.4) {
    for (let x = 2.2; x < w - 1.5; x += 2.6) {
      if (Math.abs(x - p.doorX) < 1.8 && z > d - 6) continue;
      table(p, x, z, 0.75, 0.75, '#7a5236', '#3b2a20', [[-0.65, 0, 0], [0.65, 0, Math.PI]]);
    }
  }
  // Sofa along the west wall.
  p.box(0, 3.4, 0.7, d - 3, 0, 0.55, '#6b2b3a');
  p.box(0, 3.4, 0.25, d - 3, 0.55, 1.0, '#5a2230', 0);
  plant(p, w - 0.8, d - 1.4, 0.5);
  p.crowd = 4 + Math.floor(r() * 3);
  p.view = 22;
}

function restaurant(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#6a625a', '#625a52', 0.5, '#e8dcc4', 3);
  // Open kitchen behind the counter: steel, pots, steam.
  p.box(0, 0, w, 0.7, 0, 0.95, '#b9bec4');
  p.box(0, 0, w, 0.35, 0.95, 2.6, '#d8d0c0', 0);
  for (let x = 1.5; x < w - 1.5; x += 1.6) {
    p.box(x, 0.1, x + 0.9, 0.65, 0.95, 1.35, '#8f969c', 0);
    p.box(x + 0.05, 0.15, x + 0.85, 0.6, 1.35, 1.37, '#e8dcc0', G);
    p.steam.push(x + 0.45, 1.6, 0.4);
  }
  p.box(0.3, 1.6, w - 0.3, 2.0, 0, 0.95, '#b9bec4');
  // Wooden counter and red stools.
  p.box(0.5, 2.6, w - 0.5, 3.4, 0, 1.05, '#c49a6c');
  p.box(0.5, 2.6, w - 0.5, 2.7, 1.05, 1.3, '#a87c50', 0);
  for (let x = 1.2; x < w - 1; x += 0.75) {
    p.box(x - 0.18, 3.75, x + 0.18, 4.1, 0, 0.6, '#c0392b', 0);
    p.spot(x, 3.92, -Math.PI / 2, true);
    p.box(x - 0.15, 2.7, x + 0.15, 3.0, 1.05, 1.12, '#e8dcc0', 0);
  }
  // Noren and red lanterns.
  p.box(w / 2 - 1.5, 0.35, w / 2 + 1.5, 0.4, 1.8, 2.6, '#1f2a44', 0);
  for (const lx of [1.0, w - 1.0]) p.box(lx - 0.25, d * 0.6 - 0.25, lx + 0.25, d * 0.6 + 0.25, 1.8, 2.5, '#ff5a3c', G | S);
  // Ticket machine by the door.
  p.box(0.2, d - 3.2, 1.0, d - 2.2, 0, 1.75, '#e8e4dc');
  for (let k = 0; k < 4; k++) p.box(1.0, d - 3.1 + k * 0.22, 1.04, d - 2.92 + k * 0.22, 1.0, 1.6, pickc(r, ['#ffd84a', '#ff7a3c', '#6ad0ff', '#ffffff']), G);
  // Four-seat tables in the front.
  for (let x = 3; x < w - 2; x += 3.2) {
    if (Math.abs(x - p.doorX) < 1.6) continue;
    table(p, x, d - 4.4, 1.3, 0.8, '#8a5a3a', '#3b2a20', [[-0.4, -0.65, Math.PI / 2], [0.4, -0.65, Math.PI / 2], [-0.4, 0.65, -Math.PI / 2], [0.4, 0.65, -Math.PI / 2]]);
  }
  p.person({ x: w * 0.4, z: 1.2, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'RAMEN CHEF', color: '#ffb07a', ...uni('#f4f0e8', '#2b2b2b', '#1f2a44'),
    lines: ['Irasshai!!', 'Buy a ticket at the machine first!', 'Tonkotsu, extra firm noodles? Coming up!', 'Kaedama? Extra noodles, a hundred yen!'] });
  p.person({ x: w * 0.7, z: 1.2, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk2', name: 'COOK', color: '#ffb07a', ...uni('#1f2a44', '#2b2b2b', '#f4f0e8'),
    lines: ['Hai, irasshai!', 'Careful, the bowl is hot.'] });
  p.crowd = 5 + Math.floor(r() * 3);
  p.view = 22;
}

function library(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#7d8b74', '#76846d', 0, '#efe7d8', 3.2);
  p.patch(0, d - 6, w, d, '#a89a80', 0.004);
  // Bookshelf rows on the west two-thirds.
  const sx1 = w * 0.62;
  for (let z = 2.2; z < d - 7; z += 2.6) {
    p.box(1.2, z, sx1, z + 0.6, 0, 2.0, '#6b4a32');
    for (const [z0, z1] of [[z - 0.02, z + 0.12], [z + 0.48, z + 0.62]]) goods(p, r, 1.3, sx1 - 0.1, z0, z1, [0.1, 0.5, 0.9, 1.3, 1.7], 0.3, BOOKS, 0.15, 0.45);
    p.box(1.2, z, sx1, z + 0.6, 2.0, 2.04, '#5a3a26', 0);
    p.spot(1.6 + r() * (sx1 - 3), z + 1.3, -Math.PI / 2);
  }
  p.box(0, 1, 0.5, d - 6.5, 0, 2.4, '#6b4a32');
  goods(p, r, 0.45, 0.52, 1.1, d - 6.6, [0.1, 0.55, 1.0, 1.45, 1.9], 0.35, BOOKS, 0.15, 0.4, false, true);
  // Reading tables with green banker's lamps.
  for (let z = 2.4; z < d - 7.5; z += 3.4) {
    const x = (sx1 + w) / 2 + 0.3;
    p.box(x - 1.3, z, x + 1.3, z + 1.0, 0, 0.76, '#8a6a4a');
    for (const lx of [x - 0.7, x + 0.7]) {
      p.box(lx - 0.15, z + 0.35, lx + 0.15, z + 0.65, 0.76, 1.1, '#c9a45a', 0);
      p.box(lx - 0.22, z + 0.3, lx + 0.22, z + 0.7, 1.1, 1.2, '#4fbf6a', G);
    }
    for (const sx of [-0.8, 0, 0.8]) {
      p.box(x + sx - 0.2, z - 0.55, x + sx + 0.2, z - 0.15, 0, 0.45, '#5a3a26', 0);
      p.spot(x + sx, z - 0.35, Math.PI / 2, true);
      p.box(x + sx - 0.2, z + 1.15, x + sx + 0.2, z + 1.55, 0, 0.45, '#5a3a26', 0);
      p.spot(x + sx, z + 1.35, -Math.PI / 2, true);
      p.box(x + sx - 0.14, z + 0.05, x + sx + 0.14, z + 0.3, 0.76, 0.79, pickc(r, ['#f4f0e8', '#e8dcc0']), 0);
    }
  }
  // Circulation desk by the door.
  const cx = w - 6.5;
  p.box(cx, d - 5.5, w - 1.2, d - 4.7, 0, 1.0, '#8a6a4a');
  p.box(cx, d - 5.5, cx + 0.8, d - 3.2, 0, 1.0, '#8a6a4a');
  p.box(cx + 1.5, d - 5.4, cx + 2.0, d - 5.0, 1.0, 1.35, '#3a3d42', 0);
  p.box(cx + 1.55, d - 5.0, cx + 1.95, d - 4.95, 1.05, 1.3, '#9ad0ff', G);
  goods(p, r, cx + 2.4, w - 1.4, d - 5.4, d - 4.8, [1.0], 0.15, BOOKS, 0.2, 0.4);
  p.person({ x: cx + 2.6, z: d - 6.1, h: Math.PI / 2, role: ROLE.staff, tag: 'librarian', name: 'LIBRARIAN', color: '#c9f0a8', ...uni('#8a6a8a', '#3a3a44', '#9a8f86'),
    lines: ['Welcome to the library.', 'Please keep your voice down.', 'Books are due back in two weeks.', 'The reading tables are on the right.'] });
  plant(p, 1.0, d - 1.5); plant(p, w - 1.0, d - 1.5);
  p.crowd = 5 + Math.floor(r() * 4);
  p.view = 28;
}

function station(p: Plan, r: R): void {
  const { w, d } = p;
  p.farX = w / 2;
  shell(p, '#cfcac0', '#c6c1b7', 1.0, '#e5e1d8', 3.6);
  const gz = Math.round(d * 0.5);
  p.gateZ = gz;
  // Tactile paving from the door to the gates.
  p.patch(p.doorX - 0.15, gz + 1.5, p.doorX + 0.15, d, '#f2c200', 0.01);
  p.patch(p.doorX - 4, gz + 1.5, p.doorX + 4, gz + 1.8, '#f2c200', 0.01);
  // Pillars.
  for (let x = 6; x < w - 4; x += 8) for (const z of [gz + 5, gz - 5]) if (z > 2 && z < d - 3) p.box(x - 0.4, z - 0.4, x + 0.4, z + 0.4, 0, 3.6, '#b5b0a6');
  // Ticket machines on the west wall, fare map above.
  for (let z = gz + 2; z < gz + 8 && z < d - 3; z += 1.0) {
    p.box(0, z, 0.8, z + 0.85, 0, 1.75, '#d6dde3');
    p.box(0.8, z + 0.1, 0.84, z + 0.75, 0.9, 1.5, '#8fe0ff', G);
  }
  p.box(0, gz + 2, 0.1, Math.min(gz + 8, d - 3), 2.0, 3.2, '#f4f4f0', G);
  for (let k = 0; k < 6; k++) p.box(0.1, gz + 2.3 + k * 0.9, 0.12, gz + 2.5 + k * 0.9, 2.2 + (k % 3) * 0.3, 2.9 - (k % 2) * 0.3, ['#80c241', '#f39700', '#8f76d6', '#e60012', '#00a7db', '#9caeb7'][k], G);
  p.spot(1.3, gz + 4, Math.PI);
  // The gate line: cabinets with gaps, railings to both walls, the station office on the east end.
  const a = p.doorX - 5, b = p.doorX + 5;
  p.box(0, gz - 0.1, a, gz + 0.1, 0, 1.1, '#9aa3ab');
  for (let x = a; x <= b + 0.01; x += 1.5) {
    p.box(x - 0.15, gz - 0.7, x + 0.15, gz + 0.7, 0, 1.0, '#c7ccd2');
    p.box(x - 0.13, gz + 0.45, x + 0.13, gz + 0.65, 1.0, 1.05, '#4fbf6a', G);
    p.box(x - 0.13, gz - 0.65, x + 0.13, gz - 0.45, 1.0, 1.05, '#4fbf6a', G);
  }
  const ox = b + 0.6;
  p.box(ox, gz - 1.6, Math.min(w, ox + 4), gz + 1.4, 0, 2.6, '#e8e4dc');
  p.box(ox - 0.02, gz - 1.3, ox, gz + 1.1, 1.0, 2.0, '#cfe8f2', G);
  p.box(Math.min(w, ox + 4), gz - 0.1, w, gz + 0.1, 0, 1.1, '#9aa3ab');
  p.person({ x: ox - 0.6, z: gz + 1.0, h: Math.PI, role: ROLE.staff, tag: 'gate', name: 'STATION STAFF', color: '#80c241', ...uni('#2b3a5a', '#2b3a5a', '#1d2350'),
    lines: ['Where are you heading today?', 'Please touch your IC card at the gate.', 'The Yamanote Line is running on schedule.', 'Mind the gap!'] });
  // Stairs up to the platforms, colour-coded by line, and the departure board on the back wall.
  const lines = ['#80c241', '#f39700', '#8f76d6', '#e60012'];
  const stairs: number[] = [];
  for (let x = 3, k = 0; x + 3.2 < w - 2; x += 5.2, k++) {
    if (Math.abs(x + 1.6 - p.farX) < 3.4) continue;
    for (let s = 0; s < 14; s++) p.box(x, 0.5 + s * 0.4, x + 3.2, 0.9 + s * 0.4, 0, 3.2 - s * 0.22, s % 2 ? '#a8a49c' : '#b5b0a6', S);
    p.box(x - 0.12, 0.5, x, 6.5, 0, 1.0, '#8a8f96'); p.box(x + 3.2, 0.5, x + 3.32, 6.5, 0, 1.0, '#8a8f96');
    p.box(x, 6.8, x + 3.2, 7.0, 0.02, 0.04, lines[k % 4], T | G);
    p.box(x + 0.4, 6.4, x + 2.8, 6.5, 2.4, 2.9, lines[k % 4], G);
    stairs.push(p.spot(x + 1.6, 7.3, -Math.PI / 2));
  }
  const bx0 = p.farX - 6, bx1 = p.farX + 6;
  p.box(bx0, 0, bx1, 0.15, 2.2, 3.5, '#1d1d1d', G);
  for (let k = 0; k < 4; k++) {
    p.blink(bx0 + 0.3, 2.35 + k * 0.28, 0.15, bx0 + 4, 2.55 + k * 0.28, 0.17, 2);
    p.box(bx0 + 4.2, 0.15, bx1 - 0.3, 0.17, 2.4 + k * 0.28, 2.52 + k * 0.28, k % 2 ? '#46d160' : '#ffb000', G);
  }
  for (const s of stairs) p.sources.push(s);
  p.sources.push(p.spot(p.farX, 0.8, Math.PI / 2));
  p.spot(p.doorX + 3, gz + 4, 0); p.spot(p.doorX - 3, gz - 4, 0);
  p.crowd = 18 + Math.floor(r() * 6);
  p.view = 32;
}

function hotel(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#ece4d6', '#e2d8c6', 1.0, '#efe6d6', 3.6);
  p.box(0, 0, w, 0.2, 0, 3.6, '#8a5a3a', 0);
  // Red carpet runner to the desk.
  p.patch(p.doorX - 1.3, 3.4, p.doorX + 1.3, d, '#c9a45a', 0.008);
  p.patch(p.doorX - 1.15, 3.4, p.doorX + 1.15, d, '#7b1e2c', 0.01);
  // Reception desk with a brass logo behind.
  const dx0 = p.doorX - 4, dx1 = p.doorX + 4;
  p.box(dx0, 2.2, dx1, 3.2, 0, 1.1, '#5a3a26');
  p.box(dx0, 2.2, dx1, 3.2, 1.1, 1.15, '#e8d8b0', 0);
  p.box(p.doorX - 1.5, 0.2, p.doorX + 1.5, 0.3, 1.6, 2.8, '#e6c15a', G);
  p.box(dx0 + 1, 2.3, dx0 + 1.4, 2.6, 1.15, 1.45, '#2a2a2a', 0);
  p.box(dx1 - 1.4, 2.3, dx1 - 1, 2.6, 1.15, 1.45, '#2a2a2a', 0);
  p.box(p.doorX - 0.2, 2.5, p.doorX + 0.2, 2.9, 1.15, 1.25, '#c9a45a', 0);
  const lines = [`Welcome to the ${p.name}... are you a guest here?`, 'May I see your room key, please?', 'I\'m sorry, I can\'t find a reservation under that name.', 'Rooms start at 38,000 yen a night.'];
  p.person({ x: p.doorX - 1.8, z: 1.4, h: Math.PI / 2, role: ROLE.staff, tag: 'reception', name: 'RECEPTION', color: '#ffe08a', ...uni('#1f2a44', '#1f2a44'), lines });
  p.person({ x: p.doorX + 1.8, z: 1.4, h: Math.PI / 2, role: ROLE.staff, tag: 'reception2', name: 'RECEPTION', color: '#ffe08a', ...uni('#1f2a44', '#1f2a44'), lines: lines.slice(1) });
  // Lounge on the west side: sofas round a low table on a rug.
  const lx = Math.max(3.5, p.doorX - 7.5), lz = d * 0.55;
  p.patch(lx - 2.6, lz - 2.2, lx + 2.6, lz + 2.2, '#3e5a7a', 0.008);
  p.box(lx - 0.8, lz - 0.5, lx + 0.8, lz + 0.5, 0, 0.45, '#5a3a26');
  for (const [sx, sz, sw, sd, h] of [[0, -1.5, 2.6, 0.8, Math.PI / 2], [0, 1.5, 2.6, 0.8, -Math.PI / 2]] as number[][]) {
    p.box(lx + sx - sw / 2, lz + sz - sd / 2, lx + sx + sw / 2, lz + sz + sd / 2, 0, 0.45, '#2f3e55');
    p.box(lx + sx - sw / 2, lz + sz + (sz < 0 ? -sd / 2 : sd / 2 - 0.2), lx + sx + sw / 2, lz + sz + (sz < 0 ? -sd / 2 + 0.2 : sd / 2), 0.45, 0.9, '#26344a', 0);
    p.spot(lx + sx - 0.6, lz + sz * 0.62, h, true); p.spot(lx + sx + 0.6, lz + sz * 0.62, h, true);
  }
  // Lifts with brass doors on the east wall.
  for (let k = 0; k < 2; k++) {
    const z = 5 + k * 3;
    if (z + 1.6 > d - 3) break;
    p.box(w - 0.15, z, w, z + 1.6, 0, 2.4, '#c9a45a', 0);
    p.box(w - 0.18, z + 0.79, w - 0.15, z + 0.81, 0, 2.4, '#7a5a2a', 0);
    p.box(w - 0.18, z + 0.6, w - 0.15, z + 1.0, 2.5, 2.7, '#ffb000', G);
    p.spot(w - 1.2, z + 0.8, 0);
  }
  plant(p, 1.0, 1.0); plant(p, w - 1.0, 1.0); plant(p, 1.2, d - 1.6, 0.7); plant(p, w - 1.2, d - 1.6, 0.7);
  // Bell cart.
  p.box(p.doorX + 3.2, d - 4.5, p.doorX + 4.3, d - 3.8, 0, 0.3, '#c9a45a');
  p.box(p.doorX + 3.25, d - 4.45, p.doorX + 3.9, d - 3.85, 0.3, 0.9, '#5a3a26', 0);
  p.person({ x: p.doorX + 2.6, z: d - 2.8, h: Math.PI, role: ROLE.guard, tag: 'guard', name: 'SECURITY', color: '#ff9a9a', ...uni('#1c1e24', '#1c1e24'), hp: 90,
    lines: ['Good evening.', 'Can I help you, sir?'] });
  p.person({ x: p.doorX + 3.8, z: d - 5.2, h: Math.PI / 2, role: ROLE.staff, tag: 'bell', name: 'BELLHOP', color: '#ff9a9a', ...uni('#a8283a', '#1c1e24'),
    lines: ['Can I take your bags?', 'The lifts are just over there.'] });
  p.suits = true;
  p.crowd = 3 + Math.floor(r() * 3);
  p.view = 26;
}

function office(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#c9ccd0', '#bfc3c8', 1.2, '#e4e6e8', 3.6);
  const gz = Math.round(d * 0.52);
  p.gateZ = gz;
  // Security gates with glass flaps, glass partitions out to the walls.
  const a = p.doorX - 3.2, b = p.doorX + 3.2;
  p.box(0, gz - 0.06, a, gz + 0.06, 0, 1.6, '#dff1fb', G);
  p.box(b, gz - 0.06, w, gz + 0.06, 0, 1.6, '#dff1fb', G);
  for (let x = a; x <= b + 0.01; x += 1.6) {
    p.box(x - 0.15, gz - 0.8, x + 0.15, gz + 0.8, 0, 1.05, '#b9bec4');
    p.box(x - 0.13, gz + 0.55, x + 0.13, gz + 0.75, 1.05, 1.08, '#2f6fd6', G);
    if (x < b) p.box(x + 0.15, gz - 0.03, x + 0.45, gz + 0.03, 0.4, 1.0, '#bfe6ff', G);
    if (x < b) p.box(x + 1.15, gz - 0.03, x + 1.45, gz + 0.03, 0.4, 1.0, '#bfe6ff', G);
  }
  // Lifts on the back wall, the company logo between them.
  for (let k = 0; k < 4; k++) {
    const x = 2 + k * ((w - 4) / 4);
    if (Math.abs(x + 0.8 - w / 2) < 2) continue;
    p.box(x, 0, x + 1.6, 0.15, 0, 2.4, '#a7adb3', 0);
    p.box(x + 0.79, 0.12, x + 0.81, 0.16, 0, 2.4, '#6a7078', 0);
    p.box(x + 0.5, 0.12, x + 1.1, 0.18, 2.5, 2.7, '#ff7a3c', G);
    p.sources.push(p.spot(x + 0.8, 1.0, Math.PI / 2));
  }
  p.box(w / 2 - 1.8, 0, w / 2 + 1.8, 0.2, 1.4, 2.6, '#2f6fd6', G);
  p.box(w / 2 - 1.5, 0.18, w / 2 + 1.5, 0.22, 1.7, 2.3, '#ffffff', G);
  // Reception and a waiting sofa in front of the gates.
  p.box(1.5, d - 7.2, 5.5, d - 6.4, 0, 1.05, '#e8e8e8');
  p.box(1.5, d - 7.2, 5.5, d - 7.1, 1.05, 1.1, '#2f6fd6', G);
  p.person({ x: 3.5, z: d - 7.8, h: Math.PI / 2, role: ROLE.staff, tag: 'reception', name: 'RECEPTION', color: '#9ad0ff', ...uni('#e8e8e8', '#2b2f3a'),
    lines: ['Do you have an appointment?', 'I\'m afraid I can\'t let you up without an appointment.', 'Please wait over there.'] });
  p.box(w - 4.5, d - 4.2, w - 1, d - 3.4, 0, 0.45, '#2b2f3a');
  p.box(w - 4.5, d - 3.6, w - 1, d - 3.4, 0.45, 0.9, '#20242c', 0);
  plant(p, 1.0, gz - 1.5); plant(p, w - 1.0, gz - 1.5); plant(p, 1.0, d - 1.5); plant(p, w - 1.0, d - 1.5);
  p.person({ x: b + 0.9, z: gz + 1.2, h: Math.PI, role: ROLE.guard, tag: 'guard', name: 'SECURITY', color: '#ff9a9a', ...uni('#3a4256', '#2b2f3a', '#1d2350'), hp: 90, weapon: 1,
    lines: ['Excuse me, what are you doing here?'] });
  p.sources.push(p.spot(p.doorX, d - 1.6, -Math.PI / 2));
  p.suits = true;
  p.crowd = 5 + Math.floor(r() * 3);
  p.view = 26;
}

function shrine(p: Plan, r: R): void {
  const { w, d } = p;
  // Open sky: gravel, a fence and trees instead of walls.
  p.box(0, 0, w, d, -0.1, 0, '#d3cbb8', T);
  for (let k = 0; k < 80; k++) { const x = r() * w, z = r() * d; p.patch(x, z, x + 0.3, z + 0.3, '#c6bea9', 0.003); }
  p.patch(p.doorX - 1.0, 6, p.doorX + 1.0, d, '#a59e8f', 0.008);
  for (let z = 6.2; z < d; z += 0.9) p.patch(p.doorX - 0.95, z, p.doorX + 0.95, z + 0.06, '#8f887a', 0.01);
  const fence = '#7b4b2e';
  p.box(-0.3, -0.3, w + 0.3, 0, 0, 1.2, fence);
  p.box(-0.3, 0, 0, d + 0.3, 0, 1.2, fence);
  p.box(w, 0, w + 0.3, d + 0.3, 0, 1.2, fence);
  const g0 = p.doorX - p.doorW / 2, g1 = p.doorX + p.doorW / 2;
  p.box(0, d, g0, d + 0.3, 0, 1.0, fence);
  p.box(g1, d, w, d + 0.3, 0, 1.0, fence);
  p.patch(g0 + 0.1, d + 0.15, g1 - 0.1, d + 0.3, '#5fe08a', 0.014, true);
  for (let z = 1; z < d - 2; z += 2.2) for (const x of [0.9, w - 0.9]) {
    p.box(x - 0.25, z - 0.25, x + 0.25, z + 0.25, 0, 2.0, '#5a3a26');
    p.box(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 2.0, 3.6 + r(), r() < 0.5 ? '#2f6b3a' : '#3f7f45', 0);
  }
  // Torii.
  const tz = d - 3.5, tc = '#d2452b';
  p.box(p.doorX - 1.8, tz - 0.2, p.doorX - 1.4, tz + 0.2, 0, 3.6, tc);
  p.box(p.doorX + 1.4, tz - 0.2, p.doorX + 1.8, tz + 0.2, 0, 3.6, tc);
  p.box(p.doorX - 2.1, tz - 0.15, p.doorX + 2.1, tz + 0.15, 2.9, 3.15, tc, 0);
  p.box(p.doorX - 2.5, tz - 0.25, p.doorX + 2.5, tz + 0.25, 3.6, 3.85, '#2a2a2a', 0);
  // Stone lanterns and guardian lions along the path.
  for (let z = 8; z < d - 5; z += 4) for (const s of [-1, 1]) {
    const x = p.doorX + s * 2.2;
    p.box(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 0, 0.6, '#a39e95');
    p.box(x - 0.22, z - 0.22, x + 0.22, z + 0.22, 0.6, 1.1, '#ffe8a0', G);
    p.box(x - 0.35, z - 0.35, x + 0.35, z + 0.35, 1.1, 1.3, '#8f8a82', 0);
  }
  for (const s of [-1, 1]) {
    const x = p.doorX + s * 2.4;
    p.box(x - 0.45, 6.2, x + 0.45, 7.1, 0, 0.6, '#9a9590');
    p.box(x - 0.3, 6.3, x + 0.3, 7.0, 0.6, 1.4, '#b8b2a8', 0);
  }
  // Temizuya: a stone basin under a little roof.
  const wx = Math.max(2.6, p.doorX - 5.5), wz = d * 0.55;
  p.box(wx - 1, wz - 0.5, wx + 1, wz + 0.5, 0, 0.8, '#8a8a84');
  p.box(wx - 0.85, wz - 0.35, wx + 0.85, wz + 0.35, 0.8, 0.82, '#7fc8d8', G);
  for (const [ox, oz] of [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]]) p.box(wx + ox - 0.1, wz + oz - 0.1, wx + ox + 0.1, wz + oz + 0.1, 0, 2.4, '#7b4b2e');
  p.box(wx - 1.6, wz - 1.2, wx + 1.6, wz + 1.2, 2.4, 2.7, '#3d3a36', 0);
  p.spot(wx, wz + 1.0, -Math.PI / 2);
  // Main hall with the offering box.
  const hx0 = p.doorX - 5, hx1 = p.doorX + 5;
  p.box(hx0, 0.4, hx1, 4.6, 0, 2.8, '#8a4b2b');
  p.box(hx0 + 0.6, 4.6, hx1 - 0.6, 4.62, 0.4, 2.4, '#e8dcc0', 0);
  p.box(hx0 - 0.8, -0.2, hx1 + 0.8, 5.4, 2.8, 3.3, '#3d4a44', 0);
  p.box(hx0 - 0.3, 0.3, hx1 + 0.3, 4.9, 3.3, 3.8, '#34403a', 0);
  for (let k = 0; k < 3; k++) p.box(p.doorX - 2 + k * 0.1, 4.6 + k * 0.3, p.doorX + 2 - k * 0.1, 4.9 + k * 0.3, 0, 0.3 - k * 0.1, '#7b4b2e');
  p.box(p.doorX - 0.9, 5.5, p.doorX + 0.9, 6.0, 0, 0.8, '#6b4024');
  for (let k = 0; k < 6; k++) p.box(p.doorX - 0.85 + k * 0.3, 5.5, p.doorX - 0.7 + k * 0.3, 6.0, 0.8, 0.84, '#3a2414', 0);
  p.box(p.doorX - 0.05, 5.0, p.doorX + 0.05, 5.1, 0.8, 2.8, '#e84a3a', 0);
  p.box(p.doorX - 0.2, 4.95, p.doorX + 0.2, 5.15, 2.6, 2.85, '#c9a45a', 0);
  p.offering = [p.doorX, 6.6];
  p.spot(p.doorX - 0.6, 6.6, -Math.PI / 2); p.spot(p.doorX + 0.6, 6.6, -Math.PI / 2);
  // Ema rack and the amulet stall on the east side.
  const ex = Math.min(w - 2.6, p.doorX + 5.5);
  p.box(ex - 1.2, 7.5, ex + 1.2, 7.7, 0, 1.6, '#7b4b2e');
  goods(p, r, ex - 1.15, ex + 1.15, 7.7, 7.75, [0.8, 1.2], 0.25, ['#e8c79a', '#e0bc8a', '#f0d4aa'], 0.18, 0.22);
  p.spot(ex, 8.3, -Math.PI / 2);
  p.box(ex - 1.4, d * 0.6, ex + 1.4, d * 0.6 + 0.8, 0, 0.9, '#f4f0e8');
  goods(p, r, ex - 1.3, ex + 1.3, d * 0.6 + 0.1, d * 0.6 + 0.7, [0.9], 0.08, ['#e84a3a', '#2f6fd6', '#c9a45a', '#ffffff', '#5cb85c'], 0.12, 0.2, true);
  p.person({ x: ex, z: d * 0.6 - 0.6, h: Math.PI / 2, role: ROLE.staff, tag: 'miko', name: 'SHRINE MAIDEN', color: '#ff8a8a', ...uni('#f7f7f2', '#c8302b'),
    lines: ['Omamori for traffic safety? Very popular in Shibuya.', 'Would you like to draw an omikuji fortune?', 'Hang your wish on the ema rack.'] });
  p.person({ x: p.doorX + 2.2, z: 5.6, h: Math.PI / 2, role: ROLE.staff, tag: 'priest', name: 'PRIEST', color: '#d8f0ff', ...uni('#f7f7f2', '#7ea6cf', '#17141a'),
    lines: ['Welcome. Please rinse your hands at the temizuya first.', 'Two bows, two claps, one bow.', 'May the kami watch over you.'] });
  p.crowd = 3 + Math.floor(r() * 3);
  p.view = 28;
}

function karaoke(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#2a2236', '#2f2740', 0.8, '#3a2e4a', 2.6);
  // Reception with a pink neon edge and the drink bar.
  p.box(1, d - 6.2, 6.5, d - 5.4, 0, 1.05, '#1e1828');
  p.box(1, d - 5.45, 6.5, d - 5.4, 0.2, 1.0, '#ff4fd8', G);
  p.box(1, d - 6.2, 6.5, d - 5.4, 1.05, 1.08, '#4a3a5a', 0);
  p.person({ x: 3.6, z: d - 6.8, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'FRONT DESK', color: '#ff7ad9', ...uni('#ff4fd8', '#1e1828'),
    lines: ['Irasshaimase! How many hours? The drink bar is free!', 'Room 4 is free. Enjoy!', 'Please keep your door shut... next door are singing enka.', 'Last order is at five a.m.!'] });
  p.box(w - 3.5, d - 2.0, w - 0.3, d - 1.2, 0, 1.4, '#d8d8e0');
  for (let k = 0; k < 4; k++) p.box(w - 3.3 + k * 0.75, d - 1.25, w - 2.8 + k * 0.75, d - 1.2, 0.8, 1.2, pickc(r, DRINKS), G);
  // A corridor of booths running north.
  const c0 = p.doorX - 1.1, c1 = p.doorX + 1.1, top = d - 8;
  p.patch(c0, 0, c1, top, '#4a2a5a', 0.008);
  for (const side of [-1, 1]) {
    const wx0 = side < 0 ? 0 : c1, wx1 = side < 0 ? c0 : w;
    const wallX = side < 0 ? c0 : c1;
    for (let z = 0.2; z + 3.2 <= top; z += 3.4) {
      // Partition wall along the corridor with a glass door.
      p.box(wallX - 0.1, z, wallX + 0.1, z + 1.2, 0, 2.4, '#3a2e4a');
      p.box(wallX - 0.1, z + 2.2, wallX + 0.1, z + 3.4, 0, 2.4, '#3a2e4a');
      p.box(wx0, z + 3.3, wx1, z + 3.5, 0, 2.4, '#3a2e4a');
      p.box(wallX - 0.12, z + 1.2, wallX + 0.12, z + 2.2, 2.1, 2.4, pickc(r, ['#ff4fd8', '#6af2ff', '#fff27a', '#9a7aff']), G);
      // U sofa, table, the big screen on the outer wall.
      const ix0 = Math.min(wx0, wx1) + 0.3, ix1 = Math.max(wx0, wx1) - 0.3;
      const far = side < 0 ? ix0 : ix1;
      p.box(ix0, z + 0.3, ix1, z + 0.9, 0, 0.45, '#7b2b5a', S);
      p.box(ix0, z + 2.6, ix1, z + 3.2, 0, 0.45, '#7b2b5a', S);
      const mid = (ix0 + ix1) / 2;
      p.box(mid - 0.7, z + 1.3, mid + 0.7, z + 2.2, 0, 0.5, '#20182a');
      goods(p, r, mid - 0.6, mid + 0.6, z + 1.4, z + 2.1, [0.5], 0.15, DRINKS, 0.08, 0.15);
      p.blink(far - (side < 0 ? 0 : 0.08), z + 1.0, far + (side < 0 ? 0.08 : 0), z + 2.5, 0.9, 2.1, 1);
      p.box(mid - 0.3, z + 0.1, mid + 0.3, z + 0.2, 2.3, 2.4, '#ff4fd8', G);
      p.spot(mid - 0.6, z + 0.95, Math.PI / 2, true);
      p.spot(mid + 0.6, z + 2.55, -Math.PI / 2, true);
    }
  }
  p.spot(p.doorX, d - 4, 0);
  p.crowd = 6 + Math.floor(r() * 4);
  p.view = 24;
}

function arcade(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#1e1833', '#221b3a', 0, '#1a1528', 3);
  for (let k = 0; k < 160; k++) {
    const x = r() * (w - 0.3), z = r() * (d - 0.3);
    p.patch(x, z, x + 0.18, z + 0.18, pickc(r, ['#ff4fd8', '#6af2ff', '#fff27a', '#3a2f66', '#3a2f66']), 0.004, true);
  }
  // Crane games by the door.
  for (let k = 0; k < 4; k++) {
    const x = 1.2 + k * 1.5;
    if (x + 1.3 > p.doorX - 1.6) break;
    const z = d - 2.8;
    p.box(x, z, x + 1.3, z + 1.3, 0, 0.9, '#f4f4f8');
    for (const [ox, oz] of [[0, 0], [1.22, 0], [0, 1.22], [1.22, 1.22]]) p.box(x + ox, z + oz, x + ox + 0.08, z + oz + 0.08, 0.9, 1.95, '#ff9ae0', G);
    p.box(x + 0.05, z + 0.05, x + 1.25, z + 1.25, 0.9, 0.92, '#e8f6ff', G);
    goods(p, r, x + 0.1, x + 1.2, z + 0.2, z + 1.1, [0.92], 0.3, ['#ff9ac8', '#fff27a', '#8affc1', '#9a7aff', '#ffffff'], 0.2, 0.3);
    p.box(x, z, x + 1.3, z + 1.3, 1.95, 2.05, '#ff7ad9', G);
    p.box(x + 0.6, z + 0.6, x + 0.7, z + 0.7, 1.4, 1.95, '#c0c0c8', 0);
    p.spot(x + 0.65, z - 0.5, Math.PI / 2);
  }
  // Rows of video cabinets, back to back.
  for (let z = 2.2; z < d - 6; z += 3.4) {
    for (let x = 1.5; x + 0.8 < w - 1.5; x += 0.95) {
      if (Math.abs(x + 0.4 - p.doorX) < 1.2) continue;
      for (const [z0, face] of [[z, -1], [z + 0.95, 1]] as [number, number][]) {
        p.box(x, z0, x + 0.8, z0 + 0.9, 0, 1.75, '#2a2440');
        const fz = face > 0 ? z0 + 0.9 : z0;
        p.blink(x + 0.08, Math.min(fz, fz + face * 0.06), x + 0.72, Math.max(fz, fz + face * 0.06), 1.05, 1.55, 0);
        p.box(x + 0.05, z0 + 0.1, x + 0.75, z0 + 0.8, 1.75, 1.85, pickc(r, ['#ff4fd8', '#6af2ff', '#fff27a', '#7dff6a']), G);
        if (r() < 0.45) p.spot(x + 0.4, fz + face * 0.6, face > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
    }
  }
  // Rhythm drums on the east side, medal pusher at the back, prize counter on the west.
  p.box(w - 1.8, d - 6, w - 0.4, d - 4.6, 0, 1.0, '#c0392b');
  p.box(w - 1.6, d - 5.8, w - 0.6, d - 4.8, 1.0, 1.1, '#f2e0c0', 0);
  p.blink(w - 0.4, d - 6, w - 0.3, d - 4.6, 1.2, 2.2, 0);
  p.spot(w - 2.4, d - 5.3, 0);
  p.box(0, d - 6, 0.9, d - 3.8, 0, 1.05, '#3a2f66');
  p.box(0, d - 6, 0.9, d - 3.8, 1.05, 1.1, '#ff4fd8', G);
  p.person({ x: 1.4, z: d - 4.9, h: 0, role: ROLE.staff, tag: 'clerk', name: 'GAME CENTER STAFF', color: '#6af2ff', ...uni('#ff7a3c', '#1e1828'),
    lines: [`Welcome to ${p.name}! Need change? The machine's by the door.`, 'No hitting the cabinets, please!', 'Someone set a new high score on Steam Fighter II today!', 'The crane on the left is feeling generous.'] });
  p.crowd = 7 + Math.floor(r() * 4);
  p.view = 26;
}

function museum(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#d8d4cc', '#d2cec5', 0, '#f6f4ef', 3.6);
  // Paintings on the back and side walls.
  for (let x = 1.5; x + 1.8 < w - 1; x += 3) {
    p.box(x, 0, x + 1.8, 0.08, 1.0, 2.4, '#c9a45a', 0);
    p.box(x + 0.1, 0.08, x + 1.7, 0.1, 1.1, 2.3, pickc(r, ['#3a5a7a', '#8a3a2a', '#d8b060', '#2f5a3a', '#5a3a6a', '#e8d8b8']), 0);
    p.spot(x + 0.9, 1.4, -Math.PI / 2);
  }
  for (let z = 2; z + 1.6 < d - 3; z += 3.2) for (const x of [0, w - 0.08]) {
    p.box(x, z, x + 0.08, z + 1.6, 1.0, 2.2, '#c9a45a', 0);
  }
  // The centrepiece: a brass steam engine on a platform behind rope barriers.
  const cx = w / 2, cz = d * 0.42;
  p.box(cx - 3, cz - 1.5, cx + 3, cz + 1.5, 0, 0.3, '#5a5550');
  p.box(cx - 2.4, cz - 0.7, cx + 1.6, cz + 0.7, 0.3, 1.5, '#2a2a30', 0);
  p.box(cx - 2.2, cz - 0.6, cx + 1.4, cz + 0.6, 1.5, 1.6, '#c9a45a', 0);
  p.box(cx + 1.6, cz - 0.8, cx + 2.6, cz + 0.8, 0.3, 2.2, '#3a2a30', 0);
  p.box(cx - 2.0, cz - 0.2, cx - 1.6, cz + 0.2, 1.6, 2.4, '#e8b54a', 0);
  for (const wx of [-1.8, -0.6, 0.6, 1.8]) for (const s of [-1, 1]) p.box(cx + wx - 0.4, cz + s * 0.75 - 0.05, cx + wx + 0.4, cz + s * 0.75 + 0.05, 0.3, 1.1, '#8a1f2c', 0);
  p.steam.push(cx - 1.8, 2.6, cz);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    p.box(cx + Math.cos(a) * 3.8 - 0.06, cz + Math.sin(a) * 2.4 - 0.06, cx + Math.cos(a) * 3.8 + 0.06, cz + Math.sin(a) * 2.4 + 0.06, 0, 0.9, '#c9a45a', 0);
  }
  p.box(cx - 3.8, cz - 2.4, cx + 3.8, cz + 2.4, 0, 0.01, '#000000', T | S);
  p.spot(cx, cz + 3.0, -Math.PI / 2); p.spot(cx - 4.4, cz, 0); p.spot(cx + 4.4, cz, Math.PI);
  // Plinths with smaller exhibits.
  const exhibits = ['gear', 'vase', 'statue', 'case', 'rock'];
  for (let z = 2.5; z < d - 5; z += 4) {
    for (const x of [3, w - 3]) {
      if (Math.abs(z - cz) < 3 && Math.abs(x - cx) < 5) continue;
      p.box(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0, 1.0, '#ffffff');
      const e = exhibits[Math.floor(r() * exhibits.length)];
      if (e === 'gear') { p.box(x - 0.35, z - 0.08, x + 0.35, z + 0.08, 1.0, 1.7, '#c9a45a', 0); p.box(x - 0.15, z - 0.1, x + 0.15, z + 0.1, 1.2, 1.5, '#8a6a2e', 0); }
      else if (e === 'vase') { p.box(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 1.0, 1.5, '#2f5d8a', 0); p.box(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 1.5, 1.7, '#e8e4dc', 0); }
      else if (e === 'statue') { p.box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 1.0, 1.6, '#b8b2a8', 0); p.box(x - 0.1, z - 0.1, x + 0.1, z + 0.1, 1.6, 1.85, '#b8b2a8', 0); }
      else if (e === 'case') { p.box(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 1.0, 1.6, '#e8f6ff', G); p.box(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 1.0, 1.25, '#c9a45a', 0); }
      else p.box(x - 0.3, z - 0.25, x + 0.25, z + 0.3, 1.0, 1.4, '#5a5550', 0);
      p.spot(x + (x < cx ? 1.1 : -1.1), z, x < cx ? Math.PI : 0);
    }
  }
  // Ticket desk.
  p.box(1.5, d - 4.6, 5, d - 3.8, 0, 1.0, '#f4f0e8');
  p.box(1.5, d - 4.6, 5, d - 4.5, 1.0, 1.04, '#c9a45a', 0);
  p.person({ x: 3.2, z: d - 5.2, h: Math.PI / 2, role: ROLE.staff, tag: 'ticket', name: 'MUSEUM DESK', color: '#ffe08a', ...uni('#5a3a6a', '#2b2b33'),
    lines: [`Welcome to the ${p.name}.`, 'The steam engine was built in Shibuya in 1887.', 'Flash photography is not allowed.'] });
  p.person({ x: w - 2, z: cz + 2.8, h: Math.PI, role: ROLE.guard, tag: 'docent', name: 'MUSEUM GUARD', color: '#ff9a9a', ...uni('#2b2f3a', '#2b2f3a'), hp: 80,
    lines: ['Please don\'t touch the exhibits.', 'Stay behind the rope, please.', 'No running in the galleries.'] });
  p.crowd = 6 + Math.floor(r() * 3);
  p.view = 28;
}

/** A gun shop: dark wood, guns on a pegboard, a glass counter with the gunsmith behind it, a bouncer. */
function gunshop(p: Plan, r: R): void {
  const { w, d } = p;
  shell(p, '#3a2a22', '#46332a', 0.5, '#2b1f1c', 3, true);
  const GUNC = ['#38f0ff', '#7dff6a', '#ff4fd8', '#ffb38a', '#fff27a'];
  // Pegboard along the back wall, rows of guns on it.
  p.box(0, 0, w, 0.3, 0, 2.8, '#5a4030', 0);
  for (const y of [0.9, 1.35, 1.8, 2.25]) {
    for (let x = 0.5; x < w - 1.2;) {
      const len = 0.55 + r() * 0.6;
      p.box(x, 0.3, x + len, 0.38, y, y + 0.13, '#24232a', 0);
      p.box(x + len * 0.15, 0.3, x + len * 0.3, 0.38, y - 0.14, y, '#6b4a32', 0);
      p.box(x + len - 0.12, 0.3, x + len, 0.39, y + 0.02, y + 0.11, pickc(r, GUNC), G);
      x += len + 0.35 + r() * 0.3;
    }
  }
  // Neon sign over the counter.
  p.box(w / 2 - 2.5, 0.3, w / 2 + 2.5, 0.42, 2.45, 2.75, '#ff4f6a', G);
  p.box(w / 2 - 2.2, 0.42, w / 2 + 2.2, 0.44, 2.52, 2.68, '#fff27a', G);
  // Glass display counter, wall to wall: guns under the glass.
  const cz0 = 2.0, cz1 = 2.8;
  p.box(0, cz0, w, cz1, 0, 0.75, '#4a2f22');
  p.box(0.1, cz0 + 0.05, w - 0.1, cz1 - 0.05, 0.75, 1.0, '#bfe8ff', G);
  p.box(0, cz0, w, cz1, 1.0, 1.04, '#c9a45a', 0);
  for (let x = 0.4; x < w - 0.8; x += 0.7 + r() * 0.4) {
    p.box(x, cz0 + 0.25, x + 0.45, cz0 + 0.45, 0.8, 0.88, '#24232a', 0);
    p.box(x + 0.35, cz0 + 0.25, x + 0.45, cz0 + 0.45, 0.82, 0.9, pickc(r, GUNC), G);
  }
  // Register and a brass boiler (it's a steam shop after all) behind the counter.
  p.box(w / 2 + 1.2, cz0 + 0.1, w / 2 + 1.7, cz0 + 0.5, 1.04, 1.35, '#2a2a2a', 0);
  p.box(w / 2 + 1.25, cz0 + 0.45, w / 2 + 1.65, cz0 + 0.52, 1.2, 1.32, '#7dff6a', G);
  p.box(w - 1.6, 0.4, w - 0.4, 1.6, 0, 1.8, '#c9a45a');
  p.box(w - 1.2, 0.8, w - 0.8, 1.2, 1.8, 2.4, '#e8b54a', 0);
  p.steam.push(w - 1.0, 2.5, 1.0);
  // Long guns in racks on both side walls.
  for (const side of [0, 1]) {
    const x0 = side ? w - 0.6 : 0, x1 = side ? w : 0.6;
    p.box(x0, 3.6, x1, d - 3.4, 0, 0.3, '#5a4030');
    p.box(x0, 3.6, x1, d - 3.4, 1.9, 2.0, '#5a4030', 0);
    for (let z = 3.8; z < d - 3.6; z += 0.32) {
      p.box(x0 + 0.2, z, x1 - 0.2, z + 0.1, 0.3, 1.6 + r() * 0.2, r() < 0.5 ? '#6b4a32' : '#24232a', 0);
      if (r() < 0.4) p.box(x0 + 0.18, z, x1 - 0.18, z + 0.1, 1.2, 1.3, pickc(r, GUNC), G);
    }
    p.spot(side ? w - 1.3 : 1.3, (d + 3) / 2 + (r() - 0.5) * 2, side ? 0 : Math.PI);
  }
  // Ammo tables in the middle: stacked crates of shells.
  for (let x = 3.2; x < w - 3.5; x += 4.2) {
    const tz = 4.6 + r();
    if (tz + 1.2 > d - 3) break;
    p.box(x, tz, x + 2.2, tz + 1.1, 0, 0.8, '#5b3b28');
    goods(p, r, x + 0.1, x + 2.1, tz + 0.1, tz + 1.0, [0.8, 1.05], 0.22, ['#7a5a2a', '#8a1f2c', '#3e5a3a', '#c9a45a', '#2b2b2b'], 0.25, 0.45);
    p.spot(x + 1.1, tz + 1.7, -Math.PI / 2);
  }
  // Crates by the door, a brass-armoured mannequin.
  p.box(0.6, d - 2.4, 1.6, d - 1.4, 0, 0.8, '#7a5a2a');
  p.box(0.7, d - 2.3, 1.5, d - 1.5, 0.8, 1.4, '#8a6a3a');
  const mx = w - 2.2;
  p.box(mx - 0.3, d - 2.2, mx + 0.3, d - 1.6, 0, 0.1, '#24232a');
  p.box(mx - 0.06, d - 1.96, mx + 0.06, d - 1.84, 0.1, 0.9, '#24232a', 0);
  p.box(mx - 0.3, d - 2.1, mx + 0.3, d - 1.7, 0.9, 1.6, '#e8b54a', 0);
  p.box(mx - 0.14, d - 2.0, mx + 0.14, d - 1.8, 1.6, 1.85, '#c9a45a', 0);
  p.spot(w / 2, cz1 + 0.8, -Math.PI / 2);
  p.person({ x: w / 2, z: 1.3, h: Math.PI / 2, role: ROLE.staff, tag: 'clerk', name: 'GUNSMITH', color: '#ffb38a', ...uni('#5a3a26', '#2b2b2b', '#9a8f86'), hp: 120,
    lines: ['Cash only. No questions.', 'Each piece tuned by hand. Brass and steam.', 'The shotgun clears a room. The rifle clears a street.', 'Ammo\'s on the list too.'] });
  p.person({ x: p.doorX + 2.2, z: d - 2.2, h: Math.PI, role: ROLE.guard, tag: 'guard', name: 'BOUNCER', color: '#ff9a9a', ...uni('#1c1e24', '#1c1e24', '#17141a'), hp: 140, weapon: 5,
    lines: ['...', 'Don\'t try anything.', 'Keep your hands where I can see them.'] });
  p.crowd = 2 + Math.floor(r() * 2);
  p.view = 22;
}

const GEN: ((p: Plan, r: R) => void)[] = [];
GEN[ENTRY.konbini] = konbini;
GEN[ENTRY.shop] = shop;
GEN[ENTRY.department] = department;
GEN[ENTRY.cafe] = cafe;
GEN[ENTRY.restaurant] = restaurant;
GEN[ENTRY.library] = library;
GEN[ENTRY.station] = station;
GEN[ENTRY.hotel] = hotel;
GEN[ENTRY.office] = office;
GEN[ENTRY.shrine] = shrine;
GEN[ENTRY.karaoke] = karaoke;
GEN[ENTRY.arcade] = arcade;
GEN[ENTRY.museum] = museum;

/** Interior size range [min w, max w, min d, max d] per type, metres. */
const SIZE: [number, number, number, number][] = [
  [14, 18, 11, 13], [14, 24, 12, 18], [26, 40, 22, 34], [14, 20, 11, 16], [14, 22, 11, 15], [22, 36, 18, 30],
  [30, 40, 24, 36], [20, 30, 16, 24], [18, 28, 16, 24], [18, 30, 20, 30], [16, 24, 16, 26], [18, 32, 16, 28], [22, 36, 18, 30],
];

/** Builds the plan for an entry type; `fw`/`fd` are the building footprint's extent (metres). `gun`: a gun shop. */
export function makePlan(type: number, name: string, fw: number, fd: number, seed: number, gun = false): Plan {
  const t = GEN[type] ? type : 0;
  const [a, b, c, e] = SIZE[t];
  const s = Math.sqrt(Math.max(1, fw * fd));
  const w = Math.round(Math.min(b, Math.max(a, Math.max(fw, s) * 0.9)));
  const d = Math.round(Math.min(e, Math.max(c, Math.min(fd, s) * 0.8)));
  const p = new Plan(t, w, d, name);
  (gun ? gunshop : GEN[t])(p, rng(seed * 7919 + 17));
  return p;
}

export { G, S, T };

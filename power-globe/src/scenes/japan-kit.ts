import { ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry, type BufferAttribute } from 'three';

import { bands, box, curvedRoof, flagPole, headwear, person, robe, round, solid, type Fig } from './asia-kit';
import { brick, mesh, plastic, STUD } from './kit';

/**
 * Shared bricks for the Japan and samurai scenes (japan-scenes.ts,
 * samurai-scenes.ts): samurai in armour, courtiers, horses, nobori banners,
 * castle keeps, pines and cherry trees, torii, wooden ships, Mount Fuji.
 * Not a scene file itself.
 */

export const JP = {
  red: '#c8102e',
  vermilion: '#FF698F',
  white: '#FFFFFF',
  black: '#3a3530',
  tile: '#6C6E68',
  wood: '#5c3a21',
  plaster: '#F4F1EA',
  stone: '#A0A5A9',
  gold: '#F2CD37',
  navy: '#6074A1',
};

/** A kabuto helmet with neck guard and a gold crest (kuwagata), on a minifig's head. */
export function kabuto(f: Fig, color = JP.black, crest = JP.gold): void {
  const g = f.group;
  const m = plastic(color);
  g.add(mesh(new SphereGeometry(0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.45, 0));
  // The flared neck guard (shikoro), open at the face.
  const sh = mesh(new CylinderGeometry(0.2, 0.3, 0.16, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5), m, 0, 1.38, -0.01);
  sh.rotation.y = Math.PI;
  (sh.material as MeshStandardMaterial).side = DoubleSide;
  g.add(sh);
  // Two horns of the crest rising in a V.
  for (const s of [-1, 1]) {
    const h = box(0.04, 0.3, 0.03, crest, s * 0.08, 1.52, 0.15);
    h.rotation.z = -s * 0.45;
    g.add(h);
  }
}

/** Lamellar armour on a minifig: a laced cuirass, shoulder plates (sode) and a tassel skirt. */
export function armour(f: Fig, color: string, lace = JP.white): void {
  const g = f.group;
  const m = plastic(color);
  g.add(box(0.48, 0.34, 0.3, m, 0, 0.78, 0));
  for (let k = 0; k < 3; k++) g.add(box(0.49, 0.025, 0.31, lace, 0, 0.84 + k * 0.09, 0));
  // The skirt of plates (kusazuri) over the hips.
  g.add(box(0.5, 0.2, 0.32, m, 0, 0.5, 0));
  for (const s of [-1, 1]) {
    const so = box(0.08, 0.24, 0.26, m, 0, -0.22, 0);
    so.position.set(s * 0.05, -0.02, 0);
    so.rotation.z = s * 0.15;
    (s < 0 ? f.left : f.right).add(so);
  }
}

/** A sashimono: the little banner on a pole strapped to a samurai's back. */
export function sashimono(f: Fig, color: string, mark: string | null = null): Group {
  const flag = bands([color], 0.36, 0.6);
  if (mark) flag.add(round(0.09, 0.07, mark, 0.18, -0.3, 0.0, 12).rotateX(Math.PI / 2));
  const p = flagPole(flag, 1.1, JP.wood);
  p.position.set(0, 1.0, -0.16);
  p.rotation.y = Math.PI / 2;
  f.group.add(p);
  return p;
}

/** A samurai in armour, helmet and back banner. */
export function samurai(parent: Object3D, armourC: string, bannerC: string | null, x: number, y: number, z: number, ry = 0, mark: string | null = null): Fig {
  const f = person(parent, armourC, null, JP.black, x, y, z, ry);
  armour(f, armourC);
  kabuto(f);
  if (bannerC) sashimono(f, bannerC, mark);
  return f;
}

/** A katana (sheathed or drawn) in a minifig's hand, along its forearm. */
export function katana(f: Fig, side: 'left' | 'right' = 'right', drawn = false): Group {
  const k = new Group();
  k.add(box(0.035, 0.22, 0.035, JP.black, 0, -0.1, 0));
  k.add(round(0.06, 0.02, JP.gold, 0, 0.0, 0, 10));
  const blade = box(0.03, 0.9, 0.06, drawn ? '#e8eef2' : JP.black, 0, 0.02, 0);
  if (drawn) (blade.material as MeshStandardMaterial).metalness = 0.6;
  k.add(blade);
  k.position.set(side === 'right' ? 0.07 : -0.07, -0.4, 0.06);
  k.rotation.x = Math.PI / 2;
  f[side].add(k);
  return k;
}

/** A bow (yumi) held upright in the left hand: tall, gripped below the middle. */
export function yumi(f: Fig): Group {
  const b = new Group();
  const n = 9;
  for (let k = 0; k < n; k++) {
    const u = (k / (n - 1)) * 2 - 1;
    const seg = box(0.04, 0.26, 0.04, JP.black, 0, u * 1.0, -0.12 * (1 - u * u));
    seg.rotation.x = u * 0.25;
    b.add(seg);
  }
  b.add(box(0.008, 2.1, 0.008, '#FFFFFF', 0, 0, 0.0));
  b.position.set(-0.07, -0.4, 0.1);
  b.rotation.x = Math.PI / 2;
  b.children.forEach((c) => (c.position.y -= 0.3));
  f.left.add(b);
  return b;
}

/** A court noble: long robe, black lacquered eboshi cap. */
export function courtier(parent: Object3D, color: string, x: number, y: number, z: number, ry = 0, lady = false): Fig {
  const f = person(parent, color, null, color, x, y, z, ry);
  robe(f, color);
  if (lady) {
    // Long black hair down the back, and layered robes.
    headwear(f, 'hair', JP.black);
    f.group.add(box(0.3, 0.7, 0.06, JP.black, 0, 0.75, -0.15));
    f.group.add(mesh(new CylinderGeometry(0.28, 0.36, 0.2, 14), plastic(JP.vermilion), 0, 0.02 + 0.1, 0));
  } else {
    f.group.add(round(0.1, 0.32, JP.black, 0, 1.48, -0.02, 12));
  }
  return f;
}

/** A small brick horse facing +z, legs on pivots, a saddle cloth. */
export function horse(coat: string, cloth = JP.red) {
  const g = new Group();
  const c = plastic(coat);
  const dark = plastic(JP.black);
  g.add(box(0.52, 0.6, 1.5, c, 0, 0.85));
  g.add(box(0.56, 0.3, 0.7, cloth, 0, 1.25, -0.05), box(0.6, 0.06, 0.74, JP.gold, 0, 1.45, -0.05));
  const neck = box(0.36, 0.8, 0.4, c);
  neck.position.set(0, 1.62, 0.7);
  neck.rotation.x = 0.55;
  g.add(neck);
  const head = new Group();
  head.position.set(0, 1.95, 0.95);
  head.add(box(0.3, 0.32, 0.66, c, 0, -0.16, 0.22), box(0.31, 0.12, 0.12, dark, 0, -0.18, 0.5));
  head.add(box(0.06, 0.16, 0.08, c, -0.09, 0.14, -0.04), box(0.06, 0.16, 0.08, c, 0.09, 0.14, -0.04));
  g.add(head);
  g.add(box(0.1, 0.5, 0.5, dark, 0, 1.4, 0.68).rotateX(0.55));
  const tail = box(0.1, 0.6, 0.12, dark, 0, -0.55, 0);
  const tp = new Group();
  tp.position.set(0, 1.1, -0.75);
  tp.rotation.x = -0.4;
  tp.add(tail);
  g.add(tp);
  const legs: Group[] = [];
  for (const [x, z] of [[-0.15, 0.58], [0.15, 0.58], [-0.15, -0.58], [0.15, -0.58]]) {
    const p = new Group();
    p.position.set(x, 0.95, z);
    p.add(box(0.15, 0.8, 0.17, c, 0, -0.9, 0), box(0.17, 0.12, 0.19, dark, 0, -0.95, 0));
    g.add(p);
    legs.push(p);
  }
  solid(g, 'horse', -0.29, 0.29, -0.86, 1.5, 0, 2.2);
  return { group: g, legs, head, tail: tp, seat: 1.5 };
}

/** A gallop: front and back pairs swing in turn, keyed to distance; the body rocks. */
export function gallop(h: ReturnType<typeof horse>, dist: number, k = 0, amp = 0.7): void {
  const a = dist * 2.2 + k;
  h.legs[0].rotation.x = Math.sin(a) * amp;
  h.legs[1].rotation.x = Math.sin(a + 0.5) * amp;
  h.legs[2].rotation.x = -Math.sin(a + 0.2) * amp;
  h.legs[3].rotation.x = -Math.sin(a + 0.7) * amp;
  h.head.rotation.x = Math.sin(a * 1) * 0.08 * (amp / 0.7);
  h.tail.rotation.x = -0.6 - Math.sin(a) * 0.15;
}

/** Sit a minifig in a saddle: legs forward-splayed, hidden into the horse's flanks. */
export function mount(rider: Fig, h: ReturnType<typeof horse>): void {
  rider.group.position.set(0, h.seat - 0.55, -0.1);
  rider.group.rotation.y = 0;
  const legs = rider.group.children.slice(0, 2);
  legs.forEach((l, k) => {
    l.rotation.x = -1.3;
    l.position.set(k ? 0.2 : -0.2, 0.5, 0.2);
  });
  h.group.add(rider.group);
}

/** A nobori: a tall narrow banner hanging from an L-shaped pole, its foot at the origin. */
export function nobori(color: string, mark: string | null = null, h = 3.2): Group {
  const g = new Group();
  g.add(round(0.05, h, JP.wood, 0, 0, 0, 8));
  g.add(box(0.7, 0.05, 0.05, JP.wood, 0.35, h - 0.05, 0));
  const cloth = box(0.66, h * 0.62, 0.04, color, 0.36, h - 0.1 - h * 0.62, 0);
  g.add(cloth);
  if (mark) g.add(round(0.17, 0.05, mark, 0.36, h * 0.72, 0.03, 14).rotateX(Math.PI / 2));
  return g;
}

/** A gnarled brick pine: a leaning trunk and flat tiers of dark green plates. */
export function pine(height = 3, seed = 0): Group {
  const g = new Group();
  const lean = 0.25 * Math.sin(seed * 2.3);
  const n = Math.round(height / 0.5);
  for (let k = 0; k < n; k++) g.add(round(0.16, 0.5, '#6b4a2b', lean * k * 0.35, k * 0.5, 0, 8));
  const greens = ['#3e6e3a', '#4b7a3c', '#3a5f34'];
  for (let k = 0; k < 4; k++) {
    const w = 5 - k;
    const p = brick(w + (k % 2), w, 2, greens[k % 3]);
    const ang = seed * 1.7 + k * 1.9;
    p.position.set(lean * n * 0.35 + Math.cos(ang) * 0.4, height * 0.55 + k * 0.45, Math.sin(ang) * 0.4);
    g.add(p);
  }
  return solid(g, 'pine', -1.1, 1.1, -1.1, 1.1, 0, height + 2);
}

/** A cherry tree in blossom: a dark trunk and clouds of pink round bricks. */
export function sakura(height = 2.6, seed = 0): Group {
  const g = new Group();
  g.add(round(0.17, height, '#5a3a2a', 0, 0, 0, 8));
  for (const s of [-1, 1]) {
    const b = round(0.08, 1.0, '#5a3a2a', s * 0.3, height - 0.4, 0, 6);
    b.rotation.z = -s * 0.7;
    g.add(b);
  }
  const pinks = ['#E4ADC8', '#FFFFFF', '#E4ADC8', '#FF9EC0'];
  for (let k = 0; k < 9; k++) {
    const a = seed + k * 2.39;
    const r = 0.5 + 0.5 * ((k * 7) % 5) / 5;
    g.add(mesh(new SphereGeometry(0.55 + 0.15 * (k % 3), 12, 8), plastic(pinks[k % 4]), Math.cos(a) * r, height + 0.2 + 0.5 * Math.sin(k * 1.3), Math.sin(a) * r));
  }
  return solid(g, 'sakura', -1.2, 1.2, -1.2, 1.2, 0, height + 1.5);
}

/** A vermilion torii gate, posts `w` apart, its feet at the origin. */
export function torii(w = 4, h = 4.2, color = JP.vermilion): Group {
  const g = new Group();
  for (const s of [-1, 1]) g.add(round(0.2, h, color, (s * w) / 2, 0, 0, 14), round(0.26, 0.3, JP.black, (s * w) / 2, 0, 0, 14));
  g.add(box(w + 0.6, 0.26, 0.36, color, 0, h - 0.9, 0));
  const kasagi = box(w + 1.8, 0.3, 0.5, JP.black, 0, h, 0);
  g.add(kasagi, box(w + 1.5, 0.28, 0.46, color, 0, h - 0.28, 0));
  g.add(box(0.3, 0.6, 0.2, color, 0, h - 0.64, 0));
  return solid(g, 'torii', -w / 2 - 0.4, w / 2 + 0.4, -0.4, 0.4, 0, h + 0.4);
}

/** A battered stone base: courses that step in as they rise, like a castle's ishigaki. */
export function stoneBase(w: number, d: number, h: number, inset = 0.8, color = JP.stone): Group {
  const g = new Group();
  const n = Math.max(2, Math.round(h / 0.48));
  for (let k = 0; k < n; k++) {
    const u = k / n;
    const s = inset * u * u;
    g.add(box(w - 2 * s, h / n + 0.01, d - 2 * s, k % 2 ? color : '#8f9499', 0, (k * h) / n, 0));
  }
  return g;
}

/**
 * A castle keep (tenshu): a stone base, then tiers of white plaster under dark
 * curved roofs, each smaller than the one below, with gold shachihoko on the ridge.
 * Its base at the origin; returns the group and its height.
 */
export function tenshu(w = 8, tiers = 5, wall = JP.plaster, roof = JP.tile): { group: Group; height: number } {
  const g = new Group();
  const baseH = 3;
  g.add(stoneBase(w + 2, w * 0.8 + 2, baseH, 0.9));
  let y = baseH;
  let tw = w;
  let td = w * 0.8;
  for (let k = 0; k < tiers; k++) {
    const h = k === 0 ? 2.4 : 1.7;
    g.add(box(tw, h, td, wall, 0, y, 0));
    // A dark band of windows round each tier.
    g.add(box(tw + 0.02, 0.35, td + 0.02, JP.black, 0, y + h * 0.5, 0));
    for (let j = 0; j < Math.max(2, Math.round(tw / 1.4)); j++) g.add(box(0.5, 0.4, 0.06, '#d9d4c7', -tw / 2 + 0.7 + j * 1.4, y + h * 0.48, td / 2 + 0.03));
    y += h;
    const last = k === tiers - 1;
    g.add(curvedRoof(tw + 1.6, td + 1.6, last ? 1.6 : 0.9, roof, 0, y, 0));
    // A gable (chidori-hafu) on the front of the lower tiers.
    if (!last && k % 2 === 0) {
      const gab = mesh(new ConeGeometry(tw * 0.25, 0.9, 4), plastic(roof), 0, y + 0.6, td / 2 + 0.3);
      gab.rotation.y = Math.PI / 4;
      gab.scale.set(1, 1, 0.35);
      g.add(gab);
    }
    y += last ? 1.6 : 0.7;
    tw *= 0.78;
    td *= 0.78;
  }
  for (const s of [-1, 1]) g.add(box(0.2, 0.5, 0.2, JP.gold, s * tw * 0.55, y - 0.05, 0));
  return { group: solid(g, 'keep', -w / 2 - 1, w / 2 + 1, -w * 0.4 - 1, w * 0.4 + 1, 0, y + 0.5), height: y };
}

/** A wooden Japanese house or hall: posts, plaster walls, a tiled hip roof. Base at the origin. */
export function hall(w: number, d: number, h: number, roof = JP.tile, wall = JP.plaster, post = JP.wood): Group {
  const g = new Group();
  g.add(box(w + 0.4, 0.4, d + 0.4, JP.stone, 0, 0, 0));
  g.add(box(w, h, d, wall, 0, 0.4, 0));
  const n = Math.max(2, Math.round(w / 1.6));
  for (let k = 0; k <= n; k++) for (const z of [-1, 1]) g.add(box(0.18, h, 0.18, post, -w / 2 + (k * w) / n, 0.4, (z * d) / 2));
  g.add(box(w + 0.1, 0.18, d + 0.1, post, 0, h + 0.3, 0));
  g.add(curvedRoof(w + 1.6, d + 1.6, Math.max(0.8, d * 0.28), roof, 0, h + 0.45, 0));
  return solid(g, 'hall', -w / 2 - 0.8, w / 2 + 0.8, -d / 2 - 0.8, d / 2 + 0.8, 0, h + 2);
}

/** Mount Fuji: a broad snow-capped cone of stepped round bricks, far away. */
export function fuji(r = 40, h = 26): Group {
  const g = new Group();
  const n = 14;
  for (let k = 0; k < n; k++) {
    const u = k / n;
    const rr = r * (1 - u) * (1 - 0.25 * u) + 2.5;
    const snow = u > 0.62;
    const m = new MeshStandardMaterial({ color: snow ? '#FFFFFF' : u > 0.5 ? '#c9d3e6' : '#7b8fb8', roughness: 0.7, fog: true });
    g.add(mesh(new CylinderGeometry(rr * 0.97, rr, h / n + 0.02, 40), m, 0, (u * h) + h / n / 2, 0));
  }
  // The crater's rim.
  g.add(mesh(new CylinderGeometry(2.4, 2.6, 0.4, 24), plastic('#E4E4E4'), 0, h + 0.2, 0));
  g.traverse((o) => ((o as Mesh).castShadow = false));
  return g;
}

/** A wooden sea-going ship (Japanese or a Mongol-Korean transport): planked hull, a square mat sail. Bow toward +x. */
export function woodShip(len = 8, sailC = '#E4CD9E', hullC = '#8a5a32') {
  const g = new Group();
  const slices = Math.max(4, Math.round(len / 0.8));
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 0.8;
    const u = k / (slices - 1);
    const beam = Math.max(2, Math.round(((len * 0.36) * (1 - 0.6 * Math.pow(Math.abs(u - 0.45) / 0.55, 2))) / STUD));
    const lift = u > 0.8 ? (u - 0.8) * 3 : u < 0.12 ? (0.12 - u) * 4 : 0;
    for (let layer = 0; layer < 2; layer++) {
      const b = brick(2, Math.max(2, beam - (1 - layer) * 2), 3, hullC, false);
      b.position.set(x, layer * 0.48, 0);
      g.add(b);
    }
    const deck = brick(2, beam, 1, '#E4CD9E');
    deck.position.set(x, 0.96 + lift, 0);
    g.add(deck);
    if (lift > 0.05) g.add(box(0.8, lift, beam * STUD * 0.9, hullC, x, 0.96, 0));
  }
  const deckY = 1.12;
  g.add(round(0.1, len * 0.75, JP.wood, 0, deckY, 0, 8));
  const sail = new Group();
  const sw = len * 0.5;
  const sh = len * 0.5;
  const cloth = new PlaneGeometry(sw, sh, 6, 4);
  const p = cloth.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (sw / 2);
    p.setZ(i, 0.35 * (1 - u * u));
  }
  cloth.computeVertexNormals();
  const s = mesh(cloth, new MeshStandardMaterial({ color: sailC, roughness: 0.8, side: DoubleSide }), 0, 0, 0);
  s.rotation.y = Math.PI / 2;
  sail.add(s);
  for (let b = 0; b <= 4; b++) sail.add(box(0.06, 0.05, sw, JP.wood, 0.02, -sh / 2 + (b / 4) * sh, 0));
  sail.position.set(0.15, deckY + len * 0.4, 0);
  g.add(sail);
  solid(g, 'ship', -len / 2, len / 2, -len * 0.2, len * 0.2, 0, len);
  return { group: g, sail, deckY };
}

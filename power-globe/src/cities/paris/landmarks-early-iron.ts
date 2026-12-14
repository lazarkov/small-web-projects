import { Color, Mesh, MeshStandardMaterial, type BufferGeometry, type Group, type Points, type PointsMaterial } from 'three';

import { Kit, lerpTable, lights, type V } from '../../city/layers/modern-kit';
import { INF, type ModelDef } from '../../city/layers/modern-sites';
import type { CityContext } from '../../city/types';

/**
 * The Eiffel Tower (1887-1889), with the landmark framework: four lattice
 * legs on their masonry piers curving in to one shaft, the great arches
 * under the first floor, the floors at 57.6 m, 115.7 m and 276 m, the
 * campanile and its lamp at 300 m, then the antennas (1957, 2000, 2022:
 * 330 m). It rises through its construction as Eiffel built it - the first
 * floor in April 1888, the second in August, the top in March 1889 - is
 * repainted through its colours (Venetian red, ochre, yellow-brown, today's
 * "Eiffel Tower brown"), and lights up by era (see eiffelLights).
 */

export const EIFFEL = { lon: 2.29448, lat: 48.85826, heading: 44 };

const HW: [number, number][] = [[0, 62.5], [20, 52.5], [40, 43.6], [57.6, 36.6], [85, 27.5], [115.7, 20.4], [150, 14.2], [180, 10.6], [230, 7.2], [276, 4.9], [300, 2.6]];
const LW: [number, number][] = [[0, 25], [57.6, 16.5], [115.7, 12], [180, 10.6]];
const hw = (y: number) => lerpTable(HW, y);
const lw = (y: number) => lerpTable(LW, y);

/** Built height in metres through 1887-1889 (null: not begun), Infinity once finished. */
function built(year: number): number | null {
  if (year < 1887.08) return null;
  if (year >= 1888.98) return INF;
  return lerpTable([[1887.08, 0.5], [1887.6, 6], [1888.27, 57.6], [1888.55, 115.7], [1888.8, 230], [1888.98, 312]], year);
}

export function eiffelTower(lite: boolean): ModelDef {
  const k = new Kit();
  const shade = (y: number) => {
    const v = 0.8 + 0.2 * Math.min(1, y / 300);
    return new Color(v, v, v);
  };
  const S = (a: V, b: V, w: number) => {
    k.use('paint', shade((a[1] + b[1]) / 2));
    k.strut(a, b, w);
  };
  const legLv: number[] = [];
  for (let y = 0; y < 180; y += lite ? 15 : 8.5) legLv.push(y);
  legLv.push(57.6, 115.7, 180);
  const lv = [...new Set(legLv.map((y) => Math.round(y * 10) / 10))].sort((a, b) => a - b);
  // The four legs: each a lattice column of four chords, braced on its four faces.
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as [number, number][]) {
    const C = (y: number, i: number): V => {
      const h = hw(y), w = lw(y);
      const ox = i === 1 || i === 2 ? h - w : h, oz = i >= 2 ? h - w : h;
      return [sx * ox, y, sz * oz];
    };
    for (let l = 0; l < lv.length - 1; l++) {
      const y0 = lv[l], y1 = lv[l + 1];
      const wd = 0.6 + (1 - y0 / 180) * 1.1;
      for (let i = 0; i < 4; i++) S(C(y0, i), C(y1, i), wd);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        S(C(y0, i), C(y1, j), 0.32);
        if (!lite) S(C(y0, j), C(y1, i), 0.32);
        S(C(y1, i), C(y1, j), 0.28);
      }
    }
    // the masonry pier under each leg
    k.use('stone', 0xb9ad98);
    const h0 = hw(0), w0 = lw(0);
    k.box(sx * (h0 - w0 / 2), -1, sz * (h0 - w0 / 2), w0 + 3, 2.2, w0 + 3);
  }
  // The shaft above the legs' meeting: four chords, X-braced.
  const up: number[] = [];
  for (let y = 180; y < 276; y += lite ? 16 : 9.6) up.push(y);
  up.push(276);
  const Q = (y: number, i: number): V => {
    const h = hw(y);
    return [i === 1 || i === 2 ? h : -h, y, i >= 2 ? h : -h];
  };
  for (let l = 0; l < up.length - 1; l++) {
    const y0 = up[l], y1 = up[l + 1];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      S(Q(y0, i), Q(y1, i), 0.9);
      S(Q(y0, i), Q(y1, j), 0.3);
      if (!lite) S(Q(y0, j), Q(y1, i), 0.3);
      S(Q(y1, i), Q(y1, j), 0.3);
    }
  }
  // The great arches on the four faces, under the first floor.
  const n = lite ? 8 : 16;
  for (let f = 0; f < 4; f++) {
    const rot = (p: V): V => {
      const [x, y, z] = p;
      return f === 0 ? [x, y, z] : f === 1 ? [z, y, -x] : f === 2 ? [-x, y, -z] : [-z, y, x];
    };
    let po: V | null = null, pi: V | null = null;
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const y = 39 - 29 * u * u;
      const face = hw(y) * 0.985;
      const half = hw(y) - lw(y) * 0.6;
      const o: V = rot([u * half, y, face]);
      const inn: V = rot([u * (half - 2), Math.min(51, y + 3.5), hw(Math.min(51, y + 3.5)) * 0.985]);
      if (po && pi) {
        S(po, o, 1.0);
        S(pi, inn, 0.6);
        S(po, inn, 0.3);
      }
      po = o;
      pi = inn;
    }
  }
  // The floors: decks, the friezes round them, the first floor's restaurants (1889) and the glazed top.
  const deck = (y: number, outer: number, inner: number, band: number) => {
    k.use('paint', shade(y));
    const t = (outer - inner) / 2;
    for (const s of [-1, 1]) {
      k.box(0, y - 1.2, (s * (outer - t)) / 2, outer, 1.2, t);
      k.box((s * (outer - t)) / 2, y - 1.2, 0, t, 1.2, inner);
    }
    // the frieze: a band of panels below the deck's edge
    for (const s of [-1, 1]) {
      k.box(0, y - 1.2 - band, (s * outer) / 2, outer, band, 0.8);
      k.box((s * outer) / 2, y - 1.2 - band, 0, 0.8, band, outer);
    }
    // railings
    for (const s of [-1, 1]) {
      k.box(0, y, (s * outer) / 2, outer, 1.2, 0.15);
      k.box((s * outer) / 2, y, 0, 0.15, 1.2, outer);
    }
  };
  deck(57.6, 2 * hw(57.6) + 3, 2 * (hw(57.6) - lw(57.6)), 5.5);
  deck(115.7, 2 * hw(115.7) + 3, 2 * (hw(115.7) - lw(115.7)) * 0.7, 3.5);
  k.use('glass', 0xcfc8b8);
  for (const [x, z, w, d] of [[0, 30, 46, 7], [0, -30, 46, 7], [30, 0, 7, 46], [-30, 0, 7, 46]]) k.box(x, 57.6, z, w, 5.5, d);
  k.use('paint', shade(64));
  for (const [x, z, w, d] of [[0, 30, 47, 8], [0, -30, 47, 8], [30, 0, 8, 47], [-30, 0, 8, 47]]) k.box(x, 63.1, z, w, 0.6, d);
  // the top: the glazed floor at 276 m, the campanile, the lamp
  k.use('glass', 0xd8d2c4);
  k.box(0, 276, 0, 16.5, 4.5, 16.5);
  k.use('paint', shade(285));
  k.box(0, 280.5, 0, 18, 1, 18);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.strut([x * 7, 281.5, z * 7], [x * 3.2, 296, z * 3.2], 0.7);
  k.box(0, 289, 0, 9, 0.8, 9);
  k.lathe([[3.4, 296], [3.4, 297.5], [2.2, 300], [0.4, 302]], 12);
  k.use('lamp', 0xffe2a8);
  k.box(0, 296.2, 0, 3.6, 1.2, 3.6);

  // the antennas: 1957 (320.75 m), 2000 (324 m), 2022 (330 m)
  const ant = (top: number) => {
    const a = new Kit();
    a.use('paint', 0xd9d5cc);
    a.lathe([[0.7, 300], [0.7, top - 8], [0.35, top - 8], [0.25, top]], 8);
    a.box(0, top - 12, 0, 2.2, 1.2, 2.2);
    return a;
  };
  return {
    id: 'eiffel',
    site: { lon: EIFFEL.lon, lat: EIFFEL.lat, heading: EIFFEL.heading },
    parts: [
      { kit: k, y0: 0, y1: 312, curve: built, tag: 'tower', opts: {} },
      { kit: ant(320.75), y0: 300, y1: 320.75, life: [[1957, 1957.3, 2000, 2000.01]], tag: 'antenna', beacons: [[0, 320.75, 0]] },
      { kit: ant(324), y0: 300, y1: 324, life: [[2000, 2000.2, 2022.2, 2022.21]], tag: 'antenna', beacons: [[0, 324, 0]] },
      { kit: ant(330), y0: 300, y1: 330, life: [[2022.2, 2022.3, INF, INF]], tag: 'antenna', beacons: [[0, 330, 0]] },
    ],
  };
}

// ---------------------------------------------------------------- paint and light by era

/** The tower's paint through the years (Venetian red in 1889, "Eiffel Tower brown" since 1968). */
const PAINT: [number, number][] = [
  [1887, 0x8a3e2a],
  [1892, 0x8d5a38],
  [1899, 0xa47d45],
  [1907, 0x8f7048],
  [1954, 0x80604a],
  [1968, 0x705c48],
];

export interface EiffelLights {
  setYear(y: number): void;
  update(t: number, night: number, shows: Record<string, number>): void;
  dispose(): void;
}

/** Points along the floors' edges (lamps) and up the legs' outer edges (the 1900 bulbs). */
function edgePoints(step: number): { floors: V[]; edges: V[]; top: V[] } {
  const floors: V[] = [];
  for (const y of [57.6, 115.7]) {
    const h = hw(y) + 1.5;
    for (let u = -h; u <= h; u += step) floors.push([u, y + 1.4, h], [u, y + 1.4, -h], [h, y + 1.4, u], [-h, y + 1.4, u]);
  }
  const edges: V[] = [];
  for (let y = 2; y < 276; y += step * 0.9)
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) edges.push([sx * hw(y), y, sz * hw(y)]);
  for (let i = 0; i <= 24; i++) {
    const u = (i / 24) * 2 - 1;
    const y = 39 - 29 * u * u;
    for (let f = 0; f < 4; f++) {
      const x = u * (hw(y) - lw(y) * 0.6), z = hw(y) * 0.99;
      edges.push(f === 0 ? [x, y, z] : f === 1 ? [z, y, -x] : f === 2 ? [-x, y, -z] : [-z, y, x]);
    }
  }
  return { floors, edges, top: [[0, 297, 0]] };
}

export function eiffelLights(c: CityContext): EiffelLights | null {
  let group: Group | null = null;
  c.root.traverse((o) => {
    if (o.name === 'eiffel' && !group) group = o as Group;
  });
  if (!group) return null;
  const g = group as Group;
  const paint: MeshStandardMaterial[] = [];
  g.traverse((o) => {
    if (o instanceof Mesh && (o.name === 'paint') && o.material instanceof MeshStandardMaterial && !paint.includes(o.material)) paint.push(o.material);
  });
  const e = edgePoints(c.lite ? 9 : 5);
  const mk = (pts: V[], col: number, size: number) => {
    const p = lights(pts, col, size * (c.lite ? 0.8 : 1), false, []);
    p.visible = false;
    g.add(p);
    return p;
  };
  const gas = mk(e.floors, 0xffb45c, 2.2);
  const bulbs = mk([...e.edges, ...e.floors], 0xffe0a8, 2.0);
  const beacon = mk(e.top, 0xfff2d0, 9);
  const tri = [mk(e.top, 0x3050ff, 12), mk(e.top, 0xffffff, 12), mk(e.top, 0xff3030, 12)];
  // the sparkle: twenty thousand bulbs, here a few hundred points over the lattice, twinkling
  const sp: V[][] = [[], [], []];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const N = c.lite ? 240 : 900;
  for (let i = 0; i < N; i++) {
    const y = Math.pow(rnd(), 0.8) * 300;
    const h = hw(y);
    const side = Math.floor(rnd() * 4), u = (rnd() * 2 - 1) * h;
    const pt: V = side === 0 ? [u, y, h] : side === 1 ? [h, y, u] : side === 2 ? [u, y, -h] : [-h, y, u];
    if (y < 115 && Math.abs(u) < h - lw(y) && rnd() < 0.85) continue;
    sp[i % 3].push(pt);
  }
  const sparkle = sp.map((pts) => mk(pts, 0xf4f8ff, 2.6));
  let year = 2025;
  const gold = new Color(0xffa040);
  const flood = new Color(0xffc890);
  return {
    setYear(y: number) {
      year = y;
      let col = PAINT[0][1];
      for (const [from, c2] of PAINT) if (y >= from) col = c2;
      for (const m of paint) m.color.setHex(col);
    },
    update(t: number, n: number, shows: Record<string, number>) {
      const up = year >= 1888.98;
      const expo = shows['expo-1889'] !== undefined && t - shows['expo-1889'] < 40 && Math.abs(year - 1889.4) < 1;
      const games = shows['olympics-2024'] !== undefined && t - shows['olympics-2024'] < 45 && Math.abs(year - 2024.6) < 1;
      const dark = n < 0.25;
      gas.visible = up && !dark && year < 1900;
      gas.material.opacity = Math.min(1, n * (expo ? 1.6 : 1));
      bulbs.visible = up && !dark && year >= 1900 && year < 1937;
      bulbs.material.opacity = n * 0.9;
      beacon.visible = up && !dark && !expo;
      beacon.material.opacity = n * (0.6 + 0.4 * Math.sin(t * 1.3) ** 2);
      for (let i = 0; i < 3; i++) {
        tri[i].visible = up && expo && n > 0.2 && Math.floor(t * 1.5) % 3 === i;
        tri[i].material.opacity = n;
      }
      // floodlit from 1937, golden from 1985 (and blazing for the 2024 Games)
      let k = 0;
      let col = flood;
      if (year >= 1985) {
        k = games ? 1.7 : 0.85;
        col = gold;
      } else if (year >= 1937) k = 0.3;
      for (const m of paint) m.emissive.copy(col).multiplyScalar(k * n);
      // the sparkle: on the hour for five minutes - here ten seconds in every forty, or all through the Games
      const on = up && !dark && year >= 2000 && (games || t % 40 < 10);
      for (const s of sparkle) {
        s.visible = on && Math.random() < 0.45;
        s.material.opacity = n;
      }
    },
    dispose() {
      for (const p of [gas, bulbs, beacon, ...tri, ...sparkle] as Points<BufferGeometry, PointsMaterial>[]) {
        p.geometry.dispose();
        p.material.dispose();
        p.removeFromParent();
      }
    },
  };
}

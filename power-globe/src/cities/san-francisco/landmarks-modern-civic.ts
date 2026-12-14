import { Kit, type V } from '../../city/layers/modern-kit';
import type { ModelDef, PartDef } from '../../city/layers/modern-sites';
import { arcBlock, barrel, colonnade, cyl, frustum, goneAt, pediment, pyramid, standing } from './landmarks-modern-kit';
import { SITES } from './landmarks-modern-sites';

/**
 * The rebuilt city's civic and grand buildings: City Hall (1915, its dome
 * 94 m), the Fairmont on Nob Hill (finished in 1906, opened 1907), the new
 * Palace Hotel (1909), Grace Cathedral (1928-64), the federal prison's
 * cellhouse and lighthouse on Alcatraz (1909-12; the water tower 1941), and
 * the Panama-Pacific International Exposition of 1915: the Palace of Fine
 * Arts (kept, and rebuilt in concrete 1964-67), the Tower of Jewels and the
 * exhibit palaces (taken down in 1916).
 */

const GRANITE = 0xd8d4c8;

// --------------------------------------------------------------------- City Hall

export function cityHall(lite: boolean): ModelDef {
  const k = new Kit();
  // Local x east (Civic Center Plaza at +x), z south; 90 m by 124 m.
  const HX = 45, HZ = 62, H = 24;
  k.use('glass', GRANITE);
  // The perimeter wings round two light courts, and the cross wing under the rotunda.
  k.block(-HX, 0, -HZ, HX, H, -HZ + 16);
  k.block(-HX, 0, HZ - 16, HX, H, HZ);
  k.block(-HX, 0, -HZ, -HX + 16, H, HZ);
  k.block(HX - 16, 0, -HZ, HX, H, HZ);
  k.block(-HX, 0, -15, HX, H, 15);
  k.use('roof', 0x8a8a84);
  k.block(-HX + 16, 9, -HZ + 16, HX - 16, 9.5, -15);
  k.block(-HX + 16, 9, 15, HX - 16, 9.5, HZ - 16);
  // The attic storey and cornice.
  k.use('stone', GRANITE);
  for (const [x0, x1, z0, z1] of [[-HX, HX, -HZ, -HZ + 16], [-HX, HX, HZ - 16, HZ], [-HX, -HX + 16, -HZ, HZ], [HX - 16, HX, -HZ, HZ]] as [number, number, number, number][]) {
    k.block(x0 - 0.8, H - 1.5, z0 - 0.8, x1 + 0.8, H, z1 + 0.8);
    k.block(x0, H, z0, x1, H + 3.5, z1);
  }
  k.use('roof', 0x6d706e);
  k.block(-HX + 0.5, H + 3.5, -HZ + 0.5, HX - 0.5, H + 3.8, -HZ + 15.5);
  k.block(-HX + 0.5, H + 3.5, HZ - 15.5, HX - 0.5, H + 3.8, HZ - 0.5);
  k.block(-HX + 0.5, H + 3.5, -HZ + 0.5, -HX + 15.5, H + 3.8, HZ - 0.5);
  k.block(HX - 15.5, H + 3.5, -HZ + 0.5, HX - 0.5, H + 3.8, HZ - 0.5);
  // The east and west fronts: a rusticated base, a Doric colonnade, a pediment over the centre.
  k.use('stone', GRANITE);
  for (const sx of [-1, 1]) {
    const x = sx * HX;
    k.block(x - (sx > 0 ? 0 : 4), 0, -22, x + (sx > 0 ? 4 : 0), 7, 22);
    const cols = lite ? 6 : 12;
    for (let i = 0; i < cols; i++) cyl(k, x + sx * 3, -20 + (40 * i) / (cols - 1), 7, 21, 1.1, 1, lite ? 6 : 10);
    k.block(x - (sx > 0 ? 0 : 4.5), 21, -22.5, x + (sx > 0 ? 4.5 : 0), 24.5, 22.5);
    pediment(k, sx > 0 ? x : x - 4.5, 24.5, 0, 44, 7, 4.5);
    // Corner pavilions.
    for (const z of [-HZ + 6, HZ - 6]) k.block(x - (sx > 0 ? 1.2 : 0), 0, z - 7, x + (sx > 0 ? 0 : 1.2), H + 5, z + 7);
  }
  for (const sz of [-1, 1]) for (let i = 0; i < (lite ? 4 : 8); i++) cyl(k, -18 + (36 * i) / (lite ? 3 : 7), sz * (HZ + 2), 7, 21, 0.9, 0.8, 6);
  // The dome: a square base, the colonnaded drum, the attic, the dome and the lantern.
  k.use('glass', GRANITE);
  k.block(-19, H, -19, 19, H + 10, 19);
  k.use('stone', GRANITE);
  cyl(k, 0, 0, H + 10, H + 32, 15.2, 15.2, lite ? 16 : 32);
  colonnade(k, 0, 0, 17.4, lite ? 16 : 32, H + 11, H + 29, 0.85, 0, Math.PI * 2, lite ? 5 : 8);
  cyl(k, 0, 0, H + 29, H + 32.5, 18.5, 18.5, lite ? 16 : 32);
  cyl(k, 0, 0, H + 32.5, H + 38, 16.5, 16, lite ? 16 : 32);
  const DOME = 0x5f6b6b, GOLD = 0xc9a24a;
  k.use('roof', DOME);
  const prof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    prof.push([16 * Math.cos(a) + 0.01, H + 38 + 19 * Math.sin(a)]);
  }
  k.lathe(prof, lite ? 16 : 32);
  // Gilded ribs and the lantern.
  k.use('metal', GOLD);
  if (!lite)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (let j = 0; j < 9; j++) {
        const a0 = (j / 10) * (Math.PI / 2), a1 = ((j + 1) / 10) * (Math.PI / 2);
        const p = (t: number): V => [Math.cos(a) * (16.25 * Math.cos(t)), H + 38 + 19.25 * Math.sin(t), Math.sin(a) * (16.25 * Math.cos(t))];
        k.strut(p(a0), p(a1), 0.55, 0.3);
      }
    }
  k.use('stone', GRANITE);
  cyl(k, 0, 0, H + 56, H + 64, 4.2, 4.2, 12);
  k.use('metal', GOLD);
  colonnade(k, 0, 0, 4.6, 8, H + 56, H + 63, 0.3, 0, Math.PI * 2, 4);
  cyl(k, 0, 0, H + 64, H + 66.5, 4.6, 1.2, 12);
  cyl(k, 0, 0, H + 66.5, H + 69.7, 0.5, 0.05, 6);
  return {
    id: 'city-hall',
    site: SITES.cityHall,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 4.4, floor: 5.4, mx: 0.3, my: 0.36, glass: 0x2a3036, glassK: 0.85, lit: 0.45 }, flood: 0xfff0d6, floodK: 0.32, glow: 0xffd88a, glowK: 0.25 },
        y0: 0,
        y1: H + 70,
        // The shell and the dome were up for the Exposition's opening (February 1915); dedicated that December.
        life: standing(1913.3, 1914.95),
        cranes: [{ x: 0, z: 0, ry: 0.7, ride: false }, { x: -30, z: 40, ry: 2.4, ride: false }],
      },
    ],
  };
}

// ---------------------------------------------- Palace of Fine Arts and the Exposition

export function fineArts(lite: boolean): ModelDef {
  // Local x east, z south. The rotunda at the origin, on the lagoon's west shore; the colonnades curve round the
  // lagoon; the exhibition hall arcs behind (west).
  const OCHRE = 0xc99a6a, CREAM = 0xd9c6a4;
  const seg = lite ? 12 : 24;
  const rot = new Kit();
  rot.use('stone', CREAM);
  cyl(rot, 0, 0, 0, 2.5, 22, 22, 8);
  // Eight piers of paired Corinthian columns and their arches carrying the drum.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    for (const d of [-0.07, 0.07]) cyl(rot, Math.cos(a + d) * 17, Math.sin(a + d) * 17, 2.5, 22, 1.05, 0.9, 8);
    rot.box(Math.cos(a) * 17, 22, Math.sin(a) * 17, 5, 3, 3, -a);
  }
  cyl(rot, 0, 0, 25, 31, 17.8, 17.8, 8);
  rot.use('stone', CREAM);
  cyl(rot, 0, 0, 31, 32.5, 18.6, 18.6, 8);
  rot.use('roof', OCHRE);
  const prof: [number, number][] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    prof.push([16.6 * Math.cos(a) + 0.01, 32.5 + 14 * Math.sin(a)]);
  }
  rot.lathe(prof, seg);
  rot.use('stone', CREAM);
  cyl(rot, 0, 0, 46.3, 49, 2.2, 1.4, 8);
  // The colonnades: two arcs of columns with the "weeping maidens" planter boxes on clustered piers.
  const col = new Kit();
  col.use('stone', CREAM);
  const C: [number, number] = [70, 0];
  const R = 74;
  for (const sz of [-1, 1]) {
    const a0 = Math.PI + sz * 0.32, a1 = Math.PI + sz * 0.98;
    const n = lite ? 10 : 22;
    colonnade(col, C[0], C[1], R, n, 0, 16, 0.85, Math.min(a0, a1), Math.max(a0, a1), lite ? 5 : 8);
    colonnade(col, C[0], C[1], R + 5, n, 0, 16, 0.85, Math.min(a0, a1), Math.max(a0, a1), lite ? 5 : 8);
    arcBlock(col, C[0], C[1], R - 1.2, R + 6.2, Math.min(a0, a1), Math.max(a0, a1), 16, 18.5, lite ? 8 : 16);
    for (let i = 0; i <= 4; i++) {
      const a = Math.min(a0, a1) + ((Math.max(a0, a1) - Math.min(a0, a1)) * i) / 4;
      const x = C[0] + Math.cos(a) * (R + 2.5), z = C[1] + Math.sin(a) * (R + 2.5);
      col.box(x, 0, z, 5.5, 20, 5.5, -a);
      col.box(x, 20, z, 7, 4, 7, -a);
    }
  }
  // The exhibition hall: a long curved shed behind.
  const hall = new Kit();
  hall.use('glass', 0xd6c3a2);
  arcBlock(hall, C[0], C[1], 150, 188, Math.PI - 0.62, Math.PI + 0.62, 0, 20, lite ? 10 : 20);
  hall.use('roof', 0xa58e6c);
  arcBlock(hall, C[0], C[1], 151, 187, Math.PI - 0.61, Math.PI + 0.61, 20, 24, lite ? 10 : 20);
  const opts = { flood: 0xffd8a0, floodK: 0.4 };
  const winHall = { win: { bay: 6, floor: 10, mx: 0.35, my: 0.4, glass: 0x4a4236, glassK: 0.5, lit: 0.2 }, flood: 0xffd8a0, floodK: 0.2 };
  return {
    id: 'fine-arts',
    site: SITES.fineArts,
    parts: [
      // The 1915 plaster palace crumbled and was rebuilt in concrete: 1964-67.
      { kit: rot, opts, y0: 0, y1: 49, life: [[1914.25, 1915.1, 1964.15, 1964.1505], [1964.6, 1967.3, Infinity, Infinity]], cranes: [{ x: 22, z: 10, ry: 2, ride: false }] },
      { kit: col, opts, y0: 0, y1: 24, life: [[1914.3, 1915.1, 1964.15, 1964.1505], [1965.2, 1967.5, Infinity, Infinity]] },
      { kit: hall, opts: winHall, y0: 0, y1: 24, life: standing(1914.2, 1915.05) },
    ],
  };
}

/** The Tower of Jewels' novagem points (cut glass hung on its tiers), in its model frame. */
export function jewelPoints(lite: boolean): V[] {
  const pts: V[] = [];
  const tiers: [number, number, number][] = [[42, 58, 15.5], [58, 76, 12.5], [76, 92, 10], [92, 106, 8], [106, 118, 6]];
  const per = lite ? 0.25 : 0.6;
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (const [y0, y1, hw] of tiers) {
    const n = Math.round((y1 - y0) * hw * 4 * per);
    for (let i = 0; i < n; i++) {
      const f = Math.floor(r() * 4), u = (r() * 2 - 1) * hw, y = y0 + r() * (y1 - y0);
      const o = hw + 0.6;
      pts.push(f === 0 ? [u, y, -o] : f === 1 ? [u, y, o] : f === 2 ? [-o, y, u] : [o, y, u]);
    }
  }
  // The arch's frieze and the globe on top.
  for (let i = 0; i < (lite ? 40 : 120); i++) {
    const u = r() * 2 - 1;
    pts.push([u * 20, 36 + r() * 6, -20.6], [u * 20, 36 + r() * 6, 20.6]);
  }
  for (let i = 0; i < (lite ? 20 : 60); i++) {
    const a = r() * Math.PI * 2, b = (r() - 0.5) * Math.PI;
    pts.push([Math.cos(a) * Math.cos(b) * 4.4, 126 + Math.sin(b) * 4.4, Math.sin(a) * Math.cos(b) * 4.4]);
  }
  return pts;
}

export function towerOfJewels(lite: boolean): ModelDef {
  const k = new Kit();
  const IVORY = 0xe6d6b4;
  k.use('stone', IVORY);
  // The triumphal arch base (the exposition's south gate), 40 m square.
  for (const [x0, x1] of [[-20, -7], [7, 20]] as [number, number][]) k.block(x0, 0, -20, x1, 34, 20);
  for (const [z0, z1] of [[-20, -7], [7, 20]] as [number, number][]) k.block(-7, 0, z0, 7, 34, z1);
  barrel(k, -7, 7, 0, 7, 24, 6, 8);
  k.block(-7, 28, -7, 7, 34, 7);
  k.block(-20.6, 34, -20.6, 20.6, 42, 20.6);
  // The tiers: colonnaded storeys stepping in, statues on the corners, a crown carrying the armillary globe.
  const tiers: [number, number, number][] = [[42, 58, 15.5], [58, 76, 12.5], [76, 92, 10], [92, 106, 8], [106, 118, 6]];
  for (const [y0, y1, hw] of tiers) {
    k.block(-hw, y0, -hw, hw, y1 - 2, hw);
    k.block(-hw - 0.8, y1 - 2, -hw - 0.8, hw + 0.8, y1, hw + 0.8);
    if (!lite) {
      const n = 4;
      for (const f of [-1, 1])
        for (let i = 0; i <= n; i++) {
          const u = -hw + (2 * hw * i) / n;
          cyl(k, u, f * (hw + 0.9), y0, y1 - 2, 0.6, 0.55, 6);
          cyl(k, f * (hw + 0.9), u, y0, y1 - 2, 0.6, 0.55, 6);
        }
    }
    for (const [x, z] of [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]] as [number, number][]) k.box(x, y1, z, 1.6, 3.5, 1.6);
  }
  k.use('roof', 0xc9b48a);
  frustum(k, [-6, 6, -6, 6], [-3, 3, -3, 3], 118, 121.5);
  k.use('metal', 0xd8b25a);
  cyl(k, 0, 0, 121.5, 122, 3, 3, 8);
  k.sphere(0, 126.5, 0, 4.4, lite ? 10 : 16, lite ? 6 : 10);
  cyl(k, 0, 0, 130.5, 132.6, 0.4, 0.05, 6);
  return {
    id: 'tower-of-jewels',
    site: SITES.jewels,
    parts: [
      {
        kit: k,
        opts: { flood: 0xffe2b0, floodK: 0.28, glow: 0xffd27a, glowK: 0.12 },
        y0: 0,
        y1: 132.6,
        life: goneAt(1914.15, 1915.08, 1916.25),
        cranes: [{ x: 0, z: 0, ry: 1, ride: true }],
        tag: 'tower',
      },
    ],
  };
}

/** The exposition's exhibit palaces round the Court of the Universe, the Festival Hall and the Palace of Machinery. */
export function expoPalaces(lite: boolean): ModelDef {
  const k = new Kit();
  const IVORY = 0xe4d3b0, ROOF = 0xb5764e, DOME = 0x8aa08c;
  // Local x east, z south; the Tower of Jewels stands at (0, 140) on the south front.
  k.use('glass', IVORY);
  const pal: [number, number][] = [[-345, -95], [-205, -95], [205, -95], [345, -95], [-345, 60], [-205, 60], [205, 60], [345, 60]];
  for (const [x, z] of pal) {
    k.block(x - 64, 0, z - 70, x + 64, 19, z + 70);
  }
  // The Courts' ranges joining the palaces, and the tower's flanking arcades.
  k.block(-140, 0, 120, -24, 14, 140);
  k.block(24, 0, 120, 140, 14, 140);
  k.block(-140, 0, -175, 140, 12, -160);
  k.use('roof', ROOF);
  for (const [x, z] of pal) {
    k.hip(x, 19, z, 128, 140, 9);
  }
  k.use('roof', DOME);
  for (const [x, z] of pal) {
    const prof: [number, number][] = [];
    for (let i = 0; i <= 6; i++) prof.push([14 * Math.cos((i / 6) * (Math.PI / 2)) + 0.01, 24 + 11 * Math.sin((i / 6) * (Math.PI / 2))]);
    k.lathe(prof, lite ? 8 : 16, { cx: x, cz: z });
    k.use('stone', IVORY);
    cyl(k, x, z, 19, 24, 14.5, 14.5, lite ? 8 : 16);
    k.use('roof', DOME);
  }
  // The Court of the Universe: the sunken court's colonnade ring.
  k.use('stone', IVORY);
  colonnade(k, 0, -10, 95, lite ? 20 : 44, 0, 12, 0.9, Math.PI * 0.08, Math.PI * 0.92, 6);
  colonnade(k, 0, -10, 95, lite ? 20 : 44, 0, 12, 0.9, Math.PI * 1.08, Math.PI * 1.92, 6);
  // The Palace of Machinery (east) and Festival Hall (south-east).
  k.use('glass', IVORY);
  k.block(450, 0, -110, 740, 30, 0);
  k.use('roof', ROOF);
  barrel(k, 450, 740, -55, 55, 30, 12, lite ? 6 : 10);
  k.use('glass', IVORY);
  cyl(k, 200, 260, 0, 18, 32, 32, lite ? 10 : 20);
  k.use('roof', DOME);
  const fp: [number, number][] = [];
  for (let i = 0; i <= 8; i++) fp.push([32 * Math.cos((i / 8) * (Math.PI / 2)) + 0.01, 18 + 26 * Math.sin((i / 8) * (Math.PI / 2))]);
  k.lathe(fp, lite ? 12 : 24, { cx: 200, cz: 260 });
  const part: PartDef = {
    kit: k,
    opts: { win: { bay: 8, floor: 12, mx: 0.3, my: 0.35, glass: 0x4b4438, glassK: 0.45, lit: 0.6, warm: 0xffd9a0 }, flood: 0xffd59a, floodK: 0.5, glow: 0xffc070, glowK: 0.2 },
    y0: 0,
    y1: 44,
    life: goneAt(1913.9, 1915.05, 1916.2),
    cranes: [{ x: -205, z: -95, ry: 0.4, ride: false }, { x: 205, z: 60, ry: 2.2, ride: false }],
  };
  return { id: 'expo-1915', site: SITES.expo, parts: [part] };
}

// -------------------------------------------------------- Fairmont and Palace Hotel

export function fairmont(lite: boolean): ModelDef {
  const k = new Kit();
  const TERRA = 0xece5d6;
  // Mason Street front at -x; a U round a court open to the east; set down into Nob Hill's slope.
  k.use('glass', TERRA);
  k.block(-32, -10, -42, -10, 34, 42);
  k.block(-10, -10, -42, 30, 34, -24);
  k.block(-10, -10, 24, 30, 34, 42);
  k.use('stone', TERRA);
  for (const [x0, x1, z0, z1] of [[-32, -10, -42, 42], [-10, 30, -42, -24], [-10, 30, 24, 42]] as [number, number, number, number][]) {
    k.block(x0 - 0.9, 31, z0 - 0.9, x1 + 0.9, 32.5, z1 + 0.9);
    k.block(x0 - 0.5, 4.5, z0 - 0.5, x1 + 0.5, 5.5, z1 + 0.5);
  }
  // The porte-cochère and its columns on Mason Street.
  k.block(-37, 0, -12, -32, 9, 12);
  for (let i = 0; i < (lite ? 3 : 6); i++) cyl(k, -36.5, -10 + (20 * i) / (lite ? 2 : 5), 0, 9, 0.6, 0.6, 6);
  k.use('roof', 0x7d7a74);
  k.block(-32, 34, -42, -10, 34.4, 42);
  k.block(-10, 34, -42, 30, 34.4, -24);
  k.block(-10, 34, 24, 30, 34.4, 42);
  return {
    id: 'fairmont',
    site: SITES.fairmont,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 3.4, floor: 3.9, mx: 0.3, my: 0.38, glass: 0x2c3036, glassK: 0.85, lit: 0.6 }, flood: 0xfff2dc, floodK: 0.18 },
        y0: -10,
        y1: 34.5,
        life: standing(1902.6, 1906.2),
        cranes: [{ x: 0, z: 0, ry: 0.7, ride: false }],
      },
    ],
  };
}

export function palaceHotel(lite: boolean): ModelDef {
  const k = new Kit();
  const BRICK = 0xc9b394;
  // Local x along Market Street (north-east), -z toward Market; 96 m by 86 m, round the glass-roofed Garden Court.
  const HX = 48, HZ = 43, H = 36;
  k.use('glass', BRICK);
  k.block(-HX, 0, -HZ, HX, H, -HZ + 18);
  k.block(-HX, 0, HZ - 18, HX, H, HZ);
  k.block(-HX, 0, -HZ, -HX + 18, H, HZ);
  k.block(HX - 18, 0, -HZ, HX, H, HZ);
  k.block(-HX + 18, 0, -HZ + 18, HX - 18, 9, HZ - 18);
  k.use('stone', 0xddd0b8);
  k.block(-HX - 0.8, H - 1.6, -HZ - 0.8, HX + 0.8, H, HZ + 0.8);
  k.block(-HX - 0.4, 0, -HZ - 0.4, HX + 0.4, 6, HZ + 0.4);
  k.use('roof', 0x77746e);
  k.block(-HX, H, -HZ, HX, H + 0.4, -HZ + 18);
  k.block(-HX, H, HZ - 18, HX, H + 0.4, HZ);
  k.block(-HX, H, -HZ, -HX + 18, H + 0.4, HZ);
  k.block(HX - 18, H, -HZ, HX, H + 0.4, HZ);
  // The Garden Court's glass roof.
  k.use('curtain', 0xb8c4c8);
  barrel(k, -HX + 18, HX - 18, 0, HZ - 18, 9, 5, lite ? 4 : 8);
  return {
    id: 'palace-hotel',
    site: SITES.palaceHotel,
    parts: [
      {
        kit: k,
        opts: { win: { bay: 3.2, floor: 4, mx: 0.3, my: 0.38, glass: 0x2c3036, glassK: 0.85, lit: 0.55 }, flood: 0xffe8c8, floodK: 0.1 },
        y0: 0,
        y1: H + 0.5,
        life: standing(1907.75, 1909.95),
        cranes: [{ x: 0, z: -30, ry: 1.2, ride: false }],
      },
    ],
  };
}

// ---------------------------------------------------------------- Grace Cathedral

export function grace(lite: boolean): ModelDef {
  // Local x east: the west apse at -x, the crossing, the nave and the twin-towered front on Taylor Street at +x.
  const STONE = 0xcfc8b8, ROOF = 0x6f6d68;
  const east = new Kit();
  east.use('glass', STONE);
  // The choir, apse and transepts (1928-34, with the crypt).
  east.block(-32, -8, -8, 1.5, 24, 8);
  east.lathe([[8, -8], [8, 24]], lite ? 6 : 10, { cx: -32, cz: 0, a0: Math.PI / 2, a1: (Math.PI * 3) / 2 });
  east.block(-11.3, -8, -21.7, 1.5, 24, 21.7);
  east.use('roof', ROOF);
  east.hip(-15, 24, 0, 34, 16, 8);
  east.hip(-5, 24, 0, 12.8, 43.4, 8);
  const nave = new Kit();
  nave.use('glass', STONE);
  nave.block(1.5, -8, -12.7, 42, 26, 12.7);
  nave.use('stone', STONE);
  // Buttresses along the nave.
  for (let x = 6; x < 42; x += lite ? 12 : 6)
    for (const sz of [-1, 1]) nave.block(x - 0.8, -8, sz * 12.7 - (sz > 0 ? 0 : 2.4), x + 0.8, 22, sz * 12.7 + (sz > 0 ? 2.4 : 0));
  nave.use('roof', ROOF);
  nave.hip(21.5, 26, 0, 41, 25.4, 9);
  // The twin towers on the front and the flèche over the crossing.
  nave.use('glass', STONE);
  for (const z of [-9, 9]) {
    nave.block(42, -8, z - 4.8, 54, 46, z + 4.8);
    nave.use('stone', STONE);
    for (const [dx, dz] of [[-5.5, -4.4], [5.5, -4.4], [5.5, 4.4], [-5.5, 4.4]] as [number, number][]) {
      nave.box(48 + dx, 46, z + dz, 1.4, 5, 1.4);
      pyramid(nave, 48 + dx, 51, z + dz, 1.4, 1.4, 2);
    }
    nave.use('roof', ROOF);
    nave.block(42.5, 46, z - 4.3, 53.5, 46.4, z + 4.3);
    nave.use('glass', STONE);
  }
  nave.block(42, -8, -4.2, 52, 30, 4.2);
  nave.use('roof', ROOF);
  pediment(nave, 52, 30, 0, 8.4, 5, -10);
  nave.use('metal', 0x7f8a84);
  cyl(nave, -5, 0, 32, 50, 1.6, 0.1, 8);
  const opts = { win: { bay: 4, floor: 9, mx: 0.35, my: 0.2, glass: 0x34405a, glassK: 0.7, lit: 0.5, warm: 0xffcf9a }, flood: 0xfff0d8, floodK: 0.25 };
  return {
    id: 'grace',
    site: SITES.grace,
    parts: [
      { kit: east, opts, y0: -8, y1: 32, life: standing(1928.6, 1934), cranes: [{ x: -15, z: 0, ry: 1, ride: false }] },
      { kit: nave, opts, y0: -8, y1: 53, life: standing(1961, 1964.8), cranes: [{ x: 20, z: 0, ry: 2.3, ride: false }] },
    ],
  };
}

// --------------------------------------------------------------------- Alcatraz

export function alcatraz(lite: boolean): ModelDef {
  // Local x along the island's ridge (south-east), z across; the cellhouse on the top (the citadel's site, 1909).
  const CONC = 0xd9d2c0;
  const cell = new Kit();
  cell.use('glass', CONC);
  cell.block(-76, -6, -15.5, 76, 15, 15.5);
  cell.block(60, -6, -15.5, 76, 18, 15.5);
  cell.use('roof', 0x8f8a80);
  cell.block(-76, 15, -15.5, 60, 15.4, 15.5);
  cell.block(60, 18, -15.5, 76, 18.4, 15.5);
  // The skylights and the recreation yard's walls.
  cell.use('curtain', 0x9aa6aa);
  for (let x = -66; x < 54; x += 20) cell.block(x, 15.4, -3, x + 12, 17, 3);
  // The recreation yard's walls off the north-west end.
  cell.use('stone', CONC);
  cell.block(-78, -6, -20, -76, 6, 20);
  cell.block(-120, -6, -20, -78, 6, -18);
  cell.block(-120, -6, 18, -78, 6, 20);
  cell.block(-120, -6, -20, -118, 6, 20);
  const light = new Kit();
  // The 1909 lighthouse at the south-east end, beside the warden's house: a 25 m concrete tower and its lantern.
  const LX = 84, LZ = 19;
  light.use('stone', 0xefebe2);
  light.box(LX, -4, LZ, 4.2, 26, 4.2);
  light.use('glass', 0xf4ecd8);
  light.block(LX - 20, -4, LZ - 6, LX - 3, 9, LZ + 6);
  light.use('metal', 0x3d4a4a);
  cyl(light, LX, LZ, 22, 23, 2.6, 2.6, 8);
  light.use('lamp', 0xfff2c4);
  cyl(light, LX, LZ, 23, 25.6, 1.6, 1.6, 8);
  light.use('metal', 0x3d4a4a);
  cyl(light, LX, LZ, 25.6, 27, 1.9, 0.3, 8);
  const tank = new Kit();
  // The water tower (1941) on the island's north-west end.
  tank.use('paint', 0xd8d4c8);
  for (const [x, z] of [[-6, -6], [6, -6], [6, 6], [-6, 6]] as [number, number][]) tank.strut([-150 + x, -2, 10 + z], [-150 + x * 0.8, 20, 10 + z * 0.8], 0.8);
  cyl(tank, -150, 10, 20, 28, 7, 7, lite ? 8 : 14);
  cyl(tank, -150, 10, 28, 30.5, 7, 1, lite ? 8 : 14);
  return {
    id: 'alcatraz',
    site: SITES.alcatraz,
    parts: [
      { kit: cell, opts: { win: { bay: 3, floor: 5, mx: 0.3, my: 0.4, glass: 0x2a2e30, glassK: 0.7, lit: 0.35 }, flood: 0xfff2dc, floodK: 0.06 }, y0: -6, y1: 18.5, life: standing(1909.75, 1912.1) },
      { kit: light, opts: { flood: 0xfff4e0, floodK: 0.2 }, y0: -4, y1: 27, life: standing(1909.2, 1909.9) },
      { kit: tank, y0: -2, y1: 30.5, life: standing(1940.7, 1941.4) },
    ],
  };
}

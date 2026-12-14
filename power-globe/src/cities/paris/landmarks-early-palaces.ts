import { Vector3 } from 'three';

import type { Kit, Mat } from '../../city/layers/old-kit';
import {
  FLOOD,
  P,
  SLATE,
  arched,
  box,
  colonnade,
  dome,
  drum,
  frustum,
  gableRoof,
  hipRoof,
  lunette,
  mansard,
  recess,
  ring,
  roof,
  spire,
  sub,
  vault,
  windows,
  windows4,
} from './landmarks-early-parts';
import { NOW, Site, type Ctx } from './landmarks-early-site';

/**
 * Paris's palaces, squares and great buildings before 1900: the Louvre
 * through its eight centuries, the Tuileries and the Hôtel de Ville (in the
 * Commune's layer: they burn in May 1871), the Palais de la Cité and the
 * Conciergerie, the Palais-Royal, the Luxembourg, the Hôtel des Invalides,
 * the Institut, the Palais Bourbon, the École Militaire, Place des Vosges,
 * Place Vendôme and its column, the Place de la Concorde, Versailles, the
 * Opéra, the Trocadéro, Les Halles, the Halle aux blés, the stations and
 * the Galerie des machines.
 */

type Roof = 'mansard' | 'hip' | 'gable' | 'flat' | 'steep';

interface WingOpts {
  roof?: Roof;
  roofH?: number;
  col?: number;
  mat?: Mat;
  roofCol?: number;
  /** Window rows (default from the height); 0: none. */
  rows?: number;
  bay?: number;
}

/** A palace wing: a w x d block h tall at (x, z), its roof and its windows. */
export function wing(kit: Kit, lite: boolean, w: number, d: number, h: number, x: number, z: number, o: WingOpts = {}, y = 0): void {
  const col = o.col ?? P.lime;
  const mat = o.mat ?? FLOOD;
  box(kit, mat, col, w, h, d, x, y, z);
  const rh = o.roofH ?? Math.min(w, d) * 0.3;
  const rc = o.roofCol ?? P.slate;
  switch (o.roof ?? 'mansard') {
    case 'mansard':
      mansard(kit, SLATE, rc, w + 0.4, d + 0.4, rh * 0.75, rh * 0.25, Math.min(w, d) * 0.12, x, y + h, z);
      break;
    case 'hip':
      hipRoof(kit, SLATE, rc, w + 0.6, d + 0.6, rh, x, y + h, z);
      break;
    case 'steep':
      hipRoof(kit, SLATE, rc, w + 0.6, d + 0.6, Math.min(w, d) * 0.75, x, y + h, z);
      break;
    case 'gable':
      gableRoof(kit, SLATE, rc, w + 0.6, d + 0.6, rh, x, y + h, z, mat, col);
      break;
    case 'flat':
      // an Italianate top: a cornice, a balustrade round the edge, a low lead roof behind it
      box(kit, mat, col, w + 0.8, 0.7, d + 0.8, x, y + h, z);
      for (const s of [-1, 1]) {
        box(kit, mat, col, w, 1.1, 0.35, x, y + h + 0.7, z + (s * (d - 0.35)) / 2);
        box(kit, mat, col, 0.35, 1.1, d, x + (s * (w - 0.35)) / 2, y + h + 0.7, z);
      }
      hipRoof(kit, SLATE, P.lead, w - 1.4, d - 1.4, Math.min(2.4, Math.min(w, d) * 0.12), x, y + h + 0.7, z);
      break;
  }
  const rows = o.rows ?? Math.max(1, Math.floor((h - 2) / 5));
  if (!lite && rows > 0) windows4(kit, w, d, { y0: y + 2.2, pitch: (h - 2.5) / rows, rows, bay: o.bay ?? 4.2, w: 1.7, h: Math.min(3.2, ((h - 2.5) / rows) * 0.62) }, x, z);
}

// ---------------------------------------------------------------- the Louvre

/** The Louvre's frame: its origin by the Cour Carrée, -z west along the historic axis toward the Tuileries (bearing 295.3), +x north. */
const LOUVRE: [number, number, number] = [2.338, 48.8603, 295.3];

export function louvre({ kit, lite }: Ctx): void {
  const s = new Site(kit, ...LOUVRE);
  // Philippe Auguste's fortress (1190-1202) in the south-west quarter of today's Cour Carrée; the Grosse Tour razed in 1528
  const FX = -20, FZ = -4;
  const towers: [number, number][] = [[-36, -39], [-36, 0], [-36, 33], [-2, -39], [-2, 33], [33, -39], [33, -4], [33, 33]];
  for (const [side, to] of [[-1, 1546], [1, 1660]] as [number, number][]) {
    s.life({ from: 1202, rise: 12, to, fall: 2 });
    const xs = side < 0 ? [FX - 36] : [FX + 33];
    for (const x of xs) box(kit, 'stone', P.limeOld, 3, 11, 72, x, 0, FZ - 3);
    box(kit, 'stone', P.limeOld, 69, 11, 3, FX - 1.5, 0, side < 0 ? FZ - 39 : FZ + 33);
    for (const [tx, tz] of towers) if ((side < 0) === (tx < 0 || tz < -20)) {
      drum(kit, 'stone', P.limeOld, 4.2, 16, FX + tx, 0, FZ + tz, 12);
      spire(kit, SLATE, P.slate, 4.6, 9, FX + tx, 16, FZ + tz, 12);
    }
    // Charles V's palace (1364-1380): its high roofs and dormers inside the old walls
    s.life({ from: 1380, rise: 16, to, fall: 2 });
    if (side < 0) {
      wing(kit, lite, 10, 66, 15, FX - 30, FZ - 3, { roof: 'steep', col: P.limeOld, mat: 'stone', rows: 2 });
      wing(kit, lite, 60, 10, 15, FX, FZ - 33, { roof: 'steep', col: P.limeOld, mat: 'stone', rows: 2 });
    } else {
      wing(kit, lite, 10, 66, 15, FX + 27, FZ - 3, { roof: 'steep', col: P.limeOld, mat: 'stone', rows: 2 });
      wing(kit, lite, 60, 10, 15, FX, FZ + 27, { roof: 'steep', col: P.limeOld, mat: 'stone', rows: 2 });
    }
  }
  s.life({ from: 1202, rise: 12, to: 1528.2, fall: 0.5 });
  drum(kit, 'stone', P.limeOld, 7.5, 31, FX, 0, FZ, 16);
  spire(kit, SLATE, P.slate, 8, 11, FX, 31, FZ, 16);

  // The Cour Carrée: Lescot's wing (1546-1556), the Pavillon de l'Horloge (1624-1640), Lemercier's wing, then Le Vau's and the Colonnade (1660-1680)
  const CX = 24.5, CZ = 33.5, OUT = 92.5, D = 25;
  s.life({ from: 1556, rise: 10 });
  wing(kit, lite, 80, D, 22, CX - 46, CZ - OUT + D / 2, { roof: 'steep', roofH: 11 });
  s.life({ from: 1640, rise: 16 });
  wing(kit, lite, 24, D + 2, 30, CX, CZ - OUT + D / 2, { roof: 'steep', roofH: 16 });
  wing(kit, lite, 80, D, 22, CX + 46, CZ - OUT + D / 2, { roof: 'steep', roofH: 11 });
  s.life({ from: 1570, rise: 16 });
  wing(kit, lite, D, 160, 22, CX - OUT + D / 2, CZ + 12, { roof: 'hip', roofH: 6 });
  s.life({ from: 1680, rise: 20 });
  wing(kit, lite, D, 160, 22, CX + OUT - D / 2, CZ + 12, { roof: 'flat' });
  wing(kit, lite, 2 * OUT - 2 * D, D, 22, CX, CZ + OUT - D / 2, { roof: 'flat' });
  // the Colonnade along the east front (1667-1670): paired columns over a high base
  box(kit, FLOOD, P.lime, 2 * OUT + 4, 9, 6, CX, 0, CZ + OUT + 3);
  colonnade(kit, FLOOD, P.lime, lite ? 14 : 28, CX - OUT + 6, CX + OUT - 6, CZ + OUT + 4.5, 9, 12, 0.8, lite ? 6 : 8);
  box(kit, FLOOD, P.lime, 2 * OUT + 4, 4, 7, CX, 21, CZ + OUT + 3);
  roof(kit, FLOOD, P.lime, 30, 7, 6, CX, 25, CZ + OUT + 3);

  // The Petite Galerie (1566) and the Grande Galerie along the river (1595-1607) to the Pavillon de Flore (1610)
  s.life({ from: 1570, rise: 4 });
  wing(kit, lite, 82, 15, 18, -107, -51, { roof: 'hip', roofH: 6 });
  s.life({ from: 1607, rise: 12 });
  wing(kit, lite, 20, 450, 18, -160, -284, { roof: 'hip', roofH: 6, bay: 5 });
  wing(kit, lite, 30, 30, 26, -163, -524, { roof: 'steep', roofH: 14 });
  // Napoleon's wing on the rue de Rivoli (1806-1810) and the Pavillon de Marsan (1664), Napoleon III's New Louvre (1852-1857)
  s.life({ from: 1664, rise: 4 });
  wing(kit, lite, 31, 24, 26, 132, -526, { roof: 'steep', roofH: 14 });
  s.life({ from: 1810, rise: 4 });
  wing(kit, lite, 26, 110, 20, 131, -459, { roof: 'mansard', roofH: 7 });
  s.life({ from: 1857, rise: 5 });
  wing(kit, lite, 26, 300, 20, 131, -254, { roof: 'mansard', roofH: 7 });
  for (const sx of [-1, 1]) {
    const xin = sx > 0 ? 70 : -90;
    wing(kit, lite, 20, 200, 21, xin, -158, { roof: 'mansard', roofH: 8 });
    wing(kit, lite, sx > 0 ? 40 : 52, 18, 21, sx > 0 ? 100 : -124, -250, { roof: 'mansard', roofH: 8 });
    wing(kit, lite, sx > 0 ? 40 : 52, 18, 21, sx > 0 ? 100 : -124, -160, { roof: 'mansard', roofH: 8 });
    // the Richelieu and Denon pavilions, facing each other across the Cour Napoléon
    wing(kit, lite, 26, 30, 27, xin + sx * -2, -160, { roof: 'steep', roofH: 15 });
  }
}

/** The Tuileries Palace (1564-1666), burned by the Commune on 23 May 1871; its shell was cleared in 1883. (Commune layer.) */
export function tuileries({ kit, lite }: Ctx): void {
  const s = new Site(kit, ...LOUVRE);
  const Z = -559, D = 26;
  const BURN = { to: 1871.4, fall: 0.12, burn: 2 as const };
  s.life({ from: 1572, rise: 8, ...BURN });
  wing(kit, lite, 120, D, 20, -15, Z, { roof: 'steep', roofH: 11 });
  wing(kit, lite, 30, D + 6, 28, -15, Z, { roof: 'flat', rows: 4 });
  dome(kit, SLATE, P.slate, 12, 14, -15, 29, Z, 12);
  frustum(kit, SLATE, P.slate, 30, 32, 12, 12, 0.01, -15, 28.9, Z);
  s.life({ from: 1666, rise: 6, ...BURN });
  wing(kit, lite, 74, D, 20, -112, Z, { roof: 'steep', roofH: 11 });
  wing(kit, lite, 60, D, 20, 75, Z, { roof: 'steep', roofH: 11 });
  for (const x of [-70, 40]) wing(kit, lite, 18, D + 4, 25, x, Z, { roof: 'steep', roofH: 14 });
  // the black shell
  s.life({ from: 1871.39, rise: 0.01, to: 1883.5, fall: 0.6 });
  for (const [x0, x1] of [[-148, 116]]) {
    box(kit, 'stone', P.ruin, x1 - x0 - 1, 18, 0.8, (x0 + x1) / 2, 0, Z - D / 2 + 0.6);
    box(kit, 'stone', P.ruin, x1 - x0 - 1, 18, 0.8, (x0 + x1) / 2, 0, Z + D / 2 - 0.6);
    for (let x = x0 + 20; x < x1; x += 30) box(kit, 'stone', P.ruin, 0.8, 16, D - 2, x, 0, Z);
  }
}

// ---------------------------------------------------------------- the Hôtel de Ville (Commune layer)

export function hotelDeVille({ kit, lite }: Ctx): void {
  // -z west, onto the Place de Grève; +x north
  const s = new Site(kit, 2.352531, 48.856426, 290);
  const BURN = { to: 1871.4, fall: 0.12, burn: 2 as const };
  // Boccador's Renaissance town hall (1533-1628)
  s.life({ from: 1580, rise: 47, ...BURN });
  wing(kit, lite, 64, 11, 17, 0, -39, { roof: 'steep', roofH: 9, col: P.limeWarm });
  for (const sx of [-1, 1]) {
    wing(kit, lite, 11, 36, 17, sx * 26.5, -22, { roof: 'steep', roofH: 8, col: P.limeWarm });
    wing(kit, lite, 12, 14, 21, sx * 36, -38, { roof: 'steep', roofH: 12, col: P.limeWarm });
  }
  wing(kit, lite, 42, 10, 17, 0, -9, { roof: 'steep', roofH: 8, col: P.limeWarm });
  box(kit, FLOOD, P.limeWarm, 6, 12, 6, 0, 17, -41);
  spire(kit, SLATE, P.slate, 4, 9, 0, 29, -41, 4);
  // Louis-Philippe's wings (1837-1846)
  s.life({ from: 1846, rise: 9, ...BURN });
  for (const sx of [-1, 1]) {
    wing(kit, lite, 30, 11, 17, sx * 57, -39, { roof: 'steep', roofH: 8, col: P.limeWarm });
    wing(kit, lite, 11, 78, 17, sx * 66.5, 0, { roof: 'steep', roofH: 8, col: P.limeWarm });
  }
  wing(kit, lite, 122, 11, 17, 0, 39, { roof: 'steep', roofH: 8, col: P.limeWarm });
  // its shell, until the rebuilding
  s.life({ from: 1871.39, rise: 0.01, to: 1874.5, fall: 0.5 });
  for (const sz of [-1, 1]) box(kit, 'stone', P.ruin, 142, 16, 0.8, 0, 0, sz * 43.4);
  for (const sx of [-1, 1]) box(kit, 'stone', P.ruin, 0.8, 16, 86, sx * 71, 0, 0);
  box(kit, 'stone', P.ruin, 6, 24, 6, 0, 0, -41);
  // Ballu and Deperthes's Hôtel de Ville (1874-1882), larger, on the old plan
  s.life({ from: 1882.5, rise: 8 });
  wing(kit, lite, 144, 15, 21, 0, -37, { roof: 'steep', roofH: 10 });
  wing(kit, lite, 144, 15, 21, 0, 37, { roof: 'steep', roofH: 10 });
  for (const sx of [-1, 1]) wing(kit, lite, 15, 60, 21, sx * 64.5, 0, { roof: 'steep', roofH: 10 });
  wing(kit, lite, 15, 60, 21, 0, 0, { roof: 'steep', roofH: 10 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) wing(kit, lite, 18, 18, 25, sx * 63, sz * 36, { roof: 'steep', roofH: 14 });
  wing(kit, lite, 22, 17, 26, 0, -37, { roof: 'flat', rows: 4 });
  box(kit, FLOOD, P.lime, 8, 12, 8, 0, 27, -37);
  dome(kit, SLATE, P.slate, 4.6, 6, 0, 39, -37, 8);
  spire(kit, 'metal', P.gold, 0.5, 5, 0, 45, -37, 4);
}

// ---------------------------------------------------------------- the Palais de la Cité

export function palaisCite({ kit, lite }: Ctx): void {
  // the Conciergerie along the quai de l'Horloge: the clock tower (1350-1370), the twin towers, the Tour Bonbec
  const h = new Site(kit, 2.34665, 48.85632, 292);
  h.life({ from: 1370, rise: 20 });
  box(kit, FLOOD, P.limeOld, 10, 30, 10);
  spire(kit, SLATE, P.slate, 7.4, 14, 0, 30, 0, 4);
  if (!lite) windows(kit, { axis: 'z', at: 5, dir: 1, from: -2, to: 2 }, { y0: 18, pitch: 0, rows: 1, bay: 4, w: 3.2, h: 3.2, color: 0x2d4a7a });
  // the halls behind the quay (the Salle des Gens d'Armes, 1302-1313), under twin roofs
  h.life({ from: 1313, rise: 11 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.limeOld, 14, 18, 96, sx * 7 + 16, 0, 52);
    roof(kit, SLATE, P.slate, 14.4, 96, 10, sx * 7 + 16, 18, 52, 0, FLOOD, P.limeOld);
  }
  for (const [z, r, top] of [[56, 5.2, 28], [72, 5.2, 28], [108, 4.6, 24]] as [number, number, number][]) {
    h.life({ from: z > 100 ? 1255 : 1313, rise: 10 });
    drum(kit, FLOOD, P.limeOld, r, top, 8, 0, z, 14);
    spire(kit, SLATE, P.slate, r * 1.08, 10, 8, top, z, 14);
  }
  // the Grand-Salle of the kings (c. 1300, burned 1618) and the Salle des Pas-Perdus that replaced it
  const g = new Site(kit, 2.3449, 48.85605, 292);
  g.life({ from: 1300, rise: 10, to: 1618.2, fall: 0.1, burn: 1 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.limeOld, 13.5, 16, 70, sx * 6.75, 0, 0);
    roof(kit, SLATE, P.slate, 14, 70, 9, sx * 6.75, 16, 0, 0, FLOOD, P.limeOld);
  }
  g.life({ from: 1622, rise: 4 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.lime, 13.5, 18, 72, sx * 6.75, 0, 0);
    roof(kit, SLATE, P.slate, 14, 72, 6, sx * 6.75, 18, 0, 0.5, FLOOD, P.lime);
  }
  // the Palais de Justice: the Cour du Mai front on the boulevard (1783-1786) and the Harlay front on the Place Dauphine (1857-1868)
  const m = new Site(kit, 2.34618, 48.85554, 112);
  m.life({ from: 1786, rise: 3 });
  wing(kit, lite, 60, 16, 21, 0, 0, { roof: 'mansard', roofH: 7 });
  for (const sx of [-1, 1]) wing(kit, lite, 14, 44, 20, sx * 30, 22, { roof: 'mansard', roofH: 7 });
  box(kit, FLOOD, P.lime, 20, 4, 4, 0, 21, -8);
  const w = new Site(kit, 2.34318, 48.85575, 292);
  w.life({ from: 1868, rise: 11 });
  wing(kit, lite, 80, 22, 24, 0, 0, { roof: 'steep', roofH: 10 });
  colonnade(kit, FLOOD, P.lime, lite ? 6 : 12, -30, 30, -11.8, 6, 14, 0.8, 8);
  box(kit, FLOOD, P.lime, 66, 3, 3, 0, 20, -11.5);
}

// ---------------------------------------------------------------- palaces and squares

export function palaisRoyal({ kit, lite }: Ctx): void {
  // -z north up the garden; the palace at the south end on the rue Saint-Honoré
  const s = new Site(kit, 2.337814, 48.865003, 19);
  s.life({ from: 1639, rise: 6 });
  wing(kit, lite, 100, 18, 19, 0, 145, { roof: 'mansard', roofH: 7 });
  for (const sx of [-1, 1]) wing(kit, lite, 16, 70, 18, sx * 50, 185, { roof: 'mansard', roofH: 7 });
  wing(kit, lite, 40, 14, 21, 0, 128, { roof: 'flat' });
  // Victor Louis's arcaded houses round the garden (1781-1784)
  s.life({ from: 1784, rise: 3 });
  for (const sx of [-1, 1]) wing(kit, lite, 14, 226, 17, sx * 54, 0, { roof: 'mansard', roofH: 6, bay: 3.8 });
  wing(kit, lite, 122, 14, 17, 0, -120, { roof: 'mansard', roofH: 6, bay: 3.8 });
  if (!lite)
    for (const sx of [-1, 1] as const)
      windows(kit, { axis: 'z', at: sx * 47, dir: (-sx) as 1 | -1, from: -110, to: 110 }, { y0: 0.2, pitch: 0, rows: 1, bay: 3.8, w: 3, h: 4.2, top: 'round', color: P.dark, mat: 'stone' });
}

export function luxembourg({ kit, lite }: Ctx): void {
  // Marie de Médicis's palace (1615-1631), its entrance on the rue de Vaugirard (-z north), the garden to the south
  const s = new Site(kit, 2.33711, 48.849, 2);
  s.life({ from: 1631, rise: 16 });
  wing(kit, lite, 100, 12, 14, 0, -44, { roof: 'steep', roofH: 7 });
  box(kit, FLOOD, P.limeWarm, 18, 20, 14, 0, 0, -44);
  drum(kit, FLOOD, P.limeWarm, 6.5, 6, 0, 20, -44, 16);
  dome(kit, SLATE, P.slate, 6.8, 7, 0, 26, -44, 16);
  for (const sx of [-1, 1]) {
    wing(kit, lite, 16, 76, 17, sx * 42, -6, { roof: 'steep', roofH: 8, col: P.limeWarm });
    for (const sz of [-1, 1]) wing(kit, lite, 22, 22, 21, sx * 42, sz * 32, { roof: 'steep', roofH: 12, col: P.limeWarm });
  }
  wing(kit, lite, 64, 18, 17, 0, 32, { roof: 'steep', roofH: 8, col: P.limeWarm });
  // the Senate's new garden front (1836-1841)
  s.life({ from: 1841, rise: 5 });
  wing(kit, lite, 64, 22, 17, 0, 52, { roof: 'steep', roofH: 8, col: P.limeWarm });
  wing(kit, lite, 20, 14, 22, 0, 64, { roof: 'steep', roofH: 12, col: P.limeWarm });
}

export function invalides({ kit, lite }: Ctx): void {
  // Louis XIV's home for old soldiers (1671-1676): -z north, its front on the esplanade toward the Seine
  const s = new Site(kit, 2.312616, 48.855967, 5);
  s.life({ from: 1676, rise: 5 });
  wing(kit, lite, 196, 18, 17, 0, -116, { roof: 'mansard', roofH: 7 });
  wing(kit, lite, 30, 22, 22, 0, -117, { roof: 'steep', roofH: 12 });
  if (!lite) recess(kit, { axis: 'x', at: -128.1, dir: -1, from: 0, to: 0 }, 0, 6, 0, 14);
  for (const sx of [-1, 1]) {
    wing(kit, lite, 18, 18, 19, sx * 89, -116, { roof: 'steep', roofH: 9 });
    wing(kit, lite, 18, 160, 17, sx * 89, -28, { roof: 'mansard', roofH: 7 });
    wing(kit, lite, 18, 160, 17, sx * 41, -28, { roof: 'mansard', roofH: 7 });
    wing(kit, lite, 30, 16, 17, sx * 65, -40, { roof: 'mansard', roofH: 7 });
  }
  wing(kit, lite, 196, 18, 17, 0, 61, { roof: 'mansard', roofH: 7 });
  wing(kit, lite, 64, 18, 17, 0, -2, { roof: 'mansard', roofH: 7 });
  // the soldiers' church of Saint-Louis, between the Cour d'honneur and the Dôme
  box(kit, FLOOD, P.lime, 22, 20, 60, 0, 0, 31);
  roof(kit, SLATE, P.slate, 22.6, 60, 9, 0, 20, 31, 0);
}

export function institut({ kit, lite }: Ctx): void {
  // Le Vau's Collège des Quatre-Nations (1662-1688), its dome facing the Louvre across the river (-z north)
  const s = new Site(kit, 2.3372, 48.85735, 19);
  s.life({ from: 1688, rise: 26 });
  box(kit, FLOOD, P.lime, 24, 20, 24, 0, 0, 2);
  sub(kit, 0, 0, -10, Math.PI, () => {
    colonnade(kit, FLOOD, P.lime, 4, -6, 6, -1.5, 0, 14, 0.7, 8);
    box(kit, FLOOD, P.lime, 14, 3, 3, 0, 14, -1.5);
    roof(kit, FLOOD, P.lime, 14, 3, 4, 0, 17, -1.5);
  });
  drum(kit, FLOOD, P.lime, 9, 10, 0, 20, 2, 18);
  dome(kit, SLATE, P.lead, 9.3, 11, 0, 30, 2, 18);
  drum(kit, FLOOD, P.lime, 1.6, 4, 0, 40.5, 2, 8);
  spire(kit, 'metal', P.gold, 1.2, 5, 0, 44.5, 2, 6);
  // the two curved wings sweeping forward to their pavilions on the quai
  for (const sx of [-1, 1]) {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 7; k++) {
      const t = k / 7;
      const x = (1 - t) * (1 - t) * 12 + 2 * (1 - t) * t * 44 + t * t * 44;
      const z = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 2 + t * t * -30;
      pts.push([sx * x, z]);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, z0] = pts[k], [x1, z1] = pts[k + 1];
      const L = Math.hypot(x1 - x0, z1 - z0) + 0.6;
      sub(kit, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), () => wing(kit, lite, 12, L, 15, 0, 0, { roof: 'mansard', roofH: 5, rows: 2 }));
    }
    wing(kit, lite, 18, 16, 18, sx * 46, -38, { roof: 'steep', roofH: 9 });
  }
}

export function palaisBourbon({ kit, lite }: Ctx): void {
  // the Bourbon palace (1722-1728) and Poyet's portico facing the Pont de la Concorde (1806-1810)
  const s = new Site(kit, 2.31821, 48.86156, 22);
  s.life({ from: 1728, rise: 6 });
  wing(kit, lite, 120, 80, 17, 0, 5, { roof: 'flat' });
  s.life({ from: 1810, rise: 4 });
  box(kit, FLOOD, P.lime, 56, 6, 14, 0, 0, -42);
  sub(kit, 0, 0, -36, Math.PI, () => {
    colonnade(kit, FLOOD, P.lime, lite ? 6 : 12, -24, 24, 12, 6, 16, 0.9, 8);
    box(kit, FLOOD, P.lime, 52, 3.4, 13, 0, 22, 6);
    roof(kit, FLOOD, P.lime, 52, 13, 6, 0, 25.4, 6);
  });
}

export function ecoleMilitaire({ kit, lite }: Ctx): void {
  // Gabriel's military school (1751-1780), its domed centre facing the Champ de Mars (-z north-west)
  const s = new Site(kit, 2.304777, 48.851968, 314);
  s.life({ from: 1780, rise: 29 });
  wing(kit, lite, 40, 32, 22, 0, -60, { roof: 'flat', rows: 3 });
  frustum(kit, SLATE, P.lead, 26, 22, 10, 8, 10, 0, 23, -60);
  sub(kit, 0, 0, -76, Math.PI, () => {
    colonnade(kit, FLOOD, P.lime, 10, -14, 14, 1.5, 6, 14, 0.8, 8);
    roof(kit, FLOOD, P.lime, 30, 3, 5, 0, 20, 1.5);
  });
  for (const sx of [-1, 1]) {
    wing(kit, lite, 75, 20, 15, sx * 57, -60, { roof: 'mansard', roofH: 6 });
    wing(kit, lite, 20, 110, 15, sx * 95, 5, { roof: 'mansard', roofH: 6 });
  }
}

export function placeDesVosges({ kit, lite }: Ctx): void {
  // Henry IV's Place Royale (1605-1612): 36 brick-and-stone pavilions over arcades, the King's and the Queen's pavilions in the middle of two sides
  const s = new Site(kit, 2.365544, 48.855623, 14);
  s.life({ from: 1612, rise: 7 });
  const IN = 70, D = 15, N = 9, W = (2 * IN + 2 * D) / N;
  for (let side = 0; side < 4; side++) {
    sub(kit, 0, 0, 0, (side * Math.PI) / 2, () => {
      for (let i = 0; i < N; i++) {
        const x = -IN - D + W * (i + 0.5);
        const king = i === 4 && side % 2 === 0;
        const h = king ? 19 : 14;
        box(kit, 'plaster', P.brick, W - 0.3, h, D, x, 0, IN + D / 2);
        box(kit, FLOOD, P.lime, W - 0.3, 4.2, 0.4, x, 0, IN + 0.2);
        roof(kit, SLATE, P.slate, W - 0.1, D + 0.4, king ? 11 : 8, x, h, IN + D / 2, 0.25, 'plaster', P.brick);
        if (!lite) {
          windows(kit, { axis: 'x', at: IN, dir: -1, from: x - W / 2, to: x + W / 2 }, { y0: 0, pitch: 0, rows: 1, bay: W / 4, w: W / 4 - 0.6, h: 4.0, top: 'round', color: P.dark, mat: 'stone' });
          windows(kit, { axis: 'x', at: IN, dir: -1, from: x - W / 2, to: x + W / 2 }, { y0: 5.5, pitch: 4, rows: king ? 3 : 2, bay: W / 4, w: 1.5, h: 2.6 });
        }
      }
    });
  }
}

export function vendome({ kit, lite }: Ctx): void {
  // Hardouin-Mansart's octagonal square (1699-1720), -z north toward the rue de la Paix
  const s = new Site(kit, 2.32944, 48.86747, 26);
  s.life({ from: 1720, rise: 20 });
  for (const sx of [-1, 1]) {
    wing(kit, lite, 20, 160, 17, sx * 116, 0, { roof: 'mansard', roofH: 7 });
    for (const sz of [-1, 1]) {
      wing(kit, lite, 75, 20, 17, sx * 58, sz * 122, { roof: 'mansard', roofH: 7 });
      sub(kit, sx * 104, 0, sz * 100, Math.atan2(sx, sz) + Math.PI / 2, () => wing(kit, lite, 40, 20, 17, 0, 0, { roof: 'mansard', roofH: 7 }));
    }
  }
  // Louis XIV on horseback (1699), toppled in August 1792; Napoleon's column (1810), toppled by the Commune (16 May 1871), set up again in 1875
  s.life({ from: 1699, rise: 0.5, to: 1792.6, fall: 0.05 });
  box(kit, FLOOD, P.lime, 6, 7, 9);
  box(kit, 'metal', P.bronze, 2.5, 5, 6, 0, 7, 0);
  for (const [from, to] of [[1810, 1871.37], [1875.2, NOW]] as [number, number][]) {
    s.life({ from, rise: from < 1850 ? 4 : 1, to, fall: 0.02 });
    box(kit, FLOOD, P.lime, 6, 6.5, 6);
    drum(kit, 'metal', P.bronze, 1.8, 32, 0, 6.5, 0, 12);
    box(kit, 'metal', P.bronze, 4.2, 1.5, 4.2, 0, 38.5, 0);
    drum(kit, 'metal', P.bronze, 1.2, 1.5, 0, 40, 0, 10);
    box(kit, 'metal', P.bronze, 0.8, 2.6, 0.8, 0, 41.5, 0);
  }
}

export function concorde({ kit, lite }: Ctx): void {
  // Gabriel's twin palaces on the north side (1757-1775): the Hôtel de la Marine and the Hôtel de Crillon
  for (const [lon, lat] of [[2.321227, 48.86715], [2.323067, 48.866557]] as [number, number][]) {
    const s = new Site(kit, lon, lat, 206);
    s.life({ from: 1772, rise: 15 });
    wing(kit, lite, 90, 30, 22, 0, 15, { roof: 'flat', rows: 3 });
    if (!lite) windows(kit, { axis: 'x', at: 0, dir: -1, from: -45, to: 45 }, { y0: 0.2, pitch: 0, rows: 1, bay: 5, w: 3.4, h: 5, top: 'round', color: P.dark, mat: 'stone' });
    colonnade(kit, FLOOD, P.lime, 12, -27, 27, -1.2, 7.5, 12, 0.6, lite ? 6 : 8);
    for (const sx of [-1, 1]) {
      box(kit, FLOOD, P.lime, 12, 23, 2.4, sx * 37, 0, -1);
      roof(kit, FLOOD, P.lime, 12, 2.4, 3, sx * 37, 23, -1);
    }
  }
  // Louis XV's statue (1763), pulled down in 1792; the obelisk of Luxor (1836), its pyramidion gilded in 1998
  const o = new Site(kit, 2.321131, 48.865476, 26);
  o.life({ from: 1763, rise: 0.5, to: 1792.6, fall: 0.05 });
  box(kit, FLOOD, P.lime, 6, 6, 9);
  box(kit, 'metal', P.bronze, 2.4, 5, 6, 0, 6, 0);
  o.life({ from: 1836.8, rise: 0.4 });
  box(kit, 'stone', P.granite, 4.4, 9.5, 4.4);
  frustum(kit, 'stone', P.granite, 2.45, 2.45, 1.6, 1.6, 20.6, 0, 9.5, 0, false);
  spire(kit, 'stone', P.granite, 1.13, 2, 0, 30.1, 0, 4);
  o.life({ from: 1998.3, rise: 0.1 }, 30);
  spire(kit, 'metal', P.gold, 1.16, 2.06, 0, 30.08, 0, 4);
}

export function versailles({ kit, lite }: Ctx): void {
  // -z west, to the gardens; +x north
  const s = new Site(kit, 2.121155, 48.80458, 293);
  // Louis XIII's brick and stone hunting château round the Marble Court (1623-1634)
  s.life({ from: 1631, rise: 8 });
  for (const sx of [-1, 1]) wing(kit, lite, 12, 52, 15, sx * 21, 34, { roof: 'steep', roofH: 8, mat: 'plaster', col: P.brick });
  wing(kit, lite, 54, 12, 15, 0, 6, { roof: 'steep', roofH: 8, mat: 'plaster', col: P.brick });
  // Le Vau's envelope and the Hall of Mirrors (1668-1684), the South (1682) and North (1689) wings
  s.life({ from: 1684, rise: 16 });
  wing(kit, lite, 100, 40, 21, 0, -20, { roof: 'flat', rows: 3 });
  s.life({ from: 1682, rise: 4 });
  wing(kit, lite, 170, 30, 19, -135, -22, { roof: 'flat', rows: 3 });
  for (const sx of [-1, 1]) wing(kit, lite, 14, 130, 16, sx * 56, 85, { roof: 'mansard', roofH: 6 });
  s.life({ from: 1689, rise: 4 });
  wing(kit, lite, 165, 30, 19, 132, -22, { roof: 'flat', rows: 3 });
  // the Royal Chapel (1689-1710) and the Opéra (1770)
  s.life({ from: 1710, rise: 11 });
  box(kit, FLOOD, P.lime, 18, 26, 54, 70, 0, 20);
  roof(kit, SLATE, P.slate, 18.6, 54, 16, 70, 26, 20, 0, FLOOD, P.lime);
  drum(kit, FLOOD, P.lime, 9, 26, 70, 0, 47, 10, 9, Math.PI, -Math.PI / 2);
  s.life({ from: 1770, rise: 2 });
  wing(kit, lite, 22, 60, 22, 205, 10, { roof: 'hip', roofH: 7 });
  void ring;
}

// ---------------------------------------------------------------- the Opéra and the Trocadéro

export function opera({ kit, lite }: Ctx): void {
  // Garnier's opera house (1861-1875), its front (-z) on the avenue de l'Opéra
  const s = new Site(kit, 2.331707, 48.872038, 164);
  const C = P.limeWarm, G = P.verdigris;
  s.life({ from: 1867, rise: 5 });
  box(kit, FLOOD, C, 70, 32, 16, 0, 0, -66);
  if (!lite) {
    windows(kit, { axis: 'x', at: -74, dir: -1, from: -28, to: 28 }, { y0: 0.5, pitch: 0, rows: 1, bay: 8, w: 5.5, h: 7, top: 'round', color: P.dark, mat: 'stone' });
    windows(kit, { axis: 'x', at: -74, dir: -1, from: -28, to: 28 }, { y0: 11, pitch: 0, rows: 1, bay: 8, w: 4.5, h: 9, top: 'round' });
  }
  colonnade(kit, FLOOD, C, lite ? 8 : 16, -30, 30, -74.6, 10, 12, 0.6, lite ? 6 : 8);
  for (const sx of [-1, 1]) {
    box(kit, 'metal', P.gold, 3, 6, 3, sx * 32, 32, -70);
    dome(kit, SLATE, G, 5, 4, sx * 26, 32, -66, 12);
  }
  s.life({ from: 1875, rise: 13 });
  box(kit, FLOOD, C, 60, 30, 38, 0, 0, -39);
  frustum(kit, SLATE, G, 60, 38, 46, 26, 5, 0, 30, -39);
  drum(kit, FLOOD, C, 22, 34, 0, 0, 0, 24);
  dome(kit, SLATE, G, 22.6, 9, 0, 34, 0, 24);
  drum(kit, SLATE, G, 4, 4, 0, 42.5, 0, 12);
  dome(kit, 'metal', P.gold, 4.2, 3.5, 0, 46.5, 0, 12);
  box(kit, FLOOD, C, 54, 46, 40, 0, 0, 42);
  sub(kit, 0, 0, 42, Math.PI / 2, () => roof(kit, SLATE, G, 40.6, 54.6, 10, 0, 46, 0, 0, FLOOD, C));
  box(kit, 'metal', P.gold, 2, 5, 2, 0, 56, 22);
  box(kit, FLOOD, C, 70, 30, 12, 0, 0, 68);
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, C, 12, 26, 82, sx * 36, 0, 20);
    drum(kit, FLOOD, C, 12, 21, sx * 46, 0, -6, 18);
    dome(kit, SLATE, G, 12.4, 7, sx * 46, 21, -6, 18);
    if (!lite) for (const sz of [-1, 1] as const) windows(kit, { axis: 'z', at: sx * 42, dir: sx as 1 | -1, from: sz > 0 ? 10 : 25, to: sz > 0 ? 25 : 60 }, { y0: 3, pitch: 7, rows: 3, bay: 5, w: 2, h: 3.6, top: 'round' });
  }
}

export function trocadero({ kit, lite }: Ctx): void {
  // Davioud's Moorish palace for the 1878 Exposition on the Chaillot hill, facing the Seine (-z), pulled down in 1935
  const s = new Site(kit, 2.28795, 48.8624, 136);
  const life = { from: 1878.3, rise: 2, to: 1935.3, fall: 1.5 };
  s.life(life);
  drum(kit, FLOOD, P.limeWarm, 30, 30, 0, 0, 0, 28);
  drum(kit, FLOOD, P.limeWarm, 24, 8, 0, 30, 0, 24);
  dome(kit, SLATE, P.slate, 24.5, 9, 0, 38, 0, 24);
  drum(kit, FLOOD, P.limeWarm, 4, 6, 0, 46, 0, 10);
  dome(kit, SLATE, P.slate, 4.2, 4, 0, 52, 0, 10);
  if (!lite) windows(kit, { axis: 'x', at: -30, dir: -1, from: -16, to: 16 }, { y0: 4, pitch: 9, rows: 2, bay: 5.3, w: 2.6, h: 6, top: 'round' });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.limeWarm, 9, 68, 9, sx * 30, 0, 14);
    box(kit, FLOOD, P.limeWarm, 10.5, 3, 10.5, sx * 30, 62, 14);
    drum(kit, FLOOD, P.limeWarm, 3, 6, sx * 30, 68, 14, 8);
    spire(kit, SLATE, P.slate, 3.4, 8, sx * 30, 74, 14, 8);
    // the curved galleries round the gardens, down the slope
    const R = 165;
    for (let k = 0; k < 8; k++) {
      const a0 = 0.2 + k * 0.105, a1 = a0 + 0.105;
      const x0 = sx * R * Math.sin(a0), z0 = -R + R * Math.cos(a0), x1 = sx * R * Math.sin(a1), z1 = -R + R * Math.cos(a1);
      const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2;
      const y = s.yAt(xm, zm);
      sub(kit, xm, y, zm, Math.atan2(x1 - x0, z1 - z0), () => {
        box(kit, FLOOD, P.limeWarm, 12, 14, Math.hypot(x1 - x0, z1 - z0) + 0.5, 0, -4, 0);
        roof(kit, SLATE, P.slate, 12.4, Math.hypot(x1 - x0, z1 - z0) + 0.5, 3, 0, 10, 0, 1);
      });
    }
    const a = 0.2 + 8 * 0.105;
    const px = sx * R * Math.sin(a), pz = -R + R * Math.cos(a);
    const py = s.yAt(px, pz);
    sub(kit, px, py, pz, 0, () => wing(kit, lite, 22, 22, 18, 0, 0, { roof: 'steep', roofH: 9, col: P.limeWarm }, -4));
  }
}

// ---------------------------------------------------------------- markets and halls

export function halles({ kit }: Ctx): void {
  // Baltard's iron and glass pavilions (1854-1874), pulled down in 1971-1973; -z north, +x east
  const s = new Site(kit, 2.3448, 48.8618, 23);
  const PW = 42, PD = 54, ST = 18;
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 2; j++) {
      const east = i >= 3;
      s.life({ from: east ? 1874 : 1858, rise: east ? 14 : 4, to: 1971.5, fall: 1.5 });
      const x = (i - 2) * (PW + ST), z = (j - 0.5) * (PD + ST);
      box(kit, 'plaster', P.brick, PW, 3.2, PD, x, 0, z);
      box(kit, 'glow', 0x3d4650, PW - 0.6, 7, PD - 0.6, x, 3.2, z);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(kit, 'metal', P.iron, 0.6, 10.5, 0.6, x + (sx * PW) / 2, 0, z + (sz * PD) / 2);
      hipRoof(kit, SLATE, P.zinc, PW + 3, PD + 3, 4.5, x, 10.2, z);
      box(kit, 'glow', 0x3d4650, PW * 0.5, 2.6, PD * 0.6, x, 13, z);
      hipRoof(kit, SLATE, P.zinc, PW * 0.5 + 2, PD * 0.6 + 2, 2.5, x, 15.6, z);
      // the covered streets between the pavilions
      if (i < 4) box(kit, SLATE, P.zinc, ST, 0.5, PD, x + (PW + ST) / 2, 12, z);
    }
  s.life({ from: 1874, rise: 14, to: 1971.5, fall: 1.5 });
  box(kit, SLATE, P.zinc, 5 * PW + 4 * ST, 0.5, ST, 0, 12, 0);
  // the Halle aux blés (1767), its wooden dome (1783, burned 1802), its iron dome (1813); the Bourse de commerce from 1889
  const b = new Site(kit, 2.34285, 48.86285, 23);
  b.life({ from: 1767, rise: 4 });
  drum(kit, FLOOD, P.lime, 30, 15, 0, 0, 0, 32);
  b.life({ from: 1783, rise: 1, to: 1802.8, fall: 0.15, burn: 1 }, 15);
  dome(kit, 'wood', 0x6d5a44, 21, 14, 0, 15, 0, 24);
  b.life({ from: 1813, rise: 2 }, 15);
  dome(kit, SLATE, 0x8a7a5a, 21, 14, 0, 15, 0, 24);
  drum(kit, 'glow', 0x3d4650, 6, 2, 0, 28.5, 0, 12);
  // the Medici column (1575), the astrologer's tower of Catherine de' Medici's palace
  b.life({ from: 1575, rise: 1 });
  drum(kit, FLOOD, P.limeOld, 1.6, 31, 24, 0, 20, 12);
}

/** A station: a stone front with a glazed lunette and pavilions (-z), and the iron train shed behind it (+z). */
function station(kit: Kit, lite: boolean, front: number, h: number, span: number, rise: number, len: number, sheds = 1): void {
  wing(kit, lite, front, 14, h * 0.62, 0, 0, { roof: 'mansard', roofH: 4 });
  for (const sx of [-1, 1]) wing(kit, lite, 18, 16, h * 0.8, (sx * (front - 18)) / 2, 0, { roof: 'steep', roofH: 6 });
  box(kit, FLOOD, P.lime, span * 0.9, h, 12, 0, 0, 0);
  lunette(kit, 'glow', P.glass, span * 0.65, h * 0.45, 0, h * 0.35, -6.2, -1);
  roof(kit, FLOOD, P.lime, span * 0.9, 12, h * 0.18, 0, h, 0);
  const off = (front * 0.8) / sheds;
  for (let k = 0; k < sheds; k++) {
    const x = sheds === 1 ? 0 : -front * 0.4 + off * (k + 0.5);
    vault(kit, 'glow', 0x4a5560, span, rise, len, x, h * 0.55, 7 + len / 2, lite ? 8 : 12);
    for (const sx of [-1, 1]) box(kit, 'plaster', P.limeOld, 1.2, h * 0.55, len, x + (sx * span) / 2, 0, 7 + len / 2);
  }
}

export function stations({ kit, lite }: Ctx): void {
  const all: [number, number, number, number, number, number, number, number, number, number][] = [
    // lon, lat, heading (the front's direction), from, rise, front width, height, shed span, rise, length
    [2.35565, 48.87998, 190, 1865, 4, 180, 38, 72, 30, 200], // Gare du Nord
    [2.35908, 48.87612, 190, 1850, 3, 120, 30, 30, 20, 190], // Gare de l'Est
    [2.32468, 48.87628, 161, 1889, 4, 140, 26, 40, 16, 220], // Gare Saint-Lazare
    [2.36478, 48.84295, 315, 1867, 5, 90, 24, 51, 20, 280], // Gare d'Austerlitz
  ];
  for (const [lon, lat, hd, from, rise, front, h, span, r, len] of all) {
    const s = new Site(kit, lon, lat, hd);
    s.life({ from, rise });
    station(kit, lite, front, h, span, r, len, front > 150 ? 2 : 1);
  }
  // the old Gare Montparnasse (1852), where a train ran through the front in 1895; pulled down in 1969
  const m = new Site(kit, 2.3238, 48.8442, 30);
  m.life({ from: 1852, rise: 4, to: 1969, fall: 1 });
  station(kit, lite, 90, 26, 40, 16, 160);
}

export function galerieDesMachines({ kit, lite }: Ctx): void {
  // Dutert and Contamin's hall for the 1889 Exposition: 420 m by 115 m under one span, 43 m high; demolished in 1910
  const s = new Site(kit, 2.30165, 48.85349, 46);
  s.life({ from: 1888.95, rise: 1.3, to: 1910, fall: 0.6 });
  sub(kit, 0, 0, 0, 0, () => vault(kit, 'glow', 0x55606a, 115, 43.5, 420, 0, 0, 0, lite ? 10 : 16));
  for (const sz of [-1, 1] as const) lunette(kit, 'glow', 0x55606a, 115, 43.5, 0, 0, sz * 210, sz, lite ? 8 : 14);
  if (!lite)
    for (let z = -200; z <= 200; z += 21.5)
      for (let k = 0; k < 10; k++) {
        const a0 = Math.PI * (k / 10), a1 = Math.PI * ((k + 1) / 10);
        kit.beam('metal', P.iron, new Vector3(Math.cos(a0) * 58, Math.sin(a0) * 44, z), new Vector3(Math.cos(a1) * 58, Math.sin(a1) * 44, z), 1.0, 1.4);
      }
  for (const sx of [-1, 1]) {
    box(kit, 'plaster', P.limeWarm, 14, 16, 60, sx * 65, 0, 0);
    roof(kit, SLATE, P.zinc, 14.4, 60, 4, sx * 65, 16, 0, 1);
  }
  void arched;
}

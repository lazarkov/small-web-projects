import { Vector3 } from 'three';

import type { XZ } from '../../city/layers/old-kit';
import { toXZ } from '../../city/geo';
import { groundAt } from '../../city/ground';
import { FLOOD, P, SLATE, arched, bowl, box, bridge, colonnade, densify, dome, drum, every, houseRow, lineWall, recess, ring, roof, roundTower, spire, sub, vault, windows } from './landmarks-early-parts';
import { NOW, Site, type Ctx } from './landmarks-early-site';

/**
 * Roman Lutetia, the walls and forts, the triumphal arches and columns, the
 * old bridges, the windmills of Montmartre: Paris before 1900 in stone.
 * Walls run along their real lines on the ground ([lon, lat] below, from
 * the historical plans; the Farmers-General and Thiers walls along the
 * boulevards and the périphérique that replaced them).
 */

type LL = [number, number];
const xz = (pts: LL[]): XZ[] => pts.map(([lon, lat]) => toXZ(lon, lat));
const rnd = (seed: number) => {
  let a = seed >>> 0;
  return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
};

// ---------------------------------------------------------------- the lines

/** The Gallo-Roman wall round the Île de la Cité (late 3rd century). */
const ISLAND: LL[] = [[2.3429, 48.8563], [2.3462, 48.8569], [2.3492, 48.8561], [2.352, 48.8546], [2.3532, 48.8532], [2.3512, 48.8522], [2.3472, 48.8528], [2.3445, 48.8543]];
/** Philippe Auguste's wall (1190-1215): the Right Bank from the Louvre to the Tour Barbeau, the Left Bank from La Tournelle to the Tour de Nesle. */
const PA_RIGHT: LL[] = [[2.3381, 48.8594], [2.3393, 48.8611], [2.3405, 48.862], [2.3423, 48.8632], [2.3441, 48.8643], [2.3462, 48.8647], [2.3478, 48.8643], [2.3497, 48.864], [2.353, 48.8628], [2.3555, 48.8618], [2.3577, 48.8607], [2.3598, 48.8586], [2.3612, 48.8565], [2.362, 48.8548], [2.3614, 48.8538], [2.3608, 48.8527]];
const PA_LEFT: LL[] = [[2.3545, 48.8506], [2.3527, 48.8489], [2.3515, 48.8476], [2.3499, 48.8463], [2.3482, 48.8457], [2.3463, 48.8462], [2.3446, 48.8469], [2.3428, 48.8476], [2.3412, 48.8484], [2.34, 48.8499], [2.3393, 48.8519], [2.3392, 48.8531], [2.338, 48.8545], [2.3375, 48.856], [2.3373, 48.8573]];
/** Its gates: Saint-Honoré, Montmartre, Saint-Denis, Saint-Martin, Barbette, Baudoyer; Saint-Victor, Bordelles, Saint-Jacques, Saint-Michel, Saint-Germain, Buci. */
const PA_GATES: LL[] = [[2.3405, 48.862], [2.3446, 48.8644], [2.3497, 48.864], [2.353, 48.8628], [2.3577, 48.8607], [2.362, 48.8548], [2.3515, 48.8476], [2.3482, 48.8457], [2.3446, 48.8469], [2.3412, 48.8484], [2.3393, 48.8519], [2.338, 48.8545]];
/** Charles V's wall (1356-1383) round the Right Bank, from the Célestins by the Bastille to the Tour du Bois below the Louvre. */
const CV: LL[] = [[2.3633, 48.8503], [2.3662, 48.8519], [2.3678, 48.8538], [2.3676, 48.857], [2.3668, 48.8607], [2.366, 48.8638], [2.3641, 48.8668], [2.3598, 48.8682], [2.3552, 48.8691], [2.3521, 48.8697], [2.3478, 48.8688], [2.3432, 48.8675], [2.3405, 48.8657], [2.3378, 48.8638], [2.3355, 48.8618], [2.3335, 48.8601]];
const CV_GATES: LL[] = [[2.3678, 48.8545], [2.3641, 48.8668], [2.3552, 48.8691], [2.3521, 48.8697], [2.3432, 48.8675], [2.3366, 48.8628]];
/** The Farmers-General customs wall (1784-1791) along the line of today's boulevards (and the Métro's lines 2 and 6). */
const FG: LL[] = [[2.295, 48.8738], [2.3091, 48.8796], [2.3155, 48.8813], [2.3215, 48.8825], [2.3275, 48.8836], [2.3324, 48.8837], [2.3374, 48.8822], [2.3442, 48.8829], [2.3497, 48.8838], [2.36, 48.8844], [2.3695, 48.8838], [2.3707, 48.8778], [2.3765, 48.8722], [2.3834, 48.8663], [2.3873, 48.8627], [2.3905, 48.8582], [2.3945, 48.8518], [2.3962, 48.8484], [2.4008, 48.8445], [2.3985, 48.8398], [2.3885, 48.8382], [2.382, 48.8372], [2.3776, 48.8355], [2.3727, 48.8338], [2.368, 48.8348], [2.3628, 48.8332], [2.3555, 48.831], [2.3505, 48.8297], [2.3435, 48.8312], [2.3373, 48.8329], [2.3324, 48.8338], [2.3305, 48.8392], [2.3245, 48.8408], [2.3128, 48.8425], [2.3096, 48.8457], [2.3029, 48.8475], [2.2985, 48.8496], [2.2934, 48.8504], [2.2894, 48.8538], [2.2865, 48.858], [2.2874, 48.8631], [2.2901, 48.8668], [2.2933, 48.8715]];
/** The Thiers fortifications (1841-1844): 33 km of bastioned rampart, about 120 m inside today's périphérique. */
const THIERS: LL[] = [[2.35323,48.89996],[2.35617,48.89978],[2.35915,48.89975],[2.36847,48.89985],[2.37156,48.89954],[2.37789,48.89887],[2.38206,48.89969],[2.38577,48.89961],[2.3892,48.89904],[2.39197,48.89774],[2.39288,48.89482],[2.3943,48.89258],[2.39592,48.88503],[2.3976,48.8835],[2.40117,48.88055],[2.40458,48.87974],[2.4066,48.87825],[2.4076,48.87638],[2.40878,48.87458],[2.41032,48.87289],[2.41144,48.87107],[2.41193,48.86912],[2.41145,48.86507],[2.41207,48.86322],[2.41244,48.85943],[2.41217,48.85566],[2.41253,48.85376],[2.41366,48.85178],[2.41342,48.84984],[2.41304,48.84792],[2.41252,48.846],[2.41211,48.84405],[2.41152,48.83999],[2.41085,48.83799],[2.41013,48.83597],[2.40702,48.83479],[2.40464,48.83344],[2.4024,48.83209],[2.40024,48.83074],[2.3978,48.82959],[2.39454,48.829],[2.39124,48.82858],[2.38875,48.82775],[2.38636,48.8269],[2.38404,48.82604],[2.38193,48.82503],[2.37804,48.82258],[2.37574,48.8217],[2.36613,48.81851],[2.36375,48.81744],[2.36107,48.81703],[2.35541,48.8179],[2.35263,48.81913],[2.35008,48.81892],[2.34747,48.81762],[2.33679,48.81787],[2.33453,48.8192],[2.33205,48.81978],[2.32956,48.82029],[2.32715,48.82097],[2.32464,48.82148],[2.32208,48.82199],[2.31681,48.82299],[2.31444,48.82386],[2.30584,48.82558],[2.30002,48.82717],[2.29348,48.8288],[2.28714,48.83102],[2.28087,48.83375],[2.27646,48.83491],[2.27364,48.8367],[2.26161,48.83646],[2.25685,48.83837],[2.25614,48.84119],[2.25671,48.84415],[2.25649,48.84695],[2.25494,48.84962],[2.25516,48.85243],[2.25722,48.85524],[2.26297,48.85787],[2.26553,48.86031],[2.26709,48.86268],[2.2695,48.86489],[2.27122,48.86709],[2.27287,48.86923],[2.27481,48.87127],[2.27657,48.87328],[2.27909,48.87506],[2.28122,48.87686],[2.28303,48.87872],[2.28409,48.88084],[2.28566,48.88279],[2.28803,48.88439],[2.29061,48.88585],[2.29355,48.88705],[2.2969,48.88791],[2.30167,48.89064],[2.30397,48.89205],[2.30636,48.8934],[2.30878,48.89474],[2.31425,48.8968],[2.32286,48.89929],[2.34439,48.89981]];

// ---------------------------------------------------------------- Roman Lutetia

export function lutetia({ kit, lite }: Ctx): void {
  // the forum on the Montagne Sainte-Geneviève (rue Soufflot): porticoes, the temple at the west end, the basilica at the east
  const f = new Site(kit, 2.3437, 48.8466, 107);
  f.life({ from: 60, rise: 40, to: 280, fall: 60 });
  for (const sx of [-1, 1]) {
    box(kit, 'stone', P.roman, 10, 7, 150, sx * 39.5, 0, -4);
    roof(kit, 'tile', P.terracotta, 10.6, 150, 2.8, sx * 39.5, 7, -4, 0, 'stone', P.roman);
  }
  box(kit, 'stone', P.roman, 89, 14, 20, 0, 0, -79);
  roof(kit, 'tile', P.terracotta, 89.6, 20.6, 5, 0, 14, -79, 0.3);
  box(kit, 'stone', P.roman, 22, 3, 30, 0, 0, 72);
  box(kit, 'stone', P.roman, 14, 12, 20, 0, 3, 75);
  colonnade(kit, 'stone', P.roman, 6, -9, 9, 62, 3, 10, 0.55, lite ? 6 : 8);
  roof(kit, 'tile', P.terracotta, 20, 30, 5, 0, 13, 72, 0, 'stone', P.roman);
  // the baths (c. 200; the frigidarium's vault still stands in the Musée de Cluny)
  const b = new Site(kit, 2.34372, 48.85045, 120);
  b.life({ from: 210, rise: 20, to: 300, fall: 80 });
  box(kit, 'stone', P.roman, 20, 12, 16, 0, 0, -25);
  vault(kit, 'tile', P.terracotta, 20, 4, 16, 0, 12, -25, 8);
  for (const [x, z, w, d, h] of [[-22, 0, 14, 12, 9], [22, 0, 14, 12, 9], [0, 30, 40, 18, 7], [-22, -28, 16, 18, 10], [22, -28, 16, 18, 10]]) {
    box(kit, 'stone', P.roman, w, h, d, x, 0, z);
    roof(kit, 'tile', P.terracotta, w + 0.6, d + 0.6, 3, x, h, z, 0.5);
  }
  b.life({ from: 210, rise: 20 });
  box(kit, 'stone', P.roman, 21, 13, 11.5);
  vault(kit, 'stone', P.roman, 21, 4.5, 11.5, 0, 13, 0, 8);
  // the Hôtel de Cluny (1485-1510), the abbots' town house built against the ruins
  const c = new Site(kit, 2.34385, 48.85075, 120);
  c.life({ from: 1500, rise: 15 });
  box(kit, FLOOD, P.limeOld, 38, 11, 11, 0, 0, 0);
  roof(kit, SLATE, P.slate, 11.6, 38.6, 8, 0, 11, 0, 0.2);
  box(kit, FLOOD, P.limeOld, 10, 11, 22, 19, 0, 14);
  roof(kit, SLATE, P.slate, 10.6, 22.6, 7, 19, 11, 14, 0.2);
  drum(kit, FLOOD, P.limeOld, 2.6, 17, 6, 0, 6, 8);
  spire(kit, SLATE, P.slate, 2.9, 5, 6, 17, 6, 8);
  // the arena (1st century), quarried for the walls after 280, found again in 1869 and partly rebuilt
  const a = new Site(kit, 2.35293, 48.84508, 170);
  a.life({ from: 90, rise: 20, to: 280, fall: 150 });
  bowl(kit, 'stone', P.roman, 26, 23, 2, 62, 50, 15, lite ? 20 : 32);
  drum(kit, 'stone', P.roman, 1, 15, 0, 0, 0, lite ? 20 : 32);
  box(kit, 'stone', P.roman, 6, 15, 40, -44, 0, 0);
  a.life({ from: 90, rise: 20 });
  bowl(kit, 'earth', 0xb9a888, 26, 23, 0.1, 27, 24, 0.15, 24);
  a.life({ from: 1916, rise: 46 });
  bowl(kit, 'stone', P.roman, 26, 23, 1.2, 40, 35, 6, lite ? 16 : 28);
  // the arena's outer wall (stretched to the ellipse)
  a.life({ from: 90, rise: 20, to: 280, fall: 150 });
  for (let k = 0; k < (lite ? 20 : 32); k++) {
    const t0 = (k / (lite ? 20 : 32)) * Math.PI * 2, t1 = ((k + 1) / (lite ? 20 : 32)) * Math.PI * 2;
    const x0 = Math.cos(t0) * 63, z0 = Math.sin(t0) * 51, x1 = Math.cos(t1) * 63, z1 = Math.sin(t1) * 51;
    sub(kit, (x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), () => box(kit, 'stone', P.roman, 2, 15, Math.hypot(x1 - x0, z1 - z0) + 0.4));
  }
  // the island's wall, raised against the raids of the 270s
  kit.world();
  kit.piece({ from: 300, rise: 20, to: 1150, fall: 150 }, 0);
  lineWall(kit, xz(ISLAND), { h: 8, thick: 2.6, closed: true, color: P.roman });
}

// ---------------------------------------------------------------- the walls

function towersAlong(kit: Ctx['kit'], line: XZ[], step: number, r: number, h: number, closed: boolean, roofH = 0, square = false): void {
  for (const { at, dir } of every(line, step, closed)) {
    const [x, z] = at;
    const g = groundAt(x, z);
    kit.place(x, g, z, (dir * 180) / Math.PI);
    if (square) box(kit, 'stone', P.limeOld, r * 2, h, r * 2);
    else roundTower(kit, 'stone', P.limeOld, r, h, 0, -1, 0, roofH, P.slate, 10);
  }
}

export function walls({ kit, lite }: Ctx): void {
  // Philippe Auguste's: stone, about 9 m high, with a round tower every 70 m
  for (const [line, from, to] of [[PA_RIGHT, 1200, 1535], [PA_LEFT, 1215, 1640]] as [LL[], number, number][]) {
    kit.world();
    kit.piece({ from, rise: from === 1200 ? 10 : 15, to, fall: to === 1535 ? 140 : 60 }, 0);
    const w = xz(line);
    lineWall(kit, w, { h: 9, thick: 3, color: P.limeOld });
    kit.piece({ from, rise: 12, to, fall: to === 1535 ? 140 : 60 }, 0);
    towersAlong(kit, w, lite ? 14 : 7, 3, 12, false);
  }
  for (const [lon, lat] of PA_GATES) {
    const [x, z] = toXZ(lon, lat);
    kit.place(x, groundAt(x, z), z, 0);
    kit.piece({ from: 1210, rise: 10, to: lat > 48.858 ? 1535 : 1640, fall: 40 }, groundAt(x, z));
    box(kit, 'stone', P.limeOld, 12, 15, 10);
    roof(kit, SLATE, P.slate, 12.4, 10.4, 6, 0, 15, 0, 0.4);
  }
  // the Tour de Nesle on the Left Bank's river end (pulled down 1665), the Tour Barbeau, and what is left: rue des Jardins-Saint-Paul
  const n = new Site(kit, 2.3373, 48.8575, 0);
  n.life({ from: 1210, rise: 8, to: 1665, fall: 0.5 });
  roundTower(kit, 'stone', P.limeOld, 5, 25, 0, 0, 0, 9, P.slate, 14);
  drum(kit, 'stone', P.limeOld, 2, 31, 4.5, 0, 2, 8);
  const tb = new Site(kit, 2.3608, 48.8527, 0);
  tb.life({ from: 1200, rise: 8, to: 1630, fall: 2 });
  roundTower(kit, 'stone', P.limeOld, 4.5, 18, 0, 0, 0, 8);
  kit.world();
  kit.piece({ from: 1200, rise: 10 }, 0);
  const keep = xz([[2.36108, 48.85418], [2.36142, 48.85376], [2.36163, 48.8535]]);
  lineWall(kit, keep, { h: 8, thick: 3, color: P.limeOld });
  towersAlong(kit, keep, 4.5, 3, 10, false);
  // the Tour Jean-sans-Peur (1409-1411), the Duke of Burgundy's tower on the wall
  const j = new Site(kit, 2.34783, 48.86423, 20);
  j.life({ from: 1411, rise: 2 });
  box(kit, 'stone', P.limeOld, 9, 21, 9);
  roof(kit, SLATE, P.slate, 9.4, 9.4, 6, 0, 21, 0, 1);

  // Charles V's: a moat, an earth rampart and a wall with square towers; pulled down from 1670 for the Grands Boulevards
  kit.world();
  kit.piece({ from: 1383, rise: 27, to: 1670, fall: 18 }, 0);
  const cv = xz(CV);
  lineWall(kit, cv, { h: 8, thick: 4, color: P.limeOld, top: P.grass, batter: 2 });
  towersAlong(kit, cv, lite ? 24 : 12, 4, 12, false, 0, true);
  for (const [lon, lat] of CV_GATES) {
    const [x, z] = toXZ(lon, lat);
    kit.place(x, groundAt(x, z), z, 0);
    kit.piece({ from: 1383, rise: 15, to: 1670, fall: 10 }, groundAt(x, z));
    box(kit, 'stone', P.limeOld, 16, 16, 12);
    for (const sx of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 3.6, 20, sx * 7, 0, 6, 7, P.slate, 10);
  }

  // the Farmers-General customs wall (1784-1791): 3.3 m, its 54 tollhouses by Ledoux; pulled down when Paris annexed its suburbs in 1860
  kit.world();
  kit.piece({ from: 1789, rise: 5, to: 1860, fall: 1 }, 0);
  lineWall(kit, xz(FG), { h: 3.3, thick: 1, closed: true, color: P.lime, step: 4 });
  // four tollhouses that still stand: the Rotonde de la Villette, the columns of the Trône, the Barrière d'Enfer, the Rotonde de Monceau
  const v = new Site(kit, 2.369543, 48.883462, 53);
  v.life({ from: 1788, rise: 4 });
  box(kit, FLOOD, P.lime, 26, 9, 26);
  for (let k = 0; k < 4; k++) sub(kit, 0, 0, 0, (k * Math.PI) / 2, () => colonnade(kit, FLOOD, P.lime, 4, -6, 6, 14, 0, 7.5, 0.6, 8));
  drum(kit, FLOOD, P.lime, 11, 8, 0, 9, 0, 20);
  if (!lite) ring(kit, FLOOD, P.lime, 20, 11.5, 9, 6, 0.4);
  dome(kit, SLATE, P.zinc, 11.6, 3, 0, 17, 0, 20);
  const t = new Site(kit, 2.3962, 48.8484, 100);
  t.life({ from: 1788, rise: 3 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.lime, 9, 7, 9, sx * 32, 0, 0);
    drum(kit, FLOOD, P.lime, 2, 21, sx * 32, 7, 0, 12);
    box(kit, 'metal', P.bronze, 1.6, 3, 1.6, sx * 32, 28, 0);
  }
  const e = new Site(kit, 2.3324, 48.8338, 160);
  e.life({ from: 1787, rise: 3 });
  for (const sx of [-1, 1]) {
    box(kit, FLOOD, P.lime, 12, 9, 16, sx * 22, 0, 0);
    roof(kit, SLATE, P.zinc, 12.4, 16.4, 3, sx * 22, 9, 0, 1);
  }
  const m = new Site(kit, 2.30915, 48.87965, 0);
  m.life({ from: 1788, rise: 3 });
  drum(kit, FLOOD, P.lime, 7, 9, 0, 0, 0, 16);
  if (!lite) ring(kit, FLOOD, P.lime, 16, 8, 0, 8, 0.45);
  dome(kit, SLATE, P.zinc, 7.6, 4, 0, 9, 0, 16);

  // the Thiers fortifications (1841-1844): a bastioned rampart all round, 94 bastions; pulled down 1919-1929
  thiers(kit, lite);
}

/** The bastioned trace of the Thiers wall: its curtain with a bastion every ~350 m, a grassed rampart and the glacis outside. */
function thiers(kit: Ctx['kit'], lite: boolean): void {
  const ring0 = densify(xz(THIERS), 1, true);
  // smooth the sampled line, then resample every 350 m
  const sm: XZ[] = ring0.map((_, i) => {
    let x = 0, z = 0;
    for (let k = -6; k <= 6; k++) {
      const p = ring0[(i + k + ring0.length) % ring0.length];
      x += p[0];
      z += p[1];
    }
    return [x / 13, z / 13];
  });
  const pts = every(sm, 35, true, 0).map((p) => p.at);
  let cx = 0, cz = 0;
  for (const [x, z] of pts) {
    cx += x / pts.length;
    cz += z / pts.length;
  }
  const out = (p: XZ, d: number): XZ => {
    const l = Math.hypot(p[0] - cx, p[1] - cz) || 1;
    return [p[0] + ((p[0] - cx) / l) * d, p[1] + ((p[1] - cz) / l) * d];
  };
  const trace: XZ[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const L = (u: number): XZ => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    trace.push(a, L(0.32), out(L(0.36), 1.6), out(L(0.5), 5.5), out(L(0.64), 1.6), L(0.68));
  }
  kit.world();
  kit.piece({ from: 1844, rise: 3, to: 1919.5, fall: 10 }, 0);
  lineWall(kit, trace, { h: 10, thick: 8, closed: true, color: 0xb8b0a0, top: P.grass, batter: 1.5, step: 6 });
  if (!lite) lineWall(kit, pts.map((p) => out(p, 9)), { h: 2.5, thick: 50, closed: true, mat: 'earth', color: P.grass, top: P.grass, batter: 20, step: 8 });
}

// ---------------------------------------------------------------- forts and towers

export function bastille({ kit, lite }: Ctx): void {
  // the Bastille (1370-1383): eight towers 24 m high joined by walls as high; stormed on 14 July 1789 and pulled down over the following months
  const s = new Site(kit, 2.3681, 48.85305, 340);
  s.life({ from: 1383, rise: 13, to: 1789.54, fall: 0.5 });
  const W = 34, L = 66;
  for (const sx of [-1, 1]) box(kit, 'stone', P.limeOld, 3, 24, L - 8, (sx * (W - 3)) / 2, 0, 0);
  for (const sz of [-1, 1]) box(kit, 'stone', P.limeOld, W - 8, 24, 3, 0, 0, (sz * (L - 3)) / 2);
  for (const sx of [-1, 1]) for (const z of [-L / 2 + 3, -11, 11, L / 2 - 3]) roundTower(kit, 'stone', P.limeOld, 5.6, 24, (sx * (W - 3)) / 2, 0, z, Math.abs(z) > 20 ? 0 : 0, P.slate, 14);
  for (const sx of [-1, 1]) for (const z of [-L / 2 + 3, L / 2 - 3]) {
    drum(kit, 'stone', P.limeOld, 1.6, 4, (sx * (W - 3)) / 2, 24, z, 8);
    spire(kit, SLATE, P.slate, 1.8, 3, (sx * (W - 3)) / 2, 28, z, 8);
  }
  box(kit, 'earth', 0x6b6550, W + 30, 0.3, L + 30, 0, -0.5, 0);
  if (!lite) box(kit, 'stone', P.limeOld, 22, 8, 10, 0, 0, L / 2 + 10);
}

export function chatelet({ kit }: Ctx): void {
  // the Grand Châtelet (c. 1130), the fortified gate at the north end of the Pont au Change; pulled down in 1802-1810
  const s = new Site(kit, 2.34728, 48.85775, 22);
  s.life({ from: 1130, rise: 10, to: 1802, fall: 0.8 });
  box(kit, 'stone', P.limeOld, 32, 18, 26);
  roof(kit, SLATE, P.slate, 32.6, 26.6, 9, 0, 18, 0, 0.3);
  for (const sx of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 5, 24, sx * 10, 0, 13, 8, P.slate, 12);
}

export function temple({ kit }: Ctx): void {
  // the Templars' great tower (1240-1265), Louis XVI's prison in 1792-1793, pulled down in 1808
  const s = new Site(kit, 2.36155, 48.86495, 0);
  s.life({ from: 1265, rise: 25, to: 1808, fall: 0.8 });
  box(kit, 'stone', P.limeOld, 14, 44, 14);
  spire(kit, SLATE, P.slate, 10.4, 12, 0, 44, 0, 4);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 2.6, 47, sx * 7, 0, sz * 7, 8, P.slate, 10);
  box(kit, 'stone', P.limeOld, 10, 28, 8, 0, 0, 11);
  roof(kit, SLATE, P.slate, 10.4, 8.4, 6, 0, 28, 11, 0.5);
  for (const sx of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 2, 30, sx * 5, 0, 15, 6, P.slate, 8);
}

export function vincennes({ kit, lite }: Ctx): void {
  // Charles V's keep (1337-1369), 52 m, the tallest in Europe, inside its own walled enclosure
  const k = new Site(kit, 2.434698, 48.842708, 8);
  k.life({ from: 1369, rise: 30 });
  box(kit, 'stone', P.limeOld, 16, 50, 16);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 2.8, 52, sx * 8, 0, sz * 8, 0);
  box(kit, 'stone', P.limeOld, 7, 6, 7, 0, 50, 0);
  roof(kit, SLATE, P.slate, 7.4, 7.4, 4, 0, 56, 0, 1);
  k.life({ from: 1372, rise: 6 });
  for (const sx of [-1, 1]) box(kit, 'stone', P.limeOld, 2.5, 15, 46, sx * 23, 0, 0);
  for (const sz of [-1, 1]) box(kit, 'stone', P.limeOld, 46, 15, 2.5, 0, 0, sz * 23);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) roundTower(kit, 'stone', P.limeOld, 3.4, 18, sx * 23, 0, sz * 23, 0);
  // the enclosure (1373-1380) and its nine towers, cut down to the walls' height in 1808 - all but the Tour du Village
  kit.world();
  kit.piece({ from: 1380, rise: 7 }, 0);
  lineWall(kit, xz([[2.435129, 48.844361], [2.437489, 48.844163], [2.436881, 48.84116], [2.434534, 48.841363]]), { h: 12, thick: 4, closed: true, color: P.limeOld });
  const towers: [number, number, number][] = [[2.435129, 48.844361, 0], [2.437489, 48.844163, 0], [2.43738, 48.843394, 0], [2.437242, 48.842639, 0], [2.437084, 48.841894, 0], [2.436881, 48.84116, 0], [2.435697, 48.841233, 0], [2.434534, 48.841363, 0], [2.436319, 48.844259, 1]];
  for (const [lon, lat, village] of towers) {
    const t = new Site(kit, lon, lat, 8);
    t.life(village ? { from: 1380, rise: 7 } : { from: 1380, rise: 7, to: 1808, fall: 2 });
    box(kit, 'stone', P.limeOld, 16, village ? 34 : 38, 13);
    roof(kit, SLATE, P.slate, 16.4, 13.4, 6, 0, village ? 34 : 38, 0, 0.5);
    if (!village) {
      t.life({ from: 1380, rise: 7 });
      box(kit, 'stone', P.limeOld, 15.6, 12.5, 12.6);
    }
  }
  // the Sainte-Chapelle de Vincennes (1379-1552) and Le Vau's pavilions for the King and the Queen (1654-1660)
  const c = new Site(kit, 2.436467, 48.842364, 91);
  c.life({ from: 1552, rise: 60 });
  box(kit, FLOOD, P.limeOld, 13, 24, 40);
  roof(kit, SLATE, P.slate, 13.6, 40.6, 12, 0, 24, 0, 0, FLOOD, P.limeOld);
  if (!lite) {
    for (const sx of [-1, 1] as const) windows(kit, { axis: 'z', at: sx * 6.5, dir: sx, from: -20, to: 20 }, { y0: 8, pitch: 0, rows: 1, bay: 5.5, w: 3.4, h: 13, top: 'point' });
  }
  for (const [lon, lat] of [[2.434791, 48.841786], [2.436805, 48.841609]] as LL[]) {
    const p = new Site(kit, lon, lat, 7);
    p.life({ from: 1658, rise: 4 });
    box(kit, FLOOD, P.lime, 24, 18, 92);
    roof(kit, SLATE, P.slate, 24.6, 92.6, 8, 0, 18, 0, 0.3);
    if (!lite) for (const sx of [-1, 1] as const) windows(kit, { axis: 'z', at: sx * 12, dir: sx, from: -46, to: 46 }, { y0: 2.5, pitch: 5, rows: 3, bay: 4, w: 1.6, h: 3 });
  }
}

// ---------------------------------------------------------------- triumphal arches and columns

export function arches({ kit, lite }: Ctx): void {
  // the Arc de Triomphe (1806-1836): 50 m, its arch 29 m high; it faces down the Champs-Élysées
  const a = new Site(kit, 2.295038, 48.873779, 295);
  a.life({ from: 1835.95, rise: 30 });
  arched(kit, FLOOD, P.lime, 45, 22, 37, [{ at: 0, span: 14.6, spring: 21.9, rise: 7.3 }], 0, 0, 0, lite ? 6 : 10);
  box(kit, FLOOD, P.lime, 45.8, 2.2, 22.8, 0, 29.5, 0);
  box(kit, FLOOD, P.lime, 46.4, 2.4, 23.4, 0, 37, 0);
  box(kit, FLOOD, P.lime, 45, 10.6, 22, 0, 39.4, 0);
  box(kit, FLOOD, P.lime, 45.6, 0.8, 22.6, 0, 49.2, 0);
  if (!lite) {
    for (const sz of [-1, 1] as const) {
      for (const sx of [-1, 1]) box(kit, FLOOD, P.limeWarm, 9, 11, 0.8, sx * 15.4, 6, sz * 11.3);
      windows(kit, { axis: 'x', at: sz * 11, dir: sz, from: -20, to: 20 }, { y0: 31.8, pitch: 0, rows: 1, bay: 5, w: 4, h: 4.2, color: P.limeDark, mat: FLOOD });
    }
    for (const sx of [-1, 1] as const) recess(kit, { axis: 'z', at: sx * 22.5, dir: sx, from: 0, to: 0 }, 0, 8.4, 0, 18.7);
  }
  // the Arc de Triomphe du Carrousel (1806-1808), the gate of the Tuileries
  const c = new Site(kit, 2.332909, 48.861727, 296);
  c.life({ from: 1808, rise: 2 });
  arched(kit, FLOOD, P.lime, 19.5, 7.3, 11.5, [{ at: 0, span: 4.4, spring: 4.6, rise: 2.2 }, { at: -6.6, span: 2.7, spring: 3.4, rise: 1.35 }, { at: 6.6, span: 2.7, spring: 3.4, rise: 1.35 }], 0, 0, 0, 6);
  box(kit, FLOOD, P.lime, 20, 3.6, 7.8, 0, 11.5, 0);
  for (const sz of [-1, 1]) colonnade(kit, 'stone', P.granite, 4, -8.4, 8.4, sz * 4.2, 0, 9.5, 0.45, 8);
  box(kit, 'metal', P.bronze, 6, 4, 3, 0, 15.1, 0);
  // the Porte Saint-Denis (1672) and the Porte Saint-Martin (1674), Louis XIV's arches on the line of the old wall
  const d = new Site(kit, 2.35249, 48.86988, 16);
  d.life({ from: 1672.5, rise: 1 });
  arched(kit, FLOOD, P.limeOld, 25, 5, 22, [{ at: 0, span: 8, spring: 11, rise: 4 }], 0, 0, 0, 8);
  box(kit, FLOOD, P.limeOld, 25.6, 2.7, 5.6, 0, 22, 0);
  const m = new Site(kit, 2.35385, 48.86905, 13);
  m.life({ from: 1674.5, rise: 1 });
  arched(kit, FLOOD, P.limeOld, 18, 4.5, 16, [{ at: 0, span: 4.9, spring: 6.5, rise: 2.45 }, { at: -6, span: 2.4, spring: 3.5, rise: 1.2 }, { at: 6, span: 2.4, spring: 3.5, rise: 1.2 }], 0, 0, 0, 6);
  box(kit, FLOOD, P.limeOld, 18.6, 1.6, 5.1, 0, 16, 0);
  // the July Column (1835-1840) on the site of the Bastille, for the dead of the 1830 revolution
  const j = new Site(kit, 2.369139, 48.853166, 0);
  j.life({ from: 1840.3, rise: 5 });
  drum(kit, FLOOD, P.lime, 9, 3, 0, 0, 0, 24);
  box(kit, FLOOD, P.white, 10, 8, 10, 0, 3, 0);
  drum(kit, 'metal', P.bronze, 2, 30, 0, 11, 0, 14);
  box(kit, 'metal', P.bronze, 4.6, 1.6, 4.6, 0, 41, 0);
  drum(kit, 'metal', P.bronze, 1.4, 3, 0, 42.6, 0, 10);
  dome(kit, 'metal', P.gold, 1.4, 1.2, 0, 45.6, 0, 10);
  box(kit, 'metal', P.gold, 0.8, 3.5, 0.8, 0, 46.6, 0);
}

// ---------------------------------------------------------------- bridges

export function bridges({ kit, lite }: Ctx): void {
  const r = rnd(42);
  // the Pont Neuf (1578-1607): across both arms at the island's tip, its half-moon balconies over every pier
  const n = new Site(kit, 2.341915, 48.857777, 27);
  n.life({ from: 1607, rise: 29 });
  bridge(kit, { L: 150, W: 20.5, arches: 7, yEnd: 1, yMid: 4, yFoot: -2.5, lunes: true });
  const sa = new Site(kit, 2.340841, 48.856526, 38);
  sa.life({ from: 1607, rise: 29 });
  bridge(kit, { L: 78, W: 20, arches: 5, yEnd: 1, yMid: 3.2, yFoot: -2.5, lunes: true });
  // Henry IV on horseback at the island's tip (1618; melted down in 1792; cast again in 1818)
  const h = new Site(kit, 2.34085, 48.85715, 300);
  for (const [from, to] of [[1618, 1792.7], [1818.6, NOW]]) {
    h.life({ from, rise: 0.5, to, fall: 0.05 });
    box(kit, FLOOD, P.limeOld, 4, 5, 6, 0, 1, 0);
    box(kit, 'metal', P.bronze, 1.8, 4, 4.2, 0, 6, 0);
  }
  // bridges lined with houses: the Pont Notre-Dame (1507), the Pont au Change (1647), the Pont Saint-Michel (1387), the Pont Marie (1635); their houses cleared in 1786-1808
  const lined: [number, number, number, number, number, number, number, number][] = [
    // lon, lat, heading, length, width, arches, from, houses gone
    [2.348612, 48.85617, 21, 105, 23, 5, 1507, 1786.5],
    [2.3468, 48.856699, 22, 105, 30, 7, 1647, 1788.5],
    [2.344592, 48.854064, 32, 55, 30, 4, 1387, 1808],
    [2.357394, 48.852847, 30, 92, 24, 5, 1635, 1788.5],
  ];
  for (const [lon, lat, hd, L, W, ar, from, gone] of lined) {
    const s = new Site(kit, lon, lat, hd);
    s.life({ from, rise: 6 });
    bridge(kit, { L, W, arches: ar, yEnd: 2, yMid: 2.4, yFoot: -2.5 });
    s.life({ from: from + 1, rise: 3, to: gone, fall: 1 }, 2.2);
    for (const sx of [-1, 1] as const) houseRow(kit, sx * 3.8, -L / 2 + 4, L / 2 - 4, 2.2, sx, W / 2 - 4.2, r, lite);
  }
  // the Pont Royal (1685-1689), the Pont de la Concorde (1787-1791), the iron Pont des Arts (1801-1804)
  const p = new Site(kit, 2.329919, 48.860126, 26);
  p.life({ from: 1689, rise: 4 });
  bridge(kit, { L: 132, W: 17, arches: 5, yEnd: 1, yMid: 4.5, yFoot: -2.5 });
  const c = new Site(kit, 2.319591, 48.863374, 26);
  c.life({ from: 1791, rise: 4 });
  bridge(kit, { L: 154, W: 34, arches: 5, yEnd: 1, yMid: 3.5, yFoot: -2.5, crown: 1.4 });
  const a = new Site(kit, 2.337572, 48.858442, 19);
  a.life({ from: 1804, rise: 3 });
  bridge(kit, { L: 155, W: 11, arches: 9, yEnd: 1.5, yMid: 2.5, yFoot: -2.5, iron: true });
}

// ---------------------------------------------------------------- the windmills of Montmartre

export function windmills({ kit, lite }: Ctx): void {
  if (lite) return;
  // the Blute-Fin and the Radet still turn their sails over the Moulin de la Galette
  const mills: [number, number, number][] = [[2.3372, 48.8876, 1], [2.3382, 48.8873, 1], [2.3398, 48.8878, 0], [2.3412, 48.8884, 0], [2.3446, 48.8882, 0], [2.3359, 48.8869, 0], [2.3426, 48.8874, 0]];
  mills.forEach(([lon, lat, keep], i) => {
    const s = new Site(kit, lon, lat, i * 47);
    s.life(keep ? { from: 1622, rise: 2 } : { from: 1600, rise: 2, to: 1860 + i * 4, fall: 2 });
    drum(kit, 'wood', P.timber, 2.6, 3, 0, 0, 0, 8, 1.2);
    box(kit, 'wood', 0x7a5c40, 4.2, 5.5, 5.5, 0, 3, 0);
    roof(kit, 'wood', 0x5d4632, 4.6, 5.9, 2.2, 0, 8.5, 0, 0, 'wood', 0x7a5c40);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.4 + i;
      kit.beam('wood', 0xd9cfba, new Vector3(0, 7, 3.1), new Vector3(Math.sin(a) * 9, 7 + Math.cos(a) * 9, 3.1), 1.4, 0.15);
    }
  });
}

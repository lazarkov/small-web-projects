import { ConeGeometry, Matrix4 } from 'three';

import { stoneWall, type Kit, type Life } from '../../city/layers/old-kit';
import { LA, arcade, archWall, band, bell, body, cornice, corredor, dome, door, flatRoof, gable, gableEnds, hip, mansard, panes, plate, type V2 } from './landmarks-early-parts';

/**
 * Los Angeles before 1900, building by building: the pueblo's Plaza Church
 * and Avila Adobe, the 1850s-90s blocks round the Plaza (Masonic Hall, Pico
 * House, Merced Theatre, Baker Block, the Plaza Firehouse, Sepúlveda House,
 * Garnier Block), downtown's Temple market and court house, the 1888 City
 * Hall, the Red Sandstone Courthouse, St. Vibiana's Cathedral and the
 * Bradbury Building, La Grande Station, Fort Moore (1847), the missions of
 * San Gabriel and San Fernando, El Molino Viejo, the ranchos (Los Cerritos,
 * Pío Pico's El Ranchito), Wilmington's Banning House and Drum Barracks,
 * Lummis's El Alisal and Port Los Angeles's Long Wharf.
 *
 * Positions and footprints from OpenStreetMap where the building survives
 * (oriented bounding boxes of the mapped outlines); lost buildings from
 * period maps and street addresses, so within a few tens of metres. Each
 * model is in metres round its footprint's centre, front facing local -z;
 * `heading` is the compass bearing of the front.
 */

export interface EarlySite {
  lon: number;
  lat: number;
  heading: number;
  /** Ground it holds: radius (m), from, to (null: still there). */
  r: number;
  from: number;
  to: number | null;
}

export const EARLY: Record<string, EarlySite> = {
  plazaChurch: { lon: -118.23946, lat: 34.05702, heading: 120.5, r: 28, from: 1818, to: null },
  avila: { lon: -118.237819, lat: 34.057204, heading: 304.5, r: 24, from: 1818, to: null },
  plaza: { lon: -118.23876, lat: 34.05655, heading: 0, r: 30, from: 1818, to: null },
  masonic: { lon: -118.239623, lat: 34.055873, heading: 302, r: 17, from: 1858, to: null },
  pico: { lon: -118.23942, lat: 34.05609, heading: 302, r: 23, from: 1869, to: null },
  merced: { lon: -118.239557, lat: 34.055957, heading: 302, r: 17, from: 1870, to: null },
  baker: { lon: -118.23988, lat: 34.05553, heading: 302, r: 25, from: 1877, to: 1942.2 },
  firehouse: { lon: -118.23887, lat: 34.055974, heading: 31, r: 11, from: 1884, to: null },
  sepulveda: { lon: -118.238123, lat: 34.057596, heading: 306, r: 15, from: 1887, to: null },
  garnier: { lon: -118.239204, lat: 34.055721, heading: 121.5, r: 23, from: 1890, to: null },
  templeMarket: { lon: -118.2423, lat: 34.0538, heading: 308, r: 22, from: 1859, to: 1925.6 },
  cityHall1888: { lon: -118.24685, lat: 34.05181, heading: 308.5, r: 28, from: 1887.6, to: 1928.3 },
  courthouse: { lon: -118.2435, lat: 34.05505, heading: 308, r: 40, from: 1888.3, to: 1935.8 },
  vibiana: { lon: -118.24438, lat: 34.05059, heading: 308, r: 32, from: 1871.5, to: null },
  bradbury: { lon: -118.247892, lat: 34.050516, heading: 308.5, r: 36, from: 1892, to: null },
  laGrande: { lon: -118.2318, lat: 34.0468, heading: 260, r: 60, from: 1893, to: 1946.5 },
  fortMoore: { lon: -118.243, lat: 34.0585, heading: 117, r: 62, from: 1847.5, to: 1853 },
  sanGabriel: { lon: -118.106862, lat: 34.096745, heading: 285, r: 32, from: 1795, to: null },
  sanGabrielQuad: { lon: -118.10676, lat: 34.09707, heading: 285, r: 40, from: 1795, to: null },
  sanFernando: { lon: -118.462144, lat: 34.272937, heading: 180, r: 40, from: 1810, to: null },
  sanFernandoChurch: { lon: -118.4624, lat: 34.27375, heading: 250.5, r: 30, from: 1804, to: null },
  molino: { lon: -118.127576, lat: 34.119467, heading: 3, r: 14, from: 1816, to: null },
  cerritos: { lon: -118.195606, lat: 33.839659, heading: 27, r: 30, from: 1844, to: null },
  ranchito: { lon: -118.071088, lat: 33.993641, heading: 303, r: 20, from: 1852, to: null },
  banning: { lon: -118.258818, lat: 33.790001, heading: 176, r: 20, from: 1864, to: null },
  drum: { lon: -118.2578, lat: 33.7845, heading: 180, r: 12, from: 1862, to: null },
  lummis: { lon: -118.206888, lat: 34.093171, heading: 35, r: 18, from: 1897, to: null },
  longWharf: { lon: -118.5545, lat: 34.0384, heading: 200, r: 0, from: 1893, to: 1921.5 },
};

// ---------------------------------------------------------------- the pueblo

/** Nuestra Señora la Reina de los Ángeles, the Plaza Church (1818-22): an adobe nave, a gabled facade with its bell wall. */
export function plazaChurch(kit: Kit): void {
  const w = 11, d = 40, h = 8.5;
  body(kit, 'plaster', LA.adobe, w, d, h, ['stone', 0x9d9184, 0.6]);
  panes(kit, w, d, { ww: 1, wh: 1.9, pitch: 6, ys: [4.4], faces: ['l', 'r'], margin: 5 });
  gable(kit, 'tile', LA.tile, w, d, 3, h, 0.5);
  gableEnds(kit, 'plaster', LA.adobe, w, d, 3, h, 0.5);
  // the front: a curved gable rising above the roof, a round-arched door, the choir window
  const fz = -d / 2 - 0.4;
  const outline: V2[] = [[-6.4, 0], [6.4, 0], [6.4, 9.2], [4.6, 9.6], [3.2, 11], [1.6, 12], [0, 12.4], [-1.6, 12], [-3.2, 11], [-4.6, 9.6], [-6.4, 9.2]];
  plate(kit, 'plaster', LA.white, outline, 0.8, fz, [{ x: 0, y: 0, w: 2.6, h: 5 }, { x: 0, y: 7, w: 1.1, h: 1.9 }]);
  door(kit, 0, fz + 0.3, 2.6, 5, LA.timberDark, true);
  kit.box('glow', LA.glass, 1.1, 1.9, 0.3, 0, 7, fz + 0.3);
  kit.box('plaster', LA.trim, 13.2, 0.4, 1.1, 0, 9.2, fz); // the cornice under the gable
  // the bell wall over the facade's left shoulder: two bells under a stepped cap
  kit.push(new Matrix4().makeTranslation(-4.4, 9.2, fz));
  plate(kit, 'plaster', LA.white, [[-1.9, 0], [1.9, 0], [1.9, 3.6], [1, 3.6], [0, 4.6], [-1, 3.6], [-1.9, 3.6]], 0.7, 0, [{ x: -0.85, y: 1, w: 1, h: 2 }, { x: 0.85, y: 1, w: 1, h: 2 }]);
  bell(kit, -0.85, 1.6, 0, 0.35);
  bell(kit, 0.85, 1.6, 0, 0.35);
  kit.box('metal', LA.iron, 0.08, 1.1, 0.08, 0, 4.6, 0); // the cross
  kit.box('metal', LA.iron, 0.6, 0.08, 0.08, 0, 5.3, 0);
  kit.pop();
  // lamps by the door
  for (const s of [-1, 1]) kit.box('glow', 0xfff0c8, 0.35, 0.5, 0.35, s * 2.2, 3.4, fz - 0.5);
}

/** The Avila Adobe (1818): thick whitewashed adobe walls, flat tar roofs and a timber corredor on the street. */
export function avilaAdobe(kit: Kit): void {
  const W = 25.4, D = 37.9, h = 4.3, wing = 7;
  const fz = -D / 2 + wing / 2;
  kit.push(new Matrix4().makeTranslation(0, 0, fz));
  body(kit, 'plaster', LA.adobe, W, wing, h, ['earth', 0x8c7a63, 0.5]);
  flatRoof(kit, W + 0.6, wing + 0.6, h + 0.1, LA.brea, 0.3, 'plaster', LA.adobe);
  panes(kit, W, wing, { ww: 0.9, wh: 1.3, pitch: 5, ys: [1.1], faces: ['f', 'b'] });
  for (const x of [-7, 2, 8]) door(kit, x, -wing / 2 - 0.05, 1.2, 2.3, LA.timber);
  corredor(kit, W, 2.6, 3, -wing / 2, 8, LA.timber, 'wood', LA.timber);
  kit.pop();
  // the rear wing round the courtyard
  const x = -W / 2 + wing / 2;
  const L = D - wing;
  kit.push(new Matrix4().makeTranslation(x, 0, fz + wing / 2 + L / 2));
  body(kit, 'plaster', LA.adobe, wing, L, h, ['earth', 0x8c7a63, 0.5]);
  flatRoof(kit, wing + 0.6, L + 0.6, h + 0.1, LA.brea, 0.3, 'plaster', LA.adobe);
  panes(kit, wing, L, { ww: 0.9, wh: 1.3, pitch: 5, ys: [1.1], faces: ['r'] });
  kit.pop();
  // the courtyard's corredor along the wing
  kit.push(new Matrix4().makeTranslation(x + wing / 2, 0, fz + wing / 2 + L / 2).multiply(new Matrix4().makeRotationY(-Math.PI / 2)));
  corredor(kit, L - 1, 2.4, 2.9, 0, 7, LA.timber, 'wood', LA.timber);
  kit.pop();
}

// ---------------------------------------------------------------- round the Plaza, 1858-1890

/** The Pico House (1869-70): Pío Pico's three-storey Italianate hotel, stuccoed and painted like stone. */
export function picoHouse(kit: Kit): void {
  const w = 25, d = 38, h = 16.5;
  body(kit, 'plaster', LA.stucco, w, d, h, ['stone', 0xb9ad98, 0.7]);
  panes(kit, w, d, { ww: 2.2, wh: 3.4, pitch: 3.6, ys: [0.7], faces: ['f', 'l'], margin: 2 });
  panes(kit, w, d, { ww: 1.25, wh: 2.5, pitch: 3.6, ys: [6.1, 10.8], margin: 2, hood: ['plaster', LA.trim] });
  band(kit, 'plaster', LA.trim, w, d, 5.3, 0.35, 0.15);
  band(kit, 'plaster', LA.trim, w, d, 10, 0.3, 0.12);
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.9, 0.9, 0.7);
  flatRoof(kit, w, d, h, 0x8a857c, 0.7, 'plaster', LA.stucco);
}

/** The Merced Theatre (1870): a narrow three-storey Italianate front with an iron balcony. */
export function mercedTheatre(kit: Kit): void {
  const w = 13.2, d = 31.5, h = 15.6;
  body(kit, 'plaster', 0xcfae7a, w, d, h, ['stone', 0xb9ad98, 0.6]);
  panes(kit, w, d, { ww: 2.4, wh: 3.4, pitch: 4, ys: [0.6], faces: ['f'] });
  panes(kit, w, d, { ww: 1.5, wh: 3, pitch: 4, ys: [5.8, 10.4], faces: ['f'], hood: ['plaster', LA.trim] });
  panes(kit, w, d, { ww: 1.2, wh: 2.2, pitch: 5, ys: [6, 10.6], faces: ['b'] });
  balcony(kit, w, -d / 2, 5.3);
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.8, 0.8, 0.6);
  flatRoof(kit, w, d, h, 0x8a857c, 0.9, 'plaster', 0xcfae7a);
}

/** The Masonic Hall (1858): two storeys, the lodge room over shops, a balcony on the front. */
export function masonicHall(kit: Kit): void {
  const w = 13.1, d = 31.5, h = 11;
  body(kit, 'plaster', 0xd8cdb8, w, d, h, ['stone', 0xa89e8e, 0.5]);
  panes(kit, w, d, { ww: 2.2, wh: 3.2, pitch: 4, ys: [0.6], faces: ['f'] });
  panes(kit, w, d, { ww: 1.3, wh: 2.6, pitch: 4, ys: [6], faces: ['f'], hood: ['plaster', LA.trim] });
  balcony(kit, w, -d / 2, 5.2);
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.6, 0.6, 0.5);
  flatRoof(kit, w, d, h, 0x8a857c, 1.1, 'plaster', 0xd8cdb8);
}

function balcony(kit: Kit, w: number, zFace: number, y: number): void {
  kit.box('wood', LA.timberDark, w - 0.4, 0.22, 1.5, 0, y, zFace - 0.75);
  kit.box('metal', LA.iron, w - 0.4, 1, 0.06, 0, y + 0.22, zFace - 1.45);
  for (const s of [-1, 1]) kit.box('metal', LA.iron, 0.06, 1, 1.5, s * (w / 2 - 0.25), y + 0.22, zFace - 0.75);
}

/** The Baker Block (1878-1942): three storeys of offices and shops under a slate mansard. */
export function bakerBlock(kit: Kit, lite: boolean): void {
  const w = 40, d = 28, h = 15.5;
  body(kit, 'plaster', 0xdcd2c0, w, d, h, ['stone', 0xa89e8e, 0.6]);
  panes(kit, w, d, { ww: 2.2, wh: 3.2, pitch: 3.8, ys: [0.7], faces: ['f', 'r'] });
  panes(kit, w, d, { ww: 1.3, wh: 2.5, pitch: 3.2, ys: [5.6, 10.3], hood: lite ? undefined : ['plaster', LA.trim] });
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.7, 0.7, 0.6);
  mansard(kit, 'tile', LA.slate, w + 0.4, d + 0.4, 4.6, h, 1.6);
  if (!lite)
    for (let i = 0; i < 9; i++) {
      const x = -w / 2 + 3 + i * ((w - 6) / 8);
      kit.box('plaster', LA.trim, 1.5, 2, 1.2, x, h + 0.9, -d / 2 + 0.5);
      kit.box('glow', LA.glass, 0.9, 1.3, 0.2, x, h + 1.1, -d / 2 - 0.1);
    }
  // a corner pavilion: a taller mansard over the front's middle bay
  mansard(kit, 'tile', LA.slate, 9, 6, 6.2, h, 1.4, 0, -d / 2 + 3.2);
}

/** The Plaza Firehouse (1884): two storeys of brick, the engine door to the Plaza, a hose tower on the roof. */
export function firehouse(kit: Kit): void {
  const w = 9.3, d = 19.7, h = 9.4;
  body(kit, 'plaster', LA.brick, w, d, h, ['stone', 0x8f877c, 0.5]);
  door(kit, 0, -d / 2 - 0.05, 3.6, 4.4, 0x4a3326, true);
  panes(kit, w, d, { ww: 1.1, wh: 2.3, pitch: 2.8, ys: [5.6], faces: ['f'], hood: ['plaster', LA.trim] });
  panes(kit, w, d, { ww: 1, wh: 2.1, pitch: 3.4, ys: [1.3, 5.6], faces: ['l', 'r'], margin: 2 });
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.5, 0.5, 0.35);
  flatRoof(kit, w, d, h, LA.brea, 0.8, 'plaster', LA.brick);
  // the hose-drying tower and its bell
  kit.push(new Matrix4().makeTranslation(0, h, -d / 2 + 2.4));
  kit.box('wood', 0xd9d0bf, 2.6, 3.2, 2.6, 0, 0, 0);
  kit.box('glow', LA.glass, 1.4, 1.4, 2.7, 0, 1.4, 0);
  hip(kit, 'tile', LA.slate, 2.6, 2.6, 1.6, 3.2, 0.35);
  kit.pop();
}

/** The Sepúlveda House (1887): an Eastlake shop-and-house block of two storeys with a bay window over the street. */
export function sepulvedaHouse(kit: Kit): void {
  const w = 12.5, d = 26.8, h = 9.8;
  body(kit, 'plaster', 0xd5c8ab, w, d, h, ['stone', 0x9d9184, 0.4]);
  panes(kit, w, d, { ww: 2, wh: 3, pitch: 3.6, ys: [0.6], faces: ['f'] });
  panes(kit, w, d, { ww: 1, wh: 2.3, pitch: 3, ys: [5.6], faces: ['f', 'l', 'r'], hood: ['wood', 0x6b4a36] });
  kit.box('wood', 0xbfae90, 3.6, 3.4, 1.1, 2.6, 5, -d / 2 - 0.5); // the bay
  kit.box('glow', LA.glass, 2.8, 2.2, 1.2, 2.6, 5.6, -d / 2 - 0.5);
  cornice(kit, 'wood', 0x6b4a36, w, d, h - 0.6, 0.6, 0.45);
  flatRoof(kit, w, d, h, LA.brea, 0.6, 'plaster', 0xd5c8ab);
  plate(kit, 'plaster', 0xd5c8ab, [[-3, 0], [3, 0], [0, 1.6]], 0.4, -d / 2 + 0.2); // a pedimented false front
}

/** The Garnier Block (1890): two storeys of brick with stone trim, shops for Chinatown on Los Angeles Street. */
export function garnierBlock(kit: Kit): void {
  const w = 37.6, d = 26.1, h = 11.4;
  body(kit, 'plaster', 0xa3603f, w, d, h, ['stone', 0xb0a48f, 0.6]);
  panes(kit, w, d, { ww: 2.2, wh: 3.2, pitch: 3.8, ys: [0.7], faces: ['f'] });
  panes(kit, w, d, { ww: 1.2, wh: 2.5, pitch: 3.2, ys: [6.3], faces: ['f', 'b', 'l', 'r'], hood: ['stone', 0xcbbfa8] });
  band(kit, 'stone', 0xcbbfa8, w, d, 5.4, 0.4, 0.12);
  cornice(kit, 'stone', 0xcbbfa8, w, d, h - 0.7, 0.7, 0.5);
  flatRoof(kit, w, d, h, LA.brea, 0.6, 'plaster', 0xa3603f);
}

// ---------------------------------------------------------------- downtown, 1859-1893

/** John Temple's market house (1859), the county court house from 1861: brick, two storeys, a clock cupola. */
export function templeMarket(kit: Kit): void {
  const w = 36, d = 20, h = 11;
  body(kit, 'plaster', 0xa65f45, w, d, h, ['stone', 0x9d9184, 0.5]);
  panes(kit, w, d, { ww: 2.4, wh: 3.4, pitch: 4, ys: [0.6], faces: ['f', 'b'] });
  panes(kit, w, d, { ww: 1.2, wh: 2.6, pitch: 3, ys: [6] , hood: ['plaster', LA.trim] });
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.6, 0.6, 0.5);
  hip(kit, 'tile', LA.slate, w, d, 2.2, h, 0.4);
  // the cupola: a clock stage and a domed lantern
  kit.box('plaster', LA.white, 5, 5, 5, 0, h + 1.2, 0);
  for (const z of [-2.55, 2.55]) clockFace(kit, 0, h + 3.7, z, 1.3);
  kit.box('plaster', LA.trim, 5.6, 0.4, 5.6, 0, h + 6.2, 0);
  kit.cyl('plaster', LA.white, 1.8, 1.8, 2.4, 0, h + 6.6, 0, 8);
  dome(kit, 'copper', 0x6f8f7c, 2, h + 9, 10);
  kit.box('metal', LA.iron, 0.1, 2.4, 0.1, 0, h + 10.8, 0);
}

/** City Hall (1888): Romanesque red brick on Broadway with its clock tower - City Hall until 1928. */
export function cityHall1888(kit: Kit): void {
  const w = 36, d = 40, h = 17;
  body(kit, 'plaster', 0xa04e36, w, d, h, ['stone', LA.sandLight, 1.6]);
  panes(kit, w, d, { ww: 1.4, wh: 2.6, pitch: 3.4, ys: [2, 7, 12], margin: 3, hood: ['stone', LA.sandLight] });
  band(kit, 'stone', LA.sandLight, w, d, 6.2, 0.4);
  band(kit, 'stone', LA.sandLight, w, d, 11.2, 0.4);
  cornice(kit, 'stone', LA.sandLight, w, d, h - 0.7, 0.7, 0.5);
  hip(kit, 'tile', LA.slate, w, d, 5.5, h, 0.6);
  // the tower on the front
  const tz = -d / 2 + 2.5;
  kit.box('plaster', 0xa04e36, 7.4, 31, 7.4, 0, 0, tz);
  kit.box('stone', LA.sandLight, 7.8, 1.6, 7.8, 0, 0, tz);
  door(kit, 0, tz - 3.8, 3.2, 5, LA.timberDark, true);
  for (const s of [-1, 1]) {
    clockFace(kit, 0, 27, tz + s * 3.75, 1.5);
    clockFace(kit, s * 3.75, 27, tz, 1.5, true);
  }
  kit.box('stone', LA.sandLight, 8.2, 0.8, 8.2, 0, 23.6, tz);
  kit.box('stone', LA.sandLight, 8.2, 0.8, 8.2, 0, 30.4, tz);
  panes(kit, 7.4, 7.4, { ww: 1, wh: 3, pitch: 2.4, ys: [18], margin: 1.2 }, 0, tz);
  hip(kit, 'tile', LA.slate, 7.4, 7.4, 9, 31, 0.5, 0, tz);
  kit.box('metal', LA.iron, 0.12, 4, 0.12, 0, 40, tz);
}

/** The Red Sandstone Courthouse (1888-91): the county's Romanesque court house on Pound Cake Hill; damaged in 1933, gone by 1936. */
export function courthouse(kit: Kit, lite: boolean): void {
  const w = 60, d = 45, h = 22;
  body(kit, 'stone', LA.sandstone, w, d, h, ['stone', 0x7c3c2c, 2.2]);
  panes(kit, w, d, { ww: 1.5, wh: 2.8, pitch: 3.4, ys: [3, 7.8, 12.6, 17.2], margin: 3.5, hood: lite ? undefined : ['stone', LA.sandLight] });
  band(kit, 'stone', LA.sandLight, w, d, 7, 0.45);
  cornice(kit, 'stone', 0x84402f, w, d, h - 0.9, 0.9, 0.6);
  hip(kit, 'tile', LA.slate, w, d, 8, h, 0.6);
  // corner turrets
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      kit.cyl('stone', LA.sandstone, 2.4, 2.4, h + 5, sx * (w / 2), 0, sz * (d / 2), 10);
      kit.push(new Matrix4().makeTranslation(sx * (w / 2), h + 5, sz * (d / 2)));
      kit.add('tile', coneGeo(2.9, 5.5), LA.slate);
      kit.pop();
    }
  // the clock tower over the front entrance
  const tz = -d / 2 + 3;
  kit.box('stone', LA.sandstone, 10, 38, 10, 0, 0, tz);
  door(kit, 0, tz - 5.05, 4, 6.5, LA.timberDark, true);
  kit.box('stone', LA.sandLight, 10.8, 1, 10.8, 0, 30, tz);
  for (const s of [-1, 1]) {
    clockFace(kit, 0, 33.5, tz + s * 5.05, 1.9);
    clockFace(kit, s * 5.05, 33.5, tz, 1.9, true);
  }
  panes(kit, 10, 10, { ww: 1.2, wh: 3.2, pitch: 2.8, ys: [23], margin: 1.6 }, 0, tz);
  hip(kit, 'tile', LA.slate, 10, 10, 11, 38, 0.6, 0, tz);
  kit.box('metal', LA.iron, 0.15, 4, 0.15, 0, 49, tz);
}

/** St. Vibiana's Cathedral (1871-76): a long nave behind a Baroque front, its tower crowned by a domed lantern. */
export function vibiana(kit: Kit): void {
  const w = 24, d = 55, h = 13;
  body(kit, 'plaster', 0xe5d8bf, w, d, h, ['stone', 0xa49a8b, 0.9]);
  panes(kit, w, d, { ww: 1.6, wh: 4.4, pitch: 6, ys: [5.2], faces: ['l', 'r'], margin: 6 });
  cornice(kit, 'plaster', LA.trim, w, d, h - 0.6, 0.6, 0.4);
  gable(kit, 'tile', 0x8f5a44, w, d, 5.5, h, 0.5);
  gableEnds(kit, 'plaster', 0xe5d8bf, w, d, 5.5, h, 0.5);
  // the front: pilastered, a scrolled gable, three arched doors
  const fz = -d / 2 - 0.5;
  const out: V2[] = [[-13, 0], [13, 0], [13, 14], [9, 14], [7.5, 16], [5, 17.5], [3.6, 18.6], [-3.6, 18.6], [-5, 17.5], [-7.5, 16], [-9, 14], [-13, 14]];
  plate(kit, 'plaster', 0xeee4d0, out, 1, fz, [{ x: 0, y: 0, w: 3.2, h: 6.8 }, { x: -7, y: 0, w: 2.2, h: 5.2 }, { x: 7, y: 0, w: 2.2, h: 5.2 }, { x: -7, y: 8.6, w: 1.6, h: 3.4 }, { x: 7, y: 8.6, w: 1.6, h: 3.4 }]);
  door(kit, 0, fz + 0.4, 3.2, 6.8, LA.timberDark, true);
  for (const s of [-1, 1]) {
    door(kit, s * 7, fz + 0.4, 2.2, 5.2, LA.timberDark, true);
    kit.box('glow', LA.glass, 1.6, 3.4, 0.3, s * 7, 8.6, fz + 0.4);
    for (const px of [10.5, 3.5]) kit.box('plaster', LA.trim, 1, 14, 0.5, s * px, 0, fz - 0.6);
  }
  kit.box('plaster', LA.trim, 26.6, 0.8, 1.6, 0, 13.4, fz);
  // the tower rising from the front's middle
  const tz = fz + 4.5;
  kit.box('plaster', 0xeee4d0, 7, 27, 7, 0, 0, tz);
  kit.box('plaster', LA.trim, 7.8, 0.7, 7.8, 0, 19, tz);
  kit.box('plaster', LA.trim, 7.8, 0.7, 7.8, 0, 26.4, tz);
  panes(kit, 7, 7, { ww: 1.6, wh: 4, pitch: 3, ys: [21], margin: 2 }, 0, tz);
  kit.cyl('plaster', 0xeee4d0, 2.8, 3, 4, 0, 27, tz, 8);
  dome(kit, 'tile', 0x8f5a44, 3, 31, 10, 0, tz, 1.15);
  kit.cyl('plaster', LA.trim, 0.6, 0.7, 1.6, 0, 34.3, tz, 8);
  kit.box('metal', 0xc9a54a, 0.15, 2.2, 0.15, 0, 35.9, tz);
  kit.box('metal', 0xc9a54a, 1, 0.15, 0.15, 0, 37.2, tz);
}

/** The Bradbury Building (1891-93): five storeys of buff brick and sandstone round a skylit court. */
export function bradbury(kit: Kit): void {
  const w = 44.9, d = 56.2, h = 21.5;
  body(kit, 'plaster', 0x9a6a48, w, d, h, ['stone', 0xb29a7c, 4.2]);
  panes(kit, w, d, { ww: 2.6, wh: 3.2, pitch: 4.4, ys: [0.6], faces: ['f', 'l'] });
  panes(kit, w, d, { ww: 1.3, wh: 2.4, pitch: 2.8, ys: [5.4, 9.2, 13, 16.8], faces: ['f', 'l'], hood: ['stone', 0xb29a7c] });
  panes(kit, w, d, { ww: 1.2, wh: 2.2, pitch: 4, ys: [9.2, 13, 16.8], faces: ['b', 'r'] });
  cornice(kit, 'plaster', 0x6c4632, w, d, h - 1, 1, 0.7);
  flatRoof(kit, w, d, h, 0x7d786f, 0.6, 'plaster', 0x9a6a48);
  // the court's skylight
  gable(kit, 'metal', 0x9aa4a6, 13, 40, 2.2, h + 0.1, 0.2);
}

/** La Grande Station (1893): the Santa Fe's Moorish depot, its dome taken down after the 1933 quake; gone in 1946. */
export function laGrande(kit: Kit, life: Life, dome1933: Life, baseY: number): void {
  const W = 46, D = 16, h = 9;
  kit.piece(life, baseY);
  body(kit, 'plaster', 0xe9dcc2, W, D, h, ['stone', 0xa89e8e, 0.5]);
  panes(kit, W, D, { ww: 1.6, wh: 2.6, pitch: 3.6, ys: [1, 5.4], margin: 3 });
  cornice(kit, 'plaster', LA.trim, W, D, h - 0.5, 0.5, 0.4);
  flatRoof(kit, W, D, h, 0x8a4f3a, 0.8, 'plaster', 0xe9dcc2);
  // the Moorish arcade along the street front
  archWall(kit, 'plaster', 0xe9dcc2, W, 5.6, 0.9, -D / 2 - 3, arcade(11, 4, 0, 3, 4.6), null);
  kit.box('tile', LA.tile, W, 0.25, 3.4, 0, 5.4, -D / 2 - 1.6);
  for (const s of [-1, 1]) {
    // the low wings and the corner minarets
    kit.box('plaster', 0xe9dcc2, 34, 6, 12, s * (W / 2 + 17), 0, 1);
    panes(kit, 34, 12, { ww: 1.4, wh: 2.2, pitch: 4, ys: [1.2], faces: ['f'] }, s * (W / 2 + 17), 1);
    gable(kit, 'tile', LA.tile, 34, 12, 2.2, 6, 0.4, true, s * (W / 2 + 17), 1);
    kit.box('plaster', LA.white, 2.6, 15, 2.6, s * (W / 2 - 1.3), 0, -D / 2 + 1.3);
    dome(kit, 'tile', LA.tile, 1.5, 15, 8, s * (W / 2 - 1.3), -D / 2 + 1.3, 1.4);
  }
  // the drum and the great dome
  kit.box('plaster', LA.white, 11, 5, 11, 0, h, 0);
  panes(kit, 11, 11, { ww: 1.2, wh: 2.2, pitch: 2.6, ys: [h + 1.4], margin: 1.6 });
  kit.piece(dome1933, baseY);
  kit.cyl('plaster', LA.white, 5.2, 5.2, 1.4, 0, h + 5, 0, 16);
  dome(kit, 'tile', 0x9a5238, 5.4, h + 6.4, 16, 0, 0, 1.25);
  kit.cyl('plaster', LA.white, 0.7, 0.9, 2.2, 0, h + 13, 0, 8);
  kit.box('metal', 0xc9a54a, 0.15, 2.4, 0.15, 0, h + 15.2, 0);
}

// ---------------------------------------------------------------- the American conquest

/** Fort Moore (1847): the U.S. Army's earthwork on the hill above the Plaza, raised by the Mormon Battalion; it soon washed away. */
export function fortMoore(kit: Kit, earth: Life, pole: Life, baseY: number): void {
  kit.piece(earth, baseY);
  // the trace: a long front to the town with a bastion at each end
  const ring: [number, number][] = [[-55, -14], [-62, -26], [-44, -30], [-38, -18], [38, -18], [44, -30], [62, -26], [55, -14], [55, 18], [-55, 18]];
  stoneWall(kit, ring, { y0: 0, y1: 3.2, batter: 3, top: 2.6, closed: true, mat: 'earth', color: LA.earth, fillColor: 0x8d7a5a, local: true });
  // gun embrasures: gaps cut as dark notches in the parapet's line
  for (const x of [-25, -10, 5, 20]) kit.box('earth', 0x6f5f45, 2, 0.6, 3, x, 2.8, -18);
  kit.piece(pole, baseY);
  kit.cyl('wood', 0xd9cdb6, 0.12, 0.22, 28, 0, 0, 0, 6);
  kit.box('plaster', 0xe8e2d8, 0.08, 2.2, 3.6, 0, 25, 1.85);
}

// ---------------------------------------------------------------- the missions

/** Mission San Gabriel's stone church (1791-1805): capped buttresses down its sides and, after 1812, the campanario at its east end. */
export function sanGabriel(kit: Kit, church: Life, tower: Life, campanario: Life, baseY: number): void {
  const w = 10.5, d = 51.6, h = 9;
  const wall = 0xd9c39d;
  kit.piece(church, baseY);
  body(kit, 'plaster', wall, w, d, h, ['stone', 0x9d8f7a, 0.6]);
  panes(kit, w, d, { ww: 0.9, wh: 1.5, pitch: 7, ys: [6], faces: ['l', 'r'], margin: 6 });
  gable(kit, 'tile', LA.tile, w, d, 2.4, h, 0.35);
  gableEnds(kit, 'plaster', wall, w, d, 2.4, h, 0.35);
  // the capped buttresses, nine to a side
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const z = -d / 2 + 3 + i * ((d - 6) / 8);
      kit.box('plaster', wall, 1.8, 7.4, 2.2, s * (w / 2 + 0.9), 0, z);
      hip(kit, 'plaster', 0xcdb690, 1.8, 2.2, 1.7, 7.4, 0.05, s * (w / 2 + 0.9), z);
    }
  door(kit, 0, -d / 2 - 0.05, 2.4, 4.4, LA.timberDark, true);
  kit.push(new Matrix4().makeTranslation(w / 2 + 0.05, 0, -6).multiply(new Matrix4().makeRotationY(-Math.PI / 2)));
  door(kit, 0, 0, 2.2, 4, LA.timberDark, true);
  kit.pop();
  // the first bell tower on the front, felled by the 1812 earthquake
  kit.piece(tower, baseY);
  kit.box('plaster', wall, 5, 15, 5, -w / 2 + 1.5, 0, -d / 2 - 2.6);
  hip(kit, 'tile', LA.tile, 5, 5, 3, 15, 0.3, -w / 2 + 1.5, -d / 2 - 2.6);
  // the campanario: the south wall carried on past the east end, six bells in stepped arches
  kit.piece(campanario, baseY);
  kit.push(new Matrix4().makeTranslation(-w / 2 + 0.7, 0, d / 2 + 3.6).multiply(new Matrix4().makeRotationY(Math.PI / 2)));
  const outline: V2[] = [[-5.6, 0], [5.6, 0], [5.6, 11], [3.8, 11], [3.8, 13.8], [1.8, 13.8], [1.8, 16], [0, 16.8], [-1.8, 16], [-1.8, 13.8], [-3.8, 13.8], [-3.8, 11], [-5.6, 11]];
  const holes = [
    { x: -3.4, y: 7.6, w: 1.7, h: 2.6 },
    { x: 0, y: 7.6, w: 1.7, h: 2.6 },
    { x: 3.4, y: 7.6, w: 1.7, h: 2.6 },
    { x: -1.8, y: 11.4, w: 1.4, h: 2.1 },
    { x: 1.8, y: 11.4, w: 1.4, h: 2.1 },
    { x: 0, y: 14.2, w: 1.1, h: 1.6 },
  ];
  plate(kit, 'plaster', wall, outline, 1.4, 0, holes);
  for (const o of holes) bell(kit, o.x, o.y + 0.5, 0, o.w * 0.3);
  kit.box('metal', LA.iron, 0.1, 1.3, 0.1, 0, 16.8, 0);
  kit.box('metal', LA.iron, 0.7, 0.1, 0.1, 0, 17.6, 0);
  kit.pop();
}

/** The mission's quadrangle north of the church: one-storey adobe wings, tiled, round a garden. */
export function missionQuad(kit: Kit, size: number, wing: number, h: number, sides: ('n' | 'e' | 's' | 'w')[], lite: boolean): void {
  for (const s of sides) {
    const along = s === 'n' || s === 's';
    const off = (size - wing) / 2;
    const x = s === 'e' ? off : s === 'w' ? -off : 0;
    const z = s === 'n' ? -off : s === 's' ? off : 0;
    const W = along ? size : wing;
    const D = along ? wing : size - 2 * wing;
    kit.push(new Matrix4().makeTranslation(x, 0, z));
    body(kit, 'plaster', LA.adobe, W, D, h, ['earth', 0x8c7a63, 0.5]);
    gable(kit, 'tile', LA.tile, W, D, 1.8, h, 0.6, along);
    if (!lite) panes(kit, W, D, { ww: 0.9, wh: 1.3, pitch: 6, ys: [1.2], faces: along ? ['f', 'b'] : ['l', 'r'] });
    kit.pop();
  }
}

/** Mission San Fernando's convento (1810-22): the long two-storey adobe and its corredor of twenty-one arches. */
export function sanFernandoConvento(kit: Kit): void {
  const W = 72.4, D = 16.5, h = 10;
  const z0 = 2.1;
  kit.push(new Matrix4().makeTranslation(0, 0, z0));
  body(kit, 'plaster', LA.adobe, W, D, h, ['earth', 0x8c7a63, 0.6]);
  panes(kit, W, D, { ww: 1, wh: 1.6, pitch: 4.5, ys: [1.4, 6.4], faces: ['f', 'b'], margin: 3 });
  gable(kit, 'tile', LA.tile, W, D, 3, h, 0.6, true);
  gableEnds(kit, 'plaster', LA.adobe, W, D, 3, h, 0.6, true);
  kit.pop();
  // the arcade
  const fz = z0 - D / 2;
  archWall(kit, 'plaster', LA.adobe, W, 6.2, 1.1, fz - 3.6, arcade(21, W / 21, 0, 2.3, 4.5), null);
  kit.push(new Matrix4().makeTranslation(0, 6.2, fz - 1.8).multiply(new Matrix4().makeRotationX(-Math.atan2(0.9, 3.6))));
  kit.box('tile', LA.tile, W + 0.4, 0.16, 4.4, 0, 0, 0);
  kit.pop();
}

/** A mission church of adobe: nave, tile roof, a gabled front with a two-bell espadaña. */
export function adobeChurch(kit: Kit, w: number, d: number, h: number): void {
  body(kit, 'plaster', LA.adobe, w, d, h, ['earth', 0x8c7a63, 0.6]);
  panes(kit, w, d, { ww: 0.8, wh: 1.4, pitch: 8, ys: [5.8], faces: ['l', 'r'], margin: 8 });
  gable(kit, 'tile', LA.tile, w, d, 2.6, h, 0.5);
  gableEnds(kit, 'plaster', LA.adobe, w, d, 2.6, h, 0.5);
  const fz = -d / 2 - 0.4;
  plate(kit, 'plaster', LA.white, [[-w / 2 - 0.6, 0], [w / 2 + 0.6, 0], [w / 2 + 0.6, h], [1.8, h + 2.6], [1.8, h + 5.2], [0, h + 6], [-1.8, h + 5.2], [-1.8, h + 2.6], [-w / 2 - 0.6, h]], 0.8, fz, [
    { x: 0, y: 0, w: 2.4, h: 4.4 },
    { x: -0.8, y: h + 2.4, w: 0.9, h: 1.8 },
    { x: 0.8, y: h + 2.4, w: 0.9, h: 1.8 },
  ]);
  door(kit, 0, fz + 0.3, 2.4, 4.4, LA.timberDark, true);
  bell(kit, -0.8, h + 2.9, fz, 0.3);
  bell(kit, 0.8, h + 2.9, fz, 0.3);
}

/** El Molino Viejo (1816): the San Gabriel mission's stone grist mill, whitewashed, with its buttresses. */
export function molino(kit: Kit): void {
  const w = 12.5, d = 20, h = 6.8;
  body(kit, 'plaster', 0xece4d3, w, d, h, ['stone', 0x8f877c, 1]);
  for (const s of [-1, 1]) for (const z of [-6, 0, 6]) kit.box('plaster', 0xe2d8c4, 1.2, 5.2, 1.6, s * (w / 2 + 0.6), 0, z);
  panes(kit, w, d, { ww: 0.8, wh: 1.2, pitch: 5, ys: [3.6], margin: 3 });
  door(kit, 0, -d / 2 - 0.05, 1.4, 2.4, LA.timber);
  hip(kit, 'tile', LA.tile, w, d, 2.6, h, 0.5);
}

// ---------------------------------------------------------------- ranchos, Wilmington, the coast

/** A Monterey-style adobe: two storeys with a balcony along the front, one-storey wings behind (Rancho Los Cerritos, 1844). */
export function montereyAdobe(kit: Kit, w: number, d: number, wingL: number, wingW: number, lite: boolean): void {
  const h = 7.4;
  body(kit, 'plaster', LA.adobe, w, d, h, ['earth', 0x8c7a63, 0.5]);
  panes(kit, w, d, { ww: 1, wh: 1.7, pitch: 3.6, ys: [1, 4.6], faces: ['f', 'b'], margin: 2 });
  hip(kit, 'wood', 0x6a5644, w, d, 2.4, h, 0.6);
  // the two-storey veranda: posts to the eaves, a balcony floor between
  corredor(kit, w, 2.4, h - 0.4, -d / 2, lite ? 6 : 12, 0x6a5644, 'wood', LA.timber);
  kit.box('wood', LA.timber, w, 0.2, 2.4, 0, 3.6, -d / 2 - 1.2);
  kit.box('wood', 0xe8e0d0, w, 0.9, 0.08, 0, 3.8, -d / 2 - 2.35);
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - wingW / 2);
    kit.push(new Matrix4().makeTranslation(x, 0, d / 2 + wingL / 2));
    body(kit, 'plaster', LA.adobe, wingW, wingL, 4.4, ['earth', 0x8c7a63, 0.5]);
    gable(kit, 'tile', LA.tile, wingW, wingL, 1.6, 4.4, 0.5);
    if (!lite) panes(kit, wingW, wingL, { ww: 0.9, wh: 1.3, pitch: 5, ys: [1.1], faces: [s < 0 ? 'r' : 'l'] });
    kit.pop();
  }
}

/** The Banning House (1864): Phineas Banning's Greek Revival mansion in Wilmington, its veranda and rooftop cupola. */
export function banningHouse(kit: Kit): void {
  const w = 21, d = 16, h = 10.5;
  body(kit, 'plaster', 0xf0eadc, w, d, h, ['stone', 0x9d9184, 0.8]);
  panes(kit, w, d, { ww: 1.1, wh: 2.2, pitch: 2.9, ys: [1.4, 5, 8.3], margin: 2 });
  cornice(kit, 'wood', LA.white, w, d, h - 0.5, 0.5, 0.4);
  hip(kit, 'tile', LA.slate, w, d, 3, h, 0.6);
  corredor(kit, w, 3, 7, -d / 2, 7, LA.slate, 'tile', LA.white);
  kit.box('wood', LA.white, w, 0.25, 3, 0, 3.6, -d / 2 - 1.5);
  // the cupola, where Banning watched for ships
  kit.box('plaster', LA.white, 4, 2.6, 4, 0, h + 2.2, 0);
  panes(kit, 4, 4, { ww: 1, wh: 1.4, pitch: 1.6, ys: [h + 2.7], margin: 0.6 });
  hip(kit, 'tile', LA.slate, 4, 4, 1.2, h + 4.8, 0.3);
}

/** Drum Barracks' junior officers' quarters (1862): a two-storey frame house with a double porch. */
export function drumBarracks(kit: Kit): void {
  const w = 14, d = 10, h = 7.4;
  body(kit, 'plaster', 0xf2eee4, w, d, h, ['stone', 0x9d9184, 0.6]);
  panes(kit, w, d, { ww: 1, wh: 1.9, pitch: 2.8, ys: [1.2, 4.6], faces: ['f', 'b'], margin: 2 });
  gable(kit, 'tile', 0x5d5a58, w, d, 3, h, 0.5, true);
  gableEnds(kit, 'plaster', 0xf2eee4, w, d, 3, h, 0.5, true);
  corredor(kit, w, 2.4, 6.8, -d / 2, 6, 0x5d5a58, 'tile', LA.white);
}

/** El Alisal (1897-1910): Charles Lummis's house of river boulders, built by his own hands over thirteen years. */
export function lummis(kit: Kit): void {
  const boulder = 0x8f877b;
  body(kit, 'stone', boulder, 26, 9, 5.4, null);
  kit.box('stone', boulder, 10, 5, 13, -8, 0, 8);
  flatRoof(kit, 26, 9, 5.4, 0x8a6a52, 0.5, 'stone', boulder);
  gable(kit, 'tile', LA.tile, 10, 13, 1.6, 5, 0.4, false, -8, 8);
  kit.box('stone', boulder, 5, 9, 5, 9, 0, -1.5);
  hip(kit, 'tile', LA.tile, 5, 5, 1.4, 9, 0.3, 9, -1.5);
  panes(kit, 26, 9, { ww: 1.4, wh: 1.6, pitch: 4, ys: [1.6], faces: ['f'], margin: 3 });
}

/** The Long Wharf at Port Los Angeles (1893-94): the Southern Pacific's 1,400 m pier into Santa Monica Bay, gone by 1921. */
export function longWharf(kit: Kit, lite: boolean): void {
  const L = 1400, W = 12, deck = 7;
  const head = 280; // the wide head with its sheds
  kit.box('wood', 0x6f604f, W, 0.5, L - head, 0, deck, -(L - head) / 2 + 20);
  kit.box('wood', 0x6f604f, 40, 0.5, head, -10, deck, -L + head / 2);
  const step = lite ? 30 : 12;
  for (let z = 20; z > -L; z -= step) {
    const wide = z < -L + head;
    const xs = wide ? [-28, -16, -4, 8] : [-5, 0, 5];
    for (const x of xs) kit.box('wood', 0x4f463c, 0.45, deck + 6, 0.45, x, -6, z);
  }
  // rails and a lamp every 70 m
  for (const x of [-1.6, 1.6]) kit.box('metal', LA.iron, 0.14, 0.16, L, x, deck + 0.5, -L / 2 + 20);
  for (let z = 0; z > -L; z -= 70) {
    kit.box('wood', LA.timberDark, 0.15, 4, 0.15, W / 2 - 0.3, deck + 0.5, z);
    kit.box('glow', 0xfff0c8, 0.4, 0.5, 0.4, W / 2 - 0.3, deck + 4.5, z);
  }
  // the head: freight sheds and the coal bunkers
  for (const [x, z, sw, sd] of [[-20, -L + 150, 14, 120], [2, -L + 60, 12, 60]] as const) {
    kit.box('wood', 0x8a7a64, sw, 6, sd, x, deck + 0.5, z);
    gable(kit, 'tile', 0x5d5a58, sw, sd, 2.2, deck + 6.5, 0.4, false, x, z);
    panes(kit, sw, sd, { ww: 1.2, wh: 1.2, pitch: 10, ys: [deck + 3], faces: ['l', 'r'] }, x, z);
  }
}

// ---------------------------------------------------------------- helpers

/** A cone (turret roofs) standing on its base at y = 0. */
function coneGeo(r: number, h: number): ConeGeometry {
  const g = new ConeGeometry(r, h, 10, 1, false);
  g.translate(0, h / 2, 0);
  return g;
}

/** A clock face set upright in a wall facing along z (or along x if `onX`), lit at night. */
function clockFace(kit: Kit, x: number, y: number, z: number, r: number, onX = false): void {
  kit.push(new Matrix4().makeTranslation(x, y, z).multiply(onX ? new Matrix4().makeRotationZ(Math.PI / 2) : new Matrix4().makeRotationX(Math.PI / 2)));
  kit.cyl('glow', 0xf6f0de, r, r, 0.2, 0, -0.1, 0, 16);
  kit.pop();
}

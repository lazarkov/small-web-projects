import { Matrix4 } from 'three';

import type { CityContext, CityLayer } from '../../city/types';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import { roof, stoneWall, type Kit, type XZ } from '../../city/layers/old-kit';
import { C, hall, pagoda, twoStoreyGate, type HallStyle } from '../tokyo/old-parts';

/**
 * Shanghai's old landmarks, baked by the generic old-landmarks layer
 * (src/city/layers/landmarks-old.ts): the city wall (1553, 4.5 km round,
 * its gates, pulled down 1912-1914), the City God Temple (1403), Yu Garden
 * (1559-1577) with the Huxinting pavilion on its pond (1784) and the zigzag
 * bridge, Longhua Pagoda (977) and its temple, Jing'an Temple (moved to
 * Nanjing Road in 1216, its gilded halls rebuilt from 1983) and the Jade
 * Buddha Temple (1928). The halls use Tokyo's timber-and-tile pieces
 * (src/cities/tokyo/old-parts.ts) in Jiangnan colours: dark timber, white or
 * ochre walls, grey tile; the late Jing'an halls gilded.
 */

const JIANGNAN: HallStyle = { pillar: 0x4a3226, pillarMat: 'wood', wall: 0xe8e2d6, roof: C.tileDark, base: C.granite, soffit: 0x3a281e, gable: 0xe8e2d6 };
const OCHRE: HallStyle = { pillar: 0x8c2a1c, pillarMat: 'lacquer', wall: 0xd9a441, roof: C.tileDark, base: C.granite, soffit: 0x5a2418, gable: 0xd9a441 };
const GILDED: HallStyle = { pillar: 0x9a2a1c, pillarMat: 'lacquer', wall: 0xe0b34a, roof: 0xc9a24a, roofMat: 'copper', base: C.granite, soffit: 0x5a2418, gable: 0xe0b34a };

/** The walled town: centre, half sizes in metres (east-west, north-south), from the gates' places (WGS 84). */
const WALL = { lon: 121.4866, lat: 31.2242, rx: 770, ry: 800 };
const M_LON = 111_320 * Math.cos((31.23 * Math.PI) / 180), M_LAT = 110_950;
const wallAt = (a: number): [number, number] => {
  // flattened a little on the river side (east)
  const k = 1 - 0.05 * Math.max(0, Math.cos(a)) ** 3;
  return [WALL.lon + (Math.cos(a) * WALL.rx * k) / M_LON, WALL.lat + (Math.sin(a) * WALL.ry) / M_LAT];
};
/** The gates (where the bus stops and quarters named after them are today): [lon, lat], name. */
const GATE_AT: [number, number, string][] = [
  [121.483, 31.2311, 'Old North Gate'], [121.4932, 31.2268, 'Little East Gate'], [121.4946, 31.2225, 'Great East Gate'],
  [121.494, 31.219, 'Little South Gate'], [121.4907, 31.2169, 'Great South Gate'], [121.4792, 31.2224, 'Old West Gate'], [121.4785, 31.2281, 'Little North Gate'],
];
/** The gates' angles on the wall's ellipse (0 east, counter-clockwise). */
const GATES: [number, string][] = GATE_AT.map(([lon, lat, name]) => [Math.atan2(((lat - WALL.lat) * M_LAT) / WALL.ry, ((lon - WALL.lon) * M_LON) / WALL.rx), name]);

/** A lift in the local frame (metres). */
const up = (x: number, y: number, z: number) => new Matrix4().makeTranslation(x, y, z);

const WALL_LIFE = { from: 1553.9, to: 1912.6, rise: 0.4, fall: 1.6 };

export function landmarksOld(): CityLayer {
  return oldLandmarksLayer({
    id: 'landmarks-old',
    build(kit: Kit, c: CityContext) {
      const place = (lon: number, lat: number, heading: number) => {
        const [x, z] = c.toXZ(lon, lat);
        kit.place(x, 0, z, heading);
      };

      // ---- the city wall (1553-1912): brick on a stone foot, 8 m high, crenellated; its gates and the Dajing Pavilion
      const n = c.lite ? 48 : 96;
      const ring: XZ[] = [];
      for (let i = 0; i < n; i++) {
        const [lon, lat] = wallAt((i / n) * Math.PI * 2);
        ring.push(c.toXZ(lon, lat));
      }
      kit.piece(WALL_LIFE, 0);
      stoneWall(kit, ring, { y0: 0, y1: 0.8, batter: 0.12, top: 0.5, closed: true, color: 0x8b8a83 });
      for (const [a, name] of GATES) {
        const [lon, lat] = wallAt(a);
        const heading = 90 - (a * 180) / Math.PI; // the gate faces outward
        place(lon, lat, heading);
        kit.piece(name === 'Old North Gate' ? { ...WALL_LIFE, to: 1912.9 } : WALL_LIFE, 0);
        kit.box('stone', 0x8b8a83, 16, 9, 12);
        kit.box('earth', 0x2a2622, 5, 5, 12.4, 0, 0, 0);
        twoStoreyGateLite(kit, 14, 8);
      }
      // The Dajing Pavilion on the surviving stretch of wall (rebuilt 1815, kept when the wall came down).
      place(121.47886, 31.22655, 280);
      kit.piece({ from: 1553.9, rise: 0.4 }, 0);
      kit.box('stone', 0x8b8a83, 40, 8, 7);
      kit.push(up(0, 8, 0));
      hall(kit, 10, 7, 3.5, 3.5, JIANGNAN, { over: 1.6, gable: 0.6, detail: 5, base: 0.4, glow: true });
      kit.pop();

      // ---- the City God Temple (1403; the halls of the 1920s)
      place(121.48819, 31.22787, 180);
      kit.piece({ from: 1403, rise: 2 }, 0);
      hall(kit, 22, 16, 7, 7.5, OCHRE, { front: true, gable: 0.45, over: 2.6, detail: 7, glow: true });
      place(121.48819, 31.22727, 180);
      twoStoreyGate(kit, 16, 7, 14, OCHRE);
      place(121.48819, 31.22842, 180);
      hall(kit, 18, 12, 6, 6, OCHRE, { gable: 0.5, over: 2.2, detail: 6 });

      // ---- Yu Garden (1559-1577): halls round the ponds, the Huxinting teahouse (1784) and its zigzag bridge
      kit.piece({ from: 1577, rise: 18 }, 0);
      const halls: [number, number, number, number, number][] = [
        [121.4877, 31.2296, 0, 18, 10], [121.4889, 31.2298, 90, 12, 8], [121.4868, 31.2292, 180, 14, 9], [121.4883, 31.2305, 0, 20, 10], [121.4892, 31.2290, 270, 10, 7],
      ];
      for (const [lon, lat, h, w, d] of halls) {
        place(lon, lat, h);
        hall(kit, w, d, 4.5, 4.2, JIANGNAN, { gable: 0.55, over: 1.8, detail: 5, glow: true, base: 0.6 });
      }
      // rockery and walls
      place(121.4879, 31.2301, 0);
      kit.box('stone', 0x9a948a, 26, 7, 14, 0, 0, 0);
      kit.box('stone', 0x8e887e, 12, 11, 8, -4, 0, 1);
      kit.box('plaster', 0xe8e2d6, 70, 3.6, 0.6, 0, 0, -18);
      // the Huxinting pavilion: two storeys, upswept eaves, on its pond
      place(121.48742, 31.22866, 0);
      kit.piece({ from: 1784, rise: 1 }, 0);
      kit.box('stone', C.granite, 15, 0.6, 15);
      kit.box('wood', 0x5a3020, 11, 4, 11, 0, 0.6);
      roof(kit, { w: 12, d: 12, over: 2.4, h: 2.2, gable: 1, color: C.tileDark, soffit: 0x3a2418, y: 4.6, sori: 1.8, detail: 5 });
      kit.box('wood', 0x5a3020, 8, 3.4, 8, 0, 6.2);
      roof(kit, { w: 9, d: 9, over: 2.2, h: 3.4, gable: 1, color: C.tileDark, soffit: 0x3a2418, y: 9.6, sori: 1.8, detail: 5 });
      kit.box('glow', C.paper, 10.6, 2.6, 10.6, 0, 1.0);
      // the zigzag bridge (nine turns)
      let [bx, bz] = c.toXZ(121.48655, 31.2288);
      kit.world();
      for (let i = 0; i < 9; i++) {
        const dir = i % 2 ? 0.3 : -0.3;
        const nx = bx + 0.9, nz = bz + dir * 1.0;
        kit.box('stone', C.granite, 0.95, 0.06, 0.22, (bx + nx) / 2, 0.02, (bz + nz) / 2, Math.atan2(nz - bz, nx - bx) * -1);
        bx = nx;
        bz = nz;
      }

      // ---- Longhua Pagoda (977): seven storeys, 40 m, and the temple's halls to its north
      place(121.44735, 31.17562, 180);
      kit.piece({ from: 977, rise: 4 }, 0);
      pagoda(kit, 40.4, { ...JIANGNAN, pillar: 0x7a3a26, wall: 0xd8c8a8 }, 7);
      for (const [dz, w, d, h] of [[-34, 20, 13, 7], [-60, 26, 17, 9], [-86, 22, 14, 7.5]] as [number, number, number, number][]) {
        place(121.44735, 31.1758 - dz / M_LAT, 180);
        hall(kit, w, d, h, h, OCHRE, { gable: 0.45, over: 2.4, detail: 6, glow: true });
      }

      // ---- Jing'an Temple: the old halls (1216-1983), the gilded halls of the rebuilding (1983-2010)
      place(121.44079, 31.22522, 180);
      kit.piece({ from: 1216, to: 1983, rise: 3, fall: 1 }, 0);
      hall(kit, 20, 14, 6.5, 6, OCHRE, { gable: 0.45, over: 2.2, detail: 6 });
      kit.piece({ from: 1998, rise: 8 }, 0);
      kit.box('stone', C.granite, 46, 3, 40);
      kit.push(up(0, 3, 0));
      hall(kit, 26, 20, 9, 9, GILDED, { front: true, gable: 0.45, over: 3, detail: 7, glow: true });
      kit.pop();

      // ---- the Jade Buddha Temple (1928): ochre walls, two main halls
      kit.piece({ from: 1928, rise: 10 }, 0);
      for (const [dz, w, d] of [[0, 22, 14], [-30, 18, 12]] as [number, number, number][]) {
        place(121.43978, 31.24369 - dz / M_LAT, 180);
        hall(kit, w, d, 7, 7, OCHRE, { gable: 0.45, over: 2.2, detail: 6, glow: true });
      }
    },
  });
}

/** A city gate's tower: a hipped, two-eaved timber gate house on the wall. */
function twoStoreyGateLite(kit: Kit, w: number, d: number): void {
  kit.push(up(0, 9, 0));
  hall(kit, w, d, 3.6, 3.6, JIANGNAN, { gable: 0.5, over: 1.8, detail: 4, base: 0.4 });
  kit.pop();
}

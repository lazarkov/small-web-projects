import type { Reserved } from '../../city/config';
import { reservedGround } from '../../city/current';
import type { Area, BlockSize, DistrictKind, FabricStyle, FabricType, Facade, Pass, PickCtx, Quarter, Role } from '../../city/layers/fabric-style';

/**
 * Paris's ordinary city for the fabric engine, from the Parisii's huts and
 * Roman Lutetia on the Left Bank to today.
 *
 * Buildings by period: Gallo-Roman houses with tiled roofs; the medieval
 * town's narrow timber-framed houses with their gables to the lanes, and
 * the stone houses of the rich; hôtels particuliers between courtyard and
 * garden (the Marais from 1600, the Faubourg Saint-Germain and Saint-Honoré
 * from 1690), behind their street walls; the plastered 17th- and
 * 18th-century town houses; the plain immeubles de rapport of the
 * Restoration and Louis-Philippe, with persiennes; Haussmann's limestone
 * blocks with balconies on the 2nd and 5th floors and zinc mansards, then
 * the richer post-Haussmann fronts with bow windows; the workers' buildings
 * and courtyard workshops of the faubourgs and the villages annexed in
 * 1860; red-brick HBM on the old fortifications (1920s-30s), Art Deco;
 * postwar concrete, the grands ensembles' slabs, the 1960s-70s renovation
 * towers; today's white and timber blocks. In the suburbs: village houses
 * and courtyard farms, then millstone (meulière) pavillons, then postwar
 * houses, the villes nouvelles, La Défense.
 *
 * The plan: the Île de la Cité's and the old town's lanes, Île Saint-Louis's
 * 1614 grid, the Marais, the Latin Quarter on the Roman cardo, Grenelle's
 * 1820s grid along the Seine, the Champ de Mars axis, the Champs-Élysées
 * and the historic axis, the 11th's streets toward Nation, Plaine Monceau,
 * the walls as rings of character (Philippe Auguste and Charles V, the
 * Fermiers généraux of 1785 and the Thiers wall of 1844, whose glacis is
 * open until the HBM ring of the 1920s).
 */

// ---------------------------------------------------------------- building types (order = shader index, at most 32)
const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });
const NONE = { bay: 50, w: 0.01, h: 0.01, lit: 0 };

/** Lutetian limestone, from fresh cream to the soot-grey it was before the 1960s cleaning. */
const LIMESTONE = ['#dccfb4', '#e3d8c1', '#d2c4a6', '#d8ccb2'];
/** Plaster (plâtre de Paris) over rubble or timber. */
const PLASTER = ['#ddd2ba', '#cfc4aa', '#e4dbc6', '#c9bea4'];
/** Millstone (meulière) of the suburban pavillons. */
const MEULIERE = ['#b38b5a', '#a67e50', '#c09a68', '#9c7448'];

const TYPES: FabricType[] = [
  // 0 The Parisii's and the early Middle Ages' houses: wattle and daub, a steep thatch-like roof.
  { id: 'hut', floor: 2.6,
    roof: { pitch: 1.1, eaves: 0.5, hip: 1, hipFrom: 0.5, mat: 'shingle' },
    wall: F(['#7c6a52', '#8a7860', '#6e604c', '#94826a'], { texture: 'timber', trim: '#5a4a3a', window: { bay: 4.0, w: 0.6, h: 0.6, sill: 1.1, lit: 0.4 } }) },
  // 1 Gallo-Roman house: rendered rubble, red tiles at a low pitch.
  { id: 'domus', floor: 3.2,
    roof: { pitch: 0.42, eaves: 0.45, hip: 1, hipFrom: 0.4, mat: 'terracotta' },
    wall: F(['#e6dcc6', '#d8c49c', '#c9a77a', '#e2d6bc'], { texture: 'stucco', trim: '#a05a3a', window: { bay: 4.0, w: 0.8, h: 1.0, sill: 1.2, lit: 0.4 }, ground: 'door', groundShare: 0.4 }) },
  // 2 The abandoned Roman town on the Left Bank: vineyards and garden walls (clos) on the ruins.
  { id: 'clos', floor: 1, height: 0.5,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#8a8064', '#7e765a', '#948a6c'], { texture: 'stone', window: NONE }) },
  // 3 Medieval timber-framed house (1100-1600): narrow, the gable to the lane, a shop (échoppe) below, flat tiles.
  { id: 'medieval', floor: 2.8, chimney: { share: 0.55, color: '#8a6a52' },
    roof: { pitch: 1.45, eaves: 0.3, deep: 0.85, mat: 'terracotta', alt: [0.78, 'slate'] },
    wall: F(['#d8ccae', '#e2d6b8', '#cdbd98', '#c4b490'], { texture: 'timber', trim: '#5e4632', window: { bay: 2.0, w: 0.8, h: 1.1, sill: 0.9, lit: 0.45 }, ground: 'shop', groundShare: 0.7 }) },
  // 4 Stone house of the rich, medieval to Renaissance (the Hôtel de Sens, the houses of the Cité's canons).
  { id: 'medStone', floor: 3.3, chimney: { share: 0.85, color: '#b09a7c' },
    roof: { pitch: 1.35, eaves: 0.15, hip: 1, hipFrom: 0.6, mat: 'slate', dormers: { bay: 3.4 } },
    wall: F(['#cfc4aa', '#c4b89c', '#d8ceb6', '#bcae92'], { texture: 'stone', trim: '#e0d6c0', window: { bay: 2.8, w: 1.0, h: 1.6, sill: 0.9, lit: 0.5 }, ground: 'door', groundShare: 0.7, quoins: true }) },
  // 5 Hôtel particulier (1600-1780): the corps de logis between court and garden - limestone, a tall slate mansard, quoins.
  { id: 'hotel', floor: 4.2, chimney: { share: 0.95, color: '#c8b89a' },
    roof: { pitch: 2.2, hip: 1, cap: 4.0, mansard: true, eaves: 0.25, mat: 'slate', dormers: { bay: 3.3 } },
    wall: F(LIMESTONE, { texture: 'stone', trim: '#ece4d2', window: { bay: 3.2, w: 1.35, h: 2.7, sill: 0.4, lit: 0.5 }, ground: 'door', cornice: true, quoins: true, bands: true }) },
  // 6 The hôtel's wings and communs on the court, the street front with its carriage gate.
  { id: 'hotelWing', floor: 3.6, chimney: { share: 0.5, color: '#c8b89a' },
    roof: { pitch: 1.0, eaves: 0.2, hip: 1, hipFrom: 0.5, mat: 'slate', dormers: { bay: 3.2 } },
    wall: F(LIMESTONE, { texture: 'stone', trim: '#ece4d2', window: { bay: 3.0, w: 1.2, h: 2.2, sill: 0.6, lit: 0.45 }, ground: 'rustic', cornice: true }) },
  // 7 The 17th- and 18th-century town house: plaster over rubble, tall windows, a tile then slate roof with dormers.
  { id: 'old17', floor: 2.95, chimney: { share: 0.9, color: '#a88a70' },
    roof: { pitch: 1.05, eaves: 0.2, mat: 'slate', early: [1640, 'terracotta'], dormers: { bay: 2.5 } },
    wall: F(PLASTER, { texture: 'render', trim: '#e6dcc8', window: { bay: 2.4, w: 1.05, h: 1.85, sill: 0.6 }, ground: 'shop', groundShare: 0.7, bands: true }) },
  // 8 Immeuble de rapport (1780-1855: the Restoration, Louis-Philippe): plain plaster, persiennes, a balcony, zinc.
  { id: 'rapport', floor: 2.95, chimney: { share: 0.9, color: '#a8927a' },
    roof: { pitch: 0.95, eaves: 0.15, mat: 'zinc', early: [1835, 'slate'], dormers: { bay: 2.6 } },
    wall: F(['#e2d8c2', '#d6cbb2', '#e8e0cc', '#cfc3a8'], { texture: 'render', trim: '#eee6d4', window: { bay: 2.3, w: 1.05, h: 1.95, sill: 0.5 }, shutters: '#b3ada0', ground: 'shop', groundShare: 0.8, balconies: [2], bands: true }) },
  // 9 Haussmann (1853-1890): dressed stone, balconies on the 2nd and 5th floors, a zinc mansard with dormers, shops.
  { id: 'haussmann', floor: 3.2, chimney: { share: 0.9, color: '#b89a7c' },
    roof: { pitch: 2.6, hip: 1, cap: 3.4, mansard: true, eaves: 0.2, mat: 'zinc', dormers: { bay: 2.8 } },
    wall: F(LIMESTONE, { texture: 'stone', trim: '#ebe3d0', window: { bay: 2.8, w: 1.25, h: 2.3, sill: 0.45 }, ground: 'shop', groundShare: 0.85, balconies: [2, 5], cornice: true }) },
  // 10 Post-Haussmann and Belle Époque (1882-1914): taller, richer fronts, bow windows (after 1902), stone balconies.
  { id: 'belle', floor: 3.15, chimney: { share: 0.85, color: '#c0a586' },
    roof: { pitch: 2.4, hip: 1, cap: 3.8, mansard: true, eaves: 0.25, mat: 'zinc', alt: [0.7, 'slate'], dormers: { bay: 2.6 } },
    wall: F(['#e6dcc6', '#ddd0b4', '#ece4d2', '#d6c8aa'], { texture: 'stone', trim: '#f2ecde', window: { bay: 2.7, w: 1.3, h: 2.4, sill: 0.45 }, ground: 'rustic', groundShare: 0.6, balconies: [2, 5], cornice: true, bay: 0.35 }) },
  // 11 Workers' buildings of the faubourgs and the annexed villages (1830-1914): plaster, plain, zinc, a shop or café.
  { id: 'ouvrier', floor: 2.85, chimney: { share: 0.85, color: '#9a8470' },
    roof: { pitch: 1.7, hip: 1, cap: 2.3, mansard: true, eaves: 0.15, mat: 'zinc', alt: [0.88, 'terracotta'], dormers: { bay: 2.6 } },
    wall: F(['#d4cab4', '#c8bca2', '#dcd2be', '#bdb29a'], { texture: 'render', trim: '#e0d6c2', window: { bay: 2.2, w: 0.95, h: 1.65, sill: 0.7 }, ground: 'shop', groundShare: 0.8 }) },
  // 12 Courtyard workshops (Faubourg Saint-Antoine's furniture makers, Belleville): brick and plaster, big windows, low zinc roofs.
  { id: 'atelier', floor: 3.5, chimney: { share: 0.3, color: '#7a4a38' },
    roof: { pitch: 0.35, eaves: 0.2, mat: 'zinc', alt: [0.6, 'metal'] },
    wall: F(['#a8704f', '#c8bca4', '#94604a', '#b8ab92'], { texture: 'brick', trim: '#d8ccb4', window: { bay: 2.4, w: 1.6, h: 2.0, sill: 0.8, lit: 0.3 } }) },
  // 13 Village and faubourg house (Montmartre, Belleville, the suburbs' villages; 1500-1900): rubble and plaster, tiles, shutters.
  { id: 'maison', floor: 2.75, chimney: { share: 0.8, color: '#9a7a62' },
    roof: { pitch: 0.9, eaves: 0.3, mat: 'terracotta', alt: [0.8, 'slate'] },
    wall: F(['#d9cdb0', '#cfc2a0', '#e2d8c0', '#c7b89a'], { texture: 'render', trim: '#e8dfcc', window: { bay: 2.6, w: 0.9, h: 1.4, sill: 0.8, lit: 0.55 }, shutters: '#7a7d6a', ground: 'door', groundShare: 0.5 }) },
  // 14 Île-de-France farmhouse on its courtyard.
  { id: 'farm', floor: 2.9, chimney: { share: 0.9, color: '#9a7a62' },
    roof: { pitch: 0.95, eaves: 0.25, mat: 'terracotta' },
    wall: F(['#cfc2a2', '#c4b694', '#d8ccae'], { texture: 'stone', trim: '#e0d6c0', window: { bay: 3.2, w: 0.9, h: 1.3, sill: 0.9, lit: 0.5 }, shutters: '#6a6e5c' }) },
  // 15 Barns and stables of the farms and the hôtels' stable yards.
  { id: 'barn', floor: 5.5,
    roof: { pitch: 1.0, eaves: 0.35, mat: 'terracotta', alt: [0.7, 'slate'] },
    wall: F(['#c4b694', '#b8a888', '#cfc2a2'], { texture: 'stone', trim: '#d8ccb0', window: { bay: 7.0, w: 2.6, h: 3.2, sill: 0.05, lit: 0.1 } }) },
  // 16 Stone walls: the hôtels' and convents' street walls, farm and garden walls (murs à pêches).
  { id: 'wall', floor: 3.2, height: 3.2,
    roof: { pitch: 0.6, eaves: 0.1, mat: 'terracotta', alt: [0.5, 'slate'] },
    wall: F(['#d2c6aa', '#c8bc9e', '#dbd0b8'], { texture: 'stone', window: NONE }) },
  // 17 Parish churches and convent chapels: Gothic limestone, a steep slate roof.
  { id: 'church', floor: 7.0,
    roof: { pitch: 1.4, eaves: 0.3, mat: 'slate' },
    wall: F(['#d4c8ac', '#c8bc9e', '#ddd2ba', '#bcb094'], { texture: 'stone', trim: '#b8ab90', window: { bay: 4.2, w: 1.5, h: 4.4, sill: 1.5, lit: 0.3 }, quoins: true }) },
  // 18 Bell towers, slate spires.
  { id: 'clocher', floor: 6.0,
    roof: { pitch: 3.4, eaves: 0.1, hip: 1, mat: 'slate', alt: [0.8, 'copper'] },
    wall: F(['#d4c8ac', '#c8bc9e', '#ddd2ba'], { texture: 'stone', trim: '#b8ab90', window: { bay: 3.0, w: 0.9, h: 2.6, sill: 1.2, lit: 0.2 } }) },
  // 19 Convents, colleges and hospitals: long stone ranges, slate, dormers.
  { id: 'convent', floor: 3.7, chimney: { share: 0.7, color: '#b09a7c' },
    roof: { pitch: 1.15, eaves: 0.2, hip: 1, hipFrom: 0.4, mat: 'slate', dormers: { bay: 3.0 } },
    wall: F(['#d8ccb2', '#cfc2a6', '#e0d6c0'], { texture: 'stone', trim: '#e8e0cc', window: { bay: 2.8, w: 1.1, h: 2.0, sill: 0.8, lit: 0.35 }, ground: 'door', groundShare: 0.4, bands: true }) },
  // 20 Suburban pavillon (1890-1950): millstone with brick dressings, a tile roof, a chimney.
  { id: 'pavillon', floor: 2.9, chimney: { share: 0.75, color: '#8a4e38' },
    roof: { pitch: 0.85, eaves: 0.45, hip: 1, hipFrom: 0.55, deep: 0.4, mat: 'terracotta', alt: [0.86, 'slate'] },
    wall: F(MEULIERE, { texture: 'stone', trim: '#d8cfc0', window: { bay: 2.8, w: 1.0, h: 1.5, sill: 0.9, lit: 0.6 }, shutters: '#e8e2d4', quoins: true }) },
  // 21 Postwar house (1950-today): render, a dark or red tile roof.
  { id: 'maisonMod', floor: 2.75, chimney: { share: 0.3, color: '#8a7a6a' },
    roof: { pitch: 0.7, eaves: 0.4, hip: 1, hipFrom: 0.5, mat: 'terracotta', alt: [0.6, 'mixed-modern'] },
    wall: F(['#ece6da', '#e0d6c2', '#d8cab0', '#f0ece4'], { texture: 'stucco', trim: '#f6f4ee', window: { bay: 3.0, w: 1.3, h: 1.3, sill: 0.9 }, shutters: '#c8c4b8' }) },
  // 22 HBM, the cheap housing of the 1920s-30s ring (and the suburbs' cités-jardins): red and ochre brick, tile roofs.
  { id: 'hbm', floor: 2.85, chimney: { share: 0.6, color: '#7a3e2c' },
    roof: { pitch: 1.6, hip: 1, cap: 2.6, mansard: true, eaves: 0.15, mat: 'terracotta', alt: [0.55, 'slate'], dormers: { bay: 3.0 } },
    wall: F(['#a85a3a', '#b8704a', '#c08a5a', '#9a4e34'], { texture: 'brick', trim: '#e4d8c0', window: { bay: 2.6, w: 1.2, h: 1.6, sill: 0.85 }, ground: 'door', groundShare: 0.4, bands: true }) },
  // 23 1920s-30s immeuble (Art Deco, reinforced concrete): cream render, bow windows, a top-floor terrace.
  { id: 'deco', floor: 2.95,
    roof: { pitch: 0, eaves: 0.35, mat: 'flat' },
    wall: F(['#e6dcc6', '#d8ceb8', '#efe8d8', '#cfc4ae'], { texture: 'stucco', trim: '#f2ece0', window: { bay: 2.6, w: 1.5, h: 1.8, sill: 0.7 }, ground: 'rustic', groundShare: 0.6, balconies: [6], cornice: true, bay: 0.5 }) },
  // 24 Postwar apartment block (1950-1977): concrete and light panels, wide windows, shops below.
  { id: 'moderne', floor: 2.75,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#d8d4ca', '#c8c2b4', '#e4e0d6', '#b9b2a4'], { texture: 'concrete', trim: '#eeebe4', window: { bay: 3.0, w: 2.0, h: 1.45, sill: 0.9 }, ground: 'shop', groundShare: 0.45 }) },
  // 25 Grand ensemble slab (1955-1975).
  { id: 'barre', floor: 2.7, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'slab' } },
  // 26 Today's apartments (1980-): white render, timber and grey cladding, big windows.
  { id: 'contemp', floor: 2.9,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#eceae4', '#d9d4c8', '#b49a7a', '#8c9094'], { texture: 'render', trim: '#f4f2ee', window: { bay: 2.6, w: 1.7, h: 2.1, sill: 0.4, lit: 0.5 }, ground: 'shop', groundShare: 0.5, balconies: [3] }) },
  // 27 Glass offices (La Défense, the Front de Seine, Rive Gauche).
  { id: 'bureau', floor: 3.7,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#a2b0ba', '#90a0ac', '#b4bec4', '#8494a0'], { texture: 'glass', window: { bay: 1.5, w: 1.4, h: 2.4, sill: 0.6, lit: 0.45 }, cool: true }) },
  // 28 Stone offices, banks, department stores and public buildings (1860-1940: the Opéra quarter, the Cité's prefecture and hospital).
  { id: 'pierre', floor: 4.0, chimney: { share: 0.4, color: '#c0a586' },
    roof: { pitch: 2.2, hip: 1, cap: 3.6, mansard: true, eaves: 0.3, mat: 'slate', alt: [0.6, 'zinc'], dormers: { bay: 3.0 } },
    wall: F(['#ddd2ba', '#d2c6aa', '#e4dac4'], { texture: 'stone', trim: '#ece4d2', window: { bay: 2.6, w: 1.5, h: 2.6, sill: 0.6, lit: 0.45 }, ground: 'rustic', cornice: true, cool: true }) },
  // 29 Warehouses and early factories (Bercy's wine stores, the Villette and Saint-Denis canals): stone and brick, slate.
  { id: 'entrepot', floor: 4.6,
    roof: { pitch: 0.4, eaves: 0.2, cap: 2.6, mat: 'slate', alt: [0.5, 'zinc'] },
    wall: F(['#9a6046', '#c8bca2', '#8a5440', '#b8a888'], { texture: 'brick', trim: '#d8ccb4', window: { bay: 3.0, w: 1.7, h: 2.4, sill: 1.0, lit: 0.2 }, cool: true }) },
  // 30 Steel sheds and north-lit factories (Renault at Billancourt, the Plaine Saint-Denis).
  { id: 'usine', floor: 6.5,
    roof: { pitch: 0.22, eaves: 0.3, cap: 3, mat: 'sawtooth', alt: [0.55, 'metal'] },
    wall: { finish: 'factory' } },
  // 31 Open ground: the Thiers wall's glacis, the cleared ground of the renovations, lawns between towers.
  { id: 'void', floor: 1, height: 0.06,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#7a7c68'], { texture: 'concrete', window: NONE }) },
];

// ---------------------------------------------------------------- geography
/** km per degree at 48.85 N. */
const KX = 73.2, KZ = 111.2;
type Pt = [number, number];

function inRing(r: Pt[], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inBox = (b: [number, number, number, number], lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
const km = (lon: number, lat: number, l2: number, a2: number) => Math.hypot((lon - l2) * KX, (lat - a2) * KZ);
/** Distance to a ring's edge, km. */
function ringDist(r: Pt[], lon: number, lat: number): number {
  const px = lon * KX, pz = lat * KZ;
  let best = Infinity;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const ax = r[j][0] * KX, az = r[j][1] * KZ, bx = r[i][0] * KX, bz = r[i][1] * KZ;
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    best = Math.min(best, Math.hypot(px - ax - t * dx, pz - az - t * dz));
  }
  return best;
}

/** The Île de la Cité and the Île Saint-Louis. */
const CITE: Pt[] = [[2.339, 48.8576], [2.344, 48.8568], [2.351, 48.8546], [2.3537, 48.8523], [2.35, 48.8514], [2.344, 48.853], [2.3394, 48.8561]];
const ILE_SL: Pt[] = [[2.3503, 48.8529], [2.357, 48.8525], [2.3617, 48.8508], [2.3596, 48.8497], [2.352, 48.851]];
/** The Right Bank inside the walls of Charles V (1356-83) and Louis XIII (1630s), the Grands Boulevards' line. */
const OLD_RIGHT: Pt[] = [
  [2.3212, 48.8656], [2.3245, 48.87], [2.3315, 48.871], [2.339, 48.872], [2.3486, 48.8705], [2.3577, 48.8696], [2.3636, 48.8674],
  [2.3667, 48.8631], [2.369, 48.8532], [2.3665, 48.8475], [2.359, 48.8505], [2.35, 48.855], [2.341, 48.858], [2.3285, 48.861], [2.3195, 48.864],
];
/** The Left Bank inside Philippe Auguste's wall (1190-1220), with the bourg of Saint-Germain-des-Prés. */
const OLD_LEFT: Pt[] = [
  [2.337, 48.858], [2.331, 48.8577], [2.329, 48.852], [2.332, 48.849], [2.3405, 48.8478], [2.346, 48.844], [2.353, 48.8455], [2.3565, 48.8495],
  [2.35, 48.852], [2.3445, 48.8535], [2.34, 48.8565],
];
/** The Fermiers généraux wall (1784-91): the city until 1860, today the line of Métro lines 2 and 6. */
const FG: Pt[] = [
  [2.295, 48.8738], [2.3094, 48.8807], [2.3215, 48.8825], [2.3275, 48.8836], [2.3375, 48.8821], [2.344, 48.8828], [2.3505, 48.8837], [2.36, 48.8844],
  [2.3685, 48.8843], [2.3707, 48.8778], [2.3768, 48.8722], [2.3834, 48.8663], [2.3873, 48.8627], [2.3958, 48.8484], [2.4006, 48.8415], [2.396, 48.8395],
  [2.3896, 48.8391], [2.3792, 48.8401], [2.3725, 48.8338], [2.3628, 48.8333], [2.3554, 48.831], [2.3505, 48.8297], [2.3434, 48.8311], [2.3371, 48.8326],
  [2.3324, 48.8339], [2.3305, 48.839], [2.3206, 48.8429], [2.3125, 48.8425], [2.3026, 48.8475], [2.2935, 48.8504], [2.2894, 48.854], [2.2858, 48.8576],
  [2.2873, 48.8631], [2.29, 48.8668], [2.2933, 48.8715],
];
/** The Thiers wall (1841-44), demolished 1919-29; the périphérique follows it. */
const THIERS: Pt[] = [
  [2.2826, 48.878], [2.2935, 48.8855], [2.3035, 48.8905], [2.3133, 48.8975], [2.327, 48.901], [2.344, 48.901], [2.3595, 48.9005], [2.37, 48.901],
  [2.3857, 48.899], [2.3945, 48.8905], [2.399, 48.884], [2.4066, 48.877], [2.4105, 48.864], [2.4135, 48.847], [2.412, 48.838], [2.406, 48.83],
  [2.399, 48.8255], [2.388, 48.825], [2.3695, 48.818], [2.3594, 48.8165], [2.344, 48.8165], [2.3255, 48.82], [2.3046, 48.8255], [2.2875, 48.829],
  [2.277, 48.829], [2.2635, 48.8345], [2.256, 48.841], [2.255, 48.8475], [2.264, 48.856], [2.269, 48.862], [2.2745, 48.8715],
];
/** The Seine through Paris, west to east (the Cité's north arm): north of it is the Right Bank. */
const SEINE: Pt[] = [
  [2.24, 48.825], [2.255, 48.83], [2.264, 48.8345], [2.27, 48.8395], [2.2755, 48.8465], [2.28, 48.8505], [2.287, 48.855], [2.293, 48.8595], [2.3015, 48.863],
  [2.3135, 48.864], [2.3195, 48.8635], [2.3285, 48.8605], [2.3375, 48.8585], [2.341, 48.8575], [2.35, 48.8545], [2.356, 48.8515], [2.362, 48.849],
  [2.366, 48.845], [2.375, 48.838], [2.387, 48.827], [2.4, 48.82], [2.415, 48.817],
];
function rightBank(lon: number, lat: number): boolean {
  if (lon <= SEINE[0][0]) return lat > SEINE[0][1];
  for (let i = 0; i + 1 < SEINE.length; i++) {
    const [oa, la] = SEINE[i], [ob, lb] = SEINE[i + 1];
    if (lon <= ob) return lat > la + ((lon - oa) / (ob - oa)) * (lb - la);
  }
  return lat > SEINE[SEINE.length - 1][1];
}

/** Industrial land: canals, docks, rail yards, the car works, the riverside works up- and downstream. */
const INDUSTRY: [number, number, number, number][] = [
  [2.345, 48.9, 2.375, 48.925], // the Plaine Saint-Denis
  [2.375, 48.895, 2.42, 48.91], // Aubervilliers and Pantin along the Canal Saint-Denis and the Ourcq
  [2.318, 48.905, 2.345, 48.918], // the Saint-Ouen docks
  [2.27, 48.925, 2.32, 48.945], // Gennevilliers port
  [2.225, 48.82, 2.25, 48.834], // Renault at Billancourt and the Île Seguin
  [2.271, 48.836, 2.283, 48.845], // Javel: Citroën (1915-75)
  [2.385, 48.795, 2.42, 48.825], // Ivry and Vitry along the Seine
  [2.378, 48.831, 2.392, 48.84], // the Bercy wine depots (1860s-1980s)
  [2.362, 48.826, 2.385, 48.84], // the Gare d'Austerlitz yards and the Quai de la Gare mills (Paris Rive Gauche from the 1990s)
  [2.28, 48.893, 2.305, 48.903], // the Levallois and Clichy riverside
  [2.24, 48.872, 2.258, 48.884], // Puteaux and Courbevoie riverside
  [2.43, 48.89, 2.47, 48.905], // Bobigny and Noisy-le-Sec rail yards
  [2.3, 48.74, 2.38, 48.77], // the Orly-Rungis and Wissous zones (after 1960)
];
/** La Défense's slab (from 1958). */
const DEFENSE: [number, number, number, number] = [2.232, 48.8865, 2.249, 48.8955];
/** Wealthy suburbs: Neuilly, Saint-Cloud, Saint-Mandé and Vincennes, Le Vésinet, Saint-Germain-en-Laye, Sceaux, Versailles's quarters. */
const CHIC: [number, number, number][] = [
  [2.268, 48.886, 1.3], [2.212, 48.844, 1.0], [2.43, 48.846, 0.9], [2.13, 48.89, 1.4], [2.092, 48.9, 1.1], [2.29, 48.777, 0.9], [2.128, 48.806, 1.3],
  [2.205, 48.818, 0.8], [2.17, 48.84, 1.0],
];
/** Old towns with their own medieval cores: Saint-Denis, Versailles, Saint-Germain-en-Laye, Pontoise, Corbeil, Argenteuil, Poissy, Lagny, Montmorency. */
const BOURGS: [number, number, number][] = [
  [2.3585, 48.9362, 0.55], [2.1305, 48.8015, 0.8], [2.0935, 48.8985, 0.5], [2.1, 49.0505, 0.5], [2.482, 48.612, 0.45], [2.2475, 48.9475, 0.45],
  [2.0475, 48.9295, 0.4], [2.7085, 48.8725, 0.4], [2.322, 48.989, 0.35], [2.4405, 48.8475, 0.45],
];
/** The villes nouvelles (1970-2000): Cergy-Pontoise, Saint-Quentin-en-Yvelines, Évry, Marne-la-Vallée (Noisy, Torcy). */
const VILLES_NOUVELLES: [number, number, number][] = [[2.065, 49.035, 2.6], [2.04, 48.778, 2.6], [2.44, 48.628, 2.0], [2.555, 48.842, 1.8], [2.62, 48.85, 1.6]];
/** Hills: Montmartre, Belleville and Ménilmontant, Charonne, the Butte-aux-Cailles; Mont Valérien, the Saint-Cloud and Meudon slopes, the Romainville plateau, the Montmorency hills. */
const HILLS: [number, number, number][] = [
  [2.3431, 48.8867, 0.55], [2.388, 48.873, 0.75], [2.4, 48.86, 0.45], [2.352, 48.8275, 0.28], [2.213, 48.872, 1.1], [2.212, 48.83, 1.4],
  [2.235, 48.808, 1.2], [2.44, 48.877, 1.4], [2.32, 49.0, 2.0], [2.27, 48.78, 1.0],
];
const MONTMARTRE: [number, number, number] = [2.3431, 48.8867, 0.6];

const near = (list: [number, number, number][], lon: number, lat: number) => list.some(([l, a, r]) => km(lon, lat, l, a) < r);

function upland(lon: number, lat: number): boolean {
  const ch = charAt(lon, lat);
  if (ch === 'chic' || ch === 'butte') return true;
  if (!near(HILLS, lon, lat)) return false;
  return ch === 'annexE' || ch === 'banlieue' || ch === 'proche';
}

/** The character of a place: who built what there, and when. */
type Char =
  | 'cite' | 'ile' | 'halles' | 'marais' | 'royal' | 'latin' | 'faubSG' | 'west' | 'opera' | 'nord' | 'mid' | 'faubE' | 'south'
  | 'butte' | 'ceinture' | 'annexW' | 'grenelle' | 'annexS' | 'annexE'
  | 'industry' | 'defense' | 'chic' | 'bourg' | 'vn' | 'proche' | 'banlieue';

/** Inside the Fermiers généraux: Paris before 1860. */
const OLD_PARIS = new Set<Char>(['cite', 'ile', 'halles', 'marais', 'royal', 'latin', 'faubSG', 'west', 'opera', 'nord', 'mid', 'faubE', 'south']);
/** Inside the Thiers wall: Paris since 1860. */
const PARIS = new Set<Char>([...OLD_PARIS, 'butte', 'ceinture', 'annexW', 'grenelle', 'annexS', 'annexE']);
/** The medieval core. */
const CORE = new Set<Char>(['cite', 'halles', 'royal', 'latin']);

const charCache = new Map<number, Char>();
function charAt(lon: number, lat: number): Char {
  const key = Math.round(lon * 4000) * 1e6 + Math.round(lat * 4000);
  let ch = charCache.get(key);
  if (ch) return ch;
  ch = charOf(lon, lat);
  if (charCache.size > 400000) charCache.clear();
  charCache.set(key, ch);
  return ch;
}
function charOf(lon: number, lat: number): Char {
  if (inRing(CITE, lon, lat)) return 'cite';
  if (inRing(ILE_SL, lon, lat)) return 'ile';
  if (inRing(THIERS, lon, lat)) {
    const right = rightBank(lon, lat);
    if (inRing(FG, lon, lat)) {
      if (right) {
        if (inRing(OLD_RIGHT, lon, lat)) {
          if (lon < 2.341) return 'royal';
          if (lon >= 2.352 && lat < 48.8665) return 'marais';
          return 'halles';
        }
        if (lon < 2.31 || (lon < 2.3215 && lat < 48.8745)) return 'west';
        if (lon < 2.348) return lat < 48.877 ? 'opera' : 'nord';
        if (lon < 2.366) return 'nord';
        return 'faubE';
      }
      if (inRing(OLD_LEFT, lon, lat)) return 'latin';
      if (lon < 2.308 && lat > 48.849) return 'west';
      if (lon < 2.333 && lat > 48.846) return 'faubSG';
      if (lon < 2.342) return 'mid';
      return 'south';
    }
    if (km(lon, lat, MONTMARTRE[0], MONTMARTRE[1]) < MONTMARTRE[2]) return 'butte';
    if (ringDist(THIERS, lon, lat) < 0.3) return 'ceinture';
    if (rightBank(lon, lat)) {
      if (lon < 2.295 || (lat > 48.876 && lon < 2.322)) return 'annexW';
      return 'annexE';
    }
    if (lon < 2.315) return 'grenelle';
    if (lon < 2.348) return 'annexS';
    return 'annexE';
  }
  for (const b of INDUSTRY) if (inBox(b, lon, lat)) return 'industry';
  if (inBox(DEFENSE, lon, lat)) return 'defense';
  if (near(BOURGS, lon, lat)) return 'bourg';
  if (near(CHIC, lon, lat)) return 'chic';
  if (near(VILLES_NOUVELLES, lon, lat)) return 'vn';
  if (km(lon, lat, 2.3488, 48.8534) < 7.8) return 'proche';
  return 'banlieue';
}

const charZone = (...cs: Char[]): Area => ({ test: (lon, lat) => cs.includes(charAt(lon, lat)) });

// ---------------------------------------------------------------- the grands ensembles and the renovations
/**
 * Grands ensembles (1955-1975), built on the fields: [lon, lat, radius km,
 * year, storeys]. Each is a quarter of the plan with its own slabs.
 */
const ENSEMBLES: [number, number, number, number, number][] = [
  [2.392, 48.983, 0.75, 1955, 10], // Sarcelles-Lochères
  [2.392, 48.926, 0.45, 1957, 13], // La Courneuve, the 4000
  [2.43, 48.908, 0.4, 1956, 8], // Bobigny
  [2.495, 48.953, 0.55, 1969, 8], // Aulnay-sous-Bois, the 3000
  [2.556, 48.904, 0.5, 1965, 10], // Clichy-sous-Bois and Montfermeil
  [2.385, 48.656, 0.6, 1967, 4], // Grigny, La Grande Borne
  [2.397, 48.648, 0.45, 1969, 14], // Grigny 2
  [2.285, 48.738, 0.8, 1959, 10], // Massy-Antony
  [2.471, 48.777, 0.55, 1958, 10], // Créteil, Mont-Mesly
  [2.208, 48.893, 0.45, 1973, 14], // Nanterre, Pablo-Picasso
  [2.31, 48.796, 0.35, 1958, 8], // Bagneux
  [2.53, 48.823, 0.45, 1965, 10], // Champigny, Bois-l'Abbé
  [2.399, 49.006, 0.45, 1960, 8], // Villiers-le-Bel
  [2.401, 48.972, 0.55, 1962, 12], // Garges-lès-Gonesse
  [2.238, 48.956, 0.6, 1965, 10], // Argenteuil, Val-d'Argent
  [2.385, 48.79, 0.3, 1965, 12], // Vitry, Balzac
  [2.479, 48.911, 0.35, 1958, 10], // Bondy-Nord
  [2.17, 48.682, 0.8, 1968, 8], // Les Ulis
  [2.53, 48.94, 0.4, 1968, 10], // Sevran, Rougemont
  [2.387, 48.748, 0.6, 1960, 10], // Choisy-le-Roi and Orly
  [2.305, 48.96, 0.4, 1960, 12], // Épinay-sur-Seine, Orgemont
  [2.38, 48.956, 0.4, 1970, 10], // Stains, the Clos Saint-Lazare
];

/**
 * The renovations inside Paris (1959-1980): old blocks cleared for towers
 * and slabs. [lon, lat, radius m, cleared, built, storeys]; storeys 0: the
 * towers are in towers.json, the fabric leaves open ground between them.
 * For the CityConfig: list PARIS_FABRIC_RESERVED in `reserved()`.
 */
const RENOVATIONS: [number, number, number, number, number, number][] = [
  [2.366, 48.826, 230, 1969, 1977, 0], // the Olympiades (13th)
  [2.3615, 48.8215, 200, 1966, 1975, 0], // Italie 13, avenue de Choisy
  [2.2845, 48.849, 280, 1967, 1979, 0], // the Front de Seine (15th)
  [2.393, 48.877, 170, 1971, 1978, 0], // Place des Fêtes (19th)
  [2.379, 48.87, 180, 1965, 1975, 10], // Belleville
  [2.3725, 48.8895, 200, 1968, 1980, 0], // Riquet and the Orgues de Flandre (19th)
  [2.406, 48.858, 220, 1970, 1980, 12], // Saint-Blaise (20th)
  [2.3215, 48.841, 200, 1959, 1973, 0], // Maine-Montparnasse
];

/** The renovations' ground for CityConfig.reserved(): cleared, then (towers or slabs) after. */
export const PARIS_FABRIC_RESERVED: Reserved[] = RENOVATIONS.map(([lon, lat, r, from, to]) => [lon, lat, r, from, to]);

let wired: boolean | null = null;
/** Does the config list the renovations (so the engine clears the old blocks at the right time)? */
function renovationsWired(): boolean {
  if (wired === null) {
    const g = reservedGround();
    wired = PARIS_FABRIC_RESERVED.some((s) => g.includes(s));
  }
  return wired;
}
function renovation(lon: number, lat: number, y: number): 'void' | number | null {
  if (y < 1959) return null;
  for (const [sl, sa, r, from, built, storeys] of RENOVATIONS) {
    if (y < (renovationsWired() ? from - 0.2 : built)) continue;
    const dx = (lon - sl) * KX * 1000, dz = (lat - sa) * KZ * 1000;
    if (dx * dx + dz * dz > r * r) continue;
    if (!storeys) return 'void';
    // Slabs some 60 x 14 m on a 70 x 55 m lattice.
    const fu = (((dx / 70) % 1) + 1) % 1, fv = (((dz / 55) % 1) + 1) % 1;
    return fu < 0.85 && fv < 0.26 ? storeys : 'void';
  }
  return null;
}

// ---------------------------------------------------------------- what stands on a lot
type Out = { type: string; floors: number };
type Fl = (a: number, b: number) => number;

/**
 * The eras a lot is looked at in: Roman Lutetia; the early Middle Ages
 * (the Left Bank's town abandoned to vineyards); Philippe Auguste's Paris;
 * the late Middle Ages; the Renaissance and Henri IV; the Grand Siècle and
 * Louis XV; the late 18th century, the Revolution and the Empire;
 * Louis-Philippe; Haussmann and the Belle Époque; the interwar city; the
 * postwar city; the 1980s-90s; today. Each era a share of the lots (by
 * place, see `redevelop`) is rebuilt; the rest keep what they had.
 */
const ERA_END = [280, 1000, 1300, 1500, 1640, 1760, 1830, 1853, 1914, 1945, 1977, 2000, Infinity];
const eraOf = (y: number) => {
  let e = 0;
  while (y >= ERA_END[e]) e++;
  return e;
};
/** One look per era, somewhere in it. */
const ERA_LOOKS: [number, number, number][] = [
  [284, 300, 1], [1005, 1290, 1], [1305, 1490, 1], [1505, 1635, 1], [1645, 1755, 1], [1765, 1826, 1], [1833, 1851, 1], [1856, 1910, 1],
  [1920, 1940, 1], [1950, 1975, 1], [1980, 1998, 1], [2003, 2022, 1],
];
/** Destructions after which the lots are rebuilt in the fashion of the day: the Commune's fires (May 1871). */
const FIRES: [number, number][] = [[1871.35, 1880]];

/** A random number per parcel (some 26 x 30 m) and salt: neighbours are built and rebuilt together. */
function parcel(lon: number, lat: number, salt: number): number {
  const i = Math.floor((lon * KX * 1000) / 26), j = Math.floor((lat * KZ * 1000) / 30);
  let h = (i * 374761393 + j * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Share of a place's lots rebuilt in an era (by owners and speculators, not disaster). Eras as ERA_END. */
const REDEVELOP: Partial<Record<Char, number[]>> = {
  //          Rom  early  1000  1300  1500  1640  1760  1830  1853  1914  1945  1977  2000
  cite:     [0,    0.5,   0.6,  0.5,  0.4,  0.35, 0.3,  0.2,  0.85, 0.02, 0.02, 0.01, 0],
  ile:      [0,    0,     0,    0,    0,    0.15, 0.1,  0.15, 0.12, 0.02, 0.02, 0.01, 0],
  halles:   [0,    0.5,   0.6,  0.5,  0.4,  0.5,  0.45, 0.4,  0.5,  0.05, 0.08, 0.05, 0.02],
  marais:   [0,    0.5,   0.5,  0.4,  0.4,  0.4,  0.25, 0.3,  0.2,  0.05, 0.04, 0.03, 0.01],
  royal:    [0,    0.5,   0.5,  0.45, 0.45, 0.6,  0.4,  0.35, 0.6,  0.05, 0.03, 0.02, 0.01],
  latin:    [0,    1,     1,    0.5,  0.35, 0.45, 0.35, 0.3,  0.5,  0.06, 0.05, 0.03, 0.01],
  faubSG:   [0,    0.3,   0.4,  0.4,  0.4,  0.5,  0.4,  0.3,  0.35, 0.08, 0.04, 0.02, 0.01],
  west:     [0,    0.3,   0.3,  0.3,  0.3,  0.4,  0.4,  0.45, 0.85, 0.15, 0.08, 0.04, 0.02],
  opera:    [0,    0.3,   0.3,  0.3,  0.3,  0.4,  0.5,  0.5,  0.75, 0.12, 0.06, 0.03, 0.02],
  nord:     [0,    0.3,   0.3,  0.3,  0.3,  0.35, 0.4,  0.5,  0.6,  0.08, 0.08, 0.05, 0.02],
  mid:      [0,    0.3,   0.3,  0.3,  0.3,  0.35, 0.4,  0.5,  0.6,  0.12, 0.12, 0.05, 0.03],
  faubE:    [0,    0.3,   0.3,  0.3,  0.3,  0.35, 0.35, 0.45, 0.55, 0.08, 0.15, 0.1, 0.04],
  south:    [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.35, 0.5,  0.08, 0.15, 0.08, 0.04],
  butte:    [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.4,  0.15, 0.06, 0.03, 0.01],
  ceinture: [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  1,    0.1,  0.05, 0.05],
  annexW:   [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.75, 0.3,  0.15, 0.06, 0.03],
  grenelle: [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.6,  0.25, 0.25, 0.12, 0.05],
  annexS:   [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.35, 0.6,  0.25, 0.2,  0.1,  0.05],
  annexE:   [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.35, 0.65, 0.15, 0.25, 0.15, 0.08],
  industry: [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.6,  0.3,  0.4,  0.3,  0.4],
  defense:  [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.4,  0.3,  0.9,  0.4,  0.3],
  chic:     [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.5,  0.3,  0.2,  0.1,  0.06],
  bourg:    [0,    0.3,   0.4,  0.4,  0.4,  0.4,  0.35, 0.3,  0.35, 0.12, 0.2,  0.1,  0.05],
  vn:       [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.2,  0.2,  0.3,  0.2],
  proche:   [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.5,  0.35, 0.35, 0.15, 0.15],
  banlieue: [0,    0.3,   0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.3,  0.2,  0.15],
};
/** Lots facing a boulevard Haussmann opened are rebuilt with it. */
const percee = (c: PickCtx, y: number) => c.nearRoad < 3.2 && c.roadFrom >= 1852 && c.roadFrom <= 1914 && y >= c.roadFrom;

function redevelop(e: number, ch: Char, role: Role, c: PickCtx, y: number): number {
  if (role === 'house') return [0, 0.5, 0.4, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.2, 0.15][e];
  if (role === 'back') return e >= 8 ? 0.5 : 0.35;
  if (role === 'factory') return e >= 11 ? (PARIS.has(ch) ? 0.85 : 0.4) : e >= 8 ? 0.4 : 0.25;
  if (e === 8 && PARIS.has(ch) && percee(c, y)) return 1;
  return REDEVELOP[ch]?.[e] ?? 0.3;
}

// The lot being looked at: the engine asks about one lot at a time, its first building and then each renewal in order.
let cur: PickCtx | null = null;
let curRole: Role = 'front';
let curEra = 0;
let curOut: Out = { type: 'maison', floors: 2 };

function pick(role: Role, y: number, c: PickCtx): Out {
  const R = c.R;
  const fl: Fl = (a, b) => a + Math.floor(R() * (b - a + 1));
  const ch = charAt(c.lon, c.lat);
  const rural = !PARIS.has(ch) && ch !== 'bourg';
  switch (role) {
    case 'wall':
      return { type: 'wall', floors: 1 };
    case 'barracks':
      // Along a compound's front wall: the hôtel's wings and stables, or the farm's barns.
      if (rural && y < 1900) return { type: 'barn', floors: 1 };
      return { type: y < 1600 ? 'medStone' : 'hotelWing', floors: c.base || fl(1, 2) };
    case 'religious':
      return { type: 'church', floors: rural || y < 1150 ? 1 : 2 };
    case 'gate':
      return { type: 'clocher', floors: rural ? fl(3, 4) : y < 1200 ? 3 : fl(5, 7) };
    case 'office':
      if (y < 1958) return { type: 'pierre', floors: fl(5, 7) };
      if (y < 1985) return { type: 'bureau', floors: fl(10, 16) };
      return { type: 'bureau', floors: fl(12, 22) };
    case 'slab':
      if (y < 1980) return { type: 'barre', floors: R() < 0.12 ? fl(13, 16) : Math.max(4, (c.base || 8) - fl(0, 4)) };
      return { type: R() < 0.5 ? 'contemp' : 'barre', floors: fl(4, 6) };
  }
  const e = eraOf(y);
  if (c !== cur || role !== curRole) {
    // A new lot: its first building.
    cur = c;
    curRole = role;
    curEra = e;
    return (curOut = fresh(role, y, ch, c, fl));
  }
  if (FIRES.some(([a, b]) => y > a && y < b)) {
    curEra = e;
    return (curOut = fresh(role, y, ch, c, fl));
  }
  if (e > curEra) {
    for (let k = curEra + 1; k <= e; k++) {
      // Roman Lutetia's Left Bank is given up for the island after the raids of the 270s; vineyards (clos) grow on it until the town comes back.
      if (k === 1 && curOut.type === 'domus' && (ch === 'latin' || ch === 'south' || ch === 'mid')) {
        curOut = { type: 'clos', floors: 1 };
        continue;
      }
      const empty = curOut.type === 'clos' || curOut.type === 'void';
      // The timber-framed houses go first: plastered over or rebuilt after the ordinances of 1607 and 1667.
      const p = curOut.type === 'medieval' && k >= 5 ? Math.max(0.75, redevelop(k, ch, role, c, y)) : redevelop(k, ch, role, c, y);
      if (empty || parcel(c.lon, c.lat, 50 + k) < p) {
        curOut = fresh(role, y, ch, c, fl);
        break;
      }
    }
    curEra = e;
  }
  return curOut;
}

function fresh(role: Role, y: number, ch: Char, c: PickCtx, fl: Fl): Out {
  if (role !== 'factory' && PARIS.has(ch)) {
    const rv = renovation(c.lon, c.lat, y);
    if (rv !== null) return rv === 'void' ? { type: 'void', floors: 1 } : { type: 'barre', floors: rv };
  }
  // Decisions and heights by parcel, so that rows of houses and big buildings come out whole.
  const e = eraOf(y);
  const pr = parcel(c.lon, c.lat, 10 + e);
  const pf = parcel(c.lon, c.lat, 977 + e);
  const pfl: Fl = (a, b) => a + Math.floor(pf * (b - a + 1));
  switch (role) {
    case 'factory': return factory(y, ch, c, pr, pfl);
    case 'house': return house(y, ch, c, pr, fl);
    case 'back': return back(y, ch, c, pr, fl);
    case 'row': return row(y, ch, c, pr, fl);
    case 'hall': return hall(y, ch, c, fl);
  }
  return street(y, ch, c, pr, pfl, c.R);
}

function factory(y: number, ch: Char, _c: PickCtx, r: number, fl: Fl): Out {
  if (y < 1850) return r < 0.7 ? { type: 'entrepot', floors: fl(2, 3) } : { type: 'atelier', floors: fl(1, 2) };
  if (y < 1945) return r < 0.55 ? { type: 'usine', floors: 1 } : { type: 'entrepot', floors: fl(2, 4) };
  if (y < 1990) return r < 0.8 ? { type: 'usine', floors: 1 } : { type: 'entrepot', floors: fl(3, 5) };
  // The riverside works become new quarters: Bercy, Paris Rive Gauche, Billancourt's Trapèze, the Plaine Saint-Denis.
  if (PARIS.has(ch) || ch === 'industry') {
    if (r < 0.6) return { type: 'contemp', floors: fl(6, 9) };
    if (r < 0.8) return { type: 'bureau', floors: fl(6, 9) };
  }
  return r < 0.8 ? { type: 'usine', floors: 1 } : { type: 'entrepot', floors: fl(3, 5) };
}

/** Houses in gardens: villages, pavillons, the villas of the wealthy suburbs. */
function house(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  const town = ch === 'proche' || ch === 'bourg' || ch === 'industry';
  if (y < 1000) return { type: 'hut', floors: 1 };
  if (y < 1600) return r < 0.12 ? { type: 'medStone', floors: 2 } : { type: 'maison', floors: fl(1, 2) };
  if (y < 1860) return { type: 'maison', floors: fl(1, 2) };
  if (y < 1890) return r < 0.5 ? { type: 'maison', floors: 2 } : { type: 'pavillon', floors: fl(1, 2) };
  if (y < 1950) {
    if (ch === 'chic' && r < 0.25) return { type: 'belle', floors: fl(3, 4) };
    if (town && r < 0.15 + 0.3 * c.k) return { type: r < 0.08 ? 'hbm' : 'ouvrier', floors: fl(3, 5) };
    return { type: 'pavillon', floors: r < 0.55 ? 2 : 1 };
  }
  if (r < (town ? 0.2 : 0.03) + 0.3 * c.k) return { type: y < 1985 ? 'moderne' : 'contemp', floors: fl(4, 8) };
  return { type: 'maisonMod', floors: r < 0.6 ? 2 : 1 };
}

/** Behind the street front: the courtyards' back buildings. */
function back(y: number, ch: Char, _c: PickCtx, r: number, fl: Fl): Out {
  const working = ch === 'faubE' || ch === 'annexE' || ch === 'south' || ch === 'grenelle' || ch === 'annexS' || ch === 'proche';
  if (y < 1000) return { type: 'hut', floors: 1 };
  if (y < 1500) return { type: 'medieval', floors: fl(1, 2) };
  if (y < 1640) return { type: r < 0.6 ? 'medieval' : 'maison', floors: fl(2, 3) };
  if (y < 1853) {
    if (working && r < 0.55) return { type: 'atelier', floors: fl(1, 2) };
    return { type: 'old17', floors: fl(2, 4) };
  }
  if (y < 1945) {
    if (working && r < 0.6) return { type: 'atelier', floors: fl(1, 3) };
    return { type: 'ouvrier', floors: fl(3, 5) };
  }
  if (working && r < 0.5) return { type: 'atelier', floors: fl(1, 2) };
  return { type: y < 1980 ? 'moderne' : 'contemp', floors: fl(2, 4) };
}

/** Rows inside the blocks: courtyard workshops, cités and impasses, rows of houses in the villages. */
function row(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  if (y < 1000) return { type: 'hut', floors: 1 };
  if (y < 1600) return { type: 'medieval', floors: fl(1, 2) };
  if (!PARIS.has(ch)) {
    // The suburbs' attached houses and, later, small blocks of flats.
    if (y < 1860) return { type: 'maison', floors: fl(1, 2) };
    if (y < 1914) return r < 0.4 + 0.4 * c.k ? { type: 'ouvrier', floors: fl(3, 5) } : { type: 'maison', floors: 2 };
    if (y < 1950) return r < 0.25 + 0.3 * c.k ? { type: 'hbm', floors: fl(4, 6) } : { type: 'pavillon', floors: 2 };
    if (y < 1980) return r < 0.2 + 0.4 * c.k ? { type: 'moderne', floors: fl(4, 7) } : { type: 'maisonMod', floors: 2 };
    return r < 0.25 + 0.4 * c.k ? { type: 'contemp', floors: fl(3, 6) } : { type: 'maisonMod', floors: 2 };
  }
  if (y < 1853) return r < 0.5 ? { type: 'atelier', floors: fl(1, 2) } : { type: 'maison', floors: fl(2, 3) };
  if (y < 1945) return r < 0.6 ? { type: 'atelier', floors: fl(1, 3) } : { type: 'ouvrier', floors: fl(2, 4) };
  return r < 0.5 ? { type: 'atelier', floors: fl(1, 2) } : { type: y < 1985 ? 'moderne' : 'contemp', floors: fl(3, 5) };
}

/** A compound's main building: the corps de logis of an hôtel, the house of a farm, a convent's range. */
function hall(y: number, ch: Char, c: PickCtx, fl: Fl): Out {
  if (!PARIS.has(ch) && ch !== 'bourg') {
    if (ch === 'chic' && y > 1650) return { type: 'hotel', floors: 2 };
    return { type: 'farm', floors: 2 };
  }
  if (y < 1000) return { type: 'hut', floors: 1 };
  if (y < 1590) return { type: 'medStone', floors: fl(2, 3) };
  return { type: 'hotel', floors: c.R() < 0.7 ? 2 : 3 };
}

/**
 * What lines the streets, era by era and place by place: `r` decides (one
 * per parcel), `fl` gives the parcel's storeys, `R` the lot's own draws.
 */
function street(y: number, ch: Char, c: PickCtx, r: number, fl: Fl, R: () => number): Out {
  const k = c.k;
  const paris = PARIS.has(ch), old = OLD_PARIS.has(ch), core = CORE.has(ch);
  // The Parisii's island, then Roman Lutetia: the town on the Left Bank, houses on the Cité.
  if (y < 280) {
    if (y < -20) return { type: 'hut', floors: 1 };
    if (ch === 'latin' || ch === 'south' || ch === 'mid') return { type: 'domus', floors: R() < 0.3 ? 2 : 1 };
    return R() < 0.5 + (y + 20) / 600 ? { type: 'domus', floors: R() < 0.4 ? 2 : 1 } : { type: 'hut', floors: 1 };
  }
  // The early Middle Ages: the walled Cité, the bourgs of the abbeys, timber houses.
  if (y < 1000) {
    if (ch === 'cite' && R() < 0.15 + (y - 280) / 2000) return { type: 'medieval', floors: 2 };
    return { type: 'hut', floors: R() < 0.3 ? 2 : 1 };
  }
  // The medieval town: timber houses, narrow and deep; stone houses of the rich.
  if (y < 1500) {
    const up = (y - 1000) / 500;
    if (core || ch === 'marais') {
      if (r < 0.1 + 0.05 * up) return { type: 'medStone', floors: fl(2, 3) };
      return { type: 'medieval', floors: fl(2, 3) + (up > 0.5 && R() < 0.6 ? 1 : 0) };
    }
    if (paris || ch === 'bourg') return { type: r < 0.6 ? 'medieval' : 'maison', floors: fl(1, 2) + (up > 0.6 && R() < 0.4 ? 1 : 0) };
    return { type: 'maison', floors: fl(1, 2) };
  }
  // The Renaissance, Henri IV and Louis XIII: plastered fronts begin; the Île Saint-Louis and the Place Dauphine.
  if (y < 1640) {
    if (ch === 'ile' || (ch === 'marais' && y > 1600)) return { type: r < 0.25 ? 'medStone' : 'old17', floors: fl(3, 4) };
    if (core || ch === 'marais') {
      if (r < 0.15) return { type: 'medStone', floors: fl(3, 4) };
      if (y > 1600 && r < 0.45) return { type: 'old17', floors: fl(3, 4) };
      return { type: 'medieval', floors: fl(3, 4) };
    }
    if (old) return { type: r < 0.45 ? 'medieval' : 'old17', floors: fl(2, 3) };
    if (paris || ch === 'bourg') return { type: r < 0.3 ? 'old17' : 'maison', floors: fl(1, 3) };
    return { type: 'maison', floors: fl(1, 2) };
  }
  // The Grand Siècle and Louis XV: the plastered town house everywhere, four and five storeys in the centre.
  if (y < 1760) {
    if (core || ch === 'marais' || ch === 'ile') return { type: 'old17', floors: fl(4, 5) };
    if (old) return { type: 'old17', floors: ch === 'faubE' || ch === 'south' ? fl(2, 4) : fl(3, 5) };
    if (paris) return { type: r < 0.25 ? 'old17' : 'maison', floors: fl(1, 3) };
    if (ch === 'bourg' || (ch === 'chic' && y > 1680)) return { type: r < 0.5 ? 'old17' : 'maison', floors: fl(2, 3) };
    return { type: 'maison', floors: fl(1, 2) };
  }
  // The late 18th century, the Revolution, the Empire and the Restoration: the immeuble de rapport.
  if (y < 1853) {
    const lp = y >= 1830;
    if (core || ch === 'marais' || ch === 'ile') return { type: r < 0.65 ? 'rapport' : 'old17', floors: fl(5, 6) };
    if (ch === 'west' || ch === 'opera' || ch === 'nord' || ch === 'faubSG' || ch === 'mid') return { type: r < 0.8 ? 'rapport' : 'old17', floors: lp ? fl(5, 6) : fl(4, 5) };
    if (old) return { type: lp && r < 0.6 ? 'ouvrier' : r < 0.6 ? 'rapport' : 'old17', floors: fl(3, 5) };
    if (paris) {
      if (lp && r < 0.35) return { type: 'ouvrier', floors: fl(3, 4) };
      return { type: 'maison', floors: fl(1, 3) };
    }
    if (ch === 'bourg' || ch === 'chic') return { type: r < 0.4 ? 'rapport' : 'maison', floors: fl(2, 4) };
    return { type: 'maison', floors: fl(1, 2) };
  }
  // Haussmann and the Belle Époque.
  if (y < 1914) {
    const late = y >= 1882;
    const bourgeois = ch === 'west' || ch === 'opera' || ch === 'faubSG' || ch === 'annexW' || ch === 'mid' || ch === 'nord';
    if (ch === 'cite') return r < 0.6 ? { type: 'pierre', floors: fl(4, 5) } : { type: 'haussmann', floors: 6 };
    if (ch === 'opera' && r < 0.18 + 0.15 * k) return { type: 'pierre', floors: fl(5, 6) };
    if (bourgeois || core || ch === 'marais' || percee(c, y)) {
      if (late && r < (bourgeois ? 0.55 : 0.3)) return { type: 'belle', floors: fl(6, 7) };
      return { type: 'haussmann', floors: fl(5, 6) + (k > 0.5 && R() < 0.5 ? 1 : 0) };
    }
    if (ch === 'ile') return { type: 'rapport', floors: fl(5, 6) };
    if (ch === 'butte') return r < 0.55 ? { type: 'ouvrier', floors: fl(3, 5) } : { type: 'maison', floors: fl(2, 3) };
    if (ch === 'ceinture') return { type: 'void', floors: 1 };
    if (paris) {
      if (r < 0.15 && late) return { type: 'belle', floors: 6 };
      return { type: 'ouvrier', floors: old ? fl(5, 6) : fl(4, 6) };
    }
    if (ch === 'industry') return { type: 'ouvrier', floors: fl(3, 5) };
    if (ch === 'bourg' || ch === 'proche') {
      if (ch === 'proche' && late && r < 0.12) return { type: 'pavillon', floors: 2 };
      return r < 0.2 + 0.3 * k ? { type: 'haussmann', floors: fl(5, 6) } : { type: 'ouvrier', floors: fl(3, 5) };
    }
    if (ch === 'chic') return r < 0.45 ? { type: 'belle', floors: fl(4, 6) } : { type: 'haussmann', floors: fl(4, 5) };
    if (late && r < 0.4) return { type: 'pavillon', floors: 2 };
    return { type: 'maison', floors: fl(2, 3) };
  }
  // Between the wars: HBM on the fortifications, Art Deco in the west, pavillons in the suburbs.
  if (y < 1945) {
    if (ch === 'ceinture') return r < 0.85 ? { type: 'hbm', floors: fl(6, 8) } : { type: 'deco', floors: fl(7, 8) };
    if (ch === 'west' || ch === 'annexW' || ch === 'grenelle' || ch === 'annexS' || ch === 'mid' || ch === 'chic') return r < 0.75 ? { type: 'deco', floors: fl(7, 8) } : { type: 'belle', floors: 7 };
    if (paris) return r < 0.45 ? { type: 'hbm', floors: fl(6, 7) } : { type: 'deco', floors: fl(6, 8) };
    if (ch === 'proche' || ch === 'bourg' || ch === 'industry') {
      if (r < 0.25 + 0.3 * k) return { type: r < 0.15 ? 'deco' : 'hbm', floors: fl(4, 7) };
      return { type: 'pavillon', floors: fl(1, 2) };
    }
    return { type: 'pavillon', floors: fl(1, 2) };
  }
  // The postwar city: concrete blocks in Paris and the inner suburbs, houses beyond.
  if (y < 1977) {
    if (ch === 'defense') return { type: 'bureau', floors: fl(8, 14) };
    if (paris) return { type: 'moderne', floors: fl(7, 10) + (k > 0.5 ? 1 : 0) };
    if (ch === 'proche' || ch === 'bourg' || ch === 'industry' || ch === 'chic') return r < 0.55 + 0.3 * k ? { type: 'moderne', floors: fl(5, 10) } : { type: 'maisonMod', floors: 2 };
    if (ch === 'vn' && y > 1970) return r < 0.35 ? { type: 'barre', floors: fl(4, 6) } : { type: 'maisonMod', floors: 2 };
    return r < 0.12 ? { type: 'moderne', floors: fl(4, 6) } : { type: 'maisonMod', floors: fl(1, 2) };
  }
  // The 1980s to today: the 1977 plan's lower blocks, white render and timber, glass offices by the stations and in La Défense.
  if (ch === 'defense') return r < 0.6 ? { type: 'bureau', floors: fl(10, 18) } : { type: 'contemp', floors: fl(8, 12) };
  if (paris) return r < 0.12 + 0.2 * k && (ch === 'opera' || ch === 'west' || ch === 'grenelle' || ch === 'annexS') ? { type: 'bureau', floors: fl(6, 8) } : { type: 'contemp', floors: fl(6, 8) };
  if (ch === 'proche' || ch === 'bourg' || ch === 'industry' || ch === 'vn') {
    if (r < 0.08 + 0.3 * k) return { type: 'bureau', floors: fl(6, 10) };
    return r < 0.6 ? { type: 'contemp', floors: fl(4, 7) } : { type: 'maisonMod', floors: 2 };
  }
  return r < 0.15 ? { type: 'contemp', floors: fl(3, 5) } : { type: 'maisonMod', floors: 2 };
}

// ---------------------------------------------------------------- the plan
/** Courtyard farms of the villages until they are built over, then houses. */
const FARMS = (block: BlockSize): Pass => ({ salt: 5, seed: 3, bornBefore: 1850, block, fill: [{ layout: 'compound' }] });
const HOTELS = 1e5;

const KINDS: Record<string, DistrictKind> = {
  // The medieval town (the Cité, the Halles, the Latin Quarter, the Louvre's quarter): lanes, narrow deep plots, churches and convents.
  medieval: {
    block: { u: [42, 34], v: [30, 20], street: 5.5 },
    warp: { low: [14, 10] },
    passes: [{ salt: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [4.5, 7.5], depth: [10, 8], back: 0.55, rows: false }] }],
  },
  // The Marais: medieval lanes and the hôtels of the 17th century behind their walls.
  marais: {
    block: { u: [64, 40], v: [46, 26], street: 7 },
    warp: { low: [9, 8] },
    passes: [{ salt: 13, fill: [{ layout: 'precinct', religious: 0.8 }, { layout: 'compound', share: 0.3, untilSubdiv: HOTELS }, { layout: 'perimeter', lot: [5.5, 10], depth: [12, 7], back: 0.5, rows: false }] }],
  },
  // The Île Saint-Louis (1614-60): a straight grid of hôtels and town houses.
  ile: {
    block: { u: [70, 30], v: [44, 6], street: 8 },
    warp: { low: [0.5, 1] },
    passes: [{ salt: 15, fill: [{ layout: 'compound', share: 0.2, untilSubdiv: HOTELS }, { layout: 'perimeter', lot: [9, 15], depth: [14, 5], back: 0.4, rows: false }] }],
  },
  // The aristocratic faubourgs (Saint-Germain, Saint-Honoré): hôtels between court and garden, town houses between.
  hotels: {
    block: { u: [92, 40], v: [72, 30], street: 9 },
    warp: { low: [4, 5] },
    passes: [{ salt: 17, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'compound', share: 0.45, untilSubdiv: HOTELS }, { layout: 'perimeter', lot: [8, 14], depth: [13, 6], back: 0.45, rows: false }] }],
  },
  // Haussmann's Paris: long blocks of deep lots round courtyards on wide straight streets.
  haussmann: {
    block: { u: [104, 60], v: [50, 18], street: 15 },
    warp: { low: [1.5, 3] },
    passes: [{ salt: 19, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'perimeter', lot: [11, 18], depth: [15, 6], back: 0.5, rows: false }] }],
  },
  // The old faubourgs (Saint-Antoine, Saint-Marcel, Saint-Denis): long plots, courtyards full of workshops.
  faubourg: {
    block: { u: [92, 50], v: [54, 22], street: 10 },
    warp: { low: [7, 8] },
    passes: [{ salt: 21, fill: [{ layout: 'precinct', religious: 0.8 }, { layout: 'perimeter', lot: [6.5, 11], depth: [12, 6], back: 0.55, rows: true }] }],
  },
  // The villages annexed in 1860, built up after: workers' blocks, passages and cités inside them.
  annexe: {
    block: { u: [100, 60], v: [56, 22], street: 11 },
    upBlock: { u: [76, 40], v: [46, 20], street: 9 },
    warp: { low: [5, 7], up: [20, 14] },
    passes: [{ salt: 23, fill: [{ layout: 'precinct', religious: 0.8 }, { layout: 'perimeter', lot: [7, 13], depth: [11, 6], back: 0.4, rows: true }] }],
  },
  // The hill villages (Montmartre): winding lanes, houses and gardens.
  butte: {
    block: { u: [60, 30], v: [40, 16], street: 7 },
    upBlock: { u: [60, 30], v: [40, 16], street: 7 },
    warp: { low: [18, 12], up: [22, 14] },
    passes: [{ salt: 25, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'perimeter', lot: [6, 11], depth: [10, 5], back: 0.35, rows: false }] }],
  },
  // The old fortifications' glacis, built over with the HBM ring (1920-39): big courtyard blocks.
  ceinture: {
    block: { u: [120, 40], v: [62, 20], street: 14 },
    warp: { low: [1, 2] },
    passes: [{ salt: 27, fill: [{ layout: 'perimeter', lot: [14, 24], depth: [11, 3], back: 0, rows: false }] }],
  },
  // Factories, warehouses, rail yards; a few workers' houses.
  industrial: {
    block: { u: [150, 60], v: [100, 40], street: 14 },
    passes: [{ salt: 29, seed: 19, fill: [{ layout: 'rows', share: 0.15, flat: true, dense: 1, denseLot: [7, 3] }, { layout: 'sheds' }] }],
  },
  // The old towns of the region (Saint-Denis, Versailles, Saint-Germain): a dense core of lanes.
  bourg: {
    block: { u: [60, 40], v: [40, 20], street: 7 },
    warp: { low: [10, 8] },
    passes: [{ salt: 31, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [6, 10], depth: [11, 6], back: 0.45, rows: false }] }],
  },
  // The villages of the plain: courtyard farms round the church, until the town comes; then houses and small blocks.
  village: {
    block: { u: [90, 40], v: [60, 20], street: 8 },
    warp: { low: [10, 10], up: [22, 14] },
    subdiv: { from: 1880, spread: 60, near: [8, 1850, 40], notBeforeBorn: true },
    passes: [
      FARMS({ u: [80, 0], v: [64, 0], street: 9 }),
      { salt: 33, seed: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.55, denseLot: [7, 3], lot: [11, 6], fromSubdiv: 0 }] },
    ],
  },
  // The inner suburbs' streets (Boulogne, Levallois, Saint-Ouen, Montreuil, Ivry): buildings along the street, houses behind.
  proche: {
    block: { u: [96, 50], v: [56, 20], street: 11 },
    warp: { low: [4, 6], up: [18, 12] },
    passes: [{ salt: 35, seed: 13, fill: [{ layout: 'precinct', religious: 0.7 }, { layout: 'rows', share: 0.35, dense: 0.4, denseLot: [7, 4], lot: [11, 6] }, { layout: 'perimeter', lot: [8, 15], depth: [11, 6], back: 0.3, rows: true }] }],
  },
  // The wealthy suburbs: villas in big gardens.
  villas: {
    block: { u: [120, 50], v: [70, 20], street: 9 },
    upBlock: { u: [110, 50], v: [66, 20], street: 8 },
    warp: { low: [8, 8], up: [24, 16] },
    passes: [{ salt: 37, seed: 15, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'rows', dense: 0.08, lot: [18, 10] }] }],
  },
  // The villes nouvelles: estates of houses, small slabs, a centre.
  vn: {
    block: { u: [120, 50], v: [62, 20], street: 11 },
    warp: { low: [14, 14], up: [24, 16] },
    passes: [{ salt: 39, seed: 17, fill: [{ layout: 'slabs', share: 0.18, floors: 5, fromSubdiv: 0 }, { layout: 'rows', dense: 0.35, denseLot: [6.5, 2], lot: [11, 5] }] }],
  },
  // The pavillon suburbs (1890-1940 lotissements and after): houses on narrow plots.
  pavillons: {
    block: { u: [120, 60], v: [60, 20], street: 8 },
    upBlock: { u: [100, 60], v: [56, 20], street: 7.5 },
    warp: { low: [6, 10], up: [24, 18] },
    passes: [{ salt: 41, seed: 21, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'rows', dense: 0.12, lot: [12, 7] }] }],
  },
};

// The grands ensembles and La Défense: quarters with their own plans.
const ZONES: Record<string, Area> = {
  ile: charZone('ile'),
  core: charZone('cite', 'halles', 'royal', 'latin'),
  marais: charZone('marais'),
  faubSG: charZone('faubSG'),
  // The Faubourg Saint-Honoré's hôtels (the Élysée's street).
  faubSH: { box: [2.304, 48.868, 2.3235, 48.8735] },
  haussmann: charZone('west', 'opera', 'nord', 'mid', 'annexW', 'grenelle', 'annexS'),
  faubourg: charZone('faubE', 'south'),
  butte: charZone('butte'),
  ceinture: charZone('ceinture'),
  annexE: charZone('annexE'),
  industry: charZone('industry'),
  bourg: charZone('bourg'),
  chic: charZone('chic'),
  vn: charZone('vn'),
  proche: charZone('proche', 'defense'),
  outer: charZone('banlieue', 'proche', 'chic', 'vn', 'defense'),
  defense: { box: DEFENSE },
};
const QUARTERS: Quarter[] = [
  {
    zone: 'defense',
    reach: [2.2405, 48.891, 1.6],
    sub: [1958, 24],
    passes: [{ block: { u: [70, 0], v: [52, 0], street: 22 }, salt: 61, fill: [{ layout: 'offices', share: 0.6, fromSubdiv: 0 }, { layout: 'slabs', floors: 9 }] }],
  },
];
ENSEMBLES.forEach(([lon, lat, r, year, storeys], i) => {
  ZONES[`ge${i}`] = { circle: [lon, lat, r] };
  QUARTERS.push({
    zone: `ge${i}`,
    reach: [lon, lat, r + 0.9],
    sub: [year, 6],
    passes: [{ block: { u: [150, 0], v: [96, 0], street: 18 }, salt: 63 + i, fill: [{ layout: 'slabs', floors: storeys }] }],
  });
});

const box = (w: number, s: number, e: number, n: number): Area => ({ box: [w, s, e, n] });

export const fabricStyle: FabricStyle = {
  id: 'paris',
  types: TYPES,
  districtSize: 800,
  kmPerDegree: [KX, KZ],
  upland,
  /** Centres of the city, [lon, lat, radius km, from year, weight]. */
  cores: [
    [2.3488, 48.8534, 0.7, -52, 0.5], // the Cité
    [2.347, 48.861, 1.2, 1200, 0.8], // the Halles and Châtelet
    [2.3415, 48.85, 0.9, 1250, 0.5], // the Latin Quarter
    [2.335, 48.87, 1.2, 1860, 0.8], // the Opéra and the Grands Boulevards
    [2.305, 48.871, 1.0, 1870, 0.6], // the Champs-Élysées
    [2.2405, 48.891, 1.0, 1960, 0.9], // La Défense
    [2.321, 48.842, 0.6, 1965, 0.5], // Montparnasse
    [2.3585, 48.9362, 0.7, 1850, 0.4], // Saint-Denis
    [2.1305, 48.8015, 0.8, 1680, 0.4], // Versailles
  ],
  // Paris inside the Thiers wall fills up to six storeys and the attic.
  inner: { years: [1850, 1914], level: 0.4, km: [3, 9] },
  roadBoost: { within: 25, after: 1852, add: 0.2 },
  zones: ZONES,
  districts: [
    { kind: 'ile', zone: 'ile' },
    { kind: 'medieval', zone: 'core' },
    { kind: 'marais', zone: 'marais' },
    { kind: 'hotels', zone: 'faubSG' },
    { kind: 'hotels', zone: 'faubSH' },
    { kind: 'haussmann', zone: 'haussmann' },
    { kind: 'faubourg', zone: 'faubourg' },
    { kind: 'butte', zone: 'butte' },
    { kind: 'ceinture', zone: 'ceinture' },
    { kind: 'annexe', zone: 'annexE' },
    { kind: 'industrial', zone: 'industry' },
    { kind: 'bourg', zone: 'bourg' },
    { kind: 'villas', zone: 'chic' },
    { kind: 'vn', zone: 'vn', born: [1960, 1e9] },
    { kind: 'village', zone: 'outer', born: [-1e9, 1850] },
    { kind: 'proche', zone: 'proche' },
    { kind: 'vn', zone: 'vn' },
    { kind: 'pavillons' },
  ],
  grids: [
    // The Île Saint-Louis, laid out along the island in 1614.
    { area: charZone('ile'), angle: 13, jitter: 2 },
    // The Cité and the Right Bank's old town: lanes every way, the Roman and medieval north-south roads (rue Saint-Denis, rue Saint-Martin).
    { area: charZone('cite', 'halles', 'royal'), angle: 90, jitter: 70 },
    // The Latin Quarter on the cardo (rue Saint-Jacques).
    { area: charZone('latin'), angle: 92, jitter: 30 },
    // The Marais: rue des Francs-Bourgeois, rue Vieille-du-Temple.
    { area: charZone('marais'), angle: 25, jitter: 25 },
    // The Faubourg Saint-Germain: rue de Grenelle, de Varenne, de l'Université, parallel to the river.
    { area: charZone('faubSG'), angle: 10, jitter: 8 },
    // The Champ de Mars and the École Militaire.
    { area: box(2.285, 48.845, 2.312, 48.862), angle: 45, jitter: 6 },
    // The Champs-Élysées and Étoile's avenues.
    { area: box(2.29, 48.862, 2.322, 48.882), angle: 25, jitter: 24 },
    // Plaine Monceau: boulevard Malesherbes.
    { area: box(2.29, 48.876, 2.322, 48.895), angle: 45, jitter: 10 },
    // Passy and Chaillot along the Seine; Auteuil.
    { area: box(2.265, 48.852, 2.295, 48.876), angle: 140, jitter: 20 },
    { area: box(2.25, 48.83, 2.28, 48.852), angle: 126, jitter: 24 },
    // Grenelle's 1824 grid (rue du Commerce) and Vaugirard.
    { area: box(2.275, 48.835, 2.302, 48.852), angle: 130, jitter: 6 },
    { area: box(2.29, 48.825, 2.315, 48.848), angle: 150, jitter: 14 },
    // The 14th (avenue du Maine) and the 13th (avenue d'Italie, Place d'Italie).
    { area: charZone('annexS', 'mid'), angle: 95, jitter: 14 },
    { area: box(2.345, 48.815, 2.392, 48.84), angle: 90, jitter: 24 },
    // The 11th's streets toward Nation (boulevard Voltaire, rue de la Roquette), the faubourg Saint-Antoine.
    { area: box(2.362, 48.852, 2.41, 48.872), angle: 42, jitter: 10 },
    { area: box(2.366, 48.835, 2.415, 48.852), angle: 18, jitter: 14 },
    // The 9th (rue La Fayette) and the 10th (the faubourgs Saint-Denis and Saint-Martin).
    { area: charZone('opera'), angle: 160, jitter: 25 },
    { area: charZone('nord'), angle: 90, jitter: 16 },
    // The 18th, the 19th (avenue Jean-Jaurès, rue de Flandre) and the 20th (rue de Belleville, rue des Pyrénées).
    { area: box(2.322, 48.884, 2.366, 48.902), angle: 90, jitter: 20 },
    { area: box(2.366, 48.877, 2.4, 48.902), angle: 155, jitter: 18 },
    { area: box(2.37, 48.852, 2.415, 48.88), angle: 165, jitter: 30 },
    // Neuilly on the historic axis (avenue Charles-de-Gaulle), Vincennes, Levallois's grid.
    { area: box(2.245, 48.872, 2.29, 48.895), angle: 26, jitter: 6 },
    { area: box(2.415, 48.84, 2.45, 48.852), angle: 90, jitter: 8 },
    { area: box(2.28, 48.888, 2.305, 48.903), angle: 40, jitter: 8 },
  ],
  kinds: KINDS,
  quarters: QUARTERS,
  // Churches and convents: many in the old town, fewer in the districts built after the Revolution.
  religious: { share: 0.02, towns: [[2.3488, 48.8534, 0.7], [2.3445, 48.8485, 0.9], [2.352, 48.8605, 0.8]], townShare: 0.06, after: [1790, 0.008] },
  pick,
  // Every lot is looked at once in each era; `redevelop` says which parcels are rebuilt.
  renew: {
    front: ERA_LOOKS,
    row: ERA_LOOKS,
    back: ERA_LOOKS,
    house: ERA_LOOKS,
    factory: ERA_LOOKS,
    hall: [[1645, 1755, 0.5], [1880, 1930, 0.08]],
    office: [[1990, 2015, 0.4]],
    slab: [[1995, 2020, 0.12]],
  },
  renewYear: 1900,
  clear: {
    rail: { subway: 0, tram: 0, commuter: 11, mainline: 13, highspeed: 13, default: 12 },
    road: { expressway: 16, arterial: 10, default: 10 },
  },
  fallback: {
    rivers: [
      { name: 'Seine', width: 150, line: [[2.415, 48.817], [2.387, 48.827], [2.366, 48.845], [2.35, 48.8545], [2.3375, 48.8585], [2.3195, 48.8635], [2.3015, 48.863], [2.287, 48.855], [2.27, 48.8395], [2.255, 48.83], [2.24, 48.825]] },
    ],
    destruction: [
      // The Commune's fires, May 1871: rue Royale, rue de Lille and rue du Bac, the rue de Rivoli by the Hôtel de Ville.
      { id: 'commune-1871', year: 1871.39, rebuilt: 1876, rings: [
        [[2.3226, 48.8668], [2.3248, 48.8668], [2.3252, 48.8692], [2.323, 48.8693]],
        [[2.322, 48.8585], [2.3285, 48.857], [2.329, 48.8582], [2.3226, 48.8597]],
        [[2.3505, 48.857], [2.3548, 48.856], [2.3555, 48.8572], [2.351, 48.8582]],
      ] },
    ],
  },
  night: { electric: [1885, 1930], white: [1935, 1975] },
  carpet: { modern: [1930, 1975], gardens: [6, 20] },
};

/** The same, by its city's name. */
export const PARIS_FABRIC = fabricStyle;

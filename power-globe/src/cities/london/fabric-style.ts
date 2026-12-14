import type { Reserved } from '../../city/config';
import { reservedGround } from '../../city/current';
import type { Area, FabricStyle, FabricType, Facade, PickCtx, Renewal, Role } from '../../city/layers/fabric-style';

/**
 * London's ordinary city for the fabric engine, from Roman Londinium to today.
 *
 * Buildings by period: Romano-British strip houses (timber and thatch, then
 * rendered walls under red tile) and, after 410, the walled town's ruins;
 * Saxon Lundenwic's timber halls along the Strand; the reoccupied City's
 * timber-framed houses with their gables to the lanes (thatch until the
 * tile rules of the 1200s), the taller jettied Tudor houses; after the Great
 * Fire the Rebuilding Act's brick houses; Georgian terraces of London stock
 * brick on the West End's estates and Regency stucco in Belgravia, Pimlico
 * and Bayswater; the workers' cottages of the East End and the south bank;
 * Victorian terraces with bay windows, high-street parades, the City's stone
 * offices and the docks' brick warehouses; red-brick mansion blocks and model
 * dwellings; interwar semis with bay windows under clay tiles; council flats
 * and postwar slabs; concrete then glass offices; today's brick-and-glass
 * flats. Parish churches stand everywhere, thickest in the City.
 *
 * The plan: the City's crooked lanes inside the wall, the ribbon of the
 * Strand, Southwark and Westminster; the West End's estate grids (Mayfair
 * along Oxford Street, Marylebone's and Bloomsbury's north-north-west grid,
 * Belgravia, Cubitt's Pimlico); dense terrace grids in the East End and the
 * inner suburbs, interwar avenues and closes beyond; docks, wharves and
 * works along the Thames and the Lea; villages that the town swallows.
 */

// ---------------------------------------------------------------- building types (order = shader index, at most 32)
const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });
const NONE = { bay: 50, w: 0.01, h: 0.01, lit: 0 };

/** London stock brick, yellow-brown, darkened by a century of coal smoke. */
const STOCK = ['#8a7258', '#7a644c', '#94785a', '#6e5c48'];
/** Red brick (late 17th century, and again from the 1870s). */
const RED = ['#8e4a36', '#9c5640', '#7e4232', '#a8644a'];
/** Portland stone, cleaned and sooty. */
const PORTLAND = ['#d6d0c0', '#c9c2b0', '#ddd8ca', '#b8b1a0'];
/** Limewashed plaster between the timbers. */
const PLASTER = ['#dcd0b4', '#cfc2a2', '#e4dac2', '#c6b694'];

const TYPES: FabricType[] = [
  // 0 Romano-British strip house: timber and daub under thatch at first, then rendered walls under red tile.
  { id: 'roman', floor: 3.1,
    roof: { pitch: 0.48, eaves: 0.5, hip: 1, hipFrom: 0.55, mat: 'terracotta', early: [62, 'shingle'] },
    wall: F(['#e2d6bc', '#d8c49c', '#c9ab80', '#e8dfca'], { texture: 'stucco', trim: '#9a5a3a', window: { bay: 4.2, w: 0.8, h: 0.9, sill: 1.3, lit: 0.35 }, ground: 'door', groundShare: 0.5 }) },
  // 1 The deserted Roman town: rubble, robbed walls, grassed over.
  { id: 'ruin', floor: 1, height: 0.8,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#8c8670', '#7e7a64', '#96907a'], { texture: 'stone', window: NONE }) },
  // 2 Open ground: yards, gardens, fields, the lawns between estate slabs.
  { id: 'void', floor: 1, height: 0.06,
    // (a whisper of pitch, so the top is painted earth-brown, not as a flat roof)
    roof: { pitch: 0.015, eaves: 0, mat: 'shingle' },
    wall: F(['#5f6a40'], { texture: 'concrete', window: NONE }) },
  // 3 Saxon hall (Lundenwic, 600-886): timber walls, a steep thatched roof.
  { id: 'saxon', floor: 3.0,
    roof: { pitch: 1.0, eaves: 0.55, hip: 0.4, hipFrom: 0.45, deep: 1, mat: 'shingle' },
    wall: F(['#6e5a44', '#7a644c', '#5e4c3a', '#84705a'], { texture: 'timber', trim: '#4a3a2c', window: { bay: 5.0, w: 0.5, h: 0.6, sill: 1.2, lit: 0.3 }, ground: 'door', groundShare: 0.6 }) },
  // 4 Medieval timber-framed house: the gable to the lane, a shop below; thatch until the 1212 rules, then peg tiles.
  { id: 'medieval', floor: 2.8, chimney: { share: 0.35, color: '#7a5a48' },
    roof: { pitch: 1.3, eaves: 0.3, deep: 0.85, mat: 'terracotta', early: [1230, 'shingle'] },
    wall: F(PLASTER, { texture: 'timber', trim: '#4a3626', window: { bay: 2.2, w: 0.8, h: 1.0, sill: 0.9, lit: 0.45 }, ground: 'shop', groundShare: 0.6 }) },
  // 5 Tudor and Stuart town house (1480-1666): taller, jettied, ochre limewash, dormers in the garret.
  { id: 'tudor', floor: 2.7, chimney: { share: 0.75, color: '#7e4a38' },
    roof: { pitch: 1.2, eaves: 0.3, deep: 0.75, mat: 'terracotta', alt: [0.6, 'shingle'], dormers: { bay: 3.0 } },
    wall: F(['#d8c49a', '#e2d6b8', '#cdb88c', '#bfae8a'], { texture: 'timber', trim: '#3e2c20', window: { bay: 2.0, w: 1.0, h: 1.0, sill: 0.8, lit: 0.5 }, ground: 'shop', groundShare: 0.7 }) },
  // 6 After the Great Fire (1667-1720): the Rebuilding Act's red-brown brick, sash windows, a tiled roof with dormers.
  { id: 'stuart', floor: 3.0, chimney: { share: 0.95, color: '#6e3e30' },
    roof: { pitch: 0.95, eaves: 0.4, hip: 0.6, hipFrom: 0.55, mat: 'terracotta', alt: [0.5, 'shingle'], dormers: { bay: 2.6 } },
    wall: F(RED, { texture: 'brick', trim: '#e8e0d0', window: { bay: 2.3, w: 1.0, h: 1.8, sill: 0.8 }, ground: 'shop', groundShare: 0.55, bands: true }) },
  // 7 Georgian terrace (1720-1840): stock brick, a parapet hiding a slate roof, sash windows, the door up steps over the area.
  { id: 'georgian', floor: 3.2, chimney: { share: 0.95, color: '#6e5646' },
    roof: { pitch: 0.5, eaves: 0.05, mat: 'slate', early: [1725, 'terracotta'] },
    wall: F(STOCK, { texture: 'brick', trim: '#efe9dc', window: { bay: 2.4, w: 1.05, h: 1.9, sill: 0.7 }, ground: 'stoop', groundShare: 0.75, cornice: true }) },
  // 8 Georgian shop-house (the City, the Strand, the high streets): brick over a shopfront.
  { id: 'georgianShop', floor: 3.1, chimney: { share: 0.9, color: '#6e5646' },
    roof: { pitch: 0.6, eaves: 0.1, mat: 'slate', early: [1760, 'terracotta'], alt: [0.72, 'shingle'], dormers: { bay: 2.8 } },
    wall: F(['#8e7a60', '#94583e', '#a48e6e', '#7e4a38'], { texture: 'brick', trim: '#ece6d8', window: { bay: 2.3, w: 1.0, h: 1.75, sill: 0.75 }, ground: 'shop', cornice: true }) },
  // 9 Regency and early Victorian stucco (Nash, Cubitt: Belgravia, Pimlico, Bayswater, Kensington): white, a rusticated ground floor, a first-floor balcony.
  { id: 'stucco', floor: 3.4, chimney: { share: 0.9, color: '#d8d2c4' },
    roof: { pitch: 0.3, eaves: 0.35, mat: 'slate' },
    wall: F(['#efebe2', '#e8e3d6', '#f2eee6', '#e2dccd'], { texture: 'stucco', trim: '#fbfaf6', window: { bay: 2.6, w: 1.1, h: 2.1, sill: 0.6 }, ground: 'rustic', balconies: [1], cornice: true, bay: 0.12 }) },
  // 10 Workers' cottage (East End, Bermondsey, Lambeth, 1780-1880): two storeys, flat-fronted, sooty stock brick, slate.
  { id: 'cottage', floor: 2.8, chimney: { share: 0.92, color: '#5e4a3c' },
    roof: { pitch: 0.6, eaves: 0.1, mat: 'slate', early: [1760, 'terracotta'] },
    wall: F(['#857058', '#77644e', '#8e7860', '#6c5a48'], { texture: 'brick', trim: '#d8d0c0', window: { bay: 2.6, w: 0.9, h: 1.4, sill: 0.85 }, ground: 'door' }) },
  // 11 Village house (Hampstead, Chelsea, Greenwich, Croydon before the town came): render, weatherboard or brick, clay tiles.
  { id: 'village', floor: 2.8, chimney: { share: 0.9, color: '#7a4a38' },
    roof: { pitch: 1.0, eaves: 0.3, hip: 0.5, hipFrom: 0.6, mat: 'terracotta', alt: [0.85, 'slate'] },
    wall: F(['#ddd2ba', '#9a5a40', '#cfc2a4', '#e8e2d4'], { texture: 'render', trim: '#ece6d8', window: { bay: 2.8, w: 0.9, h: 1.3, sill: 0.85, lit: 0.55 }, ground: 'door', groundShare: 0.6 }) },
  // 12 Victorian terrace (1840-1880): stock brick, stucco dressings, slate, steps up to the door.
  { id: 'terrace', floor: 3.1, chimney: { share: 0.95, color: '#6b4a3a' },
    roof: { pitch: 0.55, eaves: 0.1, mat: 'slate' },
    wall: F(STOCK, { texture: 'brick', trim: '#ece6d8', window: { bay: 2.3, w: 1.0, h: 1.8, sill: 0.85 }, ground: 'stoop', groundShare: 0.7, bands: true, bay: 0.25 }) },
  // 13 Late Victorian and Edwardian terrace (1875-1914): bay windows, red or yellow brick, a slate roof, a front garden.
  { id: 'bayTerrace', floor: 3.0, chimney: { share: 0.95, color: '#6e4434' },
    roof: { pitch: 0.7, eaves: 0.2, mat: 'slate', alt: [0.8, 'terracotta'] },
    wall: F(['#9a5640', '#a8906e', '#8c4c38', '#b0805e'], { texture: 'brick', trim: '#ece4d4', window: { bay: 2.4, w: 1.0, h: 1.7, sill: 0.8 }, ground: 'door', bay: 0.9 }) },
  // 14 Villa (St John's Wood, Hampstead, Wimbledon, Dulwich): big detached and semi-detached houses, stucco or brick, hipped slate.
  { id: 'villa', floor: 3.3, chimney: { share: 0.95, color: '#6e4e3e' },
    roof: { pitch: 0.55, eaves: 0.45, hip: 1, hipFrom: 0.35, mat: 'slate', alt: [0.75, 'terracotta'] },
    wall: F(['#e8e2d4', '#9a6a4e', '#d8ceb8', '#8a4e3a'], { texture: 'brick', trim: '#f2ede2', window: { bay: 3.0, w: 1.1, h: 1.9, sill: 0.7 }, ground: 'door', bay: 0.5, quoins: true }) },
  // 15 High-street parade (1860-1939): shops below, brick and stone above, a cornice.
  { id: 'parade', floor: 3.3, chimney: { share: 0.6, color: '#6e4434' },
    roof: { pitch: 0.6, pitchFrom: 0.45, eaves: 0.2, mat: 'slate' },
    wall: F(['#9a5640', '#8a4a36', '#b89a78', '#a8906e'], { texture: 'brick', trim: '#e8dfcc', window: { bay: 2.4, w: 1.1, h: 1.8, sill: 0.8 }, ground: 'shop', cornice: true, bands: true }) },
  // 16 Victorian City office, bank and warehouse (1840-1914): Italianate stone, tall windows, a slate mansard on some.
  { id: 'commercial', floor: 3.8, chimney: { share: 0.5, color: '#6e5a4a' },
    roof: { pitch: 1.6, pitchFrom: 0.55, hip: 1, cap: 3.2, mansard: true, eaves: 0.3, mat: 'slate', dormers: { bay: 3.0 } },
    wall: F(['#cfc6b2', '#bdb4a0', '#a89f8c', '#9a8466'], { texture: 'stone', trim: '#e2dccc', window: { bay: 2.2, w: 1.3, h: 2.2, sill: 0.7, lit: 0.65 }, ground: 'shop', groundShare: 0.45, cornice: true }) },
  // 17 Dock and riverside warehouse (1800-1950): stock brick, small iron windows in a grid, a low slate roof.
  { id: 'warehouse', floor: 3.9,
    roof: { pitch: 0.35, eaves: 0.2, cap: 2.5, mat: 'slate' },
    wall: F(['#7e6a52', '#8a7458', '#6e5c48', '#94603e'], { texture: 'brick', trim: '#c8b8a0', window: { bay: 3.0, w: 1.3, h: 1.7, sill: 1.0, lit: 0.2 } }) },
  // 18 Red-brick mansion block, model dwellings, the first council blocks (1865-1914): five or six storeys, stone bands, gables.
  { id: 'mansion', floor: 3.1, chimney: { share: 0.85, color: '#6e3a2c' },
    roof: { pitch: 1.0, hip: 1, cap: 3.0, eaves: 0.2, mat: 'slate', dormers: { bay: 3.2 } },
    wall: F(['#9e4e38', '#a85a40', '#a8957a', '#b06a4c'], { texture: 'brick', trim: '#e8dccb', window: { bay: 2.4, w: 1.1, h: 1.8, sill: 0.8 }, ground: 'door', bands: true, bay: 0.4 }) },
  // 19 Interwar semi (1919-1939, Metro-land and the LCC cottage estates): pebbledash over brick, bay windows, a hipped clay-tile roof.
  { id: 'semi', floor: 2.8, chimney: { share: 0.9, color: '#7a4a38' },
    roof: { pitch: 0.9, eaves: 0.35, hip: 1, hipFrom: 0.4, deep: 0.25, mat: 'terracotta' },
    wall: F(['#d8d0bc', '#cfc6b0', '#e4dccb', '#9a6a50'], { texture: 'render', trim: '#f4f0e6', window: { bay: 2.8, w: 1.3, h: 1.3, sill: 0.9 }, ground: 'door', bay: 0.85 }) },
  // 20 Council flats (1925-1975): brick walk-ups with access decks, pitched or flat roofs.
  { id: 'councilFlats', floor: 2.9,
    roof: { pitch: 0.5, pitchFrom: 0.5, hip: 1, eaves: 0.25, mat: 'slate', flatBelow: 0.5 },
    wall: F(['#8a5a44', '#9a6a4e', '#7e6a56', '#a08a70'], { texture: 'brick', trim: '#e0dcd0', window: { bay: 2.6, w: 1.4, h: 1.4, sill: 0.9 }, ground: 'door', balconies: [1, 2, 3, 4, 5, 6, 7], cornice: false }) },
  // 21 Postwar estate slab and tower (1950-1980): concrete, balconies one side.
  { id: 'slab', floor: 2.8, roof: { pitch: 0, mat: 'flat' }, wall: { finish: 'slab' } },
  // 22 Postwar office (1955-1985): concrete frame, ribbon windows, shops or a podium below.
  { id: 'office60', floor: 3.5,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#a8a49a', '#9a968c', '#b8b4aa', '#8a867c'], { texture: 'concrete', trim: '#c8c6c0', window: { bay: 2.0, w: 1.85, h: 1.6, sill: 0.9, lit: 0.45 }, ground: 'shop', groundShare: 0.5, cool: true }) },
  // 23 Office of today (1985-): the City and Docklands - metal and stone cladding round floor-to-ceiling glass.
  { id: 'office', floor: 3.8,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c4c8c8', '#b0b8bc', '#d2d0ca', '#9ea8ae'], { texture: 'concrete', trim: '#8e979c', window: { bay: 1.7, w: 1.55, h: 2.5, sill: 0.55, lit: 0.6 }, ground: 'shop', groundShare: 0.4, cool: true }) },
  // 24 Portland stone office (Edwardian to 1939, and the 1980s' postmodern): rusticated base, cornice.
  { id: 'stoneOffice', floor: 3.8,
    roof: { pitch: 0.9, pitchFrom: 0.6, hip: 1, cap: 3.0, mansard: true, eaves: 0.3, mat: 'slate' },
    wall: F(PORTLAND, { texture: 'stone', trim: '#e6e0d2', window: { bay: 2.1, w: 1.35, h: 2.1, sill: 0.8, lit: 0.45 }, ground: 'rustic', cornice: true, cool: true }) },
  // 25 Flats of today (1995-): buff, red or grey brick, big windows, balconies, a set-back top.
  { id: 'newFlats', floor: 3.0,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c4ae84', '#8a5a44', '#b9b2a6', '#6e6a64'], { texture: 'brick', trim: '#d8d6d0', window: { bay: 2.4, w: 1.8, h: 2.2, sill: 0.3, lit: 0.5 }, ground: 'shop', groundShare: 0.35, balconies: [1, 3, 5, 7, 9] }) },
  // 26 Postwar house (1950-): brick, a concrete-tile roof at a low pitch.
  { id: 'modernHouse', floor: 2.7, chimney: { share: 0.25, color: '#7a5a48' },
    roof: { pitch: 0.55, eaves: 0.3, hip: 1, hipFrom: 0.6, mat: 'mixed-modern' },
    wall: F(['#9a6a4e', '#b08a6a', '#8a5a44', '#c8bca8'], { texture: 'brick', trim: '#f2f0ea', window: { bay: 3.0, w: 1.6, h: 1.3, sill: 0.9 }, ground: 'door' }) },
  // 27 Parish church: ragstone, then Wren's Portland stone, then Victorian stone; a steep lead roof.
  { id: 'church', floor: 7.5,
    roof: { pitch: 1.05, eaves: 0.3, mat: 'slate' },
    wall: F(['#b8b2a0', '#a8a290', '#cfc9b8', '#9a9484'], { texture: 'stone', trim: '#d8d2c2', window: { bay: 4.0, w: 1.6, h: 4.2, sill: 1.6, lit: 0.3 }, quoins: true }) },
  // 28 Church tower and spire.
  { id: 'steeple', floor: 6.5,
    roof: { pitch: 3.2, eaves: 0.1, hip: 1, mat: 'slate', alt: [0.8, 'copper'] },
    wall: F(['#c4beac', '#b0aa98', '#d6d0c0'], { texture: 'stone', trim: '#ded8c8', window: { bay: 3.0, w: 0.9, h: 2.4, sill: 1.4, lit: 0.15 }, quoins: true }) },
  // 29 Works and sheds (gasworks, the Lea's and the Royal Docks' factories, Park Royal): steel, north lights.
  { id: 'shed', floor: 6.5,
    roof: { pitch: 0.22, eaves: 0.3, cap: 3, mat: 'sawtooth', alt: [0.5, 'metal'] },
    wall: { finish: 'factory' } },
  // 30 Paved and grassed ground between the slabs of an estate (dark, like the ground around it).
  { id: 'lawn', floor: 1, height: 0.05,
    roof: { pitch: 0, mat: 'tar' },
    wall: F(['#56604a'], { texture: 'concrete', window: NONE }) },
  // 31 Churchyard and garden wall.
  { id: 'wall', floor: 2.2, height: 2.2,
    roof: { pitch: 0.4, eaves: 0.05, mat: 'slate' },
    wall: F(['#8a7a62', '#7e6a54', '#a09482'], { texture: 'brick', window: NONE }) },
];

// ---------------------------------------------------------------- geography
/** km per degree at 51.5 N. */
const KX = 69.3, KZ = 111.25;
type Pt = [number, number];
type Box = [number, number, number, number];
type Circle = [number, number, number];

function inRing(r: Pt[], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inBox = (b: Box, lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
const km = (lon: number, lat: number, l2: number, a2: number) => Math.hypot((lon - l2) * KX, (lat - a2) * KZ);
const near = (list: Circle[], lon: number, lat: number) => list.some(([l, a, r]) => km(lon, lat, l, a) < r);
const anyBox = (list: Box[], lon: number, lat: number) => list.some((b) => inBox(b, lon, lat));

/** The Roman and medieval wall (c. 200), with the river front from Blackfriars to the Tower. */
const WALL: Pt[] = [
  [-0.0758, 51.5082], [-0.0753, 51.5112], [-0.0768, 51.5138], [-0.079, 51.5153], [-0.0815, 51.5167], [-0.086, 51.5179], [-0.0905, 51.5185],
  [-0.095, 51.5184], [-0.0976, 51.5176], [-0.0992, 51.5166], [-0.1012, 51.5156], [-0.1035, 51.5141], [-0.1046, 51.5117], [-0.1042, 51.5104],
  [-0.096, 51.5097], [-0.087, 51.5085], [-0.08, 51.5077],
];
/** The City's liberties beyond the wall: Smithfield and Farringdon to Temple Bar, Bishopsgate and Portsoken. */
const LIBERTIES: Box[] = [[-0.1115, 51.5105, -0.1035, 51.5195], [-0.104, 51.5155, -0.088, 51.5215], [-0.088, 51.5165, -0.077, 51.5205], [-0.0775, 51.5085, -0.0705, 51.5155]];
/** Londinium south of the bridge. */
const SOUTHWARK_ROMAN: Circle = [-0.0895, 51.5045, 0.45];
/** Saxon Lundenwic (c. 600-886), on the Strand and Covent Garden. */
const LUNDENWIC: Box = [-0.1285, 51.508, -0.1105, 51.5165];
/** The medieval suburbs: Southwark, Westminster, the Strand and Holborn, Clerkenwell, Shoreditch, Whitechapel. */
const OLD: Circle[] = [[-0.091, 51.502, 0.75], [-0.1265, 51.4995, 0.6], [-0.119, 51.5125, 0.8], [-0.112, 51.5185, 0.55], [-0.104, 51.5235, 0.45], [-0.078, 51.5235, 0.45], [-0.066, 51.515, 0.55]];

/** The great estates' Georgian brick: Mayfair, St James's, Soho, Marylebone, Fitzrovia, Bloomsbury, Clerkenwell and Islington's squares. */
const SQUARES: Box[] = [
  [-0.158, 51.504, -0.138, 51.5155], [-0.142, 51.502, -0.129, 51.509], [-0.139, 51.5105, -0.128, 51.517], [-0.168, 51.5135, -0.141, 51.528],
  [-0.141, 51.5155, -0.131, 51.5235], [-0.134, 51.516, -0.112, 51.53], [-0.112, 51.522, -0.096, 51.536], [-0.112, 51.531, -0.096, 51.545],
  [-0.08, 51.517, -0.07, 51.523], // Spitalfields' weavers' houses
  [-0.021, 51.474, 0.012, 51.485], // Greenwich
];
/** Regency and early Victorian stucco: Belgravia, Pimlico, Knightsbridge and South Kensington, Bayswater and Notting Hill, Regent's Park. */
const STUCCO: Box[] = [
  [-0.166, 51.492, -0.146, 51.503], [-0.148, 51.484, -0.128, 51.4965], [-0.2, 51.488, -0.162, 51.502], [-0.212, 51.506, -0.168, 51.5185],
  [-0.162, 51.522, -0.141, 51.537],
];
/** Wealthy suburbs of villas. */
const VILLAS: Circle[] = [
  [-0.176, 51.556, 1.2], [-0.147, 51.572, 0.8], [-0.173, 51.534, 0.75], [-0.205, 51.503, 0.5], [-0.302, 51.459, 1.4], [-0.215, 51.424, 1.6],
  [-0.084, 51.446, 1.2], [0.009, 51.467, 0.9], [-0.242, 51.473, 0.7], [0.067, 51.415, 1.2], [-0.183, 51.578, 0.7], [-0.257, 51.513, 0.6],
  [-0.142, 51.59, 0.7], [-0.074, 51.418, 0.9], [0.035, 51.405, 1.0], [-0.335, 51.57, 0.6], [-0.27, 51.405, 1.2],
];
/** Workers' London: the East End, the south bank's Southwark, Bermondsey, Lambeth and Walworth, Battersea, Somers Town and Kentish Town, West Ham and Canning Town, Notting Dale. */
const EAST: Box[] = [
  [-0.078, 51.505, 0.0, 51.538], [-0.121, 51.474, -0.03, 51.501], [-0.18, 51.462, -0.14, 51.48], [-0.145, 51.53, -0.12, 51.553],
  [0.0, 51.505, 0.06, 51.545], [-0.218, 51.508, -0.205, 51.518], [-0.042, 51.47, -0.015, 51.49], [-0.075, 51.538, -0.04, 51.555],
];
/** Docks, wharves and works. */
const DOCKS: Box[] = [
  [-0.075, 51.502, -0.045, 51.5085], // St Katharine and the London Docks, Wapping
  [-0.045, 51.5035, -0.03, 51.5115], // Shadwell and Limehouse
  [-0.03, 51.485, 0.012, 51.5115], // the Isle of Dogs
  [-0.05, 51.49, -0.025, 51.503], // the Surrey Docks
  [0.012, 51.497, 0.085, 51.512], // the Royal Docks, Silvertown
  [-0.032, 51.524, 0.002, 51.555], // the Lea valley, Stratford, Hackney Wick
  [-0.005, 51.49, 0.02, 51.506], // the Greenwich peninsula's gasworks
  [-0.162, 51.472, -0.118, 51.485], // Nine Elms and Battersea
  [-0.106, 51.5035, -0.075, 51.5075], // Bankside's wharves
  [0.055, 51.488, 0.1, 51.498], // Woolwich Arsenal
  [0.06, 51.505, 0.1, 51.52], // Beckton gasworks
  [-0.13, 51.533, -0.12, 51.542], // the King's Cross goods yard
  [-0.288, 51.52, -0.255, 51.54], // Park Royal
  [-0.335, 51.48, -0.29, 51.494], // the Great West Road
  [-0.04, 51.472, -0.02, 51.484], // Deptford's yards
];
/** The LCC's cottage estates (1920-1935): Becontree, St Helier, Downham, Watling, Bellingham, Roehampton. */
const COTTAGE_ESTATES: Circle[] = [[0.135, 51.548, 2.0], [-0.18, 51.385, 1.0], [0.01, 51.425, 0.8], [-0.265, 51.615, 0.7], [-0.025, 51.428, 0.6], [-0.24, 51.455, 0.4]];
/** Hills, where streets wander and houses stand in gardens. */
const HILLS: Circle[] = [
  [-0.168, 51.562, 1.2], [-0.149, 51.572, 0.7], [-0.143, 51.59, 0.7], [-0.073, 51.42, 1.2], [0.072, 51.468, 0.9], [-0.336, 51.572, 0.6],
  [-0.053, 51.44, 0.7], [0.0, 51.475, 0.5],
];

/** The character of a place: who built what there, and when. */
type Char = 'city' | 'strand' | 'old' | 'squares' | 'stucco' | 'villas' | 'east' | 'docks' | 'cottages' | 'inner' | 'outer';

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
  if (inRing(WALL, lon, lat) || anyBox(LIBERTIES, lon, lat)) return 'city';
  if (anyBox(DOCKS, lon, lat)) return 'docks';
  if (inBox(LUNDENWIC, lon, lat)) return 'strand';
  if (near(OLD, lon, lat)) return 'old';
  if (anyBox(STUCCO, lon, lat)) return 'stucco';
  if (anyBox(SQUARES, lon, lat)) return 'squares';
  if (near(VILLAS, lon, lat)) return 'villas';
  if (anyBox(EAST, lon, lat)) return 'east';
  if (near(COTTAGE_ESTATES, lon, lat)) return 'cottages';
  return km(lon, lat, -0.0918, 51.513) < 7.5 ? 'inner' : 'outer';
}
const charZone = (...cs: Char[]): Area => ({ test: (lon, lat) => cs.includes(charAt(lon, lat)) });
const roman = (lon: number, lat: number) => inRing(WALL, lon, lat) || km(lon, lat, SOUTHWARK_ROMAN[0], SOUTHWARK_ROMAN[1]) < SOUTHWARK_ROMAN[2];

/** Rough boxes of the Great Fire and the Blitz's worst nights (destruction.json): only to keep room in a lot's history for them. */
const FIRE: Box = [-0.1106, 51.5081, -0.0791, 51.5178];
const BLITZ: Box[] = [[-0.0519, 51.4932, -0.0324, 51.5031], [-0.03, 51.4979, -0.0081, 51.5087], [0.0054, 51.5002, 0.0473, 51.5112], [-0.0723, 51.5059, -0.0491, 51.5103], [-0.0793, 51.4997, -0.0638, 51.5042], [-0.0999, 51.5141, -0.0881, 51.5222]];

// ---------------------------------------------------------------- the postwar estates
/**
 * Council estates that replaced terraces (or filled fields): [lon, lat,
 * radius m, cleared, built, storeys]. For the CityConfig: list
 * LONDON_FABRIC_RESERVED in `reserved()`, so the old streets are cleared.
 */
const ESTATES: [number, number, number, number, number, number][] = [
  [-0.1428, 51.4855, 250, 1946, 1962, 9], // Churchill Gardens, Pimlico
  [-0.0164, 51.5126, 240, 1949, 1956, 4], // Lansbury, Poplar (the Festival's live architecture)
  [-0.0947, 51.5232, 110, 1952, 1962, 6], // Golden Lane
  [-0.0435, 51.5195, 220, 1948, 1958, 6], // the Ocean Estate, Stepney
  [-0.2439, 51.4517, 380, 1952, 1959, 11], // the Alton Estate, Roehampton
  [-0.1, 51.484, 180, 1957, 1961, 7], // the Brandon Estate, Kennington
  [-0.1055, 51.4685, 190, 1954, 1957, 10], // the Loughborough Estate, Brixton
  [-0.0838, 51.4856, 290, 1963, 1977, 10], // the Aylesbury Estate, Walworth
  [-0.0932, 51.492, 170, 1970, 1974, 8], // the Heygate Estate (cleared 2011-14 for Elephant Park)
  [-0.0335, 51.4865, 200, 1963, 1973, 8], // the Pepys Estate, Deptford
  [-0.1795, 51.4808, 140, 1969, 1977, 12], // World's End, Chelsea
  [-0.073, 51.478, 280, 1967, 1972, 5], // North Peckham
  [-0.0718, 51.5414, 180, 1966, 1971, 5], // Holly Street, Dalston
  [-0.0833, 51.5989, 190, 1967, 1973, 6], // Broadwater Farm
  [0.026, 51.461, 280, 1968, 1972, 6], // the Ferrier Estate, Kidbrooke
  [0.12, 51.502, 800, 1967, 1978, 6], // Thamesmead, on the Erith marshes
];

/** The estates' ground for CityConfig.reserved(): cleared, then rebuilt as slabs after. */
export const LONDON_FABRIC_RESERVED: Reserved[] = ESTATES.map(([lon, lat, r, from, to]) => [lon, lat, r, from, to]);

let wired: boolean | null = null;
/** Does the config list the estates (so the engine clears the old streets at the right time)? */
function estatesWired(): boolean {
  if (wired === null) {
    const g = reservedGround();
    wired = LONDON_FABRIC_RESERVED.some((s) => g.includes(s));
  }
  return wired;
}
/** Inside an estate built by year y: 'void' (lawns) or the slabs' storeys. */
function estate(lon: number, lat: number, y: number): 'void' | number | null {
  if (y < 1946) return null;
  for (const [sl, sa, r, from, built, storeys] of ESTATES) {
    if (y < (estatesWired() ? from - 0.2 : built)) continue;
    const dx = (lon - sl) * KX * 1000, dz = (lat - sa) * KZ * 1000;
    if (dx * dx + dz * dz > r * r) continue;
    // Slabs some 60 x 13 m on a 72 x 50 m lattice, turned with the estate.
    const a = (sl * 977 + sa * 331) % 1.2;
    const u = dx * Math.cos(a) + dz * Math.sin(a), v = -dx * Math.sin(a) + dz * Math.cos(a);
    const fu = (((u / 72) % 1) + 1) % 1, fv = (((v / 50) % 1) + 1) % 1;
    return fu < 0.84 && fv < 0.26 ? storeys : 'void';
  }
  return null;
}

// ---------------------------------------------------------------- what stands on a lot
type Out = { type: string; floors: number };

/**
 * The windows in which a lot may be rebuilt (by its owners, not by fire or
 * bombs), each [from, to, only for lots first built before]. The engine
 * offers every lot each window its birth allows; `pick` keeps the old
 * building or not. A lot holds at most 8 buildings in its history, so the
 * optional windows give way when the essential ones (and the fires and
 * bombs that may yet come) need the room.
 */
const W = {
  romanEnd: [400, 450, 400],
  lundenwic: [600, 700, 600],
  alfred: [886, 1060, 880],
  strand: [1150, 1320, 1150],
  tudor: [1480, 1640, 1560],
  georgian: [1720, 1800, 1740],
  victorian: [1835, 1905, 1870],
  interwar: [1920, 1939, 1915],
  postwar: [1957, 1978, 1950],
  today: [1985, 2022, 1990],
} as const satisfies Record<string, readonly [number, number, number]>;
type WinId = keyof typeof W;
const WIN_IDS = Object.keys(W) as WinId[];
const win = (...ids: WinId[]): Renewal[] => ids.map((id) => [W[id][0], W[id][1], 1, 0, W[id][2]]);

/** The window a renewal at year y is in (null: a first building or a rebuild after a disaster). */
function windowAt(role: Role, y: number): WinId | null {
  const ids = ROLE_WINDOWS[role] ?? [];
  for (const id of ids) if (y >= W[id][0] && y <= W[id][1]) return id;
  return null;
}
const MAIN: WinId[] = WIN_IDS;
const HOUSE: WinId[] = ['georgian', 'victorian', 'interwar', 'postwar', 'today'];
const CHURCH: WinId[] = ['romanEnd', 'lundenwic', 'alfred', 'victorian', 'today'];
const ROLE_WINDOWS: Partial<Record<Role, WinId[]>> = {
  front: MAIN, back: MAIN, row: MAIN, house: HOUSE,
  religious: CHURCH, gate: CHURCH, hall: CHURCH, wall: CHURCH,
  factory: ['victorian', 'interwar', 'today'], slab: ['today'], office: ['postwar', 'today'],
};

/** Is a window one the lot must keep room for? */
function essential(id: WinId, st: LotState): boolean {
  switch (id) {
    case 'romanEnd':
    case 'alfred':
    case 'victorian':
    case 'today':
      return true;
    case 'lundenwic':
    case 'strand':
      return st.ch === 'strand';
    case 'postwar':
      // A bomb site waiting to be built on.
      return st.last.type === 'void';
    default:
      return false;
  }
}

interface LotState {
  c: PickCtx;
  role: Role;
  ch: Char;
  birth: number;
  /** Buildings so far in the lot's history (as the engine counts them, or more). */
  n: number;
  last: Out;
  lastS: number;
  /** A random number for the lot's parcel (neighbours are rebuilt together). */
  parcel: (salt: number) => number;
}
let cur: LotState | null = null;

/** A random number per parcel (some 24 x 30 m) and salt. */
function parcelHash(lon: number, lat: number, salt: number): number {
  const i = Math.floor((lon * KX * 1000) / 24), j = Math.floor((lat * KZ * 1000) / 30);
  let h = (i * 374761393 + j * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** How many buildings the lot must still keep room for after year y. */
function needAhead(st: LotState, y: number): number {
  let n = 0;
  for (const id of ROLE_WINDOWS[st.role] ?? []) if (W[id][0] > y && st.birth < W[id][2] && essential(id, st)) n++;
  const lon = st.c.lon, lat = st.c.lat;
  if (y < 1666.6 && inBox(FIRE, lon, lat)) n++;
  if (y < 1940.6 && anyBox(BLITZ, lon, lat)) n++;
  return n;
}

const MAX_GENS = 8;

function pick(role: Role, y: number, c: PickCtx): Out {
  if (!cur || cur.c !== c) {
    const ch = charAt(c.lon, c.lat);
    cur = { c, role, ch, birth: y, n: 0, last: { type: '', floors: 0 }, lastS: -1e9, parcel: (s) => parcelHash(c.lon, c.lat, s) };
  }
  const st = cur;
  const id = st.n ? windowAt(role, y) : null;
  if (id) {
    // A renewal: the engine skips it within 6 years of the last building.
    if (y < st.lastS + 6 || st.n >= MAX_GENS) return st.last;
    // Optional windows only while there is room for what must still come.
    if (!essential(id, st) && st.n + needAhead(st, y) + 1 > MAX_GENS) return st.last;
  }
  const out = build(role, y, c, st, id);
  if (!st.n || !id || out.type !== st.last.type || Math.abs(out.floors - st.last.floors) >= 1) {
    st.n++;
    st.last = out;
    st.lastS = id ? y + 0.6 : y;
  }
  return out;
}

const fl = (c: PickCtx, a: number, b: number) => a + Math.floor(c.R() * (b - a + 1));
const keep = (st: LotState): Out => st.last;

/** What the lot gets: its first building, a rebuild after a fire or bombs, or (id) a renewal - which may keep what stands. */
function build(role: Role, y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const ch = st.ch;
  const k = c.k;
  // Churches and their precincts.
  if (role === 'religious' || role === 'gate' || role === 'hall' || role === 'wall') return precinct(role, y, c, st, id);
  if (role === 'factory') return works(y, c, st, id);
  if (role === 'slab') {
    if (id === 'today') return st.parcel(71) < 0.3 ? { type: 'newFlats', floors: fl(c, 6, 10) } : keep(st);
    return y < 1958 ? { type: 'councilFlats', floors: Math.max(4, Math.min(6, c.base || 5)) } : { type: 'slab', floors: c.base || fl(c, 5, 12) };
  }
  if (role === 'office') return id === 'today' || y > 1985 ? { type: 'office', floors: fl(c, 7, 12) } : { type: 'office60', floors: fl(c, 6, 10) };

  // The postwar estates take over their ground.
  const es = estate(c.lon, c.lat, y);
  if (es != null && !(id === 'today' && st.last.type !== 'slab' && st.last.type !== 'lawn')) {
    if (id === 'today' && st.last.type === 'lawn') return keep(st);
    if (id === 'today' && !(st.parcel(73) < (c.lon > -0.1 && c.lon < -0.08 && c.lat < 51.495 ? 0.8 : 0.15))) return keep(st);
    if (id === 'today') return { type: 'newFlats', floors: fl(c, 5, 9) };
    // Houses in their gardens become the estate's low-rise terraces; the rest slabs and open ground.
    if (role === 'house') return es === 'void' ? { type: 'modernHouse', floors: 2 } : { type: 'councilFlats', floors: 3 };
    if (es === 'void') return { type: 'lawn', floors: 1 };
    return { type: y < 1956 ? 'councilFlats' : 'slab', floors: es };
  }

  // ---- Before the Normans: Londinium, its ruins, Lundenwic.
  if (id === 'lundenwic' && ch !== 'strand') return keep(st);
  if (y < 886) {
    if (y < 410 && roman(c.lon, c.lat)) {
      if (c.R() < (role === 'front' ? 0.2 : 0.65)) return { type: 'void', floors: 1 };
      return { type: 'roman', floors: k > 0.55 && c.R() < 0.3 ? 2 : 1 };
    }
    if (ch === 'strand' && y >= 600) return c.R() < (role === 'front' ? 0.75 : 0.35) ? { type: 'saxon', floors: 1 } : { type: 'void', floors: 1 };
    if (roman(c.lon, c.lat)) return { type: role === 'front' && c.R() < 0.7 ? 'ruin' : 'void', floors: 1 };
    return { type: 'void', floors: 1 };
  }
  // Alfred refounds the town inside the walls; Lundenwic is left to become the "old town", Aldwych.
  if (y < 1150 && ch === 'strand') return { type: 'void', floors: 1 };

  if (ch === 'city' || ch === 'old' || ch === 'strand' || st.birth < 1600) return oldTown(role, y, c, st, id);
  return newTown(role, y, c, st, id);
}

/** The City, the Strand, Southwark, Westminster and the other medieval suburbs. */
function oldTown(role: Role, y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const o = oldTownLot(role, y, c, st, id);
  // The ranges in the courts behind the street fronts are thin: they stay low.
  const cap = role === 'row' ? 4 : role === 'back' ? 5 : 99;
  return o.floors > cap ? { type: o.type, floors: cap } : o;
}
function oldTownLot(role: Role, y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const ch = st.ch;
  const city = ch === 'city';
  const k = c.k;
  const back = role !== 'front';
  const P = (s: number) => st.parcel(s);
  if (y < 1480) {
    if (id === 'strand' && st.last.type !== 'void') return keep(st);
    return { type: 'medieval', floors: back ? fl(c, 1, 2) : city ? fl(c, 2, 3) : fl(c, 1, 2) };
  }
  if (y < 1666.6) {
    if (id === 'tudor' && P(11) > (city ? 0.85 : 0.6)) return keep(st);
    return { type: 'tudor', floors: back ? fl(c, 2, 3) : city ? fl(c, 3, 4) : fl(c, 2, 3) };
  }
  if (y < 1720) return { type: 'stuart', floors: back ? fl(c, 2, 3) : city ? fl(c, 3, 4) : fl(c, 2, 4) };
  if (y < 1835) {
    if (id === 'georgian' && P(12) > (city ? 0.35 : 0.5)) return keep(st);
    if (!back || c.R() < 0.5) return { type: 'georgianShop', floors: city ? fl(c, 3, 4) : fl(c, 3, 4) };
    return { type: 'georgian', floors: fl(c, 3, 4) };
  }
  if (y < 1915) {
    // The Victorian City: banks, offices and warehouses; elsewhere shops, warehouses by the river, model dwellings.
    const timber = st.last.type === 'medieval' || st.last.type === 'tudor';
    if (city) {
      if (id === 'victorian' && P(13) > (timber ? 0.97 : 0.85)) return keep(st);
      return { type: P(14) < 0.12 ? 'warehouse' : 'commercial', floors: fl(c, 4, 6) };
    }
    if (id === 'victorian' && P(13) > (timber ? 0.96 : ch === 'docks' ? 0.25 : 0.6)) return keep(st);
    if (ch === 'docks' || (c.lat < 51.5065 && c.lat > 51.501 && P(15) < 0.5)) return { type: 'warehouse', floors: fl(c, 4, 6) };
    if (P(16) < 0.25) return { type: 'mansion', floors: fl(c, 5, 6) };
    if (P(16) < 0.3 + 0.5 * k) return { type: 'commercial', floors: fl(c, 4, 5) };
    return { type: 'parade', floors: fl(c, 3, 4) };
  }
  if (y < 1945) {
    if (id === 'interwar' && P(17) > (city ? 0.35 : 0.2)) return keep(st);
    if (!id) return { type: 'stoneOffice', floors: fl(c, 5, 8) };
    return { type: city || P(18) < 0.6 ? 'stoneOffice' : 'councilFlats', floors: fl(c, 5, 7) };
  }
  if (y < 1985) {
    // Blitz rebuilds and the postwar office boom.
    if (id === 'postwar' && st.last.type !== 'void' && P(19) > (city ? 0.55 : 0.25)) return keep(st);
    // The City's bomb sites mostly wait for the late-1950s plans (London Wall, the Barbican).
    if (city && !id && y < 1957 && P(23) < 0.6) return { type: 'void', floors: 1 };
    if (city) return { type: 'office60', floors: fl(c, 5, 7 + Math.round(2 * k)) };
    return P(20) < 0.45 + 0.3 * k ? { type: 'office60', floors: fl(c, 5, 9) } : { type: 'councilFlats', floors: fl(c, 4, 6) };
  }
  if (id === 'today' && P(21) > (city ? 0.65 : 0.25)) return keep(st);
  if (city) {
    const r = P(22);
    return { type: r < 0.06 ? 'newFlats' : r < 0.32 ? 'stoneOffice' : 'office', floors: fl(c, 6, 8 + Math.round(3 * k)) };
  }
  return P(22) < 0.5 ? { type: 'newFlats', floors: fl(c, 5, 10) } : { type: 'office', floors: fl(c, 6, 11) };
}

/** Everywhere the town reached after the Middle Ages. */
function newTown(role: Role, y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const ch = st.ch;
  const k = c.k;
  const P = (s: number) => st.parcel(s);
  const street = c.nearRoad < 2.4 && y >= Math.max(1850, c.roadFrom);
  const house = role === 'house';
  const inner = km(c.lon, c.lat, -0.0918, 51.513) < 7;

  // First building, or a rebuild after bombs.
  if (!id) {
    if (y < 1700) return house ? { type: 'village', floors: fl(c, 1, 2) } : { type: y < 1667 ? 'tudor' : 'stuart', floors: fl(c, 2, 3) };
    if (y < 1840) {
      if (ch === 'stucco' && y >= 1800) return { type: 'stucco', floors: fl(c, 4, 5) };
      if (ch === 'squares' || ch === 'stucco') return { type: 'georgian', floors: fl(c, 3, 4) };
      if (ch === 'villas' || ch === 'outer' || house) return { type: house ? (y < 1790 ? 'village' : 'villa') : 'georgian', floors: fl(c, 2, 3) };
      if (ch === 'east' || ch === 'docks') return { type: 'cottage', floors: 2 };
      return { type: P(31) < 0.4 ? 'cottage' : 'georgian', floors: fl(c, 2, 3) };
    }
    if (y < 1919) {
      if (street && !house && P(32) < 0.75) return { type: 'parade', floors: fl(c, 3, 4) };
      if (ch === 'stucco' && y < 1870) return { type: 'stucco', floors: fl(c, 4, 5) };
      if (ch === 'villas' || house) return { type: 'villa', floors: fl(c, 2, 3) };
      if (ch === 'squares') return { type: y < 1875 ? 'terrace' : 'mansion', floors: y < 1875 ? fl(c, 3, 4) : fl(c, 5, 6) };
      if (ch === 'east' || ch === 'docks') return y < 1880 || P(33) < 0.5 ? { type: 'cottage', floors: 2 } : { type: 'bayTerrace', floors: 2 };
      if (y < 1875) return { type: 'terrace', floors: P(34) < 0.6 ? 2 : 3 };
      return { type: 'bayTerrace', floors: P(34) < 0.75 ? 2 : 3 };
    }
    if (y < 1945) {
      if (street && P(35) < 0.6) return { type: 'parade', floors: fl(c, 2, 3) };
      if (ch === 'villas') return { type: 'villa', floors: 2 };
      if (ch === 'east' || ch === 'squares' || ch === 'stucco' || (inner && !house)) return { type: 'councilFlats', floors: fl(c, 4, 5) };
      return { type: 'semi', floors: 2 };
    }
    // After the war: rebuilt bomb sites, new houses at the edge.
    if (y < 1985) {
      if (inner || ch === 'east' || ch === 'docks') return P(36) < 0.35 && y >= 1955 ? { type: 'slab', floors: fl(c, 6, 11) } : { type: 'councilFlats', floors: fl(c, 4, 6) };
      return { type: 'modernHouse', floors: 2 };
    }
    if (inner || k > 0.4) return { type: 'newFlats', floors: fl(c, 4, 7 + Math.round(5 * k)) };
    return { type: 'modernHouse', floors: 2 };
  }

  // Renewals: most of London keeps its houses; some parts were rebuilt again and again.
  const last = st.last.type;
  // The great estates and the villa suburbs: kept (and, from 1967, conservation areas).
  const kept = ch === 'squares' || ch === 'stucco' || ch === 'villas';
  switch (id) {
    case 'georgian':
      // Villages grow into Georgian towns.
      if (last === 'village' && P(41) < 0.4) return { type: house ? 'village' : 'georgianShop', floors: fl(c, 2, 3) };
      if ((last === 'tudor' || last === 'stuart') && P(41) < 0.5) return { type: 'georgianShop', floors: fl(c, 3, 4) };
      return keep(st);
    case 'victorian':
      if ((last === 'village' || last === 'tudor' || last === 'stuart' || last === 'georgianShop') && P(42) < 0.55) return street || !house ? { type: 'parade', floors: fl(c, 3, 4) } : { type: 'villa', floors: 3 };
      if (ch === 'squares' && P(42) < 0.22) return { type: 'mansion', floors: fl(c, 5, 6) };
      if (ch === 'east' && (last === 'cottage' || last === 'georgian') && P(42) < 0.12) return { type: 'mansion', floors: fl(c, 5, 6) };
      if (street && !house && last !== 'parade' && P(43) < 0.35) return { type: 'parade', floors: fl(c, 3, 4) };
      return keep(st);
    case 'interwar':
      if (ch === 'squares' && P(44) < 0.15) return { type: 'stoneOffice', floors: fl(c, 5, 7) };
      if ((ch === 'east' || ch === 'docks') && P(44) < 0.12) return { type: 'councilFlats', floors: fl(c, 4, 5) };
      if (k > 0.5 && P(44) < 0.15) return { type: 'stoneOffice', floors: fl(c, 5, 7) };
      return keep(st);
    case 'postwar': {
      // Slum clearance and the office boom.
      const old = last === 'cottage' || last === 'terrace' || last === 'georgian' || last === 'bayTerrace' || last === 'village';
      if ((ch === 'east' || ch === 'docks') && old && P(45) < 0.4) return P(46) < 0.3 ? { type: 'slab', floors: fl(c, 6, 10) } : { type: 'councilFlats', floors: fl(c, 4, 6) };
      if (inner && old && P(45) < 0.14) return { type: 'councilFlats', floors: fl(c, 4, 6) };
      if (k > 0.45 && !house && P(45) < (kept ? 0.08 : 0.25)) return { type: 'office60', floors: fl(c, 5, 6 + Math.round(4 * k)) };
      if (house && !inner && P(45) < 0.04) return { type: 'modernHouse', floors: 2 };
      return keep(st);
    }
    case 'today': {
      // Docklands, the City fringes, the new flats along the railways and high streets.
      if (ch === 'docks' && P(47) < 0.7) return k > 0.55 ? { type: 'office', floors: fl(c, 6, 11) } : { type: 'newFlats', floors: fl(c, 5, 10) };
      if (k > 0.5 && !house && P(47) < (kept ? 0.08 : 0.35)) return P(48) < 0.5 ? { type: 'office', floors: fl(c, 6, 10) } : { type: 'newFlats', floors: fl(c, 5, 9) };
      if ((last === 'slab' || last === 'councilFlats') && P(47) < 0.15) return { type: 'newFlats', floors: fl(c, 5, 8) };
      if (inner && !house && P(47) < 0.07) return { type: 'newFlats', floors: fl(c, 4, 7) };
      if (house && P(47) < 0.05) return { type: inner ? 'newFlats' : 'modernHouse', floors: inner ? fl(c, 3, 5) : 2 };
      return keep(st);
    }
    default:
      return keep(st);
  }
}

/** Parish churches, their towers, halls and churchyard walls. */
function precinct(role: Role, y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const P = (s: number) => st.parcel(s);
  if (id === 'lundenwic' && st.ch !== 'strand') return keep(st);
  if (y < 886) {
    if (y < 410 && roman(c.lon, c.lat)) return role === 'religious' ? { type: 'roman', floors: 2 } : role === 'hall' ? { type: 'roman', floors: 1 } : { type: 'void', floors: 1 };
    if (st.ch === 'strand' && y >= 600) return role === 'religious' ? { type: 'saxon', floors: 1 } : { type: 'void', floors: 1 };
    return { type: role === 'religious' && roman(c.lon, c.lat) ? 'ruin' : 'void', floors: 1 };
  }
  if (id === 'victorian') {
    // Churches pulled down for offices (the City lost some twenty, 1860-1900).
    if (st.ch === 'city' && P(51) < 0.15) return { type: 'commercial', floors: fl(c, 4, 6) };
    return keep(st);
  }
  if (id === 'today') return keep(st);
  // Rebuilt after a fire or bombs: Wren's churches; after the Blitz some stay ruins, some give way to offices.
  if (y > 1941 && y < 1975 && !id && P(52) < 0.25) return role === 'religious' ? { type: 'office60', floors: fl(c, 5, 8) } : { type: 'void', floors: 1 };
  switch (role) {
    case 'religious':
      return { type: 'church', floors: 1 };
    case 'gate':
      return { type: 'steeple', floors: y < 1666.6 ? fl(c, 2, 3) : fl(c, 3, 5) };
    case 'hall':
      // Vestry, church hall, almshouse: a low range beside the church.
      return { type: 'church', floors: 1 };
    default:
      return { type: 'wall', floors: 1 };
  }
}

/** Docks, wharves and works. */
function works(y: number, c: PickCtx, st: LotState, id: WinId | null): Out {
  const P = (s: number) => st.parcel(s);
  const ch = st.ch;
  const river = ch === 'docks' || ch === 'city' || ch === 'old';
  if (y < 1700) return { type: c.R() < 0.6 ? 'tudor' : 'void', floors: 2 };
  if (id === 'today') {
    if (P(61) < (ch === 'docks' ? 0.85 : 0.6)) return c.k > 0.5 ? { type: 'office', floors: fl(c, 6, 11) } : { type: 'newFlats', floors: fl(c, 5, 10) };
    return keep(st);
  }
  if (id === 'interwar') return P(62) < 0.3 ? { type: 'shed', floors: 1 } : keep(st);
  if (id === 'victorian') return st.last.type === 'warehouse' || P(63) < 0.4 ? keep(st) : { type: river ? 'warehouse' : 'shed', floors: river ? fl(c, 4, 7) : 1 };
  if (y < 1880) return river && P(64) < 0.75 ? { type: 'warehouse', floors: fl(c, 4, 7) } : { type: 'warehouse', floors: fl(c, 2, 3) };
  if (y < 1985) return river && P(64) < 0.45 ? { type: 'warehouse', floors: fl(c, 4, 6) } : { type: 'shed', floors: 1 };
  return c.k > 0.5 ? { type: 'office', floors: fl(c, 6, 11) } : { type: P(65) < 0.6 ? 'newFlats' : 'shed', floors: fl(c, 1, 8) };
}

// ---------------------------------------------------------------- the plan
const deg = (lon0: number, lat0: number, lon1: number, lat1: number) => (Math.atan2(-(lat1 - lat0) * KZ, (lon1 - lon0) * KX) * 180) / Math.PI;
/** Oxford Street, Marble Arch to St Giles: Mayfair's and Soho's grid. */
const OXFORD = deg(-0.1589, 51.5131, -0.13, 51.5165);
/** Gower Street and Harley Street: Bloomsbury's and Marylebone's blocks run along them. */
const GOWER = deg(-0.1355, 51.525, -0.1318, 51.5185);
/** Eaton Square: Belgravia. */
const EATON = deg(-0.1597, 51.4952, -0.1505, 51.4985);
/** Belgrave Road: Cubitt's Pimlico. */
const PIMLICO = deg(-0.1443, 51.4935, -0.1335, 51.4875);
/** Cheapside: the City's spine (the Roman grid ran with the river). */
const CHEAPSIDE = deg(-0.0985, 51.5143, -0.0905, 51.5136);

const box = (b: Box): Area => ({ box: b });

export const fabricStyle: FabricStyle = {
  id: 'london',
  types: TYPES,
  districtSize: 650,
  kmPerDegree: [KX, KZ],
  upland: (lon, lat) => near(HILLS, lon, lat),
  cores: [
    [-0.089, 51.514, 1.1, 47, 1], // the City
    [-0.09, 51.503, 0.6, 100, 0.55], // Southwark
    [-0.128, 51.5, 0.7, 1050, 0.5], // Westminster
    [-0.137, 51.512, 1.5, 1720, 0.75], // the West End
    [-0.143, 51.496, 0.6, 1960, 0.55], // Victoria
    [-0.1, 51.495, 0.6, 1965, 0.5], // the Elephant
    [-0.019, 51.505, 0.9, 1990, 0.95], // Canary Wharf
    [-0.176, 51.517, 0.5, 1995, 0.55], // Paddington Basin
    [-0.078, 51.524, 0.7, 2000, 0.55], // Shoreditch
    [-0.124, 51.534, 0.7, 2007, 0.6], // King's Cross
    [-0.004, 51.543, 0.9, 2008, 0.6], // Stratford
    [-0.128, 51.482, 0.8, 2012, 0.65], // Vauxhall and Nine Elms
    [0.003, 51.5, 0.6, 2010, 0.5], // the Greenwich peninsula
    [-0.1, 51.376, 1.0, 1960, 0.75], // Croydon
    [-0.224, 51.493, 0.5, 1980, 0.45], // Hammersmith
    [-0.28, 51.556, 0.6, 2005, 0.45], // Wembley
    [-0.303, 51.513, 0.6, 1960, 0.4], // Ealing
    [-0.306, 51.41, 0.6, 1960, 0.4], // Kingston
    [0.07, 51.559, 0.6, 1960, 0.4], // Ilford
    [-0.335, 51.58, 0.6, 1960, 0.35], // Harrow
  ],
  inner: { years: [1955, 2005], level: 0.4, km: [2.5, 9] },
  roadBoost: { within: 22, after: 1860, add: 0.25 },
  zones: {
    city: charZone('city'),
    docks: charZone('docks'),
  },
  districts: [
    { kind: 'city', area: charZone('city') },
    { kind: 'docks', area: charZone('docks'), born: [1690, Infinity] },
    { kind: 'old', born: [-Infinity, 1640] },
    { kind: 'square', area: charZone('squares', 'stucco'), born: [-Infinity, 1880] },
    { kind: 'villas', area: charZone('villas'), born: [-Infinity, 1939] },
    { kind: 'workers', area: charZone('east', 'docks'), born: [-Infinity, 1914] },
    { kind: 'village', born: [-Infinity, 1790], minKm: 3.5 },
    { kind: 'docks', born: [1850, 1939], share: 0.05, minKm: 3 },
    { kind: 'terrace', born: [-Infinity, 1919] },
    { kind: 'semis', area: charZone('cottages') },
    { kind: 'estate', born: [1939, Infinity], share: 0.3 },
    { kind: 'semis' },
  ],
  grids: [
    { area: charZone('city'), kinds: ['city'], angle: CHEAPSIDE, jitter: 30 },
    { area: box([-0.158, 51.504, -0.128, 51.5175]), angle: OXFORD, jitter: 6 },
    { area: [box([-0.168, 51.5155, -0.141, 51.528]), box([-0.141, 51.5155, -0.112, 51.53])], angle: GOWER, jitter: 6 },
    { area: box([-0.166, 51.492, -0.146, 51.503]), angle: EATON, jitter: 8 },
    { area: box([-0.148, 51.484, -0.128, 51.4965]), angle: PIMLICO, jitter: 6 },
    { area: box([-0.212, 51.506, -0.168, 51.5185]), angle: OXFORD, jitter: 16 },
    { area: box([-0.03, 51.485, 0.012, 51.5115]), angle: 0, jitter: 8 },
  ],
  kinds: {
    // Inside the wall: lanes, alleys and courts, small blocks, a church on every other corner.
    city: {
      block: { u: [58, 40], v: [40, 24], street: 6 },
      warp: { low: [10, 12] },
      passes: [{ salt: 11, seed: 3, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [5, 9.5], depth: [11, 7], back: 0.5, rows: true }] }],
    },
    // The medieval suburbs: the Strand, Southwark, Westminster, Holborn, Shoreditch.
    old: {
      block: { u: [75, 45], v: [45, 25], street: 7 },
      warp: { low: [9, 12] },
      passes: [{ salt: 17, seed: 5, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [5, 10], depth: [12, 6], back: 0.35, rows: true }] }],
    },
    // The great estates' Georgian and Regency terraces, along straight streets.
    square: {
      block: { u: [140, 60], v: [36, 6], street: 13 },
      warp: { low: [1, 2], up: [4, 4] },
      passes: [{ salt: 21, seed: 7, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'rows', dense: 1, denseLot: [6.2, 2.6] }] }],
    },
    // Victorian and Edwardian terraced streets.
    terrace: {
      block: { u: [120, 60], v: [36, 8], street: 10 },
      warp: { low: [4, 8] },
      passes: [{ salt: 31, seed: 9, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.88, denseLot: [5.2, 1.4], lot: [9, 6] }] }],
    },
    // The East End's and the south bank's tight streets of cottages.
    workers: {
      block: { u: [85, 40], v: [28, 6], street: 8 },
      warp: { low: [5, 8] },
      passes: [{ salt: 37, seed: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.97, denseLot: [4.4, 1.0], lot: [8, 4] }] }],
    },
    // Villas in their gardens.
    villas: {
      block: { u: [150, 60], v: [80, 20], street: 10 },
      upBlock: { u: [140, 80], v: [80, 30], street: 9 },
      warp: { low: [10, 14], up: [24, 16] },
      passes: [{ salt: 41, seed: 13, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'rows', dense: 0.1, denseLot: [7, 2], lot: [17, 10] }] }],
    },
    // Interwar avenues and closes of semis, and the LCC's cottage estates.
    semis: {
      block: { u: [150, 60], v: [56, 10], street: 10 },
      warp: { low: [12, 18], up: [24, 16] },
      passes: [{ salt: 51, seed: 15, fill: [{ layout: 'precinct', religious: 0.4 }, { layout: 'rows', dense: 0, lot: [8.5, 3] }] }],
    },
    // Villages, later the old cores of the suburbs.
    village: {
      block: { u: [90, 50], v: [50, 20], street: 7 },
      warp: { low: [16, 14], up: [26, 16] },
      passes: [{ salt: 61, seed: 17, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.4, denseLot: [5.5, 2], lot: [11, 8] }] }],
    },
    // Docks, wharves, warehouses and works, a few streets of cottages between.
    docks: {
      block: { u: [140, 60], v: [80, 30], street: 12 },
      warp: { low: [3, 4] },
      passes: [{ salt: 71, seed: 19, fill: [{ layout: 'rows', share: 0.15, flat: true, dense: 1, denseLot: [4.6, 1] }, { layout: 'sheds' }] }],
    },
    // Postwar estates on the edge.
    estate: {
      block: { u: [150, 0], v: [90, 0], street: 10 },
      subdiv: { from: 1950, spread: 22, notBeforeBorn: true },
      passes: [{ salt: 81, seed: 21, fill: [{ layout: 'rows', share: 0.55, dense: 0, lot: [8, 3] }, { layout: 'slabs', fromSubdiv: 0, floors: 4 }] }],
    },
  },
  religious: { share: 0.014, towns: [[-0.092, 51.5135, 1.3]], townShare: 0.08, after: [1850, 0.008] },
  pick,
  renew: {
    front: win(...MAIN),
    back: win(...MAIN),
    row: win(...MAIN),
    house: win(...HOUSE),
    religious: win(...CHURCH),
    gate: win(...CHURCH),
    hall: win(...CHURCH),
    wall: win(...CHURCH),
    factory: win('victorian', 'interwar', 'today'),
    slab: win('today'),
    office: win('postwar', 'today'),
  },
  renewYear: 1990,
  clear: {
    rail: { subway: 0, tram: 0, cablecar: 0, dlr: 6, highspeed: 10, commuter: 12, mainline: 14, default: 12 },
    road: { expressway: 15, arterial: 8, default: 8 },
  },
  night: { electric: [1880, 1960], white: [1950, 1990] },
  carpet: { modern: [1930, 1975], gardens: [5, 18] },
};

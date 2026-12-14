import type { Reserved } from '../../city/config';
import { reservedGround } from '../../city/current';
import type { Area, BlockSize, DistrictKind, FabricStyle, FabricType, Facade, PickCtx, Role } from '../../city/layers/fabric-style';

/**
 * New York's ordinary city for the fabric engine: the Dutch town's brick
 * houses with their gables to the lanes, British and Federal brick rows,
 * Greek Revival counting-houses by the East River, brownstones and
 * tenements, the cast-iron lofts of SoHo, the new-law tenements, walk-ups
 * and elevator apartments of the 20th century, garment-district lofts,
 * stone and then glass offices, postwar white brick and the red-brick
 * projects, today's glass condos - and in the other boroughs and New
 * Jersey the frame houses, limestone rows, Bronx walk-ups and postwar
 * suburbs. The plan: the old city's crooked lanes below Chambers Street,
 * the Lower East Side's narrow-lot blocks, the 1811 Commissioners' grid at
 * 29 degrees, the West Village's older streets, Brooklyn's grids (Park
 * Slope's at the 5th Avenue angle, Bedford-Stuyvesant's along Atlantic
 * Avenue), Queens and the Bronx, Hoboken and Jersey City, the waterfront's
 * warehouses and the farms and Dutch villages the grid replaced.
 */

// ---------------------------------------------------------------- building types (order = shader index, at most 32)
const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

const BROWNSTONE = ['#5b4236', '#674a3b', '#523c31', '#6e4f3f'];
const RED_BRICK = ['#8e4a37', '#9c5640', '#7e4434', '#a6604a'];

const TYPES: FabricType[] = [
  // New Amsterdam (1625-1680): first wooden houses, then brick with the stepped gable to the street, pantile or shingle roofs.
  { id: 'dutchWood', floor: 2.7, chimney: { share: 0.7, color: '#6a4a3a' },
    roof: { pitch: 1.25, eaves: 0.25, deep: 0.65, mat: 'shingle' },
    wall: F(['#7c6a56', '#8a7660', '#6e5e4e', '#9a8a72'], { texture: 'clapboard', trim: '#d8ccb4', window: { bay: 2.6, w: 0.8, h: 1.0, sill: 1.0, lit: 0.5 }, shutters: '#3e4a3a' }) },
  { id: 'dutch', floor: 2.9, chimney: { share: 0.85, color: '#7a3e2e' },
    roof: { pitch: 1.6, eaves: 0.08, deep: 1, mat: 'terracotta', alt: [0.62, 'shingle'] },
    wall: F(['#9a4a32', '#b4673f', '#c39a64', '#8a3e2c'], { texture: 'brick', trim: '#e8dfcc', window: { bay: 2.0, w: 0.9, h: 1.3, sill: 0.9, lit: 0.5 }, shutters: '#7a2e22', ground: 'door', groundShare: 0.5 }) },
  // British New York (1690-1790): Georgian brick, hipped or gabled with dormers, quoins and a cornice.
  { id: 'georgian', floor: 3.0, chimney: { share: 0.95, color: '#6e3e30' },
    roof: { pitch: 0.75, eaves: 0.3, hip: 1, hipFrom: 0.65, mat: 'shingle', late: [1770, 'slate'], dormers: { bay: 3.2 } },
    wall: F(['#8c4634', '#9a5440', '#a8634a', '#7c4232'], { texture: 'brick', trim: '#ece4d2', window: { bay: 2.5, w: 1.0, h: 1.65, sill: 0.8, lit: 0.55 }, ground: 'door', groundShare: 0.6, cornice: true, quoins: true }) },
  // Federal row house (1790-1835): Flemish-bond brick, two and a half storeys, dormers in a slate roof, a stoop.
  { id: 'federal', floor: 3.0, chimney: { share: 0.95, color: '#6e3e30' },
    roof: { pitch: 0.85, eaves: 0.12, mat: 'slate', early: [1800, 'shingle'], dormers: { bay: 3.0 } },
    wall: F(['#9a5040', '#a85a44', '#8e4a3a', '#b0644a'], { texture: 'brick', trim: '#ebe5d6', window: { bay: 2.3, w: 0.95, h: 1.7, sill: 0.8, lit: 0.55 }, ground: 'stoop', groundShare: 0.6 }) },
  // Greek Revival counting-houses and stores (1820-1860, the Seaport): brick over granite piers, a low slate roof.
  { id: 'counting', floor: 3.3, chimney: { share: 0.5, color: '#6a3e30' },
    roof: { pitch: 0.35, eaves: 0.1, mat: 'slate' },
    wall: F(['#8a4636', '#9c5a44', '#7e4434', '#a46a50'], { texture: 'brick', trim: '#cfc8b8', window: { bay: 2.4, w: 1.0, h: 1.6, sill: 0.8, lit: 0.4 }, ground: 'shop' }) },
  // Greek Revival and Italianate brick row (1830-1860): flat roof behind a cornice, a stoop.
  { id: 'rowBrick', floor: 3.2, chimney: { share: 0.7, color: '#6a3e30' },
    roof: { pitch: 0, eaves: 0.35, mat: 'tar' },
    wall: F(RED_BRICK, { texture: 'brick', trim: '#ddd4c2', window: { bay: 2.3, w: 1.0, h: 1.8, sill: 0.8 }, ground: 'stoop', groundShare: 0.8, cornice: true }) },
  // Brownstone (1845-1900): brown sandstone, a high stoop, a bracketed cornice.
  { id: 'brownstone', floor: 3.3, chimney: { share: 0.4, color: '#4e3a30' },
    roof: { pitch: 0, eaves: 0.45, mat: 'tar' },
    wall: F(BROWNSTONE, { texture: 'stone', trim: '#463329', window: { bay: 2.2, w: 1.0, h: 1.95, sill: 0.8 }, ground: 'stoop', groundShare: 0.9, cornice: true }) },
  // Old-law tenement (1840-1901): dark red brick, shops below, fire escapes on the front.
  { id: 'oldTenement', floor: 3.0,
    roof: { pitch: 0, eaves: 0.45, mat: 'tar' },
    wall: F(['#7a3e30', '#8a4a35', '#6e3a2e', '#9a6048'], { texture: 'brick', trim: '#cfc2aa', window: { bay: 1.9, w: 0.85, h: 1.55, sill: 0.85 }, ground: 'shop', groundShare: 0.8, cornice: true, fireEscape: 0.85 }) },
  // New-law tenement (1901-1930): wider, buff and cream brick, a sheet-metal cornice.
  { id: 'newTenement', floor: 3.0,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#b89a74', '#a8704f', '#c8b496', '#9a5a40'], { texture: 'brick', trim: '#e4dac6', window: { bay: 2.1, w: 1.0, h: 1.6, sill: 0.85 }, ground: 'shop', groundShare: 0.6, cornice: true, fireEscape: 0.65 }) },
  // Cast-iron and stone lofts (1850-1895, SoHo and Tribeca): painted iron fronts, tall windows, columns, a cornice.
  { id: 'loft', floor: 4.3,
    roof: { pitch: 0, eaves: 0.4, mat: 'tar' },
    wall: F(['#e0d8c6', '#cfc6b0', '#d9d4c8', '#bdb4a0'], { texture: 'stone', trim: '#f0ece2', window: { bay: 2.2, w: 1.45, h: 2.8, sill: 0.5, lit: 0.14 }, ground: 'shop', cornice: true, fireEscape: 0.3, cool: true }) },
  // Tall lofts (1880-1930: Ladies' Mile, Tribeca, the garment district): buff brick and terracotta, wide windows.
  { id: 'loftTall', floor: 3.9,
    roof: { pitch: 0, eaves: 0.35, mat: 'tar' },
    wall: F(['#b8a488', '#a88a6a', '#c8b8a0', '#8e6c52'], { texture: 'brick', trim: '#e2d8c4', window: { bay: 2.4, w: 1.6, h: 2.2, sill: 0.7, lit: 0.18 }, ground: 'shop', cornice: true, fireEscape: 0.2, cool: true }) },
  // Waterfront warehouses and stores (1840-1930, the Seaport, DUMBO, Red Hook): brick, iron shutters, flat roofs.
  { id: 'warehouse', floor: 4.0,
    roof: { pitch: 0, eaves: 0.15, mat: 'tar' },
    wall: F(['#7a4030', '#8a4a38', '#6e3c2e', '#94604a'], { texture: 'brick', trim: '#b8a890', window: { bay: 3.0, w: 1.5, h: 2.0, sill: 0.9, lit: 0.06 }, cool: true }) },
  // Frame house (1800-1930, the outer boroughs and New Jersey): painted clapboard, the gable to the street.
  { id: 'frame', floor: 2.9, chimney: { share: 0.5, color: '#6a4a3e' },
    roof: { pitch: 0.8, eaves: 0.3, deep: 0.85, mat: 'shingle', late: [1905, 'asphalt'] },
    wall: F(['#e4e0d4', '#c8c4b4', '#d8c89a', '#a8b4a0'], { texture: 'clapboard', trim: '#f2efe6', window: { bay: 2.6, w: 0.9, h: 1.6, sill: 0.8 }, ground: 'stoop', groundShare: 0.4, bay: 0.2 }) },
  // Frame row and wooden tenement (1850-1900, Williamsburg, Greenpoint, Union City): clapboard, flat roof, an Italianate cornice.
  { id: 'frameRow', floor: 3.0,
    roof: { pitch: 0, eaves: 0.45, mat: 'tar' },
    wall: F(['#c8c0b0', '#b8a890', '#d4ccbc', '#9a9a90'], { texture: 'clapboard', trim: '#efebe0', window: { bay: 2.2, w: 0.9, h: 1.6, sill: 0.8 }, ground: 'shop', groundShare: 0.25, cornice: true, fireEscape: 0.15 }) },
  // Limestone and brick rows (1895-1930, Bay Ridge, Harlem, Astoria, Ridgewood): bow fronts, a cornice.
  { id: 'rowhouse', floor: 3.1,
    roof: { pitch: 0, eaves: 0.35, mat: 'tar' },
    wall: F(['#d8cdb4', '#b07a58', '#c4a47c', '#9a5a44'], { texture: 'brick', trim: '#ece4d2', window: { bay: 2.2, w: 1.0, h: 1.7, sill: 0.8 }, ground: 'stoop', groundShare: 0.6, cornice: true, bay: 0.65 }) },
  // Walk-up apartments (1905-1940, the Bronx, Washington Heights, Jackson Heights): five or six storeys of brick, Art Deco later.
  { id: 'walkup', floor: 3.0,
    roof: { pitch: 0, eaves: 0.3, mat: 'tar' },
    wall: F(['#a86e50', '#b89470', '#8e5a42', '#c4ab86'], { texture: 'brick', trim: '#e0d6c2', window: { bay: 2.4, w: 1.1, h: 1.6, sill: 0.85 }, ground: 'rustic', groundShare: 0.5, cornice: true, fireEscape: 0.45 }) },
  // Prewar elevator apartments (1900-1940, the Upper West and East Sides): limestone base, brick shaft, a cornice.
  { id: 'elevator', floor: 3.1,
    roof: { pitch: 0, eaves: 0.4, mat: 'tar' },
    wall: F(['#c4a882', '#b08866', '#d8c8a8', '#a07458'], { texture: 'brick', trim: '#e8dece', window: { bay: 2.2, w: 1.1, h: 1.7, sill: 0.8 }, ground: 'rustic', cornice: true }) },
  // Stone office buildings (1870-1950).
  { id: 'office', floor: 3.8,
    roof: { pitch: 0, eaves: 0.3, mat: 'flat' },
    wall: F(['#c8c0b0', '#b0a898', '#d4ccbc', '#b89c80'], { texture: 'stone', trim: '#ded6c6', window: { bay: 2.0, w: 1.3, h: 2.0, sill: 0.8, lit: 0.3 }, ground: 'shop', cornice: true, cool: true }) },
  // Glass curtain-wall offices (after 1952, Lever House onward).
  { id: 'glassOffice', floor: 3.9,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#5e6e7a', '#7a8a96', '#4c5a64', '#8c9aa2'], { texture: 'glass', window: { bay: 1.5, w: 1.4, h: 2.5, sill: 0.6, lit: 0.45 }, cool: true }) },
  // Postwar apartment houses (1950-1990): white brick, then tan and brown brick, wide windows, shops below.
  { id: 'whiteBrick', floor: 2.8,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#e4e0d6', '#d4cfc4', '#c8bca8', '#a88e74'], { texture: 'brick', trim: '#efece6', window: { bay: 3.0, w: 2.0, h: 1.4, sill: 0.9 }, ground: 'shop', groundShare: 0.45 }) },
  // Public housing (1936-1975): plain red brick, small windows, no shops.
  { id: 'project', floor: 2.75,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#8a4c3c', '#9a5a44', '#7a4636', '#a0624c'], { texture: 'brick', trim: '#c8b8a4', window: { bay: 3.0, w: 1.2, h: 1.3, sill: 0.9 } }) },
  // Glass condominiums (after 2000).
  { id: 'condo', floor: 3.1,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c9ccc8', '#a9b4ba', '#8e7e70', '#d8d4cc'], { texture: 'concrete', window: { bay: 1.9, w: 1.7, h: 2.3, sill: 0.4, lit: 0.5 }, ground: 'shop', groundShare: 0.6 }) },
  // Postwar detached house (Cape Cod, colonial, split-level): siding or brick, asphalt shingles.
  { id: 'house', floor: 2.8, chimney: { share: 0.35, color: '#7a5a4a' },
    roof: { pitch: 0.6, eaves: 0.4, hip: 1, hipFrom: 0.72, mat: 'asphalt' },
    wall: F(['#e4e0d6', '#c8c0b0', '#b07a5a', '#d8d0bc'], { texture: 'clapboard', trim: '#f4f2ec', window: { bay: 3.0, w: 1.2, h: 1.3, sill: 0.9 } }) },
  // Postwar attached brick houses (1935-1985, Queens, the Bronx, Brooklyn): two storeys over a garage.
  { id: 'attached', floor: 2.8,
    roof: { pitch: 0.3, pitchFrom: 0.6, eaves: 0.2, mat: 'tar', late: [1960, 'asphalt'], flatBelow: 0.6 },
    wall: F(['#c4a07a', '#b08a66', '#d4bc98', '#9a6a50'], { texture: 'brick', trim: '#ece6da', window: { bay: 3.0, w: 1.4, h: 1.3, sill: 0.9 } }) },
  // One- and two-storey "taxpayers" (1915-1965): shops along the avenues.
  { id: 'taxpayer', floor: 3.8,
    roof: { pitch: 0, eaves: 0.2, mat: 'tar' },
    wall: F(['#b08a6a', '#c8bca8', '#9a6a50', '#d8d0c0'], { texture: 'brick', trim: '#ece6d8', window: { bay: 2.6, w: 1.2, h: 1.4, sill: 0.9 }, ground: 'shop', cornice: true }) },
  // Churches: brownstone and grey Gothic Revival, steep slate roofs (colonial ones smaller).
  { id: 'church', floor: 6.5,
    roof: { pitch: 1.3, eaves: 0.3, mat: 'slate' },
    wall: F(['#6a4c3e', '#7c7266', '#8a5a44', '#9a9184'], { texture: 'stone', trim: '#5a4438', window: { bay: 4.0, w: 1.4, h: 4.2, sill: 1.5, lit: 0.3 } }) },
  { id: 'steeple', floor: 6.0,
    roof: { pitch: 3.2, eaves: 0.1, hip: 1, mat: 'slate', alt: [0.75, 'copper'] },
    wall: F(['#6a4c3e', '#7c7266', '#8a5a44', '#e6e2d8'], { texture: 'stone', trim: '#5a4438', window: { bay: 3.0, w: 0.9, h: 2.6, sill: 1.2, lit: 0.2 } }) },
  // Field-stone walls and fences of farms and churchyards.
  { id: 'fence', floor: 1.4, height: 1.4,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#8a8070', '#7a7264', '#9a9080'], { texture: 'stone', window: { bay: 50, w: 0.01, h: 0.01, lit: 0 } }) },
  // Dutch barns of the bouweries and later farms.
  { id: 'barn', floor: 5.5,
    roof: { pitch: 1.0, eaves: 0.4, mat: 'shingle' },
    wall: F(['#7a3a2e', '#6e6458', '#8a7a62', '#5e5446'], { texture: 'clapboard', trim: '#d8ccb4', window: { bay: 7.0, w: 2.6, h: 3.2, sill: 0.05, lit: 0.1 } }) },
  // Farmhouses and country seats: field stone or white clapboard, flared eaves, shutters.
  { id: 'manor', floor: 2.8, chimney: { share: 0.95, color: '#7a6a5a' },
    roof: { pitch: 0.8, eaves: 0.6, mat: 'shingle' },
    wall: F(['#e8e4d8', '#d8d0bc', '#a89a84', '#ece8dc'], { texture: 'clapboard', trim: '#f6f4ee', window: { bay: 2.8, w: 0.9, h: 1.4, sill: 0.8, lit: 0.6 }, shutters: '#3a4a3a' }) },
  // Modern sheds: pier sheds, truck warehouses, factories (some north-lit).
  { id: 'shed', floor: 6.5,
    roof: { pitch: 0.12, eaves: 0.3, cap: 1.5, mat: 'metal', alt: [0.7, 'sawtooth'] },
    wall: { finish: 'factory' } },
  // Cleared ground of the postwar superblocks between their towers: lawns and paths at street level.
  { id: 'void', floor: 1, height: 0.06,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#7a7a70'], { texture: 'concrete', window: { bay: 50, w: 0.01, h: 0.01, lit: 0 } }) },
];

// ---------------------------------------------------------------- geography
const DEG = Math.PI / 180;
/** km per degree at 40.7 N. */
const KX = 84.3, KZ = 111.0;
/** The 1811 Commissioners' Plan: avenues 29 degrees east of true north. */
const GRID_ANGLE = 29;
const SA = Math.sin(GRID_ANGLE * DEG), CA = Math.cos(GRID_ANGLE * DEG);

/**
 * Manhattan's own frame, km from the Battery: a up the island along the
 * avenues (Chambers St 1.7, Houston 3.2, 14th St 4.4, 34th 6.0, 59th 8.0,
 * 110th 12.0, 155th 15.7), c across it toward the East River (Broadway
 * below Houston is c 0; Central Park is c -1.1 to -0.23).
 */
function man(lon: number, lat: number): [number, number] {
  const dx = (lon + 74.0165) * KX, dy = (lat - 40.7005) * KZ;
  return [dx * SA + dy * CA, dx * CA - dy * SA];
}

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

/** Manhattan today (with its landfill), roughly, to tell the island from the rest. */
const MANHATTAN: Pt[] = [
  [-74.0165, 40.7005], [-74.0205, 40.7065], [-74.0185, 40.716], [-74.0145, 40.726], [-74.012, 40.736], [-74.0105, 40.745],
  [-74.0075, 40.753], [-74.0025, 40.7605], [-73.9965, 40.768], [-73.9905, 40.776], [-73.9855, 40.784], [-73.9795, 40.792],
  [-73.9725, 40.801], [-73.9645, 40.813], [-73.9565, 40.826], [-73.9495, 40.838], [-73.9455, 40.849], [-73.9385, 40.861],
  [-73.9305, 40.871], [-73.9235, 40.8785], [-73.9145, 40.8775], [-73.9105, 40.8725], [-73.9175, 40.8625], [-73.9255, 40.85],
  [-73.9305, 40.838], [-73.9335, 40.825], [-73.9325, 40.812], [-73.9295, 40.802], [-73.9325, 40.795], [-73.9395, 40.786],
  [-73.9425, 40.777], [-73.9515, 40.766], [-73.9585, 40.758], [-73.9665, 40.749], [-73.9705, 40.742], [-73.9735, 40.733],
  [-73.971, 40.727], [-73.9725, 40.719], [-73.9765, 40.7105], [-73.9875, 40.7085], [-73.9985, 40.706], [-74.0055, 40.7025],
  [-74.0115, 40.6995],
];
/** Brooklyn, with some harbour around it (Manhattan is tested first). */
const BROOKLYN: Pt[] = [
  [-74.06, 40.56], [-74.06, 40.7], [-73.995, 40.712], [-73.962, 40.739], [-73.925, 40.716], [-73.9, 40.698], [-73.87, 40.69],
  [-73.857, 40.64], [-73.85, 40.56],
];
/** The Hudson's middle, [lat, lon], north of the Upper Bay. */
const HUDSON: Pt[] = [
  [40.645, -74.06], [40.7, -74.035], [40.72, -74.025], [40.75, -74.016], [40.78, -73.998], [40.8, -73.981], [40.83, -73.963],
  [40.86, -73.952], [40.9, -73.931], [40.99, -73.91],
];
function westOfHudson(lon: number, lat: number): boolean {
  if (lat < HUDSON[0][0]) return false;
  for (let i = 0; i + 1 < HUDSON.length; i++) {
    const [la, oa] = HUDSON[i], [lb, ob] = HUDSON[i + 1];
    if (lat >= la && lat <= lb) return lon < oa + ((lat - la) / (lb - la)) * (ob - oa);
  }
  return lon < -73.91;
}

/** Waterfronts that were lined with piers and warehouses until container shipping left (1850s-1960s). */
const DOCKS: Pt[][] = [
  [[-74.0165, 40.7005], [-74.0175, 40.716], [-74.0135, 40.726], [-74.011, 40.736], [-74.0095, 40.746], [-74.005, 40.756], [-73.999, 40.765], [-73.993, 40.773]],
  [[-74.012, 40.7], [-74.005, 40.7035], [-73.999, 40.7065], [-73.988, 40.709], [-73.977, 40.711], [-73.973, 40.719], [-73.9715, 40.727], [-73.974, 40.733]],
  [[-74.02, 40.645], [-74.022, 40.655], [-74.012, 40.665], [-74.017, 40.677], [-74.008, 40.684], [-74.0, 40.693], [-73.996, 40.702], [-73.985, 40.705], [-73.972, 40.703], [-73.968, 40.712], [-73.962, 40.725], [-73.958, 40.737], [-73.96, 40.745], [-73.952, 40.755]],
  [[-74.08, 40.65], [-74.07, 40.66], [-74.055, 40.688], [-74.04, 40.705], [-74.033, 40.716], [-74.03, 40.728], [-74.026, 40.742], [-74.022, 40.756], [-74.012, 40.775]],
];
function nearDocks(lon: number, lat: number, km: number): boolean {
  const px = lon * KX, pz = lat * KZ;
  for (const line of DOCKS) {
    for (let i = 0; i + 1 < line.length; i++) {
      const ax = line[i][0] * KX, az = line[i][1] * KZ, bx = line[i + 1][0] * KX, bz = line[i + 1][1] * KZ;
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
      if (Math.hypot(px - ax - t * dx, pz - az - t * dz) < km) return true;
    }
  }
  return false;
}

/** Industrial land: Red Hook, Gowanus, the Bush Terminal, the Navy Yard's edge, Newtown Creek, LIC, Maspeth, Hunts Point, Port Morris, the Jersey rail yards, Bayonne, Port Newark, the Meadowlands. */
const INDUSTRY: [number, number, number, number][] = [
  [-74.022, 40.668, -74.003, 40.684], // Red Hook
  [-73.996, 40.668, -73.985, 40.683], // the Gowanus Canal
  [-74.035, 40.637, -74.008, 40.662], // Bush Terminal and the Sunset Park waterfront
  [-73.958, 40.712, -73.922, 40.738], // East Williamsburg, Newtown Creek
  [-73.96, 40.735, -73.928, 40.752], // Long Island City
  [-73.93, 40.715, -73.89, 40.735], // Maspeth
  [-73.895, 40.802, -73.865, 40.822], // Hunts Point
  [-73.93, 40.796, -73.9, 40.808], // Port Morris
  [-74.06, 40.716, -74.035, 40.735], // the Jersey City rail yards
  [-74.13, 40.645, -74.07, 40.672], // Bayonne
  [-74.175, 40.66, -74.13, 40.71], // Port Newark
  [-74.14, 40.74, -74.05, 40.82], // the Meadowlands
];

/** The character of a place: who built what there. */
type Char =
  | 'fidi' | 'oldcity' | 'lofts' | 'les' | 'village' | 'ladies' | 'garment' | 'midtown' | 'wealthy' | 'working' | 'harlem' | 'heights'
  | 'bkBrown' | 'bkTen' | 'bkRow' | 'bkSub' | 'qRow' | 'qSub' | 'bxTen' | 'bxEast' | 'bxSub' | 'si' | 'njCity' | 'njTown' | 'njSub' | 'industry';

function manChar(a: number, c: number): Char {
  if (a < 1.35) return 'fidi';
  if (a < 1.75) return 'oldcity';
  if (a < 3.35) return c >= 0.4 ? 'les' : 'lofts';
  if (a < 4.75) {
    if (c < -0.3) return 'village';
    if (c > 0.3) return 'les';
    return a < 4.2 ? 'lofts' : 'ladies';
  }
  if (a > 5.0 && a < 6.6 && c > -1.5 && c < -0.6) return 'garment';
  if (a < 5.6) {
    if (c < -1.45) return 'working';
    if (c < -0.4) return 'wealthy';
    if (c < 0.35) return 'ladies';
    return c < 0.75 ? 'wealthy' : 'working';
  }
  if (a < 8.1) return c < -1.25 ? 'working' : c < 0.55 ? 'midtown' : 'working';
  if (a < 12.0) return c < -1.1 ? 'wealthy' : c < 0.55 ? 'wealthy' : 'working';
  if (a < 15.7) return c > 0.8 && a < 13.8 ? 'working' : 'harlem';
  return 'heights';
}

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
  if (inRing(MANHATTAN, lon, lat)) {
    const [a, c] = man(lon, lat);
    return manChar(a, c);
  }
  for (const b of INDUSTRY) if (inBox(b, lon, lat)) return 'industry';
  if (westOfHudson(lon, lat) || (lat < 40.648 && lon < -74.18) || (lat >= 40.645 && lon < -74.06)) {
    if (lat < 40.648 && lon > -74.2 && lon < -74.05 && !(lat > 40.638 && lon < -74.16)) return 'si';
    if (lon > -74.12 && lat < 40.8) return 'njCity';
    if (lon > -74.2 && lon < -74.14 && lat > 40.7 && lat < 40.77) return 'njCity';
    if (lon > -74.25 && lat < 40.8) return 'njTown';
    return 'njSub';
  }
  if (lat < 40.648 && lon < -74.05) return 'si';
  if (lat > 40.797 || (lon < -73.9 && lat > 40.79 && !inRing(BROOKLYN, lon, lat) && lat > 40.8)) {
    if (lon < -73.895 && lat > 40.875) return 'bxSub';
    if (lon > -73.86) return lon > -73.83 ? 'bxSub' : 'bxEast';
    return 'bxTen';
  }
  if (inRing(BROOKLYN, lon, lat)) {
    if (inBox([-74.003, 40.664, -73.915, 40.7], lon, lat)) return 'bkBrown';
    if ((lat > 40.695 && lon > -73.975) || inBox([-73.925, 40.645, -73.87, 40.69], lon, lat) || inBox([-74.025, 40.635, -73.995, 40.664], lon, lat)) return 'bkTen';
    if (lon < -73.975 && lat < 40.664) return 'bkRow';
    return 'bkSub';
  }
  return lon < -73.86 ? 'qRow' : 'qSub';
}

/** Garden suburbs (the engine's "upland": detached houses in gardens, winding streets). */
function upland(lon: number, lat: number): boolean {
  const ch = charAt(lon, lat);
  if (ch === 'si' || ch === 'njSub' || ch === 'bxSub') return true;
  if (ch === 'qSub') return lon > -73.83 || lat < 40.66;
  // Victorian Flatbush, Manhattan Beach, Marine Park, Fort Lee and the Palisades.
  if (ch === 'bkSub') return inBox([-73.975, 40.628, -73.952, 40.652], lon, lat) || lat < 40.6;
  if (ch === 'njTown') return lat > 40.8 || lon < -74.22;
  return false;
}

const MAN_CHARS = new Set<Char>(['fidi', 'oldcity', 'lofts', 'les', 'village', 'ladies', 'garment', 'midtown', 'wealthy', 'working', 'harlem', 'heights']);
const charZone = (...cs: Char[]): Area => ({ test: (lon, lat) => cs.includes(charAt(lon, lat)) });
const manZone = (f: (a: number, c: number) => boolean): Area => ({
  test: (lon, lat) => {
    if (!MAN_CHARS.has(charAt(lon, lat))) return false;
    const [a, c] = man(lon, lat);
    return f(a, c);
  },
});

// ---------------------------------------------------------------- the postwar superblocks
/**
 * Slum clearance for the towers in the park (public housing, Stuyvesant
 * Town, Lincoln Center): [lon, lat, radius m, cleared, built, storeys]. The
 * old buildings come down at `cleared`; storeys 0: the towers are tall
 * enough to be in towers.json, so the fabric only leaves open ground;
 * otherwise the fabric raises low-rise blocks of that height in the open
 * ground. For the CityConfig: list NY_FABRIC_RESERVED in `reserved()`.
 */
const SUPERBLOCKS: [number, number, number, number, number, number][] = [
  // Manhattan
  [-73.9785, 40.7302, 270, 1945.5, 1947.5, 0], // Stuyvesant Town
  [-73.9765, 40.7355, 230, 1945.5, 1947.8, 0], // Peter Cooper Village
  [-73.9775, 40.717, 260, 1953, 1959, 0], // Baruch Houses
  [-73.9763, 40.7238, 230, 1947, 1949, 0], // Jacob Riis Houses
  [-73.9768, 40.7197, 170, 1947, 1949, 0], // Lillian Wald Houses
  [-73.982, 40.7132, 200, 1938, 1940, 6], // Vladeck Houses
  [-73.9968, 40.7108, 200, 1950, 1953, 0], // Alfred E. Smith Houses
  [-73.9878, 40.7118, 170, 1955, 1957, 0], // LaGuardia Houses
  [-73.9815, 40.7157, 140, 1953, 1956, 0], // the Grand Street co-ops
  [-73.9975, 40.747, 190, 1959, 1962, 0], // Penn South
  [-74.001, 40.7488, 140, 1945, 1947, 0], // Chelsea-Elliott Houses
  [-73.9875, 40.7738, 190, 1946, 1948, 0], // Amsterdam Houses
  [-73.9838, 40.7725, 190, 1959, 1962, 0], // Lincoln Center
  [-73.9645, 40.8, 200, 1955, 1958, 0], // Frederick Douglass Houses
  [-73.9435, 40.7935, 210, 1946, 1948, 0], // Johnson Houses
  [-73.9395, 40.7948, 180, 1957, 1959, 0], // Jefferson Houses
  [-73.9455, 40.7892, 190, 1955, 1957, 0], // Washington Houses
  [-73.938, 40.7895, 150, 1939, 1941, 8], // East River Houses
  [-73.9325, 40.8, 230, 1956, 1958, 0], // Wagner Houses
  [-73.9405, 40.805, 190, 1946, 1948, 0], // Lincoln Houses
  [-73.95, 40.8095, 190, 1952, 1954, 0], // St. Nicholas Houses
  [-73.9575, 40.8125, 180, 1954, 1957, 0], // Grant Houses
  [-73.937, 40.824, 170, 1936, 1937.5, 5], // Harlem River Houses
  [-73.9365, 40.829, 140, 1965, 1968, 0], // Polo Grounds Towers
  // Brooklyn, Queens, the Bronx
  [-74.0055, 40.675, 290, 1938, 1939.5, 6], // Red Hook Houses
  [-73.9425, 40.709, 210, 1936.5, 1938, 4], // Williamsburg Houses
  [-73.979, 40.6955, 280, 1942, 1944, 7], // Fort Greene (Whitman and Ingersoll Houses)
  [-73.981, 40.7012, 170, 1950, 1952, 0], // Farragut Houses
  [-73.948, 40.696, 240, 1947, 1949, 6], // Marcy Houses
  [-73.9095, 40.664, 190, 1946, 1948, 6], // Brownsville Houses
  [-73.9035, 40.6622, 170, 1953, 1955, 0], // Van Dyke Houses
  [-73.9445, 40.756, 320, 1938, 1940, 6], // Queensbridge Houses
  [-73.933, 40.772, 190, 1949, 1951, 6], // Astoria Houses
  [-73.924, 40.813, 200, 1948, 1950, 6], // Patterson Houses
  [-73.907, 40.824, 170, 1954, 1956, 0], // Forest Houses
];

/** The superblocks' ground for CityConfig.reserved(): cleared, then (towers or open ground) after. */
export const NY_FABRIC_RESERVED: Reserved[] = SUPERBLOCKS.map(([lon, lat, r, from, to]) => [lon, lat, r, from, to]);

let wired: boolean | null = null;
/** Only when the config lists the superblocks does the fabric clear them (else the old blocks stay). */
function superblocksWired(): boolean {
  if (wired === null) {
    const g = reservedGround();
    wired = NY_FABRIC_RESERVED.some((s) => g.includes(s));
  }
  return wired;
}

function superblock(lon: number, lat: number, y: number): 'void' | number | null {
  if (y < 1936) return null;
  for (const [sl, sa, r, from, , storeys] of SUPERBLOCKS) {
    if (y < from - 0.2) continue;
    const dx = (lon - sl) * KX * 1000, dz = (lat - sa) * KZ * 1000;
    if (dx * dx + dz * dz > r * r) continue;
    if (!superblocksWired()) return null;
    if (!storeys) return 'void';
    // Low-rise blocks: slabs about 60 x 20 m on a lattice 85 x 70 m, turned with the grid.
    const u = dx * CA - dz * SA, v = dx * SA + dz * CA;
    const fu = (((u / 85) % 1) + 1) % 1, fv = (((v / 70) % 1) + 1) % 1;
    return fu < 0.7 && fv < 0.3 ? storeys : 'void';
  }
  return null;
}

// ---------------------------------------------------------------- what stands on a lot
type Out = { type: string; floors: number };
type Fl = (a: number, b: number) => number;

/**
 * The eras a lot is looked at in: New Amsterdam, the late Dutch and early
 * British town, Georgian New York, the early republic, after the 1835 fire,
 * the brownstone and tenement city, the new-law and skyscraper city, the
 * postwar city, today. Each era a share of the lots (by place and era, see
 * `redevelop`) is rebuilt; the rest keep what they had.
 */
const ERA_END = [1664, 1720, 1790, 1836, 1866, 1901, 1946, 1998, Infinity];
const eraOf = (y: number) => {
  let e = 0;
  while (y >= ERA_END[e]) e++;
  return e;
};
/** The great fires: what burns is rebuilt in the fashion of its day. */
const FIRES: [number, number][] = [[1776.7, 1792], [1835.9, 1840], [1845.5, 1849]];

/** A random number per parcel (some 30-40 m of street front, a few lots) and salt: neighbours are built and rebuilt together. */
function parcel(lon: number, lat: number, salt: number): number {
  let i: number, j: number;
  if (lon > -74.03 && lon < -73.9 && lat > 40.69 && lat < 40.89) {
    const [a, c] = man(lon, lat);
    i = Math.floor((c * 1000) / 34);
    j = Math.floor((a * 1000) / 42);
  } else {
    i = Math.floor((lon * KX * 1000) / 32);
    j = Math.floor((lat * KZ * 1000) / 36);
  }
  let h = (i * 374761393 + j * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Share of a place's lots rebuilt in an era (by private builders, not disaster). */
function redevelop(e: number, ch: Char, role: Role, docks: boolean): number {
  if (role === 'house') return [0, 0.2, 0.3, 0.3, 0.3, 0.25, 0.25, 0.3, 0.15][e];
  if (role === 'back') return e >= 6 ? 0.75 : e >= 3 ? 0.35 : 0.3;
  if (role === 'factory') return e >= 8 ? (GENTRIFY.has(ch) ? 0.5 : 0.25) : e >= 5 ? 0.35 : 0.2;
  if (docks && e >= 7) return 0.65;
  const T: Partial<Record<Char, number>>[] = [
    {},
    {},
    {},
    { fidi: 0.6, oldcity: 0.6 },
    { fidi: 0.7, oldcity: 0.65, lofts: 0.5, les: 0.55, working: 0.45 },
    { fidi: 0.75, oldcity: 0.6, lofts: 0.75, ladies: 0.7, les: 0.65, working: 0.6, midtown: 0.35, garment: 0.4, wealthy: 0.3, village: 0.3, harlem: 0.3, bkBrown: 0.2, bkTen: 0.35, njCity: 0.3 },
    { fidi: 0.65, oldcity: 0.5, midtown: 0.6, garment: 0.85, ladies: 0.45, lofts: 0.25, wealthy: 0.45, les: 0.25, working: 0.35, harlem: 0.25, village: 0.25, heights: 0.3, bkBrown: 0.2, bkTen: 0.25, bxTen: 0.55, qRow: 0.2, njCity: 0.2 },
    { fidi: 0.45, oldcity: 0.35, midtown: 0.4, garment: 0.15, ladies: 0.15, lofts: 0.04, wealthy: 0.22, les: 0.12, working: 0.3, harlem: 0.15, village: 0.08, heights: 0.1, si: 0.3, njSub: 0.3, qSub: 0.3, bxSub: 0.3 },
    { fidi: 0.2, oldcity: 0.15, midtown: 0.2, garment: 0.15, ladies: 0.1, lofts: 0.06, wealthy: 0.05, les: 0.15, working: 0.22, harlem: 0.15, village: 0.04, bkTen: 0.25, bkBrown: 0.08, industry: 0.4, njCity: 0.22, qRow: 0.1 },
  ];
  const D = [0, 0.2, 0.45, 0.3, 0.2, 0.15, 0.15, 0.12, 0.05];
  return T[e][ch] ?? D[e];
}

// The lot being looked at: the engine asks about one lot at a time, its first building and then each renewal in order.
let cur: PickCtx | null = null;
let curRole: Role = 'front';
let curEra = 0;
let curOut: Out = { type: 'house', floors: 1 };

function pick(role: Role, y: number, c: PickCtx): Out {
  const R = c.R;
  const fl = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
  switch (role) {
    case 'wall':
      return { type: 'fence', floors: 1 };
    case 'barracks':
      return { type: 'barn', floors: 1 };
    case 'hall':
      return y < 1850 ? { type: 'manor', floors: 2 } : { type: R() < 0.5 ? 'rowBrick' : 'brownstone', floors: 3 };
    case 'religious':
      return { type: 'church', floors: y < 1820 ? 1 : 2 };
    case 'gate':
      return { type: 'steeple', floors: y < 1800 ? 4 : fl(5, 6) };
    case 'office':
      if (y < 1900) return { type: 'office', floors: fl(5, 8) };
      if (y < 1952) return { type: 'office', floors: fl(9, 14) };
      return { type: 'glassOffice', floors: fl(12, 20) };
    case 'slab':
      if (y < 1945) return { type: 'project', floors: c.base || 6 };
      if (y < 1975) return { type: 'project', floors: R() < 0.5 ? 6 + Math.floor(R() * 2) : fl(12, 15) };
      if (y < 2000) return { type: 'whiteBrick', floors: fl(10, 18) };
      return { type: 'condo', floors: fl(10, 20) };
  }
  const e = eraOf(y);
  const ch = charAt(c.lon, c.lat);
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
    const docks = role !== 'house' && nearDocks(c.lon, c.lat, 0.2);
    for (let k = curEra + 1; k <= e; k++) {
      if (parcel(c.lon, c.lat, 50 + k) < redevelop(k, ch, role, docks)) {
        curOut = fresh(role, y, ch, c, fl);
        break;
      }
    }
    curEra = e;
  }
  return curOut;
}

function fresh(role: Role, y: number, ch: Char, c: PickCtx, fl: Fl): Out {
  const sb = role !== 'factory' ? superblock(c.lon, c.lat, y) : null;
  if (sb !== null) return sb === 'void' ? { type: 'void', floors: 1 } : { type: 'project', floors: sb };
  // Decisions and heights by parcel, so that rows of houses and big buildings come out whole.
  const e = eraOf(y);
  const pr = parcel(c.lon, c.lat, 10 + e);
  const pf = parcel(c.lon, c.lat, 977 + e);
  const pfl: Fl = (a, b) => a + Math.floor(pf * (b - a + 1));
  if (role === 'factory') return factory(y, ch, c, pr, pfl);
  if (role === 'house') return house(y, ch, c, c.R, fl);
  if (role === 'back') return back(y, ch, c.R, fl);
  return street(y, ch, c, pr, pfl, c.R);
}

const GENTRIFY = new Set<Char>(['bkTen', 'bkBrown', 'njCity', 'industry', 'qRow']);

function factory(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  if (y < 1890) return r < 0.7 ? { type: 'warehouse', floors: fl(3, 5) } : { type: 'shed', floors: 1 };
  if (y < 1950) return r < 0.5 ? { type: 'warehouse', floors: fl(4, 8) } : { type: 'shed', floors: 1 };
  if (y < 1995) return r < 0.78 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(4, 6) };
  if (GENTRIFY.has(ch) && r < 0.35 + 0.5 * c.k) return { type: 'condo', floors: fl(6, 8 + Math.round(10 * c.k)) };
  return r < 0.8 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(4, 6) };
}

function house(y: number, ch: Char, c: PickCtx, R: () => number, fl: Fl): Out {
  const r = R();
  if (y < 1680) return { type: 'dutchWood', floors: r < 0.35 ? 2 : 1 };
  if (y < 1800) return r < 0.3 ? { type: 'manor', floors: 2 } : { type: 'dutchWood', floors: r < 0.7 ? 2 : 1 };
  if (y < 1870) return r < 0.2 ? { type: 'manor', floors: 2 } : { type: 'frame', floors: 2 };
  if (y < 1920) return { type: 'frame', floors: r < 0.7 ? 2 : 3 };
  if (y < 1946) return r < 0.45 ? { type: 'frame', floors: 2 } : { type: 'house', floors: 2 };
  if (y < 1990) {
    if (r < 0.03 + 0.25 * c.k) return { type: 'whiteBrick', floors: fl(6, 12) };
    return { type: 'house', floors: r < 0.55 ? 1 : 2 };
  }
  if (ch === 'si' && r < 0.25) return { type: 'attached', floors: fl(2, 3) };
  return { type: 'house', floors: 2 };
}

function back(y: number, ch: Char, R: () => number, fl: Fl): Out {
  const r = R();
  const tenementLand = ch === 'les' || ch === 'working' || ch === 'bkTen' || ch === 'njCity';
  if (y < 1720) return { type: 'dutchWood', floors: r < 0.4 ? 2 : 1 };
  if (y < 1800) return { type: r < 0.5 ? 'georgian' : 'dutchWood', floors: 2 };
  if (y < 1845) return { type: r < 0.6 ? 'federal' : 'dutchWood', floors: 2 };
  if (y < 1905) {
    if (tenementLand && r < 0.75) return { type: 'oldTenement', floors: fl(3, 5) };
    if (ch === 'fidi' || ch === 'oldcity' || ch === 'lofts') return { type: 'warehouse', floors: fl(3, 4) };
    return { type: r < 0.5 ? 'rowBrick' : 'frameRow', floors: 2 };
  }
  // Rear tenements and stables are cleared: yards, garages, one-storey workshops.
  return { type: 'taxpayer', floors: 1 };
}

/**
 * What lines the streets, era by era and place by place: `r` decides (one
 * per parcel), `fl` gives the parcel's storeys, `R` the lot's own draws.
 */
function street(y: number, ch: Char, c: PickCtx, r: number, fl: Fl, R: () => number): Out {
  const k = c.k;
  const man = MAN_CHARS.has(ch);
  // New Amsterdam: wooden houses at first, brick from the 1640s.
  if (y < 1664) {
    const wood = 0.9 - Math.max(0, Math.min(1, (y - 1625) / 39)) * 0.55;
    return R() < wood ? { type: 'dutchWood', floors: R() < 0.45 ? 2 : 1 } : { type: 'dutch', floors: R() < 0.7 ? 2 : 3 };
  }
  if (y < 1720) {
    const q = R();
    if (q < 0.15) return { type: 'dutchWood', floors: 2 };
    if (q < 0.68) return { type: 'dutch', floors: R() < 0.6 ? 2 : 3 };
    return { type: 'georgian', floors: R() < 0.6 ? 2 : 3 };
  }
  if (y < 1790) {
    const q = R();
    if (!man && q < 0.5) return { type: 'dutchWood', floors: 2 };
    if (q < 0.1 && y < 1745) return { type: 'dutch', floors: 3 };
    if (q < 0.2 && k < 0.4) return { type: 'dutchWood', floors: 2 };
    return { type: 'georgian', floors: k > 0.6 && R() < 0.6 ? 3 : R() < 0.5 ? 2 : 3 };
  }
  const docks = y < 1968 && y >= 1815 && nearDocks(c.lon, c.lat, 0.2);
  if (docks && ch !== 'village' && ch !== 'wealthy') {
    if (y < 1925) return r < 0.75 ? { type: 'warehouse', floors: fl(4, y < 1870 ? 5 : 7) } : { type: 'counting', floors: 4 };
    return r < 0.5 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(5, 10) };
  }
  // The early republic: Federal rows, counting-houses in the port.
  if (y < 1836) {
    if ((ch === 'fidi' || ch === 'oldcity') && r < 0.3 + 0.35 * k) return { type: 'counting', floors: 4 };
    if (!man && ch !== 'bkBrown' && ch !== 'njCity') return { type: r < 0.75 ? 'frame' : 'federal', floors: 2 };
    if (!man && r < 0.4) return { type: 'frame', floors: 2 };
    return { type: 'federal', floors: fl(2, 3) };
  }
  // After the Great Fire of 1835: Greek Revival, Italianate brick, the first brownstones and tenements.
  if (y < 1866) {
    switch (ch) {
      case 'fidi':
      case 'oldcity':
        if (r < 0.55) return { type: 'counting', floors: fl(4, 5) };
        if (y > 1848 && r < 0.85) return { type: 'loft', floors: fl(4, 6) };
        return { type: 'rowBrick', floors: 4 };
      case 'lofts':
        if (y > 1850 && r < 0.3 + (y - 1850) / 25) return { type: 'loft', floors: fl(5, 6) };
        return { type: r < 0.75 ? 'rowBrick' : 'federal', floors: fl(3, 4) };
      case 'les':
      case 'working':
        if (r < 0.62) return { type: 'oldTenement', floors: fl(4, 5) };
        return { type: r < 0.85 ? 'rowBrick' : 'frameRow', floors: 3 };
      case 'bkTen':
      case 'njCity':
      case 'bxTen':
        if (r < 0.3) return { type: 'oldTenement', floors: 4 };
        return { type: r < 0.75 ? 'frameRow' : 'rowBrick', floors: 3 };
      case 'bkBrown':
        return { type: y > 1850 && r < 0.7 ? 'brownstone' : 'rowBrick', floors: fl(3, 4) };
      default:
        if (!man) return { type: r < 0.7 ? 'frame' : 'frameRow', floors: fl(2, 3) };
        return { type: y > 1848 && r < 0.45 ? 'brownstone' : 'rowBrick', floors: fl(3, 4) };
    }
  }
  // The brownstone and tenement city, cast iron, the first offices.
  if (y < 1901) {
    switch (ch) {
      case 'fidi':
        if (r < 0.35 + 0.5 * Math.min(1, (y - 1866) / 30)) return { type: 'office', floors: fl(6, 8 + Math.round(3 * k)) };
        return r < 0.9 ? { type: 'loft', floors: fl(5, 6) } : { type: 'counting', floors: 5 };
      case 'oldcity':
        if (r < 0.25) return { type: 'office', floors: fl(6, 9) };
        return r < 0.75 ? { type: 'loft', floors: fl(5, 7) } : { type: 'warehouse', floors: fl(5, 6) };
      case 'lofts':
        return r < 0.85 ? { type: 'loft', floors: fl(5, 7) } : { type: 'oldTenement', floors: 5 };
      case 'ladies':
        if (y > 1878 && r < 0.45) return { type: 'loftTall', floors: fl(6, 9) };
        if (r < 0.7) return { type: 'loft', floors: fl(5, 6) };
        return { type: 'brownstone', floors: 4 };
      case 'les':
      case 'working':
        return r < 0.85 ? { type: 'oldTenement', floors: fl(5, 6) } : { type: 'rowBrick', floors: 4 };
      case 'garment':
      case 'midtown':
        if (y > 1880 && r < 0.07) return { type: 'elevator', floors: fl(8, 10) };
        return r < 0.72 ? { type: 'brownstone', floors: fl(4, 5) } : { type: 'oldTenement', floors: 5 };
      case 'wealthy':
        if (y > 1880 && r < 0.06) return { type: 'elevator', floors: fl(8, 10) };
        if (y > 1888 && r < 0.3) return { type: 'rowhouse', floors: fl(4, 5) };
        return r < 0.85 ? { type: 'brownstone', floors: fl(4, 5) } : { type: 'oldTenement', floors: 5 };
      case 'village':
        return r < 0.4 ? { type: 'brownstone', floors: 4 } : r < 0.75 ? { type: 'rowBrick', floors: fl(3, 4) } : { type: 'oldTenement', floors: 5 };
      case 'harlem':
        if (y > 1888 && r < 0.3) return { type: 'rowhouse', floors: fl(3, 4) };
        return r < 0.65 ? { type: 'brownstone', floors: fl(3, 4) } : { type: 'oldTenement', floors: 5 };
      case 'heights':
        return r < 0.6 ? { type: 'frame', floors: 2 } : { type: 'brownstone', floors: 3 };
      case 'bkBrown':
        if (y > 1890 && r < 0.2) return { type: 'rowhouse', floors: 3 };
        return r < 0.85 ? { type: 'brownstone', floors: fl(3, 4) } : { type: 'rowBrick', floors: 3 };
      case 'bkTen':
        return r < 0.55 ? { type: 'frameRow', floors: 3 } : { type: 'oldTenement', floors: 4 };
      case 'njCity':
        if (r < 0.35) return { type: 'rowBrick', floors: fl(3, 4) };
        if (r < 0.6) return { type: 'brownstone', floors: 4 };
        return r < 0.8 ? { type: 'oldTenement', floors: 4 } : { type: 'frameRow', floors: 3 };
      case 'bxTen':
        return r < 0.45 ? { type: 'oldTenement', floors: fl(4, 5) } : { type: 'frame', floors: 2 };
      default:
        if (y > 1890 && r < 0.2) return { type: 'rowhouse', floors: 2 };
        return { type: r < 0.65 ? 'frame' : 'frameRow', floors: fl(2, 3) };
    }
  }
  // The new-law city: walk-ups, elevator apartments, lofts and offices (the tallest are in towers.json).
  if (y < 1946) {
    const depression = y > 1931;
    switch (ch) {
      case 'fidi':
        return r < 0.8 ? { type: 'office', floors: fl(10, 14 + Math.round(4 * k)) } : { type: 'loftTall', floors: fl(10, 13) };
      case 'oldcity':
        return r < 0.45 ? { type: 'office', floors: fl(8, 13) } : { type: 'loftTall', floors: fl(8, 12) };
      case 'lofts':
        return r < 0.6 ? { type: 'loft', floors: fl(6, 7) } : { type: 'loftTall', floors: fl(8, 12) };
      case 'ladies':
        return r < 0.65 ? { type: 'loftTall', floors: fl(10, 13) } : { type: 'office', floors: fl(10, 14) };
      case 'garment':
        return { type: 'loftTall', floors: y > 1915 ? fl(12, 17) : fl(8, 12) };
      case 'midtown':
        if (r < (y > 1915 ? 0.5 : 0.25)) return { type: 'office', floors: fl(10, 14 + Math.round(4 * k)) };
        if (r < 0.8) return { type: 'elevator', floors: fl(9, 13) };
        return { type: 'brownstone', floors: 5 };
      case 'wealthy':
        if (r < 0.62) return { type: 'elevator', floors: fl(9, 14) };
        if (r < 0.82 && y < 1912) return { type: 'rowhouse', floors: fl(4, 5) };
        return { type: 'newTenement', floors: 6 };
      case 'village':
        return r < 0.45 ? { type: 'newTenement', floors: 6 } : r < 0.75 ? { type: 'elevator', floors: fl(9, 14) } : { type: 'loftTall', floors: fl(8, 12) };
      case 'les':
      case 'working':
        return r < 0.85 ? { type: 'newTenement', floors: fl(6, 7) } : { type: 'loftTall', floors: fl(8, 10) };
      case 'harlem':
        if (r < 0.55) return { type: 'newTenement', floors: fl(5, 6) };
        if (r < 0.75) return { type: 'elevator', floors: fl(7, 10) };
        return { type: 'rowhouse', floors: 4 };
      case 'heights':
        return r < 0.75 ? { type: 'walkup', floors: fl(5, 6) } : { type: 'elevator', floors: fl(7, 12) };
      case 'bkBrown':
        if (k > 0.35 && r < 0.4) return { type: R() < 0.5 ? 'office' : 'elevator', floors: fl(8, 13) };
        return r < 0.4 ? { type: 'walkup', floors: fl(5, 6) } : r < 0.75 ? { type: 'rowhouse', floors: 3 } : { type: 'newTenement', floors: fl(4, 5) };
      case 'bkTen':
        return r < 0.6 ? { type: 'newTenement', floors: fl(4, 5) } : { type: 'frameRow', floors: 3 };
      case 'bxTen':
        return r < 0.85 ? { type: 'walkup', floors: fl(5, 6) } : { type: 'elevator', floors: fl(6, 9) };
      case 'njCity':
        if (k > 0.35 && r < 0.35) return { type: 'office', floors: fl(8, 13) };
        return r < 0.45 ? { type: 'newTenement', floors: fl(4, 5) } : r < 0.7 ? { type: 'walkup', floors: 5 } : { type: 'frameRow', floors: 3 };
      case 'bkRow':
      case 'qRow':
        // Jackson Heights' garden apartments (1914-1930s).
        if (inBox([-73.895, 40.745, -73.868, 40.76], c.lon, c.lat) && r < 0.7) return { type: 'walkup', floors: fl(5, 6) };
        if (r < 0.12) return { type: 'taxpayer', floors: 1 };
        if (r < 0.32) return { type: 'walkup', floors: fl(4, 6) };
        return { type: depression && r < 0.5 ? 'attached' : 'rowhouse', floors: fl(2, 3) };
      default:
        if (r < 0.12) return { type: 'taxpayer', floors: fl(1, 2) };
        if (r < 0.12 + 0.4 * k) return { type: 'walkup', floors: 6 };
        if (depression && r < 0.55) return { type: 'attached', floors: 2 };
        return r < 0.6 ? { type: 'frame', floors: fl(2, 3) } : { type: 'rowhouse', floors: 2 };
    }
  }
  // Postwar: glass offices, white-brick apartment houses, attached houses in the outer boroughs.
  if (y < 1998) {
    const glassy = ch === 'fidi' || ch === 'midtown' || ch === 'oldcity' || (ch === 'ladies' && r < 0.3);
    if (glassy) return r < 0.6 ? { type: 'glassOffice', floors: fl(12, 16 + Math.round(4 * k)) } : { type: 'office', floors: fl(10, 15) };
    if (man) {
      if (ch === 'lofts' || ch === 'garment') return r < 0.7 ? { type: 'loftTall', floors: fl(10, 15) } : { type: 'whiteBrick', floors: fl(12, 17) };
      if (r < 0.7) return { type: 'whiteBrick', floors: fl(10, 15 + Math.round(4 * k)) };
      return r < 0.88 ? { type: 'elevator', floors: fl(9, 13) } : { type: 'taxpayer', floors: fl(1, 2) };
    }
    if (ch === 'njCity' && k > 0.5 && y > 1985) return { type: 'glassOffice', floors: fl(12, 20) };
    if (ch === 'si' || ch === 'njSub' || ch === 'bxSub' || ch === 'qSub') return r < 0.6 ? { type: 'attached', floors: 2 } : { type: 'house', floors: 2 };
    if (r < 0.08 + 0.45 * k) return { type: 'whiteBrick', floors: fl(6, 14) };
    if (r < 0.28) return { type: 'taxpayer', floors: fl(1, 2) };
    return { type: 'attached', floors: fl(2, 3) };
  }
  // Today: glass condos and towers, conversions of the industrial waterfront.
  if (ch === 'fidi' || ch === 'midtown') return r < 0.6 ? { type: 'glassOffice', floors: fl(14, 20) } : { type: 'condo', floors: fl(12, 20) };
  if (man) return r < 0.7 ? { type: 'condo', floors: fl(8, 13 + Math.round(5 * k)) } : { type: 'whiteBrick', floors: fl(10, 16) };
  if (GENTRIFY.has(ch) && r < 0.4 + 0.5 * k) return { type: 'condo', floors: fl(5, 7 + Math.round(10 * k)) };
  if (ch === 'si' || ch === 'njSub' || ch === 'bxSub' || ch === 'qSub') return r < 0.5 ? { type: 'attached', floors: fl(2, 3) } : { type: 'house', floors: 2 };
  return r < 0.25 ? { type: 'condo', floors: fl(5, 7) } : { type: 'attached', floors: fl(2, 3) };
}

// ---------------------------------------------------------------- the plan
const FARMS = (block: BlockSize): DistrictKind['passes'][number] => ({ salt: 5, seed: 3, bornBefore: 1800, block, fill: [{ layout: 'compound' }] });

const KINDS: Record<string, DistrictKind> = {
  // Below Chambers Street: the Dutch and British town's crooked lanes, narrow deep lots, churchyards.
  oldcity: {
    block: { u: [70, 40], v: [44, 24], street: 7.5 },
    warp: { low: [12, 10] },
    passes: [{ salt: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [5, 9], depth: [11, 8], back: 0.5, rows: false }] }],
  },
  // Tribeca, SoHo, NoHo: deeper loft lots on the old streets.
  lofts: {
    block: { u: [120, 60], v: [72, 24], street: 13 },
    warp: { low: [4, 5] },
    passes: [{ salt: 13, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'perimeter', lot: [7, 11], depth: [18, 12], back: 0.25, rows: false }] }],
  },
  // The Lower East Side: 25-foot lots, tenements front and rear.
  tenements: {
    block: { u: [110, 40], v: [62, 8], street: 15 },
    warp: { low: [2, 3] },
    passes: [{ salt: 15, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [7.2, 8.2], depth: [19, 5], back: 0.35, rows: true }] }],
  },
  // Greenwich Village: the old village's estates, then row houses on its own crooked streets.
  village: {
    block: { u: [90, 40], v: [60, 20], street: 10 },
    warp: { low: [8, 8] },
    subdiv: { from: 1800, spread: 30, notBeforeBorn: true },
    passes: [
      FARMS({ u: [120, 0], v: [95, 0], street: 9 }),
      { salt: 17, seed: 7, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 1, denseLot: [6, 2.5], fromSubdiv: 0 }] },
    ],
  },
  // The Commissioners' grid (1811): blocks 200 ft deep between the streets, 600-900 ft between the avenues.
  grid: {
    block: { u: [212, 75], v: [80, 0], street: 20 },
    warp: { low: [0, 0] },
    passes: [{ salt: 19, fill: [{ layout: 'precinct', religious: 0.4 }, { layout: 'perimeter', lot: [6, 9], depth: [16, 9], back: 0.2, rows: false }] }],
  },
  // The grid where farms and country seats stood before it was opened (Bowery, Bloomingdale, Harlem).
  gridFarm: {
    block: { u: [212, 75], v: [80, 0], street: 20 },
    warp: { low: [0, 0] },
    subdiv: { from: 1805, spread: 45, notBeforeBorn: true },
    passes: [FARMS({ u: [130, 0], v: [100, 0], street: 8 }), { salt: 21, seed: 9, fill: [{ layout: 'rows', dense: 1, denseLot: [6, 2.5], fromSubdiv: 0 }] }],
  },
  // Dutch villages and farms of Brooklyn, Queens, the Bronx and Bergen, until the city reaches them.
  farms: {
    block: { u: [90, 40], v: [70, 20], street: 9 },
    warp: { low: [10, 10], up: [24, 14] },
    subdiv: { from: 1835, spread: 55, notBeforeBorn: true },
    passes: [
      FARMS({ u: [140, 0], v: [110, 0], street: 8 }),
      { salt: 23, seed: 11, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.5, lot: [10, 8], fromSubdiv: 0 }] },
    ],
  },
  // Brownstone Brooklyn, Hoboken and Jersey City, the Bronx's walk-up blocks: dense rows of row houses and tenements.
  rows: {
    block: { u: [180, 60], v: [72, 12], street: 17 },
    warp: { low: [2, 4] },
    passes: [{ salt: 25, seed: 13, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.95, denseLot: [5.5, 2.5] }] }],
  },
  // Outer neighbourhoods: attached and semi-detached houses, some in gardens.
  mixed: {
    block: { u: [150, 60], v: [64, 12], street: 12 },
    warp: { low: [3, 6] },
    passes: [{ salt: 27, seed: 15, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.6, denseLot: [6, 3], lot: [9, 5] }] }],
  },
  // Garden suburbs: detached houses on winding streets.
  suburb: {
    block: { u: [110, 50], v: [60, 15], street: 9 },
    upBlock: { u: [100, 60], v: [56, 20], street: 8 },
    warp: { up: [25, 20] },
    passes: [{ salt: 29, seed: 17, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.15, lot: [11, 8] }] }],
  },
  // Factories, rail yards and warehouses, a few workers' houses.
  industrial: {
    block: { u: [150, 60], v: [100, 40], street: 14 },
    passes: [{ salt: 31, seed: 19, fill: [{ layout: 'rows', share: 0.18, flat: true, dense: 1 }, { layout: 'sheds' }] }],
  },
  // Postwar public housing and co-ops on open land: slabs in the green.
  projects: {
    block: { u: [160, 40], v: [110, 20], street: 14 },
    subdiv: { from: 1940, spread: 32, notBeforeBorn: true },
    passes: [{ salt: 33, seed: 21, fill: [{ layout: 'rows', share: 0.2, dense: 0.8 }, { layout: 'slabs', floors: 6 }] }],
  },
};

/** One look per era, somewhere in it. */
const ERA_LOOKS: [number, number, number][] = [[1668, 1718, 1], [1722, 1788, 1], [1792, 1834, 1], [1838, 1864, 1], [1868, 1899, 1], [1903, 1944, 1], [1948, 1996, 1], [2000, 2023, 1]];

const box = (w: number, s: number, e: number, n: number): Area => ({ box: [w, s, e, n] });

export const fabricStyle: FabricStyle = {
  id: 'new-york',
  // reclaim.json's waterfront bands all start at the Dutch shore (Pearl Street) and overlap: each strip counts from when it was first filled, as the land layer draws it.
  landfill: 'earliest',
  types: TYPES,
  districtSize: 1100,
  kmPerDegree: [KX, KZ],
  upland,
  /** Centres of the city, [lon, lat, radius km, from year, weight]. */
  cores: [
    [-74.0095, 40.7065, 1.0, 1624, 1], // Lower Manhattan
    [-74.006, 40.712, 0.9, 1800, 0.8], // City Hall, Park Row
    [-73.991, 40.738, 1.1, 1860, 0.65], // Union Square, Ladies' Mile
    [-73.983, 40.754, 1.7, 1900, 1], // Midtown
    [-73.9905, 40.7505, 0.8, 1905, 0.85], // the garment district, Penn Station
    [-73.968, 40.765, 1.2, 1900, 0.55], // the Upper East Side
    [-73.978, 40.785, 1.2, 1900, 0.55], // the Upper West Side
    [-73.948, 40.808, 0.7, 1900, 0.4], // 125th Street
    [-73.989, 40.718, 1.0, 1850, 0.45], // the Lower East Side, the most crowded place on earth by 1900
    [-73.989, 40.693, 0.8, 1850, 0.6], // Downtown Brooklyn
    [-74.034, 40.717, 0.7, 1985, 0.75], // Exchange Place, Jersey City
    [-73.945, 40.747, 0.8, 2005, 0.65], // Long Island City
    [-73.958, 40.718, 0.8, 2005, 0.45], // Williamsburg waterfront
    [-74.172, 40.736, 1.0, 1900, 0.6], // Downtown Newark
    [-73.8, 40.703, 0.8, 1930, 0.35], // Jamaica
    [-73.83, 40.759, 0.6, 1960, 0.4], // Flushing
    [-73.892, 40.862, 0.6, 1920, 0.3], // Fordham
    [-73.918, 40.828, 0.9, 1925, 0.35], // the Grand Concourse
  ],
  // The whole of Manhattan and the inner boroughs fill up to five and six storeys and more.
  inner: { years: [1900, 1960], level: 0.42, km: [3, 12] },
  roadBoost: { within: 22, after: 1900, add: 0.25 },
  zones: {
    manhattan: { test: (lon, lat) => MAN_CHARS.has(charAt(lon, lat)) },
    oldcity: charZone('fidi', 'oldcity'),
    lofts: charZone('lofts'),
    les: manZone((a, c) => a < 3.35 && c >= 0.4),
    village: manZone((a, c) => a >= 3.0 && a < 4.75 && c < -0.3),
    industry: charZone('industry'),
    dense: charZone('bkBrown', 'bkTen', 'njCity', 'bxTen'),
    outer: { test: (lon, lat) => !MAN_CHARS.has(charAt(lon, lat)) },
  },
  districts: [
    { kind: 'oldcity', zone: 'oldcity' },
    { kind: 'lofts', zone: 'lofts' },
    { kind: 'tenements', zone: 'les' },
    { kind: 'village', zone: 'village' },
    { kind: 'gridFarm', zone: 'manhattan', born: [-1e9, 1800] },
    { kind: 'grid', zone: 'manhattan' },
    { kind: 'industrial', zone: 'industry', born: [1820, 1975] },
    { kind: 'farms', zone: 'outer', born: [-1e9, 1800] },
    { kind: 'projects', zone: 'outer', born: [1938, 1975], share: 0.1, ground: 'lowland' },
    { kind: 'rows', zone: 'dense' },
    { kind: 'suburb', ground: 'upland' },
    { kind: 'mixed' },
  ],
  grids: [
    // The old town: lanes every way, Broadway and the shore's streets.
    { area: charZone('fidi', 'oldcity'), angle: GRID_ANGLE, jitter: 70 },
    { area: charZone('lofts'), angle: 25, jitter: 22 },
    // The Delancey grid south of Houston Street.
    { area: manZone((a, c) => a < 3.35 && c >= 0.4), angle: 15, jitter: 6 },
    // Greenwich Village's older streets.
    { area: manZone((a, c) => a >= 3.0 && a < 4.75 && c < -0.3), angle: 60, jitter: 40 },
    // The Commissioners' grid up to 155th Street; Washington Heights and Inwood bend with Broadway.
    { area: manZone((a) => a < 15.7), angle: GRID_ANGLE, jitter: 0 },
    { area: charZone('heights'), angle: GRID_ANGLE, jitter: 12 },
    // Brooklyn Heights; Park Slope, Sunset Park and Bay Ridge at the 5th Avenue angle; Bedford-Stuyvesant along Atlantic Avenue.
    { area: box(-74.0, 40.688, -73.988, 40.703), angle: 105, jitter: 8 },
    { area: box(-74.045, 40.6, -73.972, 40.687), angle: 36, jitter: 5 },
    { area: box(-73.988, 40.655, -73.89, 40.698), angle: 7, jitter: 5 },
    { area: box(-73.975, 40.698, -73.93, 40.74), angle: 30, jitter: 25 },
    { area: box(-73.935, 40.68, -73.89, 40.715), angle: 45, jitter: 15 },
    // Flatbush, Midwood and the south.
    { area: box(-73.99, 40.57, -73.9, 40.655), angle: 90, jitter: 6 },
    // Hoboken and downtown Jersey City.
    { area: box(-74.045, 40.735, -74.02, 40.76), angle: 100, jitter: 4 },
    { area: box(-74.06, 40.705, -74.03, 40.735), angle: 10, jitter: 8 },
    // Queens' numbered grid, the Bronx's.
    { area: charZone('qRow', 'qSub'), ground: 'lowland', angle: 0, jitter: 12 },
    { area: charZone('bxTen', 'bxEast'), angle: 90, jitter: 20 },
  ],
  kinds: KINDS,
  // Churches: more in the old town and in Brooklyn Heights (the "City of Churches"), fewer in later districts.
  religious: { share: 0.012, towns: [[-74.0095, 40.708, 0.9], [-73.993, 40.695, 0.8]], townShare: 0.05, after: [1850, 0.008] },
  pick,
  // Every lot is looked at once in each era; `redevelop` says which parcels are rebuilt.
  renew: {
    front: ERA_LOOKS,
    row: ERA_LOOKS,
    back: ERA_LOOKS,
    house: ERA_LOOKS,
    factory: ERA_LOOKS,
    office: [[1900, 1930, 0.6], [1955, 1985, 0.6]],
    slab: [[2000, 2020, 0.1]],
  },
  renewYear: 1960,
  clear: {
    rail: { subway: 0, tram: 0, elevated: 0, el: 0, monorail: 6, default: 13 },
    road: { expressway: 14, highway: 14, default: 11 },
  },
  fallback: {
    rivers: [
      { name: 'Hudson River', width: 1300, line: [[-73.91, 40.98], [-73.931, 40.9], [-73.952, 40.86], [-73.963, 40.83], [-73.981, 40.8], [-73.998, 40.78], [-74.016, 40.75], [-74.025, 40.72], [-74.035, 40.7]] },
      { name: 'East River', width: 600, line: [[-74.005, 40.698], [-73.99, 40.706], [-73.975, 40.708], [-73.968, 40.725], [-73.966, 40.745], [-73.952, 40.765], [-73.935, 40.782], [-73.915, 40.79], [-73.88, 40.795]] },
      { name: 'Harlem River', width: 180, line: [[-73.93, 40.798], [-73.932, 40.815], [-73.931, 40.835], [-73.922, 40.855], [-73.912, 40.873], [-73.921, 40.879]] },
    ],
    destruction: [
      { id: 'great-fire-1776', year: 1776.72, rebuilt: 1790, rings: [[[-74.0145, 40.7035], [-74.0115, 40.7045], [-74.009, 40.7085], [-74.0075, 40.713], [-74.011, 40.714], [-74.014, 40.71], [-74.016, 40.706]]] },
      { id: 'great-fire-1835', year: 1835.96, rebuilt: 1838, rings: [[[-74.011, 40.7048], [-74.0095, 40.7064], [-74.007, 40.7068], [-74.005, 40.705], [-74.008, 40.703], [-74.0105, 40.703]]] },
    ],
  },
  night: { electric: [1882, 1935], white: [1930, 1975] },
  carpet: { modern: [1920, 1960], gardens: [8, 25] },
};

/** The same, by its city's name. */
export const NEW_YORK_FABRIC = fabricStyle;

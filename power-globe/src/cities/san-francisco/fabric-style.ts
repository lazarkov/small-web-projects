import type { Area, BlockSize, DistrictKind, FabricStyle, FabricType, Facade, PickCtx, Role } from '../../city/layers/fabric-style';

/**
 * San Francisco's ordinary city for the fabric engine, with the East Bay,
 * southern Marin and the northern Peninsula inside the map.
 *
 * The buildings: whitewashed adobes of the Spanish and Mexican years; the
 * Gold Rush's board shacks and canvas, false-fronted wooden stores and,
 * after the fires of 1849-51, brick stores with iron shutters (Jackson
 * Square); then the wooden Victorian city - flat-fronted Italianates with
 * slanted bays, workers' cottages, Queen Annes with their gables to the
 * street, the mansions of Nob Hill and Pacific Heights, brick and stucco
 * commercial blocks downtown. After 1906: Edwardian flats over the burned
 * districts and the new Richmond, brick apartment hotels in the Tenderloin,
 * Chinatown's brick with balconies, cream terra-cotta offices downtown,
 * SoMa's brick warehouses; the Marina's Mediterranean stucco after 1915,
 * the Sunset's pastel row houses over garages (1925-55), Art Deco
 * apartments on Nob and Russian Hill; after the war the "Richmond Special"
 * boxes, the redevelopment slabs of the Western Addition, glass offices
 * downtown, Daly City's little boxes and ranch houses; today's glass and
 * fibre-cement condos in SoMa and Mission Bay. Across the bay: Oakland's
 * Victorians and downtown, Berkeley's brown shingles, craftsman bungalows,
 * Spanish revival, the hills' houses, Sausalito and Mill Valley.
 *
 * The plan (street bearings measured from the OSM tracks): the 50-vara
 * survey north of Market (1847: blocks 412.5 x 275 ft, its streets 9
 * degrees off the compass), the 100-vara survey south of Market (blocks
 * twice the size, parallel to Market at 45 degrees, cut by alleys), the
 * Western Addition's grid, the Mission's, the Sunset and Richmond avenues
 * (long blocks north-south, 25-foot lots), the curving streets of the
 * residence parks round Twin Peaks, the waterfront's piers and warehouses,
 * Potrero's and the Bayview's industry, Oakland's grid at 26 degrees,
 * Berkeley's, Alameda's and the suburbs'.
 *
 * Hills: the engine's fabric does not yet stand on CityConfig.ground (see
 * the report); `upland` here means the winding-street residence parks and
 * hill suburbs, not every hill - San Francisco ran its grid straight over
 * Nob, Russian and Telegraph Hills.
 */

// ---------------------------------------------------------------- building types (order = shader index, at most 32)
const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

const TYPES: FabricType[] = [
  // Spanish and Mexican (1776-1848): whitewashed adobe, a low red-tile roof, deep-set small windows.
  { id: 'adobe', floor: 3.4, chimney: { share: 0.2, color: '#b8a888' },
    roof: { pitch: 0.32, eaves: 0.7, mat: 'terracotta' },
    wall: F(['#e8e0cc', '#ddd2b8', '#cdb994', '#e4dccb'], { texture: 'stucco', trim: '#6a4a32', window: { bay: 4.2, w: 0.8, h: 1.1, sill: 1.0, lit: 0.5 }, shutters: '#5a4030', ground: 'door', groundShare: 0.6 }) },
  // The Gold Rush (1848-1852): board shacks and canvas houses, weathered and patched.
  { id: 'shanty', floor: 2.6,
    roof: { pitch: 0.7, eaves: 0.15, deep: 0.7, mat: 'shingle' },
    wall: F(['#8a7a64', '#e2dac4', '#75674f', '#a8987c'], { texture: 'clapboard', trim: '#6a5c48', window: { bay: 3.6, w: 0.7, h: 0.9, sill: 1.0, lit: 0.55 } }) },
  // False-fronted wooden stores, saloons and hotels (1849-1870s): painted boards, a tall square front, shop at the street.
  { id: 'falseFront', floor: 3.3,
    roof: { pitch: 0, eaves: 0.4, mat: 'tar' },
    wall: F(['#e2dccd', '#c9a86a', '#9a948a', '#a9876a'], { texture: 'clapboard', trim: '#f2ede0', window: { bay: 2.4, w: 0.9, h: 1.6, sill: 0.8, lit: 0.55 }, ground: 'shop', cornice: true }) },
  // Gold Rush brick (1850-1870, Jackson Square): two or three storeys, iron shutters against fire, a plain cornice.
  { id: 'goldBrick', floor: 3.6, chimney: { share: 0.3, color: '#6a3a2c' },
    roof: { pitch: 0, eaves: 0.25, mat: 'tar' },
    wall: F(['#8a4632', '#9a5a40', '#7e4836', '#c4b294'], { texture: 'brick', trim: '#cfc2a6', window: { bay: 2.5, w: 1.0, h: 2.0, sill: 0.7, lit: 0.45 }, shutters: '#2c2c2a', ground: 'shop', cornice: true }) },
  // Early frame house (1840s-1870s, and the farms): white clapboard, a gable, a porch; Greek and Gothic Revival.
  { id: 'frameHouse', floor: 3.0, chimney: { share: 0.75, color: '#7a5a48' },
    roof: { pitch: 0.85, eaves: 0.35, mat: 'shingle', late: [1920, 'asphalt'] },
    wall: F(['#ece8dc', '#ddd6c4', '#c9c6b4', '#e4dcc4'], { texture: 'clapboard', trim: '#f6f4ee', window: { bay: 2.8, w: 0.9, h: 1.6, sill: 0.8 }, shutters: '#3e4c40' }) },
  // Italianate (1860-1885): the flat front, a bracketed cornice hiding the roof, slanted bay windows, a stoop over a raised basement.
  { id: 'italianate', floor: 3.5, chimney: { share: 0.45, color: '#6e4a3c' },
    roof: { pitch: 0, eaves: 0.55, mat: 'flat' },
    wall: F(['#e6dfcc', '#b9c6c8', '#d9c79a', '#c9aba2'], { texture: 'clapboard', trim: '#f4f1e8', window: { bay: 2.4, w: 0.9, h: 2.1, sill: 0.6, lit: 0.35 }, ground: 'stoop', groundShare: 0.75, bay: 0.85, cornice: true }) },
  // Stick and Queen Anne (1880-1906): the gable to the street, bay windows, shingles and spindles, painted colours.
  { id: 'queenAnne', floor: 3.4, chimney: { share: 0.4, color: '#6a4a3e' },
    roof: { pitch: 1.05, eaves: 0.3, deep: 1, mat: 'shingle', late: [1925, 'asphalt'] },
    wall: F(['#8fa8b8', '#9cb09a', '#c99a98', '#d8c08a'], { texture: 'clapboard', trim: '#f2efe6', window: { bay: 2.5, w: 0.9, h: 2.0, sill: 0.7, lit: 0.35 }, ground: 'stoop', groundShare: 0.6, bay: 0.9, cornice: true }) },
  // Workers' cottage (1855-1915: South of Market, the Mission, Bernal, Potrero, West Oakland): one storey over a raised basement, a small gable or false front.
  { id: 'cottage', floor: 3.2, chimney: { share: 0.5, color: '#6a4a3e' },
    roof: { pitch: 0.75, pitchFrom: 0.35, eaves: 0.3, deep: 1, mat: 'shingle', late: [1925, 'asphalt'], flatBelow: 0.35 },
    wall: F(['#d8d0bc', '#b8c0b8', '#cdb8a0', '#e6e2d6'], { texture: 'clapboard', trim: '#f2efe6', window: { bay: 2.3, w: 0.85, h: 1.8, sill: 0.8 }, ground: 'stoop', groundShare: 0.5, bay: 0.3 }) },
  // Mansions (1870-1930: Nob Hill before 1906, Pacific Heights, Piedmont): big, a slate mansard with dormers, wood painted as stone or stone itself.
  { id: 'mansion', floor: 4.0, chimney: { share: 0.95, color: '#8a7a68' },
    roof: { pitch: 2.4, hip: 1, cap: 3.6, mansard: true, eaves: 0.4, mat: 'slate', dormers: { bay: 3.2 } },
    wall: F(['#d8cfbe', '#b8b2a6', '#c9b48a', '#e8e4da'], { texture: 'stone', trim: '#f0ece2', window: { bay: 3.0, w: 1.2, h: 2.4, sill: 0.6, lit: 0.6 }, ground: 'rustic', groundShare: 0.6, bay: 0.45, cornice: true, quoins: true }) },
  // Victorian commercial blocks (1865-1906: Kearny, Market, Mission, Broadway in Oakland): brick or stucco, bay windows over shops, a heavy cornice.
  { id: 'vicCommercial', floor: 4.0,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#8e5a44', '#d4c8b0', '#a8a294', '#c0a07a'], { texture: 'brick', trim: '#e8e0cc', window: { bay: 2.4, w: 1.1, h: 2.2, sill: 0.6, lit: 0.4 }, ground: 'shop', bay: 0.5, cornice: true, bands: true }) },
  // Edwardian flats (1900-1925): two or three flats over each other, full-height bays, a flat roof behind a cornice; stucco, shingle or rustic siding.
  { id: 'edwardian', floor: 3.2,
    roof: { pitch: 0, eaves: 0.5, mat: 'flat' },
    wall: F(['#ece6d8', '#dcd8cc', '#cdd2d2', '#e6d8bc'], { texture: 'stucco', trim: '#f8f6f0', window: { bay: 2.4, w: 1.0, h: 1.9, sill: 0.6, lit: 0.35 }, ground: 'shop', groundShare: 0.12, bay: 0.92, cornice: true }) },
  // Apartment hotels and walk-ups (1906-1930: the Tenderloin, Polk, North Beach, Nob Hill): five to seven storeys of brick with bays, fire escapes, shops.
  { id: 'aptHotel', floor: 3.1,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#a0624a', '#c4a47c', '#ddd2bc', '#8a5a44'], { texture: 'brick', trim: '#ece4d2', window: { bay: 2.2, w: 1.1, h: 1.8, sill: 0.8, lit: 0.4 }, ground: 'shop', groundShare: 0.7, bay: 0.55, cornice: true, fireEscape: 0.45 }) },
  // The rebuilt downtown (1906-1930): cream terra-cotta, granite and buff brick, a cornice - the white city after the fire.
  { id: 'terracotta', floor: 3.9,
    roof: { pitch: 0, eaves: 0.45, mat: 'flat' },
    wall: F(['#e4dccb', '#d6ccb6', '#bdb8ae', '#c8a882'], { texture: 'stone', trim: '#efe9dc', window: { bay: 2.1, w: 1.3, h: 2.1, sill: 0.8, lit: 0.35 }, ground: 'shop', cornice: true, bands: true, cool: true }) },
  // Chinatown (rebuilt 1906-1925): brick, painted fronts, recessed balconies on every floor, red and green trim, shops below.
  { id: 'chinatown', floor: 3.3,
    roof: { pitch: 0, eaves: 0.55, mat: 'tar' },
    wall: F(['#c9b9a0', '#b5a48a', '#8e4a37', '#ddd0b6'], { texture: 'brick', trim: '#9a2a22', window: { bay: 2.4, w: 1.2, h: 1.8, sill: 0.8, lit: 0.55 }, ground: 'shop', balconies: [1, 2, 3], cornice: true }) },
  // The Marina and Cow Hollow (1915-1940): Mediterranean stucco, a red-tile roof or parapet, arched windows, a garage below.
  { id: 'marina', floor: 3.2,
    roof: { pitch: 0.38, pitchFrom: 0.45, eaves: 0.35, hip: 1, mat: 'terracotta', flatBelow: 0.45 },
    wall: F(['#ece2cc', '#e6cfb8', '#f2ece0', '#dcd6c4'], { texture: 'stucco', trim: '#7a5a40', window: { bay: 2.8, w: 1.3, h: 1.8, sill: 0.7 }, ground: 'door', groundShare: 0.5, bay: 0.55 }) },
  // The Sunset's and the Excelsior's row houses (1925-1955, Doelger, Gellert): pastel stucco, the living floor over a garage, a tile-trimmed parapet.
  { id: 'sunsetRow', floor: 3.0,
    roof: { pitch: 0.3, pitchFrom: 0.86, eaves: 0.2, hip: 1, mat: 'terracotta', flatBelow: 0.86 },
    wall: F(['#e9dcc4', '#d8e4dc', '#ecd2c8', '#d6dde4'], { texture: 'stucco', trim: '#f8f6ee', window: { bay: 3.4, w: 1.9, h: 1.6, sill: 0.8, lit: 0.3 }, ground: 'door', bay: 0.35 }) },
  // Art Deco and Moderne apartment houses (1922-1940, Nob, Russian and Telegraph Hills): pale concrete and stucco, set-backs, a cornice line.
  { id: 'deco', floor: 3.1,
    roof: { pitch: 0, eaves: 0.25, mat: 'flat' },
    wall: F(['#e8e2d4', '#ddd6c6', '#cfc6b2', '#e4dcc8'], { texture: 'concrete', trim: '#f4f0e6', window: { bay: 2.4, w: 1.3, h: 1.7, sill: 0.8 }, ground: 'rustic', bay: 0.4, cornice: true }) },
  // Craftsman bungalow (1905-1930, the East Bay and Peninsula, the outer Mission): one storey, low gable, deep eaves.
  { id: 'bungalow', floor: 3.0, chimney: { share: 0.55, color: '#7a6e64' },
    roof: { pitch: 0.42, eaves: 0.9, deep: 0.6, mat: 'shingle', late: [1925, 'asphalt'] },
    wall: F(['#8a7a60', '#6e7a68', '#a08a6a', '#c8b89a'], { texture: 'clapboard', trim: '#e8e0d0', window: { bay: 3.2, w: 1.4, h: 1.3, sill: 0.9 } }) },
  // Brown shingle (1895-1920, Berkeley, Russian Hill, Presidio Heights): dark redwood shingle walls, a steep gable, small-paned windows.
  { id: 'brownShingle', floor: 3.1, chimney: { share: 0.7, color: '#6a5a4e' },
    roof: { pitch: 0.95, eaves: 0.55, deep: 0.5, mat: 'shingle' },
    wall: F(['#5e4634', '#6a4e38', '#4e3a2c', '#76583e'], { texture: 'clapboard', trim: '#e2dac6', window: { bay: 3.0, w: 1.2, h: 1.5, sill: 0.8, lit: 0.55 } }) },
  // Spanish Colonial Revival (1920-1940: St. Francis Wood, the Peninsula, the East Bay): white stucco, red barrel tiles.
  { id: 'spanish', floor: 3.0, chimney: { share: 0.35, color: '#d8ccb4' },
    roof: { pitch: 0.38, eaves: 0.3, hip: 1, hipFrom: 0.45, mat: 'terracotta' },
    wall: F(['#ece4d4', '#f2ead8', '#e6d8c0', '#ddd0bc'], { texture: 'stucco', trim: '#6a4a32', window: { bay: 3.0, w: 1.0, h: 1.4, sill: 0.9 } }) },
  // Postwar houses (1945-1975): Daly City's and Westlake's little stucco boxes, ranch houses in the suburbs, a low roof.
  { id: 'ranch', floor: 2.8,
    roof: { pitch: 0.3, eaves: 0.6, hip: 1, hipFrom: 0.5, mat: 'asphalt', alt: [0.85, 'tar'] },
    wall: F(['#e4dccb', '#c9d4d4', '#d8c4b4', '#e8e4dc'], { texture: 'stucco', trim: '#f4f2ec', window: { bay: 3.4, w: 1.8, h: 1.2, sill: 0.9 } }) },
  // The "Richmond Special" and its kin (1955-1980): boxy stucco apartments over garages, wide aluminium windows.
  { id: 'special', floor: 2.8,
    roof: { pitch: 0, eaves: 0.2, mat: 'flat' },
    wall: F(['#e8e4da', '#d8d0c0', '#c8ccc8', '#e2d4bc'], { texture: 'stucco', trim: '#f2f0ea', window: { bay: 3.2, w: 2.2, h: 1.4, sill: 0.8, lit: 0.35 }, ground: 'door' }) },
  // Redevelopment and public housing (1950-1980: the Western Addition, Diamond Heights, Hunters Point, Parkmerced): concrete slabs and mid-rise blocks.
  { id: 'slabApt', floor: 2.9,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c8c4ba', '#b8b4aa', '#d4d0c6', '#a8a49a'], { texture: 'concrete', window: { bay: 3.0, w: 1.7, h: 1.4, sill: 0.9 } }) },
  // Glass and precast offices (after 1955): curtain walls, bronze glass, concrete bands.
  { id: 'glassOffice', floor: 3.9,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#6e7c86', '#8a96a0', '#5a6670', '#56504a'], { texture: 'glass', window: { bay: 1.6, w: 1.5, h: 2.4, sill: 0.6, lit: 0.45 }, cool: true }) },
  // Today's condos and lofts (1990-): glass, fibre-cement panels and concrete, SoMa, Mission Bay, Rincon Hill, Oakland.
  { id: 'condo', floor: 3.1,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#d0d0ca', '#5e6062', '#8a7e74', '#c4bcb0'], { texture: 'concrete', window: { bay: 2.6, w: 2.2, h: 2.3, sill: 0.4, lit: 0.5 }, ground: 'shop', groundShare: 0.6 }) },
  { id: 'glassCondo', floor: 3.1,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#9fb4c0', '#b8c4c8', '#7f96a4', '#c0bcb2'], { texture: 'glass', window: { bay: 1.5, w: 1.4, h: 2.6, sill: 0.3, lit: 0.5 } }) },
  // Brick warehouses and lofts (1870-1930: the waterfront, South of Market, Jack London Square).
  { id: 'warehouse', floor: 4.4,
    roof: { pitch: 0, eaves: 0.2, mat: 'tar' },
    wall: F(['#8a4a38', '#9a5e46', '#c8bca4', '#7a4436'], { texture: 'brick', trim: '#c8b8a0', window: { bay: 3.0, w: 1.6, h: 2.4, sill: 0.9, lit: 0.1 }, cool: true }) },
  // Pier sheds, factories and warehouses (the Embarcadero, Potrero, the Bayview, Emeryville, the Port of Oakland).
  { id: 'shed', floor: 6.5,
    roof: { pitch: 0.14, eaves: 0.3, cap: 1.8, mat: 'metal', alt: [0.75, 'sawtooth'] },
    wall: { finish: 'factory' } },
  // Churches: wooden Gothic and Mission Revival, stucco and stone.
  { id: 'church', floor: 6.5,
    roof: { pitch: 1.2, eaves: 0.3, mat: 'slate', alt: [0.6, 'terracotta'] },
    wall: F(['#e6e2d8', '#bcb4a6', '#8a5a44', '#ece4d0'], { texture: 'stucco', trim: '#5a4438', window: { bay: 4.0, w: 1.4, h: 4.0, sill: 1.5, lit: 0.3 } }) },
  { id: 'steeple', floor: 6.0,
    roof: { pitch: 3.0, eaves: 0.1, hip: 1, mat: 'slate', alt: [0.7, 'copper'] },
    wall: F(['#e6e2d8', '#bcb4a6', '#ece4d0', '#c8bca4'], { texture: 'stucco', trim: '#5a4438', window: { bay: 3.0, w: 0.9, h: 2.6, sill: 1.2, lit: 0.2 } }) },
  // Ranch and farm fences and adobe walls.
  { id: 'fence', floor: 1.4, height: 1.4,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#a89a80', '#c4b898', '#8a7c66'], { texture: 'stucco', window: { bay: 50, w: 0.01, h: 0.01, lit: 0 } }) },
  // Barns and dairy sheds of the ranchos and farms (the Bayview, Visitacion Valley, the East Bay, Marin, the Peninsula).
  { id: 'barn', floor: 5.0,
    roof: { pitch: 0.9, eaves: 0.4, mat: 'shingle' },
    wall: F(['#7a3a2e', '#8a7a62', '#6e6458', '#a89a7e'], { texture: 'clapboard', trim: '#d8ccb4', window: { bay: 7.0, w: 2.6, h: 3.2, sill: 0.05, lit: 0.1 } }) },
];

// ---------------------------------------------------------------- geography
/** km per degree at 37.78 N. */
const KX = 87.99, KZ = 111.0;
type Pt = [number, number];
const inBox = (b: readonly [number, number, number, number], lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
const near = (lon: number, lat: number, p: Pt, km: number) => Math.hypot((lon - p[0]) * KX, (lat - p[1]) * KZ) < km;

/** Market Street runs from the Ferry Building toward Twin Peaks at 45 degrees: which side of it a place is. */
const FERRY: Pt = [-122.3937, 37.7955];
const MDIR: Pt = [-0.7042, -0.71];
/** North-west of Market (the Market direction turned clockwise by 90 degrees). */
const northOfMarket = (lon: number, lat: number) => {
  const dx = (lon - FERRY[0]) * KX, dy = (lat - FERRY[1]) * KZ;
  return dx * MDIR[1] - dy * MDIR[0] > 0;
};

/** The waterfronts lined with piers, warehouses and pier sheds (the Embarcadero, China Basin, Pier 70, India Basin; Oakland's). */
const DOCKS: Pt[][] = [
  [[-122.4235, 37.8075], [-122.4167, 37.8085], [-122.4098, 37.8087], [-122.4045, 37.8075], [-122.4005, 37.806], [-122.397, 37.8015], [-122.3937, 37.7955], [-122.3905, 37.7915], [-122.388, 37.788], [-122.3875, 37.7825], [-122.387, 37.777], [-122.3878, 37.7705], [-122.387, 37.766], [-122.3835, 37.759], [-122.383, 37.752], [-122.3835, 37.745], [-122.376, 37.737], [-122.37, 37.73]],
  [[-122.325, 37.81], [-122.31, 37.805], [-122.295, 37.797], [-122.28, 37.795], [-122.27, 37.794], [-122.255, 37.788], [-122.24, 37.78]],
  [[-122.485, 37.855], [-122.478, 37.862], [-122.49, 37.868], [-122.5, 37.875]],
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

/** Industrial land: Mission Bay's rail yards, Potrero Point and Dogpatch, Islais Creek and Butchertown, Hunters Point, Brisbane and South San Francisco, Emeryville, West Oakland and the port, the estuary, Alameda's naval air station, Richmond. */
const INDUSTRY: [number, number, number, number][] = [
  [-122.3985, 37.7655, -122.3855, 37.7765], // Mission Bay (rail yards; condos and biotech after 2000)
  [-122.3925, 37.7495, -122.381, 37.7655], // Potrero Point, Pier 70, Dogpatch's waterfront
  [-122.4035, 37.7385, -122.381, 37.7495], // Islais Creek, Butchertown
  [-122.388, 37.716, -122.355, 37.737], // Hunters Point
  [-122.408, 37.683, -122.385, 37.708], // Brisbane, the Southern Pacific yards
  [-122.418, 37.632, -122.375, 37.668], // South San Francisco, "the Industrial City"
  [-122.3, 37.828, -122.282, 37.845], // Emeryville
  [-122.335, 37.795, -122.288, 37.816], // West Oakland, the Oakland Mole, the port
  [-122.278, 37.776, -122.215, 37.794], // the Oakland estuary, Jack London Square to Fruitvale
  [-122.335, 37.772, -122.288, 37.795], // Alameda Point (the naval air station)
  [-122.38, 37.905, -122.31, 37.95], // Richmond's shore
  [-122.305, 37.85, -122.293, 37.875], // west Berkeley
];

/** The fault-line foot of the East Bay hills: east of it the hills (winding streets, houses in gardens). */
const eastHill = (lon: number, lat: number) => lon > -122.247 + (37.85 - lat) * 0.78;

/** The character of a place: who built what there. */
type Char =
  | 'cove' | 'plaza' | 'chinatown' | 'northbeach' | 'nob' | 'tenderloin' | 'soma' | 'western' | 'pacific' | 'marina' | 'mission' | 'noe'
  | 'potrero' | 'southern' | 'bayview' | 'richmond' | 'sunset' | 'peaks' | 'industry' | 'treasure'
  | 'oakdown' | 'oakwest' | 'oakflat' | 'berkeley' | 'eastHills' | 'marin' | 'pen' | 'penOld';

function charOf(lon: number, lat: number): Char {
  for (const b of INDUSTRY) if (inBox(b, lon, lat)) return 'industry';
  if (inBox([-122.382, 37.808, -122.36, 37.835], lon, lat)) return 'treasure';
  // Marin: Sausalito, Marin City, Mill Valley, Tiburon, Belvedere.
  if (lat > 37.815 && lon < -122.39) return 'marin';
  // The East Bay.
  if (lon > -122.336) {
    if (near(lon, lat, [-122.2715, 37.8045], 1.0)) return 'oakdown';
    if (eastHill(lon, lat)) return 'eastHills';
    if (near(lon, lat, [-122.268, 37.87], 1.3) || (lat > 37.858 && lon > -122.29)) return 'berkeley';
    if ((lon < -122.278 && lat > 37.8 && lat < 37.83) || lat < 37.79) return 'oakwest';
    return 'oakflat';
  }
  // The Peninsula: Daly City, Colma, Brisbane, South San Francisco, San Bruno, Millbrae; Burlingame and San Mateo older.
  if (lat < 37.708) return lat < 37.6 ? 'penOld' : 'pen';
  // San Francisco.
  if (lon > -122.4235 && northOfMarket(lon, lat)) {
    if (inBox([-122.409, 37.791, -122.4045, 37.7975], lon, lat)) return 'chinatown';
    if (inBox([-122.4065, 37.7935, -122.4025, 37.7985], lon, lat)) return 'plaza';
    if (lon > -122.4025 && lat < 37.7985) return 'cove';
    if (lat > 37.7975 && lon > -122.4165) return 'northbeach';
    if (lat > 37.789) return 'nob';
    return 'tenderloin';
  }
  if (lon > -122.4235) {
    // South of Market, the Mission, Potrero Hill, the Bayview.
    if (lat < 37.745) return lon > -122.405 ? 'bayview' : 'southern';
    if (lat < 37.7665 && lon > -122.4065) return 'potrero';
    if (lat < 37.7695 && lon < -122.4065) return 'mission';
    return 'soma';
  }
  // West of Van Ness.
  if (lat > 37.7985 && lon > -122.4505) return 'marina';
  if (lat > 37.786 && lon > -122.455) return 'pacific';
  if (lon < -122.4585 || (lon < -122.452 && lat > 37.773)) {
    if (lat > 37.7725) return 'richmond';
    if (lat > 37.7565 || lon < -122.47 || lat < 37.728) return lat < 37.728 && lon > -122.47 ? 'southern' : 'sunset';
    return 'peaks';
  }
  if (lat > 37.7645) return 'western';
  if (lat > 37.748 && lon > -122.4285) return 'mission';
  if (lat > 37.742 && lon > -122.4455) return 'noe';
  if (lon < -122.44 && lat > 37.728) return 'peaks';
  return 'southern';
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

/**
 * Winding streets and houses in gardens: the residence parks round Twin
 * Peaks (Forest Hill, St. Francis Wood, Sea Cliff, Diamond Heights...), the
 * East Bay hills, Marin, the Peninsula's hill suburbs.
 */
function upland(lon: number, lat: number): boolean {
  const ch = charAt(lon, lat);
  if (ch === 'peaks' || ch === 'eastHills' || ch === 'marin') return true;
  if (ch === 'richmond') return lon < -122.484 && lat > 37.783; // Sea Cliff
  if (ch === 'pen' || ch === 'penOld') return lon < -122.49 || (lat < 37.6 && lon < -122.36) || inBox([-122.44, 37.67, -122.41, 37.7], lon, lat); // the coast hills, the San Mateo hills, San Bruno Mountain's skirt
  if (ch === 'southern') return inBox([-122.447, 37.733, -122.432, 37.745], lon, lat); // Glen Park's slopes
  return false;
}

const charZone = (...cs: Char[]): Area => ({ test: (lon, lat) => cs.includes(charAt(lon, lat)) });

// ---------------------------------------------------------------- redevelopment
/**
 * Postwar clearance and rebuilding: [lon, lat, radius m, from, type, floors [a, b]].
 * The Western Addition A-1 and A-2 (Geary, the Fillmore, Japantown), the
 * Golden Gateway (the produce market's ground), Yerba Buena, Diamond
 * Heights, Hunters Point's housing, Parkmerced, Westlake, St. Francis Square.
 */
const RENEWAL: [number, number, number, number, string, [number, number]][] = [
  [-122.4325, 37.7835, 420, 1958, 'slabApt', [4, 10]], // Western Addition A-1, the Geary corridor
  [-122.4295, 37.7795, 380, 1966, 'slabApt', [3, 6]], // A-2, the Fillmore
  [-122.4305, 37.7852, 160, 1966, 'glassOffice', [4, 6]], // Japantown's centre
  [-122.3985, 37.7965, 300, 1961, 'slabApt', [4, 8]], // the Golden Gateway (its towers are in towers.json)
  [-122.402, 37.785, 260, 1975, 'condo', [5, 9]], // Yerba Buena Center (Moscone, the gardens)
  [-122.442, 37.7395, 420, 1960, 'special', [2, 4]], // Diamond Heights
  [-122.375, 37.7315, 450, 1955, 'slabApt', [2, 4]], // Hunters Point's housing
  [-122.4785, 37.7175, 560, 1948, 'special', [2, 3]], // Parkmerced's garden apartments
  [-122.483, 37.703, 300, 1950, 'special', [3, 4]], // Westlake's apartments
  [-122.4425, 37.7275, 160, 1962, 'slabApt', [3, 4]], // the Excelsior's projects
];
function renewalAt(lon: number, lat: number, y: number): [string, [number, number]] | null {
  if (y < 1948) return null;
  for (const [l, a, r, from, type, fl] of RENEWAL) {
    if (y < from) continue;
    if (near(lon, lat, [l, a], r / 1000)) return [type, fl];
  }
  return null;
}

// ---------------------------------------------------------------- what stands on a lot
type Out = { type: string; floors: number };
type Fl = (a: number, b: number) => number;

/**
 * The eras a lot is looked at in: Spanish and Mexican, the Gold Rush, the
 * brick and wooden city after the fires, the Italianate city, the Queen
 * Anne city, the city rebuilt after 1906, the Sunset's years and the
 * war, postwar, the late century, today. Each era a share of the lots (by
 * place and era, see `redevelop`) is rebuilt; the rest keep what they had.
 */
const ERA_END = [1848, 1852, 1866, 1885, 1906.25, 1930, 1950, 1980, 2003, Infinity];
const eraOf = (y: number) => {
  let e = 0;
  while (y >= ERA_END[e]) e++;
  return e;
};
/** Inside these windows a pick on a standing lot is its rebuilding after a disaster: the fires of 1849-51, 1906, the Marina in 1989. */
const FIRES: [number, number][] = [[1849.9, 1856], [1906.25, 1916], [1989.78, 1992]];

/** A random number per parcel (25-35 m of street front, a few lots) and salt: neighbours are built and rebuilt together. */
function parcel(lon: number, lat: number, salt: number): number {
  const i = Math.floor((lon * KX * 1000) / 30), j = Math.floor((lat * KZ * 1000) / 34);
  let h = (i * 374761393 + j * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Share of a place's lots rebuilt in an era by their owners (not by disaster). San Francisco keeps its houses. */
function redevelop(e: number, ch: Char, role: Role, docks: boolean): number {
  if (role === 'house') return [0, 0.3, 0.3, 0.25, 0.2, 0.2, 0.15, 0.2, 0.1, 0.08][e];
  if (role === 'back') return e >= 7 ? 0.6 : 0.3;
  if (role === 'factory') return e >= 9 ? (ch === 'industry' || ch === 'soma' ? 0.45 : 0.25) : 0.3;
  if (docks && e >= 7) return 0.4;
  const T: Partial<Record<Char, number>>[] = [
    {},
    // The Gold Rush: Yerba Buena's adobes and cottages give way to stores.
    { cove: 0.8, plaza: 0.6, chinatown: 0.6, tenderloin: 0.4, northbeach: 0.3 },
    // After the Gold Rush: the shacks and wooden stores go.
    { cove: 0.9, plaza: 0.85, chinatown: 0.75, northbeach: 0.6, tenderloin: 0.6, nob: 0.5, soma: 0.55 },
    // The Italianate city.
    { cove: 0.6, plaza: 0.4, chinatown: 0.4, tenderloin: 0.5, nob: 0.45, northbeach: 0.4, soma: 0.4, oakdown: 0.5, mission: 0.25, western: 0.2 },
    // The Queen Anne city, the first steel offices.
    { cove: 0.5, tenderloin: 0.45, nob: 0.35, soma: 0.3, oakdown: 0.5, western: 0.15, mission: 0.15, pacific: 0.3, oakwest: 0.15 },
    // After 1906 (the burned lots are rebuilt anyway): the unburned city adds flats.
    { cove: 0.5, tenderloin: 0.3, western: 0.15, pacific: 0.3, mission: 0.12, noe: 0.08, oakdown: 0.5, oakwest: 0.12, oakflat: 0.15, berkeley: 0.15, nob: 0.35 },
    { cove: 0.25, nob: 0.3, tenderloin: 0.12, oakdown: 0.25, pacific: 0.15, marina: 0.05 },
    // Postwar: offices downtown, apartments in the Richmond and Sunset, the freeways' and redevelopment's clearances.
    { cove: 0.6, plaza: 0.08, nob: 0.18, tenderloin: 0.12, soma: 0.25, western: 0.1, pacific: 0.12, richmond: 0.12, sunset: 0.05, marina: 0.06, oakdown: 0.4, oakflat: 0.12, berkeley: 0.12, oakwest: 0.15, pen: 0.1 },
    // Late century: downtown towers, SoMa's lofts.
    { cove: 0.45, soma: 0.3, tenderloin: 0.06, oakdown: 0.25, mission: 0.03, potrero: 0.08 },
    // Today: SoMa, Mission Bay, Rincon Hill, the Mission and Oakland's condos.
    { cove: 0.3, soma: 0.3, mission: 0.06, potrero: 0.18, oakdown: 0.35, oakwest: 0.06, oakflat: 0.05, tenderloin: 0.05, western: 0.03, nob: 0.04 },
  ];
  const D = [0, 0, 0.4, 0.2, 0.15, 0.1, 0.06, 0.05, 0.03, 0.03];
  return T[e][ch] ?? D[e];
}

/** The makeshift and the old go first: shacks after the Gold Rush, adobes and false fronts as the city grows. */
function makeshift(e: number, type: string): number {
  if (e < 1) return 0;
  if (e < 2) return type === 'adobe' ? 0.65 : 0;
  if (type === 'shanty') return 0.95;
  if (type === 'adobe') return e >= 3 ? 0.9 : 0.6;
  if (type === 'falseFront') return e >= 3 ? 0.6 : 0.3;
  return 0;
}

// The lot being looked at: the engine asks about one lot at a time, its first building and then each renewal in order.
let cur: PickCtx | null = null;
let curRole: Role = 'front';
let curEra = 0;
let curOut: Out = { type: 'cottage', floors: 1 };

function pick(role: Role, y: number, c: PickCtx): Out {
  const R = c.R;
  const fl = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
  switch (role) {
    case 'wall':
      return { type: 'fence', floors: 1 };
    case 'barracks':
      return { type: y < 1850 ? 'adobe' : 'barn', floors: 1 };
    case 'hall':
      return y < 1850 ? { type: 'adobe', floors: 1 } : { type: 'frameHouse', floors: 2 };
    case 'religious':
      return { type: 'church', floors: y < 1870 ? 1 : 2 };
    case 'gate':
      return { type: 'steeple', floors: y < 1870 ? 3 : fl(4, 6) };
    case 'office':
      if (y < 1906) return { type: 'vicCommercial', floors: fl(4, 7) };
      if (y < 1955) return { type: 'terracotta', floors: fl(6, 12) };
      return { type: 'glassOffice', floors: fl(10, 18) };
    case 'slab':
      if (y < 1990) return { type: 'slabApt', floors: c.base || fl(4, 8) };
      return { type: 'condo', floors: fl(6, 12) };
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
    const docks = role !== 'house' && nearDocks(c.lon, c.lat, 0.18);
    for (let k = curEra + 1; k <= e; k++) {
      if (parcel(c.lon, c.lat, 50 + k) < Math.max(redevelop(k, ch, role, docks), makeshift(k, curOut.type)) || (k >= 7 && renewalAt(c.lon, c.lat, y))) {
        curOut = fresh(role, y, ch, c, fl);
        break;
      }
    }
    curEra = e;
  }
  return curOut;
}

function fresh(role: Role, y: number, ch: Char, c: PickCtx, fl: Fl): Out {
  // Decisions and heights by parcel, so that rows of houses and big buildings come out whole.
  const e = eraOf(y);
  const pr = parcel(c.lon, c.lat, 10 + e);
  const pf = parcel(c.lon, c.lat, 977 + e);
  const pfl: Fl = (a, b) => a + Math.floor(pf * (b - a + 1));
  const rn = role !== 'factory' ? renewalAt(c.lon, c.lat, y) : null;
  if (rn) return { type: rn[0], floors: pfl(rn[1][0], rn[1][1]) };
  if (role === 'factory') return factory(y, ch, c, pr, pfl);
  if (role === 'house') return house(y, ch, c, c.R, fl);
  if (role === 'back') return back(y, ch, c.R, fl);
  return street(y, ch, c, pr, pfl, c.R);
}

function factory(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  if (y < 1870) return r < 0.6 ? { type: 'shanty', floors: 1 } : { type: 'warehouse', floors: fl(2, 3) };
  if (y < 1906.25) return r < 0.55 ? { type: 'warehouse', floors: fl(2, 4) } : { type: 'shed', floors: 1 };
  if (y < 1950) return r < 0.45 ? { type: 'warehouse', floors: fl(3, 6) } : { type: 'shed', floors: 1 };
  if (y < 1998) return r < 0.8 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(3, 5) };
  // Mission Bay, Dogpatch, Emeryville, Oakland's waterfront: condos, labs and lofts.
  const mb = inBox([-122.3985, 37.7655, -122.3855, 37.7765], c.lon, c.lat) || inBox([-122.3, 37.828, -122.282, 37.845], c.lon, c.lat);
  if (mb && r < 0.75) return { type: r < 0.3 ? 'glassOffice' : 'condo', floors: fl(5, 10) };
  if (ch === 'industry' && r < 0.12 + 0.4 * c.k) return { type: 'condo', floors: fl(4, 7) };
  return r < 0.8 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(3, 5) };
}

const EAST = new Set<Char>(['oakdown', 'oakwest', 'oakflat', 'berkeley', 'eastHills']);
const SUBURB = new Set<Char>(['marin', 'pen', 'penOld', 'eastHills']);

function house(y: number, ch: Char, c: PickCtx, R: () => number, fl: Fl): Out {
  const r = R();
  if (y < 1848) return { type: r < 0.65 ? 'adobe' : 'frameHouse', floors: 1 };
  if (y < 1852) return { type: r < 0.55 ? 'shanty' : 'frameHouse', floors: r < 0.8 ? 1 : 2 };
  if (y < 1880) return r < 0.6 ? { type: 'frameHouse', floors: fl(1, 2) } : { type: 'italianate', floors: 2 };
  if (y < 1906.25) {
    if (ch === 'berkeley' || ch === 'eastHills' || (ch === 'marin' && r < 0.6)) return { type: r < 0.65 ? 'brownShingle' : 'queenAnne', floors: 2 };
    if (ch === 'pacific' && r < 0.4) return { type: 'mansion', floors: 3 };
    return r < 0.55 ? { type: 'queenAnne', floors: 2 } : r < 0.8 ? { type: 'cottage', floors: 1 } : { type: 'frameHouse', floors: 2 };
  }
  if (y < 1930) {
    if (ch === 'berkeley' || ch === 'eastHills' || ch === 'marin') return r < 0.35 ? { type: 'brownShingle', floors: 2 } : r < 0.7 ? { type: 'bungalow', floors: 1 } : { type: 'spanish', floors: fl(1, 2) };
    if (ch === 'peaks' || ch === 'pacific') return r < 0.5 ? { type: 'spanish', floors: 2 } : r < 0.75 ? { type: 'brownShingle', floors: 2 } : { type: 'marina', floors: 2 };
    if (ch === 'pen' || ch === 'penOld' || EAST.has(ch)) return r < 0.6 ? { type: 'bungalow', floors: 1 } : { type: 'spanish', floors: fl(1, 2) };
    return r < 0.45 ? { type: 'bungalow', floors: 1 } : { type: 'edwardian', floors: 2 };
  }
  if (y < 1946) {
    if (ch === 'peaks' || SUBURB.has(ch) || EAST.has(ch)) return r < 0.55 ? { type: 'spanish', floors: fl(1, 2) } : r < 0.8 ? { type: 'marina', floors: 2 } : { type: 'bungalow', floors: 1 };
    return { type: r < 0.7 ? 'sunsetRow' : 'spanish', floors: 2 };
  }
  if (y < 1985) {
    if (r < 0.03 + 0.2 * c.k) return { type: 'special', floors: fl(3, 4) };
    if (ch === 'peaks' && r < 0.5) return { type: 'special', floors: 2 };
    return { type: 'ranch', floors: r < 0.6 ? 1 : 2 };
  }
  if (ch === 'marin' || ch === 'eastHills' || ch === 'peaks') return r < 0.5 ? { type: 'condo', floors: 2 } : { type: 'ranch', floors: 2 };
  return { type: 'ranch', floors: 2 };
}

function back(y: number, ch: Char, R: () => number, fl: Fl): Out {
  const r = R();
  if (y < 1848) return { type: 'adobe', floors: 1 };
  if (y < 1856) return { type: 'shanty', floors: 1 };
  if (y < 1906.25) {
    if (ch === 'cove' || ch === 'plaza' || ch === 'soma') return r < 0.5 ? { type: 'warehouse', floors: fl(2, 3) } : { type: 'cottage', floors: 1 };
    if (ch === 'chinatown') return { type: 'goldBrick', floors: fl(2, 3) };
    return { type: 'cottage', floors: 1 };
  }
  if (ch === 'chinatown') return { type: 'chinatown', floors: fl(2, 3) };
  if (ch === 'cove' || ch === 'soma' || ch === 'tenderloin') return { type: 'warehouse', floors: fl(1, 2) };
  // Rear cottages, sheds and garages.
  return { type: r < 0.5 ? 'cottage' : 'special', floors: 1 };
}

/**
 * What lines the streets, era by era and place by place: `r` decides (one
 * per parcel), `fl` gives the parcel's storeys, `R` the lot's own draws.
 */
function street(y: number, ch: Char, c: PickCtx, r: number, fl: Fl, R: () => number): Out {
  const k = c.k;
  const down = ch === 'cove' || ch === 'plaza';
  // Yerba Buena: adobes round the plaza, a few frame houses and stores from the 1830s.
  if (y < 1848) {
    const q = R();
    if (y < 1839 || q < 0.3) return { type: 'adobe', floors: 1 };
    return q < 0.5 ? { type: 'shanty', floors: 1 } : { type: 'frameHouse', floors: R() < 0.4 ? 2 : 1 };
  }
  // The Gold Rush: canvas and board, false-fronted stores downtown; the first brick after the fires.
  if (y < 1852) {
    if ((down || ch === 'chinatown') && y > 1850.4 && r < 0.18) return { type: 'goldBrick', floors: fl(2, 3) };
    if (down || ch === 'chinatown' || ch === 'tenderloin') return r < 0.6 ? { type: 'falseFront', floors: fl(1, 2) } : { type: 'shanty', floors: 1 };
    return r < 0.55 ? { type: 'shanty', floors: 1 } : r < 0.8 ? { type: 'falseFront', floors: fl(1, 2) } : { type: 'frameHouse', floors: 2 };
  }
  const docks = y >= 1852 && y < 1975 && nearDocks(c.lon, c.lat, 0.18) && ch !== 'marina' && ch !== 'pacific';
  if (docks) {
    if (y < 1906.25) return r < 0.6 ? { type: 'warehouse', floors: fl(2, 4) } : r < 0.8 ? { type: 'shed', floors: 1 } : { type: 'falseFront', floors: 2 };
    return r < 0.55 ? { type: 'warehouse', floors: fl(3, 6) } : { type: 'shed', floors: 1 };
  }
  // The brick and wooden city after the fires.
  if (y < 1866) {
    switch (ch) {
      case 'cove':
      case 'plaza':
        return r < 0.75 ? { type: 'goldBrick', floors: fl(2, 4) } : { type: 'falseFront', floors: fl(2, 3) };
      case 'chinatown':
        return r < 0.55 ? { type: 'goldBrick', floors: fl(2, 3) } : { type: 'falseFront', floors: fl(2, 3) };
      case 'tenderloin':
      case 'northbeach':
      case 'soma':
        if (r < 0.2 + 0.4 * k) return { type: 'falseFront', floors: fl(2, 3) };
        return y > 1858 && r < 0.6 ? { type: 'italianate', floors: 2 } : { type: 'frameHouse', floors: 2 };
      case 'oakdown':
        return r < 0.5 ? { type: 'falseFront', floors: 2 } : { type: 'frameHouse', floors: 2 };
      default:
        if (r < 0.15 + 0.3 * k) return { type: 'falseFront', floors: 2 };
        return y > 1858 && r < 0.45 ? { type: 'italianate', floors: 2 } : { type: 'frameHouse', floors: fl(1, 2) };
    }
  }
  // The Italianate city (1866-1885): cable cars from 1873, the Palace Hotel, the Western Addition and the Mission filling.
  if (y < 1885) {
    switch (ch) {
      case 'cove':
        return r < 0.6 ? { type: 'vicCommercial', floors: fl(3, 5) } : { type: 'goldBrick', floors: fl(3, 4) };
      case 'plaza':
        return r < 0.6 ? { type: 'goldBrick', floors: fl(2, 4) } : { type: 'vicCommercial', floors: fl(3, 4) };
      case 'chinatown':
        return r < 0.6 ? { type: 'goldBrick', floors: fl(3, 4) } : { type: 'vicCommercial', floors: fl(3, 4) };
      case 'tenderloin':
        if (r < 0.15 + 0.55 * k) return { type: 'vicCommercial', floors: fl(3, 5) };
        return { type: 'italianate', floors: fl(2, 3) };
      case 'nob':
        if (r < 0.3) return { type: 'mansion', floors: 3 };
        return { type: 'italianate', floors: fl(2, 3) };
      case 'soma':
        if (r < 0.1 + 0.4 * k) return { type: 'vicCommercial', floors: fl(3, 4) };
        return r < 0.55 ? { type: 'cottage', floors: 1 } : { type: 'italianate', floors: 2 };
      case 'northbeach':
        return r < 0.4 ? { type: 'cottage', floors: 1 } : { type: 'italianate', floors: 2 };
      case 'pacific':
        return r < 0.35 ? { type: 'mansion', floors: 3 } : { type: 'italianate', floors: fl(2, 3) };
      case 'oakdown':
        return r < 0.6 ? { type: 'vicCommercial', floors: fl(2, 4) } : { type: 'italianate', floors: 2 };
      case 'berkeley':
      case 'oakflat':
      case 'eastHills':
      case 'marin':
      case 'pen':
      case 'penOld':
        return r < 0.6 ? { type: 'frameHouse', floors: 2 } : { type: 'italianate', floors: 2 };
      default:
        if (r < 0.08 + 0.4 * k) return { type: 'vicCommercial', floors: fl(2, 3) };
        return r < 0.7 ? { type: 'italianate', floors: fl(2, 3) } : { type: 'cottage', floors: 1 };
    }
  }
  // The Queen Anne city (1885-1906): the gables, the first steel-framed offices downtown.
  if (y < 1906.25) {
    switch (ch) {
      case 'cove':
        if (y > 1890 && r < 0.3 + 0.3 * k) return { type: 'terracotta', floors: fl(6, 10) };
        return { type: 'vicCommercial', floors: fl(4, 6) };
      case 'plaza':
        return r < 0.6 ? { type: 'goldBrick', floors: fl(3, 4) } : { type: 'vicCommercial', floors: fl(3, 5) };
      case 'chinatown':
        return r < 0.5 ? { type: 'goldBrick', floors: fl(3, 4) } : { type: 'vicCommercial', floors: fl(3, 4) };
      case 'tenderloin':
        if (r < 0.2 + 0.6 * k) return { type: 'vicCommercial', floors: fl(4, 6) };
        return r < 0.7 ? { type: 'italianate', floors: 3 } : { type: 'queenAnne', floors: 3 };
      case 'nob':
        if (r < 0.25) return { type: 'mansion', floors: 3 };
        return r < 0.6 ? { type: 'italianate', floors: 3 } : { type: 'queenAnne', floors: fl(2, 3) };
      case 'soma':
        if (r < 0.1 + 0.4 * k) return { type: 'vicCommercial', floors: fl(3, 5) };
        return r < 0.45 ? { type: 'cottage', floors: 1 } : r < 0.8 ? { type: 'italianate', floors: 2 } : { type: 'queenAnne', floors: 2 };
      case 'northbeach':
        return r < 0.4 ? { type: 'cottage', floors: 1 } : r < 0.8 ? { type: 'italianate', floors: fl(2, 3) } : { type: 'queenAnne', floors: 2 };
      case 'pacific':
        if (r < 0.4) return { type: 'mansion', floors: 3 };
        return r < 0.8 ? { type: 'queenAnne', floors: 3 } : { type: 'brownShingle', floors: 3 };
      case 'oakdown':
        if (y > 1895 && r < 0.2) return { type: 'terracotta', floors: fl(5, 8) };
        return { type: 'vicCommercial', floors: fl(3, 5) };
      case 'berkeley':
        return r < 0.55 ? { type: 'brownShingle', floors: 2 } : { type: 'queenAnne', floors: 2 };
      case 'eastHills':
      case 'marin':
        return r < 0.5 ? { type: 'brownShingle', floors: 2 } : { type: 'queenAnne', floors: 2 };
      case 'sunset':
      case 'richmond':
        // The Outside Lands' first streets: cottages and a few Queen Annes among the dunes.
        return r < 0.6 ? { type: 'cottage', floors: 1 } : { type: 'queenAnne', floors: 2 };
      case 'southern':
      case 'bayview':
      case 'potrero':
        return r < 0.6 ? { type: 'cottage', floors: 1 } : { type: 'queenAnne', floors: 2 };
      case 'pen':
      case 'penOld':
        return r < 0.6 ? { type: 'frameHouse', floors: 2 } : { type: 'queenAnne', floors: 2 };
      default:
        if (r < 0.06 + 0.4 * k) return { type: 'vicCommercial', floors: fl(3, 4) };
        return r < 0.6 ? { type: 'queenAnne', floors: fl(2, 3) } : r < 0.85 ? { type: 'italianate', floors: fl(2, 3) } : { type: 'cottage', floors: 1 };
    }
  }
  // Rebuilt after 1906 (to 1930): flats, apartment hotels, the white downtown, the Marina after the fair.
  if (y < 1930) {
    switch (ch) {
      case 'cove':
        return r < 0.75 ? { type: 'terracotta', floors: fl(6, 11 + Math.round(3 * k)) } : { type: 'warehouse', floors: fl(4, 6) };
      case 'plaza':
        return r < 0.55 ? { type: 'warehouse', floors: fl(3, 5) } : { type: 'terracotta', floors: fl(4, 7) };
      case 'chinatown':
        return { type: 'chinatown', floors: fl(3, 4) };
      case 'tenderloin':
        if (r < 0.15 + 0.6 * k) return { type: 'terracotta', floors: fl(6, 10) };
        return { type: 'aptHotel', floors: fl(5, 7) };
      case 'nob':
        if (y > 1922 && r < 0.3) return { type: 'deco', floors: fl(7, 12) };
        return r < 0.55 ? { type: 'aptHotel', floors: fl(4, 7) } : { type: 'edwardian', floors: 3 };
      case 'northbeach':
        if (r < 0.15) return { type: 'aptHotel', floors: fl(4, 5) };
        return { type: 'edwardian', floors: fl(2, 3) };
      case 'soma':
        if (r < 0.45 + 0.3 * k) return { type: 'warehouse', floors: fl(3, 6) };
        return r < 0.75 ? { type: 'aptHotel', floors: fl(3, 5) } : { type: 'edwardian', floors: 3 };
      case 'mission':
        if (r < 0.08 + 0.4 * k) return { type: 'vicCommercial', floors: fl(2, 4) };
        return { type: 'edwardian', floors: fl(2, 3) };
      case 'western':
      case 'noe':
        return r < 0.85 ? { type: 'edwardian', floors: fl(2, 3) } : { type: 'aptHotel', floors: fl(4, 5) };
      case 'pacific':
        if (r < 0.3) return { type: 'mansion', floors: fl(3, 4) };
        return r < 0.6 ? { type: 'aptHotel', floors: fl(4, 6) } : { type: 'edwardian', floors: 3 };
      case 'marina':
        if (y < 1915) return r < 0.5 ? { type: 'edwardian', floors: 2 } : { type: 'queenAnne', floors: 2 }; // Cow Hollow
        return { type: 'marina', floors: fl(2, 3) };
      case 'richmond':
        if (y < 1918) return { type: 'edwardian', floors: fl(2, 3) };
        return r < 0.6 ? { type: 'edwardian', floors: 3 } : { type: 'marina', floors: 2 };
      case 'sunset':
        if (y < 1924) return r < 0.6 ? { type: 'edwardian', floors: 2 } : { type: 'bungalow', floors: 1 };
        return r < 0.75 ? { type: 'sunsetRow', floors: 2 } : { type: 'marina', floors: 2 };
      case 'peaks':
        return r < 0.6 ? { type: 'spanish', floors: 2 } : { type: 'brownShingle', floors: 2 };
      case 'southern':
      case 'bayview':
      case 'potrero':
        return r < 0.4 ? { type: 'cottage', floors: 1 } : r < 0.75 ? { type: 'edwardian', floors: 2 } : { type: 'bungalow', floors: 1 };
      case 'oakdown':
        return r < 0.65 ? { type: 'terracotta', floors: fl(5, 10) } : { type: 'vicCommercial', floors: fl(3, 4) };
      case 'oakwest':
        return r < 0.5 ? { type: 'queenAnne', floors: 2 } : { type: 'bungalow', floors: 1 };
      case 'berkeley':
        return r < 0.4 ? { type: 'brownShingle', floors: 2 } : r < 0.8 ? { type: 'bungalow', floors: 1 } : { type: 'spanish', floors: 2 };
      case 'treasure':
        return { type: 'shed', floors: 1 };
      default:
        // The East Bay flats, the hills, Marin, the Peninsula.
        return r < 0.6 ? { type: 'bungalow', floors: 1 } : r < 0.85 ? { type: 'spanish', floors: fl(1, 2) } : { type: 'brownShingle', floors: 2 };
    }
  }
  // The Sunset's years, the Depression and the war (1930-1950).
  if (y < 1950) {
    switch (ch) {
      case 'cove':
        return r < 0.7 ? { type: 'terracotta', floors: fl(8, 12) } : { type: 'warehouse', floors: fl(4, 6) };
      case 'nob':
        return r < 0.5 ? { type: 'deco', floors: fl(8, 14) } : { type: 'aptHotel', floors: fl(5, 7) };
      case 'tenderloin':
        return { type: 'aptHotel', floors: fl(5, 8) };
      case 'pacific':
        return r < 0.5 ? { type: 'deco', floors: fl(5, 9) } : { type: 'edwardian', floors: 3 };
      case 'marina':
        return { type: 'marina', floors: fl(2, 3) };
      case 'richmond':
        return r < 0.55 ? { type: 'sunsetRow', floors: 2 } : { type: 'marina', floors: fl(2, 3) };
      case 'sunset':
      case 'southern':
        return r < 0.85 ? { type: 'sunsetRow', floors: 2 } : { type: 'marina', floors: 2 };
      case 'peaks':
        return r < 0.6 ? { type: 'spanish', floors: 2 } : { type: 'sunsetRow', floors: 2 };
      case 'treasure':
        return { type: 'shed', floors: 1 };
      case 'oakdown':
        return { type: 'terracotta', floors: fl(5, 9) };
      case 'pen':
      case 'penOld':
      case 'marin':
      case 'eastHills':
        if (y > 1940) return { type: 'ranch', floors: 1 };
        return r < 0.6 ? { type: 'spanish', floors: fl(1, 2) } : { type: 'bungalow', floors: 1 };
      default:
        if (EAST.has(ch)) return r < 0.6 ? { type: 'bungalow', floors: 1 } : { type: 'spanish', floors: 2 };
        return r < 0.5 ? { type: 'edwardian', floors: fl(2, 3) } : { type: 'sunsetRow', floors: 2 };
    }
  }
  // Postwar (1950-1980): glass downtown, the Richmond Specials, the suburbs.
  if (y < 1980) {
    switch (ch) {
      case 'cove':
        return r < 0.65 ? { type: 'glassOffice', floors: fl(10, 16 + Math.round(4 * k)) } : { type: 'terracotta', floors: fl(8, 12) };
      case 'plaza':
        return { type: 'warehouse', floors: fl(3, 4) };
      case 'tenderloin':
        return r < 0.35 ? { type: 'glassOffice', floors: fl(8, 14) } : { type: 'slabApt', floors: fl(6, 10) };
      case 'nob':
      case 'pacific':
        return r < 0.6 ? { type: 'slabApt', floors: fl(8, 14) } : { type: 'special', floors: fl(3, 4) };
      case 'soma':
        return r < 0.5 ? { type: 'shed', floors: 1 } : r < 0.8 ? { type: 'warehouse', floors: fl(2, 4) } : { type: 'glassOffice', floors: fl(6, 10) };
      case 'oakdown':
        return r < 0.6 ? { type: 'glassOffice', floors: fl(8, 15) } : { type: 'slabApt', floors: fl(5, 9) };
      case 'pen':
      case 'penOld':
      case 'marin':
      case 'eastHills':
        return r < 0.12 ? { type: 'special', floors: fl(2, 3) } : { type: 'ranch', floors: r < 0.6 ? 1 : 2 };
      case 'treasure':
        return { type: 'slabApt', floors: fl(2, 3) };
      default:
        if (EAST.has(ch)) return r < 0.5 ? { type: 'special', floors: fl(2, 3) } : { type: 'ranch', floors: 1 };
        return r < 0.12 + 0.3 * k ? { type: 'slabApt', floors: fl(4, 7) } : { type: 'special', floors: fl(3, 4) };
    }
  }
  // Late century (1980-2003): downtown's towers, SoMa's live-work lofts.
  if (y < 2003) {
    switch (ch) {
      case 'cove':
        return { type: 'glassOffice', floors: fl(10, 18 + Math.round(4 * k)) };
      case 'soma':
      case 'potrero':
        return r < 0.6 ? { type: 'condo', floors: fl(3, 6) } : { type: 'warehouse', floors: fl(2, 4) };
      case 'oakdown':
        return { type: 'glassOffice', floors: fl(8, 14) };
      case 'marina':
        return { type: 'marina', floors: 3 };
      default:
        if (SUBURB.has(ch) || ch === 'peaks') return { type: r < 0.5 ? 'ranch' : 'condo', floors: 2 };
        return r < 0.5 ? { type: 'special', floors: fl(3, 4) } : { type: 'condo', floors: fl(3, 5) };
    }
  }
  // Today: glass towers and condos in SoMa, Mission Bay, Rincon Hill, Oakland.
  switch (ch) {
    case 'cove':
      return r < 0.6 ? { type: 'glassOffice', floors: fl(12, 20) } : { type: 'glassCondo', floors: fl(10, 18) };
    case 'soma':
      return R() < 0.45 ? { type: 'glassCondo', floors: fl(6, 8 + Math.round(9 * k)) } : { type: 'condo', floors: fl(5, 8 + Math.round(5 * k)) };
    case 'oakdown':
      return { type: r < 0.5 ? 'glassCondo' : 'condo', floors: fl(6, 12) };
    default:
      if (SUBURB.has(ch) || ch === 'peaks') return { type: r < 0.6 ? 'ranch' : 'condo', floors: 2 };
      return { type: 'condo', floors: fl(4, 6) };
  }
}

// ---------------------------------------------------------------- the plan
/** The 50-vara survey north of Market (Vioget 1839, O'Farrell 1847): blocks 412.5 x 275 ft, streets 68.75 ft. */
const VARA50: BlockSize = { u: [124, 6], v: [82, 4], street: 21 };
/** The Western Addition (1855): the same grid, somewhat longer blocks. */
const WESTERN: BlockSize = { u: [128, 10], v: [80, 6], street: 21 };
/** The 100-vara survey south of Market: 825 x 550 ft blocks, cut by alleys (Minna, Natoma, Tehama, Clementina...). */
const VARA100: BlockSize = { u: [238, 20], v: [78, 8], street: 13 };
/** The Sunset and Richmond: long blocks between the avenues, 120-ft-deep lots back to back. */
const AVENUES: BlockSize = { u: [188, 30], v: [72, 4], street: 21 };

const FARMS = (block: BlockSize): DistrictKind['passes'][number] => ({ salt: 5, seed: 3, bornBefore: 1880, block, fill: [{ layout: 'compound' }] });

const KINDS: Record<string, DistrictKind> = {
  // The Financial District on the Gold Rush landfill: wide deep lots of stores, then offices.
  cove: {
    block: VARA50,
    warp: { low: [1, 2] },
    passes: [{ salt: 11, fill: [{ layout: 'perimeter', lot: [8, 14], depth: [20, 12], back: 0.15, rows: false }] }],
  },
  // The old town round Portsmouth Square, Jackson Square and Chinatown: narrow lots, alleys and back buildings.
  plaza: {
    block: VARA50,
    warp: { low: [2, 3] },
    passes: [{ salt: 13, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [5.5, 8.5], depth: [14, 8], back: 0.45, rows: true }] }],
  },
  // North of Market: the 50-vara blocks of North Beach, Nob and Russian Hill, the Tenderloin.
  vara50: {
    block: VARA50,
    warp: { low: [0.5, 1.5] },
    passes: [{ salt: 15, fill: [{ layout: 'precinct', religious: 0.8 }, { layout: 'perimeter', lot: [6.5, 9.5], depth: [17, 9], back: 0.25, rows: false }] }],
  },
  // Pacific Heights and Presidio Heights: wider lots, mansions and big houses.
  heights: {
    block: WESTERN,
    warp: { low: [0.5, 1.5] },
    passes: [{ salt: 17, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'perimeter', lot: [9, 15], depth: [16, 8], back: 0.1, rows: false }] }],
  },
  // South of Market: big blocks cut by alleys, cottages and flats on the alleys, shops and works on the streets.
  soma: {
    block: VARA100,
    warp: { low: [0.5, 1] },
    passes: [{ salt: 19, fill: [{ layout: 'sheds', share: 0.16 }, { layout: 'precinct', religious: 0.6 }, { layout: 'perimeter', lot: [6.5, 9], depth: [17, 9], back: 0.3, rows: true }] }],
  },
  // The Western Addition, the Haight, Hayes Valley, the Mission, Noe Valley, Potrero: row upon row of 25-foot lots.
  rows: {
    block: WESTERN,
    warp: { low: [0.5, 2] },
    passes: [{ salt: 21, seed: 9, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'perimeter', lot: [7.2, 8.2], depth: [16, 7], back: 0.08, rows: false }] }],
  },
  // The Marina and Cow Hollow.
  marina: {
    block: { u: [118, 30], v: [76, 8], street: 20 },
    warp: { low: [1, 3] },
    passes: [{ salt: 23, seed: 11, fill: [{ layout: 'perimeter', lot: [8.5, 11], depth: [17, 6], back: 0, rows: false }] }],
  },
  // The Sunset and the Richmond: avenues of row houses, built out from the 1900s to the 1950s.
  avenues: {
    block: AVENUES,
    warp: { low: [0, 1] },
    passes: [{ salt: 25, seed: 13, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'perimeter', lot: [7.4, 8.0], depth: [17, 6], back: 0, rows: false }] }],
  },
  // Bernal Heights, the Excelsior, Glen Park, the Bayview, Visitacion Valley: small lots on many small grids, some detached.
  southern: {
    block: { u: [150, 50], v: [76, 12], street: 15 },
    warp: { low: [2, 4], up: [18, 12] },
    passes: [FARMS({ u: [140, 0], v: [110, 0], street: 8 }), { salt: 27, seed: 15, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.8, denseLot: [7.6, 1.2], lot: [9, 4], fromSubdiv: 0 }] }],
    subdiv: { from: 1865, spread: 35, notBeforeBorn: true },
  },
  // The residence parks round Twin Peaks and Mt Davidson, Sea Cliff, Diamond Heights: winding streets, houses in gardens.
  parks: {
    block: { u: [110, 50], v: [60, 15], street: 10 },
    upBlock: { u: [100, 60], v: [58, 18], street: 10 },
    warp: { low: [12, 10], up: [26, 18] },
    passes: [{ salt: 29, seed: 17, fill: [{ layout: 'rows', dense: 0.2, lot: [11, 6] }] }],
  },
  // Downtown Oakland: Broadway's commercial blocks.
  oakdown: {
    block: { u: [92, 10], v: [62, 6], street: 22 },
    warp: { low: [0.5, 1] },
    passes: [{ salt: 31, fill: [{ layout: 'precinct', religious: 0.8 }, { layout: 'perimeter', lot: [7, 12], depth: [18, 10], back: 0.15, rows: false }] }],
  },
  // The East Bay's flats: West Oakland's and Alameda's Victorians, the bungalow districts, Berkeley's shingles.
  eastFlats: {
    block: { u: [150, 50], v: [80, 10], street: 18 },
    warp: { low: [1, 3] },
    passes: [FARMS({ u: [160, 0], v: [120, 0], street: 8 }), { salt: 33, seed: 19, fill: [{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.2, denseLot: [8, 2], lot: [10, 5], fromSubdiv: 0 }] }],
    subdiv: { from: 1865, spread: 40, notBeforeBorn: true },
  },
  // Suburbs: the Peninsula, Marin, the East Bay hills: detached houses, curving streets on the hills, farms until they come.
  suburb: {
    block: { u: [120, 50], v: [62, 15], street: 11 },
    upBlock: { u: [100, 60], v: [56, 20], street: 9 },
    warp: { low: [4, 8], up: [26, 18] },
    subdiv: { from: 1880, spread: 50, notBeforeBorn: true },
    passes: [FARMS({ u: [170, 0], v: [130, 0], street: 8 }), { salt: 35, seed: 21, fill: [{ layout: 'precinct', religious: 0.6 }, { layout: 'rows', dense: 0.15, lot: [13, 6], fromSubdiv: 0 }] }],
  },
  // The Peninsula's tracts (Daly City, Westlake, South San Francisco, San Bruno): small lots, houses close together.
  tract: {
    block: { u: [130, 40], v: [58, 8], street: 12 },
    upBlock: { u: [110, 50], v: [56, 10], street: 11 },
    warp: { low: [4, 8], up: [24, 16] },
    subdiv: { from: 1890, spread: 50, notBeforeBorn: true },
    passes: [FARMS({ u: [170, 0], v: [130, 0], street: 8 }), { salt: 39, seed: 25, fill: [{ layout: 'precinct', religious: 0.5 }, { layout: 'rows', dense: 0.45, denseLot: [9, 2], lot: [11, 3], fromSubdiv: 0 }] }],
  },
  // Rail yards, works, shipyards and warehouses, a few workers' houses.
  industrial: {
    block: { u: [160, 60], v: [100, 40], street: 14 },
    warp: { low: [0.5, 2] },
    passes: [{ salt: 37, seed: 23, fill: [{ layout: 'rows', share: 0.12, flat: true, dense: 1 }, { layout: 'sheds' }] }],
  },
};

/** One look per era, somewhere in it (after the disasters' rebuilding windows, which `pick` treats as rebuilding). */
const ERA_LOOKS: [number, number, number][] = [[1849.2, 1849.85, 1], [1856.5, 1865.5, 1], [1867, 1884.5, 1], [1886, 1905.5, 1], [1916.5, 1929.5, 1], [1931, 1949, 1], [1951, 1979, 1], [1981, 1989.5, 1], [2004, 2023, 1]];

const box = (w: number, s: number, e: number, n: number): Area => ({ box: [w, s, e, n] });

export const fabricStyle: FabricStyle = {
  id: 'san-francisco',
  types: TYPES,
  districtSize: 800,
  kmPerDegree: [KX, KZ],
  upland,
  /** Centres of the city, [lon, lat, radius km, from year, weight]. */
  cores: [
    [-122.4056, 37.7948, 0.6, 1848, 1], // Portsmouth Square, the Gold Rush town
    [-122.4005, 37.7925, 0.9, 1853, 1], // Montgomery Street, the Financial District
    [-122.4065, 37.7865, 0.7, 1880, 0.8], // Union Square and lower Market
    [-122.396, 37.789, 0.7, 1965, 0.85], // South of Market's east end: Rincon Hill, Transbay
    [-122.4165, 37.7805, 0.6, 1890, 0.45], // Mid-Market and the Civic Center
    [-122.392, 37.771, 0.6, 2005, 0.55], // Mission Bay
    [-122.4065, 37.7945, 0.4, 1860, 0.55], // Chinatown
    [-122.419, 37.761, 0.6, 1890, 0.3], // Mission Street, 16th to 24th
    [-122.4325, 37.7845, 0.5, 1906, 0.3], // the Fillmore
    [-122.2715, 37.8045, 0.9, 1875, 0.75], // Downtown Oakland
    [-122.268, 37.8705, 0.5, 1900, 0.4], // Downtown Berkeley
    [-122.4155, 37.7955, 0.6, 1906, 0.3], // Nob Hill's apartment houses
  ],
  // Rebuilt after 1906 denser than before, the whole north-east of the city.
  inner: { years: [1906, 1930], level: 0.25, km: [2, 4.5] },
  roadBoost: { within: 20, after: 1870, add: 0.2 },
  zones: {
    cove: charZone('cove'),
    plaza: charZone('plaza', 'chinatown'),
    vara50: charZone('northbeach', 'nob', 'tenderloin'),
    heights: charZone('pacific'),
    soma: charZone('soma'),
    rows: charZone('western', 'mission', 'noe', 'potrero'),
    marina: charZone('marina'),
    avenues: charZone('richmond', 'sunset'),
    southern: charZone('southern', 'bayview'),
    parks: charZone('peaks'),
    industry: charZone('industry', 'treasure'),
    oakdown: charZone('oakdown'),
    eastFlats: charZone('oakwest', 'oakflat', 'berkeley'),
    tract: charZone('pen'),
    suburb: charZone('eastHills', 'marin', 'pen', 'penOld'),
  },
  districts: [
    { kind: 'industrial', zone: 'industry' },
    { kind: 'cove', zone: 'cove' },
    { kind: 'plaza', zone: 'plaza' },
    { kind: 'vara50', zone: 'vara50' },
    { kind: 'heights', zone: 'heights' },
    { kind: 'soma', zone: 'soma' },
    { kind: 'marina', zone: 'marina' },
    { kind: 'rows', zone: 'rows' },
    { kind: 'avenues', zone: 'avenues', ground: 'lowland' },
    { kind: 'parks', zone: 'avenues' },
    { kind: 'southern', zone: 'southern' },
    { kind: 'parks', zone: 'parks' },
    { kind: 'oakdown', zone: 'oakdown' },
    { kind: 'eastFlats', zone: 'eastFlats' },
    { kind: 'tract', zone: 'tract', ground: 'lowland' },
    { kind: 'suburb' },
  ],
  grids: [
    // The 50-vara survey and the Western Addition: 9 degrees off the compass.
    { area: charZone('cove', 'plaza', 'chinatown', 'northbeach', 'nob', 'tenderloin'), angle: -9, jitter: 0 },
    { area: charZone('pacific', 'western'), angle: -9, jitter: 2 },
    // Cow Hollow on the same grid; the Marina's own streets bend.
    { area: charZone('marina'), angle: -9, jitter: 18 },
    // South of Market, parallel to Market Street.
    { area: charZone('soma'), angle: -45, jitter: 0 },
    // The Mission's grid (Mission Street south of 13th, Valencia, Guerrero), Noe Valley's, Potrero Hill's.
    { area: charZone('mission', 'noe', 'potrero'), angle: -4, jitter: 3 },
    // The Richmond's and the Sunset's avenues: long blocks north to south.
    { area: charZone('richmond', 'sunset'), angle: 87, jitter: 1 },
    // The Bayview's avenues.
    { area: charZone('bayview'), angle: 20, jitter: 10 },
    // The Excelsior and the Outer Mission's grids, laid along Mission Street.
    { area: box(-122.445, 37.708, -122.41, 37.733), angle: 34, jitter: 12 },
    // Downtown Oakland (Kellersberger's survey, 1853) and West Oakland; Alameda; North Oakland and Berkeley.
    { area: charZone('oakdown'), angle: 26, jitter: 0 },
    { area: box(-122.336, 37.79, -122.255, 37.83), angle: 26, jitter: 8 },
    { area: box(-122.336, 37.74, -122.22, 37.79), angle: 41, jitter: 8 },
    { area: charZone('oakflat', 'berkeley'), angle: -10, jitter: 8 },
    // San Mateo and Burlingame.
    { area: box(-122.4, 37.56, -122.28, 37.6), angle: 28, jitter: 12 },
  ],
  kinds: KINDS,
  // Churches: more in the old town and the Mission (Mission Dolores' parish), fewer in the suburbs.
  religious: { share: 0.01, towns: [[-122.406, 37.795, 0.8], [-122.424, 37.763, 0.8]], townShare: 0.035, after: [1920, 0.006] },
  pick,
  // Every lot is looked at once in each era; `redevelop` says which parcels are rebuilt.
  renew: {
    front: ERA_LOOKS,
    row: ERA_LOOKS,
    back: ERA_LOOKS,
    house: ERA_LOOKS,
    factory: ERA_LOOKS,
    office: [[1960, 1985, 0.5]],
    slab: [[2005, 2022, 0.15]],
  },
  renewYear: 1960,
  clear: {
    // Cable cars, streetcars, the Key System and BART (mostly under the streets) need no ground of their own; the
    // Southern Pacific, Caltrain and the freight lines do, and the freeways (the Embarcadero, the Central, 101, 280, 80).
    rail: { cablecar: 0, tram: 0, interurban: 0, bart: 0, subway: 0, monorail: 6, commuter: 12, mainline: 13, default: 12 },
    road: { expressway: 15, arterial: 9, default: 10 },
  },
  fallback: {
    destruction: [
      // The great fires of 1849-51 (here the worst, 4 May 1851): Pine to Pacific, Kearny to the water's edge.
      { id: 'fires-1851', year: 1851.34, rebuilt: 1852.5, rings: [[[-122.4062, 37.7912], [-122.4058, 37.7972], [-122.4015, 37.7978], [-122.3985, 37.7962], [-122.3982, 37.7915], [-122.4025, 37.7905]]] },
      // 18-21 April 1906: north of Market east of Van Ness, South of Market, the Mission to 20th Street.
      { id: 'quake-1906', year: 1906.296, rebuilt: 1912, rings: [[
        [-122.4235, 37.8045], [-122.4225, 37.7975], [-122.4245, 37.7885], [-122.423, 37.7805], [-122.4205, 37.775], [-122.4235, 37.7705], [-122.426, 37.7595],
        [-122.4195, 37.758], [-122.414, 37.7615], [-122.411, 37.768], [-122.4055, 37.7705], [-122.395, 37.776], [-122.3885, 37.7835], [-122.3915, 37.792],
        [-122.3975, 37.8005], [-122.4045, 37.8065], [-122.4115, 37.8075], [-122.4175, 37.8065],
      ]] },
      // 17 October 1989: the Marina's fire at Beach and Divisadero.
      { id: 'loma-prieta-1989', year: 1989.79, rebuilt: 1991.5, rings: [[[-122.4418, 37.8028], [-122.4402, 37.8044], [-122.4385, 37.8036], [-122.4392, 37.8018], [-122.4408, 37.8014]]] },
    ],
  },
  // Gas lamps from 1854, arc lights from 1879, the whole city electric by the 1920s.
  night: { electric: [1880, 1925], white: [1930, 1975] },
  carpet: { modern: [1925, 1965], gardens: [6, 20] },
};

/** The same, by its city's name. */
export const SF_FABRIC = fabricStyle;

// ---------------------------------------------------------------- a rough built-up area by year (until extent.json exists)
const ring = (p: Pt, km: number, n = 20): Pt[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2;
  return [p[0] + (Math.cos(a) * km) / KX, p[1] + (Math.sin(a) * km) / KZ] as Pt;
});
const PRESIDIO: Pt = [-122.4655, 37.7985], MISSION: Pt = [-122.4269, 37.7643], PLAZA: Pt = [-122.4056, 37.7948];
const OAKLAND: Pt = [-122.2715, 37.8045], ALAMEDA: Pt = [-122.258, 37.765], BERKELEY: Pt = [-122.268, 37.87];
const SAUSALITO: Pt = [-122.485, 37.858], MILLVALLEY: Pt = [-122.545, 37.906], SANMATEO: Pt = [-122.325, 37.567];

/**
 * A rough built-up area by year ([{ year, rings }], extent.json's shape) for
 * previews before the city's extent.json exists. CityConfig.land.fallbackExtent
 * may return it.
 */
export const SF_PREVIEW_EXTENT: { year: number; rings: Pt[][] }[] = [
  { year: 1776, rings: [ring(PRESIDIO, 0.2), ring(MISSION, 0.2)] },
  { year: 1835, rings: [ring(PRESIDIO, 0.2), ring(MISSION, 0.25), ring(PLAZA, 0.15)] },
  { year: 1848, rings: [ring(PRESIDIO, 0.2), ring(MISSION, 0.3), ring(PLAZA, 0.45)] },
  { year: 1850, rings: [[[-122.411, 37.802], [-122.399, 37.803], [-122.396, 37.793], [-122.39, 37.787], [-122.4, 37.783], [-122.41, 37.786], [-122.415, 37.795]], ring(MISSION, 0.35), ring(PRESIDIO, 0.2)] },
  { year: 1860, rings: [[[-122.419, 37.806], [-122.399, 37.806], [-122.388, 37.787], [-122.395, 37.775], [-122.41, 37.77], [-122.42, 37.776], [-122.425, 37.79], [-122.424, 37.802]], ring(MISSION, 0.6), ring(PRESIDIO, 0.2), ring(OAKLAND, 0.8)] },
  { year: 1880, rings: [[[-122.432, 37.807], [-122.405, 37.809], [-122.387, 37.79], [-122.388, 37.77], [-122.4, 37.758], [-122.41, 37.748], [-122.427, 37.748], [-122.44, 37.762], [-122.445, 37.775], [-122.44, 37.8]], ring(PRESIDIO, 0.25), ring(OAKLAND, 1.6), ring(ALAMEDA, 0.9), ring(BERKELEY, 0.6), ring(SAUSALITO, 0.3)] },
  { year: 1906, rings: [[[-122.455, 37.809], [-122.405, 37.81], [-122.385, 37.79], [-122.383, 37.755], [-122.39, 37.735], [-122.405, 37.725], [-122.43, 37.732], [-122.445, 37.75], [-122.46, 37.765], [-122.49, 37.772], [-122.495, 37.783], [-122.465, 37.788]], ring(PRESIDIO, 0.3), ring(OAKLAND, 3), ring(ALAMEDA, 1.8), ring(BERKELEY, 1.6), ring(SAUSALITO, 0.6), ring(MILLVALLEY, 0.5), ring(SANMATEO, 1.2)] },
  { year: 1930, rings: [[[-122.48, 37.809], [-122.4, 37.812], [-122.38, 37.79], [-122.378, 37.73], [-122.39, 37.71], [-122.47, 37.708], [-122.49, 37.74], [-122.505, 37.765], [-122.512, 37.78], [-122.5, 37.79]], [[-122.315, 37.895], [-122.23, 37.895], [-122.18, 37.76], [-122.25, 37.74], [-122.3, 37.77], [-122.33, 37.8]], ring(SAUSALITO, 0.9), ring(MILLVALLEY, 1), ring(SANMATEO, 2.2), ring([-122.42, 37.655], 0.8)] },
  { year: 1950, rings: [[[-122.515, 37.81], [-122.38, 37.812], [-122.36, 37.73], [-122.38, 37.7], [-122.5, 37.7], [-122.515, 37.75]], [[-122.33, 37.92], [-122.2, 37.92], [-122.14, 37.73], [-122.25, 37.72], [-122.33, 37.77]], ring(SAUSALITO, 1.4), ring(MILLVALLEY, 1.6), ring([-122.457, 37.873], 1), ring(SANMATEO, 3.5), ring([-122.47, 37.69], 2.2), ring([-122.42, 37.655], 1.6), ring([-122.415, 37.625], 1.6)] },
  { year: 2000, rings: [[[-122.62, 37.56], [-122.12, 37.56], [-122.12, 38], [-122.62, 38]]] },
];

import type { Area, BlockSize, DistrictKind, FabricStyle, FabricType, Facade, Fill, Pass, PickCtx, Role } from '../../city/layers/fabric-style';

/**
 * Los Angeles's ordinary city for the fabric engine, over the whole basin:
 * the Valley, the Westside and the beach towns, Hollywood, downtown and the
 * Eastside, South Los Angeles, the harbour, Long Beach, Pasadena and the San
 * Gabriel Valley.
 *
 * The buildings: the pueblo's adobes, whitewashed or mud-brown, with flat
 * roofs sealed with brea (tar from La Brea) and a corredor along the front;
 * the American town's frame houses and two-storey brick blocks on Main
 * Street; the boom of the 1880s - Italianate and Queen Anne houses on Bunker
 * Hill, Angelino Heights and West Adams, red Romanesque commercial blocks;
 * after 1905 the Beaux-Arts downtown of Spring Street and Broadway in cream
 * terra-cotta, held to the 150-foot height limit (1911-1957), and the
 * Craftsman bungalow everywhere; the 1920s' Spanish Colonial Revival, Tudor
 * and Mediterranean estates (Beverly Hills, Hancock Park, Pasadena), the
 * stucco apartment courts of Hollywood and Westlake, Art Deco on Wilshire
 * and Hollywood Boulevard, one-storey "taxpayer" shops lining every
 * boulevard; the sound stages of the studios and the aircraft plants; after
 * the war the tract houses and ranch houses of the Valley, the South Bay and
 * Lakewood, the public housing of Aliso Village and Jordan Downs, the
 * dingbats and faux-mansard apartments that replaced the bungalows of
 * Hollywood, Palms and Koreatown, the surface parking that ate downtown and
 * the cleared slope of Bunker Hill, glass offices on Wilshire and in Century
 * City, the 1980s mini-malls, and since 2000 the five-storey mixed-use blocks
 * over shops and the modern boxes of the teardowns.
 *
 * The plan (street bearings measured from the OSM arterials): Ord's survey
 * of 1849 - the downtown grid turned 36 degrees off the compass (Spring
 * Street and Broadway run at -54 from east), carried on through Westlake,
 * University Park and Boyle Heights at 25-30 degrees; the compass grid of
 * the rest of the basin, the ranchos subdivided on section lines (blocks
 * long east-west in South Los Angeles, north-south in Mid-City); Santa
 * Monica's grid at 45, the Westside's (Palms, Culver City, Mar Vista) along
 * Venice Boulevard at -32, Burbank's along the railroad at 40, Whittier's;
 * winding streets and big lots in the hills (the Santa Monica Mountains and
 * Hollywood Hills, Silver Lake, Mount Washington, the San Rafael Hills,
 * Baldwin Hills, Palos Verdes); the industrial belt along the river and the
 * railroads (the Arts District, Vernon, Commerce), the harbour, the
 * refineries and aircraft plants.
 *
 * Hills: the engine stands the fabric on CityConfig.ground by itself.
 * `upland` here means the hill districts' winding streets, not the ground's
 * height.
 *
 * The engine's `rows` layout makes houses 6.5-10 m deep whatever the lot, so
 * the residential blocks here are cut shallower than the real 45 m lots
 * (about 25 m), or the back yards would read as empty strips from above.
 */

// ---------------------------------------------------------------- building types (order = shader index, at most 32)
const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

const STUCCO = ['#ece4d4', '#f2ead8', '#e6d8c0', '#ddd0bc'];
const PASTEL = ['#e8dcc6', '#d6dccd', '#eed6c6', '#dcd8cf'];

const TYPES: FabricType[] = [
  // The pueblo (1781-1860s): adobe, whitewashed or left mud-brown, flat roofs of brea (tar) on poles, a corredor along the front.
  { id: 'adobe', floor: 3.4, chimney: { share: 0.1, color: '#b8a888' },
    roof: { pitch: 0, eaves: 0.9, mat: 'tar' },
    wall: F(['#e6dece', '#c9b393', '#b59b78', '#ddd0b8'], { texture: 'stucco', trim: '#5e4430', window: { bay: 4.6, w: 0.8, h: 1.1, sill: 1.0, lit: 0.45 }, shutters: '#5a4030', ground: 'door', groundShare: 0.55 }) },
  // Adobe walls of the corrals, vineyards and gardens; later the ranches' board fences.
  { id: 'fence', floor: 1.6, height: 1.6,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c9b393', '#d8ccb4', '#a8957a'], { texture: 'stucco', window: { bay: 50, w: 0.01, h: 0.01, lit: 0 } }) },
  // The American town's frame house (1850-1890): white clapboard, a gable, a porch; Greek Revival and Gothic cottages.
  { id: 'frameHouse', floor: 3.0, chimney: { share: 0.7, color: '#7a5a48' },
    roof: { pitch: 0.7, cap: 4.5, eaves: 0.35, mat: 'shingle', late: [1925, 'asphalt'] },
    wall: F(['#ece8dc', '#ddd6c4', '#d0cdbb', '#e4dcc4'], { texture: 'clapboard', trim: '#f6f4ee', window: { bay: 2.8, w: 0.9, h: 1.6, sill: 0.8 }, shutters: '#3e4c40' }) },
  // Brick and plaster commercial blocks (1858-1890: Main and Los Angeles Streets, the Pico House's neighbours): two or three storeys, arched windows, a cornice.
  { id: 'brickBlock', floor: 3.9, chimney: { share: 0.3, color: '#6a3a2c' },
    roof: { pitch: 0, eaves: 0.35, mat: 'tar' },
    wall: F(['#c9b8a0', '#8e5a44', '#d8ccb4', '#a3705a'], { texture: 'brick', trim: '#e4dac6', window: { bay: 2.6, w: 1.0, h: 2.1, sill: 0.7, lit: 0.45 }, shutters: '#3a3a34', ground: 'shop', cornice: true }) },
  // Italianate house (1870-1888): a flat front, bracketed eaves, tall windows, a slanted bay.
  { id: 'italianate', floor: 3.5, chimney: { share: 0.6, color: '#6e4a3c' },
    roof: { pitch: 0.4, cap: 3.5, eaves: 0.6, hip: 1, hipFrom: 0.4, mat: 'shingle', late: [1925, 'asphalt'] },
    wall: F(['#e6dfcc', '#c9c2a8', '#d9c79a', '#bfc6bc'], { texture: 'clapboard', trim: '#f4f1e8', window: { bay: 2.5, w: 0.9, h: 2.1, sill: 0.6, lit: 0.35 }, ground: 'stoop', groundShare: 0.5, bay: 0.4 }) },
  // Queen Anne and Eastlake (1885-1905: Bunker Hill, Angelino Heights, West Adams, Boyle Heights, Pasadena): towers and gables, shingles, painted colours.
  { id: 'queenAnne', floor: 3.4, chimney: { share: 0.55, color: '#6a4a3e' },
    roof: { pitch: 1.05, cap: 6, eaves: 0.3, deep: 0.6, hip: 1, hipFrom: 0.7, mat: 'shingle', late: [1925, 'asphalt'] },
    wall: F(['#8fa8b0', '#a8b494', '#c99a8a', '#d8c08a'], { texture: 'clapboard', trim: '#f2efe6', window: { bay: 2.6, w: 0.9, h: 1.9, sill: 0.7, lit: 0.35 }, ground: 'stoop', groundShare: 0.4, bay: 0.75 }) },
  // Victorian and Romanesque commercial (1885-1905: Spring Street, the first Broadway): red brick and sandstone, bay windows over shops.
  { id: 'vicCommercial', floor: 4.0,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#8e4a37', '#a8644a', '#c4a888', '#9a7058'], { texture: 'brick', trim: '#e0d4bc', window: { bay: 2.4, w: 1.1, h: 2.2, sill: 0.6, lit: 0.4 }, ground: 'shop', bay: 0.3, cornice: true, bands: true }) },
  // The Beaux-Arts downtown (1905-1931: Spring Street's banks, Broadway's theatres and stores): cream terra-cotta and granite, at most 150 feet.
  { id: 'beauxArts', floor: 3.9,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#e4d8bf', '#cdb690', '#9c6c52', '#d6c9ae'], { texture: 'stone', trim: '#efe9dc', window: { bay: 2.1, w: 1.3, h: 2.1, sill: 0.8, lit: 0.4 }, ground: 'shop', cornice: true, bands: true, cool: true }) },
  // The Craftsman bungalow (1905-1930): one storey (now and then a second under the gable), low gable, deep eaves on brackets, shingle or clapboard, a clinker-brick chimney.
  { id: 'craftsman', floor: 3.0, chimney: { share: 0.6, color: '#6e5a4e' },
    roof: { pitch: 0.42, cap: 3, eaves: 0.95, deep: 0.65, mat: 'shingle', late: [1915, 'asphalt'] },
    wall: F(['#8a7658', '#d8cfb8', '#9aa08a', '#e6e0cc'], { texture: 'clapboard', trim: '#e8e0d0', window: { bay: 3.0, w: 1.4, h: 1.3, sill: 0.9 } }) },
  // Spanish Colonial Revival (1918-1942): white or cream stucco, red barrel tiles, deep-set arched windows.
  { id: 'spanish', floor: 3.0, chimney: { share: 0.35, color: '#d8ccb4' },
    roof: { pitch: 0.36, cap: 2.8, pitchFrom: 0.2, eaves: 0.25, hip: 1, hipFrom: 0.5, mat: 'terracotta', flatBelow: 0.18 },
    wall: F(STUCCO, { texture: 'stucco', trim: '#6a4a32', window: { bay: 3.0, w: 1.0, h: 1.4, sill: 0.9 } }) },
  // Tudor and English revival (1920-1940: Hancock Park, Los Feliz, Pasadena, Beverly Hills): steep gables, half-timbering, brick chimneys.
  { id: 'tudor', floor: 3.0, chimney: { share: 0.9, color: '#7a4a3a' },
    roof: { pitch: 1.15, cap: 6, eaves: 0.25, deep: 0.5, mat: 'slate', alt: [0.55, 'shingle'] },
    wall: F(['#e4dcc4', '#d8ccb0', '#a0705a', '#e8e0d0'], { texture: 'timber', trim: '#4a3a2c', window: { bay: 2.6, w: 1.0, h: 1.4, sill: 0.9 } }) },
  // Estates (1900-1940: Beverly Hills, Bel Air, Hancock Park, Pasadena's Orange Grove, Palos Verdes): big Mediterranean and Beaux-Arts houses, tile roofs.
  { id: 'estate', floor: 3.8, chimney: { share: 0.85, color: '#d0c4ae' },
    roof: { pitch: 0.4, cap: 4.5, eaves: 0.5, hip: 1, mat: 'terracotta', alt: [0.75, 'slate'] },
    wall: F(['#efe6d4', '#e6dac0', '#f4efe4', '#ddd0b6'], { texture: 'stucco', trim: '#8a6a4a', window: { bay: 3.2, w: 1.3, h: 2.2, sill: 0.6, lit: 0.55 }, ground: 'rustic', groundShare: 0.4, quoins: true }) },
  // Apartment courts and walk-ups (1915-1940: Hollywood, Westlake, Mid-Wilshire, Long Beach): two to four storeys of stucco or brick, a parapet, Spanish or Deco trim.
  { id: 'courtApt', floor: 3.0,
    roof: { pitch: 0, eaves: 0.3, mat: 'flat' },
    wall: F(['#e8dcc4', '#d8c8a8', '#c8a88a', '#e4d8c8'], { texture: 'stucco', trim: '#8a6a4a', window: { bay: 2.6, w: 1.1, h: 1.6, sill: 0.8, lit: 0.4 }, ground: 'door', groundShare: 0.5, cornice: true }) },
  // Art Deco and Streamline Moderne (1925-1950: Wilshire, Hollywood Boulevard, Long Beach): pale concrete and stucco, a cornice line, shops below.
  { id: 'deco', floor: 3.7,
    roof: { pitch: 0, eaves: 0.2, mat: 'flat' },
    wall: F(['#e6dcc8', '#d8d0bc', '#cfd6c8', '#e8d4b8'], { texture: 'concrete', trim: '#f2ece0', window: { bay: 2.4, w: 1.3, h: 1.9, sill: 0.8, lit: 0.4 }, ground: 'shop', cornice: true, bands: true }) },
  // The "taxpayer" (1910-1960): one or two storeys of shops along every boulevard, brick or stucco, a parapet and a sign band.
  { id: 'storefront', floor: 4.0,
    roof: { pitch: 0, eaves: 0.25, mat: 'tar' },
    wall: F(['#c8b49a', '#a8745a', '#e0d6c0', '#b89a7a'], { texture: 'brick', trim: '#ece4d2', window: { bay: 3.0, w: 1.6, h: 1.4, sill: 1.0, lit: 0.45 }, ground: 'shop', cornice: true }) },
  // Minimal Traditional tract houses (1936-1955: Westchester, Lakewood, the Valley, the Eastside's infill): small stucco, a plain gable.
  { id: 'tract', floor: 2.8,
    roof: { pitch: 0.48, cap: 2.8, eaves: 0.3, hip: 1, hipFrom: 0.6, mat: 'asphalt' },
    wall: F(PASTEL, { texture: 'stucco', trim: '#f4f2ec', window: { bay: 3.2, w: 1.4, h: 1.2, sill: 0.9 } }) },
  // The ranch house (1948-1975): long and low, a shallow hip, cedar shakes or asphalt, stucco and board.
  { id: 'ranch', floor: 2.8,
    roof: { pitch: 0.3, cap: 2.2, eaves: 0.75, hip: 1, hipFrom: 0.35, mat: 'asphalt', alt: [0.62, 'shingle'] },
    wall: F(['#e4dccb', '#d8c4b0', '#c9d0c8', '#b8a890'], { texture: 'stucco', trim: '#f4f2ec', window: { bay: 3.4, w: 1.9, h: 1.2, sill: 0.9 } }) },
  // The dingbat (1955-1975): a stucco box of flats over open carports, a flat gravel roof, wide aluminium windows.
  { id: 'dingbat', floor: 2.8,
    roof: { pitch: 0, eaves: 0.35, mat: 'flat' },
    wall: F(['#eeeeea', '#d8e2e0', '#ece4d0', '#e6d4cc'], { texture: 'stucco', trim: '#f8f8f4', window: { bay: 3.0, w: 1.9, h: 1.2, sill: 0.9, lit: 0.35 }, ground: 'door', groundShare: 0.4 }) },
  // Garden apartments of the 1960s-80s (Palms, Koreatown, Sherman Oaks, Long Beach): three or four storeys of stucco under a faux mansard of shakes.
  { id: 'mansardApt', floor: 2.9,
    roof: { pitch: 2.2, hip: 1, cap: 1.6, mansard: true, eaves: 0.3, mat: 'shingle', alt: [0.55, 'asphalt'] },
    wall: F(['#e8e0cc', '#d8d0c0', '#e6d6c2', '#cfd2cc'], { texture: 'stucco', trim: '#6a5a48', window: { bay: 3.0, w: 1.8, h: 1.4, sill: 0.8, lit: 0.4 } }) },
  // Mid-century modern commercial and offices (1948-1975): concrete, ribbon windows, flat roofs.
  { id: 'midCentury', floor: 3.6,
    roof: { pitch: 0, eaves: 0.6, mat: 'flat' },
    wall: F(['#d8d6d0', '#c8c4ba', '#e6e2d8', '#9aa4a8'], { texture: 'concrete', trim: '#f2f0ea', window: { bay: 3.0, w: 2.6, h: 1.5, sill: 0.8, lit: 0.45 }, ground: 'shop', groundShare: 0.6, cool: true }) },
  // Glass and precast offices (after 1958: Wilshire, Century City, downtown, Warner Center).
  { id: 'glassOffice', floor: 3.9,
    roof: { pitch: 0, mat: 'flat' },
    // Pale spandrels and mullions between the panes (the engine's panes are dark; nearly all-glass walls read as black boxes in the shade).
    wall: F(['#c6d0d6', '#d2d8dc', '#b4c0c8', '#cfc6b8'], { texture: 'glass', window: { bay: 1.6, w: 1.15, h: 1.9, sill: 0.9, lit: 0.45 }, cool: true }) },
  // The mini-mall and strip centre (1973-2000): one storey of stucco shops, a tile-trimmed parapet.
  { id: 'minimall', floor: 4.2,
    roof: { pitch: 0, eaves: 0.4, mat: 'flat' },
    wall: F(['#e8d8c4', '#e0c8b8', '#d8d0c0', '#f0e8dc'], { texture: 'stucco', trim: '#a05a3a', window: { bay: 3.6, w: 2.4, h: 2.0, sill: 0.4, lit: 0.6 }, ground: 'shop', cornice: true }) },
  // Since 2000: five storeys of flats over shops (the "five over one"), stucco and fibre-cement panels in whites, greys and earth colours.
  { id: 'condo', floor: 3.1,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#e8e6e0', '#b8b6b0', '#c4a68a', '#d8d0c4'], { texture: 'concrete', trim: '#3a3c3e', window: { bay: 3.0, w: 1.7, h: 1.8, sill: 0.6, lit: 0.5 }, ground: 'shop', groundShare: 0.7 }) },
  // Today's houses: the teardowns' white stucco boxes, dark window frames, big glass (and the rebuilding after the 2025 fires).
  { id: 'modernHouse', floor: 3.2,
    roof: { pitch: 0, pitchFrom: 0.7, eaves: 0.4, mat: 'flat', alt: [0.8, 'metal'] },
    wall: F(['#f4f2ee', '#e6e4de', '#3e3e40', '#cfc6b8'], { texture: 'render', trim: '#262628', window: { bay: 3.4, w: 2.4, h: 2.2, sill: 0.3, lit: 0.45 } }) },
  // Brick warehouses and lofts (1895-1935: the Arts District, Alameda Street, Vernon, the harbour).
  { id: 'warehouse', floor: 4.4,
    roof: { pitch: 0, eaves: 0.2, mat: 'tar' },
    wall: F(['#8a4a38', '#9a5e46', '#c8bca4', '#7a4436'], { texture: 'brick', trim: '#c8b8a0', window: { bay: 3.0, w: 1.6, h: 2.4, sill: 0.9, lit: 0.1 }, cool: true }) },
  // Factory sheds, refineries' and the port's sheds, aircraft plants.
  { id: 'shed', floor: 7.0,
    roof: { pitch: 0.12, eaves: 0.3, cap: 1.6, mat: 'metal', alt: [0.7, 'sawtooth'] },
    wall: { finish: 'factory' } },
  // Sound stages (1915-): big windowless boxes, pale stucco, a shallow roof.
  { id: 'stage', floor: 13.0,
    roof: { pitch: 0.1, eaves: 0.2, cap: 1.4, mat: 'metal' },
    wall: F(['#e8e0cc', '#d8ccb0', '#ece6d8', '#c8c0aa'], { texture: 'stucco', trim: '#bfb6a2', window: { bay: 24, w: 2.4, h: 3.4, sill: 0.1, lit: 0.1 } }) },
  // Churches: Mission Revival, white stucco and red tile.
  { id: 'church', floor: 7.0,
    roof: { pitch: 0.55, cap: 8, eaves: 0.3, mat: 'terracotta', alt: [0.75, 'slate'] },
    wall: F(['#efe8d8', '#e4d8c0', '#d8ccb4', '#ece4d0'], { texture: 'stucco', trim: '#6a4a32', window: { bay: 4.0, w: 1.4, h: 3.6, sill: 1.6, lit: 0.3 } }) },
  // The bell tower (campanario) beside it.
  { id: 'steeple', floor: 5.5,
    roof: { pitch: 0.9, eaves: 0.15, hip: 1, mat: 'terracotta' },
    wall: F(['#efe8d8', '#e4d8c0', '#ece4d0'], { texture: 'stucco', trim: '#6a4a32', window: { bay: 3.0, w: 1.0, h: 2.2, sill: 1.2, lit: 0.2 } }) },
  // Barns, citrus packing houses and dairy sheds of the ranchos and farms.
  { id: 'barn', floor: 5.0,
    roof: { pitch: 0.7, cap: 4, eaves: 0.4, mat: 'shingle', late: [1920, 'metal'] },
    wall: F(['#8a7a62', '#7a3a2e', '#a89a7e', '#6e6458'], { texture: 'clapboard', trim: '#d8ccb4', window: { bay: 7.0, w: 2.6, h: 3.2, sill: 0.05, lit: 0.1 } }) },
  // Public housing (1940-1955: Aliso Village, Ramona Gardens, Estrada Courts, Jordan Downs, Nickerson Gardens): two-storey rows in green courts, a low roof.
  { id: 'projects', floor: 2.8,
    roof: { pitch: 0.28, cap: 2.2, eaves: 0.4, hip: 1, hipFrom: 0.5, mat: 'asphalt', alt: [0.7, 'tar'] },
    wall: F(['#d8c8b0', '#c8b8a0', '#e4d8c4', '#b8a48c'], { texture: 'stucco', trim: '#efe8da', window: { bay: 2.8, w: 1.2, h: 1.3, sill: 0.9, lit: 0.45 }, ground: 'door' }) },
  // Surface parking and cleared ground (downtown from the 1950s, Bunker Hill 1959-1970s, Chavez Ravine): asphalt.
  { id: 'parking', floor: 0.25, height: 0.25,
    roof: { pitch: 0, mat: 'tar' },
    wall: F(['#5e5e5c', '#6a6a66', '#56565a'], { texture: 'concrete', window: { bay: 50, w: 0.01, h: 0.01, lit: 0 } }) },
];

// ---------------------------------------------------------------- geography
/** km per degree at 34.05 N. */
const KX = 92.2, KZ = 110.95;
type Pt = [number, number];
type Box = readonly [number, number, number, number];
const inBox = (b: Box, lon: number, lat: number) => lon >= b[0] && lon <= b[2] && lat >= b[1] && lat <= b[3];
const near = (lon: number, lat: number, p: Pt, km: number) => Math.hypot((lon - p[0]) * KX, (lat - p[1]) * KZ) < km;
function inRing(r: Pt[], lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** The pueblo round the Plaza: Sonoratown to the north, the old Chinatown on Calle de los Negros. */
const PLAZA: Pt = [-118.2385, 34.0572];
/** Ord's survey's commercial core: Figueroa to Alameda, the Plaza to Washington Boulevard. */
const CORE: Pt[] = [[-118.2463, 34.0627], [-118.2398, 34.056], [-118.2385, 34.029], [-118.2647, 34.0285], [-118.2721, 34.0344], [-118.2593, 34.0501]];
/** Bunker Hill: Figueroa to Hill Street, Temple to Fifth. */
const BUNKER: Pt[] = [[-118.2512, 34.0592], [-118.2462, 34.0556], [-118.2502, 34.0496], [-118.2566, 34.0532]];

/**
 * Industry: the river and railroad belt (the Arts District, Vernon, Commerce, the yards at Taylor and Union
 * Station's approach), the harbour (Wilmington's and Long Beach's docks, Terminal Island), the refineries
 * (El Segundo, Torrance, Carson, Wilmington) and the aircraft plants' fields.
 */
const INDUSTRY: Box[] = [
  [-118.2385, 34.024, -118.2255, 34.05], // the Arts District and Alameda Street
  [-118.236, 34.05, -118.2225, 34.064], // the river's west bank by the yards, Union Station's approach
  [-118.236, 34.062, -118.222, 34.08], // the Cornfield (the Southern Pacific's River Station yard) and the river
  [-118.244, 34.088, -118.226, 34.11], // Taylor Yard
  [-118.255, 33.99, -118.19, 34.022], // Vernon
  [-118.19, 33.985, -118.125, 34.022], // Commerce and the Union Pacific's yards
  [-118.24, 33.965, -118.21, 33.99], // the Slauson and Alameda belt
  [-118.29, 33.735, -118.255, 33.775], // the Port of Los Angeles' west channel, Wilmington's docks
  [-118.275, 33.72, -118.2, 33.765], // Terminal Island and the outer harbour
  [-118.235, 33.745, -118.19, 33.785], // the Port of Long Beach
  [-118.26, 33.775, -118.215, 33.8], // the Wilmington refineries
  [-118.26, 33.8, -118.22, 33.84], // Carson and Dominguez
  [-118.43, 33.9, -118.4, 33.925], // El Segundo refinery
  [-118.35, 33.84, -118.32, 33.865], // Torrance refinery
  [-118.395, 33.905, -118.365, 33.93], // El Segundo's aerospace plants
  [-118.14, 34.0, -118.09, 34.03], // the Montebello and City of Commerce works
  [-118.0, 34.02, -117.95, 34.05], // City of Industry
];

/** Studios and aircraft plants: [lon, lat, radius km, from, to]. Their blocks are sheds - sound stages and assembly halls. */
const WORKS: [number, number, number, number, number, 'stage' | 'plant'][] = [
  [-118.3205, 34.0835, 0.32, 1926, 9999, 'stage'], // Paramount
  [-118.3225, 34.0975, 0.14, 1920, 9999, 'stage'], // Columbia (Sunset Gower)
  [-118.3205, 34.0985, 0.11, 1919, 9999, 'stage'], // Warner's Sunset studio (Sunset Bronson)
  [-118.3555, 34.1375, 0.42, 1915, 9999, 'stage'], // Universal City
  [-118.3375, 34.1495, 0.36, 1926, 9999, 'stage'], // First National, then Warner Bros., Burbank
  [-118.3215, 34.1565, 0.2, 1940, 9999, 'stage'], // Disney, Burbank
  [-118.3995, 34.0175, 0.32, 1915, 9999, 'stage'], // Triangle, then MGM, then Sony, Culver City
  [-118.3895, 34.0235, 0.11, 1918, 9999, 'stage'], // the Culver Studios
  [-118.4125, 34.0545, 0.36, 1928, 9999, 'stage'], // Fox Movietone City (its backlot became Century City in 1961)
  [-118.3595, 34.0745, 0.13, 1952, 9999, 'stage'], // CBS Television City
  [-118.355, 34.19, 0.6, 1928, 1992, 'plant'], // Lockheed, Burbank (the Empire Center from 2001)
  [-118.445, 34.0165, 0.3, 1922, 1975, 'plant'], // Douglas, Santa Monica (Clover Field)
  [-118.411, 33.977, 0.45, 1941, 1990, 'plant'], // Hughes Aircraft, Culver City (Playa Vista from 2005)
  [-118.335, 33.925, 0.4, 1939, 9999, 'plant'], // Northrop, Hawthorne
  [-118.155, 33.818, 0.45, 1941, 9999, 'plant'], // Douglas, Long Beach
  [-118.385, 33.932, 0.35, 1935, 9999, 'plant'], // North American Aviation by Mines Field
];
const worksAt = (lon: number, lat: number) => WORKS.find(([l, a, km]) => near(lon, lat, [l, a], km)) ?? null;

/** No ordinary city: the airport's field (Mines Field, then LAX), the Sepulveda Basin's flood plain, the Santa Fe and Whittier Narrows dams. */
const VOID: Box[] = [
  [-118.428, 33.935, -118.39, 33.948], // LAX's runways and field
  [-118.43, 33.925, -118.395, 33.935], // the south runways
  [-118.51, 34.16, -118.47, 34.185], // the Sepulveda Basin
];

/** Old town centres: commercial blocks round their main streets. [lon, lat, km]. */
const TOWNS: [number, number, number][] = [
  [-118.1505, 34.1458, 0.6], // Pasadena: Colorado and Fair Oaks (Old Pasadena)
  [-118.1905, 33.7695, 0.65], // Long Beach: Pine Avenue and Ocean
  [-118.4935, 34.0155, 0.5], // Santa Monica: Third Street and the Promenade
  [-118.2549, 34.1465, 0.5], // Glendale: Brand Boulevard
  [-118.2835, 33.739, 0.45], // San Pedro: Sixth and Pacific
  [-118.0325, 33.9765, 0.4], // Whittier: Greenleaf Avenue
  [-118.332, 34.1015, 0.5], // Hollywood Boulevard and Vine
  [-118.447, 34.0615, 0.3], // Westwood Village
  [-118.401, 34.0695, 0.4], // Beverly Hills' business triangle
  [-118.3965, 34.0225, 0.3], // Culver City's Washington Boulevard
  [-118.3535, 33.9615, 0.35], // Inglewood's Market Street
  [-118.309, 34.181, 0.35], // Burbank's San Fernando Road
  [-118.1275, 34.095, 0.35], // Alhambra's Main Street
  [-118.2255, 33.982, 0.35], // Huntington Park's Pacific Boulevard
  [-118.2645, 33.7835, 0.3], // Wilmington's Avalon Boulevard
  [-118.4485, 34.187, 0.35], // Van Nuys
  [-118.3765, 34.168, 0.3], // Lankershim (North Hollywood)
];

/** The hills: winding streets and houses in gardens. */
const HILLS: Pt[][] = [
  // The Santa Monica Mountains and the Hollywood Hills: Sunset's foothills to Mulholland, down to the Valley's edge.
  [[-118.62, 34.035], [-118.57, 34.04], [-118.535, 34.055], [-118.505, 34.058], [-118.485, 34.064], [-118.465, 34.07], [-118.45, 34.076], [-118.425, 34.077],
    [-118.41, 34.085], [-118.39, 34.091], [-118.37, 34.097], [-118.35, 34.103], [-118.33, 34.106], [-118.31, 34.109], [-118.295, 34.113], [-118.28, 34.116],
    [-118.27, 34.125], [-118.278, 34.14], [-118.3, 34.148], [-118.325, 34.142], [-118.35, 34.133], [-118.37, 34.139], [-118.39, 34.141], [-118.42, 34.145],
    [-118.45, 34.148], [-118.48, 34.154], [-118.5, 34.155], [-118.53, 34.16], [-118.57, 34.16], [-118.62, 34.155]],
  // Silver Lake and Echo Park's hills.
  [[-118.289, 34.088], [-118.275, 34.078], [-118.258, 34.08], [-118.25, 34.092], [-118.258, 34.106], [-118.272, 34.111], [-118.285, 34.104]],
  // Elysian Park, Mount Washington, Montecito Heights, El Sereno.
  [[-118.255, 34.07], [-118.235, 34.067], [-118.215, 34.084], [-118.19, 34.079], [-118.17, 34.075], [-118.165, 34.095], [-118.19, 34.105], [-118.21, 34.11], [-118.232, 34.1], [-118.248, 34.088]],
  // The San Rafael Hills between Glendale, Eagle Rock and Pasadena.
  [[-118.25, 34.168], [-118.215, 34.152], [-118.19, 34.16], [-118.172, 34.19], [-118.2, 34.212], [-118.24, 34.2]],
  // The Verdugo Mountains.
  [[-118.335, 34.212], [-118.29, 34.19], [-118.245, 34.2], [-118.25, 34.235], [-118.3, 34.252], [-118.35, 34.24]],
  // The Repetto Hills: City Terrace, Monterey Park.
  [[-118.19, 34.048], [-118.15, 34.036], [-118.11, 34.04], [-118.1, 34.058], [-118.15, 34.07], [-118.18, 34.066]],
  // The Puente Hills above Whittier and Hacienda Heights.
  [[-118.06, 34.005], [-118.0, 33.995], [-117.95, 33.985], [-117.95, 34.035], [-118.03, 34.03]],
];
const HILL_CIRCLES: [number, number, number][] = [
  [-118.372, 34.0, 2.0], // the Baldwin Hills: View Park, Windsor Hills, the oil field
  [-118.168, 33.803, 0.7], // Signal Hill
];
function inHills(lon: number, lat: number): boolean {
  if (lat > 34.205 && lon > -118.32) return true; // the San Gabriels' foothills: La Crescenta, La Cañada, Altadena's top
  if (lat > 34.268 && lon < -118.45) return true; // Porter Ranch, Granada Hills' slopes
  if (lat < 33.805 && lon < -118.31) return true; // Palos Verdes
  if (lat < 33.758 && lon < -118.297) return true; // San Pedro's western hills
  for (const [l, a, km] of HILL_CIRCLES) if (near(lon, lat, [l, a], km)) return true;
  for (const r of HILLS) if (inRing(r, lon, lat)) return true;
  return false;
}

/** The character of a place: who built what there. */
type Char =
  | 'plaza' | 'core' | 'bunker' | 'eastside' | 'westlake' | 'westAdams' | 'midcity' | 'hollywood' | 'estate' | 'westside' | 'beach'
  | 'southla' | 'southbay' | 'gateway' | 'harbor' | 'longbeach' | 'pv' | 'valley' | 'foothill' | 'glendale' | 'pasadena' | 'sgv' | 'industry';

/** Mulholland's ridge: north of it the Valley. */
const RIDGE = 34.127;

function charOf(lon: number, lat: number): Char {
  for (const b of INDUSTRY) if (inBox(b, lon, lat)) return 'industry';
  if (near(lon, lat, PLAZA, 0.42)) return 'plaza';
  if (inRing(BUNKER, lon, lat)) return 'bunker';
  if (inRing(CORE, lon, lat)) return 'core';
  // The harbour, Palos Verdes, Long Beach.
  if (lat < 33.81 && lon < -118.31) return 'pv';
  if (lat < 33.8 && lon < -118.24) return 'harbor';
  if (lat < 33.87 && lon > -118.225 && lon < -118.09) return 'longbeach';
  // The Valley and the foothills.
  if (lon < -118.36 && lat > RIDGE) return 'valley';
  if (lat > 34.2 && lon > -118.36) return lon < -118.2 ? 'foothill' : 'pasadena';
  if (lat > 34.118 && lon > -118.36 && lon < -118.18) return 'glendale';
  if (lat > 34.09 && lon >= -118.19 && lon < -118.06) return 'pasadena';
  if (lat > 34.0 && lon >= -118.19) return lon < -118.16 && lat < 34.09 ? 'eastside' : 'sgv';
  // The Eastside: Boyle Heights, Lincoln Heights, El Sereno, City Terrace; Highland Park and Mount Washington.
  if (lon > -118.236 && lat > 34.015) return lat > 34.09 ? 'glendale' : 'eastside';
  // The Westside, the beaches, the estates.
  if (lon < -118.465 && lat > 33.99 && lat < 34.05) return 'beach'; // Santa Monica, Ocean Park
  if (lon < -118.44 && lat > 33.95 && lat < 33.995) return 'beach'; // Venice, Marina del Rey, Playa del Rey
  if (lon < -118.385 && lat > 33.8 && lat < 33.905) return 'beach'; // Manhattan, Hermosa, Redondo
  if (lon < -118.385 && lat > 34.055 && !near(lon, lat, [-118.447, 34.0615], 0.6)) return 'estate'; // Beverly Hills, Holmby Hills, Bel Air, Brentwood, the Palisades
  if (inBox([-118.345, 34.058, -118.315, 34.08], lon, lat)) return 'estate'; // Hancock Park, Windsor Square, Fremont Place
  if (lon < -118.365 && lat > 33.965 && lat < 34.075) return 'westside'; // West LA, Westwood, Palms, Culver City, Mar Vista
  // The old inner suburbs.
  if (lat > 34.08) return 'hollywood'; // Hollywood, West Hollywood, Los Feliz, East Hollywood
  if (lon > -118.3 && lat > 34.045) return 'westlake'; // Westlake, Echo Park, Angelino Heights, Temple-Beaudry, Pico-Union
  if (lat > 34.06) return 'midcity'; // Mid-Wilshire, Koreatown, Miracle Mile, Fairfax
  if (lat > 34.012 && lon > -118.345) return lon > -118.36 && lat > 34.045 ? 'midcity' : 'westAdams'; // West Adams, University Park, Jefferson Park
  if (lat > 34.03) return 'midcity';
  // The south: South Los Angeles, Watts, Compton; the South Bay; the Gateway Cities.
  if (lon < -118.285) return 'southbay';
  if (lon > -118.205 || lat < 33.87) return 'gateway';
  return 'southla';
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

const charZone = (...cs: Char[]): Area => ({ test: (lon, lat) => cs.includes(charAt(lon, lat)) });
const box = (w: number, s: number, e: number, n: number): Area => ({ box: [w, s, e, n] });

// ---------------------------------------------------------------- clearances and estates
/**
 * Sites rebuilt as a whole: [lon, lat, radius m, from, type, floors [a, b]]. The public housing of the
 * 1940s and 50s, Park La Brea's garden apartments, Baldwin Hills Village, the clearing of Chavez Ravine
 * (1952-1959; the stadium's car parks after 1962) and Bunker Hill (1959-1968), Century City on Fox's backlot.
 */
const ESTATES: [number, number, number, number, string, [number, number]][] = [
  [-118.2275, 34.0455, 300, 1942, 'projects', [2, 2]], // Aliso Village and Pico Gardens
  [-118.2045, 34.0245, 180, 1942, 'projects', [2, 2]], // Estrada Courts
  [-118.2015, 34.0665, 220, 1940, 'projects', [2, 2]], // Ramona Gardens
  [-118.2215, 34.0245, 260, 1939, 'courtApt', [2, 2]], // Wyvernwood's garden apartments
  [-118.2365, 33.9455, 280, 1944, 'projects', [2, 2]], // Jordan Downs
  [-118.2465, 33.9365, 320, 1955, 'projects', [2, 2]], // Nickerson Gardens
  [-118.2565, 33.9315, 220, 1944, 'projects', [2, 2]], // Imperial Courts
  [-118.2885, 33.7395, 260, 1942, 'projects', [2, 2]], // Rancho San Pedro
  [-118.3605, 34.0115, 300, 1942, 'projects', [2, 2]], // Baldwin Hills Village (the Village Green)
  [-118.3525, 34.0685, 420, 1942, 'courtApt', [2, 2]], // Park La Brea's garden apartments (its towers are in towers.json)
  [-118.2385, 34.0745, 520, 1953, 'parking', [1, 1]], // Chavez Ravine: cleared, then Dodger Stadium's car parks
  [-118.414, 34.0575, 450, 1963, 'glassOffice', [4, 8]], // Century City (its towers are in towers.json)
];
function estateAt(lon: number, lat: number, y: number): [string, [number, number]] | null {
  if (y < 1939) return null;
  for (const [l, a, r, from, type, fl] of ESTATES) if (y >= from && near(lon, lat, [l, a], r / 1000)) return [type, fl];
  return null;
}

// ---------------------------------------------------------------- what stands on a lot
type Out = { type: string; floors: number };
type Fl = (a: number, b: number) => number;

/**
 * The eras a lot is looked at in: the pueblo, the American town, the
 * railroad's arrival, the boom of the 1880s, the Craftsman city, the 1920s
 * and 30s, the war and the postwar tracts, the apartment boom, the late
 * century, today. Each era a share of the lots is rebuilt by its owners
 * (`redevelop`); the rest keep what they had.
 */
const ERA_END = [1848, 1876, 1886, 1905, 1920, 1941, 1960, 1980, 2000, Infinity];
const eraOf = (y: number) => {
  let e = 0;
  while (y >= ERA_END[e]) e++;
  return e;
};
/** Inside these windows a pick on a standing lot is its rebuilding after a disaster: Watts 1965, Northridge 1994, the fires of 2025. */
const DISASTERS: [number, number][] = [[1965.6, 1990], [1994.04, 1999], [2025.01, 2036]];

/** A random number per parcel (about 30 m of street front) and salt: neighbours are built and rebuilt together. */
function parcel(lon: number, lat: number, salt: number): number {
  const i = Math.floor((lon * KX * 1000) / 32), j = Math.floor((lat * KZ * 1000) / 30);
  let h = (i * 374761393 + j * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Share of a place's street lots rebuilt in an era by their owners (not by disaster). */
const STREET_RENEW: Partial<Record<Char, number>>[] = [
  {},
  // The American town: the adobes of Main Street give way to brick and frame.
  { plaza: 0.25, core: 0.5 },
  // The railroad (1876): brick blocks downtown.
  { plaza: 0.3, core: 0.6, bunker: 0.2 },
  // The boom of the 1880s.
  { plaza: 0.3, core: 0.7, bunker: 0.35, westlake: 0.1, longbeach: 0.2, pasadena: 0.25 },
  // The Beaux-Arts downtown, the towns' brick main streets.
  { plaza: 0.25, core: 0.75, bunker: 0.2, westlake: 0.2, hollywood: 0.25, longbeach: 0.4, pasadena: 0.3, beach: 0.3, glendale: 0.2, harbor: 0.3 },
  // The 1920s: apartments, Deco, the boulevards' shops.
  { plaza: 0.3, core: 0.5, bunker: 0.2, westlake: 0.3, midcity: 0.25, hollywood: 0.4, westAdams: 0.2, beach: 0.3, longbeach: 0.4, pasadena: 0.25, glendale: 0.35, estate: 0.25 },
  // The war and after: the first glass, the parking lots, the freeways' edges.
  { plaza: 0.1, core: 0.3, bunker: 0.15, westlake: 0.12, midcity: 0.25, hollywood: 0.15, westAdams: 0.12, eastside: 0.06, beach: 0.12, westside: 0.25, longbeach: 0.15, valley: 0.15, southbay: 0.1 },
  // The apartment boom and Wilshire's offices.
  { plaza: 0.05, core: 0.3, bunker: 0.95, westlake: 0.25, midcity: 0.35, hollywood: 0.3, westAdams: 0.15, eastside: 0.05, beach: 0.3, westside: 0.35, longbeach: 0.25, glendale: 0.15, valley: 0.15, southbay: 0.12, pasadena: 0.15 },
  // The late century: Koreatown, the mini-malls, Glendale's apartments, downtown's last towers.
  { core: 0.2, bunker: 0.4, westlake: 0.1, midcity: 0.25, hollywood: 0.12, westside: 0.15, beach: 0.15, glendale: 0.2, sgv: 0.12, valley: 0.08, longbeach: 0.12, southla: 0.05, gateway: 0.05 },
  // Today: downtown's condos, Hollywood's, the five-over-ones on the boulevards.
  { core: 0.16, bunker: 0.25, westlake: 0.1, midcity: 0.12, hollywood: 0.15, westside: 0.15, beach: 0.1, glendale: 0.1, longbeach: 0.15, pasadena: 0.1, valley: 0.06 },
];
const STREET_DEFAULT = [0, 0.2, 0.25, 0.25, 0.2, 0.15, 0.08, 0.08, 0.05, 0.04];

/** Share of a place's houses rebuilt in an era: Los Angeles keeps its bungalows, except where the apartments came. */
const HOUSE_RENEW: Partial<Record<Char, number>>[] = [
  {},
  { plaza: 0.4, core: 0.6 },
  { plaza: 0.3, core: 0.6, bunker: 0.3 },
  { core: 0.6, bunker: 0.3, westlake: 0.1 },
  { core: 0.6, bunker: 0.2, westlake: 0.25, hollywood: 0.15, westAdams: 0.1, beach: 0.25 },
  { core: 0.5, westlake: 0.3, hollywood: 0.3, midcity: 0.15, westAdams: 0.15, beach: 0.25, estate: 0.1, longbeach: 0.2 },
  { core: 0.3, bunker: 0.2, westlake: 0.12, hollywood: 0.12, midcity: 0.12, westAdams: 0.12, beach: 0.1, westside: 0.12, valley: 0.1 },
  { bunker: 0.95, westlake: 0.25, hollywood: 0.35, midcity: 0.3, westAdams: 0.12, beach: 0.35, westside: 0.4, valley: 0.12, glendale: 0.12, longbeach: 0.2, southbay: 0.08, sgv: 0.06 },
  { westlake: 0.08, hollywood: 0.1, midcity: 0.22, westside: 0.15, beach: 0.15, glendale: 0.25, valley: 0.08, sgv: 0.15, estate: 0.06 },
  { hollywood: 0.08, midcity: 0.08, westside: 0.12, beach: 0.15, estate: 0.15, glendale: 0.05, valley: 0.06, pasadena: 0.04 },
];
const HOUSE_DEFAULT = [0, 0.15, 0.15, 0.12, 0.08, 0.06, 0.05, 0.05, 0.04, 0.04];

function redevelop(e: number, ch: Char, role: Role): number {
  if (role === 'back') return e >= 6 ? 0.5 : 0.3;
  if (role === 'factory') return e >= 9 ? (ch === 'industry' ? 0.3 : 0.2) : 0.3;
  if (role === 'house') return HOUSE_RENEW[e][ch] ?? HOUSE_DEFAULT[e];
  return STREET_RENEW[e][ch] ?? STREET_DEFAULT[e];
}

/** The makeshift and the old go first: adobes as the American town grows. */
function wornOut(e: number, type: string): number {
  if (type === 'adobe') return e >= 3 ? 0.85 : e >= 2 ? 0.5 : 0.2;
  if (type === 'parking') return e >= 8 ? 0.55 : 0;
  return 0;
}

// The lot being looked at: the engine asks about one lot at a time, its first building and then each renewal in order.
let cur: PickCtx | null = null;
let curRole: Role = 'front';
let curEra = 0;
let curOut: Out = { type: 'craftsman', floors: 1 };

function pick(role: Role, y: number, c: PickCtx): Out {
  const R = c.R;
  const fl = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
  switch (role) {
    case 'wall':
      return { type: 'fence', floors: 1 };
    case 'barracks':
      return { type: y < 1860 ? 'adobe' : 'barn', floors: 1 };
    case 'hall':
      return y < 1860 ? { type: 'adobe', floors: 1 } : { type: 'frameHouse', floors: 2 };
    case 'religious':
      return { type: 'church', floors: y < 1880 ? 1 : 2 };
    case 'gate':
      return { type: 'steeple', floors: y < 1880 ? 2 : fl(3, 4) };
    case 'office':
      if (y < 1905) return { type: 'vicCommercial', floors: fl(3, 5) };
      if (y < 1957) return { type: 'beauxArts', floors: fl(6, 12) };
      return { type: 'glassOffice', floors: fl(8, 16) };
    case 'slab':
      return y < 1990 ? { type: 'projects', floors: 2 } : { type: 'condo', floors: fl(4, 6) };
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
  if (DISASTERS.some(([a, b]) => y > a && y < b)) {
    curEra = e;
    return (curOut = fresh(role, y, ch, c, fl));
  }
  if (e > curEra) {
    for (let k = curEra + 1; k <= e; k++) {
      if (parcel(c.lon, c.lat, 50 + k) < Math.max(redevelop(k, ch, role), wornOut(k, curOut.type)) || (role !== 'factory' && estateAt(c.lon, c.lat, y))) {
        curOut = fresh(role, y, ch, c, fl);
        break;
      }
    }
    curEra = e;
  }
  return curOut;
}

/** A building for a lot in a year: by role, place and era. */
function fresh(role: Role, y: number, ch: Char, c: PickCtx, fl: Fl): Out {
  const e = eraOf(y);
  // One draw and one storey count per parcel and era, so a parcel's lots are built alike.
  const pr = parcel(c.lon, c.lat, 911 + e);
  const pf = parcel(c.lon, c.lat, 977 + e);
  const pfl: Fl = (a, b) => a + Math.floor(pf * (b - a + 1));
  const w = role === 'factory' || role === 'back' ? worksAt(c.lon, c.lat) : null;
  if (w) return works(role, y, w, c.R, pfl);
  const es = role !== 'factory' ? estateAt(c.lon, c.lat, y) : null;
  if (es) return { type: es[0], floors: pfl(es[1][0], es[1][1]) };
  if (role === 'factory') return factory(y, ch, c, pr, pfl);
  if (role === 'back') return back(y, ch, c.R, fl);
  // A boulevard: shops and then flats along the main roads (Los Angeles' commercial strips).
  const blvd = y >= 1895 && y >= c.roadFrom && c.nearRoad < 2.2 && ch !== 'industry';
  if (blvd && role !== 'front' && pr < BLVD[ch]) return boulevard(y, ch, c, pr, pfl);
  // The old towns' main streets: brick blocks and shops round their centres, whatever the district's plan.
  if (role !== 'front' && y >= 1888 && pr < 0.4 && c.zone('towns')) return street(y, ch, c, pr, pfl, c.R, blvd);
  // Downtown's house lots go over to business as the centre moves south (the 1890s-1920s): brick blocks, then the 150-foot buildings.
  // Low business blocks on the narrow house lots (the tall buildings are the towers' and the business blocks').
  if (role !== 'front' && ch === 'core' && y >= 1888 && pr < (y < 1905 ? 0.3 : y < 1920 ? 0.7 : 0.9)) return { type: 'brickBlock', floors: pfl(2, y < 1905 ? 3 : 4) };
  if (role === 'front') return street(y, ch, c, pr, pfl, c.R, blvd);
  return house(y, ch, c, c.R, fl, role === 'row');
}

/** How much of a boulevard's frontage is commercial, by place. */
const BLVD: Record<Char, number> = {
  plaza: 1, core: 1, bunker: 0.6, eastside: 0.75, westlake: 0.85, westAdams: 0.6, midcity: 0.85, hollywood: 0.85, estate: 0.25, westside: 0.8, beach: 0.75,
  southla: 0.75, southbay: 0.7, gateway: 0.7, harbor: 0.7, longbeach: 0.75, pv: 0.2, valley: 0.7, foothill: 0.5, glendale: 0.75, pasadena: 0.7, sgv: 0.7, industry: 0,
};

function works(role: Role, y: number, w: (typeof WORKS)[number], R: () => number, fl: Fl): Out {
  const [lon, , , from, to, kind] = w;
  if (y < from) return { type: role === 'back' ? 'frameHouse' : 'barn', floors: 1 };
  if (y >= to) {
    // After the plants: Playa Vista's flats and offices on Hughes' field, a shopping centre on Lockheed's, a business park on Douglas'.
    if (lon > -118.42 && lon < -118.4 && y >= 2005) return R() < 0.6 ? { type: 'condo', floors: fl(4, 6) } : { type: 'glassOffice', floors: fl(3, 6) };
    if (lon < -118.35 && lon > -118.36 && y >= 2001) return { type: 'minimall', floors: 1 };
    return { type: 'midCentury', floors: fl(1, 3) };
  }
  if (role === 'back') return y < 1950 ? { type: 'spanish', floors: fl(1, 2) } : { type: 'midCentury', floors: fl(2, 4) };
  return kind === 'stage' ? { type: 'stage', floors: 1 } : { type: 'shed', floors: R() < 0.5 ? 2 : 1 };
}

function factory(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  const arts = inBox(INDUSTRY[0], c.lon, c.lat);
  if (y < 1895) return r < 0.35 ? { type: 'barn', floors: 1 } : r < 0.6 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(1, 2) };
  if (y < 1941) return r < 0.5 + (arts ? 0.3 : 0) ? { type: 'warehouse', floors: fl(2, 5) } : { type: 'shed', floors: 1 };
  if (y < 1995) return r < 0.8 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(2, 4) };
  // The Arts District's lofts and new flats.
  if (arts && r < 0.15 + 0.35 * c.k) return { type: r < 0.25 ? 'warehouse' : 'condo', floors: fl(4, 7) };
  if (ch !== 'industry' && r < 0.25) return { type: 'condo', floors: fl(4, 6) };
  return r < 0.85 ? { type: 'shed', floors: 1 } : { type: 'warehouse', floors: fl(2, 4) };
}

function back(y: number, ch: Char, R: () => number, fl: Fl): Out {
  const r = R();
  if (y < 1860) return { type: 'adobe', floors: 1 };
  if (y < 1905) {
    if (ch === 'core' || ch === 'plaza') return r < 0.5 ? { type: 'warehouse', floors: fl(1, 2) } : { type: 'frameHouse', floors: 1 };
    return { type: r < 0.7 ? 'frameHouse' : 'barn', floors: 1 };
  }
  if (ch === 'core' || ch === 'plaza' || ch === 'bunker') return y >= 1950 && r < 0.6 ? { type: 'parking', floors: 1 } : { type: 'warehouse', floors: fl(1, 3) };
  if (y < 1945) return { type: r < 0.6 ? 'craftsman' : 'spanish', floors: 1 };
  return { type: r < 0.5 ? 'tract' : 'dingbat', floors: 1 };
}

/** The Valley's, the South Bay's and the Gateway's farm towns and tracts. */
const TRACT = new Set<Char>(['valley', 'southbay', 'gateway', 'sgv', 'foothill']);
/** Places of the rich: estates and big houses. */
const RICH = new Set<Char>(['estate', 'pv']);
/** Places where the apartments replaced the houses after 1955. */
const APT: Partial<Record<Char, number>> = { westlake: 0.85, hollywood: 0.8, midcity: 0.75, westside: 0.75, beach: 0.7, glendale: 0.55, valley: 0.35, longbeach: 0.55, sgv: 0.4, westAdams: 0.45, bunker: 0.7, southbay: 0.3, eastside: 0.2, pasadena: 0.35 };

function house(y: number, ch: Char, c: PickCtx, R: () => number, fl: Fl, dense: boolean): Out {
  const r = R();
  const up = c.up;
  if (y < 1848) return { type: 'adobe', floors: 1 };
  if (y < 1876) return r < (ch === 'plaza' || ch === 'eastside' ? 0.7 : 0.4) ? { type: 'adobe', floors: 1 } : { type: 'frameHouse', floors: r < 0.85 ? 1 : 2 };
  if (y < 1886) return r < 0.55 ? { type: 'frameHouse', floors: fl(1, 2) } : { type: 'italianate', floors: 2 };
  if (y < 1905) {
    // The first Craftsman bungalows and the Colonial Revival box from about 1900.
    if (y >= 1900 && r < 0.4) return { type: 'craftsman', floors: R() < 0.75 ? 1 : 2 };
    if (ch === 'beach' || ch === 'harbor') return { type: r < 0.7 ? 'frameHouse' : 'queenAnne', floors: r < 0.7 ? 1 : 2 };
    if (RICH.has(ch) || ch === 'bunker') return r < 0.75 ? { type: 'queenAnne', floors: fl(2, 3) } : { type: 'italianate', floors: 2 };
    if (ch === 'pasadena' || ch === 'westAdams') return r < 0.55 ? { type: 'queenAnne', floors: R() < 0.7 ? 2 : 3 } : r < 0.8 ? { type: 'frameHouse', floors: 1 } : { type: 'italianate', floors: fl(1, 2) };
    return r < 0.3 ? { type: 'queenAnne', floors: fl(1, 2) } : r < 0.85 ? { type: 'frameHouse', floors: 1 } : { type: 'italianate', floors: fl(1, 2) };
  }
  if (y < 1920) {
    if (RICH.has(ch)) return r < 0.5 ? { type: 'estate', floors: fl(2, 3) } : r < 0.88 ? { type: 'craftsman', floors: 2 } : { type: 'tudor', floors: 2 };
    if ((ch === 'pasadena' || ch === 'westAdams') && r < 0.3) return { type: 'craftsman', floors: 2 };
    if (ch === 'bunker' || ch === 'westlake') return r < 0.35 ? { type: 'courtApt', floors: fl(2, 3) } : r < 0.6 ? { type: 'queenAnne', floors: 2 } : { type: 'craftsman', floors: fl(1, 2) };
    if (dense && r < 0.25) return { type: 'courtApt', floors: 2 };
    return r < 0.88 ? { type: 'craftsman', floors: 1 } : { type: 'craftsman', floors: 2 };
  }
  if (y < 1941) {
    if (RICH.has(ch)) return r < 0.4 ? { type: 'estate', floors: fl(2, 3) } : r < 0.82 ? { type: 'spanish', floors: 2 } : { type: 'tudor', floors: 2 };
    if (ch === 'hollywood' || ch === 'westlake' || ch === 'midcity') {
      if (r < 0.15 + 0.25 * c.k + (dense ? 0.2 : 0)) return { type: 'courtApt', floors: fl(2, 4) };
      return r < 0.6 ? { type: 'spanish', floors: fl(1, 2) } : r < 0.7 ? { type: 'tudor', floors: fl(1, 2) } : { type: 'craftsman', floors: 1 };
    }
    if (ch === 'southla' || ch === 'eastside' || ch === 'gateway' || ch === 'harbor') return y > 1936 && r < 0.3 ? { type: 'tract', floors: 1 } : r < 0.55 ? { type: 'craftsman', floors: 1 } : { type: 'spanish', floors: 1 };
    if (dense && r < 0.2) return { type: 'courtApt', floors: 2 };
    if (y > 1936 && r < 0.25) return { type: 'tract', floors: 1 };
    if (TRACT.has(ch)) return r < 0.55 ? { type: 'spanish', floors: 1 } : { type: 'craftsman', floors: 1 };
    return r < 0.6 ? { type: 'spanish', floors: 1 } : r < 0.68 ? { type: 'tudor', floors: 1 } : { type: 'craftsman', floors: 1 };
  }
  // After 1941: apartments where they came, houses elsewhere.
  const apt = APT[ch] ?? 0.1;
  if (y < 1960) {
    if (RICH.has(ch)) return r < 0.6 ? { type: 'ranch', floors: fl(1, 2) } : { type: 'estate', floors: 2 };
    if (y > 1952 && r < apt * 0.35) return { type: 'dingbat', floors: fl(2, 3) };
    if (dense && r < 0.3) return { type: 'courtApt', floors: 2 };
    return y < 1951 ? { type: 'tract', floors: 1 } : r < 0.65 ? { type: 'ranch', floors: 1 } : { type: 'tract', floors: 1 };
  }
  if (y < 1980) {
    if (RICH.has(ch)) return r < 0.7 ? { type: 'ranch', floors: fl(1, 2) } : { type: 'modernHouse', floors: 2 };
    if (!up && r < apt) return r < apt * 0.6 ? { type: 'dingbat', floors: fl(2, 3) } : { type: 'mansardApt', floors: fl(3, 4) };
    return { type: 'ranch', floors: up ? fl(1, 2) : 1 };
  }
  if (y < 2000) {
    if (RICH.has(ch)) return r < 0.5 ? { type: 'estate', floors: 2 } : { type: 'modernHouse', floors: 2 };
    if (!up && r < apt) return r < apt * 0.5 ? { type: 'mansardApt', floors: fl(3, 4) } : { type: 'condo', floors: fl(3, 4) };
    return r < 0.5 ? { type: 'spanish', floors: 2 } : { type: 'ranch', floors: fl(1, 2) };
  }
  // Since 2000: the condos and the teardowns' modern boxes; after the 2025 fires, the rebuilding.
  if (y > 2025) return { type: 'modernHouse', floors: fl(1, 2) };
  if (!up && r < apt * 0.7) return { type: 'condo', floors: fl(4, 5) };
  return r < 0.65 ? { type: 'modernHouse', floors: 2 } : { type: 'spanish', floors: 2 };
}

/** The boulevards: shops, then mini-malls and flats over shops. */
function boulevard(y: number, ch: Char, c: PickCtx, r: number, fl: Fl): Out {
  const k = c.k;
  if (y < 1920) return r < 0.6 ? { type: 'storefront', floors: fl(1, 2) } : { type: 'brickBlock', floors: 2 };
  if (y < 1945) {
    if (r < 0.15 + 0.4 * k) return { type: 'deco', floors: fl(2, 4 + Math.round(6 * k)) };
    if (r < 0.35 && (ch === 'hollywood' || ch === 'westlake' || ch === 'midcity' || ch === 'longbeach')) return { type: 'courtApt', floors: fl(2, 4) };
    return { type: 'storefront', floors: fl(1, 2) };
  }
  if (y < 1973) {
    if (r < 0.1 + 0.3 * k) return { type: k > 0.5 ? 'glassOffice' : 'midCentury', floors: fl(2, 3 + Math.round(6 * k)) };
    if (r < 0.3) return { type: 'dingbat', floors: fl(2, 3) };
    return { type: r < 0.75 ? 'storefront' : 'midCentury', floors: 1 };
  }
  if (y < 2000) {
    if (r < 0.08 + 0.25 * k) return { type: 'glassOffice', floors: fl(2, 4 + Math.round(7 * k)) };
    if (r < 0.55) return { type: 'minimall', floors: 1 };
    return r < 0.75 ? { type: 'mansardApt', floors: fl(3, 4) } : { type: 'storefront', floors: 1 };
  }
  if (r < 0.35 + 0.25 * k) return { type: 'condo', floors: fl(4, 5 + Math.round(2 * k)) };
  return { type: r < 0.8 ? 'minimall' : 'storefront', floors: 1 };
}

/**
 * What lines the streets of the perimeter blocks - the pueblo, downtown,
 * Bunker Hill and the old town centres - era by era: `r` decides (one per
 * parcel), `fl` gives the parcel's storeys, `R` the lot's own draws.
 */
function street(y: number, ch: Char, c: PickCtx, r: number, fl: Fl, R: () => number, blvd: boolean): Out {
  const k = c.k;
  if (y < 1848) return { type: 'adobe', floors: R() < 0.12 ? 2 : 1 };
  if (y < 1876) {
    if (ch === 'core' && r < 0.3 + 0.3 * k) return { type: 'brickBlock', floors: fl(2, 3) };
    if (ch === 'plaza' && y > 1858 && r < 0.25) return { type: 'brickBlock', floors: 2 };
    return r < 0.6 ? { type: 'adobe', floors: 1 } : { type: 'frameHouse', floors: fl(1, 2) };
  }
  if (y < 1886) {
    if (ch === 'core' || ch === 'plaza') return r < 0.25 + 0.5 * k ? { type: 'brickBlock', floors: fl(2, 3) } : r < 0.8 ? { type: 'italianate', floors: 2 } : { type: 'frameHouse', floors: fl(1, 2) };
    if (ch === 'bunker') return { type: r < 0.6 ? 'italianate' : 'frameHouse', floors: 2 };
    return r < 0.35 + 0.3 * k ? { type: 'brickBlock', floors: 2 } : { type: 'frameHouse', floors: fl(1, 2) };
  }
  if (y < 1905) {
    if (ch === 'core') return r < 0.35 + 0.5 * k ? { type: 'vicCommercial', floors: fl(3, 5) } : r < 0.85 ? { type: 'brickBlock', floors: fl(2, 3) } : { type: 'queenAnne', floors: 2 };
    if (ch === 'plaza') return r < 0.6 ? { type: 'brickBlock', floors: fl(2, 3) } : r < 0.8 ? { type: 'adobe', floors: 1 } : { type: 'warehouse', floors: 2 };
    if (ch === 'bunker') return r < 0.75 ? { type: 'queenAnne', floors: fl(2, 3) } : { type: 'italianate', floors: 2 };
    return r < 0.3 + 0.4 * k ? { type: 'vicCommercial', floors: fl(2, 4) } : r < 0.75 ? { type: 'brickBlock', floors: 2 } : { type: 'frameHouse', floors: 2 };
  }
  // The 150-foot limit (1911-1957): twelve or thirteen storeys at most.
  if (y < 1920) {
    if (ch === 'core') return r < 0.12 + 0.3 * k ? { type: 'beauxArts', floors: fl(5, 7 + Math.round(5 * k)) } : r < 0.8 ? { type: 'vicCommercial', floors: fl(3, 5) } : { type: 'warehouse', floors: fl(3, 5) };
    if (ch === 'plaza') return r < 0.5 ? { type: 'brickBlock', floors: fl(2, 3) } : { type: 'warehouse', floors: fl(2, 4) };
    if (ch === 'bunker') return r < 0.5 ? { type: 'courtApt', floors: fl(3, 4) } : { type: 'queenAnne', floors: 3 };
    return r < 0.12 + 0.3 * k ? { type: 'beauxArts', floors: fl(3, 4 + Math.round(4 * k)) } : r < 0.7 ? { type: 'brickBlock', floors: fl(2, 3) } : { type: 'storefront', floors: fl(1, 2) };
  }
  if (y < 1941) {
    if (ch === 'core') return r < 0.18 + 0.32 * k ? { type: r < 0.08 ? 'deco' : 'beauxArts', floors: fl(5, 7 + Math.round(6 * k)) } : r < 0.7 ? { type: r < 0.6 ? 'storefront' : 'brickBlock', floors: fl(2, 4) } : { type: 'warehouse', floors: fl(3, 6) };
    if (ch === 'plaza') return r < 0.45 ? { type: 'brickBlock', floors: 2 } : r < 0.75 ? { type: 'spanish', floors: fl(1, 2) } : { type: 'storefront', floors: fl(1, 2) };
    if (ch === 'bunker') return r < 0.7 ? { type: 'courtApt', floors: fl(3, 5) } : { type: 'queenAnne', floors: 3 };
    if (r < 0.1 + 0.35 * k) return { type: r < 0.06 ? 'beauxArts' : 'deco', floors: fl(2, 3 + Math.round(7 * k)) };
    return r < 0.75 ? { type: 'storefront', floors: fl(1, 2) } : { type: 'courtApt', floors: fl(2, 4) };
  }
  if (y < 1960) {
    if (ch === 'core') return r < 0.25 ? { type: 'parking', floors: 1 } : r < 0.4 + 0.3 * k ? { type: 'midCentury', floors: fl(4, 6 + Math.round(6 * k)) } : { type: 'storefront', floors: fl(1, 3) };
    if (ch === 'bunker') return r < 0.3 ? { type: 'parking', floors: 1 } : { type: 'courtApt', floors: fl(3, 4) };
    if (r < 0.15 + 0.3 * k) return { type: 'midCentury', floors: fl(2, 3 + Math.round(4 * k)) };
    return r < 0.75 ? { type: 'storefront', floors: fl(1, 2) } : { type: 'parking', floors: 1 };
  }
  if (y < 1980) {
    // Bunker Hill cleared (1959-1968): the lots stand empty until the towers come.
    if (ch === 'bunker') return y < 1975 || r < 0.5 ? { type: 'parking', floors: 1 } : { type: 'glassOffice', floors: fl(4, 10) };
    if (ch === 'core') return r < 0.3 ? { type: 'parking', floors: 1 } : r < 0.45 + 0.35 * k ? { type: 'glassOffice', floors: fl(8, 12 + Math.round(10 * k)) } : { type: 'midCentury', floors: fl(2, 6) };
    if (r < 0.12 + 0.3 * k) return { type: k > 0.5 ? 'glassOffice' : 'midCentury', floors: fl(2, 4 + Math.round(6 * k)) };
    return r < 0.65 ? { type: 'storefront', floors: fl(1, 2) } : r < 0.85 ? { type: 'midCentury', floors: fl(1, 3) } : { type: 'parking', floors: 1 };
  }
  if (y < 2000) {
    if (ch === 'bunker') return r < 0.5 ? { type: 'condo', floors: fl(4, 8) } : { type: 'glassOffice', floors: fl(6, 12) };
    if (ch === 'core') return r < 0.2 ? { type: 'parking', floors: 1 } : r < 0.4 + 0.3 * k ? { type: 'glassOffice', floors: fl(8, 14 + Math.round(10 * k)) } : { type: 'storefront', floors: fl(1, 3) };
    if (blvd && r < 0.4) return { type: 'minimall', floors: 1 };
    if (r < 0.1 + 0.3 * k) return { type: 'glassOffice', floors: fl(2, 4 + Math.round(6 * k)) };
    return r < 0.6 ? { type: 'storefront', floors: fl(1, 2) } : { type: 'condo', floors: fl(3, 4) };
  }
  // Since 2000: downtown's lofts and condos (South Park, the Historic Core), the town centres' mixed-use blocks.
  if (ch === 'bunker') return r < 0.6 ? { type: 'condo', floors: fl(6, 10) } : { type: 'glassOffice', floors: fl(8, 14) };
  if (ch === 'core') return r < 0.55 ? { type: 'condo', floors: fl(6, 8 + Math.round(4 * k)) } : r < 0.75 ? { type: 'glassOffice', floors: fl(8, 14) } : { type: 'storefront', floors: fl(2, 3) };
  if (ch === 'plaza') return { type: 'storefront', floors: fl(1, 2) };
  return r < 0.35 + 0.2 * k ? { type: 'condo', floors: fl(4, 5 + Math.round(2 * k)) } : r < 0.75 ? { type: 'storefront', floors: fl(1, 2) } : { type: 'minimall', floors: 1 };
}

// ---------------------------------------------------------------- the plan
/** Ord's survey downtown: blocks long along Spring Street and Broadway. */
const OLD_IN = { zone: 'oldTown', inside: true };
const OLD_OUT = { zone: 'oldTown', inside: false };
const ORD: BlockSize = { u: [170, 30], v: [102, 12], street: 20 };
/** The basin's ordinary blocks: 50-foot lots on long blocks between 60-foot streets. */
const GRID: BlockSize = { u: [180, 70], v: [50, 6], street: 17 };
const HILL_BLOCK: BlockSize = { u: [110, 70], v: [58, 26], street: 10 };

/** The studios' and aircraft plants' own pass: sheds (sound stages, assembly halls) inside them, nothing else. */
const WORKS_PASS: Pass = { salt: 3, seed: 5, fill: [{ layout: 'sheds', only: { zone: 'works', inside: true } }] };
/** Every other pass leaves the works to WORKS_PASS. */
const outside = (fill: Fill[]): Fill[] => fill.map((f) => ({ ...f, only: { zone: 'works', inside: false } }));

const KINDS: Record<string, DistrictKind> = {
  // Nothing: the airfield, the flood basins.
  void: { block: GRID, passes: [] },
  // The pueblo round the Plaza: lanes, adobes facing out round courtyards, the church.
  plaza: {
    block: { u: [62, 40], v: [46, 22], street: 10 },
    warp: { low: [7, 8] },
    passes: [
      { salt: 11, fill: [{ layout: 'compound', share: 0.22, untilSubdiv: 0 }, { layout: 'perimeter', lot: [9, 18], depth: [8, 5], back: 0.35, rows: false }] },
      // The same blocks (same lines, same draws): where a walled lot stood, houses after its subdivision; elsewhere nothing more.
      { salt: 11, fill: [{ layout: 'rows', share: 0.22, dense: 0.2, lot: [11, 6], fromSubdiv: 0 }, { layout: 'compound', untilSubdiv: -9999 }] },
    ],
    // The pueblo's walled house-lots give way to the American town's after the railroad.
    subdiv: { from: 1872, spread: 20, notBeforeBorn: true },
  },
  // The pueblo's farms beyond the Plaza (1781-1870s): adobe houses round their courtyards, walled gardens,
  // vineyards and orchards, irregular lanes - until each is subdivided (1874-1900), then the American town's
  // frame and Victorian houses in their yards, built up over a decade or so.
  pueblo: {
    block: { u: [95, 70], v: [70, 45], street: 8 },
    warp: { low: [16, 14] },
    subdiv: { from: 1874, spread: 26, notBeforeBorn: true },
    passes: [
      { salt: 41, seed: 31, fill: [{ layout: 'precinct', religious: 0.4 }, { layout: 'compound', untilSubdiv: 0 }] },
      { salt: 43, seed: 33, block: { u: [150, 50], v: [50, 8], street: 15 }, fill: [{ layout: 'rows', dense: 0.03, denseLot: [10, 2], lot: [13, 7], fromSubdiv: 0 }] },
    ],
  },
  // Downtown: deep lots of stores, banks and theatres.
  ord: {
    block: ORD,
    warp: { low: [0.3, 0.7] },
    // Ord's lots filled slowly: by 1860 the adobes and the first brick stores along Main, Spring and Los Angeles Streets near the Plaza;
    // south of about Second Street vineyards and scattered houses until the 1870s-80s boom. A share of blocks built solid at once
    // (the business blocks), the rest lot by lot from their subdivision year, houses in yards among the stores.
    subdiv: { from: 1866, spread: 20, near: [1.3, 1849, 18], notBeforeBorn: true },
    passes: [
      // The old town: Ord's long blocks, a share built solid (the business blocks), the rest lot by lot.
      { salt: 13, fill: [{ layout: 'precinct', religious: 0.6, only: OLD_IN }, { layout: 'perimeter', share: 0.3, lot: [8, 16], depth: [16, 14], back: 0.2, rows: false, only: OLD_IN }, { layout: 'rows', dense: 0.25, denseLot: [9, 4], lot: [12, 7], fromSubdiv: 0, only: OLD_IN }] },
      // Beyond it the lots as Ord's 35-acre parcels were cut up in the 1870s-80s: houses in yards facing the streets.
      { salt: 47, block: { u: [150, 40], v: [52, 8], street: 14 }, fill: [{ layout: 'precinct', religious: 0.6, only: OLD_OUT }, { layout: 'rows', dense: 0.12, denseLot: [9, 4], lot: [13, 8], fromSubdiv: 0, only: OLD_OUT }] },
    ],
  },
  // Bunker Hill: mansions and boarding houses on its slope, then the cleared lots.
  bunker: {
    block: ORD,
    warp: { low: [1, 2] },
    passes: [{ salt: 15, fill: [{ layout: 'perimeter', lot: [12, 20], depth: [16, 8], back: 0.3, rows: false }] }],
  },
  // The old town centres: main-street blocks, shops and offices.
  town: {
    block: { u: [140, 40], v: [90, 20], street: 18 },
    warp: { low: [0.5, 1.5] },
    passes: [WORKS_PASS, { salt: 17, fill: outside([{ layout: 'precinct', religious: 0.8 }, { layout: 'perimeter', lot: [8, 14], depth: [22, 10], back: 0.2, rows: false }]) }],
  },
  // The inner neighbourhoods: Westlake, Boyle Heights, West Adams, Hollywood - narrower lots, some courts and flats.
  inner: {
    block: { u: [160, 50], v: [52, 8], street: 16 },
    upBlock: HILL_BLOCK,
    warp: { low: [0.5, 2], up: [24, 16] },
    passes: [WORKS_PASS, { salt: 21, seed: 9, fill: outside([{ layout: 'precinct', religious: 1 }, { layout: 'rows', dense: 0.08, denseLot: [10, 3], lot: [12.5, 4], fromSubdiv: 0 }]) }],
  },
  // The basin's ordinary grid: South Los Angeles, Mid-City, the older Valley towns.
  grid: {
    block: GRID,
    upBlock: HILL_BLOCK,
    warp: { low: [0.5, 2], up: [24, 16] },
    passes: [WORKS_PASS, { salt: 23, seed: 11, fill: outside([{ layout: 'precinct', religious: 0.8 }, { layout: 'rows', dense: 0.04, denseLot: [10, 2], lot: [12, 4], fromSubdiv: 0 }]) }],
  },
  // The beach towns: small lots close together, walk streets, cottages then flats.
  beach: {
    block: { u: [150, 40], v: [44, 6], street: 13 },
    upBlock: HILL_BLOCK,
    warp: { low: [0.5, 2], up: [20, 14] },
    passes: [WORKS_PASS, { salt: 25, seed: 13, fill: outside([{ layout: 'precinct', religious: 0.5 }, { layout: 'rows', dense: 0.2, denseLot: [8.5, 2], lot: [9.5, 3] }]) }],
  },
  // The estates: Beverly Hills, Hancock Park, Bel Air, San Marino - big lots, curving streets.
  estate: {
    block: { u: [220, 80], v: [62, 12], street: 14 },
    upBlock: { u: [140, 80], v: [80, 30], street: 10 },
    warp: { low: [4, 10], up: [30, 20] },
    passes: [WORKS_PASS, { salt: 27, seed: 15, fill: outside([{ layout: 'precinct', religious: 0.3 }, { layout: 'rows', dense: 0, lot: [19, 8], fromSubdiv: 0 }]) }],
  },
  // The postwar tracts: the Valley, the South Bay, Lakewood - wider lots on long blocks, a few curving streets.
  tract: {
    block: { u: [220, 90], v: [52, 6], street: 18 },
    upBlock: HILL_BLOCK,
    warp: { low: [2, 8], up: [26, 18] },
    passes: [WORKS_PASS, { salt: 29, seed: 17, fill: outside([{ layout: 'precinct', religious: 0.5 }, { layout: 'rows', dense: 0, lot: [15.5, 3] }]) }],
  },
  // The hills: winding streets, houses on big lots.
  hills: {
    block: HILL_BLOCK,
    upBlock: HILL_BLOCK,
    warp: { low: [14, 10], up: [30, 22] },
    passes: [WORKS_PASS, { salt: 31, seed: 19, fill: outside([{ layout: 'rows', dense: 0, lot: [16, 8] }]) }],
  },
  // Rail yards, warehouses, refineries, the port: sheds and yards, a few workers' houses.
  industrial: {
    block: { u: [190, 70], v: [120, 40], street: 18 },
    warp: { low: [0.5, 2] },
    passes: [WORKS_PASS, { salt: 37, seed: 23, fill: outside([{ layout: 'rows', share: 0.06, flat: true, dense: 1 }, { layout: 'sheds' }]) }],
  },
};

/**
 * One look per era, somewhere in it; and an early look at the 1960s for the centre (chance by centrality), so
 * that Bunker Hill is cleared in 1961-67 and downtown's first glass comes in the 1960s.
 */
const ERA_LOOKS: [number, number, number, number?][] = [[1961, 1967, 0, 2.5], [1849, 1875.5, 1], [1877, 1885.5, 1], [1887, 1904.5, 1], [1906, 1919.5, 1], [1921, 1940.5, 1], [1946, 1959.5, 1], [1961, 1979.5, 1], [1981, 1999.5, 1], [2001, 2024, 1]];

const inVoid = (lon: number, lat: number) => VOID.some((b) => inBox(b, lon, lat));
/** Per-district coin for the basin's two block directions. */
const coin = (lon: number, lat: number) => {
  const h = Math.sin(Math.floor(lon * 90) * 12.9898 + Math.floor(lat * 110) * 78.233) * 43758.5453;
  return h - Math.floor(h) < 0.5;
};

export const fabricStyle: FabricStyle = {
  id: 'los-angeles',
  types: TYPES,
  // Fan and date palms in the yards and along the streets, planted from the 1870s boom on.
  palms: { share: 0.5, from: 1875 },
  districtSize: 900,
  kmPerDegree: [KX, KZ],
  upland: inHills,
  /** Centres of the city, [lon, lat, radius km, from year, weight]. */
  cores: [
    [-118.2385, 34.0572, 0.35, 1790, 0.6], // the Plaza
    [-118.2445, 34.0525, 0.8, 1870, 1], // Main and Spring Streets
    [-118.2505, 34.046, 0.7, 1905, 1], // Broadway and the Historic Core
    [-118.2575, 34.05, 0.6, 1965, 0.9], // the Financial District, Bunker Hill's foot
    [-118.2655, 34.0425, 0.6, 2000, 0.75], // South Park
    [-118.332, 34.1015, 0.7, 1920, 0.55], // Hollywood and Vine
    [-118.3, 34.0615, 1.2, 1928, 0.5], // Wilshire's Koreatown stretch
    [-118.35, 34.0625, 0.8, 1930, 0.4], // the Miracle Mile
    [-118.1905, 33.7695, 0.7, 1905, 0.6], // downtown Long Beach
    [-118.1505, 34.1458, 0.6, 1890, 0.45], // Pasadena
    [-118.2549, 34.1465, 0.6, 1920, 0.45], // Glendale
    [-118.4935, 34.0155, 0.6, 1905, 0.4], // Santa Monica
    [-118.447, 34.0615, 0.5, 1930, 0.35], // Westwood
    [-118.4315, 34.0605, 0.7, 1965, 0.45], // Wilshire's Westwood corridor
    [-118.414, 34.0575, 0.5, 1965, 0.6], // Century City
    [-118.401, 34.0695, 0.5, 1925, 0.35], // Beverly Hills
    [-118.309, 34.181, 0.4, 1930, 0.3], // Burbank
    [-118.6, 34.18, 0.6, 1978, 0.4], // Warner Center
    [-118.449, 34.155, 0.8, 1960, 0.35], // Ventura Boulevard, Sherman Oaks
    [-118.3535, 33.9615, 0.4, 1925, 0.3], // Inglewood
  ],
  // The inner city fills in between the wars.
  inner: { years: [1920, 1960], level: 0.2, km: [3, 9] },
  roadBoost: { within: 25, after: 1905, add: 0.25 },
  zones: {
    void: { test: inVoid },
    works: { test: (lon, lat) => worksAt(lon, lat) != null },
    industry: charZone('industry'),
    plaza: charZone('plaza'),
    bunker: charZone('bunker'),
    core: charZone('core'),
    // The town of the 1850s-60s: the Plaza south along Main, Spring and Los Angeles Streets to about Second Street.
    oldTown: { test: (lon, lat) => lon > -118.2475 && lon < -118.2365 && lat > 34.0488 && lat < 34.0585 },
    towns: { test: (lon, lat) => TOWNS.some(([l, a, km]) => near(lon, lat, [l, a], km)) },
    estate: charZone('estate', 'pv'),
    beach: charZone('beach'),
    inner: charZone('westlake', 'eastside', 'westAdams', 'hollywood'),
    tracts: charZone('valley', 'southbay', 'gateway', 'sgv', 'foothill'),
  },
  districts: [
    { kind: 'void', zone: 'void' },
    // The yards and works came with the railroads: land built before them (the pueblo's vineyards and Old Chinatown by the Plaza) keeps its houses.
    { kind: 'industrial', zone: 'industry', born: [1868, 3000] },
    { kind: 'plaza', zone: 'plaza' },
    { kind: 'bunker', zone: 'bunker' },
    { kind: 'ord', zone: 'core' },
    { kind: 'town', zone: 'towns', ground: 'lowland' },
    // The pueblo's farms: land first settled before the railroad, outside the Plaza and Ord's survey.
    { kind: 'pueblo', born: [-1e9, 1872], ground: 'lowland' },
    { kind: 'estate', zone: 'estate' },
    { kind: 'hills', ground: 'upland' },
    { kind: 'beach', zone: 'beach' },
    { kind: 'inner', zone: 'inner' },
    // The postwar tracts where the land was first built after 1938; the older towns of the Valley and the south keep the grid.
    { kind: 'tract', zone: 'tracts', born: [1938, 3000] },
    { kind: 'grid' },
  ],
  grids: [
    // Ord's survey: Spring Street and Broadway at -54 degrees, the numbered streets across them.
    { area: charZone('core', 'bunker'), angle: -54, jitter: 0 },
    { area: charZone('plaza'), angle: -54, jitter: 10 },
    { area: box(-118.3, 34.035, -118.255, 34.08), angle: 28, jitter: 6 }, // Westlake, Pico-Union, Temple-Beaudry
    { area: box(-118.292, 34.0, -118.255, 34.035), angle: 28, jitter: 6 }, // University Park, along Figueroa
    { area: box(-118.236, 34.012, -118.18, 34.062), angle: 25, jitter: 8 }, // Boyle Heights
    { area: box(-118.236, 34.062, -118.2, 34.09), angle: 30, jitter: 16 }, // Lincoln Heights
    // Santa Monica's grid, along the numbered streets; Venice's canals and walk streets.
    { area: box(-118.53, 33.995, -118.465, 34.05), angle: 46, jitter: 2 },
    { area: box(-118.48, 33.955, -118.44, 33.995), angle: 45, jitter: 14 },
    // The Westside along Venice Boulevard and Pico: Palms, Mar Vista, Culver City, Sawtelle.
    { area: box(-118.465, 33.98, -118.37, 34.055), angle: -32, jitter: 6 },
    // Burbank along the Southern Pacific; Sun Valley and Pacoima along San Fernando Road.
    { area: box(-118.36, 34.16, -118.285, 34.215), angle: 40, jitter: 6 },
    { area: box(-118.45, 34.215, -118.36, 34.285), angle: 47, jitter: 6 },
    // Whittier's grid.
    { area: box(-118.07, 33.95, -118.0, 34.0), angle: 41, jitter: 5 },
    // Downtown Glendale's and Long Beach's grids, Hollywood's: on the compass.
    { area: charZone('hollywood'), angle: 0, jitter: 2 },
    // Mid-City and Hancock Park: blocks long north to south between the avenues.
    { area: [charZone('midcity', 'westAdams'), box(-118.345, 34.058, -118.315, 34.08)], angle: 90, jitter: 2 },
    // The Valley's and the San Gabriel Valley's section-line grids: blocks either way.
    { area: { test: (lon, lat) => (charAt(lon, lat) === 'valley' || charAt(lon, lat) === 'sgv' || charAt(lon, lat) === 'pasadena') && coin(lon, lat) }, angle: 90, jitter: 2 },
    // Everywhere else in the basin: the compass grid, blocks long east to west (South Los Angeles, the South Bay, Long Beach).
    { area: { test: () => true }, angle: 0, jitter: 3 },
  ],
  kinds: KINDS,
  // Churches: more round the Plaza and in the old Eastside, few in the suburbs.
  religious: { share: 0.006, towns: [[-118.2385, 34.0572, 0.6], [-118.21, 34.04, 1.5], [-118.1065, 34.0966, 0.6]], townShare: 0.03, after: [1940, 0.004] },
  pick,
  // Every lot is looked at once in each era; `redevelop` says which parcels are rebuilt.
  renew: {
    front: ERA_LOOKS,
    row: ERA_LOOKS,
    back: ERA_LOOKS,
    house: ERA_LOOKS,
    factory: ERA_LOOKS,
    office: [[1960, 1985, 0.5]],
    slab: [[2005, 2022, 0.2]],
  },
  renewYear: 1960,
  clear: {
    // Streetcars and the subway need no ground of their own; the Red Cars' and Metro's light rail a little, the
    // railroads and the freeways (8 to 10 lanes, their ramps and embankments) a lot.
    rail: { subway: 0, tram: 0, cablecar: 0, lightrail: 4, interurban: 6, monorail: 4, commuter: 10, mainline: 10, default: 8 },
    road: { expressway: 30, arterial: 10, default: 10 },
  },
  // Gas lamps from 1867, the arc-light towers of 1882, the whole city electric by the 1910s.
  night: { electric: [1882, 1915], white: [1925, 1965] },
  carpet: { modern: [1900, 1940], gardens: [4, 22] },
};

/** The same, by its city's name. */
export const LOS_ANGELES_FABRIC = fabricStyle;

/**
 * Ready-made building types for FabricStyle.types: copy one, rename its id,
 * tune its colours and sizes. Lengths in metres, colours '#rrggbb'.
 *
 *   types: [ { ...KIT.haussmann }, { ...KIT.parisFaubourg, id: 'old' }, ... ]
 */
import type { Facade, FabricType } from './fabric-style';

const F = (colors: string[], o: Omit<Facade, 'finish' | 'colors'> = {}): Facade => ({ finish: 'facade', colors, ...o });

export const KIT = {
  // ---------------------------------------------------------------- Paris
  /** Haussmann block (1853-1914): dressed limestone, balconies on the 2nd and 5th floors, a zinc mansard with dormers, shops below. */
  haussmann: {
    id: 'haussmann', floor: 3.2, chimney: { share: 0.85, color: '#b89a7c' },
    roof: { pitch: 2.6, hip: 1, cap: 3.4, mansard: true, eaves: 0.2, mat: 'zinc', dormers: { bay: 2.8 } },
    wall: F(['#dccfb4', '#e4d9c2', '#d2c5a8', '#d9ceb6'], { texture: 'stone', trim: '#ebe3d0', window: { bay: 2.8, w: 1.25, h: 2.3, sill: 0.45 }, ground: 'shop', groundShare: 0.85, balconies: [1, 4], cornice: true }),
  },
  /** Pre-Haussmann Paris (17th-early 19th c.): plastered rubble, narrow, slate or tile roofs, tall chimneys. */
  parisFaubourg: {
    id: 'parisFaubourg', floor: 2.9, chimney: { share: 0.9, color: '#a88a70' },
    roof: { pitch: 1.0, eaves: 0.2, mat: 'slate', early: [1750, 'terracotta'] },
    wall: F(['#d8ccb0', '#c9bc9e', '#e0d6c0', '#cbbfa6'], { texture: 'render', trim: '#e2d8c4', window: { bay: 2.4, w: 1.0, h: 1.7, sill: 0.6 }, ground: 'shop', groundShare: 0.6 }),
  },
  // ---------------------------------------------------------------- London
  /** Georgian and Victorian brick terrace: sash windows, a stoop over the area, chimney stacks on the party walls, slate. */
  londonTerrace: {
    id: 'londonTerrace', floor: 3.1, chimney: { share: 0.95, color: '#6b4a3a' },
    roof: { pitch: 0.65, eaves: 0.1, mat: 'slate' },
    wall: F(['#7a5544', '#8a5a40', '#6e4f42', '#9a7058'], { texture: 'brick', trim: '#ece6d8', window: { bay: 2.3, w: 1.0, h: 1.8, sill: 0.85 }, ground: 'stoop', groundShare: 0.6, bands: true, bay: 0.3 }),
  },
  /** Regency stucco (Belgravia, Nash): white stucco, rusticated ground floor, a first-floor balcony, cornice. */
  londonStucco: {
    id: 'londonStucco', floor: 3.4, chimney: { share: 0.9, color: '#d8d2c4' },
    roof: { pitch: 0.3, eaves: 0.35, mat: 'slate' },
    wall: F(['#efebe2', '#e8e3d6', '#f2eee6'], { texture: 'stucco', trim: '#fbfaf6', window: { bay: 2.6, w: 1.1, h: 2.1, sill: 0.6 }, ground: 'rustic', balconies: [1], cornice: true }),
  },
  /** Tudor and medieval timber framing (before the 1666 fire): plaster between dark oak, steep roofs. */
  timberFrame: {
    id: 'timberFrame', floor: 2.7, chimney: { share: 0.5, color: '#7a5a48' },
    roof: { pitch: 1.2, eaves: 0.35, mat: 'shingle' },
    wall: F(['#d8ccb0', '#e4dcc4', '#cfc2a2'], { texture: 'timber', window: { bay: 2.6, w: 0.8, h: 0.9, sill: 1.0, lit: 0.6 } }),
  },
  // ---------------------------------------------------------------- New York
  /** Brownstone row house: brown sandstone, a high stoop, a bracketed cornice, flat tar roof. */
  brownstone: {
    id: 'brownstone', floor: 3.3, chimney: { share: 0.4, color: '#5a4034' },
    roof: { pitch: 0, eaves: 0.45, mat: 'tar' },
    wall: F(['#5e4537', '#6a4c3c', '#574034', '#704f3e'], { texture: 'stone', trim: '#4a362b', window: { bay: 2.2, w: 1.0, h: 1.9, sill: 0.8 }, ground: 'stoop', cornice: true }),
  },
  /** Tenement (1860s-1900s): red brick, shops at the street, iron fire escapes on the front, a sheet-metal cornice. */
  tenement: {
    id: 'tenement', floor: 3.1,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#8a4a35', '#9a5a40', '#7a4a3a', '#a8826a'], { texture: 'brick', trim: '#d8cdb8', window: { bay: 2.0, w: 0.9, h: 1.6, sill: 0.85 }, ground: 'shop', cornice: true, fireEscape: 0.8 }),
  },
  /** Cast-iron and stone loft building (SoHo, 1850s-1890s): tall windows, columns, a cornice. */
  loft: {
    id: 'loft', floor: 4.2,
    roof: { pitch: 0, eaves: 0.4, mat: 'tar' },
    wall: F(['#d8d2c4', '#c8c0ae', '#bfb8a8', '#a89a88'], { texture: 'stone', trim: '#ece8de', window: { bay: 2.2, w: 1.4, h: 2.8, sill: 0.5 }, ground: 'shop', cornice: true, fireEscape: 0.35 }),
  },
  /** Dutch and colonial town house (17th-18th c.): brick, the gable to the street, a steep tile roof. */
  colonial: {
    id: 'colonial', floor: 2.8, chimney: { share: 0.8, color: '#7a4434' },
    roof: { pitch: 1.3, eaves: 0.15, deep: 0.7, mat: 'terracotta', late: [1720, 'shingle'] },
    wall: F(['#8a4a35', '#9a6a4a', '#b08460', '#7e5240'], { texture: 'brick', trim: '#e8e0d0', window: { bay: 2.2, w: 0.9, h: 1.4, sill: 0.9 }, shutters: '#3a4a3a' }),
  },
  // ---------------------------------------------------------------- San Francisco
  /** Victorian (Italianate, Queen Anne) wooden row house: painted clapboard, bay windows, a stoop, gable roof. */
  victorian: {
    id: 'victorian', floor: 3.2, chimney: { share: 0.35, color: '#6a4a3e' },
    roof: { pitch: 0.9, eaves: 0.35, deep: 1, mat: 'asphalt', early: [1906, 'shingle'] },
    wall: F(['#c9a7a0', '#a8b8c0', '#d8c8a0', '#9cb09a'], { texture: 'clapboard', trim: '#f2efe6', window: { bay: 2.6, w: 0.9, h: 2.0, sill: 0.7 }, ground: 'stoop', groundShare: 0.5, bay: 0.85, cornice: true }),
  },
  /** Edwardian flats (after 1906): stucco or shingle, bay windows the full height, flat roof behind a cornice. */
  sfFlats: {
    id: 'sfFlats', floor: 3.0,
    roof: { pitch: 0, eaves: 0.5, mat: 'tar' },
    wall: F(['#e8e2d6', '#d8d4c8', '#c8d0d4', '#e4d6c0'], { texture: 'stucco', trim: '#f6f4ee', window: { bay: 2.4, w: 1.0, h: 1.8, sill: 0.7 }, bay: 0.9, cornice: true }),
  },
  // ---------------------------------------------------------------- Los Angeles
  /** Craftsman bungalow: one storey, low gable with deep eaves, wood siding, a stone chimney. */
  bungalow: {
    id: 'bungalow', floor: 3.0, chimney: { share: 0.5, color: '#7a6e64' },
    roof: { pitch: 0.42, eaves: 0.9, deep: 0.6, mat: 'asphalt' },
    wall: F(['#8a7a60', '#6e7a68', '#a08a6a', '#c8b89a'], { texture: 'clapboard', trim: '#e8e0d0', window: { bay: 3.2, w: 1.4, h: 1.3, sill: 0.9 } }),
  },
  /** Spanish Colonial Revival: white stucco, red barrel-tile roof, deep-set windows. */
  spanish: {
    id: 'spanish', floor: 3.0,
    roof: { pitch: 0.38, eaves: 0.3, hip: 1, hipFrom: 0.45, mat: 'terracotta' },
    wall: F(['#ece4d4', '#f2ead8', '#e6d8c0', '#ddd0bc'], { texture: 'stucco', trim: '#6a4a32', window: { bay: 3.0, w: 1.0, h: 1.4, sill: 0.9 } }),
  },
  /** Mid-century stucco box ("dingbat") apartments: flat roof, wide windows. */
  dingbat: {
    id: 'dingbat', floor: 2.8,
    roof: { pitch: 0, eaves: 0.3, mat: 'flat' },
    wall: F(['#e8e8e4', '#d8e0e0', '#ece4d0', '#c8d8d0'], { texture: 'stucco', window: { bay: 3.0, w: 1.8, h: 1.2, sill: 0.9 } }),
  },
  /** Ranch house (1945-1975): long, low hip roof, siding or stucco. */
  ranch: {
    id: 'ranch', floor: 2.8,
    roof: { pitch: 0.3, eaves: 0.7, hip: 1, mat: 'asphalt' },
    wall: F(['#d8d2c4', '#c4b8a0', '#e8e4dc', '#b8a890'], { texture: 'stucco', window: { bay: 3.4, w: 1.6, h: 1.2, sill: 0.9 } }),
  },
  // ---------------------------------------------------------------- Shanghai
  /** Shikumen lane house (1870s-1930s): grey brick with red brick bands, a stone-framed black door, grey tile roof. */
  shikumen: {
    id: 'shikumen', floor: 3.4,
    roof: { pitch: 0.55, eaves: 0.3, mat: 'kawara' },
    wall: F(['#6e6e6a', '#7a7872', '#64625e', '#86827a'], { texture: 'brick', trim: '#8a3a2a', window: { bay: 2.6, w: 1.0, h: 1.4, sill: 0.9 }, ground: 'door', bands: true }),
  },
  /** Lane-mouth shop houses: render over brick, shops below, tile roofs. */
  laneShop: {
    id: 'laneShop', floor: 3.2,
    roof: { pitch: 0.5, eaves: 0.4, mat: 'kawara' },
    wall: F(['#c8bca8', '#b8b0a0', '#a89c88', '#d0c6b4'], { texture: 'render', trim: '#e0d8c8', window: { bay: 2.4, w: 1.1, h: 1.5, sill: 0.9 }, ground: 'shop' }),
  },
  /** Art Deco and Bund-era stone block (1920s-30s): stone, a cornice, shops. */
  deco: {
    id: 'deco', floor: 3.6,
    roof: { pitch: 0, eaves: 0.2, mat: 'flat' },
    wall: F(['#c8bca0', '#b8ae98', '#d4cab4', '#a89e88'], { texture: 'stone', trim: '#e0d8c4', window: { bay: 2.4, w: 1.4, h: 1.9, sill: 0.8 }, ground: 'shop', cornice: true, quoins: true }),
  },
  // ---------------------------------------------------------------- anywhere, modern
  /** Postwar concrete or brick apartment block. */
  apartments: {
    id: 'apartments', floor: 2.9,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#c8c2b6', '#b8b2a6', '#d8d4cc', '#9a8a7a'], { texture: 'concrete', window: { bay: 3.0, w: 1.6, h: 1.4, sill: 0.9 }, ground: 'shop', groundShare: 0.4 }),
  },
  /** Stone-faced office building (1900s-1950s). */
  stoneOffice: {
    id: 'stoneOffice', floor: 3.8,
    roof: { pitch: 0, eaves: 0.3, mat: 'flat' },
    wall: F(['#c8c0b0', '#b0a898', '#d4ccbc'], { texture: 'stone', trim: '#ded6c6', window: { bay: 2.0, w: 1.3, h: 2.0, sill: 0.8, lit: 0.45 }, ground: 'shop', cornice: true, cool: true }),
  },
  /** Glass curtain-wall office (after 1955). */
  glassOffice: {
    id: 'glassOffice', floor: 3.8,
    roof: { pitch: 0, mat: 'flat' },
    wall: F(['#7f8a94', '#6a7884', '#8a949a', '#5e6a70'], { texture: 'glass', window: { bay: 1.6, w: 1.5, h: 2.4, sill: 0.6, lit: 0.45 }, cool: true }),
  },
  /** Brick warehouse or mill: big windows, a low pitched roof. */
  warehouse: {
    id: 'warehouse', floor: 5.0,
    roof: { pitch: 0.3, eaves: 0.2, cap: 2.5, mat: 'slate' },
    wall: F(['#7a4a3a', '#8a5a44', '#6a4436'], { texture: 'brick', trim: '#c8b8a0', window: { bay: 3.0, w: 1.8, h: 2.6, sill: 1.0, lit: 0.7 } }),
  },
  /** Steel shed with north-light (sawtooth) roof. */
  shed: {
    id: 'shed', floor: 6.5,
    roof: { pitch: 0.22, eaves: 0.3, cap: 3, mat: 'sawtooth' },
    wall: { finish: 'factory' },
  },
} satisfies Record<string, FabricType>;

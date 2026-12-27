/**
 * Every colour the game draws comes from here. The 3D world is realistic Shibuya (tile, concrete,
 * asphalt, glass and neon); the UI keeps its pastel arcade look (`ui` below, and the CSS).
 * ColorManagement is off: these hex values reach the screen as authored.
 */
export const PAL = {
  bg: '#1d2129',
  /** The rainy neon night (after Threejs-Punk): sky and haze, and the colours of the light on the street. */
  night: {
    bg: '#07060f', haze: '#1d1930',
    lamp: '#ffb35a', lampCool: '#bcd4ff', shop: '#ffbf80', vend: '#9fd8ff', station: '#d8ecff',
  },
  /** Fog and the ground beyond the map edge: Tokyo haze. */
  beyond: '#7c838c',
  /** Everything not otherwise mapped between buildings: pale concrete paving. */
  ground: '#a9a8a2',
  plaza: '#bdbab2',
  sidewalk: '#b3b1aa',
  kerb: '#d2d0c8',
  road: '#3e4044',
  roadMinor: '#4a4c4f',
  service: '#55575a',
  foot: '#b9b4a8',
  steps: '#a5a094',
  mark: '#ecebe4',
  markYellow: '#e0a92a',
  zebra: '#f0efe8',
  park: '#5f8a43',
  lawn: '#6f9a4a',
  forest: '#3d6431',
  pitch: '#5d9446',
  parking: '#55575b',
  railBed: '#7a7166',
  rail: '#a8a9ad',
  sleeper: '#5a5249',
  water: '#3e6d78',
  construction: '#a8946f',
  shrine: '#c4b796',
  /** Section cut where tall buildings are clipped: a concrete slab, hatched in the shader. */
  cap: '#9a948a',
  deck: '#9d9b96',
  tree: ['#4c7535', '#5d8640', '#3f6a30', '#6a9147', '#e8bcc8', '#c9a632'],
  /** Mid-rise walls: off-white and beige tile, light and warm grey concrete, brown tile, pale pastels. */
  buildings: [
    '#e3dfd5', '#d9d3c5', '#cfc6b3', '#e8e2d2', '#c1bfb9', '#b0aca4', '#a39e95', '#8d7360', '#9c8068',
    '#7a6455', '#ded3c7', '#d8d0c0', '#cfd3d2', '#e2d6cc', '#d6dccf', '#d3d9df', '#e6dcbd', '#bdb5a5',
    '#94918b', '#6f6e6b', '#efebe2', '#c9b89c',
  ],
  /** High-rise curtain walls: dark blue-grey glass, a few pale concrete or silver towers. */
  /**
   * Facades that break up the beige: brick and terracotta tile, charcoal and black-glass fronts,
   * glossy white tile, and the pastel tiles of 80s mixed-use blocks. About a third of mid-rises.
   */
  facadeAccents: [
    '#8e5442', '#a3644c', '#7b4a3c', '#b8735a', '#3b3e44', '#2f3237', '#474b52', '#f3f1ea', '#f6f4ee',
    '#e8c6bd', '#cfe2d6', '#f0e0b0', '#c8d6e8', '#e3cde3', '#d7e8e8', '#5d6a78', '#9aa7ae',
  ],
  /** Shop awnings over the pavement. */
  awnings: ['#c8322f', '#2f7d4f', '#2a5a9c', '#e0892a', '#e9e4d6', '#7a2e4a', '#3b3d42', '#d9b23a', '#ff6fa8', '#38b8c8'],
  /** Interior floors seen through the cutaway: white tile, warm wood, grey carpet, tatami, terrazzo. */
  floors: ['#e9e6de', '#c99c6b', '#8e949b', '#cbbf8a', '#d8d2c4', '#b48a62', '#a7b0b6'],
  towers: ['#4b5763', '#56636e', '#3f4954', '#66727c', '#5a6670', '#b9bcbd', '#c6c4bd'],
  houses: ['#e9e5dc', '#ddd5c4', '#cfc8ba', '#d9d6cf', '#bfb6a6', '#e4dcc8', '#c7c9c6', '#a99a86', '#d6cfc0', '#efece5'],
  houseRoofs: ['#4c4f54', '#5a626d', '#6b5444', '#3f4245', '#73706a', '#56483e', '#5e6b73'],
  roofs: ['#8f8e8a', '#9a9893', '#82827f', '#a6a49e', '#8a8d8f', '#b0aea7', '#7d8a7c', '#9c9a94', '#8b8780'],
  shrineWall: '#b5452f',
  shrineRoof: '#5d8574',
  stationWall: '#b9b5ab',
  stationRoof: '#8e8c87',
  schoolWall: '#ddd6c4',
  /** Shop signs and neon: what the sign boards and vertical signs are lit with. */
  neon: ['#ff3fae', '#2ee6ff', '#ffe040', '#5cff6a', '#ff8a2a', '#a66bff'],
  signs: ['#f4f2ea', '#d8262c', '#f0c020', '#1f5fae', '#2e8b57', '#18181a', '#ea6a1e', '#ffffff', '#c41e6a', '#2aa7d8'],
  brass: '#e8b54a',
  skin: ['#f1d2b6', '#e8c3a2', '#dcb08c', '#cf9f7a', '#b98563', '#8d5f43'],
  hair: ['#17141a', '#211a18', '#2e221c', '#3b2a21', '#4e3a2c', '#7a5a3c', '#c9a874', '#9a8f86', '#b8506a'],
  shirts: [
    '#1c2233', '#f2f0ea', '#1a1a1c', '#8a8d93', '#c9bda6', '#3c5a80', '#5d6b4a', '#7d2a32', '#e7d9c0',
    '#2f3d5c', '#d8a6b4', '#c9a032', '#e8e4f0', '#4a4a4e', '#9fb8cc', '#b85c38', '#efc9d3', '#3f6e66',
  ],
  pants: ['#1a1b1f', '#2a3550', '#3d5a85', '#5a6e8c', '#55565a', '#c4b597', '#3b3a36', '#7a6a55', '#22252c'],
  carColors: [
    '#f2f2f0', '#f4f4f2', '#ecebe6', '#e9e9e7', '#b8bcc0', '#a9adb2', '#c3c6c8', '#17181b', '#1e2024', '#5c6066',
    '#6e7277', '#2a3348', '#7a1f24', '#2f4a3a', '#8c8c7e', '#3b5f8c', '#c8b896', '#9a3a2c',
  ],
  /** Kei cars come in pastels too (mint, cream, pink, sky), as well as the usual white and silver. */
  keiColors: ['#f4f4f2', '#ecebe6', '#c3c6c8', '#cfe8d8', '#f1e6c8', '#f2cfd6', '#c9def0', '#e9d2b4', '#a9c8b8', '#17181b'],
  /** Car details: number plates (white private, yellow kei, green taxi), andon roof sign, bumpers, chrome. */
  car: { plate: '#f2f4ee', plateKei: '#ffd84a', plateTaxi: '#4fb06a', andon: '#ffe7a0', trim: '#2c2e33', chrome: '#c9ced6' },
  taxi: ['#1d2438', '#1d2438', '#1d2438', '#141518', '#141518', '#e8c23a', '#3c7a52', '#e7e3d6'],
  police: { body: '#15161a', door: '#f4f4f2' },
  player: { shirt: '#ffe14a', pants: '#2f2a5a', hair: '#ff4fd8' },
  cop: { shirt: '#9fb7d8', pants: '#1f2840', hat: '#1b2236', vest: '#1f2840' },
  /** Kidotai riot police (4 stars): navy armour, helmets with a smoked visor, duralumin shields. */
  swat: { shirt: '#26314d', pants: '#1a2136', helmet: '#2e3a5c', visor: '#9ec4e8', shield: '#c9d2dc', stripe: '#e8eef8', van: '#22304e', vanStripe: '#e8eef8', grille: '#8a96a8' },
  /** The army (5 stars): olive drab, helmets and webbing; steam tanks and gunships. */
  army: { shirt: '#5d6b3a', pants: '#4a5530', helmet: '#56633a', webbing: '#3a4226', pack: '#6b7344', tank: '#5e6a3c', tankDark: '#3f4828', track: '#2a2b26', heli: '#56603a', heliDark: '#3a4228', roundel: '#d8262c' },
  /** Yakuza: black or charcoal suits, white shirts, sunglasses, gold. The boss wears white. */
  yakuza: {
    shirt: '#16171b', pants: '#16171b', hat: '#0e0e10',
    suits: ['#121316', '#16171b', '#1b1c21', '#24252b', '#1a1418'],
    shirts: ['#f4f4f0', '#f4f4f0', '#f4f4f0', '#7a1424', '#5a2a7a'],
    bossSuit: '#3a1018', bossShirt: '#f4f4f0',
    hair: ['#0e0e10', '#141214', '#1a1614'],
    gold: '#ffcc33', shades: '#050507', accent: '#ffcc33',
    car: '#0b0c0f', carTrim: '#d9b44a',
  },
  /** Bosozoku bikers: tokkofuku long coats (white or black), coloured pompadours, headbands. */
  biker: {
    shirt: '#f2f0ea', pants: '#1d1d3a', hat: '#ff4fd8',
    coatWhite: '#f4f2ec', coatBlack: '#121216', pantsWhite: '#e8e6e0',
    hair: ['#ff4fd8', '#a64bff', '#ffd23a', '#17141a', '#ff6a2a', '#38e0ff'],
    bands: ['#ff2a6a', '#ff4fd8', '#f4f2ec', '#ffd23a'],
    trim: '#ff4fd8', accent: '#ff4fd8',
    cars: ['#ff3fae', '#8a2be2', '#e0115f', '#19c3c9', '#ffd23a'], carStripe: '#ffffff',
  },
  /** Street clothes beyond shirts/pants (src/game/looks.ts). */
  suits: ['#1f2738', '#262d3d', '#3a3f4a', '#4a4e57', '#2b2f3a', '#56585e'],
  shirtFronts: ['#f4f4f0', '#f4f4f0', '#dde8f4', '#f0ece0'],
  skirts: ['#1a1a1c', '#2b3a5c', '#7d2a32', '#c9bda6', '#e8bcc8', '#5d6b4a', '#f2f0ea', '#3f3a5a'],
  coats: ['#c4a77a', '#a88a5c', '#1a1a1c', '#4a4a4e', '#7a6a55', '#2f3d5c', '#8a8d93', '#5a3a2a'],
  school: { sailorTop: '#1f2a4a', skirt: '#1f2a4a', collar: '#f4f4f2', scarf: '#d8262c', gakuran: '#121318' },
  greyHair: ['#c8c8c4', '#e2e0da', '#9a9894', '#b4b0a8'],
  cardigans: ['#9a8468', '#7a6a55', '#b8a98c', '#5a6e5a', '#8a5a4a', '#a8a4b8'],
  touristTees: ['#ff6a3a', '#3aa8ff', '#ffd23a', '#58d058', '#f2f0ea', '#e0115f', '#7a4bd8'],
  shorts: ['#c4b597', '#5a6e8c', '#7a6a55', '#2a3550'],
  harajuku: ['#ff7ad9', '#a6e8ff', '#fff27a', '#c7a6ff', '#ff4f9a', '#8affc1', '#ffffff', '#1a1a1c'],
  harajukuHair: ['#ff9ad8', '#c7a6ff', '#fff2a0', '#8ae8ff', '#17141a'],
  /** Secondary colours: ties, scarves, bags, headbands. */
  trim: ['#b0202e', '#1f5fae', '#2e8b57', '#c9a032', '#5a2a7a', '#18181a', '#7a4a2a', '#d8262c', '#3a3f4a', '#e8bcc8'],
  bags: ['#3a2a1e', '#18181a', '#6a4a2e', '#c9bda6', '#7d2a32', '#2a3550'],
} as const;

export const ui = {
  pink: '#ff7ad9',
  cyan: '#6af2ff',
  yellow: '#fff27a',
  mint: '#8affc1',
  lilac: '#c7a6ff',
  peach: '#ffb38a',
};

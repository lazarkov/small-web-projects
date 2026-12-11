/** The title screen's pixel aliens (an arcade score table, for old times' sake). */
export type InvaderKind = 'skitter' | 'hornet' | 'brute' | 'diver' | 'warden' | 'splitter';

/**
 * Pixel art drawn for this game, for the arcade-style screens: little
 * pictures of the alien classes on the title's table.
 */

type Bitmap = string[];

export const INVADER_ART: Record<InvaderKind, [Bitmap, Bitmap]> = {
  skitter: [
    [
      '.....#.....',
      '...#####...',
      '..##...##..',
      '.##..#..##.',
      '###.###.###',
      '.##..#..##.',
      '..##...##..',
      '.#.#####.#.',
    ],
    [
      '.....#.....',
      '...#####...',
      '..##...##..',
      '.##.#.#.##.',
      '###..#..###',
      '.##.#.#.##.',
      '..##...##..',
      '#..#####..#',
    ],
  ],
  hornet: [
    [
      '#.........#',
      '##.......##',
      '.##.###.##.',
      '..#######..',
      '...##.##...',
      '....###....',
      '.....#.....',
      '....#.#....',
    ],
    [
      '.#.......#.',
      '.##.....##.',
      '##.#####.##',
      '..#######..',
      '...##.##...',
      '....###....',
      '.....#.....',
      '.....#.....',
    ],
  ],
  brute: [
    [
      '...#####...',
      '..#######..',
      '.##.....##.',
      '.#########.',
      '###########',
      '###.###.###',
      '.#.#...#.#.',
      '#.#.....#.#',
    ],
    [
      '...#####...',
      '..#######..',
      '.##.....##.',
      '.#########.',
      '###########',
      '###.###.###',
      '.#.#...#.#.',
      '.#.#...#.#.',
    ],
  ],
  diver: [
    [
      '.#.......#.',
      '.##.....##.',
      '.###...###.',
      '..#######..',
      '..##.#.##..',
      '...#####...',
      '....###....',
      '.....#.....',
    ],
    [
      '#.........#',
      '.##.....##.',
      '..##...##..',
      '..#######..',
      '..#.###.#..',
      '...#####...',
      '....###....',
      '.....#.....',
    ],
  ],
  warden: [
    [
      '.#...#...#.',
      '..#.###.#..',
      '.#########.',
      '.##.#.#.##.',
      '.#########.',
      '...#...#...',
      '..#.....#..',
      '.#.......#.',
    ],
    [
      '#....#....#',
      '.#..###..#.',
      '.#########.',
      '.##.#.#.##.',
      '.#########.',
      '...#...#...',
      '...#...#...',
      '..#.....#..',
    ],
  ],
  splitter: [
    [
      '.###...###.',
      '#.#.#.#.#.#',
      '#####.#####',
      '.###...###.',
      '..#.....#..',
      '.#.#...#.#.',
      '#.......#..',
      '...........',
    ],
    [
      '.###...###.',
      '#.#.#.#.#.#',
      '#####.#####',
      '.###...###.',
      '..#.....#..',
      '..#.#.#.#..',
      '..#.....#..',
      '...........',
    ],
  ],
};

export const SCOUT_ART: Bitmap = [
  '......####......',
  '...##########...',
  '.##.##.##.##.##.',
  '################',
  '..###......###..',
  '...#........#...',
];

export const SHIP_ART: Bitmap = [
  '......#......',
  '.....###.....',
  '.....###.....',
  '..#..###..#..',
  '..#########..',
  '.###########.',
  '#############',
  '##.##...##.##',
];

export const DRONE_ART: Bitmap = ['..#..', '.###.', '#####', '#.#.#'];

export const TURRET_ART: Bitmap = ['..#..', '..#..', '.###.', '#####', '#####'];

/** The bunker's footprint, seen from above (rows run from far to near). */
export const BUNKER_ART: Bitmap = [
  '...######...',
  '..########..',
  '.##########.',
  '############',
  '############',
  '############',
  '####....####',
  '###......###',
];

export const INVADER_COLOR: Record<InvaderKind, number> = {
  skitter: 0xffffff,
  hornet: 0xffe066,
  brute: 0xff6ad5,
  diver: 0xff7a3d,
  warden: 0x66ccff,
  splitter: 0xb388ff,
};

/** A sprite as a crisp pixel picture for the screens (a data URL). */
export function pixelImage(art: Bitmap, color: string, scale = 4): string {
  const c = document.createElement('canvas');
  c.width = art[0].length * scale;
  c.height = art.length * scale;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  art.forEach((row, r) => [...row].forEach((ch, x) => ch === '#' && g.fillRect(x * scale, r * scale, scale, scale)));
  return c.toDataURL();
}

export const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

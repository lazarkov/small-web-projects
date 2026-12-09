import { TEX_H, TEX_W } from '../texture';

/**
 * Where the fronts actually ran: a country is coloured whole by its side,
 * but the war cut through countries - the Germans held Ukraine, Belarus and
 * western Russia for years, Japan held eastern China, and after Italy
 * changed sides the Germans held its north. These lines, read between their
 * dated positions, paint the ground each side really held on top.
 *
 * Positions are approximate, from the campaigns' maps (to the nearest few
 * tens of kilometres): good for the picture, not for a battle's detail.
 */

type YMD = [number, number, number];
type Pt = [number, number]; // lon, lat
const at = (d: YMD) => d[0] + ((d[1] - 1) * 30.44 + d[2] - 1) / 365.25;

/** A line through its dates (every key the same number of points, north to south or west to east). */
function lineAt(keys: [YMD, Pt[]][], m: number): Pt[] | null {
  if (m < at(keys[0][0]) || m > at(keys[keys.length - 1][0])) return null;
  for (let i = 1; i < keys.length; i++) {
    const a = at(keys[i - 1][0]);
    const b = at(keys[i][0]);
    if (m <= b) {
      const u = (m - a) / (b - a || 1);
      return keys[i - 1][1].map((p, k) => [p[0] + (keys[i][1][k][0] - p[0]) * u, p[1] + (keys[i][1][k][1] - p[1]) * u]);
    }
  }
  return null;
}

/** The latest shape on or before a moment, until `until`. */
function shapeAt(keys: [YMD, Pt[][]][], until: YMD, m: number): Pt[][] | null {
  if (m < at(keys[0][0]) || m >= at(until)) return null;
  let s = keys[0][1];
  for (const [d, shapes] of keys) if (m >= at(d)) s = shapes;
  return s;
}

// ------------------------------------------------------------ the Eastern Front
// Fifteen points, north to south: the Arctic, Karelia, the Svir, Leningrad,
// the Volkhov, Demyansk, Rzhev, Moscow's approaches, Orel, Kursk-Voronezh,
// Kharkov-the Don, the Donbas-Stalingrad, the Caucasus, its mountains, the sea.
const EAST: [YMD, Pt[]][] = [
  [[1941, 6, 22], [[32, 69.7], [30.5, 65], [30, 62], [29, 60.6], [27.8, 58], [28, 56], [26.5, 54.5], [26.5, 53.5], [26.7, 52], [26.6, 50.5], [26.6, 49], [27.3, 48.4], [29, 46.6], [30, 45.8], [30.5, 45.5]]],
  [[1941, 9, 15], [[32, 69.7], [32.5, 63], [33.5, 61.2], [30.3, 59.85], [31.8, 58.6], [32.5, 57.2], [32.6, 55.6], [33.5, 54.6], [33.8, 52.8], [34.5, 51.2], [34.0, 49.8], [35.0, 48.2], [34.8, 47.3], [35.5, 46.5], [34.0, 45.6]]],
  [[1941, 12, 5], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [32.5, 59.3], [33, 57.2], [35.9, 56.9], [36.8, 55.9], [37.6, 54], [37, 51.3], [37.5, 49.8], [38.6, 48.1], [39, 47.25], [38, 46.2], [37, 44.6]]],
  [[1942, 5, 1], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [32.5, 57.0], [34.3, 56.3], [34.8, 55.0], [36, 53.5], [36.5, 51.3], [37, 49.5], [38.8, 47.6], [38.9, 47.2], [38, 46.2], [37, 44.6]]],
  [[1942, 11, 19], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [32.5, 57.0], [34.3, 56.3], [34.8, 55.0], [36.3, 52.8], [39.2, 51.7], [42, 49.5], [44.5, 48.7], [44.5, 46], [43.6, 43.5], [39.1, 44.1]]],
  [[1943, 3, 20], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [31, 56.5], [32.5, 55.5], [34, 54.6], [35.6, 53.2], [35, 51.8], [36.6, 50.3], [38.8, 47.6], [38.6, 46.9], [37.6, 45.2], [37.6, 44.6]]],
  [[1943, 7, 5], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [31, 56.5], [32.5, 55.5], [34, 54.6], [35.6, 53.2], [35, 51.8], [36.6, 50.3], [38.8, 47.6], [38.6, 46.9], [37.6, 45.2], [37.6, 44.6]]],
  [[1943, 10, 15], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [30.5, 56.2], [31, 55], [31.2, 54], [31, 52.5], [30.6, 51], [31.5, 49.6], [35, 47.8], [34.5, 47], [35, 46.2], [36.8, 45]]],
  [[1943, 12, 31], [[32, 69.7], [33.5, 63.5], [34.5, 61], [30.3, 59.85], [31.8, 58.6], [30, 56], [30.5, 55.2], [31, 54], [30.4, 52.2], [28.8, 51.2], [29.5, 50], [33, 48], [33.5, 46.7], [34, 46.2], [36.8, 45]]],
  [[1944, 6, 22], [[32, 69.7], [33.5, 63.5], [34.5, 61], [28, 59.4], [28.3, 57.8], [29, 56], [30.3, 55.2], [30.5, 54], [29, 52.5], [25, 51], [25.5, 48.8], [27, 47.3], [29.5, 46.5], [30, 46.2], [30.5, 45.7]]],
  [[1944, 8, 30], [[32, 69.7], [31, 63.5], [31.5, 61.5], [28, 59.4], [27, 57.8], [25, 56.6], [23.3, 55.2], [22.6, 54.3], [21.3, 52.3], [21.7, 50.6], [22.5, 49.2], [24.5, 46.6], [26, 45], [27.5, 44.3], [28.5, 43.8]]],
  [[1944, 10, 20], [[32, 69.7], [31, 63.5], [31.5, 61.5], [23.5, 58.6], [22, 57], [22.5, 56.5], [22, 55], [22.5, 54.3], [21.3, 52.3], [21.7, 50.6], [22, 49], [21.5, 47.5], [20.5, 45.5], [20.4, 44.8], [21, 42]]],
  [[1945, 1, 31], [[32, 69.7], [31, 63.5], [31.5, 61.5], [21.5, 58], [21.5, 57], [22, 56.6], [20.5, 54.7], [19, 54.3], [16, 53], [14.6, 52.5], [16, 51], [18.5, 49.5], [19, 47.5], [18, 46], [18.5, 45]]],
  [[1945, 4, 16], [[32, 69.7], [31, 63.5], [31.5, 61.5], [21.5, 58], [21.5, 57], [22, 56.6], [19.9, 54.6], [18, 54.8], [14.5, 53.5], [14.6, 52.5], [15, 51], [17.5, 49.3], [16.4, 48.2], [16.5, 46.5], [17.5, 45.5]]],
  [[1945, 5, 8], [[32, 69.7], [31, 63.5], [31.5, 61.5], [21.5, 58], [21.5, 57], [22, 56.6], [19.9, 54.6], [12, 54.2], [12, 53.8], [12.4, 52.5], [13.5, 51], [15, 49.8], [14.3, 48.3], [15.5, 46.8], [16, 45.8]]],
];

/** The Soviet Union's western border in the 1938 snapshot, north to south, and everything east of it. */
const SOVIET_EAST: Pt[] = [
  [30, 69.6], [29.6, 67.5], [30, 64], [31.5, 62.9], [29, 61.2], [29.6, 60.2], [28, 59.4], [27.6, 57.5], [28.2, 56.1],
  [27, 54.5], [26.5, 53.5], [26.7, 52], [27, 51.5], [26.6, 50.4], [26.6, 49], [27.5, 48.5], [28.5, 48.1], [29.5, 46.6], [30.2, 46.1], [30.3, 45.8],
  [30.3, 40], [75, 40], [75, 76], [30, 76],
];

// ------------------------------------------------------------ Italy, after it changed sides
// West to east across the peninsula: German-held north of the line.
const ITALY: [YMD, Pt[]][] = [
  [[1943, 9, 9], [[14.7, 40.6], [15.8, 40.8], [17.5, 40.6]]],
  [[1943, 10, 15], [[14, 41.1], [14.6, 41.6], [15, 42]]],
  [[1944, 1, 15], [[13.6, 41.25], [13.9, 41.5], [14.5, 42.2]]],
  [[1944, 5, 11], [[13.6, 41.25], [13.9, 41.5], [14.5, 42.2]]],
  [[1944, 6, 10], [[12, 42.2], [13, 42.8], [14.2, 42.5]]],
  [[1944, 8, 25], [[10.2, 43.9], [11.3, 44], [12.6, 44]]],
  [[1944, 12, 31], [[10.3, 44], [11.5, 44.2], [12.2, 44.4]]],
  [[1945, 4, 9], [[10.3, 44], [11.5, 44.2], [12.2, 44.4]]],
  [[1945, 4, 25], [[9, 45.6], [11.5, 45.6], [12.6, 45.6]]],
];
/** The Adriatic's middle, Otranto to Trieste: Italy on one side, Yugoslavia's coast on the other. */
const adriaticLon = (lat: number) => 18.6 - ((lat - 40) / 5.6) * 4.7;
function italyNorthOf(line: Pt[]): Pt[] {
  const e = line[line.length - 1];
  return [...line, [adriaticLon(e[1]), e[1]], [13.9, 45.6], [13.9, 47.5], [7, 47.5], [7, 47], [7.04, 45.92], [6.63, 45.12], [6.98, 44.25], [7.53, 43.78]];
}

// ------------------------------------------------------------ the Western Front, 1944-45
// North to south, the Channel or North Sea to the Alps: Allied-held west of the line.
const WEST: [YMD, Pt[]][] = [
  [[1944, 9, 15], [[4, 51.8], [5.5, 51.2], [5.8, 50.8], [6.1, 50.2], [6.2, 49.5], [6.2, 48.7], [6.8, 47.8], [7, 47.4], [7, 47]]],
  [[1945, 2, 1], [[4.5, 51.8], [5.9, 51.7], [6, 51.1], [6.3, 50.6], [6.3, 50], [6.6, 49.4], [7.4, 49.1], [7.8, 48.6], [7.6, 47.6]]],
  [[1945, 3, 25], [[6, 52], [6.4, 51.8], [6.9, 51.2], [7.1, 50.7], [7.6, 50.3], [8.3, 50], [8.4, 49], [7.9, 48.2], [7.6, 47.6]]],
  [[1945, 4, 25], [[7, 53.3], [9.5, 53.3], [10.8, 52.3], [12, 51.5], [12.3, 50.5], [11.5, 49.5], [12.5, 48.7], [11.5, 47.6], [10, 47.3]]],
  [[1945, 5, 8], [[11, 54], [11.6, 53.3], [12, 52.5], [12.6, 51.4], [12.9, 50.5], [13.5, 49.4], [13.6, 48.6], [12.5, 47.6], [10.5, 47.3]]],
];
/** Normandy, until France is liberated and coloured whole. */
const NORMANDY: [YMD, Pt[][]][] = [
  [[1944, 6, 6], [[[-1.3, 49.45], [-1.15, 49.35], [-0.6, 49.25], [-0.2, 49.25], [-0.2, 49.4], [-1.3, 49.5]]]],
  [[1944, 6, 20], [[[-1.6, 49.7], [-1.6, 49.4], [-1.2, 49.25], [-0.6, 49.15], [-0.2, 49.15], [-0.15, 49.35], [-1.3, 49.75]]]],
  [[1944, 7, 25], [[[-1.9, 49.7], [-1.6, 49.15], [-1, 49.05], [-0.4, 49.1], [-0.1, 49.15], [0.1, 49.4], [-1, 49.4], [-1.3, 49.8]]]],
  [[1944, 8, 15], [[[-4.8, 48.4], [-4.5, 47.8], [-2.5, 47.3], [-1.5, 47.3], [0.2, 47.9], [0.2, 48.6], [-0.1, 49], [0.2, 49.3], [-1.3, 49.8], [-1.9, 49.7], [-3, 48.8]]]],
];

// ------------------------------------------------------------ China
const NORTH_CHINA_1937: Pt[] = [
  [110, 41], [111.5, 40.5], [112.5, 37.8], [113.5, 36.5], [115, 36], [116.5, 35], [117.5, 34.2], [118.5, 33], [118.6, 31.8], [118, 30.8], [119.5, 30.3],
  [121.9, 30.8], [121, 32.5], [120.3, 34.3], [119.3, 35], [120.8, 36.4], [122.6, 37.4], [119, 37.4], [118.5, 38.5], [119.6, 39.9], [119.7, 42.2], [115, 42.2], [112, 42],
];
const CHINA_1938: Pt[] = [
  [110, 41], [111, 40], [111.3, 37.8], [110.8, 35.8], [111.5, 34.8], [113.5, 34.9], [114.5, 33.5], [114.5, 32], [113.6, 31.2], [113.2, 30.4], [114, 29.8], [116, 29.6],
  [117.6, 30.2], [118.6, 30], [119.8, 30], [121.9, 30], [121, 32.5], [120.3, 34.3], [119.3, 35], [120.8, 36.4], [122.6, 37.4], [119, 37.4], [118.5, 38.5], [119.6, 39.9], [119.7, 42.2], [115, 42.2], [112, 42],
];
const CHINA_1944: Pt[] = [
  [110, 41], [111, 40], [111.3, 37.8], [110.8, 35.8], [111.5, 34.8], [113.5, 34.9], [114.5, 33.5], [114.5, 32], [113.6, 31.2], [112.2, 30.3], [112, 28.6], [111.5, 27],
  [110.6, 25.8], [109.5, 25], [108.5, 24.2], [107.6, 23], [106.8, 22], [108, 21.6], [109.5, 22], [110.5, 23.5], [111.8, 24.4], [113, 24.8], [113.5, 26.5], [114, 28], [115.5, 29], [116, 29.6],
  [117.6, 30.2], [118.6, 30], [119.8, 30], [121.9, 30], [121, 32.5], [120.3, 34.3], [119.3, 35], [120.8, 36.4], [122.6, 37.4], [119, 37.4], [118.5, 38.5], [119.6, 39.9], [119.7, 42.2], [115, 42.2], [112, 42],
];
const CANTON: Pt[] = [[112.7, 23.7], [114.5, 23.6], [114.4, 22.6], [113.6, 22.2], [112.9, 22.3]];
const HAINAN: Pt[] = [[108.6, 19], [110, 20.1], [111, 19.6], [110, 18.2], [109, 18.4]];
const CHINA: [YMD, Pt[][]][] = [
  [[1937, 12, 13], [NORTH_CHINA_1937]],
  [[1938, 10, 27], [CHINA_1938, CANTON]],
  [[1939, 2, 10], [CHINA_1938, CANTON, HAINAN]],
  [[1944, 12, 10], [CHINA_1944, CANTON, HAINAN]],
];

// ------------------------------------------------------------ drawing

const xy = ([lon, lat]: Pt): [number, number] => [((lon + 180) / 360) * TEX_W, ((90 - lat) / 180) * TEX_H];
function trace(ctx: CanvasRenderingContext2D, pts: Pt[], close = true): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(...xy(p)) : ctx.moveTo(...xy(p))));
  if (close) ctx.closePath();
}
/** Recolour what is already painted inside a shape (the sea stays clear), keeping its transparency. */
function recolour(ctx: CanvasRenderingContext2D, shape: Pt[], color: string, clip?: Pt[]): void {
  ctx.save();
  if (clip) {
    trace(ctx, clip);
    ctx.clip();
  }
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = color;
  trace(ctx, shape);
  ctx.fill();
  ctx.restore();
}
/** The front itself: a thin bright line over the land. */
function frontLine(ctx: CanvasRenderingContext2D, line: Pt[]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = '#fff2c4';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  trace(ctx, line, false);
  ctx.stroke();
  ctx.restore();
}

/** Is any front line in play at a moment (so the map must repaint as it moves)? */
export function linesActive(m: number): boolean {
  return !!(lineAt(EAST, m) || lineAt(ITALY, m) || lineAt(WEST, m) || shapeAt(NORMANDY, [1944, 8, 25], m) || shapeAt(CHINA, [1945, 8, 15], m));
}

/** Paint the ground each side truly held over the country colours. */
export function drawLines(canvas: HTMLCanvasElement, m: number, color: { allied: string; axis: string }): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const east = lineAt(EAST, m);
  if (east) {
    const s = east[east.length - 1];
    const n = east[0];
    // East of the line, the Red Army's ground (Poland, Prussia, Hungary as it advances)...
    recolour(ctx, [...east, [s[0], 40], [75, 40], [75, 76], [n[0], 76]], color.allied);
    // ...and west of it, inside the Soviet Union, the Axis's.
    recolour(ctx, [...east, [s[0], 40], [5, 40], [5, 76], [n[0], 76]], color.axis, SOVIET_EAST);
    frontLine(ctx, east);
  }
  const italy = lineAt(ITALY, m);
  if (italy) {
    recolour(ctx, italyNorthOf(italy), color.axis);
    frontLine(ctx, italy);
  }
  const west = lineAt(WEST, m);
  if (west) {
    const s = west[west.length - 1];
    const n = west[0];
    recolour(ctx, [...west, [s[0], 46.8], [-5, 46.8], [-5, 54.5], [n[0], 54.5]], color.allied);
    frontLine(ctx, west);
  }
  for (const shape of shapeAt(NORMANDY, [1944, 8, 25], m) ?? []) recolour(ctx, shape, color.allied);
  for (const shape of shapeAt(CHINA, [1945, 8, 15], m) ?? []) recolour(ctx, shape, color.axis);
}

import type { Globe } from '../globe';
import { geoBounds } from 'd3-geo';

import { TEX_H, TEX_W, type SurfacePainter } from '../texture';
import { drawLines } from './ww2-lines';

/**
 * World War II's two sides on the globe: the Allies in blue, the Axis and
 * the lands it held in red - by date, as countries were invaded, occupied,
 * liberated or changed sides - and the armies facing each other on the main
 * fronts, with their strengths.
 *
 * The border snapshots behind the globe are for 1938 and 1945, so a country
 * is coloured whole: occupied France is red from June 1940 to August 1944,
 * though Vichy governed the south until November 1942. Figures for armies
 * are approximate, from the campaigns' commonly cited strengths.
 */

export type Side = 'allied' | 'axis';
export const SIDE_COLOR: Record<Side, string> = { allied: '#4f9bff', axis: '#d8444a' };

type YMD = [number, number, number];
const at = (y: number, m: number, d: number) => y + ((m - 1) * 30.44 + d - 1) / 365.25;
const t = (d: YMD) => at(d[0], d[1], d[2]);

/** [from, to, side]: the stretches of a country's war. */
type Spell = [YMD, YMD, Side];
const END: YMD = [1946, 1, 1];

const ALLY_FROM_39: Spell[] = [[[1939, 9, 3], END, 'allied']];
const BRITISH = ALLY_FROM_39;

/** By the snapshot's name for the state (normalised to lower case). */
const SPELLS: Record<string, Spell[]> = {
  // The Axis.
  germany: [[[1939, 9, 1], [1945, 5, 8], 'axis']],
  italy: [[[1940, 6, 10], [1943, 9, 8], 'axis'], [[1943, 10, 13], END, 'allied']],
  'empire of japan': [[[1937, 7, 7], [1945, 9, 2], 'axis']],
  hungary: [[[1940, 11, 20], [1945, 4, 4], 'axis']],
  romania: [[[1940, 11, 23], [1944, 8, 23], 'axis'], [[1944, 8, 23], END, 'allied']],
  bulgaria: [[[1941, 3, 1], [1944, 9, 8], 'axis'], [[1944, 9, 8], END, 'allied']],
  finland: [[[1941, 6, 25], [1944, 9, 19], 'axis']],
  siam: [[[1942, 1, 25], [1945, 8, 16], 'axis']],
  thailand: [[[1942, 1, 25], [1945, 8, 16], 'axis']],
  manchuria: [[[1937, 7, 7], [1945, 8, 20], 'axis']],
  libya: [[[1940, 6, 10], [1943, 2, 1], 'axis']],
  'eritrea (italy)': [[[1940, 6, 10], [1941, 11, 27], 'axis']],
  'ethiopia (italy)': [[[1940, 6, 10], [1941, 5, 5], 'axis'], [[1941, 5, 5], END, 'allied']],
  'italian somaliland': [[[1940, 6, 10], [1941, 2, 26], 'axis']],
  albania: [[[1939, 4, 7], [1944, 11, 29], 'axis']],
  // Occupied by the Axis, and the Allies before and after.
  czechoslovakia: [[[1939, 3, 15], [1945, 5, 8], 'axis']],
  poland: [[[1939, 9, 1], [1939, 10, 6], 'allied'], [[1939, 10, 6], [1945, 1, 17], 'axis'], [[1945, 1, 17], END, 'allied']],
  france: [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1944, 8, 25], 'axis'], [[1944, 8, 25], END, 'allied']],
  denmark: [[[1940, 4, 9], [1945, 5, 5], 'axis'], [[1945, 5, 5], END, 'allied']],
  norway: [[[1940, 4, 9], [1940, 6, 10], 'allied'], [[1940, 6, 10], [1945, 5, 8], 'axis'], [[1945, 5, 8], END, 'allied']],
  netherlands: [[[1940, 5, 10], [1940, 5, 15], 'allied'], [[1940, 5, 15], [1945, 5, 5], 'axis'], [[1945, 5, 5], END, 'allied']],
  belgium: [[[1940, 5, 10], [1940, 5, 28], 'allied'], [[1940, 5, 28], [1944, 9, 4], 'axis'], [[1944, 9, 4], END, 'allied']],
  luxembourg: [[[1940, 5, 10], [1944, 9, 10], 'axis'], [[1944, 9, 10], END, 'allied']],
  greece: [[[1940, 10, 28], [1941, 4, 30], 'allied'], [[1941, 4, 30], [1944, 10, 12], 'axis'], [[1944, 10, 12], END, 'allied']],
  yugoslavia: [[[1941, 4, 6], [1941, 4, 17], 'allied'], [[1941, 4, 17], [1944, 10, 20], 'axis'], [[1944, 10, 20], END, 'allied']],
  estonia: [[[1941, 7, 7], [1944, 9, 22], 'axis'], [[1944, 9, 22], END, 'allied']],
  latvia: [[[1941, 7, 10], [1944, 10, 13], 'axis'], [[1944, 10, 13], END, 'allied']],
  lithuania: [[[1941, 6, 24], [1944, 7, 13], 'axis'], [[1944, 7, 13], END, 'allied']],
  'french indo-china': [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  'cochin china': [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  cambodia: [[[1941, 7, 29], [1945, 8, 15], 'axis']],
  laos: [[[1941, 7, 29], [1945, 8, 15], 'axis']],
  'dutch east indies': [[[1941, 12, 8], [1942, 3, 8], 'allied'], [[1942, 3, 8], [1945, 8, 15], 'axis']],
  malaysia: [[[1939, 9, 3], [1942, 2, 15], 'allied'], [[1942, 2, 15], [1945, 9, 12], 'axis'], [[1945, 9, 12], END, 'allied']],
  philippines: [[[1941, 12, 8], [1942, 5, 6], 'allied'], [[1942, 5, 6], [1945, 3, 3], 'axis'], [[1945, 3, 3], END, 'allied']],
  'hong kong': [[[1939, 9, 3], [1941, 12, 25], 'allied'], [[1941, 12, 25], [1945, 8, 30], 'axis'], [[1945, 8, 30], END, 'allied']],
  burma: [[[1942, 5, 20], [1945, 5, 3], 'axis'], [[1945, 5, 3], END, 'allied']],
  // The Allies.
  'united kingdom': BRITISH,
  'british raj': BRITISH,
  india: BRITISH,
  canada: [[[1939, 9, 10], END, 'allied']],
  australia: ALLY_FROM_39,
  'new zealand': ALLY_FROM_39,
  'union of south africa': [[[1939, 9, 6], END, 'allied']],
  'south africa': [[[1939, 9, 6], END, 'allied']],
  'dominion of newfoundland': ALLY_FROM_39,
  ussr: [[[1941, 6, 22], END, 'allied']],
  'united states': [[[1941, 12, 8], END, 'allied']],
  'chinese warlords': [[[1937, 7, 7], END, 'allied']],
  china: [[[1937, 7, 7], END, 'allied']],
  mongolia: [[[1939, 5, 11], END, 'allied']],
  mexico: [[[1942, 5, 22], END, 'allied']],
  brazil: [[[1942, 8, 22], END, 'allied']],
  iran: [[[1941, 8, 25], END, 'allied']],
  ethiopia: [[[1941, 5, 5], END, 'allied']],
  'mandatory palestine (gb)': BRITISH,
  'mesopotamia (gb)': BRITISH,
  ceylon: BRITISH,
  kenya: BRITISH,
  nigeria: BRITISH,
  'gold coast': BRITISH,
  'british somaliland': [[[1939, 9, 3], [1940, 8, 19], 'allied'], [[1940, 8, 19], [1941, 3, 16], 'axis'], [[1941, 3, 16], END, 'allied']],
  sudan: BRITISH,
  'southern rhodesia': BRITISH,
  'northern rhodesia': BRITISH,
  'papua new guinea': [[[1939, 9, 3], END, 'allied']],
  'puerto rico': [[[1941, 12, 8], END, 'allied']],
  guam: [[[1941, 12, 8], [1941, 12, 10], 'allied'], [[1941, 12, 10], [1944, 8, 10], 'axis'], [[1944, 8, 10], END, 'allied']],
  egypt: [[[1940, 6, 10], END, 'allied']],
  'mesopotamia': [[[1941, 5, 31], END, 'allied']],
  iraq: [[[1941, 5, 31], END, 'allied']],
  // Vichy France's empire: with the Axis until the Allies (or the Free French) took it.
  'syria (france)': [[[1940, 6, 22], [1941, 7, 14], 'axis'], [[1941, 7, 14], END, 'allied']],
  'algeria (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 10], 'axis'], [[1942, 11, 10], END, 'allied']],
  'morocco (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 10], 'axis'], [[1942, 11, 10], END, 'allied']],
  tunisia: [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1943, 5, 13], 'axis'], [[1943, 5, 13], END, 'allied']],
  'french west africa': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 23], 'axis'], [[1942, 11, 23], END, 'allied']],
  'french equatorial africa': [[[1939, 9, 3], END, 'allied']],
  'french cameroons': [[[1939, 9, 3], END, 'allied']],
  'madagascar (france)': [[[1939, 9, 3], [1940, 6, 22], 'allied'], [[1940, 6, 22], [1942, 11, 6], 'axis'], [[1942, 11, 6], END, 'allied']],
  // Names in the 1945 snapshot.
  japan: [[[1937, 7, 7], [1945, 9, 2], 'axis']],
  korea: [[[1937, 7, 7], [1945, 8, 15], 'axis']],
  taiwan: [[[1937, 7, 7], [1945, 8, 15], 'axis']],
  indonesia: [[[1942, 3, 8], [1945, 8, 15], 'axis']],
  tonkin: [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  annam: [[[1940, 9, 22], [1945, 8, 15], 'axis']],
  austria: [[[1938, 3, 12], [1945, 5, 8], 'axis']],
  'sri lanka': BRITISH,
  pakistan: BRITISH,
  bangladesh: BRITISH,
};

/** Which side a state was on at a moment (fractional year), if either. */
export function sideOf(name: string, moment: number): Side | null {
  const key = name.trim().toLowerCase();
  // "Germany (Soviet)", "Korea (USA)": the 1945 snapshot's occupation zones, read as the country.
  const spells = SPELLS[key] ?? SPELLS[key.replace(/\s*\(.*\)$/, '')];
  if (!spells) return null;
  for (const [from, to, side] of spells) if (moment >= t(from) && moment < t(to)) return side;
  return null;
}

/** Each power in the side panel's lists, by side (the Soviet Union counted with the Allies throughout). */
export const POWER_SIDE: Record<string, Side> = {
  'British Empire': 'allied', 'United Kingdom': 'allied', 'Soviet Union': 'allied', 'United States': 'allied',
  'Free China': 'allied', China: 'allied', Poland: 'allied', France: 'allied',
  'Empire of Japan': 'axis', Japan: 'axis', 'Nazi Germany': 'axis', Germany: 'axis', 'Fascist Italy': 'axis', Italy: 'axis',
};

const ALPHA = 0.7;

/** Paint the globe by side at a moment. */
export function paintSides(painter: SurfacePainter, globe: Globe, moment: number): void {
  painter.paint({
    ownerOf: (id) => stateSide(painter, id, moment),
    colorFor: (owner) => SIDE_COLOR[owner as Side] ?? null,
    alphaFor: () => ALPHA,
    hatchFor: () => false,
    noDataAlpha: 0,
  });
  drawLines(painter.canvas, moment, SIDE_COLOR);
  // The fronts recolour across borders: draw them, and the coasts that tell land from sea, again on top.
  painter.restrokeBorders(1.4, 0.55);
  globe.refreshSurface();
}

function stateSide(painter: SurfacePainter, id: string, moment: number): Side | null {
  const info = painter.stateInfo(id);
  if (!info) return null;
  return sideOf(info.n, moment) ?? (info.p ? sideOf(info.p, moment) : null);
}

/**
 * Where a country's change of side spread from - the invasion's first
 * ground, or the liberators' - by "name|new side". Without one, the change
 * grows out from the country's middle.
 */
const ORIGIN: Record<string, [number, number]> = {
  'poland|axis': [16.5, 52.5], 'france|axis': [5.5, 49.8], 'france|allied': [-0.6, 49.3],
  'belgium|axis': [6.1, 50.4], 'belgium|allied': [3, 50.7], 'netherlands|axis': [6.6, 52], 'netherlands|allied': [5.5, 51.4],
  'luxembourg|axis': [6.4, 49.8], 'denmark|axis': [9.4, 54.8], 'norway|axis': [10.7, 59.9], 'norway|allied': [10.7, 59.9],
  'greece|axis': [22.5, 41.3], 'greece|allied': [23.7, 38], 'yugoslavia|axis': [15.5, 46.3], 'yugoslavia|allied': [22.5, 44.2],
  'czechoslovakia|axis': [14.4, 50.1], 'albania|axis': [19.5, 41.3],
  'estonia|axis': [26, 57.6], 'latvia|axis': [22, 56.3], 'lithuania|axis': [22, 55], 'estonia|allied': [28, 59.4], 'latvia|allied': [27.5, 56.5], 'lithuania|allied': [26.5, 54.7],
  'italy|allied': [15.8, 38.2], 'romania|allied': [27.6, 47.2], 'bulgaria|allied': [27.9, 43.9],
  'philippines|axis': [120.5, 17], 'philippines|allied': [125, 11.2], 'malaysia|axis': [101.5, 6.5], 'malaysia|allied': [103.8, 1.3],
  'dutch east indies|axis': [117, 3], 'indonesia|axis': [117, 3], 'burma|axis': [98.5, 13], 'burma|allied': [94, 24],
  'hong kong|axis': [114.1, 22.5], 'french indo-china|axis': [106, 22.5], 'guam|axis': [144.8, 13.5],
  'libya|axis': [25, 31.6], 'tunisia|allied': [8.5, 36], 'algeria (france)|allied': [3, 36.7], 'morocco (france)|allied': [-7.6, 33.6],
  'ethiopia (italy)|allied': [36, 3.5], 'british somaliland|axis': [43.5, 10], 'syria (france)|allied': [35.5, 33],
};

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const TWEEN = 1800; // ms for the map to travel from one moment to the next
const SPREAD = 1700; // ms for a country's new colour to spread across it

interface Spread {
  ids: string[];
  /** The colour it had: kept outside the growing circle. */
  old: Side | null;
  cx: number;
  cy: number;
  r: number;
  t0: number;
}

/**
 * The war map, animated: moving from one moment to another it travels
 * through the days in between, so the fronts sweep across the land; a
 * country that changes side is taken over from where the change came - the
 * new colour spreading, the old one shrinking away - rather than at once.
 */
export class WarMap {
  private shown = Number.NaN;
  private from = Number.NaN;
  private target = Number.NaN;
  private t0 = 0;
  private raf = 0;
  /** Each state's side as last drawn, by name; and its polygons. */
  private sides = new Map<string, Side | null>();
  private ids = new Map<string, string[]>();
  private spreads = new Map<string, Spread>();
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(
    private readonly painter: SurfacePainter,
    private readonly globe: Globe,
    private readonly onMoment: (m: number) => void
  ) {}

  /** New border polygons: start over, drawn at once. */
  bordersChanged(): void {
    this.ids.clear();
    for (const id of this.painter.regionIds()) {
      const n = this.painter.stateInfo(id)?.n;
      if (!n) continue;
      const list = this.ids.get(n);
      if (list) list.push(id);
      else this.ids.set(n, [id]);
    }
    this.sides.clear();
    this.spreads.clear();
    if (!Number.isNaN(this.target)) this.go(this.target, true);
  }

  /** Show a moment: travelling to it, unless it is the first or motion is reduced. */
  go(m: number, instant = false): void {
    if (m === this.target && !instant) return;
    this.target = m;
    if (instant || this.still || Number.isNaN(this.shown)) {
      this.from = this.shown = m;
      this.t0 = 0;
      this.draw(m, false);
      return;
    }
    this.from = this.shown;
    this.t0 = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    this.raf = 0;
    const now = performance.now();
    const u = this.t0 ? Math.min(1, (now - this.t0) / TWEEN) : 1;
    this.shown = this.from + (this.target - this.from) * ease(u);
    this.draw(this.shown, true);
    if (u < 1 || this.spreads.size) this.raf = requestAnimationFrame(this.tick);
  };

  private draw(m: number, animate: boolean): void {
    if (!this.ids.size) this.bordersChangedQuiet();
    paintSides(this.painter, this.globe, m);
    const now = performance.now();
    // Countries that changed side since the last frame start spreading.
    for (const [name, ids] of this.ids) {
      const side = stateSide(this.painter, ids[0], m);
      const had = this.sides.get(name);
      this.sides.set(name, side);
      if (!animate || had === undefined || had === side) continue;
      const shape = this.painter.shapeOf(ids);
      const [[w, sLat], [e, nLat]] = geoBounds(shape);
      const wraps = w > e;
      const o = (side && ORIGIN[`${name.toLowerCase()}|${side}`]) ?? [wraps ? (w + e + 360) / 2 : (w + e) / 2, (sLat + nLat) / 2];
      const [cx, cy] = px(o);
      const corners = [px([w, nLat]), px([wraps ? e + 360 : e, nLat]), px([w, sLat]), px([wraps ? e + 360 : e, sLat])];
      const r = Math.max(...corners.map(([x, y]) => Math.hypot(x - cx, y - cy))) + 4;
      // A change while one is still spreading: the oldest colour stays the one shrinking.
      const prev = this.spreads.get(name);
      this.spreads.set(name, { ids, old: prev ? prev.old : had, cx, cy, r, t0: now });
    }
    // Over the new colours, the old ones still outside each growing circle.
    const ctx = this.painter.canvas.getContext('2d');
    if (ctx) {
      for (const [name, s] of this.spreads) {
        const t = (now - s.t0) / SPREAD;
        if (t >= 1 || s.old === this.sides.get(name)) {
          this.spreads.delete(name);
          continue;
        }
        const rad = s.r * ease(Math.max(0, t));
        ctx.save();
        this.painter.trace(this.painter.shapeOf(s.ids));
        ctx.clip();
        ctx.beginPath();
        ctx.rect(0, 0, TEX_W, TEX_H);
        ctx.arc(s.cx, s.cy, Math.max(0.1, rad), 0, Math.PI * 2);
        ctx.clip('evenodd');
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillRect(0, 0, TEX_W, TEX_H);
        if (s.old) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = ALPHA;
          ctx.fillStyle = SIDE_COLOR[s.old];
          ctx.fillRect(0, 0, TEX_W, TEX_H);
        }
        ctx.restore();
        // The advancing edge: a soft bright rim on the circle, inside the country.
        ctx.save();
        this.painter.trace(this.painter.shapeOf(s.ids));
        ctx.clip();
        ctx.globalAlpha = 0.5 * (1 - t);
        ctx.strokeStyle = '#fff2c4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, Math.max(0.1, rad), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
    this.globe.refreshSurface();
    this.onMoment(m);
  }

  private bordersChangedQuiet(): void {
    for (const id of this.painter.regionIds()) {
      const n = this.painter.stateInfo(id)?.n;
      if (!n) continue;
      const list = this.ids.get(n);
      if (list) list.push(id);
      else this.ids.set(n, [id]);
    }
  }
}

const px = ([lon, lat]: [number, number]): [number, number] => [((lon + 180) / 360) * TEX_W, ((90 - lat) / 180) * TEX_H];

// ------------------------------------------------------------ the fronts

interface Army {
  lon: number;
  lat: number;
  /** Men in the field on this front. */
  n: number;
}
interface Front {
  name: string;
  allied: string;
  axis: string;
  /** Keyframes: the date, then each side's position and strength; read in between. */
  keys: [YMD, Army, Army][];
}

const A = (lon: number, lat: number, n: number): Army => ({ lon, lat, n });

/**
 * The main fronts, each followed through its key moments. Strengths are the
 * commonly cited figures for the armies engaged (men, not including air or
 * naval forces): e.g. Barbarossa 3.8 million Axis against 2.7 million Soviet
 * in the western districts; Kursk 780,000 German against 1.9 million Soviet;
 * Berlin 2.5 million Soviet against about 770,000 German.
 */
export const FRONTS: Front[] = [
  {
    name: 'China', allied: 'Chinese', axis: 'Japanese',
    keys: [
      [[1937, 7, 7], A(116.4, 38.2, 1_700_000), A(117.6, 39.6, 600_000)],
      [[1938, 10, 25], A(112.0, 29.4, 2_000_000), A(114.3, 30.9, 800_000)],
      [[1941, 6, 1], A(109.0, 29.5, 3_800_000), A(113.0, 31.0, 1_000_000)],
      [[1944, 6, 1], A(110.5, 26.0, 3_500_000), A(112.9, 28.2, 1_100_000)],
      [[1945, 8, 15], A(110.0, 27.0, 3_500_000), A(113.0, 28.5, 1_050_000)],
    ],
  },
  {
    name: 'Poland', allied: 'Polish', axis: 'German',
    keys: [
      [[1939, 9, 1], A(19.5, 52.0, 950_000), A(17.2, 52.4, 1_500_000)],
      [[1939, 10, 6], A(21.5, 52.2, 300_000), A(20.4, 52.2, 1_500_000)],
    ],
  },
  {
    name: 'Western Front', allied: 'Allied', axis: 'German',
    keys: [
      [[1939, 9, 7], A(5.6, 49.2, 2_800_000), A(7.4, 49.6, 2_000_000)],
      [[1940, 5, 10], A(4.4, 50.1, 3_300_000), A(6.4, 50.3, 3_350_000)],
      [[1940, 6, 22], A(2.0, 47.0, 1_500_000), A(3.0, 48.0, 3_000_000)],
    ],
  },
  {
    name: 'North Africa', allied: 'British', axis: 'Axis',
    keys: [
      [[1940, 9, 13], A(27.2, 31.3, 36_000), A(25.6, 31.5, 150_000)],
      [[1941, 11, 18], A(23.8, 32.1, 118_000), A(22.6, 32.3, 119_000)],
      [[1942, 10, 23], A(29.3, 30.8, 195_000), A(28.6, 30.9, 116_000)],
      [[1943, 3, 1], A(10.2, 35.6, 500_000), A(9.6, 36.6, 250_000)],
      [[1943, 5, 13], A(10.5, 36.6, 500_000), A(10.2, 37.0, 230_000)],
    ],
  },
  {
    name: 'Eastern Front', allied: 'Soviet', axis: 'Axis',
    keys: [
      [[1941, 6, 22], A(25.5, 52.5, 2_700_000), A(22.0, 52.0, 3_800_000)],
      [[1941, 12, 5], A(37.8, 55.7, 4_200_000), A(35.8, 55.3, 3_400_000)],
      [[1942, 11, 19], A(45.0, 48.6, 5_500_000), A(43.6, 49.0, 3_400_000)],
      [[1943, 7, 5], A(37.0, 51.7, 6_400_000), A(36.0, 51.3, 3_100_000)],
      [[1944, 6, 22], A(31.0, 54.4, 6_400_000), A(28.6, 54.0, 2_600_000)],
      [[1945, 1, 12], A(21.8, 52.0, 6_700_000), A(19.8, 52.2, 2_000_000)],
      [[1945, 4, 16], A(14.6, 52.5, 2_500_000), A(13.4, 52.5, 770_000)],
      [[1945, 5, 8], A(13.6, 52.5, 2_500_000), A(13.4, 52.5, 300_000)],
    ],
  },
  {
    name: 'Philippines', allied: 'American', axis: 'Japanese',
    keys: [
      [[1941, 12, 8], A(120.6, 14.6, 151_000), A(120.9, 15.4, 130_000)],
      [[1942, 5, 6], A(120.6, 14.4, 15_000), A(120.7, 14.7, 130_000)],
    ],
  },
  {
    name: 'Guadalcanal', allied: 'American', axis: 'Japanese',
    keys: [
      [[1942, 8, 7], A(160.2, -9.4, 11_000), A(159.8, -9.4, 2_800)],
      [[1942, 11, 15], A(160.1, -9.4, 40_000), A(159.9, -9.35, 30_000)],
      [[1943, 2, 9], A(160.0, -9.5, 60_000), A(159.9, -9.4, 10_000)],
    ],
  },
  {
    name: 'Saipan', allied: 'American', axis: 'Japanese',
    keys: [
      [[1944, 6, 15], A(145.72, 15.12, 71_000), A(145.78, 15.22, 31_000)],
      [[1944, 7, 9], A(145.75, 15.2, 71_000), A(145.82, 15.26, 3_000)],
    ],
  },
  {
    name: 'Leyte', allied: 'American', axis: 'Japanese',
    keys: [
      [[1944, 10, 20], A(125.1, 11.2, 200_000), A(124.7, 11.0, 55_000)],
      [[1944, 12, 26], A(124.9, 11.1, 250_000), A(124.5, 10.9, 60_000)],
    ],
  },
  {
    name: 'Iwo Jima', allied: 'American', axis: 'Japanese',
    keys: [
      [[1945, 2, 19], A(141.33, 24.75, 110_000), A(141.29, 24.79, 21_000)],
      [[1945, 3, 26], A(141.3, 24.78, 110_000), A(141.27, 24.8, 200)],
    ],
  },
  {
    name: 'Okinawa', allied: 'American', axis: 'Japanese',
    keys: [
      [[1945, 4, 1], A(127.78, 26.35, 183_000), A(127.72, 26.2, 116_000)],
      [[1945, 6, 22], A(127.72, 26.15, 250_000), A(127.7, 26.1, 10_000)],
    ],
  },
  {
    name: 'Burma', allied: 'Allied', axis: 'Japanese',
    keys: [
      [[1944, 3, 8], A(93.9, 24.8, 150_000), A(94.6, 24.4, 85_000)],
      [[1944, 7, 3], A(94.2, 24.5, 150_000), A(95.0, 24.0, 30_000)],
      [[1945, 5, 3], A(96.2, 16.9, 300_000), A(96.6, 17.6, 60_000)],
    ],
  },
  {
    name: 'Italy', allied: 'Allied', axis: 'German',
    keys: [
      [[1943, 7, 10], A(14.4, 37.3, 160_000), A(14.8, 37.6, 230_000)],
      [[1943, 9, 9], A(14.8, 40.5, 190_000), A(14.9, 40.8, 100_000)],
      [[1944, 1, 22], A(13.9, 41.3, 400_000), A(13.7, 41.6, 400_000)],
      [[1944, 8, 25], A(11.3, 43.6, 600_000), A(11.2, 44.1, 400_000)],
      [[1945, 4, 9], A(11.6, 44.2, 600_000), A(11.4, 44.6, 400_000)],
      [[1945, 5, 2], A(11.4, 45.2, 600_000), A(11.3, 45.6, 250_000)],
    ],
  },
  {
    name: 'Western Front', allied: 'Allied', axis: 'German',
    keys: [
      [[1944, 6, 6], A(-0.6, 49.3, 156_000), A(-0.4, 49.1, 380_000)],
      [[1944, 8, 25], A(2.3, 48.9, 2_000_000), A(3.5, 49.5, 300_000)],
      [[1944, 12, 16], A(5.4, 50.0, 3_700_000), A(6.0, 50.2, 1_000_000)],
      [[1945, 3, 7], A(6.9, 50.6, 4_000_000), A(7.6, 50.7, 800_000)],
      [[1945, 5, 8], A(10.5, 51.5, 4_500_000), A(11.5, 51.8, 300_000)],
    ],
  },
];

/** A front's two armies at a moment, read between its keyframes; null outside its span. */
export function frontAt(f: Front, moment: number): { allied: Army; axis: Army } | null {
  const k = f.keys;
  if (moment < t(k[0][0]) || moment > t(k[k.length - 1][0])) return null;
  for (let i = 1; i < k.length; i++) {
    const a = t(k[i - 1][0]);
    const b = t(k[i][0]);
    if (moment <= b) {
      const u = (moment - a) / (b - a || 1);
      const mix = (p: Army, q: Army): Army => ({ lon: p.lon + (q.lon - p.lon) * u, lat: p.lat + (q.lat - p.lat) * u, n: p.n + (q.n - p.n) * u });
      return { allied: mix(k[i - 1][1], k[i][1]), axis: mix(k[i - 1][2], k[i][2]) };
    }
  }
  return null;
}

/** "1.9M", "780k", "21,000". */
export const men = (n: number): string =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e5 ? `${Math.round(n / 1e3)}k` : (Math.round(n / 1e3) * 1e3).toLocaleString('en-US');

/**
 * The armies on the globe: for each front in action, a blue marker on the
 * Allied line and a red one on the Axis line, each with its strength.
 */
export class FrontLayer {
  private readonly pool: { el: HTMLElement; who: HTMLElement; n: HTMLElement }[] = [];
  private shown: { lon: number; lat: number; side: Side; who: string; n: number; front: string }[] = [];

  constructor(private readonly globe: Globe, host: HTMLElement) {
    for (let i = 0; i < 20; i++) {
      const el = document.createElement('div');
      el.className = 'army';
      const who = document.createElement('span');
      who.className = 'army-who';
      const n = document.createElement('strong');
      n.className = 'army-n';
      el.append(document.createElement('i'), who, n);
      el.hidden = true;
      host.append(el);
      this.pool.push({ el, who, n });
    }
    globe.onFrame(() => this.place());
  }

  set(moment: number): void {
    this.shown = [];
    for (const f of FRONTS) {
      const a = frontAt(f, moment);
      if (!a) continue;
      this.shown.push({ ...a.allied, side: 'allied', who: f.allied, front: f.name });
      this.shown.push({ ...a.axis, side: 'axis', who: f.axis, front: f.name });
    }
  }

  private place(): void {
    let k = 0;
    for (const s of this.shown) {
      if (k >= this.pool.length) break;
      const p = this.globe.project(s.lon, s.lat);
      if (p.facing < 0.25) continue;
      const m = this.pool[k++];
      m.el.hidden = false;
      m.el.className = `army is-${s.side}`;
      m.el.title = `${s.front}: ${s.who} forces, about ${Math.round(s.n).toLocaleString('en-US')} men`;
      // The two sides' markers lean apart, so a front's pair never sits on top of each other.
      const dx = s.side === 'allied' ? 8 : -8;
      m.el.style.transform = `translate(${p.x + dx}px, ${p.y}px) translate(${s.side === 'allied' ? '0' : '-100%'}, -50%)`;
      m.who.textContent = s.who;
      m.n.textContent = men(s.n);
    }
    for (; k < this.pool.length; k++) this.pool[k].el.hidden = true;
  }
}

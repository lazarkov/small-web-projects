import { geoBounds } from 'd3-geo';

import type { Globe } from '../globe';
import { isEnglish, LANG, LANGUAGES, num, t } from '../i18n';
import { TEX_H, TEX_W, type SurfacePainter } from '../texture';

/**
 * A world war on the globe, whatever the war: its two sides coloured by
 * date (each country as it entered, was occupied, liberated or changed
 * sides), the ground each truly held along dated front lines, the armies on
 * the main fronts with their strengths - and all of it moving: the map
 * travels through the days between two moments, the fronts sweep, and a
 * country changing side is taken over from where the change came.
 *
 * Each war is a `WarDef` (ww1.ts, ww2-sides.ts); this is the machinery.
 */

export type Side = 'allied' | 'axis';
export const SIDE_COLOR: Record<Side, string> = { allied: '#4f9bff', axis: '#d8444a' };

export type YMD = [number, number, number];
export type Pt = [number, number]; // lon, lat
export const at = (d: YMD) => d[0] + ((d[1] - 1) * 30.44 + d[2] - 1) / 365.25;

/** [from, to, side]: the stretches of a country's war. */
export type Spell = [YMD, YMD, Side];

/** Which side a state was on, from its spells by (lower-case) name - "Germany (Soviet)" read as Germany. */
export function spellSide(spells: Record<string, Spell[]>, name: string, moment: number): Side | null {
  const key = name.trim().toLowerCase();
  const list = spells[key] ?? spells[key.replace(/\s*\(.*\)$/, '')];
  if (!list) return null;
  for (const [from, to, side] of list) if (moment >= at(from) && moment < at(to)) return side;
  return null;
}

export interface WarDef {
  /** The side a border-snapshot state was on at a moment (fractional year). */
  sideOf(name: string, moment: number): Side | null;
  /** Where a country's change of side spread from, by "lower-case name|new side". */
  origin: Record<string, Pt>;
  /** The armies on the main fronts. */
  fronts: Front[];
  /** The ground each side truly held, drawn over the country colours. */
  drawLines(canvas: HTMLCanvasElement, m: number, color: Record<Side, string>, painter: SurfacePainter): void;
  /** Each power in the panel's lists, by side. */
  powerSide: Record<string, Side>;
  /** The panel key's words for each side. */
  key: Record<Side, string>;
  /** Sources for the sides and the armies. */
  sources: { label: string; cite: string }[];
}

// ------------------------------------------------------------ fronts and lines

export interface Army {
  lon: number;
  lat: number;
  /** Men in the field on this front. */
  n: number;
}
export interface Front {
  name: string;
  allied: string;
  axis: string;
  /** Keyframes: the date, then each side's position and strength; read in between. */
  keys: [YMD, Army, Army][];
}



export const A = (lon: number, lat: number, n: number): Army => ({ lon, lat, n });

/** A front's two armies at a moment, read between its keyframes; null outside its span. */
export function frontAt(f: Front, moment: number): { allied: Army; axis: Army } | null {
  const k = f.keys;
  if (moment < at(k[0][0]) || moment > at(k[k.length - 1][0])) return null;
  for (let i = 1; i < k.length; i++) {
    const a = at(k[i - 1][0]);
    const b = at(k[i][0]);
    if (moment <= b) {
      const u = (moment - a) / (b - a || 1);
      const mix = (p: Army, q: Army): Army => ({ lon: p.lon + (q.lon - p.lon) * u, lat: p.lat + (q.lat - p.lat) * u, n: p.n + (q.n - p.n) * u });
      return { allied: mix(k[i - 1][1], k[i][1]), axis: mix(k[i - 1][2], k[i][2]) };
    }
  }
  return null;
}

/** One decimal, kept even when it is 0: "13.0" (English as toFixed writes it). */
export const oneDecimal = (v: number): string =>
  isEnglish
    ? v.toFixed(1)
    : v.toLocaleString(LANGUAGES.find((l) => l.code === LANG)!.tags[0], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "1.9M", "780k", "21,000". */
export const men = (n: number): string =>
  n >= 1e6
    ? t('{n}M', { n: oneDecimal(n / 1e6) })
    : n >= 1e5 ? t('{n}k', { n: Math.round(n / 1e3) }) : num(Math.round(n / 1e3) * 1e3);

/**
 * The armies on the globe: for each front in action, a blue marker on the
 * Allied line and a red one on the Axis line, each with its strength.
 */
export class FrontLayer {
  private readonly pool: { el: HTMLElement; who: HTMLElement; n: HTMLElement }[] = [];
  private shown: { lon: number; lat: number; side: Side; who: string; n: number; front: string }[] = [];

  constructor(private readonly def: WarDef, private readonly globe: Globe, host: HTMLElement) {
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
    for (const f of this.def.fronts) {
      const a = frontAt(f, moment);
      if (!a) continue;
      this.shown.push({ ...a.allied, side: 'allied', who: f.allied, front: f.name });
      this.shown.push({ ...a.axis, side: 'axis', who: f.axis, front: f.name });
    }
  }

  /** Each label's width, by its text (measured once). */
  private readonly widths = new Map<string, number>();

  /**
   * Put each front's pair of labels by its armies - and if a pair would
   * cover another (fronts close together, seen from afar), move it up or
   * down into the nearest free space, the two sides kept together.
   */
  private place(): void {
    const H = 20;
    const placed: [number, number, number, number][] = [];
    const hits = (b: [number, number, number, number]) =>
      placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
    let k = 0;
    for (let i = 0; i < this.shown.length; i += 2) {
      const pair = this.shown.slice(i, i + 2).map((s) => ({ s, p: this.globe.project(s.lon, s.lat) })).filter((x) => x.p.facing >= 0.25);
      if (!pair.length || k + pair.length > this.pool.length) continue;
      const items = pair.map(({ s, p }) => {
        const m = this.pool[k++];
        const label = men(s.n);
        if (m.who.textContent !== t(s.who)) m.who.textContent = t(s.who);
        if (m.n.textContent !== label) m.n.textContent = label;
        m.el.hidden = false;
        m.el.className = `army is-${s.side}`;
        m.el.title = t('{front}: {who} forces, about {n} men', { front: s.front, who: s.who, n: num(Math.round(s.n)) });
        const key = `${s.who}|${label}`;
        let w = this.widths.get(key);
        if (w === undefined) {
          w = m.el.offsetWidth || 90;
          this.widths.set(key, w);
        }
        // The two sides' labels lean apart, each from its own army.
        const x0 = s.side === 'allied' ? p.x + 8 : p.x - 8 - w;
        return { m, s, p, w, x0 };
      });
      const boxes = (dy: number) => items.map((it): [number, number, number, number] => [it.x0 - 2, it.p.y + dy - H / 2 - 2, it.x0 + it.w + 2, it.p.y + dy + H / 2 + 2]);
      let dy = 0;
      for (let k = 1; k < 9 && boxes(dy).some(hits); k++) dy = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (H + 4);
      placed.push(...boxes(dy));
      for (const it of items) {
        it.m.el.style.transform = `translate(${it.p.x + (it.s.side === 'allied' ? 8 : -8)}px, ${it.p.y + dy}px) translate(${it.s.side === 'allied' ? '0' : '-100%'}, -50%)`;
      }
    }
    for (; k < this.pool.length; k++) this.pool[k].el.hidden = true;
  }
}

/** A line through its dates (every key the same number of points, north to south or west to east). */
export function lineAt(keys: [YMD, Pt[]][], m: number): Pt[] | null {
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
export function shapeAt(keys: [YMD, Pt[][]][], until: YMD, m: number): Pt[][] | null {
  if (m < at(keys[0][0]) || m >= at(until)) return null;
  let s = keys[0][1];
  for (const [d, shapes] of keys) if (m >= at(d)) s = shapes;
  return s;
}

export const xy = ([lon, lat]: Pt): [number, number] => [((lon + 180) / 360) * TEX_W, ((90 - lat) / 180) * TEX_H];
export function trace(ctx: CanvasRenderingContext2D, pts: Pt[], close = true): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(...xy(p)) : ctx.moveTo(...xy(p))));
  if (close) ctx.closePath();
}
/** Recolour what is already painted inside a shape (the sea stays clear), keeping its transparency. */
export function recolour(ctx: CanvasRenderingContext2D, shape: Pt[], color: string, clip?: Pt[]): void {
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
export function frontLine(ctx: CanvasRenderingContext2D, line: Pt[]): void {
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = '#fff2c4';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  trace(ctx, line, false);
  ctx.stroke();
  ctx.restore();
}


/**
 * Paint a side's colour over the part of some states (by snapshot name) that
 * lies inside a shape - whatever was there, coloured or blank: the German
 * occupation of Russia after it left the war, say.
 */
export function fillWithin(painter: SurfacePainter, states: string[], shape: Pt[], color: string, alpha = ALPHA): void {
  const names = new Set(states.map((n) => n.toLowerCase()));
  const ids = painter.regionIds().filter((id) => names.has((painter.stateInfo(id)?.n ?? '').toLowerCase()));
  if (!ids.length) return;
  const ctx = painter.canvas.getContext('2d');
  if (!ctx) return;
  ctx.save();
  painter.trace(painter.shapeOf(ids));
  ctx.clip();
  trace(ctx, shape);
  ctx.clip();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.restore();
}

// ------------------------------------------------------------ painting

const ALPHA = 0.7;

/** Paint the globe by side at a moment. */
export function paintSides(def: WarDef, painter: SurfacePainter, globe: Globe, moment: number): void {
  painter.paint({
    // Each country keeps its own outline within its side ("axis|Ukraine"): the side colours it, the line still shows.
    ownerOf: (id) => {
      const side = stateSide(def, painter, id, moment);
      return side ? `${side}|${painter.stateInfo(id)?.n ?? id}` : null;
    },
    colorFor: (owner) => SIDE_COLOR[owner.split('|')[0] as Side] ?? null,
    alphaFor: () => ALPHA,
    hatchFor: () => false,
    noDataAlpha: 0,
  });
  def.drawLines(painter.canvas, moment, SIDE_COLOR, painter);
  // The fronts recolour across borders: draw them, and the coasts that tell land from sea, again on top.
  painter.restrokeBorders(1.4, 0.55);
  globe.refreshSurface();
}

function stateSide(def: WarDef, painter: SurfacePainter, id: string, moment: number): Side | null {
  const info = painter.stateInfo(id);
  if (!info) return null;
  return def.sideOf(info.n, moment) ?? (info.p ? def.sideOf(info.p, moment) : null);
}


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
    private readonly def: WarDef,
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
    paintSides(this.def, this.painter, this.globe, m);
    const now = performance.now();
    // Countries that changed side since the last frame start spreading.
    for (const [name, ids] of this.ids) {
      const side = stateSide(this.def, this.painter, ids[0], m);
      const had = this.sides.get(name);
      this.sides.set(name, side);
      if (!animate || had === undefined || had === side) continue;
      const shape = this.painter.shapeOf(ids);
      const [[w, sLat], [e, nLat]] = geoBounds(shape);
      const wraps = w > e;
      const o = (side && this.def.origin[`${name.toLowerCase()}|${side}`]) ?? [wraps ? (w + e + 360) / 2 : (w + e) / 2, (sLat + nLat) / 2];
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
        const u = (now - s.t0) / SPREAD;
        if (u >= 1 || s.old === this.sides.get(name)) {
          this.spreads.delete(name);
          continue;
        }
        const rad = s.r * ease(Math.max(0, u));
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
        ctx.globalAlpha = 0.5 * (1 - u);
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


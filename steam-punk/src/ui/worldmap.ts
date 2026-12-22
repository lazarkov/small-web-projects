import type { Game } from '../game/game';
import { buildPois } from '../game/pois';
import type { Poi } from '../game/progress';
import { C, FONT, INK, panel, sprite, text, textC, TINY } from './pixel';
import { sharedDistrict } from './minimap';
import { BAY, DISTRICTS, EXPRESSWAYS, LANDMARKS, PARKS, RAIL, RIVERS, STATIONS, TOWERS } from './tokyo-map-data';
import { track } from '../analytics';

/**
 * Full-screen map of greater Tokyo (key M, game.overlay === 'map'; the sim is frozen meanwhile).
 *
 * One low-res canvas, integer-scaled with image-rendering: pixelated. Tokyo is drawn as a dim,
 * stylised vector map (bay, rivers, parks, the tallest towers, rail lines, stations, landmarks), the
 * future chapters as hatched, padlocked blobs, and the playable district (Chapter 1) as the real
 * district painted once from game.map. Points of interest (g.progress.pois) get a badge per kind;
 * click one, or the ground in the district, to set g.progress.waypoint. Redraws only when something
 * on screen changed.
 */

const MIN_MPP = 1, MAX_MPP = 60;
/** Where the camera may go: a little beyond the 23 wards. */
const BOUNDS = [-14000, -15000, 23000, 12000];

const COL = {
  land: '#221943', landDot: '#2b2152', water: '#26477e', waterHi: '#2f5896', park: '#2a4d4a',
  river: '#2b5390', expressway: '#6e4682', tower1: '#4a3d85', tower2: '#6f5cb8', tower3: '#a890e8',
  district: '#3a2c6c', districtEdge: '#7a62b0', lockText: '#b9a6e6',
  playable: '#8affc1', playable2: '#ff7ad9', waypoint: '#6af2ff', player: '#fff04a',
  lockedBadge: '#5d567e', lockedGlyph: '#a39cc2',
} as const;

// ------------------------------------------------------------------ icons
/** Badge colour and glyph colour per kind, and the 7x7 glyph. 'n' = ink detail. */
const KINDS: Record<string, { label: string; fill: string; glyph: string; rows: string[]; prio: number }> = {
  mission: { label: 'MISSION', fill: '#fff27a', glyph: INK, prio: 0, rows: ['..###..', '..###..', '..###..', '..###..', '.......', '..###..', '..###..'] },
  gunshop: { label: 'GUN SHOP', fill: '#ff5c7a', glyph: INK, prio: 1, rows: ['.......', '######.', '#######', '##.#...', '##.....', '##.....', '.......'] },
  gang: { label: 'GANG TURF', fill: '#ffc933', glyph: INK, prio: 1, rows: ['.#####.', '#######', '#..#..#', '#######', '.##.##.', '.#.#.#.', '.......'] },
  landmark: { label: 'LANDMARK', fill: '#e8b54a', glyph: INK, prio: 2, rows: ['.#.#.#.', '#######', '.##.##.', '###.###', '.##.##.', '#######', '.#.#.#.'] },
  station: { label: 'STATION', fill: '#8affc1', glyph: INK, prio: 2, rows: ['.#####.', '#.#.#.#', '#######', '#######', '#.###.#', '.#####.', '#.....#'] },
  hospital: { label: 'HOSPITAL', fill: '#ffffff', glyph: '#ff3b5c', prio: 3, rows: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'] },
  police: { label: 'KOBAN', fill: '#3b5bd8', glyph: '#fff27a', prio: 3, rows: ['...#...', '..###..', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'] },
  konbini: { label: 'KONBINI', fill: '#5f86ff', glyph: '#ffffff', prio: 4, rows: ['...#...', '..###..', '.#####.', '.#####.', '#nnnnn#', '#nnnnn#', '.......'] },
  food: { label: 'FOOD', fill: '#ff9a3c', glyph: '#ffffff', prio: 4, rows: ['.#.#.#.', '..#.#..', '#######', '#######', '.#####.', '..###..', '.......'] },
  arcade: { label: 'GAME CENTER', fill: '#6af2ff', glyph: INK, prio: 4, rows: ['.#...#.', '..###..', '.#####.', '##.#.##', '#######', '#.#.#.#', '.#...#.'] },
  karaoke: { label: 'KARAOKE', fill: '#ff4fd8', glyph: '#ffffff', prio: 4, rows: ['..###..', '.#####.', '.#####.', '..###..', '...#...', '...#...', '..###..'] },
  shop: { label: 'SHOP', fill: '#c7a6ff', glyph: INK, prio: 5, rows: ['..###..', '..#.#..', '#######', '#######', '#######', '#######', '.......'] },
  department: { label: 'DEPT STORE', fill: '#ff7ad9', glyph: '#ffffff', prio: 5, rows: ['...#...', '#######', '#..#..#', '#######', '#..#..#', '#######', '.......'] },
  shrine: { label: 'SHRINE', fill: '#ffffff', glyph: '#e8384f', prio: 5, rows: ['#######', '.#####.', '.#...#.', '#######', '.#...#.', '.#...#.', '.#...#.'] },
  museum: { label: 'MUSEUM', fill: '#d9c9ff', glyph: INK, prio: 5, rows: ['...#...', '.#####.', '#######', '.#.#.#.', '.#.#.#.', '.#.#.#.', '#######'] },
  library: { label: 'LIBRARY', fill: '#a0d8ff', glyph: INK, prio: 5, rows: ['.......', '###.###', '#.#.#.#', '###.###', '#.#.#.#', '#######', '.......'] },
};
const OTHER = { label: 'PLACE', fill: '#c7a6ff', glyph: INK, prio: 5, rows: ['.......', '..###..', '.#####.', '.#####.', '.#####.', '..###..', '.......'] };
const kindOf = (k: string) => KINDS[k] ?? OTHER;
/** Clinics are many and minor: they show only close up. */
const prio = (p: Poi) => (p.kind === 'hospital' && /CLINIC|OPTICIAN|医院|クリニック/i.test(p.name) ? 4 : kindOf(p.kind).prio);
const BIKER = '#ff4fd8';

function badge(rows: string[], fill: string, glyph: string): HTMLCanvasElement {
  const r = ['.' + 'b'.repeat(7) + '.'];
  for (const row of rows) r.push('b' + row.replace(/\./g, 'b') + 'b');
  r.push('.' + 'b'.repeat(7) + '.');
  return sprite(r, { b: fill, '#': glyph, n: INK });
}
const PADLOCK_S = sprite(['.###.', '.#.#.', '#####', '##.##', '#####'], { '#': C.brass });
const PADLOCK_L = sprite([
  '...####...', '..#....#..', '.#......#.', '.#......#.', 'bbbbbbbbbb', 'bhhhhhhhhb', 'bhhhkkhhhb', 'bhhhkkhhhb', 'bhhhhkhhhb', 'bbbbbbbbbb',
], { '#': '#c9bde8', b: '#9b6a24', h: C.brass, k: INK });

/** Building colour chips (the district's colours, see minimap.ts). */
const BLD = ['#6dff9e', '#ffc44a', '#a0629a'].map((col) => sprite(['.........', ...Array(7).fill('#########'), '.........'], { '#': col }));
const icons = new Map<string, HTMLCanvasElement>();
function icon(kind: string, locked: boolean, alt = false): HTMLCanvasElement {
  const key = `${kind}|${locked ? 1 : 0}|${alt ? 1 : 0}`;
  let s = icons.get(key);
  if (!s) {
    const k = kindOf(kind);
    s = locked ? badge(k.rows, COL.lockedBadge, COL.lockedGlyph) : badge(k.rows, alt ? BIKER : k.fill, k.glyph);
    icons.set(key, s);
  }
  return s;
}

/** Tokyo landmark sprites. */
const LM_SPRITES: Record<string, HTMLCanvasElement> = {
  tower: sprite(['...r...', '...r...', '..rwr..', '..r.r..', '.rwwwr.', '.r...r.', 'rr...rr'], { r: '#ff5c5c', w: '#ffffff' }),
  needle: sprite(['..w..', '..w..', '..w..', '.www.', '..w..', '..w..', '.wcw.', '..w..', '..w..', '.w.w.', '.w.w.', 'w...w'], { w: '#e8f4ff', c: '#6af2ff' }),
  twin: sprite(['ll.ll', 'lwlwl', 'lllll', 'lwlwl', 'lllll', 'lwlwl', 'lllll', 'lllll'], { l: '#c7a6ff', w: '#fff27a' }),
  tall: sprite(['.l.', 'lll', 'lwl', 'lll', 'lwl', 'lll', 'lwl', 'lll'], { l: '#b9a6e6', w: '#fff27a' }),
  dome: sprite(['..www..', '.wwwww.', 'wwwwwww', 'ggggggg'], { w: '#f4f0ff', g: '#9a8ac8' }),
  temple: sprite(['...r...', '.rrrrr.', 'rrrrrrr', '.w.w.w.', '.rrrrr.', 'rrrrrrr', '.w.w.w.'], { r: '#ff5c5c', w: '#ffe39a' }),
  bridge: sprite(['..w.....w..', '.w.w...w.w.', 'w...w.w...w', 'wwwwwwwwwww'], { w: '#f4f0ff' }),
  castle: sprite(['..g..', '.ggg.', 'wwwww', 'ggggg', 'wwwww'], { g: '#6fd39a', w: '#f4f0ff' }),
  mech: sprite(['.y.y.', '.www.', 'bwwwb', 'b.r.b', '.w.w.', '.b.b.'], { w: '#f4f0ff', y: '#fff27a', b: '#5f86ff', r: '#ff3b5c' }),
};

// Hatch pattern for locked districts, made once.
let hatch: CanvasPattern | null = null;
function hatchPattern(c: CanvasRenderingContext2D): CanvasPattern | null {
  if (hatch) return hatch;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 4;
  const x = cv.getContext('2d')!;
  x.fillStyle = COL.district; x.fillRect(0, 0, 4, 4);
  x.fillStyle = '#2c2156';
  for (let i = 0; i < 4; i++) x.fillRect(i, 3 - i, 1, 1);
  hatch = c.createPattern(cv, 'repeat');
  return hatch;
}

/** A district's blob outline: 14 points, radius wobbling by a hash of its name. */
const blobs = DISTRICTS.map((d) => {
  let h = 0;
  for (const ch of d.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pts: number[] = [];
  for (let i = 0; i < 14; i++) {
    h = (h * 1103515245 + 12345) >>> 0;
    const a = (i / 14) * Math.PI * 2, r = d.r * (0.82 + ((h >>> 8) % 1000) / 1000 * 0.3);
    pts.push(d.x + Math.cos(a) * r, d.z + Math.sin(a) * r * 0.9);
  }
  return pts;
});

interface Hit { x: number; y: number; poi: Poi; }

export class WorldMap {
  private readonly root: HTMLDivElement;
  private readonly cv: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private k = 1;
  private sizeKey = '';

  private open = false;
  private game: Game | null = null;
  private cx = 0;
  private cz = 0;
  private mpp = 7;
  private fallback: Poi[] | null = null;

  // Pointer.
  private mx = -1;
  private my = -1;
  private down = false;
  private dragged = false;
  private downX = 0;
  private downY = 0;
  private downCx = 0;
  private downCz = 0;
  private readonly held = new Set<string>();

  private hits: Hit[] = [];
  private hover: Poi | null = null;
  /** Keyboard selection (Tab). */
  private sel: Poi | null = null;
  private tabOrder: Poi[] = [];
  private tabI = -1;
  private flash = '';
  private flashT = 0;
  private lastKey = '';
  private t = 0;
  private last = performance.now();

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'worldmap';
    this.root.style.cssText = `position:fixed;inset:0;z-index:15;display:none;background:${INK};cursor:crosshair;overflow:hidden;touch-action:none`;
    this.cv = document.createElement('canvas');
    this.cv.style.cssText = 'position:absolute;left:0;top:0;image-rendering:pixelated;image-rendering:crisp-edges';
    this.root.appendChild(this.cv);
    app.appendChild(this.root);
    this.ctx = this.cv.getContext('2d')!;

    const pos = (e: PointerEvent | WheelEvent) => {
      const r = this.cv.getBoundingClientRect();
      this.mx = (e.clientX - r.left) / this.k;
      this.my = (e.clientY - r.top) / this.k;
    };
    this.root.addEventListener('pointerdown', (e) => {
      pos(e);
      if (e.button === 2) { this.clearWaypoint(); return; }
      this.down = true; this.dragged = false;
      this.downX = this.mx; this.downY = this.my; this.downCx = this.cx; this.downCz = this.cz;
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener('pointermove', (e) => {
      pos(e);
      if (this.down) {
        const dx = this.mx - this.downX, dy = this.my - this.downY;
        if (!this.dragged && Math.abs(dx) + Math.abs(dy) > 3) { this.dragged = true; this.root.style.cursor = 'grabbing'; }
        if (this.dragged) { this.cx = this.downCx - dx * this.mpp; this.cz = this.downCz - dy * this.mpp; this.clampView(); }
      }
      this.sel = null;
    });
    this.root.addEventListener('pointerup', (e) => {
      pos(e);
      if (this.down && !this.dragged) this.click();
      this.down = false; this.dragged = false; this.root.style.cursor = 'crosshair';
    });
    this.root.addEventListener('pointerleave', () => { if (!this.down) { this.mx = this.my = -1; } });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('wheel', (e) => {
      e.preventDefault();
      pos(e);
      this.zoom(Math.exp(Math.max(-1, Math.min(1, e.deltaY * (e.deltaMode ? 0.05 : 0.0025)))), this.mx, this.my);
    }, { passive: false });
    addEventListener('keydown', (e) => {
      if (!this.open) return;
      const c = e.code;
      if (c === 'Tab') { e.preventDefault(); this.cycle(e.shiftKey ? -1 : 1); }
      else if (c === 'Enter' || c === 'NumpadEnter') { e.preventDefault(); this.go(); }
      else if (c === 'Equal' || c === 'NumpadAdd') { e.preventDefault(); this.zoom(1 / 1.25, this.W / 2, this.H / 2); }
      else if (c === 'Minus' || c === 'NumpadSubtract') { e.preventDefault(); this.zoom(1.25, this.W / 2, this.H / 2); }
      else if (c === 'KeyC' || c === 'Home') this.centreOnPlayer();
      else if (c === 'Backspace' || c === 'Delete') this.clearWaypoint();
      this.held.add(c);
    }, { capture: true });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }

  // ------------------------------------------------------------------ per frame
  update(g: Game): void {
    this.game = g;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    const want = g.overlay === 'map' && g.phase === 'play';
    if (!want) {
      if (this.open) { this.open = false; this.root.style.display = 'none'; this.held.clear(); this.down = false; }
      return;
    }
    if (!this.open) this.openMap(g);
    this.fit();
    this.flashT = Math.max(0, this.flashT - dt);

    // Arrows / WASD pan, Q/E zoom.
    const h = this.held;
    const px = (h.has('ArrowRight') || h.has('KeyD') ? 1 : 0) - (h.has('ArrowLeft') || h.has('KeyA') ? 1 : 0);
    const pz = (h.has('ArrowDown') || h.has('KeyS') ? 1 : 0) - (h.has('ArrowUp') || h.has('KeyW') ? 1 : 0);
    if (px || pz) { this.cx += px * dt * 260 * this.mpp; this.cz += pz * dt * 260 * this.mpp; this.clampView(); }

    this.pickHover();
    const wp = g.progress.waypoint;
    const blink = (this.t * 2.5) | 0;
    const key = `${this.cx.toFixed(1)},${this.cz.toFixed(1)},${this.mpp},${this.W}x${this.H},${this.hover?.id},${this.sel?.id},${wp ? `${wp.x},${wp.z}` : ''},${blink},${this.flashT > 0 ? this.flash : ''},${this.mx | 0},${this.my | 0},${this.pois(g).length},${sharedDistrict.version}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.draw(g, blink & 1);
  }

  private pois(g: Game): Poi[] {
    if (g.progress.pois.length) return g.progress.pois;
    return (this.fallback ??= buildPois(g));
  }

  private openMap(g: Game): void {
    this.open = true;
    this.root.style.display = '';
    this.fallback = null;
    this.hover = this.sel = null;
    this.tabI = -1;
    this.centreOnPlayer();
    this.lastKey = '';
    void g;
  }

  private playerPos(g: Game): [number, number, number] {
    const p = g.player;
    if (g.interior) return [g.interior.doorX, g.interior.doorZ, p.heading];
    return p.car ? [p.car.x, p.car.z, p.car.heading] : [p.x, p.z, p.heading];
  }

  private centreOnPlayer(): void {
    if (!this.game) return;
    const [x, z] = this.playerPos(this.game);
    this.cx = x; this.cz = z;
    this.clampView();
  }

  private fit(): void {
    const dpr = devicePixelRatio || 1;
    const key = `${innerWidth}x${innerHeight}@${dpr}`;
    if (key === this.sizeKey) return;
    this.sizeKey = key;
    const s = Math.max(1, Math.floor(Math.min((innerWidth * dpr) / 600, (innerHeight * dpr) / 340)));
    this.k = s / dpr;
    this.W = Math.ceil(innerWidth / this.k);
    this.H = Math.ceil(innerHeight / this.k);
    this.cv.width = this.W; this.cv.height = this.H;
    this.cv.style.width = `${this.W * this.k}px`;
    this.cv.style.height = `${this.H * this.k}px`;
    this.ctx.imageSmoothingEnabled = false;
  }

  private clampView(): void {
    this.cx = Math.max(BOUNDS[0], Math.min(BOUNDS[2], this.cx));
    this.cz = Math.max(BOUNDS[1], Math.min(BOUNDS[3], this.cz));
  }

  private zoom(f: number, sx: number, sy: number): void {
    const m = Math.max(MIN_MPP, Math.min(MAX_MPP, this.mpp * f));
    if (m === this.mpp) return;
    // Keep the world point under the cursor where it is.
    const wx = this.cx + (sx - this.W / 2) * this.mpp, wz = this.cz + (sy - this.H / 2) * this.mpp;
    this.mpp = m;
    this.cx = wx - (sx - this.W / 2) * m;
    this.cz = wz - (sy - this.H / 2) * m;
    this.clampView();
  }

  private sx(x: number): number { return (x - this.cx) / this.mpp + this.W / 2; }
  private sy(z: number): number { return (z - this.cz) / this.mpp + this.H / 2; }

  // ------------------------------------------------------------------ input actions
  private pickHover(): void {
    if (this.sel) { this.hover = this.sel; return; }
    let best: Poi | null = null, bd = 7 * 7;
    for (const h of this.hits) {
      const d = (h.x - this.mx) ** 2 + (h.y - this.my) ** 2;
      if (d < bd) { bd = d; best = h.poi; }
    }
    this.hover = best;
  }

  private click(): void {
    const g = this.game;
    if (!g) return;
    this.pickHover();
    if (this.hover) { this.toggle(this.hover); return; }
    const wx = this.cx + (this.mx - this.W / 2) * this.mpp, wz = this.cz + (this.my - this.H / 2) * this.mpp;
    const [x0, z0, x1, z1] = g.map.extent;
    if (wx > x0 && wx < x1 && wz > z0 && wz < z1) {
      const wp = g.progress.waypoint;
      if (wp && !wp.poi && Math.hypot(this.sx(wp.x) - this.mx, this.sy(wp.z) - this.my) < 7) { this.clearWaypoint(); return; }
      g.progress.waypoint = { x: wx, z: wz, label: 'MARKER', poi: null };
      g.sfx.tick();
      return;
    }
    const d = DISTRICTS.find((d) => Math.hypot(d.x - wx, d.z - wz) < d.r);
    this.say(d ? `${d.name}: CHAPTER ${d.chapter} - LOCKED` : 'OUTSIDE CHAPTER 1 - LOCKED');
    track('map_locked_area', { district: d?.name ?? 'outside', chapter: d?.chapter });
    g.sfx.denied();
  }

  /**
   * Enter: head for whatever the pointer (or Tab selection) is on. Sets it as the waypoint and closes
   * the map so you can drive straight there. On open ground in the district it drops a marker instead.
   */
  private go(): void {
    const g = this.game;
    if (!g) return;
    this.pickHover();
    const p = this.hover;
    let label: string;
    if (p) {
      g.progress.waypoint = { x: p.x, z: p.z, label: p.name, poi: p.id };
      label = p.name;
    } else {
      if (this.mx < 0) { this.say('POINT AT A PLACE, THEN PRESS ENTER'); g.sfx.denied(); return; }
      const wx = this.cx + (this.mx - this.W / 2) * this.mpp, wz = this.cz + (this.my - this.H / 2) * this.mpp;
      const [x0, z0, x1, z1] = g.map.extent;
      if (!(wx > x0 && wx < x1 && wz > z0 && wz < z1)) { this.click(); return; } // locked chapter: same message as a click
      g.progress.waypoint = { x: wx, z: wz, label: 'MARKER', poi: null };
      label = 'MARKER';
    }
    g.sfx.tick();
    g.overlay = null;
    g.msg(`HEADING TO ${label.toUpperCase().slice(0, 28)}`, '#6af2ff', false);
  }

  private toggle(p: Poi): void {
    const g = this.game!;
    if (g.progress.waypoint?.poi === p.id) { this.clearWaypoint(); return; }
    g.progress.waypoint = { x: p.x, z: p.z, label: p.name, poi: p.id };
    g.sfx.tick();
  }

  private clearWaypoint(): void {
    const g = this.game;
    if (!g?.progress.waypoint) return;
    g.progress.waypoint = null;
    this.say('WAYPOINT CLEARED');
    g.sfx.tick();
  }

  private say(s: string): void { this.flash = s; this.flashT = 2.2; }

  /** Tab: the next point of interest by distance from the player; the view follows it. */
  private cycle(dir: number): void {
    const g = this.game;
    if (!g) return;
    if (this.tabI < 0 || !this.tabOrder.length) {
      const [px, pz] = this.playerPos(g);
      this.tabOrder = this.pois(g).slice().sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz));
      this.tabI = dir > 0 ? -1 : 0;
    }
    if (!this.tabOrder.length) return;
    this.tabI = (this.tabI + dir + this.tabOrder.length) % this.tabOrder.length;
    this.sel = this.tabOrder[this.tabI];
    const x = this.sx(this.sel.x), y = this.sy(this.sel.z);
    if (this.mpp > 6) this.mpp = 3;
    if (x < 40 || y < 40 || x > this.W - 40 || y > this.H - 60 || this.mpp === 3) { this.cx = this.sel.x; this.cz = this.sel.z; this.clampView(); }
    g.sfx.tick();
  }

  // ------------------------------------------------------------------ drawing
  private draw(g: Game, blink: number): void {
    const c = this.ctx, W = this.W, H = this.H, mpp = this.mpp;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.fillStyle = COL.land;
    c.fillRect(0, 0, W, H);

    // World transform for the vector layers.
    const s = 1 / mpp;
    c.setTransform(s, 0, 0, s, W / 2 - this.cx * s, H / 2 - this.cz * s);
    c.lineJoin = 'round'; c.lineCap = 'round';
    const poly = (p: number[]) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };

    c.fillStyle = COL.water;
    c.beginPath(); poly(BAY); c.closePath(); c.fill();
    c.strokeStyle = COL.river;
    for (const r of RIVERS) { c.lineWidth = Math.max(r.w, mpp * 1.2); c.beginPath(); poly(r.pts); c.stroke(); }
    c.fillStyle = COL.park;
    c.beginPath();
    for (const p of PARKS) { c.moveTo(p.x + p.rx, p.z); c.ellipse(p.x, p.z, p.rx, p.rz, 0, 0, Math.PI * 2); }
    c.fill();

    // Locked chapters.
    const pat = hatchPattern(c);
    c.lineWidth = mpp * 1.5;
    c.setLineDash([mpp * 3, mpp * 3]);
    for (const b of blobs) {
      c.beginPath(); poly(b); c.closePath();
      // The hatch in screen pixels: fill the (already transformed) path under an identity transform.
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = pat ?? COL.district; c.fill();
      c.restore();
      c.strokeStyle = COL.districtEdge; c.stroke();
    }
    c.setLineDash([]);

    c.strokeStyle = COL.expressway;
    c.lineWidth = Math.max(25, mpp * 1.5);
    c.beginPath(); for (const r of EXPRESSWAYS) poly(r.pts); c.stroke();
    for (const r of RAIL) {
      const yam = r.name.startsWith('Yamanote');
      c.strokeStyle = r.color;
      c.globalAlpha = yam ? 1 : 0.7;
      c.lineWidth = Math.max(yam ? 30 : 15, mpp * (yam ? 2 : 1));
      c.beginPath(); poly(r.pts); c.stroke();
    }
    c.globalAlpha = 1;

    c.setTransform(1, 0, 0, 1, 0, 0);
    // Towers: one or two pixels each, brighter the taller.
    const tsz = mpp < 8 ? 3 : mpp < 25 ? 2 : 1;
    for (let i = 0; i < TOWERS.length; i += 3) {
      const x = Math.round(this.sx(TOWERS[i])), y = Math.round(this.sy(TOWERS[i + 1]));
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const h = TOWERS[i + 2];
      c.fillStyle = h > 180 ? COL.tower3 : h > 120 ? COL.tower2 : COL.tower1;
      const z = h > 120 ? tsz + 1 : tsz;
      c.fillRect(x, y, z, z);
    }

    // The playable district, bright.
    const [ex0, ez0, ex1, ez1] = g.map.extent;
    const dx0 = this.sx(ex0), dz0 = this.sy(ez0), dx1 = this.sx(ex1), dz1 = this.sy(ez1);
    // The district picture is the minimap's (same colours, locks kept current by it).
    const dist = sharedDistrict.canvas, DIST_MPP = sharedDistrict.mpp;
    if (dist) {
      c.imageSmoothingEnabled = mpp > DIST_MPP * 1.1;
      c.imageSmoothingQuality = 'medium';
      // Only the visible part, so a deep zoom does not scale the whole picture.
      const vx0 = Math.max(dx0, 0), vy0 = Math.max(dz0, 0), vx1 = Math.min(dx1, W), vy1 = Math.min(dz1, H);
      if (vx1 > vx0 && vy1 > vy0) {
        const k = mpp / DIST_MPP;
        c.drawImage(dist, (vx0 - dx0) * k, (vy0 - dz0) * k, (vx1 - vx0) * k, (vy1 - vy0) * k, vx0, vy0, vx1 - vx0, vy1 - vy0);
      }
      c.imageSmoothingEnabled = false;
    }
    // Marching border.
    c.lineWidth = 2;
    c.setLineDash([4, 4]);
    c.lineDashOffset = -((this.t * 8) | 0);
    c.strokeStyle = INK; c.strokeRect(Math.round(dx0) - 1, Math.round(dz0) - 1, Math.round(dx1 - dx0) + 2, Math.round(dz1 - dz0) + 2);
    c.strokeStyle = blink ? COL.playable : COL.playable2;
    c.strokeRect(Math.round(dx0) - 1, Math.round(dz0) - 1, Math.round(dx1 - dx0) + 2, Math.round(dz1 - dz0) + 2);
    c.setLineDash([]);

    const occ = new Occ(W, H);
    // Chapter 1 title over the district, on a plate; reserved first so nothing covers it.
    const tx = Math.round((Math.max(dx0, 4) + Math.min(dx1, W - 4)) / 2);
    const ty = Math.round(dz0 - 26);
    let title = false;
    if (ty > 30 && ty < H) { title = true; occ.force(tx - 80, ty - 4, 160, 26); }
    // Stations (Tokyo; the district has its own).
    for (const st of STATIONS) {
      if (st.x > ex0 && st.x < ex1 && st.z > ez0 && st.z < ez1) continue;
      const x = Math.round(this.sx(st.x)), y = Math.round(this.sy(st.z));
      if (x < -40 || y < -10 || x > W + 40 || y > H + 10) continue;
      c.fillStyle = INK; c.fillRect(x - 2, y - 2, 5, 5);
      c.fillStyle = '#e8e0ff'; c.fillRect(x - 1, y - 1, 3, 3);
      if (mpp < 30) {
        const w = TINY.width(st.name);
        if (occ.take(x + 4, y - 2, w + 2, 7)) text(c, TINY, st.name, x + 5, y - 2, '#b9a6e6', 1, INK);
      }
    }
    // Locked chapter labels.
    for (const d of DISTRICTS) {
      const x = Math.round(this.sx(d.x)), y = Math.round(this.sy(d.z));
      if (x < -80 || y < -40 || x > W + 80 || y > H + 40) continue;
      const big = d.r / mpp > 26;
      c.drawImage(PADLOCK_L, x - 6, y - (big ? 18 : 6));
      if (big) {
        const w = FONT.width(d.name);
        if (occ.take(x - w / 2 - 2, y - 2, w + 4, 22)) {
          textC(c, FONT, d.name, x, y - 2, COL.lockText, 1, INK);
          textC(c, TINY, `CHAPTER ${d.chapter} - LOCKED`, x, y + 9, C.brass, 1, INK);
        }
      } else if (occ.take(x - 30, y + 7, 60, 14)) {
        textC(c, TINY, d.name, x, y + 8, COL.lockText, 1, INK);
        textC(c, TINY, `CH ${d.chapter}`, x, y + 15, C.brass, 1, INK);
      }
    }
    // Landmarks of Tokyo.
    for (const l of LANDMARKS) {
      const sp = LM_SPRITES[l.kind];
      const x = Math.round(this.sx(l.x)), y = Math.round(this.sy(l.z));
      if (!sp || x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      c.drawImage(sp, x - (sp.width >> 1), y - sp.height + 2);
      if (mpp < 25) {
        const w = TINY.width(l.name);
        if (occ.take(x - w / 2 - 1, y + 3, w + 2, 7)) textC(c, TINY, l.name, x, y + 4, C.peach, 1, INK);
      }
    }

    if (title) {
      const w = FONT.width('SHIBUYA + HARAJUKU') + 16;
      panel(c, tx - (w >> 1), ty - 4, w, 26, COL.playable);
      textC(c, FONT, 'SHIBUYA + HARAJUKU', tx, ty + 1, COL.playable, 1, INK, true);
      textC(c, TINY, 'CHAPTER 1 - PLAYABLE NOW', tx, ty + 12, C.yellow, 1, null);
    }
    const placed = this.layoutPois(g, occ);
    // Neighbourhood names, close up.
    if (mpp < 4) {
      for (const d of g.map.districts) {
        const x = Math.round(this.sx(d.x)), y = Math.round(this.sy(d.z));
        if (x < 0 || y < 0 || x > W || y > H) continue;
        const w = TINY.width(d.name);
        if (occ.take(x - w / 2 - 1, y - 1, w + 2, 7)) textC(c, TINY, d.name, x, y, '#ffffff', 1, INK);
      }
    }

    this.drawPois(g, placed, blink);
    this.drawWaypoint(g, blink);
    this.drawPlayer(g, blink);
    this.drawChrome(g);
  }

  /** Which POIs get an icon (most important first, no overlaps); fills the hit list. */
  private layoutPois(g: Game, occ: Occ): Poi[] {
    const W = this.W, H = this.H;
    const list = this.pois(g);
    const order = list.map((_p, i) => i).sort((a, b) => prio(list[a]) - prio(list[b]));
    this.hits.length = 0;
    const wpId = g.progress.waypoint?.poi;
    // At city scale only the big things show; close up, everything.
    const maxPrio = this.mpp > 14 ? 1 : this.mpp > 6 ? 3 : this.mpp > 2.5 ? 4 : 9;
    const out: Poi[] = [];
    for (const i of order) {
      const p = list[i];
      const forced = p === this.hover || p.id === wpId || p === this.sel;
      if (prio(p) > maxPrio && !forced) continue;
      const x = Math.round(this.sx(p.x)), y = Math.round(this.sy(p.z));
      if (x < -6 || y < -6 || x > W + 6 || y > H + 6) continue;
      if (!occ.take(x - 5, y - 5, 11, 11) && !forced) continue;
      out.push(p);
      this.hits.push({ x, y, poi: p });
    }
    return out;
  }

  private drawPois(g: Game, list: Poi[], blink: number): void {
    const c = this.ctx, lvl = g.progress.level;
    const wpId = g.progress.waypoint?.poi;
    for (const p of list) {
      const forced = p === this.hover || p.id === wpId || p === this.sel;
      const x = Math.round(this.sx(p.x)), y = Math.round(this.sy(p.z));
      const locked = lvl < p.unlockLevel;
      const alt = p.kind === 'gang' && p.name.startsWith('BOSO');
      const sp = icon(p.kind, locked, alt);
      const lift = p.kind === 'mission' && !locked && blink ? 1 : 0;
      c.drawImage(sp, x - 5, y - 5 - lift);
      if (locked) c.drawImage(PADLOCK_S, x + 2, y + 1);
      if (forced) {
        c.strokeStyle = p.id === wpId ? COL.waypoint : '#ffffff';
        c.lineWidth = 1;
        c.strokeRect(x - 6.5, y - 6.5, 13, 13);
      }
    }
  }

  private drawWaypoint(g: Game, blink: number): void {
    const wp = g.progress.waypoint;
    if (!wp) return;
    const c = this.ctx;
    const x = Math.round(this.sx(wp.x)), y = Math.round(this.sy(wp.z));
    // Pulsing ring and a flag.
    const r = 6 + ((this.t * 10) % 6);
    c.strokeStyle = COL.waypoint; c.lineWidth = 1;
    c.beginPath(); c.arc(x + 0.5, y + 0.5, r, 0, Math.PI * 2); c.stroke();
    c.fillStyle = INK; c.fillRect(x - 1, y - 14, 3, 15); c.fillRect(x + 1, y - 15, 9, 8);
    c.fillStyle = '#ffffff'; c.fillRect(x, y - 13, 1, 13);
    c.fillStyle = blink ? '#ffffff' : COL.waypoint; c.fillRect(x + 1, y - 14, 8, 6);
  }

  private drawPlayer(g: Game, blink: number): void {
    const c = this.ctx;
    const [px, pz, hd] = this.playerPos(g);
    const x = Math.round(this.sx(px)) + 0.5, y = Math.round(this.sy(pz)) + 0.5;
    const ca = Math.cos(hd), sa = Math.sin(hd);
    const pt = (u: number, v: number): [number, number] => [x + u * ca - v * sa, y + u * sa + v * ca];
    const tri = [pt(7, 0), pt(-5, -5), pt(-2, 0), pt(-5, 5)];
    c.beginPath(); c.moveTo(...tri[0]); for (let i = 1; i < 4; i++) c.lineTo(...tri[i]); c.closePath();
    c.fillStyle = COL.player; c.fill();
    c.strokeStyle = blink ? '#ffffff' : INK; c.lineWidth = 1.5; c.stroke();
    if (this.mpp > 10) {
      c.strokeStyle = COL.player; c.lineWidth = 1;
      c.beginPath(); c.arc(x, y, 10 + ((this.t * 12) % 8), 0, Math.PI * 2); c.stroke();
    }
  }

  private drawChrome(g: Game): void {
    const c = this.ctx, W = this.W, H = this.H;
    // Title bar.
    panel(c, 4, 4, W - 8, 22, C.pink);
    text(c, FONT, 'TOKYO', 12, 11, C.yellow, 1, INK, true);
    text(c, FONT, '東京', 56, 9, C.pink, 1, INK);
    textC(c, TINY, 'ONLY CHAPTER 1 - SHIBUYA + HARAJUKU - IS PLAYABLE', W / 2, 12, C.mint, 1, null);
    const lv = `LV ${g.progress.level}`;
    text(c, FONT, lv, W - 12 - FONT.width(lv), 11, C.cyan, 1, INK);

    // Legend.
    const kinds = ['mission', 'gunshop', 'gang', 'landmark', 'station', 'hospital', 'police', 'konbini', 'food', 'arcade', 'karaoke', 'shop', 'department', 'shrine', 'museum', 'library'];
    const lh = 12, cols = H > 300 ? 1 : 2, rows = Math.ceil((kinds.length + 6) / cols);
    const lw = cols * 70 + 10, lhh = rows * lh + 22;
    const lx = 4, ly = H - lhh - 18;
    if (ly > 30) {
      panel(c, lx, ly, lw, lhh, C.lilac);
      text(c, TINY, 'LEGEND', lx + 8, ly + 7, C.yellow, 1, null);
      const entries: [HTMLCanvasElement, string][] = kinds.map((k) => [icon(k, false), kindOf(k).label]);
      entries.push([icon('shop', true), 'LOCKED (LV)'], [BLD[0], 'OPEN BUILDING'], [BLD[1], 'STAFF ONLY'], [BLD[2], 'LOCKED BLDG']);
      let i = 0;
      for (const [sp, label] of entries) {
        const ex = lx + 8 + (i % cols) * 70, ey = ly + 16 + ((i / cols) | 0) * lh;
        c.drawImage(sp, ex, ey);
        if (label === 'LOCKED (LV)') c.drawImage(PADLOCK_S, ex + 7, ey + 6);
        text(c, TINY, label, ex + 14, ey + 3, '#ffffff', 1, null);
        i++;
      }
      const ey = ly + 16 + ((i / cols) | 0) * lh + (i % cols ? lh : 0);
      c.fillStyle = COL.waypoint; c.fillRect(lx + 10, ey, 5, 4); c.fillStyle = '#ffffff'; c.fillRect(lx + 9, ey, 1, 9);
      text(c, TINY, 'WAYPOINT', lx + 22, ey + 2, '#ffffff', 1, null);
      c.drawImage(PADLOCK_L, lx + 8 + (cols - 1) * 70, ey + (cols > 1 ? -1 : lh - 1));
      text(c, TINY, 'FUTURE CHAPTER', lx + 22 + (cols - 1) * 70, ey + (cols > 1 ? 2 : lh + 2), '#ffffff', 1, null);
    }

    // Key help.
    panel(c, 4, H - 16, W - 8, 13, C.lilac);
    textC(c, TINY, 'CLICK SET/CLEAR WAYPOINT   TAB NEXT PLACE   ENTER GO THERE   SCROLL/+- ZOOM   DRAG/ARROWS PAN   C CENTRE   M/ESC CLOSE', W / 2, H - 12, C.dim, 1, null);

    // Scale bar.
    const target = 60 * this.mpp, nice = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000];
    const len = nice.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a));
    const px = Math.round(len / this.mpp), bx = W - 12 - px, by = H - 26;
    c.fillStyle = INK; c.fillRect(bx - 1, by - 1, px + 2, 4);
    c.fillStyle = '#ffffff'; c.fillRect(bx, by, px, 2);
    c.fillStyle = C.pink; c.fillRect(bx, by, Math.round(px / 2), 2);
    const lab = len >= 1000 ? `${len / 1000} KM` : `${len} M`;
    text(c, TINY, lab, bx + px - TINY.width(lab), by - 8, '#ffffff', 1, INK);

    // Waypoint status (top left, under the title).
    const wp = g.progress.waypoint;
    if (wp) {
      const [px2, pz2] = this.playerPos(g);
      const s = `WAYPOINT: ${wp.label.toUpperCase()}  ${Math.round(Math.hypot(wp.x - px2, wp.z - pz2) / 10) * 10}M`;
      text(c, TINY, s, 10, 32, COL.waypoint, 1, INK);
    }

    // Hover / selection tooltip.
    const h = this.hover;
    if (h) {
      const x = Math.round(this.sx(h.x)), y = Math.round(this.sy(h.z));
      const locked = g.progress.level < h.unlockLevel;
      const [px2, pz2] = this.playerPos(g);
      const dist = Math.round(Math.hypot(h.x - px2, h.z - pz2) / 10) * 10;
      const l1 = h.name.length > 30 ? `${h.name.slice(0, 29)}.` : h.name;
      const l2 = `${kindOf(h.kind).label}  ${dist}M`;
      const l3 = locked ? `LOCKED - REACH LEVEL ${h.unlockLevel}` : h.kind === 'gang' ? 'DANGER - ENTER AT YOUR OWN RISK' : 'OPEN NOW';
      const l4 = g.progress.waypoint?.poi === h.id ? 'CLICK: CLEAR WAYPOINT   ENTER: GO THERE' : 'CLICK: SET WAYPOINT   ENTER: GO THERE';
      const w = Math.max(FONT.width(l1), TINY.width(l3), TINY.width(l4)) + 16;
      let bx2 = x + 10, by2 = y - 46;
      if (bx2 + w > W - 4) bx2 = x - 10 - w;
      if (by2 < 30) by2 = y + 10;
      panel(c, bx2, by2, w, 44, locked ? '#8a83aa' : kindOf(h.kind).fill);
      text(c, FONT, l1, bx2 + 8, by2 + 6, '#ffffff', 1, null);
      text(c, TINY, l2, bx2 + 8, by2 + 17, C.lilac, 1, null);
      text(c, TINY, l3, bx2 + 8, by2 + 25, locked ? '#ff6a8a' : C.mint, 1, null);
      text(c, TINY, l4, bx2 + 8, by2 + 33, C.dim, 1, null);
    } else if (this.mx >= 0 && !this.down && this.game) {
      // Over a locked chapter?
      const wx = this.cx + (this.mx - W / 2) * this.mpp, wz = this.cz + (this.my - H / 2) * this.mpp;
      const d = DISTRICTS.find((d) => Math.hypot(d.x - wx, d.z - wz) < d.r * 0.9);
      if (d) {
        const s = `${d.name} - CHAPTER ${d.chapter} - LOCKED`;
        const w = TINY.width(s) + 14;
        panel(c, Math.min(W - w - 4, Math.round(this.mx) + 8), Math.round(this.my) - 18, w, 14, '#8a83aa');
        text(c, TINY, s, Math.min(W - w - 4, Math.round(this.mx) + 8) + 7, Math.round(this.my) - 14, '#ffffff', 1, null);
      }
    }

    if (this.flashT > 0) {
      const w = FONT.width(this.flash) + 20;
      panel(c, Math.round((W - w) / 2), 34, w, 18, C.hot);
      textC(c, FONT, this.flash, W / 2, 39, C.yellow, 1, null);
    }
  }
}

/** Coarse occupancy grid (4 px cells) so labels and icons do not pile up. */
class Occ {
  private readonly g: Uint8Array;
  private readonly w: number;
  private readonly h: number;
  constructor(W: number, H: number) { this.w = Math.ceil(W / 4) + 1; this.h = Math.ceil(H / 4) + 1; this.g = new Uint8Array(this.w * this.h); }
  private range(x: number, y: number, w: number, h: number): [number, number, number, number] {
    return [Math.max(0, Math.floor(x / 4)), Math.max(0, Math.floor(y / 4)), Math.min(this.w - 1, Math.floor((x + w - 1) / 4)), Math.min(this.h - 1, Math.floor((y + h - 1) / 4))];
  }
  take(x: number, y: number, w: number, h: number): boolean {
    const [a, b, c, d] = this.range(x, y, w, h);
    for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) if (this.g[j * this.w + i]) return false;
    this.force(x, y, w, h);
    return true;
  }
  force(x: number, y: number, w: number, h: number): void {
    const [a, b, c, d] = this.range(x, y, w, h);
    for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) this.g[j * this.w + i] = 1;
  }
}

import type { Game } from '../game/game';
import { AI, CAR, isLaw, isLawCar, KIND, ST } from '../game/types';
import type { Grid } from '../grid';
import { AK, ENTRY, ENTRY_NAMES, RC, type CityMap } from '../map';

/**
 * Round pixel-art minimap (bottom-right), north up, centred on the player.
 *
 * The whole district is painted once into an offscreen canvas at MAP_MPP metres per pixel. Each frame
 * is one drawImage of that into a small low-res canvas (scaled up by CSS with image-rendering: pixelated),
 * a few dozen 2-3 px dots, and a pre-rasterised brass frame on top. Nothing is allocated per frame, and
 * the frame is skipped entirely when nothing visible changed.
 *
 * Buildings are colour-coded by whether you can walk in: green = public, amber = staff only, grey = no.
 */

const MAP_MPP = 1.5; // metres per pixel of the pre-rendered district
const INK = '#1b0f3a';
const COL = {
  beyond: '#1d1440',
  ground: '#271d4c',
  park: '#3c8f6a', forest: '#2c7558', water: '#56b8f0', parking: '#433c7c', railYard: '#3a2e66',
  pitch: '#4fa070', shrine: '#7f6a4c', construction: '#6e4f5e', platform: '#8b7cb6',
  foot: '#8d73b3', service: '#6863a6', minor: '#7d79bb', tertiary: '#9792cf', secondary: '#aca7df',
  primary: '#c6c0ef', trunk: '#e2dafa', motorway: '#ffd2f0',
  rail: '#d9c9ff', railBed: '#4b3c78',
  closed: '#615a84', closedEdge: '#3e3760',
  enter: '#6dff9e', enterEdge: '#23a95c',
  staff: '#ffc44a', staffEdge: '#b07a14',
  locked: '#a0629a', lockedEdge: '#5e2f63',
  waypoint: '#6af2ff', mission: '#fff27a',
  player: '#fff04a',
  cop: '#5f86ff', copRed: '#ff3b5c', copBlue: '#3b7bff',
  brass: '#e8b54a', brassHi: '#ffe39a', brassLo: '#9b6a24',
  pink: '#ff7ad9', mint: '#8affc1', cyan: '#6af2ff', white: '#ffffff',
  gear: '#ffc933', ronin: '#ff4fd8', hostilePed: '#ff5a3a',
} as const;

// ------------------------------------------------------------------ 3x5 pixel font
const FONT: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '$': '011110010011110', '~': '011010010110110', '!': '010010010000010',
};
const GLYPH = new Uint16Array(128);
for (const k in FONT) GLYPH[k.charCodeAt(0)] = parseInt(FONT[k], 2);

/** Door letter per ENTRY type (the legend under the map explains the colours). */
const DOOR_CHAR = new Uint8Array(16);
{
  const L: [number, string][] = [
    [ENTRY.konbini, 'K'], [ENTRY.shop, '$'], [ENTRY.department, 'D'], [ENTRY.cafe, 'C'], [ENTRY.restaurant, 'R'],
    [ENTRY.library, 'L'], [ENTRY.station, 'S'], [ENTRY.hotel, 'H'], [ENTRY.office, 'O'], [ENTRY.shrine, 'T'],
    [ENTRY.karaoke, '~'], [ENTRY.arcade, 'G'], [ENTRY.museum, 'M'],
  ];
  for (const [t, c] of L) DOOR_CHAR[t] = c.charCodeAt(0);
}

function glyph(ctx: CanvasRenderingContext2D, code: number, x: number, y: number): void {
  if (code === 32) return;
  const g = GLYPH[code] || GLYPH[33];
  for (let i = 0; i < 15; i++) if (g & (1 << (14 - i))) ctx.fillRect(x + (i % 3), y + ((i / 3) | 0), 1, 1);
}

/** Text with a 1 px ink outline. Only used when the INSIDE panel changes, never per frame. */
function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string): void {
  ctx.fillStyle = INK;
  ctx.fillRect(x - 1, y - 1, s.length * 4 + 1, 7);
  ctx.fillStyle = color;
  for (let i = 0; i < s.length; i++) glyph(ctx, s.charCodeAt(i), x + i * 4, y);
}

const STYLE = `
#mm-wrap { position: fixed; right: 14px; bottom: 12px; z-index: 12; pointer-events: auto; cursor: pointer;
  display: flex; flex-direction: column; align-items: center; gap: 4px; font-family: 'Press Start 2P', monospace; }
#mm-wrap canvas#minimap { position: static; inset: auto; display: block; image-rendering: pixelated; image-rendering: crisp-edges;
  filter: drop-shadow(3px 3px 0 ${INK}); }
#mm-wrap .mm-info { min-height: 10px; font-size: 8px; line-height: 10px; color: ${COL.mint}; white-space: nowrap; max-width: 100%;
  overflow: hidden; text-overflow: ellipsis; text-shadow: 1px 0 ${INK}, -1px 0 ${INK}, 0 1px ${INK}, 0 -1px ${INK}, 1px 1px ${INK}, -1px -1px ${INK}; }
#mm-wrap .mm-legend { font-size: 7px; line-height: 9px; color: #fff; background: rgba(27, 15, 58, 0.82); padding: 3px 5px 2px;
  box-shadow: 0 0 0 2px ${INK}, 3px 3px 0 2px ${INK}; white-space: nowrap; }
#mm-wrap .mm-legend i { display: inline-block; width: 7px; height: 7px; margin: 0 3px 0 6px; vertical-align: -1px; box-shadow: 0 0 0 1px ${INK}; }
#mm-wrap .mm-legend i:first-child { margin-left: 0; }
#mm-wrap.mm-hide-legend .mm-legend { display: none; }
`;

export class Minimap {
  readonly root: HTMLCanvasElement;
  readonly wrap: HTMLDivElement;
  private readonly info: HTMLDivElement;
  private readonly ctx: CanvasRenderingContext2D;
  /** The pre-rendered district (its door buildings repainted when the player level changes what is locked). */
  private mapCv: HTMLCanvasElement;
  private mapLevel = -1;
  /** Per door: 1 = locked at the current level. */
  private doorLock: Uint8Array;
  private readonly ex0: number;
  private readonly ez0: number;
  private readonly ex1: number;
  private readonly ez1: number;
  /** Doors, flat: x, z; type; 1 = public, 0 = staff only; owning building. */
  private readonly doorX: Float32Array;
  private readonly doorZ: Float32Array;
  private readonly doorT: Uint8Array;
  private readonly doorPub: Uint8Array;
  private readonly doorB: Int32Array;
  private readonly doorN: number;
  /** Letter occupancy (cells of 5x7 px) so door letters never overlap. */
  private occ = new Uint8Array(1);
  private occW = 1;

  private res = 96;
  private ri = 42; // radius of the map disc in canvas pixels
  private clip: Path2D = new Path2D();
  private frameCv: HTMLCanvasElement = document.createElement('canvas');
  private readonly arrows: HTMLCanvasElement;
  private readonly hints: HTMLCanvasElement;
  private readonly wpArrows: HTMLCanvasElement;
  private static readonly ARROW = 11;

  private visible = false;
  private lastKey = NaN;
  private nearest = -1;
  private nearestCheckX = 1e9;
  private nearestCheckZ = 1e9;
  private infoText = '';
  private interiorB = -2;
  private interiorPath: Path2D | null = null;
  private interiorCx = 0;
  private interiorCz = 0;
  private interiorMpp = 1;
  private interiorCol: string = COL.closed;

  constructor(parent: HTMLElement, readonly map: CityMap, readonly grid: Grid) {
    void grid;
    if (!document.getElementById('mm-style')) {
      const st = document.createElement('style');
      st.id = 'mm-style';
      st.textContent = STYLE;
      document.head.appendChild(st);
    }
    this.wrap = document.createElement('div');
    this.wrap.id = 'mm-wrap';
    this.root = document.createElement('canvas');
    this.root.id = 'minimap';
    this.info = document.createElement('div');
    this.info.className = 'mm-info';
    const legend = document.createElement('div');
    legend.className = 'mm-legend';
    legend.innerHTML = `<i style="background:${COL.enter}"></i>OPEN<i style="background:${COL.staff}"></i>STAFF<i style="background:${COL.locked}"></i>LOCKED<i style="background:${COL.closed}"></i>CLOSED`;
    legend.title = 'Click the map to hide the legend';
    this.wrap.append(this.root, this.info, legend);
    this.wrap.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.wrap.classList.toggle('mm-hide-legend'); });
    parent.appendChild(this.wrap);
    const ctx = this.root.getContext('2d');
    if (!ctx) throw new Error('minimap: no 2d context');
    this.ctx = ctx;

    const [x0, z0, x1, z1] = map.extent;
    this.ex0 = x0; this.ez0 = z0; this.ex1 = x1; this.ez1 = z1;

    let n = 0;
    for (const b of map.buildings) if (b.entry) n++;
    this.doorN = n;
    this.doorX = new Float32Array(n); this.doorZ = new Float32Array(n);
    this.doorT = new Uint8Array(n); this.doorPub = new Uint8Array(n); this.doorB = new Int32Array(n);
    n = 0;
    map.buildings.forEach((b, i) => {
      if (!b.entry) return;
      this.doorX[n] = b.entry.x; this.doorZ[n] = b.entry.z; this.doorT[n] = b.entry.type;
      this.doorPub[n] = b.entry.public ? 1 : 0; this.doorB[n] = i; n++;
    });

    this.doorLock = new Uint8Array(n);
    // Painted once here (the loading screen); level changes only repaint the buildings with doors.
    this.mapCv = renderDistrict(map, MAP_MPP, (i) => { const e = map.buildings[i].entry; return !e ? 0 : e.public ? 1 : 2; });
    sharedDistrict.canvas = this.mapCv;
    this.arrows = Minimap.arrowSheet(COL.player, INK);
    this.hints = Minimap.arrowSheet(COL.mint, INK);
    this.wpArrows = Minimap.arrowSheet(COL.waypoint, INK);
    this.layout();
    addEventListener('resize', () => { this.layout(); this.lastKey = NaN; });
  }

  show(on: boolean): void {
    this.visible = on;
    this.wrap.style.display = on ? '' : 'none';
    this.lastKey = NaN;
  }

  // ------------------------------------------------------------------ layout and frame
  private layout(): void {
    const css = Math.max(132, Math.min(320, Math.min(innerWidth * 0.16, innerHeight * 0.26)));
    const pix = Math.max(2, Math.round(css / 96));
    let res = Math.round(css / pix);
    res -= res & 1;
    this.res = res;
    this.ri = res / 2 - 6;
    this.root.width = res; this.root.height = res;
    this.root.style.width = this.root.style.height = `${res * pix}px`;
    this.wrap.style.width = `${res * pix}px`;
    const p = new Path2D();
    p.arc(res / 2, res / 2, this.ri + 0.5, 0, Math.PI * 2);
    this.clip = p;
    this.frameCv = this.buildFrame();
    this.occW = Math.ceil(res / 5);
    this.occ = new Uint8Array(this.occW * Math.ceil(res / 7));
  }

  /** The brass ring, rasterised pixel by pixel so it stays crisp when scaled up. */
  private buildFrame(): HTMLCanvasElement {
    const res = this.res, c = res / 2, ri = this.ri;
    const cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(res, res);
    const rgb = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const ink = rgb(INK), hi = rgb(COL.brassHi), mid = rgb(COL.brass), lo = rgb(COL.brassLo);
    for (let y = 0; y < res; y++) for (let x = 0; x < res; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy);
      let col: number[] | null = null;
      if (d >= ri + 0.5 && d < ri + 1.5) col = ink;
      else if (d >= ri + 1.5 && d < ri + 4.5) {
        // Light from the top-left: highlight there, shadow bottom-right, a bevel on the inner edge.
        const l = (-dx - dy) / (d * Math.SQRT2);
        col = d < ri + 2.5 ? (l > 0.2 ? mid : lo) : l > 0.45 ? hi : l < -0.45 ? lo : mid;
      } else if (d >= ri + 4.5 && d < ri + 5.6) col = ink;
      if (!col) continue;
      const o = (y * res + x) * 4;
      img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // Pastel rivets around the ring (skipping north, where the N plate sits).
    const accents = [COL.pink, COL.mint, COL.cyan];
    for (let k = 1; k < 8; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 4, r = ri + 3;
      const x = Math.round(c + Math.cos(a) * r - 1), y = Math.round(c + Math.sin(a) * r - 1);
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 4, 4);
      ctx.fillStyle = accents[k % 3]; ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = COL.white; ctx.fillRect(x, y, 1, 1);
    }
    // N plate at the top.
    const px = c - 4, py = c - ri - 6;
    ctx.fillStyle = INK; ctx.fillRect(px - 1, py - 1, 9, 9);
    ctx.fillStyle = COL.pink; ctx.fillRect(px, py, 7, 7);
    ctx.fillStyle = INK;
    const N = ['10001', '11001', '10101', '10011', '10001'];
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (N[j][i] === '1') ctx.fillRect(px + 1 + i, py + 1 + j, 1, 1);
    return cv;
  }

  /** 16 rotations of a pixel arrowhead (pointing along +x at index 0), one sheet. */
  private static arrowSheet(fill: string, edge: string): HTMLCanvasElement {
    const S = Minimap.ARROW, c = S / 2;
    const cv = document.createElement('canvas');
    cv.width = S * 16; cv.height = S;
    const ctx = cv.getContext('2d')!;
    const poly = [4.6, 0, -3.6, -3.6, -1.6, 0, -3.6, 3.6];
    const inside = (x: number, y: number) => {
      let r = false;
      for (let i = 0, j = 3; i < 4; j = i++) {
        const xi = poly[i * 2], yi = poly[i * 2 + 1], xj = poly[j * 2], yj = poly[j * 2 + 1];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
      }
      return r;
    };
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, ca = Math.cos(a), sa = Math.sin(a);
      const m = new Uint8Array(S * S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c;
        if (inside(dx * ca + dy * sa, -dx * sa + dy * ca)) m[y * S + x] = 1;
      }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        if (m[y * S + x]) { ctx.fillStyle = fill; ctx.fillRect(k * S + x, y, 1, 1); continue; }
        let nb = false;
        for (let oy = -1; oy <= 1 && !nb; oy++) for (let ox = -1; ox <= 1; ox++) {
          const xx = x + ox, yy = y + oy;
          if (xx >= 0 && yy >= 0 && xx < S && yy < S && m[yy * S + xx]) { nb = true; break; }
        }
        if (nb) { ctx.fillStyle = edge; ctx.fillRect(k * S + x, y, 1, 1); }
      }
    }
    return cv;
  }

  // ------------------------------------------------------------------ per frame
  update(g: Game): void {
    if (!this.visible) return;
    if (g.progress.level !== this.mapLevel) this.relock(g);
    const p = g.player, car = p.car;
    const inside = g.interior;
    const now = performance.now();
    const blink = ((now / 180) | 0) & 1;

    let cx: number, cz: number, mpp: number;
    if (inside) {
      if (inside.building !== this.interiorB) this.enterBuilding(inside.building, inside.name, inside.type);
      cx = this.interiorCx; cz = this.interiorCz; mpp = this.interiorMpp;
    } else {
      if (this.interiorB !== -2) { this.interiorB = -2; this.interiorPath = null; }
      cx = car ? car.x : p.x; cz = car ? car.z : p.z;
      // About 150 m of radius on foot, widening as the camera pulls back in fast cars.
      mpp = Math.max(1.5, Math.min(14, Math.round(((g.viewR || 62) * 2.4 / this.ri) * 20) / 20));
    }
    const qx = Math.round(cx / mpp), qz = Math.round(cz / mpp);
    cx = qx * mpp; cz = qz * mpp;

    const heading = car ? car.heading : p.heading;
    const dir = ((Math.round((heading / (Math.PI * 2)) * 16) % 16) + 16) % 16;
    if (!inside) {
      this.findNearest(car ? car.x : p.x, car ? car.z : p.z);
      this.waypointInfo(g, car ? car.x : p.x, car ? car.z : p.z);
    }

    // Change key: the view, the arrow, the blink phase, and every dot we would draw.
    const half = this.res / 2, rr = this.ri * this.ri;
    let key = qx * 73856093 ^ qz * 19349663;
    key = key * 31 + mpp * 1000 + dir * 7 + blink * 3 + (inside ? 11 : 0) + g.wanted * 13;
    if (!inside) {
      for (const c of g.chars) {
        if (!c.active || c.state === ST.dead || c.state === ST.inCar || c === p) continue;
        if (!isLaw(c.kind) && c.kind !== KIND.yakuza && c.kind !== KIND.biker && !c.hostile) continue;
        const x = Math.round(half + (c.x - cx) / mpp), y = Math.round(half + (c.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) < rr) key = (key * 31 + x * 977 + y + (c.hostile ? 7 : 0)) | 0;
      }
      for (const c of g.cars) {
        if (!c.active || !isLawCar(c.type) || c.hp <= 0) continue;
        const x = Math.round(half + (c.x - cx) / mpp), y = Math.round(half + (c.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) < rr) key = (key * 31 + x * 977 + y + c.ai * 5) | 0;
      }
      for (const h of g.army.helis) {
        if (!h.active) continue;
        key = (key * 31 + Math.round(half + (h.x - cx) / mpp) * 977 + Math.round(half + (h.z - cz) / mpp)) | 0;
      }
      for (const k of g.pickups) key = (key * 31 + (k.active ? 1 : 2)) | 0;
      key = (key * 31 + this.nearest) | 0;
      const wp = g.progress.waypoint;
      if (wp) key = (key * 31 + Math.round(wp.x) * 7 + Math.round(wp.z) * 13 + 5) | 0;
      for (const q of g.progress.pois) if (q.kind === 'mission') key = (key * 31 + Math.round(q.x) + Math.round(q.z) * 3) | 0;
    }
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx, res = this.res;
    ctx.clearRect(0, 0, res, res);
    ctx.save();
    ctx.clip(this.clip);
    ctx.fillStyle = COL.beyond;
    ctx.fillRect(0, 0, res, res);
    this.blit(cx, cz, mpp);

    if (inside) {
      ctx.fillStyle = 'rgba(20, 10, 44, 0.6)';
      ctx.fillRect(0, 0, res, res);
      if (this.interiorPath) {
        ctx.fillStyle = this.interiorCol; ctx.fill(this.interiorPath);
        ctx.strokeStyle = blink ? COL.white : INK; ctx.lineWidth = 1; ctx.stroke(this.interiorPath);
      }
      ctx.drawImage(this.insideLabel, 0, 0);
    } else {
      // Gang turfs.
      for (const t of g.turfs) {
        const x = half + (t.x - cx) / mpp, y = half + (t.z - cz) / mpp, r = t.r / mpp;
        if (Math.hypot(x - half, y - half) > r + this.ri) continue;
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = t.kind === KIND.yakuza ? COL.gear : COL.ronin;
        ctx.globalAlpha = 0.14; ctx.fill();
        ctx.strokeStyle = ctx.fillStyle; ctx.globalAlpha = 0.55; ctx.lineWidth = 1; ctx.stroke();
        ctx.globalAlpha = 1;
      }
      this.drawDoors(cx, cz, mpp, blink);
      // Pickups.
      for (const k of g.pickups) {
        if (!k.active) continue;
        const x = Math.round(half + (k.x - cx) / mpp), y = Math.round(half + (k.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) >= rr) continue;
        ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, 4, 4);
        ctx.fillStyle = k.color; ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      // Gang members (dim) and anyone hostile (bright, outlined, blinking), in faction colours.
      for (const c of g.chars) {
        if (!c.active || c.state === ST.dead || c.state === ST.inCar || c === p || isLaw(c.kind)) continue;
        if (c.kind !== KIND.yakuza && c.kind !== KIND.biker && !c.hostile) continue;
        const x = Math.round(half + (c.x - cx) / mpp), y = Math.round(half + (c.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) >= rr) continue;
        const col = c.kind === KIND.yakuza ? COL.gear : c.kind === KIND.biker ? COL.ronin : COL.hostilePed;
        if (c.hostile) {
          ctx.fillStyle = blink ? COL.copRed : INK; ctx.fillRect(x - 2, y - 2, 5, 5);
          ctx.fillStyle = col; ctx.fillRect(x - 1, y - 1, 3, 3);
        } else {
          ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
        }
      }
      // Cops on foot, then patrol cars.
      const alarm = g.wanted > 0;
      const copCol = alarm ? (blink ? COL.copRed : COL.copBlue) : COL.cop;
      for (const c of g.chars) {
        if (!c.active || !isLaw(c.kind) || c.state === ST.dead || c.state === ST.inCar) continue;
        const x = Math.round(half + (c.x - cx) / mpp), y = Math.round(half + (c.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) >= rr) continue;
        ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, 4, 4);
        ctx.fillStyle = copCol; ctx.fillRect(x - 1, y - 1, 2, 2);
      }
      for (const c of g.cars) {
        if (!c.active || !isLawCar(c.type) || c.hp <= 0 || c === car) continue;
        const x = Math.round(half + (c.x - cx) / mpp), y = Math.round(half + (c.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) >= rr) continue;
        const chase = c.ai === AI.chase;
        const big = c.type === CAR.tank ? 1 : 0;
        ctx.fillStyle = INK; ctx.fillRect(x - 3 - big, y - 3 - big, 6 + big * 2, 6 + big * 2);
        ctx.fillStyle = chase ? (blink ? COL.copRed : COL.copBlue) : COL.cop; ctx.fillRect(x - 2 - big, y - 2 - big, 4 + big * 2, 4 + big * 2);
        ctx.fillStyle = chase ? (blink ? COL.copBlue : COL.copRed) : COL.white; ctx.fillRect(x - 1, y - 2 - big, 2, 1);
      }
      // Gunships: a blinking cross.
      for (const h of g.army.helis) {
        if (!h.active) continue;
        const x = Math.round(half + (h.x - cx) / mpp), y = Math.round(half + (h.z - cz) / mpp);
        if ((x - half) * (x - half) + (y - half) * (y - half) >= rr) continue;
        ctx.fillStyle = INK; ctx.fillRect(x - 4, y - 1, 9, 3); ctx.fillRect(x - 1, y - 4, 3, 9);
        ctx.fillStyle = blink ? COL.copRed : COL.white; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7);
      }
      this.drawMissions(g, cx, cz, mpp, blink);
      // Player arrow.
      const S = Minimap.ARROW;
      ctx.drawImage(this.arrows, dir * S, 0, S, S, half - (S >> 1) - 1, half - (S >> 1) - 1, S, S);
      if (g.progress.waypoint) this.drawWaypoint(g, cx, cz, mpp, blink);
      else this.drawHint(cx, cz, mpp);
    }
    ctx.restore();
    ctx.drawImage(this.frameCv, 0, 0);
  }

  /** One drawImage of the visible part of the pre-rendered district. */
  private blit(cx: number, cz: number, mpp: number): void {
    const half = this.res / 2;
    const wx0 = cx - half * mpp, wz0 = cz - half * mpp, wx1 = cx + half * mpp, wz1 = cz + half * mpp;
    const ax0 = Math.max(wx0, this.ex0), az0 = Math.max(wz0, this.ez0), ax1 = Math.min(wx1, this.ex1), az1 = Math.min(wz1, this.ez1);
    if (ax1 <= ax0 || az1 <= az0) return;
    const s = 1 / MAP_MPP, ctx = this.ctx;
    ctx.imageSmoothingEnabled = mpp > MAP_MPP * 1.05;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(this.mapCv,
      (ax0 - this.ex0) * s, (az0 - this.ez0) * s, (ax1 - ax0) * s, (az1 - az0) * s,
      (ax0 - wx0) / mpp, (az0 - wz0) / mpp, (ax1 - ax0) / mpp, (az1 - az0) / mpp);
    ctx.imageSmoothingEnabled = false;
  }

  private drawDoors(cx: number, cz: number, mpp: number, blink: number): void {
    if (this.doorN === 0) return;
    const ctx = this.ctx, half = this.res / 2, lim = (this.ri - 2) * (this.ri - 2);
    const letters = mpp < 5;
    if (letters) this.occ.fill(0);
    // Dots for every door in view, then letters where there is room (nearest door first).
    for (let i = 0; i < this.doorN; i++) {
      const x = Math.round(half + (this.doorX[i] - cx) / mpp), y = Math.round(half + (this.doorZ[i] - cz) / mpp);
      if ((x - half) * (x - half) + (y - half) * (y - half) >= lim) continue;
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = this.doorCol(i); ctx.fillRect(x, y, 1, 1);
    }
    if (!letters) return;
    if (this.nearest >= 0) this.letter(this.nearest, cx, cz, mpp, blink);
    for (let i = 0; i < this.doorN; i++) if (i !== this.nearest) this.letter(i, cx, cz, mpp, 0);
  }

  /** A door letter on a little ink tag just above the door, if there is room for it. */
  private letter(i: number, cx: number, cz: number, mpp: number, blink: number): void {
    const half = this.res / 2, lim = (this.ri - 4) * (this.ri - 4);
    const x = Math.round(half + (this.doorX[i] - cx) / mpp), y = Math.round(half + (this.doorZ[i] - cz) / mpp);
    if ((x - half) * (x - half) + (y - half) * (y - half) >= lim) return;
    const lx = x - 1, ly = y - 7, ow = this.occW, oh = (this.occ.length / ow) | 0;
    const c0 = Math.max(0, Math.floor((lx - 1) / 5)), c1 = Math.min(ow - 1, Math.floor((lx + 3) / 5));
    const r0 = Math.max(0, Math.floor((ly - 1) / 7)), r1 = Math.min(oh - 1, Math.floor((ly + 5) / 7));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (this.occ[r * ow + c]) return;
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.occ[r * ow + c] = 1;
    const ctx = this.ctx, near = i === this.nearest;
    ctx.fillStyle = near && blink ? COL.white : INK; ctx.fillRect(lx - 1, ly - 1, 5, 7);
    ctx.fillStyle = near && blink ? INK : this.doorCol(i);
    glyph(ctx, DOOR_CHAR[this.doorT[i]], lx, ly);
    ctx.fillStyle = INK; ctx.fillRect(x, ly + 6, 1, 1);
  }

  /** Arrow at the rim toward the nearest enterable door when it is off the map. */
  private drawHint(cx: number, cz: number, mpp: number): void {
    const i = this.nearest;
    if (i < 0) return;
    const dx = this.doorX[i] - cx, dz = this.doorZ[i] - cz;
    const d = Math.hypot(dx, dz) / mpp;
    if (d < this.ri - 4) return;
    const a = Math.atan2(dz, dx), half = this.res / 2, r = this.ri - 5, S = Minimap.ARROW;
    const k = ((Math.round((a / (Math.PI * 2)) * 16) % 16) + 16) % 16;
    this.ctx.drawImage(this.hints, k * S, 0, S, S, Math.round(half + Math.cos(a) * r) - (S >> 1), Math.round(half + Math.sin(a) * r) - (S >> 1), S, S);
  }

  /** Nearest door within 120 m, rechecked only after the player moves a few metres. */
  private findNearest(x: number, z: number): void {
    if (Math.abs(x - this.nearestCheckX) + Math.abs(z - this.nearestCheckZ) < 3) return;
    this.nearestCheckX = x; this.nearestCheckZ = z;
    let best = -1, bd = 120 * 120;
    for (let i = 0; i < this.doorN; i++) {
      if (this.doorLock[i]) continue;
      const dx = this.doorX[i] - x, dz = this.doorZ[i] - z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = i; }
    }
    this.nearest = best;
    let s = '';
    if (best >= 0) {
      const e = this.map.buildings[this.doorB[best]].entry!;
      const dist = Math.round(Math.sqrt(bd) / 10) * 10;
      s = `${this.doorPub[best] ? 'ENTER' : 'STAFF'}: ${(e.name || ENTRY_NAMES[e.type] || '').toUpperCase()}${dist >= 20 ? ` ${dist}M` : ''}`;
    }
    this.setInfo(s, best >= 0 && !this.doorPub[best] ? COL.staff : COL.enter);
  }

  private doorCol(i: number): string {
    return this.doorLock[i] ? COL.locked : this.doorPub[i] ? COL.enter : COL.staff;
  }

  /** Recomputes which doors are locked at the player's level and repaints the district to match. */
  private relock(g: Game): void {
    this.mapLevel = g.progress.level;
    const gun = new Uint8Array(this.map.buildings.length);
    for (const d of g.indoor.doors) if (d.gun) gun[d.b] = 1;
    const lockB = new Uint8Array(this.map.buildings.length);
    for (let i = 0; i < this.doorN; i++) {
      const b = this.doorB[i];
      this.doorLock[i] = g.progress.doorUnlocked(this.doorT[i], !!gun[b]) ? 0 : 1;
      lockB[b] = this.doorLock[i];
    }
    this.mapCv = renderDistrict(this.map, MAP_MPP, (i) => {
      const e = this.map.buildings[i].entry;
      return !e ? 0 : lockB[i] ? 3 : e.public ? 1 : 2;
    }, this.mapCv ?? undefined);
    sharedDistrict.canvas = this.mapCv;
    sharedDistrict.version++;
    this.nearestCheckX = 1e9;
    this.lastKey = NaN;
  }

  /** Mission markers: a blinking star tag. */
  private drawMissions(g: Game, cx: number, cz: number, mpp: number, blink: number): void {
    const ctx = this.ctx, half = this.res / 2, lim = (this.ri - 3) * (this.ri - 3);
    for (const q of g.progress.pois) {
      if (q.kind !== 'mission') continue;
      const x = Math.round(half + (q.x - cx) / mpp), y = Math.round(half + (q.z - cz) / mpp);
      if ((x - half) * (x - half) + (y - half) * (y - half) >= lim) continue;
      const locked = g.progress.level < q.unlockLevel;
      ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 4, 5, 7);
      ctx.fillStyle = locked ? COL.locked : blink ? COL.white : COL.mission;
      glyph(ctx, 33, x - 1, y - 3);
    }
  }

  /** The map waypoint: a blinking flag, or an arrow on the rim when it is off the disc. */
  private drawWaypoint(g: Game, cx: number, cz: number, mpp: number, blink: number): void {
    const wp = g.progress.waypoint!;
    const ctx = this.ctx, half = this.res / 2;
    const dx = wp.x - cx, dz = wp.z - cz, d = Math.hypot(dx, dz) / mpp;
    if (d < this.ri - 5) {
      const x = Math.round(half + dx / mpp), y = Math.round(half + dz / mpp);
      ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 8, 3, 9); ctx.fillRect(x + 1, y - 9, 6, 6);
      ctx.fillStyle = COL.white; ctx.fillRect(x, y - 7, 1, 7);
      ctx.fillStyle = blink ? COL.white : COL.waypoint; ctx.fillRect(x + 1, y - 8, 5, 4);
      return;
    }
    const a = Math.atan2(dz, dx), r = this.ri - 5, S = Minimap.ARROW;
    const k = ((Math.round((a / (Math.PI * 2)) * 16) % 16) + 16) % 16;
    ctx.drawImage(this.wpArrows, k * S, 0, S, S, Math.round(half + Math.cos(a) * r) - (S >> 1), Math.round(half + Math.sin(a) * r) - (S >> 1), S, S);
  }

  /** With a waypoint set, the line under the map shows it and its distance instead of the nearest door. */
  private waypointInfo(g: Game, x: number, z: number): void {
    const wp = g.progress.waypoint;
    if (!wp) { if (this.wpShown) { this.wpShown = false; this.nearestCheckX = 1e9; this.findNearest(x, z); } return; }
    this.wpShown = true;
    const dist = Math.round(Math.hypot(wp.x - x, wp.z - z) / 10) * 10;
    this.setInfo(`> ${wp.label.toUpperCase()} ${dist}M`, COL.waypoint);
  }
  private wpShown = false;

  private setInfo(s: string, color: string): void {
    if (s === this.infoText) return;
    this.infoText = s;
    this.info.textContent = s;
    this.info.style.color = color;
  }

  // ------------------------------------------------------------------ inside a building
  private insideLabel: HTMLCanvasElement = document.createElement('canvas');

  private enterBuilding(bi: number, name: string, type: number): void {
    this.interiorB = bi;
    const b = this.map.buildings[bi];
    const res = this.res, half = res / 2;
    if (b) {
      let r = 4;
      for (let i = 0; i < b.ring.length; i += 2) r = Math.max(r, Math.hypot(b.ring[i] - b.cx, b.ring[i + 1] - b.cz));
      this.interiorCx = b.cx; this.interiorCz = b.cz;
      this.interiorMpp = Math.max(MAP_MPP * 0.5, (r * 1.7) / this.ri);
      const p = new Path2D(), m = this.interiorMpp;
      const X = (v: number) => half + (v - b.cx) / m, Z = (v: number) => half + (v - b.cz) / m;
      p.moveTo(X(b.ring[0]), Z(b.ring[1]));
      for (let i = 2; i < b.ring.length; i += 2) p.lineTo(X(b.ring[i]), Z(b.ring[i + 1]));
      p.closePath();
      this.interiorPath = p;
      this.interiorCol = b.entry && !b.entry.public ? COL.staff : COL.enter;
    } else {
      this.interiorPath = null;
      this.interiorMpp = 2;
    }
    // Pixel label: INSIDE at the top, the place type at the bottom.
    const cv = document.createElement('canvas');
    cv.width = cv.height = res;
    const ctx = cv.getContext('2d')!;
    const top = 'INSIDE';
    text(ctx, top, Math.round(half - top.length * 2), Math.round(half - this.ri * 0.62), COL.white);
    const kind = (ENTRY_NAMES[type] ?? '').replace(/[^A-Z$~! ]/g, '');
    const fit = Math.floor((this.ri * 1.5) / 4);
    const low = kind.length > fit ? kind.slice(0, fit) : kind;
    if (low) text(ctx, low, Math.round(half - low.length * 2), Math.round(half + this.ri * 0.5), this.interiorCol);
    this.insideLabel = cv;
    const label = (name || b?.entry?.name || ENTRY_NAMES[type] || 'BUILDING').toUpperCase();
    this.setInfo(`INSIDE: ${label}`, COL.white);
    this.nearestCheckX = 1e9; // re-evaluate the door hint when we come back out
  }
}

// ------------------------------------------------------------------ the district, once
/** The district as the minimap last painted it (lock colours current), shared with the world map. */
export const sharedDistrict = { canvas: null as HTMLCanvasElement | null, mpp: MAP_MPP, version: 0 };

/**
 * Paints the whole district at `mpp` metres per pixel: land use, roads, rail, and buildings coloured by
 * `group(building index)`: 0 closed, 1 enter, 2 staff only, 3 locked (needs a higher level).
 * With `onto` (a canvas this made before), only buildings with doors and the expressway over them are
 * repainted: that is all a change of level can change, and a tenth of the work.
 */
export function renderDistrict(m: CityMap, mpp: number, group: (i: number) => number, onto?: HTMLCanvasElement): HTMLCanvasElement {
  const s = 1 / mpp;
  const [ex0, ez0, ex1, ez1] = m.extent;
  const cv = onto ?? document.createElement('canvas');
  if (!onto) {
    cv.width = Math.ceil((ex1 - ex0) * s);
    cv.height = Math.ceil((ez1 - ez0) * s);
  }
  const ctx = cv.getContext('2d')!;
  ctx.setTransform(s, 0, 0, s, -ex0 * s, -ez0 * s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  const ringPath = (r: Float32Array) => {
    ctx.moveTo(r[0], r[1]);
    for (let i = 2; i < r.length; i += 2) ctx.lineTo(r[i], r[i + 1]);
    ctx.closePath();
  };
  const linePath = (p: Float32Array) => {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  };

  // Roads by class, minor first so arterials draw on top.
  const V = m.verts;
  const roadCol = (c: number) =>
    c === RC.motorway ? COL.motorway : c === RC.trunk ? COL.trunk : c === RC.primary ? COL.primary : c === RC.secondary ? COL.secondary
      : c === RC.tertiary ? COL.tertiary : c === RC.minor ? COL.minor : c === RC.service ? COL.service : COL.foot;
  const roadPath = (v: number[]) => {
    ctx.moveTo(V[v[0] * 2], V[v[0] * 2 + 1]);
    for (let i = 1; i < v.length; i++) ctx.lineTo(V[v[i] * 2], V[v[i] * 2 + 1]);
  };
  const drawRoads = (elevated: boolean) => {
    for (let c = RC.steps; c >= RC.motorway; c--) {
      const foot = c >= RC.foot;
      for (const r of m.roads) {
        if (r.cls !== c || r.elevated !== elevated) continue;
        const w = foot ? 1.6 : Math.max(4, r.w * 1.15 + 1.5);
        ctx.beginPath(); roadPath(r.v);
        if (elevated) { ctx.strokeStyle = INK; ctx.globalAlpha = 0.5; ctx.lineWidth = w + 3; ctx.stroke(); ctx.globalAlpha = 0.8; }
        ctx.strokeStyle = roadCol(c); ctx.lineWidth = w; ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }
  };
  // Buildings in four groups, each one path.
  const drawBuildings = (doorsOnly: boolean) => {
    const groups: [number, string, string][] = [[0, COL.closed, COL.closedEdge], [3, COL.locked, COL.lockedEdge], [2, COL.staff, COL.staffEdge], [1, COL.enter, COL.enterEdge]];
    const grp = m.buildings.map((b, i) => (doorsOnly && !b.entry ? -1 : group(i)));
    for (const [g, fill, edge] of groups) {
      ctx.beginPath();
      m.buildings.forEach((b, i) => { if (grp[i] === g) ringPath(b.ring); });
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = edge; ctx.lineWidth = g === 0 ? 0.8 : 1.4; ctx.stroke();
    }
  };
  if (onto) {
    drawBuildings(true);
    drawRoads(true);
    return cv;
  }
  ctx.fillStyle = COL.ground;
  ctx.fillRect(ex0, ez0, ex1 - ex0, ez1 - ez0);

  // Areas, big land uses first so water and plazas sit on top.
  const areaCol: Record<number, string> = {
    [AK.forest]: COL.forest, [AK.park]: COL.park, [AK.pitch]: COL.pitch, [AK.shrine]: COL.shrine,
    [AK.parking]: COL.parking, [AK.rail]: COL.railYard, [AK.construction]: COL.construction, [AK.water]: COL.water,
  };
  for (const k of [AK.forest, AK.park, AK.shrine, AK.pitch, AK.rail, AK.parking, AK.construction, AK.water]) {
    ctx.fillStyle = areaCol[k];
    ctx.beginPath();
    for (const a of m.areas) if (a.kind === k) ringPath(a.ring);
    ctx.fill('evenodd');
  }
  ctx.strokeStyle = COL.water;
  for (const r of m.rivers) { ctx.lineWidth = Math.max(3, r.w); ctx.beginPath(); linePath(r.pts); ctx.stroke(); }

  drawRoads(false);

  // Rail: a dark bed with a dashed light track.
  ctx.strokeStyle = COL.railBed; ctx.lineWidth = 6;
  ctx.beginPath(); for (const r of m.rail) linePath(r.pts); ctx.stroke();
  ctx.strokeStyle = COL.rail; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
  ctx.beginPath(); for (const r of m.rail) linePath(r.pts); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COL.platform;
  ctx.beginPath(); for (const p of m.platforms) ringPath(p); ctx.fill();

  drawBuildings(false);

  // The expressway passes over everything.
  drawRoads(true);
  return cv;
}

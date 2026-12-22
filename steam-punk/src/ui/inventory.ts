import type { Game } from '../game/game';
import { gearEffects, Q, QUALITY, scrapValue, SLOTS, STAT_NAMES, type Item } from '../game/gear';
import { drawDoll } from './creator';
import { bitsFromRows, C, FONT, INK, panel, PixelLayer, shade, text, textC, textR, TINY, wrap } from './pixel';

/** 1-bit slot icons (also drawn on items, in their quality colour). */
const ICONS: string[][] = [
  ['.#####.', '#######', '##...##', '#.#.#.#', '#.....#', '##...##', '.#...#.'], // head
  ['#.....#', '.#...#.', '..#.#..', '...#...', '..###..', '.#####.', '..###..'], // neck
  ['##...##', '#######', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.'], // chest
  ['.#.#.#.', '.#.#.#.', '##.#.#.', '#######', '#######', '.#####.', '..###..'], // hands
  ['.......', '.......', '#######', '##.#.##', '#######', '.......', '.......'], // waist
  ['#######', '#######', '###.###', '##...##', '##...##', '##...##', '##...##'], // legs
  ['..###..', '..###..', '..###..', '..###..', '..#####', '.######', '#######'], // feet
  ['..###..', '.#...#.', '#.....#', '#.....#', '#.....#', '.#...#.', '..###..'], // ring
];
const ICON_BITS = ICONS.map((r) => bitsFromRows(r));
/** Paper-doll order: four slots down each side, like an MMO character pane. */
const LEFT = [0, 1, 2, 4], RIGHT = [3, 5, 6, 7];
const STAT_COL = ['#ff8a6a', '#8fb4ff', '#8affc1', '#fff27a'];
const RED = '#ff6a8a';
const BAG_COLS = 6;

interface Cell { kind: 'worn' | 'bag'; i: number; x: number; y: number; s: number; }

/**
 * Character and bags (key I, game.overlay === 'inventory'). Left: the fighter with eight gear slots
 * and what the gear adds up to. Right: 24 bag slots. Arrows/mouse select, E/Enter/click equips from the
 * bags or takes off what is worn, X scraps a bag item for yen (epics and up ask twice).
 */
export class Inventory {
  private root: HTMLElement;
  private layer: PixelLayer;
  private game: Game | null = null;
  private drawn = false;
  private t = 0;
  private last = performance.now();
  private sel: { kind: 'worn' | 'bag'; i: number } = { kind: 'bag', i: 0 };
  private confirm = -1;
  private toast: { msg: string; col: string; t: number } | null = null;
  private cells: Cell[] = [];

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'inventory';
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14;overflow:hidden';
    app.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'inventory-layer');

    addEventListener('keydown', (e) => {
      if (!this.open()) return;
      const dirs: Record<string, [number, number]> = {
        ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
      };
      const d = dirs[e.code];
      const eat = () => { e.stopImmediatePropagation(); e.preventDefault(); };
      if (e.code === 'Escape' && this.confirm >= 0) { eat(); this.confirm = -1; return; }
      if (d) { eat(); this.move(d[0], d[1]); return; }
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') { eat(); if (!e.repeat) this.use(); return; }
      if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') { eat(); if (!e.repeat) this.scrap(); }
    }, { capture: true });

    const toLogical = (e: PointerEvent) => {
      const r = this.layer.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / this.layer.k, y: (e.clientY - r.top) / this.layer.k };
    };
    this.root.addEventListener('pointermove', (e) => {
      if (!this.open()) return;
      const p = toLogical(e);
      const hit = this.hit(p.x, p.y);
      if (hit && (hit.kind !== this.sel.kind || hit.i !== this.sel.i)) { this.sel = { kind: hit.kind, i: hit.i }; this.confirm = -1; }
    });
    this.root.addEventListener('pointerdown', (e) => {
      if (!this.open()) return;
      e.preventDefault();
      const p = toLogical(e);
      const hit = this.hit(p.x, p.y);
      if (!hit) return;
      this.sel = { kind: hit.kind, i: hit.i };
      if (e.button === 2) this.scrap(); else this.use();
    });
    this.root.addEventListener('contextmenu', (e) => { if (this.open()) e.preventDefault(); });
  }

  private open(): boolean { const g = this.game; return !!g && g.overlay === 'inventory' && g.phase === 'play'; }

  private hit(x: number, y: number): Cell | null {
    for (const c of this.cells) if (x >= c.x - 1 && x <= c.x + c.s + 1 && y >= c.y - 1 && y <= c.y + c.s + 1) return c;
    return null;
  }

  private move(dx: number, dy: number): void {
    const cur = this.cells.find((c) => c.kind === this.sel.kind && c.i === this.sel.i);
    if (!cur) return;
    let best: Cell | null = null, bs = 1e9;
    for (const c of this.cells) {
      if (c === cur) continue;
      const vx = c.x - cur.x, vy = c.y - cur.y;
      const along = vx * dx + vy * dy;
      if (along <= 2) continue;
      const sc = along + Math.abs(vx * dy - vy * dx) * 2.5;
      if (sc < bs) { bs = sc; best = c; }
    }
    if (best) { this.sel = { kind: best.kind, i: best.i }; this.confirm = -1; }
  }

  private item(): Item | null {
    const gear = this.game?.progress.gear;
    if (!gear) return null;
    return this.sel.kind === 'worn' ? gear.worn[this.sel.i] : gear.bags[this.sel.i];
  }

  private use(): void {
    const g = this.game;
    if (!g) return;
    const gear = g.progress.gear;
    const it = this.item();
    this.confirm = -1;
    if (!it) return;
    if (this.sel.kind === 'bag') {
      gear.equip(g, this.sel.i);
      this.toast = { msg: `EQUIPPED ${it.name}`, col: QUALITY[it.q].color, t: 1.6 };
      g.sfx.pickup();
    } else if (gear.unequip(g, this.sel.i)) {
      this.toast = { msg: `TOOK OFF ${it.name}`, col: C.dim, t: 1.4 };
    } else this.toast = { msg: 'BAGS ARE FULL', col: RED, t: 1.4 };
  }

  private scrap(): void {
    const g = this.game;
    if (!g || this.sel.kind !== 'bag') return;
    const it = this.item();
    if (!it) return;
    if (it.q >= Q.epic && this.confirm !== this.sel.i) { this.confirm = this.sel.i; return; }
    this.confirm = -1;
    const v = g.progress.gear.scrap(g, this.sel.i);
    this.toast = { msg: `SCRAPPED FOR YEN ${v.toLocaleString('en-US')}`, col: C.mint, t: 1.6 };
    g.sfx.coin();
  }

  update(g: Game): void {
    this.game = g;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.t += dt;
    this.last = now;
    const L = this.layer;
    const resized = L.fit();
    if (!this.open()) {
      if (this.drawn || resized) { L.ctx.clearRect(0, 0, L.w, L.h); this.drawn = false; this.root.style.pointerEvents = 'none'; this.confirm = -1; }
      return;
    }
    if (!this.drawn) this.root.style.pointerEvents = 'auto';
    this.drawn = true;
    g.progress.gear.fresh = false;
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    this.draw(g);
  }

  private slotBox(c: CanvasRenderingContext2D, it: Item | null, slot: number, x: number, y: number, s: number, on: boolean): void {
    const qc = it ? QUALITY[it.q].color : '#4a3c80';
    c.fillStyle = INK; c.fillRect(x - 1, y - 1, s + 2, s + 2);
    c.fillStyle = on ? C.white : qc; c.fillRect(x, y, s, s);
    c.fillStyle = it ? shade(qc, 0.22) : '#1c1240'; c.fillRect(x + 1, y + 1, s - 2, s - 2);
    if (it && it.q >= Q.rare) {
      // Rare and up shimmer along the frame.
      const k = Math.floor((this.t * 20 + slot * 7) % ((s - 2) * 4));
      c.fillStyle = '#ffffff';
      const e = s - 2, side = Math.floor(k / e), o = k % e;
      const px = side === 0 ? x + 1 + o : side === 1 ? x + s - 2 : side === 2 ? x + s - 2 - o : x + 1;
      const py = side === 0 ? y + 1 : side === 1 ? y + 1 + o : side === 2 ? y + s - 2 : y + s - 2 - o;
      c.fillRect(px, py, 1, 1);
    }
    const b = ICON_BITS[slot];
    c.drawImage(b.fill(it ? qc : '#3d2f70'), Math.round(x + s / 2 - b.w / 2), Math.round(y + s / 2 - b.h / 2));
  }

  private draw(g: Game): void {
    const L = this.layer, c = L.ctx, W = L.w, H = L.h;
    const gear = g.progress.gear;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(12,6,30,0.78)';
    c.fillRect(0, 0, W, H);
    const X0 = 4, Y0 = 4, PW = W - 8, PH = H - 8;
    panel(c, X0, Y0, PW, PH, C.brass, '#1d1140');
    c.fillStyle = '#3a2470';
    c.fillRect(X0 + 3, Y0 + 3, PW - 6, 18);
    text(c, FONT, 'CHARACTER', X0 + 8, Y0 + 8, C.yellow, 1, INK, true);
    text(c, FONT, `${g.avatar.name || 'FIGHTER'}  LV ${g.progress.level}`, X0 + 92, Y0 + 8, C.white);
    textR(c, FONT, `\u00a5${Math.floor(g.money).toLocaleString('en-US')}`, X0 + PW - 8, Y0 + 8, C.mint);

    this.cells = [];
    const S = 20, gap = 4;
    // ------------------------------------------------ the fighter and the eight slots
    const leftW = Math.min(220, Math.round(PW * 0.42));
    const lx = X0 + 8, top = Y0 + 30;
    const dollS = PH > 300 ? 2 : 1;
    const dollW = 60 * dollS, dollH = 98 * dollS;
    const dollX = Math.round(lx + leftW / 2 - dollW / 2), dollY = top;
    c.fillStyle = 'rgba(255,122,217,0.08)';
    c.fillRect(lx + S + 6, top - 2, leftW - 2 * (S + 6), dollH + 4);
    const doll = drawDoll(g.avatar, true, this.t);
    c.drawImage(doll, 0, 0, doll.width, doll.height, dollX, dollY, dollW, dollH);
    const rowGap = Math.max(S + gap, Math.floor((dollH - S) / 3));
    LEFT.forEach((slot, k) => this.cells.push({ kind: 'worn', i: slot, x: lx, y: top + k * rowGap, s: S }));
    RIGHT.forEach((slot, k) => this.cells.push({ kind: 'worn', i: slot, x: lx + leftW - S, y: top + k * rowGap, s: S }));

    // Stats under the doll.
    const t = gear.stats();
    let sy = top + dollH + 10;
    c.fillStyle = shade(C.brass, 0.4); c.fillRect(lx, sy - 4, leftW, 1);
    const eff = gearEffects(t);
    for (let k = 0; k < 4; k++) {
      text(c, TINY, STAT_NAMES[k], lx, sy, STAT_COL[k], 1, null);
      textR(c, TINY, String(t[k]), lx + 60, sy, C.white, 1, null);
      text(c, TINY, eff[k], lx + 66, sy, C.dim, 1, null);
      sy += 8;
    }
    if (sy < Y0 + PH - 20) text(c, TINY, `HP ${Math.round(g.progress.stats.maxHp)}   ARMOUR CAP ${Math.round(g.progress.stats.armorMax)}`, lx, sy + 2, C.lilac, 1, null);

    // ------------------------------------------------ bags
    const bx = X0 + leftW + 22, by = top + 10;
    text(c, TINY, `BAGS  ${gear.bags.filter(Boolean).length}/${gear.bags.length}`, bx, top, C.lilac, 1, null);
    gear.bags.forEach((_, i) => this.cells.push({ kind: 'bag', i, x: bx + (i % BAG_COLS) * (S + gap), y: by + Math.floor(i / BAG_COLS) * (S + gap), s: S }));

    // Draw every cell.
    for (const cell of this.cells) {
      const it = cell.kind === 'worn' ? gear.worn[cell.i] : gear.bags[cell.i];
      const on = cell.kind === this.sel.kind && cell.i === this.sel.i && (this.t * 3 | 0) % 2 === 0;
      this.slotBox(c, it, cell.kind === 'worn' ? cell.i : it ? it.slot : 0, cell.x, cell.y, cell.s, on);
      if (!it && cell.kind === 'bag') { c.fillStyle = '#1c1240'; c.fillRect(cell.x + 1, cell.y + 1, cell.s - 2, cell.s - 2); }
      if (cell.kind === 'worn' && !it) textC(c, TINY, SLOTS[cell.i].slice(0, 4), cell.x + S / 2, cell.y + S + 2, '#5a4c98', 1, null);
    }

    // ------------------------------------------------ tooltip for the selection
    const tipX = bx, tipY = by + 4 * (S + gap) + 6, tipW = Math.min(PW - (bx - X0) - 10, BAG_COLS * (S + gap) + 60);
    const it = this.item();
    if (it) this.tooltip(c, g, it, tipX, tipY, tipW, Y0 + PH - 16 - tipY);
    else if (this.sel.kind === 'worn') text(c, TINY, `${SLOTS[this.sel.i]}: NOTHING WORN`, tipX, tipY + 4, C.dim, 1, null);
    else text(c, TINY, 'EMPTY BAG SLOT', tipX, tipY + 4, C.dim, 1, null);

    // Footer.
    const fy = Y0 + PH - 11;
    const tst = this.toast;
    if (tst) textC(c, TINY, tst.msg, X0 + PW / 2, fy - 10, tst.col, 1, null);
    text(c, TINY, 'ARROWS MOVE   E/CLICK WEAR OR TAKE OFF   X/RIGHT-CLICK SCRAP   I/ESC CLOSE', X0 + 8, fy, C.dim, 1, null);
  }

  /** An MMO-style item card: name, binding, slot, item level, stats, flavour, and a comparison. */
  private tooltip(c: CanvasRenderingContext2D, g: Game, it: Item, x: number, y: number, w: number, h: number): void {
    const qc = QUALITY[it.q].color;
    panel(c, x, y, w, h, qc, '#0d0820');
    const ix = x + 6, cols = Math.floor((w - 12) / 4);
    let cy = y + 6;
    for (const line of wrap(it.name, Math.floor((w - 12) / 8))) { text(c, FONT, line, ix, cy, qc, 1, INK); cy += 10; }
    text(c, TINY, 'SOULBOUND', ix, cy, C.white, 1, null); cy += 7;
    text(c, TINY, SLOTS[it.slot], ix, cy, C.white, 1, null);
    textR(c, TINY, QUALITY[it.q].name, x + w - 6, cy, qc, 1, null); cy += 7;
    text(c, TINY, `ITEM LEVEL ${it.ilvl}`, ix, cy, C.yellow, 1, null); cy += 9;
    for (let k = 0; k < 4; k++) if (it.st[k]) { text(c, TINY, `+${it.st[k]} ${STAT_NAMES[k]}`, ix, cy, C.white, 1, null); cy += 7; }
    if (it.flavor) { cy += 2; for (const l of wrap(`"${it.flavor}"`, cols)) { text(c, TINY, l, ix, cy, C.yellow, 1, null); cy += 7; } }
    // Against what is worn in that slot.
    if (this.sel.kind === 'bag') {
      const on = g.progress.gear.worn[it.slot];
      cy += 3;
      if (!on) { text(c, TINY, 'SLOT EMPTY - WEAR IT', ix, cy, C.mint, 1, null); cy += 7; }
      else {
        text(c, TINY, `VS ${on.name}`.slice(0, cols), ix, cy, C.dim, 1, null); cy += 7;
        let dx = ix;
        for (let k = 0; k < 4; k++) {
          const d = it.st[k] - on.st[k];
          if (!d) continue;
          const s = `${d > 0 ? '+' : ''}${d} ${STAT_NAMES[k].slice(0, 3)}`;
          dx += text(c, TINY, s, dx, cy, d > 0 ? C.mint : RED, 1, null) + 6;
        }
        cy += 7;
      }
    }
    const by = y + h - 10;
    if (this.sel.kind === 'bag') {
      if (this.confirm === this.sel.i) {
        c.fillStyle = (this.t * 3 | 0) % 2 ? RED : '#b8345a'; c.fillRect(ix - 2, by - 3, w - 8, 10);
        textC(c, TINY, `X AGAIN TO SCRAP ${QUALITY[it.q].name}`, x + w / 2, by, C.white, 1, null);
      } else textR(c, TINY, `SCRAP \u00a5${scrapValue(it).toLocaleString('en-US')}`.replace('\u00a5', 'YEN '), x + w - 6, by, C.dim, 1, null);
    }
  }
}

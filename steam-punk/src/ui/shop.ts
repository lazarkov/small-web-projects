import type { Game } from '../game/game';
import { blocked } from '../interior/shops';
import { C, FONT, INK, panel, PixelLayer, sprite, text, textC, textR, TINY } from './pixel';

/** A yen sign the size of the 8 px font (Press Start 2P has none in our glyph range). */
const YEN = ['#.....#', '.#...#.', '..#.#..', '.#####.', '...#...', '.#####.', '...#...', '...#...'];
const yens = new Map<string, HTMLCanvasElement>();
const yen = (col: string) => {
  let s = yens.get(col);
  if (!s) { s = sprite(YEN, { '#': col }); yens.set(col, s); }
  return s;
};

/** Draws ¥ + amount right-aligned to x; returns the width. */
function price(c: CanvasRenderingContext2D, n: number, x: number, y: number, col: string): number {
  const w = textR(c, FONT, String(n), x, y, col);
  c.drawImage(yen(col), x - w - 9, y - 1);
  return w + 9;
}

/**
 * The shop counter menu (game.shop), an arcade panel in the middle of the screen: the shop's name,
 * the keeper, your yen, the list with a blinking cursor, and the selected item's blurb.
 * Keys are handled in src/interior/shops.ts; this only draws, and catches Esc so it closes the menu
 * instead of pausing the game.
 */
export class ShopMenu {
  private root: HTMLElement;
  private layer: PixelLayer;
  private game: Game | null = null;
  private drawn = false;
  private t = 0;
  private last = performance.now();

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'shop';
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:12;overflow:hidden';
    app.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'shop-layer');
    // Esc at the counter leaves the counter, not the game: swallow it before Input sees it.
    addEventListener('keydown', (e) => {
      const g = this.game;
      if (e.code === 'Escape' && g?.shop && g.phase === 'play') {
        e.stopImmediatePropagation();
        g.shop = null;
      }
    }, { capture: true });
  }

  update(g: Game): void {
    this.game = g;
    const now = performance.now();
    this.t += Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const L = this.layer;
    const resized = L.fit();
    const s = g.shop;
    if (!s || g.phase !== 'play') {
      if (this.drawn || resized) { L.ctx.clearRect(0, 0, L.w, L.h); this.drawn = false; }
      return;
    }
    this.drawn = true;
    const c = L.ctx, W = L.w, H = L.h;
    c.clearRect(0, 0, W, H);

    const rows = s.items.length, rowH = 12;
    const pw = Math.min(W - 16, 260), ph = 44 + rows * rowH + 30;
    const x = Math.round((W - pw) / 2), y = Math.max(8, Math.round((H - ph) / 2) - 16);
    panel(c, x, y, pw, ph, C.pink);
    // Header: name, keeper, wallet.
    c.fillStyle = C.hot;
    c.fillRect(x + 3, y + 3, pw - 6, 14);
    textC(c, FONT, s.title.length > 28 ? s.title.slice(0, 28) : s.title, x + pw / 2, y + 6, C.yellow, 1, INK);
    text(c, TINY, s.keeper, x + 8, y + 22, C.cyan, 1, null);
    text(c, TINY, 'YOU HAVE', x + pw - 92, y + 22, C.dim, 1, null);
    price(c, g.money, x + pw - 8, y + 21, C.mint);
    c.fillStyle = C.lilac;
    c.fillRect(x + 6, y + 31, pw - 12, 1);

    // The list.
    const blink = (this.t * 3 | 0) % 2 === 0;
    let why: string | null = null;
    for (let i = 0; i < rows; i++) {
      const it = s.items[i];
      const ry = y + 36 + i * rowH;
      const sel = i === s.sel;
      const no = blocked(g, it);
      if (sel) {
        why = no;
        c.fillStyle = 'rgba(255,122,217,0.35)';
        c.fillRect(x + 5, ry - 2, pw - 10, rowH);
        if (blink) text(c, FONT, '>', x + 7, ry, C.yellow);
      }
      // A colour chip for the item, then name and price.
      c.fillStyle = INK; c.fillRect(x + 16, ry, 6, 7);
      c.fillStyle = it.color; c.fillRect(x + 17, ry + 1, 4, 5);
      const col = no ? (no === 'OWNED' ? C.dim : '#b89ad8') : sel ? C.white : C.lilac;
      text(c, FONT, it.name, x + 26, ry, col);
      if (no === 'OWNED') textR(c, TINY, 'OWNED', x + pw - 8, ry + 1, C.dim, 1, null);
      else price(c, it.price, x + pw - 8, ry, no === 'NOT ENOUGH YEN' ? '#ff6a8a' : sel ? C.yellow : C.brass);
    }

    // Footer: what the selected thing does, or why you can't have it; the keys.
    const fy = y + 36 + rows * rowH + 4;
    c.fillStyle = C.lilac;
    c.fillRect(x + 6, fy - 2, pw - 12, 1);
    const cur = s.items[s.sel];
    const note = why;
    text(c, TINY, note ? note : cur.desc, x + 8, fy + 3, note ? '#ff6a8a' : C.white, 1, null);
    text(c, TINY, 'W/S PICK   E BUY   ESC LEAVE', x + 8, fy + 13, C.dim, 1, null);
  }
}

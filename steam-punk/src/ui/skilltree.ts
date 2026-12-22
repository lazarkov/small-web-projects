import type { Game } from '../game/game';
import { BRANCHES, effectLines, ownedCapstone, skill, SKILLS, skillStatus, type SkillNode, type SkillStatus } from '../game/skills';
import { MAX_LEVEL } from '../game/progress';
import { bitsFromRows, C, FONT, gear, INK, panel, PixelLayer, shade, text, textC, textR, TINY, wrap } from './pixel';

const RED = '#ff6a8a';
const DARK = '#2a1d55';
const LINE_OFF = '#3d2f70';

/** 1-bit icons per branch, the capstone crown and the seal lock. */
const ICONS: Record<string, string[]> = {
  brawler: ['.##.##..', '########', '########', '#######.', '.######.', '..####..', '..####..'],
  gun: ['...#...', '.#####.', '.#.#.#.', '###.###', '.#.#.#.', '.#####.', '...#...'],
  wheel: ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'],
  hustler: ['#.....#', '.#...#.', '..#.#..', '.#####.', '...#...', '.#####.', '...#...'],
  moves: ['..##...', '..##...', '.####..', '#.##.#.', '..###..', '.#..#..', '#....##'],
  ghost: ['.#####.', '#######', '#..#..#', '#######', '##.#.##', '#######', '#.#.#.#'],
  crown: ['#...#...#', '##.###.##', '#########', '#.#####.#', '#########', '.#######.'],
  cross: ['..#.#..', '.##.##.', '###.###', '.##.##.', '..#.#..'],
  lock: ['..###..', '.#...#.', '.#...#.', '#######', '###.###', '###.###', '#######'],
};
const ICON_BITS = Object.fromEntries(Object.entries(ICONS).map(([k, r]) => [k, bitsFromRows(r)]));
const branchOf = (id: string) => BRANCHES.find((b) => b.id === id) ?? BRANCHES[0];

interface Placed { n: SkillNode; x: number; y: number; s: number; }

/**
 * Skill tree screen (key K, game.overlay === 'skills'). Five branches climb from the bottom to five
 * capstones on the top row; only one capstone can ever be owned. Arrows/WASD or the mouse pick a node,
 * E/Enter/click learns it (capstones ask twice). Draws nothing and listens to nothing while closed.
 */
export class SkillTree {
  private root: HTMLElement;
  private layer: PixelLayer;
  private game: Game | null = null;
  private drawn = false;
  private t = 0;
  private last = performance.now();
  private cur = 'br_knuckles';
  private confirm: string | null = null;
  private flash: { id: string; t: number } | null = null;
  private toast: { msg: string; col: string; t: number } | null = null;
  private placed: Placed[] = [];

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'skilltree';
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:14;overflow:hidden';
    app.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'skills-layer');

    addEventListener('keydown', (e) => {
      if (!this.open()) return;
      const dirs: Record<string, [number, number]> = {
        ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
      };
      if (e.code === 'Escape' && this.confirm) {
        // Esc first cancels a pending capstone, only then closes the screen (main.ts).
        e.stopImmediatePropagation(); e.preventDefault();
        this.confirm = null;
        return;
      }
      const d = dirs[e.code];
      if (d) { e.stopImmediatePropagation(); e.preventDefault(); this.move(d[0], d[1]); return; }
      if (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
        e.stopImmediatePropagation(); e.preventDefault();
        if (!e.repeat) this.buy(this.cur);
      }
    }, { capture: true });

    const toLogical = (e: PointerEvent | MouseEvent) => {
      const r = this.layer.canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) / this.layer.k, y: (e.clientY - r.top) / this.layer.k };
    };
    this.root.addEventListener('pointermove', (e) => {
      if (!this.open()) return;
      const p = toLogical(e);
      const hit = this.hit(p.x, p.y);
      if (hit && hit !== this.cur) { this.cur = hit; this.confirm = null; }
    });
    this.root.addEventListener('pointerdown', (e) => {
      if (!this.open()) return;
      e.preventDefault();
      const p = toLogical(e);
      const hit = this.hit(p.x, p.y);
      if (!hit) { this.confirm = null; return; }
      if (hit !== this.cur) { this.cur = hit; this.confirm = null; }
      this.buy(hit);
    });
  }

  private open(): boolean { const g = this.game; return !!g && g.overlay === 'skills' && g.phase === 'play'; }

  private hit(x: number, y: number): string | null {
    for (const p of this.placed) if (Math.abs(x - p.x) <= p.s / 2 + 2 && Math.abs(y - p.y) <= p.s / 2 + 2) return p.n.id;
    return null;
  }

  /** Jump to the nearest node in a grid direction (up = towards the capstones). */
  private move(dx: number, dy: number): void {
    const a = skill(this.cur)!;
    let best: SkillNode | null = null, bs = 1e9;
    for (const n of SKILLS) {
      if (n === a) continue;
      const vx = n.col - a.col, vy = n.row - a.row;
      const along = vx * dx + vy * dy;
      if (along <= 0.01) continue;
      // Left/right stays on the row (cross-links sit between rows' neighbours, so allow half a row).
      if (dx && Math.abs(vy) > 0.6) continue;
      const perp = Math.abs(vx * dy - vy * dx);
      const sc = along + perp * 2.2;
      if (sc < bs) { bs = sc; best = n; }
    }
    if (best) { this.cur = best.id; this.confirm = null; }
  }

  private buy(id: string): void {
    const g = this.game;
    if (!g) return;
    const p = g.progress;
    const n = skill(id)!;
    const st = skillStatus(id, p.owned, p.level, p.points);
    if (st !== 'available') {
      this.confirm = null;
      const why: Record<SkillStatus, string> = {
        owned: 'ALREADY LEARNED', available: '', points: `NEED ${n.cost} POINTS`, level: `REACH LEVEL ${n.minLevel}`,
        needs: 'LEARN A LINKED SKILL FIRST', sealed: 'SEALED - YOU CHOSE ANOTHER CROWN',
      };
      this.toast = { msg: why[st], col: RED, t: 1.4 };
      return;
    }
    if (n.capstone && this.confirm !== id) { this.confirm = id; return; }
    this.confirm = null;
    p.owned.add(id);
    p.points -= n.cost;
    p.recompute();
    (p as unknown as { save?: () => void }).save?.();
    this.flash = { id, t: 0.8 };
    this.toast = { msg: n.capstone ? `${n.name} CROWNED` : `LEARNED ${n.name}`, col: C.mint, t: 1.8 };
    if (n.capstone) g.sfx.oneUp(); else g.sfx.coin();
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
      if (this.drawn || resized) { L.ctx.clearRect(0, 0, L.w, L.h); this.drawn = false; this.root.style.pointerEvents = 'none'; this.confirm = null; }
      return;
    }
    if (!this.drawn) this.root.style.pointerEvents = 'auto';
    this.drawn = true;
    if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
    if (this.toast && (this.toast.t -= dt) <= 0) this.toast = null;
    this.draw(g);
  }

  private draw(g: Game): void {
    const L = this.layer, c = L.ctx, W = L.w, H = L.h;
    const p = g.progress;
    const owned = p.owned;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(12,6,30,0.78)';
    c.fillRect(0, 0, W, H);

    const X0 = 4, Y0 = 4, PW = W - 8, PH = H - 8;
    panel(c, X0, Y0, PW, PH, C.brass, '#1d1140');

    // ---------------------------------------------------------------- header
    c.fillStyle = '#3a2470';
    c.fillRect(X0 + 3, Y0 + 3, PW - 6, 18);
    c.drawImage(gear(11), X0 + 7, Y0 + 6);
    text(c, FONT, 'SKILL TREE', X0 + 21, Y0 + 8, C.yellow, 1, INK, true);
    const lvX = X0 + 112;
    text(c, FONT, `LV ${p.level}`, lvX, Y0 + 8, C.white);
    const barX = lvX + 46, barW = Math.max(60, Math.min(140, PW - 300)), barY = Y0 + 9;
    const lo = p.xpForLevel(p.level), hi = p.xpForLevel(Math.min(MAX_LEVEL, p.level + 1));
    const frac = p.level >= MAX_LEVEL ? 1 : Math.max(0, Math.min(1, (p.xp - lo) / Math.max(1, hi - lo)));
    c.fillStyle = INK; c.fillRect(barX - 1, barY - 1, barW + 2, 8);
    c.fillStyle = DARK; c.fillRect(barX, barY, barW, 6);
    c.fillStyle = C.cyan; c.fillRect(barX, barY, Math.round(barW * frac), 6);
    c.fillStyle = '#c8fbff'; c.fillRect(barX, barY, Math.round(barW * frac), 1);
    text(c, TINY, p.level >= MAX_LEVEL ? 'MAX LEVEL' : `XP ${Math.max(0, p.xp - lo)}/${hi - lo}`, barX + 2, barY + 9, C.dim, 1, null);
    const ptsCol = p.points > 0 ? ((this.t * 2 | 0) % 2 ? C.mint : C.yellow) : C.dim;
    const pw = textR(c, FONT, String(p.points), X0 + PW - 8, Y0 + 8, ptsCol, 1, INK, );
    textR(c, TINY, 'POINTS', X0 + PW - 12 - pw, Y0 + 9, C.dim, 1, null);

    // ---------------------------------------------------------------- layout
    const DW = Math.max(128, Math.min(170, Math.round(PW * 0.31)));
    const DX = X0 + PW - DW - 5;
    const tx0 = X0 + 8, tx1 = DX - 6;
    const sp = (tx1 - tx0) / 12;
    const topY = Y0 + 46, botY = Y0 + PH - 36;
    const rs = (botY - topY) / 6;
    const cx = (col: number) => Math.round(tx0 + (col + 0.5) * sp);
    const cy = (row: number) => Math.round(botY - row * rs);
    this.placed = SKILLS.map((n) => ({ n, x: cx(n.col), y: cy(n.row), s: n.capstone ? 22 : 18 }));
    const at = new Map(this.placed.map((q) => [q.n.id, q]));

    // Branch columns, tinted, with names along the bottom.
    for (let b = 0; b < BRANCHES.length; b++) {
      const br = BRANCHES[b];
      const x = Math.round(tx0 + b * 2 * sp) + 1, w = Math.round(sp * 2) - 2;
      c.fillStyle = b % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.06)';
      c.fillRect(x, topY - 16, w, botY - topY + 30);
      c.fillStyle = shade(br.color, 0.45);
      c.fillRect(x, botY + 14, w, 1);
      textC(c, TINY, br.name, x + w / 2, botY + 17, br.color, 1, null);
    }

    // The crown band: one capstone only.
    const cap = ownedCapstone(owned);
    const bandY = topY - 22;
    // The band doubles as the message line (purchases, refusals).
    const tst = this.toast;
    c.fillStyle = tst ? shade(tst.col, 0.3) : cap ? 'rgba(232,181,74,0.18)' : 'rgba(255,79,216,0.16)';
    c.fillRect(tx0, bandY, tx1 - tx0, 9);
    const bandMsg = tst ? tst.msg : cap ? `CROWN TAKEN: ${cap.name} - THE OTHERS ARE SEALED` : 'CROWNS - YOU MAY ONLY EVER TAKE ONE';
    textC(c, TINY, bandMsg, (tx0 + tx1) / 2, bandY + 2, tst ? tst.col : cap ? C.brass : C.pink, 1, null);

    // ---------------------------------------------------------------- links
    // Elbows: up from the parent, across at the midpoint, up into the child.
    for (const q of this.placed) {
      for (const id of q.n.needs) {
        const a = at.get(id)!;
        const both = owned.has(id) && owned.has(q.n.id);
        const lit = owned.has(id);
        const col = both ? branchOf(q.n.branch).color : lit ? shade(branchOf(q.n.branch).color, 0.55) : LINE_OFF;
        const midY = Math.round((a.y + q.y) / 2);
        c.fillStyle = INK;
        this.elbow(c, a.x, a.y - a.s / 2, q.x, q.y + q.s / 2, midY, 4);
        c.fillStyle = col;
        this.elbow(c, a.x, a.y - a.s / 2, q.x, q.y + q.s / 2, midY, 2);
      }
    }

    // ---------------------------------------------------------------- nodes
    const pulse = (Math.sin(this.t * 6) + 1) / 2;
    for (const q of this.placed) this.node(c, q, skillStatus(q.n.id, owned, p.level, p.points), pulse);

    // Cursor brackets.
    const sel = at.get(this.cur)!;
    const blink = (this.t * 3 | 0) % 2 === 0;
    const r = sel.s / 2 + 3 + (blink ? 1 : 0);
    c.fillStyle = this.confirm ? RED : C.white;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const ex = sel.x + sx * r, ey = sel.y + sy * r;
      c.fillRect(Math.min(ex, ex - sx * 4), ey - (sy > 0 ? 1 : 0), 5, 2);
      c.fillRect(ex - (sx > 0 ? 1 : 0), Math.min(ey, ey - sy * 4), 2, 5);
    }

    // ---------------------------------------------------------------- details
    this.details(c, g, DX, Y0 + 24, DW, PH - 38);

    // Footer keys and toast.
    const fy = Y0 + PH - 11;
    text(c, TINY, 'ARROWS/WASD MOVE   E/CLICK LEARN   K/ESC CLOSE', X0 + 8, fy, C.dim, 1, null);
  }

  private elbow(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, my: number, w: number): void {
    const h = w / 2;
    x0 = Math.round(x0); x1 = Math.round(x1); y0 = Math.round(y0); y1 = Math.round(y1);
    c.fillRect(x0 - h, my - h, w, y0 - my + h);
    c.fillRect(Math.min(x0, x1) - h, my - h, Math.abs(x1 - x0) + w, w);
    c.fillRect(x1 - h, y1, w, my - y1 + h);
  }

  private node(c: CanvasRenderingContext2D, q: Placed, st: SkillStatus, pulse: number): void {
    const { n, s } = q;
    const x = Math.round(q.x - s / 2), y = Math.round(q.y - s / 2);
    const bc = branchOf(n.branch).color;
    const flash = this.flash?.id === n.id ? this.flash.t : 0;
    // Shadow + ink frame.
    c.fillStyle = INK;
    c.fillRect(x + 1, y + 1, s + 1, s + 1);
    c.fillRect(x - 1, y - 1, s + 2, s + 2);
    let rim: string, fill: string, icon: string;
    switch (st) {
      case 'owned': rim = '#ffffff'; fill = bc; icon = INK; break;
      case 'available': rim = pulse > 0.5 ? C.white : bc; fill = shade(bc, 0.28); icon = bc; break;
      case 'points': rim = shade(bc, 0.6); fill = '#24184a'; icon = shade(bc, 0.7); break;
      case 'sealed': rim = '#6a2a4a'; fill = '#1e1030'; icon = '#7a3a5a'; break;
      default: rim = '#4a3c80'; fill = '#1c1240'; icon = '#4f4288';
    }
    if (n.capstone && st !== 'sealed' && st !== 'owned') rim = st === 'available' ? (pulse > 0.5 ? C.yellow : C.brass) : shade(C.brass, 0.6);
    if (n.capstone && st === 'owned') { rim = C.yellow; fill = C.brass; }
    c.fillStyle = rim;
    c.fillRect(x, y, s, s);
    c.fillStyle = fill;
    c.fillRect(x + 1, y + 1, s - 2, s - 2);
    if (st === 'owned') { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x + 1, y + 1, s - 2, 1); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 1, y + s - 2, s - 2, 1); }
    if (n.cross) { c.fillStyle = rim; c.fillRect(x - 2, y + s / 2 - 1, 2, 2); c.fillRect(x + s, y + s / 2 - 1, 2, 2); }
    if (st === 'sealed') {
      // Hatch it over.
      c.fillStyle = '#3a1a36';
      for (let i = 2; i < s * 2; i += 4) for (let k = 0; k < s - 2; k++) { const px = x + 1 + k, py = y + 1 + i - k; if (py > y && py < y + s - 1) c.fillRect(px, py, 1, 1); }
    }
    // Icon / level gate.
    if (st === 'level') {
      textC(c, TINY, 'LV', q.x + 1, q.y - 6, '#7d6fb8', 1, null);
      textC(c, TINY, String(n.minLevel), q.x + 1, q.y + 1, '#9a8ac8', 1, null);
    } else {
      const key = st === 'sealed' ? 'lock' : n.capstone ? 'crown' : n.cross ? 'cross' : n.branch;
      const b = ICON_BITS[key];
      c.drawImage(b.fill(icon), Math.round(q.x - b.w / 2), Math.round(q.y - b.h / 2));
    }
    // Cost pip on buyable-ish nodes.
    if (st === 'available' || st === 'points') {
      const t = String(n.cost);
      const w = TINY.width(t) + 2;
      c.fillStyle = INK; c.fillRect(x + s - w, y + s - 6, w + 1, 7);
      text(c, TINY, t, x + s - w + 1, y + s - 5, st === 'available' ? C.yellow : C.dim, 1, null);
    }
    if (flash > 0) {
      const r = Math.round(s / 2 + (0.8 - flash) * 24);
      c.fillStyle = `rgba(255,255,255,${Math.min(1, flash * 1.4)})`;
      c.fillRect(q.x - r, q.y - r, r * 2, 1); c.fillRect(q.x - r, q.y + r, r * 2, 1);
      c.fillRect(q.x - r, q.y - r, 1, r * 2); c.fillRect(q.x + r, q.y - r, 1, r * 2 + 1);
    }
  }

  private details(c: CanvasRenderingContext2D, g: Game, x: number, y: number, w: number, h: number): void {
    const p = g.progress;
    const n = skill(this.cur)!;
    const br = branchOf(n.branch);
    const st = skillStatus(n.id, p.owned, p.level, p.points);
    panel(c, x, y, w, h, n.capstone ? C.brass : br.color, '#150b34');
    const ix = x + 7, iw = w - 14;
    const cols = Math.floor(iw / 4);
    let cy = y + 8;
    text(c, TINY, n.capstone ? 'CAPSTONE' : n.cross ? 'CROSS-LINK' : br.name, ix, cy, n.capstone ? C.brass : br.color, 1, null);
    textR(c, TINY, `TIER ${n.row + 1}`, x + w - 7, cy, C.dim, 1, null);
    cy += 9;
    for (const line of wrap(n.name, Math.floor(iw / 8))) { text(c, FONT, line, ix, cy, C.white, 1, INK, true); cy += 11; }
    cy += 1;

    // Status chip.
    const chip: Record<SkillStatus, [string, string]> = {
      owned: ['LEARNED', C.mint], available: ['READY TO LEARN', C.yellow], points: ['NOT ENOUGH POINTS', C.peach],
      level: [`LOCKED - LEVEL ${n.minLevel}`, RED], needs: ['LOCKED - NEEDS LINK', RED], sealed: ['SEALED', RED],
    };
    const [label, col] = chip[st];
    const cw = TINY.width(label) + 8;
    c.fillStyle = INK; c.fillRect(ix, cy, cw, 9);
    c.fillStyle = shade(col, 0.35); c.fillRect(ix + 1, cy + 1, cw - 2, 7);
    text(c, TINY, label, ix + 4, cy + 2, col, 1, null);
    cy += 13;

    for (const line of wrap(n.desc, cols)) { text(c, TINY, line, ix, cy, C.lilac, 1, null); cy += 7; }
    cy += 3;
    for (const e of effectLines(n)) { text(c, TINY, e, ix + 2, cy, C.mint, 1, null); cy += 7; }
    cy += 4;

    c.fillStyle = shade(br.color, 0.4); c.fillRect(ix, cy - 2, iw, 1);
    cy += 2;
    text(c, TINY, 'COST', ix, cy, C.dim, 1, null);
    textR(c, TINY, `${n.cost} PT${n.cost > 1 ? 'S' : ''}`, x + w - 7, cy, p.points >= n.cost || st === 'owned' ? C.yellow : C.peach, 1, null);
    cy += 7;
    text(c, TINY, 'LEVEL', ix, cy, C.dim, 1, null);
    textR(c, TINY, `${n.minLevel}`, x + w - 7, cy, p.level >= n.minLevel ? C.yellow : RED, 1, null);
    cy += 7;
    if (n.needs.length) {
      text(c, TINY, n.needs.length > 1 ? (n.all ? 'NEEDS ALL' : 'NEEDS ONE OF') : 'NEEDS', ix, cy, C.dim, 1, null);
      cy += 7;
      for (const id of n.needs) {
        const o = skill(id)!;
        const have = p.owned.has(id);
        text(c, TINY, `${have ? '+' : '-'} ${o.name}`, ix + 2, cy, have ? C.mint : C.lilac, 1, null);
        cy += 7;
      }
    }

    // Bottom: the capstone warning and the action.
    const by = y + h - 10;
    if (n.capstone && st !== 'owned') {
      const warn = st === 'sealed'
        ? wrap(`YOU ALREADY WEAR THE ${ownedCapstone(p.owned)?.name ?? ''} CROWN.`, cols)
        : wrap('ONLY ONE CAPSTONE EVER. TAKING IT SEALS THE OTHER FOUR FOR GOOD.', cols);
      const wh = warn.length * 7 + 6;
      const wy = by - wh - 6;
      if (wy > cy) {
        c.fillStyle = '#4a1238'; c.fillRect(ix - 1, wy, iw + 2, wh);
        c.fillStyle = RED; c.fillRect(ix - 1, wy, 2, wh);
        warn.forEach((l, i) => text(c, TINY, l, ix + 4, wy + 4 + i * 7, RED, 1, null));
      }
    }
    const blink = (this.t * 3 | 0) % 2 === 0;
    if (this.confirm === n.id) {
      c.fillStyle = blink ? RED : '#b8345a'; c.fillRect(ix - 1, by - 3, iw + 2, 10);
      textC(c, TINY, 'E AGAIN TO CONFIRM  ESC NO', x + w / 2, by, C.white, 1, null);
    } else if (st === 'available') {
      c.fillStyle = blink ? shade(C.yellow, 0.45) : shade(C.yellow, 0.3); c.fillRect(ix - 1, by - 3, iw + 2, 10);
      textC(c, TINY, n.capstone ? 'E  TAKE THE CROWN' : 'E  LEARN', x + w / 2, by, C.yellow, 1, null);
    } else if (st === 'owned') {
      textC(c, TINY, 'ACTIVE', x + w / 2, by, C.mint, 1, null);
    }
  }
}

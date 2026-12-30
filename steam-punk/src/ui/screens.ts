import { logo } from './logo';
import { C, CJK_FONT, FONT, gear, INK, onFontChange, panel, PixelLayer, rasterText, text, textC, TINY, type Bits } from './pixel';
import { Progress } from '../game/progress';
import { clearAvatar } from '../game/avatar';
import { loadScores, type HighScore } from './scores';

const CONTROLS: [string, string][] = [
  ['WASD', 'MOVE / DRIVE'],
  ['SHIFT', 'SPRINT'],
  ['SPACE', 'PUNCH, SHOOT, DRIFT'],
  ['E', 'ENTER CAR OR BUILDING'],
  ['Q/TAB', 'SWITCH WEAPON'],
  ['P/ESC', 'PAUSE'],
  ['M K I', 'CITY MAP, SKILL TREE, GEAR'],
  ['V N F', 'MUTE, MUSIC, FPS'],
];
const TIPS = [
  'ARROWS AND J WORK TOO. H: HORN.',
  'DO JOBS (! MARKERS) FOR XP. LEVELS OPEN MORE OF THE CITY.',
];
const CREDIT = '(C) 2026 STEAM PUNK · MAP DATA (C) OPENSTREETMAP CONTRIBUTORS (ODBL)';
const RANK_COLORS = [C.yellow, C.pink, C.mint];

interface Spot { x: number; y: number; w: number; h: number; id: number | 'continue' | 'share' }

type Mode =
  | { k: 'none' }
  | { k: 'loading'; frac: number; label: string }
  | { k: 'title'; scores: HighScore[]; items: string[]; sel: number }
  | { k: 'paused'; items: string[]; sel: number }
  | { k: 'over'; score: number; name: string; scores: HighScore[]; rank: number };

let JP: Bits | null = null;

/**
 * Full-screen overlays (loading, title with attract mode behind, pause, game over), drawn
 * into a low-res canvas. Redrawn only when the state changes or an animation frame ticks (8 Hz).
 * The root keeps the old CSS classes ("screen title" etc.) so scripts can wait for them.
 */
export class Screens {
  readonly root: HTMLElement;
  private layer: PixelLayer;
  private mode: Mode = { k: 'none' };
  private dirty = true;
  private raf = 0;
  private tick = -1;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'screens';
    parent.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'screens-layer');
    onFontChange(() => { this.dirty = true; });
    // Hidden: hold R on the title screen for 2 s to wipe all progression (level, skills, jobs).
    addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat && this.mode.k === 'title') this.resetHeld = performance.now(); });
    addEventListener('keyup', (e) => { if (e.code === 'KeyR') this.resetHeld = 0; });
    addEventListener('blur', () => { this.resetHeld = 0; });
    // Mouse and touch: hovering a menu row selects it, a click or tap picks it; on the game-over
    // screen a tap anywhere continues.
    const at = (e: PointerEvent): Spot | null => {
      const r = this.layer.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / this.layer.k, y = (e.clientY - r.top) / this.layer.k;
      for (const h of this.spots) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h;
      return null;
    };
    const how = (e: PointerEvent): 'click' | 'touch' => (e.pointerType === 'mouse' ? 'click' : 'touch');
    this.layer.canvas.addEventListener('pointermove', (e) => {
      const h = at(e);
      this.layer.canvas.style.cursor = h ? 'pointer' : '';
      if (h && typeof h.id === 'number' && e.pointerType === 'mouse') this.onPick?.(h.id, false, 'click');
    });
    this.layer.canvas.addEventListener('pointerdown', (e) => {
      const h = at(e);
      if (h) { e.preventDefault(); this.onPick?.(h.id, true, how(e)); }
    });
  }

  /** Clickable spots of the current screen (logical pixels): a menu row index, or a named action. */
  private spots: Spot[] = [];
  /** Hover (`pick` false) or click/tap (`pick` true) on a menu row or an action. Set by main.ts. */
  onPick: ((id: number | 'continue' | 'share', pick: boolean, how: 'click' | 'touch') => void) | null = null;

  /** When R went down on the title (0 = not held), and when progress was last wiped. */
  private resetHeld = 0;
  /** A short line shown at the bottom of any screen (e.g. LINK COPIED) until `until` (seconds). */
  private noteText = ''; private noteUntil = 0;

  /** Shows a short message at the bottom of the current screen for a few seconds. */
  note(text: string): void { this.noteText = text; this.noteUntil = performance.now() / 1000 + 3; this.dirty = true; }
  private resetDone = -99;

  /** The title's reset progress, 0..1, and the wipe itself once it reaches 1. */
  private resetFrac(now: number): number {
    if (!this.resetHeld) return 0;
    const f = (now * 1000 - this.resetHeld) / 2000;
    if (f >= 1) {
      this.resetHeld = 0;
      this.resetDone = now;
      Progress.current?.reset();
      clearAvatar();
      return 0;
    }
    return Math.max(0, f);
  }

  private set(mode: Mode, cls: string): void {
    this.mode = mode;
    this.root.className = cls;
    this.layer.canvas.style.display = '';
    this.layer.canvas.style.pointerEvents = mode.k === 'loading' ? 'none' : 'auto';
    this.layer.canvas.style.touchAction = 'manipulation';
    this.dirty = true;
    this.render();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  private loop = () => {
    this.raf = 0;
    if (this.mode.k === 'none') return;
    this.raf = requestAnimationFrame(this.loop);
    const tk = Math.floor(performance.now() / 125);
    if (tk !== this.tick || this.dirty) this.render();
  };

  hide(): void {
    this.mode = { k: 'none' };
    this.root.className = '';
    this.layer.canvas.style.display = 'none';
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  loading(frac: number, label: string): void { this.set({ k: 'loading', frac, label }, 'screen solid'); }
  title(items: string[] = ['NEW GAME'], sel = 0): void { this.set({ k: 'title', scores: loadScores(), items, sel }, 'screen title'); }
  paused(items: string[] = ['RESUME'], sel = 0): void { this.set({ k: 'paused', items, sel }, 'screen dim'); }
  /** Game over: the run was already saved under the fighter's name; `rank` highlights it (-1: not in the top ten). */
  gameOver(score: number, name: string, scores?: HighScore[], rank = -1): void {
    this.set({ k: 'over', score, name, scores: scores ?? loadScores(), rank }, 'screen dim');
  }

  // ---------------------------------------------------------------- drawing

  private render(): void {
    const L = this.layer;
    L.fit();
    this.dirty = false;
    const now = performance.now() / 1000;
    this.tick = Math.floor(now * 8);
    const c = L.ctx, W = L.w, H = L.h, m = this.mode;
    c.clearRect(0, 0, W, H);
    this.spots = [];
    const blink = Math.floor(now * 2) % 2 === 0;
    switch (m.k) {
      case 'loading': {
        this.bgSolid(c, W, H, now, Math.round(H * 0.8));
        const U = Math.max(16, Math.min(30, Math.floor(H / 9.5)));
        const lg = logo(U);
        const ly = Math.round(H * 0.38 - lg.canvas.height / 2);
        c.drawImage(lg.canvas, Math.round((W - lg.canvas.width) / 2), ly);
        const bw = Math.min(180, W - 40), bx = Math.round((W - bw) / 2), by = ly + lg.canvas.height + 2;
        c.fillStyle = INK; c.fillRect(bx - 2, by - 2, bw + 4, 12); c.fillRect(bx, by + 10, bw + 4, 2);
        c.fillStyle = C.lilac; c.fillRect(bx - 1, by - 1, bw + 2, 10);
        c.fillStyle = INK; c.fillRect(bx, by, bw, 8);
        const fw = Math.round(bw * Math.max(0, Math.min(1, m.frac)));
        const off = this.tick % 8;
        for (let x = -8; x < fw; x += 8) {
          const x0 = Math.max(0, x + off), x1 = Math.min(fw, x + off + 4);
          c.fillStyle = C.pink; if (x1 > x0) c.fillRect(bx + x0, by, x1 - x0, 8);
          const y0 = Math.max(0, x + off + 4), y1 = Math.min(fw, x + off + 8);
          c.fillStyle = C.cyan; if (y1 > y0) c.fillRect(bx + y0, by, y1 - y0, 8);
        }
        if (fw > 0) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(bx, by, fw, 1); }
        if (blink || m.label.startsWith('ERROR')) textC(c, FONT, m.label, W / 2, by + 18, m.label.startsWith('ERROR') ? '#ff4f7a' : C.lilac);
        break;
      }
      case 'title': this.drawTitle(c, W, H, now, blink, m.scores, m.items, m.sel); break;
      case 'paused': {
        this.bgDim(c, W, H);
        const ty = Math.max(6, Math.round(H * 0.08));
        textC(c, FONT, 'PAUSED', W / 2, ty, C.pink, 4, INK, true);
        const my = this.menu(c, W / 2, ty + 42, m.items, m.sel, blink);
        const pw = 246, ph = 14 + CONTROLS.length * 9 + 6;
        const px = Math.round((W - pw) / 2), py = Math.min(H - ph - 16, my + 6);
        this.controlsPanel(c, px, py, pw, ph, false);
        textC(c, TINY, 'CLICK OR PRESS ENTER · P OR ESC RESUMES', W / 2, py + ph + 6, C.lilac);
        break;
      }
      case 'over': {
        this.bgDim(c, W, H);
        const sc = W >= 9 * 32 + 20 ? 4 : 3;
        let y = Math.round(H * 0.08);
        textC(c, FONT, 'GAME OVER', W / 2, y, C.pink, sc, INK, true);
        y += sc * 8 + 12;
        textC(c, FONT, `SCORE ${String(m.score).padStart(8, '0')}`, W / 2, y, C.yellow);
        y += 18;
        if (m.rank >= 0) {
          if (blink) textC(c, FONT, `NEW HIGH SCORE, ${m.name}!`, W / 2, y - 6, C.mint);
          y += 8;
        }
        {
          const pw = 158, ph = 14 + 10 * 9 + 6;
          this.scoresPanel(c, Math.round((W - pw) / 2), y, pw, ph, m.scores, m.rank, now);
          if (blink) textC(c, FONT, 'CLICK OR PRESS ENTER', W / 2, y + ph + 10, C.yellow);
          textC(c, TINY, 'S OR CLICK HERE: SHARE YOUR SCORE', W / 2, y + ph + 24, C.lilac);
          this.spots.push({ x: W / 2 - 80, y: y + ph + 20, w: 160, h: 12, id: 'share' });
          this.spots.push({ x: 0, y: 0, w: W, h: H, id: 'continue' });
        }
        break;
      }
      default: break;
    }
    if (this.noteText && now < this.noteUntil) {
      const w = FONT.width(this.noteText) + 12, x = Math.round((W - w) / 2), y = H - 26;
      c.fillStyle = INK; c.fillRect(x - 1, y - 1, w + 2, 15);
      c.fillStyle = C.lilac; c.fillRect(x, y, w, 13);
      c.fillStyle = INK; c.fillRect(x + 1, y + 1, w - 2, 11);
      textC(c, FONT, this.noteText, W / 2, y + 3, C.mint);
    }
  }

  private drawTitle(c: CanvasRenderingContext2D, W: number, H: number, now: number, blink: boolean, scores: HighScore[], items: string[], sel: number): void {
    // Banded translucent wash so the attract-mode city shows through the middle.
    for (let y = 0; y < H; y += 4) {
      const f = y / H;
      const a = f < 0.45 ? 0.92 - (f / 0.45) * 0.4 : 0.52 + ((f - 0.45) / 0.55) * 0.38;
      c.fillStyle = `rgba(42,27,77,${(Math.round(a * 10) / 10).toFixed(1)})`;
      c.fillRect(0, y, W, 4);
    }
    const panelH = 14 + 10 * 9 + 6;
    // The biggest logo that still leaves room for the subtitle, the menu, one hint line and the panels.
    const need = 14 + 16 + items.length * 11 + 12 + 11 + panelH + 12;
    let U = 30;
    while (U > 12 && logo(U).canvas.height - 10 + need > H) U--;
    const lg = logo(U);
    const bob = Math.round(Math.sin(now * 2.2) * 1.5);
    const lx = Math.round((W - lg.canvas.width) / 2), ly = -4 + bob;
    c.drawImage(lg.canvas, lx, ly);
    // Twinkles on the chrome edge.
    if (lg.sparkles.length) {
      const k = Math.floor(now * 3);
      for (let j = 0; j < 3; j++) {
        const [sx, sy] = lg.sparkles[(k * 7 + j * 31) % lg.sparkles.length];
        const big = (k + j) % 2 === 0;
        c.fillStyle = '#ffffff';
        c.fillRect(lx + sx, ly + sy - (big ? 2 : 1), 1, big ? 5 : 3);
        c.fillRect(lx + sx - (big ? 2 : 1), ly + sy, big ? 5 : 3, 1);
      }
    }
    let y = ly + lg.canvas.height - 6 - bob;
    // Subtitle: Japanese from a system font, thresholded like everything else.
    if (!JP) JP = rasterText('東京 · 渋谷', `bold 12px ${CJK_FONT}`, 120);
    const sub = 'CHAPTER 1: TOKYO';
    const sw = JP.w + 8 + FONT.width(sub);
    const sx = Math.round((W - sw) / 2);
    c.drawImage(JP.outline(INK), sx - 1, y - 1);
    c.drawImage(JP.fill(C.pink), sx, y);
    text(c, FONT, sub, sx + JP.w + 8, y + Math.round((JP.h - 8) / 2) + 1, C.cyan);
    y += Math.max(JP.h, 10) + 2;
    y = this.menu(c, W / 2, y + 1, items, sel, blink) + 2;
    textC(c, FONT, 'CLICK OR PRESS ENTER', W / 2, y, blink ? C.yellow : C.lilac);
    y += 11;
    const rf = this.resetFrac(now);
    if (rf > 0) {
      textC(c, FONT, 'HOLD R: RESET ALL PROGRESS', W / 2, y - 2, '#ff6a6a');
      c.fillStyle = INK; c.fillRect(Math.round(W / 2 - 61), y + 8, 122, 5);
      c.fillStyle = '#ff4f7a'; c.fillRect(Math.round(W / 2 - 60), y + 9, Math.round(120 * rf), 3);
      y += 16;
    } else if (now - this.resetDone < 2.5) {
      textC(c, FONT, 'PROGRESS RESET', W / 2, y - 2, '#ff6a6a');
      y += 12;
    }
    const sw1 = 158, sw2 = 240, gap = Math.max(2, Math.min(10, W - sw1 - sw2 - 10));
    const x1 = Math.round((W - sw1 - sw2 - gap) / 2);
    const py = Math.min(y, H - panelH - 10);
    this.scoresPanel(c, x1, py, sw1, panelH, scores, -1, now);
    this.controlsPanel(c, x1 + sw1 + gap, py, sw2, panelH, true);
    textC(c, TINY, CREDIT, W / 2, H - 7, C.dim);
  }

  /** A vertical arcade menu centred on cx from y; returns the y below it. */
  private menu(c: CanvasRenderingContext2D, cx: number, y: number, items: string[], sel: number, blink: boolean): number {
    const mw = Math.max(...items.map((t) => FONT.width(t))) + 40;
    panel(c, Math.round(cx - mw / 2), y - 5, mw, items.length * 11 + 8, C.lilac, '#22164a');
    y += 1;
    for (let i = 0; i < items.length; i++) {
      const on = i === sel, w = FONT.width(items[i]), ry = y + i * 11;
      this.spots.push({ x: Math.round(cx - mw / 2), y: ry - 2, w: mw, h: 11, id: i });
      if (on) {
        c.fillStyle = 'rgba(255,79,216,0.35)'; c.fillRect(Math.round(cx - w / 2) - 14, ry - 2, w + 28, 11);
        if (blink) { text(c, FONT, '>', Math.round(cx - w / 2) - 12, ry, C.yellow); text(c, FONT, '<', Math.round(cx + w / 2) + 4, ry, C.yellow); }
      }
      const danger = items[i].startsWith('SURE') || items[i].startsWith('RESET');
      textC(c, FONT, items[i], cx, ry, on ? (danger ? '#ff6a6a' : C.yellow) : danger ? '#c86a8a' : '#ffffff', 1, INK, on);
    }
    return y + items.length * 11 + 4;
  }

  private header(c: CanvasRenderingContext2D, label: string, cx: number, y: number): void {
    const w = FONT.width(label);
    const g = gear(7);
    c.drawImage(g, Math.round(cx - w / 2) - 13, y - 1);
    c.drawImage(g, Math.round(cx + w / 2) + 4, y - 1);
    textC(c, FONT, label, cx, y, C.peach);
  }

  private scoresPanel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: HighScore[], hl: number, now: number): void {
    panel(c, x, y, w, h);
    this.header(c, 'HIGH SCORES', x + w / 2, y + 6);
    const on = Math.floor(now * 4) % 2 === 0;
    for (let i = 0; i < s.length && i < 10; i++) {
      if (i === hl && !on) continue;
      const col = i === hl ? '#ffffff' : RANK_COLORS[i] ?? C.cyan;
      const ry = y + 18 + i * 9;
      text(c, FONT, `${String(i + 1).padStart(2, ' ')}.`, x + 8, ry, col);
      text(c, FONT, s[i].name, x + 34, ry, col);
      text(c, FONT, String(s[i].score).padStart(8, '0'), x + w - 8 - 64, ry, col);
    }
  }

  private controlsPanel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, tips: boolean): void {
    panel(c, x, y, w, h);
    this.header(c, 'HOW TO PLAY', x + w / 2, y + 6);
    for (let i = 0; i < CONTROLS.length; i++) {
      const ry = y + 18 + i * 9;
      text(c, FONT, CONTROLS[i][0], x + 7, ry, C.mint);
      text(c, FONT, CONTROLS[i][1], x + 7 + 48, ry, '#ffffff');
    }
    if (tips) for (let i = 0; i < TIPS.length; i++) text(c, TINY, TIPS[i], x + 7, y + 18 + CONTROLS.length * 9 + 2 + i * 7, C.lilac, 1, null);
  }

  private bgDim(c: CanvasRenderingContext2D, W: number, H: number): void {
    c.fillStyle = 'rgba(27,15,58,0.72)';
    c.fillRect(0, 0, W, H);
  }

  /** Opaque night sky in bands, stars, and a synthwave grid scrolling towards you. */
  private bgSolid(c: CanvasRenderingContext2D, W: number, H: number, now: number, hz: number): void {
    const top = [0x4a, 0x2f, 0x86], bot = [0x2a, 0x1b, 0x4d];
    for (let y = 0; y < hz; y += 6) {
      const f = y / hz;
      c.fillStyle = `rgb(${Math.round(bot[0] + (top[0] - bot[0]) * f)},${Math.round(bot[1] + (top[1] - bot[1]) * f)},${Math.round(bot[2] + (top[2] - bot[2]) * f)})`;
      c.fillRect(0, y, W, 6);
    }
    c.fillStyle = '#1f1440';
    c.fillRect(0, hz, W, H - hz);
    for (let i = 0; i < 40; i++) {
      const sx = (i * 97) % W, sy = (i * 53) % (hz - 10);
      if ((i + Math.floor(now * 2)) % 7 === 0) continue;
      c.fillStyle = i % 3 ? '#c7a6ff' : '#ffffff';
      c.fillRect(sx, sy, 1, 1);
    }
    c.fillStyle = C.hot;
    c.fillRect(0, hz, W, 1);
    const ph = (now * 0.6) % 1;
    for (let k = 0; k < 9; k++) {
      const f = (k + ph) / 9;
      c.fillRect(0, hz + Math.round(f * f * (H - hz)), W, 1);
    }
    const cx = W / 2;
    for (let i = -14; i <= 14; i++) {
      const xb = cx + i * (W / 9);
      const n = Math.max(Math.abs(xb - cx), H - hz);
      for (let s = 0; s <= n; s++) c.fillRect(Math.round(cx + ((xb - cx) * s) / n), hz + Math.round(((H - hz) * s) / n), 1, 1);
    }
  }
}

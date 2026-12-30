/**
 * Character creation ("CREATE YOUR FIGHTER"), shown before the first game and from the title with C.
 * Step 1 builds the body on a paper doll in plain underwear:
 * starter, name, sex, height, build, skin, hair, hair colour, eyes, face. Step 2 picks one outfit,
 * worn whole. Keyboard via main.ts (handle), mouse via hit boxes on the layer.
 */
import type { Input } from '../input';
import { KIND } from '../game/types';
import {
  BUILD_NAMES, DEFAULT_AVATAR, DETAILS, MUSCLE_NAMES, EYE_COLS, FACES, POSES, TAUNTS, HAIR, HAIR_COLS, HAIR_STYLES, heightM, OUTFITS, PRESETS, SEX_NAMES, SEXES, SKINS,
  type Avatar,
} from '../game/avatar';
import { portrait } from './portrait';
import { C, canvas, ctx2d, FONT, gear, INK, panel, PixelLayer, shade, text, textC, textR, TINY, wrap } from './pixel';

type Row = 'preset' | 'name' | 'sex' | 'height' | 'build' | 'muscle' | 'skin' | 'hair' | 'hairCol' | 'eyes' | 'face' | 'detail' | 'next';
const ROWS1: Row[] = ['preset', 'name', 'sex', 'height', 'build', 'muscle', 'skin', 'hair', 'hairCol', 'eyes', 'face', 'detail', 'next'];
const LABEL: Record<Row, string> = {
  preset: 'STARTER', name: 'NAME', sex: 'SEX', height: 'HEIGHT', build: 'BUILD', muscle: 'MUSCLE', skin: 'SKIN', hair: 'HAIR', hairCol: 'COLOUR',
  eyes: 'EYES', face: 'FACE', detail: 'DETAIL', next: '',
};

export type CreatorResult = 'start' | 'cancel' | null;
interface Hit { x: number; y: number; w: number; h: number; fn: () => void; }

const hash = (a: number, b: number, c: number) => {
  let h = Math.imul(a * 374761393 + b * 668265263 + c * 2147483647, 1274126177);
  h ^= h >>> 13; h = Math.imul(h, 1103515245);
  return ((h >>> 16) & 0xffff) / 0xffff;
};
const rndI = (n: number) => Math.floor(Math.random() * n);
/** Blend two #rrggbb colours. */
function mix(a: string, b: string, t: number): string {
  const p = parseInt(a.slice(1), 16), q = parseInt(b.slice(1), 16);
  const ch = (sh: number) => Math.round(((p >> sh) & 255) * (1 - t) + ((q >> sh) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Paper doll size in logical pixels (drawn scaled by an integer). */
const DW = 60, DH = 98;

export class CharCreator {
  private root: HTMLElement;
  private layer: PixelLayer;
  private isOpen = false;
  private a: Avatar = { ...DEFAULT_AVATAR };
  private step: 1 | 2 = 1;
  private row = 0;
  private preset = 0;
  private nameTouched = false;
  private result: CreatorResult = null;
  private hits: Hit[] = [];
  private raf = 0;
  private tick = -1;
  private dirty = true;
  private flashT = 0;
  /** When the fighter last spoke (the speech bubble shows for a while after). */
  private sayT = 0;
  /** Called on every change (main.ts plays a blip). */
  onBlip: (() => void) | null = null;

  constructor(app: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'creator';
    this.root.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:16;display:none';
    app.appendChild(this.root);
    this.layer = new PixelLayer(this.root, 'creator-layer');
    // Pixel layers ignore the pointer by default (style.css); this one takes clicks and taps.
    this.layer.canvas.style.pointerEvents = 'auto';
    this.layer.canvas.style.touchAction = 'manipulation';
    this.layer.canvas.addEventListener('pointermove', (e) => {
      const r = this.layer.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / this.layer.k, y = (e.clientY - r.top) / this.layer.k;
      this.layer.canvas.style.cursor = this.hits.some((h) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) ? 'pointer' : '';
    });
    this.layer.canvas.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      const r = this.layer.canvas.getBoundingClientRect();
      const x = (e.clientX - r.left) / this.layer.k, y = (e.clientY - r.top) / this.layer.k;
      for (let i = this.hits.length - 1; i >= 0; i--) {
        const h = this.hits[i];
        if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) { h.fn(); this.changed(); break; }
      }
    });
  }

  get open(): boolean { return this.isOpen; }

  /** Label of the last button on the outfit step. */
  private startLabel = 'START THE GAME!';

  show(a: Avatar | null, startLabel = 'START THE GAME!'): void {
    this.startLabel = startLabel;
    this.a = { ...(a ?? DEFAULT_AVATAR) };
    this.preset = Math.max(0, PRESETS.findIndex((p) => p.a.name === this.a.name));
    this.nameTouched = !!a && !PRESETS.some((p) => p.a.name === this.a.name);
    this.step = 1; this.row = 0; this.result = null; this.sayT = performance.now();
    this.isOpen = true;
    this.root.style.display = '';
    this.root.style.pointerEvents = 'auto';
    this.dirty = true;
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  hide(): void {
    this.isOpen = false;
    this.root.style.display = 'none';
    this.root.style.pointerEvents = 'none';
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  get avatar(): Avatar { return { ...this.a }; }

  private loop = () => {
    this.raf = 0;
    if (!this.isOpen) return;
    this.raf = requestAnimationFrame(this.loop);
    const tk = Math.floor(performance.now() / 125);
    if (tk !== this.tick || this.dirty) this.render();
  };

  private changed(): void { this.dirty = true; this.flashT = performance.now(); this.onBlip?.(); }

  // ---------------------------------------------------------------- input

  /** One frame of keys from main.ts. Returns 'start' when the fighter is done, 'cancel' for Esc on step 1. */
  handle(input: Input): CreatorResult {
    if (!this.isOpen) return null;
    const rows = this.rows();
    const cur = rows[this.row];
    const onName = cur === 'name';
    if (onName) {
      for (const ch of input.typed) {
        if (/^[a-z0-9]$/i.test(ch) && (this.a.name.length < 6 || !this.nameTouched)) {
          if (!this.nameTouched) { this.a.name = ''; this.nameTouched = true; }
          this.a.name += ch.toUpperCase(); this.changed();
        }
      }
      if (input.hit('Backspace')) {
        if (!this.nameTouched) { this.a.name = ''; this.nameTouched = true; } else this.a.name = this.a.name.slice(0, -1);
        this.changed();
      }
    }
    const up = input.hit('ArrowUp') || (!onName && input.hit('KeyW'));
    const down = input.hit('ArrowDown') || (!onName && input.hit('KeyS'));
    const left = input.hit('ArrowLeft') || (!onName && input.hit('KeyA'));
    const right = input.hit('ArrowRight') || (!onName && input.hit('KeyD'));
    if (up) { this.row = (this.row + rows.length - 1) % rows.length; this.changed(); }
    if (down) { this.row = (this.row + 1) % rows.length; this.changed(); }
    // On the outfit list, moving the cursor puts the outfit on.
    if ((up || down) && this.step === 2 && this.row < OUTFITS.length) this.a.outfit = this.row;
    if (left || right) { this.change(rows[this.row], right ? 1 : -1); this.changed(); }
    if (!onName && input.hit('KeyR')) { this.randomize(); this.changed(); }
    if (input.hit('Enter', 'NumpadEnter', ...(onName ? [] : ['Space']))) {
      if (this.step === 1) this.toStep2();
      else if (rows[this.row] === 'back') this.toStep1();
      else this.result = 'start';
      this.changed();
    }
    if (input.hit('Escape')) {
      if (this.step === 2) this.toStep1(); else this.result = 'cancel';
      this.changed();
    }
    const r = this.result;
    this.result = null;
    if (r && !this.a.name) this.a.name = 'KAI';
    return r;
  }

  private rows(): string[] { return this.step === 1 ? ROWS1 : [...OUTFITS.map((_, i) => `o${i}`), 'pose', 'taunt', 'back', 'start']; }
  private toStep2(): void { if (!this.a.name) this.a.name = 'KAI'; this.step = 2; this.row = this.a.outfit; }
  private toStep1(): void { this.step = 1; this.row = ROWS1.length - 1; }

  private change(r: string, d: number): void {
    const a = this.a, cyc = (v: number, n: number) => (v + d + n) % n, clamp = (v: number) => Math.max(0, Math.min(7, v + d));
    switch (r) {
      case 'preset': this.usePreset(cyc(this.preset, PRESETS.length)); break;
      case 'sex': a.sex = SEXES[cyc(SEXES.indexOf(a.sex), SEXES.length)]; break;
      case 'height': a.height = clamp(a.height); break;
      case 'build': a.build = clamp(a.build); break;
      case 'muscle': a.muscle = Math.max(0, Math.min(3, a.muscle + d)); break;
      case 'skin': a.skin = cyc(a.skin, SKINS.length); break;
      case 'hair': a.hair = cyc(a.hair, HAIR_STYLES.length); break;
      case 'hairCol': a.hairCol = cyc(a.hairCol, HAIR_COLS.length); break;
      case 'eyes': a.eyes = cyc(a.eyes, EYE_COLS.length); break;
      case 'face': a.face = cyc(a.face, FACES.length); break;
      case 'detail': a.detail = cyc(a.detail, DETAILS.length); break;
      case 'pose': a.pose = cyc(a.pose, POSES.length); break;
      case 'taunt': a.taunt = cyc(a.taunt, TAUNTS.length); this.sayT = performance.now(); break;
      default:
        if (r.startsWith('o')) { a.outfit = cyc(a.outfit, OUTFITS.length); this.row = a.outfit; }
        else if (r === 'next' && d > 0) this.toStep2();
    }
  }

  private usePreset(i: number): void {
    this.preset = i;
    this.sayT = performance.now();
    const name = this.a.name;
    this.a = { ...PRESETS[i].a };
    if (this.nameTouched && name) this.a.name = name;
  }

  private randomize(): void {
    const name = this.a.name;
    this.a = {
      name, sex: SEXES[rndI(3)], height: rndI(8), build: rndI(8), muscle: rndI(4), skin: rndI(SKINS.length), hair: rndI(HAIR_STYLES.length),
      hairCol: rndI(HAIR_COLS.length), eyes: rndI(EYE_COLS.length), face: rndI(FACES.length), detail: rndI(DETAILS.length), pose: rndI(POSES.length), taunt: rndI(TAUNTS.length), outfit: this.step === 2 ? rndI(OUTFITS.length) : this.a.outfit,
    };
    if (this.step === 2) this.row = this.a.outfit;
  }

  // ---------------------------------------------------------------- drawing

  private render(): void {
    const L = this.layer;
    L.fit();
    this.dirty = false;
    const now = performance.now() / 1000;
    this.tick = Math.floor(now * 8);
    const c = L.ctx, W = L.w, H = L.h;
    this.hits = [];
    const blink = Math.floor(now * 2) % 2 === 0;
    this.background(c, W, H, now);

    // Title and step tabs.
    textC(c, FONT, 'CREATE YOUR FIGHTER', W / 2, 6, C.pink, 2, INK, true);
    const tabs = ['1 BODY', '2 OUTFIT'];
    const tw = 70, tx0 = Math.round(W / 2 - tw - 3);
    for (let i = 0; i < 2; i++) {
      const on = this.step === i + 1, x = tx0 + i * (tw + 6);
      c.fillStyle = INK; c.fillRect(x, 26, tw, 11);
      c.fillStyle = on ? C.hot : '#3d2f70'; c.fillRect(x + 1, 27, tw - 2, 9);
      textC(c, FONT, tabs[i], x + tw / 2, 28, on ? '#ffffff' : C.dim, 1, null);
      this.hits.push({ x, y: 26, w: tw, h: 11, fn: () => { if (i === 0) this.toStep1(); else this.toStep2(); } });
    }
    // Buttons for the mouse and touch: back out, shuffle, and start from either page.
    this.button(c, 6, 25, '< BACK', C.lilac, () => { if (this.step === 2) this.toStep1(); else this.result = 'cancel'; });
    this.button(c, 6, 41, 'RANDOM', C.mint, () => this.randomize());
    {
      const label = this.startLabel.startsWith('BACK') ? 'DONE >' : 'PLAY >', bw = FONT.width(label) + 16;
      this.button(c, W - bw - 6, 24, label, C.pink, () => { this.result = 'start'; }, true);
    }

    // The stage: spotlight, doll, name plate.
    const stageW = Math.max(130, Math.round(W * 0.4));
    const s = H >= 330 ? 3 : 2;
    const footY = H - 34;
    const dx = Math.round(stageW / 2 - (DW * s) / 2), dy = footY - DH * s;
    c.fillStyle = 'rgba(255,122,217,0.16)';
    for (let i = 0; i < 6; i++) {
      const rw = (DW * s * 0.55) * (1 - i * 0.12), rh = 5 - i * 0.6;
      c.fillRect(Math.round(stageW / 2 - rw), Math.round(footY - 2 - rh / 2 + i), Math.round(rw * 2), Math.max(1, Math.round(rh)));
    }
    const doll = drawDoll(this.a, this.step === 2, now);
    c.drawImage(doll, 0, 0, DW, DH, dx, dy, DW * s, DH * s);
    if (performance.now() - this.flashT < 90) { c.globalAlpha = 0.25; c.drawImage(dollMask(doll), dx, dy, DW * s, DH * s); c.globalAlpha = 1; }
    // Speech bubble with the catchphrase: after a change, then on and off.
    const since = performance.now() - this.sayT;
    if (since < 3500 || Math.floor(now / 3) % 3 !== 2) {
      const lines = wrap(TAUNTS[this.a.taunt], 16);
      const bw = Math.max(...lines.map((l) => TINY.width(l))) + 10, bh = lines.length * 7 + 7;
      const headX = dx + (DW / 2 + 7) * s, headY = dy + 14 * s;
      const bx = Math.min(stageW - bw - 2, Math.round(headX + 4)), by = Math.max(40, Math.round(headY - bh - 10));
      c.fillStyle = INK; c.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      c.fillStyle = '#ffffff'; c.fillRect(bx, by, bw, bh);
      for (let k = 0; k < 5; k++) { c.fillStyle = INK; c.fillRect(bx + 6 - k - 1, by + bh + k, 3, 1); c.fillStyle = '#ffffff'; c.fillRect(bx + 6 - k, by + bh + k - 1, 1, 1); }
      for (let j = 0; j < lines.length; j++) text(c, TINY, lines[j], bx + 5, by + 4 + j * 7, INK, 1, null);
    }
    const nm = this.a.name || '_';
    textC(c, FONT, nm, stageW / 2, footY + 6, C.yellow, 1, INK, true);
    textC(c, TINY, `${heightM(this.a).toFixed(2)}M · ${BUILD_NAMES[this.a.build]} · ${MUSCLE_NAMES[this.a.muscle]} · ${SEX_NAMES[this.a.sex]}`, stageW / 2, footY + 17, C.lilac);

    // The options panel.
    const px = stageW + 4, pw = Math.min(W - px - 8, 300), py = 42, ph = H - py - 20;
    panel(c, px, py, pw, ph, this.step === 1 ? C.lilac : C.mint, '#22164a');
    if (this.step === 1) this.drawBody(c, px, py, pw, ph, now, blink);
    else this.drawOutfits(c, px, py, pw, ph, blink);

    const help = this.step === 1
      ? 'CLICK < > TO CHANGE · OR ARROWS, R RANDOM, ENTER NEXT, ESC TITLE'
      : 'CLICK AN OUTFIT · OR ARROWS, R RANDOM, ENTER START, ESC BACK';
    textC(c, TINY, help, W / 2, H - 9, C.dim);
  }

  /** A clickable pixel button; `big` gets a hot fill. */
  private button(c: CanvasRenderingContext2D, x: number, y: number, label: string, col: string, fn: () => void, big = false): void {
    const w = FONT.width(label) + (big ? 16 : 12), h = big ? 13 : 12;
    x = Math.round(x);
    c.fillStyle = INK; c.fillRect(x, y, w, h);
    c.fillStyle = big ? C.hot : col; c.fillRect(x + 1, y + 1, w - 2, h - 2);
    c.fillStyle = big ? C.hot : '#22164a'; c.fillRect(x + 2, y + 2, w - 4, h - 4);
    textC(c, FONT, label, x + w / 2, y + (big ? 3 : 2), big ? '#ffffff' : col, 1, big ? INK : null);
    this.hits.push({ x: x - 2, y: y - 2, w: w + 4, h: h + 4, fn });
  }

  private drawBody(c: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number, now: number, blink: boolean): void {
    const a = this.a;
    // Starter tiles: a versus-style select grid.
    const n = PRESETS.length, ts = Math.min(24, Math.floor((pw - 16) / n) - 2), tsz = ts - 4;
    const gx = Math.round(px + pw / 2 - (n * (ts + 2)) / 2), gy = py + 8;
    for (let i = 0; i < n; i++) {
      const p = PRESETS[i].a, x = gx + i * (ts + 2);
      const sel = i === this.preset, cur = sel && ROWS1[this.row] === 'preset';
      c.fillStyle = INK; c.fillRect(x, gy, ts, ts);
      c.fillStyle = cur ? (blink ? C.yellow : C.hot) : sel ? C.pink : '#3d2f70'; c.fillRect(x + 1, gy + 1, ts - 2, ts - 2);
      c.drawImage(facePortrait(tsz, p), x + 2, gy + 2);
      this.hits.push({ x, y: gy, w: ts, h: ts, fn: () => { this.row = 0; this.usePreset(i); } });
    }
    if (ROWS1[this.row] === 'preset' && blink) textC(c, TINY, '1P', gx + this.preset * (ts + 2) + ts / 2, gy - 6, C.yellow);
    let y = gy + ts + 5;
    const rowH = Math.max(10, Math.min(13, Math.floor((py + ph - 8 - y) / ROWS1.length)));
    const lx = px + 8, vx = px + 72, vw = pw - 72 - 8;
    for (let i = 0; i < ROWS1.length; i++) {
      const r = ROWS1[i], sel = i === this.row, ry = y + i * rowH;
      this.hits.push({ x: px + 4, y: ry - 2, w: pw - 8, h: rowH, fn: () => { this.row = i; } });
      if (sel) { c.fillStyle = 'rgba(255,79,216,0.28)'; c.fillRect(px + 4, ry - 2, pw - 8, rowH); }
      if (r === 'next') {
        const label = 'NEXT: PICK OUTFIT >';
        textC(c, FONT, label, px + pw / 2, ry, sel && blink ? C.yellow : C.mint);
        this.hits.push({ x: px + 4, y: ry - 2, w: pw - 8, h: rowH, fn: () => this.toStep2() });
        continue;
      }
      text(c, FONT, LABEL[r], lx, ry, sel ? C.yellow : C.mint);
      // Arrows either side of the value.
      const arrows = r !== 'name';
      if (arrows) {
        text(c, FONT, '<', vx, ry, sel ? C.pink : C.dim);
        text(c, FONT, '>', vx + vw - 8, ry, sel ? C.pink : C.dim);
        this.hits.push({ x: vx - 3, y: ry - 2, w: 13, h: rowH, fn: () => { this.row = i; this.change(r, -1); } });
        this.hits.push({ x: vx + vw - 10, y: ry - 2, w: 13, h: rowH, fn: () => { this.row = i; this.change(r, 1); } });
      }
      const mid = vx + vw / 2, inner = vw - 22;
      switch (r) {
        case 'preset': textC(c, FONT, PRESETS[this.preset].tag, mid, ry, '#ffffff'); break;
        case 'name': {
          const s = a.name + (sel && blink && a.name.length < 6 ? '_' : '');
          text(c, FONT, s || (sel ? '' : 'KAI'), vx, ry, sel ? C.cyan : '#ffffff');
          if (sel) textR(c, TINY, 'TYPE A-Z', vx + vw, ry + 2, C.lilac);
          break;
        }
        case 'sex': textC(c, FONT, SEX_NAMES[a.sex], mid, ry, '#ffffff'); break;
        case 'height': case 'build': {
          const v = r === 'height' ? a.height : a.build, bx = Math.round(mid - inner / 2), seg = Math.floor(inner / 8);
          for (let k = 0; k < 8; k++) {
            c.fillStyle = INK; c.fillRect(bx + k * seg, ry, seg - 1, 7);
            c.fillStyle = k <= v ? (r === 'height' ? C.cyan : C.peach) : '#3d2f70'; c.fillRect(bx + k * seg + 1, ry + 1, seg - 3, 5);
            const kk = k;
            this.hits.push({ x: bx + k * seg, y: ry - 2, w: seg, h: rowH, fn: () => { this.row = i; if (r === 'height') a.height = kk; else a.build = kk; } });
          }
          break;
        }
        case 'skin': case 'hairCol': {
          const cols = r === 'skin' ? SKINS : HAIR_COLS.map((h) => h[1]);
          const v = r === 'skin' ? a.skin : a.hairCol;
          const sw = Math.min(9, Math.floor(inner / cols.length)), bx = Math.round(mid - (cols.length * sw) / 2);
          for (let k = 0; k < cols.length; k++) {
            const on = k === v;
            c.fillStyle = on ? '#ffffff' : INK; c.fillRect(bx + k * sw, ry - (on ? 1 : 0), sw - 1, on ? 9 : 7);
            c.fillStyle = cols[k]; c.fillRect(bx + k * sw + 1, ry + 1 - (on ? 1 : 0), sw - 3, on ? 7 : 5);
            const kk = k;
            this.hits.push({ x: bx + k * sw, y: ry - 2, w: sw, h: rowH, fn: () => { this.row = i; if (r === 'skin') a.skin = kk; else a.hairCol = kk; } });
          }
          if (r === 'hairCol' && a.hair === HAIR.bald) textR(c, TINY, '(BALD)', vx + vw - 12, ry + 2, C.dim);
          break;
        }
        case 'hair': textC(c, FONT, HAIR_STYLES[a.hair], mid, ry, '#ffffff'); break;
        case 'eyes': {
          const [nm, col] = EYE_COLS[a.eyes];
          const w = FONT.width(nm) + 10, x0 = Math.round(mid - w / 2);
          c.fillStyle = INK; c.fillRect(x0, ry, 7, 7); c.fillStyle = col; c.fillRect(x0 + 1, ry + 1, 5, 5);
          text(c, FONT, nm, x0 + 10, ry, '#ffffff');
          break;
        }
        case 'face': textC(c, FONT, FACES[a.face], mid, ry, '#ffffff'); break;
        case 'detail': textC(c, FONT, DETAILS[a.detail], mid, ry, '#ffffff'); break;
        case 'muscle': textC(c, FONT, MUSCLE_NAMES[a.muscle], mid, ry, '#ffffff'); break;
      }
    }
    void now;
  }

  private drawOutfits(c: CanvasRenderingContext2D, px: number, py: number, pw: number, ph: number, blink: boolean): void {
    textC(c, FONT, 'ONE OUTFIT, WORN WHOLE', px + pw / 2, py + 8, C.peach);
    c.drawImage(gear(7), px + 8, py + 7); c.drawImage(gear(7), px + pw - 15, py + 7);
    const rows = this.rows();
    const descH = 26;
    const y0 = py + 22;
    const rowH = Math.max(10, Math.min(14, Math.floor((py + ph - 8 - descH - y0) / rows.length)));
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], sel = i === this.row, ry = y0 + i * rowH;
      if (sel) { c.fillStyle = 'rgba(138,255,193,0.22)'; c.fillRect(px + 4, ry - 2, pw - 8, rowH); }
      if (r === 'pose' || r === 'taunt') {
        text(c, FONT, r === 'pose' ? 'POSE' : 'TAUNT', px + 9, ry, sel ? C.yellow : C.peach);
        const vx = px + 58, vw = pw - 58 - 8;
        text(c, FONT, '<', vx, ry, sel ? C.pink : C.dim); text(c, FONT, '>', vx + vw - 8, ry, sel ? C.pink : C.dim);
        const v = r === 'pose' ? POSES[this.a.pose][0] : TAUNTS[this.a.taunt];
        if (r === 'pose') textC(c, FONT, v, vx + vw / 2, ry, '#ffffff');
        else textC(c, TINY, v.length > Math.floor((vw - 20) / 4) ? v.slice(0, Math.floor((vw - 20) / 4) - 2) + '..' : v, vx + vw / 2, ry + 1, '#ffffff');
        this.hits.push({ x: px + 4, y: ry - 2, w: pw - 8, h: rowH, fn: () => { this.row = i; } });
        this.hits.push({ x: vx - 3, y: ry - 2, w: 13, h: rowH, fn: () => { this.row = i; this.change(r, -1); } });
        this.hits.push({ x: vx + vw - 10, y: ry - 2, w: 13, h: rowH, fn: () => { this.row = i; this.change(r, 1); } });
        continue;
      }
      if (r === 'back' || r === 'start') {
        const label = r === 'back' ? '< BACK TO BODY' : this.startLabel;
        textC(c, FONT, label, px + pw / 2, ry, r === 'start' ? (sel && blink ? C.yellow : C.pink) : sel ? C.yellow : C.lilac);
        this.hits.push({ x: px + 4, y: ry - 2, w: pw - 8, h: rowH, fn: () => { if (this.row === i) { if (r === 'back') this.toStep1(); else this.result = 'start'; } else this.row = i; } });
        continue;
      }
      const k = i, o = OUTFITS[k], worn = this.a.outfit === k;
      this.hits.push({ x: px + 4, y: ry - 2, w: pw - 8, h: rowH, fn: () => { this.row = k; this.a.outfit = k; } });
      // Colour chips: top, bottom, accent.
      const chips = [o.top, o.bottom, o.acc ?? o.belt ?? o.stripe ?? o.top];
      for (let j = 0; j < 3; j++) { c.fillStyle = INK; c.fillRect(px + 9 + j * 6, ry, 6, 7); c.fillStyle = chips[j]; c.fillRect(px + 10 + j * 6, ry + 1, 4, 5); }
      text(c, FONT, o.name, px + 32, ry, worn ? '#ffffff' : sel ? C.yellow : C.mint);
      if (worn) textR(c, FONT, blink || !sel ? '*' : '', px + pw - 10, ry, C.yellow);
    }
    // Description of the highlighted outfit.
    const cur = this.row < OUTFITS.length ? OUTFITS[this.row] : OUTFITS[this.a.outfit];
    const lines = wrap(cur.desc, Math.floor((pw - 16) / 4));
    const dy = py + ph - descH - 4;
    c.fillStyle = 'rgba(27,15,58,0.9)'; c.fillRect(px + 6, dy, pw - 12, descH);
    for (let j = 0; j < lines.length && j < 3; j++) text(c, TINY, lines[j], px + 10, dy + 4 + j * 7, C.lilac, 1, null);
  }

  private background(c: CanvasRenderingContext2D, W: number, H: number, now: number): void {
    const top = [0x4a, 0x2f, 0x86], bot = [0x22, 0x14, 0x46];
    for (let y = 0; y < H; y += 6) {
      const f = y / H;
      c.fillStyle = `rgb(${Math.round(top[0] + (bot[0] - top[0]) * f)},${Math.round(top[1] + (bot[1] - top[1]) * f)},${Math.round(top[2] + (bot[2] - top[2]) * f)})`;
      c.fillRect(0, y, W, 6);
    }
    // Diagonal speed stripes, versus-screen style.
    const off = Math.floor(now * 24) % 24;
    c.fillStyle = 'rgba(255,79,216,0.07)';
    for (let x = -H; x < W; x += 24) for (let y = 0; y < H; y += 2) c.fillRect(x + off + y * 0.5, y, 8, 2);
    // Checker floor under the stage.
    const fy = H - 30;
    for (let y = fy; y < H; y += 4) for (let x = 0; x < W; x += 8) {
      c.fillStyle = ((x >> 3) + (y >> 2)) % 2 ? '#2a1b4d' : '#352263';
      c.fillRect(x, y, 8, 4);
    }
    c.fillStyle = C.hot; c.fillRect(0, fy, W, 1);
  }
}

// ---------------------------------------------------------------- portraits and the paper doll

const PORTRAIT_STYLE: Record<number, number> = {
  [HAIR.spikes]: 0, [HAIR.short]: 4, [HAIR.long]: 1, [HAIR.ponytail]: 1, [HAIR.pompadour]: 5, [HAIR.flatTop]: 6, [HAIR.mohawk]: 7, [HAIR.bun]: 3, [HAIR.bald]: 8,
  [HAIR.shaggy]: 9, [HAIR.slicked]: 10, [HAIR.buzz]: 11, [HAIR.braid]: 12, [HAIR.messy]: 13,
};
/** The HUD/select-screen face for an avatar. */
export function facePortrait(size: number, a: Avatar): HTMLCanvasElement {
  const skin = SKINS[a.skin];
  return portrait(size, {
    kind: KIND.player, skin, hair: a.hair === HAIR.bald ? skin : HAIR_COLS[a.hairCol][1], shirt: OUTFITS[a.outfit].top, seed: 0.5,
    style: PORTRAIT_STYLE[a.hair] ?? 0, eye: EYE_COLS[a.eyes][1], face: a.face, detail: a.detail, beard: HAIR_COLS[a.hairCol][1],
  });
}

const maskCanvas = canvas(DW, DH);
/** The doll as a white silhouette, for the change flash. */
function dollMask(d: HTMLCanvasElement): HTMLCanvasElement {
  const x = ctx2d(maskCanvas);
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, DW, DH);
  x.drawImage(d, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, DW, DH);
  x.globalCompositeOperation = 'source-over';
  return maskCanvas;
}

/**
 * The 90s comic-cover look over the flat doll, lit from the top left:
 *  - ink lines where one material meets another (cloth against skin, belt against shirt),
 *  - a shadow band down the far side and underside of every form, cross-hatched like pen work,
 *  - a thin rim of light on the near side.
 * Rows above `faceEnd` (the head) get light and shadow but no hatching or inner lines, so the face stays clean.
 */
function comicInk(c: CanvasRenderingContext2D, faceEnd: number): void {
  const img = c.getImageData(0, 0, DW, DH), d = img.data, src = new Uint8ClampedArray(d);
  const A = (x: number, y: number) => (x < 0 || y < 0 || x >= DW || y >= DH ? 0 : src[(y * DW + x) * 4 + 3]);
  const far = (i: number, j: number) => Math.abs(src[i] - src[j]) + Math.abs(src[i + 1] - src[j + 1]) + Math.abs(src[i + 2] - src[j + 2]) > 110;
  const lum = (i: number) => src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    const i = (y * DW + x) * 4;
    if (!src[i + 3]) continue;
    let k = 1;
    const face = y < faceEnd;
    // Far side and underside of the form: shade, then hatch.
    const shadow = !A(x + 2, y) || !A(x + 3, y) || (!face && !A(x, y + 2));
    if (shadow) {
      k = 0.76;
      if (!face && (x - y) % 3 === 0) k = 0.56;
    } else if (!A(x - 1, y) || !A(x, y - 1)) k = 1.16; // rim light
    // Inner ink line: darken the darker side of a hard colour edge.
    if (!face) {
      for (const [nx, ny] of [[x + 1, y], [x, y + 1], [x - 1, y], [x, y - 1]]) {
        if (!A(nx, ny)) continue;
        const j = (ny * DW + nx) * 4;
        if (far(i, j) && lum(i) <= lum(j)) { k = Math.min(k, 0.38); break; }
      }
    }
    if (k !== 1) { d[i] = Math.min(255, src[i] * k); d[i + 1] = Math.min(255, src[i + 1] * k); d[i + 2] = Math.min(255, src[i + 2] * k); }
  }
  c.putImageData(img, 0, 0);
}

const dollCanvas = canvas(DW, DH), dollOut = canvas(DW, DH);
let dollKey = '';

/**
 * Front-view pixel doll: plain white underwear (and a sports top for female/unspecified bodies) on the
 * body step, the avatar's outfit on the outfit step. Lit from the top left.
 */
export function drawDoll(a: Avatar, dressed: boolean, now: number): HTMLCanvasElement {
  const bob = Math.floor(now * 1.6) % 2;
  const blinkEyes = (now % 3.4) < 0.14;
  const key = `${JSON.stringify(a)}|${dressed}|${bob}|${blinkEyes}`;
  if (key === dollKey) return dollOut;
  dollKey = key;
  const c = ctx2d(dollCanvas);
  c.clearRect(0, 0, DW, DH);
  const R = (x: number, y: number, w: number, h: number, col: string) => {
    if (w <= 0 || h <= 0) return;
    c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const skin = SKINS[a.skin], skD = shade(skin, 0.8), skL = shade(skin, 1.12);
  const hairC = a.hair === HAIR.bald ? skin : HAIR_COLS[a.hairCol][1], hD = shade(hairC, 0.7), hL = shade(hairC, 1.35);
  const b = a.build / 7, f = a.sex === 'f', u = a.sex === 'u', m = !f && !u;
  // Muscle 0..1 (slim .. jacked); men show it most, women least.
  const mu = a.muscle / 3, mk = m ? mu : f ? mu * 0.35 : mu * 0.6;
  const T = Math.round(62 + a.height * 3.3 - (f ? 3 : u ? 1 : 0));
  const ground = DH - 3, top = ground - T, cx = DW / 2;
  const hh = 11, headTop = top + bob;
  const sy = top + hh + 2;
  const tl = Math.round(T * 0.31), hipY = sy + tl, waistY = sy + Math.round(tl * 0.58);
  // Male: broad shoulders, V taper to narrow hips. Female: narrow waist, wider hips. Unspecified: between.
  const sw = (f ? 6.3 : u ? 6.9 : 7.4) + mk * 3 + b * 5, ww = (f ? 4.6 : u ? 5.4 : 5.9) + b * 6.5, hw = (f ? 7.4 : u ? 6.8 : 6.2) + b * 4;
  const halfAt = (y: number) => y < waistY
    ? sw + (ww - sw) * Math.sin(((y - sy) / (waistY - sy)) * Math.PI / 2)
    : ww + (hw - ww) * ((y - waistY) / Math.max(1, hipY - waistY));
  const aw = 3 + Math.round(b * 2.4 + mk * 1.6);
  const handY = hipY + Math.round(T * 0.07);
  const crotch = hipY + 3, ankle = ground - 2;
  const legRows = ankle - hipY;
  // Each leg: a centre offset from cx and a half width, shaped thigh > knee > calf > ankle.
  // Men stand wider with heavier thighs and calves; women's legs taper in with a slimmer calf.
  const thigh = hw * 0.5 + (f ? 0.4 : 0.3) + mk * 1.2;
  const knee = (m ? 2.3 : f ? 2.0 : 2.1) + mk * 0.5 + b * 1.2;
  const calf = (m ? 2.7 : f ? 2.5 : 2.6) + mk * 1.3 + b * 1.5;
  const ankW = (m ? 1.9 : 1.5) + b * 0.7;
  const legT = (y: number) => Math.max(0, Math.min(1, (y - hipY) / legRows));
  const legW = (y: number) => {
    const t = legT(y);
    if (t < 0.48) return thigh + (knee - thigh) * Math.pow(t / 0.48, 1.3);
    if (t < 0.7) return knee + (calf - knee) * Math.sin(((t - 0.48) / 0.22) * Math.PI / 2);
    return calf + (ankW - calf) * Math.pow((t - 0.7) / 0.3, 0.8);
  };
  const legC = (y: number) => hw - thigh + (m ? 0.3 : 0) + legT(y) * (m ? 1.2 + mu * 1.4 : f ? -0.6 : 0.8);
  const kneeY = hipY + Math.round(legRows * 0.48);
  /** One row of both legs in colour `col`, widened by `pad`; joined above the crotch. */
  const legRow = (y: number, col: string, pad = 0, lite?: string, dark?: string) => {
    if (y < crotch) {
      const o = (y <= hipY ? halfAt(Math.min(y, hipY)) : legC(y) + legW(y)) + pad;
      R(cx - o, y, o * 2, 1, col);
      if (lite) R(cx - o, y, 1, 1, lite);
      if (dark) R(cx + o - 1, y, 1, 1, dark);
      return;
    }
    const c0 = legC(y), w = legW(y) + pad;
    for (const side of [-1, 1]) {
      const x0 = cx + side * c0 - w;
      R(x0, y, w * 2, 1, col);
      if (lite) R(x0, y, 1, 1, lite);
      if (dark) R(x0 + w * 2 - 1, y, 1, 1, dark);
    }
  };
  /** A foot (or shoe) under each leg, toes turned slightly out. */
  const feet = (col: string, under: string, pad = 0) => {
    const c0 = legC(ankle - 1), w = ankW + 1 + pad;
    for (const side of [-1, 1]) {
      const x0 = cx + side * c0 - w + (side < 0 ? -1 : 0);
      R(x0, ankle - pad, w * 2 + 1, 2 + pad, col);
      R(x0, ankle + 1, w * 2 + 1, 1, under);
    }
  };

  // --- Body (skin).
  // Neck.
  const nw = 4 + Math.round(b * 2 + mk * 2.4);
  R(cx - nw / 2, headTop + hh - 1, nw, sy - headTop - hh + 2, skD);
  // Arms: two segments (shoulder > elbow > hand) per side, posed. Arms behind the body now, in front later.
  const o = OUTFITS[a.outfit];
  const pose = POSES[a.pose] ?? POSES[0];
  const armLen = handY - sy, UA = armLen * 0.5, FA = armLen * 0.47;
  const big = mk > 0.9 ? 2 : mk > 0.3 ? 1 : 0;
  type Arm = { e: [number, number]; h: [number, number]; front: boolean; hand: 'fist' | 'open' | 'none' | 'thumb' | 'flat' };
  const armFor = (kind: string, sd: number): Arm => {
    const Sx = cx + sd * (sw - aw / 2 + 0.5), Sy = sy + 2 + bob;
    switch (kind) {
      case 'guard': return { e: [Sx + sd * 2.5, Sy + UA * 0.85], h: [cx + sd * 3.5, sy + 4 + bob], front: true, hand: 'fist' };
      case 'thumb': return { e: [Sx + sd * 2.5, Sy + UA * 0.9], h: [cx + sd * 4.5, sy + 6 + bob], front: true, hand: 'thumb' };
      case 'cross': return { e: [Sx + sd * 1.5, Sy + UA * 0.95], h: [cx - sd * (sw - 3), sy + 8 + (sd > 0 ? 2 : 0) + bob], front: true, hand: 'flat' };
      case 'hip': return { e: [Sx + sd * (4.5 + b * 2), Sy + UA * 0.75], h: [cx + sd * (ww + 0.5), waistY + 2 + bob], front: false, hand: 'flat' };
      case 'pocket': return { e: [Sx + sd * 2, Sy + UA], h: [cx + sd * (hw - 0.5), hipY + 1 + bob], front: false, hand: 'none' };
      case 'flex': return { e: [Sx + sd * UA * 0.95, Sy + 1], h: [Sx + sd * UA * 1.05, Sy - FA * 0.85], front: false, hand: 'fist' };
      case 'wave': return { e: [Sx + sd * UA * 0.7, Sy - UA * 0.3], h: [Sx + sd * UA * 1.0, Sy - UA * 0.3 - FA * 0.9], front: false, hand: 'open' };
      case 'victory': return { e: [Sx + sd * UA * 0.35, Sy - UA * 0.75], h: [Sx + sd * UA * 0.45, Sy - UA * 0.75 - FA], front: false, hand: 'fist' };
      default: return { e: [Sx + sd * (0.8 + b), Sy + UA], h: [Sx + sd * (1.4 + b * 1.5), Sy + UA + FA], front: false, hand: 'flat' };
    }
  };
  /** Thick line by stamping squares; width and colour vary along it (t 0..1). */
  const seg = (ax: number, ay: number, bx: number, by: number, wAt: (t: number) => number, colAt: (t: number) => string) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5));
    for (let k = 0; k <= n; k++) {
      const t = k / n, w = wAt(t);
      R(ax + (bx - ax) * t - w / 2, ay + (by - ay) * t - w / 2, w, w, colAt(t));
    }
  };
  const drawArm = (sd: number, front: boolean) => {
    const A = armFor(sd < 0 ? pose[1] : pose[2], sd);
    if (A.front !== front) return;
    const Sx = cx + sd * (sw - aw / 2 + 0.5), Sy = sy + 2 + bob;
    const sleeve = dressed ? o.sleeves : 0;
    const upW = (t: number) => aw + big * (0.8 * Math.max(0, 1 - t * 3) + Math.sin(Math.PI * Math.min(1, t * 1.1)));
    const upC = (t: number) => (sleeve === 2 || (sleeve === 1 && t < 0.55) ? o.top : skin);
    const foC = () => (sleeve === 2 ? o.top : skin);
    const hs = aw + 1;
    if (front) {
      // An ink edge so an arm in front of the body reads against it.
      seg(Sx, Sy, A.e[0], A.e[1], (t) => upW(t) + 2, () => INK);
      seg(A.e[0], A.e[1], A.h[0], A.h[1], () => aw + 2, () => INK);
      if (A.hand !== 'none') R(A.h[0] - hs / 2 - 1, A.h[1] - hs / 2 - 1, hs + 2, hs + 2, INK);
    }
    seg(Sx, Sy, A.e[0], A.e[1], upW, upC);
    seg(A.e[0], A.e[1], A.h[0], A.h[1], () => aw, foC);
    if (sleeve === 2 && o.stripe) seg(A.e[0], A.e[1], A.h[0], A.h[1], () => 1, () => o.stripe!);
    const hx = A.h[0] - hs / 2, hy = A.h[1] - hs / 2;
    switch (A.hand) {
      case 'fist': R(hx, hy, hs, hs, skin); R(hx, hy + hs - 1, hs, 1, skD); R(hx + 1, hy + 1, hs - 2, 1, skL); break;
      case 'thumb': R(hx, hy, hs, hs, skin); R(hx, hy + hs - 1, hs, 1, skD); R(sd < 0 ? hx + hs - 1 : hx, hy - 3, front ? 1 : 1, 3, skin); if (front) { R(sd < 0 ? hx + hs : hx - 1, hy - 3, 1, 3, INK); R(sd < 0 ? hx + hs - 1 : hx, hy - 4, 1, 1, INK); } break;
      case 'open': R(hx, hy, hs, 3, skin); for (let k = 0; k < hs; k += 2) R(hx + k, hy - 2, 1, 2, skin); R(sd > 0 ? hx + hs : hx - 1, hy + 1, 1, 1, skin); break;
      case 'flat': R(hx + 0.5, hy, hs - 1, hs, skin); R(hx + 0.5, hy + hs - 1, hs - 1, 1, skD); break;
    }
  };
  drawArm(-1, false); drawArm(1, false);
  for (let y = sy; y <= hipY; y++) {
    const h = halfAt(y) - (y === sy ? 1.5 : 0);
    R(cx - h, y, h * 2, 1, skin);
    R(cx + h - 1, y, 1, 1, skD);
    R(cx - h, y, 1, 1, skL);
  }
  // Chest and belly details.
  if (f || u) {
    const r = (f ? 2.6 : 1.8) + b * 1.2, cyy = sy + 5 + (f ? 1 : 0);
    for (const side of [-1, 1]) for (let dy = -r; dy <= r; dy++) {
      const w = Math.sqrt(Math.max(0, r * r - dy * dy));
      R(cx + side * (r + 0.5) - w, cyy + dy + 1, w * 2, 1, skin);
    }
    R(cx - 2 * r, cyy + r + 1.5, r * 4, 1, skD);
  } else {
    if (mu > 0) { R(cx - sw + 2, sy + 6, sw - 2.5, 1, skD); R(cx + 0.5, sy + 6, sw - 2.5, 1, skD); } // pecs
    if (mu > 0.9) { R(cx - sw + 2, sy + 7, sw - 3.5, 1, shade(skin, 0.88)); R(cx + 1.5, sy + 7, sw - 3.5, 1, shade(skin, 0.88)); R(cx - 0.5, sy + 2, 1, 5, skD); }
    if (b < 0.6 && mu > 0.5) { R(cx - 1, sy + 9, 1, 1, skD); R(cx + 1, sy + 9, 1, 1, skD); R(cx - 1, sy + 11, 1, 1, skD); R(cx + 1, sy + 11, 1, 1, skD); } // abs
  }
  R(cx - 0.5, waistY + 2, 1, 1, skD); // navel
  // Legs.
  for (let y = hipY + 1; y < ankle; y++) legRow(y, skin, 0, skL, skD);
  if (mk > 0.3) {
    // Muscle lines: the quad's inner sweep down to the knee, kneecaps, calf shadow.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) { const y = kneeY - 8 + k * 1.5; R(cx + side * (legC(y) - legW(y) * 0.2), y, 1, 1, skD); }
      R(cx + side * legC(kneeY) - 1, kneeY, 2, 1, skD);
      const cy = hipY + Math.round(legRows * 0.66);
      R(cx + side * (legC(cy) + legW(cy) * 0.45) - (side < 0 ? 0 : 1), cy, 1, 4, skD);
    }
  } else {
    for (const side of [-1, 1]) R(cx + side * legC(kneeY) - 0.5, kneeY, 1, 1, skD);
  }
  feet(skin, skD);

  // --- Head.
  const x0 = cx - 5, x1 = cx + 5, y0 = headTop;
  R(x0 + 1, y0, 8, hh, skin); R(x0, y0 + 1, 10, hh - 3, skin); R(x0 + 2, y0 + hh, 6, 1, skin);
  if (m) { R(x0, y0 + hh - 3, 10, 2, skin); R(x0 + 1, y0 + hh - 1, 8, 1, skin); R(x0 + 1, y0 + hh, 8, 1, skD); } // square jaw
  R(x1 - 1, y0 + 2, 1, hh - 4, skD); R(x0 - 1, y0 + 4, 1, 2, skD); R(x1, y0 + 4, 1, 2, skD); // shade side, ears
  // Face: eyes with a highlight, brows, then the detail (facial hair etc.), then the mouth.
  const ey = y0 + 5, eyeC = EYE_COLS[a.eyes][1];
  const fc = FACES[a.face] ?? 'GRIN', det = DETAILS[a.detail] ?? 'NONE';
  const brow = a.hair === HAIR.bald ? shade(skin, 0.55) : hD, fh = HAIR_COLS[a.hairCol][1];
  const lip = '#7a1a3a', blush = mix(skin, '#ff5a8a', 0.35);
  const eye = (x: number, closed: boolean, lid: boolean) => {
    if (closed) { R(x, ey + 1, 2, 1, INK); return; }
    R(x, ey, 2, 2, eyeC); R(x, ey, 1, 1, '#ffffff');
    if (lid) R(x, ey, 2, 1, skD);
  };
  eye(cx - 4, blinkEyes, fc === 'COOL');
  if (fc === 'WINK') { R(cx + 2, ey + 1, 2, 1, INK); R(cx + 1, ey, 1, 1, INK); } else eye(cx + 2, blinkEyes, fc === 'COOL');
  if (fc === 'TOUGH' || fc === 'SCARRED') { R(cx - 4, ey - 2, 2, 1, brow); R(cx - 2, ey - 1, 1, 1, brow); R(cx + 2, ey - 2, 2, 1, brow); R(cx + 1, ey - 1, 1, 1, brow); }
  else if (fc === 'SMIRK') { R(cx - 4, ey - 2, 2, 1, brow); R(cx + 2, ey - 3, 2, 1, brow); }
  else { R(cx - 4, ey - 2, 2, 1, brow); R(cx + 2, ey - 2, 2, 1, brow); }
  R(cx - 0.5, ey + 2, 1, 1, skD); // nose
  if (fc === 'GRIN' || fc === 'WINK') { R(cx - 5, ey + 3, 1, 1, blush); R(cx + 4, ey + 3, 1, 1, blush); }
  switch (det) {
    case 'FRECKLES': for (const [fx, fy] of [[-4, 3], [-3, 4], [-5, 4], [3, 3], [2, 4], [4, 4]]) R(cx + fx, ey + fy, 1, 1, shade(skin, 0.75)); break;
    case 'STUBBLE': for (let yy = y0 + 8; yy <= y0 + hh; yy++) for (let xx = x0 + 1; xx < x1 - 1; xx++) if ((xx + yy) % 2 === 0) R(xx, yy, 1, 1, mix(skin, fh, 0.35)); break;
    case 'BEARD': R(x0, y0 + 6, 1, 4, fh); R(x1 - 1, y0 + 6, 1, 4, fh); R(x0, y0 + 8, 10, 3, fh); R(x0 + 1, y0 + 11, 8, 1, fh); R(x0 + 2, y0 + 12, 6, 1, fh); R(cx - 3, y0 + 8, 6, 1, fh); break;
    case 'MOUSTACHE': break;
    case 'NOSE PLASTER': R(cx - 2, ey + 2, 4, 1, '#f4e2c0'); R(cx - 1, ey + 1, 1, 3, '#f4e2c0'); R(cx + 1, ey + 2, 1, 1, '#d8c09a'); break;
    case 'EARRINGS': R(x0 - 1, y0 + 6, 1, 2, '#ffd23a'); R(x1, y0 + 6, 1, 2, '#ffd23a'); break;
    case 'GREASE SMEAR':
      // A dark smear of engine grease across the brow, a few drips.
      for (let yy = ey - 4; yy <= ey - 2; yy++) for (let xx = x0; xx < x1; xx++) {
        const k = (xx + yy) & 1;
        if (yy === ey - 4 ? k && xx > x0 + 2 && xx < x1 - 2 : yy === ey - 2 ? k || xx < x0 + 2 || xx > x1 - 3 : true) R(xx, yy, 1, 1, mix(skin, '#2a2018', 0.75));
      }
      R(x0, ey - 1, 1, 3, mix(skin, '#2a2018', 0.7)); R(x1 - 1, ey - 1, 1, 2, mix(skin, '#2a2018', 0.7)); // drips down the temples
      break;
    case 'FACE PAINT': R(cx - 5, ey + 3, 2, 1, C.hot); R(cx - 5, ey + 4, 1, 1, C.cyan); R(cx + 3, ey + 3, 2, 1, C.hot); R(cx + 4, ey + 4, 1, 1, C.cyan); break;
  }
  const my = y0 + 9;
  const mouthOnBeard = det === 'BEARD';
  switch (fc) {
    case 'GRIN': R(cx - 2, my - 1, 5, 2, lip); R(cx - 1, my - 1, 3, 1, '#ffffff'); R(cx - 3, my - 2, 1, 1, lip); R(cx + 3, my - 2, 1, 1, lip); break;
    case 'WINK': R(cx - 2, my, 4, 1, lip); R(cx + 2, my - 1, 1, 1, lip); R(cx - 3, my - 1, 1, 1, lip); R(cx - 1, my + 1, 2, 1, '#ff7a9a'); break;
    case 'SMIRK': case 'SCARRED': R(cx - 1, my, 3, 1, lip); R(cx + 2, my - 1, 1, 1, lip); break;
    case 'COOL': R(cx - 1, my, 3, 1, lip); break;
    default: R(cx - 2, my, 4, 1, mouthOnBeard ? INK : shade(skin, 0.5));
  }
  if (det === 'GOATEE') {
    // Thin moustache into a chin goatee.
    R(cx - 2, my - 1, 5, 1, fh); R(cx - 3, my - 1, 1, 2, fh); R(cx + 3, my - 1, 1, 2, fh);
    R(cx - 2, my + 1, 5, y0 + hh - my, fh); R(cx - 1, y0 + hh + 1, 3, 1, fh);
    R(cx - 1, my, 3, 1, fc === 'GRIN' ? '#ffffff' : lip);
  }
  if (det === 'MOUSTACHE') { R(cx - 3, my - 1 - (fc === 'GRIN' ? 1 : 0), 6, 1, fh); R(cx - 3, my - (fc === 'GRIN' ? 1 : 0), 1, 1, fh); R(cx + 2, my - (fc === 'GRIN' ? 1 : 0), 1, 1, fh); }
  if (fc === 'SCARRED') { R(cx + 3, ey - 2, 1, 1, '#c85a6a'); R(cx + 3, ey + 1, 1, 1, '#c85a6a'); R(cx + 4, ey + 2, 1, 1, '#c85a6a'); }

  // --- Clothes.
  if (dressed) {
    const tc = o.top, tD = shade(tc, 0.78), tL = shade(tc, 1.18), bc = o.bottom, bD = shade(bc, 0.75), bL = shade(bc, 1.15);
    // Torso.
    const startY = o.straps ? sy + 5 : sy;
    for (let y = startY; y <= hipY; y++) {
      const h = halfAt(y) + 0.5 - (y === sy ? 1.5 : 0);
      R(cx - h, y, h * 2, 1, tc); R(cx + h - 1, y, 1, 1, tD); R(cx - h, y, 1, 1, tL);
    }
    if (f || u) {
      const r = (f ? 2.6 : 1.8) + b * 1.2, cyy = sy + 5 + (f ? 1 : 0);
      if (!o.straps || cyy - r >= startY) for (const side of [-1, 1]) for (let dy = -r; dy <= r; dy++) {
        const w = Math.sqrt(Math.max(0, r * r - dy * dy)) + 0.5;
        if (cyy + dy + 1 >= startY) R(cx + side * (r + 0.5) - w, cyy + dy + 1, w * 2, 1, tc);
      }
      if (o.straps) for (let y = sy + 5; y <= sy + 5 + r * 2 + 1; y++) { const h = halfAt(y) + 0.5; R(cx - h, y, h * 2, 1, tc); }
      R(cx - 2 * r, cyy + r + 1.5, r * 4, 1, tD);
    }
    if (o.straps) { R(cx - sw + 2, sy, 2, 6, tc); R(cx + sw - 4, sy, 2, 6, tc); }
    if (o.sleeves && !o.extras.includes('gi') && !o.extras.includes('jacket')) R(cx - 2, sy, 4, 2, skin); // crew neck
    if (o.extras.includes('gi')) {
      for (let k = 0; k < 6; k++) R(cx - 3 + k * 0.5, sy + k, 6 - k, 1, skin); // V neck
      for (let k = 0; k < 9; k++) R(cx - 4 + k * 0.5, sy + k, 1, 1, tD); // lapel
    }
    if (o.extras.includes('jacket')) {
      R(cx - 2, sy, 4, hipY - sy, '#d8d8e0'); R(cx - 0.5, sy + 2, 1, hipY - sy - 2, '#9a9aa8'); // tee and zip
      R(cx - 4, sy, 2, 3, shade(tc, 1.4)); R(cx + 2, sy, 2, 3, shade(tc, 1.4)); // collar
      R(cx - sw + 1, waistY + 3, 3, 2, shade(tc, 1.3)); // pocket glint
    }
    if (o.extras.includes('pockets')) { R(cx - sw + 2, sy + 4, 4, 3, tD); R(cx + sw - 6, sy + 4, 4, 3, tD); R(cx - 0.5, sy + 1, 1, hipY - sy - 1, tD); }
    // Bottoms.
    const legEnd = hipY + Math.max(3, Math.round(legRows * o.legLen));
    for (let y = hipY - 1; y < Math.min(ankle, legEnd); y++) legRow(y, bc, 0.5, o.stripe ?? bL, o.stripe ?? bD);
    if (legEnd < ankle) legRow(legEnd - 1, bD, 0.5);
    if (o.extras.includes('camo')) {
      for (let y = hipY; y < legEnd; y += 2) for (let x = -8; x < 8; x += 2) if (hash(x, y, 7) < 0.3) R(cx + x, y, 2, 1, hash(x, y, 3) < 0.5 ? '#3a4422' : '#8a8a50');
      for (let y = sy + 2; y < hipY - 1; y += 2) for (let x = -8; x < 8; x += 2) if (hash(x, y, 9) < 0.18) R(cx + x, y, 2, 1, '#3e4a22');
    }
    if (o.extras.includes('rips')) { R(cx - legC(kneeY) - 1, kneeY, 2, 1, skin); R(cx + legC(kneeY + 2) - 1, kneeY + 2, 2, 1, skin); }
    if (o.extras.includes('kneepads')) for (let k = -1; k < 2; k++) legRow(kneeY + k, o.acc ?? '#ffffff', 0.5);
    if (o.extras.includes('bib')) {
      R(cx - 4, sy + 4, 8, hipY - sy - 3, bc); R(cx + 3, sy + 4, 1, hipY - sy - 3, bD);
      R(cx - sw + 2, sy, 2, 5, bc); R(cx + sw - 4, sy, 2, 5, bc); R(cx - 3, sy + 4, 1, 1, '#e8b54a'); R(cx + 2, sy + 4, 1, 1, '#e8b54a');
      R(cx - 2, sy + 7, 4, 3, bD);
    }
    if (o.belt) { R(cx - halfAt(hipY - 1) - 0.5, hipY - 2, halfAt(hipY - 1) * 2 + 1, 2, o.belt); R(cx - 1, hipY - 2, 2, 2, o.extras.includes('gi') ? o.belt : '#e8b54a'); }
    if (o.extras.includes('gi')) { R(cx - 3, hipY, 2, 5, o.belt ?? INK); R(cx + 1, hipY, 2, 4, o.belt ?? INK); }
    if (o.extras.includes('dogtags')) { for (let k = 0; k < 4; k++) { R(cx - 2 + k * 0.5, sy + k, 1, 1, '#9aa0aa'); R(cx + 1 - k * 0.5, sy + k, 1, 1, '#9aa0aa'); } R(cx - 1, sy + 4, 2, 3, o.acc ?? '#c9ced6'); }
    // Shoes / boots.
    if (o.shoes) {
      const boot = Math.round(legRows * (o.bootLen ?? 0));
      for (let y = ankle - boot; y < ankle; y++) legRow(y, o.shoes, 0.5);
      feet(o.shoes, shade(o.shoes, 0.6), 1);
      legRow(ankle - 1, shade(o.shoes, 1.4), 0.5);
    }
  }

  drawArm(-1, true); drawArm(1, true);

  // --- Hair (after clothes so long hair falls over the shoulders).
  const H = (x: number, y: number, w: number, h: number) => R(x, y, w, h, hairC);
  switch (a.hair) {
    case HAIR.spikes:
      H(x0 - 1, y0 - 1, 12, 4); H(x0 - 1, y0 + 2, 1, 3); H(x1, y0 + 2, 1, 3);
      for (let k = 0; k < 4; k++) { H(x0 + k * 3 - 1, y0 - 3, 2, 2); R(x0 + k * 3, y0 - 5, 1, 2, hairC); }
      R(x0 + 1, y0, 4, 1, hL);
      break;
    case HAIR.short: H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 2); H(x1, y0 + 2, 1, 2); R(x0 + 1, y0 - 1, 4, 1, hL); break;
    case HAIR.long:
      H(x0 - 1, y0 - 1, 12, 3); H(x0 - 2, y0 + 1, 2, 15); H(x1, y0 + 1, 2, 15); H(x0, y0 + 2, 4, 1); R(x0 + 1, y0 - 1, 4, 1, hL);
      R(x0 - 2, y0 + 15, 2, 1, hD); R(x1, y0 + 15, 2, 1, hD);
      break;
    case HAIR.ponytail:
      H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 2); H(x1, y0 + 1, 2, 3); H(x1 + 1, y0 + 4, 2, 9); R(x1 + 1, y0 + 3, 2, 1, C.hot);
      R(x0 + 1, y0 - 1, 4, 1, hL);
      break;
    case HAIR.pompadour: H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 - 5, 12, 5); H(x0 - 3, y0 - 4, 7, 3); R(x0 - 2, y0 - 4, 5, 1, hL); H(x1, y0 + 2, 1, 2); break;
    case HAIR.flatTop: H(x0 - 1, y0 - 6, 12, 7); R(x0 - 1, y0 - 6, 12, 1, hL); R(x0 - 1, y0 + 1, 1, 2, hD); R(x1, y0 + 1, 1, 2, hD); break;
    case HAIR.mohawk: H(cx - 1.5, y0 - 6, 3, 7); R(cx - 1.5, y0 - 6, 1, 6, hL); R(x0, y0, 3, 1, skD); R(x1 - 3, y0, 3, 1, skD); break;
    case HAIR.bun: H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 3); H(x1, y0 + 2, 1, 3); H(cx - 2, y0 - 5, 5, 4); H(cx - 3, y0 - 4, 7, 2); R(cx - 1, y0 - 5, 2, 1, hL); break;
    case HAIR.bald: R(x0 + 2, y0 + 1, 2, 1, '#ffffff'); break;
    case HAIR.shaggy:
      // A thick mop: full crown, a choppy fringe over the brows, sides to the jaw.
      H(x0 - 1, y0 - 2, 12, 4); H(x0 - 1, y0 + 2, 2, 6); H(x1 - 1, y0 + 2, 2, 6);
      for (let k = 0; k < 5; k++) H(x0 + k * 2, y0 + 2, 2, k % 2 ? 2 : 1);
      R(x0 + 1, y0 - 1, 5, 1, hL); R(x0 - 1, y0 + 7, 2, 1, hD); R(x1 - 1, y0 + 7, 2, 1, hD);
      break;
    case HAIR.slicked:
      // Combed straight back and glossy, tight to the skull.
      H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 3); H(x1, y0 + 1, 2, 3);
      R(x0 + 1, y0 - 1, 7, 1, hL); R(x0 + 2, y0 + 1, 6, 1, hL); R(x1 + 1, y0 + 3, 1, 1, hD);
      break;
    case HAIR.buzz: {
      // Clippered close: the skull shows through.
      const bz = mix(skin, hairC, 0.55);
      R(x0, y0 - 1, 10, 3, bz); R(x0 - 1, y0, 1, 3, bz); R(x1, y0, 1, 3, bz);
      for (let k = 0; k < 10; k += 2) R(x0 + k, y0 - 1, 1, 1, mix(skin, hairC, 0.8));
      R(x0 + 2, y0, 2, 1, mix(bz, '#ffffff', 0.3));
      break;
    }
    case HAIR.braid:
      // Pulled back tight into one long braid over the shoulder.
      H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 2); H(x1, y0 + 1, 2, 4);
      for (let k = 0; k < 8; k++) { const bx = x1 + 1 + (k % 2); H(bx, y0 + 5 + k * 2, 2, 2); R(bx, y0 + 6 + k * 2, 2, 1, hD); }
      R(x1 + 1, y0 + 21, 2, 1, hD); R(x1 + 2, y0 + 22, 1, 2, hairC);
      R(x0 + 1, y0 - 1, 5, 1, hL);
      break;
    case HAIR.messy:
      // Short and tousled, going every way at once.
      H(x0 - 1, y0 - 1, 12, 3); H(x0 - 1, y0 + 2, 1, 2); H(x1, y0 + 2, 1, 2);
      H(x0, y0 - 3, 2, 2); H(x0 + 3, y0 - 2, 3, 1); H(x0 + 6, y0 - 3, 2, 2); H(x1 - 1, y0 - 2, 2, 1); H(x0 + 4, y0 - 3, 1, 1);
      H(x0 + 1, y0 + 2, 1, 2); H(x0 + 4, y0 + 2, 1, 1); H(x0 + 7, y0 + 2, 1, 1);
      R(x0 + 1, y0 - 1, 3, 1, hL); R(x0 + 6, y0 - 2, 2, 1, hL);
      break;
  }
  // Headgear (after hair).
  if (dressed) {
    if (o.extras.includes('goggles')) {
      R(x0 - 1, y0 + 1, 12, 2, '#5a3a1a');
      for (const gx of [cx - 5, cx + 1]) { R(gx, y0 - 0, 4, 4, o.acc ?? '#e8b54a'); R(gx + 1, y0 + 1, 2, 2, '#6af2ff'); R(gx + 1, y0 + 1, 1, 1, '#ffffff'); }
    }
    if (o.extras.includes('headband')) { R(x0 - 1, y0 + 2, 12, 2, o.acc ?? '#d8262c'); R(x1 + 1, y0 + 3, 3, 1, o.acc ?? '#d8262c'); R(x1 + 2, y0 + 4, 3, 1, o.acc ?? '#d8262c'); }
    if (o.extras.includes('cap')) { R(x0 - 1, y0 - 3, 12, 5, o.acc ?? '#d8262c'); R(x0 - 2, y0 + 1, 14, 2, shade(o.acc ?? '#d8262c', 0.7)); R(cx - 1, y0 - 2, 2, 2, '#ffffff'); }
    if (o.extras.includes('shades')) { R(cx - 5, ey - 1, 4, 3, '#0a0a10'); R(cx + 1, ey - 1, 4, 3, '#0a0a10'); R(cx - 1, ey - 1, 2, 1, '#0a0a10'); R(cx - 4, ey - 1, 1, 1, '#8a8aa0'); }
  }

  // --- Underwear on the body step: briefs, and a sports top for female/unspecified bodies.
  if (!dressed) {
    const uw = '#ecebf3', uD = '#b9b6cc', uL = '#ffffff';
    for (let y = hipY - 3; y <= crotch + 5; y++) legRow(y, uw, 0.6, uL, uD);
    R(cx - halfAt(hipY - 3) - 0.5, hipY - 3, halfAt(hipY - 3) * 2 + 1, 1, uD); // waistband
    if (f || u) {
      const t0 = sy + 2, t1 = sy + 2 + (f ? 6 : 5);
      for (let y = t0; y <= t1; y++) { const h = halfAt(y) + 0.5; R(cx - h, y, h * 2, 1, uw); R(cx + h - 1, y, 1, 1, uD); R(cx - h, y, 1, 1, uL); }
      R(cx - halfAt(t1) - 0.5, t1, halfAt(t1) * 2 + 1, 1, uD);
      R(cx - 3, sy, 1, 2, uw); R(cx + 2, sy, 1, 2, uw); // straps
    }
  }

  // --- Ink outline around the figure.
  const o2 = ctx2d(dollOut);
  o2.clearRect(0, 0, DW, DH);
  comicInk(c, sy + 1);
  const d = c.getImageData(0, 0, DW, DH).data;
  o2.fillStyle = INK;
  for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
    if (d[(y * DW + x) * 4 + 3]) continue;
    if ((x + 1 < DW && d[(y * DW + x + 1) * 4 + 3]) || (x > 0 && d[(y * DW + x - 1) * 4 + 3])
      || (y + 1 < DH && d[((y + 1) * DW + x) * 4 + 3]) || (y > 0 && d[((y - 1) * DW + x) * 4 + 3])) o2.fillRect(x, y, 1, 1);
  }
  o2.drawImage(dollCanvas, 0, 0);
  return dollOut;
}

/**
 * Pixel-art UI toolkit. Every UI layer is a low-resolution canvas (about 400-500 logical pixels wide)
 * scaled up by an integer number of device pixels with `image-rendering: pixelated`. Text is drawn
 * from 1-bit glyph masks (Press Start 2P thresholded at 8 px, a hand-made 3x5 font, and system-font
 * CJK thresholded at 10-12 px), tinted and outlined once per colour and cached, then blitted.
 */

export const INK = '#1b0f3a';

export const C = {
  ink: INK,
  pink: '#ff7ad9',
  hot: '#ff4fd8',
  cyan: '#6af2ff',
  yellow: '#fff27a',
  mint: '#8affc1',
  lilac: '#c7a6ff',
  peach: '#ffb38a',
  brass: '#e8b54a',
  white: '#ffffff',
  dim: '#9a8ac8',
} as const;

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return x;
}

// ---------------------------------------------------------------- layers

/** A full-window low-res canvas, integer-scaled in device pixels. */
export class PixelLayer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Logical size. */
  w = 0;
  h = 0;
  /** CSS pixels per logical pixel (device scale / devicePixelRatio). */
  k = 1;
  private key = '';

  constructor(parent: HTMLElement, className: string) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = `pixel-layer ${className}`;
    parent.appendChild(this.canvas);
    this.ctx = ctx2d(this.canvas);
    this.fit();
  }

  /** Match the window. Returns true when the size changed (the canvas is then blank). */
  fit(): boolean {
    const dpr = devicePixelRatio || 1;
    const W = innerWidth, H = innerHeight;
    const key = `${W}x${H}@${dpr}`;
    if (key === this.key) return false;
    this.key = key;
    const s = Math.max(1, Math.floor(Math.min((W * dpr) / 400, (H * dpr) / 250)));
    this.k = s / dpr;
    this.w = Math.ceil(W / this.k);
    this.h = Math.ceil(H / this.k);
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.canvas.style.width = `${this.w * this.k}px`;
    this.canvas.style.height = `${this.h * this.k}px`;
    this.ctx.imageSmoothingEnabled = false;
    return true;
  }
}

// ---------------------------------------------------------------- 1-bit images

/** A 1-bit mask with its tinted / outlined versions cached per colour. */
export class Bits {
  private fills = new Map<string, HTMLCanvasElement>();
  private lines = new Map<string, HTMLCanvasElement>();
  constructor(readonly w: number, readonly h: number, readonly mask: Uint8Array) {}

  fill(color: string): HTMLCanvasElement {
    let c = this.fills.get(color);
    if (!c) {
      c = canvas(this.w, this.h);
      const x = ctx2d(c);
      x.fillStyle = color;
      for (let y = 0; y < this.h; y++) for (let i = 0; i < this.w; i++) if (this.mask[y * this.w + i]) x.fillRect(i, y, 1, 1);
      this.fills.set(color, c);
    }
    return c;
  }

  /** The mask grown by one pixel (8-neighbour), offset by (-1, -1). */
  outline(color: string): HTMLCanvasElement {
    let c = this.lines.get(color);
    if (!c) {
      c = canvas(this.w + 2, this.h + 2);
      const x = ctx2d(c);
      x.fillStyle = color;
      for (let y = 0; y < this.h; y++) for (let i = 0; i < this.w; i++) if (this.mask[y * this.w + i]) x.fillRect(i, y, 3, 3);
      this.lines.set(color, c);
    }
    return c;
  }
}

/** Draw text with a system font and keep only solid pixels (alpha threshold). */
export function rasterText(text: string, font: string, threshold = 110): Bits {
  const probe = ctx2d(canvas(4, 4));
  probe.font = font;
  const m = probe.measureText(text);
  const asc = Math.ceil(m.actualBoundingBoxAscent), desc = Math.ceil(m.actualBoundingBoxDescent);
  const w = Math.ceil(m.width) + 2, h = asc + desc + 2;
  const c = canvas(w, h);
  const x = c.getContext('2d')!;
  x.font = font;
  x.fillStyle = '#fff';
  x.textBaseline = 'alphabetic';
  x.fillText(text, 1, asc + 1);
  const d = x.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) mask[i] = d[i * 4 + 3] >= threshold ? 1 : 0;
  return new Bits(w, h, mask);
}

/** A mask from rows of characters: any char other than '.' or ' ' is set. */
export function bitsFromRows(rows: string[]): Bits {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < rows[y].length; x++) { const ch = rows[y][x]; mask[y * w + x] = ch !== '.' && ch !== ' ' ? 1 : 0; }
  return new Bits(w, h, mask);
}

/** A multi-colour sprite from rows plus a palette (char -> colour), with a 1 px ink outline baked in. */
export function sprite(rows: string[], pal: Record<string, string>, outline: string | null = INK): HTMLCanvasElement {
  const h = rows.length, w = Math.max(...rows.map((r) => r.length));
  const pad = outline ? 1 : 0;
  const c = canvas(w + pad * 2, h + pad * 2);
  const x = ctx2d(c);
  if (outline) x.drawImage(bitsFromRows(rows).outline(outline), 0, 0);
  for (let y = 0; y < h; y++) for (let i = 0; i < rows[y].length; i++) {
    const col = pal[rows[y][i]];
    if (col) { x.fillStyle = col; x.fillRect(i + pad, y + pad, 1, 1); }
  }
  return c;
}

// ---------------------------------------------------------------- fonts

interface Glyph { bits: Bits | null; adv: number; oy: number; }

const PRESS = '"Press Start 2P"';
let fontEpoch = 0;
const fontListeners: (() => void)[] = [];
/** Called when the pixel font finishes loading (glyph caches are rebuilt). */
export function onFontChange(cb: () => void): void { fontListeners.push(cb); }

if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.load(`8px ${PRESS}`).then(() => {
    fontEpoch++;
    for (const cb of fontListeners) cb();
  }).catch(() => { /* keep the fallback */ });
}

export class PixelFont {
  private ascii: (Glyph | undefined)[] = new Array(256);
  private other = new Map<number, Glyph>();
  private epoch = -1;
  constructor(readonly height: number, private make: (code: number) => Glyph | null) {}

  glyph(code: number): Glyph {
    if (this.epoch !== fontEpoch) { this.epoch = fontEpoch; this.ascii = new Array(256); this.other.clear(); }
    let g = code < 256 ? this.ascii[code] : this.other.get(code);
    if (!g) {
      g = this.make(code) ?? this.make(63)!;
      if (code < 256) this.ascii[code] = g; else this.other.set(code, g);
    }
    return g;
  }

  width(s: string, n = s.length): number {
    let w = 0;
    const m = Math.min(n, s.length);
    for (let i = 0; i < m; i++) w += this.glyph(s.charCodeAt(i)).adv;
    return w;
  }
}

const isWide = (c: number) => c >= 0x2e80 && c < 0xffef;
export const CJK_FONT = '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';

/** Press Start 2P at its native 8 px, thresholded to 1 bit. CJK falls back to a 10 px system font. */
export const FONT = new PixelFont(8, (code) => {
  if (code === 32) return { bits: null, adv: 8, oy: 0 };
  if (isWide(code)) {
    const b = rasterText(String.fromCharCode(code), `bold 10px ${CJK_FONT}`, 120);
    return { bits: b, adv: Math.max(9, b.w - 1), oy: 8 - b.h };
  }
  if (code === 0xa5) {
    // Yen sign, hand-drawn in the Press Start 2P style.
    const rows = ['##...##.', '.##.##..', '..###...', '.#####..', '..###...', '.#####..', '..###...', '........'];
    const mask = new Uint8Array(64);
    for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) mask[y * 8 + i] = rows[y][i] === '#' ? 1 : 0;
    return { bits: new Bits(8, 8, mask), adv: 8, oy: 0 };
  }
  if (code < 32 || (code > 126 && code !== 0xb7 && code !== 0xa9)) return null;
  const c = canvas(10, 12);
  const x = c.getContext('2d')!;
  x.font = `8px ${PRESS}, monospace`;
  x.fillStyle = '#fff';
  x.textBaseline = 'alphabetic';
  x.fillText(String.fromCharCode(code), 0, 8);
  const d = x.getImageData(0, 0, 10, 12).data;
  const mask = new Uint8Array(64);
  for (let y = 0; y < 8; y++) for (let i = 0; i < 8; i++) mask[y * 8 + i] = d[(y * 10 + i) * 4 + 3] >= 128 ? 1 : 0;
  return { bits: new Bits(8, 8, mask), adv: 8, oy: 0 };
});

/** A 3x5 font for small print (advance 4; M and W are 5 wide). */
const TINY_ROWS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '1000111011101011000110001', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', '.': '000000000000010', ',': '000000000010100', ':': '000010000010000', '-': '000000111000000',
  '/': '001001010100100', '(': '010100100100010', ')': '010001001001010', '!': '010010010000010', '?': '110001010000010',
  "'": '010010000000000', '+': '000010111010000', '=': '000111000111000', '·': '000000010000000', '&': '010101010101011',
  '%': '101001010100101', '"': '101101000000000', '*': '000101010101000', '>': '100010001010100', '<': '001010100010001',
};
export const TINY = new PixelFont(5, (code) => {
  if (code === 32) return { bits: null, adv: 4, oy: 0 };
  let ch = String.fromCharCode(code);
  if (code === 0xa9) ch = 'C';
  const r = TINY_ROWS[ch.toUpperCase()];
  if (!r) return null;
  const w = r.length / 5;
  const mask = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) mask[i] = r.charCodeAt(i) === 49 ? 1 : 0;
  return { bits: new Bits(w, 5, mask), adv: w + 1, oy: 0 };
});

/**
 * Draw `s` at integer (x, y) and return its width. `scale` multiplies the pixels (integer), `outline`
 * draws a 1-pixel (times scale) border, `shadow` adds the border once more offset down-right,
 * `max` limits the characters (typewriter).
 */
export function text(
  c: CanvasRenderingContext2D, font: PixelFont, s: string, x: number, y: number, color: string,
  scale = 1, outline: string | null = INK, shadow = false, max = 1e9,
): number {
  x = Math.round(x); y = Math.round(y);
  const n = Math.min(s.length, max);
  if (outline) {
    for (let pass = shadow ? 0 : 1; pass < 2; pass++) {
      const o = pass === 0 ? scale : 0;
      let cx = x;
      for (let i = 0; i < n; i++) {
        const g = font.glyph(s.charCodeAt(i));
        if (g.bits) c.drawImage(g.bits.outline(outline), cx - scale + o, y + (g.oy - 1) * scale + o, (g.bits.w + 2) * scale, (g.bits.h + 2) * scale);
        cx += g.adv * scale;
      }
    }
  }
  let cx = x;
  for (let i = 0; i < n; i++) {
    const g = font.glyph(s.charCodeAt(i));
    if (g.bits) c.drawImage(g.bits.fill(color), cx, y + g.oy * scale, g.bits.w * scale, g.bits.h * scale);
    cx += g.adv * scale;
  }
  return cx - x;
}

/** Centred on x. */
export function textC(c: CanvasRenderingContext2D, font: PixelFont, s: string, x: number, y: number, color: string, scale = 1, outline: string | null = INK, shadow = false): number {
  const w = font.width(s) * scale;
  text(c, font, s, Math.round(x - w / 2), y, color, scale, outline, shadow);
  return w;
}

/** Right-aligned to x. */
export function textR(c: CanvasRenderingContext2D, font: PixelFont, s: string, x: number, y: number, color: string, scale = 1, outline: string | null = INK): number {
  const w = font.width(s) * scale;
  text(c, font, s, x - w, y, color, scale, outline);
  return w;
}

/** Word-wrap into lines of at most `cols` characters. */
export function wrap(s: string, cols: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    if (!word) continue;
    if (!line) line = word;
    else if (line.length + 1 + word.length <= cols) line += ' ' + word;
    else { out.push(line); line = word; }
    while (line.length > cols) { out.push(line.slice(0, cols)); line = line.slice(cols); }
  }
  if (line) out.push(line);
  return out;
}

// ---------------------------------------------------------------- shapes

/** An arcade panel: drop shadow, ink border, coloured rim, ink inner line, translucent ink fill. */
export function panel(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, rim: string = C.lilac, fill = 'rgba(27,15,58,0.82)'): void {
  c.fillStyle = INK;
  c.fillRect(x + 2, y + 2, w, h);
  c.fillRect(x, y, w, h);
  c.fillStyle = rim;
  c.fillRect(x + 1, y + 1, w - 2, h - 2);
  c.fillStyle = INK;
  c.fillRect(x + 2, y + 2, w - 4, h - 4);
  c.clearRect(x + 3, y + 3, w - 6, h - 6);
  c.fillStyle = fill;
  c.fillRect(x + 3, y + 3, w - 6, h - 6);
  // Rounded-off corners, one pixel.
  c.clearRect(x, y, 1, 1); c.clearRect(x + w - 1, y, 1, 1); c.clearRect(x, y + h - 1, 1, 1);
}

/** Brass gear, 1-bit with shading, any small size. */
const gears = new Map<string, HTMLCanvasElement>();
export function gear(size: number, color: string = C.brass): HTMLCanvasElement {
  const key = `${size}${color}`;
  let g = gears.get(key);
  if (g) return g;
  const rows: string[] = [];
  const r = size / 2, cx = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    let row = '';
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cx, d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const tooth = Math.cos(a * 8) > 0.1;
      const on = d <= (tooth ? r : r * 0.74) && d > r * 0.3;
      row += on ? (dy + dx < -r * 0.4 ? 'l' : dy + dx > r * 0.6 ? 'd' : 'b') : '.';
    }
    rows.push(row);
  }
  g = sprite(rows, { b: color, l: '#fff2b0', d: '#a86a2a' });
  gears.set(key, g);
  return g;
}

/** Hex int (Char colours) to a CSS colour. */
export const hexCss = (n: number) => `#${(n >>> 0).toString(16).padStart(6, '0').slice(-6)}`;

/** Multiply a CSS hex colour's channels by f (shade < 1, tint > 1). */
export function shade(css: string, f: number): string {
  const n = parseInt(css.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f)));
  return `#${((ch(n >> 16 & 255) << 16) | (ch(n >> 8 & 255) << 8) | ch(n & 255)).toString(16).padStart(6, '0')}`;
}

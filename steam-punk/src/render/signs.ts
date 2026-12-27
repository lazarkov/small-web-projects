import { CanvasTexture, LinearMipmapLinearFilter, NoColorSpace } from 'three';

import { BK, ENTRY, type Building } from '../map';

/**
 * Neon sign lettering, drawn once at boot into a texture. Every building that sells something has an
 * offer: three English words for what is inside (RAMEN / NOODLES / GYOZA), the first led by a little
 * neon pictogram. One word per slot, one letter per cell, so the city shader can spell any word across
 * a shop band, down a vertical sign or over a roof. Red is the sharp tube, green its soft halo.
 */
type Icon = 'bowl' | 'fish' | 'lantern' | 'glass' | 'note' | 'pad' | 'bed' | 'cup' | 'cross' | 'hanger' | 'book'
  | 'disc' | 'bag' | 'gear' | 'chimney' | 'star' | 'coin' | 'film' | 'eye' | 'spring' | 'column' | 'train' | 'heart';
const OFFERS: [string, string, string, Icon][] = [
  ['RAMEN', 'NOODLES', 'GYOZA', 'bowl'],
  ['SUSHI', 'SASHIMI', 'TEMPURA', 'fish'],
  ['IZAKAYA', 'SAKE', 'GRILL', 'lantern'],
  ['BAR', 'BEER', 'WHISKY', 'glass'],
  ['KARAOKE', 'SING', 'PARTY', 'note'],
  ['ARCADE', 'GAMES', 'PRIZES', 'pad'],
  ['HOTEL', 'REST', 'STAY', 'bed'],
  ['CAFE', 'COFFEE', 'CAKES', 'cup'],
  ['DRUGS', 'BEAUTY', 'PHARMACY', 'cross'],
  ['VINTAGE', 'FASHION', 'SHOES', 'hanger'],
  ['MANGA', 'BOOKS', 'COMICS', 'book'],
  ['RECORDS', 'VINYL', 'MUSIC', 'disc'],
  ['MART', '24 HOURS', 'OPEN', 'bag'],
  ['GEARS', 'BRASS', 'CLOCKS', 'gear'],
  ['STEAM', 'BOILERS', 'REPAIRS', 'chimney'],
  ['CLUB', 'DANCE', 'LIVE', 'star'],
  ['SLOTS', 'PACHINKO', 'JACKPOT', 'coin'],
  ['CINEMA', 'MOVIES', 'SHOWS', 'film'],
  ['FORTUNE', 'TAROT', 'PALMS', 'eye'],
  ['ONSEN', 'SAUNA', 'BATHS', 'spring'],
  ['SHOP', 'STORE', 'SALE', 'bag'],
  ['MALL', 'FLOORS', 'SALE', 'bag'],
  ['MUSEUM', 'GALLERY', 'ART', 'column'],
  ['STATION', 'TRAINS', 'METRO', 'train'],
  ['BOOKS', 'LIBRARY', 'READ', 'book'],
  ['FOOD', 'DINER', 'LUNCH', 'bowl'],
  ['LOVE', 'HOTEL', 'REST', 'heart'],
];
export const OFFER = Object.fromEntries(OFFERS.map((o, i) => [o[0], i])) as Record<string, number>;
const O = OFFER;

/** Every word, three per offer; a word's index is offer * 3 + k. */
export const WORDS = OFFERS.flatMap((o) => o.slice(0, 3) as string[]);
/** Cells a word takes, its pictogram (word 0 of each offer) included. */
export const WORD_LEN = WORDS.map((w, i) => w.length + (i % 3 === 0 ? 1 : 0));
export const NWORDS = WORDS.length;
/** Cells per slot, and slots side by side in the texture. */
export const COLS = 9;
export const SLOTS = 2;
export const TEX_ROWS = Math.ceil(NWORDS / SLOTS);
const CELL = 64;

/**
 * What a building sells, as an offer index, or -1 for one with nothing to sell (offices, homes, shrines).
 * Doors decide where there is one; otherwise the neighbourhood: love hotels and bars on Dogenzaka,
 * karaoke and arcades round Center Gai, vintage and cafes in Harajuku, a mix with the odd steam works
 * elsewhere.
 */
export function offerFor(b: Building, seed: number): number {
  const e = b.entry;
  if (e) {
    const byEntry: Record<number, number> = {
      [ENTRY.konbini]: O.MART, [ENTRY.shop]: O.SHOP, [ENTRY.department]: O.MALL, [ENTRY.cafe]: O.CAFE,
      [ENTRY.restaurant]: [O.RAMEN, O.SUSHI, O.IZAKAYA, O.FOOD][Math.floor(seed * 4)], [ENTRY.library]: O.BOOKS,
      [ENTRY.station]: O.STATION, [ENTRY.hotel]: O.HOTEL, [ENTRY.karaoke]: O.KARAOKE, [ENTRY.arcade]: O.ARCADE,
      [ENTRY.museum]: O.MUSEUM,
    };
    return byEntry[e.type] ?? -1;
  }
  if (b.kind === BK.station) return O.STATION;
  if (b.kind === BK.house || b.kind === BK.shrine || b.kind === BK.school) return -1;
  const near = (x: number, z: number, r: number) => Math.hypot(b.cx - x, b.cz - z) < r;
  let pool: number[];
  if (near(-330, 200, 170)) pool = [O.LOVE, O.HOTEL, O.BAR, O.CLUB, O.IZAKAYA, O.RAMEN, O.KARAOKE];
  else if (near(-200, -150, 230)) pool = [O.KARAOKE, O.ARCADE, O.RAMEN, O.BAR, O.DRUGS, O.RECORDS, O.MANGA, O.SLOTS, O.CLUB, O.CINEMA, O.SUSHI];
  else if (near(400, -1250, 420) || near(500, -700, 200)) pool = [O.VINTAGE, O.CAFE, O.SHOP, O.RECORDS, O.FORTUNE, O.VINTAGE, O.CAFE, O.DRUGS];
  else pool = [O.RAMEN, O.SUSHI, O.IZAKAYA, O.BAR, O.CAFE, O.DRUGS, O.MART, O.SHOP, O.GEARS, O.STEAM, O.ONSEN, O.FORTUNE, O.CINEMA, O.BAR];
  return pool[Math.floor(seed * pool.length)];
}

let texture: CanvasTexture | null = null;

/** The atlas texture (made on first call). */
export function signAtlas(): CanvasTexture {
  if (texture) return texture;
  const W = SLOTS * COLS * CELL, H = TEX_ROWS * CELL;
  const font = `900 ${Math.round(CELL * 0.8)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  const draw = (line: number) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d')!;
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineJoin = 'round'; g.lineCap = 'round';
    WORDS.forEach((w, i) => {
      const x0 = (i % SLOTS) * COLS * CELL, y0 = Math.floor(i / SLOTS) * CELL;
      let cell = 0;
      if (i % 3 === 0) {
        g.save();
        g.translate(x0 + CELL / 2, y0 + CELL / 2);
        g.lineWidth = CELL * 0.085 + line;
        icon(g, OFFERS[i / 3][3], CELL * 0.4);
        g.restore();
        cell = 1;
      }
      for (const ch of w) {
        const x = x0 + (cell + 0.5) * CELL, y = y0 + CELL * 0.54;
        // Wide letters (M, W) squeezed into their cell.
        const k = Math.min(1, (CELL * 0.86) / Math.max(1, g.measureText(ch).width));
        g.save();
        g.translate(x, y);
        g.scale(k, 1);
        g.lineWidth = line;
        if (line) g.strokeText(ch, 0, 0);
        g.fillText(ch, 0, 0);
        g.restore();
        cell++;
      }
    });
    return c;
  };
  // The halo is the fat lettering blurred in one pass (a filter on every stroke would take minutes).
  const sharp = draw(0), fat = draw(5);
  const soft = document.createElement('canvas');
  soft.width = W; soft.height = H;
  const sg = soft.getContext('2d')!;
  sg.filter = 'blur(6px)';
  sg.drawImage(fat, 0, 0);
  const core = sharp.getContext('2d')!.getImageData(0, 0, W, H).data, halo = sg.getImageData(0, 0, W, H).data;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const img = g.createImageData(W, H);
  for (let i = 0; i < img.data.length; i += 4) {
    const px = (i / 4) % W, py = Math.floor(i / 4 / W);
    const word = Math.floor(py / CELL) * SLOTS + Math.floor(px / (COLS * CELL));
    img.data[i] = core[i];
    img.data[i + 1] = halo[i];
    // Blue: the word's length in cells x 25, so the shader can centre it.
    img.data[i + 2] = (WORD_LEN[word] ?? 0) * 25;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  texture = new CanvasTexture(c);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
}

/** A neon pictogram centred on the origin, about 2r across, in strokes (fills for the odd dot). */
function icon(g: CanvasRenderingContext2D, k: Icon, r: number): void {
  const P = Math.PI;
  const line = (pts: number[]) => { g.beginPath(); g.moveTo(pts[0] * r, pts[1] * r); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i] * r, pts[i + 1] * r); g.stroke(); };
  const arc = (x: number, y: number, rr: number, a0 = 0, a1 = P * 2) => { g.beginPath(); g.arc(x * r, y * r, rr * r, a0, a1); g.stroke(); };
  const dot = (x: number, y: number, rr: number) => { g.beginPath(); g.arc(x * r, y * r, rr * r, 0, P * 2); g.fill(); };
  const rect = (x: number, y: number, w: number, h: number) => { g.beginPath(); g.rect(x * r, y * r, w * r, h * r); g.stroke(); };
  const round = (x: number, y: number, w: number, h: number, rr: number) => { g.beginPath(); g.roundRect(x * r, y * r, w * r, h * r, rr * r); g.stroke(); };
  switch (k) {
    case 'bowl': arc(0, -0.05, 0.85, 0, P); line([-0.85, -0.05, 0.85, -0.05]); line([0.1, -0.2, 0.75, -0.95]); line([0.35, -0.2, 0.95, -0.8]); line([-0.4, -0.35, -0.3, -0.7, -0.4, -0.95]); break;
    case 'fish': g.beginPath(); g.ellipse(-0.15 * r, 0, 0.6 * r, 0.38 * r, 0, 0, P * 2); g.stroke(); line([0.45, 0, 0.95, -0.4, 0.95, 0.4, 0.45, 0]); dot(-0.45, -0.08, 0.08); break;
    case 'lantern': g.beginPath(); g.ellipse(0, 0.05 * r, 0.55 * r, 0.7 * r, 0, 0, P * 2); g.stroke(); line([-0.3, -0.85, 0.3, -0.85]); line([-0.3, 0.95, 0.3, 0.95]); line([-0.5, -0.25, 0.5, -0.25]); line([-0.5, 0.35, 0.5, 0.35]); break;
    case 'glass': line([-0.75, -0.8, 0.75, -0.8, 0, 0.05, -0.75, -0.8]); line([0, 0.05, 0, 0.8]); line([-0.45, 0.85, 0.45, 0.85]); dot(0.35, -0.95, 0.12); break;
    case 'note': line([-0.25, 0.55, -0.25, -0.85, 0.65, -0.65, 0.65, 0.35]); dot(-0.5, 0.6, 0.27); dot(0.4, 0.4, 0.27); break;
    case 'pad': round(-0.9, -0.45, 1.8, 0.95, 0.4); line([-0.55, 0.02, -0.15, 0.02]); line([-0.35, -0.18, -0.35, 0.22]); dot(0.35, -0.05, 0.1); dot(0.6, 0.15, 0.1); break;
    case 'bed': line([-0.9, -0.5, -0.9, 0.7]); line([-0.9, 0.3, 0.9, 0.3, 0.9, 0.7]); line([-0.9, 0.0, 0.9, 0.0, 0.9, 0.3]); dot(-0.5, -0.2, 0.2); break;
    case 'cup': line([-0.65, -0.3, -0.5, 0.6, 0.35, 0.6, 0.5, -0.3, -0.65, -0.3]); arc(0.6, 0.05, 0.25, -P / 2, P / 2); line([-0.25, -0.5, -0.15, -0.95]); line([0.1, -0.5, 0.2, -0.95]); break;
    case 'cross': line([-0.3, -0.85, 0.3, -0.85, 0.3, -0.3, 0.85, -0.3, 0.85, 0.3, 0.3, 0.3, 0.3, 0.85, -0.3, 0.85, -0.3, 0.3, -0.85, 0.3, -0.85, -0.3, -0.3, -0.3, -0.3, -0.85]); break;
    case 'hanger': arc(0, -0.6, 0.22, P, P * 2.6); line([0, -0.38, 0, -0.2, -0.9, 0.5, 0.9, 0.5, 0, -0.2]); break;
    case 'book': line([0, -0.6, -0.9, -0.8, -0.9, 0.6, 0, 0.8, 0.9, 0.6, 0.9, -0.8, 0, -0.6, 0, 0.8]); break;
    case 'disc': arc(0, 0, 0.85); arc(0, 0, 0.5); dot(0, 0, 0.12); break;
    case 'bag': line([-0.7, -0.35, 0.7, -0.35, 0.85, 0.85, -0.85, 0.85, -0.7, -0.35]); arc(0, -0.35, 0.35, P, P * 2); break;
    case 'gear': {
      g.beginPath();
      for (let t = 0; t < 16; t++) {
        const a = (t / 16) * P * 2, a2 = ((t + 1) / 16) * P * 2, rr = t % 2 ? 0.62 : 0.9;
        g.lineTo(Math.cos(a) * rr * r, Math.sin(a) * rr * r);
        g.lineTo(Math.cos(a2) * rr * r, Math.sin(a2) * rr * r);
      }
      g.closePath(); g.stroke(); arc(0, 0, 0.25); break;
    }
    case 'chimney': rect(-0.35, -0.2, 0.7, 1.05); line([-0.5, -0.2, 0.5, -0.2]); arc(-0.1, -0.6, 0.22); arc(0.35, -0.85, 0.15); break;
    case 'star': {
      g.beginPath();
      for (let t = 0; t <= 10; t++) { const a = -P / 2 + (t / 10) * P * 2, rr = t % 2 ? 0.4 : 0.95; g.lineTo(Math.cos(a) * rr * r, Math.sin(a) * rr * r); }
      g.stroke(); break;
    }
    case 'coin': arc(0, 0, 0.85); line([0.3, -0.4, -0.1, -0.45, -0.3, -0.2, 0, 0, 0.3, 0.2, 0.1, 0.45, -0.3, 0.4]); line([0, -0.65, 0, 0.65]); break;
    case 'film': rect(-0.85, -0.6, 1.7, 1.2); for (const x of [-0.55, -0.15, 0.25, 0.6]) { dot(x, -0.42, 0.07); dot(x, 0.42, 0.07); } break;
    case 'eye': arc(0, 0.55, 0.95, P * 1.2, P * 1.8); arc(0, -0.55, 0.95, P * 0.2, P * 0.8); dot(0, 0, 0.22); break;
    case 'spring': arc(0, 0.45, 0.6, 0, P); for (const x of [-0.35, 0, 0.35]) line([x, 0.15, x + 0.12, -0.15, x - 0.08, -0.45, x + 0.08, -0.8]); break;
    case 'column': line([-0.9, -0.5, 0, -0.95, 0.9, -0.5, -0.9, -0.5]); line([-0.9, 0.8, 0.9, 0.8]); for (const x of [-0.55, 0, 0.55]) line([x, -0.35, x, 0.65]); break;
    case 'train': round(-0.65, -0.85, 1.3, 1.4, 0.3); line([-0.65, -0.1, 0.65, -0.1]); dot(-0.35, 0.25, 0.1); dot(0.35, 0.25, 0.1); line([-0.4, 0.55, -0.7, 0.95]); line([0.4, 0.55, 0.7, 0.95]); break;
    case 'heart': g.beginPath(); g.moveTo(0, 0.85 * r); g.bezierCurveTo(-1.3 * r, -0.1 * r, -0.6 * r, -1.05 * r, 0, -0.4 * r); g.bezierCurveTo(0.6 * r, -1.05 * r, 1.3 * r, -0.1 * r, 0, 0.85 * r); g.stroke(); break;
  }
}

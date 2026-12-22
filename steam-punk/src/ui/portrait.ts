/**
 * Procedural pixel-art face portraits, built from a character's colours and kind, cached by key.
 * Lit from the top left; every figure gets a 1 px ink outline over a two-tone background.
 */
import { KIND } from '../game/types';
import { PAL } from '../palette';
import { canvas, ctx2d, INK, shade } from './pixel';

export interface FaceSpec {
  kind: number;
  skin: string;
  hair: string;
  shirt: string;
  /** 0..1, picks hairstyle and small details. */
  seed: number;
  hostile?: boolean;
  /** Player only: hair style (0 spikes, 1 long, 3 bun, 4 short, 5 pompadour, 6 flat top, 7 mohawk, 8 bald). */
  style?: number;
  /** Player only: eye colour. */
  eye?: string;
  /** Player only: expression and face detail (src/game/avatar.ts FACES / DETAILS), facial hair colour. */
  face?: number;
  detail?: number;
  beard?: string;
}

const cache = new Map<string, HTMLCanvasElement>();

const BG: Record<number, [string, string]> = {
  [KIND.player]: ['#7a3aa8', '#5a2a8a'],
  [KIND.ped]: ['#4a5aa8', '#3a4488'],
  [KIND.cop]: ['#2a3a7a', '#1f2a5a'],
  [KIND.yakuza]: ['#5a4614', '#3a2c0c'],
  [KIND.biker]: ['#a82a7a', '#7a1f5a'],
  [KIND.swat]: ['#1f2c5a', '#141d40'],
  [KIND.soldier]: ['#4a5a2a', '#343f1c'],
};

export function portrait(size: number, f: FaceSpec): HTMLCanvasElement {
  const key = `${size}|${f.kind}|${f.skin}|${f.hair}|${f.shirt}|${Math.floor(f.seed * 97)}|${f.hostile ? 1 : 0}|${f.style ?? 0}|${f.eye ?? ''}|${f.face ?? 0}|${f.detail ?? 0}|${f.beard ?? ''}`;
  let out = cache.get(key);
  if (out) return out;
  if (cache.size > 200) cache.clear();

  const S = size;
  const fig = canvas(S, S);
  const c = ctx2d(fig);
  const r = (x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const u = S / 16; // design grid unit
  const cx = S / 2;
  const skinD = shade(f.skin, 0.8), hairD = shade(f.hair, 0.72), hairL = shade(f.hair, 1.35), shirtD = shade(f.shirt, 0.75);
  const style = Math.floor(f.seed * 4);

  // Shoulders and shirt.
  const sy = Math.round(12.2 * u);
  r(1.5 * u, sy + 1, S - 3 * u, S - sy, f.shirt);
  r(2.5 * u, sy, S - 5 * u, 1, f.shirt);
  r(S - 4 * u, sy + 1, 2.5 * u, S - sy, shirtD);
  // Neck with a V collar.
  r(cx - 1.5 * u, 10 * u, 3 * u, 3 * u, skinD);
  r(cx - 0.5 * u, sy + 1, Math.max(1, u), 1.5 * u, skinD);
  if (f.kind === KIND.cop) { r(cx - 3 * u, sy + 1.5 * u, 1.2 * u, 1.2 * u, '#ffe14a'); }
  if (f.kind === KIND.swat) {
    // Armour: shoulder plates and a white band.
    r(1.5 * u, sy + 1, 3 * u, 2 * u, shade(f.shirt, 0.7)); r(S - 4.5 * u, sy + 1, 3 * u, 2 * u, shade(f.shirt, 0.6));
    r(2 * u, sy + 3 * u, S - 4 * u, Math.max(1, 0.8 * u), PAL.swat.stripe);
  }
  if (f.kind === KIND.soldier) {
    // Webbing straps over the fatigues.
    r(cx - 3 * u, sy + 1, Math.max(1, 0.9 * u), S, PAL.army.webbing); r(cx + 2 * u, sy + 1, Math.max(1, 0.9 * u), S, PAL.army.webbing);
  }
  if (f.kind === KIND.yakuza) {
    // Dark suit open over a white shirt, gold chain.
    r(cx - 2.5 * u, sy + 1, 5 * u, S, '#f4f4f0');
    r(cx - 0.5 * u, sy + 1, u, S, shade(f.shirt, 0.6));
    r(cx - 2.5 * u, sy + 1.2 * u, 5 * u, Math.max(1, 0.7 * u), PAL.yakuza.gold);
  }
  if (f.kind === KIND.biker) {
    // Tokkofuku: high collar and pink trim down the front.
    r(cx - 3 * u, sy, Math.max(1, u), S, PAL.biker.trim); r(cx + 2 * u, sy, Math.max(1, u), S, PAL.biker.trim);
  }

  // Head.
  const hx = Math.round(4.5 * u), hw = S - 2 * hx, hy = Math.round(3 * u), hh = Math.round(8.4 * u);
  r(hx, hy + 1, hw, hh - 1, f.skin);
  r(hx + 1, hy, hw - 2, hh + 1, f.skin);
  r(hx + hw - Math.max(1, Math.round(1.2 * u)), hy + 2, Math.max(1, Math.round(1.2 * u)), hh - 2, skinD); // shadow side
  r(hx - 1, hy + 0.45 * hh, 1, 1.6 * u, skinD); r(hx + hw, hy + 0.45 * hh, 1, 1.6 * u, skinD); // ears

  // Eyes, brows, mouth.
  const ey = Math.round(hy + hh * 0.46), ex = Math.round(1.8 * u), ew = S >= 20 ? 2 : 1;
  const exL = Math.round(cx - ex - ew + 0.5), exR = Math.round(cx + ex - 0.5);
  const masked = false;
  r(exL, ey, ew, Math.max(1, Math.round(u * 1.2)), f.eye ?? INK);
  r(exR, ey, ew, Math.max(1, Math.round(u * 1.2)), f.eye ?? INK);
  if (S >= 20) { r(exL, ey, 1, 1, '#ffffff'); r(exR, ey, 1, 1, '#ffffff'); }
  const angry = f.hostile || f.kind === KIND.biker;
  if (angry) { r(exL - 1, ey - 2, ew + 1, 1, hairD); r(exR, ey - 2, ew + 1, 1, hairD); r(exL + ew - 1, ey - 1, 1, 1, hairD); r(exR, ey - 1, 1, 1, hairD); }
  const my = Math.round(hy + hh * 0.78);
  if (masked) {
    r(hx, my - 1.5 * u, hw, hh - (my - 1.5 * u - hy), '#1d1d3a');
    r(hx + 1, my - 1.5 * u, hw - 2, 1, '#38f0ff');
  } else if (f.kind === KIND.player) {
    // Face detail (FRECKLES 1, STUBBLE 2, BEARD 3, MOUSTACHE 4, NOSE PLASTER 5, EARRINGS 6, FACE PAINT 7), then the mouth.
    const bc = f.beard ?? f.hair, d = f.detail ?? 0, fc = f.face ?? 0;
    if (d === 1) { r(exL - 1, ey + 2 * u, 1, 1, skinD); r(exL + 1, ey + 2.5 * u, 1, 1, skinD); r(exR, ey + 2 * u, 1, 1, skinD); r(exR + 2, ey + 2.5 * u, 1, 1, skinD); }
    if (d === 2) for (let yy = my - u; yy < hy + hh; yy++) for (let xx = hx + 1; xx < hx + hw - 1; xx++) if ((xx + yy) % 2 === 0) r(xx, yy, 1, 1, shade(f.skin, 0.72));
    if (d === 3) { r(hx, my - 1.5 * u, hw, hh - (my - 1.5 * u - hy) + 1, bc); r(hx - 1, ey + u, 1, 3 * u, bc); r(hx + hw, ey + u, 1, 3 * u, bc); }
    if (d === 5) { r(cx - 1.2 * u, ey + 1.6 * u, 2.4 * u, Math.max(1, 0.8 * u), '#f4e2c0'); }
    if (d === 6) { r(hx - 1, hy + 0.62 * hh, 1, 2, '#ffd23a'); r(hx + hw, hy + 0.62 * hh, 1, 2, '#ffd23a'); }
    if (d === 7) { r(exL - 1, ey + 2 * u, 2, 1, '#ff4fd8'); r(exR, ey + 2 * u, 2, 1, '#ff4fd8'); }
    if (d === 9) r(hx + 1, ey - 1.8 * u, hw - 2, Math.max(1, 1.2 * u), '#2a2018');
    const lip = d === 3 ? INK : '#8a2a4a';
    if (fc === 0 || fc === 4) { r(cx - 1.5 * u, my, 3 * u, 1, lip); r(cx + 1.5 * u - 1, my - 1, 1, 1, lip); r(cx - 1.5 * u, my - 1, 1, 1, lip); }
    else if (fc === 2) r(cx - 1.2 * u, my, 2.4 * u, 1, d === 3 ? INK : shade(f.skin, 0.5));
    else { r(cx - u, my, 2 * u, 1, lip); r(cx + u, my - 1, 1, 1, lip); }
    if (d === 4) r(cx - 1.6 * u, my - 1, 3.2 * u, 1, bc);
    if (d === 8) { r(cx - 1.4 * u, my - 1, 2.8 * u, 1, bc); r(cx - 0.9 * u, my + 1, 1.8 * u, Math.max(1, hy + hh - my), bc); }
    if (fc === 4 && S >= 16) { r(exR, ey, ew, Math.max(1, Math.round(u * 1.2)), f.skin); r(exR, ey + 1, ew, 1, INK); }
  } else {
    r(cx - u, my, 2 * u, 1, shade(f.skin, 0.55));
  }

  // Hair and headgear.
  if (f.kind === KIND.cop) {
    r(hx - 1, hy - 1.2 * u, hw + 2, 2.6 * u, f.hair);
    r(hx + 1, hy - 2.2 * u, hw - 2, 1.2 * u, f.hair);
    r(hx - 1.5 * u, hy + 1.2 * u, hw + 3 * u, Math.max(1, u * 0.8), shade(f.hair, 0.6)); // visor
    r(cx - 0.6 * u, hy - 1.4 * u, 1.2 * u, 1.2 * u, '#ffe14a'); // badge
  } else if (f.kind === KIND.swat) {
    // Round riot helmet, the visor down: a pale smoked strip with a glint.
    r(hx - 2, hy - 2.6 * u, hw + 4, 4.2 * u, f.hair);
    r(hx, hy - 3.4 * u, hw, 1.2 * u, f.hair);
    r(cx - 0.4 * u, hy - 3.4 * u, 0.8 * u, 3 * u, PAL.swat.stripe);
    r(hx - 2, hy + 1.4 * u, 2, hh * 0.7, f.hair); r(hx + hw, hy + 1.4 * u, 2, hh * 0.7, f.hair);
    const vy = Math.round(hy + 1.6 * u);
    c.globalAlpha = 0.55; r(hx, vy, hw, hh * 0.62, PAL.swat.visor); c.globalAlpha = 1;
    r(hx, vy, hw, 1, shade(PAL.swat.visor, 1.25)); r(hx + u, vy + u, 1.5 * u, 1, '#ffffff');
  } else if (f.kind === KIND.soldier) {
    // Army helmet with a wide brim and a chin strap.
    r(hx - 2, hy - 2.2 * u, hw + 4, 3.2 * u, f.hair);
    r(hx - 1.5 * u, hy + 0.8 * u, hw + 3 * u, Math.max(1, 0.9 * u), shade(f.hair, 0.7));
    r(hx + u, hy - 2 * u, hw * 0.4, 1, shade(f.hair, 1.3));
    r(hx, hy + 0.5 * hh, 1, hh * 0.45, PAL.army.webbing); r(hx + hw - 1, hy + 0.5 * hh, 1, hh * 0.45, PAL.army.webbing);
  } else if (f.kind === KIND.yakuza) {
    if (style % 2) {
      // Punch perm: a tight block of curls.
      r(hx - 1, hy - 2.4 * u, hw + 2, 3.4 * u, f.hair);
      for (let i = 0; i < 5; i++) r(hx + i * hw / 5, hy - 2.4 * u, 1, 1, hairL);
    } else {
      // Slicked back, with a shine line.
      r(hx - 1, hy - 1.2 * u, hw + 2, 2 * u, f.hair);
      r(hx + u, hy - 0.9 * u, hw * 0.6, 1, hairL);
    }
    // Black sunglasses across the eyes.
    const gy = Math.round(hy + hh * 0.38);
    r(hx, gy, hw, Math.max(2, 1.6 * u), '#050507');
    r(cx - 2.6 * u, gy, 1, 1, '#6a6a7a'); r(cx + 1.2 * u, gy, 1, 1, '#6a6a7a');
  } else if (f.kind === KIND.biker) {
    // Pompadour (riizento) jutting forward over a hachimaki headband.
    r(hx - 1, hy - 1.4 * u, hw + 2, 2.6 * u, f.hair);
    r(hx - 2 * u, hy - 3.4 * u, hw + 1.5 * u, 2.4 * u, f.hair);
    r(hx - 2 * u, hy - 3.4 * u, hw * 0.7, 1, hairL);
    r(hx - 1, hy + 0.9 * u, hw + 2, Math.max(1, 1.2 * u), '#f4f2ec'); // headband
    r(cx - 0.7 * u, hy + 0.9 * u, 1.4 * u, Math.max(1, 1.2 * u), '#e0203a'); // rising-sun dot
    r(hx + hw, hy + 1.6 * u, 1.5 * u, 2.5 * u, '#f4f2ec'); // its tail
  } else if (f.kind === KIND.player && (f.style ?? 0) !== 0) {
    const ps = f.style ?? 0;
    if (ps === 1) { r(hx - 1, hy - u, hw + 2, 2.4 * u, f.hair); r(hx - 1, hy, 1.2 * u, 7 * u, f.hair); r(hx + hw - 1.2 * u + 1, hy, 1.2 * u, 7 * u, f.hair); }
    else if (ps === 3) { r(hx - 1, hy - u, hw + 2, 2.4 * u, f.hair); r(hx + 1, hy - 2 * u, hw - 2, 1.4 * u, f.hair); r(cx - u, hy - 3.2 * u, 2 * u, 1.6 * u, f.hair); }
    else if (ps === 4) { r(hx - 1, hy - u, hw + 2, 2.2 * u, f.hair); r(hx - 1, hy, 1, 2 * u, f.hair); r(hx + hw, hy, 1, 2 * u, f.hair); }
    else if (ps === 5) { r(hx - 1, hy - 1.4 * u, hw + 2, 2.6 * u, f.hair); r(hx - 2 * u, hy - 3.4 * u, hw + 1.5 * u, 2.4 * u, f.hair); }
    else if (ps === 6) { r(hx - 1, hy - 3 * u, hw + 2, 4 * u, f.hair); }
    else if (ps === 7) { r(cx - u, hy - 3 * u, 2 * u, 4 * u, f.hair); }
    else if (ps === 9) { r(hx - 1, hy - 1.6 * u, hw + 2, 3 * u, f.hair); r(hx, hy + 0.8 * u, hw, Math.max(1, 0.9 * u), f.hair); r(hx - 1, hy, 1.4 * u, 4 * u, f.hair); r(hx + hw - 1.4 * u + 1, hy, 1.4 * u, 4 * u, f.hair); }
    else if (ps === 10) { r(hx - 1, hy - 0.8 * u, hw + 2, 1.8 * u, f.hair); r(hx - 1, hy, 1, 1.6 * u, f.hair); r(hx + hw, hy, 1, 1.6 * u, f.hair); r(hx + u, hy - 0.2 * u, hw * 0.6, 1, hairL); }
    else if (ps === 11) { r(hx, hy - 0.6 * u, hw, Math.max(1, 1.1 * u), shade(f.hair, 0.9)); for (let i = 0; i < hw; i += 2) r(hx + i, hy - 0.6 * u, 1, 1, f.skin); }
    else if (ps === 12) { r(hx - 1, hy - u, hw + 2, 2.2 * u, f.hair); r(hx + hw, hy + u, 1.4 * u, 7 * u, f.hair); for (let i = 1; i < 7; i += 2) r(hx + hw, hy + u + i * u, 1.4 * u, Math.max(1, 0.5 * u), hairD); }
    else if (ps === 13) { r(hx - 1, hy - u, hw + 2, 2.2 * u, f.hair); for (let i = 0; i < 4; i++) r(hx + i * hw / 4, hy - (i % 2 ? 1.6 : 2.2) * u, Math.max(1, 0.9 * u), u, f.hair); r(hx + 1.2 * u, hy + 1.2 * u, Math.max(1, 0.6 * u), u, f.hair); }
    if (ps !== 8 && ps !== 7 && ps !== 11) r(hx + u, hy - 0.5 * u, hw * 0.4, 1, hairL);
    else if (ps === 8) r(hx + u, hy + 0.5 * u, Math.max(1, u), 1, '#ffffff');
  } else if (f.kind === KIND.player) {
    // Pink spikes.
    r(hx - 1, hy - u, hw + 2, 2.6 * u, f.hair);
    r(hx - 1, hy, 1.4 * u, 4 * u, f.hair);
    for (let i = 0; i < 4; i++) {
      const bx = hx + i * (hw / 3.4);
      r(bx, hy - 2.2 * u, 1.6 * u, 1.4 * u, f.hair);
      r(bx + 0.5 * u, hy - 3.2 * u, Math.max(1, 0.8 * u), u, f.hair);
    }
    r(hx + u, hy - 0.6 * u, hw * 0.5, Math.max(1, u * 0.6), hairL);
    r(hx + 1.4 * u, hy + 1.6 * u, 2 * u, Math.max(1, u * 0.7), f.hair); // fringe
  } else {
    r(hx - 1, hy - u, hw + 2, 2.4 * u, f.hair);
    if (style === 0) { r(hx - 1, hy, 1.2 * u, 7 * u, f.hair); r(hx + hw - 1.2 * u + 1, hy, 1.2 * u, 7 * u, f.hair); } // long
    else if (style === 1) { r(hx - 1, hy, 1.2 * u, 3 * u, f.hair); r(hx + hw * 0.5, hy - 1.8 * u, hw * 0.45, u, f.hair); } // side part
    else if (style === 2) { r(hx + 1, hy - 2 * u, hw - 2, 1.4 * u, f.hair); r(cx - u, hy - 3.2 * u, 2 * u, 1.6 * u, f.hair); } // bun
    else { r(hx - 1, hy, 1, 2 * u, f.hair); r(hx + hw, hy, 1, 2 * u, f.hair); } // short
    r(hx + u, hy - 0.5 * u, hw * 0.4, 1, hairL);
  }

  // Compose: background, ink outline of the figure, figure.
  out = canvas(S, S);
  const o = ctx2d(out);
  const [b0, b1] = BG[f.kind] ?? BG[KIND.ped];
  o.fillStyle = b1; o.fillRect(0, 0, S, S);
  o.fillStyle = b0;
  for (let y = 0; y < S; y += 2) o.fillRect(0, y, S, 1); // scanline bands
  const d = c.getImageData(0, 0, S, S).data;
  o.fillStyle = INK;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    if (d[(y * S + x) * 4 + 3]) continue;
    let edge = false;
    for (let k = 0; k < 4 && !edge; k++) {
      const nx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx >= 0 && ny >= 0 && nx < S && ny < S && d[(ny * S + nx) * 4 + 3]) edge = true;
    }
    if (edge) o.fillRect(x, y, 1, 1);
  }
  o.drawImage(fig, 0, 0);
  cache.set(key, out);
  return out;
}

/** Default colours for a kind (for dialogue speakers who aren't on the street). */
export function kindFace(kind: number, seed: number): FaceSpec {
  const skin = PAL.skin[Math.floor(seed * 7) % PAL.skin.length];
  switch (kind) {
    case KIND.player: return { kind, skin: PAL.skin[0], hair: PAL.player.hair, shirt: PAL.player.shirt, seed };
    case KIND.cop: return { kind, skin, hair: PAL.cop.hat, shirt: PAL.cop.shirt, seed };
    case KIND.swat: return { kind, skin, hair: PAL.swat.helmet, shirt: PAL.swat.shirt, seed, hostile: true };
    case KIND.soldier: return { kind, skin, hair: PAL.army.helmet, shirt: PAL.army.shirt, seed, hostile: true };
    case KIND.yakuza: return { kind, skin, hair: PAL.yakuza.hat, shirt: PAL.yakuza.shirt, seed };
    case KIND.biker: return { kind, skin, hair: PAL.biker.hair[Math.floor(seed * 11) % PAL.biker.hair.length], shirt: PAL.biker.shirt, seed };
    default: return {
      kind: KIND.ped, skin,
      hair: PAL.hair[Math.floor(seed * 13) % PAL.hair.length],
      shirt: PAL.shirts[Math.floor(seed * 31) % PAL.shirts.length], seed,
    };
  }
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10007) / 10007;
}

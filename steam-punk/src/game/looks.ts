import { pick, rand } from "../util";
import { PAL } from '../palette';
import { KIND, WEAPON, type Char } from './types';

const hex = (s: string) => parseInt(s.slice(1), 16);

/**
 * What a character wears, packed into Char.look / Char.look2 (read by src/render/actors.ts):
 *
 *   look  bits 0-3   outfit (OUTFIT below)
 *         bits 4-15  accessory flags (FLAG below)
 *         bits 16-19 height step (0..15 -> 0.86..1.12)
 *         bits 20-23 build step (0..15 -> 0.86..1.31, width only)
 *         bits 24-27 secondary colour, an index into PAL.trim (tie, headband, bag, scarf)
 *   look2            the outfit's main extra colour as 0xRRGGBB (coat, skirt, jacket, shirt front)
 */
export const OUTFIT = {
  casual: 0, suit: 1, skirt: 2, coat: 3, sailor: 4, gakuran: 5, elder: 6, tourist: 7,
  yakuza: 8, biker: 9, cop: 10, shorts: 11, swat: 12, soldier: 13,
} as const;

export const FLAG = {
  bag: 1 << 0, backpack: 1 << 1, parasol: 1 << 2, shades: 1 << 3, headband: 1 << 4, pompadour: 1 << 5,
  cap: 1 << 6, gold: 1 << 7, longHair: 1 << 8, mask: 1 << 9, punch: 1 << 10, briefcase: 1 << 11,
} as const;

export const lookOutfit = (c: Char) => c.look & 15;
export const lookFlags = (c: Char) => (c.look >>> 4) & 0xfff;
export const lookHeight = (c: Char) => 0.86 + ((c.look >>> 16) & 15) * (0.26 / 15);
export const lookBuild = (c: Char) => 0.86 + ((c.look >>> 20) & 15) * 0.03;
export const lookTrim = (c: Char) => (c.look >>> 24) & 15;

/** Height and build as 0..1 (mapped to the 16 steps). */
export function pack(outfit: number, flags: number, h: number, b: number, trim: number): number {
  const hi = Math.max(0, Math.min(15, Math.round(((h - 0.86) / 0.26) * 15)));
  const bi = Math.max(0, Math.min(15, Math.round((b - 0.86) / 0.03)));
  return (outfit | (flags << 4) | (hi << 16) | (bi << 20) | ((trim & 15) << 24)) >>> 0;
}
const chance = (p: number, f: number) => (rand() < p ? f : 0);
const between = (a: number, b: number) => a + rand() * (b - a);

/** Dresses and arms a fresh character of `kind` (colours, look variant, hp, weapon). */
export function dress(c: Char, kind: number): void {
  c.skin = hex(pick(PAL.skin));
  c.hair = hex(pick(PAL.hair));
  const trim = Math.floor(rand() * PAL.trim.length);
  if (kind === KIND.cop) {
    c.shirt = hex(PAL.cop.shirt); c.pants = hex(PAL.cop.pants); c.hair = hex(PAL.cop.hat); c.hp = 70;
    c.look = pack(OUTFIT.cop, 0, between(0.98, 1.06), between(0.98, 1.06), 0);
    c.look2 = hex(PAL.cop.vest);
  } else if (kind === KIND.swat) {
    // Kidotai: navy armour and helmet; one in three carries a shield (trim 1) and a pistol, the rest an MP5 or a shotgun.
    const shield = rand() < 0.35;
    c.shirt = hex(PAL.swat.shirt); c.pants = hex(PAL.swat.pants); c.hair = hex(PAL.swat.helmet); c.hp = 150;
    c.look = pack(OUTFIT.swat, 0, between(1.0, 1.08), between(1.06, 1.16), shield ? 1 : 0);
    c.look2 = hex(PAL.swat.stripe);
    c.weapon = shield ? WEAPON.pistol : rand() < 0.6 ? WEAPON.smg : WEAPON.shotgun;
  } else if (kind === KIND.soldier) {
    c.shirt = hex(PAL.army.shirt); c.pants = hex(PAL.army.pants); c.hair = hex(PAL.army.helmet); c.hp = 120;
    c.look = pack(OUTFIT.soldier, 0, between(0.98, 1.08), between(1.02, 1.12), 0);
    c.look2 = hex(PAL.army.webbing);
    c.weapon = rand() < 0.55 ? WEAPON.ak47 : WEAPON.m4;
  } else if (kind === KIND.yakuza) {
    // Dark suit, white shirt, sunglasses, slicked hair or a punch perm, gold chain. Broad shoulders.
    const boss = rand() < 0.15;
    c.shirt = hex(boss ? PAL.yakuza.bossSuit : pick(PAL.yakuza.suits));
    c.pants = c.shirt;
    c.look2 = hex(boss ? PAL.yakuza.bossShirt : pick(PAL.yakuza.shirts));
    c.hair = hex(pick(PAL.yakuza.hair));
    c.hp = 60;
    c.look = pack(OUTFIT.yakuza, FLAG.shades | FLAG.gold | chance(0.45, FLAG.punch), between(1.0, 1.08), between(1.16, 1.28), 0);
    c.weapon = rand() < 0.35 ? WEAPON.pistol : rand() < 0.5 ? WEAPON.knife : WEAPON.fists;
  } else if (kind === KIND.biker) {
    // Bosozoku: tokkofuku (long white or black coat), coloured pompadour, hachimaki headband.
    const white = rand() < 0.6;
    c.look2 = hex(white ? PAL.biker.coatWhite : PAL.biker.coatBlack);
    c.shirt = c.look2;
    c.pants = hex(white ? PAL.biker.pantsWhite : PAL.biker.pants);
    c.hair = hex(pick(PAL.biker.hair));
    c.hp = 60;
    c.look = pack(OUTFIT.biker, FLAG.pompadour | FLAG.headband | chance(0.3, FLAG.mask), between(0.96, 1.06), between(1.02, 1.12), rand() < 0.6 ? 0 : 1);
    c.weapon = rand() < 0.3 ? WEAPON.smg : rand() < 0.5 ? WEAPON.knife : WEAPON.fists;
  } else {
    c.hp = 40;
    pedestrian(c, trim);
  }
}

function pedestrian(c: Char, trim: number): void {
  const r = rand();
  let f = chance(0.1, FLAG.mask);
  let h = between(0.92, 1.06), b = between(0.9, 1.08);
  c.shirt = hex(pick(PAL.shirts)); c.pants = hex(pick(PAL.pants));
  c.look2 = c.shirt;
  let o: number = OUTFIT.casual;
  if (r < 0.26) {
    o = OUTFIT.casual;
    f |= chance(0.3, FLAG.bag) | chance(0.12, FLAG.cap) | chance(0.12, FLAG.backpack) | chance(0.3, FLAG.longHair);
  } else if (r < 0.42) {
    // Salaryman / office worker: navy or grey suit, white shirt, tie. No sunglasses.
    o = OUTFIT.suit;
    c.shirt = hex(pick(PAL.suits)); c.pants = c.shirt; c.look2 = hex(pick(PAL.shirtFronts));
    c.hair = hex(pick(PAL.hair.slice(0, 4)));
    f |= chance(0.55, FLAG.briefcase) | chance(0.15, FLAG.longHair);
    b = between(0.94, 1.06);
  } else if (r < 0.54) {
    o = OUTFIT.skirt;
    c.look2 = hex(pick(PAL.skirts)); c.pants = c.skin;
    f |= FLAG.longHair | chance(0.55, FLAG.bag) | chance(0.08, FLAG.parasol);
    h = between(0.9, 1.0); b = between(0.88, 0.98);
  } else if (r < 0.63) {
    o = OUTFIT.coat;
    c.look2 = hex(pick(PAL.coats)); c.shirt = c.look2;
    f |= chance(0.4, FLAG.bag) | chance(0.35, FLAG.longHair);
  } else if (r < 0.69) {
    // Sailor uniform: navy top with a white collar and red scarf, pleated navy skirt.
    o = OUTFIT.sailor;
    c.shirt = hex(PAL.school.sailorTop); c.look2 = hex(PAL.school.skirt); c.pants = c.skin;
    f |= FLAG.longHair | chance(0.6, FLAG.bag);
    h = between(0.86, 0.95); b = between(0.86, 0.94);
  } else if (r < 0.74) {
    // Gakuran: black high-collar jacket and trousers, brass buttons.
    o = OUTFIT.gakuran;
    c.shirt = hex(PAL.school.gakuran); c.pants = c.shirt; c.look2 = hex(PAL.brass);
    f |= chance(0.6, FLAG.backpack);
    h = between(0.88, 0.98); b = between(0.88, 0.96);
  } else if (r < 0.82) {
    o = OUTFIT.elder;
    c.hair = hex(pick(PAL.greyHair)); c.shirt = hex(pick(PAL.cardigans)); c.look2 = c.shirt;
    c.pants = hex(pick(PAL.pants.slice(4)));
    f |= chance(0.5, FLAG.bag) | chance(0.3, FLAG.cap) | chance(0.06, FLAG.parasol);
    h = between(0.86, 0.94);
  } else if (r < 0.92) {
    // Tourists: bright tees, shorts or jeans, backpacks and caps; tall.
    o = rand() < 0.6 ? OUTFIT.shorts : OUTFIT.tourist;
    c.shirt = hex(pick(PAL.touristTees)); c.look2 = c.shirt;
    c.pants = hex(o === OUTFIT.shorts ? pick(PAL.shorts) : pick(PAL.pants));
    f |= chance(0.8, FLAG.backpack) | chance(0.5, FLAG.cap) | chance(0.2, FLAG.longHair);
    h = between(0.98, 1.12); b = between(0.95, 1.12);
  } else {
    // Harajuku street fashion: loud colours, skirts or coats.
    o = rand() < 0.5 ? OUTFIT.skirt : OUTFIT.coat;
    c.shirt = hex(pick(PAL.harajuku)); c.look2 = hex(pick(PAL.harajuku)); c.pants = o === OUTFIT.skirt ? hex('#f4f0f4') : hex(pick(PAL.harajuku));
    c.hair = hex(pick(PAL.harajukuHair));
    f |= FLAG.longHair | chance(0.5, FLAG.bag) | chance(0.1, FLAG.parasol);
    h = between(0.9, 1.02); b = between(0.88, 0.98);
  }
  c.look = pack(o, f, h, b, trim);
}

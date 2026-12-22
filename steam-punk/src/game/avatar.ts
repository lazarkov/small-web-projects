/**
 * The player's character, built on the character-creation screen (src/ui/creator.ts) before the first
 * game and saved in localStorage. applyAvatar() turns it into Char colours and a packed look for the
 * 3D renderer; the creator draws its own 2D paper doll from the same data.
 */
import { FLAG, OUTFIT, pack } from './looks';
import type { Char } from './types';

export type Sex = 'm' | 'f' | 'u';
export const SEXES: Sex[] = ['m', 'f', 'u'];
export const SEX_NAMES: Record<Sex, string> = { m: 'MALE', f: 'FEMALE', u: 'UNSPECIFIED' };

export const SKINS = ['#f6dcc4', '#f1d2b6', '#e8c3a2', '#dcb08c', '#cf9f7a', '#b98563', '#a0704e', '#8d5f43', '#6e4630', '#4e3022'];
export const HAIR_COLS = [
  ['BLACK', '#17141a'], ['DARK BROWN', '#3b2a21'], ['CHESTNUT', '#7a4a2c'], ['BLONDE', '#e8c870'], ['GINGER', '#d0602a'],
  ['SILVER', '#c8c4d0'], ['HOT PINK', '#ff4fd8'], ['CYAN', '#38e0ff'], ['PURPLE', '#a64bff'], ['LIME', '#8aff4a'],
  ['DIRTY BLONDE', '#a8844e'], ['PLATINUM', '#ece2c4'], ['AUBURN', '#6a2a1e'],
] as const;
export const EYE_COLS = [['BROWN', '#5a3018'], ['BLACK', '#141018'], ['BLUE', '#3a7aff'], ['GREEN', '#3aa84a'], ['HAZEL', '#9a7a2a'], ['VIOLET', '#b04aff']] as const;
export const HAIR_STYLES = ['SPIKES', 'SHORT', 'LONG', 'PONYTAIL', 'POMPADOUR', 'FLAT TOP', 'MOHAWK', 'BUN', 'BALD', 'SHAGGY', 'SLICKED BACK', 'BUZZ CUT', 'BRAID', 'MESSY'] as const;
export const HAIR = { spikes: 0, short: 1, long: 2, ponytail: 3, pompadour: 4, flatTop: 5, mohawk: 6, bun: 7, bald: 8, shaggy: 9, slicked: 10, buzz: 11, braid: 12, messy: 13 } as const;
export const FACES = ['GRIN', 'SMIRK', 'TOUGH', 'COOL', 'WINK', 'SCARRED'] as const;
export const DETAILS = ['NONE', 'FRECKLES', 'STUBBLE', 'BEARD', 'MOUSTACHE', 'NOSE PLASTER', 'EARRINGS', 'FACE PAINT', 'GOATEE', 'GREASE SMEAR'] as const;
/** Arm poses for the select screen: [name, left arm, right arm] (see drawDoll). */
export const POSES = [
  ['RELAXED', 'down', 'down'], ['GUARD', 'guard', 'guard'], ['ARMS CROSSED', 'cross', 'cross'], ['HANDS ON HIPS', 'hip', 'hip'],
  ['DOUBLE FLEX', 'flex', 'flex'], ['THUMBS UP', 'down', 'thumb'], ['WAVE', 'down', 'wave'], ['VICTORY', 'hip', 'victory'], ['TOO COOL', 'pocket', 'pocket'],
] as const;
/** Catchphrases: shown in a speech bubble on the select screen and when the game starts. */
export const TAUNTS = [
  'SHIBUYA IS MY PLAYGROUND!', 'THE STREET IS MY DOJO.', 'TRY TO KEEP UP!', 'DROP AND GIVE ME TWENTY.', 'I FIX CARS. AND FACES.',
  'SEEN BIGGER LIZARDS THAN YOU!', 'BIG HUGS. BIGGER PUNCHES.', 'CATCH ME IF YOU CAN.', "LET'S ROCK!", 'BRING IT ON!',
  'I RUN ON STEAM AND RAMEN.', 'STAY PUNK, TOKYO!', 'NICE DAY FOR A BRAWL.', 'WHO ORDERED THE KNUCKLE SANDWICH?',
] as const;

/** One-piece outfits: picked whole, never mixed. `d2` drives the creator's paper doll, `d3` the 3D actor. */
export interface Outfit {
  name: string;
  desc: string;
  top: string;
  /** 0 bare arms (vest, singlet), 1 short sleeves, 2 long sleeves. */
  sleeves: 0 | 1 | 2;
  /** Singlet straps instead of a full top. */
  straps?: boolean;
  bottom: string;
  /** How far down the legs the bottom reaches, 0..1. */
  legLen: number;
  shoes: string | null;
  bootLen?: number;
  belt?: string;
  stripe?: string;
  extras: string[];
  acc?: string;
  d3: { outfit: number; flags: number; shirt: string; pants: string; look2: string; trim: number };
}

export const OUTFITS: Outfit[] = [
  {
    name: 'STEAM PUNK', desc: 'THE HOUSE STYLE. TEE, TROUSERS, BRASS GOGGLES.',
    top: '#ffe14a', sleeves: 1, bottom: '#2f2a5a', legLen: 1, shoes: '#1b0f3a', belt: '#7a4a2a', extras: ['goggles'], acc: '#e8b54a',
    d3: { outfit: OUTFIT.casual, flags: 0, shirt: '#ffe14a', pants: '#2f2a5a', look2: '#ffe14a', trim: 6 },
  },
  {
    name: 'DOJO GI', desc: 'WHITE GI, BLACK BELT, RED HEADBAND. BARE FEET, HARD FISTS.',
    top: '#f4f2ec', sleeves: 1, bottom: '#f4f2ec', legLen: 0.85, shoes: null, belt: '#18181a', extras: ['gi', 'headband'], acc: '#d8262c',
    d3: { outfit: OUTFIT.casual, flags: FLAG.headband, shirt: '#f4f2ec', pants: '#f4f2ec', look2: '#f4f2ec', trim: 0 },
  },
  {
    name: '80S TRACKSUIT', desc: 'NEON TRACKSUIT WITH SIDE STRIPES. BUILT FOR KICKS.',
    top: '#38d0ff', sleeves: 2, bottom: '#38d0ff', legLen: 1, shoes: '#f4f2ec', stripe: '#ff4fd8', extras: [],
    d3: { outfit: OUTFIT.casual, flags: 0, shirt: '#38d0ff', pants: '#38d0ff', look2: '#38d0ff', trim: 9 },
  },
  {
    name: 'COMMANDO', desc: 'OLIVE TANK, CAMO CARGOS, DOG TAGS, COMBAT BOOTS.',
    top: '#5a6a32', sleeves: 0, bottom: '#6a7240', legLen: 1, shoes: '#2a2418', bootLen: 0.16, belt: '#2a2418', extras: ['camo', 'dogtags'], acc: '#c9ced6',
    d3: { outfit: OUTFIT.casual, flags: FLAG.shades, shirt: '#5a6a32', pants: '#4e5630', look2: '#5a6a32', trim: 2 },
  },
  {
    name: 'GREASE MONKEY', desc: 'BLUE OVERALLS AND A RED CAP. ALWAYS HAS A WRENCH.',
    top: '#f4f2ec', sleeves: 1, bottom: '#2e5aa8', legLen: 1, shoes: '#3a2a1a', extras: ['bib', 'cap'], acc: '#d8262c',
    d3: { outfit: OUTFIT.casual, flags: FLAG.cap, shirt: '#2e5aa8', pants: '#2e5aa8', look2: '#2e5aa8', trim: 7 },
  },
  {
    name: 'JUNGLE EXPLORER', desc: 'KHAKI SHIRT, SHORTS, BOOTS. FOUND A DINOSAUR ONCE.',
    top: '#c8a868', sleeves: 1, bottom: '#a88a50', legLen: 0.4, shoes: '#5a3a1a', bootLen: 0.22, belt: '#5a3a1a', extras: ['pockets'], acc: '#5a3a1a',
    d3: { outfit: OUTFIT.shorts, flags: FLAG.backpack, shirt: '#c8a868', pants: '#a88a50', look2: '#c8a868', trim: 3 },
  },
  {
    name: 'WRESTLER', desc: 'RED SINGLET, KNEE PADS, TALL BOOTS. FLEX ON EM.',
    top: '#d8262c', sleeves: 0, straps: true, bottom: '#d8262c', legLen: 0.22, shoes: '#18181a', bootLen: 0.3, extras: ['kneepads'], acc: '#fff27a',
    d3: { outfit: OUTFIT.shorts, flags: 0, shirt: '#d8262c', pants: '#d8262c', look2: '#d8262c', trim: 0 },
  },
  {
    name: 'MIDNIGHT RIDER', desc: 'BLACK LEATHER JACKET, TORN JEANS, SHADES AT NIGHT.',
    top: '#1e1a22', sleeves: 2, bottom: '#3a5a8a', legLen: 1, shoes: '#18181a', extras: ['jacket', 'shades', 'rips'], acc: '#c9ced6',
    d3: { outfit: OUTFIT.coat, flags: FLAG.shades, shirt: '#1e1a22', pants: '#3a5a8a', look2: '#1e1a22', trim: 5 },
  },
];

export interface Avatar {
  name: string;
  sex: Sex;
  /** 0..7 steps, shortest to tallest. */
  height: number;
  /** 0..7 steps, slim to heavy. */
  build: number;
  /** 0 slim, 1 less jacked, 2 medium jacked, 3 jacked. */
  muscle: number;
  skin: number;
  hair: number;
  hairCol: number;
  eyes: number;
  face: number;
  detail: number;
  pose: number;
  taunt: number;
  outfit: number;
}

/**
 * Starter fighters: each one styled after the look of a famous action-movie lead (hair, build, face,
 * stance), with their own names and no likeness claims in the game itself.
 */
export const PRESETS: { tag: string; a: Avatar }[] = [
  // Bare-knuckle anarchist: messy dirty-blonde hair, stubble, smirk, wiry and ripped.
  { tag: 'STREET TOUGH', a: { name: 'KAI', sex: 'm', height: 5, build: 2, muscle: 2, skin: 1, hair: HAIR.messy, hairCol: 10, eyes: 2, face: 1, detail: 2, pose: 5, taunt: 0, outfit: 0 } },
  // Kung-fu legend: black mop with a fringe, small and shredded, all business.
  { tag: 'DOJO WANDERER', a: { name: 'JIN', sex: 'm', height: 2, build: 1, muscle: 3, skin: 2, hair: HAIR.shaggy, hairCol: 0, eyes: 1, face: 2, detail: 0, pose: 1, taunt: 1, outfit: 1 } },
  // Revenge in a tracksuit: tall, long blonde hair, blue eyes, cold stare.
  { tag: 'LIGHTNING LEGS', a: { name: 'KIRA', sex: 'f', height: 6, build: 1, muscle: 1, skin: 0, hair: HAIR.long, hairCol: 3, eyes: 2, face: 2, detail: 0, pose: 7, taunt: 2, outfit: 2 } },
  // 80s one-man army: towering, enormous, dark brown flat top, square jaw.
  { tag: 'IRON SARGE', a: { name: 'HANK', sex: 'm', height: 7, build: 5, muscle: 3, skin: 3, hair: HAIR.flatTop, hairCol: 1, eyes: 2, face: 2, detail: 0, pose: 2, taunt: 3, outfit: 3 } },
  // Wasteland driver: platinum buzz cut, grease smeared across the brow, green eyes.
  { tag: 'GEAR HEAD', a: { name: 'ROX', sex: 'f', height: 5, build: 1, muscle: 1, skin: 0, hair: HAIR.buzz, hairCol: 11, eyes: 3, face: 2, detail: 9, pose: 3, taunt: 4, outfit: 4 } },
  // Tomb-raiding adventurer: long dark-brown braid, brown eyes, knowing smirk.
  { tag: 'DINO HUNTER', a: { name: 'TESS', sex: 'f', height: 5, build: 1, muscle: 1, skin: 2, hair: HAIR.braid, hairCol: 1, eyes: 0, face: 1, detail: 0, pose: 6, taunt: 5, outfit: 5 } },
  // The people's champ: bald, bronze, goatee, one eyebrow raised, built like a fridge.
  { tag: 'THE MOUNTAIN', a: { name: 'BULL', sex: 'm', height: 7, build: 6, muscle: 3, skin: 6, hair: HAIR.bald, hairCol: 0, eyes: 0, face: 1, detail: 8, pose: 4, taunt: 6, outfit: 6 } },
  // Leather-clad hacker: jet-black slicked hair, pale, ice-blue eyes, never smiles.
  { tag: 'NIGHT RIDER', a: { name: 'VEX', sex: 'f', height: 5, build: 1, muscle: 0, skin: 0, hair: HAIR.slicked, hairCol: 0, eyes: 2, face: 3, detail: 0, pose: 8, taunt: 7, outfit: 7 } },
];

export const DEFAULT_AVATAR: Avatar = { ...PRESETS[0].a };
const KEY = 'steampunk.avatar.v1';

const clampI = (v: unknown, n: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(n - 1, Math.round(v))) : d);

/** Saved avatar, or null before the first character creation. */
export function loadAvatar(): Avatar | null {
  let s: Partial<Avatar> | null = null;
  try { const raw = localStorage.getItem(KEY); s = raw ? JSON.parse(raw) : null; } catch { s = null; }
  if (!s || typeof s !== 'object') return null;
  const d = DEFAULT_AVATAR;
  return {
    name: typeof s.name === 'string' && s.name.trim() ? s.name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || d.name : d.name,
    sex: SEXES.includes(s.sex as Sex) ? (s.sex as Sex) : d.sex,
    height: clampI(s.height, 8, d.height), build: clampI(s.build, 8, d.build), muscle: clampI(s.muscle, 4, 1), skin: clampI(s.skin, SKINS.length, d.skin),
    hair: clampI(s.hair, HAIR_STYLES.length, d.hair), hairCol: clampI(s.hairCol, HAIR_COLS.length, d.hairCol),
    eyes: clampI(s.eyes, EYE_COLS.length, d.eyes), face: clampI(s.face, FACES.length, d.face), detail: clampI(s.detail, DETAILS.length, 0), pose: clampI(s.pose, POSES.length, 0), taunt: clampI(s.taunt, TAUNTS.length, 8), outfit: clampI(s.outfit, OUTFITS.length, d.outfit),
  };
}
export function saveAvatar(a: Avatar): void { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* private mode */ } }
export function clearAvatar(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

/** Height in metres, for the creator's readout. */
export const heightM = (a: Avatar) => (a.sex === 'f' ? 1.5 : a.sex === 'u' ? 1.55 : 1.6) + a.height * 0.05;
export const BUILD_NAMES = ['SKINNY', 'SLENDER', 'LIGHT', 'AVERAGE', 'SOLID', 'STOCKY', 'HEAVY', 'HUGE'];
export const MUSCLE_NAMES = ['SLIM', 'LESS JACKED', 'MEDIUM JACKED', 'JACKED'];

const hex = (s: string) => parseInt(s.slice(1), 16);

/** Dresses the player's Char from an avatar (colours, hair, height and build for the 3D actor). */
export function applyAvatar(c: Char, a: Avatar): void {
  const o = OUTFITS[a.outfit] ?? OUTFITS[0];
  c.skin = hex(SKINS[a.skin] ?? SKINS[1]);
  c.hair = a.hair === HAIR.bald ? c.skin : hex(HAIR_COLS[a.hairCol]?.[1] ?? '#17141a');
  c.shirt = hex(o.d3.shirt); c.pants = hex(o.d3.pants); c.look2 = hex(o.d3.look2);
  let flags = o.d3.flags;
  if (a.hair === HAIR.long || a.hair === HAIR.ponytail || a.hair === HAIR.braid) flags |= FLAG.longHair;
  if (a.hair === HAIR.pompadour) flags |= FLAG.pompadour;
  if (a.hair === HAIR.flatTop || a.hair === HAIR.mohawk) flags |= FLAG.punch;
  const sexH = a.sex === 'f' ? -0.03 : a.sex === 'u' ? -0.015 : 0;
  const sexB = a.sex === 'f' ? -0.05 : a.sex === 'u' ? -0.025 : 0;
  c.look = pack(o.d3.outfit, flags, 0.92 + a.height * 0.028 + sexH, 0.9 + a.build * 0.045 + a.muscle * 0.03 + sexB, o.d3.trim);
}

// ---------------------------------------------------------------- the underground rules
//
// Never shown in the game. Body and style quietly change how a fighter plays:
//  - Height: longer stride and a little more reach, but a tall body is cramped in a car (less grip,
//    slower off the line).
//  - Build (size/weight): heavier hits harder, takes more punishment and has more health, but runs
//    slower, wobbles the aim a bit and weighs the car down. Lighter is quick and fragile.
//  - Muscle: punches much harder and adds some health; big arms shake the aim and slow the sprint a touch.
//  - Looks: a unique appearance is easy to spot and remember, so cops see you from further away and
//    you must stay out of sight longer to lose them (see noticeability). A plain, dark look blends in.
//  - Sex and skin colour change nothing.
//  - The outfit is the fighter's hidden game plan (each starter wears theirs): brawler, speedster,
//    gunner, driver, scavenger, tank, outlaw, or the all-rounder.

/** The stat fields applyPhysique touches (a subset of progress.ts Stats, kept structural to avoid a cycle). */
interface PhysStats {
  maxHp: number; regen: number; meleeDmg: number; gunDmg: number; accuracy: number; fireRate: number; ammoMul: number;
  moveSpeed: number; carSpeed: number; carGrip: number; carArmor: number; damageTaken: number; cashMul: number; xpMul: number;
  heatMul: number; wantedDecay: number; noticed: number;
}

const PLANS: ((s: PhysStats) => void)[] = [
  (s) => { s.cashMul *= 1.05; s.xpMul *= 1.04; s.regen *= 1.05; },                              // STEAM PUNK: all-rounder
  (s) => { s.meleeDmg *= 1.16; s.regen *= 1.12; s.gunDmg *= 0.92; },                              // DOJO GI: brawler
  (s) => { s.moveSpeed *= 1.08; s.meleeDmg *= 1.05; s.maxHp -= 10; },                              // 80S TRACKSUIT: speedster
  (s) => { s.gunDmg *= 1.1; s.accuracy *= 0.88; s.ammoMul *= 1.15; },                              // COMMANDO: gunner
  (s) => { s.carSpeed *= 1.07; s.carGrip *= 1.1; s.carArmor *= 0.85; },                           // GREASE MONKEY: driver
  (s) => { s.cashMul *= 1.12; s.regen *= 1.15; s.moveSpeed *= 1.02; },                             // JUNGLE EXPLORER: scavenger
  (s) => { s.maxHp += 30; s.damageTaken *= 0.9; s.meleeDmg *= 1.08; s.moveSpeed *= 0.95; },       // WRESTLER: tank
  (s) => { s.carSpeed *= 1.05; s.heatMul *= 0.88; s.wantedDecay *= 1.15; s.accuracy *= 0.95; },    // MIDNIGHT RIDER: outlaw
];

/** Applies the avatar's hidden physique and game plan on top of the skill-tree stats. */
export function applyPhysique<S extends PhysStats>(s: S, a: Avatar): S {
  const h = a.height / 7 - 0.5, z = a.build / 7 - 0.5, m = a.muscle / 3 - 0.33;
  s.moveSpeed *= 1 + 0.05 * h - 0.12 * z - 0.03 * m;
  s.meleeDmg *= 1 + 0.04 * h + 0.1 * z + 0.28 * m;
  s.maxHp = Math.round(s.maxHp + 40 * z + 30 * m);
  s.damageTaken *= 1 - 0.08 * z - 0.05 * m;
  s.accuracy *= 1 + 0.05 * z + 0.1 * m;
  s.fireRate *= 1 + 0.04 * z;
  s.carGrip *= 1 - 0.14 * h - 0.05 * z;
  s.carSpeed *= 1 - 0.03 * h - 0.05 * z;
  PLANS[a.outfit]?.(s);
  s.noticed *= noticeability(a);
  return s;
}

const LOUD_HAIR = new Set(['HOT PINK', 'CYAN', 'PURPLE', 'LIME']);
/** How recognisable a fighter is to the police: about 0.8 (blends into a Shibuya crowd) to 1.5 (unmistakable). */
export function noticeability(a: Avatar): number {
  let n = 0.88;
  const hc = HAIR_COLS[a.hairCol]?.[0] ?? '';
  if (a.hair !== HAIR.bald) n += LOUD_HAIR.has(hc) ? 0.12 : hc === 'SILVER' || hc === 'GINGER' ? 0.05 : hc === 'BLONDE' || hc === 'PLATINUM' ? 0.03 : 0;
  n += ({ [HAIR.mohawk]: 0.1, [HAIR.pompadour]: 0.07, [HAIR.flatTop]: 0.05, [HAIR.spikes]: 0.05, [HAIR.bald]: 0.03, [HAIR.braid]: 0.02, [HAIR.buzz]: 0.01 } as Record<number, number>)[a.hair] ?? 0;
  n += [0, 0, 0, 0.03, 0, 0.02, 0.02, 0.08, 0.01, 0.04][a.detail] ?? 0; // beard, plaster, earrings, face paint, goatee, grease
  n += a.height === 0 || a.height === 7 ? 0.05 : a.height === 1 || a.height === 6 ? 0.02 : 0;
  n += a.build === 7 ? 0.06 : a.build === 6 ? 0.03 : 0;
  n += a.muscle === 3 ? 0.03 : 0;
  n += [0.05, 0.06, 0.08, 0.02, 0, 0.03, 0.1, -0.05][a.outfit] ?? 0; // steam punk, gi, tracksuit, commando, overalls, explorer, wrestler, rider
  return Math.max(0.8, Math.min(1.5, n));
}

/**
 * Gear: things you wear, in the spirit of a fantasy MMO's loot. Eight slots, five qualities (grey-white
 * common, green uncommon, blue rare, purple epic, orange legendary), item level that follows your level,
 * four stats (ATTACK, DEFENCE, STAMINA, AGILITY) and a name that tells you what it rolled:
 * "RIVETED VEST OF THE OX" is stamina and defence. Legendaries are one-of-a-kind named pieces.
 *
 * Gear drops from the people you put down (more and better from riot police and soldiers) and from
 * finished jobs. Loot lies on the street glowing in its quality's colour; walk over it and it binds to
 * you: worn at once if the slot is empty or it is better, otherwise into the bags (I to look).
 */
import { PFX } from '../render/fx';
import { rand } from '../util';
import type { Game } from './game';
import type { Stats } from './progress';
import { KIND } from './types';
import { itemParams, track } from '../analytics';

export const SLOTS = ['HEAD', 'NECK', 'CHEST', 'HANDS', 'WAIST', 'LEGS', 'FEET', 'RING'] as const;
export const SLOT = { head: 0, neck: 1, chest: 2, hands: 3, waist: 4, legs: 5, feet: 6, ring: 7 } as const;
/** How much of an item's stat budget a slot gets. */
const SLOT_W = [0.9, 0.6, 1, 0.75, 0.75, 1, 0.75, 0.6];

export interface Quality { name: string; color: string; mul: number; }
export const QUALITY: Quality[] = [
  { name: 'COMMON', color: '#e6e6e6', mul: 1 },
  { name: 'UNCOMMON', color: '#3dff3a', mul: 1.35 },
  { name: 'RARE', color: '#4a9dff', mul: 1.75 },
  { name: 'EPIC', color: '#c25cff', mul: 2.3 },
  { name: 'LEGENDARY', color: '#ff8c1a', mul: 3.1 },
];
export const Q = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 } as const;

export const STAT_NAMES = ['ATTACK', 'DEFENCE', 'STAMINA', 'AGILITY'] as const;
export type GearStats = [number, number, number, number];

export interface Item {
  id: number;
  slot: number;
  q: number;
  ilvl: number;
  name: string;
  /** ATTACK, DEFENCE, STAMINA, AGILITY. */
  st: GearStats;
  /** Legendary flavour line. */
  flavor?: string;
}

/** Base pieces per slot, plainer first. */
const BASES: string[][] = [
  ['COTTON BANDANA', 'LEATHER CAP', 'BRASS GOGGLES', 'RIVETED HELM', 'PRESSURE MASK'],
  ['STRING CHARM', 'OMAMORI', 'BRASS PENDANT', 'COG MEDALLION', 'GAUGE LOCKET'],
  ['TRACK JACKET', 'DENIM VEST', 'LEATHER COAT', 'RIVETED VEST', 'BOILERPLATE'],
  ['FINGERLESS GLOVES', 'WORK GLOVES', 'TAPED WRAPS', 'BRASS KNUCKLE GLOVES', 'PISTON GAUNTLETS'],
  ['CANVAS BELT', 'TOOL BELT', 'OBI SASH', 'BANDOLIER', 'STUDDED GIRDLE'],
  ['CARGO PANTS', 'JEANS', 'BIKER LEATHERS', 'PADDED TROUSERS', 'GEARED GREAVES'],
  ['SNEAKERS', 'TABI BOOTS', 'STEEL TOES', 'RIDING BOOTS', 'PISTON BOOTS'],
  ['TIN RING', 'COPPER BAND', 'SILVER SIGNET', 'GEAR RING', 'VALVE RING'],
];
/** Suffixes set the stat split (ATK, DEF, STA, AGI). */
const SUFFIX: { name: string; w: GearStats; minQ: number }[] = [
  { name: 'OF THE ONI', w: [0.7, 0, 0.3, 0], minQ: 1 },
  { name: 'OF THE TORTOISE', w: [0, 0.7, 0.3, 0], minQ: 1 },
  { name: 'OF THE OX', w: [0, 0.3, 0.7, 0], minQ: 1 },
  { name: 'OF THE TENGU', w: [0.5, 0, 0, 0.5], minQ: 1 },
  { name: 'OF THE KITSUNE', w: [0.35, 0, 0, 0.65], minQ: 1 },
  { name: 'OF THE BOILER', w: [0, 0.5, 0.5, 0], minQ: 1 },
  { name: 'OF THE RONIN', w: [0.45, 0.25, 0.3, 0], minQ: 2 },
  { name: 'OF THE DRAGON', w: [0.3, 0.25, 0.3, 0.15], minQ: 3 },
];
const PREFIX = ['WORN', '', 'ARTISAN', 'NEON-FORGED'];
/** One legendary per slot: name, split, flavour. */
const LEGENDS: { name: string; w: GearStats; flavor: string }[] = [
  { name: 'CROWN OF THE STEAM SHOGUN', w: [0.3, 0.3, 0.3, 0.1], flavor: 'It still hisses when he is angry.' },
  { name: 'TAG OF THE LOYAL DOG', w: [0.2, 0.3, 0.4, 0.1], flavor: 'Waited ten years at the station. Never moved.' },
  { name: 'BOILERHEART CUIRASS', w: [0.15, 0.45, 0.4, 0], flavor: 'Warm to the touch. Always.' },
  { name: 'FISTS OF THE SCRAMBLE', w: [0.6, 0.1, 0.2, 0.1], flavor: 'Three thousand people a light. None of them got past.' },
  { name: 'OBI OF A THOUSAND KNOTS', w: [0.25, 0.25, 0.25, 0.25], flavor: 'Tied once. Never undone.' },
  { name: 'LAST TRAIN STRIDERS', w: [0.2, 0.2, 0.2, 0.4], flavor: 'You have never missed it.' },
  { name: 'GETA OF THE NINE TAILS', w: [0.3, 0, 0.2, 0.5], flavor: 'Click. Clack. Gone.' },
  { name: 'SIGNET OF THE NEON KING', w: [0.4, 0.2, 0.2, 0.2], flavor: 'Every sign on Center Gai bows to it.' },
];

const BAG_SIZE = 24;
const LOOT_LIFE = 120;
const MAX_LOOT = 24;

export interface Loot { active: boolean; x: number; z: number; item: Item | null; t: number; inside: boolean; }

let nextId = 1;

/** A fresh item for this slot, quality and item level. */
export function makeItem(slot: number, q: number, ilvl: number): Item {
  ilvl = Math.max(1, Math.round(ilvl));
  const budget = (3 + ilvl * 0.5) * QUALITY[q].mul * SLOT_W[slot] * (0.92 + rand() * 0.16);
  let name: string, w: GearStats, flavor: string | undefined;
  if (q === Q.legendary) {
    ({ name, w, flavor } = LEGENDS[slot]);
  } else {
    const bases = BASES[slot];
    // Better quality and higher level lean toward the sturdier bases.
    const bi = Math.min(bases.length - 1, Math.floor(rand() * 2 + q * 0.7 + ilvl / 18));
    if (q === Q.common) {
      // Commons: one stat, no suffix.
      const k = Math.floor(rand() * 3);
      w = [0, 0, 0, 0]; w[k] = 1;
      name = `${PREFIX[0]} ${bases[bi]}`;
    } else {
      const pool = SUFFIX.filter((s) => q >= s.minQ);
      const s = pool[Math.floor(rand() * pool.length)];
      w = s.w;
      name = `${PREFIX[q] ? PREFIX[q] + ' ' : ''}${bases[bi]} ${s.name}`;
    }
  }
  const st = w.map((x) => Math.round(budget * x)) as GearStats;
  if (st.every((v) => v === 0)) st[2] = 1;
  return { id: nextId++, slot, q, ilvl, name, st, flavor };
}

/** Item power for "is this better?": stats summed. */
export const score = (it: Item | null) => (it ? it.st[0] + it.st[1] + it.st[2] + it.st[3] : 0);

/** Totals over what is worn. */
export function totals(worn: (Item | null)[]): GearStats {
  const t: GearStats = [0, 0, 0, 0];
  for (const it of worn) if (it) for (let i = 0; i < 4; i++) t[i] += it.st[i];
  return t;
}

/** What the totals do to the player's stats. */
export function applyGear(s: Stats, t: GearStats): Stats {
  s.meleeDmg *= 1 + t[0] * 0.006;
  s.gunDmg *= 1 + t[0] * 0.005;
  s.damageTaken /= 1 + t[1] * 0.006;
  s.armorMax += Math.round(t[1] * 0.5);
  s.maxHp += t[2] * 3;
  s.regen += t[2] * 0.02;
  s.moveSpeed *= 1 + Math.min(0.25, t[3] * 0.0025);
  return s;
}

/** Effect lines for the character sheet. */
export function gearEffects(t: GearStats): string[] {
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return [
    `+${pct(t[0] * 0.006)} MELEE  +${pct(t[0] * 0.005)} GUN DAMAGE`,
    `-${pct(1 - 1 / (1 + t[1] * 0.006))} DAMAGE TAKEN  +${Math.round(t[1] * 0.5)} ARMOUR CAP`,
    `+${t[2] * 3} MAX HP  +${(t[2] * 0.02).toFixed(1)} HP/S`,
    `+${pct(Math.min(0.25, t[3] * 0.0025))} RUN SPEED`,
  ];
}

/** Scrap value in yen. */
export const scrapValue = (it: Item) => Math.round((20 + it.ilvl * 12) * [1, 2, 5, 14, 40][it.q]);

/** Quality roll; `luck` shifts weight from common toward the top. */
function rollQuality(luck: number): number {
  const w = [62 - luck * 30, 27, 8 + luck * 14, 2.6 + luck * 6, 0.4 + luck * 1.4].map((x) => Math.max(0, x));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let q = 0; q < w.length; q++) if ((r -= w[q]) < 0) return q;
  return 0;
}

interface SaveGear { worn: (Item | null)[]; bags: (Item | null)[]; next: number; }

export class Gear {
  worn: (Item | null)[] = SLOTS.map(() => null);
  bags: (Item | null)[] = Array.from({ length: BAG_SIZE }, () => null);
  readonly loot: Loot[] = Array.from({ length: MAX_LOOT }, () => ({ active: false, x: 0, z: 0, item: null, t: 0, inside: false }));
  /** Bumped whenever something changes (for saving and the stat recompute). */
  changed = 0;
  /** Picked something up since the bags were last opened (HUD hint). */
  fresh = false;

  stats(): GearStats { return totals(this.worn); }

  /** A drop from a downed character of `kind`, maybe. */
  onKill(g: Game, kind: number, x: number, z: number): void {
    const chance = kind === KIND.soldier ? 0.3 : kind === KIND.swat ? 0.24 : kind === KIND.yakuza || kind === KIND.biker ? 0.14 : kind === KIND.cop ? 0.1 : 0.03;
    if (rand() > chance) return;
    const luck = kind === KIND.soldier ? 0.8 : kind === KIND.swat ? 0.6 : kind === KIND.yakuza || kind === KIND.biker ? 0.25 : 0;
    this.drop(g, x, z, rollQuality(luck), g.progress.level + Math.floor(rand() * 3) - 1);
  }

  /** A finished job: always something, never plain. */
  onJob(g: Game, x: number, z: number): void {
    this.drop(g, x, z, Math.max(Q.uncommon, rollQuality(0.7)), g.progress.level + 1);
  }

  /** Puts a fresh item of quality q on the ground at (x, z). */
  drop(g: Game, x: number, z: number, q: number, ilvl: number, slot = Math.floor(rand() * SLOTS.length)): void {
    let l = this.loot.find((k) => !k.active);
    if (!l) l = this.loot.reduce((a, b) => (a.t < b.t ? a : b));
    let px = x, pz = z;
    for (let a = 0; a < 6 && g.grid.blocked(px, pz, 0.3); a++) { px = x + Math.cos(a) * 0.9; pz = z + Math.sin(a) * 0.9; }
    Object.assign(l, { active: true, x: px + (rand() - 0.5) * 0.6, z: pz + (rand() - 0.5) * 0.6, item: makeItem(slot, q, ilvl), t: LOOT_LIFE, inside: !!g.interior });
    if (q >= Q.epic) g.sfx.oneUp();
  }

  /** Per step: loot times out; the player walking (or driving slowly) over it picks it up. */
  update(g: Game, dt: number): void {
    const p = g.player;
    const inside = !!g.interior;
    for (const l of this.loot) {
      if (!l.active) continue;
      if ((l.t -= dt) <= 0) { l.active = false; continue; }
      if (l.inside !== inside || g.phase !== 'play' || !p.active) continue;
      const px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
      if (Math.abs(px - l.x) > 3 || Math.abs(pz - l.z) > 3 || Math.hypot(px - l.x, pz - l.z) > (p.car ? 2.6 : 1.3)) continue;
      const it = l.item!;
      const free = this.bags.indexOf(null);
      const better = score(it) > score(this.worn[it.slot]);
      if (!better && free < 0) {
        if (l.t < LOOT_LIFE - 3 && (l.t * 2 | 0) % 6 === 0) g.msg('BAGS ARE FULL (I TO SCRAP)', '#ff6a8a', false);
        continue;
      }
      l.active = false;
      if (better) {
        const old = this.worn[it.slot];
        this.worn[it.slot] = it;
        if (old) { const f = this.bags.indexOf(null); if (f >= 0) this.bags[f] = old; else g.earn(scrapValue(old), l.x, l.z); }
        g.msg(`EQUIPPED ${it.name}`, QUALITY[it.q].color, it.q >= Q.epic);
        track('gear_loot', { ...itemParams(it), equipped: true });
      } else {
        this.bags[free] = it;
        g.msg(`LOOT: ${it.name}`, QUALITY[it.q].color, it.q >= Q.epic);
        track('gear_loot', { ...itemParams(it), equipped: false });
      }
      g.popups.push({ x: l.x, z: l.z, text: `[${it.name}]`, color: QUALITY[it.q].color, t: 0 });
      g.fx.emit(PFX.spark, l.x, 1, l.z, 10 + it.q * 8);
      g.sfx.pickup();
      this.fresh = true;
      this.touch(g);
    }
  }

  // ---------------------------------------------------------------- inventory actions

  /** Bag slot to the body (swapping what was there into the bag). */
  equip(g: Game, bag: number): void {
    const it = this.bags[bag];
    if (!it) return;
    this.bags[bag] = this.worn[it.slot];
    this.worn[it.slot] = it;
    track('gear_equip', itemParams(it));
    this.touch(g);
  }

  /** Body slot into the first free bag slot. */
  unequip(g: Game, slot: number): boolean {
    const it = this.worn[slot];
    const f = this.bags.indexOf(null);
    if (!it || f < 0) return false;
    this.bags[f] = it;
    this.worn[slot] = null;
    track('gear_unequip', itemParams(it));
    this.touch(g);
    return true;
  }

  /** Breaks a bag item down for yen. */
  scrap(g: Game, bag: number): number {
    const it = this.bags[bag];
    if (!it) return 0;
    this.bags[bag] = null;
    const v = scrapValue(it);
    g.money += v;
    track('gear_scrap', { ...itemParams(it), yen: v });
    this.touch(g);
    return v;
  }

  clear(g: Game): void {
    this.worn = SLOTS.map(() => null);
    this.bags = this.bags.map(() => null);
    for (const l of this.loot) l.active = false;
    this.touch(g);
  }

  private touch(g: Game): void {
    this.changed++;
    g.progress.recompute();
    g.progress.save();
  }

  // ---------------------------------------------------------------- persistence (inside the progress save)

  toSave(): SaveGear { return { worn: this.worn, bags: this.bags, next: nextId }; }

  fromSave(s: Partial<SaveGear> | undefined): void {
    const ok = (it: unknown): it is Item => !!it && typeof it === 'object' && Array.isArray((it as Item).st) && typeof (it as Item).name === 'string';
    this.worn = SLOTS.map((_, i) => { const it = s?.worn?.[i]; return ok(it) && it.slot === i ? it : null; });
    this.bags = Array.from({ length: BAG_SIZE }, (_, i) => { const it = s?.bags?.[i]; return ok(it) ? it : null; });
    nextId = Math.max(nextId, Number(s?.next) || 1);
  }
}

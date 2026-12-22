/**
 * Player progression: XP and player level (1..50), skill points, unlocks by level, missions/jobs,
 * points of interest and the map waypoint. Persists between runs in localStorage (game over resets the
 * score, not your level).
 *
 * CONTRACT (other modules rely on these names; the progression agent owns this file and fills it in):
 *  - xp, level, points (unspent skill points), owned (skill ids), stats (effective Stats)
 *  - addXp(amount, x, z, reason) — gives XP (scaled by stats.xpMul), handles level-ups (+points)
 *  - xpForLevel(l) — total XP needed to reach level l
 *  - pois: Poi[] — everything worth showing on the big map / as 3D markers; refreshPois() rebuilds it
 *  - doorUnlocked(type, gun) / doorUnlockLevel(type, gun) — which buildings you may enter at this level
 *  - waypoint — set by the world map (click a place), drawn as a pointer by the HUD/minimap
 *  - recompute() — rebuilds `stats` from BASE_STATS + owned skills (src/game/skills.ts applySkills)
 *  - unlocksAt(level) — what opens up at a level (level-up banner, the map); ladder() for all of them
 */
import { movesAt } from './combo';
import { ENTRY, ENTRY_NAMES } from '../map';
import { PAL } from '../palette';
import type { Game } from './game';
import { jobUnlocks, Missions } from './missions';
import { buildPois } from './pois';
import { applySkills, SKILLS } from './skills';
import { applyGear, Gear } from './gear';
import { applyPhysique } from './avatar';
import { KIND, WEAPON, WEAPONS } from './types';
import { noteTakedown, track } from '../analytics';

export const MAX_LEVEL = 50;

/** Everything skills (and levels) can change. Gameplay code multiplies/adds these; 1 / 0 = no change. */
export interface Stats {
  maxHp: number;        // absolute, base PLAYER_HP
  regen: number;        // hp/s out of combat (base from player.ts)
  meleeDmg: number;     // multiplier
  gunDmg: number;       // multiplier
  accuracy: number;     // multiplier on spread (lower is better)
  fireRate: number;     // multiplier on cooldown (lower is faster)
  ammoMul: number;      // multiplier on ammo from pickups / shops
  moveSpeed: number;    // multiplier on foot
  carSpeed: number;     // multiplier on car top speed/accel
  carGrip: number;      // multiplier
  carArmor: number;     // multiplier on damage a car you drive takes (lower is better)
  damageTaken: number;  // multiplier on damage to the player (lower is better)
  armorMax: number;     // absolute
  priceMul: number;     // multiplier on shop prices (lower is cheaper)
  cashMul: number;      // multiplier on money earned
  xpMul: number;        // multiplier on XP earned
  heatMul: number;      // multiplier on crime heat (lower: police care less)
  wantedDecay: number;  // multiplier on how fast stars drain
  noticed: number;      // how recognisable the player looks to cops (hidden; from the avatar). 1 = average
  intimidate: number;   // 0..1: chance peds/gang hesitate; capstone flavour
}

export const BASE_STATS: Stats = {
  maxHp: 200, regen: 4, meleeDmg: 1, gunDmg: 1, accuracy: 1, fireRate: 1, ammoMul: 1, moveSpeed: 1,
  carSpeed: 1, carGrip: 1, carArmor: 1, damageTaken: 1, armorMax: 100, priceMul: 1, cashMul: 1, xpMul: 1,
  heatMul: 1, wantedDecay: 1, noticed: 1, intimidate: 0,
};

/** A place worth showing: on the full map, as a 3D marker in the world, and as a waypoint target. */
export interface Poi {
  id: string;
  /** 'gunshop' | 'konbini' | 'shop' | 'food' | 'station' | 'hospital' | 'police' | 'mission' | 'landmark' | 'gang' | 'arcade' | … */
  kind: string;
  name: string;
  x: number;
  z: number;
  /** Player level needed to use it (enter / start). 1 = from the start. */
  unlockLevel: number;
  /** Map building index if it is a door (game.indoor.doors[].b), else -1. */
  building: number;
}

export interface Waypoint { x: number; z: number; label: string; poi: string | null; }

// ---------------------------------------------------------------- the unlock ladder

/** Level at which each ENTRY type's doors open (index = ENTRY id). */
export const DOOR_LEVEL: readonly number[] = (() => {
  const l: number[] = [];
  l[ENTRY.konbini] = 1; l[ENTRY.cafe] = 2; l[ENTRY.shop] = 3; l[ENTRY.restaurant] = 4; l[ENTRY.arcade] = 6;
  l[ENTRY.karaoke] = 10; l[ENTRY.department] = 12; l[ENTRY.library] = 15; l[ENTRY.shrine] = 18;
  l[ENTRY.museum] = 22; l[ENTRY.station] = 26; l[ENTRY.hotel] = 30; l[ENTRY.office] = 36;
  return l;
})();
export const GUN_SHOP_LEVEL = 8;
/** From these levels hotel and office staff treat you as a guest / one of them (no escort out). */
export const VIP_LEVEL = { hotel: 42, office: 46 } as const;

/** Shop items with their own level gate, by item id (src/interior/shops.ts). */
export const ITEM_LEVEL: Readonly<Record<string, number>> = {
  [`gun:${WEAPON.shotgun}`]: 11, [`ammo:${WEAPON.shotgun}`]: 11,
  [`gun:${WEAPON.smg}`]: 14, [`ammo:${WEAPON.smg}`]: 14,
  'ar:100': 16,
  [`gun:${WEAPON.deagle}`]: 6, [`ammo:${WEAPON.deagle}`]: 6,
  [`gun:${WEAPON.grenade}`]: 12, [`ammo:${WEAPON.grenade}`]: 12,
  [`gun:${WEAPON.ak47}`]: 17, [`ammo:${WEAPON.ak47}`]: 17,
  [`gun:${WEAPON.m4}`]: 18, [`ammo:${WEAPON.m4}`]: 18,
  [`gun:${WEAPON.sniper}`]: 22, [`ammo:${WEAPON.sniper}`]: 22,
  [`gun:${WEAPON.rpg}`]: 30, [`ammo:${WEAPON.rpg}`]: 30,
};

const PLURAL: Record<number, string> = {
  [ENTRY.konbini]: 'KONBINIS', [ENTRY.shop]: 'SHOPS', [ENTRY.department]: 'DEPARTMENT STORES', [ENTRY.cafe]: 'CAFES',
  [ENTRY.restaurant]: 'RESTAURANTS', [ENTRY.library]: 'LIBRARIES', [ENTRY.station]: 'STATIONS', [ENTRY.hotel]: 'HOTEL LOBBIES',
  [ENTRY.office]: 'OFFICE TOWERS', [ENTRY.shrine]: 'SHRINES', [ENTRY.karaoke]: 'KARAOKE BOXES', [ENTRY.arcade]: 'GAME CENTERS', [ENTRY.museum]: 'MUSEUMS',
};

/** Skill points for reaching level l: 1, or 2 at every fifth level. */
export const pointsFor = (l: number): number => (l % 5 === 0 ? 2 : 1);

/** What opens up at level l (short lines for the level-up banner and the map). */
export function unlocksAt(l: number): string[] {
  const out: string[] = [];
  DOOR_LEVEL.forEach((lv, t) => { if (lv === l && l > 1) out.push(`OPEN: ${PLURAL[t] ?? ENTRY_NAMES[t]}`); });
  if (l === GUN_SHOP_LEVEL) out.push('OPEN: GUN SHOPS');
  if (l === VIP_LEVEL.hotel) out.push('HOTELS: VIP GUEST');
  if (l === VIP_LEVEL.office) out.push('OFFICES: ALL-ACCESS PASS');
  for (const id in ITEM_LEVEL) {
    if (ITEM_LEVEL[id] !== l || id.startsWith('ammo')) continue;
    const [k, a] = id.split(':');
    out.push(k === 'gun' ? `GUN SHOP: ${WEAPONS[Number(a)].name}` : 'SHOPS: FULL BRASS ARMOUR');
  }
  out.push(...movesAt(l));
  out.push(...jobUnlocks(l));
  let n = 0;
  for (const s of SKILLS) if (!s.move && s.minLevel === l && l > 1 && n++ < 3) out.push(`SKILL: ${s.name.toUpperCase()}`);
  if (l === MAX_LEVEL) out.push('LEGEND OF SHIBUYA');
  return out;
}

/** Every level 2..50 and what it brings. */
export function ladder(): { level: number; lines: string[] }[] {
  const out: { level: number; lines: string[] }[] = [];
  for (let l = 2; l <= MAX_LEVEL; l++) out.push({ level: l, lines: unlocksAt(l) });
  return out;
}

// ---------------------------------------------------------------- XP curve

/** XP to go from level k to k+1: ~120 at first (a couple of minutes), ~40k near the top (hours). */
const need = (k: number) => Math.round((80 * k + 40 * Math.pow(k, 1.75)) / 10) * 10;
const TABLE: number[] = [0, 0];
for (let l = 2; l <= MAX_LEVEL; l++) TABLE[l] = TABLE[l - 1] + need(l - 1);

const SAVE_KEY = 'steampunk.progress.v1';
/** XP popups are this colour (score: neon, yen: green). */
export const XP_COLOR = '#9ad8ff';

interface Save {
  v: 1; xp: number; level: number; points: number; owned: string[];
  gear?: ReturnType<Gear['toSave']>;
  /** Combo moves became skills: older saves get the ones their level had already given them. */
  moves?: 1;
  types: number[]; seen: number[]; districts: string[]; jobs: Record<string, number>; serial: Record<string, number>;
}

export class Progress {
  /** The live instance (the title screen's hidden reset uses it). */
  static current: Progress | null = null;

  xp = 0;
  level = 1;
  points = 0;
  readonly owned = new Set<string>();
  /** Worn gear, bags and loot on the ground. */
  readonly gear = new Gear();
  stats: Stats = { ...BASE_STATS };
  pois: Poi[] = [];
  waypoint: Waypoint | null = null;
  /** The last level-up, for the HUD banner (t counts up from 0). */
  levelUp: { level: number; lines: string[]; t: number } | null = null;
  /** Building types visited (gun shop = 100), buildings visited, districts seen. */
  readonly visitedTypes = new Set<number>();
  readonly seen = new Set<number>();
  readonly districts = new Set<string>();
  /** Jobs completed by kind, and the per-slot serial that picks the next job's place. */
  jobs: Record<string, number> = {};
  serial: Record<string, number> = {};
  missions!: Missions;

  private g: Game | null = null;
  private dirty = false;
  private saveT = 0;
  private peakWanted = 0;
  private lastX = NaN;
  private lastZ = NaN;
  private drove = 0;
  private walked = 0;

  xpForLevel(l: number): number { return TABLE[Math.max(1, Math.min(MAX_LEVEL, l))]; }

  /** 0..1 progress through the current level. */
  get frac(): number {
    if (this.level >= MAX_LEVEL) return 1;
    const a = TABLE[this.level], b = TABLE[this.level + 1];
    return Math.max(0, Math.min(1, (this.xp - a) / (b - a)));
  }

  /** Called once by the Game after it is built: loads the save, applies skills, builds jobs and POIs. */
  bind(g: Game): void {
    this.g = g;
    Progress.current = this;
    this.load();
    this.missions = new Missions(g, this);
    this.recompute();
    this.missions.refresh();
    this.refreshPois();
  }

  addXp(amount: number, x: number, z: number, reason?: string): void {
    if (amount <= 0 || this.level >= MAX_LEVEL) return;
    const n = Math.max(1, Math.round(amount * this.stats.xpMul));
    this.xp = Math.min(TABLE[MAX_LEVEL], this.xp + n);
    this.dirty = true;
    const g = this.g;
    if (g) g.popups.push({ x, z, text: reason ? `${reason} +${n} XP` : `+${n} XP`, color: XP_COLOR, t: 0 });
    let up = false;
    const lines: string[] = [];
    while (this.level < MAX_LEVEL && this.xp >= TABLE[this.level + 1]) {
      this.level++;
      const pts = pointsFor(this.level);
      this.points += pts;
      lines.push(...unlocksAt(this.level), pts > 1 ? `+${pts} SKILL POINTS` : '+1 SKILL POINT');
      up = true;
    }
    if (up && g) {
      this.levelUp = { level: this.level, lines: lines.slice(-7), t: 0 };
      g.sfx.oneUp();
      this.missions.refresh();
      this.refreshPois();
      this.save();
    }
  }

  recompute(): void {
    this.stats = applyGear(applySkills({ ...BASE_STATS }, this.owned), this.gear.stats());
    if (this.g?.avatar) applyPhysique(this.stats, this.g.avatar);
    const p = this.g?.player;
    if (p && p.active) { p.hp = Math.min(p.hp, this.stats.maxHp); p.armor = Math.min(p.armor, this.stats.armorMax); }
    this.dirty = true;
  }

  refreshPois(): void {
    const g = this.g;
    if (!g) return;
    let base: Poi[] = [];
    try { base = buildPois(g); } catch { base = []; }
    this.pois = this.missions ? base.concat(this.missions.pois()) : base;
  }

  doorUnlockLevel(type: number, gun: boolean): number { return gun ? GUN_SHOP_LEVEL : DOOR_LEVEL[type] ?? 1; }
  doorUnlocked(type: number, gun: boolean): boolean { return this.level >= this.doorUnlockLevel(type, gun); }
  itemLevel(id: string): number { return ITEM_LEVEL[id] ?? 1; }

  // ---------------------------------------------------------------- per step (play only)

  update(dt: number): void {
    const g = this.g;
    if (!g) return;
    if (this.levelUp && (this.levelUp.t += dt) > 6) this.levelUp = null;
    const p = g.player;
    if (g.phase === 'play' && p.active) {
      this.missions.update(dt);
      // Escaping the police: stars back to zero without being caught.
      if (g.wanted > this.peakWanted) this.peakWanted = g.wanted;
      if (g.wanted === 0 && this.peakWanted > 0) {
        const s = this.peakWanted;
        this.peakWanted = 0;
        this.addXp(10 * s * s, p.x, p.z, 'ESCAPED');
      }
      // Distance travelled (not indoors, not through doors).
      const x = p.car ? p.car.x : p.x, z = p.car ? p.car.z : p.z;
      if (!g.interior && this.lastX === this.lastX) {
        const d = Math.hypot(x - this.lastX, z - this.lastZ);
        if (d < 5) {
          if (p.car) { this.drove += d; if (this.drove >= 400) { this.drove -= 400; this.addXp(6, x, z); } }
          else { this.walked += d; if (this.walked >= 600) { this.walked -= 600; this.addXp(6, x, z); } }
        }
      }
      this.lastX = g.interior ? NaN : x; this.lastZ = z;
      // A clicked map waypoint (not a job's) clears when you get there.
      const w = this.waypoint;
      if (w && w.poi !== 'job' && Math.abs(x - w.x) < 7 && Math.abs(z - w.z) < 7) { g.msg(`ARRIVED: ${w.label}`, PAL.neon[1], false); track('map_waypoint_reached', { target: w.label }); this.waypoint = null; }
    }
    this.saveT += dt;
    if (this.dirty && this.saveT > 4) this.save();
  }

  // ---------------------------------------------------------------- events from gameplay

  /** The player killed (dead) or knocked down a character of `kind`. */
  onKill(kind: number, x: number, z: number, dead: boolean): void {
    noteTakedown(dead);
    if (dead) {
      const xp = kind === KIND.soldier ? 16 : kind === KIND.swat ? 14 : kind === KIND.yakuza || kind === KIND.biker ? 12 : kind === KIND.cop ? 8 : 2;
      this.addXp(xp, x, z);
      this.missions.onKill(kind);
      if (this.g) this.gear.onKill(this.g, kind, x, z);
    } else if (kind === KIND.yakuza || kind === KIND.biker) this.addXp(3, x, z);
  }

  /** First time through a door of this kind, or into this building. */
  onEnter(type: number, gun: boolean, building: number, x: number, z: number): void {
    const key = gun ? 100 : type;
    if (!this.visitedTypes.has(key)) {
      this.visitedTypes.add(key);
      this.addXp(30 + 5 * this.doorUnlockLevel(type, gun), x, z, 'NEW PLACE');
    } else if (!this.seen.has(building)) this.addXp(6, x, z);
    this.seen.add(building);
    this.dirty = true;
  }

  onDistrict(name: string, x: number, z: number): void {
    if (this.districts.has(name)) return;
    this.districts.add(name);
    this.addXp(40, x, z, 'NEW AREA');
  }

  onShop(price: number, x: number, z: number): void { this.addXp(Math.max(3, Math.round(price / 40)), x, z); }

  /** A combo chain ended. */
  onCombo(combo: number, x: number, z: number): void { if (combo >= 6) this.addXp(Math.min(120, combo * 2), x, z, 'COMBO'); }

  /** WASTED, BUSTED or the respawn after them: a running job fails, the wanted streak is forgotten. */
  onCaught(why: string): void { this.peakWanted = 0; this.missions.fail(why); }
  onRespawn(): void { this.peakWanted = 0; this.lastX = NaN; }

  // ---------------------------------------------------------------- persistence

  save(): void {
    this.dirty = false;
    this.saveT = 0;
    const s: Save = {
      v: 1, xp: this.xp, level: this.level, points: this.points, owned: [...this.owned],
      types: [...this.visitedTypes], seen: [...this.seen], districts: [...this.districts], jobs: this.jobs, serial: this.serial,
      gear: this.gear.toSave(), moves: 1,
    };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* no storage (private mode, Node) */ }
  }

  private load(): void {
    let s: Partial<Save> | null = null;
    try { const raw = localStorage.getItem(SAVE_KEY); s = raw ? JSON.parse(raw) : null; } catch { s = null; }
    if (!s || s.v !== 1) return;
    this.xp = Math.max(0, Math.min(TABLE[MAX_LEVEL], Number(s.xp) || 0));
    this.level = 1;
    while (this.level < MAX_LEVEL && this.xp >= TABLE[this.level + 1]) this.level++;
    this.points = Math.max(0, Number(s.points) || 0);
    for (const id of s.owned ?? []) this.owned.add(id);
    for (const t of s.types ?? []) this.visitedTypes.add(t);
    for (const b of s.seen ?? []) this.seen.add(b);
    for (const d of s.districts ?? []) this.districts.add(d);
    this.jobs = { ...(s.jobs ?? {}) };
    this.serial = { ...(s.serial ?? {}) };
    this.gear.fromSave(s.gear);
    if (!s.moves) for (const n of SKILLS) if (n.move && this.level >= n.minLevel) this.owned.add(n.id);
  }

  /** Wipes all progression (hidden: hold R on the title screen). */
  reset(): void {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
    this.xp = 0; this.level = 1; this.points = 0; this.owned.clear();
    this.visitedTypes.clear(); this.seen.clear(); this.districts.clear();
    this.jobs = {}; this.serial = {}; this.waypoint = null; this.levelUp = null;
    this.gear.fromSave(undefined);
    for (const l of this.gear.loot) l.active = false;
    this.recompute();
    if (this.g) { this.missions.cancel(); this.missions.refresh(); this.refreshPois(); }
    this.dirty = false;
  }
}

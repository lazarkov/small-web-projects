import { DIFFICULTY, FRONT_RELIEF, MOON_CORE, MOON_GARRISON } from './config';
import { SECTOR_DEFS, SECTORS, type SectorId } from './sectors';
import type { Mission, Save } from './state';
import { ALIEN, WAVE_KINDS, type AlienKind } from './units';
import { world } from './worlds';

/**
 * What comes at you: groups of alien ships, each arriving over a sector
 * at a moment of the wave. Assaults add the target's fixed defences.
 */

export interface Group {
  /** Seconds into the battle it arrives. */
  at: number;
  sector: SectorId;
  /** Up or down out of the sector's plane, for variety. */
  tilt: number;
  ships: AlienKind[];
}

export interface BattlePlan {
  title: string;
  subtitle: string;
  mission: Mission;
  groups: Group[];
  /** Assaults: the target's fixed defences. */
  spires: SectorId[];
  core: 'core' | 'mother' | null;
  coreSector: SectorId;
  /** Hit points multiplier for every alien. */
  toughness: number;
  /** And for the station core on top of it: the Moon's is a forward base, lighter than the fortresses beyond. */
  coreScale: number;
  /** Seconds the battle may last. */
  limit: number;
}

/** How much of a full wave the first few are. */
const EASE = [0.4, 0.55, 0.7, 0.85];

/** Where a defence wave will come from, in the order it arrives. */
export function expectedSectors(p: BattlePlan): SectorId[] {
  return [...new Set(p.groups.map((g) => g.sector))];
}

/** Ships that hunt our satellites, not just cities: worth a warning on the radar. */
export const isHunter = (k: AlienKind) => k !== 'swarmer' && (ALIEN[k].goes === 'units' || ALIEN[k].goes === 'both');

/** Hunters armoured enough to live through a sector's guns and strip its satellites. */
export const isStripper = (k: AlienKind) => isHunter(k) && ALIEN[k].hp >= 60;

export interface SectorThreat {
  sector: SectorId;
  /** Seconds into the wave its first group arrives. */
  at: number;
  ships: number;
  /** Raiders, gunships, cruisers: ships that go for satellites. */
  hunters: number;
  /** How many of each kind. */
  kinds: Partial<Record<AlienKind, number>>;
  /** Alien hull coming over it (toughness included; a brood carrier counts the swarm it pours out). */
  hull: number;
  /** Damage a second our units over this sector need to hold its cities: hull / HOLD_SECONDS. */
  need: number;
  /**
   * Damage a second the armoured hunters (gunships, cruisers) turn on our
   * satellites. Swarmers and raiders die before they do much; these live long
   * enough to strip a sector's satellites, unless a battle station draws them.
   */
  fire: number;
  /**
   * Hull of the ships here that hunt our units (swarmers, raiders, gunships,
   * cruisers, a brood's swarm): if the sector is razed, or
   * its defence falls short, these roam to the nearest defended sector.
   */
  roam: number;
}

/**
 * The radar's rule of thumb, measured in the battle simulation: a sector's
 * cities hold when what is over it can burn the incoming hull in about this
 * many seconds. A third more firepower keeps most of the satellites alive too;
 * much less and the sector is razed. The hunters of a sector that is razed or
 * falls short roam to the nearest defended one (state.ts spillover).
 */
export const HOLD_SECONDS = 4;
/** Swarmers a brood carrier pours out before it is usually killed. */
export const BROOD_SWARM = 10;

/** Hull one alien of a kind brings to a sector, before toughness. */
export const hullOf = (k: AlienKind) => ALIEN[k].hp + (k === 'brood' ? BROOD_SWARM * ALIEN.swarmer.hp : 0);

/** What the radar sees of a defence wave, sector by sector, in the order it arrives. */
export function threats(p: BattlePlan): SectorThreat[] {
  const by = new Map<SectorId, SectorThreat>();
  for (const g of p.groups) {
    let t = by.get(g.sector);
    if (!t) by.set(g.sector, (t = { sector: g.sector, at: g.at, ships: 0, hunters: 0, kinds: {}, hull: 0, need: 0, fire: 0, roam: 0 }));
    for (const k of g.ships) {
      t.ships++;
      if (isHunter(k)) t.hunters++;
      t.kinds[k] = (t.kinds[k] ?? 0) + 1;
      t.hull += hullOf(k) * p.toughness;
      if (isStripper(k)) t.fire += ALIEN[k].dmg * ALIEN[k].rate;
      if (ALIEN[k].goes === 'units' || ALIEN[k].goes === 'both' || k === 'brood') t.roam += hullOf(k) * p.toughness;
    }
  }
  for (const t of by.values()) {
    t.hull = Math.round(t.hull);
    t.need = Math.round(t.hull / HOLD_SECONDS);
    t.fire = Math.round(t.fire);
    t.roam = Math.round(t.roam);
  }
  return [...by.values()];
}

/** What a scout sees of an assault before the fleet goes: where the targets stand, where the fleet comes in. */
export function assaultIntel(p: BattlePlan): string {
  const sh = (x: SectorId) => SECTOR_DEFS[x].short;
  const ships = p.groups.reduce((a, g) => a + g.ships.length, 0);
  const core = p.core ? ` · ${p.core === 'mother' ? 'MOTHERSHIP' : 'STATION'} CORE OVER ${sh(p.coreSector)}` : '';
  return `${p.spires.length} SPIRES OVER ${p.spires.map(sh).join(', ')}${core} · ${ships} DEFENDERS IN ${p.groups.length} GROUPS · THE FLEET ARRIVES OVER ${sh((p.coreSector + 4) % SECTORS)} AND CLOSES ON THE NEAREST TARGET (OR SEND IT WHERE YOU WANT)`;
}

/**
 * How big waves on Earth are now (1 = full size): the Moon and Mars stage
 * every raid, and each assault stage won against them breaks part of it.
 * Freeing either one in full cuts FRONT_RELIEF; each stage won counts its share.
 */
export function frontScale(s: Save): number {
  const part = (id: 'moon' | 'mars') => (s.worlds[id].human ? 1 : s.worlds[id].progress / world(id).stages);
  return 1 - FRONT_RELIEF * (part('moon') + part('mars'));
}

function rng(seed: number) {
  let x = (seed * 2654435761) % 4294967296;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

function fill(budget: number, tech: number, rand: () => number, bias: 'mixed' | 'heavy'): AlienKind[] {
  const pool = WAVE_KINDS.filter((k) => ALIEN[k].tech <= tech);
  const out: AlienKind[] = [];
  let left = budget;
  let guard = 0;
  while (left > 0 && guard++ < 200) {
    const fit = pool.filter((k) => ALIEN[k].points <= left);
    if (!fit.length) break;
    // Heavier ships more likely as their tech matures.
    const weights = fit.map((k) => (bias === 'heavy' ? ALIEN[k].points : 1) * (1 + Math.min(1, (tech - ALIEN[k].tech) / 6)));
    let r = rand() * weights.reduce((a, b) => a + b, 0);
    let pick = fit[0];
    for (let i = 0; i < fit.length; i++) if ((r -= weights[i]) <= 0) {
      pick = fit[i];
      break;
    }
    out.push(pick);
    left -= ALIEN[pick].points;
  }
  return out;
}

export function planBattle(s: Save, m: Mission): BattlePlan {
  const rand = rng(s.wave * 97 + m.stage * 13 + m.world.length * 7 + 1);
  const t = s.alienTech;
  const size = DIFFICULTY[s.difficulty].waveSize;
  const toughness = 1 + t * 0.03;
  if (m.kind === 'defend') {
    // The first waves are a gentle start: small, slow to come, from two sides.
    const ease = EASE[s.wave] ?? 1;
    const budget = Math.round((22 + s.wave * 6 + t * 2) * size * ease * frontScale(s));
    const nGroups = groupsIn(s.wave);
    const lead = s.wave < EASE.length ? 20 : 8;
    const groups: Group[] = [];
    const sectors = waveSectors(s.wave);
    for (let i = 0; i < nGroups; i++) {
      groups.push({
        at: lead + (i * 100) / Math.max(1, nGroups - 1) + rand() * 6,
        sector: sectors[i % SECTORS],
        tilt: (rand() - 0.5) * 0.8,
        ships: fill(Math.round(budget / nGroups), t, rand, 'mixed'),
      });
    }
    return {
      title: s.raid ? 'EARTH UNDER ATTACK' : `WAVE ${s.wave + 1}`,
      subtitle: s.wave === 0 ? 'THEY ARE HERE' : 'DEFEND EARTH',
      mission: m, groups, spires: [], core: null, coreSector: 0, toughness, coreScale: 1, limit: 190,
    };
  }
  const w = world(m.world);
  const last = m.stage === w.stages - 1;
  const budget = Math.round((18 + w.reach * 10 + t * 2) * size * (m.world === 'moon' ? MOON_GARRISON : 1));
  const groups: Group[] = [];
  for (let i = 0; i < 3 + w.reach; i++) {
    groups.push({ at: 10 + i * 32, sector: Math.floor(rand() * SECTORS), tilt: (rand() - 0.5) * 0.8, ships: fill(Math.round(budget / 3), t + 2, rand, 'heavy') });
  }
  const spires = shuffle([...Array(SECTORS).keys()], rand).slice(0, Math.min(SECTORS, 2 + w.reach + m.stage));
  return {
    title: `ASSAULT ${w.name}`,
    subtitle: last ? (m.world === 'mothership' ? 'DESTROY THE MOTHERSHIP' : 'DESTROY THE STATION CORE') : `STAGE ${m.stage + 1} OF ${w.stages}: DESTROY THE SPIRES`,
    mission: m, groups, spires,
    core: last ? (m.world === 'mothership' ? 'mother' : 'core') : null,
    coreSector: spires[0] ?? 0,
    toughness: toughness * (1 + w.reach * 0.12) * (m.world === 'mothership' && s.worlds.pluto.station ? 0.8 : 1),
    coreScale: m.world === 'moon' ? MOON_CORE : 1,
    limit: 240,
  };
}

/**
 * The order of sectors a defence wave comes over. The first waves keep
 * one foot in the last wave's sectors: one sector it hit comes back (so
 * what is there is worth upgrading), the next is new (worth covering).
 */
export function waveSectors(wave: number): SectorId[] {
  const order = shuffle([...Array(SECTORS).keys()], rng(wave * 131 + 7));
  if (wave < 1 || wave >= EASE.length) return order;
  const before = waveSectors(wave - 1).slice(0, groupsIn(wave - 1));
  const again = before[wave % before.length];
  const fresh = order.filter((x) => !before.includes(x));
  return [again, ...fresh, ...before.filter((x) => x !== again)];
}

/** How many groups a defence wave sends. */
const groupsIn = (wave: number) => Math.min(6, 2 + Math.floor(wave / 3));

function shuffle<T>(a: T[], rand: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

import { BROOD_SWARM, HOLD_SECONDS, frontScale, type BattlePlan, type SectorThreat } from './waves';
import { CITIES_TO_LOSE, CITY_FALL_CAP, CITY_REPAIR, LIBERATED_CITY_HP, SALVAGE, MOBILISATION, MOBILISATION_CAP, DAYS_PER_WAVE, RADAR_COST, DEFENCE_WAVES, MOVE_FUEL, DIFFICULTY, HISCORE_KEY, SAVE_KEY, type Difficulty } from './config';
import { CITIES, CITY_HP, SECTORS, type SectorId } from './sectors';
import { FIELDS, TIER_COST, field, type FieldId } from './tech';
import { ALIEN, HUMAN, SLOTS, type AlienKind, type HumanKind } from './units';
import { WORLDS, world, type WorldId } from './worlds';

/** One of our units: a satellite or platform in Earth orbit, or a fleet ship. */
export interface Unit {
  id: number;
  kind: HumanKind;
  sector: SectorId;
  /** Satellites and platforms: their place in the sector's layer. */
  slot: number;
  hp: number;
  /** Satellites and platforms: the sector it began this turn in, and the fuel already paid to move it this turn. */
  from?: SectorId;
  paid?: number;
}

/** One war, saved to the browser after every wave and purchase. */
export interface Save {
  v: 2;
  difficulty: Difficulty;
  /** The real date the war began. */
  start: number;
  wave: number;
  days: number;
  daysEarned: number;
  score: number;
  research: Record<FieldId, number>;
  /** Satellites and platforms round Earth. */
  orbit: Unit[];
  /** The fleet: gen-3 ships, parked over a sector of Earth between battles. */
  fleet: Unit[];
  /** Each city's health, in CITIES order; 0 is fallen. */
  cities: number[];
  worlds: Record<WorldId, { human: boolean; progress: number; station: boolean }>;
  alienTech: number;
  /** The aliens are coming for Earth next: it must be defended. */
  raid: boolean;
  nextId: number;
  news: string[];
  over: 'won' | 'lost' | null;
  /** The tutorial's step; -1 when finished or skipped. Missing on older saves. */
  tut?: number;
}

export type Mission = { kind: 'defend'; world: 'earth'; stage: 0 } | { kind: 'assault'; world: WorldId; stage: number };
export const DEFEND: Mission = { kind: 'defend', world: 'earth', stage: 0 };

export function newGame(difficulty: Difficulty): Save {
  const worlds = {} as Save['worlds'];
  for (const w of WORLDS) worlds[w.id] = { human: w.id === 'earth', progress: 0, station: false };
  const s: Save = {
    v: 2, difficulty, start: Date.now(), wave: 0, days: DIFFICULTY[difficulty].startDays, daysEarned: 0, score: 0,
    research: { orbital: 0, platforms: 0, fleet: 0, propulsion: 0, industry: 0, intel: 0 },
    orbit: [], fleet: [], cities: CITIES.map(() => CITY_HP), worlds, alienTech: 0, raid: false, nextId: 1,
    news: ['THEY CAME FROM BEYOND NEPTUNE. THE MOON AND MARS ARE THEIRS.', 'DEPLOY SATELLITES BEFORE THE FIRST WAVE ARRIVES.'],
    over: null,
    tut: 0,
  };
  return s;
}

export function store(s: Save): void {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* private mode: play on unsaved */ }
  hiScore(s.score);
}

export function load(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const s = raw ? (JSON.parse(raw) as Save) : null;
    return s && s.v === 2 && !s.over ? s : null;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* none */ }
}

export function hiScore(score = 0): number {
  let hi = 0;
  try { hi = Number(localStorage.getItem(HISCORE_KEY)) || 0; } catch { /* none */ }
  if (score > hi) {
    hi = score;
    try { localStorage.setItem(HISCORE_KEY, String(hi)); } catch { /* none */ }
  }
  return hi;
}

export const dateOf = (s: Save): number => s.start + s.wave * DAYS_PER_WAVE * 86_400_000;
export const citiesLost = (s: Save) => s.cities.filter((h) => h <= 0).length;
export const citiesLeft = (s: Save) => s.cities.length - citiesLost(s);
/** Cities that can still fall before the war is lost (0: the next one ends it). */
export const citiesToSpare = (s: Save) => Math.max(0, CITIES_TO_LOSE - 1 - citiesLost(s));
const station = (s: Save, w: WorldId) => s.worlds[w].human && s.worlds[w].station;

// ------------------------------------------------------------- research

export function researchCost(s: Save, f: FieldId): number | null {
  const t = s.research[f];
  if (t >= 5) return null;
  const base = f === 'intel' && t === 0 ? RADAR_COST : TIER_COST[t];
  return Math.round(base * (station(s, 'venus') ? 0.85 : 1));
}

/** Why a field can't be researched now (null: it can). */
export function researchLock(s: Save, f: FieldId): string | null {
  const def = field(f);
  if (s.research[f] >= 5) return 'COMPLETE';
  if (def.after && s.research[def.after[0]] < def.after[1]) {
    const need = field(def.after[0]);
    return `NEEDS ${need.tiers[def.after[1] - 1].name}`;
  }
  return null;
}

export function buyResearch(s: Save, f: FieldId): boolean {
  const c = researchCost(s, f);
  if (c === null || researchLock(s, f) || s.days < c) return false;
  s.days -= c;
  s.research[f]++;
  s.news.unshift(`RESEARCH COMPLETE: ${FIELDS.find((x) => x.id === f)!.tiers[s.research[f] - 1].name}`);
  return true;
}

// ---------------------------------------------------------------- units

export const unlocked = (s: Save, k: HumanKind) => {
  const n = HUMAN[k].needs;
  return !n || s.research[n[0]] >= n[1];
};

export function unitCost(s: Save, k: HumanKind): number {
  const d = HUMAN[k];
  let c = d.cost * (s.research.industry >= 2 ? 0.85 : 1);
  if (d.layer === 'fleet' && station(s, 'moon')) c *= 0.85;
  return Math.round(c);
}

/** A free place in a sector's layer, or -1. */
export function freeSlot(s: Save, k: HumanKind, sector: SectorId): number {
  const layer = HUMAN[k].layer;
  if (layer === 'fleet') return 0;
  const taken = new Set(s.orbit.filter((u) => u.sector === sector && HUMAN[u.kind].layer === layer).map((u) => u.slot));
  for (let i = 0; i < SLOTS[layer]; i++) if (!taken.has(i)) return i;
  return -1;
}

/** Why a unit can't be deployed into a sector now (null: it can). */
export function deployLock(s: Save, k: HumanKind, sector: SectorId): string | null {
  if (!unlocked(s, k)) return 'LOCKED';
  if (freeSlot(s, k, sector) < 0) return HUMAN[k].layer === 'low' ? 'LOW ORBIT FULL' : 'HIGH ORBIT FULL';
  if (s.days < unitCost(s, k)) return 'NOT ENOUGH DAYS';
  return null;
}

/** Pay for a unit and add it to the save; the battle (if one is on) shows it arriving. */
export function deploy(s: Save, k: HumanKind, sector: SectorId): Unit | null {
  if (deployLock(s, k, sector)) return null;
  s.days -= unitCost(s, k);
  const u: Unit = { id: s.nextId++, kind: k, sector, slot: freeSlot(s, k, sector), hp: maxHp(s, k) };
  (HUMAN[k].layer === 'fleet' ? s.fleet : s.orbit).push(u);
  return u;
}

/**
 * Refits: research upgrades what is already up there. A unit can be
 * rebuilt in place as a newer kind of the same layer and generation
 * (or a later one), keeping its slot; three quarters of what it cost
 * counts toward the new one, and it comes back at full strength.
 */
export function refitOptions(s: Save, u: Unit): HumanKind[] {
  const from = HUMAN[u.kind];
  return (Object.keys(HUMAN) as HumanKind[]).filter((k) => {
    const d = HUMAN[k];
    return k !== u.kind && d.layer === from.layer && d.gen >= from.gen && d.cost > from.cost && unlocked(s, k);
  });
}

/**
 * The upgrade ▲ does in one click: the next step up, which is the
 * cheapest armed kind of the same generation (a Kinetic Sat becomes a
 * Laser Sat, a Frigate an Ion Frigate), else the cheapest option.
 */
export function bestRefit(s: Save, u: Unit): HumanKind | null {
  const opts = refitOptions(s, u).sort((a, b) => HUMAN[a].cost - HUMAN[b].cost);
  const gen = HUMAN[u.kind].gen;
  return opts.find((k) => HUMAN[k].gen === gen && HUMAN[k].weapon !== 'none') ?? opts[0] ?? null;
}

export function refitCost(s: Save, u: Unit, to: HumanKind): number {
  const full = unitCost(s, to);
  return Math.max(Math.round(full * 0.2), full - Math.round(unitCost(s, u.kind) * 0.75));
}

/** Refit a unit in place; returns it, changed, or null if it can't be. */
export function refit(s: Save, id: number, to: HumanKind): Unit | null {
  const u = [...s.orbit, ...s.fleet].find((x) => x.id === id);
  if (!u || !refitOptions(s, u).includes(to)) return null;
  const cost = refitCost(s, u, to);
  if (s.days < cost) return null;
  s.days -= cost;
  u.kind = to;
  u.hp = maxHp(s, to);
  return u;
}

/** Units anywhere that a newly researched kind could upgrade. */
export function refitCandidates(s: Save, to: HumanKind): Unit[] {
  return [...s.orbit, ...s.fleet].filter((u) => refitOptions(s, u).includes(to));
}

/**
 * Sectors apart, the way a satellite flies: a step east or west along its
 * hemisphere, or across the equator. Neighbours are 1 apart; the far side of the world is 3.
 */
export function sectorSteps(a: SectorId, b: SectorId): number {
  const d = Math.abs((a % 4) - (b % 4));
  return Math.min(d, 4 - d) + (a < 4 === b < 4 ? 0 : 1);
}

/**
 * Fuel to move a satellite or platform this turn: free to a neighbouring
 * sector of where it began the turn, then MOVE_FUEL of its cost for every
 * sector farther. Paid once per turn per unit, measured from where it began.
 */
export function moveCost(s: Save, id: number, to: SectorId): number {
  const u = s.orbit.find((x) => x.id === id);
  if (!u) return 0;
  const steps = sectorSteps(u.from ?? u.sector, to);
  const fuel = Math.round(unitCost(s, u.kind) * MOVE_FUEL * Math.max(0, steps - 1));
  return Math.max(0, fuel - (u.paid ?? 0));
}

/** Why a satellite or platform can't move to a sector (null: it can). */
export function moveLock(s: Save, id: number, to: SectorId): string | null {
  const u = s.orbit.find((x) => x.id === id);
  if (!u) return 'NOT IN ORBIT';
  if (u.sector === to) return 'ALREADY THERE';
  if (freeSlot(s, u.kind, to) < 0) return HUMAN[u.kind].layer === 'low' ? 'LOW ORBIT FULL' : 'HIGH ORBIT FULL';
  const c = moveCost(s, id, to);
  if (s.days < c) return `FUEL: NEEDS ${c} DAYS`;
  return null;
}

/** Move a satellite or platform to another sector's orbit, paying its fuel (see moveCost). */
export function moveUnit(s: Save, id: number, to: SectorId): Unit | null {
  if (moveLock(s, id, to)) return null;
  const u = s.orbit.find((x) => x.id === id)!;
  const c = moveCost(s, id, to);
  s.days -= c;
  u.from ??= u.sector;
  u.paid = (u.paid ?? 0) + c;
  u.slot = freeSlot(s, u.kind, to);
  u.sector = to;
  return u;
}

/** Take a unit out of service for half its cost back. */
export function scrap(s: Save, id: number): void {
  for (const list of [s.orbit, s.fleet]) {
    const i = list.findIndex((u) => u.id === id);
    if (i >= 0) {
      s.days += Math.round(unitCost(s, list[i].kind) * 0.5 * (list[i].hp / maxHp(s, list[i].kind)));
      list.splice(i, 1);
    }
  }
}

/** Satellites and platforms in a sector's orbit. */
export const defenceIn = (s: Save, sector: SectorId): number => s.orbit.filter((u) => u.sector === sector).length;

/**
 * Damage a second our units bring to a sector's fight: its satellites and
 * platforms, and fleet ships holding over it. The radar sets this against
 * each forecast sector's need (see waves.ts HOLD_SECONDS).
 */
export function firepowerIn(s: Save, sector: SectorId): number {
  const m = mods(s);
  let n = 0;
  for (const u of [...s.orbit, ...s.fleet]) {
    if (u.sector !== sector) continue;
    const d = HUMAN[u.kind];
    n += d.dmg * d.rate * m.dmg(u.kind) * m.rate(u.kind) * m.vsAlien;
  }
  return Math.round(n);
}

/**
 * What the hunters over a sector will do to its satellites: the hit points
 * of its low-orbit satellites, and the seconds the hunters' fire would take
 * to strip them. A battle station there draws that fire onto its armour
 * instead (the hunters go for it first), so the satellites live to the next wave.
 */
export function hunterRisk(s: Save, sector: SectorId, fire: number): { ring: boolean; satHp: number; life: number | null } {
  const here = s.orbit.filter((u) => u.sector === sector);
  const ring = here.some((u) => u.kind === 'station');
  const satHp = here.filter((u) => HUMAN[u.kind].layer === 'low').reduce((a, u) => a + maxHp(s, u.kind), 0);
  return { ring, satHp, life: fire > 0 && satHp > 0 ? Math.round(satHp / fire) : null };
}

/**
 * The attackers that will roam into a sector. When a forecast sector is razed
 * already, or what is over it falls short of its 'to hold' figure, the ships
 * there that hunt units (in the share it falls short by) leave it and go for
 * the nearest defended sector, stripping its satellites while its own wave
 * comes in. A battle station only draws the hunters of its own sector, not
 * roamers. This is what each forecast sector must hold on top of its own.
 */
export interface Spill {
  /** Sectors the roamers come from. */
  from: SectorId[];
  /** Hull roaming in, and the damage a second it adds to 'to hold'. */
  hull: number;
  need: number;
}

export function spillover(s: Save, ts: SectorThreat[]): Map<SectorId, Spill> {
  const out = new Map<SectorId, Spill>();
  const defended = [...new Set([...s.orbit, ...s.fleet].map((u) => u.sector))];
  for (const t of ts) {
    if (!t.roam) continue;
    const short = 1 - Math.min(1, firepowerIn(s, t.sector) / Math.max(1, t.need));
    if (short <= 0) continue;
    const near = defended.filter((x) => x !== t.sector);
    if (!near.length) continue;
    const d = Math.min(...near.map((x) => sectorSteps(t.sector, x)));
    const to = near.filter((x) => sectorSteps(t.sector, x) === d);
    for (const x of to) {
      const sp = out.get(x) ?? { from: [], hull: 0, need: 0 };
      sp.from.push(t.sector);
      sp.hull += (t.roam * short) / to.length;
      out.set(x, sp);
    }
  }
  for (const sp of out.values()) {
    sp.hull = Math.round(sp.hull);
    sp.need = Math.round(sp.hull / HOLD_SECONDS);
  }
  return out;
}

// -------------------------------------------------------- unit numbers

export function maxHp(s: Save, k: HumanKind): number {
  const d = HUMAN[k];
  return Math.round(d.hp * (d.gen === 1 && s.research.orbital >= 4 ? 1.5 : 1));
}

export interface Mods {
  rate: (k: HumanKind) => number;
  dmg: (k: HumanKind) => number;
  /** Extra damage to all aliens. */
  vsAlien: number;
  /** Extra damage to station and mothership cores. */
  vsCore: number;
  /** Seconds from ordering a unit to it arriving in orbit. */
  deployTime: number;
}

export function mods(s: Save): Mods {
  return {
    rate: (k) => (HUMAN[k].gen === 1 && s.research.orbital >= 5 ? 1.3 : 1),
    dmg: (k) => (HUMAN[k].gen === 2 && s.research.platforms >= 5 ? 1.4 : 1) * (station(s, 'mercury') ? 1.1 : 1),
    vsAlien: s.research.intel >= 3 ? 1.2 : 1,
    vsCore: s.research.intel >= 5 ? 1.5 : 1,
    deployTime: s.research.industry >= 3 ? 2 : 4,
  };
}

// -------------------------------------------------------------- missions

/** Worlds a fleet can be sent against now. */
export function targets(s: Save): Mission[] {
  if (s.raid || s.wave < DEFENCE_WAVES) return [];
  const out: Mission[] = [];
  for (const w of WORLDS) {
    if (w.id === 'earth' || s.worlds[w.id].human) continue;
    if (s.research.propulsion < w.reach) continue;
    if (w.after && !s.worlds[w.after].human) continue;
    out.push({ kind: 'assault', world: w.id, stage: s.worlds[w.id].progress });
  }
  return out;
}

export function lockedBecause(s: Save, id: WorldId): string | null {
  const w = world(id);
  if (id === 'earth' || s.worlds[id].human) return null;
  if (s.wave < DEFENCE_WAVES) return `HOLD EARTH ${DEFENCE_WAVES - s.wave} MORE WAVE${DEFENCE_WAVES - s.wave === 1 ? '' : 'S'}`;
  if (s.research.propulsion < w.reach) return `NEEDS ${FIELDS[3].tiers[w.reach - 1].name}`;
  if (w.after && !s.worlds[w.after].human) return `FREE ${world(w.after).name} FIRST`;
  if (!s.fleet.length) return s.research.fleet ? 'BUILD A WARSHIP FIRST (AN INTERCEPTOR WING OR FRIGATE, IN ANY SECTOR)' : 'BUILD A WARSHIP FIRST (RESEARCH GEN 3: FLEET, SHIPYARDS)';
  if (s.raid) return 'EARTH IS UNDER THREAT: DEFEND FIRST';
  return null;
}

export interface BattleResult {
  /** Assaults: the target was destroyed. Defences: always true. */
  won: boolean;
  killDays: number;
  points: number;
  kills: number;
  citiesFallen: string[];
  unitsLost: number;
  /** Days our lost units cost (what they would cost to build now). */
  lostValue: number;
}

export interface Debrief {
  lines: [string, number][];
  total: number;
  news: string[];
}

export function income(s: Save): number {
  let n = 0;
  for (const w of WORLDS) if (w.id !== 'earth' && w.id !== 'mothership' && s.worlds[w.id].human) n += 12;
  if (station(s, 'mars')) n += 25;
  if (station(s, 'ceres')) n += 20;
  if (station(s, 'titan')) n += 15;
  return n;
}

/** Extra mission pay for a defence wave: Earth's war economy grows with every wave held. */
export const mobilisation = (s: Save): number => Math.min(s.wave, MOBILISATION_CAP) * MOBILISATION;

export function incomeMult(s: Save): number {
  const i = s.research.industry;
  return (1 + (i >= 1 ? 0.15 : 0) + (i >= 4 ? 0.25 : 0) + (i >= 5 ? 0.3 : 0)) * DIFFICULTY[s.difficulty].income;
}

/** Book a battle: days, the calendar, the war, the aliens' growth, raids. */
export function finishBattle(s: Save, m: Mission, r: BattleResult): Debrief {
  const news: string[] = [];
  const w = world(m.world);
  const last = m.kind === 'assault' && m.stage === w.stages - 1;
  // A lost assault earns no mission pay and no mobilisation: only what it killed.
  const failed = m.kind === 'assault' && !r.won;
  const base = m.kind === 'defend' ? 40 : failed ? 0 : last ? 100 : 60;
  const lines: [string, number][] = [[failed ? 'MISSION PAY (ASSAULT LOST)' : 'MISSION PAY', base], [`ALIENS DESTROYED: ${r.kills}`, Math.round(r.killDays)]];
  if (m.kind === 'defend') lines.push([`CITIES STANDING: ${citiesLeft(s)}`, citiesLeft(s) * 2]);
  const mob = failed ? 0 : mobilisation(s);
  // Earth's war economy runs on whether the fleet is out or the orbit is fighting.
  if (mob) lines.push([`EARTH MOBILISED (WAVE ${s.wave + 1})`, mob]);
  // Wrecks are hauled in and rebuilt: half of what was lost comes back, from
  // over Earth always, from an assault only when the field was won.
  const salvage = m.kind === 'defend' || r.won ? Math.round((r.lostValue ?? 0) * SALVAGE) : 0;
  if (salvage) lines.push([`SALVAGE: ${r.unitsLost} WRECK${r.unitsLost > 1 ? 'S' : ''} RECOVERED`, salvage]);
  if (m.kind === 'assault' && r.won) lines.push(['TARGET DESTROYED', 50]);
  const inc = income(s);
  if (inc) lines.push(['FROM FREED WORLDS', inc]);
  const raw = lines.reduce((a, [, n]) => a + n, 0);
  const mult = incomeMult(s);
  const total = Math.round(raw * mult);
  if (mult !== 1) lines.push([`MULTIPLIER x${mult.toFixed(2)}`, total - raw]);
  s.days += total;
  s.daysEarned += total;
  s.score += r.points;
  s.wave++;

  for (const c of r.citiesFallen) news.push(`${c} HAS FALLEN`);
  if (m.kind === 'defend' && r.citiesFallen.length >= CITY_FALL_CAP) news.push(`CIVIL DEFENCE: AFTER ${CITY_FALL_CAP} CITIES FELL THE REST DUG IN. NO WAVE CAN TAKE MORE THAN ${CITY_FALL_CAP}`);
  if (r.unitsLost) news.push(`${r.unitsLost} UNIT${r.unitsLost > 1 ? 'S' : ''} LOST IN BATTLE`);
  if (m.kind === 'defend') {
    if (s.raid) s.raid = false;
    if (!r.citiesFallen.length) news.push('EARTH HELD. NOT ONE CITY LOST.');
  } else {
    const st = s.worlds[m.world];
    if (r.won) {
      st.progress++;
      // Every stage won drives them back: survivors return and a fallen city is rebuilt.
      const i = s.cities.findIndex((h) => h <= 0);
      if (i >= 0) {
        s.cities[i] = LIBERATED_CITY_HP;
        news.push(`SURVIVORS RETURN: ${CITIES[i].name} IS REBUILT`);
      }
      if (st.progress >= w.stages) {
        st.human = true;
        if (m.world === 'mothership') {
          s.over = 'won';
          news.push('THE MOTHERSHIP IS DESTROYED. THE WAR IS OVER.');
        } else {
          news.push(`${w.name} IS FREE`);
          s.alienTech += 2;
        }
      } else news.push(`${w.name}: STAGE ${st.progress} OF ${w.stages} WON`);
      if (m.world === 'moon' || m.world === 'mars') news.push(`THEIR STAGING IS SHAKEN: WAVES ON EARTH ARE NOW ${Math.round(frontScale(s) * 100)}% OF FULL SIZE`);
    } else {
      news.push(`THE FLEET FELL BACK FROM ${w.name}`);
      // A beaten fleet invites a counterstroke: the next turn is a raid on Earth.
      if (!s.over) {
        s.raid = true;
        news.push('THEY PRESS THE ADVANTAGE: A WAVE IS HEADING FOR EARTH. DEFEND IT NEXT.');
      }
    }
  }
  // Survivors are repaired between battles, and standing cities rebuild.
  for (const u of [...s.orbit, ...s.fleet]) {
    u.hp = maxHp(s, u.kind);
    // A new turn: every satellite's fuel is measured from where it now sits.
    delete u.from;
    delete u.paid;
  }
  if (s.cities.some((h) => h > 0 && h < CITY_HP)) {
    s.cities = s.cities.map((h) => (h > 0 ? Math.min(CITY_HP, h + CITY_REPAIR) : 0));
    news.push(`STANDING CITIES REBUILT: +${CITY_REPAIR} HEALTH EACH`);
  }

  const before = s.alienTech;
  let pace = DIFFICULTY[s.difficulty].alienPace;
  if (s.research.intel >= 4) pace *= 0.7;
  if (station(s, 'triton')) pace *= 0.85;
  s.alienTech += pace;
  for (const [lvl, text] of ALIEN_NEWS) if (before < lvl && s.alienTech >= lvl) news.push(text);

  // Once the offensive starts, every fourth wave they come for Earth.
  if (!s.over && !s.raid && s.wave > DEFENCE_WAVES && (s.wave - DEFENCE_WAVES) % 3 === 0 && targets({ ...s, raid: false }).length) {
    s.raid = true;
    news.push('WARNING: A WAVE IS HEADING FOR EARTH. DEFEND IT NEXT.');
  }
  if (s.wave === DEFENCE_WAVES) news.push('ONE YEAR HELD. RESEARCH THE FLEET AND PROPULSION TO STRIKE BACK.');
  if (citiesLost(s) >= CITIES_TO_LOSE) {
    s.over = 'lost';
    news.push('HALF OF HUMANITY IS GONE. EARTH HAS FALLEN.');
  }
  s.news.unshift(...news.slice().reverse());
  s.news = s.news.slice(0, 40);
  return { lines, total, news };
}

const ALIEN_NEWS: [number, string][] = [
  [4, 'ALIEN TECH: RAIDERS. THEY HIT SATELLITES AND CITIES'],
  [5, 'SCOUTS: GUNSHIPS ARE BEING BUILT, DUE IN A FEW WAVES. THEY STRIP SATELLITES; A BATTLE STATION DRAWS THEIR FIRE'],
  [8, 'ALIEN TECH: GUNSHIPS. HEAVY GUNS AGAINST OUR ORBIT: BATTLE STATIONS DRAW THEIR FIRE'],
  [12, 'ALIEN TECH: BROOD CARRIERS THAT SPAWN SWARMERS'],
  [18, 'ALIEN TECH: CRUISERS. THEIR THIRD GENERATION, DRAWN BY BATTLE STATIONS TOO'],
  [24, 'ALIEN TECH: SIEGE SHIPS. THEY SHELL CITIES FROM AFAR'],
];

/** For the HUD: how many sectors exist. */
export const SECTOR_COUNT = SECTORS;

// ------------------------------------------------------- the strike forecast

/**
 * The scouts' read of an assault against the fleet as it stands, measured in
 * the battle simulation. The garrison's fire takes our ships one by one, the
 * fastest first (they close first); each deals its damage for as long as it
 * lives. `odds` is that damage over the hull in the way (the spires and core,
 * the swarmers the core launches, and the defenders that arrive before they
 * fall), scaled so that 1 is about even: from STRIKE_SURE the fleet should
 * take the stage, under STRIKE_CLOSE it is wiped out.
 */
export interface StrikeOdds {
  /** The fleet's damage a second and hull. */
  dps: number;
  hp: number;
  /** The hull in the way, and the damage a second it returns. */
  hull: number;
  fire: number;
  odds: number;
}

export const STRIKE_SURE = 1.4;
export const STRIKE_CLOSE = 0.8;
/** What the scale of `odds` is: in the simulation a fleet takes a stage when its damage dealt reaches about this share of the hull in the way. */
const STRIKE_EVEN = 0.2;

export function strikeOdds(s: Save, p: BattlePlan, extra: HumanKind[] = []): StrikeOdds {
  const m = mods(s);
  const ships = [...s.fleet.map((u) => u.kind), ...extra]
    .map((k) => ({ k, dps: HUMAN[k].dmg * HUMAN[k].rate * m.dmg(k) * m.rate(k) * m.vsAlien, hp: maxHp(s, k) }))
    .sort((a, b) => HUMAN[b.k].speed - HUMAN[a.k].speed || a.hp - b.hp);
  const dps = ships.reduce((a, x) => a + x.dps, 0);
  const hp = ships.reduce((a, x) => a + x.hp, 0);
  const hullOf = (k: AlienKind) => ALIEN[k].hp * p.toughness * (k === 'core' ? p.coreScale : 1) / (k === 'core' || k === 'mother' ? m.vsCore : 1);
  const fireOf = (k: AlienKind) => ALIEN[k].dmg * ALIEN[k].rate;
  // The fixed defences: the spires and core the fleet must destroy, and the swarmers the core launches.
  let objective = 0;
  let fixedFire = 0;
  for (const _ of p.spires) {
    objective += hullOf('turret');
    fixedFire += fireOf('turret');
  }
  if (p.core) {
    objective += hullOf(p.core) + hullOf('swarmer') * 6;
    fixedFire += fireOf(p.core) + fireOf('swarmer') * 6;
  }
  // The defenders come in groups through the fight: only those that arrive before the targets fall count.
  let hull = objective;
  let fire = fixedFire;
  for (let pass = 0; pass < 4; pass++) {
    const t = dps > 0 ? hull / dps : Infinity;
    hull = objective;
    fire = fixedFire;
    for (const g of p.groups) {
      if (g.at > t) continue;
      for (const k of g.ships) {
        hull += hullOf(k) + (k === 'brood' ? hullOf('swarmer') * BROOD_SWARM : 0);
        fire += fireOf(k) + (k === 'brood' ? fireOf('swarmer') * BROOD_SWARM : 0);
      }
    }
  }
  let alive = 0;
  let dealt = 0;
  for (const x of ships) {
    alive += x.hp;
    dealt += (x.dps * alive) / Math.max(1, fire);
  }
  return { dps: Math.round(dps), hp: Math.round(hp), hull: Math.round(hull), fire: Math.round(fire), odds: dealt / Math.max(1, hull) / STRIKE_EVEN };
}

/** The warship the scouts size a strike in: the heaviest line ship researched. */
export function lineShip(s: Save): HumanKind | null {
  return (['destroyer', 'ion', 'frigate', 'wing'] as HumanKind[]).find((k) => unlocked(s, k)) ?? null;
}

/** How many more of the line ship the fleet wants to be sure of a stage (0: it already is; null: no warship researched, or more than 30). */
export function strikeShort(s: Save, p: BattlePlan): number | null {
  const k = lineShip(s);
  if (!k) return null;
  for (let n = 0; n <= 30; n++) if (strikeOdds(s, p, Array(n).fill(k)).odds >= STRIKE_SURE) return n;
  return null;
}

/** The scouts' verdict, in a line. */
export function strikeText(s: Save, p: BattlePlan): string {
  const o = strikeOdds(s, p);
  const k = lineShip(s);
  const n = strikeShort(s, p);
  const verdict = !s.fleet.length ? 'NO FLEET YET' : o.odds >= STRIKE_SURE ? 'SHOULD WIN' : o.odds >= STRIKE_CLOSE ? 'CLOSE: A COIN TOSS' : 'SHORT: THE FLEET WOULD BE LOST';
  const want = !k ? 'RESEARCH GEN 3: FLEET FOR WARSHIPS'
    : n === null ? `MORE THAN 30 MORE ${HUMAN[k].name}S: BETTER WARSHIPS NEEDED`
    : n === 0 ? 'ENOUGH' : `TO BE SURE: ${n} MORE ${HUMAN[k].name}${n > 1 ? 'S' : ''} (${n * unitCost(s, k)} DAYS)`;
  return `ODDS ${o.odds.toFixed(1)} (1 = EVEN): ${verdict} · YOUR FLEET ${o.dps} DMG/S, ${o.hp} HULL VS ${o.hull} HULL IN THE WAY FIRING ${o.fire} DMG/S · ${want}`;
}

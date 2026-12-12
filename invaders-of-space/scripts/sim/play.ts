/**
 * Earth Invaders without the screen: the real rules and the real battle
 * simulation, driven from the command line, for playtests. A war is a file;
 * each call reads it, does what it is told, and writes it back.
 *
 *   npx tsx scripts/sim/play.ts new   <game> [normal|hard] [seed]
 *   npx tsx scripts/sim/play.ts status <game>
 *   npx tsx scripts/sim/play.ts act   <game> "<cmd>; <cmd>; ..."
 *   npx tsx scripts/sim/play.ts rate  <game> key=value ...
 *   npx tsx scripts/sim/play.ts help
 *
 * Commands for `act` (sectors are A1..D2 or 0..7; units are by id, see status):
 *   research <field>              orbital platforms fleet propulsion industry intel
 *   deploy <kind> <sector> [n]    e.g. deploy ksat B1 2
 *   upgrade <unitId>              the one-click ▲ upgrade
 *   upgradeall <sector>           every unit in a sector that ▲ can upgrade
 *   move <unitId> <sector>        a satellite or platform to another sector (free to a
 *                                 neighbour of where it began the turn, else fuel)
 *   scrap <unitId>                half its cost back
 *   fleet <sector>                all warships to hold over a sector
 *   wave [@<sec> <cmd> ...]       fight the next defence wave; @60 deploy ksat B1
 *                                 runs that command 60 s into the wave
 *   assault <world> [@<sec> ...]  send the fleet to a world in reach
 *
 * Games live in $EI_GAMES (default /tmp/ei-games) as <game>.json, with the
 * save, a seeded random state (the same seed plays the same war) and a log
 * of every turn for scripts/sim/metrics.ts.
 */
import './env';

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Group, Vector3 } from 'three';

import { Battle } from '../../src/battle/sim';
import type { Theater } from '../../src/battle/theater';
import { CITIES_TO_LOSE, CITY_FALL_CAP, CITY_REPAIR, DUG_IN_HP, FRONT_RELIEF, LIBERATED_CITY_HP, DEFENCE_WAVES, MOBILISATION, MOBILISATION_CAP, MOVE_FUEL, SALVAGE, SUGGESTED_DEFENCE, formatDate, type Difficulty } from '../../src/game/config';
import { CITIES, CITY_HP, SECTOR_DEFS, SECTORS, type SectorId } from '../../src/game/sectors';
import {
  DEFEND, bestRefit, mobilisation, buyResearch, citiesLeft, citiesLost, citiesToSpare, firepowerIn, hunterRisk, dateOf, deploy, deployLock, finishBattle, lockedBecause, moveCost, moveLock, moveUnit, sectorSteps,
  newGame, refit, refitCost, researchCost, researchLock, scrap, spillover, STRIKE_CLOSE, STRIKE_SURE, strikeText, targets, unitCost, unlocked,
  type Spill,
  type BattleResult, type Mission, type Save,
} from '../../src/game/state';
import { FIELDS, type FieldId } from '../../src/game/tech';
import { ALIEN, HUMAN, HUMAN_KINDS, SLOTS, type AlienKind, type HumanKind } from '../../src/game/units';
import { assaultIntel, frontScale, planBattle, threats, type SectorThreat } from '../../src/game/waves';
import { WORLDS, world, type WorldId } from '../../src/game/worlds';

const DIR = process.env.EI_GAMES ?? '/tmp/ei-games';
/** A war that has not ended by now has stalled. */
const MAX_WAVES = 90;

// ------------------------------------------------------------ the file

interface PlanLog {
  t: 'plan';
  wave: number;
  daysBefore: number;
  daysAfter: number;
  /** Distinct things the player could have afforded to do at the start of the turn. */
  options: number;
  /** Of those, kinds of thing (deploy / research / upgrade / assault). */
  optionKinds: string[];
  actions: string[];
  /** Affordable options the player wanted but could not all buy (they spent and some remained unaffordable). */
  leftWanting: boolean;
}

interface BattleLog {
  t: 'battle';
  wave: number;
  mission: string;
  world: string;
  won: boolean;
  kills: number;
  unitsLost: number;
  citiesFallen: number;
  citiesLeft: number;
  /** Lowest share of all city health seen during the battle. */
  lowestCities: number;
  /** Lowest share of our units' total health seen during the battle. */
  lowestForces: number;
  daysEarned: number;
  alienTech: number;
  enemyKinds: string[];
  seconds: number;
  midActions: number;
}

interface Game {
  name: string;
  seed: number;
  rng: number;
  save: Save;
  log: (PlanLog | BattleLog)[];
  ratings: Record<string, string>;
  /** The turn being planned: actions so far, and what was on offer at its start. */
  pending: PlanLog | null;
  created: number;
}

const file = (name: string) => join(DIR, `${name.replace(/[^\w.-]/g, '_')}.json`);

function load(name: string): Game {
  if (!existsSync(file(name))) die(`No game "${name}". Start one: new ${name} normal`);
  return JSON.parse(readFileSync(file(name), 'utf8')) as Game;
}

function saveGame(g: Game): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(file(g.name), JSON.stringify(g));
}

function die(msg: string): never {
  console.log(`ERROR: ${msg}`);
  process.exit(1);
}

/** The battle uses Math.random: seed it from the war's own state, so a war replays the same. */
function seedRandom(g: Game): void {
  let a = g.rng >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    g.rng = a;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------ a stage that draws nothing

function stage(worldId: WorldId): Theater {
  const units = new Group();
  const th = {
    worldId,
    units,
    center: new Vector3(),
    threatened: new Set<SectorId>(),
    selected: 0,
    touched: 0,
    bars: { begin() {}, add() {}, end() {} },
    flash() {},
    burst() {},
    line() {},
    paintCities() {},
    toWorld: (v: Vector3) => v,
    toScreen: () => null,
    clearUnits() {
      for (const c of [...units.children]) units.remove(c);
    },
  };
  return th as unknown as Theater;
}

// ------------------------------------------------------------ reading the war

function sectorOf(arg: string | undefined): SectorId {
  if (arg === undefined) die('Which sector? A1..D2 or 0..7');
  const n = Number(arg);
  if (Number.isInteger(n) && n >= 0 && n < SECTORS) return n;
  const d = SECTOR_DEFS.find((x) => x.short === arg.toUpperCase());
  if (!d) die(`No sector "${arg}". Use A1 B1 C1 D1 (north) A2 B2 C2 D2 (south)`);
  return d.id;
}

const short = (sec: SectorId) => SECTOR_DEFS[sec].short;

/** Where the next defence wave comes from, as the radar shows it (empty without radar). */
function forecast(s: Save): SectorThreat[] {
  if (s.research.intel < 1) return [];
  return threats(planBattle(s, DEFEND));
}

/** One sector of the forecast: Deep Radar counts ships and hunters; Signal Analysis adds when, and the make-up. */
function threatText(s: Save, f: SectorThreat, sp: Spill | undefined): string {
  if (s.research.intel >= 2) {
    const mix = Object.entries(f.kinds).map(([k, n]) => `${n} ${k}`).join(', ');
    return `${short(f.sector)} (at ${Math.round(f.at)}s: ${mix}; ${holdText(s, f, sp)})`;
  }
  return `${short(f.sector)} (${f.ships} ships${f.hunters ? `, ${f.hunters} hunt satellites` : ''}; ${holdText(s, f, sp)})`;
}

/** The radar's verdict for a sector: the firepower it needs to hold (its own wave plus roamers from falling sectors) against what it has. */
function holdText(s: Save, f: SectorThreat, sp: Spill | undefined): string {
  const have = firepowerIn(s, f.sector);
  const need = f.need + (sp?.need ?? 0);
  const razed = !s.cities.some((h, i) => h > 0 && CITIES[i].sector === f.sector);
  const verdict = razed
    ? 'RAZED: no cities left, its attackers will hunt satellites elsewhere'
    : have >= need * 1.33 ? 'SAFE' : have >= need ? 'SHOULD HOLD, satellites at risk' : have >= need * 0.75 ? 'CLOSE: cities at risk' : 'SHORT: likely razed';
  const r = hunterRisk(s, f.sector, f.fire);
  const strip = !f.fire || razed ? ''
    : r.ring ? `; gunships fire ${f.fire} dmg/s at satellites, but your battle station here draws it`
    : `; GUNSHIPS fire ${f.fire} dmg/s at satellites: ${r.satHp ? `your ${r.satHp} hp of satellites here go in ~${r.life}s of it, so expect to lose most of them` : 'nothing here yet'} (a battle station here draws their fire)`;
  const roam = sp && !razed ? ` (${f.need} its own + ${sp.need} ROAMING IN from ${sp.from.map(short).join('/')}, which ${sp.from.length > 1 ? 'are' : 'is'} razed or short; a battle station does not draw roamers)` : '';
  return `hull ${f.hull}, to hold ~${need} dmg/s${roam}, you have ${have}: ${verdict}${strip}`;
}

/** Roamers headed for defended sectors the wave does not come over: they only cost satellites there. */
function roamElsewhere(s: Save, fc: SectorThreat[], spill: Map<SectorId, Spill>): string {
  const off = [...spill].filter(([sec]) => !fc.some((f) => f.sector === sec));
  if (!off.length) return '';
  return ` ROAMERS also head for ${off.map(([sec, sp]) => `${short(sec)} (~${sp.need} dmg/s of hunters from ${sp.from.map(short).join('/')}, you have ${firepowerIn(s, sec)}; its cities are safe, its satellites are not)`).join(', ')}.`;
}

/** Everything the player could afford to do right now, one entry per distinct choice. */
function options(s: Save): { kind: string; what: string }[] {
  const out: { kind: string; what: string }[] = [];
  for (const k of HUMAN_KINDS) {
    if (!unlocked(s, k) || s.days < unitCost(s, k)) continue;
    if (HUMAN[k].layer === 'fleet' || SECTOR_DEFS.some((d) => !deployLock(s, k, d.id))) out.push({ kind: 'deploy', what: k });
  }
  for (const f of FIELDS) {
    const c = researchCost(s, f.id);
    if (c !== null && !researchLock(s, f.id) && s.days >= c) out.push({ kind: 'research', what: f.id });
  }
  const ups = new Set<string>();
  for (const u of [...s.orbit, ...s.fleet]) {
    const to = bestRefit(s, u);
    if (to && s.days >= refitCost(s, u, to)) ups.add(`${u.kind}>${to}`);
  }
  for (const x of ups) out.push({ kind: 'upgrade', what: x });
  if (s.fleet.length) for (const t of targets(s)) out.push({ kind: 'assault', what: t.world });
  return out;
}

function status(g: Game): string {
  const s = g.save;
  const L: string[] = [];
  const d = new Date(dateOf(s));
  L.push(`=== ${g.name} · ${s.difficulty.toUpperCase()} · ${formatDate(d.getTime())} · WAVE ${s.wave + 1} ===`);
  if (s.over) L.push(`THE WAR IS OVER: ${s.over === 'won' ? 'YOU WON' : 'EARTH FELL'}. Score ${s.score}.`);
  L.push(`DAYS ${Math.floor(s.days)} · CITIES ${citiesLeft(s)}/${CITIES.length} (game over at ${CITIES_TO_LOSE} lost: ${citiesToSpare(s) ? `${citiesToSpare(s)} more can fall` : 'the next city lost ends the war'}; a wave takes at most ${CITY_FALL_CAP}) · ALIEN TECH ${s.research.intel >= 2 ? Math.floor(s.alienTech) : '??? (needs Signal Analysis)'} · SCORE ${s.score}`);
  if (s.raid) L.push('!! RAID: the aliens are coming for Earth. The next battle must be a defence wave (no assaults).');
  const fc = forecast(s);
  const spill = spillover(s, fc);
  if (s.over) L.push('(No more waves: the status below is how the war ended.)');
  else if (s.research.intel < 1) L.push('FORECAST: none. Without Deep Radar (intel) you do not know where the next wave comes from.');
  else {
    L.push(`FORECAST for wave ${s.wave + 1}: ${fc.map((f) => threatText(s, f, spill.get(f.sector))).join(', ')}.${roamElsewhere(s, fc, spill)} Rule of thumb: a sector's cities hold when the dmg/s over it (its satellites, platforms and fleet) reaches the 'to hold' figure; a third more keeps most satellites alive; much less and it is razed. When a forecast sector is razed or falls short, the ships there that hunt units (in the share it is short by) roam to the nearest sector you defend: 'to hold' counts them there, so pulling out of a sector you give up sends its hunters at your next one. A sector's gunships, cruisers and swarmers go for a battle station over it first, but roamers do not. 'To hold' is about the cities: gunships and cruisers live long enough to strip a sector's satellites, which the forecast flags. Wave 1: at least ${SUGGESTED_DEFENCE} satellites in each.${s.research.intel < 2 ? ' (Signal Analysis adds arrival times and the make-up by kind.)' : ''}`);
  }
  L.push(`RULES: a wave only hits cities in the sectors it comes over; a razed sector's attackers turn on satellites. Civil defence: once ${CITY_FALL_CAP} cities fall in one defence wave, the rest dig in and none can fall until the wave ends (they can be bombed down to ${DUG_IN_HP} hp, no lower), so no single wave costs more than ${CITY_FALL_CAP} cities. A battle station draws the fire of the gunships, cruisers and swarmers over its sector (they go for it before the satellites), so it and the satellites under it can live to the next wave. Standing cities rebuild +${CITY_REPAIR} hp after each wave. Mission pay (defence or a won assault stage) grows +${MOBILISATION} days per wave (now +${mobilisation(s)}, cap +${MOBILISATION * MOBILISATION_CAP}). Salvage: ${Math.round(SALVAGE * 100)}% of the cost of units lost defending Earth, or in an assault stage that is won, comes back after the battle (a lost assault salvages nothing). A lost assault pays no mission pay and no mobilisation (only its kills), and the aliens counterattack: the next turn is a raid on Earth. Fallen cities stay fallen, except that every assault stage won rebuilds one (at ${LIBERATED_CITY_HP} hp). Moving satellites and platforms burns fuel: free to a neighbouring sector of where the unit began the turn (east or west in its hemisphere, or across the equator), then ${Math.round(MOVE_FUEL * 100)}% of its cost per sector farther (paid once per turn, measured from where it began; the far side of the world is 3 sectors away). The fleet moves anywhere free.`);
  L.push('');
  L.push('SECTORS (low orbit slots 6, high orbit slots 3; cities hp of 100):');
  for (const sd of SECTOR_DEFS) {
    const here = s.orbit.filter((u) => u.sector === sd.id);
    const ships = s.fleet.filter((u) => u.sector === sd.id);
    const cities = CITIES.map((c, i) => ({ c, i })).filter(({ c }) => c.sector === sd.id).map(({ c, i }) => `${c.name.split(' ')[0]} ${Math.round(s.cities[i])}`).join(', ');
    const hot = fc.some((f) => f.sector === sd.id) ? ' <-- NEXT WAVE' : '';
    const units = here.map((u) => `#${u.id} ${u.kind}`).join(' ') || '-';
    L.push(`  ${sd.short} ${sd.name.padEnd(12)} ${String(firepowerIn(s, sd.id)).padStart(3)} dmg/s · low ${here.filter((u) => HUMAN[u.kind].layer === 'low').length}/${SLOTS.low} high ${here.filter((u) => HUMAN[u.kind].layer === 'high').length}/${SLOTS.high} | ${units}${ships.length ? ` | fleet: ${ships.map((u) => `#${u.id} ${u.kind}`).join(' ')}` : ''} | cities: ${cities} | free moves from: ${SECTOR_DEFS.filter((x) => sectorSteps(x.id, sd.id) === 1).map((x) => x.short).join(' ')}${hot}`);
  }
  L.push('');
  L.push('RESEARCH (tier now/5 -> next tier, cost):');
  for (const f of FIELDS) {
    const t = s.research[f.id];
    const next = f.tiers[t];
    const c = researchCost(s, f.id);
    const lock = researchLock(s, f.id);
    L.push(`  ${f.id.padEnd(10)} ${t}/5  ${next ? `next: ${next.name} - ${next.text} · ${c} days${lock && lock !== 'COMPLETE' ? ` [LOCKED: ${lock}]` : ''}` : 'complete'}`);
  }
  L.push('');
  L.push('UNITS YOU CAN BUILD (cost in days · hp · damage/s · range):');
  for (const k of HUMAN_KINDS) {
    if (!unlocked(s, k)) continue;
    const h = HUMAN[k];
    L.push(`  ${k.padEnd(9)} ${h.name.padEnd(16)} ${String(unitCost(s, k)).padStart(4)} d · hp ${h.hp} · ${h.dmg ? `${(h.dmg * h.rate).toFixed(1)}/s · rng ${h.range}` : 'support'} · ${h.layer} · ${h.text}`);
  }
  const ups = new Map<string, number[]>();
  for (const u of [...s.orbit, ...s.fleet]) {
    const to = bestRefit(s, u);
    if (to) ups.set(`${u.kind} -> ${to} (${refitCost(s, u, to)} d each)`, [...(ups.get(`${u.kind} -> ${to} (${refitCost(s, u, to)} d each)`) ?? []), u.id]);
  }
  if (ups.size) L.push(`UPGRADES (▲): ${[...ups].map(([k, ids]) => `${k}: #${ids.join(' #')}`).join('; ')}`);
  L.push('');
  const ts = targets(s);
  const front = Math.round(FRONT_RELIEF * 100);
  L.push(`THE FRONT: waves on Earth are at ${Math.round(frontScale(s) * 100)}% of full size. Every raid is staged from the Moon and fed by Mars: freeing the Moon makes every later wave ${front}% smaller, and Mars another ${front}%; each assault stage won against them counts its share at once (Moon: ${front / 2}% per stage, Mars: ${Math.round(front / 3)}% per stage). The Moon's garrison is light (an assault needs GEN 3: FLEET for warships and PROPULSION: LUNAR TRANSIT); an assault turn faces no defence wave (but a lost assault brings a raid on Earth next turn), and every third turn after wave ${DEFENCE_WAVES} is a raid on Earth. Each world's 'strike forecast' gives the odds of its next stage against the fleet you have now (1 = even, from ${STRIKE_SURE} it should win, under ${STRIKE_CLOSE} the fleet is lost) and how many more line ships make it sure; a lost assault salvages nothing, pays nothing but its kills, and brings a raid next turn.`);
  if (s.wave < DEFENCE_WAVES) L.push(`OFFENSIVE: not yet. Hold Earth ${DEFENCE_WAVES - s.wave} more wave(s), then the fleet can strike.`);
  else {
    L.push('SOLAR SYSTEM (victory: free the Moon, then Mars, then destroy the Mothership; the other worlds are optional side wars for their stations):');
    for (const w of WORLDS) {
      if (w.id === 'earth') continue;
      const st = s.worlds[w.id];
      const lock = lockedBecause(s, w.id);
      const inReach = ts.some((t) => t.world === w.id);
      const m = ts.find((t) => t.world === w.id);
      L.push(`  ${w.id.padEnd(10)} ${st.human ? 'FREED' : inReach && s.fleet.length ? `IN REACH (stage ${st.progress + 1}/${w.stages})` : `locked: ${lock ?? 'no fleet'}`}${st.human ? '' : ` · free it for: ${w.station}`}${w.optional ? ' (optional)' : ''}`);
      if (m) L.push(`      scouts: ${assaultIntel(planBattle(s, m))}`);
      const next: Mission | null = m ?? (!w.optional && !st.human && (!w.after || s.worlds[w.after].human) ? { kind: 'assault', world: w.id, stage: st.progress } : null);
      if (next) L.push(`      strike forecast, stage ${next.stage + 1}: ${strikeText(s, planBattle(s, next))}`);
    }
  }
  if (s.news.length) L.push(`\nNEWS: ${s.news.slice(0, 4).join(' / ')}`);
  return L.join('\n');
}

// ------------------------------------------------------------ doing things

/** One planning command; returns what happened, in a line. */
function run(g: Game, cmd: string, battle: Battle | null): string {
  const s = g.save;
  const [verb, ...a] = cmd.trim().split(/\s+/);
  switch (verb) {
    case 'research': {
      const f = a[0] as FieldId;
      if (!FIELDS.some((x) => x.id === f)) return `research: no field "${a[0]}"`;
      if (battle?.running) return 'research: labs only work between waves';
      const cost = researchCost(s, f);
      if (!buyResearch(s, f)) return `research ${f}: refused (${researchLock(s, f) ?? `needs ${cost} days, have ${Math.floor(s.days)}`})`;
      return `research ${f}: now tier ${s.research[f]} (${FIELDS.find((x) => x.id === f)!.tiers[s.research[f] - 1].name}), -${cost} d`;
    }
    case 'deploy': {
      const k = a[0] as HumanKind;
      if (!HUMAN[k]) return `deploy: no unit "${a[0]}" (${HUMAN_KINDS.join(' ')})`;
      const sec = sectorOf(a[1]);
      const n = Math.floor(Number(a[2] ?? 1));
      if (!(n >= 1)) return `deploy ${k} ${short(sec)}: nothing deployed (n=${a[2]})`;
      const done: number[] = [];
      for (let i = 0; i < n; i++) {
        const u = deploy(s, k, sec);
        if (!u) {
          if (!done.length) return `deploy ${k} ${short(sec)}: refused (${deployLock(s, k, sec)})`;
          break;
        }
        battle?.deployed(u);
        done.push(u.id);
      }
      return `deploy ${k} ${short(sec)} x${done.length}: #${done.join(' #')} (${Math.floor(s.days)} d left)`;
    }
    case 'upgrade': {
      const id = Number(a[0]);
      const u = [...s.orbit, ...s.fleet].find((x) => x.id === id);
      if (!u) return `upgrade: no unit #${a[0]}`;
      const to = bestRefit(s, u);
      if (!to) return `upgrade #${id}: nothing to upgrade it to yet`;
      const was = u.kind;
      const c = refitCost(s, u, to);
      if (!refit(s, id, to)) return `upgrade #${id}: refused (needs ${c} d)`;
      battle?.refitted(u);
      return `upgrade #${id}: ${was} -> ${to}, -${c} d`;
    }
    case 'upgradeall': {
      const sec = sectorOf(a[0]);
      const out: string[] = [];
      for (const u of s.orbit.filter((x) => x.sector === sec)) {
        const to = bestRefit(s, u);
        if (to && refit(s, u.id, to)) {
          battle?.refitted(u);
          out.push(`#${u.id}->${to}`);
        }
      }
      return `upgradeall ${short(sec)}: ${out.join(' ') || 'nothing upgraded'} (${Math.floor(s.days)} d left)`;
    }
    case 'move': {
      const id = Number(a[0]);
      const sec = sectorOf(a[1]);
      const lock = moveLock(s, id, sec);
      if (lock) return `move #${id}: refused (${lock})`;
      const fuel = moveCost(s, id, sec);
      const u = moveUnit(s, id, sec)!;
      battle?.moved(u);
      return `move #${id} ${u.kind} -> ${short(sec)}${fuel ? `, fuel -${fuel} d (${Math.floor(s.days)} d left)` : ' (free)'}`;
    }
    case 'scrap': {
      const id = Number(a[0]);
      if (!s.orbit.some((u) => u.id === id) && !s.fleet.some((u) => u.id === id)) return `scrap: no unit #${a[0]}`;
      battle?.scrapped(id);
      scrap(s, id);
      return `scrap #${id} (${Math.floor(s.days)} d now)`;
    }
    case 'fleet': {
      const sec = sectorOf(a[0]);
      if (!s.fleet.length) return 'fleet: no warships yet';
      if (battle) battle.moveFleet(sec);
      else for (const u of s.fleet) u.sector = sec;
      return `fleet -> ${short(sec)} (${s.fleet.length} ships)`;
    }
    default:
      return `unknown command "${verb}"`;
  }
}

/** Scheduled mid-battle commands: "@60 deploy ksat B1 @90 move 12 C2". */
function schedule(tokens: string[]): { at: number; cmd: string }[] {
  const out: { at: number; cmd: string }[] = [];
  for (const tok of tokens) {
    const m = /^@(\d+(?:\.\d+)?)$/.exec(tok);
    if (m) out.push({ at: Number(m[1]), cmd: '' });
    else if (out.length) out[out.length - 1].cmd += ` ${tok}`;
  }
  return out.filter((x) => x.cmd.trim());
}

function fight(g: Game, m: Mission, mid: { at: number; cmd: string }[]): string {
  const s = g.save;
  const plan = planBattle(s, m);
  if (m.kind === 'assault') for (const u of s.fleet) u.sector = (plan.coreSector + 4) % SECTORS;
  const th = stage(m.world);
  const alerts: string[] = [];
  const fallen: string[] = [];
  let result: BattleResult | null = null;
  const b = new Battle(th, s, plan, {
    onAlert: (t) => alerts.push(t),
    onCity: (n) => fallen.push(n),
    onEnd: (r) => void (result = r),
  });
  const kinds = new Set<string>();
  for (const grp of plan.groups) for (const k of grp.ships) kinds.add(k);
  const forcesMax = () => [...s.orbit, ...s.fleet].reduce((a, u) => a + HUMAN[u.kind].hp, 0) || 1;
  let lowestCities = 1;
  let weakestCity = 1;
  let lowestForces = 1;
  const standing = s.cities.map((h) => h > 0);
  const queue = [...mid].sort((x, y) => x.at - y.at);
  const midLog: string[] = [];
  const startMax = forcesMax();
  let standingObj: ReturnType<Battle['objectives']> = [];
  for (let i = 0; i < 40000 && !result; i++) {
    while (queue.length && b.elapsed >= queue[0].at) {
      const q = queue.shift()!;
      midLog.push(`@${Math.round(b.elapsed)}s ${run(g, q.cmd, b)}`);
    }
    if (m.kind === 'assault') standingObj = b.objectives();
    b.update(0.05);
    if (i % 20 === 0) {
      lowestCities = Math.min(lowestCities, s.cities.reduce((a, h) => a + Math.max(0, h), 0) / (CITY_HP * CITIES.length));
      for (let c = 0; c < s.cities.length; c++) if (standing[c]) weakestCity = Math.min(weakestCity, Math.max(0, s.cities[c]) / CITY_HP);
      const hp = [...s.orbit, ...s.fleet].reduce((a, u) => a + Math.max(0, b.unitHp(u.id) ?? 1) * HUMAN[u.kind].hp, 0);
      lowestForces = Math.min(lowestForces, hp / Math.max(startMax, 1));
    }
  }
  if (!result) die('the battle did not end');
  const r = result as BattleResult;
  const seconds = Math.round(b.elapsed);
  b.dispose();
  const wave = s.wave + 1;
  const d = finishBattle(s, m, r);
  g.log.push({
    t: 'battle', wave, mission: m.kind, world: m.world, won: r.won, kills: r.kills, unitsLost: r.unitsLost,
    citiesFallen: r.citiesFallen.length, citiesLeft: citiesLeft(s), lowestCities, lowestForces, daysEarned: d.total,
    alienTech: s.alienTech, enemyKinds: [...kinds], seconds, midActions: midLog.length,
  });
  const lost = alerts.filter((x) => /LOST/.test(x));
  const L = [
    `--- ${plan.title}: ${plan.subtitle} ---`,
    `Enemies: ${[...kinds].map((k) => `${plan.groups.reduce((a, gr) => a + gr.ships.filter((x) => x === k).length, 0)} ${ALIEN[k as AlienKind].name}`).join(', ')} over ${[...new Set(plan.groups.map((gr) => short(gr.sector)))].join(', ')}`,
    ...midLog,
    `Result: ${m.kind === 'defend' ? (s.over === 'lost' ? 'EARTH FELL' : fallen.length ? `SURVIVED, ${fallen.length} CIT${fallen.length > 1 ? 'IES' : 'Y'} LOST` : 'HELD, NO CITY LOST') : r.won ? 'WON' : 'LOST'} in ${seconds}s · kills ${r.kills} · our units lost ${r.unitsLost}${lost.length ? ` (${lost.slice(0, 8).join('; ')}${lost.length > 8 ? `; and ${lost.length - 8} more` : ''})` : ''}`,
    ...alerts.filter((x) => /RAZED/.test(x)).map((x) => `Alert: ${x}`),
    ...(m.kind === 'assault' ? [`Targets: ${r.won ? 'all destroyed' : `still standing: ${standingObj.map((o) => `${o.kind === 'turret' ? 'spire' : 'core'} over ${short(o.sector)} ${Math.round(o.hp * 100)}% hull`).join(', ') || 'none'}`} · the fleet ended over ${[...new Set(s.fleet.map((u) => short(u.sector)))].join(', ') || '-'}`] : []),
    `Cities fallen this battle: ${fallen.length ? fallen.join(', ') : 'none'} · cities left ${citiesLeft(s)}/${CITIES.length} · weakest city in battle ${Math.round(weakestCity * 100)}% (0% = fell) · Earth's total city health at its lowest ${Math.round(lowestCities * 100)}%`,
    `Debrief: ${d.lines.map(([t, n]) => `${t} ${n >= 0 ? '+' : ''}${n}`).join(' · ')} = +${d.total} days`,
    ...d.news.map((n) => `News: ${n}`),
  ];
  return L.join('\n');
}

function closePlan(g: Game): void {
  if (!g.pending) return;
  g.pending.daysAfter = Math.floor(g.save.days);
  g.pending.leftWanting = g.pending.options > 0 && options(g.save).length > 0 && g.pending.daysAfter < g.pending.daysBefore;
  g.log.push(g.pending);
  g.pending = null;
}

function openPlan(g: Game): void {
  if (g.pending) return;
  const o = options(g.save);
  g.pending = {
    t: 'plan', wave: g.save.wave + 1, daysBefore: Math.floor(g.save.days), daysAfter: 0,
    options: o.length, optionKinds: [...new Set(o.map((x) => x.kind))], actions: [], leftWanting: false,
  };
}

function act(g: Game, line: string): string {
  const out: string[] = [];
  for (const raw of line.split(';')) {
    const cmd = raw.trim();
    if (!cmd) continue;
    if (g.save.over) {
      out.push(`The war is over (${g.save.over}). Start a new game.`);
      break;
    }
    seedRandom(g);
    openPlan(g);
    const [verb, ...rest] = cmd.split(/\s+/);
    if (verb === 'wave' || verb === 'assault') {
      let m: Mission = DEFEND;
      let tokens = rest;
      if (verb === 'assault') {
        const w = rest[0] as WorldId;
        tokens = rest.slice(1);
        const t = targets(g.save).find((x) => x.world === w);
        if (!t || !g.save.fleet.length) {
          out.push(`assault ${w}: refused (${WORLDS.some((x) => x.id === w) ? lockedBecause(g.save, w) ?? 'no fleet' : 'no such world'})`);
          continue;
        }
        m = t;
      }
      g.pending!.actions.push(verb === 'assault' ? `assault ${m.world}` : 'wave');
      closePlan(g);
      out.push(fight(g, m, schedule(tokens)));
      if (g.save.wave >= MAX_WAVES && !g.save.over) out.push(`STALLED: ${MAX_WAVES} waves and the war goes on. Treat this as a loss.`);
    } else {
      const r = run(g, cmd, null);
      g.pending!.actions.push(cmd);
      out.push(r);
    }
  }
  return out.join('\n');
}

// ------------------------------------------------------------ the command line

const [verb, name, ...args] = process.argv.slice(2);
if (!verb || verb === 'help') {
  console.log(readFileSync(new URL(import.meta.url), 'utf8').split('*/')[0]);
  process.exit(0);
}
if (!name) die('Name the game: e.g. new alice normal');

if (verb === 'new') {
  const diff = (args[0] === 'hard' ? 'hard' : 'normal') as Difficulty;
  const seed = Number(args[1] ?? Math.floor(Math.random() * 1e9));
  const save = newGame(diff);
  save.tut = -1;
  // A fixed calendar start keeps replays identical whatever the day.
  save.start = Date.UTC(2026, 11, 12);
  const g: Game = { name, seed, rng: seed, save, log: [], ratings: {}, pending: null, created: Date.now() };
  saveGame(g);
  console.log(status(g));
} else if (verb === 'status') {
  console.log(status(load(name)));
} else if (verb === 'act') {
  const g = load(name);
  const res = act(g, args.join(' '));
  saveGame(g);
  console.log(res);
  console.log('');
  console.log(status(g));
} else if (verb === 'rate') {
  const g = load(name);
  for (const kv of args) {
    const i = kv.indexOf('=');
    if (i > 0) g.ratings[kv.slice(0, i)] = kv.slice(i + 1);
  }
  saveGame(g);
  console.log(`ratings: ${JSON.stringify(g.ratings)}`);
} else die(`unknown verb "${verb}" (new status act rate help)`);

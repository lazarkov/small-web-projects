/**
 * The skill tree. CONTRACT (the skills agent owns this file and fills it in):
 *  - SKILLS: SkillNode[] — branches from a root up to several capstones ("tops"); only ONE capstone can
 *    ever be owned per run of the save (choosing one locks the others).
 *  - canBuy(id, owned, level, points) — prerequisites, level gate, capstone exclusivity
 *  - applySkills(stats, owned) — returns stats with every owned skill applied
 *
 * Five branches of nine nodes (rows 0..6, tiers gated by level, cost rising with the tier), four
 * cross-links between neighbouring branches, and five capstones on row 6. Levels 1..50 give about 50
 * points; everything costs about 110, so a run picks one or two paths and one crown.
 */
import type { Stats } from './progress';

export interface Branch { id: string; name: string; color: string; }

export const BRANCHES: Branch[] = [
  { id: 'brawler', name: 'BRAWLER', color: '#ff7ad9' },
  { id: 'gun', name: 'GUNSLINGER', color: '#6af2ff' },
  { id: 'wheel', name: 'WHEELMAN', color: '#8affc1' },
  { id: 'hustler', name: 'HUSTLER', color: '#fff27a' },
  { id: 'ghost', name: 'GHOST', color: '#c7a6ff' },
  { id: 'moves', name: 'STREET MOVES', color: '#ffb02e' },
];

/** What a skill changes. Multiplier stats: fraction (0.25 = x1.25, -0.15 = x0.85). Absolute stats: added. */
export type Effects = Partial<Record<keyof Stats, number>>;

export interface SkillNode {
  id: string;
  name: string;
  desc: string;
  branch: string;
  /** Prerequisite skill ids (any one of them owned is enough unless `all`). */
  needs: string[];
  all?: boolean;
  cost: number;
  minLevel: number;
  capstone?: boolean;
  /** Links two neighbouring branches. */
  cross?: boolean;
  /** A fist-combo move: the link of the chain it adds (index into combo.ts MOVES). */
  move?: number;
  /** Grid position for the tree UI: column, row (row 0 = bottom/root). */
  col: number;
  row: number;
  fx: Effects;
  apply: (s: Stats) => void;
}

const ABSOLUTE: (keyof Stats)[] = ['maxHp', 'regen', 'armorMax', 'intimidate'];

function applyFx(s: Stats, fx: Effects): void {
  for (const k of Object.keys(fx) as (keyof Stats)[]) {
    const v = fx[k]!;
    if (ABSOLUTE.includes(k)) s[k] += v; else s[k] *= 1 + v;
  }
  s.intimidate = Math.min(1, s.intimidate);
}

const LABEL: Record<keyof Stats, string> = {
  maxHp: 'MAX HP', regen: 'HP/S REGEN', meleeDmg: 'MELEE DMG', gunDmg: 'GUN DMG', accuracy: 'SPREAD',
  fireRate: 'FIRE RATE', ammoMul: 'AMMO', moveSpeed: 'RUN SPEED', carSpeed: 'CAR SPEED', carGrip: 'CAR GRIP',
  carArmor: 'CAR DAMAGE', damageTaken: 'DAMAGE TAKEN', armorMax: 'ARMOR CAP', priceMul: 'SHOP PRICES',
  cashMul: 'CASH', xpMul: 'XP', heatMul: 'HEAT', wantedDecay: 'STAR DECAY', noticed: 'NOTICED', intimidate: 'INTIMIDATE',
};

/** Human-readable effect lines, e.g. "+25% MELEE DMG". */
export function effectLines(n: SkillNode): string[] {
  return (Object.keys(n.fx) as (keyof Stats)[]).map((k) => {
    const v = n.fx[k]!;
    if (k === 'maxHp' || k === 'armorMax') return `+${v} ${LABEL[k]}`;
    if (k === 'regen') return `+${v} ${LABEL[k]}`;
    // Fire rate is a cooldown multiplier: shorter cooldown reads as "faster".
    const pct = Math.round(Math.abs(v) * 100);
    if (k === 'fireRate') return `+${pct}% ${LABEL[k]}`;
    return `${v < 0 ? '-' : '+'}${pct}% ${LABEL[k]}`;
  });
}

type Def = Omit<SkillNode, 'apply' | 'cost' | 'minLevel'> & { cost?: number; minLevel?: number };

/** Tier by row: level gate and cost. */
const TIER = [
  { lv: 1, cost: 1 }, { lv: 3, cost: 1 }, { lv: 7, cost: 2 }, { lv: 12, cost: 2 },
  { lv: 18, cost: 3 }, { lv: 26, cost: 3 }, { lv: 35, cost: 6 },
];

const DEFS: Def[] = [
  // ---------------------------------------------------------------- BRAWLER
  { id: 'br_knuckles', branch: 'brawler', col: 0.5, row: 0, needs: [], name: 'IRON KNUCKLES', desc: 'Brass rings on every finger.', fx: { meleeDmg: 0.2 } },
  { id: 'br_skin', branch: 'brawler', col: 0, row: 1, needs: ['br_knuckles'], name: 'THICK SKIN', desc: 'Years of Shibuya back alleys.', fx: { maxHp: 30 } },
  { id: 'br_fists', branch: 'brawler', col: 1, row: 1, needs: ['br_knuckles'], name: 'STEAM FISTS', desc: 'Pistons in the gloves. Hits land harder.', fx: { meleeDmg: 0.2 } },
  { id: 'br_mend', branch: 'brawler', col: 0, row: 2, needs: ['br_skin'], name: 'FIELD MEND', desc: 'Patch yourself up between fights.', fx: { regen: 2 } },
  { id: 'br_brute', branch: 'brawler', col: 1, row: 2, needs: ['br_fists'], name: 'BRUTE FORCE', desc: 'Put your whole weight behind it.', fx: { meleeDmg: 0.25 } },
  { id: 'br_plate', branch: 'brawler', col: 0, row: 3, needs: ['br_mend'], name: 'BRASS PLATING', desc: 'Riveted plates sewn into the jacket.', fx: { damageTaken: -0.1 } },
  { id: 'br_lungs', branch: 'brawler', col: 0.5, row: 4, needs: ['br_plate', 'br_brute'], name: 'IRON LUNGS', desc: 'A boiler for a chest.', fx: { maxHp: 40, armorMax: 25 } },
  { id: 'br_rep', branch: 'brawler', col: 0.5, row: 5, needs: ['br_lungs'], name: 'BAD REPUTATION', desc: 'Punks think twice before stepping up.', fx: { intimidate: 0.2, damageTaken: -0.05 } },
  { id: 'cap_berserker', branch: 'brawler', col: 0.5, row: 6, needs: ['br_rep'], capstone: true, name: 'STEAM BERSERKER', desc: 'The boiler redlines. Nothing on two legs stands up to you.', fx: { meleeDmg: 0.6, maxHp: 60, damageTaken: -0.15, regen: 3, intimidate: 0.2 } },

  // ---------------------------------------------------------------- GUNSLINGER
  { id: 'gn_steady', branch: 'gun', col: 2.5, row: 0, needs: [], name: 'STEADY HAND', desc: 'Breathe out, then squeeze.', fx: { accuracy: -0.15 } },
  { id: 'gn_hollow', branch: 'gun', col: 2, row: 1, needs: ['gn_steady'], name: 'HOLLOW POINTS', desc: 'Home-pressed rounds from a Koenji workshop.', fx: { gunDmg: 0.15 } },
  { id: 'gn_bandolier', branch: 'gun', col: 3, row: 1, needs: ['gn_steady'], name: 'BANDOLIER', desc: 'More pockets, more rounds.', fx: { ammoMul: 0.25 } },
  { id: 'gn_sights', branch: 'gun', col: 2, row: 2, needs: ['gn_hollow'], name: 'BRASS SIGHTS', desc: 'A filed-down front post.', fx: { accuracy: -0.15 } },
  { id: 'gn_trigger', branch: 'gun', col: 3, row: 2, needs: ['gn_bandolier'], name: 'HAIR TRIGGER', desc: 'The spring is half gone.', fx: { fireRate: -0.1 } },
  { id: 'gn_quick', branch: 'gun', col: 3, row: 3, needs: ['gn_trigger'], name: 'QUICKDRAW', desc: 'Faster from the hip.', fx: { fireRate: -0.1, ammoMul: 0.15 } },
  { id: 'gn_barrels', branch: 'gun', col: 2.5, row: 4, needs: ['gn_sights', 'gn_quick'], name: 'STEAM BARRELS', desc: 'Pressure-bored. Rounds hit like trains.', fx: { gunDmg: 0.2 } },
  { id: 'gn_eye', branch: 'gun', col: 2.5, row: 5, needs: ['gn_barrels'], name: 'COLD EYE', desc: 'The neon blurs. The target does not.', fx: { accuracy: -0.15, gunDmg: 0.1 } },
  { id: 'cap_deadeye', branch: 'gun', col: 2.5, row: 6, needs: ['gn_eye'], capstone: true, name: 'DEADEYE', desc: 'Every shot finds its mark. Faster, harder, never empty.', fx: { gunDmg: 0.35, accuracy: -0.3, fireRate: -0.15, ammoMul: 0.3 } },

  // ---------------------------------------------------------------- WHEELMAN
  { id: 'wh_tune', branch: 'wheel', col: 4.5, row: 0, needs: [], name: 'STREET TUNE', desc: 'A wrench and a free afternoon.', fx: { carSpeed: 0.06 } },
  { id: 'wh_tyres', branch: 'wheel', col: 4, row: 1, needs: ['wh_tune'], name: 'SOFT COMPOUND', desc: 'Sticky tyres from a Daikoku meet.', fx: { carGrip: 0.12 } },
  { id: 'wh_cage', branch: 'wheel', col: 5, row: 1, needs: ['wh_tune'], name: 'ROLL CAGE', desc: 'Welded tube from bumper to boot.', fx: { carArmor: -0.15 } },
  { id: 'wh_turbo', branch: 'wheel', col: 4, row: 2, needs: ['wh_tyres'], name: 'TURBO WHISTLE', desc: 'Pssh-tu-tu-tu.', fx: { carSpeed: 0.08 } },
  { id: 'wh_panels', branch: 'wheel', col: 5, row: 2, needs: ['wh_cage'], name: 'RIVET PANELS', desc: 'Doors that shrug off a bus.', fx: { carArmor: -0.15 } },
  { id: 'wh_drift', branch: 'wheel', col: 4, row: 3, needs: ['wh_turbo'], name: 'DRIFT KING', desc: 'Sideways through Shibuya crossing.', fx: { carGrip: 0.15 } },
  { id: 'wh_nitro', branch: 'wheel', col: 4.5, row: 4, needs: ['wh_drift', 'wh_panels'], name: 'NITRO KETTLE', desc: 'A boiler bolted to the intake.', fx: { carSpeed: 0.1, carGrip: 0.08 } },
  { id: 'wh_line', branch: 'wheel', col: 4.5, row: 5, needs: ['wh_nitro'], name: 'RACING LINE', desc: 'You see the gap before it opens.', fx: { carSpeed: 0.06, carArmor: -0.1 } },
  { id: 'cap_kamikaze', branch: 'wheel', col: 4.5, row: 6, needs: ['wh_line'], capstone: true, name: 'KAMIKAZE DRIVER', desc: 'Foot down, no brakes, no fear. The car takes the hits, not you.', fx: { carSpeed: 0.18, carArmor: -0.35, carGrip: 0.15 } },

  // ---------------------------------------------------------------- HUSTLER
  { id: 'hu_tongue', branch: 'hustler', col: 6.5, row: 0, needs: [], name: 'SILVER TONGUE', desc: 'Every price is a starting offer.', fx: { priceMul: -0.08 } },
  { id: 'hu_skim', branch: 'hustler', col: 6, row: 1, needs: ['hu_tongue'], name: 'SKIM THE TOP', desc: 'A little extra from every job.', fx: { cashMul: 0.15 } },
  { id: 'hu_smarts', branch: 'hustler', col: 7, row: 1, needs: ['hu_tongue'], name: 'STREET SMARTS', desc: 'Learn from every mess you make.', fx: { xpMul: 0.1 } },
  { id: 'hu_bulk', branch: 'hustler', col: 6, row: 2, needs: ['hu_skim'], name: 'BULK DEALS', desc: 'The konbini owner knows your face.', fx: { priceMul: -0.07, ammoMul: 0.1 } },
  { id: 'hu_ledger', branch: 'hustler', col: 7, row: 2, needs: ['hu_smarts'], name: 'BLACK LEDGER', desc: 'You write down who owes what.', fx: { xpMul: 0.1 } },
  { id: 'hu_racket', branch: 'hustler', col: 7, row: 3, needs: ['hu_ledger'], name: 'PROTECTION', desc: 'Shopkeepers pay to stay safe.', fx: { cashMul: 0.2 } },
  { id: 'hu_connect', branch: 'hustler', col: 6.5, row: 4, needs: ['hu_bulk', 'hu_racket'], name: 'CONNECTIONS', desc: 'A friend in every ward office.', fx: { priceMul: -0.1, heatMul: -0.08 } },
  { id: 'hu_oldschool', branch: 'hustler', col: 6.5, row: 5, needs: ['hu_connect'], name: 'OLD SCHOOL', desc: 'The old men in the pachinko hall nod at you.', fx: { xpMul: 0.15, cashMul: 0.1 } },
  { id: 'cap_kingpin', branch: 'hustler', col: 6.5, row: 6, needs: ['hu_oldschool'], capstone: true, name: 'KINGPIN', desc: 'Shibuya pays tribute. Cheaper, richer, faster to rise.', fx: { priceMul: -0.15, cashMul: 0.35, xpMul: 0.2, intimidate: 0.15 } },

  // ---------------------------------------------------------------- GHOST
  { id: 'gh_soles', branch: 'ghost', col: 8.5, row: 0, needs: [], name: 'SOFT SOLES', desc: 'Rubber boots, quiet steps.', fx: { moveSpeed: 0.05 } },
  { id: 'gh_profile', branch: 'ghost', col: 8, row: 1, needs: ['gh_soles'], name: 'LOW PROFILE', desc: 'Hood up, eyes down.', fx: { heatMul: -0.12 } },
  { id: 'gh_runner', branch: 'ghost', col: 9, row: 1, needs: ['gh_soles'], name: 'RUNNER', desc: 'Train-platform sprints every morning.', fx: { moveSpeed: 0.06 } },
  { id: 'gh_cool', branch: 'ghost', col: 8, row: 2, needs: ['gh_profile'], name: 'COOL HEAD', desc: 'Lie low and the sirens fade sooner.', fx: { wantedDecay: 0.2 } },
  { id: 'gh_alley', branch: 'ghost', col: 9, row: 2, needs: ['gh_runner'], name: 'ALLEY CAT', desc: 'You know every gap between buildings.', fx: { moveSpeed: 0.06 } },
  { id: 'gh_alibi', branch: 'ghost', col: 8, row: 3, needs: ['gh_cool'], name: 'FAKE ALIBI', desc: 'Somebody saw you in Ikebukuro.', fx: { heatMul: -0.15 } },
  { id: 'gh_smoke', branch: 'ghost', col: 8.5, row: 4, needs: ['gh_alibi', 'gh_alley'], name: 'STEAM SMOKE', desc: 'A hiss, a cloud, and you are gone.', fx: { wantedDecay: 0.25 } },
  { id: 'gh_vanish', branch: 'ghost', col: 8.5, row: 5, needs: ['gh_smoke'], name: 'VANISH', desc: 'Lost in the crowd at the crossing.', fx: { moveSpeed: 0.06, heatMul: -0.1 } },
  { id: 'cap_shadow', branch: 'ghost', col: 8.5, row: 6, needs: ['gh_vanish'], capstone: true, name: 'SHADOW OF SHIBUYA', desc: 'A rumour, not a suspect. The police barely look your way.', fx: { heatMul: -0.3, wantedDecay: 0.5, moveSpeed: 0.1 } },

  // ---------------------------------------------------------------- STREET MOVES (fist combos, in order)
  // Everyone can jab. Each move here is the next link of the bare-handed chain: learn them in order.
  { id: 'mv_cross', branch: 'moves', col: 10.5, row: 0, needs: [], move: 1, minLevel: 4, cost: 1, name: 'CROSS', desc: 'Jab, then the right hand follows through. Press attack in rhythm.', fx: {} },
  { id: 'mv_kick', branch: 'moves', col: 10.5, row: 1, needs: ['mv_cross'], move: 2, minLevel: 8, cost: 1, name: 'FRONT KICK', desc: 'Third in the chain: a push kick that sends them back.', fx: {} },
  { id: 'mv_round', branch: 'moves', col: 10.5, row: 2, needs: ['mv_kick'], move: 3, minLevel: 14, cost: 2, name: 'ROUNDHOUSE', desc: 'Fourth: a wide kick that catches up to three.', fx: {} },
  { id: 'mv_spin', branch: 'moves', col: 10.5, row: 3, needs: ['mv_round'], move: 4, minLevel: 22, cost: 2, name: 'SPINNING KICK', desc: 'Fifth: a full turn that hits everyone around you.', fx: {} },
  { id: 'mv_upper', branch: 'moves', col: 10.5, row: 5, needs: ['mv_spin'], move: 5, minLevel: 30, cost: 3, name: 'STEAM UPPERCUT', desc: 'The finisher. Always puts them on the ground.', fx: {} },

  // ---------------------------------------------------------------- CROSS-LINKS (either neighbour unlocks)
  { id: 'x_whip', branch: 'brawler', cross: true, col: 1.5, row: 3, needs: ['br_brute', 'gn_sights'], name: 'PISTOL WHIP', desc: 'Guns are for hitting too. Crosses BRAWLER and GUNSLINGER.', cost: 2, fx: { meleeDmg: 0.15, gunDmg: 0.08 } },
  { id: 'x_driveby', branch: 'gun', cross: true, col: 3.5, row: 4, needs: ['gn_quick', 'wh_drift'], name: 'DRIVE-BY', desc: 'One hand on the wheel. Crosses GUNSLINGER and WHEELMAN.', cost: 2, fx: { gunDmg: 0.1, carArmor: -0.1 } },
  { id: 'x_chop', branch: 'wheel', cross: true, col: 5.5, row: 3, needs: ['wh_panels', 'hu_bulk'], name: 'CHOP SHOP', desc: 'Scrap is money. Crosses WHEELMAN and HUSTLER.', cost: 2, fx: { cashMul: 0.1, carArmor: -0.08 } },
  { id: 'x_bribe', branch: 'hustler', cross: true, col: 7.5, row: 4, needs: ['hu_racket', 'gh_alibi'], name: 'BRIBED COPS', desc: 'An envelope at the koban. Crosses HUSTLER and GHOST.', cost: 2, fx: { heatMul: -0.1, wantedDecay: 0.15 } },
];

export const SKILLS: SkillNode[] = DEFS.map((d) => {
  const t = TIER[d.row];
  const n: SkillNode = { ...d, cost: d.cost ?? t.cost, minLevel: d.minLevel ?? t.lv, apply: (s) => applyFx(s, n.fx) };
  return n;
});

const BY_ID = new Map(SKILLS.map((n) => [n.id, n]));
export const skill = (id: string): SkillNode | undefined => BY_ID.get(id);

export type SkillStatus = 'owned' | 'available' | 'points' | 'level' | 'needs' | 'sealed';

/** Why a node can or cannot be bought, in priority order. */
export function skillStatus(id: string, owned: Set<string>, level: number, points: number): SkillStatus {
  const n = BY_ID.get(id);
  if (!n) return 'needs';
  if (owned.has(id)) return 'owned';
  if (n.capstone && SKILLS.some((o) => o.capstone && owned.has(o.id))) return 'sealed';
  if (level < n.minLevel) return 'level';
  if (n.needs.length && !(n.all ? n.needs.every((x) => owned.has(x)) : n.needs.some((x) => owned.has(x)))) return 'needs';
  if (points < n.cost) return 'points';
  return 'available';
}

export function canBuy(id: string, owned: Set<string>, level: number, points: number): boolean {
  return skillStatus(id, owned, level, points) === 'available';
}

/** The capstone already taken, if any. */
export function ownedCapstone(owned: Set<string>): SkillNode | undefined {
  return SKILLS.find((n) => n.capstone && owned.has(n.id));
}

export function applySkills(stats: Stats, owned: Set<string>): Stats {
  for (const n of SKILLS) if (owned.has(n.id)) n.apply(stats);
  return stats;
}

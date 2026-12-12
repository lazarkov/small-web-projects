/**
 * The addiction score of a playtest round: reads every war in a directory
 * (written by play.ts) and scores how well the game hooks a player, 0-100.
 *
 *   npx tsx scripts/sim/metrics.ts [dir] [--json]
 *
 * Parts (weights):
 *   onboarding 15   the first 3 waves are won and leave few cities lost
 *   winRate    15   about 1 war in 10 is won (peak at 10%, 0 at 0% or >=50%)
 *   diversity  10   the winning wars took different routes (research order, units)
 *   tension    15   waves that were close: low city health or forces, yet held
 *   tradeoffs  10   turns where several kinds of choice were affordable but not all
 *   cadence    10   something new (tier, unit, world) arrives every 1-3 waves
 *   depth      10   wars last long enough to matter (median waves 8-20)
 *   oneMore    15   the players' own "one more game?" rating (0-10)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : (process.env.EI_GAMES ?? '/tmp/ei-games');
const asJson = process.argv.includes('--json');

interface G {
  name: string;
  save: { over: string | null; wave: number; research: Record<string, number> };
  log: Record<string, unknown>[];
  ratings: Record<string, string>;
}

const games: G[] = readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as G)
  .filter((g) => g.log.some((l) => l.t === 'battle'));

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

const battles = (g: G) => g.log.filter((l) => l.t === 'battle') as Record<string, number & string & boolean>[];
const plans = (g: G) => g.log.filter((l) => l.t === 'plan') as Record<string, unknown>[];

// onboarding: waves 1-3 won with at most 3 cities lost across them
const onboardEach = games.map((g) => {
  const b = battles(g).filter((x) => x.wave <= 3);
  if (!b.length) return 0;
  const won = b.filter((x) => x.won).length / b.length;
  const fell = b.reduce((a, x) => a + (x.citiesFallen as number), 0);
  return won * clamp(1 - Math.max(0, fell - 3) / 9);
});
const onboarding = onboardEach.reduce((a, x) => a + x, 0) / (games.length || 1);

const finished = games.filter((g) => g.save.over);
const wins = games.filter((g) => g.save.over === 'won');
const rate = finished.length ? wins.length / finished.length : 0;
const winRate = rate <= 0.1 ? rate / 0.1 : clamp(1 - (rate - 0.1) / 0.4);

// diversity: how different the winners' strategies were
function signature(g: G): string[] {
  const acts = plans(g).flatMap((p) => p.actions as string[]);
  const research = acts.filter((a) => a.startsWith('research')).map((a) => a.split(/\s+/)[1]);
  const order = [...new Set(research)].slice(0, 4).join('>');
  const units = [...new Set(acts.filter((a) => a.startsWith('deploy')).map((a) => a.split(/\s+/)[1]))].sort().join('+');
  const assaults = [...new Set(acts.filter((a) => a.startsWith('assault')).map((a) => a.split(/\s+/)[1]))].join('>');
  return [order, units, assaults];
}
let diversity = 0;
if (wins.length >= 2) {
  let diff = 0;
  let pairs = 0;
  const sigs = wins.map(signature);
  for (let i = 0; i < sigs.length; i++)
    for (let j = i + 1; j < sigs.length; j++) {
      pairs++;
      diff += sigs[i].filter((x, k) => x !== sigs[j][k]).length / 3;
    }
  diversity = diff / pairs;
} else if (wins.length === 1) diversity = 0.3;
// winners aside, how many distinct opening research orders did all players try
const openings = new Set(games.map((g) => signature(g)[0].split('>').slice(0, 3).join('>'))).size;
diversity = clamp(diversity * 0.7 + (openings / Math.max(games.length, 1)) * 0.3);

// tension: share of waves after the 3rd that were close calls but held
const later = games.flatMap((g) => battles(g).filter((x) => x.wave > 3));
const close = later.filter((x) => (x.lowestCities as number) < 0.85 || (x.lowestForces as number) < 0.5 || (x.citiesFallen as number) >= 1);
const blowouts = later.filter((x) => !x.won || (x.citiesFallen as number) >= 4);
const closeShare = later.length ? close.length / later.length : 0;
const blowShare = later.length ? blowouts.length / later.length : 0;
// best when about 60% of waves are close and few are routs
const tension = clamp(1 - Math.abs(closeShare - 0.6) / 0.6) * clamp(1 - Math.max(0, blowShare - 0.15) * 2);

// trade-offs: turns with >=2 kinds of affordable choice, where the player could not take them all
const turns = games.flatMap((g) => plans(g).filter((p) => (p.wave as number) > 2));
const hard = turns.filter((p) => (p.optionKinds as string[]).length >= 2 && p.leftWanting);
const tradeoffs = turns.length ? clamp((hard.length / turns.length) / 0.6) : 0;

// cadence: waves between new things (a research tier or a new unit kind or a freed world)
const gaps: number[] = [];
for (const g of games) {
  let last = 0;
  const seen = new Set<string>();
  for (const p of plans(g)) {
    const acts = p.actions as string[];
    const fresh = acts.some((a) => a.startsWith('research') || a.startsWith('assault') || (a.startsWith('deploy') && !seen.has(a.split(/\s+/)[1])));
    for (const a of acts) if (a.startsWith('deploy')) seen.add(a.split(/\s+/)[1]);
    if (fresh) {
      gaps.push((p.wave as number) - last);
      last = p.wave as number;
    }
  }
}
const mg = gaps.length ? gaps.reduce((a, x) => a + x, 0) / gaps.length : 9;
const cadence = mg <= 3 ? clamp(mg / 1) : clamp(1 - (mg - 3) / 4);

// depth: median war length
const lengths = games.map((g) => battles(g).length);
const ml = median(lengths);
const depth = ml < 8 ? clamp(ml / 8) : ml <= 20 ? 1 : clamp(1 - (ml - 20) / 20);

// one more game?: the players' rating
const rated = games.map((g) => Number(g.ratings.oneMore)).filter((x) => Number.isFinite(x));
const oneMore = rated.length ? clamp(rated.reduce((a, x) => a + x, 0) / rated.length / 10) : 0;

const parts = {
  onboarding: [onboarding, 15],
  winRate: [winRate, 15],
  diversity: [diversity, 10],
  tension: [tension, 15],
  tradeoffs: [tradeoffs, 10],
  cadence: [cadence, 10],
  depth: [depth, 10],
  oneMore: [oneMore, 15],
} as const;
const score = Object.values(parts).reduce((a, [v, w]) => a + v * w, 0);

const report = {
  score: Math.round(score * 10) / 10,
  parts: Object.fromEntries(Object.entries(parts).map(([k, [v, w]]) => [k, Math.round(v * w * 10) / 10])),
  facts: {
    games: games.length,
    finished: finished.length,
    wins: wins.length,
    winRate: Math.round(rate * 100),
    medianWaves: ml,
    closeShare: Math.round(closeShare * 100),
    blowoutShare: Math.round(blowShare * 100),
    tradeoffTurns: `${hard.length}/${turns.length}`,
    meanGap: Math.round(mg * 10) / 10,
    oneMore: rated,
    winners: wins.map((g) => `${g.name}: ${signature(g).join(' | ')}`),
    endings: games.map((g) => `${g.name}: ${g.save.over ?? 'unfinished'} at wave ${g.save.wave}`),
  },
};
console.log(asJson ? JSON.stringify(report) : JSON.stringify(report, null, 2));

/** The game's name, in one place: change it here and everywhere follows. */
export const TITLE = 'EARTH INVADERS';
export const SAVE_KEY = 'ios-save-v2';
export const HISCORE_KEY = 'ios-hiscore';

export type Difficulty = 'normal' | 'hard';

/** What changes between Normal and Hard. */
export const DIFFICULTY: Record<Difficulty, {
  label: string;
  /** Days earned, multiplier. */
  income: number;
  /** Alien tech gained per wave. */
  alienPace: number;
  /** Size of alien waves, multiplier. */
  waveSize: number;
  /** Days to start with. */
  startDays: number;
}> = {
  normal: { label: 'NORMAL', income: 1, alienPace: 1, waveSize: 1, startDays: 240 },
  hard: { label: 'HARD', income: 0.8, alienPace: 1.4, waveSize: 1.3, startDays: 180 },
};

/** Calendar days that pass with each wave. */
export const DAYS_PER_WAVE = 91;
/** Waves of Earth defence before humanity can strike back. */
export const DEFENCE_WAVES = 5;
/** Cities lost before the war is lost: half of them. */
export const CITIES_TO_LOSE = 12;
/**
 * Civil defence: once this many cities have fallen in one defence wave, the
 * rest of Earth's cities dig in and none can fall until the wave is over
 * (they can be bombed down to DUG_IN_HP, no lower). A bad wave costs a lot,
 * but never the whole war: failure is gradual, and there is a turn left to
 * change course (a strike, a sacrifice, a new line of research).
 */
export const CITY_FALL_CAP = 3;
export const DUG_IN_HP = 15;

export const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Health every standing city rebuilds between waves (of 100). Fallen cities stay fallen. */
export const CITY_REPAIR = 20;
/** Every assault stage won rebuilds one fallen city, at this health: the offensive is the way back. */
export const LIBERATED_CITY_HP = 50;

/** Earth mobilises: extra days of mission pay for each defence wave held, up to a cap. */
export const MOBILISATION = 15;
export const MOBILISATION_CAP = 12;

/** Satellites we suggest in each sector a wave will come over. */
export const SUGGESTED_DEFENCE = 2;

/** Deep Radar, the first thing to research: cheap, so it can come before any defence. */
export const RADAR_COST = 50;

/** Share of the cost of units lost defending Earth that comes back as salvage after the wave. */
export const SALVAGE = 0.5;

/**
 * The front: every raid on Earth is staged from the Moon and fed by Mars.
 * Each of them freed makes every later wave on Earth this much smaller, and
 * every assault stage won against them counts its share at once.
 */
export const FRONT_RELIEF = 0.25;
/** The Moon's garrison, against a full assault force: the first strike is meant to be reachable. */
export const MOON_GARRISON = 0.6;
/** The Moon's station core, against the fortresses' beyond: a forward base, so freeing it is a step up from its first stage, not a wall. */
export const MOON_CORE = 0.45;

/**
 * Orbital transfers burn fuel: a satellite or platform moves free to a
 * neighbouring sector of where it began the turn, and pays this share of
 * its cost for every sector farther. Where you build is a commitment; the
 * fleet is what flies anywhere.
 */
export const MOVE_FUEL = 0.2;

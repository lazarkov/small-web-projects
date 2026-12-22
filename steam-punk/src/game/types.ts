/** Who a character is. */
export const KIND = { player: 0, ped: 1, cop: 2, yakuza: 3, biker: 4, swat: 5, soldier: 6 } as const;

/** The law: patrol cops, the riot squad (4 stars) and the army (5 stars). They see crimes, chase and give up together. */
export const isLaw = (kind: number): boolean => kind === KIND.cop || kind === KIND.swat || kind === KIND.soldier;

/**
 * Walk-cycle phase per second at a given speed (radians, one full cycle = two steps). Longer, slower
 * strides the faster you go, like a person: about 0.9 cycles/s at a stroll, 1.4 at a sprint.
 */
export const strideRate = (speed: number): number => (speed * 7.1) / (1 + speed * 0.77);

/** What a character is doing. */
export const ST = { walk: 0, flee: 1, chase: 2, down: 3, dead: 4, inCar: 5, idle: 6, enter: 7 } as const;

/** Car AI modes. */
export const AI = { none: 0, traffic: 1, chase: 2, parked: 3, wreck: 4, flee: 5 } as const;

/**
 * The arsenal, modelled on real-world guns (the classic counter-terror shooter line-up) plus grenades and
 * a rocket launcher. Ids are stable: saves, shops and pickups use them.
 */
export const WEAPON = {
  fists: 0, knife: 1, pistol: 2, smg: 3, deagle: 4, shotgun: 5, sniper: 6, ak47: 7, m4: 8, grenade: 9, rpg: 10,
} as const;

export interface WeaponSpec {
  name: string;
  melee: boolean;
  damage: number;
  cooldown: number;
  range: number;
  spread: number;
  /** Rounds in a fresh gun (and in a box of ammo). */
  ammo: number;
  color: string;
  /** Pellets per shot (shotgun), default 1. */
  pellets?: number;
  /** Not a bullet: a thrown grenade or a rocket (src/game/army.ts projectiles). */
  projectile?: 'grenade' | 'rocket';
  /** Screen kick for the shooter. */
  kick?: number;
}

export const WEAPONS: WeaponSpec[] = [
  { name: 'FISTS', melee: true, damage: 12, cooldown: 0.34, range: 1.3, spread: 0, ammo: 0, color: '#ffffff' },
  { name: 'KNIFE', melee: true, damage: 34, cooldown: 0.42, range: 1.6, spread: 0, ammo: 0, color: '#d8dde6' },
  { name: 'GLOCK-18', melee: false, damage: 22, cooldown: 0.2, range: 36, spread: 0.045, ammo: 40, color: '#38f0ff' },
  { name: 'MP5', melee: false, damage: 15, cooldown: 0.075, range: 32, spread: 0.085, ammo: 120, color: '#7dff6a' },
  { name: 'DESERT EAGLE', melee: false, damage: 52, cooldown: 0.42, range: 44, spread: 0.03, ammo: 21, color: '#e8e4f0', kick: 0.12 },
  { name: 'NOVA SHOTGUN', melee: false, damage: 13, cooldown: 0.8, range: 15, spread: 0.07, ammo: 24, color: '#ffb38a', pellets: 8, kick: 0.18 },
  { name: 'AWP', melee: false, damage: 120, cooldown: 1.35, range: 72, spread: 0.002, ammo: 10, color: '#8aff9a', kick: 0.25 },
  { name: 'AK-47', melee: false, damage: 30, cooldown: 0.1, range: 44, spread: 0.06, ammo: 90, color: '#ffcc66', kick: 0.04 },
  { name: 'M4A4', melee: false, damage: 25, cooldown: 0.088, range: 46, spread: 0.04, ammo: 90, color: '#9ec8ff', kick: 0.03 },
  { name: 'HE GRENADE', melee: false, damage: 110, cooldown: 0.9, range: 18, spread: 0, ammo: 5, color: '#a8d060', projectile: 'grenade' },
  { name: 'RPG-7', melee: false, damage: 180, cooldown: 1.6, range: 70, spread: 0.01, ammo: 4, color: '#ff7a3a', projectile: 'rocket', kick: 0.3 },
];
/** Fresh ammo array (fists owned, nothing else). Keep in step with WEAPONS. */
export const noAmmo = (): number[] => WEAPONS.map((_, i) => (i === 0 ? 1 : 0));

export interface Char {
  id: number;
  active: boolean;
  kind: number;
  state: number;
  stateT: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  hp: number;
  armor: number;
  speed: number;
  /** Walk graph edge being followed, and which side of the street (+1/-1). */
  edge: number;
  side: number;
  tx: number;
  tz: number;
  weapon: number;
  ammo: number;
  cooldown: number;
  attackT: number;
  /** Bare-handed combo: the move being thrown (1-based into MOVES, 0 none), chain step, window left. */
  move: number;
  combo: number;
  comboT: number;
  anim: number;
  hitT: number;
  shirt: number;
  pants: number;
  skin: number;
  hair: number;
  hat: boolean;
  car: Car | null;
  /** Turned on the player (gangs, cops, peds who fight back). */
  hostile: boolean;
  fx: number;
  fz: number;
  /** Seconds the cop has been holding the player (busted at 1). */
  grabT: number;
  seed: number;
  /** 0 = the city; 1 = inside the current interior (src/interior). Only the player's room is simulated. */
  room: number;
  /** Display name for staff indoors (enemy health bar); '' for nobodies. */
  name: string;
  /** Appearance variant, meaning owned by src/game/looks.ts (outfit style, accessory). */
  look: number;
  look2: number;
  /** Street life (chars.ts): seconds left of a pause (>0), or waiting at a kerb to cross (<0). */
  pause: number;
  /** Street life: 1 while crossing to the start of `edge`, 0 while walking along it. */
  leg: number;
}

/** The player's full health (the HUD bar is scaled to this). */
export const PLAYER_HP = 200;

/** What the game asks of a collision grid: the city Grid and an interior RoomGrid both fit. */
export interface WorldGrid {
  at(x: number, z: number): number;
  solid(x: number, z: number): boolean;
  blocked(x: number, z: number, r: number): boolean;
  ray(ax: number, az: number, bx: number, bz: number): number;
}

export interface CarSpec {
  name: string;
  len: number;
  wid: number;
  /** Where the brass chimney sits: its foot is 0.63 + 0.62 * height above the road (steam: cars.ts). */
  height: number;
  accel: number;
  max: number;
  grip: number;
  hp: number;
  /** Cabin length as a share of the body, and how far back its centre sits (the renderer's shapes are in actors.ts). */
  cabin: number;
  cabinBack: number;
}

/** Japanese street cars (src/render/actors.ts draws each type with its own silhouette). */
export const CARS: CarSpec[] = [
  { name: 'KEI WAGON', len: 3.4, wid: 1.48, height: 1.71, accel: 8, max: 20, grip: 7, hp: 70, cabin: 0.72, cabinBack: 0.13 },
  { name: 'SEDAN', len: 4.7, wid: 1.8, height: 0.31, accel: 10, max: 27, grip: 7.5, hp: 100, cabin: 0.44, cabinBack: 0.05 },
  { name: 'TAXI', len: 4.4, wid: 1.7, height: 0.47, accel: 9.5, max: 25, grip: 7.5, hp: 100, cabin: 0.62, cabinBack: 0.05 },
  { name: 'VAN', len: 4.7, wid: 1.7, height: 1.92, accel: 7, max: 21, grip: 6, hp: 140, cabin: 0.9, cabinBack: -0.03 },
  { name: 'BRASS ROCKET', len: 4.3, wid: 1.85, height: 0.11, accel: 15, max: 36, grip: 8.5, hp: 90, cabin: 0.34, cabinBack: 0.12 },
  { name: 'PATROL CAR', len: 4.8, wid: 1.8, height: 0.31, accel: 13, max: 33, grip: 8.5, hp: 150, cabin: 0.44, cabinBack: 0.05 },
  { name: 'GANG CRUISER', len: 5.0, wid: 1.9, height: 0.31, accel: 11, max: 29, grip: 7, hp: 130, cabin: 0.4, cabinBack: 0.1 },
  { name: 'KEI TRUCK', len: 3.4, wid: 1.48, height: 0.03, accel: 7.5, max: 19, grip: 6.5, hp: 75, cabin: 0.32, cabinBack: -0.33 },
  { name: 'HYBRID', len: 4.55, wid: 1.76, height: 0.27, accel: 9, max: 26, grip: 7.5, hp: 95, cabin: 0.5, cabinBack: 0.04 },
  { name: 'RIOT VAN', len: 5.3, wid: 2.0, height: 1.95, accel: 9, max: 25, grip: 7, hp: 340, cabin: 0.92, cabinBack: -0.02 },
  { name: 'STEAM TANK', len: 5.8, wid: 2.7, height: 0.9, accel: 5, max: 11, grip: 14, hp: 650, cabin: 0.4, cabinBack: 0.1 },
];
export const CAR = { kei: 0, sedan: 1, taxi: 2, van: 3, rocket: 4, police: 5, gang: 6, keiTruck: 7, hatch: 8, swatVan: 9, tank: 10 } as const;
/** Cars of the law (they chase with sirens, show on the minimap as police). */
export const isLawCar = (type: number): boolean => type === CAR.police || type === CAR.swatVan || type === CAR.tank;

export interface Car {
  id: number;
  active: boolean;
  type: number;
  spec: CarSpec;
  x: number;
  z: number;
  heading: number;
  vx: number;
  vz: number;
  angVel: number;
  steer: number;
  hp: number;
  driver: Char | null;
  ai: number;
  edge: number;
  color: number;
  burnT: number;
  stuckT: number;
  reverseT: number;
  siren: boolean;
  /** Stable 0..1 for per-car variety. */
  seed: number;
  /** Seconds since the player last drove it (keeps the car from despawning). */
  touched: number;
  /** Who last damaged it (gets the points when it blows). */
  lastHit: Char | null;
  /** Traffic AI (cars.ts): the edge after `edge` (chosen early so the car can slow for the corner), and seconds left of an overtake. */
  next: number;
  pass: number;
  /** How far toward the centre line the car pulls out while `pass` lasts. */
  passShift: number;
  /** Traffic AI: tries at getting unstuck (back up, go round) since it last drove freely. */
  fails: number;
  /** Traffic AI: seconds spent giving way to people crossing in front (they stop stepping out once it is waiting). */
  yieldT: number;
  /** Traffic AI: seconds waiting at the mouth of a single-track street for an oncoming car to come out. */
  waitT: number;
  /** Tanks: the turret's world angle and seconds until the cannon is ready again. */
  turret: number;
  gunT: number;
}

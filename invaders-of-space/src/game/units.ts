import type { FieldId } from './tech';

/**
 * Everything that fights. Humanity's side comes in three generations:
 * satellites (now), orbital platforms (next), and a space fleet of
 * capital ships (the third). The aliens grow their own generations.
 */

export type Layer = 'low' | 'high' | 'fleet';
export type Weapon = 'gun' | 'laser' | 'rail' | 'missile' | 'ion' | 'none';

export type HumanKind =
  | 'ksat' | 'lsat' | 'shsat' | 'sensor'
  | 'station' | 'rail' | 'mines' | 'hive'
  | 'wing' | 'frigate' | 'ion' | 'destroyer' | 'carrier';

export interface HumanDef {
  kind: HumanKind;
  name: string;
  gen: 1 | 2 | 3;
  layer: Layer;
  cost: number;
  hp: number;
  range: number;
  dmg: number;
  /** Shots a second (beams: damage ticks). */
  rate: number;
  weapon: Weapon;
  /** Fleets only: units a second. */
  speed: number;
  needs: [FieldId, number] | null;
  text: string;
}

export const HUMAN: Record<HumanKind, HumanDef> = {
  ksat: { kind: 'ksat', name: 'KINETIC SAT', gen: 1, layer: 'low', cost: 30, hp: 24, range: 8, dmg: 3, rate: 2, weapon: 'gun', speed: 0, needs: null, text: 'Cheap gun satellite. Shreds small craft' },
  lsat: { kind: 'lsat', name: 'LASER SAT', gen: 1, layer: 'low', cost: 55, hp: 18, range: 9.5, dmg: 2.6, rate: 5, weapon: 'laser', speed: 0, needs: ['orbital', 1], text: 'Beam that never misses' },
  shsat: { kind: 'shsat', name: 'SHIELD SAT', gen: 1, layer: 'low', cost: 60, hp: 30, range: 0, dmg: 0, rate: 0, weapon: 'none', speed: 0, needs: ['orbital', 2], text: "Shields the sector's cities: soaks 60 damage a wave" },
  sensor: { kind: 'sensor', name: 'SENSOR SAT', gen: 1, layer: 'high', cost: 35, hp: 14, range: 0, dmg: 0, rate: 0, weapon: 'none', speed: 0, needs: ['orbital', 3], text: 'Sector defences +25% range; early warning' },
  station: { kind: 'station', name: 'BATTLE STATION', gen: 2, layer: 'high', cost: 160, hp: 240, range: 11, dmg: 5, rate: 3, weapon: 'gun', speed: 0, needs: ['platforms', 1], text: 'Armoured gun ring. Gunships, cruisers and swarmers over its sector go for it first, so the satellites under it live' },
  rail: { kind: 'rail', name: 'RAIL PLATFORM', gen: 2, layer: 'high', cost: 140, hp: 90, range: 19, dmg: 45, rate: 0.35, weapon: 'rail', speed: 0, needs: ['platforms', 2], text: 'Long-range railgun. Cracks big ships' },
  mines: { kind: 'mines', name: 'MINEFIELD', gen: 2, layer: 'low', cost: 70, hp: 60, range: 3.5, dmg: 30, rate: 0.5, weapon: 'none', speed: 0, needs: ['platforms', 3], text: 'Blasts anything that comes close' },
  hive: { kind: 'hive', name: 'DRONE HIVE', gen: 2, layer: 'high', cost: 180, hp: 120, range: 13, dmg: 2, rate: 2.5, weapon: 'gun', speed: 0, needs: ['platforms', 4], text: 'Launches hunter drones across the sector' },
  wing: { kind: 'wing', name: 'INTERCEPTOR WING', gen: 3, layer: 'fleet', cost: 100, hp: 60, range: 5, dmg: 2, rate: 6, weapon: 'gun', speed: 9, needs: ['fleet', 1], text: 'Five fast fighters. Hunt swarmers' },
  frigate: { kind: 'frigate', name: 'ASSAULT FRIGATE', gen: 3, layer: 'fleet', cost: 170, hp: 170, range: 8, dmg: 5, rate: 2.5, weapon: 'gun', speed: 4.5, needs: ['fleet', 2], text: 'The line ship of the fleet' },
  ion: { kind: 'ion', name: 'ION FRIGATE', gen: 3, layer: 'fleet', cost: 240, hp: 130, range: 14, dmg: 7, rate: 4, weapon: 'ion', speed: 3.8, needs: ['fleet', 3], text: 'Ion beam that burns capital ships' },
  destroyer: { kind: 'destroyer', name: 'DESTROYER', gen: 3, layer: 'fleet', cost: 400, hp: 450, range: 11, dmg: 9, rate: 3, weapon: 'missile', speed: 3.2, needs: ['fleet', 4], text: 'Missile batteries and heavy armour' },
  carrier: { kind: 'carrier', name: 'CARRIER', gen: 3, layer: 'fleet', cost: 650, hp: 850, range: 10, dmg: 3, rate: 3, weapon: 'gun', speed: 2.6, needs: ['fleet', 5], text: 'Launches fighters, repairs the fleet' },
};

export const HUMAN_KINDS = Object.keys(HUMAN) as HumanKind[];

/** Places in each sector for each layer (fleets are not limited). */
export const SLOTS: Record<Exclude<Layer, 'fleet'>, number> = { low: 6, high: 3 };

export type AlienKind = 'swarmer' | 'bomber' | 'raider' | 'gunship' | 'brood' | 'cruiser' | 'siege' | 'turret' | 'core' | 'mother';

export interface AlienDef {
  kind: AlienKind;
  name: string;
  hp: number;
  speed: number;
  range: number;
  dmg: number;
  rate: number;
  /** What it goes for: our units, or the cities below. */
  goes: 'units' | 'cities' | 'both' | 'none';
  /** Wave budget points. */
  points: number;
  /** Days bought by destroying it. */
  days: number;
  /** Alien tech level it first appears at. */
  tech: number;
  size: number;
}

export const ALIEN: Record<AlienKind, AlienDef> = {
  swarmer: { kind: 'swarmer', name: 'SWARMER', hp: 6, speed: 7, range: 3, dmg: 1.5, rate: 2, goes: 'units', points: 1, days: 1, tech: 0, size: 0.3 },
  bomber: { kind: 'bomber', name: 'BOMBER', hp: 16, speed: 3.4, range: 3, dmg: 9, rate: 0.6, goes: 'cities', points: 2, days: 2, tech: 0, size: 0.5 },
  raider: { kind: 'raider', name: 'RAIDER', hp: 28, speed: 4.5, range: 5, dmg: 3, rate: 2, goes: 'both', points: 3, days: 3, tech: 4, size: 0.6 },
  gunship: { kind: 'gunship', name: 'GUNSHIP', hp: 80, speed: 2.8, range: 7, dmg: 6, rate: 2, goes: 'units', points: 7, days: 5, tech: 8, size: 0.9 },
  brood: { kind: 'brood', name: 'BROOD CARRIER', hp: 220, speed: 1.8, range: 0, dmg: 0, rate: 0, goes: 'none', points: 16, days: 12, tech: 12, size: 1.6 },
  cruiser: { kind: 'cruiser', name: 'CRUISER', hp: 520, speed: 1.6, range: 12, dmg: 13, rate: 1.5, goes: 'both', points: 30, days: 25, tech: 18, size: 2.2 },
  siege: { kind: 'siege', name: 'SIEGE SHIP', hp: 320, speed: 1.3, range: 19, dmg: 18, rate: 0.4, goes: 'cities', points: 26, days: 20, tech: 24, size: 2 },
  turret: { kind: 'turret', name: 'DEFENCE SPIRE', hp: 160, speed: 0, range: 10, dmg: 6, rate: 1.5, goes: 'units', points: 0, days: 6, tech: 99, size: 1 },
  core: { kind: 'core', name: 'STATION CORE', hp: 900, speed: 0, range: 12, dmg: 10, rate: 1, goes: 'units', points: 0, days: 60, tech: 99, size: 2.4 },
  mother: { kind: 'mother', name: 'MOTHERSHIP CORE', hp: 4000, speed: 0, range: 16, dmg: 16, rate: 2, goes: 'units', points: 0, days: 300, tech: 99, size: 4 },
};

/** Alien kinds that come in waves (not the fixed defences). */
export const WAVE_KINDS: AlienKind[] = ['swarmer', 'bomber', 'raider', 'gunship', 'brood', 'cruiser', 'siege'];

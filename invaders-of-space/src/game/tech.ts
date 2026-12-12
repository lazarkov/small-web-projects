/**
 * Research: six fields of five tiers. Orbital, Platforms and Fleet are
 * humanity's three generations of defence: each opens with the first tier
 * of the one before (Laser Sats open Platforms, Battle Stations the Fleet),
 * so a player who commits can reach the Moon by wave 6-8.
 */

export type FieldId = 'orbital' | 'platforms' | 'fleet' | 'propulsion' | 'industry' | 'intel';

export interface Tier {
  name: string;
  text: string;
}

export interface Field {
  id: FieldId;
  name: string;
  color: string;
  /** Another field's tier needed before this field's first tier. */
  after?: [FieldId, number];
  tiers: Tier[];
}

export const TIER_COST = [90, 170, 270, 400, 580];

export const FIELDS: Field[] = [
  {
    id: 'orbital', name: 'GEN 1: ORBITAL', color: '#55ff55',
    tiers: [
      { name: 'LASER SATS', text: 'Unlocks Laser Sat' },
      { name: 'SHIELD SATS', text: 'Unlocks Shield Sat' },
      { name: 'SENSOR SATS', text: 'Unlocks Sensor Sat' },
      { name: 'HARDENED SATS', text: 'Satellites +50% armour' },
      { name: 'OVERCLOCK', text: 'Satellites fire 30% faster' },
    ],
  },
  {
    id: 'platforms', name: 'GEN 2: PLATFORMS', color: '#55ccff', after: ['orbital', 1],
    tiers: [
      { name: 'BATTLE STATIONS', text: 'Unlocks Battle Station: the answer to gunships, it draws their fire off your satellites' },
      { name: 'RAILGUNS', text: 'Unlocks Rail Platform' },
      { name: 'MINEFIELDS', text: 'Unlocks Minefield' },
      { name: 'DRONE HIVES', text: 'Unlocks Drone Hive' },
      { name: 'FUSION REACTORS', text: 'Platforms +40% damage' },
    ],
  },
  {
    id: 'fleet', name: 'GEN 3: FLEET', color: '#ffcc33', after: ['platforms', 1],
    tiers: [
      { name: 'SHIPYARDS', text: 'Unlocks Interceptor Wings' },
      { name: 'FRIGATES', text: 'Unlocks Assault Frigates' },
      { name: 'ION CANNONS', text: 'Unlocks Ion Frigates' },
      { name: 'DESTROYERS', text: 'Unlocks Destroyers' },
      { name: 'CARRIERS', text: 'Unlocks Carriers' },
    ],
  },
  {
    id: 'propulsion', name: 'PROPULSION', color: '#ff77ff',
    tiers: [
      { name: 'LUNAR TRANSIT', text: 'Your fleet can attack the Moon, once Earth has held 5 waves' },
      { name: 'ION DRIVE', text: 'Reach Mars, Venus, Mercury' },
      { name: 'FUSION TORCH', text: 'Reach Ceres, Jupiter and, once Mars is free, the Mothership' },
      { name: 'ANTIMATTER', text: 'Reach Saturn and Neptune (optional worlds)' },
      { name: 'WARP LANCE', text: 'Reach Pluto (its base weakens the Mothership)' },
    ],
  },
  {
    id: 'industry', name: 'INDUSTRY', color: '#ffffff',
    tiers: [
      { name: 'AUTOMATION', text: '+15% days from every wave' },
      { name: 'ORBITAL FOUNDRY', text: 'Everything costs 15% less' },
      { name: 'MASS DRIVERS', text: 'Deploys arrive twice as fast' },
      { name: 'FUSION GRID', text: '+25% more days' },
      { name: 'CHRONOFORGE', text: '+30% more days' },
    ],
  },
  {
    id: 'intel', name: 'INTEL', color: '#cc77ff',
    tiers: [
      { name: 'DEEP RADAR', text: 'See which sectors the next wave will come over, how many ships, how many hunt satellites, and the damage a second each sector needs to hold. Without it wave 1 comes in blind: research this first' },
      { name: 'SIGNAL ANALYSIS', text: "See when each group arrives, each sector's make-up by kind, and alien tech" },
      { name: 'WEAK SPOTS', text: '+20% damage to everything alien' },
      { name: 'CODEBREAK', text: 'Alien tech grows 30% slower' },
      { name: 'SCHEMATICS', text: 'Station and Mothership cores take +50%' },
    ],
  },
];

export const field = (id: FieldId): Field => FIELDS.find((f) => f.id === id)!;

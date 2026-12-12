import type { PlanetId } from '../solar/model';

/**
 * The places the war is fought over. Aliens hold stations only on solid
 * worlds; the gas and ice giants carry them on their moons.
 */

export type WorldId = 'earth' | 'moon' | 'mercury' | 'venus' | 'mars' | 'ceres' | 'ganymede' | 'titan' | 'triton' | 'pluto' | 'mothership';

export interface WorldDef {
  id: WorldId;
  name: string;
  /** Where it is on the map: the planet it is, or the one it circles. */
  near: PlanetId | 'moon' | 'belt' | 'beyond';
  /** Propulsion tier needed to reach it. */
  reach: number;
  /** Assault waves to take it; the last one is against its station. */
  stages: number;
  /** Must be freed before this one can be attacked. */
  after?: WorldId;
  optional?: boolean;
  /** What a human station here gives. */
  station: string;
  /** The wave's backdrop: the ground below and the sky's big body. */
  ground: { map?: string; colors: string[]; radius: number };
  sky?: { planet: PlanetId | 'earth' | 'sun'; size: number };
  story: string;
}

export const WORLDS: WorldDef[] = [
  {
    id: 'earth', name: 'EARTH', near: 'earth', reach: 0, stages: 0,
    station: 'HOME', ground: { map: 'textures/earth_day_4096.jpg', colors: [], radius: 1 },
    story: 'Home. Eight billion people and six great cities under the shield.',
  },
  {
    id: 'moon', name: 'THE MOON', near: 'moon', reach: 1, stages: 2,
    station: 'STAGING BASE: every later wave on Earth 25% smaller (half of it after stage 1), and warships cost 15% less',
    ground: { map: 'textures/moon_1024.jpg', colors: [], radius: 0.27 }, sky: { planet: 'earth', size: 1 },
    story: 'Their nearest base, dug into the craters. Every raid on Earth starts here: every stage won shrinks the waves, freeing it by a quarter. Its station core is a forward base, lighter than the fortresses beyond.',
  },
  {
    id: 'mars', name: 'MARS', near: 'mars', reach: 2, stages: 3, after: 'moon',
    station: 'TERRAFORM: every later wave on Earth another 25% smaller (a third of it per stage won), and +25 days a wave',
    ground: { map: 'textures/solar/mars.jpg', colors: [], radius: 0.53 }, sky: { planet: 'sun', size: 0.6 },
    story: 'The red fortress. Their factories run under Olympus Mons.',
  },
  {
    id: 'venus', name: 'VENUS', near: 'venus', reach: 2, stages: 2, after: 'moon', optional: true,
    station: 'CLOUD LABS: research costs 15% less',
    ground: { map: 'textures/solar/venus_atmosphere.jpg', colors: [], radius: 0.95 }, sky: { planet: 'sun', size: 1.3 },
    story: 'A floating station above the acid clouds, studying something.',
  },
  {
    id: 'mercury', name: 'MERCURY', near: 'mercury', reach: 2, stages: 2, after: 'moon', optional: true,
    station: 'SOLAR FORGE: fire 10% faster',
    ground: { map: 'textures/solar/mercury.jpg', colors: [], radius: 0.38 }, sky: { planet: 'sun', size: 2.4 },
    story: 'A furnace world. Their solar collectors power the whole fleet.',
  },
  {
    id: 'ceres', name: 'CERES', near: 'belt', reach: 3, stages: 2, after: 'mars', optional: true,
    station: 'MINING: +15 days a wave',
    ground: { colors: ['#4a4744', '#6b6761', '#36332f', '#85807a'], radius: 0.07 }, sky: { planet: 'sun', size: 0.4 },
    story: 'A dwarf planet in the asteroid belt, hollowed into a mine.',
  },
  {
    id: 'ganymede', name: 'GANYMEDE', near: 'jupiter', reach: 3, stages: 3, after: 'ceres', optional: true,
    station: 'DEEP ARRAY: +1 ship every wave',
    ground: { colors: ['#5d564c', '#8a8174', '#3f3a33', '#a79d8f'], radius: 0.41 }, sky: { planet: 'jupiter', size: 3 },
    story: "Jupiter's largest moon. Their shipyard for the outer fleet.",
  },
  {
    id: 'titan', name: 'TITAN', near: 'saturn', reach: 4, stages: 3, after: 'ganymede', optional: true,
    station: 'FUEL DEPOT: ship +15% speed, +10 days',
    ground: { colors: ['#a8742c', '#c9913f', '#7d5520', '#e0ad5c'], radius: 0.4 }, sky: { planet: 'saturn', size: 2.6 },
    story: "Saturn's hazy moon, where their ships drink methane.",
  },
  {
    id: 'triton', name: 'TRITON', near: 'neptune', reach: 4, stages: 2, after: 'titan', optional: true,
    station: 'LISTENING POST: alien tech grows 15% slower',
    ground: { colors: ['#c7b8b2', '#e3d6d0', '#9e8d87', '#f2e9e4'], radius: 0.21 }, sky: { planet: 'neptune', size: 2.2 },
    story: "Neptune's backwards moon. Their relay to the mothership.",
  },
  {
    id: 'pluto', name: 'PLUTO', near: 'pluto', reach: 5, stages: 2, after: 'triton', optional: true,
    station: 'FORWARD BASE: Mothership -20% hull',
    ground: { colors: ['#b39b7f', '#e0cdb4', '#7a604a', '#efe4d4'], radius: 0.19 }, sky: { planet: 'sun', size: 0.15 },
    story: 'The last gate. Beyond it, the mothership waits.',
  },
  {
    // Once the Moon and Mars are lost, the Mothership comes in to finish Earth
    // itself: the war is won through the Moon, Mars and it. The outer worlds are
    // side wars for their stations.
    id: 'mothership', name: 'MOTHERSHIP', near: 'beyond', reach: 3, stages: 3, after: 'mars',
    station: 'VICTORY',
    ground: { colors: ['#1a1d22', '#2b3038', '#0e1013', '#3b414b'], radius: 4 },
    story: 'A ship the size of a planet. When Mars falls it leaves the Kuiper belt to finish Earth itself: destroy it and the war is won.',
  },
];

export const world = (id: WorldId): WorldDef => WORLDS.find((w) => w.id === id)!;

/** Map planets that stand for a world (clicking Jupiter picks Ganymede). */
export const WORLD_OF_PLANET: Partial<Record<string, WorldId>> = {
  earth: 'earth', mercury: 'mercury', venus: 'venus', mars: 'mars', jupiter: 'ganymede', saturn: 'titan', neptune: 'triton', pluto: 'pluto', moon: 'moon',
};

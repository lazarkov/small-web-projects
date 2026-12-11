import type { CanvasTexture } from 'three';

import { isEnglish, num, t } from '../i18n';
import { FACTS, type PlanetFacts } from './facts';
import { bandTexture, rockyTexture } from './textures';

/**
 * The Solar System through time, as the stage and the panel read it: when
 * each planet formed, where it orbited, and how Earth and Mars looked.
 *
 * Formation windows follow the usual estimates (Jupiter first, within a few
 * million years; Mars in 2-4 million; Earth over some tens of millions).
 * Orbits follow two popular, still-debated models: the Grand Tack (Jupiter
 * drifting in to about 1.5 AU and back out, with Saturn, in the first few
 * million years) and the Nice model (Uranus and Neptune pushed outward,
 * about 4.1-4.0 billion years ago here). Treat both as illustrations.
 */

export type PlanetId = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune' | 'pluto';

export interface PlanetDef {
  id: PlanetId;
  name: string;
  /** Radius in Earth radii. */
  radius: number;
  color: number;
  texture?: () => CanvasTexture;
  /** Starting angle on its orbit. */
  phase: number;
  /** [from, to]: the years (negative: years ago) over which it gathered its mass. */
  forms: [number, number];
  /** [year, AU] keyframes; flat before the first and after the last. */
  orbit: [number, number][];
  dwarf?: boolean;
  facts: PlanetFacts;
}

const G = 1e9;

/**
 * The facts in the page's language. facts.ts stays plain English data (the
 * build reads it too); English shows it as it is.
 */
const km = (n: number) => t('{n} km', { n: num(n) });
const earths = (n: number, digits: number) => t('{n} Earths', { n: num(n, digits) });
const au = (n: number, digits: number) => t('{n} AU', { n: num(n, digits) });
const days = (n: number, digits = 0) => t('{n} days', { n: num(n, digits) });
const years = (n: number, digits = 0) => t('{n} years', { n: num(n, digits) });
const hm = (h: number, m: number) => t('{h} h {m} min', { h, m });
const known = (n: number) => t('{n} known', { n });
const ROCKY = t('Rocky planet');
const GAS = t('Gas giant');
const ICE = t('Ice giant');
const LOCAL_FACTS: Record<PlanetId, PlanetFacts> = isEnglish
  ? FACTS
  : {
      mercury: { name: t('Mercury'), diameter: km(4879), mass: earths(0.055, 3), moons: t('none'), day: t('176 Earth days, sunrise to sunrise'), year: days(88), distance: au(0.39, 2), kind: ROCKY },
      venus: { name: t('Venus'), diameter: km(12104), mass: earths(0.815, 3), moons: t('none'), day: t('117 Earth days, sunrise to sunrise (it spins backwards)'), year: days(225), distance: au(0.72, 2), kind: ROCKY },
      earth: { name: t('Earth'), diameter: km(12742), mass: t('{n} × 10²⁴ kg', { n: num(5.97, 2) }), moons: t('1 - the Moon'), day: t('24 hours'), year: days(365.25, 2), distance: t('1 AU (150 million km)'), kind: ROCKY },
      mars: { name: t('Mars'), diameter: km(6779), mass: earths(0.107, 3), moons: t('2 - Phobos and Deimos'), day: hm(24, 40), year: days(687), distance: au(1.52, 2), kind: ROCKY },
      jupiter: { name: t('Jupiter'), diameter: km(139820), mass: earths(318, 0), moons: known(97), day: hm(9, 56), year: years(11.9, 1), distance: au(5.2, 1), kind: GAS },
      saturn: { name: t('Saturn'), diameter: km(116460), mass: earths(95, 0), moons: known(274), day: hm(10, 34), year: years(29.4, 1), distance: au(9.6, 1), kind: GAS },
      uranus: { name: t('Uranus'), diameter: km(50724), mass: earths(14.5, 1), moons: known(29), day: t('17 h 14 min (on its side)'), year: years(84), distance: au(19.2, 1), kind: ICE },
      neptune: { name: t('Neptune'), diameter: km(49244), mass: earths(17.1, 1), moons: known(16), day: hm(16, 6), year: years(165), distance: au(30.1, 1), kind: ICE },
      pluto: { name: t('Pluto'), diameter: km(2377), mass: earths(0.002, 3), moons: t('5 - Charon the biggest'), day: t('6.4 Earth days'), year: years(248), distance: t('39.5 AU on average'), kind: t('Dwarf planet') },
    };

export const PLANETS: PlanetDef[] = [
  {
    id: 'mercury', name: t('Mercury'), radius: 0.383, color: 0x9a9690, phase: 0.4,
    texture: () => rockyTexture(['#7d7a75', '#a6a29b', '#5f5c58', '#c2beb6'], 0.8, 4),
    forms: [-4.563 * G, -4.548 * G], orbit: [[0, 0.387]],
    facts: LOCAL_FACTS.mercury,
  },
  {
    id: 'venus', name: t('Venus'), radius: 0.949, color: 0xe3c98d, phase: 2.1,
    // Pale cream cloud tops, as spacecraft see it: almost no banding.
    texture: () => bandTexture(['#efe6cf', '#ebe0c5', '#f3ebd8', '#e6d9bb'], 0.15),
    forms: [-4.5625 * G, -4.545 * G], orbit: [[0, 0.723]],
    facts: LOCAL_FACTS.venus,
  },
  {
    id: 'earth', name: t('Earth'), radius: 1, color: 0x4f8fe0, phase: 3.6,
    forms: [-4.562 * G, -4.535 * G], orbit: [[0, 1]],
    facts: LOCAL_FACTS.earth,
  },
  {
    id: 'mars', name: t('Mars'), radius: 0.532, color: 0xc1603a, phase: 5.0,
    forms: [-4.5665 * G, -4.5625 * G], orbit: [[0, 1.524]],
    facts: LOCAL_FACTS.mars,
  },
  {
    id: 'jupiter', name: t('Jupiter'), radius: 11.21, color: 0xd8b48a, phase: 1.2,
    texture: () => bandTexture(['#e9d7b9', '#c9a27a', '#b07c58', '#efe3cc', '#d8bb95']),
    forms: [-4.5668 * G, -4.5635 * G],
    orbit: [[-4.5668 * G, 3.5], [-4.564 * G, 3.0], [-4.563 * G, 1.5], [-4.5615 * G, 5.4], [-4.1 * G, 5.4], [-4.0 * G, 5.2]],
    facts: LOCAL_FACTS.jupiter,
  },
  {
    id: 'saturn', name: t('Saturn'), radius: 9.45, color: 0xe2cf9c, phase: 4.2,
    texture: () => bandTexture(['#efe0b8', '#d9c08c', '#e6d3a6', '#c9ad78']),
    forms: [-4.5655 * G, -4.5605 * G],
    orbit: [[-4.5655 * G, 4.5], [-4.5627 * G, 2.0], [-4.5615 * G, 7.0], [-4.1 * G, 8.6], [-4.0 * G, 9.58]],
    facts: LOCAL_FACTS.saturn,
  },
  {
    id: 'uranus', name: t('Uranus'), radius: 4.01, color: 0x9fd6dc, phase: 0.1,
    texture: () => bandTexture(['#a6dbe0', '#9ad0d8', '#b2e2e6'], 0.1),
    forms: [-4.564 * G, -4.556 * G],
    orbit: [[-4.564 * G, 11], [-4.1 * G, 12], [-4.0 * G, 19.2]],
    facts: LOCAL_FACTS.uranus,
  },
  {
    id: 'neptune', name: t('Neptune'), radius: 3.88, color: 0x4f73d6, phase: 2.9,
    texture: () => bandTexture(['#3f63c8', '#4b72d8', '#3557b4', '#6a8be0'], 0.4),
    forms: [-4.5635 * G, -4.555 * G],
    orbit: [[-4.5635 * G, 14], [-4.1 * G, 15], [-4.0 * G, 30.07]],
    facts: LOCAL_FACTS.neptune,
  },
  {
    id: 'pluto', name: t('Pluto'), radius: 0.187, color: 0xd9b896, phase: 5.6, dwarf: true,
    texture: () => rockyTexture(['#cfae8a', '#e8d2b8', '#8f6b52', '#f2e6d6'], 0.7, 6),
    forms: [-4.562 * G, -4.52 * G],
    orbit: [[-4.562 * G, 25], [-4.1 * G, 26], [-4.0 * G, 39.5]],
    facts: LOCAL_FACTS.pluto,
  },
];

const byId = new Map(PLANETS.map((p) => [p.id, p]));

export const planet = (id: PlanetId): PlanetDef => byId.get(id)!;

/** How much of its mass a planet has gathered, 0..1. */
export function formation(id: PlanetId, year: number): number {
  const [a, b] = byId.get(id)!.forms;
  return Math.min(1, Math.max(0, (year - a) / (b - a)));
}

/** Its distance from the Sun at `year`, in AU. */
export function orbitAU(id: PlanetId, year: number): number {
  const k = byId.get(id)!.orbit;
  if (year <= k[0][0] || k.length === 1) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (year <= k[i][0]) {
      const t = (year - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      const e = 0.5 - Math.cos(Math.PI * t) / 2;
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * e;
    }
  }
  return k[k.length - 1][1];
}

/**
 * Earth's face under any molten glow (earthMolten): a water world, bare
 * continents, snowball, living - and, for the last few million years,
 * today's map. ('magma' is kept for effects that borrow it.)
 */
export function earthLook(year: number): 'magma' | 'ocean' | 'barren' | 'snowball' | 'living' | 'modern' {
  if (year >= -5e6) return 'modern';
  if (year < -2.5 * G) return 'ocean';
  if (year >= -717e6 && year < -635e6) return 'snowball';
  if (year < -470e6) return 'barren';
  return 'living';
}

/**
 * How molten Earth looks, 0..1: red-hot while it forms, cooling to blue as
 * it finishes (the Moon-forming impact's re-melting is acted out on its card).
 */
export function earthMolten(year: number): number {
  const t = Math.min(1, Math.max(0, (year + 4.537 * G) / (0.002 * G)));
  return 1 - t * t * (3 - 2 * t);
}

/** Young Mars, with water on its surface (about 4.2 to 3.5 billion years ago). */
export const marsWet = (year: number): boolean => year >= -4.2 * G && year < -3.5 * G;

/** What the panel says a planet is doing at `year`. */
export function status(id: PlanetId, year: number): string {
  const f = formation(id, year);
  if (f <= 0) return t('not yet formed');
  if (f < 1) return t('forming · {n}% of its mass', { n: Math.round(f * 100) });
  if (id === 'earth') {
    const look = earthLook(year);
    if (look === 'ocean') {
      if (year < -4.4 * G) return year >= -4.51 * G && year < -4.505 * G ? t('molten again after the Moon-forming impact') : t('a young world cooling');
      return year >= -3.48 * G ? t('oceans, and the first life') : t('a water world');
    }
    if (look === 'snowball') return t('Snowball Earth: ice almost everywhere');
    if (look === 'barren') return year >= -2.4 * G ? t('oxygen in the air; life only in the sea') : t('continents, microbes');
    if (look === 'modern') return year >= 1900 ? t('home to 8 billion people') : t('today’s continents and oceans');
    return year >= -66e6 && year < -65e6 ? t('after the Chicxulub impact') : t('life on land and sea');
  }
  if (id === 'mars') return marsWet(year) ? t('rivers and lakes') : year >= -3.5 * G ? t('cold and dry') : t('a young rocky world');
  if (id === 'venus') return year >= -0.7 * G ? t('runaway greenhouse, resurfaced') : t('hot, under thick cloud');
  if (id === 'jupiter' && orbitAU('jupiter', year) < 4.5) return t('migrating (Grand Tack)');
  if ((id === 'uranus' || id === 'neptune' || id === 'pluto') && year > -4.1 * G && year < -4.0 * G) return t('pushed outward');
  if (id === 'uranus' && year >= -4.5 * G) return t('tipped on its side');
  if (id === 'pluto') return year >= 2006 ? t('a dwarf planet, since 2006') : t('in the Kuiper belt');
  // Its kind, in lower case ('rocky planet'): own keys, as not every language lower-cases nouns.
  const kind = FACTS[id].kind;
  if (kind === 'Rocky planet') return t('rocky planet');
  if (kind === 'Gas giant') return t('gas giant');
  if (kind === 'Ice giant') return t('ice giant');
  if (kind === 'Dwarf planet') return t('dwarf planet');
  return kind.toLowerCase();
}

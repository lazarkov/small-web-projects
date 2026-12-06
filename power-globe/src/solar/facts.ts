/**
 * The planets today, and common questions about the Solar System - plain
 * data, free of browser code: the app's planet panel reads it, and so does
 * the build, for the Solar System page (scripts/seo-pages.ts).
 * Sources: NASA planetary fact sheets; moon counts as of 2025.
 */

export interface PlanetFacts {
  name: string;
  diameter: string;
  mass: string;
  moons: string;
  day: string;
  year: string;
  distance: string;
  kind: string;
}

export const FACTS = {
  mercury: { name: 'Mercury', diameter: '4,879 km', mass: '0.055 Earths', moons: 'none', day: '176 Earth days, sunrise to sunrise', year: '88 days', distance: '0.39 AU', kind: 'Rocky planet' },
  venus: { name: 'Venus', diameter: '12,104 km', mass: '0.815 Earths', moons: 'none', day: '117 Earth days, sunrise to sunrise (it spins backwards)', year: '225 days', distance: '0.72 AU', kind: 'Rocky planet' },
  earth: { name: 'Earth', diameter: '12,742 km', mass: '5.97 × 10²⁴ kg', moons: '1 - the Moon', day: '24 hours', year: '365.25 days', distance: '1 AU (150 million km)', kind: 'Rocky planet' },
  mars: { name: 'Mars', diameter: '6,779 km', mass: '0.107 Earths', moons: '2 - Phobos and Deimos', day: '24 h 40 min', year: '687 days', distance: '1.52 AU', kind: 'Rocky planet' },
  jupiter: { name: 'Jupiter', diameter: '139,820 km', mass: '318 Earths', moons: '97 known', day: '9 h 56 min', year: '11.9 years', distance: '5.2 AU', kind: 'Gas giant' },
  saturn: { name: 'Saturn', diameter: '116,460 km', mass: '95 Earths', moons: '274 known', day: '10 h 34 min', year: '29.4 years', distance: '9.6 AU', kind: 'Gas giant' },
  uranus: { name: 'Uranus', diameter: '50,724 km', mass: '14.5 Earths', moons: '29 known', day: '17 h 14 min (on its side)', year: '84 years', distance: '19.2 AU', kind: 'Ice giant' },
  neptune: { name: 'Neptune', diameter: '49,244 km', mass: '17.1 Earths', moons: '16 known', day: '16 h 6 min', year: '165 years', distance: '30.1 AU', kind: 'Ice giant' },
  pluto: { name: 'Pluto', diameter: '2,377 km', mass: '0.002 Earths', moons: '5 - Charon the biggest', day: '6.4 Earth days', year: '248 years', distance: '39.5 AU on average', kind: 'Dwarf planet' },
} satisfies Record<string, PlanetFacts>;

/** Questions people search for, answered from the timeline's own events. */
export const SOLAR_FAQ: { q: string; a: string }[] = [
  {
    q: 'How old is the Solar System?',
    a: 'About 4.57 billion years. The oldest solids in it, calcium-aluminium-rich inclusions found in meteorites, are 4,567.3 million years old, and that date is taken as the Solar System’s birth.',
  },
  {
    q: 'How did the Solar System form?',
    a: 'A dense knot of a cold cloud of gas and dust collapsed under its own gravity, perhaps nudged by a nearby supernova. It flattened into a spinning disk; most of the mass fell into the centre and became the Sun, and the rest gathered into planets, moons, asteroids and comets.',
  },
  {
    q: 'Which planet formed first?',
    a: 'Probably Jupiter. Isotopes in meteorites suggest its core reached some 20 Earth masses within about a million years of the first solids, before it pulled in its huge envelope of gas.',
  },
  {
    q: 'How old is Earth?',
    a: 'About 4.54 billion years. It grew from colliding planetary embryos over some tens of millions of years; the oldest known pieces of it, zircon crystals from the Jack Hills of Western Australia, are 4.404 billion years old.',
  },
  {
    q: 'How did the Moon form?',
    a: 'Most likely in a giant impact about 4.5 billion years ago, when a Mars-sized body called Theia struck the young Earth. Debris thrown into orbit gathered into the Moon, which is why Moon rocks match Earth’s mantle so closely.',
  },
  {
    q: 'Why is Uranus tilted on its side?',
    a: 'Its axis is tilted 98 degrees, most likely by one or more giant impacts while it was forming. Each of its poles gets about 42 years of daylight and then 42 years of darkness.',
  },
  {
    q: 'How old are Saturn’s rings?',
    a: 'It is debated. Measurements by the Cassini spacecraft suggested the rings could be only a few hundred million years old; other scientists argue they are as old as Saturn itself, about 4.5 billion years.',
  },
  {
    q: 'Why is Pluto not a planet?',
    a: 'In 2006 the International Astronomical Union defined a planet as a body that has, among other things, cleared its orbit of other objects. Pluto shares its orbit with many Kuiper-belt bodies, so it became a dwarf planet, with Eris, Ceres, Haumea and Makemake.',
  },
  {
    q: 'How many planets are in the Solar System?',
    a: 'Eight: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune - plus at least five dwarf planets, over 400 known moons, more than a million known asteroids and countless comets.',
  },
];

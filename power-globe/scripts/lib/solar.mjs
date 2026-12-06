// The Solar System timeline: how it formed and what has happened to it since,
// from the gas cloud 4.6 billion years ago to today.
//
// Years are negative years ago (-4_568_000_000), except the last few, which
// are calendar years. `body` is what the camera flies to: the Sun, a planet,
// or a region ('cloud', 'disk', 'belt', 'kuiper', 'oort', 'whole'). `approx`
// marks a date that is an estimate (most of them); `debated` a dating or an
// explanation that scientists still argue about. `article` names the English
// Wikipedia article: the card's image comes from it, and so does the quiz's
// "look it up".
//
// Ages: the first solids (CAIs) 4,567.3 million years (Connelly et al. 2012);
// Jupiter's core within ~1 million years of them (Kruijer et al. 2017); Mars
// in 2-4 million years (Dauphas & Pourmand 2011); the gas gone in under ~10
// million years; Earth 4.54 billion years; the Moon-forming impact ~4.51
// billion (Barboni et al. 2017); the Jack Hills zircons 4.404 billion (Wilde
// et al. 2001). The giant-planet shuffle (the Nice model) and its timing,
// the Late Heavy Bombardment and the age of Saturn's rings are debated.

export const SOLAR = {
  id: 'solar',
  title: 'The Solar System',
  span: '4.6 billion years ago – today',
  summary:
    'How the Sun and the planets formed from a cloud of gas and dust, and what has happened to them since - every planet, the Moon, the asteroid and Kuiper belts, and the great impacts.',
  keywords:
    'solar system formation planets sun moon earth mars venus mercury jupiter saturn uranus neptune pluto dwarf planet asteroid belt kuiper belt oort cloud comet nebula space astronomy big impact dinosaurs billion years',
  seo: {
    slug: 'solar-system',
    titleTag: 'Solar System Timeline: How the Sun and Planets Formed',
    description:
      'How the Solar System formed and changed over 4.6 billion years: the solar nebula, Jupiter, Earth, the Moon-forming impact, Mars, Saturn’s rings and every planet, in 3D.',
    about: { name: 'Formation and evolution of the Solar System', wikipedia: 'https://en.wikipedia.org/wiki/Formation_and_evolution_of_the_Solar_System' },
    intro:
      'Watch the Solar System form in 3D, from a collapsing cloud of gas and dust 4.6 billion years ago to the eight planets of today. See the first solids condense, Jupiter grow first and wander, Mars form in a few million years, Earth melt and the Moon form in a giant impact, the giant planets shuffle outward, the Late Heavy Bombardment, rivers on Mars, the first life on Earth, Snowball Earth, the impact that ended the dinosaurs, comet Shoemaker–Levy 9 striking Jupiter and Pluto becoming a dwarf planet.',
  },
  events: [
    {
      year: -4_600_000_000, approx: true, body: 'cloud',
      title: 'A cloud of gas and dust', place: 'A stellar nursery in the Milky Way', article: 'Molecular cloud',
      story: 'The Solar System began inside a cold cloud of hydrogen, helium and dust, enriched by earlier generations of stars - a stellar nursery where many stars were born together. The Sun’s siblings have long since drifted apart across the galaxy.',
    },
    {
      year: -4_568_000_000, approx: true, body: 'disk',
      title: 'The cloud collapses', place: 'The solar nebula', article: 'Formation and evolution of the Solar System',
      story: 'A dense knot of the cloud collapsed under its own gravity - perhaps nudged by the blast of a nearby supernova, which short-lived radioactive elements such as aluminium-26 in meteorites hint at. As it shrank it spun faster and flattened into a disk around a hot, growing centre.',
    },
    {
      year: -4_567_300_000, body: 'disk',
      title: 'The first solids', place: 'Near the young Sun', article: 'Calcium–aluminium-rich inclusion',
      story: 'The oldest solids in the Solar System, calcium-aluminium-rich inclusions, condensed from the hot gas close to the young Sun 4,567.3 million years ago. Kept in meteorites such as Allende, which fell in Mexico in 1969, they are the clock the age of the Solar System is measured from.',
    },
    {
      year: -4_567_000_000, approx: true, body: 'sun',
      title: 'A protostar at the centre', place: 'The centre of the disk', article: 'Herbig–Haro object',
      story: 'Most of the cloud fell into the centre - 99.8 per cent of all the mass in the Solar System today. The young Sun shone from the heat of its own contraction, not yet from fusion, and flared violently, like the T Tauri stars seen in stellar nurseries now.',
    },
    {
      year: -4_566_500_000, approx: true, body: 'belt',
      title: 'The snow line', place: 'About three times Earth’s distance from the Sun', article: 'Frost line (astrophysics)',
      story: 'Close to the Sun only rock and metal could stay solid; beyond about three times Earth’s distance, water froze into ice too. That line split the Solar System in two: small rocky worlds inside it, and outside it, icy cores that grew big enough to grab gas and become giants.',
    },
    {
      year: -4_566_000_000, approx: true, body: 'jupiter',
      title: 'Jupiter’s core forms', place: 'Jupiter', article: 'Jupiter',
      story: 'Jupiter was probably the first planet. Its core reached some 20 Earth masses within about a million years, by the isotopes of molybdenum and tungsten in meteorites - and its gravity split the disk into an inner and an outer zone whose materials never fully mixed.',
    },
    {
      year: -4_564_000_000, approx: true, body: 'jupiter',
      title: 'Jupiter takes its gas', place: 'Jupiter', article: 'Accretion (astrophysics)',
      story: 'Once its core was massive enough, Jupiter pulled in hydrogen and helium from the disk in a runaway, growing to 318 Earth masses - more than twice all the other planets put together. It carved a gap in the disk and stirred up the region that became the asteroid belt.',
    },
    {
      year: -4_563_000_000, approx: true, debated: true, body: 'saturn',
      title: 'Saturn forms', place: 'Saturn', article: 'Saturn',
      story: 'Saturn grew the same way, a little later and farther out, reaching 95 Earth masses before the gas ran out. Tugging on each other, the two giants may have wandered: in the Grand Tack hypothesis Jupiter drifted in to where Mars orbits now, then Saturn helped pull it back out.',
    },
    {
      year: -4_562_000_000, approx: true, body: 'mars',
      title: 'Mars forms', place: 'Mars', article: 'Mars',
      story: 'Mars grew fast - in about 2 to 4 million years, by the hafnium-tungsten clock of Martian meteorites - and then stopped at a tenth of Earth’s mass. It may be a planetary embryo that never merged into anything bigger, perhaps because Jupiter’s wandering starved its zone of material.',
    },
    {
      year: -4_560_000_000, approx: true, body: 'disk',
      title: 'The gas is blown away', place: 'The protoplanetary disk', article: 'Debris disk',
      story: 'Within about 5 to 10 million years the disk’s gas was gone, cleared by the young Sun’s ultraviolet light and wind. The giant planets stopped growing. What remained was rock, ice and countless planetesimals, still colliding and merging in the inner Solar System.',
    },
    {
      year: -4_559_000_000, approx: true, body: 'belt',
      title: 'The asteroid belt', place: 'Between Mars and Jupiter', article: '4 Vesta',
      story: 'Between Mars and Jupiter, Jupiter’s gravity kept a planet from forming and scattered most of the material away. What is left - over a million asteroids, together just 3 per cent of the Moon’s mass - includes the dwarf planet Ceres, and Vesta, a protoplanet with a melted iron core.',
    },
    {
      year: -4_558_000_000, approx: true, body: 'neptune',
      title: 'The ice giants', place: 'Uranus and Neptune', article: 'Neptune',
      story: 'Uranus and Neptune - mostly water, ammonia and methane ices around rocky cores - formed in the cold outer disk, probably closer to the Sun than they are now. They gathered only a little gas before the disk cleared, which is why they are ice giants, not gas giants.',
    },
    {
      year: -4_550_000_000, approx: true, body: 'mercury',
      title: 'Mercury, a planet of iron', place: 'Mercury', article: 'Mercury (planet)',
      story: 'Mercury is about 70 per cent metal, with an iron core filling most of its interior. A giant collision early on may have blasted away much of its rocky mantle, or the heat near the young Sun may have sorted rock from metal. It is the second-densest planet, after Earth.',
    },
    {
      year: -4_549_000_000, approx: true, body: 'venus',
      title: 'Venus forms', place: 'Venus', article: 'Venus',
      story: 'Venus, nearly Earth’s twin in size and mass, built up from the same inner disk over tens of millions of years. Whether it ever had oceans is still debated. Today it lies under a crushing carbon-dioxide atmosphere 90 times thicker than Earth’s, at about 465 °C.',
    },
    {
      year: -4_540_000_000, approx: true, body: 'earth',
      title: 'Earth forms', place: 'Earth', article: 'Age of Earth',
      story: 'Earth grew from colliding planetary embryos over some tens of millions of years. The heat of impacts and radioactivity melted it through: iron sank to form the core, and a glowing magma ocean covered the surface. Its age, 4.54 billion years, comes from meteorites and the oldest Earth rocks.',
    },
    {
      year: -4_520_000_000, approx: true, body: 'sun',
      title: 'The Sun ignites', place: 'The Sun', article: 'Sun',
      story: 'After tens of millions of years of contraction, the Sun’s core grew hot and dense enough - about 15 million °C - to fuse hydrogen into helium. It settled into a steady star, some 30 per cent dimmer than today, and has been slowly brightening ever since.',
    },
    {
      year: -4_510_000_000, approx: true, debated: true, body: 'moon',
      title: 'The Moon is born', place: 'Earth and the Moon', article: 'Giant-impact hypothesis',
      story: 'A Mars-sized body, called Theia, struck the young Earth a glancing blow. Debris thrown into orbit gathered into the Moon - which is why Apollo’s Moon rocks match Earth’s mantle so closely. The new Moon orbited many times closer than today, and is still drifting away, 3.8 cm a year.',
    },
    {
      year: -4_500_000_000, approx: true, body: 'uranus',
      title: 'Uranus tips over', place: 'Uranus', article: 'Uranus',
      story: 'Uranus spins on its side, its axis tilted 98 degrees, so each pole gets 42 years of daylight and then 42 of darkness. The likeliest cause is one or more giant impacts while it was forming. Its rings and moons orbit around its tilted equator.',
    },
    {
      year: -4_490_000_000, approx: true, body: 'pluto',
      title: 'Pluto and Charon', place: 'The Kuiper belt', article: 'Charon (moon)',
      story: 'Out beyond the giant planets, a collision gave Pluto its moon Charon - half Pluto’s width, so big that the two circle a point in the space between them. The Kuiper belt they belong to, a ring of icy bodies, is a frozen sample of the disk’s outer edge.',
    },
    {
      year: -4_450_000_000, approx: true, body: 'oort',
      title: 'The Oort cloud', place: 'The edge of the Solar System', article: 'Oort cloud',
      story: 'The giant planets flung countless icy planetesimals outward. Many escaped; others, nudged by passing stars and the pull of the galaxy, settled into a vast shell thousands of times farther than Neptune - the Oort cloud, home of long-period comets. No one has seen it directly yet.',
    },
    {
      year: -4_404_000_000, body: 'earth',
      title: 'The oldest crystals', place: 'Jack Hills, Western Australia', article: 'Jack Hills',
      story: 'Tiny zircon crystals from the Jack Hills of Western Australia, 4.404 billion years old, are the oldest known pieces of Earth. Their chemistry suggests that within about 150 million years of its birth, Earth had cooled enough to have a crust - and probably liquid water.',
    },
    {
      year: -4_100_000_000, approx: true, body: 'mars',
      title: 'Mars loses its shield', place: 'Mars', article: 'Atmosphere of Mars',
      story: 'Mars’s magnetic field died around 4 billion years ago as its small core cooled. Without it, the solar wind slowly stripped away much of its atmosphere - a loss NASA’s MAVEN orbiter is still measuring - and the planet grew colder and drier.',
    },
    {
      year: -4_000_000_000, approx: true, debated: true, body: 'neptune',
      title: 'The giant planets shuffle', place: 'The outer Solar System', article: 'Nice model',
      story: 'In the Nice model, a slow tug-of-war with leftover planetesimals threw the giant planets’ orbits into chaos. Uranus and Neptune were flung outward, Neptune ploughing into the icy disk beyond it, and comets and asteroids scattered everywhere. Whether this happened early or late is debated.',
    },
    {
      year: -3_900_000_000, approx: true, debated: true, body: 'moon',
      title: 'The Late Heavy Bombardment', place: 'The inner Solar System', article: 'Mare Imbrium',
      story: 'Apollo’s Moon rocks date many of the great lunar impact basins to about 3.9 billion years ago - evidence, many think, of a storm of impacts across the inner Solar System. Flooded with lava, the basins still form the dark face of the Moon. Whether it was a spike or a long decline is debated.',
    },
    {
      year: -3_800_000_000, approx: true, body: 'mars',
      title: 'Rivers on Mars', place: 'Mars', article: 'Jezero (crater)',
      story: 'Mars was once wet. River deltas, lake beds and clays show that water flowed on its surface for long stretches 3.5 to 4 billion years ago. NASA’s Perseverance rover landed in 2021 on one such delta, in Jezero Crater, to look for signs of ancient life.',
    },
    {
      year: -3_480_000_000, approx: true, body: 'earth',
      title: 'Life on Earth', place: 'The Pilbara, Western Australia', article: 'Stromatolite',
      story: 'By about 3.5 billion years ago, microbes were building layered mats - stromatolites - in shallow seas; their fossils survive in the Pilbara of Western Australia. Life may be older still, but this is the earliest widely accepted evidence. Earth is still the only world known to have life.',
    },
    {
      year: -2_400_000_000, approx: true, body: 'earth',
      title: 'The Great Oxidation Event', place: 'Earth', article: 'Banded iron formation',
      story: 'Cyanobacteria, using sunlight to split water, had been giving off oxygen for a long time; around 2.4 billion years ago it finally began to build up in the air. It rusted the seas into banded iron rock and changed Earth’s chemistry for good - the air we breathe and the ozone layer are its legacy.',
    },
    {
      year: -717_000_000, approx: true, body: 'earth',
      title: 'Snowball Earth', place: 'Earth', article: 'Snowball Earth',
      story: 'Between about 717 and 635 million years ago, ice may have covered Earth almost from pole to pole - twice. From space it would have looked like a white ball. Volcanoes, still breathing out carbon dioxide, warmed it again; soon after, complex animal life appeared.',
    },
    {
      year: -500_000_000, approx: true, debated: true, body: 'venus',
      title: 'Venus remade', place: 'Venus', article: 'Geology of Venus',
      story: 'Venus has surprisingly few craters, so its surface is young - perhaps only 300 to 700 million years old. Floods of lava, or a slower churn of volcanoes, renewed almost the whole planet. Under its runaway greenhouse, whatever water it had has long since been lost to space.',
    },
    {
      year: -400_000_000, approx: true, debated: true, body: 'saturn',
      title: 'Saturn’s rings', place: 'Saturn', article: 'Rings of Saturn',
      story: 'Saturn’s bright rings are almost pure water ice - in most places only metres thick, but some 280,000 km across. Measurements by the Cassini spacecraft suggested they may be young, perhaps a few hundred million years old; others argue they are as old as Saturn. They are slowly raining down into the planet.',
    },
    {
      year: -66_000_000, body: 'earth',
      title: 'The Chicxulub impact', place: 'Yucatán Peninsula, Mexico', article: 'Chicxulub crater',
      story: 'An asteroid about 10 km wide struck what is now Mexico’s Yucatán Peninsula, leaving a crater 180 km across. The global winter that followed ended the age of the dinosaurs, and of three-quarters of all species - and opened the way for mammals.',
    },
    {
      year: 1994, when: [7, 16, 20], dateLabel: '16–22 July 1994', body: 'jupiter',
      title: 'Shoemaker–Levy 9 hits Jupiter', place: 'Jupiter', article: 'Comet Shoemaker–Levy 9',
      story: 'Torn into some 21 pieces by Jupiter’s gravity, comet Shoemaker–Levy 9 smashed into the planet over six days in July 1994 - the first collision between two Solar System bodies ever watched. Its dark scars, some bigger than Earth, showed Jupiter still sweeping up debris.',
    },
    {
      year: 2006, when: [8, 24, 12], dateLabel: '24 August 2006', body: 'pluto',
      title: 'Pluto becomes a dwarf planet', place: 'Prague', article: 'Pluto',
      story: 'After the discovery of Eris, a Kuiper-belt world about Pluto’s size, the International Astronomical Union defined a planet in 2006. Pluto, which has not cleared its orbit of other bodies, became a dwarf planet, with Eris, Ceres, Haumea and Makemake - leaving eight planets.',
    },
    {
      year: 2025, dateLabel: 'Today', body: 'whole',
      title: 'The Solar System today', place: 'The Solar System', article: 'Solar System',
      story: 'The Sun holds 99.86 per cent of the Solar System’s mass. Around it orbit eight planets, at least five dwarf planets, over 400 known moons, more than a million known asteroids and countless comets, out to the Oort cloud. In about 5 billion years the Sun will swell into a red giant.',
    },
  ],
};

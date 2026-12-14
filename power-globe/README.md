# Timelines

Timelines on a realistic 3D globe. Choose one from the searchable picker; it
loads with a progress screen, then the browser caches it, so it reopens
instantly. Everything is stored with the site, and nothing is fetched from the
internet at runtime.

| Timeline | Span | What it shows |
|---|---|---|
| **Power of Nations** (`/power-of-nations/`) | 1700–2025 | Each country's share of world power, with empires, flags and borders as they were |
| **Science & Discovery** (`/science-and-discovery/`) | 3200 BC–today | 81 discoveries from Sumerian counting to AlphaFold, and the 102 people who made them: when they were born, when they lived, and what they found |
| **U.S. History** (`/us-history/`, was `/history-of-america/`) | c. 1050–today | Cahokia to 9/11, with every president |
| **History of Canada** (`/history-of-canada/`) | c. 1000–today | L'Anse aux Meadows to Nunavut, with every prime minister |
| **History of the United Kingdom** (`/history-of-the-united-kingdom/`) | AD 43–today | Roman Britain to Brexit, with monarchs and prime ministers |
| **History of China** (`/history-of-china/`) | c. 1600 BC–today | Oracle bones to the Beijing Olympics, with dynasties and leaders |
| **History of Russia** (`/history-of-russia/`) | 862–today | Rurik to the invasion of Ukraine, from princes to presidents |
| **History of Germany** (`/history-of-germany/`) | AD 9–today | The Teutoburg Forest to reunification, with emperors, kings and chancellors |
| **World War II** (`/world-war-2/`) | 1937–1945 | Every theater, from the Marco Polo Bridge to the USS Missouri |
| **World War I** (`/world-war-1/`) | 1914–1919 | Sarajevo to Versailles, with the Central Powers on the map |
| **The Roman Empire** (`/roman-empire/`) | 753 BC–AD 1453 | Republic, Empire, the fall of the West and of Constantinople |
| **Ancient Egypt** (`/ancient-egypt/`) | 3100 BC–30 BC | Narmer to Cleopatra, with the pharaohs |
| **U.S. Presidents** (`/us-presidents/`) | 1789–today | One defining moment for each of the 47 presidencies |
| **How the U.S. Got Its Shape** (`/how-the-us-got-its-shape/`) | 1607–1959 | Colonies, purchases, treaties and statehood |
| **The American Civil War** (`/american-civil-war/`) | 1820–1877 | The road to war, the battles, emancipation and Reconstruction |
| **Civil Rights & Black History** (`/civil-rights-movement/`) | 1619–today | From 1619 through the movement to today |
| **Space Exploration** (`/space-exploration/`) | 1926–today | Goddard to Artemis, the space race and beyond |
| **The Cold War** (`/cold-war/`) | 1945–1991 | Yalta to the end of the Soviet Union |
| **The Age of Exploration** (`/age-of-exploration/`) | 1405–1911 | Zheng He and Columbus to Amundsen at the South Pole |
| **The Greatest Empires** (`/greatest-empires/`) | 2334 BC–1997 | The largest empires in history, at their peaks and falls |
| **Native American History** (`/native-american-history/`) | c. 11,000 BC–today | The nations of North America, from Clovis to McGirt |

Drag the timeline, rotate and zoom the globe, and click anything to see more.
Play runs the guided tour. A timeline with no stops would glide steadily
through time instead.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (works from any subdirectory)
npm run data       # re-download sources and rebuild public/data/
```

The processed data in `public/data/` is committed, so you only need
`npm run data` to refresh or change the sources.

## Science & Discovery

- **Discoveries** (`scripts/lib/discoveries.mjs`): 81 milestones, each with a
  place, a date or the conventional estimate, a story, a freely licensed
  Commons image, and `by`, the people behind it. Unknown makers get a
  `byLabel` such as "Sumerian scribes".
- **People** (`scripts/build-science.mjs`): the 102 people named in `by`.
  - Life dates and birthplaces come from the notable-people database
    (Laouenan et al., 2022, CC BY-SA 4.0).
  - Its gaps are filled by hand: ancient figures with no birth year (Euclid,
    Pythagoras), people it does not list, and deaths after its 2018 cut-off
    (Penzias, Higgs, Weiss, Watson).
  - With a birth year but no death year, a person is treated as living if
    born after 1925, and otherwise as living to 70.
- **The screen.**
  - *Lifelines:* above the slider, each person is a bar from birth to death,
    with a red dot for each discovery. People alive in the chosen year are
    bright.
  - *The list:* who is alive in the chosen year, how far through their life
    they are, and what they found or will find ("Principia in 3 yr").
  - *Detail:* clicking a person shows their life and contributions, with
    co-discoverers. Each discovery card names its makers, and the names link
    back.
  - *The globe:* living people glow at their birthplace, and each discovery
    made so far keeps a light where it happened.
- **The slider** compresses antiquity: 3200 BC to AD 1500 takes about 40% of
  it. Where a discovery's day is known, the clock and sun show it; otherwise
  the card says "c. 300 BC" rather than inventing a weekday.
- **Limits.** This is a selection weighted toward what is most often taught,
  and ancient life dates are estimates. The discovery images total about
  22 MB; each loads only when its stop opens.

## Country histories

- **Source data.** All six are written in `scripts/lib/histories.mjs`. Each has
  its leaders as `[name, role, from, to]`, and about 30 events, each with a
  place, a story, a date where the day is known, and a Wikipedia article name.
- **The build** (`scripts/build-history.mjs`) takes each article's lead image,
  but only when it is on Wikimedia Commons with a free licence. Fair-use lead
  images are skipped, so 171 of the 181 events have an image and the rest show
  text only. It also writes `src/timelines/history-index.json`, the titles and
  settings the picker needs before anything is loaded.
- **The app** (`src/timelines/history.ts`) turns each entry into a timeline:
  - *Lifelines:* above the slider, each ruler or leader is a bar over their
    years in power, with dots for the events in that time.
  - *The list:* who held power in the chosen year.
  - *Event cards:* each names who was in power, and the name opens that
    leader.
  Each thematic timeline is one file in `scripts/lib/histories/` (the same
format plus an `seo` block); `people` renames "In power" for timelines whose
people are not rulers. The picker's order is `PICKER_ORDER` in
`src/timelines/meta.ts`, most popular in the US first.

  - *The globe:* the borders of the time, with the country's own historical
    states tinted (Zhou states, the Han, ... the Qing), and the events glow
    where they happened.
- **Limits.** Each history is a selection, not a complete history. The UK and
  Germany list their major prime ministers and chancellors rather than all of
  them. Early dates are the conventional estimates.

## The power index

The method is CINC-style, like the Correlates of War Composite Index of
National Capability. For each year:

1. Each component becomes a country's **share of that year's world total**.
2. A country's score is the **weighted average** of its shares, using the
   realist weights below. They are fixed, and the app shows them in the info
   layer (the **i** beside the timeline menu).
3. Scores are renormalised to sum to 100%, so a score reads as "share of
   world power".

| Component          | Coverage        | Source |
|--------------------|-----------------|--------|
| GDP                | 1700–2022, carried to 2025 | Maddison Project Database 2023 × population |
| Population         | 1700–2025       | HYDE / Gapminder / UN WPP via Our World in Data |
| Exports            | 1827–2025       | CEPII TRADHIST, chain-linked to World Bank WDI from 1960 |
| Nuclear warheads   | 1945–2025       | Federation of American Scientists |
| Military personnel | 1816–2022, carried to 2025 | Correlates of War NMC v7.0 |
| Military spending  | 1816–2022, carried to 2025 | Correlates of War NMC v7.0 |
| Technology         | 1700–2025       | The technology index below, as total capacity |

**Default weights (realist).** Equal weights, as in the Correlates of War
index, treat a person, a dollar of exports and a soldier as equally important.
Realists like Mearsheimer and Waltz don't. Wealth is the base of power,
military force is what decides outcomes, and trade is a weak proxy for either.

| Component | Weight | Why |
|---|---|---|
| GDP | 3 | Wealth pays for armies and sustains a long war |
| Military spending | 2.5 | Wealth actually turned into force |
| Military personnel | 1.5 | Land power decides wars, but headcount overrates large, badly equipped armies |
| Population | 1 | The pool armies are drawn from; necessary, not sufficient |
| Nuclear warheads | 1 | A secure second strike guarantees survival; extra warheads add little |
| Technology | 1.5 | Multiplies force, but realists count it mostly through the wealth and arms it yields |
| Exports | 0.5 | Mostly re-counts GDP, and trade dependence cuts both ways |

Before 1816 only GDP and population (plus exports from 1827) are measured. With
the weights renormalised, GDP then carries three quarters of the score.

Countries are only ever compared **within a single year**. That is why it's
harmless that the units differ (CoW military spending is in current pounds
before 1914 and current dollars after). It also means you can't read one year's
score against another year's as an absolute amount of power.

**Missing data.** A missing nuclear value counts as a true zero. Any other
missing component is dropped from that country's average, and the remaining
weights are renormalised. The detail panel shows how many components each score
is based on.

**Estimates.** Before 1816 the inputs are sparse benchmarks with linear
interpolation between them. After the last observation, values carry forward.
Countries whose figures are interpolated or carried forward are hatched on the
globe.

## The technology index

Eight indicators, each the mean of one or more source series:

| Indicator | Weight | Source series |
|---|---|---|
| Science | 2.5 | Notable scientists active, 1700–2000 (Laouenan et al.); Nobel science prizes in a 20-year window, 1901–2025; scientific articles, 1996–2023 |
| Inventions | 2.5 | Notable inventors and engineers active, 1700–2000; WIPO patent filings, 1883–1979; resident patent applications, 1980–2021 |
| Computing | 2 | Personal computers, 1980–2002 (CHAT); internet users, 1990–2025 (ITU) |
| Telecoms | 1.25 | Letters and telegrams, 1830–2000; telephone lines, 1876–2024; mobile subscriptions, 1980–2024 |
| Energy | 1 | Primary energy, 1816–2022 (CoW) and 1965–2025 (Energy Institute); electricity generated, 1882–2025 |
| Manufacturing | 1 | Textile spindles, 1903–1954 (CHAT); manufacturing value added, 1960–2025 |
| Industrialisation | 1 | Iron and steel output, 1816–2022 (CoW); urban population, 1700–1900 (HYDE) |
| Transport | 1 | Railways, 1825–2025; steam and motor shipping, 1807–1939; motor vehicles, 1886–2003; air travel, 1920–2023 |

Science, inventions and computing get the highest weights by default. They mark
who is at the frontier, while the other indicators mostly measure adoption of
technology invented elsewhere.

Technology works like the power index. Each series becomes a share of the
world total, empires are aggregated, and the resulting share of world
technology enters the power index as one component. The detail panel lists the
eight indicators underneath it.

`src/index-model.ts` can also score technology per person, compared with the
world average. The app no longer shows that view, but the model still supports
it.

**Guards against bad data.**
- **Matching populations.** Each series is divided by the population of the
  ground its source counts. Correlates of War reports Austria-Hungary and the
  USSR under Austria and Russia, and CHAT reports the USSR under Russia.
  Dividing by today's Austria would make it six times the world average.
- **No series before its technology existed.** A few CHAT rows have, for
  example, South Yemen generating electricity in 1750.
- **Enough countries reporting.** A series only counts in a year when at
  least 5 countries report it, and at least 40% of its peak count over the
  previous 15 years. Otherwise Canada, the only country with a 1980 computer
  count, would hold 100% of computing. And with only 7 countries reporting
  vehicles in 2005, the US would hold 98%.
- **Ships stop at 1939.** Tonnage is counted by flag of registry, and flags
  of convenience would make Liberia a shipping power.
- **The 3-edition filter.** Notable people count only with articles in at
  least 3 Wikipedia language editions. Single-edition entries over-count
  countries with thorough local Wikipedias, German especially.

**Known limits.**
- The notable-people data is Wikipedia-derived and under-records non-Western
  scientists, especially before 1900.
- Before 1816 the index rests on science, inventions and urbanisation alone.
  Total capacity in 1750 is therefore driven partly by India's large urban
  population.
- WIPO's early patent counts are residents where an office split them by
  origin, and the office total where it didn't. Foreign filings at the big
  offices, the US especially, are therefore included in some years.
- Bairoch's manufacturing benchmarks (1750–1980) are not included because no
  verifiable machine-readable copy could be found, so manufacturing is
  unmeasured before 1903.
- CHAT's Austrian figures for 1913 cover more than modern Austria, so Austria's
  per-person score that year is somewhat overstated.

## The globe

The Earth is drawn realistically, with power as a red tint over the real land.
Weak powers leave the land untinted, and unmeasured land gets a faint dark
wash.

- **Imagery.** The textures are from
  [Solar System Scope](https://www.solarsystemscope.com/textures/)
  (CC BY 4.0, based on NASA imagery), as resized for the three.js examples:
  - a 4K day map;
  - a 4K night-lights map;
  - a combined map with terrain relief, ocean roughness and clouds in its
    three colour channels.
- **Lighting.** It's done in a custom shader (`src/earth-shaders.ts`):
  - sunlit diffuse light, with specular glints on water;
  - a warm twilight band on the lit side of the day/night line;
  - a scattering atmosphere that is blue by day and orange at the line;
  - a drifting cloud layer.
- **The sun and clock** (`src/sky.ts`). The subsolar point is computed from the
  clock's date and UTC time using standard declination and equation-of-time
  formulas, so the day/night line and the visible sun are where they were then.
  - **At rest,** the clock shows today's date and time in the chosen year and
    runs in real time.
  - **At tour stops,** it jumps to the event's real moment. Delhi's
    independence lands at midnight, and the Berlin Wall at night.
  - **While travelling,** the light holds still: only the year moves, and the
    day and hour stay those of the departure. Over the last third of each
    descent, the light settles once onto the next stop's moment.
- **Tour flights.** Each leg is one continuous arc. The camera turns along the
  great circle, rises toward the whole-globe view on long hops, and descends
  onto the next place. The year counter runs in step with the flight, which
  takes 2.2–6.5 seconds depending on distance and years crossed, and the story
  card fades out as the next leg begins.
- **Cities** (`scripts/build-cities.mjs`) combine two sources that both count
  the metropolitan area:
  - Chandler's historical populations (via Reba, Reitsma & Seto, 2016, CC BY
    4.0), up to 1975;
  - Natural Earth's populated places, around 2010.

  The figures are interpolated on a log scale, and outliers far from both
  neighbours are dropped. Labels use the name of the time: Edo, Constantinople,
  Bombay, Leningrad. Lights burn amber like oil lamps before 1880 and turn
  electric by 1950. Satellite night lights fade in only after 1950.
- **City-data limits.** Modelski's 2000 figures from the same release are left
  out because they count the city proper. Recent sizes stop at Natural Earth's
  around-2010 figures, so Delhi shows 15.9 million rather than today's figure.
- **The era look.** Colours age toward sepia, and a warm vignette and paper
  grain fade out toward the present.
- **While travelling** there are light streaks (`src/fx.ts`) and a rolling year
  counter. Both respect `prefers-reduced-motion`.
- **Info.** The **i** beside the timeline menu opens a see-through layer over
  the view: how the timeline works, how to read the globe, and its sources.
  Escape closes it.

## Names, flags and the tour

- **Names** (`scripts/lib/history.mjs`) cover the major regime changes. Rows
  are `[iso, name, from, to]`, and any year without a row uses the modern name.
- **Flags** come from the same file. Modern flags are from
  [flag-icons](https://github.com/lipis/flag-icons) (MIT). Historical flags are
  from Wikimedia Commons and are downloaded once into `public/flags/`.
- **Flag simplifications.**
  - Revisions within a regime aren't tracked; for example, the US flag doesn't
    change with its star count.
  - States without a national flag show an empty frame: Italy before 1861 and
    Qing China before 1862.
  - Germany 1933–1945 deliberately has no flag.
  - The Maratha, Sikh and Polish–Lithuanian flags are left out. Commons
    rate-limited the first two, and the third's only SVG is 2.75 MB.
- **The tour** (`scripts/lib/events.mjs`) has 19 turning points and 7 crashes:
  1720, 1873, 1929, 1987, 2000, 2008 and 2020.
  `npm run data` runs `scripts/build-events.mjs`, which saves one thumbnail per
  stop to `public/events/`, with author and licence from Commons. Every image
  is public domain or freely licensed, and its credit links to its Commons page.

## Simplifications

- **Borders come in snapshots.** Every timeline draws the borders of the
  [historical-basemaps](https://github.com/aourednik/historical-basemaps)
  snapshot at or before the chosen year: 48 maps from 3000 BC to 2010, built by
  `scripts/build-borders.mjs` into `public/data/borders/` (about 12.6 MB,
  loaded one snapshot at a time and cached in the browser). The borders jump
  at each snapshot rather than moving year by year. Until the first snapshot
  loads, the modern Natural Earth countries stand in.
- **Who ruled the ground is curated.** In Power of Nations a snapshot polygon
  takes its colour from the modern country its name maps to, run through the
  curated empire table, rather than from the snapshot's own controller field.
  This corrects errors in the snapshots (1900 lists Brazil under Portugal).
  Names that can't be mapped (most pre-modern polities) are left untinted.
  The mapping is in `scripts/lib/border-names.mjs`.
- **Empires are aggregated.** A colony's GDP, population and so on are added
  to its ruler's, and the colony is painted in the ruler's color. British
  India counts toward Britain in 1900 and is not ranked separately. The
  hand-curated table is in `scripts/lib/territories.mjs`. It collapses
  partitions, condominiums and nominal suzerainty to one ruler.
- **Successor states.** Prussia becomes Germany, the USSR becomes Russia, the
  Ottoman Empire becomes Turkey, and Austria-Hungary becomes Austria. East and
  West Germany are summed for 1949–1990.
- **Military bases**, from the original brief, are not included. No
  machine-readable historical dataset of them exists, so military personnel and
  military spending are used instead.

## Quiz mode

Any timeline can be played as a quiz (`src/quiz.ts`): press **Quiz**, or
open a page with `?quiz` (e.g. `/world-war-2/?quiz`) to start straight in.

- A round is 10 of the timeline's events, asked in time order. The globe
  flies to each one's place and moment, and each question gives context from
  the event's own story with the answer blanked out (`____`):
  - **Which event is this?** - year, place and story; four events.
  - **When did this happen?** - the event, place and story, dates blanked;
    four years.
  - **Who was it?** - when the story names someone from the timeline's
    people ("____ was arrested for refusing to give up her seat"); otherwise
    **Who was behind it?** (science) or **Which of these leaders was in power
    at the time?**. Wrong people are ones not in power at that time, so there
    is one right answer.
  Wrong answers come from the six events nearest in time, so they are
  plausible.
- Three lives; a wrong answer costs one, and losing all three ends the game.
- Two helps, once a game each: **50:50** removes two wrong answers, and
  **Look it up on Wikipedia** opens the question's source article in a new
  tab (the event's `article`; Power of Nations and Science, which have none,
  use Wikipedia's go-to-title search).
- After each answer the real story, place and image are shown. The best
  score per timeline is kept in the browser (`localStorage`).
- While a quiz runs, everything that would give an answer away - event
  labels, the marks and lifelines under the slider, the side lists, the story
  card - is hidden (`body.quiz-mode`). Keys: 1-4 or A-D to answer, Enter for
  next, Escape to quit.
- Analytics: `quiz_start`, `quiz_answer`, `quiz_help`, `quiz_end`,
  `quiz_quit`, `quiz_back`.

## The Moon and spacecraft

`src/space.ts` and `src/lunar.ts` put what is above the globe in the scene:

- **The Moon** at its real bearing for the clock's moment (low-precision
  lunar ephemeris, about a degree), lit by the same sun so its phase is right,
  drawn about 4 Earth radii out rather than 60 so it fits the view.
- **Satellites** from 1957: points that grow in number with the year, and the
  famous craft as small models while they flew (Sputnik, Skylab, Mir, Hubble,
  the ISS, Tiangong).
- **What a card names** - the Moon, Mars, Sputnik, a station, a telescope, a
  capsule, a shuttle - moves into view beside the globe with a label, in any
  timeline (U.S. History's Apollo 11 as much as Space Exploration's).
- **Moon journeys**: a card about an Apollo mission (or Artemis, Chang'e,
  Chandrayaan) launches its spacecraft from the card's place - Kennedy Space
  Center - along an arc to the Moon, into orbit (passing behind it), and on a
  landing mission the Lunar Module sets down on the surface. Leaving the card
  flies the ship home. The Apollo model follows the real craft: Command
  Module and heat shield, Service Module with radiators, RCS quads, SPS engine
  and high-gain antenna, and the Lunar Module docked nose to nose. Sizes are
  drawn for the eye, not to scale.
- **Flights around the Earth** (`src/orbits.ts`): Gagarin's Vostok 1,
  Tereshkova's Vostok 6, Glenn's Friendship 7, Shenzhou 5, Crew Dragon,
  Sputnik and Explorer 1 launch from the card's real site on their launch
  azimuth, climb into orbit and circle the globe (behind it, too) with the
  orbit drawn faintly. Leaving the card brings them down at the real landing
  site - Vostok sheds its instrument module and the sphere comes down under
  its parachute near Saratov - while Sputnik and Explorer burn up. Freedom 7
  flies Shepard's suborbital arc to its Atlantic splashdown. Models: Vostok's
  2.3 m sphere and double-cone instrument module with its gas bottles, the
  black Mercury capsule, Soyuz/Shenzhou, Dragon, and Sputnik's swept
  antennas - drawn at about 2% of the screen.

## Event scenes

A few events have a short illustrated scene (`src/scenes/`). When the card
opens, the camera dives toward the place and the scene fades up through a
soft blur, plays for six to eight seconds with a caption ("Griffin's Wharf,
Boston · 16 December 1773 · Illustration"), and fades back to the globe. The
card's **X** (or Escape) ends a scene early and returns to the globe, the
card still open for **Continue**; outside a scene the X closes the card.
Scenes do not play for people who prefer reduced motion, and never run in a
quiz.

| Event | Scene |
|---|---|
| Jamestown (1607) | the three ships at anchor in the James River as colonists raise the triangular log fort |
| The Mayflower (1620) | the ship rolling through grey swells until the coast comes out of the haze |
| The Boston Tea Party (1773) | night at Griffin's Wharf, lanterns, chests heaved over the side and splashing |
| The Declaration of Independence (1776) | the red-brick State House, the Declaration read to the crowd, the bell swinging, hats in the air |
| The California Gold Rush (1848) | Sutter's Mill and its waterwheel; Marshall finds gold in the tailrace; prospectors and tents follow |
| The Civil War begins (Fort Sumter, 1861) | dawn in Charleston Harbor: shells arc from the shore batteries onto the fort, its flag still flying |
| The transcontinental railroad (1869) | *Jupiter* and No. 119 steam together at Promontory Summit; the golden spike |
| The first powered flight (1903) | a toy-brick Wright Flyer leaves its rail on a sand baseplate at Kitty Hawk, Wilbur running at the wingtip |
| The atomic age (Trinity, 1945) | the test tower before dawn, the flash, the fireball and the mushroom cloud |
| September 11 (2001) | a memorial: the towers on that clear morning with smoke rising, then night and the Tribute in Light - no aircraft, impacts or collapse |

Colours come from a small pastel set of standard LEGO colours (names and
values from Rebrickable's colour list: White, Tan, Light Nougat, Medium
Nougat, Light and Dark Bluish Gray, Bright Light Blue, Medium Azure, Light
Aqua, Yellowish Green, Sand Green, Lavender, Medium Lavender, Bright Pink,
Coral, Bright Light Orange, Sand Blue, and Yellow for minifigure skin). Every
brick material is snapped to the palette colour of its family by `pastel()`
in `kit.ts`, so a new scene can name any colour and still match. All but Trinity are built like toy-brick models (`kit.ts`): studded
baseplates and water, brick-stacked ships, forts, buildings and mountains,
minifigures and a brick Wright Flyer. Trinity keeps a plain, smooth style.
While a scene plays the card steps aside - no picture, a slim translucent
panel on the right - so the scene has the screen and the story stays
readable. Scenes are matched on the card's title (`src/scenes/index.ts`), so the same
event in another timeline gets its scene too. Everything is built in code -
no outside images - and each play gets its own small WebGL renderer, freed
afterwards. Analytics: `scene_play` and `scene_skip`.

## Sharing

The share button beside the "i" (`src/share.ts`) uses the system share
sheet where there is one (phones, Safari, Edge) and otherwise copies the
link with a "Link copied" note. Links are the page's canonical address
(`https://www.timelines.my/world-war-2/`); during a quiz, and from the quiz's
**Share your score** ("I scored 8/10 on the World War II quiz on Timelines.
Can you beat it?"), they add `?quiz`, which opens straight into the quiz.
Every tour card has its own **Share** too. Each event has a page of its
own - `/world-war-2/1941-pearl-harbor/` - which opens the timeline at that
card; its title, description and social image are the event's, and its text
is the story with links to the events either side and the whole timeline.
The build writes one per event (`eventSlugs()` in `src/timelines/meta.ts`
names them, the same way in the build and the app), about 740 in all, and
lists them in the sitemap. On the dev server the same link is
`?timeline=ww2&event=1941-pearl-harbor`.

Analytics: `share` with `method` (native, copy) and `content` (timeline,
quiz, quiz_score, event, site); arriving on an event page logs `event_open`
with `method: link`.

## Search and sharing

The app is one WebGL canvas, which crawlers can't read, so the build turns
it into pages they can (`scripts/seo-pages.ts`, a Vite plugin):

- **A page per timeline** at `/<slug>/` (the slugs are in
  `src/timelines/meta.ts`), each with a title and meta description written for
  search, a canonical URL, Open Graph and Twitter cards, and JSON-LD
  (`BreadcrumbList`, plus a `WebPage` whose `about` links the subject's
  Wikipedia article and whose `mainEntity` lists every event). The home page
  carries `WebSite` and a `CollectionPage` of the timelines.
- **The full text in the page**: every event with its year, place, story and
  image, and every person in the timeline, as plain HTML in the info layer
  ("i"). Screen readers get the same text, and without JavaScript it is shown
  in place of the globe.
- **Crawlable links**: the picker is a list of real links, and every page
  links to all the others.
- **`sitemap.xml` and `robots.txt`** (all crawlers allowed), a web manifest,
  a favicon (SVG, a 16/32/48 px `favicon.ico` from `scripts/build-favicon.mjs`,
  and PNG icons), and a 1200x630 preview per page in `public/og/`.

The pages are the same app: `<html data-timeline>` picks the timeline and
`<base href="../">` keeps assets and data shared. `npm run dev` still uses
`?timeline=<id>`, and in the built site old `?timeline=` links redirect to
the page.

**Deploying on Vercel**: set the project's Root Directory to `power-globe`;
`vercel.json` does the rest (build, output, trailing slashes - the timeline
pages need them - and long caching for hashed assets). Canonical links and
the sitemap use `https://www.timelines.my` (the apex redirects there); set
`SITE_URL` to build for another address. Production deploys from `main`. Canonical links, the sitemap and the preview images use it.
After a visual change, `npm run build && npm run og` re-renders the previews
and icons (Playwright with Chrome), then build again.

## Analytics

Google Analytics 4 through Firebase (`src/analytics.ts`), loaded after the
globe so it never slows the start. Nothing is sent from `npm run dev`; add
`?analytics=debug` to the URL to send events flagged for Firebase DebugView.
Every event carries `timeline_id`. If an ad blocker stops Firebase, the site
works the same.

| Event | When | Parameters |
| --- | --- | --- |
| `page_view` | each load (automatic) | |
| `timeline_load` / `timeline_load_failed` | a timeline is ready / fails | `load_ms`, `start_year`, `quality` |
| `picker_landing`, `picker_open`, `picker_close` | the timeline picker | |
| `search` | typing pauses in the picker | `search_term`, `results` |
| `timeline_select` | a timeline is chosen | `selected_timeline`, `from_timeline`, `method`, `search_term` |
| `year_change` | the slider settles, or arrow keys pause | `year`, `method` |
| `tour_play`, `tour_pause`, `tour_complete`, `tour_end` | the tour | `year`, `stops_seen`, `reason` |
| `tour_stop_view` | a card opens on the tour | `stop_title`, `stop_year`, `stop_kind`, `stop_index` |
| `tour_continue`, `tour_stop_click`, `story_close` | card buttons | stop, `seconds_on_card` |
| `event_open` | a stop is opened from the strip or a detail | stop, `method` |
| `story_person_click`, `image_credit_click` | links on a card | `person`, `license` |
| `country_select`, `person_select`, `leader_select`, `detail_close` | choosing in each timeline | name, `year`, `from` |
| `info_open`, `info_close`, `table_view`, `auto_rotate`, `key_shortcut` | controls | |
| `home_recommend`, `home_load_more` | the home page's five picks for the visitor's country, and "more" | `audience`, `picks`, `shown` |
| `settings_open`, `language_change` | the gear menu | `from`, `to` |
| `quality_change`, `quality_probe` | low / medium / high graphics: chosen, or stepped down on the first visit | `from`, `to`, `auto`, `fps` |
| `city_night`, `city_north`, `city_reset_view` | the 3D cities' controls (`timeline_id` says which city) | `on`, `year`, `heading` |
| `ui_click` | every button, link or input clicked | `control`, `link_url` |
| `exception` | uncaught errors | `description` |

Custom parameters only show in GA reports once registered as custom
dimensions (Admin -> Custom definitions); until then they are visible in
DebugView and in BigQuery exports.

## Code map

| Path | What it does |
|------|--------------|
| `src/shell.ts` | Picker, loading screen, globe, slider, clock, keyboard |
| `src/timelines/` | One module per kind of timeline (`power.ts`; `science.ts` with its `science-data.ts`; `history.ts` for every country), and the registry |
| `src/lifelines.ts` | The strip of life, reign and term bars above the slider |
| `scripts/lib/histories.mjs`, `scripts/build-history.mjs` | Country histories, and their images |
| `src/tour.ts`, `src/clock.ts`, `src/labels.ts`, `src/timescale.ts`, `src/cache.ts` | Shared: tour flights, the time-machine clock, globe labels, BC/AD time scales, the IndexedDB cache |
| `scripts/lib/discoveries.mjs`, `scripts/build-science.mjs` | Discoveries, and the people behind them |
| `scripts/build-data.mjs` | Downloads, joins, densifies and splices the sources, then writes `public/data/` |
| `scripts/lib/cow-iso.mjs` | Maps Correlates of War `ccode` to ISO3. It keys on the number because CoW abbreviations collide with ISO codes |
| `scripts/lib/territories.mjs` | Colony and empire timeline |
| `scripts/lib/tech.mjs` | Technology sources, name matching, and data guards |
| `src/dataset.ts` | Expanded series, empire rollup, territory rules |
| `src/index-model.ts` | One composite index: shares (or per-person ratios), weighting |
| `scripts/lib/history.mjs` | Historical names and flags |
| `scripts/lib/events.mjs` / `scripts/build-events.mjs` | Tour stops, and their image download |
| `src/texture.ts` | Paints the equirectangular choropleth texture and the picking raster |
| `src/globe.ts` | three.js scene: Earth, clouds, atmosphere, sun, city lights, picking |
| `src/earth-shaders.ts` | Earth, cloud, atmosphere and city-light shaders |
| `src/sky.ts` | Sun position and clock formatting |
| `src/cities.ts`, `scripts/build-cities.mjs` | Historical city sizes and names |
| `src/fx.ts` | Travel streaks |
| `src/charts.ts` | Ranking, table view, detail panel, sparkline |
| `src/main.ts` | Wiring, timeline, playback, weights |

Keyboard: ← / → step one year, Shift for ten, Space starts or stops the tour,
Esc closes the open card or panel.

## Data licenses

Our World in Data series are CC BY 4.0. Correlates of War and CHAT data are
free for research use with citation. The notable-people database is CC BY-SA
4.0; only per-country counts derived from it ship with the site. Natural Earth
is public domain. The historical borders (historical-basemaps, A. Ourednik)
are **GPL-3.0**: the derived files in `public/data/borders/` stay under that
licence, so publishing the site means publishing them, with credit, under
GPL-3.0. The clock icon is [Twemoji](https://github.com/jdecked/twemoji)
1f570 (CC BY 4.0). The Earth textures (Solar System Scope) and the Chandler city
data (Reba et al.) are CC BY 4.0. Full citations
are shown in the app under **Weights & sources**.

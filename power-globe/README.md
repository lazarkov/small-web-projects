# Power Globe

An interactive 3D globe that shows each country's share of world power from
1700 to 2025. Technology is part of the score.
- **Explore:** drag the timeline, rotate and zoom the globe, and click a
  country to see what its score is made of.
- **Names and flags** follow the state of the time: the Mughal Empire in 1700,
  the Soviet Union in 1950.
- **Play** runs a guided tour. It travels through time and stops at 26
  turning points and market crashes, flying to each place with a picture and
  a short story. Click a dot on the timeline to open any stop directly.

Inspired by [planeteer](https://github.com/andreumassanet/planeteer). This
version keeps only Earth and keeps it simple.

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (works from any subdirectory)
npm run data       # re-download sources and rebuild public/data/
```

The processed data in `public/data/` is committed, so you only need
`npm run data` to refresh or change the sources.

## The power index

The method is CINC-style, like the Correlates of War Composite Index of
National Capability. For each year:

1. Each component becomes a country's **share of that year's world total**.
2. A country's score is the **weighted average** of its shares, using the
   realist weights below. They are fixed, and the app shows them under
   **How it works**.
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
- **While travelling** there are light streaks and a rolling year counter. An
  optional ambient hum (`src/fx.ts`) is synthesised with Web Audio, with no
  audio files, and is off until **Sound** is clicked. Both respect
  `prefers-reduced-motion`.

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

- **Borders are built from modern pieces.** Each year, the modern Natural Earth
  countries a power held are merged into one region, and only the borders
  between different powers are drawn. Empires form and break up as you move the
  slider. Lines that never matched a modern border, like the partitions of
  Poland or the 1914 Franco-German frontier, can't appear.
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

## Code map

| Path | What it does |
|------|--------------|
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
| `src/fx.ts` | Travel streaks and ambient sound |
| `src/charts.ts` | Ranking, table view, detail panel, sparkline |
| `src/main.ts` | Wiring, timeline, playback, weights |

Keyboard: ← / → step one year, Shift for ten, Space starts or stops the tour,
Esc closes the open card or panel.

## Data licenses

Our World in Data series are CC BY 4.0. Correlates of War and CHAT data are
free for research use with citation. The notable-people database is CC BY-SA
4.0; only per-country counts derived from it ship with the site. Natural Earth
is public domain. The Earth textures (Solar System Scope) and the Chandler city
data (Reba et al.) are CC BY 4.0. Full citations
are shown in the app under **Weights & sources**.

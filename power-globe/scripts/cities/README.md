# Adding a city

A city on the 3D city stage is four things: its geography (built from OpenStreetMap), its events (cards),
its own landmarks and its moments. Tokyo is the worked example throughout: `scripts/cities/tokyo.geo.mjs`,
`scripts/lib/tokyo.mjs`, `src/cities/tokyo/`.

## 1. Geography: `scripts/cities/<id>.geo.mjs`

```
node scripts/build-city-geo.mjs <id>             # fetch what is missing from Overpass, then build
node scripts/build-city-geo.mjs <id> --no-fetch  # build from the cache in data/raw/<id>/ only
node scripts/build-city-geo.mjs <id> --only=rail # just one output (and only its queries)
```

It writes `public/data/<id>/{land,rail,roads,towers}.json`. Every Overpass response is cached in
`data/raw/<id>/`; delete a file there to refetch it. The settings module exports:

| export | what | required |
| --- | --- | --- |
| `bounds` | `[w, s, e, n]`, the same as the city's `CityConfig.bounds` | yes |
| `origin` | `[lon, lat]`, the same as `CityConfig.origin` (for metres) | yes |
| `core` | `[w, s, e, n]`: the inner city. Water, parks, arterials and tall buildings are fetched here. Default `bounds` | |
| `tallTiles` | `[nx, ny]`: split the core's tall-building query into tiles (a big core is too heavy for one). Default `[1, 1]` | |
| `partTiles` | `{ from: [w, s], size: [dlon, dlat], n: [nx, ny] }`: tiles for `building:part` queries (towers mapped as a podium plus parts) | |
| `bigTiles` | `{ name: [w, s, e, n] }`: very tall buildings (80 m+ or 22+ levels) outside the core | |
| `parkNames` | OSM names fetched as parks even when they are not tagged `leisure=park` (palace grounds...) | |
| `moat` | a RegExp on water names that marks moats (kept small and simplified less), besides `water=moat` | |
| `RIVERS` | `{ 'OSM name': ['English name', width m, year dug \| undefined] }`. Only rivers listed here are drawn | |
| `young` | a RegExp on river names: channels dug in the 20th century. Their water areas are left out of the land's holes, so the river line's `opened` year dates them | |
| `riverSplits` | `{ 'OSM name': { test([lon, lat]) => bool, name, opened } }`: the points where `test` is true become a separate, younger river line (Tokyo: the Arakawa floodway) | |
| `PARKS` | `{ 'OSM name': 'English name' }`: parks kept whatever their size. Other parks are kept only above 6 ha | |
| `LINES` | railway lines in priority order: `{ name, match: /relation name/, kind: 'jr'\|'private'\|'subway'\|'shinkansen'\|'monorail'\|'tram', color, opened: year \| ([lon, lat]) => year, key? }`. A track claimed by an earlier line is not drawn again | |
| `EXPRESSWAYS` | `{ match: /way name/, name, opened: year \| ([lon, lat]) => year }` | |
| `trunkExpressways` | `[{ test: /name/, road: EXPRESSWAYS[i] }]`: expressways tagged as trunk roads | |
| `ARTERIALS` | `{ match: /name/, name, opened: year \| null }`. `null` means an old route, there from the start | |
| `LANDMARKS` | a RegExp on building names that the city's landmark layers model themselves. These get `landmark: true` and the towers layer skips them | |
| `NOT_LANDMARK` | a RegExp for names that `LANDMARKS` would wrongly catch | |
| `LANDMARK_SITES` | `[[lon, lat], radius m, min height]`: any tall footprint here is a modelled landmark | |
| `SITES` | `[[lon, lat], radius m, name, year]`: towers that are often mapped only as parts | |
| `KNOWN` | `[/name/, year built]` for well-known towers that lack an OSM `start_date` | |
| `CONDO`, `condoYears` | a RegExp for condominium tower brands, and the years `[from, to]` to spread them over | |
| `DISTRICTS` | `{ box, name, tall: [from, to], short: [from, to], split: m }`: the years for undated towers in a district | |
| `heightYears` | `[[above m, from, to], ...]` (first match): the years for other undated towers. End with `-Infinity` | |
| `maxTowers` | the most towers to keep (tallest first; landmarks are always kept). Default 5000 | |

Opening years should come from general history, and the settings file is the place to cite them.
Every output carries OSM's ODbL attribution through the panel's "Sources" (`osmSource()`).

```js
// scripts/cities/london.geo.mjs
export const bounds = [-0.35, 51.38, 0.15, 51.62];
export const origin = [-0.0877, 51.5081]; // London Bridge
export const core = [-0.25, 51.45, 0.05, 51.56];
export const tallTiles = [2, 2];
export const RIVERS = { 'River Thames': ['River Thames', 250], "Regent's Canal": ["Regent's Canal", 15, 1820] };
export const LINES = [
  { name: 'Metropolitan line', match: /Metropolitan/, kind: 'subway', color: '#9b0056', key: true, opened: ([lon]) => (lon > -0.16 ? 1863 : 1868) },
];
export const LANDMARKS = /^(The Shard|St Paul's Cathedral|Big Ben|Elizabeth Tower)$/;
export const LANDMARK_SITES = [[[-0.0865, 51.5045], 60, 40]]; // The Shard
export const heightYears = [[150, 1995, 2023], [-Infinity, 1960, 2022]];
```

`scripts/build-tokyo-geo.mjs` is a thin wrapper, the same as `build-city-geo.mjs tokyo`.

## 2. Events: `scripts/lib/<id>.mjs`

```
node scripts/build-city-history.mjs <id>             # resolve and download new images, then build
node scripts/build-city-history.mjs <id> --no-fetch  # only cached lookups and downloaded images
```

It writes `public/data/history/<id>.json` (the events, with image credits), `public/history/<id>/*.jpg`
(one thumbnail per event) and `src/timelines/<id>-index.json` (META: the title, search and SEO fields,
and the panel's figures). The lib exports:

```js
export const META = {
  id: 'london', title: 'History of London', span: 'AD 47 – today', summary: '…', keywords: '…',
  seo: { slug: 'history-of-london', titleTag: '…', description: '…', about: { name: 'History of London', wikipedia: 'https://en.wikipedia.org/wiki/History_of_London' }, intro: '…' },
  panel: { population: [[year, people], …], area: [[year, km²], …], tallest: [[year, m, 'name'], …] },
};
export const LEADERS = [['Name', 'Role', from, to], …]; // optional
export const EVENTS = [
  { year: 1666, title: 'The Great Fire', place: 'Pudding Lane', lon: -0.0857, lat: 51.5101, article: 'Great Fire of London',
    story: 'Two or three plain sentences.', when: [9, 2, 1], view: [-0.09, 51.512, 1400, 250, 40], moment: 'great-fire-1666' },
];
```

- `view` is `[lon, lat, distance (10 m units), heading (degrees; 0 means the camera looks north), pitch (degrees above the horizon)]`.
- `when` is `[month, day, UTC hour]`, optional.
- `moment` is optional: a moment id that one of the city's layers acts out.
- `article` is the English Wikipedia article. Its lead image is used only if the file is on Wikimedia Commons
  under a free licence (`scripts/lib/wiki-images.mjs`), and it is credited with its artist, licence and file page.
  Otherwise the card has no image, and the build lists why.
- The lib may instead export one object, `{ ...META, events, leaders }`, with `id` set. Tokyo's `TOKYO` is
  like that and also exports META, EVENTS and LEADERS.

`scripts/build-tokyo-history.mjs` is a thin wrapper, the same as `build-city-history.mjs tokyo`.

## 3. Landmarks: `src/cities/<id>/landmarks*.ts`

There are two frameworks, and each is a layer in the city's `layers()` list. Put them after `towers()`.

### Modelled landmarks: `landmarksLayer` (src/city/layers/landmarks.ts)

Use it for steel, stone and glass buildings modelled at their real size. Each `ModelDef` (src/city/layers/modern-sites.ts)
stands at a site: `heading` is the compass bearing of the model's local -z axis. It is made of parts, and
each part is a `Kit` (src/city/layers/modern-kit.ts) built in metres. A part rises from `y0` to `y1`
through its life `[build start, built, demolition start, gone]`: a clipping plane climbs, and
cranes ride on top. When the part falls, the plane sinks. At night it lights up (glow, windows, lamps, beacons).

```ts
import { landmarksLayer } from '../../city/layers/landmarks';
import { Kit } from '../../city/layers/modern-kit';
import { INF, type ModelDef } from '../../city/layers/modern-sites';

function shard(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x8fa3b4);                     // material key (matte, stone, paint, metal, roof, glass, curtain, lamp) and colour
  k.box(0, 0, 0, 60, 300, 50);                    // cx, y0, cz, sx, sy, sz in metres; also block, strut, lathe, prismRing, hip...
  return {
    id: 'shard',
    site: { lon: -0.0865, lat: 51.5045, heading: 0 },
    parts: [{
      kit: k, y0: 0, y1: 310,
      life: [[2009.2, 2012.5, INF, INF]],          // rises 2009-12 and still stands
      opts: { curtain: { bay: 1.5, floor: 4, mx: 0.05, my: 0.2, lit: 0.6 } },
      beacons: [[0, 310, 0]],
      cranes: [{ x: 0, z: 0, ry: 0.6, ride: true }],
      tag: 'shard',
    }],
  };
}

export const landmarksModern = () => landmarksLayer({
  id: 'landmarks-modern',                         // keep the 'landmarks' prefix: the quakes' sway finds it by that
  models: (lite, frame) => [shard(lite)],         // frame(site)(lon, lat) -> model metres, for footprints from OSM
  moments: {
    // e.g. a first light-up. play() runs each frame until it returns false, and the part's night glow is left to it.
    'shard-2012': { site: 'shard', tag: 'shard', play: (p, e, night) => {
      for (const [m, , k] of p.mats.glow) m.emissive.setRGB(0.6, 0.8, 1).multiplyScalar(k * Math.max(0.8, night));
      return e < 12;
    } },
  },
});
```

Tokyo's models are in `src/cities/tokyo/modern-*.ts`, and its Skytree light-up is in `landmarks-modern.ts`.
`groundAt(lon, lat)` (optional, in metres) raises sites onto a terrain. The default is 0.

### Baked old landmarks: `oldLandmarksLayer` (src/city/layers/landmarks-old.ts)

Use it for castles, temples, churches and bridges built from many small pieces with the old kit
(src/city/layers/old-kit.ts). It has textured PBR materials (stone, plaster, wood, lacquer, tile,
copper, metal, earth, glow, lantern), roofs and battered stone walls. Each piece has a life (`Kit.piece`).
Everything is baked into one mesh per material, and the year is a single uniform, so setYear costs nothing.
Pieces with `burn: 1` char as they go. Pieces with `burn: 2` also burn down when the burn moment plays.

```ts
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';

export const landmarksOld = () => oldLandmarksLayer({
  id: 'landmarks-old',
  async build(kit, ctx) {
    const [x, z] = ctx.toXZ(-0.0983, 51.5138);    // Old St Paul's
    kit.place(x, 0, z, 90);                       // origin and compass heading; the model is in metres from here
    kit.piece({ from: 1314, to: 1666.67, rise: 30, fall: 0.05, burn: 2 }, 0);
    kit.box('stone', 0xb8b0a0, 30, 25, 180);      // mat, colour, w, h, d (x, y, z, ry); also cyl, beam, roof(), stoneWall()...
  },
  burn: { moment: 'great-fire-1666', window: [1666.5, 1666.8] },
});
```

Tokyo's castle, temples, bridges and watchtowers are in `src/cities/tokyo/old-sites.ts` and `old-parts.ts`
(the Japanese pieces), and the layer is in `landmarks-old.ts`.

Both kinds of landmark also hold ground, so the city fabric and trees keep clear of them. List that ground in
`CityConfig.reserved()` as `[lon, lat, radius m, from, to | null]`.

## 4. Moments: `src/cities/<id>/moments.ts`

`momentsLayer({ handlers, fallback, ambient, drones })` (src/city/layers/moments.ts) acts out a card's
`moment` id. Put it after `transport()`. A handler gets the kit `k` and returns a run, `{ end, step(t, dt), stop? }`.
The run ends after `end` seconds, or when the year leaves the moment's year by more than 3 years.

The kit gives you:

- `k.light` and `k.smoke`: particle pools.
- `k.wind`.
- `k.fx`: `shake`, `shakeFreq`, `shearX`/`shearZ` (the sway), `dim` (night by day) and `fireGlow`.
- `k.ringsFor(id)`: the moment's burned areas from destruction.json, or from `fallback`.
- `k.extentAt(year)`.
- `k.xz` and `k.at(lon, lat, t)`.
- `k.budget()`.
- `k.look()`.

The building blocks:

| block | what |
| --- | --- |
| `fireRun(k, FireSpec, { end })` | a fire spreading over rings from its outbreaks, driven by the wind |
| `quakeRun(k, { strength, shakeEnd, swayK, dust, dustN, fire?, night?, end })` | shake, sway and dust, then the fires that follow |
| `swayRun(k, …)` | the long, slow sway of a distant quake |
| `raidRun(k, { target, dir, fire, end })` | a night air raid, shown without harm: searchlights, a distant bomber stream, the fires' glow and smoke |
| `fireworks(k, [[x, z, weight]], n, t0, span)` | fireworks; `firework(k, x, z, delay)` fires one |
| `jetsRun(k, …)` | a jet team trailing coloured smoke |
| `droneRun(k, { end })` | a drone show (pass `drones: { at, y, radius }` to the layer) |
| `fireWhirl(k, x, z, envelope)` | a fire whirl, for a run's `extra` |
| `dustPuffs(k, rings, n, t0, t1, tint)` | puffs of dust |
| `env`, `rnd`, `ringAround` | helpers |
| `chimneySmoke(sites, years)`, `hearthSmoke(years)` | ambient life between moments |

```ts
import { fireRun, fireworks, momentsLayer, quakeRun, chimneySmoke, type MomentHandler } from '../../city/layers/moments';

const greatFire: MomentHandler = (k) => {
  k.wind.set(8, 0, 2);                            // an easterly gale (scene units/s)
  return fireRun(k, {
    rings: k.ringsFor('great-fire-1666'),
    origins: [k.at(-0.0857, 51.5101, 0)],         // Pudding Lane, at t = 0 s
    wind: [0.97, 0.24], spread: 6, burn: 4, cells: k.budget(), pall: 1.2,
  }, { end: 11 });
};

const quake1906: MomentHandler = (k) =>
  quakeRun(k, { strength: 1.3, shakeEnd: 3.5, swayK: 0.015, dust: k.ringsFor('quake-1906'), dustN: k.ctx.lite ? 80 : 200, end: 12,
    fire: { rings: k.ringsFor('quake-1906'), origins: [k.at(-122.40, 37.79, 2)], wind: [0, -1], spread: 5, burn: 4.5, cells: k.budget() } });

const jubilee: MomentHandler = (k) => {
  const [x, z] = k.xz([-0.1195, 51.5033]);
  fireworks(k, [[x, z, 1]], 24, 0.5, 8);
  return { end: 11, step: (t) => { k.fx.dim = t < 1 ? t : t > 10 ? 11 - t : 1; } };
};

export const moments = () => momentsLayer({
  handlers: { 'great-fire-1666': greatFire, 'quake-1906': quake1906, 'jubilee-2012': jubilee },
  fallback: [/* { id, year, rebuilt, rings: [[[lon, lat], …]] } until destruction.json has them */],
  ambient: [chimneySmoke([[-0.03, 51.5]], [1820, 1840, 1950, 1970])],
});
```

Keep disasters and war non-graphic: glow, smoke, light, then the aftermath as burned ground. Show no people
harmed and no aircraft impacts. Tokyo's handlers (fires, quakes, the 1945 raid, both Olympics, 2011) are in
`src/cities/tokyo/moments.ts`.

A layer's `moment(id)` returns true when it handles the moment, and the stage stops at the first layer that does.
A landmark layer can watch a moment without claiming it by returning false, as the burn moment does.

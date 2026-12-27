# STEAM PUNK

An 80s-arcade crime romp through **Shibuya, Tokyo**, in bright pastels with a light steampunk touch
(every car has a brass chimney puffing steam). One character, a fixed-angle camera that follows you
from high above, GTA II-style health, wanted level, score and lives.

Chapter 1 is Shibuya and Harajuku, about 2.4 x 2.8 km of real OpenStreetMap streets and buildings,
from Shibuya station and the Scramble Crossing up to Meiji Jingu, Yoyogi Park and Omotesando.

```
npm install
npm run dev        # play at the URL Vite prints
npm run build      # static site in dist/
npm run typecheck
npm run map        # re-fetch OSM and rebuild public/data/shibuya.json (cached in data/raw/)
```

## Playing

| Key | On foot | Driving |
| --- | --- | --- |
| WASD / arrows | move (screen directions) | throttle, brake/reverse, steer |
| Shift | sprint | |
| Space / J | punch, swing, shoot (hold for guns) | handbrake (drift) |
| E / Enter | get in the nearest car (jacks the driver) | get out (below ~25 km/h) |
| Q / Tab | next weapon | |
| H | | horn |
| P / Esc | pause menu: resume, edit fighter, quit to title (the run waits behind the title: RESUME) | |
| M | world map (click a place: waypoint) | |
| K | skill tree | |
| I | character and bags (gear) | |
| V / N / F | mute / music / FPS counter | |

- **Your fighter**: the first game opens CREATE YOUR FIGHTER. Pick one of eight starters, a name (6 letters),
  sex (M/F/unspecified), height, build, muscle (slim to jacked), skin, hair style and colour, eyes and face on a censored paper doll,
  then one whole outfit (Steam Punk, Dojo Gi, 80s Tracksuit, Commando, Grease Monkey, Jungle Explorer,
  Wrestler, Midnight Rider). R randomises. NEW GAME on the title always opens it, EDIT FIGHTER in the pause menu (or C on the title) changes it later; it is saved in localStorage.
  Each starter has a pose, a face detail and a catchphrase (shown in a speech bubble and when the game starts).
- **Dev test menu** (src/dev/devmenu.ts, dev server only, never in a build): press ` or F9. Presets (ROOKIE, VETERAN, LEGEND, MOST WANTED) plus buttons for level, all skills with a chosen capstone, all jobs done, discover the whole map, wanted 0-5 stars, every weapon with ammo, heal, god mode and money. Progress changes are saved like normal play.
- **Fist combos** (src/game/combo.ts): bare-handed, keep pressing Space/J in rhythm to chain moves. Everyone can JAB; every further link is learned with skill points in the STREET MOVES column of the skill tree, in order: CROSS (lv 4), FRONT KICK (8), ROUNDHOUSE (14, hits up to 3), SPINNING KICK (22, all round), STEAM UPPERCUT finisher (30, always knocks down). Pause too long and it starts over.
- **Gear** (src/game/gear.ts, src/ui/inventory.ts): eight slots (head, neck, chest, hands, waist, legs, feet, ring), five qualities (common white, uncommon green, rare blue, epic purple, legendary orange), stats ATTACK / DEFENCE / STAMINA / AGILITY. Downed enemies sometimes drop loot (soldiers and riot police most, and better); every finished job drops at least an uncommon. Walk over it to take it: it binds to you, is worn at once if the slot is empty or it is better, otherwise goes into the 24 bag slots. I opens the character screen: wear, take off, compare, scrap for yen. Saved with your progress.
- **Underground rules** (deliberately never shown in the game; see applyPhysique in src/game/avatar.ts): height,
  build and muscle change run speed, punch power, health, toughness, aim and driving (tall = worse grip),
  and each outfit carries a hidden game plan (brawler, speedster, gunner, driver, scavenger, tank, outlaw,
  all-rounder). Looks matter too: a unique appearance (loud hair, mohawk, face paint, flashy outfit, extreme
  size) gets you spotted from further away and takes longer to shake off the police; a plain dark look blends in
  (much less effect inside a car). Sex and skin colour change nothing.
- **Health**: a brawler-style bar under your fighter's portrait (top left); the last enemy you hit gets their own
  portrait and bar below it. 200 HP, slowly regenerating to half when out of combat. Health pickups (pink gems) restore half, brass gems give armour.
- **Buildings**: 518 real places can be entered (konbini, shops, department stores, cafes, ramen,
  libraries, stations, shrines, karaoke, game centres, museums). Walk up to the glowing door and press E.
  Hotels and offices are staff-only: you'll be asked what you're doing there, then escorted out.
- **Map**: the round minimap (bottom right) shows green buildings you can enter, amber staff-only ones
  and grey closed ones, with a letter per door type and an arrow to the nearest door.
  Hit zero and you're **WASTED**: lose a life and your weapons, respawn at the nearest hospital.
- **Wanted level**: five stars. Crimes add heat, double if a cop sees it. 1 star: cops on foot try
  to arrest you (a cop holding you, or reaching you in a stopped car, means **BUSTED**: weapons
  confiscated, respawn at the nearest koban). 2+: patrol cars chase. 3+: cops shoot. Stay out of a
  cop's sight for 7 s and the stars drain.
  Stars climb one at a time and the higher ones take a sustained rampage. 4 stars: the **riot squad** (kidotai in
  navy armour and visored helmets, some with shields, MP5s and shotguns) arrives in armoured vans. 5 stars:
  **the army**: soldiers on foot, **steam tanks** (a turret that tracks you and fires shells; they crush cars; you
  can blow one up, or take one and fire it with Space) and **gunships** that circle overhead with a searchlight
  and rake whoever is in it (shoot them down; outrun the light in a fast car).
- **NPCs**: pedestrians (wait at kerbs for the light, window-shop, chat, flee gunfire, some fight back),
  traffic (keeps left, traffic lights with an all-walk phase at the Scramble, queues, stops for people),
  police, and two gangs. The **Yakuza** (black suits, sunglasses, Center Gai/Udagawacho) jump anyone
  who comes close. The **Bosozoku** (long tokkofuku coats, pompadours, Takeshita Street) leave you alone
  until you start something. Hostiles get a coloured ring and a red diamond; whoever hits you flashes red
  and a red arrow at the screen edge points at them.
- **Money**: yen (green, under the score). Gangsters drop cash, peds and cops sometimes, wrecks pay,
  and there are cash gems around. WASTED and BUSTED cost money.
- **Shops**: inside a shop, walk up to the counter, E opens the menu, W/S pick, E buys, Esc leaves.
  Konbini and food places heal; seven shops are **gun shops** (e.g. PISTON & POWDER).
- **Weapons** (gem pickups, gang drops, gun shops), modelled on the classic counter-terror shooter line-up: Knife,
  Glock-18, Desert Eagle, MP5, Nova shotgun, AK-47, M4A4, AWP, plus **HE grenades** (tap to lob at the nearest target,
  they bounce and go off after 1.7 s) and the **RPG-7** (rockets explode on contact and can bring down a gunship).
  The police carry Glocks and MP5s, the army AK-47s and M4s. Gun shops unlock them by level, the RPG at 30.
- **Progression**: XP and player level 1-50 (saved in localStorage; game over keeps it, RESET PROGRESS on the title menu, or hold R 2 s on the
  title to wipe it). XP from jobs (most), first visits, gang fights, escaping cops, driving, shopping.
  Buildings unlock by level: konbini 1, cafe 2, shop 3, restaurant 4, game center 6, gun shop 8, karaoke 10,
  department 12, library 15, shrine 18, museum 22, station 26, hotel 30, office 36. Better guns unlock too.
- **Jobs** (purple "!" markers, E to start): delivery, cash drop, turf war, street race, car theft, escape the cops.
- **Skills** (K): five branches (Brawler, Gunslinger, Wheelman, Hustler, Ghost), one skill point per level
  (two every fifth). Five capstones at the top; taking one seals the others.
- **Map** (M): all of Tokyo, only Chapter 1 (Shibuya + Harajuku) playable. Click a place to set a waypoint;
  the minimap and a beam in the street lead you there. Places show as spinning 3D markers in the street.
- **Score**: chain mayhem within 3.5 s for a multiplier up to x8. Extra life every 50,000. Top ten
  arcade table under your fighter's name, saved automatically at game over (localStorage).

## Analytics and SEO

Google Analytics runs through Firebase (`src/analytics.ts`). Nothing is sent in `npm run dev`; add `?analytics=debug` to send events anyway.

The site lives at https://steampunk.wtf/. Its SEO is in `index.html` and in `public/`: robots.txt, sitemap.xml, llms.txt, the manifest, the share image and the IndexNow key. After a deploy that changes the page's text, run `npm run indexnow`.

The full handbook, with every event, Search Console, caching and the checklists, is [docs/SEO-ANALYTICS.md](docs/SEO-ANALYTICS.md).

## Performance

Performance was the main design constraint:

- **Static city**: about 12,000 buildings, roads, markings, parks and thousands of trees, merged into
  200 m chunks. Two draw calls per visible chunk; the frustum culls the rest (~0.7M triangles total).
- **No textures**: windows, shopfronts, neon signs and roof grain are procedural in one shader
  (`src/render/materials.ts`).
- **Visibility tricks in the same shader**: anything above `uClip` is cut away (insides show as a
  flat cap), and anything on the camera side that hides the ground near the player is cut away
  above knee height. You are never hidden behind a building.
- **Actors**: every person (seven boxes) and car (five boxes) is instanced, about a dozen draw calls
  in total. Particles are one `Points` draw and tracers one `LineSegments`, from fixed pools with no
  allocation while playing.
- **Collision** is a 0.5 m grid rasterised once at load: walls, rays and "what am I standing on"
  are single array reads. AI follows OSM's road graph (directed for cars, with one-way streets).
- **Simulation**: fixed 60 Hz steps, about 0.7 ms per step with ~100 people and ~30 cars around.
  Pixel ratio is capped at 1.5. Scanlines are CSS.

## Layout

```
scripts/build-map.mjs   OSM -> public/data/shibuya.json (Overpass fetch, projection, simplification)
data/power-globe/       what came from power-globe: Tokyo tower heights, the city frame, Tokyo config
src/map.ts              decoded map types
src/grid.ts             collision / surface grid
src/graph.ts            road graphs for driving and walking
src/render/             city meshes + shader, instanced actors, particles and pickups
src/game/               game state, spawning, wanted level (game.ts), player, NPC AI, cars, combat
src/ui/                 pixel-art UI: HUD, screens, logo, portraits, round minimap, high scores
src/interior/           procedural interiors per building type, their own collision grid and staff AI
src/audio.ts            synthesised sound effects, engine, siren, synthwave loop (WebAudio, no files)
```

## From power-globe

The project started from `~/Projects/small-web-projects/power-globe`'s Tokyo stage: its local city frame (`src/city/geo.ts`),
its Overpass fetcher (`scripts/build-city-geo.mjs`) and its Tokyo tower heights
(`public/data/tokyo/towers.json`, used when OSM has no height). Power-globe's Tokyo is drawn at
metro scale (only 40 m+ towers and arterial roads), so the playable street level is fetched
separately: every building, street, footpath, park and street tree in the district.

## The night look

The rainy neon night is modelled on [Threejs-Punk](https://github.com/ektogamat/threejs-conference)
(MIT, (c) 2026 Anderson Mancini and Sunag), rebuilt for WebGL and a camera looking down. Only its
techniques and tuning are used, none of its models, textures, videos or sounds:
- `src/render/lighting.ts`: light pools from lamps, signs, shops and cars, plus their reflections, in two top-down textures.
- `src/render/post.ts`: bloom, wet-street streaks, the grade, edge colour fringing and grain.
- `src/render/rain.ts`: stateless GPU rain and splash rings.
- `src/render/signs.ts`: the neon sign atlas: what each building sells, in English words with a pictogram.
- `src/render/materials.ts`: the night grade, wet puddles and ripples.

## How people move

`src/game/gait.ts` gives the walk, jog and run, modelled on
[three-procedural-locomotion](https://github.com/PabloMesquida/three-procedural-locomotion) (MIT, (c) 2026
Pablo Mesquida), whose gait is tuned against motion capture. Each foot has its own phase and stays
planted on the ground while the body passes over it, the legs reaching it by two-bone IK. The pelvis
rides over the stance leg, the arms swing against the legs, and above about 2 m/s the walk blends into
a jog with a flight phase, then a full run.

Map data (c) OpenStreetMap contributors, ODbL 1.0. Font: Press Start 2P (SIL Open Font License).
Night look after Threejs-Punk (MIT) and gait after three-procedural-locomotion (MIT): full notices in `THIRD_PARTY_LICENSES.md`.

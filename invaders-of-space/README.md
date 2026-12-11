# EARTH INVADERS

A 1978-style arcade shooter fought in 3D across the real Solar System, with a strategy layer where **time is the currency**.

The war starts on today's real date. The aliens' mothership, a ship the size of a planet, waits beyond the Kuiper belt. They hold stations on the solid worlds (the Moon, Mars, Mercury, Venus, Ceres, Ganymede, Titan, Triton, Pluto) and come for Earth.

## The loop

1. **Wave** (2-3 minutes): an arcade formation marches side to side and comes closer at each edge. Shoot it down from behind bunkers. A mystery scout crosses the top for bonus days.
2. **Debrief**: every invader stopped buys humanity days.
3. **Command** (the Solar System map): spend those days, then choose the next mission.
   - **Research**: 6 fields × 5 tiers: Weapons, Defence, Propulsion, Industry, Intel, Habitat.
   - **Builds**: reserve ships, escort drones, orbital turrets, rebuilt cities, stations on freed worlds.
   - **Missions**: defend Earth, or attack a world in reach.

Each wave moves the calendar 3 months on.

## The campaign

- **Act I**: hold Earth for 5 waves (one year).
- **Then strike back**: Propulsion opens the worlds in order: Moon → Mars (Venus and Mercury optional) → Ceres → Ganymede → Titan → Triton → Pluto → the Mothership (three phases: hull, ring, core).
- **Stations**: freed worlds can host human stations, each with its own bonus.

The aliens research too. Their tech grows every wave and unlocks new invaders:

| Alien tech | New invader |
| --- | --- |
| 2 | Hornets (fire more often) |
| 5 | Brutes (armoured) |
| 9 | Divers (break formation and ram) |
| 13 | Wardens (carry a shield) |
| 17 | Splitters (break in two) |

Every 4 waves after the first year they raid something of yours. Lose a defence of Earth and a city falls. **Lose all your cities and the war is lost.**

**Normal or Hard.** Hard gives 75% of the time income, aliens that learn 1.5× faster, 2 ships instead of 3, and no rebuilding cities without Arcologies.

## Controls

- **Keyboard**: ← → or A D to move, Space to fire, P or Esc to pause.
- **Touch**: drag anywhere to move; the ship fires while your finger is down.

## Development

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
```

Checking the look in a headless browser (dev server on port 5199):

```sh
npx vite --port 5199 &
node scripts/shot.mjs 1440 900   # title, story, wave, debrief, map → /tmp/ios-shots
node scripts/worlds.mjs          # assaults on a few worlds
node scripts/flow.mjs            # the campaign: defence year, Lunar Transit, game over
```

In development, `window.ios` has test hooks: `win()`, `lose()`, `save()`, `jump(world, stage, tech)`, `lastStand()`.

## Code

- `src/game/`: rules with no drawing:
  - `config.ts`: title and difficulty
  - `tech.ts`: research and builds
  - `worlds.ts`: the worlds
  - `state.ts`: save, economy, missions, raids
  - `plan.ts`: how each wave is made up
- `src/wave/`: the arcade:
  - `arena.ts`: the 3D stage over a world
  - `wave.ts`: the rules of a wave
  - `sprites.ts`: the pixel art, as voxels
  - `input.ts`: keyboard and touch
- `src/ui/`: the HUD, the command map and the screens
- `src/solar/`: the Solar System stage, copied from `power-globe`'s Solar System timeline. It drives the command map, and its planet shaders light the waves.

The pixel art is original to this game. The planet photographs come from Solar System Scope (CC BY 4.0, from NASA mission data). The pixel font is Press Start 2P (SIL OFL).

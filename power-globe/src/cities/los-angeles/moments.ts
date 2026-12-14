import type { CityLayer } from '../../city/types';
import type { XZ } from '../../city/layers/moments-fire';
import {
  chimneySmoke,
  dustPuffs,
  env,
  fireRun,
  fireworks,
  hearthSmoke,
  momentsLayer,
  quakeRun,
  ringAround,
  rnd,
  smoothstep,
  type Ambient,
  type Destruction,
  type MomentHandler,
  type MomentKit,
  type MomentRun,
} from '../../city/layers/moments';
import { sample } from '../../city/layers/moments-fire';
import { beamsSweep, doves, flashes, grounded, groundedAmbient, salute, torch } from './moments-fx';
import { oilFields } from './moments-oil';
import { cascades } from './moments-water';

/**
 * Los Angeles's moments, acted out by the engine's moments layer when their
 * card comes up, each 12-17 seconds and then fading out:
 *
 *   oil-1892         the Los Angeles City oil field: derricks rise one after
 *                    another along the belt west of downtown, beams nodding,
 *                    boiler smoke (the fields stand through the years too:
 *                    moments-oil.ts)
 *   aqueduct-1913    the first water tumbles down the Cascades at Sylmar and
 *                    runs on to the reservoir (moments-water.ts)
 *   olympics-1932    the torch lit on the Coliseum's peristyle, a gun salute,
 *                    doves released, then searchlights and fireworks at dusk
 *   watts-1965       night: the glow and smoke of fires over Watts and South
 *                    Los Angeles - no people, only smoke and light
 *   olympics-1984    night: the torch, searchlights, fireworks over the Coliseum
 *   northridge-1994  4:31 am: the shake and sway, dust, the blue-green flashes
 *                    of failing transformers across the valley, gas-main fires
 *   fires-2025       night: the Palisades and Eaton fires running down the
 *                    hills in the Santa Ana wind, their smoke blown out to sea
 *
 * Disasters and unrest stay non-graphic: smoke, glow and light, then the
 * aftermath as burned ground (destruction.json; the fabric's business).
 * Particles are set on the city's hills (moments-fx.ts `grounded`).
 * Between moments: adobe hearth smoke over the pueblo, refinery and factory
 * smoke through the smog years.
 */

type LL = [number, number];

// Until destruction.json has them: rough areas (the file's rings win, by id).
const FALLBACK: Destruction[] = [
  { id: 'watts-1965', year: 1965.61, rebuilt: 1985, rings: [[[-118.262, 33.932], [-118.232, 33.932], [-118.229, 33.96], [-118.245, 33.99], [-118.27, 33.99], [-118.268, 33.955]]] },
  { id: 'northridge-1994', year: 1994.05, rebuilt: 1997, rings: [[[-118.56, 34.215], [-118.51, 34.215], [-118.51, 34.25], [-118.56, 34.25]]] },
  {
    id: 'fires-2025',
    year: 2025.02,
    rebuilt: 2032,
    rings: [
      [[-118.6, 34.05], [-118.52, 34.035], [-118.49, 34.06], [-118.5, 34.1], [-118.56, 34.11], [-118.6, 34.09]],
      [[-118.17, 34.17], [-118.1, 34.17], [-118.075, 34.21], [-118.1, 34.24], [-118.15, 34.22]],
    ],
  },
];

// The Coliseum: its centre, and the peristyle's torch 152 m east of it at 31.5 m (landmarks-modern-venues.ts).
const COLISEUM: LL = [-118.28785, 34.01406];
const TORCH_E = 15.2;
const TORCH_Y = 3.15 + 0.6;

/** A run that also eases the day to night (dim) over its life. */
function nightly(k: MomentKit, run: MomentRun, level = 1): MomentRun {
  return {
    end: run.end,
    step(t, dt) {
      run.step(t, dt);
      k.fx.dim = Math.max(k.fx.dim, level * env(t, -1, 1, run.end - 1.8, run.end));
    },
    stop: run.stop,
  };
}

/** Steps run together, for the given seconds; their stops all called. */
function together(end: number, steps: ((t: number, dt: number) => void)[], stops: (() => void)[] = []): MomentRun {
  return { end, step: (t, dt) => steps.forEach((s) => s(t, dt)), stop: () => stops.forEach((s) => s()) };
}

function coliseum(k: MomentKit) {
  const [cx, cz] = k.xz(COLISEUM);
  return { cx, cz, tx: cx + TORCH_E, tz: cz };
}

// ---- 1932: the Games of the Xth Olympiad (an afternoon opening; searchlights and fireworks as the day ends) ----
const olympics1932: MomentHandler = (raw) => {
  const k = grounded(raw);
  const { cx, cz, tx, tz } = coliseum(k);
  k.wind.set(1.5, 0, 0.8);
  // The salute from the field's west end, then the doves.
  salute(k, [[cx - 9, cz + 2], [cx - 9, cz - 2], [cx - 8, cz]], 7, 1.2, 0.45);
  doves(k, cx, cz, k.ctx.lite ? 70 : 160, 2.8);
  const flame = torch(k, tx, TORCH_Y, tz, [0.6, 1.4, 14, 15.5]);
  const beams = beamsSweep(k, cx, cz, { r0: 60, r1: 160, alpha: 0.16, env: [8, 10, 14, 15.5], length: 1100 });
  fireworks(k, [[cx, cz, 0.6], [tx, tz, 0.4]], k.ctx.lite ? 12 : 18, 9.5, 5, 30);
  return together(
    16,
    [
      (t, dt) => {
        // The day turns toward dusk for the finale.
        k.fx.dim = 0.7 * env(t, 6.5, 9.5, 14.5, 16);
        flame(t, dt);
        beams.step(t);
      },
    ],
    [beams.stop],
  );
};

// ---- 1984: the Games of the XXIIIrd Olympiad, at night ----
const olympics1984: MomentHandler = (raw) => {
  const k = grounded(raw);
  const { cx, cz, tx, tz } = coliseum(k);
  k.wind.set(2, 0, 1);
  const lite = k.ctx.lite;
  const flame = torch(k, tx, TORCH_Y, tz, [1.2, 2, 14.5, 16]);
  const beams = beamsSweep(k, cx, cz, { r0: 40, r1: 220, alpha: 0.2, env: [0.5, 2, 13.5, 15.5], length: 1300 });
  // Fireworks from the rim and the peristyle, building to a finale.
  const rim: [number, number, number][] = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * 6.283;
    return [cx + Math.cos(a) * 14, cz + Math.sin(a) * 9, 0.08] as [number, number, number];
  });
  fireworks(k, [[tx, tz, 0.4], ...rim], lite ? 18 : 30, 3, 6, 6);
  fireworks(k, [[cx, cz, 1]], lite ? 12 : 22, 9.5, 2.5, 25);
  return nightly(k, together(16, [flame, (t) => beams.step(t)], [beams.stop]));
};

// ---- 1965: Watts, six nights in August (smoke and glow only) ----
const watts: MomentHandler = (raw) => {
  const k = grounded(raw);
  const rings = k.ringsFor('watts-1965');
  k.wind.set(4, 0, -2.5); // the afternoon sea breeze, onshore from the south-west
  // Fires catch here and there across the area over the nights, not in one front.
  const spots = sample(rings, 7);
  return nightly(
    k,
    fireRun(
      k,
      {
        rings,
        origins: spots.map(([x, z], i) => ({ x, z, t: 0.6 + i * 1.1 })),
        wind: [0.85, -0.53],
        // Slow, scattered burning that lasts the whole moment, dying down at its end.
        spread: 7.5,
        burn: 6.5,
        cells: Math.round(k.budget() * 0.75),
        power: 0.55,
        pall: 1.1,
        smoke: [0.13, 0.12, 0.11],
      },
      { end: 15, level: 0.8 },
    ),
    0.95,
  );
};

// ---- 1994: Northridge, 4:31 am ----
const northridge: MomentHandler = (raw) => {
  const k = grounded(raw);
  const rings = k.ringsFor('northridge-1994');
  const lite = k.ctx.lite;
  // The worst-hit ground: the epicentre's neighbourhoods, Sherman Oaks, Granada Hills, Sylmar.
  const [ex, ez] = k.xz([-118.537, 34.213]);
  const valley = [ringAround(ex + 900, ez + 300, 1600, 900, 14)];
  // Power failing: transformers flash blue-green across the valley.
  flashes(k, sample(valley, lite ? 26 : 60), 0.25, 6.5);
  dustPuffs(k, rings, lite ? 50 : 130, 0.4, 3.5, [0.32, 0.29, 0.24], 0.9);
  // Gas mains broke and burned: Balboa Boulevard (Granada Hills), the mobile-home parks of Sylmar, Sherman Oaks.
  const fires: LL[] = [[-118.5013, 34.2704], [-118.4475, 34.3045], [-118.4425, 34.3075], [-118.5445, 34.2105], [-118.4585, 34.1535], [-118.535, 34.235]];
  const fireRings: XZ[][] = fires.map((f) => {
    const [x, z] = k.xz(f);
    return ringAround(x, z, 22, 22, 8);
  });
  k.wind.set(-1.5, 0, 1); // a still, cold January night; a faint drift from the north-east
  return quakeRun(k, {
    night: true,
    strength: 1.25,
    shakeEnd: 3.5,
    dust: [ringAround(ex, ez, 600, 500, 12)],
    dustN: lite ? 70 : 180,
    swayK: 0.016,
    end: 14,
    fire: {
      rings: fireRings,
      origins: fires.map((f, i) => k.at(f[0], f[1], 2.2 + i * 0.55)),
      // The fires are small and far apart, so random sampling over their rings finds few cells
      // (fewer still on phones): seed each with cells of its own.
      extra: fires.flatMap((f, i) => {
        const [x, z] = k.xz(f);
        return [0, 1, 2].map((j) => ({ x: x + rnd(-12, 12), z: z + rnd(-12, 12), t: 2.2 + i * 0.55 + j * 0.5, power: 1.3 }));
      }),
      wind: [-0.6, 0.8],
      spread: 3,
      burn: 7.5,
      cells: Math.round(k.budget() * 0.3),
      pall: 0.35,
      power: 0.8,
    },
  });
};

// ---- 2025: the Palisades and Eaton fires (smoke and glow on the hills) ----
const fires2025: MomentHandler = (raw) => {
  const k = grounded(raw);
  const all = k.ringsFor('fires-2025');
  const lite = k.ctx.lite;
  // West of the city the Palisades, east the Eaton fire.
  const cxOf = (r: XZ[]) => r.reduce((s, p) => s + p[0], 0) / r.length;
  const [px] = k.xz([-118.53, 34.07]);
  const west = all.filter((r) => cxOf(r) < px + 2000);
  const east = all.filter((r) => cxOf(r) >= px + 2000);
  // The Santa Ana: a gale from the north-east, carrying the smoke south-west over the ocean.
  k.wind.set(-11, 0, 8);
  const wind: XZ = [-0.8, 0.6];
  const cells = Math.round(k.budget() * 0.55);
  const pali = fireRun(
    k,
    {
      rings: west.length ? west : all,
      // Above the Palisades (Skull Rock trailhead), about 10:30 in the morning.
      origins: [k.at(-118.5435, 34.0725, 0.5)],
      wind,
      spread: 8,
      burn: 5,
      cells,
      power: 0.85,
      pall: 1.6,
      smoke: [0.16, 0.14, 0.12],
    },
    { end: 16 },
  );
  const eaton = east.length
    ? fireRun(
        k,
        {
          rings: east,
          // Eaton Canyon, 6:18 in the evening.
          origins: [k.at(-118.098, 34.192, 2.5)],
          wind,
          spread: 7,
          burn: 5,
          cells,
          power: 0.85,
          pall: 1.6,
          smoke: [0.16, 0.14, 0.12],
        },
        { end: 16 },
      )
    : null;
  // Embers flung downwind over the burning hills.
  const embers = sample(all, 300);
  let acc = 0;
  return nightly(
    k,
    together(16, [
      (t, dt) => {
        pali.step(t, dt);
        eaton?.step(t, dt); // the kit's fire lights follow the later fire
        acc += dt * env(t, 1.5, 3, 12, 15) * (lite ? 25 : 70);
        while (acc >= 1 && embers.length) {
          acc--;
          const [x, z] = embers[Math.floor(Math.random() * embers.length)];
          k.light.emit({ x, y: 4, z, vx: rnd(-14, -4), vy: rnd(8, 16), vz: rnd(3, 11), drag: 0.6, buoy: -3, life: rnd(2, 3.5), s0: 3.5, s1: 1.5, r: 2, g: 0.8, b: 0.3, a: 0.9, wind: 1.4 });
        }
      },
    ]),
    0.9,
  );
};

/** An ambient's rate scaled by the area in view: thin over a few streets, full over the town. */
const byView = (a: Ambient): Ambient => ({
  init: a.init,
  step: (k, dt) => a.step(k, dt * 0.45 * Math.min(1, Math.max(0.03, (k.look().d / 500) ** 2))),
});

export function moments(): CityLayer {
  const oil = oilFields();
  const water = cascades();

  // ---- 1892: oil! The Los Angeles City field's first five years in fifteen seconds ----
  const oil1892: MomentHandler = (raw) => {
    const k = grounded(raw);
    k.wind.set(2, 0, 1);
    let acc = 0;
    return {
      end: 16,
      step(t, dt) {
        oil.boom(1892.75 + 4.9 * smoothstep(0.8, 13, t));
        // Dust at each derrick's foot as it tops out; boiler smoke from the engine houses.
        for (const [x, z] of oil.risen()) k.smoke.emit({ x, y: 0.4, z, vx: rnd(-0.5, 0.5), vy: rnd(0.4, 1), vz: rnd(-0.5, 0.5), life: rnd(2.5, 4), s0: 1.5, s1: 7, r: 0.55, g: 0.5, b: 0.42, a: 0.35, drag: 0.4, wind: 0.5 });
        const up = oil.standing();
        acc += dt * Math.min(40, up.length * 0.12 + 2) * env(t, 0, 1, 14, 16);
        while (acc >= 1 && up.length) {
          acc--;
          const w = up[Math.floor(Math.random() * up.length)];
          const ox = Math.cos(w.yaw) * 1.08, oz = -Math.sin(w.yaw) * 1.08;
          const g = rnd(0.35, 0.6);
          k.smoke.emit({ x: w.x + ox, y: 0.8, z: w.z + oz, vx: rnd(-0.3, 0.3), vy: rnd(1.2, 2.2), vz: rnd(-0.3, 0.3), life: rnd(4, 7), s0: 0.8, s1: 6, r: g, g: g * 0.97, b: g * 0.93, a: 0.4, drag: 0.2, wind: 1 });
        }
      },
      stop() {
        oil.boom(null);
      },
    };
  };

  // ---- 1913: the aqueduct - "There it is. Take it." ----
  const aqueduct1913: MomentHandler = (raw) => {
    const k = grounded(raw);
    k.wind.set(1.5, 0, 1);
    // A crowd's flags and a cannon salute at the foot are left out; the water is the event.
    return {
      end: 15,
      step(t, dt) {
        // The gates open at 1.5 s; the front runs down the steps in 4.5 s, then on along the channel.
        const f = smoothstep(1.5, 6, t) + smoothstep(6, 11, t);
        water.front(f);
        water.spray(k, dt, env(t, 1.5, 2.5, 13, 15) * (0.6 + 0.4 * (1 - smoothstep(6, 9, t))));
      },
      stop() {
        water.front(null);
      },
    };
  };

  const inner = momentsLayer({
    handlers: {
      'oil-1892': oil1892,
      'aqueduct-1913': aqueduct1913,
      'olympics-1932': olympics1932,
      'watts-1965': watts,
      'olympics-1984': olympics1984,
      'northridge-1994': northridge,
      'fires-2025': fires2025,
    },
    fallback: FALLBACK,
    breeze: [2, 1.2], // the sea breeze, onshore from the south-west
    ambient: [
      // Adobe hearths and kitchen fires over the pueblo and the early town.
      // Thinned close up: the engine's rate is per second whatever the view, so a close look at the pueblo would sit in a fog of it.
      byView(groundedAmbient(hearthSmoke([1781, 1790, 1880, 1905], 160))),
      // Refineries and factories through the smog years: El Segundo, Wilmington, Vernon, Torrance, Long Beach.
      groundedAmbient(chimneySmoke([[-118.41, 33.912], [-118.245, 33.79], [-118.27, 33.795], [-118.225, 34.0], [-118.33, 33.85], [-118.19, 33.8], [-118.2, 34.02]], [1912, 1930, 1975, 1995])),
    ],
  });

  return {
    id: 'moments',
    async init(ctx) {
      await inner.init(ctx);
      await oil.init(ctx);
      water.init(ctx);
    },
    setYear(y) {
      inner.setYear(y);
      oil.setYear(y);
      water.setYear(y);
    },
    update(t, dt) {
      inner.update?.(t, dt);
      oil.update(t, dt);
      water.update(t, dt);
    },
    moment: (id) => inner.moment?.(id) ?? false,
    dispose() {
      inner.dispose?.();
      oil.dispose();
      water.dispose();
    },
  };
}

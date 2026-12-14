import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

import type { CityLayer } from '../../city/types';
import type { XZ } from '../../city/layers/moments-fire';
import { inRing, sample } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';
import {
  chimneySmoke,
  dustPuffs,
  env,
  fireworks,
  hearthSmoke,
  momentsLayer,
  quakeRun,
  rnd,
  smoothstep,
  type Ambient,
  type Destruction,
  type MomentHandler,
  type MomentRun,
} from '../../city/layers/moments';
import { Beams, Blackout, bearing, glimmers, ground, grounded, groundedAmbient, nightFor, together } from './moments-kit';
import { BayLightsHolder } from './moments-lights';
import { localFire } from './moments-fire';

/**
 * San Francisco's moments, acted out by the generic moments layer
 * (src/city/layers/moments.ts) when their card comes up. Every particle is
 * born on the hills (grounded(), moments-kit.ts). Each runs 13-19 s and
 * fades out; disasters are non-graphic - shaking, dust, flames, smoke and
 * light, then the burned ground (destruction.json) as the aftermath.
 *
 * - gold-rush-1849: the tent town's cooking smoke over the cove's shore (the
 *   forest of masts itself is the transport layer's Gold Rush anchorage;
 *   transport claims the moment first if it acts it out).
 * - fires-1851: the night of 3-4 May 1851 - the fire from Portsmouth Square
 *   over the burned blocks of 1849-51, driven east by the sea wind.
 * - quake-1906: dawn, 18 April - a minute of shaking (compressed), dust over
 *   the city, then fires breaking out South of Market, on the waterfront and
 *   in Hayes Valley ("ham and eggs") and spreading west to Van Ness through
 *   three days and nights (the sky darkens and clears), under a great plume.
 * - expo-1915: the Panama-Pacific Exposition by night - the Scintillator's
 *   coloured searchlights fanning over the fair from the yacht harbour, the
 *   Tower of Jewels glittering in its floodlights, the palaces' warm glow,
 *   steam for the beams, fireworks over the bay.
 * - golden-gate-1937: opening morning - the fog rolling in through the Gate
 *   under the deck (the towers stand above it), aerial salutes over the
 *   towers and the navy's planes flying over in formation.
 * - loma-prieta-1989: 5:04 pm - shaking, the towers' sway, dust, a fire in
 *   the Marina; the city's lights go out and night falls on a dark city lit
 *   by the fire, floodlights and flashlights. No collapse is shown.
 * - bay-lights: the Bay Lights switched on, a ripple from the city to the
 *   island, then their patterns (and lit nightly 2013-23, 2025-).
 *
 * Between moments: kitchen and stove smoke over the 19th-century town,
 * foundry and shipyard chimneys.
 */

type LL = [number, number];

/**
 * The night moments: the timeline turns the city to night for these cards.
 * Loma Prieta struck at 5:04 pm, but the story is the dark city that night,
 * and the engine's dim (fx.dim) does not darken the sky dome or the water.
 */
export const NIGHT_MOMENTS = ['fires-1851', 'expo-1915', 'loma-prieta-1989', 'bay-lights'];

// Until destruction.json has them: rough burned areas.
const FALLBACK: Destruction[] = [
  { id: 'fires-1851', year: 1851.34, rebuilt: 1851.8, rings: [[[-122.4069, 37.7912], [-122.396, 37.7913], [-122.396, 37.7943], [-122.3985, 37.7969], [-122.4001, 37.7988], [-122.4049, 37.7984], [-122.407, 37.7975]]] },
  { id: 'quake-1906', year: 1906.3, rebuilt: 1915, rings: [[[-122.4235, 37.8056], [-122.4054, 37.8056], [-122.3962, 37.8015], [-122.3895, 37.7905], [-122.3905, 37.7755], [-122.4045, 37.7655], [-122.418, 37.7584], [-122.4255, 37.7655], [-122.4245, 37.7745], [-122.427, 37.79]]] },
  { id: 'loma-prieta-1989', year: 1989.79, rebuilt: 1991, rings: [[[-122.4444, 37.8004], [-122.4371, 37.8008], [-122.437, 37.8047], [-122.4449, 37.8044]]] },
];

/** The ring (of several) whose centre is nearest a point. */
function nearestRing(rings: XZ[][], [x, z]: XZ): XZ[][] {
  let best: XZ[] | null = null;
  let bd = Infinity;
  for (const r of rings) {
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length;
    const cz = r.reduce((s, p) => s + p[1], 0) / r.length;
    const d = Math.hypot(cx - x, cz - z);
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best ? [best] : [];
}

// ---- 1849: the tent town ----------------------------------------------------------

const goldRush: MomentHandler = (k0) => {
  const k = grounded(k0);
  const rings = k.extentAt(1849.5) ?? [[...Array(10)].map((_, i) => { const [x, z] = k.xz([-122.405, 37.795]); return [x + Math.cos(i * 0.628) * 60, z + Math.sin(i * 0.628) * 50] as XZ; })];
  const pts = sample(rings, k.ctx.lite ? 120 : 300);
  k.wind.set(3.5, 0, 0.6); // the afternoon sea wind off the Gate
  let acc = 0;
  const end = 14;
  return {
    end,
    step(t, dt) {
      // Cooking fires and stoves in tents and shacks: thin wisps, many of them.
      acc += dt * (k.ctx.lite ? 14 : 34) * env(t, 0, 1.5, end - 3, end);
      while (acc >= 1) {
        acc--;
        const [x, z] = pts[Math.floor(Math.random() * pts.length)] ?? [0, 0];
        const g = rnd(0.55, 0.7);
        k.smoke.emit({ x: x + rnd(-4, 4), y: 1.5, z: z + rnd(-4, 4), vy: rnd(1.5, 2.6), life: rnd(6, 9), s0: 2.5, s1: 18, r: g, g, b: g * 0.97, a: 0.26, drag: 0.12, wind: 0.8 });
        if (Math.random() < 0.25) k.light.emit({ x, y: 0.8, z, life: rnd(1, 1.8), s0: 2, s1: 1.6, r: 1.6, g: 0.7, b: 0.25, a: 0.35, mode: Mode.Flicker });
      }
    },
  };
};

// ---- 1851: the great fire -------------------------------------------------------

const fires1851: MomentHandler = (k0) => {
  const k = grounded(k0);
  const end = 13;
  k.wind.set(8, 0, 2.5); // the westerly sea wind, toward the cove
  // Only the great fire of 3-4 May 1851 (destruction.json also has the fires of 1849-50 and June 1851).
  const upTo = k.ringsFor('fires-1851', 1851.4), earlier = k.ringsFor('fires-1851', 1851.0);
  const rings = upTo.length > earlier.length ? upTo.slice(earlier.length) : upTo;
  const fire = localFire(
    k,
    {
      rings,
      // South side of Portsmouth Square (Clay and Kearny), late on 3 May; a second start downwind among the wharf stores.
      origins: [k.at(-122.4047, 37.7943, 0.4), k.at(-122.4003, 37.7952, 3.2)],
      wind: [0.95, 0.3],
      spread: 6.5,
      burn: 4,
      cells: k.ctx.lite ? 40 : 70,
      pall: 0.5,
      power: 0.8,
      smoke: [0.13, 0.11, 0.09],
    },
    // A square mile of wooden town: its glow lights the cove, not the whole bay.
    { end, rate: 45, level: 0.04, glow: 0.3 },
  );
  return together(fire, { end, step: (t) => nightFor(k, t, end) });
};

// ---- 1906: the earthquake and fire --------------------------------------------------

const quake1906: MomentHandler = (k0) => {
  const k = grounded(k0);
  const lite = k.ctx.lite;
  const rings = k.ringsFor('quake-1906');
  const end = 18.5;
  // Dust over the whole city as it shakes.
  const [cx, cz] = k.xz([-122.425, 37.775]);
  dustPuffs(k, [[...Array(12)].map((_, i) => [cx + Math.cos(i * 0.524) * 520, cz + Math.sin(i * 0.524) * 480] as XZ)], lite ? 50 : 130, 0.4, 3.4, [0.33, 0.29, 0.24], 1.1);
  k.wind.set(-3, 0, -1.5); // light airs; the fires worked west and north
  const quake = quakeRun(k, {
    strength: 1.5,
    shakeEnd: 4.2,
    dust: rings,
    dustN: lite ? 80 : 220,
    swayK: 0.017,
    end,
  });
  // The fires: 4.7 square miles, glowing where they burn; the smoke over everything.
  const fire = localFire(
    k,
    {
      rings,
      // The worst outbreaks: South of Market and the waterfront, the produce district, and the "ham and eggs" fire in Hayes Valley.
      origins: [
        k.at(-122.3985, 37.7885, 2.4), // Third and Mission
        k.at(-122.4062, 37.7805, 2.7), // Sixth and Howard
        k.at(-122.3945, 37.7935, 2.9), // East Street, the waterfront
        k.at(-122.4012, 37.7955, 3.3), // Washington and Sansome
        k.at(-122.4235, 37.7768, 4.6), // Hayes and Gough
        k.at(-122.413, 37.7705, 5.2), // the Mission, south of Market
      ],
      wind: [-0.85, -0.5],
      spread: 9,
      burn: 5.5,
      cells: Math.round(k.budget() * 1.4),
      pall: 1.6,
      smoke: [0.16, 0.14, 0.12],
    },
    { end, rate: k.budget(), level: 0.09, glow: 0.6 },
  );
  return together(quake, fire, {
    end,
    step(t) {
      // Before dawn at 5:12; then the nights of 18 and 19 April, the city lit by its fires.
      k.fx.dim = Math.max(k.fx.dim, 0.55 * env(t, -1, 0, 1.5, 4), 0.8 * env(t, 8, 10, 12, 14));
    },
  });
};

// ---- 1915: the Panama-Pacific Exposition at night ------------------------------------

const SCINT_COLOURS: [number, number, number][] = [[1, 0.25, 0.2], [1, 0.62, 0.2], [1, 0.95, 0.45], [0.35, 1, 0.45], [0.35, 0.6, 1], [0.75, 0.4, 1], [1, 1, 1]];
const GEMS: [number, number, number][] = [[2.4, 2.3, 2.1], [2.4, 0.5, 0.5], [0.5, 2.2, 0.8], [0.6, 0.9, 2.5], [2.4, 1.7, 0.5]];
// The Tower of Jewels, 133 m: tiers [from m, to m, half-width m].
const JEWEL_TIERS: [number, number, number][] = [[18, 45, 19], [45, 72, 15], [72, 96, 11.5], [96, 116, 8], [116, 131, 4.5]];

function expo1915(holder: { beams: Beams | null }): MomentHandler {
  return (k0) => {
    const k = grounded(k0);
    const lite = k.ctx.lite;
    const end = 18;
    const [tx, tz] = k.xz([-122.4405, 37.803]); // the Tower of Jewels
    const ty = ground(tx, tz);
    const [sx, sz] = k.xz([-122.4428, 37.8074]); // the Scintillator, at the yacht harbour
    const [px, pz] = k.xz([-122.4405, 37.8043]); // the palaces' block
    const [bx, bz] = k.xz([-122.4415, 37.8115]); // fireworks over the bay
    if (!holder.beams) {
      holder.beams = new Beams(SCINT_COLOURS, lite ? 12 : 24);
      k.ctx.root.add(holder.beams.group);
    }
    const beams = holder.beams;
    const n = beams.beams.length;
    const phase = beams.beams.map(() => rnd(0, 6.283));
    k.wind.set(1.5, 0, 0.5);
    fireworks(k, [[bx, bz, 1]], lite ? 12 : 22, 9, 6.5, 40);
    let glint = 0;
    let glow = 0;
    let steam = 0;
    return {
      end,
      step(t, dt) {
        nightFor(k, t, end);
        const on = env(t, 0.8, 2.2, end - 2.2, end - 0.4);
        beams.set(0.14 * on);
        for (let i = 0; i < n; i++) {
          // A fan over the fair, its blades swinging slowly together, then apart.
          const fan = (i / (n - 1) - 0.5) * 2.4;
          const az = -Math.PI / 2 + fan * (0.6 + 0.25 * Math.sin(t * 0.45)) + 0.25 * Math.sin(t * 0.7 + phase[i]);
          const el = 0.75 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.55 + i * 0.5));
          beams.aim(i, sx + (i - n / 2) * 1.2, 1, sz, az, el, 1400, 45);
        }
        // Steam from the harbour's locomotive for the beams to light.
        steam += dt * (lite ? 4 : 9) * on;
        while (steam >= 1) {
          steam--;
          k.smoke.emit({ x: sx + rnd(-15, 15), y: 2, z: sz + rnd(-6, 6), vy: rnd(4, 7), life: rnd(6, 9), s0: 12, s1: 70, r: 0.95, g: 0.95, b: 0.97, a: 0.22, drag: 0.3, wind: 0.8 });
        }
        // The Tower's 100,000 cut-glass "Novagems", glittering as they swing in the breeze.
        glint += dt * (lite ? 160 : 420) * on;
        while (glint >= 1) {
          glint--;
          const [y0, y1, hw] = JEWEL_TIERS[Math.floor(Math.random() * JEWEL_TIERS.length)];
          const side = Math.floor(Math.random() * 4);
          const u = rnd(-hw, hw);
          const ox = side === 0 ? hw : side === 1 ? -hw : u;
          const oz = side === 2 ? hw : side === 3 ? -hw : u;
          const [r, g, b] = GEMS[Math.floor(Math.random() * GEMS.length)];
          k0.light.emit({ x: tx + ox / 10, y: ty + rnd(y0, y1) / 10, z: tz + oz / 10, life: rnd(0.25, 0.7), s0: rnd(0.8, 1.6), s1: 0.4, r, g, b, a: 1, mode: Mode.Spark });
        }
        // The floodlights: a warm haze on the Tower and the palaces.
        glow += dt * (lite ? 10 : 24) * on;
        while (glow >= 1) {
          glow--;
          const tower = Math.random() < 0.45;
          const x = tower ? tx + rnd(-2, 2) : px + rnd(-50, 50);
          const z = tower ? tz + rnd(-2, 2) : pz + rnd(-22, 22);
          k0.light.emit({ x, y: tower ? ty + rnd(3, 12) : ground(x, z) + rnd(1.5, 4), z, life: rnd(1.8, 2.6), s0: tower ? 14 : 22, s1: tower ? 16 : 26, r: 1, g: 0.72, b: 0.42, a: tower ? 0.07 : 0.045 });
        }
      },
      stop() {
        beams.set(0);
      },
    };
  };
}

// ---- 1937: the Golden Gate Bridge opens --------------------------------------------

const goldenGate1937: MomentHandler = (k0) => {
  const k = grounded(k0);
  const lite = k.ctx.lite;
  const end = 17;
  const [gx, gz] = k.xz([-122.478511, 37.819778]); // the main span's middle
  const [ax, az] = bearing(-5.33); // along the bridge, toward Marin
  const towers: XZ[] = [[gx - ax * 64, gz - az * 64], [gx + ax * 64, gz + az * 64]];
  k.wind.set(6, 0, -0.5); // the westerly that drives the fog in
  // The fog bank, rolling in from the Pacific under the deck: already offshore and arriving.
  let fog = 0;
  const fogPuff = (x: number) => {
    const z = gz + rnd(-95, 95);
    const g = rnd(0.9, 0.98);
    k0.smoke.emit({ x, y: rnd(0.5, 6.5), z, vx: rnd(10, 14), vy: rnd(-0.1, 0.25), vz: rnd(-1, 1), life: rnd(13, 17), s0: rnd(45, 60), s1: rnd(110, 150), r: g, g, b: g * 1.01, a: 0.2, drag: 0.03, wind: 0.1 });
  };
  for (let i = 0; i < (lite ? 140 : 360); i++) fogPuff(gx - rnd(80, 330));
  // Aerial salutes over the towers.
  for (let i = 0; i < 8; i++) {
    const [x, z] = towers[i % 2];
    const d = 0.7 + i * 0.35;
    const y = rnd(30, 38);
    k0.light.emit({ x, y, z, life: 0.35, s0: 12, s1: 4, r: 2.4, g: 2.1, b: 1.6, a: 1, delay: d });
    k0.smoke.emit({ x: x + rnd(-2, 2), y, z: z + rnd(-2, 2), life: rnd(7, 9), s0: 6, s1: 34, r: 0.92, g: 0.92, b: 0.92, a: 0.5, wind: 0.6, delay: d });
  }
  // The flypast: Vs of six, south to north along the bridge.
  const planes = k.bombers;
  const count = planes.count;
  const V = [[0, 0], [-1, 1], [1, 1], [-2, 2], [2, 2], [0, 2.2]];
  const slots = Array.from({ length: count }, (_, i) => ({ g: Math.floor(i / 6), s: V[i % 6] }));
  planes.visible = true;
  const dummyQ = Math.atan2(-ax, -az); // rotation.y so the nose (-z) points along +axis
  return {
    end,
    step(t, dt) {
      fog += dt * (lite ? 26 : 64) * (1 - smoothstep(end - 6, end - 3, t));
      while (fog >= 1) {
        fog--;
        fogPuff(gx - rnd(260, 330));
      }
      for (let i = 0; i < count; i++) {
        const { g, s } = slots[i];
        const t0 = 2 + g * 1.6;
        const along = (t - t0) * 24 - 300 - s[1] * 7;
        const side = s[0] * 7 + ((g % 2) * 2 - 1) * 18;
        const visible = t > t0 && along < 420;
        planes.setMatrixAt(i, matrix(gx + ax * along - az * side, 42 + g * 1.5, gz + az * along + ax * side, dummyQ, visible ? 0.8 : 0));
      }
      planes.instanceMatrix.needsUpdate = true;
    },
    stop() {
      planes.visible = false;
    },
  };
};

// A compact matrix for an instanced plane: position, yaw, uniform scale.
const M = new Matrix4();
const Q = new Quaternion();
const E = new Euler();
const P = new Vector3();
const S = new Vector3();
function matrix(x: number, y: number, z: number, ry: number, s: number): Matrix4 {
  return M.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.setScalar(s));
}

// ---- 1989: Loma Prieta -------------------------------------------------------------

function lomaPrieta(state: { blackout: Blackout; beams: Beams | null }): MomentHandler {
  return (k0) => {
    const k = grounded(k0);
    const lite = k.ctx.lite;
    const end = 17;
    const all = k.ringsFor('loma-prieta-1989');
    const fireAt: XZ = k.xz([-122.4425, 37.8046]); // Beach and Divisadero
    const marina = nearestRing(all, fireAt);
    const bo = state.blackout;
    bo.init(k.ctx);
    if (!state.beams) {
      state.beams = new Beams([[0.9, 0.93, 1]], 4);
      k.ctx.root.add(state.beams.group);
    }
    const beams = state.beams;
    // The dark city: flashlights, candles and car headlights here and there.
    const city = k.extentAt(1989) ?? all;
    const pts = sample(city, 400).filter(([x, z]) => !marina.some((r) => inRing(x, z, r)));
    const glim = { v: 0 };
    k.wind.set(1.5, 0, 1); // a calm, warm evening
    dustPuffs(k, marina, lite ? 30 : 80, 0.6, 3.5, [0.42, 0.38, 0.3], 0.7); // the fill shaking loose (sand boils)
    const quake = quakeRun(k, {
      strength: 0.95,
      shakeEnd: 4.6,
      dust: all,
      dustN: lite ? 50 : 140,
      swayK: 0.01,
      end,
    });
    // The Marina fire (Beach and Divisadero), from a broken gas main.
    const fire = localFire(
      k,
      { rings: marina, origins: [{ x: fireAt[0], z: fireAt[1], t: 3 }], wind: [0.6, 0.8], spread: 4, burn: 7, cells: lite ? 30 : 50, pall: 0.5, power: 0.85 },
      // One block burned: its glow lights the Marina, not the whole north of the city.
      { end, rate: 30, level: 0.08, glow: 0.3 },
    );
    const bases: XZ[] = [0, 1, 2, 3].map((i) => [fireAt[0] + Math.cos(i * 1.7 + 0.4) * 45, fireAt[1] + Math.sin(i * 1.7 + 0.4) * 35]);
    return together(quake, fire, {
      end,
      step(t, dt) {
        // Dusk at 6 pm, then a night without power.
        // (On the card it is already night - NIGHT_MOMENTS - and dimming the night as well put the whole frame out.)
        k.fx.dim = Math.max(k.fx.dim, 0.85 * env(t, 4.5, 8.5, end - 2.5, end) * (1 - k.ctx.night()));
        bo.out = env(t, 3.6, 4.4, end - 2.5, end);
        bo.step(k.clock());
        // Fire crews' floodlights on the Marina.
        beams.set(0.1 * env(t, 7, 8.5, end - 2.5, end - 0.8));
        bases.forEach(([x, z], i) => {
          const y = ground(x, z) + 1;
          const az = Math.atan2(fireAt[1] - z, fireAt[0] - x) + 0.15 * Math.sin(t * 0.3 + i);
          beams.aim(i, x, y, z, az, 0.25 + 0.05 * Math.sin(t * 0.4 + i * 2), 90, 12);
        });
        if (t > 7 && t < end - 2) glimmers(k, pts, dt, glim, lite ? 16 : 45, [1.6, 1.4, 1.0], 2);
      },
      stop() {
        bo.out = 0;
        beams.set(0);
      },
    });
  };
}

// ---- 2013: the Bay Lights ---------------------------------------------------------------

function bayLights(holder: BayLightsHolder): MomentHandler {
  return (k): MomentRun => {
    const end = 16;
    return {
      end,
      step(t) {
        nightFor(k, t, end);
        const L = holder.lights;
        if (!L) return;
        L.force = 0.95 * env(t, 0.6, 1.2, end - 2, end - 0.2);
        L.reveal = smoothstep(1.2, 5.5, t);
      },
      stop() {
        if (holder.lights) holder.lights.force = 0;
      },
    };
  };
}

// ---- the layer ------------------------------------------------------------------------

// Foundries South of Market (to 1906); Union Iron Works / Bethlehem at Potrero Point; the Hunters Point naval shipyard in the war.
const FOUNDRIES: LL[] = [[-122.3955, 37.7872], [-122.3985, 37.7835]];
const POTRERO: LL[] = [[-122.3862, 37.7605], [-122.3845, 37.7572]];
const HUNTERS: LL[] = [[-122.3685, 37.7275], [-122.373, 37.7245]];

/** An ambient effect at a fraction of its rate (the stove smoke: the engine's rate is for the dense wooden towns of Edo and London). */
const thinned = (a: Ambient, f: number): Ambient => ({ init: a.init, step: (k, dt) => a.step(k, dt * f) });

export function moments(): CityLayer {
  const bay = new BayLightsHolder();
  const expo = { beams: null as Beams | null };
  const loma = { blackout: new Blackout(), beams: null as Beams | null };
  const layer = momentsLayer({
    handlers: {
      'gold-rush-1849': goldRush,
      'fires-1851': fires1851,
      'quake-1906': quake1906,
      'expo-1915': expo1915(expo),
      'golden-gate-1937': goldenGate1937,
      'loma-prieta-1989': lomaPrieta(loma),
      'bay-lights': bayLights(bay),
    },
    fallback: FALLBACK,
    breeze: [3, 0.5], // the prevailing westerly
    ambient: [
      groundedAmbient(chimneySmoke(FOUNDRIES, [1852, 1860, 1900, 1906.3])),
      groundedAmbient(chimneySmoke(POTRERO, [1883, 1890, 1960, 1982])),
      groundedAmbient(chimneySmoke(HUNTERS, [1941, 1943, 1965, 1974])),
      // Wood and coal stoves over the 19th-century town, close up: a third of the engine's rate, so the westerly town reads as hazy, not fogged in.
      thinned(groundedAmbient(hearthSmoke([1847, 1852, 1895, 1925])), 0.35),
      bay.ambient(),
    ],
  });
  const dispose = layer.dispose?.bind(layer);
  layer.dispose = () => {
    dispose?.();
    expo.beams?.dispose();
    loma.beams?.dispose();
    bay.lights?.points.geometry.dispose();
    bay.lights?.material.dispose();
  };
  return layer;
}

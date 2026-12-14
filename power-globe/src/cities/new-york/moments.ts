import { Vector3 } from 'three';

import type { CityLayer } from '../../city/types';
import { sample, type XZ } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';
import {
  chimneySmoke,
  dustPuffs,
  env,
  fireRun,
  fireworks,
  hearthSmoke,
  momentsLayer,
  ringAround,
  rnd,
  smoothstep,
  type Ambient,
  type Destruction,
  type MomentHandler,
  type MomentKit,
  type MomentRun,
} from '../../city/layers/moments';
import { CityLights, Columns, Rain, together } from './moments-kit';
import { Flood } from './moments-flood';

/**
 * New York's moments, acted out by the engine's moments layer when their card
 * comes up (src/city/layers/moments.ts), with the city's own kits
 * (moments-kit.ts, moments-flood.ts):
 *
 * - great-fire-1776: the fire from Whitehall Slip up the West Side to Barclay
 *   Street on a south wind, Trinity Church among the losses (night).
 * - great-fire-1835: the freezing December night fire below Wall Street,
 *   driven to the East River by a north-westerly gale; embers blown over the
 *   river; the gunpowder firebreaks (a flash and dust, no one shown).
 * - bridge-1883: the Brooklyn Bridge's opening night - its electric lamps
 *   lit, Bengal lights on the towers, fireworks from the bridge.
 * - liberty-1886: the unveiling on a wet day - the warships' salutes (smoke
 *   only), the steam whistles of the boats, the torch lit, and fireworks over
 *   the harbour as the day goes.
 * - blackout-1977: a hot July night - the lights flicker and go out, borough
 *   by borough; the stars come out over a dark city; car headlights, candles
 *   and torches; the glow of fires far off in Brooklyn; then the power back.
 * - millennium-2000: Times Square - the signs, the ball dropping on its mast,
 *   confetti and fireworks at midnight, searchlights.
 * - tribute-2001: the Tribute in Light - two columns of light into the night
 *   sky near the site, with birds circling in them. Nothing of the attacks.
 * - sandy-2012: the storm surge - rain and wind, the harbour over the low
 *   shores of Lower Manhattan, Brooklyn and New Jersey, the 14th Street
 *   substation's flash and Lower Manhattan going dark, the Breezy Point fire
 *   far off; then the water drains away.
 *
 * Each runs 13-18 s and ends cleanly. Between moments: hearth smoke over the
 * colonial and early 19th-century town, and the smoke of the waterfront's
 * factories (the Navy Yard, Greenpoint, Long Island City, Domino Sugar,
 * Hoboken, Red Hook) from the 1860s to the 1970s.
 */

type LL = [number, number];

/** Until destruction.json has them: rough burned areas. */
const FALLBACK: Destruction[] = [
  { id: 'great-fire-1776', year: 1776.72, rebuilt: 1790, rings: [[[-74.0139, 40.7035], [-74.0119, 40.704], [-74.0116, 40.707], [-74.0103, 40.7122], [-74.0105, 40.7144], [-74.012, 40.7151], [-74.0136, 40.7145], [-74.0151, 40.7093], [-74.0152, 40.7051]]] },
  { id: 'great-fire-1835', year: 1835.96, rebuilt: 1838, rings: [[[-74.0101, 40.7065], [-74.0061, 40.7042], [-74.0059, 40.7035], [-74.0087, 40.7021], [-74.0103, 40.7032], [-74.0111, 40.7051]]] },
  { id: 'sandy-2012', year: 2012.83, rebuilt: 2016, rings: [[[-73.9192, 40.5594], [-73.9168, 40.5597], [-73.9163, 40.5578], [-73.9188, 40.5574]]] },
];

/** The shared state of the city's own kits (one per layer). */
interface NY {
  lights: CityLights;
  flood: Flood;
  rain: Rain | null;
  columns: Columns | null;
}

/** A glow kept steady by re-lighting it every `period` seconds (pool particles live and fade on their own). */
interface Glow {
  x: number;
  y: number;
  z: number;
  s: number;
  r: number;
  g: number;
  b: number;
  a: number;
  mode?: Mode;
}

function steady(k: MomentKit, glows: Glow[], period = 1.2): (t: number, level: number) => void {
  let next = 0;
  return (t, level) => {
    if (t < next || level <= 0.01) return;
    next = t + period;
    for (const g of glows) {
      k.light.emit({ x: g.x, y: g.y, z: g.z, life: period * 3 + rnd(0, 0.3), s0: g.s, s1: g.s, r: g.r, g: g.g, b: g.b, a: (g.a * level) / 2, mode: g.mode, delay: rnd(0, period * 0.5) });
    }
  };
}

/** The dark of a night moment (shown by day too), with the windows lit as at night. */
function nightFor(k: MomentKit, ny: NY, t: number, end: number, depth = 1): void {
  const d = env(t, -1, 0.01, end - 1.6, end) * depth;
  k.fx.dim = d;
  ny.lights.boost = d;
}

// ---- 1776 and 1835: the great fires ------------------------------------

const fire1776 = (ny: NY): MomentHandler => (k) => {
  // A fresh south wind carried it from Whitehall up the west side of Broadway to Barclay Street.
  k.wind.set(-3, 0, -9);
  const [tx, tz] = k.xz([-74.0121, 40.7081]); // Trinity Church
  const end = 14;
  const rings = k.ringsFor('great-fire-1776');
  const embers = emberStream(k, rings, [-0.25, -0.97], 0.7);
  return fireRun(
    k,
    {
      rings,
      origins: [k.at(-74.0128, 40.7031, 0), k.at(-74.0121, 40.7044, 1.4)], // the Fighting Cocks tavern by Whitehall Slip
      wind: [-0.25, -0.97],
      spread: 8,
      burn: 4.2,
      cells: cellsFor(k, rings),
      power: 0.55,
      extra: [{ x: tx, z: tz, t: 4.6, power: 1.8 }, { x: tx + 3, z: tz - 4, t: 5.2, power: 1.2 }],
      smoke: [0.13, 0.12, 0.11],
      pall: 1.2,
    },
    {
      end,
      extra: (t, dt) => {
        nightFor(k, ny, t, end, 0.85);
        embers(dt, env(t, 1, 3, 9, 12));
      },
      level: 0.6,
    },
  );
};

/** Sparks lifted off a burning area and carried downwind, as a run's extra. */
function emberStream(k: MomentKit, rings: XZ[][], wind: XZ, rate: number, speed: [number, number] = [8, 16]): (dt: number, level: number) => void {
  let acc = 0;
  const pts = sample(rings, 40);
  return (dt, level) => {
    acc += dt * level * rate * (k.ctx.lite ? 25 : 70);
    while (acc >= 1 && pts.length) {
      acc--;
      const [x, z] = pts[Math.floor(Math.random() * pts.length)];
      const sp = rnd(speed[0], speed[1]);
      k.light.emit({ x, y: rnd(6, 14), z, vx: wind[0] * sp + rnd(-2, 2), vy: rnd(2, 6), vz: wind[1] * sp + rnd(-2, 2), drag: 0.25, buoy: -0.5, life: rnd(2.5, 5), s0: 1.7, s1: 0.7, r: 2.2, g: 1.1, b: 0.35, a: 0.9, mode: Mode.Spark, wind: 0.3 });
    }
  };
}

/** Fire cells for a burned area: the engine's budget is sized for a Tokyo-scale fire (many km²); a few blocks need far fewer. */
function cellsFor(k: MomentKit, rings: XZ[][]): number {
  let area = 0;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) area += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]);
  const km2 = Math.abs(area / 2) / 1e4;
  return Math.round(Math.max(24, Math.min(k.budget(), k.budget() * (km2 / 3))) * (k.ctx.lite ? 0.6 : 1));
}

const fire1835 = (ny: NY): MomentHandler => (k) => {
  // A north-westerly gale on a night of -17 °C: the fire ran south-east to the East River.
  k.wind.set(7, 0, 9);
  const rings = k.ringsFor('great-fire-1835');
  const [ex, ez] = k.xz([-74.0092, 40.7062]); // the Merchants' Exchange, Wall Street
  const end = 14.5;
  // The gunpowder firebreaks at Exchange Place and Coenties Slip: a flash, a burst of dust.
  const breaks: LL[] = [[-74.0104, 40.7052], [-74.0101, 40.7041], [-74.0096, 40.7031]];
  let blown = 0;
  const wind: XZ = [0.6, 0.8];
  const embers = emberStream(k, rings, wind, 1, [12, 22]);
  return fireRun(
    k,
    {
      rings,
      origins: [k.at(-74.0087, 40.7047, 0)], // 25 Merchant Street
      wind,
      spread: 7,
      burn: 5,
      cells: cellsFor(k, rings),
      power: 0.45,
      extra: [{ x: ex, z: ez, t: 3.4, power: 1.6 }],
      smoke: [0.12, 0.11, 0.1],
      pall: 1.3,
    },
    {
      end,
      extra: (t, dt) => {
        nightFor(k, ny, t, end, 0.9);
        embers(dt, env(t, 1.5, 4, 9, 12));
        while (blown < breaks.length && t > 8.6 + blown * 0.55) {
          const [x, z] = k.xz(breaks[blown++]);
          k.light.emit({ x, y: 3, z, life: 0.45, s0: 30, s1: 60, r: 2.4, g: 1.9, b: 1.2, a: 1 });
          dustPuffs(k, [ringAround(x, z, 10, 10, 6)], k.ctx.lite ? 8 : 18, 0, 0.3, [0.42, 0.38, 0.32], 0.6);
        }
      },
      level: 0.55,
    },
  );
};

// ---- 1883: the Brooklyn Bridge opens ------------------------------------

/** The bridge: midway between the towers, its compass bearing toward Brooklyn, the roadway's height (m) along it. */
const BRIDGE: { at: LL; bearing: number } = { at: [-73.996345, 40.705686], bearing: 136.3 };
const deckM = (s: number) => {
  const a = Math.abs(s);
  if (a <= 243) return 36 + 5 * (1 - (s / 243) ** 2);
  if (a <= 526) return 36 - 9 * ((a - 243) / 283);
  return Math.max(4, 27 - 23 * ((a - 526) / 400));
};

const bridge1883 = (ny: NY): MomentHandler => (k) => {
  const [cx, cz] = k.xz(BRIDGE.at);
  const b = (BRIDGE.bearing * Math.PI) / 180;
  const ax = Math.sin(b), az = -Math.cos(b); // toward Brooklyn
  const px = -az, pz = ax;
  const along = (s: number, side = 0): [number, number] => [cx + (ax * s + px * side) / 10, cz + (az * s + pz * side) / 10];
  // The electric lamps along the roadways, over the river and the approaches.
  const lamps: Glow[] = [];
  const step = k.ctx.lite ? 40 : 22;
  for (let s = -880; s <= 880; s += step)
    for (const side of [-9, 9]) {
      const [x, z] = along(s, side);
      lamps.push({ x, y: deckM(s) / 10 + 0.8, z, s: 2.6, r: 1.5, g: 1.45, b: 1.6, a: 0.9 });
    }
  // Bengal lights on the towers, red and white.
  const flares: Glow[] = [];
  for (const s of [-243, 243])
    for (const h of [5.2, 7.2, 8.6]) {
      const [x, z] = along(s);
      flares.push({ x, y: h, z, s: 18, r: 2, g: h > 8 ? 1.6 : 0.35, b: h > 8 ? 1.4 : 0.2, a: 0.32, mode: Mode.Flicker });
    }
  const lampOn = steady(k, lamps, 1.1);
  const flareOn = steady(k, flares, 0.8);
  // Fireworks from the bridge's deck and towers, and from both shores.
  const sites: [number, number, number][] = [
    [...along(-243), 1], [...along(243), 1], [...along(0), 1.4], [...along(-120), 0.6], [...along(120), 0.6],
    [...along(700, -60), 0.5], [...along(-650, 60), 0.5],
  ];
  k.wind.set(1.5, 0, 0.5);
  fireworks(k, sites, k.ctx.lite ? 26 : 44, 2.2, 9.5, 12);
  const end = 14;
  return {
    end,
    step(t) {
      nightFor(k, ny, t, end);
      const on = env(t, 0.6, 1.6, end - 2.2, end - 0.6);
      lampOn(t, on);
      flareOn(t, env(t, 1.4, 2.4, end - 3, end - 1));
    },
  };
};

// ---- 1886: Liberty unveiled ---------------------------------------------

const liberty1886 = (ny: NY): MomentHandler => (k) => {
  const [lx, lz] = k.xz([-74.044587, 40.689327]);
  const torch: Glow[] = [{ x: lx + 0.3, y: 9.35, z: lz, s: 5, r: 2.2, g: 1.6, b: 0.8, a: 1 }, { x: lx + 0.3, y: 9.35, z: lz, s: 16, r: 1.2, g: 0.8, b: 0.35, a: 0.35 }];
  const torchOn = steady(k, torch, 0.7);
  // The warships' salutes: a ring of ships off the island, each gun a flash and a bank of white smoke.
  const ships: XZ[] = Array.from({ length: 7 }, (_, i) => {
    const a = 2.2 + (i / 7) * 3.2;
    const r = rnd(45, 75);
    return [lx + Math.cos(a) * r, lz + Math.sin(a) * r] as XZ;
  });
  // The flotilla's steam whistles: plumes of white steam, all around.
  const boats: XZ[] = Array.from({ length: k.ctx.lite ? 14 : 30 }, () => {
    const a = rnd(0, 6.283), r = rnd(30, 130);
    return [lx + Math.cos(a) * r, lz + Math.sin(a) * r] as XZ;
  });
  let gun = 0;
  let steam = 0;
  let fired = false;
  k.wind.set(-1.5, 0, 2.5);
  const vel = new Vector3(-6, -42, 4);
  const end = 16;
  const lite = k.ctx.lite;
  return {
    end,
    step(t, dt) {
      // A wet, misty day; the fireworks as it gets dark.
      const dusk = smoothstep(8.5, 11, t) * (1 - smoothstep(end - 1.6, end, t));
      const gloom = env(t, 0, 1.5, end - 1.6, end) * 0.32;
      k.fx.dim = Math.max(gloom, 0.8 * dusk);
      ny.lights.boost = 0.8 * dusk;
      ny.rain?.step(k, t, env(t, 0, 1.5, 9, 11) * 0.55, vel);
      // 21 guns from the ships, 0.5-6 s.
      while (gun < 21 && t > 0.5 + gun * 0.27) {
        const [x, z] = ships[gun % ships.length];
        k.light.emit({ x, y: 1.2, z, life: 0.25, s0: 6, s1: 10, r: 2.4, g: 1.9, b: 1.2, a: 1 });
        k.smoke.emit({ x, y: 1.2, z, vx: rnd(-1, 1), vy: rnd(0.8, 1.4), vz: rnd(-1, 1), life: rnd(6, 8), s0: 6, s1: 34, r: 0.85, g: 0.85, b: 0.84, a: 0.5, drag: 0.4, wind: 0.8 });
        gun++;
      }
      // Steam whistles.
      steam += dt * env(t, 0.2, 1, 7, 9) * (lite ? 6 : 14);
      while (steam >= 1) {
        steam--;
        const [x, z] = boats[Math.floor(Math.random() * boats.length)];
        k.smoke.emit({ x, y: 1.6, z, vy: rnd(2, 3.5), life: rnd(2.5, 4), s0: 2, s1: 11, r: 0.93, g: 0.94, b: 0.95, a: 0.45, drag: 0.5, wind: 1 });
      }
      // The torch lit when the veil fell (and brighter as it gets dark).
      torchOn(t, smoothstep(5.5, 6.5, t) * (0.55 + 0.45 * dusk) * (1 - smoothstep(end - 1.2, end, t)));
      if (t > 9.6 && !fired) {
        fired = true;
        fireworks(k, [[lx + 40, lz - 25, 1], [lx - 30, lz + 40, 0.8], [lx + 80, lz + 30, 0.6]], lite ? 16 : 28, 0.2, end - 12, 25);
      }
    },
    stop() {
      ny.rain?.step(k, 0, 0, vel);
    },
  };
};

// ---- 1977: the blackout -------------------------------------------------

/** Manhattan's avenues (offsets in m east of Fifth Avenue, across the 29°-turned grid), for the headlights. */
const AVENUES = [-1620, -1350, -1080, -810, -540, -270, 0, 130, 260, 400, 560, 720, 880];

const blackout1977 = (ny: NY): MomentHandler => (k) => {
  const end = 18;
  const lite = k.ctx.lite;
  const L = ny.lights;
  const [fx, fz] = k.xz([-73.9817, 40.7532]); // Fifth Avenue at 42nd Street
  const g = (29 * Math.PI) / 180;
  const ux = Math.sin(g), uz = -Math.cos(g); // uptown
  const vx = -uz, vz = ux; // east
  let cars = 0;
  // Candles and torches in the windows, then flashlights in the streets.
  const rings = k.extentAt(1977);
  const [mx, mz] = k.xz([-73.99, 40.735]); // Manhattan below Central Park, and Brooklyn and Queens across the river
  const spots: XZ[] = rings ? sample(rings, 2500).filter(([x, z]) => Math.hypot(x - mx, z - mz) < 650).slice(0, lite ? 220 : 600) : [];
  let lit = 0;
  // Fires far off in Brooklyn (Bushwick, Bedford-Stuyvesant): glow and smoke on the horizon.
  const spotsB: LL[] = [[-73.9175, 40.6945], [-73.926, 40.6895], [-73.9405, 40.6865]];
  const fires = fireRun(
    k,
    {
      rings: spotsB.map((s) => {
        const [x, z] = k.xz(s);
        return ringAround(x, z, 16, 14, 7);
      }),
      origins: spotsB.map((s, i) => k.at(s[0], s[1], 7.5 + i * 1.3)),
      wind: [0.7, 0.7],
      spread: 2,
      burn: 6,
      cells: Math.round(k.budget() * 0.18),
      power: 0.7,
      pall: 0.3,
    },
    { end, level: 0.4 },
  );
  // The lights: on, two flickers, then out (the streets first, the skyline last), the stars; back on at the end.
  const out = (t: number, delay: number) => {
    const flick = t < 3 ? 0 : t < 3.15 ? 0.6 : t < 3.55 ? 0.05 : t < 3.75 ? 0.85 : t < 4.1 ? 0.3 : 0;
    return Math.max(flick, smoothstep(4.2 + delay, 4.9 + delay, t)) * (1 - smoothstep(end - 3 + delay * 0.5, end - 0.8, t));
  };
  return {
    end,
    step(t, dt) {
      nightFor(k, ny, t, end);
      L.out.transport = out(t, 0);
      L.out.fabric = out(t, 0.2);
      L.out.towers = out(t, 0.45);
      L.out.landmarks = out(t, 0.8);
      L.out.sky = 0.92 * out(t, 1.2);
      fires.step(t, dt);
      // Headlights and tail lights up and down the avenues, once it is dark enough to see them.
      cars += dt * env(t, 3.5, 6, end - 2, end) * (lite ? 14 : 36);
      while (cars >= 1) {
        cars--;
        const i = Math.floor(Math.random() * AVENUES.length);
        const up = i % 2 === 0;
        const s = rnd(-1500, 4200) / 10, o = AVENUES[i] / 10 + rnd(-0.6, 0.6);
        const sp = rnd(0.8, 1.5) * (up ? 1 : -1);
        const towardCam = up ? 1 : 0;
        k.light.emit({
          x: fx + ux * s + vx * o, y: 0.6, z: fz + uz * s + vz * o,
          vx: ux * sp, vz: uz * sp, life: rnd(6, 9), s0: 3, s1: 3,
          r: towardCam ? 1.5 : 1.4, g: towardCam ? 1.35 : 0.15, b: towardCam ? 1 : 0.08, a: 0.45,
        });
      }
      // Candles in the windows.
      const want = Math.floor(spots.length * smoothstep(5.5, 11, t));
      while (lit < want) {
        const [x, z] = spots[lit++];
        k.light.emit({ x: x + rnd(-8, 8), y: rnd(0.6, 4), z: z + rnd(-8, 8), life: rnd(9, 12), s0: 2.2, s1: 2.2, r: 1.8, g: 1.05, b: 0.42, a: 0.5, mode: Mode.Flicker });
      }
    },
    stop() {
      L.reset();
    },
  };
};

// ---- 2000: the millennium in Times Square --------------------------------

const millennium2000 = (ny: NY): MomentHandler => (k) => {
  const end = 15;
  const lite = k.ctx.lite;
  const a: XZ = k.xz([-73.9865, 40.7562]); // One Times Square, 42nd Street
  const b: XZ = k.xz([-73.9851, 40.759]); // Duffy Square, 47th Street
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const nx = -dz / len, nz = dx / len;
  // The signs round the bowtie, both sides.
  const COLS: [number, number, number][] = [[2, 0.4, 0.3], [0.4, 0.9, 2.2], [2.1, 1.7, 0.5], [0.5, 2, 0.8], [1.9, 1.9, 2], [1.8, 0.5, 1.8]];
  const signs: Glow[] = [];
  for (let i = 0; i < (lite ? 26 : 60); i++) {
    const f = Math.random(), side = Math.random() < 0.5 ? -1 : 1;
    const c = COLS[i % COLS.length];
    signs.push({ x: a[0] + dx * f + nx * side * rnd(3, 5), y: rnd(1.5, 9), z: a[1] + dz * f + nz * side * rnd(3, 5), s: rnd(3, 6), r: c[0], g: c[1], b: c[2], a: 0.5 });
  }
  // The square's own glow, seen from across the city.
  signs.push({ x: (a[0] + b[0]) / 2, y: 4, z: (a[1] + b[1]) / 2, s: 45, r: 1.6, g: 1.4, b: 1.5, a: 0.3 });
  const signsOn = steady(k, signs, 0.9);
  const [bx, bz] = a; // the ball's mast on One Times Square
  let ballAt = 0;
  let confetti = false;
  let boom = false;
  const { beams } = k;
  const bases: XZ[] = Array.from({ length: beams.beams.length }, (_, i) => [a[0] + dx * (i / beams.beams.length) + nx * (i % 2 ? 6 : -6), a[1] + dz * (i / beams.beams.length) + nz * (i % 2 ? 6 : -6)]);
  const phase = bases.map(() => rnd(0, 6.283));
  beams.group.visible = true;
  return {
    end,
    step(t) {
      nightFor(k, ny, t, end);
      signsOn(t, env(t, 0, 0.8, end - 2, end - 0.5));
      // The ball: down its mast over the last seconds of 1999 (sped up), lit.
      if (t > ballAt && t < 6.2) {
        ballAt = t + 0.06;
        const u = smoothstep(0.8, 6.0, t);
        const y = 14.2 - 2.3 * u;
        k.light.emit({ x: bx, y, z: bz, life: 0.22, s0: 3.5, s1: 3.5, r: 2.2, g: 2.2, b: 2.4, a: 0.9 });
        if (!lite) k.light.emit({ x: bx + rnd(-0.6, 0.6), y: y + rnd(-0.6, 0.6), z: bz + rnd(-0.6, 0.6), life: 0.5, s0: 1.2, s1: 0.4, r: 1.6, g: 1.8, b: 2.4, a: 1, mode: Mode.Spark });
      }
      // Midnight: a flash on the tower, confetti over the crowd, fireworks.
      if (t > 6.1 && !boom) {
        boom = true;
        k.light.emit({ x: bx, y: 12, z: bz, life: 0.6, s0: 30, s1: 50, r: 2.4, g: 2.3, b: 2.2, a: 0.8 });
        fireworks(k, [[a[0], a[1], 1], [b[0], b[1], 0.8], [(a[0] + b[0]) / 2 + nx * 25, (a[1] + b[1]) / 2 + nz * 25, 0.5]], lite ? 16 : 28, 0.2, end - 8.5, 35);
      }
      if (t > 6.2 && !confetti) {
        confetti = true;
        const n = lite ? 160 : 420;
        for (let i = 0; i < n; i++) {
          const f = Math.random();
          const c = COLS[i % COLS.length];
          k.light.emit({
            x: a[0] + dx * f + rnd(-5, 5), y: rnd(4, 13), z: a[1] + dz * f + rnd(-5, 5),
            vx: rnd(-0.8, 0.8), vy: rnd(-0.3, 0.2), vz: rnd(-0.8, 0.8), drag: 0.3, buoy: -0.25,
            life: rnd(5, 8), s0: 0.9, s1: 0.7, r: c[0] * 0.8, g: c[1] * 0.8, b: c[2] * 0.8, a: 0.9, mode: Mode.Spark, wind: 0.15, delay: rnd(0, 1.2),
          });
        }
      }
      // Searchlights sweeping from the roofs.
      beams.material.uniforms.uAlpha.value = 0.11 * env(t, 5.5, 7, end - 2.5, end - 0.8);
      beams.beams.forEach((m, i) => {
        const [x, z] = bases[i];
        m.position.set(x, 10, z);
        const az = phase[i] + t * 0.4 * (i % 2 ? 1 : -1);
        const el = 1.05 + 0.25 * Math.sin(t * 0.6 + phase[i]);
        m.lookAt(x + Math.cos(az) * Math.cos(el), 10 + Math.sin(el), z + Math.sin(az) * Math.cos(el));
        m.scale.set(30, 30, 900);
      });
    },
    stop() {
      beams.group.visible = false;
      beams.material.uniforms.uAlpha.value = 0;
    },
  };
};

// ---- 2001: the Tribute in Light ------------------------------------------

const tribute2001 = (ny: NY): MomentHandler => (k) => {
  const end = 17;
  const cols = ny.columns;
  // Two columns side by side as the towers stood (north and south), from near the site.
  const [n1x, n1z] = k.xz([-74.013176, 40.712139]);
  const [s1x, s1z] = k.xz([-74.013081, 40.71103]);
  const ox = (n1x - s1x) * 0.5, oz = (n1z - s1z) * 0.5;
  const [cx, cz] = k.xz([-74.0153, 40.7066]);
  const at: [number, number, number][] = [[cx + ox, 1, cz + oz], [cx - ox, 1, cz - oz]];
  cols?.place(at);
  const base: Glow[] = at.flatMap(([x, , z]) => [{ x, y: 1.6, z, s: 9, r: 1.3, g: 1.45, b: 1.8, a: 0.55 }]);
  const baseOn = steady(k, base, 1);
  let birds = 0;
  const lite = k.ctx.lite;
  return {
    end,
    step(t, dt) {
      nightFor(k, ny, t, end);
      const on = env(t, 0.8, 3.2, end - 2.8, end - 0.4);
      cols?.set(on * 0.95, t);
      baseOn(t, on);
      // Migrating birds circling in the light, catching it - specks of white.
      birds += dt * on * (lite ? 6 : 16);
      while (birds >= 1) {
        birds--;
        const [x, , z] = at[Math.random() < 0.5 ? 0 : 1];
        k.light.emit({ x: x + rnd(-1, 1), y: rnd(15, 140), z: z + rnd(-1, 1), vx: rnd(1.5, 4), vy: rnd(0.5, 1.2) * (Math.random() < 0.5 ? 1 : -1), vz: rnd(-0.3, 0.3), drag: 0.02, life: rnd(4, 7), s0: 0.9, s1: 0.9, r: 1.3, g: 1.35, b: 1.5, a: 0.7, mode: Mode.Spiral });
      }
    },
    stop() {
      cols?.set(0, 0);
    },
  };
};

// ---- 2012: Hurricane Sandy ------------------------------------------------

const sandy2012 = (ny: NY): MomentHandler => (k) => {
  const end = 18;
  const lite = k.ctx.lite;
  const L = ny.lights;
  void ny.flood.build(k.ctx);
  // The gale from the east-south-east, driving the surge into the harbour.
  k.wind.set(-13, 0, -5);
  const vel = new Vector3(-16, -44, -6);
  const [sx, sz] = k.xz([-73.9735, 40.7285]); // the 14th Street substation
  let flashes = 0;
  let scud = 0;
  let spray = 0;
  // The Breezy Point fire, far off on the Rockaways.
  const bp = k.ringsFor('sandy-2012');
  const breezy = fireRun(
    k,
    { rings: bp, origins: bp.length ? [{ x: bp[0][0][0], z: bp[0][0][1], t: 6 }] : [], wind: [-0.93, -0.36], spread: 3, burn: 6, cells: Math.round(k.budget() * 0.3), power: 0.8, pall: 0.4 },
    { end, level: 0.3 },
  );
  const dark = (t: number) => smoothstep(8.6, 9.6, t) * (1 - smoothstep(end - 3.2, end - 0.8, t));
  return together(breezy, {
    end,
    step(t, dt) {
      nightFor(k, ny, t, end);
      const storm = env(t, 0, 1.5, end - 2.5, end);
      ny.rain?.step(k, t, storm * 0.85, vel);
      // The surge: in over 1.5-7 s, held, drained from 13.5 s.
      const rise = smoothstep(1.5, 7, t) * (1 - smoothstep(13.5, 17.2, t));
      const level = 0.06 + 0.26 * smoothstep(1.5, 8, t) - 0.2 * smoothstep(13.5, 17.2, t);
      ny.flood.set(k.ctx, rise, Math.max(0.02, level), env(t, 1.2, 2.5, end - 1.2, end), t, Math.max(k.ctx.night(), k.fx.dim));
      // The substation's blue-white flash, twice; then Lower Manhattan dark (the engine's lights are city-wide: most of them).
      while (flashes < 2 && t > 8 + flashes * 0.45) {
        flashes++;
        k.light.emit({ x: sx, y: 4, z: sz, life: 0.55, s0: 160, s1: 260, r: 0.6, g: 1.1, b: 2.2, a: 0.75 });
        k.light.emit({ x: sx, y: 2, z: sz, life: 0.35, s0: 25, s1: 40, r: 1.8, g: 2.2, b: 2.6, a: 1 });
      }
      const d = dark(t);
      L.out.fabric = 0.72 * d;
      L.out.towers = 0.62 * d;
      L.out.landmarks = 0.55 * d;
      L.out.transport = 0.85 * d;
      L.out.sky = 0.5 * d;
      // Low, fast storm cloud.
      const lk = k.look();
      scud += dt * storm * (lite ? 2 : 5);
      while (scud >= 1) {
        scud--;
        const r = Math.min(1400, lk.d);
        const g = rnd(0.2, 0.28);
        k.smoke.emit({ x: lk.x + rnd(-r, r) + 120, y: rnd(45, 110), z: lk.z + rnd(-r, r), life: rnd(7, 10), s0: rnd(120, 200), s1: rnd(220, 360), r: g, g, b: g * 1.05, a: 0.22, wind: 1.1 });
      }
      // Spray off the waves breaking along the flooded shores.
      const shore = ny.flood.shore;
      spray += dt * storm * (lite ? 20 : 60);
      while (spray >= 1 && shore.length) {
        spray--;
        const [x, z] = shore[Math.floor(Math.random() * shore.length)];
        k.smoke.emit({ x: x + rnd(-2, 2), y: 0.4, z: z + rnd(-2, 2), vx: rnd(-1, 1), vy: rnd(1.5, 3.5), vz: rnd(-1, 1), life: rnd(1.8, 3), s0: 3, s1: 14, r: 0.8, g: 0.83, b: 0.85, a: 0.3, drag: 0.6, wind: 0.7 });
      }
    },
    stop() {
      L.reset();
      ny.rain?.step(k, 0, 0, vel);
      ny.flood.set(k.ctx, 0, 0, 0, 0, 0);
    },
  } as MomentRun);
};

// ---- ambient --------------------------------------------------------------

/** The waterfront's factories and works (smoke 1860s-1970s). */
const FACTORIES: LL[] = [
  [-73.9705, 40.7015], // the Brooklyn Navy Yard
  [-73.9675, 40.7145], // Domino Sugar, Williamsburg
  [-73.951, 40.734], // Greenpoint's refineries
  [-73.947, 40.749], // Long Island City
  [-74.027, 40.739], // Hoboken
  [-74.0125, 40.6755], // Red Hook
  [-74.0, 40.66], // Sunset Park, Bush Terminal
  [-73.887, 40.807], // Hunts Point
];

/** The city's own kits, made with the layer (an ambient's init gets the moments' kit and context). */
function nyKit(ny: NY): Ambient {
  return {
    init(k) {
      ny.lights.init(k.ctx);
      ny.rain = new Rain(k.ctx.lite ? 2500 : 7000);
      ny.columns = new Columns(1.6, 2600, [0.78, 0.86, 1.0]);
      k.ctx.root.add(ny.rain.mesh, ny.columns.group);
    },
    step(k) {
      ny.lights.step(k.clock());
    },
  };
}

export function moments(): CityLayer {
  const ny: NY = { lights: new CityLights(), flood: new Flood(), rain: null, columns: null };
  // Every run resets the city's own kits at its end (and when the year moves away).
  const wrap = (h: (ny: NY) => MomentHandler): MomentHandler => (k) => {
    ny.lights.reset();
    const run = h(ny)(k);
    return {
      end: run.end,
      step: (t, dt) => run.step(t, dt),
      stop() {
        run.stop?.();
        ny.lights.reset();
      },
    };
  };
  const layer = momentsLayer({
    handlers: {
      'great-fire-1776': wrap(fire1776),
      'great-fire-1835': wrap(fire1835),
      'bridge-1883': wrap(bridge1883),
      'liberty-1886': wrap(liberty1886),
      'blackout-1977': wrap(blackout1977),
      'millennium-2000': wrap(millennium2000),
      'tribute-2001': wrap(tribute2001),
      'sandy-2012': wrap(sandy2012),
    },
    fallback: FALLBACK,
    ambient: [
      nyKit(ny),
      // Wood and coal fires in the hearths of the Dutch and colonial town and the early city, close up.
      hearthSmoke([1626, 1650, 1870, 1905]),
      chimneySmoke(FACTORIES, [1855, 1885, 1955, 1980]),
    ],
  });
  // Dev: the city's own kits, for checks from the console.
  Object.defineProperty(layer, '__ny', { value: ny });
  const dispose = layer.dispose;
  layer.dispose = () => {
    dispose?.();
    ny.rain?.dispose();
    ny.columns?.dispose();
    ny.flood.dispose();
  };
  return layer;
}

/** For the timeline's `night` list: the moments that turn the city to night (the fires darken the day themselves). */
export const NIGHT_MOMENTS = ['bridge-1883', 'blackout-1977', 'millennium-2000', 'tribute-2001', 'sandy-2012'];

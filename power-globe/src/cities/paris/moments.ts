import type { CityLayer } from '../../city/types';
import type { XZ } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';
import { chimneySmoke, env, hearthSmoke, momentsLayer, rnd, smoothstep, type Destruction, type MomentHandler, type MomentKit, type MomentRun } from '../../city/layers/moments';
import { blaze } from './moments-blaze';
import { Flood } from './moments-flood';
import { hasGround } from '../../city/ground';
import { GOLD, TRICOLOUR, bearing, bellRipple, burstsAlong, ground, holdGlow, lampsAt, nightRun, puffs, together, waterArc } from './moments-kit';
import { Props } from './moments-props';

/**
 * Paris's moments, acted out by the generic moments layer
 * (src/city/layers/moments.ts) when their card comes up. Each runs 12-16 s
 * and fades out cleanly. All are non-graphic: smoke, light and aftermath,
 * no one harmed on screen, nothing shown falling.
 *
 *  bastille-1789    14 July: powder smoke round the fortress, the burning
 *                   straw carts' smoke screen, the cannon of the Gardes
 *                   françaises at the gate.
 *  commune-1871     23-25 May, at night: the Tuileries, the Rue Royale, the
 *                   Palais d'Orsay, then the Hôtel de Ville, the Palais de
 *                   Justice, the Châtelet, the Arsenal and La Villette burn
 *                   (destruction.json; the landmarks layer burns the
 *                   buildings themselves).
 *  expo-1889        the Exposition's nights: the tower in red Bengal fire,
 *                   its beacon's searchlights sweeping Paris, fireworks from
 *                   its platforms, the luminous fountains of the Champ de
 *                   Mars (the landmarks layer lights the tower's gas lamps).
 *  flood-1910       the Seine rises over the quays into the low quarters
 *                   and drains away (moments-flood.ts), under a grey sky.
 *  liberation-1944  25 August, evening: the bells ring out (ripples of light
 *                   from the belfries), tricolours unfurl on the Hôtel de
 *                   Ville, Notre-Dame and the Arc de Triomphe, flares go up;
 *                   a last haze of smoke drifts from the Grand Palais.
 *  notre-dame-2019  15 April, at night: smoke and flame over the roof from
 *                   the crossing, the plume carried west, the firefighters'
 *                   water arcs, the glow dying down (the landmarks layer
 *                   burns the roof and spire).
 *  olympics-2024    26 July, at night: fireworks off the bridges from
 *                   Austerlitz to Iéna, lasers fanning from the Eiffel Tower,
 *                   the cauldron's balloon rising over the Tuileries.
 *
 * Between moments: hearth smoke over the old city's roofs, factory chimneys
 * in the industrial suburbs (1840s-1980s).
 */

type LL = [number, number];
type P3 = [number, number, number];

// Until destruction.json has them: rough areas (the file wins).
const FALLBACK: Destruction[] = [
  {
    id: 'bastille-1789',
    year: 1789.54,
    rebuilt: 1792,
    rings: [
      [
        [2.3678, 48.8527],
        [2.3696, 48.8527],
        [2.3696, 48.8536],
        [2.3678, 48.8536],
      ],
    ],
  },
  {
    id: 'commune-1871',
    year: 1871.39,
    rebuilt: 1883,
    rings: [
      [
        [2.3306, 48.8597],
        [2.333, 48.8594],
        [2.3346, 48.8631],
        [2.3322, 48.8636],
      ],
      [
        [2.351, 48.8562],
        [2.352, 48.8575],
        [2.3536, 48.857],
        [2.3526, 48.8557],
      ],
    ],
  },
];

const EIFFEL: LL = [2.2945, 48.8584];
/** The tower's half-width (m) at a height (m): the legs, the platforms at 57, 115 and 276 m. */
const TOWER: [number, number][] = [
  [0, 62],
  [57, 36],
  [115, 19],
  [180, 11],
  [276, 5],
  [300, 1.5],
];
const towerHalf = (y: number) => {
  for (let i = 1; i < TOWER.length; i++) {
    const [y1, h1] = TOWER[i],
      [y0, h0] = TOWER[i - 1];
    if (y <= y1) return h0 + ((h1 - h0) * (y - y0)) / (y1 - y0);
  }
  return 1;
};

/** Points on the tower's four corner edges and platform rims (scene units). */
function towerPoints(k: MomentKit, n: number): P3[] {
  const [cx, cz] = k.xz(EIFFEL);
  const g = ground(cx, cz);
  const [ax, az] = bearing(134.5); // the Champ de Mars axis; the faces are square to it
  const [px, pz] = bearing(44.5);
  const pts: P3[] = [];
  const at = (u: number, v: number, y: number) => pts.push([cx + (ax * u + px * v) / 10, g + y / 10, cz + (az * u + pz * v) / 10]);
  for (let i = 0; i < n; i++) {
    const y = Math.pow(i / n, 0.85) * 300;
    const h = towerHalf(y);
    const c = i % 4;
    at(c < 2 ? h : -h, c % 2 ? h : -h, y);
  }
  for (const y of [57, 115, 276]) {
    const h = towerHalf(y) + 2;
    for (let i = 0; i < n / 8; i++) {
      const s = rnd(-h, h),
        side = i % 4;
      if (side === 0) at(s, h, y);
      else if (side === 1) at(s, -h, y);
      else if (side === 2) at(h, s, y);
      else at(-h, s, y);
    }
  }
  return pts;
}

/** A point on a site's axis: from [lon, lat], `along` metres on `deg` bearing and `side` metres to its right. */
function onAxis(k: MomentKit, ll: LL, deg: number, along: number, side: number): XZ {
  const [x, z] = k.xz(ll);
  const [ax, az] = bearing(deg);
  return [x + (ax * along - az * side) / 10, z + (az * along + ax * side) / 10];
}

// ---- 1789 -------------------------------------------------------------------

const bastille: MomentHandler = (k) => {
  const ring = k.ringsFor('bastille-1789')[0] ?? [];
  let [cx, cz] = k.xz([2.3687, 48.8531]);
  if (ring.length) [cx, cz] = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  const g = ground(cx, cz);
  // The gate and its courts on the Rue Saint-Antoine side (south-west); the crowd round the moat.
  const [gx, gz] = k.xz([2.3676, 48.8527]);
  const [sx, sz] = k.xz([2.3671, 48.8524]); // the Cour du Gouvernement: the straw carts, the cannon
  k.wind.set(1.6, 0, -0.8);
  const lite = k.ctx.lite;
  let acc = 0,
    accT = 0;
  const cart = { n: 0 };
  return {
    end: 12.5,
    step(t, dt) {
      const e = env(t, 0.2, 1, 8.5, 10.5);
      // Musket fire from the crowd round the moat, mostly at the courts.
      acc += dt * e * (lite ? 5 : 10);
      while (acc >= 1) {
        acc--;
        const a = rnd(2.3, 4.6); // south-west round to north
        const r = rnd(7, 11);
        const [x, z] = Math.random() < 0.5 ? [gx + rnd(-3, 3), gz + rnd(-3, 3)] : [cx + Math.cos(a) * r, cz - Math.sin(a) * r];
        k.light.emit({ x, y: g + 0.4, z, life: 0.12, s0: 0.9, s1: 0.4, r: 2, g: 1.6, b: 0.8, a: 0.9 });
        puffs(k, x, g + 0.4, z, 2, 0, 0.1, { grey: 0.82, size: 0.9, spread: 0.5, a: 0.5, rise: 0.4, life: 6 });
      }
      // The defenders' shots from the towers' tops.
      accT += dt * e * (lite ? 1.5 : 3);
      while (accT >= 1) {
        accT--;
        const a = rnd(0, 6.283);
        const x = cx + Math.cos(a) * 4,
          z = cz + Math.sin(a) * 3;
        puffs(k, x, g + 2.5, z, 2, 0, 0.1, { grey: 0.86, size: 1.2, spread: 0.4, a: 0.45, rise: 0.3, out: [Math.cos(a) * 0.3, Math.sin(a) * 0.3], life: 6 });
      }
      // The powder smoke hangs over the moat and the courts and drifts off.
      if (Math.random() < dt * e * (lite ? 2 : 5)) puffs(k, cx + rnd(-9, 5), g + rnd(0.5, 2.5), cz + rnd(-5, 6), 1, 0, 0, { grey: 0.8, size: 3, spread: 1, a: 0.22, rise: 0.3, life: 9 });
      // The straw carts set alight in the court for a smoke screen.
      const c = env(t, 1.2, 2.5, 9, 11.5);
      holdGlow(
        k,
        [
          [sx, g + 0.3, sz],
          [sx + 1.4, g + 0.3, sz + 0.8],
        ],
        dt,
        c,
        cart,
        { r: 1.7, g: 0.6, b: 0.15, a: 0.8, s: 1.6, life: 0.5 },
      );
      if (c > 0 && Math.random() < dt * 14 * c) puffs(k, sx + rnd(0, 1.4), g + 0.6, sz + rnd(0, 0.8), 1, 0, 0, { grey: 0.3, size: 2, spread: 0.4, a: 0.55, rise: 2.6, life: 9 });
      lampsAt(k, [{ x: sx, z: sz, w: 10 * c }], 0.25);
    },
  };
};

/** The Gardes françaises' cannon at the gate (fired a few times in the afternoon). */
function cannon(k: MomentKit, times: number[]): MomentRun {
  const [sx, sz] = k.xz([2.3669, 48.8525]);
  const [gx, gz] = k.xz([2.3677, 48.8528]);
  const g = ground(sx, sz);
  const d = Math.hypot(gx - sx, gz - sz) || 1;
  const out: XZ = [(gx - sx) / d, (gz - sz) / d];
  for (const t0 of times) {
    k.light.emit({ x: sx + out[0], y: g + 0.5, z: sz + out[1], life: 0.18, s0: 3.5, s1: 1.5, r: 2.4, g: 1.8, b: 0.9, a: 1, delay: t0 });
    puffs(k, sx + out[0] * 1.5, g + 0.4, sz + out[1] * 1.5, 10, t0, 0.15, { grey: 0.88, size: 1.6, spread: 0.8, a: 0.55, rise: 0.6, out: [out[0] * 0.6, out[1] * 0.6], life: 9 });
  }
  return { end: 1, step() {} };
}

// ---- 1871 -------------------------------------------------------------------

const commune: MomentHandler = (k) => {
  const rings = k.ringsFor('commune-1871');
  // Each building catches in turn: the west first (the evening of the 23rd), then the centre and the east (the 24th-25th).
  k.wind.set(3, 0, -1.5);
  return together(
    nightRun(k, 14.5),
    blaze(k, { rings, start: rings.map((_, i) => 0.5 + i * 0.45), burn: 8, speed: 6, roof: 2.2, cells: 260, smoke: [0.13, 0.11, 0.1], lamps: 0.05, fade: [11.5, 14.5] }, 14.5),
  );
};

// ---- 1889 -------------------------------------------------------------------

function expo1889(props: () => Props): MomentHandler {
  return (k) => {
    const [cx, cz] = k.xz(EIFFEL);
    const g = ground(cx, cz);
    const pts = towerPoints(k, k.ctx.lite ? 160 : 360);
    const bengal = { n: 0 };
    // The luminous fountains before the central dome, at the far end of the Champ de Mars.
    const [fx, fz] = k.xz([2.3004, 48.8546]);
    const [px, pz] = bearing(44.5);
    const basins: XZ[] = [
      [fx, fz],
      [fx + px * 6, fz + pz * 6],
      [fx - px * 6, fz - pz * 6],
    ];
    const fg = ground(fx, fz);
    const jets = Array.from({ length: 9 }, () => ({ n: 0 }));
    const FOUNT: [number, number, number][] = [
      [1.8, 0.35, 0.3],
      [0.4, 1.6, 0.6],
      [0.4, 0.7, 2.0],
      [1.9, 1.5, 0.5],
      [1.6, 1.6, 1.7],
    ];
    // Fireworks from the platforms and the Trocadéro.
    const [tx, tz] = k.xz([2.2885, 48.8617]);
    burstsAlong(
      k,
      [
        [cx, g + 5.8, cz],
        [cx, g + 11.6, cz],
        [tx, ground(tx, tz) + 1, tz],
      ],
      k.ctx.lite ? 10 : 18,
      5.5,
      6.5,
      [...TRICOLOUR, GOLD[0]],
      { rise: [14, 26], spread: 3, size: 0.8 },
    );
    const beams = props().searchlights();
    const phase = rnd(0, 6.28);
    k.wind.set(1.5, 0, 1);
    return together(nightRun(k, 14), {
      end: 14,
      step(t, dt) {
        // Bengal fire: the tower glows red, then settles to the lamps.
        holdGlow(k, pts, dt, env(t, 0.3, 1.2, 4.5, 6.5), bengal, { r: 1.9, g: 0.3, b: 0.18, a: 0.32, s: 3.2, life: 0.6 });
        if (Math.random() < dt * 6 * env(t, 0.3, 1.2, 4.5, 6.5)) {
          const [x, y, z] = pts[Math.floor(Math.random() * pts.length)];
          k.smoke.emit({ x, y, z, vy: 1.5, life: 6, s0: 4, s1: 16, r: 0.75, g: 0.55, b: 0.55, a: 0.25, wind: 1 });
        }
        lampsAt(k, [{ x: cx, z: cz, w: 25 * env(t, 0.3, 1.2, 4.5, 6.5) }], 0.04);
        // The beacon's two searchlights sweep the city from the top.
        for (let i = 0; i < 2; i++) beams.aim(i, cx, g + 28.5, cz, phase + t * 0.45 + i * Math.PI, -0.05 + 0.03 * Math.sin(t * 0.7 + i), 650, 0.12);
        beams.commit(0.22 * env(t, 1.5, 2.5, 12, 13.5));
        // The fountains, their colours changing every few seconds.
        const fe = env(t, 1, 2, 12.5, 13.8);
        const col = FOUNT[Math.floor(t / 2.2) % FOUNT.length];
        basins.forEach(([x, z], i) => {
          const h = i === 0 ? 1 : 0.7;
          for (let j = 0; j < (i === 0 ? 3 : 1); j++) {
            const a = (j / 3) * 6.28 + t * 0.3;
            const ox = i === 0 && j ? Math.cos(a) * 1.4 : 0,
              oz = i === 0 && j ? Math.sin(a) * 1.4 : 0;
            waterArc(k, [x + ox, fg + 0.2, z + oz], [x + ox * 1.6, fg + 0.2, z + oz * 1.6], 1.5 * h, 9, k.ctx.lite ? 40 : 90, dt, fe, jets[i * 3 + j], {
              r: col[0],
              g: col[1],
              b: col[2],
              a: 0.35,
              s0: 0.7,
              s1: 1.1,
              light: true,
            });
          }
        });
      },
      stop() {
        beams.commit(0);
      },
    });
  };
}

// ---- 1910 -------------------------------------------------------------------

function flood1910(flood: Flood): MomentHandler {
  return (k) => {
    void flood.build(k.ctx);
    k.wind.set(-2, 0, 1);
    let mist = 0;
    return {
      end: 15,
      step(t, dt) {
        // A grey January day.
        k.fx.dim = 0.22 * env(t, 0, 1.5, 13, 15);
        const rise = smoothstep(0.4, 7, t) * (1 - smoothstep(10.5, 14.5, t));
        // Over the ground the sheet already follows the streets: a metre or two deep; on flat ground, the 1910 crest.
        flood.set(k.ctx, rise, hasGround() ? 0.05 + 0.13 * rise : 0.06 + 0.7 * rise, env(t, 0.2, 1, 13.5, 15), t, k.ctx.night());
        // Mist low over the water, near where the camera looks.
        mist += dt * rise * (k.ctx.lite ? 3 : 7);
        const lk = k.look();
        while (mist >= 1 && flood.shore.length) {
          mist--;
          const [x, z] = flood.shore[Math.floor(Math.random() * flood.shore.length)];
          if (Math.hypot(x - lk.x, z - lk.z) > lk.d * 0.9) continue;
          k.smoke.emit({ x, y: 0.5, z, vy: 0.2, life: 8, s0: 6, s1: 24, r: 0.7, g: 0.72, b: 0.72, a: 0.12, wind: 0.5 });
        }
      },
      stop() {
        flood.set(k.ctx, 0, 0, 0, 0, 0);
      },
    };
  };
}

// ---- 1944 -------------------------------------------------------------------

function liberation(props: () => Props): MomentHandler {
  return (k) => {
    const lite = k.ctx.lite;
    // Belfries: [lon, lat, height m].
    const BELLS: [number, number, number][] = [
      [2.34914, 48.85308, 66],
      [2.34928, 48.85336, 66], // Notre-Dame's towers (the bourdon Emmanuel)
      [2.3545, 48.8556, 40], // Saint-Gervais
      [2.3489, 48.858, 52], // the Tour Saint-Jacques
      [2.3409, 48.8597, 38], // Saint-Germain-l'Auxerrois
      [2.3348, 48.851, 68], // Saint-Sulpice
      [2.3431, 48.8867, 80], // Sacré-Cœur
      [2.3345, 48.8539, 50], // Saint-Germain-des-Prés
    ];
    for (const [lon, lat, h] of BELLS) {
      const [x, z] = k.xz([lon, lat]);
      const y = ground(x, z) + h / 10;
      for (let t = rnd(0.4, 1.5); t < 12; t += rnd(1.0, 1.4)) bellRipple(k, x, y, z, t, lite ? 0.4 : 0.5);
    }
    // The tricolours: the Hôtel de Ville, Notre-Dame's south tower, the Arc de Triomphe, the Préfecture.
    const flags = props().flags();
    flags.clear();
    const place = (ll: LL, h: number, w: number, t0: number) => {
      const [x, z] = k.xz(ll);
      flags.add(x, ground(x, z) + h / 10, z, w, 0.3, t0);
    };
    place([2.35225, 48.85652], 58, 1.3, 1.2);
    place([2.34928, 48.85292], 74, 1.1, 2.4);
    place([2.29503, 48.87378], 55, 1.3, 3.4);
    place([2.3478, 48.8541], 34, 0.9, 0.6);
    // Flares and fireworks over the Hôtel de Ville and the Seine as night falls.
    const sites: [number, number, number][] = [
      [2.3522, 48.8562],
      [2.3475, 48.8575],
      [2.356, 48.8545],
    ].map((ll) => {
      const [x, z] = k.xz(ll as LL);
      return [x, ground(x, z) + 1, z];
    });
    burstsAlong(k, sites, lite ? 9 : 16, 6.5, 6, TRICOLOUR, { rise: [16, 28], spread: 10, size: 0.75 });
    // The last smoke drifting from the Grand Palais (burned on the 23rd) - an aftermath, faint.
    const [px, pz] = k.xz([2.3125, 48.8661]);
    k.wind.set(2.5, 0, 0.5);
    return together(nightRun(k, 13.5, 0.55), {
      end: 13.5,
      step(t) {
        flags.step(t, 1 - smoothstep(12, 13.5, t));
        if (Math.random() < 0.15 * (1 - smoothstep(6, 10, t)))
          puffs(k, px + rnd(-3, 3), ground(px, pz) + 3, pz + rnd(-2, 2), 1, 0, 0, { grey: 0.45, size: 3, spread: 1, a: 0.22, rise: 1.5, life: 10 });
      },
      stop() {
        flags.group.visible = false;
      },
    });
  };
}

// ---- 2019 -------------------------------------------------------------------

/** Notre-Dame: from the west front's centre along the nave (bearing 116). */
const ND: LL = [2.34921, 48.85322];
const ND_AXIS = 116;

const notreDame2019: MomentHandler = (k) => {
  const lite = k.ctx.lite;
  const [c0x, c0z] = onAxis(k, ND, ND_AXIS, 67, 0);
  const g = ground(c0x, c0z);
  // The roof: the nave and choir ridge (12-106 m from the front), the transept (±25 m at 67 m); fire from the crossing outward.
  const roof: { x: number; z: number; y: number; t: number }[] = [];
  for (let a = 14; a <= 104; a += 3) {
    const [x, z] = onAxis(k, ND, ND_AXIS, a, 0);
    roof.push({ x, z, y: g + 4.1, t: 1.4 + Math.abs(a - 67) / 16 + rnd(0, 0.4) });
  }
  for (let s = -24; s <= 24; s += 3) {
    const [x, z] = onAxis(k, ND, ND_AXIS, 67, s);
    roof.push({ x, z, y: g + 4.1, t: 1.4 + Math.abs(s) / 16 + rnd(0, 0.3) });
  }
  // The firefighters' arcs: from the parvis, and from the quays to the north and south.
  const hoses = [
    [-40, 0, 30, 4],
    [-30, -14, 22, 2],
    [60, -60, 60, -8],
    [40, 52, 40, 8],
    [85, -50, 90, -4],
  ].map(([a0, s0, a1, s1]) => ({ from: onAxis(k, ND, ND_AXIS, a0, s0), to: onAxis(k, ND, ND_AXIS, a1, s1), acc: { n: 0 }, t0: rnd(5.5, 7.5) }));
  let fl = 0,
    sm = 0,
    em = 0;
  k.wind.set(-6, 0, -0.4); // the plume carried west
  return together(nightRun(k, 15.5), {
    end: 15.5,
    step(t, dt) {
      const fall = 1 - 0.75 * smoothstep(10, 14.5, t);
      let burning = 0;
      for (const r of roof) burning += smoothstep(r.t, r.t + 1.2, t);
      const level = (burning / roof.length) * fall * (1 - smoothstep(14, 15.5, t));
      // Flames over the roof line.
      fl += dt * level * roof.length * (lite ? 2.5 : 6);
      while (fl >= 1) {
        fl--;
        const r = roof[Math.floor(Math.random() * roof.length)];
        if (t < r.t) continue;
        k.light.emit({
          x: r.x + rnd(-0.6, 0.6),
          y: r.y + rnd(-0.6, 0.3),
          z: r.z + rnd(-0.6, 0.6),
          vy: rnd(2, 4),
          drag: 1.2,
          life: rnd(0.5, 0.9),
          s0: rnd(2.2, 3.4),
          s1: 1,
          r: 1.7,
          g: 0.7,
          b: 0.2,
          a: 0.7,
          wind: 0.3,
          mode: Mode.Flicker,
        });
      }
      // Embers.
      em += dt * level * (lite ? 12 : 30);
      while (em >= 1) {
        em--;
        const r = roof[Math.floor(Math.random() * roof.length)];
        k.light.emit({
          x: r.x,
          y: r.y + 0.5,
          z: r.z,
          vx: rnd(-1, 1),
          vy: rnd(4, 8),
          vz: rnd(-1, 1),
          drag: 0.8,
          buoy: -1,
          life: rnd(1.5, 2.5),
          s0: 0.5,
          s1: 0.25,
          r: 2,
          g: 0.85,
          b: 0.35,
          a: 0.9,
          wind: 1,
          mode: Mode.Spark,
        });
      }
      // The smoke: thin and pale at first, then a thick yellow-brown plume.
      const thick = smoothstep(0.3, 4, t) * (1 - 0.5 * smoothstep(11, 15, t));
      sm += dt * (3 + 40 * thick) * (lite ? 0.4 : 1);
      while (sm >= 1) {
        sm--;
        const r = t < 1.4 ? roof[Math.floor(roof.length * 0.58)] : roof[Math.floor(Math.random() * roof.length)];
        const q = rnd(0.85, 1.1) * (0.6 + 0.4 * thick);
        k.smoke.emit({
          x: r.x + rnd(-1, 1),
          y: r.y + 0.5,
          z: r.z + rnd(-1, 1),
          vx: rnd(-0.8, 0.8),
          vy: rnd(4, 9),
          vz: rnd(-0.8, 0.8),
          drag: 0.4,
          buoy: 0.7,
          life: rnd(7, 11),
          s0: 2.5 + 2 * thick,
          s1: 12 + 24 * thick,
          r: 0.42 * q,
          g: 0.36 * q,
          b: 0.25 * q,
          a: 0.35 + 0.3 * thick,
          wind: rnd(0.8, 1.3),
        });
      }
      lampsAt(k, [{ x: c0x, z: c0z, w: 25 * level }], 0.06);
      k.fx.fireGlow = Math.max(k.fx.fireGlow, 0.45 * level);
      for (const h of hoses) {
        const s = env(t, h.t0, h.t0 + 0.8, 14, 15.3);
        if (s <= 0) continue;
        const gy = ground(h.from[0], h.from[1]);
        waterArc(k, [h.from[0], gy + 0.3, h.from[1]], [h.to[0], g + 3.6, h.to[1]], 2.2, 2.6, lite ? 25 : 60, dt, s, h.acc, { r: 0.85, g: 0.88, b: 0.9, a: 0.4, s0: 0.6, s1: 3, light: false });
      }
    },
  });
};

// ---- 2024 -------------------------------------------------------------------

function olympics2024(props: () => Props): MomentHandler {
  return (k) => {
    const lite = k.ctx.lite;
    const [cx, cz] = k.xz(EIFFEL);
    const g = ground(cx, cz);
    // Off the bridges, Austerlitz to Iéna (the parade's course), most near the tower and the Trocadéro.
    const BRIDGES: LL[] = [
      [2.366, 48.846],
      [2.3413, 48.8572],
      [2.3196, 48.864],
      [2.3135, 48.8637],
      [2.3017, 48.8627],
      [2.2928, 48.8598],
      [2.2928, 48.8598],
      [2.2885, 48.8617],
    ];
    const sites = BRIDGES.map((ll): [number, number, number] => {
      const [x, z] = k.xz(ll);
      return [x, ground(x, z) + 0.6, z];
    });
    burstsAlong(k, sites, lite ? 22 : 44, 1.5, 11, [...TRICOLOUR, GOLD[0], GOLD[1]], { rise: [20, 34], spread: 6, size: 0.9 });
    // A last salvo from the tower's platforms.
    burstsAlong(
      k,
      [
        [cx, g + 5.8, cz],
        [cx, g + 11.6, cz],
        [cx, g + 27.6, cz],
      ],
      lite ? 8 : 16,
      11.5,
      2.5,
      GOLD,
      { rise: [8, 16], spread: 2, size: 0.8 },
    );
    const lasers = props().lasers();
    const cauldron = props().cauldron();
    const [bx, bz] = k.xz([2.3271, 48.8632]); // the Tuileries' Grand Bassin Rond
    const bg = ground(bx, bz);
    let fl = 0,
      mist = 0;
    const n = lasers.mesh.count;
    k.wind.set(1.2, 0, 0.6);
    return together(nightRun(k, 16), {
      end: 16,
      step(t, dt) {
        // Lasers fan from the second floor and the top, sweeping round.
        const le = env(t, 2.5, 3.5, 14.5, 15.8);
        for (let i = 0; i < n; i++) {
          const top = i % 2 === 0;
          const az = (i / n) * 6.283 + t * (top ? 0.35 : -0.25) + Math.sin(t * 0.6 + i) * 0.3;
          const el = (top ? 0.05 : 0.12) + 0.18 * Math.sin(t * 0.8 + i * 1.7);
          lasers.aim(i, cx, g + (top ? 27.8 : 11.6), cz, az, el, 900, 0.3);
        }
        lasers.commit(0.3 * le);
        // The cauldron: lit at the basin, then the balloon rises.
        const lit = env(t, 4, 5.5, 14.5, 16);
        const h = 0.4 + 5.5 * smoothstep(6, 13, t);
        cauldron.set(bx, bg + h, bz, lit, env(t, 3.5, 4.5, 15, 16));
        fl += dt * lit * (lite ? 50 : 120);
        while (fl >= 1) {
          fl--;
          const a = rnd(0, 6.283);
          k.light.emit({
            x: bx + Math.cos(a) * 0.35,
            y: bg + h + 0.05,
            z: bz + Math.sin(a) * 0.35,
            vy: rnd(0.6, 1.2),
            drag: 1.5,
            life: rnd(0.4, 0.7),
            s0: rnd(0.5, 0.8),
            s1: 0.3,
            r: 1.9,
            g: 0.85,
            b: 0.3,
            a: 0.8,
            mode: Mode.Flicker,
          });
        }
        mist += dt * lit * (lite ? 4 : 10);
        while (mist >= 1) {
          mist--;
          const a = rnd(0, 6.283);
          k.smoke.emit({ x: bx + Math.cos(a) * 0.4, y: bg + h - 0.1, z: bz + Math.sin(a) * 0.4, vy: -0.3, life: 3, s0: 0.6, s1: 2, r: 0.9, g: 0.85, b: 0.8, a: 0.2, wind: 0.5 });
        }
        lampsAt(k, [{ x: bx, z: bz, w: 14 * lit }], 0.012);
      },
      stop() {
        lasers.commit(0);
        cauldron.set(0, 0, 0, 0, 0);
      },
    });
  };
}

// ---- the layer ----------------------------------------------------------------

/** Factories, gasworks and works of the industrial ring: Saint-Denis, La Villette, Aubervilliers, Ivry, Javel, Billancourt, Clichy. */
const FACTORIES: LL[] = [
  [2.36, 48.925],
  [2.385, 48.892],
  [2.385, 48.912],
  [2.395, 48.815],
  [2.276, 48.842],
  [2.242, 48.829],
  [2.305, 48.903],
  [2.41, 48.895],
];

export function moments(): CityLayer {
  let props: Props | null = null;
  let ctxRef: MomentKit['ctx'] | null = null;
  const getProps = () => (props ??= new Props(ctxRef!));
  const flood = new Flood();
  const withCtx =
    (h: MomentHandler): MomentHandler =>
    (k) => {
      ctxRef = k.ctx;
      props?.hide();
      return h(k);
    };
  const handlers: Record<string, MomentHandler> = {
    'bastille-1789': (k) => together(bastille(k), cannon(k, [3.8, 5.6, 7.2])),
    'commune-1871': commune,
    'expo-1889': expo1889(getProps),
    'flood-1910': flood1910(flood),
    'liberation-1944': liberation(getProps),
    'notre-dame-2019': notreDame2019,
    'olympics-2024': olympics2024(getProps),
  };
  for (const id of Object.keys(handlers)) handlers[id] = withCtx(handlers[id]);
  const layer = momentsLayer({
    handlers,
    fallback: FALLBACK,
    breeze: [2, 1],
    ambient: [
      // Wood and coal smoke over the roofs of the old city, close up.
      hearthSmoke([-52, 100, 1890, 1950], 300),
      // Factory chimneys of the industrial suburbs.
      chimneySmoke(FACTORIES, [1840, 1870, 1960, 1990]),
    ],
  });
  const dispose = layer.dispose?.bind(layer);
  layer.dispose = () => {
    dispose?.();
    flood.dispose();
    props?.dispose();
  };
  return layer;
}

/** The moments to show at night (for the timeline's `night` list). */
export const NIGHT_MOMENTS = ['commune-1871', 'expo-1889', 'notre-dame-2019', 'olympics-2024'];

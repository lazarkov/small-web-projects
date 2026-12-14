import type { CityLayer } from '../../city/types';
import type { XZ } from '../../city/layers/moments-fire';
import {
  chimneySmoke,
  droneRun,
  dustPuffs,
  fireRun,
  fireWhirl,
  fireworks,
  hearthSmoke,
  jetsRun,
  momentsLayer,
  quakeRun,
  raidRun,
  ringAround,
  swayRun,
  type Destruction,
  type MomentHandler,
  type MomentRun,
} from '../../city/layers/moments';

/**
 * Tokyo's moments, acted out by the generic moments layer
 * (src/city/layers/moments.ts) when their card comes up: the Meireki fire,
 * the Ansei and Kantō earthquakes, the night raid of March 1945
 * (non-graphic: searchlights, a distant bomber stream, the glow and smoke of
 * the fires), the 1964 Olympics' fireworks and jet team, the long sway of
 * 2011 and the drone globe of 2021. Each runs about ten seconds and ends
 * cleanly. Between moments: kitchen smoke over Edo, factory chimneys in the
 * 1950s-70s.
 */

type LL = [number, number];

// Until destruction.json exists: rough burned areas.
const FALLBACK: Destruction[] = [
  { id: 'meireki-fire', year: 1657.05, rebuilt: 1665, rings: [[[139.742, 35.712], [139.768, 35.714], [139.788, 35.698], [139.792, 35.672], [139.777, 35.661], [139.756, 35.664], [139.737, 35.678], [139.735, 35.698]]] },
  { id: 'kanto-1923', year: 1923.67, rebuilt: 1930, rings: [[[139.752, 35.703], [139.772, 35.716], [139.795, 35.724], [139.818, 35.716], [139.826, 35.692], [139.818, 35.666], [139.795, 35.656], [139.768, 35.662], [139.754, 35.678]]] },
  { id: 'air-raids-1945', year: 1945.19, rebuilt: 1955, rings: [[[139.772, 35.724], [139.8, 35.738], [139.835, 35.728], [139.852, 35.698], [139.842, 35.664], [139.808, 35.652], [139.784, 35.664], [139.774, 35.695]]] },
];

const meireki: MomentHandler = (k) => {
  const ctx = k.ctx;
  const [hx, hz] = ctx.toXZ(139.7605, 35.7075); // Honmyō-ji, Hongō
  const [kx, kz] = ctx.toXZ(139.748, 35.709); // Koishikawa
  const [jx, jz] = ctx.toXZ(139.738, 35.686); // Kōjimachi
  const [cx, cz] = ctx.toXZ(139.7528, 35.6852); // the castle keep
  k.wind.set(9, 0, 7); // a north-westerly gale
  return fireRun(
    k,
    {
      rings: k.ringsFor('meireki-fire'),
      origins: [{ x: hx, z: hz, t: 0 }, { x: kx, z: kz, t: 2.2 }, { x: jx, z: jz, t: 3.6 }],
      wind: [0.79, 0.61],
      spread: 6,
      burn: 3.6,
      cells: k.budget(),
      extra: [{ x: cx, z: cz, t: 4.6, power: 3 }, { x: cx + 12, z: cz + 20, t: 5, power: 2 }],
      smoke: [0.14, 0.12, 0.1],
    },
    { end: 11.5 },
  );
};

const ansei: MomentHandler = (k) => {
  // Fires broke out at some thirty points; a few of the worst-hit quarters.
  const spots: LL[] = [[139.8, 35.672], [139.795, 35.7], [139.797, 35.718], [139.792, 35.725], [139.773, 35.693], [139.762, 35.681], [139.78, 35.688]];
  const rings: XZ[][] = spots.map((s) => {
    const [x, z] = k.xz(s);
    return ringAround(x, z, 45, 45, 8);
  });
  const [cx, cz] = k.ctx.toXZ(139.775, 35.69);
  k.wind.set(3, 0, -2);
  // Ten at night, 11 November 1855.
  return quakeRun(k, {
    night: true,
    strength: 0.8,
    shakeEnd: 2.4,
    dust: [ringAround(cx, cz, 420, 380, 10)],
    dustN: k.ctx.lite ? 60 : 140,
    swayK: 0.006,
    end: 10,
    fire: {
      rings,
      origins: spots.map((s, i) => k.at(s[0], s[1], 1.4 + i * 0.25)),
      wind: [0.6, -0.8],
      spread: 3.5,
      burn: 4,
      cells: Math.round(k.budget() * 0.35),
      pall: 0.4,
    },
  });
};

const kanto: MomentHandler = (k) => {
  const rings = k.ringsFor('kanto-1923');
  const lite = k.ctx.lite;
  const [wx, wz] = k.ctx.toXZ(139.7958, 35.6975); // the clothing depot at Honjo (Yokoami)
  // Dust over the whole low city and beyond.
  const [cx, cz] = k.ctx.toXZ(139.78, 35.69);
  dustPuffs(k, rings, lite ? 60 : 160, 0.5, 3.2, [0.3, 0.26, 0.2], 1.3);
  k.wind.set(2, 0, -8); // a strong southerly
  return quakeRun(k, {
    strength: 1.4,
    shakeEnd: 4,
    dust: [ringAround(cx, cz, 650, 600, 12)],
    dustN: lite ? 90 : 240,
    swayK: 0.018,
    end: 12.5,
    fire: {
      rings,
      origins: [k.at(139.768, 35.697, 2.2), k.at(139.776, 35.684, 2.6), k.at(139.795, 35.711, 2.4), k.at(139.803, 35.699, 2.8), k.at(139.802, 35.676, 3.0), k.at(139.77, 35.672, 3.2)],
      wind: [0.24, -0.97],
      spread: 5,
      burn: 4.5,
      cells: k.budget(),
      pall: 1.5,
    },
    // The fire whirl: a spinning column of flame and smoke over the open ground at Honjo.
    extra: fireWhirl(k, wx, wz, [5.5, 6.5, 9.5, 11]),
  });
};

const airRaids: MomentHandler = (k) => {
  const [tx, tz] = k.ctx.toXZ(139.805, 35.695);
  k.wind.set(10, 0, 7); // the winter north-westerly that drove the fires
  // Searchlights on both banks of the Sumida and around the city; the bomber stream in from the bay to the south-east, out to the north-west.
  return raidRun(k, {
    target: [tx, tz],
    dir: [-0.72, -0.69],
    end: 12.5,
    fire: {
      rings: k.ringsFor('air-raids-1945', 1945.3),
      origins: [{ x: tx - 30, z: tz + 60, t: 1.4 }, { x: tx + 150, z: tz - 40, t: 2.0 }, { x: tx - 150, z: tz - 120, t: 2.4 }, { x: tx + 80, z: tz + 180, t: 2.8 }],
      wind: [0.8, 0.6],
      spread: 4.5,
      burn: 5,
      cells: k.budget(),
      pall: 1.6,
      power: 0.9,
    },
  });
};

const olympics1964: MomentHandler = (k): MomentRun => {
  const [sx, sz] = k.ctx.toXZ(139.7146, 35.678); // National Stadium, Kasumigaoka
  const [yx, yz] = k.ctx.toXZ(139.6995, 35.6715); // Yoyogi
  k.wind.set(2, 0, 1);
  fireworks(k, [[sx, sz, 0.6], [yx, yz, 0.4]], 26, 0.8, 8);
  // Five jets line abreast on a long sweeping arc high over the stadium, trailing coloured smoke.
  return jetsRun(k, {
    center: [sx + 20, sz - 60],
    radius: 200,
    height: 95,
    colours: [[0.12, 0.35, 0.8], [0.95, 0.75, 0.1], [0.07, 0.07, 0.08], [0.1, 0.55, 0.28], [0.85, 0.12, 0.12]],
    start: -2.6,
    rate: 0.5,
    flyUntil: 8.5,
    end: 12,
  });
};

// Far from the epicentre: a long, slow, rolling sway - the towers swing most.
const tohoku: MomentHandler = (k) => swayRun(k, { end: 13, swayX: 0.012, swayZ: 0.006, periodX: 4.8, periodZ: 6.3, shake: 0.0018 });

const olympics2021: MomentHandler = (k) => droneRun(k, { end: 13 });

const FACTORIES: LL[] = [[139.735, 35.522], [139.755, 35.53], [139.715, 35.51], [139.835, 35.668], [139.822, 35.722], [139.745, 35.565], [139.73, 35.795], [139.86, 35.69], [139.805, 35.745]];

export function moments(): CityLayer {
  return momentsLayer({
    handlers: {
      'meireki-fire': meireki,
      'ansei-quake': ansei,
      'kanto-1923': kanto,
      'air-raids-1945': airRaids,
      'olympics-1964': olympics1964,
      'tohoku-2011': tohoku,
      'olympics-2021': olympics2021,
    },
    fallback: FALLBACK,
    // The drone globe of 2021 over the bay.
    drones: { at: [139.778, 35.637], y: 90, radius: 44 },
    ambient: [
      // Factory chimneys, 1950s-70s.
      chimneySmoke(FACTORIES, [1946, 1955, 1970, 1980]),
      // Kitchen and bath-house smoke over Edo's roofs, close up.
      hearthSmoke([1600, 1620, 1860, 1875]),
    ],
  });
}

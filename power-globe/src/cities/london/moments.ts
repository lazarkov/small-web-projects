import type { CityLayer } from '../../city/types';
import type { XZ } from '../../city/layers/moments-fire';
import { Mode } from '../../city/layers/moments-particles';
import {
  chimneySmoke,
  dustPuffs,
  env,
  fireRun,
  hearthSmoke,
  momentsLayer,
  raidRun,
  ringAround,
  rnd,
  type Destruction,
  type MomentHandler,
  type MomentKit,
  type MomentRun,
} from '../../city/layers/moments';
import { frostFair } from './moments-frost';
import { barrageBalloons, festoons, shell, shells, thin } from './moments-props';
import { riverbanks, riverGrid, snapToWater } from './moments-river';

/**
 * London's moments, acted out by the engine's moments layer when their card
 * comes up:
 *   boudica-61       Londinium burns in Boudica's revolt (both banks)
 *   great-fire-1666  from Pudding Lane west over four days (days and nights)
 *   frost-fair       the Thames frozen above the bridge, booths on the ice (1684)
 *   blitz-1940       a night raid, non-graphic: searchlights, barrage balloons,
 *                    a distant bomber stream, the glow and smoke of the fires.
 *                    The September card burns the docks; the December card
 *                    (29 December, "the Second Great Fire") the City by St Paul's
 *   festival-1951    the South Bank lit up: festoons, searchlights, fireworks
 *   millennium-2000  midnight fireworks along the river, Tower Bridge to Westminster
 *   olympics-2012    the opening ceremony's fireworks over the stadium
 * Each runs 12-17 s and ends cleanly. Between moments: hearth smoke over the
 * roofs (London burned coal until the Clean Air Act of 1956) and the
 * industrial river's chimneys.
 */

type LL = [number, number];
type RGB = [number, number, number];

// Until destruction.json has them: rough burned areas.
const FALLBACK: Destruction[] = [
  { id: 'boudica-61', year: 61.4, rebuilt: 72, rings: [[[-0.0955, 51.511], [-0.087, 51.5148], [-0.0795, 51.512], [-0.083, 51.5094], [-0.093, 51.5098]], [[-0.0898, 51.5045], [-0.0865, 51.5048], [-0.0865, 51.507], [-0.0898, 51.507]]] },
  { id: 'great-fire-1666', year: 1666.67, rebuilt: 1672, rings: [[[-0.1105, 51.5115], [-0.108, 51.5165], [-0.093, 51.5178], [-0.0835, 51.5135], [-0.0792, 51.509], [-0.09, 51.5083], [-0.105, 51.5104]]] },
  { id: 'blitz-1940', year: 1940.68, rebuilt: 1956, rings: [[[-0.052, 51.497], [-0.04, 51.503], [-0.03, 51.4975], [-0.041, 51.4935]], [[-0.03, 51.503], [-0.019, 51.5087], [-0.008, 51.5045], [-0.018, 51.498]], [[0.005, 51.506], [0.025, 51.511], [0.047, 51.506], [0.025, 51.5005]]] },
  { id: 'blitz-1940', year: 1940.99, rebuilt: 1956, rings: [[[-0.0999, 51.515], [-0.094, 51.5222], [-0.0881, 51.518], [-0.092, 51.5141]]] },
];

const ST_PAULS: LL = [-0.0984, 51.5138];
const DEC_RAID = 1940.9; // destruction.json: the September rings are dated before this, the 29 December ring after

// ---- fires -----------------------------------------------------------------

const boudica: MomentHandler = (k) => {
  // The rebels came from Camulodunum, to the north-east; the town (timber and thatch) burned both sides of the bridge.
  k.wind.set(-6, 0, 3.5);
  return fireRun(
    k,
    {
      rings: k.ringsFor('boudica-61'),
      origins: [k.at(-0.0805, 51.5125, 0), k.at(-0.0832, 51.5138, 0.6), k.at(-0.0815, 51.5102, 1.2), k.at(-0.0885, 51.5052, 3.6)],
      wind: [-0.86, 0.5],
      spread: 6,
      burn: 4.2,
      cells: Math.round(k.budget() * 0.8),
      smoke: [0.17, 0.14, 0.12],
      pall: 1,
      power: 0.85,
    },
    { end: 13, extra: (t) => (k.fx.dim = 0.3 * env(t, 0, 2, 10.5, 13)) },
  );
};

const greatFire: MomentHandler = (k) => {
  // Sunday 2 September, 1 am, a baker's in Pudding Lane; a strong east wind drove it west through the timber City for four days.
  k.wind.set(-9, 0, -2.5);
  const END = 17;
  const [tx, tz] = k.xz([-0.0775, 51.5085]); // Tower Street: houses blown up to save the Tower
  const [fx, fz] = k.xz([-0.1085, 51.5155]); // Fetter Lane / the Temple: where it was stopped
  dustPuffs(k, [ringAround(tx, tz, 16, 12, 8)], k.ctx.lite ? 6 : 14, 12.2, 13.6, [0.42, 0.38, 0.33], 0.6);
  dustPuffs(k, [ringAround(fx, fz, 20, 30, 8)], k.ctx.lite ? 6 : 14, 12.6, 14, [0.42, 0.38, 0.33], 0.6);
  const [sx, sz] = k.xz(ST_PAULS);
  const [gx, gz] = k.xz([-0.0919, 51.5157]);
  return fireRun(
    k,
    {
      rings: k.ringsFor('great-fire-1666'),
      origins: [k.at(-0.0857, 51.5101, 0), k.at(-0.0868, 51.5093, 1.1), k.at(-0.0905, 51.5092, 2.6)],
      wind: [-0.96, -0.27],
      spread: 11,
      burn: 4.8,
      cells: k.budget(),
      // Old St Paul's on the Tuesday night, the Guildhall the same night.
      extra: [{ x: sx, z: sz, t: 8.6, power: 3 }, { x: sx + 6, z: sz - 4, t: 8.9, power: 2 }, { x: gx, z: gz, t: 8.2, power: 1.6 }],
      smoke: [0.15, 0.13, 0.11],
      pall: 1.7,
    },
    {
      end: END,
      // Four days and nights in seventeen seconds: the dark comes and goes.
      extra: (t) => {
        const night = 0.5 + 0.5 * Math.cos((t / 4) * Math.PI * 2);
        k.fx.dim = (0.15 + 0.55 * night * night) * env(t, -1, 0, END - 2, END);
      },
    },
  );
};

// ---- the Blitz (non-graphic) --------------------------------------------------

function blitz(balloons: ReturnType<typeof barrageBalloons>): MomentHandler {
  return (k) => {
    const lk = k.look();
    const [px, pz] = k.xz(ST_PAULS);
    // Both cards are dated 1940 (the stage's year can't tell them apart): the December card's camera is close over St Paul's.
    const december = Math.hypot(lk.x - px, lk.z - pz) < 300 && lk.d < 1000;
    const all = k.ringsFor('blitz-1940');
    const sept = k.ringsFor('blitz-1940', DEC_RAID);
    const key = (r: XZ[]) => `${r[0][0].toFixed(2)},${r[0][1].toFixed(2)}`;
    const septKeys = new Set(sept.map(key));
    const dec = all.filter((r) => !septKeys.has(key(r)));
    k.wind.set(december ? -7 : -5, 0, december ? 3 : 2);
    let run: MomentRun;
    let lift: (t: number) => void;
    if (december && dec.length) {
      // 29 December: incendiaries over the City around St Paul's; the dome stands above the smoke.
      const [cx, cz] = k.xz([-0.0935, 51.5175]);
      run = raidRun(k, {
        target: [cx, cz],
        dir: [-0.96, 0.28],
        end: 14,
        fire: {
          rings: dec,
          origins: [k.at(-0.097, 51.5155, 1.4), k.at(-0.0925, 51.519, 1.9), k.at(-0.0905, 51.5165, 2.3), k.at(-0.095, 51.5205, 2.8)],
          wind: [-0.9, 0.42],
          spread: 4,
          burn: 6,
          cells: Math.round(k.budget() * 0.4),
          pall: 1.3,
          power: 0.5,
        },
      });
      lift = balloons.start(k, [px, pz], 600, 14);
    } else {
      // 7 September, from late afternoon into the night: the docks on both banks, from the Pool down to the Royal Docks.
      const [cx, cz] = k.xz([-0.022, 51.503]);
      run = raidRun(k, {
        target: [cx, cz],
        dir: [-0.98, -0.2],
        end: 15,
        fire: {
          rings: sept.length ? sept : all,
          origins: [k.at(0.025, 51.506, 1.2), k.at(-0.018, 51.503, 1.8), k.at(-0.041, 51.498, 2.2), k.at(-0.06, 51.508, 2.6), k.at(-0.071, 51.502, 3)],
          wind: [-0.93, 0.36],
          spread: 5,
          burn: 6,
          cells: k.budget(),
          pall: 2,
          power: 0.95,
        },
      });
      lift = balloons.start(k, [cx - 300, cz - 80], 1100, 15);
    }
    return {
      end: run.end,
      step(t, dt) {
        run.step(t, dt);
        lift(t);
      },
      stop() {
        run.stop?.();
        balloons.hide();
      },
    };
  };
}

// ---- celebrations --------------------------------------------------------------

const BULBS: RGB[] = [[2.2, 1.7, 0.7], [2.2, 0.5, 0.35], [0.5, 1.1, 2.4], [2.1, 2.0, 1.8], [0.7, 2.0, 0.8]];

/** Searchlights standing at `bases`, fanned upward and swaying slowly, at alpha `a` over the envelope. */
function beamFan(k: MomentKit, bases: XZ[], spread: [number, number], tilt: number, env4: [number, number, number, number], alpha = 0.15): (t: number) => void {
  const { beams } = k;
  beams.group.visible = true;
  const ph = beams.beams.map(() => rnd(0, 6.283));
  return (t) => {
    beams.material.uniforms.uAlpha.value = alpha * env(t, ...env4);
    beams.beams.forEach((b, i) => {
      const [x, z] = bases[i % bases.length];
      b.position.set(x, 1, z);
      const f = beams.beams.length > 1 ? i / (beams.beams.length - 1) : 0.5;
      const az = spread[0] + (spread[1] - spread[0]) * f + Math.sin(t * 0.4 + ph[i]) * 0.25;
      const el = tilt + 0.15 * Math.sin(t * 0.55 + ph[i] * 2);
      b.lookAt(x + Math.cos(az) * Math.cos(el), 1 + Math.sin(el), z + Math.sin(az) * Math.cos(el));
      b.scale.set(45, 45, 1100);
    });
  };
}

const festival: MomentHandler = (k) => {
  // The South Bank exhibition lit up after dark: festoons along both river walls, searchlights over the site, fireworks off the river.
  const END = 15;
  const g = riverGrid((lo, la) => k.ctx.toXZ(lo, la), [-0.1255, 51.4995], [-0.1105, 51.5112], 1951);
  const banks = thin(riverbanks(g, 3), k.ctx.lite ? 90 : 220);
  const bulbs = festoons(k, banks, [1.2, 3.6], [END - 2.2, END - 0.6], BULBS, 1.3, 1.4);
  const site: XZ[] = [[-0.1195, 51.5036], [-0.1186, 51.5046], [-0.1175, 51.5054], [-0.1165, 51.5062]].map((p) => k.xz(p as LL));
  const beams = beamFan(k, site, [-2.6, -0.6], 1.05, [2, 3.5, END - 2.5, END - 0.8], 0.13);
  const barges: [number, number, number][] = ([[-0.1205, 51.5058], [-0.1182, 51.5075], [-0.1222, 51.5032]] as LL[]).map((p) => {
    const [x, z] = k.xz(p);
    return [...snapToWater(g, x, z), 1] as [number, number, number];
  });
  shells(k, barges, k.ctx.lite ? 12 : 20, 5, 7.5, 6, { height: 26, radius: 20, sparks: 60 });
  return {
    end: END,
    step(t) {
      k.fx.dim = 0.85 * env(t, 0, 2, END - 1.8, END);
      bulbs(t);
      beams(t);
    },
    stop() {
      k.beams.group.visible = false;
    },
  };
};

const millennium: MomentHandler = (k) => {
  // Midnight, 1 January 2000: a "river of fire" up the Thames from Tower Bridge to Westminster, then fireworks from barges all along it.
  const END = 16;
  const lite = k.ctx.lite;
  const g = riverGrid((lo, la) => k.ctx.toXZ(lo, la), [-0.127, 51.4985], [-0.072, 51.5115], 1999);
  const marks: LL[] = [[-0.0754, 51.5052], [-0.0822, 51.5068], [-0.0877, 51.5077], [-0.0935, 51.5083], [-0.0985, 51.5092], [-0.1045, 51.5094], [-0.1098, 51.5099], [-0.1165, 51.5082], [-0.1205, 51.5062], [-0.1224, 51.5038], [-0.1228, 51.5012]];
  const path: XZ[] = marks.map((p) => {
    const [x, z] = k.xz(p);
    return snapToWater(g, x, z, 25);
  });
  const sites = path.map(([x, z]) => [x, z, 1] as [number, number, number]);
  // The main show along the whole river, then the finale by the Eye and Westminster.
  shells(k, sites, lite ? 24 : 40, 4.2, 8, 4, { height: 36, radius: 30, sparks: 85, bright: 1.25, size: 8 });
  // The finale: every barge at once, the biggest by the Eye.
  path.forEach(([x, z], i) => shell(k, x, z, 12.1 + rnd(0, 0.5), { height: i === 9 ? 48 : 38, radius: i === 9 ? 40 : 30, sparks: i === 9 ? 120 : 80, bright: 1.2, size: 8 }));
  // Cumulative lengths along the path, for the travelling front.
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const total = cum[cum.length - 1];
  const along = (s: number): XZ => {
    let i = 1;
    while (i < cum.length - 1 && cum[i] < s) i++;
    const u = Math.max(0, Math.min(1, (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1)));
    return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u];
  };
  let acc = 0;
  return {
    end: END,
    step(t, dt) {
      k.fx.dim = env(t, -1, 0, END - 1.5, END);
      // The river of fire: a front of golden fountains racing upstream over 3 seconds.
      if (t > 0.8 && t < 4.6) {
        const s = Math.min(1, (t - 0.8) / 3) * total;
        acc += dt * (lite ? 120 : 320);
        while (acc >= 1) {
          acc--;
          const [x, z] = along(Math.max(0, s - rnd(0, 40)));
          k.light.emit({ x: x + rnd(-4, 4), y: 0.5, z: z + rnd(-4, 4), vx: rnd(-3, 3), vy: rnd(18, 30), vz: rnd(-3, 3), drag: 0.8, buoy: -14, life: rnd(1.2, 1.9), s0: 9, s1: 4, r: 2.4, g: 1.5, b: 0.5, a: 1, mode: Mode.Spark });
        }
      }
    },
  };
};

const olympics2012: MomentHandler = (k) => {
  // 27 July 2012: the opening ceremony's fireworks over the stadium in the Olympic Park, Stratford.
  const END = 16;
  const lite = k.ctx.lite;
  const [cx, cz] = k.xz([-0.0166, 51.5387]);
  const rim: XZ[] = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2;
    return [cx + Math.cos(a) * 13, cz + Math.sin(a) * 11];
  });
  // From the stadium's roof and around the park.
  const park: [number, number, number][] = [...rim.map(([x, z]) => [x, z, 1] as [number, number, number]), [cx - 45, cz - 30, 2], [cx + 50, cz - 20, 2], [cx + 10, cz + 45, 2], [cx - 20, cz - 70, 2]];
  shells(k, park, lite ? 18 : 30, 2.5, 8.5, 6, { height: 30, radius: 22, sparks: 60 });
  // The finale: a crown of bursts all round the roof.
  rim.forEach(([x, z], i) => shell(k, x, z, 11.4 + (i % 3) * 0.3, { height: 24 + (i % 2) * 14, radius: 16, sparks: 50, bright: 0.8 }));
  const beams = beamFan(k, rim, [0, Math.PI * 2], 1.15, [1, 2.5, END - 2.5, END - 0.8], 0.11);
  let acc = 0;
  return {
    end: END,
    step(t, dt) {
      k.fx.dim = env(t, -1, 0, END - 1.5, END);
      beams(t);
      // Gerbs: fountains of white-gold sparks around the stadium's rim.
      const e = env(t, 1, 1.6, 10.5, 11.5) + env(t, 11.6, 12, 13.5, 14.5);
      acc += dt * e * (lite ? 60 : 160);
      while (acc >= 1) {
        acc--;
        const [x, z] = rim[Math.floor(Math.random() * rim.length)];
        k.light.emit({ x: x + rnd(-1.5, 1.5), y: 5, z: z + rnd(-1.5, 1.5), vx: rnd(-2, 2), vy: rnd(12, 18), vz: rnd(-2, 2), drag: 0.9, buoy: -12, life: rnd(1, 1.6), s0: 2.4, s1: 1.2, r: 2.2, g: 1.9, b: 1.2, a: 1, mode: Mode.Spark });
      }
    },
    stop() {
      k.beams.group.visible = false;
    },
  };
};

// ---- between moments -----------------------------------------------------------

// The industrial river: Bermondsey, Lambeth and Vauxhall, the Isle of Dogs, Silvertown, Beckton, Stratford, Wandsworth, Greenwich.
const FACTORIES: LL[] = [[-0.065, 51.497], [-0.118, 51.489], [-0.015, 51.495], [0.02, 51.503], [0.068, 51.513], [-0.005, 51.54], [-0.19, 51.459], [0.004, 51.497], [-0.045, 51.488]];

export function moments(): CityLayer {
  const frost = frostFair();
  const balloons = barrageBalloons();
  const layer = momentsLayer({
    handlers: {
      'boudica-61': boudica,
      'great-fire-1666': greatFire,
      'frost-fair': (k) => frost.play(k),
      'blitz-1940': blitz(balloons),
      'festival-1951': festival,
      'millennium-2000': millennium,
      'olympics-2012': olympics2012,
    },
    fallback: FALLBACK,
    ambient: [
      // Factory and gasworks chimneys along the river, 1820s to the 1970s.
      chimneySmoke(FACTORIES, [1815, 1860, 1956, 1978]),
      // Coal smoke over the roofs, until the Clean Air Act (1956).
      hearthSmoke([60, 120, 1954, 1965], 300),
    ],
  });
  const dispose = layer.dispose?.bind(layer);
  layer.dispose = () => {
    dispose?.();
    frost.dispose();
    balloons.dispose();
  };
  return layer;
}

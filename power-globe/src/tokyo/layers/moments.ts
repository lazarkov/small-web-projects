import { Color, InstancedMesh, Matrix4, Object3D, PointLight, Quaternion, Vector2, Vector3, type Group, type Scene } from 'three';

import type { CityContext, CityLayer } from '../types';
import { Fire, inRing, sample, type FireSpec, type XZ } from './moments-fire';
import { Mode, Pool } from './moments-particles';
import { aircraft, bomberGeometry, drones, jetGeometry, searchlights } from './moments-sky';

/**
 * The moments: events acted out on the city when their card comes up - the
 * Meireki fire, the Ansei and Kantō earthquakes, the night raid of March
 * 1945 (non-graphic: searchlights, a distant bomber stream, the glow and
 * smoke of the fires), the 1964 Olympics' fireworks and jet team, the long
 * sway of 2011 and the drone globe of 2021. Each runs about ten seconds and
 * ends cleanly. Between moments: a little ambient life - kitchen smoke over
 * Edo, factory chimneys in the 1950s-70s.
 *
 * Camera shake is applied around the render (scene.onBeforeRender / after)
 * so the stage's controls never see it; the quakes' sway shears the
 * building layers' root groups (x += k*y: tall things move, the ground stays).
 */

type LL = [number, number];
interface Destruction {
  id: string;
  year: number;
  rebuilt: number;
  rings: LL[][];
}

// Until destruction.json exists: rough burned areas.
const FALLBACK: Destruction[] = [
  { id: 'meireki-fire', year: 1657.05, rebuilt: 1665, rings: [[[139.742, 35.712], [139.768, 35.714], [139.788, 35.698], [139.792, 35.672], [139.777, 35.661], [139.756, 35.664], [139.737, 35.678], [139.735, 35.698]]] },
  { id: 'kanto-1923', year: 1923.67, rebuilt: 1930, rings: [[[139.752, 35.703], [139.772, 35.716], [139.795, 35.724], [139.818, 35.716], [139.826, 35.692], [139.818, 35.666], [139.795, 35.656], [139.768, 35.662], [139.754, 35.678]]] },
  { id: 'air-raids-1945', year: 1945.19, rebuilt: 1955, rings: [[[139.772, 35.724], [139.8, 35.738], [139.835, 35.728], [139.852, 35.698], [139.842, 35.664], [139.808, 35.652], [139.784, 35.664], [139.774, 35.695]]] },
];


const SWAY_LAYERS = ['fabric', 'towers', 'landmarks-old', 'landmarks-modern', 'transport'];

const smooth = (a: number, b: number, v: number) => {
  const u = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
/** 0 -> 1 over [a, b], held, 1 -> 0 over [c, d]. */
const env = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Run {
  id: string;
  end: number;
  step(t: number, dt: number): void;
  stop?(): void;
}

export function moments(): CityLayer {
  let ctx: CityContext;
  let light: Pool;
  let smoke: Pool;
  let lamps: PointLight[] = [];
  let beams: ReturnType<typeof searchlights>;
  let bombers: InstancedMesh;
  let jets: InstancedMesh;
  let show: ReturnType<typeof drones>;
  let destruction: Destruction[] = FALLBACK;
  let extent: { year: number; rings: LL[][] }[] | null = null;

  let clock = 0;
  let run: Run | null = null;
  let runT0 = 0;
  let runYear = 0;
  let year = 2024;
  // Effects state, set by the running moment each frame.
  let shake = 0;
  let shakeFreq = 9;
  let shearX = 0;
  let shearZ = 0;
  let dim = 0;
  let fireGlow = 0;
  const wind = new Vector3();
  const offset = new Vector3();
  let applied = false;
  const sway: Group[] = [];
  const shear = new Matrix4();
  const dummy = new Object3D();
  const tmpV = new Vector3();
  const drawSize = new Vector2();
  const savedBg = new Color();
  const savedFog = new Color();
  const NIGHT_BG = new Color(0x070b16);
  let saved = { sun: 0, sky: 0, bg: false, fog: false };

  const xz = (ll: LL): XZ => ctx.toXZ(ll[0], ll[1]);
  /** Every burned area recorded for a moment (optionally only those before a date - e.g. the 10 March raid, not April-May's). */
  const ringsFor = (id: string, before = Infinity): XZ[][] => {
    const all = destruction.filter((d) => d.id === id);
    const some = all.filter((d) => d.year < before);
    return (some.length ? some : all).flatMap((d) => d.rings.map((r) => r.map(xz)));
  };
  const budget = () => (ctx.lite ? 90 : 240);

  /** Where the camera looks on the ground, and how far it is. */
  function look(): { x: number; z: number; d: number } {
    const cam = ctx.camera;
    cam.getWorldDirection(tmpV);
    const p = cam.position;
    const k = tmpV.y < -0.05 ? -p.y / tmpV.y : 3000;
    return { x: p.x + tmpV.x * k, z: p.z + tmpV.z * k, d: Math.hypot(tmpV.x * k, p.y, tmpV.z * k) };
  }

  function setLamps(fire: Fire | null, level: number) {
    lamps.forEach((l, i) => {
      const L = fire?.lights[i];
      if (!L || L.w <= 0) {
        l.intensity = 0;
        return;
      }
      l.position.set(L.x, 60, L.z);
      const flick = 0.85 + 0.15 * Math.sin(clock * 17 + i * 3) * Math.sin(clock * 5.3 + i);
      l.intensity = Math.min(1, L.w / 25) * level * flick * 2.4e5 * (ctx.lite ? 2 : 1);
    });
  }

  // ---- the moments ------------------------------------------------------

  function fireRun(id: string, spec: FireSpec, opts: { end: number; extra?: (t: number, dt: number) => void; level?: number }): Run {
    const fire = new Fire(spec, budget());
    return {
      id,
      end: opts.end,
      step(t, dt) {
        const n = Math.max(ctx.night(), dim);
        fire.step(t, dt, light, smoke, n);
        fireGlow = Math.min(1, fire.lights.reduce((s, l) => s + l.w, 0) / 40);
        setLamps(fire, (opts.level ?? 1) * (0.5 + 0.5 * n));
        opts.extra?.(t, dt);
      },
    };
  }

  function meireki(): Run {
    const [hx, hz] = ctx.toXZ(139.7605, 35.7075); // Honmyō-ji, Hongō
    const [kx, kz] = ctx.toXZ(139.748, 35.709); // Koishikawa
    const [jx, jz] = ctx.toXZ(139.738, 35.686); // Kōjimachi
    const [cx, cz] = ctx.toXZ(139.7528, 35.6852); // the castle keep
    wind.set(9, 0, 7); // a north-westerly gale
    return fireRun(
      'meireki-fire',
      {
        rings: ringsFor('meireki-fire'),
        origins: [{ x: hx, z: hz, t: 0 }, { x: kx, z: kz, t: 2.2 }, { x: jx, z: jz, t: 3.6 }],
        wind: [0.79, 0.61],
        spread: 6,
        burn: 3.6,
        cells: budget(),
        extra: [{ x: cx, z: cz, t: 4.6, power: 3 }, { x: cx + 12, z: cz + 20, t: 5, power: 2 }],
        smoke: [0.14, 0.12, 0.1],
      },
      { end: 11.5 },
    );
  }

  function dustPuffs(rings: XZ[][], n: number, t0: number, t1: number, tint: [number, number, number], big = 1) {
    for (const [x, z] of sample(rings, n)) {
      const g = rnd(0.85, 1.1);
      smoke.emit({ x, y: 12 * big, z, vx: rnd(-3, 3), vy: rnd(3, 7), vz: rnd(-3, 3), life: rnd(4.5, 7), s0: 30 * big, s1: 110 * big, r: tint[0] * g, g: tint[1] * g, b: tint[2] * g, a: 0.35, drag: 0.4, wind: 0.6, delay: rnd(t0, t1) });
    }
  }

  function quakeRun(id: string, o: { night?: boolean; strength: number; shakeEnd: number; fire?: FireSpec; dust: XZ[][]; dustN: number; end: number; swayK: number; extra?: (t: number, dt: number) => void }): Run {
    let fire: Fire | null = null;
    dustPuffs(o.dust, o.dustN, 0.2, o.shakeEnd * 0.8, [0.3, 0.26, 0.21]);
    return {
      id,
      end: o.end,
      step(t, dt) {
        if (o.night) dim = env(t, -1, 0, o.end - 1.5, o.end);
        const e = env(t, 0, 0.25, o.shakeEnd * 0.45, o.shakeEnd);
        shake = 0.009 * o.strength * e;
        shakeFreq = 11;
        shearX = o.swayK * e * Math.sin(t * Math.PI * 2 * 1.7);
        shearZ = o.swayK * 0.6 * e * Math.sin(t * Math.PI * 2 * 1.25 + 1);
        if (o.fire) {
          fire ??= new Fire(o.fire, budget());
          const n = Math.max(ctx.night(), dim);
          fire.step(t, dt, light, smoke, n);
          fireGlow = Math.min(1, fire.lights.reduce((s, l) => s + l.w, 0) / 40);
          setLamps(fire, 0.5 + 0.5 * n);
        }
        o.extra?.(t, dt);
      },
    };
  }

  function ansei(): Run {
    // Fires broke out at some thirty points; a few of the worst-hit quarters.
    const spots: LL[] = [[139.8, 35.672], [139.795, 35.7], [139.797, 35.718], [139.792, 35.725], [139.773, 35.693], [139.762, 35.681], [139.78, 35.688]];
    const rings: XZ[][] = spots.map((s) => {
      const [x, z] = xz(s);
      return Array.from({ length: 8 }, (_, i) => [x + Math.cos((i / 8) * 6.283) * 45, z + Math.sin((i / 8) * 6.283) * 45] as XZ);
    });
    const [cx, cz] = ctx.toXZ(139.775, 35.69);
    const dust: XZ[][] = [Array.from({ length: 10 }, (_, i) => [cx + Math.cos((i / 10) * 6.283) * 420, cz + Math.sin((i / 10) * 6.283) * 380] as XZ)];
    wind.set(3, 0, -2);
    // Ten at night, 11 November 1855.
    return quakeRun('ansei-quake', {
      night: true,
      strength: 0.8,
      shakeEnd: 2.4,
      dust,
      dustN: ctx.lite ? 60 : 140,
      swayK: 0.006,
      end: 10,
      fire: {
        rings,
        origins: spots.map((s, i) => {
          const [x, z] = xz(s);
          return { x, z, t: 1.4 + i * 0.25 };
        }),
        wind: [0.6, -0.8],
        spread: 3.5,
        burn: 4,
        cells: Math.round(budget() * 0.35),
        pall: 0.4,
      },
    });
  }

  function kanto(): Run {
    const rings = ringsFor('kanto-1923');
    const at = (lon: number, lat: number, t: number) => {
      const [x, z] = ctx.toXZ(lon, lat);
      return { x, z, t };
    };
    const [wx, wz] = ctx.toXZ(139.7958, 35.6975); // the clothing depot at Honjo (Yokoami)
    // Dust over the whole low city and beyond.
    const [cx, cz] = ctx.toXZ(139.78, 35.69);
    const wide: XZ[][] = [Array.from({ length: 12 }, (_, i) => [cx + Math.cos((i / 12) * 6.283) * 650, cz + Math.sin((i / 12) * 6.283) * 600] as XZ)];
    dustPuffs(rings, ctx.lite ? 60 : 160, 0.5, 3.2, [0.3, 0.26, 0.2], 1.3);
    wind.set(2, 0, -8); // a strong southerly
    let whirlAcc = 0;
    return quakeRun('kanto-1923', {
      strength: 1.4,
      shakeEnd: 4,
      dust: wide,
      dustN: ctx.lite ? 90 : 240,
      swayK: 0.018,
      end: 12.5,
      fire: {
        rings,
        origins: [at(139.768, 35.697, 2.2), at(139.776, 35.684, 2.6), at(139.795, 35.711, 2.4), at(139.803, 35.699, 2.8), at(139.802, 35.676, 3.0), at(139.77, 35.672, 3.2)],
        wind: [0.24, -0.97],
        spread: 5,
        burn: 4.5,
        cells: budget(),
        pall: 1.5,
      },
      extra(t, dt) {
        // The fire whirl: a spinning column of flame and smoke over the open ground at Honjo.
        const e = env(t, 5.5, 6.5, 9.5, 11);
        if (e <= 0) return;
        whirlAcc += dt * e * (ctx.lite ? 50 : 130);
        while (whirlAcc >= 1) {
          whirlAcc--;
          const flame = Math.random() < 0.55;
          const pool = flame ? light : smoke;
          pool.emit({
            x: wx, y: 2, z: wz,
            vx: rnd(6, 14), vy: rnd(2.5, 4), vz: rnd(18, 32), drag: 0.25,
            life: flame ? rnd(1.6, 2.6) : rnd(3, 5),
            s0: flame ? 14 : 18, s1: flame ? 5 : 60,
            r: flame ? 1.7 : 0.17, g: flame ? 0.6 : 0.15, b: flame ? 0.15 : 0.14, a: flame ? 0.7 : 0.55,
            mode: Mode.Spiral,
          });
        }
      },
    });
  }

  function airRaids(): Run {
    const rings = ringsFor('air-raids-1945', 1945.3);
    const [tx, tz] = ctx.toXZ(139.805, 35.695);
    wind.set(10, 0, 7); // the winter north-westerly that drove the fires
    // Searchlights on both banks of the Sumida and around the city.
    const bases: XZ[] = Array.from({ length: beams.beams.length }, (_, i) => {
      const a = (i / beams.beams.length) * 6.283 + 0.3;
      return [tx + Math.cos(a) * rnd(350, 700), tz + Math.sin(a) * rnd(300, 600)];
    });
    const phase = bases.map(() => rnd(0, 6.283));
    beams.group.visible = true;
    // The bomber stream: in from the bay to the south-east, over the east, out to the north-west.
    const dir = new Vector3(-0.72, 0, -0.69).normalize();
    const side = new Vector3(-dir.z, 0, dir.x);
    const count = bombers.count;
    const planes = Array.from({ length: count }, (_, i) => ({ t0: 0.3 + i * (5 / count) + rnd(-0.1, 0.1), lat: rnd(-160, 160), y: rnd(170, 260) }));
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), dir);
    bombers.visible = true;
    const fire = new Fire(
      {
        rings,
        origins: [{ x: tx - 30, z: tz + 60, t: 1.4 }, { x: tx + 150, z: tz - 40, t: 2.0 }, { x: tx - 150, z: tz - 120, t: 2.4 }, { x: tx + 80, z: tz + 180, t: 2.8 }],
        wind: [0.8, 0.6],
        spread: 4.5,
        burn: 5,
        cells: budget(),
        pall: 1.6,
        power: 0.9,
      },
      budget(),
    );
    return {
      id: 'air-raids-1945',
      end: 12.5,
      step(t, dt) {
        dim = env(t, 0, 1.2, 10.8, 12.5);
        const n = Math.max(ctx.night(), dim);
        fire.step(t, dt, light, smoke, n);
        fireGlow = Math.min(1, fire.lights.reduce((s, l) => s + l.w, 0) / 40);
        setLamps(fire, 0.6 + 0.4 * n);
        beams.material.uniforms.uAlpha.value = 0.17 * env(t, 0.3, 1.5, 10, 12);
        beams.beams.forEach((b, i) => {
          const [x, z] = bases[i];
          b.position.set(x, 1, z);
          const az = phase[i] + Math.sin(t * 0.35 + phase[i]) * 1.1;
          const el = 0.9 + 0.3 * Math.sin(t * 0.5 + phase[i] * 2);
          b.lookAt(x + Math.cos(az) * Math.cos(el), 1 + Math.sin(el), z + Math.sin(az) * Math.cos(el));
          b.scale.set(55, 55, 1500);
        });
        planes.forEach((p, i) => {
          const s = (t - p.t0) * 160 - 900;
          if (t < p.t0 || s > 900) dummy.scale.setScalar(0);
          else dummy.scale.setScalar(1);
          dummy.position.set(tx + dir.x * s + side.x * p.lat, p.y, tz + dir.z * s + side.z * p.lat);
          dummy.quaternion.copy(q);
          dummy.updateMatrix();
          bombers.setMatrixAt(i, dummy.matrix);
        });
        bombers.instanceMatrix.needsUpdate = true;
      },
      stop() {
        beams.group.visible = false;
        bombers.visible = false;
      },
    };
  }

  const FW_COLORS: [number, number, number][] = [[2.2, 0.5, 0.4], [0.5, 1.2, 2.4], [2.2, 1.8, 0.6], [0.6, 2.2, 0.8], [2.2, 2.0, 2.0], [1.8, 0.6, 2.0]];

  function firework(x: number, z: number, delay: number) {
    const v0 = rnd(48, 58);
    const k = 0.9;
    const tf = rnd(1.3, 1.6);
    const y = 3 + (v0 * (1 - Math.exp(-k * tf))) / k;
    light.emit({ x, y: 3, z, vy: v0, drag: k, life: tf, s0: 4, s1: 3, r: 2, g: 1.6, b: 1, a: 1, mode: Mode.Spark, delay });
    const [r, g, b] = FW_COLORS[Math.floor(Math.random() * FW_COLORS.length)];
    const n = ctx.lite ? 50 : 110;
    const sp = rnd(50, 62);
    for (let i = 0; i < n; i++) {
      const u = rnd(-1, 1), a = rnd(0, 6.283), s = Math.sqrt(1 - u * u);
      light.emit({ x, y, z, vx: Math.cos(a) * s * sp, vy: u * sp, vz: Math.sin(a) * s * sp, drag: 1.5, buoy: -6, life: rnd(1.8, 2.5), s0: 6.5, s1: 3.5, r, g, b, a: 1, mode: Mode.Spark, delay: delay + tf });
    }
    smoke.emit({ x, y, z, life: 6, s0: 25, s1: 80, r: 0.85, g: 0.85, b: 0.85, a: 0.2, wind: 1, delay: delay + tf });
  }

  function olympics1964(): Run {
    const [sx, sz] = ctx.toXZ(139.7146, 35.678); // National Stadium, Kasumigaoka
    const [yx, yz] = ctx.toXZ(139.6995, 35.6715); // Yoyogi
    wind.set(2, 0, 1);
    for (let i = 0; i < 26; i++) {
      const [bx, bz] = Math.random() < 0.6 ? [sx, sz] : [yx, yz];
      firework(bx + rnd(-50, 50), bz + rnd(-50, 50), 0.8 + (i / 26) * 8 + rnd(0, 0.3));
    }
    // Five jets line abreast on a long sweeping arc high over the stadium, trailing coloured smoke.
    const COLS: [number, number, number][] = [[0.12, 0.35, 0.8], [0.95, 0.75, 0.1], [0.07, 0.07, 0.08], [0.1, 0.55, 0.28], [0.85, 0.12, 0.12]];
    const R = 200, H = 95, w = 0.5;
    const cx = sx + 20, cz = sz - 60;
    const last = COLS.map(() => new Vector3(Number.NaN, 0, 0));
    jets.visible = true;
    return {
      id: 'olympics-1964',
      end: 12,
      step(t) {
        const a = -2.6 + w * t;
        const fly = t < 8.5;
        COLS.forEach((c, i) => {
          const r = R + (i - 2) * 22;
          const p = tmpV.set(cx + Math.cos(a) * r, H + i * 1.5, cz + Math.sin(a) * r);
          dummy.position.copy(p);
          dummy.lookAt(cx + Math.cos(a + 0.05) * r, H + i * 1.5, cz + Math.sin(a + 0.05) * r);
          dummy.rotateY(Math.PI); // the jet's nose is -z; lookAt points +z
          dummy.rotateZ(-0.35); // banked into the turn
          dummy.scale.setScalar(fly ? 2 : 0);
          dummy.updateMatrix();
          jets.setMatrixAt(i, dummy.matrix);
          if (!fly) return;
          const L = last[i];
          if (Number.isNaN(L.x)) L.copy(p);
          const dist = L.distanceTo(p);
          const steps = Math.floor(dist / 2.5);
          for (let k = 1; k <= steps; k++) {
            const q = L.clone().lerp(p, k / steps);
            smoke.emit({ x: q.x, y: q.y, z: q.z, vy: -0.3, life: 11 - t * 0.6 + rnd(0, 1), s0: 3, s1: 16, r: c[0], g: c[1], b: c[2], a: 0.85, wind: 0.25 });
          }
          if (steps) L.copy(p);
        });
        jets.instanceMatrix.needsUpdate = true;
      },
      stop() {
        jets.visible = false;
      },
    };
  }

  function tohoku(): Run {
    return {
      id: 'tohoku-2011',
      end: 13,
      step(t) {
        // Far from the epicentre: a long, slow, rolling sway - the towers swing most.
        const e = env(t, 0, 3, 8.5, 13);
        shearX = 0.012 * e * Math.sin(t * ((Math.PI * 2) / 4.8));
        shearZ = 0.006 * e * Math.sin(t * ((Math.PI * 2) / 6.3) + 0.8);
        shake = 0.0018 * e;
        shakeFreq = 1.1;
      },
    };
  }

  function olympics2021(): Run {
    show.points.visible = true;
    const u = show.material.uniforms;
    return {
      id: 'olympics-2021',
      end: 13,
      step(t) {
        dim = env(t, 0, 1, 11.5, 13);
        u.uAlpha.value = env(t, 0.3, 1.2, 11, 12.8);
        u.uMix.value = smooth(1, 5.5, t);
        u.uRot.value = t * 0.35;
        u.uTime.value = t;
        u.uPx.value = (ctx.lite ? 3 : 3.6) * ctx.renderer.getPixelRatio();
      },
      stop() {
        show.points.visible = false;
      },
    };
  }

  const MAKERS: Record<string, () => Run> = {
    'meireki-fire': meireki,
    'ansei-quake': ansei,
    'kanto-1923': kanto,
    'air-raids-1945': airRaids,
    'olympics-1964': olympics1964,
    'tohoku-2011': tohoku,
    'olympics-2021': olympics2021,
  };

  function resetEffects() {
    shake = 0;
    shearX = shearZ = 0;
    dim = 0;
    fireGlow = 0;
    for (const l of lamps) l.intensity = 0;
    for (const g of sway) g.matrixAutoUpdate = true;
    for (const g of sway) g.updateMatrix();
  }

  function stop() {
    run?.stop?.();
    run = null;
    resetEffects();
  }

  // ---- ambient life -----------------------------------------------------

  const FACTORIES: LL[] = [[139.735, 35.522], [139.755, 35.53], [139.715, 35.51], [139.835, 35.668], [139.822, 35.722], [139.745, 35.565], [139.73, 35.795], [139.86, 35.69], [139.805, 35.745]];
  const chimneys: { x: number; z: number; acc: number }[] = [];
  let edoAcc = 0;

  function extentAt(y: number): XZ[][] | null {
    if (!extent?.length) return null;
    let best = extent[0];
    for (const e of extent) if (e.year <= y) best = e;
    return best.rings.map((r) => r.map(xz));
  }
  let edoRings: XZ[][] | null = null;
  let edoRingsYear = Number.NaN;

  function ambient(dt: number) {
    const lk = look();
    // Factory chimneys, 1950s-70s.
    const fac = smooth(1946, 1955, year) * (1 - smooth(1970, 1980, year));
    if (fac > 0 && lk.d < 4000) {
      for (const c of chimneys) {
        c.acc += dt * fac * 2.2;
        while (c.acc >= 1) {
          c.acc--;
          const g = rnd(0.28, 0.4);
          smoke.emit({ x: c.x, y: 9, z: c.z, vx: rnd(-0.5, 0.5), vy: rnd(3, 4.5), vz: rnd(-0.5, 0.5), life: rnd(8, 11), s0: 3, s1: 22, r: g, g: g * 0.97, b: g * 0.92, a: 0.22, drag: 0.15, wind: 1.3 });
        }
      }
    }
    // Kitchen and bath-house smoke over Edo's roofs, close up.
    const edo = smooth(1600, 1620, year) * (1 - smooth(1860, 1875, year));
    if (edo > 0 && lk.d < 1600) {
      if (Math.abs(year - edoRingsYear) > 10) {
        edoRings = extentAt(year);
        edoRingsYear = year;
      }
      edoAcc += dt * edo * (ctx.lite ? 4 : 9);
      while (edoAcc >= 1) {
        edoAcc--;
        const r = Math.min(700, lk.d * 0.6);
        const x = lk.x + rnd(-r, r), z = lk.z + rnd(-r, r);
        if (edoRings ? !edoRings.some((ring) => inRing(x, z, ring)) : Math.hypot(x, z) > 450) continue;
        const g = rnd(0.5, 0.65);
        smoke.emit({ x, y: 2, z, vy: rnd(1.2, 2), life: rnd(5, 8), s0: 2, s1: 16, r: g, g, b: g, a: 0.2, drag: 0.1, wind: 0.6 });
      }
    }
  }

  // ---- render hooks: the shake and the dark, only while drawing ---------

  function hook(scene: Scene) {
    const before = scene.onBeforeRender.bind(scene);
    const after = scene.onAfterRender.bind(scene);
    scene.onBeforeRender = (r, s, c, g, m, gr) => {
      before(r, s, c, g, m, gr);
      if (applied) return;
      applied = true;
      offset.set(0, 0, 0);
      if (shake > 0) {
        const d = ctx.camera.position.distanceTo(tmpV.set(look().x, 0, look().z));
        const f = shakeFreq;
        const k = clock * f;
        offset.set(Math.sin(k * 1.3) + 0.5 * Math.sin(k * 2.9 + 1), 0.6 * Math.sin(k * 1.7 + 2) + 0.3 * Math.sin(k * 3.7), Math.sin(k * 1.1 + 4) + 0.5 * Math.sin(k * 2.3 + 3)).multiplyScalar(shake * d);
        ctx.camera.position.add(offset);
        ctx.camera.updateMatrixWorld();
      }
      const n = ctx.night();
      const dk = dim * (1 - n);
      saved = { sun: ctx.sun.intensity, sky: ctx.sky.intensity, bg: false, fog: false };
      if (dk > 0) {
        ctx.sun.intensity *= 1 - 0.93 * dk;
        ctx.sky.intensity *= 1 - 0.85 * dk;
        if (s.background instanceof Color) {
          savedBg.copy(s.background);
          s.background.lerp(NIGHT_BG, dk);
          saved.bg = true;
        }
        if (s.fog) {
          savedFog.copy(s.fog.color);
          s.fog.color.lerp(NIGHT_BG, dk);
          saved.fog = true;
        }
      }
    };
    scene.onAfterRender = (r, s, c, g, m, gr) => {
      after(r, s, c, g, m, gr);
      if (!applied) return;
      applied = false;
      if (offset.lengthSq() > 0) {
        ctx.camera.position.sub(offset);
        ctx.camera.updateMatrixWorld();
        offset.set(0, 0, 0);
      }
      ctx.sun.intensity = saved.sun;
      ctx.sky.intensity = saved.sky;
      if (saved.bg && s.background instanceof Color) s.background.copy(savedBg);
      if (saved.fog && s.fog) s.fog.color.copy(savedFog);
    };
  }

  return {
    id: 'moments',
    async init(c) {
      ctx = c;
      light = new Pool(c.lite ? 4500 : 12000, false);
      smoke = new Pool(c.lite ? 3000 : 8000, true);
      c.root.add(smoke.points, light.points);
      lamps = Array.from({ length: c.lite ? 1 : 3 }, () => {
        const l = new PointLight(0xff7a2e, 0, 900, 2);
        l.castShadow = false;
        c.root.add(l);
        return l;
      });
      beams = searchlights(c.lite ? 6 : 10);
      c.root.add(beams.group);
      bombers = aircraft(bomberGeometry(), c.lite ? 18 : 36, 0x8a8d92, 0x111214);
      jets = aircraft(jetGeometry(), 5, 0xc9ccd2, 0x202226);
      c.root.add(bombers, jets);
      const [dx, dz] = c.toXZ(139.778, 35.637);
      show = drones(c.lite ? 600 : 1400, new Vector3(dx, 90, dz), 44);
      c.root.add(show.points);
      for (const ll of FACTORIES) {
        const [x, z] = xz(ll);
        for (let i = 0; i < 3; i++) chimneys.push({ x: x + rnd(-60, 60), z: z + rnd(-60, 60), acc: Math.random() });
      }
      hook(c.scene);
      const [d, e] = await Promise.all([c.data<Destruction[]>('destruction.json'), c.data<{ year: number; rings: LL[][] }[]>('extent.json')]);
      if (Array.isArray(d) && d.length) {
        // Use the file's rings; keep the fallback for any moment it lacks.
        destruction = [...d, ...FALLBACK.filter((f) => !d.some((x) => x.id === f.id))];
      }
      if (Array.isArray(e)) extent = e;
    },
    setYear(y) {
      year = y;
      // Leaving for another time ends it (the first seconds may still be the journey to its year).
      if (run && clock - runT0 < 3) runYear = y;
      else if (run && Math.abs(y - runYear) > 3) stop();
    },
    update(t, dt) {
      clock = t;
      ctx.renderer.getDrawingBufferSize(drawSize);
      const scale = drawSize.y / (2 * Math.tan((ctx.camera.fov * Math.PI) / 360));
      light.update(t, scale);
      smoke.update(t, scale);
      // Run the moment.
      shake = 0;
      if (run) {
        const mt = t - runT0;
        if (mt > run.end) stop();
        else run.step(mt, dt);
      }
      // The wind relaxes to a breeze between moments.
      if (!run) wind.lerp(tmpV.set(2.5, 0, 1.5), 1 - Math.exp(-dt / 3));
      smoke.material.uniforms.uWind.value.copy(wind);
      light.material.uniforms.uWind.value.copy(wind);
      const n = Math.max(ctx.night(), dim);
      smoke.material.uniforms.uLight.value = 1 - 0.85 * n;
      (smoke.material.uniforms.uTint.value as Color).setRGB(0.55, 0.2, 0.05).multiplyScalar(fireGlow * (0.08 + 0.3 * n));
      // The sway: shear the building layers' roots (x += k*y).
      if (shearX || shearZ) {
        if (!sway.length) for (const g of ctx.scene.children) if (SWAY_LAYERS.includes(g.name)) sway.push(g as Group);
        shear.set(1, shearX, 0, 0, 0, 1, 0, 0, 0, shearZ, 1, 0, 0, 0, 0, 1);
        for (const g of sway) {
          g.matrixAutoUpdate = false;
          g.updateMatrix();
          g.matrix.premultiply(shear);
          g.matrixWorldNeedsUpdate = true;
        }
      } else if (sway.some((g) => !g.matrixAutoUpdate)) {
        for (const g of sway) g.matrixAutoUpdate = true;
      }
      ambient(dt);
    },
    moment(id) {
      const make = MAKERS[id];
      if (!make || !ctx) return false;
      stop();
      run = make();
      runT0 = clock;
      runYear = year;
      return true;
    },
    dispose() {
      stop();
      light.dispose();
      smoke.dispose();
    },
  };
}

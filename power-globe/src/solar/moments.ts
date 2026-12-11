import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Line,
  LineBasicMaterial,
  LineLoop,
  type Material,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  Points,
  PointsMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

import { bombardment, chicxulub, formSatellite, sl9, theiaImpact } from './effects';
import { t } from '../i18n';
import { PLANETS, orbitAU, type PlanetId } from './model';
import { drawDistance, type SolarStage } from './stage';
import { dotTexture, glowTexture } from './textures';

/**
 * What each card's main actor does while the card is open: the young Sun
 * flares and jets, Jupiter swallows gas, Mercury is stripped by a collision,
 * Uranus is knocked over, the solar wind blows the gas away... Each runs
 * until its card closes, then cleans up after itself.
 */

type Alive = () => boolean;
const DOT = dotTexture();
const GLOW = glowTexture();

const FADE_S = 1.5;

/**
 * Run `step(seconds, k)` each frame while the card is open. When it closes
 * the moment does not stop dead: it keeps moving while it fades out over
 * FADE_S (k going 1 -> 0, and every material in `objs` fading with it),
 * as the camera flies on - then `cleanup`.
 */
function run(stage: SolarStage, alive: Alive, step: (sec: number, k: number) => void, cleanup: () => void, objs: Object3D[] = []): void {
  const t0 = performance.now();
  let closed = 0;
  const mats = () => {
    const out: Material[] = [];
    for (const o of objs) o.traverse((x) => {
      const m = (x as Mesh).material as Material | Material[] | undefined;
      if (m) out.push(...(Array.isArray(m) ? m : [m]));
    });
    return out;
  };
  stage.addEffect(() => {
    const now = performance.now();
    if (!closed && !alive()) closed = now;
    const k = closed ? Math.max(0, 1 - (now - closed) / (FADE_S * 1000)) : 1;
    const list = mats();
    // Each frame: put back the step's own opacity, let it move, then fade.
    for (const m of list) if (m.userData.raw != null) m.opacity = m.userData.raw;
    step((now - t0) / 1000, k);
    for (const m of list) {
      m.userData.raw = m.opacity;
      m.transparent = true;
      m.opacity = m.userData.raw * k;
    }
    if (closed && k <= 0) {
      cleanup();
      return false;
    }
    return true;
  });
}

function cloud(n: number, color: number, size: number, opts: { additive?: boolean; pixels?: boolean } = {}) {
  const pos = new Float32Array(n * 3);
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3));
  const pts = new Points(
    g,
    new PointsMaterial({
      color, size, map: DOT, transparent: true, depthWrite: false, opacity: 1,
      sizeAttenuation: !opts.pixels,
      blending: opts.additive === false ? undefined : AdditiveBlending,
    })
  );
  // The points move every frame; bounds computed once would cull them as their planet moves on.
  pts.frustumCulled = false;
  return {
    pts,
    pos,
    set: (i: number, x: number, y: number, z: number) => pos.set([x, y, z], i * 3),
    commit: () => ((g.getAttribute('position') as BufferAttribute).needsUpdate = true),
    dispose: () => {
      pts.removeFromParent();
      g.dispose();
      (pts.material as PointsMaterial).dispose();
    },
  };
}

function glowAt(color: number): Sprite {
  return new Sprite(new SpriteMaterial({ map: GLOW, color, blending: AdditiveBlending, transparent: true, depthWrite: false }));
}

/** Toward the screen's left, a little up and toward the camera: approaches are seen, not hidden by the card. */
function fromLeft(stage: SolarStage): Vector3 {
  stage.camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 1);
  const back = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 2);
  return right.multiplyScalar(-1).addScaledVector(up, 0.35).addScaledVector(back, 0.2).normalize();
}

// ------------------------------------------------------------ building blocks

/** Material spiralling in onto a growing planet. */
function accrete(stage: SolarStage, alive: Alive, id: PlanetId, color = 0xffcf9a, n = 700, reach = 9): void {
  const r = () => stage.radiusOf(id);
  const c = cloud(n, color, 1, {});
  const rad = new Float32Array(n);
  const ang = new Float32Array(n);
  const lift = new Float32Array(n);
  const spawn = (i: number) => {
    rad[i] = 1.3 + Math.random() * (reach - 1.3);
    ang[i] = Math.random() * Math.PI * 2;
    lift[i] = (Math.random() - 0.5) * 0.5;
  };
  for (let i = 0; i < n; i++) spawn(i);
  stage.groupOf(id).add(c.pts);
  run(stage, alive, () => {
    const R = r();
    (c.pts.material as PointsMaterial).size = R * 0.05;
    for (let i = 0; i < n; i++) {
      ang[i] += 0.9 / (rad[i] * rad[i]) + 0.004;
      rad[i] -= 0.012 * (1 + 2 / rad[i]);
      if (rad[i] < 1.05) spawn(i);
      c.set(i, Math.cos(ang[i]) * rad[i] * R, lift[i] * R * (rad[i] / reach), Math.sin(ang[i]) * rad[i] * R);
    }
    c.commit();
  }, c.dispose, [c.pts]);
}

/** A glowing shell round a planet - an atmosphere, cloud, ice, a haze - easing from one look to another. */
function shell(
  stage: SolarStage, alive: Alive, id: PlanetId,
  o: {
    from: number; to: number; opacity: [number, number]; scale?: number; seconds?: number; additive?: boolean; pulse?: number;
    /** Opacity over time instead of `opacity` (0..1 of its peak), and when the colour turns: [start, end] seconds. */
    curve?: (sec: number) => number; turn?: [number, number];
  }
): Mesh {
  const m = new Mesh(
    new SphereGeometry(1, 40, 28),
    new MeshBasicMaterial({ color: o.from, transparent: true, depthWrite: false, blending: o.additive ? AdditiveBlending : undefined })
  );
  stage.groupOf(id).add(m);
  const a = new Color(o.from);
  const b = new Color(o.to);
  run(stage, alive, (sec) => {
    const t = Math.min(1, sec / (o.seconds ?? 4));
    const e = t * t * (3 - 2 * t);
    m.scale.setScalar(stage.radiusOf(id) * (o.scale ?? 1.06));
    const turn = o.turn ? Math.min(1, Math.max(0, (sec - o.turn[0]) / (o.turn[1] - o.turn[0]))) : e;
    m.material.color.copy(a).lerp(b, turn * turn * (3 - 2 * turn));
    const pulse = o.pulse ? 1 + o.pulse * Math.sin(sec * 3) : 1;
    m.material.opacity = (o.curve ? o.opacity[1] * o.curve(sec) : o.opacity[0] + (o.opacity[1] - o.opacity[0]) * e) * pulse;
  }, () => {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }, [m]);
  return m;
}

/** Something strikes a planet from the left: a flash and a spray of debris. */
function strike(stage: SolarStage, alive: Alive, id: PlanetId, o: { size?: number; delay?: number; spray?: number; color?: number } = {}): void {
  const R = () => stage.radiusOf(id);
  const at = () => stage.position(id);
  const dir = fromLeft(stage);
  const rock = new Mesh(new SphereGeometry(1, 16, 12), new MeshBasicMaterial({ color: o.color ?? 0xb08a6a }));
  rock.visible = false;
  stage.scene.add(rock);
  const flash = glowAt(0xffc98a);
  flash.visible = false;
  stage.scene.add(flash);
  const n = o.spray ?? 260;
  const c = cloud(n, 0xffb27a, 1);
  const vel = Array.from({ length: n }, () =>
    dir.clone().multiplyScalar(0.6).add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)).normalize().multiplyScalar(0.4 + Math.random())
  );
  c.pts.visible = false;
  stage.scene.add(c.pts);
  const delay = o.delay ?? 0;
  const IN = 1.6;
  run(stage, alive, (sec) => {
    const t = sec - delay;
    const r = R();
    if (t < 0) return;
    if (t < IN) {
      rock.visible = true;
      rock.scale.setScalar(r * (o.size ?? 0.35));
      const k = 1 - (t / IN) ** 2;
      rock.position.copy(at()).addScaledVector(dir, r * (1 + 8 * k));
      return;
    }
    rock.visible = false;
    const u = t - IN;
    flash.visible = u < 1.2;
    flash.position.copy(at()).addScaledVector(dir, r);
    flash.scale.setScalar(r * 7 * (0.3 + Math.sqrt(Math.min(1, u))));
    flash.material.opacity = Math.max(0, 1 - u / 1.2);
    c.pts.visible = u < 3.5;
    (c.pts.material as PointsMaterial).size = r * 0.05;
    (c.pts.material as PointsMaterial).opacity = Math.max(0, 1 - u / 3.5);
    const base = at().addScaledVector(dir, r);
    for (let i = 0; i < n; i++) {
      const d = r * u * 1.6;
      c.set(i, base.x + vel[i].x * d, base.y + vel[i].y * d, base.z + vel[i].z * d);
    }
    c.commit();
  }, () => {
    rock.removeFromParent();
    rock.geometry.dispose();
    flash.removeFromParent();
    c.dispose();
  }, [rock, flash, c.pts]);
}

/** Streaks along lines from `inner` to `outer` drawn distance (or back): wind, comets, scattering. */
function streams(
  stage: SolarStage, alive: Alive,
  o: { n: number; inner: number; outer: number; inward?: boolean; color: number; speed: number; size: number; flat?: number; centre?: () => Vector3; pixels?: boolean }
): void {
  // Seen from far out, streaks are a few pixels wide however far away they are.
  const c = cloud(o.n, o.color, o.pixels ? o.size : o.size, { pixels: o.pixels });
  const dir = Array.from({ length: o.n }, () => {
    const a = Math.random() * Math.PI * 2;
    return new Vector3(Math.cos(a), (Math.random() - 0.5) * (o.flat ?? 0.3), Math.sin(a)).normalize();
  });
  const at = new Float32Array(o.n).map(() => Math.random());
  stage.scene.add(c.pts);
  run(stage, alive, () => {
    const centre = o.centre ? o.centre() : new Vector3();
    for (let i = 0; i < o.n; i++) {
      at[i] += o.speed * (0.6 + 0.8 * ((i * 7919) % 100) / 100);
      if (at[i] > 1) at[i] -= 1;
      const f = o.inward ? 1 - at[i] : at[i];
      const d = o.inner + (o.outer - o.inner) * f;
      c.set(i, centre.x + dir[i].x * d, centre.y + dir[i].y * d, centre.z + dir[i].z * d);
    }
    c.commit();
  }, c.dispose, [c.pts]);
}

/**
 * A slow fog of gas drifting out from the Sun: soft puffs that swell and
 * thin as they go (the young Sun's wind and light clearing the disk).
 */
function fog(stage: SolarStage, alive: Alive, o: { n?: number; inner: number; outer: number; color: number; seconds: number; opacity: number }): void {
  const n = o.n ?? 160;
  const puffs = Array.from({ length: n }, () => {
    const sp = new Sprite(new SpriteMaterial({ map: GLOW, color: o.color, transparent: true, depthWrite: false, opacity: 0 }));
    stage.scene.add(sp);
    return { sp, a: Math.random() * Math.PI * 2, t: Math.random(), y: (Math.random() - 0.5) * 2, drift: (Math.random() - 0.5) * 0.4 };
  });
  run(stage, alive, (sec) => {
    const ramp = Math.min(1, sec / 2.5);
    for (const p of puffs) {
      p.t += 1 / (60 * o.seconds);
      if (p.t > 1) {
        p.t -= 1;
        p.a = Math.random() * Math.PI * 2;
      }
      const r = o.inner + (o.outer - o.inner) * p.t;
      const a = p.a + p.drift * p.t;
      p.sp.position.set(Math.cos(a) * r, p.y * (0.4 + r * 0.06), Math.sin(a) * r);
      p.sp.scale.setScalar(2 + r * 0.55);
      // Fade in near the Sun, thin out far away.
      p.sp.material.opacity = o.opacity * ramp * Math.min(1, p.t * 6) * (1 - p.t);
    }
  }, () => {
    for (const p of puffs) {
      p.sp.removeFromParent();
      p.sp.material.dispose();
    }
  }, puffs.map((p) => p.sp));
}

/** A glowing ring round the Sun at a drawn radius (the snow line). */
function ring(stage: SolarStage, alive: Alive, radius: number, color: number, label?: string): void {
  const pts: number[] = [];
  for (let i = 0; i < 200; i++) {
    const a = (i / 200) * Math.PI * 2;
    pts.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  const line = new LineLoop(g, new LineBasicMaterial({ color, transparent: true, opacity: 0 }));
  stage.scene.add(line);
  const remove = label ? stage.addLabel(label, () => new Vector3(radius * 0.72, 0.3, radius * 0.72)) : () => {};
  run(stage, alive, (sec) => {
    line.material.opacity = Math.min(1, sec / 1.5) * (0.7 + 0.3 * Math.sin(sec * 2.5));
  }, () => {
    line.removeFromParent();
    g.dispose();
    remove();
  }, [line]);
}

/** The Sun swelling and flaring - `jets` from its poles for the protostar. */
function sunFlare(stage: SolarStage, alive: Alive, o: { jets?: boolean; ignite?: boolean }): void {
  const glow = stage.sunGlow;
  const base = glow.scale.x;
  if (o.jets) {
    for (const sign of [1, -1]) {
      const n = 360;
      const c = cloud(n, 0xffd7a8, 0.28);
      const t = new Float32Array(n).map(() => Math.random());
      const spread = new Float32Array(n * 2).map(() => (Math.random() - 0.5) * 2);
      stage.scene.add(c.pts);
      run(stage, alive, () => {
        for (let i = 0; i < n; i++) {
          t[i] += 0.008;
          if (t[i] > 1) t[i] = 0;
          const h = 1 + t[i] * 26;
          const w = 0.15 + t[i] * 2.2;
          c.set(i, spread[i * 2] * w, sign * h, spread[i * 2 + 1] * w);
        }
        (c.pts.material as PointsMaterial).opacity = 0.85;
        c.commit();
      }, c.dispose, [c.pts]);
    }
  }
  const core = o.ignite ? glowAt(0xffffff) : null;
  if (core) stage.scene.add(core);
  run(stage, alive, (sec, k) => {
    const flare = (o.ignite ? Math.max(0, Math.sin(Math.min(1, sec / 2.5) * Math.PI)) : 0.18 * Math.max(0, Math.sin(sec * 2.2)) + 0.12 * Math.max(0, Math.sin(sec * 5.1))) * k;
    glow.scale.setScalar(base * (1 + (o.ignite ? 1.5 : 0.9) * flare));
    if (core) {
      core.scale.setScalar(2 + 14 * flare);
      core.material.opacity = flare;
    }
  }, () => {
    glow.scale.setScalar(base);
    if (core) {
      core.removeFromParent();
      core.material.dispose();
    }
  }, core ? [core] : []);
}

/** A planet's surface glows (molten, lava) and fades. */
function glowSurface(stage: SolarStage, alive: Alive, id: PlanetId, color: number, peak: number, o: { fade?: number; pulse?: boolean } = {}): void {
  const mat = stage.meshOf(id).material;
  const before = { color: mat.emissive.getHex(), k: mat.emissiveIntensity };
  run(stage, alive, (sec, k) => {
    mat.emissive.set(color);
    const fade = o.fade ? Math.max(0, 1 - sec / o.fade) : 1;
    const pulse = o.pulse ? 0.65 + 0.35 * Math.sin(sec * 2.4) : 1;
    // Fading out on close, back to the planet's own glow (none, or Earth's magma).
    mat.emissiveIntensity = peak * fade * pulse * k + before.k * (1 - k);
  }, () => {
    mat.emissive.setHex(before.color);
    mat.emissiveIntensity = before.k;
    stage.refresh();
  });
}

/** Jupiter's wandering in the Grand Tack, drawn as it goes: in to about 1.5 AU and back out. */
function jupiterPath(stage: SolarStage, alive: Alive): void {
  const n = 220;
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const year = -4.5668e9 + f * (-4.5615e9 + 4.5668e9);
    const r = drawDistance(orbitAU('jupiter', year));
    const a = f * Math.PI * 7;
    pts.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
  }
  const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pts, 3));
  const line = new Line(g, new LineBasicMaterial({ color: 0xffc58a, transparent: true, opacity: 0.85 }));
  stage.scene.add(line);
  const remove = stage.addLabel(t('Jupiter’s path (Grand Tack)'), () => new Vector3(pts[0], 0.4, pts[2]));
  run(stage, alive, (sec) => {
    g.setDrawRange(0, Math.min(n, Math.floor((sec / 5) * n)));
  }, () => {
    line.removeFromParent();
    g.dispose();
    remove();
  }, [line]);
}

/** A field of ice particles circling in Saturn's ring plane. */
function ringSwarm(stage: SolarStage, alive: Alive): void {
  const holder = new Object3D();
  holder.rotation.copy(stage.saturnRings.rotation);
  holder.rotation.x += Math.PI / 2;
  stage.groupOf('saturn').add(holder);
  const n = 1400;
  const c = cloud(n, 0xf2e8d2, 1, { additive: true });
  holder.add(c.pts);
  const rad = new Float32Array(n).map(() => 1.3 + Math.random() * 1.0);
  const ang = new Float32Array(n).map(() => Math.random() * Math.PI * 2);
  const mat = stage.saturnRings.material as MeshBasicMaterial;
  run(stage, alive, () => {
    const R = stage.radiusOf('saturn');
    (c.pts.material as PointsMaterial).size = R * 0.015;
    for (let i = 0; i < n; i++) {
      ang[i] += 0.02 / Math.pow(rad[i], 1.5);
      c.set(i, Math.cos(ang[i]) * rad[i] * R, (Math.random() - 0.5) * R * 0.01, Math.sin(ang[i]) * rad[i] * R);
    }
    c.commit();
  }, () => {
    holder.removeFromParent();
    c.dispose();
  }, [c.pts]);
  void mat;
}

/** A supernova far off, and its shock front sweeping through the cloud. */
function supernova(stage: SolarStage, alive: Alive): void {
  const at = new Vector3(-160, 40, -120);
  const star = glowAt(0xbfd8ff);
  star.position.copy(at);
  stage.scene.add(star);
  const front = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending }));
  front.position.copy(at);
  stage.scene.add(front);
  run(stage, alive, (sec) => {
    const flash = Math.max(0, 1 - sec / 2.5);
    star.scale.setScalar(20 + 120 * Math.sqrt(Math.min(1, sec / 0.6)) * (0.3 + flash));
    star.material.opacity = 0.25 + 0.75 * flash;
    const grow = (sec % 7) / 7;
    front.scale.setScalar(10 + grow * 260);
    front.material.opacity = 0.18 * (1 - grow);
  }, () => {
    star.removeFromParent();
    star.material.dispose();
    front.removeFromParent();
    front.geometry.dispose();
    front.material.dispose();
  }, [star, front]);
}

/** Specks of rock and metal condensing out of the hot gas near the young Sun. */
function condense(stage: SolarStage, alive: Alive): void {
  const n = 900;
  const c = cloud(n, 0xfff3d6, 3.2, { pixels: true });
  const born = new Float32Array(n).map(() => Math.random() * 6);
  const spots = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.random() * 3.4;
    return new Vector3(Math.cos(a) * r, (Math.random() - 0.5) * 0.25, Math.sin(a) * r);
  });
  stage.scene.add(c.pts);
  run(stage, alive, (sec) => {
    for (let i = 0; i < n; i++) {
      const on = sec > born[i];
      const p = spots[i];
      const a = sec * 0.25 / Math.sqrt(p.length());
      c.set(i, on ? p.x * Math.cos(a) - p.z * Math.sin(a) : 9999, p.y, on ? p.x * Math.sin(a) + p.z * Math.cos(a) : 9999);
    }
    c.commit();
  }, c.dispose, [c.pts]);
}

/** Highlight each orbit in turn, inner to outer (the Solar System today). */
function orbitTour(stage: SolarStage, alive: Alive): void {
  const ids = PLANETS.map((p) => p.id);
  run(stage, alive, (sec) => {
    stage.highlight(ids[Math.floor(sec / 1.1) % ids.length]);
  }, () => stage.highlight(null));
}

// ------------------------------------------------------------ the cards


export const CARD_MOMENTS: Record<string, (stage: SolarStage, alive: Alive) => void> = {
  'A cloud of gas and dust': (s, alive) => streams(s, alive, { n: 900, inner: 30, outer: 110, inward: true, color: 0x9bb4ff, speed: 0.0012, size: 3, flat: 1.6, pixels: true }),
  'The cloud collapses': (s, alive) => {
    supernova(s, alive);
    streams(s, alive, { n: 800, inner: 2, outer: 40, inward: true, color: 0xffc58a, speed: 0.004, size: 2.6, flat: 0.25, pixels: true });
  },
  'The first solids': condense,
  'A protostar at the centre': (s, alive) => sunFlare(s, alive, { jets: true }),
  'The snow line': (s, alive) => {
    ring(s, alive, drawDistance(2.7), 0xbfe6ff, t('Snow line - ice beyond, only rock inside'));
    streams(s, alive, { n: 700, inner: drawDistance(2.8), outer: drawDistance(12), color: 0xd8f1ff, speed: 0.0008, size: 2.4, flat: 0.08, pixels: true });
  },
  'Jupiter’s core forms': (s, alive) => accrete(s, alive, 'jupiter', 0xffd9a8, 500, 7),
  'Jupiter takes its gas': (s, alive) => {
    accrete(s, alive, 'jupiter', 0xffcf9a, 1100, 12);
    shell(s, alive, 'jupiter', { from: 0xffb070, to: 0xffd9a8, opacity: [0, 0.22], scale: 1.6, additive: true, pulse: 0.3 });
  },
  'Saturn forms': (s, alive) => {
    jupiterPath(s, alive);
    accrete(s, alive, 'saturn', 0xffe3b0, 800, 10);
  },
  'Mars forms': (s, alive) => accrete(s, alive, 'mars', 0xffb08a, 500, 8),
  'The gas is blown away': (s, alive) => {
    fog(s, alive, { n: 170, inner: 1.5, outer: 44, color: 0xc98a5a, seconds: 16, opacity: 0.16 });
    streams(s, alive, { n: 500, inner: 1.2, outer: 46, color: 0xffd9b0, speed: 0.0012, size: 1.8, flat: 0.12, pixels: true });
    sunFlare(s, alive, {});
  },
  'The asteroid belt': (s, alive) =>
    streams(s, alive, { n: 260, inner: drawDistance(2.6), outer: drawDistance(12), color: 0xc9b9a0, speed: 0.003, size: 3, flat: 0.1, pixels: true }),
  'The ice giants': (s, alive) => {
    accrete(s, alive, 'neptune', 0xbfe0ff, 600, 9);
    accrete(s, alive, 'uranus', 0xc8f0f0, 600, 9);
  },
  'Mercury, a planet of iron': (s, alive) => {
    strike(s, alive, 'mercury', { size: 0.6, spray: 420 });
    glowSurface(s, alive, 'mercury', 0xff6a2a, 0.5, { fade: 6 });
  },
  'Venus forms': (s, alive) => {
    accrete(s, alive, 'venus', 0xfff1d8, 600, 8);
    shell(s, alive, 'venus', { from: 0xf1e8d2, to: 0xf6efdf, opacity: [0, 0.7], scale: 1.05, seconds: 6 });
  },
  // Red-hot under the last impacts, then cooling to a blue world as the card ends.
  'Earth forms': (s, alive) => {
    for (let k = 0; k < 3; k++) strike(s, alive, 'earth', { size: 0.25, delay: k * 1.6, spray: 180 });
    run(s, alive, (sec) => {
      const t = Math.min(1, Math.max(0, (sec - 5.5) / 4));
      s.setEarthMolten(1 - t * t * (3 - 2 * t));
    }, () => s.setEarthMolten(null));
  },
  'The Sun ignites': (s, alive) => sunFlare(s, alive, { ignite: true }),
  'The Moon is born': (s) => theiaImpact(s),
  'Uranus tips over': (s, alive) => {
    s.setUranusTilt(0.3);
    strike(s, alive, 'uranus', { size: 0.45, spray: 380, color: 0x8fa6b8 });
    run(s, alive, (sec) => {
      const t = Math.min(1, Math.max(0, (sec - 1.7) / 2.6));
      const e = t * t * (3 - 2 * t);
      s.setUranusTilt(0.3 + e * ((98 * Math.PI) / 180 - 0.3));
    }, () => s.setUranusTilt(null));
  },
  'Pluto and Charon': (s) => formSatellite(s, { planet: 'pluto', satellite: 'charon', impactor: 0xb8aa98, size: 0.6, debris: 0xe6d6c2 }),
  'The Oort cloud': (s, alive) => streams(s, alive, { n: 500, inner: drawDistance(6), outer: 80, color: 0xcfe2ff, speed: 0.0025, size: 3, flat: 1.4, pixels: true }),
  'The oldest crystals': (s, alive) => {
    glowSurface(s, alive, 'earth', 0xff4a10, 0.8, { fade: 7 });
    shell(s, alive, 'earth', { from: 0xffffff, to: 0xdfe8f2, opacity: [0, 0.35], scale: 1.05, seconds: 7 });
  },
  'Mars loses its shield': (s, alive) => {
    const air = shell(s, alive, 'mars', { from: 0x7fb2ff, to: 0x7fb2ff, opacity: [0.35, 0.02], scale: 1.12, seconds: 8, additive: true });
    void air;
    streams(s, alive, { n: 500, inner: 0.1, outer: 3, color: 0x9cc8ff, speed: 0.01, size: 2.2, flat: 0.4, centre: () => s.position('mars'), pixels: true });
  },
  'The giant planets shuffle': (s, alive) => {
    streams(s, alive, { n: 700, inner: drawDistance(20), outer: drawDistance(48), color: 0xbfe0ff, speed: 0.0025, size: 2.6, flat: 0.3, pixels: true });
    streams(s, alive, { n: 300, inner: 1.5, outer: drawDistance(30), inward: true, color: 0xffe0b0, speed: 0.003, size: 2.6, flat: 0.15, pixels: true });
  },
  'The Late Heavy Bombardment': (s, alive) => bombardment(s, alive, () => !alive()),
  'Rivers on Mars': (s, alive) => shell(s, alive, 'mars', { from: 0x5c9bff, to: 0x8fc0ff, opacity: [0, 0.28], scale: 1.08, additive: true, pulse: 0.25 }),
  'Life on Earth': (s, alive) => shell(s, alive, 'earth', { from: 0x2f8f5a, to: 0x5fd08a, opacity: [0, 0.12], scale: 1.03, additive: true, pulse: 0.4 }),
  // An orange haze fades in, slowly turns to a blue sky as the oxygen builds, then settles thin.
  'The Great Oxidation Event': (s, alive) =>
    shell(s, alive, 'earth', {
      from: 0xc77a3a, to: 0x6fb2ff, opacity: [0, 0.32], scale: 1.08, additive: true, turn: [2.5, 7],
      curve: (sec) => Math.min(1, sec / 2) * (1 - 0.55 * Math.min(1, Math.max(0, (sec - 7) / 3))),
    }),
  'Snowball Earth': (s, alive) => {
    s.setEarthLook('barren');
    shell(s, alive, 'earth', { from: 0xffffff, to: 0xffffff, opacity: [0, 0.95], scale: 1.01, seconds: 5 });
    // Closing: Earth takes its white face at once, under the fading ice shell.
    run(s, alive, (_sec, k) => {
      if (k < 1) s.setEarthLook(null);
    }, () => s.setEarthLook(null));
  },
  'Venus remade': (s, alive) => glowSurface(s, alive, 'venus', 0xff5a1a, 0.7, { pulse: true }),
  'Saturn’s rings': ringSwarm,
  'The Chicxulub impact': (s) => chicxulub(s),
  'Shoemaker–Levy 9 hits Jupiter': (s) => sl9(s),
  'Pluto becomes a dwarf planet': (s, alive) => {
    const eris = new Mesh(new SphereGeometry(0.06, 16, 12), new MeshBasicMaterial({ color: 0xe9e4dc }));
    const r = drawDistance(68);
    eris.position.set(-r * 0.6, r * 0.18, r * 0.6);
    s.scene.add(eris);
    const g = glowAt(0xe9e4dc);
    g.scale.setScalar(1.6);
    g.position.copy(eris.position);
    s.scene.add(g);
    const remove = s.addLabel(t('Eris - about Pluto’s size'), () => eris.position);
    run(s, alive, (sec) => {
      g.material.opacity = 0.5 + 0.5 * Math.sin(sec * 3);
    }, () => {
      eris.removeFromParent();
      eris.geometry.dispose();
      g.removeFromParent();
      remove();
    }, [eris, g]);
  },
  'The Solar System today': orbitTour,
};


import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';

import type { SolarStage } from './stage';
import { dotTexture, glowTexture } from './textures';

/**
 * Moments the stage acts out: Theia striking Earth and the Moon gathering
 * from the debris; comet Shoemaker-Levy 9's fragments hitting Jupiter one
 * after another; the asteroid that ended the dinosaurs; and, through the
 * Late Heavy Bombardment, a stream of impacts on the inner planets. Each
 * returns false from its frame when it is done.
 */

const GLOW = glowTexture();

/**
 * A direction across the view at a body, toward the screen's left (side -1)
 * or right (1), slightly above and toward the camera: an approach is seen,
 * not hidden behind the camera or the card (which sits on the right).
 */
function across(stage: SolarStage, _at: Vector3, side = -1): Vector3 {
  stage.camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 0).multiplyScalar(side);
  const up = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 1);
  const back = new Vector3().setFromMatrixColumn(stage.camera.matrixWorld, 2);
  return right.addScaledVector(up, 0.35).addScaledVector(back, 0.2).normalize();
}
const DOT = dotTexture();

function flash(stage: SolarStage, at: () => Vector3, size: number, color = 0xffd9a0, ms = 900): void {
  const s = new Sprite(new SpriteMaterial({ map: GLOW, color, blending: AdditiveBlending, transparent: true, depthWrite: false }));
  stage.scene.add(s);
  const t0 = performance.now();
  stage.addEffect(() => {
    const t = (performance.now() - t0) / ms;
    if (t >= 1) {
      stage.scene.remove(s);
      s.material.dispose();
      return false;
    }
    s.position.copy(at());
    s.scale.setScalar(size * (0.4 + 1.6 * Math.sqrt(t)));
    s.material.opacity = 1 - t;
    return true;
  });
}

/**
 * A giant impact that makes a moon: the impactor strikes, debris spreads
 * into a ring round the planet, and the ring gathers - piece by piece - into
 * a moon that grows from a speck to its full size. Theia and Earth's Moon;
 * the collision that made Pluto's Charon.
 */
export function formSatellite(
  stage: SolarStage,
  o: { planet: 'earth' | 'pluto'; satellite: 'moon' | 'charon'; impactor: number; size: number; debris: number }
): void {
  const r = stage.radiusOf(o.planet);
  const at = () => stage.position(o.planet);
  const body = new Mesh(new SphereGeometry(r * o.size, 24, 16), new MeshStandardMaterial({ color: o.impactor, roughness: 1 }));
  stage.scene.add(body);
  stage.setSatellite(o.satellite, 0);
  const from = across(stage, at(), -1).multiplyScalar(r * 7);
  const hitDir = from.clone().normalize();
  const n = 1000;
  const ring = new Float32Array(n * 3);
  const rad = new Float32Array(n);
  const ang = new Float32Array(n);
  const lift = new Float32Array(n);
  /** When (0..1 through the gathering) each piece falls onto the new moon. */
  const joins = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    rad[i] = r * (1.5 + Math.random() * 2.4);
    ang[i] = Math.atan2(hitDir.z, hitDir.x) + (Math.random() - 0.5) * 1.2;
    lift[i] = (Math.random() - 0.5) * r * 0.35;
    joins[i] = Math.pow(Math.random(), 0.8);
  }
  const debris = new Points(
    new BufferGeometry().setAttribute('position', new BufferAttribute(ring, 3)),
    new PointsMaterial({ color: o.debris, size: r * 0.07, map: DOT, transparent: true, opacity: 0.95, blending: AdditiveBlending, depthWrite: false })
  );
  debris.visible = false;
  // Its points move every frame: bounds computed once (at the impact) would cull it as the planet moves on.
  debris.frustumCulled = false;
  stage.scene.add(debris);
  const t0 = performance.now();
  const IN = 2200; // the impactor's approach
  const SPREAD = 2600; // the debris thrown out into a ring
  const GATHER = 6500; // the ring gathering into the moon
  let hit = false;
  const ease = (t: number) => t * t * (3 - 2 * t);
  stage.addEffect(() => {
    const ms = performance.now() - t0;
    const p = at();
    if (ms < IN) {
      const t = ms / IN;
      body.position.copy(p).addScaledVector(from, 1 - t * t);
      return true;
    }
    if (!hit) {
      hit = true;
      body.removeFromParent();
      body.geometry.dispose();
      flash(stage, () => at().addScaledVector(hitDir, r), r * 9, 0xffc27a, 1400);
      debris.visible = true;
    }
    const u = ms - IN;
    // The impact melts Earth again: red-hot at once, cooling back to blue.
    if (o.planet === 'earth') {
      const heat = u < 400 ? u / 400 : u < 3400 ? 1 : Math.max(0, 1 - (u - 3400) / 3200);
      stage.setEarthMolten(heat);
    }
    const spread = ease(Math.min(1, u / SPREAD));
    const g = Math.max(0, (u - SPREAD) / GATHER);
    const moon = stage.satelliteOffset(o.satellite);
    const impact = hitDir.clone().multiplyScalar(r);
    const pos = debris.geometry.getAttribute('position') as BufferAttribute;
    let joined = 0;
    for (let i = 0; i < n; i++) {
      // The ring turns, faster close in; the debris spreads round it from the impact.
      ang[i] += (0.018 + 0.03 / (rad[i] / r)) * (0.4 + 0.6 * spread);
      const spreadAng = ang[i];
      const rx = Math.cos(spreadAng) * rad[i];
      const rz = Math.sin(spreadAng) * rad[i];
      let x = impact.x + (rx - impact.x) * spread;
      let y = impact.y + (lift[i] * (1 - g) - impact.y) * spread;
      let z = impact.z + (rz - impact.z) * spread;
      // Each piece falls onto the moon in its turn, spiralling in.
      const f = g <= 0 ? 0 : Math.min(1, Math.max(0, (g - joins[i] * 0.85) / 0.15));
      if (f >= 1) {
        joined++;
        x = y = z = 9999;
      } else if (f > 0) {
        const e = ease(f);
        x += (moon.x - x) * e;
        y += (moon.y - y) * e;
        z += (moon.z - z) * e;
      }
      pos.setXYZ(i, p.x + x, p.y + y, p.z + z);
    }
    pos.needsUpdate = true;
    // The moon grows with what has fallen onto it: a speck first, then full size.
    if (g > 0) stage.setSatellite(o.satellite, Math.max(0.08, Math.cbrt(joined / n)));
    if (g >= 1) {
      debris.removeFromParent();
      debris.geometry.dispose();
      stage.setSatellite(o.satellite, null);
      if (o.planet === 'earth') stage.setEarthMolten(null);
      return false;
    }
    return true;
  });
}

/** Theia, about Mars's size, strikes the young Earth; a ring of debris gathers into the Moon. */
export function theiaImpact(stage: SolarStage): void {
  formSatellite(stage, { planet: 'earth', satellite: 'moon', impactor: 0x8a6a52, size: 0.55, debris: 0xffb37a });
}

/** Shoemaker-Levy 9: a string of fragments, each hitting Jupiter with a flash and leaving a dark scar. */
export function sl9(stage: SolarStage): void {
  const r = stage.radiusOf('jupiter');
  const jup = () => stage.position('jupiter');
  const count = 21;
  const frags = Array.from({ length: count }, () => {
    const m = new Mesh(new SphereGeometry(r * 0.025, 8, 6), new MeshBasicMaterial({ color: 0xdfe8ff }));
    stage.scene.add(m);
    return m;
  });
  const dir = across(stage, jup(), -1);
  const t0 = performance.now();
  const STEP = 280;
  const FALL = 2200;
  const done = new Set<number>();
  stage.addEffect(() => {
    const ms = performance.now() - t0;
    const j = jup();
    frags.forEach((m, i) => {
      if (done.has(i)) return;
      const t = (ms - i * STEP) / FALL;
      const d = r * (1 + 6 * Math.max(0, 1 - Math.max(0, t)));
      m.position.copy(j).addScaledVector(dir, d).add(new Vector3(0, (i - count / 2) * r * 0.02 * (1 - Math.max(0, t)), 0));
      if (t >= 1) {
        done.add(i);
        stage.scene.remove(m);
        m.geometry.dispose();
        const hitAt = j.clone().addScaledVector(dir, r);
        flash(stage, () => hitAt.copy(jup()).addScaledVector(dir, r), r * 0.9, 0xfff0d0, 700);
        stage.scar('jupiter', dir.clone(), i);
      }
    });
    return done.size < count;
  });
}

/** The Chicxulub asteroid: a streak to Earth, a flash, and a pall of dust. */
export function chicxulub(stage: SolarStage): void {
  const r = stage.radiusOf('earth');
  const rock = new Mesh(new SphereGeometry(r * 0.06, 8, 6), new MeshBasicMaterial({ color: 0xffe2b0 }));
  stage.scene.add(rock);
  const from = across(stage, stage.position('earth'), -1).multiplyScalar(r * 7);
  const t0 = performance.now();
  stage.addEffect(() => {
    const t = (performance.now() - t0) / 1800;
    const e = stage.position('earth');
    if (t < 1) {
      rock.position.copy(e).addScaledVector(from, 1 - t);
      return true;
    }
    stage.scene.remove(rock);
    rock.geometry.dispose();
    flash(stage, () => stage.position('earth').add(from.clone().setLength(r)), r * 3, 0xffd08a, 1400);
    stage.dim('earth', 5000);
    return false;
  });
}

/**
 * The Late Heavy Bombardment: while the year is in it, impactors stream in
 * towards the inner planets and the Moon, each ending in a small flash.
 */
export function bombardment(stage: SolarStage, active: () => boolean, done: () => boolean = () => false): void {
  const targets = ['mercury', 'venus', 'earth', 'mars', 'moon'] as const;
  let next = 0;
  stage.addEffect(() => {
    if (done()) return false;
    if (!active()) return true;
    const now = performance.now();
    if (now < next) return true;
    next = now + 140 + Math.random() * 220;
    const target = targets[Math.floor(Math.random() * targets.length)];
    const r = target === 'moon' ? stage.radiusOf('earth') * 0.27 : stage.radiusOf(target);
    const at = () => stage.position(target);
    const from = across(stage, at(), Math.random() < 0.5 ? 1 : -1)
      .add(new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.8))
      .setLength(r * 10 + 0.6);
    const m = new Mesh(new SphereGeometry(Math.max(0.008, r * 0.08), 6, 4), new MeshBasicMaterial({ color: new Color().setHSL(0.1, 0.5, 0.85) }));
    stage.scene.add(m);
    const t0 = now;
    const dur = 900 + Math.random() * 600;
    stage.addEffect(() => {
      const t = (performance.now() - t0) / dur;
      if (t >= 1) {
        stage.scene.remove(m);
        m.geometry.dispose();
        flash(stage, () => at().add(from.clone().setLength(r)), r * 4, 0xffcf96, 700);
        return false;
      }
      m.position.copy(at()).addScaledVector(from, 1 - t);
      return true;
    });
    return true;
  });
}

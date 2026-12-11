import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  BoxGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
} from 'three';

import { lonLatToVec3 } from './globe';
import { craftName } from './orbits';
import { englishText, type TourStop } from './tour';

/**
 * Journeys to the Moon. Open a card about an Apollo mission (or Artemis,
 * Chang'e, Chandrayaan) and its spacecraft lifts off from the Earth, flies an
 * arc to the Moon - leaving a faint trail - and orbits it, passing behind. On
 * a landing mission the Lunar Module separates and sets down on the surface.
 * Leave the card and the ship flies home; the Moon waits until it is back.
 *
 * The models follow the real craft, built in metres and scaled to the scene:
 * the Apollo Command Module (silver cone, brown heat shield), the Service
 * Module (white, radiator bands, four RCS thruster quads, the SPS engine bell,
 * the four-dish high-gain antenna), and the Lunar Module (gold-foil descent
 * stage on four legs, angular grey ascent stage), docked nose to nose as they
 * flew to the Moon. Orion (Artemis) has its four solar wings. Sizes are drawn
 * for the eye, not to scale - at true scale a spacecraft beside the Moon would
 * be far smaller than a pixel.
 */

const OUT_S = 5.5;
const BACK_S = 4.5;
const ORBIT_SPEED = 0.55; // radians per second
const LAND_AFTER_S = 1.2;
const LAND_S = 2.6;
/** Spacecraft drawn at about this share of the screen's height. */
const SCREEN_SIZE = 0.06;
/** Models are built in metres; a ~20 m Apollo stack becomes ~1 unit. */
const METRES = 1 / 20;

// ------------------------------------------------------------- materials

const std = (color: string, metalness: number, roughness: number, extra: object = {}) =>
  new MeshStandardMaterial({ color, metalness, roughness, ...extra });
const M = {
  cm: std('#cfd4da', 0.9, 0.22), // aluminised Mylar over the Command Module
  shield: std('#5a3d2a', 0.2, 0.8), // ablative heat shield
  sm: std('#e8e6df', 0.35, 0.45), // Service Module white
  radiator: std('#9aa0a6', 0.6, 0.35),
  engine: std('#3d3b39', 0.7, 0.45),
  dark: std('#1c1d20', 0.4, 0.6),
  gold: std('#c99a2e', 0.75, 0.5, { emissive: '#2a1a00' }), // Kapton foil
  ascent: std('#a8abaf', 0.55, 0.5),
  window: std('#0b0d12', 0.9, 0.15),
  panel: std('#1f3c78', 0.35, 0.4, { emissive: '#08142e', side: DoubleSide }),
};

const along = (geo: BufferGeometry) => geo.rotateX(Math.PI / 2); // a cylinder's axis Y -> Z
function mesh(geo: BufferGeometry, mat: MeshStandardMaterial, z = 0, x = 0, y = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** The Apollo Command and Service Module, nose (+Z) forward, in metres. */
function apolloCSM(): Group {
  const g = new Group();
  // Command Module: 3.9 m across, 3.2 m tall, heat shield at its base.
  g.add(mesh(along(new ConeGeometry(1.96, 3.2, 40)), M.cm, 1.6));
  g.add(mesh(along(new CylinderGeometry(1.98, 1.98, 0.18, 40)), M.shield, 0.05));
  g.add(mesh(along(new CylinderGeometry(0.42, 0.42, 0.5, 20)), M.cm, 3.35)); // docking probe housing
  // Service Module: 7.5 m long cylinder with radiator bands.
  g.add(mesh(along(new CylinderGeometry(1.96, 1.96, 7.4, 40)), M.sm, -3.7));
  for (const z of [-1.4, -5.6]) g.add(mesh(along(new CylinderGeometry(1.975, 1.975, 1.1, 40)), M.radiator, z));
  // Four RCS thruster quads.
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const quad = mesh(new BoxGeometry(0.5, 0.5, 0.7), M.radiator, -1.0, Math.cos(a) * 2.12, Math.sin(a) * 2.12);
    quad.rotation.z = a;
    g.add(quad);
  }
  // SPS engine bell, flaring aft.
  g.add(mesh(along(new CylinderGeometry(0.5, 1.25, 2.9, 32, 1, true)), M.engine, -8.85));
  g.add(mesh(along(new CylinderGeometry(0.55, 0.55, 0.4, 24)), M.dark, -7.55));
  // High-gain antenna: a boom off the aft end with four dishes.
  const boom = mesh(new CylinderGeometry(0.06, 0.06, 2.6, 8), M.radiator, -7.1, 0, -3.1);
  g.add(boom);
  for (const [x, y] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
    const dish = mesh(new CylinderGeometry(0.42, 0.05, 0.18, 20), M.cm, -7.1, x, -4.6 + y * 0.6);
    g.add(dish);
  }
  return g;
}

/** The Lunar Module, up = +Y, origin at the centre of the descent stage, in metres. */
function lunarModule(): Group {
  const g = new Group();
  // Descent stage: an octagonal box in gold foil, 4.2 m across.
  const descent = new Group();
  descent.add(mesh(new CylinderGeometry(2.1, 2.1, 1.7, 8), M.gold));
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    // Each leg runs from the stage's corner out and down to its footpad.
    const top = new Vector3(Math.cos(a) * 1.9, -0.3, Math.sin(a) * 1.9);
    const foot = new Vector3(Math.cos(a) * 3.5, -2.65, Math.sin(a) * 3.5);
    const dir = foot.clone().sub(top);
    const leg = new Mesh(new CylinderGeometry(0.08, 0.08, dir.length(), 8), M.gold);
    leg.position.copy(top).add(foot).multiplyScalar(0.5);
    leg.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
    descent.add(leg);
    const pad = new Mesh(new CylinderGeometry(0.45, 0.45, 0.08, 16), M.radiator);
    pad.position.copy(foot);
    descent.add(pad);
  }
  g.add(descent);
  // Ascent stage: the angular crew cabin, with its two triangular windows and docking tunnel.
  const ascent = new Group();
  ascent.add(mesh(new BoxGeometry(2.8, 2.3, 2.4), M.ascent, 0, 0, 2.0));
  ascent.add(mesh(new BoxGeometry(2.2, 0.9, 1.0), M.dark, 1.1, 0, 1.4));
  for (const x of [-0.55, 0.55]) ascent.add(mesh(new BoxGeometry(0.5, 0.45, 0.05), M.window, 1.23, x, 2.55));
  ascent.add(mesh(new CylinderGeometry(0.42, 0.42, 0.55, 16), M.ascent, 0, 0, 3.45));
  const dish = mesh(new SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.cm, -0.9, 1.2, 3.3);
  ascent.add(dish);
  g.add(ascent);
  g.userData.ascent = ascent;
  return g;
}

/** Orion (Artemis): the capsule, its service module and four solar wings. */
function orion(): Group {
  const g = new Group();
  g.add(mesh(along(new ConeGeometry(2.5, 3.3, 40)), M.cm, 1.65));
  g.add(mesh(along(new CylinderGeometry(2.52, 2.52, 0.2, 40)), M.shield, 0.05));
  g.add(mesh(along(new CylinderGeometry(2.0, 2.0, 4.0, 40)), M.sm, -2.0));
  g.add(mesh(along(new CylinderGeometry(0.5, 1.0, 1.6, 24, 1, true)), M.engine, -4.8));
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const wing = mesh(new BoxGeometry(7.0, 0.05, 2.0), M.panel, -2.6, Math.cos(a) * 5.6, Math.sin(a) * 5.6);
    wing.rotation.z = a;
    g.add(wing);
  }
  return g;
}

/** A robotic lander (Chang'e, Chandrayaan): a foil box on four legs with a solar panel. */
function probe(): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(2.2, 1.4, 2.2), M.gold));
  g.add(mesh(new BoxGeometry(2.4, 0.06, 1.6), M.panel, 0, 0, 1.1));
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    g.add(mesh(new CylinderGeometry(0.06, 0.06, 1.6, 8), M.radiator, Math.sin(a) * 1.4, Math.cos(a) * 1.4, -1.0));
    g.add(mesh(new CircleGeometry(0.3, 12).rotateX(-Math.PI / 2), M.radiator, Math.sin(a) * 1.6, Math.cos(a) * 1.6, -1.78));
  }
  return g;
}

/** The Apollo CSM on its own, about 1 unit long: for Apollo seen in Earth orbit (Apollo–Soyuz). */
export function apolloModel(): Group {
  const g = new Group();
  const csm = apolloCSM();
  csm.scale.setScalar(METRES * 1.6);
  g.add(csm);
  return g;
}

// ------------------------------------------------------------- missions

export interface MissionSpec {
  label: string;
  craft: 'apollo' | 'orion' | 'probe';
  /** The Lunar Module (or the probe itself) sets down on the Moon. */
  lands: boolean;
  /** Where it leaves from and comes home to: the card's place (Kennedy Space Center for Apollo). */
  site: [number, number];
}

const MOON_WORDS = /\b(moon|lunar|artemis|chang[’']?e|chandrayaan)\b/i;

/** The Moon journey a card describes, if any. */
export function lunarMission(stop: TourStop): MissionSpec | null {
  const text = englishText(stop);
  if (!MOON_WORDS.test(text)) return null;
  const landed = /\b(lands?|landed|landing|touched down|set down|surface|walked|Eagle)\b/i.test(text);
  const failed = /\b(abort|explosion|exploded|abandon)/i.test(text);
  const apollo = text.match(/\bapollo\s+(\d+)\b/i);
  const site: [number, number] = [stop.lon, stop.lat];
  if (apollo && apollo[1] !== '1') return { label: `Apollo ${apollo[1]}`, craft: 'apollo', lands: landed && !failed, site };
  if (/\bartemis\b/i.test(text)) return { label: 'Orion · Artemis I', craft: 'orion', lands: false, site };
  if (/\bchang[’']?e\b/i.test(text)) return { label: 'Chang’e 4', craft: 'probe', lands: true, site };
  if (/\bchandrayaan\b/i.test(text)) return { label: 'Chandrayaan-3', craft: 'probe', lands: true, site };
  return null;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const bezier = (a: Vector3, b: Vector3, c: Vector3, t: number, out: Vector3) =>
  out.set(0, 0, 0).addScaledVector(a, (1 - t) ** 2).addScaledVector(b, 2 * (1 - t) * t).addScaledVector(c, t * t);
const TRAIL_POINTS = 72;
const UP = new Vector3(0, 1, 0);

export class LunarFlight {
  phase: 'idle' | 'out' | 'orbit' | 'back' = 'idle';
  private spec: MissionSpec | null = null;
  private ship: Group | null = null;
  private lm: Group | null = null;
  t = 0;
  private orbitA = 0;
  private inOrbit = 0;
  private landT = 0;
  private readonly from = new Vector3();
  private readonly landFrom = new Vector3();
  private readonly trail: Line;
  private readonly trailPos = new Float32Array(TRAIL_POINTS * 3);
  private readonly label: HTMLElement;
  private readonly v = { a: new Vector3(), b: new Vector3(), c: new Vector3(), p: new Vector3(), q: new Vector3(), r: new Vector3(), u: new Vector3(), f: new Vector3() };

  constructor(
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    labelHost: HTMLElement
  ) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.trailPos, 3));
    this.trail = new Line(geo, new LineBasicMaterial({ color: '#a9c8ff', transparent: true, opacity: 0.55, depthWrite: false }));
    this.trail.frustumCulled = false;
    this.trail.visible = false;
    scene.add(this.trail);
    this.label = document.createElement('div');
    this.label.className = 'space-label';
    this.label.hidden = true;
    labelHost.append(this.label);
  }

  /** While a ship is out (or coming home), the Moon stays in view. */
  get holdsMoon(): boolean {
    return this.phase !== 'idle';
  }

  get label_(): string | null {
    return this.spec?.label ?? null;
  }

  /** Launch for a card: from the Earth, to the Moon. */
  launch(spec: MissionSpec): void {
    if (this.spec?.label === spec.label && this.phase !== 'back' && this.phase !== 'idle') return;
    this.clear();
    this.spec = spec;
    // The ship is sized to the screen each frame; inside it, metres -> ~1 unit.
    const ship = new Group();
    const inner = new Group();
    inner.scale.setScalar(METRES);
    ship.add(inner);
    if (spec.craft === 'apollo') {
      inner.add(apolloCSM());
      if (spec.lands) {
        // Docked nose to nose, as they flew: the LM's top faces the CM's nose.
        const lm = lunarModule();
        lm.rotation.x = -Math.PI / 2;
        lm.position.z = 7.05;
        inner.add(lm);
        this.lm = lm;
      }
    } else if (spec.craft === 'orion') inner.add(orion());
    else inner.add(probe());
    this.scene.add(ship);
    this.ship = ship;
    this.phase = 'out';
    this.t = 0;
    this.inOrbit = 0;
    this.landT = 0;
    this.label.textContent = craftName(spec.label);
    this.label.hidden = false;
    this.trail.visible = true;
  }

  /** The card closed: fly home. (A robotic lander stays; it simply leaves the view.) */
  recall(): void {
    if (!this.ship || this.phase === 'back' || this.phase === 'idle') return;
    if (this.spec?.craft === 'probe') return this.clear();
    this.phase = 'back';
    this.t = 0;
    this.from.copy(this.ship.position);
    // The ascent stage rejoins the ship; the descent stage stays on the Moon.
    if (this.lm && this.lm.parent === this.scene) (this.lm.userData.ascent as Object3D).visible = false;
  }

  private clear(): void {
    if (this.ship) this.scene.remove(this.ship);
    if (this.lm && this.lm.parent === this.scene) this.scene.remove(this.lm);
    this.ship = null;
    this.lm = null;
    this.spec = null;
    this.phase = 'idle';
    this.trail.visible = false;
    this.label.hidden = true;
  }

  /**
   * Where it leaves from and comes home to: the card's real place (Kennedy
   * Space Center) when that side of the Earth faces the camera, else the
   * point of the Earth facing the camera - so the journey crosses the screen.
   */
  private earthPoint(_moon: Vector3, out: Vector3): Vector3 {
    const toCam = this.v.u.copy(this.camera.position).normalize();
    if (this.spec) {
      const site = lonLatToVec3(this.spec.site[0], this.spec.site[1], 1);
      if (site.dot(toCam) > 0.25) return out.copy(site).multiplyScalar(1.03);
    }
    return out.copy(toCam).multiplyScalar(1.03);
  }

  /** The same apparent size on screen wherever it is (`base`: the model's own scale). */
  private fit(obj: Object3D, base = 1): void {
    const d = obj.position.distanceTo(this.camera.position);
    obj.scale.setScalar(d * Math.tan((this.camera.fov * Math.PI) / 360) * SCREEN_SIZE * base);
  }

  /** The spot the camera sees on the Moon's face, a little above centre. */
  private landingSite(moon: Mesh, out: Vector3): Vector3 {
    const r = (moon.geometry as SphereGeometry).parameters.radius * moon.scale.x;
    const toCam = this.v.f.copy(this.camera.position).sub(moon.position).normalize();
    const up = this.v.u.setFromMatrixColumn(this.camera.matrixWorld, 1);
    return out.copy(toCam).addScaledVector(up, 0.45).normalize().multiplyScalar(r).add(moon.position);
  }

  update(dt: number, moon: Mesh, w: number, h: number): void {
    if (!this.ship || !this.spec) return;
    const { a, b, c, p, q, r, u } = this.v;
    const moonR = (moon.geometry as SphereGeometry).parameters.radius * moon.scale.x;
    const orbitR = moonR * 1.55;
    const up = u.setFromMatrixColumn(this.camera.matrixWorld, 1).clone();
    const right = r.setFromMatrixColumn(this.camera.matrixWorld, 0).clone();
    const toCam = q.copy(this.camera.position).sub(moon.position).normalize().clone();
    const orbitAt = (angle: number, out: Vector3) =>
      out
        .copy(moon.position)
        .addScaledVector(right, Math.cos(angle) * orbitR)
        .addScaledVector(up, Math.sin(angle) * orbitR * 0.35)
        .addScaledVector(toCam, Math.sin(angle) * orbitR * 0.9);

    let path: [Vector3, Vector3, Vector3] | null = null;
    if (this.phase === 'out') {
      this.t = Math.min(1, this.t + dt / OUT_S);
      this.earthPoint(moon.position, a);
      // Arrive on the orbit at its near-left point, coming in from the Earth's side.
      this.orbitA = Math.PI;
      orbitAt(this.orbitA, c);
      b.copy(a).add(c).multiplyScalar(0.5).addScaledVector(up, a.distanceTo(c) * 0.32);
      path = [a, b, c];
      const e = ease(this.t);
      bezier(a, b, c, e, this.ship.position);
      bezier(a, b, c, Math.min(1, e + 0.02), p);
      if (this.t >= 1) this.phase = 'orbit';
    } else if (this.phase === 'orbit' && this.spec.craft === 'probe' && this.spec.lands && this.inOrbit > LAND_AFTER_S) {
      // A robotic lander comes down itself, and stays.
      this.inOrbit += dt;
      if (this.landT === 0) this.landFrom.copy(this.ship.position);
      this.landT = Math.min(1, this.landT + dt / LAND_S);
      this.landingSite(moon, c);
      this.ship.position.lerpVectors(this.landFrom, c, ease(this.landT));
      const normal = a.copy(c).sub(moon.position).normalize();
      this.ship.quaternion.slerp(new Quaternion().setFromUnitVectors(UP, normal), Math.min(1, dt * 4));
      this.fit(this.ship);
      p.copy(this.ship.position).project(this.camera);
      this.label.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h + 24}px) translate(-50%, 0)`;
      return;
    } else if (this.phase === 'orbit') {
      this.inOrbit += dt;
      this.orbitA += dt * ORBIT_SPEED;
      orbitAt(this.orbitA, this.ship.position);
      orbitAt(this.orbitA + 0.05, p);
      // A landing mission sends the LM down after a moment in orbit.
      if (this.lm && this.inOrbit > LAND_AFTER_S && this.landT < 1) {
        if (this.lm.parent !== this.scene) {
          this.scene.attach(this.lm);
          this.landFrom.copy(this.lm.position);
        }
        this.landT = Math.min(1, this.landT + dt / LAND_S);
        this.landingSite(moon, c);
        this.lm.position.lerpVectors(this.landFrom, c, ease(this.landT));
        const normal = a.copy(c).sub(moon.position).normalize();
        this.lm.quaternion.slerp(new Quaternion().setFromUnitVectors(UP, normal), Math.min(1, dt * 4));
      } else if (this.lm && this.lm.parent === this.scene) {
        // Stay on the surface as the Moon moves.
        this.landingSite(moon, this.lm.position);
      }
    } else if (this.phase === 'back') {
      this.t = Math.min(1, this.t + dt / BACK_S);
      this.earthPoint(moon.position, c);
      b.copy(this.from).add(c).multiplyScalar(0.5).addScaledVector(up, -this.from.distanceTo(c) * 0.22);
      path = [this.from, b, c];
      const e = ease(this.t);
      bezier(this.from, b, c, e, this.ship.position);
      bezier(this.from, b, c, Math.min(1, e + 0.02), p);
      if (this.lm && this.lm.parent === this.scene) this.landingSite(moon, this.lm.position);
      if (this.t >= 1) {
        this.clear();
        return;
      }
    }

    // Point the nose along the way it is going.
    if (p.distanceToSquared(this.ship.position) > 1e-10) this.ship.lookAt(p);
    this.fit(this.ship);
    if (this.lm && this.lm.parent === this.scene) this.fit(this.lm, METRES);

    // The trail: the path so far.
    if (path) {
      const upto = this.phase === 'out' || this.phase === 'back' ? ease(this.t) : 1;
      for (let k = 0; k < TRAIL_POINTS; k++) {
        bezier(path[0], path[1], path[2], (k / (TRAIL_POINTS - 1)) * upto, p);
        this.trailPos.set([p.x, p.y, p.z], k * 3);
      }
      this.trail.geometry.attributes.position.needsUpdate = true;
    }

    // Label under the ship.
    p.copy(this.ship.position).project(this.camera);
    this.label.hidden = p.z > 1;
    this.label.style.transform = `translate(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h + 24}px) translate(-50%, 0)`;
  }
}

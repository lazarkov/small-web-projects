import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  BoxGeometry,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

import { lonLatToVec3 } from './globe';
import { t } from './i18n';
import { englishText, type TourStop } from './tour';

/**
 * A craft's or world's name as shown on its label. The English names stay the
 * labels' identity (matched against cards and each other); only the shown
 * text is translated.
 */
export function craftName(label: string): string {
  const apollo = label.match(/^Apollo (\d+)$/);
  if (apollo) return t('Apollo {n}', { n: apollo[1] });
  const names: Record<string, () => string> = {
    'The Moon': () => t('The Moon'),
    Mars: () => t('Mars'),
    'Apollo–Soyuz': () => t('Apollo–Soyuz'),
    Apollo: () => t('Apollo'),
    'International Space Station': () => t('International Space Station'),
    Skylab: () => t('Skylab'),
    Mir: () => t('Mir'),
    Tiangong: () => t('Tiangong'),
    'Hubble Space Telescope': () => t('Hubble Space Telescope'),
    'James Webb Space Telescope': () => t('James Webb Space Telescope'),
    'Sputnik 1': () => t('Sputnik 1'),
    'Explorer 1': () => t('Explorer 1'),
    Telstar: () => t('Telstar'),
    'Voyager 1': () => t('Voyager 1'),
    'Vostok 1': () => t('Vostok 1'),
    'Vostok 6': () => t('Vostok 6'),
    'Friendship 7': () => t('Friendship 7'),
    'Freedom 7': () => t('Freedom 7'),
    'Shenzhou 5': () => t('Shenzhou 5'),
    'Crew Dragon': () => t('Crew Dragon'),
    Soyuz: () => t('Soyuz'),
    'Space Shuttle': () => t('Space Shuttle'),
    Satellite: () => t('Satellite'),
    'Orion · Artemis I': () => t('Orion · Artemis I'),
    'Chang’e 4': () => t('Chang’e 4'),
    'Chandrayaan-3': () => t('Chandrayaan-3'),
  };
  return names[label]?.() ?? label;
}

/**
 * Flights around the Earth. Open a card about Gagarin, Tereshkova, Glenn,
 * Sputnik and the like, and the craft launches from the card's real site
 * (Baikonur, Cape Canaveral, Jiuquan), climbs into orbit and circles the
 * globe - passing behind it - with its orbit drawn faintly. Leave the card and
 * it fires its retro-rocket and comes down at the real landing site: Vostok
 * sheds its instrument module and the sphere floats down on its parachute
 * near Saratov; Mercury and Dragon splash down; Sputnik and Explorer burn up.
 * Freedom 7, Shepard's 15-minute hop, flies its suborbital arc instead.
 *
 * Models are built in metres from the real craft and drawn small - about 2%
 * of the screen - since at true scale they would be far below a pixel.
 */

const ORBIT_R = 1.13; // drawn; real low orbits are ~1.03-1.05 Earth radii
const ASCENT = 0.9; // radians of the orbit spent climbing
const ORBIT_S = 16; // seconds per drawn orbit
const DEORBIT_S = 4.5;
const SUBORBITAL_S = 6;
const SCREEN_SIZE = 0.04;
const METRES = 1 / 5; // a ~5 m capsule becomes ~1 unit

// ------------------------------------------------------------- materials

const std = (color: string, metalness: number, roughness: number, extra: object = {}) =>
  new MeshStandardMaterial({ color, metalness, roughness, ...extra });
const M = {
  silver: std('#cdd1d6', 0.85, 0.25),
  sphere: std('#b9b6ac', 0.45, 0.55), // Vostok's thermal coating
  dark: std('#1e2023', 0.5, 0.6),
  mercury: std('#26282c', 0.6, 0.45), // Mercury's black shingles
  shield: std('#5a3d2a', 0.2, 0.8),
  white: std('#ecebe6', 0.25, 0.5),
  green: std('#7d8a6c', 0.3, 0.6), // Soyuz thermal blanket
  bottle: std('#c7ccd2', 0.8, 0.3),
  panel: std('#1f3c78', 0.35, 0.4, { emissive: '#08142e', side: DoubleSide }),
  chute: std('#f2f0ea', 0.0, 0.9, { side: DoubleSide }),
  chuteBand: std('#e2552d', 0.0, 0.9, { side: DoubleSide }),
};
const along = (geo: BufferGeometry) => geo.rotateX(Math.PI / 2); // axis Y -> Z (nose +Z)
function at(geo: BufferGeometry, mat: MeshStandardMaterial, z = 0, x = 0, y = 0): Mesh {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** Vostok: the 2.3 m descent sphere on its double-cone instrument module. */
function vostok(): Group {
  const g = new Group();
  const descent = new Group();
  descent.add(at(new SphereGeometry(1.15, 32, 24), M.sphere, 0.9));
  for (const [x, y] of [[0.75, 0.6], [-0.8, 0.4], [0.1, -0.95]]) {
    const hatch = at(new CylinderGeometry(0.32, 0.32, 0.05, 20), M.dark, 0.9 + 0.55, x * 0.9, y * 0.9);
    hatch.lookAt(x * 4, y * 4, 6);
    hatch.rotateX(Math.PI / 2);
    descent.add(hatch);
  }
  // Whip antennas: two long from the top, short ones around.
  for (const a of [0.4, -0.4]) {
    const w = at(new CylinderGeometry(0.02, 0.02, 2.4, 6), M.silver, 2.9, a, 0.3);
    w.rotation.x = Math.PI / 2 - 0.35;
    descent.add(w);
  }
  g.add(descent);
  const service = new Group();
  // Instrument module: two cones base to base, 2.25 m long.
  // Narrow at the sphere, widest in the middle, narrow again at the back.
  service.add(at(along(new ConeGeometry(1.2, 1.1, 32)), M.silver, -0.75));
  service.add(at(along(new ConeGeometry(1.2, 1.15, 32)).rotateX(Math.PI), M.silver, -1.88));
  // The ring of gas bottles round the joint.
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    service.add(at(new SphereGeometry(0.2, 12, 8), M.bottle, -0.2, Math.cos(a) * 1.0, Math.sin(a) * 1.0));
  }
  service.add(at(along(new CylinderGeometry(0.15, 0.32, 0.5, 16, 1, true)), M.dark, -2.65)); // retro-rocket nozzle
  g.add(service);
  g.userData = { descent, service };
  return g;
}

/** Mercury: the black bell-shaped capsule with its neck, antenna canister and retro-pack. */
function mercury(): Group {
  const g = new Group();
  const descent = new Group();
  descent.add(at(along(new CylinderGeometry(0.4, 0.95, 2.0, 32)), M.mercury, 1.0));
  descent.add(at(along(new CylinderGeometry(0.4, 0.4, 0.55, 24)), M.mercury, 2.27));
  descent.add(at(along(new CylinderGeometry(0.28, 0.32, 0.6, 20)), M.silver, 2.85)); // antenna canister
  descent.add(at(along(new CylinderGeometry(0.97, 0.97, 0.1, 32)), M.shield, -0.02));
  g.add(descent);
  const service = new Group();
  service.add(at(along(new CylinderGeometry(0.35, 0.35, 0.3, 16)), M.silver, -0.25)); // retro-pack
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const strap = at(new BoxGeometry(0.05, 0.05, 0.9), M.silver, -0.2, Math.cos(a) * 0.6, Math.sin(a) * 0.6);
    service.add(strap);
  }
  g.add(service);
  g.userData = { descent, service };
  return g;
}

/** Soyuz (and Shenzhou): orbital module, bell descent module, service module with wings. */
function soyuz(white = false): Group {
  const g = new Group();
  const skin = white ? M.white : M.green;
  const descent = new Group();
  descent.add(at(along(new CylinderGeometry(0.75, 1.1, 2.1, 32)), skin, 0.0));
  descent.add(at(new SphereGeometry(1.1, 28, 20), skin, 2.1)); // orbital module
  g.add(descent);
  const service = new Group();
  service.add(at(along(new CylinderGeometry(1.36, 1.36, 2.3, 32)), skin, -2.2));
  for (const s of [-1, 1]) service.add(at(new BoxGeometry(4.2, 0.04, 1.4), M.panel, -2.4, s * 3.4));
  g.add(service);
  g.userData = { descent, service };
  return g;
}

/** Crew Dragon: the white capsule on its trunk. */
function dragon(): Group {
  const g = new Group();
  const descent = new Group();
  descent.add(at(along(new CylinderGeometry(1.0, 1.85, 2.6, 36)), M.white, 1.3));
  descent.add(at(new SphereGeometry(1.0, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), M.white, 2.6));
  descent.add(at(along(new CylinderGeometry(1.86, 1.86, 0.12, 36)), M.dark, 0));
  g.add(descent);
  const service = new Group();
  service.add(at(along(new CylinderGeometry(1.85, 1.85, 2.8, 36)), M.white, -1.45));
  service.add(at(along(new CylinderGeometry(1.86, 1.86, 1.2, 36)), M.panel, -1.9));
  g.add(service);
  g.userData = { descent, service };
  return g;
}

/** Sputnik 1: a 58 cm polished sphere with four antennas swept back. */
function sputnik(): Group {
  const g = new Group();
  const body = new Group();
  body.add(at(new SphereGeometry(0.29, 24, 16), M.silver));
  for (const [x, y] of [[0.12, 0.12], [-0.12, 0.12], [0.12, -0.12], [-0.12, -0.12]]) {
    const len = x > 0 ? 2.4 : 2.9;
    const ant = at(new CylinderGeometry(0.008, 0.008, len, 4), M.silver, -len / 2, x + x * 0.6, y + y * 0.6);
    ant.rotation.x = Math.PI / 2;
    ant.rotation.y = x * 1.6;
    ant.rotation.z = y * 1.6;
    body.add(ant);
  }
  g.add(body);
  g.userData = { descent: body, service: new Group() };
  return g;
}

/** Explorer 1: a slim 2 m satellite on its last rocket stage, with whip antennas. */
function explorer(): Group {
  const g = new Group();
  const body = new Group();
  body.add(at(along(new CylinderGeometry(0.08, 0.08, 2.0, 16)), M.silver));
  body.add(at(along(new ConeGeometry(0.08, 0.35, 16)), M.silver, 1.17));
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const w = at(new CylinderGeometry(0.006, 0.006, 0.6, 4), M.silver, -0.2, Math.cos(a) * 0.3, Math.sin(a) * 0.3);
    w.rotation.z = a + Math.PI / 2;
    body.add(w);
  }
  g.add(body);
  g.userData = { descent: body, service: new Group() };
  return g;
}

function parachute(): Group {
  const g = new Group();
  const canopy = new Mesh(new SphereGeometry(3.2, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), M.chute);
  canopy.position.y = 6;
  g.add(canopy);
  g.add(at(new TorusGeometry(2.6, 0.18, 6, 24).rotateX(Math.PI / 2), M.chuteBand, 0, 0, 6.6));
  return g;
}

// ------------------------------------------------------------- missions

export interface OrbitSpec {
  label: string;
  model: () => Group;
  kind: 'orbit' | 'suborbital';
  /** Landing site [lon, lat]; null = it burned up in the atmosphere. */
  lands: [number, number] | null;
  /** Launch site: the card's place. */
  site: [number, number];
  /** Degrees from north the rocket flew toward. */
  azimuth: number;
}

const MISSIONS: { test: RegExp; label: string; model: () => Group; kind?: 'suborbital'; lands: [number, number] | null; azimuth: number }[] = [
  { test: /\bsputnik\b/i, label: 'Sputnik 1', model: sputnik, lands: null, azimuth: 25 },
  { test: /\bexplorer 1\b/i, label: 'Explorer 1', model: explorer, lands: null, azimuth: 120 },
  { test: /\bvostok 6\b|\btereshkova\b/i, label: 'Vostok 6', model: vostok, lands: [80.47, 53.27], azimuth: 25 },
  { test: /\bvostok\b|\bgagarin\b/i, label: 'Vostok 1', model: vostok, lands: [45.99, 51.27], azimuth: 25 },
  { test: /\bfreedom 7\b|\bshepard\b/i, label: 'Freedom 7', model: mercury, kind: 'suborbital', lands: [-75.88, 27.23], azimuth: 105 },
  { test: /\bfriendship 7\b|\bglenn\b/i, label: 'Friendship 7', model: mercury, lands: [-68.68, 21.43], azimuth: 77 },
  { test: /\bshenzhou\b|\byang liwei\b/i, label: 'Shenzhou 5', model: () => soyuz(true), lands: [111.4, 42.2], azimuth: 50 },
  { test: /\bcrew dragon\b|\bdemo-2\b/i, label: 'Crew Dragon', model: dragon, lands: [-87.5, 29.8], azimuth: 45 },
];

/** The flight around the Earth a card describes, if any (not when it is about the Moon). */
export function orbitalMission(stop: TourStop): OrbitSpec | null {
  // The title first: Shepard's story mentions Gagarin, but the card is about Freedom 7.
  for (const text of [stop.en ?? stop.title, englishText(stop)]) {
    const m = MISSIONS.find((x) => x.test.test(text));
    if (m) return { label: m.label, model: m.model, kind: m.kind ?? 'orbit', lands: m.lands, site: [stop.lon, stop.lat], azimuth: m.azimuth };
  }
  return null;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const UP = new Vector3(0, 1, 0);
const RING = 128;

export class OrbitFlight {
  phase: 'idle' | 'up' | 'down' | 'landed' = 'idle';
  t = 0;
  private spec: OrbitSpec | null = null;
  private ship: Group | null = null;
  private chute: Group | null = null;
  private theta = 0;
  private downFrom = 0;
  private downSpan = 1;
  private readonly L = new Vector3();
  private readonly D = new Vector3();
  private readonly land = new Vector3();
  private readonly ring: Line;
  private readonly ringPos = new Float32Array(RING * 3);
  private readonly label: HTMLElement;
  private readonly p = new Vector3();
  private readonly q = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly camera: PerspectiveCamera,
    labelHost: HTMLElement
  ) {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(this.ringPos, 3));
    this.ring = new Line(geo, new LineBasicMaterial({ color: '#a9c8ff', transparent: true, opacity: 0.32, depthWrite: false }));
    this.ring.frustumCulled = false;
    this.ring.visible = false;
    scene.add(this.ring);
    this.label = document.createElement('div');
    this.label.className = 'space-label';
    this.label.hidden = true;
    labelHost.append(this.label);
  }

  get flying(): string | null {
    return this.phase === 'idle' ? null : (this.spec?.label ?? null);
  }

  launch(spec: OrbitSpec): void {
    if (this.spec?.label === spec.label && (this.phase === 'up' || this.phase === 'landed')) return;
    this.clear();
    this.spec = spec;
    const ship = new Group();
    const inner = spec.model();
    inner.scale.setScalar(METRES);
    ship.add(inner);
    this.scene.add(ship);
    this.ship = ship;
    // The orbit's plane: through the launch site, heading out on the launch azimuth.
    this.L.copy(lonLatToVec3(spec.site[0], spec.site[1], 1)).normalize();
    const north = new Vector3(0, 1, 0).sub(this.p.copy(this.L).multiplyScalar(this.L.y)).normalize();
    const east = new Vector3().crossVectors(north, this.L).normalize();
    const az = (spec.azimuth * Math.PI) / 180;
    this.D.copy(north).multiplyScalar(Math.cos(az)).addScaledVector(east, Math.sin(az)).normalize();
    if (spec.lands) this.land.copy(lonLatToVec3(spec.lands[0], spec.lands[1], 1)).normalize();
    this.theta = 0;
    this.t = 0;
    this.phase = 'up';
    this.label.textContent = craftName(spec.label);
    this.label.hidden = false;
    if (spec.kind === 'orbit') this.drawRing();
  }

  /** The card closed: come home (or burn up). */
  recall(): void {
    if (!this.ship || !this.spec) return;
    if (this.phase === 'landed' || this.spec.kind === 'suborbital' || !this.spec.lands) return this.burnOrClear();
    if (this.phase !== 'up') return;
    this.phase = 'down';
    this.t = 0;
    this.downFrom = this.theta;
    // Fly on, forward along the orbit, to the landing site's place on it.
    const along = Math.atan2(this.land.dot(this.D), this.land.dot(this.L));
    let span = along - (this.theta % (Math.PI * 2));
    while (span < 0.7) span += Math.PI * 2;
    this.downSpan = span;
    // Vostok and the others drop their service module before re-entry.
    const service = (this.ship.children[0].userData as { service?: Group }).service;
    if (service) service.visible = false;
  }

  private burnOrClear(): void {
    // Sputnik and Explorer burned up as their orbits decayed; landed craft simply leave the view.
    this.clear();
  }

  private clear(): void {
    if (this.ship) this.scene.remove(this.ship);
    this.ship = null;
    this.chute = null;
    this.spec = null;
    this.phase = 'idle';
    this.ring.visible = false;
    this.label.hidden = true;
  }

  private onPlane(theta: number, radius: number, out: Vector3): Vector3 {
    return out.copy(this.L).multiplyScalar(Math.cos(theta)).addScaledVector(this.D, Math.sin(theta)).multiplyScalar(radius);
  }

  private drawRing(): void {
    for (let k = 0; k < RING; k++) {
      this.onPlane((k / (RING - 1)) * Math.PI * 2, ORBIT_R, this.p);
      this.ringPos.set([this.p.x, this.p.y, this.p.z], k * 3);
    }
    this.ring.geometry.attributes.position.needsUpdate = true;
    this.ring.visible = true;
  }

  private fit(): void {
    const d = this.ship!.position.distanceTo(this.camera.position);
    this.ship!.scale.setScalar(d * Math.tan((this.camera.fov * Math.PI) / 360) * SCREEN_SIZE);
  }

  update(dt: number, w: number, h: number): void {
    if (!this.ship || !this.spec) return;
    const { p, q } = this;
    const rate = (Math.PI * 2) / ORBIT_S;
    if (this.spec.kind === 'suborbital') {
      // Up and over to the splashdown, then bob there.
      if (this.phase === 'up') {
        this.t = Math.min(1, this.t + dt / SUBORBITAL_S);
        if (this.t >= 1) this.phase = 'landed';
      }
      const arc = (s: number, out: Vector3) =>
        out.copy(this.L).lerp(this.land, s).normalize().multiplyScalar(1.008 + 0.07 * Math.sin(Math.PI * s));
      const s = ease(this.t);
      arc(s, this.ship.position);
      arc(Math.min(1, s + 0.01), p);
      if (this.phase === 'landed') p.copy(this.ship.position).multiplyScalar(1.5);
    } else if (this.phase === 'up') {
      this.t += dt;
      this.theta += dt * rate;
      // The climb: from the pad to orbit over the first part of the arc.
      const climb = Math.min(1, this.theta / ASCENT);
      const r = 1.005 + (ORBIT_R - 1.005) * Math.sin((climb * Math.PI) / 2);
      this.onPlane(this.theta, r, this.ship.position);
      this.onPlane(this.theta + 0.02, r + (climb < 1 ? 0.004 : 0), p);
    } else if (this.phase === 'down') {
      this.t = Math.min(1, this.t + dt / DEORBIT_S);
      const s = ease(this.t);
      const theta = this.downFrom + this.downSpan * s;
      const r = ORBIT_R - (ORBIT_R - 1.004) * Math.min(1, s * 1.15);
      this.onPlane(theta, r, this.ship.position);
      // The last stretch bends to the real landing site, off the orbit's plane.
      const pull = Math.max(0, (s - 0.6) / 0.4);
      if (pull > 0) this.ship.position.normalize().lerp(this.land, pull).normalize().multiplyScalar(r);
      // Blunt end first through re-entry: face back along the way it came.
      this.onPlane(theta - 0.02, r, p);
      // The parachute opens low.
      if (s > 0.8 && !this.chute) {
        this.chute = parachute();
        this.chute.scale.setScalar(METRES);
        this.ship.add(this.chute);
      }
      if (this.t >= 1) {
        this.phase = 'landed';
        this.t = 0;
      }
    } else if (this.phase === 'landed') {
      // Down: rest a moment, then leave.
      this.t += dt;
      p.copy(this.ship.position).multiplyScalar(1.5);
      if (this.t > 2.5) return this.clear();
    }

    if (this.chute) {
      // Hanging under the canopy: the craft's up is the local vertical, nose up.
      this.ship.quaternion.setFromUnitVectors(UP, q.copy(this.ship.position).normalize());
      this.ship.children[0].rotation.set(-Math.PI / 2, 0, 0);
    } else if (p.distanceToSquared(this.ship.position) > 1e-12) this.ship.lookAt(p);
    this.fit();

    q.copy(this.ship.position).project(this.camera);
    // Hidden behind the Earth: the label goes too.
    const toShip = p.copy(this.ship.position).sub(this.camera.position);
    const dist = toShip.length();
    toShip.normalize();
    const b = this.camera.position.dot(toShip);
    const c = this.camera.position.lengthSq() - 1;
    const hitsEarth = b * b - c > 0 && -b - Math.sqrt(b * b - c) < dist;
    this.label.hidden = q.z > 1 || hitsEarth;
    this.label.style.transform = `translate(${((q.x + 1) / 2) * w}px, ${((1 - q.y) / 2) * h + 18}px) translate(-50%, 0)`;
  }
}

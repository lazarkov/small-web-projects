import { LITE } from '../no3d';
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  EquirectangularReflectionMapping,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { Bars } from './bars';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { CITIES, ORBIT, R, SECTOR_DEFS, latLonOf, onSphere, sectorAt, type SectorId } from '../game/sectors';

export { R };
import { world, type WorldId } from '../game/worlds';
import { MOBILE_QUERY } from '../mobile';
import { AIR, REAL_MAPS, atmosphere, corona, photo } from '../solar/realism';
import { globeEarth, type GlobeEarth } from './earth';
import { dotTexture, glowTexture, rockyTexture } from '../solar/textures';

/**
 * The battle space round a world: the planet itself (the Solar System
 * timeline's photographed Earth, with its clouds, city lights and air),
 * its eight sectors drawn as a faint grid in orbit, the cities on the
 * ground, and everything that fights above it.
 *
 * The planet shaders borrowed from the timeline light themselves from the
 * scene's origin, so the Sun sits at the origin and the whole theatre is
 * moved out to meet it: `root` holds everything, centred on the planet.
 */

/** Where the Sun is, seen from the planet. */
const SUN_DIR = new Vector3(-0.8, 0.25, 0.55).normalize();
const SUN_FAR = 3000;
/** Every world is drawn this big; orbits are multiples of it. */

const GLOW = glowTexture();
const DOT = dotTexture();
const MAX_LINES = 3000;

interface Burst {
  points: Points;
  vel: Float32Array;
  life: number;
  max: number;
}

export class Theater {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 0.1, 8000);
  readonly controls: OrbitControls;
  /** Everything, centred on the planet. Positions in the game are in this frame. */
  readonly root = new Group();
  /** What the battle adds: ships, satellites, effects. */
  readonly units = new Group();
  /** Energy bars over every unit, filled in by the battle each frame. */
  readonly bars = new Bars();
  private readonly composer: EffectComposer;
  /** Phones, and the retry after 3D failed to start (?lite): lighter settings. */
  private readonly lite = LITE || matchMedia(MOBILE_QUERY).matches;
  private planet = new Group();
  private spinning: Mesh[] = [];
  private earths: GlobeEarth[] = [];
  /** Toward the Sun, in world space (the Sun is at the origin). */
  private readonly sunDir = SUN_DIR.clone();
  private sectorFills: Mesh[] = [];
  private grid: LineSegments;
  private cityPoints: Points | null = null;
  private readonly lines: LineSegments;
  private lineCount = 0;
  private bursts: Burst[] = [];
  private flashes: { s: Sprite; life: number; max: number; size: number }[] = [];
  private labelsEl: HTMLElement;
  private sectorLabels: HTMLElement[] = [];
  private flight = 0;
  private picker = new Raycaster();
  private down = { x: 0, y: 0 };
  selected: SectorId | null = null;
  hovered: SectorId | null = null;
  /** Sectors under attack: their fill pulses red. */
  threatened = new Set<SectorId>();
  onPick: ((s: SectorId) => void) | null = null;
  worldId: WorldId = 'earth';
  /** When the player last turned the view themselves. */
  touched = 0;
  private t = 0;

  constructor(host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: !this.lite, powerPreference: LITE ? 'low-power' : 'default' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.5 : 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.className = 'theater-canvas';
    host.append(this.renderer.domElement);
    this.labelsEl = document.createElement('div');
    this.labelsEl.className = 'sector-labels';
    host.append(this.labelsEl);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.7, 0.45, 0.82));
    this.composer.addPass(new OutputPass());

    // The Milky Way behind it all, and the Sun far off.
    const sky = photo('textures/solar/stars_milky_way.jpg');
    sky.mapping = EquirectangularReflectionMapping;
    this.scene.background = sky;
    this.scene.backgroundIntensity = 0.45;
    this.scene.add(new PointLight(0xfff4e0, 3.4, 0, 0), new AmbientLight(0xffffff, 0.12));
    const sun = new Mesh(new SphereGeometry(40, 32, 24), new MeshBasicMaterial({ color: 0xfff1c4, map: photo('textures/solar/sun.jpg') }));
    sun.add(corona(40));
    const sunGlow = new Sprite(new SpriteMaterial({ map: GLOW, color: 0xffd27a, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    sunGlow.scale.setScalar(420);
    this.scene.add(sun, sunGlow);

    this.root.position.copy(SUN_DIR).multiplyScalar(-SUN_FAR);
    this.scene.add(this.root);
    this.root.add(this.planet, this.units, this.bars.mesh);
    // A soft light of our own, so ships on the night side still read.
    const fill = new PointLight(0x9fb4ff, 0.6, 0, 0);
    fill.position.set(0, 60, -40);
    this.root.add(fill);

    // The sector grid: the equator and the four dividing meridians, in low and high orbit.
    this.grid = new LineSegments(sectorGrid(), new LineBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.16, depthWrite: false }));
    this.root.add(this.grid);
    for (const d of SECTOR_DEFS) {
      const g = new SphereGeometry(R * 1.016, 24, 12, ((d.lon0 + 180) * Math.PI) / 180, (d.width * Math.PI) / 180, d.north ? 0 : Math.PI / 2, Math.PI / 2);
      const m = new Mesh(g, new MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
      this.sectorFills.push(m);
      this.root.add(m);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'sector-label';
      el.addEventListener('click', () => this.onPick?.(d.id));
      this.labelsEl.append(el);
      this.sectorLabels.push(el);
    }

    // Lines for beams and tracers, rebuilt each frame.
    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(MAX_LINES * 6), 3).setUsage(DynamicDrawUsage));
    lg.setAttribute('color', new BufferAttribute(new Float32Array(MAX_LINES * 6), 3).setUsage(DynamicDrawUsage));
    this.lines = new LineSegments(lg, new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.lines.frustumCulled = false;
    this.root.add(this.lines);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = R * 1.6;
    this.controls.maxDistance = R * 18;
    this.controls.addEventListener('start', () => {
      this.flight++;
      this.touched = performance.now();
    });
    this.home();

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', (e) => (this.down = { x: e.clientX, y: e.clientY }));
    el.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) return;
      const s = this.sectorUnder(e.clientX, e.clientY);
      if (s !== null) this.onPick?.(s);
    });
    el.addEventListener('pointermove', (e) => (this.hovered = e.pointerType === 'mouse' ? this.sectorUnder(e.clientX, e.clientY) : null));
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** The planet's centre in world space. */
  get center(): Vector3 {
    return this.root.position;
  }

  /** A point in the theatre (planet frame) to world space. */
  toWorld(v: Vector3): Vector3 {
    return v.clone().add(this.root.position);
  }

  private resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    // Portrait screens: pull back so the whole planet and its orbits fit.
    this.camera.fov = w < h ? 62 : 45;
    // Wide screens: the panel sits on the left, so centre the planet in what is left.
    if (w > 900) this.camera.setViewOffset(w, h, -Math.min(200, w * 0.14), 0, w, h);
    else if (w < h) this.camera.setViewOffset(w, h, 0, h * 0.16, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  home(): void {
    this.controls.target.copy(this.center);
    const d = new Vector3(0.3, 0.45, 1).normalize().multiplyScalar(R * 7);
    this.camera.position.copy(this.center).add(d);
  }

  /** Swing the camera round to look at a sector from outside. */
  flyTo(s: SectorId, ms = 900): void {
    const d = SECTOR_DEFS[s];
    const to = onSphere(d.lat * 0.8, d.lon, R * 6.4).add(this.center);
    const from = this.camera.position.clone();
    const token = ++this.flight;
    const t0 = performance.now();
    const c = this.center;
    const step = () => {
      if (token !== this.flight) return;
      const k = Math.min(1, (performance.now() - t0) / ms);
      const e = 0.5 - Math.cos(Math.PI * k) / 2;
      // Swing round the planet, not through it.
      const a = from.clone().sub(c);
      const b = to.clone().sub(c);
      const len = a.length() + (b.length() - a.length()) * e;
      const dir = a.normalize().lerp(b.normalize(), e).normalize();
      this.camera.position.copy(c).addScaledVector(dir, len);
      if (k < 1) requestAnimationFrame(step);
    };
    step();
  }

  private sectorUnder(x: number, y: number): SectorId | null {
    const p = new Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    this.picker.setFromCamera(p, this.camera);
    const ray = this.picker.ray;
    // Nearest hit on the high-orbit shell round the planet.
    const oc = ray.origin.clone().sub(this.center);
    const rr = R * ORBIT.high;
    const b = oc.dot(ray.direction);
    const c = oc.lengthSq() - rr * rr;
    const disc = b * b - c;
    if (disc < 0) return null;
    const t = -b - Math.sqrt(disc);
    if (t < 0) return null;
    const hit = oc.addScaledVector(ray.direction, t);
    const { lat, lon } = latLonOf(hit);
    return sectorAt(lat, lon);
  }

  /** Dress the theatre as a world: its ground, and its air. */
  setWorld(id: WorldId): void {
    this.worldId = id;
    this.root.remove(this.planet);
    this.planet = new Group();
    this.root.add(this.planet);
    this.spinning = [];
    this.earths = [];
    const w = world(id);
    if (id === 'mothership') {
      const hull = new Mesh(new SphereGeometry(R, 96, 64), new MeshStandardMaterial({ map: hullTexture(false), emissiveMap: hullTexture(true), emissive: 0xff3322, emissiveIntensity: 1.1, roughness: 0.5, metalness: 0.7 }));
      this.planet.add(hull);
      const ring = new Mesh(new RingGeometry(R * 1.25, R * 1.4, 96), new MeshStandardMaterial({ color: 0x2b3038, emissive: 0x551108, side: DoubleSide, metalness: 0.7, roughness: 0.4 }));
      ring.rotation.x = Math.PI / 2;
      this.planet.add(ring);
      this.spinning.push(hull);
    } else if (id === 'earth') {
      // Earth as the history timelines draw it, and the Moon off in the distance.
      const e = globeEarth(R, this.sunDir);
      this.earths.push(e);
      this.planet.add(e.group);
      const moon = new Mesh(new SphereGeometry(R * 0.27, 48, 32), new MeshStandardMaterial({ map: photo('textures/moon_1024.jpg'), roughness: 1 }));
      moon.position.set(-160, 30, -120);
      this.planet.add(moon);
    } else {
      const map = w.ground.map ? photo(w.ground.map) : rockyTexture(w.ground.colors, 0.7, 8);
      const mat = new MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
      if (id !== 'venus') {
        mat.bumpMap = map;
        mat.bumpScale = 2;
      }
      const ground = new Mesh(new SphereGeometry(R, 96, 64), mat);
      this.planet.add(ground);
      const key = id === 'mars' ? 'mars' : id === 'venus' ? 'venus' : id === 'titan' ? 'saturn' : null;
      if (key) {
        const a = AIR[key]!;
        ground.add(atmosphere(R, a.color, a.strength, a.width));
      }
      // Earth's Moon off in the distance; the giant a moon circles, hanging in its sky.
      const far = w.sky && w.sky.planet !== 'sun' ? { map: w.sky.planet === 'earth' ? 'textures/earth_day_4096.jpg' : REAL_MAPS[w.sky.planet]!, r: R * 1.6 * w.sky.size, at: new Vector3(-170, 40, -160) } : null;
      if (far && w.sky?.planet === 'earth') {
        // Earth over the Moon: the same globe, small and far.
        const e = globeEarth(far.r, this.sunDir);
        e.group.position.copy(far.at);
        this.earths.push(e);
        this.planet.add(e.group);
      } else if (far) {
        const body = new Mesh(new SphereGeometry(far.r, 48, 32), new MeshStandardMaterial({ map: photo(far.map), roughness: 1 }));
        body.position.copy(far.at);
        this.planet.add(body);
      }
    }
    this.paintCities(null);
  }

  /** Dots for the cities on the ground: green standing, red fallen. */
  paintCities(hp: number[] | null): void {
    if (this.cityPoints) this.planet.remove(this.cityPoints);
    this.cityPoints = null;
    if (this.worldId !== 'earth') return;
    const pos = new Float32Array(CITIES.length * 3);
    const col = new Float32Array(CITIES.length * 3);
    const c = new Color();
    CITIES.forEach((city, i) => {
      onSphere(city.lat, city.lon, R * 1.004).toArray(pos, i * 3);
      const h = hp ? hp[i] : 100;
      c.set(h <= 0 ? 0xff3344 : h < 50 ? 0xffcc33 : 0x33ff66);
      c.toArray(col, i * 3);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    this.cityPoints = new Points(g, new PointsMaterial({ size: 5, sizeAttenuation: false, map: DOT, vertexColors: true, transparent: true, depthWrite: false }));
    this.planet.add(this.cityPoints);
  }

  // ----------------------------------------------------------- effects

  /** A line for this frame only: a beam, or a tracer's streak. */
  line(a: Vector3, b: Vector3, color: number, k = 1): void {
    if (this.lineCount >= MAX_LINES) return;
    const pos = this.lines.geometry.getAttribute('position') as BufferAttribute;
    const col = this.lines.geometry.getAttribute('color') as BufferAttribute;
    const i = this.lineCount++ * 2;
    pos.setXYZ(i, a.x, a.y, a.z);
    pos.setXYZ(i + 1, b.x, b.y, b.z);
    const c = new Color(color).multiplyScalar(k);
    col.setXYZ(i, c.r, c.g, c.b);
    col.setXYZ(i + 1, c.r, c.g, c.b);
  }

  burst(at: Vector3, color: number, n = 24, speed = 3, size = 0.25): void {
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      at.toArray(pos, i * 3);
      new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random())).toArray(vel, i * 3);
    }
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3));
    const points = new Points(g, new PointsMaterial({ color: new Color(color).multiplyScalar(2), size, map: DOT, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    this.units.add(points);
    this.bursts.push({ points, vel, life: 0, max: 0.9 });
  }

  flash(at: Vector3, color: number, size = 2, life = 0.35): void {
    const s = new Sprite(new SpriteMaterial({ map: GLOW, color, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.copy(at);
    s.scale.setScalar(size);
    this.units.add(s);
    this.flashes.push({ s, life: 0, max: life, size });
  }

  /** Screen position of a theatre point (null: behind the camera). */
  toScreen(p: Vector3): { x: number; y: number } | null {
    const v = this.toWorld(p).project(this.camera);
    if (v.z > 1) return null;
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  /** Is a theatre point hidden behind the planet from the camera? */
  hidden(p: Vector3): boolean {
    const cam = this.camera.position.clone().sub(this.center);
    const d = p.clone().sub(cam);
    const len = d.length();
    d.normalize();
    const b = cam.dot(d);
    const c = cam.lengthSq() - R * R;
    const disc = b * b - c;
    if (disc < 0) return false;
    const t = -b - Math.sqrt(disc);
    return t > 0 && t < len;
  }

  setSectorLabel(s: SectorId, html: string, cls: string): void {
    const el = this.sectorLabels[s];
    if (el.innerHTML !== html) el.innerHTML = html;
    el.className = `sector-label ${cls}`;
  }

  render(dt: number): void {
    this.t += dt;
    for (const m of this.spinning) m.rotation.y += dt * 0.004;
    for (const e of this.earths) e.update(dt);
    // Sector fills: the selected one lit, a hovered one faint, threatened ones pulsing red.
    this.sectorFills.forEach((m, i) => {
      const mat = m.material as MeshBasicMaterial;
      const threat = this.threatened.has(i);
      mat.color.set(threat ? 0xff3344 : 0x55ccff);
      mat.opacity = threat ? 0.035 + 0.02 * Math.sin(this.t * 4) : i === this.selected ? 0.12 : i === this.hovered ? 0.06 : 0;
    });
    this.bursts = this.bursts.filter((b) => {
      b.life += dt;
      const p = b.points.geometry.getAttribute('position') as BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + b.vel[i * 3] * dt, p.getY(i) + b.vel[i * 3 + 1] * dt, p.getZ(i) + b.vel[i * 3 + 2] * dt);
      p.needsUpdate = true;
      (b.points.material as PointsMaterial).opacity = 1 - b.life / b.max;
      if (b.life < b.max) return true;
      this.units.remove(b.points);
      b.points.geometry.dispose();
      return false;
    });
    this.flashes = this.flashes.filter((f) => {
      f.life += dt;
      const k = f.life / f.max;
      f.s.material.opacity = 1 - k;
      f.s.scale.setScalar(f.size * (1 + k));
      if (k < 1) return true;
      this.units.remove(f.s);
      return false;
    });
    const g = this.lines.geometry;
    g.setDrawRange(0, this.lineCount * 2);
    g.getAttribute('position').needsUpdate = true;
    g.getAttribute('color').needsUpdate = true;
    this.controls.target.copy(this.center);
    this.controls.update();
    // Labels over each sector's centre, placed after the camera has moved this
    // frame (or they trail the globe as it turns), on whole pixels.
    this.camera.updateMatrixWorld();
    const v = new Vector3();
    SECTOR_DEFS.forEach((d, i) => {
      onSphere(d.lat, d.lon, R * ORBIT.high * 1.06, v);
      const s = this.toScreen(v);
      const el = this.sectorLabels[i];
      const show = !!s && !this.hidden(v);
      if (el.hidden === show) el.hidden = !show;
      if (show) {
        const t = `translate(${Math.round(s!.x)}px, ${Math.round(s!.y)}px) translate(-50%, -50%)`;
        if (el.style.transform !== t) el.style.transform = t;
      }
    });
    if (this.lite) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
    this.lineCount = 0;
  }

  clearUnits(): void {
    for (const c of [...this.units.children]) this.units.remove(c);
    this.bars.begin();
    this.bars.end();
    this.bursts = [];
    this.flashes = [];
  }
}

/** The equator and the four sector-dividing meridians, at both orbits. */
function sectorGrid(): BufferGeometry {
  const pts: number[] = [];
  const a = new Vector3();
  const b = new Vector3();
  for (const r of [R * ORBIT.low, R * ORBIT.high]) {
    for (let i = 0; i < 96; i++) {
      onSphere(0, (i / 96) * 360, r, a);
      onSphere(0, ((i + 1) / 96) * 360, r, b);
      pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
    for (const lon of [-140, -30, 60, 150]) {
      for (let i = 0; i < 48; i++) {
        onSphere(-90 + (i / 48) * 180, lon, r, a);
        onSphere(-90 + ((i + 1) / 48) * 180, lon, r, b);
        pts.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
}

/** The mothership's plating: dark panels; with `glow`, the red seams between them. */
function hullTexture(glow: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = glow ? '#000' : '#22262c';
  g.fillRect(0, 0, 1024, 512);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const x = r() * 1024;
    const y = r() * 512;
    const w = 6 + r() * 50;
    const h = 3 + r() * 20;
    if (glow) {
      if (r() < 0.2) {
        g.fillStyle = r() < 0.5 ? '#ff2a1a' : '#ff8a2a';
        g.fillRect(x, y, Math.max(1, w * 0.12), 1);
      }
    } else {
      const v = 28 + r() * 40;
      g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      g.fillRect(x, y, w, h);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

import {
  AdditiveBlending,
  type InstancedMesh,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  type CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EquirectangularReflectionMapping, Raycaster, type ShaderMaterial, type Texture, TextureLoader, Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AIR, REAL_MAPS, SPIN, TILT, atmosphere, beltRocks, clouds, corona, nightLights } from './realism';

import { MOBILE_QUERY } from '../mobile';
import { t } from '../i18n';
import { PLANETS, earthLook, earthMolten, formation, marsWet, orbitAU, planet, type PlanetId } from './model';

const planetColor = (id: PlanetId): number => planet(id).color;

/** A photographic map from public/textures (the ones the globe uses). */
function photo(url: string): Texture {
  const t = new TextureLoader().load(url);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
import { dotTexture, earthTexture, glowTexture, marsTexture, ringTexture, rockyTexture } from './textures';
import { GFX, pixelRatio } from '../quality';

/**
 * The Solar System timeline's stage: the Sun, the planets on their orbits,
 * the disk they formed from, the belts and the Oort cloud - all following the
 * slider's year. Distances and sizes are squeezed so everything fits: orbits
 * on a square-root scale of their real distance, planets on a square-root
 * scale of their real size, and each planet also marked by a dot and its
 * name so it can be found from far out.
 */

export type BodyId = PlanetId | 'sun' | 'moon' | 'cloud' | 'disk' | 'belt' | 'kuiper' | 'oort' | 'whole';

/** Drawn distance for a real one, in AU. */
export const drawDistance = (au: number): number => 1.6 + 4.2 * Math.sqrt(au);
/** Drawn radius for a real one, in Earth radii. */
const drawRadius = (earthRadii: number): number => 0.11 * Math.sqrt(earthRadii);

const SUN_RADIUS = 1;
/** Seconds of animation per drawn Earth orbit. */
const EARTH_ORBIT_S = 36;

const DISK_N = 9000;
const BELT_N = 2600;
const KUIPER_N = 2600;
const OORT_N = 3200;

/** A soft round dot for every point sprite (points draw as squares otherwise). */
const DOT = dotTexture();

const ease = (t: number) => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, t))) / 2;
const span = (y: number, from: number, to: number) => Math.min(1, Math.max(0, (y - from) / (to - from)));

interface Planet {
  id: PlanetId;
  group: Group;
  /** Holds the planet at its axial tilt; the mesh spins inside it. */
  tilt: Group;
  air: Mesh<SphereGeometry, ShaderMaterial> | null;
  mesh: Mesh<SphereGeometry, MeshStandardMaterial>;
  dot: Points;
  orbit: LineLoop;
  phase: number;
  radius: number;
  label: HTMLElement;
  /** How much of its mass it should have gathered by the year on show, 0..1. */
  want: number;
  /** How much it has been drawn gathering, easing toward `want`. */
  grown: number;
  /** The dust falling onto it while it grows (made when first needed). */
  dust: Points | null;
  /** Its old surface map, fading out over the new one. */
  fade: { mesh: Mesh<SphereGeometry, MeshStandardMaterial>; t0: number } | null;
}

/** The journey from one year to another, and a changed surface's cross-fade (ms). */
const TRAVEL_MS = 2200;
const FADE_MS = 1400;
/** Grains in a forming planet's swirl of dust. */
const DUST_N = 600;

export class SolarStage {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(45, 1, 0.01, 4000);
  readonly controls: OrbitControls;
  readonly scene = new Scene();
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly lite = !GFX.post;
  private readonly earthClouds: Mesh<SphereGeometry, MeshStandardMaterial>;
  private readonly earthLights: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly rocks: InstancedMesh;
  private readonly planets = new Map<PlanetId, Planet>();
  readonly sun: Mesh<SphereGeometry, MeshBasicMaterial>;
  readonly sunGlow: Sprite;
  private readonly light: PointLight;
  private readonly moon: Mesh<SphereGeometry, MeshStandardMaterial>;
  private readonly magmaLayer: Mesh<SphereGeometry, MeshStandardMaterial>;
  private readonly moonMap: CanvasTexture | Texture;
  readonly saturnRings: Mesh;
  private readonly uranusRings: Mesh;
  private readonly uranusTilt: Group;
  private tiltOverride: number | null = null;
  private readonly charon: Mesh<SphereGeometry, MeshStandardMaterial>;
  private charonPhase = 0;
  private extraLabels: { el: HTMLElement; at: () => Vector3 }[] = [];
  private readonly disk: Points;
  private readonly diskData: { cloud: Float32Array; plane: Float32Array; r: Float32Array; angle: Float32Array; lift: Float32Array };
  private readonly belt: Points;
  private readonly kuiper: Points;
  private readonly kuiperData: { r: Float32Array; angle: Float32Array; lift: Float32Array };
  private readonly oort: Points;
  private readonly labels: HTMLElement;
  private readonly sunLabel: HTMLElement;
  private readonly earthTextures: Record<string, CanvasTexture | Texture>;
  private readonly marsTextures: { wet: CanvasTexture | Texture; dry: CanvasTexture | Texture };
  private year = -4_600_000_000;
  private following: BodyId | null = null;
  private last = performance.now();
  private flight = 0;
  private moonPhase = 0;
  private flying = false;
  private effects: (() => boolean)[] = [];
  private satScale: Record<'moon' | 'charon', number | null> = { moon: null, charon: null };
  private moonByYear = false;
  private scars: Mesh[] = [];
  private highlighted: PlanetId | null = null;
  private hovered: BodyId | null = null;
  private readonly overview: HTMLButtonElement;
  /** The pointer is over a body (null: over nothing), at screen x, y. */
  onHover: ((id: BodyId | null, x: number, y: number) => void) | null = null;
  /** The "Whole system" button was pressed. */
  onOverview: (() => void) | null = null;
  private region: BodyId | null = null;
  onPick: ((id: BodyId) => void) | null = null;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: GFX.antialias });
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.className = 'solar-canvas';
    host.append(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.12;
    this.controls.maxDistance = 900;
    this.controls.enablePan = false;
    // Dragging takes the camera off its subject: the user is looking around.
    this.controls.addEventListener('start', () => this.cancel());

    this.labels = document.createElement('div');
    this.labels.className = 'solar-labels';
    // Beside the stage, not in it: the globe's box is hidden from screen readers.
    host.after(this.labels);
    this.overview = document.createElement('button');
    this.overview.type = 'button';
    this.overview.className = 'solar-overview';
    this.overview.textContent = t('↩ Whole system');
    this.overview.hidden = true;
    this.overview.addEventListener('click', () => {
      this.onOverview?.();
      void this.fly('whole', 1500);
    });
    this.labels.append(this.overview);
    this.renderer.domElement.addEventListener('pointermove', (e) => this.hover(e));
    this.renderer.domElement.addEventListener('pointerleave', () => this.setHovered(null, 0, 0));
    // A click picks a body; the end of a drag does not.
    let down = { x: 0, y: 0 };
    this.renderer.domElement.addEventListener('pointerdown', (e) => (down = { x: e.clientX, y: e.clientY }));
    this.renderer.domElement.addEventListener('click', (e) => {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const id = this.pick(e);
      if (id) this.onPick?.(id);
    });

    // A soft bloom: the Sun, flashes and city lights glow past their edges.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Only what is truly bright blooms: the Sun, flashes, lava - not a sunlit planet.
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.55, 0.45, 0.93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    // The Milky Way behind it all (Solar System Scope, CC BY 4.0).
    const sky = photo('textures/solar/stars_milky_way.jpg');
    sky.mapping = EquirectangularReflectionMapping;
    this.scene.background = sky;
    this.scene.backgroundIntensity = 0.32;

    this.scene.add(new AmbientLight(0xffffff, 0.07));
    this.light = new PointLight(0xfff4e0, 3.2, 0, 0);
    this.scene.add(this.light);
    this.scene.add(starfield());

    // The Sun: a bright ball and a soft glow.
    // The Sun: its photographed surface (tinted by its age), a corona, a glow.
    this.sun = new Mesh(new SphereGeometry(SUN_RADIUS, 64, 40), new MeshBasicMaterial({ color: 0xfff1c4, map: photo('textures/solar/sun.jpg') }));
    this.sun.add(corona(SUN_RADIUS));
    this.sunGlow = new Sprite(new SpriteMaterial({ map: glowTexture(), color: 0xffd27a, blending: AdditiveBlending, depthWrite: false, transparent: true }));
    this.sunGlow.scale.setScalar(7);
    this.scene.add(this.sun, this.sunGlow);
    this.sunLabel = this.makeLabel('sun', t('Sun'));

    this.earthTextures = {
      magma: rockyTexture(['#3a0d05', '#8a1d07', '#ff5a12', '#ffb347'], 0.9, 11),
      ocean: rockyTexture(['#0b1f45', '#12336b', '#1c4c8c', '#5b5f63'], 0.25, 3),
      barren: earthTexture(false),
      living: earthTexture(true),
      snowball: rockyTexture(['#d9e4ee', '#eef4f9', '#ffffff', '#b8c9d8'], 0.4, 5),
      // The real map (the globe's own texture): continents have been where they are for a few million years.
      modern: photo('textures/earth_day_4096.jpg'),
    };
    this.marsTextures = {
      wet: marsTexture(true),
      // Cold, dry Mars has looked much as it does now: the real map.
      dry: photo('textures/solar/mars.jpg'),
    };
    void marsTexture;

    for (const def of PLANETS) {
      const radius = drawRadius(def.radius);
      // Earth and Mars get their textures by the year (below); white lets a texture show true.
      const painted = def.texture || def.id === 'earth' || def.id === 'mars';
      // A photographed surface where there is one; painted otherwise (Pluto, and Earth and Mars by the year).
      const real = REAL_MAPS[def.id];
      const map = real ? photo(real) : def.texture ? def.texture() : null;
      const mat = new MeshStandardMaterial({ roughness: 1, metalness: 0, map, color: painted || real ? 0xffffff : def.color });
      // Rocky, airless worlds get relief from their own map.
      if (def.id === 'mercury') {
        mat.bumpMap = map;
        mat.bumpScale = 1.5;
      }
      const mesh = new Mesh(new SphereGeometry(radius, 64, 40), mat);
      const group = new Group();
      const tilt = new Group();
      tilt.rotation.z = (TILT[def.id] * Math.PI) / 180;
      tilt.add(mesh);
      group.add(tilt);
      const a = AIR[def.id];
      const air = a ? atmosphere(radius, a.color, a.strength, a.width) : null;
      if (air) mesh.add(air);
      // A dot that stays a few pixels wide however far out the camera is.
      const dot = new Points(
        new BufferGeometry().setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3)),
        new PointsMaterial({ color: def.color, size: 7, map: DOT, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false })
      );
      group.add(dot);
      const orbit = new LineLoop(circle(1, 160), new LineBasicMaterial({ color: 0x8fa3c4, transparent: true, opacity: 0.22 }));
      if (def.id === 'pluto') orbit.rotation.x = 0.3;
      this.scene.add(group, orbit);
      this.planets.set(def.id, {
        id: def.id, group, tilt, air, mesh, dot, orbit, radius,
        phase: def.phase, label: this.makeLabel(def.id, def.name),
        want: 0, grown: 0, dust: null, fade: null,
      });
    }
    // Saturn's rings, and Uranus's faint ones round its tipped-over equator.
    const saturn = this.planets.get('saturn')!;
    this.saturnRings = new Mesh(
      new RingGeometry(saturn.radius * 1.25, saturn.radius * 2.3, 96, 1),
      // The rings' real colours and gaps (Solar System Scope, from Cassini), lit by the Sun.
      new MeshStandardMaterial({ map: photo('textures/solar/saturn_ring_alpha.png'), side: DoubleSide, transparent: true, depthWrite: false, roughness: 1 })
    );
    void ringTexture;
    fixRingUVs(this.saturnRings.geometry as RingGeometry, saturn.radius * 1.25, saturn.radius * 2.3);
    // Round Saturn's equator: flat in its tilted frame.
    this.saturnRings.rotation.x = Math.PI / 2;
    saturn.tilt.add(this.saturnRings);
    const uranus = this.planets.get('uranus')!;
    this.uranusRings = new Mesh(
      // Uranus's rings are narrow and dark - coal-black ice - not a bright band.
      new RingGeometry(uranus.radius * 1.9, uranus.radius * 1.98, 96, 1),
      new MeshBasicMaterial({ color: 0x6f7f8c, side: DoubleSide, transparent: true, opacity: 0.45, depthWrite: false })
    );
    // Uranus and its rings tip over together, round its 98-degree axis.
    this.uranusTilt = uranus.tilt;
    this.uranusTilt.add(this.uranusRings);
    this.uranusRings.rotation.x = Math.PI / 2;

    // The Moon, close to the young Earth and drifting out.
    this.moon = new Mesh(new SphereGeometry(drawRadius(0.27), 32, 24), new MeshStandardMaterial({ color: 0xbdbab3, roughness: 1 }));
    this.moonMap = photo('textures/moon_1024.jpg');
    this.moon.material.bumpMap = this.moonMap;
    this.moon.material.bumpScale = 1.2;
    this.planets.get('earth')!.group.add(this.moon);
    // A glowing molten skin over Earth, faded in and out: red-hot while it
    // forms and after the Moon-forming impact, blue water beneath.
    this.magmaLayer = new Mesh(
      new SphereGeometry(this.planets.get('earth')!.radius * 1.004, 40, 28),
      new MeshStandardMaterial({ map: this.earthTextures.magma, emissive: 0xff4a10, emissiveIntensity: 0.6, roughness: 1, transparent: true, depthWrite: false })
    );
    this.planets.get('earth')!.mesh.add(this.magmaLayer);
    // Clouds over the oceans; city lights on the night side once there are cities.
    const earthR = this.planets.get('earth')!.radius;
    this.earthClouds = clouds(earthR);
    this.earthLights = nightLights(earthR);
    this.planets.get('earth')!.mesh.add(this.earthClouds, this.earthLights);
    // Charon, half Pluto's width, from the collision that made it on.
    // Charon is about half Pluto's width (606 km to 1,188).
    this.charon = new Mesh(new SphereGeometry(drawRadius(0.187) * 0.51, 16, 12), new MeshStandardMaterial({ color: 0x9c9890, roughness: 1 }));
    this.planets.get('pluto')!.group.add(this.charon);

    // The cloud that collapses into the disk: each particle has a place in
    // both, and moves from one to the other as the cloud falls in.
    const cloud = new Float32Array(DISK_N * 3);
    const plane = new Float32Array(DISK_N * 3);
    const r = new Float32Array(DISK_N);
    const angle = new Float32Array(DISK_N);
    const lift = new Float32Array(DISK_N);
    const colors = new Float32Array(DISK_N * 3);
    const c = new Color();
    for (let i = 0; i < DISK_N; i++) {
      const u = Math.random();
      const v = Math.random();
      const th = 2 * Math.PI * u;
      const ph = Math.acos(2 * v - 1);
      const rr = 40 + Math.random() * 60;
      cloud.set([rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) * 0.8, rr * Math.sin(ph) * Math.sin(th)], i * 3);
      r[i] = 1.4 + Math.pow(Math.random(), 1.7) * 30;
      angle[i] = Math.random() * Math.PI * 2;
      lift[i] = (Math.random() - 0.5) * 2;
      // Warm and dense near the young Sun, cold and blue far out.
      c.setHSL(0.08 + Math.min(0.5, r[i] / 60), 0.65, 0.42 + Math.random() * 0.2);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    const dg = new BufferGeometry();
    dg.setAttribute('position', new BufferAttribute(new Float32Array(DISK_N * 3), 3));
    dg.setAttribute('color', new BufferAttribute(colors, 3));
    // Pixel-sized: seen up close (beside a planet) a world-sized dot is a blurry blob.
    this.disk = new Points(dg, new PointsMaterial({ size: 2.6, sizeAttenuation: false, map: DOT, vertexColors: true, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false }));
    this.diskData = { cloud, plane, r, angle, lift };
    this.scene.add(this.disk);

    this.belt = ringOfPoints(BELT_N, drawDistance(2.1), drawDistance(3.3), 0.25, 0x9c8f7d, 0.06);
    this.scene.add(this.belt);
    this.rocks = beltRocks(drawDistance(2.1), drawDistance(3.3));
    this.belt.add(this.rocks);
    const kr = new Float32Array(KUIPER_N);
    const ka = new Float32Array(KUIPER_N);
    const kl = new Float32Array(KUIPER_N);
    for (let i = 0; i < KUIPER_N; i++) {
      kr[i] = Math.random();
      ka[i] = Math.random() * Math.PI * 2;
      kl[i] = (Math.random() - 0.5) * 2;
    }
    this.kuiper = new Points(
      new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(KUIPER_N * 3), 3)),
      new PointsMaterial({ color: 0x9fc3e0, size: 1.8, sizeAttenuation: false, map: DOT, transparent: true, opacity: 0.75, depthWrite: false })
    );
    this.kuiperData = { r: kr, angle: ka, lift: kl };
    this.scene.add(this.kuiper);
    this.oort = shellOfPoints(OORT_N, 55, 85);
    this.scene.add(this.oort);

    this.camera.position.set(0, 60, 150);
    this.controls.target.set(0, 0, 0);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    matchMedia(MOBILE_QUERY).addEventListener('change', () => this.resize());
    this.apply(this.year);
    const loop = () => {
      this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private makeLabel(id: BodyId, name: string): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'solar-label';
    b.textContent = name;
    b.addEventListener('click', () => this.onPick?.(id));
    b.addEventListener('pointerenter', (e) => this.setHovered(id, e.clientX, e.clientY));
    b.addEventListener('pointerleave', () => this.setHovered(null, 0, 0));
    this.labels.append(b);
    return b;
  }

  /** A planet's group (it moves along the orbit) and its turning surface. */
  groupOf(id: PlanetId): Group {
    return this.planets.get(id)!.group;
  }

  meshOf(id: PlanetId): Mesh<SphereGeometry, MeshStandardMaterial> {
    return this.planets.get(id)!.mesh;
  }

  /** Redraw everything for the current year (after an effect has borrowed something). */
  refresh(): void {
    this.apply(this.year);
  }

  private lookOverride: ReturnType<typeof earthLook> | null = null;
  private moltenOverride: number | null = null;

  /** How molten Earth looks, 0..1, while an effect plays (null: by the year). */
  setEarthMolten(v: number | null): void {
    this.moltenOverride = v;
    this.apply(this.year);
  }

  /** Show Earth with another face for a while (Snowball Earth freezing over); null: the year's. */
  setEarthLook(look: ReturnType<typeof earthLook> | null): void {
    this.lookOverride = look;
    this.apply(this.year);
  }

  /** Hold Uranus at a tilt (radians) while an effect tips it over; null lets the year decide. */
  setUranusTilt(rad: number | null): void {
    this.tiltOverride = rad;
    this.apply(this.year);
  }

  /** A temporary label that follows a point (Eris, a passing comet); returns its remover. */
  addLabel(text: string, at: () => Vector3): () => void {
    const el = document.createElement('span');
    el.className = 'solar-label is-note';
    el.textContent = text;
    this.labels.append(el);
    const entry = { el, at };
    this.extraLabels.push(entry);
    return () => {
      el.remove();
      this.extraLabels = this.extraLabels.filter((x) => x !== entry);
    };
  }

  /** Run `fn` every frame until it returns false. */
  addEffect(fn: () => boolean): void {
    this.effects.push(fn);
  }

  /** A planet's drawn radius as it is now. */
  radiusOf(id: PlanetId): number {
    const p = this.planets.get(id)!;
    return p.radius * p.mesh.scale.x;
  }

  /** The Moon's place around Earth (Earth's frame). */
  moonOffset(): Vector3 {
    return this.moon.position.clone();
  }

  /** Where a satellite is round its planet (its planet's frame): the Moon, or Pluto's Charon. */
  satelliteOffset(id: 'moon' | 'charon'): Vector3 {
    return (id === 'moon' ? this.moon : this.charon).position.clone();
  }

  /**
   * Grow a satellite from nothing while an effect gathers it from debris:
   * 0 hides it, 1 is full size; null hands it back to the year.
   */
  setSatellite(id: 'moon' | 'charon', scale: number | null): void {
    this.satScale[id] = scale;
    this.apply(this.year);
  }

  hideMoon(hidden: boolean): void {
    this.setSatellite('moon', hidden ? 0 : null);
  }

  /** A dark impact scar on a planet, turning with it (Shoemaker-Levy 9 on Jupiter). */
  scar(id: PlanetId, worldDir: Vector3, k: number): void {
    const p = this.planets.get(id)!;
    const r = this.radiusOf(id);
    const m = new Mesh(new SphereGeometry(r * (0.05 + 0.03 * (k % 3)), 10, 8), new MeshBasicMaterial({ color: 0x2a1d17, transparent: true, opacity: 0.85 }));
    const local = p.mesh.worldToLocal(p.group.position.clone().addScaledVector(worldDir.normalize(), r * 0.985));
    local.applyAxisAngle(new Vector3(0, 1, 0), (k - 10) * 0.012);
    m.position.copy(local).multiplyScalar(1 / p.mesh.scale.x);
    m.scale.y = 0.35;
    m.lookAt(0, 0, 0);
    p.mesh.add(m);
    this.scars.push(m);
  }

  /** Darken a planet for a while, then let it clear (the dust after Chicxulub). */
  dim(id: PlanetId, ms: number): void {
    const mat = this.planets.get(id)!.mesh.material;
    const t0 = performance.now();
    this.addEffect(() => {
      const t = (performance.now() - t0) / ms;
      const k = t >= 1 ? 1 : 0.35 + 0.65 * t * t;
      mat.color.setScalar(k);
      return t < 1;
    });
  }

  /** Light a planet's orbit (hovered or selected). */
  highlight(id: PlanetId | null): void {
    this.highlighted = id;
    this.paintOrbits();
  }

  private paintOrbits(): void {
    for (const p of this.planets.values()) {
      const on = p.id === this.highlighted || p.id === this.hovered;
      const m = p.orbit.material as LineBasicMaterial;
      m.color.set(on ? planetColor(p.id) : 0x8fa3c4);
      m.opacity = on ? 0.85 : 0.22;
      // Its atmosphere brightens too, as if the planet turned toward you.
      if (p.air) p.air.material.uniforms.uStrength.value = (AIR[p.id]?.strength ?? 0) * (on ? 1.8 : 1);
      p.label.classList.toggle('is-on', on);
    }
  }

  private ray = new Raycaster();

  /** The body under the pointer: a planet, its dot, or the Sun. */
  private pick(e: PointerEvent | MouseEvent): BodyId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    this.ray.params.Points = { threshold: 0 };
    let best: BodyId | null = null;
    let bestPx = 14;
    // By screen distance: a planet seen from far out is a few pixels wide.
    const v = new Vector3();
    const test = (id: BodyId, world: Vector3, radius: number) => {
      v.copy(world).project(this.camera);
      if (v.z > 1) return;
      const px = Math.hypot(((v.x - ndc.x) / 2) * rect.width, ((v.y - ndc.y) / 2) * rect.height);
      const dist = this.camera.position.distanceTo(world);
      const rpx = (radius / (dist * Math.tan((this.camera.fov * Math.PI) / 360))) * (rect.height / 2);
      const score = Math.max(0, px - rpx);
      if (score < bestPx) {
        bestPx = score;
        best = id;
      }
    };
    for (const p of this.planets.values()) if (p.group.visible) test(p.id, p.group.position, this.radiusOf(p.id));
    if (this.sun.visible) test('sun', new Vector3(), SUN_RADIUS * this.sun.scale.x);
    return best;
  }

  private hover(e: PointerEvent): void {
    if (e.buttons) return;
    this.setHovered(this.pick(e), e.clientX, e.clientY);
  }

  private setHovered(id: BodyId | null, x: number, y: number): void {
    this.renderer.domElement.style.cursor = id ? 'pointer' : '';
    if (id !== this.hovered) {
      this.hovered = id;
      this.paintOrbits();
    }
    this.onHover?.(id, x, y);
  }

  private resize(): void {
    const w = this.host.clientWidth || innerWidth;
    const h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    // On a phone the card covers the bottom: lift the picture a little.
    if (matchMedia(MOBILE_QUERY).matches && w < h) this.camera.setViewOffset(w, h, 0, h * 0.1, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Where a body is now (the centre for regions). */
  position(id: BodyId, out = new Vector3()): Vector3 {
    if (id === 'moon') return this.moon.getWorldPosition(out);
    const p = this.planets.get(id as PlanetId);
    return p ? out.copy(p.group.position) : out.set(0, 0, 0);
  }

  /** Is a planet there yet (more than a seed)? */
  visible(id: PlanetId): boolean {
    return formation(id, this.year) > 0;
  }

  /** The camera's place and aim for a body. */
  private viewFor(id: BodyId): { pos: Vector3; target: Vector3 } {
    const target = this.position(id === 'moon' ? 'earth' : id);
    const p = this.planets.get(id as PlanetId);
    if (p || id === 'moon') {
      const body = id === 'moon' ? this.planets.get('earth')! : p!;
      const size = Math.max(0.05, body.radius * Math.max(0.35, Math.cbrt(formation(body.id, this.year))));
      // Not too close: the planet with room around it, and its neighbourhood.
      const dist = id === 'moon' ? 2 : Math.max(0.8, size * 14);
      // From the sunlit side, a little above the plane: the planet is lit.
      const out = target.clone().setY(0);
      if (out.lengthSq() < 1e-6) out.set(1, 0, 0);
      out.normalize();
      const dir = out.clone().applyAxisAngle(new Vector3(0, 1, 0), -0.75).multiplyScalar(-1);
      dir.y = 0.32;
      dir.normalize();
      // On a wide screen the card sits on the right: aim right of the
      // planet, so it shows left of the card.
      const w = this.renderer.domElement.clientWidth;
      const h = this.renderer.domElement.clientHeight;
      if (w > h && !matchMedia(MOBILE_QUERY).matches) {
        const right = dir.clone().multiplyScalar(-1).cross(new Vector3(0, 1, 0)).normalize();
        target.addScaledVector(right, dist * 0.22);
      }
      return { pos: target.clone().addScaledVector(dir, dist), target };
    }
    const at = (d: number, elev: number) => ({
      pos: new Vector3(0, Math.sin(elev) * d, Math.cos(elev) * d),
      target: new Vector3(),
    });
    switch (id) {
      case 'sun': return at(16, 0.3); // the young Sun with its jets and the disk round it
      case 'cloud': return at(170, 0.35);
      case 'disk': return at(48, 0.62);
      case 'belt': return at(28, 0.85);
      case 'kuiper': return at(80, 0.6);
      case 'oort': return at(230, 0.4);
      default: return at(62, 0.55);
    }
  }

  /** Fly to a body over `duration`; `onProgress` gets the eased progress. Then follow it. */
  fly(id: BodyId, duration: number, onProgress?: (e: number) => void): Promise<void> {
    const token = ++this.flight;
    this.following = null;
    this.flying = true;
    this.region = id;
    const fromPos = this.camera.position.clone();
    const fromTarget = this.controls.target.clone();
    const t0 = performance.now();
    return new Promise((resolve) => {
      const frame = () => {
        if (token !== this.flight) return resolve();
        const t = Math.min(1, (performance.now() - t0) / duration);
        const e = ease(t);
        onProgress?.(e);
        const goal = this.viewFor(id);
        // Rise out a little on the way, for a sense of the whole.
        const lift = Math.sin(Math.PI * e) * Math.min(40, fromPos.distanceTo(goal.pos) * 0.25);
        this.controls.target.lerpVectors(fromTarget, goal.target, e);
        this.camera.position.lerpVectors(fromPos, goal.pos, e);
        this.camera.position.y += lift;
        if (t < 1) requestAnimationFrame(frame);
        else {
          this.following = id;
          this.flying = false;
          resolve();
        }
      };
      frame();
    });
  }

  cancel(): void {
    this.flight++;
    this.flying = false;
  }

  /**
   * Scrubbing the slider (no tour, no subject): keep the view on what the
   * year is about - the cloud, then the disk, then the whole system.
   */
  frameFor(year: number): void {
    if (this.flying || (this.following && this.following !== this.region)) return;
    const want: BodyId = year < -4_572_000_000 ? 'cloud' : year < -4_545_000_000 ? 'disk' : 'whole';
    if (want !== this.region || (this.following && this.following !== want)) void this.fly(want, 1400);
  }

  /** The year the timeline is at; the stage travels to it rather than jumping (see `frame`). */
  private target = Number.NaN;
  private travel: { from: number; to: number; t0: number } | null = null;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Called as the year the stage shows moves (each frame of a journey). */
  onShownYear: ((year: number) => void) | null = null;

  /**
   * Go to a year: through the years in between, over a couple of seconds -
   * the planets growing, migrating, the gas clearing - not in one frame.
   */
  setYear(year: number): void {
    if (year === this.target) return;
    const first = Number.isNaN(this.target);
    this.target = year;
    if (first || this.still) {
      this.travel = null;
      this.apply(year);
      // Arriving (or without motion): the planets as they are, not growing in.
      for (const p of this.planets.values()) p.grown = p.want;
      this.onShownYear?.(year);
      return;
    }
    const now = performance.now();
    // Years arriving frame after frame (a tour's flight, a dragged slider): follow them closely.
    // A single jump: travel there, eased.
    const streaming = now - this.lastSet < 250;
    this.lastSet = now;
    if (streaming) {
      this.travel = null;
      this.following_ = true;
    } else {
      this.following_ = false;
      this.travel = { from: this.year, to: year, t0: now };
    }
  }

  private lastSet = 0;
  /** Following a stream of years (each frame closes most of the gap). */
  private following_ = false;

  /** The year on show, mid-journey or not. */
  get shownYear(): number {
    return this.year;
  }

  private apply(year: number): void {
    this.year = year;
    const y = year;
    // The cloud falls in, flattens and spins up; its gas is then blown away.
    const collapse = ease(span(y, -4_600_000_000, -4_568_000_000));
    const gas = 1 - span(y, -4_566_500_000, -4_559_000_000);
    const dust = 1 - 0.85 * span(y, -4_560_000_000, -4_480_000_000);
    const dm = this.disk.material as PointsMaterial;
    dm.opacity = (0.55 + 0.25 * collapse) * (0.12 + 0.88 * gas) * dust;
    dm.size = 3.4 - 1.2 * collapse;
    this.disk.visible = y < -4_420_000_000;
    // The protostar lights up as the cloud falls in; the Sun proper ignites later.
    const born = span(y, -4_590_000_000, -4_568_000_000);
    const ignite = span(y, -4_540_000_000, -4_520_000_000);
    this.sun.visible = born > 0;
    this.sun.scale.setScalar(0.3 + 0.7 * born + 0.35 * (1 - ignite) * born);
    this.sun.material.color.set(ignite > 0 ? new Color(0xff9a4a).lerp(new Color(0xfff1c4), ignite) : new Color(0xff7a3a).lerp(new Color(0xff9a4a), born));
    this.sunGlow.visible = born > 0;
    this.sunGlow.scale.setScalar(2 + 2.2 * born);
    this.sunGlow.material.opacity = 0.45;
    // A white-hot glare round the steady Sun; an orange one round the young star.
    this.sunGlow.material.color.set(ignite > 0.5 ? 0xfff0d0 : 0xff8a3d);
    this.light.intensity = 0.4 + 2.8 * born * (0.75 + 0.25 * ignite);

    for (const p of this.planets.values()) {
      // How much it should have gathered; `frame` grows it there, gathering dust (no popping in).
      const f = formation(p.id, y);
      p.want = f;
      p.orbit.visible = f > 0;
      const a = drawDistance(orbitAU(p.id, y));
      p.orbit.scale.setScalar(a);
      p.group.userData.a = a;
    }
    // Earth's face through time; Mars's wet youth.
    const earth = this.planets.get('earth')!;
    const look = this.lookOverride ?? earthLook(y);
    this.swapMap(earth, this.earthTextures[look]);
    earth.mesh.material.emissive.set(look === 'magma' ? 0xff4a10 : 0x000000);
    earth.mesh.material.emissiveIntensity = look === 'magma' ? 0.55 : 0;
    // The molten glow over it: by the year, or as an effect sets it (the Moon-forming impact).
    const molten = this.moltenOverride ?? earthMolten(y);
    this.magmaLayer.visible = molten > 0.002;
    this.magmaLayer.material.opacity = molten;
    earth.mesh.material.needsUpdate = true;
    const mars = this.planets.get('mars')!;
    this.swapMap(mars, marsWet(y) ? this.marsTextures.wet : this.marsTextures.dry);
    mars.mesh.material.needsUpdate = true;
    // The Moon, from the giant impact on; very close at first.
    this.moonByYear = y >= -4_510_000_000;
    // The Moon's dark seas of lava were in place by about 3 billion years ago.
    const maria = y >= -3_000_000_000;
    if ((this.moon.material.map !== null) !== maria) {
      this.moon.material.map = maria ? this.moonMap : null;
      this.moon.material.color.set(maria ? 0xffffff : 0xbdbab3);
      this.moon.material.needsUpdate = true;
    }
    const ms = this.satScale.moon;
    this.moon.visible = (this.moonByYear || ms != null) && ms !== 0;
    this.moon.scale.setScalar(ms ?? 1);
    // Jupiter's scars from 1994 fade from the record a few years on.
    if (this.scars.length && (y < 1994 || y > 1999)) {
      for (const m of this.scars) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      this.scars = [];
    }
    this.moon.userData.r = earth.radius * (2.2 + 2.6 * span(y, -4_510_000_000, -3_500_000_000));
    this.uranusTilt.rotation.z = this.tiltOverride ?? (y >= -4_500_000_000 ? (TILT.uranus * Math.PI) / 180 : 0.3);
    // Clouds once there are oceans to make them (not on the molten Earth); lights once there are cities.
    this.earthClouds.visible = y >= -4_400_000_000;
    this.earthClouds.material.opacity = look === 'snowball' ? 0.5 : 0.85;
    this.earthLights.visible = y >= 1900;
    this.rocks.visible = this.belt.visible;
    const cs = this.satScale.charon;
    this.charon.visible = (y >= -4_490_000_000 || cs != null) && cs !== 0;
    this.charon.scale.setScalar(cs ?? 1);
    // Saturn's rings may be young (the Cassini measurements): drawn from about
    // 400 million years ago, as the card tells it - not round the forming planet.
    const rings = span(y, -450_000_000, -400_000_000);
    this.saturnRings.visible = rings > 0;
    (this.saturnRings.material as MeshBasicMaterial).opacity = rings;
    // The belts: the asteroid belt from Jupiter's growth; the Kuiper belt
    // pushed out with Neptune; the Oort cloud filling in.
    (this.belt.material as PointsMaterial).opacity = 0.75 * span(y, -4_563_000_000, -4_559_000_000) * (1 - 0.45 * span(y, -4_559_000_000, -4_400_000_000));
    this.belt.visible = y > -4_563_000_000;
    const shuffle = ease(span(y, -4_100_000_000, -4_000_000_000));
    const kin = drawDistance(20 + 10 * shuffle);
    const kout = drawDistance(32 + 18 * shuffle);
    const kp = this.kuiper.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < KUIPER_N; i++) {
      const rr = kin + this.kuiperData.r[i] * (kout - kin);
      kp.setXYZ(i, Math.cos(this.kuiperData.angle[i]) * rr, this.kuiperData.lift[i] * (0.4 + 1.4 * shuffle), Math.sin(this.kuiperData.angle[i]) * rr);
    }
    kp.needsUpdate = true;
    this.kuiper.visible = y > -4_560_000_000;
    (this.kuiper.material as PointsMaterial).opacity = 0.7 * span(y, -4_560_000_000, -4_545_000_000) * (1 - 0.5 * shuffle);
    this.oort.visible = y > -4_530_000_000;
    (this.oort.material as PointsMaterial).opacity = 0.8 * span(y, -4_530_000_000, -4_440_000_000);
    this.updateDisk(collapse, gas);
  }

  private updateDisk(collapse: number, gas: number): void {
    // As the gas clears, the disk is blown outward and thins.
    const blow = 1 + 1.6 * (1 - gas) * (1 - gas);
    const pos = this.disk.geometry.getAttribute('position') as BufferAttribute;
    const { cloud, r, angle, lift } = this.diskData;
    for (let i = 0; i < DISK_N; i++) {
      const px = Math.cos(angle[i]) * r[i] * blow;
      const pz = Math.sin(angle[i]) * r[i] * blow;
      const py = lift[i] * (0.12 + r[i] * 0.05);
      pos.setXYZ(
        i,
        cloud[i * 3] + (px - cloud[i * 3]) * collapse,
        cloud[i * 3 + 1] + (py - cloud[i * 3 + 1]) * collapse,
        cloud[i * 3 + 2] + (pz - cloud[i * 3 + 2]) * collapse
      );
    }
    pos.needsUpdate = true;
  }

  /** Give a planet a new surface map, the old one fading out over it. */
  private swapMap(p: Planet, map: Texture | CanvasTexture): void {
    const mat = p.mesh.material;
    if (mat.map === map) return;
    if (mat.map && p.grown > 0.05 && !this.still) {
      p.fade?.mesh.removeFromParent();
      const over = new Mesh(
        new SphereGeometry(p.radius * 1.003, 64, 40),
        new MeshStandardMaterial({ map: mat.map, roughness: 1, metalness: 0, transparent: true, depthWrite: false })
      );
      p.mesh.add(over);
      p.fade = { mesh: over, t0: performance.now() };
    }
    mat.map = map;
  }

  /** The dust a growing planet gathers: a flattened swirl spiralling in onto it, thinning as it fills out. */
  private accrete(p: Planet, g: number, dt: number): void {
    const forming = p.want > 0 && g < 0.995;
    if (!forming) {
      if (p.dust) p.dust.visible = false;
      return;
    }
    if (!p.dust) {
      const pos = new Float32Array(DUST_N * 3);
      const data = { r: new Float32Array(DUST_N), a: new Float32Array(DUST_N), h: new Float32Array(DUST_N) };
      for (let i = 0; i < DUST_N; i++) {
        data.r[i] = 1.2 + Math.random() * 4.8;
        data.a[i] = Math.random() * Math.PI * 2;
        data.h[i] = (Math.random() - 0.5) * 2;
      }
      const dust = new Points(
        new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3)),
        new PointsMaterial({ color: planet(p.id).color, size: p.radius * 0.075, map: DOT, transparent: true, depthWrite: false, blending: AdditiveBlending })
      );
      dust.frustumCulled = false;
      dust.userData.data = data;
      p.group.add(dust);
      p.dust = dust;
    }
    const dust = p.dust;
    dust.visible = true;
    (dust.material as PointsMaterial).opacity = 0.9 * Math.sqrt(1 - g);
    const { r, a, h } = dust.userData.data as { r: Float32Array; a: Float32Array; h: Float32Array };
    const pos = dust.geometry.getAttribute('position') as BufferAttribute;
    const surface = Math.max(0.15, Math.cbrt(g) * 1.05);
    for (let i = 0; i < DUST_N; i++) {
      // Faster close in; each grain falls inward and, reaching the surface, is reborn far out.
      a[i] += dt * 1.6 / Math.pow(r[i], 1.2);
      r[i] -= dt * 0.9 * (0.3 + 0.7 / r[i]);
      if (r[i] < surface) {
        r[i] = 3 + Math.random() * 3;
        a[i] = Math.random() * Math.PI * 2;
      }
      const R = r[i] * p.radius;
      pos.setXYZ(i, Math.cos(a[i]) * R, h[i] * R * 0.14, Math.sin(a[i]) * R);
    }
    pos.needsUpdate = true;
  }

  private frame(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    // On the way to a new year: through the years in between, eased.
    if (this.travel) {
      const u = Math.min(1, (now - this.travel.t0) / TRAVEL_MS);
      const e = u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      this.apply(this.travel.from + (this.travel.to - this.travel.from) * e);
      this.onShownYear?.(this.year);
      if (u >= 1) this.travel = null;
    } else if (this.following_ && this.year !== this.target) {
      const k = 1 - Math.exp(-dt / 0.22);
      const next = Math.abs(this.target - this.year) < 1 ? this.target : this.year + (this.target - this.year) * k;
      this.apply(next);
      this.onShownYear?.(this.year);
      if (next === this.target) this.following_ = false;
    }
    // Each planet grows toward what it has gathered, never faster than a couple of seconds from
    // nothing - wrapped, while it grows, in a swirl of dust falling onto it.
    for (const p of this.planets.values()) {
      const step = dt * (this.still ? 99 : 0.55);
      p.grown += Math.max(-step, Math.min(step, p.want - p.grown));
      const g = p.grown;
      p.group.visible = g > 0.002;
      p.mesh.scale.setScalar(Math.max(0.02, Math.cbrt(g)));
      this.accrete(p, g, dt);
    }
    // A changed face fades in over the old one.
    for (const p of this.planets.values()) {
      if (!p.fade) continue;
      const k = 1 - (now - p.fade.t0) / FADE_MS;
      if (k <= 0) {
        p.fade.mesh.removeFromParent();
        p.fade.mesh.material.dispose();
        p.fade = null;
      } else p.fade.mesh.material.opacity = k;
    }
    // Orbits turn at Kepler's pace, scaled: inner planets faster.
    // The Moon's view rides with Earth, not round the Moon's own quick orbit.
    const anchor: BodyId | null = this.following === 'moon' ? 'earth' : this.following;
    const before = anchor ? this.position(anchor) : null;
    for (const p of this.planets.values()) {
      const a = p.group.userData.a ?? 10;
      const au = Math.pow((a - 1.6) / 4.2, 2);
      p.phase += (dt * 2 * Math.PI) / (EARTH_ORBIT_S * Math.pow(Math.max(0.2, au), 1.5));
      p.group.position.set(Math.cos(p.phase) * a, p.id === 'pluto' ? Math.sin(p.phase) * a * 0.3 * 0.29 : 0, Math.sin(p.phase) * a);
      p.mesh.rotation.y += dt * SPIN[p.id] * (TILT[p.id] > 90 && p.id === 'venus' ? -1 : 1);
    }
    this.moonPhase += dt * 1.4;
    this.earthClouds.rotation.y += dt * 0.03;
    // Saturn's pole tips away from the viewer by its 26.7 degrees, so the rings
    // open toward the camera - the view of the classic photographs.
    {
      const sat = this.planets.get('saturn')!;
      const h = this.camera.position.clone().sub(sat.group.position).setY(0);
      if (h.lengthSq() > 1e-8) {
        const axis = new Vector3(0, 1, 0).cross(h.normalize());
        sat.tilt.quaternion.setFromAxisAngle(axis, -(TILT.saturn * Math.PI) / 180);
      }
    }
    this.sun.rotation.y += dt * 0.04;
    this.rocks.rotation.y += dt * 0.01;
    this.charonPhase += dt * 0.9;
    const cr = this.planets.get('pluto')!.radius * 3.2;
    this.charon.position.set(Math.cos(this.charonPhase) * cr, 0, Math.sin(this.charonPhase) * cr);
    const mr = this.moon.userData.r ?? 0.3;
    this.moon.position.set(Math.cos(this.moonPhase) * mr, 0, Math.sin(this.moonPhase) * mr);
    // The disk turns, faster near the Sun.
    if (this.disk.visible) this.disk.rotation.y += dt * 0.05;
    this.belt.rotation.y += dt * 0.02;
    this.kuiper.rotation.y += dt * 0.004;
    // Follow the subject as it moves along its orbit.
    if (anchor && before) {
      const after = this.position(anchor);
      const d = after.sub(before);
      this.camera.position.add(d);
      this.controls.target.add(d);
    }
    // Effects may start others (an impact starts its flash): keep those too.
    const running = this.effects;
    this.effects = [];
    const kept = running.filter((fn) => fn());
    this.effects = kept.concat(this.effects);
    this.overview.hidden = !this.following || this.following === 'whole' || this.following === 'cloud' || this.following === 'disk' || this.following === 'oort' || this.following === 'kuiper';
    this.controls.update();
    // Phones skip the bloom: the same picture, lighter on the battery.
    if (this.lite) this.renderer.render(this.scene, this.camera);
    else this.composer.render();
    this.placeLabels();
  }

  private placeLabels(): void {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    const v = new Vector3();
    const put = (el: HTMLElement, world: Vector3, show: boolean, lift: number) => {
      v.copy(world).project(this.camera);
      const on = show && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.hidden = !on;
      if (on) el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h - lift}px) translate(-50%, -100%)`;
    };
    put(this.sunLabel, new Vector3(0, SUN_RADIUS * 1.1, 0), this.sun.visible, 6);
    for (const x of this.extraLabels) put(x.el, x.at(), true, 8);
    for (const p of this.planets.values()) {
      put(p.label, p.group.position, p.group.visible, 8);
    }
  }
}

// ------------------------------------------------------------- geometry

function circle(r: number, n: number): BufferGeometry {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pts, 3));
}

function ringOfPoints(n: number, inner: number, outer: number, thick: number, color: number, _size: number): Points {
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = inner + Math.random() * (outer - inner);
    pts.set([Math.cos(a) * r, (Math.random() - 0.5) * thick, Math.sin(a) * r], i * 3);
  }
  return new Points(
    new BufferGeometry().setAttribute('position', new BufferAttribute(pts, 3)),
    new PointsMaterial({ color, size: 1.7, sizeAttenuation: false, map: DOT, transparent: true, opacity: 0.7, depthWrite: false })
  );
}

function shellOfPoints(n: number, inner: number, outer: number): Points {
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const r = inner + Math.random() * (outer - inner);
    pts.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  return new Points(
    new BufferGeometry().setAttribute('position', new BufferAttribute(pts, 3)),
    new PointsMaterial({ color: 0xc4d8f0, size: 2.6, sizeAttenuation: false, map: DOT, transparent: true, opacity: 0.8, depthWrite: false })
  );
}

function starfield(): Points {
  const n = 2600;
  const pts = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const r = 1800;
    pts.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
  }
  return new Points(
    new BufferGeometry().setAttribute('position', new BufferAttribute(pts, 3)),
    new PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false })
  );
}

/** RingGeometry's UVs are square; the ring texture runs from inner to outer edge. */
function fixRingUVs(g: RingGeometry, inner: number, outer: number): void {
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
  }
  uv.needsUpdate = true;
}


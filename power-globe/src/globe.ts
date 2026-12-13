import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CanvasTexture,
  Color,
  Float32BufferAttribute,
  LinearFilter,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  EquirectangularReflectionMapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import {
  ATMOSPHERE_FRAGMENT,
  ATMOSPHERE_VERTEX,
  CITY_FRAGMENT,
  CITY_VERTEX,
  CLOUDS_FRAGMENT,
  EARTH_FRAGMENT,
  EARTH_VERTEX,
} from './earth-shaders';
import { SurfacePainter } from './texture';
import { GFX, pixelRatio } from './quality';

const RADIUS = 1;
const DEG = Math.PI / 180;
/** Atmosphere halo radius; the framing fits this, not the bare sphere. */
const HALO = RADIUS * 1.07;
/** Fraction of the viewport's shorter half-extent the halo fills when framed. */
const FIT = 0.82;
const ROTATE_SPEED = 0.45;

/**
 * Longitude/latitude to a point on the sphere.
 *
 * Matches three.js SphereGeometry's own parameterisation (phi from the -X axis,
 * theta from +Y) so that points placed on the globe line up exactly with the
 * equirectangular texture's UVs instead of being off by a rotation.
 */
export function lonLatToVec3(lon: number, lat: number, radius = RADIUS): Vector3 {
  const phi = (lon + 180) * DEG;
  const theta = (90 - lat) * DEG;
  return new Vector3(
    -radius * Math.cos(phi) * Math.sin(theta),
    radius * Math.cos(theta),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

/** Inverse of {@link lonLatToVec3}. */
export function vec3ToLonLat(v: Vector3): [number, number] {
  const n = v.clone().normalize();
  const lat = 90 - Math.acos(Math.min(1, Math.max(-1, n.y))) / DEG;
  let lon = Math.atan2(n.z, -n.x) / DEG - 180;
  if (lon < -180) lon += 360;
  return [lon, lat];
}

/** One city light: where it is and how big it is (0..1 of the largest). */
export interface CityLight {
  lon: number;
  lat: number;
  size: number;
}

const MAX_CITIES = 1000;
/** Clouds drift a full turn in this many seconds - slow enough to read as weather. */
const CLOUD_TURN_S = 900;

export class Globe {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly controls: OrbitControls;

  private readonly texture: CanvasTexture;
  private readonly sphere: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly clouds: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly composer: EffectComposer;
  /** Phones (and coarse pointers on small screens) draw without the bloom. */
  private readonly lite = !GFX.post;
  private readonly atmosphere: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly sun: Sprite;
  private readonly sunGlow: Sprite;
  private readonly cityPoints: Points<BufferGeometry, ShaderMaterial>;
  private readonly sunDir = new Vector3(1, 0, 0);
  private readonly frameHooks: (() => void)[] = [];
  private readonly t0 = performance.now();
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  /** Camera distance that frames the whole globe at the current aspect. */
  private fitted = 0;
  /** Increments per flyTo, so a new flight cancels the one in progress. */
  private flight = 0;

  constructor(
    private readonly container: HTMLElement,
    private readonly painter: SurfacePainter
  ) {
    this.renderer = new WebGLRenderer({ antialias: GFX.antialias, alpha: false });
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.setClearColor(new Color('#03040a'));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    this.camera = new PerspectiveCamera(42, 1, 0.01, 200);
    // Direction only; resize() sets the distance that frames the whole globe.
    this.camera.position.set(0, 0.19, 1);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = ROTATE_SPEED;
    this.controls.minDistance = 1.12;
    this.controls.enablePan = false;
    // Zoom toward the cursor would drag the globe off-centre; with panning off
    // that leaves it stranded, so zoom stays on the globe's centre.
    this.controls.zoomToCursor = false;

    // The power layer: tint, borders and highlight, painted with transparency
    // so the real land shows through.
    this.texture = new CanvasTexture(painter.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.minFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const loader = new TextureLoader();
    const load = (url: string, srgb: boolean): Texture => {
      const t = loader.load(url);
      t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
      t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      return t;
    };
    const day = load(`textures/earth_day_${GFX.earth}.jpg`, true);
    const night = load(`textures/earth_night_${GFX.earth}.jpg`, true);
    const brc = load(`textures/earth_bump_roughness_clouds_${GFX.earth}.jpg`, false);

    const sunUniform = { value: this.sunDir };
    const eraUniform = { value: 0 };

    this.sphere = new Mesh(
      new SphereGeometry(RADIUS, GFX.lite ? 112 : 160, GFX.lite ? 72 : 100),
      new ShaderMaterial({
        uniforms: {
          uDay: { value: day },
          uNight: { value: night },
          uBrc: { value: brc },
          uData: { value: this.texture },
          uSun: sunUniform,
          uNightLights: { value: 0 },
          uEra: eraUniform,
          uTexel: { value: new Vector2(1 / GFX.earth, 2 / GFX.earth) },
          uDrift: { value: 0 },
        },
        vertexShader: EARTH_VERTEX,
        fragmentShader: EARTH_FRAGMENT,
      })
    );
    this.scene.add(this.sphere);

    this.clouds = new Mesh(
      new SphereGeometry(RADIUS * 1.006, 120, 80),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uBrc: { value: brc },
          uSun: sunUniform,
          uEra: eraUniform,
          uDrift: { value: 0 },
          // Light enough that the power tint beneath stays readable.
          uOpacity: { value: 0.4 },
        },
        vertexShader: EARTH_VERTEX,
        fragmentShader: CLOUDS_FRAGMENT,
      })
    );
    this.scene.add(this.clouds);

    this.atmosphere = new Mesh(
      new SphereGeometry(RADIUS * 1.07, 96, 64),
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        side: BackSide,
        uniforms: { uSun: sunUniform, uEra: eraUniform },
        vertexShader: ATMOSPHERE_VERTEX,
        fragmentShader: ATMOSPHERE_FRAGMENT,
      })
    );
    this.scene.add(this.atmosphere);
    this.scene.add(this.makeStars());
    // The Milky Way, faint behind the stars (Solar System Scope, CC BY 4.0).
    const sky = new TextureLoader().load('textures/solar/stars_milky_way.jpg');
    sky.colorSpace = SRGBColorSpace;
    sky.mapping = EquirectangularReflectionMapping;
    this.scene.background = sky;
    this.scene.backgroundIntensity = 0.22;
    // A soft bloom on what is truly bright - the Sun, its glint on the sea,
    // city lights - on desktops; phones draw without it.
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.4, 0.5, 0.9));
    this.composer.addPass(new OutputPass());

    // The sun: a hot core and a wide soft glow, far out along the sun vector.
    const glowTexture = makeGlowTexture();
    this.sun = new Sprite(
      new SpriteMaterial({ map: glowTexture, color: 0xfff4e0, blending: AdditiveBlending, depthWrite: false })
    );
    this.sun.scale.setScalar(5);
    this.sunGlow = new Sprite(
      new SpriteMaterial({
        map: glowTexture, color: 0xffb070, blending: AdditiveBlending, depthWrite: false, opacity: 0.35,
      })
    );
    this.sunGlow.scale.setScalar(22);
    this.scene.add(this.sun, this.sunGlow);

    // City lights.
    const cityGeometry = new BufferGeometry();
    cityGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(MAX_CITIES * 3), 3));
    cityGeometry.setAttribute('aSize', new Float32BufferAttribute(new Float32Array(MAX_CITIES), 1));
    cityGeometry.setAttribute('aGlow', new Float32BufferAttribute(new Float32Array(MAX_CITIES), 1));
    cityGeometry.setDrawRange(0, 0);
    this.cityPoints = new Points(
      cityGeometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: {
          uSun: sunUniform,
          uElectric: { value: 0 },
          uScale: { value: 1 },
        },
        vertexShader: CITY_VERTEX,
        fragmentShader: CITY_FRAGMENT,
      })
    );
    this.scene.add(this.cityPoints);


    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private makeStars(): Points {
    const count = 2600;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Uniform on a shell well outside the camera's range.
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = 24 + Math.random() * 16;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = r * s * Math.cos(a);
      pos[i * 3 + 1] = r * u;
      pos[i * 3 + 2] = r * s * Math.sin(a);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return new Points(
      g,
      new PointsMaterial({ color: 0xdfe4ff, size: 0.08, sizeAttenuation: true, opacity: 0.7, transparent: true })
    );
  }

  /** Point the sunlight at a subsolar longitude/latitude. */
  setSun(lon: number, lat: number): void {
    this.sunDir.copy(lonLatToVec3(lon, lat, 1));
    this.sun.position.copy(this.sunDir).multiplyScalar(60);
    this.sunGlow.position.copy(this.sun.position);
  }

  /**
   * The era: 0 = today. Ages the colours, and decides how electric the night
   * is - modern satellite night lights fade in only from 1950.
   */
  setEra(year: number): void {
    const era = Math.min(1, Math.max(0, (1960 - year) / 260));
    this.sphere.material.uniforms.uEra.value = era;
    const lights = Math.min(1, Math.max(0, (year - 1950) / 60));
    this.sphere.material.uniforms.uNightLights.value = lights * lights;
    this.cityPoints.material.uniforms.uElectric.value = Math.min(1, Math.max(0, (year - 1880) / 70));
  }

  setCities(cities: CityLight[]): void {
    const n = Math.min(cities.length, MAX_CITIES);
    const g = this.cityPoints.geometry;
    const pos = g.getAttribute('position') as Float32BufferAttribute;
    const size = g.getAttribute('aSize') as Float32BufferAttribute;
    const glow = g.getAttribute('aGlow') as Float32BufferAttribute;
    for (let i = 0; i < n; i++) {
      const c = cities[i];
      const v = lonLatToVec3(c.lon, c.lat, RADIUS * 1.002);
      pos.setXYZ(i, v.x, v.y, v.z);
      // Area grows with population, so the diameter grows with its root.
      size.setX(i, 0.012 + 0.07 * Math.sqrt(c.size));
      glow.setX(i, 0.45 + 0.55 * Math.sqrt(c.size));
    }
    pos.needsUpdate = size.needsUpdate = glow.needsUpdate = true;
    g.setDrawRange(0, n);
  }

  /** Screen position of a coordinate, and whether it faces the viewer. */
  project(lon: number, lat: number): { x: number; y: number; facing: number } {
    const p = lonLatToVec3(lon, lat, RADIUS);
    const facing = p.clone().normalize().dot(this.camera.position.clone().normalize());
    const s = p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((s.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - s.y) / 2) * rect.height,
      facing,
    };
  }

  /** Whether a coordinate is in daylight. */
  sunlit(lon: number, lat: number): boolean {
    return lonLatToVec3(lon, lat, 1).dot(this.sunDir) > 0;
  }

  /** Run a callback every frame, after the camera has moved. */
  onFrame(cb: () => void): void {
    this.frameHooks.push(cb);
  }

  /** The longitude/latitude at the centre of the view. */
  viewCentre(): [number, number] {
    return vec3ToLonLat(this.camera.position);
  }

  /** Push a freshly painted surface to the GPU. */
  refreshSurface(): void {
    this.texture.needsUpdate = true;
  }

  /** Territory under a pointer event, or null over ocean/space. */
  pick(event: PointerEvent): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = this.raycaster.intersectObject(this.sphere, false)[0];
    if (!hit) return null;
    const local = this.sphere.worldToLocal(hit.point.clone());
    const [lon, lat] = vec3ToLonLat(local);
    return this.painter.territoryAt(lon, lat);
  }

  /**
   * Rotate the camera so a coordinate faces the viewer. `zoom` is the camera
   * distance as a fraction of the framed view (1 = whole globe); omitted, the
   * current distance is kept. Resolves when the move finishes.
   */
  flyTo(lon: number, lat: number, zoom?: number, duration = 650): Promise<void> {
    const startLength = this.camera.position.length();
    const endLength = zoom === undefined ? startLength : this.fitted * zoom;
    const target = lonLatToVec3(lon, lat, 1);
    const start = this.camera.position.clone().normalize();
    const t0 = performance.now();
    const token = ++this.flight;
    return new Promise((resolve) => {
      const step = () => {
        // A newer flight takes over; this one just stops.
        if (token !== this.flight) return resolve();
        const t = Math.min(1, (performance.now() - t0) / duration);
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
        const length = startLength + (endLength - startLength) * eased;
        this.camera.position.copy(start).lerp(target, eased).setLength(length);
        this.controls.update();
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      step();
    });
  }

  /**
   * One continuous flight to a coordinate: the heading turns along the great
   * circle while the camera rises - more for longer hops - and descends onto
   * the target. `onProgress` gets the eased progress 0..1 every frame, so the
   * caller can run the years in step. Resolves when it lands or is cancelled.
   */
  flyArc(
    lon: number,
    lat: number,
    zoom: number,
    duration: number,
    onProgress?: (e: number) => void
  ): Promise<void> {
    const startDir = this.camera.position.clone().normalize();
    const endDir = lonLatToVec3(lon, lat, 1).normalize();
    const turn = new Quaternion().setFromUnitVectors(startDir, endDir);
    const none = new Quaternion();
    const step = new Quaternion();
    const angle = startDir.angleTo(endDir);
    const startLength = this.camera.position.length();
    const endLength = this.fitted * zoom;
    // Rise toward the whole-globe view for long hops; barely at all for short ones.
    const lift = Math.max(0, this.fitted * Math.min(1, 0.55 + angle / Math.PI) - Math.max(startLength, endLength));
    const t0 = performance.now();
    const token = ++this.flight;
    return new Promise((resolve) => {
      const frame = () => {
        if (token !== this.flight) return resolve();
        const t = Math.min(1, (performance.now() - t0) / duration);
        // Ease in and out on a sine: no jolt at take-off or landing.
        const e = 0.5 - Math.cos(Math.PI * t) / 2;
        step.copy(none).slerp(turn, e);
        const length = startLength + (endLength - startLength) * e + lift * Math.sin(Math.PI * e);
        this.camera.position.copy(startDir).applyQuaternion(step).setLength(length);
        this.controls.update();
        onProgress?.(e);
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      frame();
    });
  }

  /** Stop any flight in progress where it is. */
  cancelFlight(): void {
    this.flight++;
  }

  /** Dive right down toward a place, as close as the controls allow (event scenes). */
  diveTo(lon: number, lat: number, duration = 900): Promise<void> {
    return this.flyTo(lon, lat, (this.controls.minDistance * 1.01) / this.fitted, duration);
  }

  /** Where the sunlight comes from: a world-space unit vector (the Moon's phase follows it). */
  get sunDirection(): Vector3 {
    return this.sunDir;
  }

  /** Point the sunlight along a world-space unit vector. */
  setSunVector(v: Vector3): void {
    this.sunDir.copy(v).normalize();
    this.sun.position.copy(this.sunDir).multiplyScalar(60);
    this.sunGlow.position.copy(this.sun.position);
  }

  /** Back out to the whole-globe view, keeping the current heading. */
  zoomOut(duration = 900): Promise<void> {
    const [lon, lat] = vec3ToLonLat(this.camera.position);
    return this.flyTo(lon, lat, 1, duration);
  }

  setAutoRotate(on: boolean): void {
    this.controls.autoRotate = on;
    this.controls.autoRotateSpeed = 0.35;
  }

  /**
   * Camera distance at which the halo fills FIT of the viewport's tighter
   * dimension, so the globe is whole on screen at any window shape - a fixed
   * distance cropped its poles on landscape screens and its sides on phones.
   */
  private fitDistance(): number {
    const halfV = (this.camera.fov * DEG) / 2;
    const halfH = Math.atan(Math.tan(halfV) * this.camera.aspect);
    const half = Math.min(halfV, halfH) * FIT;
    return HALO / Math.sin(half);
  }

  /** Shares of the width and height to move the picture by: 0, 0 is centred. */
  private viewShift = { x: 0, y: 0 };

  /**
   * Move the globe off-centre, for when a card covers part of the screen
   * (phones): positive x moves it left, positive y moves it up. The canvas still fills the screen - only the camera's
   * view is offset - so picking and labels stay aligned.
   */
  setViewShift(x: number, y: number): void {
    if (x === this.viewShift.x && y === this.viewShift.y) return;
    this.viewShift = { x, y };
    this.resize();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    this.renderer.setSize(w, h, false);
    this.composer?.setSize(w, h);
    const before = this.fitted;
    this.camera.aspect = w / Math.max(1, h);
    const { x, y } = this.viewShift;
    if (x || y) this.camera.setViewOffset(w, h, w * x, h * y, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();

    // Keep the user's zoom level relative to the framed view across resizes.
    this.fitted = this.fitDistance();
    const current = this.camera.position.length();
    const ratio = before > 0 ? current / before : 1;
    this.camera.position.setLength(this.fitted * ratio);
    this.controls.maxDistance = this.fitted * 1.6;
    this.controls.update();
  }

  /**
   * Slow the drag as the camera closes in: at a fixed speed, a small drag at
   * close range throws the globe across a whole continent.
   */
  private syncRotateSpeed(): void {
    const surface = this.camera.position.length() - RADIUS;
    const framed = this.fitted - RADIUS;
    this.controls.rotateSpeed = ROTATE_SPEED * Math.min(1.4, Math.max(0.12, surface / framed));
  }

  private hidden = false;

  /** A timeline with its own stage (the Solar System) hides the globe: no drawing, the frame hooks still run. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    this.renderer.domElement.style.display = hidden ? 'none' : '';
  }

  start(): void {
    const loop = () => {
      this.syncRotateSpeed();
      this.controls.update();
      const seconds = (performance.now() - this.t0) / 1000;
      this.clouds.material.uniforms.uDrift.value = (seconds / CLOUD_TURN_S) % 1;
      this.sphere.material.uniforms.uDrift.value = this.clouds.material.uniforms.uDrift.value;
      // City discs are sized in world units; this converts them to pixels.
      this.cityPoints.material.uniforms.uScale.value =
        this.renderer.domElement.height / (2 * Math.tan((this.camera.fov * DEG) / 2));
      for (const hook of this.frameHooks) hook();
      if (!this.hidden) {
        if (this.lite) this.renderer.render(this.scene, this.camera);
        else this.composer.render();
      }
      requestAnimationFrame(loop);
    };
    loop();
  }
}

/** A soft radial glow, drawn once, for the sun sprites. */
function makeGlowTexture(): CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.08, 'rgba(255,250,235,0.95)');
  grad.addColorStop(0.25, 'rgba(255,220,170,0.35)');
  grad.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

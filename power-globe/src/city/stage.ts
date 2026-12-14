import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  ACESFilmicToneMapping,
  Vector3,
  WebGLRenderer,
} from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';

import type { CityConfig } from './config';
import { setCity } from './current';
import { groundAt, hasGround } from './ground';
import { toLonLat, toXZ } from './geo';
import type { CityContext, CityLayer, CityView } from './types';
import { GFX, pixelRatio } from '../quality';

/**
 * The city stage: a city in 3D through the years, drawn by the layers its
 * CityConfig lists (engine layers in src/city/layers/, its own in
 * src/cities/<id>/) at the year on show. It travels
 * through the years between two checkpoints rather than jumping, and its
 * camera orbits, pans and zooms like a map - or flies to a card's view.
 */

const TRAVEL_MS = 2200;
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

interface Label {
  el: HTMLElement;
  at: Vector3;
  max: number;
  on: boolean;
}

export class CityStage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 1, 80_000);
  readonly controls: MapControls;
  readonly sun = new DirectionalLight(0xfff1dc, 2.6);
  readonly sky = new HemisphereLight(0xcfe2ff, 0x5a5146, 1.1);
  readonly lite = GFX.lite;
  private readonly layers: CityLayer[] = [];
  private readonly labels: Label[] = [];
  private readonly labelHost: HTMLElement;
  private shown = Number.NaN;
  private target = Number.NaN;
  private travel: { from: number; to: number; t0: number } | null = null;
  private following = false;
  private lastSet = 0;
  private nightLevel = 0;
  private render: ((r: WebGLRenderer, s: Scene, c: PerspectiveCamera) => boolean) | null = null;
  private flight: { from: { pos: Vector3; tgt: Vector3 }; to: { pos: Vector3; tgt: Vector3 }; t0: number; ms: number; done: () => void; progress?: (e: number) => void } | null = null;
  private readonly t0 = performance.now();
  private last = performance.now();
  private readonly cache = new Map<string, Promise<unknown>>();
  /** Called as the year on show moves (each frame of a journey). */
  onShownYear: ((year: number) => void) | null = null;
  readonly ready: Promise<void>;

  constructor(
    private readonly host: HTMLElement,
    readonly city: CityConfig
  ) {
    // The frame first: every layer is made and built in this city's coordinates.
    setCity(city);
    this.renderer = new WebGLRenderer({ antialias: GFX.antialias, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(pixelRatio());
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = GFX.shadows;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.domElement.className = 'tokyo-canvas';
    host.append(this.renderer.domElement);

    this.scene.background = new Color(0xa9c4e0);
    this.scene.fog = new Fog(0xa9c4e0, 6000, 26000);
    this.sun.position.set(-3000, 4000, 2000);
    this.sun.castShadow = GFX.shadows;
    this.sun.shadow.mapSize.set(GFX.shadowSize, GFX.shadowSize);
    this.scene.add(this.sun, this.sun.target, this.sky);

    this.camera.position.set(0, 2600, 2600);
    this.controls = new MapControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 9000;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener('start', () => (this.flight = null));

    this.labelHost = document.createElement('div');
    this.labelHost.className = 'tokyo-labels';
    host.after(this.labelHost);

    const ctx = this.context();
    this.ready = (async () => {
      for (const layer of city.layers()) {
        try {
          await layer.init({ ...ctx, root: this.rootFor(layer.id) });
          this.layers.push(layer);
        } catch (e) {
          console.error(`${city.id}: layer ${layer.id} failed`, e);
        }
      }
      if (!Number.isNaN(this.shown)) for (const l of this.layers) l.setYear(this.shown);
    })();

    addEventListener('resize', () => this.resize());
    this.resize();
    const loop = () => {
      this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  private rootFor(id: string): Group {
    const g = new Group();
    g.name = id;
    this.scene.add(g);
    return g;
  }

  private context(): Omit<CityContext, 'root'> {
    return {
      city: this.city,
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      sun: this.sun,
      sky: this.sky,
      lite: this.lite,
      toXZ,
      toLonLat,
      data: <T>(file: string) => {
        let p = this.cache.get(file) as Promise<T | null> | undefined;
        if (!p) {
          p = fetch(new URL(`data/${this.city.id}/${file}`, document.baseURI))
            .then((r) => (r.ok ? (r.json() as Promise<T>) : null))
            .catch(() => null);
          this.cache.set(file, p);
        }
        return p;
      },
      label: (text, at, opts) => {
        const el = document.createElement('div');
        el.className = `tokyo-label ${opts?.className ?? ''}`;
        el.textContent = text;
        el.hidden = true;
        this.labelHost.append(el);
        const l: Label = { el, at: at.clone(), max: opts?.maxDistance ?? 3000, on: true };
        this.labels.push(l);
        return {
          setVisible: (v: boolean) => (l.on = v),
          remove: () => {
            el.remove();
            this.labels.splice(this.labels.indexOf(l), 1);
          },
        };
      },
      night: () => this.nightLevel,
      year: () => this.shown,
      setRender: (fn) => (this.render = fn),
    };
  }

  /** Go to a year: through the years between, eased; a stream of years (a tour's flight, a dragged slider) is followed. */
  setYear(year: number): void {
    if (year === this.target) return;
    const now = performance.now();
    const first = Number.isNaN(this.target);
    this.target = year;
    if (first) {
      this.apply(year);
      return;
    }
    const streaming = now - this.lastSet < 250;
    this.lastSet = now;
    if (streaming) {
      this.travel = null;
      this.following = true;
    } else {
      this.following = false;
      this.travel = { from: this.shown, to: year, t0: now };
    }
  }

  get shownYear(): number {
    return this.shown;
  }

  private apply(year: number): void {
    this.shown = year;
    for (const l of this.layers) l.setYear(year);
    this.onShownYear?.(year);
  }

  /** Night (1) to day (0): the windows and streets light up. */
  setNight(v: number): void {
    this.nightLevel = Math.max(0, Math.min(1, v));
  }

  /** A card's moment: whichever layer knows it acts it out. Returns how many seconds it runs (0 if unknown). */
  moment(id: string): number {
    this.endMoment();
    for (const l of this.layers) {
      const r = l.moment?.(id);
      if (r) return typeof r === 'number' ? r : 0;
    }
    return 0;
  }
  /** End whatever moment is running (the next card has none). */
  endMoment(): void {
    for (const l of this.layers) l.endMoment?.();
  }


  /** Stop a flight where it is. */
  cancel(): void {
    const f = this.flight;
    this.flight = null;
    f?.done();
  }

  /** Where the camera stands and looks for a view. */
  private pose(view: CityView): { pos: Vector3; tgt: Vector3 } {
    const [x, z] = toXZ(view.at[0], view.at[1]);
    // On a hilly city (CityConfig.ground) the view looks at the ground there, not at sea level under the hill.
    const tgt = new Vector3(x, groundAt(x, z), z);
    const heading = ((view.heading ?? 0) * Math.PI) / 180;
    const pitch = ((view.pitch ?? 40) * Math.PI) / 180;
    // The camera stands opposite the way it looks, raised by the pitch.
    const back = new Vector3(-Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(Math.cos(pitch) * view.distance);
    const pos = tgt.clone().add(back).setY(tgt.y + Math.sin(pitch) * view.distance);
    return { pos, tgt };
  }

  /** Fly the camera to a view; `progress` hears the eased fraction each frame (the tour moves the year with it). */
  fly(view: CityView, ms = 2200, progress?: (e: number) => void): Promise<void> {
    const to = this.pose(view);
    return new Promise((done) => {
      this.flight?.done();
      this.flight = { from: { pos: this.camera.position.clone(), tgt: this.controls.target.clone() }, to, t0: performance.now(), ms, done, progress };
    });
  }

  /** Put the camera at a view at once (a flight that starts right after starts from here). */
  jump(view: CityView): void {
    void this.fly(view, 1);
    const { pos, tgt } = this.pose(view);
    this.camera.position.copy(pos);
    this.controls.target.copy(tgt);
    this.camera.lookAt(tgt);
  }

  private resize(): void {
    const w = this.host.clientWidth || innerWidth;
    const h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame(): void {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = (now - this.t0) / 1000;
    if (this.travel) {
      const u = Math.min(1, (now - this.travel.t0) / TRAVEL_MS);
      this.apply(this.travel.from + (this.travel.to - this.travel.from) * ease(u));
      if (u >= 1) this.travel = null;
    } else if (this.following && this.shown !== this.target) {
      const k = 1 - Math.exp(-dt / 0.22);
      this.apply(Math.abs(this.target - this.shown) < 0.02 ? this.target : this.shown + (this.target - this.shown) * k);
      if (this.shown === this.target) this.following = false;
    }
    if (this.flight) {
      const f = this.flight;
      const u = Math.min(1, (now - f.t0) / f.ms);
      const e = ease(u);
      this.controls.target.lerpVectors(f.from.tgt, f.to.tgt, e);
      // Arc up and over on long flights, rather than skimming the rooftops.
      const lift = Math.sin(Math.PI * e) * Math.min(1500, f.from.pos.distanceTo(f.to.pos) * 0.25);
      this.camera.position.lerpVectors(f.from.pos, f.to.pos, e).y += lift;
      f.progress?.(e);
      if (u >= 1) {
        this.flight = null;
        f.done();
      }
    }
    // The sun's shadows cover what the camera looks at.
    const tg = this.controls.target;
    const d = Math.max(200, this.camera.position.distanceTo(tg));
    this.sun.position.set(tg.x - 0.6 * d * 2, d * 1.6, tg.z + 0.5 * d * 2);
    this.sun.target.position.copy(tg);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -d * 1.2;
    cam.right = cam.top = d * 1.2;
    cam.near = 1;
    cam.far = d * 8;
    cam.updateProjectionMatrix();
    this.controls.update();
    // Never under the hills (CityConfig.ground; a flat city is left as it is).
    if (hasGround()) {
      const floor = groundAt(this.camera.position.x, this.camera.position.z) + 0.6;
      if (this.camera.position.y < floor) this.camera.position.y = floor;
    }
    for (const l of this.layers) l.update?.(t, dt);
    if (!this.render?.(this.renderer, this.scene, this.camera)) this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  private placeLabels(): void {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    const v = new Vector3();
    for (const l of this.labels) {
      const dist = this.camera.position.distanceTo(l.at);
      v.copy(l.at).project(this.camera);
      const on = l.on && dist < l.max && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      l.el.hidden = !on;
      if (on) l.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -120%)`;
    }
  }

  /** Show or hide the stage (the intro starts on the globe). */
  setVisible(on: boolean): void {
    this.renderer.domElement.classList.toggle('is-on', on);
    this.labelHost.hidden = !on;
  }
}

/** The old name (Tokyo's stage, before the engine served every city). */
export { CityStage as TokyoStage };

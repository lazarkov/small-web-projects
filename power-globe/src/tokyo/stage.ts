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

import { toLonLat, toXZ } from './geo';
import { LAYERS } from './layers';
import type { CityContext, CityLayer, CityView } from './types';

/**
 * The Tokyo stage: the city in 3D, from Edo's castle town to the megacity,
 * drawn by its layers (src/tokyo/layers/) at the year on show. It travels
 * through the years between two checkpoints rather than jumping, and its
 * camera orbits, pans and zooms like a map - or flies to a card's view.
 */

const MOBILE_QUERY = '(max-width: 700px), (pointer: coarse) and (max-height: 500px)';
const TRAVEL_MS = 2200;
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);

interface Label {
  el: HTMLElement;
  at: Vector3;
  max: number;
  on: boolean;
}

export class TokyoStage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(45, 1, 1, 80_000);
  readonly controls: MapControls;
  readonly sun = new DirectionalLight(0xfff1dc, 2.6);
  readonly sky = new HemisphereLight(0xcfe2ff, 0x5a5146, 1.1);
  readonly lite = matchMedia(MOBILE_QUERY).matches;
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

  constructor(private readonly host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.5 : 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = !this.lite;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.domElement.className = 'tokyo-canvas';
    host.append(this.renderer.domElement);

    this.scene.background = new Color(0xa9c4e0);
    this.scene.fog = new Fog(0xa9c4e0, 6000, 26000);
    this.sun.position.set(-3000, 4000, 2000);
    this.sun.castShadow = !this.lite;
    this.sun.shadow.mapSize.set(2048, 2048);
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
      for (const make of LAYERS) {
        const layer = make();
        try {
          await layer.init({ ...ctx, root: this.rootFor(layer.id) });
          this.layers.push(layer);
        } catch (e) {
          console.error(`tokyo: layer ${layer.id} failed`, e);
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
          p = fetch(new URL(`data/tokyo/${file}`, document.baseURI))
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

  /** A card's moment: whichever layer knows it acts it out. */
  moment(id: string): void {
    for (const l of this.layers) if (l.moment?.(id)) return;
  }

  /** Stop a flight where it is. */
  cancel(): void {
    const f = this.flight;
    this.flight = null;
    f?.done();
  }

  /** Fly the camera to a view; `progress` hears the eased fraction each frame (the tour moves the year with it). */
  fly(view: CityView, ms = 2200, progress?: (e: number) => void): Promise<void> {
    const [x, z] = toXZ(view.at[0], view.at[1]);
    const tgt = new Vector3(x, 0, z);
    const heading = ((view.heading ?? 0) * Math.PI) / 180;
    const pitch = ((view.pitch ?? 40) * Math.PI) / 180;
    // The camera stands opposite the way it looks, raised by the pitch.
    const back = new Vector3(-Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(Math.cos(pitch) * view.distance);
    const pos = tgt.clone().add(back).setY(Math.sin(pitch) * view.distance);
    return new Promise((done) => {
      this.flight?.done();
      this.flight = { from: { pos: this.camera.position.clone(), tgt: this.controls.target.clone() }, to: { pos, tgt }, t0: performance.now(), ms, done, progress };
    });
  }

  /** Put the camera at a view at once. */
  jump(view: CityView): void {
    void this.fly(view, 1);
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

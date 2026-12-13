import type { DirectionalLight, Group, HemisphereLight, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';

/**
 * The Tokyo stage's contract. The city is built from layers - the land and
 * the bay, the city fabric, the tall buildings, the landmarks, the railways,
 * the moments (fires, earthquakes, fireworks), the sky - each in its own file
 * under src/tokyo/layers/, registered in src/tokyo/layers/index.ts. The stage
 * (src/tokyo/stage.ts) owns the renderer, camera, controls, lights and the
 * year; a layer only builds its objects and follows the year.
 *
 * Units: 1 scene unit = 10 metres. x east, z south (north is -z), y up; the
 * origin is the Imperial Palace (Edo Castle's keep site).
 */

export interface CityContext {
  scene: Scene;
  /** Each layer's own root group, already added to the scene. */
  root: Group;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  sun: DirectionalLight;
  sky: HemisphereLight;
  /** Phones: fewer objects, no shadows, simpler shaders. */
  lite: boolean;
  /** [lon, lat] to scene [x, z]. */
  toXZ(lon: number, lat: number): [number, number];
  /** Scene [x, z] back to [lon, lat]. */
  toLonLat(x: number, z: number): [number, number];
  /** A data file from public/data/tokyo/ (cached; null if missing). */
  data<T>(file: string): Promise<T | null>;
  /** A text label pinned to a point, shown when the camera is close enough (distance in scene units). */
  label(text: string, at: Vector3, opts?: { maxDistance?: number; className?: string }): { setVisible(v: boolean): void; remove(): void };
  /** 0 by day, 1 at night (the stage's clock; a layer may light windows by it). */
  night(): number;
  /** The year on show (fractional; moves smoothly between checkpoints). */
  year(): number;
  /**
   * Take over drawing the frame (post-processing): return true if the frame
   * was drawn, false to let the stage render plainly. One layer may set it.
   */
  setRender(fn: ((renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) => boolean) | null): void;
}

export interface CityLayer {
  id: string;
  /** Build once. May await data. */
  init(ctx: CityContext): void | Promise<void>;
  /** The year shown - called whenever it changes, every frame during a journey between years. */
  setYear(year: number): void;
  /** Each frame: t seconds since start, dt since last frame. */
  update?(t: number, dt: number): void;
  /**
   * A card's moment, if this layer acts it out (e.g. 'meireki-fire'): start it.
   * Returns true if handled. The stage calls every layer with the card's moment id.
   */
  moment?(id: string): boolean;
  dispose?(): void;
}

/** Where the camera goes for a card or a landmark. */
export interface CityView {
  /** What it looks at, [lon, lat]. */
  at: [number, number];
  /** Distance from it in scene units (10 m). */
  distance: number;
  /** Compass heading the camera looks toward, degrees (0 = north). */
  heading?: number;
  /** Elevation of the camera above the horizontal, degrees. */
  pitch?: number;
}

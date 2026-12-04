import type { PerspectiveCamera, Scene } from 'three';

/** A short illustrated scene, played over the globe when its card opens. */
export interface EventScene {
  scene: Scene;
  camera: PerspectiveCamera;
  /** Seconds. */
  duration: number;
  /** Advance to `t` seconds since the start; `dt` since the last frame. */
  update(t: number, dt: number): void;
  /** Tone-mapping exposure for the frame (a flash brightens it); 1 if absent. */
  exposure?: () => number;
}

export type SceneBuilder = (aspect: number) => EventScene;

/** One scene in the registry: which card titles it plays for, and its caption. */
export interface SceneDef {
  test: RegExp;
  build: SceneBuilder;
  caption: string;
}

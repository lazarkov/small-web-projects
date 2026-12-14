import { HalfFloatType, Vector2, WebGLRenderTarget, type PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * The frame's post chain: the scene into a multisampled half-float target
 * (linear, HDR - so fog, sky and lights mix before tone mapping), a light
 * bloom for the sun's glints and the city's lights at night, then ACES tone
 * mapping and sRGB in the OutputPass. Phones skip the bloom.
 */
export interface Post {
  render(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): boolean;
  /** Bloom by the light: 0 by day, 1 at night. */
  setNight(n: number): void;
  dispose(): void;
}

export function makePost(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, lite: boolean): Post {
  const pr = renderer.getPixelRatio();
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: lite ? 0 : pr >= 2 ? 2 : 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = lite ? null : new UnrealBloomPass(new Vector2(256, 256), 0.12, 0.5, 3.0);
  if (bloom) composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const size = new Vector2();
  let w = 0, h = 0, ratio = 0;
  return {
    render(r) {
      r.getSize(size);
      const p = r.getPixelRatio();
      if (size.x !== w || size.y !== h || p !== ratio) {
        w = size.x;
        h = size.y;
        ratio = p;
        composer.setPixelRatio(p);
        composer.setSize(w, h);
      }
      composer.render();
      return true;
    },
    setNight(n) {
      if (!bloom) return;
      bloom.strength = 0.12 + 0.55 * n;
      bloom.radius = 0.45 + 0.2 * n;
      bloom.threshold = 3.0 - 2.35 * n;
    },
    dispose() {
      composer.dispose();
      bloom?.dispose();
    },
  };
}

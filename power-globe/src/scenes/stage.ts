import { ACESFilmicToneMapping, PCFSoftShadowMap, SRGBColorSpace, WebGLRenderer } from 'three';

import { track } from '../analytics';
import { t } from '../i18n';
import type { Globe } from '../globe';
import { MOBILE_QUERY } from '../mobile';
import { STOP_ZOOM, type Tour, type TourStop } from '../tour';
import { enrich } from './env';
import { dispose } from './kit';
import { sceneFor, type SceneEntry } from './index';
import type { EventScene } from './types';
import { GFX, pixelRatio } from '../quality';

/**
 * Plays an event's scene over the globe. When a card that has one opens, the
 * camera dives toward the place, the scene fades up through a soft blur -
 * as if zooming through the clouds into the moment - plays for a few
 * seconds with its caption, and fades back out to the globe.
 *
 * Each scene gets its own small WebGL renderer, created for the play and
 * freed after it. The card's X (or Escape) ends a scene early. Scenes skip
 * themselves for people who prefer reduced motion, and never run in a quiz.
 */

const DIVE_MS = 900;

/**
 * Scenes are framed for a desktop screen. On a phone - tall and narrow - the
 * same vertical angle crops the sides away, so the angle widens to keep about
 * as much width in view as a 1.3:1 screen would, and a little wider anyway.
 */
const PHONE_FRAME = 1.3;
const PHONE_MAX_FOV = 80;

function fitCamera(event: EventScene, baseFov: number, aspect: number): void {
  const cam = event.camera;
  cam.aspect = aspect;
  let fov = baseFov;
  if (matchMedia(MOBILE_QUERY).matches) {
    const half = (baseFov * Math.PI) / 360;
    const keepWidth = (Math.atan((Math.tan(half) * PHONE_FRAME) / Math.min(aspect, PHONE_FRAME)) * 360) / Math.PI;
    fov = Math.min(PHONE_MAX_FOV, Math.max(keepWidth, baseFov * 1.15));
  }
  cam.fov = fov;
  cam.updateProjectionMatrix();
}
const OUT_MS = 800;

export function setupScenes(globe: Globe, tour: Tour): void {
  const stage = document.getElementById('scene-stage')!;
  const canvasHost = document.getElementById('scene-canvas')!;
  const caption = document.getElementById('scene-caption')!;
  // Once a visit: how to play with a scene.
  const hint = document.createElement('p');
  hint.className = 'scene-hint';
  hint.textContent = t('Drag to look around · click a figure');
  hint.hidden = true;
  stage.append(hint);
  let hintShown = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let shownFor: TourStop | null = null;
  let token = 0;
  let playing: { stop: TourStop; renderer: WebGLRenderer; event: EventScene; baseFov: number; env: ReturnType<typeof enrich>; frame: number; ending: boolean } | null = null;

  function end(how: 'done' | 'skip' | 'left', flyBack = true): void {
    if (!playing || playing.ending) return;
    const p = playing;
    p.ending = true;
    if (how === 'skip') track('scene_skip', { stop_title: p.stop.title });
    stage.classList.remove('is-in');
    stage.classList.add('is-out');
    document.body.classList.remove('scene-playing');
    if (flyBack) void globe.flyTo(p.stop.lon, p.stop.lat, p.stop.zoom ?? STOP_ZOOM, OUT_MS + 300);
    window.setTimeout(() => {
      cancelAnimationFrame(p.frame);
      p.env.dispose();
      dispose(p.event.scene);
      p.renderer.dispose();
      p.renderer.forceContextLoss();
      p.renderer.domElement.remove();
      if (playing === p) {
        playing = null;
        stage.hidden = true;
        stage.classList.remove('is-out');
      }
    }, OUT_MS);
  }

  async function play(stop: TourStop, entry: SceneEntry, auto: boolean): Promise<void> {
    if (playing) end('left', false);
    const mine = ++token;
    track('scene_play', { stop_title: stop.title, auto });
    // Dive toward the place while the scene fades up.
    void globe.diveTo(stop.lon, stop.lat, DIVE_MS);
    await new Promise((r) => setTimeout(r, DIVE_MS * 0.45));
    if (mine !== token || (tour.openStop !== stop && auto)) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const renderer = new WebGLRenderer({ antialias: GFX.antialias });
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(w, h);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.shadowMap.enabled = GFX.shadows;
    renderer.shadowMap.type = PCFSoftShadowMap;
    canvasHost.replaceChildren(renderer.domElement);
    const event = entry.build(w / h);
    const baseFov = event.camera.fov;
    fitCamera(event, baseFov, w / h);
    // Its first frame poses the camera; then the LEGO sky and the play go on top.
    event.update(0, 0);
    const env = enrich(event, stop.title, renderer.domElement);
    if (!hintShown) {
      hintShown = true;
      hint.hidden = false;
      window.setTimeout(() => (hint.hidden = true), 4200);
    }
    caption.textContent = t(entry.caption);
    stage.hidden = false;
    stage.classList.remove('is-out');
    void stage.offsetWidth; // restart the fade-in
    stage.classList.add('is-in');
    // The card steps aside: no picture, a narrow panel on the right.
    document.body.classList.add('scene-playing');

    // On a tour, the card waits for its scene to finish (and a beat after).
    tour.holdAtLeast(event.duration * 1000 + 1500);
    const p = { stop, renderer, event, baseFov, env, frame: 0, ending: false };
    playing = p;
    let elapsed = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (playing !== p) return;
      // Paused: the scene holds its frame, and picks up from it on Play.
      const dt = tour.paused ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      env.before();
      if (dt > 0 || elapsed === 0) event.update(Math.min(elapsed, event.duration), dt);
      env.after(elapsed, dt);
      if (import.meta.env.DEV) Object.assign(window, { __sceneT: elapsed, __scene: event });
      renderer.toneMappingExposure = event.exposure?.() ?? 1;
      renderer.render(event.scene, event.camera);
      if (elapsed >= event.duration && !p.ending) end('done');
      p.frame = requestAnimationFrame(loop);
    };
    p.frame = requestAnimationFrame(loop);
  }

  // Follow the card on screen: a new card with a scene plays it; leaving ends it.
  globe.onFrame(() => {
    const open = tour.openStop;
    if (open === shownFor) return;
    shownFor = open;
    const entry = open && !document.body.classList.contains('quiz-mode') ? sceneFor(open) : null;
    if (playing && playing.stop !== open) end('left', false);
    if (open && entry && !reduced.matches) {
      window.setTimeout(() => {
        if (tour.openStop === open) void play(open, entry, true);
      }, 350);
    }
  });

  // The card's X during a scene ends the scene - back to the globe, the card
  // still open for Continue - instead of closing the card. Caught on the way
  // down to the button, before the tour's own Close handler.
  document.getElementById('story')!.addEventListener(
    'click',
    (e) => {
      if (!playing || playing.ending) return;
      if (!(e.target as Element).closest('#story-stop')) return;
      e.stopPropagation();
      end('skip');
    },
    { capture: true }
  );
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && playing) end('skip');
  });
  window.addEventListener('resize', () => {
    if (!playing) return;
    playing.renderer.setSize(window.innerWidth, window.innerHeight);
    fitCamera(playing.event, playing.baseFov, window.innerWidth / window.innerHeight);
  });
}

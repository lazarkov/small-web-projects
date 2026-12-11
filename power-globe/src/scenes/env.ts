import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';

import { brick, plastic, softDot } from './kit';
import type { EventScene } from './types';

/**
 * What every event scene gets on top of its own: a LEGO sky - brick clouds
 * drifting by day, a LEGO moon and stars at night, gulls flapping past - and
 * a little play: drag to look around, click a minifigure to make it jump and
 * wave. Scenes that run their own sky (night falling, dawn breaking) keep it.
 */

/** Scenes whose sky is part of the story: no added sky. */
const OWN_SKY = [/^september 11$|\b9\/11\b/i, /^the atomic age$|\btrinity\b/i, /^el alamein$/i];

/** Battles: no gulls - over a battle they read as more aircraft. */
const NO_BIRDS = /mongol|sekigahara|dan-no-ura|nagashino|siege of osaka|shiroyama|korean war|cuban missile|fall of saigon|armistice|kosovo|kajmak|austerlitz|verdun|armada|granada|marne|somme|gallipoli|jutland|vimy|amiens|christmas truce|caporetto|dunkirk|britain|pearl harbor|midway|alamein|kursk|d-day|liberation of paris|bulge|iwo jima|japan surrenders|waterloo|bastille|civil war|fort sumter|actium|constantinople|hannibal|rubicon/i;

/** Day or night, read from the top of the scene's own sky gradient. */
function skyKind(scene: Scene): 'day' | 'night' | null {
  const bg = scene.background;
  let c: Color | null = null;
  if (bg instanceof Color) c = bg;
  else if (bg instanceof CanvasTexture && bg.image instanceof HTMLCanvasElement) {
    const d = bg.image.getContext('2d')?.getImageData(0, 0, 1, 1).data;
    if (d) c = new Color(d[0] / 255, d[1] / 255, d[2] / 255);
  }
  if (!c) return null;
  const lum = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  return lum < 0.3 ? 'night' : 'day';
}

/** Already has a moon (a bright ball high in the sky)? */
function hasMoon(scene: Scene): boolean {
  let found = false;
  scene.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && m.geometry instanceof SphereGeometry && m.material instanceof MeshBasicMaterial && m.position.y > 15) found = true;
  });
  return found;
}

/**
 * A cloud of bricks, built like a LEGO model of one: a wide base of 2-wide
 * bricks, narrower layers stepping up to a rounded top, a few bricks
 * nudged off the line so it never looks like a wall.
 */
function brickCloud(color: string, seed: number): Group {
  const g = new Group();
  const rand = (k: number) => {
    const x = Math.sin(seed * 91.7 + k * 13.3) * 43758.5;
    return x - Math.floor(x);
  };
  const base = 10 + Math.floor(rand(1) * 6); // studs wide at the bottom
  const layers = 3 + Math.floor(rand(2) * 2);
  for (let l = 0; l < layers; l++) {
    const width = Math.max(2, Math.round(base * (1 - l / (layers + 0.4)) ** 0.9));
    // Each layer in two or three bricks, with small gaps and depth offsets.
    let x = -width / 2 + (rand(l + 7) - 0.5) * 1.5;
    let left = width;
    let k = 0;
    while (left > 0) {
      const w = Math.min(left, 2 + Math.floor(rand(l * 11 + k) * 4));
      const d = 2 + Math.floor(rand(l * 5 + k + 3) * 2);
      const b = brick(w, d, 3, color);
      b.position.set((x + w / 2) * 0.4, l * 0.48, (rand(k + l * 9) - 0.5) * 0.5);
      g.add(b);
      x += w;
      left -= w;
      k++;
    }
  }
  // Bright plastic that holds its colour through the scene's haze.
  const day = color === '#ffffff';
  const mat = new MeshStandardMaterial({
    color, roughness: 0.4, fog: false,
    emissive: day ? '#dfe8f4' : '#283048', emissiveIntensity: day ? 0.45 : 0.4,
  });
  g.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh) {
      m.material = mat;
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  return g;
}

/** A LEGO gull: a white body brick, two grey wing plates that flap. */
function gull(): { group: Group; left: Group; right: Group } {
  const group = new Group();
  const white = plastic('#f2f3f2');
  const grey = plastic('#a0a5a9');
  const body = new Mesh(new CylinderGeometry(0.12, 0.09, 0.7, 8), white);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const head = new Mesh(new SphereGeometry(0.12, 8, 6), white);
  head.position.set(0, 0.06, 0.38);
  group.add(head);
  const wing = (side: number) => {
    const pivot = new Group();
    pivot.position.set(side * 0.08, 0.02, 0);
    const plate = new Mesh(new CylinderGeometry(0.02, 0.02, 0.01, 4), grey);
    void plate;
    const w = brick(2, 1, 1, '#a0a5a9', false);
    w.scale.set(0.55, 0.5, 0.6);
    w.position.set(side * 0.42, 0, 0);
    pivot.add(w);
    group.add(pivot);
    return pivot;
  };
  return { group, left: wing(-1), right: wing(1) };
}

interface Jump {
  fig: Object3D;
  t0: number;
  applied: number;
  arms: { left: Object3D; right: Object3D; dl: number; dr: number } | null;
}

/**
 * Add the sky and the play to a built scene. Returns a per-frame hook pair:
 * `before` (undo last frame's look-around and jumps, so the scene animates
 * from its own pose) and `after` (apply them again), plus pointer handlers
 * and a disposer.
 */
export function enrich(event: EventScene, title: string, canvas: HTMLCanvasElement) {
  const { scene, camera } = event;
  // A scene with its own moon is a night scene, whatever its sky's colour (the Tea Party's dusk).
  const kind = OWN_SKY.some((r) => r.test(title)) ? null : hasMoon(scene) ? 'night' : skyKind(scene);
  const fogFar = (scene.fog as { far?: number } | null)?.far ?? 200;
  const added: Object3D[] = [];
  const drifters: { o: Object3D; v: Vector3 }[] = [];
  const gulls: { g: ReturnType<typeof gull>; path: (t: number) => Vector3; phase: number }[] = [];

  // Where the camera looks at the start: the sky is set out in front of it.
  camera.updateMatrixWorld();
  const forward = camera.getWorldDirection(new Vector3());
  const flat = forward.clone().setY(0).normalize();
  const right = new Vector3().crossVectors(flat, new Vector3(0, 1, 0)).normalize();
  const pitch = Math.asin(Math.max(-1, Math.min(1, forward.y)));
  const fov = ((camera as PerspectiveCamera).fov * Math.PI) / 180;
  const at = (yaw: number, dist: number, elev: number) =>
    camera.position
      .clone()
      .addScaledVector(flat.clone().applyAxisAngle(new Vector3(0, 1, 0), yaw), dist * Math.cos(elev))
      .add(new Vector3(0, dist * Math.sin(elev), 0));

  // What is in the way between two points: the scene's own things, not what
  // this layer adds - so a cloud is never set inside a mountain, a gull never
  // flies through a mast, and the camera never swings into a wall.
  const solids: Object3D[] = scene.children.slice();
  const clearRay = new Raycaster();
  const blocked = (from: Vector3, to: Vector3, margin = 1): number | null => {
    const dir = to.clone().sub(from);
    const len = dir.length();
    clearRay.set(from, dir.normalize());
    clearRay.far = len + margin;
    for (const hit of clearRay.intersectObjects(solids, true)) {
      const o = hit.object as Mesh;
      if (o.isMesh && o.visible) return hit.distance;
    }
    return null;
  };

  if (kind) {
    // Not too deep in the scene's haze, or the fog greys them out.
    const dist = Math.min(fogFar * 0.42, 90);
    const clouds = kind === 'day' ? 6 : 3;
    for (let i = 0; i < clouds; i++) {
      const c = brickCloud(kind === 'day' ? '#ffffff' : '#56627e', i + 1);
      const yaw = -0.8 + (1.6 * (i + 0.5)) / clouds + Math.sin(i * 7.1) * 0.12;
      // In the upper part of the picture, all of each cloud in frame.
      const elev = pitch + fov * (0.14 + 0.16 * ((Math.sin(i * 3.7) + 1) / 2));
      const d = dist * (0.8 + 0.3 * ((i * 37) % 10) / 10);
      // Raise it until nothing of the scene stands between it and the camera (or leave it out).
      let e = elev;
      let tries = 0;
      while (tries < 6 && blocked(camera.position, at(yaw, d, e), d * 0.15) !== null) {
        e += fov * 0.08;
        tries++;
      }
      if (tries >= 6) continue;
      c.position.copy(at(yaw, d, e));
      c.scale.setScalar(dist / 26);
      c.lookAt(camera.position.x, c.position.y, camera.position.z);
      scene.add(c);
      added.push(c);
      drifters.push({ o: c, v: right.clone().multiplyScalar((dist / 110) * (0.25 + 0.15 * (i % 3))) });
    }
    if (kind === 'night') {
      // Stars, and a LEGO moon: a round studded plate, glowing a little.
      const n = 500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const p = at(-1.3 + Math.random() * 2.6, fogFar * 0.9, pitch + Math.random() * fov * 0.9);
        pos.set([p.x, p.y, p.z], i * 3);
      }
      const stars = new Points(
        new BufferGeometry().setAttribute('position', new BufferAttribute(pos, 3)),
        new PointsMaterial({ color: 0xfff6dd, size: 2.2, sizeAttenuation: false, map: softDot(), transparent: true, depthWrite: false, fog: false })
      );
      scene.add(stars);
      added.push(stars);
      if (!hasMoon(scene)) {
        const moon = new Group();
        const r = fogFar * 0.03;
        const disc = new Mesh(new CylinderGeometry(r, r, r * 0.25, 32), new MeshBasicMaterial({ color: '#f4efd8', fog: false }));
        disc.rotation.x = Math.PI / 2;
        moon.add(disc);
        // Its studs, in a ring and a cross, like a 4x4 round plate.
        for (const [x, y] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45], [0.33, 0.33], [-0.33, 0.33], [0.33, -0.33], [-0.33, -0.33]]) {
          const stud = new Mesh(new CylinderGeometry(r * 0.16, r * 0.16, r * 0.12, 14), new MeshBasicMaterial({ color: '#e6dfc2', fog: false }));
          stud.rotation.x = Math.PI / 2;
          stud.position.set(x * r, y * r, r * 0.18);
          moon.add(stud);
        }
        const glow = new Sprite(new SpriteMaterial({ map: softDot(), color: '#fff2c8', blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35, fog: false }));
        glow.scale.setScalar(r * 6);
        moon.add(glow);
        moon.position.copy(at(0.55, fogFar * 0.85, pitch + fov * 0.36));
        moon.lookAt(camera.position);
        scene.add(moon);
        added.push(moon);
      }
    } else if (!NO_BIRDS.test(title)) {
      // Gulls wheeling across the view, middle distance - only on paths clear of the scene.
      for (let i = 0; i < 4; i++) {
        const d = 26 + i * 7;
        const e = pitch + fov * (0.1 + 0.08 * i);
        const path = (t: number) => at(-0.9 + ((t * 0.05 + i * 0.27) % 1) * 1.8, d, e + Math.sin(t * 0.7 + i) * 0.02);
        let clear = true;
        for (let k = 0; k <= 12 && clear; k++) if (blocked(camera.position, at(-0.9 + (k / 12) * 1.8, d, e), 2) !== null) clear = false;
        if (!clear) continue;
        const g = gull();
        g.group.scale.setScalar(1.4);
        gulls.push({ g, phase: i * 1.7, path });
        scene.add(g.group);
        added.push(g.group);
      }
    }
  }

  // ---------------------------------------------------------- the play
  let yaw = 0;
  let pitchOff = 0;
  let wantYaw = 0;
  let wantPitch = 0;
  let dragging: { x: number; y: number; yaw: number; pitch: number } | null = null;
  let lastTouch = 0;
  const jumps: Jump[] = [];
  const base = { pos: camera.position.clone(), quat: camera.quaternion.clone() };
  const ray = new Raycaster();

  const figureAt = (e: PointerEvent | MouseEvent): Object3D | null => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    for (const hit of ray.intersectObjects(scene.children, true)) {
      let o: Object3D | null = hit.object;
      while (o && !o.userData.fig) o = o.parent;
      if (o) return o;
    }
    return null;
  };

  const onDown = (e: PointerEvent) => {
    dragging = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (dragging) {
      wantYaw = Math.max(-0.5, Math.min(0.5, dragging.yaw - ((e.clientX - dragging.x) / canvas.clientWidth) * 1.4));
      wantPitch = Math.max(-0.2, Math.min(0.15, dragging.pitch + ((e.clientY - dragging.y) / canvas.clientHeight) * 0.6));
      lastTouch = performance.now();
      canvas.style.cursor = 'grabbing';
    } else canvas.style.cursor = figureAt(e) ? 'pointer' : 'grab';
  };
  const onUp = (e: PointerEvent) => {
    const moved = dragging ? Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) : 99;
    dragging = null;
    lastTouch = performance.now();
    canvas.style.cursor = 'grab';
    if (moved < 6) {
      const fig = figureAt(e);
      if (fig && !jumps.some((j) => j.fig === fig)) {
        const parts = fig.userData.fig as { left: Object3D; right: Object3D };
        jumps.push({ fig, t0: performance.now(), applied: 0, arms: parts ? { left: parts.left, right: parts.right, dl: 0, dr: 0 } : null });
      }
    }
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.style.cursor = 'grab';

  /** Undo last frame's additions, so the scene's own update starts from its pose. */
  const before = () => {
    camera.position.copy(base.pos);
    camera.quaternion.copy(base.quat);
    for (const j of jumps) {
      j.fig.position.y -= j.applied;
      j.applied = 0;
      if (j.arms) {
        j.arms.left.rotation.x -= j.arms.dl;
        j.arms.right.rotation.x -= j.arms.dr;
        j.arms.dl = j.arms.dr = 0;
      }
    }
  };

  /** Apply the look-around and the jumps on top of the scene's frame. */
  const after = (t: number, dt: number) => {
    base.pos.copy(camera.position);
    base.quat.copy(camera.quaternion);
    // Drift back to the scene's own view a moment after letting go.
    if (!dragging && performance.now() - lastTouch > 1600) {
      wantYaw *= 0.94;
      wantPitch *= 0.94;
    }
    yaw += (wantYaw - yaw) * Math.min(1, dt * 8);
    pitchOff += (wantPitch - pitchOff) * Math.min(1, dt * 8);
    if (Math.abs(yaw) > 1e-4 || Math.abs(pitchOff) > 1e-4) {
      const dir = camera.getWorldDirection(new Vector3());
      const pivot = camera.position.clone().addScaledVector(dir, 16);
      const off = camera.position.clone().sub(pivot);
      off.applyAxisAngle(new Vector3(0, 1, 0), yaw);
      const side = new Vector3().crossVectors(off, new Vector3(0, 1, 0)).normalize();
      off.applyAxisAngle(side, pitchOff);
      // Never swing the camera into the scene: stop short of whatever is in the way.
      const want = pivot.clone().add(off);
      const hit = blocked(pivot, want, 0.6);
      if (hit !== null) want.copy(pivot).addScaledVector(off.normalize(), Math.max(1, hit - 0.6));
      camera.position.copy(want);
      camera.lookAt(pivot);
    }
    const now = performance.now();
    for (let i = jumps.length - 1; i >= 0; i--) {
      const j = jumps[i];
      const s = (now - j.t0) / 1000;
      if (s > 1.1) {
        jumps.splice(i, 1);
        continue;
      }
      // Two little hops, arms thrown up and waving.
      const hop = Math.abs(Math.sin((s / 1.1) * Math.PI * 2)) * 0.45 * (1 - s / 1.1);
      j.fig.position.y += hop;
      j.applied = hop;
      if (j.arms) {
        const up = -2.6 * Math.sin(Math.min(1, s / 0.25) * Math.PI * 0.5) * (s < 0.9 ? 1 : (1.1 - s) / 0.2);
        const wave = Math.sin(s * 22) * 0.35;
        j.arms.dl = up + wave;
        j.arms.dr = up - wave;
        j.arms.left.rotation.x += j.arms.dl;
        j.arms.right.rotation.x += j.arms.dr;
      }
    }
    // The sky moves: clouds drift, gulls flap along their arcs.
    for (const d of drifters) d.o.position.addScaledVector(d.v, dt);
    for (const g of gulls) {
      const p = g.path(t);
      g.g.group.lookAt(p.clone().add(right));
      g.g.group.position.copy(p);
      const flap = Math.sin(t * 9 + g.phase) * 0.7;
      g.g.left.rotation.z = flap;
      g.g.right.rotation.z = -flap;
    }
  };

  const dispose = () => {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    for (const o of added) o.removeFromParent();
  };

  return { before, after, dispose, kind };
}

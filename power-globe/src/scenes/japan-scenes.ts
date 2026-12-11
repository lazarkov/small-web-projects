import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';

import { bands, box, camPath, curvedRoof, flagPole, glow, gold, headwear, light, Panes, person, robe, round, slab, solid, walk, type Fig } from './asia-kit';
import { courtier, fuji, hall, JP, kabuto, nobori, pine, sakura, samurai, woodShip } from './japan-kit';
import { baseplate, brick, brickShip, mesh, plastic, smoke, smooth, softDot, spray, water } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * Japan in toy bricks: the eye-opening of the Great Buddha at Tōdai-ji, a
 * Heian court garden, the Mongol fleet and the typhoon, the fog lifting at
 * Sekigahara, Perry's Black Ships in Edo Bay, the first shinkansen past Mount
 * Fuji and the opening of the Tokyo Olympics.
 */

// ------------------------------------------------------------------ helpers

/** A sky that fades between two gradients (day to storm, fog to clear). */
function fadingSky(scene: Scene, a: [string, string], b: [string, string], fogNear: number, fogFar: number) {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const g = c.getContext('2d')!;
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  scene.background = tex;
  const fog = new Fog(new Color(a[1]), fogNear, fogFar);
  scene.fog = fog;
  const ca = a.map((x) => new Color(x));
  const cb = b.map((x) => new Color(x));
  const top = new Color();
  const hor = new Color();
  let last = -1;
  const set = (u: number) => {
    if (Math.abs(u - last) < 0.004) return;
    last = u;
    top.copy(ca[0]).lerp(cb[0], u);
    hor.copy(ca[1]).lerp(cb[1], u);
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#' + top.getHexString());
    grad.addColorStop(1, '#' + hor.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    tex.needsUpdate = true;
    fog.color.copy(hor);
  };
  set(0);
  return { set, fog };
}

/** Muzzle flashes: a pool of bright little spheres and a few point lights. */
function flashes(scene: Scene, n: number, color = '#ffd27a', size = 0.3, power = 20) {
  const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0.9, fog: false, toneMapped: false });
  const pool = Array.from({ length: n }, () => {
    const m = new Mesh(new SphereGeometry(size, 10, 8), mat);
    m.visible = false;
    scene.add(m);
    return { m, life: 0 };
  });
  const lights = Array.from({ length: Math.min(3, n) }, () => {
    const l = new PointLight(color, 0, 25, 1.5);
    scene.add(l);
    return l;
  });
  let next = 0;
  return {
    fire(at: Vector3, scale = 1) {
      const p = pool[next % n];
      const l = lights[next % lights.length];
      next++;
      p.m.position.copy(at);
      p.m.scale.setScalar(scale);
      p.m.visible = true;
      p.life = 0.12;
      l.position.copy(at);
      l.intensity = power * scale;
    },
    update(dt: number) {
      for (const p of pool) {
        if (!p.m.visible) continue;
        p.life -= dt;
        p.m.scale.multiplyScalar(1 + dt * 3);
        if (p.life <= 0) p.m.visible = false;
      }
      for (const l of lights) l.intensity *= 0.82;
    },
  };
}

/** Falling particles (rain, petals, snow): drop and drift through a box around a centre that can move. */
function fall(count: number, color: string, size: number, area: [number, number, number], speed: number, drift = 0, opacity = 0.8) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos.set([(Math.random() - 0.5) * area[0], Math.random() * area[1], (Math.random() - 0.5) * area[2]], i * 3);
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const mat = new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity, depthWrite: false });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    mat,
    update(dt: number, t: number) {
      for (let i = 0; i < count; i++) {
        let y = pos[i * 3 + 1] - speed * dt * (0.7 + 0.3 * ((i * 7) % 10) / 10);
        let x = pos[i * 3] + drift * dt + Math.sin(t * 1.3 + i) * 0.3 * dt;
        if (y < 0) y += area[1];
        if (x > area[0] / 2) x -= area[0];
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** A flat field of studs of mixed colours: a crowd or a tiled floor, as one instanced mesh. */
function dots(spots: [number, number, number][], colors: string[], r = 0.2, h = 0.5): InstancedMesh[] {
  return colors.map((c, ci) => {
    const mine = spots.filter((_, k) => k % colors.length === ci);
    const inst = new InstancedMesh(new CylinderGeometry(r, r, h, 8), plastic(c), Math.max(1, mine.length));
    const m = new Matrix4();
    mine.forEach(([x, y, z], k) => inst.setMatrixAt(k, m.makeTranslation(x, y + h / 2, z)));
    inst.count = mine.length;
    inst.castShadow = false;
    inst.receiveShadow = true;
    return inst;
  });
}

/** A rope as a line between points. */
function lines(pts: number[], color = '#2a2018', opacity = 0.8): LineSegments {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  return new LineSegments(g, new LineBasicMaterial({ color, transparent: true, opacity }));
}

/** A monk: saffron or grey robe over one shoulder, shaven head. */
function monk(parent: Object3D, color: string, x: number, y: number, z: number, ry = 0): Fig {
  const f = person(parent, color, null, color, x, y, z, ry);
  robe(f, color);
  f.group.add(box(0.5, 0.36, 0.06, color === '#F8BB3D' ? '#c8102e' : '#F8BB3D', 0, 0.82, 0.12).rotateZ(0.5));
  return f;
}

/** Sit a minifig cross-legged or kneeling (seiza): legs folded out of sight. */
function kneel(f: Fig): void {
  for (const leg of f.group.children.slice(0, 2)) {
    leg.rotation.x = -Math.PI / 2;
    leg.position.set(leg.position.x, 0.12, 0.18);
  }
  f.group.children[2].position.y = 0.15;
  f.group.position.y -= 0.42;
}

// -------------------------------------------------------- Tōdai-ji, 752

/**
 * The eye-opening of the Great Buddha: the hall open at the front, the bronze
 * Buddha on its lotus, monks in ranks holding the coloured cords that run up to
 * the brush, and the brush on the scaffold painting in the eyes.
 */
function todaiji(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#9FC3E9', '#FFF1DC'], ['#9FC3E9', '#FFF1DC'], 80, 260);
  sk.set(0);
  light(scene, '#fff4e2', '#8a7a5a', 1.0, 2.0, [-25, 45, 40], '#ffefd6', 45);
  scene.add(baseplate(260, '#A0BCAC'));
  scene.add(slab(60, 44, 0.16, '#E4CD9E', 0, 0, 4));
  // The great hall: back and side walls, posts, a vast two-tier roof; the front left open.
  const h = new Group();
  const W = 30;
  const D = 18;
  const H = 15;
  h.add(slab(W + 2, D + 2, 0.8, '#A0A5A9', 0, 0, 0));
  h.add(box(W, H, 0.6, '#F4F1EA', 0, 0.8, -D / 2));
  for (const s of [-1, 1]) h.add(box(0.6, H, D, '#F4F1EA', (s * W) / 2, 0.8, 0));
  for (let k = 0; k <= 7; k++) for (const z of [-D / 2 + 0.4, D / 2]) h.add(round(0.4, H, JP.wood, -W / 2 + (k * W) / 7, 0.8, z, 12));
  h.add(box(W + 1.2, 0.8, D + 1.2, JP.wood, 0, H + 0.8, 0));
  h.add(curvedRoof(W + 7, D + 6, 2.2, '#6C6E68', 0, H + 1.6, 0));
  h.add(box(W - 4, 3, D - 4, '#F4F1EA', 0, H + 2.6, 0), curvedRoof(W + 2, D + 2, 3.6, '#6C6E68', 0, H + 5.4, 0));
  for (const s of [-1, 1]) h.add(box(0.6, 1.0, 0.5, JP.gold, s * (W / 2 - 1), H + 8.8, 0));
  // Lattice windows high on the front, over the open doors.
  const lat = new Panes();
  for (let k = 0; k < 9; k++) lat.add(-W / 2 + 2 + k * 3.25, H - 1.5, D / 2 + 0.05, 2.6, 1.6);
  h.add(lat.build(plastic(JP.wood)));
  h.add(box(W, 0.6, 0.5, JP.wood, 0, H - 0.6, D / 2));
  h.position.set(0, 0, -14);
  scene.add(solid(h, 'hall', -W / 2, W / 2, -D / 2, D / 2, 0, H + 9));
  // The Buddha: a lotus pedestal of petals, a seated bronze body, a head with curls, a gold halo.
  const bronze = new MeshStandardMaterial({ color: '#b08850', metalness: 0.3, roughness: 0.4, emissive: '#3a2a10', emissiveIntensity: 0.2 });
  const B = new Group();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const p = mesh(new SphereGeometry(1.1, 10, 8), bronze, Math.cos(a) * 3.6, 1.6, Math.sin(a) * 3.6);
    p.scale.set(0.6, 1.2, 1);
    p.rotation.y = -a;
    B.add(p);
  }
  B.add(round(4, 1.4, bronze, 0, 0, 0, 24), round(3.8, 1.6, bronze, 0, 1.2, 0, 24));
  // Crossed legs, the body and robe folds.
  const lap = mesh(new CylinderGeometry(3.2, 3.4, 1.4, 20), bronze, 0, 3.5, 0.4);
  lap.scale.z = 0.7;
  B.add(lap);
  const body = mesh(new CylinderGeometry(1.8, 2.6, 4.2, 18), bronze, 0, 6.2, -0.2);
  body.scale.z = 0.7;
  B.add(body);
  B.add(mesh(new SphereGeometry(1.1, 14, 10), bronze, -1.9, 7.6, -0.2), mesh(new SphereGeometry(1.1, 14, 10), bronze, 1.9, 7.6, -0.2));
  // The right hand raised (fear not), the left open on the knee.
  const ra = box(0.7, 2.4, 0.7, bronze, 2.2, 5.0, 0.6);
  ra.rotation.x = -0.6;
  B.add(ra, box(0.8, 1.0, 0.25, bronze, 2.2, 6.9, 1.6));
  B.add(box(1.0, 0.25, 1.0, bronze, -1.8, 4.1, 1.6));
  B.add(round(0.7, 0.6, bronze, 0, 8.3, -0.2, 16));
  const head = new Group();
  head.position.set(0, 9.9, -0.1);
  head.add(mesh(new SphereGeometry(1.45, 20, 14), bronze));
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2 * 3.1;
    const yy = 0.4 + (k / 40) * 0.9;
    const rr = Math.sqrt(Math.max(0, 1.45 * 1.45 - yy * yy));
    head.add(mesh(new SphereGeometry(0.2, 8, 6), bronze, Math.cos(a) * rr, yy, Math.sin(a) * rr - 0.05));
  }
  head.add(mesh(new SphereGeometry(0.6, 12, 10), bronze, 0, 1.4, -0.1));
  for (const s of [-1, 1]) head.add(box(0.3, 1.3, 0.3, bronze, s * 1.45, -1.0, 0));
  // The eyes, blank until the brush paints them in.
  const eyeMat = new MeshStandardMaterial({ color: '#8a6a3a', metalness: 0.4, roughness: 0.4 });
  const inkMat = new MeshBasicMaterial({ color: '#15110d' });
  const eyes = [-1, 1].map((s) => {
    const e = mesh(new BoxGeometry(0.5, 0.1, 0.1), eyeMat, s * 0.5, 0.15, 1.42);
    head.add(e);
    return e;
  });
  B.add(head);
  const halo = new Group();
  halo.add(mesh(new CylinderGeometry(5.5, 5.5, 0.2, 40), gold()).rotateX(Math.PI / 2));
  halo.add(mesh(new TorusGeometry(5.5, 0.25, 8, 40), plastic(JP.gold)));
  for (let k = 0; k < 7; k++) halo.add(mesh(new SphereGeometry(0.6, 10, 8), gold(), Math.cos(k * 0.9 + 0.2) * 4.4, Math.sin(k * 0.9 + 0.2) * 4.4, 0.2));
  halo.position.set(0, 9.5, -2.3);
  B.add(halo);
  B.position.set(0, 0.8, -16);
  scene.add(solid(B, 'buddha', -4.2, 4.2, -3, 4, 0, 15));
  // The scaffold to the face, and the brush on its long handle.
  const scaf = new Group();
  for (const [x, z] of [[3.2, 3.2], [6.2, 3.2], [3.2, 5.8], [6.2, 5.8]]) scaf.add(round(0.12, 9.4, '#AA7D55', x, 0, z, 8));
  for (const y of [3.5, 6.4, 9.2]) scaf.add(box(3.4, 0.2, 2.9, '#AA7D55', 4.7, y, 4.5));
  scaf.add(solid(new Group(), 'scaffold', 3, 6.4, 3.1, 5.9, 0, 9.4));
  scaf.position.set(0, 0.8, -16);
  scene.add(scaf);
  const painter = monk(scaf, '#F8BB3D', 3.5, 9.4, 3.6, -2.2);
  const brush = new Group();
  brush.add(round(0.05, 3.0, JP.wood, 0, -3.0, 0, 6), mesh(new ConeGeometry(0.12, 0.4, 8), plastic(JP.black), 0, -3.15, 0).rotateX(Math.PI));
  brush.position.set(0.07, -0.4, 0.04);
  painter.right.add(brush);
  // The five coloured cords, from the brush down to the monks who hold them.
  const cordCols = ['#36AEBF', '#F2CD37', '#c8102e', '#FFFFFF', '#AC78BA'];
  const cordGroup = new Group();
  scene.add(cordGroup);
  // The congregation: ranks of monks before the Buddha, holding the cords; nobles in robes behind.
  const monks: Fig[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 10; c++) {
      const x = -9 + c * 2;
      if (Math.abs(x) < 1.5) continue;
      const f = monk(scene, r % 2 ? '#A0A5A9' : '#F8BB3D', x, 0.16, -3 + r * 2.2, Math.PI);
      monks.push(f);
    }
  }
  const cordHolders = monks.filter((_, k) => k % 7 === 0).slice(0, 5);
  const nobles: Fig[] = [];
  for (let c = 0; c < 9; c++) for (const side of [-1, 1]) {
    const n = courtier(scene, ['#AC78BA', '#c8102e', '#36AEBF', '#6074A1'][c % 4], side * (12 + (c % 3) * 1.6), 0.16, -6 + Math.floor(c / 3) * 2.4, -side * Math.PI / 2);
    nobles.push(n);
  }
  // The retired emperor Shōmu under a canopy on the right.
  const canopy = new Group();
  canopy.add(slab(4, 3, 0.4, '#c8102e', 0, 0, 0));
  for (const [x, z] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) canopy.add(round(0.08, 3.2, JP.gold, x, 0.4, z, 8));
  canopy.add(box(4.4, 0.2, 3.4, '#AC78BA', 0, 3.6, 0), curvedRoof(4.8, 3.8, 0.7, '#AC78BA', 0, 3.8, 0));
  canopy.position.set(15, 0.16, 2);
  scene.add(solid(canopy, 'canopy', -2.2, 2.2, -1.7, 1.7, 0, 4.5));
  const emperor = courtier(canopy, '#F2CD37', 0, 0.4, 0, -Math.PI / 2 - 0.4);
  kneel(emperor);
  // Incense burners and a bronze lantern in the court; drummers.
  const lantern = new Group();
  lantern.add(round(0.5, 1.2, bronze, 0, 0, 0, 8), round(0.2, 1.4, bronze, 0, 1.2, 0, 8), round(0.9, 1.4, bronze, 0, 2.6, 0, 8));
  lantern.add(mesh(new ConeGeometry(1.2, 0.8, 8), bronze, 0, 4.4, 0), mesh(new SphereGeometry(0.3, 8, 6), gold(), 0, 5.0, 0));
  lantern.add(round(0.55, 1.0, glow('#ffd27a'), 0, 2.8, 0, 8));
  lantern.position.set(0, 0.16, 6);
  lantern.scale.setScalar(0.7);
  scene.add(solid(lantern, 'lantern', -0.7, 0.7, -0.7, 0.7, 0, 3.5));
  const glowIn = new PointLight('#ffd9a0', 30, 40, 1.6);
  glowIn.position.set(0, 9, -6);
  scene.add(glowIn);
  const drummers = [-6, 6].map((x) => {
    const d = person(scene, '#c8102e', null, '#3a3530', x, 0.16, 9, x < 0 ? Math.PI / 2 : -Math.PI / 2);
    const drum = new Group();
    drum.add(round(0.6, 0.5, '#c8102e', 0, -0.25, 0, 18), round(0.62, 0.06, '#F2CD37', 0, 0.22, 0, 18), round(0.62, 0.06, '#F2CD37', 0, -0.28, 0, 18));
    drum.rotation.x = Math.PI / 2;
    drum.position.set(0, 0.9, 0.85);
    d.group.add(drum, box(0.1, 0.9, 0.1, JP.wood, 0, 0, 0.85));
    return d;
  });
  // Streamers on tall poles either side of the way.
  const streamers: Group[] = [];
  for (const x of [-7, 7, -11, 11]) {
    const p = nobori(['#36AEBF', '#F2CD37', '#c8102e', '#AC78BA'][Math.abs(x) % 4], null, 6);
    p.position.set(x, 0.16, 7 + Math.abs(x) * 0.3);
    p.rotation.y = x > 0 ? Math.PI : 0;
    scene.add(p);
    streamers.push(p);
  }
  for (const [x, z] of [[-24, 4], [24, -2], [-22, -20], [22, 12], [-26, 14]]) scene.add(pine(3.6, x).translateX(x).translateZ(z));
  const incense = smoke(240, '#E1D5ED', 1.4);
  scene.add(incense.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const cam = camPath([
    [0, [-6, 3.2, 30], [0, 6, -10]],
    [4.5, [-4, 5, 14], [0, 8, -14]],
    [8, [0.6, 9.2, -1], [0.6, 10.4, -15]],
    [12, [1.2, 10.6, -7.5], [0.2, 10.6, -15]],
  ]);
  const bw = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The brush moves to the eyes and paints them in, one then the other.
      // Aim the brush at one eye, then the other, with a little dabbing stroke.
      const reach = smooth(2.5, 5, t);
      const target = new Vector3(t < 7.1 ? -0.5 : 0.5, 10.85, -14.65);
      const sh = new Vector3();
      painter.right.getWorldPosition(sh);
      const dx = target.x - sh.x;
      const dz = target.z - sh.z;
      const want = Math.atan2(dx, dz);
      painter.group.rotation.y += (want - painter.group.rotation.y) * Math.min(1, dt * 4);
      const down = Math.atan2(sh.y - target.y, Math.hypot(dx, dz));
      const dab = 0.05 * Math.sin(t * 9) * smooth(5, 5.5, t) * (1 - smooth(8.8, 9.2, t));
      painter.right.rotation.x = -0.3 + (-Math.PI / 2 + down + 0.3 + dab) * reach * (1 - 0.6 * smooth(9.2, 10, t));
      painter.left.rotation.x = -0.8 * reach;
      const paintL = smooth(5.5, 7.0, t);
      const paintR = smooth(7.2, 8.8, t);
      eyes[0].material = paintL > 0.5 ? inkMat : eyeMat;
      eyes[1].material = paintR > 0.5 ? inkMat : eyeMat;
      eyes[0].scale.y = 0.2 + 0.8 * paintL;
      eyes[1].scale.y = 0.2 + 0.8 * paintR;
      // Cords from the brush to the holders.
      cordGroup.clear();
      brush.children[1].getWorldPosition(bw);
      cordHolders.forEach((f, k) => {
        const p = new Vector3();
        f.right.getWorldPosition(p);
        cordGroup.add(lines([bw.x, bw.y, bw.z, p.x, p.y - 0.3, p.z], cordCols[k % 5], 0.95));
      });
      cordHolders.forEach((f) => (f.right.rotation.x = -2.0));
      // The monks bow when the eyes open.
      const bow = smooth(9, 10, t);
      monks.forEach((f, k) => {
        if (cordHolders.includes(f)) return;
        f.left.rotation.x = f.right.rotation.x = -1.4 - 0.2 * bow;
        f.group.children[2].rotation.x = 0;
        f.group.position.y = 0.16;
        f.group.rotation.x = 0.25 * bow * (0.8 + 0.2 * Math.sin(k));
      });
      nobles.forEach((n) => (n.left.rotation.x = n.right.rotation.x = -1.2 * bow));
      drummers.forEach((d, k) => {
        d.left.rotation.x = -1.4 - 0.4 * Math.max(0, Math.sin(t * 7 + k));
        d.right.rotation.x = -1.4 - 0.4 * Math.max(0, Math.sin(t * 7 + k + Math.PI));
      });
      streamers.forEach((s, k) => (s.children[2].rotation.y = 0.15 * Math.sin(t * 1.6 + k)));
      if (Math.random() < 0.5) incense.emit(new Vector3(0, 3.8, 6), 1, new Vector3(0.15, 0.9, 0), 0.2);
      incense.update(dt, 6);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------- Heian court, 1008

/** A shinden: a raised hall on posts with a veranda and a cypress-bark roof; base at the origin. */
function shinden(w: number, d: number): Group {
  const g = new Group();
  const floor = 1.2;
  for (let k = 0; k <= Math.round(w / 2); k++) for (const z of [-d / 2, d / 2]) g.add(round(0.14, floor, JP.wood, -w / 2 + k * 2, 0, z, 8));
  g.add(slab(w + 2.4, d + 2.4, 0.3, '#AA7D55', 0, floor, 0));
  g.add(box(w, 3.2, 0.2, JP.plaster, 0, floor + 0.3, -d / 2));
  for (let k = 0; k <= Math.round(w / 2); k++) g.add(round(0.14, 3.2, JP.red, -w / 2 + k * 2, floor + 0.3, d / 2, 8));
  // Bamboo blinds rolled half down along the front.
  for (let k = 0; k < Math.round(w / 2); k++) g.add(box(1.8, 1.2, 0.06, '#E4CD9E', -w / 2 + 1 + k * 2, floor + 2.2, d / 2 - 0.1));
  // A rail round the veranda.
  g.add(box(w + 2.4, 0.08, 0.08, JP.red, 0, floor + 0.9, d / 2 + 1.15));
  for (let k = 0; k <= 8; k++) g.add(box(0.08, 0.6, 0.08, JP.red, -w / 2 - 1.2 + (k * (w + 2.4)) / 8, floor + 0.3, d / 2 + 1.15));
  g.add(curvedRoof(w + 3.6, d + 3.6, 1.6, '#8a5a32', 0, floor + 3.5, 0, '#5c3a21'));
  return solid(g, 'shinden', -w / 2 - 1.2, w / 2 + 1.2, -d / 2 - 1.2, d / 2 + 1.2, 0, 7);
}

/** The garden of a Heian palace: a lady writing on the veranda, poets, a dragon boat on the pond, blossom falling. */
function heianCourt(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#9FC3E9', '#FFE9D6'], ['#F8BB3D', '#FFD6C2'], 60, 220);
  light(scene, '#fff1e0', '#7a8a5a', 1.0, 2.0, [-30, 30, 30], '#ffe2c0', 40);
  scene.add(baseplate(240, '#A0BCAC'));
  // The pond, with an island and an arched red bridge.
  const pond = water(30, '#36AEBF', 0.04, 30, true);
  pond.mesh.scale.set(1, 1, 0.6);
  pond.mesh.position.set(2, 0.05, 10);
  scene.add(pond.mesh);
  scene.add(slab(30.6, 0.6, 0.2, '#A0A5A9', 2, 0, 10 - 9.3), slab(30.6, 0.6, 0.2, '#A0A5A9', 2, 0, 10 + 9.3));
  const island = new Group();
  island.add(round(2.6, 0.4, '#A0BCAC', 0, 0, 0, 20));
  island.add(pine(2.6, 4));
  island.position.set(10, 0, 13);
  scene.add(island);
  const bridge = new Group();
  for (let k = 0; k < 11; k++) {
    const u = (k - 5) / 5;
    bridge.add(box(0.75, 0.2, 2, JP.red, k * 0.72 - 3.6, 1.2 * (1 - u * u), 0));
    for (const z of [-1, 1]) bridge.add(box(0.08, 0.6, 0.08, JP.red, k * 0.72 - 3.6, 1.2 * (1 - u * u) + 0.2, z * 0.95));
  }
  const strollers = [[-0.3, '#36AEBF', false], [0.4, '#FF698F', true]].map(([z, c, lady]) => {
    const f = courtier(bridge, c as string, 0, 1.4, z as number, Math.PI / 2 + 0.3, lady as boolean);
    return f;
  });
  bridge.rotation.y = -0.7;
  bridge.position.set(6.4, 0, 9.8);
  scene.add(solid(bridge, 'bridge', -4, 4, -1, 1, 0, 2));
  // The main hall and a wing joined by a roofed corridor.
  const main = shinden(14, 7);
  main.position.set(-4, 0, -6);
  scene.add(main);
  const wing = shinden(8, 6);
  wing.position.set(15, 0, -3);
  wing.rotation.y = -0.5;
  scene.add(wing);
  for (const [x, z, s] of [[-14, 3, 1], [-11, 12, 7], [1, 4.5, 3], [20, 6, 5], [-16, -4, 2], [18, 16, 9]]) scene.add(sakura(2.6 + (s % 3) * 0.3, s).translateX(x).translateZ(z));
  for (const [x, z] of [[-20, -12], [24, -10], [-24, 8]]) scene.add(pine(3.4, x).translateX(x).translateZ(z));
  // On the veranda: the lady at her writing desk, women attendants, a courtier with a poem.
  const floor = 1.5;
  const lady = courtier(main, '#AC78BA', -2, floor, 2.4, 0, true);
  kneel(lady);
  main.add(box(1.3, 0.4, 0.6, '#5c3a21', -2, floor, 3.05), box(1.0, 0.03, 0.45, '#FFFFFF', -2, floor + 0.4, 3.05));
  const brushL = new Group();
  brushL.add(round(0.025, 0.4, JP.black, 0, 0, 0, 6));
  brushL.position.set(0.07, -0.4, 0.1);
  brushL.rotation.x = Math.PI / 2;
  lady.right.add(brushL);
  const attend = [[-4.0, 2.4, '#FF698F'], [0, 2.6, '#36AEBF'], [-4.2, 1.0, '#F8BB3D']].map(([x, z, c]) => {
    const f = courtier(main, c as string, x as number, floor, z as number, ((x as number) < -3 ? 0.6 : -0.6), true);
    kneel(f);
    return f;
  });
  const poets = [[2, 3.6, '#6074A1'], [4.2, 3.4, '#c8102e'], [3.2, 2.0, '#36AEBF']].map(([x, z, c]) => {
    const f = courtier(main, c as string, x as number, floor, z as number, -0.4);
    kneel(f);
    return f;
  });
  // A slip of poem paper the courtier holds up.
  const slip = box(0.2, 0.5, 0.02, '#FFF6E0', 0, 0, 0);
  slip.position.set(0.07, -0.55, 0.1);
  poets[0].right.add(slip);
  // Sheets of the tale piling up beside the desk.
  const sheets: Mesh[] = [];
  for (let k = 0; k < 8; k++) {
    const s = box(0.7, 0.02, 0.45, '#FFFFFF', -0.9, floor + 0.03 * k, 1.6);
    s.visible = false;
    main.add(s);
    sheets.push(s);
  }
  // The dragon-headed boat drifting on the pond with musicians.
  const boat = new Group();
  boat.add(box(4.4, 0.6, 1.6, '#c8102e', 0, 0, 0), box(4.2, 0.1, 1.4, '#E4CD9E', 0, 0.6, 0));
  const neck = box(0.5, 1.4, 0.5, '#36AEBF', 2.4, 0.3, 0);
  neck.rotation.z = -0.5;
  boat.add(neck, box(0.9, 0.5, 0.5, '#36AEBF', 3.1, 1.3, 0), box(0.3, 0.3, 0.3, JP.gold, 3.5, 1.7, 0));
  boat.add(box(0.8, 0.5, 0.06, '#36AEBF', -2.4, 0.6, 0).rotateZ(0.5));
  const canopy = new Group();
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) canopy.add(round(0.05, 1.8, JP.red, x, 0.7, z, 6));
  canopy.add(curvedRoof(2.6, 1.8, 0.4, '#c8102e', 0, 2.5, 0));
  boat.add(canopy);
  const musicians = [-0.8, 0.8].map((x) => {
    const f = courtier(boat, x < 0 ? '#F2CD37' : '#FFFFFF', x, 0.7, 0, 0);
    kneel(f);
    return f;
  });
  const flute = box(0.6, 0.04, 0.04, JP.black, 0, 1.3, 0.25);
  musicians[0].group.add(flute);
  const poler = person(boat, '#E4CD9E', null, '#3a3530', -1.8, 0.7, 0, Math.PI / 2);
  headwear(poler, 'conical', '#E4CD9E');
  poler.right.add(round(0.03, 3.4, JP.wood, 0.07, -2.2, 0.1, 6));
  scene.add(boat);
  const petals = fall(500, '#E4ADC8', 0.18, [60, 14, 40], 0.9, 0.6, 0.95);
  scene.add(petals.points);
  const lanterns: Mesh[] = [];
  for (const [x, z] of [[-12, 6], [-6, 6.6], [2, 6.8]]) {
    const l = new Group();
    l.add(round(0.08, 1.4, '#A0A5A9', 0, 0, 0, 6), box(0.5, 0.5, 0.5, '#A0A5A9', 0, 1.4, 0), curvedRoof(0.8, 0.8, 0.3, '#A0A5A9', 0, 1.9, 0));
    const lit = box(0.3, 0.3, 0.52, new MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffb347', emissiveIntensity: 0 }), 0, 1.5, 0);
    l.add(lit);
    lanterns.push(lit);
    l.position.set(x, 0, z);
    scene.add(solid(l, 'lantern', -0.4, 0.4, -0.4, 0.4, 0, 2.3));
  }
  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  const cam = camPath([
    [0, [16, 6, 26], [2, 2, 4]],
    [5, [2, 4.5, 14], [-4, 2.4, -1]],
    [9, [-3.4, 4.4, 4.0], [-6, 2.3, -3.4]],
    [12, [-7.6, 3.7, 2.4], [-5.8, 2.2, -3.4]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      sk.set(smooth(4, 12, t) * 0.7);
      pond.update(t);
      for (const l of lanterns) (l.material as MeshStandardMaterial).emissiveIntensity = 0.9 * smooth(6, 11, t);
      // The boat glides round the pond, bow-first.
      const a = 2.6 - t * 0.12;
      const bx = 2 + Math.cos(a) * 8.5;
      const bz = 10 + Math.sin(a) * 4.4;
      boat.position.set(bx, 0.15 + pond.height(bx, bz, t) * 0.5, bz);
      boat.rotation.y = Math.atan2(Math.cos(a) * 4.4, Math.sin(a) * 8.5) - Math.PI / 2 + Math.PI;
      poler.right.rotation.x = -0.6 + 0.3 * Math.sin(t * 1.4);
      musicians[1].left.rotation.x = musicians[1].right.rotation.x = -1.2 - 0.2 * Math.sin(t * 5);
      // The lady writes: her brush moves; sheets pile up beside her.
      lady.right.rotation.x = -1.1 + 0.08 * Math.sin(t * 7);
      lady.right.rotation.z = 0.1 * Math.sin(t * 2.3);
      sheets.forEach((s, k) => (s.visible = t > 1 + k * 1.2));
      // The poet raises his slip and reads; the women hide their smiles behind their sleeves.
      const read = smooth(5, 6, t);
      poets[0].right.rotation.x = -0.5 - 1.3 * read;
      attend.forEach((f, k) => (f.right.rotation.x = -0.3 - 1.4 * smooth(7 + k * 0.3, 8 + k * 0.3, t)));
      poets[1].left.rotation.x = -0.8 * smooth(8, 9, t);
      strollers[0].right.rotation.x = -1.6 * smooth(3, 4, t) * (1 - smooth(7, 8, t));
      strollers[1].group.rotation.y = Math.PI / 2 + 0.3 - 0.8 * smooth(3.5, 4.5, t);
      petals.update(dt, t);
      cam(camera, t);
    },
  };
}

// ---------------------------------------------------- the Mongol fleet, 1281

/**
 * Hakata Bay: samurai on the stone wall along the shore, the Mongol-Korean
 * fleet at anchor; the sky darkens, rain sweeps in, the swell builds and the
 * typhoon scatters the ships out to sea.
 */
function mongolInvasions(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#9FC3E9', '#E8EEF4'], ['#5d6b7a', '#9aa4ad'], 70, 260);
  const sun = light(scene, '#eaf2ff', '#36AEBF', 1.0, 2.0, [30, 45, 30], '#fff2dc', 55);
  const hemi = scene.children.find((o) => (o as HemisphereLight).isHemisphereLight) as HemisphereLight | undefined;
  const sea = water(400, '#36AEBF', 0.2, 90, true);
  scene.add(sea.mesh);
  // The beach and the stone wall (the genkō bōrui) along it; pines behind.
  scene.add(slab(160, 16, 1.2, '#E4CD9E', 0, -0.2, 20));
  const wall = new Group();
  for (let k = 0; k < 40; k++) wall.add(brick(10, 4, 5, k % 2 ? '#A0A5A9' : '#8f9499').translateX(-80 + k * 4 + 2));
  wall.position.set(0, 1.0, 16);
  scene.add(solid(wall, 'wall', -80, 80, -0.8, 0.8, 0, 1.2));
  for (let k = 0; k < 14; k++) scene.add(pine(3.6 + (k % 3) * 0.6, k).translateX(-60 + k * 9).translateZ(31 + (k % 2) * 3).translateY(1.0));
  // Samurai along the top of the wall, banners up; archers.
  const guards: Fig[] = [];
  const banners: Group[] = [];
  for (let k = 0; k < 18; k++) {
    const x = -20 + k * 2.3;
    const f = samurai(scene, k % 3 ? '#c8102e' : '#6074A1', null, x, 1.8, 16, Math.PI);
    f.group.rotation.y = Math.PI;
    guards.push(f);
    if (k % 4 === 0) {
      const b = nobori(k % 8 ? '#FFFFFF' : '#c8102e', JP.black, 4);
      b.position.set(x + 0.8, 1.8, 16.5);
      b.rotation.y = Math.PI;
      scene.add(b);
      banners.push(b);
    }
  }
  // The fleet: many wooden ships with dark sails, at anchor in the bay, well apart.
  const ships: { s: ReturnType<typeof woodShip>; x: number; z: number; k: number; dir: number }[] = [];
  const spots: [number, number][] = [[-24, -2], [-10, -8], [5, -3], [19, -9], [32, -2], [-36, -20], [-18, -24], [0, -21], [16, -28], [34, -20], [-30, -40], [-6, -42], [20, -46], [44, -38], [-50, -32], [52, -14]];
  spots.forEach(([x, z], k) => {
    const s = woodShip(9 + (k % 3), k % 2 ? '#6C6E68' : '#AA7D55', k % 3 ? '#5c3a21' : '#8a5a32');
    scene.add(s.group);
    ships.push({ s, x, z, k, dir: -0.4 + (k % 5) * 0.2 });
    // A few crewmen on the near ships.
    if (k < 5) for (const cx of [-2, 1.5]) headwear(person(s.group, '#AC78BA', null, '#3a3530', cx, s.deckY, 0.4, Math.PI / 2), 'helmet', '#6C6E68');
  });
  // Rain as short slanting streaks round the camera.
  const RN = 1500;
  const rpos = new Float32Array(RN * 6);
  const rseed = Array.from({ length: RN }, () => [(Math.random() - 0.5) * 70, Math.random() * 26, (Math.random() - 0.5) * 50]);
  const rgeo = new BufferGeometry();
  rgeo.setAttribute('position', new BufferAttribute(rpos, 3));
  const rmat = new LineBasicMaterial({ color: '#dfe6ee', transparent: true, opacity: 0 });
  const rain = new LineSegments(rgeo, rmat);
  rain.frustumCulled = false;
  scene.add(rain);
  const spume = spray(600, '#FFFFFF', 0.3);
  scene.add(spume.points);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 600);
  let flash = 0;
  const cam = camPath([
    [0, [-6, 4.6, 21], [6, 2, -8]],
    [5, [6, 5.5, 24], [4, 3, -10]],
    [12, [14, 7, 27], [0, 3, -16]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    exposure: () => 1 + flash,
    update(t, dt) {
      const storm = smooth(2.5, 7, t);
      sk.set(storm);
      sun.intensity = 2.0 - 1.5 * storm;
      if (hemi) hemi.intensity = 1.0 - 0.45 * storm;
      sea.mesh.scale.y = 1 + 2.6 * storm;
      sea.update(t * (1 + storm));
      rmat.opacity = 0.6 * smooth(3.5, 6, t);
      rain.position.set(camera.position.x, 0, camera.position.z - 18);
      for (let i = 0; i < RN; i++) {
        const r = rseed[i];
        r[1] -= dt * 24;
        r[0] += dt * 9;
        if (r[1] < 0) r[1] += 26;
        if (r[0] > 35) r[0] -= 70;
        rpos.set([r[0], r[1], r[2], r[0] - 0.35, r[1] + 0.9, r[2]], i * 6);
      }
      rgeo.attributes.position.needsUpdate = true;
      // Lightning now and then once the storm is up.
      flash *= Math.exp(-dt * 10);
      if (storm > 0.6 && Math.random() < dt * 0.9) flash = 1.6;
      const hs = sea.mesh.scale.y;
      ships.forEach(({ s, x, z, k, dir }) => {
        // Driven out to sea and scattered by the wind, each its own way.
        const drift = storm * storm * 4.5 * (t - 3);
        const px = x + Math.sin(dir) * Math.max(0, drift) * 0.6;
        const pz = z - Math.max(0, drift);
        const y = sea.height(px, pz, t * (1 + storm)) * hs;
        s.group.position.set(px, y - 0.7, pz);
        s.group.rotation.y = dir * storm + Math.PI / 2 + 0.4 * Math.sin(k);
        s.group.rotation.z = (sea.height(px + 3, pz, t) - sea.height(px - 3, pz, t)) * hs * 0.06 + Math.sin(t * 1.7 + k) * 0.12 * storm;
        s.group.rotation.x = Math.sin(t * 1.3 + k * 2) * 0.16 * storm;
        // Sails torn away bit by bit.
        const torn = smooth(5 + (k % 5) * 0.6, 7 + (k % 5) * 0.6, t);
        s.sail.scale.set(1, 1 - 0.7 * torn, 1 - 0.3 * torn);
        s.sail.rotation.y = Math.sin(t * 3 + k) * 0.3 * storm;
        if (storm > 0.4 && Math.random() < 0.3 * storm) spume.burst(new Vector3(px + (Math.random() - 0.5) * 8, y, pz + (Math.random() - 0.5) * 3), 2, 3 + 3 * storm);
      });
      spume.update(dt, -1);
      // The samurai on the wall brace into the wind; banners stream.
      guards.forEach((f, k) => {
        f.group.rotation.x = -0.08 * storm;
        f.left.rotation.x = -0.4 - 0.6 * storm;
        f.right.rotation.x = -0.4 - 0.4 * storm + 0.1 * Math.sin(t * 3 + k);
      });
      banners.forEach((b, k) => (b.rotation.z = -0.15 * storm + 0.05 * Math.sin(t * 6 + k)));
      cam(camera, t);
      if (storm > 0.3) camera.position.y += Math.sin(t * 19) * 0.04 * storm;
    },
  };
}

// --------------------------------------------------------- Sekigahara, 1600

/** A block of samurai in ranks with banners, facing +z in its own frame. */
function regiment(parent: Object3D, cols: number, rows: number, armourC: string, bannerC: string, mark: string | null, mounted = 0) {
  const g = new Group();
  const men: Fig[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const f = samurai(g, armourC, bannerC, (c - (cols - 1) / 2) * 1.0, 0, -r * 1.1, 0, mark);
      // Spears (yari) at the slope.
      f.right.add(round(0.03, 3.2, JP.wood, 0.07, -1.6, 0.05, 6), mesh(new ConeGeometry(0.06, 0.3, 4), plastic('#E4E4E4'), 0.07, 1.75, 0.05));
      f.right.rotation.x = -0.25;
      men.push(f);
    }
  }
  for (let k = 0; k < Math.max(2, Math.round(cols / 3)); k++) {
    const b = nobori(bannerC, mark, 4.2);
    b.position.set((k / Math.max(1, Math.round(cols / 3) - 1) - 0.5) * cols * 0.9, 0, -rows * 1.1);
    g.add(b);
  }
  parent.add(g);
  return { group: g, men, mounted };
}

/** A command post: a curtained enclosure (maku) with the lord's crest, the general on his stool, a war fan. */
function commandPost(crestC: string, clothC = '#FFFFFF') {
  const g = new Group();
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const side = box(5, 1.6, 0.06, clothC, 0, 0.5, 0);
    side.position.set(Math.cos(a) * 2.5 * 0.71 * 1.414 * 0.7, 0.5, Math.sin(a) * 1.75);
  }
  // Three sides of curtain, open to the front (+z).
  g.add(box(5, 1.6, 0.06, clothC, 0, 0.5, -2.5), box(0.06, 1.6, 5, clothC, -2.5, 0.5, 0), box(0.06, 1.6, 5, clothC, 2.5, 0.5, 0));
  for (const [x, z, ry] of [[0, -2.46, 0], [-2.46, 0, Math.PI / 2], [2.46, 0, -Math.PI / 2]] as [number, number, number][]) {
    const c = mesh(new CylinderGeometry(0.5, 0.5, 0.04, 16), plastic(crestC), x, 1.3, z);
    c.rotation.set(Math.PI / 2, 0, 0);
    c.rotation.y = ry;
    const holder = new Group();
    holder.add(c);
    holder.rotation.y = ry;
    holder.position.set(x, 0, z);
    c.position.set(0, 1.3, 0.04);
    g.add(holder);
  }
  for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) g.add(round(0.06, 2.3, JP.wood, x, 0, z, 6));
  return solid(g, 'camp', -2.6, 2.6, -2.6, 2.6, 0, 2.4);
}

/**
 * The pass at Sekigahara: morning fog lifting off the valley to show the two
 * armies drawn up, gunsmoke along the front; then Kobayakawa's men on Mount
 * Matsuo turn and come down on the Western army's flank.
 */
function sekigahara(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#dfe6ea', '#F4F4F2'], ['#9FC3E9', '#FFF1DC'], 4, 40);
  light(scene, '#f2f2ee', '#6a7a5a', 1.1, 1.9, [-25, 40, 30], '#fff0d8', 55);
  scene.add(baseplate(300, '#A0BCAC'));
  // Paddies and a stream across the valley floor; hills on either side.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) scene.add(slab(7.6, 5.6, 0.1, (i + j) % 2 ? '#DFEEA5' : '#b9cf8a', -22 + i * 8 + (j % 2) * 2, 0, 18 + j * 6));
  const hillMat = (k: number) => (k % 2 ? '#4b7a3c' : '#3e6e3a');
  const hills: [number, number, number, number][] = [];
  const hillH = (x: number, z: number) => {
    let h = 0;
    for (const [hx, hz, r, n] of hills) {
      const d = Math.hypot(x - hx, z - hz);
      let k = 0;
      while (k < n && r * (1 - k / n) + 1 > d) k++;
      h = Math.max(h, k * 0.9);
    }
    return h;
  };
  const hill = (x: number, z: number, r: number, steps: number) => {
    hills.push([x, z, r, steps]);
    const g = new Group();
    for (let k = 0; k < steps; k++) g.add(round(r * (1 - k / steps) + 1, 0.9, hillMat(k), 0, k * 0.9, 0, 20));
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  };
  hill(40, -14, 14, 9); // Mount Matsuo, on the right
  hill(-44, -24, 18, 10);
  hill(-6, -60, 30, 12);
  for (const [x, z] of [[46, -8], [44, -22], [32, -22], [50, -16], [-38, -14], [-46, -20], [-52, -30], [-34, -28], [-10, -40], [6, -44]]) scene.add(pine(3.2, x).translateX(x).translateZ(z).translateY(hillH(x, z)));
  // The Eastern army (Tokugawa: white banners, black crest) on the left-near side, the Western across.
  const east = [
    regiment(scene, 8, 3, '#3a3530', '#FFFFFF', JP.black),
    regiment(scene, 7, 3, '#6074A1', '#FFFFFF', '#6074A1'),
    regiment(scene, 7, 3, '#3a3530', '#36AEBF', JP.white),
  ];
  const west = [
    regiment(scene, 8, 3, '#c8102e', '#FFFFFF', '#c8102e'),
    regiment(scene, 7, 3, '#AC78BA', '#AC78BA', '#FFFFFF'),
    regiment(scene, 7, 3, '#c8102e', '#3a3530', '#FFFFFF'),
  ];
  const eastAt: [number, number][] = [[-14, 10], [-2, 12], [10, 10]];
  const westAt: [number, number][] = [[-14, -6], [-2, -8], [10, -6]];
  east.forEach((r, k) => {
    r.group.position.set(eastAt[k][0], 0.1, eastAt[k][1]);
    r.group.rotation.y = Math.PI;
  });
  west.forEach((r, k) => r.group.position.set(westAt[k][0], 0.1, westAt[k][1]));
  // Kobayakawa on Mount Matsuo (orange banners), facing the valley.
  const koba = regiment(scene, 6, 3, '#F8BB3D', '#F8BB3D', JP.black);
  koba.group.position.set(34, 0, -9);
  koba.group.rotation.y = -Math.PI / 2;
  // Ieyasu's command post behind the Eastern lines.
  const post = commandPost(JP.black);
  post.position.set(-4, 0.1, 24);
  scene.add(post);
  const ieyasu = samurai(post, '#3a3530', null, 0, 0, 0, 0);
  kabuto(ieyasu, '#3a3530', '#F2CD37');
  const fan = new Group();
  fan.add(mesh(new CylinderGeometry(0.4, 0.4, 0.03, 12, 1, false, 0, Math.PI * 0.8), plastic(JP.gold)));
  fan.position.set(0.07, -0.45, 0.1);
  fan.rotation.x = Math.PI / 2;
  ieyasu.right.add(fan);
  for (const x of [-1.4, 1.4]) samurai(post, '#3a3530', null, x, 0, -1, 0);
  // Gunsmoke along the front.
  const gunsmoke = smoke(500, '#F4F4F2', 2.2);
  scene.add(gunsmoke.points);
  const fl = flashes(scene, 10);
  const mist = smoke(300, '#F4F4F2', 9);
  scene.add(mist.points);
  for (let k = 0; k < 140; k++) mist.emit(new Vector3((Math.random() - 0.5) * 80, 0.5 + Math.random() * 3, (Math.random() - 0.5) * 60 - 2), 1, new Vector3(0.4, 0.02, 0), 2);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 600);
  const cam = camPath([
    [0, [-26, 16, 40], [0, 2, 0]],
    [5, [-10, 11, 36], [4, 2, -2]],
    [9, [8, 10, 26], [16, 3, -4]],
    [12, [18, 9, 18], [18, 2, -6]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // The fog lifts.
      const clear = smooth(0.5, 6, t);
      sk.set(clear);
      sk.fog.near = 4 + clear * 70;
      sk.fog.far = 40 + clear * 240;
      (mist.points.material as PointsMaterial).opacity = 0.7 * (1 - clear);
      mist.update(dt * 0.3, 1e9);
      // The lines edge forward and halt short of each other, then trade volleys.
      const adv = smooth(1, 5, t);
      east.forEach((r, k) => {
        r.group.position.z = eastAt[k][1] - 2.5 * adv;
        r.men.forEach((m, j) => (m.group.position.y = walk(m, adv * 2.5 * 3, j, 0.4 * (adv > 0 && adv < 1 ? 1 : 0), false)));
      });
      west.forEach((r, k) => {
        r.group.position.z = westAt[k][1] + 2.0 * adv;
        r.men.forEach((m, j) => (m.group.position.y = walk(m, adv * 2 * 3, j, 0.4 * (adv > 0 && adv < 1 ? 1 : 0), false)));
      });
      if (t > 3 && Math.random() < 0.5) {
        const side = Math.random() < 0.5;
        const p = new Vector3(-18 + Math.random() * 32, 1.2, side ? 6 : -2);
        fl.fire(p, 0.8);
        gunsmoke.emit(p, 3, new Vector3(0.6, 0.4, side ? -0.6 : 0.6), 0.6);
      }
      gunsmoke.update(dt, 6);
      fl.update(dt);
      // Kobayakawa turns: down the hill onto the Western flank, stopping short of it.
      const turnK = smooth(6, 7, t);
      const down = smooth(7, 11, t);
      koba.group.rotation.y = -Math.PI / 2 - 0.5 * turnK;
      koba.group.position.set(34 - 14 * down, 0.1, -9 + 1.5 * down);
      koba.group.updateMatrixWorld();
      const wp = new Vector3();
      koba.men.forEach((m, j) => {
        m.group.position.y = 0;
        m.group.getWorldPosition(wp);
        m.group.position.y = hillH(wp.x, wp.z) + walk(m, down * 30, j, 0.42 * (down > 0 && down < 1 ? 1 : 0), false);
      });
      koba.group.children.forEach((c) => {
        if (koba.men.some((m) => m.group === c)) return;
        c.position.y = 0;
        c.getWorldPosition(wp);
        c.position.y = hillH(wp.x, wp.z);
      });
      // The Western regiment on that flank turns to face them.
      west[2].group.rotation.y = 0.9 * smooth(8.5, 10, t);
      ieyasu.right.rotation.x = -0.5 - 1.6 * smooth(6.5, 7.5, t);
      cam(camera, t);
    },
  };
}

// ------------------------------------------------------ the Black Ships, 1853

/** A paddle steam frigate, hull painted black: two masts, a tall funnel, paddle boxes. Bow toward +x. */
function steamFrigate(len = 18) {
  const g = new Group();
  const slices = Math.round(len / 0.8);
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 0.8;
    const u = k / (slices - 1);
    const bow = Math.max(0, (u - 0.7) / 0.3);
    const beam = Math.max(2, Math.round(11 * (1 - 0.8 * bow * bow)));
    for (let layer = 0; layer < 4; layer++) {
      const b = brick(2, Math.max(2, beam - (layer === 0 ? 3 : 0)), 3, layer === 3 ? '#FFFFFF' : '#3a3530', layer === 3);
      if (layer === 3) b.children[0].scale.y = 0.4;
      b.position.set(x, layer * 0.48, 0);
      g.add(b);
    }
    const deck = brick(2, beam, 1, '#E4CD9E');
    deck.position.set(x, 1.92, 0);
    g.add(deck);
  }
  const deckY = 2.08;
  // Gun ports along the white band.
  const ports = new Panes();
  for (let k = 0; k < 10; k++) for (const s of [-1, 1]) ports.add(-len / 2 + 2.5 + k * 1.4, 1.65, s * 2.21, 0.4, 0.3, 0, 0.04);
  g.add(ports.build(plastic(JP.black)));
  // Paddle boxes amidships.
  const wheels: Group[] = [];
  for (const s of [-1, 1]) {
    const pb = mesh(new CylinderGeometry(1.8, 1.8, 0.9, 20, 1, false, Math.PI / 2, Math.PI), plastic('#3a3530'), 0, 1.4, s * 2.65);
    pb.geometry.rotateX(Math.PI / 2);
    g.add(pb);
    const w = new Group();
    for (let k = 0; k < 8; k++) {
      const p = box(0.15, 1.6, 0.6, '#5c3a21', 0, -1.6, 0);
      const holder = new Group();
      holder.add(p);
      holder.rotation.z = (k / 8) * Math.PI * 2;
      w.add(holder);
    }
    w.position.set(0, 1.4, s * 2.6);
    g.add(w);
    wheels.push(w);
  }
  // The funnel, masts and yards with furled sails, bowsprit.
  g.add(round(0.55, 4.5, '#3a3530', 0.6, deckY, 0, 16), round(0.6, 0.3, '#A0A5A9', 0.6, deckY + 4.5, 0, 16));
  for (const [x, hh] of [[len * 0.28, 10], [-len * 0.25, 9]] as [number, number][]) {
    g.add(round(0.14, hh, JP.wood, x, deckY, 0, 8));
    for (const [y, w] of [[0.5, 5], [0.8, 3.4]] as [number, number][]) {
      const yard = box(0.12, 0.12, w, JP.wood, x, deckY + hh * y, 0);
      g.add(yard);
      const furled = mesh(new CylinderGeometry(0.15, 0.15, w * 0.85, 8), plastic('#F4F1EA'), x, deckY + hh * y - 0.15, 0);
      furled.rotation.x = Math.PI / 2;
      g.add(furled);
    }
  }
  const bs = round(0.1, 5, JP.wood, len / 2 + 1.4, deckY + 0.6 - 2.5, 0, 6);
  bs.rotation.z = -Math.PI / 2 + 0.3;
  g.add(bs);
  // A plain striped ensign at the stern.
  const ens = flagPole(bands(['#c8102e', '#FFFFFF', '#c8102e', '#FFFFFF', '#c8102e'], 1.4, 0.9), 2.2, JP.wood);
  ens.children[2].add(box(0.6, 0.5, 0.07, '#6074A1', 0.3, -0.25, 0));
  ens.position.set(-len / 2 + 0.6, deckY, 0);
  g.add(ens);
  g.add(lines([len * 0.28, deckY + 10, 0, len / 2 + 3.6, deckY + 1.2, 0, -len * 0.25, deckY + 9, 0, len * 0.28, deckY + 10, 0, -len * 0.25, deckY + 9, 0, -len / 2, deckY + 0.5, 0]));
  solid(g, 'frigate', -len / 2, len / 2 + 3, -3.4, 3.4, 0, 13);
  return { group: g, wheels, deckY, funnel: new Vector3(0.6, deckY + 4.9, 0) };
}

/** A small Japanese guard boat: a long hull, oarsmen, a banner at the stern. Bow toward +x. */
function guardBoat(banner: string) {
  const g = new Group();
  g.add(box(5, 0.5, 1.3, '#AA7D55', 0, 0, 0), box(1, 0.5, 0.8, '#AA7D55', 2.9, 0.15, 0), box(4.8, 0.1, 1.1, '#E4CD9E', 0, 0.5, 0));
  const rowers: Fig[] = [];
  for (const x of [-1.2, 0, 1.2]) {
    const f = person(g, '#6074A1', null, '#3a3530', x, 0.6, 0, -Math.PI / 2);
    headwear(f, 'hair', JP.black);
    kneel(f);
    f.group.position.y = 0.6 - 0.42;
    f.right.add(round(0.03, 2.4, JP.wood, 0.07, -1.3, 0.2, 6));
    rowers.push(f);
  }
  const officer = samurai(g, '#3a3530', null, -2.0, 0.6, 0, Math.PI / 2);
  const nb = nobori(banner, JP.black, 2.4);
  nb.position.set(-2.4, 0.6, 0.4);
  g.add(nb);
  return { group: g, rowers, officer };
}

/** Edo Bay, 8 July 1853: the black steamers come in bow-first, smoke streaming; guard boats and crowds on the shore at Uraga. */
function blackShips(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#9FC3E9', '#FFF4E4'], ['#9FC3E9', '#FFF4E4'], 90, 360);
  sk.set(0);
  light(scene, '#eaf2ff', '#36AEBF', 1.0, 2.2, [40, 40, 20], '#fff2dc', 60);
  const sea = water(420, '#36AEBF', 0.15, 90, true);
  scene.add(sea.mesh);
  // Fuji far across the bay.
  const f = fuji(55, 30);
  f.position.set(-70, -0.5, -190);
  scene.add(f);
  // The shore at Uraga: a stone quay, houses, a watchtower, a crowd, a battery of old cannon.
  const shore = new Group();
  shore.add(slab(120, 30, 0.8, '#A0BCAC', 0, -0.2, 0), slab(120, 3, 0.9, '#A0A5A9', 0, -0.2, -15));
  for (let k = 0; k < 9; k++) shore.add(hall(5, 4, 2, '#6C6E68', JP.plaster).translateX(-40 + k * 8).translateZ(4 + (k % 2) * 3).translateY(0.6));
  const tower = new Group();
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tower.add(round(0.12, 6, JP.wood, x, 0, z, 6));
  tower.add(slab(2.6, 2.6, 0.2, '#AA7D55', 0, 6, 0), curvedRoof(3.2, 3.2, 0.8, '#6C6E68', 0, 7.8, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) tower.add(round(0.08, 1.6, JP.wood, x, 6.2, z, 6));
  tower.add(round(0.35, 0.6, '#AA7D55', 0, 6.6, 0, 12));
  tower.position.set(14, 0.6, -6);
  shore.add(solid(tower, 'tower', -1.3, 1.3, -1.3, 1.3, 0, 9));
  const watcher = person(shore, '#6074A1', null, '#3a3530', 14, 6.8, -5.6, Math.PI);
  headwear(watcher, 'hair', JP.black);
  const crowd: Fig[] = [];
  for (let k = 0; k < 34; k++) {
    const x = -30 + (k % 17) * 3.3 + (k > 16 ? 1.6 : 0);
    const z = -11 + (k > 16 ? 2.2 : 0);
    const p = person(shore, ['#6074A1', '#A0A5A9', '#E4CD9E', '#AA7D55', '#AC78BA'][k % 5], null, '#3a3530', x, 0.6, z, Math.PI);
    if (k % 3 === 0) headwear(p, 'conical', '#E4CD9E');
    else headwear(p, 'hair', JP.black);
    crowd.push(p);
  }
  for (let k = 0; k < 6; k++) {
    const c = samurai(shore, '#3a3530', '#FFFFFF', -4 + k * 2.2, 0.6, -13.4, Math.PI, JP.black);
    crowd.push(c);
  }
  for (const x of [-8, 6]) {
    const gun = new Group();
    gun.add(box(1.2, 0.5, 1.8, '#5c3a21', 0, 0, 0), round(0.22, 2.0, '#3a3530', 0, 0.75, 0.8, 10).rotateX(Math.PI / 2 - 0.1));
    gun.position.set(x, 0.6, -13);
    shore.add(gun);
  }
  for (const [x, z] of [[-48, 8], [-20, 12], [30, 10], [44, 4], [24, -4]]) shore.add(pine(4, x).translateX(x).translateZ(z).translateY(0.6));
  shore.rotation.y = 0;
  shore.position.set(0, 0, 34);
  scene.add(shore);
  // The squadron: two steam frigates towing ahead of two sloops, bow-first up the bay.
  const steamers = [steamFrigate(20), steamFrigate(18)];
  const sloops = [0, 1].map(() => brickShip({ sails: 'furled', hull: '#3a3530' }));
  steamers.forEach((s) => scene.add(s.group));
  sloops.forEach((s) => scene.add(s.group));
  const lanes = [
    { x0: -44, z: -2, v: 3.6 },
    { x0: -62, z: -16, v: 3.6 },
    { x0: -70, z: -6, v: 3.6 },
    { x0: -88, z: -20, v: 3.6 },
  ];
  const sailors: Fig[] = [];
  for (const s of steamers) for (const x of [-6, -2, 3, 6]) {
    const p = person(s.group, '#6074A1', '#FFFFFF', '#FFFFFF', x, s.deckY, x % 2 ? 1.2 : -1.2, 0);
    sailors.push(p);
  }
  const boats = [0, 1, 2, 3].map((k) => {
    const b = guardBoat(k % 2 ? '#FFFFFF' : '#c8102e');
    scene.add(b.group);
    return b;
  });
  const coal = smoke(500, '#6C6E68', 2.4);
  scene.add(coal.points);
  const wake = spray(500, '#FFFFFF', 0.25);
  scene.add(wake.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 700);
  const cam = camPath([
    [0, [10, 5, 30], [-24, 5, -6]],
    [5, [2, 3.4, 21], [-14, 5, -6]],
    [12, [-12, 6, 23], [-4, 5, -8]],
  ]);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      sea.update(t);
      const pos = (k: number) => {
        const l = lanes[k];
        return l.x0 + l.v * t;
      };
      [...steamers.map((s) => s.group), ...sloops.map((s) => s.group)].forEach((g, k) => {
        const x = pos(k);
        const z = lanes[k].z;
        g.position.set(x, sea.height(x, z, t) * 0.6 - 0.6, z);
        g.rotation.z = (sea.height(x + 4, z, t) - sea.height(x - 4, z, t)) * 0.05;
        g.rotation.x = Math.sin(t * 0.8 + k) * 0.015;
      });
      steamers.forEach((s, k) => {
        s.wheels.forEach((w) => (w.rotation.z -= dt * 3.0));
        if (Math.random() < 0.6) coal.emit(s.group.localToWorld(s.funnel.clone()), 1, new Vector3(-2.2, 1.2, 0.4), 0.4);
        if (Math.random() < 0.6) for (const side of [-1, 1]) wake.burst(s.group.localToWorld(new Vector3(0, 0.4, side * 3.2)), 1, 1.4);
        if (Math.random() < 0.5) wake.burst(s.group.localToWorld(new Vector3(9 + k, 0.3, 0)), 1, 1.6);
      });
      coal.update(dt, 5);
      wake.update(dt, -0.4);
      // The guard boats row out alongside and keep their distance.
      boats.forEach((b, k) => {
        const x = -16 + k * 9 + t * 0.9;
        const z = 14 + (k % 2) * 3;
        b.group.position.set(x, sea.height(x, z, t) * 0.6, z);
        b.group.rotation.y = 0.2;
        b.rowers.forEach((r, j) => (r.right.rotation.x = -1.2 + 0.5 * Math.sin(t * 3 + j * 0.2)));
        b.officer.right.rotation.x = -1.6 * smooth(4 + k, 5 + k, t);
      });
      // The crowd points and stirs; the lookout rings the bell.
      crowd.forEach((c, k) => {
        c.right.rotation.x = -1.8 * smooth(2 + (k % 6) * 0.4, 3 + (k % 6) * 0.4, t) + 0.15 * Math.sin(t * 3 + k);
        c.group.position.y = 0.6 + Math.max(0, Math.sin(t * 5 + k * 1.3)) * 0.12 * smooth(3, 4, t);
      });
      watcher.right.rotation.x = -1.6 + 0.5 * Math.sin(t * 10);
      cam(camera, t);
    },
  };
}

// -------------------------------------------------------- the shinkansen, 1964

/** A 0 Series car: white body, a blue stripe under the windows, a bullet nose on the lead car. Along +x. */
function bulletCar(len: number, nose: 0 | 1 | -1) {
  const g = new Group();
  const white = plastic('#FFFFFF');
  const blue = new MeshStandardMaterial({ color: '#2a4fa0', roughness: 0.32 });
  const glass = new MeshStandardMaterial({ color: '#2a3550', roughness: 0.2, metalness: 0.4 });
  g.add(box(len, 1.6, 2.2, white, 0, 0.7, 0));
  const roofGeo = new CylinderGeometry(1.1, 1.1, len, 16, 1, false, 0, Math.PI);
  roofGeo.rotateZ(Math.PI / 2);
  const roof = mesh(roofGeo, white, 0, 2.3, 0);
  roof.scale.y = 0.45;
  g.add(roof);
  g.add(box(len + 0.02, 0.4, 2.22, blue, 0, 0.85, 0), box(len + 0.02, 0.1, 2.22, blue, 0, 1.45, 0));
  const win = new Panes();
  for (let k = 0; k < Math.floor(len / 1.1); k++) for (const s of [-1, 1]) win.add(-len / 2 + 0.8 + k * 1.1, 1.95, s * 1.11, 0.7, 0.45, 0, 0.03);
  g.add(win.build(glass));
  g.add(box(len - 0.4, 0.5, 1.8, '#6C6E68', 0, 0.2, 0));
  const wheels: Mesh[] = [];
  for (const x of [-len / 2 + 1.4, -len / 2 + 2.4, len / 2 - 2.4, len / 2 - 1.4]) for (const s of [-1, 1]) {
    const w = mesh(new CylinderGeometry(0.35, 0.35, 0.15, 12), plastic('#3a3530'), x, 0.15, s * 0.85);
    w.rotation.x = Math.PI / 2;
    g.add(w);
    wheels.push(w);
  }
  if (nose) {
    // The bullet nose: a long half-ellipsoid, its blue skirt, and the windscreen on top.
    const n = new Group();
    const cone = mesh(new SphereGeometry(1, 20, 12, 0, Math.PI), white);
    cone.rotation.y = Math.PI / 2;
    cone.scale.set(1.1, 0.95, 3.0);
    n.add(cone);
    const skirt = mesh(new SphereGeometry(1, 20, 8, 0, Math.PI, Math.PI / 2, 0.45), blue);
    skirt.rotation.y = Math.PI / 2;
    skirt.scale.set(1.12, 0.97, 3.02);
    n.add(skirt);
    const ws = box(0.9, 0.35, 1.5, glass, 0.6, 0.62, 0);
    ws.rotation.z = -0.35;
    n.add(ws);
    n.add(mesh(new SphereGeometry(0.25, 12, 8), plastic('#E4E4E4'), 2.85, -0.1, 0));
    n.position.set(nose * (len / 2), 1.5, 0);
    if (nose < 0) n.rotation.y = Math.PI;
    g.add(n);
  }
  g.add(box(0.6, 0.4, 0.3, '#6C6E68', -len / 4, 2.75, 0));
  return { group: g, wheels };
}

/** 1 October 1964: tea fields and paddies under Mount Fuji; a white-and-blue train rushes past on its viaduct. */
function shinkansen(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#8fb8e6', '#FFF4E4'], ['#8fb8e6', '#FFF4E4'], 120, 520);
  sk.set(0);
  light(scene, '#eaf2ff', '#6a8a5a', 1.05, 2.2, [-40, 50, 40], '#fff2dc', 70);
  scene.add(baseplate(500, '#A0BCAC'));
  const fj = fuji(80, 46);
  fj.position.set(10, -1, -230);
  scene.add(fj);
  // The viaduct: a long deck on piers, rails, catenary masts.
  const track = new Group();
  const L = 520;
  track.add(box(L, 0.6, 4, '#A0A5A9', 0, 3.4, 0));
  for (let k = 0; k < 52; k++) track.add(box(1, 3.4, 2.2, '#A0A5A9', -L / 2 + k * 10 + 5, 0, 0));
  for (const s of [-0.75, 0.75]) track.add(box(L, 0.12, 0.12, '#6C6E68', 0, 4.0, s));
  track.add(box(L, 0.5, 0.15, '#A0A5A9', 0, 4.0, 1.95), box(L, 0.5, 0.15, '#A0A5A9', 0, 4.0, -1.95));
  for (let k = 0; k < 52; k++) {
    const x = -L / 2 + k * 10 + 2;
    track.add(box(0.25, 4.5, 0.25, '#6C6E68', x, 4.0, -2.3), box(0.15, 0.15, 3.0, '#6C6E68', x, 8.0, -1.0));
  }
  track.add(box(L, 0.04, 0.04, '#3a3530', 0, 7.55, 0));
  track.position.z = 0;
  scene.add(track);
  // Paddies and tea rows near the track; farmhouses; a road with a little car.
  for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) {
    const x = -90 + i * 12;
    const z = 8 + j * 9;
    if ((i + j) % 3 === 0) {
      for (let r = 0; r < 4; r++) scene.add(brick(25, 2, 2, '#4b8a3c').translateX(x).translateZ(z - 3 + r * 2));
    } else scene.add(slab(11, 8, 0.1, (i + j) % 2 ? '#DFEEA5' : '#b9cf8a', x, 0, z));
  }
  for (let i = 0; i < 18; i++) scene.add(slab(14, 12, 0.1, i % 2 ? '#DFEEA5' : '#A0BCAC', -90 + i * 16, 0, -14));
  for (const [x, z] of [[-30, 22], [18, 30], [40, -18], [-14, -22], [80, -20], [120, -24], [150, -18], [100, 32]]) scene.add(hall(5, 4, 2, '#6C6E68', JP.plaster).translateX(x).translateZ(z));
  for (const [x, z] of [[-40, 30], [-2, 34], [30, 24], [-50, -20], [10, -26], [50, 14], [70, -12], [96, -10], [130, -12], [160, -26], [176, -10]]) scene.add(pine(4, x).translateX(x).translateZ(z));
  const people: Fig[] = [];
  for (const [x, z, c] of [[-6, 10, '#E4CD9E'], [-4.5, 10.6, '#6074A1'], [-3, 10, '#c8102e'], [6, 9, '#FFFFFF'], [7, 9.8, '#F2CD37']] as [number, number, string][]) {
    const p = person(scene, c, null, '#3a3530', x, 0.1, z, Math.PI);
    headwear(p, x < 0 ? 'conical' : 'hair', x < 0 ? '#E4CD9E' : JP.black);
    p.group.rotation.y = Math.PI;
    people.push(p);
  }
  // The train: twelve cars would be 300 m; six do here.
  const train = new Group();
  const cars: ReturnType<typeof bulletCar>[] = [];
  const CL = 10;
  for (let k = 0; k < 6; k++) {
    const c = bulletCar(CL - 0.3, k === 0 ? 1 : k === 5 ? -1 : 0);
    c.group.position.x = -k * CL;
    train.add(c.group);
    cars.push(c);
  }
  train.position.set(-200, 4.1, -0.2);
  scene.add(train);
  const dust = smoke(200, '#FFFFFF', 1.6);
  scene.add(dust.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 800);
  const V = 24;
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      // In from the left at speed, past the farmers, the camera picking it up and running alongside.
      const nose = -120 + V * t;
      train.position.x = nose;
      for (const c of cars) for (const w of c.wheels) w.rotation.y += dt * 30;
      people.forEach((p, k) => {
        const near = smooth(-40, -10, nose - p.group.position.x);
        p.right.rotation.x = -2.6 * near + 0.4 * Math.sin(t * 9 + k) * near;
        p.group.rotation.y = Math.PI + Math.atan2(nose - 20 - p.group.position.x, 10) * near * 0.5;
      });
      if (Math.random() < 0.6) dust.emit(new Vector3(nose - 60, 4.6, (Math.random() - 0.5) * 3), 1, new Vector3(4, 0.4, 0), 1);
      dust.update(dt, 2);
      // The camera: low by the paddies, then panning, then running with the nose, Fuji behind.
      const follow = smooth(4.5, 7, t);
      const cx = -6 + follow * (nose - 2 + 6 - (-6)) * 1;
      const p0 = new Vector3(-6, 1.8, 18);
      const p1 = new Vector3(nose + 8, 6.5, 14);
      camera.position.copy(p0).lerp(p1, follow);
      const l0 = new Vector3(Math.max(-30, Math.min(nose, 20)), 4, 0);
      const l1 = new Vector3(nose - 10, 5, -20);
      const look = l0.lerp(l1, follow);
      void cx;
      camera.lookAt(look);
    },
  };
}

// ------------------------------------------------------ the Tokyo Olympics, 1964

/** 10 October 1964: the stadium full, the teams marching round the track, the torch carried up to the cauldron, doves released. */
function tokyoOlympics(aspect: number): EventScene {
  const scene = new Scene();
  const sk = fadingSky(scene, ['#6fa8e6', '#EAF4FF'], ['#6fa8e6', '#EAF4FF'], 120, 500);
  sk.set(0);
  light(scene, '#eaf2ff', '#8a7a5a', 1.05, 2.3, [-30, 60, 40], '#fff4e4', 70);
  scene.add(baseplate(400, '#A0BCAC'));
  // The field and the cinder track: a stadium oval.
  const RX = 26;
  const RZ = 16;
  const ovalPts = (r: number, s = 1) => {
    const g = new Mesh(new CylinderGeometry(1, 1, 0.2, 64), plastic('#c47a4a'));
    g.scale.set(RX * r, s, RZ * r);
    return g;
  };
  const trk = ovalPts(1.0);
  trk.position.y = 0.1;
  scene.add(trk);
  const field = new Mesh(new CylinderGeometry(1, 1, 0.24, 64), plastic('#4b8a3c'));
  field.scale.set(RX - 4, 1, RZ - 4);
  field.position.y = 0.12;
  scene.add(field);
  // Lane lines.
  for (let k = 1; k < 4; k++) {
    const ring = new Mesh(new TorusGeometry(1, 0.012, 4, 80), plastic('#FFFFFF'));
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(RX - 4 + k, RZ - 4 + k, 1);
    ring.position.y = 0.22;
    scene.add(ring);
  }
  // The stands: stepped tiers all round, packed with spectators (studs), open in a gap where the torch steps rise.
  const spots: [number, number, number][] = [];
  const tiers = 14;
  const GAP = 0.1;
  const standMat = new MeshStandardMaterial({ color: '#A0A5A9', side: DoubleSide, roughness: 0.6 });
  const floorMat = new MeshStandardMaterial({ color: '#E4E4E4', side: DoubleSide, roughness: 0.6 });
  for (let k = 0; k < tiers; k++) {
    const r = 1.12 + k * 0.05;
    const y = k * 0.7;
    // The riser of each tier, and its floor, both open where the torch steps come up.
    const ring = new Mesh(new CylinderGeometry(1, 1, 0.7, 96, 1, true, GAP, Math.PI * 2 - 2 * GAP), standMat);
    ring.scale.set(RX * r, 1, RZ * r);
    ring.position.y = y + 0.35;
    scene.add(ring);
    const fg = new RingGeometry(r, r + 0.05, 96, 1, Math.PI * 1.5 + GAP, Math.PI * 2 - 2 * GAP);
    fg.rotateX(-Math.PI / 2);
    const fl = new Mesh(fg, floorMat);
    fl.scale.set(RX, 1, RZ);
    fl.position.y = y + 0.7;
    fl.receiveShadow = true;
    scene.add(fl);
    const n = 190;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      if (Math.abs(a - Math.PI / 2) < 0.14) continue;
      spots.push([Math.cos(a) * RX * (r + 0.025), y + 0.7, Math.sin(a) * RZ * (r + 0.025)]);
    }
  }
  const crowdMeshes = dots(spots, ['#FFFFFF', '#F2CD37', '#c8102e', '#36AEBF', '#6074A1', '#E4CD9E'], 0.22, 0.55);
  crowdMeshes.forEach((m) => scene.add(m));
  // Outer wall to close the bowl.
  const outer = new Mesh(new CylinderGeometry(1, 1, tiers * 0.7 + 1, 72, 1, true), new MeshStandardMaterial({ color: '#E4E4E4', side: DoubleSide, roughness: 0.6 }));
  outer.scale.set(RX * (1.12 + tiers * 0.05 + 0.04), 1, RZ * (1.12 + tiers * 0.05 + 0.04));
  outer.position.y = (tiers * 0.7 + 1) / 2;
  scene.add(outer);
  // The torch steps, up through the gap to the cauldron on its pillar.
  const steps = new Group();
  const SN = 16;
  const stepRun = 0.62 * (RZ * 0.05 / 0.7);
  for (let k = 0; k < SN; k++) steps.add(box(2.4, (k + 1) * 0.62, stepRun + 0.01, '#FFFFFF', 0, 0, k * stepRun));
  steps.position.set(0, 0, RZ * 1.1);
  scene.add(solid(steps, 'steps', -1.2, 1.2, 0, SN * stepRun, 0, SN * 0.62));
  const topY = SN * 0.62;
  const topZ = RZ * 1.1 + (SN - 1) * stepRun;
  const cauldron = new Group();
  cauldron.add(round(0.6, 1.2, '#A0A5A9', 0, 0, 0, 16), mesh(new CylinderGeometry(1.4, 0.6, 1.0, 20), new MeshStandardMaterial({ color: '#6b5a3a', metalness: 0.6, roughness: 0.3 }), 0, 1.7, 0));
  cauldron.position.set(0, topY, topZ + 1.1);
  scene.add(cauldron);
  const flame = new Group();
  const fm = new MeshBasicMaterial({ color: '#ff9a3c', transparent: true, opacity: 0.9 });
  const fm2 = new MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.95 });
  for (let k = 0; k < 5; k++) flame.add(mesh(new ConeGeometry(0.75 - k * 0.1, 2.0 + k * 0.3, 10), k % 2 ? fm2 : fm, (k - 2) * 0.22, 1.0, (k % 2) * 0.2));
  flame.position.set(0, topY + 2.2, topZ + 1.1);
  flame.scale.setScalar(0.01);
  scene.add(flame);
  const fireLight = new PointLight('#ffb347', 0, 40, 1.5);
  fireLight.position.set(0, topY + 4, topZ + 1.1);
  scene.add(fireLight);
  // The torchbearer: white vest and shorts.
  const runner = person(scene, '#FFFFFF', null, '#FFFFFF', 8, 0.2, RZ - 2, 0);
  headwear(runner, 'hair', JP.black);
  const torch = new Group();
  torch.add(round(0.05, 0.6, '#A0A5A9', 0, 0, 0, 8));
  const tflame = mesh(new ConeGeometry(0.16, 0.5, 8), fm, 0, 0.8, 0);
  torch.add(tflame);
  torch.position.set(0.07, -0.4, 0.05);
  torch.rotation.x = Math.PI;
  runner.right.add(torch);
  // Teams on the field in blocks behind their flag-bearers (plain coloured flags).
  const teams: { g: Group; men: Fig[] }[] = [];
  const teamColors = [['#c8102e', '#FFFFFF'], ['#6074A1', '#FFFFFF'], ['#F2CD37', '#36AEBF'], ['#4b8a3c', '#FFFFFF'], ['#FFFFFF', '#c8102e'], ['#AC78BA', '#F2CD37']];
  teamColors.forEach(([jacket, flagC]) => {
    const g = new Group();
    const men: Fig[] = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) men.push(person(g, jacket, null, '#FFFFFF', (c - 1.5) * 0.8, 0, -r * 0.9 - 1.2, 0));
    const bearer = person(g, jacket, null, '#3a3530', 0, 0, 0, 0);
    const fl = flagPole(bands([flagC, jacket], 1.0, 0.7), 2.4, '#d6d6d6');
    fl.position.set(0.07, -0.4, 0.05);
    bearer.right.add(fl);
    bearer.right.rotation.x = -0.4;
    men.push(bearer);
    scene.add(g);
    teams.push({ g, men });
  });
  // The host team, last in: red jackets, white trousers, Japan's flag.
  const hosts = new Group();
  const hostMen: Fig[] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) hostMen.push(person(hosts, '#c8102e', null, '#FFFFFF', (c - 2) * 0.8, 0, -r * 0.9 - 1.2, 0));
  const hb = person(hosts, '#c8102e', null, '#FFFFFF', 0, 0, 0, 0);
  const hf = bands(['#FFFFFF'], 1.2, 0.8);
  hf.add(round(0.24, 0.08, '#c8102e', 0.6, -0.4, 0.0, 16).rotateX(Math.PI / 2));
  const hfp = flagPole(hf, 2.4, '#d6d6d6');
  hfp.position.set(0.07, -0.4, 0.05);
  hb.right.add(hfp);
  hb.right.rotation.x = -0.4;
  hostMen.push(hb);
  scene.add(hosts);
  // The doves, and coloured balloons.
  const doveGeo = new BufferGeometry();
  const DN = 300;
  const dpos = new Float32Array(DN * 3).fill(-999);
  doveGeo.setAttribute('position', new BufferAttribute(dpos, 3));
  const doves = new Points(doveGeo, new PointsMaterial({ color: '#FFFFFF', size: 0.5, map: softDot(), transparent: true, depthWrite: false }));
  doves.frustumCulled = false;
  scene.add(doves);
  const dvel = Array.from({ length: DN }, (_, k) => new Vector3(Math.cos(k * 2.4) * (1 + (k % 5) * 0.5), 3 + (k % 7) * 0.6, Math.sin(k * 2.4) * (1 + (k % 5) * 0.5)));
  const camera = new PerspectiveCamera(46, aspect, 0.1, 600);
  const cam = camPath([
    [0, [-34, 16, 34], [0, 0, 0]],
    [4, [-16, 7, 6], [0, 2, 16]],
    [7.5, [12, 8, 12], [0, topY * 0.6, topZ - 4]],
    [12, [13, 14, 8], [0, topY + 2, topZ + 1]],
  ]);
  const lap = (s: number): [number, number, number] => {
    const a = s / ((RX + RZ) * 0.5 * 0.95);
    const x = Math.cos(a) * (RX - 2);
    const z = Math.sin(a) * (RZ - 2);
    const nx = -Math.sin(a) * (RX - 2);
    const nz = Math.cos(a) * (RZ - 2);
    return [x, z, Math.atan2(nx, nz)];
  };
  return {
    scene,
    camera,
    duration: 12,
    update(t) {
      // The teams march anticlockwise round the track, spaced out.
      const march = 1.3 * t;
      [...teams.map((x) => ({ g: x.g, men: x.men })), { g: hosts, men: hostMen }].forEach(({ g, men }, k) => {
        const s = march - k * 7 + 18;
        const [x, z, h] = lap(s);
        g.position.set(x, 0.2, z);
        g.rotation.y = h;
        men.forEach((m, j) => (m.group.position.y = walk(m, s * 1.0, j, 0.38, true) + 0));
      });
      // The runner: round the near bend to the foot of the steps, then up them.
      const r1 = smooth(0, 3.5, t);
      const up = smooth(3.5, 8, t);
      let rx: number;
      let ry: number;
      let rz: number;
      if (up <= 0) {
        rx = 8 - 8 * r1;
        rz = RZ - 1 + (RZ * 1.1 - 0.5 - (RZ - 1)) * r1;
        ry = 0.2;
      } else {
        const sIdx = up * (SN - 1);
        rx = 0;
        rz = RZ * 1.1 + sIdx * stepRun;
        ry = (Math.floor(sIdx + 0.5) + 1) * 0.62;
      }
      const prev = runner.group.position.clone();
      runner.group.position.set(rx, ry, rz);
      runner.group.rotation.y = up > 0 ? 0 : Math.atan2(rx - prev.x, rz - prev.z) || 0;
      walk(runner, t * 4, 0, up < 1 ? 0.6 : 0, false);
      runner.right.rotation.x = up >= 1 ? -2.6 : -2.9;
      runner.left.rotation.x = up >= 1 ? 0 : -0.6 * Math.sin(t * 8);
      // Light the cauldron.
      const lit = smooth(8.6, 9.4, t);
      flame.scale.setScalar(0.01 + lit * (1 + 0.08 * Math.sin(t * 20)));
      flame.children.forEach((c, k) => (c.scale.y = 1 + 0.15 * Math.sin(t * 13 + k)));
      fireLight.intensity = 60 * lit;
      tflame.scale.setScalar(1 + 0.2 * Math.sin(t * 25));
      // Doves rise from the field after the flame.
      for (let i = 0; i < DN; i++) {
        const age = t - 9.3 - (i % 30) * 0.03;
        if (age < 0) continue;
        const v = dvel[i];
        dpos.set([v.x * age * 2, 1 + v.y * age + Math.sin(age * 9 + i) * 0.2, v.z * age * 1.4], i * 3);
      }
      doveGeo.attributes.position.needsUpdate = true;
      // The crowd bobs.
      crowdMeshes.forEach((m, k) => (m.position.y = Math.max(0, Math.sin(t * 6 + k)) * 0.08 * (1 + lit)));
      cam(camera, t);
    },
  };
}


export const SCENES: SceneDef[] = [
  { test: /^the great buddha of t[oō]dai-ji$/i, build: todaiji, caption: 'Tōdai-ji, Nara · the eye-opening of the Great Buddha, 752' },
  { test: /^the tale of genji$/i, build: heianCourt, caption: 'A palace garden in Heian-kyō · c. 1008' },
  { test: /^the mongol invasions$/i, build: mongolInvasions, caption: 'Hakata Bay · the typhoon of August 1281' },
  { test: /^sekigahara$/i, build: sekigahara, caption: 'Sekigahara · morning, 21 October 1600' },
  { test: /^the black ships$/i, build: blackShips, caption: 'Off Uraga, Edo Bay · 8 July 1853' },
  { test: /^the shinkansen$/i, build: shinkansen, caption: 'The Tōkaidō Shinkansen below Mount Fuji · 1 October 1964' },
  { test: /^the tokyo olympics$/i, build: tokyoOlympics, caption: 'The National Stadium, Tokyo · 10 October 1964' },
];

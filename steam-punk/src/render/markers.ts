import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler,
  ExtrudeGeometry, IcosahedronGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Quaternion, Scene, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { Game } from '../game/game';
import { buildPois } from '../game/pois';
import type { Poi } from '../game/progress';

/**
 * In-world 3D markers over points of interest, in the style of the pickup gems: bright pastel,
 * floating and bobbing, a different little model per kind (pistol, onigiri, ramen bowl, train, red
 * cross, police badge, "!", gear, skull, space invader, microphone, torii, gift box, shopping bag,
 * museum, book). One InstancedMesh per model, so a dozen-odd draw calls whatever the count; only
 * markers within VIEW_R of the camera focus are written. Locked ones are greyed with a padlock.
 * Also draws the map waypoint (a beam with a bobbing arrow) and clears it when the player arrives.
 */

const VIEW_R = 120;
const CAP = 48;
const ARRIVE_R = 8;
/** Tilted back so the face looks up at the high camera (it sits south of the player, looking down). */
const TILT = -0.95;

const _m = new Matrix4();
const _r = new Matrix4();
const _s = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _one = new Vector3(1, 1, 1);
const _c = new Color();
const WHITE = new Color('#ffffff');
const GREY = new Color('#a8a4c4');

// ------------------------------------------------------------------ model building
type Part = [BufferGeometry, string, Matrix4?];
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y, z);
function model(parts: Part[]): BufferGeometry {
  const gs = parts.map(([g0, col, m]) => {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.deleteAttribute('uv');
    if (m) g.applyMatrix4(m);
    _c.set(col);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
    g.setAttribute('color', new BufferAttribute(a, 3));
    return g;
  });
  const out = mergeGeometries(gs, false)!;
  out.computeBoundingSphere();
  return out;
}
const extrude = (s: Shape, depth: number, bevel = 0.05) => {
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const poly = (pts: number[]) => { const s = new Shape(); s.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); s.closePath(); return s; };
const star = (n: number, r0: number, r1: number) => {
  const p: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i * Math.PI) / n, r = i & 1 ? r1 : r0; p.push(Math.cos(a) * r, Math.sin(a) * r); }
  return poly(p);
};
/** Pixel grid (rows of '#') as merged boxes, centred, `px` metres per cell. */
const pixels = (rows: string[], px: number, depth: number) => {
  const gs: BufferGeometry[] = [];
  const h = rows.length, w = rows[0].length;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch !== '#') return;
    gs.push(new BoxGeometry(px, px, depth).translate((x - (w - 1) / 2) * px, ((h - 1) / 2 - y) * px, 0).toNonIndexed());
  }));
  return mergeGeometries(gs, false)!;
};

function buildModels(): Record<string, BufferGeometry> {
  const BRASS = '#e8b54a', INK = '#2a1a4a';
  // Pistol: brass barrel, pink frame, ink grip.
  const pistol = model([
    [extrude(poly([-0.9, 0.15, 0.75, 0.15, 0.75, 0.48, -0.9, 0.48]), 0.26), BRASS],
    [extrude(poly([-0.9, -0.05, 0.25, -0.05, 0.25, 0.15, -0.9, 0.15]), 0.3), '#ff5c7a'],
    [extrude(poly([-0.85, -0.05, -0.35, -0.05, -0.5, -0.85, -0.95, -0.85]), 0.32), INK],
    [extrude(poly([-0.2, -0.05, 0.05, -0.05, 0.05, -0.35, -0.35, -0.35, -0.35, -0.2, -0.2, -0.2]), 0.12, 0), '#ff5c7a'],
    [new CylinderGeometry(0.1, 0.1, 0.4, 8), BRASS, M(0.25, 0.62, 0, 0, 0, 0)],
  ]);
  // Onigiri: a rounded white triangle with a nori band.
  const tri = new Shape();
  tri.moveTo(0, 0.85); tri.quadraticCurveTo(0.12, 0.92, 0.22, 0.75); tri.lineTo(0.8, -0.35); tri.quadraticCurveTo(0.88, -0.62, 0.6, -0.62);
  tri.lineTo(-0.6, -0.62); tri.quadraticCurveTo(-0.88, -0.62, -0.8, -0.35); tri.lineTo(-0.22, 0.75); tri.quadraticCurveTo(-0.12, 0.92, 0, 0.85);
  const onigiri = model([
    [extrude(tri, 0.45, 0.1), '#ffffff'],
    [new BoxGeometry(0.62, 0.62, 0.7), '#1f4a3a', M(0, -0.38, 0)],
    [new SphereGeometry(0.06, 6, 4), '#ff7ad9', M(-0.2, 0.25, 0.32)],
  ]);
  // Ramen bowl: pink lathe bowl, noodles, a naruto, chopsticks.
  const bowlPts = [new Vector2(0.0, -0.45), new Vector2(0.45, -0.45), new Vector2(0.55, -0.35), new Vector2(0.85, 0.15), new Vector2(0.95, 0.3), new Vector2(0.85, 0.3), new Vector2(0.75, 0.15), new Vector2(0.0, 0.1)];
  const ramen = model([
    [new LatheGeometry(bowlPts, 14), '#ff5c7a'],
    [new CylinderGeometry(0.78, 0.78, 0.08, 14), '#ffe39a', M(0, 0.2, 0)],
    [new CylinderGeometry(0.2, 0.2, 0.06, 10), '#ffffff', M(0.3, 0.26, 0.15)],
    [new CylinderGeometry(0.08, 0.08, 0.07, 8), '#ff7ad9', M(0.3, 0.27, 0.15)],
    [new SphereGeometry(0.16, 8, 6), '#fff27a', M(-0.3, 0.26, -0.1)],
    [new BoxGeometry(0.06, 1.5, 0.06), BRASS, M(0.25, 0.75, -0.2, 0, 0, -0.45)],
    [new BoxGeometry(0.06, 1.5, 0.06), BRASS, M(0.4, 0.75, -0.2, 0, 0, -0.35)],
  ]);
  // Shopping bag.
  const bag = model([
    [new BoxGeometry(1.2, 1.25, 0.5), '#c7a6ff', M(0, -0.2, 0)],
    [new BoxGeometry(1.22, 0.16, 0.52), '#ff7ad9', M(0, 0.25, 0)],
    [new TorusGeometry(0.32, 0.06, 6, 12, Math.PI), INK, M(0, 0.42, 0)],
  ]);
  // Department store: a gift box with a ribbon and bow.
  const gift = model([
    [new BoxGeometry(1.2, 1.0, 1.0), '#ff7ad9', M(0, -0.25, 0)],
    [new BoxGeometry(1.3, 0.22, 1.05), '#ff9ae6', M(0, 0.28, 0)],
    [new BoxGeometry(0.2, 1.3, 1.08), '#fff27a', M(0, -0.12, 0)],
    [new TorusGeometry(0.2, 0.07, 6, 10), '#fff27a', M(-0.2, 0.55, 0, 0, 0, 0.5)],
    [new TorusGeometry(0.2, 0.07, 6, 10), '#fff27a', M(0.2, 0.55, 0, 0, 0, -0.5)],
  ]);
  // Train front: mint body, ink windscreen, yellow lights, pink stripe.
  const train = model([
    [new BoxGeometry(1.4, 1.6, 0.8), '#8affc1', M(0, 0, 0)],
    [new BoxGeometry(1.1, 0.55, 0.1), INK, M(0, 0.35, 0.42)],
    [new BoxGeometry(1.42, 0.14, 0.82), '#ff7ad9', M(0, -0.2, 0)],
    [new CylinderGeometry(0.12, 0.12, 0.1, 10), '#fff27a', M(-0.45, -0.5, 0.42, Math.PI / 2)],
    [new CylinderGeometry(0.12, 0.12, 0.1, 10), '#fff27a', M(0.45, -0.5, 0.42, Math.PI / 2)],
    [new BoxGeometry(0.5, 0.12, 0.3), BRASS, M(0, 0.86, 0)],
    [new BoxGeometry(1.2, 0.15, 0.6), INK, M(0, -0.86, 0)],
  ]);
  // Red cross on a white disc.
  const cross = model([
    [new CylinderGeometry(0.85, 0.85, 0.2, 18), '#ffffff', M(0, 0, 0, Math.PI / 2)],
    [extrude(poly([-0.18, 0.6, 0.18, 0.6, 0.18, 0.18, 0.6, 0.18, 0.6, -0.18, 0.18, -0.18, 0.18, -0.6, -0.18, -0.6, -0.18, -0.18, -0.6, -0.18, -0.6, 0.18, -0.18, 0.18]), 0.36, 0.03), '#ff3b5c'],
  ]);
  // Police badge: gold sun-star on a blue disc.
  const badge = model([
    [new CylinderGeometry(0.85, 0.85, 0.18, 18), '#3b5bd8', M(0, 0, 0, Math.PI / 2)],
    [extrude(star(5, 0.72, 0.32), 0.3, 0.04), '#ffd34a'],
    [new CylinderGeometry(0.17, 0.17, 0.4, 10), '#ffffff', M(0, 0, 0, Math.PI / 2)],
  ]);
  // Mission: a fat "!" in a pink star.
  const mission = model([
    [extrude(star(6, 1.05, 0.7), 0.14, 0.03), '#ff4fd8'],
    [extrude(poly([-0.17, 0.7, 0.17, 0.7, 0.11, -0.15, -0.11, -0.15]), 0.34, 0.04), '#fff27a'],
    [new BoxGeometry(0.26, 0.26, 0.34), '#fff27a', M(0, -0.45, 0)],
  ]);
  // Gear.
  const gs = new Shape();
  const T = 10;
  for (let i = 0; i < T * 4; i++) {
    const a = (i / (T * 4)) * Math.PI * 2, r = i % 4 < 2 ? 0.85 : 0.65;
    if (i === 0) gs.moveTo(Math.cos(a) * r, Math.sin(a) * r); else gs.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  gs.closePath();
  const hole = new Shape(); hole.absarc(0, 0, 0.25, 0, Math.PI * 2, true);
  gs.holes.push(hole);
  const gear = model([[extrude(gs, 0.3, 0.04), BRASS], [new CylinderGeometry(0.12, 0.12, 0.5, 8), '#ff7ad9', M(0, 0, 0, Math.PI / 2)]]);
  // Skull (tinted per gang by the instance colour: white parts take the faction colour).
  const skull = model([
    [new IcosahedronGeometry(0.62, 1), '#ffffff', M(0, 0.15, 0)],
    [new BoxGeometry(0.62, 0.38, 0.5), '#ffffff', M(0, -0.42, 0.05)],
    [new BoxGeometry(0.24, 0.24, 0.2), INK, M(-0.22, 0.12, 0.52)],
    [new BoxGeometry(0.24, 0.24, 0.2), INK, M(0.22, 0.12, 0.52)],
    [new BoxGeometry(0.1, 0.14, 0.1), INK, M(0, -0.12, 0.56)],
    [new BoxGeometry(0.06, 0.2, 0.06), INK, M(-0.12, -0.45, 0.31)],
    [new BoxGeometry(0.06, 0.2, 0.06), INK, M(0.12, -0.45, 0.31)],
  ]);
  // Space invader (game centre).
  const invader = model([[pixels(['..#.....#..', '...#...#...', '..#######..', '.##.###.##.', '###########', '#.#######.#', '#.#.....#.#', '...##.##...'], 0.17, 0.3), '#6af2ff']]);
  // Karaoke microphone.
  const mic = model([
    [new SphereGeometry(0.42, 12, 8), '#e8e4ff', M(0, 0.45, 0)],
    [new CylinderGeometry(0.44, 0.44, 0.12, 12), '#ff4fd8', M(0, 0.1, 0)],
    [new CylinderGeometry(0.17, 0.1, 1.1, 10), '#ff4fd8', M(0, -0.45, 0)],
    [new SphereGeometry(0.07, 6, 4), '#fff27a', M(0, -0.25, 0.15)],
  ]);
  // Torii.
  const torii = model([
    [new BoxGeometry(2.0, 0.18, 0.28), INK, M(0, 0.82, 0)],
    [new BoxGeometry(1.8, 0.16, 0.24), '#ff4f4f', M(0, 0.62, 0)],
    [new BoxGeometry(1.5, 0.12, 0.2), '#ff4f4f', M(0, 0.32, 0)],
    [new CylinderGeometry(0.1, 0.12, 1.7, 8), '#ff4f4f', M(-0.55, -0.15, 0)],
    [new CylinderGeometry(0.1, 0.12, 1.7, 8), '#ff4f4f', M(0.55, -0.15, 0)],
  ]);
  // Museum: pediment, columns, steps.
  const museum = model([
    [extrude(poly([-0.95, 0.5, 0.95, 0.5, 0, 0.95]), 0.6, 0.02), '#d9c9ff'],
    [new BoxGeometry(1.8, 0.12, 0.62), '#ffffff', M(0, 0.44, 0)],
    ...[-0.65, -0.22, 0.22, 0.65].map((x) => [new CylinderGeometry(0.1, 0.1, 0.9, 8), '#ffffff', M(x, -0.05, 0)] as Part),
    [new BoxGeometry(1.9, 0.14, 0.7), '#d9c9ff', M(0, -0.55, 0)],
    [new BoxGeometry(2.1, 0.12, 0.8), '#b9a6e6', M(0, -0.68, 0)],
  ]);
  // Library: an open book.
  const book = model([
    [new BoxGeometry(0.85, 1.15, 0.06), '#5f86ff', M(-0.42, 0, 0, 0, 0.35)],
    [new BoxGeometry(0.85, 1.15, 0.06), '#5f86ff', M(0.42, 0, 0, 0, -0.35)],
    [new BoxGeometry(0.78, 1.05, 0.08), '#ffffff', M(-0.39, 0, 0.07, 0, 0.35)],
    [new BoxGeometry(0.78, 1.05, 0.08), '#ffffff', M(0.39, 0, 0.07, 0, -0.35)],
    [new BoxGeometry(0.06, 1.15, 0.12), BRASS, M(0, 0, -0.08)],
  ]);
  const other = model([[new IcosahedronGeometry(0.6, 0), '#c7a6ff']]);
  return {
    gunshop: pistol, konbini: onigiri, food: ramen, shop: bag, department: gift, station: train, hospital: cross,
    police: badge, mission, landmark: gear, gang: skull, arcade: invader, karaoke: mic, shrine: torii, museum, library: book, other,
  };
}

function padlockModel(): BufferGeometry {
  return model([
    [new TorusGeometry(0.2, 0.06, 6, 12, Math.PI), '#c9bde8', M(0, 0.18, 0)],
    [new BoxGeometry(0.08, 0.18, 0.08), '#c9bde8', M(-0.2, 0.1, 0)],
    [new BoxGeometry(0.08, 0.18, 0.08), '#c9bde8', M(0.2, 0.1, 0)],
    [new BoxGeometry(0.56, 0.44, 0.22), '#e8b54a', M(0, -0.12, 0)],
    [new BoxGeometry(0.1, 0.16, 0.06), '#2a1a4a', M(0, -0.1, 0.12)],
  ]);
}

function material(): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ vertexColors: true });
  // Glow a little like the gems: part of the (instance-tinted) vertex colour is emissive.
  m.onBeforeCompile = (sh) => {
    // Pulled toward the camera in depth (about 30 m at play distance), so a marker on a wall is not
    // swallowed by its own building or a neighbour's roof, while still shading itself correctly.
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z -= 0.04 * gl_Position.w;');
    sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive + vColor.rgb * 0.42;');
  };
  return m;
}

/** Faction tint for the gang skull. */
const GANG_YAKUZA = new Color('#ffc933'), GANG_BIKER = new Color('#ff7ad9');
/** Ground ring colour per kind (the map badge colour). */
const RING: Record<string, string> = {
  mission: '#fff27a', gunshop: '#ff5c7a', gang: '#ffc933', landmark: '#e8b54a', station: '#8affc1', hospital: '#ff3b5c',
  police: '#5f86ff', konbini: '#6af2ff', food: '#ff9a3c', arcade: '#6af2ff', karaoke: '#ff4fd8', shop: '#c7a6ff',
  department: '#ff7ad9', shrine: '#ff4f4f', museum: '#d9c9ff', library: '#a0d8ff', other: '#c7a6ff',
};

export class Markers {
  private readonly meshes = new Map<string, InstancedMesh>();
  private readonly lock: InstancedMesh;
  private readonly rings: InstancedMesh;
  private readonly beam: Mesh;
  private readonly arrow: Mesh;
  private readonly ringColors = new Map<string, Color>();
  private fallback: Poi[] | null = null;
  private fallbackLevel = -1;
  private readonly counts = new Map<string, number>();

  constructor(scene: Scene) {
    const mat = material();
    for (const [k, g] of Object.entries(buildModels())) {
      const im = new InstancedMesh(g, mat, CAP);
      im.setColorAt(0, WHITE);
      im.count = 0; im.frustumCulled = false; im.visible = false;
      scene.add(im);
      this.meshes.set(k, im);
      this.counts.set(k, 0);
    }
    this.lock = new InstancedMesh(padlockModel(), mat, CAP * 2);
    this.lock.count = 0; this.lock.frustumCulled = false;
    scene.add(this.lock);
    this.rings = new InstancedMesh(new TorusGeometry(1.2, 0.1, 4, 18).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }), CAP * 4);
    this.rings.setColorAt(0, WHITE);
    this.rings.count = 0; this.rings.frustumCulled = false;
    scene.add(this.rings);
    for (const [k, v] of Object.entries(RING)) this.ringColors.set(k, new Color(v));

    this.beam = new Mesh(
      new CylinderGeometry(0.35, 0.7, 10, 10, 1, true).translate(0, 5, 0),
      new MeshBasicMaterial({ color: '#6af2ff', transparent: true, opacity: 0.16, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    );
    this.arrow = new Mesh(
      mergeGeometries([new ConeGeometry(1.2, 1.8, 4).rotateX(Math.PI).toNonIndexed(), new BoxGeometry(0.7, 1.4, 0.7).translate(0, 1.6, 0).toNonIndexed()], false)!,
      new MeshBasicMaterial({ color: '#6af2ff' }),
    );
    this.beam.visible = this.arrow.visible = false;
    this.beam.frustumCulled = this.arrow.frustumCulled = false;
    scene.add(this.beam, this.arrow);
  }

  private pois(g: Game): Poi[] {
    if (g.progress.pois.length) return g.progress.pois;
    if (!this.fallback || this.fallbackLevel !== g.progress.level) { this.fallback = buildPois(g); this.fallbackLevel = g.progress.level; }
    return this.fallback;
  }

  update(g: Game, time: number): void {
    const playing = g.phase !== 'attract' && !g.interior;
    for (const k of this.counts.keys()) this.counts.set(k, 0);
    let nl = 0, nr = 0;
    const fx = g.focusX, fz = g.focusZ, r2 = VIEW_R * VIEW_R, lvl = g.progress.level;
    if (playing) {
      for (const p of this.pois(g)) {
        const dx = p.x - fx, dz = p.z - fz;
        if (dx * dx + dz * dz > r2) continue;
        // Doors: float a little out in front of the wall.
        const e = p.building >= 0 ? g.map.buildings[p.building]?.entry : undefined;
        const mx = e ? p.x + Math.cos(e.angle) * 2.2 : p.x, mz = e ? p.z + Math.sin(e.angle) * 2.2 : p.z;
        const key = this.meshes.has(p.kind) ? p.kind : 'other';
        const im = this.meshes.get(key)!;
        const n = this.counts.get(key)!;
        if (n >= CAP) continue;
        const locked = lvl < p.unlockLevel;
        const mission = p.kind === 'mission';
        const big = mission ? 2.2 : p.kind === 'gang' || p.kind === 'landmark' ? 2.1 : 1.7;
        const ph = p.x * 0.37 + p.z * 0.11;
        const y = (mission ? 7.5 : 5.8) + Math.sin(time * 2.4 + ph) * (locked ? 0.1 : 0.3);
        const yaw = locked ? 0 : Math.sin(time * 1.6 + ph) * 0.6;
        _r.makeRotationY(yaw).multiply(_s.makeRotationX(TILT));
        _m.copy(_r).scale(_v.set(big, big, big)).setPosition(mx, y, mz);
        im.setMatrixAt(n, _m);
        if (locked) _c.copy(GREY);
        else if (p.kind === 'gang') _c.copy(p.name.startsWith('BOSO') ? GANG_BIKER : GANG_YAKUZA);
        else _c.copy(WHITE);
        im.setColorAt(n, _c);
        this.counts.set(key, n + 1);
        if (locked && nl < this.lock.instanceMatrix.count) {
          _m.copy(_r).scale(_v.set(2.2, 2.2, 2.2)).setPosition(mx + 1.3, y - 1.1, mz + 0.9);
          this.lock.setMatrixAt(nl++, _m);
        }
        if (nr < CAP * 4) {
          const s = 1 + (locked ? 0 : Math.sin(time * 3 + ph) * 0.08);
          _m.compose(_v.set(mx, 0.12, mz), _q.identity(), _one.setScalar(s * (mission ? 1.8 : 1.4)));
          this.rings.setMatrixAt(nr, _m);
          this.rings.setColorAt(nr, locked ? GREY : (this.ringColors.get(key) ?? WHITE));
          nr++;
        }
      }
    }
    for (const [k, im] of this.meshes) {
      const n = this.counts.get(k)!;
      im.count = n;
      im.visible = n > 0;
      if (n) { im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; }
    }
    this.lock.count = nl; this.lock.visible = nl > 0;
    if (nl) this.lock.instanceMatrix.needsUpdate = true;
    this.rings.count = nr; this.rings.visible = nr > 0;
    if (nr) { this.rings.instanceMatrix.needsUpdate = true; this.rings.instanceColor!.needsUpdate = true; }

    // The waypoint: beam and arrow; cleared on arrival.
    const wp = g.progress.waypoint;
    const show = !!wp && playing;
    this.beam.visible = this.arrow.visible = show;
    if (!wp || !playing) return;
    const p = g.player, px = p.car ? p.car.x : p.x, pz = p.car ? p.car.z : p.z;
    if (g.phase === 'play' && !g.overlay && Math.hypot(wp.x - px, wp.z - pz) < ARRIVE_R) {
      g.progress.waypoint = null;
      g.sfx.coin();
      this.beam.visible = this.arrow.visible = false;
      return;
    }
    this.beam.position.set(wp.x, 0, wp.z);
    const pulse = 1 + Math.sin(time * 5) * 0.12;
    this.beam.scale.set(pulse, 1, pulse);
    this.arrow.position.set(wp.x, 4 + Math.abs(Math.sin(time * 3)) * 2, wp.z);
    this.arrow.rotation.y = time * 2;
  }
}

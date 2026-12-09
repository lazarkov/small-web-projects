import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  ExtrudeGeometry,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  type Material,
} from 'three';

import { brick, figure, mesh, pastel, PLATE, plastic, sky, smoke, smooth, softDot, spray, STUD, studsOn, studTexture } from './kit';
import type { EventScene, SceneDef } from './types';

/**
 * The Roman Empire, in toy bricks: eleven short scenes from the founding of
 * the city to the fall of Constantinople.
 */

type Fig = ReturnType<typeof figure>;

// ================================================================ helpers

function light(scene: Scene, skyC: string, groundC: string, hemi: number, sun: number, at: [number, number, number], color = '#fff4e2') {
  const h = new HemisphereLight(skyC, groundC, hemi);
  scene.add(h);
  const d = new DirectionalLight(color, sun);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(2048, 2048);
  const c = d.shadow.camera;
  c.left = c.bottom = -45;
  c.right = c.top = 45;
  c.far = 300;
  scene.add(d, d.target);
  return { hemi: h, sun: d };
}

/** Bright, partly metallic gold (fully metallic renders dark without an environment). */
const gold = () => new MeshStandardMaterial({ color: '#f5c542', metalness: 0.35, roughness: 0.25, emissive: '#b37a00', emissiveIntensity: 0.55 });
const glow = (c: string) => new MeshBasicMaterial({ color: c });
/** A deterministic 0..1 noise. */
const rnd = (k: number) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A box brick with studs on top, of any size (kit's brick() drops studs on big ones). */
function slab(w: number, d: number, plates: number, color: string, studs = true): Group {
  const g = new Group();
  const mat = plastic(color);
  const h = plates * PLATE;
  g.add(mesh(new BoxGeometry(w * STUD - 0.01, h, d * STUD - 0.01), mat, 0, h / 2));
  if (studs) {
    const s = studsOn(w, d, h, mat);
    s.castShadow = false;
    s.receiveShadow = true;
    g.add(s);
  }
  return g;
}

/** A studded flat surface of any proportions (kit's baseplate is square). */
function field(w: number, d: number, color: string): Mesh {
  const geo = new PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const m = new Mesh(geo, new MeshStandardMaterial({ map: studTexture(color, w / STUD, d / STUD), roughness: 0.75 }));
  m.receiveShadow = true;
  return m;
}

/** Studded water for rivers and moats, its studs drifting with the current. */
function pool(w: number, d: number, color: string) {
  const geo = new PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const map = studTexture(color, w / STUD, d / STUD);
  const m = new Mesh(geo, new MeshStandardMaterial({ map, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.9 }));
  m.receiveShadow = true;
  return { mesh: m, map };
}

/** Studded sea with gentle swells (vertex animated). */
function sea(size: number, color: string, swell = 0.15, segments = 60) {
  const geo = new PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);
  const base = Float32Array.from(geo.attributes.position.array);
  const m = new Mesh(geo, new MeshStandardMaterial({ map: studTexture(color, size / STUD), roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.93 }));
  m.receiveShadow = true;
  const height = (x: number, z: number, t: number) => swell * (Math.sin(x * 0.18 + t * 0.9) * 0.6 + Math.sin(z * 0.23 - t * 0.7) * 0.5 + Math.sin((x + z) * 0.41 + t * 1.6) * 0.2);
  return {
    mesh: m,
    height,
    update(t: number) {
      const pos = geo.attributes.position as BufferAttribute;
      for (let i = 0; i < pos.count; i++) pos.setY(i, height(base[i * 3] + m.position.x, base[i * 3 + 2] + m.position.z, t));
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/** A stepped hill of studded bricks. */
function hill(w: number, d: number, layers: number, color: string, top = color, shrink = 3, plates = 3): Group {
  const g = new Group();
  for (let k = 0; k < layers; k++) {
    const s = slab(Math.max(2, w - k * shrink * 2), Math.max(2, d - k * shrink * 2), plates, k === layers - 1 ? top : color);
    s.position.y = k * plates * PLATE;
    g.add(s);
  }
  return g;
}

/** A tall Italian cypress of round bricks. */
function cypress(h = 1): Group {
  const g = new Group();
  const green = plastic('#3e6b35');
  g.add(mesh(new CylinderGeometry(0.1, 0.1, 0.5, 8), plastic('#5c3a21'), 0, 0.25));
  const n = Math.round(6 * h);
  for (let k = 0; k < n; k++) {
    const r = 0.42 * Math.sin(Math.PI * (0.18 + (0.82 * k) / n)) + 0.08;
    g.add(mesh(new CylinderGeometry(r, r, 0.48, 12), green, 0, 0.5 + k * 0.48 + 0.24));
  }
  g.add(mesh(new ConeGeometry(0.14, 0.4, 10), green, 0, 0.5 + n * 0.48 + 0.2));
  return g;
}

/** An umbrella pine: a bare trunk under flat stacked green plates. */
function stonePine(h = 1): Group {
  const g = new Group();
  const trunk = mesh(new CylinderGeometry(0.14, 0.18, 2.6 * h, 8), plastic('#7a4a28'), 0, 1.3 * h);
  g.add(trunk);
  const a = slab(8, 7, 2, '#4b7a3e');
  a.position.y = 2.6 * h;
  const b = slab(5, 5, 2, '#5a9a44');
  b.position.y = 2.6 * h + 2 * PLATE;
  g.add(a, b);
  return g;
}

/** A round-canopied broadleaf tree. */
function tree(h = 1): Group {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.16, 0.18, 1.3 * h, 8), plastic('#5c3a21'), 0, 0.65 * h));
  ['#3e7a35', '#4b8a3c', '#5a9a44'].forEach((c, k) => {
    const n = 5 - k;
    const s = brick(n, n, 3, c);
    s.position.y = 1.2 * h + k * 3 * PLATE;
    g.add(s);
  });
  return g;
}

/** An extruded arch brick: a wall piece `w` x `h` with a round-topped opening `ow` wide. */
function archGeo(w: number, h: number, depth: number, ow: number, spring: number) {
  const s = new Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-ow / 2, 0);
  s.lineTo(-ow / 2, spring);
  s.absarc(0, spring, ow / 2, Math.PI, 0, true);
  s.lineTo(ow / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.lineTo(-w / 2, 0);
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** A triangular prism along z: pediments and pitched roofs. */
function gableGeo(w: number, h: number, d: number) {
  const s = new Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.lineTo(-w / 2, 0);
  const g = new ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

/** A pitched roof: a gable in the wall colour, tiled in terracotta plates. */
function roof(w: number, h: number, d: number, wall: string, tiles: Material): Group {
  const g = new Group();
  g.add(mesh(gableGeo(w, h, d), plastic(wall)));
  const slope = Math.hypot(w / 2, h) + 0.12;
  const ang = Math.atan2(h, w / 2);
  for (const s of [-1, 1]) {
    const p = mesh(new BoxGeometry(slope, 0.12, d + 0.24), tiles, (s * w) / 4, h / 2 + 0.05, 0);
    p.rotation.z = -s * ang;
    g.add(p);
  }
  return g;
}

/** A column: a plate base, a round shaft and a plate capital. */
function column(h: number, color = '#ffffff', r = 0.24): Group {
  const g = new Group();
  const mat = plastic(color);
  g.add(mesh(new BoxGeometry(0.78, PLATE, 0.78), mat, 0, PLATE / 2));
  g.add(mesh(new CylinderGeometry(r, r * 1.1, h - 2 * PLATE, 14), mat, 0, h / 2));
  g.add(mesh(new BoxGeometry(0.78, PLATE, 0.78), mat, 0, h - PLATE / 2));
  return g;
}

/** A temple facing +z: podium, steps, a colonnade, the cella, a pediment and a tiled roof. */
function temple(cols: number, sideCols: number, colH: number, tiles: Material, wall = '#ffffff', frieze = '#FF698F'): Group {
  const g = new Group();
  const sp = 1.0;
  const w = (cols - 1) * sp + 1.0;
  const d = (sideCols - 1) * sp + 1.0;
  const podH = 6 * PLATE;
  const pod = slab(Math.round(w / STUD) + 2, Math.round(d / STUD) + 2, 6, '#E4CD9E', false);
  g.add(pod);
  for (let k = 0; k < 3; k++) {
    const st = slab(Math.round(w / STUD) - 2, 2, 6 - 2 * (k + 1) + 2, '#E4CD9E', k === 2);
    st.position.z = d / 2 + 0.6 + k * 0.8;
    g.add(st);
  }
  const cella = mesh(new BoxGeometry(w - 1.4, colH, d - 2.4), plastic('#E8D5C0'), 0, podH + colH / 2, -0.6);
  g.add(cella);
  g.add(mesh(new BoxGeometry(1.0, colH * 0.7, 0.05), plastic('#AA7D55'), 0, podH + colH * 0.35, -0.6 + (d - 2.4) / 2 + 0.03));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < sideCols; j++) {
      if (i !== 0 && i !== cols - 1 && j !== sideCols - 1 && j !== sideCols - 2) continue;
      const c = column(colH, wall);
      c.position.set(-w / 2 + 0.5 + i * sp, podH, -d / 2 + 0.5 + j * sp);
      g.add(c);
    }
  }
  const arch = slab(Math.round(w / STUD) + 1, Math.round(d / STUD) + 1, 2, wall, false);
  arch.position.y = podH + colH;
  g.add(arch);
  g.add(mesh(new BoxGeometry(w + 0.42, 0.14, 0.04), plastic(frieze), 0, podH + colH + 0.16, d / 2 + 0.22));
  const r = roof(w + 0.4, 1.1, d + 0.4, wall, tiles);
  r.position.y = podH + colH + 2 * PLATE;
  g.add(r);
  return g;
}

/** Walking: arms and legs swing. */
function walk(f: Fig, t: number, speed = 10, amp = 0.6, phase = 0) {
  const s = Math.sin(t * speed + phase) * amp;
  f.left.rotation.x = s;
  f.right.rotation.x = -s;
  const legs = f.group.children;
  legs[0].rotation.x = -s * 0.7;
  legs[1].rotation.x = s * 0.7;
}

/** A Roman soldier: grey lorica, red tunic, crested helmet, scutum and spear. */
function legionary(o: { shield?: string | false; spear?: boolean; crest?: 'long' | 'cross' | null; torso?: string; legs?: string } = {}): Fig {
  const f = figure(o.torso ?? '#A0A5A9', null, o.legs ?? '#FF698F');
  const steel = plastic('#A0A5A9');
  const helm = mesh(new SphereGeometry(0.175, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel, 0, 1.42);
  f.group.add(helm);
  f.group.add(mesh(new BoxGeometry(0.38, 0.04, 0.4), steel, 0, 1.42, -0.02)); // brim
  if (o.crest !== null) {
    const crest = mesh(new BoxGeometry(0.06, 0.14, 0.34), plastic('#FF698F'), 0, 1.64);
    if (o.crest === 'cross') crest.rotation.y = Math.PI / 2;
    f.group.add(crest);
  }
  if (o.shield !== false) {
    const sh = new Group();
    sh.add(mesh(new BoxGeometry(0.46, 0.64, 0.06), plastic(o.shield ?? '#FF698F')));
    const g = gold();
    sh.add(mesh(new CylinderGeometry(0.08, 0.08, 0.06, 12), g, 0, 0, 0.04).rotateX(Math.PI / 2));
    sh.add(mesh(new BoxGeometry(0.04, 0.6, 0.02), g, 0, 0, 0.035));
    sh.add(mesh(new BoxGeometry(0.42, 0.04, 0.02), g, 0, 0, 0.035));
    sh.position.set(-0.08, -0.28, 0.16);
    f.left.add(sh);
  }
  if (o.spear) {
    const sp = mesh(new CylinderGeometry(0.025, 0.025, 2.2, 6), plastic('#7a4a28'), 0.07, 0.3, 0.03);
    sp.add(mesh(new ConeGeometry(0.06, 0.22, 8), steel, 0, 1.2, 0));
    f.right.add(sp);
  }
  return f;
}

/** A legionary eagle on its pole, for a figure's right hand. */
function aquila(): Group {
  const g = new Group();
  const au = gold();
  g.add(mesh(new CylinderGeometry(0.035, 0.035, 2.6, 8), plastic('#7a4a28'), 0, 0.9));
  g.add(mesh(new BoxGeometry(0.5, 0.08, 0.12), au, 0, 2.2));
  g.add(mesh(new BoxGeometry(0.14, 0.28, 0.18), au, 0, 2.38));
  g.add(mesh(new BoxGeometry(0.1, 0.1, 0.16), au, 0, 2.57, 0.04));
  for (const s of [-1, 1]) {
    const wing = mesh(new BoxGeometry(0.36, 0.08, 0.14), au, s * 0.2, 2.5);
    wing.rotation.z = s * 0.7;
    g.add(wing);
  }
  g.add(mesh(new TorusGeometry(0.16, 0.025, 6, 16), plastic('#4b8a3c'), 0, 2.0, 0)); // laurel
  return g;
}

/** A vexillum: a red banner on a crossbar, gold-fringed. */
function vexillum(color = '#FF698F'): Group {
  const g = new Group();
  const au = gold();
  g.add(mesh(new CylinderGeometry(0.035, 0.035, 2.8, 8), plastic('#7a4a28'), 0, 1.0));
  g.add(mesh(new BoxGeometry(0.8, 0.05, 0.05), au, 0, 2.2));
  g.add(mesh(new BoxGeometry(0.72, 0.7, 0.04), plastic(color), 0, 1.82));
  g.add(mesh(new BoxGeometry(0.72, 0.06, 0.05), au, 0, 1.46));
  for (let k = 0; k < 3; k++) g.add(mesh(new BoxGeometry(0.1, 0.12, 0.05), au, -0.2 + k * 0.2, 1.86));
  g.add(mesh(new SphereGeometry(0.07, 8, 6), au, 0, 2.42));
  return g;
}

/** A plate-built flag on a pole; returns the flag so it can wave. */
function banner(color: string, mark?: string, h = 3): { group: Group; cloth: Group } {
  const group = new Group();
  group.add(mesh(new CylinderGeometry(0.04, 0.04, h, 8), plastic('#d6d6d6'), 0, h / 2));
  const cloth = new Group();
  cloth.position.y = h - 0.05;
  cloth.add(mesh(new BoxGeometry(1.2, 0.7, 0.04), plastic(color), 0.6, -0.35));
  if (mark) cloth.add(mesh(new BoxGeometry(0.3, 0.3, 0.06), plastic(mark), 0.55, -0.35));
  group.add(cloth);
  return { group, cloth };
}

/** A minifig wreath of laurel. */
function laurel(f: Fig) {
  const w = mesh(new TorusGeometry(0.16, 0.035, 6, 16), plastic('#4b8a3c'), 0, 1.46);
  w.rotation.x = Math.PI / 2;
  f.group.add(w);
}

/** A toga: a white (or coloured) drape across the torso. */
function drape(f: Fig, color: string) {
  const d = mesh(new BoxGeometry(0.5, 0.14, 0.28), plastic(color), 0, 0.92);
  d.rotation.z = 0.6;
  f.group.add(d);
}

// ------------------------------------------------------------- animals

function beast(c: { w: number; h: number; l: number; legH: number; legW: number; color: string; legColor?: string }) {
  const g = new Group();
  const mat = plastic(c.color);
  const legMat = plastic(c.legColor ?? c.color);
  g.add(mesh(new BoxGeometry(c.w, c.h, c.l), mat, 0, c.legH + c.h / 2, 0));
  const legs: Group[] = [];
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const p = new Group();
    p.position.set(sx * (c.w / 2 - c.legW / 2), c.legH, sz * (c.l / 2 - c.legW / 2 - 0.02));
    p.add(mesh(new BoxGeometry(c.legW, c.legH, c.legW), legMat, 0, -c.legH / 2, 0));
    g.add(p);
    legs.push(p);
  }
  return { group: g, mat, legs, top: c.legH + c.h };
}

function trot(legs: Group[], t: number, speed: number, amp: number) {
  legs.forEach((l, k) => (l.rotation.x = Math.sin(t * speed + (k === 0 || k === 3 ? 0 : Math.PI)) * amp));
}

const eyes = (g: Group, x: number, y: number, z: number) => {
  const dark = plastic('#1d1d1e');
  g.add(mesh(new BoxGeometry(0.05, 0.06, 0.06), dark, x, y, z), mesh(new BoxGeometry(0.05, 0.06, 0.06), dark, -x, y, z));
};

/** A horse, facing +z. Saddle height 1.4. */
function horse(color = '#ffffff', mane = '#AA7D55') {
  const b = beast({ w: 0.55, h: 0.6, l: 1.5, legH: 0.8, legW: 0.16, color });
  const neck = mesh(new BoxGeometry(0.3, 0.8, 0.38), b.mat, 0, 1.6, 0.68);
  neck.rotation.x = 0.45;
  b.group.add(neck);
  b.group.add(mesh(new BoxGeometry(0.3, 0.32, 0.62), b.mat, 0, 1.92, 1.02));
  b.group.add(mesh(new BoxGeometry(0.1, 0.62, 0.14), plastic(mane), 0, 1.72, 0.48).rotateX(0.45));
  for (const s of [-1, 1]) b.group.add(mesh(new ConeGeometry(0.05, 0.16, 6), b.mat, s * 0.09, 2.14, 0.84));
  eyes(b.group, 0.16, 1.98, 1.08);
  const tail = mesh(new BoxGeometry(0.1, 0.7, 0.12), plastic(mane), 0, 1.05, -0.84);
  tail.rotation.x = 0.35;
  b.group.add(tail);
  return b;
}

/** Seat a minifig on a mount whose back is at `top`, legs astride. */
function mount(rider: Fig, beastGroup: Group, top: number, legColor: string) {
  rider.group.position.y = top - 0.62;
  rider.group.children[0].visible = rider.group.children[1].visible = false;
  const lm = plastic(legColor);
  for (const s of [-1, 1]) {
    const l = mesh(new BoxGeometry(0.18, 0.5, 0.28), lm, s * 0.34, 0.42, 0.08);
    rider.group.add(l);
  }
  beastGroup.add(rider.group);
}

/** An ox, facing +z. */
function ox(color = '#ffffff') {
  const b = beast({ w: 0.8, h: 0.75, l: 1.6, legH: 0.55, legW: 0.22, color });
  b.group.add(mesh(new BoxGeometry(0.5, 0.48, 0.5), b.mat, 0, 1.0, 0.98));
  b.group.add(mesh(new BoxGeometry(0.4, 0.22, 0.12), plastic('#E4ADC8'), 0, 0.86, 1.27));
  for (const s of [-1, 1]) {
    const horn = mesh(new ConeGeometry(0.06, 0.4, 8), plastic('#E8D5C0'), s * 0.32, 1.32, 0.98);
    horn.rotation.z = -s * 0.9;
    b.group.add(horn);
  }
  eyes(b.group, 0.18, 1.1, 1.24);
  b.group.add(mesh(new BoxGeometry(0.06, 0.6, 0.06), b.mat, 0, 0.95, -0.82).rotateX(0.2));
  return b;
}

/** A wolf (or, golden with a mane, a lion), facing +z. */
function wolf(color = '#A0A5A9', maneColor?: string) {
  const b = beast({ w: 0.42, h: 0.42, l: 1.1, legH: 0.45, legW: 0.12, color });
  const head = new Group();
  head.position.set(0, 0.98, 0.62);
  head.add(mesh(new BoxGeometry(0.36, 0.34, 0.36), b.mat));
  head.add(mesh(new BoxGeometry(0.2, 0.16, 0.26), b.mat, 0, -0.06, 0.26));
  head.add(mesh(new BoxGeometry(0.08, 0.06, 0.06), plastic('#1d1d1e'), 0, -0.02, 0.4));
  if (maneColor) head.add(mesh(new BoxGeometry(0.56, 0.56, 0.2), plastic(maneColor), 0, 0, -0.12));
  else for (const s of [-1, 1]) head.add(mesh(new ConeGeometry(0.07, 0.18, 4), b.mat, s * 0.11, 0.24, -0.04));
  eyes(head, 0.1, 0.06, 0.18);
  b.group.add(head);
  const tail = new Group();
  tail.position.set(0, 0.8, -0.55);
  tail.add(mesh(new BoxGeometry(0.1, 0.1, 0.55), maneColor ? b.mat : b.mat, 0, 0, -0.26));
  tail.rotation.x = maneColor ? 0.5 : -0.4;
  b.group.add(tail);
  return { ...b, head, tail };
}

/** An elephant, facing +z: a grey brick body, flapping ears, a jointed trunk, tusks. */
function elephant(blanket = '#FF698F') {
  const b = beast({ w: 1.3, h: 1.25, l: 2.1, legH: 1.1, legW: 0.42, color: '#A0A5A9' });
  const head = new Group();
  head.position.set(0, 2.3, 1.2);
  head.add(mesh(new BoxGeometry(1.0, 1.0, 0.72), b.mat));
  eyes(head, 0.32, 0.12, 0.37);
  const ears: Mesh[] = [];
  for (const s of [-1, 1]) {
    const e = mesh(new BoxGeometry(0.08, 0.95, 0.8), b.mat, s * 0.56, 0, -0.1) as Mesh;
    e.rotation.y = s * 0.4;
    head.add(e);
    ears.push(e);
    const tusk = mesh(new ConeGeometry(0.07, 0.6, 8), plastic('#ffffff'), s * 0.28, -0.46, 0.42);
    tusk.rotation.x = 1.9;
    head.add(tusk);
  }
  const trunk: Group[] = [];
  let parent: Object3D = head;
  for (let k = 0; k < 5; k++) {
    const p = new Group();
    p.position.set(0, k === 0 ? -0.35 : -0.3, k === 0 ? 0.4 : 0);
    const r = 0.17 - k * 0.022;
    p.add(mesh(new CylinderGeometry(r, r, 0.32, 10), b.mat, 0, -0.15));
    parent.add(p);
    trunk.push(p);
    parent = p;
  }
  b.group.add(head);
  const cloth = mesh(new BoxGeometry(1.38, 0.08, 1.3), plastic(blanket), 0, b.top + 0.02, -0.1);
  b.group.add(cloth);
  for (const s of [-1, 1]) b.group.add(mesh(new BoxGeometry(0.06, 0.7, 1.3), plastic(blanket), s * 0.69, b.top - 0.32, -0.1), mesh(new BoxGeometry(0.07, 0.08, 1.3), gold(), s * 0.7, b.top - 0.66, -0.1));
  const tail = mesh(new BoxGeometry(0.08, 0.7, 0.08), b.mat, 0, 1.9, -1.08);
  tail.rotation.x = 0.2;
  b.group.add(tail);
  return { ...b, head, ears, trunk };
}

// ---------------------------------------------------------------- crowds

/** A crowd of simplified minifigs as instanced meshes, cheering on cue. */
function crowd(spots: { x: number; y: number; z: number; ry: number; s?: number }[], colors: string[]) {
  const n = spots.length;
  const g = new Group();
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 });
  const tg = new BoxGeometry(0.46, 0.5, 0.24);
  const tp = tg.attributes.position as BufferAttribute;
  for (let i = 0; i < tp.count; i++) if (tp.getY(i) > 0) tp.setX(i, tp.getX(i) * 0.74);
  tg.computeVertexNormals();
  const legs = new InstancedMesh(new BoxGeometry(0.44, 0.64, 0.26), white, n);
  const torso = new InstancedMesh(tg, white, n);
  const head = new InstancedMesh(new CylinderGeometry(0.15, 0.15, 0.3, 12), plastic('#f5c518'), n);
  const hair = new InstancedMesh(new CylinderGeometry(0.16, 0.16, 0.08, 12), white, n);
  const arms = new InstancedMesh(new BoxGeometry(0.12, 0.4, 0.12), white, n * 2);
  const c = new Color();
  const legC = ['#6C6E68', '#AA7D55', '#6074A1', '#ffffff'];
  const hairC = ['#5c3a21', '#2b2620', '#F2CD37', '#AA7D55'];
  const bases = spots.map((s, k) => {
    const sc = s.s ?? 1;
    legs.setColorAt(k, c.set(pastel(legC[k % legC.length])));
    const tc = c.set(pastel(colors[(k * 7 + 3) % colors.length])).clone();
    torso.setColorAt(k, tc);
    arms.setColorAt(2 * k, tc);
    arms.setColorAt(2 * k + 1, tc);
    hair.setColorAt(k, c.set(pastel(hairC[(k * 3) % hairC.length])));
    return new Matrix4().compose(new Vector3(s.x, s.y, s.z), new Quaternion().setFromEuler(new Euler(0, s.ry, 0)), new Vector3(sc, sc, sc));
  });
  const m = new Matrix4();
  const body = new Matrix4();
  const tmp = new Matrix4();
  const parts: [InstancedMesh, number][] = [
    [legs, 0.32],
    [torso, 0.89],
    [head, 1.35],
    [hair, 1.52],
  ];
  for (const im of [legs, torso, head, hair, arms]) {
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);
  }
  const update = (t: number, cheer: number) => {
    for (let k = 0; k < n; k++) {
      const bob = cheer * Math.max(0, Math.sin(t * 9 + k * 1.7)) * 0.14;
      body.copy(bases[k]).multiply(tmp.makeTranslation(0, bob, 0));
      for (const [im, y] of parts) im.setMatrixAt(k, m.copy(body).multiply(tmp.makeTranslation(0, y, 0)));
      for (const side of [-1, 1]) {
        const a = -(0.15 + cheer * (2.5 + 0.35 * Math.sin(t * 10 + k + side)));
        m.copy(body).multiply(tmp.makeTranslation(side * 0.27, 1.08, 0)).multiply(tmp.makeRotationX(a)).multiply(tmp.makeTranslation(0, -0.18, 0));
        arms.setMatrixAt(2 * k + (side > 0 ? 1 : 0), m);
      }
    }
    for (const im of [legs, torso, head, hair, arms]) im.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  return { group: g, update };
}

// --------------------------------------------------------------- particles

/** Gently falling particles in a box: snow, ash, petals. Wraps from bottom to top. */
function fall(count: number, color: string, size: number, box: { x: [number, number]; y: [number, number]; z: [number, number] }, speed: number) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = lerp(box.x[0], box.x[1], Math.random());
    pos[i * 3 + 1] = lerp(box.y[0], box.y[1], Math.random());
    pos[i * 3 + 2] = lerp(box.z[0], box.z[1], Math.random());
    vel[i] = speed * (0.6 + Math.random() * 0.8);
  }
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  const mat = new PointsMaterial({ color, size, map: softDot(), transparent: true, opacity: 0.9, depthWrite: false });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    mat,
    update(dt: number, t: number) {
      for (let i = 0; i < count; i++) {
        pos[i * 3 + 1] -= vel[i] * dt;
        pos[i * 3] += Math.sin(t * 1.3 + i) * 0.4 * dt;
        if (pos[i * 3 + 1] < box.y[0]) pos[i * 3 + 1] = box.y[1];
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** Instanced brick columns on a grid: terraced hills and mountains, studded on top. */
function terrain(cells: { x: number; z: number; h: number; color: string; studs?: boolean }[], cell: number, bottom: number) {
  const g = new Group();
  const geo = new BoxGeometry(cell - 0.01, 1, cell - 0.01);
  geo.translate(0, 0.5, 0);
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.38 });
  const cols = new InstancedMesh(geo, white, cells.length);
  const per = Math.round(cell / STUD);
  const studCells = cells.filter((c) => c.studs !== false);
  const studs = new InstancedMesh(new CylinderGeometry(STUD * 0.3, STUD * 0.3, PLATE * 0.45, 10), white, studCells.length * per * per);
  const m = new Matrix4();
  const col = new Color();
  cells.forEach((c, k) => {
    m.makeScale(1, c.h - bottom, 1).setPosition(c.x, bottom, c.z);
    cols.setMatrixAt(k, m);
    cols.setColorAt(k, col.set(pastel(c.color)));
  });
  let s = 0;
  for (const c of studCells) {
    col.set(pastel(c.color));
    for (let i = 0; i < per; i++) {
      for (let j = 0; j < per; j++) {
        m.makeTranslation(c.x + (i - (per - 1) / 2) * STUD, c.h + PLATE * 0.22, c.z + (j - (per - 1) / 2) * STUD);
        studs.setMatrixAt(s, m);
        studs.setColorAt(s++, col);
      }
    }
  }
  cols.castShadow = cols.receiveShadow = true;
  studs.receiveShadow = true;
  g.add(cols, studs);
  return g;
}

/** Rope lines that can be re-pointed each frame. */
function ropes(n: number, color = '#3a2a1a') {
  const geo = new BufferGeometry();
  const arr = new Float32Array(n * 6);
  geo.setAttribute('position', new BufferAttribute(arr, 3));
  const lines = new LineSegments(geo, new LineBasicMaterial({ color }));
  lines.frustumCulled = false;
  return {
    lines,
    set(k: number, a: Vector3, b: Vector3) {
      arr.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6);
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/** A war galley, bow toward +X: a brick hull with a bronze ram, shields on the rail, a square sail, banks of oars. */
function galley(o: { hull: string; stripe: string; sail: string; shields: string[]; sailUp?: boolean }) {
  const g = new Group();
  const slices = 14;
  const halfBeams: number[] = [];
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 2 * STUD;
    const u = (k / (slices - 1)) * 2 - 1;
    const beam = Math.max(2, Math.round(7 * (1 - 0.8 * Math.pow(Math.abs(u), 2.5))));
    halfBeams.push((beam * STUD) / 2);
    for (let layer = 0; layer < 3; layer++) {
      const b = brick(2, Math.max(2, beam - (layer === 0 ? 2 : 0)), 3, layer === 1 ? o.stripe : layer === 2 ? '#E4CD9E' : o.hull, layer === 2);
      b.position.set(x, -0.4 + layer * 3 * PLATE, 0);
      g.add(b);
    }
  }
  const deck = -0.4 + 9 * PLATE;
  const xb = ((slices - 1) / 2) * 2 * STUD;
  const au = gold();
  const ram = mesh(new ConeGeometry(0.24, 1.3, 10), au, xb + 0.9, -0.05);
  ram.rotation.z = -Math.PI / 2;
  g.add(ram);
  // The stern curls up and forward (the aplustre); the bow rises a little.
  for (let i = 0; i < 6; i++) {
    const p = brick(1, 2, 2, o.hull, false);
    p.position.set(-xb - 0.3 - Math.sin(i * 0.45) * 0.6, deck + i * 0.3, 0);
    p.rotation.z = -i * 0.25;
    g.add(p);
  }
  const prow = brick(2, 2, 3, o.hull);
  prow.position.set(xb - 0.1, deck, 0);
  g.add(prow);
  for (const s of [-1, 1]) {
    g.add(mesh(new CylinderGeometry(0.16, 0.16, 0.04, 14), plastic('#ffffff'), xb - 0.4, deck - 0.2, s * (halfBeams[slices - 1] + 0.03)).rotateX(Math.PI / 2));
    g.add(mesh(new CylinderGeometry(0.08, 0.08, 0.05, 12), plastic('#1d1d1e'), xb - 0.36, deck - 0.2, s * (halfBeams[slices - 1] + 0.05)).rotateX(Math.PI / 2));
  }
  // Shields along both rails.
  const shieldGeo = new CylinderGeometry(0.2, 0.2, 0.05, 14);
  shieldGeo.rotateX(Math.PI / 2);
  for (let k = 2; k < slices - 2; k++) {
    for (const s of [-1, 1]) {
      const x = (k - (slices - 1) / 2) * 2 * STUD;
      g.add(mesh(shieldGeo, plastic(o.shields[k % o.shields.length]), x, deck + 0.12, s * (halfBeams[k] + 0.03)));
    }
  }
  // The mast and the sail on its yard.
  g.add(mesh(new CylinderGeometry(0.09, 0.09, 4.6, 10), plastic('#5c3a21'), 0.4, deck + 2.3));
  const yard = brick(1, 14, 1, '#5c3a21', false);
  yard.position.set(0.4, deck + 4.2, 0);
  g.add(yard);
  const sail = new Group();
  sail.position.set(0.52, deck + 4.2, 0);
  const sailMat = plastic(o.sail);
  sail.add(mesh(new BoxGeometry(0.06, 2.6, 5.0), sailMat, 0, -1.3));
  sail.scale.y = o.sailUp === false ? 0.08 : 1;
  g.add(sail);
  // Oars: pivots on the rail, angled out and down into the water.
  const oars: Group[] = [];
  const oarGeo = new CylinderGeometry(0.035, 0.035, 2.6, 6);
  oarGeo.rotateX(Math.PI / 2);
  const oarMat = plastic('#AA7D55');
  for (let k = 3; k < slices - 3; k++) {
    for (const s of [-1, 1]) {
      const p = new Group();
      p.rotation.order = 'YXZ';
      p.position.set((k - (slices - 1) / 2) * 2 * STUD, deck - 0.3, s * halfBeams[k]);
      p.add(mesh(oarGeo, oarMat, 0, 0, s * 1.3));
      p.add(mesh(new BoxGeometry(0.04, 0.5, 0.5), oarMat, 0, 0, s * 2.5));
      p.userData.side = s;
      p.rotation.x = s * 0.26;
      g.add(p);
      oars.push(p);
    }
  }
  return { group: g, oars, sail, deck };
}

function row(oars: Group[], t: number, speed = 4, amp = 0.35) {
  for (const p of oars) {
    const s = p.userData.side as number;
    const ph = t * speed;
    p.rotation.y = -s * Math.sin(ph) * amp;
    p.rotation.x = s * (0.26 - 0.1 * Math.cos(ph));
  }
}

function camera(aspect: number, fov = 40) {
  return new PerspectiveCamera(fov, aspect, 0.1, 800);
}

// ------------------------------------------------------------ set dressing

/** Far things need not cast shadows. */
function noShadow<T extends Object3D>(o: T): T {
  o.traverse((c) => (c.castShadow = false));
  return o;
}

/** An amphora: a tapering jar with neck and handles. */
function amphora(color = '#AA7D55', s = 1): Group {
  const g = new Group();
  const mat = plastic(color);
  g.add(mesh(new CylinderGeometry(0.16 * s, 0.07 * s, 0.5 * s, 10), mat, 0, 0.25 * s));
  g.add(mesh(new CylinderGeometry(0.06 * s, 0.1 * s, 0.18 * s, 8), mat, 0, 0.59 * s));
  for (const x of [-1, 1]) g.add(mesh(new BoxGeometry(0.04 * s, 0.18 * s, 0.04 * s), mat, x * 0.1 * s, 0.55 * s));
  return g;
}

/** A market stall: a plank counter under a striped awning, with wares on it. */
function stall(awning: string, wares: string[] = ['#F8BB3D', '#FF698F', '#A0BCAC']): Group {
  const g = new Group();
  const wood = plastic('#AA7D55');
  const counter = slab(6, 3, 3, '#AA7D55', false);
  g.add(counter);
  for (const x of [-1.1, 1.1]) for (const z of [-0.5, 0.5]) g.add(mesh(new CylinderGeometry(0.04, 0.04, 1.8, 6), wood, x, 0.9, z));
  for (let k = 0; k < 4; k++) g.add(mesh(new BoxGeometry(0.62, 0.06, 1.3), plastic(k % 2 ? '#ffffff' : awning), -0.9 + k * 0.6, 1.82, 0));
  for (let k = 0; k < 5; k++) {
    const c = wares[k % wares.length];
    g.add(mesh(k % 2 ? new SphereGeometry(0.12, 8, 6) : new BoxGeometry(0.26, 0.18, 0.26), plastic(c), -0.9 + k * 0.45, 0.56, 0.1 * (k % 3) - 0.1));
  }
  return g;
}

/** A dog with a wagging tail, facing +z. */
function dog(color = '#AA7D55') {
  const b = beast({ w: 0.28, h: 0.26, l: 0.6, legH: 0.24, legW: 0.08, color });
  const head = new Group();
  head.position.set(0, 0.58, 0.34);
  head.add(mesh(new BoxGeometry(0.24, 0.22, 0.24), b.mat), mesh(new BoxGeometry(0.14, 0.1, 0.16), b.mat, 0, -0.05, 0.16));
  for (const s of [-1, 1]) head.add(mesh(new BoxGeometry(0.06, 0.12, 0.06), plastic('#5c3a21'), s * 0.09, 0.14, -0.04));
  head.add(mesh(new BoxGeometry(0.05, 0.04, 0.04), plastic('#1d1d1e'), 0, -0.03, 0.25));
  b.group.add(head);
  const tail = new Group();
  tail.position.set(0, 0.48, -0.3);
  tail.add(mesh(new BoxGeometry(0.05, 0.05, 0.26), b.mat, 0, 0.06, -0.12).rotateX(-0.6));
  b.group.add(tail);
  return { ...b, head, tail };
}

/** A hen or a pigeon on the ground, pecking. */
function hen(color = '#ffffff', comb = '#FF698F') {
  const g = new Group();
  const mat = plastic(color);
  g.add(mesh(new BoxGeometry(0.2, 0.18, 0.28), mat, 0, 0.17));
  const head = new Group();
  head.position.set(0, 0.28, 0.12);
  head.add(mesh(new BoxGeometry(0.11, 0.12, 0.11), mat, 0, 0.04, 0.02), mesh(new BoxGeometry(0.04, 0.04, 0.07), plastic('#F8BB3D'), 0, 0.03, 0.1));
  if (comb) head.add(mesh(new BoxGeometry(0.03, 0.05, 0.08), plastic(comb), 0, 0.12, 0.02));
  g.add(head);
  g.add(mesh(new BoxGeometry(0.03, 0.08, 0.03), plastic('#F8BB3D'), 0.05, 0.04, 0), mesh(new BoxGeometry(0.03, 0.08, 0.03), plastic('#F8BB3D'), -0.05, 0.04, 0));
  return { group: g, head };
}

function peck(h: { head: Group }, t: number, k: number) {
  h.head.rotation.x = Math.max(0, Math.sin(t * 3 + k * 1.9)) * 1.1;
}

/** A sheep (or a goat), facing +z. */
function sheep(color = '#ffffff', face = '#3a3530') {
  const s = beast({ w: 0.5, h: 0.42, l: 0.75, legH: 0.3, legW: 0.1, color, legColor: face });
  const head = mesh(new BoxGeometry(0.26, 0.26, 0.28), plastic(face), 0, 0.68, 0.46);
  s.group.add(head);
  return { ...s, head };
}

/** A pack mule with panniers, facing +z. */
function mule(color = '#AA7D55', load = '#E4CD9E') {
  const b = beast({ w: 0.46, h: 0.5, l: 1.1, legH: 0.6, legW: 0.13, color });
  const neck = mesh(new BoxGeometry(0.24, 0.6, 0.3), b.mat, 0, 1.25, 0.5);
  neck.rotation.x = 0.5;
  b.group.add(neck, mesh(new BoxGeometry(0.24, 0.26, 0.48), b.mat, 0, 1.48, 0.76));
  for (const s of [-1, 1]) b.group.add(mesh(new BoxGeometry(0.06, 0.32, 0.08), b.mat, s * 0.08, 1.74, 0.62));
  for (const s of [-1, 1]) b.group.add(mesh(new BoxGeometry(0.26, 0.4, 0.6), plastic(load), s * 0.34, 0.95, 0));
  b.group.add(mesh(new BoxGeometry(0.5, 0.2, 0.5), plastic('#AA7D55'), 0, 1.2, 0));
  eyes(b.group, 0.13, 1.52, 1.0);
  return b;
}

/** A torch or brazier flame that flickers; `f.flicker(t)` animates it. */
function flame(scale = 1) {
  const g = new Group();
  const outer = mesh(new ConeGeometry(0.16 * scale, 0.5 * scale, 8), glow('#ff9a3d'), 0, 0.25 * scale);
  const inner = mesh(new ConeGeometry(0.09 * scale, 0.32 * scale, 8), glow('#ffe07a'), 0, 0.17 * scale);
  outer.castShadow = inner.castShadow = false;
  g.add(outer, inner);
  return {
    group: g,
    flicker(t: number, k = 0) {
      const s = 1 + Math.sin(t * 17 + k * 3.1) * 0.18 + Math.sin(t * 29 + k) * 0.08;
      g.scale.set(1, s, 1);
      g.rotation.z = Math.sin(t * 11 + k) * 0.12;
    },
  };
}

/** A tripod brazier with its fire. */
function brazier() {
  const g = new Group();
  const bronze = gold();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = mesh(new CylinderGeometry(0.03, 0.03, 1.1, 6), bronze, Math.cos(a) * 0.18, 0.55, Math.sin(a) * 0.18);
    leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    g.add(leg);
  }
  g.add(mesh(new CylinderGeometry(0.32, 0.18, 0.2, 12), bronze, 0, 1.1));
  const f = flame(1.3);
  f.group.position.y = 1.18;
  g.add(f.group);
  return { group: g, flicker: f.flicker };
}

/** A white marble statue of a minifig on a pedestal. */
function marbleStatue(color = '#ffffff', pedestal = 4) {
  const g = new Group();
  g.add(slab(2, 2, pedestal, '#E4CD9E', false));
  const f = figure(color, null, color);
  const mat = plastic(color);
  f.group.traverse((o) => {
    if ((o as Mesh).isMesh) (o as Mesh).material = mat;
  });
  f.group.position.y = pedestal * PLATE;
  f.right.rotation.x = -2.2;
  g.add(f.group);
  return g;
}

/** A citizen: a minifig, optionally in a toga. */
function citizen(k: number, toga = false): Fig {
  const torsos = ['#ffffff', '#FF698F', '#36AEBF', '#F8BB3D', '#9a5aaa', '#A0BCAC', '#E4ADC8', '#E4CD9E'];
  const hats = [null, '#5c3a21', '#2b2620', '#F2CD37', '#AA7D55'];
  const f = figure(toga ? '#ffffff' : torsos[k % torsos.length], hats[(k * 3) % hats.length], ['#AA7D55', '#ffffff', '#6C6E68', '#6074A1'][k % 4]);
  if (toga) drape(f, k % 3 === 0 ? '#9a5aaa' : '#ffffff');
  return f;
}

/** Wave one arm overhead. */
function wave(f: Fig, t: number, k = 0, amt = 1) {
  f.right.rotation.x = -amt * (2.6 + Math.sin(t * 6 + k) * 0.3);
  f.right.rotation.z = amt * Math.sin(t * 6 + k) * 0.35;
}

/** Look around: a slow turn of the whole figure about its base heading. */
function idle(f: Fig, base: number, t: number, k = 0, amp = 0.35) {
  f.group.rotation.y = base + Math.sin(t * 0.9 + k * 1.7) * amp;
}

/** A canvas army tent (a ridge tent of plates). */
function tent(color = '#E4CD9E') {
  const g = new Group();
  const r = roof(1.8, 1.3, 2.2, color, plastic(color));
  g.add(r);
  g.add(mesh(new BoxGeometry(0.5, 0.8, 0.04), plastic('#5c3a21'), 0, 0.4, 1.11));
  return g;
}

/** A campfire: a ring of stones, logs and a flame. */
function campfire() {
  const g = new Group();
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    g.add(mesh(new BoxGeometry(0.2, 0.14, 0.2), plastic('#A0A5A9'), Math.cos(a) * 0.42, 0.07, Math.sin(a) * 0.42));
  }
  for (const r of [0.4, -0.5, 1.4]) g.add(mesh(new CylinderGeometry(0.06, 0.06, 0.6, 6), plastic('#5c3a21'), 0, 0.08, 0).rotateZ(Math.PI / 2).rotateX(r));
  const f = flame(1.4);
  f.group.position.y = 0.08;
  g.add(f.group);
  return { group: g, flicker: f.flicker };
}

/** A tall pennant streamer for mastheads. */
function pennant(color: string, len = 1.2): Group {
  const g = new Group();
  const geo = new BoxGeometry(len, 0.28, 0.03);
  geo.translate(len / 2, -0.14, 0);
  const p = geo.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getX(i) > len * 0.5) p.setY(i, p.getY(i) * 0.5 - 0.07);
  geo.computeVertexNormals();
  g.add(mesh(geo, plastic(color)));
  return g;
}

// ================================================================ 1. founding

/** 753 BC: Romulus ploughs the sacred furrow round the Palatine; the she-wolf and the twins; the first huts. */
function founding(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#E8D5C0', 60, 240);
  light(scene, '#eaf2ff', '#6a7a3a', 1.0, 2.2, [30, 50, 35]);
  scene.add(field(260, 260, '#5a8f43'));
  // The other hills of Rome, and the Tiber below them.
  for (const [x, z, w, l] of [[-34, -40, 40, 6], [-4, -52, 50, 7], [30, -42, 36, 5], [52, -20, 30, 5], [-50, -12, 26, 4]] as [number, number, number, number][]) {
    const h = hill(w, w - 6, l, '#5a8f43', '#A0BCAC', 3);
    h.position.set(x, 0, z);
    scene.add(h);
  }
  const tiber = pool(300, 7, '#36AEBF');
  tiber.mesh.position.set(0, 0.06, -26);
  scene.add(tiber.mesh);
  for (let k = 0; k < 14; k++) {
    const c = cypress(0.8 + rnd(k) * 0.6);
    c.position.set(-40 + k * 6 + rnd(k + 9) * 3, 0, -18 - rnd(k + 3) * 4);
    scene.add(c);
  }
  const C = new Vector3(0, 0, -1);
  const R = 6.2;
  const at = (th: number, dr = 0) => new Vector3(C.x + (R + dr) * Math.sin(th), 0, C.z + (R + dr) * Math.cos(th));
  const heading = (th: number) => Math.atan2(Math.cos(th), -Math.sin(th));
  // The furrow: dark earth turned over, with a ridge thrown up outside it.
  const a0 = -1.25;
  const a1 = 1.05;
  const span = 5.9;
  const N = 110;
  const furrow = new InstancedMesh(new BoxGeometry(0.5, 0.1, 0.42), plastic('#5c3a21'), N);
  const ridgeI = new InstancedMesh(new BoxGeometry(0.42, 0.1, 0.4), plastic('#E4CD9E'), N);
  const mm = new Matrix4();
  for (let k = 0; k < N; k++) {
    const th = a0 - (span - (a1 - a0)) + (k / N) * span;
    const p = at(th);
    const q = new Quaternion().setFromEuler(new Euler(0, heading(th) + Math.PI / 2, 0));
    furrow.setMatrixAt(k, mm.compose(p.clone().setY(0.05), q, new Vector3(1, 1, 1)));
    ridgeI.setMatrixAt(k, mm.compose(at(th, 0.42).setY(0.05), q, new Vector3(1, 0.6 + rnd(k) * 0.8, 0.7 + rnd(k + 1) * 0.5)));
  }
  furrow.receiveShadow = ridgeI.castShadow = true;
  scene.add(furrow, ridgeI);
  const furrowAngle = (k: number) => a0 - (span - (a1 - a0)) + (k / N) * span;
  // Romulus, the white ox and cow, the yoke and the plough.
  const team = [ox('#ffffff'), ox('#ffffff')];
  for (const o of team) scene.add(o.group);
  const yoke = mesh(new BoxGeometry(1.9, 0.14, 0.16), plastic('#7a4a28'));
  scene.add(yoke);
  const plough = new Group();
  plough.add(mesh(new BoxGeometry(0.12, 0.12, 2.0), plastic('#7a4a28'), 0, 0.45, 1.0).rotateX(-0.2));
  plough.add(mesh(new ConeGeometry(0.14, 0.5, 4), plastic('#6C6E68'), 0, 0.12, 0.05).rotateX(Math.PI / 2));
  plough.add(mesh(new BoxGeometry(0.1, 0.1, 0.9), plastic('#7a4a28'), 0, 0.55, -0.35).rotateX(0.8));
  scene.add(plough);
  const romulus = figure('#ffffff', null, '#ffffff');
  drape(romulus, '#9a5aaa');
  laurel(romulus);
  const cape = mesh(new BoxGeometry(0.5, 0.7, 0.05), plastic('#9a5aaa'), 0, 0.75, -0.16);
  romulus.group.add(cape);
  scene.add(romulus.group);
  const lituus = mesh(new CylinderGeometry(0.025, 0.025, 1.2, 6), gold(), 0.07, -0.3, 0.1);
  romulus.right.add(lituus);
  // The she-wolf by the Lupercal cave under the fig tree, the twins beneath her.
  const den = new Group();
  const cave = hill(14, 10, 4, '#A0A5A9', '#5a8f43', 2);
  den.add(cave);
  den.add(mesh(new BoxGeometry(1.6, 1.3, 0.1), plastic('#3a3530'), 0, 0.65, 2.02));
  const fig = tree(1.2);
  fig.position.set(2.4, 0, 0.6);
  den.add(fig);
  const lupa = wolf('#A0A5A9');
  lupa.group.scale.setScalar(1.35);
  lupa.group.position.set(-0.4, 0, 3.2);
  lupa.group.rotation.y = Math.PI / 2;
  den.add(lupa.group);
  const twins = [0, 1].map((k) => {
    const f = figure('#ffffff', null, '#ffffff');
    f.group.scale.setScalar(0.36);
    f.group.position.set(-0.55 + k * 0.6, 0, 3.55 - k * 0.5);
    f.group.rotation.y = -Math.PI / 2 + 0.6 - k * 1.2;
    den.add(f.group);
    return f;
  });
  den.position.set(-9.5, 0, 2.5);
  den.rotation.y = 0.5;
  scene.add(den);
  // Round huts of wattle and thatch, going up inside the line.
  const huts = [[-2.2, -3.2, 0], [1.4, -4.4, 0], [3.4, -1.6, 0.8], [-0.6, -0.4, 1.8], [-2.8, 1.2, 3.0]].map(([x, z, s]) => {
    const g = new Group();
    const wall = new Group();
    wall.add(mesh(new CylinderGeometry(1.0, 1.0, 1.1, 16), plastic('#AA7D55'), 0, 0.55));
    wall.add(mesh(new BoxGeometry(0.5, 0.8, 0.1), plastic('#3a3530'), 0, 0.4, 0.98));
    g.add(wall);
    const thatch = new Group();
    thatch.add(mesh(new ConeGeometry(1.35, 1.3, 16), plastic('#E4CD9E'), 0, 0.65));
    thatch.add(mesh(new CylinderGeometry(0.14, 0.14, 0.2, 8), plastic('#AA7D55'), 0, 1.35));
    thatch.position.y = 1.1;
    g.add(thatch);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.add(mesh(new CylinderGeometry(0.05, 0.05, 1.5, 6), plastic('#5c3a21'), Math.cos(a) * 1.02, 0.75, Math.sin(a) * 1.02));
    }
    g.position.set(x, 0, z);
    g.rotation.y = -Math.atan2(x, 8);
    scene.add(g);
    return { g, wall, thatch, s };
  });
  // Each builder stands just clear of the hut he works on (the thatch overhangs to 1.35).
  const builders = [[2, 0.6, 0.8], [2, 0, -1], [3, 0.2, 1], [4, 0.9, 0.45]].map(([h, dx, dz], k) => {
    const f = figure(['#AA7D55', '#E4CD9E', '#A0BCAC', '#E8D5C0'][k], k % 2 ? null : '#AA7D55', '#AA7D55');
    const hp = huts[h].g.position;
    const l = Math.hypot(dx, dz);
    f.group.position.set(hp.x + (dx / l) * 1.9, 0, hp.z + (dz / l) * 1.9);
    f.group.lookAt(hp.x, 0, hp.z);
    const mallet = mesh(new BoxGeometry(0.12, 0.12, 0.3), plastic('#7a4a28'), 0.07, -0.42, 0.12);
    f.right.add(mallet);
    scene.add(f.group);
    return f;
  });
  // The twelve vultures of the augury.
  const birds = Array.from({ length: 12 }, (_, k) => {
    const g = new Group();
    const mat = plastic('#6C6E68');
    g.add(mesh(new BoxGeometry(0.24, 0.16, 0.6), mat));
    const wings = [-1, 1].map((s) => {
      const p = new Group();
      p.add(mesh(new BoxGeometry(0.8, 0.05, 0.36), mat, s * 0.42, 0, 0));
      g.add(p);
      return p;
    });
    g.userData.phase = (k / 12) * Math.PI * 2;
    g.userData.r = 7 + (k % 3) * 2;
    g.userData.y = 7.5 + (k % 4) * 1.0;
    scene.add(g);
    return { g, wings };
  });
  const dirt = spray(300, '#AA7D55', 0.16);
  scene.add(dirt.points);
  // Romulus's companions walk behind the plough, the first citizens; a dog trots with them.
  const followers = [0, 1, 2, 3, 4, 5].map((k) => {
    const f = figure(['#E4CD9E', '#AA7D55', '#A0BCAC', '#ffffff', '#E8D5C0', '#F8BB3D'][k], k % 3 === 1 ? null : '#AA7D55', '#AA7D55');
    if (k % 2 === 0) f.right.add(mesh(new CylinderGeometry(0.03, 0.03, 1.5, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06));
    else f.left.add(mesh(new CylinderGeometry(0.2, 0.15, 0.24, 10), plastic('#E4CD9E'), -0.05, -0.42, 0.12));
    scene.add(f.group);
    return f;
  });
  const hound = dog('#AA7D55');
  scene.add(hound.group);
  // Life inside the line: a cooking fire, a pot, jars and a log pile; hens; children at play.
  const fire = campfire();
  fire.group.position.set(1.2, 0, -2.2);
  scene.add(fire.group);
  // The pot stands outside the ring the children run round the fire.
  const pot = mesh(new CylinderGeometry(0.28, 0.2, 0.34, 12), plastic('#6C6E68'), 1.2, 0.17, -0.62);
  pot.add(mesh(new CylinderGeometry(0.24, 0.24, 0.02, 12), plastic('#E4CD9E'), 0, 0.16, 0));
  scene.add(pot);
  const cook = figure('#E4ADC8', '#AA7D55', '#ffffff');
  cook.group.position.set(1.3, 0, 0.2);
  cook.group.lookAt(1.2, 0, -0.62);
  cook.right.add(mesh(new CylinderGeometry(0.025, 0.025, 0.9, 6), plastic('#7a4a28'), 0.07, -0.5, 0.25).rotateX(0.9));
  scene.add(cook.group);
  const fireSmoke = smoke(60, '#ffffff', 0.9);
  scene.add(fireSmoke.points);
  [[4.6, -3.2], [4.9, -2.7], [-3.9, -1.6], [0.2, -5.6]].forEach(([x, z], k) => {
    const a = amphora(k % 2 ? '#AA7D55' : '#E4CD9E', 1.2);
    a.position.set(x, 0, z);
    scene.add(a);
  });
  const logs = new Group();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) logs.add(mesh(new CylinderGeometry(0.13, 0.13, 1.5, 8).rotateX(Math.PI / 2), plastic(j % 2 ? '#7a4a28' : '#5c3a21'), j * 0.27 - 0.27 + i * 0.13, 0.13 + i * 0.23, 0));
  logs.position.set(-3.8, 0, -4.4);
  logs.rotation.y = 0.6;
  scene.add(logs);
  const hens = [[2.6, 0.6], [3.0, 0.2], [-1.6, -2.0], [0.4, 1.2], [2.2, 1.0]].map(([x, z], k) => {
    const h = hen(k % 2 ? '#ffffff' : '#AA7D55');
    h.group.position.set(x, 0, z);
    h.group.rotation.y = rnd(k + 40) * 6;
    scene.add(h.group);
    return h;
  });
  const kids = [0, 1].map((k) => {
    const f = figure(k ? '#36AEBF' : '#F8BB3D', null, '#AA7D55');
    f.group.scale.setScalar(0.65);
    scene.add(f.group);
    return f;
  });
  // Faustulus the shepherd who found the twins, his flock grazing by the furrow.
  const shepherd = figure('#AA7D55', '#E4CD9E', '#5c3a21');
  const crook = mesh(new CylinderGeometry(0.03, 0.03, 1.8, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06);
  crook.add(mesh(new TorusGeometry(0.12, 0.025, 6, 10, Math.PI), plastic('#7a4a28'), 0.12, 0.9, 0));
  shepherd.right.add(crook);
  shepherd.group.position.set(-6.4, 0, 6.0);
  shepherd.group.rotation.y = -2.4;
  scene.add(shepherd.group);
  const flock = Array.from({ length: 9 }, (_, k) => {
    const s = sheep(k === 4 ? '#3a3530' : '#ffffff', '#3a3530');
    s.group.position.set(8.8 + (k % 3) * 1.6 + rnd(k + 60) * 0.4, 0, -1.6 + Math.floor(k / 3) * 1.2 + rnd(k + 70) * 0.5);
    s.group.rotation.y = 1.3 + rnd(k + 80) * 0.7; // grazing, all drifting the same way
    scene.add(s.group);
    return s;
  });
  const cam = camera(aspect);
  return {
    scene,
    camera: cam,
    duration: 7.5,
    update(t, dt) {
      tiber.map.offset.x += dt * 0.25;
      const th = a0 + (a1 - a0) * (t / 7.5);
      const rp = at(th);
      romulus.group.position.copy(rp);
      romulus.group.rotation.y = heading(th);
      walk(romulus, t, 6, 0.15);
      romulus.left.rotation.x = -0.75;
      romulus.right.rotation.x = -0.75 + Math.sin(t * 6) * 0.05;
      const pp = at(th + 0.16);
      plough.position.copy(pp);
      plough.rotation.y = heading(th + 0.16);
      team.forEach((o, k) => {
        const p = at(th + 0.52, (k - 0.5) * 1.1);
        o.group.position.copy(p);
        o.group.rotation.y = heading(th + 0.52);
        trot(o.legs, t, 6, 0.35);
      });
      yoke.position.copy(at(th + 0.6)).setY(1.34);
      yoke.rotation.y = heading(th + 0.6);
      let count = 0;
      for (let k = 0; k < N; k++) if (furrowAngle(k) < th + 0.12) count = k + 1;
      furrow.count = ridgeI.count = count;
      if (Math.random() < 0.5) dirt.burst(at(th + 0.14, 0.3).setY(0.2), 3, 2.2);
      dirt.update(dt, 0);
      // The huts rise: posts, then walls, then thatch dropped on.
      for (const h of huts) {
        const w = smooth(h.s, h.s + 1.6, t);
        h.wall.scale.y = Math.max(0.01, w);
        const r = smooth(h.s + 1.6, h.s + 2.3, t);
        h.thatch.visible = r > 0;
        h.thatch.position.y = 1.1 + (1 - r) * 2.5;
      }
      builders.forEach((f, k) => (f.right.rotation.x = -1.4 + Math.abs(Math.sin(t * 7 + k)) * 0.9));
      lupa.tail.rotation.y = Math.sin(t * 5) * 0.5;
      lupa.head.rotation.y = Math.sin(t * 0.8) * 0.3;
      twins.forEach((f, k) => (f.right.rotation.x = -1.8 + Math.sin(t * 4 + k * 2) * 0.6));
      // The vultures wheel in from the north at the moment of the augury.
      for (const b of birds) {
        const ph = b.g.userData.phase + t * 0.5;
        const come = smooth(2.2, 4.4, t);
        const r = b.g.userData.r + (1 - come) * 50;
        b.g.position.set(C.x + Math.cos(ph) * r, b.g.userData.y + (1 - come) * 6, C.z - 2 + Math.sin(ph) * r * 0.6 - (1 - come) * 30);
        b.g.rotation.y = -ph;
        const flap = Math.sin(t * 8 + ph * 3) * 0.4;
        b.wings[0].rotation.z = flap;
        b.wings[1].rotation.z = -flap;
      }
      followers.forEach((f, k) => {
        const fth = th - 0.22 - Math.floor(k / 2) * 0.16;
        f.group.position.copy(at(fth, k % 2 ? -0.3 : -1.0));
        f.group.rotation.y = heading(fth);
        walk(f, t, 6, 0.45, k);
        if (k === 5) wave(f, t, k, smooth(2.4, 3.0, t) - smooth(5.0, 5.6, t)); // pointing up at the vultures
      });
      // The dog trots at the tail of the little procession, clear of the huts.
      const hth = th - 0.8 + Math.sin(t * 1.3) * 0.04;
      hound.group.position.copy(at(hth, -0.65));
      hound.group.rotation.y = heading(hth);
      trot(hound.legs, t, 12, 0.5);
      hound.tail.rotation.y = Math.sin(t * 14) * 0.6;
      fire.flicker(t);
      if (Math.random() < 0.25) fireSmoke.emit(new Vector3(1.2, 0.8, -2.2), 1, new Vector3(0.15, 0.9, 0), 0.2);
      fireSmoke.update(dt, 3.5);
      cook.right.rotation.x = -0.9 + Math.sin(t * 3) * 0.15;
      cook.right.rotation.z = Math.cos(t * 3) * 0.25;
      hens.forEach((h, k) => peck(h, t, k));
      kids.forEach((f, k) => {
        const a = t * 1.6 + k * Math.PI;
        f.group.position.set(1.2 + Math.cos(a) * 0.95, 0, -2.2 + Math.sin(a) * 0.95);
        f.group.rotation.y = -a;
        walk(f, t, 13, 0.8, k);
      });
      shepherd.right.rotation.x = -0.5 + Math.sin(t * 0.8) * 0.1;
      idle(shepherd, -2.4, t, 0, 0.25);
      flock.forEach((s, k) => (s.head.position.y = 0.62 - Math.max(0, Math.sin(t * 1.4 + k * 2.3)) * 0.22));
      const c = smooth(0, 7.5, t);
      cam.position.set(lerp(8, -5, c), lerp(8.5, 7.5, c), lerp(19, 19.5, c));
      cam.lookAt(lerp(-2.5, -2.5, c), lerp(1.5, 2.6, c), 0);
    },
  };
}

// ================================================================ 2. the Appian Way

/** 312 BC: the Via Appia laid course on course toward the horizon, with milestones, a cart, travellers and the aqueduct. */
function appianWay(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 50, 220);
  light(scene, '#eaf2ff', '#6a7a3a', 1.0, 2.2, [-30, 50, 30]);
  scene.add(field(300, 300, '#5a8f43'));
  // The road bed: a raised agger of sand, gravel over it, paving stones on top.
  const zFar = -110;
  const zNear = 14;
  const seg = 0.8;
  const nSeg = Math.round((zNear - zFar) / seg);
  const bed = slab(10, Math.round((zNear - zFar) / STUD), 2, '#E4CD9E', false);
  bed.position.z = (zNear + zFar) / 2;
  scene.add(bed);
  const bedTop = 2 * PLATE;
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.32 });
  const gravel = new InstancedMesh(new BoxGeometry(3.6, 0.16, seg - 0.02), plastic('#A0A5A9'), nSeg);
  const paving = new InstancedMesh(new BoxGeometry(seg - 0.04, 0.18, seg - 0.04), white, nSeg * 4);
  const curbs = new InstancedMesh(new BoxGeometry(0.36, 0.34, seg - 0.03), plastic('#ffffff'), nSeg * 2);
  const m = new Matrix4();
  const col = new Color();
  for (let k = 0; k < nSeg; k++) {
    const z = zFar + (k + 0.5) * seg;
    gravel.setMatrixAt(k, m.makeTranslation(0, bedTop + 0.08, z));
    for (let i = 0; i < 4; i++) {
      paving.setMatrixAt(k * 4 + i, m.makeTranslation((i - 1.5) * seg, bedTop + 0.25, z));
      paving.setColorAt(k * 4 + i, col.set(pastel(rnd(k * 4 + i) < 0.55 ? '#6C6E68' : rnd(k + i) < 0.6 ? '#A0A5A9' : '#ffffff')));
    }
    curbs.setMatrixAt(k * 2, m.makeTranslation(-1.8, bedTop + 0.17, z));
    curbs.setMatrixAt(k * 2 + 1, m.makeTranslation(1.8, bedTop + 0.17, z));
  }
  for (const im of [gravel, paving, curbs]) {
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  }
  const front = (t: number) => -1.5 + 6 * smooth(0.3, 7.2, t);
  // Milestones, cypresses, umbrella pines and tombs along the way.
  for (let z = -7; z > zFar; z -= 14) {
    if (Math.abs(z + 48) < 3) continue; // no milestone inside the aqueduct's pier
    const ms = new Group();
    ms.add(mesh(new CylinderGeometry(0.28, 0.3, 1.3, 14), plastic('#ffffff'), 0, 0.65));
    ms.add(slab(2, 2, 1, '#A0A5A9'));
    ms.children[1].position.y = 1.3;
    ms.add(mesh(new BoxGeometry(0.3, 0.06, 0.04), plastic('#6C6E68'), 0, 0.95, 0.29), mesh(new BoxGeometry(0.2, 0.06, 0.04), plastic('#6C6E68'), 0, 0.8, 0.29));
    ms.position.set(2.5, 0, z);
    ms.rotation.y = -Math.PI / 2;
    scene.add(ms);
  }
  for (let k = 0; k < 26; k++) {
    const side = k % 2 ? 1 : -1;
    const z = -6 - k * 4.5;
    const tr = k % 3 === 0 ? stonePine(0.9 + rnd(k) * 0.3) : cypress(0.9 + rnd(k) * 0.6);
    tr.position.set(side * (side > 0 ? 7 + rnd(k + 4) * 3 : 4.5 + rnd(k + 4) * 2.5), 0, z);
    scene.add(tr);
    if (k % 5 === 2) {
      const tomb = new Group();
      tomb.add(mesh(new CylinderGeometry(1.0, 1.0, 1.4, 18), plastic('#ffffff'), 0, 0.7));
      tomb.add(mesh(new CylinderGeometry(0.9, 1.0, 0.3, 18), plastic('#FF698F'), 0, 1.55));
      tomb.add(slab(5, 5, 2, '#E4CD9E', false));
      tomb.position.set(-side * 6.5, 0, z - 2);
      tomb.children[2].position.y = -0.0;
      scene.add(tomb);
    }
  }
  // The aqueduct striding across the Campagna, under which the road passes.
  const aq = new Group();
  // Arches wide enough that the whole road bed (4 wide) runs through the middle one.
  const ag1 = archGeo(5.2, 4.2, 1.4, 4.4, 2.4);
  const ag2 = archGeo(5.2, 2.4, 1.2, 3.0, 1.0);
  const aqMat = plastic('#E4CD9E');
  for (let k = -13; k <= 13; k++) {
    aq.add(mesh(ag1, aqMat, k * 5.2, 0, 0));
    aq.add(mesh(ag2, aqMat, k * 5.2, 4.2, 0));
  }
  const chan = slab(330, 4, 4, '#E8D5C0');
  chan.position.y = 6.6;
  aq.add(chan);
  aq.position.set(0, 0, -48);
  aq.rotation.y = 0.12;
  scene.add(aq);
  // The work gang at the head of the road.
  const diggers = [0, 1].map((k) => {
    const f = legionary({ shield: false, legs: '#FF698F', crest: null });
    const spade = new Group();
    spade.add(mesh(new CylinderGeometry(0.03, 0.03, 1.1, 6), plastic('#7a4a28'), 0, 0.3, 0));
    spade.add(mesh(new BoxGeometry(0.26, 0.3, 0.04), plastic('#6C6E68'), 0, -0.3, 0));
    spade.position.set(0.07, -0.4, 0.1);
    f.right.add(spade);
    f.group.rotation.y = k ? -2.6 : 2.6;
    scene.add(f.group);
    return f;
  });
  const carriers = [0, 1, 2].map((k) => {
    const f = legionary({ shield: false, legs: '#FF698F', crest: null, torso: k === 1 ? '#E4CD9E' : undefined });
    const stone = mesh(new BoxGeometry(0.6, 0.18, 0.6), plastic('#6C6E68'), 0, 1.75, 0.0);
    f.group.add(stone);
    scene.add(f.group);
    return { f, stone, ph: k * 2.1 };
  });
  const rammer = legionary({ shield: false, crest: null });
  const pole = mesh(new CylinderGeometry(0.05, 0.05, 1.6, 6), plastic('#7a4a28'), 0.07, -0.4, 0.15);
  pole.add(mesh(new CylinderGeometry(0.16, 0.16, 0.2, 10), plastic('#6C6E68'), 0, -0.8, 0));
  rammer.right.add(pole);
  scene.add(rammer.group);
  const centurion = legionary({ crest: 'cross', shield: false });
  const vitis = mesh(new CylinderGeometry(0.03, 0.03, 0.9, 6), plastic('#5c3a21'), 0.07, -0.5, 0.1);
  centurion.right.add(vitis);
  scene.add(centurion.group);
  const stack = new Group();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) stack.add(mesh(new BoxGeometry(0.7, 0.18, 0.7), plastic(j % 2 ? '#A0A5A9' : '#6C6E68'), j * 0.75 - 0.4 + i * 0.35, 0.09 + i * 0.19, 0));
  stack.position.set(4.2, 0, 0);
  scene.add(stack);
  // The finished road in use: an ox cart of amphorae, and travellers.
  const cart = new Group();
  const team = ox('#E4CD9E');
  team.group.position.z = 2.2;
  cart.add(team.group);
  cart.add(slab(4, 6, 1, '#7a4a28'));
  cart.children[1].position.y = 0.7;
  const wheels = [-1, 1].map((s) => {
    const w = mesh(new CylinderGeometry(0.55, 0.55, 0.14, 16), plastic('#5c3a21'), s * 0.92, 0.6, 0);
    w.rotation.z = Math.PI / 2;
    w.add(mesh(new CylinderGeometry(0.15, 0.15, 0.18, 10), plastic('#E4CD9E')));
    cart.add(w);
    return w;
  });
  for (let k = 0; k < 6; k++) {
    const a = new Group();
    a.add(mesh(new CylinderGeometry(0.2, 0.12, 0.7, 10), plastic('#FF9a6a'), 0, 0.35));
    a.add(mesh(new CylinderGeometry(0.06, 0.08, 0.2, 8), plastic('#FF9a6a'), 0, 0.8));
    a.position.set(-0.4 + (k % 2) * 0.8, 0.9, -0.8 + Math.floor(k / 2) * 0.8);
    cart.add(a);
  }
  const driver = figure('#A0BCAC', '#AA7D55', '#AA7D55');
  driver.group.position.set(-0.3, 1.2, 1.0);
  driver.group.scale.y = 0.85;
  cart.add(driver.group);
  cart.position.set(0.7, bedTop + 0.34, 0);
  scene.add(cart);
  const travellers = [0, 1, 2, 3].map((k) => {
    const f = figure(['#ffffff', '#9a5aaa', '#36AEBF', '#F8BB3D'][k], k === 1 ? null : k === 3 ? '#E4CD9E' : '#AA7D55', ['#AA7D55', '#6C6E68', '#E4CD9E', '#AA7D55'][k]);
    if (k === 0) drape(f, '#FF698F');
    const staff = mesh(new CylinderGeometry(0.03, 0.03, 1.6, 6), plastic('#7a4a28'), 0.07, -0.2, 0.05);
    if (k % 2 === 0) f.right.add(staff);
    scene.add(f.group);
    return f;
  });
  const dust = smoke(200, '#E4CD9E', 1.0);
  scene.add(dust.points);
  // A surveyor sighting along his groma beside the head of the road.
  const surveyor = figure('#ffffff', '#AA7D55', '#AA7D55');
  drape(surveyor, '#36AEBF');
  scene.add(surveyor.group);
  const groma = new Group();
  groma.add(mesh(new CylinderGeometry(0.035, 0.035, 2.2, 6), plastic('#7a4a28'), 0, 1.1, 0));
  for (const r of [0, Math.PI / 2]) {
    const arm = mesh(new BoxGeometry(1.0, 0.04, 0.04), plastic('#7a4a28'), 0, 2.15, 0);
    arm.rotation.y = r;
    groma.add(arm);
  }
  const plumbs: Group[] = [];
  for (const [x, z] of [[0.48, 0], [-0.48, 0], [0, 0.48], [0, -0.48]]) {
    const p = new Group();
    p.position.set(x, 2.15, z);
    p.add(mesh(new CylinderGeometry(0.006, 0.006, 0.7, 4), plastic('#3a3530'), 0, -0.35, 0), mesh(new ConeGeometry(0.05, 0.12, 6), plastic('#6C6E68'), 0, -0.72, 0).rotateX(Math.PI));
    groma.add(p);
    plumbs.push(p);
  }
  scene.add(groma);
  // The legion's standard planted by the work, and a second cart unloading paving stones.
  const camVex = vexillum('#FF698F');
  scene.add(camVex);
  const cart2 = new Group();
  const ox2 = ox('#ffffff');
  ox2.group.position.z = 2.2;
  cart2.add(ox2.group);
  const bed2 = slab(4, 6, 1, '#7a4a28');
  bed2.position.y = 0.7;
  cart2.add(bed2);
  for (const s of [-1, 1]) cart2.add(mesh(new CylinderGeometry(0.55, 0.55, 0.14, 16), plastic('#5c3a21'), s * 0.92, 0.6, 0).rotateZ(Math.PI / 2));
  for (let k = 0; k < 4; k++) cart2.add(mesh(new BoxGeometry(0.6, 0.18, 0.6), plastic(k % 2 ? '#A0A5A9' : '#6C6E68'), -0.35 + (k % 2) * 0.7, 0.95, -0.6 + Math.floor(k / 2) * 0.8));
  cart2.rotation.y = Math.PI;
  scene.add(cart2);
  // A roadside taberna: a stall of wine and oil, a stack of amphorae, a hen or two.
  const tab = new Group();
  const st = stall('#FF698F', ['#F8BB3D', '#A0BCAC', '#FF698F']);
  tab.add(st);
  for (let k = 0; k < 6; k++) {
    const a = amphora(k % 2 ? '#AA7D55' : '#FF9a6a');
    a.position.set(1.7 + (k % 3) * 0.36, 0, -0.4 + Math.floor(k / 3) * 0.4);
    tab.add(a);
  }
  const keeper = figure('#F8BB3D', null, '#AA7D55');
  keeper.group.position.set(0, 0, -1.05);
  tab.add(keeper.group);
  tab.position.set(-4.6, 0, -9);
  tab.rotation.y = Math.PI / 2;
  scene.add(tab);
  const hens = [[-3.5, -7.4], [-3.4, -10.9], [-5.8, -7.2]].map(([x, z], k) => {
    const h = hen(k ? '#ffffff' : '#AA7D55');
    h.group.position.set(x, 0, z);
    h.group.rotation.y = k * 2.1;
    scene.add(h.group);
    return h;
  });
  // A merchant leading two pack mules, with his dog, behind the travellers.
  const merchant = figure('#9a5aaa', '#E4CD9E', '#AA7D55');
  scene.add(merchant.group);
  const mules = [0, 1].map((k) => {
    const m2 = mule(k ? '#AA7D55' : '#6C6E68', k ? '#FF698F' : '#E4CD9E');
    scene.add(m2.group);
    return m2;
  });
  const pup = dog('#ffffff');
  scene.add(pup.group);
  // A courier of the cursus publicus rides in along the verge.
  const courierH = horse('#AA7D55', '#5c3a21');
  const courier = figure('#36AEBF', '#AA7D55', '#AA7D55');
  courier.group.add(mesh(new BoxGeometry(0.4, 0.5, 0.05), plastic('#36AEBF'), 0, 0.85, -0.16));
  mount(courier, courierH.group, courierH.top, '#AA7D55');
  scene.add(courierH.group);
  // A shepherd and his flock in the field.
  const flock = Array.from({ length: 7 }, (_, k) => {
    const s = sheep('#ffffff');
    s.group.position.set(5.6 + (k % 4) * 1.4 + rnd(k) * 0.3, 0, -12.4 - Math.floor(k / 4) * 1.6 - rnd(k + 3) * 0.4);
    s.group.rotation.y = 2.2 + rnd(k + 9) * 0.8;
    scene.add(s.group);
    return s;
  });
  const shepherd = figure('#AA7D55', '#E4CD9E', '#5c3a21');
  shepherd.right.add(mesh(new CylinderGeometry(0.03, 0.03, 1.8, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06));
  shepherd.group.position.set(11.6, 0, -11.8);
  shepherd.group.rotation.y = -2.6;
  scene.add(shepherd.group);
  const cam = camera(aspect);
  let tamp = 0;
  return {
    scene,
    camera: cam,
    duration: 7.5,
    update(t, dt) {
      const F = front(t);
      // Gravel runs 3 units ahead of the paving; stones drop into place at the head.
      const gk = Math.max(0, Math.min(nSeg, Math.floor((F + 3 - zFar) / seg)));
      gravel.count = gk;
      const pk = Math.max(0, Math.min(nSeg, Math.ceil((F - zFar) / seg)));
      paving.count = pk * 4;
      curbs.count = pk * 2;
      for (let k = Math.max(0, pk - 3); k < pk; k++) {
        const z = zFar + (k + 0.5) * seg;
        const drop = Math.max(0, Math.min(1, (z - (F - 1.6)) / 1.6));
        for (let i = 0; i < 4; i++) paving.setMatrixAt(k * 4 + i, m.makeTranslation((i - 1.5) * seg, bedTop + 0.25 + drop * drop * 0.5 * (1 + i * 0.2), z));
      }
      paving.instanceMatrix.needsUpdate = true;
      diggers.forEach((f, k) => {
        f.group.position.set(k ? 1.0 : -1.1, bedTop, F + 2.6 + k * 1.0);
        f.right.rotation.x = -0.7 - Math.max(0, Math.sin(t * 5 + k * 1.5)) * 1.0;
        f.left.rotation.x = f.right.rotation.x;
        if (Math.sin(t * 5 + k * 1.5) > 0.97) dust.emit(new Vector3(f.group.position.x, bedTop + 0.1, f.group.position.z - 0.6), 1, new Vector3(0, 0.6, 0), 0.4);
      });
      carriers.forEach(({ f, ph }, k) => {
        // Back and forth between the stone stack and the head of the road, each in his own lane,
        // stepping up onto the road bed at its edge (x = 2).
        const u = 0.5 - 0.5 * Math.cos(t * 0.9 + ph);
        const going = Math.sin(t * 0.9 + ph) > 0;
        const x = lerp(3.1, -0.6 + k * 0.6, u);
        f.group.position.set(x, bedTop * smooth(2.25, 1.85, x), F + 0.3 + k * 0.65);
        f.group.rotation.y = going ? -Math.PI / 2 : Math.PI / 2;
        walk(f, t, 9, 0.5 * Math.min(1, Math.abs(Math.sin(t * 0.9 + ph)) * 3), k);
        f.left.rotation.x = f.right.rotation.x = going ? -2.9 : f.right.rotation.x;
        carriers[k].stone.visible = going;
      });
      rammer.group.position.set(0.4, bedTop + 0.34, F - 1.3);
      rammer.group.rotation.y = 0.4;
      const ram = Math.sin(t * 6);
      rammer.right.rotation.x = rammer.left.rotation.x = -0.6 - Math.max(0, ram) * 0.5;
      if (ram < -0.95 && tamp <= 0) {
        tamp = 0.3;
        dust.emit(new Vector3(0.6, bedTop + 0.5, F - 0.9), 3, new Vector3(0, 0.8, 0), 0.6);
      }
      tamp -= dt;
      centurion.group.position.set(-2.6, 0, F + 2.0);
      centurion.group.rotation.y = 1.9;
      centurion.right.rotation.x = -1.4 + Math.sin(t * 2) * 0.3;
      stack.position.z = F + 1.0;
      // The cart and the travellers come down the finished road toward the work.
      // At a steady walking pace: the cart in the right lane, people on foot in the left.
      const cz = lerp(-22, -13, t / 7.5);
      cart.position.z = cz;
      trot(team.legs, t, 9, 0.4);
      for (const w of wheels) w.rotation.x = cz / 0.55;
      travellers.forEach((f, k) => {
        f.group.position.set(k % 2 ? -0.62 : -1.3, bedTop + 0.34, lerp(-16 - k * 1.6, -5 - k * 1.3, t / 7.5));
        walk(f, t, 10, 0.5, k);
      });
      dust.update(dt, 2.5);
      surveyor.group.position.set(-3.4, 0, F + 0.95);
      surveyor.group.rotation.y = Math.PI + Math.sin(t * 0.7) * 0.3;
      surveyor.right.rotation.x = -1.5 + Math.sin(t * 1.3) * 0.2;
      groma.position.set(-3.4, 0, F - 0.1);
      plumbs.forEach((p, k) => (p.rotation.x = Math.sin(t * 2 + k) * 0.08));
      camVex.position.set(-2.9, 0, F + 2.9);
      camVex.rotation.z = Math.sin(t * 1.7) * 0.03;
      cart2.position.set(6.4, 0, F - 2.2);
      ox2.group.children[ox2.group.children.length - 1].rotation.z = Math.sin(t * 3) * 0.3; // tail swish
      keeper.right.rotation.x = -0.6 - Math.max(0, Math.sin(t * 2)) * 1.6;
      hens.forEach((h, k) => peck(h, t, k));
      const mz = lerp(-24, -13, t / 7.5);
      merchant.group.position.set(-0.9, bedTop + 0.34, mz);
      walk(merchant, t, 10, 0.5);
      merchant.left.rotation.x = -0.8;
      mules.forEach((m2, k) => {
        m2.group.position.set(-0.95, bedTop + 0.34, mz - 1.7 - k * 1.8);
        trot(m2.legs, t + k * 0.3, 9, 0.4);
      });
      pup.group.position.set(-1.45 + Math.sin(t * 1.5) * 0.08, bedTop + 0.34, mz + 1.0 + Math.sin(t * 2.3) * 0.25);
      trot(pup.legs, t, 14, 0.5);
      pup.tail.rotation.y = Math.sin(t * 15) * 0.6;
      const ride = smooth(0.5, 6.0, t);
      // Along the verge, clear of the milestones (x = 2.5), reining in as he arrives.
      courierH.group.position.set(3.3, 0, lerp(-42, F - 9, ride));
      trot(courierH.legs, t, 13, 0.55 * (1 - smooth(4.8, 6.0, t)));
      courier.right.rotation.x = -2.4 * smooth(5.4, 6.0, t);
      flock.forEach((sh, k) => (sh.head.position.y = 0.62 - Math.max(0, Math.sin(t * 1.4 + k * 2.3)) * 0.22));
      idle(shepherd, -2.6, t);
      const c = smooth(0, 7.5, t);
      cam.position.set(lerp(10, 7, c), lerp(6.5, 5.5, c), F + lerp(11, 10, c));
      cam.lookAt(-0.5, 1.0, F - 4);
    },
  };
}

// ================================================================ 3. Hannibal

/** Autumn 218 BC: elephants and the army climbing a snowy Alpine pass. */
function hannibal(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 30, 150);
  light(scene, '#e8f0ff', '#8a9ab0', 1.2, 1.8, [20, 40, 30]);
  const slope = 0.17;
  const pathTop = (x: number) => PLATE * Math.round((x * slope + 3) / PLATE);
  const cells: { x: number; z: number; h: number; color: string; studs?: boolean }[] = [];
  for (let x = -40; x <= 40; x += 0.8) cells.push({ x, z: 0, h: pathTop(x), color: '#E4CD9E', studs: false });
  const pathCells = cells.length;
  for (let x = -40; x <= 40; x += 1.6) {
    for (let j = 0; j < 22; j++) {
      const z = -2.4 - j * 1.6;
      const n = rnd(x * 3 + j * 17);
      const h = Math.min(pathTop(x) + 4.5 + n, pathTop(x) + 0.5 + j * 0.6 + n * 0.8);
      cells.push({ x, z, h: PLATE * 3 * Math.round(h / (PLATE * 3)), color: n < 0.22 && j > 1 ? '#A0A5A9' : '#ffffff', studs: j < 6 });
    }
    for (let j = 0; j < 10; j++) {
      const z = 2.4 + j * 1.6;
      const n = rnd(x * 5 + j * 31);
      const h = pathTop(x) - 0.3 - j * 0.6 - n * 0.5;
      cells.push({ x, z, h: PLATE * 3 * Math.round(h / (PLATE * 3)), color: n < 0.18 ? '#A0A5A9' : '#ffffff', studs: j < 7 });
    }
  }
  // The path is a 3.2-wide band of 2-stud columns.
  const ter = terrain(cells.slice(pathCells), 1.6, -10);
  scene.add(ter);
  const path = terrain(
    cells.slice(0, pathCells).map((c) => ({ ...c, studs: true })),
    0.8,
    -10
  );
  path.scale.z = 4; // 0.8 x 3.2 columns
  path.children[1].visible = false;
  scene.add(path);
  // Tan studs along the path, without stretching them.
  const pstuds = new InstancedMesh(new CylinderGeometry(STUD * 0.3, STUD * 0.3, PLATE * 0.45, 10), plastic('#E4CD9E'), pathCells * 16);
  const m = new Matrix4();
  let s = 0;
  for (let k = 0; k < pathCells; k++) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) pstuds.setMatrixAt(s++, m.makeTranslation(cells[k].x + (i - 0.5) * STUD, cells[k].h + PLATE * 0.22, (j - 3.5) * STUD));
  }
  pstuds.receiveShadow = true;
  scene.add(pstuds);
  // Peaks behind: stepped grey brick with snowy tops.
  for (let k = 0; k < 9; k++) {
    const g = new Group();
    const layers = 7 + (k % 3);
    for (let l = 0; l < layers; l++) {
      const w = 34 - l * 4;
      g.add(mesh(new BoxGeometry(w, 4, w * 0.8), plastic(l >= layers - 3 ? '#ffffff' : '#A0A5A9'), 0, 2 + l * 4, 0));
    }
    g.position.set(-90 + k * 24 + rnd(k) * 8, -2, -60 - (k % 2) * 18);
    scene.add(g);
  }
  // The column: Hannibal on his elephant at the head, elephants, infantry, cavalry.
  type Unit = { g: Group; x0: number; z: number; kind: 'eleph' | 'foot' | 'horse'; f?: Fig; e?: ReturnType<typeof elephant>; h?: ReturnType<typeof horse> };
  const units: Unit[] = [];
  const addEleph = (x0: number, z: number, rider: Fig, blanket: string) => {
    const e = elephant(blanket);
    mount(rider, e.group, e.top + 0.1, rider === hann ? '#FF698F' : '#AA7D55');
    rider.group.position.z = 0.2;
    const g = new Group();
    g.add(e.group);
    e.group.rotation.x = -Math.atan(slope) * 0.5;
    scene.add(g);
    units.push({ g, x0, z, kind: 'eleph', e, f: rider });
  };
  const hann = figure('#FF698F', null, '#ffffff');
  const helm = mesh(new SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold(), 0, 1.42);
  hann.group.add(helm);
  hann.group.add(mesh(new BoxGeometry(0.5, 0.7, 0.05), plastic('#9a5aaa'), 0, 0.8, -0.16));
  addEleph(-2, -0.2, hann, '#9a5aaa');
  const shieldC = ['#F8BB3D', '#ffffff', '#36AEBF', '#FF698F', '#E4CD9E'];
  for (let k = 0; k < 8; k++) {
    const f = legionary({ shield: shieldC[k % 5], spear: true, crest: k % 2 ? null : 'long', torso: k % 3 ? '#E4CD9E' : '#ffffff', legs: '#AA7D55' });
    const g = new Group();
    g.add(f.group);
    scene.add(g);
    units.push({ g, x0: -5.5 - Math.floor(k / 2) * 1.6 - (k > 3 ? 5.5 : 0), z: k % 2 ? 0.7 : -0.7, kind: 'foot', f });
  }
  addEleph(-10.5, 0.1, figure('#E8D5C0', '#AA7D55', '#AA7D55'), '#FF698F');
  addEleph(-19.5, -0.2, figure('#E4CD9E', null, '#AA7D55'), '#36AEBF');
  for (let k = 0; k < 2; k++) {
    const h = horse(k ? '#AA7D55' : '#ffffff');
    const r = figure('#36AEBF', '#ffffff', '#AA7D55');
    mount(r, h.group, h.top, '#AA7D55');
    const g = new Group();
    g.add(h.group);
    scene.add(g);
    units.push({ g, x0: -23.5 - k * 2.2, z: k ? 0.6 : -0.6, kind: 'horse', h, f: r });
  }
  // Ground heights of the slopes either side of the path (the same rule the cells use).
  const gx = (x: number) => -40 + 1.6 * Math.round((x + 40) / 1.6);
  const upH = (x: number, j: number) => {
    const xs = gx(x);
    const n = rnd(xs * 3 + j * 17);
    return PLATE * 3 * Math.round(Math.min(pathTop(xs) + 4.5 + n, pathTop(xs) + 0.5 + j * 0.6 + n * 0.8) / (PLATE * 3));
  };
  const downH = (x: number, j: number) => {
    const xs = gx(x);
    const n = rnd(xs * 5 + j * 31);
    return PLATE * 3 * Math.round((pathTop(xs) - 0.3 - j * 0.6 - n * 0.5) / (PLATE * 3));
  };
  // Snowy firs on both slopes.
  const fir = (h: number) => {
    const g = new Group();
    g.add(mesh(new CylinderGeometry(0.12, 0.14, 0.6, 8), plastic('#5c3a21'), 0, 0.3));
    for (let k = 0; k < 4; k++) {
      const r = (1.0 - k * 0.22) * h;
      g.add(mesh(new ConeGeometry(r, 0.8 * h, 10), plastic('#3e6b35'), 0, 0.6 + k * 0.5 * h + 0.4 * h));
      g.add(mesh(new ConeGeometry(r * 0.55, 0.36 * h, 10), plastic('#ffffff'), 0, 0.6 + k * 0.5 * h + 0.68 * h));
    }
    return g;
  };
  for (let k = 0; k < 16; k++) {
    const up = k % 2 === 0;
    const j = up ? 2 + (k % 3) : 2 + (k % 4);
    const x = -18 + k * 2.3 + rnd(k + 300) * 1.2;
    const f = fir(0.8 + rnd(k + 310) * 0.5);
    f.position.set(gx(x), up ? upH(x, j) : downH(x, j), up ? -2.4 - j * 1.6 : 2.4 + j * 1.6);
    if (!up) f.traverse((o) => (o.castShadow = false));
    scene.add(f);
  }
  // A Gallic guide and a standard-bearer lead the way; a mule train between the elephants.
  const lead: { f: Fig; x0: number; z: number; kind: 'guide' | 'std' | 'driver' }[] = [];
  const guide = figure('#A0BCAC', '#AA7D55', '#AA7D55');
  guide.group.add(mesh(new BoxGeometry(0.5, 0.7, 0.05), plastic('#AA7D55'), 0, 0.8, -0.16));
  guide.right.add(mesh(new CylinderGeometry(0.03, 0.03, 1.7, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06));
  lead.push({ f: guide, x0: 2.4, z: 0.3, kind: 'guide' });
  const bearer = figure('#F8BB3D', null, '#AA7D55');
  bearer.group.add(mesh(new SphereGeometry(0.175, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0A5A9'), 0, 1.42));
  const tanit = new Group();
  tanit.add(mesh(new CylinderGeometry(0.035, 0.035, 2.8, 8), plastic('#7a4a28'), 0, 1.0));
  tanit.add(mesh(new CylinderGeometry(0.2, 0.2, 0.05, 16).rotateX(Math.PI / 2), gold(), 0, 2.5));
  tanit.add(mesh(new TorusGeometry(0.22, 0.05, 6, 14, Math.PI), gold(), 0, 2.2).rotateZ(Math.PI));
  tanit.add(mesh(new BoxGeometry(0.6, 0.5, 0.04), plastic('#9a5aaa'), 0, 1.85));
  tanit.position.set(0.07, -0.4, 0.06);
  tanit.rotation.x = 0.5; // upright while his arm is held forward (-0.5)
  bearer.right.add(tanit);
  lead.push({ f: bearer, x0: 0.9, z: -0.5, kind: 'std' });
  const driver = figure('#E4CD9E', '#AA7D55', '#AA7D55');
  driver.right.add(mesh(new CylinderGeometry(0.025, 0.025, 1.0, 6), plastic('#7a4a28'), 0.07, -0.4, 0.2).rotateX(0.6));
  lead.push({ f: driver, x0: -12.9, z: 0.8, kind: 'driver' });
  for (const l of lead) scene.add(l.f.group);
  const packMule = mule('#6C6E68', '#E4CD9E');
  scene.add(packMule.group);
  // Ibex on the crags above, and Allobroges warily watching the column pass.
  const ibex = [[-2, 4], [5.5, 5], [7, 6]].map(([x, j], k) => {
    const s = sheep('#AA7D55', '#AA7D55');
    for (const sd of [-1, 1]) {
      const horn = mesh(new TorusGeometry(0.22, 0.04, 6, 10, Math.PI * 0.9), plastic('#5c3a21'), sd * 0.08, 0.78, 0.36);
      horn.rotation.y = Math.PI / 2;
      s.group.add(horn);
    }
    s.group.position.set(gx(x), upH(x, j), -2.4 - j * 1.6);
    s.group.rotation.y = k % 2 ? 0.8 : -0.6;
    scene.add(s.group);
    return s;
  });
  const gauls = [[1.0, 5, '#36AEBF'], [2.6, 6, '#A0BCAC'], [10.5, 5, '#F8BB3D'], [12, 6, '#FF698F']].map(([x, j, c], k) => {
    const f = figure(c as string, k % 2 ? '#F2CD37' : '#AA7D55', '#6074A1');
    f.left.add(mesh(new BoxGeometry(0.4, 0.66, 0.06), plastic(k % 2 ? '#4b8a3c' : '#F8BB3D'), -0.08, -0.28, 0.16));
    f.right.add(mesh(new CylinderGeometry(0.025, 0.025, 2.0, 6), plastic('#7a4a28'), 0.07, 0.2, 0.06));
    const xx = x as number;
    const jj = j as number;
    f.group.position.set(gx(xx), upH(xx, jj), -2.4 - jj * 1.6);
    f.group.rotation.y = 0.2;
    scene.add(f.group);
    return f;
  });
  const snow = fall(2600, '#ffffff', 0.3, { x: [-40, 30], y: [-2, 22], z: [-16, 22] }, 1.8);
  scene.add(snow.points);
  const puff = spray(300, '#ffffff', 0.2);
  scene.add(puff.points);
  const breath = smoke(100, '#ffffff', 0.6);
  scene.add(breath.points);
  const cam = camera(aspect);
  const speed = 1.2;
  return {
    scene,
    camera: cam,
    duration: 7.5,
    update(t, dt) {
      for (const u of units) {
        const x = u.x0 + speed * t;
        u.g.position.set(x, pathTop(x), u.z);
        u.g.rotation.y = Math.PI / 2;
        if (u.e) {
          trot(u.e.legs, t, 4, 0.3);
          u.e.ears.forEach((e, k) => (e.rotation.y = (k ? 1 : -1) * (0.4 + Math.sin(t * 3 + u.x0) * 0.25)));
          const lead = u.f === hann;
          // The lead elephant raises its trunk and trumpets at the top of the climb.
          const up = lead ? smooth(3.4, 4.0, t) - smooth(5.4, 6.0, t) : 0;
          u.e.trunk.forEach((p, k) => (p.rotation.x = -up * (0.5 + k * 0.15) + Math.sin(t * 2 + k + u.x0) * 0.12 + (1 - up) * k * 0.08));
          if (Math.random() < 0.08) puff.burst(new Vector3(x + 0.8, pathTop(x) + 0.1, u.z + (Math.random() - 0.5)), 6, 1.6);
          if (lead && t > 3.5 && t < 5 && Math.random() < 0.4) breath.emit(new Vector3(x + 2.6, pathTop(x) + 2.6, u.z), 1, new Vector3(1.2, 1.0, 0), 0.2);
          if (lead) {
            hann.right.rotation.x = -2.6 * smooth(3.6, 4.2, t);
            hann.right.rotation.z = 0;
          }
        } else if (u.h) {
          trot(u.h.legs, t, 8, 0.45);
        } else if (u.f) {
          walk(u.f, t, 9, 0.45, u.x0);
          u.f.left.rotation.x = -0.5;
          u.f.right.rotation.x = -0.4 + Math.sin(t * 7 + u.x0) * 0.1;
        }
      }
      for (const l of lead) {
        const x = l.x0 + speed * t;
        l.f.group.position.set(x, pathTop(x), l.z);
        l.f.group.rotation.y = Math.PI / 2;
        walk(l.f, t, 9, 0.45, l.x0);
        if (l.kind === 'guide') {
          // He turns back to point the way over the pass.
          const point = smooth(1.5, 2.0, t) - smooth(3.2, 3.7, t);
          l.f.left.rotation.x = -2.0 * point;
          l.f.group.rotation.y = Math.PI / 2 - 0.5 * point;
        } else if (l.kind === 'std') l.f.right.rotation.x = -0.5 + Math.sin(t * 7) * 0.05;
        else l.f.right.rotation.x = -0.8 + Math.sin(t * 3) * 0.4;
        if (Math.random() < 0.03) breath.emit(new Vector3(x + 0.4, pathTop(x) + 1.4, l.z), 1, new Vector3(0.5, 0.3, 0), 0.1);
      }
      const mx = -12.9 + speed * t;
      packMule.group.position.set(mx, pathTop(mx), 0);
      packMule.group.rotation.y = Math.PI / 2;
      trot(packMule.legs, t, 9, 0.35);
      ibex.forEach((s, k) => (s.head.position.y = 0.62 - Math.max(0, Math.sin(t * 1.2 + k * 2.1)) * 0.2));
      gauls.forEach((f, k) => {
        idle(f, 0.2, t, k, 0.6);
        f.right.rotation.x = -0.4 + Math.sin(t * 1.1 + k) * 0.1;
        if (k === 1) f.left.rotation.x = -1.6 * (smooth(3.0, 3.5, t) - smooth(5.5, 6.0, t));
      });
      snow.update(dt, t);
      puff.update(dt, -10);
      breath.update(dt, 2.0);
      const c = smooth(0, 7.5, t);
      const cx = lerp(-6, 4, c);
      cam.position.set(cx + 3, pathTop(cx) + lerp(3.6, 4.6, c), 13);
      cam.lookAt(cx - 1, pathTop(cx) + 2.6, -1);
    },
  };
}

// ================================================================ 4. the Rubicon

/** Dawn, January 49 BC: Caesar rides into the shallow Rubicon at the head of the Thirteenth Legion. */
function rubicon(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6074A1', '#FF698F', 50, 200);
  light(scene, '#ffe6d6', '#7a8a5a', 1.4, 2.6, [-30, 22, 30], '#ffd2a8');
  // The river and its banks.
  const bedPlate = field(200, 9, '#E4CD9E');
  bedPlate.position.y = -0.32;
  scene.add(bedPlate);
  const river = pool(200, 8.4, '#36AEBF');
  river.mesh.position.y = 0.04;
  scene.add(river.mesh);
  for (const s of [-1, 1]) {
    const bank = field(200, 90, '#5a8f43');
    bank.position.set(0, 0.32, s * (4.2 + 45));
    scene.add(bank);
    for (let k = -30; k <= 30; k++) {
      const edge = brick(4, 1, 4, rnd(k + s) < 0.5 ? '#A0BCAC' : '#E4CD9E', false);
      edge.position.set(k * 1.6, -0.345, s * 4.4);
      scene.add(edge);
    }
    for (let k = 0; k < 22; k++) {
      const x = -26 + k * 2.4 + rnd(k * s) * 1.5;
      if (Math.abs(x) < 4.5) continue;
      const reed = new Group();
      for (let r = 0; r < 3; r++) reed.add(mesh(new CylinderGeometry(0.04, 0.04, 0.9 + r * 0.2, 5), plastic('#A0BCAC'), r * 0.15 - 0.15, 0.45 + r * 0.1, rnd(r + k) * 0.2));
      reed.position.set(x, 0.32, s * 4.9);
      scene.add(reed);
    }
  }
  for (let k = 0; k < 16; k++) {
    const p = cypress(1.4 + rnd(k) * 0.6);
    const side = k % 2 ? 1 : -1;
    p.position.set(-30 + k * 4 + rnd(k) * 2, 0.32, side > 0 ? 14 + rnd(k + 2) * 6 : -14 - rnd(k + 5) * 8);
    if (Math.abs(p.position.x) > 5 || side < 0) scene.add(p);
  }
  for (let k = 0; k < 6; k++) {
    const h = hill(30, 24, 5, '#5a8f43', '#A0BCAC', 3);
    h.position.set(-60 + k * 26, 0, -50 - (k % 2) * 10);
    scene.add(h);
  }
  // A Roman boundary stone on the far bank.
  const stone = new Group();
  stone.add(slab(2, 2, 6, '#ffffff'));
  stone.add(mesh(new BoxGeometry(0.4, 0.08, 0.02), plastic('#6C6E68'), 0, 0.7, 0.41));
  stone.position.set(-4.6, 0.32, -7.4); // clear of the centurion's line (x = -3)
  scene.add(stone);
  const yAt = (z: number) => -0.3 + 0.62 * smooth(3.1, 4.0, Math.abs(z)); // up to bank level before the edge stones (4.2)
  // Caesar on his white horse, the eagle and the banner behind him, the legion.
  const steed = horse('#ffffff', '#E4CD9E');
  steed.group.add(mesh(new BoxGeometry(0.6, 0.08, 0.7), plastic('#FF698F'), 0, 1.42, -0.05));
  const caesar = figure('#FF698F', null, '#FF698F');
  laurel(caesar);
  caesar.group.add(mesh(new BoxGeometry(0.5, 0.75, 0.05), plastic('#FF698F'), 0, 0.78, -0.16));
  caesar.group.add(mesh(new BoxGeometry(0.34, 0.3, 0.26), gold(), 0, 0.95, 0.02));
  const sword = mesh(new BoxGeometry(0.06, 0.7, 0.04), plastic('#d6d6d6'), 0.07, -0.65, 0.04);
  caesar.right.add(sword);
  mount(caesar, steed.group, steed.top, '#FF698F');
  scene.add(steed.group);
  type Sol = { f: Fig; dx: number; dz: number };
  const men: Sol[] = [];
  const aquilifer = legionary({ shield: false, crest: null });
  aquilifer.group.add(mesh(new BoxGeometry(0.42, 0.24, 0.42), plastic('#E8D5C0'), 0, 1.6, -0.04)); // lion pelt
  const eagle = aquila();
  eagle.position.set(0.07, -0.4, 0.06);
  aquilifer.right.add(eagle);
  men.push({ f: aquilifer, dx: -0.8, dz: -2.6 });
  const signifer = legionary({ shield: false, crest: null });
  const vex = vexillum();
  vex.position.set(0.07, -0.4, 0.06);
  signifer.right.add(vex);
  men.push({ f: signifer, dx: 0.9, dz: -2.8 });
  const cornicen = legionary({ shield: false, crest: null });
  cornicen.right.add(mesh(new TorusGeometry(0.3, 0.035, 6, 18), gold(), 0.07, -0.25, 0.1));
  men.push({ f: cornicen, dx: 2.2, dz: -3.4 }); // behind the escort's horse
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const f = legionary({ shield: '#FF698F', spear: true, crest: 'long' });
      men.push({ f, dx: -1.8 + c * 1.2, dz: -4.4 - r * 1.4 });
      scene.add(f.group);
    }
  }
  for (const s of men.slice(0, 3)) scene.add(s.f.group);
  // Two more ranks, and a centurion pacing beside the column.
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const f = legionary({ shield: '#FF698F', spear: true, crest: 'long' });
      men.push({ f, dx: -1.8 + c * 1.2, dz: -10.0 - r * 1.4 });
      scene.add(f.group);
    }
  }
  const cent = legionary({ crest: 'cross', shield: false });
  cent.group.add(mesh(new BoxGeometry(0.5, 0.75, 0.05), plastic('#FF698F'), 0, 0.78, -0.16));
  cent.right.add(mesh(new CylinderGeometry(0.03, 0.03, 0.9, 6), plastic('#5c3a21'), 0.07, -0.5, 0.1));
  men.push({ f: cent, dx: -3.0, dz: -6.0 });
  scene.add(cent.group);
  // Mounted escorts at Caesar's flanks.
  const escorts = [-1, 1].map((s) => {
    const h = horse(s < 0 ? '#AA7D55' : '#6C6E68', '#5c3a21');
    const r = legionary({ shield: false, spear: true, crest: 'long' });
    mount(r, h.group, h.top, '#FF698F');
    scene.add(h.group);
    return { h, r, dx: s * 2.4, dz: -1.6 };
  });
  // A baggage mule at the rear.
  const bag = mule('#AA7D55', '#E4CD9E');
  scene.add(bag.group);
  const muleteer = figure('#E4CD9E', '#AA7D55', '#AA7D55');
  men.push({ f: muleteer, dx: 1.2, dz: -13.6 });
  scene.add(muleteer.group);
  // The camp they leave behind on the far bank: tents, a fire, a planted standard.
  const fires: ReturnType<typeof campfire>[] = [];
  for (let k = 0; k < 6; k++) {
    const tn = tent(k % 2 ? '#E4CD9E' : '#ffffff');
    tn.position.set(-13 + k * 2.6 + (k > 2 ? 12 : 0), 0.32, -13 - (k % 2) * 2.6); // either side of the column's road
    scene.add(tn);
  }
  for (const [x, z] of [[-6, -15.5], [12.6, -11.6]]) {
    const cf = campfire();
    cf.group.position.set(x, 0.32, z);
    scene.add(cf.group);
    fires.push(cf);
  }
  const campSmoke = smoke(80, '#ffffff', 1.4);
  scene.add(campSmoke.points);
  const camStd = vexillum('#FF698F');
  camStd.position.set(-4.2, 0.32, -9.5);
  scene.add(camStd);
  // Ducks paddling on the river, scattering from the crossing; locals watching from the bank.
  const ducks = Array.from({ length: 5 }, (_, k) => {
    const d = hen(k % 2 ? '#ffffff' : '#A0BCAC', '');
    d.group.position.set(-6 + k * 2.6, -0.05, -1.5 + rnd(k + 7) * 3);
    scene.add(d.group);
    return { d, x0: d.group.position.x, z0: d.group.position.z };
  });
  const locals = [[-6.6, -5.4, '#AA7D55'], [-7.8, -6.0, '#36AEBF'], [5.8, -5.4, '#F8BB3D']].map(([x, z, c], k) => {
    const f = figure(c as string, k === 1 ? null : '#E4CD9E', '#AA7D55');
    if (k === 0) {
      const rod = mesh(new CylinderGeometry(0.015, 0.02, 2.6, 5), plastic('#7a4a28'), 0.07, -0.3, 1.2);
      rod.rotation.x = 1.1;
      f.right.add(rod);
    }
    if (k === 1) f.group.scale.setScalar(0.7);
    f.group.position.set(x as number, 0.32, z as number);
    scene.add(f.group);
    return f;
  });
  const splash = spray(900, '#ffffff', 0.2);
  scene.add(splash.points);
  const mist = smoke(80, '#ffffff', 5);
  (mist.points.material as PointsMaterial).opacity = 0.25;
  scene.add(mist.points);
  for (let k = 0; k < 40; k++) mist.emit(new Vector3(-30 + Math.random() * 60, 0.4, -3 + Math.random() * 6), 1, new Vector3(0.2, 0.02, 0), 1);
  const cam = camera(aspect);
  return {
    scene,
    camera: cam,
    duration: 7.5,
    exposure: () => 1.25,
    update(t, dt) {
      river.map.offset.x += dt * 0.35;
      const zc = -8.6 + 2.05 * t;
      // Horses and the mule pitch to the bank's slope so neither end sinks into it.
      const onSlope = (g: Group, x: number, z: number, half: number) => {
        const yf = yAt(z + half);
        const yr = yAt(z - half);
        g.position.set(x, (yf + yr) / 2, z); // pitched about the hooves' midpoint, so both pairs stand on the ground
        g.rotation.x = -Math.atan2(yf - yr, 2 * half);
      };
      onSlope(steed.group, 0, zc, 0.6);
      trot(steed.legs, t, 7, 0.5);
      // Alea iacta est: midstream, Caesar raises his sword.
      caesar.right.rotation.x = -0.3 - 2.5 * smooth(3.6, 4.2, t);
      caesar.left.rotation.x = -0.6;
      if (Math.abs(zc) < 4 && Math.random() < 0.7) splash.burst(new Vector3((Math.random() - 0.5) * 0.6, 0.05, zc + 0.5), 6, 2.4);
      for (const s of men) {
        const z = zc + s.dz;
        s.f.group.position.set(s.dx, yAt(z), z);
        walk(s.f, t, 11, 0.4, s.dx * 3 + s.dz);
        if (s.f === aquilifer || s.f === signifer) {
          // Raised high, but kept upright so the poles never tilt back into the ranks.
          s.f.right.rotation.x = -0.4 - 0.9 * smooth(3.8, 4.4, t);
          (s.f === aquilifer ? eagle : vex).rotation.x = -s.f.right.rotation.x;
        }
        else if (s.f === cornicen) s.f.right.rotation.x = -1.6;
        else s.f.left.rotation.x = -0.5;
        if (Math.abs(z) < 3.8 && Math.random() < 0.15) splash.burst(new Vector3(s.dx, 0.05, z + 0.2), 4, 1.8);
      }
      for (const e of escorts) {
        const z = zc + e.dz;
        onSlope(e.h.group, e.dx, z, 0.6);
        trot(e.h.legs, t + e.dx, 7, 0.5);
        e.r.right.rotation.x = -0.4;
        if (Math.abs(z) < 4 && Math.random() < 0.4) splash.burst(new Vector3(e.dx, 0.05, z + 0.5), 4, 2.0);
      }
      const bz = zc - 15.2;
      onSlope(bag.group, 1.2, bz, 0.45);
      trot(bag.legs, t, 7, 0.35);
      fires.forEach((f, k) => {
        f.flicker(t, k);
        if (Math.random() < 0.2) campSmoke.emit(f.group.position.clone().setY(1.0), 1, new Vector3(0.3, 0.8, 0), 0.2);
      });
      campSmoke.update(dt, 4);
      ducks.forEach(({ d, x0, z0 }, k) => {
        // They paddle about, then scatter downstream, clear of the column, before the horses splash in;
        // each swims the way it is heading.
        const at = (tt: number) => [x0 + smooth(1.2 + k * 0.15, 3.3 + k * 0.15, tt) * (x0 < 0 ? -7 : 7) + Math.sin(tt * 0.6 + k) * 0.4, z0 + Math.cos(tt * 0.5 + k) * 0.3];
        const [dx0, dz0] = at(t);
        const [dx1, dz1] = at(t + 0.05);
        d.group.position.set(dx0, -0.05 + Math.sin(t * 3 + k) * 0.02, dz0);
        d.group.rotation.y = Math.atan2(dx1 - dx0, dz1 - dz0);
        d.head.rotation.x = Math.max(0, Math.sin(t * 2 + k * 1.7)) * 0.6;
      });
      // The fisherman on the far bank turns to watch; the child waves at the passing legion.
      locals[0].group.rotation.y = 0.2 + smooth(1.5, 2.5, t) * 0.9;
      locals[0].right.rotation.x = -0.9 + Math.sin(t * 1.5) * 0.05;
      wave(locals[1], t, 1, smooth(2.5, 3.0, t));
      locals[1].group.rotation.y = 0.8;
      locals[2].group.rotation.y = -0.9 + Math.sin(t * 0.7) * 0.4;
      splash.update(dt, 0);
      mist.update(dt, 99);
      const c = smooth(0, 7.5, t);
      cam.position.set(lerp(7, 3, c), lerp(2.6, 3.0, c), lerp(8, 11, c));
      cam.lookAt(lerp(-0.5, 0, c), 1.3, lerp(-5, -1, c));
    },
  };
}

// ================================================================ 5. Actium

/** 2 September 31 BC: Octavian's galleys close with Antony's off Actium; Cleopatra's purple-sailed ship turns for Egypt. */
function actium(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eaf2ff', '#3a6a80', 1.0, 2.2, [30, 50, 40]);
  const water = sea(320, '#36AEBF', 0.14, 70);
  scene.add(water.mesh);
  // The coast of Greece, and the temple of Apollo on its headland.
  for (let k = 0; k < 8; k++) {
    const h = hill(36, 26, 4 + (k % 3), '#5a8f43', k % 2 ? '#E4CD9E' : '#A0BCAC', 3);
    h.position.set(-110 + k * 30, -0.3, -80 - (k % 3) * 8);
    scene.add(h);
  }
  const apollo = temple(4, 5, 2.2, plastic('#FF698F'));
  apollo.position.set(-42, 6 * 3 * PLATE - 0.3, -76);
  const head = hill(34, 26, 6, '#5a8f43', '#E4CD9E', 2);
  head.position.set(-42, -0.3, -76);
  scene.add(head);
  apollo.scale.setScalar(1.4);
  scene.add(apollo);
  const octavian = ['#7a4a28', '#36AEBF', '#ffffff', ['#ffffff', '#6074A1']] as const;
  const antony = ['#AA7D55', '#FF698F', '#ffffff', ['#FF698F', '#F8BB3D']] as const;
  const mk = (o: typeof octavian | typeof antony, sailUp: boolean) => galley({ hull: o[0], stripe: o[1], sail: o[2], shields: [...o[3]], sailUp });
  const A1 = mk(octavian, false);
  const A2 = mk(octavian, false);
  const B1 = mk(antony, false);
  const B2 = mk(antony, false);
  const cleo = galley({ hull: '#AA7D55', stripe: '#F8BB3D', sail: '#9a5aaa', shields: ['#F8BB3D', '#9a5aaa'], sailUp: false });
  // Cleopatra's ship: gilded canopy and the queen beneath it.
  const au = gold();
  for (const [x, z] of [[-2.6, -0.8], [-2.6, 0.8], [-1.0, -0.8], [-1.0, 0.8]]) cleo.group.add(mesh(new CylinderGeometry(0.05, 0.05, 1.6, 8), au, x, cleo.deck + 0.8, z));
  cleo.group.add(mesh(new BoxGeometry(2.0, 0.1, 2.0), plastic('#9a5aaa'), -1.8, cleo.deck + 1.65, 0));
  const queen = figure('#ffffff', '#2b2620', '#ffffff');
  queen.group.add(mesh(new CylinderGeometry(0.18, 0.18, 0.08, 14), au, 0, 1.68));
  queen.group.position.set(-1.8, cleo.deck, 0);
  queen.group.rotation.y = Math.PI / 2;
  cleo.group.add(queen.group);
  const escorts = [0, 1].map(() => galley({ hull: '#AA7D55', stripe: '#9a5aaa', sail: '#9a5aaa', shields: ['#F8BB3D'], sailUp: false }));
  const ships = [A1, A2, B1, B2, cleo, ...escorts];
  for (const s of ships) scene.add(s.group);
  const crewOf = (g: ReturnType<typeof galley>, n: number, opts: Parameters<typeof legionary>[0]) =>
    Array.from({ length: n }, (_, k) => {
      const f = legionary(opts);
      f.group.position.set(-2.6 + k * 1.3, g.deck, (k % 2 ? 0.5 : -0.5));
      f.group.rotation.y = Math.PI / 2;
      g.group.add(f.group);
      return f;
    });
  const aCrew = crewOf(A1, 4, { shield: '#ffffff', spear: true, crest: 'long' });
  crewOf(A2, 3, { shield: '#ffffff', crest: 'long' });
  const bCrew = crewOf(B1, 4, { shield: '#FF698F', spear: true, crest: 'long', legs: '#F8BB3D' });
  crewOf(B2, 3, { shield: '#FF698F', crest: 'long', legs: '#F8BB3D' });
  const archer = aCrew[2];
  // Every ship: a helmsman at the steering oar, a pennant streaming from the masthead.
  const helms: Fig[] = [];
  const pennants: Group[] = [];
  ships.forEach((s, k) => {
    const h = figure(k < 2 ? '#36AEBF' : k < 4 ? '#FF698F' : '#9a5aaa', '#AA7D55', '#AA7D55');
    h.group.position.set(-4.5, s.deck, 0.4);
    h.group.rotation.y = Math.PI / 2;
    s.group.add(h.group);
    const oar = mesh(new CylinderGeometry(0.05, 0.05, 2.6, 6), plastic('#AA7D55'), -4.9, s.deck - 0.4, 1.4);
    oar.rotation.x = 0.7;
    oar.add(mesh(new BoxGeometry(0.06, 0.7, 0.3), plastic('#AA7D55'), 0, -1.3, 0));
    s.group.add(oar);
    helms.push(h);
    const p = pennant(k < 2 ? '#6074A1' : k < 4 ? '#F8BB3D' : '#9a5aaa', 1.4);
    p.position.set(0.4, s.deck + 4.6, 0);
    s.group.add(p);
    pennants.push(p);
  });
  // A tubicen sounds the attack from A1's bow; marines cheer once the ram strikes.
  const tubicen = legionary({ shield: false, crest: 'cross' });
  const tuba = mesh(new ConeGeometry(0.1, 1.4, 10, 1, true), gold(), 0.07, -0.1, 0.5);
  tuba.rotation.x = -Math.PI / 2 + 0.3;
  tubicen.right.add(tuba);
  tubicen.group.position.set(3.6, A1.deck, 0);
  tubicen.group.rotation.y = Math.PI / 2;
  A1.group.add(tubicen.group);
  const marines = crewOf(A1, 3, { shield: '#6074A1', crest: 'long' });
  // Marines in the gaps between the oarsmen-marines already on deck.
  marines.forEach((f, k) => f.group.position.set([-3.5, -1.95, -0.65][k], A1.deck, [-0.6, 0.6, -0.65][k]));
  // Cleopatra's attendants with their feather fans.
  const fans = [-1, 1].map((s) => {
    const f = figure('#ffffff', '#2b2620', '#F8BB3D');
    const fan = new Group();
    fan.add(mesh(new CylinderGeometry(0.025, 0.025, 1.4, 6), gold(), 0, 0.5, 0));
    fan.add(mesh(new CylinderGeometry(0.34, 0.34, 0.04, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2), plastic('#F8BB3D'), 0, 1.2, 0));
    fan.position.set(0.07, -0.4, 0.06);
    f.right.add(fan);
    f.group.position.set(-2.5, cleo.deck, s * 0.45); // inside the canopy posts, behind the queen
    f.group.rotation.y = Math.PI / 2;
    cleo.group.add(f.group);
    return f;
  });
  // Dolphins arching through the swell.
  const dolphins = [0, 1, 2].map((k) => {
    const g = new Group();
    const body = new Group();
    const mat = plastic('#A0A5A9');
    body.add(mesh(new BoxGeometry(1.1, 0.3, 0.3), mat), mesh(new BoxGeometry(0.3, 0.12, 0.12), mat, 0.68, -0.04, 0));
    body.add(mesh(new BoxGeometry(0.2, 0.26, 0.06), mat, 0, 0.24, 0).rotateZ(-0.5), mesh(new BoxGeometry(0.1, 0.06, 0.5), mat, -0.62, 0, 0));
    body.add(mesh(new BoxGeometry(0.06, 0.06, 0.06), plastic('#1d1d1e'), 0.42, 0.06, 0.15), mesh(new BoxGeometry(0.06, 0.06, 0.06), plastic('#1d1d1e'), 0.42, 0.06, -0.15));
    body.position.y = 1.2;
    g.add(body);
    g.position.set(-4 + k * 1.5, -0.6, 7.6 + k * 0.6); // inshore of every galley's oars
    scene.add(g);
    return { g, ph: k * 0.7, x0: -4 + k * 1.5 };
  });
  // Flames on Antony's flagship deck (the fire arrows' work), and their smoke.
  const flames = [[-1.5, 0.4], [1.8, -0.3], [3.2, 0.5]].map(([x, z]) => {
    const f = mesh(new ConeGeometry(0.26, 0.7, 8), glow('#ff7a2a'), x, B1.deck + 0.35, z) as Mesh;
    f.add(mesh(new ConeGeometry(0.14, 0.45, 8), glow('#ffd24a'), 0, -0.08, 0));
    f.scale.setScalar(0.001);
    B1.group.add(f);
    return f;
  });
  const fireLight = new PointLight('#ffb35a', 0, 20, 1.4);
  B1.group.add(fireLight);
  fireLight.position.set(1, B1.deck + 1.5, 0);
  const plumes = smoke(300, '#A0A5A9', 2.2);
  const wake = spray(800, '#ffffff', 0.16);
  const arrows = spray(200, '#ffb35a', 0.28, true);
  scene.add(plumes.points, wake.points, arrows.points);
  const cam = camera(aspect);
  const v = new Vector3();
  // Cleopatra's squadron always moves bow-first: integrate each ship's heading and speed from t = 0.
  type Course = { x: number; z: number; head: (t: number) => number; speed: (t: number) => number };
  const course = (c: Course, t: number) => {
    let x = c.x;
    let z = c.z;
    const n = Math.max(1, Math.ceil(t / 0.02));
    for (let i = 0; i < n; i++) {
      const tt = ((i + 0.5) * t) / n;
      const h = c.head(tt);
      const sp = (c.speed(tt) * t) / n;
      x += Math.cos(h) * sp;
      z -= Math.sin(h) * sp;
    }
    return { x, z, ry: c.head(t) };
  };
  const cleoCourse: Course = { x: 10, z: -18, head: (t) => lerp(Math.PI, Math.PI / 2 + 0.25, smooth(3.4, 5.0, t)), speed: (t) => 1.0 + 5 * smooth(3.8, 6.5, t) };
  const escortCourse = (k: number): Course => ({ x: 18 + k * 14, z: -27 - k * 3, head: (t) => lerp(Math.PI, Math.PI / 2 + 0.3, smooth(4.2 + k * 0.4, 5.6 + k * 0.4, t)), speed: (t) => 0.8 + 3.5 * smooth(4.6 + k * 0.4, 6.8, t) });
  // Oars on the side facing an enemy hull are shipped (laid along the hull) before contact.
  const ship = (oars: Group[], side: number, amt: number) => {
    for (const p of oars) {
      if (p.userData.side !== side) continue;
      p.rotation.y = lerp(p.rotation.y, -side * 1.4, amt);
      p.rotation.x = lerp(p.rotation.x, side * 0.05, amt);
    }
  };
  let rammed = false;
  let volley = 0;
  return {
    scene,
    camera: cam,
    duration: 8,
    update(t, dt) {
      water.update(t);
      const place = (s: ReturnType<typeof galley>, x: number, z: number, ry: number, k: number) => {
        s.group.position.set(x, water.height(x, z, t) * 0.6 - 0.2, z);
        s.group.rotation.set(Math.sin(t * 1.1 + k) * 0.02, ry, Math.sin(t * 0.9 + k) * 0.025, 'YXZ');
      };
      // Octavian's A1 drives in on B1's quarter and strikes at 3.6 s.
      const hit = smooth(0.0, 3.6, t);
      const ax = lerp(-22, -4, hit);
      const az = lerp(7, 1.35, hit);
      place(A1, ax, az, 0.32, 0);
      place(A2, lerp(-30, -18, smooth(0, 8, t)), -6, 0.05, 1);
      const bx = lerp(9, 4, smooth(0, 3.6, t)) + (rammed ? Math.sin(t * 9) * 0.06 * (1 - smooth(3.6, 5, t)) : 0);
      place(B1, bx, -2, Math.PI, 2);
      B1.group.rotation.z += rammed ? 0.06 * Math.sin(t * 6) * (1 - smooth(3.6, 6, t)) : 0;
      place(B2, lerp(24, 16, smooth(0, 8, t)), -10, Math.PI, 3);
      if (t > 3.6 && !rammed) {
        rammed = true;
        wake.burst(new Vector3(ax + 6.6, 0.4, az - 1.6), 160, 5);
      }
      row(A1.oars, t, hit < 1 ? 5 : 2, hit < 1 ? 0.4 : 0.1);
      ship(A1.oars, -1, smooth(2.4, 3.1, t));
      row(A2.oars, t, 4.5);
      row(B1.oars, t, rammed ? 1.5 : 4, rammed ? 0.1 : 0.35);
      ship(B1.oars, -1, smooth(2.2, 2.9, t));
      row(B2.oars, t, 4);
      for (const s of [A1, A2]) if (Math.random() < 0.3) wake.burst(v.set(s.group.position.x + 6, 0.1, s.group.position.z), 3, 1.4);
      // Fire arrows from A1's archer, flames catching on B1 (no one hurt).
      archer.right.rotation.x = -1.6 + Math.sin(t * 3) * 0.2;
      archer.left.rotation.x = -1.6;
      volley += dt;
      if (t > 1.8 && t < 5.4 && volley > 0.35) {
        volley = 0;
        arrows.burst(new Vector3(ax + 1, A1.deck + 2.0, az), 2, 5.5);
      }
      arrows.update(dt, 1.2);
      flames.forEach((f, k) => {
        const on = smooth(2.6 + k * 0.6, 3.2 + k * 0.6, t);
        f.scale.set(on, on * (1 + Math.sin(t * 14 + k) * 0.25), on);
        if (on > 0.5 && Math.random() < 0.5) plumes.emit(f.getWorldPosition(v).add(new Vector3(0, 0.6, 0)), 1, new Vector3(-0.6, 2.2, 0), 0.3);
      });
      fireLight.intensity = 8 * smooth(2.6, 3.4, t) * (0.8 + 0.2 * Math.sin(t * 20));
      plumes.update(dt, 4);
      wake.update(dt, -0.2);
      // Cleopatra turns away under her purple sail and runs for Egypt, her squadron after her.
      const turn = smooth(3.4, 5.0, t);
      const cc = course(cleoCourse, t);
      place(cleo, cc.x, cc.z, cc.ry, 4);
      cleo.sail.scale.y = 0.08 + 0.92 * smooth(3.8, 4.8, t);
      queen.right.rotation.x = -1.6 * smooth(3.0, 3.6, t);
      row(cleo.oars, t, 3 + turn * 3);
      escorts.forEach((e, k) => {
        const ec = course(escortCourse(k), t);
        place(e, ec.x, ec.z, ec.ry, 5 + k);
        e.sail.scale.y = 0.08 + 0.92 * smooth(4.4 + k * 0.4, 5.4 + k * 0.4, t);
        row(e.oars, t, 4);
      });
      bCrew.forEach((f, k) => (f.right.rotation.x = -0.6 - Math.max(0, Math.sin(t * 4 + k)) * 0.5));
      helms.forEach((h, k) => {
        h.left.rotation.x = h.right.rotation.x = -1.0 + Math.sin(t * 1.2 + k) * 0.15;
      });
      pennants.forEach((p, k) => {
        p.rotation.y = Math.PI + 0.25 * Math.sin(t * 5 + k);
        p.rotation.x = 0.15 * Math.sin(t * 7 + k * 2);
      });
      tubicen.right.rotation.x = -1.3 + (t < 3.6 ? Math.sin(t * 8) * 0.05 : 0);
      marines.forEach((f, k) => {
        const cheer = smooth(3.8, 4.2, t);
        f.right.rotation.x = -0.4 - cheer * (2.3 + Math.sin(t * 8 + k) * 0.3);
        f.left.rotation.x = -0.6;
      });
      fans.forEach((f, k) => {
        f.right.rotation.x = -0.6 + Math.sin(t * 2.5 + k * Math.PI) * 0.35;
      });
      dolphins.forEach(({ g, ph, x0 }) => {
        const cyc = ((t + ph) % 2.4) / 0.9;
        const a = cyc < 1 ? lerp(1.25, -1.25, cyc) : 1.25;
        g.rotation.z = a;
        g.visible = cyc < 1;
        g.position.x = x0 + t * 1.8;
        if (cyc < 1 && Math.abs(a) > 1.1 && Math.random() < 0.4) wake.burst(v.set(g.position.x - Math.sin(a) * 1.2, 0.1, g.position.z), 4, 1.6);
      });
      const c = smooth(0, 8, t);
      cam.position.set(lerp(-3, 3, c), lerp(7.5, 8.5, c), lerp(20, 19, c));
      cam.lookAt(lerp(-2, 1, c), 1.2, lerp(-3, -6, c));
    },
  };
}

// ================================================================ 6. Augustus

/** 29-27 BC: the triumph through the Forum; Octavian, soon Augustus, in his gilded chariot. */
function augustus(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 220);
  light(scene, '#eaf2ff', '#8a7a5a', 1.0, 2.2, [25, 50, 30]);
  scene.add(field(260, 260, '#E4CD9E'));
  const via = field(4.8, 120, '#A0A5A9');
  via.position.set(0, 0.02, -30);
  scene.add(via);
  for (const s of [-1, 1]) {
    for (let z = -28.8; z < 20; z += 0.8) { // stopping short of the end temple's steps
      if (Math.abs(z + 12) < 1.7) continue; // and leaving room for the arch's columns
      const c = brick(1, 2, 1, '#ffffff');
      c.position.set(s * 2.6, 0, z);
      scene.add(c);
    }
  }
  const tiles = plastic('#FF698F');
  const sites: [number, number, number, number, number][] = [
    [-10, -6, Math.PI / 2, 6, 7],
    [-10, -20, Math.PI / 2, 5, 6],
    [10, -4, -Math.PI / 2, 6, 6],
    [10, -18, -Math.PI / 2, 5, 7],
    [0, -36, 0, 8, 8],
  ];
  sites.forEach(([x, z, ry, c, d], k) => {
    const tp = temple(c, d, k === 4 ? 4.2 : 3.2, tiles, '#ffffff', ['#FF698F', '#36AEBF', '#F8BB3D'][k % 3]);
    tp.position.set(x, 0, z);
    tp.rotation.y = ry;
    scene.add(tp);
  });
  // The height of the temple podiums and steps (see temple()) under a point, so that the
  // onlookers, senators and poles stand on them rather than inside them.
  const stepTop = (x: number, z: number) => {
    let h = 0;
    for (const [tx, tz, ry, c, d] of sites) {
      const dx = x - tx;
      const dz = z - tz;
      const lx = dx * Math.cos(ry) - dz * Math.sin(ry);
      const lz = dx * Math.sin(ry) + dz * Math.cos(ry);
      const podW = (Math.round(c / STUD) + 2) * STUD;
      const podD = (Math.round(d / STUD) + 2) * STUD;
      if (Math.abs(lx) <= podW / 2 && Math.abs(lz) <= podD / 2) h = Math.max(h, 6 * PLATE);
      const stW = (Math.round(c / STUD) - 2) * STUD;
      for (let k = 0; k < 3; k++) if (Math.abs(lx) <= stW / 2 && Math.abs(lz - (d / 2 + 0.6 + k * 0.8)) <= 0.4) h = Math.max(h, (6 - 2 * k) * PLATE);
    }
    return h;
  };
  const groundY = (x: number, z: number, r = 0.18) => Math.max(stepTop(x, z), stepTop(x + r, z), stepTop(x - r, z), stepTop(x, z + r), stepTop(x, z - r));
  // Garlands between poles along the route.
  const garland = plastic('#4b8a3c');
  const cloths: Group[] = [];
  for (const s of [-1, 1]) {
    for (let z = -26; z <= 6; z += 6) {
      if (groundY(s * 7.2, z, 0.7) > 0) continue; // none planted in a temple's porch
      const ban = banner(['#FF698F', '#F8BB3D', '#9a5aaa'][((z + 26) / 6) % 3], '#ffffff', 3.6);
      ban.group.position.set(s * 7.2, 0, z);
      ban.group.rotation.y = s > 0 ? Math.PI : 0;
      scene.add(ban.group);
      cloths.push(ban.cloth);
      scene.add(mesh(new TorusGeometry(0.4, 0.06, 6, 14), garland, s * 7.2, 3.0, z + 0.06));
    }
  }
  // The triumphal arch over the Via Sacra.
  const arch = new Group();
  arch.add(mesh(archGeo(7.2, 5.4, 2.2, 3.6, 3.0), plastic('#ffffff')));
  const attic = slab(19, 6, 6, '#ffffff', false);
  attic.position.y = 5.4;
  arch.add(attic);
  arch.add(mesh(new BoxGeometry(5.4, 0.5, 0.05), plastic('#FF698F'), 0, 6.0, 1.22));
  for (const s of [-1, 1]) for (const zz of [-1.15, 1.15]) {
    const c = column(5.0, '#ffffff', 0.2);
    c.position.set(s * 2.9, 0, zz);
    arch.add(c);
  }
  const statue = new Group();
  for (let k = 0; k < 4; k++) statue.add(mesh(new BoxGeometry(0.3, 0.5, 0.8), gold(), -0.6 + k * 0.4, 0.5, 0.3));
  statue.add(mesh(new BoxGeometry(1.2, 0.6, 0.5), gold(), 0, 0.4, -0.4), mesh(new CylinderGeometry(0.15, 0.15, 0.8, 10), gold(), 0, 1.1, -0.4));
  statue.position.y = 6.36;
  arch.add(statue);
  arch.position.z = -12;
  scene.add(arch);
  // The crowd along both sides.
  const spots: { x: number; y: number; z: number; ry: number }[] = [];
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      for (let z = -30; z < 12; z += 0.85) {
        if (z > -13.6 && z < -9.4) continue; // the arch, and its braziers
        const x = s * (3.4 + r * 0.95) + (rnd(z * 7 + r) - 0.5) * 0.3;
        const zz = z + (r % 2) * 0.4;
        spots.push({ x, y: groundY(x, zz), z: zz, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 });
      }
    }
  }
  const people = crowd(spots, ['#ffffff', '#FF698F', '#36AEBF', '#F8BB3D', '#9a5aaa', '#A0BCAC', '#E4ADC8', '#9FC3E9']);
  scene.add(people.group);
  // The procession: trumpeters, lictors with fasces, the quadriga, then the legions.
  type P = { f: Fig; dx: number; dz: number; std?: Group };
  const proc: P[] = [];
  for (let k = 0; k < 4; k++) {
    const f = legionary({ shield: false, crest: null, torso: '#ffffff' });
    const tuba = mesh(new ConeGeometry(0.12, 1.6, 10, 1, true), gold(), 0.07, -0.2, 0.5);
    tuba.rotation.x = -Math.PI / 2 + 0.3;
    f.right.add(tuba);
    proc.push({ f, dx: k % 2 ? 0.7 : -0.7, dz: 11 + Math.floor(k / 2) * 1.2 });
  }
  for (let k = 0; k < 6; k++) {
    const f = figure('#FF698F', null, '#FF698F');
    const fasces = new Group();
    fasces.add(mesh(new CylinderGeometry(0.1, 0.1, 0.9, 8), plastic('#AA7D55'), 0, 0.2, 0));
    fasces.add(mesh(new BoxGeometry(0.04, 0.2, 0.24), plastic('#d6d6d6'), 0, 0.6, 0.12));
    fasces.position.set(0.07, -0.4, 0.06);
    f.right.add(fasces);
    proc.push({ f, dx: k % 2 ? 0.8 : -0.8, dz: 5 + Math.floor(k / 2) * 1.3 });
  }
  for (let k = 0; k < 8; k++) {
    const f = legionary({ shield: '#FF698F', spear: k > 1, crest: 'long' });
    laurel(f);
    let std: Group | undefined;
    if (k === 0) std = aquila();
    else if (k === 1) std = vexillum();
    if (std) {
      std.position.set(0.07, -0.4, 0.06);
      f.right.add(std);
    }
    proc.push({ f, dx: k % 2 ? 0.8 : -0.8, dz: -3 - Math.floor(k / 2) * 1.3, std });
  }
  // Ahead of the trumpets, pipers; then the garlanded white bull led by its attendants.
  for (let k = 0; k < 2; k++) {
    const f = figure('#ffffff', null, '#ffffff');
    laurel(f);
    const pipe = mesh(new CylinderGeometry(0.03, 0.05, 0.6, 6), plastic('#E4CD9E'), 0.07, -0.35, 0.25);
    pipe.rotation.x = 1.0;
    f.right.add(pipe);
    proc.push({ f, dx: k ? 0.6 : -0.6, dz: 13.4 });
  }
  const bullDz = 9.6;
  const bull = ox('#ffffff');
  const wreath = mesh(new TorusGeometry(0.3, 0.07, 6, 14), plastic('#4b8a3c'), 0, 0.98, 0.9);
  bull.group.add(wreath);
  bull.group.add(mesh(new BoxGeometry(0.84, 0.3, 0.6), plastic('#FF698F'), 0, 1.2, 0));
  scene.add(bull.group);
  for (const s of [-1, 1]) {
    const f = figure('#ffffff', null, '#E4CD9E');
    laurel(f);
    proc.push({ f, dx: s * 1.0, dz: bullDz + 0.6 });
  }
  for (const p of proc) scene.add(p.f.group);
  // Senators in their togas on the temple steps, and the city's statues along the route.
  const senators = [[-6.2, -5], [-6.2, -7.2], [-6.2, -19.5], [6.2, -3.6], [6.2, -6.0], [6.2, -17.6], [6.2, -20.0], [-6.3, -1.9]].map(([x, z], k) => {
    const f = citizen(k, true);
    if (k % 3 === 0) f.group.add(mesh(new BoxGeometry(0.06, 0.6, 0.02), plastic('#9a5aaa'), 0.12, 0.9, 0.13));
    f.group.position.set(x, groundY(x, z), z);
    f.group.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(f.group);
    return { f, base: f.group.rotation.y };
  });
  for (const [x, z] of [[-6.6, -24.5], [6.6, -24.5], [-6.6, 0.6], [6.6, 0.6]]) {
    const st = marbleStatue(z > 0 ? '#ffffff' : '#F8BB3D', 6);
    st.position.set(x, 0, z);
    st.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(st);
  }
  // Braziers of incense either side of the arch.
  const braziers = [-1, 1].map((s) => {
    const b = brazier();
    b.group.position.set(s * 3.15, 0, -10.1);
    scene.add(b.group);
    return b;
  });
  const incense = smoke(80, '#ffffff', 0.9);
  scene.add(incense.points);
  const quad = new Group();
  const horses = [-1.05, -0.35, 0.35, 1.05].map((x) => {
    const h = horse('#ffffff', '#E8D5C0');
    h.group.position.set(x, 0, 2.0);
    h.group.add(mesh(new BoxGeometry(0.1, 0.25, 0.1), plastic('#FF698F'), 0, 2.2, 1.0));
    quad.add(h.group);
    return h;
  });
  quad.add(mesh(new BoxGeometry(2.5, 0.1, 0.1), plastic('#7a4a28'), 0, 1.3, 1.1));
  const car = new Group();
  car.add(mesh(new BoxGeometry(1.3, 0.12, 1.0), plastic('#7a4a28'), 0, 0.55, 0));
  car.add(mesh(new BoxGeometry(1.3, 0.75, 0.1), gold(), 0, 0.95, 0.48), mesh(new BoxGeometry(0.1, 0.6, 0.9), gold(), -0.62, 0.9, 0), mesh(new BoxGeometry(0.1, 0.6, 0.9), gold(), 0.62, 0.9, 0));
  car.add(mesh(new BoxGeometry(0.6, 0.12, 0.08), plastic('#FF698F'), 0, 1.0, 0.54));
  const wheels = [-1, 1].map((s) => {
    const w = mesh(new CylinderGeometry(0.55, 0.55, 0.1, 16), gold(), s * 0.78, 0.55, 0);
    w.rotation.z = Math.PI / 2;
    for (let k = 0; k < 4; k++) w.add(mesh(new BoxGeometry(0.06, 0.12, 0.98), plastic('#7a4a28')).rotateY((k * Math.PI) / 4));
    car.add(w);
    return w;
  });
  quad.add(car);
  const aug = figure('#9a5aaa', null, '#9a5aaa');
  laurel(aug);
  drape(aug, '#F8BB3D');
  const sceptre = mesh(new CylinderGeometry(0.03, 0.03, 1.4, 6), plastic('#ffffff'), -0.07, 0.1, 0.06);
  sceptre.add(mesh(new BoxGeometry(0.2, 0.12, 0.12), gold(), 0, 0.72, 0));
  aug.left.add(sceptre);
  aug.group.position.set(0, 0.6, -0.05);
  car.add(aug.group);
  scene.add(quad);
  const petals = fall(900, '#E4ADC8', 0.22, { x: [-7, 7], y: [0, 9], z: [-20, 12] }, 1.3);
  petals.mat.opacity = 0;
  const petals2 = fall(500, '#FF698F', 0.2, { x: [-7, 7], y: [0, 9], z: [-20, 12] }, 1.1);
  petals2.mat.opacity = 0;
  const toss = spray(400, '#ffffff', 0.18);
  scene.add(petals.points, petals2.points, toss.points);
  const cam = camera(aspect);
  let thrown = false;
  return {
    scene,
    camera: cam,
    duration: 7.5,
    update(t, dt) {
      // A stately walking pace, matched by the strides of men, horses and bull.
      const zc = -13 + 1.6 * t;
      quad.position.z = zc;
      horses.forEach((h, k) => trot(h.legs, t + k * 0.1, 7, 0.4));
      for (const w of wheels) w.rotation.x = zc / 0.55;
      for (const p of proc) {
        p.f.group.position.set(p.dx, 0, zc + p.dz);
        walk(p.f, t, 12, 0.55, p.dz);
        if (p.dz > 10) p.f.right.rotation.x = -1.4;
        else if (p.dz > 4) p.f.right.rotation.x = -0.5;
        else if (p.std) {
          // Standards held steady and upright, not swung back into the rank behind.
          p.f.right.rotation.x = -0.5;
          p.std.rotation.x = 0.5;
        }
      }
      // At the centre of the Forum he raises his hand; the crowd roars and flowers fall.
      aug.right.rotation.x = -2.7 * smooth(3.3, 3.9, t);
      aug.left.rotation.x = -0.5;
      const cheer = smooth(0.0, 1.0, t) * 0.35 + smooth(3.4, 4.0, t) * 0.65;
      people.update(t, cheer);
      const fl = smooth(3.4, 4.4, t) * 0.95;
      petals.mat.opacity = petals2.mat.opacity = fl;
      petals.update(dt, t);
      petals2.update(dt, t);
      if (t > 3.6 && !thrown) {
        thrown = true;
        for (let k = 0; k < 8; k++) toss.burst(new Vector3(k % 2 ? 3.4 : -3.4, 2, zc - 2 + k), 25, 5);
      }
      toss.update(dt, 0);
      bull.group.position.set(0, 0, zc + bullDz - 0.6);
      trot(bull.legs, t, 10, 0.4);
      bull.group.rotation.y = Math.sin(t * 1.3) * 0.05;
      cloths.forEach((cl, k) => (cl.rotation.y = Math.sin(t * 2.2 + k * 0.9) * 0.3));
      senators.forEach(({ f, base }, k) => {
        idle(f, base, t, k, 0.3);
        if (k % 2 === 0) wave(f, t, k, smooth(3.3 + k * 0.05, 3.9 + k * 0.05, t));
        else f.right.rotation.x = -1.8 * smooth(3.5, 4.0, t);
      });
      braziers.forEach((b, k) => {
        b.flicker(t, k);
        if (Math.random() < 0.3) incense.emit(b.group.position.clone().setY(1.7), 1, new Vector3(0, 0.8, 0.1), 0.2);
      });
      incense.update(dt, 3.5);
      const c = smooth(0, 7.5, t);
      cam.position.set(lerp(7, 5, c), lerp(7.5, 5, c), lerp(14, 16, c));
      cam.lookAt(lerp(-1, 0, c), 1.6, lerp(-14, zc * 0.5 - 4, c));
    },
  };
}

// ================================================================ 7. Vesuvius

/** 24 August AD 79: Vesuvius throws up its column of ash; Pompeii's people make for the sea. */
function vesuvius(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#AC78BA', '#E8D5C0', 80, 320);
  const L = light(scene, '#eaf2ff', '#7a6a5a', 1.0, 2.0, [30, 50, 50], '#ffe6c8');
  const land = field(260, 160, '#5a8f43');
  land.position.set(0, 0, -71);
  scene.add(land);
  const sand = field(260, 7, '#E8D5C0');
  sand.position.set(0, 0.02, 12);
  scene.add(sand);
  const bay = sea(300, '#36AEBF', 0.12, 60);
  bay.mesh.position.set(0, -0.15, 165);
  scene.add(bay.mesh);
  // Vesuvius: stepped round bricks, green below, tan and grey above.
  const V = new Vector3(-6, 0, -48);
  const layers = 12;
  for (let k = 0; k < layers; k++) {
    const r = 30 - k * 2.1;
    const c = k < 4 ? '#5a8f43' : k < 8 ? '#AA7D55' : '#6C6E68';
    scene.add(mesh(new CylinderGeometry(r, r, 2.0, 40), plastic(c), V.x, 1.0 + k * 2.0, V.z));
  }
  const top = layers * 2.0;
  const crater = mesh(new CylinderGeometry(6.6, 6.6, 0.2, 30), glow('#ff8a3d'), V.x, top + 0.05, V.z);
  scene.add(crater);
  const lavaLight = new PointLight('#ff8a3d', 0, 80, 1.2);
  lavaLight.position.set(V.x, top + 6, V.z);
  scene.add(lavaLight);
  // The town: houses with red-tiled roofs, the Temple of Apollo and the forum.
  const tiles = plastic('#FF698F');
  const roofMat = tiles;
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 4; j++) {
      if (i >= 3 && i <= 5 && j >= 1 && j <= 2) continue;
      const x = -15 + i * 3.6 + (rnd(i * 7 + j) - 0.5) * 0.6;
      const z = -9 + j * 3.4;
      const w = 2.4 + rnd(i + j * 11) * 0.8;
      const d = 2.2 + rnd(i * 3 + j) * 0.6;
      const h = 1.3 + (rnd(i * 5 + j * 2) < 0.3 ? 1.0 : 0);
      const house = new Group();
      const wc = ['#ffffff', '#E8D5C0', '#E4CD9E', '#ffffff'][(i + j) % 4];
      house.add(mesh(new BoxGeometry(w, h, d), plastic(wc), 0, h / 2, 0));
      house.add(mesh(new BoxGeometry(0.5, 0.8, 0.05), plastic('#AA7D55'), 0, 0.4, d / 2 + 0.02));
      house.add(mesh(new BoxGeometry(0.35, 0.3, 0.05), plastic('#6074A1'), w / 3, h - 0.4, d / 2 + 0.02));
      house.add(mesh(new BoxGeometry(w + 0.04, 0.16, 0.05), plastic('#FF698F'), 0, 0.12, d / 2 + 0.02));
      const r = roof(w + 0.2, 0.7, d + 0.2, wc, roofMat);
      r.position.y = h;
      r.rotation.y = Math.PI / 2;
      r.scale.set(d / w + 0.05, 1, w / d + 0.05);
      house.add(r);
      house.position.set(x, 0, z);
      scene.add(house);
    }
  }
  const apollo = temple(5, 6, 2.4, tiles);
  apollo.position.set(0, 0, -6.4);
  scene.add(apollo);
  for (let k = 0; k < 12; k++) {
    const tr = k % 2 ? stonePine(0.8 + rnd(k) * 0.4) : cypress(1 + rnd(k) * 0.5);
    // Behind the back street, or on the shore only clear of the runners' way to the boats.
    const tx = -24 + k * 4.4 + rnd(k) * 2;
    tr.position.set(tx, 0, k % 3 || Math.abs(tx) < 14 ? -15 - rnd(k + 2) * 6 : 5.5);
    scene.add(tr);
  }
  // Boats drawn up at the water's edge.
  const boats = [-8, -3, 3, 9].map((x, k) => {
    const g = new Group();
    g.add(slab(7, 3, 2, '#7a4a28', false));
    g.add(slab(5, 3, 1, '#E4CD9E'));
    g.children[1].position.y = 2 * PLATE;
    g.add(mesh(new CylinderGeometry(0.05, 0.05, 2.4, 8), plastic('#5c3a21'), 0, 1.4, 0));
    g.add(mesh(new BoxGeometry(0.05, 1.3, 1.2), plastic(k % 2 ? '#ffffff' : '#F8BB3D'), 0.06, 1.6, 0));
    g.position.set(x, -0.15, 17.5 + (k % 2) * 1.2);
    g.rotation.y = Math.PI / 2 + (k - 1.5) * 0.15;
    scene.add(g);
    return g;
  });
  // Townspeople running for the boats, cushions tied on their heads against the pumice.
  // They burst out of the front street (z > 2.6, south of the last houses) and run straight
  // for the shore, each in his own lane: lanes are assigned in order of x, so none cross.
  const runOrder = Array.from({ length: 14 }, (_, k) => k).sort((a, b) => (-12 + (a % 7) * 4 + rnd(a) * 1.5) - (-12 + (b % 7) * 4 + rnd(b) * 1.5));
  const runners = Array.from({ length: 14 }, (_, k) => {
    const f = figure(['#FF698F', '#36AEBF', '#F8BB3D', '#ffffff', '#9a5aaa', '#A0BCAC'][k % 6], k % 3 === 0 ? null : '#AA7D55', ['#AA7D55', '#ffffff', '#6C6E68'][k % 3]);
    if (k % 2 === 0) f.group.add(mesh(new BoxGeometry(0.44, 0.14, 0.4), plastic(k % 4 ? '#ffffff' : '#E4ADC8'), 0, 1.6, 0));
    if (k % 5 === 1) f.left.add(mesh(new BoxGeometry(0.3, 0.3, 0.3), plastic('#E4CD9E'), -0.05, -0.4, 0.1));
    scene.add(f.group);
    const lane = runOrder.indexOf(k);
    const x0 = -13 + lane * 1.9 + (rnd(k) - 0.5) * 0.4;
    const z0 = 3.3 + (lane % 2) * 0.7;
    return { f, x0, z0, x1: -10.5 + lane * 1.6, z1: 13.4 + (lane % 3) * 0.7, start: 2.6 + rnd(k + 1) * 1.6 };
  });
  // Vineyards on Vesuvius's lower terraces, a villa among them, goats above.
  const tread = (k: number, a: number, dr = 1.05) => {
    const r = 30 - k * 2.1 - dr;
    return new Vector3(V.x + r * Math.cos(a), (k + 1) * 2.0, V.z + r * Math.sin(a));
  };
  const vineSpots: Vector3[] = [];
  const pickerA = [0.75, 0.95, 1.3, 1.9];
  for (let k = 0; k < 3; k++) {
    for (const dr of [0.55, 1.5]) {
      const r = 30 - k * 2.1 - dr;
      for (let a = 0.35; a < 2.6; a += 0.85 / r) {
        if (rnd(a * 50 + k) <= 0.12) continue;
        if (pickerA.some((pa) => Math.abs(a - pa) * r < 0.75)) continue; // a gap where each picker runs down
        if (k === 1 && Math.abs(a - 1.05) * r < 2.2) continue; // the villa's plot
        vineSpots.push(tread(k, a, dr));
      }
    }
  }
  const vines = new InstancedMesh(new BoxGeometry(0.46, 0.6, 0.46), plastic('#4b8a3c'), vineSpots.length);
  const grapes = new InstancedMesh(new SphereGeometry(0.11, 6, 5), plastic('#9a5aaa'), vineSpots.length);
  const vm = new Matrix4();
  vineSpots.forEach((p, i) => {
    vines.setMatrixAt(i, vm.makeTranslation(p.x, p.y + 0.3, p.z));
    grapes.setMatrixAt(i, vm.makeTranslation(p.x + 0.2, p.y + 0.3, p.z + 0.2));
  });
  vines.receiveShadow = true;
  vines.castShadow = grapes.castShadow = false;
  scene.add(vines, grapes);
  const villa = new Group();
  villa.add(mesh(new BoxGeometry(3.0, 1.2, 1.4), plastic('#ffffff'), 0, 0.6, 0));
  const vr = roof(1.6, 0.6, 3.2, '#ffffff', tiles);
  vr.rotation.y = Math.PI / 2;
  vr.position.y = 1.2;
  villa.add(vr);
  villa.add(mesh(new BoxGeometry(0.5, 0.8, 0.05), plastic('#AA7D55'), 0, 0.4, 0.72));
  const vp = tread(1, 1.05);
  villa.position.copy(vp);
  villa.rotation.y = -1.05 + Math.PI / 2;
  noShadow(villa);
  scene.add(villa);
  const goats = [1.45, 1.6, 1.75].map((a, k) => {
    const g = sheep(k === 1 ? '#ffffff' : '#AA7D55', '#AA7D55');
    for (const s of [-1, 1]) g.group.add(mesh(new ConeGeometry(0.05, 0.25, 6), plastic('#5c3a21'), s * 0.08, 0.9, 0.42).rotateX(-0.5));
    g.group.scale.setScalar(1.3);
    scene.add(g.group);
    return { g, a };
  });
  // Farmhands running down from the vines with their baskets.
  const pickers = pickerA.map((a, k) => {
    const f = figure(['#A0BCAC', '#ffffff', '#F8BB3D', '#E4CD9E'][k], '#E4CD9E', '#AA7D55');
    f.left.add(mesh(new CylinderGeometry(0.2, 0.15, 0.24, 10), plastic('#AA7D55'), -0.05, -0.42, 0.12));
    f.group.scale.setScalar(1.3);
    scene.add(f.group);
    return { f, a, k };
  });
  // A family flees east along the back street with their mule cart, a dog at their heels.
  const flee = new Group();
  const fm = mule('#6C6E68', '#E4CD9E');
  fm.group.position.z = 1.6;
  flee.add(fm.group);
  const fbed = slab(4, 5, 1, '#7a4a28');
  fbed.position.y = 0.6;
  flee.add(fbed);
  const fwheels = [-1, 1].map((s) => {
    const w = mesh(new CylinderGeometry(0.45, 0.45, 0.12, 14), plastic('#5c3a21'), s * 0.86, 0.45, -0.1);
    w.rotation.z = Math.PI / 2;
    flee.add(w);
    return w;
  });
  for (let k = 0; k < 4; k++) {
    const a = amphora(k % 2 ? '#AA7D55' : '#FF9a6a');
    a.position.set(-0.4 + (k % 2) * 0.8, 0.8, -0.7 + Math.floor(k / 2) * 0.7);
    flee.add(a);
  }
  flee.add(mesh(new BoxGeometry(0.8, 0.4, 0.6), plastic('#E4ADC8'), 0, 1.0, 0.5));
  flee.rotation.y = Math.PI / 2;
  scene.add(flee);
  const family = [0, 1, 2].map((k) => {
    const f = figure(['#36AEBF', '#E4ADC8', '#F8BB3D'][k], k === 1 ? '#2b2620' : null, '#AA7D55');
    if (k === 2) f.group.scale.setScalar(0.65);
    f.group.add(mesh(new BoxGeometry(0.44, 0.14, 0.4), plastic('#ffffff'), 0, 1.6, 0)); // cushions against the pumice
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    return f;
  });
  const fdog = dog('#ffffff');
  fdog.group.rotation.y = Math.PI / 2;
  scene.add(fdog.group);
  const hensV = [[-6, -11.4], [-5.4, -11.9], [6, -11.2]].map(([x, z], k) => {
    const h = hen(k ? '#ffffff' : '#AA7D55');
    h.group.position.set(x, 0, z);
    scene.add(h.group);
    return { h, z0: z };
  });
  // The eruption: a column of ash, an umbrella spreading at its head, glowing bombs.
  const column1 = smoke(900, '#A0A5A9', 10);
  const column2 = smoke(900, '#6C6E68', 14);
  const bombs = spray(500, '#ff8a3d', 1.0, true);
  scene.add(column1.points, column2.points, bombs.points);
  (column1.points.material as PointsMaterial).opacity = 0.85;
  (column2.points.material as PointsMaterial).opacity = 0.8;
  const ash = fall(2500, '#6C6E68', 0.16, { x: [-30, 30], y: [0, 24], z: [-20, 22] }, 3.2);
  const pumice = fall(600, '#E8D5C0', 0.28, { x: [-30, 30], y: [0, 24], z: [-20, 22] }, 6);
  ash.mat.opacity = pumice.mat.opacity = 0;
  scene.add(ash.points, pumice.points);
  const ashFloor = mesh(new PlaneGeometry(80, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#8a8d91', transparent: true, opacity: 0, depthWrite: false }), 0, 0.04, -4);
  ashFloor.receiveShadow = false;
  scene.add(ashFloor);
  const roofBase = new Color(pastel('#FF698F'));
  const grey = new Color('#9a9a9a');
  const fog = scene.fog as Fog;
  const fogBase = fog.color.clone();
  const cam = camera(aspect, 50);
  const v = new Vector3();
  return {
    scene,
    camera: cam,
    duration: 8,
    exposure: () => 1.1,
    update(t, dt) {
      bay.update(t);
      for (const [k, b] of boats.entries()) b.position.y = -0.15 + Math.sin(t * 1.5 + k) * 0.05;
      const erupt = smooth(0.6, 2.4, t);
      if (erupt > 0) {
        for (let k = 0; k < 6; k++) column1.emit(v.set(V.x, top + 2, V.z), 1, new Vector3(0, 10 + Math.random() * 3, 0), 4);
        if (t > 2.2) for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2;
          const s = 4 + Math.random() * 6;
          column2.emit(v.set(V.x, top + 26 + Math.random() * 5, V.z), 1, new Vector3(Math.cos(a) * s + 2, 0.6, Math.sin(a) * s * 0.5 + 1.5), 6);
        }
        if (Math.random() < 0.5 * erupt) bombs.burst(v.set(V.x, top + 1, V.z), 8, 16);
      }
      column1.update(dt, 2.6);
      column2.update(dt, 6);
      bombs.update(dt, top - 6);
      lavaLight.intensity = 120 * erupt * (0.8 + 0.2 * Math.sin(t * 17));
      // Ash and pumice come down on the town; the roofs and streets grey over.
      const af = smooth(3.0, 4.6, t);
      ash.mat.opacity = 0.85 * af;
      pumice.mat.opacity = 0.95 * af;
      ash.update(dt, t);
      pumice.update(dt, t);
      (ashFloor.material as MeshBasicMaterial).opacity = 0.45 * smooth(4, 8, t);
      (roofMat as MeshStandardMaterial).color.copy(roofBase).lerp(grey, 0.45 * smooth(4, 8, t));
      fog.color.copy(fogBase).lerp(new Color('#b0a8b8'), 0.6 * af);
      L.sun.intensity = 2.0 - 0.8 * af;
      for (const r of runners) {
        const x = Math.min(1, Math.max(0, (t - r.start) / 4.2));
        const u = smooth(r.start, r.start + 4.2, t);
        const run = t > r.start && u < 1;
        r.f.group.position.set(lerp(r.x0, r.x1, u), 0, lerp(r.z0, r.z1, u));
        r.f.group.rotation.y = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
        if (run) walk(r.f, t, 16, 0.9 * Math.min(1, 6 * x * (1 - x)), r.x0); // stride grows and shrinks with speed
        else if (u >= 1) {
          r.f.right.rotation.x = -2.6;
          r.f.left.rotation.x = -0.4;
        }
      }
      for (const { g, a } of goats) {
        const aa = a - 0.45 * smooth(1.2, 6.5, t);
        g.group.position.copy(tread(3, aa)); // the bare terrace above the vines
        g.group.rotation.y = Math.atan2(Math.sin(aa), -Math.cos(aa));
        if (t > 1.2 && t < 6.5) trot(g.legs, t, 18, 0.5);
        else g.head.position.y = 0.62 - Math.max(0, Math.sin(t * 1.4 + a * 9)) * 0.2;
      }
      // Down the terraces: a short hop off each 2-unit edge, not a teleport.
      const stepY = (r: number) => {
        let y = 0;
        for (let k = 0; k < layers; k++) y += 2.0 * (1 - smooth(30 - k * 2.1 - 0.05, 30 - k * 2.1 + 0.5, r));
        return y;
      };
      for (const { f, a, k } of pickers) {
        const u = smooth(1.4 + k * 0.35, 5.6 + k * 0.35, t);
        const r = lerp(30 - 2.1 - 1.05, 33.5, u);
        f.group.position.set(V.x + r * Math.cos(a), stepY(r), V.z + r * Math.sin(a));
        f.group.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
        if (u > 0 && u < 1) walk(f, t, 14, 0.9, k);
        else if (u === 0) f.right.rotation.x = -1.2 + Math.sin(t * 5 + k) * 0.4; // picking grapes
      }
      // A hurried but steady pace the family can keep up with on foot.
      const fx = -15 + 2.2 * t;
      flee.position.set(fx, 0, -11.55); // the middle of the back street, under no eaves
      trot(fm.legs, t, 13, 0.45);
      for (const w of fwheels) w.rotation.x = fx / 0.45;
      family.forEach((f, k) => {
        f.group.position.set(fx - 1.45 - k * 0.9, 0, -12.6 + (k === 2 ? 0.4 : 0));
        walk(f, t, 14, 0.7, k);
        if (k === 1) f.left.rotation.x = -1.0; // holding the child's hand
      });
      fdog.group.position.set(fx - 3.9 + Math.sin(t * 2) * 0.3, 0, -11.3);
      trot(fdog.legs, t, 15, 0.5);
      fdog.tail.rotation.y = Math.sin(t * 16) * 0.5;
      hensV.forEach(({ h, z0 }, k) => {
        // They scurry off the street, out of the cart's way, long before it comes by.
        const run = smooth(1.0 + k * 0.2, 2.4 + k * 0.2, t);
        h.group.position.z = lerp(z0, -13.8, run);
        h.group.rotation.y = run > 0 && run < 1 ? Math.PI : k;
        peck(h, t * (1 + run * 3), k);
      });
      const c = smooth(0, 8, t);
      cam.position.set(lerp(24, 15, c), lerp(7, 9, c), lerp(36, 31, c));
      cam.lookAt(lerp(-3, -5, c), lerp(13, 16, c), -12);
    },
  };
}

// ================================================================ 8. the Colosseum

/** AD 80: the Flavian Amphitheatre opens: arcades, the velarium drawn over, the parade, the crowd. */
function colosseum(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 260);
  light(scene, '#eaf2ff', '#8a7a5a', 1.05, 2.2, [20, 55, 30]);
  scene.add(field(300, 300, '#5a8f43'));
  const plaza = mesh(new CylinderGeometry(20, 20, 0.1, 48), new MeshStandardMaterial({ map: studTexture('#ffffff', 80, 2), roughness: 0.4 }), 0, 0.05, 0);
  plaza.scale.z = 0.8;
  scene.add(plaza);
  const RX = 14;
  const RZ = 11;
  const Q = RZ / RX;
  // The cavea: tiers of seating, lathed from a stepped profile and squashed to an ellipse.
  const prof: Vector2[] = [new Vector2(6, 0), new Vector2(6, 1.2)];
  const steps = 9;
  for (let k = 0; k < steps; k++) {
    const r0 = 6 + k * 0.82;
    const y = 1.2 + k * 0.74;
    prof.push(new Vector2(r0 + 0.82, y), new Vector2(r0 + 0.82, y + 0.74));
  }
  prof.push(new Vector2(13.6, 1.2 + steps * 0.74), new Vector2(13.6, 0));
  const cavea = mesh(new LatheGeometry(prof, 64), new MeshStandardMaterial({ color: pastel('#E4CD9E'), roughness: 0.4, side: DoubleSide }));
  cavea.scale.z = Q;
  scene.add(cavea);
  const arena = mesh(new CylinderGeometry(6, 6, 0.12, 48), new MeshStandardMaterial({ map: studTexture('#E8D5C0', 30, 1), roughness: 0.5 }), 0, 0.06, 0);
  arena.scale.z = Q;
  scene.add(arena);
  const podium = mesh(new CylinderGeometry(6.02, 6.02, 0.2, 48, 1, true), plastic('#FF698F'), 0, 1.1, 0);
  podium.scale.z = Q;
  scene.add(podium);
  // The outer wall: three tiers of arches and the attic storey above.
  const bays = 44;
  const ag = archGeo(2.0, 2.5, 0.9, 1.2, 1.5);
  const stone = plastic('#E8D5C0');
  const tierTop = 3 * 2.5;
  for (let k = 0; k < bays; k++) {
    const a = (k / bays) * Math.PI * 2;
    const a2 = ((k + 1) / bays) * Math.PI * 2;
    const p = new Vector3(RX * Math.cos(a), 0, RZ * Math.sin(a));
    const p2 = new Vector3(RX * Math.cos(a2), 0, RZ * Math.sin(a2));
    const mid = p.clone().add(p2).multiplyScalar(0.5);
    const len = p.distanceTo(p2);
    const ry = Math.atan2(p2.z - p.z, -(p2.x - p.x));
    for (let tier = 0; tier < 3; tier++) {
      const m = mesh(ag, stone, mid.x, tier * 2.5, mid.z);
      m.rotation.y = ry;
      m.scale.x = len / 2.0 + 0.02;
      scene.add(m);
    }
    const att = mesh(new BoxGeometry(len + 0.04, 1.6, 0.9), stone, mid.x, tierTop + 0.8, mid.z);
    att.rotation.y = ry;
    scene.add(att);
    if (k % 2 === 0) {
      const win = mesh(new BoxGeometry(0.4, 0.5, 0.06), plastic('#6C6E68'), 0, 0, 0.46);
      att.add(win);
    }
    // Velarium masts on the attic.
    if (k % 2 === 0) scene.add(mesh(new CylinderGeometry(0.06, 0.06, 2.2, 6), plastic('#7a4a28'), mid.x * 1.01, tierTop + 2.5, mid.z * 1.01));
  }
  const ledge = new InstancedMesh(new BoxGeometry(1, 0.16, 1.2), stone, 4);
  scene.add(ledge);
  ledge.count = 0;
  const corridor = mesh(new CylinderGeometry(RX - 0.5, RX - 0.5, tierTop, 64, 1, true), new MeshStandardMaterial({ color: pastel('#6C6E68'), side: DoubleSide }), 0, tierTop / 2, 0);
  corridor.scale.z = (RZ - 0.5) / (RX - 0.5);
  scene.add(corridor);
  const cornice = mesh(new CylinderGeometry(RX + 0.55, RX + 0.55, 0.2, 64, 1, true), stone, 0, tierTop + 1.7, 0);
  cornice.scale.z = (RZ + 0.55) / (RX + 0.55);
  scene.add(cornice);
  // The crowd on the tiers, facing the arena; the emperor's box on the west side.
  const spots: { x: number; y: number; z: number; ry: number; s: number }[] = [];
  for (let k = 0; k < steps; k++) {
    const r = 6 + k * 0.82 + 0.45;
    const y = 1.2 + k * 0.74;
    const n = Math.round((Math.PI * 2 * r * 0.9) / 0.62);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.13;
      const x = r * Math.cos(a);
      const z = r * Q * Math.sin(a);
      if (Math.abs(Math.atan2(z, x) - Math.PI) < 0.18 || Math.abs(Math.atan2(z, x) + Math.PI) < 0.18) continue;
      if (rnd(i * 13 + k) < 0.06) continue;
      spots.push({ x, y, z, ry: Math.atan2(-x, -z), s: 0.62 });
    }
  }
  const people = crowd(spots, ['#ffffff', '#FF698F', '#36AEBF', '#F8BB3D', '#9a5aaa', '#A0BCAC', '#E4ADC8', '#9FC3E9', '#ffffff']);
  scene.add(people.group);
  const box = new Group();
  box.add(slab(4, 5, 3, '#ffffff'));
  // The canopy stands high enough to clear the guards' spears.
  for (const z of [-0.8, 0.8]) box.add(mesh(new CylinderGeometry(0.06, 0.06, 2.9, 8), gold(), 0.6, 0.48 + 1.45, z));
  box.add(mesh(new BoxGeometry(1.8, 0.1, 2.2), plastic('#9a5aaa'), 0, 3.4, 0));
  const titus = figure('#9a5aaa', null, '#ffffff');
  laurel(titus);
  titus.group.position.set(0, 0.48, 0);
  titus.group.rotation.y = Math.PI / 2;
  box.add(titus.group);
  box.position.set(-6.9, 1.2, 0);
  scene.add(box);
  // The velarium: wedge awnings drawn out from the masts toward the centre.
  const panels: Group[] = [];
  const nP = 36;
  for (let k = 0; k < nP; k++) {
    const a = ((k + 0.5) / nP) * Math.PI * 2;
    const pivot = new Group();
    pivot.rotation.order = 'YXZ';
    pivot.position.set((RX + 0.2) * Math.cos(a), tierTop + 2.8, (RZ + 0.2) * Math.sin(a));
    pivot.rotation.y = Math.atan2(Math.cos(a) / RX, Math.sin(a) / RZ);
    pivot.rotation.x = 0.1;
    const g = new BoxGeometry(2.4, 0.06, 3.4);
    g.translate(0, 0, -1.7);
    const p = g.attributes.position as BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) < -2) p.setX(i, p.getX(i) * 0.6);
    g.computeVertexNormals();
    pivot.add(mesh(g, plastic(k % 2 ? '#ffffff' : '#FF698F')));
    pivot.scale.z = 0.02;
    scene.add(pivot);
    panels.push(pivot);
  }
  // The parade in the arena: gladiators saluting, an elephant, a pair of lions with their keeper.
  const glads = [0, 1, 2, 3].map((k) => {
    const f = figure('#F2CD37', null, ['#ffffff', '#36AEBF', '#FF698F', '#F8BB3D'][k]);
    f.group.add(mesh(new SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0A5A9'), 0, 1.4), mesh(new CylinderGeometry(0.3, 0.3, 0.04, 14), plastic('#A0A5A9'), 0, 1.4, 0));
    f.group.add(mesh(new BoxGeometry(0.06, 0.18, 0.3), plastic(['#FF698F', '#F8BB3D', '#36AEBF', '#ffffff'][k]), 0, 1.66));
    f.group.add(mesh(new BoxGeometry(0.48, 0.1, 0.28), plastic('#AA7D55'), 0, 0.68));
    const sh = mesh(k % 2 ? new CylinderGeometry(0.3, 0.3, 0.06, 16).rotateX(Math.PI / 2) : new BoxGeometry(0.46, 0.62, 0.06), plastic(['#FF698F', '#36AEBF', '#F8BB3D', '#9a5aaa'][k]), -0.08, -0.28, 0.16);
    f.left.add(sh);
    f.right.add(mesh(new BoxGeometry(0.05, 0.5, 0.04), plastic('#d6d6d6'), 0.07, -0.6, 0.04));
    f.group.scale.setScalar(0.9);
    scene.add(f.group);
    return f;
  });
  const ele = elephant('#9a5aaa');
  ele.group.scale.setScalar(0.8);
  scene.add(ele.group);
  const lions = [0, 1].map(() => {
    const l = wolf('#F8BB3D', '#AA7D55');
    scene.add(l.group);
    return l;
  });
  const keeper = figure('#36AEBF', '#ffffff', '#ffffff');
  scene.add(keeper.group);
  // Statues stand in the arches of the second and third storeys.
  const sBody = new InstancedMesh(new CylinderGeometry(0.15, 0.22, 1.0, 10), plastic('#ffffff'), bays * 2);
  const sHead = new InstancedMesh(new SphereGeometry(0.14, 10, 8), plastic('#ffffff'), bays * 2);
  for (let k = 0; k < bays; k++) {
    const a = ((k + 0.5) / bays) * Math.PI * 2;
    const c0 = Math.cos(Math.PI / bays);
    for (let tier = 1; tier < 3; tier++) {
      const x = RX * Math.cos(a) * c0;
      const z = RZ * Math.sin(a) * c0;
      sBody.setMatrixAt(k * 2 + tier - 1, new Matrix4().makeTranslation(x, tier * 2.5 + 0.55, z));
      sHead.setMatrixAt(k * 2 + tier - 1, new Matrix4().makeTranslation(x, tier * 2.5 + 1.17, z));
    }
  }
  sBody.castShadow = sHead.castShadow = false;
  scene.add(sBody, sHead);
  // Pennants streaming from the velarium masts.
  const flagsC: Group[] = [];
  for (let k = 0; k < 8; k++) {
    const a = ((k * 6 + 0.5) / bays) * Math.PI * 2;
    const p = pennant(k % 2 ? '#F8BB3D' : '#9a5aaa', 1.6);
    p.position.set(RX * Math.cos(a) * 1.01, tierTop + 3.5, RZ * Math.sin(a) * 1.01);
    scene.add(p);
    flagsC.push(p);
  }
  // Romans streaming across the plaza to the arches; food and wine stalls.
  // Each walks his own lane, straight for the middle of an arch, and none passes a stall.
  const stallA = [1.25, 1.95, 2.55];
  const lanes: number[] = [];
  for (let i = 3; lanes.length < 16; i++) {
    const a = ((i + 0.5) / bays) * Math.PI * 2;
    if (stallA.every((sa) => Math.abs(a - sa) > 0.17)) lanes.push(a);
  }
  const arrivals = lanes.map((a, k) => {
    const f = citizen(k, k % 4 === 0);
    scene.add(f.group);
    return { f, a, ph: rnd(k + 91) };
  });
  for (const [k, a] of stallA.entries()) {
    const s = stall(['#FF698F', '#36AEBF', '#F8BB3D'][k]);
    for (let i = 0; i < 3; i++) {
      const am = amphora(i % 2 ? '#AA7D55' : '#FF9a6a');
      am.position.set(1.6, 0, -0.4 + i * 0.4);
      s.add(am);
    }
    const seller = figure(['#F8BB3D', '#ffffff', '#A0BCAC'][k], '#AA7D55', '#AA7D55');
    seller.group.position.set(0, 0, -0.9);
    s.add(seller.group);
    s.position.set(RX * 1.32 * Math.cos(a), 0.1, RZ * 1.32 * Math.sin(a));
    s.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI;
    scene.add(s);
  }
  // Praetorians flank the emperor; musicians play the parade in; attendants rake the sand.
  for (const z of [-0.75, 0.75]) {
    const g = legionary({ shield: '#9a5aaa', spear: true, crest: 'long', torso: '#F8BB3D' });
    g.group.position.set(-0.5, 0.48, z);
    g.group.rotation.y = Math.PI / 2;
    box.add(g.group);
  }
  const band = [-2.45, -2.45, -2.45].map((z, k) => {
    const f = figure('#ffffff', null, '#FF698F');
    laurel(f);
    if (k < 2) {
      const horn = mesh(new TorusGeometry(0.32, 0.04, 6, 18, Math.PI * 1.6), gold(), 0.07, -0.2, 0.15);
      horn.rotation.y = Math.PI / 2; // curling forward and up, not out into the gladiators' file
      f.right.add(horn);
    } else {
      const tuba = mesh(new ConeGeometry(0.1, 1.4, 10, 1, true), gold(), 0.07, -0.1, 0.5);
      tuba.rotation.x = -Math.PI / 2 + 0.3;
      f.right.add(tuba);
    }
    // Inside the parade's ring, clear of the gladiators' files (z = -1.5 ... 1.5).
    f.group.position.set([-1.4, -0.5, 0.4][k], 0.12, z); // in a line on the south side, where the keeper never passes
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    return f;
  });
  const rakers = [-0.8, 0.8].map((z) => {
    const f = figure('#E4CD9E', '#AA7D55', '#AA7D55');
    const rake = mesh(new CylinderGeometry(0.025, 0.025, 1.6, 6), plastic('#7a4a28'), 0.07, -0.5, 0.4);
    rake.rotation.x = 1.0;
    rake.add(mesh(new BoxGeometry(0.5, 0.06, 0.08), plastic('#7a4a28'), 0, -0.8, 0));
    f.right.add(rake);
    f.group.position.set(5.55, 0.12, z);
    f.group.rotation.y = Math.PI / 2;
    scene.add(f.group);
    return f;
  });
  // A pair of ostriches trotting in the parade.
  const ostriches = [0, 1].map(() => {
    const b = beast({ w: 0.5, h: 0.5, l: 0.7, legH: 0.8, legW: 0.07, color: '#3a3530', legColor: '#E4ADC8' });
    b.group.add(mesh(new BoxGeometry(0.52, 0.2, 0.3), plastic('#ffffff'), 0, 1.25, -0.3));
    const neck = mesh(new BoxGeometry(0.1, 0.8, 0.1), plastic('#E4ADC8'), 0, 1.6, 0.3);
    b.group.add(neck, mesh(new BoxGeometry(0.16, 0.14, 0.24), plastic('#E4ADC8'), 0, 2.05, 0.38));
    scene.add(b.group);
    return b;
  });
  const petals = spray(600, '#E4ADC8', 0.22);
  scene.add(petals.points);
  const cam = camera(aspect);
  let cheered = false;
  return {
    scene,
    camera: cam,
    duration: 8,
    update(t, dt) {
      // The sailors of the fleet draw the awning across.
      panels.forEach((p, k) => (p.scale.z = Math.max(0.02, smooth(0.8 + (k % 6) * 0.12, 3.0 + (k % 6) * 0.12, t))));
      // The parade circles the arena; the gladiators halt before the emperor and salute.
      const ph = -0.3 + t * 0.32;
      const along = (a: number, r: number) => new Vector3(r * Math.cos(a), 0.12, r * Q * Math.sin(a));
      const face = (a: number) => Math.atan2(-Math.sin(a), Math.cos(a) * Q);
      // In file, nose to tail with room between: elephant, two lions (their keeper on the inside), ostriches.
      ele.group.position.copy(along(ph + 1.4, 4.5));
      ele.group.rotation.y = face(ph + 1.4);
      trot(ele.legs, t, 7, 0.3);
      ele.trunk.forEach((p, k) => (p.rotation.x = -smooth(4.4, 5.0, t) * 0.6 * (1 + k * 0.2) + Math.sin(t * 2 + k) * 0.1));
      lions.forEach((l, k) => {
        l.group.position.copy(along(ph + 0.82 - k * 0.62, 4.75));
        l.group.rotation.y = face(ph + 0.82 - k * 0.62);
        trot(l.legs, t, 12, 0.4);
        l.tail.rotation.y = Math.sin(t * 4 + k) * 0.4;
      });
      keeper.group.position.copy(along(ph + 0.22, 3.95));
      keeper.group.rotation.y = face(ph + 0.22);
      walk(keeper, t, 11, 0.5);
      const halt = smooth(0.0, 3.8, t);
      const hx = t / 3.8;
      glads.forEach((f, k) => {
        f.group.position.set(lerp(2.8, -2.0, halt), 0.12, -1.5 + k * 1.0); // halting inside the parade's ring
        f.group.rotation.y = -Math.PI / 2;
        if (halt < 1) walk(f, t, 12, 0.5 * Math.min(1, 6 * hx * (1 - hx) + 0.15), k);
        // Ave, imperator: sword arms up together.
        const sal = smooth(4.2, 4.7, t);
        f.right.rotation.x = -2.9 * sal + (1 - sal) * f.right.rotation.x;
        f.left.rotation.x = -0.4 * sal + (1 - sal) * f.left.rotation.x;
      });
      titus.right.rotation.x = -2.2 * smooth(4.8, 5.3, t);
      people.update(t, 0.3 + 0.7 * smooth(4.3, 4.9, t));
      if (t > 4.6 && !cheered) {
        cheered = true;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2;
          petals.burst(new Vector3(9 * Math.cos(a), 5, 9 * Q * Math.sin(a)), 40, 5);
        }
      }
      petals.update(dt, 0.2);
      flagsC.forEach((p, k) => {
        p.rotation.y = Math.atan2(-Math.sin(t * 0.2), 1) + 2.2 + 0.3 * Math.sin(t * 4 + k);
        p.rotation.x = 0.12 * Math.sin(t * 6 + k * 2);
      });
      for (const { f, a, ph } of arrivals) {
        const u = (t * 0.17 + ph) % 1;
        const s = lerp(1.38, 0.99, u);
        f.group.visible = u < 0.97; // gone in under the arch
        f.group.position.set(RX * s * Math.cos(a), 0.1, RZ * s * Math.sin(a));
        f.group.rotation.y = Math.atan2(-Math.cos(a) * RX, -Math.sin(a) * RZ);
        walk(f, t, 7, 0.45, a * 10);
      }
      band.forEach((f, k) => (f.right.rotation.x = -1.4 + (k < 2 ? 0.3 : 0) + Math.sin(t * 6 + k) * 0.04));
      rakers.forEach((f, k) => {
        f.right.rotation.x = -0.5 + Math.sin(t * 3 + k) * 0.35;
        f.group.position.z = (k ? 0.85 : -0.85) + Math.sin(t * 0.5 + k) * 0.25;
      });
      ostriches.forEach((o, k) => {
        const oa = ph - 0.36 - k * 0.38;
        o.group.position.copy(along(oa, 4.6 + k * 0.3));
        o.group.rotation.y = face(oa);
        trot(o.legs, t, 7, 0.5);
        o.group.children[o.group.children.length - 1].position.y = 2.05 + Math.sin(t * 9 + k) * 0.05;
      });
      const c = smooth(0, 8, t);
      const cc = smooth(0, 5.2, t);
      cam.position.set(lerp(-8, 1, cc) + 2 * c, lerp(10, 26, cc), lerp(32, 14, cc) - c);
      cam.lookAt(lerp(0, -0.5, cc), lerp(4.5, 0.5, cc), lerp(0, -0.5, cc));
    },
  };
}

// ================================================================ 9. Hadrian's Wall

/** AD 122: legionaries build the wall across the hills of northern Britain. */
function hadrian(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 45, 180);
  light(scene, '#eaf2ff', '#5a6a3a', 1.1, 2.0, [-25, 45, 35]);
  const STEP = 2 * PLATE;
  const hgt = (x: number, z: number) => 1.8 + 1.6 * Math.sin(x * 0.11 + 0.5) + 1.2 * Math.cos(z * 0.16 + x * 0.05) + 0.6 * Math.sin(x * 0.3 + z * 0.2);
  const cell = 1.6;
  const H = (x: number, z: number) => STEP * Math.round(hgt(Math.round(x / cell) * cell, Math.round(z / cell) * cell) / STEP);
  // The highest step under a footprint, so nothing wider than a stud column sinks into a riser.
  const Hmax = (x: number, z: number, rx: number, rz = rx) => Math.max(H(x - rx, z - rz), H(x + rx, z - rz), H(x - rx, z + rz), H(x + rx, z + rz), H(x, z));
  const cells: { x: number; z: number; h: number; color: string; studs?: boolean }[] = [];
  for (let x = -48; x <= 48; x += cell) {
    for (let z = -40; z <= 16; z += cell) {
      const n = rnd(x * 3.1 + z * 7.7);
      cells.push({ x, z, h: H(x, z), color: n < 0.12 ? '#A0BCAC' : n < 0.2 ? '#DFEEA5' : '#5a8f43', studs: z > -16 });
    }
  }
  scene.add(terrain(cells, cell, -3));
  // The wall: blocks along z = -2, base following the ground, built course by course.
  const WZ = -2.4;
  const COURSES = 5;
  const segs: { x: number; base: number }[] = [];
  for (let x = -46; x <= 46; x += 0.8) segs.push({ x, base: H(x, WZ) });
  const blockGeo = new BoxGeometry(0.78, 0.47, 1.2);
  const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.35 });
  const blocks = new InstancedMesh(blockGeo, white, segs.length * COURSES);
  // Merlons on the north edge only, leaving the walkway behind them clear for the sentries.
  const merlons = new InstancedMesh(new BoxGeometry(0.5, 0.4, 0.3), plastic('#A0A5A9'), segs.length);
  const col = new Color();
  const m = new Matrix4();
  segs.forEach((s, i) => {
    for (let c = 0; c < COURSES; c++) {
      blocks.setMatrixAt(i * COURSES + c, m.makeTranslation(s.x, s.base + 0.235 + c * 0.48, WZ));
      blocks.setColorAt(i * COURSES + c, col.set(pastel((i + c) % 2 ? '#A0A5A9' : rnd(i * 5 + c) < 0.3 ? '#E4CD9E' : '#ffffff')));
    }
    merlons.setMatrixAt(i, m.makeTranslation(s.x, s.base + COURSES * 0.48 + 0.2, WZ - 0.45));
  });
  for (const im of [blocks, merlons]) {
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  }
  // The build head moves from x = -1 to x = 6.
  const headX = (t: number) => -1 + 7 * smooth(0.2, 7.3, t);
  const segAt = (x: number) => Math.max(0, Math.min(segs.length, Math.floor((x + 46) / 0.8)));
  // The milecastle on the built section, and a turret further along.
  const mc = new Group();
  const MCX = -12;
  const mb = H(MCX, WZ - 3);
  for (const [dx, dz, w, d] of [[0, -5.2, 7.2, 0.8], [-3.2, -2.8, 0.8, 4.8], [3.2, -2.8, 0.8, 4.8]] as [number, number, number, number][]) {
    const wall = slab(Math.round(w / STUD), Math.round(d / STUD), 13, '#ffffff');
    wall.position.set(dx, 0, dz);
    mc.add(wall);
  }
  mc.add(mesh(archGeo(2.8, 2.1, 0.86, 1.2, 1.2), plastic('#A0A5A9'), 0, 0, -5.2));
  const barr = slab(10, 5, 9, '#E4CD9E', false);
  barr.position.set(0, 0, -3);
  mc.add(barr);
  const br = roof(2.2, 0.8, 4.2, '#E4CD9E', plastic('#FF698F'));
  br.position.set(0, 9 * PLATE, -3);
  br.rotation.y = Math.PI / 2;
  mc.add(br);
  const flagM = banner('#FF698F', '#F8BB3D', 3.2);
  flagM.group.position.set(2.6, 2.1, -4.8);
  mc.add(flagM.group);
  const mcFloor = slab(16, 13, 2, '#E4CD9E');
  mcFloor.position.set(0, -2 * PLATE, -2.8);
  mc.add(mcFloor);
  mc.position.set(MCX, mb, WZ + 0.4);
  scene.add(mc);
  const turret = new Group();
  turret.add(slab(8, 8, 22, '#ffffff'));
  turret.add(mesh(new BoxGeometry(0.4, 0.6, 0.06), plastic('#3a3530'), 0, 2.6, 1.62));
  const tr = roof(3.4, 1.2, 3.4, '#ffffff', plastic('#FF698F'));
  tr.position.y = 22 * PLATE;
  turret.add(tr);
  turret.position.set(-26, H(-26, WZ), WZ - 0.2);
  scene.add(turret);
  // Workers: carriers with stones, masons at the head, a mortar mixer, the centurion.
  const pile = new Group();
  // Six blocks below, two laid on top: stacked, not intersecting.
  for (let i = 0; i < 6; i++) pile.add(mesh(blockGeo, plastic(i % 2 ? '#A0A5A9' : '#ffffff'), ((i % 3) - 1) * 0.82, 0.235, Math.floor(i / 3) * 1.22));
  for (let i = 0; i < 2; i++) pile.add(mesh(blockGeo, plastic(i ? '#ffffff' : '#A0A5A9'), (i - 0.5) * 0.82, 0.235 + 0.48, 0.61));
  // Fixed behind the work (it does not slide along with the build head).
  pile.position.set(2.5, Hmax(2.5, 5.2, 1.25, 1.25), 4.6); // far enough back that the lanes run steeply at the wall
  scene.add(pile);
  const masons = [0, 1].map((k) => {
    const f = legionary({ shield: false, crest: null, torso: k ? '#E4CD9E' : '#FF698F', legs: '#AA7D55' });
    f.right.add(mesh(new BoxGeometry(0.1, 0.1, 0.32), plastic('#6C6E68'), 0.07, -0.42, 0.14));
    scene.add(f.group);
    return f;
  });
  const carriers = [0, 1, 2].map((k) => {
    const f = legionary({ shield: false, crest: null, torso: ['#FF698F', '#A0A5A9', '#E4CD9E'][k], legs: '#AA7D55' });
    const st = mesh(blockGeo, plastic(k % 2 ? '#ffffff' : '#A0A5A9'), 0, 1.0, 0.42);
    st.scale.set(0.7, 0.7, 0.5);
    f.group.add(st);
    scene.add(f.group);
    return { f, st, ph: k * 2.0 };
  });
  const mixer = legionary({ shield: false, crest: null, torso: '#A0BCAC', legs: '#AA7D55' });
  const tub = mesh(new CylinderGeometry(0.5, 0.42, 0.5, 14), plastic('#7a4a28'), 0, 0.25, 0);
  tub.add(mesh(new CylinderGeometry(0.44, 0.44, 0.04, 14), plastic('#ffffff'), 0, 0.22, 0));
  scene.add(tub, mixer.group);
  mixer.right.add(mesh(new CylinderGeometry(0.03, 0.03, 1.2, 6), plastic('#7a4a28'), 0.07, -0.6, 0.2));
  const centurion = legionary({ crest: 'cross', shield: false });
  centurion.right.add(mesh(new CylinderGeometry(0.03, 0.03, 0.9, 6), plastic('#5c3a21'), 0.07, -0.5, 0.1));
  centurion.group.add(mesh(new BoxGeometry(0.5, 0.75, 0.05), plastic('#FF698F'), 0, 0.78, -0.16));
  scene.add(centurion.group);
  const sentries = [-17, -30].map((x) => {
    const f = legionary({ shield: '#FF698F', spear: true, crest: 'long' });
    f.group.position.set(x, H(x, WZ) + COURSES * 0.48, WZ + 0.2);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  // Sheep on the hills.
  const sheep = Array.from({ length: 7 }, (_, k) => {
    const s = beast({ w: 0.5, h: 0.42, l: 0.75, legH: 0.3, legW: 0.1, color: '#ffffff', legColor: '#3a3530' });
    s.group.add(mesh(new BoxGeometry(0.26, 0.26, 0.28), plastic('#3a3530'), 0, 0.68, 0.46));
    // East of the cart's road and north of the patrol's line.
    const x = 14.5 + k * 2.6 + rnd(k) * 1.2;
    const z = 9.4 + rnd(k + 3) * 3.4;
    s.group.position.set(x, Hmax(x, z, 0.4), z);
    s.group.rotation.y = 2.4 + rnd(k * 7) * 0.9;
    scene.add(s.group);
    return s;
  });
  for (let k = 0; k < 8; k++) {
    const x = -34 + k * 9 + rnd(k) * 3;
    const z = -14 - rnd(k + 4) * 14;
    const tr2 = tree(0.9 + rnd(k) * 0.4);
    tr2.position.set(x, H(x, z), z);
    scene.add(tr2);
  }
  const dust = smoke(200, '#E4CD9E', 0.9);
  scene.add(dust.points);
  // The work camp to the south: leather tents, a cooking fire, a stack of timber, the cohort's standard.
  for (const [x, z] of [[-15, 2.6], [-13, 3.2], [-11, 2.6], [-14, 5.6]]) {
    const tn = tent('#AA7D55');
    tn.position.set(x, Hmax(x, z, 0.75, 0.9), z);
    tn.rotation.y = Math.PI;
    tn.scale.setScalar(0.8);
    scene.add(tn);
  }
  const fireH = campfire();
  fireH.group.position.set(-12.2, H(-12.2, 5.8), 5.8);
  scene.add(fireH.group);
  const potH = mesh(new CylinderGeometry(0.26, 0.2, 0.3, 12), plastic('#6C6E68'), -11.5, H(-11.5, 6.1) + 0.15, 6.1);
  scene.add(potH);
  const cookH = legionary({ shield: false, crest: null, torso: '#E4CD9E', legs: '#AA7D55' });
  cookH.group.position.set(-10.9, H(-10.9, 6.1), 6.1);
  cookH.group.rotation.y = -Math.PI / 2;
  cookH.right.add(mesh(new CylinderGeometry(0.025, 0.025, 0.9, 6), plastic('#7a4a28'), 0.07, -0.5, 0.25).rotateX(0.9));
  scene.add(cookH.group);
  const campSmokeH = smoke(60, '#ffffff', 1.0);
  scene.add(campSmokeH.points);
  const timber = new Group();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) timber.add(mesh(new CylinderGeometry(0.14, 0.14, 2.2, 8).rotateZ(Math.PI / 2), plastic(j % 2 ? '#7a4a28' : '#AA7D55'), 0, 0.14 + i * 0.25, j * 0.3 - 0.3 + i * 0.15));
  timber.position.set(-8.8, Hmax(-8.8, 4.9, 1.1, 0.4), 4.8);
  scene.add(timber);
  const cohortStd = vexillum('#FF698F');
  cohortStd.position.set(-9.6, H(-9.6, 2.4), 2.4);
  scene.add(cohortStd);
  // An ox cart hauling stone from the quarry to the pile.
  const cartH = new Group();
  const oxH = ox('#ffffff');
  oxH.group.position.z = 2.2;
  cartH.add(oxH.group);
  const bedH = slab(4, 6, 1, '#7a4a28');
  bedH.position.y = 0.7;
  cartH.add(bedH);
  const wheelsH = [-1, 1].map((s) => {
    const w = mesh(new CylinderGeometry(0.55, 0.55, 0.14, 16), plastic('#5c3a21'), s * 0.92, 0.6, 0);
    w.rotation.z = Math.PI / 2;
    cartH.add(w);
    return w;
  });
  for (let i = 0; i < 4; i++) cartH.add(mesh(blockGeo, plastic(i % 2 ? '#ffffff' : '#A0A5A9'), -0.4 + (i % 2) * 0.8, 1.1, -0.6 + Math.floor(i / 2) * 1.2));
  const drover = legionary({ shield: false, crest: null, torso: '#A0BCAC', legs: '#AA7D55' });
  drover.right.add(mesh(new CylinderGeometry(0.025, 0.025, 1.2, 6), plastic('#7a4a28'), 0.07, -0.4, 0.25).rotateX(0.6));
  scene.add(cartH, drover.group);
  // A cavalry patrol riding the line, and Britons watching the wall rise from the north.
  const patrol = [0, 1].map((k) => {
    const h = horse(k ? '#AA7D55' : '#6C6E68', '#3a3530');
    const r = legionary({ shield: '#6074A1', spear: true, crest: 'long', legs: '#AA7D55' });
    mount(r, h.group, h.top, '#AA7D55');
    scene.add(h.group);
    return { h, r };
  });
  const britons = [[3.2, -9.2, '#6074A1'], [4.6, -9.8, '#4b8a3c'], [5.8, -9.0, '#FF698F']].map(([x, z, c], k) => {
    const f = figure(c as string, k === 1 ? '#F2CD37' : '#AA7D55', '#AA7D55');
    f.group.add(mesh(new BoxGeometry(0.5, 0.7, 0.05), plastic(k % 2 ? '#FF698F' : '#4b8a3c'), 0, 0.8, -0.16));
    if (k !== 1) f.right.add(mesh(new CylinderGeometry(0.025, 0.025, 1.8, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06));
    const xx = x as number;
    const zz = z as number;
    f.group.position.set(xx, H(xx, zz), zz);
    scene.add(f.group);
    return f;
  });
  const bDog = dog('#3a3530');
  bDog.group.position.set(4.0, H(4.0, -8.4), -8.4);
  scene.add(bDog.group);
  const shepH = figure('#AA7D55', '#E4CD9E', '#5c3a21');
  shepH.right.add(mesh(new CylinderGeometry(0.03, 0.03, 1.8, 6), plastic('#7a4a28'), 0.07, -0.1, 0.06));
  shepH.group.position.set(15.0, H(15.0, 13.9), 13.9);
  scene.add(shepH.group);
  // A signal brazier burning on the milecastle wall.
  const beacon = brazier();
  beacon.group.position.set(MCX - 2.6, mb + 13 * PLATE, WZ + 0.4 - 5.2);
  scene.add(beacon.group);
  const cam = camera(aspect);
  let lastCount = 0;
  return {
    scene,
    camera: cam,
    duration: 7.5,
    update(t, dt) {
      const hx = headX(t);
      // Everything left of the head is finished; at the head, courses go up one by one.
      const full = segAt(hx);
      const frac = Math.max(0, (hx + 46) / 0.8 - full);
      const extra = Math.floor(frac * COURSES * 3);
      const count = Math.min(segs.length * COURSES, full * COURSES + Math.min(COURSES, extra));
      blocks.count = count;
      merlons.count = full;
      if (count > lastCount && t > 0.1) {
        const last = segs[Math.min(segs.length - 1, Math.floor((count - 1) / COURSES))];
        dust.emit(new Vector3(last.x, last.base + ((count - 1) % COURSES) * 0.48 + 0.4, WZ + 0.6), 2, new Vector3(0, 0.6, 0.3), 0.4);
      }
      lastCount = count;
      dust.update(dt, 1.6);
      const hb = H(hx, WZ + 1.6);
      masons.forEach((f, k) => {
        f.group.position.set(hx - 0.6 + k * 1.4, H(hx - 0.6 + k * 1.4, WZ + 1.3), WZ + 1.3);
        f.group.rotation.y = Math.PI;
        f.right.rotation.x = -1.8 + Math.abs(Math.sin(t * 6 + k * 1.3)) * 0.9;
        f.left.rotation.x = -1.2;
        // Side-stepping along the wall as the head advances: legs swing out and in.
        const side = Math.sin(t * 10 + k) * 0.22 * Math.min(1, (headX(t + 0.05) - hx) * 20 * 0.4);
        f.group.children[0].rotation.z = side;
        f.group.children[1].rotation.z = -side;
      });
      // Each carrier has his own lane from the pile's north face to his own place beside the
      // masons (pick-up order = drop order, so lanes never cross), the last stretch straight at
      // the wall so his stone never swings into a mason; he faces the way he walks.
      carriers.forEach(({ f, st, ph }, k) => {
        const u = 0.5 - 0.5 * Math.cos(t * 0.8 + ph);
        const toWall = Math.sin(t * 0.8 + ph) > 0;
        const ax = 1.4 + k * 1.1;
        const az = 3.55;
        const bx = hx + [-1.3, 0.1, 1.5][k];
        const bz = WZ + 2.9;
        const cz2 = WZ + 1.8;
        const l1 = Math.hypot(bx - ax, bz - az);
        const l2 = bz - cz2;
        const d = u * (l1 + l2);
        const leg1 = d < l1;
        const x = leg1 ? lerp(ax, bx, d / l1) : bx;
        const z = leg1 ? lerp(az, bz, d / l1) : bz - (d - l1);
        f.group.position.set(x, H(x, z), z);
        const hd = leg1 ? Math.atan2(bx - ax, bz - az) : Math.PI;
        f.group.rotation.y = toWall ? hd : hd + Math.PI;
        walk(f, t, 12, 0.45 * Math.min(1, Math.abs(Math.sin(t * 0.8 + ph)) * 3), ph);
        f.left.rotation.x = f.right.rotation.x = toWall ? -1.4 : f.left.rotation.x;
        st.visible = toWall;
      });
      tub.position.set(-3.4, Hmax(-3.4, WZ + 3, 0.5), WZ + 3);
      mixer.group.position.set(-3.4, H(-3.4, WZ + 3.75), WZ + 3.75);
      mixer.group.rotation.y = Math.PI;
      mixer.right.rotation.x = -1.0 + Math.sin(t * 4) * 0.4;
      mixer.right.rotation.z = Math.cos(t * 4) * 0.3;
      centurion.group.position.set(5.6, H(5.6, WZ + 6.4), WZ + 6.4);
      centurion.group.rotation.y = Math.PI + 0.5 * Math.sin(t * 0.5);
      centurion.right.rotation.x = -1.5 + Math.sin(t * 1.6) * 0.25;
      sentries.forEach((f, k) => (f.group.rotation.y = Math.PI + Math.sin(t * 0.7 + k) * 0.4));
      sheep.forEach((s, k) => (s.group.children[s.group.children.length - 1].rotation.x = 0.3 + Math.sin(t * 2 + k) * 0.25));
      flagM.cloth.rotation.y = Math.sin(t * 2) * 0.25;
      void hb;
      fireH.flicker(t);
      if (Math.random() < 0.25) campSmokeH.emit(new Vector3(-12.2, H(-12.2, 5.8) + 0.8, 5.8), 1, new Vector3(0.2, 0.9, 0), 0.2);
      campSmokeH.update(dt, 3.5);
      cookH.right.rotation.x = -0.9 + Math.sin(t * 3) * 0.15;
      cookH.right.rotation.z = Math.cos(t * 3) * 0.25;
      cohortStd.rotation.z = Math.sin(t * 1.5) * 0.03;
      // The cart comes up to the pile, halts, and the drover waves the carriers over.
      const cu = smooth(0, 5.5, t);
      const cv = Math.min(1, 6 * Math.min(1, t / 5.5) * (1 - Math.min(1, t / 5.5)) + 0.1);
      const cx0 = 11.8;
      const cz = lerp(11, WZ + 5.6, cu);
      cartH.position.set(cx0, Math.max(Hmax(cx0, cz, 1.0, 1.2), Hmax(cx0, cz - 2.2, 0.4, 1.0)), cz);
      cartH.rotation.y = Math.PI;
      if (cu < 1) trot(oxH.legs, t, 10, 0.4 * cv);
      for (const w of wheelsH) w.rotation.x = -cz / 0.55; // heading -z: rolling forward
      drover.group.position.set(cx0 + 1.3, H(cx0 + 1.3, cz - 1.6), cz - 1.6);
      drover.group.rotation.y = cu < 1 ? Math.PI : -Math.PI / 2;
      if (cu < 1) walk(drover, t, 9, 0.45 * cv);
      else wave(drover, t, 0, smooth(4.5, 5.0, t) - smooth(6.5, 7.0, t));
      patrol.forEach(({ h }, k) => {
        // Timed to cross the cart's road (x = 11.8) only after the cart has gone by.
        const x = 28 - 3.4 * t - k * 2.2;
        const z = 7.0 + k * 0.8;
        h.group.position.set(x, Hmax(x, z, 0.8, 0.3), z);
        h.group.rotation.y = -Math.PI / 2;
        trot(h.legs, t, 15, 0.45);
      });
      britons.forEach((f, k) => {
        idle(f, 0.1 * k, t, k, 0.4);
        if (k === 1) f.right.rotation.x = -1.6 * (smooth(2.5, 3.0, t) - smooth(5.0, 5.5, t)); // pointing at the wall
      });
      bDog.tail.rotation.y = Math.sin(t * 12) * 0.5;
      bDog.head.rotation.y = Math.sin(t * 0.9) * 0.4;
      idle(shepH, Math.PI, t, 0, 0.4);
      beacon.flicker(t);
      const c = smooth(0, 7.5, t);
      cam.position.set(lerp(-8, 8, c), lerp(12, 11, c), lerp(22, 21, c));
      cam.lookAt(lerp(-6, 1, c), 2.4, WZ);
    },
  };
}

// ================================================================ 10. Hagia Sophia

/** 27 December 537: the great dome of Hagia Sophia closes over Constantinople in golden light. */
function hagiaSophia(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F8BB3D', 60, 240);
  const L = light(scene, '#ffe9c8', '#8a7a5a', 1.0, 1.8, [40, 30, 40], '#ffd9a0');
  scene.add(field(300, 300, '#E4CD9E'));
  const strait = pool(300, 30, '#36AEBF');
  strait.mesh.position.set(0, 0.04, -60);
  scene.add(strait.mesh);
  const wallC = '#E8D5C0';
  const bld = new Group();
  // The great square body, the buttress piers and the half-domes.
  const body = slab(40, 44, 38, wallC);
  bld.add(body);
  const roofY = 38 * PLATE;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pier = slab(8, 8, 52, wallC);
    pier.position.set(sx * 7.0, 0, sz * 6.2);
    bld.add(pier);
  }
  // Rows of arched windows round the body.
  const winGeo = archGeo(0.7, 1.2, 0.06, 0.5, 0.75);
  const winGlow = glow('#ffd27a');
  for (let row = 0; row < 2; row++) {
    for (let k = -6; k <= 6; k++) {
      bld.add(mesh(winGeo, plastic('#AA7D55'), k * 1.2, 1.2 + row * 2.3, 8.82));
      bld.add(mesh(new BoxGeometry(0.42, 0.7, 0.04), winGlow, k * 1.2, 1.4 + row * 2.3, 8.8));
    }
  }
  bld.add(mesh(archGeo(3.2, 3.4, 0.4, 2.0, 1.8), plastic('#ffffff'), 0, 0, 8.9));
  bld.add(mesh(new BoxGeometry(2.0, 2.6, 0.06), plastic('#AA7D55'), 0, 1.3, 8.82));
  // Half-domes front and back, stepped like the main dome.
  for (const sz of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * (Math.PI / 2);
      const r = 4.6 * Math.cos(a);
      const h = 4.6 * (Math.sin(((k + 1) / 5) * (Math.PI / 2)) - Math.sin(a));
      const hd = mesh(new CylinderGeometry(r, r, h, 32, 1, false, sz > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), plastic('#A0A5A9'), 0, roofY + 4.6 * Math.sin(a) + h / 2, sz * 4.4);
      bld.add(hd);
    }
  }
  // The drum, ringed with forty windows.
  const drumY = roofY + 1.6;
  bld.add(mesh(new CylinderGeometry(5.8, 5.8, 1.6, 40), plastic(wallC), 0, roofY + 0.8, 0));
  const drumWin = new MeshBasicMaterial({ color: '#ffd27a' });
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const w = mesh(new BoxGeometry(0.34, 0.8, 0.06), drumWin, 5.82 * Math.sin(a), roofY + 0.8, 5.82 * Math.cos(a));
    w.rotation.y = a;
    bld.add(w);
  }
  // The dome: eight stepped rings; the top four are lowered into place.
  const R = 5.6;
  const domeMat = plastic('#A0A5A9');
  const rings: { m: Mesh; y: number; at: number }[] = [];
  const NR = 8;
  for (let k = 0; k < NR; k++) {
    const a0 = (k / NR) * (Math.PI / 2);
    const a1 = ((k + 1) / NR) * (Math.PI / 2);
    const r = R * Math.cos(a0);
    const h = R * (Math.sin(a1) - Math.sin(a0));
    const y = drumY + R * Math.sin(a0) + h / 2;
    const ring = mesh(new CylinderGeometry(r, r, h, 40), domeMat, 0, y, 0) as Mesh;
    if (k >= NR - 2) ring.add(studsOn(Math.max(1, Math.round(r / 0.6)), Math.max(1, Math.round(r / 0.6)), h / 2, domeMat));
    bld.add(ring);
    rings.push({ m: ring, y, at: k < 4 ? -1 : 0.8 + (k - 4) * 1.05 });
  }
  const domeTop = drumY + R;
  const cross = new Group();
  const au = gold();
  cross.add(mesh(new SphereGeometry(0.3, 12, 8), au, 0, 0.3, 0), mesh(new BoxGeometry(0.12, 1.0, 0.12), au, 0, 1.0, 0), mesh(new BoxGeometry(0.6, 0.12, 0.12), au, 0, 1.15, 0));
  cross.position.y = domeTop;
  bld.add(cross);
  // Scaffolding round the drum: posts and plank rings.
  const wood = plastic('#AA7D55');
  // None where the half-domes (|x| < 4.6, |z| > 4.4) would swallow them.
  const inHalfDome = (x: number, z: number) => Math.abs(x) < 4.8 && Math.abs(z) > 4.2;
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    if (!inHalfDome(6.5 * Math.sin(a), 6.5 * Math.cos(a))) bld.add(mesh(new CylinderGeometry(0.06, 0.06, 6, 6), wood, 6.5 * Math.sin(a), roofY + 3, 6.5 * Math.cos(a)));
    const pa = a + 0.2;
    const px = 6.4 * Math.sin(pa);
    const pz = 6.4 * Math.cos(pa);
    const tx = Math.cos(pa) * 1.3;
    const tz = -Math.sin(pa) * 1.3;
    if (inHalfDome(px, pz) || inHalfDome(px + tx, pz + tz) || inHalfDome(px - tx, pz - tz)) continue;
    for (const y of [2.2, 4.4]) {
      const plank = mesh(new BoxGeometry(2.6, 0.1, 0.5), wood, px, roofY + y, pz);
      plank.rotation.y = pa + Math.PI / 2;
      bld.add(plank);
    }
  }
  const masons = [1.25, 1.85, 4.45, 5.0].map((a, k) => { // on the planks at the sides, clear of the posts
    const f = figure(['#36AEBF', '#FF698F', '#F8BB3D', '#ffffff'][k], '#AA7D55', '#AA7D55');
    f.group.position.set(6.4 * Math.sin(a), roofY + (k % 2 ? 4.45 : 2.25), 6.4 * Math.cos(a));
    f.group.rotation.y = a + Math.PI;
    f.right.add(mesh(new BoxGeometry(0.1, 0.1, 0.3), plastic('#6C6E68'), 0.07, -0.42, 0.12));
    bld.add(f.group);
    return f;
  });
  // Two treadwheel cranes on the piers, lowering each ring.
  const cranes = [-1, 1].map((s) => {
    const g = new Group();
    g.add(mesh(new BoxGeometry(0.25, 9, 0.25), wood, 0, 4.5, 0));
    const jib = mesh(new BoxGeometry(0.2, 0.2, 5.6), wood, 0, 6, 0);
    jib.position.set(-s * 2.4, 8.8, 0);
    jib.rotation.y = Math.PI / 2;
    jib.rotation.x = 0.0;
    g.add(jib);
    g.add(mesh(new BoxGeometry(0.15, 0.15, 3.0), wood, -s * 1.1, 7.8, 0).rotateY(Math.PI / 2).rotateX(s * 0.7));
    // Two rims with their spokes either side of the walker, joined by treads; he walks between them.
    const wheel = new Group();
    wheel.position.set(s * 0.8, 1.2, 0);
    for (const side of [-0.42, 0.42]) {
      wheel.add(mesh(new TorusGeometry(1.1, 0.08, 6, 20), wood, 0, 0, side));
      for (let k = 0; k < 4; k++) wheel.add(mesh(new BoxGeometry(0.08, 2.2, 0.08), wood, 0, 0, side).rotateZ((k * Math.PI) / 4));
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      wheel.add(mesh(new BoxGeometry(0.08, 0.08, 0.84), wood, 1.1 * Math.cos(a), 1.1 * Math.sin(a), 0));
    }
    wheel.rotation.y = Math.PI / 2;
    g.add(wheel);
    const walker = figure('#A0BCAC', '#AA7D55', '#AA7D55');
    walker.group.position.set(s * 0.8, 1.2 - 1.1 + 0.04, 0); // on the bottom tread
    walker.group.rotation.y = s > 0 ? 0 : Math.PI; // facing along the rim, which runs back under him
    g.add(walker.group);
    g.position.set(s * 7.0, 52 * PLATE, -6.2 + 0.2);
    bld.add(g);
    return { g, wheel, walker, tip: new Vector3(s * 7.0 - s * 5.0, 52 * PLATE + 8.8, -6.0) };
  });
  scene.add(bld);
  const lines = ropes(4);
  scene.add(lines.lines);
  // Justinian, the architects, guards and the crowd in the square.
  const just = figure('#9a5aaa', null, '#9a5aaa');
  just.group.add(mesh(new CylinderGeometry(0.18, 0.18, 0.12, 14), au, 0, 1.56), mesh(new SphereGeometry(0.05, 8, 6), plastic('#FF698F'), 0, 1.62, 0.17));
  drape(just, '#F8BB3D');
  const dais = slab(6, 6, 3, '#ffffff');
  dais.position.set(7, 0, 16);
  scene.add(dais);
  just.group.position.set(7, 3 * PLATE, 16);
  just.group.rotation.y = Math.PI + 0.4;
  scene.add(just.group);
  const archi = [0, 1].map((k) => {
    const f = figure('#ffffff', null, k ? '#6074A1' : '#AA7D55');
    drape(f, k ? '#36AEBF' : '#FF698F');
    if (k === 0) f.right.add(mesh(new BoxGeometry(0.5, 0.04, 0.4), plastic('#E8D5C0'), 0.07, -0.42, 0.2));
    f.group.position.set(5.2 + k * 0.1, 0, 15.0 + k * 1.3);
    f.group.rotation.y = Math.PI + 0.6;
    scene.add(f.group);
    return f;
  });
  for (const dx of [-1.6, 1.6]) {
    const g = legionary({ shield: '#F8BB3D', spear: true, crest: 'long', torso: '#F8BB3D', legs: '#ffffff' });
    g.group.position.set(7 + dx, 0, 17.7);
    g.group.rotation.y = Math.PI;
    scene.add(g.group);
  }
  const spots: { x: number; y: number; z: number; ry: number }[] = [];
  for (let k = 0; k < 90; k++) {
    const x = -12 + (k % 15) * 1.0 + rnd(k) * 0.5;
    const z = 13 + Math.floor(k / 15) * 1.0 + rnd(k + 3) * 0.4;
    spots.push({ x, y: 0, z, ry: Math.PI + Math.atan2(x, 14) * 0.6 });
  }
  const people = crowd(spots, ['#ffffff', '#FF698F', '#36AEBF', '#F8BB3D', '#9a5aaa', '#A0BCAC', '#E4ADC8']);
  scene.add(people.group);
  // The porphyry Column of Constantine on its plinth, gilded statue atop.
  const colC = new Group();
  colC.add(slab(6, 6, 6, '#ffffff'));
  for (let k = 0; k < 7; k++) {
    colC.add(mesh(new CylinderGeometry(0.75, 0.75, 1.3, 18), plastic('#9a5aaa'), 0, 6 * PLATE + 0.65 + k * 1.4, 0));
    colC.add(mesh(new TorusGeometry(0.76, 0.08, 6, 18), gold(), 0, 6 * PLATE + 1.35 + k * 1.4, 0).rotateX(Math.PI / 2));
  }
  const capY = 6 * PLATE + 7 * 1.4;
  colC.add(mesh(new BoxGeometry(1.8, 0.3, 1.8), plastic('#ffffff'), 0, capY + 0.15, 0));
  const emp = figure('#F8BB3D', null, '#F8BB3D');
  const au2 = gold();
  emp.group.traverse((o) => {
    if ((o as Mesh).isMesh) (o as Mesh).material = au2;
  });
  emp.group.position.y = capY + 0.3;
  emp.group.scale.setScalar(1.4);
  emp.right.rotation.x = -2.4;
  colC.add(emp.group);
  colC.position.set(-17, 0, 3);
  noShadow(colC);
  scene.add(colC);
  // Cypresses round the square.
  for (const [x, z] of [[-22, -4], [-20, 8], [19, -6], [22, 7.5], [-24, 14], [24, 13]]) {
    const cy = cypress(1.4);
    cy.position.set(x, 0, z);
    scene.add(cy);
  }
  // Ships coming and going on the Bosporus.
  const boatsH = [-38, -12, 22, 44].map((x, k) => {
    const g = new Group();
    g.add(slab(9, 3, 3, k % 2 ? '#AA7D55' : '#7a4a28', false));
    g.add(mesh(new CylinderGeometry(0.06, 0.06, 3.4, 8), plastic('#5c3a21'), 0, 2.0, 0));
    g.add(mesh(new BoxGeometry(1.8, 2.0, 0.05), plastic(k % 2 ? '#ffffff' : '#FF698F'), 0.2, 2.4, 0).rotateY(0.2));
    g.position.set(x, -0.1, -50 + (k % 2) * 6);
    noShadow(g);
    scene.add(g);
    return { g, x0: x, dir: k % 2 ? -1 : 1 };
  });
  // The patriarch and his clergy process to the doors, a censer swinging.
  const clergy = [0, 1, 2, 3, 4].map((k) => {
    const f = figure(k === 0 ? '#F8BB3D' : '#ffffff', k === 0 ? '#F8BB3D' : '#2b2620', k === 0 ? '#F8BB3D' : '#2b2620');
    if (k === 0) f.group.children[f.group.children.length - 1].scale.y = 2.4;
    if (k === 1) {
      const cr = new Group();
      cr.add(mesh(new CylinderGeometry(0.03, 0.03, 2.4, 6), au, 0, 0.8, 0), mesh(new BoxGeometry(0.5, 0.08, 0.08), au, 0, 1.8, 0));
      cr.position.set(0.07, -0.4, 0.06);
      cr.rotation.x = 0.6; // held upright while the arm is forward (-0.6)
      f.right.add(cr);
    }
    if (k === 2) {
      const ch = new Group();
      ch.add(mesh(new CylinderGeometry(0.008, 0.008, 0.6, 4), au, 0, -0.3, 0), mesh(new SphereGeometry(0.1, 8, 6), au, 0, -0.62, 0));
      ch.position.set(0.07, -0.38, 0.06);
      f.right.add(ch);
      f.group.userData.censer = ch;
    }
    scene.add(f.group);
    return f;
  });
  const censerSmoke = smoke(80, '#ffffff', 0.7);
  scene.add(censerSmoke.points);
  // Stone arriving by ox cart; stalls and pigeons in the square.
  const cartS = new Group();
  const oxS = ox('#E4CD9E');
  oxS.group.position.z = 2.2;
  cartS.add(oxS.group);
  const bedS = slab(4, 6, 1, '#7a4a28');
  bedS.position.y = 0.7;
  cartS.add(bedS);
  const wheelsS = [-1, 1].map((s) => {
    const w = mesh(new CylinderGeometry(0.55, 0.55, 0.14, 16), plastic('#5c3a21'), s * 0.92, 0.6, 0);
    w.rotation.z = Math.PI / 2;
    w.add(mesh(new BoxGeometry(0.9, 0.18, 0.1), plastic('#AA7D55'))); // a spoke across the face, so the roll shows
    cartS.add(w);
    return w;
  });
  for (let i = 0; i < 4; i++) cartS.add(mesh(new BoxGeometry(0.7, 0.4, 0.9), plastic(i % 2 ? '#ffffff' : '#E8D5C0'), -0.4 + (i % 2) * 0.8, 1.05, -0.6 + Math.floor(i / 2) * 1.1));
  cartS.rotation.y = -Math.PI / 2;
  scene.add(cartS);
  const carter = figure('#A0BCAC', '#AA7D55', '#AA7D55');
  scene.add(carter.group);
  for (const [x, z, c] of [[13, 10.5, '#FF698F'], [16.4, 9.5, '#36AEBF']] as [number, number, string][]) {
    const s = stall(c);
    s.position.set(x, 0, z);
    s.rotation.y = -0.4;
    const seller = figure('#F8BB3D', '#ffffff', '#AA7D55');
    seller.group.position.set(0, 0, -0.9);
    s.add(seller.group);
    scene.add(s);
  }
  const pigeons = Array.from({ length: 7 }, (_, k) => {
    const h = hen(k % 3 ? '#A0A5A9' : '#ffffff', '');
    h.group.position.set(-6 + rnd(k + 500) * 10, 0, 11.4 + rnd(k + 510) * 1.0); // between the clergy's path and the crowd
    h.group.rotation.y = rnd(k + 520) * 6;
    scene.add(h.group);
    return h;
  });
  const glints = spray(600, '#F8BB3D', 0.3);
  scene.add(glints.points);
  const sunDisc = mesh(new SphereGeometry(4, 16, 12), new MeshBasicMaterial({ color: '#fff2c8', fog: false }), 60, 26, -140);
  scene.add(sunDisc);
  const cam = camera(aspect);
  let done = false;
  const v = new Vector3();
  return {
    scene,
    camera: cam,
    duration: 8,
    exposure: () => 1.0 + 0.25 * smooth(4.6, 5.6, cam.userData.t ?? 0),
    update(t, dt) {
      cam.userData.t = t;
      strait.map.offset.x += dt * 0.1;
      let lowering: { m: Mesh; y: number; at: number } | null = null;
      for (const r of rings) {
        if (r.at < 0) continue;
        const u = smooth(r.at, r.at + 0.9, t);
        r.m.visible = t > r.at - 0.5;
        r.m.position.y = r.y + (1 - u) * 3.5;
        if (r.m.visible && u < 1) lowering = r;
      }
      const capAt = rings[NR - 1].at + 0.9;
      cross.visible = t > capAt;
      cross.scale.setScalar(Math.max(0.001, smooth(capAt, capAt + 0.4, t)));
      for (const [k, c] of cranes.entries()) {
        c.wheel.rotation.z += (lowering ? 1.5 : 0.2) * dt * (k ? 1 : -1);
        walk(c.walker, t, lowering ? 10 : 2, 0.45);
        const hook = lowering ? new Vector3((k ? 1 : -1) * 1.0, lowering.m.position.y + 0.5, 0) : new Vector3((k ? 1 : -1) * 2, domeTop + 2.5, -1);
        lines.set(k, c.tip, hook);
        lines.set(k + 2, c.tip, c.tip.clone().setY(c.tip.y - 0.01));
      }
      masons.forEach((f, k) => (f.right.rotation.x = -1.6 + Math.abs(Math.sin(t * 6 + k)) * 0.8));
      if (t > capAt && !done) {
        done = true;
        glints.burst(v.set(0, domeTop + 0.6, 0), 260, 7);
      }
      if (t > capAt && Math.random() < 0.5) glints.burst(v.set((Math.random() - 0.5) * 10, drumY + Math.random() * 4, (Math.random() - 0.5) * 10), 3, 1.2);
      glints.update(dt, roofY);
      // Golden light swells as the dome closes.
      const gl = smooth(capAt - 0.4, capAt + 1.2, t);
      L.sun.intensity = 1.8 + 1.0 * gl;
      L.hemi.intensity = 1.0 + 0.3 * gl;
      drumWin.color.set('#ffd27a').lerp(new Color('#ffffff'), gl * 0.6);
      just.left.rotation.x = just.right.rotation.x = -2.6 * smooth(capAt, capAt + 0.6, t);
      archi.forEach((f, k) => (f.right.rotation.x = -(k ? 2.4 : 1.2) * smooth(capAt + 0.2, capAt + 0.8, t) - (k ? 0 : 0.6)));
      people.update(t, 0.15 + 0.85 * smooth(capAt, capAt + 0.6, t));
      // A slow, steady procession to the doors.
      const pu = Math.min(1, t / 6.0);
      clergy.forEach((f, k) => {
        const x = lerp(-10, -1.2, pu) - k * 1.3;
        f.group.position.set(x, 0, 10.6 - (k % 2) * 0.3);
        f.group.rotation.y = pu < 1 ? Math.PI / 2 : lerp(Math.PI / 2, Math.PI, smooth(6.0, 6.6, t));
        if (pu < 1) walk(f, t, 10, 0.4, k);
        if (k === 0) f.right.rotation.x = -1.6 * smooth(capAt, capAt + 0.5, t); // a blessing as the cross goes up
        if (k === 1) f.right.rotation.x = -0.6;
        if (k === 2) {
          f.right.rotation.x = -0.7 + Math.sin(t * 4) * 0.5;
          if (Math.random() < 0.35) censerSmoke.emit((f.group.userData.censer as Group).getWorldPosition(v), 1, new Vector3(0, 0.6, 0), 0.1);
        }
      });
      censerSmoke.update(dt, 2.5);
      // At an ox's pace; the carter walks clear of the near wheel.
      const cu = smooth(0, 6.5, t);
      const cs = Math.min(1, t / 6.5);
      const cv = Math.min(1, 6 * cs * (1 - cs) + 0.1);
      const cxS = lerp(21, 13.5, cu);
      cartS.position.set(cxS, 0, 4.5);
      for (const w of wheelsS) w.rotation.x = (21 - cxS) / 0.55;
      if (cu < 1) trot(oxS.legs, t, 10, 0.4 * cv);
      carter.group.position.set(cxS - 0.6, 0, 3.15); // on the side away from the cypresses
      carter.group.rotation.y = -Math.PI / 2;
      if (cu < 1) walk(carter, t, 10, 0.45 * cv);
      else carter.right.rotation.x = -2.4 * smooth(capAt, capAt + 0.5, t);
      pigeons.forEach((h, k) => peck(h, t, k));
      for (const b of boatsH) {
        b.g.position.x = b.x0 + b.dir * t * 1.2;
        b.g.rotation.z = Math.sin(t * 1.2 + b.x0) * 0.03;
      }
      const c = smooth(0, 8, t);
      cam.position.set(lerp(-12, 14, c), lerp(8, 11, c), lerp(42, 40, c));
      cam.lookAt(lerp(0, 1, c), lerp(7.5, 7.5, c), 4);
    },
  };
}

// ================================================================ 11. the fall of Constantinople

/** Spring 1453: Mehmed's great cannon against the Theodosian walls; ships hauled overland into the Golden Horn. */
function fallOfConstantinople(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#E8D5C0', 60, 240);
  light(scene, '#eaf2ff', '#7a6a4a', 1.0, 2.1, [30, 45, 40]);
  scene.add(field(300, 300, '#A0BCAC'));
  const camp = field(80, 30, '#E4CD9E');
  camp.position.set(0, 0.02, 12);
  scene.add(camp);
  // The Golden Horn on the left, the moat before the walls.
  const horn = pool(60, 80, '#36AEBF');
  horn.mesh.position.set(-56, 0.05, -10);
  scene.add(horn.mesh);
  const moat = pool(52, 2.4, '#36AEBF');
  moat.mesh.position.set(0, 0.04, -1.8);
  scene.add(moat.mesh);
  const wallC = '#E4CD9E';
  const stripe = '#FF698F';
  // Outer wall (lower) and inner wall (taller), with towers - and bands of red brick.
  const merlonGeo = new BoxGeometry(0.4, 0.42, 0.5);
  const merlonMat = plastic(wallC);
  const loose: Mesh[] = [];
  const wallLine = (z: number, h: number, thick: number, towerEvery: number, towerH: number, towerW: number) => {
    const w = slab(130, Math.round(thick / STUD), Math.round(h / PLATE), wallC, false);
    w.position.set(0, 0, z);
    scene.add(w);
    scene.add(mesh(new BoxGeometry(52, 0.16, thick + 0.02), plastic(stripe), 0, h * 0.55, z));
    const mer = new InstancedMesh(merlonGeo, merlonMat, 130);
    let n = 0;
    const m = new Matrix4();
    for (let x = -25.8; x <= 25.8; x += 0.8) {
      if (Math.abs((x + 26) % towerEvery) < 0.4 || Math.abs((x + 26) % towerEvery - towerEvery) < 0.4) continue;
      // Merlons above the great cannon's target are separate, so they can fall.
      if (z > -5 && x > 1.4 && x < 3.8) {
        const lm = mesh(merlonGeo, merlonMat, x, h + 0.21, z + thick / 2 - 0.25) as Mesh;
        lm.userData.v = new Vector3();
        scene.add(lm);
        loose.push(lm);
        continue;
      }
      mer.setMatrixAt(n++, m.makeTranslation(x, h + 0.21, z + thick / 2 - 0.25));
    }
    mer.count = n;
    mer.castShadow = true;
    scene.add(mer);
    for (let x = -26; x <= 26; x += towerEvery) {
      const tw = new Group();
      tw.add(slab(Math.round(towerW / STUD), Math.round(towerW / STUD), Math.round(towerH / PLATE), wallC, false));
      tw.add(mesh(new BoxGeometry(towerW + 0.02, 0.16, towerW + 0.02), plastic(stripe), 0, towerH * 0.4, 0));
      tw.add(mesh(new BoxGeometry(towerW + 0.02, 0.16, towerW + 0.02), plastic(stripe), 0, towerH * 0.7, 0));
      for (const y of [towerH * 0.55, towerH * 0.82]) tw.add(mesh(archGeo(0.5, 0.8, 0.05, 0.3, 0.45), plastic('#3a3530'), 0, y - 0.3, towerW / 2 + 0.03));
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        tw.add(mesh(merlonGeo, merlonMat, -towerW / 2 + 0.3 + i * ((towerW - 0.6) / 3), towerH + 0.21, s * (towerW / 2 - 0.25)));
      }
      tw.position.set(x, 0, z);
      scene.add(tw);
    }
  };
  wallLine(-4.4, 2.2, 1.0, 6.5, 3.4, 2.0);
  wallLine(-9, 4.4, 1.6, 6.5, 6.6, 3.2);
  // Byzantine banners on the inner towers.
  const flags: Group[] = [];
  for (const x of [-19.5, -6.5, 6.5, 19.5]) {
    const b = banner('#9a5aaa', '#F8BB3D', 2.4);
    b.group.position.set(x, Math.round(6.6 / PLATE) * PLATE, -9); // standing on the tower roof
    scene.add(b.group);
    flags.push(b.cloth);
  }
  // The city behind: tiled roofs and domes.
  const tiles = plastic('#FF698F');
  for (let k = 0; k < 30; k++) {
    const x = -24 + (k % 10) * 5 + rnd(k) * 2;
    const z = -14 - Math.floor(k / 10) * 5 - rnd(k + 3) * 2;
    const h = new Group();
    h.add(mesh(new BoxGeometry(2.6, 2.4, 2.4), plastic(k % 3 ? '#ffffff' : '#E8D5C0'), 0, 1.2, 0));
    const r = roof(2.8, 0.9, 2.6, '#ffffff', tiles);
    r.position.y = 2.4;
    h.add(r);
    h.position.set(x, 0, z);
    scene.add(h);
  }
  const hs = new Group();
  hs.add(slab(16, 16, 20, '#E8D5C0'));
  hs.add(mesh(new SphereGeometry(2.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0A5A9'), 0, 20 * PLATE, 0));
  hs.add(mesh(new CylinderGeometry(2.9, 2.9, 0.6, 24), plastic('#E8D5C0'), 0, 20 * PLATE, 0));
  hs.position.set(8, 0, -30);
  scene.add(hs);
  // The Ottoman camp: tents and banners.
  for (let k = 0; k < 12; k++) {
    const x = 4 + (k % 6) * 4.6 + rnd(k) * 1.5;
    const z = 15 + Math.floor(k / 6) * 4 + rnd(k + 2);
    if (x < -10 && z < 18) continue;
    const tnt = new Group();
    tnt.add(mesh(new CylinderGeometry(1.2, 1.2, 1.0, 12), plastic(k % 2 ? '#ffffff' : '#FF698F'), 0, 0.5, 0));
    tnt.add(mesh(new ConeGeometry(1.4, 1.1, 12), plastic(k % 2 ? '#FF698F' : '#ffffff'), 0, 1.55, 0));
    tnt.add(mesh(new SphereGeometry(0.12, 8, 6), gold(), 0, 2.15, 0));
    tnt.position.set(x, 0, z);
    scene.add(tnt);
  }
  const camps: Group[] = [];
  for (const x of [-9, -0.6, 11]) {
    const b = banner('#FF698F', '#ffffff', 3.2);
    b.group.position.set(x, 0, 10);
    scene.add(b.group);
    camps.push(b.cloth);
  }
  // The great bombard and two smaller guns, with their crews.
  const bronze = new MeshStandardMaterial({ color: '#d9a64a', metalness: 0.35, roughness: 0.3, emissive: '#6a4400', emissiveIntensity: 0.35 });
  const gun = (x: number, z: number, scale: number) => {
    const g = new Group();
    const cradle = slab(Math.round(3 * scale / STUD) || 2, Math.round(5 * scale / STUD), 3, '#7a4a28');
    g.add(cradle);
    const barrel = new Group();
    barrel.add(mesh(new CylinderGeometry(0.55 * scale, 0.6 * scale, 4.6 * scale, 18).rotateX(Math.PI / 2), bronze, 0, 0, 0));
    for (const zz of [-1.6, -0.4, 0.8, 2.0]) barrel.add(mesh(new CylinderGeometry(0.66 * scale, 0.66 * scale, 0.2 * scale, 18).rotateX(Math.PI / 2), bronze, 0, 0, -zz * scale));
    barrel.add(mesh(new CylinderGeometry(0.32 * scale, 0.32 * scale, 0.1, 14).rotateX(Math.PI / 2), plastic('#1d1d1e'), 0, 0, -2.31 * scale));
    barrel.position.set(0, 0.48 + 0.6 * scale, 0);
    barrel.rotation.x = 0.12;
    g.add(barrel);
    g.position.set(x, 0, z);
    scene.add(g);
    return { g, barrel, muzzle: new Vector3(x, 0.48 + 0.6 * scale + 0.3, z - 2.4 * scale), scale };
  };
  const guns = [gun(2.6, 7.5, 1.0), gun(-8, 6.5, 0.6), gun(12, 6.5, 0.6)];
  const crew: Fig[] = [];
  for (const [k, gn] of guns.entries()) {
    for (let i = 0; i < (k === 0 ? 3 : 2); i++) {
      const f = figure(i % 2 ? '#36AEBF' : '#FF698F', '#ffffff', '#ffffff');
      f.group.children[f.group.children.length - 1].scale.y = 3; // tall janissary cap
      f.group.children[f.group.children.length - 1].position.y = 1.75;
      // Behind the cradle and clear of the barrel's recoil.
      f.group.position.set(gn.g.position.x + (i - 1) * 1.4 + (i === 1 ? 2.2 * gn.scale : 0), 0, gn.g.position.z + (k === 0 ? 3.5 : 2.2));
      f.group.rotation.y = Math.PI + (i - 1) * 0.3;
      scene.add(f.group);
      crew.push(f);
    }
  }
  // The ship hauled overland on greased rollers, the haulers ahead with their ropes.
  const ship = galley({ hull: '#AA7D55', stripe: '#FF698F', sail: '#ffffff', shields: ['#FF698F', '#ffffff'], sailUp: false });
  // Oars shipped along the hull for the haul (not dug into the ground).
  for (const p of ship.oars) {
    const sd = p.userData.side as number;
    p.rotation.y = -sd * 1.4;
    p.rotation.x = sd * 0.05;
  }
  ship.group.scale.setScalar(0.7);
  ship.group.rotation.y = Math.PI; // bow toward -x, the Horn
  scene.add(ship.group);
  const rollers: Mesh[] = [];
  for (let x = -24; x <= 2; x += 1.4) {
    const r = mesh(new CylinderGeometry(0.2, 0.2, 2.6, 10).rotateX(Math.PI / 2), plastic('#7a4a28'), x, 0.2, 19) as Mesh;
    scene.add(r);
    rollers.push(r);
  }
  const haulers = Array.from({ length: 8 }, (_, k) => {
    const f = figure(['#FF698F', '#36AEBF', '#ffffff', '#F8BB3D'][k % 4], '#ffffff', '#AA7D55');
    f.group.rotation.y = -Math.PI / 2;
    scene.add(f.group);
    return f;
  });
  const oxen = [0, 1].map(() => {
    const o = ox('#E4CD9E');
    o.group.rotation.y = -Math.PI / 2;
    scene.add(o.group);
    return o;
  });
  const lines = ropes(2, '#5c3a21');
  scene.add(lines.lines);
  // Defenders on the walls, in Byzantine purple and gold, with shields: standing on the wall walks
  // (the slabs' real heights), behind the merlons, and between the towers.
  const innerTop = Math.round(4.4 / PLATE) * PLATE;
  const outerTop = Math.round(2.2 / PLATE) * PLATE;
  const defenders = [
    [-16.25, -9.2, innerTop], [-10, -9.2, innerTop], [-3.4, -9.2, innerTop], [3.25, -9.2, innerTop], [9.6, -9.2, innerTop], [16.2, -9.2, innerTop],
    [-16.25, -4.72, outerTop], [-9.4, -4.72, outerTop], [4.5, -4.72, outerTop], [9.75, -4.72, outerTop],
  ].map(([x, z, y], k) => {
    const f = legionary({ shield: k % 2 ? '#9a5aaa' : '#F8BB3D', spear: k % 3 !== 1, crest: null, torso: k % 2 ? '#F8BB3D' : '#9a5aaa', legs: '#6C6E68' });
    f.group.position.set(x, y, z);
    scene.add(f.group);
    return { f, x0: x, y0: y, k };
  });
  // The Ottoman assault troops wait in ranks before the moat; the mehter band plays behind them.
  const ranks: Fig[] = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 6; c++) {
      const f = figure(r ? '#36AEBF' : '#FF698F', '#ffffff', '#ffffff');
      const cap = f.group.children[f.group.children.length - 1];
      cap.scale.y = 3;
      cap.position.y = 1.75;
      f.right.add(mesh(new CylinderGeometry(0.025, 0.025, 2.2, 6), plastic('#7a4a28'), 0.07, 0.3, 0.03).add(mesh(new ConeGeometry(0.06, 0.22, 8), plastic('#d6d6d6'), 0, 1.2, 0)));
      f.left.add(mesh(new CylinderGeometry(0.28, 0.28, 0.06, 14).rotateX(Math.PI / 2), plastic(r ? '#F8BB3D' : '#FF698F'), -0.08, -0.28, 0.16));
      f.group.position.set(-20 + c * 1.3 + r * 0.6, 0, 3.6 + r * 1.4);
      f.group.rotation.y = Math.PI;
      scene.add(f.group);
      ranks.push(f);
    }
  }
  const sancak = banner('#FF698F', '#F8BB3D', 3.6);
  sancak.group.position.set(-12.0, 0, 4.3); // at the end of the ranks, clear of their spears
  scene.add(sancak.group);
  camps.push(sancak.cloth);
  const drums = [0, 1, 2].map((k) => {
    const f = figure(['#FF698F', '#F8BB3D', '#36AEBF'][k], '#ffffff', '#ffffff');
    const cap = f.group.children[f.group.children.length - 1];
    cap.scale.y = 2;
    cap.position.y = 1.66;
    const drum = mesh(new CylinderGeometry(0.32, 0.32, 0.4, 14), plastic(k === 1 ? '#F8BB3D' : '#AA7D55'), 0, 0.75, 0.38);
    if (k !== 1) drum.rotation.x = Math.PI / 2;
    f.group.add(drum);
    f.right.add(mesh(new CylinderGeometry(0.02, 0.02, 0.5, 5), plastic('#7a4a28'), 0.07, -0.5, 0.15).rotateX(0.8));
    f.group.position.set(-16 + k * 1.3, 0, 8.6);
    f.group.rotation.y = Math.PI;
    scene.add(f.group);
    return f;
  });
  // Sipahi horsemen, camels with the supplies, a pyramid of stone shot by the great gun.
  const sipahis = [0, 1].map((k) => {
    const h = horse(k ? '#AA7D55' : '#ffffff', '#3a3530');
    const r = figure('#FF698F', '#ffffff', '#ffffff');
    r.right.add(mesh(new CylinderGeometry(0.025, 0.025, 2.4, 6), plastic('#7a4a28'), 0.07, 0.4, 0.03));
    mount(r, h.group, h.top, '#ffffff');
    h.group.position.set(7.6 + k * 1.6, 0, 3.0 + k * 0.6);
    h.group.rotation.y = Math.PI + 0.3;
    scene.add(h.group);
    return { h, r };
  });
  const camels = [0, 1].map((k) => {
    const b = beast({ w: 0.6, h: 0.6, l: 1.4, legH: 1.1, legW: 0.16, color: '#E4CD9E' });
    b.group.add(mesh(new BoxGeometry(0.5, 0.45, 0.6), b.mat, 0, 1.95, 0));
    const neck = mesh(new BoxGeometry(0.22, 0.9, 0.24), b.mat, 0, 1.9, 0.8);
    neck.rotation.x = 0.6;
    b.group.add(neck, mesh(new BoxGeometry(0.26, 0.24, 0.46), b.mat, 0, 2.3, 1.1));
    for (const s of [-1, 1]) b.group.add(mesh(new BoxGeometry(0.22, 0.4, 0.7), plastic(k ? '#FF698F' : '#36AEBF'), s * 0.4, 1.6, -0.2));
    eyes(b.group, 0.14, 2.36, 1.3);
    b.group.position.set(16 + k * 2.2, 0, 12.0 - k * 0.6);
    b.group.rotation.y = -0.6;
    scene.add(b.group);
    return b;
  });
  const shotPile = new InstancedMesh(new SphereGeometry(0.3, 10, 8), plastic('#A0A5A9'), 14);
  {
    let i = 0;
    const m4 = new Matrix4();
    for (let l = 0; l < 3; l++) for (let a = 0; a < 3 - l; a++) for (let b = 0; b < 3 - l; b++) if (i < 14) shotPile.setMatrixAt(i++, m4.makeTranslation(5.0 + (a - (2 - l) / 2) * 0.6, 0.3 + l * 0.48, 8.6 + (b - (2 - l) / 2) * 0.6));
    shotPile.count = i;
  }
  shotPile.castShadow = true;
  scene.add(shotPile);
  const fireC = campfire();
  fireC.group.position.set(11.6, 0, 17.5); // in the lane between the tents
  scene.add(fireC.group);
  const campSmokeC = smoke(60, '#ffffff', 1.2);
  scene.add(campSmokeC.points);
  // Shots, smoke, dust.
  const ballGeo = new SphereGeometry(0.32, 12, 10);
  const ballMat = plastic('#A0A5A9');
  const shots = [
    { at: 1.4, gun: 1, to: new Vector3(-10, 2.4, -4.0) },
    { at: 3.6, gun: 0, to: new Vector3(2.6, 2.0, -3.9) },
    { at: 5.8, gun: 2, to: new Vector3(14, 3.6, -8.4) },
  ].map((s) => {
    const m = mesh(ballGeo, ballMat) as Mesh;
    m.visible = false;
    m.scale.setScalar(s.gun === 0 ? 1.4 : 0.8);
    scene.add(m);
    return { ...s, m, fired: false, hit: false };
  });
  const flash = new PointLight('#ffb35a', 0, 40, 1.2);
  scene.add(flash);
  const gunSmoke = smoke(500, '#ffffff', 2.6);
  const dust = smoke(400, '#E4CD9E', 2.4);
  const bits = spray(400, '#E4CD9E', 0.3);
  const sparks = spray(200, '#ffb35a', 0.25, true);
  scene.add(gunSmoke.points, dust.points, bits.points, sparks.points);
  const cam = camera(aspect);
  const v = new Vector3();
  return {
    scene,
    camera: cam,
    duration: 8,
    update(t, dt) {
      horn.map.offset.y += dt * 0.05;
      flash.intensity *= 0.85;
      for (const s of shots) {
        const g = guns[s.gun];
        const flight = 1.0;
        const u = (t - s.at) / flight;
        if (u < 0) continue;
        if (!s.fired) {
          s.fired = true;
          s.m.visible = true;
          flash.position.copy(g.muzzle);
          flash.intensity = s.gun === 0 ? 160 : 70;
          gunSmoke.emit(g.muzzle, s.gun === 0 ? 40 : 18, new Vector3(0, 1.2, -1.4), 1.2);
          sparks.burst(g.muzzle, 50, 4);
        }
        if (u < 1) {
          s.m.position.copy(g.muzzle).lerp(s.to, u);
          s.m.position.y += Math.sin(Math.PI * u) * 3.2;
        } else if (!s.hit) {
          s.hit = true;
          s.m.visible = false;
          dust.emit(s.to, s.gun === 0 ? 40 : 16, new Vector3(0.3, 1.4, 0.6), 1.6);
          bits.burst(s.to, s.gun === 0 ? 120 : 40, 4);
          if (s.gun === 0) for (const lm of loose) (lm.userData.v as Vector3).set((Math.random() - 0.5) * 2, 2 + Math.random() * 2, 1.5 + Math.random() * 1.5);
        }
      }
      // Recoil of the great gun.
      const rec = smooth(3.6, 3.7, t) - smooth(3.9, 5.0, t);
      guns[0].barrel.position.z = rec * 0.8;
      for (const lm of loose) {
        const vel = lm.userData.v as Vector3;
        if (vel.lengthSq() === 0) continue;
        vel.y -= 9.8 * dt;
        lm.position.addScaledVector(vel, dt);
        lm.rotation.x += dt * 4;
        if (lm.position.y < 0.2) {
          lm.position.y = 0.2;
          vel.set(0, 0, 0);
        }
      }
      crew.forEach((f, k) => {
        const duck = k < 3 ? smooth(3.0, 3.4, t) - smooth(4.2, 4.8, t) : 0;
        f.left.rotation.x = f.right.rotation.x = -2.6 * duck - 0.3;
      });
      gunSmoke.update(dt, 4);
      dust.update(dt, 4);
      bits.update(dt, 0);
      sparks.update(dt, 0);
      for (const c of [...flags, ...camps]) c.rotation.y = Math.sin(t * 2 + c.id) * 0.25;
      // Each strike sends the defenders ducking behind their shields; between, some pace the wall.
      const duck = Math.max(...shots.map((s) => smooth(s.at + 0.7, s.at + 1.0, t) - smooth(s.at + 1.5, s.at + 2.1, t)));
      for (const d of defenders) {
        // Pacing only within the stretch of wall between two towers (inner towers 3.2 wide, outer 2.0).
        const pace = d.k % 3 === 0 ? Math.sin(t * 0.8 + d.k) * (d.y0 > 3 ? 0.8 : 1.3) : 0;
        d.f.group.position.set(d.x0 + pace, d.y0, d.f.group.position.z); // they crouch behind raised shields, not into the stone
        d.f.group.rotation.y = pace !== 0 ? (Math.cos(t * 0.8 + d.k) > 0 ? Math.PI / 2 : -Math.PI / 2) * (1 - duck) : Math.sin(t * 0.6 + d.k) * 0.3;
        if (pace !== 0 && duck < 0.5) walk(d.f, t, 6, 0.3 * Math.min(1, Math.abs(Math.cos(t * 0.8 + d.k)) * 3), d.k);
        d.f.left.rotation.x = -0.4 - duck * 1.4;
        d.f.right.rotation.x = -0.3 - duck * 0.6;
      }
      ranks.forEach((f, k) => {
        f.group.position.y = Math.max(0, Math.sin(t * 7 + k * 0.6)) * 0.04;
        f.right.rotation.x = -0.12 + Math.sin(t * 1.3 + k) * 0.06; // spears held near upright
        f.left.rotation.x = -0.5;
      });
      drums.forEach((f, k) => {
        f.right.rotation.x = -0.6 - Math.max(0, Math.sin(t * 9 + k * 1.1)) * 0.9;
        f.left.rotation.x = -0.6 - Math.max(0, Math.sin(t * 9 + k * 1.1 + Math.PI)) * 0.6;
      });
      sipahis.forEach(({ h, r }, k) => {
        h.legs[k ? 0 : 1].rotation.x = Math.max(0, Math.sin(t * 2.5 + k)) * 0.5; // pawing the ground
        r.right.rotation.x = -0.4 - smooth(4.0, 4.6, t) * 1.0;
      });
      camels.forEach((b, k) => (b.group.rotation.y = -0.6 + Math.sin(t * 0.5 + k * 2) * 0.15));
      fireC.flicker(t);
      if (Math.random() < 0.25) campSmokeC.emit(new Vector3(11.6, 0.9, 17.5), 1, new Vector3(0.2, 1.0, 0), 0.2);
      campSmokeC.update(dt, 3.5);
      // The ship slides west over the rollers and noses into the Horn.
      // At a steady hauling pace; haulers and oxen walk beside the roller track (rollers span z 17.7-20.3).
      const sx = lerp(-8, -23, t / 8);
      const inWater = smooth(-25, -28.5, sx);
      ship.group.position.set(sx, lerp(0.7, 0, inWater), 19);
      ship.group.rotation.z = 0.04 * Math.sin(t * 2);
      for (const r of rollers) if (Math.abs(r.position.x - sx) < 4.5) r.rotation.z = -sx / 0.2; // turning with the hull moving west
      haulers.forEach((f, k) => {
        f.group.position.set(sx - 6.5 - Math.floor(k / 2) * 1.3, 0, 19 + (k % 2 ? 1.9 : -1.9));
        walk(f, t, 11, 0.45, k);
        f.left.rotation.x = f.right.rotation.x = -1.2;
        f.group.rotation.z = 0;
      });
      oxen.forEach((o, k) => {
        o.group.position.set(sx - 13.5, 0, 19 + (k ? 2.3 : -2.3));
        trot(o.legs, t, 10, 0.4);
      });
      const bow = v.set(sx - 4.2, 1.2, 19);
      lines.set(0, bow, new Vector3(sx - 12.7, 1.0, 16.7));
      lines.set(1, bow, new Vector3(sx - 12.7, 1.0, 21.3));
      const c = smooth(0, 8, t);
      cam.position.set(lerp(10, 2, c), lerp(12, 11, c), lerp(39, 37, c));
      cam.lookAt(lerp(-9, -13, c), 2.0, lerp(8, 7, c));
    },
  };
}

// ================================================================ registry

export const SCENES: SceneDef[] = [
  { test: /^the founding of rome$/i, build: founding, caption: 'The Palatine Hill, Rome · 21 April 753 BC' },
  { test: /^the appian way$/i, build: appianWay, caption: 'The Via Appia, south of Rome · 312 BC' },
  { test: /^hannibal crosses the alps$/i, build: hannibal, caption: 'The Western Alps · autumn 218 BC' },
  { test: /^crossing the rubicon$/i, build: rubicon, caption: 'The Rubicon, northern Italy · 10 January 49 BC' },
  { test: /^actium$/i, build: actium, caption: 'Off Actium, western Greece · 2 September 31 BC' },
  { test: /^augustus, the first emperor$/i, build: augustus, caption: 'The Forum, Rome · 27 BC' },
  { test: /^vesuvius buries pompeii$/i, build: vesuvius, caption: 'Pompeii, below Vesuvius · AD 79' },
  { test: /^the colosseum$/i, build: colosseum, caption: 'The Flavian Amphitheatre, Rome · AD 80' },
  { test: /^hadrian.s wall$/i, build: hadrian, caption: 'Northern Britannia · AD 122' },
  { test: /^hagia sophia$/i, build: hagiaSophia, caption: 'Constantinople · 27 December 537' },
  { test: /^the fall of constantinople$/i, build: fallOfConstantinople, caption: 'The Theodosian Walls, Constantinople · 29 May 1453' },
];


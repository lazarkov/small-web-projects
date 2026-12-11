import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TetrahedronGeometry,
  TorusGeometry,
  type BufferGeometry,
} from 'three';

import { glowTexture } from '../solar/textures';
import type { AlienKind, HumanKind } from '../game/units';

/**
 * The fleets, built from simple solids. Ours: pale, plated hulls with
 * blue engines. Satellites are small and boxy (the first generation),
 * platforms are rings and trusses (the second), and the third generation
 * is a fleet of long capital ships that fly in formation, in the spirit
 * of the great space strategy games. Theirs: dark, sharp and glowing red.
 *
 * Every model points along +z (its nose) and is about 1 unit at scale 1.
 */

const GLOW = glowTexture();

function panelTexture(base: string, line: string): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  let seed = base.length * 31 + 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    g.fillRect(r() * 128, r() * 128, 8 + r() * 30, 4 + r() * 16);
  }
  g.strokeStyle = line;
  g.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    const y = r() * 128;
    g.moveTo(0, y);
    g.lineTo(128, y);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const M = {
  hull: new MeshStandardMaterial({ color: 0xd3d7dd, map: panelTexture('#c9ced6', 'rgba(60,70,90,0.35)'), metalness: 0.55, roughness: 0.45 }),
  dark: new MeshStandardMaterial({ color: 0x5a6270, metalness: 0.6, roughness: 0.5 }),
  accent: new MeshStandardMaterial({ color: 0x2f7fd8, emissive: 0x1a4c99, emissiveIntensity: 0.5, metalness: 0.4, roughness: 0.4 }),
  stripe: new MeshStandardMaterial({ color: 0xe07a2e, metalness: 0.3, roughness: 0.5 }),
  panel: new MeshStandardMaterial({ color: 0x1b2a4a, emissive: 0x0a1630, metalness: 0.8, roughness: 0.25 }),
  green: new MeshStandardMaterial({ color: 0x33ff66, emissive: 0x33ff66, emissiveIntensity: 1.2 }),
  alien: new MeshStandardMaterial({ color: 0x2a2030, map: panelTexture('#2a2030', 'rgba(255,40,60,0.5)'), metalness: 0.7, roughness: 0.35 }),
  alienGlow: new MeshStandardMaterial({ color: 0xff2a44, emissive: 0xff2a44, emissiveIntensity: 2.2 }),
  alienViolet: new MeshStandardMaterial({ color: 0xc040ff, emissive: 0xa020ff, emissiveIntensity: 1.8 }),
};

function mesh(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): Mesh {
  const o = new Mesh(g, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  return o;
}

/** An engine's glow, at the back of a hull. */
function engine(group: Group, x: number, y: number, z: number, size: number, color = 0x66aaff): Sprite {
  const s = new Sprite(new SpriteMaterial({ map: GLOW, color, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  s.position.set(x, y, z);
  s.scale.setScalar(size);
  s.userData.engine = size;
  group.add(s);
  return s;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (r: number, l: number, n = 8) => new CylinderGeometry(r, r, l, n);

// ------------------------------------------------------------ ours

function satellite(kind: HumanKind): Group {
  const g = new Group();
  if (kind === 'ksat' || kind === 'lsat') {
    g.add(mesh(box(0.22, 0.22, 0.3), M.hull));
    g.add(mesh(box(0.7, 0.02, 0.18), M.panel, 0.48, 0, 0), mesh(box(0.7, 0.02, 0.18), M.panel, -0.48, 0, 0));
    if (kind === 'ksat') g.add(mesh(cyl(0.03, 0.35), M.dark, 0, 0, 0.3, Math.PI / 2));
    else g.add(mesh(new OctahedronGeometry(0.1), M.accent, 0, 0, 0.22));
  } else if (kind === 'shsat') {
    g.add(mesh(new IcosahedronGeometry(0.16, 0), M.hull));
    g.add(mesh(new TorusGeometry(0.3, 0.025, 6, 24), M.accent, 0, 0, 0, Math.PI / 2));
  } else if (kind === 'sensor') {
    g.add(mesh(box(0.16, 0.16, 0.2), M.hull));
    g.add(mesh(new ConeGeometry(0.28, 0.14, 16, 1, true), M.hull, 0, 0, 0.18, -Math.PI / 2));
    g.add(mesh(box(0.5, 0.02, 0.12), M.panel, 0, 0, -0.12));
  }
  return g;
}

function platform(kind: HumanKind): Group {
  const g = new Group();
  if (kind === 'station') {
    g.add(mesh(new TorusGeometry(0.75, 0.1, 8, 32), M.hull, 0, 0, 0, Math.PI / 2));
    g.add(mesh(cyl(0.2, 0.7, 10), M.dark));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.add(mesh(box(0.06, 0.06, 0.75), M.dark, Math.sin(a) * 0.37, 0, Math.cos(a) * 0.37, 0, a));
      g.add(mesh(box(0.14, 0.14, 0.14), M.stripe, Math.sin(a) * 0.75, 0.12, Math.cos(a) * 0.75));
    }
    g.add(mesh(box(1.6, 0.02, 0.3), M.panel, 0, 0.42, 0));
  } else if (kind === 'rail') {
    g.add(mesh(box(0.14, 0.14, 2), M.dark));
    for (let z = -0.9; z <= 0.9; z += 0.3) g.add(mesh(box(0.26, 0.26, 0.04), M.hull, 0, 0, z));
    g.add(mesh(box(0.3, 0.3, 0.4), M.hull, 0, 0, -0.9));
    g.add(mesh(box(1.4, 0.02, 0.3), M.panel, 0, 0, -0.9));
    g.add(mesh(cyl(0.04, 0.4), M.accent, 0, 0, 1.15, Math.PI / 2));
  } else if (kind === 'mines') {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const r = 0.2 + (i % 3) * 0.22;
      g.add(mesh(new IcosahedronGeometry(0.08, 0), M.dark, Math.cos(a) * r, Math.sin(i) * 0.2, Math.sin(a) * r));
      g.add(mesh(new SphereGeometry(0.03, 6, 4), M.stripe, Math.cos(a) * r, Math.sin(i) * 0.2 + 0.08, Math.sin(a) * r));
    }
  } else if (kind === 'hive') {
    g.add(mesh(cyl(0.5, 0.5, 6), M.hull));
    g.add(mesh(cyl(0.3, 0.55, 6), M.dark));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      g.add(mesh(box(0.12, 0.2, 0.08), M.accent, Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5, 0, -a));
    }
  }
  return g;
}

/** A capital ship's hull: a long body, a tapered prow, and an engine block. */
function capital(len: number, wid: number, hgt: number, engines: number): Group {
  const g = new Group();
  g.add(mesh(box(wid, hgt, len * 0.62), M.hull, 0, 0, 0));
  const prow = new Mesh(new ConeGeometry(wid * 0.72, len * 0.38, 4), M.hull);
  prow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  prow.scale.set(1, 1, hgt / wid);
  prow.position.z = len * 0.5;
  g.add(prow);
  g.add(mesh(box(wid * 1.15, hgt * 1.1, len * 0.18), M.dark, 0, 0, -len * 0.36));
  g.add(mesh(box(wid * 1.02, hgt * 0.12, len * 0.5), M.stripe, 0, hgt * 0.5, len * 0.02));
  for (let i = 0; i < engines; i++) {
    const x = engines === 1 ? 0 : (i / (engines - 1) - 0.5) * wid * 0.8;
    g.add(mesh(cyl(hgt * 0.22, len * 0.08, 8), M.accent, x, 0, -len * 0.47, Math.PI / 2));
    engine(g, x, 0, -len * 0.52, hgt * 1.4);
  }
  return g;
}

function fleetShip(kind: HumanKind): Group {
  if (kind === 'wing') {
    // Five interceptors in a V.
    const g = new Group();
    const spots: [number, number][] = [[0, 0.3], [-0.35, 0], [0.35, 0], [-0.7, -0.3], [0.7, -0.3]];
    for (const [x, z] of spots) {
      const f = new Group();
      const body = new Mesh(new ConeGeometry(0.06, 0.32, 3), M.hull);
      body.rotation.x = Math.PI / 2;
      f.add(body, mesh(box(0.3, 0.015, 0.1), M.stripe, 0, 0, -0.05));
      engine(f, 0, 0, -0.18, 0.18);
      f.position.set(x, 0, z);
      g.add(f);
    }
    return g;
  }
  if (kind === 'frigate') {
    const g = capital(1.3, 0.28, 0.2, 2);
    g.add(mesh(box(0.12, 0.12, 0.3), M.dark, 0, 0.15, -0.1));
    g.add(mesh(box(0.8, 0.03, 0.2), M.hull, 0, -0.05, -0.25));
    return g;
  }
  if (kind === 'ion') {
    const g = capital(1.5, 0.22, 0.18, 2);
    g.add(mesh(cyl(0.06, 1.7, 10), M.dark, 0, -0.16, 0.05, Math.PI / 2));
    g.add(mesh(cyl(0.08, 0.06, 10), M.accent, 0, -0.16, 0.9, Math.PI / 2));
    return g;
  }
  if (kind === 'destroyer') {
    const g = capital(2.4, 0.45, 0.3, 3);
    g.add(mesh(box(0.2, 0.22, 0.6), M.dark, 0, 0.25, -0.3));
    for (const z of [0.35, 0.05, -0.25]) {
      g.add(mesh(box(0.1, 0.06, 0.16), M.dark, 0.3, 0.12, z), mesh(box(0.1, 0.06, 0.16), M.dark, -0.3, 0.12, z));
    }
    g.add(mesh(box(1.1, 0.04, 0.3), M.hull, 0, 0, -0.6));
    return g;
  }
  // The carrier: broad and flat, with a lit hangar mouth at the bow.
  const g = capital(3.4, 0.9, 0.38, 4);
  g.add(mesh(box(0.5, 0.18, 0.05), M.green, 0, 0, 1.06));
  g.add(mesh(box(0.25, 0.4, 0.7), M.dark, 0.3, 0.35, -0.6));
  g.add(mesh(box(1.6, 0.05, 0.9), M.hull, 0, -0.1, -0.4));
  return g;
}

export function humanModel(kind: HumanKind): Group {
  const g = kind === 'ksat' || kind === 'lsat' || kind === 'shsat' || kind === 'sensor' ? satellite(kind)
    : kind === 'station' || kind === 'rail' || kind === 'mines' || kind === 'hive' ? platform(kind)
    : fleetShip(kind);
  g.userData.kind = kind;
  return g;
}

/** A small hunter drone, launched by hives and carriers. */
export function droneModel(): Group {
  const g = new Group();
  const b = new Mesh(new TetrahedronGeometry(0.09), M.hull);
  g.add(b);
  engine(g, 0, 0, -0.08, 0.15);
  return g;
}

// ----------------------------------------------------------- theirs

export function alienModel(kind: AlienKind): Group {
  const g = new Group();
  switch (kind) {
    case 'swarmer': {
      g.add(mesh(new TetrahedronGeometry(0.2), M.alien, 0, 0, 0, 0.6, 0.8));
      g.add(mesh(new SphereGeometry(0.06, 6, 4), M.alienGlow, 0, 0, 0.1));
      engine(g, 0, 0, -0.15, 0.3, 0xff3344);
      break;
    }
    case 'bomber': {
      const b = mesh(new OctahedronGeometry(0.3), M.alien);
      b.scale.set(1.3, 0.45, 1);
      g.add(b, mesh(new SphereGeometry(0.08, 8, 6), M.alienViolet, 0, -0.1, 0));
      engine(g, 0, 0, -0.32, 0.4, 0xff3344);
      break;
    }
    case 'raider': {
      const b = mesh(new ConeGeometry(0.16, 0.9, 3), M.alien, 0, 0, 0, Math.PI / 2);
      g.add(b, mesh(box(0.7, 0.03, 0.2), M.alien, 0, 0, -0.2, 0, 0, 0.2), mesh(box(0.05, 0.05, 0.5), M.alienGlow, 0, 0.08, 0));
      engine(g, 0, 0, -0.45, 0.4, 0xff3344);
      break;
    }
    case 'gunship': {
      const ring = mesh(new TorusGeometry(0.45, 0.12, 6, 16, Math.PI * 1.3), M.alien, 0, 0, 0, Math.PI / 2, 0, Math.PI * 0.35);
      g.add(ring, mesh(new IcosahedronGeometry(0.22, 0), M.alien), mesh(new SphereGeometry(0.1, 8, 6), M.alienGlow, 0, 0, 0.18));
      engine(g, 0, 0, -0.4, 0.6, 0xff3344);
      break;
    }
    case 'brood': {
      const b = mesh(new SphereGeometry(0.7, 16, 12), M.alien);
      b.scale.set(1, 0.6, 1.4);
      g.add(b, mesh(new TorusGeometry(0.85, 0.05, 6, 32), M.alienViolet, 0, 0, 0, Math.PI / 2));
      for (let i = 0; i < 5; i++) g.add(mesh(new SphereGeometry(0.08, 6, 4), M.alienGlow, Math.cos(i * 1.25) * 0.55, 0.3, Math.sin(i * 1.25) * 0.8));
      engine(g, 0, 0, -1, 1.2, 0xff3344);
      break;
    }
    case 'cruiser': {
      g.add(mesh(new ConeGeometry(0.35, 2.2, 5), M.alien, 0, 0, 0, Math.PI / 2));
      for (const s of [-1, 1]) {
        g.add(mesh(new ConeGeometry(0.12, 1.2, 4), M.alien, s * 0.45, 0, -0.3, Math.PI / 2, 0, s * 0.3));
        g.add(mesh(box(0.04, 0.04, 1.4), M.alienGlow, s * 0.2, 0.18, 0));
      }
      engine(g, 0, 0, -1.15, 1.1, 0xff3344);
      break;
    }
    case 'siege': {
      g.add(mesh(new TorusGeometry(0.8, 0.16, 6, 24), M.alien, 0, 0, 0));
      g.add(mesh(new ConeGeometry(0.2, 2.4, 6), M.alien, 0, 0, 0.3, Math.PI / 2));
      g.add(mesh(new SphereGeometry(0.22, 10, 8), M.alienGlow, 0, 0, 0));
      engine(g, 0, 0, -0.9, 1, 0xff3344);
      break;
    }
    case 'turret': {
      g.add(mesh(new ConeGeometry(0.35, 1.6, 5), M.alien, 0, 0.8, 0));
      g.add(mesh(new OctahedronGeometry(0.22), M.alienGlow, 0, 1.7, 0));
      g.add(mesh(new TorusGeometry(0.45, 0.06, 6, 20), M.alienViolet, 0, 0.3, 0, Math.PI / 2));
      break;
    }
    case 'core': {
      g.add(mesh(cyl(1.2, 0.5, 8), M.alien, 0, 0.25, 0));
      for (let i = 0; i < 6; i++) g.add(mesh(new ConeGeometry(0.18, 1.6, 4), M.alien, Math.cos(i) * 0.9, 1, Math.sin(i) * 0.9));
      g.add(mesh(new SphereGeometry(0.6, 16, 12), M.alienGlow, 0, 1.1, 0));
      break;
    }
    case 'mother': {
      g.add(mesh(new SphereGeometry(1, 24, 16), M.alienGlow));
      g.add(mesh(new TorusGeometry(1.6, 0.18, 8, 40), M.alien, 0, 0, 0, Math.PI / 2));
      g.add(mesh(new TorusGeometry(2.1, 0.1, 8, 40), M.alienViolet, 0, 0, 0, Math.PI / 2.4));
      break;
    }
  }
  g.userData.kind = kind;
  return g;
}

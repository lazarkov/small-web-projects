import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  DirectionalLight,
  Group,
  HemisphereLight,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from 'three';

import { baseplate, brick, ground, mesh, PLATE, plastic, ridge, sky, smoke, smooth, std, studsOn, water } from './kit';
import type { EventScene } from './types';

// ------------------------------------------------------------------ Trinity

/**
 * The Trinity test, 5:29 a.m., 16 July 1945, seen from the observation
 * bunker miles away: the steel tower in the dark desert, then the flash, the
 * fireball, the dust skirt racing out and the mushroom cloud rising into the
 * dawn. No city - this was a test in the Jornada del Muerto desert. (Kept in
 * a plain style, not bricks.)
 */
export function trinity(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#04060d', '#271f37', 40, 260);
  const hemi = new HemisphereLight('#3b3a5a', '#120d09', 0.25);
  scene.add(hemi);
  scene.add(ground(500, '#3b2f24', 0.8, 60, 9));
  const mountains = ridge(600, 22, 170, '#16131a', 11);
  scene.add(mountains);
  // The 100-ft steel tower.
  const steel = std('#5b5b5e', 0.6, 0.6);
  const tower = new Group();
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
    const leg = mesh(new BoxGeometry(0.12, 9.2, 0.12), steel, x * 0.6, 4.6, z * 0.6);
    leg.rotation.z = -x * 0.04;
    leg.rotation.x = z * 0.04;
    tower.add(leg);
  }
  for (let y = 1; y < 9; y += 1.6) tower.add(mesh(new BoxGeometry(1.4 - y * 0.05, 0.06, 1.4 - y * 0.05), steel, 0, y));
  tower.add(mesh(new BoxGeometry(1.2, 0.9, 1.2), std('#77777a'), 0, 9.5)); // the shack with the Gadget
  scene.add(tower);
  // Plain wooden poles carrying the firing and instrument cables from the
  // tower back toward the bunker, and a couple of instrument shelters.
  const wood = std('#3a2c20', 0.9);
  const cable: number[] = [];
  for (let k = 1; k < 12; k++) {
    const z = k * 7.5;
    const x = -6 - k * 0.9;
    scene.add(mesh(new CylinderGeometry(0.08, 0.1, 3.2, 6), wood, x, 1.6, z), mesh(new BoxGeometry(1.0, 0.08, 0.08), wood, x, 3.0, z));
    if (k < 11) cable.push(x, 2.95, z, x - 0.9, 2.95, z + 7.5);
  }
  const cableGeo = new BufferGeometry();
  cableGeo.setAttribute('position', new Float32BufferAttribute(cable, 3));
  scene.add(new LineSegments(cableGeo, new LineBasicMaterial({ color: '#141210' })));
  for (const [x, z] of [[18, 30], [-26, 42]]) scene.add(mesh(new BoxGeometry(3, 1.2, 2.2), std('#4a4038', 0.95), x, 0.6, z));
  // The fireball and what follows.
  const fireMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, fog: false });
  const fireball = mesh(new SphereGeometry(1, 32, 24), fireMat, 0, 9.5);
  fireball.visible = false;
  const glow = new PointLight('#ffd9a0', 0, 600, 1.2);
  glow.position.set(0, 10, 0);
  const stemMat = new MeshStandardMaterial({ color: '#7a5a48', emissive: '#c4561e', emissiveIntensity: 0.8, roughness: 1, transparent: true, opacity: 0 });
  const stem = mesh(new CylinderGeometry(1.4, 2.6, 1, 16, 1, true), stemMat);
  const skirtMat = new MeshBasicMaterial({ color: '#c9a070', transparent: true, opacity: 0, fog: false, side: DoubleSide });
  const skirt = mesh(new TorusGeometry(1, 0.5, 8, 48), skirtMat, 0, 0.6);
  skirt.rotation.x = Math.PI / 2;
  const billow = smoke(700, '#d98c55', 4.5);
  // A glowing halo round the fireball, and the rolling ring that becomes the mushroom's cap.
  const haloMat = new MeshBasicMaterial({ color: '#ffb35a', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false });
  const halo = mesh(new SphereGeometry(1, 32, 24), haloMat, 0, 9.5);
  const capMat = new MeshStandardMaterial({ color: '#8a5a3c', emissive: '#d2621e', emissiveIntensity: 1, roughness: 1, transparent: true, opacity: 0 });
  const cap = mesh(new TorusGeometry(1, 0.55, 14, 40), capMat);
  cap.rotation.x = Math.PI / 2;
  scene.add(fireball, halo, glow, stem, skirt, cap, billow.points);
  const camera = new PerspectiveCamera(38, aspect, 0.1, 900);
  const T0 = 1.4; // detonation
  let flash = 0;
  const color = new Color();
  return {
    scene,
    camera,
    duration: 7.5,
    exposure: () => 1 + flash * 6,
    update(t, dt) {
      const s = t - T0;
      flash = s < 0 ? 0 : Math.exp(-s * 3.2);
      if (s >= 0) {
        tower.visible = false;
        fireball.visible = true;
        // White-hot, then yellow, orange, dull red as it cools and climbs.
        const cool = Math.min(1, s / 3.5);
        color.set('#ffffff').lerp(new Color('#ffcf5a'), Math.min(1, cool * 2)).lerp(new Color('#c2461c'), Math.max(0, cool * 1.6 - 0.6));
        fireMat.color.copy(color);
        const r = 2 + 7 * smooth(0, 1.2, s) + 2 * smooth(1.2, 6, s);
        const rise = 9.5 + 22 * smooth(0.8, 6, s);
        fireball.position.y = rise;
        fireball.scale.set(r, r * (1 - 0.35 * smooth(1.5, 5, s)), r);
        halo.position.y = rise;
        halo.scale.setScalar(r * 1.35);
        haloMat.opacity = 0.55 * (1 - cool) + 0.25 * flash;
        // The cap: a toroidal roll forming round the top as it climbs.
        const roll = smooth(1.6, 4.5, s);
        cap.position.y = rise - r * 0.25;
        cap.scale.set(r * (0.9 + 0.5 * roll), r * (0.9 + 0.5 * roll), r * 0.9);
        capMat.opacity = 0.9 * roll;
        capMat.emissiveIntensity = 1.2 * (1 - cool);
        glow.intensity = 9000 * flash + 400 * (1 - cool);
        glow.position.y = rise;
        hemi.intensity = 0.25 + 1.4 * flash + 0.35 * smooth(0, 4, s); // and the dawn comes up
        // The stem of dust and smoke beneath the cap.
        stemMat.opacity = 0.85 * smooth(1.0, 2.4, s);
        stemMat.emissiveIntensity = 0.8 * (1 - cool);
        stem.scale.set(1 + s * 0.15, Math.max(0.01, rise - 3), 1 + s * 0.15);
        stem.position.y = (rise - 3) / 2;
        // The dust skirt racing outward along the ground.
        const out = smooth(0.1, 3.5, s);
        skirt.scale.set(4 + 30 * out, 4 + 30 * out, 2 + 3 * out);
        skirtMat.opacity = 0.7 * (1 - out) * smooth(0, 0.3, s);
        if (s > 0.6) billow.emit(new Vector3(0, rise, 0), 4, new Vector3(0, 1.2, 0), r * 1.2);
        billow.update(dt, 5);
        (mountains.material as MeshStandardMaterial).emissive.set('#5a2a12').multiplyScalar(flash * 2 + 0.15 * smooth(0, 3, s));
      }
      // The shock arrives at the bunker a few seconds later.
      const shake = s > 2.6 && s < 3.4 ? (3.4 - s) * 0.35 : 0;
      camera.position.set(Math.sin(t * 50) * shake, 4 + Math.cos(t * 43) * shake, 95 - t * 1.5);
      camera.lookAt(0, 14, 0);
    },
  };
}

// ------------------------------------------------------------ September 11

function windows(lit: boolean): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  // Palette colours: Light Bluish Gray walls with White and Bright Light Blue
  // panes by day; Sand Blue walls and Bright Light Orange windows at night.
  g.fillStyle = lit ? '#2a3150' : '#A0A5A9';
  g.fillRect(0, 0, 64, 128);
  for (let y = 3; y < 128; y += 8) {
    for (let x = 3; x < 64; x += 8) {
      g.fillStyle = lit ? (Math.random() < 0.55 ? '#F8BB3D' : '#3a4366') : Math.random() < 0.5 ? '#FFFFFF' : '#9FC3E9';
      g.fillRect(x, y, 4, 5);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

/**
 * September 11, told as a memorial: Lower Manhattan on that clear morning,
 * smoke rising from the towers - no aircraft, no impacts, no collapse - and
 * then night, and the Tribute in Light where they stood.
 */
export function september11(aspect: number): EventScene {
  const scene = new Scene();
  const bg = sky(scene, '#9FC3E9', '#FFFFFF', 80, 420);
  const hemi = new HemisphereLight('#dbe9ff', '#55606a', 1.1);
  const sunlight = new DirectionalLight('#fff7ea', 2.0);
  sunlight.position.set(40, 50, 30);
  scene.add(hemi, sunlight);
  const river = water(500, '#4b7fae', 0.05, 40, true);
  scene.add(river.mesh);
  const island = baseplate(80, '#8a8d91'); // Lower Manhattan: a grey baseplate
  island.scale.set(1, 1, 100 / 80);
  island.position.set(2, 0.6, -50);
  scene.add(island);
  // The skyline: offices round the towers, lower to the south.
  const day = windows(false);
  const night = windows(true);
  const facades: MeshStandardMaterial[] = [];
  const city = new Group();
  // A dense grid of blocks from the waterfront back to the horizon, so the
  // skyline is all buildings. Only the two tower footprints are left open;
  // round them stand the low World Trade Center buildings.
  const hash = (i: number) => Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1);
  const footprints = [[0, -22], [4.2, -19.4]];
  for (let k = 0; k < 18 * 22; k++) {
    const x = -34 + (k % 18) * 4.1 + (hash(k) - 0.5) * 0.4;
    const z = -6 - Math.floor(k / 18) * 4.1 + (hash(k + 7) - 0.5) * 0.4;
    const near = Math.min(...footprints.map(([fx, fz]) => Math.hypot(x - fx, z - fz)));
    if (near < 2.6) continue; // the towers themselves
    // Heights in whole bricks: low along the water and round the plaza, taller behind.
    const rise = near < 7 ? 3 + hash(k) * 4 : z > -12 ? 2.5 + hash(k) * 5 : 4 + hash(k) * (z < -40 ? 16 : 11);
    const h = Math.max(PLATE * 3, Math.round(rise / (PLATE * 3)) * PLATE * 3);
    const mat = new MeshStandardMaterial({ map: day.clone(), roughness: 0.35, metalness: 0 });
    mat.map!.repeat.set(1, h / 6);
    facades.push(mat);
    const b = new Group();
    b.add(mesh(new BoxGeometry(3.6, h, 3.6), mat, 0, h / 2));
    b.add(studsOn(9, 9, h, plastic('#9da3aa')));
    b.position.set(x, 0.6, z);
    city.add(b);
  }
  scene.add(city);
  // The Twin Towers: 110 floors, the North Tower with its antenna.
  const towers = new Group();
  const towerMat = new MeshStandardMaterial({ map: day.clone(), roughness: 0.3, metalness: 0 });
  towerMat.map!.repeat.set(2, 10);
  const H = 27.36; // 57 bricks tall
  const studTop = plastic('#b9bec4');
  // The North Tower, and the South Tower beside it as seen from across the Hudson.
  for (const [x, z] of [[0, -22], [4.2, -19.4]]) {
    const t = new Group();
    t.add(mesh(new BoxGeometry(2.8, H, 2.8), towerMat, 0, H / 2));
    t.add(studsOn(7, 7, H, studTop));
    t.position.set(x, 0.6, z);
    towers.add(t);
  }
  const antenna = brick(1, 1, 28, '#d6d6d6', false); // round-brick mast on the North Tower
  antenna.position.set(0, H + 0.6 + PLATE, -22);
  towers.add(antenna);
  scene.add(towers);
  const smokeN = smoke(500, '#3d3b3a', 3.5);
  const smokeS = smoke(500, '#4a4745', 3.5);
  scene.add(smokeN.points, smokeS.points);
  // The Tribute in Light: two beams where the towers stood.
  const beamMat = new MeshBasicMaterial({ color: '#8fbaff', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false });
  const tileMat = new MeshBasicMaterial({ color: '#cfe1ff', transparent: true, opacity: 0, fog: false });
  const beams = [new Vector3(0, 0, -22), new Vector3(4.2, 0, -19.4)].map((p) => {
    const b = mesh(new CylinderGeometry(1.1, 1.3, 260, 20, 1, true), beamMat, p.x, 130, p.z);
    b.visible = false;
    scene.add(b);
    // A glowing trans-clear tile at each footprint, where the beams rise.
    scene.add(mesh(new BoxGeometry(2.8, PLATE, 2.8), tileMat, p.x, 0.68, p.z));
    return b;
  });
  const camera = new PerspectiveCamera(46, aspect, 0.1, 1200);
  const dayTop = new Color('#9FC3E9');
  const nightTop = new Color('#1b2238'); // dark enough for the beams
  let dark = 0;
  return {
    scene,
    camera,
    duration: 8.5,
    // A dip to near black as morning turns to night.
    exposure: () => 1 - 0.75 * Math.sin(Math.PI * dark),
    update(t, dt) {
      river.update(t);
      // Morning: smoke from the upper floors, drifting southeast on the wind.
      const wind = new Vector3(1.6, 1.4, 0.9);
      if (t > 0.6 && t < 4.6) smokeN.emit(new Vector3(0, H * 0.88 + 0.6, -22), 3, wind, 1.6);
      if (t > 1.6 && t < 4.6) smokeS.emit(new Vector3(4.2, H * 0.75 + 0.6, -19.4), 3, wind, 1.6);
      smokeN.update(dt, 6);
      smokeS.update(dt, 6);
      // Then night, and remembrance.
      dark = smooth(3.8, 5.0, t);
      if (scene.background === bg) bg.dispose();
      scene.background = dayTop.clone().lerp(nightTop, dark);
      (scene.fog as { color: Color }).color.set('#FFFFFF').lerp(new Color('#1b2238'), dark);
      hemi.intensity = 1.1 * (1 - dark) + 0.12;
      sunlight.intensity = 2.0 * (1 - dark);
      if (dark > 0.6) {
        towers.visible = false;
        smokeN.points.visible = smokeS.points.visible = false;
        for (const m of facades) {
          if (m.map !== night) {
            const r = m.map!.repeat.clone();
            m.map = night.clone();
            m.map.repeat.copy(r);
            m.emissive.set('#ffffff');
            m.emissiveMap = m.map;
            m.emissiveIntensity = 0.9;
            m.needsUpdate = true;
          }
        }
      }
      const tribute = smooth(5.0, 6.4, t);
      for (const b of beams) b.visible = tribute > 0;
      beamMat.opacity = 0.32 * tribute * (0.92 + 0.08 * Math.sin(t * 7));
      tileMat.opacity = 0.9 * tribute;
      const c = smooth(0, 8.5, t);
      // Close, from across the Hudson, the skyline filling the frame; for the
      // Tribute the camera settles low by the water, the lit skyline along the
      // bottom of the frame and the beams rising over it.
      // The move starts in the dark between morning and night, so it eases rather than jumps.
      const low = smooth(4.2, 8.0, t);
      camera.position.set(-24 + 6 * c + 6 * low, 7 + 4 * c - 8.5 * low, 18 - 4 * c + 30 * low);
      camera.lookAt(2, 11 + 7.5 * low, -24);
    },
  };
}


import {
  BoxGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  Vector3,
  Color,
  BufferGeometry,
  Float32BufferAttribute,
  LineSegments,
  LineBasicMaterial,
} from 'three';

import { baseplate, brick, brickShip, figure, mesh, PLATE, plastic, ridge, sky, smoke, smooth, spray, std, studsOn, water } from './kit';
import type { EventScene } from './types';

function sun(scene: Scene, color: string, intensity: number, at: [number, number, number]): DirectionalLight {
  const d = new DirectionalLight(color, intensity);
  d.position.set(...at);
  d.castShadow = true;
  d.shadow.mapSize.set(1024, 1024);
  const c = d.shadow.camera;
  c.left = c.bottom = -40;
  c.right = c.top = 40;
  c.far = 300;
  scene.add(d, d.target);
  return d;
}

// ------------------------------------------------------------ the Mayflower

/** Grey Atlantic swells, the Mayflower under sail, and at last the coast. */
export function mayflower(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#A0A5A9', '#ADC3C0', 25, 130); // overcast: Light Bluish Gray to Light Aqua
  scene.add(new HemisphereLight('#c9d3dc', '#2b3a44', 0.9));
  const light = sun(scene, '#fff1d6', 0.6, [-30, 40, -60]);
  const sea = water(260, '#3a6f8f', 0.85, 90, true);
  scene.add(sea.mesh);
  const s = brickShip({ sails: 'set' });
  s.group.rotation.y = Math.PI / 2; // bow toward the coast (-Z)
  scene.add(s.group);
  // The coast of Cape Cod: green brick hills along the horizon.
  for (let k = 0; k < 18; k++) {
    const hill = brick(10 + (k % 4) * 6, 6, 6 + (k % 5) * 4, k % 2 ? '#4b7a3e' : '#3e6b35');
    hill.position.set(-90 + k * 11, -0.5, -150 - (k % 3) * 6);
    scene.add(hill);
  }
  // Gulls: small V shapes wheeling over the ship.
  const gullGeo = new BufferGeometry();
  gullGeo.setAttribute('position', new Float32BufferAttribute([-0.5, 0.15, 0, 0, 0, 0, 0, 0, 0, 0.5, 0.15, 0], 3));
  const gulls = Array.from({ length: 4 }, (_, k) => {
    const g = new LineSegments(gullGeo, new LineBasicMaterial({ color: '#f2f2f0' }));
    g.userData.phase = k * 1.7;
    scene.add(g);
    return g;
  });
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const fog = scene.fog as { far: number; color: Color };
  return {
    scene,
    camera,
    duration: 7,
    update(t) {
      sea.update(t);
      const z = -t * 2.2;
      const h = (x: number, zz: number) => sea.height(x, zz, t);
      s.group.position.set(0, h(0, z) - 0.6, z);
      // Pitch and roll with the swell under bow, stern and beam.
      s.group.rotation.x = (h(0, z - 6) - h(0, z + 6)) * 0.09;
      s.group.rotation.z = (h(-2, z) - h(2, z)) * 0.18;
      for (const g of gulls) {
        const p = t * 0.6 + g.userData.phase;
        g.position.set(Math.cos(p) * 9, 16 + Math.sin(p * 2) * 1.5, z + Math.sin(p) * 7);
        g.rotation.y = -p;
        g.scale.y = 1 + 0.6 * Math.sin(t * 8 + g.userData.phase);
      }
      // The weather clears and the coast comes out of the haze.
      const clear = smooth(2.5, 6.5, t);
      fog.far = 130 + 120 * clear;
      light.intensity = 0.6 + 1.6 * clear;
      camera.position.set(-16 + t * 0.6, 7.5 - t * 0.2, z + 22);
      camera.lookAt(0, 4, z - 8);
    },
  };
}

// ------------------------------------------------------- the Boston Tea Party

/** Night at Griffin's Wharf: lanterns, and tea chests going over the side. */
export function teaParty(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#6074A1', '#AC78BA', 35, 150); // dusk: Sand Blue to Medium Lavender
  scene.add(new HemisphereLight('#7f93c9', '#2a2a36', 1.25));
  const moon = sun(scene, '#c8d6ff', 1.5, [-40, 50, -40]);
  moon.shadow.mapSize.set(512, 512);
  scene.add(mesh(new SphereGeometry(3, 16, 12), new MeshBasicMaterial({ color: '#f4eed8', fog: false }), -60, 42, -110));
  const sea = water(200, '#2a5a80', 0.14, 70, true);
  scene.add(sea.mesh);
  const s = brickShip({ sails: 'furled', hull: '#8a5a34' });
  scene.add(s.group);
  // Griffin's Wharf alongside: a studded brown plate on brick pilings.
  const wharf = new Group();
  const deckPlate = brick(84, 12, 3, '#7a5432');
  deckPlate.position.set(0, 1.3, -5.6);
  wharf.add(deckPlate);
  for (let x = -16; x <= 16; x += 3) {
    const pile = brick(1, 1, 9, '#5c3a21', false);
    pile.position.set(x, -0.2, -3.5);
    wharf.add(pile);
  }
  scene.add(wharf);
  const lanterns: PointLight[] = [];
  for (const [x, y, z] of [[-6, 3.6, -4.2], [3, 3.6, -4.2], [10, 3.6, -4.2], [-2, 4.2, 0.4], [4.5, 4.0, -0.6]] as [number, number, number][]) {
    const l = new PointLight('#ffb45a', 18, 24, 1.4);
    l.position.set(x, y, z);
    // A lantern: a glowing trans-yellow round brick on a post.
    scene.add(l, mesh(new CylinderGeometry(0.17, 0.17, 0.3, 14), new MeshBasicMaterial({ color: '#ffd48a' }), x, y, z));
    if (z < -3) scene.add(mesh(new CylinderGeometry(0.06, 0.06, 1.8, 8), plastic('#2a2018'), x, y - 1.05, z));
    lanterns.push(l);
  }
  for (let k = 0; k < 10; k++) {
    const f = figure(['#7a4b2a', '#3d5a80', '#8c2f2f', '#4f6b3a'][k % 4]);
    f.group.position.set(-12 + k * 2.6 + Math.sin(k) * 0.6, 1.92, -6.6 - (k % 3) * 0.7);
    scene.add(f.group);
  }
  // The men on deck, and the chests they hoist.
  const crew = Array.from({ length: 5 }, (_, k) => {
    const f = figure(['#8a5a32', '#4f6b3a', '#8c2f2f', '#3d5a80', '#6b4a2b'][k], k % 2 ? null : '#2b2620');
    f.group.position.set(-3.6 + k * 1.8, s.deck + 0.03, 0.8 + (k % 2) * 0.5);
    f.group.rotation.y = -Math.PI / 2; // facing the starboard rail (+Z)
    scene.add(f.group);
    return f;
  });
  // Tea chests: brown 2x2 bricks, stacked on deck.
  const chestMat = plastic('#6b4a2b');
  const chestBrick = () => {
    const c = new Group();
    c.add(mesh(new BoxGeometry(0.78, 0.48, 0.78), chestMat, 0, 0.24));
    c.add(studsOn(2, 2, 0.48, chestMat));
    return c;
  };
  for (let k = 0; k < 8; k++) {
    const c = chestBrick();
    c.position.set(-3 + (k % 4) * 0.82, s.deck + Math.floor(k / 4) * 0.48, -0.6);
    scene.add(c);
  }
  const splash = spray(400, '#cfe3ef', 0.14);
  const leaves = spray(600, '#1a120a', 0.09);
  scene.add(splash.points, leaves.points);
  const thrown = Array.from({ length: 10 }, (_, k) => {
    const m = chestBrick();
    m.visible = false;
    scene.add(m);
    return { m, start: 0.5 + k * 0.6, vel: new Vector3(), landed: false, who: crew[k % crew.length] };
  });
  const camera = new PerspectiveCamera(40, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 7,
    exposure: () => 1.35,
    update(t, dt) {
      sea.update(t);
      s.group.position.y = sea.height(0, 0, t) * 0.4;
      s.group.rotation.x = Math.sin(t * 0.8) * 0.015;
      for (const [i, l] of lanterns.entries()) l.intensity = 17 + Math.sin(t * 9 + i * 2) * 2;
      for (const c of thrown) {
        const since = t - c.start;
        const arm = c.who.right;
        // The heave: arms back, then over.
        arm.rotation.x = since > -0.35 && since < 0.25 ? -2.4 * Math.sin(((since + 0.35) / 0.6) * Math.PI) : 0;
        if (since < 0) continue;
        if (!c.m.visible && !c.landed) {
          c.m.visible = true;
          c.m.position.copy(c.who.group.position).add(new Vector3(0, 1.6, 0.7));
          c.vel.set((Math.random() - 0.5) * 0.8, 3.2, 3.4);
        }
        if (!c.landed) {
          c.vel.y -= 9.8 * dt;
          c.m.position.addScaledVector(c.vel, dt);
          c.m.rotation.x += dt * 4;
          c.m.rotation.z += dt * 2.5;
          const surface = sea.height(c.m.position.x, c.m.position.z, t);
          if (c.m.position.y < surface) {
            c.landed = true;
            splash.burst(c.m.position.clone(), 40, 3.5);
            leaves.burst(c.m.position.clone().setY(surface + 0.05), 50, 0.8);
          }
        } else {
          // Broken open, the chests sink and the tea spreads on the water.
          c.m.position.y -= dt * 0.25;
          c.m.rotation.x += dt * 0.4;
        }
      }
      splash.update(dt, -0.2);
      leaves.update(dt * 0.25, -0.1);
      const k = smooth(0, 7, t);
      camera.position.set(17 - 6 * k, 7.5 - 2.6 * k, 17 - 5 * k);
      camera.lookAt(-0.5, 2.6, 0.5);
    },
  };
}

// ---------------------------------------------- the transcontinental railroad

/**
 * A steam locomotive built like a toy train set: a studded chassis plate on
 * train wheels, a boiler of round bricks with bands, a dome, a smokestack of
 * stacked round bricks (Jupiter's balloon funnel for burning wood, No. 119's
 * straight stack for coal), a brick cab with windows and a studded roof, a
 * headlamp and a slope-brick cowcatcher. Nose toward +X.
 */
function locomotive(kind: 'jupiter' | '119'): Group {
  const g = new Group();
  const jupiter = kind === 'jupiter';
  const boilerC = jupiter ? '#2d4b6e' : '#1c1c1d';
  const trim = '#a3302a';
  const band = plastic('#d4af37');
  const dark = '#3b3d40';
  const at = (o: Group | Mesh, x: number, y: number, z = 0) => {
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  // Train wheels: two pairs of drivers and the leading truck, with grey hubs.
  for (const [x, r] of [[-1.4, 0.62], [0.2, 0.62], [2.2, 0.36], [3.1, 0.36]] as [number, number][]) {
    for (const z of [-0.95, 0.95]) {
      const w = mesh(new CylinderGeometry(r, r, 0.22, 20), plastic(trim), x, r, z);
      w.rotation.x = Math.PI / 2;
      g.add(w);
      const hub = mesh(new CylinderGeometry(r * 0.35, r * 0.35, 0.26, 12), plastic('#a0a5a9'), x, r, z);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
    }
  }
  at(brick(20, 6, 1, dark), 0.2, 0.62); // the chassis, studs up
  // Boiler: round bricks laid end to end, with bands between.
  for (let k = 0; k < 4; k++) {
    const seg = mesh(new CylinderGeometry(0.78, 0.78, 0.86, 24), plastic(boilerC), -0.2 + k * 0.92, 1.6);
    seg.rotation.z = Math.PI / 2;
    g.add(seg);
    if (k < 3) {
      const ring = mesh(new CylinderGeometry(0.8, 0.8, 0.07, 24), band, 0.26 + k * 0.92, 1.6);
      ring.rotation.z = Math.PI / 2;
      g.add(ring);
    }
  }
  // Smokebox door on the front, with its stud.
  const door = mesh(new CylinderGeometry(0.62, 0.62, 0.12, 24), plastic(dark), 3.05, 1.6);
  door.rotation.z = Math.PI / 2;
  g.add(door);
  const knob = mesh(new CylinderGeometry(0.12, 0.12, 0.1, 12), plastic(dark), 3.14, 1.6);
  knob.rotation.z = Math.PI / 2;
  g.add(knob);
  // Steam dome: a round brick topped with a dome.
  at(mesh(new CylinderGeometry(0.36, 0.36, 0.3, 16), band), 0.9, 2.5);
  at(mesh(new SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), band), 0.9, 2.65);
  // Smokestack of stacked round bricks.
  for (let k = 0; k < 2; k++) at(mesh(new CylinderGeometry(0.3, 0.3, 0.36, 16), plastic('#1d1d1e')), 2.6, 2.55 + k * 0.38);
  if (jupiter) {
    // The balloon funnel: round plates widening upward, a cap on top.
    for (const [y, r] of [[3.3, 0.45], [3.45, 0.62], [3.6, 0.75]] as [number, number][]) at(mesh(new CylinderGeometry(r, r, 0.15, 18), plastic('#1d1d1e')), 2.6, y);
    at(mesh(new CylinderGeometry(0.6, 0.75, 0.15, 18), plastic('#3b3d40')), 2.6, 3.75);
  } else {
    at(mesh(new CylinderGeometry(0.3, 0.3, 0.36, 16), plastic('#1d1d1e')), 2.6, 3.31);
    at(mesh(new CylinderGeometry(0.38, 0.38, 0.12, 16), plastic('#3b3d40')), 2.6, 3.55);
  }
  // Headlamp on its brick, trans-yellow lens forward.
  at(brick(2, 2, 3, trim), 3.4, 2.4);
  at(mesh(new CylinderGeometry(0.2, 0.2, 0.06, 14), new MeshBasicMaterial({ color: '#ffe8a8' })), 3.82, 2.64).rotation.z = Math.PI / 2;
  // The cab: bricks with windows, a studded roof.
  const cab = brick(6, 6, 12, jupiter ? '#a3302a' : '#7a1f1f', false);
  at(cab, -2.4, 0.78);
  for (const z of [-1.21, 1.21]) at(mesh(new BoxGeometry(1.2, 0.7, 0.04), plastic('#2a2a2e')), -2.4, 2.3, z);
  at(mesh(new BoxGeometry(0.04, 0.7, 1.2), plastic('#2a2a2e')), -1.19, 2.3);
  at(brick(7, 7, 1, dark), -2.4, 0.78 + 12 * PLATE);
  // Cowcatcher: two slope bricks at the front, low.
  for (const z of [-0.45, 0.45]) {
    const slope = mesh(new CylinderGeometry(0.5, 0.5, 0.85, 3), plastic(trim), 3.75, 0.55, z);
    slope.rotation.x = Math.PI / 2;
    slope.rotation.y = Math.PI / 2;
    g.add(slope);
  }
  return g;
}

/** Promontory Summit: Jupiter and No. 119 meet, and the golden spike goes in. */
export function goldenSpike(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 60, 260); // Bright Light Blue to Light Nougat
  scene.add(new HemisphereLight('#dcebff', '#7a6a4a', 0.9));
  sun(scene, '#fff3dc', 2.2, [30, 60, 25]);
  scene.add(baseplate(300, '#c4ae7a'));
  // Brick mountains behind, and the track: brown brick ties, grey tile rails.
  for (let k = 0; k < 16; k++) {
    const m = brick(12 + (k % 3) * 6, 8, 12 + (k % 4) * 6, k % 2 ? '#8d8b8f' : '#a2a0a3');
    m.position.set(-110 + k * 15, 0, -70 - (k % 3) * 8);
    scene.add(m);
  }
  for (let x = -40; x <= 40; x += 0.8) {
    const tie = brick(1, 6, 1, '#5b4431');
    tie.position.set(x, 0, 0);
    scene.add(tie);
  }
  for (const z of [-0.72, 0.72]) {
    const rail = brick(200, 1, 1, '#8a8c90', false);
    rail.position.set(0, PLATE, z);
    scene.add(rail);
  }
  const jupiter = locomotive('jupiter');
  const no119 = locomotive('119');
  no119.rotation.y = Math.PI;
  scene.add(jupiter, no119);
  const puffs = smoke(500, '#e9e9ea', 1.4);
  scene.add(puffs.points);
  // The crowd, and the man with the maul.
  for (let k = 0; k < 16; k++) {
    const f = figure(['#3a3a3c', '#6b4a2b', '#3d5a80', '#7a2e2e'][k % 4], k % 3 ? '#1f1c18' : '#6b5a3c');
    const side = k % 2 ? 1 : -1;
    f.group.position.set(-6 + (k % 8) * 1.7, 0, side * (3 + (k % 3) * 0.8));
    f.group.rotation.y = side > 0 ? Math.PI : 0;
    scene.add(f.group);
  }
  const driver = figure('#1e1c1a', '#1e1c1a');
  driver.group.position.set(0.2, 0, 1.4);
  driver.group.rotation.y = Math.PI;
  const maul = mesh(new BoxGeometry(0.12, 0.7, 0.12), plastic('#5b4431'), 0, -0.6);
  maul.add(mesh(new BoxGeometry(0.4, 0.18, 0.18), plastic('#777777'), 0, -0.4));
  driver.right.add(maul);
  scene.add(driver.group);
  const spike = mesh(new CylinderGeometry(0.035, 0.02, 0.45, 8), std('#e8c04a', 0.25, 1, { emissive: '#4a3600' }), 0, 0.35, 0.72);
  scene.add(spike);
  const glint = spray(160, '#ffe28a', 0.12, true);
  const hats = spray(80, '#1d1a16', 0.25);
  scene.add(glint.points, hats.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  let struck = false;
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
      const k = smooth(0, 3.2, t);
      jupiter.position.x = -22 + (22 - 4.7) * k;
      no119.position.x = 22 - (22 - 4.7) * k;
      if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) {
        const rate = t < 3.4 ? 3 : 1;
        puffs.emit(new Vector3(jupiter.position.x + 2.6, 3.9, 0), rate, new Vector3(-0.6, 2.4, 0.3), 0.4);
        puffs.emit(new Vector3(no119.position.x - 2.6, 3.7, 0), rate, new Vector3(0.6, 2.2, 0.3), 0.3);
      }
      puffs.update(dt, 3.5);
      // The blow: maul raised, then down on the spike.
      const swing = smooth(3.6, 4.2, t) - smooth(4.2, 4.45, t);
      driver.right.rotation.x = -2.6 * swing;
      spike.position.y = 0.35 - 0.12 * smooth(4.4, 4.5, t);
      if (t > 4.45 && !struck) {
        struck = true;
        glint.burst(new Vector3(0, 0.45, 0.72), 120, 3);
        hats.burst(new Vector3(0, 1.6, 3.4), 30, 5);
        hats.burst(new Vector3(0, 1.6, -3.4), 30, 5);
      }
      glint.update(dt, 0);
      hats.update(dt, 0);
      const c = smooth(0, 7, t);
      camera.position.set(-4 + 12 * c, 6 - 2.2 * c, 24 - 10 * c);
      camera.lookAt(0, 1.6, 0);
    },
  };
}

// --------------------------------------------------- the first powered flight

/**
 * The Wright Flyer as a brick model: two long studded wing plates on round
 * 1x1 struts, a solid brick frame and skids underneath, the engine block,
 * the front elevators on their booms, twin rudders, two spinning 1x6
 * propellers, and Orville as a minifigure lying on the lower wing.
 * Span along Z, nose toward +X.
 */
function wrightFlyer(): { group: Group; props: Group[] } {
  const g = new Group();
  const muslin = '#f2ead6';
  const spruce = '#8a5a32';
  const frame = '#5c3a21';
  const add = (o: Group | Mesh, x = 0, y = 0, z = 0) => {
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  // The base: two skid runners and a solid centre frame the wings sit on.
  for (const z of [-0.8, 0.8]) add(brick(14, 1, 3, frame, false), -0.2, 0, z);
  add(brick(6, 6, 1, frame), 0.2, 0.48, 0);
  // Lower and upper wings: long studded plates, 5 studs deep, 30 wide.
  add(brick(5, 30, 1, muslin), 0, 0.64, 0);
  add(brick(5, 30, 1, muslin), 0, 2.4, 0);
  // Round 1x1 struts between the wings.
  const strutGeo = new CylinderGeometry(0.13, 0.13, 1.6, 12);
  for (const z of [-5.6, -3.8, -1.9, 1.9, 3.8, 5.6]) {
    for (const x of [-0.8, 0.8]) add(mesh(strutGeo, plastic(spruce)) as unknown as Group, x, 1.6, z);
  }
  // Engine block and radiator on the lower wing, beside the pilot.
  add(brick(2, 2, 3, '#6b6e72'), -0.2, 0.8, 1.0);
  add(brick(1, 2, 2, '#3b3d40', false), -0.2, 1.28, 1.0);
  // Front elevators: two plates on brick booms reaching forward.
  for (const z of [-0.6, 0.6]) add(brick(9, 1, 1, spruce, false), 2.2, 0.85, z);
  add(brick(2, 11, 1, muslin), 3.9, 1.0, 0);
  add(brick(2, 11, 1, muslin), 3.9, 1.55, 0);
  for (const z of [-1.8, 1.8]) add(brick(1, 1, 4, spruce, false), 3.9, 1.0, z);
  // Twin rudders on booms behind.
  for (const z of [-0.6, 0.6]) add(brick(8, 1, 1, spruce, false), -2.6, 1.2, z);
  for (const z of [-0.35, 0.35]) {
    const rudder = add(brick(2, 1, 10, muslin, false), -4.2, 1.1, z);
    rudder.rotation.y = 0;
  }
  // Two pusher propellers: 1x6 plates turning on axles behind the wings.
  const props = [-1.7, 1.7].map((z) => {
    const hub = new Group();
    hub.position.set(-1.0, 1.55, z);
    const blade = brick(1, 6, 1, spruce, false);
    blade.rotation.x = Math.PI / 2;
    blade.position.y = -PLATE / 2;
    hub.add(blade);
    g.add(hub);
    return hub;
  });
  // Orville, lying prone on top of the lower wing at the controls, head
  // forward - in a bright jacket so he reads against the wing.
  const pilot = figure('#3d5a80', '#2a2622', '#2f2a26');
  pilot.group.rotation.z = -Math.PI / 2;
  pilot.group.position.set(-0.55, 1.08, -0.5);
  pilot.left.rotation.x = -Math.PI / 2;
  pilot.right.rotation.x = -Math.PI / 2;
  g.add(pilot.group);
  return { group: g, props };
}

/** Kitty Hawk, 17 December 1903: the Flyer leaves its rail and flies. */
export function firstFlight(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 280);
  scene.add(new HemisphereLight('#e4ecf4', '#9a8a68', 1.0));
  sun(scene, '#fff4e2', 1.7, [-20, 50, 30]);
  // A sand baseplate, the dunes behind built up in tan bricks.
  scene.add(baseplate(260, '#dcc89a'));
  for (let k = 0; k < 14; k++) {
    const d = brick(6 + (k % 4) * 3, 4 + (k % 3) * 2, 3 * (1 + (k % 3)), k % 2 ? '#c9b07e' : '#d6be8c');
    d.position.set(-40 + k * 7, 0, 18 + (k % 4) * 4); // beyond the Flyer, as seen from the camera
    scene.add(d);
  }
  scene.add(ridge(520, 14, 110, '#c7b387', 2)); // Kill Devil Hill in the distance
  const railBrick = brick(45, 1, 1, '#5c3a21');
  railBrick.position.set(1, 0, 0);
  scene.add(railBrick); // the 60-ft launch rail
  const flyer = wrightFlyer();
  scene.add(flyer.group);
  const wilbur = figure('#3d4f6b', '#2a2622', '#2f2a26');
  scene.add(wilbur.group);
  const sand = smoke(300, '#d9c79f', 0.7);
  scene.add(sand.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
      for (const p of flyer.props) p.rotation.x += dt * 32;
      // Along the rail, off it, about 12 seconds' worth of flight compressed.
      const roll = smooth(0.2, 1.6, t);
      const x = -8 + 9 * roll + Math.max(0, t - 1.6) * 6.2;
      const air = smooth(1.3, 2.4, t) - smooth(5.6, 6.5, t);
      const y = 0.15 + 2.6 * air + Math.sin(t * 3.1) * 0.35 * air;
      flyer.group.position.set(x, y + 0.16, 0);
      flyer.group.rotation.z = (Math.cos(t * 3.1) * 0.08 + 0.05) * air;
      if (air > 0.05 && air < 0.5 && Math.random() < 0.6) sand.emit(new Vector3(x - 2, 0.2, (Math.random() - 0.5) * 6), 2, new Vector3(-2, 0.6, 0));
      sand.update(dt, 2);
      // Wilbur runs alongside at the wingtip, then stops to watch.
      const run = Math.min(x, 2 + t * 1.2);
      wilbur.group.position.set(run, 0, -7.2);
      wilbur.group.rotation.y = -Math.PI / 2;
      const stride = Math.sin(t * 12) * (t < 3 ? 0.8 : 0);
      wilbur.left.rotation.x = stride;
      wilbur.right.rotation.x = t < 3 ? -stride : -2.6;
      // From a little above, so the pilot on the wing is in view.
      camera.position.set(x - 5.5, y + 4.6, -13);
      camera.lookAt(x + 0.3, y + 0.9, 0);
    },
  };
}


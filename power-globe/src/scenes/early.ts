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
import { barrel, clothFlag, crate, dog, facing, FLAGS, graze, horse, idle, legs, person, pull, row, rowboat, stride as walk, tent, tool, wagon, wave, type Fig } from './more';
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
  // On deck: the Pilgrims crowding the port rail to see land, the master at
  // the whipstaff on the stern castle, a seaman in the bow, casks and a crate.
  const castle = 0.4 + 6 * 3 * PLATE;
  const pilgrims: Fig[] = [];
  [[-3.4, -1.5], [-2.4, -1.7], [-1.3, -1.0], [0.2, -1.7], [1.4, -1.5], [2.6, -1.4], [-2.0, -0.6], [0.9, -0.5]].forEach(([x, z], k) => {
    const f = person(s.group, ['#3a3530', '#6C6E68', '#FFFFFF', '#AA7D55', '#3a3530', '#6074A1', '#FFFFFF', '#AA7D55'][k], k % 3 === 2 ? '#FFFFFF' : '#2b2620', '#3a3530', x, s.deck + 0.03, z, Math.PI / 2 + (k % 2 ? 0.5 : -0.6));
    if (k === 6) f.group.scale.setScalar(0.72); // a child
    pilgrims.push(f);
  });
  const master = person(s.group, '#24305e', '#2b2620', '#3a3530', -6.2, castle + 0.03, 0, Math.PI / 2);
  const bosun = person(s.group, '#FF698F', null, '#6074A1', 5.4, s.deck + 0.03, 0.4, Math.PI / 2);
  // (The casks stand on the main deck, forward of the stern castle's face at x -4.)
  for (const [x, z] of [[-3.45, 1.3], [-3.45, 0.55], [3.6, 1.4]]) {
    const b = barrel();
    b.position.set(x, s.deck, z);
    s.group.add(b);
  }
  const box = crate(2, 2, '#E4CD9E');
  box.position.set(2.4, s.deck, 1.3);
  s.group.add(box);
  // The red-cross ensign on the stern, and a long pennant at the main truck.
  const ensign = clothFlag(FLAGS.george(), 1.8, 1.1, 2.6);
  ensign.group.position.set(-7.0, castle, 0);
  ensign.group.rotation.y = Math.PI;
  s.group.add(ensign.group);
  const pennant = clothFlag(FLAGS.plain('#FF698F'), 3.2, 0.3, 0);
  pennant.group.position.set(-0.6, s.deck + 12, 0);
  pennant.group.rotation.y = Math.PI;
  s.group.add(pennant.group);
  // Dolphins leaping alongside: grey brick bodies with a dorsal fin.
  const dolphins = [0, 1, 2].map((k) => {
    const d = new Group();
    const body = mesh(new BoxGeometry(0.5, 0.42, 1.7), plastic('#A0A5A9'), 0, 0, 0);
    body.add(mesh(new BoxGeometry(0.12, 0.4, 0.4), plastic('#A0A5A9'), 0, 0.36, -0.1).rotateX(-0.5));
    body.add(mesh(new BoxGeometry(0.7, 0.1, 0.32), plastic('#A0A5A9'), 0, 0, -0.95));
    body.add(mesh(new BoxGeometry(0.22, 0.18, 0.4), plastic('#A0A5A9'), 0, -0.04, 1.0));
    body.add(mesh(new BoxGeometry(0.42, 0.1, 1.5), plastic('#FFFFFF'), 0, -0.2, 0.05));
    d.add(body);
    d.userData.phase = k * 0.7;
    scene.add(d);
    return d;
  });
  // Bow spray as she shoulders into the swell.
  const bowSpray = spray(240, '#eef6f8', 0.22);
  scene.add(bowSpray.points);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 600);
  const fog = scene.fog as { far: number; color: Color };
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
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
      // Land sighted: they turn to it, point, and wave hats.
      idle(pilgrims, t, 0.4 * (1 - clear) + 0.1);
      for (const [k, f] of pilgrims.entries()) {
        if (k % 3 === 0) wave(f, t, smooth(3.4 + k * 0.1, 3.9 + k * 0.1, t));
        else if (k % 3 === 1) f.right.rotation.x = -1.6 * smooth(3.2, 3.8, t); // pointing
      }
      master.left.rotation.x = master.right.rotation.x = -1.2 + 0.1 * Math.sin(t * 1.3);
      master.group.rotation.y = Math.PI / 2 + 0.2 * Math.sin(t * 0.6);
      bosun.right.rotation.x = -0.8 + 0.8 * Math.sin(t * 2.4);
      ensign.update(t, 1.3);
      pennant.update(t * 1.4, 1.5);
      for (const d of dolphins) {
        // Leaps in arcs beside the bow, under and up again.
        const ph = ((t * 0.7 + d.userData.phase) % 1.6) / 1.6;
        const dzz = z - 4 - ph * 10 - d.userData.phase * 2;
        const dx = -4.6 - d.userData.phase * 2.2;
        const lift = Math.sin(ph * Math.PI);
        d.position.set(dx, h(dx, dzz) - 0.9 + 1.5 * lift, dzz);
        d.rotation.set(Math.cos(ph * Math.PI) * 0.55, Math.PI, 0);
        d.visible = ph < 0.98;
      }
      if (Math.random() < 0.5) bowSpray.burst(new Vector3((Math.random() - 0.5) * 2, h(0, z - 7) + 0.3, z - 7.6), 4, 2.2);
      bowSpray.update(dt, h(0, z - 7) - 0.3);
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
  const deckPlate = brick(84, 26, 3, '#7a5432'); // deep enough to carry the warehouses too
  deckPlate.position.set(0, 1.3, -8.4);
  wharf.add(deckPlate);
  for (let x = -16; x <= 16; x += 3) {
    const pile = brick(1, 1, 9, '#5c3a21', false);
    pile.position.set(x, -0.2, -3.5);
    wharf.add(pile);
  }
  scene.add(wharf);
  const lanterns: PointLight[] = [];
  for (const [x, y, z] of [[-6, 3.6, -4.2], [3, 3.6, -4.2], [11.6, 3.6, -4.2], [-0.6, 4.2, 0.33], [4.0, 4.0, -0.33]] as [number, number, number][]) {
    const l = new PointLight('#ffb45a', 18, 24, 1.4);
    l.position.set(x, y, z);
    // A lantern: a glowing trans-yellow round brick on a post (or hung on a mast).
    scene.add(l, mesh(new CylinderGeometry(0.17, 0.17, 0.3, 14), new MeshBasicMaterial({ color: '#ffd48a' }), x, y, z));
    if (z < -3) scene.add(mesh(new CylinderGeometry(0.06, 0.06, 1.8, 8), plastic('#2a2018'), x, y - 1.05, z));
    lanterns.push(l);
  }
  const onlookers: Fig[] = [];
  for (let k = 0; k < 10; k++) {
    const f = figure(['#7a4b2a', '#3d5a80', '#8c2f2f', '#4f6b3a'][k % 4]);
    f.group.position.set(-12 + k * 2.6 + Math.sin(k) * 0.6, 1.78, -6.6 - (k % 3) * 0.7);
    f.group.userData.ry = 0;
    f.group.userData.phase = k * 1.3;
    scene.add(f.group);
    onlookers.push(f);
  }
  // More of Boston come down to watch, quietly - a few with lanterns of their own.
  for (let k = 0; k < 8; k++) {
    const x = -15 + k * 4.1;
    const f = person(scene, ['#E4ADC8', '#AC78BA', '#6074A1', '#AA7D55'][k % 4], k % 2 ? '#2b2620' : null, '#3a3530', x, 1.78, -4.2 - (k % 2) * 0.5, 0);
    if (k % 3 === 0) {
      const lamp = mesh(new BoxGeometry(0.16, 0.22, 0.16), new MeshBasicMaterial({ color: '#ffd48a' }), 0.07, -0.5, 0.12);
      f.right.add(lamp);
    }
    onlookers.push(f);
  }
  // Warehouses along the wharf: brick fronts, lit windows, smoking chimneys.
  const chimneys: Vector3[] = [];
  const litMat = new MeshBasicMaterial({ color: '#F8BB3D' });
  const darkPane = plastic('#2a3140');
  for (let k = 0; k < 5; k++) {
    const x = -14 + k * 7;
    const w = 14 + (k % 2) * 2;
    const hp = 18 + (k % 3) * 3;
    const shop = brick(w, 10, hp, ['#FF698F', '#AA7D55', '#E4CD9E', '#FF698F', '#AA7D55'][k], false);
    shop.position.set(x, 1.78, -10.6);
    scene.add(shop);
    const roof = mesh(new CylinderGeometry(2.4, 2.4, w * 0.4, 3), plastic('#6C6E68'), x, 1.78 + hp * PLATE + 0.9, -10.6);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 6;
    roof.scale.set(1, 1, 0.55);
    scene.add(roof);
    for (let j = 0; j < 3; j++) {
      for (let r = 0; r < 2; r++) {
        scene.add(mesh(new BoxGeometry(0.6, 0.8, 0.06), (j + r + k) % 3 ? litMat : darkPane, x - 1.8 + j * 1.8, 2.8 + r * 1.3, -8.58));
      }
    }
    const ch = brick(2, 2, 6, '#6C6E68', false);
    ch.position.set(x + 1.6, 1.78 + hp * PLATE + 0.8, -11.4);
    scene.add(ch);
    chimneys.push(new Vector3(x + 1.6, 1.78 + hp * PLATE + 1.9, -11.4));
  }
  const chimneySmoke = smoke(150, '#9a97a8', 1.6);
  scene.add(chimneySmoke.points);
  // Barrels and crates on the wharf, a handcart, a dog.
  // (Set between the watchers, not in among them.)
  for (const [x, z] of [[-9.8, -7.9], [-9.1, -8.2], [5.6, -8.2], [13, -7.4], [13.7, -7.8]]) {
    const b = barrel(x > 0 ? '#AA7D55' : '#E4CD9E');
    b.position.set(x, 1.78, z);
    scene.add(b);
  }
  for (const [x, z] of [[-4.5, -7.8], [10.4, -8.0]]) {
    const c = crate(2, 2, '#AA7D55');
    c.position.set(x, 1.78, z);
    scene.add(c);
  }
  const cart = wagon('#AA7D55');
  cart.group.position.set(-15, 1.78, -6.6); // on the wharf, not over its end
  cart.group.rotation.y = 0.3;
  scene.add(cart.group);
  const hound = dog('#F6D7B3');
  hound.group.position.set(2.4, 1.78, -3.85); // beside the watchers, not inside one
  scene.add(hound.group);
  // The other tea ships, Eleanor and Beaver, moored along the wharf; a skiff between.
  for (const x of [-26, 26]) {
    const o = brickShip({ sails: 'furled', hull: '#7a4a28' });
    o.group.position.set(x, 0, 0.6);
    o.group.scale.setScalar(0.85);
    scene.add(o.group);
  }
  const skiff = rowboat();
  const SKIFF_R = 0.4;
  skiff.group.rotation.y = SKIFF_R;
  scene.add(skiff.group);
  const skiffMen = [-0.4, 0.5].map((x) => {
    const f = figure(x < 0 ? '#3a3530' : '#6074A1', '#2b2620');
    f.group.children[0].visible = f.group.children[1].visible = false; // seated, legs in the boat
    f.group.position.set(x, skiff.seat - 0.52, 0); // hips on the thwart
    f.group.rotation.y = -Math.PI / 2;
    skiff.group.add(f.group);
    return f;
  });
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
      idle(onlookers, t, 0.45);
      // Each splash draws a cheer from some of the watchers.
      for (const [k, f] of onlookers.entries()) if (k % 3 === 1) wave(f, t, smooth(1.4 + k * 0.15, 1.8 + k * 0.15, t));
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) for (const c of chimneys) chimneySmoke.emit(c, 1, new Vector3(0.5, 1.0, 0.2), 0.3);
      chimneySmoke.update(dt, 5);
      hound.tail.rotation.y = Math.sin(t * 12) * 0.5;
      hound.head.rotation.y = Math.sin(t * 0.9) * 0.5;
      // The skiff pulls slowly ahead along its own heading, bow first, both men in stroke.
      const sx = 8.2 + Math.cos(SKIFF_R) * t * 0.35;
      const sz = 5.5 - Math.sin(SKIFF_R) * t * 0.35;
      skiff.group.position.set(sx, sea.height(sx, sz, t) * 0.5 - 0.05, sz);
      skiff.group.rotation.z = Math.sin(t * 1.3) * 0.06;
      row(skiff.oars, t, 3);
      for (const f of skiffMen) pull(f, t, 3);
      for (const c of thrown) {
        const since = t - c.start;
        const arm = c.who.right;
        // The heave: arms back, then over.
        arm.rotation.x = since > -0.35 && since < 0.25 ? -2.4 * Math.sin(((since + 0.35) / 0.6) * Math.PI) : 0;
        if (since < 0) continue;
        if (!c.m.visible && !c.landed) {
          c.m.visible = true;
          // From his hands above his head, already clear of the deck edge's height.
          c.m.position.copy(c.who.group.position).add(new Vector3(0, 1.4, 0.6));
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
function locomotive(kind: 'jupiter' | '119'): { group: Group; wheels: { m: Mesh; r: number }[] } {
  const g = new Group();
  const wheels: { m: Mesh; r: number }[] = [];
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
  // Train wheels: two pairs of drivers and the leading truck, with grey hubs
  // and a crank pin, so you can see them turn. They sit on the rails (z ±0.72).
  // (Drivers small enough to clear the boiler, set forward of the cab; the
  // truck wheels behind the cowcatcher; a narrow frame between the wheels.)
  for (const [x, r] of [[-0.75, 0.55], [0.55, 0.55], [2.0, 0.36], [2.8, 0.36]] as [number, number][]) {
    for (const z of [-0.72, 0.72]) {
      const w = mesh(new CylinderGeometry(r, r, 0.2, 20), plastic(trim), x, r, z) as Mesh;
      w.rotation.x = Math.PI / 2;
      w.add(mesh(new CylinderGeometry(r * 0.35, r * 0.35, 0.24, 12), plastic('#a0a5a9')));
      w.add(mesh(new BoxGeometry(0.1, 0.08, 0.1), plastic('#a0a5a9'), r * 0.62, Math.sign(z) * 0.13, 0));
      g.add(w);
      wheels.push({ m: w, r });
    }
  }
  at(brick(20, 3, 1, dark), 0.2, 0.62); // the chassis, studs up, inside the wheels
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
  at(cab, -2.6, 0.78);
  for (const z of [-1.21, 1.21]) at(mesh(new BoxGeometry(1.2, 0.7, 0.04), plastic('#2a2a2e')), -2.6, 2.3, z);
  at(mesh(new BoxGeometry(0.04, 0.7, 1.2), plastic('#2a2a2e')), -1.39, 2.3);
  at(brick(7, 7, 1, dark), -2.6, 0.78 + 12 * PLATE);
  // Cowcatcher: two slope bricks at the front, low.
  for (const z of [-0.45, 0.45]) {
    const slope = mesh(new CylinderGeometry(0.5, 0.5, 0.85, 3), plastic(trim), 3.75, 0.55, z);
    slope.rotation.x = Math.PI / 2;
    slope.rotation.y = Math.PI / 2;
    g.add(slope);
  }
  return { group: g, wheels };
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
  const jupiterL = locomotive('jupiter');
  const no119L = locomotive('119');
  const jupiter = jupiterL.group;
  const no119 = no119L.group;
  no119.rotation.y = Math.PI;
  // Wheels on the rail heads, not sunk through the rails to the ground.
  jupiter.position.y = no119.position.y = 2 * PLATE;
  scene.add(jupiter, no119);
  const puffs = smoke(500, '#e9e9ea', 1.4);
  scene.add(puffs.points);
  // The crowd, and the man with the maul.
  const crowd: Fig[] = [];
  for (let k = 0; k < 16; k++) {
    const f = figure(['#3a3a3c', '#6b4a2b', '#3d5a80', '#7a2e2e'][k % 4], k % 3 ? '#1f1c18' : '#6b5a3c');
    const side = k % 2 ? 1 : -1;
    f.group.position.set(-6 + (k % 8) * 1.7, 0, side * (3 + (k % 3) * 0.8));
    f.group.rotation.y = side > 0 ? Math.PI : 0;
    f.group.userData.ry = f.group.rotation.y;
    f.group.userData.phase = k * 1.1;
    scene.add(f.group);
    crowd.push(f);
  }
  // More railroaders and onlookers further along, and the work gangs who laid the track
  // (Central Pacific's Chinese crews on one side, Union Pacific's Irish on the other).
  const gangs: Fig[] = [];
  for (let k = 0; k < 10; k++) {
    const side = k < 5 ? -1 : 1;
    const x = side < 0 ? 8 + (k % 5) * 1.3 : -14 + (k % 5) * 1.3;
    const z = side * (3.4 + (k % 2) * 0.9);
    const f = person(scene, side < 0 ? '#6074A1' : '#AA7D55', side < 0 ? '#E4CD9E' : '#3a3530', '#3a3530', x, 0, z, facing(x, z, 0, 0));
    if (side < 0) {
      // Wide conical hats of woven straw.
      f.group.add(mesh(new CylinderGeometry(0.06, 0.42, 0.22, 14), plastic('#E4CD9E'), 0, 1.62));
    }
    tool(f, k % 2 ? 'shovel' : 'pick');
    f.right.rotation.x = -0.4;
    gangs.push(f);
  }
  // Andrew Russell, the photographer, at his tripod camera.
  const russell = person(scene, '#3a3530', '#3a3530', '#3a3530', 7.6, 0, 6.2, facing(7.6, 6.2, 0, 0));
  const cam = new Group();
  for (const r of [0, 2.1, 4.2]) {
    const leg = mesh(new CylinderGeometry(0.03, 0.03, 1.4, 6), plastic('#AA7D55'), Math.cos(r) * 0.25, 0.68, Math.sin(r) * 0.25);
    leg.rotation.set(Math.sin(r) * 0.3, 0, -Math.cos(r) * 0.3);
    cam.add(leg);
  }
  // (The lens on the side away from Russell, toward the engines.)
  cam.add(mesh(new BoxGeometry(0.5, 0.45, 0.6), plastic('#3a3530'), 0, 1.5, 0), mesh(new CylinderGeometry(0.12, 0.12, 0.2, 10), plastic('#6C6E68'), 0, 1.5, 0.38).rotateX(Math.PI / 2));
  cam.position.set(7.1, 0, 5.5);
  cam.rotation.y = facing(7.6, 6.2, 0, 0);
  scene.add(cam);
  russell.left.rotation.x = russell.right.rotation.x = -1.3;
  // The telegrapher at his table by the track: one word, DONE, to the nation.
  const table = brick(3, 2, 5, '#AA7D55');
  table.position.set(-3.6, 0, 5.4);
  scene.add(table);
  const operator = person(scene, '#FFFFFF', null, '#3a3530', -3.6, 0, 6.3, Math.PI);
  const key = mesh(new BoxGeometry(0.3, 0.1, 0.2), plastic('#6C6E68'), -3.6, 5 * PLATE + 0.12, 5.4);
  scene.add(key);
  // Telegraph poles beside the line, with their wires.
  const wire: number[] = [];
  for (let x = -40; x <= 40; x += 8) {
    const pole = new Group();
    pole.add(mesh(new CylinderGeometry(0.1, 0.12, 5, 8), plastic('#5c3a21'), 0, 2.5));
    pole.add(brick(1, 5, 1, '#5c3a21', false).translateY(4.6));
    pole.position.set(x, 0, -6.5);
    scene.add(pole);
    if (x < 40) for (const dz of [-0.6, 0.6]) wire.push(x, 4.75, -6.5 + dz, x + 8, 4.75, -6.5 + dz);
  }
  const wireGeo = new BufferGeometry();
  wireGeo.setAttribute('position', new Float32BufferAttribute(wire, 3));
  scene.add(new LineSegments(wireGeo, new LineBasicMaterial({ color: '#2b2620' })));
  // Flags on both engines' headlamps, and a big one on a pole by the spike.
  const flags = [jupiter, no119].map((loco) => {
    const fl = clothFlag(FLAGS.stars(5, 7), 0.9, 0.55, 1.2);
    fl.group.position.set(3.4, 2.9, 0.6);
    loco.add(fl.group);
    return fl;
  });
  const bigFlag = clothFlag(FLAGS.stars(5, 7), 2.4, 1.5, 6);
  bigFlag.group.position.set(-1.2, 0, -4.4);
  scene.add(bigFlag.group);
  // Horses, a wagon, and the tent town behind.
  const mounts = [[-10, 7, 2.8], [12, -8, 0.4]].map(([x, z, r], k) => {
    const h = horse(k ? '#3a3530' : '#AA7D55', k ? '#3a3530' : '#F6D7B3');
    h.group.position.set(x, 0, z);
    h.group.rotation.y = r;
    scene.add(h.group);
    return h;
  });
  const cart = wagon('#AA7D55', true);
  cart.group.position.set(-12, 0, 9.5);
  cart.group.rotation.y = 0.2;
  scene.add(cart.group);
  for (let k = 0; k < 6; k++) {
    const tn = tent(k % 2 ? '#FFFFFF' : '#F6D7B3', 2.2, 2.8);
    tn.position.set(-18 + k * 5.5, 0, -13 - (k % 2) * 2.5);
    scene.add(tn);
  }
  for (let k = 0; k < 4; k++) {
    const b = barrel();
    b.position.set(10.5 + (k % 2) * 0.75, 0, 5.6 + Math.floor(k / 2) * 0.7);
    scene.add(b);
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
      // The wheels roll with the distance run (both engines run forward, nose first).
      const run = (22 - 4.7) * k;
      for (const w of [...jupiterL.wheels, ...no119L.wheels]) w.m.rotation.y = -run / w.r;
      if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) {
        const rate = t < 3.4 ? 3 : 1;
        puffs.emit(new Vector3(jupiter.position.x + 2.6, 3.9 + 2 * PLATE, 0), rate, new Vector3(-0.6, 2.4, 0.3), 0.4);
        puffs.emit(new Vector3(no119.position.x - 2.6, 3.7 + 2 * PLATE, 0), rate, new Vector3(0.6, 2.2, 0.3), 0.3);
      }
      puffs.update(dt, 3.5);
      // The blow: maul resting by the spike, raised high, then down on its head
      // (at -0.85 the maul's head meets the spike, a step in front of him).
      const swing = smooth(3.6, 4.2, t) - smooth(4.2, 4.45, t);
      driver.right.rotation.x = -0.85 - 1.9 * swing;
      spike.position.y = 0.35 - 0.12 * smooth(4.4, 4.5, t);
      if (t > 4.45 && !struck) {
        struck = true;
        glint.burst(new Vector3(0, 0.45, 0.72), 120, 3);
        hats.burst(new Vector3(0, 1.6, 3.4), 30, 5);
        hats.burst(new Vector3(0, 1.6, -3.4), 30, 5);
      }
      glint.update(dt, 0);
      hats.update(dt, 0);
      // Before the blow, the crowd shuffles and looks round; after it, they cheer.
      const cheer = smooth(4.45, 4.8, t);
      idle(crowd, t, 0.4 * (1 - cheer));
      idle(gangs, t, 0.3);
      for (const [k, f] of crowd.entries()) wave(f, t, cheer, k % 2 === 0);
      for (const [k, f] of gangs.entries()) {
        f.right.rotation.x = cheer > 0.5 ? -2.6 : -0.4;
        if (cheer > 0.5) f.right.rotation.z = 0.3 * Math.sin(t * 8 + k);
      }
      // Russell takes the picture as the engines meet; the telegrapher taps out DONE.
      russell.group.rotation.y = russell.group.userData.ry + 0.15 * Math.sin(t * 0.8);
      operator.right.rotation.x = -1.3 + (t > 4.45 && t < 6 ? 0.15 * Math.max(0, Math.sin(t * 30)) : 0);
      operator.left.rotation.x = -1.3;
      key.rotation.z = t > 4.45 && t < 6 ? 0.06 * Math.max(0, Math.sin(t * 30)) : 0;
      for (const f of flags) f.update(t, 1.2);
      bigFlag.update(t);
      for (const [k, h] of mounts.entries()) graze(h, t, k * 2);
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
function wrightFlyer(): { group: Group; props: Group[]; dolly: Group } {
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
  // Two pusher propellers: 1x5 plates turning on axles behind the wings -
  // far enough aft to clear the wings' trailing edge, and outboard enough
  // that the tips clear the rudder booms.
  const props = [-1.9, 1.9].map((z) => {
    const hub = new Group();
    hub.position.set(-1.35, 1.55, z);
    hub.add(mesh(new CylinderGeometry(0.05, 0.05, 0.5, 8), plastic(frame), 0.25, 0).rotateZ(Math.PI / 2)); // the shaft
    const blade = brick(1, 5, 1, spruce, false);
    blade.rotation.x = Math.PI / 2;
    blade.position.y = -PLATE / 2;
    hub.add(blade);
    g.add(hub);
    return hub;
  });
  // Orville, lying prone (face down) on top of the lower wing at the controls,
  // head forward, hands out to the lever - in a bright jacket so he reads
  // against the wing. His back is up and his chest rests on the studs.
  const pilot = figure('#3d5a80', '#2a2622', '#2f2a26');
  pilot.group.rotation.order = 'ZYX';
  pilot.group.rotation.set(0, Math.PI / 2, -Math.PI / 2);
  pilot.group.position.set(-0.85, 0.64 + PLATE + 0.07 + 0.14, -0.05); // between the elevator booms
  pilot.left.rotation.x = -2.9;
  pilot.right.rotation.x = -2.9;
  g.add(pilot.group);
  // The launching dolly: a little truck that rides the rail under the frame
  // and is left behind on it when the Flyer lifts off.
  const dolly = new Group();
  dolly.add(mesh(new BoxGeometry(0.7, 0.25, 0.36), plastic(frame), 0, 0.125));
  for (const x of [-0.22, 0.22]) dolly.add(mesh(new CylinderGeometry(0.07, 0.07, 0.42, 10), plastic('#6C6E68'), x, 0.07, 0).rotateX(Math.PI / 2));
  return { group: g, props, dolly };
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
  scene.add(flyer.group, flyer.dolly);
  const RAIL_TOP = PLATE + 0.07;
  const wilbur = figure('#3d4f6b', '#2a2622', '#2f2a26');
  scene.add(wilbur.group);
  // The camp at Kill Devil Hills: the hangar for the Flyer, the living shed
  // with its stovepipe, a woodpile and a water barrel.
  const camp = new Group();
  const hangar = brick(30, 12, 15, '#AA7D55', false);
  hangar.position.set(-14, 0, 12);
  const hangarRoof = mesh(new CylinderGeometry(3.4, 3.4, 12.6, 3), plastic('#6C6E68'), -14, 15 * PLATE + 1.2, 12);
  hangarRoof.rotation.z = Math.PI / 2;
  hangarRoof.rotation.x = Math.PI / 6;
  hangarRoof.scale.set(1, 1, 0.5);
  const shed = brick(16, 10, 15, '#E4CD9E', false);
  shed.position.set(-4, 0, 13);
  const shedRoof = brick(18, 12, 1, '#6C6E68');
  shedRoof.position.set(-4, 15 * PLATE, 13);
  const pipe = mesh(new CylinderGeometry(0.12, 0.12, 1.4, 8), plastic('#3a3530'), -2.2, 15 * PLATE + 0.8, 13.6);
  camp.add(hangar, hangarRoof, shed, shedRoof, pipe);
  for (const x of [-12, -16]) camp.add(mesh(new BoxGeometry(3, 2, 0.08), plastic('#5c3a21'), x, 1.1, 9.6)); // hangar doors
  camp.add(mesh(new BoxGeometry(0.9, 0.8, 0.08), plastic('#2a3140'), -5.6, 1.4, 11.0), mesh(new BoxGeometry(0.9, 1.6, 0.08), plastic('#5c3a21'), -3, 0.8, 11.0));
  const pile = barrel('#AA7D55');
  pile.position.set(-6.6, 0, 10.4);
  camp.add(pile);
  scene.add(camp);
  const stove = smoke(80, '#d8d8d8', 0.9);
  scene.add(stove.points);
  // The five witnesses from the lifesaving station, John Daniels at Orville's
  // camera on its tripod - he took the famous photograph.
  // (The two who will run after it stand forward, in lanes clear of the
  // others, the camera and the grass.)
  const witnesses = [[-10.0, 5.5], [-11.2, 4.5], [-6.2, 6.8], [-10.4, 7.6]].map(([x, z], k) =>
    person(scene, ['#6074A1', '#3a3530', '#6074A1', '#AA7D55'][k], k % 2 ? '#3a3530' : '#6074A1', '#3a3530', x, 0, z, facing(x, z, -2, 0))
  );
  const daniels = person(scene, '#6074A1', '#6074A1', '#3a3530', -2.6, 0, 7.4, Math.PI);
  daniels.left.rotation.x = daniels.right.rotation.x = -1.3;
  const tripod = new Group();
  for (const r of [0, 2.1, 4.2]) {
    const leg = mesh(new CylinderGeometry(0.03, 0.03, 1.4, 6), plastic('#AA7D55'), Math.cos(r) * 0.25, 0.68, Math.sin(r) * 0.25);
    leg.rotation.set(Math.sin(r) * 0.3, 0, -Math.cos(r) * 0.3);
    tripod.add(leg);
  }
  tripod.add(mesh(new BoxGeometry(0.45, 0.4, 0.5), plastic('#3a3530'), 0, 1.5, 0));
  tripod.position.set(-2.6, 0, 6.6);
  scene.add(tripod);
  // Along the flight path: tufts of beach grass, a sand fence, and the
  // Kill Devil Hills lifesaving station the witnesses came from.
  for (let k = 0; k < 36; k++) {
    // (No taller than 3 plates, so the lower wing clears them as it lands.)
    const tuft = brick(1, 1, 2 + (k % 2), k % 2 ? '#A0BCAC' : '#DFEEA5', false);
    tuft.position.set(-16 + ((k * 23) % 64) + Math.sin(k) * 1.5, 0, 3 + ((k * 7) % 11));
    scene.add(tuft);
  }
  for (let x = 4; x < 46; x += 1.1) {
    const post = brick(1, 1, 4 + (Math.round(x) % 2), '#AA7D55', false);
    post.position.set(x, 0, 10.5 + Math.sin(x * 0.3) * 0.6);
    scene.add(post);
  }
  const station = new Group();
  station.add(brick(20, 14, 15, '#FFFFFF', false));
  // A stepped roof of dark bricks, and the lookout tower.
  for (let k = 0; k < 3; k++) station.add(brick(22, 14 - k * 4, 3, '#6C6E68', k === 2).translateY((15 + k * 3) * PLATE));
  station.add(brick(3, 3, 12, '#FFFFFF', false).translateY(24 * PLATE).translateX(2.5));
  station.add(mesh(new BoxGeometry(2.4, 2, 0.08), plastic('#FF698F'), -1.5, 1, 2.82));
  station.position.set(40, 0, 24);
  scene.add(station);
  const flagStation = clothFlag(FLAGS.stars(4, 5), 1.4, 0.9, 6);
  flagStation.group.position.set(35, 0, 21);
  scene.add(flagStation.group);
  // The starting dolly at the head of the rail, and the bench the wing rested on.
  const bench = brick(2, 3, 3, '#AA7D55');
  bench.position.set(-9.5, 0, -6.4);
  scene.add(bench);
  const sand = smoke(300, '#d9c79f', 0.7);
  scene.add(sand.points);
  const camera = new PerspectiveCamera(40, aspect, 0.1, 700);
  // Where the Flyer leaves the dolly (it lifts at about t 1.3), and Wilbur's
  // run: with it while it is slow, then at his best pace, easing to a stop.
  const flyerX = (t: number) => {
    const tt = Math.max(0, t - 0.3);
    if (t < 1.9) return -7.4 + (0.5 * 6.2 * tt * tt) / 1.6;
    const u = Math.min(1, Math.max(0, t - 6)); // slowing on the sand after touchdown
    return -7.4 + 0.5 * 6.2 * 1.6 + 6.2 * (Math.min(t, 6) - 1.9) + 6.2 * (u - (u * u) / 2);
  };
  const LIFT_X = flyerX(1.35);
  const TW = 0.3 + (4.5 / 6.2) * 1.6; // when the Flyer reaches his top speed of 4.5
  const wilburX = (t: number) => {
    if (t <= TW) return flyerX(t);
    const u = Math.min(t - TW, 1.2);
    return flyerX(TW) + 4.5 * u - (4.5 / 2.4) * u * u;
  };
  return {
    scene,
    camera,
    duration: 7,
    update(t, dt) {
      for (const p of flyer.props) p.rotation.x += dt * 32;
      // Along the rail, off it, about 12 seconds' worth of flight compressed:
      // a steady run-up from rest to flying speed, then on at that speed (no
      // stop-and-go between the rail and the air), and a short skid to rest.
      const x = flyerX(t);
      const air = smooth(1.3, 2.4, t) - smooth(5.6, 6.5, t);
      const y = 2.6 * air + Math.sin(t * 3.1) * 0.35 * air;
      // On the ground the skids touch the sand and the frame rests on the dolly.
      flyer.group.position.set(x, y, 0);
      flyer.dolly.position.set(Math.min(x, LIFT_X), RAIL_TOP, 0);
      flyer.group.rotation.z = (Math.cos(t * 3.1) * 0.08 + 0.05) * air;
      if (air > 0.05 && air < 0.5 && Math.random() < 0.6) sand.emit(new Vector3(x - 2, 0.2, (Math.random() - 0.5) * 6), 2, new Vector3(-2, 0.6, 0));
      sand.update(dt, 2);
      if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) stove.emit(new Vector3(-2.2, 15 * PLATE + 1.6, 13.6), 1, new Vector3(-0.8, 0.9, 0), 0.1);
      stove.update(dt, 4);
      // The witnesses watch it go - then wave their hats as it flies.
      const flying = smooth(1.8, 2.4, t);
      idle(witnesses, t, 0.2);
      flagStation.update(t);
      for (const [k, f] of witnesses.entries()) {
        // Two of them run along after it (well behind it), the others stay and wave.
        if (k < 2 && t > 2.2) {
          const home = k ? -11.2 : -10.0;
          const fx = Math.min(x - 3 - k * 1.5, home + (t - 2.2) * 4.2);
          f.group.position.x = fx;
          f.group.rotation.y = Math.PI / 2;
          walk(f, t, 18, 0.7);
          if (k) wave(f, t, 1);
          continue;
        }
        f.group.rotation.y = facing(f.group.position.x, f.group.position.z, x, 0);
        wave(f, t, flying, k % 2 === 1);
      }
      daniels.right.rotation.x = -1.3 + (t > 2.0 && t < 2.3 ? 0.3 : 0); // squeezes the bulb
      // Wilbur runs alongside at the wingtip, facing the way he runs, until it
      // outpaces him; then he slows to a stop and waves it on.
      const run = wilburX(t);
      const pace = (run - wilburX(t - 0.05)) / 0.05;
      wilbur.group.position.set(run, 0, -7.2);
      wilbur.group.rotation.y = Math.PI / 2;
      const swingAmp = Math.min(0.8, pace * 0.2);
      const s = legs(wilbur, t, 16, swingAmp);
      wilbur.left.rotation.x = s;
      wilbur.right.rotation.x = pace > 0.3 ? -s : -2.6;
      // From a little above, so the pilot on the wing is in view.
      camera.position.set(x - 5.5, y + 4.6, -13);
      camera.lookAt(x + 0.3, y + 0.9, 0);
    },
  };
}


import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

import { baseplate, brick, figure, mesh, PLATE, plastic, sky, smoke, smooth, STUD, water } from './kit';
import type { EventScene, SceneDef } from './types';
import {
  barrel,
  box,
  camKeys,
  cart,
  cheer,
  crowd,
  fireworks,
  follow,
  glow,
  gold,
  hair,
  dog,
  horse,
  lampPost,
  light,
  nightSky,
  Panes,
  person,
  roof,
  round,
  skirt,
  slab,
  solid,
  span,
  spokedWheel,
  tree,
  walk,
  wavingFlag,
  type Fig,
} from './uk-scenes';

/**
 * Germany in toy bricks: Gutenberg's press in Mainz, Luther at the Castle
 * Church door, a Hanseatic cog at Lübeck, Benz's Motorwagen on the streets of
 * Mannheim, the Berlin Airlift at Tempelhof and the flag of a united Germany
 * rising before the Reichstag.
 */

// ------------------------------------------------------------------ helpers

/** A printed page standing in the XY plane (two columns of text and a red initial), centred, `w` x `h`. */
function page(w = 0.7, h = 0.95, printed = true): Group {
  const g = new Group();
  g.add(mesh(new BoxGeometry(w, h, 0.02), plastic('#FFFFFF')));
  if (printed) {
    const lines = new Panes();
    for (const cx of [-w * 0.24, w * 0.24]) for (let k = 0; k < 11; k++) lines.add(cx, h * 0.38 - k * h * 0.075, 0.015, w * 0.38, h * 0.025, 0, 0.01);
    g.add(lines.build(plastic('#3a3530')));
    g.add(mesh(new BoxGeometry(w * 0.1, h * 0.1, 0.012), plastic('#FF698F'), -w * 0.38, h * 0.36, 0.02));
  }
  return g;
}

/** A hammer, its head at the hand's grip, held in a minifig's hand. */
function hammer(): Group {
  const g = new Group();
  g.add(box(0.05, 0.5, 0.05, '#AA7D55', 0, -0.5, 0));
  g.add(box(0.22, 0.1, 0.1, '#6C6E68', 0, -0.55, 0.03));
  return g;
}

/** A tonsured monk's ring of hair. */
function tonsure(f: Fig, color = '#5c3a21'): void {
  const r = mesh(new TorusGeometry(0.14, 0.04, 6, 16), plastic(color), 0, 1.44, 0);
  r.rotation.x = Math.PI / 2;
  f.group.add(r);
}

/**
 * A cog: a high-sided clinker hull of bricks, straight stem and stern, castles
 * fore and aft, one mast with a square striped sail. Bow toward +X; the
 * waterline at y = 0.
 */
function cog(hullC = '#AA7D55', sail: [string, string] = ['#FFFFFF', '#FF698F']) {
  const g = new Group();
  const slices = 11;
  for (let k = 0; k < slices; k++) {
    const x = (k - (slices - 1) / 2) * 0.8;
    const end = Math.abs(k - (slices - 1) / 2) / ((slices - 1) / 2); // 0 amidships, 1 at the ends
    for (let layer = 0; layer < 4; layer++) {
      const beam = Math.max(2, Math.round((layer === 0 ? 5 : layer === 1 ? 7 : 8) * (1 - 0.55 * Math.pow(end, 3))));
      const b = brick(2, beam, 3, layer === 3 ? '#E4CD9E' : layer === 2 ? '#5c3a21' : hullC, layer === 3);
      b.position.set(x, -0.5 + layer * 3 * PLATE + (layer === 3 ? 0 : end * end * 0.25), 0);
      g.add(b);
    }
  }
  const deck = -0.5 + 4 * 3 * PLATE;
  // Castles: aft (high) and fore.
  const aft = new Group();
  aft.add(box(2.2, 0.9, 3.0, hullC, 0, 0, 0), box(2.3, 0.12, 3.1, '#5c3a21', 0, 0.9, 0));
  for (const z of [-1.45, 1.45]) for (let k = 0; k < 4; k++) aft.add(box(0.14, 0.35, 0.14, '#5c3a21', -0.9 + k * 0.6, 1.02, z));
  aft.position.set(-3.4, deck, 0);
  const fore = aft.clone();
  fore.scale.set(0.75, 0.8, 0.8);
  fore.position.set(3.6, deck, 0);
  g.add(aft, fore);
  // Mast, yard and the sail.
  g.add(round(0.14, 8.5, '#5c3a21', 0.3, deck, 0, 12));
  const yard = round(0.08, 5.4, '#5c3a21', 0, 0, 0, 8);
  yard.rotation.x = Math.PI / 2;
  yard.position.set(0.35, deck + 7.6, 0);
  g.add(yard);
  const sailG = new Group();
  for (let k = 0; k < 6; k++) sailG.add(mesh(new BoxGeometry(0.06, 4.4, 0.82), plastic(sail[k % 2]), 0, -2.2, -2.05 + k * 0.82));
  sailG.position.set(0.5, deck + 7.55, 0);
  g.add(sailG);
  g.add(box(0.5, 0.5, 0.06, '#5c3a21', 0.3, deck + 8.4, 0)); // a pennant
  return { group: g, sail: sailG, deck };
}

/**
 * A four-engined transport (a C-54 kind) in bricks, nose toward +X, its
 * wheels touching y = 0 when the group sits on the ground. `props` spin.
 */
function transport(body = '#A0A5A9') {
  const g = new Group();
  const props: Group[] = [];
  const G = 1.1; // gear height: the fuselage's belly above the ground
  const L = 24 * STUD;
  g.add(brick(24, 4, 7, body).translateY(G));
  const H = 7 * PLATE;
  // Rounded nose with the cockpit glazing; tapered tail cone.
  const nose = mesh(new SphereGeometry(0.8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), plastic(body));
  nose.rotation.z = -Math.PI / 2;
  nose.scale.set(1, 1.1, 1);
  nose.position.set(L / 2, G + H / 2, 0);
  g.add(nose);
  g.add(box(0.5, 0.36, 1.3, '#6074A1', L / 2 - 0.15, G + H - 0.12, 0));
  const tail = mesh(new CylinderGeometry(0.25, 0.75, 2.6, 12), plastic(body));
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(-L / 2 - 1.25, G + H * 0.62, 0);
  g.add(tail);
  // Fin and tailplane.
  g.add(brick(4, 1, 10, body, false).translateX(-L / 2 - 2.0).translateY(G + H * 0.6));
  g.add(brick(4, 14, 1, body).translateX(-L / 2 - 2.0).translateY(G + H * 0.55));
  // Cabin windows and the cargo door.
  const win = new Panes();
  for (let k = 0; k < 9; k++) for (const z of [-0.81, 0.81]) win.add(L / 2 - 2.0 - k * 0.75, G + H * 0.62, z, 0.3, 0.26, 0, 0.03);
  g.add(win.build(plastic('#3a3530')));
  // Wing (low), four engines with propellers.
  g.add(brick(6, 40, 1, body).translateX(0.6).translateY(G + 0.05));
  for (const z of [-2.6, 2.6, -5.2, 5.2]) {
    const n = mesh(new CylinderGeometry(0.42, 0.36, 1.8, 14), plastic(body));
    n.rotation.z = -Math.PI / 2;
    n.position.set(1.9, G + 0.3, z);
    g.add(n);
    const hub = new Group();
    hub.position.set(2.85, G + 0.3, z);
    const spinner = mesh(new ConeGeometry(0.16, 0.3, 10), plastic('#6C6E68'));
    spinner.rotation.z = -Math.PI / 2;
    hub.add(spinner);
    for (let b = 0; b < 3; b++) {
      const blade = box(0.05, 1.1, 0.16, '#3a3530', 0, 0, 0);
      const holder = new Group();
      holder.rotation.x = (b * Math.PI * 2) / 3;
      blade.position.y = 0.0;
      holder.add(blade);
      hub.add(holder);
    }
    props.push(hub);
    g.add(hub);
  }
  // Undercarriage: nose wheel and two main legs under the inner engines.
  const wheel = (x: number, z: number, r: number) => {
    g.add(box(0.12, G - r, 0.12, '#6C6E68', x, r, z));
    const w = mesh(new CylinderGeometry(r, r, 0.26, 14), plastic('#3a3530'), x, r, z);
    w.rotation.x = Math.PI / 2;
    g.add(w);
  };
  wheel(L / 2 - 1.0, 0, 0.3);
  for (const z of [-2.6, 2.6]) wheel(1.4, z, 0.45);
  return { group: g, props, length: L, span: 40 * STUD };
}

// ------------------------------------------------------- Gutenberg's press

/** Mainz, c. 1450: the forme inked, the sheet laid on, the bar pulled - and the first printed page held up to the light. */
function gutenberg(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 40, 160);
  light(scene, '#fff3e0', '#7a5a3a', 1.0, 1.9, [14, 22, 18]);
  scene.add(baseplate(160, '#A0BCAC'));
  const timber = '#5c3a21';
  // The workshop: a plank floor, a half-timbered back and side wall, beams overhead.
  scene.add(slab(18, 11, 0.24, '#AA7D55', 0, 0, -0.5));
  const back = new Group();
  back.add(box(18, 6.4, 0.4, '#F6D7B3', 0, 0, 0));
  for (let k = 0; k < 7; k++) back.add(box(0.3, 6.4, 0.46, timber, -8.6 + k * 2.87, 0, 0));
  back.add(box(18, 0.3, 0.46, timber, 0, 3.0, 0), box(18, 0.3, 0.46, timber, 0, 6.1, 0));
  for (let k = 0; k < 6; k++) {
    const brace = box(0.24, 3.4, 0.44, timber, 0, -1.7, 0);
    const p = new Group();
    p.position.set(-7.2 + k * 2.87, 3.0, 0);
    p.rotation.z = k % 2 ? 0.6 : -0.6;
    brace.position.y = 0;
    p.add(brace);
    if (k !== 2 && k !== 3) back.add(p);
  }
  // A leaded window in the back wall, the light coming through it.
  back.add(box(3.2, 2.0, 0.5, '#E4CD9E', 0, 3.4, 0.02), box(2.8, 1.6, 0.52, glow('#e8f2ff'), 0, 3.6, 0.03));
  const lead = new Panes();
  for (let i = 0; i < 4; i++) lead.add(-1.05 + i * 0.7, 4.4, 0.3, 0.05, 1.6);
  for (let j = 0; j < 3; j++) lead.add(0, 3.95 + j * 0.45, 0.3, 2.8, 0.05);
  back.add(lead.build(plastic('#6C6E68')));
  back.position.set(0, 0.24, -5.6);
  scene.add(solid(back, 'back wall', -9, 9, -0.2, 0.2, 0, 6.4));
  const side = back.clone();
  side.rotation.y = Math.PI / 2;
  side.scale.set(0.62, 1, 1);
  side.position.set(-9, 0.24, -0.4);
  scene.add(side);
  for (let k = 0; k < 4; k++) scene.add(box(0.4, 0.4, 11, timber, -6 + k * 4, 6.2, -0.5));
  const window = new PointLight('#fff1d8', 14, 14, 1.4);
  window.position.set(0, 4, -3.5);
  scene.add(window);
  const F = 0.24; // floor top

  // The press: two posts, the head, the great screw with its bar, the platen, and the bed on its rails.
  const press = new Group();
  for (const x of [-1.1, 1.1]) press.add(box(0.5, 4.8, 0.6, timber, x, 0, 0));
  press.add(box(3.0, 0.7, 0.8, timber, 0, 4.1, 0), box(3.0, 0.4, 0.8, timber, 0, 2.9, 0), box(2.6, 0.18, 1.6, timber, 0, 0, 0));
  press.position.set(0, F, -1.2);
  scene.add(solid(press, 'press', -1.4, 1.4, -0.4, 0.4, 0, 4.8));
  const screw = new Group();
  screw.position.set(0, F + 2.55, -1.2);
  screw.add(round(0.16, 1.55, '#A0A5A9', 0, 0, 0, 12));
  for (let k = 0; k < 6; k++) screw.add(mesh(new TorusGeometry(0.17, 0.04, 6, 14), plastic('#6C6E68'), 0, 0.3 + k * 0.2, 0).rotateX(Math.PI / 2));
  const bar = box(1.7, 0.1, 0.1, '#6C6E68', 0.85, 0.35, 0);
  screw.add(bar, round(0.08, 0.2, '#AA7D55', 1.65, 0.3, 0, 8));
  scene.add(screw);
  const platen = box(1.3, 0.2, 1.0, '#AA7D55', 0, 0, 0);
  scene.add(platen);
  // Rails out to the front, on legs; the carriage with the forme of type, and the tympan hinged to it.
  for (const x of [-0.45, 0.45]) scene.add(box(0.14, 0.14, 4.0, timber, x, F + 1.06, -0.8));
  for (const z of [-2.6, 1.0]) for (const x of [-0.45, 0.45]) scene.add(box(0.14, 1.06, 0.14, timber, x, F, z));
  scene.add(solid(new Object3D(), 'rails', -0.6, 0.6, -2.8, 1.2, 0, 1.4));
  const carriage = new Group();
  carriage.add(box(1.2, 0.16, 1.3, '#AA7D55', 0, 0, 0), box(0.9, 0.1, 1.0, '#A0A5A9', 0, 0.16, 0));
  const forme = new Panes();
  for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) forme.add(-0.2 + i * 0.4, 0.265, -0.4 + k * 0.1, 0.34, 0.012, 0, 0.05);
  carriage.add(forme.build(plastic('#3a3530')));
  const tympan = new Group(); // hinged at the carriage's front edge
  tympan.position.set(0, 0.3, 0.65);
  const blank = page(0.86, 1.1, false);
  blank.rotation.x = -Math.PI / 2;
  blank.position.set(0, 0.01, -0.55);
  const printed = page(0.86, 1.1, true);
  printed.rotation.x = -Math.PI / 2;
  printed.rotation.z = Math.PI;
  printed.position.set(0, 0, -0.55);
  printed.visible = false;
  tympan.add(box(1.0, 0.03, 1.2, '#E4CD9E', 0, -0.02, -0.6), blank, printed);
  carriage.add(tympan);
  scene.add(carriage);

  // The compositor at his sloping type case, setting a line in his stick.
  const caseG = new Group();
  caseG.add(box(2.0, 0.08, 1.2, '#AA7D55', 0, 0, 0));
  const cells = new Panes();
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) cells.add(-0.85 + i * 0.245, 0.06, -0.48 + j * 0.24, 0.2, 0.04, 0, 0.2);
  caseG.add(cells.build(plastic('#6C6E68')));
  caseG.rotation.x = 0.5;
  caseG.position.set(-6, F + 1.5, -3.6);
  scene.add(caseG);
  for (const x of [-6.9, -5.1]) scene.add(box(0.14, 1.4, 0.14, timber, x, F, -3.6));
  scene.add(solid(new Object3D(), 'type case', -7.1, -4.9, -4.2, -3.0, 0, 2.0));
  const comp = person(scene, '#6074A1', '#AA7D55', '#3a3530', -6, F, -2.5, Math.PI);
  comp.left.add(box(0.5, 0.08, 0.14, '#A0A5A9', 0.1, -0.4, 0.1));
  comp.left.rotation.x = -0.9;
  // A second compositor at the imposing stone, locking up a forme.
  const stone = new Group();
  stone.add(box(2.2, 1.0, 1.2, '#A0A5A9', 0, 0, 0), box(1.0, 0.1, 0.8, '#6C6E68', 0.2, 1.0, 0));
  stone.position.set(-6.2, F, 1.6);
  scene.add(solid(stone, 'imposing stone', -1.1, 1.1, -0.6, 0.6, 0, 1.1));
  const comp2 = person(scene, '#A0BCAC', null, '#AA7D55', -6.2, F, 2.6, Math.PI);
  hair(comp2, '#AA7D55');
  comp2.right.add(hammer());

  // The beater, an ink ball in each hand, by the ink block.
  const beater = person(scene, '#FF698F', '#3a3530', '#6C6E68', -1.25, F, 0.6, Math.PI / 2);
  const inkBall = () => {
    const g = new Group();
    g.add(box(0.06, 0.3, 0.06, '#AA7D55', 0, -0.5, 0.05), mesh(new SphereGeometry(0.16, 12, 8), plastic('#3a3530'), 0, -0.72, 0.05));
    return g;
  };
  beater.left.add(inkBall());
  beater.right.add(inkBall());
  const inkTable = new Group();
  inkTable.add(box(1.0, 1.0, 0.9, timber, 0, 0, 0), box(0.8, 0.06, 0.7, '#3a3530', 0, 1.0, 0));
  inkTable.position.set(-2.6, F, 1.0);
  scene.add(solid(inkTable, 'ink table', -0.5, 0.5, -0.45, 0.45, 0, 1.1));

  // The pressman at the bar.
  const pressman = person(scene, '#E4CD9E', null, '#AA7D55', 1.75, F, -0.5, -Math.PI / 2);
  hair(pressman, '#5c3a21');
  const held = page(0.86, 1.1, true);
  held.visible = false;
  held.position.set(-0.21, -0.42, 0.06);
  pressman.right.add(held);

  // Gutenberg, in a fur-trimmed coat and cap, waiting to see the proof.
  const master = person(scene, '#AA7D55', '#AC78BA', '#3a3530', 4.4, F, 2.4, -0.9);
  master.group.add(box(0.5, 0.1, 0.28, '#E4CD9E', 0, 1.1, 0));
  master.group.add(box(0.36, 0.22, 0.1, '#AA7D55', 0, 1.24, 0.12)); // a beard
  // Drying lines overhead with printed sheets.
  for (const z of [-3.6, -2.7]) {
    const rope = mesh(new CylinderGeometry(0.02, 0.02, 1, 6), plastic('#E4CD9E'));
    span(rope, new Vector3(2.5, F + 5.0, z), new Vector3(8.8, F + 5.0, z));
    scene.add(rope);
    for (let k = 0; k < 6; k++) {
      const s = page(0.62, 0.84, true);
      s.position.set(3.0 + k * 1.0, F + 4.55, z);
      s.rotation.y = 0.02 * k;
      scene.add(s);
    }
  }
  // Stacks of paper, a finished bound Bible on a lectern, shelves and barrels of ink.
  for (let k = 0; k < 3; k++) scene.add(box(0.9, 0.5 - k * 0.1, 1.2, '#FFFFFF', 4.0 + k * 1.1, F, -4.4));
  const lectern = new Group();
  lectern.add(box(0.2, 1.2, 0.2, timber, 0, 0, 0), box(1.0, 0.08, 0.7, timber, 0, 1.25, 0).rotateX(0.35));
  const book = new Group();
  book.add(box(0.9, 0.1, 0.6, '#FF698F', 0, 0, 0), page(0.4, 0.55).rotateX(-Math.PI / 2).translateX(-0.21).translateZ(0.12), page(0.4, 0.55).rotateX(-Math.PI / 2).translateX(0.21).translateZ(0.12));
  book.position.set(0, 1.4, 0);
  book.rotation.x = 0.35;
  lectern.add(book);
  lectern.position.set(6.6, F, 1.4);
  scene.add(solid(lectern, 'lectern', -0.5, 0.5, -0.4, 0.4, 0, 1.6));
  const shelf = new Group();
  shelf.add(box(0.5, 4, 3, timber, 0, 0, 0));
  for (let j = 0; j < 3; j++) for (let k = 0; k < 6; k++) shelf.add(box(0.36, 0.7, 0.32, ['#FF698F', '#6074A1', '#A0BCAC', '#AA7D55'][(j + k) % 4], 0.38, 0.6 + j * 1.2, -1.1 + k * 0.44));
  shelf.position.set(8.4, F, -1.6);
  scene.add(solid(shelf, 'shelf', -0.3, 0.6, -1.5, 1.5, 0, 4));
  barrel(scene, 7.8, F, 3.6, 0.36, 0.8);
  barrel(scene, 7.0, F, 3.9, 0.36, 0.8);
  // An apprentice carrying a stack of fresh paper across the front.
  const apprentice = person(scene, '#DFEEA5', null, '#6074A1', 9, F, 4.4, -Math.PI / 2);
  hair(apprentice, '#F8BB3D');
  apprentice.left.rotation.x = apprentice.right.rotation.x = -1.3;
  apprentice.group.add(box(0.6, 0.3, 0.5, '#FFFFFF', 0, 1.0, 0.42));
  // Candles on the stone.
  scene.add(round(0.05, 0.3, '#FFFFFF', -5.7, F + 1.1, 1.6), mesh(new SphereGeometry(0.05, 8, 6), glow('#ffd27a'), -5.7, F + 1.45, 1.6));

  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  return {
    scene,
    camera,
    duration: 12,
    update(t: number) {
      // The bed: out (z 0.6) for inking, in (z -1.2) under the platen for the pull, out again.
      const inOut = smooth(2.5, 3.7, t) - smooth(6.0, 7.2, t);
      const cz = 0.6 - 1.8 * inOut;
      carriage.position.set(0, F + 1.2, cz);
      // The tympan folds down over the forme, then back up with the printed sheet.
      const down = smooth(1.6, 2.3, t) - smooth(7.4, 8.0, t);
      tympan.rotation.x = -(1 - down) * 1.9;
      const pulled = t > 6;
      blank.visible = !pulled;
      printed.visible = pulled && t < 8.3;
      held.visible = t >= 8.3;
      // The pull: the bar swings toward the pressman, the screw turns and the platen drops onto the bed.
      const pull = smooth(3.9, 4.7, t) - smooth(5.1, 5.8, t);
      screw.rotation.y = -1.0 * pull;
      platen.position.set(0, F + 2.35 - 0.38 * pull, -1.2);
      // The pressman: hauls on the bar, then steps round to lift the sheet and holds it up.
      const walkOver = (s: number): [number, number] => {
        const u = smooth(6.6, 8.0, s);
        return [1.75 - 0.95 * u, -0.5 + 2.1 * u];
      };
      follow(pressman, walkOver, t, t < 7.2 ? -Math.PI / 2 : Math.PI, F, 0, false);
      if (t < 6.6) {
        pressman.right.rotation.x = -1.35 - 0.25 * pull;
        pressman.left.rotation.x = -1.2 - 0.25 * pull;
        pressman.group.rotation.y = -Math.PI / 2 + 0.35 * pull;
      } else if (t > 8.0) {
        const up = smooth(8.1, 9.0, t);
        pressman.right.rotation.x = -0.9 - 0.75 * up;
        pressman.left.rotation.x = -0.9 - 0.75 * up;
        held.rotation.x = -pressman.right.rotation.x;
        pressman.group.rotation.y = turn(Math.PI, 0.6, up);
      }
      // The beater dabs the forme while the bed is out.
      const dab = t < 2.0 ? Math.max(0, Math.sin(t * 7)) : 0;
      beater.left.rotation.x = -1.0 - 0.5 * dab;
      beater.right.rotation.x = -1.0 - 0.5 * Math.max(0, Math.sin(t * 7 + 1.5)) * (t < 2 ? 1 : 0);
      beater.group.rotation.y = Math.PI / 2 + 0.2 * Math.sin(t * 0.7);
      // The compositor's hand flicks between case and stick; his mate taps the forme tight.
      comp.right.rotation.x = -1.3 + 0.35 * Math.sin(t * 6);
      comp.right.rotation.z = 0.2 * Math.sin(t * 2.3);
      comp2.right.rotation.x = -1.0 - 0.5 * Math.max(0, Math.sin(t * 5));
      // Gutenberg comes over to look at the proof, and nods.
      const come = (s: number): [number, number] => {
        const u = smooth(8.4, 10.0, s);
        return [4.4 - 1.9 * u, 2.4 - 0.1 * u];
      };
      follow(master, come, t, t < 8.4 ? -0.9 : -2.2, F, 0, false);
      master.right.rotation.x = -0.4 - 1.1 * smooth(10.2, 10.8, t);
      // The apprentice crosses the front with his paper.
      apprentice.group.position.x = 9 - 1.1 * t;
      apprentice.group.position.y = F + walk(apprentice, 1.1 * t, 0, 0.4, false);
      window.intensity = 13 + Math.sin(t * 0.7);
      camKeys(
        camera,
        [
          [0, [-3.5, 5.5, 10.5], [0, 2.2, -1]],
          [5, [2.8, 4.0, 6.8], [0, 2.3, -0.8]],
          [9, [6.4, 3.8, 7.6], [1.0, 2.0, 0.6]],
          [12, [6.8, 3.4, 7.0], [1.4, 1.9, 1.2]],
        ],
        t
      );
    },
  };
}

/** Ease from angle `a` toward `b` by `w`, the short way round. */
function turn(a: number, b: number, w: number): number {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + d * w;
}

// ------------------------------------------------------- Luther's theses

/** Wittenberg, 31 October 1517: Luther nails his theses to the church door, and the town comes to read. */
function luther(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#F6D7B3', 50, 220);
  light(scene, '#fff1dc', '#7a6a4a', 1.0, 2.0, [-18, 24, 26], '#ffe9c8');
  scene.add(baseplate(220, '#A0BCAC'));
  scene.add(slab(40, 22, 0.16, '#A0A5A9', 0, 0, 2));
  const Y = 0.16;
  // The Castle Church: a long nave with tall windows and a steep roof; the round tower to the west.
  const church = new Group();
  church.add(box(18, 7, 6, '#F6D7B3', 0, 0, 0));
  church.add(roof(18.6, 6.6, 4.2, '#FF698F', 0, 7, 0));
  const win = new Panes();
  const frames = new Panes();
  for (let k = 0; k < 6; k++) {
    const x = -7.5 + k * 3;
    if (Math.abs(x) < 1.6) continue;
    frames.add(x, 4.2, 3.02, 1.3, 3.8);
    win.add(x, 4.3, 3.06, 1.0, 3.4);
  }
  church.add(frames.build(plastic('#E4CD9E')), win.build(plastic('#6074A1')));
  for (let k = 0; k < 7; k++) church.add(box(0.5, 6.4, 0.5, '#E4CD9E', -8.75 + k * 2.92, 0, 3.05));
  // The door: a pointed stone arch, two wooden leaves.
  church.add(box(3.0, 4.4, 0.4, '#E4CD9E', 0, 0, 3.1), box(2.2, 3.4, 0.2, '#AA7D55', 0, 0.2, 3.3));
  church.add(box(0.06, 3.4, 0.22, '#5c3a21', 0, 0.2, 3.32));
  for (const y of [1.0, 2.6]) church.add(box(2.2, 0.1, 0.24, '#6C6E68', 0, 0.2 + y, 3.32));
  const point = roof(3.0, 0.4, 1.4, '#E4CD9E', 0, 4.4, 3.1);
  point.rotation.y = 0;
  church.add(point);
  church.position.set(0, Y, -8);
  scene.add(solid(church, 'church', -9, 9, -3, 3.5, 0, 11));
  const tower = new Group();
  tower.add(round(2.4, 14, '#F6D7B3', 0, 0, 0, 24), round(2.6, 0.5, '#E4CD9E', 0, 9, 0, 24), round(2.6, 0.5, '#E4CD9E', 0, 14, 0, 24));
  tower.add(mesh(new SphereGeometry(2.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#A0BCAC'), 0, 14.5));
  tower.add(round(0.6, 1.6, '#A0BCAC', 0, 16.6, 0, 12), mesh(new ConeGeometry(0.7, 1.4, 12), plastic('#A0BCAC'), 0, 18.9));
  const tw = new Panes();
  for (let k = 0; k < 4; k++) tw.add(Math.sin(k * 0.8 - 1.2) * 2.42, 11.5, Math.cos(k * 0.8 - 1.2) * 2.42, 0.6, 1.4, k * 0.8 - 1.2);
  tower.add(tw.build(plastic('#3a3530')));
  tower.position.set(-11.5, Y, -8);
  scene.add(solid(tower, 'tower', -2.6, 2.6, -2.6, 2.6, 0, 19));
  // Steps up to the door.
  scene.add(slab(4, 1.2, 0.2, '#A0A5A9', 0, Y, -4.3));
  // The sheet on the door, once nailed.
  const nailed = page(0.8, 1.05);
  nailed.position.set(0.5, Y + 2.0, -4.52);
  nailed.visible = false;
  scene.add(nailed);

  // Houses across the square behind the camera's side and down the street.
  const houseC = ['#E4CD9E', '#F6D7B3', '#FFFFFF', '#E4ADC8', '#DFEEA5'];
  for (let k = 0; k < 4; k++) {
    const h = new Group();
    h.add(box(4, 4.8, 4, houseC[k % 5], 0, 0, 0));
    h.add(roof(4.4, 4.4, 2.6, '#FF698F', 0, 4.8, 0));
    for (let j = 0; j < 3; j++) h.add(box(0.2, 4.8, 0.1, '#5c3a21', -1.9 + j * 1.9, 0, 2.02), box(0.7, 0.9, 0.06, '#6074A1', -0.95 + (j % 2) * 1.9, 2.8, 2.04));
    h.rotation.y = -Math.PI / 2;
    h.position.set(16, Y, -6 + k * 4.4);
    scene.add(solid(h, 'house', -2, 2, -2, 2, 0, 7));
  }
  for (const [x, z, c] of [[-16, 3, '#F8BB3D'], [-18, -2, '#FF698F'], [-15, 8, '#F8BB3D'], [14, 12, '#F8BB3D']] as [number, number, string][]) scene.add(tree(1.3, [c, '#F8BB3D', '#AA7D55']).translateX(x).translateY(Y).translateZ(z));
  // A market cart with a horse, a well, a barrel or two.
  const wagon = cart('#AA7D55');
  wagon.group.position.set(-9, Y, 5);
  wagon.group.rotation.y = 0.3;
  scene.add(wagon.group);
  const nag = horse('#E4CD9E', '#AA7D55', '#6C6E68');
  nag.group.position.z = 2.9;
  wagon.group.add(nag.group);
  for (let k = 0; k < 5; k++) wagon.group.add(round(0.25, 0.3, ['#FF698F', '#DFEEA5', '#F8BB3D'][k % 3], -0.5 + (k % 3) * 0.5, wagon.bed, -0.6 + Math.floor(k / 3) * 0.8, 10));
  const well = new Group();
  well.add(round(0.9, 0.9, '#A0A5A9', 0, 0, 0, 16), round(0.7, 0.05, '#36AEBF', 0, 0.85, 0, 16));
  for (const x of [-0.8, 0.8]) well.add(box(0.14, 2.0, 0.14, '#5c3a21', x, 0.9, 0));
  well.add(roof(2.0, 1.4, 0.7, '#AA7D55', 0, 2.9, 0));
  well.position.set(11.5, Y, 0.5);
  scene.add(solid(well, 'well', -1, 1, -1, 1, 0, 3.6));
  barrel(scene, 7.0, Y, -3.6);
  barrel(scene, 7.7, Y, -3.3);

  // Luther: a black Augustinian habit, a tonsure, the sheet and a hammer.
  const lu = person(scene, '#3a3530', null, '#3a3530', 7, Y, 3, 0);
  skirt(lu, '#3a3530', 0.62);
  tonsure(lu);
  const sheetInHand = page(0.8, 1.05);
  sheetInHand.scale.setScalar(0.8);
  sheetInHand.position.set(-0.07, -0.55, 0.2);
  lu.left.add(sheetInHand);
  lu.right.add(hammer());
  // Two friars at his side door, watching.
  const friars = [person(scene, '#AA7D55', null, '#AA7D55', -5.2, Y, -4.2, 0.4), person(scene, '#AA7D55', null, '#AA7D55', -6.0, Y, -3.9, 0.6)];
  for (const f of friars) {
    skirt(f, '#AA7D55', 0.62);
    tonsure(f);
  }
  // Townsfolk walk up to read: each comes straight in from the front, on its own line, and stops.
  const readers: { f: Fig; x: number; z0: number; z1: number; t0: number }[] = [];
  const torsos = ['#6074A1', '#FF698F', '#DFEEA5', '#36AEBF', '#E4CD9E', '#AC78BA', '#F8BB3D', '#A0BCAC', '#FFFFFF', '#9FC3E9', '#E4ADC8', '#AA7D55'];
  const xs = [-3.8, -3.0, -2.2, -1.4, 1.6, 2.4, 3.2, 4.0, -2.6, -1.8, 2.0, 2.8, 3.6, -3.4];
  xs.forEach((x, k) => {
    const z1 = k < 8 ? -1.6 - (k % 2) * 0.5 : -0.3 - (k % 2) * 0.4;
    const f = person(scene, torsos[k % torsos.length], k % 3 === 0 ? null : ['#3a3530', '#AA7D55', '#6C6E68'][k % 3], ['#3a3530', '#6074A1', '#AA7D55'][k % 3], x, Y, 14, Math.PI);
    if (k % 3 === 0) hair(f, ['#5c3a21', '#F8BB3D', '#3a3530'][k % 3], true);
    readers.push({ f, x, z0: 13 + (k % 4) * 1.3, z1, t0: 3.0 + k * 0.32 });
  });
  // A child with a dog, and a few others milling at the well.
  const kid = person(scene, '#F8BB3D', null, '#6074A1', 6.5, Y, 6.5, -0.6);
  kid.group.scale.setScalar(0.8);
  const others = crowd(scene, 6, [8, 14, 2.5, 6], () => -1.2, { seed: 3, avoid: (x, z) => Math.hypot(x - 11.5, z - 0.5) < 1.6 || Math.hypot(x - 6.5, z - 6.5) < 0.8 });

  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  return {
    scene,
    camera,
    duration: 12,
    update(t: number) {
      // Luther walks to the door (curving in from the square), lifts the sheet, nails it.
      const path = (s: number): [number, number] => {
        const u = smooth(0, 3.8, s);
        return [7 - 6.5 * u + 2.2 * Math.sin(u * Math.PI) * 0.6, 3 - 7.2 * u];
      };
      follow(lu, path, t, Math.PI, Y, 0, false);
      const lift = smooth(3.8, 4.4, t);
      lu.left.rotation.x = -0.4 - 1.5 * lift;
      sheetInHand.visible = t < 4.6;
      nailed.visible = t >= 4.6;
      const strikes = t > 4.6 && t < 7.4;
      const raise = smooth(4.3, 4.6, t);
      lu.right.rotation.x = -0.3 - raise * (strikes ? 1.9 + 0.6 * Math.max(0, Math.sin((t - 4.6) * 9)) : 1.6) * (1 - smooth(7.6, 8.2, t));
      if (t > 7.4) lu.left.rotation.x = -1.9 * (1 - smooth(7.4, 8.0, t)) - 0.2;
      // He turns to face the town at the end.
      if (t > 8.4) lu.group.rotation.y = turn(Math.PI, 0.2, smooth(8.4, 9.4, t));
      for (const { f, x, z0, z1, t0 } of readers) {
        const p = (s: number): [number, number] => [x, z0 + (z1 - z0) * smooth(t0, t0 + 3.6, s)];
        follow(f, p, t, Math.PI, Y, x, true);
        // Arrived: someone points at the door, someone turns to the next.
        if (t > t0 + 3.8) f.right.rotation.x = (Math.round(x * 10) % 3 === 0 ? -1.6 : -0.2) * smooth(t0 + 3.8, t0 + 4.3, t);
      }
      friars[0].group.rotation.y = 0.4 + 0.2 * Math.sin(t * 0.8);
      friars[1].right.rotation.x = -0.6 - 0.3 * Math.sin(t * 1.6);
      kid.right.rotation.x = -2.6 * smooth(9, 9.4, t) + 0.3 * Math.sin(t * 8) * smooth(9, 9.4, t);
      nag.head.rotation.x = 0.2 + 0.12 * Math.sin(t * 1.4);
      others.forEach((f, k) => (f.right.rotation.x = -0.4 - 0.3 * Math.sin(t * 2 + k)));
      camKeys(
        camera,
        [
          [0, [11, 7, 19], [0, 3, -5]],
          [4.5, [4.2, 3.4, 3.2], [0.4, 2.3, -4.6]],
          [8, [3.0, 3.0, 1.6], [0.4, 2.1, -4.6]],
          [12, [-6.5, 5.6, 10], [0, 3, -4]],
        ],
        t
      );
    },
  };
}

// ------------------------------------------------------- the Hanseatic League

/** Lübeck, 14th century: a cog comes in under sail past the town gate while another is unloaded by the harbour crane. */
function hansa(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 60, 260);
  light(scene, '#eef4ff', '#6a7a6a', 1.05, 2.0, [30, 40, 30]);
  const sea = water(200, '#36AEBF', 0.08, 70, true);
  sea.mesh.position.y = -0.05;
  scene.add(sea.mesh);
  // The quay and the town behind it.
  const Q = 0.8;
  scene.add(slab(80, 30, Q + 0.4, '#A0A5A9', 0, -0.4, -17));
  scene.add(box(80, Q + 0.4, 0.3, '#6C6E68', 0, -0.4, -1.9));
  const red = '#c0533f';
  // The Holstentor: two round towers with conical roofs, the gate block between, the arch.
  const gate = new Group();
  for (const x of [-2.8, 2.8]) {
    gate.add(round(2.0, 8, red, x, 0, 0, 20), round(2.1, 0.3, '#E4CD9E', x, 3.2, 0, 20), round(2.1, 0.3, '#E4CD9E', x, 6.0, 0, 20));
    gate.add(mesh(new ConeGeometry(2.3, 3.6, 20), plastic('#6C6E68'), x, 9.8));
  }
  gate.add(box(3.8, 8.6, 3.4, red, 0, 0, 0), box(4.0, 0.3, 3.5, '#E4CD9E', 0, 4.4, 0), box(1.6, 2.8, 3.6, '#3a3530', 0, 0, 0));
  gate.add(roof(4.0, 3.6, 2.4, '#6C6E68', 0, 8.6, 0).rotateY(Math.PI / 2));
  const gw = new Panes();
  for (const x of [-2.8, 2.8]) for (let j = 0; j < 3; j++) gw.add(x, 1.6 + j * 2.0, 2.02, 0.5, 0.8);
  for (let j = 0; j < 3; j++) gw.add(-0.9 + j * 0.9, 5.6, 1.72, 0.45, 0.9);
  gate.add(gw.build(plastic('#3a3530')));
  gate.position.set(-15, Q, -9);
  scene.add(solid(gate, 'Holstentor', -5, 5, -2.2, 2.2, 0, 12));
  // Salt warehouses and merchants' houses with stepped gables along the quay.
  const facade = ['#c0533f', '#E4CD9E', '#AA7D55', '#c0533f', '#F6D7B3', '#c0533f'];
  for (let k = 0; k < 6; k++) {
    const h = new Group();
    const w = 3.4;
    h.add(box(w, 6, 4, facade[k], 0, 0, 0));
    for (let s = 0; s < 4; s++) h.add(box(w - s * 0.8, 0.8, 0.5, facade[k], 0, 6 + s * 0.8, 1.8));
    h.add(roof(w, 4, 3, '#FF698F', 0, 6, -0.3).rotateY(Math.PI / 2));
    const hw = new Panes();
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) hw.add(-0.7 + i * 1.4, 1.5 + j * 1.6, 2.02, 0.55, 0.9);
    h.add(hw.build(plastic('#3a3530')));
    h.add(box(1.0, 1.6, 0.1, '#5c3a21', 0, 0, 2.03));
    h.position.set(-6 + k * 3.6, Q, -10);
    scene.add(solid(h, 'house', -w / 2, w / 2, -2, 2, 0, 9));
  }
  // The twin spires of St Mary's beyond.
  for (const x of [6, 9]) scene.add(box(2.4, 18, 2.4, red, x, Q, -22), mesh(new ConeGeometry(1.8, 8, 4), plastic('#A0BCAC'), x, Q + 22, -22).rotateY(Math.PI / 4));
  scene.add(box(5, 14, 8, red, 7.5, Q, -27), roof(5.4, 8.4, 4, '#6C6E68', 7.5, Q + 14, -27).rotateY(Math.PI / 2));

  // The harbour crane: a timber house on the quay edge that turns, its jib out over the water.
  const crane = new Group();
  crane.add(box(2.4, 3.4, 2.4, '#AA7D55', 0, 0, 0), roof(2.8, 2.8, 1.4, '#6C6E68', 0, 3.4, 0));
  for (const z of [-1.21, 1.21]) {
    const wheel = mesh(new TorusGeometry(1.2, 0.1, 6, 20), plastic('#5c3a21'), 0, 1.7, z);
    crane.add(wheel);
  }
  const jib = box(0.3, 0.3, 4.6, '#5c3a21', 0, 3.6, 2.6);
  crane.add(jib);
  const strut = mesh(new CylinderGeometry(0.08, 0.08, 1, 6), plastic('#5c3a21'));
  span(strut, new Vector3(0, 2.4, 1.2), new Vector3(0, 3.6, 4.6));
  crane.add(strut);
  const tip = new Object3D();
  tip.position.set(0, 3.6, 4.8);
  crane.add(tip);
  crane.position.set(4, Q, -4);
  scene.add(solid(crane, 'crane', -1.2, 1.2, -1.2, 1.2, 0, 5));
  const rope = mesh(new CylinderGeometry(0.03, 0.03, 1, 6), plastic('#E4CD9E'));
  scene.add(rope);
  const load = new Group();
  load.add(round(0.36, 0.8, '#AA7D55', 0, -0.4, 0, 14), round(0.38, 0.07, '#6C6E68', 0, -0.25, 0, 14), round(0.38, 0.07, '#6C6E68', 0, 0.2, 0, 14));
  scene.add(load);

  // The cog at the quay, being unloaded; the cog coming in.
  const moored = cog('#AA7D55', ['#FFFFFF', '#6074A1']);
  moored.sail.scale.y = 0.18; // furled up to the yard
  moored.group.position.set(4.5, 0, 2.6);
  scene.add(moored.group);
  scene.add(solid(new Object3D(), 'moored cog', -4.6, 4.6, -1.7, 1.7, -0.5, 9).translateX(4.5).translateZ(2.6));
  const crew = [person(moored.group, '#FF698F', null, '#6074A1', -1.5, moored.deck + 0.24, 0.6, 0.6), person(moored.group, '#DFEEA5', '#AA7D55', '#3a3530', 2.0, moored.deck + 0.24, -0.4, -0.3)];
  for (let k = 0; k < 4; k++) barrel(moored.group, -0.6 + (k % 2) * 0.8, moored.deck + 0.24, -0.6 + Math.floor(k / 2) * 0.9, 0.3, 0.7);
  const incoming = cog('#5c3a21', ['#FFFFFF', '#FF698F']);
  scene.add(incoming.group);
  const crewIn = [person(incoming.group, '#6074A1', '#3a3530', '#3a3530', -3.4, incoming.deck + 1.02, 0, Math.PI / 2), person(incoming.group, '#E4CD9E', null, '#AA7D55', 1.8, incoming.deck + 0.24, 0.6, Math.PI / 2)];
  const wake = smoke(200, '#ffffff', 0.7);
  scene.add(wake.points);

  // On the quay: merchants with a ledger, porters, barrels, bales and crates.
  const merchants = [person(scene, '#AC78BA', '#3a3530', '#3a3530', 7.4, Q, -4.6, 0.6), person(scene, '#6074A1', '#FF698F', '#3a3530', 8.4, Q, -4.0, -1.7)];
  merchants[0].left.add(box(0.36, 0.06, 0.48, '#FF698F', 0, -0.42, 0.18));
  merchants[0].left.rotation.x = -1.0;
  skirt(merchants[0], '#AC78BA', 0.5);
  for (const [x, z] of [[10, -6], [10.8, -6.3], [10.4, -5.4], [-3, -6], [-2.2, -6.4], [11.6, -5.6]]) barrel(scene, x, Q, z, 0.36, 0.82);
  for (let k = 0; k < 4; k++) scene.add(solid(brick(3, 3, 6, k % 2 ? '#E4CD9E' : '#DFEEA5'), 'bale', -0.6, 0.6, -0.6, 0.6, 0, 1).translateX(-6 + (k % 2) * 1.3).translateY(Q + Math.floor(k / 2) * 0.96).translateZ(-6.2));
  // A porter rolling a barrel along the quay.
  const porter = person(scene, '#E4CD9E', null, '#AA7D55', 0, Q, -3.2, Math.PI / 2);
  hair(porter, '#5c3a21');
  porter.left.rotation.x = porter.right.rotation.x = -1.2;
  const rolling = new Group();
  rolling.add(round(0.36, 0.82, '#AA7D55', 0, -0.41, 0, 14), round(0.38, 0.07, '#6C6E68', 0, -0.26, 0, 14), round(0.38, 0.07, '#6C6E68', 0, 0.2, 0, 14));
  rolling.rotation.x = Math.PI / 2;
  const rollG = new Group();
  rollG.add(rolling);
  scene.add(rollG);
  // A porter waiting under the crane for the barrel, and a crane-man on the treadwheel.
  const catcher = person(scene, '#36AEBF', '#AA7D55', '#3a3530', 6.9, Q, -2.8, -Math.PI / 2 + 0.3);
  const others = crowd(scene, 6, [-10, -4, -5, -2.6], (x) => (x > -7 ? -0.6 : 0.4), { seed: 11 });

  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  const a = new Vector3();
  const b = new Vector3();
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      sea.update(t);
      // The incoming cog sails in from the west and slows (the sail eases as she comes up).
      const D = 21;
      const u = 1 - Math.pow(1 - Math.min(1, t / 11.5), 2);
      const x = -25 + D * u;
      incoming.group.position.set(x, sea.height(x, 8, t) * 0.6, 8.2);
      incoming.group.rotation.x = Math.sin(t * 0.9) * 0.03;
      incoming.group.rotation.z = Math.sin(t * 0.7 + 1) * 0.02;
      incoming.sail.rotation.z = -0.08 * (1 - u);
      incoming.sail.scale.x = 1 + 1.6 * (1 - u);
      if (u < 0.95 && Math.random() < 0.6) wake.emit(new Vector3(x + 4.6, 0.05, 8.2 + (Math.random() - 0.5) * 2.4), 1, new Vector3(-0.4, 0.1, 0), 0.3);
      wake.update(dt, 2.4);
      crewIn[0].right.rotation.x = -1.0 - 0.2 * Math.sin(t * 2);
      crewIn[1].right.rotation.x = -2.5 * smooth(8, 8.5, t) + 0.3 * Math.sin(t * 7) * smooth(8, 8.5, t);
      moored.group.position.y = sea.height(4.5, 2.6, t) * 0.4;
      moored.group.rotation.x = Math.sin(t * 1.1) * 0.015;
      // The crane: lift a barrel from the hold, turn, lower it onto the quay; then again.
      const cyc = t % 6;
      const lift = smooth(0.6, 1.8, cyc) - smooth(3.6, 4.6, cyc);
      const swing = smooth(1.8, 3.4, cyc) - smooth(4.8, 5.9, cyc);
      crane.rotation.y = swing * (Math.PI * 0.55);
      crane.updateMatrixWorld();
      tip.getWorldPosition(a);
      const hookY = cyc < 4.8 ? (swing > 0.5 ? Q + 0.82 + 2.1 * lift : moored.deck + 0.95 + 2.5 * lift) : a.y - 1.0;
      const carrying = cyc > 0.6 && cyc < 4.6;
      load.visible = carrying;
      load.position.set(a.x, hookY, a.z);
      b.set(a.x, (carrying ? hookY : hookY) + 0.05, a.z);
      span(rope, a, b);
      // The treadwheel turns while the crane works.
      crane.children[2].rotation.z = t * 1.6;
      crane.children[3].rotation.z = t * 1.6;
      catcher.right.rotation.x = -1.6 * swing;
      catcher.left.rotation.x = -1.4 * swing;
      crew[0].right.rotation.x = -1.6 * (1 - swing) * smooth(0, 0.6, cyc);
      crew[1].right.rotation.x = -0.8 - 0.4 * Math.sin(t * 2);
      // The porter rolls his barrel along the quay toward the bales.
      const px = 1 - 0.9 * t;
      porter.group.position.set(px, Q + walk(porter, 0.9 * t, 0, 0.35, false), -3.2);
      porter.group.rotation.y = -Math.PI / 2;
      rollG.position.set(px - 0.75, Q + 0.36, -3.2);
      rolling.rotation.y = (0.9 * t) / 0.36;
      merchants[1].right.rotation.x = -1.2 - 0.3 * Math.sin(t * 1.5);
      merchants[1].group.rotation.y = -1.7 + 0.3 * Math.sin(t * 0.6);
      others.forEach((f, k) => (f.right.rotation.x = -0.3 - 0.3 * Math.sin(t * 1.7 + k)));
      camKeys(
        camera,
        [
          [0, [-6, 8, 34], [-20, 4.5, 6]],
          [6, [-4, 8.5, 30], [-8, 4, 3]],
          [12, [10, 7, 17], [3, 3.2, -1]],
        ],
        t
      );
    },
  };
}

// ------------------------------------------------------- Benz's Motorwagen

/** The three-wheeled Patent-Motorwagen, nose toward +X, its wheels on y = 0. */
function motorwagen() {
  const g = new Group();
  const black = '#3a3530';
  const brass = '#F2CD37';
  for (const z of [-0.5, 0.5]) g.add(box(2.4, 0.07, 0.07, '#6C6E68', -0.1, 0.72, z));
  g.add(box(1.0, 0.05, 1.0, '#AA7D55', -0.2, 0.8, 0));
  const rear = [-0.64, 0.64].map((z) => {
    const w = spokedWheel(0.7, black, 12);
    w.position.set(-0.7, 0.7, z);
    g.add(w);
    return w;
  });
  const front = spokedWheel(0.38, black, 8);
  front.position.set(1.15, 0.38, 0);
  g.add(front);
  for (const z of [-0.08, 0.08]) {
    const rod = mesh(new CylinderGeometry(0.03, 0.03, 1, 6), plastic('#6C6E68'));
    span(rod, new Vector3(1.15, 0.38, z), new Vector3(0.85, 1.25, z));
    g.add(rod);
  }
  // The tiller, its handle at the driver's hands.
  const tiller = mesh(new CylinderGeometry(0.03, 0.03, 1, 6), plastic(black));
  span(tiller, new Vector3(0.85, 1.25, 0), new Vector3(0.45, 1.45, 0));
  g.add(tiller, box(0.06, 0.06, 0.5, black, 0.45, 1.42, 0));
  // The bench, buttoned black leather, and its back.
  g.add(box(0.8, 0.14, 1.1, black, -0.25, 1.1, 0), box(0.1, 0.55, 1.1, black, -0.66, 1.18, 0));
  for (const z of [-0.45, 0.45]) g.add(box(0.05, 0.36, 0.05, '#6C6E68', -0.25, 0.74, z));
  // The engine at the back: a cylinder, the brass water tank, and the big horizontal flywheel.
  g.add(box(0.42, 0.38, 0.36, '#6C6E68', -1.0, 0.6, -0.15), round(0.16, 0.45, brass, -1.05, 1.0, 0.15, 12));
  const fly = new Group();
  fly.position.set(-1.1, 0.55, 0.3);
  fly.add(mesh(new TorusGeometry(0.36, 0.05, 6, 20), plastic('#6C6E68')).rotateX(Math.PI / 2));
  for (let k = 0; k < 3; k++) fly.add(box(0.7, 0.04, 0.04, '#6C6E68', 0, 0, 0).rotateY((k * Math.PI) / 3));
  g.add(fly);
  g.add(box(0.06, 0.06, 0.06, brass, 0.1, 1.2, 0.55));
  return { group: g, rear, front, fly };
}

/** Mannheim, 1886: Carl Benz drives his Motorwagen down the street, to the town's astonishment. */
function benz(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 50, 220);
  light(scene, '#eef4ff', '#7a6a4a', 1.05, 2.0, [18, 30, 26]);
  scene.add(baseplate(220, '#A0BCAC'));
  scene.add(slab(80, 4.4, 0.12, '#A0A5A9', 0, 0, 0));
  for (const z of [-3.2, 3.2]) scene.add(slab(80, 2.0, 0.24, '#E4CD9E', 0, 0, z));
  // Town houses along the far side: shops below, three floors of windows, awnings.
  const fac = ['#F6D7B3', '#E4CD9E', '#FFFFFF', '#E4ADC8', '#DFEEA5', '#9FC3E9', '#F6D7B3'];
  for (let k = 0; k < 11; k++) {
    const h = new Group();
    const w = 5;
    const ht = 6 + (k % 3) * 1.4;
    h.add(box(w, ht, 4, fac[k % fac.length], 0, 0, 0), box(w + 0.2, 0.4, 4.3, '#AA7D55', 0, ht, 0));
    h.add(roof(w + 0.2, 4.3, 1.8, '#FF698F', 0, ht + 0.4, 0));
    const p = new Panes();
    for (let i = 0; i < 3; i++) for (let j = 0; j < Math.floor((ht - 2.4) / 1.5); j++) p.add(-1.5 + i * 1.5, 2.9 + j * 1.5, 2.02, 0.7, 1.0);
    h.add(p.build(plastic('#6074A1')));
    h.add(box(3.2, 1.6, 0.08, '#9FC3E9', -0.4, 0.3, 2.02), box(0.9, 1.9, 0.08, '#5c3a21', 1.8, 0, 2.02));
    const awning = new Group();
    for (let s = 0; s < 6; s++) awning.add(box(0.6, 0.06, 1.0, s % 2 ? '#FFFFFF' : ['#FF698F', '#36AEBF', '#A0BCAC'][k % 3], -1.5 + s * 0.6, 0, 0.5));
    awning.rotation.x = 0.35;
    awning.position.set(-0.4, 2.3, 2.0);
    h.add(awning);
    h.position.set(-27 + k * 5.2, 0.24, -6.4);
    scene.add(solid(h, 'house', -w / 2, w / 2, -2, 2.9, 0, ht + 2));
  }
  for (const x of [-16, -6, 4, 14]) scene.add(lampPost(3.4).translateX(x).translateY(0.24).translateZ(2.35));
  for (const x of [-21, 19]) scene.add(tree(1.2).translateX(x).translateY(0.24).translateZ(4.0));

  // A parked carrier's cart, its horse turning its head as the car passes.
  const wagon = cart('#AA7D55');
  wagon.group.position.set(5, 0.12, -1.3);
  wagon.group.rotation.y = -Math.PI / 2;
  scene.add(wagon.group);
  for (let k = 0; k < 3; k++) barrel(wagon.group, 0, wagon.bed, -0.8 + k * 0.8, 0.32, 0.72);
  const nag = horse('#AA7D55', '#3a3530', '#6C6E68');
  nag.group.position.z = 2.9;
  wagon.group.add(nag.group);
  const carter = person(scene, '#6074A1', '#AA7D55', '#3a3530', 7.4, 0.24, -2.7, 0);

  // The car and its driver, in a bowler.
  const mw = motorwagen();
  mw.group.position.set(-12, 0.12, 1.0);
  scene.add(mw.group);
  const driver = figure('#3a3530', '#3a3530', '#3a3530');
  for (const m of driver.group.children.slice(0, 3)) m.visible = false;
  driver.group.position.set(-0.3, 1.24 - 0.64, 0);
  driver.group.rotation.y = Math.PI / 2;
  driver.left.rotation.x = driver.right.rotation.x = -1.15;
  driver.group.add(box(0.36, 0.2, 0.08, '#AA7D55', 0, 1.24, 0.13)); // moustache and beard
  mw.group.add(driver.group);
  const puffs = smoke(300, '#e8e8e8', 0.7);
  scene.add(puffs.points);

  // Onlookers on both pavements, a policeman in a spiked helmet, a dog, two boys who run after it.
  const back = crowd(scene, 14, [-20, 12, -4.0, -3.4], () => 0, { seed: 5, gap: 1.1, y: 0.24 });
  const front = crowd(scene, 7, [-18, 14, 3.3, 3.9], () => Math.PI, { seed: 9, gap: 1.6, y: 0.24, avoid: (x) => [-16, -6, 4, 14, -21, -1, 19].some((l) => Math.abs(l - x) < 1.0) || Math.abs(x - 2) < 1.2 });
  const watchers = [...back, ...front];
  const police = person(scene, '#6074A1', '#6074A1', '#3a3530', 2, 0.24, 3.2, Math.PI);
  police.group.add(mesh(new ConeGeometry(0.06, 0.22, 8), plastic('#F2CD37'), 0, 1.78));
  const boys = [0, 1].map((k) => {
    const b = person(scene, ['#FF698F', '#36AEBF'][k], k ? '#AA7D55' : null, '#6074A1', -9.5 - k * 0.9, 0.24, -2.6, Math.PI / 2);
    b.group.scale.setScalar(0.8);
    return b;
  });
  const hound = dog('#FFFFFF', '#3a3530');
  hound.group.position.set(-7.5, 0.24, 2.75);
  scene.add(hound.group);

  const camera = new PerspectiveCamera(42, aspect, 0.1, 400);
  const carX = (t: number) => {
    const s = Math.max(0, t - 1.4);
    return -12 + (s < 2 ? 0.5 * s * s : 2 + 2 * (s - 2));
  };
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      const x = carX(t);
      const dist = x + 12;
      const bob = t > 1.4 ? 0.02 * Math.sin(t * 22) : 0.01 * Math.sin(t * 30);
      mw.group.position.set(x, 0.12 + bob, 1.0);
      for (const w of mw.rear) w.rotation.z = -dist / 0.7;
      mw.front.rotation.z = -dist / 0.38;
      mw.fly.rotation.y = t * 12;
      if (Math.random() < 0.6) puffs.emit(new Vector3(x - 1.3, 0.75, 1.15), 1, new Vector3(-0.3, 0.55, 0.1), 0.15);
      puffs.update(dt, 2.4);
      driver.group.rotation.y = Math.PI / 2 + 0.05 * Math.sin(t * 3);
      driver.right.rotation.x = -1.15 + (t > 9 && t < 10 ? -1.2 * Math.sin((t - 9) * Math.PI) : 0); // he raises his hat-hand to the crowd
      // Everyone watches it go by; some point, some wave.
      watchers.forEach((f, k) => {
        const p = f.group.position;
        const want = Math.atan2(x - p.x, 1.0 - p.z);
        f.group.rotation.y = turn(f.group.rotation.y, want, Math.min(1, dt * 3));
        const near = Math.max(0, 1 - Math.abs(x - p.x) / 6);
        f.right.rotation.x = -0.2 - (k % 3 === 0 ? 2.5 * near : k % 3 === 1 ? 1.5 * near : 0) + (k % 3 === 0 ? 0.2 * near * Math.sin(t * 8 + k) : 0);
      });
      police.group.rotation.y = turn(Math.PI, Math.atan2(x - 2, 1.0 - 3.2), smooth(3, 5, t));
      police.right.rotation.x = -2.8 * smooth(5.5, 6.0, t) * (1 - smooth(8.5, 9, t));
      // The boys chase it along the far pavement once it is going.
      boys.forEach((b, k) => {
        const x0 = -9.5 - k * 0.9;
        follow(b, (s) => [Math.max(x0, carX(s) - 2.0 - k * 0.9), -2.6], t, Math.PI / 2, 0.24, k, true);
      });
      // The dog runs alongside a little, barking, then stops.
      hound.group.position.x = Math.min(-7.5 + Math.max(0, x + 9), 3);
      hound.group.rotation.y = Math.PI / 2;
      hound.tail.rotation.z = Math.sin(t * 14) * 0.6;
      hound.head.rotation.x = -0.2 * Math.max(0, Math.sin(t * 9));
      nag.head.rotation.y = 0.5 * Math.max(0, 1 - Math.abs(x - 2) / 4);
      nag.head.rotation.x = -0.25 * Math.max(0, 1 - Math.abs(x - 2) / 4);
      carter.right.rotation.x = -1.2 * Math.max(0, 1 - Math.abs(x - 6) / 4);
      carter.group.rotation.y = turn(0, Math.atan2(x - 7.4, 1.0 + 2.7), 0.8);
      const cx = Math.max(-9, Math.min(5, x + 1));
      camKeys(
        camera,
        [
          [0, [-6, 5.0, 13], [-11, 1.2, 0.5]],
          [3, [-4, 5.0, 13.5], [-8, 1.2, 0.5]],
          [12, [6, 5.6, 14], [3, 1.4, 0]],
        ],
        t
      );
      camera.lookAt(cx, 1.3, 0.3);
    },
  };
}

// ------------------------------------------------------- the Berlin Airlift

/** A covered army truck, its cab toward +Z and its tailgate open toward -Z. */
function truck(color = '#A0BCAC') {
  const g = new Group();
  g.add(box(1.8, 0.3, 4.2, '#3a3530', 0, 0.5, 0));
  g.add(box(1.8, 1.3, 1.3, color, 0, 0.8, 1.4), box(1.6, 0.5, 0.06, '#9FC3E9', 0, 1.4, 2.06));
  g.add(box(1.9, 0.12, 2.8, color, 0, 0.8, -0.7), box(0.08, 0.7, 2.8, color, -0.92, 0.92, -0.7), box(0.08, 0.7, 2.8, color, 0.92, 0.92, -0.7));
  const tilt = mesh(new CylinderGeometry(0.95, 0.95, 2.8, 14, 1, true, -Math.PI / 2, Math.PI), plastic('#E4CD9E'));
  tilt.rotation.x = Math.PI / 2;
  tilt.position.set(0, 1.62, -0.7);
  g.add(tilt);
  for (const z of [1.3, -1.3]) for (const x of [-0.95, 0.95]) g.add(mesh(new CylinderGeometry(0.4, 0.4, 0.3, 14), plastic('#3a3530'), x, 0.4, z).rotateZ(Math.PI / 2));
  return solid(g, 'truck', -1.0, 1.0, -2.1, 2.1, 0, 2.6);
}

/** A sack of flour. */
const sack = (c = '#FFFFFF') => {
  const s = new Group();
  s.add(box(0.5, 0.3, 0.32, c, 0, -0.15, 0), box(0.16, 0.08, 0.16, c, 0.28, -0.12, 0));
  return s;
};

/** Tempelhof, 1948: the transports land one after another, the flour goes onto trucks, and a little parachute of sweets drifts down to the children on the rubble. */
function airlift(aspect: number): EventScene {
  const scene = new Scene();
  sky(scene, '#9FC3E9', '#FFFFFF', 70, 320);
  light(scene, '#eef2ff', '#6a7a6a', 1.1, 1.8, [30, 40, 30]);
  scene.add(baseplate(320, '#A0BCAC'));
  scene.add(slab(110, 8, 0.1, '#6C6E68', 0, 0, 4));
  for (let i = 0; i < 26; i++) scene.add(box(2, 0.02, 0.3, '#FFFFFF', -52 + i * 4, 0.1, 4));
  scene.add(slab(44, 20, 0.1, '#A0A5A9', -8, 0, -17));
  // The terminal's long curved front (here straight), its canopy, the central block.
  const term = new Group();
  term.add(box(70, 6, 5, '#E4CD9E', 0, 0, 0), box(70, 0.5, 10, '#A0A5A9', 0, 6, 2.5), box(8, 10, 7, '#E4CD9E', 0, 0, -1));
  const tw = new Panes();
  for (let i = 0; i < 46; i++) for (let j = 0; j < 2; j++) tw.add(-34 + i * 1.5, 1.6 + j * 2.4, 2.52, 0.8, 1.4);
  term.add(tw.build(plastic('#6074A1')));
  for (let i = 0; i < 18; i++) term.add(box(0.3, 6, 0.3, '#A0A5A9', -34 + i * 4, 0, 7.2));
  term.position.set(-6, 0, -38);
  scene.add(solid(term, 'terminal', -35, 35, -4, 7.5, 0, 10));
  // Bombed-out flats beyond.
  for (let k = 0; k < 9; k++) {
    const h = 4 + ((k * 7) % 5) * 1.6;
    const w = box(5, h, 0.8, k % 2 ? '#A0A5A9' : '#E4CD9E', -40 + k * 9, 0, -52);
    scene.add(w);
    const hw = new Panes();
    for (let i = 0; i < 3; i++) for (let j = 0; j < Math.floor(h / 1.8); j++) hw.add(-41.5 + k * 9 + i * 1.5, 1.2 + j * 1.8, -51.58, 0.7, 1.0);
    scene.add(hw.build(plastic('#3a3530')));
  }
  // The rubble mound by the fence, where the children wait.
  const MX = 7;
  const MZ = 20;
  scene.add(slab(9, 4.5, 0.5, '#A0A5A9', MX, 0, MZ), slab(6, 3, 0.5, '#E4CD9E', MX, 0.5, MZ), slab(3.4, 1.8, 0.5, '#A0A5A9', MX, 1.0, MZ));
  for (let k = 0; k < 16; k++) scene.add(brick(2, 1 + (k % 2), 3, k % 3 ? '#c0533f' : '#A0A5A9').translateX(MX - 4.2 + ((k * 37) % 84) / 10).translateZ(MZ + (k % 2 ? 2.0 : -2.0) + ((k * 13) % 5) / 10).rotateY(k));
  for (let k = 0; k < 22; k++) scene.add(box(0.12, 1.4, 0.12, '#6C6E68', -14 + k * 1.6, 0, 14.5));
  for (const y of [0.5, 1.0, 1.35]) scene.add(box(34, 0.03, 0.03, '#6C6E68', 2.8, y, 14.5));
  const kids: Fig[] = [];
  const spots: [number, number, number][] = [[MX - 0.8, 1.5, MZ], [MX + 0.7, 1.5, MZ + 0.3], [MX - 2.3, 1.0, MZ + 0.8], [MX + 2.3, 1.0, MZ - 0.6], [MX + 3.8, 0.5, MZ + 1.2], [MX - 3.7, 0.5, MZ - 1.0], [MX + 0.1, 1.0, MZ + 1.25]];
  spots.forEach(([x, y, z], k) => {
    const f = person(scene, ['#FF698F', '#36AEBF', '#F8BB3D', '#DFEEA5', '#AC78BA', '#6074A1', '#E4ADC8'][k], k % 3 === 1 ? '#AA7D55' : null, ['#6074A1', '#3a3530', '#AA7D55'][k % 3], x, y, z, Math.PI + 0.3);
    if (k % 3 !== 1) hair(f, ['#F8BB3D', '#5c3a21', '#AA7D55'][k % 3], k % 2 === 0);
    f.group.scale.setScalar(0.8);
    kids.push(f);
  });

  // The parked transport being unloaded, a chain of men handing sacks to a truck.
  const parked = transport('#A0A5A9');
  parked.group.position.set(-10, 0, -17);
  scene.add(parked.group);
  scene.add(solid(new Object3D(), 'parked plane', -6.5, 6.5, -1, 1, 0, 3).translateX(-10).translateZ(-17));
  parked.group.add(box(1.0, 1.0, 0.04, '#3a3530', -2.2, 1.4, 0.82), box(1.0, 0.06, 0.5, '#6C6E68', -2.2, 1.3, 1.08));
  const lorry = truck();
  lorry.position.set(-12.6, 0, -10.2);
  scene.add(lorry);
  for (let k = 0; k < 6; k++) scene.add(sack().translateX(-13.0 + (k % 2) * 0.6).translateY(1.3 + Math.floor(k / 4) * 0.3).translateZ(-11.6 + Math.floor((k % 4) / 2) * 0.5));
  const chain = [person(scene, '#A0BCAC', '#A0BCAC', '#A0BCAC', -12.2, 0.1, -15.4, 0), person(scene, '#E4CD9E', null, '#6C6E68', -12.4, 0.1, -14.2, Math.PI / 2), person(scene, '#A0BCAC', '#A0BCAC', '#A0BCAC', -12.6, 0.1, -13.0, 0)];
  hair(chain[1], '#5c3a21');
  const pts = [new Vector3(-12.2, 1.4, -16.0), new Vector3(-12.2, 1.1, -15.0), new Vector3(-12.4, 1.1, -13.8), new Vector3(-12.6, 1.1, -12.6), new Vector3(-12.6, 1.35, -11.8)];
  const moving = [0, 1, 2].map(() => {
    const s = sack();
    scene.add(s);
    return s;
  });
  // A marshaller who brings the landed plane in.
  const marshal = person(scene, '#F8BB3D', '#FFFFFF', '#3a3530', -21, 0.1, 4, Math.PI / 2);
  for (const side of ['left', 'right'] as const) marshal[side].add(box(0.06, 0.4, 0.06, '#FF698F', 0, -0.55, 0.05));

  // The landing transports, and the little parachute.
  const A = transport('#A0A5A9');
  const B = transport('#E4CD9E');
  for (const p of [A, B]) {
    p.group.rotation.order = 'YZX';
    p.group.rotation.y = Math.PI;
    scene.add(p.group);
  }
  const chute = new Group();
  const canopy = mesh(new SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), plastic('#FFFFFF'));
  chute.add(canopy);
  for (let k = 0; k < 4; k++) {
    const line = mesh(new CylinderGeometry(0.01, 0.01, 1, 4), plastic('#E4CD9E'));
    span(line, new Vector3(Math.cos(k * 1.57) * 0.45, 0, Math.sin(k * 1.57) * 0.45), new Vector3(0, -0.75, 0));
    chute.add(line);
  }
  chute.add(box(0.22, 0.16, 0.16, '#FF698F', 0, -0.9, 0));
  chute.visible = false;
  scene.add(chute);

  // A plane on approach at distance s along the glide path, rolling out after touchdown.
  const glide = (s: number): { x: number; y: number; pitch: number } => {
    if (s < 4) {
      const u = s / 4;
      return { x: 46 - 9 * s, y: 9 * Math.pow(1 - u, 1.35), pitch: 0.04 + 0.06 * smooth(3, 4, s) };
    }
    const tau = Math.min(s - 4, 4.9);
    return { x: 10 - (9 * tau - 0.92 * tau * tau), y: 0, pitch: 0.1 * (1 - smooth(4, 4.8, s)) };
  };
  const place = (p: ReturnType<typeof transport>, s: number, z: number) => {
    const g = glide(s);
    p.group.position.set(g.x, g.y, z);
    p.group.rotation.z = g.pitch;
  };
  const chuteFrom = new Vector3(46 - 9 * 0.9, 9 * Math.pow(1 - 0.9 / 4, 1.35) + 0.6, 4);
  const chuteTo = new Vector3(MX + 0.7, 1.5 + 0.8 * 1.5, MZ + 0.3);
  const camera = new PerspectiveCamera(42, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 12,
    update(t) {
      place(A, t, 4);
      place(B, t - 6, 4);
      B.group.visible = t > 6;
      const spinA = t < 8.9 ? 40 : 40 * (1 - smooth(8.9, 10.5, t));
      for (const h of A.props) h.rotation.x = t * spinA;
      for (const h of B.props) h.rotation.x = t * 40;
      for (const h of parked.props) h.rotation.x = 0.4;
      // The sweets: dropped on approach, drifting down on the wind to the children.
      const u = smooth(0.9, 9.4, t);
      chute.visible = t > 0.9;
      chute.position.lerpVectors(chuteFrom, chuteTo, u);
      chute.position.y += Math.sin(u * Math.PI) * 1.5 + 0.9 * (1 - u);
      chute.position.x += Math.sin(t * 1.3) * 0.6 * (1 - u);
      chute.rotation.z = Math.sin(t * 1.7) * 0.18 * (1 - u);
      if (t > 9.4) chute.position.copy(chuteTo).add(new Vector3(0, 0.75, 0));
      canopy.scale.y = t > 9.4 ? 0.4 : 1;
      // The children wave at every plane; the one under the parachute reaches for it.
      kids.forEach((f, k) => {
        const wave = 0.6 + 0.4 * Math.sin(t * 0.7 + k);
        cheer(f, t, wave, k);
        f.group.rotation.y = Math.PI + 0.3 + 0.4 * Math.sin(t * 0.5 + k);
      });
      kids[1].right.rotation.x = kids[1].left.rotation.x = -2.9 * smooth(7.5, 8.5, t);
      kids[1].group.rotation.y = Math.PI * 0.5;
      // The chain passes sacks: each sack goes hand to hand to the truck, one after another.
      moving.forEach((s, k) => {
        const p = ((((t * 0.55 + k / 3) % 1) + 1) % 1) * (pts.length - 1);
        const i = Math.max(0, Math.min(pts.length - 2, Math.floor(p)));
        s.position.lerpVectors(pts[i], pts[i + 1], smooth(0, 1, p - i));
      });
      chain.forEach((f, k) => {
        const sw = Math.sin(t * 3.45 + k * 2.1);
        f.left.rotation.x = f.right.rotation.x = -1.1 + 0.3 * sw;
        f.group.rotation.y = (k === 1 ? Math.PI / 2 : 0) + 0.5 * sw;
      });
      // The marshaller waves the landed plane in.
      const wave = smooth(6.5, 7, t);
      marshal.left.rotation.x = -2.8 * wave + 0.4 * Math.sin(t * 6) * wave;
      marshal.right.rotation.x = -2.8 * wave - 0.4 * Math.sin(t * 6) * wave;
      camKeys(
        camera,
        [
          [0, [2, 6, 34], [22, 4.5, 6]],
          [4, [-1, 5.5, 32], [8, 2.5, 6]],
          [8, [-4, 8.5, 32], [-9, 1.5, -6]],
          [12, [2, 4.6, 29], [7, 3, 16]],
        ],
        t
      );
    },
  };
}

// ------------------------------------------------------- Reunification

/** Berlin, midnight, 3 October 1990: the flag goes up before the Reichstag, and the crowd and the sky erupt. */
function reunification(aspect: number): EventScene {
  const scene = new Scene();
  nightSky(scene, '#1b2244', '#3f4c78', new Vector3(-55, 46, -130));
  light(scene, '#8090c0', '#2a2a3a', 0.75, 0.6, [-30, 40, 30], '#c9d6ff');
  scene.add(baseplate(260, '#A0BCAC'));
  scene.add(slab(40, 8, 0.12, '#A0A5A9', 0, 0, -10));
  const stone = '#E4CD9E';
  // The Reichstag: a long block, four corner towers, the portico of six columns, its pediment.
  const rt = new Group();
  rt.add(box(32, 1.4, 10, '#A0A5A9', 0, 0, 0), box(30, 7.5, 9, stone, 0, 1.4, 0), box(30.4, 0.5, 9.4, '#F6D7B3', 0, 8.9, 0));
  for (const x of [-13.5, 13.5]) for (const z of [-3.2, 3.2]) rt.add(box(4, 9.8, 4, stone, x, 1.4, z), box(4.4, 0.6, 4.4, '#F6D7B3', x, 11.2, z));
  rt.add(box(12.6, 0.8, 3.2, '#A0A5A9', 0, 1.4, 6.0)); // the stair landing
  for (let k = 0; k < 4; k++) rt.add(box(12.6 + k * 0.4, 0.35, 0.6, '#A0A5A9', 0, 1.4 - (k + 1) * 0.35, 7.9 + k * 0.6));
  for (let k = 0; k < 6; k++) rt.add(round(0.45, 6.3, stone, -5 + k * 2, 2.2, 6.4, 16));
  rt.add(box(12.4, 1.0, 3.0, '#F6D7B3', 0, 8.5, 6.2), roof(12.8, 3.2, 2.4, stone, 0, 9.5, 6.2));
  rt.add(box(12, 0.5, 0.2, '#6C6E68', 0, 8.75, 7.75)); // the inscription band (plain)
  const lit = new Panes();
  for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) {
    const x = -12.5 + i * 1.47;
    if (Math.abs(x) < 6.5 && j === 0) continue;
    lit.add(x, 3.2 + j * 2.8, 4.52, 0.7, 1.6);
  }
  rt.add(lit.build(glow('#ffd88a')));
  rt.add(box(20, 0.8, 5, '#6C6E68', 0, 9.4, -1)); // the flat roof where the dome once was
  rt.position.set(0, 0, -22);
  scene.add(solid(rt, 'Reichstag', -16, 16, -5, 10, 0, 12));
  for (const x of [-12, -4, 4, 12]) {
    const l = new PointLight('#ffd49a', 60, 24, 1.3);
    l.position.set(x, 1.5, -9);
    scene.add(l);
  }
  // The flagpole, and the flag that goes up it.
  const POLE = 14;
  scene.add(round(0.4, 0.4, '#A0A5A9', 0, 0.12, -7, 12), round(0.12, POLE, '#E4E4E4', 0, 0.12, -7, 10), mesh(new SphereGeometry(0.2, 10, 8), gold(), 0, POLE + 0.25, -7));
  scene.add(solid(new Object3D(), 'flagpole', -0.4, 0.4, -7.4, -6.6, 0, POLE));
  const flag = wavingFlag(['#3a3530', '#FF698F', '#F2CD37'], 6, 3.6, true);
  scene.add(flag.group);
  const spot = new PointLight('#fff2d0', 16, 14, 1.4);
  scene.add(spot);
  // The crowd on the lawn, some with little flags.
  const people = crowd(scene, 120, [-15, 15, -3.5, 15], (x, z) => Math.atan2(-x, -7 - z), { seed: 21, gap: 0.68, avoid: (x, z) => Math.abs(x) < 1.6 && z < -2.2 });
  people.forEach((f, k) => {
    if (k % 4 === 0) {
      const g = new Group();
      g.add(box(0.03, 0.9, 0.03, '#AA7D55', 0, -0.95, 0.05));
      ['#3a3530', '#FF698F', '#F2CD37'].forEach((c, i) => g.add(box(0.36, 0.08, 0.02, c, 0.2, -0.56 - i * 0.08, 0.05)));
      f.right.add(g);
    }
  });
  const fw = fireworks(2000, 0.7);
  scene.add(fw.points);
  const colors = ['#F2CD37', '#FF698F', '#FFFFFF', '#9FC3E9', '#DFEEA5'];
  let nextBurst = 7.6;
  let seed = 3;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const camera = new PerspectiveCamera(44, aspect, 0.1, 500);
  return {
    scene,
    camera,
    duration: 12,
    update(t, dt) {
      const up = smooth(1.2, 7.6, t);
      const y = 4.2 + (POLE - 0.2 - 4.2) * up;
      flag.group.position.set(0.12, y, -7);
      flag.update(t, 0, 0.12 + 0.1 * up);
      spot.position.set(2, y - 1.5, -4);
      const roar = smooth(7.4, 8.2, t);
      people.forEach((f, k) => {
        const k2 = (f.group.userData.k as number) ?? k;
        cheer(f, t, 0.15 + 0.85 * roar * (k2 % 5 === 0 ? 0.6 : 1), k2);
        f.group.position.y = roar * Math.max(0, Math.sin(t * 6 + k2)) * 0.12 * (k2 % 3 === 0 ? 1 : 0);
      });
      while (t >= nextBurst && t < 12) {
        fw.burst(new Vector3(-14 + rnd() * 28, 18 + rnd() * 9, -30 + rnd() * 10), 90, colors[Math.floor(rnd() * colors.length)], 5 + rnd() * 3);
        nextBurst += 0.28 + rnd() * 0.3;
      }
      fw.update(dt);
      camKeys(
        camera,
        [
          [0, [0, 5, 26], [0, 6, -12]],
          [5, [5, 4.4, 15], [0, 8.5, -8]],
          [8, [3, 3.6, 9], [0, 12, -8]],
          [12, [-4, 7.5, 27], [0, 9.5, -12]],
        ],
        t
      );
    },
  };
}

/**
 * The card moves on 11 s after it opens, so a scene has about ten seconds on
 * screen: each is timed over 12 s and played a little faster, to finish in ten.
 */
function paced(build: (aspect: number) => EventScene, seconds = 10): (aspect: number) => EventScene {
  return (aspect) => {
    const ev = build(aspect);
    const k = ev.duration / seconds;
    const update = ev.update.bind(ev);
    return { ...ev, duration: seconds, update: (t, dt) => update((Number.isFinite(t) ? t : 0) * k, (Number.isFinite(dt) ? dt : 0) * k) };
  };
}

// ======================================================= the scenes

export const SCENES: SceneDef[] = [
  { test: /^gutenberg.s press$/i, build: paced(gutenberg), caption: 'Gutenberg’s workshop, Mainz · c. 1450' },
  { test: /^luther.s theses$/i, build: paced(luther), caption: 'The Castle Church, Wittenberg · 31 October 1517' },
  { test: /^the hanseatic league$/i, build: paced(hansa), caption: 'The harbour at Lübeck · 14th century' },
  { test: /^benz.s motorwagen$/i, build: paced(benz), caption: 'Mannheim · 1886' },
  { test: /^the berlin airlift$/i, build: paced(airlift), caption: 'Tempelhof Airport, Berlin · 1948–49' },
  { test: /^(german )?reunification$/i, build: paced(reunification), caption: 'The Reichstag, Berlin · 3 October 1990, midnight' },
];


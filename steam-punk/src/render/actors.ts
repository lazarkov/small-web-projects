import { MOVES } from '../game/combo';
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DynamicDrawUsage, Euler,
  InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, RingGeometry, Scene, Vector3, type Material,
} from 'three';

import { FLAG, lookBuild, lookFlags, lookHeight, lookOutfit, lookTrim, OUTFIT } from '../game/looks';
import { CAR, isLaw, KIND, ST, WEAPON, WEAPONS, type Car, type Char } from '../game/types';
import { PAL } from '../palette';

const MAX_CHARS = 210;
const MAX_CARS = 64;
const MAX_BITS = MAX_CHARS * 7;
const MAX_MARKS = 40;
const MAX_PARTS = MAX_CARS * 10;
const MAX_LAMPS = MAX_CARS * 7;
/** People are drawn a little larger than life (arcade proportions) so arms, legs and fists read from above. */
const PEOPLE = 1.25;
/** Ground clearance: where the body starts. */
const CLEAR = 0.3;

/**
 * Silhouettes per car type, as shares of the spec's length and width: lower body height, glasshouse
 * length / centre (+ is forward) / width / height, roof length (share of the glasshouse) and offset.
 */
interface Shape { body: number; cabY?: number; cab: number; cabX: number; cabW: number; glass: number; roof: number; roofX: number; kei?: boolean; chromeBumper?: boolean }
const SHAPES: Record<number, Shape> = {
  // N-Box / Tanto: tall box, short nose, near-vertical back.
  [CAR.kei]: { body: 0.6, cab: 0.74, cabX: -0.12, cabW: 0.95, glass: 0.74, roof: 0.86, roofX: -0.06, kei: true },
  // Crown: long, low three-box saloon, a little chrome up front.
  [CAR.sedan]: { body: 0.52, cab: 0.44, cabX: -0.05, cabW: 0.88, glass: 0.5, roof: 0.8, roofX: -0.02, chromeBumper: true },
  // JPN Taxi: tall and rounded, upright glasshouse, short bonnet.
  [CAR.taxi]: { body: 0.62, cab: 0.62, cabX: -0.05, cabW: 0.92, glass: 0.62, roof: 0.78, roofX: -0.04 },
  // HiAce: one-box, flat front, tall.
  [CAR.van]: { body: 0.72, cab: 0.92, cabX: 0.03, cabW: 0.96, glass: 0.74, roof: 0.9, roofX: -0.05 },
  // The Brass Rocket: a low coupe.
  [CAR.rocket]: { body: 0.4, cab: 0.34, cabX: -0.12, cabW: 0.82, glass: 0.36, roof: 0.8, roofX: -0.05 },
  // Crown patrol car.
  [CAR.police]: { body: 0.52, cab: 0.44, cabX: -0.05, cabW: 0.88, glass: 0.5, roof: 0.82, roofX: 0 },
  // Gang cruiser: a stretched saloon.
  [CAR.gang]: { body: 0.5, cab: 0.4, cabX: -0.1, cabW: 0.86, glass: 0.46, roof: 0.85, roofX: -0.02, chromeBumper: true },
  // Hijet / Carry: low chassis (the bed floor); the cab is built from parts.
  [CAR.keiTruck]: { body: 0.35, cabY: 0.3, cab: 0.31, cabX: 0.33, cabW: 0.95, glass: 0.5, roof: 1.02, roofX: 0, kei: true },
  // Prius: wedge with a high, short roof over a long glasshouse.
  [CAR.hatch]: { body: 0.5, cab: 0.5, cabX: 0.0, cabW: 0.88, glass: 0.52, roof: 0.66, roofX: 0.1 },
  // Kidotai riot van: a big armoured one-box, mesh over the windows.
  [CAR.swatVan]: { body: 0.78, cab: 0.94, cabX: 0.02, cabW: 0.96, glass: 0.8, roof: 0.94, roofX: -0.03 },
  // The steam tank is built separately (hull, tracks, turret); this is only a fallback.
  [CAR.tank]: { body: 0.6, cab: 0.4, cabX: -0.05, cabW: 0.7, glass: 0.6, roof: 0.8, roofX: 0 },
};
/** Hostiles closer than this get a ground ring and a floating diamond. */
const THREAT_R = 40;

const _m = new Matrix4();
const _base = new Matrix4();
const _up = new Matrix4();
const _arm = new Matrix4();
const _hand = new Matrix4();
const _part = new Matrix4();
const _t = new Matrix4();
const _e = new Euler();
const _v = new Vector3();
const _c = new Color();
const TAXI = PAL.taxi.map((h) => new Color(h));
const POLICE_BODY = new Color(PAL.police.body), POLICE_DOOR = new Color(PAL.police.door);
const GLASS = new Color('#33475c'), WRECK = new Color('#2a2a2c'), WRECK_DARK = new Color('#18181a'), BURN = new Color('#ff9a3c');
const HEAD = new Color('#fff8d8'), TAIL = new Color('#c8222e'), ANDON = new Color(PAL.car.andon), SIREN_R = new Color('#ff2a40'), SIREN_DIM = new Color('#5a0c14'), SIREN_OFF = new Color('#b0303a');
const PLATE = new Color(PAL.car.plate), PLATE_KEI = new Color(PAL.car.plateKei), PLATE_TAXI = new Color(PAL.car.plateTaxi);
const TRIM_DARK = new Color(PAL.car.trim), CHROME_C = new Color(PAL.car.chrome);
const _paint = new Color();
const YAK_CAR = new Color(PAL.yakuza.car), YAK_TRIM = new Color(PAL.yakuza.carTrim), YAK_GLASS = new Color('#222b38');
const BIKER_CARS = PAL.biker.cars.map((h) => new Color(h)), BIKER_STRIPE = new Color(PAL.biker.carStripe);
const VAN_STRIPE = new Color(PAL.swat.vanStripe), VAN_GRILLE = new Color(PAL.swat.grille);
const TANK_DARK = new Color(PAL.army.tankDark), TANK_TURRET = new Color(PAL.army.tank).multiplyScalar(1.12), BRASS_C = new Color(PAL.brass), ROUNDEL = new Color(PAL.army.roundel), ROUNDEL_BG = new Color('#f4f2ec');

const hx = (s: string) => parseInt(s.slice(1), 16);
const TRIM = PAL.trim.map(hx), BAGS = PAL.bags.map(hx), BANDS = PAL.biker.bands.map(hx), PARASOL = [...PAL.harajuku, '#f4f2ec', '#e8bcc8'].map(hx);
const WHITE = 0xffffff, GOLD = hx(PAL.yakuza.gold), SHADES = hx(PAL.yakuza.shades), BIKER_TRIM = hx(PAL.biker.trim);
const COLLAR = hx(PAL.school.collar), SCARF = hx(PAL.school.scarf), MASK = 0xf4f6f6, GUNMETAL = 0x2a2c31, CHROME = 0xc9ced6, BAT = 0xc8995a;
const HIT_RED = 0xff3048;
const VISOR = hx(PAL.swat.visor), SHIELD = hx(PAL.swat.shield), SHIELD_WIN = 0x5a6a80, SWAT_PAD = hx('#1c2540'), PACK = hx(PAL.army.pack);
/** Faction colours for threat rings (and the minimap / tracers use the same family). */
export const FACTION: Record<number, string> = {
  [KIND.cop]: '#4f8aff', [KIND.yakuza]: '#ffc933', [KIND.biker]: '#ff4fd8', [KIND.ped]: '#ff5a3a', [KIND.player]: '#fff27a',
  [KIND.swat]: '#2e6bff', [KIND.soldier]: '#b8d04a',
};
const FACTION_C: Record<number, Color> = Object.fromEntries(Object.entries(FACTION).map(([k, v]) => [k, new Color(v)]));
const THREAT = new Color('#ff2238'), THREAT_HI = new Color('#ffffff');

/** What the renderer needs to know about the threat to the player (Game satisfies it). */
export interface Threat { hurtFrom: Char | null; hurtT: number }

function inst(geo: BufferGeometry, mat: Material, n: number, scene: Scene, colors = true): InstancedMesh {
  const m = new InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  if (colors) {
    m.setColorAt(0, _c.set('#ffffff'));
    m.instanceColor!.setUsage(DynamicDrawUsage);
  }
  m.count = 0;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

/** Merges boxes into one geometry with a per-vertex grey (multiplied with the instance colour). */
function shaded(parts: [BufferGeometry, number][]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  let base = 0;
  for (const [g, k] of parts) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(k, k, k);
    }
    const ix = g.index!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
    base += p.count;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  out.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  out.setIndex(idx);
  return out;
}

/**
 * Every person and car on screen in about twenty instanced draw calls. A person is a torso, head, hair,
 * two legs (with dark shoes), two arms and the weapon, plus a coat/skirt hem and up to seven small
 * boxes from one shared pool (shirt fronts, ties, sunglasses, headbands, pompadours, bags, backpacks,
 * parasols). What each wears comes from Char.look (src/game/looks.ts). Hostiles near the player get a
 * faction-coloured ground ring and a red diamond; whoever just hit the player flashes.
 * Cars are Japanese street cars built from boxes, one silhouette per type (SHAPES): body, glasshouse,
 * roof, four tyres, bumpers, mirrors, number plates and lamps, and a small brass chimney; the kei truck's
 * cab and bed, the patrol car's white doors and light bar and the gang cars' trim come from a shared
 * pool of parts.
 */
export class ActorRenderer {
  private torso: InstancedMesh;
  private head: InstancedMesh;
  private hat: InstancedMesh;
  private legs: InstancedMesh;
  private shins: InstancedMesh;
  private arms: InstancedMesh;
  private forearms: InstancedMesh;
  private hands: InstancedMesh;
  private gun: InstancedMesh;
  private coat: InstancedMesh;
  private bits: InstancedMesh;
  private diamond: InstancedMesh;
  private ring: InstancedMesh;
  private body: InstancedMesh;
  private cabin: InstancedMesh;
  private roof: InstancedMesh;
  private carParts: InstancedMesh;
  private wheels: InstancedMesh;
  private lamp: InstancedMesh;
  private chimney: InstancedMesh;
  private shadow: InstancedMesh;
  private marker: InstancedMesh;
  /** Which gang owns each gang car (fixed when first seen with a gang driver), keyed by car id. */
  private carGang = new Int8Array(256);
  private carSeed = new Float32Array(256);
  private nBits = 0;

  constructor(scene: Scene) {
    const lam = new MeshLambertMaterial({ color: '#ffffff' });
    const shade = new MeshLambertMaterial({ color: '#ffffff', vertexColors: true });
    // Torso: a V from broad shoulders (with rounded deltoid caps) down to a narrower waist, a chest
    // that sticks out a little at the front. y 0 = hips, 0.62 = the shoulder line.
    this.torso = inst(shaded([
      [new BoxGeometry(0.24, 0.16, 0.34).translate(0, 0.08, 0), 0.9], // hips
      [new BoxGeometry(0.22, 0.18, 0.3).translate(0, 0.24, 0), 0.94], // waist
      [new BoxGeometry(0.28, 0.3, 0.38).translate(0, 0.47, 0), 1], // ribcage and chest
      [new BoxGeometry(0.04, 0.16, 0.3).translate(0.14, 0.46, 0), 1.04], // pecs, a touch lighter
      [new BoxGeometry(0.2, 0.1, 0.1).translate(0, 0.57, 0.2), 0.96], // shoulders, rounding the corners
      [new BoxGeometry(0.2, 0.1, 0.1).translate(0, 0.57, -0.2), 0.96],
    ]), shade, MAX_CHARS, scene);
    // Head: a skull a little longer than wide, a neck, a nose and ears so you can tell which way it faces.
    this.head = inst(shaded([
      [new BoxGeometry(0.25, 0.24, 0.23).translate(0, 0.16, 0), 1], // cranium
      [new BoxGeometry(0.2, 0.08, 0.19).translate(0.02, 0.04, 0), 0.97], // jaw, narrower
      [new BoxGeometry(0.11, 0.08, 0.11).translate(-0.01, -0.02, 0), 0.85], // neck
      [new BoxGeometry(0.04, 0.06, 0.04).translate(0.135, 0.12, 0), 0.9], // nose
      [new BoxGeometry(0.05, 0.07, 0.03).translate(-0.01, 0.15, 0.125), 0.88], // ears
      [new BoxGeometry(0.05, 0.07, 0.03).translate(-0.01, 0.15, -0.125), 0.88],
    ]), shade, MAX_CHARS, scene);
    this.hat = inst(new BoxGeometry(0.28, 0.12, 0.26).translate(0, 0.06, 0), lam, MAX_CHARS, scene);
    // Legs in two parts that bend at the knee: a thigh (hip to knee, 0.4) and a shin with the shoe (0.42).
    this.legs = inst(shaded([
      [new BoxGeometry(0.16, 0.42, 0.16).translate(0, -0.2, 0), 1],
      [new BoxGeometry(0.12, 0.08, 0.13).translate(0.01, -0.4, 0), 0.94], // knee
    ]), shade, MAX_CHARS * 2, scene);
    this.shins = inst(shaded([
      [new BoxGeometry(0.13, 0.34, 0.13).translate(0, -0.17, 0), 0.95],
      [new BoxGeometry(0.26, 0.08, 0.12).translate(0.06, -0.38, 0), 0.22], // shoe, toes forward
    ]), shade, MAX_CHARS * 2, scene);
    // Arms: upper arm and forearm (sleeve colour), bending at the elbow, and a skin-coloured fist.
    this.arms = inst(new BoxGeometry(0.12, 0.31, 0.12).translate(0, -0.15, 0), lam, MAX_CHARS * 2, scene);
    this.forearms = inst(new BoxGeometry(0.1, 0.27, 0.1).translate(0, -0.135, 0), lam, MAX_CHARS * 2, scene);
    this.hands = inst(shaded([
      [new BoxGeometry(0.1, 0.11, 0.08).translate(0, -0.055, 0), 1],
      [new BoxGeometry(0.035, 0.05, 0.04).translate(0.06, -0.035, 0), 0.9], // thumb
    ]), shade, MAX_CHARS * 2, scene);
    // Weapons: a unit-length box from the grip forward; scaled per weapon.
    this.gun = inst(new BoxGeometry(1, 1, 1).translate(0.5, 0, 0), lam, MAX_CHARS, scene);
    // Coat / skirt hem: a square frustum hanging down from y = 0 (unit top, 1.3x flare at the bottom).
    this.coat = inst(new CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 1.3, 1, 4, 1).rotateY(Math.PI / 4).translate(0, -0.5, 0), lam, MAX_CHARS, scene);
    this.bits = inst(new BoxGeometry(1, 1, 1), lam, MAX_BITS, scene);
    this.diamond = inst(new OctahedronGeometry(0.2, 0).scale(1, 1.5, 1), new MeshBasicMaterial({ color: '#ffffff' }), MAX_MARKS, scene);
    this.diamond.renderOrder = 6;
    this.ring = inst(new RingGeometry(0.72, 0.95, 20).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }), MAX_MARKS, scene);
    this.ring.renderOrder = -1;
    this.body = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lam, MAX_CARS, scene);
    this.cabin = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lam, MAX_CARS, scene);
    this.roof = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lam, MAX_CARS, scene);
    this.carParts = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lam, MAX_PARTS, scene);
    this.wheels = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new MeshLambertMaterial({ color: '#161618' }), MAX_CARS * 4, scene, false);
    this.lamp = inst(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new MeshBasicMaterial({ color: '#ffffff' }), MAX_LAMPS, scene);
    this.chimney = inst(new CylinderGeometry(0.08, 0.11, 0.42, 6).translate(0, 0.21, 0), new MeshLambertMaterial({ color: '#c99a3e' }), MAX_CARS * 2, scene, false);
    this.shadow = inst(new CircleGeometry(1, 12).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }), MAX_CHARS + MAX_CARS, scene, false);
    this.shadow.renderOrder = -1;
    this.marker = inst(new CylinderGeometry(0.9, 0.9, 0.05, 16, 1, true).translate(0, 0.08, 0), new MeshBasicMaterial({ color: '#fff27a', transparent: true, opacity: 0.8, depthWrite: false }), 2, scene, false);
  }

  /** One small box from the shared pool, at (x, y, z) in `parent` space. */
  private bit(parent: Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: number): void {
    if (this.nBits >= MAX_BITS) return;
    _m.copy(parent).multiply(_t.makeTranslation(x, y, z)).multiply(_part.makeScale(sx, sy, sz));
    this.bits.setMatrixAt(this.nBits, _m);
    this.bits.setColorAt(this.nBits, _c.setHex(col));
    this.nBits++;
  }

  /** One small car part (bottom-anchored box) at (x, y, z) in the car's frame. */
  private carPart(base: Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: Color, i: number): void {
    _m.copy(base).multiply(_t.makeTranslation(x, y, z)).multiply(_part.makeScale(sx, sy, sz));
    this.carParts.setMatrixAt(i, _m);
    this.carParts.setColorAt(i, col);
  }

  /** One unlit lamp box (lights, plates, roof signs) in the car's frame. */
  private lampAt(base: Matrix4, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: Color, i: number): void {
    _m.copy(base).multiply(_t.makeTranslation(x, y, z)).multiply(_part.makeScale(sx, sy, sz));
    this.lamp.setMatrixAt(i, _m);
    this.lamp.setColorAt(i, col);
  }

  update(chars: Char[], cars: Car[], player: Char, time: number, threat?: Threat): void {
    let nF = 0, nT = 0, nL = 0, nA = 0, nH = 0, nG = 0, nS = 0, nC = 0, nD = 0, nR = 0;
    this.nBits = 0;
    const px = player.car ? player.car.x : player.x, pz = player.car ? player.car.z : player.z;
    const attacker = threat && threat.hurtT < 1.5 ? threat.hurtFrom : null;
    const flashOn = Math.sin(time * 28) > 0;
    for (const c of chars) {
      if (!c.active || c.state === ST.inCar || nT >= MAX_CHARS) continue;
      const lying = c.state === ST.down || c.state === ST.dead;
      const staff = c.name !== '' && c.kind === KIND.ped;
      const outfit = staff ? OUTFIT.casual : lookOutfit(c);
      const flags = staff ? 0 : lookFlags(c);
      const H = lookHeight(c), B = lookBuild(c);
      const speed = Math.hypot(c.vx, c.vz);
      const moving = !lying && speed > 0.3;
      const running = speed > 3;
      const elder = outfit === OUTFIT.elder;

      // Walk cycle: stride grows with speed; the body bobs, leans into a run and the shoulders
      // counter-rotate against the hips.
      // Hip swing about +-25 degrees walking, +-45 running; arms swing opposite and less.
      const go = moving ? Math.min(1, speed / 1.4) : 0;
      let amp = go * (running ? 0.62 : 0.42);
      if (elder) amp *= 0.6;
      const s = Math.sin(c.anim), co = Math.cos(c.anim);
      const sw = s * amp;
      const armAmp = go * (running ? 0.26 + Math.min(1, (speed - 3) / 4) * 0.22 : 0.26) * (elder ? 0.5 : 1);
      // The body is highest as the legs pass each other, lowest as a heel strikes.
      const bob = moving ? (Math.abs(co) - 0.5) * (running ? 0.07 : 0.025) : 0;
      const lean = (running ? 0.16 : moving ? 0.04 : 0) + (elder ? 0.28 : 0);
      let twist = s * go * (running ? 0.14 : 0.08);
      // Bare-handed combo moves (player): 0..1 through the strike.
      const mv = !lying && c.attackT > 0 ? c.move : 0;
      const mu = mv ? 1 - c.attackT / MOVES[mv - 1].cd : 0;
      const ext = mv ? Math.min(1, Math.sin(Math.min(1, mu * 1.25) * Math.PI) * 1.6) : 0; // snap out, pull back
      const kick = mv === 3 || mv === 4 || mv === 5;
      if (mv === 1) twist -= 0.3 * ext;
      else if (mv === 2) twist += 0.4 * ext;

      _base.makeRotationY(-c.heading);
      _base.setPosition(c.x, 0, c.z);
      if (lying) {
        _part.makeRotationZ(Math.PI / 2).setPosition(0.85, 0.17, 0);
        _base.multiply(_part);
      } else if (c.state === ST.enter) {
        _base.multiply(_part.makeTranslation(0, Math.sin(c.stateT * 30) * 0.03, 0));
      }
      if (mv === 4) _base.multiply(_part.makeRotationY(1.1 - mu * 2.0)); // roundhouse: hips sweep through
      else if (mv === 5) _base.multiply(_part.makeRotationY(-mu * Math.PI * 2)); // a full turn
      else if (mv === 6) _base.multiply(_part.makeTranslation(0, Math.sin(mu * Math.PI) * 0.35, 0)); // hop into it
      _base.multiply(_part.makeScale((1 + (B - 1) * 0.45) * PEOPLE, H * PEOPLE, B * PEOPLE));
      if (bob) _base.multiply(_part.makeTranslation(0, bob, 0));
      // Upper body pivots at the hips.
      _up.copy(_base);
      if (!lying && (lean || twist)) {
        _up.multiply(_part.makeTranslation(0, 0.82, 0)).multiply(_q4(0, twist, -lean)).multiply(_t.makeTranslation(0, -0.82, 0));
      }

      const hit = c.hitT > 0;
      const isAttacker = c === attacker && !lying;
      const flash = hit || (isAttacker && flashOn);
      const tintMode = hit ? 1 : isAttacker && flashOn ? 2 : 0;
      const shirt = tint(tintMode, c.shirt);

      // Torso, head, hair.
      _m.copy(_up).multiply(_part.makeTranslation(0, 0.8, 0));
      this.torso.setMatrixAt(nT, _m); this.torso.setColorAt(nT, _c.setHex(shirt));
      _m.copy(_up).multiply(_part.makeTranslation(0, 1.42, 0));
      this.head.setMatrixAt(nT, _m); this.head.setColorAt(nT, _c.setHex(c.skin));
      nT++;
      {
        let hy = 1.68, sx = 1, sy = 1, sz = 1, ox = -0.02, col = c.hair;
        if (flags & FLAG.punch) { sy = 1.7; sx = 1.08; sz = 1.08; hy = 1.67; }
        else if (outfit === OUTFIT.yakuza) { sy = 0.55; hy = 1.69; ox = -0.03; }
        if (flags & FLAG.cap) { col = TRIM[lookTrim(c) % TRIM.length]; sy = 0.9; }
        // Helmets: the riot squad's tall and round, the army's broad and low.
        if (outfit === OUTFIT.swat) { sx = 1.16; sy = 1.35; sz = 1.16; hy = 1.63; ox = 0; }
        else if (outfit === OUTFIT.soldier) { sx = 1.2; sy = 1.1; sz = 1.2; hy = 1.65; ox = 0; }
        _m.copy(_up).multiply(_part.makeTranslation(ox, hy - 0.05, 0)).multiply(_t.makeScale(sx, sy, sz)); // hair hugs the smaller head
        this.hat.setMatrixAt(nH, _m); this.hat.setColorAt(nH, _c.setHex(col)); nH++;
      }

      // Legs.
      const baggy = outfit === OUTFIT.biker ? 1.3 : outfit === OUTFIT.yakuza ? 1.08 : 1;
      for (const side of [-1, 1]) {
        // Kicks: the right leg comes up to the front (front kick) or out level (roundhouse, spin).
        const legZ = kick && side === 1 ? (mv === 3 ? 1.45 : 1.55) * ext : sw * side;
        const legX = kick && side === 1 && mv !== 3 ? -0.5 * ext : 0;
        _m.copy(_base).multiply(_part.makeTranslation(0, 0.82, side * 0.09)).multiply(_q4(legX, 0, legZ));
        // Knee: the shin trails behind on the back swing (more when running), straight on a kick.
        // Knee: the swing leg folds as it comes through under the body (peak flexion mid-swing), the
        // stance leg stays nearly straight; deeper when running.
        const swingPhase = Math.max(0, side * co);
        const knee = lying || (kick && side === 1) ? 0 : -(0.06 + (moving ? go * (running ? 1.15 : 0.85) * swingPhase ** 1.5 + (running ? 0.15 : 0) : 0));
        _t.copy(_m).multiply(_part.makeTranslation(0, -0.4, 0)).multiply(_q4(0, 0, knee));
        if (baggy !== 1) { _m.multiply(_part.makeScale(baggy, 1, baggy)); _t.multiply(_part.makeScale(baggy, 1, baggy)); }
        const legCol = flash ? shirt : c.pants;
        this.legs.setMatrixAt(nL, _m); this.legs.setColorAt(nL, _c.setHex(legCol));
        this.shins.setMatrixAt(nL, _t); this.shins.setColorAt(nL, _c.setHex(legCol)); nL++;
      }

      // Arms and the weapon. Armed people hold the gun at their side, and aim it when hostile.
      const w = c.weapon;
      const spec = WEAPONS[w];
      const ranged = !!spec && !spec.melee && w !== WEAPON.fists;
      const armed = w !== WEAPON.fists && !lying && !!spec;
      const punching = c.attackT > 0 && !lying;
      const aiming = ranged && (c.hostile || punching || c.kind === KIND.player) && !lying;
      const twoHand = aiming && !mv && w !== WEAPON.grenade;
      const longGun = w === WEAPON.smg || w === WEAPON.ak47 || w === WEAPON.m4 || w === WEAPON.sniper || w === WEAPON.shotgun || w === WEAPON.rpg;
      // Where the hands go on a two-handed grip (upper-body frame: +x forward, +z right): the right
      // hand on the grip, the left cupping it (handguns) or out on the handguard (long guns).
      const gripX = longGun ? 0.2 : 0.4, gripY = longGun ? 1.16 : 1.24, gripZ = longGun ? 0.07 : 0.03;
      const parasol = (flags & FLAG.parasol) !== 0 && !lying && !c.hostile;
      for (const side of [-1, 1]) {
        let rz = -s * side * armAmp + (moving ? 0.04 : 0);
        let yaw = 0, ikElbow = -1;
        if (twoHand) {
          const tx = side === 1 ? gripX : gripX + (longGun ? 0.24 : -0.02);
          const ty = side === 1 ? gripY : gripY + 0.02, tz = side === 1 ? gripZ : gripZ - (longGun ? 0.04 : 0.05);
          [yaw, rz, ikElbow] = reach(tx, ty - 1.38, tz - side * 0.26);
        }
        if (mv) {
          // Combo: jab left, cross right, guard up on kicks, the uppercut swings right up past the head.
          if (mv === 1) rz = side === -1 ? Math.PI / 2 * ext : 1.1;
          else if (mv === 2) rz = side === 1 ? Math.PI / 2 * ext : 1.1;
          else if (mv === 6) rz = side === 1 ? 0.6 + mu * 2.3 : 1.0;
          else rz = 0.9 + (side === 1 ? -0.5 * ext : 0.2);
        } else if (twoHand) {
          // solved above
        } else if (side === 1) {
          if (aiming) rz = Math.PI / 2;
          else if (punching && !armed) rz = Math.PI / 2 * Math.min(1, c.attackT * 6);
          else if (armed && spec.melee && punching) rz = Math.PI / 2 + Math.sin(c.attackT * 14) * 0.9;
          else if (parasol) rz = Math.PI * 0.62;
          else if (ranged) rz = 0.25 - sw * 0.3;
        }
        _arm.copy(_up).multiply(_part.makeTranslation(0, 1.38, side * 0.26)).multiply(_q4(0, yaw, rz));
        // Elbow: a natural bend at rest and walking, straight when punching or aiming, fists up in a guard.
        let elbow = 0.18 + (moving ? (running ? 1.05 + 0.12 * Math.max(0, s * side) : 0.25 + 0.15 * Math.max(0, -s * side)) : 0);
        if (lying) elbow = 0.1;
        else if (mv) elbow = (mv === 1 && side === -1) || (mv === 2 && side === 1) ? 0.15 * (1 - ext) : mv === 6 && side === 1 ? 0.5 : 1.9;
        else if (twoHand) elbow = ikElbow;
        else if (side === 1 && (aiming || punching)) elbow = 0.05;
        else if (side === 1 && parasol) elbow = 0.3;
        _t.copy(_arm).multiply(_part.makeTranslation(0, -0.31, 0)).multiply(_q4(0, 0, elbow));
        const sleeve = shirt;
        this.arms.setMatrixAt(nA, _arm); this.arms.setColorAt(nA, _c.setHex(sleeve));
        this.forearms.setMatrixAt(nA, _t); this.forearms.setColorAt(nA, _c.setHex(sleeve)); nA++;
        _hand.copy(_t).multiply(_part.makeTranslation(0, -0.28, 0));
        if (nF < MAX_CHARS * 2) { this.hands.setMatrixAt(nF, _hand); this.hands.setColorAt(nF, _c.setHex(flash ? shirt : c.skin)); nF++; }
        const handRz = rz + elbow; // the hand's angle from hanging straight down
        if (side === 1 && armed && nG < MAX_CHARS) {
          // The weapon in the right hand: at the end of the arm, pointing forward.
          if (twoHand) {
            // Level and straight ahead from the grip; a long gun's stock runs back toward the shoulder.
            _m.copy(_up).multiply(_part.makeTranslation(gripX - (longGun ? 0.24 : 0.04), gripY + 0.02, gripZ - 0.02));
          } else _m.copy(_hand).multiply(_part.makeTranslation(0, -0.04, 0)).multiply(_q4(0, 0, -handRz));
          let len = 0.5, th = 0.12, col = GUNMETAL;
          // Real-gun silhouettes: length, thickness, finish.
          switch (w) {
            case WEAPON.pistol: len = 0.36; th = 0.12; col = GUNMETAL; break;
            case WEAPON.deagle: len = 0.46; th = 0.15; col = CHROME; break;
            case WEAPON.smg: len = 0.62; th = 0.15; col = GUNMETAL; break;
            case WEAPON.shotgun: len = 0.9; th = 0.12; col = 0x3a3a40; break;
            case WEAPON.ak47: len = 0.92; th = 0.14; col = 0x7a4a22; break;
            case WEAPON.m4: len = 0.88; th = 0.14; col = 0x2a2c30; break;
            case WEAPON.sniper: len = 1.15; th = 0.13; col = 0x4a6a3a; break;
            case WEAPON.grenade: len = 0.2; th = 0.2; col = 0x5a7a32; break;
            case WEAPON.rpg: len = 1.25; th = 0.2; col = 0x6a7040; break;
            case WEAPON.knife:
              if (c.kind === KIND.biker) { len = 0.95; th = 0.09; col = BAT; } else { len = 0.42; th = 0.07; col = 0xd8dde6; }
              break;
            default: if (spec) { len = spec.melee ? 0.7 : 0.55; th = 0.13; col = parseInt(spec.color.slice(1), 16) || GUNMETAL; }
          }
          _m.multiply(_part.makeScale(len, th, th));
          this.gun.setMatrixAt(nG, _m);
          this.gun.setColorAt(nG, _c.setHex(col));
          nG++;
        }
        if (side === -1 && (flags & FLAG.briefcase) && !lying) {
          // Briefcase in the left hand, hanging from the arm's end.
          _m.copy(_hand).multiply(_part.makeTranslation(0, -0.06, 0)).multiply(_q4(0, 0, -handRz));
          this.bit(_m, 0, -0.12, 0, 0.36, 0.26, 0.09, 0x1a1a1c);
        }
        if (side === 1 && parasol) {
          _m.copy(_hand).multiply(_part.makeTranslation(0, -0.06, 0)).multiply(_q4(0, 0, -handRz));
          this.bit(_m, 0, 0.25, 0, 0.03, 0.5, 0.03, 0x3a3a3e);
          this.bit(_m, 0, 0.52, 0, 1.0, 0.06, 1.0, PARASOL[lookTrim(c) % PARASOL.length]);
        }
      }

      // Hems: jackets, coats, skirts, shorts, the long tokkofuku.
      let hemLen = 0, hemCol = c.look2, hemW = 1, hemTop = 0.86;
      switch (outfit) {
        case OUTFIT.suit: hemLen = 0.13; hemCol = c.shirt; break;
        case OUTFIT.yakuza: hemLen = 0.2; hemCol = c.shirt; hemW = 1.04; break;
        case OUTFIT.coat: hemLen = 0.5; break;
        case OUTFIT.skirt: hemLen = 0.36; hemW = 1.05; break;
        case OUTFIT.sailor: hemLen = 0.34; hemW = 1.08; break;
        case OUTFIT.gakuran: hemLen = 0.1; hemCol = c.shirt; break;
        case OUTFIT.shorts: hemLen = 0.3; hemCol = c.pants; hemW = 0.92; break;
        case OUTFIT.biker: hemLen = 0.74; hemTop = 0.9; hemW = 1.06; break;
        case OUTFIT.swat: hemLen = 0.18; hemCol = SWAT_PAD; hemW = 1.08; break;
        case OUTFIT.soldier: hemLen = 0.1; hemCol = c.shirt; hemW = 1.04; break;
      }
      if (hemLen && nC < MAX_CHARS) {
        _m.copy(_up).multiply(_part.makeTranslation(0, hemTop, 0)).multiply(_t.makeScale(0.3 * hemW, hemLen, 0.4 * hemW));
        this.coat.setMatrixAt(nC, _m); this.coat.setColorAt(nC, _c.setHex(tint(tintMode, hemCol))); nC++;
      }

      // Details (front is +x, the camera mostly sees the top and the south side).
      const U = _up;
      switch (outfit) {
        case OUTFIT.suit:
          this.bit(U, 0.11, 1.415, 0, 0.1, 0.02, 0.12, c.look2); // collar V, visible from above
          this.bit(U, 0.152, 1.24, 0, 0.02, 0.34, 0.12, c.look2);
          this.bit(U, 0.162, 1.22, 0, 0.02, 0.3, 0.045, TRIM[lookTrim(c) % TRIM.length]); // tie
          break;
        case OUTFIT.yakuza:
          this.bit(U, 0.09, 1.418, 0, 0.14, 0.02, 0.2, c.look2); // open collar
          this.bit(U, 0.152, 1.22, 0, 0.02, 0.4, 0.2, c.look2); // white shirt
          if (flags & FLAG.gold) {
            this.bit(U, 0.1, 1.425, 0, 0.06, 0.02, 0.22, GOLD); // chain
            this.bit(U, 0.164, 1.3, 0, 0.02, 0.07, 0.07, GOLD);
          }
          // Broad shoulder pads.
          this.bit(U, 0, 1.37, 0.2, 0.3, 0.08, 0.12, c.shirt);
          this.bit(U, 0, 1.37, -0.2, 0.3, 0.08, 0.12, c.shirt);
          break;
        case OUTFIT.biker: {
          const band = BANDS[lookTrim(c) % BANDS.length];
          this.bit(U, 0, 1.425, 0.17, 0.3, 0.02, 0.06, BIKER_TRIM); // shoulder trim, seen from above
          this.bit(U, 0, 1.425, -0.17, 0.3, 0.02, 0.06, BIKER_TRIM);
          this.bit(U, 0.152, 1.1, 0.07, 0.02, 0.6, 0.05, BIKER_TRIM); // front trim
          this.bit(U, 0.152, 1.1, -0.07, 0.02, 0.6, 0.05, BIKER_TRIM);
          this.bit(U, -0.12, 1.15, 0, 0.1, 0.12, 0.2, 0x1a1a1a); // sash knot / embroidery at the back
          this.bit(U, 0, 1.64, 0, 0.27, 0.06, 0.25, band); // hachimaki
          this.bit(U, -0.22, 1.6 - Math.abs(s) * 0.04, 0.05, 0.14, 0.04, 0.05, band); // its tails
          break;
        }
        case OUTFIT.sailor:
          this.bit(U, -0.05, 1.425, 0, 0.22, 0.02, 0.4, COLLAR); // big sailor collar
          this.bit(U, -0.145, 1.33, 0, 0.02, 0.18, 0.34, COLLAR);
          this.bit(U, 0.155, 1.33, 0, 0.03, 0.1, 0.12, SCARF);
          break;
        case OUTFIT.gakuran:
          this.bit(U, 0.153, 1.1, 0, 0.02, 0.5, 0.03, c.look2); // brass buttons
          this.bit(U, 0.02, 1.43, 0, 0.26, 0.04, 0.3, c.shirt); // high collar
          break;
        case OUTFIT.cop:
          this.bit(U, 0.17, 1.655, 0, 0.12, 0.025, 0.26, 0x10141e); // cap visor
          this.bit(U, 0.0, 1.0, 0, 0.26, 0.06, 0.33, 0x22252e); // duty belt
          break;
        case OUTFIT.swat:
          this.bit(U, 0.16, 1.54, 0, 0.04, 0.17, 0.3, VISOR); // smoked visor down over the face
          this.bit(U, 0, 1.78, 0, 0.3, 0.02, 0.07, c.look2); // helmet ridge stripe
          this.bit(U, -0.15, 1.5, 0, 0.06, 0.12, 0.3, c.hair); // neck guard
          this.bit(U, 0, 1.39, 0.21, 0.32, 0.1, 0.12, SWAT_PAD); // shoulder armour
          this.bit(U, 0, 1.39, -0.21, 0.32, 0.1, 0.12, SWAT_PAD);
          this.bit(U, 0.15, 1.12, 0, 0.03, 0.36, 0.34, SWAT_PAD); // chest plate
          this.bit(U, -0.145, 1.22, 0, 0.02, 0.09, 0.36, c.look2); // the white band across the back
          if (lookTrim(c) === 1 && !lying) {
            // Duralumin riot shield held out front on the left, with its little window.
            this.bit(U, 0.36, 1.0, -0.1, 0.05, 1.0, 0.6, SHIELD);
            this.bit(U, 0.39, 1.32, -0.1, 0.02, 0.16, 0.34, SHIELD_WIN);
          }
          break;
        case OUTFIT.soldier:
          this.bit(U, 0, 1.61, 0, 0.36, 0.035, 0.36, c.hair); // helmet brim
          this.bit(U, 0, 1.425, 0.1, 0.3, 0.02, 0.05, c.look2); // webbing straps, seen from above
          this.bit(U, 0, 1.425, -0.1, 0.3, 0.02, 0.05, c.look2);
          this.bit(U, 0.0, 1.0, 0, 0.26, 0.07, 0.34, c.look2); // belt with pouches
          this.bit(U, 0.14, 1.03, 0.1, 0.05, 0.1, 0.09, c.look2);
          this.bit(U, 0.14, 1.03, -0.1, 0.05, 0.1, 0.09, c.look2);
          this.bit(U, -0.25, 1.1, 0, 0.17, 0.44, 0.36, PACK); // field pack
          break;
      }
      if (flags & FLAG.shades) {
        this.bit(U, 0, 1.585, 0, 0.265, 0.06, 0.245, SHADES);
        this.bit(U, 0.135, 1.58, 0, 0.03, 0.08, 0.24, SHADES);
      }
      if ((flags & FLAG.headband) && outfit !== OUTFIT.biker) this.bit(U, 0, 1.64, 0, 0.27, 0.06, 0.25, TRIM[lookTrim(c) % TRIM.length]);
      if (flags & FLAG.pompadour) {
        // A riizento quiff: a long block of hair sticking out over the forehead.
        this.bit(U, 0.12, 1.73, 0, 0.3, 0.14, 0.22, c.hair);
        this.bit(U, 0.25, 1.71, 0, 0.08, 0.1, 0.2, c.hair);
      }
      if (flags & FLAG.longHair) this.bit(U, -0.14, 1.5, 0, 0.06, 0.36, 0.25, c.hair);
      if (flags & FLAG.cap) this.bit(U, 0.18, 1.65, 0, 0.14, 0.025, 0.22, TRIM[lookTrim(c) % TRIM.length]);
      if (flags & FLAG.mask) this.bit(U, 0.135, 1.49, 0, 0.03, 0.1, 0.19, MASK);
      if (flags & FLAG.backpack) this.bit(U, -0.23, 1.12, 0, 0.16, 0.4, 0.38, TRIM[(lookTrim(c) + 3) % TRIM.length]);
      if ((flags & FLAG.bag) && !lying) {
        // Shoulder bag on the left hip, swinging a little with the stride.
        this.bit(U, -0.02 - sw * 0.06, 0.92, -0.24, 0.24, 0.24, 0.08, BAGS[lookTrim(c) % BAGS.length]);
        this.bit(U, 0, 1.425, -0.15, 0.3, 0.02, 0.03, BAGS[lookTrim(c) % BAGS.length]);
      }

      // Threat markers: hostiles near the player get a faction ring; non-cops (and whoever just
      // hit the player) a red diamond over the head.
      if (c.kind !== KIND.player && !lying && (c.hostile || isAttacker) && nR < MAX_MARKS) {
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < THREAT_R) {
          const pulse = isAttacker ? 1.15 + Math.sin(time * 14) * 0.25 : 1;
          _m.makeScale(0.62 * pulse, 1, 0.62 * pulse).setPosition(c.x, 0.1, c.z);
          this.ring.setMatrixAt(nR, _m);
          this.ring.setColorAt(nR, isAttacker && flashOn ? THREAT : FACTION_C[c.kind] ?? THREAT); nR++;
          if ((!isLaw(c.kind) || isAttacker) && nD < MAX_MARKS) {
            const sc = isAttacker ? 1.5 : 1;
            _m.makeRotationY(time * 3 + c.id).scale(_v.set(sc, sc, sc)).setPosition(c.x, 2.35 * H + Math.sin(time * 5 + c.id) * 0.08, c.z);
            this.diamond.setMatrixAt(nD, _m);
            this.diamond.setColorAt(nD, isAttacker && flashOn ? THREAT_HI : THREAT); nD++;
          }
        }
      }

      _m.makeScale(0.42 * B, 1, 0.42 * B).setPosition(c.x, 0.085, c.z);
      if (lying) _m.makeScale(1, 1, 0.45).premultiply(_part.makeRotationY(-c.heading)).setPosition(c.x, 0.085, c.z);
      this.shadow.setMatrixAt(nS++, _m);
    }

    let nB = 0, nLamp = 0, nPart = 0, nCh = 0, nW = 0;
    for (const car of cars) {
      if (!car.active || nB >= MAX_CARS) continue;
      const s = car.spec;
      const L = s.len, W = s.wid;
      const wreck = car.hp <= 0;
      const police = car.type === CAR.police, taxi = car.type === CAR.taxi, truck = car.type === CAR.keiTruck;
      let gang = 0;
      if (car.type === CAR.gang) {
        const id = car.id & 255;
        if (this.carSeed[id] !== car.seed) { this.carSeed[id] = car.seed; this.carGang[id] = 0; }
        const dk = car.driver?.kind;
        if (!this.carGang[id] && (dk === KIND.yakuza || dk === KIND.biker)) this.carGang[id] = dk;
        gang = this.carGang[id] || (car.seed < 0.5 ? KIND.yakuza : KIND.biker);
      }
      const yak = gang === KIND.yakuza, bik = gang === KIND.biker;
      const sh = SHAPES[car.type] ?? SHAPES[CAR.sedan];
      _base.makeRotationY(-car.heading).setPosition(car.x, 0, car.z);
      const flash = car.burnT > 0 && Math.sin(time * 30) > 0;
      if (car.type === CAR.tank) {
        // Steam tank: a low hull on two tracks, a turret that turns on its own, brass stacks at the back.
        const olive = wreck ? WRECK : flash ? BURN : _paint.setHex(car.color);
        const dark = wreck ? WRECK_DARK : TANK_DARK;
        _m.copy(_base).multiply(_part.makeTranslation(0, 0.42, 0)).multiply(_s3(L * 0.94, 0.58, W * 0.74));
        this.body.setMatrixAt(nB, _m); this.body.setColorAt(nB, olive);
        // Turret frame: on the hull, rotated to the gun's world angle.
        _arm.copy(_base).multiply(_part.makeTranslation(-0.25, 1.0, 0)).multiply(_q4(0, -(car.turret - car.heading), 0));
        _m.copy(_arm).multiply(_s3(2.3, 0.6, 1.85));
        this.cabin.setMatrixAt(nB, _m); this.cabin.setColorAt(nB, wreck ? WRECK : TANK_TURRET);
        _m.copy(_arm).multiply(_part.makeTranslation(-0.35, 0.6, 0.35)).multiply(_s3(0.62, 0.14, 0.62));
        this.roof.setMatrixAt(nB, _m); this.roof.setColorAt(nB, wreck ? WRECK_DARK : BRASS_C);
        for (const sd of [-1, 1]) {
          if (nW >= MAX_CARS * 4) break;
          _m.copy(_base).multiply(_part.makeTranslation(0, 0, sd * (W / 2 - 0.3))).multiply(_s3(L, 0.72, 0.6));
          this.wheels.setMatrixAt(nW++, _m);
        }
        if (nPart + 10 <= MAX_PARTS) {
          // Barrel with a brass muzzle ring, mantlet, track skirts, front glacis, the roundel on the turret.
          this.carPart(_arm, 2.35, 0.2, 0, 2.6, 0.2, 0.2, dark, nPart++);
          this.carPart(_arm, 3.62, 0.17, 0, 0.18, 0.26, 0.26, wreck ? WRECK_DARK : BRASS_C, nPart++);
          this.carPart(_arm, 1.2, 0.08, 0, 0.3, 0.44, 0.7, dark, nPart++);
          for (const sd of [-1, 1]) this.carPart(_base, 0, 0.62, sd * (W / 2 - 0.28), L * 1.02, 0.1, 0.66, dark, nPart++);
          this.carPart(_base, L / 2 - 0.35, 0.36, 0, 0.5, 0.5, W * 0.72, dark, nPart++);
          if (!wreck) {
            this.carPart(_arm, 0, 0.61, -0.45, 0.42, 0.02, 0.42, ROUNDEL_BG, nPart++);
            this.carPart(_arm, 0, 0.625, -0.45, 0.2, 0.02, 0.2, ROUNDEL, nPart++);
          }
        }
        for (const sd of [-1, 1]) {
          _m.copy(_base).multiply(_part.makeTranslation(-L * 0.42, 0.95, sd * 0.45)).multiply(_s3(1.6, 1.8, 1.6));
          this.chimney.setMatrixAt(nCh++, _m);
        }
        if (!wreck && nLamp + 2 <= MAX_LAMPS) for (const sd of [-1, 1]) this.lampAt(_base, L / 2 + 0.01, 0.75, sd * W * 0.3, 0.05, 0.12, 0.22, HEAD, nLamp++);
        _m.makeScale(L * 0.62, 1, W * 0.7).premultiply(_part.makeRotationY(-car.heading)).setPosition(car.x, 0.08, car.z);
        this.shadow.setMatrixAt(nS++, _m);
        const drv = car.driver;
        if (drv && drv !== player && (drv.hostile || drv === attacker) && nR < MAX_MARKS && Math.hypot(car.x - px, car.z - pz) < THREAT_R) {
          const r = L * 0.6;
          _m.makeScale(r, 1, r).setPosition(car.x, 0.1, car.z);
          this.ring.setMatrixAt(nR, _m);
          this.ring.setColorAt(nR, drv === attacker && flashOn ? THREAT : FACTION_C[drv.kind] ?? THREAT); nR++;
        }
        nB++;
        continue;
      }
      const riot = car.type === CAR.swatVan;
      const paint = wreck ? WRECK : flash ? BURN : police ? POLICE_BODY : taxi ? TAXI[Math.floor(car.seed * TAXI.length) % TAXI.length]
        : yak ? YAK_CAR : bik ? BIKER_CARS[Math.floor(car.seed * 97) % BIKER_CARS.length] : _paint.setHex(car.color);
      const glass = wreck ? WRECK_DARK : yak ? YAK_GLASS : GLASS;
      const roofCol = wreck ? WRECK : flash ? BURN : police ? POLICE_DOOR : bik ? BIKER_STRIPE : paint;

      // Lower body (bonnet, sides, boot), the glasshouse on it and the roof on that.
      const bodyTop = CLEAR + sh.body;
      _m.copy(_base).multiply(_part.makeTranslation(0, CLEAR, 0)).multiply(_s3(L, sh.body, W));
      this.body.setMatrixAt(nB, _m); this.body.setColorAt(nB, paint);
      const cabL = L * sh.cab, cabX = L * sh.cabX, cabW = W * sh.cabW, cabY = bodyTop + (sh.cabY ?? 0), glassTop = cabY + sh.glass;
      _m.copy(_base).multiply(_part.makeTranslation(cabX, cabY, 0)).multiply(_s3(cabL, sh.glass, cabW));
      this.cabin.setMatrixAt(nB, _m); this.cabin.setColorAt(nB, glass);
      const roofL = cabL * sh.roof, roofX = cabX + cabL * sh.roofX;
      _m.copy(_base).multiply(_part.makeTranslation(roofX, glassTop, 0)).multiply(_s3(roofL, 0.07, cabW * 0.98));
      this.roof.setMatrixAt(nB, _m); this.roof.setColorAt(nB, roofCol);

      // Wheels: four tyres just proud of the body sides.
      const wx = L / 2 - Math.min(0.78, L * 0.19);
      for (const ax of [wx, -wx]) for (const sd of [-1, 1]) {
        if (nW >= MAX_CARS * 4) break;
        _m.copy(_base).multiply(_part.makeTranslation(ax, 0, sd * (W / 2 - 0.07))).multiply(_s3(0.62, 0.6, 0.24));
        this.wheels.setMatrixAt(nW++, _m);
      }

      // Small parts: bumpers, door mirrors, then what makes each type itself.
      if (nPart + 10 <= MAX_PARTS) {
        const trim = wreck ? WRECK_DARK : TRIM_DARK;
        this.carPart(_base, L / 2 + 0.03, CLEAR - 0.04, 0, 0.14, 0.18, W * 0.97, sh.chromeBumper && !wreck ? CHROME_C : trim, nPart++);
        this.carPart(_base, -L / 2 - 0.03, CLEAR - 0.04, 0, 0.14, 0.18, W * 0.97, trim, nPart++);
        const mx = truck ? L / 2 - 0.12 : cabX + cabL / 2 - 0.08;
        for (const sd of [-1, 1]) this.carPart(_base, mx, bodyTop - 0.02, sd * (W / 2 + 0.07), 0.1, 0.11, 0.15, yak || police ? trim : paint, nPart++);
        if (truck) {
          // Kei truck: cab-over front, flat bed with drop sides and a headboard.
          const cabBack = L / 2 - 1.22, bedL = cabBack + L / 2;
          this.carPart(_base, L / 2 - 0.61, bodyTop, 0, 1.22, 0.32, W, paint, nPart++);
          for (const sd of [-1, 1]) this.carPart(_base, cabBack - bedL / 2, bodyTop, sd * (W / 2 - 0.03), bedL, 0.26, 0.06, paint, nPart++);
          this.carPart(_base, -L / 2 + 0.03, bodyTop, 0, 0.06, 0.26, W, paint, nPart++);
          this.carPart(_base, cabBack - 0.04, bodyTop, 0, 0.06, 0.78, W * 0.94, trim, nPart++);
        } else if (taxi && !wreck) {
          // JPN Taxi: a softer, rounded second roof layer.
          this.carPart(_base, roofX - 0.04, glassTop + 0.07, 0, roofL * 0.8, 0.05, cabW * 0.8, paint, nPart++);
        } else if (car.type === CAR.hatch) {
          // Hybrid hatch: the long sloping tailgate glass behind the roof.
          this.carPart(_base, cabX - cabL / 2 - 0.3, bodyTop, 0, 0.6, sh.glass * 0.45, cabW * 0.96, glass, nPart++);
        } else if (riot) {
          // Riot van: windows behind a steel grille, a white band down the side, roof rack.
          this.carPart(_base, -L / 2 + L * 0.32, bodyTop, 0, L * 0.64, sh.glass, cabW + 0.02, paint, nPart++);
          this.carPart(_base, cabX + cabL / 2 - 0.18, bodyTop + 0.08, 0, 0.06, sh.glass * 0.7, cabW * 0.9, wreck ? WRECK_DARK : VAN_GRILLE, nPart++);
          this.carPart(_base, 0, CLEAR + sh.body * 0.55, 0, L + 0.02, 0.14, W + 0.02, wreck ? WRECK : VAN_STRIPE, nPart++);
          this.carPart(_base, -L * 0.25, glassTop + 0.07, 0, L * 0.4, 0.06, cabW * 0.85, wreck ? WRECK_DARK : VAN_GRILLE, nPart++);
        } else if (car.type === CAR.van) {
          // HiAce: panel sides at the back (a work van), windows only up front.
          this.carPart(_base, -L / 2 + L * 0.29, bodyTop, 0, L * 0.58, sh.glass, cabW + 0.02, paint, nPart++);
        }
        if (police) {
          // Shirokuro: black car, white upper doors and roof.
          this.carPart(_base, cabX, CLEAR + sh.body * 0.45, 0, cabL * 1.05, sh.body * 0.55 + 0.01, W + 0.02, wreck ? WRECK : POLICE_DOOR, nPart++);
        } else if (yak) {
          this.carPart(_base, 0, CLEAR + sh.body * 0.72, 0, L * 0.94, 0.05, W + 0.02, wreck ? WRECK : YAK_TRIM, nPart++);
        } else if (bik) {
          this.carPart(_base, 0, CLEAR + 0.01, 0, L + 0.02, sh.body + 0.01, 0.42, wreck ? WRECK : BIKER_STRIPE, nPart++);
        }
      }

      // The brass chimney (steam puffs from its top, see cars.ts): the steampunk touch. Biker cruisers
      // get two tall takeyari exhaust pipes raked up at the back instead.
      if (bik && !wreck) {
        for (const sd of [-1, 1]) {
          _m.copy(_base).multiply(_part.makeTranslation(-L * 0.47, 0.45, sd * W * 0.3)).multiply(_q4(0, 0, 0.75)).multiply(_s3(0.9, 3.4, 0.9));
          this.chimney.setMatrixAt(nCh++, _m);
        }
      } else {
        _m.copy(_base).multiply(_part.makeTranslation(-L * 0.42, 0.63 + s.height * 0.62, W * 0.25));
        this.chimney.setMatrixAt(nCh++, _m);
      }

      // Lights: headlamps, tail lamps, number plates (white; yellow for kei, green for taxis), the
      // taxi's andon and the patrol car's red light bar.
      if (!wreck && nLamp + 7 <= MAX_LAMPS) {
        const ly = CLEAR + sh.body * (truck ? 0.4 : 0.62);
        for (const sd of [-1, 1]) {
          this.lampAt(_base, L / 2 + 0.01, ly, sd * W * 0.33, 0.05, 0.13, W * 0.24, HEAD, nLamp++);
          this.lampAt(_base, -L / 2 - 0.05, ly, sd * W * 0.36, 0.05, 0.13, W * 0.2, TAIL, nLamp++);
        }
        const plate = sh.kei ? PLATE_KEI : taxi ? PLATE_TAXI : PLATE;
        this.lampAt(_base, L / 2 + 0.11, CLEAR - 0.06, 0, 0.03, 0.15, 0.34, plate, nLamp++);
        this.lampAt(_base, -L / 2 - 0.11, CLEAR + (truck ? -0.06 : 0.12), 0, 0.03, 0.15, 0.34, plate, nLamp++);
        if (police || riot) {
          const on = car.siren && Math.sin(time * 16) > 0;
          this.lampAt(_base, roofX + (riot ? roofL * 0.34 : 0), glassTop + 0.07, 0, 0.32, 0.13, cabW * 0.95, car.siren ? (on ? SIREN_R : SIREN_DIM) : SIREN_OFF, nLamp++);
        } else if (taxi) {
          this.lampAt(_base, roofX + roofL * 0.15, glassTop + 0.12, 0, 0.18, 0.2, 0.46, ANDON, nLamp++);
        }
      }

      _m.makeScale(L * 0.62, 1, W * 0.75).premultiply(_part.makeRotationY(-car.heading)).setPosition(car.x, 0.08, car.z);
      this.shadow.setMatrixAt(nS++, _m);
      // The attacker's car (drive-bys) gets the threat ring too.
      const drv = car.driver;
      if (drv && drv !== player && (drv.hostile || drv === attacker) && nR < MAX_MARKS && Math.hypot(car.x - px, car.z - pz) < THREAT_R) {
        const r = L * 0.55 * (drv === attacker ? 1.1 + Math.sin(time * 14) * 0.15 : 1);
        _m.makeScale(r, 1, r).setPosition(car.x, 0.1, car.z);
        this.ring.setMatrixAt(nR, _m);
        this.ring.setColorAt(nR, drv === attacker && flashOn ? THREAT : FACTION_C[drv.kind] ?? THREAT); nR++;
      }
      nB++;
    }

    // Player marker: a soft ring at the feet (or around the car) so you never lose yourself.
    let nM = 0;
    if (player.active) {
      const r = player.car ? 3 : 1 + Math.sin(time * 5) * 0.08;
      _m.makeScale(r, 1, r).setPosition(px, 0, pz);
      this.marker.setMatrixAt(nM++, _m);
    }

    this.finish(this.torso, nT); this.finish(this.head, nT); this.finish(this.hat, nH);
    this.finish(this.legs, nL); this.finish(this.shins, nL); this.finish(this.arms, nA); this.finish(this.forearms, nA); this.finish(this.hands, nF); this.finish(this.gun, nG);
    this.finish(this.coat, nC); this.finish(this.bits, this.nBits); this.finish(this.diamond, nD); this.finish(this.ring, nR);
    this.finish(this.body, nB); this.finish(this.cabin, nB); this.finish(this.roof, nB); this.finish(this.carParts, nPart); this.finish(this.wheels, nW); this.finish(this.chimney, nCh);
    this.finish(this.lamp, nLamp); this.finish(this.shadow, nS); this.finish(this.marker, nM);
  }

  private finish(m: InstancedMesh, n: number): void {
    m.count = n;
    if (n === 0) return;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
}

/** Hit flash (white) and attacker flash (red) override a colour. */
function tint(mode: number, col: number): number {
  return mode === 1 ? WHITE : mode === 2 ? HIT_RED : col;
}

/**
 * Two-bone reach for an arm: the shoulder-relative target (x forward, y up, z right) to
 * [yaw of the arm's swing plane, shoulder swing from hanging straight down, elbow bend].
 * Upper arm 0.31, forearm to the hand 0.28; out-of-reach targets get a straight arm pointed at them.
 */
function reach(x: number, y: number, z: number): [number, number, number] {
  const L1 = 0.31, L2 = 0.28;
  const yaw = Math.atan2(-z, x), f = Math.hypot(x, z);
  const D = Math.min(Math.hypot(f, y), L1 + L2 - 1e-3);
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))));
  const phi = Math.atan2(f, -y);
  return [yaw, phi - Math.atan2(L2 * Math.sin(bend), L1 + L2 * Math.cos(bend)), bend];
}
function _q4(x: number, y: number, z: number): Matrix4 {
  _e.set(x, y, z);
  return _part.makeRotationFromEuler(_e);
}
function _s3(x: number, y: number, z: number): Matrix4 {
  return _part.makeScale(x, y, z);
}

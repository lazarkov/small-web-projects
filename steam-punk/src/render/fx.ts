import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DynamicDrawUsage, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, Points,
  Scene, ShaderMaterial, TorusGeometry, CylinderGeometry, BoxGeometry,
} from 'three';

import { KIND, type Char } from '../game/types';
import { rand } from '../util';

/** Enemy tracer colours by shooter kind (the player's keep their weapon colour). */
const TRACER: Record<number, string> = {
  [KIND.cop]: '#cfe0ff', [KIND.yakuza]: '#ffcc33', [KIND.biker]: '#ff4fd8', [KIND.ped]: '#ff7a3a',
  [KIND.swat]: '#8fb4ff', [KIND.soldier]: '#e8f070',
};

const MAX_P = 900;
const MAX_TRACERS = 48;
const MAX_DECALS = 48;
const MAX_PICKUPS = 64;
const MAX_LOOT = 24;

export const PFX = { steam: 0, smoke: 1, fire: 2, spark: 3, hit: 4, flash: 5, confetti: 6 } as const;

const _m = new Matrix4();
const _m2 = new Matrix4();
const _c = new Color();

/**
 * Particles (one Points draw), bullet tracers (one LineSegments draw), ground splats and pickups
 * (instanced). All pools are fixed-size ring buffers: nothing is allocated while playing.
 */
export class Fx {
  private pPos = new Float32Array(MAX_P * 3);
  private pCol = new Float32Array(MAX_P * 4);
  private pSize = new Float32Array(MAX_P);
  private vel = new Float32Array(MAX_P * 3);
  private life = new Float32Array(MAX_P);
  private max = new Float32Array(MAX_P);
  private kind = new Uint8Array(MAX_P);
  private size0 = new Float32Array(MAX_P);
  private base = new Float32Array(MAX_P * 3);
  private next = 0;
  private points: Points;

  private tPos = new Float32Array(MAX_TRACERS * 6);
  private tCol = new Float32Array(MAX_TRACERS * 6);
  private tLife = new Float32Array(MAX_TRACERS);
  private tBase = new Float32Array(MAX_TRACERS * 3);
  private tNext = 0;
  private tKind = new Uint8Array(MAX_TRACERS);
  private lines: LineSegments;
  /** Optional: the game's characters, so tracers can find their shooter's faction. */
  chars: readonly Char[] | null = null;

  private decals: InstancedMesh;
  private dNext = 0;
  private dCount = 0;
  private gems: InstancedMesh;
  private rings: InstancedMesh;
  /** Gear on the ground: a pouch and a column of light in the item's quality colour. */
  private bags: InstancedMesh;
  private beams: InstancedMesh;

  constructor(scene: Scene) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.pPos, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('aCol', new BufferAttribute(this.pCol, 4).setUsage(DynamicDrawUsage));
    g.setAttribute('aSize', new BufferAttribute(this.pSize, 1).setUsage(DynamicDrawUsage));
    this.points = new Points(g, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute vec4 aCol;
        attribute float aSize;
        uniform float uScale;
        varying vec4 vCol;
        void main() {
          vCol = aCol;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec4 vCol;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = dot(d, d);
          if (r > 0.25) discard;
          gl_FragColor = vec4(vCol.rgb, vCol.a * (1.0 - r * 3.2));
        }
      `,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);

    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(this.tPos, 3).setUsage(DynamicDrawUsage));
    lg.setAttribute('color', new BufferAttribute(this.tCol, 3).setUsage(DynamicDrawUsage));
    this.lines = new LineSegments(lg, new LineBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false }));
    this.lines.frustumCulled = false;
    scene.add(this.lines);

    this.decals = new InstancedMesh(new CircleGeometry(1, 10).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false }), MAX_DECALS);
    this.decals.setColorAt(0, _c.set('#ffffff'));
    this.decals.count = 0;
    this.decals.frustumCulled = false;
    this.decals.renderOrder = -2;
    scene.add(this.decals);

    this.gems = new InstancedMesh(new OctahedronGeometry(0.45, 0), new MeshBasicMaterial({ color: '#ffffff' }), MAX_PICKUPS);
    this.gems.setColorAt(0, _c.set('#ffffff'));
    this.rings = new InstancedMesh(new TorusGeometry(0.75, 0.12, 4, 10), new MeshLambertMaterial({ color: '#e8b54a', emissive: '#5a3a10' }), MAX_PICKUPS);
    for (const m of [this.gems, this.rings]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
    this.bags = new InstancedMesh(new BoxGeometry(0.55, 0.45, 0.45), new MeshLambertMaterial({ color: '#ffffff' }), MAX_LOOT);
    this.bags.setColorAt(0, _c.set('#ffffff'));
    const beam = new CylinderGeometry(0.1, 0.32, 6, 8, 1, true);
    beam.translate(0, 3, 0);
    this.beams = new InstancedMesh(beam, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false }), MAX_LOOT);
    this.beams.setColorAt(0, _c.set('#ffffff'));
    for (const m of [this.bags, this.beams]) { m.count = 0; m.frustumCulled = false; scene.add(m); }
  }

  /** Gunfire and explosions light up the street (main.ts hands these to the light pass). */
  onLight: ((x: number, z: number, hex: string, radius: number, life: number) => void) | null = null;

  /** Spawn n particles of a kind at (x, y, z). */
  emit(kind: number, x: number, y: number, z: number, n = 1, spread = 0.3, col?: string): void {
    if (kind === PFX.flash) this.onLight?.(x, z, '#ffd88a', 7, 0.1);
    else if (kind === PFX.fire && n >= 20) this.onLight?.(x, z, '#ff8a3a', 6 + spread * 3, 0.9);
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX_P;
      this.kind[i] = kind;
      this.pPos[i * 3] = x + (rand() - 0.5) * spread;
      this.pPos[i * 3 + 1] = y + (rand() - 0.5) * spread * 0.5;
      this.pPos[i * 3 + 2] = z + (rand() - 0.5) * spread;
      let vx = (rand() - 0.5), vy = rand(), vz = (rand() - 0.5), life = 1, size = 0.6, hex = '#ffffff';
      switch (kind) {
        case PFX.steam: vx *= 0.6; vz *= 0.6; vy = 1.2 + vy; life = 1.1 + rand() * 0.6; size = 0.5; hex = rand() < 0.5 ? '#f4eaff' : '#ffe0f4'; break;
        case PFX.smoke: vx *= 1; vz *= 1; vy = 1.5 + vy; life = 1.8; size = 1.2; hex = '#5a4a7a'; break;
        case PFX.fire: vx *= 2; vz *= 2; vy = 2 + vy * 2; life = 0.6 + rand() * 0.4; size = 1.1; hex = rand() < 0.5 ? '#ff9a3c' : '#ff4fd8'; break;
        case PFX.spark: vx *= 9; vz *= 9; vy = 2 + vy * 4; life = 0.35; size = 0.22; hex = '#fff27a'; break;
        case PFX.hit: vx *= 4; vz *= 4; vy = 1.5 + vy * 2; life = 0.45; size = 0.28; hex = '#ff5fa8'; break;
        case PFX.flash: vx = vz = vy = 0; life = 0.07; size = 1.0; hex = '#fff8c0'; break;
        case PFX.confetti: vx *= 6; vz *= 6; vy = 4 + vy * 5; life = 1.4; size = 0.3; hex = ['#ff7ad9', '#6af2ff', '#fff27a', '#8affc1'][k % 4]; break;
      }
      if (col) hex = col;
      this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
      this.life[i] = life; this.max[i] = life; this.size0[i] = size;
      _c.set(hex);
      this.base[i * 3] = _c.r; this.base[i * 3 + 1] = _c.g; this.base[i * 3 + 2] = _c.b;
    }
  }

  /** Same as emit but with a given initial velocity (steam cannon jets, exhaust). */
  jet(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, col?: string, size = 0): void {
    const i = this.next;
    this.emit(kind, x, y, z, 1, 0.1, col);
    if (size) this.size0[i] = size;
    this.life[i] = this.max[i] = 0.55 + rand() * 0.25;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
  }

  /**
   * A bullet trail. NPC shots are coloured by faction (cops blue-white, yakuza gold, bikers pink,
   * armed civilians orange), the player's by weapon. Pass the shooter's `kind` if known; otherwise it
   * is looked up from `chars` (the shooter stands about 0.7 m behind the muzzle).
   */
  tracer(ax: number, az: number, bx: number, bz: number, hex: string, kind = -1, ay = 1.2, by = 1.2): void {
    const i = this.tNext;
    this.tNext = (this.tNext + 1) % MAX_TRACERS;
    this.tPos.set([ax, ay, az, bx, by, bz], i * 6);
    if (kind < 0 && this.chars) {
      let bd = 1.2;
      for (const c of this.chars) {
        if (!c.active) continue;
        const cx = c.car ? c.car.x : c.x, cz = c.car ? c.car.z : c.z;
        const d = Math.abs(cx - ax) + Math.abs(cz - az);
        if (d < bd) { bd = d; kind = c.kind; }
      }
    }
    _c.set(TRACER[kind] ?? hex);
    this.tBase.set([_c.r, _c.g, _c.b], i * 3);
    this.tLife[i] = kind > 0 ? 0.16 : 0.12;
    this.tKind[i] = kind > 0 ? 1 : 0;
  }

  decal(x: number, z: number, r: number, hex: string): void {
    const i = this.dNext;
    this.dNext = (this.dNext + 1) % MAX_DECALS;
    this.dCount = Math.max(this.dCount, i + 1);
    _m.makeScale(r, 1, r).setPosition(x, 0.09 + i * 0.0004, z);
    this.decals.setMatrixAt(i, _m);
    this.decals.setColorAt(i, _c.set(hex));
    this.decals.count = this.dCount;
    this.decals.instanceMatrix.needsUpdate = true;
    this.decals.instanceColor!.needsUpdate = true;
  }

  pickups(list: { x: number; z: number; active: boolean; color: string }[], time: number): void {
    let n = 0;
    for (const p of list) {
      if (!p.active || n >= MAX_PICKUPS) continue;
      const y = 1 + Math.sin(time * 3 + p.x) * 0.2;
      _m.makeRotationY(time * 2.5).setPosition(p.x, y, p.z);
      this.gems.setMatrixAt(n, _m);
      this.gems.setColorAt(n, _c.set(p.color));
      _m.makeRotationX(Math.PI / 2).premultiply(_m2.makeRotationZ(Math.sin(time * 2) * 0.3)).setPosition(p.x, 0.25, p.z);
      this.rings.setMatrixAt(n, _m);
      n++;
    }
    this.gems.count = this.rings.count = n;
    if (n) {
      this.gems.instanceMatrix.needsUpdate = true;
      this.gems.instanceColor!.needsUpdate = true;
      this.rings.instanceMatrix.needsUpdate = true;
    }
  }

  /** Loot on the ground: a pouch in the quality colour, bobbing, under a beam of light (taller the rarer). */
  loot(list: { active: boolean; x: number; z: number; inside: boolean; item: { q: number } | null }[], colors: string[], inside: boolean, time: number): void {
    let n = 0;
    for (const l of list) {
      if (!l.active || l.inside !== inside || !l.item || n >= MAX_LOOT) continue;
      const col = colors[l.item.q];
      _m.makeRotationY(time * 1.5 + l.x).setPosition(l.x, 0.35 + Math.sin(time * 3 + l.z) * 0.08, l.z);
      this.bags.setMatrixAt(n, _m);
      this.bags.setColorAt(n, _c.set(col));
      const h = l.item.q ? 0.2 + l.item.q * 0.2 : 0.001, pulse = 1 + Math.sin(time * 4 + l.x) * 0.12;
      _m.makeScale(pulse, h, pulse).setPosition(l.x, 0, l.z);
      this.beams.setMatrixAt(n, _m);
      this.beams.setColorAt(n, _c.set(col));
      n++;
    }
    this.bags.count = this.beams.count = n;
    if (n) for (const m of [this.bags, this.beams]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
  }

  update(dt: number, pixelScale: number): void {
    (this.points.material as ShaderMaterial).uniforms.uScale.value = pixelScale;
    for (let i = 0; i < MAX_P; i++) {
      if (this.life[i] <= 0) { this.pCol[i * 4 + 3] = 0; this.pSize[i] = 0; continue; }
      this.life[i] -= dt;
      const t = 1 - Math.max(0, this.life[i]) / this.max[i];
      const k = this.kind[i];
      const drag = k === PFX.spark || k === PFX.confetti ? 0.2 : 1.6;
      this.vel[i * 3] *= 1 - drag * dt;
      this.vel[i * 3 + 2] *= 1 - drag * dt;
      if (k === PFX.spark || k === PFX.hit || k === PFX.confetti) this.vel[i * 3 + 1] -= 14 * dt;
      this.pPos[i * 3] += this.vel[i * 3] * dt;
      this.pPos[i * 3 + 1] = Math.max(0.1, this.pPos[i * 3 + 1] + this.vel[i * 3 + 1] * dt);
      this.pPos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const grow = k === PFX.steam || k === PFX.smoke ? 1 + t * 2.5 : k === PFX.fire ? 1 - t * 0.6 : 1;
      this.pSize[i] = this.size0[i] * grow;
      this.pCol[i * 4] = this.base[i * 3]; this.pCol[i * 4 + 1] = this.base[i * 3 + 1]; this.pCol[i * 4 + 2] = this.base[i * 3 + 2];
      this.pCol[i * 4 + 3] = (k === PFX.steam ? 0.75 : k === PFX.smoke ? 0.6 : 1) * (1 - t);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.aCol.needsUpdate = true;
    g.attributes.aSize.needsUpdate = true;

    for (let i = 0; i < MAX_TRACERS; i++) {
      this.tLife[i] = Math.max(0, this.tLife[i] - dt);
      const f = this.tLife[i] / (this.tKind[i] ? 0.16 : 0.12);
      for (let v = 0; v < 2; v++) for (let c = 0; c < 3; c++) this.tCol[i * 6 + v * 3 + c] = this.tBase[i * 3 + c] * f * (v === 0 ? 0.4 : 1);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
    this.lines.geometry.attributes.color.needsUpdate = true;
  }
}

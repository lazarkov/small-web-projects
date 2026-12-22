import {
  AdditiveBlending, BoxGeometry, CircleGeometry, Color, ConeGeometry, DynamicDrawUsage, Euler, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshLambertMaterial, Scene, Vector3, type BufferGeometry, type Material,
} from 'three';

import type { Army } from '../game/army';
import { PAL } from '../palette';

const MAX_H = 2;
const PARTS_PER = 22;
const MAX_SHELLS = 24;

const _m = new Matrix4();
const _h = new Matrix4();
const _p = new Matrix4();
const _e = new Euler(0, 0, 0, 'YXZ');
const _axis = new Vector3();
const _c = new Color();
const OLIVE = new Color(PAL.army.heli), DARK = new Color(PAL.army.heliDark), GLASS = new Color('#33475c'), BRASS = new Color(PAL.brass);
const SKID = new Color('#26271f'), WHITE = new Color('#f4f2ec'), RED = new Color(PAL.army.roundel), HIT = new Color('#ffffff');

function inst(geo: BufferGeometry, mat: Material, n: number, scene: Scene, colors: boolean): InstancedMesh {
  const m = new InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  if (colors) { m.setColorAt(0, _c.set('#ffffff')); m.instanceColor!.setUsage(DynamicDrawUsage); }
  m.count = 0;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}

/**
 * The army's gunships and tank shells, in the same boxy instanced style as the street: olive fuselage,
 * glass nose, tail boom, skids, stub wings with rocket pods, a brass boiler behind the mast and four
 * spinning blades (plus a faint blur disc). Each throws a searchlight cone onto the street and a shadow.
 */
export class ArmyRenderer {
  private parts: InstancedMesh;
  private blades: InstancedMesh;
  private blur: InstancedMesh;
  private lamp: InstancedMesh;
  private spot: InstancedMesh;
  private beam: InstancedMesh;
  private shadow: InstancedMesh;
  private shells: InstancedMesh;
  private n = 0;

  constructor(scene: Scene) {
    const box = new BoxGeometry(1, 1, 1);
    const lam = new MeshLambertMaterial({ color: '#ffffff' });
    this.parts = inst(box, lam, MAX_H * PARTS_PER, scene, true);
    this.blades = inst(box, new MeshLambertMaterial({ color: '#2a2b26' }), MAX_H * 6, scene, false);
    this.blur = inst(new CircleGeometry(1, 24).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#d8dccc', transparent: true, opacity: 0.13, depthWrite: false }), MAX_H, scene, false);
    this.lamp = inst(box, new MeshBasicMaterial({ color: '#fff6c8' }), MAX_H, scene, false);
    this.spot = inst(new CircleGeometry(1, 28).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0.16, depthWrite: false, blending: AdditiveBlending }), MAX_H, scene, false);
    this.spot.renderOrder = -1;
    // Unit cone: apex at y = 1, unit-radius base at y = 0 (scaled to the spot per frame).
    this.beam = inst(new ConeGeometry(1, 1, 20, 1, true).translate(0, 0.5, 0), new MeshBasicMaterial({ color: '#fff3c0', transparent: true, opacity: 0.07, depthWrite: false, blending: AdditiveBlending }), MAX_H, scene, false);
    this.beam.renderOrder = 4;
    this.shadow = inst(new CircleGeometry(1, 16).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }), MAX_H, scene, false);
    this.shadow.renderOrder = -1;
    this.shells = inst(new BoxGeometry(0.7, 0.24, 0.24), new MeshBasicMaterial({ color: '#ffffff' }), MAX_SHELLS, scene, true);
  }

  private part(x: number, y: number, z: number, sx: number, sy: number, sz: number, col: Color): void {
    _m.copy(_h).multiply(_p.makeTranslation(x, y, z)).multiply(_p.makeScale(sx, sy, sz));
    this.parts.setMatrixAt(this.n, _m);
    this.parts.setColorAt(this.n, col);
    this.n++;
  }

  update(army: Army, time: number, hidden: boolean): void {
    this.n = 0;
    let nH = 0, nB = 0, nS = 0;
    if (!hidden) {
      for (const h of army.helis) {
        if (!h.active || nH >= MAX_H) continue;
        const hit = h.hitT > 0;
        const body = hit ? HIT : OLIVE, dark = hit ? HIT : DARK;
        // Nose down a little when flying fast, banked into the turn; tumbling when shot down.
        const fwd = h.vx * Math.cos(h.heading) + h.vz * Math.sin(h.heading);
        const side = -h.vx * Math.sin(h.heading) + h.vz * Math.cos(h.heading);
        _e.set(h.down ? Math.sin(time * 7) * 0.4 : Math.max(-0.2, Math.min(0.2, side * 0.015)), -h.heading, h.down ? -0.35 : -Math.max(-0.2, Math.min(0.25, fwd * 0.012)));
        _h.makeRotationFromEuler(_e).setPosition(h.x, h.y, h.z);
        this.part(0, 0, 0, 3.2, 1.5, 1.5, body); // fuselage
        this.part(1.55, 0.05, 0, 1.1, 1.0, 1.3, GLASS); // canopy
        this.part(2.15, -0.25, 0, 0.3, 0.6, 0.9, body); // nose
        this.part(-3.0, 0.25, 0, 3.2, 0.36, 0.36, body); // tail boom
        this.part(-4.45, 0.75, 0, 0.6, 1.1, 0.1, dark); // fin
        this.part(-4.2, 0.3, 0, 0.5, 0.08, 1.4, dark); // tailplane
        for (const sd of [-1, 1]) {
          this.part(0.1, -1.05, sd * 0.75, 3.0, 0.08, 0.1, SKID); // skids
          this.part(0.7, -0.85, sd * 0.75, 0.08, 0.4, 0.08, SKID);
          this.part(-0.6, -0.85, sd * 0.75, 0.08, 0.4, 0.08, SKID);
          this.part(0.2, -0.65, sd * 1.35, 1.0, 0.28, 0.28, dark); // rocket pods
        }
        this.part(0.2, -0.45, 0, 0.6, 0.1, 2.6, dark); // stub wings
        this.part(-0.75, 0.95, 0, 0.7, 0.45, 0.7, BRASS); // boiler
        this.part(-1.15, 1.25, 0.2, 0.18, 0.5, 0.18, BRASS); // its stack
        this.part(0, 1.05, 0, 0.18, 0.45, 0.18, SKID); // mast
        this.part(-0.6, 0.76, 0, 0.5, 0.02, 0.5, WHITE); // roundel (seen from above)
        this.part(-0.6, 0.775, 0, 0.26, 0.02, 0.26, RED);
        // Main rotor (two crossed blades = four tips) and the tail rotor.
        for (let k = 0; k < 2; k++) {
          _m.copy(_h).multiply(_p.makeTranslation(0, 1.3, 0)).multiply(_p.makeRotationY(h.rotor + k * Math.PI / 2)).multiply(_p.makeScale(9.4, 0.05, 0.32));
          this.blades.setMatrixAt(nB++, _m);
        }
        _m.copy(_h).multiply(_p.makeTranslation(-4.45, 0.75, 0.12)).multiply(_p.makeRotationZ(h.rotor * 1.6)).multiply(_p.makeScale(0.12, 1.5, 0.05));
        this.blades.setMatrixAt(nB++, _m);
        _m.copy(_h).multiply(_p.makeTranslation(0, 1.32, 0)).multiply(_p.makeScale(4.7, 1, 4.7));
        this.blur.setMatrixAt(nH, _m);
        _m.copy(_h).multiply(_p.makeTranslation(1.7, -0.72, 0)).multiply(_p.makeScale(0.3, 0.16, 0.3));
        this.lamp.setMatrixAt(nH, _m);

        // Searchlight: a cone from under the nose to the spot on the street.
        const lx = h.x + Math.cos(h.heading) * 1.7, lz = h.z + Math.sin(h.heading) * 1.7, ly = h.y - 0.8;
        const R = h.down || h.leave ? 0 : 5 + Math.sin(time * 3 + h.seed * 7) * 0.15;
        _m.makeScale(R || 0.001, 1, R || 0.001).setPosition(h.lightX, 0.13, h.lightZ);
        this.spot.setMatrixAt(nH, _m);
        // Cone apex at the lamp, base on the spot: build it along the lamp-to-spot direction.
        const dx = h.lightX - lx, dy = 0.1 - ly, dz = h.lightZ - lz, len = Math.hypot(dx, dy, dz) || 1;
        // Rotate +y (the cone's axis, base to apex) onto spot-to-lamp.
        const ux = -dx / len, uy = -dy / len, uz = -dz / len;
        const ax = uz, az = -ux, al = Math.hypot(ax, az);
        const ang = Math.acos(Math.max(-1, Math.min(1, uy)));
        if (al > 1e-5) _m.makeRotationAxis(_axis.set(ax / al, 0, az / al), ang); else _m.identity();
        _m.multiply(_p.makeScale(R || 0.001, len, R || 0.001));
        _m.setPosition(h.lightX, 0.1, h.lightZ);
        this.beam.setMatrixAt(nH, _m);

        const sh = 2.6 * Math.max(0.4, 1 - h.y / 40);
        _m.makeScale(sh * 1.4, 1, sh).premultiply(_p.makeRotationY(-h.heading)).setPosition(h.x + 0.2, 0.11, h.z + 0.2);
        this.shadow.setMatrixAt(nH, _m);
        nH++;
      }
      for (const s of army.shells) {
        if (!s.active || nS >= MAX_SHELLS) continue;
        // Tank shell: a glowing slug. Rocket: a long olive warhead. Grenade: a small tumbling green egg.
        _m.makeRotationY(-Math.atan2(s.vz, s.vx));
        if (s.kind === 'grenade') _m.multiply(_p.makeRotationZ(s.spin)).multiply(_p.makeScale(0.4, 1.4, 1.4));
        else if (s.kind === 'rocket') _m.multiply(_p.makeScale(1.3, 1.1, 1.1));
        _m.setPosition(s.x, s.kind === 'grenade' ? s.y : 1.5, s.z);
        this.shells.setMatrixAt(nS, _m);
        this.shells.setColorAt(nS++, _c.set(s.kind === 'grenade' ? '#5a7a32' : s.kind === 'rocket' ? '#6a7040' : '#ffd27a'));
      }
    }
    fin(this.parts, this.n); fin(this.blades, nB); fin(this.blur, nH); fin(this.lamp, nH);
    fin(this.spot, nH); fin(this.beam, nH); fin(this.shadow, nH); fin(this.shells, nS);
  }
}

function fin(m: InstancedMesh, n: number): void {
  m.count = n;
  if (!n) return;
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  NearestFilter,
  Object3D,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferAttribute,
} from 'three';

import type { CityContext } from '../../city/types';

/**
 * Paris's own props for its moments, made on first use and hidden between
 * them: tricolour flags that unfurl and wave (the Liberation), the 2024
 * cauldron's balloon rising over the Tuileries, and coloured laser beams
 * fanning from the Eiffel Tower. One material per kind; a handful of
 * meshes.
 */

// ---- flags ----------------------------------------------------------------

/** Tricolour flags (2:3), the hoist at the local origin, flying toward +x (the mesh's rotation.y sets which way). */
export class Flags {
  readonly group = new Group();
  private readonly mat: MeshStandardMaterial;
  private readonly flags: { mesh: Mesh; pos: BufferAttribute; base: Float32Array; w: number; t0: number }[] = [];

  constructor() {
    // Blue, white and red bands, sharp.
    const tex = new DataTexture(new Uint8Array([0, 35, 149, 255, 245, 245, 245, 255, 237, 41, 57, 255]), 3, 1, RGBAFormat);
    tex.magFilter = tex.minFilter = NearestFilter;
    tex.colorSpace = SRGBColorSpace;
    tex.needsUpdate = true;
    this.mat = new MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: new Color(0.35, 0.35, 0.35), roughness: 0.85, side: DoubleSide });
    this.group.visible = false;
  }

  /** A flag of width w (scene units) at (x, y, z), flying toward the bearing `toward` (radians on the ground, 0 = +x), unfurling t0 seconds into the moment. */
  add(x: number, y: number, z: number, w: number, toward: number, t0: number): void {
    const geo = new PlaneGeometry(1, 2 / 3, 14, 4);
    geo.translate(0.5, -1 / 3, 0);
    const mesh = new Mesh(geo, this.mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = -toward;
    mesh.scale.setScalar(w);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    const pos = geo.getAttribute('position') as BufferAttribute;
    this.flags.push({ mesh, pos, base: Float32Array.from(pos.array as Float32Array), w, t0 });
  }

  clear(): void {
    for (const f of this.flags) {
      f.mesh.geometry.dispose();
      f.mesh.removeFromParent();
    }
    this.flags.length = 0;
  }

  /** t seconds into the moment; fade 0..1. */
  step(t: number, fade: number): void {
    this.group.visible = fade > 0.01;
    if (!this.group.visible) return;
    for (const f of this.flags) {
      const up = Math.max(0, Math.min(1, (t - f.t0) / 1.6));
      f.mesh.visible = up > 0;
      if (!up) continue;
      // unfurl from the hoist, then wave
      const u = up * up * (3 - 2 * up) * fade;
      f.mesh.scale.set(f.w * Math.max(0.02, u), f.w, f.w);
      const p = f.pos.array as Float32Array;
      for (let i = 0; i < p.length; i += 3) {
        const x = f.base[i];
        p[i + 2] = Math.sin(x * 7 - t * 6 + f.t0) * 0.07 * x + Math.sin(x * 13 - t * 9) * 0.02 * x;
        p[i + 1] = f.base[i + 1] - 0.04 * x * x;
      }
      f.pos.needsUpdate = true;
    }
  }

  dispose(): void {
    this.clear();
    this.mat.map?.dispose();
    this.mat.dispose();
  }
}

// ---- the 2024 cauldron ----------------------------------------------------

/**
 * The Paris 2024 cauldron: a 7 m ring of "flame" (light and mist) under a
 * 22 m hot-air balloon, 30 m tall in all, rising over the Tuileries' round
 * basin on the night of the opening. The flames are the moment's particles;
 * this is the balloon and its glowing ring.
 */
export class Cauldron {
  readonly group = new Group();
  private readonly env: MeshStandardMaterial;
  private readonly ringMat: MeshStandardMaterial;

  constructor() {
    const g = new SphereGeometry(1, 28, 18);
    // a balloon: round above, tapering to the mouth
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const k = y < 0 ? 1 - 0.55 * (-y) ** 1.6 : 1;
      p.setXYZ(i, p.getX(i) * k, y * (y < 0 ? 1.25 : 1), p.getZ(i) * k);
    }
    g.computeVertexNormals();
    this.env = new MeshStandardMaterial({ color: 0x6d5a3e, roughness: 0.6, metalness: 0.2, emissive: new Color(0.9, 0.42, 0.12), emissiveIntensity: 0 });
    const envelope = new Mesh(g, this.env);
    envelope.scale.set(1.1, 1.2, 1.1);
    envelope.position.y = 0.6 + 1.25 * 1.2; // the mouth just above the ring
    this.ringMat = new MeshStandardMaterial({ color: 0x302820, emissive: new Color(1, 0.55, 0.2), emissiveIntensity: 0, roughness: 0.5 });
    const ring = new Mesh(new TorusGeometry(0.35, 0.05, 6, 32), this.ringMat);
    ring.rotation.x = Math.PI / 2;
    this.group.add(envelope, ring);
    this.group.visible = false;
  }

  /** At (x, groundY, z): height above the ground (scene units), the flame's glow 0..1, shown 0..1. */
  set(x: number, y: number, z: number, glow: number, shown: number): void {
    this.group.visible = shown > 0.01;
    this.group.position.set(x, y, z);
    this.group.scale.setScalar(Math.max(0.01, shown));
    this.env.emissiveIntensity = 0.55 * glow;
    this.ringMat.emissiveIntensity = 2.5 * glow;
  }

  dispose(): void {
    for (const c of this.group.children) (c as Mesh).geometry.dispose();
    this.env.dispose();
    this.ringMat.dispose();
  }
}

// ---- lasers ---------------------------------------------------------------

const LASER_VERT = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aCol;
varying vec3 vCol;
varying float vAlong;
void main() {
  vCol = aCol;
  vAlong = uv.y;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const LASER_FRAG = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uAlpha;
varying vec3 vCol;
varying float vAlong;
void main() {
  #include <logdepthbuf_fragment>
  float a = uAlpha * (0.35 + 0.65 * pow(1.0 - vAlong, 2.0));
  gl_FragColor = vec4(vCol * a, a);
  #include <colorspace_fragment>
}`;

/** Thin coloured beams (lasers), or cones widening `spread` times to their far end (searchlights), each aimed by azimuth/elevation each frame. */
export class Lasers {
  readonly mesh: InstancedMesh;
  readonly material: ShaderMaterial;
  private readonly dummy = new Object3D();

  constructor(n: number, colours: [number, number, number][], spread = 1) {
    const geo = new CylinderGeometry(spread, 1, 1, spread > 1 ? 16 : 5, 1, true);
    geo.translate(0, 0.5, 0);
    geo.rotateX(Math.PI / 2);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set(colours[i % colours.length], i * 3);
    geo.setAttribute('aCol', new InstancedBufferAttribute(col, 3));
    this.material = new ShaderMaterial({
      vertexShader: LASER_VERT,
      fragmentShader: LASER_FRAG,
      uniforms: { uAlpha: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    this.mesh = new InstancedMesh(geo, this.material, n);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** Beam i from (x, y, z) toward azimuth `az` (radians, 0 = +x) and elevation `el`, `len` long, `w` thick. */
  aim(i: number, x: number, y: number, z: number, az: number, el: number, len: number, w: number): void {
    const d = this.dummy;
    d.position.set(x, y, z);
    d.lookAt(x + Math.cos(az) * Math.cos(el), y + Math.sin(el), z + Math.sin(az) * Math.cos(el));
    d.scale.set(w, w, len);
    d.updateMatrix();
    this.mesh.setMatrixAt(i, d.matrix);
  }

  commit(alpha: number): void {
    this.material.uniforms.uAlpha.value = alpha;
    this.mesh.visible = alpha > 0.002;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}

/** Make the props once per city (on the first moment that needs them). */
export class Props {
  private flags_: Flags | null = null;
  private cauldron_: Cauldron | null = null;
  private lasers_: Lasers | null = null;
  private lights_: Lasers | null = null;

  constructor(private readonly ctx: CityContext) {}

  flags(): Flags {
    if (!this.flags_) {
      this.flags_ = new Flags();
      this.ctx.root.add(this.flags_.group);
    }
    return this.flags_;
  }

  cauldron(): Cauldron {
    if (!this.cauldron_) {
      this.cauldron_ = new Cauldron();
      this.ctx.root.add(this.cauldron_.group);
    }
    return this.cauldron_;
  }

  lasers(): Lasers {
    if (!this.lasers_) {
      const c: [number, number, number][] = [
        [0.2, 1.6, 0.35],
        [1.6, 1.2, 0.3],
        [0.35, 0.6, 1.8],
        [1.5, 1.5, 1.5],
        [1.7, 0.3, 0.35],
      ];
      this.lasers_ = new Lasers(this.ctx.lite ? 10 : 20, c);
      this.ctx.root.add(this.lasers_.mesh);
    }
    return this.lasers_;
  }

  dispose(): void {
    this.flags_?.dispose();
    this.cauldron_?.dispose();
    this.lasers_?.dispose();
    this.lights_?.dispose();
  }

  /** Two arc-lamp searchlights (the tower's beacon, 1889). */
  searchlights(): Lasers {
    if (!this.lights_) {
      this.lights_ = new Lasers(2, [[0.9, 0.95, 1.1]], 45);
      this.ctx.root.add(this.lights_.mesh);
    }
    return this.lights_;
  }

  /** Hide everything (between moments). */
  hide(): void {
    if (this.flags_) this.flags_.group.visible = false;
    if (this.cauldron_) this.cauldron_.group.visible = false;
    if (this.lasers_) this.lasers_.mesh.visible = false;
    if (this.lights_) this.lights_.mesh.visible = false;
  }
}

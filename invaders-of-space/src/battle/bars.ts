import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, type Vector3 } from 'three';

/**
 * Energy bars over everything that fights: one instanced quad per unit,
 * turned to face the camera in the shader. Ours fill green to red as
 * they take damage; theirs are red.
 */

const MAX = 600;

const VERTEX = /* glsl */ `
attribute vec4 aBar; // frac, side (0 us, 1 them), width, lift
varying vec2 vUv;
varying float vFrac;
varying float vSide;
void main() {
  vUv = uv;
  vFrac = aBar.x;
  vSide = aBar.y;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.y += aBar.w;
  mv.xy += position.xy * vec2(aBar.z, max(0.16, aBar.z * 0.12));
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vFrac;
varying float vSide;
void main() {
  float on = step(vUv.x, vFrac);
  vec3 ours = vFrac > 0.6 ? vec3(0.2, 1.0, 0.4) : vFrac > 0.3 ? vec3(1.0, 0.85, 0.2) : vec3(1.0, 0.2, 0.25);
  vec3 theirs = vec3(1.0, 0.18, 0.3);
  vec3 fill = mix(ours, theirs, vSide);
  vec3 col = mix(vec3(0.05, 0.06, 0.08), fill, on);
  gl_FragColor = vec4(col, on > 0.5 ? 0.9 : 0.6);
}`;

export class Bars {
  readonly mesh: InstancedMesh;
  private data = new Float32Array(MAX * 4);
  private attr: InstancedBufferAttribute;
  private m = new Matrix4();
  private n = 0;

  constructor() {
    const geo = new PlaneGeometry(1, 1);
    this.attr = new InstancedBufferAttribute(this.data, 4);
    this.attr.setUsage(DynamicDrawUsage);
    geo.setAttribute('aBar', this.attr);
    const mat = new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
    this.mesh = new InstancedMesh(geo, mat, MAX);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 5;
  }

  begin(): void {
    this.n = 0;
  }

  add(pos: Vector3, frac: number, theirs: boolean, width: number): void {
    if (this.n >= MAX) return;
    const i = this.n++;
    this.m.makeTranslation(pos.x, pos.y, pos.z);
    this.mesh.setMatrixAt(i, this.m);
    this.data.set([Math.max(0, Math.min(1, frac)), theirs ? 1 : 0, width, width * 0.55 + 0.35], i * 4);
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.attr.needsUpdate = true;
  }
}

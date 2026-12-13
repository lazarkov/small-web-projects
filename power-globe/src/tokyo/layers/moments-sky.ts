import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The things in the sky for the moments: searchlight beams, the bomber stream
 * (dark shapes high up, nothing falling), the jet team, and the drone globe.
 */

/** A searchlight beam: a long soft cone along +z from its base, faded toward the far end and at its edges. */
export function searchlights(n: number): { group: Group; beams: Mesh[]; material: ShaderMaterial } {
  const geo = new CylinderGeometry(1, 0.012, 1, 20, 1, true);
  geo.translate(0, 0.5, 0);
  geo.rotateX(Math.PI / 2);
  const material = new ShaderMaterial({
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying float vAlong;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vAlong = uv.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uAlpha;
      varying float vAlong;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        #include <logdepthbuf_fragment>
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float a = uAlpha * edge * pow(1.0 - vAlong, 1.4) * smoothstep(0.0, 0.02, vAlong);
        gl_FragColor = vec4(vec3(0.75, 0.82, 1.0) * a, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  const group = new Group();
  const beams: Mesh[] = [];
  for (let i = 0; i < n; i++) {
    const m = new Mesh(geo, material);
    m.frustumCulled = false;
    m.renderOrder = 7;
    group.add(m);
    beams.push(m);
  }
  group.visible = false;
  return { group, beams, material };
}

/** A four-engined bomber's silhouette, nose toward -z (exaggerated in size so it reads from afar). */
export function bomberGeometry(): BufferGeometry {
  const parts = [
    new BoxGeometry(1.3, 1.3, 13),
    new BoxGeometry(18, 0.25, 2.2).translate(0, 0, -0.8),
    new BoxGeometry(6, 0.2, 1.3).translate(0, 0.2, 5.6),
    new BoxGeometry(0.22, 2.6, 1.6).translate(0, 1.3, 5.8),
  ];
  for (const x of [-6, -3, 3, 6]) parts.push(new BoxGeometry(0.6, 0.6, 2).translate(x, -0.1, -1.6));
  return mergeGeometries(parts.map((p) => p.toNonIndexed()));
}

/** A small swept-wing jet, nose toward -z. */
export function jetGeometry(): BufferGeometry {
  const parts = [
    new BoxGeometry(0.9, 0.9, 7),
    new BoxGeometry(7, 0.16, 1.8).translate(0, 0, 0.4),
    new BoxGeometry(2.8, 0.12, 0.9).translate(0, 0.1, 3.1),
    new BoxGeometry(0.14, 1.5, 1.1).translate(0, 0.8, 3.0),
  ];
  return mergeGeometries(parts.map((p) => p.toNonIndexed()));
}

export function aircraft(geo: BufferGeometry, n: number, color: number, emissive: number): InstancedMesh {
  const mesh = new InstancedMesh(geo, new MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.6, emissive: new Color(emissive) }), n);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Rough continents for the drone globe: [lat, lon, radius] in degrees.
const CONTINENTS: [number, number, number][] = [
  [8, 20, 30], [-20, 25, 18], [50, 15, 14], [60, 70, 22], [42, 95, 26], [25, 78, 12], [62, 120, 22], [30, 110, 16],
  [48, -100, 24], [62, -110, 18], [35, -90, 14], [70, -42, 12], [-12, -58, 20], [-35, -66, 10], [-25, 134, 15], [36, 138, 4], [-80, 0, 14],
];

/** The drone show: a grid on the water that rises into a turning globe. */
export function drones(n: number, center: Vector3, radius: number): { points: Points; material: ShaderMaterial } {
  const start = new Float32Array(n * 3);
  const dir = new Float32Array(n * 4);
  const col = new Float32Array(n * 3);
  const side = Math.ceil(Math.sqrt(n));
  const golden = Math.PI * (3 - Math.sqrt(5));
  const cont = CONTINENTS.map(([la, lo, r]) => {
    const a = (la * Math.PI) / 180, b = (lo * Math.PI) / 180;
    return { v: new Vector3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)), c: Math.cos((r * Math.PI) / 180) };
  });
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    const gx = (i % side) - side / 2, gz = Math.floor(i / side) - side / 2;
    start[i * 3] = center.x + gx * 2.4;
    start[i * 3 + 1] = 1.5;
    start[i * 3 + 2] = center.z + gz * 2.4 + radius * 2;
    const y = 1 - (2 * (i + 0.5)) / n;
    const r = Math.sqrt(1 - y * y);
    const th = golden * i;
    v.set(Math.cos(th) * r, y, Math.sin(th) * r);
    dir[i * 4] = v.x;
    dir[i * 4 + 1] = v.y;
    dir[i * 4 + 2] = v.z;
    dir[i * 4 + 3] = Math.random();
    const land = cont.some((c) => v.dot(c.v) > c.c);
    const [cr, cg, cb] = land ? [0.75, 1.3, 0.55] : [0.08, 0.28, 1.1];
    col.set([cr, cg, cb], i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(start, 3));
  geo.setAttribute('aDir', new BufferAttribute(dir, 4));
  geo.setAttribute('aCol', new BufferAttribute(col, 3));
  const material = new ShaderMaterial({
    uniforms: {
      uMix: { value: 0 },
      uRot: { value: 0 },
      uAlpha: { value: 0 },
      uCenter: { value: center.clone() },
      uRadius: { value: radius },
      uPx: { value: 3 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uMix, uRot, uRadius, uPx, uTime;
      uniform vec3 uCenter;
      attribute vec4 aDir;
      attribute vec3 aCol;
      varying vec3 vCol;
      void main() {
        float m = clamp(uMix * 1.6 - aDir.w * 0.6, 0.0, 1.0);
        m = m * m * (3.0 - 2.0 * m);
        float c = cos(uRot), s = sin(uRot);
        vec3 d = vec3(c * aDir.x + s * aDir.z, aDir.y, -s * aDir.x + c * aDir.z);
        vec3 target = uCenter + d * uRadius;
        vec3 p = mix(position, target, m);
        p.y += sin(m * 3.14159) * uRadius * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx;
        // Before forming up they glow plain white; the far side of the globe dims.
        float back = m > 0.99 ? 0.45 + 0.55 * smoothstep(-0.6, 0.6, dot(normalize(cameraPosition - uCenter), d)) : 1.0;
        vCol = mix(vec3(1.0, 0.95, 0.85), aCol, m) * back * (0.9 + 0.1 * sin(uTime * 3.0 + aDir.w * 30.0));
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uAlpha;
      varying vec3 vCol;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord * 2.0 - 1.0;
        float a = exp(-dot(q, q) * 3.0) * uAlpha;
        gl_FragColor = vec4(vCol * a, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geo, material);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 8;
  return { points, material };
}

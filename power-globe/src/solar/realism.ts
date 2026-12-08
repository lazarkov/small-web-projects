import {
  AdditiveBlending,
  BackSide,
  Color,
  IcosahedronGeometry,
  DynamicDrawUsage,
  FrontSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';

import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import type { PlanetId } from './model';

/**
 * What makes the Solar System stage look real: photographic surface maps
 * (Solar System Scope, CC BY 4.0, from NASA mission data), each planet's
 * true axial tilt and spin, atmospheres that glow at the limb, Earth's
 * clouds and city lights, the Sun's corona, and rocks in the asteroid belt.
 */

const loader = new TextureLoader();

export function photo(url: string, srgb = true): Texture {
  const t = loader.load(url);
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Photographic maps, by planet (Earth and Mars change with the year - see the stage). */
export const REAL_MAPS: Partial<Record<PlanetId, string>> = {
  mercury: 'textures/solar/mercury.jpg',
  venus: 'textures/solar/venus_atmosphere.jpg',
  jupiter: 'textures/solar/jupiter.jpg',
  saturn: 'textures/solar/saturn.jpg',
  uranus: 'textures/solar/uranus.jpg',
  neptune: 'textures/solar/neptune.jpg',
};

/** Axial tilt, in degrees (Venus's 177 means it spins backwards). */
export const TILT: Record<PlanetId, number> = {
  mercury: 0.03, venus: 177.4, earth: 23.4, mars: 25.2, jupiter: 3.1, saturn: 26.7, uranus: 97.8, neptune: 28.3, pluto: 122.5,
};

/** Drawn spin, radians a second: quick giants, slow Mercury and Venus. */
export const SPIN: Record<PlanetId, number> = {
  mercury: 0.05, venus: 0.04, earth: 0.5, mars: 0.48, jupiter: 1.2, saturn: 1.1, uranus: 0.7, neptune: 0.75, pluto: 0.1,
};

/** Each world's atmosphere at the limb: colour and strength (none for airless Mercury and Pluto's thin haze). */
export const AIR: Partial<Record<PlanetId, { color: number; strength: number; width: number }>> = {
  venus: { color: 0xffe6b0, strength: 1.1, width: 1.06 },
  earth: { color: 0x6fb4ff, strength: 1.3, width: 1.06 },
  mars: { color: 0xe8a27a, strength: 0.5, width: 1.04 },
  jupiter: { color: 0xf2d6b0, strength: 0.6, width: 1.03 },
  saturn: { color: 0xf3e2b8, strength: 0.55, width: 1.03 },
  uranus: { color: 0xa8f0f4, strength: 0.8, width: 1.05 },
  neptune: { color: 0x7aa8ff, strength: 0.9, width: 1.05 },
  pluto: { color: 0xbcd0ff, strength: 0.25, width: 1.03 },
};

/**
 * A glow at the planet's edge: brightest where the line of sight grazes the
 * atmosphere, fading toward the centre of the disc and on the night side.
 */
export function atmosphere(radius: number, color: number, strength: number, width: number): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(
    new SphereGeometry(radius * width, 48, 32),
    new ShaderMaterial({
      uniforms: { uColor: { value: new Color(color) }, uStrength: { value: strength } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vWorld;
        varying vec3 vWorldNormal;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 mv = viewMatrix * world;
          vView = normalize(-mv.xyz);
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec3 vNormal;
        varying vec3 vView;
        varying vec3 vWorld;
        varying vec3 vWorldNormal;
        void main() {
          float rim = 1.0 - max(dot(vNormal, vView), 0.0);
          // Lit by the Sun at the origin: the day side glows, the night side barely.
          float day = smoothstep(-0.25, 0.45, dot(vWorldNormal, normalize(-vWorld)));
          float a = pow(rim, 3.0) * uStrength * (0.15 + 0.85 * day);
          gl_FragColor = vec4(uColor * a, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: FrontSide,
    })
  );
  return m;
}

/** City lights on Earth's night side (the modern era only). */
export function nightLights(radius: number): Mesh<SphereGeometry, ShaderMaterial> {
  return new Mesh(
    new SphereGeometry(radius * 1.001, 64, 40),
    new ShaderMaterial({
      uniforms: { uNight: { value: photo('textures/earth_night_4096.jpg') }, uOn: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vWorld;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uNight;
        uniform float uOn;
        varying vec2 vUv;
        varying vec3 vWorld;
        varying vec3 vWorldNormal;
        void main() {
          float sun = dot(vWorldNormal, normalize(-vWorld));
          float dark = 1.0 - smoothstep(-0.18, 0.12, sun);
          vec3 lights = texture2D(uNight, vUv).rgb;
          float a = dark * uOn;
          // Additive: the lights simply add their glow to the night side.
          gl_FragColor = vec4(lights * vec3(1.0, 0.8, 0.5) * 3.0 * a, 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    })
  );
}

/** Earth's clouds, a layer of their own that drifts over the surface. */
export function clouds(radius: number): Mesh<SphereGeometry, MeshStandardMaterial> {
  const map = photo('textures/solar/earth_clouds.jpg', false);
  return new Mesh(
    new SphereGeometry(radius * 1.012, 64, 40),
    new MeshStandardMaterial({ color: 0xffffff, alphaMap: map, transparent: true, depthWrite: false, roughness: 1, opacity: 0.9 })
  );
}

/** The Sun's corona: a soft, warm halo round the disc, brightest at its edge. */
export function corona(radius: number): Mesh<SphereGeometry, ShaderMaterial> {
  return new Mesh(
    new SphereGeometry(radius * 1.18, 48, 32),
    new ShaderMaterial({
      uniforms: { uColor: { value: new Color(0xffc26a) }, uStrength: { value: 0.55 } },
      vertexShader: /* glsl */ `
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          // Seen through the shell's far side: strongest just off the Sun's limb, nothing at the shell's edge.
          float d = max(-dot(vNormal, vView), 0.0);
          float a = pow(d, 4.0) * uStrength;
          gl_FragColor = vec4(uColor * a, a);
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: BackSide,
    })
  );
}

/** Real rocks in the asteroid belt: a few hundred lumpy boulders, tumbling, for when the camera comes close. */
export function beltRocks(inner: number, outer: number, n = 420): InstancedMesh {
  // A lumpy boulder: shared corners knocked about together, so the surface stays whole.
  const geo = mergeVertices(new IcosahedronGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv'));
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 0.7 + Math.random() * 0.5;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * 0.8, pos.getZ(i) * k);
  }
  geo.computeVertexNormals();
  const mesh = new InstancedMesh(geo, new MeshStandardMaterial({ color: 0x8c8378, roughness: 0.95, metalness: 0.05, flatShading: true }), n);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  const m = new Matrix4();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  const axis = new Vector3();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = inner + Math.random() * (outer - inner);
    p.set(Math.cos(a) * r, (Math.random() - 0.5) * 0.22, Math.sin(a) * r);
    q.setFromAxisAngle(axis.set(Math.random(), Math.random(), Math.random()).normalize(), Math.random() * Math.PI);
    s.setScalar(0.006 + Math.pow(Math.random(), 3) * 0.03);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

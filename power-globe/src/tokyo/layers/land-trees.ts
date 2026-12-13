/**
 * Tree cover for the parks and gardens: instanced canopy clumps, each with
 * the year it is there from (the land's own date for landfill parks, the
 * planting for Meiji Shrine's forest and Yoyogi Park), growing in over the
 * years after.
 */
import {
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Object3D,
  RGBADepthPacking,
  type IUniform,
} from 'three';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { toXZ } from '../geo';
import type { LandData, Ring } from './land-data';
import { RESERVED as RESERVED_OLD } from './landmarks-old';
import { RESERVED as RESERVED_MODERN } from './landmarks-modern';
import { reclaimYearOf, sampleMask, type Mask } from './land-mask';

/** Parks whose trees were planted within the city's history. */
const PLANTED: [RegExp, number][] = [
  [/meiji jing|明治神宮/i, 1915],
  [/yoyogi park|代々木公園/i, 1967],
  [/kasai|葛西/i, 1985],
  // The castle's inner baileys were palaces and storehouses, not woods, until they became gardens.
  [/east gardens|東御苑/i, 1968],
  [/kitanomaru|北の丸/i, 1969],
  [/gaien|外苑/i, 1890],
  [/hibiya|日比谷/i, 1903],
  [/umi-no-mori|海の森/i, 2010],
];

function inside(x: number, z: number, poly: [number, number][]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

function area(poly: [number, number][]): number {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a / 2);
}

/** A clump of three crowns, smooth-shaded from cheap icosahedra. */
function clump(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const crowns: [number, number, number, number][] = [
    [0, 0.05, 0, 0.78],
    [0.45, -0.12, 0.25, 0.55],
    [-0.38, -0.1, -0.3, 0.6],
  ];
  for (const [x, y, z, r] of crowns) {
    const g = new IcosahedronGeometry(1, 1);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      nor.setXYZ(i, pos.getX(i), pos.getY(i), pos.getZ(i));
      pos.setXYZ(i, pos.getX(i) * r + x, pos.getY(i) * r + y, pos.getZ(i) * r + z);
    }
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

export function buildTrees(land: LandData, masks: Mask[], uYear: IUniform<number>, lite: boolean): InstancedMesh | null {
  const parks = (land.parks ?? []).map((p) => ({ name: `${p.name ?? ''} ${p.ja ?? ''}`, poly: (p.ring as Ring).map(([lon, lat]) => toXZ(lon, lat)) }));
  if (!parks.length) return null;
  const max = lite ? 5000 : 16000;
  const total = parks.reduce((s, p) => s + area(p.poly), 0);
  // Spacing between clumps so that the parks together hold about `max` of them (a clump is ~15-25 m across).
  const step = Math.max(2.0, Math.sqrt(total / max) * 1.15);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts: { x: number; z: number; r: number; birth: number; death: number }[] = [];
  const reserved = [...RESERVED_OLD, ...RESERVED_MODERN].map(([lon, lat, m, from, to]) => {
    const [x, z] = toXZ(lon, lat);
    return { x, z, r2: (m / 10) ** 2, from, to, castle: m >= 500 };
  });
  const nearWater = (x: number, z: number) => {
    for (let a = 0; a < 8; a++) if (sample(x + Math.cos(a * 0.785) * 4, z + Math.sin(a * 0.785) * 4, 0) < 128) return true;
    return false;
  };
  const sample = (x: number, z: number, ch: number) => {
    for (const m of masks) {
      const v = sampleMask(m, x, z, ch);
      if (v >= 0) return v;
    }
    return -1;
  };
  for (const park of parks) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of park.poly) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    const planted = PLANTED.find(([re]) => re.test(park.name))?.[1] ?? -Infinity;
    const palace = /imperial palace|皇居|gaien|外苑|kitanomaru|北の丸/i.test(park.name);
    for (let z = z0 + step * 0.5; z < z1; z += step) {
      for (let x = x0 + step * 0.5; x < x1; x += step) {
        if (pts.length >= max) break;
        const px = x + (rnd() - 0.5) * step * 0.9;
        const pz = z + (rnd() - 0.5) * step * 0.9;
        if (!inside(px, pz, park.poly)) continue;
        // Leave lawns and clearings open.
        if (rnd() < 0.28) continue;
        if (sample(px, pz, 0) < 160 || sample(px, pz, 3) < 120) continue;
        const made = reclaimYearOf(sample(px, pz, 1));
        let birth = Math.max(planted, made + 6, 1300);
        let death = 1e4;
        // The castle's grounds were palaces, yards and storehouses until 1868: a few trees from the 1870s, the full woods from the 1960s.
        if (palace) birth = Math.max(birth, rnd() < 0.35 ? 1870 + rnd() * 25 : 1952 + rnd() * 12);
        // The landmarks' own ground stays clear while they stand.
        let skip = false;
        for (const r of reserved) {
          if ((px - r.x) ** 2 + (pz - r.z) ** 2 > r.r2) continue;
          if (r.castle) {
            // Inside the castle only sparse trees on the moat banks.
            if (!nearWater(px, pz) || rnd() < 0.5) skip = true;
            else birth = Math.max(birth, 1870 + rnd() * 30);
          } else if (r.to == null) death = Math.min(death, r.from);
          else if (birth < r.to) {
            if (r.from <= birth) birth = r.to + 2;
            else death = Math.min(death, r.from);
          }
        }
        if (skip || death - birth < 3) continue;
        pts.push({ x: px, z: pz, r: Math.min(2.2, step * (0.4 + rnd() * 0.3)), birth, death });
      }
    }
  }
  if (!pts.length) return null;

  const geo = lite ? new IcosahedronGeometry(1, 0) : clump();
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, flatShading: lite });
  const grow = (shader: { uniforms: Record<string, IUniform>; vertexShader: string }) => {
    shader.uniforms.uYear = uYear;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBirth;\nattribute float aDeath;\nuniform float uYear;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  float grow = smoothstep(aBirth, aBirth + 12.0, uYear) * (1.0 - smoothstep(aDeath - 2.0, aDeath, uYear));\n  transformed *= grow;',
      );
  };
  mat.onBeforeCompile = grow;
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = grow;

  const mesh = new InstancedMesh(geo, mat, pts.length);
  const birth = new Float32Array(pts.length);
  const death = new Float32Array(pts.length);
  const o = new Object3D();
  const c = new Color();
  pts.forEach((p, i) => {
    const h = 0.75 + rnd() * 0.5;
    o.position.set(p.x, p.r * h * 0.85, p.z);
    o.rotation.set(0, rnd() * Math.PI * 2, 0);
    o.scale.set(p.r, p.r * h, p.r * (0.8 + rnd() * 0.4));
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    const v = rnd();
    c.setRGB(0.045 + v * 0.04, 0.085 + v * 0.05 + rnd() * 0.02, 0.03 + rnd() * 0.02);
    mesh.setColorAt(i, c);
    birth[i] = p.birth;
    death[i] = p.death;
  });
  geo.setAttribute('aBirth', new InstancedBufferAttribute(birth, 1));
  geo.setAttribute('aDeath', new InstancedBufferAttribute(death, 1));
  mesh.customDepthMaterial = depth;
  mesh.castShadow = !lite;
  mesh.receiveShadow = !lite;
  mesh.frustumCulled = false;
  mesh.name = 'park-trees';
  return mesh;
}

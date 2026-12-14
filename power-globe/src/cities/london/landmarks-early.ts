import { CanvasTexture, Color, Mesh, RepeatWrapping, SRGBColorSpace, type MeshStandardMaterial, type Texture } from 'three';

import type { Reserved } from '../../city/config';
import type { CityContext, CityLayer } from '../../city/types';
import { oldLandmarksLayer } from '../../city/layers/landmarks-old';
import { rng, type Kit, type Mat } from '../../city/layers/old-kit';
import { Sites } from './landmarks-early-kit';
import { buildRoman, romanReserved } from './landmarks-early-roman';
import { buildMedieval, MEDIEVAL_RESERVED } from './landmarks-early-medieval';
import { buildStuart, STUART_RESERVED } from './landmarks-early-stuart';
import { buildVictorian, VICTORIAN_RESERVED } from './landmarks-early-victorian';

/**
 * London's landmarks before 1900, as one baked layer (the generic
 * old-landmarks layer, src/city/layers/landmarks-old.ts): Roman Londinium and
 * the London Wall; the Tower, Westminster Abbey and Hall, Old St Paul's and
 * Old London Bridge; the Globe, Whitehall and the Banqueting House; Wren's
 * St Paul's, the Monument and City churches; Greenwich; Buckingham Palace,
 * the bridges, the Houses of Parliament and Big Ben, the Crystal Palace,
 * Tower Bridge and the Victorian markets and museums. Each piece rises
 * through its building years and sinks when it was destroyed or pulled down;
 * Old St Paul's, the City churches and the Royal Exchange burn down in the
 * Great Fire (moment 'great-fire-1666' - the moments layer plays the fire).
 * At night windows glow, clock faces and lamps are lit, and from the 1930s
 * (bar the wartime blackout) the great stone landmarks are floodlit.
 */
export function landmarksEarly(): CityLayer {
  let ctx: CityContext;
  let flood = 0;
  let lacquer: MeshStandardMaterial | null = null;
  const inner = oldLandmarksLayer({
    id: 'landmarks-early',
    build(kit: Kit, c: CityContext) {
      const s = new Sites(kit, c.toXZ, c.lite);
      buildRoman(s);
      buildMedieval(s);
      buildStuart(s);
      buildVictorian(s);
    },
    // Old St Paul's, the City's churches, the Guildhall roof and the Royal Exchange burn down a few seconds into the fire
    burn: { moment: 'great-fire-1666', window: [1666.55, 1666.85], delay: 5, duration: 14 },
  });
  return {
    id: inner.id,
    async init(c: CityContext) {
      ctx = c;
      await inner.init(c);
      lacquer = reskin(c);
      fixNormals(c);
    },
    setYear(year: number) {
      inner.setYear(year);
      // electric floodlighting from the early 1930s, dark in the blackout of 1939-45
      const on = smooth((year - 1931) / 4) * (1 - (year > 1939.65 && year < 1945.35 ? 1 : 0));
      flood = on;
    },
    update(t: number, dt: number) {
      inner.update?.(t, dt);
      if (lacquer) lacquer.emissiveIntensity = ctx.night() * flood * 0.42;
    },
    moment: (id: string) => inner.moment?.(id) ?? false,
    dispose: () => inner.dispose?.(),
  };
}

/**
 * Degenerate faces (flat caps of zero area, as at Old London Bridge's
 * starlings) bake zero-length normals; lit, they shade NaN and the glow pass
 * spreads it into a black screen. Point them up.
 */
function fixNormals(c: CityContext): void {
  c.root.traverse((o) => {
    const n = (o as Mesh).isMesh ? (o as Mesh).geometry.attributes.normal : undefined;
    if (!n) return;
    const a = n.array as Float32Array;
    let fixed = 0;
    for (let i = 0; i < a.length; i += 3) {
      const l = Math.hypot(a[i], a[i + 1], a[i + 2]);
      if (!(l > 1e-6)) {
        a[i] = 0;
        a[i + 1] = 1;
        a[i + 2] = 0;
        fixed++;
      }
    }
    if (fixed) n.needsUpdate = true;
  });
}

/** Ground this layer's landmarks stand on, [lon, lat, radius m, from, to | null]: the city fabric keeps clear of it. */
export const RESERVED_EARLY: Reserved[] = [...romanReserved(), ...MEDIEVAL_RESERVED, ...STUART_RESERVED, ...VICTORIAN_RESERVED];

const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/**
 * London's skins for the old kit's materials: 'earth' becomes brick, 'tile'
 * slate and lead, 'lacquer' floodlit stone (the stone texture, lit warm at
 * night), 'lantern' clock faces and gas lamps.
 */
function reskin(c: CityContext): MeshStandardMaterial | null {
  const mats: Partial<Record<Mat, MeshStandardMaterial>> = {};
  c.root.traverse((o) => {
    if (o instanceof Mesh && o.name.startsWith('old-')) mats[o.name.slice(4) as Mat] = o.material as MeshStandardMaterial;
  });
  const stone = mats.stone?.map ?? null;
  if (mats.earth) {
    const b = brickTex();
    mats.earth.map = b;
    mats.earth.bumpMap = b;
    mats.earth.bumpScale = 1.2;
    mats.earth.roughness = 0.9;
    mats.earth.needsUpdate = true;
  }
  if (mats.tile) {
    const t = slateTex();
    mats.tile.map = t;
    mats.tile.bumpMap = t;
    mats.tile.bumpScale = 1;
    mats.tile.roughness = 0.55;
    mats.tile.needsUpdate = true;
  }
  if (mats.lacquer) {
    const m = mats.lacquer;
    if (stone) {
      m.map = stone;
      m.bumpMap = stone;
      m.bumpScale = 2;
      m.emissiveMap = stone;
    }
    m.roughness = 0.9;
    m.emissive = new Color(0xffdcae);
    m.emissiveIntensity = 0;
    m.needsUpdate = true;
  }
  if (mats.metal) {
    // no environment map on the city stage: a less mirror-like metal so gilding and iron read by day
    mats.metal.metalness = 0.55;
    mats.metal.roughness = 0.42;
    mats.metal.needsUpdate = true;
  }
  if (mats.lantern) {
    mats.lantern.emissive = new Color(0xffe6b8);
    mats.lantern.needsUpdate = true;
  }
  if (mats.glow) {
    mats.glow.emissive = new Color(0xffc985);
    mats.glow.needsUpdate = true;
  }
  return mats.lacquer ?? null;
}

function tex(px: number, metres: number, draw: (g: CanvasRenderingContext2D, s: number) => void): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  draw(c.getContext('2d')!, px);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(1 / metres, 1 / metres);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Brick in English bond with lime mortar (4 m square). */
function brickTex(): Texture {
  const r = rng(21);
  return tex(512, 4, (g, s) => {
    const course = s / 52;
    g.fillStyle = '#c9c2b4';
    g.fillRect(0, 0, s, s);
    for (let row = 0; row < 52; row++) {
      const header = row % 2 === 1;
      const bw = header ? course * 1.55 : course * 3.2;
      let x = header ? -bw / 2 : 0;
      while (x < s) {
        const l = 150 + r() * 70;
        const w = r() * 18;
        g.fillStyle = `rgb(${l + w},${l * 0.92},${l * 0.86})`;
        g.fillRect(x + 1, row * course + 1, bw - 2, course - 2);
        x += bw;
      }
    }
  });
}

/** Slates or lead sheets: small courses with a soft seam both ways (3 m square). */
function slateTex(): Texture {
  const r = rng(17);
  return tex(256, 3, (g, s) => {
    g.fillStyle = '#7a7a7a';
    g.fillRect(0, 0, s, s);
    const ch = s / 12;
    for (let row = 0; row < 12; row++) {
      const off = row % 2 ? ch * 0.9 : 0;
      for (let x = -off; x < s; x += ch * 1.8) {
        const l = 165 + r() * 60;
        g.fillStyle = `rgb(${l},${l},${l})`;
        g.fillRect(x + 1, row * ch + 1, ch * 1.8 - 2, ch - 2);
      }
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, row * ch + ch - 3, s, 2);
    }
  });
}

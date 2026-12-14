import { Kit, lerpTable, type V } from '../../city/layers/modern-kit';
import type { ModelDef, PartDef } from '../../city/layers/modern-sites';
import { cyl, frustum, loft, roundRect, standing } from './landmarks-modern-kit';
import { SITES } from './sites';

/**
 * The towers of Lujiazui at their true heights and silhouettes:
 * - the Oriental Pearl Tower (1991-1994, 468 m): three 9 m concrete columns
 *   and three raking legs, the 50 m lower sphere, five small spheres, the
 *   45 m upper sphere, the space module and the mast;
 * - the Jin Mao Tower (1994-1999, 420.5 m): sixteen setbacks of a
 *   chamfered square in silver-grey aluminium and glass, a stepped crown and
 *   spire, its pagoda rhythm;
 * - the Shanghai World Financial Center (1997-2008, 492 m): a square prism
 *   cut by two sweeping arcs to a line at the top, with its trapezoid
 *   aperture;
 * - the Shanghai Tower (2008-2015, 632 m): a rounded triangle twisting 120
 *   degrees as it tapers, its glass skin and open crown.
 */

// ----------------------------------------------------------- Oriental Pearl Tower

export function pearl(lite: boolean): ModelDef {
  const ws = lite ? 14 : 24, hs = lite ? 8 : 14;
  const pink = 0xb83a6e;
  const legs = new Kit();
  legs.use('stone', 0xd8d6d0);
  // The three columns (radius 4.5 m) on a circle of 9 m, to the upper sphere.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    cyl(legs, Math.cos(a) * 9, Math.sin(a) * 9, 0, 290, 4.5, 4.5, lite ? 10 : 16);
  }
  // Three raking legs from the ground to the lower sphere's belt.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2 + Math.PI / 3;
    const foot: V = [Math.cos(a) * 52, 0, Math.sin(a) * 52];
    const top: V = [Math.cos(a) * 14, 70, Math.sin(a) * 14];
    legs.strut(foot, top, 6, 6, true);
  }
  // The base podium.
  legs.use('matte', 0xcfcabc);
  cyl(legs, 0, 0, 0, 8, 62, 60, lite ? 12 : 24);
  // Rings round the columns between the spheres.
  legs.use('metal', 0xbfc3c6);
  for (const y of [130, 160, 190, 220]) cyl(legs, 0, 0, y, y + 4, 17, 17, lite ? 10 : 18);
  const balls = new Kit();
  balls.use('glass', pink);
  balls.sphere(0, 93, 0, 25, ws, hs);
  for (const y of [138, 168, 198, 228]) balls.sphere(0, y, 0, 6.5, lite ? 10 : 14, lite ? 6 : 8);
  balls.sphere(0, 272, 0, 22.5, ws, hs);
  balls.sphere(0, 342, 0, 8, lite ? 12 : 16, lite ? 6 : 10);
  // The shaft above the upper sphere and the mast.
  balls.use('stone', 0xd8d6d0);
  cyl(balls, 0, 0, 290, 350, 5.5, 4.5, 12);
  balls.use('metal', 0xd0d3d6);
  cyl(balls, 0, 0, 350, 468, 3.2, 0.6, 8);
  const lamps = new Kit();
  lamps.use('lamp', 0xffd6ea);
  for (const [y, r] of [[93, 25.3], [272, 22.8]] as [number, number][]) cyl(lamps, 0, 0, y - 0.6, y + 0.6, r, r, lite ? 16 : 32);
  const life = standing(1991.6, 1994.75);
  const glow = { flood: 0xffe8f2, floodK: 0.35 };
  return {
    id: 'pearl',
    site: SITES.pearl,
    parts: [
      { kit: legs, opts: glow, y0: 0, y1: 290, life, cranes: [{ x: 18, z: 0, ry: 0.3, ride: true }] },
      { kit: balls, opts: { ...glow, win: { bay: 2.2, floor: 3.2, mx: 0.1, my: 0.25, glass: 0xc2457e, glassK: 0.5, lit: 0.85, warm: 0xff9ad0 } }, y0: 68, y1: 468, life, beacons: [[0, 468, 0], [0, 351, 0]] },
      { kit: lamps, y0: 68, y1: 296, life },
    ],
  };
}

// ----------------------------------------------------------------- Jin Mao Tower

/** A chamfered square: half size h, corner cut c. */
const chamfer = (h: number, c: number): [number, number][] => [
  [-h + c, -h], [h - c, -h], [h, -h + c], [h, h - c], [h - c, h], [-h + c, h], [-h, h - c], [-h, -h + c],
];

export function jinmao(_lite: boolean): ModelDef {
  const k = new Kit();
  // Sixteen setbacks: each segment one-eighth shorter than the one below (the "pagoda" rhythm), the body from 54 m wide.
  k.use('curtain', 0x8c959c);
  let y = 0;
  let h = 27;
  let seg = 52;
  const tiers: [number, number, number][] = [];
  for (let i = 0; i < 13 && y < 330; i++) {
    tiers.push([y, y + seg, h]);
    y += seg;
    seg *= 0.875;
    h *= 0.93;
  }
  for (const [y0, y1, hh] of tiers) {
    const r = chamfer(hh, hh * 0.32);
    k.prismRing(r, y0, y1);
    // The setback's metal fin band.
    k.use('metal', 0xc8ccd0);
    k.prismRing(chamfer(hh + 0.6, hh * 0.32), y1 - 2.2, y1);
    k.use('curtain', 0x8c959c);
  }
  // The crown: stepped metal tiers and the spire.
  const crown = new Kit();
  crown.use('metal', 0xc9ced2);
  let cy = y;
  let ch = h * 0.92;
  for (let i = 0; i < 4; i++) {
    crown.prismRing(chamfer(ch, ch * 0.3), cy, cy + 9);
    cy += 9;
    ch *= 0.78;
  }
  frustum(crown, [-ch, ch, -ch, ch], [-2, 2, -2, 2], cy, cy + 20);
  cyl(crown, 0, 0, cy + 20, 420.5, 1.4, 0.4, 8);
  crown.use('lamp', 0xf4f0ff);
  crown.prismRing(chamfer(h * 0.6, h * 0.18), y + 2, y + 5);
  const life = standing(1994.4, 1998.6);
  return {
    id: 'jinmao',
    site: SITES.jinmao,
    parts: [
      { kit: k, opts: { curtain: { bay: 2.2, floor: 4.0, mx: 0.16, my: 0.3, glass: 0x4b5864, glassK: 0.85, lit: 0.6 }, glow: 0xe8eeff, glowK: 0.25 }, y0: 0, y1: y, life, cranes: [{ x: 10, z: 10, ry: 0.4, ride: true }, { x: -10, z: -10, ry: 2.4, ride: true }] },
      { kit: crown, opts: { glow: 0xf0f4ff, glowK: 0.6 }, y0: y, y1: 420.5, life: standing(1998.4, 1999.0), beacons: [[0, 420.5, 0]] },
    ],
  };
}

// ------------------------------------------------- Shanghai World Financial Center

/** The SWFC's plan at height y: the 58 m square cut by the band |x - z| / sqrt 2 <= d. */
function swfcPlan(d: number): [number, number][] {
  const H = 29;
  const sq: [number, number][] = [[-H, -H], [H, -H], [H, H], [-H, H]];
  // Sutherland-Hodgman against the two lines (x - z) <= d sqrt2 and -(x - z) <= d sqrt2.
  const clip = (poly: [number, number][], s: number): [number, number][] => {
    const f = (p: [number, number]) => s * (p[0] - p[1]) - d * Math.SQRT2;
    const out: [number, number][] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const fa = f(a), fb = f(b);
      if (fa <= 0) out.push(a);
      if (fa * fb < 0) {
        const t = fa / (fa - fb);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  };
  return clip(clip(sq, 1), -1);
}

export function swfc(lite: boolean): ModelDef {
  const k = new Kit();
  k.use('curtain', 0x9aa8b2);
  // d from nearly the full half-diagonal (41 m) at the base to 6 m at the top, along an arc.
  const dAt = (y: number) => 6 + 34.5 * Math.cos((Math.min(1, y / 470) * Math.PI) / 2);
  const steps = lite ? 10 : 22;
  const top = 440;
  // Sample the plan on a fixed 8-point ring so lofts match: resample each plan at 8 angles.
  const ring = (y: number): [number, number][] => {
    const p = swfcPlan(dAt(y));
    // pad to 6 points (the clipped square has 4..6 corners)
    while (p.length < 6) p.splice(1, 0, p[0]);
    return p.slice(0, 6);
  };
  for (let i = 0; i < steps; i++) {
    const y0 = (top * i) / steps, y1 = (top * (i + 1)) / steps;
    loft(k, ring(y0), y0, ring(y1), y1);
  }
  // The top: two legs either side of the trapezoid aperture, bridged at the roof.
  const d = dAt(top);
  const along = 36; // half-length along the diagonal at the top
  const legLen = along - 24;
  k.use('curtain', 0x9aa8b2);
  for (const s of [-1, 1]) {
    const c = s * (24 + legLen / 2) / Math.SQRT2;
    k.box(c, top, c, legLen, 52, d * 2, -Math.PI / 4);
  }
  k.use('metal', 0xb8c0c6);
  k.box(0, 480, 0, along * 2, 12, d * 1.6, -Math.PI / 4);
  k.use('lamp', 0xdfe8ff);
  k.box(0, 491.4, 0, along * 2, 0.6, 1.2, -Math.PI / 4);
  return {
    id: 'swfc',
    site: SITES.swfc,
    parts: [
      {
        kit: k,
        opts: { curtain: { bay: 1.6, floor: 4.2, mx: 0.06, my: 0.25, glass: 0x5c6e7c, glassK: 0.85, lit: 0.6 }, glow: 0xdfe8ff, glowK: 0.3 },
        y0: 0,
        y1: 492,
        life: standing(1997.7, 2007.9),
        beacons: [[20, 492, 20], [-20, 492, -20]],
        cranes: [{ x: 12, z: -12, ry: 0.7, ride: true }, { x: -12, z: 12, ry: 3.3, ride: true }],
      },
    ],
  };
}

// ------------------------------------------------------------------- Shanghai Tower

export function shanghaiTower(lite: boolean): ModelDef {
  const k = new Kit();
  const n = lite ? 18 : 36;
  // The rounded triangle (radius R at y), twisted 120 degrees bottom to top, with the notch on one corner.
  const R = (y: number) => lerpTable([[0, 46], [100, 44], [300, 37], [500, 29], [580, 25], [632, 21]], y);
  const ring = (y: number): [number, number][] => {
    const tw = (y / 632) * ((2 * Math.PI) / 3);
    const pts: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // A rounded triangle: r(a) = R / (1 + e cos 3a) style, and the notch near a = 0.
      let r = R(y) * (0.86 + 0.14 * Math.cos(3 * a));
      if (Math.abs(Math.sin(a / 2)) < 0.08) r *= 0.9;
      pts.push([Math.cos(a + tw) * r, Math.sin(a + tw) * r]);
    }
    return pts;
  };
  k.use('curtain', 0xc4d2da);
  const ys = [0, 60, 120, 180, 240, 300, 360, 420, 480, 540, 580];
  for (let i = 0; i < ys.length - 1; i++) loft(k, ring(ys[i]), ys[i], ring(ys[i + 1]), ys[i + 1]);
  // The podium.
  k.use('stone', 0xd6d8d6);
  k.prismRing(roundRect(60, 50, 18, 3), 0, 12);
  // The open crown: ribs following the skin to 632 m.
  const c = new Kit();
  c.use('metal', 0xd8dde0);
  const r0 = ring(580), r1 = ring(632);
  const step = lite ? 3 : 2;
  for (let i = 0; i < n; i += step) c.strut([r0[i][0], 580, r0[i][1]], [r1[i][0], 632, r1[i][1]], 0.9, 0.6);
  for (const y of [580.5, 600, 616, 631.4]) {
    const r = ring(y);
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % n];
      c.strut([a[0], y, a[1]], [b[0], y, b[1]], 0.6, 0.6);
    }
  }
  c.use('lamp', 0xe4f0ff);
  cyl(c, 0, 0, 582, 600, 10, 8, 12);
  const body: PartDef = {
    kit: k,
    opts: { curtain: { bay: 1.5, floor: 4.4, mx: 0.05, my: 0.22, glass: 0x7c90a0, glassK: 0.75, lit: 0.55, warm: 0xf4f0e8 }, glow: 0xe4f0ff, glowK: 0.25 },
    y0: 0,
    y1: 580,
    life: standing(2008.9, 2013.6),
    cranes: [{ x: 14, z: 6, ry: 0.5, ride: true }, { x: -10, z: -12, ry: 2.2, ride: true }, { x: -6, z: 14, ry: 4.1, ride: true }],
  };
  return {
    id: 'shanghai-tower',
    site: SITES.shTower,
    parts: [body, { kit: c, opts: { glow: 0xe4f0ff, glowK: 0.5 }, y0: 580, y1: 632, life: standing(2013.4, 2014.6), beacons: [[0, 632, 0]] }],
  };
}

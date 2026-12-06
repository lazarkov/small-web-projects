import { CanvasTexture, SRGBColorSpace } from 'three';

/** Painted textures for the Solar System stage: no image files to load. */

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement): CanvasTexture {
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Bands for the giant planets: colours from pole to equator and back. */
export function bandTexture(colors: string[], wobble = 0.6): CanvasTexture {
  const [c, g] = canvas(512, 256);
  const n = 36;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(Math.abs(Math.sin(i * 1.7 + i * i * 0.13)) * colors.length) % colors.length];
    g.fillRect(0, (i / n) * 256, 512, 256 / n + 1);
  }
  // Soft turbulence along the bands.
  for (let k = 0; k < 900; k++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    g.fillStyle = `rgba(255,255,255,${0.03 * wobble})`;
    g.beginPath();
    g.ellipse(x, y, 10 + Math.random() * 30, 1.5 + Math.random() * 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

/** A mottled rocky or icy surface. */
export function rockyTexture(colors: string[], contrast = 0.5, spots = 6): CanvasTexture {
  const [c, g] = canvas(512, 256);
  g.fillStyle = colors[0];
  g.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 1400; k++) {
    g.fillStyle = colors[1 + (k % (colors.length - 1))];
    g.globalAlpha = 0.08 + Math.random() * 0.25 * contrast;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 256, 1 + Math.random() * spots * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return tex(c);
}

/** Earth: ocean, continents (bare rock before land plants), ice caps, cloud. */
export function earthTexture(living: boolean): CanvasTexture {
  const [c, g] = canvas(512, 256);
  g.fillStyle = '#123f7a';
  g.fillRect(0, 0, 512, 256);
  const land = living ? ['#3f6b35', '#5e7f3d', '#8a7a4f'] : ['#8a6f55', '#a08466', '#6e5a48'];
  for (let k = 0; k < 9; k++) {
    const cx = Math.random() * 512;
    const cy = 50 + Math.random() * 156;
    for (let j = 0; j < 70; j++) {
      g.fillStyle = land[j % land.length];
      g.beginPath();
      g.arc(cx + (Math.random() - 0.5) * 90, cy + (Math.random() - 0.5) * 50, 4 + Math.random() * 12, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = '#f2f6fa';
  g.fillRect(0, 0, 512, 14);
  g.fillRect(0, 242, 512, 14);
  g.globalAlpha = 0.35;
  for (let k = 0; k < 260; k++) {
    g.beginPath();
    g.ellipse(Math.random() * 512, Math.random() * 256, 8 + Math.random() * 26, 2 + Math.random() * 5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return tex(c);
}

export function marsTexture(wet: boolean): CanvasTexture {
  const [c, g] = canvas(512, 256);
  g.fillStyle = '#b5532b';
  g.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 900; k++) {
    g.fillStyle = k % 3 ? '#8c3f22' : '#d1784a';
    g.globalAlpha = 0.15 + Math.random() * 0.2;
    g.beginPath();
    g.arc(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 14, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  if (wet) {
    // A northern ocean and lakes, as some think young Mars had.
    g.fillStyle = 'rgba(30,70,130,0.85)';
    g.beginPath();
    g.ellipse(256, 40, 260, 42, 0, 0, Math.PI * 2);
    g.fill();
    for (let k = 0; k < 14; k++) {
      g.beginPath();
      g.arc(Math.random() * 512, 90 + Math.random() * 110, 4 + Math.random() * 9, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = '#f4f1ec';
  g.fillRect(0, 0, 512, 8);
  g.fillRect(0, 248, 512, 8);
  return tex(c);
}

export function ringTexture(): CanvasTexture {
  // Inner to outer edge: the faint C ring, the bright B ring, the dark
  // Cassini Division, the A ring with the narrow Encke Gap, then nothing.
  const [c, g] = canvas(1024, 4);
  const band = (t: number): number => {
    if (t < 0.12) return 0.12 * (t / 0.12);
    if (t < 0.3) return 0.18 + 0.06 * Math.sin(t * 180);
    if (t < 0.62) return 0.78 + 0.12 * Math.sin(t * 260) + 0.06 * Math.sin(t * 77);
    if (t < 0.68) return 0.05;
    if (t > 0.9 && t < 0.91) return 0.1;
    if (t < 0.97) return 0.5 + 0.08 * Math.sin(t * 210);
    return 0.5 * (1 - (t - 0.97) / 0.03);
  };
  for (let x = 0; x < 1024; x++) {
    const t = x / 1024;
    const a = Math.max(0, Math.min(1, band(t) + (Math.random() - 0.5) * 0.06));
    const warm = 0.85 + 0.15 * Math.sin(t * 9);
    g.fillStyle = `rgba(${Math.round(226 * warm)},${Math.round(206 * warm)},${Math.round(170 * warm)},${a})`;
    g.fillRect(x, 0, 1, 4);
  }
  return tex(c);
}

export function glowTexture(): CanvasTexture {
  const [c, g] = canvas(256, 256);
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.15, 'rgba(255,240,200,0.8)');
  grad.addColorStop(0.4, 'rgba(255,190,110,0.25)');
  grad.addColorStop(1, 'rgba(255,160,80,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return tex(c);
}

/** A round dot for point sprites. */
export function dotTexture(): CanvasTexture {
  const [c, g] = canvas(64, 64);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return tex(c);
}

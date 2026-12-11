/**
 * Arcade sounds, made on the spot with the Web Audio API: square-wave
 * blips, noise bursts for explosions, the formation's four-note march.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = localStorage.getItem('ios-muted') === '1';

function ac(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.35;
      master.connect(ctx.destination);
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Quiet: the attract demo plays without sound. */
let quiet = false;
export const setQuiet = (q: boolean) => void (quiet = q);

export const isMuted = () => muted;
export function setMuted(m: boolean): void {
  muted = m;
  localStorage.setItem('ios-muted', m ? '1' : '0');
  if (master) master.gain.value = m ? 0 : 0.35;
}

/** Call from a click or key press: browsers only start sound after one. */
export const unlockAudio = () => void ac();

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 0, delay = 0): void {
  const a = ac();
  if (!a || !master || muted || quiet) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf: AudioBuffer | null = null;
function noise(dur: number, vol: number, cutoff: number): void {
  const a = ac();
  if (!a || !master || muted || quiet) return;
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = a.createBufferSource();
  src.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = cutoff;
  const g = a.createGain();
  const t = a.currentTime;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur);
}

const MARCH = [98, 87, 78, 73];
let marchStep = 0;

export const sfx = {
  shoot: () => tone(880, 0.09, 'square', 0.12, -600),
  rail: () => { tone(220, 0.35, 'sawtooth', 0.18, 900); noise(0.2, 0.15, 4000); },
  hit: () => noise(0.12, 0.25, 2500),
  armour: () => tone(1400, 0.05, 'square', 0.08),
  boom: () => { noise(0.45, 0.4, 900); tone(120, 0.4, 'square', 0.12, -80); },
  bigBoom: () => { noise(1.4, 0.6, 600); tone(70, 1.2, 'sawtooth', 0.2, -40); },
  playerHit: () => { noise(0.8, 0.5, 1400); tone(400, 0.8, 'sawtooth', 0.15, -350); },
  shield: () => tone(600, 0.15, 'triangle', 0.18, 500),
  march: () => { tone(MARCH[marchStep++ % 4], 0.11, 'square', 0.16); },
  scout: () => { tone(1200, 0.18, 'square', 0.05, -400); tone(1000, 0.18, 'square', 0.05, 400, 0.18); },
  scoutHit: () => [0, 0.08, 0.16, 0.24].forEach((d, i) => tone(500 + i * 220, 0.08, 'square', 0.12, 0, d)),
  coin: () => [0, 0.07, 0.14].forEach((d, i) => tone(660 + i * 330, 0.07, 'square', 0.1, 0, d)),
  launch: () => { noise(0.6, 0.12, 700); tone(90, 0.6, 'sawtooth', 0.06, 160); },
  click: () => tone(520, 0.04, 'square', 0.08),
  deny: () => tone(140, 0.15, 'square', 0.12),
  fanfare: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'square', 0.12, 0, i * 0.14)),
  alarm: () => [0, 0.3, 0.6].forEach((d) => tone(440, 0.22, 'sawtooth', 0.1, 220, d)),
};

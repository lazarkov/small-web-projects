/**
 * Time-machine effects: light streaks while time is moving, and an ambient
 * hum that rises with the travel. Both follow one "travel" level, 0 at rest
 * and 1 at full speed, eased so they swell and fade rather than snap.
 */

const prefersReducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class TravelFx {
  private target = 0;
  private level = 0;
  private readonly streaks: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sound = new Hum();
  private readonly particles = Array.from({ length: 140 }, () => this.spawn());

  constructor(host: HTMLElement) {
    this.streaks = document.createElement('canvas');
    this.streaks.className = 'warp';
    this.streaks.setAttribute('aria-hidden', 'true');
    host.append(this.streaks);
    this.ctx = this.streaks.getContext('2d')!;
    addEventListener('resize', () => this.resize());
    this.resize();
    requestAnimationFrame(() => this.frame());
  }

  /** 0 at rest, 1 while time is flying. */
  setTravel(level: number): void {
    this.target = level;
  }

  /** Sound is off until the user turns it on (and browsers require a click). */
  setSound(on: boolean): void {
    this.sound.setEnabled(on);
  }

  private spawn() {
    return { a: Math.random() * Math.PI * 2, r: Math.random() * 0.9 + 0.05, v: 0.4 + Math.random() };
  }

  private resize(): void {
    const dpr = Math.min(devicePixelRatio, 2);
    this.streaks.width = innerWidth * dpr;
    this.streaks.height = innerHeight * dpr;
  }

  private frame(): void {
    this.level += (this.target - this.level) * 0.06;
    this.sound.setLevel(this.level);
    const { ctx } = this;
    const { width: w, height: h } = this.streaks;
    ctx.clearRect(0, 0, w, h);
    if (!prefersReducedMotion && this.level > 0.01) {
      // Streaks fly outward from the centre, like stars at warp.
      const cx = w / 2;
      const cy = h / 2;
      const reach = Math.hypot(cx, cy);
      ctx.lineCap = 'round';
      for (const p of this.particles) {
        p.r += 0.006 * p.v * (0.4 + this.level);
        if (p.r > 1.05) Object.assign(p, this.spawn(), { r: 0.05 });
        const r0 = p.r * reach;
        const r1 = r0 + reach * 0.08 * this.level * p.v;
        const alpha = Math.min(1, p.r * 1.6) * 0.5 * this.level;
        ctx.strokeStyle = `rgba(255, 236, 220, ${alpha})`;
        ctx.lineWidth = 1 + p.v;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(p.a) * r0, cy + Math.sin(p.a) * r0);
        ctx.lineTo(cx + Math.cos(p.a) * r1, cy + Math.sin(p.a) * r1);
        ctx.stroke();
      }
    }
    requestAnimationFrame(() => this.frame());
  }
}

/**
 * A synthesised drone: two detuned low oscillators and filtered noise. No
 * audio files - the whole sound is generated, and only once sound is on.
 */
class Hum {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private enabled = false;

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (on && !this.ctx) this.build();
    if (this.ctx) {
      if (on) void this.ctx.resume();
      else void this.ctx.suspend();
    }
  }

  setLevel(level: number): void {
    if (!this.enabled || !this.ctx || !this.master || !this.filter) return;
    const now = this.ctx.currentTime;
    // A quiet bed at rest that swells while travelling.
    this.master.gain.setTargetAtTime(0.025 + 0.11 * level, now, 0.1);
    this.filter.frequency.setTargetAtTime(220 + 1400 * level, now, 0.1);
  }

  private build(): void {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    filter.Q.value = 2;
    filter.connect(master);
    master.connect(ctx.destination);

    for (const [freq, detune] of [[55, -6], [82.4, 5], [110, 3]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const g = ctx.createGain();
      g.gain.value = freq === 110 ? 0.12 : 0.3;
      osc.connect(g).connect(filter);
      osc.start();
    }

    // Soft noise for air.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const ng = ctx.createGain();
    ng.gain.value = 0.08;
    noise.connect(ng).connect(filter);
    noise.start();

    this.ctx = ctx;
    this.master = master;
    this.filter = filter;
  }
}

/**
 * Every sound is synthesised with WebAudio: no audio files to download. Arcade bleeps for actions,
 * a filtered sawtooth engine, a two-tone siren, and a small synthwave loop.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfx!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;
  private engine: { osc: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private siren: { osc: OscillatorNode; gain: GainNode } | null = null;
  /** Rain on the street: a looped hiss and patter, muffled indoors. */
  private rain: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private musicOn = true;
  /** Indoor ambience (see setIndoor) and its sequencer clock. */
  private amb = 0;
  private nextAmb = 0;
  private ambStep = 0;
  private nextBeat = 0;
  private beat = 0;
  muted = false;

  /** Must be called from a user gesture. */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.connect(this.master);
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(this.sfx);
    osc.start();
    this.engine = { osc, gain, filter };
    const so = ctx.createOscillator();
    so.type = 'square';
    const sg = ctx.createGain();
    sg.gain.value = 0;
    so.connect(sg).connect(this.sfx);
    so.start();
    this.siren = { osc: so, gain: sg };
    // Rain: two loops of the noise buffer, a bright hiss and a softer body, through one lowpass that
    // closes when you go indoors.
    const rg = ctx.createGain();
    rg.gain.value = 0;
    const rf = ctx.createBiquadFilter();
    rf.type = 'lowpass';
    rf.frequency.value = 9000;
    rf.connect(rg).connect(this.sfx);
    for (const [type, freq, vol] of [['highpass', 2200, 0.5], ['bandpass', 700, 0.9]] as const) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = vol;
      src.connect(f).connect(g).connect(rf);
      src.start(0, Math.random());
    }
    this.rain = { gain: rg, filter: rf };
    this.nextBeat = ctx.currentTime + 0.1;
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.value = this.muted ? 0 : 0.55;
  }
  toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    return this.musicOn;
  }

  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol = 0.3, delay = 0): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burst(dur: number, freq: number, vol = 0.4, q = 1, delay = 0, to?: number): void {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  punch(): void { this.burst(0.09, 900, 0.5); this.tone('square', 160, 60, 0.08, 0.2); }
  whoosh(): void { this.burst(0.12, 2500, 0.12, 0.5, 0, 600); }
  hurt(): void { this.tone('square', 420, 110, 0.18, 0.18); }
  shot(kind: number): void {
    // Desert Eagle: a heavy crack. AK: a raspy bark. M4: a tighter snap.
    if (kind === 4) { this.burst(0.2, 3600, 0.55, 1, 0, 300); this.tone('square', 520, 90, 0.12, 0.2); return; }
    if (kind === 7) { this.burst(0.1, 2600, 0.42, 1, 0, 300); this.tone('sawtooth', 600, 110, 0.08, 0.16); return; }
    if (kind === 8) { this.burst(0.07, 4600, 0.36, 1, 0, 500); this.tone('square', 1000, 160, 0.06, 0.13); return; }
    // Shotgun: a fat low boom. Sniper: a sharp crack with a ringing tail.
    if (kind === 5) { this.burst(0.28, 1400, 0.6, 1, 0, 120); this.tone('square', 220, 50, 0.16, 0.22); return; }
    if (kind === 6) { this.burst(0.18, 5200, 0.5, 1, 0, 700); this.tone('square', 1400, 200, 0.22, 0.14); return; }
    this.burst(kind === 3 ? 0.06 : 0.12, kind === 3 ? 4200 : 3000, 0.35, 1, 0, 400);
    this.tone('square', kind === 3 ? 900 : 700, 120, 0.07, 0.15);
  }
  explosion(): void { this.burst(1.2, 1600, 0.9, 1, 0, 80); this.tone('sawtooth', 90, 30, 0.9, 0.35); }
  crash(v: number): void { this.burst(0.25, 700 + v * 30, Math.min(0.6, 0.1 + v * 0.03)); }
  pickup(): void { [523, 659, 784, 1047].forEach((f, i) => this.tone('square', f, f, 0.07, 0.15, i * 0.06)); }
  jack(): void { this.tone('square', 300, 600, 0.12, 0.2); this.tone('square', 600, 900, 0.1, 0.18, 0.1); }
  horn(): void { this.tone('square', 392, 392, 0.25, 0.12); this.tone('square', 494, 494, 0.25, 0.1); }
  coin(): void { this.tone('square', 988, 988, 0.08, 0.2); this.tone('square', 1319, 1319, 0.4, 0.2, 0.08); }
  oneUp(): void { [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => this.tone('square', f, f, 0.09, 0.15, i * 0.08)); }
  wasted(): void { [392, 330, 262, 196].forEach((f, i) => this.tone('triangle', f, f * 0.98, 0.35, 0.3, i * 0.28)); }
  busted(): void { [523, 523, 392].forEach((f, i) => this.tone('square', f, f, 0.2, 0.18, i * 0.22)); }
  wanted(): void { this.tone('square', 880, 660, 0.15, 0.15); this.tone('square', 880, 660, 0.15, 0.15, 0.18); }
  /** One rotor blade pass (called about nine times a second while a helicopter is near). */
  rotor(vol: number): void { if (vol > 0.01) { this.burst(0.07, 320, vol, 2); this.tone('sine', 70, 45, 0.07, vol * 0.8); } }
  /** Tank cannon: a deep boom with a crack on top. */
  cannon(): void { this.burst(0.6, 1100, 0.8, 1, 0, 60); this.tone('sawtooth', 75, 28, 0.5, 0.35); this.burst(0.06, 5000, 0.3, 1); }
  /** Sirens of a different kind: the alarm when the army rolls in. */
  klaxon(): void { [0, 0.42, 0.84].forEach((d) => this.tone('sawtooth', 330, 220, 0.38, 0.16, d)); }

  /** Till: a buy went through. */
  kaching(): void { this.burst(0.05, 5000, 0.2, 1); this.tone('square', 1568, 1568, 0.08, 0.16, 0.04); this.tone('square', 2093, 2093, 0.3, 0.16, 0.12); }
  /** Menu cursor tick, and a refusal buzz. */
  tick(): void { this.tone('square', 1200, 1200, 0.03, 0.08); }
  denied(): void { this.tone('square', 160, 140, 0.22, 0.16); }

  /** Two-note door chime. */
  door(): void { this.tone('sine', 1319, 1319, 0.35, 0.12); this.tone('sine', 1047, 1047, 0.5, 0.12, 0.18); }
  /** Two claps at the shrine, and the coin dropping in. */
  clap(): void { this.tone('triangle', 2093, 1568, 0.15, 0.1); this.burst(0.06, 2600, 0.5, 1, 0.35); this.burst(0.06, 2600, 0.5, 1, 0.7); }

  /**
   * Ambience while indoors: 0 none (street), 1 game center bleeps, 2 karaoke through the walls,
   * 3 station chimes, 4 shop muzak, 5 hush. The street synthwave is turned down inside.
   */
  indoor(kind: number): void {
    this.amb = kind;
    this.ambStep = 0;
    if (this.ctx) { this.nextAmb = this.ctx.currentTime + 0.3; this.musicGain.gain.setTargetAtTime(kind === 0 ? 0.16 : kind === 5 ? 0 : 0.035, this.ctx.currentTime, 0.3); }
  }

  private ambience(): void {
    const c = this.ctx!;
    if (!this.amb || this.muted) return;
    const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);
    while (this.nextAmb < c.currentTime + 0.2) {
      const d = Math.max(0, this.nextAmb - c.currentTime);
      const s = this.ambStep++;
      switch (this.amb) {
        case 1: {
          // A hall full of cabinets: random square bleeps, coin drops, the odd explosion.
          const f = 300 + Math.random() * 1500;
          this.tone(Math.random() < 0.5 ? 'square' : 'triangle', f, f * (0.5 + Math.random()), 0.06 + Math.random() * 0.1, 0.035, d);
          if (Math.random() < 0.06) this.burst(0.3, 900, 0.06, 1, d, 120);
          this.nextAmb += 0.06 + Math.random() * 0.12;
          break;
        }
        case 2: {
          // Someone's power ballad through the wall: muffled melody over a slow bass.
          const mel = [64, 67, 69, 67, 64, 62, 60, 62, 64, 64, 67, 72, 71, 69, 67, 69];
          const ch = [45, 41, 43, 40];
          this.note('triangle', midi(mel[s % 16]), 0.38, 0.05, d, this.sfx);
          if (s % 4 === 0) this.note('sine', midi(ch[Math.floor(s / 4) % 4]), 1.4, 0.08, d, this.sfx);
          this.nextAmb += 0.4;
          break;
        }
        case 3: {
          // Departure melody every few bars, then station hum.
          const mel = [76, 79, 84, 83, 79, 81, 76, 0];
          const k = s % 40;
          if (k < 8 && mel[k]) this.note('sine', midi(mel[k]), 0.22, 0.06, d, this.sfx);
          if (k === 20) { this.tone('sine', 988, 988, 0.4, 0.06, d); this.tone('sine', 784, 784, 0.6, 0.06, d + 0.35); }
          this.nextAmb += 0.2;
          break;
        }
        case 4: {
          // Soft shop muzak: electric piano chords.
          const prog = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]];
          const chord = prog[Math.floor(s / 8) % 4];
          this.note('sine', midi(chord[s % 4] + (s % 8 >= 4 ? 12 : 0)), 0.5, 0.035, d, this.sfx);
          this.nextAmb += 0.27;
          break;
        }
        default: this.nextAmb += 1;
      }
    }
  }

  /** Rain level (0..1) and whether we hear it through walls. */
  weather(level: number, inside: boolean): void {
    const c = this.ctx;
    if (!c || !this.rain) return;
    this.rain.gain.gain.setTargetAtTime(level * (inside ? 0.05 : 0.11), c.currentTime, 0.4);
    this.rain.filter.frequency.setTargetAtTime(inside ? 500 : 9000, c.currentTime, 0.3);
  }

  /** Thunder after a lightning flash: a crack if it is close, then a long low rumble. */
  thunder(close: boolean): void {
    const d = close ? 0.05 : 0.6 + Math.random() * 1.4;
    if (close) this.burst(0.35, 3000, 0.35, 1, d, 400);
    this.burst(3.2, 380, close ? 0.7 : 0.45, 1, d + 0.1, 60);
    this.burst(2.4, 160, 0.5, 2, d + 0.5, 40);
  }

  /** Per-frame: engine pitch, siren on or off, and the music sequencer. */
  update(engineSpeed: number | null, siren: boolean, playing: boolean): void {
    const c = this.ctx;
    if (!c || !this.engine || !this.siren) return;
    const t = c.currentTime;
    if (engineSpeed === null) this.engine.gain.gain.setTargetAtTime(0, t, 0.08);
    else {
      this.engine.gain.gain.setTargetAtTime(0.09, t, 0.08);
      this.engine.osc.frequency.setTargetAtTime(45 + Math.abs(engineSpeed) * 4.5, t, 0.05);
      this.engine.filter.frequency.setTargetAtTime(300 + Math.abs(engineSpeed) * 40, t, 0.05);
    }
    this.siren.gain.gain.setTargetAtTime(siren ? 0.035 : 0, t, 0.1);
    if (siren) this.siren.osc.frequency.setValueAtTime(Math.floor(t * 2.5) % 2 ? 960 : 720, t);
    this.music(playing);
    this.ambience();
  }

  private music(playing: boolean): void {
    const c = this.ctx!;
    if (!this.musicOn || this.muted) { this.nextBeat = c.currentTime + 0.1; return; }
    // A minor synthwave: bass on eighths, arpeggio on sixteenths, 112 bpm.
    const step = 60 / 112 / 4;
    const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]];
    while (this.nextBeat < c.currentTime + 0.2) {
      const b = this.beat;
      const chord = chords[Math.floor(b / 32) % 4];
      const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);
      const t0 = this.nextBeat - c.currentTime;
      if (b % 2 === 0) this.note('triangle', midi(chord[0] - 24 + (b % 8 === 6 ? 12 : 0)), step * 1.8, 0.5, t0);
      if (playing || b % 2 === 0) this.note('square', midi(chord[b % 4] + 12 + (b % 16 >= 8 ? 12 : 0)), step * 0.9, 0.12, t0);
      if (b % 8 === 4) this.hat(t0, 0.15);
      if (b % 4 === 2) this.hat(t0, 0.06);
      this.beat++;
      this.nextBeat += step;
    }
  }

  private note(type: OscillatorType, f: number, dur: number, vol: number, delay: number, dest?: AudioNode): void {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, delay);
    const o = c.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(dest ?? this.musicGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hat(delay: number, vol: number): void {
    const c = this.ctx!;
    const t = c.currentTime + Math.max(0, delay);
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    s.connect(f).connect(g).connect(this.musicGain);
    s.start(t, Math.random() * 0.5);
    s.stop(t + 0.06);
  }
}

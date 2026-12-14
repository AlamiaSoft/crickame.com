export interface SynthTrack {
  id: string;
  name: string;
  bpm: number;
  chords: number[][];
  bass: number[];
  lead: (number | null)[];
  padType: OscillatorType;
  leadType: OscillatorType;
}

export const TRACK_PLAYLIST: SynthTrack[] = [
  {
    id: 'aqua-lounge',
    name: 'Aqua Lounge',
    bpm: 84,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ],
    bass: [130.81, 110.0, 87.31, 98.0],
    lead: [523.25, null, 659.25, 587.33, 523.25, null, 392.0, null],
    padType: 'sine',
    leadType: 'triangle',
  },
  {
    id: 'coral-drift',
    name: 'Coral Drift',
    bpm: 92,
    chords: [
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 293.66, 349.23], // G7
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
    ],
    bass: [146.83, 98.0, 130.81, 110.0],
    lead: [587.33, 659.25, null, 523.25, 440.0, null, 523.25, null],
    padType: 'triangle',
    leadType: 'sine',
  },
  {
    id: 'neon-lagoon',
    name: 'Neon Lagoon',
    bpm: 100,
    chords: [
      [246.94, 293.66, 369.99, 440.0], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [293.66, 369.99, 440.0, 554.37], // Dmaj7
      [220.0, 277.18, 329.63, 415.3],  // Amaj7
    ],
    bass: [123.47, 98.0, 146.83, 110.0],
    lead: [587.33, null, 659.25, 739.99, 659.25, null, 554.37, null],
    padType: 'sine',
    leadType: 'sine',
  },
];

export type WaterSfxName =
  | 'jet'
  | 'bloop'
  | 'bumper'
  | 'swish'
  | 'pocket'
  | 'switch'
  | 'flap'
  | 'slosh'
  | 'star'
  | 'jelly'
  | 'hazard'
  | 'tick'
  | 'gameOver'
  | 'levelWin';

export class WaterAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private stepTimer: number | null = null;
  private stepIndex = 0;
  private lastJetSfxTime = 0;

  public musicOn = true;
  public sfxOn = true;
  public trackId: string = TRACK_PLAYLIST[0].id;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicOn ? 0.13 : 0;
        this.sfxGain.gain.value = this.sfxOn ? 0.36 : 0;
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.musicOn && this.stepTimer === null) {
        this.startLoop();
      }
    } catch {
      // Gracefully continue without audio if blocked by browser sandbox
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public getCurrentTrack(): SynthTrack {
    return TRACK_PLAYLIST.find((t) => t.id === this.trackId) || TRACK_PLAYLIST[0];
  }

  public setMusicOn(on: boolean): void {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.13 : 0, this.ctx.currentTime, 0.08);
    }
    if (on) {
      this.unlock();
      if (this.stepTimer === null) this.startLoop();
    } else {
      this.stopLoop();
    }
  }

  public setSfxOn(on: boolean): void {
    this.sfxOn = on;
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(on ? 0.36 : 0, this.ctx.currentTime, 0.04);
    }
  }

  public setTrack(trackId: string): void {
    this.trackId = trackId;
    this.stepIndex = 0;
    if (this.musicOn) {
      this.stopLoop();
      this.startLoop();
    }
  }

  private startLoop(): void {
    if (this.stepTimer !== null) return;
    const track = this.getCurrentTrack();
    const eighthMs = (60 / track.bpm / 2) * 1000;
    this.stepTimer = window.setInterval(() => {
      if (!this.musicOn || !this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      this.scheduleStep(track, this.stepIndex);
      this.stepIndex = (this.stepIndex + 1) % 32;
    }, eighthMs);
  }

  private stopLoop(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
  }

  private scheduleStep(track: SynthTrack, step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const bar = Math.floor(step / 8) % track.chords.length;
    const beatInBar = step % 8;

    if (beatInBar === 0) {
      const chord = track.chords[bar];
      chord.forEach((freq) => {
        if (!this.ctx || !this.musicGain) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = track.padType;
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.95);
      });

      const bass = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bass.type = 'sine';
      bass.frequency.setValueAtTime(track.bass[bar], now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.24, now + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      bass.connect(bg);
      bg.connect(this.musicGain);
      bass.start(now);
      bass.stop(now + 1.25);
    }

    const note = track.lead[beatInBar];
    if (note) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = track.leadType;
      osc.frequency.setValueAtTime(note, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  public playSfx(name: WaterSfxName, pitchStep = 0): void {
    if (!this.sfxOn || !this.ctx || !this.sfxGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (name === 'jet') {
      if (now - this.lastJetSfxTime < 0.075) return;
      this.lastJetSfxTime = now;
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(420 + Math.random() * 140, now);
        filter.frequency.exponentialRampToValueAtTime(980, now + 0.14);
        filter.Q.value = 2.4;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.17);
      }
      // Subtle rubber plunger thump
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.09);
      og.gain.setValueAtTime(0.22, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(og);
      og.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.11);
      return;
    }

    if (name === 'bloop') {
      const base = 360 + Math.min(8, pitchStep) * 42;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.9, now + 0.12);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.32, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.16);
      return;
    }

    if (name === 'bumper') {
      const f = 520 + Math.min(10, pitchStep) * 45;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, now + 0.07);
      g.gain.setValueAtTime(0.34, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.17);
      return;
    }

    if (name === 'swish' || name === 'pocket') {
      const notes = name === 'swish' ? [523.25, 659.25, 880] : [440, 587.33, 783.99];
      notes.forEach((n, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.055;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }

    if (name === 'switch') {
      [330, 493.88, 659.25, 987.77].forEach((n, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.05;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.26);
      });
      return;
    }

    if (name === 'flap') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
      return;
    }

    if (name === 'slosh') {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750, now);
        filter.frequency.exponentialRampToValueAtTime(220, now + 0.28);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.32, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now);
        src.stop(now + 0.32);
      }
      return;
    }

    if (name === 'star') {
      const f = 784 + Math.min(6, pitchStep) * 60;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.4, now + 0.14);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.2);
      return;
    }

    if (name === 'jelly') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.22);
      return;
    }

    if (name === 'hazard') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(78, now + 0.22);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.27);
      return;
    }

    if (name === 'tick') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.07);
      return;
    }

    if (name === 'gameOver') {
      [392.0, 349.23, 293.66, 220.0].forEach((n, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.11;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.3);
      });
      return;
    }

    if (name === 'levelWin') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((n, idx) => {
        if (!this.ctx || !this.sfxGain) return;
        const t = now + idx * 0.085;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(n, t);
        g.gain.setValueAtTime(0.26, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    }
  }

  public destroy(): void {
    this.stopLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

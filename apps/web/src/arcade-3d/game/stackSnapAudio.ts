import { BlockMaterial } from './stackSnapTypes';

const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

class StackSnapAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(ctx.destination);
    }
    if (!this.recordDest && typeof ctx.createMediaStreamDestination === 'function') {
      this.recordDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }
    return this.masterGain;
  }

  /** Expose live audio stream for synchronized 60fps canvas + audio clip recording */
  public getAudioStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.getOutput(ctx);
    return this.recordDest ? this.recordDest.stream : null;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /** Crisp tablecloth-whip transient + ascending harmonic snap scaled by combo & material */
  public playSnapWhip(combo: number, material: BlockMaterial): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    // 1. Short filtered air-whip noise burst
    const bufLen = Math.floor(ctx.sampleRate * 0.075);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      const env = Math.pow(1 - i / bufLen, 1.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(material === 'ICE' ? 3200 : 1400, now);
    filter.frequency.exponentialRampToValueAtTime(material === 'ICE' ? 6200 : 3800, now + 0.065);
    filter.Q.value = 1.6;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);

    // 2. Ascending tonal snap pop
    const noteHz = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo % PENTATONIC_HZ.length))];
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = material === 'ICE' ? 'sine' : material === 'GOLD' ? 'triangle' : 'triangle';
    const pitchMult = material === 'ICE' ? 1.5 : material === 'GOLD' ? 1.25 : 1.0;
    osc.frequency.setValueAtTime(noteHz * pitchMult * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(noteHz * pitchMult * 1.04, now + 0.045);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.23);

    // Extra bell shimmer for Gold or Ice
    if (material === 'GOLD' || material === 'ICE') {
      const over = ctx.createOscillator();
      const og = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(noteHz * (material === 'GOLD' ? 2.5 : 3.0), now);
      og.gain.setValueAtTime(0.09, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      over.connect(og);
      og.connect(out);
      over.start(now);
      over.stop(now + 0.35);
    }
  }

  /** Heavy architectural thud when the upper tower drops cleanly onto the next floor */
  public playFloorDrop(weight = 1): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startHz = 135 - Math.min(35, weight * 6);
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Resonant sci-fi pulse when a Magnet stabilizer block re-centers the tower */
  public playMagnetStabilize(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    [330, 495, 660].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz * 0.85, now + i * 0.025);
      osc.frequency.exponentialRampToValueAtTime(hz, now + i * 0.025 + 0.18);
      gain.gain.setValueAtTime(0.09, now + i * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.025 + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.025);
      osc.stop(now + i * 0.025 + 0.3);
    });
  }

  /** Subtle double heartbeat thump during slow-mo lean danger */
  public playClutchHeartbeat(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    [0, 0.13].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 78 : 66, now + offset);
      osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.11);
      g.gain.setValueAtTime(idx === 0 ? 0.2 : 0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
      osc.connect(g);
      g.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.13);
    });
  }

  /** Exhilarating upward chord when saving the tower from the brink of collapse */
  public playClutchSave(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    [523.25, 659.25, 783.99, 1046.5, 1174.66].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.032;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  /** Satisfying tumbling block clatter + crown ring on tower collapse */
  public playCollapseClatter(intensity = 1): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    const hits = Math.min(6, Math.max(2, Math.round(3 + intensity * 2)));
    for (let i = 0; i < hits; i++) {
      const t = now + i * 0.055 + Math.random() * 0.02;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === hits - 1 ? 'sine' : 'triangle';
      const base = i === hits - 1 ? 820 : 160 + Math.random() * 210;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 0.6, t + 0.12);
      g.gain.setValueAtTime(0.14 * Math.min(1.2, intensity), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  /** Regal golden crown landing fanfare */
  public playVictoryFanfare(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutput(ctx);
    const now = ctx.currentTime;

    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + (i === notes.length - 1 ? 0.8 : 0.36));
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.85);
    });
  }
}

export const stackSnapAudio = new StackSnapAudioEngine();

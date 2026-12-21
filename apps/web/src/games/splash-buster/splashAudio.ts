import { soundEngine } from '../arcade-pack/soundEngine';

/**
 * Procedural ASMR-inspired Web Audio impact & destruction synthesizer
 * for Splash Buster (glass shatter, wood knock, ice crack, duck squeak, TNT boom).
 */
class SplashAudio {
  private ctx: AudioContext | null = null;
  private lastImpactAt = 0;

  private getContext(): AudioContext | null {
    if (soundEngine.settings.muted || soundEngine.settings.sfxVolume <= 0.01) {
      return null;
    }
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private vol(mult = 1): number {
    return Math.min(0.6, soundEngine.settings.sfxVolume * 0.45 * mult);
  }

  public unlock() {
    this.getContext();
  }

  public playCannonFire(power: number, isBomb: boolean) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low cannon thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isBomb ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isBomb ? 155 : 130 + power * 45, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);

    gain.gain.setValueAtTime(this.vol(1.0), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);

    // Muzzle blast puff
    this.playFilteredNoise(ctx, now, 0.14, 950, 'bandpass', this.vol(0.75));
  }

  public playWoodKnock(intensity: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastImpactAt < 0.04) return;
    this.lastImpactAt = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const pitch = 210 + Math.random() * 140;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.08);

    const g = this.vol(Math.min(1, 0.35 + intensity * 0.65));
    gain.gain.setValueAtTime(g, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playStoneThud(intensity: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastImpactAt < 0.045) return;
    this.lastImpactAt = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + Math.random() * 35, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.12);

    gain.gain.setValueAtTime(this.vol(Math.min(1, 0.4 + intensity * 0.6)), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playGlassShatter() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Shimmering crystal chimes (ASMR tinkle)
    const freqs = [1850, 2420, 3180, 4120, 5100];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.016 + Math.random() * 0.01;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * (0.94 + Math.random() * 0.14), t);
      gain.gain.setValueAtTime(this.vol(0.32), t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.14 + Math.random() * 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });

    this.playFilteredNoise(ctx, now, 0.12, 5200, 'highpass', this.vol(0.42));
  }

  public playIceCrack() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs = [1320, 2150, 3450];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.012;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.09);
      gain.gain.setValueAtTime(this.vol(0.35), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });
    this.playFilteredNoise(ctx, now, 0.09, 3600, 'bandpass', this.vol(0.4));
  }

  public playFruitSplash() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.07);
    gain.gain.setValueAtTime(this.vol(0.55), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    this.playFilteredNoise(ctx, now + 0.02, 0.1, 1800, 'bandpass', this.vol(0.38));
  }

  public playDuckSqueak() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Cheerful rubber ducky squeak + splash pop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.16);

    gain.gain.setValueAtTime(this.vol(0.75), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTntBoom() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.42);

    gain.gain.setValueAtTime(this.vol(1.2), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);

    this.playFilteredNoise(ctx, now, 0.36, 420, 'lowpass', this.vol(0.95));
  }

  public playVictoryFanfare() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.095;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(this.vol(0.55), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    freq: number,
    filterType: BiquadFilterType,
    peakGain: number
  ) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }
}

export const splashAudio = new SplashAudio();

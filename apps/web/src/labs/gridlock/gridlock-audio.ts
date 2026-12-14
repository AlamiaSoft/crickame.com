import { adultSound } from '@crickiq/game-engine';

const PENTATONIC_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25] as const;

class HellfireLabSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtor) {
        this.ctx = new AudioCtor();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.85;
        this.masterGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  public isMuted(): boolean {
    return adultSound.isMuted();
  }

  public setMuted(muted: boolean): void {
    adultSound.setMuted(muted);
  }

  private getOutput(): AudioNode {
    return this.masterGain ?? this.ctx!.destination;
  }

  public playGridLockStep(pathLength: number): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const idx = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, (pathLength - 1) % PENTATONIC_FREQS.length));
    const baseFreq = PENTATONIC_FREQS[idx] ?? 440;
    const freq = baseFreq * (pathLength > 10 ? 1.25 : 1);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playGridLockBacktrack(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playGridLockCheckpoint(checkpointIndex: number): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const base = 440 * Math.pow(1.06, Math.min(8, Math.max(0, checkpointIndex - 1)));
    [base, base * 1.25, base * 1.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.032;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playGridLockBlocked(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(102, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playGridLockHint(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGridLockStall(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [330, 261.63].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.07, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  public playGridLockWin(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  public playHellfireRev(boosted = false): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    sub.type = 'triangle';
    const startFreq = boosted ? 78 : 58;
    const peakFreq = boosted ? 172 : 118;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.15, now + 0.28);

    sub.frequency.setValueAtTime(startFreq * 0.5, now);
    sub.frequency.exponentialRampToValueAtTime(peakFreq * 0.5, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(boosted ? 680 : 420, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(boosted ? 0.14 : 0.1, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.31);
    sub.stop(now + 0.31);
  }

  public playHellfireChain(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1280, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.12);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, now);
    filter.Q.setValueAtTime(1.8, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.14);

    const clink = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    clink.type = 'triangle';
    clink.frequency.setValueAtTime(2150, now + 0.02);
    clink.frequency.exponentialRampToValueAtTime(1420, now + 0.09);
    cGain.gain.setValueAtTime(0.001, now + 0.02);
    cGain.gain.linearRampToValueAtTime(0.055, now + 0.026);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    clink.connect(cGain);
    cGain.connect(this.getOutput());
    clink.start(now + 0.02);
    clink.stop(now + 0.11);
  }

  public playHellfireSmash(isGlass = false): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGlass ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(isGlass ? 1560 : 260, now);
    osc.frequency.exponentialRampToValueAtTime(isGlass ? 620 : 68, now + (isGlass ? 0.12 : 0.16));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isGlass ? 0.1 : 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGlass ? 0.14 : 0.18));
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playHellfireStunt(combo = 1): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const idx = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, combo - 1));
    const base = PENTATONIC_FREQS[idx] ?? 440;
    [base, base * 1.25, base * 1.5].forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + i * 0.036;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  public playHellfirePenance(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const bass = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(140, now);
    bass.frequency.exponentialRampToValueAtTime(42, now + 0.42);
    bGain.gain.setValueAtTime(0.001, now);
    bGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    bass.connect(bGain);
    bGain.connect(this.getOutput());
    bass.start(now);
    bass.stop(now + 0.48);

    [293.66, 440, 587.33, 880].forEach((freq, i) => {
      if (!this.ctx) return;
      const start = now + 0.08 + i * 0.035;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public playHellfireCrash(): void {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.36);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.4);
  }
}

export const soundEngine = new HellfireLabSoundEngine();

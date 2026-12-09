import {
  AUDIO_SETTINGS_EVENT,
  createEarSafeMasterBus,
  getMasterVolume,
  type EarSafeMasterBus,
} from '@crickiq/game-engine';

const PENTATONIC_FREQS = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
const PLATFORM_MUTE_STORAGE_KEY = 'gpad_sound_muted';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterBus: EarSafeMasterBus | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(PLATFORM_MUTE_STORAGE_KEY) === 'true';
      } catch {
        this.muted = false;
      }

      window.addEventListener(AUDIO_SETTINGS_EVENT, (ev: Event) => {
        const detail = (ev as CustomEvent<{ audience?: string; muted?: boolean }>).detail;
        if (detail && typeof detail.muted === 'boolean' && detail.audience !== 'kids') {
          this.muted = detail.muted;
        } else {
          try {
            const rawMute = localStorage.getItem(PLATFORM_MUTE_STORAGE_KEY);
            if (rawMute !== null) {
              this.muted = rawMute === 'true';
            }
          } catch {
            /* ignore */
          }
        }
        this.syncBusGain();
      });
    }
  }

  private syncBusGain(): void {
    if (this.masterBus) {
      this.masterBus.setGain(this.muted ? 0 : getMasterVolume());
    }
  }

  private getOutput(): AudioNode {
    if (this.masterBus) return this.masterBus.input;
    return this.ctx!.destination;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(PLATFORM_MUTE_STORAGE_KEY, String(muted));
      } catch {
        /* ignore */
      }
      window.dispatchEvent(
        new CustomEvent(AUDIO_SETTINGS_EVENT, { detail: { audience: 'adult', muted } })
      );
    }
    this.syncBusGain();
  }

  isMuted(): boolean {
    return this.muted || getMasterVolume() <= 0.001;
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.masterBus = createEarSafeMasterBus(this.ctx, this.muted ? 0 : getMasterVolume());
      }
    }
    this.syncBusGain();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  playLaunch(boosted = false) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = boosted ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(boosted ? 320 : 240, now);
    osc.frequency.exponentialRampToValueAtTime(boosted ? 680 : 440, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(boosted ? 0.14 : 0.1, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playSnap(perfect: boolean, streak: number) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const noteIndex = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, streak - 1));
    const baseFreq = PENTATONIC_FREQS[noteIndex];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = perfect ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(perfect ? 0.16 : 0.11, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.28 : 0.18));

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.3);

    if (perfect) {
      const harmonic = this.ctx.createOscillator();
      const hGain = this.ctx.createGain();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(baseFreq * 1.5, now + 0.03);
      hGain.gain.setValueAtTime(0.001, now + 0.03);
      hGain.gain.linearRampToValueAtTime(0.09, now + 0.05);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      harmonic.connect(hGain);
      hGain.connect(this.getOutput());
      harmonic.start(now + 0.03);
      harmonic.stop(now + 0.36);
    }
  }

  playGraze() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.18);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playTick() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(860, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playCrash() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.35);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.35);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playHordeShot() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playHordePop(isBoss = false) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isBoss ? 220 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(isBoss ? 70 : 160, now + (isBoss ? 0.25 : 0.08));
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isBoss ? 0.16 : 0.065, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isBoss ? 0.26 : 0.085));
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + (isBoss ? 0.28 : 0.09));
  }

  playHordePickup() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playHordeLevelUp() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.22);
    });
  }

  playHordeDamage() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playDuelWin() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.06;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.1, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  playSignalRotate() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.035);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playSignalReceiverLit() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playSignalSolved() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  playStackSlice(floor: number) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const base = 180 + Math.min(260, floor * 6);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.65, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playStackPerfect(streak: number) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const noteIndex = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, streak - 1));
    const freq = PENTATONIC_FREQS[noteIndex];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playStackCrush() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [261.63, 392.0, 523.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.035;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  playMergeDrop() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.06);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playMergeFuse(tier: number, chain: number) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const noteIndex = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, tier + chain - 1));
    const freq = PENTATONIC_FREQS[noteIndex];

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playSliceSwipe(blade: 'chef' | 'katana' | 'laser' | 'wheel' = 'chef') {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';

    if (blade === 'laser') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.12);
      filter.frequency.setValueAtTime(1900, now);
    } else if (blade === 'katana') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1420, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.095);
      filter.frequency.setValueAtTime(2400, now);
    } else if (blade === 'wheel') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
      filter.frequency.setValueAtTime(1100, now);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(860, now);
      osc.frequency.exponentialRampToValueAtTime(290, now + 0.085);
      filter.frequency.setValueAtTime(1600, now);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSliceResult(grade: 'perfect' | 'sharp' | 'close' | 'miss', streak: number) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    if (grade === 'miss') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.22);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(now);
      osc.stop(now + 0.25);
      return;
    }

    const noteIdx = Math.min(PENTATONIC_FREQS.length - 1, Math.max(0, streak - 1));
    const base = PENTATONIC_FREQS[noteIdx];
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = grade === 'perfect' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(base, now);
    if (grade === 'perfect') {
      osc.frequency.setValueAtTime(base * 1.25, now + 0.07);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(grade === 'perfect' ? 0.16 : 0.1, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (grade === 'perfect' ? 0.34 : 0.19));

    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playFlipGravity(goingUp: boolean) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(goingUp ? 280 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(goingUp ? 620 : 210, now + 0.085);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playFlipCoin() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1174.66, now + 0.04);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playGolfPutt(powerRatio = 0.6) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 + powerRatio * 140, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08 + powerRatio * 0.08, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playGolfBounce() {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.getOutput());
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playGolfSink(isAce: boolean) {
    if (this.isMuted()) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = isAce ? [523.25, 659.25, 783.99, 1046.5] : [440, 587.33, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const start = now + idx * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain);
      gain.connect(this.getOutput());
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }
}

export const soundEngine = new SoundEngine();

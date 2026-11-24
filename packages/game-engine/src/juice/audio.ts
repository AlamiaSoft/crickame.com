/**
 * Centralized Procedural Web Audio Synthesizer
 * Zero external audio assets, zero network latency, 100% synthesized.
 * Supports dual audience profiles: 'adult' (sleek, elegant, acoustic) and 'kids' (cheerful, bouncy, bright).
 */

export type JuiceAudience = 'adult' | 'kids';

export interface SoundEngineOptions {
  audience?: JuiceAudience;
  volume?: number;
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private audience: JuiceAudience;
  private volume: number;
  private muted: boolean = false;
  private storageKey: string;

  // Pentatonic scales (C4 to E5)
  private readonly PENTATONIC_FREQS = [
    261.63, // C4
    293.66, // D4
    329.63, // E4
    392.00, // G4
    440.00, // A4
    523.25, // C5
    587.33, // D5
    659.25, // E5
  ];

  constructor(options: SoundEngineOptions = {}) {
    this.audience = options.audience || 'adult';
    this.volume = options.volume ?? 0.8;
    this.storageKey = this.audience === 'kids' ? 'gpad_kids_sound_muted' : 'gpad_sound_muted';

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(this.storageKey);
        if (stored !== null) {
          this.muted = stored === 'true';
        }
      } catch {
        /* LocalStorage safe fallback */
      }
    }
  }

  private initCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getAudience(): JuiceAudience {
    return this.audience;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(this.storageKey, String(muted));
      } catch {}
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setAudience(audience: JuiceAudience): void {
    this.audience = audience;
    this.storageKey = audience === 'kids' ? 'gpad_kids_sound_muted' : 'gpad_sound_muted';
  }

  /**
   * Ascending pentatonic step note.
   * As path length or streak grows, pitch scales up intuitively.
   */
  public playStep(stepIndex: number = 0): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const freq = this.PENTATONIC_FREQS[Math.min(stepIndex, this.PENTATONIC_FREQS.length - 1)] ?? 261.63;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (this.audience === 'kids') {
        // Bright playful marimba plink
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * 1.5, now);
        osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);

        gain.gain.setValueAtTime(0.18 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.13);
      } else {
        // Sleek glassy acoustic chime
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.12 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    } catch {}
  }

  /**
   * Checkpoint reached chime.
   */
  public playCheckpoint(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      if (this.audience === 'kids') {
        // Playful star bell
        [659.25, 987.77].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + idx * 0.04);
          gain.gain.setValueAtTime(0.2 * this.volume, now + idx * 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.22);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.04);
          osc.stop(now + idx * 0.04 + 0.23);
        });
      } else {
        // Elegant dual-harmonic bell
        [523.25, 783.99].forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + idx * 0.03);
          gain.gain.setValueAtTime(0.15 * this.volume, now + idx * 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.03 + 0.28);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.03);
          osc.stop(now + idx * 0.03 + 0.29);
        });
      }
    } catch {}
  }

  /**
   * Affirmative match chord / card match.
   */
  public playMatch(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const chord = this.audience === 'kids'
        ? [523.25, 659.25, 783.99, 1046.5] // C Major with high C
        : [392.00, 523.25, 659.25]; // Warm C Major triad

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audience === 'kids' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.04);

        gain.gain.setValueAtTime(0.14 * this.volume, now + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.04);
        osc.stop(now + idx * 0.04 + 0.25);
      });
    } catch {}
  }

  /**
   * Soft mismatch / invalid move feedback.
   */
  public playMismatch(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (this.audience === 'kids') {
        // Whimsical gentle boing/wobble
        osc.type = 'sine';
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.linearRampToValueAtTime(180, now + 0.15);

        gain.gain.setValueAtTime(0.15 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      } else {
        // Sleek subtle low thud
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(170, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);

        gain.gain.setValueAtTime(0.12 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {}
  }

  /**
   * Star collection twinkle (Kids zone).
   */
  public playStar(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      [880, 1174.66, 1760].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.035);

        gain.gain.setValueAtTime(0.15 * this.volume, now + idx * 0.035);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.035 + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.035);
        osc.stop(now + idx * 0.035 + 0.19);
      });
    } catch {}
  }

  /**
   * Alias for star collection twinkle.
   */
  public playTwinkle(): void {
    this.playStar();
  }

  /**
   * Playful pop sound for taps, card flips, and mascot waves.
   */
  public playPop(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (this.audience === 'kids') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.07);

        gain.gain.setValueAtTime(0.22 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(660, now + 0.05);

        gain.gain.setValueAtTime(0.12 * this.volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch {}
  }


  /**
   * Celebration / Victory fanfare.
   */
  public playVictory(): void {
    const ctx = this.initCtx();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const notes = this.audience === 'kids'
        ? [392.00, 523.25, 659.25, 783.99, 1046.50, 1318.51] // G4, C5, E5, G5, C6, E6
        : [261.63, 329.63, 392.00, 523.25, 659.25, 783.99]; // C4, E4, G4, C5, E5, G5

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = this.audience === 'kids' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);

        gain.gain.setValueAtTime(0.18 * this.volume, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.42);
      });
    } catch {}
  }
}

// Singleton instances for zero-setup convenience across apps
export const adultSound = new SoundEngine({ audience: 'adult' });
export const kidsSound = new SoundEngine({ audience: 'kids' });

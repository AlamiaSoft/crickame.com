import { createBrowserAudioContext } from '../../juice/drums';

/**
 * Pure Web Audio synthesizer for Melody Bubbles:
 * - Warm marimba/bell-like melody note playback
 * - Harmonic chime shimmer on Perfect hits (Adult Harmonic Drift)
 * - Soft ambient pad triggered when combo > 10
 */
export class MelodyBubblesAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private padOsc1: OscillatorNode | null = null;
  private padOsc2: OscillatorNode | null = null;
  private padGain: GainNode | null = null;

  private volume = 0.7;
  private muted = false;
  private padActive = false;

  constructor(existingContext?: AudioContext | null) {
    if (existingContext) {
      this.attachContext(existingContext);
    }
  }

  public attachContext(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(ctx.destination);
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const created = createBrowserAudioContext();
      if (created) {
        this.attachContext(created);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.7));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playMelodyNote(freq: number, durationSec = 0.5, shimmer = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted || freq <= 0) return;

    const now = ctx.currentTime;
    const dur = Math.max(0.25, Math.min(1.4, durationSec));

    // Primary glassy bell/marimba tone
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    overtoneGain.gain.setValueAtTime(0.08, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.45);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + dur + 0.03);
    overtone.stop(now + dur + 0.03);

    if (shimmer) {
      this.playHarmonicShimmer(freq, now);
    }
  }

  private playHarmonicShimmer(baseFreq: number, startTime: number): void {
    if (!this.ctx || !this.masterGain) return;
    const ratios = [1.5, 2, 3];
    ratios.forEach((ratio, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = startTime + idx * 0.03;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public setAmbientPadActive(active: boolean, rootFreq = 261.63): void {
    if (this.padActive === active) return;
    this.padActive = active;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    if (active) {
      this.stopAmbientPadNodes();
      this.padGain = ctx.createGain();
      this.padGain.gain.setValueAtTime(0.0001, now);
      this.padGain.gain.linearRampToValueAtTime(0.06, now + 0.8);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);

      this.padOsc1 = ctx.createOscillator();
      this.padOsc1.type = 'sine';
      this.padOsc1.frequency.setValueAtTime(rootFreq * 0.5, now);

      this.padOsc2 = ctx.createOscillator();
      this.padOsc2.type = 'triangle';
      this.padOsc2.frequency.setValueAtTime(rootFreq * 0.75, now); // Fifth harmony

      this.padOsc1.connect(filter);
      this.padOsc2.connect(filter);
      filter.connect(this.padGain);
      this.padGain.connect(this.masterGain);

      this.padOsc1.start(now);
      this.padOsc2.start(now);
    } else {
      this.stopAmbientPadNodes();
    }
  }

  private stopAmbientPadNodes(): void {
    const ctx = this.ctx;
    if (this.padGain && ctx) {
      try {
        const now = ctx.currentTime;
        this.padGain.gain.cancelScheduledValues(now);
        this.padGain.gain.setValueAtTime(
          Math.max(0.0001, this.padGain.gain.value),
          now
        );
        this.padGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      } catch {
        // Ignore ramp errors
      }
    }
    const osc1 = this.padOsc1;
    const osc2 = this.padOsc2;
    this.padOsc1 = null;
    this.padOsc2 = null;
    this.padGain = null;

    if (osc1) {
      try {
        osc1.stop((ctx?.currentTime ?? 0) + 0.28);
      } catch {
        // Ignore already stopped
      }
    }
    if (osc2) {
      try {
        osc2.stop((ctx?.currentTime ?? 0) + 0.28);
      } catch {
        // Ignore already stopped
      }
    }
  }

  public destroy(): void {
    this.setAmbientPadActive(false);
    this.stopAmbientPadNodes();
  }
}

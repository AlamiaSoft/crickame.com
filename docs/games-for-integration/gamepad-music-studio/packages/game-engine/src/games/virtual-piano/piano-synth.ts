import { createBrowserAudioContext } from '../../juice/drums';

interface ActiveVoice {
  oscFundamental: OscillatorNode;
  oscHarmonic2: OscillatorNode;
  oscHarmonic3: OscillatorNode;
  voiceGain: GainNode;
  releaseTimer?: ReturnType<typeof setTimeout>;
}

/**
 * Polyphonic Web Audio acoustic-style piano synthesizer.
 * Combines fundamental sine/triangle blend with 2nd and 3rd harmonics,
 * fast 5ms hammer attack, and natural 1.2s string decay.
 */
export class PianoSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private activeVoices = new Map<string, ActiveVoice>();

  private volume = 0.7;
  private muted = false;

  constructor(existingContext?: AudioContext | null) {
    if (existingContext) {
      this.attachContext(existingContext);
    }
  }

  public attachContext(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 5200;
    this.filter.Q.value = 0.6;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;

    this.filter.connect(this.masterGain);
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
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.7));
    this.volume = clamped;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public noteOn(noteId: string, freq: number, velocity = 0.85): void {
    if (!Number.isFinite(freq) || freq <= 0) return;

    // Stop prior voice on the same note cleanly to avoid voice buildup
    if (this.activeVoices.has(noteId)) {
      this.noteOff(noteId, true);
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.filter || this.muted) return;

    const now = ctx.currentTime;
    const vel = Math.max(0.1, Math.min(1, velocity));

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    // Fast initial hammer attack (0.005s)
    voiceGain.gain.linearRampToValueAtTime(0.36 * vel, now + 0.005);
    // Gentle acoustic string decay (1.2s)
    voiceGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    // Fundamental: warm triangle wave
    const oscFundamental = ctx.createOscillator();
    oscFundamental.type = 'triangle';
    oscFundamental.frequency.setValueAtTime(freq, now);

    // 2nd harmonic (1st overtone at 2x freq)
    const oscHarmonic2 = ctx.createOscillator();
    oscHarmonic2.type = 'sine';
    oscHarmonic2.frequency.setValueAtTime(freq * 2, now);
    const gainH2 = ctx.createGain();
    gainH2.gain.setValueAtTime(0.28, now);
    gainH2.gain.exponentialRampToValueAtTime(0.04, now + 0.6);

    // 3rd harmonic (2nd overtone at 3x freq)
    const oscHarmonic3 = ctx.createOscillator();
    oscHarmonic3.type = 'sine';
    oscHarmonic3.frequency.setValueAtTime(freq * 3, now);
    const gainH3 = ctx.createGain();
    gainH3.gain.setValueAtTime(0.11, now);
    gainH3.gain.exponentialRampToValueAtTime(0.01, now + 0.35);

    oscFundamental.connect(voiceGain);
    oscHarmonic2.connect(gainH2);
    gainH2.connect(voiceGain);
    oscHarmonic3.connect(gainH3);
    gainH3.connect(voiceGain);

    voiceGain.connect(this.filter);

    oscFundamental.start(now);
    oscHarmonic2.start(now);
    oscHarmonic3.start(now);

    const stopAt = now + 1.25;
    oscFundamental.stop(stopAt);
    oscHarmonic2.stop(stopAt);
    oscHarmonic3.stop(stopAt);

    const voice: ActiveVoice = {
      oscFundamental,
      oscHarmonic2,
      oscHarmonic3,
      voiceGain,
    };

    voice.releaseTimer = setTimeout(() => {
      this.activeVoices.delete(noteId);
    }, 1260);

    this.activeVoices.set(noteId, voice);
  }

  public noteOff(noteId: string, immediate = false): void {
    const voice = this.activeVoices.get(noteId);
    if (!voice) return;

    if (voice.releaseTimer) {
      clearTimeout(voice.releaseTimer);
    }

    if (this.ctx) {
      const now = this.ctx.currentTime;
      const releaseDur = immediate ? 0.02 : 0.14;
      try {
        voice.voiceGain.gain.cancelScheduledValues(now);
        voice.voiceGain.gain.setValueAtTime(
          Math.max(0.0001, voice.voiceGain.gain.value),
          now
        );
        voice.voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseDur);
        const stopTime = now + releaseDur + 0.02;
        voice.oscFundamental.stop(stopTime);
        voice.oscHarmonic2.stop(stopTime);
        voice.oscHarmonic3.stop(stopTime);
      } catch {
        // Ignore already-stopped nodes
      }
    }

    this.activeVoices.delete(noteId);
  }

  public stopAll(): void {
    for (const noteId of Array.from(this.activeVoices.keys())) {
      this.noteOff(noteId, true);
    }
  }

  public getActiveVoiceCount(): number {
    return this.activeVoices.size;
  }
}

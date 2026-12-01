import { createBrowserAudioContext } from '../../juice/drums';
import { AUDIO_SETTINGS_EVENT, getMasterVolume } from '../../juice/audio';

interface ActiveVoice {
  oscStringA: OscillatorNode;
  oscStringB: OscillatorNode;
  oscOvertone: OscillatorNode;
  voiceGain: GainNode;
  voiceFilter: BiquadFilterNode;
  releaseTimer?: ReturnType<typeof setTimeout>;
}

/**
 * Polyphonic Web Audio Grand Acoustic Piano Synthesizer.
 *
 * Models authentic acoustic piano physics with zero external sample downloads:
 * - Custom harmonic PeriodicWave matching struck steel piano string spectra
 * - Dual unison slightly-detuned strings (±2.4 cents) for warm natural chorus
 * - Slightly stretched inharmonic 2nd partial (freq * 2.0022) for piano wire stiffness
 * - Soft felt hammer strike transient (pitched bandpass noise burst + subtle keybed thump)
 * - Dynamic velocity-sensitive low-pass brightness decay (bright attack → singing warm tail)
 * - Pitch-scaled string decay (longer bass resonance, crisp treble decay) + 180ms felt damper release
 * - Wooden soundboard warmth EQ + algorithmic room ambience reverb + ear-safe compressor
 */
export class PianoSynthesizer {
  private ctx: AudioContext | null = null;
  private busInput: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private stringWave: PeriodicWave | null = null;
  private hammerNoiseBuffer: AudioBuffer | null = null;
  private activeVoices = new Map<string, ActiveVoice>();

  private volume = 0.85;
  private muted = false;

  constructor(existingContext?: AudioContext | null) {
    if (existingContext) {
      this.attachContext(existingContext);
    }

    if (typeof window !== 'undefined') {
      window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
        this.syncMasterGain();
      });
    }
  }

  private getEffectiveGain(): number {
    if (this.muted) return 0;
    return this.volume * getMasterVolume();
  }

  private syncMasterGain(): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.getEffectiveGain(),
        this.ctx.currentTime,
        0.015
      );
    }
  }

  private buildPianoPeriodicWave(ctx: AudioContext): PeriodicWave | null {
    if (typeof ctx.createPeriodicWave !== 'function') return null;
    try {
      // Rich acoustic piano harmonic spectrum (fundamental + warm even/odd overtones)
      const real = new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      const imag = new Float32Array([0, 1.0, 0.56, 0.31, 0.18, 0.10, 0.058, 0.032, 0.016, 0.008]);
      return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
    } catch {
      return null;
    }
  }

  private buildHammerNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.04)); // 40ms noise buffer
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Fast exponential decay felt thump noise
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.exp((-i / length) * 7.5);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass smoothing for soft felt texture (not harsh white hiss)
        prev = prev * 0.65 + white * 0.35;
        data[i] = prev * env;
      }
      return buffer;
    } catch {
      return null;
    }
  }

  private buildRoomImpulse(ctx: AudioContext): AudioBuffer | null {
    if (typeof ctx.createBuffer !== 'function') return null;
    try {
      const duration = 0.68; // Warm intimate acoustic parlor/studio room
      const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const decay = Math.pow(1 - t, 2.8);
          const noise = Math.random() * 2 - 1;
          // Damp high frequencies over the tail like wood & curtains
          lp = lp * (0.55 + t * 0.35) + noise * (0.45 - t * 0.35);
          channel[i] = lp * decay;
        }
      }
      return impulse;
    } catch {
      return null;
    }
  }

  public attachContext(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;

    this.stringWave = this.buildPianoPeriodicWave(ctx);
    this.hammerNoiseBuffer = this.buildHammerNoiseBuffer(ctx);

    this.busInput = ctx.createGain();
    this.busInput.gain.value = 1.0;

    // 1. High-pass at 45 Hz to keep mobile speakers tight without mud
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 45;

    // 2. Wooden soundboard body warmth (+2.4 dB @ 260 Hz)
    const bodyWarmth = ctx.createBiquadFilter();
    bodyWarmth.type = 'peaking';
    bodyWarmth.frequency.value = 260;
    bodyWarmth.Q.value = 0.9;
    bodyWarmth.gain.value = 2.4;

    // 3. Gentle ear-safe brilliance rolloff (5.4 kHz keeps piano silky, never piercing)
    const silkLpf = ctx.createBiquadFilter();
    silkLpf.type = 'lowpass';
    silkLpf.frequency.value = 5400;
    silkLpf.Q.value = 0.65;

    // 4. Master output & soft-knee dynamics compressor for lush, loud, clip-free chords
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.getEffectiveGain();

    this.busInput.connect(hpf);
    hpf.connect(bodyWarmth);
    bodyWarmth.connect(silkLpf);

    // Subtle acoustic room ambience (dry/wet parallel blend)
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.88;
    silkLpf.connect(dryGain);

    let postMix: AudioNode = this.masterGain;
    if (typeof ctx.createDynamicsCompressor === 'function') {
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 3.2;
        comp.attack.value = 0.004;
        comp.release.value = 0.16;
        this.masterGain.connect(comp);
        comp.connect(ctx.destination);
        postMix = this.masterGain;
      } catch {
        this.masterGain.connect(ctx.destination);
      }
    } else {
      this.masterGain.connect(ctx.destination);
    }

    dryGain.connect(postMix);

    if (typeof ctx.createConvolver === 'function') {
      try {
        const impulse = this.buildRoomImpulse(ctx);
        if (impulse) {
          const convolver = ctx.createConvolver();
          convolver.buffer = impulse;
          const wetGain = ctx.createGain();
          wetGain.gain.value = 0.18;
          silkLpf.connect(convolver);
          convolver.connect(wetGain);
          wetGain.connect(postMix);
        }
      } catch {
        // Fallback cleanly to dry path
      }
    }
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
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.85));
    this.volume = clamped;
    this.syncMasterGain();
  }

  public getVolume(): number {
    return this.volume;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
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
    if (!ctx || !this.busInput || this.muted) return;

    const now = ctx.currentTime;
    const vel = Math.max(0.15, Math.min(1, velocity));

    // Pitch-scaled natural sustain: lower bass strings ring ~2.6s, upper treble ~1.25s
    const pitchNorm = Math.max(0, Math.min(1, (Math.log2(freq / 130.81)) / 3.5));
    const decaySec = 2.6 - pitchNorm * 1.35;

    // Per-voice dynamic brightness filter (bright felt strike -> warm singing sustain)
    const voiceFilter = ctx.createBiquadFilter();
    voiceFilter.type = 'lowpass';
    voiceFilter.Q.value = 0.85;
    const peakCutoff = Math.min(6800, Math.max(900, freq * (5.2 + vel * 4.5)));
    const midCutoff = Math.min(2600, Math.max(480, freq * 2.6));
    const tailCutoff = Math.min(1400, Math.max(320, freq * 1.55));
    voiceFilter.frequency.setValueAtTime(peakCutoff, now);
    voiceFilter.frequency.exponentialRampToValueAtTime(midCutoff, now + 0.14);
    voiceFilter.frequency.exponentialRampToValueAtTime(tailCutoff, now + decaySec);

    // Two-stage acoustic piano amplitude envelope: fast hammer strike -> quick initial settle -> warm singing tail
    const voiceGain = ctx.createGain();
    const peakAmp = 0.44 * vel;
    const sustainKnee = peakAmp * 0.56;
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(peakAmp, now + 0.004);
    voiceGain.gain.exponentialRampToValueAtTime(sustainKnee, now + 0.18);
    voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + decaySec);

    // Dual unison strings detuned slightly (±2.4 cents) for real piano chorus warmth
    const oscStringA = ctx.createOscillator();
    const oscStringB = ctx.createOscillator();
    if (this.stringWave && typeof oscStringA.setPeriodicWave === 'function') {
      oscStringA.setPeriodicWave(this.stringWave);
      oscStringB.setPeriodicWave(this.stringWave);
    } else {
      oscStringA.type = 'triangle';
      oscStringB.type = 'triangle';
    }
    oscStringA.frequency.setValueAtTime(freq, now);
    oscStringB.frequency.setValueAtTime(freq, now);
    if (oscStringA.detune) oscStringA.detune.setValueAtTime(-2.4, now);
    if (oscStringB.detune) oscStringB.detune.setValueAtTime(2.4, now);

    const stringBGain = ctx.createGain();
    stringBGain.gain.setValueAtTime(0.72, now);

    // Stretched 2nd partial (piano string stiffness inharmonicity: 2.0022x) with faster decay
    const oscOvertone = ctx.createOscillator();
    oscOvertone.type = 'sine';
    oscOvertone.frequency.setValueAtTime(freq * 2.0022, now);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.24 * vel, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.85, decaySec * 0.45));

    oscStringA.connect(voiceFilter);
    oscStringB.connect(stringBGain);
    stringBGain.connect(voiceFilter);
    oscOvertone.connect(overtoneGain);
    overtoneGain.connect(voiceFilter);

    voiceFilter.connect(voiceGain);
    voiceGain.connect(this.busInput);

    // Felt hammer percussive transient (subtle tactile strike on key press)
    if (this.hammerNoiseBuffer && typeof ctx.createBufferSource === 'function') {
      try {
        const noise = ctx.createBufferSource();
        noise.buffer = this.hammerNoiseBuffer;
        const hammerBp = ctx.createBiquadFilter();
        hammerBp.type = 'bandpass';
        hammerBp.frequency.value = Math.min(3200, Math.max(650, freq * 3.8));
        hammerBp.Q.value = 1.2;
        const hammerGain = ctx.createGain();
        hammerGain.gain.setValueAtTime(0.16 * vel, now);
        hammerGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        noise.connect(hammerBp);
        hammerBp.connect(hammerGain);
        hammerGain.connect(this.busInput);
        noise.start(now);
        noise.stop(now + 0.038);
      } catch {
        // Skip transient on minimal mock contexts
      }
    }

    // Subtle wooden keybed thump on attack (adds acoustic piano weight)
    try {
      const thumpOsc = ctx.createOscillator();
      const thumpGain = ctx.createGain();
      thumpOsc.type = 'sine';
      thumpOsc.frequency.setValueAtTime(Math.min(180, Math.max(85, freq * 0.5)), now);
      thumpOsc.frequency.exponentialRampToValueAtTime(55, now + 0.024);
      thumpGain.gain.setValueAtTime(0.08 * vel, now);
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      thumpOsc.connect(thumpGain);
      thumpGain.connect(this.busInput);
      thumpOsc.start(now);
      thumpOsc.stop(now + 0.032);
    } catch {
      // Skip thump on minimal mock contexts
    }

    oscStringA.start(now);
    oscStringB.start(now);
    oscOvertone.start(now);

    const stopAt = now + decaySec + 0.06;
    oscStringA.stop(stopAt);
    oscStringB.stop(stopAt);
    oscOvertone.stop(stopAt);

    const voice: ActiveVoice = {
      oscStringA,
      oscStringB,
      oscOvertone,
      voiceGain,
      voiceFilter,
    };

    voice.releaseTimer = setTimeout(() => {
      this.activeVoices.delete(noteId);
    }, Math.round((decaySec + 0.08) * 1000));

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
      const releaseDur = immediate ? 0.025 : 0.19; // Smooth felt damper release
      try {
        voice.voiceGain.gain.cancelScheduledValues(now);
        voice.voiceGain.gain.setValueAtTime(
          Math.max(0.0001, voice.voiceGain.gain.value),
          now
        );
        voice.voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + releaseDur);
        const stopTime = now + releaseDur + 0.02;
        voice.oscStringA.stop(stopTime);
        voice.oscStringB.stop(stopTime);
        voice.oscOvertone.stop(stopTime);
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

/**
 * Generalized Studio-Grade Procedural World & Genre Audio Engine
 *
 * Extends the lookahead-scheduled Web Audio architecture (stereo algorithmic room reverb,
 * shared white-noise percussion buffer, automatic SFX-to-music ducking, and ear-safe master
 * bus) across all 10 world/genre music profiles and layered gameplay sound effects.
 *
 * Zero external audio assets, zero latency, zero marginal cost.
 */
import type {
  GameSpecAudioConfig,
  GameSpecAudioProfile,
  GameSpecEnvironment,
  GameSpecMechanic,
  GameSpecSfxIntensity,
  GameSpecSynthWave,
} from './gameSpec';
import { resolveAudioProfile } from './gameSpec';

interface ChordBar {
  root: number;
  pad: number[];
  arp: number[];
}

interface WorldMusicPreset {
  bpm: number;
  padType: OscillatorType;
  padCutoff: number;
  padGain: number;
  bassType: OscillatorType;
  bassCutoff: number;
  arpType: OscillatorType;
  arpGain: number;
  kickStyle: 'four' | 'chill' | 'tribal' | 'bouncy';
  snareGain: number;
  hatGain: number;
  reverbWet: number;
  chords: ChordBar[];
  collectScale: number[];
}

const WORLD_PRESETS: Record<Exclude<GameSpecAudioProfile, 'auto' | 'silent'>, WorldMusicPreset> = {
  ocean_chill: {
    bpm: 98,
    padType: 'sine',
    padCutoff: 780,
    padGain: 0.055,
    bassType: 'triangle',
    bassCutoff: 360,
    arpType: 'sine',
    arpGain: 0.11,
    kickStyle: 'chill',
    snareGain: 0.11,
    hatGain: 0.05,
    reverbWet: 0.34,
    chords: [
      { root: 73.42, pad: [146.83, 220.0, 261.63, 329.63], arp: [293.66, 349.23, 440.0, 523.25] }, // Dm9
      { root: 58.27, pad: [116.54, 174.61, 220.0, 293.66], arp: [233.08, 293.66, 349.23, 440.0] }, // Bbmaj7
      { root: 65.41, pad: [130.81, 196.0, 261.63, 329.63], arp: [261.63, 329.63, 392.0, 523.25] }, // C6
      { root: 110.0, pad: [164.81, 220.0, 261.63, 392.0], arp: [329.63, 392.0, 440.0, 523.25] }, // Am7
    ],
    collectScale: [293.66, 329.63, 349.23, 440.0, 523.25, 587.33, 659.25, 880.0],
  },
  city_synthwave: {
    bpm: 132,
    padType: 'sawtooth',
    padCutoff: 1150,
    padGain: 0.045,
    bassType: 'sawtooth',
    bassCutoff: 640,
    arpType: 'triangle',
    arpGain: 0.12,
    kickStyle: 'four',
    snareGain: 0.24,
    hatGain: 0.09,
    reverbWet: 0.24,
    chords: [
      { root: 110.0, pad: [220.0, 261.63, 329.63, 493.88], arp: [440.0, 523.25, 659.25, 987.77] }, // Am9
      { root: 87.31, pad: [174.61, 220.0, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
      { root: 130.81, pad: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 987.77] }, // Cmaj7
      { root: 98.0, pad: [196.0, 246.94, 293.66, 392.0], arp: [392.0, 493.88, 587.33, 783.99] }, // G6
    ],
    collectScale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25, 783.99],
  },
  meadow_playful: {
    bpm: 108,
    padType: 'triangle',
    padCutoff: 1050,
    padGain: 0.042,
    bassType: 'triangle',
    bassCutoff: 420,
    arpType: 'sine',
    arpGain: 0.13,
    kickStyle: 'bouncy',
    snareGain: 0.13,
    hatGain: 0.06,
    reverbWet: 0.22,
    chords: [
      { root: 130.81, pad: [261.63, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 659.25] }, // C
      { root: 98.0, pad: [196.0, 246.94, 293.66], arp: [392.0, 493.88, 587.33, 493.88] }, // G
      { root: 110.0, pad: [220.0, 261.63, 329.63], arp: [440.0, 523.25, 659.25, 523.25] }, // Am
      { root: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 440.0, 523.25, 659.25] }, // F
    ],
    collectScale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
  },
  sky_breeze: {
    bpm: 116,
    padType: 'triangle',
    padCutoff: 1200,
    padGain: 0.046,
    bassType: 'triangle',
    bassCutoff: 480,
    arpType: 'triangle',
    arpGain: 0.12,
    kickStyle: 'bouncy',
    snareGain: 0.15,
    hatGain: 0.075,
    reverbWet: 0.3,
    chords: [
      { root: 87.31, pad: [174.61, 220.0, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
      { root: 98.0, pad: [196.0, 246.94, 293.66, 329.63], arp: [392.0, 493.88, 587.33, 659.25] }, // G6
      { root: 82.41, pad: [164.81, 196.0, 246.94, 293.66], arp: [329.63, 392.0, 493.88, 587.33] }, // Em7
      { root: 110.0, pad: [220.0, 261.63, 329.63, 392.0], arp: [440.0, 523.25, 659.25, 783.99] }, // Am7
    ],
    collectScale: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0],
  },
  space_cosmic: {
    bpm: 122,
    padType: 'sawtooth',
    padCutoff: 900,
    padGain: 0.046,
    bassType: 'sawtooth',
    bassCutoff: 500,
    arpType: 'triangle',
    arpGain: 0.115,
    kickStyle: 'four',
    snareGain: 0.18,
    hatGain: 0.08,
    reverbWet: 0.32,
    chords: [
      { root: 92.5, pad: [185.0, 220.0, 277.18, 329.63], arp: [369.99, 440.0, 554.37, 659.25] }, // F#m7
      { root: 73.42, pad: [146.83, 185.0, 220.0, 277.18], arp: [293.66, 369.99, 440.0, 554.37] }, // Dmaj7
      { root: 110.0, pad: [220.0, 277.18, 329.63, 415.3], arp: [440.0, 554.37, 659.25, 830.61] }, // Amaj7
      { root: 82.41, pad: [164.81, 207.65, 246.94, 329.63], arp: [329.63, 415.3, 493.88, 659.25] }, // E
    ],
    collectScale: [277.18, 329.63, 369.99, 440.0, 493.88, 554.37, 659.25, 880.0],
  },
  volcano_tribal: {
    bpm: 128,
    padType: 'sawtooth',
    padCutoff: 740,
    padGain: 0.048,
    bassType: 'sawtooth',
    bassCutoff: 460,
    arpType: 'sawtooth',
    arpGain: 0.09,
    kickStyle: 'tribal',
    snareGain: 0.25,
    hatGain: 0.085,
    reverbWet: 0.25,
    chords: [
      { root: 82.41, pad: [164.81, 196.0, 246.94], arp: [329.63, 349.23, 392.0, 493.88] }, // Em
      { root: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 392.0, 440.0, 523.25] }, // F
      { root: 98.0, pad: [196.0, 246.94, 293.66], arp: [392.0, 440.0, 493.88, 587.33] }, // G
      { root: 87.31, pad: [174.61, 207.65, 246.94], arp: [349.23, 329.63, 293.66, 246.94] }, // Tension
    ],
    collectScale: [329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 659.25, 783.99],
  },
  jungle_percussion: {
    bpm: 118,
    padType: 'triangle',
    padCutoff: 960,
    padGain: 0.04,
    bassType: 'triangle',
    bassCutoff: 440,
    arpType: 'sine',
    arpGain: 0.135,
    kickStyle: 'tribal',
    snareGain: 0.17,
    hatGain: 0.09,
    reverbWet: 0.22,
    chords: [
      { root: 98.0, pad: [196.0, 246.94, 293.66, 392.0], arp: [392.0, 440.0, 523.25, 587.33] }, // G
      { root: 87.31, pad: [174.61, 220.0, 261.63, 349.23], arp: [349.23, 392.0, 440.0, 523.25] }, // F
      { root: 130.81, pad: [261.63, 329.63, 392.0, 440.0], arp: [523.25, 587.33, 659.25, 783.99] }, // C6
      { root: 110.0, pad: [220.0, 261.63, 329.63, 392.0], arp: [440.0, 523.25, 587.33, 659.25] }, // Am7
    ],
    collectScale: [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99],
  },
  desert_mirage: {
    bpm: 112,
    padType: 'triangle',
    padCutoff: 880,
    padGain: 0.045,
    bassType: 'sawtooth',
    bassCutoff: 380,
    arpType: 'triangle',
    arpGain: 0.125,
    kickStyle: 'tribal',
    snareGain: 0.14,
    hatGain: 0.065,
    reverbWet: 0.31,
    chords: [
      { root: 82.41, pad: [164.81, 207.65, 246.94], arp: [329.63, 349.23, 415.3, 440.0] }, // E Hijaz
      { root: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 415.3, 440.0, 523.25] }, // F
      { root: 110.0, pad: [220.0, 261.63, 329.63], arp: [440.0, 415.3, 349.23, 329.63] }, // Am
      { root: 82.41, pad: [164.81, 207.65, 293.66], arp: [329.63, 415.3, 493.88, 659.25] }, // E7
    ],
    collectScale: [329.63, 349.23, 415.3, 440.0, 493.88, 523.25, 659.25, 830.61],
  },
  retro_chiptune: {
    bpm: 136,
    padType: 'square',
    padCutoff: 1450,
    padGain: 0.028,
    bassType: 'triangle',
    bassCutoff: 700,
    arpType: 'square',
    arpGain: 0.085,
    kickStyle: 'four',
    snareGain: 0.2,
    hatGain: 0.08,
    reverbWet: 0.1,
    chords: [
      { root: 130.81, pad: [261.63, 329.63, 392.0], arp: [523.25, 659.25, 783.99, 1046.5] }, // C
      { root: 110.0, pad: [220.0, 261.63, 329.63], arp: [440.0, 523.25, 659.25, 880.0] }, // Am
      { root: 87.31, pad: [174.61, 220.0, 261.63], arp: [349.23, 440.0, 523.25, 698.46] }, // F
      { root: 98.0, pad: [196.0, 246.94, 293.66], arp: [392.0, 493.88, 587.33, 783.99] }, // G
    ],
    collectScale: [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5],
  },
};

const LOOKAHEAD_SECONDS = 0.14;

export class WorldProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxOut: AudioNode | null = null;
  private musicBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private visibilityBound = false;

  private activeProfile: Exclude<GameSpecAudioProfile, 'auto'> = 'space_cosmic';
  private tempoScale = 1.0;
  private sfxIntensity: GameSpecSfxIntensity = 'arcade';
  private synthWaveOverride: GameSpecSynthWave = 'default';
  private reverbMixOverride: number | null = null;
  private intensity = 1; // 1 = ambient/calm, 2+ = active groove, 4+ = full drive/nitro
  private musicPlaying = false;
  private paused = false;
  private step = 0;
  private nextNoteTime = 0;
  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private isMutedFn: () => boolean = () => false;

  public bindContext(ctx: AudioContext, output: AudioNode, isMutedFn: () => boolean): void {
    this.isMutedFn = isMutedFn;
    if (this.ctx === ctx && this.sfxOut === output) return;

    this.ctx = ctx;
    this.sfxOut = output;
    this.noiseBuffer = null;
    this.reverbNode = null;
    this.reverbWetGain = null;

    try {
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.36;
      this.musicBus.connect(output);
    } catch {
      this.musicBus = null;
    }

    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseMusic();
        } else if (this.paused && !this.isMutedFn()) {
          this.resumeMusic();
        }
      });
    }
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  public getActiveProfile(): Exclude<GameSpecAudioProfile, 'auto'> {
    return this.activeProfile;
  }

  public configure(
    env: GameSpecEnvironment,
    mechanic: GameSpecMechanic,
    audioCfg?: GameSpecAudioConfig
  ): void {
    const resolved = resolveAudioProfile(env, mechanic, audioCfg?.musicProfile);
    this.activeProfile = resolved;
    this.tempoScale = Math.max(0.85, Math.min(1.25, audioCfg?.tempoScale ?? 1.0));
    this.sfxIntensity = audioCfg?.sfxIntensity ?? 'arcade';
    this.synthWaveOverride = audioCfg?.synthWave ?? 'default';
    this.reverbMixOverride =
      typeof audioCfg?.reverbMix === 'number' && Number.isFinite(audioCfg.reverbMix)
        ? Math.max(0, Math.min(0.6, audioCfg.reverbMix))
        : null;

    if (resolved === 'silent' && this.musicPlaying) {
      this.stopMusic();
    } else if (this.reverbWetGain && resolved !== 'silent') {
      this.reverbWetGain.gain.value =
        this.reverbMixOverride !== null ? this.reverbMixOverride : WORLD_PRESETS[resolved].reverbWet;
    }
  }

  private getSfxScale(): number {
    if (this.sfxIntensity === 'subtle') return 0.65;
    if (this.sfxIntensity === 'punchy') return 1.2;
    return 0.95;
  }

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    try {
      const length = Math.floor(this.ctx.sampleRate * 0.5);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private getReverbSend(): ConvolverNode | null {
    if (!this.ctx || !this.sfxOut) return null;
    if (this.reverbNode) return this.reverbNode;
    try {
      const duration = 0.8;
      const length = Math.floor(this.ctx.sampleRate * duration);
      const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const decay = Math.pow(1 - i / length, 2.7);
          channel[i] = (Math.random() * 2 - 1) * decay;
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = impulse;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value =
        this.reverbMixOverride !== null
          ? this.reverbMixOverride
          : this.activeProfile === 'silent'
          ? 0.2
          : WORLD_PRESETS[this.activeProfile].reverbWet;
      convolver.connect(wetGain);
      wetGain.connect(this.sfxOut);
      this.reverbNode = convolver;
      this.reverbWetGain = wetGain;
      return convolver;
    } catch {
      return null;
    }
  }

  private duckMusic(dipGain = 0.18, recoverSeconds = 0.25): void {
    if (!this.ctx || !this.musicBus || !this.musicPlaying) return;
    try {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(dipGain, now, 0.012);
      this.musicBus.gain.setTargetAtTime(0.36, now + 0.055, recoverSeconds * 0.35);
    } catch {
      // Ignore Web Audio parameter ramp conflicts
    }
  }

  // ==================== ADAPTIVE LOOKAHEAD MUSIC SEQUENCER ====================

  public startMusic(intensity = 1): void {
    this.intensity = Math.max(1, intensity);
    this.paused = false;
    if (this.activeProfile === 'silent') return;
    if (this.isMutedFn() || !this.ctx || !this.musicBus) return;
    if (this.musicPlaying) return;

    this.musicPlaying = true;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => this.schedulerTick(), 25);
    this.schedulerTick();
  }

  public setIntensity(intensity: number): void {
    this.intensity = Math.max(1, Math.min(6, intensity));
  }

  public pauseMusic(): void {
    if (!this.musicPlaying) return;
    this.paused = true;
    this.musicPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public resumeMusic(): void {
    if (!this.paused || this.isMutedFn() || this.activeProfile === 'silent') return;
    this.startMusic(this.intensity);
  }

  public stopMusic(): void {
    this.paused = false;
    this.musicPlaying = false;
    this.step = 0;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public syncMuteState(muted: boolean): void {
    if (muted) {
      this.pauseMusic();
    } else if (this.paused) {
      this.resumeMusic();
    }
  }

  private getStepSeconds(): number {
    const preset =
      this.activeProfile === 'silent'
        ? WORLD_PRESETS.space_cosmic
        : WORLD_PRESETS[this.activeProfile];
    const effectiveBpm = preset.bpm * this.tempoScale * (this.intensity >= 5 ? 1.05 : 1.0);
    return 60 / effectiveBpm / 4;
  }

  private schedulerTick(): void {
    if (
      !this.musicPlaying ||
      !this.ctx ||
      !this.musicBus ||
      this.isMutedFn() ||
      this.activeProfile === 'silent'
    ) {
      return;
    }
    const stepSec = this.getStepSeconds();
    while (this.nextNoteTime < this.ctx.currentTime + LOOKAHEAD_SECONDS) {
      this.scheduleStep(this.step, this.nextNoteTime, stepSec);
      this.nextNoteTime += stepSec;
      this.step = (this.step + 1) % 64;
    }
  }

  private scheduleStep(step: number, time: number, stepSec: number): void {
    if (!this.ctx || !this.musicBus || this.activeProfile === 'silent') return;
    const preset = WORLD_PRESETS[this.activeProfile];
    const stepInBar = step % 16;
    const chord = preset.chords[Math.floor(step / 16) % preset.chords.length]!;
    const out = this.musicBus;
    const rev = this.getReverbSend();

    // 1. Kick pattern tailored to biome groove
    let kickHit = false;
    if (preset.kickStyle === 'four') {
      kickHit =
        stepInBar === 0 ||
        (this.intensity >= 2 && (stepInBar === 4 || stepInBar === 8 || stepInBar === 12)) ||
        (this.intensity === 1 && stepInBar === 8);
    } else if (preset.kickStyle === 'tribal') {
      kickHit =
        stepInBar === 0 ||
        stepInBar === 6 ||
        stepInBar === 10 ||
        (this.intensity >= 2 && stepInBar === 14);
    } else if (preset.kickStyle === 'bouncy') {
      kickHit =
        stepInBar === 0 ||
        stepInBar === 10 ||
        (this.intensity >= 2 && stepInBar === 8);
    } else {
      kickHit = stepInBar === 0 || (this.intensity >= 2 && stepInBar === 10);
    }
    if (kickHit) {
      this.triggerKick(time, out, preset.kickStyle === 'tribal' ? 128 : 145);
    }

    // 2. Snare / Rim on beats 2 & 4
    if (this.intensity >= 2 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, out, preset.snareGain);
    }

    // 3. Hi-hat pulse
    if (stepInBar % 2 === 1 && (this.intensity >= 3 || stepInBar % 4 === 2)) {
      this.triggerHiHat(time, out, stepInBar % 4 === 3 ? preset.hatGain : preset.hatGain * 0.55);
    }

    // 4. Harmonic Pad on beat 1
    if (stepInBar === 0) {
      chord.pad.forEach((freq, idx) => {
        this.triggerPadVoice(
          time,
          freq,
          idx % 2 === 0 ? -4 : 4,
          stepSec * 15.2,
          preset.padType,
          preset.padCutoff,
          preset.padGain,
          out,
          rev
        );
      });
    }

    // 5. Bassline (8th-note drive or gentle pulse)
    const bassWave: OscillatorType =
      this.synthWaveOverride !== 'default' ? this.synthWaveOverride : preset.bassType;
    if (stepInBar % 2 === 0 && (preset.kickStyle !== 'chill' || stepInBar % 4 === 0)) {
      const octaveBoost = stepInBar % 4 === 2 && this.intensity >= 2 ? 2 : 1;
      this.triggerBassNote(
        time,
        chord.root * octaveBoost,
        stepSec * 1.65,
        bassWave,
        preset.bassCutoff,
        out
      );
    }

    // 6. Melodic Arp / Kalimba / Marimba Pluck
    const arpWave: OscillatorType =
      this.synthWaveOverride !== 'default' ? this.synthWaveOverride : preset.arpType;
    const arpStep = this.intensity >= 2 ? stepInBar % 2 === 0 : stepInBar % 4 === 0;
    if (arpStep) {
      const noteFreq = chord.arp[Math.floor(stepInBar / 2) % chord.arp.length]!;
      const sparkle = this.intensity >= 4 && stepInBar % 4 === 2 ? 2 : 1;
      this.triggerArpPluck(
        time,
        noteFreq * sparkle,
        stepSec * 1.35,
        arpWave,
        preset.arpGain,
        out,
        rev
      );
    }
  }

  private triggerKick(time: number, out: AudioNode, startHz: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.4, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.17);
    osc.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private triggerSnare(time: number, out: AudioNode, peak: number): void {
    const ctx = this.ctx!;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, time);
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peak, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(time);
    src.stop(time + 0.14);
  }

  private triggerHiHat(time: number, out: AudioNode, peak: number): void {
    const ctx = this.ctx!;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6800, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peak, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.042);
    src.connect(hp);
    hp.connect(g);
    g.connect(out);
    src.start(time);
    src.stop(time + 0.048);
  }

  private triggerPadVoice(
    time: number,
    freq: number,
    detuneCents: number,
    duration: number,
    type: OscillatorType,
    cutoff: number,
    peakGain: number,
    out: AudioNode,
    rev: ConvolverNode | null
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime(detuneCents, time);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(cutoff, time);
    g.gain.setValueAtTime(0.0005, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.22);
    g.gain.setValueAtTime(peakGain, time + duration * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0005, time + duration);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(out);
    if (rev) g.connect(rev);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerBassNote(
    time: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    cutoff: number,
    out: AudioNode
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(cutoff, time);
    lpf.frequency.exponentialRampToValueAtTime(Math.max(150, cutoff * 0.38), time + duration);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.16, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerArpPluck(
    time: number,
    freq: number,
    duration: number,
    type: OscillatorType,
    peakGain: number,
    out: AudioNode,
    rev: ConvolverNode | null
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.007);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(g);
    g.connect(out);
    if (rev) g.connect(rev);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  // ==================== LAYERED WORLD & GENRE SFX ====================

  public playStep(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    const isWater = this.activeProfile === 'ocean_chill';

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isWater ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isWater ? 340 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(isWater ? 620 : 120, now + 0.045);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09 * s, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playJump(doubleJump = false): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    this.duckMusic(0.24, 0.16);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = doubleJump ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(doubleJump ? 360 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(doubleJump ? 820 : 540, now + 0.13);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2 * s, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playFlap(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    const buf = this.getNoiseBuffer();

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.09);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * s, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.12);

    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.1 * s, now + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxOut);
      src.start(now);
      src.stop(now + 0.11);
    }
  }

  public playNitroBurst(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    this.duckMusic(0.22, 0.24);

    // Turbine sweep
    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(190, now);
    sweep.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1800, now);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.22 * s, now + 0.018);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    sweep.connect(lpf);
    lpf.connect(sg);
    sg.connect(this.sfxOut);
    sweep.start(now);
    sweep.stop(now + 0.28);

    // Jet noise burst
    const buf = this.getNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(3600, now + 0.22);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.19 * s, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxOut);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  public playCollect(streak = 1): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    this.duckMusic(0.22, 0.18);

    const scale =
      this.activeProfile === 'silent'
        ? WORLD_PRESETS.space_cosmic.collectScale
        : WORLD_PRESETS[this.activeProfile].collectScale;
    const freq = scale[Math.min(scale.length - 1, Math.max(0, streak - 1))]!;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = this.activeProfile === 'retro_chiptune' ? 'square' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.setValueAtTime(freq * 1.25, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * s, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(out);
    if (rev) g.connect(rev);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playKeyPickup(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    this.duckMusic(0.2, 0.3);

    [587.33, 880.0, 1174.66].forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2 * s, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(out);
      if (rev) g.connect(rev);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playStomp(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24 * s, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBounce(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const s = this.getSfxScale();

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15 * s, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxOut);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playDamage(fatal = false): void {
    if (fatal) {
      this.stopMusic();
    } else {
      this.duckMusic(0.14, 0.35);
    }
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const now = ctx.currentTime;
    const s = this.getSfxScale();

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(fatal ? 165 : 195, now);
    sub.frequency.exponentialRampToValueAtTime(fatal ? 38 : 68, now + (fatal ? 0.38 : 0.18));
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime((fatal ? 0.3 : 0.22) * s, now + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (fatal ? 0.42 : 0.2));
    sub.connect(sg);
    sg.connect(out);
    sub.start(now);
    sub.stop(now + (fatal ? 0.44 : 0.22));

    const buf = this.getNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(1800, now);
      lpf.frequency.exponentialRampToValueAtTime(220, now + (fatal ? 0.35 : 0.15));
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime((fatal ? 0.24 : 0.16) * s, now + 0.005);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (fatal ? 0.38 : 0.16));
      src.connect(lpf);
      lpf.connect(ng);
      ng.connect(out);
      src.start(now);
      src.stop(now + (fatal ? 0.4 : 0.18));
    }
  }

  public playStageClear(isFinalVictory = false): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;
    const s = this.getSfxScale();
    this.duckMusic(0.16, 0.5);

    const notes = isFinalVictory
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [440.0, 554.37, 659.25, 880.0];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.068;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22 * s, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isFinalVictory ? 0.45 : 0.28));
      osc.connect(g);
      g.connect(out);
      if (rev) g.connect(rev);
      osc.start(t);
      osc.stop(t + (isFinalVictory ? 0.47 : 0.3));
    });
  }
}

export const worldAudioEngine = new WorldProceduralAudioEngine();

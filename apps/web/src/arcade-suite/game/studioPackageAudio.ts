import {
  AUDIO_SETTINGS_EVENT,
  createEarSafeMasterBus,
  getMasterVolume,
  type EarSafeMasterBus,
} from '@crickiq/game-engine';

const PENTATONIC_BASS = [130.81, 146.83, 164.81, 196.0, 220.0, 196.0, 164.81, 146.83];
const LEAD_NOTES = [523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 783.99, 880.0];

export class StudioPackageAudio {
  private ctx: AudioContext | null = null;
  private bus: EarSafeMasterBus | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private playingMusic = false;
  private timerId: number | null = null;
  private stepIdx = 0;
  private intensity = 0; // 0..1 adaptive tempo/brightness scale
  private baseBpm = 118;
  private boostBpm = 18;
  private masterCeiling = 0.85;
  private boundListener = false;

  constructor(options?: { baseBpm?: number; boostBpm?: number; masterCeiling?: number }) {
    this.baseBpm = options?.baseBpm ?? 118;
    this.boostBpm = options?.boostBpm ?? 18;
    this.masterCeiling = Math.min(0.95, options?.masterCeiling ?? 0.85);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const targetVol = this.muted ? 0 : Math.min(this.masterCeiling, getMasterVolume());
      this.bus = createEarSafeMasterBus(this.ctx, targetVol);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.3;
      this.musicGain.connect(this.bus.input);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.75;
      this.sfxGain.connect(this.bus.input);

      if (!this.boundListener) {
        this.boundListener = true;
        window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
          this.syncMasterGain();
        });
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private syncMasterGain(): void {
    if (!this.bus) return;
    const gain = this.muted ? 0 : Math.min(this.masterCeiling, getMasterVolume());
    this.bus.setGain(gain);
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setIntensity(ratio01: number): void {
    this.intensity = Math.max(0, Math.min(1, ratio01));
  }

  public startMusic(): void {
    if (this.playingMusic) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playingMusic = true;
    this.scheduleNextBeat();
  }

  public stopMusic(): void {
    this.playingMusic = false;
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.bus = null;
  }

  private scheduleNextBeat(): void {
    if (!this.playingMusic || typeof window === 'undefined') return;
    const bpm = this.baseBpm + this.intensity * this.boostBpm;
    const stepMs = Math.max(95, Math.round((60 / bpm / 2) * 1000));

    if (!this.muted && this.ctx && this.musicGain && this.ctx.state === 'running') {
      const now = this.ctx.currentTime;
      const idx = this.stepIdx % PENTATONIC_BASS.length;

      // Warm bass groove every eighth step
      if (this.stepIdx % 2 === 0) {
        this.triggerTone(
          PENTATONIC_BASS[idx] ?? 130.81,
          0.16,
          'triangle',
          0.22,
          this.musicGain,
          now
        );
      }
      // Sparkling arpeggio shimmer
      const leadFreq = LEAD_NOTES[(this.stepIdx + Math.floor(this.intensity * 2)) % LEAD_NOTES.length] ?? 523.25;
      this.triggerTone(
        leadFreq,
        0.11,
        this.intensity > 0.6 ? 'sawtooth' : 'sine',
        0.09 + this.intensity * 0.05,
        this.musicGain,
        now
      );
    }

    this.stepIdx += 1;
    this.timerId = window.setTimeout(() => this.scheduleNextBeat(), stepMs);
  }

  private triggerTone(
    freq: number,
    durationSec: number,
    wave: OscillatorType,
    peakGain: number,
    dest: AudioNode,
    startTime: number,
    endFreq?: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + durationSec);
    }
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
    osc.connect(env);
    env.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  public playEvent(eventType: string, combo = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;

    switch (eventType) {
      case 'controls.jump_requested':
        this.triggerTone(340, 0.12, 'triangle', 0.34, this.sfxGain, t, 680);
        break;
      case 'controls.fast_drop_requested':
        this.triggerTone(520, 0.09, 'sine', 0.25, this.sfxGain, t, 190);
        break;
      case 'actor.landed_on_platform':
        this.triggerTone(210, 0.08, 'triangle', 0.28, this.sfxGain, t, 120);
        break;
      case 'rules.perfect_landing': {
        const lift = Math.min(5, Math.max(0, combo));
        const base = 523.25 * Math.pow(1.06, lift);
        this.triggerTone(base, 0.14, 'sine', 0.36, this.sfxGain, t, base * 1.25);
        this.triggerTone(base * 1.5, 0.18, 'triangle', 0.24, this.sfxGain, t + 0.04);
        break;
      }
      case 'actor.claw_save':
        this.triggerTone(420, 0.11, 'square', 0.2, this.sfxGain, t, 790);
        break;
      case 'actor.side_knockoff':
        this.triggerTone(460, 0.36, 'sawtooth', 0.28, this.sfxGain, t, 110);
        break;
      case 'progression.summit_reached':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.triggerTone(f, 0.22, 'triangle', 0.32, this.sfxGain!, t + idx * 0.08);
        });
        break;
      case 'actor.shield_absorbed':
        this.triggerTone(740, 0.16, 'sine', 0.28, this.sfxGain, t, 480);
        break;
      case 'controls.air_jump_requested':
        this.triggerTone(440, 0.11, 'sine', 0.3, this.sfxGain, t, 820);
        break;
      case 'controls.wall_jump_requested':
        this.triggerTone(390, 0.1, 'triangle', 0.32, this.sfxGain, t, 760);
        break;
      case 'controls.dash_requested':
        this.triggerTone(280, 0.12, 'sawtooth', 0.22, this.sfxGain, t, 640);
        break;
      case 'actor.enemy_stomped': {
        const lift = Math.min(5, Math.max(0, combo));
        const freq = 420 * Math.pow(1.06, lift);
        this.triggerTone(freq, 0.13, 'triangle', 0.34, this.sfxGain, t, freq * 1.45);
        break;
      }
      case 'actor.hero_damaged':
        this.triggerTone(280, 0.28, 'sawtooth', 0.28, this.sfxGain, t, 95);
        break;
      case 'actor.collectible_picked':
        this.triggerTone(784, 0.09, 'sine', 0.26, this.sfxGain, t, 1046.5);
        break;
      case 'actor.key_picked':
        [659.25, 880, 1174.66].forEach((f, idx) => {
          this.triggerTone(f, 0.14, 'triangle', 0.28, this.sfxGain!, t + idx * 0.055);
        });
        break;
      case 'world.checkpoint_reached':
        [440, 554.37, 659.25].forEach((f, idx) => {
          this.triggerTone(f, 0.16, 'sine', 0.26, this.sfxGain!, t + idx * 0.06);
        });
        break;
      case 'world.goal_reached':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.triggerTone(f, 0.24, 'triangle', 0.34, this.sfxGain!, t + idx * 0.08);
        });
        break;
      case 'puzzle.step_made':
        this.triggerTone(392, 0.06, 'sine', 0.16, this.sfxGain, t, 460);
        break;
      case 'puzzle.checkpoint_linked': {
        const lift = Math.min(6, Math.max(0, combo));
        const base = 523.25 * Math.pow(1.06, lift);
        this.triggerTone(base, 0.13, 'triangle', 0.3, this.sfxGain, t, base * 1.33);
        break;
      }
      case 'puzzle.hint_used':
        this.triggerTone(587.33, 0.12, 'sine', 0.22, this.sfxGain, t, 440);
        break;
      case 'puzzle.dead_end':
        this.triggerTone(220, 0.16, 'sawtooth', 0.18, this.sfxGain, t, 140);
        break;
      case 'puzzle.solved':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          this.triggerTone(f, 0.24, 'triangle', 0.34, this.sfxGain!, t + idx * 0.08);
        });
        break;
      default:
        break;
    }
  }
}

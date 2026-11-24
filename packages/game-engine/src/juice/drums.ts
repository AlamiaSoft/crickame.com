import type { DrumGrooveType } from '../audio/song-catalog';

export type DrumInstrument = 'kick' | 'snare' | 'hihat' | 'shaker' | 'pop';

interface GrooveStep {
  instruments: DrumInstrument[];
  velocity?: number;
}

interface GroovePattern {
  stepsPerBeat: number;
  totalSteps: number;
  swingRatio?: number; // 0 = straight, 0.18 = subtle swing
  steps: Record<number, GrooveStep>;
}

const GROOVE_PATTERNS: Record<DrumGrooveType, GroovePattern> = {
  nursery_bounce: {
    stepsPerBeat: 2, // 8th notes in 4/4
    totalSteps: 8,
    steps: {
      0: { instruments: ['kick', 'hihat'], velocity: 0.9 },
      1: { instruments: ['shaker'], velocity: 0.45 },
      2: { instruments: ['snare', 'hihat'], velocity: 0.75 },
      3: { instruments: ['shaker'], velocity: 0.45 },
      4: { instruments: ['kick', 'hihat'], velocity: 0.85 },
      5: { instruments: ['shaker'], velocity: 0.45 },
      6: { instruments: ['snare', 'hihat'], velocity: 0.75 },
      7: { instruments: ['pop'], velocity: 0.4 },
    },
  },
  cadence_march: {
    stepsPerBeat: 4, // 16th notes in 4/4
    totalSteps: 16,
    steps: {
      0: { instruments: ['kick', 'hihat'], velocity: 0.95 },
      2: { instruments: ['hihat'], velocity: 0.5 },
      4: { instruments: ['snare'], velocity: 0.85 },
      6: { instruments: ['snare'], velocity: 0.45 },
      7: { instruments: ['snare'], velocity: 0.55 },
      8: { instruments: ['kick', 'hihat'], velocity: 0.9 },
      10: { instruments: ['hihat'], velocity: 0.5 },
      12: { instruments: ['snare', 'hihat'], velocity: 0.85 },
      14: { instruments: ['snare'], velocity: 0.5 },
    },
  },
  folk_swing: {
    stepsPerBeat: 2,
    totalSteps: 8,
    swingRatio: 0.16,
    steps: {
      0: { instruments: ['kick', 'shaker'], velocity: 0.8 },
      1: { instruments: ['shaker'], velocity: 0.45 },
      2: { instruments: ['pop', 'shaker'], velocity: 0.65 },
      3: { instruments: ['shaker'], velocity: 0.4 },
      4: { instruments: ['kick', 'shaker'], velocity: 0.75 },
      5: { instruments: ['shaker'], velocity: 0.45 },
      6: { instruments: ['snare', 'shaker'], velocity: 0.6 },
      7: { instruments: ['shaker'], velocity: 0.4 },
    },
  },
  lofi_acoustic: {
    stepsPerBeat: 4,
    totalSteps: 16,
    swingRatio: 0.14,
    steps: {
      0: { instruments: ['kick', 'hihat'], velocity: 0.85 },
      2: { instruments: ['shaker'], velocity: 0.35 },
      4: { instruments: ['snare', 'hihat'], velocity: 0.7 },
      6: { instruments: ['hihat'], velocity: 0.4 },
      7: { instruments: ['kick'], velocity: 0.55 },
      8: { instruments: ['hihat'], velocity: 0.45 },
      10: { instruments: ['kick', 'shaker'], velocity: 0.75 },
      12: { instruments: ['snare', 'hihat'], velocity: 0.72 },
      14: { instruments: ['shaker'], velocity: 0.35 },
      15: { instruments: ['pop'], velocity: 0.28 },
    },
  },
  gentle_waltz: {
    stepsPerBeat: 2, // 3/4 feel (6 eighth-note steps)
    totalSteps: 6,
    steps: {
      0: { instruments: ['kick', 'shaker'], velocity: 0.8 },
      2: { instruments: ['shaker', 'pop'], velocity: 0.48 },
      4: { instruments: ['shaker', 'hihat'], velocity: 0.42 },
    },
  },
};

export function isWebAudioSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  return Boolean(win.AudioContext || win.webkitAudioContext);
}

export function createBrowserAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const Ctor = win.AudioContext || win.webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor();
}

export class DrumSynthesizer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private volume = 0.65;
  private muted = false;

  private running = false;
  private groove: DrumGrooveType = 'nursery_bounce';
  private bpm = 100;
  private currentStep = 0;
  private nextNoteTime = 0;
  private timerId: ReturnType<typeof setInterval> | null = null;

  private readonly lookaheadMs = 25;
  private readonly scheduleAheadSec = 0.12;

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
    this.noiseBuffer = this.buildNoiseBuffer(ctx);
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

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setVolume(v: number): void {
    const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0.65));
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

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.015
      );
    }
    return this.muted;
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

  public isRunning(): boolean {
    return this.running;
  }

  public setBpm(bpm: number): void {
    this.bpm = Math.max(40, Math.min(240, bpm));
  }

  public setGroove(groove: DrumGrooveType): void {
    this.groove = groove;
    this.currentStep = 0;
  }

  public start(groove: DrumGrooveType, bpm: number): void {
    this.groove = groove;
    this.bpm = Math.max(40, Math.min(240, bpm));
    this.stop();

    const ctx = this.ensureContext();
    this.running = true;
    this.currentStep = 0;

    if (!ctx) {
      // Headless / SSR-safe: mark running without creating browser timers if no AudioContext
      return;
    }

    this.nextNoteTime = ctx.currentTime + 0.03;
    this.timerId = setInterval(() => {
      this.schedulerTick();
    }, this.lookaheadMs);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentStep = 0;
  }

  public destroy(): void {
    this.stop();
    if (this.masterGain) {
      try {
        this.masterGain.disconnect();
      } catch {
        // Ignore disconnect errors during cleanup
      }
      this.masterGain = null;
    }
  }

  private schedulerTick(): void {
    if (!this.running || !this.ctx) return;
    const pattern = GROOVE_PATTERNS[this.groove];
    const secondsPerBeat = 60 / this.bpm;
    const baseStepDuration = secondsPerBeat / pattern.stepsPerBeat;

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadSec) {
      const stepIndex = this.currentStep % pattern.totalSteps;
      const step = pattern.steps[stepIndex];

      // Apply swing offset to odd-numbered subdivisions
      const swingOffset =
        pattern.swingRatio && stepIndex % 2 === 1
          ? baseStepDuration * pattern.swingRatio
          : 0;

      if (step) {
        const velocity = step.velocity ?? 0.8;
        for (const inst of step.instruments) {
          this.trigger(inst, this.nextNoteTime + swingOffset, velocity);
        }
      }

      this.nextNoteTime += baseStepDuration;
      this.currentStep = (this.currentStep + 1) % pattern.totalSteps;
    }
  }

  public trigger(instrument: DrumInstrument, when?: number, velocity = 0.85): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const t = Math.max(ctx.currentTime, when ?? ctx.currentTime);
    const vel = Math.max(0.05, Math.min(1, velocity));

    switch (instrument) {
      case 'kick':
        this.synthKick(ctx, t, vel);
        break;
      case 'snare':
        this.synthSnare(ctx, t, vel);
        break;
      case 'hihat':
        this.synthNoisePerc(ctx, t, vel, 0.04, 0.35);
        break;
      case 'shaker':
        this.synthNoisePerc(ctx, t, vel, 0.08, 0.22);
        break;
      case 'pop':
        this.synthPop(ctx, t, vel);
        break;
    }
  }

  private synthKick(ctx: AudioContext, t: number, vel: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + 0.08);

    gain.gain.setValueAtTime(0.9 * vel, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.24);
  }

  private synthSnare(ctx: AudioContext, t: number, vel: number): void {
    if (!this.masterGain) return;

    // 1) Bandpass-filtered white noise burst (1000 Hz)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1000, t);
      filter.Q.setValueAtTime(1.1, t);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.55 * vel, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.masterGain);

      noise.start(t);
      noise.stop(t + 0.14);
    }

    // 2) 180 Hz triangle body transient (0.12s decay)
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();

    body.type = 'triangle';
    body.frequency.setValueAtTime(180, t);
    body.frequency.exponentialRampToValueAtTime(95, t + 0.07);

    bodyGain.gain.setValueAtTime(0.45 * vel, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

    body.connect(bodyGain);
    bodyGain.connect(this.masterGain);

    body.start(t);
    body.stop(t + 0.13);
  }

  private synthNoisePerc(
    ctx: AudioContext,
    t: number,
    vel: number,
    decaySec: number,
    gainScale: number
  ): void {
    if (!this.masterGain || !this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7000, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainScale * vel, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + decaySec);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(t);
    noise.stop(t + decaySec + 0.02);
  }

  private synthPop(ctx: AudioContext, t: number, vel: number): void {
    if (!this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, t);
    osc.frequency.exponentialRampToValueAtTime(680, t + 0.025);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.065);

    gain.gain.setValueAtTime(0.38 * vel, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.085);
  }
}

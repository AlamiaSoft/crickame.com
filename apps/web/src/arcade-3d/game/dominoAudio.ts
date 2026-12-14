import { MelodyId, SoundsetId } from './dominoTypes';

// Lush D-Major Pentatonic frequencies spanning 3 warm octaves (preserves the original signature sound!)
const PENTATONIC_HZ = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.0, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
  1760.0, // A6
];

// Recognizable acoustic melodies in D-Major / C-Major mapped onto the same soothing instruments
const MELODY_SCALES: Record<MelodyId, number[]> = {
  PENTATONIC: PENTATONIC_HZ,
  ODE_TO_JOY: [
    369.99, 369.99, 392.0, 440.0, 440.0, 392.0, 369.99, 329.63,
    293.66, 293.66, 329.63, 369.99, 369.99, 329.63, 329.63,
    369.99, 369.99, 392.0, 440.0, 440.0, 392.0, 369.99, 329.63,
    293.66, 293.66, 329.63, 369.99, 329.63, 293.66, 293.66,
  ],
  TWINKLE: [
    293.66, 293.66, 440.0, 440.0, 493.88, 493.88, 440.0,
    392.0, 392.0, 369.99, 369.99, 329.63, 329.63, 293.66,
    440.0, 440.0, 392.0, 392.0, 369.99, 369.99, 329.63,
    440.0, 440.0, 392.0, 392.0, 369.99, 369.99, 329.63,
    587.33, 587.33, 880.0, 880.0, 987.77, 987.77, 880.0,
  ],
  CANON: [
    739.99, 659.25, 587.33, 554.37, 493.88, 440.0, 493.88, 554.37,
    587.33, 554.37, 493.88, 440.0, 392.0, 369.99, 392.0, 440.0,
    293.66, 369.99, 440.0, 392.0, 369.99, 293.66, 369.99, 329.63,
    293.66, 493.88, 587.33, 440.0, 392.0, 587.33, 659.25, 739.99,
  ],
  SYNTH_ARP: [
    293.66, 440.0, 587.33, 739.99, 880.0, 739.99, 587.33, 440.0,
    329.63, 493.88, 659.25, 880.0, 987.77, 880.0, 659.25, 493.88,
    369.99, 587.33, 739.99, 987.77, 1174.66, 987.77, 739.99, 587.33,
  ],
  WALTZ: [
    293.66, 440.0, 587.33, 329.63, 493.88, 659.25,
    369.99, 587.33, 739.99, 440.0, 659.25, 880.0,
    493.88, 739.99, 987.77, 587.33, 880.0, 1174.66,
    659.25, 987.77, 1318.51, 739.99, 1174.66, 1479.98,
  ],
};

const BELL_CHORDS: number[][] = [
  [293.66, 440.0, 587.33, 739.99], // D major
  [329.63, 493.88, 659.25, 880.0], // Em7
  [369.99, 587.33, 739.99, 987.77], // Dmaj7 / F#m
  [440.0, 659.25, 880.0, 1174.66], // A6sus4
];

class DominoAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private mediaDest: MediaStreamAudioDestinationNode | null = null;
  private enabled = true;
  private soundset: SoundsetId = 'MARIMBA';
  private melody: MelodyId = 'PENTATONIC';

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getOutput(ctx: AudioContext): AudioNode {
    if (!this.masterGain) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 1;
      this.masterGain.connect(ctx.destination);
      if (typeof ctx.createMediaStreamDestination === 'function') {
        try {
          this.mediaDest = ctx.createMediaStreamDestination();
          this.masterGain.connect(this.mediaDest);
        } catch {
          this.mediaDest = null;
        }
      }
    }
    return this.masterGain;
  }

  public getAudioStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    this.getOutput(ctx);
    return this.mediaDest ? this.mediaDest.stream : null;
  }

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  public setSoundset(set: SoundsetId): void {
    this.soundset = set;
  }

  public setMelody(melody: MelodyId): void {
    this.melody = melody;
  }

  public playDominoNote(stepIndex: number, isGolden = false, isFeverBoost = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = MELODY_SCALES[this.melody] ?? PENTATONIC_HZ;
    const baseHz = scale[Math.abs(stepIndex) % scale.length];
    const hz = isFeverBoost ? baseHz * 1.25 : baseHz;

    // Subtle crisp wooden/ceramic domino click transient
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(isFeverBoost ? 1850 : 1450, now);
    clickOsc.frequency.exponentialRampToValueAtTime(420, now + 0.022);
    clickGain.gain.setValueAtTime(0.045, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.026);
    clickOsc.connect(clickGain).connect(this.getOutput(ctx));
    clickOsc.start(now);
    clickOsc.stop(now + 0.03);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();

    if (this.soundset === 'MARIMBA') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(hz * 4, now);
      overGain.gain.setValueAtTime(0.035, now);
      overGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);
    } else if (this.soundset === 'CRYSTAL') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz * 1.5, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(hz * 3.01, now);
      overGain.gain.setValueAtTime(0.04, now);
      overGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.38);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, now);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(hz * 2, now);
      overGain.gain.setValueAtTime(0.045, now);
      overGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
    }

    if (isGolden || isFeverBoost) {
      gain.gain.setValueAtTime(0.17, now);
    }

    osc.connect(gain).connect(this.getOutput(ctx));
    overtone.connect(overGain).connect(this.getOutput(ctx));
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.58);
    overtone.stop(now + 0.42);
  }

  public playPlaceDomino(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain).connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playRotateClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.045);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playMarbleLaunch(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.14);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playBrassPing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1320].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.015);
      gain.gain.setValueAtTime(0.1, now + idx * 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(now + idx * 0.015);
      osc.stop(now + 0.26);
    });
  }

  public playSplitterFan(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.025;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playSpringBoing(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(490, now + 0.26);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain).connect(this.getOutput(ctx));
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playRainbowFever(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 739.99, 880.0, 1108.73, 1318.51].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.032;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }

  public playHintChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 987.77].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playChimeBell(chordIndex: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = BELL_CHORDS[Math.abs(chordIndex) % BELL_CHORDS.length];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.03;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.85);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.88);
    });
  }

  public playGrandFinale(isPerfect: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isPerfect
      ? [293.66, 369.99, 440.0, 587.33, 659.25, 880.0, 1174.66]
      : [293.66, 440.0, 587.33, 739.99];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.95);
      osc.connect(gain).connect(this.getOutput(ctx));
      osc.start(t);
      osc.stop(t + 0.98);
    });
  }
}

export const dominoAudio = new DominoAudioEngine();

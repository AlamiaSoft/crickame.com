/**
 * Procedural Kids Ambient Background Music Box
 * Synthesizes a gentle, calming pentatonic melody using Web Audio API.
 * Zero external audio files, completely procedural, loopable, and toddler/kid-friendly.
 */

import {
  AUDIO_SETTINGS_EVENT,
  createEarSafeMasterBus,
  getMasterVolume,
  type EarSafeMasterBus,
} from './audio';

export interface KidsMusicOptions {
  bpm?: number;
  volume?: number;
  key?: string;
}

/**
 * Kids Music Box should only auto-play on Kids Hub (/kids) and Play & Learn (/learn),
 * never on musical instrument games (/piano, /bubbles) or adult hubs/games.
 */
export function isKidsMusicBoxRoute(pathname?: string): boolean {
  const path =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '');
  const lower = path.toLowerCase().replace(/\/+$/, '') || '/';
  if (
    lower.startsWith('/piano') ||
    lower.startsWith('/bubbles') ||
    lower.startsWith('/kids/piano') ||
    lower.startsWith('/kids/bubbles')
  ) {
    return false;
  }
  return lower === '/kids' || lower === '/kids.html' || lower === '/learn' || lower === '/learn.html';
}

export class KidsMusicEngine {
  private ctx: AudioContext | null = null;
  private bus: EarSafeMasterBus | null = null;
  private isPlaying: boolean = false;
  private isMuted: boolean = false;
  private timerId: ReturnType<typeof setTimeout> | null = null;
  private stepIndex: number = 0;
  private volume: number;
  private readonly storageKey = 'gpad_kids_music_enabled';

  // Soft pentatonic music-box notes (Frequencies in Hz: C4, D4, E4, G4, A4, C5, D5, E5)
  private readonly NOTES = [
    261.63, // C4
    293.66, // D4
    329.63, // E4
    392.00, // G4
    440.00, // A4
    523.25, // C5
    587.33, // D5
    659.25, // E5
  ];

  // Whimsical 16-step pentatonic melody pattern (indices into NOTES, -1 = rest)
  private readonly MELODY_PATTERN = [
    0, 2, 4, 5, 4, 2, 3, 1,
    0, 3, 5, 7, 5, 3, 2, 0,
    1, 3, 4, 2, 0, 2, 3, 1,
    4, 5, 7, 5, 4, 2, 1, 0,
  ];

  // Bass accompaniment pattern (root notes on downbeats)
  private readonly BASS_PATTERN = [
    130.81, -1, 130.81, -1, 196.00, -1, 196.00, -1, // C3, G3
    174.61, -1, 174.61, -1, 130.81, -1, 130.81, -1, // F3, C3
    146.83, -1, 146.83, -1, 196.00, -1, 196.00, -1, // D3, G3
    174.61, -1, 196.00, -1, 130.81, -1, -1, -1,     // F3, G3, C3
  ];

  constructor(options: KidsMusicOptions = {}) {
    this.volume = options.volume ?? 0.34; // Calibrated warm mobile-audible level through ear-safe compressor

    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(this.storageKey);
        // Default music ON unless user explicitly turned it off ('false')
        this.isMuted = stored === 'false';
      } catch {
        this.isMuted = false;
      }

      window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
        if (this.bus) {
          this.bus.setGain(this.isMuted ? 0 : getMasterVolume());
        }
      });

      // Pause cleanly if the browser tab is backgrounded
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.stop();
          } else if (!this.isMuted && isKidsMusicBoxRoute()) {
            this.start();
          }
        });
      }

      // Auto-start music on first user interaction ONLY on Kids Hub & Play & Learn (never on Piano/Bubbles/Adult pages)
      if (isKidsMusicBoxRoute()) {
        const startOnGesture = () => {
          if (!this.isMuted && !this.isPlaying && isKidsMusicBoxRoute()) {
            this.start();
          }
          window.removeEventListener('pointerdown', startOnGesture);
          window.removeEventListener('keydown', startOnGesture);
        };
        window.addEventListener('pointerdown', startOnGesture, { passive: true });
        window.addEventListener('keydown', startOnGesture, { passive: true });
      }
    } else {
      this.isMuted = false;
    }
  }

  private initCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.bus = createEarSafeMasterBus(this.ctx, this.isMuted ? 0 : getMasterVolume());
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.bus) {
      this.bus.setGain(this.isMuted ? 0 : getMasterVolume());
    }
    return this.ctx;
  }

  public start(): void {
    if (this.isPlaying || this.isMuted) return;
    const ctx = this.initCtx();
    if (!ctx) return;

    this.isPlaying = true;
    this.stepIndex = 0;
    this.scheduleNextStep();
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public toggle(): boolean {
    if (this.isMuted) {
      this.isMuted = false;
      try {
        localStorage.setItem(this.storageKey, 'true');
      } catch {}
      this.start();
      return true;
    } else {
      this.isMuted = true;
      try {
        localStorage.setItem(this.storageKey, 'false');
      } catch {}
      this.stop();
      return false;
    }
  }

  public isMusicEnabled(): boolean {
    return !this.isMuted;
  }

  private scheduleNextStep(): void {
    if (!this.isPlaying) return;
    const ctx = this.ctx;
    if (!ctx) return;

    // 120ms per sixteenth note (approx 125 BPM gentle music box tempo)
    const stepDuration = 0.28; 

    // Play melody note
    const noteIdx = this.MELODY_PATTERN[this.stepIndex % this.MELODY_PATTERN.length];
    if (typeof noteIdx === 'number' && noteIdx >= 0 && noteIdx < this.NOTES.length) {
      const noteFreq = this.NOTES[noteIdx];
      if (typeof noteFreq === 'number') {
        this.playMusicBoxNote(ctx, noteFreq, ctx.currentTime, 0.45, 0.9);
      }
    }

    // Play soft bass note
    const bassFreq = this.BASS_PATTERN[this.stepIndex % this.BASS_PATTERN.length];
    if (typeof bassFreq === 'number' && bassFreq > 0) {
      this.playSoftBass(ctx, bassFreq, ctx.currentTime, 0.55);
    }

    this.stepIndex++;
    this.timerId = setTimeout(() => {
      this.scheduleNextStep();
    }, stepDuration * 1000);
  }

  private playMusicBoxNote(ctx: AudioContext, freq: number, startTime: number, duration: number, brightness: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Warm triangle music-box chime that projects clearly on mobile speakers without harshness
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    const masterGain = this.volume * brightness;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(masterGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bus ? this.bus.input : ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playSoftBass(ctx: AudioContext, freq: number, startTime: number, duration: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    const bassVolume = this.volume * 0.45;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(bassVolume, startTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bus ? this.bus.input : ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }
}

export const kidsMusic = new KidsMusicEngine();

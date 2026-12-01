/**
 * GAMEPAD Procedural Ambient BGM Engine
 *
 * Zero external audio files, 100% Web Audio procedural composition.
 * Follows `agy-game-studio/skills/procedural-music` mix headroom rules:
 * - Warm bass/pad anchored below 260 Hz so mid/high SFX always cut cleanly through
 * - Routed through the shared Ear-Safe Mobile Mastering Bus + Master Volume slider
 * - Automatically pauses when tab is backgrounded (`visibilitychange`)
 * - Opt-in by default on Play Platform hubs/puzzles (persisted in `gpad_bgm_enabled`)
 */

import {
  AUDIO_SETTINGS_EVENT,
  createEarSafeMasterBus,
  getMasterVolume,
  type EarSafeMasterBus,
} from './audio';

export type BgmMood = 'puzzle' | 'arcade' | 'kids';

export const BGM_STORAGE_KEY = 'gpad_bgm_enabled';

/**
 * Routes that run their own interactive musical audio or dedicated Kids Music Box.
 * Global platform BGM must stay silent on these routes so audio never intermingles.
 */
export function isDedicatedMusicRoute(pathname?: string): boolean {
  const path =
    pathname ??
    (typeof window !== 'undefined' ? window.location.pathname : '');
  const lower = path.toLowerCase();
  return (
    lower.startsWith('/piano') ||
    lower.startsWith('/bubbles') ||
    lower.startsWith('/kids/piano') ||
    lower.startsWith('/kids/bubbles') ||
    lower === '/kids' ||
    lower.startsWith('/kids/') ||
    lower.startsWith('/learn')
  );
}

const MOOD_SCORES: Record<
  BgmMood,
  { bpm: number; bass: number[]; arp: number[]; padVol: number; arpVol: number }
> = {
  puzzle: {
    bpm: 84,
    // Warm Cmaj7 -> Am7 -> Fmaj7 -> G6 bass (< 220 Hz)
    bass: [130.81, -1, -1, -1, 110.0, -1, -1, -1, 87.31, -1, -1, -1, 98.0, -1, -1, -1],
    arp: [329.63, -1, 392.0, 493.88, 329.63, -1, 440.0, -1, 349.23, -1, 440.0, 523.25, 392.0, -1, 329.63, -1],
    padVol: 0.24,
    arpVol: 0.14,
  },
  arcade: {
    bpm: 112,
    bass: [130.81, -1, 130.81, -1, 146.83, -1, 146.83, -1, 164.81, -1, 164.81, -1, 196.0, -1, 146.83, -1],
    arp: [523.25, 392.0, 440.0, -1, 587.33, 440.0, 523.25, -1, 659.25, 523.25, 587.33, -1, 783.99, 659.25, 523.25, -1],
    padVol: 0.22,
    arpVol: 0.15,
  },
  kids: {
    bpm: 96,
    bass: [130.81, -1, 196.0, -1, 174.61, -1, 130.81, -1, 146.83, -1, 196.0, -1, 174.61, -1, 130.81, -1],
    arp: [261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63, -1, 293.66, 392.0, 440.0, 587.33, 523.25, 440.0, 392.0, -1],
    padVol: 0.24,
    arpVol: 0.18,
  },
};

export class PlatformBgmEngine {
  private ctx: AudioContext | null = null;
  private bus: EarSafeMasterBus | null = null;
  private enabled: boolean = false;
  private playing: boolean = false;
  private mood: BgmMood = 'puzzle';
  private step: number = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly baseMixLevel = 0.55; // Keeps BGM warm & subordinate to SFX

  constructor(defaultMood: BgmMood = 'puzzle') {
    this.mood = defaultMood;
    if (typeof window !== 'undefined') {
      try {
        this.enabled = localStorage.getItem(BGM_STORAGE_KEY) === 'true';
      } catch {
        this.enabled = false;
      }

      window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
        this.syncGain();
      });

      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            this.pauseLoop();
          } else if (this.enabled && !isDedicatedMusicRoute()) {
            this.start();
          }
        });
      }

      // If user previously opted into BGM, resume seamlessly on first gesture
      // (suppressed on interactive music games like Piano & Melody Bubbles)
      const unlock = () => {
        if (this.enabled && !this.playing && !isDedicatedMusicRoute()) {
          this.start();
        }
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public getMood(): BgmMood {
    return this.mood;
  }

  public setMood(mood: BgmMood): void {
    this.mood = mood;
  }

  private syncGain(): void {
    if (this.bus) {
      this.bus.setGain(this.enabled ? this.baseMixLevel * getMasterVolume() : 0);
    }
  }

  private ensureAudio(): { ctx: AudioContext; out: GainNode } | null {
    if (typeof window === 'undefined' || getMasterVolume() <= 0.001) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.bus = createEarSafeMasterBus(this.ctx, this.baseMixLevel * getMasterVolume());
    }
    if (!this.bus) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.syncGain();
    return { ctx: this.ctx, out: this.bus.input };
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(BGM_STORAGE_KEY, String(next));
      } catch {
        /* ignore */
      }
      window.dispatchEvent(new CustomEvent(AUDIO_SETTINGS_EVENT, { detail: { bgmEnabled: next } }));
    }
    if (next) {
      this.start();
    } else {
      this.stop();
    }
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  public start(mood?: BgmMood): void {
    if (mood) this.mood = mood;
    if (!this.enabled || this.playing) return;
    if (isDedicatedMusicRoute()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.playing = true;
    this.tick();
  }

  private pauseLoop(): void {
    this.playing = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public stop(): void {
    this.pauseLoop();
    this.step = 0;
  }

  private tick(): void {
    if (!this.playing || !this.enabled) return;

    const score = MOOD_SCORES[this.mood];
    const engine = this.ensureAudio();
    if (engine) {
      try {
        const now = engine.ctx.currentTime;
        const bassHz = score.bass[this.step % score.bass.length] ?? -1;
        const arpHz = score.arp[this.step % score.arp.length] ?? -1;

        if (bassHz > 0) {
          const osc = engine.ctx.createOscillator();
          const lpf = engine.ctx.createBiquadFilter();
          const g = engine.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(bassHz, now);
          lpf.type = 'lowpass';
          lpf.frequency.value = 260; // Headroom rule: bass strictly below 260 Hz
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(score.padVol, now + 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
          osc.connect(lpf);
          lpf.connect(g);
          g.connect(engine.out);
          osc.start(now);
          osc.stop(now + 0.92);
        }

        if (arpHz > 0) {
          const osc = engine.ctx.createOscillator();
          const lpf = engine.ctx.createBiquadFilter();
          const g = engine.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(arpHz, now);
          lpf.type = 'lowpass';
          lpf.frequency.value = 1800; // Gentle velvet sparkle well below SFX brilliance
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(score.arpVol, now + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(lpf);
          lpf.connect(g);
          g.connect(engine.out);
          osc.start(now);
          osc.stop(now + 0.44);
        }
      } catch {
        /* ignore headless Web Audio errors */
      }
    }

    this.step++;
    const stepMs = Math.round((60 / score.bpm / 2) * 1000);
    this.timer = setTimeout(() => this.tick(), stepMs);
  }
}

export const platformBgm = new PlatformBgmEngine('puzzle');

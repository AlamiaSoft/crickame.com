/**
 * GAMEPAD.win — Platform-Wide 4-Track Selectable Synthwave Playlist & Dynamic Intensity Engine
 *
 * Synthesizes 4 adaptive tracks (Tier 0..3 intensity scaling) strictly via Web Audio API
 * with zero external audio assets, respecting adultSound mute & master volume settings.
 */

import { adultSound, getMasterVolume } from './audio';

export type CosmicIntensityTier = 0 | 1 | 2 | 3;

export interface CosmicSynthTrack {
  id: 'neon-nebula' | 'solar-drift' | 'hyperdrive' | 'midnight-pulsar';
  name: string;
  bpm: number;
  bassWave: OscillatorType;
  scale: readonly [number, number, number, number, number, number];
}

export const COSMIC_TRACK_PLAYLIST: readonly CosmicSynthTrack[] = [
  {
    id: 'neon-nebula',
    name: 'Neon Nebula',
    bpm: 114,
    bassWave: 'triangle',
    scale: [146.83, 174.61, 196.0, 220.0, 261.63, 293.66],
  },
  {
    id: 'solar-drift',
    name: 'Solar Drift',
    bpm: 104,
    bassWave: 'sine',
    scale: [130.81, 155.56, 174.61, 196.0, 233.08, 261.63],
  },
  {
    id: 'hyperdrive',
    name: 'Hyperdrive 128',
    bpm: 128,
    bassWave: 'sawtooth',
    scale: [164.81, 196.0, 220.0, 246.94, 293.66, 329.63],
  },
  {
    id: 'midnight-pulsar',
    name: 'Midnight Pulsar',
    bpm: 96,
    bassWave: 'triangle',
    scale: [110.0, 130.81, 146.83, 164.81, 196.0, 220.0],
  },
] as const;

export class SynthPlaylistEngine {
  private ctx: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private trackIndex = 0;
  private stepIndex = 0;
  private intensityTier: CosmicIntensityTier = 0;
  private playing = false;

  public getState(): {
    playing: boolean;
    trackIndex: number;
    track: CosmicSynthTrack;
    intensityTier: CosmicIntensityTier;
  } {
    return {
      playing: this.playing,
      trackIndex: this.trackIndex,
      track: COSMIC_TRACK_PLAYLIST[this.trackIndex] ?? COSMIC_TRACK_PLAYLIST[0]!,
      intensityTier: this.intensityTier,
    };
  }

  public setIntensityTier(tier: number): CosmicIntensityTier {
    const safe = Math.max(0, Math.min(3, Math.round(Number.isFinite(tier) ? tier : 0)));
    this.intensityTier = safe as CosmicIntensityTier;
    return this.intensityTier;
  }

  public setTrack(indexOrId: number | CosmicSynthTrack['id']): CosmicSynthTrack {
    if (typeof indexOrId === 'number') {
      const len = COSMIC_TRACK_PLAYLIST.length;
      this.trackIndex = ((Math.trunc(indexOrId) % len) + len) % len;
    } else {
      const idx = COSMIC_TRACK_PLAYLIST.findIndex((t) => t.id === indexOrId);
      if (idx >= 0) this.trackIndex = idx;
    }
    if (this.playing) {
      this.restartInterval();
    }
    return COSMIC_TRACK_PLAYLIST[this.trackIndex]!;
  }

  public nextTrack(): CosmicSynthTrack {
    return this.setTrack(this.trackIndex + 1);
  }

  public getCurrentTrackId(): CosmicSynthTrack['id'] {
    return (COSMIC_TRACK_PLAYLIST[this.trackIndex] ?? COSMIC_TRACK_PLAYLIST[0]!).id;
  }

  public start(indexOrId?: number | CosmicSynthTrack['id']): void {
    if (indexOrId !== undefined) {
      this.setTrack(indexOrId);
    }
    this.playing = true;
    if (typeof window === 'undefined' || adultSound.isMuted()) {
      return;
    }
    this.ensureAudioUnlocked();
    this.restartInterval();
  }

  public resumeIfEnabled(): void {
    if (typeof window === 'undefined' || adultSound.isMuted()) return;
    if (!this.playing || this.timer === null) {
      this.start();
    }
  }

  public syncWithAudioSettings(): void {
    if (adultSound.isMuted()) {
      if (this.timer !== null) {
        clearInterval(this.timer);
        this.timer = null;
      }
      return;
    }
    if (this.playing) {
      this.ensureAudioUnlocked();
      this.restartInterval();
    }
  }

  public stop(): void {
    this.playing = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private ensureAudioUnlocked(): boolean {
    if (typeof window === 'undefined' || adultSound.isMuted()) return false;
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
      } catch {
        return false;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  private restartInterval(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (typeof window === 'undefined') return;
    const track = COSMIC_TRACK_PLAYLIST[this.trackIndex] ?? COSMIC_TRACK_PLAYLIST[0]!;
    const stepMs = Math.max(120, Math.round((60 / track.bpm / 2) * 1000));
    this.timer = setInterval(() => this.tick(), stepMs);
  }

  private playTone(freq: number, wave: OscillatorType, durSec: number, gainPeak: number): void {
    if (!this.ctx || adultSound.isMuted()) return;
    const masterVol = Math.max(0, Math.min(1, getMasterVolume()));
    const level = Math.max(0.0005, gainPeak * masterVol);
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(level, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + durSec + 0.02);
    } catch {
      // Ignore WebAudio node limit errors
    }
  }

  private playKick(gainPeak: number): void {
    if (!this.ctx || adultSound.isMuted()) return;
    const masterVol = Math.max(0, Math.min(1, getMasterVolume()));
    const level = Math.max(0.0005, gainPeak * masterVol);
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.11);
      gain.gain.setValueAtTime(level, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.13);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.14);
    } catch {
      // Ignore WebAudio errors
    }
  }

  private tick(): void {
    if (!this.playing || adultSound.isMuted()) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    if (!this.ensureAudioUnlocked() || !this.ctx || this.ctx.state !== 'running') return;

    const tr = COSMIC_TRACK_PLAYLIST[this.trackIndex] ?? COSMIC_TRACK_PLAYLIST[0]!;
    const s = this.stepIndex % 16;
    this.stepIndex += 1;

    // Tier 0 (Base Flow): Warm bassline + melodic arpeggio
    const bassFreq = tr.scale[s % 4 === 0 ? 0 : s % 8 === 6 ? 2 : 1] ?? tr.scale[0];
    if (s % 2 === 0) {
      this.playTone(bassFreq * 0.5, tr.bassWave, 0.22, 0.032);
    }
    const arpFreq = (tr.scale[(s * 3) % tr.scale.length] ?? tr.scale[0]) * 2;
    this.playTone(arpFreq, 'sine', 0.16, 0.022);

    // Tier 1 (Momentum): Electronic kick pulse
    if (this.intensityTier >= 1 && s % 2 === 0) {
      this.playKick(this.intensityTier >= 2 ? 0.07 : 0.05);
    }

    // Tier 2 (Surge): Upper-octave counter-melody
    if (this.intensityTier >= 2 && (s % 4 === 1 || s % 4 === 3)) {
      const upperFreq = (tr.scale[(s + 2) % tr.scale.length] ?? tr.scale[0]) * 4;
      this.playTone(upperFreq, 'triangle', 0.14, 0.018);
    }

    // Tier 3 (Overdrive): Harmonic fifth shimmer
    if (this.intensityTier >= 3 && s % 4 === 0) {
      this.playTone(arpFreq * 1.5, 'sine', 0.26, 0.02);
    }
  }
}

export const cosmicPlaylist = new SynthPlaylistEngine();

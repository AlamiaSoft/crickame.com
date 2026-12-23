import { adultSound, AUDIO_SETTINGS_EVENT } from '@crickiq/game-engine';
import { MUSIC_CATALOG, type MusicTrackDefinition } from './musicCatalog';
import { renderBuiltInTrackUrl } from './musicSynthesizer';

export interface AudioSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  trackId: string;
  customTrackName: string | null;
}

const STORAGE_KEY = 'gamepad_arcade_pack_audio_v1';

class SoundEngine {
  private musicSource: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private customBlobUrl: string | null = null;
  private sfxCtx: AudioContext | null = null;
  private sfxMaster: GainNode | null = null;
  private sfxNoiseBuffer: AudioBuffer | null = null;
  private isSlowMo = false;
  private isPlayingMusic = false;
  private loadingToken = 0;
  private lastTickTime = 0;
  private duckTimeout: number | null = null;
  private visibilityMuted = false;

  public settings: AudioSettings = {
    muted: false,
    musicVolume: 0.68,
    sfxVolume: 0.78,
    trackId: MUSIC_CATALOG[0].id,
    customTrackName: null,
  };

  constructor() {
    this.loadSettings();
    if (typeof window !== 'undefined') {
      try {
        this.settings.muted = adultSound.isMuted();
      } catch {
        // Ignore if platform audio bus not ready
      }
      window.addEventListener(AUDIO_SETTINGS_EVENT, () => {
        try {
          this.setMuted(adultSound.isMuted(), true);
        } catch {
          // Ignore sync errors
        }
      });
    }
  }

  private loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AudioSettings>;
      if (typeof parsed.muted === 'boolean') this.settings.muted = parsed.muted;
      if (typeof parsed.musicVolume === 'number') {
        this.settings.musicVolume = Math.max(0, Math.min(1, parsed.musicVolume));
      }
      if (typeof parsed.sfxVolume === 'number') {
        this.settings.sfxVolume = Math.max(0, Math.min(1, parsed.sfxVolume));
      }
      if (typeof parsed.trackId === 'string' && MUSIC_CATALOG.some((t) => t.id === parsed.trackId)) {
        this.settings.trackId = parsed.trackId;
      }
    } catch {
      // Ignore storage errors
    }
  }

  private saveSettings() {
    try {
      const toSave = {
        muted: this.settings.muted,
        musicVolume: this.settings.musicVolume,
        sfxVolume: this.settings.sfxVolume,
        trackId: this.settings.trackId === 'custom' ? MUSIC_CATALOG[0].id : this.settings.trackId,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // Ignore storage errors
    }
  }

  public unlock() {
    if (!this.sfxCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const master = ctx.createGain();
        master.gain.value = this.settings.muted ? 0 : this.settings.sfxVolume;

        // Warm SFX bus: gentle upper-mid tame + soft limiter so multi-hits stay punchy & comfortable
        const warmFilter = ctx.createBiquadFilter();
        warmFilter.type = 'lowpass';
        warmFilter.frequency.value = 5200;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.ratio.value = 5;
        comp.attack.value = 0.004;
        comp.release.value = 0.09;

        master.connect(warmFilter);
        warmFilter.connect(comp);
        comp.connect(ctx.destination);

        this.sfxCtx = ctx;
        this.sfxMaster = master;

        const len = Math.floor(ctx.sampleRate * 0.4);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.sfxNoiseBuffer = buf;
      }
    }
    if (this.sfxCtx && this.sfxCtx.state === 'suspended') {
      this.sfxCtx.resume().catch(() => {});
    }
  }

  public async startMusic(trackId?: string) {
    this.unlock();
    const targetId = trackId ?? this.settings.trackId;
    this.settings.trackId = targetId;
    if (targetId !== 'custom') {
      this.settings.customTrackName = null;
    }
    this.saveSettings();
    this.isPlayingMusic = true;

    const ctx = this.sfxCtx;
    if (!ctx) return;

    const token = ++this.loadingToken;
    let sourceUrl: string | null = null;

    if (targetId === 'custom' && this.customBlobUrl) {
      sourceUrl = this.customBlobUrl;
    } else {
      const track: MusicTrackDefinition =
        MUSIC_CATALOG.find((t) => t.id === targetId) ?? MUSIC_CATALOG[0];
      if (track.src && track.src.length > 0) {
        sourceUrl = track.src[0] ?? null;
      } else if (track.builtInId) {
        sourceUrl = await renderBuiltInTrackUrl(track.builtInId);
      }
    }

    if (token !== this.loadingToken || !sourceUrl) return;

    try {
      const res = await fetch(sourceUrl);
      const arr = await res.arrayBuffer();
      if (token !== this.loadingToken) return;
      const decoded = await ctx.decodeAudioData(arr.slice(0));
      if (token !== this.loadingToken || !this.isPlayingMusic) return;

      const prevSrc = this.musicSource;
      const prevGain = this.musicGain;
      if (prevSrc && prevGain) {
        const now = ctx.currentTime;
        try {
          prevGain.gain.cancelScheduledValues(now);
          prevGain.gain.setValueAtTime(prevGain.gain.value, now);
          prevGain.gain.linearRampToValueAtTime(0, now + 0.22);
          prevSrc.stop(now + 0.24);
        } catch {
          // Already stopped
        }
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.connect(ctx.destination);

      const src = ctx.createBufferSource();
      src.buffer = decoded;
      src.loop = true;
      src.playbackRate.value = this.isSlowMo ? 0.91 : 1.0;
      src.connect(gain);
      src.start(0);

      const targetVol = this.getTargetMusicVolume();
      gain.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.36);

      this.musicSource = src;
      this.musicGain = gain;
    } catch {
      // Ignore decode/fetch errors in headless or unsupported environments
    }
  }

  public async loadCustomAudioFile(file: File): Promise<void> {
    this.unlock();
    if (this.customBlobUrl) {
      URL.revokeObjectURL(this.customBlobUrl);
    }
    this.customBlobUrl = URL.createObjectURL(file);
    this.settings.customTrackName = file.name;
    await this.startMusic('custom');
  }

  private getTargetMusicVolume(): number {
    if (this.settings.muted || this.visibilityMuted) return 0;
    return this.isSlowMo ? this.settings.musicVolume * 0.62 : this.settings.musicVolume;
  }

  public setSlowMoAudio(active: boolean) {
    if (this.isSlowMo === active) return;
    this.isSlowMo = active;
    if (!this.sfxCtx || !this.musicSource || !this.musicGain) return;
    const now = this.sfxCtx.currentTime;
    const targetVol = this.getTargetMusicVolume();
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(targetVol, now + (active ? 0.13 : 0.11));
    this.musicSource.playbackRate.setTargetAtTime(active ? 0.91 : 1.0, now, 0.04);
  }

  public duckMusicBriefly(durationMs = 150) {
    if (!this.sfxCtx || !this.musicGain || this.settings.muted || this.visibilityMuted) return;
    const base = this.getTargetMusicVolume();
    const now = this.sfxCtx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, now);
    this.musicGain.gain.linearRampToValueAtTime(base * 0.72, now + 0.03);
    if (this.duckTimeout !== null) window.clearTimeout(this.duckTimeout);
    this.duckTimeout = window.setTimeout(() => {
      if (this.sfxCtx && this.musicGain) {
        const end = this.sfxCtx.currentTime;
        this.musicGain.gain.cancelScheduledValues(end);
        this.musicGain.gain.setValueAtTime(this.musicGain.gain.value, end);
        this.musicGain.gain.linearRampToValueAtTime(this.getTargetMusicVolume(), end + 0.14);
      }
      this.duckTimeout = null;
    }, durationMs);
  }

  public setMuted(muted: boolean, fromExternalBus = false) {
    this.settings.muted = muted;
    if (this.sfxMaster && this.sfxCtx) {
      this.sfxMaster.gain.setTargetAtTime(
        muted || this.visibilityMuted ? 0 : this.settings.sfxVolume,
        this.sfxCtx.currentTime,
        0.02
      );
    }
    if (this.musicGain && this.sfxCtx) {
      this.musicGain.gain.setTargetAtTime(this.getTargetMusicVolume(), this.sfxCtx.currentTime, 0.02);
    }
    if (!fromExternalBus) {
      try {
        adultSound.setMuted(muted);
      } catch {
        // Ignore if bus absent
      }
    }
    this.saveSettings();
  }

  public toggleMute(): boolean {
    this.setMuted(!this.settings.muted);
    return this.settings.muted;
  }

  public setMusicVolume(vol: number) {
    this.settings.musicVolume = Math.max(0, Math.min(1, vol));
    if (this.musicGain && this.sfxCtx && !this.settings.muted && !this.visibilityMuted) {
      this.musicGain.gain.setTargetAtTime(this.getTargetMusicVolume(), this.sfxCtx.currentTime, 0.02);
    }
    this.saveSettings();
  }

  public setSfxVolume(vol: number) {
    this.settings.sfxVolume = Math.max(0, Math.min(1, vol));
    if (this.sfxMaster && this.sfxCtx && !this.settings.muted && !this.visibilityMuted) {
      this.sfxMaster.gain.setTargetAtTime(this.settings.sfxVolume, this.sfxCtx.currentTime, 0.02);
    }
    this.saveSettings();
  }

  // --- Synthesized Warm Tactile SFX ---

  public playAimTick(powerRatio: number) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const now = performance.now();
    if (now - this.lastTickTime < 75) return;
    this.lastTickTime = now;

    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    const baseFreq = 260 + powerRatio * 240;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, t + 0.028);

    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  public playWhistlePause(chainStep = 0) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const pentatonic = [0, 2, 4, 7, 9, 12, 14];
    const semi = pentatonic[Math.min(chainStep, pentatonic.length - 1)];
    const base = 740 * Math.pow(2, semi / 12);

    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.88, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.06, t + 0.14);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playWhistleFlick(chainStep = 0) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const pentatonic = [0, 2, 4, 7, 9, 12, 14, 16];
    const semi = pentatonic[Math.min(chainStep, pentatonic.length - 1)];
    const base = 880 * Math.pow(2, semi / 12);

    const osc = this.sfxCtx.createOscillator();
    const harmonic = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    const hg = this.sfxCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(base * 0.82, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.24, t + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 1.08, t + 0.24);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(base * 1.64, t);
    harmonic.frequency.exponentialRampToValueAtTime(base * 2.48, t + 0.11);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

    hg.gain.setValueAtTime(0.001, t);
    hg.gain.linearRampToValueAtTime(0.06, t + 0.025);
    hg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

    osc.connect(g);
    harmonic.connect(hg);
    g.connect(this.sfxMaster);
    hg.connect(this.sfxMaster);

    osc.start(t);
    harmonic.start(t);
    osc.stop(t + 0.27);
    harmonic.stop(t + 0.21);
  }

  public playDash(powerRatio: number) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    // Low-mid air whoosh
    if (this.sfxNoiseBuffer) {
      const noise = this.sfxCtx.createBufferSource();
      noise.buffer = this.sfxNoiseBuffer;
      const bp = this.sfxCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 + powerRatio * 340, t);
      bp.frequency.exponentialRampToValueAtTime(1450, t + 0.09);
      bp.frequency.exponentialRampToValueAtTime(280, t + 0.19);
      bp.Q.value = 1.2;

      const g = this.sfxCtx.createGain();
      g.gain.setValueAtTime(0.24 + powerRatio * 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      noise.connect(bp);
      bp.connect(g);
      g.connect(this.sfxMaster);
      noise.start(t);
      noise.stop(t + 0.21);
    }

    // Punchy launch body
    const osc = this.sfxCtx.createOscillator();
    const og = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195 + powerRatio * 80, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.12);
    og.gain.setValueAtTime(0.24, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(og);
    og.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  public playHit(combo: number, heavy = false) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(heavy ? 180 : 110);

    // Sub punch thud
    const sub = this.sfxCtx.createOscillator();
    const sg = this.sfxCtx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 170 : 145, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    sg.gain.setValueAtTime(heavy ? 0.55 : 0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    sub.connect(sg);
    sg.connect(this.sfxMaster);
    sub.start(t);
    sub.stop(t + 0.16);

    // Harmonic crack scaled gently with combo
    const pentatonic = [0, 2, 4, 7, 9, 12, 14, 16];
    const semitone = pentatonic[Math.min(combo, pentatonic.length - 1)];
    const freq = 330 * Math.pow(2, semitone / 12);
    const tone = this.sfxCtx.createOscillator();
    const tg = this.sfxCtx.createGain();
    tone.type = 'triangle';
    tone.frequency.setValueAtTime(freq, t);
    tone.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.09);
    tg.gain.setValueAtTime(0.22, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    tone.connect(tg);
    tg.connect(this.sfxMaster);
    tone.start(t);
    tone.stop(t + 0.11);
  }

  public playShieldClang() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [520, 795, 1180].forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.94, t + 0.16);
      g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playPillarBounce() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.085);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playRingOut(combo: number) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(170);

    // Rewarding ascending double chime
    const pentatonic = [0, 2, 4, 7, 9, 12, 14, 16];
    const baseSemi = pentatonic[Math.min(combo, pentatonic.length - 1)];
    const notes = [440 * Math.pow(2, baseSemi / 12), 440 * Math.pow(2, (baseSemi + 7) / 12)];

    notes.forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const start = t + i * 0.055;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.24, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playPlayerHurt() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(220);

    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.22);

    const lp = this.sfxCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 540;

    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  public playWaveClear() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const chord = [293.66, 369.99, 440, 587.33]; // D major 9 warmth
    chord.forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const start = t + idx * 0.065;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.18, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }

  public playUpgradePick() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.045;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.22);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.24);
    });
  }

  public playGameOver() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [330, 293.66, 220].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.12;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.2, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.42);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.45);
    });
  }

  public playWallSlam() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(180);

    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.18);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.21);

    if (this.sfxNoiseBuffer) {
      const n = this.sfxCtx.createBufferSource();
      n.buffer = this.sfxNoiseBuffer;
      const lp = this.sfxCtx.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 920;
      const ng = this.sfxCtx.createGain();
      ng.gain.setValueAtTime(0.28, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxMaster);
      n.start(t);
      n.stop(t + 0.15);
    }
  }

  public playExplosion() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(250);

    const sub = this.sfxCtx.createOscillator();
    const sg = this.sfxCtx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.32);
    sg.gain.setValueAtTime(0.62, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    sub.connect(sg);
    sg.connect(this.sfxMaster);
    sub.start(t);
    sub.stop(t + 0.36);

    if (this.sfxNoiseBuffer) {
      const n = this.sfxCtx.createBufferSource();
      n.buffer = this.sfxNoiseBuffer;
      const lp = this.sfxCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, t);
      lp.frequency.exponentialRampToValueAtTime(240, t + 0.34);
      const ng = this.sfxCtx.createGain();
      ng.gain.setValueAtTime(0.42, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      n.connect(lp);
      lp.connect(ng);
      ng.connect(this.sfxMaster);
      n.start(t);
      n.stop(t + 0.38);
    }
  }

  public playNovaBurst() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(280);

    // Rising resonant harmonic chord + sub boom
    const sub = this.sfxCtx.createOscillator();
    const sg = this.sfxCtx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, t);
    sub.frequency.exponentialRampToValueAtTime(40, t + 0.36);
    sg.gain.setValueAtTime(0.6, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    sub.connect(sg);
    sg.connect(this.sfxMaster);
    sub.start(t);
    sub.stop(t + 0.4);

    [392, 587.33, 783.99].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.24);
      g.gain.setValueAtTime(0.16 - i * 0.02, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playPickup(isHeal: boolean) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const notes = isHeal ? [523.25, 659.25, 783.99] : [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + idx * 0.045;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.17, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.2);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.22);
    });
  }

  public playChargeReady() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(780, t + 0.09);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  // --- Skyburst 2.5D Turret SFX ---

  public playTurretFire(mode: 'standard' | 'spread' | 'frost' | 'rail', fever = false) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    if (mode === 'rail') {
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.16);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(t);
      osc.stop(t + 0.19);
      return;
    }

    // Punchy warm anti-air flak cannon thump
    const sub = this.sfxCtx.createOscillator();
    const sg = this.sfxCtx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(fever ? 195 : 155, t);
    sub.frequency.exponentialRampToValueAtTime(48, t + 0.1);
    sg.gain.setValueAtTime(0.38, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    sub.connect(sg);
    sg.connect(this.sfxMaster);
    sub.start(t);
    sub.stop(t + 0.13);

    if (this.sfxNoiseBuffer) {
      const n = this.sfxCtx.createBufferSource();
      n.buffer = this.sfxNoiseBuffer;
      const bp = this.sfxCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = mode === 'frost' ? 2100 : 1200;
      bp.Q.value = 1.1;
      const ng = this.sfxCtx.createGain();
      ng.gain.setValueAtTime(0.22, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxMaster);
      n.start(t);
      n.stop(t + 0.1);
    }
  }

  public playAirburstPop(hitCount: number, streak: number) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    if (hitCount <= 0) {
      // Soft muffled mid-air flak puff on miss
      if (this.sfxNoiseBuffer) {
        const n = this.sfxCtx.createBufferSource();
        n.buffer = this.sfxNoiseBuffer;
        const lp = this.sfxCtx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 720;
        const ng = this.sfxCtx.createGain();
        ng.gain.setValueAtTime(0.14, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        n.connect(lp);
        lp.connect(ng);
        ng.connect(this.sfxMaster);
        n.start(t);
        n.stop(t + 0.095);
      }
      return;
    }

    // Crisp gratifying pop + ascending harmonic chime based on streak & multi-hit
    const pentatonic = [0, 2, 4, 7, 9, 12, 14, 16, 19];
    const semi = pentatonic[Math.min(streak, pentatonic.length - 1)];
    const baseFreq = 392 * Math.pow(2, semi / 12);

    const tones = hitCount >= 2 ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5] : [baseFreq];
    tones.forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.038;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, s);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, s + 0.09);
      g.gain.setValueAtTime(0.22, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.22);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.24);
    });
  }

  public playDovePenalty() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [311, 233].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.08;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.18, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.18);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.2);
    });
  }

  public playFeverStart() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(220);
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.055;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.2, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.34);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.36);
    });
  }

  public playLightningChain() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    this.duckMusicBriefly(200);
    [680, 1020, 1360].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + i * 0.03;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, s);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.48, s + 0.14);
      const lp = this.sfxCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.14, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.16);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.17);
    });
  }

  public playMeteorSplit() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.12);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playBossShatter() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    this.playExplosion();
    const t = this.sfxCtx.currentTime;
    [330, 440, 659.25].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const s = t + 0.06 + i * 0.05;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.2, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.35);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.38);
    });
  }

  // --- Mela Shot (Street-Hawker Air-Rifle Board) SFX ---

  public playAirRifleShot() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    // Spring-piston pneumatic thwack
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, t);
    osc.frequency.exponentialRampToValueAtTime(72, t + 0.065);
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.08);

    // Crisp air puff crack
    if (this.sfxNoiseBuffer) {
      const n = this.sfxCtx.createBufferSource();
      n.buffer = this.sfxNoiseBuffer;
      const bp = this.sfxCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1850;
      bp.Q.value = 1.4;
      const ng = this.sfxCtx.createGain();
      ng.gain.setValueAtTime(0.32, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(this.sfxMaster);
      n.start(t);
      n.stop(t + 0.06);
    }
  }

  public playBalloonPop() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    if (this.sfxNoiseBuffer) {
      const n = this.sfxCtx.createBufferSource();
      n.buffer = this.sfxNoiseBuffer;
      const hp = this.sfxCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 950;
      const ng = this.sfxCtx.createGain();
      ng.gain.setValueAtTime(0.65, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
      n.connect(hp);
      hp.connect(ng);
      ng.connect(this.sfxMaster);
      n.start(t);
      n.stop(t + 0.055);
    }

    const snap = this.sfxCtx.createOscillator();
    const sg = this.sfxCtx.createGain();
    snap.type = 'sine';
    snap.frequency.setValueAtTime(520, t);
    snap.frequency.exponentialRampToValueAtTime(110, t + 0.04);
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    snap.connect(sg);
    sg.connect(this.sfxMaster);
    snap.start(t);
    snap.stop(t + 0.05);
  }

  public playPlasticSnap() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;

    // Hollow molded plastic clack!
    [760, 1180].forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'square';
      const s = t + idx * 0.018;
      osc.frequency.setValueAtTime(freq, s);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.45, s + 0.05);
      const bp = this.sfxCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      g.gain.setValueAtTime(0.24, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.06);
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.sfxMaster);
      osc.start(s);
      osc.stop(s + 0.065);
    });
  }

  public playTinDing() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [1640, 2480].forEach((freq, i) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(i === 0 ? 0.24 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playWoodThud() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.06);
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public playMelaBell() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    [880, 1318.5, 1760, 2637].forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const osc = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.16 / (idx + 1), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.58 - idx * 0.08);
      osc.connect(g);
      g.connect(this.sfxMaster);
      osc.start(t);
      osc.stop(t + 0.62);
    });
  }

  public playBonusModeStart() {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    this.duckMusicBriefly(420);
    const t = this.sfxCtx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, idx) => {
      if (!this.sfxCtx || !this.sfxMaster) return;
      const start = t + idx * 0.055;
      const osc = this.sfxCtx.createOscillator();
      const overtone = this.sfxCtx.createOscillator();
      const g = this.sfxCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + (idx === notes.length - 1 ? 0.5 : 0.28));
      osc.connect(g);
      overtone.connect(g);
      g.connect(this.sfxMaster);
      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.54);
      overtone.stop(start + 0.54);
    });
  }

  public playBonusKillTick(bonusKills: number) {
    if (this.settings.muted || !this.sfxCtx || !this.sfxMaster) return;
    const t = this.sfxCtx.currentTime;
    const osc = this.sfxCtx.createOscillator();
    const g = this.sfxCtx.createGain();
    osc.type = 'sine';
    const freq = 880 + Math.min(Math.max(0, bonusKills), 10) * 55;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, t + 0.09);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(g);
    g.connect(this.sfxMaster);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public bindLifecyclePause() {
    if (typeof document === 'undefined') return () => {};
    const onVisibility = () => {
      this.visibilityMuted = document.hidden;
      if (this.sfxCtx) {
        if (this.sfxMaster) {
          this.sfxMaster.gain.setTargetAtTime(
            this.settings.muted || this.visibilityMuted ? 0 : this.settings.sfxVolume,
            this.sfxCtx.currentTime,
            0.02
          );
        }
        if (this.musicGain) {
          this.musicGain.gain.setTargetAtTime(
            this.getTargetMusicVolume(),
            this.sfxCtx.currentTime,
            0.02
          );
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }
}

export const soundEngine = new SoundEngine();

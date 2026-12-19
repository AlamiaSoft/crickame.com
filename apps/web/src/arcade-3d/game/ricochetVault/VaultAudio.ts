class VaultAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public playLaunch(power: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 + power * 140, now);
    osc.frequency.exponentialRampToValueAtTime(520 + power * 240, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Escalating rubber-bounce & mass-doubling surge:
   * Tier 1 (2x), Tier 2 (4x), Tier 3 (8x WRECKING BALL!) gets deeper sub-bass + rising power chord.
   */
  public playBounceGrow(tier: number, isBumper: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rubber bass thump gets heavier as mass doubles
    const bass = ctx.createOscillator();
    const bGain = ctx.createGain();
    bass.type = 'sine';
    const startFreq = Math.max(85, 240 - tier * 42);
    const endFreq = Math.max(36, 95 - tier * 18);
    bass.frequency.setValueAtTime(startFreq, now);
    bass.frequency.exponentialRampToValueAtTime(endFreq, now + 0.19);
    bGain.gain.setValueAtTime(0.18 + tier * 0.045, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    bass.connect(bGain);
    bGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.24);

    // Rising growth power chime (signals 2x -> 4x -> 8x WRECKING BALL!)
    const chimeNotes = [392.0, 523.25, 659.25, 880.0];
    const freq = chimeNotes[Math.min(chimeNotes.length - 1, tier)];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isBumper ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * 0.78, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.08);
    gain.gain.setValueAtTime(isBumper ? 0.15 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // Extra cinematic bass boom when unlocking 8x WRECKING BALL!
    if (tier >= 3) {
      const boom = ctx.createOscillator();
      const boomGain = ctx.createGain();
      boom.type = 'sawtooth';
      boom.frequency.setValueAtTime(140, now);
      boom.frequency.exponentialRampToValueAtTime(42, now + 0.34);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(520, now);
      boomGain.gain.setValueAtTime(0.18, now);
      boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      boom.connect(lp);
      lp.connect(boomGain);
      boomGain.connect(ctx.destination);
      boom.start(now);
      boom.stop(now + 0.38);
    }
  }

  public playGlassCrack(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450 + Math.random() * 400, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playGlassShatter(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Sparkling high crystalline shards
    const freqs = heavy ? [1180, 1680, 2320, 2950] : [1420, 1980, 2640];
    freqs.forEach((f, idx) => {
      const start = now + idx * 0.015;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 140, start);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, start + 0.14);
      gain.gain.setValueAtTime(heavy ? 0.08 : 0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });

    // Crisp noise crunch
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1600, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.16 : 0.11, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
  }

  public playTargetClear(remaining: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = remaining === 0 ? [587.33, 880, 1174.66] : [523.25, 783.99];
    notes.forEach((f, idx) => {
      const st = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      gain.gain.setValueAtTime(0.13, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.26);
    });
  }

  public playStarUnlock(starNum: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = [659.25, 783.99, 1046.5][Math.max(0, Math.min(2, starNum - 1))];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  public playVictory(stars: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = stars >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.51] : [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      const st = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      gain.gain.setValueAtTime(0.13, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.44);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.46);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [329.63, 277.18, 220.0].forEach((f, idx) => {
      const st = now + idx * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, st);
      gain.gain.setValueAtTime(0.11, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.34);
    });
  }
}

export const vaultAudio = new VaultAudioEngine();

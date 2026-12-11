/**
 * Orbit Snap — Studio-Grade Procedural SFX + Adaptive 5-Track Synthwave Music Engine
 *
 * Designed as the reference showcase for GAMEPAD.win's upgraded audio architecture:
 * - Stereo algorithmic room reverb + shared white-noise percussive burst engine
 * - 118 BPM lookahead-scheduled adaptive synthwave soundtrack (Kick, Snare/Hats,
 *   Detuned Chord Pad, Driving Sub-Bass, & Streak-Gated Lead Arp)
 * - Automatic SFX-triggered music ducking (-4 dB smooth envelope) so gameplay
 *   transients hit cleanly without clipping
 * - Full sync with <gamepad-header> mute + Master Volume + background visibility pause
 */

const PENTATONIC_SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

// Am9 -> Fmaj7 -> Cmaj7 -> G6 chord progression (16 bars total, 4 chords x 16 steps each)
const CHORD_PROGRESSION = [
  { root: 110.0, pad: [220.0, 261.63, 329.63, 493.88], arp: [440.0, 523.25, 659.25, 987.77] }, // Am9
  { root: 87.31, pad: [174.61, 220.0, 261.63, 329.63], arp: [349.23, 440.0, 523.25, 659.25] }, // Fmaj7
  { root: 130.81, pad: [261.63, 329.63, 392.0, 493.88], arp: [523.25, 659.25, 783.99, 987.77] }, // Cmaj7
  { root: 98.0, pad: [196.0, 246.94, 293.66, 329.63], arp: [392.0, 493.88, 587.33, 659.25] }, // G6
];

const BPM = 118;
const STEP_SECONDS = 60 / BPM / 4; // 16th-note resolution (~127ms)
const LOOKAHEAD_SECONDS = 0.14;

export class OrbitStudioAudio {
  private ctx: AudioContext | null = null;
  private sfxOut: AudioNode | null = null;
  private musicBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private musicPlaying = false;
  private paused = false;
  private intensity = 1; // Maps to streak: 1=ambient groove, 2+=arp opens, 4+=full 4-on-floor drive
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

    try {
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.42;
      this.musicBus.connect(output);
    } catch {
      this.musicBus = null;
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pauseMusic();
        } else if (this.paused && !this.isMutedFn()) {
          this.resumeMusic();
        }
      });
    }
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
      const duration = 0.85;
      const length = Math.floor(this.ctx.sampleRate * duration);
      const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const channel = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          const decay = Math.pow(1 - i / length, 2.8);
          channel[i] = (Math.random() * 2 - 1) * decay;
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = impulse;
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.24;
      convolver.connect(wetGain);
      wetGain.connect(this.sfxOut);
      this.reverbNode = convolver;
      return convolver;
    } catch {
      return null;
    }
  }

  private duckMusic(dipGain = 0.22, recoverSeconds = 0.28): void {
    if (!this.ctx || !this.musicBus || !this.musicPlaying) return;
    try {
      const now = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setTargetAtTime(dipGain, now, 0.012);
      this.musicBus.gain.setTargetAtTime(0.42, now + 0.06, recoverSeconds * 0.35);
    } catch {
      /* ignore */
    }
  }

  // ==================== ADAPTIVE MUSIC SEQUENCER ====================

  public startMusic(streak = 1): void {
    this.intensity = Math.max(1, streak);
    this.paused = false;
    if (this.isMutedFn() || !this.ctx || !this.musicBus) return;
    if (this.musicPlaying) return;

    this.musicPlaying = true;
    this.nextNoteTime = this.ctx.currentTime + 0.04;
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => this.schedulerTick(), 25);
    this.schedulerTick();
  }

  public setIntensity(streak: number): void {
    this.intensity = Math.max(1, streak);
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
    if (!this.paused || this.isMutedFn()) return;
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

  private schedulerTick(): void {
    if (!this.musicPlaying || !this.ctx || !this.musicBus || this.isMutedFn()) return;
    while (this.nextNoteTime < this.ctx.currentTime + LOOKAHEAD_SECONDS) {
      this.scheduleStep(this.step, this.nextNoteTime);
      this.nextNoteTime += STEP_SECONDS;
      this.step = (this.step + 1) % 64;
    }
  }

  private scheduleStep(step: number, time: number): void {
    if (!this.ctx || !this.musicBus) return;
    const stepInBar = step % 16;
    const chord = CHORD_PROGRESSION[Math.floor(step / 16) % CHORD_PROGRESSION.length]!;
    const out = this.musicBus;
    const rev = this.getReverbSend();

    // 1. Kick drum (4-on-floor when intensity >= 2, sparse ambient kick on step 1)
    const kickHit =
      stepInBar === 0 ||
      (this.intensity >= 2 && (stepInBar === 4 || stepInBar === 8 || stepInBar === 12)) ||
      (this.intensity === 1 && stepInBar === 8);
    if (kickHit) {
      this.triggerKick(time, out);
    }

    // 2. Snare on beats 2 & 4 (stepInBar === 4, 12) once streak >= 2
    if (this.intensity >= 2 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, out);
    }

    // 3. Crisp closed 16th hi-hats (offbeats early, full groove at streak >= 3)
    if (stepInBar % 2 === 1 && (this.intensity >= 3 || stepInBar % 4 === 2)) {
      this.triggerHiHat(time, out, stepInBar % 4 === 3 ? 0.11 : 0.06);
    }

    // 4. Warm Detuned Space Pad on beat 1 of each bar
    if (stepInBar === 0) {
      chord.pad.forEach((freq, idx) => {
        this.triggerPadVoice(time, freq, idx % 2 === 0 ? -5 : 5, STEP_SECONDS * 15.5, out, rev);
      });
    }

    // 5. Driving Octave Synth Bass (8th notes)
    if (stepInBar % 2 === 0) {
      const octaveBoost = stepInBar % 4 === 2 && this.intensity >= 2 ? 2 : 1;
      this.triggerBassNote(time, chord.root * octaveBoost, STEP_SECONDS * 1.65, out);
    }

    // 6. Adaptive Space Arp Lead (unlocks cleanly at streak >= 2, sparkles octave at >= 5)
    if (this.intensity >= 2 && stepInBar % 2 === 0) {
      const noteFreq = chord.arp[(stepInBar / 2) % chord.arp.length]!;
      const sparkle = this.intensity >= 5 && stepInBar % 4 === 2 ? 2 : 1;
      this.triggerArpPluck(time, noteFreq * sparkle, STEP_SECONDS * 1.4, out, rev);
    }
  }

  private triggerKick(time: number, out: AudioNode): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.46, time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(g);
    g.connect(out);
    osc.start(time);
    osc.stop(time + 0.19);
  }

  private triggerSnare(time: number, out: AudioNode): void {
    const ctx = this.ctx!;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1900, time);
    bp.Q.value = 0.85;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.22, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(time);
    src.stop(time + 0.15);
  }

  private triggerHiHat(time: number, out: AudioNode, peakGain: number): void {
    const ctx = this.ctx!;
    const buf = this.getNoiseBuffer();
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(6500, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(out);
    src.start(time);
    src.stop(time + 0.05);
  }

  private triggerPadVoice(
    time: number,
    freq: number,
    detuneCents: number,
    duration: number,
    out: AudioNode,
    rev: ConvolverNode | null
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    osc.detune.setValueAtTime(detuneCents, time);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(950, time);
    g.gain.setValueAtTime(0.0005, time);
    g.gain.linearRampToValueAtTime(0.048, time + 0.25);
    g.gain.setValueAtTime(0.048, time + duration * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0005, time + duration);
    osc.connect(lpf);
    lpf.connect(g);
    g.connect(out);
    if (rev) g.connect(rev);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private triggerBassNote(time: number, freq: number, duration: number, out: AudioNode): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const lpf = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(520, time);
    lpf.frequency.exponentialRampToValueAtTime(190, time + duration);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.18, time + 0.008);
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
    out: AudioNode,
    rev: ConvolverNode | null
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.001, time);
    g.gain.linearRampToValueAtTime(0.11, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    osc.connect(g);
    g.connect(out);
    if (rev) g.connect(rev);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  // ==================== LAYERED STUDIO SFX ====================

  public playLaunch(boosted = false): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const now = ctx.currentTime;
    this.duckMusic(0.28, 0.18);

    // Layer 1: Punchy sub-thump impulse
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(48, now + 0.12);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.38, now + 0.006);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.14);

    // Layer 2: Rising thruster synth sweep
    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = boosted ? 'sawtooth' : 'triangle';
    sweep.frequency.setValueAtTime(boosted ? 310 : 230, now);
    sweep.frequency.exponentialRampToValueAtTime(boosted ? 860 : 540, now + 0.15);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(boosted ? 0.28 : 0.22, now + 0.015);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sweep.connect(sweepGain);
    sweepGain.connect(out);
    sweep.start(now);
    sweep.stop(now + 0.19);

    // Layer 3: Filtered noise jet transient
    const buf = this.getNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1200, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.14);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      src.start(now);
      src.stop(now + 0.17);
    }
  }

  public playSnap(perfect: boolean, streak: number): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;
    this.duckMusic(0.22, 0.25);

    const idx = Math.min(PENTATONIC_SCALE.length - 1, Math.max(0, streak - 1));
    const rootFreq = PENTATONIC_SCALE[idx]!;

    // Layer 1: Tactile dock lock thud
    const lock = ctx.createOscillator();
    const lockG = ctx.createGain();
    lock.type = 'sine';
    lock.frequency.setValueAtTime(185, now);
    lock.frequency.exponentialRampToValueAtTime(72, now + 0.09);
    lockG.gain.setValueAtTime(0.001, now);
    lockG.gain.linearRampToValueAtTime(0.34, now + 0.005);
    lockG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    lock.connect(lockG);
    lockG.connect(out);
    lock.start(now);
    lock.stop(now + 0.12);

    // Layer 2: Crystal FM Bell Pluck
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modG = ctx.createGain();
    const carG = ctx.createGain();
    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(rootFreq, now);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(rootFreq * 2, now);
    modG.gain.setValueAtTime(perfect ? 190 : 95, now);
    modG.gain.exponentialRampToValueAtTime(1, now + 0.22);
    carG.gain.setValueAtTime(0.001, now);
    carG.gain.linearRampToValueAtTime(perfect ? 0.36 : 0.28, now + 0.008);
    carG.gain.exponentialRampToValueAtTime(0.001, now + (perfect ? 0.38 : 0.24));
    mod.connect(modG);
    modG.connect(carrier.frequency);
    carrier.connect(carG);
    carG.connect(out);
    if (rev) carG.connect(rev);
    mod.start(now);
    carrier.start(now);
    mod.stop(now + 0.4);
    carrier.stop(now + 0.4);

    // Layer 3: Sparkle fifth + octave shimmer on Perfect Snap
    if (perfect) {
      [1.5, 2.0].forEach((mult, i) => {
        const t = now + 0.035 + i * 0.035;
        const sh = ctx.createOscillator();
        const sg = ctx.createGain();
        sh.type = 'sine';
        sh.frequency.setValueAtTime(rootFreq * mult, t);
        sg.gain.setValueAtTime(0.001, t);
        sg.gain.linearRampToValueAtTime(0.22 - i * 0.04, t + 0.01);
        sg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        sh.connect(sg);
        sg.connect(out);
        if (rev) sg.connect(rev);
        sh.start(t);
        sh.stop(t + 0.36);
      });
    }
  }

  public playGraze(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;

    [660, 990].forEach((base, idx) => {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 2, now + 0.19);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200, now);
      bp.Q.value = 1.6;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.24 : 0.16, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
      if (rev) g.connect(rev);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  public playCrash(): void {
    this.stopMusic();
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;

    // Layer 1: Deep cinematic sub-drop
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.45);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.48, now + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + 0.5);

    // Layer 2: Filtered impact burst
    const buf = this.getNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      lpf.frequency.setValueAtTime(2400, now);
      lpf.frequency.exponentialRampToValueAtTime(180, now + 0.42);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.32, now + 0.006);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      src.connect(lpf);
      lpf.connect(ng);
      ng.connect(out);
      if (rev) ng.connect(rev);
      src.start(now);
      src.stop(now + 0.46);
    }

    // Layer 3: Descending synth power-down
    const down = ctx.createOscillator();
    const dg = ctx.createGain();
    down.type = 'sawtooth';
    down.frequency.setValueAtTime(310, now);
    down.frequency.exponentialRampToValueAtTime(65, now + 0.38);
    dg.gain.setValueAtTime(0.001, now);
    dg.gain.linearRampToValueAtTime(0.22, now + 0.01);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    down.connect(dg);
    dg.connect(out);
    down.start(now);
    down.stop(now + 0.42);
  }

  public playDuelWin(): void {
    if (!this.ctx || !this.sfxOut || this.isMutedFn()) return;
    const ctx = this.ctx;
    const out = this.sfxOut;
    const rev = this.getReverbSend();
    const now = ctx.currentTime;
    this.duckMusic(0.16, 0.5);

    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === fanfare.length - 1 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.28, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g);
      g.connect(out);
      if (rev) g.connect(rev);
      osc.start(t);
      osc.stop(t + 0.47);
    });
  }
}

export const orbitStudioAudio = new OrbitStudioAudio();

/**
 * Offline warm-mastered soundtrack synthesizer.
 * Renders seamless stereo WAV Blob URLs so Howler.js plays loud, punchy,
 * ear-friendly music reliably across Android Chrome, desktop, and iOS Safari.
 */

export type BuiltInTrackId = 'sunstone' | 'obsidian' | 'citadel';

interface TrackRecipe {
  bpm: number;
  bars: number;
  chords: number[][]; // MIDI notes per bar (loops every 4 bars)
  bassPattern: (number | null)[]; // 16th-note offsets relative to bar root
  leadPattern: (number | null)[]; // 16th-note MIDI notes over 2 bars (32 steps)
  kickSteps: number[]; // 16th steps per bar
  snareSteps: number[];
  hatSteps: number[];
  padWarmthHz: number;
  leadWarmthHz: number;
}

const TRACK_RECIPES: Record<BuiltInTrackId, TrackRecipe> = {
  sunstone: {
    bpm: 120,
    bars: 8,
    // D Dorian warm upbeat groove: Dm9 -> G13 -> BbMaj7 -> A7sus4
    chords: [
      [50, 57, 60, 64],
      [55, 59, 62, 64],
      [46, 53, 57, 62],
      [45, 52, 55, 62],
    ],
    bassPattern: [0, null, null, 0, null, null, 7, null, 0, null, 12, null, 10, null, 7, null],
    leadPattern: [
      74, null, null, 72, null, 69, null, null,
      67, null, 69, null, 72, null, null, null,
      74, null, 77, null, 76, null, 72, null,
      69, null, null, 67, null, 69, null, null,
    ],
    kickSteps: [0, 6, 8, 14],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    padWarmthHz: 1550,
    leadWarmthHz: 2400,
  },
  obsidian: {
    bpm: 114,
    bars: 8,
    // A minor deep tactile groove: Am9 -> Fmaj7 -> Dm9 -> Em7
    chords: [
      [45, 52, 55, 59],
      [41, 48, 52, 57],
      [50, 57, 60, 64],
      [40, 47, 50, 55],
    ],
    bassPattern: [0, null, 0, null, null, 7, null, 0, null, null, 10, null, 7, null, null, 5],
    leadPattern: [
      69, null, null, 72, null, null, 71, null,
      67, null, null, 64, null, null, null, null,
      69, null, 72, null, 76, null, 74, null,
      71, null, null, 69, null, null, 67, null,
    ],
    kickSteps: [0, 3, 8, 11],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    padWarmthHz: 1250,
    leadWarmthHz: 2050,
  },
  citadel: {
    bpm: 126,
    bars: 8,
    // F# minor driving arena pulse: F#m7 -> Dmaj7 -> Bm7 -> C#m7
    chords: [
      [42, 49, 52, 57],
      [50, 54, 57, 61],
      [47, 54, 57, 62],
      [49, 56, 59, 64],
    ],
    bassPattern: [0, null, 12, null, 0, null, 12, 7, 0, null, 12, null, 10, null, 7, null],
    leadPattern: [
      73, null, 76, null, 78, null, null, 76,
      73, null, 71, null, 69, null, null, null,
      73, null, 76, null, 81, null, 78, null,
      76, null, 73, null, 71, null, null, null,
    ],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14, 15],
    padWarmthHz: 1700,
    leadWarmthHz: 2600,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function makeSoftClipCurve(amount = 1.4): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function encodeAudioBufferToWavBlobUrl(buffer: AudioBuffer): string {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  // Peak normalize softly to -1.2 dBFS (~0.87) for consistent loud-but-clean output
  const channels: Float32Array[] = [];
  let maxPeak = 0.001;
  for (let c = 0; c < numChannels; c++) {
    const ch = buffer.getChannelData(c);
    channels.push(ch);
    for (let i = 0; i < numFrames; i++) {
      const a = Math.abs(ch[i]);
      if (a > maxPeak) maxPeak = a;
    }
  }
  const normGain = Math.min(1.6, 0.87 / maxPeak);

  // Micro 5ms crossfade at loop boundaries to guarantee click-free looping
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.005), Math.floor(numFrames / 8));

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    let env = 1;
    if (i < fadeSamples) env = i / fadeSamples;
    else if (i > numFrames - fadeSamples) env = (numFrames - i) / fadeSamples;

    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i] * normGain * env));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

const renderedCache = new Map<BuiltInTrackId, string>();

export async function renderBuiltInTrackUrl(trackId: BuiltInTrackId): Promise<string> {
  const existing = renderedCache.get(trackId);
  if (existing) return existing;

  const recipe = TRACK_RECIPES[trackId];
  const sampleRate = 22050; // Crisp, super fast offline render, naturally gentle above 11kHz
  const beatDur = 60 / recipe.bpm;
  const stepDur = beatDur / 4;
  const barDur = beatDur * 4;
  const totalDur = barDur * recipe.bars;
  const totalSamples = Math.floor(totalDur * sampleRate);

  const ctx = new OfflineAudioContext(2, totalSamples, sampleRate);

  // Ear-friendly mastering chain:
  // 1) Sub-rumble HPF (44Hz) -> tight on phone speakers
  // 2) Upper-mid fatigue dip (3.2kHz, -3.5dB) -> zero harshness at loud volume
  // 3) Silky high-shelf (-2.5dB at 6.5kHz)
  // 4) Soft analog saturation + DynamicsCompressor for punchy loudness
  const masterBus = ctx.createGain();
  masterBus.gain.value = 0.85;

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.value = 44;
  hpf.Q.value = 0.7;

  const fatigueDip = ctx.createBiquadFilter();
  fatigueDip.type = 'peaking';
  fatigueDip.frequency.value = 3200;
  fatigueDip.Q.value = 1.1;
  fatigueDip.gain.value = -3.8;

  const highSmooth = ctx.createBiquadFilter();
  highSmooth.type = 'highshelf';
  highSmooth.frequency.value = 6400;
  highSmooth.gain.value = -2.8;

  const saturator = ctx.createWaveShaper();
  saturator.curve = makeSoftClipCurve(1.35);
  saturator.oversample = '2x';

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 10;
  compressor.ratio.value = 4.2;
  compressor.attack.value = 0.008;
  compressor.release.value = 0.14;

  masterBus.connect(hpf);
  hpf.connect(fatigueDip);
  fatigueDip.connect(highSmooth);
  highSmooth.connect(saturator);
  saturator.connect(compressor);
  compressor.connect(ctx.destination);

  const noiseBuffer = createNoiseBuffer(ctx, 0.35);

  // Schedule all bars
  for (let bar = 0; bar < recipe.bars; bar++) {
    const barStart = bar * barDur;
    const chord = recipe.chords[bar % recipe.chords.length];
    const rootMidi = chord[0];
    const secondHalfBoost = bar >= 4;

    // 1. Warm Rhodes-style electric piano chord pad (struck on beat 1 & gentle swell on beat 3)
    const chordHits = [0, 2.5];
    for (const beatOffset of chordHits) {
      const t = barStart + beatOffset * beatDur;
      const dur = beatOffset === 0 ? beatDur * 2.35 : beatDur * 1.45;
      chord.forEach((midi, idx) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        const pan = ctx.createStereoPanner();

        osc.type = 'triangle';
        osc.frequency.value = midiToFreq(midi);
        overtone.type = 'sine';
        overtone.frequency.value = midiToFreq(midi + 12);

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.setValueAtTime(0.18, t);
        overtoneGain.gain.exponentialRampToValueAtTime(0.015, t + Math.min(0.45, dur));

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(recipe.padWarmthHz, t);
        filter.frequency.exponentialRampToValueAtTime(620, t + dur);

        const vel = beatOffset === 0 ? 0.105 : 0.07;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vel, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

        pan.pan.value = (idx - 1.5) * 0.22;

        osc.connect(filter);
        overtone.connect(overtoneGain);
        overtoneGain.connect(filter);
        filter.connect(gain);
        gain.connect(pan);
        pan.connect(masterBus);

        osc.start(t);
        overtone.start(t);
        osc.stop(t + dur + 0.02);
        overtone.stop(t + dur + 0.02);
      });
    }

    // 2. Rounded punchy bassline (sine sub + filtered triangle body)
    for (let step = 0; step < 16; step++) {
      const offset = recipe.bassPattern[step];
      if (offset === null) continue;
      const t = barStart + step * stepDur;
      const dur = stepDur * 1.65;
      const freq = midiToFreq(rootMidi - 12 + offset);

      const sub = ctx.createOscillator();
      const body = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      sub.type = 'sine';
      sub.frequency.value = freq;
      body.type = 'triangle';
      body.frequency.value = freq * 2;

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(640, t);
      filter.frequency.exponentialRampToValueAtTime(220, t + dur);

      const subGain = ctx.createGain();
      subGain.gain.value = 0.72;
      const bodyGain = ctx.createGain();
      bodyGain.gain.value = 0.28;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

      sub.connect(subGain);
      body.connect(bodyGain);
      subGain.connect(filter);
      bodyGain.connect(filter);
      filter.connect(gain);
      gain.connect(masterBus);

      sub.start(t);
      body.start(t);
      sub.stop(t + dur + 0.02);
      body.stop(t + dur + 0.02);
    }

    // 3. Expressive warm pluck melody (subtle on bars 0-3, fuller stereo on bars 4-7)
    const patternBar = bar % 2;
    for (let step = 0; step < 16; step++) {
      const midi = recipe.leadPattern[patternBar * 16 + step];
      if (midi === null) continue;
      const t = barStart + step * stepDur;
      const dur = stepDur * 2.1;

      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const pan = ctx.createStereoPanner();

      osc.type = secondHalfBoost ? 'sawtooth' : 'triangle';
      osc.frequency.value = midiToFreq(midi);

      filter.type = 'lowpass';
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(recipe.leadWarmthHz, t);
      filter.frequency.exponentialRampToValueAtTime(520, t + dur);

      const peak = secondHalfBoost ? 0.13 : 0.095;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      pan.pan.value = Math.sin((bar * 16 + step) * 0.45) * 0.35;

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(pan);
      pan.connect(masterBus);

      osc.start(t);
      osc.stop(t + dur + 0.02);
    }

    // 4. Tight warm kick drum
    for (const step of recipe.kickSteps) {
      const t = barStart + step * stepDur;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.075);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);

      gain.gain.setValueAtTime(0.54, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.21);

      osc.connect(gain);
      gain.connect(masterBus);
      osc.start(t);
      osc.stop(t + 0.22);
    }

    // 5. Warm wood-snare / muted clap (band-passed noise + woody body tone)
    for (const step of recipe.snareSteps) {
      const t = barStart + step * stepDur;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650;
      bp.Q.value = 0.95;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.22, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(masterBus);
      noise.start(t);
      noise.stop(t + 0.13);

      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(215, t);
      body.frequency.exponentialRampToValueAtTime(128, t + 0.07);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.2, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      body.connect(bGain);
      bGain.connect(masterBus);
      body.start(t);
      body.stop(t + 0.09);
    }

    // 6. Soft brushed hi-hat (gentle band-pass around 5.8kHz, zero sibilant pierce)
    for (const step of recipe.hatSteps) {
      const t = barStart + step * stepDur;
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 5600;
      hp.Q.value = 1.3;
      const hGain = ctx.createGain();
      const accent = secondHalfBoost && step % 4 === 2 ? 0.085 : 0.055;
      hGain.gain.setValueAtTime(accent, t);
      hGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.045);

      const pan = ctx.createStereoPanner();
      pan.pan.value = step % 4 === 2 ? 0.18 : -0.14;

      noise.connect(hp);
      hp.connect(hGain);
      hGain.connect(pan);
      pan.connect(masterBus);
      noise.start(t);
      noise.stop(t + 0.055);
    }
  }

  const rendered = await ctx.startRendering();
  const url = encodeAudioBufferToWavBlobUrl(rendered);
  renderedCache.set(trackId, url);
  return url;
}

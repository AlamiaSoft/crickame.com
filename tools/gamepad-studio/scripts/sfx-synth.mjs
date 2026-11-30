/**
 * GAMEPAD Studio - Pure Node.js Procedural Audio Synthesizer
 * Generates 44.1 kHz 16-bit PCM WAV audio files without external binaries.
 */

export const SOUND_PRESETS = [
  { id: 'coin', label: 'Coin / Diamond Pickup', type: 'synth', description: 'Two rising square/sine tones with quick decay' },
  { id: 'jump', label: 'Arcade Jump', type: 'synth', description: 'Pitch sweep upwards with light vibrato' },
  { id: 'laser', label: 'Retro Laser Shot', type: 'synth', description: 'Rapid exponential pitch drop with square wave' },
  { id: 'explosion', label: 'Deep Explosion', type: 'synth', description: 'Low-frequency rumble with white noise decay' },
  { id: 'powerup', label: 'Level Up / Fanfare', type: 'synth', description: 'Rising major arpeggio with shimmer' },
  { id: 'hit', label: 'Damage / Impact', type: 'synth', description: 'Short noise burst followed by low thud' },
  { id: 'bell', label: 'Checkpoint Bell', type: 'synth', description: 'High bell tone with long acoustic decay' },
  { id: 'click', label: 'UI Click / Step', type: 'synth', description: 'Subtle micro-pop for UI and footstep feedback' },
  { id: 'victory', label: 'Trophy Victory', type: 'synth', description: 'Grand multi-tone celebratory chord fanfare' },
  { id: 'marimba', label: 'Kids Bouncy Marimba', type: 'synth', description: 'Warm woody pentatonic bounce for children' },
];

export function encodeWav(samples, sampleRate = 44100) {
  const numChannels = 1;
  const bytesPerSample = 2; // 16-bit
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples.length * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);

  // fmt subchunk
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);          // Subchunk1Size (16 for PCM)
  buffer.writeUInt16LE(1, 20);           // AudioFormat (1 = PCM)
  buffer.writeUInt16LE(numChannels, 22); // NumChannels
  buffer.writeUInt32LE(sampleRate, 24);  // SampleRate
  buffer.writeUInt32LE(byteRate, 28);    // ByteRate
  buffer.writeUInt16LE(blockAlign, 32);  // BlockAlign
  buffer.writeUInt16LE(16, 34);          // BitsPerSample

  // data subchunk
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  // Write 16-bit signed PCM samples
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    const intSample = s < 0 ? s * 0x8000 : s * 0x7FFF;
    buffer.writeInt16LE(Math.round(intSample), offset);
    offset += 2;
  }

  return buffer;
}

export function synthesizePreset(presetId, options = {}) {
  const sampleRate = options.sampleRate || 44100;
  const volume = options.volume ?? 0.8;
  const id = (presetId || 'coin').toLowerCase();

  let durationSec = 0.3;
  if (id === 'explosion') durationSec = 0.8;
  else if (id === 'powerup' || id === 'victory') durationSec = 0.9;
  else if (id === 'bell') durationSec = 1.0;
  else if (id === 'click') durationSec = 0.05;

  const totalSamples = Math.floor(sampleRate * durationSec);
  const samples = new Float32Array(totalSamples);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const progress = t / durationSec;
    let val = 0;

    switch (id) {
      case 'coin': {
        const freq = progress < 0.35 ? 987.77 : 1318.51; // B5 -> E6
        const env = Math.exp(-progress * 6);
        val = Math.sin(2 * Math.PI * freq * t) * env;
        break;
      }
      case 'jump': {
        const freq = 160 + progress * 480;
        const env = 1 - progress;
        val = (Math.sin(2 * Math.PI * freq * t) > 0 ? 0.7 : -0.7) * env;
        break;
      }
      case 'laser': {
        const freq = 900 * Math.exp(-progress * 8);
        const env = 1 - progress;
        val = Math.sin(2 * Math.PI * freq * t) * env;
        break;
      }
      case 'explosion': {
        const env = Math.exp(-progress * 4.5);
        const noise = (Math.random() * 2 - 1) * 0.7;
        const rumble = Math.sin(2 * Math.PI * (80 - progress * 40) * t) * 0.6;
        val = (noise + rumble) * env;
        break;
      }
      case 'powerup': {
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25]; // C E G C E
        const noteIdx = Math.min(notes.length - 1, Math.floor(progress * notes.length));
        const freq = notes[noteIdx];
        const subT = t - (noteIdx / notes.length) * durationSec;
        const env = Math.exp(-Math.max(0, subT) * 12);
        val = Math.sin(2 * Math.PI * freq * t) * env;
        break;
      }
      case 'hit': {
        const env = Math.exp(-progress * 15);
        const noise = (Math.random() * 2 - 1) * 0.5;
        const thud = Math.sin(2 * Math.PI * 90 * t) * 0.8;
        val = (noise + thud) * env;
        break;
      }
      case 'bell': {
        const env = Math.exp(-progress * 3.5);
        const harmonic1 = Math.sin(2 * Math.PI * 880 * t) * 0.6;
        const harmonic2 = Math.sin(2 * Math.PI * 1760 * t) * 0.3;
        val = (harmonic1 + harmonic2) * env;
        break;
      }
      case 'click': {
        const env = Math.exp(-progress * 45);
        val = (Math.random() * 2 - 1) * env;
        break;
      }
      case 'victory': {
        const chordFreqs = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        const env = Math.exp(-progress * 2.5);
        let sum = 0;
        for (const f of chordFreqs) {
          sum += Math.sin(2 * Math.PI * f * t);
        }
        val = (sum / chordFreqs.length) * env;
        break;
      }
      case 'marimba': {
        const freq = 523.25;
        const env = Math.exp(-progress * 7);
        const fundamental = Math.sin(2 * Math.PI * freq * t) * 0.8;
        const harmonic = Math.sin(2 * Math.PI * freq * 3 * t) * 0.2;
        val = (fundamental + harmonic) * env;
        break;
      }
      default: {
        val = Math.sin(2 * Math.PI * 440 * t) * (1 - progress);
      }
    }

    samples[i] = val * volume;
  }

  return encodeWav(samples, sampleRate);
}

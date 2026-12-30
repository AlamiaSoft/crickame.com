import {
  Music,
  Play,
  Sliders,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { type ChangeEvent, useMemo, useRef, useState } from 'react';
import { AudioEngine } from '@alamiasoft/juicekit';
import { AUDIO_PACKS, type AudioPack, type SfxHook } from '@alamiasoft/juicekit-schema';

const SOUNDTRACK_PICKS: ReadonlyArray<{
  id: string;
  title: string;
  mood: string;
  duration: string;
  pack: AudioPack;
  notes: readonly number[];
}> = [
  {
    id: 'forest-dawn',
    title: 'Forest at Dawn',
    mood: 'Cozy ambient · Loopable',
    duration: '02:34',
    pack: 'cozy',
    notes: [523.25, 659.25, 783.99, 659.25],
  },
  {
    id: 'cosmic-rush',
    title: 'Cosmic Arcade Rush',
    mood: 'Upbeat synth · Loopable',
    duration: '01:58',
    pack: 'arcade',
    notes: [440, 554.37, 659.25, 880],
  },
  {
    id: 'ocean-drift',
    title: 'Ocean Drift',
    mood: 'Chill Rhodes · Loopable',
    duration: '03:10',
    pack: 'minimal',
    notes: [392, 493.88, 587.33, 493.88],
  },
  {
    id: 'neon-foundry',
    title: 'Neon Foundry Pulse',
    mood: 'Electro bass · Loopable',
    duration: '02:12',
    pack: 'cyber',
    notes: [329.63, 440, 493.88, 659.25],
  },
  {
    id: 'retro-pulse',
    title: 'Retro Chiptune Run',
    mood: '8-bit arcade · Loopable',
    duration: '01:46',
    pack: 'retro',
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
];

const SFX_HOOKS: readonly SfxHook[] = [
  'click',
  'combo',
  'coin',
  'star',
  'super',
  'hit',
  'victory',
  'defeat',
];

export function StudioAudioLibraryPanel() {
  const [activePack, setActivePack] = useState<AudioPack>('arcade');
  const [pitchStep, setPitchStep] = useState(0);
  const [lastCue, setLastCue] = useState('Tap any soundtrack or SFX cue to preview');
  const [customAudio, setCustomAudio] = useState<{
    name: string;
    sizeKb: number;
    url: string;
  } | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioEngine({ initial: { pack: 'arcade' } });
  }

  const audioApi = useMemo(() => audioEngineRef.current!, []);

  const previewSoundtrack = (track: (typeof SOUNDTRACK_PICKS)[number]) => {
    setActivePack(track.pack);
    audioApi.setConfig({ pack: track.pack });
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const now = ctx.currentTime;
      track.notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = track.pack === 'retro' ? 'square' : track.pack === 'cozy' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.06, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.26);
      });
    } catch {
      // Fallback to SFX cue
      audioApi.play('combo');
    }
    setLastCue(`Previewing soundtrack: ${track.title} (${track.pack})`);
  };

  const triggerSfx = (hook: SfxHook) => {
    audioApi.setConfig({ pack: activePack });
    try {
      audioApi.play(hook, { pitchStep });
    } catch {
      // Ignore blocked audio context
    }
    setLastCue(`SFX: ${hook} · pack=${activePack} · pitch=${pitchStep >= 0 ? `+${pitchStep}` : pitchStep}`);
  };

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setLastCue('Please select an MP3, WAV, or OGG audio file.');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setLastCue('Audio file exceeds 12 MB preview limit.');
      return;
    }
    if (customAudio?.url) {
      URL.revokeObjectURL(customAudio.url);
    }
    const url = URL.createObjectURL(file);
    setCustomAudio({
      name: file.name,
      sizeKb: Math.round(file.size / 1024),
      url,
    });
    setLastCue(`Loaded custom audio: ${file.name}`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#2BE4FF]">
            Sound &amp; Music
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Audio Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Audition JuiceKit soundtracks, test ear-safe SFX packs with semitone pitch shifts, or preview your own custom music tracks.
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-full bg-[#101728] border border-[#26334C] text-[11px] font-mono text-[#7CEEFF]">
          {lastCue}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
        {/* Left: Soundtrack Picks */}
        <section className="rounded-2xl bg-[#101728] border border-[#26334C] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
              <Music className="w-4 h-4 text-[#2BE4FF]" />
              Soundtrack Picks
            </h3>
            <span className="text-[11px] text-slate-400">Loop-ready presets</span>
          </div>

          <div className="space-y-2">
            {SOUNDTRACK_PICKS.map((track) => {
              const selected = activePack === track.pack;
              return (
                <div
                  key={track.id}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#2BE4FF]/10 border-[#2BE4FF]/45'
                      : 'bg-[#0B1222] border-[#26334C]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                      {track.title}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {track.mood} · {track.duration} · <span className="text-[#9B83FF]">{track.pack}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => previewSoundtrack(track)}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-[#2BE4FF]/15 hover:bg-[#2BE4FF]/25 border border-[#2BE4FF]/40 text-[#7CEEFF] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Preview
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: SFX Soundboard & Custom Upload */}
        <div className="space-y-4">
          <section className="rounded-2xl bg-[#101728] border border-[#26334C] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-[#FFC96B]" />
                SFX Soundboard
              </h3>
              <span className="text-[11px] font-mono text-[#FFC96B]">{activePack}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {AUDIO_PACKS.map((pack) => (
                <button
                  key={pack}
                  type="button"
                  onClick={() => setActivePack(pack)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border capitalize cursor-pointer ${
                    activePack === pack
                      ? 'bg-[#2BE4FF] border-[#7CEEFF] text-[#070B1E]'
                      : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                  }`}
                >
                  {pack}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Sliders className="w-3 h-3" />
                  Pitch Step (semitones)
                </span>
                <span className="font-mono text-[#2BE4FF]">
                  {pitchStep >= 0 ? `+${pitchStep}` : pitchStep}
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={24}
                step={1}
                value={pitchStep}
                onChange={(e) => setPitchStep(Number(e.target.value))}
                className="w-full accent-[#2BE4FF]"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SFX_HOOKS.map((hook) => (
                <button
                  key={hook}
                  type="button"
                  onClick={() => triggerSfx(hook)}
                  className="py-2 px-2.5 rounded-xl bg-[#0B1222] hover:bg-[#9B83FF]/20 border border-[#26334C] hover:border-[#9B83FF]/50 text-xs font-bold text-slate-200 capitalize cursor-pointer"
                >
                  {hook}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl bg-[#101728] border border-[#26334C] p-4 sm:p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#9B83FF]" />
              Upload Custom Music
            </h3>
            <p className="text-[11px] text-slate-400">
              Supports MP3, WAV, or OGG (max 12 MB). Preview locally before attaching to your project.
            </p>
            <label className="w-full py-5 px-4 rounded-xl border border-dashed border-[#42547A] bg-[#0B1222] hover:bg-white/5 text-center flex flex-col items-center gap-1.5 cursor-pointer">
              <Upload className="w-5 h-5 text-[#2BE4FF]" />
              <span className="text-xs font-bold text-slate-200">
                Choose soundtrack file
              </span>
              <input
                type="file"
                accept="audio/mpeg,audio/wav,audio/ogg,audio/*"
                className="hidden"
                onChange={handleUpload}
              />
            </label>
            {customAudio && (
              <div className="p-3 rounded-xl bg-[#0B1222] border border-[#26334C] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-white truncate">{customAudio.name}</span>
                  <span className="text-slate-400 shrink-0 ml-2">{customAudio.sizeKb} KB</span>
                </div>
                <audio controls src={customAudio.url} className="w-full h-8" />
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

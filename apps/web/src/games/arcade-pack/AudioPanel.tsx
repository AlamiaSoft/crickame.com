import React, { useRef, useState } from 'react';
import { Music, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { MUSIC_CATALOG } from './musicCatalog';
import { soundEngine, type AudioSettings } from './soundEngine';

interface AudioPanelProps {
  onClose: () => void;
  onSettingsChange: (next: AudioSettings) => void;
}

export const AudioPanel: React.FC<AudioPanelProps> = ({ onClose, onSettingsChange }) => {
  const [settings, setSettings] = useState<AudioSettings>({ ...soundEngine.settings });
  const [loadingTrack, setLoadingTrack] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sync = () => {
    const snap = { ...soundEngine.settings };
    setSettings(snap);
    onSettingsChange(snap);
  };

  const handleSelectTrack = async (trackId: string) => {
    setLoadingTrack(trackId);
    try {
      await soundEngine.startMusic(trackId);
      sync();
    } finally {
      setLoadingTrack(null);
    }
  };

  const handleMusicVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    soundEngine.setMusicVolume(val);
    if (soundEngine.settings.muted && val > 0) {
      soundEngine.setMuted(false);
    }
    sync();
  };

  const handleSfxVolume = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    soundEngine.setSfxVolume(val);
    if (soundEngine.settings.muted && val > 0) {
      soundEngine.setMuted(false);
    }
    sync();
  };

  const handleToggleMute = () => {
    soundEngine.toggleMute();
    sync();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingTrack('custom');
    try {
      await soundEngine.loadCustomAudioFile(file);
      sync();
    } finally {
      setLoadingTrack(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#131C2E] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Music className="h-5 w-5 text-orange-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-100">
              Soundtrack & Audio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close audio settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-orange-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {/* Track Selection */}
          <div>
            <div className="mb-2.5 flex items-center justify-between text-xs font-medium text-slate-400">
              <span>Arena Track</span>
              <span className="font-mono-num">Web Audio</span>
            </div>
            <div className="space-y-2">
              {MUSIC_CATALOG.map((track) => {
                const active = settings.trackId === track.id;
                const isLoading = loadingTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => handleSelectTrack(track.id)}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-orange-400 ${
                      active
                        ? 'border-orange-500/70 bg-orange-500/[0.12] text-slate-50'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700 hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <div className="truncate text-sm font-semibold">{track.title}</div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {track.mood} · <span className="font-mono-num">{track.bpm} BPM</span>
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-orange-400">
                      {isLoading ? 'Loading...' : active ? 'Playing' : 'Select'}
                    </span>
                  </button>
                );
              })}

              {settings.customTrackName && (
                <div className="flex min-h-[48px] w-full items-center justify-between rounded-xl border border-sky-500/60 bg-sky-500/10 px-4 py-2.5 text-left">
                  <div className="min-w-0 pr-3">
                    <div className="truncate text-sm font-semibold text-slate-100">
                      {settings.customTrackName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-400">Custom local audio</div>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-sky-400">
                    Playing
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Custom OGG / MP3 Drop-In */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".ogg,.mp3,.wav,.m4a,audio/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-orange-400 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>{loadingTrack === 'custom' ? 'Loading Track...' : 'Load Local OGG / MP3 Track'}</span>
            </button>
          </div>

          {/* Volume Sliders */}
          <div className="space-y-3.5 border-t border-slate-800 pt-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                <span>Music Volume</span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(settings.musicVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.musicVolume}
                onChange={handleMusicVolume}
                aria-label="Music Volume"
                className="h-2 w-full cursor-pointer accent-orange-500"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                <span>Combat SFX Volume</span>
                <span className="font-mono-num text-slate-400">
                  {Math.round(settings.sfxVolume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={settings.sfxVolume}
                onChange={handleSfxVolume}
                aria-label="Combat SFX Volume"
                className="h-2 w-full cursor-pointer accent-sky-400"
              />
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleToggleMute}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {settings.muted ? (
                <>
                  <VolumeX className="h-4 w-4 text-rose-400" aria-hidden="true" />
                  <span>Unmute All</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Mute All</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl bg-orange-500 px-5 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-orange-400 whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

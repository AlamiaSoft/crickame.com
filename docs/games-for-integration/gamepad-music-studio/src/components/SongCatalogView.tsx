import React, { useEffect, useRef, useState } from 'react';
import { Drum, Piano, Play, Sparkles } from 'lucide-react';
import {
  DrumSynthesizer,
  SONG_CATALOG,
  type AudienceCategory,
  type SongDefinition,
} from '../../packages/game-engine/src';

interface SongCatalogViewProps {
  selectedSongId: string;
  onLaunchPiano: (songId: string) => void;
  onLaunchBubbles: (songId: string) => void;
  globalMuted: boolean;
  sharedAudioContext: AudioContext | null;
  onEnsureAudioContext: () => AudioContext | null;
}

const AUDIENCE_LABELS: Record<'all' | AudienceCategory, string> = {
  all: 'All Songs (15)',
  kids: 'Kids (5)',
  crossover: 'Cross-Over (5)',
  adult: 'Adult / Zen Lofi (5)',
};

const GROOVE_LABELS: Record<SongDefinition['drumGroove'], string> = {
  nursery_bounce: 'Nursery Bounce',
  cadence_march: 'Cadence March',
  folk_swing: 'Folk Swing',
  lofi_acoustic: 'Lofi Acoustic',
  gentle_waltz: 'Gentle Waltz',
};

export function SongCatalogView({
  selectedSongId,
  onLaunchPiano,
  onLaunchBubbles,
  globalMuted,
  sharedAudioContext,
  onEnsureAudioContext,
}: SongCatalogViewProps) {
  const [filter, setFilter] = useState<'all' | AudienceCategory>('all');
  const [playingGrooveId, setPlayingGrooveId] = useState<string | null>(null);
  const drumsRef = useRef<DrumSynthesizer | null>(null);

  if (!drumsRef.current) {
    drumsRef.current = new DrumSynthesizer(sharedAudioContext);
  }

  useEffect(() => {
    const drums = drumsRef.current!;
    if (sharedAudioContext) {
      drums.attachContext(sharedAudioContext);
    }
    drums.setMuted(globalMuted);
  }, [globalMuted, sharedAudioContext]);

  useEffect(() => {
    return () => {
      drumsRef.current?.stop();
    };
  }, []);

  const visibleSongs =
    filter === 'all'
      ? SONG_CATALOG
      : SONG_CATALOG.filter((s) => s.audience === filter);

  const toggleGroovePreview = (song: SongDefinition) => {
    const ctx = onEnsureAudioContext();
    if (ctx) {
      drumsRef.current?.attachContext(ctx);
    }

    if (playingGrooveId === song.id) {
      drumsRef.current?.stop();
      setPlayingGrooveId(null);
    } else {
      drumsRef.current?.start(song.drumGroove, song.bpm);
      setPlayingGrooveId(song.id);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900">
            Song Catalog &amp; Drum Grooves
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            15 curated transcriptions with exact Hz frequencies, beat durations, and procedural Web Audio grooves
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-zinc-200/75 p-1"
          role="group"
          aria-label="Filter songs by audience"
        >
          {(['all', 'kids', 'crossover', 'adult'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setFilter(tier)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tier
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              {AUDIENCE_LABELS[tier]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleSongs.map((song) => {
          const isSelected = song.id === selectedSongId;
          const isGroovePlaying = playingGrooveId === song.id;

          return (
            <article
              key={song.id}
              className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-shadow ${
                isSelected
                  ? 'border-zinc-900 shadow-sm'
                  : 'border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 leading-snug">
                  {song.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
                  <span className="capitalize font-sans">{song.audience}</span>
                  <span aria-hidden="true">·</span>
                  <span>{song.bpm} BPM</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {song.timeSignature[0]}/{song.timeSignature[1]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans">{GROOVE_LABELS[song.drumGroove]}</span>
                </div>

                <p className="mt-3 text-xs text-zinc-600 font-mono truncate">
                  {song.notes
                    .slice(0, 8)
                    .map((n) => n.note)
                    .join('  ')}
                  … ({song.notes.length} notes)
                </p>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => onLaunchPiano(song.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Piano className="h-3.5 w-3.5" />
                  Piano
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchBubbles(song.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Bubbles
                </button>
                <button
                  type="button"
                  onClick={() => toggleGroovePreview(song)}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    isGroovePlaying
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  {isGroovePlaying ? (
                    <>
                      <Drum className="h-3.5 w-3.5" />
                      Stop Beat
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Test Beat
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

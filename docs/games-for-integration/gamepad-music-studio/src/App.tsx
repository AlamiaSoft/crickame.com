/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  createBrowserAudioContext,
  SONG_CATALOG,
} from '../packages/game-engine/src';
import { MelodyBubblesView } from './components/MelodyBubblesView';
import { SongCatalogView } from './components/SongCatalogView';
import { VirtualPianoView } from './components/VirtualPianoView';

type StudioTab = 'piano' | 'bubbles' | 'catalog';

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('piano');
  const [selectedSongId, setSelectedSongId] = useState<string>(SONG_CATALOG[0].id);
  const [globalMuted, setGlobalMuted] = useState<boolean>(false);
  const [sharedAudioCtx, setSharedAudioCtx] = useState<AudioContext | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const ensureAudioContext = useCallback((): AudioContext | null => {
    if (!audioCtxRef.current) {
      const ctx = createBrowserAudioContext();
      if (ctx) {
        audioCtxRef.current = ctx;
        setSharedAudioCtx(ctx);
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const handleToggleMute = () => {
    ensureAudioContext();
    setGlobalMuted((prev) => !prev);
  };

  const handleLaunchPiano = (songId: string) => {
    setSelectedSongId(songId);
    setActiveTab('piano');
  };

  const handleLaunchBubbles = (songId: string) => {
    setSelectedSongId(songId);
    setActiveTab('bubbles');
  };

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-zinc-900 flex flex-col">
      {/* Three-Zone Top Bar */}
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 py-3.5">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('piano');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
          >
            GAMEPAD Music Studio
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            className="flex items-center gap-6 text-sm font-medium"
            aria-label="Primary studio sections"
          >
            <button
              type="button"
              onClick={() => setActiveTab('piano')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'piano'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Virtual Piano
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bubbles')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'bubbles'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Melody Bubbles
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'catalog'
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Song Catalog
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                globalMuted
                  ? 'bg-zinc-200 text-zinc-800 hover:bg-zinc-300'
                  : 'bg-zinc-900 text-white hover:bg-zinc-800'
              }`}
            >
              {globalMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  Unmute Audio
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Mute Audio
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8">
        {activeTab === 'piano' && (
          <VirtualPianoView
            selectedSongId={selectedSongId}
            onSelectSong={setSelectedSongId}
            globalMuted={globalMuted}
            sharedAudioContext={sharedAudioCtx}
            onEnsureAudioContext={ensureAudioContext}
          />
        )}

        {activeTab === 'bubbles' && (
          <MelodyBubblesView
            selectedSongId={selectedSongId}
            onSelectSong={setSelectedSongId}
            globalMuted={globalMuted}
            sharedAudioContext={sharedAudioCtx}
            onEnsureAudioContext={ensureAudioContext}
          />
        )}

        {activeTab === 'catalog' && (
          <SongCatalogView
            selectedSongId={selectedSongId}
            onLaunchPiano={handleLaunchPiano}
            onLaunchBubbles={handleLaunchBubbles}
            globalMuted={globalMuted}
            sharedAudioContext={sharedAudioCtx}
            onEnsureAudioContext={ensureAudioContext}
          />
        )}
      </main>
    </div>
  );
}

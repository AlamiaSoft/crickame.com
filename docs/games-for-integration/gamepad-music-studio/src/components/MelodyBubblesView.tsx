import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Drum, Pause, Play, RotateCcw, Star } from 'lucide-react';
import {
  DrumSynthesizer,
  getSongById,
  MelodyBubblesEngine,
  SONG_CATALOG,
  type BubblePopResult,
  type MelodyBubblesMode,
  type MelodyBubblesSnapshot,
  type SongDefinition,
} from '../../packages/game-engine/src';

interface MelodyBubblesViewProps {
  selectedSongId: string;
  onSelectSong: (songId: string) => void;
  globalMuted: boolean;
  sharedAudioContext: AudioContext | null;
  onEnsureAudioContext: () => AudioContext | null;
}

export function MelodyBubblesView({
  selectedSongId,
  onSelectSong,
  globalMuted,
  sharedAudioContext,
  onEnsureAudioContext,
}: MelodyBubblesViewProps) {
  const engineRef = useRef<MelodyBubblesEngine | null>(null);
  const drumsRef = useRef<DrumSynthesizer | null>(null);

  const activeSong: SongDefinition = useMemo(
    () => getSongById(selectedSongId) ?? SONG_CATALOG[0],
    [selectedSongId]
  );

  if (!engineRef.current) {
    engineRef.current = new MelodyBubblesEngine({
      mode: 'kids',
      song: activeSong,
      audioContext: sharedAudioContext,
    });
  }
  if (!drumsRef.current) {
    drumsRef.current = new DrumSynthesizer(sharedAudioContext);
  }

  const [mode, setMode] = useState<MelodyBubblesMode>('kids');
  const [snap, setSnap] = useState<MelodyBubblesSnapshot>(() =>
    engineRef.current!.getSnapshot()
  );
  const [drumRunning, setDrumRunning] = useState(false);
  const [popBanner, setPopBanner] = useState<{
    text: string;
    note: string;
    lyric?: string;
    id: number;
  } | null>(null);

  // Sync shared AudioContext & global mute
  useEffect(() => {
    const engine = engineRef.current!;
    const drums = drumsRef.current!;
    if (sharedAudioContext) {
      engine.attachAudioContext(sharedAudioContext);
      drums.attachContext(sharedAudioContext);
    }
    engine.getAudio().setMuted(globalMuted);
    drums.setMuted(globalMuted);
  }, [globalMuted, sharedAudioContext]);

  // Sync song selection cleanly
  useEffect(() => {
    const engine = engineRef.current!;
    if (engine.getSong().id !== activeSong.id) {
      engine.setSong(activeSong);
      setSnap(engine.getSnapshot());
      setPopBanner(null);
      if (drumRunning) {
        drumsRef.current?.stop();
        setDrumRunning(false);
      }
    }
  }, [activeSong, drumRunning]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.stop();
      drumsRef.current?.stop();
    };
  }, []);

  const ensureAudioReady = useCallback(() => {
    const ctx = onEnsureAudioContext();
    if (ctx) {
      engineRef.current?.attachAudioContext(ctx);
      drumsRef.current?.attachContext(ctx);
    }
  }, [onEnsureAudioContext]);

  // 60fps simulation loop while running or while particles decay
  useEffect(() => {
    if (!snap.running && snap.particles.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      const next = engineRef.current!.update(dt);
      setSnap(next);

      if (next.completed && drumRunning) {
        drumsRef.current?.stop();
        setDrumRunning(false);
      }

      if (next.running || next.particles.length > 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [snap.running, snap.particles.length, drumRunning]);

  const handleModeChange = (nextMode: MelodyBubblesMode) => {
    setMode(nextMode);
    engineRef.current?.setMode(nextMode);
    setSnap(engineRef.current!.getSnapshot());
    setPopBanner(null);
  };

  const handleStart = () => {
    ensureAudioReady();
    const next = engineRef.current!.start();
    setSnap(next);
    setPopBanner(null);
  };

  const handlePauseResume = () => {
    ensureAudioReady();
    const engine = engineRef.current!;
    if (snap.paused) {
      engine.resume();
    } else {
      engine.pause();
    }
    setSnap(engine.getSnapshot());
  };

  const handleToggleDrums = () => {
    ensureAudioReady();
    const drums = drumsRef.current!;
    if (drumRunning) {
      drums.stop();
      setDrumRunning(false);
    } else {
      drums.start(activeSong.drumGroove, activeSong.bpm);
      setDrumRunning(true);
    }
  };

  const handlePopBubble = (
    e: React.PointerEvent<HTMLButtonElement>,
    bubbleId: number
  ) => {
    e.stopPropagation();
    ensureAudioReady();
    const engine = engineRef.current!;
    const result: BubblePopResult = engine.popBubble(bubbleId);
    if (!result.popped) return;

    drumsRef.current?.trigger('pop', undefined, 0.35);

    const judgementText =
      result.judgement === 'perfect'
        ? 'Perfect +100'
        : result.judgement === 'great'
          ? 'Great +50'
          : result.judgement === 'early_late'
            ? `${(result.timingDeltaMs ?? 0) < 0 ? 'Early' : 'Late'} +20`
            : `+${result.pointsAwarded}`;

    setPopBanner({
      text: judgementText,
      note: result.playedNote?.note ?? '',
      lyric: result.playedNote?.lyric,
      id: Date.now() + bubbleId,
    });

    setSnap(engine.getSnapshot());
  };

  const isAdult = mode === 'adult';

  return (
    <section className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900">
            Melody Bubbles
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Melody Guarantee engine · Every pop plays the next note of the song in tune
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center gap-1 rounded-lg bg-zinc-200/75 p-1"
            role="group"
            aria-label="Melody Bubbles game mode"
          >
            <button
              type="button"
              onClick={() => handleModeChange('kids')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'kids'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Kids Mode
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('adult')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'adult'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Adult: Harmonic Drift
            </button>
          </div>
        </div>
      </div>

      {/* Song + Transport Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="bubble-song-select" className="text-xs font-medium text-zinc-600">
            Active Melody
          </label>
          <select
            id="bubble-song-select"
            value={activeSong.id}
            onChange={(e) => onSelectSong(e.target.value)}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
          >
            {SONG_CATALOG.map((song) => (
              <option key={song.id} value={song.id}>
                {song.title} ({song.audience} · {song.bpm} BPM)
              </option>
            ))}
          </select>

          {!snap.running ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {snap.completed ? 'Play Again' : 'Start Bubbles'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handlePauseResume}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {snap.paused ? (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    Resume
                  </>
                ) : (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleDrums}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              drumRunning
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Drum className="h-3.5 w-3.5" />
            {drumRunning ? `Drum Beat On (${activeSong.bpm} BPM)` : 'Add Drum Beat'}
          </button>
        </div>

        {/* Clean Unboxed HUD Telemetry */}
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-zinc-600 tabular-nums">
          <span>
            Score <strong className="text-zinc-900">{snap.score}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Streak <strong className="text-zinc-900">{snap.combo}x</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Melody{' '}
            <strong className="text-zinc-900">
              {snap.notesPlayedCount}/{snap.totalNotesCount}
            </strong>
          </span>
          {isAdult && snap.ambientPadActive && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-sans font-semibold text-indigo-700">
                Ambient Pad Active
              </span>
            </>
          )}
        </div>
      </div>

      {/* Interactive Bubble Stage */}
      <div
        className={`relative h-[460px] sm:h-[500px] w-full overflow-hidden rounded-2xl border select-none transition-colors duration-300 ${
          isAdult
            ? 'border-slate-800 bg-gradient-to-b from-[#0A0F1F] via-[#111936] to-[#0B1224]'
            : 'border-amber-200 bg-gradient-to-b from-[#FFFDF7] via-[#FEF6E4] to-[#FDEBD0]'
        }`}
      >
        {/* Top Stage HUD Overlay (Non-blocking) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-3.5">
          <div
            className={`text-xs font-medium ${
              isAdult ? 'text-slate-300' : 'text-zinc-700'
            }`}
          >
            {snap.nextExpectedNote ? (
              <span>
                Next Note:{' '}
                <strong className="font-mono">{snap.nextExpectedNote.note}</strong>
                {snap.nextExpectedNote.lyric ? ` (“${snap.nextExpectedNote.lyric}”)` : ''}
              </span>
            ) : (
              <span>Song Complete</span>
            )}
          </div>

          {popBanner && (
            <div
              key={popBanner.id}
              className={`font-mono text-xs font-semibold tabular-nums ${
                isAdult ? 'text-cyan-300' : 'text-amber-700'
              }`}
            >
              {popBanner.note} · {popBanner.text}
              {popBanner.lyric ? ` · “${popBanner.lyric}”` : ''}
            </div>
          )}
        </div>

        {/* Title / Idle Screen */}
        {!snap.running && !snap.completed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6 text-center">
            <h2
              className={`text-2xl sm:text-3xl font-semibold ${
                isAdult ? 'text-slate-100' : 'text-zinc-900'
              }`}
            >
              {isAdult ? 'Harmonic Drift' : 'Pop the Melody Bubbles'}
            </h2>
            <p
              className={`mt-2 max-w-md text-sm leading-relaxed ${
                isAdult ? 'text-slate-300' : 'text-zinc-700'
              }`}
            >
              {isAdult
                ? 'Tap each translucent glass orb when its shrinking timing ring meets the orb perimeter (±45ms for Perfect +100 pts). Reach an 11x streak to unlock the ambient pad.'
                : 'Tap the colorful floating bubbles at your own pace! Every bubble plays the next note of the melody, with zero penalties.'}
            </p>
            <button
              type="button"
              onClick={handleStart}
              className={`mt-5 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                isAdult
                  ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                  : 'bg-amber-600 text-white hover:bg-amber-700'
              }`}
            >
              <Play className="h-4 w-4" />
              Start Game
            </button>
          </div>
        )}

        {/* Completion Overlay */}
        {snap.completed && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/35 backdrop-blur-sm px-6 text-center">
            <div className="rounded-2xl border border-white/20 bg-white p-6 sm:p-8 shadow-xl max-w-sm w-full">
              <h2 className="text-2xl font-semibold text-zinc-900">
                Melody Complete
              </h2>
              <p className="mt-1 text-sm text-zinc-600">{snap.songTitle}</p>
              <div className="mt-5 grid grid-cols-2 gap-4 border-y border-zinc-200 py-4 font-mono tabular-nums">
                <div>
                  <div className="text-xs text-zinc-500 font-sans">Final Score</div>
                  <div className="mt-0.5 text-xl font-semibold text-zinc-900">
                    {snap.score}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-zinc-500 font-sans">Best Streak</div>
                  <div className="mt-0.5 text-xl font-semibold text-zinc-900">
                    {snap.maxCombo}x
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleStart}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                Play Again
              </button>
            </div>
          </div>
        )}

        {/* Active Floating Bubbles */}
        {snap.bubbles.map((bubble) => {
          const sizePx = isAdult ? 74 : 90;
          const ringColor =
            bubble.ringScale >= 0.92 && bubble.ringScale <= 1.1
              ? '#34D399'
              : '#67E8F9';

          return (
            <button
              key={bubble.id}
              type="button"
              onPointerDown={(e) => handlePopBubble(e, bubble.id)}
              aria-label={`Pop melody bubble ${bubble.displayNumber}`}
              className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
              style={{
                left: `${bubble.x * 100}%`,
                top: `${bubble.y * 100}%`,
                width: `${sizePx}px`,
                height: `${sizePx}px`,
                background: isAdult
                  ? `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.45), ${bubble.color}33 55%, ${bubble.color}55 100%)`
                  : `radial-gradient(circle at 30% 28%, rgba(255,255,255,0.75), ${bubble.color} 72%)`,
                border: isAdult
                  ? `1.5px solid ${bubble.color}AA`
                  : '2px solid rgba(255,255,255,0.7)',
                boxShadow: isAdult
                  ? `0 0 24px ${bubble.color}44, inset 0 0 12px rgba(255,255,255,0.2)`
                  : '0 10px 20px rgba(0,0,0,0.12)',
              }}
            >
              {/* Adult Mode Concentric Timing Ring */}
              {isAdult && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    border: `2px solid ${ringColor}`,
                    transform: `scale(${bubble.ringScale.toFixed(3)})`,
                    opacity: bubble.ringScale < 0.65 ? 0.2 : 0.85,
                  }}
                />
              )}

              {/* Kids Mode Number or Star */}
              {!isAdult && (
                <span className="pointer-events-none text-white font-bold text-xl drop-shadow-sm flex items-center justify-center">
                  {bubble.iconType === 'star' ? (
                    <Star className="h-7 w-7 fill-white text-white" />
                  ) : (
                    bubble.displayNumber
                  )}
                </span>
              )}
            </button>
          );
        })}

        {/* Celebration Particles */}
        {snap.particles.map((p) => {
          const progress = p.lifeSec / p.maxLifeSec;
          const opacity = Math.max(0, 1 - progress);
          if (p.shape === 'ripple') {
            const scale = 1 + progress * 1.3;
            return (
              <span
                key={p.id}
                aria-hidden="true"
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
                style={{
                  left: `${p.x * 100}%`,
                  top: `${p.y * 100}%`,
                  width: '74px',
                  height: '74px',
                  borderColor: p.color,
                  opacity,
                  transform: `translate(-50%, -50%) scale(${scale})`,
                }}
              />
            );
          }

          return (
            <span
              key={p.id}
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm"
              style={{
                left: `${p.x * 100}%`,
                top: `${p.y * 100}%`,
                width: p.shape === 'star' ? '10px' : '8px',
                height: p.shape === 'star' ? '10px' : '8px',
                backgroundColor: p.color,
                opacity,
                transform: `translate(-50%, -50%) rotate(${Math.round(progress * 220)}deg)`,
              }}
            />
          );
        })}
      </div>
    </section>
  );
}

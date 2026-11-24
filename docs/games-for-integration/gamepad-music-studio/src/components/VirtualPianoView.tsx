import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Drum,
  Play,
  RotateCcw,
  Square,
} from 'lucide-react';
import {
  DrumSynthesizer,
  getSongById,
  SONG_CATALOG,
  VirtualPianoEngine,
  type GuidedModeSnapshot,
  type PianoKeyDefinition,
  type PianoSkinId,
  type SongDefinition,
} from '../../packages/game-engine/src';

interface VirtualPianoViewProps {
  selectedSongId: string;
  onSelectSong: (songId: string) => void;
  globalMuted: boolean;
  sharedAudioContext: AudioContext | null;
  onEnsureAudioContext: () => AudioContext | null;
}

function findMatchingDisplayKey(
  noteName: string,
  keys: PianoKeyDefinition[]
): PianoKeyDefinition | undefined {
  const exact = keys.find((k) => k.note === noteName);
  if (exact) return exact;
  // Octave-fold fallback so all 15 songs stay visible & playable on 2-octave layout
  const pitchMatch = /^([A-G](?:#|b)?)-?\d+$/.exec(noteName);
  if (!pitchMatch) return undefined;
  const rawPitch = pitchMatch[1];
  const enharmonic: Record<string, string> = {
    Db: 'C#',
    Eb: 'D#',
    Gb: 'F#',
    Ab: 'G#',
    Bb: 'A#',
  };
  const canonicalPitch = enharmonic[rawPitch] ?? rawPitch;
  return keys.find((k) => k.pitchClass === canonicalPitch);
}

export function VirtualPianoView({
  selectedSongId,
  onSelectSong,
  globalMuted,
  sharedAudioContext,
  onEnsureAudioContext,
}: VirtualPianoViewProps) {
  const engineRef = useRef<VirtualPianoEngine | null>(null);
  const drumsRef = useRef<DrumSynthesizer | null>(null);

  if (!engineRef.current) {
    engineRef.current = new VirtualPianoEngine({
      startOctave: 3,
      octaveCount: 2,
      skin: 'adult_studio',
      audioContext: sharedAudioContext,
    });
  }
  if (!drumsRef.current) {
    drumsRef.current = new DrumSynthesizer(sharedAudioContext);
  }

  const [skinId, setSkinId] = useState<PianoSkinId>('adult_studio');
  const [octaveCount, setOctaveCount] = useState<2 | 3>(2);
  const [startOctave, setStartOctave] = useState<number>(3);
  const [activeNotes, setActiveNotes] = useState<string[]>([]);
  const [lastPlayedNote, setLastPlayedNote] = useState<{
    note: string;
    freq: number;
    solfege?: string;
  } | null>(null);

  const [drumRunning, setDrumRunning] = useState(false);
  const [waitMode, setWaitMode] = useState(true);
  const [guidedSnap, setGuidedSnap] = useState<GuidedModeSnapshot | null>(null);
  const [lastJudgementBanner, setLastJudgementBanner] = useState<string>('');

  const activeSong: SongDefinition = useMemo(
    () => getSongById(selectedSongId) ?? SONG_CATALOG[0],
    [selectedSongId]
  );

  // Sync shared AudioContext and mute state
  useEffect(() => {
    const engine = engineRef.current!;
    const drums = drumsRef.current!;
    if (sharedAudioContext) {
      engine.attachAudioContext(sharedAudioContext);
      drums.attachContext(sharedAudioContext);
    }
    engine.setMuted(globalMuted);
    drums.setMuted(globalMuted);
  }, [globalMuted, sharedAudioContext]);

  // Clean up audio & timers on unmount
  useEffect(() => {
    return () => {
      engineRef.current?.releaseAll();
      engineRef.current?.stopGuided();
      drumsRef.current?.stop();
    };
  }, []);

  const syncActiveState = useCallback(() => {
    if (!engineRef.current) return;
    setActiveNotes(engineRef.current.getActiveNotes());
  }, []);

  const ensureAudioReady = useCallback(() => {
    const ctx = onEnsureAudioContext();
    if (ctx) {
      engineRef.current?.attachAudioContext(ctx);
      drumsRef.current?.attachContext(ctx);
    }
  }, [onEnsureAudioContext]);

  const handlePressOutcome = useCallback(
    (key: PianoKeyDefinition, judgement?: string, matched?: boolean) => {
      setLastPlayedNote({
        note: key.note,
        freq: key.freq,
        solfege: key.solfege,
      });
      if (matched && judgement) {
        setLastJudgementBanner(
          judgement === 'perfect'
            ? 'Perfect'
            : judgement === 'great'
              ? 'Great'
              : 'On Beat'
        );
      }
      const ctrl = engineRef.current?.getGuidedController();
      if (ctrl) {
        setGuidedSnap(ctrl.getSnapshot());
      }
      syncActiveState();
    },
    [syncActiveState]
  );

  // Desktop QWERTY keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA')
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      ensureAudioReady();
      const result = engineRef.current?.handleKeyDown(e.key, e.repeat);
      if (result) {
        handlePressOutcome(
          result.key,
          result.guidedResult?.judgement,
          result.guidedResult?.matched
        );
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engineRef.current?.handleKeyUp(e.key);
      syncActiveState();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [ensureAudioReady, handlePressOutcome, syncActiveState]);

  // Guided Falling Notes animation loop
  useEffect(() => {
    if (!guidedSnap?.playing) return;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      const nextSnap = engineRef.current?.updateGuided(dt) ?? null;
      setGuidedSnap(nextSnap);
      if (nextSnap?.playing && !nextSnap.completed) {
        rafId = requestAnimationFrame(tick);
      } else if (nextSnap?.completed) {
        drumsRef.current?.stop();
        setDrumRunning(false);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [guidedSnap?.playing]);

  const handleSkinChange = (nextSkin: PianoSkinId) => {
    setSkinId(nextSkin);
    engineRef.current?.setSkin(nextSkin);
  };

  const handleOctaveCountChange = (count: 2 | 3) => {
    engineRef.current?.setOctaveCount(count);
    setOctaveCount(count);
    setStartOctave(engineRef.current?.getStartOctave() ?? 3);
    syncActiveState();
  };

  const handleShiftOctave = (delta: number) => {
    const nextStart = engineRef.current?.shiftOctave(delta) ?? startOctave;
    setStartOctave(nextStart);
    syncActiveState();
  };

  const toggleDrums = () => {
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

  const startGuided = () => {
    ensureAudioReady();
    const snap = engineRef.current!.startGuidedSong(activeSong, { waitMode });
    setGuidedSnap(snap);
    setLastJudgementBanner('');
  };

  const stopGuided = () => {
    engineRef.current?.stopGuided();
    setGuidedSnap(null);
    setLastJudgementBanner('');
  };

  const toggleWaitMode = () => {
    const next = !waitMode;
    setWaitMode(next);
    engineRef.current?.getGuidedController()?.setWaitMode(next);
  };

  // Multi-touch & glissando pointer handlers
  const resolveNoteAtPoint = (clientX: number, clientY: number): string | null => {
    if (typeof document === 'undefined') return null;
    const el = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    return el?.closest<HTMLElement>('[data-note-id]')?.dataset.noteId ?? null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const noteId = resolveNoteAtPoint(e.clientX, e.clientY);
    if (!noteId) return;
    ensureAudioReady();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    const res = engineRef.current?.pointerDown(e.pointerId, noteId);
    if (res) {
      handlePressOutcome(
        res.key,
        res.guidedResult?.judgement,
        res.guidedResult?.matched
      );
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons === 0 && e.pointerType === 'mouse') return;
    const noteId = resolveNoteAtPoint(e.clientX, e.clientY);
    const res = engineRef.current?.pointerMove(e.pointerId, noteId);
    if (res) {
      handlePressOutcome(
        res.key,
        res.guidedResult?.judgement,
        res.guidedResult?.matched
      );
    } else {
      syncActiveState();
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    engineRef.current?.pointerUp(e.pointerId);
    syncActiveState();
  };

  const engine = engineRef.current!;
  const skin = engine.getSkin();
  const keys = engine.getKeys();
  const whiteKeys = engine.getWhiteKeys();
  const blackKeys = engine.getBlackKeys();
  const activeSet = new Set(activeNotes);

  const targetMatchSet = useMemo(() => {
    const set = new Set<string>();
    if (!guidedSnap) return set;
    for (const targetNote of guidedSnap.targetNotes) {
      const matched = findMatchingDisplayKey(targetNote, keys);
      if (matched) set.add(matched.id);
    }
    return set;
  }, [guidedSnap, keys]);

  const endOctave = startOctave + octaveCount - 1;

  return (
    <section className="space-y-6">
      {/* Toolbar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-900">
            Virtual Piano
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Polyphonic Web Audio synth · Multi-touch glissando · QWERTY bindings (Z–M, Q–U)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Dual Skin Segmented Switch */}
          <div
            className="flex items-center gap-1 rounded-lg bg-zinc-200/75 p-1"
            role="group"
            aria-label="Piano visual skin"
          >
            <button
              type="button"
              onClick={() => handleSkinChange('kids_rainbow')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                skinId === 'kids_rainbow'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Kids Rainbow
            </button>
            <button
              type="button"
              onClick={() => handleSkinChange('adult_studio')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                skinId === 'adult_studio'
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Adult Studio Ivory
            </button>
          </div>

          {/* 2 or 3 Octave Range */}
          <div
            className="flex items-center gap-1 rounded-lg bg-zinc-200/75 p-1"
            role="group"
            aria-label="Octave span"
          >
            <button
              type="button"
              onClick={() => handleOctaveCountChange(2)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                octaveCount === 2
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              2 Octaves
            </button>
            <button
              type="button"
              onClick={() => handleOctaveCountChange(3)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                octaveCount === 3
                  ? 'bg-white text-zinc-900 shadow-sm'
                  : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              3 Octaves
            </button>
          </div>

          {/* Octave Shift */}
          <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1">
            <button
              type="button"
              onClick={() => handleShiftOctave(-1)}
              aria-label="Shift octave down"
              className="p-1.5 text-zinc-600 hover:text-zinc-900 rounded cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-xs font-medium text-zinc-800 tabular-nums whitespace-nowrap">
              C{startOctave}–B{endOctave}
            </span>
            <button
              type="button"
              onClick={() => handleShiftOctave(1)}
              aria-label="Shift octave up"
              className="p-1.5 text-zinc-600 hover:text-zinc-900 rounded cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Guided Play-Along & Drum Groove Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="piano-song-select" className="text-xs font-medium text-zinc-600">
            Play-Along Song
          </label>
          <select
            id="piano-song-select"
            value={activeSong.id}
            onChange={(e) => {
              onSelectSong(e.target.value);
              if (guidedSnap) {
                const nextSong = getSongById(e.target.value);
                if (nextSong) {
                  setGuidedSnap(
                    engineRef.current!.startGuidedSong(nextSong, { waitMode })
                  );
                }
              }
              if (drumRunning) {
                const nextSong = getSongById(e.target.value);
                if (nextSong) {
                  drumsRef.current?.start(nextSong.drumGroove, nextSong.bpm);
                }
              }
            }}
            className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
          >
            {SONG_CATALOG.map((song) => (
              <option key={song.id} value={song.id}>
                {song.title} ({song.audience} · {song.bpm} BPM)
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={toggleWaitMode}
            className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              waitMode
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            {waitMode ? 'Wait Mode: On' : 'Wait Mode: Off'}
          </button>

          {!guidedSnap || guidedSnap.completed ? (
            <button
              type="button"
              onClick={startGuided}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {guidedSnap?.completed ? 'Play Again' : 'Start Guided Notes'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopGuided}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="h-3.5 w-3.5" />
              Stop Guided
            </button>
          )}

          <button
            type="button"
            onClick={toggleDrums}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              drumRunning
                ? 'border-emerald-700 bg-emerald-700 text-white'
                : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Drum className="h-3.5 w-3.5" />
            {drumRunning ? `Drums Playing (${activeSong.bpm} BPM)` : 'Add Drum Groove'}
          </button>
        </div>

        {/* Live Note & Score Readout */}
        <div className="flex items-center gap-4 text-xs text-zinc-600 font-mono tabular-nums">
          {lastPlayedNote ? (
            <span>
              Note <strong className="text-zinc-900">{lastPlayedNote.note}</strong> ·{' '}
              {lastPlayedNote.freq.toFixed(2)} Hz
              {lastPlayedNote.solfege ? ` · ${lastPlayedNote.solfege}` : ''}
            </span>
          ) : (
            <span>Click, drag, or press Z–M / Q–U</span>
          )}

          {guidedSnap && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                Score <strong className="text-zinc-900">{guidedSnap.score}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Streak <strong className="text-zinc-900">{guidedSnap.streak}x</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Piano Chassis + Falling Notes Highway */}
      <div
        className="rounded-2xl border p-4 sm:p-6 shadow-sm transition-colors duration-200"
        style={{
          backgroundColor: skin.housingBackground,
          borderColor: skin.housingBorder,
        }}
      >
        {/* Top Chassis Metadata Strip */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs">
            <span
              className="font-semibold tracking-tight"
              style={{
                color: skinId === 'adult_studio' ? '#F3EFE0' : '#18181B',
              }}
            >
              {skin.label}
            </span>
            <span
              aria-hidden="true"
              style={{
                color: skinId === 'adult_studio' ? '#71717A' : '#A1A1AA',
              }}
            >
              ·
            </span>
            <span
              className="font-mono tabular-nums"
              style={{
                color: skinId === 'adult_studio' ? '#D4AF37' : '#EA580C',
              }}
            >
              {activeSong.title} ({activeSong.timeSignature[0]}/{activeSong.timeSignature[1]})
            </span>
          </div>

          {guidedSnap && (
            <div className="flex items-center gap-4 text-xs">
              {guidedSnap.currentLyric && (
                <span
                  className="font-medium"
                  style={{
                    color: skinId === 'adult_studio' ? '#FDE68A' : '#B45309',
                  }}
                >
                  Lyric: “{guidedSnap.currentLyric}”
                </span>
              )}
              {lastJudgementBanner && (
                <span
                  className="font-semibold"
                  style={{
                    color: skinId === 'adult_studio' ? '#34D399' : '#15803D',
                  }}
                >
                  {lastJudgementBanner}
                </span>
              )}
              <span
                className="font-mono tabular-nums"
                style={{
                  color: skinId === 'adult_studio' ? '#A1A1AA' : '#52525B',
                }}
              >
                {guidedSnap.hitsCount}/{guidedSnap.totalNotes} notes
              </span>
            </div>
          )}
        </div>

        {/* Guided Falling Notes Lane */}
        {guidedSnap && (
          <div
            className="relative mb-2 h-44 w-full overflow-hidden rounded-xl border"
            style={{
              backgroundColor:
                skinId === 'adult_studio' ? '#0B0C0E' : '#FFFDF9',
              borderColor:
                skinId === 'adult_studio' ? '#27272A' : '#E7E0D3',
            }}
          >
            {/* Hit Target Line */}
            <div
              className="absolute inset-x-0 bottom-2 h-0.5"
              style={{
                backgroundColor:
                  skinId === 'adult_studio'
                    ? 'rgba(212, 175, 55, 0.55)'
                    : 'rgba(234, 88, 12, 0.45)',
              }}
            />

            {guidedSnap.completed ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <p
                  className="text-lg font-semibold"
                  style={{
                    color: skinId === 'adult_studio' ? '#FAF7F0' : '#18181B',
                  }}
                >
                  Song Complete — {guidedSnap.score} pts ({guidedSnap.hitsCount}/
                  {guidedSnap.totalNotes} notes)
                </p>
                <button
                  type="button"
                  onClick={startGuided}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Play Again
                </button>
              </div>
            ) : (
              guidedSnap.visibleNotes.map((item) => {
                const displayKey = findMatchingDisplayKey(item.note, keys);
                if (!displayKey) return null;
                const barHeightPct = Math.max(8, Math.min(34, item.heightProgress * 100));
                const bottomPct = Math.max(2, (1 - item.yProgress) * 92);
                const keyColors = skin.getKeyColors(displayKey);

                return (
                  <div
                    key={item.index}
                    className="absolute flex items-center justify-center rounded-md text-[11px] font-semibold shadow-sm transition-transform"
                    style={{
                      left: `${displayKey.leftPercent + 0.25}%`,
                      width: `${Math.max(1.8, displayKey.widthPercent - 0.5)}%`,
                      bottom: `${bottomPct}%`,
                      height: `${barHeightPct}%`,
                      backgroundColor:
                        skinId === 'kids_rainbow'
                          ? keyColors.idleBackground
                          : displayKey.isBlack
                            ? '#D4AF37'
                            : '#FDE68A',
                      color:
                        skinId === 'kids_rainbow'
                          ? keyColors.textColor
                          : '#18181B',
                    }}
                  >
                    <span className="truncate px-1">{item.note}</span>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Interactive Multi-Touch & Glissando Piano Keyboard */}
        <div
          className="relative h-56 sm:h-64 w-full select-none touch-none overflow-hidden rounded-xl border"
          style={{ borderColor: skin.housingBorder }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          role="application"
          aria-label="Interactive Virtual Piano Keyboard"
        >
          {/* White Keys */}
          {whiteKeys.map((key) => {
            const isActive = activeSet.has(key.id);
            const isTarget = targetMatchSet.has(key.id);
            const colors = skin.getKeyColors(key);

            const bg = isActive
              ? colors.activeBackground
              : isTarget
                ? colors.targetBackground
                : colors.idleBackground;

            return (
              <div
                key={key.id}
                data-note-id={key.id}
                className="absolute top-0 bottom-0 flex flex-col items-center justify-end pb-3 transition-transform duration-75 cursor-pointer"
                style={{
                  left: `${key.leftPercent}%`,
                  width: `${key.widthPercent}%`,
                  backgroundColor: bg,
                  color: isTarget && skinId === 'kids_rainbow' ? '#18181B' : colors.textColor,
                  borderRight: `1px solid ${colors.borderColor}`,
                  transform: isActive ? 'translateY(3px)' : 'translateY(0)',
                  boxShadow: isActive
                    ? 'inset 0 3px 8px rgba(0,0,0,0.22)'
                    : 'inset 0 -4px 0 rgba(0,0,0,0.08)',
                }}
              >
                {skin.showAnimalIcons && key.animalEmoji && (
                  <span
                    className="mb-1 text-lg sm:text-xl leading-none pointer-events-none"
                    aria-label={key.animalName}
                  >
                    {key.animalEmoji}
                  </span>
                )}

                {skin.showSolfege && key.solfege && (
                  <span className="text-[11px] font-bold leading-tight pointer-events-none">
                    {key.solfege}
                  </span>
                )}

                <span
                  className="text-[11px] font-semibold tracking-tight pointer-events-none"
                  style={{
                    color:
                      key.pitchClass === 'C' && !skin.showSolfege
                        ? skin.octaveMarkerColor
                        : undefined,
                  }}
                >
                  {key.note}
                </span>

                {key.keyboardBinding && (
                  <span className="mt-0.5 font-mono text-[10px] opacity-65 pointer-events-none">
                    {key.keyboardBinding}
                  </span>
                )}
              </div>
            );
          })}

          {/* Black Keys */}
          {blackKeys.map((key) => {
            const isActive = activeSet.has(key.id);
            const isTarget = targetMatchSet.has(key.id);
            const colors = skin.getKeyColors(key);

            const bg = isActive
              ? colors.activeBackground
              : isTarget
                ? colors.targetBackground
                : colors.idleBackground;

            return (
              <div
                key={key.id}
                data-note-id={key.id}
                className="absolute top-0 z-10 flex flex-col items-center justify-end pb-2.5 rounded-b-lg transition-transform duration-75 cursor-pointer"
                style={{
                  left: `${key.leftPercent}%`,
                  width: `${key.widthPercent}%`,
                  height: '61%',
                  backgroundColor: bg,
                  color: isActive || isTarget ? '#18181B' : colors.textColor,
                  border: `1px solid ${colors.borderColor}`,
                  transform: isActive ? 'translateY(3px)' : 'translateY(0)',
                  boxShadow: isActive
                    ? '0 1px 2px rgba(0,0,0,0.4)'
                    : '0 5px 10px rgba(0,0,0,0.35)',
                }}
              >
                <span className="text-[10px] font-medium pointer-events-none">
                  {key.pitchClass}
                </span>
                {key.keyboardBinding && (
                  <span className="mt-0.5 font-mono text-[9px] opacity-70 pointer-events-none">
                    {key.keyboardBinding}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

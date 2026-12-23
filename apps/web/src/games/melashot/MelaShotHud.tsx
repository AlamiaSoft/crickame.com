import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { getPrizeById, MELA_BOARDS, MELA_PRIZES } from './boards';
import type { MelaHudSnapshot, MelaProfile } from './types';

interface MelaShotHudProps {
  hud: MelaHudSnapshot;
  profile: MelaProfile;
  audio: AudioSettings;
  onSelectBoardPreview: (boardId: number) => void;
  onPayAndStartBoard: (boardId: number) => void;
  onFreeRefill: () => void;
  onWatchExtraPellets: () => void;
  onPauseToggle: () => void;
  onReturnStall: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

export const MelaShotHud: React.FC<MelaShotHudProps> = ({
  hud,
  profile,
  audio,
  onSelectBoardPreview,
  onPayAndStartBoard,
  onFreeRefill,
  onWatchExtraPellets,
  onPauseToggle,
  onReturnStall,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const [prizeShelfOpen, setPrizeShelfOpen] = useState(false);

  const selectedBoard =
    MELA_BOARDS.find((b) => b.id === hud.boardId) ?? MELA_BOARDS[0];
  const [chapter, setChapter] = useState<number>(selectedBoard.chapter || 1);

  useEffect(() => {
    setChapter(selectedBoard.chapter || 1);
  }, [selectedBoard.chapter]);

  const totalChapters = useMemo(() => {
    let maxCh = 1;
    for (const b of MELA_BOARDS) {
      if (b.chapter > maxCh) maxCh = b.chapter;
    }
    return maxCh;
  }, []);

  const chapterBoards = useMemo(
    () => MELA_BOARDS.filter((b) => b.chapter === chapter),
    [chapter]
  );

  const activeChapterName =
    chapterBoards[0]?.chapterName ?? selectedBoard.chapterName;

  const selectedPrize = getPrizeById(selectedBoard.prizeId);
  const nextBoard = MELA_BOARDS.find((b) => b.id === hud.boardId + 1) ?? null;

  const canAffordSelected = profile.tokens >= selectedBoard.feeTokens;
  const targetsCleared = hud.targetsTotal - hud.targetsRemaining;
  const accuracyPct =
    hud.shotsFired > 0
      ? Math.round((hud.shotsHit / hud.shotsFired) * 100)
      : 100;

  const clearedStageCount = useMemo(
    () =>
      Object.values(profile.boardClears).filter((count) => count > 0).length,
    [profile.boardClears]
  );

  const handleSelectChapter = (nextCh: number) => {
    const clamped = Math.max(1, Math.min(totalChapters, nextCh));
    setChapter(clamped);
    const firstInChapter = MELA_BOARDS.find((b) => b.chapter === clamped);
    if (firstInChapter) {
      onSelectBoardPreview(firstInChapter.id);
    }
  };

  const handlePickRandomStage = () => {
    if (MELA_BOARDS.length <= 1) return;
    let pick = MELA_BOARDS[Math.floor(Math.random() * MELA_BOARDS.length)];
    if (pick.id === selectedBoard.id) {
      pick = MELA_BOARDS[(pick.id) % MELA_BOARDS.length];
    }
    setChapter(pick.chapter);
    onSelectBoardPreview(pick.id);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ACTIVE PLAY HUD */}
      {hud.phase === 'PLAYING' && (
        <>
          <div className="flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
            {/* Top-Left: Stage & target progress */}
            <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-amber-500/30 bg-[#16101E]/[0.88] px-3.5 py-2 shadow-lg">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                  Stage {hud.boardId} · {hud.boardName}
                </div>
                <div className="flex items-baseline gap-2 text-xs text-amber-50/90">
                  <span className="font-mono-num text-base font-extrabold text-white">
                    {targetsCleared}/{hud.targetsTotal}
                  </span>
                  <span className="text-amber-200/70">targets cleared</span>
                  {hud.streak >= 2 && (
                    <span className="font-mono-num font-bold text-amber-400">
                      · {hud.streak}x streak
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Top-Right: Tokens, Score & Quick Controls */}
            <div className="pointer-events-auto flex items-center gap-2">
              <div className="hidden items-center gap-3 rounded-xl border border-amber-500/30 bg-[#16101E]/[0.88] px-3.5 py-2 shadow-lg sm:flex">
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/[0.65]">
                    Score
                  </div>
                  <div className="font-mono-num text-sm font-extrabold text-white">
                    {hud.score.toLocaleString()}
                  </div>
                </div>
                <div className="h-6 w-px bg-amber-500/20" />
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/[0.65]">
                    Tokens
                  </div>
                  <div className="font-mono-num text-sm font-extrabold text-amber-300">
                    {profile.tokens}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-amber-500/30 bg-[#16101E]/[0.88] text-amber-100 shadow-lg transition-colors hover:border-amber-400 hover:bg-[#221830]"
              >
                {audio.muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={onPauseToggle}
                aria-label="Pause game"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-amber-500/30 bg-[#16101E]/[0.88] text-amber-100 shadow-lg transition-colors hover:border-amber-400 hover:bg-[#221830]"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Transient Stage Banner */}
          {hud.bannerText && (
            <div className="mx-auto mt-1 rounded-xl border border-amber-400/[0.45] bg-[#1B1226]/[0.92] px-4 py-1.5 text-center text-xs font-bold tracking-wide text-amber-200 shadow-xl sm:text-sm">
              {hud.bannerText}
            </div>
          )}

          {/* Bottom Bar: Brass Pellet Tray (Left) & Steady Aim Meter (Right) */}
          <div className="flex items-end justify-between gap-3 px-3 pb-3 sm:px-5 sm:pb-4">
            <div className="pointer-events-auto rounded-xl border border-amber-500/30 bg-[#16101E]/[0.88] px-3.5 py-2.5 shadow-lg">
              <div className="mb-1.5 flex items-center justify-between gap-4 text-[11px] font-bold uppercase tracking-wider text-amber-200/80">
                <span>Air Rifle Pellets</span>
                <span className="font-mono-num text-amber-300">
                  {hud.pelletsLeft} left
                </span>
              </div>
              <div className="flex max-w-[220px] flex-wrap items-center gap-1.5 sm:max-w-[280px]">
                {Array.from({ length: Math.min(24, hud.pelletsMax) }).map(
                  (_, idx) => {
                    const filled = idx < hud.pelletsLeft;
                    return (
                      <span
                        key={idx}
                        className={`h-3.5 w-2 rounded-t-full rounded-b-sm transition-all ${
                          filled
                            ? 'bg-gradient-to-b from-amber-300 to-amber-600 shadow-[0_0_6px_rgba(251,191,36,0.45)]'
                            : 'bg-slate-700/60'
                        }`}
                      />
                    );
                  }
                )}
              </div>
            </div>

            <div className="hidden rounded-xl border border-amber-500/30 bg-[#16101E]/[0.85] px-3.5 py-2 shadow-lg sm:block">
              <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-wider text-amber-200/75">
                <span>Steady Aim</span>
                <span className="font-mono-num text-amber-300">
                  {Math.round(hud.steadyRatio * 100)}%
                </span>
              </div>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-75"
                  style={{ width: `${Math.round(hud.steadyRatio * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </>
      )}

      {/* STALL MENU (Live Fairground Plywood Board Shines Behind) */}
      {hud.phase === 'STALL_MENU' && (
        <>
          <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
            <div className="pointer-events-auto">
              <button
                type="button"
                onClick={onBackToHub}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/[0.35] bg-[#16101E]/[0.92] px-3 py-1.5 text-xs font-bold text-slate-100 shadow-lg transition-colors hover:bg-[#241934] whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Arcade</span>
              </button>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
              <div className="flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-500/[0.35] bg-[#16101E]/[0.92] px-3 py-1.5 shadow-lg">
                <Coins className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span className="font-mono-num text-sm font-extrabold text-amber-200">
                  {profile.tokens} Tokens
                </span>
                {profile.tokens < 10 && (
                  <button
                    type="button"
                    onClick={onFreeRefill}
                    className="ml-1 rounded-lg bg-amber-500 px-2 py-0.5 text-[11px] font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
                  >
                    +25
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPrizeShelfOpen(true)}
                className="flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-500/[0.35] bg-[#16101E]/[0.92] px-3 py-1.5 text-xs font-bold text-amber-100 shadow-lg transition-colors hover:border-amber-400 hover:bg-[#231731]"
              >
                <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>
                  Prizes {profile.unlockedPrizes.length}/{MELA_PRIZES.length}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Audio settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-amber-500/[0.35] bg-[#16101E]/[0.92] text-amber-100 shadow-lg transition-colors hover:border-amber-400 hover:bg-[#231731]"
              >
                {audio.muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Bottom Docked 100-Stage Fairground Browser */}
          <div className="pointer-events-auto mx-auto w-full max-w-4xl px-3 pb-3 sm:px-5 sm:pb-4">
            <div className="rounded-2xl border border-amber-500/[0.35] bg-[#150F1E]/[0.92] p-3.5 shadow-2xl backdrop-blur-md sm:p-4">
              {/* Header + Chapter Navigation */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2">
                    <h1 className="font-display text-base font-extrabold tracking-tight text-amber-100 sm:text-lg">
                      Mela Shot
                    </h1>
                    <span className="font-mono-num text-xs font-semibold text-amber-300/80">
                      {clearedStageCount}/{MELA_BOARDS.length} stages cleared
                    </span>
                  </div>
                  <p className="truncate text-xs text-amber-200/75">
                    Stage {selectedBoard.id}:{' '}
                    <span className="font-bold text-white">
                      {selectedBoard.name}
                    </span>{' '}
                    · {selectedBoard.formationLabel}
                  </p>
                </div>

                {/* Chapter Switcher + Random Stage */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectChapter(chapter - 1)}
                    disabled={chapter <= 1}
                    aria-label="Previous chapter"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-[#1F162B] text-amber-100 transition-colors hover:border-amber-400 disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <div className="min-w-[148px] rounded-lg border border-amber-500/25 bg-[#1F162B] px-2.5 py-1 text-center">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                      Chapter {chapter}/{totalChapters}
                    </div>
                    <div className="truncate text-xs font-bold text-white">
                      {activeChapterName}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectChapter(chapter + 1)}
                    disabled={chapter >= totalChapters}
                    aria-label="Next chapter"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/30 bg-[#1F162B] text-amber-100 transition-colors hover:border-amber-400 disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={handlePickRandomStage}
                    title="Preview a random stage out of 100"
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-amber-500/30 bg-[#1F162B] px-2.5 text-xs font-bold text-amber-200 transition-colors hover:border-amber-400 hover:text-white"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Random</span>
                  </button>
                </div>
              </div>

              {/* 10-Stage Grid for Active Chapter */}
              <div className="mb-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                {chapterBoards.map((b) => {
                  const isSelected = b.id === selectedBoard.id;
                  const cleared = (profile.boardClears[b.id] ?? 0) > 0;
                  const isFinale = b.id % 10 === 0;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onSelectBoardPreview(b.id)}
                      className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl border px-1 py-1.5 transition-all ${
                        isSelected
                          ? 'border-amber-400 bg-amber-500/25 shadow-[0_0_14px_rgba(245,158,11,0.28)]'
                          : isFinale
                            ? 'border-rose-400/40 bg-rose-950/[0.35] hover:border-amber-400/70'
                            : 'border-amber-500/20 bg-[#1F162B]/[0.85] hover:border-amber-400/50 hover:bg-[#271C36]'
                      }`}
                    >
                      <span className="font-mono-num text-sm font-extrabold text-white">
                        {b.id}
                      </span>
                      <span className="text-[10px] font-semibold text-amber-300/[0.85]">
                        {b.feeTokens}T
                      </span>
                      {cleared && (
                        <Check
                          className="absolute right-1 top-1 h-3 w-3 text-emerald-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Selected Stage Specs + Primary Play CTA */}
              <div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-center">
                <div className="text-xs text-amber-200/80">
                  <span className="font-semibold text-white">
                    {selectedBoard.targetSpecs.length} targets
                  </span>{' '}
                  · {selectedBoard.pellets} pellets · Full Clear:{' '}
                  <span className="font-bold text-amber-300">
                    +{selectedBoard.clearTokens} Tokens
                  </span>{' '}
                  &amp;{' '}
                  <span className="font-semibold text-white">
                    {selectedPrize.name}
                  </span>
                </div>

                {canAffordSelected ? (
                  <button
                    type="button"
                    onClick={() => onPayAndStartBoard(selectedBoard.id)}
                    className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition-transform hover:brightness-110 active:scale-[0.98]"
                  >
                    <Crosshair className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Play Stage {selectedBoard.id} · {selectedBoard.feeTokens}{' '}
                      Tokens
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onFreeRefill}
                    className="flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg transition-transform hover:bg-emerald-400 active:scale-[0.98]"
                  >
                    <Coins className="h-4 w-4" aria-hidden="true" />
                    <span>Out of Tokens · Free +25</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* PRIZE SHELF MODAL */}
      {prizeShelfOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-2xl rounded-2xl border border-amber-500/40 bg-[#171121] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-extrabold text-amber-100">
                  Fairground Prize Shelf
                </h2>
                <p className="text-xs text-amber-200/70">
                  Clear every target on a stage to claim its chapter prize
                  keepsake.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrizeShelfOpen(false)}
                aria-label="Close prize shelf"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-[#231932] text-amber-100 hover:border-amber-400"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {MELA_PRIZES.map((prize) => {
                const unlocked = profile.unlockedPrizes.includes(prize.id);
                const sourceBoard = MELA_BOARDS.find(
                  (b) => b.prizeId === prize.id
                );
                return (
                  <div
                    key={prize.id}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition-colors ${
                      unlocked
                        ? 'border-amber-400/50 bg-amber-500/10'
                        : 'border-slate-700/70 bg-slate-900/60 opacity-75'
                    }`}
                  >
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: unlocked
                          ? `${prize.accentHex}26`
                          : 'rgba(51,65,85,0.45)',
                        color: unlocked ? prize.accentHex : '#94A3B8',
                      }}
                    >
                      <Award className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {prize.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider ${
                            unlocked ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          {unlocked ? 'Won' : prize.valueLabel}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-amber-100/70">
                        {prize.description}
                      </p>
                      {!unlocked && sourceBoard && (
                        <div className="mt-1 text-[11px] font-semibold text-amber-300/80">
                          Clear a {sourceBoard.chapterName} stage (Ch{' '}
                          {sourceBoard.chapter})
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ROUND CLEAR (FULL BOARD JACKPOT) MODAL */}
      {hud.phase === 'ROUND_CLEAR' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-400/[0.55] bg-[#171121]/95 p-5 shadow-2xl">
            <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Stage {hud.boardId} Cleared</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white">
              Sharpshooter Jackpot!
            </h2>
            <p className="mt-1 text-xs text-amber-200/75">
              Every balloon &amp; plastic toy cleared on {hud.boardName}.
            </p>

            <div className="my-4 grid grid-cols-3 gap-2 rounded-xl border border-amber-500/25 bg-[#211730] p-3 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-200/[0.65]">
                  Tokens Won
                </div>
                <div className="font-mono-num text-lg font-extrabold text-emerald-400">
                  +{hud.payoutTokens}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-200/[0.65]">
                  Score
                </div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-200/[0.65]">
                  Accuracy
                </div>
                <div className="font-mono-num text-lg font-extrabold text-amber-300">
                  {accuracyPct}%
                </div>
              </div>
            </div>

            {hud.wonPrize && (
              <div className="mb-4 flex items-center gap-3 rounded-xl border border-amber-400/[0.45] bg-amber-500/[0.12] p-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: `${hud.wonPrize.accentHex}29`,
                    color: hud.wonPrize.accentHex,
                  }}
                >
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                    {hud.prizeWasNew ? 'New Prize Unlocked' : 'Prize Collected'}
                  </div>
                  <div className="text-sm font-extrabold text-white">
                    {hud.wonPrize.name}
                  </div>
                  <div className="text-xs text-amber-100/75">
                    {hud.wonPrize.description}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {nextBoard && profile.tokens >= nextBoard.feeTokens && (
                <button
                  type="button"
                  onClick={() => onPayAndStartBoard(nextBoard.id)}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>
                    Next: Stage {nextBoard.id} · {nextBoard.feeTokens} Tokens
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPayAndStartBoard(selectedBoard.id)}
                  disabled={profile.tokens < selectedBoard.feeTokens}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-[#241934] px-3 py-2 text-xs font-bold text-amber-100 hover:border-amber-400 disabled:opacity-45"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Play Again · {selectedBoard.feeTokens}T</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnStall}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
                >
                  Stage Select
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OUT OF PELLETS MODAL */}
      {hud.phase === 'OUT_OF_PELLETS' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#171121]/95 p-5 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Out of Pellets · Stage {hud.boardId}
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-white">
              {hud.targetsRemaining === 1
                ? 'Just 1 Target Left!'
                : `${hud.targetsRemaining} Targets Remaining`}
            </h2>
            <p className="mt-1 text-xs text-amber-200/75">
              You cleared {targetsCleared} of {hud.targetsTotal} targets on{' '}
              {hud.boardName} ({accuracyPct}% accuracy).
            </p>

            <div className="my-4 flex items-center justify-between rounded-xl border border-amber-500/25 bg-[#211730] px-4 py-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-amber-200/[0.65]">
                  Score
                </div>
                <div className="font-mono-num text-base font-extrabold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-bold uppercase text-amber-200/[0.65]">
                  Bonus Tokens
                </div>
                <div className="font-mono-num text-base font-extrabold text-amber-300">
                  +{hud.payoutTokens}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              {!hud.extraPelletsUsed && (
                <button
                  type="button"
                  onClick={onWatchExtraPellets}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:brightness-110"
                >
                  <Tv className="h-4 w-4" aria-hidden="true" />
                  <span>Bonus · +4 Extra Pellets</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {profile.tokens >= selectedBoard.feeTokens ? (
                  <button
                    type="button"
                    onClick={() => onPayAndStartBoard(selectedBoard.id)}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-[#241934] px-3 py-2 text-xs font-bold text-amber-100 hover:border-amber-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Fresh Board · {selectedBoard.feeTokens}T</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onFreeRefill}
                    className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Free +25 Tokens</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onReturnStall}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
                >
                  Stage Select
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED MODAL */}
      {hud.phase === 'PAUSED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.65] p-4 backdrop-blur-sm"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-xs rounded-2xl border border-amber-500/40 bg-[#171121]/95 p-5 shadow-2xl">
            <h2 className="font-display text-xl font-extrabold text-white">
              Paused
            </h2>
            <p className="mt-1 text-xs text-amber-200/70">
              Stage {hud.boardId} · {hud.pelletsLeft} pellets left
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume Shooting</span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/[0.35] bg-[#241934] px-4 py-2 text-xs font-bold text-amber-100 hover:border-amber-400"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Sound &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={onReturnStall}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-bold text-slate-200 hover:border-slate-500"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

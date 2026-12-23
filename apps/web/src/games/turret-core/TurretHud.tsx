import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Flame,
  Gift,
  HeartHandshake,
  Music,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Shield,
  Shuffle,
  Skull,
  Sparkles,
  Star,
  Target,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import type {
  FormationKind,
  PlayerProfile,
  StageDefinition,
  TurretHudSnapshot,
  WorldPack,
} from './types';

interface TurretHudProps {
  world: WorldPack;
  hud: TurretHudSnapshot;
  profile: PlayerProfile;
  audio: AudioSettings;
  onStartStage: (stageId: number) => void;
  onNextStage: () => void;
  onPauseToggle: () => void;
  onReturnHub: () => void;
  onOpenWorkshop: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onWatchRevive: () => void;
  onDeclineRevive: () => void;
  onWatchDoubleCoins: () => void;
  onBackToHub: () => void;
}

function getWeaponLabel(weapon: TurretHudSnapshot['activeWeapon']): string | null {
  switch (weapon) {
    case 'spread':
      return '3-Way Spread';
    case 'frost':
      return 'Frost Shells';
    case 'rail':
      return 'Piercing Rail';
    default:
      return null;
  }
}

function getRankColor(rank: TurretHudSnapshot['earnedRank']): string {
  switch (rank) {
    case 'S+':
      return 'text-amber-300';
    case 'S':
      return 'text-orange-400';
    case 'A':
      return 'text-sky-400';
    case 'B':
      return 'text-emerald-400';
    default:
      return 'text-slate-300';
  }
}

function getStageEnemySummary(stage: StageDefinition, world: WorldPack): string[] {
  const custom = world.rules.enemySummaryLabels ?? {};
  const labels = new Map<FormationKind, string>([
    ['v_flock', custom.v_flock ?? 'Flocks'],
    ['parabolic_arc', custom.parabolic_arc ?? 'Arcs'],
    ['dive_squad', custom.dive_squad ?? 'Dive Squad'],
    ['bomber_escort', custom.bomber_escort ?? 'Bombers'],
    ['armored_pair', custom.armored_pair ?? 'Armored'],
    ['civilian_mix', custom.civilian_mix ?? world.civilianLabel],
    ['meteor_shower', custom.meteor_shower ?? 'Meteors'],
    ['zigzag_patrol', custom.zigzag_patrol ?? 'Zig-Zag'],
    ['hazard_spawn', custom.hazard_spawn ?? world.hazardLabel],
    ['golden_streak', 'Golden'],
  ]);
  const found: string[] = [];
  for (const beat of stage.beats) {
    const lbl = labels.get(beat.formation);
    if (lbl && !found.includes(lbl)) {
      found.push(lbl);
    }
    if (found.length >= 4) break;
  }
  return found;
}

export const TurretHud: React.FC<TurretHudProps> = ({
  world,
  hud,
  profile,
  audio,
  onStartStage,
  onNextStage,
  onPauseToggle,
  onReturnHub,
  onOpenWorkshop,
  onOpenAudio,
  onToggleMute,
  onWatchRevive,
  onDeclineRevive,
  onWatchDoubleCoins,
  onBackToHub,
}) => {
  const worldRecords = profile.stageRecords ?? {};
  const totalChapters = Math.max(1, Math.ceil(world.stages.length / 10));

  const [selectedStageId, setSelectedStageId] = useState<number>(1);
  const [chapterPage, setChapterPage] = useState<number>(1);
  const [bossOnly, setBossOnly] = useState<boolean>(false);
  const [copiedCard, setCopiedCard] = useState(false);

  useEffect(() => {
    setSelectedStageId(1);
    setChapterPage(1);
    setBossOnly(false);
  }, [world.id]);

  useEffect(() => {
    if (hud.phase !== 'STAGE_CLEAR') {
      setCopiedCard(false);
    }
  }, [hud.phase]);

  const isHub = hud.phase === 'CAMPAIGN_HUB';
  const isPlaying = hud.phase === 'PLAYING';
  const isPaused = hud.phase === 'PAUSED';
  const isReviveOffer = hud.phase === 'REVIVE_OFFER';
  const isStageClear = hud.phase === 'STAGE_CLEAR';
  const isGameOver = hud.phase === 'GAME_OVER';
  const isOrbital = world.rendererTheme.accentTone === 'sky';
  const isQuotaFail = hud.failReason === 'quota';

  const selectedStage =
    world.stages.find((s) => s.id === selectedStageId) ?? world.stages[0];

  const visibleStages = useMemo(() => {
    if (bossOnly) {
      const bosses = world.stages.filter((s) => s.isBossStage);
      const start = (chapterPage - 1) * 10;
      return bosses.slice(start, start + 10);
    }
    const start = (chapterPage - 1) * 10;
    return world.stages.slice(start, start + 10);
  }, [world.stages, chapterPage, bossOnly]);

  const maxPages = bossOnly
    ? Math.max(1, Math.ceil(world.stages.filter((s) => s.isBossStage).length / 10))
    : totalChapters;

  const currentChapterBiome =
    visibleStages[0]?.biomeTag ?? selectedStage.biomeTag ?? 'Sector';

  const selectStageAndSyncPage = (stageId: number) => {
    setSelectedStageId(stageId);
    if (!bossOnly) {
      setChapterPage(Math.floor((stageId - 1) / 10) + 1);
    }
  };

  const handleJumpRandom = () => {
    const pool = bossOnly
      ? world.stages.filter((s) => s.isBossStage)
      : world.stages;
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setSelectedStageId(picked.id);
    if (bossOnly) {
      const idx = pool.findIndex((s) => s.id === picked.id);
      setChapterPage(Math.floor(idx / 10) + 1);
    } else {
      setChapterPage(Math.floor((picked.id - 1) / 10) + 1);
    }
  };

  const selectedEnemyMix = useMemo(
    () => getStageEnemySummary(selectedStage, world),
    [selectedStage, world]
  );

  const totalStars = world.stages.reduce(
    (sum, s) => sum + (worldRecords[s.id]?.stars ?? 0),
    0
  );
  const maxTotalStars = world.stages.length * 3;
  const accuracy =
    hud.shotsFired > 0 ? Math.round((hud.shotsHit / hud.shotsFired) * 100) : 0;
  const weaponLabel = getWeaponLabel(hud.activeWeapon);

  const handleCopyScoreCard = async () => {
    const starsStr = '★'.repeat(hud.earnedStars) + '☆'.repeat(3 - hud.earnedStars);
    const shareText = `${world.title} · Stage ${hud.stageId} (${hud.stageName})\nRank ${hud.earnedRank} ${starsStr} · Score ${hud.score.toLocaleString()}\nAccuracy ${accuracy}% · Max Streak ${hud.maxStreak}x`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedCard(true);
      window.setTimeout(() => setCopiedCard(false), 2200);
    } catch {
      setCopiedCard(true);
      window.setTimeout(() => setCopiedCard(false), 2200);
    }
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* ACTIVE PLAY ULTRA-SLIM SPLIT TOP BAR (Leaves Sky Open) */}
      {(isPlaying || isPaused || isReviveOffer) && (
        <header className="pointer-events-auto flex items-start justify-between gap-2 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
          {/* Top-Left: Shields + Quota / Boss HP */}
          <div className="flex min-w-0 max-w-[54%] flex-col gap-1.5 rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <div
                className="flex items-center gap-0.5"
                aria-label={`Bastion shields ${hud.hp} of ${hud.maxHp}`}
              >
                {Array.from({ length: hud.maxHp }).map((_, idx) => (
                  <Shield
                    key={idx}
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${
                      idx < hud.hp
                        ? isOrbital
                          ? 'fill-sky-400 text-sky-400'
                          : 'fill-orange-500 text-orange-500'
                        : 'fill-slate-800/80 text-slate-600'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span className="font-mono-num text-[11px] font-bold text-slate-200">
                S{hud.stageId}
              </span>
            </div>

            {hud.isBossStage && hud.bossName ? (
              <div className="flex items-center gap-1.5">
                <Skull
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hud.bossEnraged ? 'text-red-400' : 'text-rose-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-900 ring-1 ring-rose-500/40 sm:w-32">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.bossEnraged
                        ? 'bg-gradient-to-r from-red-600 to-amber-400'
                        : 'bg-gradient-to-r from-rose-600 to-orange-400'
                    }`}
                    style={{ width: `${Math.round(hud.bossHpRatio * 100)}%` }}
                  />
                </div>
                <span className="font-mono-num text-[10px] font-bold text-rose-300">
                  {hud.bossEnraged
                    ? 'P2'
                    : `${Math.round(hud.bossHpRatio * 100)}%`}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Target
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isOrbital ? 'text-sky-400' : 'text-orange-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-900 sm:w-28">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.targetsDown >= hud.quotaTargets && hud.quotaTargets > 0
                        ? 'bg-emerald-400'
                        : isOrbital
                          ? 'bg-sky-400'
                          : 'bg-orange-400'
                    }`}
                    style={{ width: `${Math.round(hud.stageProgress * 100)}%` }}
                  />
                </div>
                <span className="font-mono-num text-[11px] font-bold text-slate-200">
                  {hud.quotaTargets > 0
                    ? `${hud.targetsDown}/${hud.quotaTargets}`
                    : `${Math.round(hud.stageProgress * 100)}%`}
                </span>
              </div>
            )}
          </div>

          {/* Top-Right: Score + Streak + Mute + Pause */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="rounded-xl border border-slate-700/70 bg-slate-950/75 px-3 py-1.5 text-right">
              <div className="font-mono-num text-base font-extrabold leading-tight text-slate-50 sm:text-lg">
                {hud.score.toLocaleString()}
              </div>
              <div className="font-mono-num text-[10px] font-bold text-amber-300">
                {hud.streak > 1 ? `${hud.streak}x STREAK` : `${accuracy}% ACC`}
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/80 text-slate-200 transition-colors hover:bg-slate-800"
            >
              {audio.muted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onPauseToggle}
              aria-label={isPaused ? 'Resume stage' : 'Pause stage'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/80 text-slate-200 transition-colors hover:bg-slate-800"
            >
              {isPaused ? (
                <Play className="h-4 w-4" />
              ) : (
                <Pause className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* TRANSIENT STAGE ANNOUNCEMENT BANNER */}
      {isPlaying && hud.stageBanner && (
        <div className="pointer-events-none flex flex-col items-center px-4 pt-1 text-center">
          <div className="font-display text-2xl font-extrabold tracking-tight text-slate-50 drop-shadow-[0_4px_16px_rgba(2,6,23,0.95)] sm:text-3xl">
            {hud.stageBanner}
          </div>
          {hud.stageBannerSub && (
            <div className="mt-0.5 text-xs font-medium text-slate-200 drop-shadow-[0_2px_8px_rgba(2,6,23,0.95)] sm:text-sm">
              {hud.stageBannerSub}
            </div>
          )}
        </div>
      )}

      {/* ACTIVE PLAY SPLIT BOTTOM CORNERS (Flanking Turret: Left = Shells, Right = Fever & Weapon) */}
      {(isPlaying || isPaused) && (
        <div className="pointer-events-none flex items-end justify-between px-3 pb-3 sm:px-5 sm:pb-4">
          {/* Bottom-Left: Shell Drum */}
          <div className="rounded-xl border border-slate-700/70 bg-slate-950/[0.78] px-2.5 py-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>Shells</span>
              <span className="font-mono-num text-slate-100">
                {hud.feverActive ? 'INF' : `${hud.ammo}/${hud.maxAmmo}`}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-0.5">
              {Array.from({ length: hud.maxAmmo }).map((_, idx) => {
                const loaded = hud.feverActive || idx < hud.ammo;
                const reloading = !hud.feverActive && idx === hud.ammo;
                return (
                  <div
                    key={idx}
                    className="h-2.5 w-2 overflow-hidden rounded-[2px] bg-slate-800"
                  >
                    <div
                      className={`h-full w-full transition-all duration-75 ${
                        hud.feverActive
                          ? 'bg-amber-300'
                          : isOrbital
                            ? 'bg-sky-400'
                            : 'bg-orange-400'
                      }`}
                      style={{
                        opacity: loaded ? 1 : reloading ? 0.55 : 0,
                        transform: loaded
                          ? 'scaleY(1)'
                          : `scaleY(${hud.ammoReloadProgress})`,
                        transformOrigin: 'bottom',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Subtle First-Run Micro-Hint (positioned cleanly above turret) */}
          {isPlaying && hud.stageId === 1 && hud.shotsFired < 3 && (
            <div className="pointer-events-none fixed inset-x-0 bottom-[122px] hidden justify-center px-4 text-center sm:flex">
              <span className="rounded-full border border-slate-700/70 bg-slate-950/80 px-3.5 py-1 text-xs font-medium text-slate-100 shadow-lg backdrop-blur-sm">
                Tap to fire along aim line · Hold to track · Shoot down incoming bombs
              </span>
            </div>
          )}

          {/* Bottom-Right: Active Weapon + Fever Gauge */}
          <div className="flex flex-col items-end gap-1">
            {weaponLabel && (
              <div className="rounded-lg border border-sky-400/50 bg-slate-950/[0.85] px-2.5 py-1 font-mono-num text-[11px] font-bold text-sky-300">
                {weaponLabel} · {Math.ceil(hud.weaponRemaining)}s
              </div>
            )}
            <div className="rounded-xl border border-slate-700/70 bg-slate-950/[0.78] px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <Flame
                  className={`h-3.5 w-3.5 shrink-0 ${
                    hud.feverActive ? 'text-amber-300' : 'text-slate-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-800 sm:w-20">
                  <div
                    className={`h-full transition-[width] duration-100 ${
                      hud.feverActive
                        ? 'bg-gradient-to-r from-amber-300 to-orange-400'
                        : 'bg-amber-400/80'
                    }`}
                    style={{ width: `${Math.round(hud.fever)}%` }}
                  />
                </div>
                <span
                  className={`font-mono-num text-[10px] font-bold uppercase ${
                    hud.feverActive ? 'text-amber-300' : 'text-slate-300'
                  }`}
                >
                  {hud.feverActive ? '2x' : `${Math.round(hud.fever)}%`}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CAMPAIGN HUB OVERLAY */}
      {isHub && (
        <div className="pointer-events-auto fixed inset-0 flex flex-col justify-between overflow-y-auto bg-gradient-to-b from-slate-950/80 via-slate-950/[0.35] to-slate-950/[0.92] px-3.5 py-3.5 sm:px-6 sm:py-5">
          {/* Split Left / Right Compact Top Bar */}
          <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-2">
            {/* Top-Left: Back to Arcade Hub */}
            <button
              type="button"
              onClick={onBackToHub}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Arcade</span>
            </button>

            {/* Top-Right: Workshop Coins + Audio */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenWorkshop}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-amber-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono-num">
                  {profile.coins.toLocaleString()}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Open soundtrack settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700/80 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Music
                  className={`h-4 w-4 ${
                    isOrbital ? 'text-sky-400' : 'text-orange-400'
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Center 120+ Stage Campaign Selector */}
          <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center py-2.5 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-300">
              <span>
                {world.stages.length} Seeded Stages
              </span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span className="flex items-center gap-1 font-mono-num text-amber-300">
                <Star
                  className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                  aria-hidden="true"
                />
                {totalStars}/{maxTotalStars}
              </span>
            </div>

            <h1 className="mt-0.5 font-display text-3xl font-extrabold tracking-tight text-slate-50 drop-shadow-[0_6px_24px_rgba(2,6,23,0.92)] sm:text-4xl">
              {world.title.toUpperCase()}
            </h1>

            {/* Chapter / Filter Toolbar */}
            <div className="mt-3 flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={chapterPage <= 1}
                  onClick={() => setChapterPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous chapter"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <select
                  aria-label="Select chapter"
                  value={chapterPage}
                  onChange={(e) => setChapterPage(Number(e.target.value))}
                  className="h-9 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-100 outline-none focus:border-sky-400"
                >
                  {Array.from({ length: maxPages }, (_, idx) => {
                    const p = idx + 1;
                    if (bossOnly) {
                      return (
                        <option key={p} value={p}>
                          Boss Page {p}/{maxPages}
                        </option>
                      );
                    }
                    const firstStage = world.stages[(p - 1) * 10];
                    return (
                      <option key={p} value={p}>
                        Ch.{p} · {firstStage?.biomeTag ?? `S${(p - 1) * 10 + 1}-${p * 10}`}
                      </option>
                    );
                  })}
                </select>

                <button
                  type="button"
                  disabled={chapterPage >= maxPages}
                  onClick={() => setChapterPage((p) => Math.min(maxPages, p + 1))}
                  aria-label="Next chapter"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-200 transition-colors hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setBossOnly((b) => !b);
                    setChapterPage(1);
                  }}
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    bossOnly
                      ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                      : 'border-slate-700/80 bg-slate-900/90 text-slate-300 hover:text-slate-50'
                  }`}
                >
                  <Skull className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                  <span>Bosses</span>
                </button>

                <button
                  type="button"
                  onClick={handleJumpRandom}
                  className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 text-xs font-bold text-slate-200 transition-colors hover:border-slate-500 hover:bg-slate-800 whitespace-nowrap"
                >
                  <Shuffle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Random</span>
                </button>
              </div>
            </div>

            {/* 10-Stage Chapter Grid (5x2, all stages immediately playable!) */}
            <div className="mt-2.5 grid w-full grid-cols-5 gap-1.5 sm:gap-2">
              {visibleStages.map((stage) => {
                const rec = worldRecords[stage.id];
                const stars = rec?.stars ?? 0;
                const isSelected = stage.id === selectedStage.id;

                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => selectStageAndSyncPage(stage.id)}
                    className={`flex min-h-[72px] flex-col items-center justify-between rounded-xl border px-1 py-2 text-center transition-all ${
                      isSelected
                        ? isOrbital
                          ? 'border-sky-400 bg-sky-500/[0.22] text-slate-50 shadow-lg shadow-sky-950/50'
                          : 'border-orange-400 bg-orange-500/[0.22] text-slate-50 shadow-lg shadow-orange-950/50'
                        : stage.isBossStage
                          ? 'border-rose-500/[0.45] bg-slate-900/[0.85] text-slate-100 hover:border-rose-400'
                          : 'border-slate-700/80 bg-slate-900/80 text-slate-200 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {stage.isBossStage && (
                        <Skull
                          className="h-3 w-3 text-rose-400"
                          aria-hidden="true"
                        />
                      )}
                      <span className="font-mono-num">S{stage.id}</span>
                    </div>

                    <div className="w-full truncate px-0.5 text-[10px] font-bold leading-tight text-slate-100">
                      {rec?.bestRank
                        ? `${rec.bestRank} · ${stage.dynamics?.mutatorName.split(' ')[0] ?? ''}`
                        : stage.dynamics?.mutatorName ?? stage.name}
                    </div>

                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-2.5 w-2.5 ${
                            n <= stars
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-700'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Stage Briefing Card */}
            <div className="mt-3 w-full rounded-2xl border border-slate-700/80 bg-slate-900/[0.88] px-4 py-3 text-left">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>
                      Stage {selectedStage.id} · Ch.{selectedStage.chapter ?? 1} ({selectedStage.biomeTag ?? currentChapterBiome})
                    </span>
                    {selectedStage.dynamics?.mutatorName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className={selectedStage.isBossStage ? 'text-rose-400' : isOrbital ? 'text-sky-400' : 'text-orange-400'}>
                          {selectedStage.dynamics.mutatorName}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="truncate font-display text-lg font-bold text-slate-50">
                    {selectedStage.name}
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="flex items-center justify-end gap-1 font-mono-num text-xs font-bold text-amber-300">
                    <Coins className="h-3.5 w-3.5" aria-hidden="true" />+
                    {selectedStage.baseCoins}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {selectedStage.isBossStage
                      ? 'Boss Stage'
                      : `Quota ${selectedStage.quotaTargets ?? 14}`}
                  </div>
                </div>
              </div>

              <p className="mt-1 text-xs text-slate-300">
                {selectedStage.subtitle}
              </p>

              {/* Enemy & Dynamic Specs Strip */}
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-t border-slate-800/90 pt-2 text-[11px] font-medium text-slate-300">
                <span className="text-slate-400">
                  Enemies:{' '}
                  <span className="text-slate-100">
                    {selectedEnemyMix.join(', ')}
                  </span>
                </span>
                {selectedStage.windStrength ? (
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Wind className="h-3 w-3" aria-hidden="true" />
                    Wind {Math.round(Math.abs(selectedStage.windStrength) * 100)}%
                  </span>
                ) : null}
                {selectedStage.dynamics?.shieldLimit ? (
                  <span className="text-rose-300">
                    {selectedStage.dynamics.shieldLimit} Shields
                  </span>
                ) : null}
                {selectedStage.dynamics?.startingWeapon ? (
                  <span className="text-amber-300">
                    Start: {selectedStage.dynamics.startingWeapon.toUpperCase()}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Dominant Primary CTA */}
            <div className="mt-3 flex w-full items-center gap-2.5">
              <button
                type="button"
                onClick={() => onStartStage(selectedStage.id)}
                className={`flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-xl px-6 py-3 font-display text-base font-bold text-slate-950 shadow-lg transition-transform duration-150 active:scale-[0.98] whitespace-nowrap ${
                  isOrbital
                    ? 'bg-sky-400 shadow-sky-950/60 hover:bg-sky-300'
                    : 'bg-orange-500 shadow-orange-950/60 hover:bg-orange-400'
                }`}
              >
                <Play className="h-5 w-5 fill-slate-950" aria-hidden="true" />
                <span>Play Stage {selectedStage.id}</span>
              </button>

              <button
                type="button"
                onClick={onOpenWorkshop}
                className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-slate-900/[0.85] px-4 py-3 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Wrench
                  className="h-4 w-4 text-amber-400"
                  aria-hidden="true"
                />
                <span>Workshop</span>
              </button>
            </div>
          </div>

          {/* Bottom 3-Column Mechanics Legend */}
          <div className="mx-auto grid w-full max-w-xl grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5 text-center text-[11px] text-slate-300">
            <div>
              <div className="font-semibold text-slate-100">Line-of-Aim Fire</div>
              <div className="text-slate-400">Hold to track · Tap snap</div>
            </div>
            <div>
              <div className="font-semibold text-slate-100">
                Shoot Down Bombs
              </div>
              <div className="text-slate-400">Intercept enemy salvos</div>
            </div>
            <div>
              <div className="font-semibold text-slate-100">
                {world.hazardLabel}
              </div>
              <div className="text-slate-400">Chain-zap nearby foes</div>
            </div>
          </div>
        </div>
      )}

      {/* SECOND WIND / OVERTIME REVIVE OFFER MODAL */}
      {isReviveOffer && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/80 p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-sky-500/40 bg-[#121C30] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/[0.15]">
              <HeartHandshake
                className="h-6 w-6 text-sky-400"
                aria-hidden="true"
              />
            </div>
            <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-50">
              {isQuotaFail ? 'Need Overtime?' : 'Second Wind?'}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {isQuotaFail ? (
                <>
                  Quota fell short at{' '}
                  <span className="font-mono-num font-bold text-slate-100">
                    {hud.targetsDown}/{hud.quotaTargets} targets
                  </span>
                  . Claim free +12s Overtime and fresh targets to clear the stage.
                </>
              ) : (
                <>
                  Bastion shields depleted at{' '}
                  <span className="font-mono-num font-bold text-slate-100">
                    {hud.isBossStage
                      ? `${Math.round((1 - hud.bossHpRatio) * 100)}% boss damage`
                      : `${hud.targetsDown}/${hud.quotaTargets} quota`}
                  </span>
                  . Use your Second Wind to restore +3 Shields & clear incoming threats.
                </>
              )}
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onWatchRevive}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-5 py-3 font-display text-sm font-bold text-slate-950 shadow-lg shadow-sky-950/50 transition-colors hover:bg-sky-300 whitespace-nowrap"
              >
                <Zap className="h-4 w-4 fill-slate-950" aria-hidden="true" />
                <span>
                  {isQuotaFail
                    ? 'Overtime · +12s Bonus'
                    : 'Second Wind · +3 HP'}
                </span>
              </button>

              <button
                type="button"
                onClick={onDeclineRevive}
                className="min-h-[42px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                End Run
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE CLEAR VICTORY MODAL */}
      {isStageClear && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/90 bg-[#121C30] p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Stage {hud.stageId} Cleared
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-extrabold text-slate-50">
              {hud.stageName}
            </h2>

            {/* Stars & Rank */}
            <div className="mt-4 flex items-center justify-center gap-5">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`h-7 w-7 ${
                      n <= hud.earnedStars
                        ? 'fill-amber-400 text-amber-400 drop-shadow-[0_2px_10px_rgba(251,191,36,0.45)]'
                        : 'text-slate-700'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <div className="h-8 w-px bg-slate-800" aria-hidden="true" />
              <div className="text-left">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Rank
                </div>
                <div
                  className={`font-display text-3xl font-black leading-none ${getRankColor(
                    hud.earnedRank
                  )}`}
                >
                  {hud.earnedRank}
                </div>
              </div>
            </div>

            {/* Stats grid */}
            <div className="mt-4 grid grid-cols-3 gap-2 border-y border-slate-800 py-3.5">
              <div>
                <div className="font-mono-num text-base font-bold text-slate-50">
                  {hud.score.toLocaleString()}
                </div>
                <div className="text-[10px] text-slate-400">Score</div>
              </div>
              <div>
                <div className="font-mono-num text-base font-bold text-sky-400">
                  {accuracy}%
                </div>
                <div className="text-[10px] text-slate-400">Accuracy</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 font-mono-num text-base font-bold text-amber-300">
                  <Coins className="h-3.5 w-3.5" aria-hidden="true" />+
                  {hud.earnedCoins}
                </div>
                <div className="text-[10px] text-slate-400">
                  {hud.doubleCoinsClaimed ? '2x Claimed' : 'Coins'}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-5 flex flex-col gap-2.5">
              {!hud.doubleCoinsClaimed && (
                <button
                  type="button"
                  onClick={onWatchDoubleCoins}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/[0.15] px-4 py-2.5 text-xs font-bold text-amber-300 transition-colors hover:bg-amber-400/25 whitespace-nowrap"
                >
                  <Gift className="h-4 w-4" aria-hidden="true" />
                  <span>Claim 2x Bonus Coins (+{hud.earnedCoins})</span>
                </button>
              )}

              {hud.hasNextStage ? (
                <button
                  type="button"
                  onClick={onNextStage}
                  className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-base font-bold text-slate-950 transition-colors whitespace-nowrap ${
                    isOrbital
                      ? 'bg-sky-400 hover:bg-sky-300'
                      : 'bg-orange-500 hover:bg-orange-400'
                  }`}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Next Stage</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onReturnHub}
                  className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-display text-base font-bold text-slate-950 transition-colors hover:bg-emerald-300 whitespace-nowrap"
                >
                  <Orbit className="h-4 w-4" aria-hidden="true" />
                  <span>All Stages Cleared · Stage Map</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyScoreCard}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  {copiedCard ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-emerald-400"
                        aria-hidden="true"
                      />
                      <span className="text-emerald-300">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Share Card</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenWorkshop}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Workshop</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onReturnHub}
                className="min-h-[38px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Back to Stage Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {isPaused && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.78] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#121C30] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-slate-50">
              Paused
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Stage {hud.stageId} · {hud.stageName} · Score{' '}
              <span className="font-mono-num text-slate-200">
                {hud.score.toLocaleString()}
              </span>
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-slate-950 transition-colors whitespace-nowrap ${
                  isOrbital
                    ? 'bg-sky-400 hover:bg-sky-300'
                    : 'bg-orange-500 hover:bg-orange-400'
                }`}
              >
                <Play className="h-4 w-4 fill-slate-950" aria-hidden="true" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={() => onStartStage(hud.stageId)}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/75 px-5 py-2.5 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage</span>
              </button>

              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Music
                  className="h-4 w-4 text-orange-400"
                  aria-hidden="true"
                />
                <span>Soundtrack & Volume</span>
              </button>

              <button
                type="button"
                onClick={onReturnHub}
                className="mt-1 min-h-[40px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Return to Stage Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL */}
      {isGameOver && (
        <div
          className="pointer-events-auto fixed inset-0 flex items-center justify-center bg-slate-950/[0.82] p-4"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700/80 bg-[#121C30] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-50">
              {isQuotaFail ? 'Quota Missed' : 'Bastion Breached'}
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-400">
              Stage {hud.stageId} · {hud.stageName}
              {isQuotaFail && hud.quotaTargets > 0
                ? ` · ${hud.targetsDown}/${hud.quotaTargets} Targets`
                : ''}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-4 border-y border-slate-800 py-4">
              <div>
                <div className="font-mono-num text-xl font-bold text-orange-400">
                  {hud.score.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">Score</div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-bold text-sky-400">
                  {accuracy}%
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Accuracy
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-bold text-amber-300">
                  {hud.maxStreak}x
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Best Streak
                </div>
              </div>
              <div>
                <div className="font-mono-num text-xl font-bold text-slate-100">
                  {hud.targetsDown}
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Targets Down
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => onStartStage(hud.stageId)}
                className={`flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 font-display text-base font-bold text-slate-950 transition-colors whitespace-nowrap ${
                  isOrbital
                    ? 'bg-sky-400 hover:bg-sky-300'
                    : 'bg-orange-500 hover:bg-orange-400'
                }`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage {hud.stageId}</span>
              </button>

              <button
                type="button"
                onClick={onOpenWorkshop}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-5 py-2.5 text-xs font-bold text-amber-300 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <Wrench className="h-4 w-4" aria-hidden="true" />
                <span>
                  Upgrade in Workshop ({profile.coins.toLocaleString()} coins)
                </span>
              </button>

              <button
                type="button"
                onClick={onReturnHub}
                className="min-h-[40px] text-xs font-medium text-slate-400 transition-colors hover:text-slate-200"
              >
                Stage Map
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

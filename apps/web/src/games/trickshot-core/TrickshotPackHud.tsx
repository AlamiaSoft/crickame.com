import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Globe,
  Navigation,
  Pause,
  Play,
  Radio,
  RotateCcw,
  RotateCw,
  Scissors,
  Share2,
  Shuffle,
  Sparkles,
  Star,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AudioSettings } from '../arcade-pack/soundEngine';
import { TRICKSHOT_LEVELS_BY_GAME } from './trickshotLevels';
import type {
  BoomerangArcStyle,
  PortalPlacementMode,
  TrickshotGameId,
  TrickshotHudSnapshot,
  TrickshotProgress,
} from './trickshotTypes';
import {
  getCastDef,
  getWorldDef,
  hexToRgba,
  TRICKSHOT_CASTS,
  TRICKSHOT_WORLDS,
  type TrickshotCastId,
  type TrickshotWorldId,
} from './worldCastCatalog';

interface TrickshotPackHudProps {
  hud: TrickshotHudSnapshot;
  progress: TrickshotProgress;
  audio: AudioSettings;
  onPreviewLevel: (id: number) => void;
  onStartLevel: (id: number) => void;
  onSelectWorld: (worldId: TrickshotWorldId, pairDefaultCast: boolean) => void;
  onSelectCast: (castId: TrickshotCastId) => void;
  onToggleBoomerangCurve: () => void;
  onSetBoomerangArcStyle: (style: BoomerangArcStyle) => void;
  onTriggerSonarPing: () => void;
  onSetPortalMode: (mode: PortalPlacementMode) => void;
  onResetPortals: () => void;
  onTriggerBladeSplit: () => void;
  onTriggerWhistleBend: () => void;
  onReplayShot: () => void;
  onRecordClip: (shareWithFriend: boolean) => void;
  onExportCard: () => string;
  onPauseToggle: () => void;
  onReturnSelect: () => void;
  onOpenAudio: () => void;
  onToggleMute: () => void;
  onBackToHub: () => void;
}

const GAME_META: Record<
  TrickshotGameId,
  {
    title: string;
    subtitle: string;
    playCue: string;
    borderAccent: string;
    textAccent: string;
    ctaBg: string;
    selectedCell: string;
  }
> = {
  whistle: {
    title: 'Whistle Arrow',
    subtitle: 'Whistle-freeze mid-flight or on impact, then drag to bend manual angles — 2× bends ignite Overdrive',
    playCue: 'Drag & release to launch · Tap / Space mid-flight to Whistle Bend · Drag manually to aim & release!',
    borderAccent: 'border-rose-400/[0.45]',
    textAccent: 'text-rose-300',
    ctaBg: 'bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950',
    selectedCell: 'border-rose-400 bg-rose-500/[0.22] text-white',
  },
  prism: {
    title: 'Prism Splitter',
    subtitle: 'Split white lasers through crystal prisms into Red (R), Gold (G) & Cyan (C) rays',
    playCue: 'Aim into Crystal Prisms · Match R / G / C beams to color-locked targets',
    borderAccent: 'border-violet-400/[0.45]',
    textAccent: 'text-violet-300',
    ctaBg: 'bg-gradient-to-r from-violet-400 to-cyan-400 text-slate-950',
    selectedCell: 'border-violet-400 bg-violet-500/[0.22] text-white',
  },
  portal: {
    title: 'Portal Bankshot',
    subtitle: 'Mount custom Wormhole Gates on any wall or use stage portals to Overcharge & crack Armor',
    playCue: 'Shoot (1) or mount Move A (2) / Move B (3) on any wall · Warped shots crack Armored (ARM) targets!',
    borderAccent: 'border-cyan-400/[0.45]',
    textAccent: 'text-cyan-300',
    ctaBg: 'bg-gradient-to-r from-orange-400 to-cyan-400 text-slate-950',
    selectedCell: 'border-cyan-400 bg-cyan-500/[0.22] text-white',
  },
  boomerang: {
    title: 'Boomerang',
    subtitle: 'Sling deep teardrop arcs across the arena — Golden Return hits shatter Armor & Catches refund +1 Throw',
    playCue: 'Aim further for full-arena reach · Scroll / 1–3 for Narrow–Wide arc · Space / Right-Click flips Left/Right',
    borderAccent: 'border-amber-400/[0.45]',
    textAccent: 'text-amber-300',
    ctaBg: 'bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950',
    selectedCell: 'border-amber-400 bg-amber-500/[0.22] text-white',
  },
  pinball: {
    title: 'Pinball Escalator',
    subtitle: 'Bank off glowing bumpers to escalate speed & Power (P2 / P3) while refunding +1 bounce every hit',
    playCue: 'Hit glowing +P bumpers to escalate shot power & shatter P2 / P3 locked targets',
    borderAccent: 'border-yellow-400/50',
    textAccent: 'text-yellow-300',
    ctaBg: 'bg-gradient-to-r from-yellow-400 to-pink-400 text-slate-950',
    selectedCell: 'border-yellow-400 bg-yellow-500/[0.22] text-white',
  },
  sonar: {
    title: 'Sonar Sniper',
    subtitle: 'Map hidden arenas with Sonar Pings & kinetic wall-bounce echoes, then land blind stealth bankshots',
    playCue: 'Press Ping (Space / Right-Click) to sweep the dark arena · Wall bounces emit fresh echoes!',
    borderAccent: 'border-cyan-400/50',
    textAccent: 'text-cyan-300',
    ctaBg: 'bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950',
    selectedCell: 'border-cyan-400 bg-cyan-500/[0.22] text-white',
  },
  bladeboomerang: {
    title: 'Blade Boomerang',
    subtitle: 'Shred wooden barricades for +Reach & tap mid-flight to fan into deep Twin Razor Blades!',
    playCue: 'Move cursor across arena for deep reach · Scroll / 1–3 tunes Narrow–Wide arc · Tap / Space mid-flight to Split!',
    borderAccent: 'border-rose-400/[0.55]',
    textAccent: 'text-rose-300',
    ctaBg: 'bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950',
    selectedCell: 'border-rose-400 bg-rose-500/[0.22] text-white',
  },
};

const STAGES_PER_PAGE = 10;

export const TrickshotPackHud: React.FC<TrickshotPackHudProps> = ({
  hud,
  progress,
  audio,
  onPreviewLevel,
  onStartLevel,
  onSelectWorld,
  onSelectCast,
  onToggleBoomerangCurve,
  onSetBoomerangArcStyle,
  onTriggerSonarPing,
  onSetPortalMode,
  onResetPortals,
  onTriggerBladeSplit,
  onTriggerWhistleBend,
  onReplayShot,
  onRecordClip,
  onExportCard,
  onPauseToggle,
  onReturnSelect,
  onOpenAudio,
  onToggleMute,
  onBackToHub,
}) => {
  const levels = TRICKSHOT_LEVELS_BY_GAME[hud.gameId];
  const meta = GAME_META[hud.gameId];
  const activeWorld = getWorldDef(hud.worldId);
  const activeCast = getCastDef(hud.castId);

  const worldModalStyle: React.CSSProperties = {
    background: `linear-gradient(155deg, ${hexToRgba(activeWorld.bgTop, 0.84)} 0%, ${hexToRgba(activeWorld.bgBot, 0.9)} 100%)`,
    borderColor: hexToRgba(activeWorld.border, 0.55),
    boxShadow: `0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 ${hexToRgba(activeWorld.accent, 0.25)}`,
  };
  const worldFailModalStyle: React.CSSProperties = {
    background: `linear-gradient(155deg, ${hexToRgba(activeWorld.bgTop, 0.86)} 0%, ${hexToRgba(activeWorld.bgBot, 0.92)} 100%)`,
    borderColor: 'rgba(244, 63, 94, 0.55)',
    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(244, 63, 94, 0.22)',
  };

  const [selectedId, setSelectedId] = useState<number>(1);
  const [page, setPage] = useState<number>(0);
  const [worldModalOpen, setWorldModalOpen] = useState<boolean>(false);

  // Reset pager cleanly when switching between Whistle / Prism / Portal
  useEffect(() => {
    setSelectedId(1);
    setPage(0);
  }, [hud.gameId]);

  const totalPages = Math.ceil(levels.length / STAGES_PER_PAGE);
  const pageLevels = useMemo(() => {
    const start = page * STAGES_PER_PAGE;
    return levels.slice(start, start + STAGES_PER_PAGE);
  }, [levels, page]);

  const selectedLevel =
    levels.find((l) => l.id === selectedId) ?? levels[0];

  const handleSelectStage = (id: number) => {
    setSelectedId(id);
    onPreviewLevel(id);
  };

  const handleRandomStage = () => {
    const idx = Math.floor(Math.random() * levels.length);
    const chosen = levels[idx];
    setSelectedId(chosen.id);
    setPage(Math.floor(idx / STAGES_PER_PAGE));
    onPreviewLevel(chosen.id);
  };

  const handleDownloadSnapshot = () => {
    const url = onExportCard();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${hud.gameId}-stage-${hud.levelId}.png`;
    a.click();
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between select-none">
      {/* ACTIVE PLAY / REPLAY HUD */}
      {(hud.phase === 'PLAYING' || hud.phase === 'REPLAYING') && (
        <>
          <div className="flex flex-col gap-1.5 px-3 pt-2.5 sm:px-5 sm:pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Arcade</span>
                </button>
                <div
                  className={`rounded-xl border ${meta.borderAccent} bg-slate-950/90 px-3.5 py-1.5 shadow-lg`}
                >
                  <div
                    className={`text-[11px] font-bold tracking-wide ${meta.textAccent}`}
                  >
                    {meta.title} · Stage {hud.levelId}/{hud.totalLevels}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-200 tabular-nums">
                    <span className="font-mono font-bold text-white">
                      Shots {hud.shotsLeft}/{hud.maxShots}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono font-bold text-amber-300">
                      Targets {hud.targetsTotal - hud.targetsRemaining}/
                      {hud.targetsTotal}
                    </span>
                    {hud.gameId === 'whistle' && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-rose-300">
                          Bends {hud.redirectsLeft}
                        </span>
                        {hud.whistleChainCount > 0 && (
                          <>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span
                              className={`font-mono font-extrabold ${
                                hud.whistleChainCount >= 2
                                  ? 'text-amber-300'
                                  : 'text-rose-200'
                              }`}
                            >
                              {hud.whistleChainCount >= 2
                                ? `Overdrive ×${hud.whistleChainCount}`
                                : `Chain ×${hud.whistleChainCount}`}
                            </span>
                          </>
                        )}
                      </>
                    )}
                    {hud.gameId === 'portal' && hud.portalJumpsMade > 0 && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-cyan-300">
                          Warps {hud.portalJumpsMade}
                        </span>
                      </>
                    )}
                    {hud.gameId === 'boomerang' && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-amber-300">
                          {hud.boomerangReturning
                            ? 'Return 2×'
                            : hud.boomerangCurveDir === 1
                              ? 'Curve Right'
                              : 'Curve Left'}
                        </span>
                      </>
                    )}
                    {hud.gameId === 'pinball' && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span
                          className={`font-mono font-extrabold ${
                            hud.escalationLevel >= 3
                              ? 'text-pink-300'
                              : hud.escalationLevel >= 2
                                ? 'text-yellow-300'
                                : 'text-slate-300'
                          }`}
                        >
                          Power P{hud.escalationLevel}
                        </span>
                      </>
                    )}
                    {hud.gameId === 'sonar' && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-cyan-300">
                          Pings {hud.sonarPingsLeft}/{hud.sonarMaxPings}
                        </span>
                      </>
                    )}
                    {hud.gameId === 'bladeboomerang' && (
                      <>
                        <span className="text-slate-600" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono font-semibold text-rose-300">
                          {hud.bladeSplitAvailable
                            ? 'Split Ready'
                            : hud.woodWallsShredded > 0
                              ? `Timber ×${hud.woodWallsShredded}`
                              : hud.boomerangCurveDir === 1
                                ? 'Curve Right'
                                : 'Curve Left'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-2">
                {hud.isRecordingClip && (
                  <div className="flex h-[42px] items-center gap-1.5 rounded-xl border border-rose-500/60 bg-rose-950/90 px-3 text-xs font-extrabold text-rose-200">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Recording Clip</span>
                  </div>
                )}
                {hud.phase === 'PLAYING' && (
                  <>
                    {hud.gameId === 'portal' && (
                      <div className="flex items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-950/[0.92] p-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => onSetPortalMode('shoot')}
                          className={`flex h-[34px] items-center rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            hud.portalMode === 'shoot'
                              ? 'bg-slate-100 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          Shoot
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetPortalMode('placeA')}
                          className={`flex h-[34px] items-center rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            hud.portalMode === 'placeA'
                              ? 'bg-orange-500 text-slate-950'
                              : 'text-orange-300 hover:bg-orange-500/20'
                          }`}
                        >
                          Move A
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetPortalMode('placeB')}
                          className={`flex h-[34px] items-center rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                            hud.portalMode === 'placeB'
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-cyan-300 hover:bg-cyan-500/20'
                          }`}
                        >
                          Move B
                        </button>
                        {hud.customPortalsActive && (
                          <button
                            type="button"
                            onClick={onResetPortals}
                            aria-label="Reset custom portals"
                            className="flex h-[34px] items-center rounded-lg px-2 text-[11px] font-bold text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 whitespace-nowrap"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    )}
                    {(hud.gameId === 'boomerang' ||
                      (hud.gameId === 'bladeboomerang' &&
                        !hud.bladeSplitAvailable)) && (
                      <>
                        <div
                          className="flex items-center gap-1 rounded-xl border border-slate-700/90 bg-slate-950/[0.92] p-1 shadow-lg"
                          role="group"
                          aria-label="Boomerang arc width"
                        >
                          {(
                            [
                              { id: 'narrow', label: 'Narrow' },
                              { id: 'normal', label: 'Normal' },
                              { id: 'wide', label: 'Wide' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => onSetBoomerangArcStyle(opt.id)}
                              className={`flex h-[34px] items-center rounded-lg px-2.5 text-xs font-extrabold transition-colors whitespace-nowrap ${
                                hud.boomerangArcStyle === opt.id
                                  ? hud.gameId === 'bladeboomerang'
                                    ? 'bg-rose-400 text-slate-950'
                                    : 'bg-amber-400 text-slate-950'
                                  : 'text-slate-300 hover:bg-slate-800'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={onToggleBoomerangCurve}
                          aria-label="Flip boomerang curve direction"
                          className="flex h-[42px] items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/[0.18] px-3 text-xs font-extrabold text-amber-200 transition-colors hover:bg-amber-500/[0.28] whitespace-nowrap"
                        >
                          {hud.boomerangCurveDir === 1 ? (
                            <RotateCw className="h-4 w-4 text-amber-300" aria-hidden="true" />
                          ) : (
                            <RotateCcw className="h-4 w-4 text-amber-300" aria-hidden="true" />
                          )}
                          <span>
                            {hud.boomerangCurveDir === 1 ? 'Curve Right' : 'Curve Left'}
                          </span>
                        </button>
                      </>
                    )}
                    {hud.gameId === 'whistle' &&
                      (hud.whistleCanTrigger || hud.redirectActive) && (
                        <button
                          type="button"
                          onClick={onTriggerWhistleBend}
                          aria-label={
                            hud.redirectActive
                              ? 'Release frozen whistle arrow'
                              : 'Whistle bend arrow mid-flight'
                          }
                          className={`flex h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-extrabold shadow-lg transition hover:brightness-110 whitespace-nowrap ${
                            hud.redirectActive
                              ? 'border-amber-300 bg-amber-400 text-slate-950'
                              : 'border-rose-300/80 bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950'
                          }`}
                        >
                          <Navigation className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {hud.redirectActive ? 'Release Arrow' : 'Whistle Bend'}
                          </span>
                        </button>
                      )}
                    {hud.gameId === 'bladeboomerang' &&
                      hud.bladeSplitAvailable && (
                        <button
                          type="button"
                          onClick={onTriggerBladeSplit}
                          aria-label="Split blade into twin razors"
                          className="flex h-[42px] items-center gap-1.5 rounded-xl border border-amber-300 bg-gradient-to-r from-rose-500 to-amber-400 px-3.5 text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 whitespace-nowrap"
                        >
                          <Scissors className="h-4 w-4" aria-hidden="true" />
                          <span>Split Blade</span>
                        </button>
                      )}
                    {hud.gameId === 'sonar' && (
                      <button
                        type="button"
                        onClick={onTriggerSonarPing}
                        disabled={hud.sonarPingsLeft <= 0}
                        aria-label="Emit sonar radar ping"
                        className="flex h-[42px] items-center gap-1.5 rounded-xl border border-cyan-400/[0.65] bg-cyan-500/20 px-3.5 text-xs font-extrabold text-cyan-100 transition-colors hover:bg-cyan-500/30 disabled:opacity-45 whitespace-nowrap"
                      >
                        <Radio className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                        <span>Ping ({hud.sonarPingsLeft})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setWorldModalOpen(true)}
                      aria-label="World and Cast"
                      className="flex h-[42px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950/90 px-3 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
                    >
                      <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                      <span className="hidden sm:inline">{activeWorld.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLevel(hud.levelId)}
                      aria-label="Restart stage"
                      className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={audio.muted ? 'Unmute audio' : 'Mute audio'}
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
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
                  aria-label="Pause"
                  className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Whistle Arrow Bullet-Time Redirect Banner (anchored below header) */}
            {hud.redirectActive && (
              <div className="mx-auto flex w-full max-w-md flex-col gap-1 rounded-xl border border-amber-400/[0.65] bg-slate-950/95 px-4 py-2 text-center shadow-xl">
                <div className="text-xs font-extrabold tracking-wide text-amber-300">
                  Time Frozen — Click &amp; Drag Anywhere to Aim (No Auto-Aim), Release to Launch
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-amber-400 transition-all duration-75"
                    style={{
                      width: `${Math.round(hud.redirectTimeRatio * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Top-anchored transient stage/event banner (never obscures arena) */}
            {!hud.redirectActive && hud.bannerText && (
              <div
                className={`mx-auto rounded-xl border ${meta.borderAccent} bg-slate-950/[0.92] px-4 py-1.5 text-center text-xs font-bold text-slate-100 shadow-xl`}
              >
                {hud.bannerText}
              </div>
            )}
          </div>

          <div className="mx-auto max-w-2xl px-4 pb-3 text-center text-xs font-medium text-slate-300/90">
            {hud.slowMoActive
              ? 'Slow-Motion Kill Cam'
              : meta.playCue}
          </div>
        </>
      )}

      {/* LEVEL SELECT OVERLAY (compact bottom drawer keeping arena preview visible) */}
      {hud.phase === 'LEVEL_SELECT' && (
        <>
          <div className="flex items-start justify-between gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
            <div className="pointer-events-auto">
              <button
                type="button"
                onClick={onBackToHub}
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3.5 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Arcade</span>
              </button>
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setWorldModalOpen(true)}
                className="flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-400/50 bg-slate-950/[0.92] px-3.5 text-xs font-bold text-slate-100 shadow-lg transition-colors hover:bg-slate-900 whitespace-nowrap"
              >
                <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>
                  {activeWorld.name} · {activeCast.name}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                aria-label="Audio settings"
                className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-200 transition-colors hover:bg-slate-800"
              >
                {audio.muted ? (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="pointer-events-auto mx-auto w-full max-w-2xl px-3 pb-4 sm:px-5 sm:pb-5">
            <div
              className={`rounded-2xl border ${meta.borderAccent} bg-slate-950/[0.94] p-4 shadow-2xl`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                    {meta.title}
                  </h1>
                  <p className="text-xs text-slate-300">{meta.subtitle}</p>
                </div>
                <div className="text-right text-xs text-slate-300 tabular-nums">
                  <span className="font-bold text-white">
                    {progress.clearedCount}/{levels.length}
                  </span>{' '}
                  cleared
                  <span className="mx-1.5 text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-bold text-amber-300">
                    {progress.oneShotClears}
                  </span>{' '}
                  1-shots
                </div>
              </div>

              {/* 120-Stage Chapter Pager */}
              <div className="mt-3 flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-semibold ${meta.textAccent} tabular-nums`}
                >
                  Chapter {page + 1}/{totalPages} · Stages{' '}
                  {page * STAGES_PER_PAGE + 1}–
                  {Math.min((page + 1) * STAGES_PER_PAGE, levels.length)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandomStage}
                    className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Random</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((p) => (p - 1 + totalPages) % totalPages)
                    }
                    aria-label="Previous chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => (p + 1) % totalPages)}
                    aria-label="Next chapter"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* 10-Stage Grid */}
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {pageLevels.map((lvl) => {
                  const stars = progress.bestStars[lvl.id] ?? 0;
                  const isSelected = lvl.id === selectedLevel.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => handleSelectStage(lvl.id)}
                      className={`flex min-h-[50px] flex-col items-center justify-center rounded-xl border px-1 py-1 transition-colors ${
                        isSelected
                          ? meta.selectedCell
                          : 'border-slate-800 bg-slate-900/90 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <span className="font-mono text-xs font-extrabold tabular-nums">
                        {lvl.id}
                      </span>
                      <div className="mt-0.5 flex items-center gap-0.5">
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

              {/* Selected Stage Summary & Primary CTA */}
              <div className="mt-3 flex flex-col gap-2.5 border-t border-slate-800 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-400">
                    Stage {selectedLevel.id} · {selectedLevel.chapterLabel}
                  </div>
                  <div className="truncate font-display text-base font-bold text-white">
                    {selectedLevel.name}
                  </div>
                  <p className="text-xs text-slate-300">{selectedLevel.hint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartLevel(selectedLevel.id)}
                  className={`flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold shadow-lg transition hover:brightness-110 whitespace-nowrap ${meta.ctaBg}`}
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Play Stage {selectedLevel.id}</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* STAGE CLEAR MODAL WITH SLOW-MO REPLAY, SAVE CLIP & SHARE */}
      {hud.phase === 'STAGE_CLEAR' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 text-center backdrop-blur-md"
            style={worldModalStyle}
          >
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {hud.isOneShotClear ? 'One-Shot Masterpiece' : 'Stage Cleared'}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-white">
              {hud.levelName}
            </h2>
            <p className="mt-1 text-xs text-slate-300 tabular-nums">
              {hud.lastShotBounces} bounces · {hud.lastShotKills} targets down
              {hud.gameId === 'whistle' && hud.whistleChainCount > 0
                ? ` · ${hud.whistleChainCount} whistle bend${hud.whistleChainCount === 1 ? '' : 's'}${hud.whistleChainCount >= 2 ? ' (Overdrive)' : ''}`
                : hud.gameId === 'portal' && hud.portalJumpsMade > 0
                  ? ` · ${hud.portalJumpsMade} warps`
                  : hud.gameId === 'boomerang' && hud.catchesMade > 0
                    ? ` · ${hud.catchesMade} catch${hud.catchesMade === 1 ? '' : 'es'}`
                    : hud.gameId === 'bladeboomerang' &&
                        (hud.woodWallsShredded > 0 || hud.bladeSplitsUsed > 0)
                      ? ` · ${hud.woodWallsShredded} timber shredded${hud.bladeSplitsUsed > 0 ? ` · ${hud.bladeSplitsUsed} split` : ''}`
                      : hud.gameId === 'pinball' && hud.bumpersHit > 0
                        ? ` · ${hud.bumpersHit} bumper${hud.bumpersHit === 1 ? '' : 's'} (P${hud.escalationLevel})`
                        : ''}
            </p>

            <div className="my-3.5 flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-8 w-8 ${
                    n <= hud.earnedStars
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-slate-700'
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>

            <div className="flex flex-col gap-2">
              {hud.canReplay && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onReplayShot}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Film className="h-4 w-4" aria-hidden="true" />
                    <span>Watch Slow-Mo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordClip(false)}
                    disabled={hud.isRecordingClip}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-100 transition-colors hover:bg-slate-800 whitespace-nowrap disabled:opacity-50"
                  >
                    <Video className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    <span>Save Video</span>
                  </button>
                </div>
              )}

              {hud.canReplay && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onRecordClip(true)}
                    disabled={hud.isRecordingClip}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-sky-500/[0.45] bg-sky-500/[0.15] px-3 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-500/[0.25] whitespace-nowrap disabled:opacity-50"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Share Clip</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSnapshot}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Save Snapshot</span>
                  </button>
                </div>
              )}

              {hud.hasNextLevel && (
                <button
                  type="button"
                  onClick={() => onStartLevel(hud.levelId + 1)}
                  className={`mt-1 flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold shadow-lg transition hover:brightness-110 whitespace-nowrap ${meta.ctaBg}`}
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Next Stage ({hud.levelId + 1})</span>
                </button>
              )}

              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                All {hud.totalLevels} Stages
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAGE FAILED MODAL */}
      {hud.phase === 'STAGE_FAILED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 text-center backdrop-blur-md"
            style={worldFailModalStyle}
          >
            <h2 className="font-display text-2xl font-extrabold text-white">
              Out of Shots
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              {hud.targetsRemaining} target
              {hud.targetsRemaining === 1 ? '' : 's'} remaining on Stage{' '}
              {hud.levelId}.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-rose-400"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Retry Stage {hud.levelId}</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSED MODAL */}
      {hud.phase === 'PAUSED' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="w-full max-w-xs rounded-2xl border p-5 backdrop-blur-md"
            style={worldModalStyle}
          >
            <h2 className="font-display text-xl font-extrabold text-white">
              Paused
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {meta.title} · Stage {hud.levelId}
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPauseToggle}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold ${meta.ctaBg}`}
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => onStartLevel(hud.levelId)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Restart Stage</span>
              </button>
              <button
                type="button"
                onClick={() => setWorldModalOpen(true)}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Globe className="h-4 w-4 text-amber-300" aria-hidden="true" />
                <span>World &amp; Cast</span>
              </button>
              <button
                type="button"
                onClick={onOpenAudio}
                className="flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 text-xs font-bold text-slate-200 transition-colors hover:bg-slate-800"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Sound &amp; Music</span>
              </button>
              <button
                type="button"
                onClick={onReturnSelect}
                className="flex min-h-[42px] items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 text-xs font-bold text-slate-300 transition-colors hover:bg-slate-800"
              >
                Stage Select
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIGURABLE WORLD & CAST PICKER MODAL (Auto-Pairs + Mix & Match) */}
      {worldModalOpen && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/[0.58] p-4 backdrop-blur-[2px]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            className="max-h-[88dvh] w-full max-w-xl overflow-y-auto rounded-2xl border p-5 backdrop-blur-md"
            style={worldModalStyle}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-white">
                  Game World &amp; Cast
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  Pick a world to load its arena &amp; signature cast, or mix any
                  cast into any world below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWorldModalOpen(false)}
                aria-label="Close world settings"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 transition-colors hover:bg-slate-800"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* 6 Selectable Worlds */}
            <div className="mt-4">
              <div className="text-xs font-semibold text-slate-400">
                1. Choose World (auto-pairs signature cast)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TRICKSHOT_WORLDS.map((w) => {
                  const selected = w.id === hud.worldId;
                  const sigCast = getCastDef(w.defaultCastId);
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onSelectWorld(w.id, true)}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors ${
                        selected
                          ? 'border-amber-400 bg-slate-900 text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div
                        className="mb-2 h-6 w-full rounded-lg"
                        style={{
                          background: `linear-gradient(135deg, ${w.swatchFrom}, ${w.swatchTo})`,
                        }}
                      />
                      <div className="text-xs font-extrabold text-white">
                        {w.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {sigCast.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 6 Mix-and-Match Character Casts */}
            <div className="mt-5 border-t border-slate-800 pt-4">
              <div className="text-xs font-semibold text-slate-400">
                2. Mix &amp; Match Character Cast (Hero · Targets · Shot)
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {TRICKSHOT_CASTS.map((c) => {
                  const selected = c.id === hud.castId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onSelectCast(c.id)}
                      className={`flex min-h-[56px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                        selected
                          ? 'border-amber-400 bg-amber-400/[0.15] text-white'
                          : 'border-slate-800 bg-slate-900/60 text-slate-200 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-xs font-extrabold text-white">
                        {c.name}
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {c.heroName} · {c.projectileName}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800 pt-3.5">
              <div className="text-xs text-slate-300">
                Active:{' '}
                <span className="font-bold text-white">{activeWorld.name}</span>
                <span className="mx-1.5 text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-bold text-amber-300">
                  {activeCast.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setWorldModalOpen(false)}
                className="flex min-h-[42px] items-center justify-center rounded-xl bg-amber-400 px-5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

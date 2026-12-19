import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Crown,
  Disc,
  Flag,
  Flame,
  Heart,
  Layers,
  LogOut,
  Orbit,
  Pause,
  Play,
  Scissors,
  Settings,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { useCoPilotAuthorized } from '../game/coPilotAccess';
import type { CarromHudSnapshot } from '../game/carromEngine';
import type { ClassicLudoHudSnapshot } from '../game/classicLudoEngine';
import { getGameLabel } from '../game/duel';
import type { HudSnapshot } from '../game/engine';
import type { FlipHudSnapshot } from '../game/flipEngine';
import type { GolfHudSnapshot } from '../game/golfEngine';
import type { HordeHudSnapshot } from '../game/hordeEngine';
import type { LudoHudSnapshot } from '../game/ludoEngine';
import type { MergeHudSnapshot } from '../game/mergeEngine';
import type { RicochetHudSnapshot } from '../game/ricochetEngine';
import type { SliceHudSnapshot } from '../game/sliceEngine';
import type { StackHudSnapshot } from '../game/stackEngine';
import { buildStandardHud, type HudStageIcon } from '../game/standardHud';
import type { DuelChallenge, GameId, GameMode, GameState } from '../game/types';

interface GameHUDProps {
  activeGame: GameId;
  gameState: GameState;
  mode: GameMode;
  dailyNumber: number;
  orbitHud: HudSnapshot;
  hordeHud: HordeHudSnapshot;
  ricochetHud: RicochetHudSnapshot;
  stackHud: StackHudSnapshot;
  mergeHud: MergeHudSnapshot;
  sliceHud: SliceHudSnapshot;
  flipHud: FlipHudSnapshot;
  golfHud: GolfHudSnapshot;
  carromHud: CarromHudSnapshot;
  ludoHud: LudoHudSnapshot;
  classicLudoHud: ClassicLudoHudSnapshot;
  bestScore: number;
  duelChallenge: DuelChallenge | null;
  muted: boolean;
  coPilotOpen?: boolean;
  onToggleCoPilot?: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onBackToHub: () => void;
}

function StageGlyph({ icon }: { icon: HudStageIcon }) {
  const cls = 'w-3 h-3 text-cyan-300 shrink-0';
  switch (icon) {
    case 'orbit':
      return <Orbit className={cls} />;
    case 'swords':
      return <Swords className={cls} />;
    case 'target':
      return <Target className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'merge':
      return <Sparkles className={cls} />;
    case 'scissors':
      return <Scissors className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'flag':
      return <Flag className={cls} />;
    case 'disc':
      return <Disc className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
  }
}

/**
 * Standardized Game HUD v2 for all Arcade-Suite 2D engines.
 * Keeps `GameHUDProps` 100% backward-compatible with `App.tsx` (< 60 KiB perf budget).
 */
export function GameHUD({
  activeGame,
  gameState,
  mode,
  dailyNumber,
  orbitHud,
  hordeHud,
  ricochetHud,
  stackHud,
  mergeHud,
  sliceHud,
  flipHud,
  golfHud,
  carromHud,
  ludoHud,
  classicLudoHud,
  bestScore,
  duelChallenge,
  muted,
  coPilotOpen = false,
  onToggleCoPilot,
  onToggleMute,
  onTogglePause,
  onBackToHub,
}: GameHUDProps) {
  const canUseCoPilot = useCoPilotAuthorized();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen && !settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen, settingsOpen]);

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const hud = buildStandardHud({
    activeGame,
    mode,
    orbitHud,
    hordeHud,
    ricochetHud,
    stackHud,
    mergeHud,
    sliceHud,
    flipHud,
    golfHud,
    carromHud,
    ludoHud,
    classicLudoHud,
  });

  const isActiveRun =
    gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'LEVEL_UP';

  const hasDanger = typeof hud.dangerRatio === 'number' && hud.dangerRatio > 0;
  const barRatio = hasDanger
    ? hud.dangerRatio!
    : typeof hud.progressRatio === 'number'
    ? hud.progressRatio
    : 0;
  const showBar = isActiveRun && (hasDanger || typeof hud.progressRatio === 'number');

  const modeBadge = duelChallenge
    ? '1v1 Duel'
    : mode === 'daily'
    ? `Daily #${dailyNumber}`
    : 'Endless';

  return (
    <header
      className="relative shrink-0 z-30 w-full bg-[#070B1E]/88 backdrop-blur-md border-b border-[#28376B]/60 px-2.5 sm:px-4 pb-1"
      style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
      onPointerDown={stopProp}
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 min-h-[40px]">
        {/* Top-Left: Tiny circular `i` toggle (Bhaabi pattern) */}
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Hide game controls' : 'Show game controls'}
          title={menuOpen ? 'Hide controls' : 'Game info & controls'}
          className={`flex items-center justify-center p-0 aspect-square w-8 h-8 sm:w-9 sm:h-9 rounded-full border backdrop-blur-md transition-all active:scale-95 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
            menuOpen
              ? 'bg-[#08BCEB] border-[#7CEEFF] text-[#070B1E] shadow-[0_0_18px_rgba(8,188,235,0.45)]'
              : 'bg-[#101733]/85 hover:bg-[#18224A]/95 border-[#28376B] text-[#F8FAFF]'
          }`}
        >
          {menuOpen ? <X className="w-4 h-4" /> : <InfoGlyph className="w-4 h-4" />}
        </button>

        {/* Top-Center: Compact Score Capsule (+ single live secondary metric) */}
        <div className="rounded-full border border-[#2BE4FF]/30 bg-[#101733]/88 backdrop-blur-md px-3.5 py-1 shadow-lg flex items-center gap-2.5 min-w-0">
          {isActiveRun ? (
            <>
              <div className="flex items-center gap-1.5 shrink-0">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                <span
                  className="font-mono-tabular text-sm sm:text-base font-extrabold text-white leading-none"
                  aria-label={`Score ${hud.score}`}
                >
                  {hud.score.toLocaleString()}
                </span>
              </div>

              <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />

              {hasDanger && hud.dangerLabel ? (
                <div
                  className="flex items-center gap-1 text-rose-400 text-xs font-mono-tabular font-bold whitespace-nowrap"
                  aria-label={`Danger ${hud.dangerLabel}`}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{hud.dangerLabel}</span>
                </div>
              ) : hud.lives && hud.lives.max > 0 ? (
                <div
                  className="flex items-center gap-1 text-rose-400 text-xs font-mono-tabular font-bold whitespace-nowrap"
                  aria-label={`${hud.lives.current} of ${hud.lives.max} lives`}
                >
                  <Heart className="w-3 h-3 fill-current shrink-0" />
                  <span>{hud.lives.current}</span>
                </div>
              ) : (
                <div
                  className="flex items-center gap-1 text-cyan-200 text-xs font-mono-tabular font-bold whitespace-nowrap"
                  aria-label={hud.stage.ariaLabel}
                >
                  {hud.badgeEmoji ? (
                    <span className="text-xs leading-none" aria-hidden="true">
                      {hud.badgeEmoji}
                    </span>
                  ) : (
                    <StageGlyph icon={hud.stage.icon} />
                  )}
                  <span>{hud.stage.value}</span>
                </div>
              )}

              {hud.streak && hud.streak > 1 && (
                <span className="hidden sm:inline-flex items-center gap-0.5 text-[11px] font-mono-tabular font-bold text-amber-400 whitespace-nowrap">
                  <Flame className="w-3 h-3 fill-current shrink-0" />×{hud.streak}
                </span>
              )}

              {hud.shield && (
                <Shield className="hidden sm:block w-3.5 h-3.5 text-sky-400 shrink-0" aria-label="Shield active" />
              )}

              {duelChallenge && (
                <span
                  className={`hidden md:inline-flex items-center gap-1 text-[11px] font-mono-tabular whitespace-nowrap ${
                    hud.duelBeat ? 'text-emerald-400 font-semibold' : 'text-amber-300'
                  }`}
                >
                  {hud.duelBeat ? <Check className="w-3 h-3" /> : <Swords className="w-3 h-3" />}
                  {duelChallenge.targetScore.toLocaleString()}
                </span>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-sm font-bold text-white whitespace-nowrap truncate">
                {getGameLabel(activeGame)}
              </span>
              <span className="text-[11px] font-mono-tabular text-amber-300 whitespace-nowrap">
                {modeBadge}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Tiny circular Settings gear */}
        <button
          type="button"
          onClick={() => {
            setMenuOpen(false);
            setSettingsOpen(true);
          }}
          aria-label="Game settings"
          title="Game Settings"
          className="flex items-center justify-center p-0 aspect-square w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#28376B] bg-[#101733]/85 hover:bg-[#18224A]/95 backdrop-blur-md active:scale-95 text-[#F8FAFF] transition-all shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible `i` Control Bar (Hidden by default; wraps cleanly on narrow mobile) */}
      {menuOpen && (
        <div
          role="toolbar"
          aria-label="Game controls menu"
          className="absolute top-full left-2.5 right-2.5 sm:right-auto sm:left-4 mt-1.5 z-40"
        >
          <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2BE4FF]/28 bg-[#101733]/95 px-2 py-1.5 shadow-2xl backdrop-blur-md max-w-full">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onBackToHub();
              }}
              aria-label="Back to arcade hub"
              className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#FF4D5A]/20 hover:border-[#FF4D5A]/60 text-[11px] font-semibold text-[#F8FAFF] hover:text-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Exit</span>
            </button>

            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onTogglePause();
                }}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#1F2D60] text-[11px] font-semibold text-[#F8FAFF] whitespace-nowrap cursor-pointer"
              >
                {gameState === 'PAUSED' ? (
                  <>
                    <Play className="w-3 h-3 text-emerald-400" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3 h-3 text-[#7CEEFF]" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            )}

            {canUseCoPilot && onToggleCoPilot && isActiveRun && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onToggleCoPilot();
                }}
                aria-label={coPilotOpen ? 'Close Co-Pilot playtester' : 'Open Co-Pilot playtester'}
                className={`flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  coPilotOpen
                    ? 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                    : 'border-[#28376B] bg-[#18224A]/90 hover:bg-[#1F2D60] text-[#F8FAFF]'
                }`}
              >
                <Bot className="w-3 h-3" />
                <span>Co-Pilot</span>
              </button>
            )}

            <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
              {getGameLabel(activeGame)} · {modeBadge}
              {bestScore > 0 ? ` · Best ${bestScore.toLocaleString()}` : ''}
              {hud.compactStatus ? ` · ${hud.compactStatus}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Centered Settings Dialog (behind tiny `⚙` button) */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070B1E]/72 backdrop-blur-sm flex items-center justify-center p-4"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game Settings"
            className="w-full max-w-xs rounded-2xl border border-[#2BE4FF]/28 bg-[#101733]/96 p-4 space-y-4 shadow-2xl text-[#F8FAFF]"
          >
            <div className="flex items-center justify-between border-b border-[#28376B] pb-2.5">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Settings className="w-4 h-4 text-[#2BE4FF]" />
                Settings
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="p-0 aspect-square h-7 w-7 rounded-full border border-[#28376B] bg-[#18224A] hover:border-[#2BE4FF]/55 text-[#F8FAFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9FB0D9]">Sound &amp; Music</span>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                  className={`h-8 px-3 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    muted
                      ? 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                  }`}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {muted ? 'Muted' : 'On'}
                </button>
              </div>

              {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
                <div className="flex items-center justify-between">
                  <span className="text-[#9FB0D9]">Match State</span>
                  <button
                    type="button"
                    onClick={() => {
                      onTogglePause();
                      setSettingsOpen(false);
                    }}
                    className="h-8 px-3 rounded-lg border border-[#28376B] bg-[#18224A] hover:bg-[#1F2D60] font-semibold inline-flex items-center gap-1.5 text-[#F8FAFF] cursor-pointer"
                  >
                    {gameState === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    {gameState === 'PAUSED' ? 'Resume' : 'Pause'}
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-[#28376B] bg-[#070B1E]/55 px-3 py-2 text-[11px] font-mono-tabular text-[#9FB0D9]">
                {getGameLabel(activeGame)} · {modeBadge}
                {bestScore > 0 ? ` · Best ${bestScore.toLocaleString()}` : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="w-full h-9 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] hover:brightness-110 text-[#070B1E] font-bold text-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Slim Compositor-Only Progress / Danger Rail */}
      {showBar && (
        <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/[0.06] overflow-hidden">
          <div
            className={`h-full w-full origin-left transition-transform duration-150 ${
              hasDanger ? 'bg-rose-500' : 'bg-sky-400'
            }`}
            style={{ transform: `scaleX(${Math.max(0.02, Math.min(1, barRatio))})` }}
          />
        </div>
      )}
    </header>
  );
}

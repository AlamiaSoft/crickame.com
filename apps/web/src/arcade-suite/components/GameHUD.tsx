import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  Crown,
  Disc,
  Flag,
  Flame,
  Heart,
  Layers,
  Orbit,
  Pause,
  Play,
  Scissors,
  Shield,
  Sparkles,
  Swords,
  Target,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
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
  const cls = 'w-3.5 h-3.5 text-slate-400 shrink-0';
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

  const pipColor =
    hud.pips?.tone === 'emerald'
      ? 'bg-emerald-400'
      : hud.pips?.tone === 'amber'
      ? 'bg-amber-400'
      : 'bg-sky-400';

  return (
    <header
      className="relative shrink-0 z-30 w-full bg-[#080D1C]/95 border-b border-white/[0.08] px-2 sm:px-4 pb-1.5"
      style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
      onPointerDown={stopProp}
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 min-h-[44px]">
        {/* Left Zone: Back + Primary Score */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            aria-label="Back to arcade hub"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {isActiveRun ? (
            <div className="flex flex-col min-w-0 leading-tight">
              <div className="flex items-baseline gap-2 min-w-0">
                <span
                  className="font-mono-tabular text-lg sm:text-2xl font-extrabold tracking-tight text-white leading-none"
                  aria-label={`Score ${hud.score}`}
                >
                  {hud.score.toLocaleString()}
                </span>

                {!duelChallenge && bestScore > 0 && (
                  <span className="hidden md:inline text-[11px] text-slate-500 font-mono-tabular whitespace-nowrap">
                    / {bestScore.toLocaleString()}
                  </span>
                )}
              </div>

              {duelChallenge && (
                <div
                  className={`mt-0.5 flex items-center gap-1 text-[11px] font-mono-tabular truncate ${
                    hud.duelBeat ? 'text-emerald-400 font-semibold' : 'text-amber-400'
                  }`}
                >
                  {hud.duelBeat ? (
                    <Check className="w-3 h-3 shrink-0" />
                  ) : (
                    <Swords className="w-3 h-3 shrink-0" />
                  )}
                  <span className="truncate">
                    {duelChallenge.targetScore.toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap truncate">
                {getGameLabel(activeGame)}
              </span>
              <span className="text-xs text-slate-400 font-mono-tabular whitespace-nowrap">
                {duelChallenge
                  ? '1v1'
                  : mode === 'daily'
                  ? `#${dailyNumber}`
                  : 'Endless'}
              </span>
            </div>
          )}
        </div>

        {/* Center Zone: Standardized Icon + Number Telemetry */}
        {isActiveRun && (
          <div className="flex items-center justify-center gap-2.5 sm:gap-4 min-w-0 text-xs sm:text-sm font-mono-tabular">
            {/* Stage / Progress Metric */}
            <div
              className="flex items-center gap-1 text-slate-200 font-semibold whitespace-nowrap"
              aria-label={hud.stage.ariaLabel}
            >
              {hud.badgeEmoji ? (
                <span className="text-sm leading-none" aria-hidden="true">
                  {hud.badgeEmoji}
                </span>
              ) : (
                <StageGlyph icon={hud.stage.icon} />
              )}
              <span>{hud.stage.value}</span>
            </div>

            {/* Turn State (Board & Carrom Duel) */}
            {hud.turn && (
              <div
                className={`flex items-center gap-1 font-semibold whitespace-nowrap ${
                  hud.turn.isPlayer ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                <span aria-hidden="true">·</span>
                <span className="max-w-[72px] truncate">{hud.turn.label}</span>
              </div>
            )}

            {/* Visual Shot / Stroke Pips */}
            {hud.pips && (
              <div
                className="flex items-center gap-1 shrink-0"
                aria-label={hud.pips.label}
                title={hud.pips.label}
              >
                {hud.pips.max <= 8 ? (
                  <div className="flex items-center gap-1">
                    {Array.from({ length: hud.pips.max }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full transition-opacity duration-150 ${
                          idx < hud.pips!.remaining
                            ? pipColor
                            : 'bg-slate-700/80'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <span className="text-slate-300 font-semibold whitespace-nowrap">
                    {hud.pips.remaining}/{hud.pips.max}
                  </span>
                )}
              </div>
            )}

            {/* Streak / Chain Multiplier */}
            {hud.streak && hud.streak > 1 && (
              <div
                className="flex items-center gap-0.5 text-amber-400 font-bold whitespace-nowrap"
                aria-label={`${hud.streak}x streak`}
              >
                <Flame className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>×{hud.streak}</span>
              </div>
            )}

            {/* Shield Active */}
            {hud.shield && (
              <div
                className="flex items-center gap-0.5 text-sky-400 font-semibold whitespace-nowrap"
                aria-label="Shield active"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
              </div>
            )}

            {/* Danger Countdown / Instability */}
            {hasDanger && hud.dangerLabel && (
              <div
                className="flex items-center gap-1 text-rose-400 font-bold whitespace-nowrap"
                aria-label={`Danger ${hud.dangerLabel}`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{hud.dangerLabel}</span>
              </div>
            )}

            {/* Lives / HP */}
            {hud.lives && (
              <div
                className="flex items-center gap-1 text-rose-400 shrink-0"
                aria-label={`${hud.lives.current} of ${hud.lives.max} lives`}
              >
                {hud.lives.max <= 4 ? (
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: hud.lives.max }).map((_, idx) => (
                      <Heart
                        key={idx}
                        className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                          idx < hud.lives!.current
                            ? 'fill-current text-rose-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <>
                    <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current shrink-0" />
                    <span className="font-bold text-white whitespace-nowrap">
                      {hud.lives.current}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Right Zone: Co-Pilot + Pause + Audio Controls */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={stopProp}
        >
          {onToggleCoPilot && isActiveRun && (
            <button
              type="button"
              onClick={onToggleCoPilot}
              aria-label={coPilotOpen ? 'Close Co-Pilot playtester' : 'Open Co-Pilot playtester'}
              title="Co-Pilot Auto-Playtester"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl active:scale-95 transition-all cursor-pointer ${
                coPilotOpen
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Bot className="w-5 h-5" />
            </button>
          )}

          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              {gameState === 'PAUSED' ? (
                <Play className="w-5 h-5" />
              ) : (
                <Pause className="w-5 h-5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-5 h-5" />
            ) : (
              <Volume2 className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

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

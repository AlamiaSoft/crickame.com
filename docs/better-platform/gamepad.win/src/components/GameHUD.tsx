import { ArrowLeft, Clock, Heart, Pause, Play, Shield, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/engine';
import { FlipHudSnapshot } from '../game/flipEngine';
import { GolfHudSnapshot } from '../game/golfEngine';
import { HordeHudSnapshot } from '../game/hordeEngine';
import { MergeHudSnapshot } from '../game/mergeEngine';
import { SliceHudSnapshot } from '../game/sliceEngine';
import { StackHudSnapshot } from '../game/stackEngine';
import { DuelChallenge, GameId, GameMode, GameState } from '../game/types';
import { SignalHudSnapshot } from './SignalZeroGame';

interface GameHUDProps {
  activeGame: GameId;
  gameState: GameState;
  mode: GameMode;
  dailyNumber: number;
  orbitHud: HudSnapshot;
  hordeHud: HordeHudSnapshot;
  signalHud: SignalHudSnapshot;
  stackHud: StackHudSnapshot;
  mergeHud: MergeHudSnapshot;
  sliceHud: SliceHudSnapshot;
  flipHud: FlipHudSnapshot;
  golfHud: GolfHudSnapshot;
  bestScore: number;
  duelChallenge: DuelChallenge | null;
  muted: boolean;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onBackToHub: () => void;
}

export function GameHUD({
  activeGame,
  gameState,
  mode,
  dailyNumber,
  orbitHud,
  hordeHud,
  signalHud,
  stackHud,
  mergeHud,
  sliceHud,
  flipHud,
  golfHud,
  bestScore,
  duelChallenge,
  muted,
  onToggleMute,
  onTogglePause,
  onBackToHub,
}: GameHUDProps) {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const score =
    activeGame === 'orbit'
      ? orbitHud.score
      : activeGame === 'horde'
      ? hordeHud.score
      : activeGame === 'signal'
      ? signalHud.score
      : activeGame === 'stack'
      ? stackHud.score
      : activeGame === 'merge'
      ? mergeHud.score
      : activeGame === 'slice'
      ? sliceHud.score
      : activeGame === 'flip'
      ? flipHud.score
      : golfHud.score;
  const duelBeat =
    activeGame === 'orbit'
      ? orbitHud.duelBeatNotified
      : activeGame === 'horde'
      ? hordeHud.duelBeatNotified
      : activeGame === 'signal'
      ? signalHud.duelBeatNotified
      : activeGame === 'stack'
      ? stackHud.duelBeatNotified
      : activeGame === 'merge'
      ? mergeHud.duelBeatNotified
      : activeGame === 'slice'
      ? sliceHud.duelBeatNotified
      : activeGame === 'flip'
      ? flipHud.duelBeatNotified
      : golfHud.duelBeatNotified;

  return (
    <header
      className="fixed top-0 left-0 right-0 z-30 px-3 sm:px-4 pt-2.5 pb-2 pointer-events-none"
      style={{ paddingTop: 'max(0.65rem, env(safe-area-inset-top))' }}
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToHub}
            onPointerDown={stopProp}
            aria-label="Back to gamepad.win hub"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'LEVEL_UP' ? (
            <div className="flex flex-col min-w-0">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-tabular text-xl sm:text-2xl font-bold tracking-tight text-white">
                  {score.toLocaleString()}
                </span>
                {activeGame === 'orbit' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {orbitHud.streak > 1 ? `x${orbitHud.streak} streak` : `Orbit ${orbitHud.planetsReached}`}
                  </span>
                ) : activeGame === 'horde' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    Wave {hordeHud.wave} · Lv.{hordeHud.level}
                  </span>
                ) : activeGame === 'signal' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Circuit ${signalHud.stageNumber}/${signalHud.totalDailyStages}`
                      : `Solved ${signalHud.boardsCleared}`}
                  </span>
                ) : activeGame === 'stack' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {stackHud.streak > 1
                      ? `Floor ${stackHud.floors} · x${stackHud.streak} perfect`
                      : `Floor ${stackHud.floors}`}
                  </span>
                ) : activeGame === 'merge' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mergeHud.chain > 1
                      ? `${mergeHud.maxTierEmoji} · x${mergeHud.chain} chain`
                      : `Top ${mergeHud.maxTierEmoji} · ${mergeHud.merges} merges`}
                  </span>
                ) : activeGame === 'slice' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Cut ${sliceHud.round}/${sliceHud.totalDailyRounds}`
                      : `Cut ${sliceHud.round}`}
                    {sliceHud.streak > 1 ? ` · x${sliceHud.streak} streak` : ''}
                  </span>
                ) : activeGame === 'flip' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Stage ${flipHud.level}/${flipHud.totalDailyLevels}`
                      : `Stage ${flipHud.level}`}
                    {` · ${flipHud.distance}m`}
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Hole ${golfHud.hole}/${golfHud.totalDailyHoles}`
                      : `Hole ${golfHud.hole}`}
                    {` · Par ${golfHud.par} · Shot ${golfHud.strokes}/${golfHud.maxStrokes}`}
                  </span>
                )}
              </div>

              {duelChallenge ? (
                <div
                  className={`text-[11px] font-mono-tabular truncate ${
                    duelBeat ? 'text-emerald-400 font-semibold' : 'text-amber-400'
                  }`}
                >
                  {duelBeat
                    ? `Beat ${duelChallenge.challenger} (${duelChallenge.targetScore.toLocaleString()})`
                    : `Target vs ${duelChallenge.challenger}: ${duelChallenge.targetScore.toLocaleString()}`}
                </div>
              ) : bestScore > 0 ? (
                <div className="hidden sm:block text-[11px] text-slate-500 font-mono-tabular">
                  Best {bestScore.toLocaleString()}
                </div>
              ) : null}
            </div>
          ) : (
            <div className="flex items-baseline gap-2.5 min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                {activeGame === 'orbit'
                  ? 'Orbit Snap'
                  : activeGame === 'horde'
                  ? 'Tiny Horde'
                  : activeGame === 'signal'
                  ? 'Signal Zero'
                  : activeGame === 'stack'
                  ? 'Stack & Crush'
                  : activeGame === 'merge'
                  ? 'Snack Drop'
                  : activeGame === 'slice'
                  ? 'Slice & Balance'
                  : activeGame === 'flip'
                  ? 'Flip & Stick'
                  : 'Pocket Golf'}
              </span>
              <span className="text-xs text-slate-400 whitespace-nowrap truncate">
                {duelChallenge
                  ? `1v1 vs ${duelChallenge.challenger}`
                  : mode === 'daily'
                  ? `Daily #${dailyNumber}`
                  : 'Endless'}
              </span>
            </div>
          )}
        </div>

        {activeGame === 'horde' && (gameState === 'PLAYING' || gameState === 'PAUSED' || gameState === 'LEVEL_UP') && (
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 text-rose-400" aria-label={`Health ${hordeHud.hp} of ${hordeHud.maxHp}`}>
              <Heart className="w-4 h-4 fill-current" />
              <span className="font-mono-tabular text-xs font-bold text-white">
                {hordeHud.hp}/{hordeHud.maxHp}
              </span>
            </div>
            <div className="hidden sm:block w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-150"
                style={{ width: `${Math.round(hordeHud.xpRatio * 100)}%` }}
              />
            </div>
          </div>
        )}

        {activeGame === 'slice' && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="flex items-center gap-1 text-rose-400 shrink-0" aria-label={`${sliceHud.lives} of ${sliceHud.maxLives} strikes left`}>
            <Heart className="w-4 h-4 fill-current" />
            <span className="font-mono-tabular text-xs font-bold text-white">
              {sliceHud.lives}/{sliceHud.maxLives}
            </span>
          </div>
        )}

        {activeGame === 'golf' && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="flex items-center gap-1 text-rose-400 shrink-0" aria-label={`${golfHud.lives} of ${golfHud.maxLives} hearts left`}>
            <Heart className="w-4 h-4 fill-current" />
            <span className="font-mono-tabular text-xs font-bold text-white">
              {golfHud.lives}/{golfHud.maxLives}
            </span>
          </div>
        )}

        {activeGame === 'flip' && flipHud.shieldActive && gameState === 'PLAYING' && (
          <div className="flex items-center gap-1 text-sky-400 shrink-0" aria-label="Phase Shield Active">
            <Shield className="w-4 h-4" />
            <span className="text-xs font-bold text-sky-300">Shield</span>
          </div>
        )}

        {activeGame === 'orbit' && orbitHud.unstableRatio !== null && gameState === 'PLAYING' && (
          <div className="hidden sm:flex items-center gap-2 text-xs font-medium text-rose-400">
            <span>Unstable orbit</span>
            <span className="font-mono-tabular">{Math.ceil(orbitHud.unstableRatio * 100)}%</span>
          </div>
        )}

        {activeGame === 'merge' && mergeHud.overflowRatio > 0 && gameState === 'PLAYING' && (
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-400 shrink-0">
            <span>Overflow</span>
            <span className="font-mono-tabular font-bold">
              {Math.max(0.1, (1 - mergeHud.overflowRatio) * 2).toFixed(1)}s
            </span>
          </div>
        )}

        {activeGame === 'signal' && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="flex items-center gap-1.5 text-xs font-mono-tabular shrink-0">
            <Clock
              className={`w-4 h-4 ${
                signalHud.timeLeft !== null && signalHud.timeLeft <= 10
                  ? 'text-rose-400'
                  : 'text-cyan-400'
              }`}
            />
            <span
              className={`font-bold ${
                signalHud.timeLeft !== null && signalHud.timeLeft <= 10
                  ? 'text-rose-400'
                  : 'text-white'
              }`}
            >
              {signalHud.timeLeft !== null
                ? `${Math.ceil(signalHud.timeLeft)}s`
                : `${signalHud.elapsedSeconds}s`}
            </span>
          </div>
        )}

        <div
          className="pointer-events-auto flex items-center gap-1 shrink-0"
          onPointerDown={stopProp}
          onClick={stopProp}
        >
          {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
            >
              {gameState === 'PAUSED' ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </header>
  );
}

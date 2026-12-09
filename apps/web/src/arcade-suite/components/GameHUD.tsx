import { ArrowLeft, Heart, Pause, Play, Shield, Volume2, VolumeX } from 'lucide-react';
import { CarromHudSnapshot } from '../game/carromEngine';
import { ClassicLudoHudSnapshot } from '../game/classicLudoEngine';
import { HudSnapshot } from '../game/engine';
import { FlipHudSnapshot } from '../game/flipEngine';
import { GolfHudSnapshot } from '../game/golfEngine';
import { HordeHudSnapshot } from '../game/hordeEngine';
import { LudoHudSnapshot } from '../game/ludoEngine';
import { MergeHudSnapshot } from '../game/mergeEngine';
import { RicochetHudSnapshot } from '../game/ricochetEngine';
import { SliceHudSnapshot } from '../game/sliceEngine';
import { StackHudSnapshot } from '../game/stackEngine';
import { DuelChallenge, GameId, GameMode, GameState } from '../game/types';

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
      : activeGame === 'ricochet'
      ? ricochetHud.score
      : activeGame === 'stack'
      ? stackHud.score
      : activeGame === 'merge'
      ? mergeHud.score
      : activeGame === 'slice'
      ? sliceHud.score
      : activeGame === 'flip'
      ? flipHud.score
      : activeGame === 'golf'
      ? golfHud.score
      : activeGame === 'carrom'
      ? carromHud.score
      : activeGame === 'classic_ludo'
      ? classicLudoHud.score
      : ludoHud.score;

  const duelBeat =
    activeGame === 'orbit'
      ? orbitHud.duelBeatNotified
      : activeGame === 'horde'
      ? hordeHud.duelBeatNotified
      : activeGame === 'ricochet'
      ? ricochetHud.duelBeatNotified
      : activeGame === 'stack'
      ? stackHud.duelBeatNotified
      : activeGame === 'merge'
      ? mergeHud.duelBeatNotified
      : activeGame === 'slice'
      ? sliceHud.duelBeatNotified
      : activeGame === 'flip'
      ? flipHud.duelBeatNotified
      : activeGame === 'golf'
      ? golfHud.duelBeatNotified
      : activeGame === 'carrom'
      ? carromHud.duelBeatNotified
      : activeGame === 'classic_ludo'
      ? classicLudoHud.duelBeatNotified
      : ludoHud.duelBeatNotified;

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
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <a
            href="/arcade"
            onPointerDown={stopProp}
            aria-label="GAMEPAD.win Arcade"
            title="GAMEPAD.win"
            className="flex items-center shrink-0 hover:opacity-90 transition-opacity"
          >
            <img
              src="/assets/gamepad-logo.webp"
              alt="GAMEPAD.win"
              className="h-6 sm:h-7 w-auto max-w-[96px] sm:max-w-[120px] object-contain drop-shadow"
            />
          </a>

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
                    Sector {hordeHud.wave}/{hordeHud.totalArchetypes} · {hordeHud.sectorKills}/{hordeHud.sectorTargetKills} · Lv.{hordeHud.level}
                  </span>
                ) : activeGame === 'ricochet' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Stage ${ricochetHud.stage}/${ricochetHud.totalDailyStages}`
                      : `Stage ${ricochetHud.stage}`}
                    {` · Shots ${ricochetHud.shotsLeft}/${ricochetHud.maxShots}`}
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
                ) : activeGame === 'golf' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Hole ${golfHud.hole}/${golfHud.totalDailyHoles}`
                      : `Hole ${golfHud.hole}`}
                    {` · Par ${golfHud.par} · Shot ${golfHud.strokes}/${golfHud.maxStrokes}`}
                  </span>
                ) : activeGame === 'carrom' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {mode === 'daily'
                      ? `Rack ${carromHud.rack}/${carromHud.totalDailyRacks}`
                      : `Rack ${carromHud.rack}`}
                    {mode === 'duel'
                      ? ` · ${carromHud.turn === 'bot' ? 'Bot Turn' : 'Your Turn'} · W${carromHud.whiteLeft}/B${carromHud.darkLeft}`
                      : ` · Shots ${carromHud.shotsLeft}/${carromHud.maxShots} · White ${carromHud.whiteLeft}`}
                  </span>
                ) : activeGame === 'classic_ludo' ? (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    {classicLudoHud.format.toUpperCase()} · {classicLudoHud.activeSeatLabel} · Home{' '}
                    {classicLudoHud.format === '2v2'
                      ? `${classicLudoHud.homeCounts[0] + classicLudoHud.homeCounts[2]}/8`
                      : `${classicLudoHud.homeCounts[0]}/4`}
                  </span>
                ) : (
                  <span className="text-xs sm:text-sm text-slate-400 font-mono-tabular whitespace-nowrap">
                    Round {ludoHud.round} · {ludoHud.turn === 'bot' ? 'Bot Turn' : 'Your Turn'} · You {ludoHud.playerHome}/2 · Bot {ludoHud.botHome}/2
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
                  : activeGame === 'ricochet'
                  ? 'Ricochet Shot'
                  : activeGame === 'stack'
                  ? 'Stack & Crush'
                  : activeGame === 'merge'
                  ? 'Snack Drop'
                  : activeGame === 'slice'
                  ? 'Slice & Balance'
                  : activeGame === 'flip'
                  ? 'Flip & Stick'
                  : activeGame === 'golf'
                  ? 'Pocket Golf'
                  : activeGame === 'carrom'
                  ? 'Carrom Strike'
                  : activeGame === 'classic_ludo'
                  ? 'Classic Ludo'
                  : 'Turbo Ludo'}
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

        {activeGame === 'ricochet' && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="flex items-center gap-1 text-rose-400 shrink-0" aria-label={`${ricochetHud.lives} of ${ricochetHud.maxLives} hearts left`}>
            <Heart className="w-4 h-4 fill-current" />
            <span className="font-mono-tabular text-xs font-bold text-white">
              {ricochetHud.lives}/{ricochetHud.maxLives}
            </span>
          </div>
        )}

        {activeGame === 'carrom' && mode !== 'duel' && (gameState === 'PLAYING' || gameState === 'PAUSED') && (
          <div className="flex items-center gap-1 text-rose-400 shrink-0" aria-label={`${carromHud.lives} of ${carromHud.maxLives} hearts left`}>
            <Heart className="w-4 h-4 fill-current" />
            <span className="font-mono-tabular text-xs font-bold text-white">
              {carromHud.lives}/{carromHud.maxLives}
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

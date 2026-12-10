import type { CarromHudSnapshot } from './carromEngine';
import type { ClassicLudoHudSnapshot } from './classicLudoEngine';
import type { HudSnapshot } from './engine';
import type { FlipHudSnapshot } from './flipEngine';
import type { GolfHudSnapshot } from './golfEngine';
import type { HordeHudSnapshot } from './hordeEngine';
import type { LudoHudSnapshot } from './ludoEngine';
import type { MergeHudSnapshot } from './mergeEngine';
import type { RicochetHudSnapshot } from './ricochetEngine';
import type { SliceHudSnapshot } from './sliceEngine';
import type { StackHudSnapshot } from './stackEngine';
import type { GameId, GameMode } from './types';

export type HudStageIcon =
  | 'orbit'
  | 'swords'
  | 'target'
  | 'layers'
  | 'merge'
  | 'scissors'
  | 'zap'
  | 'flag'
  | 'disc'
  | 'crown';

export interface StandardHudPips {
  remaining: number;
  max: number;
  tone: 'sky' | 'amber' | 'emerald';
  label: string;
}

export interface StandardHudLives {
  current: number;
  max: number;
}

export interface StandardHudTurn {
  label: string;
  isPlayer: boolean;
}

export interface StandardHudModel {
  score: number;
  duelBeat: boolean;
  stage: {
    icon: HudStageIcon;
    value: string;
    ariaLabel: string;
  };
  pips?: StandardHudPips;
  lives?: StandardHudLives;
  streak?: number;
  badgeEmoji?: string;
  turn?: StandardHudTurn;
  shield?: boolean;
  /** 0..1 progress along top/bottom HUD edge */
  progressRatio?: number;
  /** 0..1 danger override (red/amber pulse bar + compact warning) */
  dangerRatio?: number;
  dangerLabel?: string;
  /** Concise status string for Pause overlay */
  compactStatus: string;
}

export interface BuildStandardHudParams {
  activeGame: GameId;
  mode: GameMode;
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
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

/**
 * Normalizes all 11 engine HUD snapshots into a single icon-and-number HUD contract
 * so every game renders with identical visual rhythm across mobile and desktop.
 */
export function buildStandardHud(params: BuildStandardHudParams): StandardHudModel {
  const {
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
  } = params;

  switch (activeGame) {
    case 'orbit': {
      const unstable = orbitHud.unstableRatio;
      return {
        score: orbitHud.score,
        duelBeat: orbitHud.duelBeatNotified,
        stage: {
          icon: 'orbit',
          value: `${orbitHud.planetsReached}`,
          ariaLabel: `Orbit ${orbitHud.planetsReached}`,
        },
        streak: orbitHud.streak > 1 ? orbitHud.streak : undefined,
        dangerRatio: unstable !== null ? clamp01(unstable) : undefined,
        dangerLabel: unstable !== null ? `${Math.ceil(unstable * 100)}%` : undefined,
        compactStatus: `Orbit ${orbitHud.planetsReached}`,
      };
    }

    case 'horde': {
      const sectorRatio =
        hordeHud.sectorTargetKills > 0
          ? clamp01(hordeHud.sectorKills / hordeHud.sectorTargetKills)
          : clamp01(hordeHud.xpRatio);
      return {
        score: hordeHud.score,
        duelBeat: hordeHud.duelBeatNotified,
        stage: {
          icon: 'swords',
          value: `S${hordeHud.wave} · Lv${hordeHud.level}`,
          ariaLabel: `Sector ${hordeHud.wave}, Level ${hordeHud.level}`,
        },
        lives: {
          current: hordeHud.hp,
          max: hordeHud.maxHp,
        },
        progressRatio: sectorRatio,
        compactStatus: `S${hordeHud.wave} · Lv.${hordeHud.level}`,
      };
    }

    case 'ricochet': {
      const dailyTotal = Math.max(1, ricochetHud.totalDailyStages);
      const stageText =
        mode === 'daily'
          ? `${ricochetHud.stage}/${dailyTotal}`
          : `${ricochetHud.stage}`;
      return {
        score: ricochetHud.score,
        duelBeat: ricochetHud.duelBeatNotified,
        stage: {
          icon: 'target',
          value: stageText,
          ariaLabel: `Stage ${stageText}`,
        },
        pips: {
          remaining: ricochetHud.shotsLeft,
          max: ricochetHud.maxShots,
          tone: 'sky',
          label: `${ricochetHud.shotsLeft} of ${ricochetHud.maxShots} shots left`,
        },
        lives: {
          current: ricochetHud.lives,
          max: ricochetHud.maxLives,
        },
        progressRatio:
          mode === 'daily' ? clamp01((ricochetHud.stage - 1) / dailyTotal) : undefined,
        compactStatus: `Stage ${stageText}`,
      };
    }

    case 'stack': {
      return {
        score: stackHud.score,
        duelBeat: stackHud.duelBeatNotified,
        stage: {
          icon: 'layers',
          value: `${stackHud.floors}`,
          ariaLabel: `Floor ${stackHud.floors}`,
        },
        streak: stackHud.streak > 1 ? stackHud.streak : undefined,
        compactStatus: `Floor ${stackHud.floors}`,
      };
    }

    case 'merge': {
      const overflow = clamp01(mergeHud.overflowRatio);
      return {
        score: mergeHud.score,
        duelBeat: mergeHud.duelBeatNotified,
        stage: {
          icon: 'merge',
          value: `${mergeHud.merges}`,
          ariaLabel: `${mergeHud.merges} merges`,
        },
        badgeEmoji: mergeHud.maxTierEmoji,
        streak: mergeHud.chain > 1 ? mergeHud.chain : undefined,
        dangerRatio: overflow > 0 ? overflow : undefined,
        dangerLabel:
          overflow > 0
            ? `${Math.max(0.1, (1 - overflow) * 2).toFixed(1)}s`
            : undefined,
        compactStatus: `${mergeHud.maxTierEmoji} · ${mergeHud.merges}`,
      };
    }

    case 'slice': {
      const dailyTotal = Math.max(1, sliceHud.totalDailyRounds);
      const cutText =
        mode === 'daily' ? `${sliceHud.round}/${dailyTotal}` : `${sliceHud.round}`;
      return {
        score: sliceHud.score,
        duelBeat: sliceHud.duelBeatNotified,
        stage: {
          icon: 'scissors',
          value: cutText,
          ariaLabel: `Cut ${cutText}`,
        },
        lives: {
          current: sliceHud.lives,
          max: sliceHud.maxLives,
        },
        streak: sliceHud.streak > 1 ? sliceHud.streak : undefined,
        progressRatio:
          mode === 'daily' ? clamp01((sliceHud.round - 1) / dailyTotal) : undefined,
        compactStatus: `Cut ${cutText}`,
      };
    }

    case 'flip': {
      const dailyTotal = Math.max(1, flipHud.totalDailyLevels);
      const stageText =
        mode === 'daily'
          ? `${flipHud.level}/${dailyTotal} · ${flipHud.distance}m`
          : `${flipHud.level} · ${flipHud.distance}m`;
      return {
        score: flipHud.score,
        duelBeat: flipHud.duelBeatNotified,
        stage: {
          icon: 'zap',
          value: stageText,
          ariaLabel: `Stage ${flipHud.level}, ${flipHud.distance} meters`,
        },
        shield: flipHud.shieldActive,
        progressRatio:
          mode === 'daily' ? clamp01((flipHud.level - 1) / dailyTotal) : undefined,
        compactStatus: `Stage ${flipHud.level} · ${flipHud.distance}m`,
      };
    }

    case 'golf': {
      const dailyTotal = Math.max(1, golfHud.totalDailyHoles);
      const holeText =
        mode === 'daily' ? `${golfHud.hole}/${dailyTotal}` : `${golfHud.hole}`;
      const strokesRemaining = Math.max(0, golfHud.maxStrokes - golfHud.strokes);
      return {
        score: golfHud.score,
        duelBeat: golfHud.duelBeatNotified,
        stage: {
          icon: 'flag',
          value: `${holeText} · P${golfHud.par}`,
          ariaLabel: `Hole ${holeText}, Par ${golfHud.par}`,
        },
        pips: {
          remaining: strokesRemaining,
          max: golfHud.maxStrokes,
          tone: 'emerald',
          label: `Shot ${golfHud.strokes} of ${golfHud.maxStrokes}`,
        },
        lives: {
          current: golfHud.lives,
          max: golfHud.maxLives,
        },
        progressRatio:
          mode === 'daily' ? clamp01((golfHud.hole - 1) / dailyTotal) : undefined,
        compactStatus: `Hole ${holeText} · Par ${golfHud.par}`,
      };
    }

    case 'carrom': {
      const dailyTotal = Math.max(1, carromHud.totalDailyRacks);
      const rackText =
        mode === 'daily' ? `${carromHud.rack}/${dailyTotal}` : `${carromHud.rack}`;
      const isDuel = mode === 'duel';
      return {
        score: carromHud.score,
        duelBeat: carromHud.duelBeatNotified,
        stage: {
          icon: 'disc',
          value: isDuel
            ? `W${carromHud.whiteLeft}/B${carromHud.darkLeft}`
            : `R${rackText} · ${carromHud.whiteLeft}`,
          ariaLabel: isDuel
            ? `White ${carromHud.whiteLeft}, Black ${carromHud.darkLeft}`
            : `Rack ${rackText}, ${carromHud.whiteLeft} white coins left`,
        },
        turn: isDuel
          ? {
              label: carromHud.turn === 'bot' ? 'Bot' : 'You',
              isPlayer: carromHud.turn !== 'bot',
            }
          : undefined,
        pips: !isDuel
          ? {
              remaining: carromHud.shotsLeft,
              max: carromHud.maxShots,
              tone: 'amber',
              label: `${carromHud.shotsLeft} of ${carromHud.maxShots} shots left`,
            }
          : undefined,
        lives: !isDuel
          ? {
              current: carromHud.lives,
              max: carromHud.maxLives,
            }
          : undefined,
        progressRatio:
          mode === 'daily' ? clamp01((carromHud.rack - 1) / dailyTotal) : undefined,
        compactStatus: `Rack ${rackText}`,
      };
    }

    case 'classic_ludo': {
      const homeTarget = classicLudoHud.format === '2v2' ? 8 : 4;
      const homeNow =
        classicLudoHud.format === '2v2'
          ? classicLudoHud.homeCounts[0] + classicLudoHud.homeCounts[2]
          : classicLudoHud.homeCounts[0];
      const isPlayerTurn =
        classicLudoHud.activeSeatLabel.toLowerCase().includes('you') ||
        classicLudoHud.activeSeatLabel.toLowerCase().includes('red');
      return {
        score: classicLudoHud.score,
        duelBeat: classicLudoHud.duelBeatNotified,
        stage: {
          icon: 'crown',
          value: `${homeNow}/${homeTarget}`,
          ariaLabel: `${homeNow} of ${homeTarget} tokens home`,
        },
        turn: {
          label: classicLudoHud.activeSeatLabel.replace(/\s*Turn$/i, ''),
          isPlayer: isPlayerTurn,
        },
        progressRatio: clamp01(homeNow / homeTarget),
        compactStatus: `${classicLudoHud.format.toUpperCase()} · ${homeNow}/${homeTarget}`,
      };
    }

    case 'ludo':
    default: {
      return {
        score: ludoHud.score,
        duelBeat: ludoHud.duelBeatNotified,
        stage: {
          icon: 'crown',
          value: `${ludoHud.playerHome}-${ludoHud.botHome}`,
          ariaLabel: `You ${ludoHud.playerHome}, Bot ${ludoHud.botHome}`,
        },
        turn: {
          label: ludoHud.turn === 'bot' ? 'Bot' : 'You',
          isPlayer: ludoHud.turn !== 'bot',
        },
        progressRatio: clamp01(ludoHud.playerHome / 2),
        compactStatus: `R${ludoHud.round} · ${ludoHud.playerHome}-${ludoHud.botHome}`,
      };
    }
  }
}

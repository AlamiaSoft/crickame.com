/**
 * Trophy Room & Platform Achievement Engine
 * Evaluates the 10 canonical badges (6 Flagship + 4 Platform-wide)
 * per GAMEPAD-PLATFORM-DIRECTION and Phase 06 Guidelines.
 */

import type { PlatformStreakResult } from './platform-streaks';

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  category: 'cricket' | 'platform';
  icon: string;
  target: number;
}

export interface BadgeProgress extends BadgeDefinition {
  unlocked: boolean;
  progress: number;
}

export interface TrophyRoomEvaluationInput {
  crickiq: {
    currentStreak: number;
    totalPlayed: number;
    totalWins: number;
    guessDistribution: Record<number, number>;
    duelsWon: number;
    nightWatchmanSolved?: boolean;
    subcontinentLegendsSolved?: number;
  };
  platform: {
    currentPlatformStreak: number;
    maxPlatformStreak: number;
    currentGrandSlamStreak: number;
    maxGrandSlamStreak?: number;
    totalGrandSlams: number;
    winsByGame: {
      crickiq: number;
      gridlock: number;
      minefield: number;
      codebreak: number;
    };
  };
}

export const CANONICAL_BADGES: readonly BadgeDefinition[] = [
  // 6 Flagship Achievement Badges
  {
    id: 'hat_trick',
    title: 'Hat-trick Master',
    description: 'Solve 3 consecutive daily challenges in ≤ 3 attempts.',
    category: 'cricket',
    icon: 'military_tech',
    target: 3
  },
  {
    id: 'walking_cricinfo',
    title: 'First-Ball Genius',
    description: 'Cracked daily mystery puzzle on attempt #1 with no clues.',
    category: 'cricket',
    icon: 'bolt',
    target: 1
  },
  {
    id: 'banter_champion',
    title: 'Duel Champion',
    description: 'Won 15 head-to-head 1v1 challenges.',
    category: 'cricket',
    icon: 'swords',
    target: 15
  },
  {
    id: 'night_watchman',
    title: 'Midnight Solver',
    description: 'Solved within 5 mins of midnight drop.',
    category: 'cricket',
    icon: 'bedtime',
    target: 1
  },
  {
    id: 'century_club',
    title: 'Century Club',
    description: 'Complete 100 daily puzzle solves.',
    category: 'cricket',
    icon: 'sports_score',
    target: 100
  },
  {
    id: 'subcontinent_pro',
    title: 'Grand Master',
    description: 'Solve 25 bonus challenge legends.',
    category: 'cricket',
    icon: 'travel_explore',
    target: 25
  },

  // 4 Platform-Wide Badges
  {
    id: 'daily_regular',
    title: 'Daily Regular',
    description: 'Maintain a 3-day platform streak across daily board games.',
    category: 'platform',
    icon: 'local_fire_department',
    target: 3
  },
  {
    id: 'grand_slam_architect',
    title: 'Grand Slam Architect',
    description: 'Solve all daily board games on the same UTC date.',
    category: 'platform',
    icon: 'stars',
    target: 1
  },
  {
    id: 'grand_slam_streak',
    title: 'Grand Slam Streak',
    description: 'Achieve back-to-back Grand Slams (2 consecutive days).',
    category: 'platform',
    icon: 'bolt',
    target: 2
  },
  {
    id: 'four_corners',
    title: 'Four Corners',
    description: 'Achieve at least 5 wins across each game in the platform suite.',
    category: 'platform',
    icon: 'grid_view',
    target: 20
  }
];

export function evaluateTrophyRoom(input: TrophyRoomEvaluationInput): BadgeProgress[] {
  const { crickiq, platform } = input;
  const bestPlatformStreak = Math.max(platform.currentPlatformStreak || 0, platform.maxPlatformStreak || 0);
  const bestGrandSlamStreak = Math.max(platform.currentGrandSlamStreak || 0, platform.maxGrandSlamStreak || 0);

  const cWins = Math.min(5, Math.max(0, platform.winsByGame?.crickiq || 0));
  const gWins = Math.min(5, Math.max(0, platform.winsByGame?.gridlock || 0));
  const mWins = Math.min(5, Math.max(0, platform.winsByGame?.minefield || 0));
  const bWins = Math.min(5, Math.max(0, platform.winsByGame?.codebreak || 0));
  const fourCornersProgress = cWins + gWins + mWins + bWins;

  return CANONICAL_BADGES.map((badge) => {
    switch (badge.id) {
      case 'hat_trick': {
        const progress = Math.min(badge.target, Math.max(0, crickiq.currentStreak || 0));
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'walking_cricinfo': {
        const firstBallSolves = crickiq.guessDistribution?.[1] || 0;
        const progress = firstBallSolves >= 1 ? 1 : 0;
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'banter_champion': {
        const progress = Math.min(badge.target, Math.max(0, crickiq.duelsWon || 0));
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'night_watchman': {
        const progress = crickiq.nightWatchmanSolved ? 1 : 0;
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'century_club': {
        const progress = Math.min(badge.target, Math.max(0, crickiq.totalPlayed || 0));
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'subcontinent_pro': {
        const count = crickiq.subcontinentLegendsSolved ?? crickiq.totalWins ?? 0;
        const progress = Math.min(badge.target, Math.max(0, count));
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'daily_regular': {
        const progress = Math.min(badge.target, bestPlatformStreak);
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'grand_slam_architect': {
        const progress = Math.min(badge.target, Math.max(0, platform.totalGrandSlams || 0));
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'grand_slam_streak': {
        const progress = Math.min(badge.target, bestGrandSlamStreak);
        return { ...badge, unlocked: progress >= badge.target, progress };
      }
      case 'four_corners': {
        return { ...badge, unlocked: fourCornersProgress >= badge.target, progress: fourCornersProgress };
      }
      default:
        return { ...badge, unlocked: false, progress: 0 };
    }
  });
}

export interface PlayerCareerInput {
  cricketStreak: number;
  cricketTotalPlayed: number;
  cricketTotalWins: number;
  cricketGuessDistribution: Record<number, number>;
  cricketDuelsWon: number;
  platformStreaks: PlatformStreakResult;
  perGameWins: Record<string, number>;
}

export function evaluatePlatformBadges(input: PlayerCareerInput): BadgeProgress[] {
  return evaluateTrophyRoom({
    crickiq: {
      currentStreak: input.cricketStreak,
      totalPlayed: input.cricketTotalPlayed,
      totalWins: input.cricketTotalWins,
      guessDistribution: input.cricketGuessDistribution,
      duelsWon: input.cricketDuelsWon
    },
    platform: {
      currentPlatformStreak: input.platformStreaks.platformStreak.current,
      maxPlatformStreak: input.platformStreaks.platformStreak.max,
      currentGrandSlamStreak: input.platformStreaks.grandSlamStreak.current,
      maxGrandSlamStreak: input.platformStreaks.grandSlamStreak.max,
      totalGrandSlams: input.platformStreaks.grandSlamDaysCount,
      winsByGame: {
        crickiq: input.perGameWins.crickiq || 0,
        gridlock: input.perGameWins.gridlock || 0,
        minefield: input.perGameWins.minefield || 0,
        codebreak: input.perGameWins.codebreak || 0
      }
    }
  });
}

import { useCallback, useEffect, useState } from 'react';
import {
  calculateStreakBonus,
  evaluateRungTeamPayout,
  evaluateSeatPayout,
  MIN_BOOT,
  REFILL_BONUS,
  STARTING_COINS,
} from '../engine/economy';

const PROFILE_STORAGE_KEY = 'getaway_player_profile_v1';

export interface PlayerProfile {
  coins: number;
  currentStreak: number;
  bestStreak: number;
  wins: number;
  losses: number;
  gamesPlayed: number;
}

export interface HandSettlementSummary {
  rank: number;
  boot: number;
  reward: number;
  streakBonus: number;
  netDelta: number;
  isWinner: boolean;
  newBalance: number;
  newStreak: number;
}

const DEFAULT_PROFILE: PlayerProfile = {
  coins: STARTING_COINS,
  currentStreak: 0,
  bestStreak: 0,
  wins: 0,
  losses: 0,
  gamesPlayed: 0,
};

function sanitizeProfile(raw: unknown): PlayerProfile {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_PROFILE };
  const obj = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0
      ? Math.floor(v)
      : fallback;

  const currentStreak = num(obj.currentStreak, 0);
  const bestStreak = Math.max(currentStreak, num(obj.bestStreak, 0));
  return {
    coins: num(obj.coins, STARTING_COINS),
    currentStreak,
    bestStreak,
    wins: num(obj.wins, 0),
    losses: num(obj.losses, 0),
    gamesPlayed: num(obj.gamesPlayed, 0),
  };
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const stored = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_PROFILE };
    return sanitizeProfile(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

function savePlayerProfile(profile: PlayerProfile): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota/sandbox errors
  }
}

export function usePlayerProfile() {
  const [profile, setProfile] = useState<PlayerProfile>(loadPlayerProfile);

  // Sync across tabs if localStorage changes externally
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROFILE_STORAGE_KEY) {
        setProfile(loadPlayerProfile());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const updateProfile = useCallback(
    (updater: (prev: PlayerProfile) => PlayerProfile): PlayerProfile => {
      let computed: PlayerProfile = loadPlayerProfile();
      setProfile((prev) => {
        computed = updater(prev);
        savePlayerProfile(computed);
        return computed;
      });
      return computed;
    },
    []
  );

  const canAffordBoot = useCallback(
    (bootAmount: number = MIN_BOOT) => profile.coins >= bootAmount,
    [profile.coins]
  );

  const deductBoot = useCallback(
    (bootAmount: number = MIN_BOOT): boolean => {
      const boot = Math.max(MIN_BOOT, Math.floor(bootAmount));
      const latest = loadPlayerProfile();
      if (latest.coins < boot) {
        setProfile(latest);
        return false;
      }
      const next: PlayerProfile = {
        ...latest,
        coins: Math.max(0, latest.coins - boot),
      };
      savePlayerProfile(next);
      setProfile(next);
      return true;
    },
    []
  );

  /**
   * Settles a completed hand where the boot was already deducted on deal.
   */
  const settleStakedHand = useCallback(
    (params: {
      escapeOrder: number | null;
      isBhabhi: boolean;
      playerCount: number;
      bootAmount?: number;
    }): HandSettlementSummary => {
      const boot = Math.max(MIN_BOOT, Math.floor(params.bootAmount ?? MIN_BOOT));
      const payout = evaluateSeatPayout(
        params.escapeOrder,
        params.isBhabhi,
        params.playerCount,
        boot
      );

      const latest = loadPlayerProfile();
      const newStreak = payout.isWinner ? latest.currentStreak + 1 : 0;
      const streakBonus = calculateStreakBonus(newStreak);
      const newBalance = latest.coins + payout.reward + streakBonus;
      const next: PlayerProfile = {
        coins: newBalance,
        currentStreak: newStreak,
        bestStreak: Math.max(latest.bestStreak, newStreak),
        wins: latest.wins + (payout.isWinner ? 1 : 0),
        losses: latest.losses + (payout.isWinner ? 0 : 1),
        gamesPlayed: latest.gamesPlayed + 1,
      };
      savePlayerProfile(next);
      setProfile(next);

      return {
        rank: payout.rank,
        boot,
        reward: payout.reward,
        streakBonus,
        netDelta: payout.netDelta + streakBonus,
        isWinner: payout.isWinner,
        newBalance,
        newStreak,
      };
    },
    []
  );

  /**
   * Settles a completed multiplayer hand in one atomic step (applying serverBalance when synced).
   */
  const settleOnlineHand = useCallback(
    (params: {
      escapeOrder: number | null;
      isBhabhi: boolean;
      playerCount: number;
      bootAmount?: number;
      serverBalance?: number;
      serverStreakBonus?: number;
    }): HandSettlementSummary => {
      const boot = Math.max(MIN_BOOT, Math.floor(params.bootAmount ?? MIN_BOOT));
      const payout = evaluateSeatPayout(
        params.escapeOrder,
        params.isBhabhi,
        params.playerCount,
        boot
      );

      const latest = loadPlayerProfile();
      const newStreak = payout.isWinner ? latest.currentStreak + 1 : 0;
      const streakBonus =
        typeof params.serverStreakBonus === 'number'
          ? Math.max(0, Math.floor(params.serverStreakBonus))
          : calculateStreakBonus(newStreak);
      const computedBalance =
        typeof params.serverBalance === 'number' &&
        Number.isFinite(params.serverBalance)
          ? Math.max(0, Math.floor(params.serverBalance))
          : Math.max(0, latest.coins + payout.netDelta + streakBonus);

      const next: PlayerProfile = {
        coins: computedBalance,
        currentStreak: newStreak,
        bestStreak: Math.max(latest.bestStreak, newStreak),
        wins: latest.wins + (payout.isWinner ? 1 : 0),
        losses: latest.losses + (payout.isWinner ? 0 : 1),
        gamesPlayed: latest.gamesPlayed + 1,
      };
      savePlayerProfile(next);
      setProfile(next);

      return {
        rank: payout.rank,
        boot,
        reward: payout.reward,
        streakBonus,
        netDelta: payout.netDelta + streakBonus,
        isWinner: payout.isWinner,
        newBalance: computedBalance,
        newStreak,
      };
    },
    []
  );

  /**
   * Settles a completed Solo Rung hand (2v2 equal pot split) into the shared bankroll & streak.
   */
  const settleRungStakedHand = useCallback(
    (params: {
      isWinner: boolean;
      bootAmount?: number;
    }): HandSettlementSummary => {
      const boot = Math.max(MIN_BOOT, Math.floor(params.bootAmount ?? MIN_BOOT));
      const payout = evaluateRungTeamPayout(params.isWinner, boot);

      const latest = loadPlayerProfile();
      const newStreak = payout.isWinner ? latest.currentStreak + 1 : 0;
      const streakBonus = calculateStreakBonus(newStreak);
      const newBalance = latest.coins + payout.reward + streakBonus;
      const next: PlayerProfile = {
        coins: newBalance,
        currentStreak: newStreak,
        bestStreak: Math.max(latest.bestStreak, newStreak),
        wins: latest.wins + (payout.isWinner ? 1 : 0),
        losses: latest.losses + (payout.isWinner ? 0 : 1),
        gamesPlayed: latest.gamesPlayed + 1,
      };
      savePlayerProfile(next);
      setProfile(next);

      return {
        rank: payout.rank,
        boot,
        reward: payout.reward,
        streakBonus,
        netDelta: payout.netDelta + streakBonus,
        isWinner: payout.isWinner,
        newBalance,
        newStreak,
      };
    },
    []
  );

  /**
   * Settles a completed Online Rung hand in one atomic step, honoring serverBalance when synced.
   */
  const settleRungOnlineHand = useCallback(
    (params: {
      isWinner: boolean;
      bootAmount?: number;
      serverBalance?: number;
      serverStreakBonus?: number;
    }): HandSettlementSummary => {
      const boot = Math.max(MIN_BOOT, Math.floor(params.bootAmount ?? MIN_BOOT));
      const payout = evaluateRungTeamPayout(params.isWinner, boot);

      const latest = loadPlayerProfile();
      const newStreak = payout.isWinner ? latest.currentStreak + 1 : 0;
      const streakBonus =
        typeof params.serverStreakBonus === 'number'
          ? Math.max(0, Math.floor(params.serverStreakBonus))
          : calculateStreakBonus(newStreak);
      const computedBalance =
        typeof params.serverBalance === 'number' &&
        Number.isFinite(params.serverBalance)
          ? Math.max(0, Math.floor(params.serverBalance))
          : Math.max(0, latest.coins + payout.netDelta + streakBonus);

      const next: PlayerProfile = {
        coins: computedBalance,
        currentStreak: newStreak,
        bestStreak: Math.max(latest.bestStreak, newStreak),
        wins: latest.wins + (payout.isWinner ? 1 : 0),
        losses: latest.losses + (payout.isWinner ? 0 : 1),
        gamesPlayed: latest.gamesPlayed + 1,
      };
      savePlayerProfile(next);
      setProfile(next);

      return {
        rank: payout.rank,
        boot,
        reward: payout.reward,
        streakBonus,
        netDelta: payout.netDelta + streakBonus,
        isWinner: payout.isWinner,
        newBalance: computedBalance,
        newStreak,
      };
    },
    []
  );

  const claimRefillBonus = useCallback(() => {
    updateProfile((prev) => {
      if (prev.coins >= MIN_BOOT) return prev;
      return {
        ...prev,
        coins: prev.coins + REFILL_BONUS,
      };
    });
  }, [updateProfile]);

  return {
    profile,
    canAffordBoot,
    deductBoot,
    settleStakedHand,
    settleOnlineHand,
    settleRungStakedHand,
    settleRungOnlineHand,
    claimRefillBonus,
  };
}

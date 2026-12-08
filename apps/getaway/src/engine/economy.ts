export const STARTING_COINS = 5000;
export const MIN_BOOT = 100;
export const REFILL_BONUS = 1000;
export const STREAK_BONUS_MIN = 3;

export interface PotPayouts {
  boot: number;
  pot: number;
  firstReward: number;
  secondReward: number;
}

export interface SeatPayoutResult {
  rank: number;
  reward: number;
  netDelta: number;
  isWinner: boolean;
}

/**
 * Computes zero-sum pot payouts for N = 2..8 players with boot >= MIN_BOOT.
 * - 2 players: 1st takes full pot (200 for 100 boot); Bhabhi loses boot (-100).
 * - 3+ players: 1st and 2nd place earn coin rewards; 3rd..Nth lose their boot.
 *   Example for 4 players @ 100 boot (Pot = 400): 1st gets 300, 2nd gets 100, others lose 100.
 */
export function calculatePotPayouts(
  playerCount: number,
  bootAmount: number = MIN_BOOT
): PotPayouts {
  const n = Math.max(2, Math.min(8, Math.floor(playerCount)));
  const boot = Math.max(MIN_BOOT, Math.floor(bootAmount));
  const pot = n * boot;

  if (n === 2) {
    return {
      boot,
      pot,
      firstReward: pot,
      secondReward: 0,
    };
  }

  // 25% of pot rounded down to nearest 50 (with a floor of 1× boot) for 2nd place;
  // remainder goes to 1st place (e.g. N=4 @ 100 -> 1st: 300, 2nd: 100).
  const rawSecond = Math.floor((pot * 0.25) / 50) * 50;
  const secondReward = Math.max(boot, rawSecond);
  const firstReward = pot - secondReward;

  return {
    boot,
    pot,
    firstReward,
    secondReward,
  };
}

/**
 * Evaluates a single player's payout & win status at the end of a deal.
 * Winners are the coin-winning podium places: 1st in 2P, or 1st & 2nd in 3–8P.
 */
export function evaluateSeatPayout(
  escapeOrder: number | null,
  isBhabhi: boolean,
  playerCount: number,
  bootAmount: number = MIN_BOOT
): SeatPayoutResult {
  const payouts = calculatePotPayouts(playerCount, bootAmount);
  const rank = isBhabhi || escapeOrder === null ? playerCount : escapeOrder;

  if (!isBhabhi && rank === 1) {
    return {
      rank: 1,
      reward: payouts.firstReward,
      netDelta: payouts.firstReward - payouts.boot,
      isWinner: true,
    };
  }

  if (!isBhabhi && playerCount >= 3 && rank === 2) {
    return {
      rank: 2,
      reward: payouts.secondReward,
      netDelta: payouts.secondReward - payouts.boot,
      isWinner: true,
    };
  }

  return {
    rank,
    reward: 0,
    netDelta: -payouts.boot,
    isWinner: false,
  };
}

export interface RungPotPayouts {
  boot: number;
  pot: number;
  winnerEach: number;
}

/**
 * Computes 2v2 partnership payouts for 4-player Rung:
 * All 4 seats boot in (pot = 4 × boot); the winning partnership (2 players)
 * splits the pot equally (2 × boot each -> +1 × boot net each).
 */
export function calculateRungPotPayouts(
  bootAmount: number = MIN_BOOT
): RungPotPayouts {
  const boot = Math.max(MIN_BOOT, Math.floor(bootAmount));
  const pot = 4 * boot;
  return {
    boot,
    pot,
    winnerEach: 2 * boot,
  };
}

export function evaluateRungTeamPayout(
  isWinningTeam: boolean,
  bootAmount: number = MIN_BOOT
): SeatPayoutResult {
  const payouts = calculateRungPotPayouts(bootAmount);
  if (isWinningTeam) {
    return {
      rank: 1,
      reward: payouts.winnerEach,
      netDelta: payouts.winnerEach - payouts.boot,
      isWinner: true,
    };
  }
  return {
    rank: 2,
    reward: 0,
    netDelta: -payouts.boot,
    isWinner: false,
  };
}

/**
 * Awards a milestone coin bonus when a player reaches a consecutive win streak of 3 or more:
 * 3 wins -> 200 (2H), 4 wins -> 300 (3H), 5 wins -> 500 (5H), 6+ -> +100 per extra win (capped at 1K).
 */
export function calculateStreakBonus(streak: number): number {
  const s = Math.floor(streak);
  if (s < STREAK_BONUS_MIN) return 0;
  if (s === 3) return 200;
  if (s === 4) return 300;
  if (s === 5) return 500;
  return Math.min(1000, 500 + (s - 5) * 100);
}

function stripTrailingZeros(value: number, maxDecimals: number): string {
  const factor = Math.pow(10, maxDecimals);
  const rounded = Math.round(value * factor) / factor;
  return String(rounded);
}

/**
 * Formats coin balances in compact short form:
 * - < 100: exact integer (e.g., 0, 50)
 * - 100..999: H for hundreds (e.g., 100 -> "1H", 300 -> "3H", 150 -> "1.5H")
 * - 1,000..999,999: K for thousands (e.g., 5000 -> "5K", 4900 -> "4.9K", 5250 -> "5.25K")
 * - 1,000,000..999,999,999: M for millions (e.g., 1200000 -> "1.2M")
 * - >= 1,000,000,000: B for billions (e.g., 1500000000 -> "1.5B")
 */
export function formatCoins(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.round(Math.abs(amount));

  if (abs < 100) {
    return `${sign}${abs}`;
  }

  if (abs < 1000) {
    const val = Math.round((abs / 100) * 100) / 100;
    if (val >= 10) return `${sign}1K`;
    return `${sign}${stripTrailingZeros(val, 2)}H`;
  }

  if (abs < 1_000_000) {
    const val = Math.round((abs / 1000) * 100) / 100;
    if (val >= 1000) return `${sign}1M`;
    return `${sign}${stripTrailingZeros(val, 2)}K`;
  }

  if (abs < 1_000_000_000) {
    const val = Math.round((abs / 1_000_000) * 100) / 100;
    if (val >= 1000) return `${sign}1B`;
    return `${sign}${stripTrailingZeros(val, 2)}M`;
  }

  const val = Math.round((abs / 1_000_000_000) * 100) / 100;
  return `${sign}${stripTrailingZeros(val, 2)}B`;
}

/**
 * Computes a clean step increment for the balance-capped boot slider so players
 * can effortlessly dial common stakes (1H, 5H, 1K, 2.5K, 5K) on desktop or touch.
 */
export function getBootSliderStep(maxBalance: number): number {
  const cap = Math.max(MIN_BOOT, Math.floor(maxBalance));
  if (cap <= 10_000) return 100;
  if (cap <= 50_000) return 500;
  if (cap <= 250_000) return 1_000;
  if (cap <= 1_000_000) return 5_000;
  return 10_000;
}

/**
 * Clamps a chosen boot amount strictly between MIN_BOOT (100) and availableBalance.
 */
export function clampBootAmount(value: number, availableBalance: number): number {
  const maxBoot = Math.max(MIN_BOOT, Math.floor(availableBalance));
  if (!Number.isFinite(value)) return MIN_BOOT;
  return Math.max(MIN_BOOT, Math.min(maxBoot, Math.floor(value)));
}


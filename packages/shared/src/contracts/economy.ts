/**
 * GamePad Economy, Ledger, and Reward Contracts (P3-10)
 * Non-gambling skill rewards, immutable double-entry ledger records, and wallet DTOs.
 */

export type LedgerReason =
  | 'daily_grant'
  | 'match_entry'
  | 'match_reward'
  | 'achievement_unlock'
  | 'admin_adjustment';

export interface PlatformWalletDTO {
  playerId: string;
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  updatedAt: string;
}

export interface PlatformLedgerEntryDTO {
  id: string; // led_01H...
  playerId: string;
  delta: number; // Positive for credit, negative for debit
  balanceAfter: number;
  reason: LedgerReason;
  referenceId: string; // e.g. matchId, grantDate, or achievementId
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface RewardEligibilityCheck {
  playerId: string;
  matchId: string;
  gameId: string;
  category: 'cards' | 'puzzles' | 'kids';
  isEligible: boolean;
  rewardAmount: number;
  disqualificationReason?: string;
}

export interface MatchTerminalSettlementDTO {
  matchId: string;
  gameId: string;
  roomId: string;
  settledAt: string;
  scores: Record<number, number>; // seatIndex -> final score
  winnerSeatIndex?: number;
  ledgerMutations: Array<{
    playerId: string;
    seatIndex: number;
    delta: number;
    reason: LedgerReason;
    idempotencyKey: string;
  }>;
}

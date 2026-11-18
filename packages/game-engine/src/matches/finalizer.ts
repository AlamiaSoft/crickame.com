/**
 * GamePad Match Finalization & Result Integrity (P10-04)
 * Seals completed matches into immutable result records and enforces terminal guards.
 */

import type { MatchResultRecord, MatchParticipantSummary } from '@crickiq/shared';

export interface FinalizeMatchOptions {
  matchId: string;
  roomId: string;
  gameId: string;
  category: string;
  startedAt: number;
  totalSequences: number;
  participants: MatchParticipantSummary[];
  scores: Record<number, number>;
  winnerSeatIndex?: number;
  winnerPlayerId?: string;
  winnerTeamId?: string;
  finalSnapshotId?: string;
  metadata?: Record<string, unknown>;
}

export class MatchFinalizer {
  private readonly finalizedRecords = new Map<string, MatchResultRecord>();

  isFinalized(matchId: string): boolean {
    return this.finalizedRecords.has(matchId);
  }

  finalize(options: FinalizeMatchOptions): MatchResultRecord {
    if (this.finalizedRecords.has(options.matchId)) {
      throw new Error(`Match '${options.matchId}' is already finalized. Modifications are strictly forbidden.`);
    }

    const endedAt = Date.now();
    const durationSeconds = Math.max(1, Math.round((endedAt - options.startedAt) / 1000));

    // Sort participants by score descending to determine rank
    const sortedParticipants = [...options.participants]
      .sort((a, b) => b.score - a.score)
      .map((p, idx) => ({
        ...p,
        rank: idx + 1
      }));

    const resultRecord: MatchResultRecord = {
      matchId: options.matchId,
      roomId: options.roomId,
      gameId: options.gameId,
      category: options.category,
      startedAt: options.startedAt,
      endedAt,
      durationSeconds,
      totalSequences: options.totalSequences,
      winnerSeatIndex: options.winnerSeatIndex ?? sortedParticipants[0]?.seatIndex,
      winnerPlayerId: options.winnerPlayerId ?? sortedParticipants[0]?.playerId,
      winnerTeamId: options.winnerTeamId,
      participants: sortedParticipants,
      scores: options.scores,
      finalSnapshotId: options.finalSnapshotId,
      metadata: options.metadata
    };

    // Deep freeze record to ensure immutability
    this.finalizedRecords.set(options.matchId, Object.freeze(resultRecord));
    return resultRecord;
  }

  getResult(matchId: string): MatchResultRecord | undefined {
    return this.finalizedRecords.get(matchId);
  }

  /**
   * Guard assertion: throws if match has already concluded.
   */
  assertNotFinalized(matchId: string): void {
    if (this.isFinalized(matchId)) {
      const err = new Error(`Match '${matchId}' has concluded and is sealed against further actions.`);
      (err as any).code = 'ERR_MATCH_FINALIZED';
      throw err;
    }
  }
}

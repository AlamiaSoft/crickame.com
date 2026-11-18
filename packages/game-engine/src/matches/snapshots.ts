/**
 * GamePad Periodic Match State Snapshots & Fast Restore (P10-03)
 * Provides periodic checkpointing and fast state rehydration without full historical replay.
 */

import type { MatchSnapshot, TamperEvidentEventEnvelope } from '@crickiq/shared';
import type { IMatchEventStore } from './event-log';

export interface SnapshotPolicy {
  /** Take a snapshot every N events */
  eventInterval: number;
}

export class MatchSnapshotManager<TState = unknown> {
  private readonly snapshotsByMatch = new Map<string, MatchSnapshot<TState>[]>();
  private readonly policy: SnapshotPolicy;

  constructor(policy: Partial<SnapshotPolicy> = {}) {
    this.policy = {
      eventInterval: policy.eventInterval ?? 10
    };
  }

  shouldTakeSnapshot(sequence: number): boolean {
    return sequence > 0 && sequence % this.policy.eventInterval === 0;
  }

  takeSnapshot(
    matchId: string,
    sequence: number,
    state: TState,
    metadata?: Record<string, unknown>
  ): MatchSnapshot<TState> {
    const list = this.snapshotsByMatch.get(matchId) ?? [];

    const snapshot: MatchSnapshot<TState> = {
      snapshotId: `snp_${matchId}_seq${sequence}_${Date.now()}`,
      matchId,
      sequence,
      timestamp: Date.now(),
      state: JSON.parse(JSON.stringify(state)),
      metadata
    };

    list.push(snapshot);
    // Keep sorted by sequence ascending
    list.sort((a, b) => a.sequence - b.sequence);
    this.snapshotsByMatch.set(matchId, list);

    return snapshot;
  }

  getSnapshots(matchId: string): MatchSnapshot<TState>[] {
    return this.snapshotsByMatch.get(matchId) ?? [];
  }

  /**
   * Finds the latest snapshot at or before targetSequence.
   */
  getNearestSnapshot(matchId: string, targetSequence: number): MatchSnapshot<TState> | undefined {
    const list = this.snapshotsByMatch.get(matchId) ?? [];
    let bestMatch: MatchSnapshot<TState> | undefined = undefined;

    for (const snap of list) {
      if (snap.sequence <= targetSequence) {
        if (!bestMatch || snap.sequence > bestMatch.sequence) {
          bestMatch = snap;
        }
      }
    }

    return bestMatch;
  }

  /**
   * Fast state restore:
   * Restores state to targetSequence using the nearest preceding snapshot and replaying only remaining events.
   */
  async restoreStateToSequence(options: {
    matchId: string;
    targetSequence: number;
    initialStateFactory: () => TState;
    eventStore: IMatchEventStore;
    applyEvent: (state: TState, event: TamperEvidentEventEnvelope) => TState;
  }): Promise<{ state: TState; baseSnapshotSequence: number; eventsReplayedCount: number }> {
    const { matchId, targetSequence, initialStateFactory, eventStore, applyEvent } = options;

    const snapshot = this.getNearestSnapshot(matchId, targetSequence);
    let workingState: TState;
    let fromSequence = 1;
    let baseSnapshotSequence = 0;

    if (snapshot) {
      workingState = JSON.parse(JSON.stringify(snapshot.state));
      fromSequence = snapshot.sequence + 1;
      baseSnapshotSequence = snapshot.sequence;
    } else {
      workingState = initialStateFactory();
      fromSequence = 1;
      baseSnapshotSequence = 0;
    }

    if (fromSequence > targetSequence) {
      return { state: workingState, baseSnapshotSequence, eventsReplayedCount: 0 };
    }

    const events = await eventStore.getEvents(matchId, fromSequence, targetSequence);

    for (const event of events) {
      workingState = applyEvent(workingState, event);
    }

    return {
      state: workingState,
      baseSnapshotSequence,
      eventsReplayedCount: events.length
    };
  }
}

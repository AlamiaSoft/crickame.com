/**
 * GamePad Deterministic Replay Reader & Timeline (P10-05)
 * Provides deterministic state scrubbing, step-by-step playback, and milestone navigation.
 */

import type {
  TamperEvidentEventEnvelope,
  MatchSnapshot,
  MatchTimelineMilestone,
  MatchReplayTimeline,
  MatchResultRecord
} from '@crickiq/shared';
import { MatchSnapshotManager } from './snapshots';
import { MemoryMatchEventStore } from './event-log';

export interface ReplayReaderOptions<TState> {
  matchId: string;
  gameId: string;
  events: TamperEvidentEventEnvelope[];
  snapshots?: MatchSnapshot<TState>[];
  result?: MatchResultRecord;
  initialStateFactory: () => TState;
  applyEvent: (state: TState, event: TamperEvidentEventEnvelope) => TState;
}

export class MatchReplayReader<TState = unknown> {
  public readonly matchId: string;
  public readonly gameId: string;
  private readonly events: TamperEvidentEventEnvelope[];
  private readonly snapshotManager: MatchSnapshotManager<TState>;
  private readonly eventStore: MemoryMatchEventStore;
  private readonly initialStateFactory: () => TState;
  private readonly applyEvent: (state: TState, event: TamperEvidentEventEnvelope) => TState;
  private readonly result?: MatchResultRecord;

  private currentSequence = 0;
  private currentState: TState;

  constructor(options: ReplayReaderOptions<TState>) {
    this.matchId = options.matchId;
    this.gameId = options.gameId;
    this.events = [...options.events].sort((a, b) => a.sequence - b.sequence);
    this.initialStateFactory = options.initialStateFactory;
    this.applyEvent = options.applyEvent;
    this.result = options.result;

    this.snapshotManager = new MatchSnapshotManager<TState>();
    if (options.snapshots) {
      for (const snap of options.snapshots) {
        this.snapshotManager.takeSnapshot(snap.matchId, snap.sequence, snap.state, snap.metadata);
      }
    }

    this.eventStore = new MemoryMatchEventStore();
    for (const evt of this.events) {
      this.eventStore.appendEvent(evt);
    }

    this.currentState = this.initialStateFactory();
  }

  getCurrentSequence(): number {
    return this.currentSequence;
  }

  getCurrentState(): TState {
    return JSON.parse(JSON.stringify(this.currentState));
  }

  getTotalSequences(): number {
    return this.events.length;
  }

  async seekToSequence(targetSeq: number): Promise<TState> {
    const clampedSeq = Math.max(0, Math.min(targetSeq, this.events.length));

    if (clampedSeq === 0) {
      this.currentSequence = 0;
      this.currentState = this.initialStateFactory();
      return this.getCurrentState();
    }

    const { state } = await this.snapshotManager.restoreStateToSequence({
      matchId: this.matchId,
      targetSequence: clampedSeq,
      initialStateFactory: this.initialStateFactory,
      eventStore: this.eventStore,
      applyEvent: this.applyEvent
    });

    this.currentSequence = clampedSeq;
    this.currentState = state;
    return this.getCurrentState();
  }

  async stepForward(): Promise<TState | null> {
    if (this.currentSequence >= this.events.length) {
      return null;
    }
    const nextSeq = this.currentSequence + 1;
    const nextEvent = this.events[nextSeq - 1]!;
    this.currentState = this.applyEvent(this.currentState, nextEvent);
    this.currentSequence = nextSeq;
    return this.getCurrentState();
  }

  async stepBackward(): Promise<TState | null> {
    if (this.currentSequence <= 0) {
      return null;
    }
    return this.seekToSequence(this.currentSequence - 1);
  }

  /**
   * Generates a timeline with extracted milestone events.
   */
  getTimeline(): MatchReplayTimeline {
    const milestones: MatchTimelineMilestone[] = [];

    for (const evt of this.events) {
      if (evt.type.includes('START') || evt.type.includes('STARTED')) {
        milestones.push({
          sequence: evt.sequence,
          timestamp: evt.serverTimestamp,
          label: `Start: ${evt.type}`,
          type: 'round_start',
          seatIndex: evt.actorSeatIndex
        });
      } else if (evt.type.includes('TRICK_COMPLETED')) {
        milestones.push({
          sequence: evt.sequence,
          timestamp: evt.serverTimestamp,
          label: 'Trick Completed',
          type: 'trick_complete',
          seatIndex: (evt.payload as any)?.winnerSeatIndex ?? evt.actorSeatIndex
        });
      } else if (evt.type.includes('PENALTY') || evt.type.includes('THOKA')) {
        milestones.push({
          sequence: evt.sequence,
          timestamp: evt.serverTimestamp,
          label: 'Penalty Declared',
          type: 'penalty',
          seatIndex: evt.actorSeatIndex
        });
      }
    }

    const durationSeconds =
      this.events.length > 0
        ? Math.max(1, Math.round((this.events[this.events.length - 1]!.serverTimestamp - this.events[0]!.serverTimestamp) / 1000))
        : 0;

    return {
      matchId: this.matchId,
      gameId: this.gameId,
      totalEvents: this.events.length,
      durationSeconds,
      milestones,
      events: this.events,
      snapshots: this.snapshotManager.getSnapshots(this.matchId),
      result: this.result
    };
  }
}

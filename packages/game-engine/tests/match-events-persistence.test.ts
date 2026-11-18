import { describe, it, expect } from 'vitest';
import {
  computeEventHash,
  MemoryMatchEventStore,
  GENESIS_HASH,
  MatchSnapshotManager,
  MatchFinalizer,
  MatchReplayReader,
  exportMatchLogJSONL,
  parseAndVerifyJSONLLog
} from '../src/matches';
import type { EventEnvelope, TamperEvidentEventEnvelope } from '@crickiq/shared';

describe('Match Events, Persistence, Snapshots & Replay (P10-01 - P10-06)', () => {
  const matchId = 'match-test-101';
  const roomId = 'room-101';

  function createTestEvent(seq: number, type: string, payload: any = {}): EventEnvelope {
    return {
      id: `evt_${seq}`,
      sequence: seq,
      matchId,
      roomId,
      type,
      payload,
      causedByCommandId: `cmd_${seq}`,
      actorSeatIndex: 0,
      serverTimestamp: 1700000000000 + seq * 1000
    };
  }

  describe('Append-Only Event Log & Tamper-Evident Hash Chaining (P10-01, P10-02)', () => {
    it('enforces monotonic sequence continuity and builds hash chain', () => {
      const store = new MemoryMatchEventStore();

      const e1 = store.appendEvent(createTestEvent(1, 'MATCH_STARTED'));
      expect(e1.sequence).toBe(1);
      expect(e1.previousHash).toBe(GENESIS_HASH);
      expect(e1.hash).toBeDefined();

      const e2 = store.appendEvent(createTestEvent(2, 'CARD_PLAYED', { cardId: 'S-A' }));
      expect(e2.sequence).toBe(2);
      expect(e2.previousHash).toBe(e1.hash);

      const chainCheck = store.verifyChainIntegrity(matchId);
      expect(chainCheck.isValid).toBe(true);
    });

    it('rejects sequence gaps or duplicate sequences', () => {
      const store = new MemoryMatchEventStore();
      store.appendEvent(createTestEvent(1, 'MATCH_STARTED'));

      // Attempting to append sequence 3 (gap) must throw
      expect(() => {
        store.appendEvent(createTestEvent(3, 'CARD_PLAYED'));
      }).toThrow(/Sequence continuity violation/);
    });

    it('detects tampering in event payload or hash link', () => {
      const store = new MemoryMatchEventStore();
      store.appendEvent(createTestEvent(1, 'MATCH_STARTED'));
      store.appendEvent(createTestEvent(2, 'CARD_PLAYED', { cardId: 'S-A' }));

      const events = store.getEvents(matchId);
      // Tamper with event payload in memory
      (events[1] as any).payload = { cardId: 'TAMPERED_CARD' };

      const check = store.verifyChainIntegrity(matchId);
      expect(check.isValid).toBe(false);
      expect(check.error).toContain('Event payload tampered');
    });
  });

  describe('Periodic Snapshots & Fast State Restore (P10-03)', () => {
    interface TestState {
      count: number;
      cardsPlayed: string[];
    }

    const initialStateFactory = (): TestState => ({ count: 0, cardsPlayed: [] });
    const applyEvent = (state: TestState, evt: TamperEvidentEventEnvelope): TestState => {
      if (evt.type === 'CARD_PLAYED') {
        return {
          count: state.count + 1,
          cardsPlayed: [...state.cardsPlayed, (evt.payload as any).cardId]
        };
      }
      return state;
    };

    it('takes snapshots at intervals and restores state rapidly from nearest checkpoint', async () => {
      const store = new MemoryMatchEventStore();
      const snapshotManager = new MatchSnapshotManager<TestState>({ eventInterval: 5 });

      let workingState = initialStateFactory();

      for (let i = 1; i <= 12; i++) {
        const raw = createTestEvent(i, 'CARD_PLAYED', { cardId: `C-${i}` });
        const evt = store.appendEvent(raw);
        workingState = applyEvent(workingState, evt);

        if (snapshotManager.shouldTakeSnapshot(i)) {
          snapshotManager.takeSnapshot(matchId, i, workingState);
        }
      }

      const snapshots = snapshotManager.getSnapshots(matchId);
      expect(snapshots).toHaveLength(2); // seq 5 and seq 10

      // Restore to seq 12: should use nearest snapshot at seq 10 and replay only 2 events (seq 11 and 12)
      const restored = await snapshotManager.restoreStateToSequence({
        matchId,
        targetSequence: 12,
        initialStateFactory,
        eventStore: store,
        applyEvent
      });

      expect(restored.baseSnapshotSequence).toBe(10);
      expect(restored.eventsReplayedCount).toBe(2);
      expect(restored.state.count).toBe(12);
      expect(restored.state.cardsPlayed[11]).toBe('C-12');
    });
  });

  describe('Match Finalization & Result Record (P10-04)', () => {
    it('creates immutable result record and guards against post-match modifications', () => {
      const finalizer = new MatchFinalizer();
      expect(finalizer.isFinalized(matchId)).toBe(false);

      const record = finalizer.finalize({
        matchId,
        roomId,
        gameId: 'bhaabi',
        category: 'cards',
        startedAt: Date.now() - 60000,
        totalSequences: 20,
        participants: [
          { seatIndex: 0, playerId: 'p1', displayName: 'Ali', isBot: false, score: 100, rank: 1 },
          { seatIndex: 1, playerId: 'p2', displayName: 'Bot 1', isBot: true, score: 50, rank: 2 }
        ],
        scores: { 0: 100, 1: 50 }
      });

      expect(finalizer.isFinalized(matchId)).toBe(true);
      expect(record.winnerSeatIndex).toBe(0);
      expect(record.durationSeconds).toBeGreaterThanOrEqual(59);

      // Duplicate finalization throws
      expect(() => {
        finalizer.finalize({
          matchId,
          roomId,
          gameId: 'bhaabi',
          category: 'cards',
          startedAt: Date.now(),
          totalSequences: 20,
          participants: [],
          scores: {}
        });
      }).toThrow(/already finalized/);

      // Guard assertion throws ERR_MATCH_FINALIZED
      expect(() => {
        finalizer.assertNotFinalized(matchId);
      }).toThrow(/sealed against further actions/);
    });
  });

  describe('Deterministic Replay Reader & Timeline (P10-05)', () => {
    interface ScoreState {
      score: number;
    }

    it('seeks, steps forward/backward, and extracts timeline milestones', async () => {
      const store = new MemoryMatchEventStore();
      const events: TamperEvidentEventEnvelope[] = [];

      events.push(store.appendEvent(createTestEvent(1, 'ROUND_STARTED')));
      events.push(store.appendEvent(createTestEvent(2, 'TRICK_COMPLETED', { winnerSeatIndex: 1 })));
      events.push(store.appendEvent(createTestEvent(3, 'PENALTY_AWARDED', { reason: 'Thoka' })));

      const replayReader = new MatchReplayReader<ScoreState>({
        matchId,
        gameId: 'card-game',
        events,
        initialStateFactory: () => ({ score: 0 }),
        applyEvent: (st) => ({ score: st.score + 10 })
      });

      expect(replayReader.getCurrentSequence()).toBe(0);
      expect(replayReader.getTotalSequences()).toBe(3);

      // Step forward
      await replayReader.stepForward();
      expect(replayReader.getCurrentSequence()).toBe(1);
      expect(replayReader.getCurrentState().score).toBe(10);

      // Seek to sequence 3
      await replayReader.seekToSequence(3);
      expect(replayReader.getCurrentSequence()).toBe(3);
      expect(replayReader.getCurrentState().score).toBe(30);

      // Step backward
      await replayReader.stepBackward();
      expect(replayReader.getCurrentSequence()).toBe(2);

      // Milestones
      const timeline = replayReader.getTimeline();
      expect(timeline.milestones).toHaveLength(3);
      expect(timeline.milestones[0].type).toBe('round_start');
      expect(timeline.milestones[1].type).toBe('trick_complete');
      expect(timeline.milestones[2].type).toBe('penalty');
    });
  });

  describe('Exportable JSONL Logs with Redaction (P10-06)', () => {
    it('redacts secret hands for spectators during active match and exports full audit for admins', () => {
      const store = new MemoryMatchEventStore();
      const events: TamperEvidentEventEnvelope[] = [];

      events.push(
        store.appendEvent(
          createTestEvent(1, 'HANDS_DEALT', {
            hands: {
              0: [{ id: 'S-A' }, { id: 'S-K' }],
              1: [{ id: 'H-Q' }, { id: 'H-J' }]
            }
          })
        )
      );

      // Spectator view while match is active -> opponent hands must be redacted
      const spectatorJSONL = exportMatchLogJSONL({
        matchId,
        events,
        viewer: { role: 'spectator', isMatchEnded: false }
      });

      const spectatorParsed = JSON.parse(spectatorJSONL.split('\n')[1]!);
      expect(spectatorParsed.payload.hands[0].redacted).toBe(true);
      expect(spectatorParsed.payload.hands[0].count).toBe(2);

      // Admin view -> full hands exported
      const adminJSONL = exportMatchLogJSONL({
        matchId,
        events,
        viewer: { role: 'admin', isMatchEnded: false }
      });

      const adminParsed = JSON.parse(adminJSONL.split('\n')[1]!);
      expect(adminParsed.payload.hands[0]).toEqual([{ id: 'S-A' }, { id: 'S-K' }]);

      // Verify parse and verify helper
      const verification = parseAndVerifyJSONLLog(adminJSONL);
      expect(verification.isValid).toBe(true);
      expect(verification.eventsCount).toBe(1);
    });
  });
});

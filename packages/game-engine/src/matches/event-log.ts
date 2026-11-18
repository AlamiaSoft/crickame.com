/**
 * GamePad Append-Only Match Event Log & Hash Chaining (P10-01, P10-02)
 * Guarantees monotonic sequence integrity, tamper-evident hash chaining, and append-only persistence.
 */

import type { EventEnvelope, TamperEvidentEventEnvelope } from '@crickiq/shared';

/**
 * Deterministic 32-bit FNV-1a hash function for fast checksums and hash chaining.
 */
export function computeEventHash(
  previousHash: string,
  event: EventEnvelope
): string {
  const content = `${previousHash}|${event.sequence}|${event.matchId}|${event.type}|${JSON.stringify(event.payload)}|${event.serverTimestamp}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export const GENESIS_HASH = '00000000';

export interface IMatchEventStore {
  appendEvent(rawEvent: EventEnvelope): Promise<TamperEvidentEventEnvelope> | TamperEvidentEventEnvelope;
  getEvents(matchId: string, fromSequence?: number, toSequence?: number): Promise<TamperEvidentEventEnvelope[]> | TamperEvidentEventEnvelope[];
  getLatestEvent(matchId: string): Promise<TamperEvidentEventEnvelope | undefined> | TamperEvidentEventEnvelope | undefined;
}

/**
 * High-performance, append-only in-memory match event store with hash verification.
 */
export class MemoryMatchEventStore implements IMatchEventStore {
  private readonly eventsByMatch = new Map<string, TamperEvidentEventEnvelope[]>();

  appendEvent(rawEvent: EventEnvelope): TamperEvidentEventEnvelope {
    const list = this.eventsByMatch.get(rawEvent.matchId) ?? [];

    const expectedSequence = list.length + 1;
    if (rawEvent.sequence !== expectedSequence) {
      throw new Error(
        `Sequence continuity violation for match '${rawEvent.matchId}': expected sequence ${expectedSequence}, but received ${rawEvent.sequence}.`
      );
    }

    const previousHash = list.length > 0 ? list[list.length - 1]!.hash : GENESIS_HASH;
    const hash = computeEventHash(previousHash, rawEvent);

    const tamperEvidentEvent: TamperEvidentEventEnvelope = {
      ...rawEvent,
      previousHash,
      hash
    };

    list.push(tamperEvidentEvent);
    this.eventsByMatch.set(rawEvent.matchId, list);

    return tamperEvidentEvent;
  }

  getEvents(
    matchId: string,
    fromSequence = 1,
    toSequence = Number.MAX_SAFE_INTEGER
  ): TamperEvidentEventEnvelope[] {
    const list = this.eventsByMatch.get(matchId) ?? [];
    return list.filter((e) => e.sequence >= fromSequence && e.sequence <= toSequence);
  }

  getLatestEvent(matchId: string): TamperEvidentEventEnvelope | undefined {
    const list = this.eventsByMatch.get(matchId);
    if (!list || list.length === 0) return undefined;
    return list[list.length - 1];
  }

  /**
   * Verifies the cryptographic/hash integrity of the entire event chain for a match.
   */
  verifyChainIntegrity(matchId: string): { isValid: boolean; error?: string; brokenSequence?: number } {
    const list = this.eventsByMatch.get(matchId) ?? [];
    let expectedPrevHash = GENESIS_HASH;

    for (let i = 0; i < list.length; i++) {
      const current = list[i]!;

      // 1. Monotonic sequence check
      if (current.sequence !== i + 1) {
        return {
          isValid: false,
          error: `Monotonic sequence mismatch: expected ${i + 1}, found ${current.sequence}`,
          brokenSequence: current.sequence
        };
      }

      // 2. Previous hash link check
      if (current.previousHash !== expectedPrevHash) {
        return {
          isValid: false,
          error: `Broken hash chain at sequence ${current.sequence}: expected prevHash '${expectedPrevHash}', found '${current.previousHash}'`,
          brokenSequence: current.sequence
        };
      }

      // 3. Computed hash re-verification
      const computed = computeEventHash(expectedPrevHash, current);
      if (current.hash !== computed) {
        return {
          isValid: false,
          error: `Event payload tampered at sequence ${current.sequence}: recorded hash '${current.hash}' does not match computed '${computed}'`,
          brokenSequence: current.sequence
        };
      }

      expectedPrevHash = current.hash;
    }

    return { isValid: true };
  }
}

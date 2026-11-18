/**
 * GamePad State Envelope and Versioning (P5-06)
 */

export interface StateEnvelope<TState = unknown> {
  gameId: string;
  version: number;
  sequence: number;
  updatedAt: number;
  data: TState;
  checksum?: string;
}

export class StateEnvelopeManager {
  /**
   * Wraps raw game state into a versioned, sequenced envelope.
   */
  static wrap<TState>(
    gameId: string,
    data: TState,
    sequence: number,
    version = 1
  ): StateEnvelope<TState> {
    return {
      gameId,
      version,
      sequence,
      updatedAt: Date.now(),
      data,
      checksum: this.computeChecksum(data),
    };
  }

  /**
   * Simple deterministic string hashing for state checksum verification.
   */
  static computeChecksum(data: unknown): string {
    const serialized = JSON.stringify(data);
    let hash = 0;
    for (let i = 0; i < serialized.length; i++) {
      const char = serialized.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0; // Convert to 32bit integer
    }
    return `chk_${Math.abs(hash).toString(16)}`;
  }
}

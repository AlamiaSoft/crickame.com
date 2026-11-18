/**
 * GamePad JSONL Match Log Export & Redaction (P10-06)
 * Produces audit-ready JSONL event logs with secret data redaction and access control.
 */

import type { TamperEvidentEventEnvelope, MatchResultRecord } from '@crickiq/shared';
import { GENESIS_HASH } from './event-log';

export interface LogViewerContext {
  role: 'admin' | 'auditor' | 'player' | 'spectator';
  seatIndex?: number;
  isMatchEnded: boolean;
}

export interface ExportJSONLOptions {
  matchId: string;
  events: TamperEvidentEventEnvelope[];
  result?: MatchResultRecord;
  viewer?: LogViewerContext;
}

/**
 * Redacts secret information from an event payload if the viewer is not authorized
 * or if the match is still active.
 */
function redactEventPayload(
  event: TamperEvidentEventEnvelope,
  viewer: LogViewerContext
): unknown {
  // Admins and auditors always receive unredacted logs
  if (viewer.role === 'admin' || viewer.role === 'auditor') {
    return event.payload;
  }

  // Once a match has ended, card hands and moves are revealed for post-match analysis
  if (viewer.isMatchEnded) {
    return event.payload;
  }

  const payload = event.payload as Record<string, unknown> | null;
  if (!payload || typeof payload !== 'object') {
    return payload;
  }

  // If secret cards or hands are present and viewer is a spectator or different seat
  if (payload.hands && typeof payload.hands === 'object') {
    const redactedHands: Record<string, unknown> = {};
    for (const [seat, cards] of Object.entries(payload.hands)) {
      if (viewer.seatIndex !== undefined && Number(seat) === viewer.seatIndex) {
        redactedHands[seat] = cards;
      } else {
        redactedHands[seat] = { count: Array.isArray(cards) ? cards.length : 0, redacted: true };
      }
    }
    return { ...payload, hands: redactedHands };
  }

  return payload;
}

/**
 * Exports match events and metadata as a standard JSONL string.
 */
export function exportMatchLogJSONL(options: ExportJSONLOptions): string {
  const viewer: LogViewerContext = options.viewer ?? {
    role: 'auditor',
    isMatchEnded: true
  };

  const lines: string[] = [];

  // Line 1: Header metadata
  lines.push(
    JSON.stringify({
      logType: 'gamepad_match_audit_v1',
      matchId: options.matchId,
      totalEvents: options.events.length,
      exportedAt: new Date().toISOString(),
      viewerRole: viewer.role,
      isRedacted: viewer.role !== 'admin' && !viewer.isMatchEnded
    })
  );

  // Subsequent lines: sequenced events
  for (const event of options.events) {
    const safePayload = redactEventPayload(event, viewer);
    const lineObj = {
      sequence: event.sequence,
      eventId: event.id,
      matchId: event.matchId,
      type: event.type,
      actorSeatIndex: event.actorSeatIndex,
      serverTimestamp: event.serverTimestamp,
      previousHash: event.previousHash,
      hash: event.hash,
      payload: safePayload
    };
    lines.push(JSON.stringify(lineObj));
  }

  // Final line: Result record if available
  if (options.result) {
    lines.push(
      JSON.stringify({
        logType: 'gamepad_match_result',
        result: options.result
      })
    );
  }

  return lines.join('\n') + '\n';
}

/**
 * Parses and verifies an exported JSONL match log.
 */
export function parseAndVerifyJSONLLog(jsonl: string): {
  isValid: boolean;
  eventsCount: number;
  matchId?: string;
  error?: string;
} {
  const lines = jsonl.trim().split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { isValid: false, eventsCount: 0, error: 'Empty JSONL content.' };
  }

  try {
    const header = JSON.parse(lines[0]!);
    if (header.logType !== 'gamepad_match_audit_v1') {
      return { isValid: false, eventsCount: 0, error: 'Invalid header logType.' };
    }

    const matchId = header.matchId;
    let expectedSeq = 1;
    let expectedPrevHash = GENESIS_HASH;
    let eventCount = 0;

    for (let i = 1; i < lines.length; i++) {
      const line = JSON.parse(lines[i]!);
      if (line.logType === 'gamepad_match_result') {
        continue;
      }

      if (line.sequence !== expectedSeq) {
        return {
          isValid: false,
          eventsCount: eventCount,
          matchId,
          error: `Sequence continuity broken at line ${i + 1}: expected ${expectedSeq}, got ${line.sequence}`
        };
      }

      if (line.previousHash !== expectedPrevHash) {
        return {
          isValid: false,
          eventsCount: eventCount,
          matchId,
          error: `Hash chain broken at sequence ${line.sequence}: expected '${expectedPrevHash}', got '${line.previousHash}'`
        };
      }

      expectedSeq++;
      expectedPrevHash = line.hash;
      eventCount++;
    }

    return { isValid: true, eventsCount: eventCount, matchId };
  } catch (err: any) {
    return { isValid: false, eventsCount: 0, error: `JSON parse error: ${err.message}` };
  }
}

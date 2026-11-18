/**
 * GamePad Authoritative Command and Event Contracts (P3-08, P3-09)
 * Strict protocol envelopes, monotonic ordering, idempotency, and correlation IDs.
 */

export interface CommandEnvelope<TPayload = unknown> {
  /** Unique command UUID for idempotency deduplication */
  id: string;
  /** Client or tracing correlation ID */
  correlationId: string;
  /** Room where command is executed */
  roomId: string;
  /** Active match ID */
  matchId: string;
  /** Originating seat index (0 to maxSeats - 1) */
  actorSeatIndex: number;
  /** Command action type (e.g., 'PLAY_CARD', 'MAKE_MOVE') */
  type: string;
  /** Command-specific payload */
  payload: TPayload;
  /** Client timestamp ms */
  clientTimestamp: number;
}

export interface EventEnvelope<TPayload = unknown> {
  /** Unique event UUID */
  id: string;
  /** Strictly monotonic sequence number per match (1, 2, 3...) */
  sequence: number;
  /** Active match ID */
  matchId: string;
  /** Room ID */
  roomId: string;
  /** Event classification type */
  type: string;
  /** Event payload */
  payload: TPayload;
  /** ID of the command that triggered this event */
  causedByCommandId: string;
  /** Seat index of actor who triggered the event, or -1 for system/timer events */
  actorSeatIndex: number;
  /** Authoritative server timestamp ms */
  serverTimestamp: number;
}

/** Realtime WebSocket Client Frame */
export type ClientWebSocketFrame =
  | { type: 'JOIN_ROOM'; roomId: string; authToken: string; clientVersion: string }
  | { type: 'LEAVE_ROOM'; roomId: string }
  | { type: 'SUBMIT_COMMAND'; command: CommandEnvelope }
  | { type: 'PING'; timestamp: number }
  | { type: 'VOICE_NOTE_PUBLISHED'; voiceNoteId: string; durationMs: number }
  | { type: 'CHAT_MESSAGE'; text: string; reactionCode?: string };

/** Realtime WebSocket Server Frame */
export type ServerWebSocketFrame =
  | { type: 'ROOM_STATE'; roomId: string; matchId?: string; state: unknown; seats: unknown[]; sequence: number }
  | { type: 'COMMAND_ACCEPTED'; commandId: string; correlationId: string }
  | { type: 'COMMAND_REJECTED'; commandId: string; correlationId: string; errorCode: string; reason: string }
  | { type: 'EVENT_EMITTED'; event: EventEnvelope }
  | { type: 'PARTICIPANT_JOINED'; seatIndex: number; playerId: string; displayName: string }
  | { type: 'PARTICIPANT_DISCONNECTED'; seatIndex: number; gracePeriodSeconds: number }
  | { type: 'BOT_PROXY_SUBSTITUTED'; seatIndex: number; botName: string }
  | { type: 'PARTICIPANT_RECONNECTED'; seatIndex: number; playerId: string }
  | { type: 'VOICE_NOTE_BROADCAST'; voiceNoteId: string; senderSeatIndex: number; durationMs: number; audioUrl: string }
  | { type: 'CHAT_BROADCAST'; senderSeatIndex: number; text: string; reactionCode?: string; timestamp: number }
  | { type: 'PONG'; serverTimestamp: number }
  | { type: 'ERROR'; errorCode: string; message: string };

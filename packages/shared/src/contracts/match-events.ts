/**
 * GamePad Match Events, Replay, AI Bot & Moderation Contracts (P10-01 - P10-15)
 * Defines append-only event logs, snapshots, deterministic replay, AI bots, and safety streams.
 */

import type { EventEnvelope } from './commands-events';

// ==========================================
// 1. MATCH EVENTS & REPLAY (P10-01 - P10-06)
// ==========================================

export interface TamperEvidentEventEnvelope<TPayload = unknown> extends EventEnvelope<TPayload> {
  /** Previous event hash for tamper-evident blockchain-style hash linking */
  previousHash: string;
  /** Cryptographic or deterministic checksum hash of this event */
  hash: string;
}

export interface MatchSnapshot<TState = unknown> {
  snapshotId: string;
  matchId: string;
  sequence: number;
  timestamp: number;
  state: TState;
  metadata?: Record<string, unknown>;
}

export interface MatchParticipantSummary {
  seatIndex: number;
  playerId: string;
  displayName: string;
  isBot: boolean;
  score: number;
  rank: number;
  teamId?: string;
}

export interface MatchResultRecord {
  matchId: string;
  roomId: string;
  gameId: string;
  category: string;
  startedAt: number;
  endedAt: number;
  durationSeconds: number;
  totalSequences: number;
  winnerSeatIndex?: number;
  winnerPlayerId?: string;
  winnerTeamId?: string;
  participants: MatchParticipantSummary[];
  scores: Record<number, number>;
  finalSnapshotId?: string;
  metadata?: Record<string, unknown>;
}

export interface MatchTimelineMilestone {
  sequence: number;
  timestamp: number;
  label: string;
  type: 'round_start' | 'trick_complete' | 'score_change' | 'penalty' | 'match_end';
  seatIndex?: number;
}

export interface MatchReplayTimeline {
  matchId: string;
  gameId: string;
  totalEvents: number;
  durationSeconds: number;
  milestones: MatchTimelineMilestone[];
  events: TamperEvidentEventEnvelope[];
  snapshots: MatchSnapshot[];
  result?: MatchResultRecord;
}

// ==========================================
// 2. AI BOT PARTICIPANTS & EXECUTION (P10-07 - P10-09)
// ==========================================

export type BotDifficulty = 'novice' | 'intermediate' | 'expert';

export interface BotDecisionContext<TState = unknown> {
  matchId: string;
  seatIndex: number;
  botPlayerId: string;
  botName: string;
  difficulty: BotDifficulty;
  state: TState;
  timeRemainingMs?: number;
}

export interface BotDecision<TCommand = unknown> {
  command: TCommand;
  thinkingTimeMs: number;
  rationale?: string;
}

export interface IBotAdapter<TState = unknown, TCommand = unknown> {
  readonly gameId: string;
  decideMove(context: BotDecisionContext<TState>): Promise<BotDecision<TCommand>> | BotDecision<TCommand>;
}

// ==========================================
// 3. COMMUNICATION & MODERATION (P10-10 - P10-13)
// ==========================================

export interface ChatMessage {
  id: string;
  roomId: string;
  matchId?: string;
  senderSeatIndex: number;
  senderPlayerId: string;
  senderDisplayName: string;
  text: string;
  reactionCode?: string;
  timestamp: number;
  isFiltered?: boolean;
}

export interface VoiceNoteRecord {
  id: string;
  roomId: string;
  matchId?: string;
  senderSeatIndex: number;
  senderPlayerId: string;
  senderDisplayName: string;
  durationMs: number;
  mediaUrl: string;
  createdAt: number;
  expiresAt: number;
}

export interface WebRTCSignalingMessage {
  type: 'offer' | 'answer' | 'candidate';
  roomId: string;
  senderSeatIndex: number;
  targetSeatIndex: number;
  data: unknown;
}

export interface ModerationReport {
  id: string;
  roomId: string;
  matchId?: string;
  reporterPlayerId: string;
  reportedPlayerId: string;
  reportedSeatIndex: number;
  reason: 'abusive_chat' | 'spam' | 'offensive_voice' | 'cheating' | 'other';
  details?: string;
  createdAt: number;
  status: 'pending' | 'actioned' | 'dismissed';
}

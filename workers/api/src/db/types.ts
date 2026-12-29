import type { D1Database, DurableObjectNamespace, R2Bucket } from '@cloudflare/workers-types';
import type { PuzzleRecord, TerminalResultDTO } from '@crickiq/shared';

export interface Env {
  DB?: D1Database;
  STUDIO_ASSETS?: R2Bucket;
  FEED_CLIPS?: R2Bucket;
  FEED_CLIPS_PUBLIC_URL?: string;
  GAME_CARTRIDGES?: R2Bucket;
  GAMEPAD_ROOM?: DurableObjectNamespace;
  ENVIRONMENT?: string;
  APP_DOMAIN?: string;
  WEB_APP_URL?: string;
  ADMIN_KEY?: string;
  ADMIN_TOKEN?: string;
  ADMIN_EMAIL?: string;
  SESSION_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_CLUB_HOST_MONTHLY?: string;
  STRIPE_PRICE_CLUB_HOST_ANNUAL?: string;
  PADDLE_WEBHOOK_SECRET?: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  CUSTOM_LLM_API_KEY?: string;
  JUICEKIT_PRO_KEY?: string;
  JUICEKIT_API_ORIGIN?: string;
}

export interface PlayerRecord {
  id: string;
  nickname: string;
  preferredLanguage: string;
  eloRating: number;
  isAnonymous: boolean;
  googleSub?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  linkedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface PipelineLogRecord {
  id: string;
  trigger_type: 'manual_admin' | 'cron_scheduled' | 'system_bootstrap';
  status: 'success' | 'warning' | 'failed';
  puzzles_added: number;
  verified_coverage_days: number;
  duration_ms: number;
  triggered_by: string;
  details: string;
  created_at: string;
}

export interface ChallengeRecord {
  code: string;
  puzzleId?: string;
  gameId?: string;
  challengeDate?: string | null;
  durationSeconds?: number;
  opponentDurationSeconds?: number | null;
  resultSnapshotJson?: string | null;
  creatorId: string;
  creatorNickname?: string;
  creatorScore: number;
  creatorAttempts: number;
  opponentId?: string | null;
  opponentNickname?: string | null;
  opponentScore?: number | null;
  opponentAttempts?: number | null;
  winnerId?: string | null;
  status: 'waiting' | 'completed' | 'expired';
  createdAt: string;
}

export interface SponsorInfo {
  name: string;
  logoUrl?: string;
  tagline?: string;
  ctaUrl?: string;
}

// In-memory fallback repository for local/testing when D1 is not bound
export class InMemoryStore {
  players: Map<string, PlayerRecord> = new Map();
  attempts: Map<string, Array<{ attemptNumber: number; guess: string; isCorrect: boolean }>> = new Map();
  dailyResults: Map<string, TerminalResultDTO> = new Map();
  streaks: Map<string, { current: number; max: number; played: number; wins: number; lastDate: string | null }> = new Map();
  guessDistribution: Map<string, Record<number, number>> = new Map();
  challenges: Map<string, ChallengeRecord> = new Map();
  weeklyScores: Map<string, {
    playerId: string;
    nickname: string;
    totalScore: number;
    puzzlesSolved: number;
    totalAttempts: number;
    totalTimeSeconds: number;
    lastSolvedAt: string | null;
  }> = new Map();
  pipelineLogs: PipelineLogRecord[] = [];
  puzzles: PuzzleRecord[] = [];
  customPuzzles: Map<string, PuzzleRecord> = new Map();
  analyticsEvents: Array<{
    id: number;
    event_name: string;
    player_id: string;
    session_id?: string;
    puzzle_id?: string;
    payload?: any;
    url?: string;
    user_agent?: string;
    created_at: string;
  }> = [];
  playerAchievements: Map<string, Array<{ id: string; playerId: string; awardId: string; sourceGame: string; earnedAt: string; metadataJson?: string }>> = new Map();
}

export const memoryStore = new InMemoryStore();

/**
 * Returns today's UTC date in YYYY-MM-DD format.
 */
export function getTodayUTCDate(): string {
  const now = new Date();
  return now.toISOString().split('T')[0]!;
}

/**
 * Returns the current ISO Monday-to-Sunday UTC range.
 */
export function getCurrentWeekRange(): { startDate: string; endDate: string; weekNumber: number; year: number } {
  const now = new Date();
  const day = now.getUTCDay(); // 0 is Sun, 1 is Mon...
  const diffToMonday = (day === 0 ? -6 : 1) - day;
  const monday = new Date(now);
  monday.setUTCDate(now.getUTCDate() + diffToMonday);
  monday.setUTCHours(0, 0, 0, 0);

  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  sunday.setUTCHours(23, 59, 59, 999);

  // Simple ISO week number
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((now.getTime() - startOfYear.getTime()) / 86400000) + startOfYear.getUTCDay() + 1) / 7);

  return {
    startDate: monday.toISOString().split('T')[0]!,
    endDate: sunday.toISOString().split('T')[0]!,
    weekNumber,
    year: now.getUTCFullYear()
  };
}


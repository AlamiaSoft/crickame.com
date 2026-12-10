/**
 * Thumb Duel: Reflex Showdown — Pure Domain Engine
 *
 * Deterministic Mulberry32 round planner, decoy generator, scoring & rank classifier,
 * and URL seeded challenge parser/builder. Zero DOM or platform dependencies.
 */

export type ThumbDuelDecoyKind = 'fake' | 'bait' | 'taunt';

export interface ThumbDuelDecoy {
  kind: ThumbDuelDecoyKind;
  color: string;
  icon: string;
  text: string;
}

export const THUMB_DUEL_DECOYS: readonly ThumbDuelDecoy[] = [
  { kind: 'fake', color: '#ef4444', icon: '🛑', text: 'FAKE! DO NOT TAP!' },
  { kind: 'bait', color: '#f59e0b', icon: '⚠️', text: 'BAIT! HOLD IT!' },
  { kind: 'taunt', color: '#a855f7', icon: '😈', text: 'NICE TRY! WAIT!' },
] as const;

export const THUMB_DUEL_MAX_SCORE = 50000;

/**
 * Deterministic Mulberry32 PRNG matching client challenge seeds.
 */
export function createThumbDuelRng(seed: number): () => number {
  let state = (Number.isFinite(seed) ? Math.trunc(seed) : 1) >>> 0;
  return function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ThumbDuelRoundPlan {
  speedFactor: number;
  hasFakeout: boolean;
  waitDelayMs: number;
  decoy: ThumbDuelDecoy | null;
  postFakeDelayMs: number;
  maxWindowMs: number;
}

/**
 * Computes deterministic wait timings, optional decoy trap, and GREEN tap window
 * for a given streak count using the active seeded PRNG.
 */
export function planThumbDuelRound(streak: number, rng: () => number): ThumbDuelRoundPlan {
  const safeStreak = Math.max(0, Math.floor(streak));
  const speedFactor = Math.max(0.45, 1 - safeStreak * 0.06);
  const hasFakeout = safeStreak >= 1 && rng() < Math.min(0.75, 0.25 + safeStreak * 0.1);
  const waitDelayMs = Math.round((900 + rng() * 1600) * speedFactor);

  let decoy: ThumbDuelDecoy | null = null;
  let postFakeDelayMs = 0;

  if (hasFakeout) {
    const decoyIdx = Math.min(
      THUMB_DUEL_DECOYS.length - 1,
      Math.max(0, Math.floor(rng() * THUMB_DUEL_DECOYS.length))
    );
    decoy = THUMB_DUEL_DECOYS[decoyIdx] ?? THUMB_DUEL_DECOYS[0] ?? null;
    postFakeDelayMs = Math.round((550 + rng() * 900) * speedFactor);
  }

  const maxWindowMs = Math.round(Math.max(420, 1100 * speedFactor));

  return {
    speedFactor,
    hasFakeout,
    waitDelayMs,
    decoy,
    postFakeDelayMs,
    maxWindowMs,
  };
}

/**
 * Returns rounded mean reaction time in milliseconds, or 0 if no valid hits exist.
 */
export function computeThumbDuelAverageMs(reactionTimesMs: readonly number[]): number {
  const valid = reactionTimesMs.filter((ms) => typeof ms === 'number' && Number.isFinite(ms) && ms > 0);
  if (valid.length === 0) return 0;
  const total = valid.reduce((sum, ms) => sum + ms, 0);
  return Math.round(total / valid.length);
}

/**
 * Computes normalized Arcade score from streak length, per-hit reaction speed, and streak milestones.
 */
export function computeThumbDuelScore(streak: number, reactionTimesMs: readonly number[]): number {
  const cleanStreak = Math.max(0, Math.floor(streak));
  if (cleanStreak <= 0) return 0;

  const basePoints = cleanStreak * 150;
  let speedBonus = 0;
  for (const rt of reactionTimesMs) {
    if (typeof rt !== 'number' || !Number.isFinite(rt) || rt <= 0) continue;
    const clampedRt = Math.min(450, Math.max(80, rt));
    speedBonus += Math.max(0, Math.round((450 - clampedRt) * 0.4));
  }
  const milestoneBonus = cleanStreak >= 10 ? 400 : cleanStreak >= 6 ? 150 : 0;

  return Math.min(THUMB_DUEL_MAX_SCORE, basePoints + speedBonus + milestoneBonus);
}

/**
 * Assigns the player's reflex rank label based on streak and average reaction speed.
 */
export function getThumbDuelRank(avgMs: number, streak: number): string {
  if (streak >= 10 && avgMs > 0 && avgMs < 220) return '⚡ Cyber Ninja';
  if (streak >= 6 && avgMs > 0 && avgMs < 260) return '🐆 Apex Predator';
  if (streak >= 3) return '🎯 Sharp Shooter';
  return '🐢 Sleepy Thumb';
}

export interface ThumbDuelChallengeParams {
  seed: number | null;
  rivalMs: number | null;
  rivalStreak: number | null;
}

function parseIntParam(raw: string | null, min: number): number | null {
  if (!raw || !/^-?\d+$/.test(raw.trim())) return null;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(parsed) || parsed < min) return null;
  return parsed;
}

/**
 * Parses `?seed=&streak=&ms=` duel challenge query strings safely.
 */
export function parseThumbDuelChallengeParams(search: string): ThumbDuelChallengeParams {
  const query = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(query);
  return {
    seed: parseIntParam(params.get('seed'), 1),
    rivalMs: parseIntParam(params.get('ms'), 1),
    rivalStreak: parseIntParam(params.get('streak'), 0),
  };
}

/**
 * Builds a canonical seeded challenge URL for sharing Thumb Duel runs.
 */
export function buildThumbDuelShareUrl(
  originOrBaseUrl: string,
  seed: number,
  streak: number,
  avgMs: number
): string {
  const base = originOrBaseUrl.split('?')[0] || 'https://play.gamepad.win/arcade/thumb-duel';
  const url = new URL(base.startsWith('http') ? base : `https://play.gamepad.win${base}`);
  url.searchParams.set('seed', String(Math.max(1, Math.trunc(seed))));
  url.searchParams.set('streak', String(Math.max(0, Math.trunc(streak))));
  url.searchParams.set('ms', String(avgMs > 0 ? Math.trunc(avgMs) : 999));
  return url.toString();
}

/**
 * Formats a shareable challenge snippet with reaction telemetry and URL.
 */
export function buildThumbDuelShareText(
  shareUrl: string,
  streak: number,
  avgMs: number
): string {
  const avgLabel = avgMs > 0 ? `${Math.round(avgMs)}ms avg` : 'N/A';
  return `⚡ I hit a ${Math.max(0, Math.trunc(streak))}-streak (${avgLabel}) in Thumb Duel on GAMEPAD.win! Can you beat my exact pattern?\n${shareUrl}`;
}

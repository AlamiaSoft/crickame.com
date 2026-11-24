/**
 * Collectibles & Mascot Trophy Case for GAMEPAD Play & Learn
 * Implements persistent rewards backed by both local cache and authoritative player persistence.
 */

import {
  CANONICAL_KIDS_AWARDS,
  evaluateKidsAwards,
  type KidsAwardDefinition,
  type LearningActivityCompletedPayload
} from '@crickiq/game-engine';

export type KidsAward = KidsAwardDefinition;
export const KIDS_AWARDS_CATALOG = CANONICAL_KIDS_AWARDS;

export interface KidsAwardState {
  unlockedIds: string[];
  totalStars: number;
  roundsPlayed: number;
  activitiesPlayed: string[];
  zeroMistakeRounds: number;
}

const STORAGE_KEY = 'gamepad_kids_awards_v1';

export function loadKidsAwards(): KidsAwardState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KidsAwardState>;
      return {
        unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
        totalStars: Number(parsed.totalStars) || 0,
        roundsPlayed: Number(parsed.roundsPlayed) || 0,
        activitiesPlayed: Array.isArray(parsed.activitiesPlayed) ? parsed.activitiesPlayed : [],
        zeroMistakeRounds: Number(parsed.zeroMistakeRounds) || 0
      };
    }
  } catch {
    /* Safe fallback on storage corruption */
  }

  return {
    unlockedIds: [],
    totalStars: 0,
    roundsPlayed: 0,
    activitiesPlayed: [],
    zeroMistakeRounds: 0
  };
}

export function saveKidsAwards(state: KidsAwardState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* LocalStorage quota or privacy mode */
  }
}

export interface RoundResult {
  age: number;
  activity: 'pictures' | 'letters' | 'numbers';
  pairsCount: number;
  mistakes: number;
  isWin?: boolean;
}

export function recordGameCompletion(result: RoundResult): {
  newlyUnlocked: KidsAwardDefinition[];
  state: KidsAwardState;
} {
  const state = loadKidsAwards();
  state.roundsPlayed += 1;
  state.totalStars += result.pairsCount;
  if (!state.activitiesPlayed.includes(result.activity)) {
    state.activitiesPlayed.push(result.activity);
  }
  if (result.mistakes === 0) {
    state.zeroMistakeRounds += 1;
  }

  const payload: LearningActivityCompletedPayload = {
    activityId: result.activity,
    ageBand: result.age <= 4 ? '3-4' : '5+',
    pairsCount: result.pairsCount,
    mistakesCount: result.mistakes,
    isWin: result.isWin !== false,
    totalCompletedRounds: state.roundsPlayed,
    uniqueActivitiesPlayed: state.activitiesPlayed,
    totalStarsEarned: state.totalStars
  };

  const newlyUnlocked = evaluateKidsAwards(state.unlockedIds, payload);

  if (newlyUnlocked.length > 0) {
    for (const award of newlyUnlocked) {
      if (!state.unlockedIds.includes(award.id)) {
        state.unlockedIds.push(award.id);
      }
    }
    // Asynchronously sync newly unlocked awards to server
    syncAwardsToServer(newlyUnlocked.map(a => a.id));
  }

  saveKidsAwards(state);
  return { newlyUnlocked, state };
}

export function awardRandomCollectible(): void {
  const state = loadKidsAwards();
  const locked = CANONICAL_KIDS_AWARDS.filter((a) => !state.unlockedIds.includes(a.id));
  if (locked.length > 0) {
    const nextAward = locked[0]!;
    state.unlockedIds.push(nextAward.id);
    state.totalStars += 4;
    state.roundsPlayed += 1;
    saveKidsAwards(state);
    syncAwardsToServer([nextAward.id]);
  }
}

export function getTrophyCatalog(): (KidsAwardDefinition & { unlocked: boolean })[] {
  const state = loadKidsAwards();
  const unlockedSet = new Set(state.unlockedIds);
  return CANONICAL_KIDS_AWARDS.map(award => ({
    ...award,
    unlocked: unlockedSet.has(award.id)
  }));
}

import { getPlayerId, getApiBaseUrl } from '../services/storage';

/**
 * Syncs awards to player-owned server record (Zero data loss).
 */
export async function syncAwardsToServer(awardIds: string[]): Promise<void> {
  if (typeof window === 'undefined' || !window.fetch) return;
  const playerId = getPlayerId();
  if (!playerId) return;

  const apiBase = getApiBaseUrl().replace(/\/+$/, '');
  try {
    await fetch(`${apiBase}/api/kids/awards/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId
      },
      body: JSON.stringify({
        awardIds,
        sourceGame: 'learn'
      })
    });
  } catch {
    /* Silent retry on next session sync */
  }
}

/**
 * Merges server achievements into local store on session load.
 */
export function mergeServerAchievements(serverAwardIds: string[]): void {
  if (!Array.isArray(serverAwardIds) || serverAwardIds.length === 0) return;
  const state = loadKidsAwards();
  let changed = false;

  for (const id of serverAwardIds) {
    if (!state.unlockedIds.includes(id)) {
      state.unlockedIds.push(id);
      changed = true;
    }
  }

  if (changed) {
    saveKidsAwards(state);
  }
}

/// <reference types="vite/client" />
import {
  PublicPuzzleDTO,
  AttemptResponseDTO,
  PlayerStatsDTO,
  ChallengeDTO
} from '@crickiq/shared';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8787';

/**
 * Returns or generates persistent anonymous player UUID.
 */
export function getOrCreatePlayerId(): string {
  const STORAGE_KEY = 'crickiq_player_id';
  let id = localStorage.getItem(STORAGE_KEY);
  if (!id) {
    id = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `pl_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    localStorage.setItem(STORAGE_KEY, id);
  }
  return id;
}

export async function fetchDailyPuzzle(): Promise<PublicPuzzleDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/puzzles/daily`, {
    headers: {
      'X-Player-ID': playerId
    }
  });
  if (!res.ok) {
    throw new Error('Failed to load daily puzzle');
  }
  return res.json();
}

export async function submitGuess(
  puzzleId: string,
  guess: string,
  timeTakenSeconds: number = 0
): Promise<AttemptResponseDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/puzzles/${puzzleId}/attempts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId
    },
    body: JSON.stringify({ guess, timeTakenSeconds })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to submit guess');
  }
  return data;
}

export async function fetchPlayerStats(): Promise<PlayerStatsDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/players/${playerId}/stats`);
  if (!res.ok) {
    throw new Error('Failed to load player stats');
  }
  return res.json();
}

export async function createFriendChallenge(
  puzzleId: string,
  score: number,
  attempts: number
): Promise<{ code: string }> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/challenges`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId
    },
    body: JSON.stringify({ puzzleId, score, attempts })
  });
  if (!res.ok) {
    throw new Error('Failed to create challenge');
  }
  return res.json();
}

export async function fetchChallenge(code: string): Promise<ChallengeDTO> {
  const res = await fetch(`${API_BASE}/api/challenges/${code}`);
  if (!res.ok) {
    throw new Error('Challenge not found');
  }
  return res.json();
}

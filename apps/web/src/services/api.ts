/// <reference types="vite/client" />
import {
  PublicPuzzleDTO,
  AttemptResponseDTO,
  PlayerStatsDTO,
  ChallengeDTO
} from '@crickiq/shared';

const API_BASE = import.meta.env.VITE_API_URL
  || (typeof window !== 'undefined' && ((window as any).GAMEPAD_CONFIG?.API_BASE || (window as any).CRICKIQ_CONFIG?.API_BASE))
  || (typeof localStorage !== 'undefined' && (localStorage.getItem('gamepad_api_base') || localStorage.getItem('crickiq_api_base')))
  || (typeof window !== 'undefined' && (window.location.hostname.includes('staging') || window.location.hostname.includes('gamepad-staging')) ? 'https://gamepad-staging-api.amr-shah.workers.dev' : 'https://api.gamepad.win');

export interface ExtendedPuzzleDTO extends PublicPuzzleDTO {
  sponsor?: {
    name: string;
    logoUrl?: string;
    tagline?: string;
    ctaUrl?: string;
  } | null;
}

export interface CricketerSearchResult {
  id: string;
  name: string;
  country: string;
  role: string;
}

export interface WeeklyCompetitionDTO {
  competition: {
    id: string;
    title: string;
    startDate: string;
    endDate: string;
    prizePoolPKR: number;
    prizes: Array<{ rank: number; prizePKR: number; title: string }>;
  };
  leaderboard: Array<{
    playerId: string;
    nickname: string;
    totalScore: number;
    puzzlesSolved: number;
    totalAttempts: number;
    totalTimeSeconds: number;
    rank: number;
    percentile: number;
  }>;
  personal: {
    playerId: string;
    nickname: string;
    totalScore: number;
    puzzlesSolved: number;
    totalAttempts: number;
    totalTimeSeconds: number;
    rank: number;
    percentile: number;
  } | null;
}

export interface DuelsResponseDTO {
  record: {
    wins: number;
    losses: number;
    draws: number;
    totalPlayed: number;
    winRate: number;
  };
  activeDuels: Array<{
    code: string;
    puzzleId: string;
    creatorNickname?: string;
    creatorScore: number;
    creatorAttempts: number;
    createdAt: string;
  }>;
  recentDuels: Array<{
    code: string;
    puzzleId: string;
    creatorNickname?: string;
    opponentNickname?: string;
    creatorScore: number;
    opponentScore?: number | null;
    winnerId?: string | null;
    status: string;
  }>;
}

export interface ExtendedPlayerStatsDTO extends PlayerStatsDTO {
  nickname?: string;
  preferredLanguage?: string;
  eloRating?: number;
  avgBallsPerSolve?: string;
  bestRecord?: string;
}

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

export async function fetchDailyPuzzle(): Promise<ExtendedPuzzleDTO> {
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

export async function searchCricketersApi(query: string, limit: number = 8): Promise<CricketerSearchResult[]> {
  if (!query || query.trim().length === 0) return [];
  const res = await fetch(`${API_BASE}/api/players/search?q=${encodeURIComponent(query)}&limit=${limit}`);
  if (!res.ok) return [];
  const data = await res.json();
  return data.results || [];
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

export async function concedePuzzleApi(
  puzzleId: string,
  timeTakenSeconds: number = 0
): Promise<AttemptResponseDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/puzzles/${puzzleId}/concede`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId
    },
    body: JSON.stringify({ timeTakenSeconds })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to concede puzzle');
  }
  return data;
}

export async function fetchPlayerStats(): Promise<ExtendedPlayerStatsDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/players/${playerId}/stats`);
  if (!res.ok) {
    throw new Error('Failed to load player stats');
  }
  return res.json();
}

export async function updatePlayerProfileApi(
  nickname: string,
  preferredLanguage?: string
): Promise<{ nickname: string; preferredLanguage: string }> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/players/${playerId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ nickname, preferredLanguage })
  });
  if (!res.ok) {
    throw new Error('Failed to update player profile');
  }
  return res.json();
}

export async function fetchWeeklyCompetition(): Promise<WeeklyCompetitionDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/competitions/weekly`, {
    headers: {
      'X-Player-ID': playerId
    }
  });
  if (!res.ok) {
    throw new Error('Failed to load weekly competition');
  }
  return res.json();
}

export async function fetchPlayerDuels(): Promise<DuelsResponseDTO> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/players/${playerId}/duels`);
  if (!res.ok) {
    throw new Error('Failed to load player duels');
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

export async function playChallengeApi(
  code: string,
  score: number,
  attempts: number
): Promise<any> {
  const playerId = getOrCreatePlayerId();
  const res = await fetch(`${API_BASE}/api/challenges/${code}/play`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Player-ID': playerId
    },
    body: JSON.stringify({ score, attempts })
  });
  if (!res.ok) {
    throw new Error('Failed to complete challenge duel');
  }
  return res.json();
}

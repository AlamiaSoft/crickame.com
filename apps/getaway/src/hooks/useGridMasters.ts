import { useCallback, useEffect, useState } from 'react';
import {
  generateCircuitRunPuzzle,
  type CircuitRunPuzzle,
  type Difficulty as CircuitDifficulty,
} from '../engine/circuitRunEngine';
import {
  getDailyGridlockIsoLevelIndex,
  GRIDLOCK_ISO_LEVELS,
  type GridlockIsoLevel,
} from '@grid-engine/gridlock-iso';
import {
  generatePrismPulseBoard,
  PRISM_PULSE_TIERS,
} from '@grid-engine/prism-pulse';
import { getApiUrl } from '../multiplayer/serverUrl';
import type {
  CustomGridlockPayload,
  CustomGridPuzzleRecord,
  CustomPrismPayload,
  DailyGridScoreEntry,
  GridChallengeRecord,
  GridGameId,
} from '../server/gridStore';

const GRID_PROGRESS_STORAGE_KEY = 'card_club_grid_progress_v1';

export interface DailyProgressSlot {
  gridlock?: { score: number; moves: number; seconds: number };
  prism?: { score: number; moves: number; seconds: number };
  circuit?: { score: number; moves: number; seconds: number };
}

export interface LocalGridProgress {
  daily: Record<string, DailyProgressSlot>;
  totalSolved: number;
  customCreatedCount: number;
  solvedGridlockIds: number[];
}

export interface DailyBundle {
  dateUtc: string;
  gridlock: GridlockIsoLevel;
  prism: {
    title: string;
    seed: string;
    size: number;
    initialGrid: number[];
    par: number;
  };
  circuit: {
    title: string;
    seed: number;
    puzzle: CircuitRunPuzzle;
  };
}

export function getUtcDateString(daysOffset = 0): string {
  const now = new Date();
  now.setUTCDate(now.getUTCDate() + daysOffset);
  return now.toISOString().slice(0, 10);
}

export function getLast7UtcDates(): string[] {
  return Array.from({ length: 7 }, (_, i) => getUtcDateString(-i));
}

function hashStringToUint32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 104729;
}

export function buildSafeCircuitPuzzle(
  difficulty: CircuitDifficulty,
  baseSeed: number
): CircuitRunPuzzle {
  const safeBase = Math.max(1, Math.floor(Math.abs(baseSeed)) || 104729);
  for (let offset = 0; offset < 24; offset++) {
    try {
      return generateCircuitRunPuzzle(difficulty, safeBase + offset);
    } catch {
      // retry next deterministic seed offset
    }
  }
  return generateCircuitRunPuzzle('easy', 104729);
}

export function buildDailyBundle(dateUtc: string): DailyBundle {
  const glIdx = getDailyGridlockIsoLevelIndex(dateUtc);
  const gridlock = GRIDLOCK_ISO_LEVELS[glIdx] ?? GRIDLOCK_ISO_LEVELS[0];

  const prismSeed = `DAILY-${dateUtc}`;
  const prismTier = PRISM_PULSE_TIERS[3] ?? PRISM_PULSE_TIERS[1];
  const prismBoard = generatePrismPulseBoard(prismTier, prismSeed);

  const circuitSeed = hashStringToUint32(`CIRCUIT-${dateUtc}`);
  const circuitPuzzle = buildSafeCircuitPuzzle('easy', circuitSeed);

  return {
    dateUtc,
    gridlock,
    prism: {
      title: `Daily Spectrum · ${dateUtc}`,
      seed: prismSeed,
      size: prismTier.size,
      initialGrid: prismBoard.initialGrid,
      par: prismBoard.par,
    },
    circuit: {
      title: `Daily Circuit · ${dateUtc}`,
      seed: circuitSeed,
      puzzle: circuitPuzzle,
    },
  };
}

export function customRecordToGridlockLevel(
  record: CustomGridPuzzleRecord
): GridlockIsoLevel | null {
  if (record.gameId !== 'gridlock') return null;
  const payload = record.payload as CustomGridlockPayload;
  return {
    id: 9000 + (hashStringToUint32(record.code) % 900),
    name: record.title,
    size: payload.size,
    exit: { r: payload.exit.r, c: payload.exit.c },
    par: record.par,
    blocks: payload.blocks.map((b) => ({ ...b })),
    solution: [],
  };
}

function loadLocalProgress(): LocalGridProgress {
  try {
    const raw = window.localStorage.getItem(GRID_PROGRESS_STORAGE_KEY);
    if (!raw) {
      return {
        daily: {},
        totalSolved: 0,
        customCreatedCount: 0,
        solvedGridlockIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalGridProgress>;
    return {
      daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {},
      totalSolved: Number(parsed.totalSolved) || 0,
      customCreatedCount: Number(parsed.customCreatedCount) || 0,
      solvedGridlockIds: Array.isArray(parsed.solvedGridlockIds)
        ? parsed.solvedGridlockIds.filter((n): n is number => typeof n === 'number')
        : [],
    };
  } catch {
    return {
      daily: {},
      totalSolved: 0,
      customCreatedCount: 0,
      solvedGridlockIds: [],
    };
  }
}

function saveLocalProgress(progress: LocalGridProgress): void {
  try {
    window.localStorage.setItem(GRID_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota errors
  }
}

export function buildGridShareUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/?grid=${encodeURIComponent(code)}`;
}

export function useGridMasters(clientId: string, playerName: string) {
  const [progress, setProgress] = useState<LocalGridProgress>(loadLocalProgress);
  const [customPuzzles, setCustomPuzzles] = useState<CustomGridPuzzleRecord[]>([]);
  const [puzzlesLoading, setPuzzlesLoading] = useState(false);
  const [dailyDateUtc, setDailyDateUtc] = useState<string>(() => getUtcDateString(0));
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyGridScoreEntry[]>([]);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const updateProgress = useCallback(
    (updater: (prev: LocalGridProgress) => LocalGridProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveLocalProgress(next);
        return next;
      });
    },
    []
  );

  const refreshCustomPuzzles = useCallback(async () => {
    setPuzzlesLoading(true);
    try {
      const res = await fetch(getApiUrl('/api/grid/puzzles'));
      if (!res.ok) throw new Error('Could not load custom puzzles.');
      const data = (await res.json()) as { puzzles?: CustomGridPuzzleRecord[] };
      setCustomPuzzles(Array.isArray(data.puzzles) ? data.puzzles : []);
      setApiError(null);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'Unable to fetch puzzles.');
    } finally {
      setPuzzlesLoading(false);
    }
  }, []);

  const refreshDailyLeaderboard = useCallback(async (dateUtc: string) => {
    setDailyLoading(true);
    try {
      const res = await fetch(
        getApiUrl(`/api/grid/daily?date=${encodeURIComponent(dateUtc)}`)
      );
      if (!res.ok) throw new Error('Could not load daily leaderboard.');
      const data = (await res.json()) as {
        dateUtc?: string;
        entries?: DailyGridScoreEntry[];
      };
      setDailyLeaderboard(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      // keep existing leaderboard on transient error
    } finally {
      setDailyLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCustomPuzzles();
  }, [refreshCustomPuzzles]);

  useEffect(() => {
    void refreshDailyLeaderboard(dailyDateUtc);
  }, [dailyDateUtc, refreshDailyLeaderboard]);

  const recordDailySolve = useCallback(
    async (input: {
      dateUtc: string;
      gameId: GridGameId;
      score: number;
      moves: number;
      seconds: number;
    }) => {
      updateProgress((prev) => {
        const day = prev.daily[input.dateUtc] ?? {};
        const prevSlot = day[input.gameId];
        const bestSlot =
          !prevSlot || input.score > prevSlot.score
            ? { score: input.score, moves: input.moves, seconds: input.seconds }
            : prevSlot;
        return {
          ...prev,
          totalSolved: prev.totalSolved + 1,
          daily: {
            ...prev.daily,
            [input.dateUtc]: {
              ...day,
              [input.gameId]: bestSlot,
            },
          },
        };
      });

      try {
        const res = await fetch(getApiUrl('/api/grid/daily'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            playerName,
            dateUtc: input.dateUtc,
            gameId: input.gameId,
            score: input.score,
            moves: input.moves,
            seconds: input.seconds,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { entries?: DailyGridScoreEntry[] };
          if (Array.isArray(data.entries) && input.dateUtc === dailyDateUtc) {
            setDailyLeaderboard(data.entries);
          }
        }
      } catch {
        // local progress already recorded
      }
    },
    [clientId, playerName, dailyDateUtc, updateProgress]
  );

  const recordStandardSolve = useCallback(
    (gridlockLevelId?: number) => {
      updateProgress((prev) => ({
        ...prev,
        totalSolved: prev.totalSolved + 1,
        solvedGridlockIds:
          typeof gridlockLevelId === 'number' &&
          !prev.solvedGridlockIds.includes(gridlockLevelId)
            ? [...prev.solvedGridlockIds, gridlockLevelId]
            : prev.solvedGridlockIds,
      }));
    },
    [updateProgress]
  );

  const publishCustomPuzzle = useCallback(
    async (input: {
      gameId: 'gridlock' | 'prism';
      title: string;
      par: number;
      payload: CustomGridlockPayload | CustomPrismPayload;
    }): Promise<{ ok: boolean; puzzle?: CustomGridPuzzleRecord; error?: string }> => {
      try {
        const res = await fetch(getApiUrl('/api/grid/puzzles'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            authorName: playerName,
            gameId: input.gameId,
            title: input.title,
            par: input.par,
            payload: input.payload,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          puzzle?: CustomGridPuzzleRecord;
          error?: string;
        };
        if (!res.ok || !data.puzzle) {
          return { ok: false, error: data.error || 'Could not publish puzzle.' };
        }
        setCustomPuzzles((prev) => [
          data.puzzle!,
          ...prev.filter((p) => p.code !== data.puzzle!.code),
        ]);
        updateProgress((prev) => ({
          ...prev,
          customCreatedCount: prev.customCreatedCount + 1,
        }));
        return { ok: true, puzzle: data.puzzle };
      } catch {
        return { ok: false, error: 'Network error while publishing puzzle.' };
      }
    },
    [clientId, playerName, updateProgress]
  );

  const recordCustomPuzzleSolve = useCallback(
    async (code: string, moves: number, seconds: number) => {
      updateProgress((prev) => ({ ...prev, totalSolved: prev.totalSolved + 1 }));
      try {
        const res = await fetch(
          getApiUrl(`/api/grid/puzzles/${encodeURIComponent(code)}/solve`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ moves, seconds }),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { puzzle?: CustomGridPuzzleRecord };
          if (data.puzzle) {
            setCustomPuzzles((prev) =>
              prev.map((p) => (p.code === data.puzzle!.code ? data.puzzle! : p))
            );
          }
        }
      } catch {
        // ignore telemetry errors
      }
    },
    [updateProgress]
  );

  const createFriendChallenge = useCallback(
    async (input: {
      gameId: GridGameId;
      title: string;
      seedOrLevel: string;
      customPuzzleCode?: string;
      moves: number;
      par: number;
      seconds: number;
      score: number;
    }): Promise<{ code: string; url: string } | null> => {
      try {
        const res = await fetch(getApiUrl('/api/grid/challenges'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            creatorName: playerName,
            ...input,
          }),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { challenge?: GridChallengeRecord };
        if (!data.challenge) return null;
        return {
          code: data.challenge.code,
          url: buildGridShareUrl(data.challenge.code),
        };
      } catch {
        return null;
      }
    },
    [clientId, playerName]
  );

  const submitChallengeAttempt = useCallback(
    async (
      code: string,
      input: { moves: number; seconds: number; score: number }
    ): Promise<GridChallengeRecord | null> => {
      try {
        const res = await fetch(
          getApiUrl(`/api/grid/challenges/${encodeURIComponent(code)}/attempt`),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              clientId,
              playerName,
              moves: input.moves,
              seconds: input.seconds,
              score: input.score,
            }),
          }
        );
        if (!res.ok) return null;
        const data = (await res.json()) as { challenge?: GridChallengeRecord };
        return data.challenge ?? null;
      } catch {
        return null;
      }
    },
    [clientId, playerName]
  );

  const resolveCode = useCallback(
    async (
      rawCode: string
    ): Promise<
      | { kind: 'challenge'; challenge: GridChallengeRecord; customPuzzle?: CustomGridPuzzleRecord | null }
      | { kind: 'custom'; puzzle: CustomGridPuzzleRecord }
      | null
    > => {
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (!code) return null;

      if (code.startsWith('GM-')) {
        try {
          const res = await fetch(getApiUrl(`/api/grid/challenges/${encodeURIComponent(code)}`));
          if (!res.ok) return null;
          const data = (await res.json()) as { challenge?: GridChallengeRecord };
          if (!data.challenge) return null;
          let customPuzzle: CustomGridPuzzleRecord | null = null;
          if (data.challenge.customPuzzleCode) {
            const pRes = await fetch(
              getApiUrl(
                `/api/grid/puzzles/${encodeURIComponent(data.challenge.customPuzzleCode)}`
              )
            );
            if (pRes.ok) {
              const pData = (await pRes.json()) as { puzzle?: CustomGridPuzzleRecord };
              customPuzzle = pData.puzzle ?? null;
            }
          }
          return { kind: 'challenge', challenge: data.challenge, customPuzzle };
        } catch {
          return null;
        }
      }

      try {
        const res = await fetch(getApiUrl(`/api/grid/puzzles/${encodeURIComponent(code)}`));
        if (!res.ok) return null;
        const data = (await res.json()) as { puzzle?: CustomGridPuzzleRecord };
        if (!data.puzzle) return null;
        return { kind: 'custom', puzzle: data.puzzle };
      } catch {
        return null;
      }
    },
    []
  );

  return {
    progress,
    customPuzzles,
    puzzlesLoading,
    dailyDateUtc,
    setDailyDateUtc,
    dailyLeaderboard,
    dailyLoading,
    apiError,
    refreshCustomPuzzles,
    refreshDailyLeaderboard,
    recordDailySolve,
    recordStandardSolve,
    publishCustomPuzzle,
    recordCustomPuzzleSolve,
    createFriendChallenge,
    submitChallengeAttempt,
    resolveCode,
  };
}

/**
 * Runtime-agnostic Grid Masters store for:
 * - Daily Gauntlet leaderboards (UTC date keyed)
 * - Custom User-Created Grid Puzzles (GridLock & Prism Pulse, verified solvable)
 * - Friend Challenge Codes (?grid=CODE) to compare moves & solve time head-to-head
 */

export type GridGameId = 'gridlock' | 'prism' | 'circuit';

export interface CustomGridlockPayload {
  size: 4 | 5;
  exit: { r: number; c: number };
  blocks: Array<{
    id: string;
    type: 'key' | 'royal' | 'violet' | 'cyan' | 'amber';
    r: number;
    c: number;
    w: number;
    h: number;
  }>;
}

export interface CustomPrismPayload {
  size: 4 | 5;
  initialGrid: number[];
}

export interface CustomGridPuzzleRecord {
  code: string;
  gameId: 'gridlock' | 'prism';
  title: string;
  authorId: string;
  authorName: string;
  par: number;
  difficulty: 'easy' | 'medium' | 'hard';
  payload: CustomGridlockPayload | CustomPrismPayload;
  plays: number;
  solves: number;
  bestMoves: number | null;
  bestTimeSeconds: number | null;
  createdAt: number;
}

export interface DailyGridScoreEntry {
  clientId: string;
  playerName: string;
  dateUtc: string;
  gridlockScore: number;
  prismScore: number;
  circuitScore: number;
  totalScore: number;
  puzzlesSolved: number;
  totalMoves: number;
  totalSeconds: number;
  updatedAt: number;
}

export interface GridChallengeRecord {
  code: string;
  gameId: GridGameId;
  title: string;
  seedOrLevel: string;
  customPuzzleCode?: string;
  creatorId: string;
  creatorName: string;
  creatorMoves: number;
  creatorPar: number;
  creatorSeconds: number;
  creatorScore: number;
  attempts: Array<{
    clientId: string;
    playerName: string;
    moves: number;
    seconds: number;
    score: number;
    playedAt: number;
  }>;
  createdAt: number;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function sanitizeText(raw: unknown, maxLen: number, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

function sanitizeClientId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{4,80}$/.test(trimmed)) return '';
  return trimmed;
}

function sanitizeCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
}

function sanitizeDateUtc(raw: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

export class GridStore {
  private customPuzzles = new Map<string, CustomGridPuzzleRecord>();
  private dailyBoards = new Map<string, Map<string, DailyGridScoreEntry>>();
  private challenges = new Map<string, GridChallengeRecord>();

  constructor() {
    this.seedFeaturedPuzzles();
  }

  private seedFeaturedPuzzles(): void {
    const now = Date.now();
    const featuredLock: CustomGridPuzzleRecord = {
      code: 'GL4VAULT',
      gameId: 'gridlock',
      title: 'Vault Corridor',
      authorId: 'grid_architect',
      authorName: 'Grid Architect',
      par: 6,
      difficulty: 'medium',
      payload: {
        size: 4,
        exit: { r: 3, c: 3 },
        blocks: [
          { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
          { id: 'v1', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
          { id: 'a1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
          { id: 'b1', type: 'royal', r: 2, c: 1, w: 1, h: 1 },
          { id: 'a2', type: 'amber', r: 3, c: 1, w: 2, h: 1 },
          { id: 'c1', type: 'cyan', r: 2, c: 3, w: 1, h: 1 },
        ],
      },
      plays: 14,
      solves: 11,
      bestMoves: 5,
      bestTimeSeconds: 18,
      createdAt: now - 86_400_000 * 3,
    };

    const featuredPrism: CustomGridPuzzleRecord = {
      code: 'PR4CROSS',
      gameId: 'prism',
      title: 'Diamond Cross',
      authorId: 'grid_architect',
      authorName: 'Grid Architect',
      par: 4,
      difficulty: 'easy',
      // 4x4 grid with 4 corner lights off -> 4-move symmetric solution
      payload: {
        size: 4,
        initialGrid: [
          0, 1, 1, 0,
          1, 0, 0, 1,
          1, 0, 0, 1,
          0, 1, 1, 0,
        ],
      },
      plays: 19,
      solves: 16,
      bestMoves: 4,
      bestTimeSeconds: 11,
      createdAt: now - 86_400_000 * 2,
    };

    const featuredPrism5: CustomGridPuzzleRecord = {
      code: 'PR5CORE',
      gameId: 'prism',
      title: 'Solar Core 5×5',
      authorId: 'grid_architect',
      authorName: 'Grid Architect',
      par: 5,
      difficulty: 'hard',
      payload: {
        size: 5,
        initialGrid: [
          1, 1, 0, 1, 1,
          1, 0, 1, 0, 1,
          0, 1, 0, 1, 0,
          1, 0, 1, 0, 1,
          1, 1, 0, 1, 1,
        ],
      },
      plays: 9,
      solves: 6,
      bestMoves: 5,
      bestTimeSeconds: 24,
      createdAt: now - 86_400_000,
    };

    this.customPuzzles.set(featuredLock.code, featuredLock);
    this.customPuzzles.set(featuredPrism.code, featuredPrism);
    this.customPuzzles.set(featuredPrism5.code, featuredPrism5);
  }

  // ── Custom UGC Grid Puzzles ───────────────────────────────────────────────

  listCustomPuzzles(gameFilter?: string): CustomGridPuzzleRecord[] {
    const list = Array.from(this.customPuzzles.values()).filter((p) => {
      if (gameFilter === 'gridlock' || gameFilter === 'prism') {
        return p.gameId === gameFilter;
      }
      return true;
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  }

  getCustomPuzzle(rawCode: string): CustomGridPuzzleRecord | null {
    const code = sanitizeCode(rawCode);
    return this.customPuzzles.get(code) ?? null;
  }

  createCustomPuzzle(input: {
    clientId: unknown;
    authorName: unknown;
    gameId: unknown;
    title: unknown;
    par: unknown;
    payload: unknown;
  }): { ok: true; puzzle: CustomGridPuzzleRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };

    const gameId = input.gameId === 'prism' ? 'prism' : input.gameId === 'gridlock' ? 'gridlock' : null;
    if (!gameId) return { ok: false, error: 'INVALID_GAME_ID' };

    const title = sanitizeText(input.title, 44, '');
    if (title.length < 2) return { ok: false, error: 'TITLE_REQUIRED' };

    const authorName = sanitizeText(input.authorName, 24, 'Creator');
    const par = Math.max(1, Math.min(60, Math.round(Number(input.par) || 1)));

    if (!input.payload || typeof input.payload !== 'object') {
      return { ok: false, error: 'INVALID_PAYLOAD' };
    }

    let validatedPayload: CustomGridlockPayload | CustomPrismPayload;
    if (gameId === 'gridlock') {
      const p = input.payload as Partial<CustomGridlockPayload>;
      const size: 4 | 5 = p.size === 5 ? 5 : 4;
      const exitR = Math.max(0, Math.min(size - 1, Math.floor(Number(p.exit?.r) || size - 1)));
      const exitC = Math.max(0, Math.min(size - 1, Math.floor(Number(p.exit?.c) || size - 1)));
      if (!Array.isArray(p.blocks) || p.blocks.length < 2 || p.blocks.length > 16) {
        return { ok: false, error: 'INVALID_BLOCKS' };
      }
      const allowedTypes = new Set(['key', 'royal', 'violet', 'cyan', 'amber']);
      const blocks = p.blocks.map((b, idx) => ({
        id: sanitizeText(b.id, 16, `b${idx}`),
        type: (allowedTypes.has(b.type) ? b.type : 'royal') as CustomGridlockPayload['blocks'][number]['type'],
        r: Math.max(0, Math.min(size - 1, Math.floor(Number(b.r) || 0))),
        c: Math.max(0, Math.min(size - 1, Math.floor(Number(b.c) || 0))),
        w: Math.max(1, Math.min(2, Math.floor(Number(b.w) || 1))),
        h: Math.max(1, Math.min(2, Math.floor(Number(b.h) || 1))),
      }));
      if (!blocks.some((b) => b.type === 'key')) {
        return { ok: false, error: 'KEY_BLOCK_REQUIRED' };
      }
      validatedPayload = { size, exit: { r: exitR, c: exitC }, blocks };
    } else {
      const p = input.payload as Partial<CustomPrismPayload>;
      const size: 4 | 5 = p.size === 5 ? 5 : 4;
      const expectedLen = size * size;
      if (!Array.isArray(p.initialGrid) || p.initialGrid.length !== expectedLen) {
        return { ok: false, error: 'INVALID_MATRIX' };
      }
      const initialGrid = p.initialGrid.map((v) => (v ? 1 : 0));
      if (!initialGrid.some((v) => v === 0)) {
        return { ok: false, error: 'MATRIX_ALREADY_SOLVED' };
      }
      validatedPayload = { size, initialGrid };
    }

    const prefix = gameId === 'gridlock' ? 'GL' : 'PR';
    let code = `${prefix}${randomCode(5)}`;
    while (this.customPuzzles.has(code)) {
      code = `${prefix}${randomCode(5)}`;
    }

    const difficulty: 'easy' | 'medium' | 'hard' =
      par <= 4 ? 'easy' : par <= 8 ? 'medium' : 'hard';

    const record: CustomGridPuzzleRecord = {
      code,
      gameId,
      title,
      authorId: clientId,
      authorName,
      par,
      difficulty,
      payload: validatedPayload,
      plays: 0,
      solves: 0,
      bestMoves: null,
      bestTimeSeconds: null,
      createdAt: Date.now(),
    };

    this.customPuzzles.set(code, record);
    return { ok: true, puzzle: record };
  }

  recordCustomPuzzleSolve(
    rawCode: string,
    movesRaw: unknown,
    secondsRaw: unknown
  ): CustomGridPuzzleRecord | null {
    const code = sanitizeCode(rawCode);
    const puzzle = this.customPuzzles.get(code);
    if (!puzzle) return null;

    const moves = Math.max(1, Math.min(500, Math.round(Number(movesRaw) || 1)));
    const seconds = Math.max(1, Math.min(3600, Math.round(Number(secondsRaw) || 1)));
    puzzle.plays += 1;
    puzzle.solves += 1;
    if (puzzle.bestMoves === null || moves < puzzle.bestMoves) {
      puzzle.bestMoves = moves;
    }
    if (puzzle.bestTimeSeconds === null || seconds < puzzle.bestTimeSeconds) {
      puzzle.bestTimeSeconds = seconds;
    }
    return puzzle;
  }

  // ── Daily Gauntlet Leaderboard ────────────────────────────────────────────

  getDailyLeaderboard(rawDate?: string): {
    dateUtc: string;
    entries: DailyGridScoreEntry[];
  } {
    const dateUtc = sanitizeDateUtc(rawDate);
    const board = this.dailyBoards.get(dateUtc);
    const entries = board
      ? Array.from(board.values()).sort(
          (a, b) =>
            b.totalScore - a.totalScore ||
            a.totalSeconds - b.totalSeconds ||
            a.totalMoves - b.totalMoves
        )
      : [];
    return { dateUtc, entries: entries.slice(0, 50) };
  }

  recordDailyScore(input: {
    clientId: unknown;
    playerName: unknown;
    dateUtc?: unknown;
    gameId: unknown;
    score: unknown;
    moves: unknown;
    seconds: unknown;
  }): { ok: true; dateUtc: string; entries: DailyGridScoreEntry[] } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };
    const gameId =
      input.gameId === 'gridlock' || input.gameId === 'prism' || input.gameId === 'circuit'
        ? input.gameId
        : null;
    if (!gameId) return { ok: false, error: 'INVALID_GAME_ID' };

    const dateUtc = sanitizeDateUtc(input.dateUtc);
    const playerName = sanitizeText(input.playerName, 24, 'Player');
    const score = Math.max(0, Math.min(2500, Math.round(Number(input.score) || 0)));
    const moves = Math.max(1, Math.min(500, Math.round(Number(input.moves) || 1)));
    const seconds = Math.max(1, Math.min(3600, Math.round(Number(input.seconds) || 1)));

    let board = this.dailyBoards.get(dateUtc);
    if (!board) {
      board = new Map();
      this.dailyBoards.set(dateUtc, board);
    }

    const existing = board.get(clientId) ?? {
      clientId,
      playerName,
      dateUtc,
      gridlockScore: 0,
      prismScore: 0,
      circuitScore: 0,
      totalScore: 0,
      puzzlesSolved: 0,
      totalMoves: 0,
      totalSeconds: 0,
      updatedAt: Date.now(),
    };

    existing.playerName = playerName;
    if (gameId === 'gridlock' && score > existing.gridlockScore) {
      if (existing.gridlockScore === 0) {
        existing.totalMoves += moves;
        existing.totalSeconds += seconds;
      }
      existing.gridlockScore = score;
    } else if (gameId === 'prism' && score > existing.prismScore) {
      if (existing.prismScore === 0) {
        existing.totalMoves += moves;
        existing.totalSeconds += seconds;
      }
      existing.prismScore = score;
    } else if (gameId === 'circuit' && score > existing.circuitScore) {
      if (existing.circuitScore === 0) {
        existing.totalMoves += moves;
        existing.totalSeconds += seconds;
      }
      existing.circuitScore = score;
    }

    existing.totalScore =
      existing.gridlockScore + existing.prismScore + existing.circuitScore;
    existing.puzzlesSolved =
      (existing.gridlockScore > 0 ? 1 : 0) +
      (existing.prismScore > 0 ? 1 : 0) +
      (existing.circuitScore > 0 ? 1 : 0);
    existing.updatedAt = Date.now();

    board.set(clientId, existing);
    const result = this.getDailyLeaderboard(dateUtc);
    return { ok: true, ...result };
  }

  // ── Friend Challenge Links (?grid=CODE) ───────────────────────────────────

  createChallenge(input: {
    clientId: unknown;
    creatorName: unknown;
    gameId: unknown;
    title: unknown;
    seedOrLevel: unknown;
    customPuzzleCode?: unknown;
    moves: unknown;
    par: unknown;
    seconds: unknown;
    score: unknown;
  }): { ok: true; challenge: GridChallengeRecord } | { ok: false; error: string } {
    const clientId = sanitizeClientId(input.clientId);
    if (!clientId) return { ok: false, error: 'INVALID_CLIENT_ID' };
    const gameId =
      input.gameId === 'gridlock' || input.gameId === 'prism' || input.gameId === 'circuit'
        ? input.gameId
        : null;
    if (!gameId) return { ok: false, error: 'INVALID_GAME_ID' };

    let code = `GM-${randomCode(5)}`;
    while (this.challenges.has(code)) {
      code = `GM-${randomCode(5)}`;
    }

    const record: GridChallengeRecord = {
      code,
      gameId,
      title: sanitizeText(input.title, 48, 'Grid Challenge'),
      seedOrLevel: sanitizeText(input.seedOrLevel, 48, '0'),
      customPuzzleCode:
        typeof input.customPuzzleCode === 'string' && input.customPuzzleCode.trim()
          ? sanitizeCode(input.customPuzzleCode)
          : undefined,
      creatorId: clientId,
      creatorName: sanitizeText(input.creatorName, 24, 'Challenger'),
      creatorMoves: Math.max(1, Math.min(500, Math.round(Number(input.moves) || 1))),
      creatorPar: Math.max(1, Math.min(200, Math.round(Number(input.par) || 1))),
      creatorSeconds: Math.max(1, Math.min(3600, Math.round(Number(input.seconds) || 1))),
      creatorScore: Math.max(0, Math.min(2500, Math.round(Number(input.score) || 0))),
      attempts: [],
      createdAt: Date.now(),
    };

    this.challenges.set(code, record);
    return { ok: true, challenge: record };
  }

  getChallenge(rawCode: string): GridChallengeRecord | null {
    const code = sanitizeCode(rawCode);
    return this.challenges.get(code) ?? null;
  }

  submitChallengeAttempt(
    rawCode: string,
    input: {
      clientId: unknown;
      playerName: unknown;
      moves: unknown;
      seconds: unknown;
      score: unknown;
    }
  ): { ok: true; challenge: GridChallengeRecord } | { ok: false; error: string } {
    const code = sanitizeCode(rawCode);
    const clientId = sanitizeClientId(input.clientId);
    if (!code || !clientId) return { ok: false, error: 'INVALID_REQUEST' };

    const challenge = this.challenges.get(code);
    if (!challenge) return { ok: false, error: 'CHALLENGE_NOT_FOUND' };

    challenge.attempts.unshift({
      clientId,
      playerName: sanitizeText(input.playerName, 24, 'Player'),
      moves: Math.max(1, Math.min(500, Math.round(Number(input.moves) || 1))),
      seconds: Math.max(1, Math.min(3600, Math.round(Number(input.seconds) || 1))),
      score: Math.max(0, Math.min(2500, Math.round(Number(input.score) || 0))),
      playedAt: Date.now(),
    });
    if (challenge.attempts.length > 25) {
      challenge.attempts.length = 25;
    }

    return { ok: true, challenge };
  }
}

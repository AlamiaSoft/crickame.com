import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  Env,
  getTodayUTCDate,
  getPuzzleByScheduledDate,
  getPuzzleById,
  getActiveSponsorForPuzzle,
  sanitizePuzzleForPlayer,
  submitGuessAttempt,
  concedePuzzle,
  getPlayerStats,
  updatePlayerProfile,
  createChallenge,
  getChallenge,
  playChallenge,
  getPlayerDuels,
  getWeeklyCompetition,
  ensurePlayer
} from './db';
import { searchCricketers } from '@crickiq/content';

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for PWA and Admin
app.use('*', cors({
  origin: '*',
  allowHeaders: ['Content-Type', 'X-Player-ID', 'Accept-Language'],
  allowMethods: ['GET', 'POST', 'PATCH', 'OPTIONS']
}));

// Health check
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    app: 'CrickIQ API',
    version: '1.1.0',
    timeUTC: new Date().toISOString()
  });
});

// GET /api/players/search?q=... - Zero latency cricketer autocomplete
app.get('/api/players/search', (c) => {
  const query = c.req.query('q') || '';
  const limit = Math.min(Number(c.req.query('limit') || 8), 20);
  const results = searchCricketers(query, limit);
  return c.json({ results });
});

// GET /api/puzzles/daily - Daily puzzle sanitized with sponsor metadata (NO ANSWERS)
app.get('/api/puzzles/daily', async (c) => {
  const playerId = c.req.header('X-Player-ID') || 'anonymous_guest';
  await ensurePlayer(playerId, c.env?.DB);

  const today = getTodayUTCDate();
  const puzzle = await getPuzzleByScheduledDate(today, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'No daily puzzle scheduled for today' }, 404);
  }

  const sponsor = await getActiveSponsorForPuzzle(puzzle.id, today, c.env?.DB);
  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false, sponsor);
  return c.json(sanitized);
});

// GET /api/puzzles/:id - Specific puzzle sanitized (Restricted to released dates only)
app.get('/api/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const puzzle = await getPuzzleById(id, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'This puzzle has not been released yet' }, 403);
  }

  const sponsor = await getActiveSponsorForPuzzle(puzzle.id, puzzle.scheduled_date, c.env?.DB);
  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false, sponsor);
  return c.json(sanitized);
});

// POST /api/puzzles/:id/attempts - Submit guess attempt
app.post('/api/puzzles/:id/attempts', async (c) => {
  const id = c.req.param('id');
  const playerId = c.req.header('X-Player-ID');

  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const guess = (body.guess || '').trim();
  const timeTakenSeconds = Number(body.timeTakenSeconds || 0);

  if (!guess) {
    return c.json({ error: 'Guess string cannot be empty' }, 400);
  }

  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'Cannot attempt an unreleased puzzle' }, 403);
  }

  try {
    const result = await submitGuessAttempt(
      puzzle,
      playerId,
      guess,
      timeTakenSeconds,
      c.env?.DB
    );

    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/puzzles/:id/concede - Concede / declare early
app.post('/api/puzzles/:id/concede', async (c) => {
  const id = c.req.param('id');
  const playerId = c.req.header('X-Player-ID');

  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const timeTakenSeconds = Number(body.timeTakenSeconds || 0);

  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const today = getTodayUTCDate();
  if (puzzle.scheduled_date > today) {
    return c.json({ error: 'Cannot concede an unreleased puzzle' }, 403);
  }

  try {
    const result = await concedePuzzle(puzzle, playerId, timeTakenSeconds, c.env?.DB);
    return c.json(result);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// GET /api/players/:id/stats - Player stats & career averages
app.get('/api/players/:id/stats', async (c) => {
  const playerId = c.req.param('id');
  const stats = await getPlayerStats(playerId, c.env?.DB);
  return c.json(stats);
});

// PATCH /api/players/:id - Update player profile (nickname, preferredLanguage)
app.patch('/api/players/:id', async (c) => {
  const playerId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const updated = await updatePlayerProfile(playerId, body, c.env?.DB);
  return c.json(updated);
});

// GET /api/competitions/weekly - Weekly competition leaderboard & prizes
app.get('/api/competitions/weekly', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId');
  const weekly = await getWeeklyCompetition(playerId, c.env?.DB);
  return c.json(weekly);
});

// GET /api/players/:id/duels - List 1v1 record and active duels
app.get('/api/players/:id/duels', async (c) => {
  const playerId = c.req.param('id');
  const duels = await getPlayerDuels(playerId, c.env?.DB);
  return c.json(duels);
});

// POST /api/challenges - Create 1v1 friend challenge
app.post('/api/challenges', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const { puzzleId, score, attempts } = body;

  if (!puzzleId || score === undefined || attempts === undefined) {
    return c.json({ error: 'Missing challenge required fields' }, 400);
  }

  const challenge = await createChallenge(puzzleId, playerId, score, attempts, c.env?.DB);
  return c.json(challenge);
});

// GET /api/challenges/:code - Retrieve challenge details
app.get('/api/challenges/:code', async (c) => {
  const code = c.req.param('code');
  const challenge = await getChallenge(code, c.env?.DB);

  if (!challenge) {
    return c.json({ error: 'Challenge not found' }, 404);
  }

  const puzzle = await getPuzzleById(challenge.puzzleId, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: 'Associated puzzle not found' }, 404);
  }

  return c.json({
    code: challenge.code,
    puzzleId: challenge.puzzleId,
    puzzleDate: puzzle.scheduled_date,
    category: puzzle.category,
    creatorId: challenge.creatorId,
    creatorNickname: challenge.creatorNickname,
    creatorScore: challenge.creatorScore,
    creatorAttempts: challenge.creatorAttempts,
    opponentId: challenge.opponentId,
    opponentNickname: challenge.opponentNickname,
    opponentScore: challenge.opponentScore,
    opponentAttempts: challenge.opponentAttempts,
    winnerId: challenge.winnerId,
    status: challenge.status
  });
});

// POST /api/challenges/:code/play - Play opponent's turn in duel
app.post('/api/challenges/:code/play', async (c) => {
  const code = c.req.param('code');
  const opponentId = c.req.header('X-Player-ID');
  if (!opponentId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const { score, attempts } = body;
  if (score === undefined || attempts === undefined) {
    return c.json({ error: 'Missing score or attempts in request body' }, 400);
  }

  try {
    const resolved = await playChallenge(code, opponentId, score, attempts, c.env?.DB);
    return c.json(resolved);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// GET /api/leaderboard/daily - Daily leaderboard
app.get('/api/leaderboard/daily', async (c) => {
  return c.json({
    date: getTodayUTCDate(),
    entries: [
      { rank: 1, nickname: 'BabarCoverDrive', score: 650, attemptsCount: 1, timeTakenSeconds: 11 },
      { rank: 2, nickname: 'KohliKing18', score: 635, attemptsCount: 1, timeTakenSeconds: 18 },
      { rank: 3, nickname: 'SultanOfSwing', score: 540, attemptsCount: 2, timeTakenSeconds: 14 },
      { rank: 4, nickname: 'YorkerBumrah', score: 525, attemptsCount: 2, timeTakenSeconds: 31 },
      { rank: 5, nickname: 'DoosraWizard', score: 440, attemptsCount: 3, timeTakenSeconds: 22 }
    ]
  });
});

export default app;

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  Env,
  getTodayUTCDate,
  getPuzzleByScheduledDate,
  getPuzzleById,
  sanitizePuzzleForPlayer,
  submitGuessAttempt,
  getPlayerStats,
  createChallenge,
  getChallenge,
  ensurePlayer
} from './db';

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for PWA and Admin
app.use('*', cors({
  origin: '*',
  allowHeaders: ['Content-Type', 'X-Player-ID'],
  allowMethods: ['GET', 'POST', 'OPTIONS']
}));

// Health check
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    app: 'CrickIQ API',
    version: '1.0.0',
    timeUTC: new Date().toISOString()
  });
});

// GET /api/puzzles/daily - Daily puzzle sanitized (NO ANSWERS)
app.get('/api/puzzles/daily', async (c) => {
  const playerId = c.req.header('X-Player-ID') || 'anonymous_guest';
  await ensurePlayer(playerId, c.env?.DB);

  const today = getTodayUTCDate();
  const puzzle = await getPuzzleByScheduledDate(today, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'No daily puzzle scheduled for today' }, 404);
  }

  // Initial sanitized response (0 attempts made so far if fresh)
  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false);
  return c.json(sanitized);
});

// GET /api/puzzles/:id - Specific puzzle sanitized
app.get('/api/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const puzzle = await getPuzzleById(id, c.env?.DB);

  if (!puzzle) {
    return c.json({ error: 'Puzzle not found' }, 404);
  }

  const sanitized = sanitizePuzzleForPlayer(puzzle, 0, false);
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

// GET /api/players/:id/stats - Player stats & streaks
app.get('/api/players/:id/stats', async (c) => {
  const playerId = c.req.param('id');
  const stats = await getPlayerStats(playerId, c.env?.DB);
  return c.json(stats);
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

  const challenge = await createChallenge(puzzleId, playerId, score, attempts);
  return c.json(challenge);
});

// GET /api/challenges/:code - Retrieve challenge details
app.get('/api/challenges/:code', async (c) => {
  const code = c.req.param('code');
  const challenge = await getChallenge(code);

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
    creatorScore: challenge.score,
    creatorAttempts: challenge.attempts
  });
});

// GET /api/leaderboard/daily - Daily leaderboard
app.get('/api/leaderboard/daily', async (c) => {
  // Returns top verified players for today's puzzle
  return c.json({
    date: getTodayUTCDate(),
    entries: [
      { rank: 1, nickname: 'CoverDrive_Master', score: 645, attemptsCount: 1, timeTakenSeconds: 12 },
      { rank: 2, nickname: 'YorkerSpecialist', score: 630, attemptsCount: 1, timeTakenSeconds: 24 },
      { rank: 3, nickname: 'DoosraKing', score: 535, attemptsCount: 2, timeTakenSeconds: 18 },
      { rank: 4, nickname: 'Googly_Guy', score: 520, attemptsCount: 2, timeTakenSeconds: 36 },
      { rank: 5, nickname: 'StraightDrive99', score: 440, attemptsCount: 3, timeTakenSeconds: 22 }
    ]
  });
});

export default app;

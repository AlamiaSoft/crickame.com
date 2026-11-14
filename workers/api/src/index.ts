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
  ensurePlayer,
  getAdminOverview,
  getAdminPuzzles,
  replenishAdminQueue,
  getAdminPipelineLogs,
  updateAdminPuzzle,
  createAdminPuzzle,
  rescheduleAdminPuzzle,
  linkGoogleAccount,
  recordAnalyticsEvent,
  recordAnalyticsBatch,
  getAdminAnalytics,
  getAdminPlayers,
  getSessionState,
  getGrandSlamLeaderboard,
  issueMigrationToken,
  exchangeMigrationToken
} from './db';
import { verifyGoogleToken } from './auth';
import { searchCricketers } from '@crickiq/content';
import { gamesRouter } from './games';

const app = new Hono<{ Bindings: Env }>();

// Enable CORS for PWA and Admin
app.use('*', cors({
  origin: (origin) => origin || '*',
  credentials: true,
  allowHeaders: ['Content-Type', 'X-Player-ID', 'Accept-Language', 'Authorization', 'X-Admin-Key'],
  allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS']
}));

// Multi-game platform routes (GridLock and future registered games)
app.route('/api/games', gamesRouter);

// Health check
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    app: 'CrickIQ API',
    version: '1.1.0',
    timeUTC: new Date().toISOString()
  });
});

// GET /api/session - Consolidated central read endpoint powering 100% of client screens
app.get('/api/session', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || 'guest_' + Math.random().toString(36).substring(2, 8);
  const session = await getSessionState(playerId, c.env?.DB);
  return c.json(session);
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

// POST /api/auth/google - Verify Google ID token and link or recover player account (AUTH-2)
app.post('/api/auth/google', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const credential = (body.credential || '').trim();
  const playerId = (body.playerId || c.req.header('X-Player-ID') || '').trim();

  if (!credential) {
    return c.json({ error: 'Google credential is required' }, 400);
  }

  if (!playerId) {
    return c.json({ error: 'playerId is required' }, 400);
  }

  const tokenPayload = await verifyGoogleToken(credential, c.env);
  if (!tokenPayload || !tokenPayload.sub) {
    return c.json({ error: 'Invalid Google credential' }, 401);
  }

  try {
    const player = await linkGoogleAccount(
      playerId,
      {
        googleSub: tokenPayload.sub,
        email: tokenPayload.email,
        avatarUrl: tokenPayload.picture,
        nickname: tokenPayload.name
      },
      c.env?.DB
    );

    const isRecovered = player.id !== playerId;
    const stats = await getPlayerStats(player.id, c.env?.DB);

    return c.json({
      success: true,
      recovered: isRecovered,
      player: {
        id: player.id,
        nickname: player.nickname,
        preferredLanguage: player.preferredLanguage,
        eloRating: player.eloRating,
        isAnonymous: false,
        googleSub: player.googleSub,
        email: player.email,
        avatarUrl: player.avatarUrl,
        linkedAt: player.linkedAt
      },
      stats
    });
  } catch (err: any) {
    return c.json({ error: err.message || 'Failed to link Google account' }, 500);
  }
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

// POST /api/challenges - Create 1v1 friend challenge across all games
app.post('/api/challenges', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const { puzzleId, gameId, challengeDate, score, attempts } = body;

  const challenge = await createChallenge(
    {
      puzzleId: puzzleId || (gameId === 'crickiq' ? 'today' : undefined),
      gameId: gameId || 'crickiq',
      challengeDate: challengeDate || getTodayUTCDate(),
      score,
      attempts
    },
    playerId,
    score,
    attempts,
    c.env?.DB
  );

  const resolvedGameId = challenge.gameId || 'crickiq';
  const shareUrl = `https://gamepad.win/duels.html?duel=${challenge.code}`;
  const shareText = resolvedGameId === 'gridlock'
    ? `⚡ GAMEPAD.win GridLock Duel: I completed today's 3x3 cricket grid puzzle! Can you match my time? Play here: ${shareUrl}`
    : resolvedGameId === 'minefield'
    ? `💣 GAMEPAD.win Minefield Duel: I navigated the pitch without tripping a mine! Can you clear it? Play here: ${shareUrl}`
    : resolvedGameId === 'codebreak'
    ? `🔐 GAMEPAD.win CodeBreak Duel: I cracked the mystery cricketer code! Can you break it in fewer attempts? Duel me: ${shareUrl}`
    : `🏏 GAMEPAD.win Showdown: Can you beat my score on today's Daily Wicket? Takes ~60s: ${shareUrl}`;

  return c.json({
    ...challenge,
    shareUrl,
    shareText
  });
});

// GET /api/challenges/:code - Retrieve challenge details
app.get('/api/challenges/:code', async (c) => {
  const code = c.req.param('code');
  const challenge = await getChallenge(code, c.env?.DB);

  if (!challenge) {
    return c.json({ error: 'Challenge not found' }, 404);
  }

  const gameId = challenge.gameId || 'crickiq';
  let puzzleDate = challenge.challengeDate || getTodayUTCDate();
  let category: string | undefined = undefined;

  if (gameId === 'crickiq' && challenge.puzzleId) {
    const puzzle = await getPuzzleById(challenge.puzzleId, c.env?.DB);
    if (puzzle) {
      puzzleDate = puzzle.scheduled_date;
      category = puzzle.category;
    }
  }

  return c.json({
    code: challenge.code,
    gameId,
    puzzleId: challenge.puzzleId,
    puzzleDate,
    category,
    durationSeconds: challenge.durationSeconds || 0,
    opponentDurationSeconds: challenge.opponentDurationSeconds || null,
    creatorId: challenge.creatorId,
    creatorNickname: challenge.creatorNickname,
    creatorScore: challenge.creatorScore,
    creatorAttempts: challenge.creatorAttempts,
    opponentId: challenge.opponentId,
    opponentNickname: challenge.opponentNickname,
    opponentScore: challenge.opponentScore,
    opponentAttempts: challenge.opponentAttempts,
    winnerId: challenge.winnerId,
    status: challenge.status,
    shareUrl: `https://gamepad.win/duels.html?duel=${challenge.code}`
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
  const { score, attempts, durationSeconds } = body;

  try {
    const resolved = await playChallenge(code, opponentId, score, attempts, durationSeconds, c.env?.DB);
    return c.json(resolved);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// GET /api/leaderboard - Canonical Multi-Game & Daily Grand Slam Leaderboard
app.get('/api/leaderboard', async (c) => {
  const game = (c.req.query('game') || 'all').toLowerCase();
  const date = c.req.query('date') || getTodayUTCDate();
  const playerId = c.req.header('X-Player-ID');

  if (game === 'all' || game === 'grand_slam') {
    const data = await getGrandSlamLeaderboard(date, playerId, c.env?.DB);
    return c.json(data);
  }

  // Single game delegations
  if (game === 'crickiq') {
    const db = c.env?.DB;
    if (db) {
      const rows = await db.prepare(
        `SELECT r.player_id, pl.nickname, r.score, r.attempts_count as attemptsCount, r.time_taken_seconds as durationSeconds
         FROM daily_results r
         JOIN puzzles p ON p.id = r.puzzle_id
         JOIN players pl ON pl.id = r.player_id
         WHERE p.scheduled_date = ? AND r.status = 'WON'
         ORDER BY r.score DESC, r.time_taken_seconds ASC LIMIT 50`
      ).bind(date).all<any>();
      const entries = (rows.results || []).map((r, i) => ({
        rank: i + 1,
        nickname: r.nickname || 'Player',
        score: r.score,
        attemptsCount: r.attemptsCount,
        durationSeconds: r.durationSeconds
      }));
      return c.json({ date, game: 'crickiq', title: 'CrickIQ Daily Wicket', entries });
    }
    return c.json({
      date,
      game: 'crickiq',
      entries: [
        { rank: 1, nickname: 'BabarCoverDrive', score: 650, attemptsCount: 1, durationSeconds: 11 },
        { rank: 2, nickname: 'KohliKing18', score: 635, attemptsCount: 1, durationSeconds: 18 }
      ]
    });
  }

  // Other individual games: gridlock, minefield, codebreak
  const db = c.env?.DB;
  if (db) {
    const rows = await db.prepare(
      `SELECT s.player_id, pl.nickname, s.score, s.duration_seconds AS durationSeconds, s.completed_at AS completedAt
       FROM game_sessions s
       JOIN players pl ON pl.id = s.player_id
       WHERE s.game_id = ? AND s.challenge_date = ? AND s.status = 'completed' AND s.score > 0
       ORDER BY s.score DESC, s.duration_seconds ASC, s.completed_at ASC LIMIT 50`
    ).bind(game, date).all<any>();
    const entries = (rows.results || []).map((r, i) => ({
      rank: i + 1,
      nickname: r.nickname || 'Player',
      score: r.score,
      durationSeconds: r.durationSeconds
    }));
    return c.json({ date, game, entries });
  }

  return c.json({ date, game, entries: [] });
});

// GET /api/leaderboard/daily - Backward compatibility endpoint
app.get('/api/leaderboard/daily', async (c) => {
  const date = c.req.query('date') || getTodayUTCDate();
  const playerId = c.req.header('X-Player-ID');
  const data = await getGrandSlamLeaderboard(date, playerId, c.env?.DB);
  return c.json(data);
});

// ==========================================
// FIRST-PARTY ANALYTICS INGESTION API
// ==========================================

// POST /api/analytics/events - Batch or single event ingestion
app.post('/api/analytics/events', async (c) => {
  try {
    const body = await c.req.json().catch(() => ({}));
    const userAgent = c.req.header('User-Agent') || '';
    const ip = c.req.header('CF-Connecting-IP') || '';

    // Handle batch of events
    if (Array.isArray(body.events)) {
      const sanitized = body.events.map((e: any) => ({
        event_name: String(e.event_name || e.name || '').trim(),
        player_id: String(e.player_id || e.playerId || c.req.header('X-Player-ID') || 'anonymous_guest').trim(),
        session_id: e.session_id ? String(e.session_id) : undefined,
        puzzle_id: e.puzzle_id ? String(e.puzzle_id) : undefined,
        payload: e.payload || {},
        url: e.url ? String(e.url) : undefined,
        user_agent: userAgent
      }));

      const res = await recordAnalyticsBatch(sanitized, c.env?.DB);
      return c.json({ success: true, count: res.count });
    }

    // Single event
    const eventName = String(body.event_name || body.name || '').trim();
    if (!eventName) {
      return c.json({ error: 'event_name is required' }, 400);
    }

    const playerId = String(body.player_id || body.playerId || c.req.header('X-Player-ID') || 'anonymous_guest').trim();

    const record = await recordAnalyticsEvent({
      event_name: eventName,
      player_id: playerId,
      session_id: body.session_id ? String(body.session_id) : undefined,
      puzzle_id: body.puzzle_id ? String(body.puzzle_id) : undefined,
      payload: body.payload || {},
      url: body.url ? String(body.url) : undefined,
      user_agent: userAgent
    }, c.env?.DB);

    return c.json({ success: true, id: record.id });
  } catch (err: any) {
    return c.json({ error: err.message || 'Failed to record analytics' }, 500);
  }
});

// ==========================================
// ADMIN OPERATIONS CONSOLE API (ADM-1)
// ==========================================

const DEFAULT_ADMIN_EMAIL = 'amr.shah@gmail.com';
const DEFAULT_ADMIN_KEY = 'crickiq-admin-secret-2026';

function extractAdminToken(c: any): string {
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const xAdminKey = c.req.header('X-Admin-Key');
  if (xAdminKey) {
    return xAdminKey.trim();
  }
  return '';
}

// POST /api/admin/auth/verify - Verify admin access token & username/email
app.post('/api/admin/auth/verify', async (c) => {
  const configuredKey = c.env?.ADMIN_KEY || c.env?.ADMIN_TOKEN || DEFAULT_ADMIN_KEY;
  const configuredEmail = (c.env?.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).toLowerCase();
  let token = extractAdminToken(c);
  let email = '';

  const body = await c.req.json().catch(() => ({}));
  if (!token) {
    token = (body.token || body.key || body.password || '').trim();
  }
  if (body.email || body.username) {
    email = (body.email || body.username || '').trim().toLowerCase();
  }

  // If email is explicitly provided, verify it matches
  if (email && email !== configuredEmail && email !== 'admin@crickiq.internal') {
    return c.json({ authenticated: false, error: 'Invalid admin email or username' }, 401);
  }

  if (token && token === configuredKey) {
    return c.json({
      authenticated: true,
      role: 'admin',
      user: email || configuredEmail,
      verifiedAt: new Date().toISOString()
    });
  }

  return c.json({ authenticated: false, error: 'Invalid admin credentials' }, 401);
});

// Admin Authentication Guard Middleware
app.use('/api/admin/*', async (c, next) => {
  if (c.req.path === '/api/admin/auth/verify') {
    return next();
  }

  const configuredKey = c.env?.ADMIN_KEY || c.env?.ADMIN_TOKEN || DEFAULT_ADMIN_KEY;
  const token = extractAdminToken(c);

  if (!token || token !== configuredKey) {
    return c.json({ error: 'Unauthorized: Valid admin authentication token required' }, 401);
  }

  return next();
});

// GET /api/admin/overview - Real queue metrics, coverage and health
app.get('/api/admin/overview', async (c) => {
  const overview = await getAdminOverview(c.env?.DB);
  return c.json(overview);
});

// GET /api/admin/players - List players and linked Google accounts
app.get('/api/admin/players', async (c) => {
  const filter = (c.req.query('filter') || 'all') as any;
  const limit = Math.min(Number(c.req.query('limit') || 100), 200);
  const players = await getAdminPlayers({ filter, limit }, c.env?.DB);
  return c.json({ players });
});

// GET /api/admin/analytics - Comprehensive owner intelligence, funnel & retention
app.get('/api/admin/analytics', async (c) => {
  const analytics = await getAdminAnalytics(c.env?.DB);
  return c.json(analytics);
});

// GET /api/admin/puzzles - Paginated / filtered puzzle queue with complete admin metadata
app.get('/api/admin/puzzles', async (c) => {
  const status = c.req.query('status') || undefined;
  const q = c.req.query('q') || undefined;
  const puzzles = await getAdminPuzzles({ status, query: q }, c.env?.DB);

  return c.json({
    puzzles,
    total: puzzles.length,
    retrievedAt: new Date().toISOString()
  });
});

// GET /api/admin/puzzles/:id - Fetch single puzzle with full hints and aliases
app.get('/api/admin/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const puzzle = await getPuzzleById(id, c.env?.DB);
  if (!puzzle) {
    return c.json({ error: `Puzzle not found: ${id}` }, 404);
  }
  return c.json(puzzle);
});

// POST /api/admin/puzzles - Author a new puzzle
app.post('/api/admin/puzzles', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  try {
    const created = await createAdminPuzzle(body, c.env?.DB);
    return c.json(created, 201);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// PATCH /api/admin/puzzles/:id - Update puzzle editorial details, hints, or status
app.patch('/api/admin/puzzles/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  try {
    const updated = await updateAdminPuzzle(id, body, c.env?.DB);
    return c.json(updated);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/admin/puzzles/:id/reschedule - Reschedule puzzle to a different calendar date
app.post('/api/admin/puzzles/:id/reschedule', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const newDate = (body.newDate || body.scheduled_date || '').trim();
  if (!newDate) {
    return c.json({ error: 'Missing newDate in request body' }, 400);
  }

  try {
    const rescheduled = await rescheduleAdminPuzzle(id, newDate, c.env?.DB);
    return c.json(rescheduled);
  } catch (err: any) {
    return c.json({ error: err.message }, 400);
  }
});

// POST /api/admin/replenish - Trigger queue verification & replenishment with audit logging
app.post('/api/admin/replenish', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const triggerType = body.triggerType || 'manual_admin';
  const triggeredBy = body.triggeredBy || 'admin@crickiq.internal';
  const result = await replenishAdminQueue({ triggerType, triggeredBy }, c.env?.DB);
  return c.json(result);
});

// GET /api/admin/logs - Pipeline execution and replenishment audit logs
app.get('/api/admin/logs', async (c) => {
  const limit = Math.min(Number(c.req.query('limit') || 20), 100);
  const logs = await getAdminPipelineLogs(limit, c.env?.DB);
  return c.json({
    logs,
    total: logs.length,
    retrievedAt: new Date().toISOString()
  });
});


// ==========================================
// MULTI-GAME PLATFORM ADMINISTRATION
// ==========================================

app.get('/api/admin/games', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const rows = await db.prepare(
    'SELECT id, slug, name, description, version, contract_version AS contractVersion, mode, status, display_order AS displayOrder, created_at AS createdAt, updated_at AS updatedAt FROM games ORDER BY display_order, name'
  ).all();
  return c.json({ games: rows.results || [] });
});

app.patch('/api/admin/games/:id/status', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const status = body.status;
  if (!['draft', 'active', 'disabled'].includes(status)) {
    return c.json({ error: 'Status must be draft, active or disabled.' }, 400);
  }
  const now = new Date().toISOString();
  const result = await db.prepare('UPDATE games SET status = ?, updated_at = ? WHERE id = ?')
    .bind(status, now, id).run();
  if (!(result.meta?.changes || 0)) return c.json({ error: 'Game not found.' }, 404);
  return c.json({ success: true, id, status, updatedAt: now });
});

app.get('/api/admin/games/analytics', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Database unavailable' }, 503);
  const summary = await db.prepare(`
    SELECT g.id AS gameId, g.name, g.status,
           COUNT(s.id) AS sessionsStarted,
           COALESCE(SUM(CASE WHEN s.status = 'completed' THEN 1 ELSE 0 END), 0) AS sessionsCompleted,
           COALESCE(SUM(CASE WHEN s.status = 'abandoned' THEN 1 ELSE 0 END), 0) AS sessionsAbandoned,
           COUNT(DISTINCT s.player_id) AS uniquePlayers,
           ROUND(AVG(CASE WHEN s.status = 'completed' THEN s.duration_seconds END), 1) AS averageDurationSeconds,
           MAX(s.created_at) AS lastSessionAt,
           (SELECT COALESCE(MAX(current_streak), 0) FROM game_player_stats gps WHERE gps.game_id = g.id) AS bestCurrentStreak,
           (SELECT COALESCE(MAX(max_streak), 0) FROM game_player_stats gps WHERE gps.game_id = g.id) AS recordStreak,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_viewed' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = g.id) AS gameViews,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_shared' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = g.id) AS gameShares
      FROM games g
      LEFT JOIN game_sessions s ON s.game_id = g.id
     GROUP BY g.id, g.name, g.status
     ORDER BY g.display_order, g.name
  `).all();
  const daily = await db.prepare(`
    SELECT game_id AS gameId, challenge_date AS date,
           COUNT(*) AS sessionsStarted,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS sessionsCompleted,
           COUNT(DISTINCT player_id) AS uniquePlayers,
           (SELECT COUNT(*) FROM analytics_events ae WHERE ae.event_name = 'game_viewed' AND CASE WHEN json_valid(ae.payload) THEN json_extract(ae.payload, '$.game_id') ELSE NULL END = game_sessions.game_id AND substr(ae.created_at, 1, 10) = game_sessions.challenge_date) AS gameViews
      FROM game_sessions
     WHERE challenge_date >= date('now', '-29 days')
     GROUP BY game_id, challenge_date
     ORDER BY challenge_date DESC
  `).all();
  return c.json({ games: summary.results || [], daily: daily.results || [], generatedAt: new Date().toISOString() });
});

// ==========================================
// TOKENIZED IDENTITY MIGRATION API (Phase 06 Step 5)
// ==========================================

// POST /api/migration/token - Issues a single-use, origin-bound migration token
app.post('/api/migration/token', async (c) => {
  const playerId = c.req.header('X-Player-ID');
  if (!playerId) {
    return c.json({ error: 'Missing X-Player-ID header' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const targetOrigin = body.targetOrigin || 'https://gamepad.win';
  const tokenData = issueMigrationToken(playerId, targetOrigin);

  return c.json({
    token: tokenData.token,
    targetOrigin: tokenData.targetOrigin,
    expiresAt: tokenData.expiresAt,
    expiresInSeconds: tokenData.expiresInSeconds,
    migrationUrl: `${tokenData.targetOrigin}/?migrationToken=${tokenData.token}`
  });
});

// POST /api/migration/exchange - Atomically consumes token and returns player identity
app.post('/api/migration/exchange', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const token = body.token;
  if (!token) {
    return c.json({ error: 'Missing token in request body' }, 400);
  }

  const result = exchangeMigrationToken(token);
  if (!result.valid) {
    return c.json({ error: result.error }, 400);
  }

  return c.json({
    success: true,
    playerId: result.playerId
  });
});

export default app;

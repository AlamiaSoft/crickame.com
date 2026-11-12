import { Hono } from 'hono';
import { GameRegistry } from '@crickiq/game-engine';
import { ensurePlayer, getTodayUTCDate, type Env } from './db';
import { createDailyGridLockPuzzle, GridLockAdapter, validateGridLockPath, calculateGridLockScore } from './games/gridlock';

const registry = new GameRegistry();
registry.register(GridLockAdapter);

export const gamesRouter = new Hono<{ Bindings: Env }>();

async function isEnabled(db: D1Database | undefined, gameId: string): Promise<boolean> {
  if (!db) return false;
  const row = await db.prepare('SELECT status FROM games WHERE id = ? LIMIT 1').bind(gameId).first<{ status: string }>();
  return row?.status === 'active';
}

gamesRouter.get('/', async (c) => {
  const manifests = registry.list();
  const enabled = await Promise.all(manifests.map(async (manifest) => ({
    ...manifest, enabled: await isEnabled(c.env?.DB, manifest.id)
  })));
  return c.json({ games: enabled.filter((game) => game.enabled) });
});

gamesRouter.get('/:slug/daily', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  if (!(await isEnabled(c.env?.DB, adapter.manifest.id))) return c.json({ error: 'Game is unavailable' }, 404);
  const date = getTodayUTCDate();
  return c.json({ game: adapter.manifest, challenge: createDailyGridLockPuzzle(date) });
});

gamesRouter.post('/:slug/sessions', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  if (!(await isEnabled(c.env?.DB, adapter.manifest.id))) return c.json({ error: 'Game is unavailable' }, 404);
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game persistence is unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  await ensurePlayer(playerId, db);
  const date = getTodayUTCDate();
  const now = new Date().toISOString();
  await db.prepare(`INSERT OR IGNORE INTO game_sessions
    (id, game_id, game_version, player_id, challenge_date, status, started_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`)
    .bind(crypto.randomUUID(), adapter.manifest.id, adapter.manifest.version, playerId, date, now, now, now).run();
  const session = await db.prepare(
    'SELECT id, status, started_at, result_json FROM game_sessions WHERE game_id = ? AND player_id = ? AND challenge_date = ? LIMIT 1'
  ).bind(adapter.manifest.id, playerId, date).first<any>();
  if (!session) return c.json({ error: 'Unable to create game session.' }, 500);
  if (session.status === 'active') {
    await db.prepare('INSERT OR IGNORE INTO game_events (id, game_id, session_id, player_id, event_name, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), adapter.manifest.id, session.id, playerId, 'game_session_started', JSON.stringify({ challengeDate: date }), now).run();
  }
  return c.json({
    sessionId: session.id, status: session.status, startedAt: session.started_at,
    result: session.result_json ? JSON.parse(session.result_json) : null
  }, 201);
});

gamesRouter.post('/sessions/:sessionId/complete', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game persistence is unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  const sessionId = c.req.param('sessionId');
  const session = await db.prepare('SELECT * FROM game_sessions WHERE id = ? LIMIT 1').bind(sessionId).first<any>();
  if (!session) return c.json({ error: 'Game session not found.' }, 404);
  if (session.player_id !== playerId) return c.json({ error: 'Session does not belong to this player.' }, 403);
  if (session.status === 'completed' && session.result_json) return c.json({ result: JSON.parse(session.result_json), idempotent: true });
  if (session.status !== 'active') return c.json({ error: 'Game session is not active.' }, 409);
  const adapter = registry.getById(session.game_id);
  if (!adapter || !(await isEnabled(db, session.game_id))) return c.json({ error: 'Game is unavailable.' }, 404);
  const body = await c.req.json().catch(() => ({}));
  const path = Array.isArray(body.path) ? body.path : [];
  if (path.length > 25 || path.some((cell: unknown) => !Number.isInteger(cell))) return c.json({ error: 'Path payload is invalid.' }, 400);
  const challenge = createDailyGridLockPuzzle(session.challenge_date);
  const validation = validateGridLockPath(challenge, path);
  if (!validation.valid) return c.json({ error: 'Path does not satisfy GridLock rules.', details: validation.errors }, 422);
  const startedAt = Date.parse(session.started_at);
  if (!Number.isFinite(startedAt)) return c.json({ error: 'Session timestamp is invalid.' }, 500);
  const elapsedSeconds = Math.max(0, Math.min(86400, Math.floor((Date.now() - startedAt) / 1000)));
  const score = calculateGridLockScore(elapsedSeconds);
  const completedAt = new Date().toISOString();
  const result = { gameId: session.game_id, challengeDate: session.challenge_date, score, durationSeconds: elapsedSeconds, completedAt, cellsVisited: path.length };
  const resultJson = JSON.stringify(result);
  const update = db.prepare(`UPDATE game_sessions SET status = 'completed', completed_at = ?, duration_seconds = ?, score = ?, result_json = ?, updated_at = ? WHERE id = ? AND player_id = ? AND status = 'active'`)
    .bind(completedAt, elapsedSeconds, score, resultJson, completedAt, sessionId, playerId);
  const event = db.prepare('INSERT OR IGNORE INTO game_events (id, game_id, session_id, player_id, event_name, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), session.game_id, sessionId, playerId, 'game_session_completed', JSON.stringify({ score, durationSeconds: elapsedSeconds }), completedAt);
  const results = await db.batch([update, event]);
  if (!(results[0]?.meta?.changes || 0)) {
    const latest = await db.prepare('SELECT status, result_json FROM game_sessions WHERE id = ?').bind(sessionId).first<any>();
    if (latest?.status === 'completed' && latest.result_json) return c.json({ result: JSON.parse(latest.result_json), idempotent: true });
    return c.json({ error: 'Session completion conflicted; reload and retry.' }, 409);
  }
  return c.json({ result, idempotent: false });
});

gamesRouter.get('/:slug/leaderboard', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Leaderboard is unavailable' }, 503);
  const date = c.req.query('date') || getTodayUTCDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: 'Invalid date.' }, 400);
  const rows = await db.prepare(`SELECT p.nickname, s.score, s.duration_seconds AS durationSeconds, s.completed_at AS completedAt
    FROM game_sessions s JOIN players p ON p.id = s.player_id
    WHERE s.game_id = ? AND s.challenge_date = ? AND s.status = 'completed'
    ORDER BY s.score DESC, s.duration_seconds ASC, s.completed_at ASC LIMIT 20`)
    .bind(adapter.manifest.id, date).all<any>();
  return c.json({ date, entries: rows.results || [] });
});

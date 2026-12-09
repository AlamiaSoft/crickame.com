import { Hono } from 'hono';
import {
  evaluateRuntimeCompletion,
  evaluatePlatformScore,
  type GameContext,
  type RuntimeSession,
  createDailyTargetSix,
  generatePuzzle as generateTargetSixPuzzle,
  createDailyWordLadder,
  generateWordLadderPuzzle,
  defaultWordGraph,
  createDailyFlip,
  generateDailyFlipPuzzle,
  type DailyFlipBoardSize,
  createDailyNumberSteps,
  generateNumberStepsPuzzle,
  toNumberStepsPublicChallenge,
  getOrGenerateMergeRushConfig,
  generateMergeRushPuzzle,
  type MergeRushDifficulty,
  getOrGenerateCircuitRunConfig,
  generateCircuitRunPuzzle,
  type Difficulty as CircuitRunDifficulty,
} from '@crickiq/game-engine';
import { ensurePlayer, getPlayerAuthStatus, getTodayUTCDate, type Env } from './db';
import { authorizePlay } from './wallet';
import { recordAuthenticatedScore } from './scoring';
import { getGameReviews, upsertGameReview } from './reviews';
import { getPlatformAuthConfig } from './auth-config';
import { resolveVerifiedPlayer } from './session-auth';
import { gameRegistry as registry } from './registry';
import { createDailyGridLockPuzzle, createGridLockPuzzle } from './games/gridlock';
import { createDailyMinefield } from './games/minefield';
import { createDailyCodeBreak } from './games/codebreak';

const challengeFactories: Record<string, (date: string) => any> = {
  gridlock: createDailyGridLockPuzzle,
  minefield: createDailyMinefield,
  codebreak: createDailyCodeBreak,
  'target-six': createDailyTargetSix,
  'word-ladder-duel': createDailyWordLadder,
  'daily-flip': createDailyFlip,
  'number-steps': createDailyNumberSteps,
  'merge-rush': (date: string) => getOrGenerateMergeRushConfig(date),
  'circuit-run': (date: string) => getOrGenerateCircuitRunConfig(date),
};
function createDailyChallenge(gameId: string, date: string): any {
  const factory = challengeFactories[gameId];
  if (!factory) throw new Error('Challenge generator is not registered.');
  return factory(date);
}
function validateProgress(adapter: any, state: unknown, config: unknown, context: GameContext) {
  if (!adapter.validateProgress) return { valid: true, errors: [] as string[] };
  return adapter.validateProgress(state, config, context);
}

export const gamesRouter = new Hono<{ Bindings: Env }>();

async function isEnabled(db: D1Database | undefined, gameId: string): Promise<boolean> {
  if (!db) return true;
  try {
    const row = await db.prepare('SELECT status FROM games WHERE id = ? LIMIT 1').bind(gameId).first<{ status: string }>();
    if (row) return row.status === 'active';
  } catch {}
  return ['crickiq', 'gridlock', 'minefield', 'codebreak', 'target-six', 'word-ladder-duel', 'daily-flip', 'number-steps', 'merge-rush', 'circuit-run'].includes(gameId);
}

gamesRouter.get('/', async (c) => {
  const audience = c.req.query('audience');
  const manifests = registry.list();
  const enabled = await Promise.all(manifests.map(async (manifest) => ({
    ...manifest, enabled: await isEnabled(c.env?.DB, manifest.id)
  })));
  let games = enabled.filter((game) => game.enabled);
  if (audience) {
    games = games.filter((game) => (game.audience || 'general') === audience);
  }
  return c.json({ games });
});

gamesRouter.get('/gridlock/generate', (c) => {
  const size = Number(c.req.query('size') || 5);
  const difficulty = c.req.query('difficulty') || 'medium';
  const seedValue = Number(c.req.query('seed') || Date.now());
  if (!Number.isInteger(size) || size < 4 || size > 8) return c.json({ error: 'Grid size must be from 4 to 8.' }, 400);
  if (!['easy', 'medium', 'hard'].includes(difficulty)) return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  if (!Number.isSafeInteger(seedValue) || seedValue < 0) return c.json({ error: 'Seed is invalid.' }, 400);
  try {
    const challenge = createGridLockPuzzle({ size, difficulty: difficulty as 'easy' | 'medium' | 'hard', seed: seedValue });
    return c.json({ challenge, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate a board.' }, 400);
  }
});

gamesRouter.get('/target-six/generate', (c) => {
  const difficulty = (c.req.query('difficulty') || 'medium') as 'easy' | 'medium' | 'hard';
  const seed = c.req.query('seed') || `practice-${Date.now()}`;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  }
  try {
    const puzzle = generateTargetSixPuzzle({ seed, difficulty });
    return c.json({ challenge: puzzle, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Target Six puzzle.' }, 400);
  }
});

gamesRouter.get('/word-ladder-duel/generate', (c) => {
  const difficulty = (c.req.query('difficulty') || 'medium') as 'easy' | 'medium' | 'hard';
  const wordLength = Number(c.req.query('wordLength') || 4) as 3 | 4 | 5;
  const seed = c.req.query('seed') || `practice-${Date.now()}`;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  }
  if (![3, 4, 5].includes(wordLength)) {
    return c.json({ error: 'Word length must be 3, 4, or 5.' }, 400);
  }
  try {
    const puzzle = generateWordLadderPuzzle(defaultWordGraph, { seed, difficulty, wordLength });
    return c.json({ challenge: puzzle, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Word Ladder puzzle.' }, 400);
  }
});

gamesRouter.get('/daily-flip/generate', (c) => {
  const size = (c.req.query('size') || '4x4') as DailyFlipBoardSize;
  const seed = c.req.query('seed') || `practice-${Date.now()}`;
  const validSizes: DailyFlipBoardSize[] = ['3x4', '4x4', '4x5', '5x6', '6x6'];
  if (!validSizes.includes(size)) {
    return c.json({ error: 'Board size must be 3x4, 4x4, 4x5, 5x6, or 6x6.' }, 400);
  }
  try {
    const puzzle = generateDailyFlipPuzzle({ seed, size });
    return c.json({ challenge: puzzle, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Daily Flip puzzle.' }, 400);
  }
});

gamesRouter.get('/number-steps/generate', (c) => {
  const difficulty = (c.req.query('difficulty') || 'medium') as 'easy' | 'medium' | 'hard';
  const seed = c.req.query('seed') || `practice-${Date.now()}`;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  }
  try {
    const config = generateNumberStepsPuzzle({ seed, difficulty });
    return c.json({ challenge: toNumberStepsPublicChallenge(config), mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Number Steps puzzle.' }, 400);
  }
});

gamesRouter.get('/merge-rush/generate', (c) => {
  const difficulty = (c.req.query('difficulty') || 'medium') as MergeRushDifficulty;
  const seedNum = Number(c.req.query('seed')) || (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  }
  try {
    const puzzle = generateMergeRushPuzzle(difficulty, seedNum);
    return c.json({ challenge: puzzle, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Merge Rush puzzle.' }, 400);
  }
});

gamesRouter.get('/circuit-run/generate', (c) => {
  const difficulty = (c.req.query('difficulty') || 'medium') as CircuitRunDifficulty;
  const seedNum = Number(c.req.query('seed')) || (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return c.json({ error: 'Difficulty must be easy, medium or hard.' }, 400);
  }
  try {
    const puzzle = generateCircuitRunPuzzle(difficulty, seedNum);
    return c.json({ challenge: puzzle, mode: 'practice' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Unable to generate Circuit Run puzzle.' }, 400);
  }
});

gamesRouter.get('/:slug/daily', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  if (!(await isEnabled(c.env?.DB, adapter.manifest.id))) return c.json({ error: 'Game is unavailable' }, 404);
  const date = getTodayUTCDate();
  return c.json({ game: adapter.manifest, challenge: createDailyChallenge(adapter.manifest.id, date) });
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
  const challenge = createDailyChallenge(adapter.manifest.id, date);
  const newSessionId = crypto.randomUUID();
  const context: GameContext = { sessionId: newSessionId, playerId, challengeDate: date, now };
  const initialState = adapter.createInitialState(challenge, context);
  await db.prepare(`INSERT OR IGNORE INTO game_sessions
    (id, game_id, game_version, player_id, challenge_date, status, started_at, state_json, revision, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, 0, ?, ?)`)
    .bind(newSessionId, adapter.manifest.id, adapter.manifest.version, playerId, date, now, JSON.stringify(initialState), now, now).run();
  const session = await db.prepare(
    'SELECT id, status, started_at, state_json, revision, result_json FROM game_sessions WHERE game_id = ? AND player_id = ? AND challenge_date = ? LIMIT 1'
  ).bind(adapter.manifest.id, playerId, date).first<any>();
  if (!session) return c.json({ error: 'Unable to create game session.' }, 500);
  if (session.status === 'active') {
    await db.prepare('UPDATE game_sessions SET started_at = ?, updated_at = ? WHERE id = ?')
      .bind(now, now, session.id).run();
    session.started_at = now;
    await db.prepare('INSERT OR IGNORE INTO game_events (id, game_id, session_id, player_id, event_name, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(crypto.randomUUID(), adapter.manifest.id, session.id, playerId, 'game_session_started', JSON.stringify({ challengeDate: date }), now).run();
  }
  return c.json({
    sessionId: session.id, status: session.status, startedAt: session.started_at,
    state: session.state_json ? JSON.parse(session.state_json) : adapter.createInitialState(challenge, context),
    revision: Number(session.revision || 0),
    result: session.result_json ? JSON.parse(session.result_json) : null
  }, 201);
});

gamesRouter.post('/:slug/authorize-play', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);

  const body = await c.req.json().catch(() => ({}));
  const mode = body.mode === 'daily' ? 'daily' : 'practice';
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;
  const cost = Number.isInteger(body.cost) && body.cost > 0 ? body.cost : undefined;

  const result = await authorizePlay(
    {
      playerId,
      gameId: adapter.manifest.id,
      mode,
      idempotencyKey,
      cost,
      sessionId: body.sessionId
    },
    c.env?.DB
  );

  const status = result.authorized ? 200 : 402;
  return c.json(result, status);
});

gamesRouter.get('/sessions/:sessionId', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game persistence is unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  const session = await db.prepare('SELECT id, game_id, game_version, player_id, challenge_date, status, started_at, completed_at, state_json, revision, score, duration_seconds, result_json FROM game_sessions WHERE id = ? LIMIT 1')
    .bind(c.req.param('sessionId')).first<any>();
  if (!session) return c.json({ error: 'Game session not found.' }, 404);
  if (session.player_id !== playerId) return c.json({ error: 'Session does not belong to this player.' }, 403);
  return c.json({
    sessionId: session.id, gameId: session.game_id, gameVersion: session.game_version,
    challengeDate: session.challenge_date, status: session.status, startedAt: session.started_at,
    completedAt: session.completed_at, state: JSON.parse(session.state_json || '{}'),
    revision: Number(session.revision || 0),
    result: session.result_json ? JSON.parse(session.result_json) : null
  });
});

gamesRouter.post('/sessions/:sessionId/command', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game persistence is unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  const sessionId = c.req.param('sessionId');
  const session = await db.prepare('SELECT * FROM game_sessions WHERE id = ? LIMIT 1').bind(sessionId).first<any>();
  if (!session) return c.json({ error: 'Game session not found.' }, 404);
  if (session.player_id !== playerId) return c.json({ error: 'Session does not belong to this player.' }, 403);
  if (session.challenge_date !== getTodayUTCDate()) return c.json({ error: 'This daily challenge has expired.' }, 410);
  if (session.status !== 'active') return c.json({ error: 'Only active sessions accept commands.' }, 409);
  const adapter = registry.getById(session.game_id);
  if (!adapter) return c.json({ error: 'Game is unavailable.' }, 404);
  const body = await c.req.json().catch(() => ({}));
  if (!body.command || typeof body.command !== 'object' || JSON.stringify(body).length > 2048) return c.json({ error: 'Command payload is invalid.' }, 400);
  const config = createDailyChallenge(session.game_id, session.challenge_date);
  const now = new Date().toISOString();
  const context: GameContext = { sessionId, playerId, challengeDate: session.challenge_date, now, startedAt: session.started_at };
  const currentState = JSON.parse(session.state_json || '{}');
  let transition: any;
  try { transition = adapter.applyCommand(currentState, body.command, config, context); }
  catch { return c.json({ error: 'Command could not be applied.' }, 422); }
  if (!transition?.accepted) return c.json({ error: transition?.reason || 'Command rejected.' }, 422);
  const validation = validateProgress(adapter, transition.state, config, context);
  if (!validation.valid) return c.json({ error: 'Command produced an invalid state.', details: validation.errors }, 422);
  const expectedRevision = Number(session.revision || 0);
  const updated = await db.prepare("UPDATE game_sessions SET state_json = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND player_id = ? AND status = 'active' AND revision = ?")
    .bind(JSON.stringify(transition.state), now, sessionId, playerId, expectedRevision).run();
  if (!(updated.meta?.changes || 0)) return c.json({ error: 'Session changed; reload the latest state.' }, 409);
  return c.json({ state: transition.state, revision: expectedRevision + 1, complete: !!transition.complete });
});

gamesRouter.put('/sessions/:sessionId/state', async (c) => {
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game persistence is unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  const sessionId = c.req.param('sessionId');
  const session = await db.prepare('SELECT * FROM game_sessions WHERE id = ? LIMIT 1').bind(sessionId).first<any>();
  if (!session) return c.json({ error: 'Game session not found.' }, 404);
  if (session.player_id !== playerId) return c.json({ error: 'Session does not belong to this player.' }, 403);
  if (session.challenge_date !== getTodayUTCDate()) return c.json({ error: 'This daily challenge has expired.' }, 410);
  if (session.status !== 'active') {
    return c.json({ message: 'Session is already completed.', alreadyCompleted: true, status: session.status }, 200);
  }
  const adapter = registry.getById(session.game_id);
  if (!adapter) return c.json({ error: 'Game is unavailable.' }, 404);
  const contentLength = Number(c.req.header('content-length') || 0);
  if (contentLength > 8192) return c.json({ error: 'State payload is too large.' }, 413);
  const body = await c.req.json().catch(() => ({}));
  const state = body.state;
  const expectedRevision = Number(body.revision);
  if (!state || typeof state !== 'object' || Array.isArray(state) || !Number.isInteger(expectedRevision) || expectedRevision < 0) {
    return c.json({ error: 'State payload or revision is invalid.' }, 400);
  }
  const stateJson = JSON.stringify(state);
  if (stateJson.length > 4096) return c.json({ error: 'State payload is too large.' }, 413);
  const challenge = createDailyChallenge(session.game_id, session.challenge_date);
  const context: GameContext = { sessionId, playerId, challengeDate: session.challenge_date, now: new Date().toISOString(), startedAt: session.started_at };
  const validation = validateProgress(adapter, state, challenge, context);
  if (!validation.valid) return c.json({ error: 'Progress does not satisfy game rules.', details: validation.errors }, 422);
  const now = new Date().toISOString();
  // If first move (revision 0), initialize started_at to now so idle page load time is not penalized
  const isFirstMove = Number(session.revision || 0) === 0;
  if (isFirstMove) {
    await db.prepare(`UPDATE game_sessions
        SET state_json = ?, revision = revision + 1, started_at = ?, updated_at = ?
        WHERE id = ? AND player_id = ? AND status = 'active'`)
        .bind(stateJson, now, now, sessionId, playerId).run();
  } else {
    await db.prepare(`UPDATE game_sessions
        SET state_json = ?, revision = revision + 1, updated_at = ?
        WHERE id = ? AND player_id = ? AND status = 'active'`)
        .bind(stateJson, now, sessionId, playerId).run();
  }
  const nextRevision = (session.revision || 0) + 1;
  return c.json({ state, revision: nextRevision, savedAt: now });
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
  if (session.status === 'completed' && session.result_json) {
    const parsedResult = JSON.parse(session.result_json);
    const idempScoreRecord = await recordAuthenticatedScore(
      {
        playerId,
        gameId: session.game_id,
        rawScore: Number(parsedResult.rawScore ?? parsedResult.score ?? session.score ?? 0),
        won: Number(parsedResult.score ?? session.score ?? 0) > 0,
        mode: 'daily',
        durationSeconds: Number(parsedResult.durationSeconds ?? session.duration_seconds ?? 1),
        challengeDate: session.challenge_date,
        idempotencyKey: `session_${sessionId}`,
        skipSessionMirror: true,
      },
      db
    ).catch(() => null);
    return c.json({
      result: parsedResult,
      evaluation: idempScoreRecord?.evaluation,
      persisted: true,
      requiresAuth: false,
      coinsAwarded: idempScoreRecord?.coinsAwarded ?? 0,
      xpAwarded: idempScoreRecord?.xpAwarded ?? 0,
      sweepBonusAwarded: idempScoreRecord?.sweepBonusAwarded ?? false,
      walletBalance: idempScoreRecord?.walletBalance,
      idempotent: true,
    });
  }
  if (session.challenge_date !== getTodayUTCDate()) return c.json({ error: 'This daily challenge has expired.' }, 410);
  if (session.status !== 'active') return c.json({ error: 'Game session is not active.' }, 409);
  const adapter = registry.getById(session.game_id);
  if (!adapter) return c.json({ error: 'Game is unavailable.' }, 404);
  const contentLength = Number(c.req.header('content-length') || 0);
  if (contentLength > 8192) return c.json({ error: 'Completion payload is too large.' }, 413);
  const body = await c.req.json().catch(() => ({}));
  const submittedState = body.state && typeof body.state === 'object' ? body.state : (Array.isArray(body.path) ? { path: body.path } : null);
  if (!submittedState || JSON.stringify(submittedState).length > 4096) return c.json({ error: 'Completion state is invalid or too large.' }, 400);
  const challenge = createDailyChallenge(session.game_id, session.challenge_date);
  const startedAt = Date.parse(session.started_at);
  if (!Number.isFinite(startedAt)) return c.json({ error: 'Session timestamp is invalid.' }, 500);
  const completedAt = new Date().toISOString();
  const wallClockSeconds = Math.max(1, Math.min(86400, Math.floor((Date.now() - startedAt) / 1000)));
  const clientDuration = Number.isInteger(body.durationSeconds) && body.durationSeconds > 0 ? Number(body.durationSeconds) : null;
  const elapsedSeconds = clientDuration !== null
    ? Math.max(1, clientDuration)
    : wallClockSeconds;
  const context: GameContext = { sessionId, playerId, challengeDate: session.challenge_date, now: completedAt, startedAt: session.started_at };
  const runtimeSession: RuntimeSession<any> = {
    id: session.id, gameId: session.game_id, gameVersion: session.game_version,
    playerId, challengeDate: session.challenge_date, status: 'active',
    revision: Number(session.revision || 0), completionReady: true,
    state: submittedState, startedAt: session.started_at, completedAt: null
  };
  const evaluation = evaluateRuntimeCompletion(adapter, runtimeSession, challenge, context);
  if (!evaluation.valid) return c.json({ error: 'Path does not satisfy game rules.', details: evaluation.errors }, 422);
  const rawScore = evaluation.score ?? 0;
  const sotEval = evaluatePlatformScore({
    gameId: session.game_id,
    rawScore,
    won: rawScore > 0 && (submittedState as any).status !== 'lost',
    mode: 'daily',
  });
  const score = sotEval.canonicalScore;
  const result = {
    gameId: session.game_id,
    challengeDate: session.challenge_date,
    status: (submittedState as any).status || 'completed',
    score,
    rawScore,
    stars: sotEval.stars,
    starsDisplay: sotEval.starsDisplay,
    durationSeconds: elapsedSeconds,
    completedAt,
  };

  // Enforce Google Auth gate (live Admin toggle + SOT default): guests receive live score & stars without persisting to D1
  const authCfg = await getPlatformAuthConfig(db, c.env);
  const authStatus = await getPlayerAuthStatus(playerId, db);
  if (authCfg.requireGoogleAuthForScores && !authStatus.isGoogleAuthenticated) {
    return c.json({
      result,
      evaluation: sotEval,
      persisted: false,
      requiresAuth: true,
      reason: 'SIGN_IN_TO_SAVE_SCORES',
      idempotent: false,
    });
  }

  const resultJson = JSON.stringify(result);
  const submittedStateJson = JSON.stringify(submittedState);
  const update = db.prepare(`UPDATE game_sessions SET status = 'completed', completed_at = ?, duration_seconds = ?, score = ?, state_json = ?, result_json = ?, updated_at = ? WHERE id = ? AND player_id = ? AND status = 'active'`)
    .bind(completedAt, elapsedSeconds, score, submittedStateJson, resultJson, completedAt, sessionId, playerId);
  const event = db.prepare('INSERT OR IGNORE INTO game_events (id, game_id, session_id, player_id, event_name, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), session.game_id, sessionId, playerId, 'game_session_completed', JSON.stringify({ score, stars: sotEval.stars, durationSeconds: elapsedSeconds }), completedAt);
  const results = await db.batch([update, event]);
  if (!(results[0]?.meta?.changes || 0)) {
    const latest = await db.prepare('SELECT status, result_json FROM game_sessions WHERE id = ?').bind(sessionId).first<any>();
    if (latest?.status === 'completed' && latest.result_json) return c.json({ result: JSON.parse(latest.result_json), persisted: true, requiresAuth: false, idempotent: true });
    return c.json({ error: 'Session completion conflicted; reload and retry.' }, 409);
  }

  // Record into centralized scoring SOT tables (Personal Bests, Unified Coins, Weekly XP & Sweep Bonus)
  const scoreRecord = await recordAuthenticatedScore(
    {
      playerId,
      gameId: session.game_id,
      rawScore,
      won: rawScore > 0 && (submittedState as any).status !== 'lost',
      mode: 'daily',
      durationSeconds: elapsedSeconds,
      challengeDate: session.challenge_date,
      idempotencyKey: `session_${sessionId}`,
      skipSessionMirror: true,
    },
    db
  );

  return c.json({
    result,
    evaluation: scoreRecord.evaluation,
    persisted: true,
    requiresAuth: false,
    coinsAwarded: scoreRecord.coinsAwarded,
    xpAwarded: scoreRecord.xpAwarded,
    sweepBonusAwarded: scoreRecord.sweepBonusAwarded,
    walletBalance: scoreRecord.walletBalance,
    idempotent: false,
  });
});

gamesRouter.get('/:slug/stats', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Game stats are unavailable' }, 503);
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) return c.json({ error: 'A valid player identity is required.' }, 400);
  const stats = await db.prepare(`SELECT current_streak AS currentStreak, max_streak AS maxStreak,
    last_played_date AS lastPlayedDate, total_sessions_started AS totalSessionsStarted,
    total_sessions_completed AS totalSessionsCompleted
    FROM game_player_stats WHERE game_id = ? AND player_id = ? LIMIT 1`)
    .bind(adapter.manifest.id, playerId).first<any>();
  return c.json({ gameId: adapter.manifest.id, stats: stats || {
    currentStreak: 0, maxStreak: 0, lastPlayedDate: null, totalSessionsStarted: 0, totalSessionsCompleted: 0
  }});
});

gamesRouter.get('/:slug/leaderboard', async (c) => {
  const adapter = registry.getBySlug(c.req.param('slug'));
  if (!adapter) return c.json({ error: 'Game not found' }, 404);
  const db = c.env?.DB;
  if (!db) return c.json({ error: 'Leaderboard is unavailable' }, 503);
  const date = c.req.query('date') || getTodayUTCDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return c.json({ error: 'Invalid date.' }, 400);
  const rows = await db.prepare(`
    SELECT MAX(p.nickname) AS nickname, MAX(sr.canonical_score) AS score, MIN(sr.duration_seconds) AS durationSeconds, MAX(sr.created_at) AS completedAt
    FROM player_score_records sr
    JOIN players p ON p.id = sr.player_id
    WHERE sr.game_id = ? AND sr.challenge_date = ? AND sr.canonical_score > 0
      AND p.google_sub IS NOT NULL AND p.google_sub != '' AND p.is_anonymous = 0
    GROUP BY COALESCE(p.google_sub, sr.player_id)
    ORDER BY score DESC, durationSeconds ASC, completedAt ASC LIMIT 20`)
    .bind(adapter.manifest.id, date).all<any>();
  return c.json({ date, entries: rows.results || [] });
});

gamesRouter.get('/:slug/reviews', async (c) => {
  const slug = c.req.param('slug');
  const requesterPlayerId = c.req.header('X-Player-ID') || c.req.query('playerId') || '';
  const rawSort = c.req.query('sort');
  const sort = rawSort === 'highest' || rawSort === 'lowest' ? rawSort : 'recent';
  const limit = Number(c.req.query('limit') || 20);

  const data = await getGameReviews(
    {
      gameId: slug,
      requesterPlayerId,
      sort,
      limit: Number.isFinite(limit) ? limit : 20,
    },
    c.env?.DB
  );
  return c.json(data);
});

gamesRouter.post('/:slug/reviews', async (c) => {
  const slug = c.req.param('slug');
  const auth = await resolveVerifiedPlayer(c as any, { requireGoogle: true });
  if (!auth.ok) {
    return c.json({ ok: false, requiresAuth: true, error: auth.error }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const rating = Number(body.rating);
  const reviewText = body.reviewText;
  const postAnonymously = Boolean(body.postAnonymously);

  const result = await upsertGameReview(
    {
      gameId: slug,
      playerId,
      rating,
      reviewText,
      postAnonymously,
    },
    c.env?.DB
  );

  return c.json(result, result.status as any);
});

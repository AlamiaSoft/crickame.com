/**
 * Automated & Scheduled Game Stage Seeding Pipeline (D1 + In-Memory Fallback)
 *
 * ZERO-RUNTIME-SOLVER GUARANTEE:
 * - Puzzle generators (`orbitlink`, `gridlock`) verify solvability and bake
 *   `solutionRots` / `solution[]` + `par` ONCE at seed time (admin trigger or
 *   daily Cloudflare Cron `0 0 * * *`).
 * - Clients read pre-verified stage payloads & baked hints directly via
 *   `GET /api/games/:gameId/stages` with zero BFS/A* execution in the browser.
 */

import {
  MAX_CRITTERLINK_ZONES,
  generateBrickItStagePayload,
  generateGalaxyInvadersWavePayload,
  generateVerifiedGridlockIsoLevel,
  generateVerifiedOrbitlinkCircuit,
  generateVerifiedCritterlinkStage,
  generateVerifiedWoodlandTrailStage,
  type CritterlinkJourneyAxis,
  type SideScrollerScrollAxis,
  type SideScrollerTimeOfDay,
} from '@crickiq/game-engine';

export const SEEDABLE_GAME_IDS = ['orbitlink', 'gridlock', 'brickit', 'galaxy-invaders', 'critterlink', 'woodland-trail'] as const;
export type SeedableGameId = (typeof SEEDABLE_GAME_IDS)[number];
export type StageMode = 'practice' | 'daily';
export type StageStatus = 'active' | 'archived';

export interface StoredGameStage {
  id: string;
  gameId: SeedableGameId;
  mode: StageMode;
  stageNumber: number;
  scheduledDate: string | null;
  difficulty: string;
  par: number | null;
  payload: unknown;
  solution: unknown;
  seed: number;
  status: StageStatus;
  source: string;
  createdAt: string;
  updatedAt: string;
}

export interface StageSeedResult {
  runId: string;
  gameId: SeedableGameId;
  mode: StageMode;
  requestedCount: number;
  insertedCount: number;
  skippedCount: number;
  stages: StoredGameStage[];
  status: 'success' | 'partial' | 'error';
}

export interface StageSeedRunLog {
  id: string;
  triggerType: 'manual' | 'cron' | 'bootstrap';
  triggeredBy: string;
  gameId: SeedableGameId;
  mode: StageMode;
  requestedCount: number;
  insertedCount: number;
  skippedCount: number;
  status: 'success' | 'partial' | 'error';
  errorMessage: string | null;
  startedAt: string;
  completedAt: string;
}

// In-memory store used strictly when D1 binding is absent (local tests / dev fallback)
const memStages = new Map<string, StoredGameStage>();
const memRuns: StageSeedRunLog[] = [];

export function isSeedableGameId(value: string): value is SeedableGameId {
  return (SEEDABLE_GAME_IDS as readonly string[]).includes(value);
}

function makeStageKey(gameId: string, mode: StageMode, stageNumber: number): string {
  return `${gameId}:${mode}:${stageNumber}`;
}

function dateKeyToInt(dateKey: string): number {
  const digits = dateKey.replace(/[^0-9]/g, '');
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 20261219;
}

function addUtcDays(baseDateKey: string, deltaDays: number): string {
  const base = new Date(`${baseDateKey}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return base.toISOString().slice(0, 10);
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) || 1;
}

function generateSingleStage(
  gameId: SeedableGameId,
  mode: StageMode,
  stageNumber: number,
  seed: number,
  scheduledDate: string | null,
  source: string,
  options?: {
    zoneCount?: number;
    journeyAxis?: CritterlinkJourneyAxis;
    scrollAxis?: SideScrollerScrollAxis;
    timeOfDay?: SideScrollerTimeOfDay;
    chapter?: 1 | 2 | 3 | 4;
  },
): StoredGameStage {
  const nowIso = new Date().toISOString();
  const id = `stg_${gameId}_${mode}_${stageNumber}`;

  if (gameId === 'woodland-trail') {
    const ch: 1 | 2 | 3 | 4 = options?.chapter ?? (stageNumber <= 10 ? 1 : stageNumber <= 20 ? 2 : stageNumber <= 30 ? 3 : 4);
    const axis: SideScrollerScrollAxis = options?.scrollAxis ?? (stageNumber % 5 === 0 ? 'vertical' : 'horizontal');
    const tod: SideScrollerTimeOfDay = options?.timeOfDay ?? (ch === 4 ? 'night' : ch === 3 ? 'golden_hour' : 'day');
    const biomeId =
      axis === 'vertical'
        ? ch === 1
          ? 'ancient-banyan'
          : ch === 2
            ? 'emerald-waterfall'
            : ch === 3
              ? 'autumn-maple-gorge'
              : 'starlit-firefly-glade'
        : ch === 1
          ? 'sunlit-meadow'
          : ch === 2
            ? 'emerald-waterfall'
            : ch === 3
              ? 'autumn-maple-gorge'
              : 'starlit-firefly-glade';
    const stage = generateVerifiedWoodlandTrailStage({
      id: stageNumber,
      chapter: ch,
      scrollAxis: axis,
      timeOfDay: tod,
      title: scheduledDate ? `Daily Trail ${scheduledDate}` : `Seeded Woodland Trail #${stageNumber}`,
      storyIntro: scheduledDate
        ? `Daily woodland adventure for ${scheduledDate}!`
        : axis === 'vertical'
          ? 'Climb high through the woodland canopy!'
          : 'Cross meadows, thorns, river crabs, and wide wooden ferries!',
      biomeId,
      heroId: axis === 'vertical' ? (stageNumber % 2 === 0 ? 'koko-monkey' : 'willow-squirrel') : 'hazel-hen',
      goalCritterId: axis === 'vertical' ? 'bramble-owl' : 'chicks-nest',
      segments: axis === 'vertical' ? 12 + ch : 8 + Math.min(4, ch),
      includeFerry: axis !== 'vertical',
      wideRiver: axis !== 'vertical',
      includeSprings: true,
      includeMoving: ch >= 2 || axis === 'vertical',
      includeCrumble: ch >= 3,
      includeThorns: axis !== 'vertical',
      includeEnemies: true,
      seed,
    });
    return {
      id,
      gameId,
      mode,
      stageNumber,
      scheduledDate,
      difficulty: ch === 1 ? 'easy' : ch === 2 ? 'normal' : ch === 3 ? 'hard' : 'master',
      par: stage.parTimeSec,
      payload: stage,
      solution: null,
      seed,
      status: 'active',
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (gameId === 'critterlink') {
    const act: 1 | 2 | 3 | 4 =
      stageNumber <= 8 ? 1 : stageNumber <= 16 ? 2 : stageNumber <= 28 ? 3 : 4;
    const zoneCount =
      typeof options?.zoneCount === 'number' && Number.isFinite(options.zoneCount)
        ? Math.max(1, Math.min(MAX_CRITTERLINK_ZONES, Math.round(options.zoneCount)))
        : act === 1
          ? 1
          : act === 2
            ? 2
            : act === 3
              ? 4
              : 6;
    const journeyAxis: CritterlinkJourneyAxis = options?.journeyAxis ?? 'horizontal';
    const gridSize: 3 | 4 | 5 = act === 1 ? 3 : act === 4 ? 5 : 4;
    const biomeId =
      act === 1
        ? 'sunlit-meadow'
        : act === 2
          ? 'mushroom-hollow'
          : act === 3
            ? 'blossom-canopy'
            : 'golden-lantern-grove';
    const stage = generateVerifiedCritterlinkStage({
      id: stageNumber,
      title: scheduledDate ? `Daily Journey ${scheduledDate}` : `Seeded Woodland Journey #${stageNumber}`,
      storyIntro: scheduledDate
        ? `Daily woodland adventure for ${scheduledDate}! Connect every path to reunite your friends.`
        : `Guide your woodland friend across ${zoneCount} zone${zoneCount > 1 ? 's' : ''} of stepping stones!`,
      act,
      biomeId,
      journeyAxis,
      travelerId: stageNumber % 2 === 1 ? 'hazel-hen' : 'pip-fox',
      destinationId: stageNumber % 2 === 1 ? 'chicks-nest' : 'bramble-owl',
      zoneCount,
      gridSize,
      includeBrook: act >= 2,
      waypointCount: act >= 2 ? 1 : 0,
      transitionKind: act >= 3 ? 'ferry' : 'bridge',
      seed,
    });
    return {
      id,
      gameId,
      mode,
      stageNumber,
      scheduledDate,
      difficulty: act <= 1 ? 'easy' : act === 2 ? 'normal' : act === 3 ? 'hard' : 'master',
      par: stage.totalPar,
      payload: stage,
      solution: stage.zones.map((z) => z.solutionRots),
      seed,
      status: 'active',
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (gameId === 'orbitlink') {
    const size: 3 | 4 | 5 =
      mode === 'daily'
        ? (stageNumber % 3 === 0 ? 5 : 4)
        : stageNumber <= 4
          ? 3
          : stageNumber <= 12
            ? 4
            : 5;
    const circuit = generateVerifiedOrbitlinkCircuit({
      id: stageNumber,
      name: scheduledDate ? `Daily Flux ${scheduledDate}` : undefined,
      size,
      seed,
      lockedCount: size === 3 ? 0 : size === 4 ? 1 : 2,
    });
    const { solutionRots, ...publicCircuit } = circuit;
    return {
      id,
      gameId,
      mode,
      stageNumber,
      scheduledDate,
      difficulty: size === 3 ? 'easy' : size === 4 ? 'normal' : 'hard',
      par: circuit.par,
      payload: publicCircuit,
      solution: solutionRots ?? null,
      seed,
      status: 'active',
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (gameId === 'gridlock') {
    const size: 4 | 5 | 6 =
      mode === 'daily'
        ? (stageNumber % 3 === 0 ? 5 : 4)
        : stageNumber <= 8
          ? 4
          : stageNumber <= 16
            ? 5
            : 6;
    const level = generateVerifiedGridlockIsoLevel({
      id: stageNumber,
      name: scheduledDate ? `Daily Lock ${scheduledDate}` : undefined,
      size,
      seed,
      minPar: size === 4 ? 5 : 6,
      maxPar: size === 4 ? 14 : 16,
    });
    const { solution, ...publicLevel } = level;
    return {
      id,
      gameId,
      mode,
      stageNumber,
      scheduledDate,
      difficulty: size === 4 ? 'normal' : size === 5 ? 'hard' : 'master',
      par: level.par,
      payload: publicLevel,
      solution,
      seed,
      status: 'active',
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  if (gameId === 'brickit') {
    const payload = generateBrickItStagePayload(stageNumber, seed);
    return {
      id,
      gameId,
      mode,
      stageNumber,
      scheduledDate,
      difficulty: stageNumber <= 5 ? 'easy' : stageNumber <= 12 ? 'normal' : 'hard',
      par: payload.brickCount,
      payload,
      solution: null,
      seed,
      status: 'active',
      source,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  // galaxy-invaders
  const wavePayload = generateGalaxyInvadersWavePayload(stageNumber, seed);
  return {
    id,
    gameId,
    mode,
    stageNumber,
    scheduledDate,
    difficulty: wavePayload.isBoss ? 'boss' : stageNumber <= 4 ? 'easy' : stageNumber <= 9 ? 'normal' : 'hard',
    par: null,
    payload: wavePayload,
    solution: null,
    seed,
    status: 'active',
    source,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function rowToStoredStage(row: Record<string, unknown>): StoredGameStage {
  const parseJson = (v: unknown): unknown => {
    if (typeof v !== 'string' || !v) return null;
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  };
  return {
    id: String(row.id ?? ''),
    gameId: String(row.game_id ?? 'orbitlink') as SeedableGameId,
    mode: (row.mode === 'daily' ? 'daily' : 'practice') as StageMode,
    stageNumber: Number(row.stage_number ?? 1),
    scheduledDate: typeof row.scheduled_date === 'string' ? row.scheduled_date : null,
    difficulty: String(row.difficulty ?? 'normal'),
    par: typeof row.par === 'number' ? row.par : row.par != null ? Number(row.par) : null,
    payload: parseJson(row.payload_json),
    solution: parseJson(row.solution_json),
    seed: Number(row.seed ?? 0),
    status: (row.status === 'archived' ? 'archived' : 'active') as StageStatus,
    source: String(row.source ?? 'admin_seed'),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
  };
}

export async function seedStagesForGame(
  opts: {
    gameId: SeedableGameId;
    mode?: StageMode;
    count: number;
    startDate?: string;
    seedBase?: number;
    zoneCount?: number;
    journeyAxis?: CritterlinkJourneyAxis;
    scrollAxis?: SideScrollerScrollAxis;
    timeOfDay?: SideScrollerTimeOfDay;
    chapter?: 1 | 2 | 3 | 4;
    triggerType?: 'manual' | 'cron' | 'bootstrap';
    triggeredBy?: string;
  },
  db?: D1Database,
): Promise<StageSeedResult> {
  const mode: StageMode = opts.mode ?? 'practice';
  const count = Math.max(1, Math.min(30, Math.floor(opts.count)));
  const triggerType = opts.triggerType ?? 'manual';
  const triggeredBy = opts.triggeredBy ?? 'admin';
  const startedAt = new Date().toISOString();
  const runId = `srun_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const existingStageNumbers = new Set<number>();
  const existingDates = new Set<string>();
  let maxStageNumber = 0;

  if (db) {
    const res = await db
      .prepare('SELECT stage_number, scheduled_date FROM game_stages WHERE game_id = ? AND mode = ?')
      .bind(opts.gameId, mode)
      .all<{ stage_number: number; scheduled_date: string | null }>();
    for (const r of res.results ?? []) {
      const n = Number(r.stage_number);
      existingStageNumbers.add(n);
      if (n > maxStageNumber) maxStageNumber = n;
      if (r.scheduled_date) existingDates.add(r.scheduled_date);
    }
  } else {
    for (const st of memStages.values()) {
      if (st.gameId === opts.gameId && st.mode === mode) {
        existingStageNumbers.add(st.stageNumber);
        if (st.stageNumber > maxStageNumber) maxStageNumber = st.stageNumber;
        if (st.scheduledDate) existingDates.add(st.scheduledDate);
      }
    }
  }

  const baseSeed = opts.seedBase ?? 20261219;
  const startDate = opts.startDate ?? new Date().toISOString().slice(0, 10);
  const toInsert: StoredGameStage[] = [];
  let skippedCount = 0;

  if (mode === 'daily') {
    for (let i = 0; i < count; i++) {
      const dateKey = addUtcDays(startDate, i);
      if (existingDates.has(dateKey)) {
        skippedCount++;
        continue;
      }
      const stageNumber = dateKeyToInt(dateKey);
      if (existingStageNumbers.has(stageNumber)) {
        skippedCount++;
        continue;
      }
      const seed = hashSeed(`${opts.gameId}:daily:${dateKey}:${baseSeed}`);
      const stage = generateSingleStage(
        opts.gameId,
        'daily',
        stageNumber,
        seed,
        dateKey,
        triggerType === 'cron' ? 'cron_seed' : 'admin_seed',
        {
          zoneCount: opts.zoneCount,
          journeyAxis: opts.journeyAxis,
          scrollAxis: opts.scrollAxis,
          timeOfDay: opts.timeOfDay,
          chapter: opts.chapter,
        },
      );
      toInsert.push(stage);
      existingStageNumbers.add(stageNumber);
      existingDates.add(dateKey);
    }
  } else {
    let nextNum = maxStageNumber + 1;
    for (let i = 0; i < count; i++) {
      const stageNumber = nextNum++;
      if (existingStageNumbers.has(stageNumber)) {
        skippedCount++;
        continue;
      }
      const seed = hashSeed(`${opts.gameId}:practice:${stageNumber}:${baseSeed}`);
      const stage = generateSingleStage(
        opts.gameId,
        'practice',
        stageNumber,
        seed,
        null,
        triggerType === 'cron' ? 'cron_seed' : 'admin_seed',
        {
          zoneCount: opts.zoneCount,
          journeyAxis: opts.journeyAxis,
          scrollAxis: opts.scrollAxis,
          timeOfDay: opts.timeOfDay,
          chapter: opts.chapter,
        },
      );
      toInsert.push(stage);
      existingStageNumbers.add(stageNumber);
    }
  }

  const completedAt = new Date().toISOString();
  const status: 'success' | 'partial' | 'error' = 'success';

  if (db) {
    const statements: D1PreparedStatement[] = toInsert.map((st) =>
      db
        .prepare(
          `INSERT OR IGNORE INTO game_stages
            (id, game_id, mode, stage_number, scheduled_date, difficulty, par, payload_json, solution_json, seed, status, source, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          st.id,
          st.gameId,
          st.mode,
          st.stageNumber,
          st.scheduledDate,
          st.difficulty,
          st.par,
          JSON.stringify(st.payload),
          st.solution !== null ? JSON.stringify(st.solution) : null,
          st.seed,
          st.status,
          st.source,
          st.createdAt,
          st.updatedAt,
        ),
    );
    statements.push(
      db
        .prepare(
          `INSERT INTO stage_seed_runs
            (id, trigger_type, triggered_by, game_id, mode, requested_count, inserted_count, skipped_count, status, error_message, started_at, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          runId,
          triggerType,
          triggeredBy,
          opts.gameId,
          mode,
          count,
          toInsert.length,
          skippedCount,
          status,
          null,
          startedAt,
          completedAt,
        ),
    );
    await db.batch(statements);
  } else {
    for (const st of toInsert) {
      memStages.set(makeStageKey(st.gameId, st.mode, st.stageNumber), st);
    }
    memRuns.unshift({
      id: runId,
      triggerType,
      triggeredBy,
      gameId: opts.gameId,
      mode,
      requestedCount: count,
      insertedCount: toInsert.length,
      skippedCount,
      status,
      errorMessage: null,
      startedAt,
      completedAt,
    });
  }

  return {
    runId,
    gameId: opts.gameId,
    mode,
    requestedCount: count,
    insertedCount: toInsert.length,
    skippedCount,
    stages: toInsert,
    status,
  };
}

export async function listStagesForGame(
  opts: {
    gameId?: SeedableGameId;
    mode?: StageMode;
    status?: StageStatus | 'all';
    date?: string;
    limit?: number;
  },
  db?: D1Database,
): Promise<StoredGameStage[]> {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 50));
  const statusFilter = opts.status ?? 'active';

  if (db) {
    const clauses: string[] = [];
    const params: unknown[] = [];
    if (opts.gameId) {
      clauses.push('game_id = ?');
      params.push(opts.gameId);
    }
    if (opts.mode) {
      clauses.push('mode = ?');
      params.push(opts.mode);
    }
    if (statusFilter !== 'all') {
      clauses.push('status = ?');
      params.push(statusFilter);
    }
    if (opts.date) {
      clauses.push('scheduled_date = ?');
      params.push(opts.date);
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await db
      .prepare(`SELECT * FROM game_stages ${where} ORDER BY stage_number ASC LIMIT ?`)
      .bind(...params, limit)
      .all<Record<string, unknown>>();
    return (res.results ?? []).map(rowToStoredStage);
  }

  return Array.from(memStages.values())
    .filter((st) => {
      if (opts.gameId && st.gameId !== opts.gameId) return false;
      if (opts.mode && st.mode !== opts.mode) return false;
      if (statusFilter !== 'all' && st.status !== statusFilter) return false;
      if (opts.date && st.scheduledDate !== opts.date) return false;
      return true;
    })
    .sort((a, b) => a.stageNumber - b.stageNumber)
    .slice(0, limit);
}

export async function archiveStage(id: string, db?: D1Database): Promise<StoredGameStage | null> {
  const nowIso = new Date().toISOString();
  if (db) {
    const updated = await db
      .prepare(`UPDATE game_stages SET status = 'archived', updated_at = ? WHERE id = ?`)
      .bind(nowIso, id)
      .run();
    if (!updated.meta?.changes) return null;
    const row = await db
      .prepare('SELECT * FROM game_stages WHERE id = ? LIMIT 1')
      .bind(id)
      .first<Record<string, unknown>>();
    return row ? rowToStoredStage(row) : null;
  }

  for (const [k, st] of memStages.entries()) {
    if (st.id === id) {
      const next: StoredGameStage = { ...st, status: 'archived', updatedAt: nowIso };
      memStages.set(k, next);
      return next;
    }
  }
  return null;
}

export async function listStageSeedRuns(limit = 25, db?: D1Database): Promise<StageSeedRunLog[]> {
  if (db) {
    const res = await db
      .prepare('SELECT * FROM stage_seed_runs ORDER BY completed_at DESC LIMIT ?')
      .bind(Math.max(1, Math.min(100, limit)))
      .all<Record<string, unknown>>();
    return (res.results ?? []).map((r) => ({
      id: String(r.id ?? ''),
      triggerType: (r.trigger_type as StageSeedRunLog['triggerType']) ?? 'manual',
      triggeredBy: String(r.triggered_by ?? 'system'),
      gameId: String(r.game_id ?? 'orbitlink') as SeedableGameId,
      mode: (r.mode === 'daily' ? 'daily' : 'practice') as StageMode,
      requestedCount: Number(r.requested_count ?? 0),
      insertedCount: Number(r.inserted_count ?? 0),
      skippedCount: Number(r.skipped_count ?? 0),
      status: (r.status as StageSeedRunLog['status']) ?? 'success',
      errorMessage: typeof r.error_message === 'string' ? r.error_message : null,
      startedAt: String(r.started_at ?? ''),
      completedAt: String(r.completed_at ?? ''),
    }));
  }
  return memRuns.slice(0, limit);
}

/**
 * Daily Cloudflare Cron handler (`0 0 * * *`): maintains a rolling 14-day buffer
 * of verified, solution-baked Daily stages for `orbitlink`, `gridlock`, and `brickit`.
 * Strictly idempotent — re-running on the same day skips all existing dates.
 */
export async function runScheduledStageReplenishment(
  db?: D1Database,
  todayKey = new Date().toISOString().slice(0, 10),
  bufferDays = 14,
): Promise<StageSeedResult[]> {
  const results: StageSeedResult[] = [];
  for (const gameId of ['orbitlink', 'gridlock', 'brickit'] as const) {
    results.push(
      await seedStagesForGame(
        {
          gameId,
          mode: 'daily',
          count: bufferDays,
          startDate: todayKey,
          triggerType: 'cron',
          triggeredBy: 'cloudflare-cron',
        },
        db,
      ),
    );
  }
  return results;
}

/** Test-only helper to clear the in-memory fallback store cleanly between specs. */
export function __resetStageSeedingMemoryStore(): void {
  memStages.clear();
  memRuns.length = 0;
}

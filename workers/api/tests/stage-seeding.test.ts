import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import app, { scheduled } from '../src/index';
import { __resetStageSeedingMemoryStore } from '../src/stage-seeding';

const ADMIN_KEY = 'test-stage-admin-key';
const TEST_ENV = { ADMIN_KEY: ADMIN_KEY } as any;

describe('Automated & Scheduled Stage Seeding Pipeline', () => {
  beforeEach(() => {
    __resetStageSeedingMemoryStore();
  });

  it('validates 0034_game_stages_seed_pipeline.sql DDL structure', () => {
    const migrationPath = path.resolve(__dirname, '../../../database/migrations/0034_game_stages_seed_pipeline.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS game_stages');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS stage_seed_runs');
    expect(sql).toContain('UNIQUE(game_id, mode, stage_number)');
    expect(sql).toContain('solution_json');
    expect(sql).toContain('idx_game_stages_lookup');
    expect(sql).toContain('idx_game_stages_daily_date');
  });

  it('guards admin seed routes with 401 when unauthorized and validates bad payloads with 400', async () => {
    const unauth = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId: 'orbitlink', count: 2 }),
      },
      TEST_ENV,
    );
    expect(unauth.status).toBe(401);

    const badGame = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
        body: JSON.stringify({ gameId: 'unknown-game', count: 2 }),
      },
      TEST_ENV,
    );
    expect(badGame.status).toBe(400);

    const badCount = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
        body: JSON.stringify({ gameId: 'orbitlink', count: 999 }),
      },
      TEST_ENV,
    );
    expect(badCount.status).toBe(400);
  });

  it('seeds all 4 games with baked solutions for puzzle games and exposes them via public read endpoint', async () => {
    for (const gameId of ['orbitlink', 'gridlock', 'brickit', 'galaxy-invaders'] as const) {
      const res = await app.request(
        '/api/admin/stages/seed',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
          body: JSON.stringify({ gameId, mode: 'practice', count: 2, triggeredBy: 'vitest' }),
        },
        TEST_ENV,
      );
      expect(res.status).toBe(201);
      const data = (await res.json()) as any;
      expect(data.insertedCount).toBe(2);
      expect(data.stages).toHaveLength(2);

      if (gameId === 'orbitlink' || gameId === 'gridlock') {
        expect(data.stages[0].solution).toBeTruthy();
        expect(data.stages[0].par).toBeGreaterThan(0);
      }

      const pubRes = await app.request(`/api/games/${gameId}/stages?mode=practice&limit=10`, {}, TEST_ENV);
      expect(pubRes.status).toBe(200);
      const pubData = (await pubRes.json()) as any;
      expect(pubData.stages).toHaveLength(2);
    }

    // Archive one stage and confirm public read hides it while admin status=all shows it
    const listRes = await app.request('/api/admin/stages?gameId=orbitlink&status=all', {
      headers: { 'X-Admin-Key': ADMIN_KEY },
    }, TEST_ENV);
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as any;
    expect(listData.runs.length).toBeGreaterThanOrEqual(4);
    const targetId = listData.stages[0].id;

    const archRes = await app.request(
      `/api/admin/stages/${targetId}/archive`,
      { method: 'PATCH', headers: { 'X-Admin-Key': ADMIN_KEY } },
      TEST_ENV,
    );
    expect(archRes.status).toBe(200);

    const pubAfter = await app.request('/api/games/orbitlink/stages?mode=practice', {}, TEST_ENV);
    const pubAfterData = (await pubAfter.json()) as any;
    expect(pubAfterData.stages).toHaveLength(1);
  });

  it('keeps daily cron replenishment strictly idempotent for the 14-day buffer', async () => {
    const fakeEvent = {
      cron: '0 0 * * *',
      scheduledTime: Date.parse('2026-12-19T00:00:00.000Z'),
    } as ScheduledEvent;

    const first = await scheduled(fakeEvent, TEST_ENV);
    expect(first.ok).toBe(true);
    expect(first.stageRuns).toHaveLength(3);
    expect(first.stageRuns[0]!.insertedCount).toBe(14);
    expect(first.stageRuns[1]!.insertedCount).toBe(14);
    expect(first.stageRuns[2]!.insertedCount).toBe(14);

    // Re-running on the same day must insert 0 and skip all 14 dates
    const second = await scheduled(fakeEvent, TEST_ENV);
    expect(second.ok).toBe(true);
    expect(second.stageRuns[0]!.insertedCount).toBe(0);
    expect(second.stageRuns[0]!.skippedCount).toBe(14);
    expect(second.stageRuns[1]!.insertedCount).toBe(0);
    expect(second.stageRuns[1]!.skippedCount).toBe(14);
    expect(second.stageRuns[2]!.insertedCount).toBe(0);
    expect(second.stageRuns[2]!.skippedCount).toBe(14);
  });

  it('seeds N critterlink stages with explicit zoneCount and journeyAxis overrides', async () => {
    const res = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
        body: JSON.stringify({
          gameId: 'critterlink',
          mode: 'practice',
          count: 3,
          zoneCount: 5,
          journeyAxis: 'vertical',
          triggeredBy: 'vitest',
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      insertedCount: number;
      stages: Array<{ payload: { zones: unknown[]; journeyAxis: string }; solution: unknown[] }>;
    };
    expect(data.insertedCount).toBe(3);
    expect(data.stages).toHaveLength(3);
    for (const st of data.stages) {
      expect(st.payload.zones).toHaveLength(5);
      expect(st.payload.journeyAxis).toBe('vertical');
      expect(st.solution).toHaveLength(5);
    }
  });

  it('seeds woodland-trail vertical & night stages via admin seed endpoint', async () => {
    const res = await app.request(
      '/api/admin/stages/seed',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': ADMIN_KEY },
        body: JSON.stringify({
          gameId: 'woodland-trail',
          mode: 'practice',
          count: 2,
          scrollAxis: 'vertical',
          timeOfDay: 'night',
          chapter: 4,
          triggeredBy: 'vitest',
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(201);
    const data = (await res.json()) as {
      insertedCount: number;
      stages: Array<{ payload: { scrollAxis: string; timeOfDay: string; chapter: number } }>;
    };
    expect(data.insertedCount).toBe(2);
    for (const st of data.stages) {
      expect(st.payload.scrollAxis).toBe('vertical');
      expect(st.payload.timeOfDay).toBe('night');
      expect(st.payload.chapter).toBe(4);
    }
  });
});

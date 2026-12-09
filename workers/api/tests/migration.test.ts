import { describe, expect, it } from 'vitest';
import app from '../src/index';

describe('Tokenized Identity Migration (Phase 06 Step 5)', () => {
  it('issues a secure, single-use, origin-bound token and exchanges it atomically', async () => {
    const testPlayerId = 'player_migrate_abc123';

    // 1. Issue migration token
    const issueRes = await app.request('/api/migration/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': testPlayerId
      },
      body: JSON.stringify({
        targetOrigin: 'https://gamepad.win'
      })
    });

    expect(issueRes.status).toBe(200);
    const issueData = await issueRes.json() as any;
    expect(issueData.token).toBeDefined();
    expect(issueData.token.startsWith('migtk_')).toBe(true);
    expect(issueData.targetOrigin).toBe('https://gamepad.win');
    expect(issueData.migrationUrl).toContain(issueData.token);
    expect(issueData.expiresInSeconds).toBe(300);

    // 2. Exchange token on new origin
    const exchangeRes = await app.request('/api/migration/exchange', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        token: issueData.token
      })
    });

    expect(exchangeRes.status).toBe(200);
    const exchangeData = await exchangeRes.json() as any;
    expect(exchangeData.success).toBe(true);
    expect(exchangeData.playerId).toBe(testPlayerId);

    // 3. Replay attack prevention: re-exchanging the consumed token MUST fail
    const replayRes = await app.request('/api/migration/exchange', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        token: issueData.token
      })
    });

    expect(replayRes.status).toBe(400);
    const replayData = await replayRes.json() as any;
    expect(replayData.error).toBeDefined();
  });

  it('rejects missing or invalid migration tokens', async () => {
    const res = await app.request('/api/migration/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'invalid_token_xyz' })
    });

    expect(res.status).toBe(400);
    const data = await res.json() as any;
    expect(data.error).toBeDefined();
  });

  it('validates 0008_credits_wallet.sql migration file exists with proper DDL', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const migrationPath = path.resolve(__dirname, '../../../database/migrations/0008_credits_wallet.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS player_wallets');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS credit_ledger');
    expect(sql).toContain('balance_credits');
    expect(sql).toContain('idx_credit_ledger_player');
  });

  it('validates 0009_player_achievements.sql migration file exists with proper DDL', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const migrationPath = path.resolve(__dirname, '../../../database/migrations/0009_player_achievements.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('CREATE TABLE IF NOT EXISTS player_achievements');
    expect(sql).toContain('idx_player_award_unique');
    expect(sql).toContain('idempotency_key');
  });

  it('validates 0010_ledger_audit_immutability.sql migration file exists with proper DDL', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const migrationPath = path.resolve(__dirname, '../../../database/migrations/0010_ledger_audit_immutability.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('credit_ledger');
    expect(sql).toContain('ON DELETE RESTRICT');
    expect(sql).toContain('idx_credit_ledger_idempotency');
  });

  it('validates 0013_wallet_integrity_and_metering.sql migration file exists with proper DDL', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const migrationPath = path.resolve(__dirname, '../../../database/migrations/0013_wallet_integrity_and_metering.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);
    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('player_wallets_v2');
    expect(sql).toContain('ON DELETE RESTRICT');
    expect(sql).toContain('player_daily_practice');
    expect(sql).toContain('idx_player_daily_practice_lookup');
  });

  it('enforces contiguous D1 migration numbering with only frozen 0099 exception (T4.1)', async () => {
    const fs = await import('fs');
    const path = await import('path');
    const migrationsDir = path.resolve(__dirname, '../../../database/migrations');
    const sqlFiles = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

    expect(sqlFiles.length).toBeGreaterThan(25);
    for (const file of sqlFiles) {
      expect(file, `Invalid migration filename format: ${file}`).toMatch(/^\d{4}_[a-z0-9_]+\.sql$/);
    }

    const FROZEN_LEGACY = new Set(['0099_seed_minefield_codebreak.sql']);
    const sequential = sqlFiles.filter((f) => !FROZEN_LEGACY.has(f));
    const prefixes = sequential.map((f) => Number(f.slice(0, 4)));

    for (let i = 0; i < prefixes.length; i++) {
      expect(prefixes[i], `Contiguous migration gap at index ${i} (${sequential[i]})`).toBe(i + 1);
    }
  });
});

/**
 * Platform Brand Identity & Live Skin Domain Service (Layer 3)
 * Handles D1 persistence, atomic slot activation, rollback, and isolate caching
 * for GAMEPAD.win platform-wide skins.
 */

import type {
  ApplyBrandSkinRequestDTO,
  BrandSkinRecordDTO,
  BrandSkinSlot,
  PlatformBrandSkinsDTO,
} from '@crickiq/shared';

interface BrandSkinRow {
  id: string;
  name: string;
  slot: string;
  config_json: string;
  is_active: number;
  applied_by: string;
  updated_at: string;
}

const VALID_SLOTS: BrandSkinSlot[] = ['default', 'dark', 'light'];

// In-memory fallback for local tests without D1 + 30s edge isolate cache
const memorySkins = new Map<string, BrandSkinRecordDTO>();
let cachedState: { data: PlatformBrandSkinsDTO; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateBrandSkinCache(): void {
  cachedState = null;
}

export function clearMemoryBrandSkins(): void {
  memorySkins.clear();
  cachedState = null;
}

function normalizeSlot(slot: unknown): BrandSkinSlot {
  if (typeof slot === 'string' && VALID_SLOTS.includes(slot as BrandSkinSlot)) {
    return slot as BrandSkinSlot;
  }
  return 'default';
}

function rowToRecord(row: BrandSkinRow): BrandSkinRecordDTO | null {
  try {
    const parsed = JSON.parse(row.config_json);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: row.id,
      name: row.name,
      slot: normalizeSlot(row.slot),
      config: parsed as Record<string, unknown>,
      isActive: Boolean(row.is_active),
      appliedBy: row.applied_by || 'admin',
      updatedAt: row.updated_at,
    };
  } catch {
    return null;
  }
}

function assembleState(records: BrandSkinRecordDTO[]): PlatformBrandSkinsDTO {
  const sorted = [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const activeDefault = sorted.find((r) => r.slot === 'default' && r.isActive) ?? null;
  const activeDark = sorted.find((r) => r.slot === 'dark' && r.isActive) ?? null;
  const activeLight = sorted.find((r) => r.slot === 'light' && r.isActive) ?? null;
  const latestTimestamp = sorted[0]?.updatedAt || 'none';
  return {
    version: `${activeDefault?.id || '0'}:${activeDark?.id || '0'}:${activeLight?.id || '0'}:${latestTimestamp}`,
    activeDefault,
    activeDark,
    activeLight,
    history: sorted.slice(0, 12),
  };
}

export async function getActivePlatformBrandSkins(db?: D1Database): Promise<PlatformBrandSkinsDTO> {
  const now = Date.now();
  if (cachedState && cachedState.expiresAt > now) {
    return cachedState.data;
  }

  if (!db) {
    const data = assembleState(Array.from(memorySkins.values()));
    cachedState = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  }

  try {
    const res = await db
      .prepare(
        `SELECT id, name, slot, config_json, is_active, applied_by, updated_at
         FROM platform_brand_skins
         ORDER BY is_active DESC, updated_at DESC
         LIMIT 20`
      )
      .all<BrandSkinRow>();

    const records = (res.results || [])
      .map(rowToRecord)
      .filter((r): r is BrandSkinRecordDTO => r !== null);
    const data = assembleState(records);
    cachedState = { data, expiresAt: now + CACHE_TTL_MS };
    return data;
  } catch (err) {
    // Graceful degradation if table is not yet migrated on an environment
    console.warn('[BrandSkins] Read fallback (table may not exist yet):', err);
    return assembleState(Array.from(memorySkins.values()));
  }
}

export async function applyPlatformBrandSkin(
  db: D1Database | undefined,
  payload: ApplyBrandSkinRequestDTO
): Promise<PlatformBrandSkinsDTO> {
  if (!payload || typeof payload.name !== 'string' || !payload.name.trim()) {
    throw new Error('Skin name is required');
  }
  if (!payload.config || typeof payload.config !== 'object' || Array.isArray(payload.config)) {
    throw new Error('Valid skin config object is required');
  }

  const slot = normalizeSlot(payload.slot);
  const nowIso = new Date().toISOString();
  const safeId = (payload.id && /^[a-zA-Z0-9_-]{3,80}$/.test(payload.id))
    ? payload.id
    : `skin_${slot}_${Date.now()}`;
  const cleanName = payload.name.trim().slice(0, 80);
  const appliedBy = (payload.appliedBy || 'admin').slice(0, 64);
  const configJson = JSON.stringify(payload.config);

  if (configJson.length > 32_768) {
    throw new Error('Skin configuration payload exceeds 32KB safety limit');
  }

  if (!db) {
    for (const [k, rec] of memorySkins.entries()) {
      if (rec.slot === slot && rec.isActive) {
        memorySkins.set(k, { ...rec, isActive: false });
      }
    }
    memorySkins.set(safeId, {
      id: safeId,
      name: cleanName,
      slot,
      config: payload.config,
      isActive: true,
      appliedBy,
      updatedAt: nowIso,
    });
    invalidateBrandSkinCache();
    return getActivePlatformBrandSkins(undefined);
  }

  // Ensure table exists defensively on first write in case a local DB skipped migration
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS platform_brand_skins (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slot TEXT NOT NULL DEFAULT 'default',
        config_json TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0,
        applied_by TEXT NOT NULL DEFAULT 'admin',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();

  await db.batch([
    db.prepare(`UPDATE platform_brand_skins SET is_active = 0 WHERE slot = ?`).bind(slot),
    db
      .prepare(
        `INSERT INTO platform_brand_skins (id, name, slot, config_json, is_active, applied_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           slot = excluded.slot,
           config_json = excluded.config_json,
           is_active = 1,
           applied_by = excluded.applied_by,
           updated_at = excluded.updated_at`
      )
      .bind(safeId, cleanName, slot, configJson, appliedBy, nowIso, nowIso),
  ]);

  invalidateBrandSkinCache();
  return getActivePlatformBrandSkins(db);
}

export async function resetPlatformBrandSkin(
  db: D1Database | undefined,
  slot?: BrandSkinSlot
): Promise<PlatformBrandSkinsDTO> {
  if (!db) {
    for (const [k, rec] of memorySkins.entries()) {
      if (!slot || rec.slot === slot) {
        memorySkins.set(k, { ...rec, isActive: false });
      }
    }
    invalidateBrandSkinCache();
    return getActivePlatformBrandSkins(undefined);
  }

  try {
    if (slot) {
      await db
        .prepare(`UPDATE platform_brand_skins SET is_active = 0 WHERE slot = ?`)
        .bind(slot)
        .run();
    } else {
      await db.prepare(`UPDATE platform_brand_skins SET is_active = 0`).run();
    }
  } catch (err) {
    console.warn('[BrandSkins] Reset warning:', err);
  }

  invalidateBrandSkinCache();
  return getActivePlatformBrandSkins(db);
}

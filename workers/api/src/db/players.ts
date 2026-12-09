import type { D1Database } from '@cloudflare/workers-types';
import { memoryStore, type PlayerRecord } from './types';

/**
 * Ensures player exists in store (loading existing identity from D1 if present).
 */
export async function ensurePlayer(playerId: string, db?: D1Database): Promise<PlayerRecord> {
  let player = memoryStore.players.get(playerId);

  if (db) {
    try {
      const row = await db.prepare('SELECT * FROM players WHERE id = ? LIMIT 1').bind(playerId).first<any>();
      if (row) {
        player = {
          id: row.id,
          nickname: row.nickname,
          preferredLanguage: row.preferred_language || 'en',
          eloRating: row.elo_rating || 1200,
          isAnonymous: row.is_anonymous === 1,
          googleSub: row.google_sub || null,
          email: row.email || null,
          avatarUrl: row.avatar_url || null,
          linkedAt: row.linked_at || null,
          createdAt: row.created_at,
          updatedAt: row.updated_at
        };
        memoryStore.players.set(playerId, player);
        return player;
      }
    } catch {
      // Ignore
    }
  }

  if (!player) {
    player = {
      id: playerId,
      nickname: `Player_${playerId.slice(0, 5)}`,
      preferredLanguage: 'en',
      eloRating: 1200,
      isAnonymous: true,
      googleSub: null,
      email: null,
      avatarUrl: null,
      linkedAt: null,
      createdAt: new Date().toISOString()
    };
    memoryStore.players.set(playerId, player);
  }

  if (db) {
    try {
      const now = new Date().toISOString();
      await db
        .prepare('INSERT OR IGNORE INTO players (id, nickname, preferred_language, elo_rating, is_anonymous, created_at, updated_at) VALUES (?, ?, ?, 1200, 1, ?, ?)')
        .bind(player.id, player.nickname, player.preferredLanguage, now, now)
        .run();
    } catch {
      // Ignore
    }
  }

  return player;
}

/**
 * Checks whether a playerId is linked to a verified Google account (read-only, never creates a guest row).
 */
export async function getPlayerAuthStatus(
  playerId: string,
  db?: D1Database
): Promise<{ isGoogleAuthenticated: boolean; googleSub: string | null; nickname: string | null }> {
  if (!playerId || !/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return { isGoogleAuthenticated: false, googleSub: null, nickname: null };
  }

  if (db) {
    try {
      const row = await db
        .prepare('SELECT google_sub, is_anonymous, nickname FROM players WHERE id = ? LIMIT 1')
        .bind(playerId)
        .first<{ google_sub: string | null; is_anonymous: number; nickname: string | null }>();
      if (row) {
        const authed = Boolean(row.google_sub && row.is_anonymous === 0);
        return { isGoogleAuthenticated: authed, googleSub: row.google_sub || null, nickname: row.nickname || null };
      }
      return { isGoogleAuthenticated: false, googleSub: null, nickname: null };
    } catch {
      // fall through to memoryStore
    }
  }

  const mem = memoryStore.players.get(playerId);
  if (mem) {
    const authed = Boolean(mem.googleSub && !mem.isAnonymous);
    return { isGoogleAuthenticated: authed, googleSub: mem.googleSub || null, nickname: mem.nickname || null };
  }
  return { isGoogleAuthenticated: false, googleSub: null, nickname: null };
}

/**
 * Looks up player by Google subject identifier.
 */
export async function getPlayerByGoogleSub(googleSub: string, db?: D1Database): Promise<PlayerRecord | null> {
  if (db) {
    try {
      const row = await db
        .prepare('SELECT * FROM players WHERE google_sub = ? LIMIT 1')
        .bind(googleSub)
        .first<any>();
      if (row) {
        return {
          id: row.id,
          nickname: row.nickname,
          preferredLanguage: row.preferred_language || 'en',
          eloRating: row.elo_rating || 1200,
          isAnonymous: row.is_anonymous === 1,
          googleSub: row.google_sub,
          email: row.email,
          avatarUrl: row.avatar_url,
          linkedAt: row.linked_at,
          createdAt: row.created_at,
          updatedAt: row.updated_at
        };
      }
    } catch {
      // Ignore
    }
  }

  for (const p of memoryStore.players.values()) {
    if (p.googleSub === googleSub) return p;
  }
  return null;
}

/**
 * Links a Google account identity to an existing player profile.
 * Preserves the internal player ID as the foreign key invariant for all gameplay history.
 */
export async function linkGoogleAccount(
  playerId: string,
  profile: {
    googleSub: string;
    email?: string;
    avatarUrl?: string;
    nickname?: string;
  },
  db?: D1Database
): Promise<PlayerRecord> {
  const existingWithGoogle = await getPlayerByGoogleSub(profile.googleSub, db);

  // If another player already linked this Google identity on another device,
  // return that primary player so the client can switch identity for cross-device continuity.
  if (existingWithGoogle && existingWithGoogle.id !== playerId) {
    // Scenario C: Conflict Handling & Cross-Device Continuity
    // If the anonymous player on this device solved a puzzle today that the primary account hasn't,
    // preserve that solve for the primary account.
    const anonDailyResult = memoryStore.dailyResults.get(playerId);
    if (anonDailyResult && !memoryStore.dailyResults.has(existingWithGoogle.id)) {
      memoryStore.dailyResults.set(existingWithGoogle.id, anonDailyResult);
      const anonStreak = memoryStore.streaks.get(playerId);
      const primaryStreak = memoryStore.streaks.get(existingWithGoogle.id);
      if (anonStreak && primaryStreak && anonStreak.lastDate && anonStreak.lastDate !== primaryStreak.lastDate) {
        primaryStreak.current += 1;
        primaryStreak.max = Math.max(primaryStreak.max, primaryStreak.current);
        primaryStreak.played += 1;
        primaryStreak.wins += anonDailyResult.status === 'WON' ? 1 : 0;
        primaryStreak.lastDate = anonStreak.lastDate;
        memoryStore.streaks.set(existingWithGoogle.id, primaryStreak);
      }
    }

    if (db) {
      try {
        const anonRow = await db
          .prepare('SELECT * FROM daily_results WHERE player_id = ? ORDER BY created_at DESC LIMIT 1')
          .bind(playerId)
          .first<any>();
        if (anonRow) {
          const primaryExists = await db
            .prepare('SELECT id FROM daily_results WHERE player_id = ? AND puzzle_id = ? LIMIT 1')
            .bind(existingWithGoogle.id, anonRow.puzzle_id)
            .first<any>();
          if (!primaryExists) {
            await db
              .prepare('UPDATE daily_results SET player_id = ? WHERE id = ?')
              .bind(existingWithGoogle.id, anonRow.id)
              .run();
          }
        }
      } catch {
        // Non-blocking fallback
      }
      // Refresh updated_at so recent cross-device sign-ins surface at the top of admin views
      try {
        await db
          .prepare('UPDATE players SET updated_at = ?, avatar_url = COALESCE(?, avatar_url), email = COALESCE(?, email) WHERE id = ?')
          .bind(new Date().toISOString(), profile.avatarUrl ?? null, profile.email ?? null, existingWithGoogle.id)
          .run();
      } catch {
        // Non-blocking fallback
      }
    }

    return existingWithGoogle;
  }

  const player = await ensurePlayer(playerId, db);
  const now = new Date().toISOString();

  player.googleSub = profile.googleSub;
  if (profile.email) player.email = profile.email;
  if (profile.avatarUrl) player.avatarUrl = profile.avatarUrl;
  if (profile.nickname && (!player.nickname || player.nickname.startsWith('Player_'))) {
    player.nickname = profile.nickname.slice(0, 30);
  }
  player.isAnonymous = false;
  player.linkedAt = now;
  player.updatedAt = now;

  memoryStore.players.set(playerId, player);

  if (db) {
    try {
      await db
        .prepare(`
          UPDATE players
          SET google_sub = ?, email = ?, avatar_url = ?, is_anonymous = 0,
              nickname = ?, linked_at = ?, updated_at = ?
          WHERE id = ?
        `)
        .bind(
          player.googleSub,
          player.email,
          player.avatarUrl,
          player.nickname,
          player.linkedAt,
          now,
          playerId
        )
        .run();
    } catch (err: any) {
      throw new Error(`Failed to link Google account in database: ${err.message}`);
    }
  }

  return player;
}

/**
 * Updates player profile (nickname, preferredLanguage).
 */
export async function updatePlayerProfile(
  playerId: string,
  updates: { nickname?: string; preferredLanguage?: string; avatarUrl?: string },
  db?: D1Database
): Promise<PlayerRecord> {
  const player = await ensurePlayer(playerId, db);
  if (updates.nickname && updates.nickname.trim().length > 0) {
    const sanitized = updates.nickname.trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16);
    if (sanitized.length >= 2) {
      player.nickname = sanitized;
    }
  }
  if (updates.preferredLanguage && ['en', 'ur', 'hi'].includes(updates.preferredLanguage)) {
    player.preferredLanguage = updates.preferredLanguage;
  }
  if (updates.avatarUrl && typeof updates.avatarUrl === 'string') {
    player.avatarUrl = updates.avatarUrl.trim();
  }
  memoryStore.players.set(playerId, player);

  if (db) {
    try {
      const now = new Date().toISOString();
      await db
        .prepare('UPDATE players SET nickname = ?, preferred_language = ?, avatar_url = ?, updated_at = ? WHERE id = ?')
        .bind(player.nickname, player.preferredLanguage, player.avatarUrl, now, playerId)
        .run();
    } catch {
      try {
        const now = new Date().toISOString();
        await db
          .prepare('UPDATE players SET nickname = ?, preferred_language = ?, updated_at = ? WHERE id = ?')
          .bind(player.nickname, player.preferredLanguage, now, playerId)
          .run();
      } catch {
        // Ignore
      }
    }
  }

  return player;
}

export async function resetPlayerStreak(
  playerId: string,
  db?: D1Database
): Promise<{ current: number; max: number }> {
  const existing = memoryStore.streaks.get(playerId) ?? {
    current: 0,
    max: 0,
    played: 0,
    wins: 0,
    lastDate: null
  };
  existing.current = 0;
  memoryStore.streaks.set(playerId, existing);

  if (db) {
    try {
      await db
        .prepare('UPDATE game_player_stats SET current_streak = 0 WHERE player_id = ?')
        .bind(playerId)
        .run();
    } catch {
      // Ignore if table/record does not exist
    }
  }

  return { current: 0, max: existing.max };
}

/**
 * Sanitizes a puzzle for client delivery — NEVER LEAKS THE ANSWER!

/**
 * Retrieves player stats.
 */
export async function getPlayerStats(playerId: string, db?: D1Database) {
  const finalPlayer = await ensurePlayer(playerId, db);

  const streak = memoryStore.streaks.get(playerId) ?? {
    current: 0,
    max: 0,
    played: 0,
    wins: 0,
    lastDate: null
  };

  const dist = memoryStore.guessDistribution.get(playerId) ?? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const winRate = streak.played > 0 ? Math.round((streak.wins / streak.played) * 100) : 0;

  // Calculate career average balls per win
  let totalBallsInWins = 0;
  for (let b = 1; b <= 6; b++) {
    totalBallsInWins += (dist[b] || 0) * b;
  }
  const avgBallsPerSolve = streak.wins > 0 ? (totalBallsInWins / streak.wins).toFixed(1) : '—';

  return {
    playerId,
    nickname: finalPlayer.nickname,
    preferredLanguage: finalPlayer.preferredLanguage,
    eloRating: finalPlayer.eloRating,
    isAnonymous: finalPlayer.isAnonymous,
    googleSub: finalPlayer.googleSub || null,
    email: finalPlayer.email || null,
    avatarUrl: finalPlayer.avatarUrl || null,
    linkedAt: finalPlayer.linkedAt || null,
    currentStreak: streak.current,
    maxStreak: streak.max,
    totalPlayed: streak.played,
    totalWins: streak.wins,
    winRate,
    avgBallsPerSolve,
    guessDistribution: dist,
    lastPlayedDate: streak.lastDate
  };
}

/**
 * Safe Single-Use Tokenized Identity Migration (Phase 06 Step 5)
 * Protects player identity during cross-origin domain migration (e.g. to gamepad.win).
 * Eliminates raw player IDs in query strings.
 */
interface MigrationTokenRecord {
  token: string;
  playerId: string;
  targetOrigin: string;
  expiresAt: number;
  consumed: boolean;
  createdAt: string;
}

const migrationTokenStore = new Map<string, MigrationTokenRecord>();

export function issueMigrationToken(
  playerId: string,
  targetOrigin: string = 'https://gamepad.win'
): { token: string; targetOrigin: string; expiresAt: string; expiresInSeconds: number } {
  const token = `migtk_${crypto.randomUUID().replace(/-/g, '')}_${Math.random().toString(36).substring(2, 8)}`;
  const now = Date.now();
  const ttlMs = 5 * 60 * 1000; // 5 minutes validity
  const expiresAtMs = now + ttlMs;

  const record: MigrationTokenRecord = {
    token,
    playerId,
    targetOrigin,
    expiresAt: expiresAtMs,
    consumed: false,
    createdAt: new Date(now).toISOString()
  };

  migrationTokenStore.set(token, record);

  return {
    token,
    targetOrigin,
    expiresAt: new Date(expiresAtMs).toISOString(),
    expiresInSeconds: 300
  };
}

export function exchangeMigrationToken(
  token: string,
  _requestingOrigin?: string
): { valid: boolean; playerId?: string; error?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, error: 'Token is required.' };
  }

  const record = migrationTokenStore.get(token);
  if (!record) {
    return { valid: false, error: 'Migration token not found or already purged.' };
  }

  if (record.consumed) {
    return { valid: false, error: 'Migration token has already been consumed.' };
  }

  if (Date.now() > record.expiresAt) {
    migrationTokenStore.delete(token);
    return { valid: false, error: 'Migration token has expired.' };
  }

  // Atomically consume token - can never be replayed
  record.consumed = true;
  migrationTokenStore.delete(token);

  return {
    valid: true,
    playerId: record.playerId
  };
}


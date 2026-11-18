# GamePad Identity Schema, Account Recovery, and Moderation Specification (P6-01, P6-04, P6-05, P6-06, P6-07)

**Version:** 1.0.0  
**Phase:** P6 — Identity, Player Profile, and Account Security  
**Status:** RATIFIED  
**Governing Specs:** [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md)  

---

## 1. Identity Domain & Identifier Schema (P6-01)

GamePad enforces that **the internal player ID (`usr_...` or client UUID) is the primary key and canonical anchor** for all game statistics, streaks, wallets, and multiplayer seating. External authentication providers (Google, Apple, Guest) are identity providers mapped to this canonical entity.

```sql
-- Canonical Player Account Schema (D1 SQL)
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,                       -- usr_01HXYZ... or UUID
  username TEXT UNIQUE,                      -- 3-24 characters alphanumeric lowercase
  nickname TEXT NOT NULL,                    -- Display name
  avatar_url TEXT,                           -- Profile image or avatar identifier
  preferred_language TEXT DEFAULT 'en',      -- ISO 639-1 code ('en', 'ur', 'hi', etc.)
  elo_rating INTEGER DEFAULT 1200,           -- Competitive matchmaking rating
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'locked', 'deleted')),
  is_anonymous BOOLEAN DEFAULT 1,
  google_sub TEXT UNIQUE,                    -- External Google OAuth subject ID
  email TEXT,
  linked_at TEXT,                            -- ISO timestamp when external identity linked
  created_at TEXT DEFAULT (datetime('now')),
  last_active_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_players_google_sub ON players(google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_players_status ON players(status);
```

---

## 2. Unique Display-Name & Username Policy (P6-04)

1. **Length & Allowed Characters:**
   - Public usernames: 3 to 24 characters, regex `/^[a-z0-9_]{3,24}$/`.
   - Display nicknames: 1 to 30 characters, UTF-8 friendly, trimmed of leading/trailing whitespace.
2. **Profanity & Moderation Filter:** Usernames and display names are checked against standard blocklists before persisting.
3. **Collision Avoidance:** If an imported Google name collides with an existing registered username, an incremental suffix is automatically appended (e.g., `cricketer_2`).

---

## 3. Account Linking & Cross-Device Recovery Protocol (P6-05)

When a player signs in with Google (`POST /api/auth/google`):
1. **Scenario A (New Player):** Google sub has no prior record. The active player record is upgraded from `is_anonymous: 1` to `0`, setting `google_sub`, `email`, and `avatar_url`.
2. **Scenario B (Existing Account):** The player is already linked to this Google sub. The session token is refreshed.
3. **Scenario C (Cross-Device Continuity):** The user was playing anonymously on Device B, then signed into an existing Google account previously established on Device A.
   - The server detects `existingWithGoogle.id !== activePlayerId`.
   - Any completed solves, active streak, or earned credits on Device B from today are non-destructively migrated to `existingWithGoogle.id`.
   - The server returns `recovered: true` and the primary `existingWithGoogle` profile, allowing Device B to seamlessly hydrate the established account.

---

## 4. Moderation Flags, Risk State, and Account Suspension (P6-07)

- `active`: Standard player account with full multiplayer, wallet, and leaderboard privileges.
- `suspended`: Temporarily barred from competitive multiplayer and leaderboards due to chat abuse, offensive usernames, or suspicious command velocity. May still play offline solo puzzles.
- `locked`: Read-only access; wallet mutations and command submissions are rejected at the edge gateway.
- `deleted`: Soft-deleted upon user request under GDPR Article 17 (Right to Erasure). All external OAuth mappings and session tokens are immediately invalidated.

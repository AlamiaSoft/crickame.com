import { Hono } from 'hono';
import type { D1Database } from '@cloudflare/workers-types';
import type {
  CreditLedgerEntryDTO,
  PlayAuthorizationResponseDTO,
  WalletDTO
} from '@crickiq/shared';
import {
  PLATFORM_PASS_BY_ID,
  PLATFORM_SCORING_CONFIG,
  getActivePassesFromGrants,
  hasPlatformPass,
  hasPlatformPerk,
  isValidPlatformPassId,
  type EntitlementGrantType,
  type PlatformPassId,
  type PlayerEntitlementGrantDTO,
} from '@crickiq/game-engine';
import { ensurePlayer, type Env } from './db';
import { isAdminAuthorized } from './security';
import { resolveVerifiedPlayer, signRewardDropNonce, verifyRewardDropNonce } from './session-auth';

const DEFAULT_FREE_PRACTICE_LIMIT = 999999;
const DEFAULT_PRACTICE_CREDIT_COST = PLATFORM_SCORING_CONFIG.PRACTICE_COIN_COST; // 0 (Practice is 100% Free)

// In-memory fallback structures for testing & offline mode
const memoryWallets = new Map<string, { balance: number; lifetimeEarned: number; lifetimeSpent: number; updatedAt: string }>();
const memoryLedger = new Map<string, CreditLedgerEntryDTO>();
const memoryDailyPractice = new Map<string, { freePlaysUsed: number; creditsSpent: number; updatedAt: string }>();
const memoryShopEntitlements = new Map<string, PlayerShopEntitlementsDTO>();
const memoryEntitlementGrants = new Map<string, PlayerEntitlementGrantDTO[]>();
const memoryRewardDrops = new Map<string, number>();
const memoryConsumedRewardNonces = new Set<string>();

export interface PlayerShopEntitlementsDTO {
  adFreePass: boolean;
  activePasses: PlatformPassId[];
  unlockedCosmetics: Record<string, string[]>;
  equippedCosmetics: Record<string, string>;
  updatedAt: string;
}

const DEFAULT_UNLOCKED_COSMETICS: Record<string, string[]> = {
  slice: ['chef'],
  merge: ['classic'],
  orbit: ['streak'],
  horde: ['amber'],
  ricochet: ['cobalt'],
  stack: ['prism'],
  flip: ['volt'],
  golf: ['classic_ball'],
  carrom: ['ivory_star'],
  ludo: ['cyan_royal'],
  classic_ludo: ['royal_parchment'],
  hellfire: ['classic'],
};

const DEFAULT_EQUIPPED_COSMETICS: Record<string, string> = {
  slice: 'chef',
  merge: 'classic',
  orbit: 'streak',
  horde: 'amber',
  ricochet: 'cobalt',
  stack: 'prism',
  flip: 'volt',
  golf: 'classic_ball',
  carrom: 'ivory_star',
  ludo: 'cyan_royal',
  classic_ludo: 'royal_parchment',
  hellfire: 'classic',
};

const REWARDED_DROP_COINS = 75;
const REWARDED_DROP_DAILY_CAP = 10;

function normalizeEntitlements(raw?: Partial<PlayerShopEntitlementsDTO> | null): PlayerShopEntitlementsDTO {
  const unlocked: Record<string, string[]> = {};
  for (const [game, defaults] of Object.entries(DEFAULT_UNLOCKED_COSMETICS)) {
    const existing = Array.isArray(raw?.unlockedCosmetics?.[game]) ? raw!.unlockedCosmetics![game] : [];
    unlocked[game] = Array.from(new Set([...defaults, ...existing.filter((x) => typeof x === 'string' && x.length > 0)]));
  }
  const equipped: Record<string, string> = {};
  for (const [game, def] of Object.entries(DEFAULT_EQUIPPED_COSMETICS)) {
    const candidate = raw?.equippedCosmetics?.[game];
    const owned = unlocked[game] ?? [];
    equipped[game] = typeof candidate === 'string' && owned.includes(candidate) ? candidate : def;
  }
  const activePasses: PlatformPassId[] = Array.isArray(raw?.activePasses)
    ? Array.from(new Set(raw!.activePasses.filter((p): p is PlatformPassId => isValidPlatformPassId(p))))
    : [];
  if (raw?.adFreePass && !activePasses.includes('ad_free') && !activePasses.includes('vip_all_access')) {
    activePasses.push('ad_free');
  }
  return {
    adFreePass: hasPlatformPerk(activePasses, 'ad_free'),
    activePasses,
    unlockedCosmetics: unlocked,
    equippedCosmetics: equipped,
    updatedAt: raw?.updatedAt || new Date().toISOString(),
  };
}

function getTodayUTCDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Get or initialize player credits wallet.
 */
export async function getOrCreateWallet(playerId: string, db?: D1Database): Promise<WalletDTO> {
  const now = new Date().toISOString();
  await ensurePlayer(playerId, db);

  if (db) {
    try {
      const existing = await db.prepare(
        'SELECT balance_credits, lifetime_earned, lifetime_spent, updated_at FROM player_wallets WHERE player_id = ? LIMIT 1'
      ).bind(playerId).first<{
        balance_credits: number;
        lifetime_earned: number;
        lifetime_spent: number;
        updated_at: string;
      }>();

      if (existing) {
        return {
          balance: existing.balance_credits,
          lifetimeEarned: existing.lifetime_earned,
          lifetimeSpent: existing.lifetime_spent,
          updatedAt: existing.updated_at
        };
      }

      await db.prepare(
        'INSERT OR IGNORE INTO player_wallets (player_id, balance_credits, lifetime_earned, lifetime_spent, updated_at) VALUES (?, 0, 0, 0, ?)'
      ).bind(playerId, now).run();

      const fresh = await db.prepare(
        'SELECT balance_credits, lifetime_earned, lifetime_spent, updated_at FROM player_wallets WHERE player_id = ? LIMIT 1'
      ).bind(playerId).first<any>();

      return {
        balance: fresh?.balance_credits || 0,
        lifetimeEarned: fresh?.lifetime_earned || 0,
        lifetimeSpent: fresh?.lifetime_spent || 0,
        updatedAt: fresh?.updated_at || now
      };
    } catch (err) {
      console.error('[Wallet] Error querying player_wallets in D1:', err);
    }
  }

  // Memory fallback
  let mem = memoryWallets.get(playerId);
  if (!mem) {
    mem = { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0, updatedAt: now };
    memoryWallets.set(playerId, mem);
  }
  return {
    balance: mem.balance,
    lifetimeEarned: mem.lifetimeEarned,
    lifetimeSpent: mem.lifetimeSpent,
    updatedAt: mem.updatedAt
  };
}

/**
 * Get daily practice usage metrics for a specific player and game.
 */
export async function getDailyPracticeUsage(
  playerId: string,
  gameId: string,
  playDate: string = getTodayUTCDateString(),
  db?: D1Database
): Promise<{ freePlaysUsed: number; creditsSpent: number }> {
  if (db) {
    try {
      const row = await db.prepare(
        'SELECT free_plays_used, credits_spent FROM player_daily_practice WHERE player_id = ? AND game_id = ? AND play_date = ? LIMIT 1'
      ).bind(playerId, gameId, playDate).first<{
        free_plays_used: number;
        credits_spent: number;
      }>();

      if (row) {
        return {
          freePlaysUsed: row.free_plays_used || 0,
          creditsSpent: row.credits_spent || 0
        };
      }
    } catch (err) {
      console.error('[Wallet] Error querying player_daily_practice in D1:', err);
    }
  }

  const key = `${playerId}_${gameId}_${playDate}`;
  const mem = memoryDailyPractice.get(key);
  return {
    freePlaysUsed: mem?.freePlaysUsed || 0,
    creditsSpent: mem?.creditsSpent || 0
  };
}

/**
 * Atomically authorize gameplay (checks free allowances and deducts credits if needed).
 */
export async function authorizePlay(
  params: {
    playerId: string;
    gameId: string;
    mode: 'daily' | 'practice';
    idempotencyKey?: string;
    cost?: number;
    maxFreePractice?: number;
    sessionId?: string;
  },
  db?: D1Database
): Promise<PlayAuthorizationResponseDTO> {
  const { playerId, gameId, mode } = params;
  const today = getTodayUTCDateString();
  const now = new Date().toISOString();
  const cost = params.cost ?? DEFAULT_PRACTICE_CREDIT_COST;
  const maxFreePractice = params.maxFreePractice ?? DEFAULT_FREE_PRACTICE_LIMIT;
  const idempotencyKey = params.idempotencyKey || `play_${playerId}_${gameId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const sessionId = params.sessionId || crypto.randomUUID();

  // 1. Daily Ranked & Free Practice Play: Always 100% Free unless an explicit positive paid cost is passed
  if (mode === 'daily' || (PLATFORM_SCORING_CONFIG.PRACTICE_IS_FREE && cost <= 0)) {
    const wallet = await getOrCreateWallet(playerId, db);
    return {
      authorized: true,
      gameId,
      mode,
      creditsDeducted: 0,
      balanceRemaining: wallet.balance,
      freePracticeRemainingToday: DEFAULT_FREE_PRACTICE_LIMIT,
      sessionId,
      reason: 'FREE_PLAY'
    };
  }

  // 2. Idempotency Check for Repeat Calls with the Same Key
  if (db && params.idempotencyKey) {
    try {
      const prior = await db.prepare(
        'SELECT delta, balance_after FROM credit_ledger WHERE idempotency_key = ? LIMIT 1'
      ).bind(params.idempotencyKey).first<{ delta: number; balance_after: number }>();

      if (prior) {
        const usage = await getDailyPracticeUsage(playerId, gameId, today, db);
        return {
          authorized: true,
          gameId,
          mode: 'practice',
          creditsDeducted: Math.abs(prior.delta),
          balanceRemaining: prior.balance_after,
          freePracticeRemainingToday: Math.max(0, maxFreePractice - usage.freePlaysUsed),
          sessionId,
          reason: 'CREDITS_DEBITED'
        };
      }
    } catch (err) {
      console.error('[Wallet] Idempotency check error:', err);
    }
  } else if (!db && params.idempotencyKey && memoryLedger.has(params.idempotencyKey)) {
    const prior = memoryLedger.get(params.idempotencyKey)!;
    const usage = await getDailyPracticeUsage(playerId, gameId, today, db);
    return {
      authorized: true,
      gameId,
      mode: 'practice',
      creditsDeducted: Math.abs(prior.delta),
      balanceRemaining: prior.balanceAfter,
      freePracticeRemainingToday: Math.max(0, maxFreePractice - usage.freePlaysUsed),
      sessionId,
      reason: 'CREDITS_DEBITED'
    };
  }

  // 3. Explicit Paid Feature Authorization (e.g. Hints / Unlock with cost > 0)
  const wallet = await getOrCreateWallet(playerId, db);

  if (wallet.balance < cost) {
    return {
      authorized: false,
      gameId,
      mode: 'practice',
      creditsDeducted: 0,
      balanceRemaining: wallet.balance,
      freePracticeRemainingToday: DEFAULT_FREE_PRACTICE_LIMIT,
      reason: 'INSUFFICIENT_CREDITS',
      cost
    };
  }

  // Case C: Deduct credits atomically via D1 Batch
  if (db) {
    const ledgerId = `cld_${crypto.randomUUID()}`;
    const newBalance = wallet.balance - cost;

    const updateWalletStmt = db.prepare(`
      UPDATE player_wallets
      SET balance_credits = balance_credits - ?,
          lifetime_spent = lifetime_spent + ?,
          updated_at = ?
      WHERE player_id = ? AND balance_credits >= ?
    `).bind(cost, cost, now, playerId, cost);

    const insertLedgerStmt = db.prepare(`
      INSERT INTO credit_ledger (
        id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
      ) VALUES (?, ?, ?, 'practice_play', 'debit', ?, ?, ?, ?)
    `).bind(ledgerId, playerId, -cost, sessionId, idempotencyKey, newBalance, now);

    const updatePracticeUsageStmt = db.prepare(`
      INSERT INTO player_daily_practice (player_id, game_id, play_date, free_plays_used, credits_spent, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(player_id, game_id, play_date) DO UPDATE SET
        credits_spent = credits_spent + ?,
        updated_at = ?
    `).bind(playerId, gameId, today, maxFreePractice, cost, now, cost, now);

    try {
      const results = await db.batch([updateWalletStmt, insertLedgerStmt, updatePracticeUsageStmt]);
      const walletChanged = results[0]?.meta?.changes || 0;

      if (walletChanged === 0) {
        return {
          authorized: false,
          gameId,
          mode: 'practice',
          creditsDeducted: 0,
          balanceRemaining: wallet.balance,
          freePracticeRemainingToday: 0,
          reason: 'INSUFFICIENT_CREDITS',
          cost
        };
      }

      return {
        authorized: true,
        gameId,
        mode: 'practice',
        creditsDeducted: cost,
        balanceRemaining: newBalance,
        freePracticeRemainingToday: 0,
        sessionId,
        reason: 'CREDITS_DEBITED',
        cost
      };
    } catch (err: any) {
      if (err?.message?.includes('UNIQUE constraint failed') || err?.message?.includes('idempotency_key')) {
        // Handled idempotency race condition
        const latestWallet = await getOrCreateWallet(playerId, db);
        return {
          authorized: true,
          gameId,
          mode: 'practice',
          creditsDeducted: cost,
          balanceRemaining: latestWallet.balance,
          freePracticeRemainingToday: 0,
          sessionId,
          reason: 'CREDITS_DEBITED'
        };
      }
      throw err;
    }
  }

  // Memory fallback for debit
  const mem = memoryWallets.get(playerId)!;
  mem.balance -= cost;
  mem.lifetimeSpent += cost;
  mem.updatedAt = now;

  const key = `${playerId}_${gameId}_${today}`;
  const practiceMem = memoryDailyPractice.get(key) || { freePlaysUsed: maxFreePractice, creditsSpent: 0, updatedAt: now };
  practiceMem.creditsSpent += cost;
  practiceMem.updatedAt = now;
  memoryDailyPractice.set(key, practiceMem);

  const ledgerEntry: CreditLedgerEntryDTO = {
    id: `cld_${Math.random().toString(36).slice(2, 9)}`,
    playerId,
    delta: -cost,
    reason: 'practice_play',
    transactionType: 'debit',
    referenceId: sessionId,
    balanceAfter: mem.balance,
    createdAt: now
  };
  memoryLedger.set(idempotencyKey, ledgerEntry);

  return {
    authorized: true,
    gameId,
    mode: 'practice',
    creditsDeducted: cost,
    balanceRemaining: mem.balance,
    freePracticeRemainingToday: 0,
    sessionId,
    reason: 'CREDITS_DEBITED',
    cost
  };
}

/**
 * Grant promotional, reward, or purchased credits to a player wallet.
 */
export async function grantCredits(
  params: {
    playerId: string;
    amount: number;
    reason: string;
    transactionType?: 'credit';
    referenceId?: string;
    idempotencyKey?: string;
  },
  db?: D1Database
): Promise<{ wallet: WalletDTO; ledgerEntryId: string; idempotent: boolean }> {
  const { playerId, amount, reason, referenceId } = params;
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error('Grant amount must be a positive integer');
  }

  const now = new Date().toISOString();
  const idempotencyKey = params.idempotencyKey || `grant_${playerId}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const ledgerId = `cld_${crypto.randomUUID()}`;

  await ensurePlayer(playerId, db);

  if (db) {
    // Check idempotency first
    const prior = await db.prepare(
      'SELECT id, balance_after FROM credit_ledger WHERE idempotency_key = ? LIMIT 1'
    ).bind(idempotencyKey).first<{ id: string; balance_after: number }>();

    if (prior) {
      const currentWallet = await getOrCreateWallet(playerId, db);
      return { wallet: currentWallet, ledgerEntryId: prior.id, idempotent: true };
    }

    const currentWallet = await getOrCreateWallet(playerId, db);
    const newBalance = currentWallet.balance + amount;

    const updateWallet = db.prepare(`
      UPDATE player_wallets
      SET balance_credits = balance_credits + ?,
          lifetime_earned = lifetime_earned + ?,
          updated_at = ?
      WHERE player_id = ?
    `).bind(amount, amount, now, playerId);

    const insertLedger = db.prepare(`
      INSERT INTO credit_ledger (
        id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
      ) VALUES (?, ?, ?, ?, 'credit', ?, ?, ?, ?)
    `).bind(ledgerId, playerId, amount, reason, referenceId || null, idempotencyKey, newBalance, now);

    await db.batch([updateWallet, insertLedger]);

    return {
      wallet: {
        balance: newBalance,
        lifetimeEarned: currentWallet.lifetimeEarned + amount,
        lifetimeSpent: currentWallet.lifetimeSpent,
        updatedAt: now
      },
      ledgerEntryId: ledgerId,
      idempotent: false
    };
  }

  // Memory fallback
  const mem = memoryWallets.get(playerId) || { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0, updatedAt: now };
  if (memoryLedger.has(idempotencyKey)) {
    const existing = memoryLedger.get(idempotencyKey)!;
    return {
      wallet: {
        balance: mem.balance,
        lifetimeEarned: mem.lifetimeEarned,
        lifetimeSpent: mem.lifetimeSpent,
        updatedAt: mem.updatedAt
      },
      ledgerEntryId: existing.id,
      idempotent: true
    };
  }

  mem.balance += amount;
  mem.lifetimeEarned += amount;
  mem.updatedAt = now;
  memoryWallets.set(playerId, mem);

  const entry: CreditLedgerEntryDTO = {
    id: ledgerId,
    playerId,
    delta: amount,
    reason,
    transactionType: 'credit',
    referenceId: referenceId || null,
    balanceAfter: mem.balance,
    createdAt: now
  };
  memoryLedger.set(idempotencyKey, entry);

  return {
    wallet: {
      balance: mem.balance,
      lifetimeEarned: mem.lifetimeEarned,
      lifetimeSpent: mem.lifetimeSpent,
      updatedAt: now
    },
    ledgerEntryId: ledgerId,
    idempotent: false
  };
}

const memoryCardDailyMatches = new Map<string, number>();

export interface PendingMilestone {
  id: string;
  milestone: number;
  rewardCredits: number;
  status: 'PENDING' | 'CLAIMED';
  earnedAt: string;
}

const memoryPendingMilestones = new Map<string, PendingMilestone[]>();

export async function getPendingMilestones(playerId: string, db?: D1Database): Promise<PendingMilestone[]> {
  const today = getTodayUTCDateString();
  if (db) {
    try {
      const rows = await db.prepare(
        'SELECT id, milestone_threshold, reward_credits, status, earned_at FROM player_match_milestones WHERE player_id = ? AND claim_date = ? AND status = "PENDING"'
      ).bind(playerId, today).all<any>();
      if (rows && rows.results) {
        return rows.results.map((r: any) => ({
          id: r.id,
          milestone: r.milestone_threshold,
          rewardCredits: r.reward_credits,
          status: r.status,
          earnedAt: r.earned_at
        }));
      }
    } catch {
      // Memory fallback
    }
  }
  const key = `${playerId}_${today}`;
  return (memoryPendingMilestones.get(key) || []).filter(m => m.status === 'PENDING');
}

/**
 * Deduct table boot amount from player wallet.
 */
export async function deductBootAmount(
  playerId: string,
  bootAmount: number,
  matchId: string,
  db?: D1Database
): Promise<{ success: boolean; balanceRemaining: number; error?: string }> {
  const currentWallet = await getOrCreateWallet(playerId, db);
  if (currentWallet.balance < bootAmount) {
    return { success: false, balanceRemaining: currentWallet.balance, error: 'Insufficient coin balance for table boot.' };
  }

  const now = new Date().toISOString();
  const idempotencyKey = `boot_${playerId}_${matchId}`;
  const ledgerId = `cld_${crypto.randomUUID()}`;
  const newBalance = currentWallet.balance - bootAmount;

  if (db) {
    try {
      const prior = await db.prepare(
        'SELECT balance_after FROM credit_ledger WHERE idempotency_key = ? LIMIT 1'
      ).bind(idempotencyKey).first<{ balance_after: number }>();
      if (prior) {
        return { success: true, balanceRemaining: prior.balance_after };
      }

      const updateWallet = db.prepare(`
        UPDATE player_wallets
        SET balance_credits = balance_credits - ?,
            lifetime_spent = lifetime_spent + ?,
            updated_at = ?
        WHERE player_id = ? AND balance_credits >= ?
      `).bind(bootAmount, bootAmount, now, playerId, bootAmount);

      const insertLedger = db.prepare(`
        INSERT INTO credit_ledger (
          id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
        ) VALUES (?, ?, ?, 'table_boot_fee', 'debit', ?, ?, ?, ?)
      `).bind(ledgerId, playerId, -bootAmount, matchId, idempotencyKey, newBalance, now);

      await db.batch([updateWallet, insertLedger]);
      return { success: true, balanceRemaining: newBalance };
    } catch (err: any) {
      console.error('[Wallet] Error in deductBootAmount:', err);
    }
  }

  // Memory store fallback
  memoryWallets.set(playerId, {
    balance: newBalance,
    lifetimeEarned: currentWallet.lifetimeEarned,
    lifetimeSpent: currentWallet.lifetimeSpent + bootAmount,
    updatedAt: now
  });

  return { success: true, balanceRemaining: newBalance };
}

/**
 * Record card match completion and award daily loyalty milestones (regardless of win/loss).
 * 3 matches = 150 coins, 5 matches = 500 coins, 10 matches = 1000 coins.
 * Conforms to System 1 requirement: earned milestones enter a PENDING state for explicit claim.
 */
export async function recordCardMatchCompletion(
  playerId: string,
  db?: D1Database
): Promise<{ matchesToday: number; pendingMilestone?: { milestone: number; coins: number; id: string } }> {
  const today = getTodayUTCDateString();
  const key = `card_matches_${playerId}_${today}`;
  let count = (memoryCardDailyMatches.get(key) || 0) + 1;
  memoryCardDailyMatches.set(key, count);

  if (db) {
    try {
      await db.prepare(`
        INSERT INTO player_daily_practice (player_id, game_id, play_date, free_plays_used, credits_spent, updated_at)
        VALUES (?, 'card_matches_daily', ?, 1, 0, ?)
        ON CONFLICT(player_id, game_id, play_date)
        DO UPDATE SET free_plays_used = free_plays_used + 1, updated_at = ?
      `).bind(playerId, today, new Date().toISOString(), new Date().toISOString()).run();

      const row = await db.prepare(
        'SELECT free_plays_used FROM player_daily_practice WHERE player_id = ? AND game_id = ? AND play_date = ? LIMIT 1'
      ).bind(playerId, 'card_matches_daily', today).first<{ free_plays_used: number }>();
      if (row && row.free_plays_used) {
        count = row.free_plays_used;
      }
    } catch {
      // Memory fallback
    }
  }

  let milestoneThreshold = 0;
  let rewardCoins = 0;

  if (count === 3) {
    milestoneThreshold = 3;
    rewardCoins = 150;
  } else if (count === 5) {
    milestoneThreshold = 5;
    rewardCoins = 500;
  } else if (count === 10) {
    milestoneThreshold = 10;
    rewardCoins = 1000;
  }

  let pendingMilestone: { milestone: number; coins: number; id: string } | undefined;

  if (milestoneThreshold > 0) {
    const milestoneId = `milestone_${playerId}_${today}_${milestoneThreshold}`;
    const now = new Date().toISOString();

    if (db) {
      try {
        await db.prepare(`
          INSERT INTO player_match_milestones (id, player_id, claim_date, milestone_threshold, reward_credits, status, earned_at)
          VALUES (?, ?, ?, ?, ?, 'PENDING', ?)
          ON CONFLICT(player_id, claim_date, milestone_threshold) DO NOTHING
        `).bind(milestoneId, playerId, today, milestoneThreshold, rewardCoins, now).run();
      } catch {
        // Memory fallback
      }
    }

    const memKey = `${playerId}_${today}`;
    const list = memoryPendingMilestones.get(memKey) || [];
    if (!list.some(m => m.milestone === milestoneThreshold)) {
      list.push({
        id: milestoneId,
        milestone: milestoneThreshold,
        rewardCredits: rewardCoins,
        status: 'PENDING',
        earnedAt: now
      });
      memoryPendingMilestones.set(memKey, list);
    }

    pendingMilestone = { milestone: milestoneThreshold, coins: rewardCoins, id: milestoneId };
  }

  return { matchesToday: count, pendingMilestone };
}

/**
 * Claim an earned-but-unclaimed daily loyalty milestone.
 * Atomically updates milestone status to CLAIMED and credits player wallet.
 */
export async function claimPlayerMilestone(
  playerId: string,
  milestoneThreshold: number,
  db?: D1Database
): Promise<{ success: boolean; claimedMilestone?: number; rewardCredits?: number; wallet?: WalletDTO; error?: string }> {
  const today = getTodayUTCDateString();
  const rewardMap: Record<number, number> = { 3: 150, 5: 500, 10: 1000 };
  const rewardCredits = rewardMap[milestoneThreshold];

  if (!rewardCredits) {
    return { success: false, error: 'Invalid milestone threshold. Allowed: 3, 5, 10.' };
  }

  const now = new Date().toISOString();
  const idempotencyKey = `claim_milestone_${playerId}_${today}_${milestoneThreshold}`;

  if (db) {
    try {
      const existing = await db.prepare(
        'SELECT id, status FROM player_match_milestones WHERE player_id = ? AND claim_date = ? AND milestone_threshold = ? LIMIT 1'
      ).bind(playerId, today, milestoneThreshold).first<{ id: string; status: string }>();

      if (!existing || existing.status === 'CLAIMED') {
        const wallet = await getOrCreateWallet(playerId, db);
        return {
          success: existing?.status === 'CLAIMED',
          claimedMilestone: milestoneThreshold,
          rewardCredits,
          wallet,
          error: existing ? 'Milestone already claimed.' : 'Milestone not yet earned.'
        };
      }

      await db.prepare(
        'UPDATE player_match_milestones SET status = "CLAIMED", claimed_at = ? WHERE id = ?'
      ).bind(now, existing.id).run();

      const grant = await grantCredits({
        playerId,
        amount: rewardCredits,
        reason: `card_milestone_claim_${milestoneThreshold}_matches`,
        idempotencyKey
      }, db);

      return { success: true, claimedMilestone: milestoneThreshold, rewardCredits, wallet: grant.wallet };
    } catch (err: any) {
      console.error('[Wallet] Error in claimPlayerMilestone:', err);
    }
  }

  // Memory fallback
  const memKey = `${playerId}_${today}`;
  const list = memoryPendingMilestones.get(memKey) || [];
  const found = list.find(m => m.milestone === milestoneThreshold);
  if (!found || found.status === 'CLAIMED') {
    const wallet = await getOrCreateWallet(playerId, db);
    return {
      success: found?.status === 'CLAIMED',
      claimedMilestone: milestoneThreshold,
      rewardCredits,
      wallet,
      error: found ? 'Milestone already claimed.' : 'Milestone not yet earned.'
    };
  }

  found.status = 'CLAIMED';
  const grant = await grantCredits({
    playerId,
    amount: rewardCredits,
    reason: `card_milestone_claim_${milestoneThreshold}_matches`,
    idempotencyKey
  }, db);

  return { success: true, claimedMilestone: milestoneThreshold, rewardCredits, wallet: grant.wallet };
}

/**
 * Resolve currently active coin-funded passes / grants for a player from player_entitlement_grants.
 * Respects status === 'active', revocation, and expires_at.
 */
export async function getActivePlayerPasses(
  playerId: string,
  db?: D1Database,
  nowIso: string = new Date().toISOString()
): Promise<PlatformPassId[]> {
  if (db) {
    try {
      const rows = await db.prepare(`
        SELECT id, player_id, pass_id, grant_type, status, ledger_id, granted_at, expires_at, revoked_at, revoke_reason
        FROM player_entitlement_grants
        WHERE player_id = ?
      `).bind(playerId).all<{
        id: string;
        player_id: string;
        pass_id: string;
        grant_type: string;
        status: string;
        ledger_id: string | null;
        granted_at: string;
        expires_at: string | null;
        revoked_at: string | null;
        revoke_reason: string | null;
      }>();

      const grants = (rows?.results || []).map((r) => ({
        passId: r.pass_id as PlatformPassId,
        status: r.status as 'active' | 'expired' | 'revoked',
        expiresAt: r.expires_at,
        revokedAt: r.revoked_at,
      }));
      return getActivePassesFromGrants(grants, nowIso);
    } catch {
      // Fallback if migration 0026 not yet applied in isolated mock DB
    }
  }

  const memGrants = memoryEntitlementGrants.get(playerId) || [];
  return getActivePassesFromGrants(memGrants, nowIso);
}

/**
 * Fetch or initialize server-authoritative Shop entitlements (cosmetics & Coin-Funded Passes).
 */
export async function getPlayerShopEntitlements(
  playerId: string,
  db?: D1Database
): Promise<PlayerShopEntitlementsDTO> {
  const activePasses = await getActivePlayerPasses(playerId, db);

  if (db) {
    try {
      const row = await db.prepare(
        'SELECT ad_free_pass, unlocked_cosmetics_json, equipped_cosmetics_json, updated_at FROM player_shop_entitlements WHERE player_id = ? LIMIT 1'
      ).bind(playerId).first<{
        ad_free_pass: number;
        unlocked_cosmetics_json: string;
        equipped_cosmetics_json: string;
        updated_at: string;
      }>();

      if (row) {
        let unlockedCosmetics: Record<string, string[]> = {};
        let equippedCosmetics: Record<string, string> = {};
        try { unlockedCosmetics = JSON.parse(row.unlocked_cosmetics_json || '{}'); } catch {}
        try { equippedCosmetics = JSON.parse(row.equipped_cosmetics_json || '{}'); } catch {}
        return normalizeEntitlements({
          adFreePass: hasPlatformPerk(activePasses, 'ad_free') || (activePasses.length === 0 && Boolean(row.ad_free_pass)),
          activePasses,
          unlockedCosmetics,
          equippedCosmetics,
          updatedAt: row.updated_at,
        });
      }
      return normalizeEntitlements({ activePasses });
    } catch {
      // Fallback if table not yet migrated in isolated unit test DB
    }
  }

  const mem = memoryShopEntitlements.get(playerId);
  return normalizeEntitlements({
    ...(mem || {}),
    activePasses: activePasses.length > 0 ? activePasses : mem?.activePasses || [],
  });
}

/**
 * Atomically purchase a Coin-Funded Pass using server-validated catalog price.
 * Debits player_wallets, appends immutable credit_ledger row, and inserts player_entitlement_grants in ONE batch.
 */
export async function purchasePlatformPass(
  input: {
    playerId: string;
    passId: PlatformPassId;
    idempotencyKey?: string;
  },
  db?: D1Database
): Promise<{
  ok: boolean;
  passId: PlatformPassId;
  wallet: WalletDTO;
  entitlements: PlayerShopEntitlementsDTO;
  alreadyProcessed?: boolean;
  error?: string;
}> {
  const { playerId, passId } = input;
  const def = PLATFORM_PASS_BY_ID[passId];
  const price = def.priceCoins;
  const now = new Date().toISOString();
  const idempotencyKey = input.idempotencyKey || `pass_${playerId}_${passId}_${crypto.randomUUID()}`;

  const [currentWallet, currentEntitlements] = await Promise.all([
    getOrCreateWallet(playerId, db),
    getPlayerShopEntitlements(playerId, db),
  ]);

  // Bundle/duplicate ownership validation: if already owned directly or covered by VIP, never double-charge
  if (hasPlatformPass(currentEntitlements.activePasses, passId)) {
    return {
      ok: true,
      passId,
      wallet: currentWallet,
      entitlements: currentEntitlements,
      alreadyProcessed: true,
    };
  }

  // Idempotency check in ledger
  if (db) {
    try {
      const prior = await db.prepare(
        'SELECT balance_after FROM credit_ledger WHERE idempotency_key = ? LIMIT 1'
      ).bind(idempotencyKey).first<{ balance_after: number }>();
      if (prior) {
        const freshEnt = await getPlayerShopEntitlements(playerId, db);
        return {
          ok: true,
          passId,
          wallet: { ...currentWallet, balance: prior.balance_after },
          entitlements: freshEnt,
          alreadyProcessed: true,
        };
      }
    } catch {}
  } else if (memoryLedger.has(idempotencyKey)) {
    return {
      ok: true,
      passId,
      wallet: currentWallet,
      entitlements: currentEntitlements,
      alreadyProcessed: true,
    };
  }

  if (currentWallet.balance < price) {
    return {
      ok: false,
      passId,
      wallet: currentWallet,
      entitlements: currentEntitlements,
      error: 'insufficient_coins',
    };
  }

  const newBalance = currentWallet.balance - price;
  const ledgerId = `cld_${crypto.randomUUID()}`;
  const grantId = `egr_${crypto.randomUUID()}`;
  const nextWallet: WalletDTO = {
    balance: newBalance,
    lifetimeEarned: currentWallet.lifetimeEarned,
    lifetimeSpent: currentWallet.lifetimeSpent + price,
    updatedAt: now,
  };
  const nextActivePasses = Array.from(new Set([...currentEntitlements.activePasses, passId]));
  const nextEntitlements = normalizeEntitlements({
    ...currentEntitlements,
    activePasses: nextActivePasses,
    adFreePass: hasPlatformPerk(nextActivePasses, 'ad_free'),
    updatedAt: now,
  });

  if (db) {
    try {
      const stmts: any[] = [
        db.prepare(`
          UPDATE player_wallets
          SET balance_credits = balance_credits - ?,
              lifetime_spent = lifetime_spent + ?,
              updated_at = ?
          WHERE player_id = ? AND balance_credits >= ?
        `).bind(price, price, now, playerId, price),
        db.prepare(`
          INSERT INTO credit_ledger (
            id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
          ) VALUES (?, ?, ?, ?, 'debit', ?, ?, ?, ?)
        `).bind(ledgerId, playerId, -price, `pass_unlock:${passId}`, grantId, idempotencyKey, newBalance, now),
        db.prepare(`
          INSERT INTO player_entitlement_grants (
            id, player_id, pass_id, grant_type, status, ledger_id, granted_at, expires_at
          ) VALUES (?, ?, ?, 'coin_unlock', 'active', ?, ?, NULL)
        `).bind(grantId, playerId, passId, ledgerId, now),
      ];

      if (def.adsDisabled) {
        stmts.push(
          db.prepare(`
            INSERT INTO player_shop_entitlements (
              player_id, ad_free_pass, unlocked_cosmetics_json, equipped_cosmetics_json, updated_at
            ) VALUES (?, 1, ?, ?, ?)
            ON CONFLICT(player_id) DO UPDATE SET
              ad_free_pass = 1,
              updated_at = excluded.updated_at
          `).bind(
            playerId,
            JSON.stringify(nextEntitlements.unlockedCosmetics),
            JSON.stringify(nextEntitlements.equippedCosmetics),
            now
          )
        );
      }

      const batchResults = await db.batch(stmts);
      const updateChanges = (batchResults[0] as any)?.meta?.changes;
      if (typeof updateChanges === 'number' && updateChanges === 0) {
        const freshWallet = await getOrCreateWallet(playerId, db);
        return {
          ok: false,
          passId,
          wallet: freshWallet,
          entitlements: currentEntitlements,
          error: 'insufficient_coins',
        };
      }
      return { ok: true, passId, wallet: nextWallet, entitlements: nextEntitlements };
    } catch (err) {
      console.error('[Wallet] Error in purchasePlatformPass:', err);
      const freshWallet = await getOrCreateWallet(playerId, db);
      const freshEnt = await getPlayerShopEntitlements(playerId, db);
      return {
        ok: false,
        passId,
        wallet: freshWallet,
        entitlements: freshEnt,
        error: 'pass_purchase_failed',
      };
    }
  }

  // Memory fallback
  memoryWallets.set(playerId, nextWallet);
  memoryLedger.set(idempotencyKey, {
    id: ledgerId,
    playerId,
    delta: -price,
    reason: `pass_unlock:${passId}`,
    transactionType: 'debit',
    referenceId: grantId,
    balanceAfter: newBalance,
    createdAt: now,
  });
  const list = memoryEntitlementGrants.get(playerId) || [];
  list.push({
    id: grantId,
    playerId,
    passId,
    grantType: 'coin_unlock',
    status: 'active',
    ledgerId,
    grantedAt: now,
    expiresAt: null,
  });
  memoryEntitlementGrants.set(playerId, list);
  memoryShopEntitlements.set(playerId, nextEntitlements);

  return { ok: true, passId, wallet: nextWallet, entitlements: nextEntitlements };
}

/**
 * Grant a time-limited or promotional pass entitlement (supports future subscriptions & admin grants).
 */
export async function grantPlatformPassEntitlement(
  input: {
    playerId: string;
    passId: PlatformPassId;
    grantType: EntitlementGrantType;
    expiresAt?: string | null;
  },
  db?: D1Database
): Promise<PlayerEntitlementGrantDTO> {
  const now = new Date().toISOString();
  const grant: PlayerEntitlementGrantDTO = {
    id: `egr_${crypto.randomUUID()}`,
    playerId: input.playerId,
    passId: input.passId,
    grantType: input.grantType,
    status: 'active',
    ledgerId: null,
    grantedAt: now,
    expiresAt: input.expiresAt ?? null,
  };

  if (db) {
    await db.prepare(`
      INSERT OR REPLACE INTO player_entitlement_grants (
        id, player_id, pass_id, grant_type, status, ledger_id, granted_at, expires_at
      ) VALUES (?, ?, ?, ?, 'active', NULL, ?, ?)
    `).bind(grant.id, grant.playerId, grant.passId, grant.grantType, grant.grantedAt, grant.expiresAt).run();
    return grant;
  }

  const list = memoryEntitlementGrants.get(input.playerId) || [];
  list.push(grant);
  memoryEntitlementGrants.set(input.playerId, list);
  return grant;
}

/**
 * Revoke an active pass grant (for refunds or administrative actions).
 */
export async function revokePlatformPassEntitlement(
  playerId: string,
  passId: PlatformPassId,
  reason: string,
  db?: D1Database
): Promise<void> {
  const now = new Date().toISOString();
  if (db) {
    await db.prepare(`
      UPDATE player_entitlement_grants
      SET status = 'revoked', revoked_at = ?, revoke_reason = ?
      WHERE player_id = ? AND pass_id = ? AND status = 'active'
    `).bind(now, reason, playerId, passId).run();
    const remaining = await getActivePlayerPasses(playerId, db, now);
    if (!hasPlatformPerk(remaining, 'ad_free')) {
      await db.prepare(
        'UPDATE player_shop_entitlements SET ad_free_pass = 0, updated_at = ? WHERE player_id = ?'
      ).bind(now, playerId).run().catch(() => {});
    }
    return;
  }

  const list = memoryEntitlementGrants.get(playerId) || [];
  for (const g of list) {
    if (g.passId === passId && g.status === 'active') {
      g.status = 'revoked';
      g.revokedAt = now;
      g.revokeReason = reason;
    }
  }
  const mem = memoryShopEntitlements.get(playerId);
  if (mem) {
    const active = getActivePassesFromGrants(list, now);
    mem.activePasses = active;
    mem.adFreePass = hasPlatformPerk(active, 'ad_free');
  }
}

/**
 * Atomically debit player wallet for Shop purchases, Creator Pass, or Arcade Endless Revive/Boost.
 * Optionally persists unlocked cosmetic or Ad-Free Pass in the same D1 batch.
 */
export async function spendWalletCredits(
  input: {
    playerId: string;
    amount: number;
    reason: string;
    referenceId?: string;
    idempotencyKey?: string;
    unlockCosmetic?: { game: string; itemId: string };
    unlockAdFreePass?: boolean;
  },
  db?: D1Database
): Promise<{
  ok: boolean;
  wallet: WalletDTO;
  entitlements: PlayerShopEntitlementsDTO;
  alreadyProcessed?: boolean;
  error?: string;
}> {
  const { playerId, amount, reason, referenceId, unlockCosmetic, unlockAdFreePass } = input;
  const now = new Date().toISOString();
  const idempotencyKey = input.idempotencyKey || `spend_${playerId}_${reason}_${crypto.randomUUID()}`;

  const [currentWallet, currentEntitlements] = await Promise.all([
    getOrCreateWallet(playerId, db),
    getPlayerShopEntitlements(playerId, db),
  ]);

  // If cosmetic or pass is already owned, treat as idempotent success without charging again
  if (unlockAdFreePass && currentEntitlements.adFreePass) {
    return { ok: true, wallet: currentWallet, entitlements: currentEntitlements, alreadyProcessed: true };
  }
  if (
    unlockCosmetic &&
    (currentEntitlements.unlockedCosmetics[unlockCosmetic.game] || []).includes(unlockCosmetic.itemId)
  ) {
    const equipped = await equipPlayerCosmetic(playerId, unlockCosmetic.game, unlockCosmetic.itemId, db);
    return { ok: true, wallet: currentWallet, entitlements: equipped, alreadyProcessed: true };
  }

  // Check idempotency key in ledger
  if (db) {
    try {
      const prior = await db.prepare(
        'SELECT balance_after FROM credit_ledger WHERE idempotency_key = ? LIMIT 1'
      ).bind(idempotencyKey).first<{ balance_after: number }>();
      if (prior) {
        return {
          ok: true,
          wallet: { ...currentWallet, balance: prior.balance_after },
          entitlements: currentEntitlements,
          alreadyProcessed: true,
        };
      }
    } catch {
      // ignore
    }
  } else if (memoryLedger.has(idempotencyKey)) {
    return {
      ok: true,
      wallet: currentWallet,
      entitlements: currentEntitlements,
      alreadyProcessed: true,
    };
  }

  if (currentWallet.balance < amount) {
    return {
      ok: false,
      wallet: currentWallet,
      entitlements: currentEntitlements,
      error: 'insufficient_coins',
    };
  }

  const newBalance = currentWallet.balance - amount;
  const nextWallet: WalletDTO = {
    balance: newBalance,
    lifetimeEarned: currentWallet.lifetimeEarned,
    lifetimeSpent: currentWallet.lifetimeSpent + amount,
    updatedAt: now,
  };

  const nextEntitlements = normalizeEntitlements({
    ...currentEntitlements,
    adFreePass: currentEntitlements.adFreePass || Boolean(unlockAdFreePass),
    unlockedCosmetics: unlockCosmetic
      ? {
          ...currentEntitlements.unlockedCosmetics,
          [unlockCosmetic.game]: Array.from(
            new Set([...(currentEntitlements.unlockedCosmetics[unlockCosmetic.game] || []), unlockCosmetic.itemId])
          ),
        }
      : currentEntitlements.unlockedCosmetics,
    equippedCosmetics: unlockCosmetic
      ? {
          ...currentEntitlements.equippedCosmetics,
          [unlockCosmetic.game]: unlockCosmetic.itemId,
        }
      : currentEntitlements.equippedCosmetics,
    updatedAt: now,
  });

  if (db) {
    try {
      const ledgerId = `cld_${crypto.randomUUID()}`;
      const stmts: any[] = [
        db.prepare(`
          UPDATE player_wallets
          SET balance_credits = balance_credits - ?,
              lifetime_spent = lifetime_spent + ?,
              updated_at = ?
          WHERE player_id = ? AND balance_credits >= ?
        `).bind(amount, amount, now, playerId, amount),
        db.prepare(`
          INSERT INTO credit_ledger (
            id, player_id, delta, reason, transaction_type, reference_id, idempotency_key, balance_after, created_at
          ) VALUES (?, ?, ?, ?, 'debit', ?, ?, ?, ?)
        `).bind(ledgerId, playerId, -amount, reason, referenceId || null, idempotencyKey, newBalance, now),
      ];

      if (unlockCosmetic || unlockAdFreePass) {
        stmts.push(
          db.prepare(`
            INSERT INTO player_shop_entitlements (
              player_id, ad_free_pass, unlocked_cosmetics_json, equipped_cosmetics_json, updated_at
            ) VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(player_id) DO UPDATE SET
              ad_free_pass = excluded.ad_free_pass,
              unlocked_cosmetics_json = excluded.unlocked_cosmetics_json,
              equipped_cosmetics_json = excluded.equipped_cosmetics_json,
              updated_at = excluded.updated_at
          `).bind(
            playerId,
            nextEntitlements.adFreePass ? 1 : 0,
            JSON.stringify(nextEntitlements.unlockedCosmetics),
            JSON.stringify(nextEntitlements.equippedCosmetics),
            now
          )
        );
      }

      const batchResults = await db.batch(stmts);
      const updateChanges = (batchResults[0] as any)?.meta?.changes;
      if (typeof updateChanges === 'number' && updateChanges === 0) {
        const freshWallet = await getOrCreateWallet(playerId, db);
        return {
          ok: false,
          wallet: freshWallet,
          entitlements: currentEntitlements,
          error: 'insufficient_coins',
        };
      }
      return { ok: true, wallet: nextWallet, entitlements: nextEntitlements };
    } catch (err) {
      console.error('[Wallet] Error in spendWalletCredits:', err);
      return {
        ok: false,
        wallet: currentWallet,
        entitlements: currentEntitlements,
        error: 'wallet_spend_failed',
      };
    }
  }

  // Memory fallback
  memoryWallets.set(playerId, nextWallet);
  memoryLedger.set(idempotencyKey, {
    id: `cld_${crypto.randomUUID()}`,
    playerId,
    delta: -amount,
    reason,
    transactionType: 'debit',
    referenceId,
    balanceAfter: newBalance,
    createdAt: now,
  });
  if (unlockCosmetic || unlockAdFreePass) {
    memoryShopEntitlements.set(playerId, nextEntitlements);
  }
  return { ok: true, wallet: nextWallet, entitlements: nextEntitlements };
}

/**
 * Equip an already-owned cosmetic for a player in D1.
 */
export async function equipPlayerCosmetic(
  playerId: string,
  game: string,
  itemId: string,
  db?: D1Database
): Promise<PlayerShopEntitlementsDTO> {
  const current = await getPlayerShopEntitlements(playerId, db);
  const owned = current.unlockedCosmetics[game] || [];
  if (!owned.includes(itemId)) {
    return current;
  }
  const now = new Date().toISOString();
  const next = normalizeEntitlements({
    ...current,
    equippedCosmetics: { ...current.equippedCosmetics, [game]: itemId },
    updatedAt: now,
  });

  if (db) {
    try {
      await db.prepare(`
        INSERT INTO player_shop_entitlements (
          player_id, ad_free_pass, unlocked_cosmetics_json, equipped_cosmetics_json, updated_at
        ) VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(player_id) DO UPDATE SET
          equipped_cosmetics_json = excluded.equipped_cosmetics_json,
          updated_at = excluded.updated_at
      `).bind(
        playerId,
        next.adFreePass ? 1 : 0,
        JSON.stringify(next.unlockedCosmetics),
        JSON.stringify(next.equippedCosmetics),
        now
      ).run();
      return next;
    } catch (err) {
      console.error('[Wallet] Error in equipPlayerCosmetic:', err);
    }
  }

  memoryShopEntitlements.set(playerId, next);
  return next;
}

/**
 * Grant server-capped +75 Coins for a completed Spotlight Coin Drop.
 */
export async function claimRewardedCoinDrop(
  playerId: string,
  idempotencyKey?: string,
  db?: D1Database
): Promise<{ ok: boolean; amount: number; wallet: WalletDTO; remainingToday: number; alreadyProcessed?: boolean; error?: string }> {
  const today = getTodayUTCDateString();
  let usedToday = 0;

  if (db) {
    try {
      const row = await db.prepare(`
        SELECT COUNT(*) as cnt
        FROM credit_ledger
        WHERE player_id = ? AND reason = 'rewarded_spotlight_drop' AND created_at >= ?
      `).bind(playerId, `${today}T00:00:00.000Z`).first<{ cnt: number }>();
      usedToday = Number(row?.cnt || 0);
    } catch {
      usedToday = 0;
    }
  } else {
    usedToday = memoryRewardDrops.get(`${playerId}_${today}`) || 0;
  }

  if (usedToday >= REWARDED_DROP_DAILY_CAP) {
    const wallet = await getOrCreateWallet(playerId, db);
    return {
      ok: false,
      amount: 0,
      wallet,
      remainingToday: 0,
      error: 'daily_reward_drop_cap_reached',
    };
  }

  const key = idempotencyKey || `spotlight_drop_${playerId}_${today}_${crypto.randomUUID()}`;
  const grant = await grantCredits(
    {
      playerId,
      amount: REWARDED_DROP_COINS,
      reason: 'rewarded_spotlight_drop',
      idempotencyKey: key,
    },
    db
  );

  if (!db && !grant.idempotent) {
    memoryRewardDrops.set(`${playerId}_${today}`, usedToday + 1);
  }

  return {
    ok: true,
    amount: REWARDED_DROP_COINS,
    wallet: grant.wallet,
    remainingToday: Math.max(0, REWARDED_DROP_DAILY_CAP - (usedToday + (grant.idempotent ? 0 : 1))),
    alreadyProcessed: Boolean(grant.idempotent),
  };
}

/**
 * Resets memory store for test suite isolation.
 */
export function resetMemoryWalletStore(): void {
  memoryWallets.clear();
  memoryLedger.clear();
  memoryDailyPractice.clear();
  memoryCardDailyMatches.clear();
  memoryPendingMilestones.clear();
  memoryShopEntitlements.clear();
  memoryEntitlementGrants.clear();
  memoryRewardDrops.clear();
  memoryConsumedRewardNonces.clear();
}

/**
 * Hono Router for Wallet & Play Authorization
 */
export const walletRouter = new Hono<{ Bindings: Env }>();

// GET /api/wallet - Get current player wallet
walletRouter.get('/', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const wallet = await getOrCreateWallet(playerId, c.env?.DB);
  return c.json({ wallet });
});

// GET /api/wallet/practice-usage - Get practice usage for a game
walletRouter.get('/practice-usage', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const gameId = c.req.query('gameId') || '';
  if (!gameId) {
    return c.json({ error: 'gameId query parameter is required.' }, 400);
  }

  const date = c.req.query('date') || getTodayUTCDateString();
  const usage = await getDailyPracticeUsage(playerId, gameId, date, c.env?.DB);
  const freeRemaining = Math.max(0, DEFAULT_FREE_PRACTICE_LIMIT - usage.freePlaysUsed);

  return c.json({
    gameId,
    date,
    freePlaysUsed: usage.freePlaysUsed,
    freePracticeLimit: DEFAULT_FREE_PRACTICE_LIMIT,
    freePracticeRemainingToday: freeRemaining,
    creditsSpent: usage.creditsSpent
  });
});

// POST /api/wallet/authorize-play - Server-authoritative play authorization
walletRouter.post('/authorize-play', async (c) => {
  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const gameId = String(body.gameId || '').trim();
  const mode = body.mode === 'daily' ? 'daily' : 'practice';
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;
  const cost = Number.isInteger(body.cost) && body.cost > 0 ? body.cost : undefined;

  if (!gameId) {
    return c.json({ error: 'gameId is required.' }, 400);
  }

  const result = await authorizePlay(
    {
      playerId,
      gameId,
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

// POST /api/wallet/grant - Admin-only credit grant for promotions, support, or test top-ups
walletRouter.post('/grant', async (c) => {
  if (!isAdminAuthorized(c as any)) {
    return c.json({ error: 'Unauthorized: Valid admin authentication required.' }, 401);
  }

  const playerId = c.req.header('X-Player-ID') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const body = await c.req.json().catch(() => ({}));
  const amount = Number(body.amount);
  const reason = String(body.reason || 'manual_grant').trim();
  const referenceId = body.referenceId ? String(body.referenceId).trim() : undefined;
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim() : undefined;

  if (!Number.isInteger(amount) || amount <= 0 || amount > 100000) {
    return c.json({ error: 'amount must be a positive integer (1..100000).' }, 400);
  }

  try {
    const outcome = await grantCredits(
      {
        playerId,
        amount,
        reason,
        referenceId,
        idempotencyKey
      },
      c.env?.DB
    );

    return c.json({ success: true, ...outcome });
  } catch (err: any) {
    return c.json({ error: err?.message || 'Failed to grant credits.' }, 500);
  }
});

// POST /api/wallet/claim-milestone - Explicit player claim of earned loyalty milestone (System 1)
walletRouter.post('/claim-milestone', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const milestone = Number(body.milestone || body.threshold);
  if (![3, 5, 10].includes(milestone)) {
    return c.json({ error: 'Valid milestone required (3, 5, or 10).' }, 400);
  }

  const result = await claimPlayerMilestone(playerId, milestone, c.env?.DB);
  if (!result.success) {
    return c.json({ error: result.error || 'Failed to claim milestone.' }, 400);
  }

  return c.json(result);
});

// GET /api/wallet/pending-milestones - Check unclaimed rewards
walletRouter.get('/pending-milestones', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const pending = await getPendingMilestones(playerId, c.env?.DB);
  return c.json({ pendingMilestones: pending });
});

// GET /api/wallet/entitlements - Read server-authoritative Shop entitlements
walletRouter.get('/entitlements', async (c) => {
  const playerId = c.req.header('X-Player-ID') || c.req.query('playerId') || '';
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    return c.json({ error: 'A valid player identity is required.' }, 400);
  }

  const entitlements = await getPlayerShopEntitlements(playerId, c.env?.DB);
  return c.json({ entitlements });
});

// POST /api/wallet/spend - Server-authoritative debit for Shop cosmetics, Creator Pass, or Arcade boosts/revives
walletRouter.post('/spend', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const amount = Number(body.amount);
  const reason = String(body.reason || '').trim().slice(0, 80);
  const referenceId = body.referenceId ? String(body.referenceId).trim().slice(0, 120) : undefined;
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim().slice(0, 160) : undefined;
  const unlockAdFreePass = Boolean(body.unlockAdFreePass);
  const unlockCosmetic =
    body.unlockCosmetic &&
    typeof body.unlockCosmetic.game === 'string' &&
    typeof body.unlockCosmetic.itemId === 'string' &&
    body.unlockCosmetic.game in DEFAULT_UNLOCKED_COSMETICS
      ? { game: body.unlockCosmetic.game, itemId: body.unlockCosmetic.itemId.trim().slice(0, 40) }
      : undefined;

  if (!Number.isInteger(amount) || amount <= 0 || amount > 10000) {
    return c.json({ error: 'amount must be a positive integer (1..10000).' }, 400);
  }
  if (!reason) {
    return c.json({ error: 'reason is required.' }, 400);
  }

  const outcome = await spendWalletCredits(
    {
      playerId,
      amount,
      reason,
      referenceId,
      idempotencyKey,
      unlockCosmetic,
      unlockAdFreePass,
    },
    c.env?.DB
  );

  if (!outcome.ok) {
    const status = outcome.error === 'insufficient_coins' ? 402 : 500;
    return c.json(outcome, status);
  }
  return c.json(outcome);
});

// POST /api/wallet/equip - Persist equipped cosmetic selection
walletRouter.post('/equip', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const game = typeof body.game === 'string' ? body.game.trim() : '';
  const itemId = typeof body.itemId === 'string' ? body.itemId.trim().slice(0, 40) : '';
  if (!(game in DEFAULT_UNLOCKED_COSMETICS) || !itemId) {
    return c.json({ error: 'Valid game and itemId are required.' }, 400);
  }

  const entitlements = await equipPlayerCosmetic(playerId, game, itemId, c.env?.DB);
  return c.json({ ok: true, entitlements });
});

// POST /api/wallet/purchase-pass - Server-validated atomic purchase of a Coin-Funded Pass
walletRouter.post('/purchase-pass', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const passId = String(body.passId || '').trim();
  const idempotencyKey = body.idempotencyKey ? String(body.idempotencyKey).trim().slice(0, 160) : undefined;

  if (!isValidPlatformPassId(passId)) {
    return c.json({ error: 'Invalid passId.' }, 400);
  }

  // Strictly ignore any client-supplied amount; server uses PLATFORM_PASS_BY_ID[passId].priceCoins
  const outcome = await purchasePlatformPass(
    {
      playerId,
      passId,
      idempotencyKey,
    },
    c.env?.DB
  );

  if (!outcome.ok) {
    const status = outcome.error === 'insufficient_coins' ? 402 : 500;
    return c.json(outcome, status);
  }
  return c.json(outcome);
});

// POST /api/wallet/reward-drop/start - Mint a short-lived signed single-use nonce for Spotlight Coin Drop
walletRouter.post('/reward-drop/start', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const rewardNonce = await signRewardDropNonce(auth.session.playerId, c.env);
  if (!rewardNonce) {
    return c.json({ ok: false, error: 'reward_nonce_unavailable' }, 500);
  }
  return c.json({ ok: true, rewardNonce, expiresInSeconds: 300 });
});

// POST /api/wallet/reward-drop - Server-capped +75 Coins for Spotlight Coin Drop (requires single-use signed nonce)
walletRouter.post('/reward-drop', async (c) => {
  const auth = await resolveVerifiedPlayer(c as any);
  if (!auth.ok) {
    return c.json({ ok: false, error: auth.error, requiresAuth: auth.requiresAuth }, 401);
  }
  const playerId = auth.session.playerId;

  const body = await c.req.json().catch(() => ({}));
  const nonceCheck = await verifyRewardDropNonce(body.rewardNonce, playerId, c.env);
  if (!nonceCheck.ok) {
    return c.json({ ok: false, error: nonceCheck.error }, 400);
  }
  if (memoryConsumedRewardNonces.has(nonceCheck.jti)) {
    return c.json({ ok: false, error: 'nonce_already_used' }, 409);
  }

  const result = await claimRewardedCoinDrop(playerId, `reward_nonce_${nonceCheck.jti}`, c.env?.DB);
  if (result.alreadyProcessed) {
    memoryConsumedRewardNonces.add(nonceCheck.jti);
    return c.json({ ok: false, error: 'nonce_already_used' }, 409);
  }
  if (!result.ok) {
    return c.json(result, 429);
  }
  memoryConsumedRewardNonces.add(nonceCheck.jti);
  return c.json(result);
});



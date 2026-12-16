/**
 * GAMEPAD.win — Centralized Coin-Funded Passes Catalog & Perk Resolution (SOT)
 *
 * Pure shared business rules consumed identically by Workers API (authoritative enforcement)
 * and Web Client (UI presentation & optimistic previews).
 *
 * Keeps Reward Economy, Entitlements, and Monetization decoupled:
 *  - `coin_booster` (300 Coins): lifts daily arcade coin cap (5 -> 20) + 1.25x non-ranked coin multiplier. Ads STAY ON.
 *  - `creator_pass` (400 Coins): unlimited custom UGC levels + unlimited duel links + Verified Creator badge. Ads STAY ON.
 *  - `ad_free`      (600 Coins): removes interstitial & banner ads platform-wide.
 *  - `vip_all_access` (1,100 Coins): bundle granting all perks of the 3 passes + VIP Profile Badge.
 */

export type PlatformPassId = 'coin_booster' | 'creator_pass' | 'ad_free' | 'vip_all_access';

export type PlatformPerk =
  | 'booster_coin_cap'
  | 'coin_multiplier'
  | 'unlimited_ugc'
  | 'creator_badge'
  | 'studio_ai_quota_boost'
  | 'ad_free'
  | 'vip_badge';

export const STUDIO_AI_QUOTAS = {
  guest: { spritesPerDay: 0, draftsPerDay: 1 },
  free: { spritesPerDay: 2, draftsPerDay: 3 },
  creatorPass: { spritesPerDay: 20, draftsPerDay: 30 },
} as const;

export type EntitlementGrantType = 'coin_unlock' | 'subscription' | 'iap' | 'promo_grant';
export type EntitlementGrantStatus = 'active' | 'expired' | 'revoked';

export interface PlayerEntitlementGrantDTO {
  id: string;
  playerId: string;
  passId: PlatformPassId;
  grantType: EntitlementGrantType;
  status: EntitlementGrantStatus;
  ledgerId?: string | null;
  grantedAt: string;
  expiresAt?: string | null;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

export interface PlatformPassDefinition {
  id: PlatformPassId;
  name: string;
  tagline: string;
  description: string;
  priceCoins: number;
  adsDisabled: boolean;
  perks: readonly PlatformPerk[];
  includesPasses?: readonly PlatformPassId[];
  accentColor: string;
  badgeLabel?: string;
}

export const PLATFORM_PASSES: readonly PlatformPassDefinition[] = [
  {
    id: 'coin_booster',
    name: 'Coin Booster',
    tagline: 'Up to 20 rewarded runs/day · 1.25× Coins',
    description: '4× the standard 5-run daily arcade coin allowance plus a 1.25× non-ranked coin multiplier. Ads remain active.',
    priceCoins: 300,
    adsDisabled: false,
    perks: ['booster_coin_cap', 'coin_multiplier'],
    accentColor: '#FFC21C',
    badgeLabel: 'Popular',
  },
  {
    id: 'creator_pass',
    name: 'Creator Pass',
    tagline: 'Unlimited custom levels · 20 AI sprites/day · Creator badge',
    description: 'Build & publish unlimited custom levels, generate up to 20 AI sprites/day, and earn the Verified Creator badge.',
    priceCoins: 400,
    adsDisabled: false,
    perks: ['unlimited_ugc', 'creator_badge', 'studio_ai_quota_boost'],
    accentColor: '#08BCEB',
  },
  {
    id: 'ad_free',
    name: 'Ad-Free Pass',
    tagline: 'Zero interstitial & banner ads',
    description: 'Removes all banner and between-round interstitial ads across the Play Platform. Optional Coin Drops stay available.',
    priceCoins: 600,
    adsDisabled: true,
    perks: ['ad_free'],
    accentColor: '#22E58B',
  },
  {
    id: 'vip_all_access',
    name: 'GamePad VIP',
    tagline: 'All 3 Passes + VIP Crown Badge',
    description: 'Complete all-access bundle: Coin Booster + Creator Pass + Ad-Free Pass + exclusive VIP Profile Badge.',
    priceCoins: 1100,
    adsDisabled: true,
    perks: ['booster_coin_cap', 'coin_multiplier', 'unlimited_ugc', 'creator_badge', 'studio_ai_quota_boost', 'ad_free', 'vip_badge'],
    includesPasses: ['coin_booster', 'creator_pass', 'ad_free'],
    accentColor: '#A855F7',
    badgeLabel: 'Best Value',
  },
] as const;

export const PLATFORM_PASS_BY_ID: Readonly<Record<PlatformPassId, PlatformPassDefinition>> = {
  coin_booster: PLATFORM_PASSES[0]!,
  creator_pass: PLATFORM_PASSES[1]!,
  ad_free: PLATFORM_PASSES[2]!,
  vip_all_access: PLATFORM_PASSES[3]!,
};

export function isValidPlatformPassId(id: string): id is PlatformPassId {
  return id === 'coin_booster' || id === 'creator_pass' || id === 'ad_free' || id === 'vip_all_access';
}

/**
 * Resolves currently active pass IDs from raw entitlement grant records,
 * enforcing status === 'active', non-revocation, and optional expiresAt checks.
 */
export function getActivePassesFromGrants(
  grants: readonly Pick<PlayerEntitlementGrantDTO, 'passId' | 'status' | 'expiresAt' | 'revokedAt'>[],
  nowIso: string = new Date().toISOString()
): PlatformPassId[] {
  const nowMs = Date.parse(nowIso);
  const active = new Set<PlatformPassId>();
  for (const grant of grants) {
    if (!isValidPlatformPassId(grant.passId)) continue;
    if (grant.status !== 'active') continue;
    if (grant.revokedAt) continue;
    if (grant.expiresAt) {
      const expMs = Date.parse(grant.expiresAt);
      if (Number.isFinite(expMs) && expMs <= nowMs) continue;
    }
    active.add(grant.passId);
  }
  return Array.from(active);
}

/**
 * Returns true if the player's active passes cover a specific pass (directly or via VIP bundle).
 */
export function hasPlatformPass(
  activePasses: readonly string[] | undefined | null,
  passId: PlatformPassId
): boolean {
  if (!Array.isArray(activePasses) || activePasses.length === 0) return false;
  if (activePasses.includes(passId)) return true;
  if (passId !== 'vip_all_access' && activePasses.includes('vip_all_access')) return true;
  return false;
}

/**
 * Single centralized perk checker used by both server enforcement and client UI.
 */
export function hasPlatformPerk(
  activePasses: readonly string[] | undefined | null,
  perk: PlatformPerk
): boolean {
  if (!Array.isArray(activePasses) || activePasses.length === 0) return false;
  for (const rawId of activePasses) {
    if (!isValidPlatformPassId(rawId)) continue;
    const def = PLATFORM_PASS_BY_ID[rawId];
    if (def.perks.includes(perk)) return true;
  }
  return false;
}

export type StudioAiQuotaTier = 'guest' | 'free' | 'creator_pass' | 'admin';

export function resolveStudioAiDailyLimits(opts: {
  isSignedIn: boolean;
  activePasses?: readonly string[] | null;
  isAdmin?: boolean;
}): { tier: StudioAiQuotaTier; spritesPerDay: number; draftsPerDay: number } {
  if (opts.isAdmin) {
    return { tier: 'admin', spritesPerDay: 9999, draftsPerDay: 9999 };
  }
  if (!opts.isSignedIn) {
    return {
      tier: 'guest',
      spritesPerDay: STUDIO_AI_QUOTAS.guest.spritesPerDay,
      draftsPerDay: STUDIO_AI_QUOTAS.guest.draftsPerDay,
    };
  }
  if (hasPlatformPerk(opts.activePasses, 'studio_ai_quota_boost')) {
    return {
      tier: 'creator_pass',
      spritesPerDay: STUDIO_AI_QUOTAS.creatorPass.spritesPerDay,
      draftsPerDay: STUDIO_AI_QUOTAS.creatorPass.draftsPerDay,
    };
  }
  return {
    tier: 'free',
    spritesPerDay: STUDIO_AI_QUOTAS.free.spritesPerDay,
    draftsPerDay: STUDIO_AI_QUOTAS.free.draftsPerDay,
  };
}

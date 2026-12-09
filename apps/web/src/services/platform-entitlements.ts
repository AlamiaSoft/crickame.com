/**
 * GAMEPAD.win — Platform-Wide Entitlements, Cosmetics & 3-Tier Creator Model
 *
 * Unifies:
 *  - Shared Coins balance (`gamepad_wallet_credits` + `gamepad_win_progress_v2.arcadeCoins`)
 *  - 28 cross-game visual cosmetics (4 per game across all 7 Arcade Suite titles)
 *  - Ad-Free & Creator Pro Pass (500 Coins)
 *  - 3-Tier Viral Share & Creator Entitlements:
 *      Tier 1 (Guest): Unlimited play + accept any duel/UGC + basic score cards + 1 duel share/day
 *      Tier 2 (Signed-In Free): Unlimited 1v1 duel links + up to 2 custom Pocket Golf UGC levels
 *      Tier 3 (Creator / Pro Pass): Unlimited custom UGC levels + zero interstitials
 */

import {
  PLATFORM_PASSES,
  PLATFORM_PASS_BY_ID,
  hasPlatformPass,
  hasPlatformPerk,
  isValidPlatformPassId,
  type PlatformPassId,
} from '@crickiq/game-engine';
import { getApiBase, isGoogleSignedIn } from './platform-state';

export { PLATFORM_PASSES, PLATFORM_PASS_BY_ID, hasPlatformPass, hasPlatformPerk, type PlatformPassId };

export type ArcadeSuiteGameId =
  | 'slice'
  | 'merge'
  | 'orbit'
  | 'horde'
  | 'ricochet'
  | 'stack'
  | 'flip'
  | 'golf'
  | 'carrom'
  | 'ludo'
  | 'classic_ludo';

export interface PlatformCosmeticItem {
  id: string;
  game: ArcadeSuiteGameId;
  gameLabel: string;
  name: string;
  subtitle: string;
  price: number;
  swatch: string;
  swatchSecondary: string;
}

export const AD_FREE_CREATOR_PASS_PRICE = 500;
export const REWARDED_SHOP_COINS = 75;
export const GUEST_DAILY_DUEL_SHARE_LIMIT = 1;
export const FREE_SIGNED_IN_UGC_LIMIT = 2;

export const PLATFORM_COSMETICS: readonly PlatformCosmeticItem[] = [
  // Slice & Balance
  { id: 'chef', game: 'slice', gameLabel: 'Slice & Balance', name: 'Chef Steel', subtitle: 'Classic brushed steel trail', price: 0, swatch: '#E2E8F0', swatchSecondary: '#94A3B8' },
  { id: 'katana', game: 'slice', gameLabel: 'Slice & Balance', name: 'Neon Katana', subtitle: 'Electric cyan blade arc', price: 140, swatch: '#22D3EE', swatchSecondary: '#0284C7' },
  { id: 'laser', game: 'slice', gameLabel: 'Slice & Balance', name: 'Plasma Laser', subtitle: 'Molten magenta beam cut', price: 220, swatch: '#F43F5E', swatchSecondary: '#A855F7' },
  { id: 'wheel', game: 'slice', gameLabel: 'Slice & Balance', name: 'Gold Cleaver', subtitle: 'Gilded royal slash sparks', price: 280, swatch: '#FBBF24', swatchSecondary: '#D97706' },

  // Snack Drop
  { id: 'classic', game: 'merge', gameLabel: 'Snack Drop', name: 'Classic Jar', subtitle: 'Clean crystal glass rim', price: 0, swatch: '#CBD5E1', swatchSecondary: '#475569' },
  { id: 'frosted', game: 'merge', gameLabel: 'Snack Drop', name: 'Frosted Ice', subtitle: 'Glacial arctic container', price: 140, swatch: '#7DD3FC', swatchSecondary: '#0369A1' },
  { id: 'neon_jar', game: 'merge', gameLabel: 'Snack Drop', name: 'Retro Neon', subtitle: 'Cyberpunk violet glow', price: 220, swatch: '#C084FC', swatchSecondary: '#6D28D9' },
  { id: 'bento', game: 'merge', gameLabel: 'Snack Drop', name: 'Bento Wood', subtitle: 'Warm lacquer craft tray', price: 260, swatch: '#F59E0B', swatchSecondary: '#92400E' },

  // Orbit Snap
  { id: 'streak', game: 'orbit', gameLabel: 'Orbit Snap', name: 'Comet Streak', subtitle: 'Crisp starlight ribbon', price: 0, swatch: '#38BDF8', swatchSecondary: '#1D4ED8' },
  { id: 'solar', game: 'orbit', gameLabel: 'Orbit Snap', name: 'Solar Flare', subtitle: 'Blazing amber plasma tail', price: 150, swatch: '#FB923C', swatchSecondary: '#DC2626' },
  { id: 'aurora', game: 'orbit', gameLabel: 'Orbit Snap', name: 'Aurora Wave', subtitle: 'Emerald & cyan shimmer', price: 240, swatch: '#34D399', swatchSecondary: '#06B6D4' },
  { id: 'void', game: 'orbit', gameLabel: 'Orbit Snap', name: 'Void Comet', subtitle: 'Ultraviolet dark-matter arc', price: 300, swatch: '#A855F7', swatchSecondary: '#312E81' },

  // Tiny Horde
  { id: 'amber', game: 'horde', gameLabel: 'Tiny Horde', name: 'Amber Hull', subtitle: 'Standard striker frame', price: 0, swatch: '#FBBF24', swatchSecondary: '#B45309' },
  { id: 'cyan', game: 'horde', gameLabel: 'Tiny Horde', name: 'Cyan Stealth', subtitle: 'Cold ion interceptor', price: 160, swatch: '#22D3EE', swatchSecondary: '#0369A1' },
  { id: 'crimson', game: 'horde', gameLabel: 'Tiny Horde', name: 'Crimson Wing', subtitle: 'Ruby assault chassis', price: 240, swatch: '#FB7185', swatchSecondary: '#9F1239' },
  { id: 'emerald', game: 'horde', gameLabel: 'Tiny Horde', name: 'Emerald Nova', subtitle: 'Bio-plasma cruiser', price: 300, swatch: '#34D399', swatchSecondary: '#065F46' },

  // Ricochet Shot
  { id: 'cobalt', game: 'ricochet', gameLabel: 'Ricochet Shot', name: 'Cobalt Pulse', subtitle: 'Precision cyan carom beam', price: 0, swatch: '#38BDF8', swatchSecondary: '#1D4ED8' },
  { id: 'emerald_ray', game: 'ricochet', gameLabel: 'Ricochet Shot', name: 'Emerald Laser', subtitle: 'High-contrast phosphor green slug', price: 140, swatch: '#10B981', swatchSecondary: '#065F46' },
  { id: 'solar_lance', game: 'ricochet', gameLabel: 'Ricochet Shot', name: 'Solar Lance', subtitle: 'Molten gold ricochet plasma', price: 220, swatch: '#F59E0B', swatchSecondary: '#B45309' },
  { id: 'violet_rail', game: 'ricochet', gameLabel: 'Ricochet Shot', name: 'Violet Rail', subtitle: 'Hyper-violet bank tracer bolt', price: 300, swatch: '#A78BFA', swatchSecondary: '#4C1D95' },

  // Stack & Crush
  { id: 'prism', game: 'stack', gameLabel: 'Stack & Crush', name: 'Prism Glass', subtitle: 'Luminous spectrum slabs', price: 0, swatch: '#60A5FA', swatchSecondary: '#6366F1' },
  { id: 'titanium', game: 'stack', gameLabel: 'Stack & Crush', name: 'Titanium', subtitle: 'Brushed alloy precision', price: 160, swatch: '#94A3B8', swatchSecondary: '#334155' },
  { id: 'marble', game: 'stack', gameLabel: 'Stack & Crush', name: 'Neon Marble', subtitle: 'Veined alabaster sheen', price: 240, swatch: '#F8FAFC', swatchSecondary: '#A855F7' },
  { id: 'obsidian', game: 'stack', gameLabel: 'Stack & Crush', name: 'Obsidian Gold', subtitle: 'Midnight onyx & gold trim', price: 320, swatch: '#F59E0B', swatchSecondary: '#0F172A' },

  // Flip & Stick
  { id: 'volt', game: 'flip', gameLabel: 'Flip & Stick', name: 'Neon Volt', subtitle: 'Amber-gold runner with plasma scarf', price: 0, swatch: '#FBBF24', swatchSecondary: '#B45309' },
  { id: 'cyber', game: 'flip', gameLabel: 'Flip & Stick', name: 'Cyber Mint', subtitle: 'Electric cyan-emerald speedster', price: 140, swatch: '#22D3EE', swatchSecondary: '#047857' },
  { id: 'magma', game: 'flip', gameLabel: 'Flip & Stick', name: 'Magma Dash', subtitle: 'Crimson flame trail & heat sparks', price: 220, swatch: '#FB7185', swatchSecondary: '#991B1B' },
  { id: 'phantom', game: 'flip', gameLabel: 'Flip & Stick', name: 'Phantom Violet', subtitle: 'Ultraviolet stealth runner wake', price: 300, swatch: '#A78BFA', swatchSecondary: '#4C1D95' },

  // Pocket Golf
  { id: 'classic_ball', game: 'golf', gameLabel: 'Pocket Golf', name: 'Pearl Dimple', subtitle: 'Crisp white tour ball & emerald trail', price: 0, swatch: '#F8FAFC', swatchSecondary: '#94A3B8' },
  { id: 'neon_orb', game: 'golf', gameLabel: 'Pocket Golf', name: 'Cyan Tracer', subtitle: 'Luminous cyan ricochet ribbon', price: 140, swatch: '#38BDF8', swatchSecondary: '#0E7490' },
  { id: 'gold_orb', game: 'golf', gameLabel: 'Pocket Golf', name: 'Midas Gold', subtitle: 'Gilded championship sphere & sparkles', price: 220, swatch: '#FBBF24', swatchSecondary: '#A16207' },
  { id: 'plasma_orb', game: 'golf', gameLabel: 'Pocket Golf', name: 'Crimson Comet', subtitle: 'Rose-magenta turbo streak ball', price: 300, swatch: '#FB7185', swatchSecondary: '#BE123C' },

  // Carrom Strike
  { id: 'ivory_star', game: 'carrom', gameLabel: 'Carrom Strike', name: 'Ivory Star', subtitle: 'Classic carved tournament striker', price: 0, swatch: '#F8FAFC', swatchSecondary: '#94A3B8' },
  { id: 'jade_lotus', game: 'carrom', gameLabel: 'Carrom Strike', name: 'Jade Lotus', subtitle: 'Emerald lacquer inlay disc', price: 150, swatch: '#10B981', swatchSecondary: '#065F46' },
  { id: 'gold_crown', game: 'carrom', gameLabel: 'Carrom Strike', name: 'Gold Crown', subtitle: 'Royal brass championship striker', price: 240, swatch: '#FBBF24', swatchSecondary: '#B45309' },
  { id: 'neon_prism', game: 'carrom', gameLabel: 'Carrom Strike', name: 'Neon Prism', subtitle: 'Electric cyan carbon-fiber striker', price: 320, swatch: '#38BDF8', swatchSecondary: '#1D4ED8' },

  // Turbo Ludo
  { id: 'cyan_royal', game: 'ludo', gameLabel: 'Turbo Ludo', name: 'Cyan Royal', subtitle: 'Tactical cyan crown pawns', price: 0, swatch: '#38BDF8', swatchSecondary: '#0369A1' },
  { id: 'emerald_crest', game: 'ludo', gameLabel: 'Turbo Ludo', name: 'Emerald Crest', subtitle: 'Jade vanguard shield tokens', price: 140, swatch: '#34D399', swatchSecondary: '#065F46' },
  { id: 'rose_ruby', game: 'ludo', gameLabel: 'Turbo Ludo', name: 'Rose Ruby', subtitle: 'Crimson gemstone pawn set', price: 220, swatch: '#FB7185', swatchSecondary: '#9F1239' },
  { id: 'solar_gold', game: 'ludo', gameLabel: 'Turbo Ludo', name: 'Solar Gold', subtitle: 'Gilded heirloom championship pawns', price: 300, swatch: '#FACC15', swatchSecondary: '#A16207' },

  // Classic Ludo
  { id: 'royal_parchment', game: 'classic_ludo', gameLabel: 'Classic Ludo', name: 'Royal Parchment', subtitle: 'Warm ivory & walnut traditional Ludo board', price: 0, swatch: '#F8FAFC', swatchSecondary: '#92400E' },
  { id: 'midnight_velvet', game: 'classic_ludo', gameLabel: 'Classic Ludo', name: 'Midnight Slate', subtitle: 'Deep slate tournament board with glowing stars', price: 160, swatch: '#334155', swatchSecondary: '#0F172A' },
  { id: 'emerald_club', game: 'classic_ludo', gameLabel: 'Classic Ludo', name: 'Emerald Felt', subtitle: 'Heritage tabletop felt with brass trim', price: 240, swatch: '#10B981', swatchSecondary: '#064E3B' },
  { id: 'imperial_gold', game: 'classic_ludo', gameLabel: 'Classic Ludo', name: 'Imperial Gold', subtitle: 'Gilded crown tokens & dark mahogany rail', price: 320, swatch: '#F59E0B', swatchSecondary: '#78350F' },
];

const ARCADE_PROGRESS_KEY = 'gamepad_win_progress_v2';
const WALLET_KEY = 'gamepad_wallet_credits';
const DUEL_SHARE_LOG_KEY = 'gamepad_guest_duel_shares_v1';

export interface PlatformShopState {
  coins: number;
  adFreePass: boolean;
  activePasses: PlatformPassId[];
  unlockedCosmetics: Record<string, string[]>;
  equippedCosmetics: Record<string, string>;
}

const DEFAULT_UNLOCKED: Record<ArcadeSuiteGameId, string[]> = {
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
};

const DEFAULT_EQUIPPED: Record<ArcadeSuiteGameId, string> = {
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
};

function readRawArcadeStore(): Record<string, any> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(ARCADE_PROGRESS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, any>) : {};
  } catch {
    return {};
  }
}

function writeRawArcadeStore(data: Record<string, any>): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(ARCADE_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota
  }
}

export function getPlatformShopState(): PlatformShopState {
  const raw = readRawArcadeStore();
  const walletRaw =
    typeof localStorage !== 'undefined' ? Number(localStorage.getItem(WALLET_KEY)) : NaN;
  const arcadeCoins =
    typeof raw.arcadeCoins === 'number' && Number.isFinite(raw.arcadeCoins)
      ? Math.max(0, Math.floor(raw.arcadeCoins))
      : 120;
  // Signed-in players use D1 wallet (`gamepad_wallet_credits`) as Single Source of Truth
  const coins =
    isGoogleSignedIn() && Number.isFinite(walletRaw) && walletRaw >= 0
      ? Math.floor(walletRaw)
      : Number.isFinite(walletRaw) && walletRaw >= 0
      ? Math.floor(walletRaw)
      : arcadeCoins;

  const unlocked: Record<string, string[]> = { ...DEFAULT_UNLOCKED };
  if (raw.unlockedCosmetics && typeof raw.unlockedCosmetics === 'object') {
    for (const key of Object.keys(DEFAULT_UNLOCKED) as ArcadeSuiteGameId[]) {
      const list = Array.isArray(raw.unlockedCosmetics[key]) ? raw.unlockedCosmetics[key] : [];
      unlocked[key] = Array.from(new Set([...DEFAULT_UNLOCKED[key], ...list]));
    }
  }

  const equipped: Record<string, string> = { ...DEFAULT_EQUIPPED };
  if (raw.equippedCosmetics && typeof raw.equippedCosmetics === 'object') {
    for (const key of Object.keys(DEFAULT_EQUIPPED) as ArcadeSuiteGameId[]) {
      const eq = raw.equippedCosmetics[key];
      const unlockedForGame = unlocked[key] ?? [];
      if (typeof eq === 'string' && unlockedForGame.includes(eq)) {
        equipped[key] = eq;
      }
    }
  }

  const rawPasses: PlatformPassId[] = Array.isArray(raw.activePasses)
    ? raw.activePasses.filter((p: unknown): p is PlatformPassId => typeof p === 'string' && isValidPlatformPassId(p))
    : [];
  if (raw.adFreePass && !rawPasses.includes('ad_free') && !rawPasses.includes('vip_all_access')) {
    rawPasses.push('ad_free');
  }

  return {
    coins,
    adFreePass: hasPlatformPerk(rawPasses, 'ad_free'),
    activePasses: Array.from(new Set(rawPasses)),
    unlockedCosmetics: unlocked,
    equippedCosmetics: equipped,
  };
}

function persistShopState(next: PlatformShopState): void {
  const raw = readRawArcadeStore();
  raw.arcadeCoins = next.coins;
  raw.activePasses = next.activePasses;
  raw.adFreePass = hasPlatformPerk(next.activePasses, 'ad_free');
  raw.unlockedCosmetics = next.unlockedCosmetics;
  raw.equippedCosmetics = next.equippedCosmetics;
  if (next.equippedCosmetics.slice) {
    raw.sliceBladeSkin = next.equippedCosmetics.slice;
  }
  writeRawArcadeStore(raw);

  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WALLET_KEY, String(next.coins));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('gamepad-wallet-updated', { detail: { balance: next.coins } })
    );
    window.dispatchEvent(new CustomEvent('gamepad-shop-updated', { detail: next }));
  }
}

function getEffectivePlayerId(): string {
  if (typeof localStorage === 'undefined') return '';
  return (
    localStorage.getItem('gamepad_player_id') ||
    localStorage.getItem('crickiq_player_id') ||
    ''
  );
}

function syncSessionCache(
  balance: number,
  entitlements?: {
    adFreePass?: boolean;
    unlockedCosmetics?: Record<string, string[]>;
    equippedCosmetics?: Record<string, string>;
  }
): void {
  if (typeof window === 'undefined') return;
  try {
    const w = window as any;
    if (w.__SESSION_STATE__?.player) {
      if (w.__SESSION_STATE__.player.wallet) {
        w.__SESSION_STATE__.player.wallet.balance = balance;
      }
      if (entitlements) {
        w.__SESSION_STATE__.player.entitlements = {
          ...(w.__SESSION_STATE__.player.entitlements || {}),
          ...entitlements,
        };
      }
    }
    const rawCache = sessionStorage.getItem('gamepad_session_cache');
    if (rawCache) {
      const parsed = JSON.parse(rawCache);
      if (parsed?.player) {
        if (parsed.player.wallet) parsed.player.wallet.balance = balance;
        if (entitlements) {
          parsed.player.entitlements = {
            ...(parsed.player.entitlements || {}),
            ...entitlements,
          };
        }
        sessionStorage.setItem('gamepad_session_cache', JSON.stringify(parsed));
      }
    }
  } catch {
    // ignore storage errors
  }
}

export function applyServerWalletAndEntitlements(
  balance?: number,
  entitlements?: {
    adFreePass?: boolean;
    activePasses?: PlatformPassId[];
    unlockedCosmetics?: Record<string, string[]>;
    equippedCosmetics?: Record<string, string>;
  }
): PlatformShopState {
  const current = getPlatformShopState();
  const nextCoins =
    typeof balance === 'number' && Number.isFinite(balance) && balance >= 0
      ? Math.floor(balance)
      : current.coins;

  const unlocked: Record<string, string[]> = { ...current.unlockedCosmetics };
  if (entitlements?.unlockedCosmetics && typeof entitlements.unlockedCosmetics === 'object') {
    for (const key of Object.keys(DEFAULT_UNLOCKED) as ArcadeSuiteGameId[]) {
      const serverList = Array.isArray(entitlements.unlockedCosmetics[key])
        ? entitlements.unlockedCosmetics[key]
        : [];
      unlocked[key] = Array.from(
        new Set([...(DEFAULT_UNLOCKED[key] || []), ...(unlocked[key] || []), ...serverList])
      );
    }
  }

  const equipped: Record<string, string> = { ...current.equippedCosmetics };
  if (entitlements?.equippedCosmetics && typeof entitlements.equippedCosmetics === 'object') {
    for (const key of Object.keys(DEFAULT_EQUIPPED) as ArcadeSuiteGameId[]) {
      const eq = entitlements.equippedCosmetics[key];
      if (typeof eq === 'string' && (unlocked[key] || []).includes(eq)) {
        equipped[key] = eq;
      }
    }
  }

  const nextPasses: PlatformPassId[] = Array.isArray(entitlements?.activePasses)
    ? Array.from(new Set(entitlements!.activePasses!.filter((p): p is PlatformPassId => isValidPlatformPassId(p))))
    : current.activePasses;

  const next: PlatformShopState = {
    coins: nextCoins,
    activePasses: nextPasses,
    adFreePass: hasPlatformPerk(nextPasses, 'ad_free'),
    unlockedCosmetics: unlocked,
    equippedCosmetics: equipped,
  };

  const coordinator = typeof window !== 'undefined' ? ((window as any).gamepadSession || (window as any).CrickIQSession) : null;
  if (coordinator?.reconcileWallet) {
    coordinator.reconcileWallet(null, {
      balance: next.coins,
      entitlements: {
        adFreePass: next.adFreePass,
        activePasses: next.activePasses,
        unlockedCosmetics: next.unlockedCosmetics,
        equippedCosmetics: next.equippedCosmetics,
      },
    });
  } else {
    persistShopState(next);
    syncSessionCache(next.coins, {
      adFreePass: next.adFreePass,
      unlockedCosmetics: next.unlockedCosmetics,
      equippedCosmetics: next.equippedCosmetics,
    });
  }
  return next;
}

function buildWalletAuthHeaders(playerId: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Player-ID': playerId,
  };
  if (typeof localStorage !== 'undefined') {
    const token = localStorage.getItem('gamepad_session_token');
    if (token) headers['X-Session-Token'] = token;
  }
  return headers;
}

/**
 * Purchase a Coin-Funded Pass via server-validated atomic endpoint POST /api/wallet/purchase-pass.
 */
export async function purchasePlatformPassAsync(passId: PlatformPassId): Promise<{
  ok: boolean;
  state: PlatformShopState;
  reason?: string;
}> {
  const state = getPlatformShopState();
  if (hasPlatformPass(state.activePasses, passId)) {
    return { ok: true, state };
  }

  const playerId = getEffectivePlayerId();
  const idempotencyKey = `pass_${passId}_${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now()}`;

  if (playerId && /^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    try {
      const res = await fetch(`${getApiBase()}/api/wallet/purchase-pass`, {
        method: 'POST',
        credentials: 'include',
        headers: buildWalletAuthHeaders(playerId),
        body: JSON.stringify({ passId, idempotencyKey }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (res.ok && data?.ok) {
        const synced = applyServerWalletAndEntitlements(data.wallet?.balance, data.entitlements);
        return { ok: true, state: synced };
      }
      if (res.status === 402) {
        const synced = applyServerWalletAndEntitlements(data.wallet?.balance, data.entitlements);
        return { ok: false, state: synced, reason: 'insufficient_coins' };
      }
      return { ok: false, state, reason: data?.error || 'purchase_failed' };
    } catch {
      return { ok: false, state, reason: 'network_error' };
    }
  }
  return { ok: false, state, reason: 'auth_required' };
}

export async function claimRewardedCoinDropAsync(): Promise<{
  ok: boolean;
  state: PlatformShopState;
  reason?: string;
}> {
  const playerId = getEffectivePlayerId();
  if (playerId && /^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    try {
      const startRes = await fetch(`${getApiBase()}/api/wallet/reward-drop/start`, {
        method: 'POST',
        credentials: 'include',
        headers: buildWalletAuthHeaders(playerId),
        body: JSON.stringify({}),
      });
      if (!startRes.ok) {
        return { ok: false, state: getPlatformShopState(), reason: 'reward_start_failed' };
      }
      const startData = (await startRes.json().catch(() => ({}))) as { rewardNonce?: string };
      if (!startData.rewardNonce) {
        return { ok: false, state: getPlatformShopState(), reason: 'missing_reward_nonce' };
      }

      const res = await fetch(`${getApiBase()}/api/wallet/reward-drop`, {
        method: 'POST',
        credentials: 'include',
        headers: buildWalletAuthHeaders(playerId),
        body: JSON.stringify({ rewardNonce: startData.rewardNonce }),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (res.ok && data?.ok) {
        const state = applyServerWalletAndEntitlements(data.wallet?.balance);
        return { ok: true, state };
      }
      if (res.status === 429) {
        const state = applyServerWalletAndEntitlements(data.wallet?.balance);
        return { ok: false, state, reason: data?.error === 'RATE_LIMITED' ? 'rate_limited' : 'daily_cap_reached' };
      }
    } catch {
      // Offline fallback below
    }
  }
  return { ok: true, state: grantPlatformCoins(REWARDED_SHOP_COINS) };
}

export async function spendPlatformCoinsAsync(opts: {
  amount: number;
  reason: string;
  referenceId?: string;
  unlockCosmetic?: { game: ArcadeSuiteGameId; itemId: string };
  unlockAdFreePass?: boolean;
}): Promise<{ ok: boolean; state: PlatformShopState; reason?: string }> {
  const playerId = getEffectivePlayerId();
  if (playerId && /^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
    try {
      const res = await fetch(`${getApiBase()}/api/wallet/spend`, {
        method: 'POST',
        credentials: 'include',
        headers: buildWalletAuthHeaders(playerId),
        body: JSON.stringify(opts),
      });
      const data = (await res.json().catch(() => ({}))) as any;
      if (res.ok && data?.ok) {
        const state = applyServerWalletAndEntitlements(data.wallet?.balance, data.entitlements);
        return { ok: true, state };
      }
      if (res.status === 402) {
        const state = applyServerWalletAndEntitlements(data.wallet?.balance, data.entitlements);
        return { ok: false, state, reason: 'insufficient_coins' };
      }
    } catch {
      // Offline fallback below
    }
  }

  // Offline / guest fallback
  if (opts.unlockAdFreePass) {
    return purchaseAdFreeCreatorPass();
  }
  if (opts.unlockCosmetic) {
    return buyOrEquipCosmetic(opts.unlockCosmetic.itemId);
  }
  const state = getPlatformShopState();
  if (state.coins < opts.amount) {
    return { ok: false, state, reason: 'insufficient_coins' };
  }
  const next = { ...state, coins: state.coins - opts.amount };
  persistShopState(next);
  return { ok: true, state: next };
}

export async function purchaseAdFreeCreatorPassAsync(): Promise<{
  ok: boolean;
  state: PlatformShopState;
  reason?: string;
}> {
  return purchasePlatformPassAsync('ad_free');
}

export async function buyOrEquipCosmeticAsync(
  itemId: string
): Promise<{ ok: boolean; state: PlatformShopState; reason?: string }> {
  const item = PLATFORM_COSMETICS.find((c) => c.id === itemId);
  const state = getPlatformShopState();
  if (!item) return { ok: false, state, reason: 'not_found' };

  const owned = state.unlockedCosmetics[item.game] || [];
  if (owned.includes(item.id)) {
    const local = buyOrEquipCosmetic(item.id);
    const playerId = getEffectivePlayerId();
    if (playerId && /^[a-zA-Z0-9_-]{8,80}$/.test(playerId)) {
      try {
        const res = await fetch(`${getApiBase()}/api/wallet/equip`, {
          method: 'POST',
          credentials: 'include',
          headers: buildWalletAuthHeaders(playerId),
          body: JSON.stringify({ game: item.game, itemId: item.id }),
        });
        if (res.ok) {
          const data = (await res.json().catch(() => ({}))) as any;
          const synced = applyServerWalletAndEntitlements(undefined, data.entitlements);
          return { ok: true, state: synced };
        }
      } catch {
        // local equip already succeeded
      }
    }
    return local;
  }

  return spendPlatformCoinsAsync({
    amount: item.price,
    reason: 'shop_cosmetic_unlock',
    referenceId: `${item.game}:${item.id}`,
    unlockCosmetic: { game: item.game, itemId: item.id },
  });
}

export function grantPlatformCoins(amount: number): PlatformShopState {
  const state = getPlatformShopState();
  const next = { ...state, coins: state.coins + Math.max(0, Math.floor(amount)) };
  persistShopState(next);
  return next;
}

export function purchaseAdFreeCreatorPass(): { ok: boolean; state: PlatformShopState; reason?: string } {
  const state = getPlatformShopState();
  if (state.adFreePass) return { ok: true, state };
  if (state.coins < AD_FREE_CREATOR_PASS_PRICE) {
    return { ok: false, state, reason: 'insufficient_coins' };
  }
  const next: PlatformShopState = {
    ...state,
    coins: state.coins - AD_FREE_CREATOR_PASS_PRICE,
    adFreePass: true,
  };
  persistShopState(next);
  return { ok: true, state: next };
}

export function buyOrEquipCosmetic(
  itemId: string
): { ok: boolean; state: PlatformShopState; reason?: string } {
  const item = PLATFORM_COSMETICS.find((c) => c.id === itemId);
  const state = getPlatformShopState();
  if (!item) return { ok: false, state, reason: 'not_found' };

  const owned = state.unlockedCosmetics[item.game] || [];
  if (owned.includes(item.id)) {
    const next: PlatformShopState = {
      ...state,
      equippedCosmetics: { ...state.equippedCosmetics, [item.game]: item.id },
    };
    persistShopState(next);
    return { ok: true, state: next };
  }

  if (state.coins < item.price) {
    return { ok: false, state, reason: 'insufficient_coins' };
  }

  const next: PlatformShopState = {
    ...state,
    coins: state.coins - item.price,
    unlockedCosmetics: {
      ...state.unlockedCosmetics,
      [item.game]: [...owned, item.id],
    },
    equippedCosmetics: {
      ...state.equippedCosmetics,
      [item.game]: item.id,
    },
  };
  persistShopState(next);
  return { ok: true, state: next };
}

// ============================================================================
// 3-TIER VIRAL SHARE & CREATOR ENTITLEMENTS
// ============================================================================

export type EntitlementTier = 'guest' | 'free_signed_in' | 'creator_pro';

export function getPlayerTier(): EntitlementTier {
  const shop = getPlatformShopState();
  if (hasPlatformPerk(shop.activePasses, 'unlimited_ugc')) return 'creator_pro';
  if (isGoogleSignedIn()) return 'free_signed_in';
  return 'guest';
}

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function checkDuelShareEntitlement(): {
  allowed: boolean;
  tier: EntitlementTier;
  remainingToday: number | 'unlimited';
  upgradeReason?: 'sign_in' | 'creator_pro';
} {
  const tier = getPlayerTier();
  if (tier !== 'guest') {
    return { allowed: true, tier, remainingToday: 'unlimited' };
  }
  const today = getUtcDayKey();
  let used = 0;
  try {
    const parsed = JSON.parse(localStorage.getItem(DUEL_SHARE_LOG_KEY) || '{}') as {
      date?: string;
      count?: number;
    };
    if (parsed.date === today && typeof parsed.count === 'number') {
      used = parsed.count;
    }
  } catch {
    used = 0;
  }
  const remaining = Math.max(0, GUEST_DAILY_DUEL_SHARE_LIMIT - used);
  return {
    allowed: remaining > 0,
    tier,
    remainingToday: remaining,
    upgradeReason: remaining > 0 ? undefined : 'sign_in',
  };
}

export function recordDuelShareUsed(): void {
  if (getPlayerTier() !== 'guest') return;
  const today = getUtcDayKey();
  let used = 0;
  try {
    const parsed = JSON.parse(localStorage.getItem(DUEL_SHARE_LOG_KEY) || '{}') as {
      date?: string;
      count?: number;
    };
    if (parsed.date === today && typeof parsed.count === 'number') {
      used = parsed.count;
    }
  } catch {
    used = 0;
  }
  try {
    localStorage.setItem(DUEL_SHARE_LOG_KEY, JSON.stringify({ date: today, count: used + 1 }));
  } catch {
    // ignore storage quota
  }
}

export function checkCustomUgcEntitlement(currentSavedCount: number): {
  allowed: boolean;
  tier: EntitlementTier;
  limit: number | 'unlimited';
  upgradeReason?: 'sign_in' | 'creator_pro';
} {
  const tier = getPlayerTier();
  if (tier === 'creator_pro') {
    return { allowed: true, tier, limit: 'unlimited' };
  }
  if (tier === 'guest') {
    return {
      allowed: currentSavedCount < 1,
      tier,
      limit: 1,
      upgradeReason: currentSavedCount < 1 ? undefined : 'sign_in',
    };
  }
  return {
    allowed: currentSavedCount < FREE_SIGNED_IN_UGC_LIMIT,
    tier,
    limit: FREE_SIGNED_IN_UGC_LIMIT,
    upgradeReason: currentSavedCount < FREE_SIGNED_IN_UGC_LIMIT ? undefined : 'creator_pro',
  };
}

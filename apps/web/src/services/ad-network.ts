/**
 * GAMEPAD.win — Pluggable First-Party Visual & 3-Second Playable House Ad Network
 *
 * Default Provider: `GamePadAdNetworkAdapter` (First-party visual + interactive
 * mini-demo campaigns today; switchable to approved external networks later).
 *
 * Hard Invariants:
 *  - COPPA Safety: Never shows ads on Kids Zone routes (/kids, /piano, /bubbles, /learn, /number-steps).
 *  - Competitive Fairness: Daily & 1v1 Duel modes never offer rewarded revives/boosts.
 *  - Ad-Free Pass: Interstitials & house banners are strictly suppressed when `adFreePass` is active.
 *  - Non-Aggressive Pacing: Never on Stage 1; max 1 interstitial every 2 clears AND >= 75s cooldown.
 */

import { getGameIconDataUri, type GameIconId } from '../assets/game-icons';
import {
  mountPlayableHouseAd,
  type PlayableDemoId,
} from '../components/ads/playable-house-ads';
import { getPlatformShopState } from './platform-entitlements';

export type AdPlacement =
  | 'rewarded_revive'
  | 'rewarded_boost'
  | 'rewarded_shop_coins'
  | 'interstitial_between_runs'
  | 'banner_hub';

export type AdKind = 'rewarded' | 'interstitial';

export interface AdRequest {
  id: string;
  kind: AdKind;
  placement: AdPlacement;
  title: string;
  rewardLabel?: string;
  durationSeconds: number;
  campaign: AdCampaign;
}

export interface AdResult {
  completed: boolean;
  reason: 'completed' | 'cancelled' | 'unavailable' | 'ad_free' | 'kids_blocked' | 'capped';
  campaignId?: string;
}

export interface AdCampaign {
  id: string;
  advertiser: string;
  badge: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  accent: string;
  gradient: [string, string];
  iconId: GameIconId;
  playableId?: PlayableDemoId;
  interactivePrompt?: string;
  placements: AdPlacement[];
  active: boolean;
}

export interface AdProvider {
  readonly name: string;
  isAvailable(placement: AdPlacement): boolean;
  showRewarded(
    placement: AdPlacement,
    meta: { title: string; rewardLabel: string; durationSeconds?: number }
  ): Promise<AdResult>;
  showInterstitial(placement?: AdPlacement): Promise<AdResult>;
}

export const DEFAULT_HOUSE_AD_DURATION_SEC = 3;
export const INTERSTITIAL_STAGE_CADENCE = 2;
export const INTERSTITIAL_COOLDOWN_MS = 75_000;

/**
 * First-party GamePad.win visual & interactive playable house campaigns.
 */
export const HOUSE_AD_CAMPAIGNS: readonly AdCampaign[] = [
  {
    id: 'gp-playable-melashot',
    advertiser: 'GAMEPAD.win Arcade',
    badge: 'PLAYABLE DEMO',
    title: 'MelaShot — Carnival Gallery',
    body: 'Pop 3 floating fairground balloons right here, then jump into the full shooting gallery!',
    ctaLabel: 'Play MelaShot',
    ctaUrl: '/arcade/melashot',
    accent: '#FB923C',
    gradient: ['#F97316', '#9D174D'],
    iconId: 'melashot',
    playableId: 'melashot',
    interactivePrompt: 'Tap to pop 3 balloons!',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-playable-orbit-snap',
    advertiser: 'GAMEPAD.win Arcade',
    badge: 'PLAYABLE DEMO',
    title: 'Orbit Snap — Precision Jumps',
    body: 'Tap at the right moment to slingshot from orbit onto the glowing purple planet.',
    ctaLabel: 'Play Orbit Snap',
    ctaUrl: '/arcade/orbit-snap',
    accent: '#38BDF8',
    gradient: ['#0284C7', '#4338CA'],
    iconId: 'orbit-snap',
    playableId: 'orbit-snap',
    interactivePrompt: 'Tap to launch onto the planet!',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-playable-brickit',
    advertiser: 'GAMEPAD.win Arcade',
    badge: 'PLAYABLE DEMO',
    title: 'BrickIt — Neon Breaker',
    body: 'Slide the paddle below to bounce the plasma orb and smash glowing prism bricks.',
    ctaLabel: 'Play BrickIt',
    ctaUrl: '/arcade/brickit',
    accent: '#22D3EE',
    gradient: ['#06B6D4', '#1E3A8A'],
    iconId: 'brickit',
    playableId: 'brickit',
    interactivePrompt: 'Slide to smash glowing bricks!',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-playable-woodland',
    advertiser: 'GAMEPAD.win Arcade',
    badge: 'PLAYABLE DEMO',
    title: 'Woodland Trail — 40 Stages',
    body: 'Tap to hop and grab golden acorns across sunlit meadows, rivers, and lantern nights.',
    ctaLabel: 'Play Woodland Trail',
    ctaUrl: '/arcade/woodland-trail',
    accent: '#34D399',
    gradient: ['#10B981', '#065F46'],
    iconId: 'woodland-trail',
    playableId: 'woodland-trail',
    interactivePrompt: 'Tap to hop & grab acorns!',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-house-cards-rung',
    advertiser: 'GAMEPAD.win Cards',
    badge: 'LIVE MULTIPLAYER',
    title: 'Play Bhabi Thulla & Rung Online',
    body: 'Challenge friends in private 4-player rooms or instant bot tables on cards.gamepad.win.',
    ctaLabel: 'Open Cards Table',
    ctaUrl: 'https://cards.gamepad.win',
    accent: '#FF5A5F',
    gradient: ['#FF5A5F', '#9F1239'],
    iconId: 'bhaabi',
    placements: ['interstitial_between_runs', 'banner_hub'],
    active: true,
  },
];

const KIDS_ROUTE_PREFIXES = ['/kids', '/piano', '/bubbles', '/learn', '/number-steps'];

export function isKidsZoneRoute(pathname?: string): boolean {
  const path = (
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/')
  ).toLowerCase();
  return KIDS_ROUTE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function hasAdFreeEntitlement(): boolean {
  try {
    return Boolean(getPlatformShopState().adFreePass);
  } catch {
    return false;
  }
}

type AdPresenter = (req: AdRequest, resolve: (result: AdResult) => void) => void;

let campaignCursor = 0;
let interstitialClearsSinceLast = 0;
let lastInterstitialShownAt = 0;

export function resetInterstitialPacingForTesting(): void {
  interstitialClearsSinceLast = 0;
  lastInterstitialShownAt = 0;
}

export function pickNextCampaign(
  placement: AdPlacement,
  customCampaigns?: readonly AdCampaign[]
): AdCampaign {
  const pool = (
    customCampaigns && customCampaigns.length > 0 ? customCampaigns : HOUSE_AD_CAMPAIGNS
  ).filter((c) => c.active && c.placements.includes(placement));
  const effectivePool = pool.length > 0 ? pool : HOUSE_AD_CAMPAIGNS;
  const chosen = effectivePool[campaignCursor % effectivePool.length] ?? HOUSE_AD_CAMPAIGNS[0]!;
  campaignCursor += 1;
  return chosen;
}

export class GamePadAdNetworkAdapter implements AdProvider {
  readonly name = 'gamepad-house-network';
  private presenter: AdPresenter | null = null;
  private campaigns: AdCampaign[] = [...HOUSE_AD_CAMPAIGNS];

  setPresenter(presenter: AdPresenter | null): void {
    this.presenter = presenter;
  }

  setCampaigns(campaigns: AdCampaign[]): void {
    if (campaigns.length > 0) {
      this.campaigns = campaigns;
    }
  }

  isAvailable(_placement: AdPlacement): boolean {
    return !isKidsZoneRoute();
  }

  showRewarded(
    placement: AdPlacement,
    meta: { title: string; rewardLabel: string; durationSeconds?: number }
  ): Promise<AdResult> {
    if (isKidsZoneRoute()) {
      return Promise.resolve({ completed: false, reason: 'kids_blocked' });
    }
    const campaign = pickNextCampaign(placement, this.campaigns);
    const req: AdRequest = {
      id: `gp_ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'rewarded',
      placement,
      title: meta.title,
      rewardLabel: meta.rewardLabel,
      durationSeconds: meta.durationSeconds ?? DEFAULT_HOUSE_AD_DURATION_SEC,
      campaign,
    };
    return this.present(req);
  }

  showInterstitial(placement: AdPlacement = 'interstitial_between_runs'): Promise<AdResult> {
    if (isKidsZoneRoute()) {
      return Promise.resolve({ completed: false, reason: 'kids_blocked' });
    }
    const campaign = pickNextCampaign(placement, this.campaigns);
    const req: AdRequest = {
      id: `gp_ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      kind: 'interstitial',
      placement,
      title: campaign.title,
      durationSeconds: DEFAULT_HOUSE_AD_DURATION_SEC,
      campaign,
    };
    return this.present(req);
  }

  private present(req: AdRequest): Promise<AdResult> {
    return new Promise<AdResult>((resolve) => {
      if (this.presenter) {
        this.presenter(req, resolve);
        return;
      }
      renderStandaloneAdModal(req, resolve);
    });
  }
}

function renderStandaloneAdModal(req: AdRequest, resolve: (result: AdResult) => void): void {
  if (typeof document === 'undefined') {
    resolve({ completed: false, reason: 'unavailable' });
    return;
  }

  const existing = document.getElementById('gp-house-ad-overlay');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'gp-house-ad-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:10050;background:rgba(4,7,18,0.88);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';

  let remaining = Math.max(1, req.durationSeconds);
  let settled = false;
  let timerId = 0;
  let demoHandle: { destroy: () => void } | null = null;

  const finish = (result: AdResult) => {
    if (settled) return;
    settled = true;
    window.clearInterval(timerId);
    demoHandle?.destroy();
    demoHandle = null;
    overlay.remove();
    resolve(result);
  };

  const c = req.campaign;
  const iconUri = getGameIconDataUri(c.iconId);
  const [g1, g2] = c.gradient;

  overlay.innerHTML = `
    <div style="width:100%;max-width:420px;background:#0F1733;border:1px solid rgba(255,255,255,0.16);border-radius:22px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.72);color:#F8FAFF;">
      <div style="padding:12px 16px;display:flex;align-items:center;justify-content:space-between;background:linear-gradient(135deg, ${g1}CC, ${g2}EE);">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <img src="${iconUri}" alt="${c.title}" style="width:36px;height:36px;object-fit:contain;border-radius:10px;background:rgba(0,0,0,0.22);padding:2px;flex-shrink:0;" />
          <div style="min-width:0;">
            <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:#FEF08A;text-transform:uppercase;">${c.badge}</div>
            <div style="font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${c.title}</div>
          </div>
        </div>
        <span id="gp-ad-timer" style="font-family:'DM Mono',monospace;font-size:12px;font-weight:800;color:#0F1733;background:#FDE047;padding:3px 9px;border-radius:999px;flex-shrink:0;">${remaining}s</span>
      </div>
      <div style="padding:14px 16px 16px;">
        ${
          c.playableId
            ? `<div style="position:relative;border-radius:14px;overflow:hidden;border:1px solid rgba(255,255,255,0.14);margin-bottom:10px;background:#070B1E;">
                <canvas id="gp-playable-ad-canvas" style="display:block;width:100%;touch-action:none;cursor:pointer;"></canvas>
                <div id="gp-playable-progress" style="position:absolute;top:8px;left:8px;padding:3px 8px;border-radius:999px;background:rgba(2,6,23,0.78);color:#FDE047;font-size:10px;font-weight:800;letter-spacing:0.04em;">${c.interactivePrompt ?? 'Tap to try!'}</div>
              </div>`
            : `<p style="margin:0 0 14px;font-size:13px;color:#CBD5E1;line-height:1.5;">${c.body}</p>`
        }
        ${req.rewardLabel ? `<div style="margin-bottom:10px;padding:7px 11px;border-radius:12px;background:rgba(255,194,28,0.14);border:1px solid rgba(255,194,28,0.38);color:#FDE68A;font-size:12px;font-weight:700;">Reward: ${req.rewardLabel}</div>` : ''}
        <div style="display:flex;gap:8px;align-items:center;">
          <a href="${c.ctaUrl}" target="_blank" rel="noopener" style="flex:1;display:inline-flex;align-items:center;justify-content:center;height:42px;border-radius:12px;background:${c.accent};color:#070B1E;font-weight:800;font-size:13px;text-decoration:none;">${c.ctaLabel}</a>
          <button type="button" id="gp-ad-action" disabled style="height:42px;padding:0 16px;border-radius:12px;border:1px solid rgba(255,255,255,0.18);background:rgba(255,255,255,0.08);color:#CBD5E1;font-weight:800;font-size:12px;cursor:not-allowed;">Wait ${remaining}s</button>
        </div>
        <div style="margin-top:10px;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#94A3B8;">
          <span>GamePad.win House Spotlight</span>
          ${req.kind === 'rewarded' ? '<button type="button" id="gp-ad-cancel" style="background:none;border:none;color:#94A3B8;font-size:11px;cursor:pointer;padding:2px 4px;text-decoration:underline;">Skip reward</button>' : '<a href="/arcade" style="color:#94A3B8;text-decoration:underline;">Ad-Free Pass</a>'}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const canvasEl = overlay.querySelector<HTMLCanvasElement>('#gp-playable-ad-canvas');
  const progressEl = overlay.querySelector<HTMLElement>('#gp-playable-progress');
  if (canvasEl && c.playableId) {
    demoHandle = mountPlayableHouseAd(canvasEl, c.playableId, (label, done) => {
      if (progressEl) {
        progressEl.textContent = done ? `✓ ${label}` : label;
        progressEl.style.color = done ? '#22E58B' : '#FDE047';
      }
    });
  }

  const timerEl = overlay.querySelector<HTMLElement>('#gp-ad-timer');
  const actionBtn = overlay.querySelector<HTMLButtonElement>('#gp-ad-action');
  const cancelBtn = overlay.querySelector<HTMLButtonElement>('#gp-ad-cancel');

  cancelBtn?.addEventListener('click', () => {
    finish({ completed: false, reason: 'cancelled', campaignId: c.id });
  });

  actionBtn?.addEventListener('click', () => {
    if (remaining <= 0) {
      finish({ completed: true, reason: 'completed', campaignId: c.id });
    }
  });

  timerId = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      window.clearInterval(timerId);
      if (timerEl) {
        timerEl.textContent = 'Ready';
        timerEl.style.background = '#22E58B';
      }
      if (actionBtn) {
        actionBtn.disabled = false;
        actionBtn.textContent = req.kind === 'rewarded' ? 'Claim' : 'Continue';
        actionBtn.style.background = '#22E58B';
        actionBtn.style.color = '#052E16';
        actionBtn.style.cursor = 'pointer';
      }
    } else {
      if (timerEl) timerEl.textContent = `${remaining}s`;
      if (actionBtn) actionBtn.textContent = `Wait ${remaining}s`;
    }
  }, 1000);
}

export const defaultGamePadAdAdapter = new GamePadAdNetworkAdapter();

let activeAdProvider: AdProvider = defaultGamePadAdAdapter;

export function getAdProvider(): AdProvider {
  return activeAdProvider;
}

export function setAdProvider(provider: AdProvider): void {
  activeAdProvider = provider;
}

export function requestRewardedAd(
  placement: AdPlacement,
  title: string,
  rewardLabel: string,
  durationSeconds = DEFAULT_HOUSE_AD_DURATION_SEC
): Promise<AdResult> {
  return activeAdProvider.showRewarded(placement, { title, rewardLabel, durationSeconds });
}

export function requestInterstitialAd(
  placement: AdPlacement = 'interstitial_between_runs'
): Promise<AdResult> {
  return activeAdProvider.showInterstitial(placement);
}

/**
 * Unified non-aggressive between-run interstitial gate for all non-Kids games:
 * - Hard blocked on Kids Zone routes.
 * - Suppressed for Ad-Free Pass holders.
 * - Never triggers on Stage 1.
 * - Max 1 interstitial every 2 stage clears AND >= 75s cooldown.
 */
export async function maybeShowBetweenRunInterstitial(
  _gameId: string,
  completedStageOrRun: number
): Promise<AdResult> {
  if (isKidsZoneRoute()) {
    return { completed: false, reason: 'kids_blocked' };
  }
  if (hasAdFreeEntitlement()) {
    return { completed: false, reason: 'ad_free' };
  }
  if (completedStageOrRun <= 1) {
    return { completed: false, reason: 'capped' };
  }

  interstitialClearsSinceLast += 1;
  const now = Date.now();
  if (
    interstitialClearsSinceLast < INTERSTITIAL_STAGE_CADENCE ||
    (lastInterstitialShownAt > 0 && now - lastInterstitialShownAt < INTERSTITIAL_COOLDOWN_MS)
  ) {
    return { completed: false, reason: 'capped' };
  }

  interstitialClearsSinceLast = 0;
  lastInterstitialShownAt = now;
  return requestInterstitialAd('interstitial_between_runs');
}

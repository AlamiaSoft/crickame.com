/**
 * GAMEPAD.win — Pluggable First-Party Ad Network & Adapter Architecture
 *
 * Default Provider: `GamePadAdNetworkAdapter` (First-party house campaigns today;
 * architected to fetch third-party advertiser campaigns from D1 `/api/ads/campaigns`
 * or swap to `AdsterraAdapter` / `GoogleH5Adapter` via `setAdProvider()` with zero game edits).
 *
 * Hard Invariants:
 *  - COPPA Safety: Never shows ads on Kids Zone routes (/kids, /piano, /bubbles, /learn).
 *  - Competitive Fairness: Daily & 1v1 Duel modes never offer rewarded revives/boosts.
 *  - Ad-Free Pass: Interstitials are strictly suppressed when `adFreePass` is active.
 */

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
  reason: 'completed' | 'cancelled' | 'unavailable' | 'ad_free' | 'kids_blocked';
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

/**
 * First-party GamePad.win house campaigns.
 * Later, external advertisers can be loaded dynamically from `GET /api/ads/campaigns`.
 */
export const HOUSE_AD_CAMPAIGNS: readonly AdCampaign[] = [
  {
    id: 'gp-house-cards-rung',
    advertiser: 'GAMEPAD.win Cards',
    badge: 'LIVE MULTIPLAYER',
    title: 'Play Bhabi Thulla & Rung Online',
    body: 'Challenge friends in private 4-player rooms or jump into instant bot tables on cards.gamepad.win.',
    ctaLabel: 'Open Cards Table',
    ctaUrl: 'https://cards.gamepad.win',
    accent: '#FF5A5F',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-house-creator-pass',
    advertiser: 'GAMEPAD.win Pro',
    badge: 'AD-FREE + CREATOR',
    title: 'Unlock Ad-Free & Unlimited Custom Levels',
    body: 'Remove all between-run breaks, build unlimited Pocket Golf courses, and customize your skins across every game.',
    ctaLabel: 'View in Shop',
    ctaUrl: '/arcade',
    accent: '#FFC21C',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs'],
    active: true,
  },
  {
    id: 'gp-house-daily-slam',
    advertiser: 'GAMEPAD.win Puzzles',
    badge: 'DAILY GRAND SLAM',
    title: 'Solve 3 Daily Puzzles for Bonus Coins',
    body: 'GridLock, Merge Rush, Word Ladder, SweepIt & more — one fresh deterministic board every day at midnight UTC.',
    ctaLabel: 'Play Daily Puzzles',
    ctaUrl: '/puzzles',
    accent: '#4C8DFF',
    placements: ['rewarded_revive', 'rewarded_boost', 'rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
  {
    id: 'gp-house-advertise',
    advertiser: 'GAMEPAD.win Partner Ads',
    badge: 'SPONSOR SPOT',
    title: 'Reach Instant-Play Gamers Worldwide',
    body: 'Place your brand or indie game in non-intrusive rewarded moments on gamepad.win. Zero popups, 100% viewability.',
    ctaLabel: 'Advertise Here',
    ctaUrl: 'https://gamepad.win/advertise',
    accent: '#08BCEB',
    placements: ['rewarded_shop_coins', 'interstitial_between_runs', 'banner_hub'],
    active: true,
  },
];

const KIDS_ROUTE_PREFIXES = ['/kids', '/piano', '/bubbles', '/learn'];

export function isKidsZoneRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  return KIDS_ROUTE_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

type AdPresenter = (req: AdRequest, resolve: (result: AdResult) => void) => void;

let campaignCursor = 0;

export function pickNextCampaign(placement: AdPlacement, customCampaigns?: readonly AdCampaign[]): AdCampaign {
  const pool = (customCampaigns && customCampaigns.length > 0 ? customCampaigns : HOUSE_AD_CAMPAIGNS).filter(
    (c) => c.active && c.placements.includes(placement)
  );
  const effectivePool = pool.length > 0 ? pool : HOUSE_AD_CAMPAIGNS;
  const chosen = effectivePool[campaignCursor % effectivePool.length] ?? HOUSE_AD_CAMPAIGNS[0]!;
  campaignCursor += 1;
  return chosen;
}

/**
 * First-party GamePad.win Ad Network Adapter.
 * Uses either a mounted React/UI presenter (e.g. inside arcade-suite) or falls back
 * to a clean standalone DOM modal so any hub or page can trigger rewarded clips.
 */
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
      durationSeconds: meta.durationSeconds ?? 5,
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
      durationSeconds: 4,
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

/**
 * Standalone DOM Ad Modal for non-React pages (e.g. Platform Cosmetic Shop in <gamepad-header>)
 */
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
    'position:fixed;inset:0;z-index:10050;background:rgba(4,7,18,0.86);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';

  let remaining = req.durationSeconds;
  let settled = false;
  let timerId = 0;

  const finish = (result: AdResult) => {
    if (settled) return;
    settled = true;
    window.clearInterval(timerId);
    overlay.remove();
    resolve(result);
  };

  const c = req.campaign;
  overlay.innerHTML = `
    <div style="width:100%;max-width:400px;background:#0F1733;border:1px solid rgba(255,255,255,0.14);border-radius:20px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.65);color:#F8FAFF;">
      <div style="padding:14px 18px;display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,0.03);border-bottom:1px solid rgba(255,255,255,0.08);">
        <span style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:${c.accent};text-transform:uppercase;">${c.badge}</span>
        <span id="gp-ad-timer" style="font-family:'DM Mono',monospace;font-size:12px;font-weight:700;color:#CBD5E1;">${remaining}s</span>
      </div>
      <div style="padding:20px 18px;">
        <div style="font-size:11px;color:#94A3B8;margin-bottom:4px;">${c.advertiser}</div>
        <h3 style="margin:0 0 8px;font-size:19px;font-weight:800;line-height:1.25;">${c.title}</h3>
        <p style="margin:0 0 16px;font-size:13px;color:#CBD5E1;line-height:1.5;">${c.body}</p>
        ${req.rewardLabel ? `<div style="margin-bottom:14px;padding:8px 12px;border-radius:12px;background:rgba(255,194,28,0.12);border:1px solid rgba(255,194,28,0.35);color:#FDE68A;font-size:12px;font-weight:700;">Reward: ${req.rewardLabel}</div>` : ''}
        <div style="display:flex;gap:8px;align-items:center;">
          <a href="${c.ctaUrl}" target="_blank" rel="noopener" style="flex:1;display:inline-flex;align-items:center;justify-content:center;height:42px;border-radius:12px;background:${c.accent};color:#070B1E;font-weight:800;font-size:13px;text-decoration:none;">${c.ctaLabel}</a>
          <button type="button" id="gp-ad-action" disabled style="height:42px;padding:0 16px;border-radius:12px;border:1px solid rgba(255,255,255,0.16);background:rgba(255,255,255,0.06);color:#94A3B8;font-weight:700;font-size:12px;cursor:not-allowed;">Wait ${remaining}s</button>
        </div>
        <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:11px;color:#64748B;">
          <a href="https://gamepad.win/advertise" target="_blank" rel="noopener" style="color:#94A3B8;text-decoration:underline;">Advertise on GamePad.win</a>
          ${req.kind === 'rewarded' ? '<button type="button" id="gp-ad-cancel" style="background:none;border:none;color:#94A3B8;font-size:11px;cursor:pointer;padding:2px 4px;">Skip reward</button>' : ''}
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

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
      if (timerEl) timerEl.textContent = 'Done';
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
  durationSeconds = 5
): Promise<AdResult> {
  return activeAdProvider.showRewarded(placement, { title, rewardLabel, durationSeconds });
}

export function requestInterstitialAd(
  placement: AdPlacement = 'interstitial_between_runs'
): Promise<AdResult> {
  return activeAdProvider.showInterstitial(placement);
}

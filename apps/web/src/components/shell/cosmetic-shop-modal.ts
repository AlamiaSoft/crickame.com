/**
 * GAMEPAD.win — Platform-Wide Cosmetic Shop & Creator/Ad-Free Pass Modal
 *
 * Accessible across the entire Play Platform via `<gamepad-header>` (or `openPlatformShopModal()`).
 * Uses GamePad's first-party `requestRewardedAd` for +75 Coin drops and syncs with the unified Coins wallet.
 */

import {
  buyOrEquipCosmeticAsync,
  claimRewardedCoinDropAsync,
  getPlatformShopState,
  hasPlatformPass,
  PLATFORM_COSMETICS,
  PLATFORM_PASSES,
  purchasePlatformPassAsync,
  REWARDED_SHOP_COINS,
  type ArcadeSuiteGameId,
  type PlatformPassId,
} from '../../services/platform-entitlements';
import { requestRewardedAd } from '../../services/ad-network';

type FilterKey = 'all' | ArcadeSuiteGameId;

const FILTER_TABS: readonly { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'slice', label: 'Slice' },
  { key: 'merge', label: 'Drop' },
  { key: 'orbit', label: 'Orbit' },
  { key: 'horde', label: 'Horde' },
  { key: 'ricochet', label: 'Ricochet' },
  { key: 'stack', label: 'Stack' },
  { key: 'flip', label: 'Flip' },
  { key: 'golf', label: 'Golf' },
  { key: 'carrom', label: 'Carrom' },
  { key: 'ludo', label: 'Turbo Ludo' },
  { key: 'classic_ludo', label: 'Classic Ludo' },
];

export function openPlatformShopModal(initialFilter: FilterKey = 'all'): void {
  if (typeof document === 'undefined') return;

  const existing = document.getElementById('gp-platform-shop-overlay');
  if (existing) existing.remove();

  let activeFilter: FilterKey = initialFilter;
  let statusMessage = '';
  let busy = false;

  const overlay = document.createElement('div');
  overlay.id = 'gp-platform-shop-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:10020;background:rgba(4,7,18,0.82);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:12px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';

  const close = () => overlay.remove();

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  const render = () => {
    const state = getPlatformShopState();
    const items =
      activeFilter === 'all'
        ? PLATFORM_COSMETICS
        : PLATFORM_COSMETICS.filter((c) => c.game === activeFilter);

    overlay.innerHTML = `
      <div role="dialog" aria-modal="true" aria-label="GamePad Cosmetic Shop"
           style="width:100%;max-width:680px;max-height:90dvh;display:flex;flex-direction:column;background:#0F1733;border:1px solid rgba(255,255,255,0.14);border-radius:22px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,0.65);color:#F8FAFF;">
        <!-- Header -->
        <div style="padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.1);display:flex;align-items:center;justify-content:space-between;gap:12px;">
          <div>
            <h2 style="margin:0;font-family:'Bricolage Grotesque',sans-serif;font-size:20px;font-weight:800;">GamePad Shop</h2>
            <div style="font-size:12px;color:#94A3B8;margin-top:2px;">Cosmetics work across all modes · Zero pay-to-win</div>
          </div>
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="display:inline-flex;align-items:center;gap:5px;color:#FFC21C;font-family:'DM Mono',monospace;font-size:14px;font-weight:700;">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="#FFC21C" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle></svg>
              ${state.coins.toLocaleString()}
            </span>
            <button type="button" id="gp-shop-close" aria-label="Close Shop"
                    style="width:36px;height:36px;border-radius:10px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.06);color:#E2E8F0;font-size:18px;cursor:pointer;">✕</button>
          </div>
        </div>

        <!-- Top Actions: Rewarded Coin Drop + 4 Modular Coin-Funded Passes -->
        <div style="padding:12px 20px;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(7,11,30,0.45);display:flex;flex-direction:column;gap:10px;">
          <div style="padding:10px 14px;border-radius:14px;background:rgba(8,188,235,0.1);border:1px solid rgba(8,188,235,0.3);display:flex;align-items:center;justify-content:space-between;gap:10px;">
            <div>
              <div style="font-size:13px;font-weight:800;color:#F8FAFF;">Free Coin Drop</div>
              <div style="font-size:11px;color:#94A3B8;">Watch a 5s GamePad spotlight</div>
            </div>
            <button type="button" id="gp-shop-reward-btn"
                    style="height:34px;padding:0 12px;border-radius:10px;border:none;background:#08BCEB;color:#070B1E;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">
              +${REWARDED_SHOP_COINS} Coins
            </button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;">
            ${PLATFORM_PASSES.map((pass) => {
              const owned = hasPlatformPass(state.activePasses, pass.id);
              const coveredByVip = owned && !state.activePasses.includes(pass.id);
              return `
                <div style="padding:10px 12px;border-radius:14px;background:${owned ? 'rgba(34,229,139,0.1)' : 'rgba(255,255,255,0.04)'};border:1px solid ${owned ? 'rgba(34,229,139,0.4)' : `${pass.accentColor}44`};display:flex;align-items:center;justify-content:space-between;gap:10px;">
                  <div style="min-width:0;">
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span style="font-size:12.5px;font-weight:800;color:#F8FAFF;">${pass.name}</span>
                      ${pass.badgeLabel && !owned ? `<span style="padding:1px 6px;border-radius:999px;background:${pass.accentColor}26;color:${pass.accentColor};font-size:9px;font-weight:800;text-transform:uppercase;">${pass.badgeLabel}</span>` : ''}
                    </div>
                    <div style="font-size:10.5px;color:#94A3B8;margin-top:2px;line-height:1.3;">${pass.tagline}</div>
                  </div>
                  ${
                    owned
                      ? `<span style="padding:5px 9px;border-radius:999px;background:rgba(34,229,139,0.2);color:#6EE7B7;font-size:10.5px;font-weight:800;white-space:nowrap;">${coveredByVip ? 'VIP ✓' : 'Active ✓'}</span>`
                      : `<button type="button" data-shop-pass="${pass.id}"
                                 style="height:32px;padding:0 10px;border-radius:9px;border:none;background:${pass.accentColor};color:#070B1E;font-weight:800;font-size:11.5px;cursor:pointer;white-space:nowrap;">
                           ${pass.priceCoins.toLocaleString()} Coins
                         </button>`
                  }
                </div>
              `;
            }).join('')}
          </div>
        </div>

        ${statusMessage ? `<div style="padding:8px 20px;background:rgba(34,229,139,0.12);color:#86EFAC;font-size:12px;font-weight:600;border-bottom:1px solid rgba(34,229,139,0.2);">${statusMessage}</div>` : ''}

        <!-- Filter Tabs -->
        <div style="padding:10px 20px;display:flex;gap:6px;overflow-x:auto;border-bottom:1px solid rgba(255,255,255,0.08);scrollbar-width:none;">
          ${FILTER_TABS.map(
            (tab) => `
            <button type="button" data-shop-filter="${tab.key}"
                    style="height:32px;padding:0 12px;border-radius:999px;border:1px solid ${activeFilter === tab.key ? '#08BCEB' : 'rgba(255,255,255,0.12)'};background:${activeFilter === tab.key ? 'rgba(8,188,235,0.2)' : 'rgba(255,255,255,0.04)'};color:${activeFilter === tab.key ? '#F8FAFF' : '#94A3B8'};font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;flex-shrink:0;">
              ${tab.label}
            </button>`
          ).join('')}
        </div>

        <!-- Cosmetics Grid -->
        <div style="flex:1;overflow-y:auto;padding:16px 20px;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px;">
          ${items
            .map((item) => {
              const owned = (state.unlockedCosmetics[item.game] || []).includes(item.id);
              const equipped = state.equippedCosmetics[item.game] === item.id;
              return `
                <div style="padding:12px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid ${equipped ? '#22E58B' : 'rgba(255,255,255,0.1)'};display:flex;flex-direction:column;gap:8px;">
                  <div style="display:flex;align-items:center;gap:10px;">
                    <div style="width:36px;height:36px;border-radius:10px;background:linear-gradient(135deg,${item.swatch},${item.swatchSecondary});box-shadow:0 4px 12px rgba(0,0,0,0.35);flex-shrink:0;"></div>
                    <div style="min-width:0;">
                      <div style="font-size:13px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item.name}</div>
                      <div style="font-size:10px;color:#94A3B8;">${item.gameLabel}</div>
                    </div>
                  </div>
                  <div style="font-size:11px;color:#CBD5E1;line-height:1.35;flex:1;">${item.subtitle}</div>
                  <button type="button" data-shop-item="${item.id}"
                          style="height:34px;border-radius:10px;border:none;font-size:12px;font-weight:800;cursor:pointer;background:${
                            equipped
                              ? 'rgba(34,229,139,0.2)'
                              : owned
                              ? 'rgba(255,255,255,0.12)'
                              : '#FFC21C'
                          };color:${equipped ? '#6EE7B7' : owned ? '#F8FAFF' : '#070B1E'};">
                    ${equipped ? 'Equipped ✓' : owned ? 'Equip' : `Unlock · ${item.price} 🪙`}
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    overlay.querySelector('#gp-shop-close')?.addEventListener('click', close);

    overlay.querySelector('#gp-shop-reward-btn')?.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      try {
        const res = await requestRewardedAd(
          'rewarded_shop_coins',
          'GamePad Spotlight',
          `+${REWARDED_SHOP_COINS} Coins`,
          5
        );
        if (res.completed) {
          const grant = await claimRewardedCoinDropAsync();
          if (grant.ok) {
            statusMessage = `Added +${REWARDED_SHOP_COINS} Coins to your wallet!`;
          } else if (grant.reason === 'daily_cap_reached') {
            statusMessage = 'Daily Coin Drop limit reached — come back tomorrow!';
          }
          render();
        }
      } finally {
        busy = false;
      }
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-shop-pass]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        try {
          const passId = btn.dataset.shopPass as PlatformPassId;
          const def = PLATFORM_PASSES.find((p) => p.id === passId);
          const res = await purchasePlatformPassAsync(passId);
          if (res.ok) {
            statusMessage = `${def?.name || 'Pass'} unlocked! Your perks are active immediately.`;
          } else if (res.reason === 'insufficient_coins') {
            statusMessage = `You need ${def?.priceCoins.toLocaleString() || ''} Coins for ${def?.name || 'this pass'}. Play games or grab a Free Coin Drop!`;
          } else {
            statusMessage = 'Could not complete pass purchase right now. Please try again.';
          }
          render();
        } finally {
          busy = false;
        }
      });
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-shop-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = (btn.dataset.shopFilter as FilterKey) || 'all';
        render();
      });
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-shop-item]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        try {
          const id = btn.dataset.shopItem || '';
          const res = await buyOrEquipCosmeticAsync(id);
          if (!res.ok && res.reason === 'insufficient_coins') {
            statusMessage = 'Not enough Coins yet — grab a +75 Coin Drop or finish a Daily run!';
          } else if (res.ok) {
            statusMessage = 'Cosmetic updated! It will appear live in-game.';
          }
          render();
        } finally {
          busy = false;
        }
      });
    });
  };

  render();
  document.body.appendChild(overlay);
}

// Expose globally so <gamepad-header> and any page can open the Shop cleanly
if (typeof window !== 'undefined') {
  (window as any).openPlatformShopModal = openPlatformShopModal;
}

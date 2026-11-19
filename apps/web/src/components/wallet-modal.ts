/**
 * GAMEPAD.win Universal Wallet & Paywall Modal
 * Single source of truth for credit balances, practice authorization, and top-up offerings.
 */

export interface WalletModalOptions {
  reason?: 'INSUFFICIENT_CREDITS' | 'MANUAL_OPEN' | string;
  gameId?: string;
  cost?: number;
}

function getApiBase(): string {
  const cfg = (window as any).GAMEPAD_CONFIG || (window as any).CRICKIQ_CONFIG;
  if (cfg?.API_BASE) return cfg.API_BASE.replace(/\/+$/, '');
  const stored = localStorage.getItem('gamepad_api_base') || localStorage.getItem('crickiq_api_base');
  if (stored) return stored.replace(/\/+$/, '');
  if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
    return 'http://127.0.0.1:8787';
  }
  const isStaging = window.location.hostname.includes('staging') || window.location.hostname.includes('gamepad-staging');
  return isStaging ? 'https://gamepad-staging-api.amr-shah.workers.dev' : 'https://api.gamepad.win';
}

function getPlayerId(): string {
  let id = localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id');
  if (!id) {
    id = 'player_' + Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
    localStorage.setItem('gamepad_player_id', id);
  }
  return id;
}

export function getCurrentCreditBalance(): number {
  const raw = localStorage.getItem('gamepad_wallet_credits');
  return raw ? parseInt(raw, 10) : 0;
}

export function updateCreditPillDisplay(balance: number): void {
  localStorage.setItem('gamepad_wallet_credits', String(balance));
  const countEl = document.getElementById('header-credits-count');
  if (countEl) {
    countEl.textContent = String(balance);
  } else {
    const pill = document.getElementById('header-credits-pill');
    if (pill) {
      pill.innerHTML = `
        <span class="credit-coin flex items-center justify-center text-amber-400" aria-hidden="true"><span class="material-symbols-outlined text-[16px]">toll</span></span>
        <span id="header-credits-count" class="font-mono font-bold">${balance}</span>
        <span class="hidden sm:inline text-[11px] text-[#AAB7D4]">Credits</span>
      `;
    }
  }

  const pillBtn = document.getElementById('header-credits-pill');
  if (pillBtn) {
    pillBtn.setAttribute('title', `Wallet: ${balance} Credits`);
  }

  document.querySelectorAll('#wallet-modal-balance, #wallet-balance-display, .player-credits-target').forEach((el) => {
    el.textContent = String(balance);
  });
}

/**
 * Injects the wallet modal and header credits pill into DOM.
 */
export function initWalletUI(): void {
  // 1. Inject Header Credits Pill if .games-header exists and pill isn't injected yet
  const header = document.querySelector('.games-header');
  if (header && !document.getElementById('header-credits-pill')) {
    const pill = document.createElement('button');
    pill.id = 'header-credits-pill';
    pill.type = 'button';
    pill.className = 'games-header-credits-pill';
    pill.setAttribute('aria-label', 'Wallet & Credits');
    pill.innerHTML = `
      <span class="credit-coin flex items-center justify-center text-amber-400" aria-hidden="true"><span class="material-symbols-outlined text-[16px]">toll</span></span>
      <span id="header-credits-count" class="font-mono font-bold">${getCurrentCreditBalance()}</span>
      <span class="hidden sm:inline text-[11px] text-[#AAB7D4]">Credits</span>
    `;
    pill.addEventListener('click', () => openWalletModal({ reason: 'MANUAL_OPEN' }));

    // Insert before rightmost header item or append
    const headerRight = header.querySelector('.games-header-label') || header.lastElementChild;
    if (headerRight) {
      header.insertBefore(pill, headerRight);
    } else {
      header.appendChild(pill);
    }
  }

  // 2. Inject Modal Backdrop and Dialog into Body
  if (!document.getElementById('gamepad-wallet-modal')) {
    const modal = document.createElement('div');
    modal.id = 'gamepad-wallet-modal';
    modal.className = 'wallet-modal-overlay hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'wallet-modal-title');
    modal.innerHTML = `
      <div class="wallet-modal-card">
        <!-- Close Button -->
        <button id="wallet-modal-close" type="button" class="wallet-modal-close-btn flex items-center justify-center" aria-label="Close wallet modal">
          <span class="material-symbols-outlined text-[18px]">close</span>
        </button>

        <!-- Header -->
        <div class="wallet-modal-header">
          <div class="wallet-modal-coin flex items-center justify-center text-amber-400">
            <span class="material-symbols-outlined text-2xl">toll</span>
          </div>
          <div>
            <h2 id="wallet-modal-title" class="wallet-modal-title">GAMEPAD Wallet</h2>
            <p class="wallet-modal-subtitle">Credits & Unranked Practice</p>
          </div>
        </div>

        <!-- Dynamic Notice Alert -->
        <div id="wallet-modal-alert" class="wallet-modal-alert hidden">
          <p id="wallet-modal-alert-text"></p>
        </div>

        <!-- Balance Card -->
        <div class="wallet-balance-card">
          <span class="wallet-balance-label">Current Balance</span>
          <div class="wallet-balance-amount">
            <span id="wallet-modal-balance">${getCurrentCreditBalance()}</span>
            <span class="wallet-balance-unit">Credits</span>
          </div>
          <p class="wallet-balance-note">Daily ranked challenges are always 100% free. Credits are only used for additional unranked practice rounds (5 credits each).</p>
        </div>

        <!-- Credit Packs -->
        <div class="wallet-packs-section">
          <h3 class="wallet-packs-title">TOP UP CREDITS</h3>
          <div class="wallet-packs-grid">
            <div class="wallet-pack-card">
              <span class="wallet-pack-badge">Starter</span>
              <div class="wallet-pack-credits">100 <span>Credits</span></div>
              <div class="wallet-pack-price">$0.99</div>
              <button type="button" class="wallet-pack-buy-btn" data-pack="starter" data-credits="100">Select</button>
            </div>

            <div class="wallet-pack-card featured">
              <span class="wallet-pack-badge popular">Popular</span>
              <div class="wallet-pack-credits">250 <span>Credits</span></div>
              <div class="wallet-pack-price">$1.99</div>
              <button type="button" class="wallet-pack-buy-btn" data-pack="popular" data-credits="250">Select</button>
            </div>

            <div class="wallet-pack-card">
              <span class="wallet-pack-badge">Best Value</span>
              <div class="wallet-pack-credits">700 <span>Credits</span></div>
              <div class="wallet-pack-price">$4.99</div>
              <button type="button" class="wallet-pack-buy-btn" data-pack="value" data-credits="700">Select</button>
            </div>
          </div>
        </div>

        <!-- Free Welcome Onboarding Bonus -->
        <div class="wallet-onboarding-box">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-xl text-amber-400">redeem</span>
            <div>
              <div class="text-xs font-bold text-[#FFC21C] uppercase tracking-wider">Player Welcome Bonus</div>
              <p class="text-xs text-[#dde3ed]">Claim 50 free practice credits to test and enjoy unranked play!</p>
            </div>
          </div>
          <button id="wallet-claim-bonus-btn" type="button" class="wallet-claim-btn">
            Claim 50 Free Credits
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Event listeners
    const closeBtn = document.getElementById('wallet-modal-close');
    closeBtn?.addEventListener('click', closeWalletModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeWalletModal();
    });

    // Claim bonus button listener
    const claimBtn = document.getElementById('wallet-claim-bonus-btn') as HTMLButtonElement | null;
    claimBtn?.addEventListener('click', async () => {
      if (!claimBtn) return;
      claimBtn.disabled = true;
      claimBtn.textContent = 'Claiming...';

      try {
        const api = getApiBase();
        const playerId = getPlayerId();
        const res = await fetch(`${api}/api/wallet/grant`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Player-ID': playerId
          },
          body: JSON.stringify({
            amount: 50,
            reason: 'welcome_onboarding',
            idempotencyKey: `welcome_${playerId}`
          })
        });

        if (res.ok) {
          const data = await res.json() as any;
          const newBal = data.wallet?.balance ?? (getCurrentCreditBalance() + 50);
          updateCreditPillDisplay(newBal);
          const modalBalEl = document.getElementById('wallet-modal-balance');
          if (modalBalEl) modalBalEl.textContent = String(newBal);

          claimBtn.textContent = '50 Credits Added!';
          claimBtn.classList.add('bg-emerald-600', 'text-white');

          // Trigger custom event
          window.dispatchEvent(new CustomEvent('gamepad-wallet-updated', { detail: data.wallet }));
        } else {
          claimBtn.textContent = 'Already Claimed';
          setTimeout(() => {
            claimBtn.disabled = false;
            claimBtn.textContent = 'Claim 50 Free Credits';
          }, 2000);
        }
      } catch (err) {
        console.error('Error claiming bonus credits:', err);
        claimBtn.disabled = false;
        claimBtn.textContent = 'Claim 50 Free Credits';
      }
    });

    // Pack select listener
    modal.querySelectorAll('.wallet-pack-buy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pack = (btn as HTMLElement).dataset.pack;
        const credits = (btn as HTMLElement).dataset.credits;
        alert(`Credit pack selected: ${credits} Credits (${pack}). Payment processing integration will open when payment gateway goes live!`);
      });
    });
  }

  // Listen to external wallet updates
  window.addEventListener('gamepad-wallet-updated', (e: any) => {
    if (e.detail?.balance !== undefined) {
      updateCreditPillDisplay(Number(e.detail.balance));
      const modalBalEl = document.getElementById('wallet-modal-balance');
      if (modalBalEl) modalBalEl.textContent = String(e.detail.balance);
    }
  });

  window.addEventListener('gamepad-session-updated', (e: any) => {
    const bal = e.detail?.player?.wallet?.balance;
    if (typeof bal === 'number') {
      updateCreditPillDisplay(bal);
      const modalBalEl = document.getElementById('wallet-modal-balance');
      if (modalBalEl) modalBalEl.textContent = String(bal);
    }
  });
}

/**
 * Open Wallet Modal with contextual alerts.
 */
export function openWalletModal(options: WalletModalOptions = {}): void {
  initWalletUI();
  const modal = document.getElementById('gamepad-wallet-modal');
  if (!modal) return;

  const alertBox = document.getElementById('wallet-modal-alert');
  const alertText = document.getElementById('wallet-modal-alert-text');
  const modalBalEl = document.getElementById('wallet-modal-balance');
  if (modalBalEl) modalBalEl.textContent = String(getCurrentCreditBalance());

  if (options.reason === 'INSUFFICIENT_CREDITS') {
    if (alertBox && alertText) {
      alertBox.className = 'wallet-modal-alert visible';
      alertText.textContent = `You've used today's 3 free practice rounds for this game. Additional practice rounds cost ${options.cost || 5} credits. Daily ranked puzzles are always 100% free!`;
    }
  } else {
    if (alertBox) alertBox.className = 'wallet-modal-alert hidden';
  }

  modal.classList.remove('hidden');
}

/**
 * Close Wallet Modal.
 */
export function closeWalletModal(): void {
  const modal = document.getElementById('gamepad-wallet-modal');
  if (modal) modal.classList.add('hidden');
}

/**
 * Server-authoritative gameplay authorization.
 * Checks free allowances, atomically debits credits, and opens paywall if balance is insufficient.
 */
export async function ensurePlayAuthorized(
  gameId: string,
  mode: 'daily' | 'practice'
): Promise<{ authorized: boolean; sessionId?: string; creditsDeducted?: number; balanceRemaining?: number }> {
  // Daily ranked is always free
  if (mode === 'daily') {
    return { authorized: true };
  }

  const api = getApiBase();
  const playerId = getPlayerId();

  try {
    const res = await fetch(`${api}/api/wallet/authorize-play`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-ID': playerId
      },
      body: JSON.stringify({
        gameId,
        mode: 'practice'
      })
    });

    const data = await res.json() as any;

    if (res.status === 200 && data.authorized) {
      if (data.balanceRemaining !== undefined) {
        updateCreditPillDisplay(data.balanceRemaining);
      }
      return {
        authorized: true,
        sessionId: data.sessionId,
        creditsDeducted: data.creditsDeducted,
        balanceRemaining: data.balanceRemaining
      };
    }

    if (res.status === 402 || !data.authorized) {
      // Free allowance exhausted & insufficient credits -> Open Paywall Modal
      openWalletModal({
        reason: 'INSUFFICIENT_CREDITS',
        gameId,
        cost: data.cost || 5
      });
      return { authorized: false };
    }
  } catch (err) {
    console.warn('[Wallet] Play authorization network failed, allowing offline play:', err);
    return { authorized: true };
  }

  return { authorized: true };
}

// Auto-initialize when loaded in browser
if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initWalletUI());
  } else {
    initWalletUI();
  }
  (window as any).GamepadWallet = {
    init: initWalletUI,
    open: openWalletModal,
    close: closeWalletModal,
    ensurePlayAuthorized,
    getBalance: getCurrentCreditBalance
  };
}

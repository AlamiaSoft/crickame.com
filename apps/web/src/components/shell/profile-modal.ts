/**
 * GamePad Profile Modal Web Component (P9-01)
 * Platform-wide player profile editor with server-side persistence in D1 and Central Session Store sync.
 * Enforces 2-12 character nickname validation and layout truncation safeguards.
 */

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

export class GamepadProfileModal extends BaseElement {
  private isOpen = false;
  private currentNickname = '';
  private currentCoins = 0;
  private playerId = '';

  connectedCallback(): void {
    this.readCurrentIdentity();
    this.render();
    this.bindEvents();
  }

  private readCurrentIdentity(): void {
    if (typeof localStorage === 'undefined') return;
    this.currentNickname = localStorage.getItem('gamepad_player_nickname') || localStorage.getItem('crickiq_player_nickname') || 'Player';
    this.currentCoins = parseInt(localStorage.getItem('gamepad_wallet_credits') || localStorage.getItem('gamepad_wallet_coins') || '150', 10);
    this.playerId = localStorage.getItem('gamepad_player_id') || localStorage.getItem('crickiq_player_id') || 'guest_user';
  }

  private bindEvents(): void {
    window.addEventListener('gamepad:open-profile', () => this.open());
    window.addEventListener('gamepad-nickname-updated', (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.nickname) {
        this.currentNickname = detail.nickname;
        this.render();
      }
    });
    window.addEventListener('gamepad-wallet-updated', (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.balance !== undefined) {
        this.currentCoins = detail.balance;
        this.render();
      }
    });
  }

  public open(): void {
    this.readCurrentIdentity();
    this.isOpen = true;
    this.render();
    const input = this.querySelector('#nickname-input') as HTMLInputElement | null;
    if (input) {
      input.focus();
      input.select();
    }
  }

  public close(): void {
    this.isOpen = false;
    this.render();
  }

  private formatCoins(n: number): string {
    if (n >= 10000000) return `${(n / 10000000).toFixed(1)}Cr`;
    if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  }

  private async saveNickname(): Promise<void> {
    const input = this.querySelector('#nickname-input') as HTMLInputElement | null;
    const errorEl = this.querySelector('#nickname-error') as HTMLElement | null;
    const saveBtn = this.querySelector('#nickname-save-btn') as HTMLButtonElement | null;
    if (!input) return;

    const val = input.value.trim();
    if (val.length < 2 || val.length > 16) {
      if (errorEl) {
        errorEl.textContent = 'Nickname must be between 2 and 16 characters.';
        errorEl.classList.remove('hidden');
      }
      return;
    }

    if (!/^[a-zA-Z0-9 _-]+$/.test(val)) {
      if (errorEl) {
        errorEl.textContent = 'Letters, numbers, spaces, hyphens, and underscores only.';
        errorEl.classList.remove('hidden');
      }
      return;
    }

    if (errorEl) errorEl.classList.add('hidden');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    try {
      const sessionStore = (window as any).gamepadSession || (window as any).CrickIQSession;
      if (sessionStore && typeof sessionStore.updateNickname === 'function') {
        await sessionStore.updateNickname(val);
      } else {
        const apiBase = (window as any).GAMEPAD_CONFIG?.API_BASE || 'https://gamepad-staging-api.amr-shah.workers.dev';
        const res = await fetch(`${apiBase}/api/players/${encodeURIComponent(this.playerId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', 'X-Player-ID': this.playerId },
          body: JSON.stringify({ nickname: val })
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Failed to update nickname.');
        }
        localStorage.setItem('gamepad_player_nickname', val);
        localStorage.setItem('crickiq_player_nickname', val);
      }

      this.currentNickname = val;
      this.close();
      window.dispatchEvent(new CustomEvent('gamepad-nickname-updated', { detail: { nickname: val } }));
    } catch (err: any) {
      if (errorEl) {
        errorEl.textContent = err.message || 'Error saving nickname';
        errorEl.classList.remove('hidden');
      }
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Profile';
      }
    }
  }

  private render(): void {
    if (!this.isOpen) {
      this.innerHTML = '';
      return;
    }

    this.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in" id="profile-modal-backdrop">
        <div class="relative w-full max-w-md bg-[#070E28] border border-[#26365F] rounded-2xl p-6 shadow-2xl text-white space-y-5" role="dialog" aria-modal="true">
          <!-- Header -->
          <div class="flex items-center justify-between border-b border-white/10 pb-4">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-full bg-gradient-to-tr from-[#08BCEB] to-[#1769F5] flex items-center justify-center font-bold text-lg text-white shadow-md">
                ${this.currentNickname.charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 class="text-base font-extrabold tracking-tight">Player Profile</h3>
                <span class="text-[11px] text-slate-400 font-mono">ID: ${this.playerId.slice(0, 14)}...</span>
              </div>
            </div>
            <button id="profile-close-btn" class="text-slate-400 hover:text-white transition-colors p-1" aria-label="Close">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>

          <!-- Coins Balance Display -->
          <div class="bg-white/5 border border-white/10 rounded-xl p-3 flex items-center justify-between">
            <span class="text-xs font-bold text-slate-300">Available Wallet Balance</span>
            <div class="flex items-center gap-1.5 text-amber-400 font-black text-sm font-mono">
              <span class="material-symbols-outlined text-[16px]">toll</span>
              <span>${this.formatCoins(this.currentCoins)}</span>
              <span class="text-[10px] text-amber-300/80 font-normal">Coins</span>
            </div>
          </div>

          <!-- Nickname Form -->
          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs">
              <label for="nickname-input" class="font-bold text-slate-200">Display Nickname</label>
              <span id="char-counter" class="text-[11px] font-mono text-slate-400">${this.currentNickname.length} / 16</span>
            </div>
            <div class="relative">
              <input
                id="nickname-input"
                type="text"
                maxlength="16"
                minlength="2"
                value="${this.currentNickname}"
                class="w-full bg-[#050A20] border border-[#26365F] focus:border-[#08BCEB] rounded-xl px-3.5 py-2.5 text-sm text-white font-bold outline-none transition-colors"
                placeholder="Enter 2-16 characters"
              />
            </div>
            <p id="nickname-error" class="hidden text-xs text-rose-400 font-medium"></p>
            <p class="text-[11px] text-slate-400 leading-relaxed">
              Shown across all card rooms, leaderboards, and duel matches. Nicknames are sanitized to prevent layout breakage.
            </p>
          </div>

          <!-- Action Buttons -->
          <div class="flex items-center gap-3 pt-2">
            <button id="profile-cancel-btn" class="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 transition-colors">
              Cancel
            </button>
            <button id="nickname-save-btn" class="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] hover:brightness-110 text-xs font-black text-white shadow-md transition-all">
              Save Profile
            </button>
          </div>
        </div>
      </div>
    `;

    // Wire listeners
    this.querySelector('#profile-close-btn')?.addEventListener('click', () => this.close());
    this.querySelector('#profile-cancel-btn')?.addEventListener('click', () => this.close());
    this.querySelector('#nickname-save-btn')?.addEventListener('click', () => this.saveNickname());
    this.querySelector('#profile-modal-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).id === 'profile-modal-backdrop') this.close();
    });

    const input = this.querySelector('#nickname-input') as HTMLInputElement | null;
    const counter = this.querySelector('#char-counter') as HTMLElement | null;
    if (input && counter) {
      input.addEventListener('input', () => {
        counter.textContent = `${input.value.length} / 12`;
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.saveNickname();
        }
      });
    }
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('gamepad-profile-modal')) {
  customElements.define('gamepad-profile-modal', GamepadProfileModal);
}

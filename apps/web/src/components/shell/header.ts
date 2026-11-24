/**
 * GamePad Universal Top Header Component (P9-00)
 * Native Web Component `<gamepad-header variant="hub|arena" title="...">`
 */

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

export class GamepadHeader extends BaseElement {
  static get observedAttributes(): string[] {
    return ['variant', 'title'];
  }

  private streakCount = 0;
  private gemsCount = 0;
  private coinsCount = 0;

  connectedCallback(): void {
    this.readLocalSession();
    this.render();
    this.listenToSessionUpdates();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get variant(): string {
    return this.getAttribute('variant') || 'hub';
  }

  private readLocalSession(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      this.streakCount = parseInt(localStorage.getItem('crickiq_streak') || '0', 10);
      this.gemsCount = parseInt(localStorage.getItem('gamepad_wallet_gems') || '10', 10);
      this.coinsCount = parseInt(localStorage.getItem('gamepad_wallet_coins') || '150', 10);
    } catch {
      // ignore
    }
  }

  private listenToSessionUpdates(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('gamepad-session-updated', (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.player?.streaks) {
        this.streakCount = detail.player.streaks.currentStreak || 0;
      }
      if (detail?.wallet) {
        this.gemsCount = detail.wallet.gems || 0;
        this.coinsCount = detail.wallet.coins || 0;
      }
      this.render();
    });
  }

  private toggleDrawer(): void {
    window.dispatchEvent(new CustomEvent('gamepad:toggle-drawer'));
  }

  private render(): void {
    const isArena = this.variant === 'arena';
    const titleText = this.getAttribute('title') || 'GamePad Arena';

    if (isArena) {
      this.innerHTML = `
        <header class="fixed top-0 inset-x-0 z-50 bg-[#050B2B]/90 backdrop-blur-xl border-b border-[#26365F] px-4 py-2.5 pt-safe shadow-md">
          <div class="max-w-xl mx-auto flex items-center justify-between">
            <a href="/" class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors" aria-label="Exit to Hub">
              <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            </a>
            <h1 class="text-sm font-bold text-white font-['Space_Grotesk']">${titleText}</h1>
            <button id="arena-pause-btn" class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white transition-colors" aria-label="Pause Game">
              <span class="material-symbols-outlined text-[18px]">pause</span>
            </button>
          </div>
        </header>
      `;
      return;
    }

    // Default Hub Header with original brand logo preserved
    const showDrawer = this.getAttribute('show-drawer') === 'true';

    this.innerHTML = `
      <header class="fixed top-0 inset-x-0 z-50 bg-[#0B1020]/95 backdrop-blur-xl border-b border-[#1A2240] pt-safe shadow-[0_1px_16px_rgba(0,0,0,0.6)] font-['Inter',sans-serif]">
        <div class="w-full max-w-[var(--fluid-max-hub)] mx-auto h-16 px-4 sm:px-6 flex items-center justify-between">
          <!-- Left: Original Brand Logo & Optional Archived Drawer Toggle -->
          <div class="flex items-center gap-2 sm:gap-3">
            ${showDrawer ? `
              <button id="header-menu-btn" 
                      type="button" 
                      class="flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition-all min-w-[40px] cursor-pointer" 
                      aria-label="Open Navigation Menu">
                <span class="material-symbols-outlined text-[20px]">menu</span>
              </button>
            ` : ''}
            <a href="/" class="flex items-center" aria-label="GamePad Home">
              <img src="/assets/gamepad-logo.webp" 
                   alt="GAMEPAD.win" 
                   class="h-9 sm:h-10 w-auto max-w-[150px] sm:max-w-[190px] object-contain drop-shadow transition-transform hover:scale-102">
            </a>
          </div>

          <!-- Right: Live Streak, Wallet & Profile -->
          <div class="flex items-center gap-2 sm:gap-2.5">
            <!-- Streak Flame Badge (animated flick) -->
            <a href="/stats" 
               class="flex items-center gap-1.5 px-3 h-9 rounded-full bg-[#1A2240] hover:bg-[#222C52] text-[#F1F4FF] text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer" 
               title="Active Daily Streak">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFC857" aria-hidden="true" class="animate-flick shrink-0">
                <path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"></path>
              </svg>
              <span id="header-streak-val" class="font-mono-tabular font-bold">${this.streakCount}</span>
            </a>

            <!-- Wallet Gems Pill (desktop/tablet) -->
            <a href="/stats" 
               class="hidden sm:flex items-center gap-1.5 px-3 h-9 rounded-full bg-[#1A2240] hover:bg-[#222C52] text-cyan-300 text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer" 
               title="Gems Balance: ${this.gemsCount}">
              <span class="material-symbols-outlined text-xs">diamond</span>
              <span id="header-gems-val" class="font-mono-tabular font-bold">${this.gemsCount}</span>
            </a>

            <!-- Wallet Credits/Coins Pill -->
            <a href="/stats" 
               class="flex items-center gap-1.5 px-3 h-9 rounded-full bg-[#1A2240] hover:bg-[#222C52] text-[#F1F4FF] text-xs sm:text-sm font-semibold transition-colors shadow-sm cursor-pointer" 
               title="Play Credits: ${this.coinsCount}">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#FFC857" aria-hidden="true" class="shrink-0">
                <circle cx="12" cy="12" r="9"></circle>
              </svg>
              <span id="header-coins-val" class="font-mono-tabular font-bold">${this.coinsCount}</span>
            </a>

            <!-- Profile Avatar (44px tap target) -->
            <a href="/stats" 
               class="flex items-center justify-center w-11 h-11 rounded-full text-[#F1F4FF] hover:brightness-110 active-press transition-all cursor-pointer" 
               aria-label="My Player Profile & Stats">
              <span class="flex items-center justify-center w-9 h-9 rounded-full bg-[#4C8DFF] text-white font-bold shadow">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
                  <circle cx="12" cy="7" r="4"></circle>
                </svg>
              </span>
            </a>
          </div>
        </div>
      </header>
    `;

    const menuBtn = this.querySelector('#header-menu-btn');
    if (menuBtn) {
      menuBtn.addEventListener('click', () => this.toggleDrawer());
    }
  }
}

export function registerHeaderComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-header')) {
    customElements.define('gamepad-header', GamepadHeader);
  }
}

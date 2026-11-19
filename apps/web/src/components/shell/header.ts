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

    // Default Hub Header
    this.innerHTML = `
      <header class="fixed top-0 inset-x-0 z-50 bg-[#050B2B]/90 backdrop-blur-xl border-b border-[#26365F] pt-safe shadow-[0_1px_16px_rgba(0,0,0,0.6)]">
        <div class="w-full max-w-[var(--fluid-max-hub)] mx-auto h-16 px-[var(--fluid-gutter)] flex items-center justify-between">
          <!-- Left: Menu Drawer Toggle & Brand Logo -->
          <div class="flex items-center gap-2 sm:gap-3">
            <button id="header-menu-btn" 
                    type="button" 
                    class="flex items-center justify-center w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition-all min-w-[40px] cursor-pointer" 
                    aria-label="Open Navigation Menu">
              <span class="material-symbols-outlined text-[20px]">menu</span>
            </button>
            <a href="/" class="flex items-center" aria-label="GamePad Home">
              <img src="/assets/gamepad-logo.webp" 
                   alt="GAMEPAD.win" 
                   class="h-9 sm:h-10 w-auto max-w-[150px] sm:max-w-[190px] object-contain drop-shadow transition-transform hover:scale-102">
            </a>
          </div>

          <!-- Right: Live Streak, Wallet & Profile -->
          <div class="flex items-center gap-2">
            <!-- Wallet Gems Pill -->
            <a href="/stats.html" 
               class="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-mono text-xs font-bold hover:bg-cyan-500/25 transition-colors" 
               title="Gems Balance: ${this.gemsCount} • Coins: ${this.coinsCount}">
              <span class="material-symbols-outlined text-xs">diamond</span>
              <span id="header-gems-val">${this.gemsCount}</span>
            </a>

            <!-- Streak Flame Badge -->
            <a href="/stats.html" 
               class="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-xs font-bold hover:bg-amber-500/25 transition-colors" 
               title="Active Daily Streak">
              <span class="material-symbols-outlined text-sm">local_fire_department</span>
              <span id="header-streak-val">${this.streakCount}</span>
            </a>

            <!-- Profile Avatar / Stats Link -->
            <a href="/stats.html" 
               class="flex items-center justify-center w-8 h-8 rounded-full bg-[#1769F5] border border-white/20 text-white font-bold text-xs hover:brightness-110 transition-all" 
               aria-label="My Player Stats">
              <span class="material-symbols-outlined text-[18px]">person</span>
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

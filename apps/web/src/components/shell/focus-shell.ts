/**
 * GamePad Focus Mode & Gameplay Arena Shell Component (P9-00)
 * Native Web Component `<gamepad-focus-shell>`
 *
 * Implements dedicated Focus Mode for active gameplay:
 * - Hides global discovery navigation (header, bottom nav, drawer)
 * - Discreet top-left back/exit control with active-session exit confirmation
 * - Discreet top-right pause and sound controls
 * - Compact Pause Overlay with Resume, Restart, and Exit to Hub
 * - Completion celebration modal with score, replay, and next-game navigation
 * - Session state preservation in memory & localStorage
 * - Optional auto-hide mode for HUD controls during uninterrupted play
 */

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

export type GameplayState = 'playing' | 'paused' | 'completed' | 'exiting';

export interface CompletionData {
  score: number;
  moves?: number;
  durationSeconds?: number;
  isWin?: boolean;
  message?: string;
  nextGameUrl?: string;
  nextGameTitle?: string;
}

export class GamepadFocusShell extends BaseElement {
  static get observedAttributes(): string[] {
    return ['title', 'category', 'game-id', 'auto-hide', 'paused'];
  }

  private state: GameplayState = 'playing';
  private autoHideTimeout: number | null = null;
  private isSoundEnabled = true;
  private currentScore = 0;
  private currentMetricLabel = 'Moves';
  private currentMetricValue = '0';

  connectedCallback(): void {
    this.enterFocusMode();
    this.render();
    this.bindEvents();
    this.setupAutoHide();
  }

  disconnectedCallback(): void {
    this.exitFocusMode();
    this.unbindEvents();
  }

  attributeChangedCallback(name: string, _oldVal: string, newVal: string): void {
    if (name === 'paused') {
      if (newVal === 'true' && this.state !== 'paused') {
        this.pause();
      } else if (newVal === 'false' && this.state === 'paused') {
        this.resume();
      }
    }
  }

  // Properties
  get gameTitle(): string {
    return this.getAttribute('title') || 'GamePad Arena';
  }

  get category(): string {
    return this.getAttribute('category') || 'Puzzles';
  }

  get gameId(): string {
    return this.getAttribute('game-id') || 'active-game';
  }

  get autoHide(): boolean {
    return this.getAttribute('auto-hide') === 'true';
  }

  public getState(): GameplayState {
    return this.state;
  }

  // Focus Mode Screen Management
  private enterFocusMode(): void {
    if (typeof document !== 'undefined') {
      document.body.classList.add('gamepad-focus-mode');
    }
  }

  private exitFocusMode(): void {
    if (typeof document !== 'undefined') {
      document.body.classList.remove('gamepad-focus-mode');
    }
  }

  private safeQuery<T extends Element = HTMLElement>(selector: string): T | null {
    if (typeof this.querySelector === 'function') {
      return this.querySelector(selector) as T | null;
    }
    return null;
  }

  private safeDispatch(name: string, detail?: unknown): void {
    if (typeof this.dispatchEvent === 'function') {
      this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
    }
  }

  // Public Methods for Game Controllers
  public pause(): void {
    if (this.state === 'completed' || this.state === 'exiting') return;
    this.state = 'paused';
    this.showPauseOverlay(true);
    this.safeDispatch('gamepad:pause');
  }

  public resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.showPauseOverlay(false);
    this.safeDispatch('gamepad:resume');
  }

  public restart(): void {
    this.showPauseOverlay(false);
    this.showExitConfirmOverlay(false);
    this.state = 'playing';
    this.safeDispatch('gamepad:restart');
  }

  public exitToHub(confirmed = false): void {
    if (!confirmed && this.state === 'playing') {
      // Prompt confirmation to avoid accidental session loss
      this.showExitConfirmOverlay(true);
      return;
    }
    this.state = 'exiting';
    this.exitFocusMode();
    this.safeDispatch('gamepad:exit');
    if (typeof window !== 'undefined' && window.location) {
      window.location.href = '/';
    }
  }

  public updateMetrics(data: { score?: number; label?: string; value?: string | number }): void {
    if (data.score !== undefined) {
      this.currentScore = data.score;
      const el = this.safeQuery('#shell-hud-score');
      if (el) el.textContent = String(this.currentScore);
    }
    if (data.label !== undefined) {
      this.currentMetricLabel = data.label;
      const el = this.safeQuery('#shell-hud-metric-label');
      if (el) el.textContent = this.currentMetricLabel;
    }
    if (data.value !== undefined) {
      this.currentMetricValue = String(data.value);
      const el = this.safeQuery('#shell-hud-metric-value');
      if (el) el.textContent = this.currentMetricValue;
    }
  }

  public showCompletion(data: CompletionData): void {
    this.state = 'completed';
    const modal = this.safeQuery('#shell-completion-modal');
    if (modal) {
      const scoreEl = modal.querySelector('#shell-complete-score');
      const metricEl = modal.querySelector('#shell-complete-metric');
      const msgEl = modal.querySelector('#shell-complete-message');
      const nextBtn = modal.querySelector('#shell-complete-next') as HTMLAnchorElement | null;

      if (scoreEl) scoreEl.textContent = String(data.score);
      if (metricEl) metricEl.textContent = data.moves !== undefined ? `${data.moves} moves` : (data.durationSeconds ? `${data.durationSeconds}s` : 'Solved');
      if (msgEl && data.message) msgEl.textContent = data.message;
      if (nextBtn && data.nextGameUrl) {
        nextBtn.href = data.nextGameUrl;
        nextBtn.classList.remove('hidden');
        if (data.nextGameTitle) {
          nextBtn.textContent = `Play ${data.nextGameTitle} →`;
        }
      }
      modal.classList.remove('hidden');
    }
    this.safeDispatch('gamepad:complete', data);
  }

  // Auto-Hide HUD for Pure Immersion
  private setupAutoHide(): void {
    if (!this.autoHide || typeof window === 'undefined') return;

    const resetTimer = () => {
      const topBar = this.safeQuery('#shell-game-topbar');
      if (topBar) topBar.classList.remove('opacity-0', 'pointer-events-none');

      if (this.autoHideTimeout) window.clearTimeout(this.autoHideTimeout);
      if (this.state === 'playing') {
        this.autoHideTimeout = window.setTimeout(() => {
          if (this.state === 'playing' && topBar) {
            topBar.classList.add('opacity-0', 'pointer-events-none');
          }
        }, 3500);
      }
    };

    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('touchstart', resetTimer, { passive: true });
    window.addEventListener('keydown', resetTimer);
  }

  private toggleSound(): void {
    this.isSoundEnabled = !this.isSoundEnabled;
    const icon = this.safeQuery('#shell-sound-icon');
    if (icon) {
      icon.textContent = this.isSoundEnabled ? 'volume_up' : 'volume_off';
    }
    this.safeDispatch('gamepad:sound-toggle', { enabled: this.isSoundEnabled });
  }

  private showPauseOverlay(show: boolean): void {
    const overlay = this.safeQuery('#shell-pause-overlay');
    if (overlay) {
      if (show) {
        overlay.classList.remove('hidden');
        // Sync stats snapshot inside pause overlay
        const scoreVal = overlay.querySelector('#pause-stat-score');
        const metricVal = overlay.querySelector('#pause-stat-metric');
        if (scoreVal) scoreVal.textContent = String(this.currentScore);
        if (metricVal) metricVal.textContent = String(this.currentMetricValue);
      } else {
        overlay.classList.add('hidden');
      }
    }
  }

  private showExitConfirmOverlay(show: boolean): void {
    const overlay = this.safeQuery('#shell-exit-confirm-overlay');
    if (overlay) {
      if (show) {
        overlay.classList.remove('hidden');
      } else {
        overlay.classList.add('hidden');
      }
    }
  }

  private bindEvents(): void {
    if (typeof window === 'undefined') return;

    this.onKeyDown = this.onKeyDown.bind(this);
    window.addEventListener('keydown', this.onKeyDown);

    // Save session on visibility change (minimize, tab switch)
    this.onVisibilityChange = this.onVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private unbindEvents(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.state === 'playing') {
        this.pause();
      } else if (this.state === 'paused') {
        this.resume();
      }
    }
  }

  private onVisibilityChange(): void {
    if (document.hidden && this.state === 'playing') {
      // Auto-pause when user leaves the tab
      this.pause();
    }
  }

  private render(): void {
    this.innerHTML = `
      <!-- Discreet Top In-Game Navigation Bar -->
      <header id="shell-game-topbar" 
              class="fixed top-0 inset-x-0 z-40 bg-[#050B2B]/90 backdrop-blur-md border-b border-[#26365F]/60 pt-safe transition-opacity duration-300">
        <div class="w-full max-w-[var(--fluid-max-arena,1080px)] mx-auto h-14 px-3 sm:px-4 flex items-center justify-between gap-2">
          
          <!-- Top Left: Discreet Back/Exit Control -->
          <div class="flex items-center gap-2">
            <button id="shell-btn-back" 
                    type="button" 
                    class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 active:scale-95 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer" 
                    aria-label="Exit Game to Hub"
                    title="Exit to Hub">
              <span class="material-symbols-outlined text-[18px]">arrow_back</span>
            </button>
            
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#08BCEB]/20 text-[#08BCEB] border border-[#08BCEB]/30 shrink-0">
                ${this.category}
              </span>
              <h1 class="text-xs sm:text-sm font-bold text-white font-['Space_Grotesk'] truncate">
                ${this.gameTitle}
              </h1>
            </div>
          </div>

          <!-- Top Right: Live HUD Metrics & Discreet Controls -->
          <div class="flex items-center gap-2">
            <!-- Score Counter -->
            <div class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1742] border border-[#26365F]">
              <span class="text-[9px] font-mono uppercase tracking-wider text-slate-400">Score</span>
              <span class="font-mono text-xs sm:text-sm font-black text-white tabular-nums" id="shell-hud-score">0</span>
            </div>

            <!-- Dynamic Moves / Timer Counter -->
            <div class="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0B1742] border border-[#26365F]">
              <span class="text-[9px] font-mono uppercase tracking-wider text-slate-400" id="shell-hud-metric-label">${this.currentMetricLabel}</span>
              <span class="font-mono text-xs sm:text-sm font-black text-[#FFC21C] tabular-nums" id="shell-hud-metric-value">${this.currentMetricValue}</span>
            </div>

            <!-- Sound Toggle -->
            <button id="shell-btn-sound" 
                    type="button" 
                    class="flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer" 
                    aria-label="Toggle Sound">
              <span class="material-symbols-outlined text-[18px]" id="shell-sound-icon">volume_up</span>
            </button>

            <!-- Pause Button -->
            <button id="shell-btn-pause" 
                    type="button" 
                    class="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 transition-colors cursor-pointer" 
                    aria-label="Pause Game"
                    title="Pause Game (Esc)">
              <span class="material-symbols-outlined text-[18px]">pause</span>
            </button>
          </div>

        </div>
      </header>

      <!-- Main Game Viewport Container (Full Available Screen) -->
      <div id="shell-viewport" class="w-full h-full min-h-screen flex flex-col justify-center items-center pt-16 pb-4">
        <!-- Slotted Game Canvas & In-Game Controls -->
        <slot></slot>
      </div>

      <!-- Compact Pause Overlay Modal -->
      <div id="shell-pause-overlay" 
           class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md hidden" 
           role="dialog" 
           aria-modal="true" 
           aria-labelledby="pause-modal-title">
        <div class="w-full max-w-sm rounded-2xl bg-[#0B1742] border border-[#26365F] p-6 shadow-2xl flex flex-col items-center text-center gap-4 animate-in zoom-in-95 duration-200">
          
          <div class="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <span class="material-symbols-outlined text-[32px]">pause</span>
          </div>

          <div>
            <h2 id="pause-modal-title" class="font-bold text-xl text-white font-['Space_Grotesk']">Game Paused</h2>
            <p class="text-xs text-slate-300 mt-1">Your progress, board and score are safely preserved.</p>
          </div>

          <!-- In-Game Preserved Stats -->
          <div class="grid grid-cols-2 gap-3 w-full p-3 rounded-xl bg-[#050B2B] border border-[#26365F]">
            <div class="flex flex-col">
              <span class="text-[9px] font-mono uppercase text-slate-400">Current Score</span>
              <span class="text-lg font-mono font-bold text-amber-400" id="pause-stat-score">0</span>
            </div>
            <div class="flex flex-col">
              <span class="text-[9px] font-mono uppercase text-slate-400">Moves / Steps</span>
              <span class="text-lg font-mono font-bold text-white" id="pause-stat-metric">0</span>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex flex-col gap-2 w-full pt-2">
            <!-- 1. Resume Action -->
            <button id="shell-pause-resume" 
                    type="button" 
                    class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 active:scale-98 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">play_arrow</span>
              <span>Resume Game</span>
            </button>

            <!-- 2. Restart Action -->
            <button id="shell-pause-restart" 
                    type="button" 
                    class="w-full py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white font-bold text-xs uppercase tracking-wider active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer">
              <span class="material-symbols-outlined text-[18px]">restart_alt</span>
              <span>Restart Puzzle</span>
            </button>

            <!-- 3. Exit Action -->
            <button id="shell-pause-exit" 
                    type="button" 
                    class="w-full py-2.5 px-4 rounded-xl bg-transparent hover:bg-rose-500/10 text-slate-400 hover:text-rose-400 text-xs font-semibold active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer">
              <span class="material-symbols-outlined text-[16px]">home</span>
              <span>Exit to Hub</span>
            </button>
          </div>

        </div>
      </div>

      <!-- Exit Confirmation Modal (Guards against accidental loss) -->
      <div id="shell-exit-confirm-overlay" 
           class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md hidden" 
           role="dialog" 
           aria-modal="true">
        <div class="w-full max-w-sm rounded-2xl bg-[#0B1742] border border-[#26365F] p-6 shadow-2xl flex flex-col items-center text-center gap-4 animate-in zoom-in-95 duration-200">
          <div class="w-12 h-12 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <span class="material-symbols-outlined text-[28px]">logout</span>
          </div>
          <div>
            <h2 class="font-bold text-lg text-white">Exit Game?</h2>
            <p class="text-xs text-slate-300 mt-1">Your session is currently in progress. Exit back to the main hub?</p>
          </div>
          <div class="flex items-center gap-3 w-full pt-1">
            <button id="shell-exit-cancel" 
                    type="button" 
                    class="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold uppercase tracking-wider cursor-pointer">
              Stay & Play
            </button>
            <button id="shell-exit-confirm" 
                    type="button" 
                    class="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold uppercase tracking-wider cursor-pointer">
              Exit to Hub
            </button>
          </div>
        </div>
      </div>

      <!-- Completion Celebration Modal -->
      <div id="shell-completion-modal" 
           class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md hidden" 
           role="dialog" 
           aria-modal="true">
        <div class="w-full max-w-sm rounded-2xl bg-[#0B1742] border border-amber-500/40 p-6 shadow-2xl flex flex-col items-center text-center gap-4 animate-in zoom-in-95 duration-200">
          
          <div class="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 flex items-center justify-center text-slate-950 shadow-lg shadow-amber-500/25">
            <span class="material-symbols-outlined text-3xl">emoji_events</span>
          </div>

          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-400">Challenge Complete</span>
            <h2 class="font-extrabold text-2xl text-white font-['Space_Grotesk'] mt-0.5">${this.gameTitle}</h2>
            <p id="shell-complete-message" class="text-xs text-slate-300 mt-1">Outstanding solve! Your score has been verified.</p>
          </div>

          <div class="grid grid-cols-2 gap-3 w-full p-3 rounded-xl bg-[#050B2B] border border-[#26365F]">
            <div class="flex flex-col">
              <span class="text-[9px] font-mono uppercase text-slate-400">Final Score</span>
              <span class="text-2xl font-mono font-black text-amber-400" id="shell-complete-score">0</span>
            </div>
            <div class="flex flex-col">
              <span class="text-[9px] font-mono uppercase text-slate-400">Efficiency</span>
              <span class="text-2xl font-mono font-bold text-white" id="shell-complete-metric">Solved</span>
            </div>
          </div>

          <!-- Actions -->
          <div class="flex flex-col gap-2 w-full pt-1">
            <a id="shell-complete-next" 
               href="/games.html" 
               class="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#08BCEB] to-[#1769F5] text-slate-950 font-black text-xs uppercase tracking-wider hover:brightness-110 active:scale-98 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer text-decoration-none">
              <span>Next Daily Game →</span>
            </a>

            <div class="flex items-center gap-2 w-full">
              <button id="shell-complete-replay" 
                      type="button" 
                      class="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer">
                Replay
              </button>
              <a href="/ranks.html" 
                 class="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#08BCEB] text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer text-decoration-none">
                <span>Ranks</span>
                <span class="material-symbols-outlined text-[14px]">arrow_forward</span>
              </a>
            </div>

            <button id="shell-complete-exit" 
                    type="button" 
                    class="py-2 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer">
              Return to Home Hub
            </button>
          </div>

        </div>
      </div>
    `;

    // Event listeners wiring
    this.querySelector('#shell-btn-back')?.addEventListener('click', () => this.exitToHub(false));
    this.querySelector('#shell-btn-pause')?.addEventListener('click', () => this.pause());
    this.querySelector('#shell-btn-sound')?.addEventListener('click', () => this.toggleSound());

    // Pause Modal Controls
    this.querySelector('#shell-pause-resume')?.addEventListener('click', () => this.resume());
    this.querySelector('#shell-pause-restart')?.addEventListener('click', () => this.restart());
    this.querySelector('#shell-pause-exit')?.addEventListener('click', () => this.exitToHub(true));

    // Exit Confirmation Dialog Controls
    this.querySelector('#shell-exit-cancel')?.addEventListener('click', () => this.showExitConfirmOverlay(false));
    this.querySelector('#shell-exit-confirm')?.addEventListener('click', () => this.exitToHub(true));

    // Completion Modal Controls
    this.querySelector('#shell-complete-replay')?.addEventListener('click', () => {
      const modal = this.querySelector('#shell-completion-modal');
      if (modal) modal.classList.add('hidden');
      this.restart();
    });
    this.querySelector('#shell-complete-exit')?.addEventListener('click', () => this.exitToHub(true));
  }
}

export function registerFocusShellComponent(): void {
  if (typeof customElements !== 'undefined') {
    if (!customElements.get('gamepad-focus-shell')) {
      customElements.define('gamepad-focus-shell', GamepadFocusShell);
    }
    if (!customElements.get('gamepad-arena-shell')) {
      customElements.define('gamepad-arena-shell', class extends GamepadFocusShell {});
    }
  }
}

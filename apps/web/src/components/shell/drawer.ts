/**
 * GamePad Universal Slide-Out Navigation Drawer Component (P9-00)
 * Native Web Component `<gamepad-drawer>`
 */

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

export class GamepadDrawer extends BaseElement {
  private isOpen = false;

  connectedCallback(): void {
    this.render();
    this.bindEvents();
  }

  disconnectedCallback(): void {
    this.unbindEvents();
  }

  private bindEvents(): void {
    if (typeof window === 'undefined') return;
    this.onToggle = this.onToggle.bind(this);
    this.onKeyDown = this.onKeyDown.bind(this);

    window.addEventListener('gamepad:toggle-drawer', this.onToggle);
    window.addEventListener('keydown', this.onKeyDown);
  }

  private unbindEvents(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('gamepad:toggle-drawer', this.onToggle);
    window.removeEventListener('keydown', this.onKeyDown);
  }

  private onToggle(): void {
    this.isOpen = !this.isOpen;
    this.updateVisibility();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.isOpen) {
      this.isOpen = false;
      this.updateVisibility();
    }
  }

  public close(): void {
    if (this.isOpen) {
      this.isOpen = false;
      this.updateVisibility();
    }
  }

  public open(): void {
    if (!this.isOpen) {
      this.isOpen = true;
      this.updateVisibility();
    }
  }

  private updateVisibility(): void {
    const drawerEl = this.querySelector('#shell-drawer');
    const backdropEl = this.querySelector('#shell-drawer-backdrop');

    if (drawerEl && backdropEl) {
      if (this.isOpen) {
        drawerEl.classList.remove('-translate-x-full');
        backdropEl.classList.remove('hidden');
        this.setAttribute('aria-hidden', 'false');
      } else {
        drawerEl.classList.add('-translate-x-full');
        backdropEl.classList.add('hidden');
        this.setAttribute('aria-hidden', 'true');
      }
    }
  }

  private render(): void {
    this.setAttribute('aria-hidden', 'true');
    this.innerHTML = `
      <!-- Backdrop -->
      <div id="shell-drawer-backdrop" 
           class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 hidden transition-opacity" 
           aria-hidden="true"></div>

      <!-- Slide-Out Drawer Panel -->
      <aside id="shell-drawer" 
             class="fixed top-0 bottom-0 left-0 w-80 max-w-[85vw] bg-[#070E2F] border-r border-[#1B2A5E] z-50 shadow-2xl flex flex-col justify-between transform -translate-x-full transition-transform duration-300 ease-in-out">
        
        <!-- Header -->
        <div class="p-5 border-b border-white/10 flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#08BCEB] to-blue-600 flex items-center justify-center font-black text-slate-950 text-sm">GP</div>
            <span class="font-extrabold text-white text-base tracking-wider font-['Space_Grotesk']">GAMEPAD.win</span>
          </div>
          <button id="shell-drawer-close" 
                  class="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer" 
                  aria-label="Close Navigation Menu">
            <span class="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <!-- Navigation Links -->
        <div class="flex-1 overflow-y-auto p-4 space-y-4">
          <!-- Main Categories -->
          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 px-3">Category Hubs</span>
            <div class="mt-1 space-y-1">
              <a href="/" class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[#08BCEB] text-[20px]">home</span>
                <span>Instant Feed</span>
              </a>
              <a href="/hub" class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[#08BCEB] text-[20px]">dashboard</span>
                <span>Classic Hub</span>
              </a>
              <a href="/categories" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[#08BCEB] text-[20px]">grid_view</span>
                  <span>Browse All Categories</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-[#08BCEB]/20 text-[#08BCEB] font-bold uppercase">Explore</span>
              </a>
              <a href="/studio" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-purple-400 text-[20px]">auto_awesome</span>
                  <span>Creator Studio</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold uppercase">10 Tools</span>
              </a>
              <a href="/puzzles" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[#08BCEB] text-[20px]">extension</span>
                  <span>Daily Puzzles</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-[#08BCEB]/20 text-[#08BCEB] font-bold uppercase">11 Games</span>
              </a>
              <a href="/board" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-amber-400 text-[20px]">casino</span>
                  <span>Board &amp; Tabletop</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">Ludo &amp; Carrom</span>
              </a>
              <a href="/cards" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-rose-400 text-[20px]">style</span>
                  <span>Card Games Lounge</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">Lounge</span>
              </a>
              <a href="/arcade" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-cyan-400 text-[20px]">rocket_launch</span>
                  <span>Arcade Arena</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">60 FPS</span>
              </a>
              <a href="/kids" class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-amber-300 text-[20px]">child_care</span>
                  <span>Kids Zone (Play & Learn)</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">Safe</span>
              </a>
            </div>
          </div>

          <!-- All Puzzles -->
          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 px-3">All Puzzles</span>
            <div class="mt-1 space-y-1">
              <a href="/puzzles/floodit" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-amber-400">palette</span>
                  <span>FloodIt</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">New</span>
              </a>
              <a href="/puzzles/sweepit" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-rose-400">flag</span>
                  <span>SweepIt</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">Classic</span>
              </a>
              <a href="/puzzles/courtyard-craft" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-lime-400">yard</span>
                  <span>Courtyard Craft</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-lime-500/20 text-lime-300 font-bold uppercase">New</span>
              </a>
              <a href="/puzzles/circuit-run" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <img src="/circuit-run.svg" alt="Circuit Run" class="w-[18px] h-[18px] rounded object-contain shrink-0" />
                  <span>Circuit Run</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">Daily</span>
              </a>
              <a href="/puzzles/merge-rush" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-[#22C55E]">call_merge</span>
                  <span>Merge Rush</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase">Daily</span>
              </a>
              <a href="/puzzles/target-six" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px] text-[#FFC21C]">track_changes</span>
                <span>Target Six</span>
              </a>
              <a href="/puzzles/daily-flip" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px] text-[#22C55E]">flip</span>
                <span>Daily Flip</span>
              </a>
              <a href="/puzzles/word-ladder" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px] text-[#A855F7]">swap_vertical_circle</span>
                <span>Word Ladder Duel</span>
              </a>
              <a href="/kids/number-steps" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px] text-[#EC4899]">pin</span>
                <span>Number Steps</span>
              </a>
              <a href="/puzzles/gridlock" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px] text-[#08BCEB]">grid_on</span>
                <span>GridLock</span>
              </a>
            </div>
          </div>

          <!-- Card Tables -->
          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 px-3">Card Tables</span>
            <div class="mt-1 space-y-1">
              <a href="/cards/bhaabi" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-rose-400">style</span>
                  <span>Bhaabi 4P Room Table</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">Live</span>
              </a>
            </div>
          </div>

          <!-- Arcade Action -->
          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 px-3">Arcade Action</span>
            <div class="mt-1 space-y-1">
              <a href="/arcade/woodland-trail" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-emerald-400">forest</span>
                  <span>Woodland Trail</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/melashot" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-orange-400">adjust</span>
                  <span>MelaShot</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/splash-buster" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-sky-400">view_in_ar</span>
                  <span>Splash Buster 3D</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold uppercase">3D</span>
              </a>
              <a href="/arcade/skyburst" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-amber-400">flight</span>
                  <span>Skyburst</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">120</span>
              </a>
              <a href="/arcade/orbital-defense" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-indigo-400">radar</span>
                  <span>Orbital Defense</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold uppercase">120</span>
              </a>
              <a href="/arcade/ricochet-sniper" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-rose-400">my_location</span>
                  <span>Ricochet Sniper</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/tower-toppler" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-cyan-400">view_in_ar</span>
                  <span>Tower Toppler 3D</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">3D</span>
              </a>
              <a href="/arcade/orbit-blaster" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-sky-400">radio_button_checked</span>
                  <span>Orbit Blaster</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/magnet-slingshot" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-blue-400">bolt</span>
                  <span>Magnet Slingshot</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold uppercase">Daily</span>
              </a>
              <a href="/arcade/dual-thumb-crossfire" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-fuchsia-400">graphic_eq</span>
                  <span>Dual-Thumb Crossfire</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/whistle-arrow" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-rose-400">navigation</span>
                  <span>Whistle Arrow</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/prism-splitter" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-violet-400">change_history</span>
                  <span>Prism Splitter</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/portal-bankshot" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-cyan-400">donut_large</span>
                  <span>Portal Bankshot</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/boomerang-shot" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-amber-400">u_turn_right</span>
                  <span>Boomerang Shot</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/blade-boomerang" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-rose-300">content_cut</span>
                  <span>Blade Boomerang</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/pinball-escalator" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-pink-400">bubble_chart</span>
                  <span>Pinball Escalator</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-pink-500/20 text-pink-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/sonar-sniper" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-emerald-400">radar</span>
                  <span>Sonar Sniper</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/milo-boomerang-run" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-amber-300">directions_run</span>
                  <span>Milo's Boomerang Run</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">2.5D</span>
              </a>
              <a href="/arcade/galaxy-invaders" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-purple-400">sports_esports</span>
                  <span>Galaxy Invaders</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold uppercase">New</span>
              </a>
              <a href="/arcade/brickit" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-amber-400">grid_view</span>
                  <span>BrickIt</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold uppercase">New</span>
              </a>
              <a href="/cosmic-dash" class="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <div class="flex items-center gap-3">
                  <span class="material-symbols-outlined text-[18px] text-cyan-400">rocket_launch</span>
                  <span>Cosmic Dash</span>
                </div>
                <span class="text-[9px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold uppercase">60 FPS</span>
              </a>
            </div>
          </div>

          <!-- Platform & Profile -->
          <div>
            <span class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 px-3">Community & Stats</span>
            <div class="mt-1 space-y-1">
              <a href="/ranks" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px]">trophy</span>
                <span>Leaderboards</span>
              </a>
              <a href="/stats" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px]">account_balance_wallet</span>
                <span>Player Profile & Wallet</span>
              </a>
              <a href="/how-to-play" class="flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors">
                <span class="material-symbols-outlined text-[18px]">help</span>
                <span>Game Rules & Guides</span>
              </a>
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="p-4 border-t border-white/10 space-y-2 bg-[#050A22]">
          <button data-action="install-pwa" 
                  class="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#FF5A5F] to-[#FF383E] text-[#0B1020] font-['Space_Grotesk'] font-bold text-xs uppercase tracking-wider shadow-md hover:brightness-110 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer">
            <span class="material-symbols-outlined text-base">download</span>
            <span>Install GamePad.win</span>
          </button>
          <div class="text-center text-[10px] font-mono text-slate-400">
            GAMEPAD.win • Revamp v2.0
          </div>
        </div>
      </aside>
    `;

    // Event listeners
    this.querySelector('#shell-drawer-close')?.addEventListener('click', () => this.close());
    this.querySelector('#shell-drawer-backdrop')?.addEventListener('click', () => this.close());
  }
}

export function registerDrawerComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-drawer')) {
    customElements.define('gamepad-drawer', GamepadDrawer);
  }
}

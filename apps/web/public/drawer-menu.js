/**
 * CrickIQ Unified Mobile Navigation Drawer & Global Routing Engine
 * Implements simplified information architecture per docs/audits/uiux/drawer-menu/review-01.md.md:
 * - PLAY: Today's Challenge (primary), Home, Today's Result (conditional)
 * - COMPETE: Leaderboard (no unapproved prize claims), Challenge a Friend
 * - YOUR CRICKIQ: My Stats (no jargon), How to Play (modal trigger)
 * - SETTINGS: Compact Language selector (EN, UR with RTL, HI, AR with RTL), Feedback & Support
 * - Contextual, dismissible PWA install card
 * - Dynamic streak & zero hardcoded stats
 */
(function initUnifiedDrawer() {
  const currentPath = window.location.pathname.replace(/\/$/, '') || '/';

  // Check if player completed today's puzzle
  const todayStr = new Date().toISOString().split('T')[0];
  const hasCompletedToday = !!(
    localStorage.getItem(`crickiq_completed_crickiq-${todayStr}`) ||
    localStorage.getItem('crickiq_terminal_result')
  );

  // Check if install card was dismissed
  const isInstallDismissed = localStorage.getItem('crickiq_pwa_drawer_dismissed') === 'true';
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true ||
    localStorage.getItem('crickiq_pwa_installed') === 'true';

  const showInstallCard = !isInstallDismissed && !isStandalone;

  // Rules Modal HTML definition
  const rulesModalHTML = `
    <div id="crickiq-rules-modal" class="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md hidden items-center justify-center p-4">
      <div class="relative w-full max-w-md bg-[#0e141b] border border-[#c3f400]/40 rounded-2xl p-5 shadow-[0_20px_50px_rgba(0,0,0,0.95)] max-h-[90vh] overflow-y-auto">
        <div class="flex items-center justify-between pb-3 border-b border-[#444933]/40">
          <div class="flex items-center gap-2">
            <span class="material-symbols-outlined text-[#c3f400] text-[24px]">menu_book</span>
            <span class="font-headline-md text-[22px] font-extrabold uppercase text-white tracking-wide">HOW TO PLAY CRICKIQ</span>
          </div>
          <button id="close-rules-btn" class="w-8 h-8 rounded-full bg-[#1a2027] hover:bg-[#242a32] text-[#8e9379] hover:text-white flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div class="flex flex-col gap-3.5 my-4 font-body-md text-[13px] text-[#c4c9ac] leading-relaxed">
          <div class="p-3 rounded-xl bg-[#161c23] border border-[#444933]/30">
            <h4 class="font-headline-md text-[16px] text-[#c3f400] font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px]">sports_cricket</span>
              The Daily 6-Guess Over
            </h4>
            <p>Every day at 00:00 UTC, a new mystery cricketer is released. You have exactly <strong>6 guesses</strong> to identify the player.</p>
          </div>

          <div class="p-3 rounded-xl bg-[#161c23] border border-[#444933]/30">
            <h4 class="font-headline-md text-[16px] text-[#99d3b2] font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px]">lightbulb</span>
              Progressive Hints
            </h4>
            <p>Each incorrect guess unlocks the next hint: Debut era ➔ Milestones ➔ Domestic teams ➔ Signature records ➔ Nicknames.</p>
          </div>

          <div class="p-3 rounded-xl bg-[#161c23] border border-[#444933]/30">
            <h4 class="font-headline-md text-[16px] text-white font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px] text-[#c3f400]">military_tech</span>
              Daily Match Score (0 – 650 PTS)
            </h4>
            <div class="grid grid-cols-3 gap-1.5 text-center mt-2 font-label-mono text-[11px]">
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#c3f400] font-bold block">Guess 1</span>600 pts</div>
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#c3f400] font-bold block">Guess 2</span>500 pts</div>
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#c3f400] font-bold block">Guess 3</span>400 pts</div>
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#99d3b2] font-bold block">Guess 4</span>300 pts</div>
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#99d3b2] font-bold block">Guess 5</span>200 pts</div>
              <div class="bg-[#1a2027] p-1.5 rounded border border-[#444933]/40"><span class="text-[#99d3b2] font-bold block">Guess 6</span>100 pts</div>
            </div>
            <p class="mt-2 text-xs text-[#99d3b2]">⚡ Up to +50 speed bonus points if solved within 60 seconds (used for 1v1 Friend Duels).</p>
          </div>

          <div class="p-3 rounded-xl bg-[#161c23] border border-[#444933]/30">
            <h4 class="font-headline-md text-[16px] text-[#c3f400] font-bold uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <span class="material-symbols-outlined text-[18px]">trophy</span>
              Weekly Blitz Championship (0 – 700 PTS)
            </h4>
            <p>Runs Monday to Sunday. Pure knowledge economy (100 down to 50 pts/day, max 700/week) with zero network latency bias. Tie-breakers: (1) Total points, (2) Puzzles solved, (3) Total attempts, (4) Total time, (5) Server timestamp.</p>
          </div>
        </div>

        <button id="got-it-rules-btn" class="w-full py-2.5 rounded-xl bg-[#c3f400] text-[#161e00] font-headline-md text-[18px] font-extrabold uppercase tracking-wider transition-transform active:scale-95 shadow-[0_4px_16px_rgba(195,244,0,0.35)]">
          UNDERSTOOD, LET'S PLAY!
        </button>
      </div>
    </div>
  `;

  // Dynamic Unified Drawer HTML
  const drawerHTML = `
    <div id="drawer-backdrop" class="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm hidden transition-opacity"></div>
    <aside id="nav-drawer" class="fixed top-0 bottom-0 left-0 z-[100] w-80 max-w-[85vw] bg-[#0e141b] border-r border-[#444933]/30 flex flex-col justify-between p-4 shadow-2xl transition-transform -translate-x-full duration-300 overflow-y-auto">
      
      <!-- Top Section -->
      <div class="flex flex-col gap-3">
        
        <!-- Header -->
        <div class="flex items-center justify-between pb-2 border-b border-[#444933]/30">
          <div class="flex items-center gap-2.5 cursor-pointer" onclick="window.location.href='/'">
            <img src="/assets/brand.png" alt="CrickIQ" class="w-8 h-8 object-contain">
            <div class="flex flex-col">
              <span class="font-headline-md text-[20px] font-extrabold tracking-wider text-white uppercase leading-none">CRICKIQ</span>
              <span class="font-label-sm-mono text-[9px] text-[#99d3b2] tracking-widest uppercase mt-0.5">THE DAILY WICKET</span>
            </div>
          </div>
          <button id="close-drawer-x-btn" class="w-8 h-8 rounded-full bg-[#161c23] hover:bg-[#242a32] flex items-center justify-center text-[#8e9379] hover:text-white transition-colors" aria-label="Close Navigation">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        ${
          showInstallCard
            ? `
        <!-- Contextual & Dismissible Install Card -->
        <div id="drawer-install-card" class="relative flex items-center justify-between p-2.5 rounded-xl bg-[#161c23] border border-[#c3f400]/30 shadow-[0_0_12px_rgba(195,244,0,0.1)]">
          <a href="#" data-action="install-pwa" class="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-90 transition-opacity">
            <span class="material-symbols-outlined text-[#c3f400] text-[20px] shrink-0" style="font-variation-settings: 'FILL' 1;">download</span>
            <div class="flex flex-col min-w-0">
              <span class="font-headline-md text-[14px] font-extrabold tracking-wide uppercase text-white leading-tight">Install CrickIQ</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379] truncate">Play offline • Instant access</span>
            </div>
          </a>
          <button id="dismiss-drawer-pwa-btn" class="w-6 h-6 rounded-full bg-[#1a2027] hover:bg-[#242a32] text-[#8e9379] hover:text-white flex items-center justify-center shrink-0 ml-1 transition-colors" title="Dismiss">
            <span class="material-symbols-outlined text-[14px]">close</span>
          </button>
        </div>
        `
            : ''
        }

        <!-- Section 1: PLAY -->
        <div class="flex flex-col gap-1">
          <span class="font-label-sm-mono text-[10px] uppercase tracking-widest text-[#8e9379] px-1 font-bold">Play</span>
          
          <!-- Primary Gameplay Action -->
          <a href="/play.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#161c23] border border-[#c3f400]/40 text-white hover:bg-[#242a32] transition-colors shadow-sm" data-match="/play.html">
            <span class="material-symbols-outlined text-[#c3f400] text-[22px]">sports_cricket</span>
            <div class="flex flex-col">
              <span class="font-headline-md text-[15px] font-bold tracking-wide uppercase text-[#c3f400]">Today's Challenge</span>
              <span class="font-label-sm-mono text-[9px] text-[#dde3ed]">6-guess daily mystery cricketer</span>
            </div>
          </a>

          <a href="/" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/">
            <span class="material-symbols-outlined text-[#99d3b2] text-[20px]">home</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">Home</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Daily reset &amp; streak lobby</span>
            </div>
          </a>

          ${
            hasCompletedToday
              ? `
          <a href="/results.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/results.html">
            <span class="material-symbols-outlined text-[#99d3b2] text-[20px]">fact_check</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">Today's Result</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Review completed match scorecard</span>
            </div>
          </a>
          `
              : ''
          }
        </div>

        <!-- Section 2: COMPETE -->
        <div class="flex flex-col gap-1">
          <span class="font-label-sm-mono text-[10px] uppercase tracking-widest text-[#8e9379] px-1 font-bold mt-1">Compete</span>
          
          <a href="/ranks.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/ranks.html">
            <span class="material-symbols-outlined text-[#c3f400] text-[20px]">trophy</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">Leaderboard</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Weekly Blitz &amp; Stadium Honors</span>
            </div>
          </a>

          <a href="/duels.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/duels.html">
            <span class="material-symbols-outlined text-[#99d3b2] text-[20px]">swords</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">Challenge a Friend</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">1v1 head-to-head via WhatsApp</span>
            </div>
          </a>
        </div>

        <!-- Section 3: YOUR CRICKIQ -->
        <div class="flex flex-col gap-1">
          <span class="font-label-sm-mono text-[10px] uppercase tracking-widest text-[#8e9379] px-1 font-bold mt-1">Your CrickIQ</span>
          
          <a href="/stats.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/stats.html">
            <span class="material-symbols-outlined text-[#c3f400] text-[20px]">account_circle</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">My Stats</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Guess distribution &amp; records</span>
            </div>
          </a>

          <button id="open-rules-btn" type="button" class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors text-left w-full cursor-pointer">
            <span class="material-symbols-outlined text-[#99d3b2] text-[20px]">help_outline</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">How to Play</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Daily scoring &amp; hint rules</span>
            </div>
          </button>
        </div>

        <!-- Section 4: SETTINGS & LANGUAGE -->
        <div class="flex flex-col gap-1.5 pt-2 border-t border-[#444933]/30">
          <span class="font-label-sm-mono text-[10px] uppercase tracking-widest text-[#8e9379] px-1 font-bold">Settings</span>
          
          <!-- Compact Language Selector -->
          <div class="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[#161c23] border border-[#444933]/30">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[#c3f400] text-[18px]">translate</span>
              <span class="font-body-md text-[12px] text-white">Language</span>
            </div>
            <select id="drawer-lang-select" class="bg-[#1a2027] text-[#c3f400] font-label-mono text-[11px] font-bold px-2 py-1 rounded border border-[#444933]/40 focus:outline-none focus:border-[#c3f400] cursor-pointer">
              <option value="en">English (EN)</option>
              <option value="ur">اردو (UR • RTL)</option>
              <option value="hi">हिन्दी (HI)</option>
              <option value="ar">العربية (AR • RTL)</option>
            </select>
          </div>

          <!-- Feedback & Support -->
          <a href="mailto:support@crickame.com?subject=CrickIQ%20Feedback" class="flex items-center gap-2 px-3 py-1.5 rounded-lg text-[#8e9379] hover:text-white hover:bg-[#161c23] transition-colors">
            <span class="material-symbols-outlined text-[16px]">mail</span>
            <span class="font-body-md text-[12px]">Feedback &amp; Support</span>
          </a>
        </div>

      </div>

      <!-- Bottom Meta -->
      <div class="flex flex-col gap-1.5 pt-3 border-t border-[#444933]/30 mt-3">
        <div class="flex items-center justify-between px-1">
          <div class="flex items-center gap-1 text-[#c3f400]">
            <span class="material-symbols-outlined text-[14px]" style="font-variation-settings: 'FILL' 1;">local_fire_department</span>
            <span class="font-label-mono text-[11px] font-bold"><span id="drawer-streak-num">0</span> Day Streak</span>
          </div>
          <span class="font-label-sm-mono text-[10px] text-[#8e9379]">CrickIQ v1.5</span>
        </div>
      </div>

    </aside>
  `;

  // Global toggle function with debounce to prevent double-toggle on same click
  let lastToggleTime = 0;
  window.toggleNavDrawer = function () {
    const now = Date.now();
    if (now - lastToggleTime < 250) return;
    lastToggleTime = now;

    const drawer = document.getElementById('nav-drawer');
    const backdrop = document.getElementById('drawer-backdrop');
    if (!drawer || !backdrop) return;
    const isClosed = drawer.classList.contains('-translate-x-full');
    if (isClosed) {
      drawer.classList.remove('-translate-x-full');
      backdrop.classList.remove('hidden');
      highlightActiveLink();
    } else {
      drawer.classList.add('-translate-x-full');
      backdrop.classList.add('hidden');
    }
  };

  // Language switcher logic
  window.crickiqSetLanguage = function (langId) {
    const dir = langId === 'ur' || langId === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('dir', dir);
    document.documentElement.setAttribute('lang', langId);
    localStorage.setItem('crickiq_locale', langId);

    // Update current lang button code if present in header
    const codeEl = document.getElementById('current-lang-code');
    if (codeEl) codeEl.textContent = langId.toUpperCase();

    // Sync select dropdown
    const select = document.getElementById('drawer-lang-select');
    if (select) select.value = langId;

    window.toggleNavDrawer();
  };

  function highlightActiveLink() {
    const path = window.location.pathname.replace(/\/$/, '') || '/';
    document.querySelectorAll('.drawer-nav-item').forEach((item) => {
      const match = item.getAttribute('data-match');
      const isActive =
        (path === '/' && match === '/') ||
        (path !== '/' && match !== '/' && path.endsWith(match));

      if (isActive) {
        item.classList.add('bg-[#161c23]', 'border-l-2', 'border-[#c3f400]', 'text-white');
        item.classList.remove('text-[#dde3ed]');
      } else {
        item.classList.remove('bg-[#161c23]', 'border-l-2', 'border-[#c3f400]', 'text-white');
        item.classList.add('text-[#dde3ed]');
      }
    });

    // Update dynamic streak in drawer footer
    const streakNumEl = document.getElementById('drawer-streak-num');
    if (streakNumEl) {
      streakNumEl.textContent = localStorage.getItem('crickiq_streak') || '0';
    }

    // Sync language select value
    const savedLang = localStorage.getItem('crickiq_locale') || 'en';
    const select = document.getElementById('drawer-lang-select');
    if (select) select.value = savedLang;
  }

  function mountDrawer() {
    // Remove existing outdated drawer & backdrop if any
    const oldDrawer = document.getElementById('nav-drawer');
    const oldBackdrop = document.getElementById('drawer-backdrop');
    if (oldDrawer) oldDrawer.remove();
    if (oldBackdrop) oldBackdrop.remove();

    // Remove old rules modal if any
    const oldRules = document.getElementById('crickiq-rules-modal');
    if (oldRules) oldRules.remove();

    // Append standard elements
    const container = document.createElement('div');
    container.id = 'crickiq-drawer-root';
    container.innerHTML = drawerHTML + rulesModalHTML;
    document.body.appendChild(container);

    // Wire close button and backdrop
    const closeBtn = document.getElementById('close-drawer-x-btn');
    if (closeBtn) closeBtn.onclick = window.toggleNavDrawer;

    const backdrop = document.getElementById('drawer-backdrop');
    if (backdrop) backdrop.onclick = window.toggleNavDrawer;

    // Wire dismiss install card button
    const dismissPwaBtn = document.getElementById('dismiss-drawer-pwa-btn');
    if (dismissPwaBtn) {
      dismissPwaBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        localStorage.setItem('crickiq_pwa_drawer_dismissed', 'true');
        const card = document.getElementById('drawer-install-card');
        if (card) card.remove();
      };
    }

    // Wire language dropdown select
    const langSelect = document.getElementById('drawer-lang-select');
    if (langSelect) {
      const savedLang = localStorage.getItem('crickiq_locale') || 'en';
      langSelect.value = savedLang;
      langSelect.onchange = (e) => {
        window.crickiqSetLanguage(e.target.value);
      };
    }

    // Wire Rules Modal triggers
    const modal = document.getElementById('crickiq-rules-modal');
    const openRulesBtn = document.getElementById('open-rules-btn');
    const closeRulesBtn = document.getElementById('close-rules-btn');
    const gotItBtn = document.getElementById('got-it-rules-btn');

    function openModal() {
      if (modal) modal.classList.remove('hidden');
      if (modal) modal.classList.add('flex');
    }

    function closeModal() {
      if (modal) modal.classList.add('hidden');
      if (modal) modal.classList.remove('flex');
    }

    if (openRulesBtn) openRulesBtn.onclick = openModal;
    if (closeRulesBtn) closeRulesBtn.onclick = closeModal;
    if (gotItBtn) gotItBtn.onclick = closeModal;
    if (modal) {
      modal.onclick = (e) => {
        if (e.target === modal) closeModal();
      };
    }

    // Wire any external rule links
    document.querySelectorAll('a[data-path="rules"]').forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        openModal();
      };
    });

    // Delegated click handler for any menu button or icon inside it
    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('#menu-drawer-btn, [data-action="open-drawer"], label[for="drawer-toggle"], button[aria-label*="Menu"], button[aria-label*="menu"]');
      if (trigger) {
        e.preventDefault();
        e.stopPropagation();
        window.toggleNavDrawer();
      }
    });

    highlightActiveLink();
  }

  // Mount on DOM ready or immediately
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDrawer);
  } else {
    mountDrawer();
  }
})();

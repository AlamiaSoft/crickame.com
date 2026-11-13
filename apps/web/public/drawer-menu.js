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
            <span class="font-headline-md text-[20px] font-extrabold uppercase text-white tracking-wide">How to Play CrickIQ</span>
          </div>
          <button id="close-rules-btn" class="w-8 h-8 rounded-full bg-[#1a2027] hover:bg-[#242a32] text-[#8e9379] hover:text-white flex items-center justify-center transition-colors">
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
          </div>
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

        <button id="got-it-rules-btn" class="w-full py-2.5 rounded-xl bg-[#c3f400] text-[#161e00] font-headline-md text-[17px] font-extrabold uppercase tracking-wider transition-transform active:scale-95 shadow-[0_4px_16px_rgba(195,244,0,0.35)] cursor-pointer">
          Got It, Let's Play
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

          <a href="/games.html" class="drawer-nav-item flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#dde3ed] hover:bg-[#161c23] hover:text-white transition-colors" data-match="/games.html">
            <span class="material-symbols-outlined text-[#c3f400] text-[20px]">extension</span>
            <div class="flex flex-col">
              <span class="font-body-md text-[13px] font-medium">Daily Games</span>
              <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Logic puzzles beyond cricket</span>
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

        <!-- Section 3.5: IDENTITY & GOOGLE SIGN-IN (AUTH-3) -->
        <div id="drawer-auth-container" class="my-1"></div>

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
        (path !== '/' && match !== '/' && (path.endsWith(match) || path === match.replace(/\.html$/, ''))) || (match === '/games.html' && (path.includes('gridlock') || path.includes('minefield') || path.includes('codebreak') || path.includes('games')));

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
    renderAuthSection();
    updateHeaderProfile();
    loadGoogleIdentityScript();
  }

  function updateHeaderProfile() {
    const avatar = localStorage.getItem('crickiq_player_avatar');
    if (avatar) {
      document.querySelectorAll('header img[alt="Profile"]').forEach((img) => {
        img.src = avatar;
      });
    }
  }

  function renderAuthSection() {
    const container = document.getElementById('drawer-auth-container');
    if (!container) return;

    const googleSub = localStorage.getItem('crickiq_google_sub');
    const nickname = localStorage.getItem('crickiq_player_nickname') || 'CrickIQ Player';
    const avatarUrl =
      localStorage.getItem('crickiq_player_avatar') ||
      'https://lh3.googleusercontent.com/aida-public/AB6AXuDcSumkICnVxVVTicc6pZ75zQv0qlPFHbXFf5MQtnj8TLByLVVxpayGkZzp0XZ4Q4cWuKzt12FHdwZxhDQ7bM14UIHy--qCrdMM8jeYOixbQyVHgkE6nClZBWgfpPg2QUbM0IlqZV61uv2v18AA9vGWex2J3uPzfBKmPwbFnN4EbV-yo1KosMBH0zAFz6vpwrTELO-wz3hBZhM6Wcx8AA6Cndrq6Y3BFkYFCqokQRI';

    if (googleSub) {
      container.innerHTML = `
        <div class="p-2.5 rounded-xl bg-[#161c23] border border-[#c3f400]/40 flex items-center justify-between shadow-sm">
          <div class="flex items-center gap-2.5 min-w-0">
            <img src="${avatarUrl}" alt="Avatar" class="w-8 h-8 rounded-full object-cover border border-[#c3f400]/60 shrink-0">
            <div class="flex flex-col min-w-0">
              <span class="font-headline-md text-[13px] font-bold text-white truncate">${nickname}</span>
              <span class="font-label-sm-mono text-[9px] text-[#99d3b2] flex items-center gap-1">
                <span class="material-symbols-outlined text-[12px] text-[#c3f400]" style="font-variation-settings: 'FILL' 1;">check_circle</span>
                Google Linked
              </span>
            </div>
          </div>
          <button id="drawer-signout-btn" type="button" class="px-2 py-1 rounded bg-[#1a2027] hover:bg-[#242a32] text-[10px] text-[#8e9379] hover:text-white transition-colors shrink-0">
            Sign out
          </button>
        </div>
      `;
      const signoutBtn = document.getElementById('drawer-signout-btn');
      if (signoutBtn) signoutBtn.onclick = window.crickiqSignOut;
    } else {
      container.innerHTML = `
        <div class="p-2.5 rounded-xl bg-[#161c23] border border-[#444933]/40 flex flex-col gap-1.5 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="font-label-sm-mono text-[10px] uppercase tracking-wider text-[#99d3b2] font-bold flex items-center gap-1">
              <span class="material-symbols-outlined text-[13px] text-[#c3f400]">cloud_sync</span> Cloud Continuity
            </span>
            <span class="font-label-sm-mono text-[9px] text-[#8e9379]">Optional</span>
          </div>
          <p class="font-body-md text-[11px] text-[#c4c9ac] leading-tight">Preserve your streaks &amp; duels across devices.</p>
          <div id="drawer-gsi-button" class="w-full flex justify-center min-h-[40px]">
            <button id="drawer-google-signin-btn" type="button" class="flex items-center justify-center gap-2 w-full py-1.5 px-3 rounded-lg bg-white hover:bg-slate-100 text-[#1f1f1f] font-headline-md text-[13px] font-bold transition-all shadow-sm active:scale-98">
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>
      `;
      const signinBtn = document.getElementById('drawer-google-signin-btn');
      if (signinBtn) signinBtn.onclick = window.triggerGoogleSignIn;
      renderGoogleButton();
    }
  }

  function loadGoogleIdentityScript() {
    if (document.getElementById('google-gsi-client')) return;
    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      initGoogleAuth();
    };
    document.head.appendChild(script);
  }

  function renderGoogleButton() {
    const container = document.getElementById('drawer-gsi-button');
    if (container && window.google?.accounts?.id?.renderButton) {
      try {
        container.innerHTML = '';
        window.google.accounts.id.renderButton(container, {
          theme: 'outline',
          size: 'large',
          type: 'standard',
          shape: 'rectangular',
          text: 'signin_with',
          logo_alignment: 'left',
          width: 280
        });
      } catch (err) {
        console.warn('[CrickIQ GSI] renderButton warning:', err);
      }
    }
  }

  function initGoogleAuth() {
    if (!window.google?.accounts?.id) return;
    const clientId = window.CRICKIQ_GOOGLE_CLIENT_ID || '55166359558-ls8qiialctcepta89cauheqkra21jl0g.apps.googleusercontent.com';
    try {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: window.handleGoogleCredentialResponse,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true
      });
      renderGoogleButton();
    } catch (err) {
      console.warn('[CrickIQ GSI] Init warning:', err);
    }
  }

  window.triggerGoogleSignIn = function () {
    if (window.google?.accounts?.id) {
      try {
        window.google.accounts.id.prompt((notification) => {
          if (notification.isNotDisplayed() || notification.isSkippedMoment()) {
            console.log('One tap skipped');
          }
        });
      } catch {
        // Fallback
      }
    } else {
      // Offline / Developer test prompt
      const mockEmail = prompt('Enter Google email to link/test account:', 'cricketer@gmail.com');
      if (mockEmail) {
        const mockSub = 'gsub_' + btoa(mockEmail).replace(/=/g, '');
        const mockToken = `mock_google_token_${mockSub}:${mockEmail}:${mockEmail.split('@')[0]}`;
        window.handleGoogleCredentialResponse({ credential: mockToken });
      }
    }
  };

  window.mockGoogleSignIn = async function (sub, email, name, avatar) {
    const s = sub || 'mock_sub_' + Date.now();
    const e = email || 'cricketer@example.com';
    const n = name || 'Cricketer Hero';
    const a = avatar || 'https://lh3.googleusercontent.com/avatar123';
    const token = `mock_google_token_${s}:${e}:${n}:${a}`;
    await window.handleGoogleCredentialResponse({ credential: token });
  };

  window.handleGoogleCredentialResponse = async function (response) {
    if (!response?.credential) return;
    const credential = response.credential;
    const playerId = localStorage.getItem('crickiq_player_id') || `anon_${Math.random().toString(36).slice(2, 9)}`;

    const signinBtn = document.getElementById('drawer-google-signin-btn');
    if (signinBtn) {
      signinBtn.disabled = true;
      signinBtn.innerHTML = `
        <span class="inline-block w-3 h-3 border-2 border-[#1f1f1f] border-t-transparent rounded-full animate-spin"></span>
        <span>Syncing...</span>
      `;
    }

    try {
      const apiBase = window.CRICKIQ_API_BASE || 'https://crickiq-api.amr-shah.workers.dev';
      const res = await fetch(`${apiBase}/api/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Player-ID': playerId
        },
        body: JSON.stringify({ credential, playerId })
      });

      if (!res.ok) {
        alert('Google Sign-In failed. Please try again.');
        renderAuthSection();
        return;
      }

      const data = await res.json();
      if (data.success && data.player) {
        window.CrickIQAnalytics?.trackGoogleLinked(data.recovered);
        if (data.player.id) {
          localStorage.setItem('crickiq_player_id', data.player.id);
        }
        localStorage.setItem('crickiq_google_sub', data.player.googleSub || '');
        localStorage.setItem('crickiq_player_email', data.player.email || '');
        localStorage.setItem('crickiq_player_nickname', data.player.nickname || '');
        if (data.player.avatarUrl) {
          localStorage.setItem('crickiq_player_avatar', data.player.avatarUrl);
        }
        if (data.stats) {
          localStorage.setItem('crickiq_streak', String(data.stats.currentStreak || 0));
          localStorage.setItem('crickiq_max_streak', String(data.stats.maxStreak || 0));
        }

        renderAuthSection();
        updateHeaderProfile();
        window.dispatchEvent(new CustomEvent('crickiq-auth-changed', { detail: data }));
      }
    } catch (err) {
      console.error('Error during Google Sign-In:', err);
      renderAuthSection();
    }
  };

  window.crickiqSignOut = function () {
    localStorage.removeItem('crickiq_google_sub');
    localStorage.removeItem('crickiq_player_email');
    localStorage.removeItem('crickiq_player_avatar');
    // Generate fresh anonymous ID
    const freshAnonId = 'player_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
    localStorage.setItem('crickiq_player_id', freshAnonId);
    localStorage.setItem('crickiq_player_nickname', `Player_${freshAnonId.slice(7, 12)}`);
    localStorage.setItem('crickiq_streak', '0');

    renderAuthSection();
    updateHeaderProfile();
    window.dispatchEvent(new CustomEvent('crickiq-auth-changed', { detail: { signedOut: true } }));
  };

  // Mount on DOM ready or immediately
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDrawer);
  } else {
    mountDrawer();
  }
})();

/**
 * CrickIQ Premium PWA Install Prompt Alert System
 * Authentically styled for Google Stitch Stadium Night theme.
 * Handles Android/Desktop (beforeinstallprompt) and iOS Safari (Share -> Add to Home Screen).
 */
(function initPwaInstallPrompt() {
  // Never run PWA install prompts inside native Capacitor / Android WebView wrappers
  if (
    window.__JUICEKIT_ANDROID__ ||
    window.location.protocol === 'capacitor:' ||
    window.location.origin === 'https://localhost' ||
    (window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())
  ) {
    return;
  }

  const STORAGE_KEY = 'crickiq_pwa_prompt_dismissed_time';
  const INSTALLED_KEY = 'crickiq_pwa_installed';
  const DISMISS_COOLDOWN_MS = 2 * 24 * 60 * 60 * 1000; // 48 hours

  // True standalone display mode check (native PWA window)
  function isActualStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true ||
      document.referrer.includes('android-app://')
    );
  }

  const isStandalone = isActualStandalone();
  const previouslyMarkedInstalled = localStorage.getItem(INSTALLED_KEY) === 'true';

  // Helper to remove any install buttons from drawer menus once installed in standalone mode
  function cleanupDrawerInstallButtons() {
    document.querySelectorAll('[data-action="install-pwa"]').forEach((el) => {
      el.remove();
    });
  }

  if (isStandalone) {
    console.log('[GAMEPAD PWA] Running in installed standalone mode.');
    localStorage.setItem(INSTALLED_KEY, 'true');
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', cleanupDrawerInstallButtons);
    } else {
      cleanupDrawerInstallButtons();
    }
    // Expose manual trigger even in standalone for previews & testing
    window.crickiqShowInstallPrompt = window.gamepadShowInstallPrompt = () => showInstallAlert(isIOS, true);
    return;
  }

  // If NOT running in standalone mode, but previously marked as installed:
  // User uninstalled the app or opened the app back in their web browser!
  if (previouslyMarkedInstalled) {
    console.log('[GAMEPAD PWA] Reopened in browser mode after previous install. Resetting suppression.');
    if (window.CrickIQAnalytics && typeof window.CrickIQAnalytics.trackPwaUninstalled === 'function') {
      window.CrickIQAnalytics.trackPwaUninstalled({
        reason: 'reopened_in_browser_mode',
        platform: navigator.platform,
        userAgent: navigator.userAgent
      });
    }
    // Clear suppression locks so user can re-install
    localStorage.removeItem(INSTALLED_KEY);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('crickiq_pwa_drawer_dismissed');
  }

  // Detect iOS Safari
  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua) && !window.MSStream;
  const isSafari = isIOS && /safari/.test(ua) && !/crios|fxios|optios|ucbrowser/.test(ua);

  let deferredPrompt = null;
  let promptContainer = null;

  // Listen for Chrome / Edge / Android native install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    console.log('[CrickIQ PWA] Native beforeinstallprompt captured.');
    
    // Check if dismissed recently
    const dismissedTime = localStorage.getItem(STORAGE_KEY);
    if (!dismissedTime || Date.now() - parseInt(dismissedTime, 10) > DISMISS_COOLDOWN_MS) {
      setTimeout(() => showInstallAlert(false), 1500);
    }
  });

  window.addEventListener('appinstalled', () => {
    console.log('[GAMEPAD PWA] Successfully installed!');
    localStorage.setItem(INSTALLED_KEY, 'true');
    deferredPrompt = null;
    hideInstallAlert();
    cleanupDrawerInstallButtons();
    showInstalledToast();
    if (window.CrickIQAnalytics && typeof window.CrickIQAnalytics.trackPwaInstalled === 'function') {
      window.CrickIQAnalytics.trackPwaInstalled({
        source: 'appinstalled_event',
        platform: navigator.platform,
        userAgent: navigator.userAgent
      });
    }
  });

  // For iOS or browsers where beforeinstallprompt doesn't fire immediately
  window.addEventListener('DOMContentLoaded', () => {
    wireDrawerInstallButtons();

    const dismissedTime = localStorage.getItem(STORAGE_KEY);
    const isDismissedRecently = dismissedTime && Date.now() - parseInt(dismissedTime, 10) < DISMISS_COOLDOWN_MS;

    if (!isDismissedRecently) {
      // If iOS Safari, show the iOS-specific install prompt after 2.5s
      if (isIOS) {
        setTimeout(() => showInstallAlert(true), 2500);
      } else {
        // Fallback timer for mobile browsers that delay beforeinstallprompt
        setTimeout(() => {
          if (!promptContainer && (isMobileDevice() || deferredPrompt)) {
            showInstallAlert(false);
          }
        }, 3500);
      }
    }
  });

  function isMobileDevice() {
    return /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(navigator.userAgent);
  }

  function wireDrawerInstallButtons() {
    document.querySelectorAll('[data-action="install-pwa"]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        if (typeof window.toggleNavDrawer === 'function') {
          window.toggleNavDrawer();
        }
        showInstallAlert(isIOS, true);
      });
    });
  }

  function showInstallAlert(forceIOS = false, isUserInitiated = false) {
    if (document.getElementById('crickiq-pwa-install-alert')) return;

    promptContainer = document.createElement('div');
    promptContainer.id = 'crickiq-pwa-install-alert';
    promptContainer.className =
      'fixed bottom-20 inset-x-3 z-50 max-w-md mx-auto transition-all duration-300 ease-out transform translate-y-6 opacity-0 pointer-events-auto';

    const showIOSGuide = forceIOS || (isIOS && !deferredPrompt);

    promptContainer.innerHTML = `
      <div class="relative overflow-hidden rounded-3xl bg-[#141B33]/95 backdrop-blur-2xl border border-[#1A2240] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-left font-['Inter',sans-serif]">
        <!-- Ambient Brand Glow -->
        <div class="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-[#4C8DFF]/15 blur-2xl pointer-events-none"></div>
        <div class="absolute -bottom-8 -left-8 w-24 h-24 rounded-full bg-[#FF5A5F]/10 blur-xl pointer-events-none"></div>

        <!-- Top Tag & Close Button -->
        <div class="relative z-10 flex items-center justify-between pb-3 mb-3 border-b border-[#1A2240]">
          <div class="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#1A2240] border border-[#4C8DFF]/30 text-[#8FB4FF]">
            <span class="material-symbols-outlined text-[14px] text-[#4C8DFF]">bolt</span>
            <span class="font-['Space_Grotesk'] text-[10px] font-bold tracking-widest uppercase">FAST &amp; FREE · NO APP STORE</span>
          </div>
          <button id="pwa-alert-close-btn" class="w-7 h-7 rounded-full bg-[#1A2240] hover:bg-[#253058] text-[#B4BEE0] hover:text-white flex items-center justify-center transition-colors active-press" aria-label="Close Install Prompt">
            <span class="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>

        <!-- Main Card Content -->
        <div class="relative z-10 flex items-start gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-[#0B1020] border border-[#1A2240] p-1.5 flex-shrink-0 flex items-center justify-center shadow-lg">
            <img src="/assets/gamepad-icon-192.jpeg" alt="GAMEPAD.win" class="w-9 h-9 object-contain rounded-xl">
          </div>
          <div class="flex flex-col flex-1 min-w-0">
            <h3 class="font-['Space_Grotesk'] text-lg font-bold uppercase tracking-wide text-[#F1F4FF] leading-tight">
              INSTALL GAMEPAD.win
            </h3>
            <p class="text-xs text-[#B4BEE0] leading-snug mt-1">
              Add to your home screen for full-screen games, fast offline play, and daily challenges.
            </p>
          </div>
        </div>

        <!-- Feature Chips Row -->
        <div class="relative z-10 grid grid-cols-3 gap-2 my-3.5">
          <div class="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#0B1020] border border-[#1A2240] text-center">
            <span class="material-symbols-outlined text-[14px] text-[#8DF0B0]">offline_bolt</span>
            <span class="text-[10px] font-semibold text-[#F1F4FF]">Offline Play</span>
          </div>
          <div class="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#0B1020] border border-[#1A2240] text-center">
            <span class="material-symbols-outlined text-[14px] text-[#4C8DFF]">fullscreen</span>
            <span class="text-[10px] font-semibold text-[#F1F4FF]">Full Screen</span>
          </div>
          <div class="flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl bg-[#0B1020] border border-[#1A2240] text-center">
            <span class="material-symbols-outlined text-[14px] text-[#FFC857]">verified</span>
            <span class="text-[10px] font-semibold text-[#F1F4FF]">100% Ad-Free</span>
          </div>
        </div>

        <!-- Action Area -->
        <div class="relative z-10 flex flex-col gap-2.5">
          ${
            showIOSGuide
              ? `
            <!-- iOS Safari Specific Instructions -->
            <div class="rounded-2xl bg-[#0B1020] border border-[#1A2240] p-3 flex flex-col gap-2">
              <div class="flex items-center gap-2 text-xs text-[#F1F4FF]">
                <span class="w-5 h-5 rounded-full bg-[#1A2240] border border-[#4C8DFF]/40 flex items-center justify-center font-bold text-[10px] text-[#8FB4FF]">1</span>
                <span>Tap the <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#1A2240] text-[#8FB4FF] font-semibold"><span class="material-symbols-outlined text-[13px]">ios_share</span> Share</span> button in Safari</span>
              </div>
              <div class="flex items-center gap-2 text-xs text-[#F1F4FF]">
                <span class="w-5 h-5 rounded-full bg-[#1A2240] border border-[#4C8DFF]/40 flex items-center justify-center font-bold text-[10px] text-[#8FB4FF]">2</span>
                <span>Scroll down and tap <span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#1A2240] text-white font-bold"><span class="material-symbols-outlined text-[13px] text-[#8DF0B0]">add_box</span> Add to Home Screen</span></span>
              </div>
            </div>
          `
              : `
            <!-- Android / Desktop Native Trigger -->
            <button id="pwa-install-action-btn" class="w-full h-12 rounded-2xl bg-[#FF5A5F] hover:bg-[#FF454B] text-[#0B1020] font-['Space_Grotesk'] text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-rose-950/40 active:scale-[0.98] transition-all select-none cursor-pointer">
              <span class="material-symbols-outlined text-[20px] leading-none">download</span>
              <span>INSTALL GAMEPAD.win</span>
            </button>
          `
          }

          <div class="flex items-center justify-between px-1 pt-1">
            <button id="pwa-alert-later-btn" class="text-xs text-[#B4BEE0] hover:text-white uppercase tracking-wider transition-colors cursor-pointer bg-transparent border-none">
              MAYBE LATER
            </button>
            <span class="text-[10px] text-[#B4BEE0]/70 uppercase tracking-wide">FREE · NO APP STORE NEEDED</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(promptContainer);

    // Animate in
    requestAnimationFrame(() => {
      promptContainer.classList.remove('translate-y-6', 'opacity-0');
      promptContainer.classList.add('translate-y-0', 'opacity-100');
    });

    // Event handlers
    const closeBtn = document.getElementById('pwa-alert-close-btn');
    if (closeBtn) closeBtn.onclick = () => dismissAlert(isUserInitiated);

    const laterBtn = document.getElementById('pwa-alert-later-btn');
    if (laterBtn) laterBtn.onclick = () => dismissAlert(isUserInitiated);

    const actionBtn = document.getElementById('pwa-install-action-btn');
    if (actionBtn) {
      actionBtn.onclick = async () => {
        if (deferredPrompt) {
          try {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('[GAMEPAD PWA] User prompt outcome:', outcome);
            if (outcome === 'accepted') {
              localStorage.setItem(INSTALLED_KEY, 'true');
              if (window.CrickIQAnalytics && typeof window.CrickIQAnalytics.trackPwaInstallAccepted === 'function') {
                window.CrickIQAnalytics.trackPwaInstallAccepted('in_app_banner');
              }
              hideInstallAlert();
              cleanupDrawerInstallButtons();
              showInstalledToast();
            }
          } catch (err) {
            console.error('[CrickIQ PWA] Prompt failed:', err);
          }
          deferredPrompt = null;
        } else {
          // If native prompt wasn't available, show the browser menu hint
          actionBtn.innerHTML = `
            <span class="material-symbols-outlined text-[18px] leading-none">menu</span>
            <span>TAP BROWSER MENU (⋮) & 'INSTALL'</span>
          `;
          setTimeout(() => {
            if (actionBtn) {
              actionBtn.innerHTML = `
                <span class="material-symbols-outlined text-[20px] leading-none">download</span>
                <span>ADD TO HOME SCREEN</span>
              `;
            }
          }, 4000);
        }
      };
    }
  }

  function dismissAlert(isUserInitiated) {
    if (!isUserInitiated) {
      localStorage.setItem(STORAGE_KEY, String(Date.now()));
    }
    hideInstallAlert();
  }

  function hideInstallAlert() {
    if (!promptContainer) return;
    promptContainer.classList.remove('translate-y-0', 'opacity-100');
    promptContainer.classList.add('translate-y-6', 'opacity-0');
    setTimeout(() => {
      if (promptContainer && promptContainer.parentNode) {
        promptContainer.parentNode.removeChild(promptContainer);
      }
      promptContainer = null;
    }, 300);
  }

  function showInstalledToast() {
    const toast = document.createElement('div');
    toast.className =
      'fixed top-6 inset-x-4 z-50 max-w-sm mx-auto bg-[#141B33] border border-[#4C8DFF]/60 text-white p-3.5 rounded-2xl shadow-2xl flex items-center gap-3 transition-all transform duration-300';
    toast.innerHTML = `
      <div class="w-9 h-9 rounded-xl bg-[#8DF0B0]/20 flex items-center justify-center flex-shrink-0">
        <span class="material-symbols-outlined text-[#8DF0B0] text-[22px]">check_circle</span>
      </div>
      <div class="flex flex-col">
        <span class="font-['Space_Grotesk'] font-bold uppercase tracking-wider text-[14px] text-white">GAMEPAD.win INSTALLED!</span>
        <span class="text-[11px] text-[#B4BEE0]">Launch anytime from your phone's home screen.</span>
      </div>
    `;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 400);
    }, 4000);
  }

  // Expose manual trigger function globally
  window.crickiqShowInstallPrompt = window.gamepadShowInstallPrompt = () => showInstallAlert(isIOS, true);
})();

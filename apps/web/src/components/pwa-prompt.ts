/**
 * GamePad PWA Install & Safe Update Manager (P7-09)
 * Handles:
 * - beforeinstallprompt deferred prompt & install button
 * - Service worker lifecycle updates & non-intrusive reload prompts
 * - Standalone display mode detection
 */

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export class PwaManager {
  private static instance: PwaManager;
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private updatePending = false;
  private waitingWorker: ServiceWorker | null = null;

  private constructor() {
    this.initInstallPrompt();
    this.initServiceWorkerUpdate();
  }

  public static getInstance(): PwaManager {
    if (!PwaManager.instance) {
      PwaManager.instance = new PwaManager();
    }
    return PwaManager.instance;
  }

  public isStandalone(): boolean {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  }

  public canInstall(): boolean {
    return this.deferredPrompt !== null;
  }

  private initInstallPrompt(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent('pwa:installable', { detail: { canInstall: true } }));
      this.renderInstallBannerIfEligible();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      console.log('[PWA] GamePad was successfully installed to home screen.');
      window.dispatchEvent(new CustomEvent('pwa:installed'));
    });
  }

  public async triggerInstall(): Promise<boolean> {
    if (!this.deferredPrompt) {
      return false;
    }
    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      return choice.outcome === 'accepted';
    } catch (err) {
      console.error('[PWA] Error triggering install prompt:', err);
      return false;
    }
  }

  private initServiceWorkerUpdate(): void {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // Reload on controller change if update was user-initiated
      if (this.updatePending) {
        window.location.reload();
      }
    });

    navigator.serviceWorker.ready.then((registration) => {
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (!newWorker) return;

        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.waitingWorker = newWorker;
            this.showUpdateBanner();
          }
        });
      });
    });
  }

  public applyUpdate(): void {
    if (this.waitingWorker) {
      this.updatePending = true;
      this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  }

  private showUpdateBanner(): void {
    if (typeof document === 'undefined') return;
    if (document.getElementById('pwa-update-banner')) return;

    const banner = document.createElement('div');
    banner.id = 'pwa-update-banner';
    banner.className = 'fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 p-4 rounded-xl bg-slate-900 border border-[#08BCEB]/30 shadow-2xl flex items-center justify-between gap-3 text-white animate-fade-in';
    banner.setAttribute('role', 'alert');

    const info = document.createElement('div');
    info.className = 'flex flex-col';
    const title = document.createElement('span');
    title.className = 'text-xs font-bold text-[#08BCEB]';
    title.textContent = 'UPDATE AVAILABLE';
    const desc = document.createElement('span');
    desc.className = 'text-xs text-slate-300';
    desc.textContent = 'A new version of GamePad is ready.';
    info.append(title, desc);

    const actions = document.createElement('div');
    actions.className = 'flex items-center gap-2';

    const updateBtn = document.createElement('button');
    updateBtn.className = 'px-3 py-1.5 rounded-lg bg-[#08BCEB] text-slate-950 font-bold text-xs hover:brightness-110';
    updateBtn.textContent = 'Update';
    updateBtn.addEventListener('click', () => this.applyUpdate());

    const dismissBtn = document.createElement('button');
    dismissBtn.className = 'p-1 text-slate-400 hover:text-white text-xs';
    dismissBtn.textContent = '✕';
    dismissBtn.addEventListener('click', () => banner.remove());

    actions.append(updateBtn, dismissBtn);
    banner.append(info, actions);
    document.body.appendChild(banner);
  }

  private renderInstallBannerIfEligible(): void {
    if (this.isStandalone()) return;
    // Dispatches state for UI components to bind install buttons
    const installButtons = document.querySelectorAll<HTMLElement>('[data-pwa-install]');
    installButtons.forEach(btn => {
      btn.style.display = 'inline-flex';
      btn.onclick = () => this.triggerInstall();
    });
  }
}

export const pwaManager = PwaManager.getInstance();

/**
 * GamePad Universal Ad Slot Web Component
 * Usage: <gamepad-ad-slot placement="hub-bottom|arena-footer|arena-sidebar" format="leaderboard|rectangle"></gamepad-ad-slot>
 *
 * - Strictly refuses to render on Kids Zone or legal routes (COPPA/GDPR-K airgap).
 * - Hydrates live D1 configuration from `/api/config/ads` (managed in platformadmin.gamepad.win).
 * - Mounts Adsterra 728x90 / 320x50 / 300x250 units in isolated per-slot iframes (zero atOptions collisions, zero CLS).
 * - Skips invisible/CSS-hidden slots so hidden sidebars/footers never waste ad requests.
 * - Supports `?ads_debug=1` for live multi-viewport placement auditing.
 */

import {
  buildAdsterraBannerSrcdoc,
  ensureAdNetworkLoaded,
  getAdsConfig,
  hydrateRemoteAdConfig,
  isAdAllowedOnRoute,
  isAdEligibleRoute,
  isAdsDebugMode,
  isAdsLiveForced,
  isLocalDevHost,
  selectAdsterraUnit,
  type AdFormat,
  type AdPlacement,
} from '../../services/ad-manager';

const BaseElement =
  typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as unknown as typeof HTMLElement);

export class GamepadAdSlot extends BaseElement {
  private mountedKey: string | null = null;
  private onResizeBound: (() => void) | null = null;
  private onConfigUpdatedBound: (() => void) | null = null;
  private resizeTimer: number | null = null;

  static get observedAttributes(): string[] {
    return ['placement', 'format'];
  }

  connectedCallback(): void {
    this.render();
    if (typeof window !== 'undefined') {
      if (!this.onConfigUpdatedBound) {
        this.onConfigUpdatedBound = () => this.render();
        window.addEventListener('gamepad-ads-config-updated', this.onConfigUpdatedBound);
      }
      if (!this.onResizeBound) {
        this.onResizeBound = () => {
          if (this.resizeTimer) window.clearTimeout(this.resizeTimer);
          this.resizeTimer = window.setTimeout(() => this.render(), 250);
        };
        window.addEventListener('resize', this.onResizeBound, { passive: true });
      }
      void hydrateRemoteAdConfig().then(() => this.render());
    }
  }

  disconnectedCallback(): void {
    if (typeof window !== 'undefined') {
      if (this.onResizeBound) {
        window.removeEventListener('resize', this.onResizeBound);
        this.onResizeBound = null;
      }
      if (this.onConfigUpdatedBound) {
        window.removeEventListener('gamepad-ads-config-updated', this.onConfigUpdatedBound);
        this.onConfigUpdatedBound = null;
      }
    }
    if (this.resizeTimer) {
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = null;
    }
  }

  attributeChangedCallback(): void {
    this.mountedKey = null;
    this.render();
  }

  private get placement(): AdPlacement {
    const val = this.getAttribute('placement');
    if (val === 'arena-footer' || val === 'arena-sidebar' || val === 'hub-bottom') {
      return val;
    }
    return 'hub-bottom';
  }

  private get format(): AdFormat {
    return this.getAttribute('format') === 'rectangle' ? 'rectangle' : 'leaderboard';
  }

  private isContainerVisible(): boolean {
    if (typeof window === 'undefined') return true;
    let node: HTMLElement | null = this as unknown as HTMLElement;
    while (node && node !== document.body) {
      const style = window.getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') {
        return false;
      }
      node = node.parentElement;
    }
    return true;
  }

  private render(): void {
    // Hard COPPA / child-safety guard
    if (!isAdEligibleRoute()) {
      this.hidden = true;
      this.innerHTML = '';
      this.mountedKey = null;
      return;
    }

    const cfg = getAdsConfig();
    const debug = isAdsDebugMode();
    const isLocal = isLocalDevHost() && !isAdsLiveForced();
    const allowedLive = isAdAllowedOnRoute(cfg) && !isLocal;

    if (!allowedLive && !debug) {
      this.hidden = true;
      this.innerHTML = '';
      this.mountedKey = null;
      return;
    }

    this.hidden = false;
    const isRect = this.format === 'rectangle';
    const placement = this.placement;
    const slotId = cfg.slots?.[placement] || '';
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;

    const containerClass = isRect
      ? 'w-[300px] min-h-[250px] mx-auto'
      : 'w-full max-w-[728px] min-h-[50px] sm:min-h-[90px] mx-auto';

    if (debug) {
      const unit = cfg.provider === 'adsterra' ? selectAdsterraUnit(this.format, vw, cfg.adsterra) : null;
      const statusBadge = cfg.enabled ? `${cfg.provider.toUpperCase()} LIVE` : 'PAUSED IN ADMIN';
      const debugKey = `debug:${placement}:${this.format}:${statusBadge}:${unit?.width ?? 0}x${unit?.height ?? 0}`;
      if (this.mountedKey === debugKey) return;
      this.mountedKey = debugKey;
      const sizeCopy = unit
        ? `Adsterra ${unit.width}×${unit.height} (${unit.key.slice(0, 8)}…)`
        : isRect
          ? '300×250 Rectangle (Landscape Sidebar)'
          : '728×90 Desktop / 320×50 Mobile Banner';
      this.innerHTML = `
        <aside aria-label="Advertisement preview" data-ad-debug="1" class="gp-ad-shell w-full flex flex-col items-center justify-center my-2">
          <div class="${containerClass} rounded-xl border border-dashed border-cyan-400/40 bg-[#0F172A]/75 text-slate-400 flex flex-col items-center justify-center gap-1 px-3 py-2 text-center select-none">
            <span class="text-[9px] font-mono uppercase tracking-[0.18em] text-cyan-300/80">AD SLOT · ${placement.toUpperCase()} · ${statusBadge}</span>
            <span class="text-[11px] font-mono text-slate-400">${sizeCopy}</span>
          </div>
        </aside>
      `;
      return;
    }

    // Do not fire live ad network requests for slots hidden by responsive CSS breakpoints
    if (!this.isContainerVisible()) {
      return;
    }

    ensureAdNetworkLoaded();

    if (cfg.provider === 'adsterra') {
      const unit = selectAdsterraUnit(this.format, vw, cfg.adsterra);
      if (!unit) {
        this.hidden = true;
        this.innerHTML = '';
        return;
      }

      const mountKey = `adsterra:${placement}:${unit.key}:${unit.width}x${unit.height}`;
      if (this.mountedKey === mountKey) return;
      this.mountedKey = mountKey;

      this.innerHTML = `
        <aside aria-label="Advertisement" class="gp-ad-shell w-full flex flex-col items-center justify-center my-2">
          <span class="text-[9px] font-mono uppercase tracking-[0.16em] text-slate-500 mb-1">Advertisement</span>
          <div data-gp-ad-provider="adsterra" data-gp-ad-placement="${placement}" data-gp-ad-key="${unit.key}"
               class="rounded-xl overflow-hidden flex items-center justify-center mx-auto"
               style="width:${unit.width}px;max-width:100%;height:${unit.height}px;background: var(--gp-surface, #101733); border: 1px solid var(--gp-border, #28376B);">
          </div>
        </aside>
      `;

      const host = this.querySelector('[data-gp-ad-provider="adsterra"]');
      if (host) {
        const iframe = document.createElement('iframe');
        iframe.title = 'Advertisement';
        iframe.width = String(unit.width);
        iframe.height = String(unit.height);
        iframe.frameBorder = '0';
        iframe.scrolling = 'no';
        iframe.style.width = `${unit.width}px`;
        iframe.style.maxWidth = '100%';
        iframe.style.height = `${unit.height}px`;
        iframe.style.border = '0';
        iframe.style.display = 'block';
        iframe.style.overflow = 'hidden';
        iframe.srcdoc = buildAdsterraBannerSrcdoc(unit);
        host.appendChild(iframe);
      }
      return;
    }

    if (cfg.provider === 'adsense' && cfg.clientId && slotId) {
      const mountKey = `adsense:${placement}:${slotId}`;
      if (this.mountedKey === mountKey) return;
      this.mountedKey = mountKey;
      this.innerHTML = `
        <aside aria-label="Advertisement" class="gp-ad-shell w-full flex flex-col items-center justify-center my-2">
          <span class="text-[9px] font-mono uppercase tracking-[0.16em] text-slate-500 mb-1">Advertisement</span>
          <div class="${containerClass} rounded-xl overflow-hidden flex items-center justify-center" style="background: var(--gp-surface, #101733); border: 1px solid var(--gp-border, #28376B);">
            <ins class="adsbygoogle"
                 style="display:block;width:100%;height:${isRect ? '250px' : '90px'};"
                 data-ad-client="${cfg.clientId}"
                 data-ad-slot="${slotId}"
                 data-ad-format="auto"
                 data-full-width-responsive="true"></ins>
          </div>
        </aside>
      `;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        /* AdSense queue push deferred */
      }
      return;
    }

    // Generic container ready for Monetag / custom tag mounting by data-ad-slot
    this.innerHTML = `
      <aside aria-label="Advertisement" class="gp-ad-shell w-full flex flex-col items-center justify-center my-2">
        <span class="text-[9px] font-mono uppercase tracking-[0.16em] text-slate-500 mb-1">Advertisement</span>
        <div data-gp-ad-provider="${cfg.provider}" data-gp-ad-placement="${placement}" data-gp-ad-slot="${slotId}"
             class="${containerClass} rounded-xl overflow-hidden flex items-center justify-center"
             style="background: var(--gp-surface, #101733); border: 1px solid var(--gp-border, #28376B);">
        </div>
      </aside>
    `;
  }
}

export function registerAdSlotComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-ad-slot')) {
    customElements.define('gamepad-ad-slot', GamepadAdSlot);
  }
}

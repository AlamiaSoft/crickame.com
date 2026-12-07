/**
 * GamePad Universal Ad Slot Web Component
 * Usage: <gamepad-ad-slot placement="hub-bottom|arena-footer|arena-sidebar" format="leaderboard|rectangle"></gamepad-ad-slot>
 *
 * - Strictly refuses to render on Kids Zone or legal routes (COPPA/GDPR-K airgap).
 * - Auto-collapses cleanly when ads are unconfigured in production (zero broken boxes).
 * - Supports `?ads_debug=1` for live multi-viewport placement auditing.
 */

import {
  ensureAdNetworkLoaded,
  getAdsConfig,
  isAdEligibleRoute,
  isAdsDebugMode,
  type AdFormat,
  type AdPlacement,
} from '../../services/ad-manager';

const BaseElement =
  typeof HTMLElement !== 'undefined'
    ? HTMLElement
    : (class {} as unknown as typeof HTMLElement);

export class GamepadAdSlot extends BaseElement {
  static get observedAttributes(): string[] {
    return ['placement', 'format'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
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

  private render(): void {
    // Hard COPPA / child-safety guard
    if (!isAdEligibleRoute()) {
      this.hidden = true;
      this.innerHTML = '';
      return;
    }

    const cfg = getAdsConfig();
    const debug = isAdsDebugMode();

    if (!cfg.enabled && !debug) {
      this.hidden = true;
      this.innerHTML = '';
      return;
    }

    this.hidden = false;
    const isRect = this.format === 'rectangle';
    const placement = this.placement;
    const slotId = cfg.slots?.[placement] || '';

    const containerClass = isRect
      ? 'w-[300px] min-h-[250px] mx-auto'
      : 'w-full max-w-[728px] min-h-[50px] sm:min-h-[90px] mx-auto';

    if (debug && !cfg.enabled) {
      this.innerHTML = `
        <aside aria-label="Advertisement preview" class="gp-ad-shell w-full flex flex-col items-center justify-center my-2">
          <div class="${containerClass} rounded-xl border border-dashed border-cyan-400/40 bg-[#0F172A]/75 text-slate-400 flex flex-col items-center justify-center gap-1 px-3 py-2 text-center select-none">
            <span class="text-[9px] font-mono uppercase tracking-[0.18em] text-cyan-300/80">AD SLOT · ${placement.toUpperCase()}</span>
            <span class="text-[11px] font-mono text-slate-400">${isRect ? '300×250 Rectangle (Landscape Sidebar)' : '728×90 Desktop / 320×50 Mobile Banner'}</span>
          </div>
        </aside>
      `;
      return;
    }

    ensureAdNetworkLoaded();

    if (cfg.provider === 'adsense' && cfg.clientId && slotId) {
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

    // Generic container ready for Adsterra / Monetag / custom tag mounting by data-ad-slot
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

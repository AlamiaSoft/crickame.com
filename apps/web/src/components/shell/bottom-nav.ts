/**
 * GamePad Universal Category Bottom Navigation Component
 * Native Web Component `<gamepad-bottom-nav active="home|cards|puzzles|arcade|kids|ranks|none">`
 *
 * Clean, badge-free navigation: full-width bottom bar on mobile, sleek centered dock on desktop.
 */

export type NavigationTab = 'home' | 'cards' | 'puzzles' | 'arcade' | 'kids' | 'ranks' | 'none';

interface TabItem {
  id: Exclude<NavigationTab, 'none'>;
  label: string;
  href: string;
  icon: string;
}

export const CANONICAL_TABS: TabItem[] = [
  { id: 'home', label: 'Home', href: '/', icon: 'home' },
  { id: 'puzzles', label: 'Puzzles', href: '/puzzles', icon: 'extension' },
  { id: 'arcade', label: 'Arcade', href: '/arcade', icon: 'rocket_launch' },
  { id: 'cards', label: 'Cards', href: '/cards', icon: 'style' },
  { id: 'kids', label: 'Kids', href: '/kids', icon: 'child_care' },
  { id: 'ranks', label: 'Ranks', href: '/ranks', icon: 'trophy' },
];

const BaseElement =
  typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

const TAB_SVGS: Record<Exclude<NavigationTab, 'none'>, string> = {
  home: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"></path></svg>`,
  cards: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="3"></rect><path d="M8 6h.01M16 18h.01M12 10l2 2-2 2-2-2 2-2z"></path></svg>`,
  puzzles: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"></rect><rect x="13" y="3" width="8" height="8" rx="2"></rect><rect x="3" y="13" width="8" height="8" rx="2"></rect><rect x="13" y="13" width="8" height="8" rx="2"></rect></svg>`,
  arcade: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 11h4m-2-2v4m7-2h.01m3 0h.01M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"></path></svg>`,
  kids: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0"></path></svg>`,
  ranks: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM12 14v5M8 20h8"></path></svg>`,
};

export class GamepadBottomNav extends BaseElement {
  static get observedAttributes(): string[] {
    return ['active'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get active(): NavigationTab {
    return (this.getAttribute('active') as NavigationTab) || 'home';
  }

  set active(val: NavigationTab) {
    this.setAttribute('active', val);
  }

  private render(): void {
    const activeTab = this.active;

    this.innerHTML = `
      <nav aria-label="Main navigation" class="fixed bottom-0 inset-x-0 lg:bottom-4 lg:inset-x-auto lg:left-1/2 lg:-translate-x-1/2 z-50 pb-safe lg:pb-0 bg-[#0F1530]/95 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.65)] lg:shadow-[0_12px_36px_rgba(0,0,0,0.6)] border-t lg:border border-[#28376B] lg:rounded-full font-['Inter',sans-serif]">
        <div class="w-full lg:w-auto flex justify-around lg:justify-center items-center h-[64px] lg:h-[60px] px-1.5 sm:px-3 lg:px-4 lg:gap-1.5">
          ${CANONICAL_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            const textClass = isActive
              ? 'text-[#F8FAFF] font-semibold'
              : 'text-[#9FB0D9] hover:text-[#F8FAFF] font-normal';
            const iconColor = isActive ? 'text-[#08BCEB]' : 'text-[#9FB0D9]';
            const activePill = isActive ? 'lg:bg-white/10 lg:rounded-full' : 'lg:hover:bg-white/5 lg:rounded-full';
            const ariaCurrent = isActive ? 'aria-current="page"' : '';
            const svgIcon = TAB_SVGS[tab.id] || '';

            return `
              <a href="${tab.href}" 
                 data-tab="${tab.id}" 
                 ${ariaCurrent}
                 class="flex flex-col lg:flex-row items-center justify-center min-w-[54px] lg:min-w-0 lg:px-3.5 min-h-[46px] lg:min-h-[40px] py-1 lg:gap-2 transition-all ${textClass} ${activePill} group active-press text-decoration-none">
                <span class="transition-transform ${iconColor} ${isActive ? 'scale-105' : 'group-hover:scale-105'}">
                  ${svgIcon}
                </span>
                <span class="text-[11px] lg:text-xs tracking-tight mt-0.5 lg:mt-0 whitespace-nowrap">
                  ${tab.label}
                </span>
              </a>
            `;
          }).join('')}
        </div>
      </nav>
    `;
  }
}

export function registerBottomNavComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-bottom-nav')) {
    customElements.define('gamepad-bottom-nav', GamepadBottomNav);
  }
}

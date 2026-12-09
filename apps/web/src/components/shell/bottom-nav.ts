/**
 * GamePad Universal Category Bottom Navigation Component
 * Native Web Component `<gamepad-bottom-nav active="home|cards|puzzles|arcade|kids|ranks|none">`
 *
 * Clean, badge-free navigation: full-width bottom bar on mobile, sleek centered dock on desktop.
 */

export type NavigationTab =
  | 'home'
  | 'categories'
  | 'studio'
  | 'ranks'
  | 'cards'
  | 'puzzles'
  | 'arcade'
  | 'board'
  | 'kids'
  | 'none';

type CanonicalTabId = 'home' | 'categories' | 'studio' | 'ranks';

interface TabItem {
  id: CanonicalTabId;
  label: string;
  href: string;
  icon: string;
}

export const CANONICAL_TABS: TabItem[] = [
  { id: 'home', label: 'Home', href: '/', icon: 'home' },
  { id: 'categories', label: 'Categories', href: '/categories', icon: 'grid_view' },
  { id: 'studio', label: 'Studio', href: '/studio', icon: 'auto_awesome' },
  { id: 'ranks', label: 'Ranks', href: '/ranks', icon: 'trophy' },
];

const BaseElement =
  typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

const TAB_SVGS: Record<CanonicalTabId, string> = {
  home: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"></path></svg>`,
  categories: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"></rect><rect x="13" y="3" width="8" height="8" rx="2"></rect><rect x="3" y="13" width="8" height="8" rx="2"></rect><rect x="13" y="13" width="8" height="8" rx="2"></rect></svg>`,
  studio: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"></path><path d="M5 19l1-2.5L8.5 15.5 6 14.5 5 12l-1 2.5L1.5 15.5 4 16.5 5 19z"></path></svg>`,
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
    const rawActive = this.active;
    const activeTab: CanonicalTabId | 'none' =
      rawActive === 'puzzles' ||
      rawActive === 'arcade' ||
      rawActive === 'board' ||
      rawActive === 'cards' ||
      rawActive === 'kids'
        ? 'categories'
        : rawActive;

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

/**
 * GamePad Universal Category Bottom Navigation Component (P9-00)
 * Native Web Component `<gamepad-bottom-nav active="home|cards|puzzles|kids|ranks">`
 */

export type NavigationTab = 'home' | 'cards' | 'puzzles' | 'arcade' | 'kids' | 'ranks';

interface TabItem {
  id: NavigationTab;
  label: string;
  href: string;
  icon: string;
  badge?: string;
  badgeClass?: string;
}

export const CANONICAL_TABS: TabItem[] = [
  {
    id: 'home',
    label: 'Home',
    href: '/',
    icon: 'home'
  },
  {
    id: 'cards',
    label: 'Cards',
    href: '/cards',
    icon: 'style'
  },
  {
    id: 'puzzles',
    label: 'Puzzles',
    href: '/puzzles',
    icon: 'extension',
    badge: '9 GAMES',
    badgeClass: 'bg-[#08BCEB]/20 text-[#08BCEB]'
  },
  {
    id: 'arcade',
    label: 'Arcade',
    href: '/arcade',
    icon: 'rocket_launch',
    badge: 'NEW',
    badgeClass: 'bg-cyan-500/20 text-cyan-300'
  },
  {
    id: 'kids',
    label: 'Kids',
    href: '/kids',
    icon: 'child_care',
    badge: 'SAFE',
    badgeClass: 'bg-amber-500/20 text-amber-300'
  },
  {
    id: 'ranks',
    label: 'Ranks',
    href: '/ranks',
    icon: 'trophy'
  }
];

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

const TAB_SVGS: Record<NavigationTab, string> = {
  home: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"></path></svg>`,
  cards: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="3"></rect><path d="M8 6h.01M16 18h.01M12 10l2 2-2 2-2-2 2-2z"></path></svg>`,
  puzzles: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2"></rect><rect x="13" y="3" width="8" height="8" rx="2"></rect><rect x="3" y="13" width="8" height="8" rx="2"></rect><rect x="13" y="13" width="8" height="8" rx="2"></rect></svg>`,
  arcade: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 11h4m-2-2v4m7-2h.01m3 0h.01M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"></path></svg>`,
  kids: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M9 10h.01M15 10h.01M9.5 15a3.5 3.5 0 0 0 5 0"></path></svg>`,
  ranks: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM12 14v5M8 20h8"></path></svg>`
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
      <nav class="fixed bottom-0 inset-x-0 z-50 pb-safe bg-[#0F1530]/95 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.7)] border-t border-[#1F2850] font-['Inter',sans-serif]">
        <div class="w-full max-w-[var(--fluid-max-hub)] mx-auto flex justify-around items-center h-[68px] sm:h-[72px] px-2 sm:px-4">
          ${CANONICAL_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            const textClass = isActive
              ? 'text-[#F1F4FF] font-semibold'
              : 'text-[#B4BEE0] hover:text-[#F1F4FF] font-normal';
            const iconColor = isActive ? 'text-[#4C8DFF]' : 'text-[#B4BEE0]';
            const ariaCurrent = isActive ? 'aria-current="page"' : '';
            const svgIcon = TAB_SVGS[tab.id] || '';

            return `
              <a href="${tab.href}" 
                 data-tab="${tab.id}" 
                 ${ariaCurrent}
                 class="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] py-1 transition-all ${textClass} relative group active-press">
                ${tab.badge ? `
                  <span class="pointer-events-none absolute -top-1.5 px-1.5 py-0.2 rounded-full text-[8px] font-mono font-black uppercase tracking-tight scale-90 ${tab.badgeClass}">
                    ${tab.badge}
                  </span>
                ` : ''}
                <span class="transition-transform ${iconColor} ${isActive ? 'scale-110' : 'group-hover:scale-105'}">
                  ${svgIcon}
                </span>
                <span class="text-[11px] sm:text-[12px] tracking-tight mt-1">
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

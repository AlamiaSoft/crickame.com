/**
 * GamePad Universal Category Bottom Navigation Component (P9-00)
 * Native Web Component `<gamepad-bottom-nav active="home|cards|puzzles|kids|ranks">`
 */

export type NavigationTab = 'home' | 'cards' | 'puzzles' | 'kids' | 'ranks';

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
    href: '/card-table.html',
    icon: 'style'
  },
  {
    id: 'puzzles',
    label: 'Puzzles',
    href: '/play.html?game=merge-rush',
    icon: 'bolt',
    badge: 'DAILY #1',
    badgeClass: 'bg-[#08BCEB]/20 text-[#08BCEB]'
  },
  {
    id: 'kids',
    label: 'Kids',
    href: '/kids.html',
    icon: 'child_care',
    badge: 'SAFE',
    badgeClass: 'bg-amber-500/20 text-amber-300'
  },
  {
    id: 'ranks',
    label: 'Ranks',
    href: '/ranks.html',
    icon: 'trophy'
  }
];

const BaseElement = typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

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
      <nav class="fixed bottom-0 inset-x-0 z-50 pb-safe bg-[#050B2B]/95 backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.7)] border-t border-[#26365F]/80">
        <div class="w-full max-w-[var(--fluid-max-hub)] mx-auto flex justify-around items-center h-16 px-[var(--fluid-gutter)]">
          ${CANONICAL_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            const textClass = isActive
              ? 'text-[#08BCEB] font-bold'
              : 'text-[#AAB7D4] hover:text-[#F8FAFF] font-medium';
            const iconClass = isActive
              ? 'text-[#08BCEB] scale-110'
              : 'text-[#AAB7D4]';
            const ariaCurrent = isActive ? 'aria-current="page"' : '';

            return `
              <a href="${tab.href}" 
                 data-tab="${tab.id}" 
                 ${ariaCurrent}
                 class="flex flex-col items-center justify-center min-w-[56px] min-h-[48px] py-1 transition-all ${textClass} relative group">
                ${tab.badge ? `
                  <span class="absolute -top-1.5 px-1 py-0.2 rounded-full text-[8px] font-mono font-black uppercase tracking-tight scale-90 ${tab.badgeClass}">
                    ${tab.badge}
                  </span>
                ` : ''}
                <span class="material-symbols-outlined text-2xl transition-transform ${iconClass}">
                  ${tab.icon}
                </span>
                <span class="font-mono text-[10px] uppercase tracking-wider mt-0.5">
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

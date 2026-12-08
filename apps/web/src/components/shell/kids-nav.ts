/**
 * GamePad Kids Zone Dedicated Bottom Navigation Component
 * Native Web Component `<gamepad-kids-nav active="home|mind|logic|music|trophies">`
 * Clean, badge-free navigation across Kids Zone sections.
 */

export type KidsNavigationTab = 'home' | 'mind' | 'logic' | 'music' | 'trophies' | 'pictures' | 'numbers' | 'letters';

interface KidsTabItem {
  id: 'home' | 'mind' | 'logic' | 'music' | 'trophies';
  label: string;
  href: string;
  svg: string;
}

export const CANONICAL_KIDS_TABS: KidsTabItem[] = [
  {
    id: 'home',
    label: 'Kids',
    href: '/kids',
    svg: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8v10h-6v-6H9v6H3z"></path></svg>`,
  },
  {
    id: 'mind',
    label: 'Memory',
    href: '/kids#mind-games',
    svg: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-2.04z"></path><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-2.04z"></path></svg>`,
  },
  {
    id: 'logic',
    label: 'Numbers',
    href: '/kids#logic-games',
    svg: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="3" width="7" height="7" rx="1.5"></rect><rect x="14" y="14" width="7" height="7" rx="1.5"></rect><path d="M6 14v4a2 2 0 0 0 2 2h6"></path></svg>`,
  },
  {
    id: 'music',
    label: 'Music',
    href: '/kids#music-games',
    svg: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>`,
  },
  {
    id: 'trophies',
    label: 'Trophies',
    href: '/kids#kids-trophy-shelf',
    svg: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2"></path><path d="M18 9h2a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-2"></path><path d="M6 3h12v7a6 6 0 0 1-12 0V3z"></path><path d="M12 16v5"></path><path d="M8 21h8"></path></svg>`,
  },
];

const BaseElement =
  typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

export class GamepadKidsNav extends BaseElement {
  static get observedAttributes(): string[] {
    return ['active'];
  }

  connectedCallback(): void {
    this.render();
  }

  attributeChangedCallback(): void {
    this.render();
  }

  get active(): KidsNavigationTab {
    return (this.getAttribute('active') as KidsNavigationTab) || 'home';
  }

  set active(val: KidsNavigationTab) {
    this.setAttribute('active', val);
  }

  private normalizeActive(tab: KidsNavigationTab): 'home' | 'mind' | 'logic' | 'music' | 'trophies' {
    if (tab === 'pictures' || tab === 'letters') return 'mind';
    if (tab === 'numbers') return 'logic';
    if (tab === 'mind' || tab === 'logic' || tab === 'music' || tab === 'trophies') return tab;
    return 'home';
  }

  private render(): void {
    const activeTab = this.normalizeActive(this.active);

    this.innerHTML = `
      <nav aria-label="Kids Zone navigation" class="fixed bottom-0 inset-x-0 z-50 pb-safe bg-[#140C38]/95 backdrop-blur-xl shadow-[0_-4px_28px_rgba(20,12,56,0.85)] border-t border-[#8B7CF0]/30 font-['Inter',sans-serif]">
        <div class="w-full max-w-3xl mx-auto flex justify-around items-center h-[64px] px-2">
          ${CANONICAL_KIDS_TABS.map((tab) => {
            const isActive = tab.id === activeTab;
            const textClass = isActive
              ? 'text-[#FFD66B] font-bold'
              : 'text-[#E0D9FF]/75 hover:text-white font-medium';
            const iconColor = isActive ? 'text-[#FFD66B]' : 'text-[#E0D9FF]/75';
            const ariaCurrent = isActive ? 'aria-current="page"' : '';

            return `
              <a href="${tab.href}" 
                 data-tab="${tab.id}" 
                 ${ariaCurrent}
                 class="flex flex-col items-center justify-center min-w-[56px] min-h-[46px] py-1 transition-all ${textClass} group active:scale-95 text-decoration-none">
                <span class="transition-transform ${iconColor} ${isActive ? 'scale-105' : 'group-hover:scale-105'}">
                  ${tab.svg}
                </span>
                <span class="text-[11px] mt-0.5 tracking-tight text-center whitespace-nowrap">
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

export function registerKidsNavComponent(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('gamepad-kids-nav')) {
    customElements.define('gamepad-kids-nav', GamepadKidsNav);
  }
}

registerKidsNavComponent();

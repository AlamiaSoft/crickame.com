/**
 * Accessible Badge & Status Pill Primitive (P7-02)
 */

export type BadgeVariant = 'streak' | 'category-cards' | 'category-puzzles' | 'category-kids' | 'live' | 'neutral';

export interface BadgeOptions {
  text: string;
  variant?: BadgeVariant;
  icon?: string;
  className?: string;
}

export function createBadge(options: BadgeOptions): HTMLElement {
  const badge = document.createElement('span');

  const baseClasses = [
    'inline-flex',
    'items-center',
    'gap-1.5',
    'px-2.5',
    'py-1',
    'rounded-full',
    'text-xs',
    'font-bold',
    'select-none',
  ];

  const variantClasses: Record<BadgeVariant, string[]> = {
    streak: ['bg-[#12224F]', 'border', 'border-[#26365F]', 'text-[#FFC21C]'],
    'category-cards': ['bg-[#881337]/50', 'border', 'border-[#E11D48]/40', 'text-rose-200'],
    'category-puzzles': ['bg-[#172554]/50', 'border', 'border-[#08BCEB]/40', 'text-cyan-200'],
    'category-kids': ['bg-[#064E3B]/50', 'border', 'border-[#F59E0B]/40', 'text-amber-200'],
    live: ['bg-emerald-950/80', 'border', 'border-emerald-500/50', 'text-emerald-400'],
    neutral: ['bg-[#0B1742]', 'border', 'border-[#26365F]', 'text-slate-300'],
  };

  const selectedVariant = options.variant || 'neutral';

  badge.className = [
    ...baseClasses,
    ...variantClasses[selectedVariant],
    options.className || '',
  ].filter(Boolean).join(' ');

  if (options.icon) {
    const iconSpan = document.createElement('span');
    iconSpan.className = 'material-symbols-outlined text-[14px] leading-none';
    iconSpan.textContent = options.icon;
    iconSpan.setAttribute('aria-hidden', 'true');
    badge.appendChild(iconSpan);
  }

  const textNode = document.createTextNode(options.text);
  badge.appendChild(textNode);

  return badge;
}

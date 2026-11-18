/**
 * Accessible Card Primitive (P7-02)
 */

export type CardCategoryTheme = 'default' | 'cards' | 'puzzles' | 'kids';

export interface CardOptions {
  title: string;
  description?: string;
  categoryTheme?: CardCategoryTheme;
  badgeText?: string;
  badgeIcon?: string;
  actionText?: string;
  actionUrl?: string;
  className?: string;
}

export function createCard(options: CardOptions): HTMLElement {
  const card = document.createElement('article');

  const baseClasses = [
    'flex',
    'flex-col',
    'rounded-2xl',
    'bg-[#0B1742]',
    'border',
    'border-[#26365F]',
    'p-5',
    'transition-all',
    'hover:border-[#08BCEB]/50',
    'hover:bg-[#12224F]/70',
    'hover:shadow-lg',
  ];

  const themeBorderClasses: Record<CardCategoryTheme, string> = {
    default: 'border-[#26365F]',
    cards: 'hover:border-[#E11D48]/60 hover:shadow-rose-950/20',
    puzzles: 'hover:border-[#08BCEB]/60 hover:shadow-cyan-950/20',
    kids: 'hover:border-[#F59E0B]/60 hover:shadow-amber-950/20',
  };

  const theme = options.categoryTheme || 'default';
  card.className = [...baseClasses, themeBorderClasses[theme], options.className || ''].filter(Boolean).join(' ');

  // Top Row (Title + Badge)
  const header = document.createElement('div');
  header.className = 'flex items-start justify-between gap-3 mb-2';

  const titleEl = document.createElement('h3');
  titleEl.className = 'font-display font-bold text-lg text-white leading-snug';
  titleEl.textContent = options.title;
  header.appendChild(titleEl);

  if (options.badgeText) {
    const badge = document.createElement('span');
    badge.className = 'text-xs font-bold px-2 py-0.5 rounded-full bg-[#12224F] border border-[#26365F] text-[#08BCEB]';
    badge.textContent = options.badgeText;
    header.appendChild(badge);
  }

  card.appendChild(header);

  // Description
  if (options.description) {
    const descEl = document.createElement('p');
    descEl.className = 'text-sm text-slate-300 leading-relaxed mb-4 flex-grow';
    descEl.textContent = options.description;
    card.appendChild(descEl);
  }

  // Action
  if (options.actionText && options.actionUrl) {
    const actionEl = document.createElement('a');
    actionEl.href = options.actionUrl;
    actionEl.className =
      'mt-auto inline-flex items-center justify-center font-bold text-sm px-4 py-2.5 rounded-xl bg-[#1769F5] hover:bg-[#1255cc] text-white transition-all min-h-[44px] cursor-pointer';
    actionEl.textContent = options.actionText;
    card.appendChild(actionEl);
  }

  return card;
}

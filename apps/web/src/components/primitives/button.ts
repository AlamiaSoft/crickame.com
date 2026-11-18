/**
 * Accessible Button Primitive (P7-02)
 * Enforces 44px minimum touch target, focus visible rings, and ARIA attributes.
 */

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'cards' | 'puzzles' | 'kids';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonOptions {
  text: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  ariaLabel?: string;
  disabled?: boolean;
  icon?: string;
  onClick?: (event: MouseEvent) => void;
  className?: string;
}

export function createButton(options: ButtonOptions): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.disabled = !!options.disabled;
  if (options.ariaLabel) {
    btn.setAttribute('aria-label', options.ariaLabel);
  }

  // Base accessible styling (44px min touch target, focus ring)
  const baseClasses = [
    'inline-flex',
    'items-center',
    'justify-center',
    'font-bold',
    'rounded-xl',
    'transition-all',
    'select-none',
    'cursor-pointer',
    'disabled:opacity-50',
    'disabled:cursor-not-allowed',
    'min-h-[44px]',
    'min-w-[44px]',
    'focus-visible:outline-none',
    'focus-visible:ring-2',
    'focus-visible:ring-[#08BCEB]',
    'focus-visible:ring-offset-2',
    'focus-visible:ring-offset-[#050B2B]',
  ];

  // Size sizing classes
  const sizeClasses: Record<ButtonSize, string[]> = {
    sm: ['text-xs', 'px-3', 'py-1.5', 'gap-1.5'],
    md: ['text-sm', 'px-4', 'py-2.5', 'gap-2'],
    lg: ['text-base', 'px-6', 'py-3.5', 'gap-2.5'],
  };

  // Variant classes
  const variantClasses: Record<ButtonVariant, string[]> = {
    primary: ['bg-[#1769F5]', 'hover:bg-[#1255cc]', 'text-white', 'shadow-md'],
    secondary: ['bg-[#0B1742]', 'hover:bg-[#12224F]', 'text-white', 'border', 'border-[#26365F]'],
    outline: ['bg-transparent', 'hover:bg-[#0B1742]', 'text-[#08BCEB]', 'border', 'border-[#08BCEB]'],
    ghost: ['bg-transparent', 'hover:bg-[#0B1742]/60', 'text-slate-300', 'hover:text-white'],
    danger: ['bg-rose-600', 'hover:bg-rose-700', 'text-white'],
    cards: ['bg-[#E11D48]', 'hover:bg-[#be123c]', 'text-white', 'shadow-md'],
    puzzles: ['bg-[#08BCEB]', 'hover:bg-[#079bc2]', 'text-slate-950', 'font-black', 'shadow-md'],
    kids: ['bg-[#F59E0B]', 'hover:bg-[#d97706]', 'text-slate-950', 'font-black', 'shadow-md'],
  };

  const selectedSize = options.size || 'md';
  const selectedVariant = options.variant || 'primary';

  btn.className = [
    ...baseClasses,
    ...sizeClasses[selectedSize],
    ...variantClasses[selectedVariant],
    options.className || '',
  ].filter(Boolean).join(' ');

  if (options.icon) {
    const iconSpan = document.createElement('span');
    iconSpan.className = 'material-symbols-outlined text-[18px] leading-none';
    iconSpan.textContent = options.icon;
    iconSpan.setAttribute('aria-hidden', 'true');
    btn.appendChild(iconSpan);
  }

  const textNode = document.createTextNode(options.text);
  btn.appendChild(textNode);

  if (options.onClick) {
    btn.addEventListener('click', options.onClick);
  }

  return btn;
}

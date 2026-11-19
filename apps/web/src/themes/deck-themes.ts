/**
 * GamePad Card Deck Themes & Table Cloth Felt Catalog (P11-03)
 * Decoupled presentation layer:
 * Theme and felt selection is strictly cosmetic and never affects card hierarchy, suit following, or engine state.
 */

export type DeckThemeId = 'imperial-gold' | 'classic-dark' | 'cyber-gold';

export interface DeckThemeDefinition {
  id: DeckThemeId;
  name: string;
  description: string;
  badgeText: string;
  cardFaceClass: string;
  cardBackClass: string;
  cardBorderClass: string;
  suitColors: {
    spades: string;
    hearts: string;
    diamonds: string;
    clubs: string;
  };
  rankTextClass: string;
}

export const DECK_THEMES: Record<DeckThemeId, DeckThemeDefinition> = {
  'imperial-gold': {
    id: 'imperial-gold',
    name: 'Imperial Dark Gold',
    description: 'Burnished dark gold carbon face complemented by light luminous yellow-gold figures and obsidian gold foil back.',
    badgeText: 'RECOMMENDED',
    cardFaceClass: 'bg-gradient-to-b from-[#1D1709] via-[#251E0C] to-[#151005] text-[#FEF08A] border-amber-400/80 shadow-[0_4px_18px_rgba(245,158,11,0.30)]',
    cardBackClass: 'bg-gradient-to-br from-[#261E0B] via-[#0B0904] to-[#33270E] border-amber-400/90 shadow-lg shadow-amber-950/60',
    cardBorderClass: 'border-amber-400/80',
    suitColors: {
      spades: 'text-[#FBBF24]',
      hearts: 'text-[#F43F5E]',
      diamonds: 'text-[#FB7185]',
      clubs: 'text-[#F59E0B]'
    },
    rankTextClass: 'font-black tracking-tight text-[#FEF08A] drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]'
  },
  'classic-dark': {
    id: 'classic-dark',
    name: 'GamePad Classic Ivory',
    description: 'Original high-contrast ivory faces with midnight navy backs and vivid classic red/black suits.',
    badgeText: 'CLASSIC',
    cardFaceClass: 'bg-[#F8FAFC] text-gray-900 border-gray-300 shadow-md',
    cardBackClass: 'bg-[#0B1742] border-[#08BCEB]/50 shadow-md',
    cardBorderClass: 'border-gray-200',
    suitColors: {
      spades: 'text-gray-950',
      hearts: 'text-red-600',
      diamonds: 'text-red-600',
      clubs: 'text-gray-950'
    },
    rankTextClass: 'font-extrabold text-gray-900'
  },
  'cyber-gold': {
    id: 'cyber-gold',
    name: 'Cyber Neon Navy',
    description: 'Deep midnight navy card faces, luminous electric cyan spades, and neon accent figures.',
    badgeText: 'NEON',
    cardFaceClass: 'bg-[#0A1128] text-amber-100 border-[#08BCEB]/70 shadow-[0_0_16px_rgba(8,188,235,0.25)]',
    cardBackClass: 'bg-gradient-to-br from-[#121E48] via-[#050B2B] to-[#1E1B4B] border-[#08BCEB]/80 shadow-lg',
    cardBorderClass: 'border-[#08BCEB]/60',
    suitColors: {
      spades: 'text-[#08BCEB]',
      hearts: 'text-rose-400',
      diamonds: 'text-amber-400',
      clubs: 'text-emerald-400'
    },
    rankTextClass: 'font-black tracking-tight text-white'
  }
};

export type TableFeltId = 'casino-green' | 'royal-purple' | 'imperial-maroon' | 'midnight-sapphire' | 'obsidian-carbon';

export interface TableFeltDefinition {
  id: TableFeltId;
  name: string;
  accentColor: string;
  gradient: string;
}

export const TABLE_FELTS: Record<TableFeltId, TableFeltDefinition> = {
  'casino-green': {
    id: 'casino-green',
    name: 'Casino Emerald Green',
    accentColor: '#10B981',
    gradient: 'radial-gradient(ellipse at center, #0B3824 0%, #062316 60%, #020F09 100%)'
  },
  'royal-purple': {
    id: 'royal-purple',
    name: 'Royal Amethyst Purple',
    accentColor: '#A855F7',
    gradient: 'radial-gradient(ellipse at center, #2C1654 0%, #1A0D33 60%, #0B0517 100%)'
  },
  'imperial-maroon': {
    id: 'imperial-maroon',
    name: 'Imperial Burgundy Maroon',
    accentColor: '#F43F5E',
    gradient: 'radial-gradient(ellipse at center, #3E101B 0%, #260A11 60%, #120307 100%)'
  },
  'midnight-sapphire': {
    id: 'midnight-sapphire',
    name: 'Midnight Sapphire Blue',
    accentColor: '#08BCEB',
    gradient: 'radial-gradient(ellipse at center, #0F254B 0%, #091730 60%, #030A17 100%)'
  },
  'obsidian-carbon': {
    id: 'obsidian-carbon',
    name: 'Obsidian Carbon Felt',
    accentColor: '#94A3B8',
    gradient: 'radial-gradient(ellipse at center, #1E1F29 0%, #111218 60%, #070709 100%)'
  }
};

const THEME_STORAGE_KEY = 'gamepad_deck_theme';
const FELT_STORAGE_KEY = 'gamepad_table_cloth';

export function getActiveDeckTheme(): DeckThemeDefinition {
  if (typeof window === 'undefined') {
    return DECK_THEMES['imperial-gold'];
  }
  const saved = localStorage.getItem(THEME_STORAGE_KEY) as DeckThemeId;
  return DECK_THEMES[saved] || DECK_THEMES['imperial-gold'];
}

export function setActiveDeckTheme(themeId: DeckThemeId): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(THEME_STORAGE_KEY, themeId);
    window.dispatchEvent(new CustomEvent('gamepad-deck-theme-changed', { detail: { themeId } }));
  }
}

export function getActiveTableFelt(): TableFeltDefinition {
  if (typeof window === 'undefined') {
    return TABLE_FELTS['casino-green'];
  }
  const saved = localStorage.getItem(FELT_STORAGE_KEY) as TableFeltId;
  return TABLE_FELTS[saved] || TABLE_FELTS['casino-green'];
}

export function setActiveTableFelt(feltId: TableFeltId): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(FELT_STORAGE_KEY, feltId);
    window.dispatchEvent(new CustomEvent('gamepad-felt-changed', { detail: { feltId } }));
  }
}

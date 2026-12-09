import { GameId } from './types';

export interface CosmeticItem {
  id: string;
  game: GameId;
  name: string;
  description: string;
  price: number;
  swatch: string;
}

export const AD_FREE_PASS_PRICE = 500;
export const REWARDED_SHOP_COINS = 75;
export const ENDLESS_REVIVE_COIN_COST = 60;
export const ENDLESS_BOOST_COIN_COST = 35;

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Slice & Balance Blades
  { id: 'chef', game: 'slice', name: 'Chef Steel', description: 'Crisp stainless trail with gold sparks', price: 0, swatch: '#38BDF8' },
  { id: 'katana', game: 'slice', name: 'Neon Katana', description: 'Razor cyan arc with rapid draw chime', price: 120, swatch: '#22D3EE' },
  { id: 'laser', game: 'slice', name: 'Plasma Laser', description: 'Crimson beam flash along every slice', price: 180, swatch: '#FB7185' },
  { id: 'wheel', game: 'slice', name: 'Pizza Wheel', description: 'Golden rotary cutter with crumb burst', price: 240, swatch: '#F59E0B' },

  // Snack Drop Jars
  { id: 'classic', game: 'merge', name: 'Clear Glass', description: 'Midnight crystal container and rim', price: 0, swatch: '#94A3B8' },
  { id: 'frosted', game: 'merge', name: 'Frosted Ice', description: 'Glacial cyan frame with snowlight glow', price: 140, swatch: '#38BDF8' },
  { id: 'neon_jar', game: 'merge', name: 'Arcade Violet', description: 'Electric indigo glass rim', price: 220, swatch: '#A78BFA' },
  { id: 'bento', game: 'merge', name: 'Gilded Bento', description: 'Warm amber lacquer container walls', price: 300, swatch: '#F59E0B' },

  // Orbit Snap Trails
  { id: 'streak', game: 'orbit', name: 'Prism Streak', description: 'Dynamic color-shifting streak trail', price: 0, swatch: '#F59E0B' },
  { id: 'solar', game: 'orbit', name: 'Solar Flare', description: 'Blazing amber-crimson plasma wake', price: 140, swatch: '#FB7185' },
  { id: 'aurora', game: 'orbit', name: 'Aurora Ribbon', description: 'Emerald-cyan northern lights ribbon', price: 220, swatch: '#10B981' },
  { id: 'void', game: 'orbit', name: 'Void Comet', description: 'Ultraviolet starlight shimmer trail', price: 300, swatch: '#A855F7' },

  // Tiny Horde Hulls
  { id: 'amber', game: 'horde', name: 'Amber Core', description: 'Signature gold-hull starfighter', price: 0, swatch: '#F59E0B' },
  { id: 'cyan', game: 'horde', name: 'Cyan Stealth', description: 'Ice-blue interceptor finish', price: 150, swatch: '#38BDF8' },
  { id: 'crimson', game: 'horde', name: 'Crimson Wing', description: 'Rose-crimson assault chassis', price: 240, swatch: '#FB7185' },
  { id: 'emerald', game: 'horde', name: 'Emerald Guard', description: 'Vanguard emerald-teal hull plating', price: 300, swatch: '#10B981' },

  // Ricochet Shot Blasters
  { id: 'cobalt', game: 'ricochet', name: 'Cobalt Pulse', description: 'Precision cyan carom beam', price: 0, swatch: '#38BDF8' },
  { id: 'emerald_ray', game: 'ricochet', name: 'Emerald Laser', description: 'High-contrast phosphor green slug', price: 140, swatch: '#10B981' },
  { id: 'solar_lance', game: 'ricochet', name: 'Solar Lance', description: 'Molten gold ricochet plasma', price: 220, swatch: '#F59E0B' },
  { id: 'violet_rail', game: 'ricochet', name: 'Violet Rail', description: 'Hyper-violet bank tracer bolt', price: 300, swatch: '#A78BFA' },

  // Stack & Crush Tower Finishes
  { id: 'prism', game: 'stack', name: 'Classic Prism', description: 'Shifting rainbow-hue slabs', price: 0, swatch: '#818CF8' },
  { id: 'titanium', game: 'stack', name: 'Brushed Titanium', description: 'Cool steel architectural slabs', price: 150, swatch: '#94A3B8' },
  { id: 'marble', game: 'stack', name: 'Neon Marble', description: 'Vibrant cyan-magenta gradient tower', price: 240, swatch: '#22D3EE' },
  { id: 'obsidian', game: 'stack', name: 'Obsidian Gold', description: 'Dark charcoal slabs with gold bevels', price: 320, swatch: '#FBBF24' },

  // Flip & Stick Runners
  { id: 'volt', game: 'flip', name: 'Neon Volt', description: 'Amber-gold runner with plasma scarf', price: 0, swatch: '#FBBF24' },
  { id: 'cyber', game: 'flip', name: 'Cyber Mint', description: 'Electric cyan-emerald speedster', price: 140, swatch: '#22D3EE' },
  { id: 'magma', game: 'flip', name: 'Magma Dash', description: 'Crimson flame trail & heat sparks', price: 220, swatch: '#FB7185' },
  { id: 'phantom', game: 'flip', name: 'Phantom Violet', description: 'Ultraviolet stealth runner wake', price: 300, swatch: '#A78BFA' },

  // Pocket Golf Balls & Trails
  { id: 'classic_ball', game: 'golf', name: 'Pearl Dimple', description: 'Crisp white tour ball & emerald trail', price: 0, swatch: '#F8FAFC' },
  { id: 'neon_orb', game: 'golf', name: 'Cyan Tracer', description: 'Luminous cyan ricochet ribbon', price: 140, swatch: '#38BDF8' },
  { id: 'gold_orb', game: 'golf', name: 'Midas Gold', description: 'Gilded championship sphere & sparkles', price: 220, swatch: '#FBBF24' },
  { id: 'plasma_orb', game: 'golf', name: 'Crimson Comet', description: 'Rose-magenta turbo streak ball', price: 300, swatch: '#FB7185' },

  // Carrom Strike Strikers
  { id: 'ivory_star', game: 'carrom', name: 'Ivory Star', description: 'Classic carved tournament striker', price: 0, swatch: '#F8FAFC' },
  { id: 'jade_lotus', game: 'carrom', name: 'Jade Lotus', description: 'Emerald lacquer inlay disc', price: 150, swatch: '#10B981' },
  { id: 'gold_crown', game: 'carrom', name: 'Gold Crown', description: 'Royal brass championship striker', price: 240, swatch: '#FBBF24' },
  { id: 'neon_prism', game: 'carrom', name: 'Neon Prism', description: 'Electric cyan carbon-fiber striker', price: 320, swatch: '#38BDF8' },

  // Turbo Ludo Token Sets
  { id: 'cyan_royal', game: 'ludo', name: 'Cyan Royal', description: 'Tactical cyan crown pawns', price: 0, swatch: '#38BDF8' },
  { id: 'emerald_crest', game: 'ludo', name: 'Emerald Crest', description: 'Jade vanguard shield tokens', price: 140, swatch: '#34D399' },
  { id: 'rose_ruby', game: 'ludo', name: 'Rose Ruby', description: 'Crimson gemstone pawn set', price: 220, swatch: '#FB7185' },
  { id: 'solar_gold', game: 'ludo', name: 'Solar Gold', description: 'Gilded heirloom championship pawns', price: 300, swatch: '#FACC15' },

  // Classic Ludo Board Editions
  { id: 'royal_parchment', game: 'classic_ludo', name: 'Royal Parchment', description: 'Warm ivory & walnut traditional Ludo board', price: 0, swatch: '#F8FAFC' },
  { id: 'midnight_velvet', game: 'classic_ludo', name: 'Midnight Slate', description: 'Deep slate tournament board with glowing stars', price: 160, swatch: '#1E293B' },
  { id: 'emerald_club', game: 'classic_ludo', name: 'Emerald Felt', description: 'Heritage tabletop felt with brass trim', price: 240, swatch: '#065F46' },
  { id: 'imperial_gold', game: 'classic_ludo', name: 'Imperial Gold', description: 'Gilded crown tokens & dark mahogany rail', price: 320, swatch: '#F59E0B' },
];

export const DEFAULT_EQUIPPED_COSMETICS: Record<GameId, string> = {
  slice: 'chef',
  merge: 'classic',
  orbit: 'streak',
  horde: 'amber',
  ricochet: 'cobalt',
  stack: 'prism',
  flip: 'volt',
  golf: 'classic_ball',
  carrom: 'ivory_star',
  ludo: 'cyan_royal',
  classic_ludo: 'royal_parchment',
};

export const DEFAULT_UNLOCKED_COSMETICS: Record<GameId, string[]> = {
  slice: ['chef'],
  merge: ['classic'],
  orbit: ['streak'],
  horde: ['amber'],
  ricochet: ['cobalt'],
  stack: ['prism'],
  flip: ['volt'],
  golf: ['classic_ball'],
  carrom: ['ivory_star'],
  ludo: ['cyan_royal'],
  classic_ludo: ['royal_parchment'],
};

export function getCosmeticsForGame(game: GameId): CosmeticItem[] {
  return COSMETIC_CATALOG.filter((item) => item.game === game);
}

import type { GameSpecMechanic } from './gameSpec';
import type { HudStageIcon } from './standardHud';
import type { GameId } from './types';

export type EngineInputModel =
  | 'tap'
  | 'drag_joystick'
  | 'drag_aim'
  | 'swipe'
  | 'board_tap';

export interface EngineRegistryEntry {
  id: GameId;
  title: string;
  tagline: string;
  category: 'arcade' | 'physics' | 'puzzle' | 'board';
  inputModel: EngineInputModel;
  gestureLabel: string;
  hudIcon: HudStageIcon;
  accentHex: string;
  supportsDaily: boolean;
  supportsDuel: boolean;
  supportsUgc: boolean;
  /** Nearest GameSpecV1 mechanic family for remixing or AI-assisted inspiration */
  specFamily: GameSpecMechanic;
}

/**
 * Canonical Phase 2 Engine Registry unifying metadata, input contracts,
 * HUD glyphs, and GameSpecV1 family mappings across all 11 built-in games.
 */
export const ARCADE_ENGINE_REGISTRY: Record<GameId, EngineRegistryEntry> = {
  slice: {
    id: 'slice',
    title: 'Slice & Balance',
    tagline: 'Swipe once to slice the exact target weight on the scale.',
    category: 'physics',
    inputModel: 'swipe',
    gestureLabel: 'Swipe to Cut',
    hudIcon: 'scissors',
    accentHex: '#22D3EE',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'target_flick',
  },
  merge: {
    id: 'merge',
    title: 'Snack Drop',
    tagline: 'Drop matching treats to fuse giant Crown Melons below the rim.',
    category: 'physics',
    inputModel: 'drag_aim',
    gestureLabel: 'Drag & Drop',
    hudIcon: 'merge',
    accentHex: '#FBBF24',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'brick_breaker',
  },
  orbit: {
    id: 'orbit',
    title: 'Orbit Snap',
    tagline: 'Tap to slingshot between planets for core streaks and grazes.',
    category: 'arcade',
    inputModel: 'tap',
    gestureLabel: 'Tap to Launch',
    hudIcon: 'orbit',
    accentHex: '#F59E0B',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'tap_fly',
  },
  horde: {
    id: 'horde',
    title: 'Tiny Horde',
    tagline: 'Drag to steer while auto-firing, draft upgrades, outlast every sector.',
    category: 'arcade',
    inputModel: 'drag_joystick',
    gestureLabel: 'Drag to Steer',
    hudIcon: 'swords',
    accentHex: '#38BDF8',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'arena_shooter',
  },
  ricochet: {
    id: 'ricochet',
    title: 'Ricochet Shot',
    tagline: 'Bank laser bolts off bunkers and chain barrels to clear bots.',
    category: 'puzzle',
    inputModel: 'drag_aim',
    gestureLabel: 'Drag & Release',
    hudIcon: 'target',
    accentHex: '#34D399',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'target_flick',
  },
  stack: {
    id: 'stack',
    title: 'Stack & Crush',
    tagline: 'Tap to slam moving slabs and chain golden Crush streaks.',
    category: 'arcade',
    inputModel: 'tap',
    gestureLabel: 'Tap to Drop',
    hudIcon: 'layers',
    accentHex: '#FB7185',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'lane_runner',
  },
  flip: {
    id: 'flip',
    title: 'Flip & Stick',
    tagline: 'Tap to flip gravity between rails and dodge corridor hazards.',
    category: 'arcade',
    inputModel: 'tap',
    gestureLabel: 'Tap to Flip',
    hudIcon: 'zap',
    accentHex: '#818CF8',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: false,
    specFamily: 'tap_fly',
  },
  golf: {
    id: 'golf',
    title: 'Pocket Golf',
    tagline: 'Pull back to bank trickshots off bumpers and portals for Aces.',
    category: 'physics',
    inputModel: 'drag_aim',
    gestureLabel: 'Pull to Putt',
    hudIcon: 'flag',
    accentHex: '#2DD4BF',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'target_flick',
  },
  carrom: {
    id: 'carrom',
    title: 'Carrom Strike',
    tagline: 'Slide the striker, flick pockets, and cover the Red Queen.',
    category: 'board',
    inputModel: 'drag_aim',
    gestureLabel: 'Slide & Flick',
    hudIcon: 'disc',
    accentHex: '#FBBF24',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'target_flick',
  },
  ludo: {
    id: 'ludo',
    title: 'Turbo Ludo',
    tagline: 'Roll dice, capture rivals for bonus turns, race to the crown.',
    category: 'board',
    inputModel: 'board_tap',
    gestureLabel: 'Tap Die',
    hudIcon: 'crown',
    accentHex: '#38BDF8',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'lane_runner',
  },
  classic_ludo: {
    id: 'classic_ludo',
    title: 'Classic Ludo',
    tagline: 'Full 15×15 board with 4 tokens, safe stars, and 2P–4P / 2v2 modes.',
    category: 'board',
    inputModel: 'board_tap',
    gestureLabel: 'Tap Die',
    hudIcon: 'crown',
    accentHex: '#34D399',
    supportsDaily: true,
    supportsDuel: true,
    supportsUgc: true,
    specFamily: 'lane_runner',
  },
};

export function getEngineRegistryEntry(gameId: GameId): EngineRegistryEntry {
  return ARCADE_ENGINE_REGISTRY[gameId];
}

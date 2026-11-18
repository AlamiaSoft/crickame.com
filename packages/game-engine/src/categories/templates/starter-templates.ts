/**
 * GamePad Category Starter Templates (P9-12)
 * Provides minimal compliant boilerplate manifests for each category engine.
 */

import type { GameManifest } from '@crickiq/shared';
import { CardCategoryEngine } from '../card/card-engine';
import { PuzzleCategoryEngine } from '../puzzle/puzzle-engine';
import { KidsCategoryEngine } from '../kids/kids-engine';
import { TriviaCategoryEngine } from '../trivia/trivia-engine';

/**
 * Minimal Starter Manifest for Card Games (e.g. Bhaabi, Rung)
 */
export const CARD_STARTER_MANIFEST: GameManifest = {
  id: 'template-card-game',
  name: 'Template Card Game',
  category: 'cards',
  version: '1.0.0',
  description: 'Starter template for multiplayer trick-taking card games.',
  minPlayers: 4,
  maxPlayers: 4,
  defaultSeats: 4,
  capabilities: ['multiplayer_turn_based', 'bot_ai', 'dom_render'],
  renderType: 'dom',
  thumbnailUrl: '/assets/games/card-placeholder.png',
  enabled: true
};

/**
 * Minimal Starter Manifest for Puzzle Games (e.g. GridLock, Number Steps)
 */
export const PUZZLE_STARTER_MANIFEST: GameManifest = {
  id: 'template-puzzle-game',
  name: 'Template Puzzle Game',
  category: 'puzzles',
  version: '1.0.0',
  description: 'Starter template for single-player daily puzzles.',
  minPlayers: 1,
  maxPlayers: 1,
  defaultSeats: 1,
  capabilities: ['single_player_daily', 'single_player_practice', 'dom_render'],
  renderType: 'dom',
  thumbnailUrl: '/assets/games/puzzle-placeholder.png',
  enabled: true
};

/**
 * Minimal Starter Manifest for Kids Games (e.g. Math Drag, Animal Match)
 */
export const KIDS_STARTER_MANIFEST: GameManifest = {
  id: 'template-kids-game',
  name: 'Template Kids Game',
  category: 'kids',
  version: '1.0.0',
  description: 'Starter template for COPPA-compliant educational kids games.',
  minPlayers: 1,
  maxPlayers: 1,
  defaultSeats: 1,
  capabilities: ['single_player_practice', 'audio_narration', 'dom_render'],
  renderType: 'dom',
  thumbnailUrl: '/assets/games/kids-placeholder.png',
  enabled: true
};

/**
 * Minimal Starter Manifest for Trivia Games
 */
export const TRIVIA_STARTER_MANIFEST: GameManifest = {
  id: 'template-trivia-game',
  name: 'Template Trivia Game',
  category: 'trivia',
  version: '1.0.0',
  description: 'Starter template for timed trivia and quiz games.',
  minPlayers: 1,
  maxPlayers: 8,
  defaultSeats: 4,
  capabilities: ['multiplayer_turn_based', 'single_player_daily', 'move_timer', 'dom_render'],
  renderType: 'dom',
  thumbnailUrl: '/assets/games/trivia-placeholder.png',
  enabled: true
};

export function createStarterEngines() {
  return {
    card: new CardCategoryEngine(),
    puzzle: new PuzzleCategoryEngine(),
    kids: new KidsCategoryEngine(),
    trivia: new TriviaCategoryEngine()
  };
}

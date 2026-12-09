/**
 * GamePad Manifest and Capability Contracts (P3-05)
 * Defines static and runtime game metadata, supported features, and configuration schemas.
 */

export type GameCategory = 'cards' | 'puzzles' | 'arcade' | 'board' | 'kids' | 'trivia';

export type GameCapability =
  | 'multiplayer_turn_based'
  | 'multiplayer_realtime'
  | 'single_player_daily'
  | 'single_player_practice'
  | 'bot_ai'
  | 'voice_notes'
  | 'canvas_render'
  | 'dom_render'
  | 'audio_narration'
  | 'move_timer';

export type RenderType = 'dom' | 'canvas' | 'hybrid';

export interface GameManifest {
  /** Unique game slug / identifier (e.g., 'bhaabi', 'merge-rush', 'number-steps') */
  id: string;
  /** Display title */
  name: string;
  /** Primary category */
  category: GameCategory;
  /** Semantic version string */
  version: string;
  /** Short description for catalogues and metadata */
  description: string;
  /** Minimum number of players required */
  minPlayers: number;
  /** Maximum supported players */
  maxPlayers: number;
  /** Default seating count for standard room allocation */
  defaultSeats: number;
  /** Declared platform capabilities */
  capabilities: GameCapability[];
  /** Default rendering engine preference */
  renderType: RenderType;
  /** Public preview image / thumbnail path */
  thumbnailUrl: string;
  /** Optional documentation / rules page URL */
  rulesUrl?: string;
  /** Whether the game is publicly visible and playable in production */
  enabled: boolean;
  /** Optional flag for beta / experimental testing */
  isExperimental?: boolean;
}

export interface GameRuntimeConfig {
  /** Per-turn countdown timer in seconds (0 = disabled / untimed) */
  turnTimeoutSeconds: number;
  /** AI bot difficulty level */
  botSkillLevel: 'novice' | 'intermediate' | 'expert';
  /** Sound and audio prompt toggle */
  audioEnabled: boolean;
  /** Category or game specific options */
  customOptions?: Record<string, unknown>;
}

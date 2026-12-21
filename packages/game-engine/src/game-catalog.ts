/**
 * GAMEPAD.win — Centralized Game Catalog Single Source of Truth (SOT)
 *
 * Powers Home, Category Hubs (/puzzles, /arcade, /cards, /kids), Leaderboards (/ranks),
 * 1v1 Duels (/duels), How to Play (/how-to-play), 404 quick-picks, and canonical metadata.
 *
 * Zero hardcoded game lists in HTML templates.
 */

import { PLATFORM_SCORING_CONFIG } from './scoring-sot';
import type { GameOrientationPolicy } from './hud-contract';

export type GameCategory = 'puzzles' | 'arcade' | 'board' | 'cards' | 'kids';
export type PuzzleSubcategory = 'logic' | 'math' | 'words';
export type KidsSection = 'mind' | 'logic' | 'music';

export interface GameCatalogEntry {
  /** Canonical game slug used across routes & icons (matches game-icons.ts key) */
  id: string;
  /** Backend API / scoring game_id when legacy alias differs (defaults to `id`) */
  apiId?: string;
  /** Canonical player-facing display name */
  name: string;
  /** Primary hub category */
  category: GameCategory;
  /** Puzzle filter group (for /puzzles hub) */
  puzzleGroup?: PuzzleSubcategory;
  /** Kids section (for /kids hub) */
  kidsSection?: KidsSection;
  /** Concise mechanic / genre tag (e.g. 'Path Logic', 'Space Shooter') */
  subgenre: string;
  /** Concise play time or mode tag (e.g. '4 min', '5 stages', '2–8 players') */
  metaLabel: string;
  /** Natural 1-sentence hook (zero AI slop, zero technical specs) */
  shortDescription: string;
  /** Short 2–3 step player guide for /how-to-play and in-arena '?' modal */
  howToPlay: string[];
  /** Canonical URL path (or full external URL for cards.gamepad.win) */
  route: string;
  /** Canonical SEO URL */
  canonicalUrl: string;
  /** True if route opens a separate GamePad subdomain */
  external?: boolean;
  /** Accent gradient for card artwork tiles */
  gradient: [string, string];
  /** Key in apps/web/src/assets/game-icons.ts */
  iconKey: string;
  /** Included in Daily Challenge progress & Grand Slam */
  dailyEligible?: boolean;
  /** Shown in Home "Today's dailies" rail */
  featuredDaily?: boolean;
  /** Supported in 1v1 Duels (/duels) */
  duelEligible?: boolean;
  /** Shown in Home "All games" grid */
  showInHomeAll?: boolean;
  /** Shown in /ranks leaderboard selector */
  leaderboardGroup?: 'puzzle' | 'arcade';
  /** Coming soon teaser (not yet playable) */
  comingSoon?: boolean;
  /** Kids activity age minimum (for /kids) */
  minAge?: number;
  /** Natural default HUD orientation policy (HUD v2) */
  orientationPolicy?: GameOrientationPolicy;
}

export const CARDS_APP_ORIGIN = 'https://cards.gamepad.win';
export const PLAY_ORIGIN = 'https://play.gamepad.win';

export const GAME_CATALOG: readonly GameCatalogEntry[] = [
  // =========================================================================
  // DAILY PUZZLES (11)
  // =========================================================================
  {
    id: 'gridlock',
    name: 'GridLock',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Isometric 3D Block Shift',
    metaLabel: '4 min',
    shortDescription: 'Slide luminous 3D blockers and guide the cyan Key Cube onto the Exit Pad.',
    howToPlay: [
      'Drag or tap a highlighted 3D block to slide it along its valid floor track.',
      'Vertical violet monoliths slide along columns; horizontal amber bars slide along rows.',
      'Slide the glowing cyan Key Cube onto the golden Exit Pad within Par moves.',
    ],
    route: '/puzzles/gridlock',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/gridlock`,
    gradient: ['#2BE4FF', '#4C8DFF'],
    iconKey: 'gridlock',
    dailyEligible: true,
    featuredDaily: false, // Featured as Hero Daily Challenge on Home
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'merge-rush',
    name: 'Merge Rush',
    category: 'puzzles',
    puzzleGroup: 'math',
    subgenre: 'Tile Merge',
    metaLabel: '2 min',
    shortDescription: 'Merge matching numbers and wildcards until one final tile remains.',
    howToPlay: [
      'Drag a tile onto an adjacent matching number (or wildcard) to combine them.',
      'Plan ahead so no isolated tiles get stranded.',
      'Clear the board down to a single tile in as few moves as possible.',
    ],
    route: '/puzzles/merge-rush',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/merge-rush`,
    gradient: ['#34D399', '#047857'],
    iconKey: 'merge-rush',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'daily-flip',
    name: 'Daily Flip',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Memory',
    metaLabel: '2 min',
    shortDescription: 'Flip cards to match every pair in the fewest moves.',
    howToPlay: [
      'Tap any two cards to reveal their icons.',
      'Remember card positions to match all pairs with minimal flips.',
      'Play today’s Daily Board or practice custom grid sizes.',
    ],
    route: '/puzzles/daily-flip',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/daily-flip`,
    gradient: ['#FFC857', '#F59E0B'],
    iconKey: 'daily-flip',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'target-six',
    name: 'Target Six',
    category: 'puzzles',
    puzzleGroup: 'math',
    subgenre: 'Math',
    metaLabel: '4 min',
    shortDescription: 'Combine six numbers with + − × ÷ to hit the exact target.',
    howToPlay: [
      'Pick two numbers and an operator (+, −, ×, ÷) to build a new number.',
      'Each tile can be used once per chain.',
      'Hit the exact daily target in par steps for a 5-star score.',
    ],
    route: '/puzzles/target-six',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/target-six`,
    gradient: ['#60A5FA', '#2563EB'],
    iconKey: 'target-six',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'word-ladder',
    apiId: 'word-ladder-duel',
    name: 'Word Ladder',
    category: 'puzzles',
    puzzleGroup: 'words',
    subgenre: 'Words',
    metaLabel: '3 min',
    shortDescription: 'Change one letter at a time to reach the target word.',
    howToPlay: [
      'Enter a valid word that differs by exactly one letter from the previous word.',
      'Climb from the starting word to the target word.',
      'Match or beat par steps to earn top stars.',
    ],
    route: '/puzzles/word-ladder',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/word-ladder`,
    gradient: ['#A78BFA', '#5B21B6'],
    iconKey: 'word-ladder',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'circuit-run',
    name: 'Circuit Run',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Logic',
    metaLabel: '3 min',
    shortDescription: 'Connect numbered nodes in order to power the full board.',
    howToPlay: [
      'Trace one continuous line from node 1 through every checkpoint in order.',
      'Respect wall barriers and visit every cell on the grid.',
      'Finish quickly with zero hints for a 5-star run.',
    ],
    route: '/puzzles/circuit-run',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/circuit-run`,
    gradient: ['#F59E0B', '#B45309'],
    iconKey: 'circuit-run',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'number-steps',
    name: 'Number Steps',
    category: 'puzzles',
    puzzleGroup: 'math',
    subgenre: 'Numbers',
    metaLabel: '3 min',
    shortDescription: 'Reach the target number in the fewest add and subtract steps.',
    howToPlay: [
      'Tap the available + and − step buttons to move from Start to Target.',
      'Reach the exact target within the move limit.',
      'Hit par moves for a 5-star rating.',
    ],
    route: '/puzzles/number-steps',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/number-steps`,
    gradient: ['#38BDF8', '#0369A1'],
    iconKey: 'number-steps',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'floodit',
    name: 'FloodIt',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Cosmic Chromatic Flood',
    metaLabel: '3 min',
    shortDescription: 'Absorb adjacent 2.5D jewel prisms until the entire matrix resonates in a single color.',
    howToPlay: [
      'Start from the luminous top-left anchor prism.',
      'Choose a spectral swatch below to flood your territory into matching neighboring prisms.',
      'Unify 100% of the board within the Par move budget.',
    ],
    route: '/puzzles/floodit',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/floodit`,
    gradient: ['#00D9FF', '#7B2CBF'],
    iconKey: 'floodit',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'orbitlink',
    name: 'Orbitlink',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Planar 2.5D Circuit Routing',
    metaLabel: '4 min',
    shortDescription: 'Rotate 2.5D circuit conduits to energize 100% of the grid into the Amber Relay.',
    howToPlay: [
      'Tap any unlocked conduit tile to rotate it 90° clockwise.',
      'Channel cyan plasma from the Source Feed through every conduit without leaving dark dead tiles.',
      'Link all active conduits into the golden Amber Relay within Par moves.',
    ],
    route: '/puzzles/orbitlink',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/orbitlink`,
    gradient: ['#2BE4FF', '#FFB81C'],
    iconKey: 'orbitlink',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'critterlink',
    name: 'Critterlink',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Cozy Woodland Connection',
    metaLabel: '3 min',
    shortDescription: 'Rotate mossy woodland islands to build sunlit paths and reunite stranded forest friends.',
    howToPlay: [
      'Tap any mossy tile to rotate its stepping-stone path 90° clockwise.',
      'Connect every island from your waiting critter to its friend — watch their expressions brighten!',
      'Clear islands to welcome all 6 woodland critters into your Sanctuary.',
    ],
    route: '/puzzles/critterlink',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/critterlink`,
    gradient: ['#7CB37A', '#FFD166'],
    iconKey: 'critterlink',
    dailyEligible: true,
    featuredDaily: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'woodland-trail',
    name: 'Woodland Trail',
    category: 'arcade',
    subgenre: 'Cozy Side-Scroller Platformer',
    metaLabel: '40 stages',
    shortDescription: 'Run, climb, double-jump, and ride wide riverboats across 4 chapters, 8 biomes & dynamic day-to-night trails.',
    howToPlay: [
      'Move with Arrow keys / A-D (or touch pads) and jump with Space / W / Up.',
      'Hold Jump to flutter-glide, tap Shift/E to dash, or mid-air jump as Koko, Willow & Mochi!',
      'Watch for river crabs, leaping frogs, bramble thorns & glowing night lanterns across 40 stages.',
    ],
    route: '/arcade/woodland-trail',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/woodland-trail`,
    gradient: ['#6BBF7B', '#FF9E64'],
    iconKey: 'woodland-trail',
    dailyEligible: true,
    duelEligible: false,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'prism-pulse',
    name: 'Prism Pulse',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Optical Cascade Matrix',
    metaLabel: '4 min',
    shortDescription: 'Flip optical crystal tiles in cross (+) patterns to harmonize the entire cosmic grid.',
    howToPlay: [
      'Tap any crystal tile to toggle its state along with its 4 orthogonal neighbors.',
      'Energize 100% of dark cells into luminous 2.5D cyan prisms in minimal moves.',
      'Play 4×4, 5×5, 6×6, Daily UTC, or challenge a friend on your exact 1v1 seed.',
    ],
    route: '/puzzles/prism-pulse',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/prism-pulse`,
    gradient: ['#2BE4FF', '#B24BF3'],
    iconKey: 'prism-pulse',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'sweepit',
    name: 'SweepIt',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Isometric 3D Minesweeper',
    metaLabel: '3 min',
    shortDescription: 'Flag hidden cosmic mines and uncover every beveled safe tile across isometric grids.',
    howToPlay: [
      'Your first tap is guaranteed safe and opens a clear starting pocket.',
      'Use number clues to deduce and pin hidden mines with luminous flags.',
      'Tap a satisfied number tile to chord-reveal adjacent safe squares.',
    ],
    route: '/puzzles/sweepit',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/sweepit`,
    gradient: ['#F43F5E', '#4C0519'],
    iconKey: 'sweepit',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'codebreak',
    name: 'CodeBreak',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Deduction',
    metaLabel: '3 min',
    shortDescription: 'Crack the secret 4-letter code (A–F) in eight guesses.',
    howToPlay: [
      'Pick 4 letters from A–F and submit your guess.',
      'Exact clues mean right letter in the right spot; Misplaced means right letter in another spot.',
      'Deduce the hidden code in as few tries as possible.',
    ],
    route: '/puzzles/codebreak',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/codebreak`,
    gradient: ['#EC4899', '#701A75'],
    iconKey: 'codebreak',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },
  {
    id: 'courtyard-craft',
    name: 'Courtyard Craft',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: 'Match-3',
    metaLabel: '4 min',
    shortDescription: 'Beat Match-3 levels to earn stars and restore your garden.',
    howToPlay: [
      'Swap adjacent tiles to match 3 or more and clear moss blockers.',
      'Earn stars from completed stages to restore courtyard areas.',
      'Create custom stages anytime in the Level Designer.',
    ],
    route: '/puzzles/courtyard-craft',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/courtyard-craft`,
    gradient: ['#65A30D', '#2F5D3A'],
    iconKey: 'courtyard-craft',
    dailyEligible: false,
    featuredDaily: false,
    duelEligible: false,
    showInHomeAll: true,
  },
  {
    id: 'domino-spark',
    name: 'Domino Spark 3D',
    category: 'puzzles',
    puzzleGroup: 'logic',
    subgenre: '3D Chain-Reaction Musical',
    metaLabel: '3D · Daily + Endless',
    shortDescription: 'Align directional dominoes around splitters and teleporters to spark musical chain reactions.',
    howToPlay: [
      'Rotate & drop domino tiles to bridge every starter spark through crystal gates and chimes.',
      'Trigger Launch Spark to topple at least 80% of the board in one resonant chain.',
      'Play Daily Synth Seed, campaign boards, or freeform musical Sandbox builds.',
    ],
    route: '/puzzles/domino-spark',
    canonicalUrl: `${PLAY_ORIGIN}/puzzles/domino-spark`,
    gradient: ['#F59E0B', '#B45309'],
    iconKey: 'domino-spark',
    dailyEligible: true,
    featuredDaily: false,
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'puzzle',
  },

  // =========================================================================
  // ARCADE (3)
  // =========================================================================
  {
    id: 'cosmic-dash',
    name: 'Cosmic Dash',
    category: 'arcade',
    subgenre: 'Space Runner',
    metaLabel: 'Endless',
    shortDescription: 'Dodge asteroids, collect crystals, and survive as far as you can.',
    howToPlay: [
      'Slide or steer your ship through incoming asteroid fields.',
      'Collect crystals for bonus points and manage your energy shield.',
      'Survive deeper sectors to set a new high score.',
    ],
    route: '/cosmic-dash',
    canonicalUrl: `${PLAY_ORIGIN}/cosmic-dash`,
    gradient: ['#0284C7', '#0369A1'],
    iconKey: 'cosmic-dash',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'brickit',
    name: 'BrickIt',
    category: 'arcade',
    subgenre: 'Brick Breaker',
    metaLabel: '5 stages',
    shortDescription: 'Break through 5 stages of glowing bricks, stack combos, and catch power-ups.',
    howToPlay: [
      'Slide or move the paddle to keep the orb in play.',
      'Shatter armored and bonus bricks to build combo multipliers.',
      'Clear all 5 stages to complete the run.',
    ],
    route: '/arcade/brickit',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/brickit`,
    gradient: ['#06B6D4', '#1E3A8A'],
    iconKey: 'brickit',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'galaxy-invaders',
    name: 'Galaxy Invaders',
    category: 'arcade',
    subgenre: 'Space Shooter',
    metaLabel: '5 waves + Endless',
    shortDescription: 'Blast alien waves, collect upgrades, defeat the Sector 5 Boss, and unlock Endless Mode.',
    howToPlay: [
      'Slide or use arrow keys to steer and auto-fire.',
      'Trigger Burst when charged for a 5-bolt plasma spread.',
      'Defeat 5 escalating waves and the boss to enter Endless Mode.',
    ],
    route: '/arcade/galaxy-invaders',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/galaxy-invaders`,
    gradient: ['#8B5CF6', '#0F172A'],
    iconKey: 'galaxy-invaders',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'slice-balance',
    name: 'Slice & Balance',
    category: 'arcade',
    subgenre: 'Precision Slicer',
    metaLabel: '8 daily cuts',
    shortDescription: 'Swipe to slice shapes into exact target percentages on a live scale.',
    howToPlay: [
      'Swipe across any shape to cut off the target percentage or gram weight.',
      'Complete 8 daily precision cuts or chase an endless streak.',
      'Challenge friends on the exact same daily or custom duel seed.',
    ],
    route: '/arcade/slice-balance',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/slice-balance`,
    gradient: ['#F43F5E', '#881337'],
    iconKey: 'slice-balance',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'snack-drop',
    name: 'Snack Drop',
    category: 'arcade',
    subgenre: 'Physics Merge',
    metaLabel: 'Daily & Endless',
    shortDescription: 'Drop and merge matching snacks up to the golden crown without overflowing.',
    howToPlay: [
      'Aim and drop snacks into the jar so matching tiers collide and evolve.',
      'Chain combos for bonus points while keeping the stack below the danger rim.',
      'Compete on today’s global drop sequence or push your Endless best.',
    ],
    route: '/arcade/snack-drop',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/snack-drop`,
    gradient: ['#FB923C', '#9A3412'],
    iconKey: 'snack-drop',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'orbit-snap',
    name: 'Orbit Snap',
    category: 'arcade',
    subgenre: 'Cosmic Slingshot Arcade',
    metaLabel: '500 Stages + 1v1',
    shortDescription: 'Launch a 4-layer flame comet across 500 gravity stages, Unstable Novas, and live 1v1 ghost duels.',
    howToPlay: [
      'Tap or press Space when the tangent aim ray turns Emerald green to snap into the next orbit.',
      'Escape Unstable Nova fuse rings before countdown expires and ride 2.3s deep-space comet burns.',
      'Push Endless runs or share deterministic 1v1 Duel seeds to race a live Cosmic Violet Ghost Comet.',
    ],
    route: '/arcade/orbit-snap',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/orbit-snap`,
    gradient: ['#06B6D4', '#1E3A8A'],
    iconKey: 'orbit-snap',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'tiny-horde',
    name: 'Tiny Horde',
    category: 'arcade',
    subgenre: 'Survivor Shooter',
    metaLabel: 'Wave Survival',
    shortDescription: 'Dodge swarming waves, collect XP gems, and draft rapid-fire upgrades.',
    howToPlay: [
      'Steer with one thumb or WASD while your ship auto-fires at nearby foes.',
      'Collect glowing XP gems to level up and choose from 3 weapon upgrades.',
      'Survive escalating waves and share your build in 1v1 Duels.',
    ],
    route: '/arcade/tiny-horde',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/tiny-horde`,
    gradient: ['#F59E0B', '#7C2D12'],
    iconKey: 'tiny-horde',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'stack-crush',
    name: 'Stack & Crush',
    category: 'arcade',
    subgenre: 'Timing Stacker',
    metaLabel: 'Daily & Endless',
    shortDescription: 'Drop moving slabs cleanly to climb the sky and trigger 5th-floor Crush combos.',
    howToPlay: [
      'Tap to drop each sliding slab directly onto the tower below.',
      'Land Perfect drops to preserve width and chain Crush combos every 5 floors.',
      'Reach higher atmospheric altitudes for bigger score multipliers.',
    ],
    route: '/arcade/stack-crush',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/stack-crush`,
    gradient: ['#6366F1', '#312E81'],
    iconKey: 'stack-crush',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'flip-stick',
    name: 'Flip & Stick',
    category: 'arcade',
    subgenre: 'Gravity Runner',
    metaLabel: '5-stage tour',
    shortDescription: 'Flip gravity between floor and ceiling to dodge lasers, saws, and drones.',
    howToPlay: [
      'Tap anywhere to flip gravity instantly between the floor and ceiling rails.',
      'Read pulse telegraphs on lasers and ride boost pads through safe lanes.',
      'Clear today’s 5-stage Daily Tour or run Endless stages.',
    ],
    route: '/arcade/flip-stick',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/flip-stick`,
    gradient: ['#22D3EE', '#0F766E'],
    iconKey: 'flip-stick',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'pocket-golf',
    name: 'Pocket Golf',
    category: 'arcade',
    subgenre: 'Trickshot & Maker',
    metaLabel: '5 holes + Studio',
    shortDescription: 'Bank shots off bumpers and warp portals — or build & share your own holes.',
    howToPlay: [
      'Drag back and release to putt across bumpers, sand traps, and warp portals.',
      'Complete today’s 5-hole Daily Tour under par or chase Endless holes.',
      'Open the Course Maker to design, verify, and share custom holes with friends.',
    ],
    route: '/arcade/pocket-golf',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/pocket-golf`,
    gradient: ['#10B981', '#064E3B'],
    iconKey: 'pocket-golf',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ricochet-shot',
    name: 'Ricochet Shot',
    category: 'arcade',
    subgenre: 'Tactical Laser',
    metaLabel: '5 stages',
    shortDescription: 'Bank plasma shots off steel walls, shatter glass panes, and detonate chains.',
    howToPlay: [
      'Drag to aim your emitter and bank laser shots cleanly off steel reflectors.',
      'Shatter glass barriers and detonate chain-reaction barrels to clear every bot.',
      'Finish within your shot budget across Daily 5-stage tours or Endless runs.',
    ],
    route: '/arcade/ricochet-shot',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/ricochet-shot`,
    gradient: ['#38BDF8', '#312E81'],
    iconKey: 'ricochet-shot',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'thumb-duel',
    name: 'Thumb Duel',
    category: 'arcade',
    subgenre: 'Reflex Showdown',
    metaLabel: 'Seeded Duels',
    shortDescription: 'Tap only on GREEN — dodge fake-out colors & sounds, stack streaks, and challenge friends on your exact seed.',
    howToPlay: [
      'Wait patiently for the target orb to flash GREEN, then tap as fast as you can.',
      'Ignore sneaky red, amber, and purple fake-out traps — flinching costs a heart.',
      'Copy your seeded Challenge Link at game over so friends face your exact pattern.',
    ],
    route: '/arcade/thumb-duel',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/thumb-duel`,
    gradient: ['#22C55E', '#0F172A'],
    iconKey: 'thumb-duel',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'hellfire-rider',
    name: 'Hellfire Rider',
    category: 'arcade',
    subgenre: '3D Stunt Action',
    metaLabel: '5 Worlds · Bosses',
    shortDescription: 'Blaze across 5 demon worlds on a flaming chopper, smash rivals with your Hellfire Chain, and banish World Bosses.',
    howToPlay: [
      'Hold Jump (W / Up / left side) to launch off ramps and pull 360° backflips for Inferno charge.',
      'Snap the Hellfire Chain (Space / D / right side) to smash enemies, grapple hooks, and deflect boss fireballs.',
      'Fill your Inferno gauge to unleash Penance Overdrive slow-mo across Daily, 15-Stage Campaign, or Endless runs.',
    ],
    route: '/arcade/hellfire-rider',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/hellfire-rider`,
    gradient: ['#F97316', '#7F1D1D'],
    iconKey: 'hellfire-rider',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'prism-break',
    name: 'Prism Break 3D',
    category: 'arcade',
    subgenre: '3D Crystal Slingshot',
    metaLabel: '3D · 12 Vaults + Daily',
    shortDescription: 'Bank energy orbs off luminous polygon walls to charge ×4 shatter power across 4 crystal worlds.',
    howToPlay: [
      'Pull back and bank luminous energy orbs off Octagon, Hexagon, and Diamond vault walls.',
      'Chain multi-wall bank shots before impact to charge up to ×4 prism shatter multipliers.',
      'Clear all 12 handcrafted Crystal Vaults, Daily Vault seeds, and Apex Boss Cores.',
    ],
    route: '/arcade/prism-break',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/prism-break`,
    gradient: ['#22D3EE', '#4F46E5'],
    iconKey: 'prism-break',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'stack-snap',
    name: 'Stack Snap 3D',
    category: 'arcade',
    subgenre: '3D Tower Demolition',
    metaLabel: '3D · Physics + Endless',
    shortDescription: 'Blast support beams under the Golden Crown in reverse physics Jenga without toppling the stack.',
    howToPlay: [
      'Tap glowing timber, glass, and TNT blocks to clear support floors beneath the Golden Crown.',
      'Keep the Golden Crown balanced as gravity compresses the tower down onto the target pedestal.',
      'Chain fast clears for slow-mo clutch saves across campaign towers and Endless demolition.',
    ],
    route: '/arcade/stack-snap',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/stack-snap`,
    gradient: ['#F59E0B', '#0EA5E9'],
    iconKey: 'stack-snap',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'cat-jump',
    name: 'Cat Jump',
    category: 'arcade',
    subgenre: 'Tower Climber',
    metaLabel: '1-Tap · Climb & Combos',
    shortDescription: 'Time crisp jumps over incoming sliding bars, hit golden center streaks, and climb to the tower summit.',
    howToPlay: [
      'Tap anywhere or press Space as sliding bars approach to leap cleanly onto each deck.',
      'Land in the glowing golden center band for Perfect! multipliers and Fever Shield streaks.',
      'Don\'t hesitate on the track—side-impacts drag your cat off for a comical tumble!',
    ],
    route: '/arcade/cat-jump',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/cat-jump`,
    gradient: ['#F59E0B', '#06B6D4'],
    iconKey: 'cat-jump',
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ramp-runner',
    name: 'Ramp Runner 3D',
    category: 'arcade',
    subgenre: '3D Neon Stunt Racer',
    metaLabel: '3D · 360° Supercar',
    shortDescription: 'Launch a neon stunt supercar off steel-truss viaducts, smash slow-mo glass gates, and stick flips.',
    howToPlay: [
      'Accelerate off canyon kickers and spring pads, holding gas in mid-air to spin clean 360° flips.',
      'Smash mid-air crystal gates in cinematic slow-motion and vault onto upper crystal skyways.',
      'Unlock custom supercar liveries across multi-stage stunt courses.',
    ],
    route: '/arcade/ramp-runner',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/ramp-runner`,
    gradient: ['#06B6D4', '#A855F7'],
    iconKey: 'ramp-runner',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ricochet-heist',
    name: 'Ricochet Heist 3D',
    category: 'arcade',
    subgenre: '3D Bank-Shot Puzzle',
    metaLabel: '3D · 1-Shot Chain',
    shortDescription: 'Bank shots off mirrors, pinball bumpers, and twin splitters to pop every sentry drone at once.',
    howToPlay: [
      'Pull back and bank your puck off laser mirrors, pinball bumpers, and twin splitter gates.',
      'Eliminate every sentry drone across multi-world vaults or Daily Heist layouts in minimal shots.',
      'Toggle Chill Mode for extended sight lines or Standard Heist with Blind Bonus.',
    ],
    route: '/arcade/ricochet-heist',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/ricochet-heist`,
    gradient: ['#2BE4FF', '#10B981'],
    iconKey: 'ricochet-heist',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'solo-pocket',
    name: 'Solo Pocket 3D',
    category: 'arcade',
    subgenre: '3D Vortex Billiards',
    metaLabel: '3D · Trick-Shot',
    shortDescription: 'Sink precision carrom & billiard bank shots around a single central gravity vortex.',
    howToPlay: [
      'Aim your striker cue and gauge bank angles around the single glowing vortex pocket.',
      'Sink multi-ball chains while preserving fouls and banking off cushioned bevels.',
      'Push for consecutive rack clears and build a personal high score.',
    ],
    route: '/arcade/solo-pocket',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/solo-pocket`,
    gradient: ['#10B981', '#065F46'],
    iconKey: 'solo-pocket',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ring-out',
    name: 'Ring Out',
    category: 'arcade',
    subgenre: 'Polygon Arena Knockout',
    metaLabel: 'Arena · Wave Rush',
    shortDescription: 'Slingshot, shock-dash, and knock rivals off shrinking polygon battle stages.',
    howToPlay: [
      'Drag-slingshot or steer with WASD / arrows to collide cleanly into armored rival bots.',
      'Fire your Shock Dash burst to send nearby challengers flying beyond the shrinking rim.',
      'Stay inside the luminous arena boundary across escalating polygon waves.',
    ],
    route: '/arcade/ring-out',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/ring-out`,
    gradient: ['#F59E0B', '#B91C1C'],
    iconKey: 'ring-out',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'pac-quest',
    name: 'Pac Quest',
    category: 'arcade',
    subgenre: 'Neon Maze Arcade',
    metaLabel: '4 Chapters · Arcade',
    shortDescription: 'Chomp neon energy pellets, warp across corridors, grab keys, and banish Overdrive Phantoms.',
    howToPlay: [
      'Swipe or press arrows / WASD to zip through four handcrafted neon maze chapters.',
      'Grab corner Power Crystals to enter Overdrive and chain-chomp roaming Phantoms.',
      'Collect Vault keys and boost pads while guarding your three lives.',
    ],
    route: '/arcade/pac-quest',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/pac-quest`,
    gradient: ['#FACC15', '#2563EB'],
    iconKey: 'pac-quest',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'aqua-arcade',
    name: 'Aqua Arcade',
    category: 'arcade',
    subgenre: 'Hydro Jet Pinball',
    metaLabel: '6 Cartridges + Daily',
    shortDescription: 'Blast hydro water jets to thread rings, sink aqua hoops, and conquer bubbly pinball vaults.',
    howToPlay: [
      'Pulse Left & Right Hydro Jets to lift luminous rings, pearls, and hydro balls upward.',
      'Switch between Remix, Pinball, Rings, Hoops, Climb, Reef Run, and Daily cartridges.',
      'Clear targets before time expires while juggling water buoyancy and flipper gates.',
    ],
    route: '/arcade/aqua-arcade',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/aqua-arcade`,
    gradient: ['#06B6D4', '#1D4ED8'],
    iconKey: 'aqua-arcade',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'eight-ball-legend',
    name: '8-Ball Legend 3D',
    category: 'arcade',
    subgenre: '3D Billiards & Trick-Shots',
    metaLabel: '3D · 8-Ball + Golf + Editor',
    shortDescription: 'Sink trick-shot campaigns, battle 8-Ball AI, tee off 9-Hole Pocket Golf, and craft custom neon tables.',
    howToPlay: [
      'Pull back your Pro Cue or drag on the felt with English spin for razor-sharp bank & combo shots.',
      'Conquer multi-world Trick-Shot campaigns, 8-Ball vs AI or Pass & Play, Daily Tables, and A–Z Letter Golf.',
      'Customize Global Neon Studio Lighting, Table Baize Cloth, Pro Cues, or build tables in the Stage Editor.',
    ],
    route: '/arcade/eight-ball-legend',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/eight-ball-legend`,
    gradient: ['#0D9488', '#3B82F6'],
    iconKey: 'eight-ball-legend',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'rhythm-wrecking-ball',
    name: 'Rhythm Wrecking Ball',
    category: 'arcade',
    subgenre: 'Beat-Synced Demolition',
    metaLabel: '4 Tracks · Daily + Endless',
    shortDescription: 'Swing a wrecking ball on the beat to shatter armored blocks, chain downbeats, and trigger Gold Rush.',
    howToPlay: [
      'Aim across the conveyor lane as blocks march toward your shield line.',
      'Tap on the beat or gold downbeat ring to launch heavy wrecking strikes that shatter armored bases.',
      'Fill the Gold Combo meter to convert blocks into bonus coins across 4 upbeat tracks, Daily, and Endless modes.',
    ],
    route: '/arcade/rhythm-wrecking-ball',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/rhythm-wrecking-ball`,
    gradient: ['#EC4899', '#08BCEB'],
    iconKey: 'rhythm-wrecking-ball',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'element-sling',
    name: 'Element Sling',
    category: 'arcade',
    subgenre: 'Chain-Reaction Slingshot',
    metaLabel: '15 Towers · Fire/Ice/Magnet',
    shortDescription: 'Launch Fire, Ice, and Magnet orbs to trigger material chain reactions across 15 fortified towers.',
    howToPlay: [
      'Pick Fire, Ice, or Magnet orbs to exploit weak timber, shatterable glass, and metallic supports.',
      'Chain 3 reaction steps to ignite Fever Rapid-Fire with free shots and 2× score.',
      'Destroy every core across 15 campaign towers, Daily challenges, and Endless waves.',
    ],
    route: '/arcade/element-sling',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/element-sling`,
    gradient: ['#F97316', '#38BDF8'],
    iconKey: 'element-sling',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ricochet-vault',
    name: 'Ricochet Vault',
    category: 'arcade',
    subgenre: 'Bank-Shot Knockdown',
    metaLabel: '15 Vaults · 1×→8× Growth',
    shortDescription: 'Bank wrecking balls off vault walls so every bounce doubles size and mass from 1× up to 8×.',
    howToPlay: [
      'Drag to aim bank shots off vault walls and glass barriers before hitting target cores.',
      'Each wall bounce doubles your wrecking ball size and kinetic mass (1× → 2× → 4× → 8×).',
      'Clear all targets within 3 balls to earn 3-star kinetic damage ratings across 15 vaults, Daily, and Endless.',
    ],
    route: '/arcade/ricochet-vault',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/ricochet-vault`,
    gradient: ['#2BE4FF', '#8B5CF6'],
    iconKey: 'ricochet-vault',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'orbit-cannon',
    name: 'Orbit Cannon 3D',
    category: 'arcade',
    subgenre: '360° 3D Tower Blaster',
    metaLabel: '3D · 15 Towers + Laser',
    shortDescription: 'Orbit 360° around rotating 3D towers and hold to charge piercing laser-balls through stone armor.',
    howToPlay: [
      'Spin around the 3D pedestal to expose glowing targets behind heavy stone blocks.',
      'Tap to fire rapid cannonballs, or hold to charge a piercing laser-ball that drills straight through stone.',
      'Clear 15 campaign towers, Daily challenges, and Endless waves with clean-sweep ammo bonuses.',
    ],
    route: '/arcade/orbit-cannon',
    canonicalUrl: `${PLAY_ORIGIN}/arcade/orbit-cannon`,
    gradient: ['#3B82F6', '#F59E0B'],
    iconKey: 'orbit-cannon',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },

  // =========================================================================
  // BOARD & TABLETOP (3)
  // =========================================================================
  {
    id: 'classic-ludo',
    name: 'Classic Ludo',
    category: 'board',
    subgenre: 'Tabletop Classic',
    metaLabel: '1v1 · 2v2 · 4P',
    shortDescription: 'Full 15×15 heirloom Ludo with 4 tokens, safe stars, Bots, and Pass & Play.',
    howToPlay: [
      'Roll a 6 to launch tokens from your yard onto the 52-cell star-protected track.',
      'Capture rival tokens for a bonus roll, or stack friendly tokens safely.',
      'Bring all 4 tokens home on exact rolls to win in 1v1, 2v2 Teams, 3P, or 4P.',
    ],
    route: '/board/classic-ludo',
    canonicalUrl: `${PLAY_ORIGIN}/board/classic-ludo`,
    gradient: ['#F59E0B', '#78350F'],
    iconKey: 'classic-ludo',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'carrom-strike',
    name: 'Carrom Strike',
    category: 'board',
    subgenre: 'Tabletop Striker',
    metaLabel: '3 racks · vs Bot',
    shortDescription: 'Slide your striker, sink white & black coins, and cover the crimson Queen.',
    howToPlay: [
      'Position your striker along the baseline slider and drag back to flick.',
      'Sink your coins and cover the red Queen with a follow-up pocket for bonus points.',
      'Clear 3 Daily racks, push Endless racks, or challenge the live Bot AI.',
    ],
    route: '/board/carrom-strike',
    canonicalUrl: `${PLAY_ORIGIN}/board/carrom-strike`,
    gradient: ['#10B981', '#064E3B'],
    iconKey: 'carrom-strike',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'turbo-ludo',
    name: 'Turbo Ludo',
    category: 'board',
    subgenre: 'Fast Ludo Sprint',
    metaLabel: '2 tokens · vs Bot',
    shortDescription: 'Fast 2-pawn Ludo race on a compact 28-tile star board against smart Bot AI.',
    howToPlay: [
      'Roll the die and tap a glowing pawn to race around the 28-tile track.',
      'Rest on safe Star sanctuaries or land on rivals to send them back.',
      'Race both pawns into the home finish before the Bot does.',
    ],
    route: '/board/turbo-ludo',
    canonicalUrl: `${PLAY_ORIGIN}/board/turbo-ludo`,
    gradient: ['#22D3EE', '#1E3A8A'],
    iconKey: 'turbo-ludo',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },
  {
    id: 'ludo-arena',
    name: 'Ludo Arena 3D',
    category: 'board',
    subgenre: '3D Isometric Classic & Turbo Ludo',
    metaLabel: '2–4 players · 2D/3D',
    shortDescription: 'Play Classic or Turbo Ludo in Flat 2D or Isometric 3D with custom board themes and 3D pawns.',
    howToPlay: [
      'Roll a 6 to launch tokens onto the star-protected board track and race home.',
      'Switch live between Flat 2D and Isometric 3D view with customizable board wood/neon skins.',
      'Play 2P or 4P against smart Bots or local Pass & Play friends with quick emoji reactions.',
    ],
    route: '/board/ludo-arena',
    canonicalUrl: `${PLAY_ORIGIN}/board/ludo-arena`,
    gradient: ['#2BE4FF', '#B24BF3'],
    iconKey: 'ludo-arena',
    duelEligible: true,
    showInHomeAll: true,
    leaderboardGroup: 'arcade',
  },

  // =========================================================================
  // CARDS (1 Live + 1 Coming Soon on cards.gamepad.win)
  // =========================================================================
  {
    id: 'bhabi-thulla',
    apiId: 'bhaabi',
    name: 'Bhabi Thulla',
    category: 'cards',
    subgenre: 'Card Game',
    metaLabel: '2–8 players',
    shortDescription: 'Classic trick-taking & shedding card game with friends or bots.',
    howToPlay: [
      'Ace of Spades leads the first trick; follow the led suit if you can.',
      'Play off-suit to trigger a Thulla — the highest led-suit card picks up the pile.',
      'Shed all your cards to get away safe; the last player holding cards is the Bhabi.',
    ],
    route: CARDS_APP_ORIGIN,
    canonicalUrl: `${PLAY_ORIGIN}/cards`,
    external: true,
    gradient: ['#FF5A5F', '#9F1239'],
    iconKey: 'bhabi',
    showInHomeAll: true,
  },
  {
    id: 'rung',
    name: 'Rung (Court Piece)',
    category: 'cards',
    subgenre: 'Card Game',
    metaLabel: '2v2 teams',
    shortDescription: 'Classic South Asian 2v2 trump card game with Single & Double Sar.',
    howToPlay: [
      'Team up 2v2; the Trump Caller inspects their opening 5 cards and declares Rung.',
      'Follow the led suit or cut with trump to win tricks (7+ tricks wins the hand).',
      'Play Single Sar or Double Sar with friends or smart bots on cards.gamepad.win.',
    ],
    route: `${CARDS_APP_ORIGIN}/rung`,
    canonicalUrl: `${PLAY_ORIGIN}/cards`,
    external: true,
    gradient: ['#10B981', '#064E3B'],
    iconKey: 'rung',
    showInHomeAll: true,
  },

  // =========================================================================
  // KIDS ZONE HUB TILE (for Home "All games" balanced 16-tile grid)
  // =========================================================================
  {
    id: 'kids-zone',
    name: 'Kids Zone',
    category: 'kids',
    subgenre: 'Play & Learn',
    metaLabel: 'Ages 4–12',
    shortDescription: 'Safe, ad-free matching, letters, counting, and music games for kids.',
    howToPlay: [
      'Pick an age group (4–6, 7–9, or 10–12) for gentle, kid-friendly activities.',
      'Play matching, letter, counting, and music games with zero timers.',
      'Collect cheerful animal mascot trophies as you explore.',
    ],
    route: '/kids',
    canonicalUrl: `${PLAY_ORIGIN}/kids`,
    gradient: ['#FFA94D', '#C2410C'],
    iconKey: 'kids',
    showInHomeAll: true,
  },
];

// =========================================================================
// KIDS ZONE DEDICATED ACTIVITIES CATALOG (zero duplicates, no Number Steps)
// =========================================================================
export interface KidsActivityEntry {
  id: string;
  name: string;
  section: KidsSection;
  description: string;
  ctaLabel: string;
  /** Route builder receiving selected age */
  getRoute: (age: number) => string;
  icon: string;
  gradient: [string, string];
  textDark?: boolean;
  minAge?: number;
}

export const KIDS_ACTIVITIES: readonly KidsActivityEntry[] = [
  {
    id: 'flip',
    name: 'Daily Flip (Kids)',
    section: 'mind',
    description: 'Flip cheerful cards to match animals, berries, and stars.',
    ctaLabel: 'Play Flip',
    getRoute: (age) => `/learn?activity=flip&age=${age}`,
    icon: 'flip',
    gradient: ['#FFD66B', '#F59E0B'],
    textDark: true,
  },
  {
    id: 'pictures',
    name: 'Picture Pairs',
    section: 'mind',
    description: 'Match cute animals, fruits, and everyday objects.',
    ctaLabel: 'Play Pairs',
    getRoute: (age) => `/learn?activity=pictures&age=${age}`,
    icon: 'pets',
    gradient: ['#34D399', '#059669'],
  },
  {
    id: 'letters',
    name: 'Letter Hunt',
    section: 'mind',
    description: 'Connect big uppercase letters with little lowercase friends.',
    ctaLabel: 'Find Letters',
    getRoute: (age) => `/learn?activity=letters&age=${age}`,
    icon: 'spellcheck',
    gradient: ['#60A5FA', '#1D4ED8'],
  },
  {
    id: 'rhymes',
    name: 'Rhyme Hop',
    section: 'mind',
    description: 'Hop through rhyming word pairs like CAT, BAT, and HAT.',
    ctaLabel: 'Hop Rhymes',
    getRoute: (age) => `/learn?activity=rhymes&age=${Math.max(5, age)}`,
    icon: 'music_note',
    gradient: ['#A78BFA', '#6D28D9'],
    minAge: 5,
  },
  {
    id: 'circuit',
    name: 'Circuit Run (Kids)',
    section: 'logic',
    description: 'Guide friendly bots along star checkpoints (1 → 2 → 3).',
    ctaLabel: 'Run Trails',
    getRoute: (age) => `/learn?activity=circuit&age=${age}`,
    icon: 'route',
    gradient: ['#38BDF8', '#0284C7'],
  },
  {
    id: 'numbers',
    name: 'Count Along',
    section: 'logic',
    description: 'Count playful animals, stars, and balloons to pick the right number.',
    ctaLabel: 'Count Now',
    getRoute: (age) => `/learn?activity=numbers&age=${age}`,
    icon: 'pin',
    gradient: ['#2DD4BF', '#0F766E'],
  },
  {
    id: 'piano',
    name: 'Piano Safari',
    section: 'music',
    description: 'Tap rainbow keys and follow falling stars to play cheerful songs.',
    ctaLabel: 'Play Piano',
    getRoute: () => '/piano',
    icon: 'piano',
    gradient: ['#EC4899', '#8B5CF6'],
  },
  {
    id: 'bubbles',
    name: 'Melody Bubbles',
    section: 'music',
    description: 'Pop floating bubbles to play classic melodies note by note.',
    ctaLabel: 'Pop Bubbles',
    getRoute: () => '/bubbles',
    icon: 'bubble_chart',
    gradient: ['#06B6D4', '#3B82F6'],
  },
];

// =========================================================================
// DERIVED QUERY HELPERS (Single Source of Truth)
// =========================================================================

export const DAILY_PUZZLE_GAMES = GAME_CATALOG.filter((g) => g.dailyEligible && !g.comingSoon);
export const DAILY_PUZZLE_IDS = DAILY_PUZZLE_GAMES.map((g) => g.id);
export const DAILY_PUZZLE_COUNT = DAILY_PUZZLE_GAMES.length;
export const GRAND_SLAM_TARGET_COUNT = PLATFORM_SCORING_CONFIG.GRAND_SLAM_SWEEP_MIN_GAMES;

export function getGameById(id: string): GameCatalogEntry | undefined {
  const norm = id.trim().toLowerCase();
  return GAME_CATALOG.find((g) => g.id === norm || g.apiId === norm);
}

export function getGamesByCategory(category: GameCategory, includeComingSoon = false): GameCatalogEntry[] {
  return GAME_CATALOG.filter(
    (g) => g.category === category && (includeComingSoon || !g.comingSoon)
  );
}

export function getFeaturedDailyGames(): GameCatalogEntry[] {
  return GAME_CATALOG.filter((g) => g.featuredDaily && !g.comingSoon);
}

export function getHomeAllGames(): GameCatalogEntry[] {
  return GAME_CATALOG.filter((g) => g.showInHomeAll && !g.comingSoon);
}

export function getDuelGames(): GameCatalogEntry[] {
  return GAME_CATALOG.filter((g) => g.duelEligible && !g.comingSoon);
}

export const GAME_ORIENTATION_POLICIES: Readonly<Record<string, GameOrientationPolicy>> = {
  // Portrait-first (9:16 preferred)
  'orbit-snap': 'portrait',
  'cat-jump': 'portrait',
  'brickit': 'portrait',
  'galaxy-invaders': 'portrait',
  'cosmic-dash': 'portrait',
  'stack-snap': 'portrait',
  'stack-crush': 'portrait',
  'merge-rush': 'portrait',
  'word-ladder': 'portrait',
  'target-six': 'portrait',
  'codebreak': 'portrait',
  'number-steps': 'portrait',
  'daily-flip': 'portrait',
  'snack-drop': 'portrait',
  'flip-stick': 'portrait',
  'slice-balance': 'portrait',
  'thumb-duel': 'portrait',
  // Landscape-first (16:9 preferred)
  'bhabi-thulla': 'landscape',
  'rung': 'landscape',
  'eight-ball-legend': 'landscape',
  'rhythm-wrecking-ball': 'landscape',
  'element-sling': 'landscape',
  'ricochet-vault': 'landscape',
  'solo-pocket': 'landscape',
  'hellfire-rider': 'landscape',
  'ramp-runner': 'landscape',
  'ricochet-heist': 'landscape',
  'domino-spark': 'landscape',
  'carrom-strike': 'landscape',
  'pocket-golf': 'landscape',
  'ricochet-shot': 'landscape',
  'ring-out': 'landscape',
  'pac-quest': 'landscape',
  'woodland-trail': 'adaptive',
  // Adaptive (dual 16:9 / 9:16)
  'gridlock': 'adaptive',
  'floodit': 'adaptive',
  'orbitlink': 'adaptive',
  'critterlink': 'adaptive',
  'prism-pulse': 'adaptive',
  'sweepit': 'adaptive',
  'circuit-run': 'adaptive',
  'minefield': 'adaptive',
  'ludo-arena': 'adaptive',
  'classic-ludo': 'adaptive',
  'turbo-ludo': 'adaptive',
  'aqua-arcade': 'adaptive',
  'orbit-cannon': 'adaptive',
  'prism-break': 'adaptive',
  'tiny-horde': 'adaptive',
  'courtyard-craft': 'adaptive',
  'kids-zone': 'adaptive',
  'flip': 'adaptive',
  'pictures': 'adaptive',
  'letters': 'adaptive',
  'rhymes': 'adaptive',
  'circuit': 'adaptive',
  'numbers': 'adaptive',
  'piano': 'adaptive',
  'bubbles': 'adaptive',
};

export function getGameOrientationPolicy(gameId: string): GameOrientationPolicy {
  const entry = getGameById(gameId);
  if (entry?.orientationPolicy) return entry.orientationPolicy;
  const norm = gameId.trim().toLowerCase();
  if (entry && GAME_ORIENTATION_POLICIES[entry.id]) return GAME_ORIENTATION_POLICIES[entry.id]!;
  return GAME_ORIENTATION_POLICIES[norm] ?? 'adaptive';
}

export function getLeaderboardGames(group: 'puzzle' | 'arcade'): GameCatalogEntry[] {
  return GAME_CATALOG.filter((g) => g.leaderboardGroup === group && !g.comingSoon);
}

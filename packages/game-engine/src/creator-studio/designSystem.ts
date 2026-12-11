/**
 * Authoritative GAMEPAD.win Cosmic Obsidian & Isometric 3D Design System Tokens
 *
 * Shared across Creator Studio V2, Sprite Creator M4.5, Web Canvas Primitives,
 * and Remote/Local MCP servers (`studio_get_design_system` & `brand_design_tokens`).
 */

export const COSMIC_DESIGN_SYSTEM_TOKENS = {
  version: '2026-12-11',
  goldStandardReference: 'docs/Latest-Design-System-Working/games/gridlock_final_verified_isometric_puzzle.html',
  canonicalSkill: 'skills/gamepad-game-designer/references/cosmic-isometric-3d-system.md',
  palette: {
    bgVoid: '#07090F',
    bgNebula: '#11182B',
    glassPanel: 'rgba(13, 19, 34, 0.78)',
    electricCyan: '#2BE4FF',
    cyanHighlight: '#7CEEFF',
    royalCobalt: '#1D6EFF',
    cobaltFace: '#4F86F7',
    cosmicViolet: '#B24BF3',
    violetHighlight: '#E88CFF',
    solarAmber: '#FFB81C',
    amberHighlight: '#FFE074',
    emeraldProgress: '#34D399',
    crimsonAlert: '#F43F5E',
    brandPinWhite: '#FFFFFF',
    kidsDaylightGround: '#EEF6FF',
  },
  isometricBlockMaterials: {
    key: { topLight: '#7CEEFF', top: '#2EE5FF', left: '#0284C7', right: '#1E3A8A', glow: 'rgba(56, 232, 255, 0.55)' },
    royal: { topLight: '#7EA6FF', top: '#4F86F7', left: '#2563EB', right: '#172554', glow: 'rgba(96, 165, 250, 0.25)' },
    cyan: { topLight: '#8EF3FF', top: '#38D9F5', left: '#0284C7', right: '#0C4A6E', glow: 'rgba(56, 189, 248, 0.25)' },
    violet: { topLight: '#E88CFF', top: '#C850F2', left: '#7E22CE', right: '#3B0764', glow: 'rgba(192, 132, 252, 0.28)' },
    amber: { topLight: '#FFE074', top: '#FBBF24', left: '#D97706', right: '#78350F', glow: 'rgba(251, 191, 36, 0.30)' },
  },
  verticals: {
    puzzles: {
      routePrefix: '/puzzles/*',
      camera: '3-plane Isometric 3D or Hybrid Top-Down 2D + Selective 2.5D Elevation on energized tiles',
      antiCloneFraming: 'Each puzzle uses a distinct perimeter frame (GridLock crescent arcs, Orbitlink orbital segments, FloodIt spectrum bars, SweepIt radar brackets).',
      mandatoryFeatures: ['Verified Solvability (BFS/Greedy/GF2)', '1-Tap Optimal Hint', 'Undo & Reset', 'Daily UTC Seed', 'Shapes Colorblind Assist', 'Inspect Board on Victory'],
    },
    arcade: {
      routePrefix: '/arcade/*',
      camera: '60fps delta-time HTML5 Canvas with lateral void horizon rails and additive flame particles',
      mandatoryFeatures: ['500+ Stage Generator + Random Salt in Endless', 'Deterministic Daily UTC & 1v1 Seeded Duels', '4-Track Dynamic Synthwave Playlist'],
    },
    tabletop: {
      routePrefix: '/cards/* or /board/*',
      camera: '2.5D tilted perspective table/board + Flat 2D quick-toggle',
      mandatoryFeatures: ['Gear Settings Drawer (Themes, Deck/Piece Skins, Rooms, Playlist)', 'Legal Piece/Card Lift', 'Quick Emoji Reaction Bar', 'Play Credits Only'],
    },
    kids: {
      routePrefix: '/kids/*',
      camera: 'Isolated Daylight Sanctuary (#EEF6FF) with bubbly touch targets',
      mandatoryFeatures: ['Zero Timers', 'Zero Game Over', 'Zero Ads/External Links', 'Pentatonic Audio Chimes'],
    },
  },
  spriteArtDirection: {
    cosmic3dStylePrompt:
      'Outline-free isometric 3D luminous jewel game sprite on a solid clean background, Cosmic Obsidian palette (#2BE4FF electric cyan, #1D6EFF royal cobalt, #B24BF3 cosmic violet, #FFB81C solar amber), crisp top-left specular bevels, zero black comic outlines.',
    recommendedPixelSwatches: [
      '#FFFFFF', '#7CEEFF', '#2BE4FF', '#1D6EFF', '#4F86F7', '#E88CFF',
      '#B24BF3', '#FFE074', '#FFB81C', '#34D399', '#F43F5E', '#07090F',
    ],
  },
} as const;

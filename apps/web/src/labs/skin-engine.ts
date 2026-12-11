/**
 * GAMEPAD Labs — Brand Identity & Live Skin Engine
 * Compiles portable SkinConfig tokens (palette, category accents, page backdrop & atmosphere,
 * cards & covers, in-game 3D cells/boards, typography, header & nav branding, density, juice,
 * Dark/Light policy & Kids isolation) into real-time CSS + Google Fonts links.
 */

import {
  BOARD_FRAME_VARIANTS,
  buildEmblem3DSvgKit,
  type BoardFrameStyle,
  type BoardFrameVariant,
  type CardMotifStyle,
  type EmblemSvgKit,
} from './emblem-3d-svg';
import {
  getAllGameIconDataUris,
  type GameIconId,
  type GameIconStyle,
} from '../assets/game-icons';

export {
  BOARD_FRAME_VARIANTS,
  type BoardFrameStyle,
  type BoardFrameVariant,
  type CardMotifStyle,
  type GameIconStyle,
};

export type CardFillStyle = 'solid' | 'gradient' | 'glass';
export type CardPatternStyle = 'none' | 'dots' | 'grid' | 'stripes' | 'spotlight';
export type CoverArtStyle = 'original' | 'vibrant' | 'matte' | 'bordered';
export type BackdropStyle = 'solid' | 'radial-glow' | 'ambient-mesh' | 'arcade-grid' | 'starlight-dots';
export type NavDockStyle = 'docked' | 'floating-pill' | 'compact';
export type NavActiveStyle = 'pill' | 'top-bar' | 'glow';
export type GameCellStyle = 'flat' | 'tactile-3d' | 'glossy-gem' | 'glass-crystal' | 'soft-clay' | 'emblem-3d-sprite';
export type UiDensity = 'compact' | 'balanced' | 'airy';
export type JuicePreset = 'subtle' | 'tactile' | 'arcade';
export type TapSfxMode = 'off' | 'pop' | 'mechanical';
export type ThemePolicy = 'player-toggle' | 'force-dark' | 'force-light' | 'system';

export interface SkinConfig {
  id: string;
  name: string;
  mode: 'dark' | 'light';
  // 1. Core Palette
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentLip: string;
  gold: string;
  goldLip: string;
  // 2. Category Accents
  accentCards: string;
  accentPuzzles: string;
  accentArcade: string;
  accentWords: string;
  accentKids: string;
  accentSuccess: string;
  // 3. Page Backdrop & Atmosphere
  backdropStyle: BackdropStyle;
  backdropGlowColor: string;
  backdropGlowStrength: number; // % (0 - 100)
  // 4. Cards & Game Covers
  cardStyle: CardFillStyle;
  cardGradEnd: string;
  cardGradAngle: number;    // deg (0 - 360)
  cardPattern: CardPatternStyle;
  cardBgImage: string;      // '' or URL / data URI
  cardBgOpacity: number;    // % (15 - 95)
  coverStyle: CoverArtStyle;
  cardMotifStyle: CardMotifStyle;
  gameIconStyle: GameIconStyle;
  // 5. In-Game 3D UI Elements (Grid Cells, Tiles & Recessed Boards)
  gameCellStyle: GameCellStyle;
  boardFrameStyle: BoardFrameStyle;
  boardWellDepth: number;   // % (0 - 100)
  // 6. Typography
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  fontScale: number;        // % (90 - 115)
  headingWeight: number;    // 600 | 700 | 800
  headingTracking: number;  // em * 100 (-4 to +4)
  // 7. Geometry, Depth & Density
  radiusCard: number;       // px (0 - 28)
  radiusButton: number;     // px (4 - 999)
  borderWidth: number;      // px (0 - 3)
  uplift2d: number;         // px (0 - 6)
  shadowStrength: number;   // % (0 - 100)
  density: UiDensity;
  minTouchPx: 44 | 48;
  // 8. Header, Navigation & UX Rules
  floatingDock: boolean;    // Legacy sync flag kept true when navStyle === 'floating-pill'
  navStyle: NavDockStyle;
  navActiveStyle: NavActiveStyle;
  headerBlur: number;       // px (0 - 24)
  strictFocus: boolean;
  // 9. Interaction, Policy & Kids Isolation
  juiceTier: JuicePreset;
  tapSfx: TapSfxMode;
  themePolicy: ThemePolicy;
  isolateKids: boolean;
}

export const DISPLAY_FONTS = [
  'Space Grotesk',
  'Outfit',
  'Fredoka',
  'Plus Jakarta Sans',
  'Bricolage Grotesque',
  'Chakra Petch',
  'Syne',
] as const;

export const BODY_FONTS = [
  'Inter',
  'Nunito Sans',
  'Plus Jakarta Sans',
  'DM Sans',
  'Lexend',
] as const;

export const MONO_FONTS = [
  'JetBrains Mono',
  'Space Mono',
  'DM Mono',
  'Fira Code',
] as const;

/** Lightweight zero-network SVG texture presets for Card backgrounds */
export const CARD_BG_PRESETS: Array<{ id: string; label: string; url: string }> = [
  { id: 'none', label: 'None (Clean)', url: '' },
  {
    id: 'cosmic-mesh',
    label: 'Cosmic Nebula Mesh',
    url: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><defs><radialGradient id="a" cx="18%" cy="15%" r="65%"><stop offset="0%" stop-color="#4C8DFF" stop-opacity="0.45"/><stop offset="100%" stop-color="#4C8DFF" stop-opacity="0"/></radialGradient><radialGradient id="b" cx="88%" cy="85%" r="60%"><stop offset="0%" stop-color="#FF5A5F" stop-opacity="0.38"/><stop offset="100%" stop-color="#FF5A5F" stop-opacity="0"/></radialGradient></defs><rect width="400" height="240" fill="url(#a)"/><rect width="400" height="240" fill="url(#b)"/></svg>`
    )}`,
  },
  {
    id: 'arcade-hex',
    label: 'Arcade Hex Grid',
    url: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="42" viewBox="0 0 48 42"><path d="M12 1 L36 1 L47 21 L36 41 L12 41 L1 21 Z" fill="none" stroke="#8FB4FF" stroke-opacity="0.18" stroke-width="1"/></svg>`
    )}`,
  },
  {
    id: 'circuit-trace',
    label: 'Circuit Traces',
    url: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><g fill="none" stroke="#06D6E0" stroke-opacity="0.18" stroke-width="1.2"><path d="M0 20 H24 L36 32 H80"/><path d="M20 80 V52 L32 40 H60"/><circle cx="24" cy="20" r="2.5" fill="#06D6E0" fill-opacity="0.25"/><circle cx="60" cy="40" r="2.5" fill="#06D6E0" fill-opacity="0.25"/></g></svg>`
    )}`,
  },
  {
    id: 'topo-waves',
    label: 'Topographic Waves',
    url: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><g fill="none" stroke="#FFC857" stroke-opacity="0.16" stroke-width="1.5"><path d="M0 40 Q100 10 200 40 T400 40"/><path d="M0 80 Q100 50 200 80 T400 80"/><path d="M0 120 Q100 90 200 120 T400 120"/><path d="M0 160 Q100 130 200 160 T400 160"/></g></svg>`
    )}`,
  },
  {
    id: 'arcade-banner-gem',
    label: '3D Isometric Tile Art',
    url: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><g fill="none" stroke="#A78BFA" stroke-opacity="0.16" stroke-width="1.2"><polygon points="32,4 60,20 32,36 4,20"/><polyline points="4,20 4,44 32,60 60,44 60,20"/><line x1="32" y1="36" x2="32" y2="60"/></g></svg>`
    )}`,
  },
];

export interface PreviewTarget {
  id: string;
  label: string;
  path: string;
  group: 'Hubs' | 'Social & Pending' | 'Puzzle Games' | 'Cards & Arcade' | 'Kids Zone';
}

export const PREVIEW_TARGETS: PreviewTarget[] = [
  // Hubs
  { id: 'home', label: 'Home Hub (/)', path: '/', group: 'Hubs' },
  { id: 'puzzles', label: 'Puzzles Hub (/puzzles)', path: '/puzzles', group: 'Hubs' },
  { id: 'cards', label: 'Cards Lounge (/cards)', path: '/cards', group: 'Hubs' },
  { id: 'arcade', label: 'Arcade Lounge (/arcade)', path: '/arcade', group: 'Hubs' },
  { id: 'kids', label: 'Kids Zone (/kids)', path: '/kids', group: 'Hubs' },
  // Social & Pending Legacy Pages
  { id: 'ranks', label: 'Leaderboard / Ranks (/ranks)', path: '/ranks', group: 'Social & Pending' },
  { id: 'stats', label: 'Profile & Stats (/stats)', path: '/stats', group: 'Social & Pending' },
  { id: 'duels', label: '1v1 Duels (/duels)', path: '/duels', group: 'Social & Pending' },
  { id: 'games', label: 'All Games Lobby (/games)', path: '/games', group: 'Social & Pending' },
  { id: 'how-to-play', label: 'How to Play (/how-to-play)', path: '/how-to-play', group: 'Social & Pending' },
  { id: 'results', label: 'Results (/results)', path: '/results', group: 'Social & Pending' },
  // Puzzle Games
  { id: 'gridlock', label: 'GridLock', path: '/puzzles/gridlock', group: 'Puzzle Games' },
  { id: 'daily-flip', label: 'Daily Flip', path: '/puzzles/daily-flip', group: 'Puzzle Games' },
  { id: 'target-six', label: 'Target Six', path: '/puzzles/target-six', group: 'Puzzle Games' },
  { id: 'word-ladder', label: 'Word Ladder', path: '/puzzles/word-ladder', group: 'Puzzle Games' },
  { id: 'merge-rush', label: 'Merge Rush', path: '/puzzles/merge-rush', group: 'Puzzle Games' },
  { id: 'circuit-run', label: 'Circuit Run', path: '/puzzles/circuit-run', group: 'Puzzle Games' },
  { id: 'courtyard-craft', label: 'Courtyard Craft', path: '/puzzles/courtyard-craft', group: 'Puzzle Games' },
  { id: 'codebreak', label: 'CodeBreak', path: '/puzzles/codebreak', group: 'Puzzle Games' },
  { id: 'minefield', label: 'Minefield', path: '/puzzles/minefield', group: 'Puzzle Games' },
  // Cards & Arcade
  { id: 'bhaabi', label: 'Bhaabi Card Table', path: '/cards/bhaabi', group: 'Cards & Arcade' },
  { id: 'cosmic-dash', label: 'Cosmic Dash (Arcade)', path: '/cosmic-dash', group: 'Cards & Arcade' },
  // Kids Zone
  { id: 'number-steps', label: 'Number Steps', path: '/kids/number-steps', group: 'Kids Zone' },
  { id: 'piano', label: 'Piano Safari', path: '/piano', group: 'Kids Zone' },
  { id: 'bubbles', label: 'Melody Bubbles', path: '/bubbles', group: 'Kids Zone' },
  { id: 'learn-rhymes', label: 'Rhyme Hop (Learn)', path: '/learn?activity=rhymes&age=4', group: 'Kids Zone' },
];

export const SKIN_PRESETS: Record<string, SkinConfig> = {
  'gamepad-luminous-os-dark': {
    id: 'gamepad-luminous-os-dark',
    name: '★ GAMEPAD Luminous OS · Cosmic Sapphire (Standard Dark)',
    mode: 'dark',
    bg: '#070B1E',
    surface: '#101733',
    surface2: '#18224A',
    border: '#28376B',
    text: '#F8FAFF',
    muted: '#9FB0D9',
    accent: '#08BCEB',
    accentLip: '#0E7490',
    gold: '#FFC21C',
    goldLip: '#B87800',
    accentCards: '#FF4D5A',
    accentPuzzles: '#4C8DFF',
    accentArcade: '#08BCEB',
    accentWords: '#A855F7',
    accentKids: '#FF9417',
    accentSuccess: '#22E58B',
    backdropStyle: 'ambient-mesh',
    backdropGlowColor: '#08BCEB',
    backdropGlowStrength: 34,
    cardStyle: 'gradient',
    cardGradEnd: '#162048',
    cardGradAngle: 145,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 76,
    coverStyle: 'vibrant',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'emblem-3d-sprite',
    boardFrameStyle: 'varied',
    boardWellDepth: 70,
    displayFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'DM Mono',
    fontScale: 100,
    headingWeight: 800,
    headingTracking: -2,
    radiusCard: 20,
    radiusButton: 16,
    borderWidth: 2,
    uplift2d: 4,
    shadowStrength: 58,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: false,
    navStyle: 'docked',
    navActiveStyle: 'glow',
    headerBlur: 18,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'gamepad-luminous-os-light': {
    id: 'gamepad-luminous-os-light',
    name: '★ GAMEPAD Luminous OS · Daylight Paper (Standard Light)',
    mode: 'light',
    bg: '#F4F2EC',
    surface: '#FFFFFF',
    surface2: '#ECE9E0',
    border: '#D5CFC0',
    text: '#14161F',
    muted: '#575E73',
    accent: '#2563EB',
    accentLip: '#1E40AF',
    gold: '#F5B51C',
    goldLip: '#B4690E',
    accentCards: '#E13B4B',
    accentPuzzles: '#2563EB',
    accentArcade: '#0891B2',
    accentWords: '#7C3AED',
    accentKids: '#EA580C',
    accentSuccess: '#16A34A',
    backdropStyle: 'ambient-mesh',
    backdropGlowColor: '#2563EB',
    backdropGlowStrength: 18,
    cardStyle: 'solid',
    cardGradEnd: '#F3EFE4',
    cardGradAngle: 155,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 86,
    coverStyle: 'original',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'emblem-3d-sprite',
    boardFrameStyle: 'varied',
    boardWellDepth: 55,
    displayFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'DM Mono',
    fontScale: 100,
    headingWeight: 800,
    headingTracking: -2,
    radiusCard: 20,
    radiusButton: 16,
    borderWidth: 2,
    uplift2d: 4,
    shadowStrength: 35,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: false,
    navStyle: 'docked',
    navActiveStyle: 'glow',
    headerBlur: 16,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'vc-obsidian': {
    id: 'vc-obsidian',
    name: 'Tactile Arcade-Console OS · Obsidian (Dark)',
    mode: 'dark',
    bg: '#0D0E12',
    surface: '#171921',
    surface2: '#222633',
    border: '#2F3446',
    text: '#F7F7F5',
    muted: '#A1A7BC',
    accent: '#4785FF',
    accentLip: '#1D4ED8',
    gold: '#FFC83D',
    goldLip: '#B88200',
    accentCards: '#FF4D5A',
    accentPuzzles: '#4785FF',
    accentArcade: '#06D6E0',
    accentWords: '#A78BFA',
    accentKids: '#FFA94D',
    accentSuccess: '#38E58D',
    backdropStyle: 'radial-glow',
    backdropGlowColor: '#4785FF',
    backdropGlowStrength: 35,
    cardStyle: 'solid',
    cardGradEnd: '#202433',
    cardGradAngle: 145,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 72,
    coverStyle: 'vibrant',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'tactile-3d',
    boardFrameStyle: 'varied',
    boardWellDepth: 65,
    displayFont: 'Outfit',
    bodyFont: 'Inter',
    monoFont: 'JetBrains Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: -2,
    radiusCard: 20,
    radiusButton: 16,
    borderWidth: 2,
    uplift2d: 4,
    shadowStrength: 55,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'pill',
    headerBlur: 16,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'vc-daylight': {
    id: 'vc-daylight',
    name: 'Tactile Arcade-Console OS · Daylight Paper (Light)',
    mode: 'light',
    bg: '#F4F2EC',
    surface: '#FFFFFF',
    surface2: '#ECE9E0',
    border: '#D5CFC0',
    text: '#14161F',
    muted: '#575E73',
    accent: '#2563EB',
    accentLip: '#1E40AF',
    gold: '#FFB703',
    goldLip: '#C78500',
    accentCards: '#E63946',
    accentPuzzles: '#2563EB',
    accentArcade: '#0891B2',
    accentWords: '#7C3AED',
    accentKids: '#F97316',
    accentSuccess: '#16A34A',
    backdropStyle: 'ambient-mesh',
    backdropGlowColor: '#FFB703',
    backdropGlowStrength: 22,
    cardStyle: 'solid',
    cardGradEnd: '#F3EFE4',
    cardGradAngle: 160,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 85,
    coverStyle: 'original',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'tactile-3d',
    boardFrameStyle: 'varied',
    boardWellDepth: 55,
    displayFont: 'Outfit',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: -2,
    radiusCard: 20,
    radiusButton: 16,
    borderWidth: 2,
    uplift2d: 4,
    shadowStrength: 35,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'pill',
    headerBlur: 16,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'vab-midnight': {
    id: 'vab-midnight',
    name: 'Variant A/B · Midnight Navy (Current)',
    mode: 'dark',
    bg: '#0B1020',
    surface: '#141B33',
    surface2: '#1A2240',
    border: '#2B3763',
    text: '#F1F4FF',
    muted: '#B4BEE0',
    accent: '#4C8DFF',
    accentLip: '#1E40AF',
    gold: '#FFC857',
    goldLip: '#B45309',
    accentCards: '#FF5A5F',
    accentPuzzles: '#4C8DFF',
    accentArcade: '#08BCEB',
    accentWords: '#A78BFA',
    accentKids: '#FFA94D',
    accentSuccess: '#8DF0B0',
    backdropStyle: 'solid',
    backdropGlowColor: '#4C8DFF',
    backdropGlowStrength: 20,
    cardStyle: 'gradient',
    cardGradEnd: '#1B2547',
    cardGradAngle: 145,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 75,
    coverStyle: 'original',
    cardMotifStyle: 'original',
    gameIconStyle: 'material-flat',
    gameCellStyle: 'flat',
    boardFrameStyle: 'none',
    boardWellDepth: 30,
    displayFont: 'Space Grotesk',
    bodyFont: 'Nunito Sans',
    monoFont: 'JetBrains Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: -1,
    radiusCard: 20,
    radiusButton: 999,
    borderWidth: 1,
    uplift2d: 0,
    shadowStrength: 45,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: false,
    navStyle: 'docked',
    navActiveStyle: 'top-bar',
    headerBlur: 12,
    strictFocus: true,
    juiceTier: 'subtle',
    tapSfx: 'pop',
    themePolicy: 'force-dark',
    isolateKids: true,
  },
  'retro-neon': {
    id: 'retro-neon',
    name: 'Retro Neon Arcade (Glossy 3D Gems)',
    mode: 'dark',
    bg: '#07060D',
    surface: '#121024',
    surface2: '#1C1838',
    border: '#3B2F70',
    text: '#F8FAFF',
    muted: '#B8B0E6',
    accent: '#06D6E0',
    accentLip: '#0E7490',
    gold: '#FF4D8D',
    goldLip: '#9D174D',
    accentCards: '#FF4D8D',
    accentPuzzles: '#06D6E0',
    accentArcade: '#FACC15',
    accentWords: '#C084FC',
    accentKids: '#FB923C',
    accentSuccess: '#34D399',
    backdropStyle: 'arcade-grid',
    backdropGlowColor: '#06D6E0',
    backdropGlowStrength: 55,
    cardStyle: 'gradient',
    cardGradEnd: '#1F1640',
    cardGradAngle: 135,
    cardPattern: 'grid',
    cardBgImage: '',
    cardBgOpacity: 70,
    coverStyle: 'vibrant',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'glossy-gem',
    boardFrameStyle: 'riveted-console',
    boardWellDepth: 85,
    displayFont: 'Chakra Petch',
    bodyFont: 'Inter',
    monoFont: 'Space Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: 1,
    radiusCard: 10,
    radiusButton: 10,
    borderWidth: 2,
    uplift2d: 5,
    shadowStrength: 75,
    density: 'compact',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'glow',
    headerBlur: 18,
    strictFocus: true,
    juiceTier: 'arcade',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'warm-studio-light': {
    id: 'warm-studio-light',
    name: 'Soft Clay Daylight (Playful 3D)',
    mode: 'light',
    bg: '#F2F6F5',
    surface: '#FFFFFF',
    surface2: '#E5EFEA',
    border: '#C7DBD2',
    text: '#0F1E1A',
    muted: '#4B635C',
    accent: '#0F9D76',
    accentLip: '#065F46',
    gold: '#F59E0B',
    goldLip: '#B45309',
    accentCards: '#F43F5E',
    accentPuzzles: '#0EA5E9',
    accentArcade: '#8B5CF6',
    accentWords: '#EC4899',
    accentKids: '#F59E0B',
    accentSuccess: '#10B981',
    backdropStyle: 'starlight-dots',
    backdropGlowColor: '#0F9D76',
    backdropGlowStrength: 25,
    cardStyle: 'gradient',
    cardGradEnd: '#EFF7F3',
    cardGradAngle: 165,
    cardPattern: 'dots',
    cardBgImage: '',
    cardBgOpacity: 85,
    coverStyle: 'matte',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'soft-clay',
    boardFrameStyle: 'soft-pillow',
    boardWellDepth: 50,
    displayFont: 'Fredoka',
    bodyFont: 'DM Sans',
    monoFont: 'DM Mono',
    fontScale: 102,
    headingWeight: 700,
    headingTracking: -1,
    radiusCard: 24,
    radiusButton: 999,
    borderWidth: 1,
    uplift2d: 3,
    shadowStrength: 30,
    density: 'airy',
    minTouchPx: 48,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'pill',
    headerBlur: 14,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'pop',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'merge-rush-felt': {
    id: 'merge-rush-felt',
    name: 'Merge Rush · Tabletop Felt & Ivory (Dark)',
    mode: 'dark',
    bg: '#0E1716',
    surface: '#1F5F5B',
    surface2: '#174A47',
    border: '#2B5B57',
    text: '#E9EFE9',
    muted: '#9FB1AD',
    accent: '#8FE0C2',
    accentLip: '#174A47',
    gold: '#F4C542',
    goldLip: '#C48D16',
    accentCards: '#C3313B',
    accentPuzzles: '#8FE0C2',
    accentArcade: '#F4C542',
    accentWords: '#C8B6EC',
    accentKids: '#F4B7A2',
    accentSuccess: '#8FE0C2',
    backdropStyle: 'radial-glow',
    backdropGlowColor: '#1F5F5B',
    backdropGlowStrength: 45,
    cardStyle: 'gradient',
    cardGradEnd: '#174A47',
    cardGradAngle: 155,
    cardPattern: 'spotlight',
    cardBgImage: '',
    cardBgOpacity: 75,
    coverStyle: 'original',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'tactile-3d',
    boardFrameStyle: 'tabletop-brass',
    boardWellDepth: 75,
    displayFont: 'Space Grotesk',
    bodyFont: 'Nunito Sans',
    monoFont: 'JetBrains Mono',
    fontScale: 100,
    headingWeight: 800,
    headingTracking: -2,
    radiusCard: 24,
    radiusButton: 999,
    borderWidth: 2,
    uplift2d: 4,
    shadowStrength: 60,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'pill',
    headerBlur: 14,
    strictFocus: true,
    juiceTier: 'tactile',
    tapSfx: 'mechanical',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'circuit-run-blueprint': {
    id: 'circuit-run-blueprint',
    name: 'Circuit Run · Dark Blueprint & Ember (Dark)',
    mode: 'dark',
    bg: '#0A0E17',
    surface: '#131B2E',
    surface2: '#0F172A',
    border: '#24324E',
    text: '#F1F5F9',
    muted: '#94A3B8',
    accent: '#38BDF8',
    accentLip: '#0284C7',
    gold: '#FF8A4C',
    goldLip: '#C2561D',
    accentCards: '#FF8A4C',
    accentPuzzles: '#38BDF8',
    accentArcade: '#F7D67F',
    accentWords: '#C8B6EC',
    accentKids: '#F4B7A2',
    accentSuccess: '#A9E2CD',
    backdropStyle: 'arcade-grid',
    backdropGlowColor: '#FF8A4C',
    backdropGlowStrength: 38,
    cardStyle: 'gradient',
    cardGradEnd: '#0F172A',
    cardGradAngle: 150,
    cardPattern: 'grid',
    cardBgImage: '',
    cardBgOpacity: 75,
    coverStyle: 'vibrant',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'glass-crystal',
    boardFrameStyle: 'notched-cyber',
    boardWellDepth: 60,
    displayFont: 'Space Grotesk',
    bodyFont: 'Nunito Sans',
    monoFont: 'JetBrains Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: -1,
    radiusCard: 20,
    radiusButton: 999,
    borderWidth: 1,
    uplift2d: 2,
    shadowStrength: 65,
    density: 'balanced',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'glow',
    headerBlur: 16,
    strictFocus: true,
    juiceTier: 'arcade',
    tapSfx: 'pop',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
  'courtyard-botanical': {
    id: 'courtyard-botanical',
    name: 'Courtyard Craft · Botanical Linen (Light)',
    mode: 'light',
    bg: '#F3EFE6',
    surface: '#FCFAF5',
    surface2: '#EBE4D5',
    border: '#D5CCB8',
    text: '#2E332B',
    muted: '#687063',
    accent: '#4C7C59',
    accentLip: '#3B6346',
    gold: '#D49B27',
    goldLip: '#9A6E14',
    accentCards: '#C0564B',
    accentPuzzles: '#4C7C59',
    accentArcade: '#D49B27',
    accentWords: '#7B6D8D',
    accentKids: '#D97736',
    accentSuccess: '#4C7C59',
    backdropStyle: 'ambient-mesh',
    backdropGlowColor: '#4C7C59',
    backdropGlowStrength: 18,
    cardStyle: 'solid',
    cardGradEnd: '#EFE9DC',
    cardGradAngle: 160,
    cardPattern: 'none',
    cardBgImage: '',
    cardBgOpacity: 85,
    coverStyle: 'matte',
    cardMotifStyle: 'varied-3d',
    gameIconStyle: 'studio-3d-svg',
    gameCellStyle: 'soft-clay',
    boardFrameStyle: 'carved-botanical',
    boardWellDepth: 40,
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'DM Sans',
    monoFont: 'DM Mono',
    fontScale: 100,
    headingWeight: 700,
    headingTracking: -2,
    radiusCard: 16,
    radiusButton: 12,
    borderWidth: 1,
    uplift2d: 2,
    shadowStrength: 25,
    density: 'airy',
    minTouchPx: 44,
    floatingDock: true,
    navStyle: 'floating-pill',
    navActiveStyle: 'pill',
    headerBlur: 14,
    strictFocus: true,
    juiceTier: 'subtle',
    tapSfx: 'pop',
    themePolicy: 'player-toggle',
    isolateKids: true,
  },
};

export const CUSTOM_SKINS_STORAGE_KEY = 'gamepad_labs_custom_skins_v1';

export function normalizeSkinConfig(partial: Partial<SkinConfig> | Record<string, unknown>): SkinConfig {
  const mode = partial?.mode === 'light' ? 'light' : 'dark';
  const fallback = mode === 'light'
    ? SKIN_PRESETS['gamepad-luminous-os-light']!
    : SKIN_PRESETS['gamepad-luminous-os-dark']!;
  const merged = { ...fallback, ...(partial as Partial<SkinConfig>) };
  merged.floatingDock = merged.navStyle === 'floating-pill';
  return merged;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(20, 24, 38, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
}

export function darkenHex(hex: string, factor = 0.68): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function readableTextOnHex(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#141103';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#141103' : '#FFFFFF';
}

export function buildGoogleFontsUrl(skin: SkinConfig): string {
  const families = Array.from(new Set([skin.displayFont, skin.bodyFont, skin.monoFont]))
    .filter(Boolean)
    .map((font) => `family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700;800`);
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

export function loadCustomSkins(): SkinConfig[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SKINS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((s) => normalizeSkinConfig(s));
  } catch {
    return [];
  }
}

export function saveCustomSkin(skin: SkinConfig): SkinConfig[] {
  const existing = loadCustomSkins().filter((s) => s.id !== skin.id);
  const next = [normalizeSkinConfig(skin), ...existing].slice(0, 14);
  try {
    localStorage.setItem(CUSTOM_SKINS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

function buildBackdropCss(skin: SkinConfig): string {
  const strength = Math.max(0, Math.min(1, skin.backdropGlowStrength / 100));
  const isLight = skin.mode === 'light';
  const glowA = hexToRgba(skin.backdropGlowColor, strength * (isLight ? 0.18 : 0.28));
  const glowB = hexToRgba(skin.accentCards, strength * (isLight ? 0.12 : 0.18));
  const gridLine = isLight ? 'rgba(20, 22, 31, 0.045)' : 'rgba(255, 255, 255, 0.04)';

  if (skin.backdropStyle === 'radial-glow') {
    return `
    background-image:
      radial-gradient(ellipse 80% 50% at 50% -10%, ${glowA}, transparent 68%),
      radial-gradient(ellipse 55% 40% at 100% 100%, ${glowB}, transparent 65%) !important;
    background-attachment: fixed !important;`;
  }
  if (skin.backdropStyle === 'ambient-mesh') {
    const glowC = hexToRgba(skin.accentArcade, strength * (isLight ? 0.12 : 0.16));
    return `
    background-image:
      radial-gradient(circle at 12% 14%, ${glowA}, transparent 42%),
      radial-gradient(circle at 88% 22%, ${glowC}, transparent 38%),
      radial-gradient(circle at 50% 95%, ${glowB}, transparent 48%) !important;
    background-attachment: fixed !important;`;
  }
  if (skin.backdropStyle === 'arcade-grid') {
    return `
    background-image:
      radial-gradient(ellipse 75% 45% at 50% 0%, ${glowA}, transparent 65%),
      linear-gradient(${gridLine} 1px, transparent 1px),
      linear-gradient(90deg, ${gridLine} 1px, transparent 1px) !important;
    background-size: cover, 28px 28px, 28px 28px !important;`;
  }
  if (skin.backdropStyle === 'starlight-dots') {
    return `
    background-image:
      radial-gradient(ellipse 70% 45% at 50% 0%, ${glowA}, transparent 65%),
      radial-gradient(${gridLine} 1.3px, transparent 1.3px) !important;
    background-size: cover, 18px 18px !important;`;
  }
  return `background-image: none !important;`;
}

function buildCardBackgroundRules(skin: SkinConfig): string {
  const layers: string[] = [];
  const sizes: string[] = [];
  const isLight = skin.mode === 'light';
  const patternInk = isLight ? 'rgba(20, 22, 31, 0.065)' : 'rgba(255, 255, 255, 0.06)';

  if (skin.cardPattern === 'dots') {
    layers.push(`radial-gradient(${patternInk} 1.25px, transparent 1.25px)`);
    sizes.push('14px 14px');
  } else if (skin.cardPattern === 'grid') {
    layers.push(`linear-gradient(${patternInk} 1px, transparent 1px)`);
    sizes.push('20px 20px');
    layers.push(`linear-gradient(90deg, ${patternInk} 1px, transparent 1px)`);
    sizes.push('20px 20px');
  } else if (skin.cardPattern === 'stripes') {
    layers.push(`repeating-linear-gradient(-45deg, ${patternInk} 0 2px, transparent 2px 12px)`);
    sizes.push('auto');
  } else if (skin.cardPattern === 'spotlight') {
    layers.push(`radial-gradient(circle at 85% 0%, ${hexToRgba(skin.accent, isLight ? 0.14 : 0.22)}, transparent 58%)`);
    sizes.push('cover');
  }

  const trimmedImg = (skin.cardBgImage || '').trim();
  if (trimmedImg) {
    const tintAlpha = Math.max(0.12, Math.min(0.95, skin.cardBgOpacity / 100));
    const safeUrl = trimmedImg.replace(/"/g, '%22');
    layers.push(`linear-gradient(180deg, ${hexToRgba(skin.surface, tintAlpha)}, ${hexToRgba(skin.cardStyle === 'gradient' ? skin.cardGradEnd : skin.surface, tintAlpha)})`);
    sizes.push('cover');
    layers.push(`url("${safeUrl}")`);
    sizes.push(trimmedImg.includes('width="48"') || trimmedImg.includes('width="64"') || trimmedImg.includes('width="80"') ? 'auto' : 'cover');
  } else if (skin.cardStyle === 'gradient') {
    layers.push(`linear-gradient(${skin.cardGradAngle}deg, ${skin.surface}, ${skin.cardGradEnd})`);
    sizes.push('cover');
  }

  const baseBgColor = skin.cardStyle === 'glass'
    ? hexToRgba(skin.surface, isLight ? 0.76 : 0.68)
    : 'var(--gp-surface)';

  const glassLines = skin.cardStyle === 'glass'
    ? `backdrop-filter: blur(16px) !important;\n  -webkit-backdrop-filter: blur(16px) !important;`
    : '';

  const bgImageLines = layers.length > 0
    ? `background-image: ${layers.join(', ')} !important;\n  background-size: ${sizes.join(', ')} !important;\n  background-position: center !important;`
    : `background-image: none !important;`;

  return `
  background-color: ${baseBgColor} !important;
  ${bgImageLines}
  ${glassLines}
  `.trim();
}

function buildBoardFrameBezelCss(skin: SkinConfig, kit: EmblemSvgKit, boardSel: string): string {
  const effectiveStyle: BoardFrameStyle =
    skin.boardFrameStyle === 'none' && skin.gameCellStyle === 'emblem-3d-sprite'
      ? 'chamfered-sapphire'
      : skin.boardFrameStyle;

  if (effectiveStyle === 'none') {
    const wellAlpha = ((skin.boardWellDepth / 100) * (skin.mode === 'light' ? 0.14 : 0.55)).toFixed(2);
    return skin.boardWellDepth > 0
      ? `${boardSel} {
        background-color: ${skin.mode === 'light' ? skin.surface2 : darkenHex(skin.bg, 0.72)} !important;
        border: var(--gp-border-w) solid var(--gp-border) !important;
        border-radius: calc(var(--gp-radius-card) + 2px) !important;
        box-shadow: inset 0 4px 14px rgba(0,0,0,${wellAlpha}), 0 8px 24px rgba(0,0,0,${(Number(wellAlpha) * 0.5).toFixed(2)}) !important;
      }`
      : '';
  }

  const wellDepthShadow = ((skin.boardWellDepth / 100) * (skin.mode === 'light' ? 0.24 : 0.55)).toFixed(2);
  const baseFrameRule = (sel: string, uri: string) => `
    ${sel} {
      background-color: transparent !important;
      background-image: none !important;
      border-style: solid !important;
      border-width: 14px !important;
      border-color: transparent !important;
      border-image-source: url("${uri}") !important;
      border-image-slice: 56 fill !important;
      border-image-width: 14px !important;
      border-image-repeat: stretch !important;
      border-radius: 18px !important;
      padding: 10px !important;
      box-shadow: 0 14px 32px rgba(0, 0, 0, ${wellDepthShadow}) !important;
    }`;

  if (effectiveStyle === 'varied') {
    const v = kit.boardBezelVariants;
    return `
    /* Parametric 9-Slice Board Frames — Auto-Varied Per Game */
    ${baseFrameRule(boardSel, v['chamfered-sapphire'])}
    :is(.sb-board, #merge-board, .mr-board) {
      border-image-source: url("${v['tabletop-brass']}") !important;
    }
    :is(.z-grid, #circuit-board, .cr-board, .minefield-board, #minefield-board) {
      border-image-source: url("${v['notched-cyber']}") !important;
    }
    :is(.daily-flip-board, #flip-board, .df-grid):not([data-luminous-stage="true"]) {
      border-image-source: url("${v['soft-pillow']}") !important;
    }
    :is(.word-ladder-arena) {
      border-image-source: url("${v['riveted-console']}") !important;
    }
    :is(.cc-board, #cc-board, .courtyard-board) {
      border-image-source: url("${v['carved-botanical']}") !important;
    }`;
  }

  const chosenUri = kit.boardBezelVariants[effectiveStyle] ?? kit.boardBezelUri;
  return `
  /* Parametric 9-Slice Board Frame — ${effectiveStyle} */
  ${baseFrameRule(boardSel, chosenUri)}`;
}

function buildInGame3DCellsCss(skin: SkinConfig, kit: EmblemSvgKit): string {
  const cellSel = `:is(.grid-cell, .gl-cell, .gridlock-cell:not([data-luminous-stage="true"]), .cr-cell, .z-cell, .mr-tile, .sb-tile, .df-card-face, .daily-flip-face:not([data-luminous-stage="true"]), .wl-tile, .word-ladder-letter, .ts-tile, .target-six-tile, .ns-tile, .number-steps-btn, .mf-cell, .mine-cell, .cb-slot, .puzzle-cell, [data-cell]:not([data-luminous-stage="true"]), .tile-cell)`;
  const boardSel = `:is(.grid-board, .gl-board, .gridlock-board:not([data-luminous-stage="true"]), #gridlock-board:not([data-luminous-stage="true"]), .cr-board, .z-grid, .mr-board, .sb-board, .df-grid, .daily-flip-board:not([data-luminous-stage="true"]), #flip-board:not([data-luminous-stage="true"]), .minefield-board, #minefield-board, .word-ladder-arena, .cc-board, #cc-board, .courtyard-board, .puzzle-board, #merge-board, #circuit-board)`;
  const boardFrameCss = buildBoardFrameBezelCss(skin, kit, boardSel);

  if (skin.gameCellStyle === 'emblem-3d-sprite') {
    const ink = (hex: string) => {
      const fg = readableTextOnHex(hex);
      const shadow = fg === '#FFFFFF'
        ? '0 1px 3px rgba(6, 12, 30, 0.85)'
        : '0 1px 0 rgba(255, 255, 255, 0.72)';
      return `color: ${fg} !important; text-shadow: ${shadow} !important;`;
    };
    const slotText = skin.mode === 'light' ? '#334155' : '#DCE7FF';
    return `
    /* In-Game Emblem 3D Kit (Theme-Reactive Parametric SVG Cubes + 9-Slice Bezel) */
    ${boardFrameCss}

    /* Recessed empty board slot wells (adapts to dark & light modes) */
    :is(.sb-cell, .gridlock-cell:not([data-luminous-stage="true"]):not(.is-visited):not(.is-current):not(.is-checkpoint):not(.is-blocked), .z-cell:not(.on):not(.hinted), .mine-cell:not(.revealed):not(.flagged):not(.mine)) {
      background-color: transparent !important;
      background-image: url("${kit.slotWellUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: none !important;
      color: ${slotText} !important;
    }

    /* Default glossy Pearl 3D cube (high readability for numbers & symbols) */
    :is(.target-six-tile, .number-steps-btn, .daily-flip-front:not([data-luminous-stage="true"]), .mine-cell.revealed, .gridlock-cell:not([data-luminous-stage="true"]).is-blocked, .cb-slot, .puzzle-cell) {
      background-color: transparent !important;
      background-image: url("${kit.pearlUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 10px rgba(0, 0, 0, ${skin.mode === 'light' ? '0.16' : '0.28'}) !important;
      color: #0F172A !important;
      font-weight: 800 !important;
      text-shadow: 0 1px 0 rgba(255, 255, 255, 0.78) !important;
      transition: transform 0.08s ease, filter 0.08s ease !important;
    }
    .gridlock-cell:not([data-luminous-stage="true"]).is-blocked {
      filter: brightness(0.45) saturate(0.4) !important;
      color: rgba(255, 255, 255, 0.35) !important;
    }

    /* Glossy Sky / Brand Accent 3D cube — Active / Current / Card Back / Tier 0 */
    :is(.gridlock-cell:not([data-luminous-stage="true"]).is-current, .sb-tile[data-tier="0"], .daily-flip-back:not([data-luminous-stage="true"]), .z-cell.on, .target-six-tile.is-selected, .target-six-tile.selected, .target-six-tile[aria-pressed="true"]) {
      background-color: transparent !important;
      background-image: url("${kit.skyUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.accent, 0.34)} !important;
      font-weight: 800 !important;
      ${ink(skin.accent)}
    }

    /* Glossy Emerald / Success 3D cube — Solved / Visited / Matched / Confirm */
    :is(.gridlock-cell:not([data-luminous-stage="true"]).is-visited, .sb-tile.selected, .daily-flip-card.is-matched .daily-flip-front:not([data-luminous-stage="true"]), .daily-flip-card.matched .daily-flip-front:not([data-luminous-stage="true"]), .word-ladder-rung.is-solved .word-ladder-letter) {
      background-color: transparent !important;
      background-image: url("${kit.emeraldUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.accentSuccess, 0.34)} !important;
      font-weight: 800 !important;
      ${ink(skin.accentSuccess)}
    }

    /* Glossy Gold 3D cube — Checkpoints / Wild Tiles / Hints / Flags / Target Rung */
    :is(.gridlock-cell:not([data-luminous-stage="true"]).is-checkpoint, .sb-tile.wild, .z-cell.hinted, .mine-cell.flagged, .word-ladder-rung.target-rung .word-ladder-letter) {
      background-color: transparent !important;
      background-image: url("${kit.goldUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.gold, 0.36)} !important;
      font-weight: 800 !important;
      ${ink(skin.gold)}
    }

    /* Glossy Ruby / Cards Accent 3D cube — Tier 1 / Mines / Errors */
    :is(.sb-tile[data-tier="1"], .mine-cell.mine, .mine-cell.exploded) {
      background-color: transparent !important;
      background-image: url("${kit.rubyUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.accentCards, 0.34)} !important;
      font-weight: 800 !important;
      ${ink(skin.accentCards)}
    }

    /* Glossy Orange / Warm Accent 3D cube — Tier 2 */
    :is(.sb-tile[data-tier="2"]) {
      background-color: transparent !important;
      background-image: url("${kit.orangeUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.accentKids, 0.34)} !important;
      font-weight: 800 !important;
      ${ink(skin.accentKids)}
    }

    /* Glossy Lilac / Words Accent 3D cube — Tier 3 / Word Ladder Letters */
    :is(.sb-tile[data-tier="3"], .word-ladder-letter) {
      background-color: transparent !important;
      background-image: url("${kit.lilacUri}") !important;
      background-size: 100% 100% !important;
      background-position: center !important;
      background-repeat: no-repeat !important;
      border-color: transparent !important;
      box-shadow: 0 4px 12px ${hexToRgba(skin.accentWords, 0.34)} !important;
      font-weight: 800 !important;
      ${ink(skin.accentWords)}
    }

    /* Tactile press feedback on all Emblem 3D parametric cubes */
    ${cellSel}:active {
      transform: translateY(2px) scale(0.95) !important;
      filter: brightness(1.06) !important;
    }`;
  }

  const boardWellCss = boardFrameCss;

  if (skin.gameCellStyle === 'tactile-3d') {
    const lip = Math.max(3, skin.uplift2d);
    const lipColor = darkenHex(skin.surface2, skin.mode === 'light' ? 0.78 : 0.52);
    return `
    /* In-Game 3D Tactile Keycap Cells */
    ${boardWellCss}
    ${cellSel} {
      background-image: linear-gradient(180deg, rgba(255,255,255,${skin.mode === 'light' ? '0.65' : '0.12'}) 0%, rgba(0,0,0,0.08) 100%) !important;
      border: 1.5px solid var(--gp-border) !important;
      box-shadow: inset 0 2px 0 rgba(255,255,255,${skin.mode === 'light' ? '0.85' : '0.22'}), 0 ${lip}px 0 ${lipColor}, 0 ${lip + 4}px 12px rgba(0,0,0,${skin.mode === 'light' ? '0.12' : '0.36'}) !important;
      transition: transform 0.08s ease, box-shadow 0.08s ease !important;
    }
    ${cellSel}:active {
      transform: translateY(${Math.max(2, lip - 1)}px) !important;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.2), 0 1px 0 ${lipColor} !important;
    }`;
  }

  if (skin.gameCellStyle === 'glossy-gem') {
    const lip = Math.max(4, skin.uplift2d);
    return `
    /* In-Game 3D Glossy Arcade Gem Cells (Banner-Inspired) */
    ${boardWellCss}
    ${cellSel} {
      background-image: linear-gradient(160deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.04) 46%, rgba(0,0,0,0.24) 100%) !important;
      border: 1.5px solid ${hexToRgba(skin.accent, 0.45)} !important;
      box-shadow: inset 0 2px 1px rgba(255,255,255,0.42), inset 0 -3px 6px rgba(0,0,0,0.32), 0 ${lip}px 0 ${skin.accentLip}, 0 ${lip + 6}px 16px ${hexToRgba(skin.accent, 0.25)} !important;
      transition: transform 0.08s ease, box-shadow 0.08s ease !important;
    }
    ${cellSel}:active {
      transform: translateY(${lip - 1}px) scale(0.98) !important;
      box-shadow: inset 0 1px 1px rgba(255,255,255,0.3), 0 1px 0 ${skin.accentLip} !important;
    }`;
  }

  if (skin.gameCellStyle === 'glass-crystal') {
    return `
    /* In-Game Frosted Glass Crystal Cells */
    ${boardWellCss}
    ${cellSel} {
      background-color: ${hexToRgba(skin.surface2, skin.mode === 'light' ? 0.72 : 0.56)} !important;
      backdrop-filter: blur(10px) !important;
      border: 1.5px solid ${hexToRgba(skin.text, 0.2)} !important;
      box-shadow: inset 0 1px 0 rgba(255,255,255,0.35), 0 6px 16px rgba(0,0,0,${skin.mode === 'light' ? '0.09' : '0.32'}) !important;
    }`;
  }

  if (skin.gameCellStyle === 'soft-clay') {
    return `
    /* In-Game Playful Soft Clay 3D Cells */
    ${boardWellCss}
    ${cellSel} {
      border-radius: 16px !important;
      border: 1px solid ${hexToRgba(skin.border, 0.7)} !important;
      box-shadow: inset 0 3px 6px rgba(255,255,255,${skin.mode === 'light' ? '0.9' : '0.18'}), inset 0 -4px 8px rgba(0,0,0,${skin.mode === 'light' ? '0.12' : '0.35'}), 0 6px 14px rgba(0,0,0,${skin.mode === 'light' ? '0.10' : '0.28'}) !important;
    }`;
  }

  return boardWellCss;
}

function buildNavCss(skin: SkinConfig, dockBg: string): string {
  const isLight = skin.mode === 'light';
  let containerCss = '';

  if (skin.navStyle === 'floating-pill') {
    containerCss = `
    gamepad-bottom-nav nav,
    nav.fixed.bottom-0 {
      left: 12px !important;
      right: 12px !important;
      bottom: 10px !important;
      max-width: 540px !important;
      margin: 0 auto !important;
      border-radius: 999px !important;
      background: ${dockBg} !important;
      backdrop-filter: blur(${Math.max(12, skin.headerBlur)}px) !important;
      -webkit-backdrop-filter: blur(${Math.max(12, skin.headerBlur)}px) !important;
      border: var(--gp-border-w) solid var(--gp-border) !important;
      box-shadow: 0 14px 36px rgba(0, 0, 0, ${isLight ? '0.16' : '0.48'}) !important;
      padding: 4px 8px !important;
    }`;
  } else if (skin.navStyle === 'compact') {
    containerCss = `
    gamepad-bottom-nav nav,
    nav.fixed.bottom-0 {
      background: ${dockBg} !important;
      border-top: var(--gp-border-w) solid var(--gp-border) !important;
      height: 58px !important;
      min-height: 58px !important;
    }
    gamepad-bottom-nav nav a span:not(.material-symbols-outlined) {
      font-size: 9px !important;
    }`;
  } else {
    containerCss = `
    gamepad-bottom-nav nav,
    nav.fixed.bottom-0 {
      background: ${dockBg} !important;
      border-top: var(--gp-border-w) solid var(--gp-border) !important;
    }`;
  }

  let activeCss = '';
  if (skin.navActiveStyle === 'pill') {
    activeCss = `
    gamepad-bottom-nav a[aria-current="page"],
    gamepad-bottom-nav a.is-active {
      background: ${hexToRgba(skin.accent, isLight ? 0.14 : 0.22)} !important;
      color: var(--gp-accent) !important;
      border-radius: 999px !important;
    }`;
  } else if (skin.navActiveStyle === 'glow') {
    activeCss = `
    gamepad-bottom-nav a[aria-current="page"],
    gamepad-bottom-nav a.is-active {
      color: var(--gp-accent) !important;
      text-shadow: 0 0 14px ${hexToRgba(skin.accent, 0.75)} !important;
    }`;
  } else {
    activeCss = `
    gamepad-bottom-nav a[aria-current="page"],
    gamepad-bottom-nav a.is-active {
      color: var(--gp-accent) !important;
      box-shadow: inset 0 3px 0 var(--gp-accent) !important;
    }`;
  }

  return `${containerCss}\n${activeCss}`;
}

function buildCoverStyleCss(skin: SkinConfig): string {
  if (skin.coverStyle === 'vibrant') {
    return `[class*="bg-gradient-to-"], [style*="linear-gradient"] { filter: saturate(1.24) contrast(1.05); }`;
  }
  if (skin.coverStyle === 'matte') {
    return `[class*="bg-gradient-to-"], [style*="linear-gradient"] { filter: saturate(0.80) contrast(0.95) brightness(${skin.mode === 'light' ? '1.04' : '0.94'}); }`;
  }
  if (skin.coverStyle === 'bordered') {
    return `[class*="bg-gradient-to-"], [style*="linear-gradient"] { box-shadow: inset 0 0 0 2px ${hexToRgba(skin.text, 0.22)}; }`;
  }
  return '';
}

function buildGameCardMotifCss(skin: SkinConfig, kit: EmblemSvgKit): string {
  if (skin.cardMotifStyle === 'original') return '';

  const m = kit.cardMotifUris;
  const baseOverlay = `
  /* Parametric 3D SVG Game Card Cover Variations (replaces identical bottom-right white circle) */
  .game-catalog-tile > div:first-child > i.rounded-full {
    opacity: 0 !important;
    display: none !important;
  }
  .game-catalog-tile > div:first-child,
  #dailies-carousel > a > div:first-child {
    position: relative !important;
    overflow: hidden !important;
    isolation: isolate !important;
  }
  .game-catalog-tile > div:first-child > .material-symbols-outlined,
  #dailies-carousel > a > div:first-child > .material-symbols-outlined {
    position: relative !important;
    z-index: 2 !important;
    filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.28)) !important;
  }
  .game-catalog-tile > div:first-child::before,
  #dailies-carousel > a > div:first-child::before {
    content: '' !important;
    position: absolute !important;
    inset: 0 !important;
    z-index: 1 !important;
    pointer-events: none !important;
    background-image: url("${m['iso-cubes']}") !important;
    background-size: cover !important;
    background-position: center !important;
    background-repeat: no-repeat !important;
    opacity: 0.92 !important;
  }
  #puzzles-grid > .puzzle-card {
    position: relative !important;
    overflow: hidden !important;
    isolation: isolate !important;
  }
  #puzzles-grid > .puzzle-card::after {
    content: '' !important;
    position: absolute !important;
    inset: 0 !important;
    pointer-events: none !important;
    background-image: url("${m['iso-cubes']}") !important;
    background-size: cover !important;
    background-position: right bottom !important;
    background-repeat: no-repeat !important;
    opacity: ${skin.mode === 'light' ? '0.16' : '0.20'} !important;
    z-index: 0 !important;
  }
  #puzzles-grid > .puzzle-card > * {
    position: relative !important;
    z-index: 1 !important;
  }`;

  if (skin.cardMotifStyle === 'uniform-cubes') {
    return baseOverlay;
  }

  // 'varied-3d': cycle 8 distinct 3D SVG artworks across cards + tailor specific games!
  const cycleOrder: Array<keyof typeof m> = [
    'iso-cubes',
    'flip-tiles',
    'letter-steps',
    'circuit-traces',
    'fanned-cards',
    'orbital-rings',
    'hex-gems',
    'arcade-ribbons',
  ];

  const nthRules = cycleOrder
    .map(
      (motifKey, idx) => `
  .game-catalog-tile:nth-child(8n + ${idx + 1}) > div:first-child::before,
  #dailies-carousel > a:nth-child(8n + ${idx + 1}) > div:first-child::before,
  #puzzles-grid > .puzzle-card:nth-child(8n + ${idx + 1})::after {
    background-image: url("${m[motifKey]}") !important;
  }`
    )
    .join('\n');

  const gameSpecificRules = `
  /* Game-Specific Semantic 3D Cover Motifs */
  :is(a[href*="gridlock"], a[href*="merge-rush"]) > div:first-child::before {
    background-image: url("${m['iso-cubes']}") !important;
  }
  :is(a[href*="daily-flip"]) > div:first-child::before {
    background-image: url("${m['flip-tiles']}") !important;
  }
  :is(a[href*="word-ladder"], a[href*="target-six"]) > div:first-child::before {
    background-image: url("${m['letter-steps']}") !important;
  }
  :is(a[href*="circuit-run"], a[href*="codebreak"]) > div:first-child::before {
    background-image: url("${m['circuit-traces']}") !important;
  }
  :is(a[href*="bhaabi"], a[href*="cards"]) > div:first-child::before {
    background-image: url("${m['fanned-cards']}") !important;
  }
  :is(a[href*="cosmic-dash"], a[href*="brickit"], a[href*="arcade"]) > div:first-child::before {
    background-image: url("${m['orbital-rings']}") !important;
  }
  :is(a[href*="courtyard-craft"], a[href*="floodit"]) > div:first-child::before {
    background-image: url("${m['hex-gems']}") !important;
  }
  :is(a[href*="minefield"], a[href*="sweepit"], a[href*="number-steps"], a[href*="kids"], a[href*="piano"], a[href*="bubbles"]) > div:first-child::before {
    background-image: url("${m['arcade-ribbons']}") !important;
  }`;

  return `${baseOverlay}\n${nthRules}\n${gameSpecificRules}`;
}

function buildGameIconPackCss(skin: SkinConfig): string {
  if (skin.gameIconStyle !== 'studio-3d-svg') return '';

  const icons = getAllGameIconDataUris();
  const gameRoutes: Array<{ id: GameIconId; sel: string; puzzleHas: string }> = [
    { id: 'gridlock', sel: 'a[href*="gridlock"]', puzzleHas: 'a[href*="gridlock"]' },
    { id: 'merge-rush', sel: 'a[href*="merge-rush"]', puzzleHas: 'a[href*="merge-rush"]' },
    { id: 'daily-flip', sel: 'a[href*="daily-flip"]', puzzleHas: 'a[href*="daily-flip"]' },
    { id: 'target-six', sel: 'a[href*="target-six"]', puzzleHas: 'a[href*="target-six"]' },
    { id: 'word-ladder', sel: 'a[href*="word-ladder"]', puzzleHas: 'a[href*="word-ladder"]' },
    { id: 'number-steps', sel: 'a[href*="number-steps"]', puzzleHas: 'a[href*="number-steps"]' },
    { id: 'circuit-run', sel: 'a[href*="circuit-run"]', puzzleHas: 'a[href*="circuit-run"]' },
    { id: 'courtyard-craft', sel: 'a[href*="courtyard-craft"]', puzzleHas: 'a[href*="courtyard-craft"]' },
    { id: 'bhaabi', sel: 'a[href*="getaway.gamepad.win"], a[href*="bhaabi"]', puzzleHas: 'a[href*="bhaabi"]' },
    { id: 'cosmic-dash', sel: 'a[href*="cosmic-dash"]', puzzleHas: 'a[href*="cosmic-dash"]' },
    { id: 'codebreak', sel: 'a[href*="codebreak"]', puzzleHas: 'a[href*="codebreak"]' },
    { id: 'minefield', sel: 'a[href*="sweepit"], a[href*="minefield"]', puzzleHas: 'a[href*="sweepit"], a[href*="minefield"]' },
    { id: 'brickit', sel: 'a[href*="brickit"]', puzzleHas: 'a[href*="brickit"]' },
    { id: 'floodit', sel: 'a[href*="floodit"]', puzzleHas: 'a[href*="floodit"]' },
    { id: 'galaxy-invaders', sel: 'a[href*="galaxy-invaders"]', puzzleHas: 'a[href*="galaxy-invaders"]' },
    { id: 'kids-zone', sel: 'a[href="/kids"]', puzzleHas: 'a[href="/kids"]' },
    { id: 'piano-safari', sel: 'a[href*="piano"]', puzzleHas: 'a[href*="piano"]' },
    { id: 'melody-bubbles', sel: 'a[href*="bubbles"]', puzzleHas: 'a[href*="bubbles"]' },
  ];

  const rules = gameRoutes
    .map(({ id, sel, puzzleHas }) => {
      const uri = icons[id];
      return `
  :is(${sel}) > div:first-child > span.material-symbols-outlined,
  .puzzle-card:has(${puzzleHas}) .w-12.h-12 > span.material-symbols-outlined {
    background-image: url("${uri}") !important;
  }`;
    })
    .join('\n');

  return `
  /* GAMEPAD Luminous 3D Studio SVG Game Icons (${gameRoutes.length} Games — Zero HTTP Requests) */
  .game-catalog-tile > div:first-child > span.material-symbols-outlined {
    font-size: 0 !important;
    line-height: 0 !important;
    color: transparent !important;
    width: 72px !important;
    height: 72px !important;
    display: inline-block !important;
    background-size: contain !important;
    background-position: center !important;
    background-repeat: no-repeat !important;
    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.42)) !important;
  }
  #dailies-carousel > a > div:first-child > span.material-symbols-outlined {
    font-size: 0 !important;
    line-height: 0 !important;
    color: transparent !important;
    width: 60px !important;
    height: 60px !important;
    display: inline-block !important;
    background-size: contain !important;
    background-position: center !important;
    background-repeat: no-repeat !important;
    filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.38)) !important;
  }
  .puzzle-card .w-12.h-12 > span.material-symbols-outlined {
    font-size: 0 !important;
    line-height: 0 !important;
    color: transparent !important;
    width: 42px !important;
    height: 42px !important;
    display: inline-block !important;
    background-size: contain !important;
    background-position: center !important;
    background-repeat: no-repeat !important;
    filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.36)) !important;
  }
  ${rules}`;
}

export function compileSkinCss(rawSkin: SkinConfig): string {
  const skin = normalizeSkinConfig(rawSkin);
  const emblemKit = buildEmblem3DSvgKit(
    skin,
    skin.boardFrameStyle !== 'none' && skin.boardFrameStyle !== 'varied'
      ? skin.boardFrameStyle
      : 'chamfered-sapphire'
  );
  const shadowAlpha = ((skin.shadowStrength / 100) * (skin.mode === 'light' ? 0.16 : 0.45)).toFixed(3);
  const shadowBlur = Math.round(8 + (skin.shadowStrength / 100) * 26);
  const shadowY = Math.round(2 + (skin.shadowStrength / 100) * 10);
  const upliftPx = skin.uplift2d;
  const activePressY = Math.max(1, upliftPx - 1);
  const goldText = readableTextOnHex(skin.gold);
  const accentText = readableTextOnHex(skin.accent);
  const trackingEm = `${(skin.headingTracking / 100).toFixed(2)}em`;

  const cardShadow = upliftPx > 0
    ? `0 ${upliftPx}px 0 ${skin.border}, 0 ${shadowY}px ${shadowBlur}px rgba(0, 0, 0, ${shadowAlpha})`
    : `0 ${shadowY}px ${shadowBlur}px rgba(0, 0, 0, ${shadowAlpha})`;
  const btnShadow = upliftPx > 0
    ? `0 ${upliftPx}px 0 ${skin.border}`
    : `0 2px 8px rgba(0, 0, 0, ${shadowAlpha})`;
  const dockBg = skin.mode === 'light' ? 'rgba(255, 255, 255, 0.92)' : hexToRgba(skin.surface, 0.9);
  const backdropCss = buildBackdropCss(skin);
  const cardBgCss = buildCardBackgroundRules(skin);
  const coverStyleCss = buildCoverStyleCss(skin);
  const cardMotifCss = buildGameCardMotifCss(skin, emblemKit);
  const gameIconPackCss = buildGameIconPackCss(skin);
  const inGame3DCss = buildInGame3DCellsCss(skin, emblemKit);
  const navCss = buildNavCss(skin, dockBg);

  const densityCss = skin.density === 'compact'
    ? `main .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 1rem !important; }`
    : skin.density === 'airy'
      ? `main .space-y-6 > :not([hidden]) ~ :not([hidden]) { margin-top: 2rem !important; }`
      : '';

  const lightModeTextOverrides = skin.mode === 'light'
    ? `
    /* Daylight Mode Smart Contrast Remapping */
    body,
    main,
    h1, h2, h3, h4,
    [class*="text-white"]:not([class*="from-"]):not([class*="bg-blue"]):not([class*="bg-cyan"]):not([class*="bg-emerald"]):not([class*="bg-rose"]):not([class*="bg-red"]):not([class*="bg-indigo"]):not([class*="bg-purple"]):not([class*="bg-amber"]):not(button),
    .text-slate-100,
    .text-slate-200,
    [class*="text-[#F1F4FF]"],
    [class*="text-[#F8FAFF]"],
    [class*="text-[#dde3ed]"] {
      color: var(--gp-text) !important;
    }

    [class*="bg-gradient-to-"] *,
    [style*="linear-gradient"] *,
    .bg-cyan-600, .bg-cyan-600 *,
    .bg-blue-600, .bg-blue-600 *,
    .bg-rose-600, .bg-rose-600 *,
    .bg-emerald-600, .bg-emerald-600 *,
    [class*="bg-[#4C8DFF]"], [class*="bg-[#4C8DFF]"] *,
    [class*="bg-[#1769F5]"], [class*="bg-[#1769F5]"] *,
    [class*="bg-[#E11D48]"], [class*="bg-[#E11D48]"] * {
      color: #FFFFFF !important;
    }

    .text-slate-300,
    .text-slate-400,
    [class*="text-[#B4BEE0]"],
    [class*="text-[#94a3b8]"] {
      color: var(--gp-muted) !important;
    }

    [class*="bg-white/5"],
    [class*="bg-white/10"],
    .bg-slate-800,
    .bg-slate-900,
    [class*="bg-slate-900/"],
    [class*="bg-[#1A2240]"],
    [class*="bg-[#12224F]"],
    [class*="bg-[#0E1A42]"] {
      background-color: var(--gp-surface-2) !important;
      border-color: var(--gp-border) !important;
      color: var(--gp-text) !important;
    }

    gamepad-header img[alt*="GAMEPAD"],
    .games-brand img {
      filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
    }
    `
    : `
    .text-slate-400,
    [class*="text-[#B4BEE0]"] {
      color: var(--gp-muted) !important;
    }
    `;

  const strictFocusCss = skin.strictFocus
    ? `
    :focus-visible {
      outline: 3px solid var(--gp-accent) !important;
      outline-offset: 3px !important;
      box-shadow: 0 0 0 6px color-mix(in srgb, var(--gp-accent) 25%, transparent) !important;
    }
    `
    : '';

  return `
/* GAMEPAD Brand Identity Skin: ${skin.name} (${skin.id}) */
:root {
  --gp-bg: ${skin.bg};
  --gp-surface: ${skin.surface};
  --gp-surface-2: ${skin.surface2};
  --gp-border: ${skin.border};
  --gp-text: ${skin.text};
  --gp-muted: ${skin.muted};
  --gp-accent: ${skin.accent};
  --gp-accent-lip: ${skin.accentLip};
  --gp-gold: ${skin.gold};
  --gp-gold-lip: ${skin.goldLip};
  --gp-card-grad-end: ${skin.cardGradEnd};
  --accent-cards: ${skin.accentCards};
  --accent-puzzles: ${skin.accentPuzzles};
  --accent-arcade: ${skin.accentArcade};
  --accent-words: ${skin.accentWords};
  --accent-kids: ${skin.accentKids};
  --accent-mint: ${skin.accentSuccess};
  --gp-font-display: '${skin.displayFont}', system-ui, sans-serif;
  --gp-font-body: '${skin.bodyFont}', system-ui, sans-serif;
  --gp-font-mono: '${skin.monoFont}', ui-monospace, monospace;
  --gp-heading-weight: ${skin.headingWeight};
  --gp-heading-tracking: ${trackingEm};
  --gp-radius-card: ${skin.radiusCard}px;
  --gp-radius-btn: ${skin.radiusButton}px;
  --gp-border-w: ${skin.borderWidth}px;
  --gp-uplift: ${upliftPx}px;
  --gp-min-touch: ${skin.minTouchPx}px;
  --bg-gamepad: ${skin.bg};
  --surface-gamepad: ${skin.surface};
  --surface-gamepad-2: ${skin.surface2};
  --text-gamepad: ${skin.text};
  --muted-gamepad: ${skin.muted};
  /* Uniform Variable Bridges for Standalone Arenas (Merge Rush, Circuit Run, Courtyard Craft) */
  --bg: ${skin.bg};
  --page: ${skin.bg};
  --panel: ${skin.surface};
  --panel-alt: ${skin.surface2};
  --felt: ${skin.surface};
  --felt-deep: ${darkenHex(skin.surface, 0.72)};
  --paper: ${skin.surface};
  --text: ${skin.text};
  --ink: ${skin.text};
  --muted: ${skin.muted};
  --ink-soft: ${skin.muted};
  --border: ${skin.border};
  --line: ${skin.border};
  --accent: ${skin.accent};
  --accent-hover: ${skin.accentLip};
  --gold: ${skin.gold};
  --focus: ${skin.gold};
  --wire-color: ${skin.gold};
  --wire-head: ${skin.gold};
  --radius: ${skin.radiusCard}px;
}

html {
  font-size: ${skin.fontScale}% !important;
}

html,
body,
body[class*="bg-[#050B2B]"],
body[class*="bg-[#0B1020]"] {
  background-color: var(--gp-bg) !important;
  ${backdropCss}
  color: var(--gp-text) !important;
  font-family: var(--gp-font-body) !important;
  transition: background-color 0.2s ease, color 0.2s ease;
}

/* Typography Hierarchy */
h1, h2, h3, h4,
.font-display,
[class*="font-['Space_Grotesk']"],
gamepad-header .font-bold,
gamepad-bottom-nav span:not(.material-symbols-outlined) {
  font-family: var(--gp-font-display) !important;
  letter-spacing: var(--gp-heading-tracking) !important;
}

h1, h2, h3 {
  font-weight: var(--gp-heading-weight) !important;
}

.font-mono,
code,
kbd {
  font-family: var(--gp-font-mono) !important;
}

/* Header Surfaces */
gamepad-header header,
header.games-header,
header.sticky {
  background: ${dockBg} !important;
  backdrop-filter: blur(${skin.headerBlur}px) !important;
  -webkit-backdrop-filter: blur(${skin.headerBlur}px) !important;
  border-bottom: var(--gp-border-w) solid var(--gp-border) !important;
  color: var(--gp-text) !important;
}

/* Card Surfaces */
[class*="bg-[#141B33]"],
[class*="bg-[#0B1742]"],
[class*="bg-[#0D1838]"],
[class*="bg-[#0E1A42]"],
[class*="bg-[#12224F]"],
[class*="bg-[#0F172A]"],
.card,
.game-card,
.puzzle-card,
.podium-card,
.rank-card,
.stat-card,
.duel-card,
.hero-card,
.hub-hero,
.zone-card,
.hud,
article.rounded-2xl,
div[class*="rounded-[20px]"],
section.rounded-2xl {
  ${cardBgCss}
  border-width: var(--gp-border-w) !important;
  border-color: var(--gp-border) !important;
  border-radius: var(--gp-radius-card) !important;
  box-shadow: ${cardShadow} !important;
}

/* Elevated Secondary Surfaces */
[class*="bg-[#1A2240]"],
[class*="bg-[#1E293B]"] {
  background-color: var(--gp-surface-2) !important;
  border-color: var(--gp-border) !important;
}

/* Category Accent Bindings */
[class~="text-[#FF5A5F]"] { color: var(--accent-cards) !important; }
[class~="bg-[#FF5A5F]"]:not(body):not(html) { background-color: var(--accent-cards) !important; }
[class~="text-[#A78BFA]"] { color: var(--accent-words) !important; }
[class~="text-[#FFA94D]"] { color: var(--accent-kids) !important; }
[class~="text-[#8DF0B0]"] { color: var(--accent-mint) !important; }

/* Cover Art, Varied 3D Card Motifs, Studio SVG Icons & In-Game 3D Cells */
${coverStyleCss}
${cardMotifCss}
${gameIconPackCss}
${inGame3DCss}

/* Interactive Buttons & Tactile 2D/3D Uplift */
main button:not([data-cell]):not(.tile):not(.key):not(.piano-key):not([data-luminous-stage="true"]):not(.daily-flip-chip),
main a[class*="px-"][class*="py-"],
main a[class*="rounded-full"][class*="h-12"],
main a[class*="rounded-2xl"][class*="h-13"] {
  border-radius: var(--gp-radius-btn) !important;
  font-family: var(--gp-font-display) !important;
  min-height: var(--gp-min-touch);
  box-shadow: ${btnShadow};
  transition: transform 0.08s ease, box-shadow 0.08s ease, filter 0.12s ease !important;
}

main button:not([data-cell]):not(.tile):not(.key):not(.piano-key):not([data-luminous-stage="true"]):not(.daily-flip-chip):active,
main a[class*="px-"][class*="py-"]:active,
main a[class*="rounded-full"][class*="h-12"]:active,
main a[class*="rounded-2xl"][class*="h-13"]:active {
  transform: translateY(${activePressY}px) !important;
  box-shadow: 0 1px 0 var(--gp-border) !important;
}

/* Gold / Reward Primary CTAs (exact class tokens via ~= — never match selection:bg-amber-400 on body or translucent bg-amber-500/20 badges) */
[class~="bg-[#FFC857]"]:not(body):not(html),
[class~="bg-[#FFB703]"]:not(body):not(html),
[class~="bg-amber-400"]:not(body):not(html),
[class~="bg-amber-500"]:not(body):not(html),
.animate-glow-gold:not(body):not(html) {
  background-color: var(--gp-gold) !important;
  color: ${goldText} !important;
  border-radius: var(--gp-radius-btn) !important;
  box-shadow: ${upliftPx > 0 ? `0 ${upliftPx}px 0 var(--gp-gold-lip), 0 8px 20px color-mix(in srgb, var(--gp-gold) 32%, transparent)` : `0 6px 18px color-mix(in srgb, var(--gp-gold) 30%, transparent)`} !important;
}

[class~="bg-[#FFC857]"]:not(body):not(html):active,
[class~="bg-[#FFB703]"]:not(body):not(html):active,
[class~="bg-amber-400"]:not(body):not(html):active,
[class~="bg-amber-500"]:not(body):not(html):active,
.animate-glow-gold:not(body):not(html):active {
  transform: translateY(${activePressY}px) !important;
  box-shadow: 0 1px 0 var(--gp-gold-lip) !important;
}

[class~="text-[#FFC857]"]:not([class~="bg-[#FFC857]"]),
.text-amber-400,
.text-amber-300 {
  color: var(--gp-gold) !important;
}

svg [stroke="#FFC857"] {
  stroke: var(--gp-gold) !important;
}

/* Primary Accent CTAs & Active Tabs (exact class tokens — never hijack hover:bg-[#4C8DFF]/15 outline buttons) */
[class~="bg-[#4C8DFF]"]:not(body):not(html),
[class~="bg-[#1769F5]"]:not(body):not(html),
.bg-cyan-600:not(body):not(html),
.bg-blue-600:not(body):not(html) {
  background-color: var(--gp-accent) !important;
  color: ${accentText} !important;
  box-shadow: ${upliftPx > 0 ? `0 ${upliftPx}px 0 var(--gp-accent-lip)` : 'none'} !important;
}

[class~="text-[#4C8DFF]"],
[class~="text-[#8FB4FF]"],
[class~="text-[#08BCEB]"] {
  color: var(--gp-accent) !important;
}

${densityCss}
${lightModeTextOverrides}
${navCss}
${strictFocusCss}
`.trim();
}

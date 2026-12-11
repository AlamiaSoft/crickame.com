/**
 * GAMEPAD.win Luminous 3D Design System — Art Direction Contracts & Palettes
 *
 * Canonical typed registry bridging each game's bespoke 3D Studio SVG icon
 * (`apps/web/src/assets/game-icons.ts`) with its outline-free Luminous gameplay
 * stage (`data-luminous-stage="true"`).
 */

import type { GameIconId } from '../../assets/game-icons';

export type LuminousFrameArchetype =
  | 'chamfered-sapphire'
  | 'luminous-soft-glass'
  | 'emerald-prism-tray'
  | 'recessed-cosmic-viewport'
  | 'emerald-felt-oval'
  | 'kids-soft-cloud';

export type LuminousMaterialRole =
  | 'recessed-well'
  | 'sapphire'
  | 'cyan'
  | 'gold'
  | 'emerald'
  | 'amethyst'
  | 'ruby';

export type LuminousRendererType = 'dom-grid' | 'canvas-2d' | 'card-table' | 'kids-play';

export type LuminousMigrationStatus = 'reference' | 'pilot' | 'contracted';

export interface LuminousMaterialSpec {
  role: LuminousMaterialRole;
  label: string;
  /** Three vertical gradient stops [topLight, midBody, bottomDepth] for Dark Mode */
  darkStops: readonly [string, string, string];
  /** Three vertical gradient stops [topLight, midBody, bottomDepth] for Daylight Paper Light Mode */
  lightStops: readonly [string, string, string];
  glowRgba: string;
  inkDark: string;
  inkLight: string;
}

export interface LuminousFrameSpec {
  archetype: LuminousFrameArchetype;
  label: string;
  bezelGradientDark: string;
  bezelGradientLight: string;
  innerSurfaceDark: string;
  innerSurfaceLight: string;
  radiusPx: number;
}

export interface GameArtDirectionContract {
  id: string;
  title: string;
  iconKey: GameIconId;
  route: string;
  domain: 'Daily Puzzle' | 'Arcade Action' | 'Card Table' | 'Kids Zone';
  renderer: LuminousRendererType;
  frameArchetype: LuminousFrameArchetype;
  status: LuminousMigrationStatus;
  /** Primary visual palette directly extracted from the official 3D SVG game icon */
  iconPalette: readonly [string, string, string, string];
  /** Signature gameplay materials mapped to the 4 canonical states */
  stateMaterials: {
    well: LuminousMaterialRole;
    idle: LuminousMaterialRole;
    active: LuminousMaterialRole;
    locked: LuminousMaterialRole;
  };
  signatureMotif: string;
  hudAccent: string;
  /** Icon-to-gameplay visual parity assertions verified in Labs and QA */
  parityChecks: readonly [string, string, string];
}

export const LUMINOUS_MATERIAL_PALETTES: Record<LuminousMaterialRole, LuminousMaterialSpec> = {
  'recessed-well': {
    role: 'recessed-well',
    label: 'Recessed Well',
    darkStops: ['#080E24', '#0B1330', '#101B40'],
    lightStops: ['#E4EAF5', '#EDF2FA', '#F4F7FC'],
    glowRgba: 'rgba(15, 23, 42, 0.25)',
    inkDark: '#9BB3DB',
    inkLight: '#475569',
  },
  sapphire: {
    role: 'sapphire',
    label: 'Sapphire Glass',
    darkStops: ['#1B2C5E', '#132046', '#0D1736'],
    lightStops: ['#FFFFFF', '#F3F7FE', '#E4ECF9'],
    glowRgba: 'rgba(56, 189, 248, 0.26)',
    inkDark: '#F8FAFF',
    inkLight: '#0F172A',
  },
  cyan: {
    role: 'cyan',
    label: 'Neon Cyan Beam',
    darkStops: ['#6CEBFF', '#08BCEB', '#1769F5'],
    lightStops: ['#38BDF8', '#0284C7', '#1D4ED8'],
    glowRgba: 'rgba(8, 188, 235, 0.42)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  gold: {
    role: 'gold',
    label: 'Molten Gold',
    darkStops: ['#FEF08A', '#FFC21C', '#D97706'],
    lightStops: ['#FDE047', '#F59E0B', '#B45309'],
    glowRgba: 'rgba(255, 194, 28, 0.44)',
    inkDark: '#1A1102',
    inkLight: '#1A1102',
  },
  emerald: {
    role: 'emerald',
    label: 'Emerald Lock',
    darkStops: ['#6EE7B7', '#10B981', '#047857'],
    lightStops: ['#34D399', '#059669', '#065F46'],
    glowRgba: 'rgba(16, 185, 129, 0.42)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  amethyst: {
    role: 'amethyst',
    label: 'Prism Amethyst',
    darkStops: ['#E879F9', '#A855F7', '#6D28D9'],
    lightStops: ['#C084FC', '#9333EA', '#6B21A8'],
    glowRgba: 'rgba(168, 85, 247, 0.42)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  ruby: {
    role: 'ruby',
    label: 'Arcade Ruby',
    darkStops: ['#FDA4AF', '#F43F5E', '#BE123C'],
    lightStops: ['#FB7185', '#E11D48', '#9F1239'],
    glowRgba: 'rgba(244, 63, 94, 0.42)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
};

export const LUMINOUS_FRAME_GRADIENTS: Record<LuminousFrameArchetype, LuminousFrameSpec> = {
  'chamfered-sapphire': {
    archetype: 'chamfered-sapphire',
    label: 'Chamfered Sapphire Bezel',
    bezelGradientDark: 'linear-gradient(145deg, rgba(56, 242, 255, 0.65) 0%, rgba(23, 105, 245, 0.45) 52%, rgba(255, 194, 28, 0.42) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(2, 132, 199, 0.55) 0%, rgba(29, 78, 216, 0.42) 55%, rgba(217, 119, 6, 0.4) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 0%, #16234E 0%, #0C132D 70%, #090F24 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFFFF 0%, #F2F6FC 100%)',
    radiusPx: 22,
  },
  'luminous-soft-glass': {
    archetype: 'luminous-soft-glass',
    label: 'Luminous Soft Glass',
    bezelGradientDark: 'linear-gradient(145deg, rgba(8, 188, 235, 0.55) 0%, rgba(168, 85, 247, 0.45) 55%, rgba(16, 185, 129, 0.45) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(2, 132, 199, 0.42) 0%, rgba(124, 58, 237, 0.34) 55%, rgba(5, 150, 105, 0.38) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 0%, #152147 0%, #0C132C 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFFFF 0%, #F5F7FA 100%)',
    radiusPx: 24,
  },
  'emerald-prism-tray': {
    archetype: 'emerald-prism-tray',
    label: 'Emerald Prism Tray',
    bezelGradientDark: 'linear-gradient(145deg, rgba(52, 211, 153, 0.62) 0%, rgba(8, 188, 235, 0.45) 50%, rgba(255, 194, 28, 0.45) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(5, 150, 105, 0.52) 0%, rgba(2, 132, 199, 0.38) 55%, rgba(217, 119, 6, 0.42) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 0%, #112A3A 0%, #091722 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFFFF 0%, #EEF7F4 100%)',
    radiusPx: 22,
  },
  'recessed-cosmic-viewport': {
    archetype: 'recessed-cosmic-viewport',
    label: 'Recessed Cosmic Viewport',
    bezelGradientDark: 'linear-gradient(145deg, rgba(56, 242, 255, 0.68) 0%, rgba(168, 85, 247, 0.52) 52%, rgba(244, 63, 94, 0.48) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(2, 132, 199, 0.6) 0%, rgba(124, 58, 237, 0.48) 52%, rgba(225, 29, 72, 0.45) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 25%, #0E1838 0%, #060A18 100%)',
    innerSurfaceLight: 'radial-gradient(circle at 50% 25%, #0F1A3B 0%, #070B1E 100%)',
    radiusPx: 18,
  },
  'emerald-felt-oval': {
    archetype: 'emerald-felt-oval',
    label: 'Emerald Felt Table',
    bezelGradientDark: 'linear-gradient(145deg, rgba(255, 194, 28, 0.62) 0%, rgba(16, 185, 129, 0.5) 55%, rgba(244, 63, 94, 0.42) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(217, 119, 6, 0.55) 0%, rgba(5, 150, 105, 0.48) 55%, rgba(225, 29, 72, 0.36) 100%)',
    innerSurfaceDark: 'radial-gradient(ellipse at 50% 42%, #134E4A 0%, #0B2E2C 68%, #071F1E 100%)',
    innerSurfaceLight: 'radial-gradient(ellipse at 50% 42%, #115E59 0%, #0D3B38 72%, #082725 100%)',
    radiusPx: 28,
  },
  'kids-soft-cloud': {
    archetype: 'kids-soft-cloud',
    label: 'Kids Soft Cloud Frame',
    bezelGradientDark: 'linear-gradient(145deg, rgba(56, 189, 248, 0.65) 0%, rgba(255, 194, 28, 0.65) 50%, rgba(244, 114, 182, 0.65) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(56, 189, 248, 0.72) 0%, rgba(251, 191, 36, 0.72) 50%, rgba(244, 114, 182, 0.72) 100%)',
    innerSurfaceDark: 'linear-gradient(180deg, #FFFBF2 0%, #F0F9FF 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFBF2 0%, #F0F9FF 100%)',
    radiusPx: 28,
  },
};

/**
 * Canonical Art Direction Contracts for GAMEPAD.win flagship games.
 * Used by Labs "Icon vs. Stage Audit" harness, Vitest contract checks,
 * and Pilot/Reference arena migrations.
 */
export const GAME_ART_CONTRACTS: ReadonlyArray<GameArtDirectionContract> = [
  {
    id: 'daily-flip',
    title: 'Daily Flip',
    iconKey: 'daily-flip',
    route: '/puzzles/daily-flip',
    domain: 'Daily Puzzle',
    renderer: 'dom-grid',
    frameArchetype: 'luminous-soft-glass',
    status: 'contracted',
    iconPalette: ['#08BCEB', '#1769F5', '#FFC21C', '#10B981'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'sapphire',
      active: 'cyan',
      locked: 'emerald',
    },
    signatureMotif: 'Faceted 3D sapphire card backs with luminous diamond gems and emerald match lock-in.',
    hudAccent: '#08BCEB',
    parityChecks: [
      '2px gradient glass bezel wraps the 4×4 stage with zero heavy dark outlines',
      'Card backs carry cobalt-cyan top specular sheen matching the Daily Flip 3D icon',
      'Matched pairs lock into emerald glass with unique per-star SVG rating gradients',
    ],
  },
  {
    id: 'gridlock',
    title: 'GridLock',
    iconKey: 'gridlock',
    route: '/puzzles/gridlock',
    domain: 'Daily Puzzle',
    renderer: 'dom-grid',
    frameArchetype: 'chamfered-sapphire',
    status: 'contracted',
    iconPalette: ['#08BCEB', '#1769F5', '#FFC21C', '#10B981'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'sapphire',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Chamfered sapphire matrix with luminous cyan path beams and molten-gold numbered checkpoints.',
    hudAccent: '#08BCEB',
    parityChecks: [
      'Chamfered sapphire 2px luminous bezel frames the interactive path matrix',
      'Visited path cells glow neon cyan-sapphire while checkpoints shine molten gold',
      'Daylight Paper Light mode swaps outer arena & wells cleanly without legacy flat dark tiles',
    ],
  },
  {
    id: 'brickit',
    title: 'BrickIt',
    iconKey: 'brickit',
    route: '/arcade/brickit',
    domain: 'Arcade Action',
    renderer: 'canvas-2d',
    frameArchetype: 'recessed-cosmic-viewport',
    status: 'contracted',
    iconPalette: ['#38F2FF', '#F43F5E', '#FFC21C', '#A855F7'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'ruby',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Outline-free sculpted neon bricks, luminous cyan paddle beam, and molten-gold plasma orb inside a cosmic viewport.',
    hudAccent: '#38F2FF',
    parityChecks: [
      'Canvas bricks, paddle beam, and plasma orb render via shared drawLuminous* primitives',
      'Unboxed DM Mono tabular telemetry replaces rounded pill clutter in the top bar',
      'Recessed dark cosmic viewport stays deep inside a 2px luminous rim in both Dark & Light modes',
    ],
  },
  {
    id: 'merge-rush',
    title: 'Merge Rush',
    iconKey: 'merge-rush',
    route: '/puzzles/merge-rush',
    domain: 'Daily Puzzle',
    renderer: 'dom-grid',
    frameArchetype: 'emerald-prism-tray',
    status: 'contracted',
    iconPalette: ['#10B981', '#08BCEB', '#FFC21C', '#F97316'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'emerald',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Emerald prism tray with progressive jewel-tier cubes escalating from teal to solar gold.',
    hudAccent: '#10B981',
    parityChecks: [
      'Emerald prism tray bezel matches the Merge Rush 3D tile stack icon',
      'Tier progression shifts smoothly across emerald, cyan, amethyst, and gold stops',
      'Zero thick dark cartoon strokes on numbered merge tiles',
    ],
  },
  {
    id: 'circuit-run',
    title: 'Circuit Run',
    iconKey: 'circuit-run',
    route: '/puzzles/circuit-run',
    domain: 'Daily Puzzle',
    renderer: 'dom-grid',
    frameArchetype: 'chamfered-sapphire',
    status: 'contracted',
    iconPalette: ['#38BDF8', '#08BCEB', '#FF8A4C', '#FFC21C'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'sapphire',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Precision sapphire circuit board with energized cyan conduits and solar-amber power nodes.',
    hudAccent: '#38BDF8',
    parityChecks: [
      'Circuit conduits emit capped neon bloom matching the Circuit Run 3D icon',
      'Power junctions use sculpted gold nodes without flat 1px gray boxes',
      'Tabular DM Mono move counters stay aligned across desktop and 390px viewports',
    ],
  },
  {
    id: 'cosmic-dash',
    title: 'Cosmic Dash',
    iconKey: 'cosmic-dash',
    route: '/cosmic-dash',
    domain: 'Arcade Action',
    renderer: 'canvas-2d',
    frameArchetype: 'recessed-cosmic-viewport',
    status: 'contracted',
    iconPalette: ['#08BCEB', '#A855F7', '#F43F5E', '#FFC21C'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'amethyst',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Deep starfield tunnel with cyan thruster trails, amethyst gates, and gold plasma pickups.',
    hudAccent: '#08BCEB',
    parityChecks: [
      'Viewport canvas stays recessed cosmic dark with 2px luminous rim',
      'Player craft and collectible orbs use radial specular highlights without hard outlines',
      '60fps draw loop caps glow shadowBlur <= 14 for mobile GPU headroom',
    ],
  },
  {
    id: 'bhaabi',
    title: 'Bhaabi',
    iconKey: 'bhaabi',
    route: '/cards',
    domain: 'Card Table',
    renderer: 'card-table',
    frameArchetype: 'emerald-felt-oval',
    status: 'contracted',
    iconPalette: ['#10B981', '#FFC21C', '#F43F5E', '#F8FAFF'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'emerald',
      active: 'gold',
      locked: 'ruby',
    },
    signatureMotif: 'Illuminated emerald felt oval with warm gold dealer rim and crisp sculpted playing cards.',
    hudAccent: '#FFC21C',
    parityChecks: [
      'Emerald felt arena pairs with warm gold rim from the Bhaabi 3D icon',
      'Card faces preserve crisp suit contrast (ruby crimson / deep obsidian) on ivory stock',
      'Turn indicators use clean gold rim glow without noisy badge stacks',
    ],
  },
  {
    id: 'kids-zone',
    title: 'Kids Zone',
    iconKey: 'kids-zone',
    route: '/kids',
    domain: 'Kids Zone',
    renderer: 'kids-play',
    frameArchetype: 'kids-soft-cloud',
    status: 'contracted',
    iconPalette: ['#38BDF8', '#FFC21C', '#F472B6', '#34D399'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'cyan',
      active: 'gold',
      locked: 'emerald',
    },
    signatureMotif: 'Warm cloud-soft daylight playground with bouncy candy-glass tiles and 56px+ touch targets.',
    hudAccent: '#38BDF8',
    parityChecks: [
      'Always-bright warm daylight surface isolated from dark obsidian arcade skins',
      'Oversized soft rounded candy tiles with generous 56px+ hit areas',
      'Zero dark horror/neon harshness; gentle celebratory sparkle physics',
    ],
  },
];

export function getGameArtContract(gameId: string): GameArtDirectionContract | undefined {
  return GAME_ART_CONTRACTS.find((c) => c.id === gameId);
}

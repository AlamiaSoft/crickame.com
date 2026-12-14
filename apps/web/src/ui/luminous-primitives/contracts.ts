/**
 * GAMEPAD.win Luminous 3D Design System — Art Direction & Choreography Contracts
 *
 * Canonical typed registry bridging each game's bespoke 3D Studio SVG icon
 * (`src/assets/game-icons.ts`) with its sculpted 2.5D Luminous gameplay
 * stage (`data-luminous-stage="true"`) and motion feedback choreography.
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

export interface GameChoreographyContract {
  onMove: string;
  onCheckpointOrMatch: string;
  onInvalid: string;
  onWin: string;
  onLose: string;
}

export interface LuminousMaterialSpec {
  role: LuminousMaterialRole;
  label: string;
  /** Three vertical gradient stops [topLight, midBody, bottomDepth] for Dark Mode */
  darkStops: readonly [string, string, string];
  /** Three vertical gradient stops [topLight, midBody, bottomDepth] for Daylight Paper Light Mode */
  lightStops: readonly [string, string, string];
  /** Extruded 2.5D lower pedestal lip color (Dark Mode / Light Mode) */
  lipDark: string;
  lipLight: string;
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
  /** Mandatory animated feedback & celebration cues bridging icon energy to live play */
  choreography: GameChoreographyContract;
  /** Icon-to-gameplay visual & kinetic parity assertions verified in Labs and QA */
  parityChecks: readonly [string, string, string];
}

export interface LuminousParityGate {
  id: number;
  category: 'Visual & Icon' | 'Theme & Layout' | 'Tech & A11y' | 'Motion & Juice';
  label: string;
  detail: string;
}

export const LUMINOUS_PARITY_GATES: ReadonlyArray<LuminousParityGate> = [
  { id: 1, category: 'Visual & Icon', label: 'Art & Choreography Contract', detail: 'Declared in contracts.ts with all 5 motion cues' },
  { id: 2, category: 'Visual & Icon', label: 'Zero Thick Black Outlines', detail: 'Edges sculpted via 1px translucent specular rims' },
  { id: 3, category: 'Visual & Icon', label: 'Sculpted 2.5D Depth & Bezel', detail: '2px luminous gradient frame + extruded tile bevel lips' },
  { id: 4, category: 'Visual & Icon', label: 'Official 3D Icon Mounted', detail: 'getGameIconSvg() paired beside live title lockup' },
  { id: 5, category: 'Visual & Icon', label: 'Four-State Non-Hue Clarity', detail: 'Well, Idle, Active, Locked & Alert read by form + icon + text' },
  { id: 6, category: 'Theme & Layout', label: 'Dual-Theme Parity', detail: 'Cosmic Sapphire Dark & Daylight Paper Light AA contrast' },
  { id: 7, category: 'Theme & Layout', label: 'Above-the-Fold & 44px Targets', detail: 'Zero overflow from 360px mobile to 1440px desktop' },
  { id: 8, category: 'Theme & Layout', label: 'Zero-Pill & Tabular Numerals', detail: 'Unboxed DM Mono metadata with · separators & segmented controls' },
  { id: 9, category: 'Tech & A11y', label: 'SVG & Canvas Hygiene', detail: 'Unique gradient IDs, clamped stars, DPR <= 2' },
  { id: 10, category: 'Tech & A11y', label: 'Keyboard, ARIA & Reduced Motion', detail: 'Arrow/WASD/Undo/Hint/Reset + reduced-motion compliance' },
  { id: 11, category: 'Tech & A11y', label: 'Centralized Audio & FX', detail: 'Synthesized step/checkpoint/error/win chimes + Canvas FX' },
  { id: 12, category: 'Tech & A11y', label: 'Clean Lint & Production Build', detail: 'Zero TypeScript or bundler errors' },
  { id: 13, category: 'Motion & Juice', label: 'Live Travel, Ignition & Recoil', detail: 'Step pop, glowing beam conduit, star flares & 220ms recoil' },
  { id: 14, category: 'Motion & Juice', label: 'Win & Loss Celebration Parity', detail: 'Staggered crystal wave, kinetic ribbon, star burst & calm dead-end cue' },
];

export const LUMINOUS_MATERIAL_PALETTES: Record<LuminousMaterialRole, LuminousMaterialSpec> = {
  'recessed-well': {
    role: 'recessed-well',
    label: 'Recessed Well',
    darkStops: ['#080E24', '#0B1330', '#101B40'],
    lightStops: ['#DDE5F3', '#E9EFF9', '#F4F7FC'],
    lipDark: '#050816',
    lipLight: '#CBD5E1',
    glowRgba: 'rgba(15, 23, 42, 0.25)',
    inkDark: '#9BB3DB',
    inkLight: '#475569',
  },
  sapphire: {
    role: 'sapphire',
    label: 'Sapphire Glass',
    darkStops: ['#284086', '#172759', '#0E193C'],
    lightStops: ['#FFFFFF', '#EEF4FD', '#D9E5F7'],
    lipDark: '#09102A',
    lipLight: '#B6C8E4',
    glowRgba: 'rgba(56, 189, 248, 0.26)',
    inkDark: '#F8FAFF',
    inkLight: '#0F172A',
  },
  cyan: {
    role: 'cyan',
    label: 'Neon Cyan Beam',
    darkStops: ['#88F4FF', '#08BCEB', '#1769F5'],
    lightStops: ['#56D8FF', '#0284C7', '#1D4ED8'],
    lipDark: '#0E3A9A',
    lipLight: '#1E3A8A',
    glowRgba: 'rgba(8, 188, 235, 0.44)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  gold: {
    role: 'gold',
    label: 'Molten Gold',
    darkStops: ['#FFF7B2', '#FFC21C', '#D97706'],
    lightStops: ['#FEF08A', '#F59E0B', '#B45309'],
    lipDark: '#92400E',
    lipLight: '#92400E',
    glowRgba: 'rgba(255, 194, 28, 0.46)',
    inkDark: '#1A1102',
    inkLight: '#1A1102',
  },
  emerald: {
    role: 'emerald',
    label: 'Emerald Lock',
    darkStops: ['#86EFAC', '#10B981', '#047857'],
    lightStops: ['#34D399', '#059669', '#065F46'],
    lipDark: '#064E3B',
    lipLight: '#064E3B',
    glowRgba: 'rgba(16, 185, 129, 0.44)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  amethyst: {
    role: 'amethyst',
    label: 'Prism Amethyst',
    darkStops: ['#F0ABFC', '#A855F7', '#6D28D9'],
    lightStops: ['#D8B4FE', '#9333EA', '#6B21A8'],
    lipDark: '#4C1D95',
    lipLight: '#581C87',
    glowRgba: 'rgba(168, 85, 247, 0.44)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
  ruby: {
    role: 'ruby',
    label: 'Arcade Ruby',
    darkStops: ['#FDA4AF', '#F43F5E', '#BE123C'],
    lightStops: ['#FB7185', '#E11D48', '#9F1239'],
    lipDark: '#881337',
    lipLight: '#881337',
    glowRgba: 'rgba(244, 63, 94, 0.44)',
    inkDark: '#FFFFFF',
    inkLight: '#FFFFFF',
  },
};

export const LUMINOUS_FRAME_GRADIENTS: Record<LuminousFrameArchetype, LuminousFrameSpec> = {
  'chamfered-sapphire': {
    archetype: 'chamfered-sapphire',
    label: 'Chamfered Sapphire Bezel',
    bezelGradientDark: 'linear-gradient(135deg, rgba(56, 242, 255, 0.78) 0%, rgba(23, 105, 245, 0.56) 44%, rgba(168, 85, 247, 0.54) 76%, rgba(255, 194, 28, 0.58) 100%)',
    bezelGradientLight: 'linear-gradient(135deg, rgba(2, 132, 199, 0.65) 0%, rgba(29, 78, 216, 0.52) 48%, rgba(124, 58, 237, 0.46) 78%, rgba(217, 119, 6, 0.52) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 0%, #172756 0%, #0D1533 70%, #080E23 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFFFF 0%, #F0F5FC 100%)',
    radiusPx: 22,
  },
  'luminous-soft-glass': {
    archetype: 'luminous-soft-glass',
    label: 'Luminous Soft Glass',
    bezelGradientDark: 'linear-gradient(145deg, rgba(8, 188, 235, 0.58) 0%, rgba(168, 85, 247, 0.48) 55%, rgba(16, 185, 129, 0.48) 100%)',
    bezelGradientLight: 'linear-gradient(145deg, rgba(2, 132, 199, 0.44) 0%, rgba(124, 58, 237, 0.36) 55%, rgba(5, 150, 105, 0.4) 100%)',
    innerSurfaceDark: 'radial-gradient(circle at 50% 0%, #152147 0%, #0C132C 100%)',
    innerSurfaceLight: 'linear-gradient(180deg, #FFFFFF 0%, #F5F7FA 100%)',
    radiusPx: 24,
  },
  'emerald-prism-tray': {
    archetype: 'emerald-prism-tray',
    label: 'Emerald Prism Tray',
    bezelGradientDark: 'linear-gradient(145deg, rgba(52, 211, 153, 0.64) 0%, rgba(8, 188, 235, 0.48) 50%, rgba(255, 194, 28, 0.48) 100%)',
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
 * Canonical Art Direction & Choreography Contracts for GAMEPAD.win flagship games.
 * Used by Labs "Icon vs. Stage Audit" harness, live prototypes, and QA verification.
 */
export const GAME_ART_CONTRACTS: ReadonlyArray<GameArtDirectionContract> = [
  {
    id: 'gridlock',
    title: 'GridLock',
    iconKey: 'gridlock',
    route: '/puzzles/gridlock',
    domain: 'Daily Puzzle',
    renderer: 'dom-grid',
    frameArchetype: 'chamfered-sapphire',
    status: 'pilot',
    iconPalette: ['#22F2FF', '#1769F5', '#FFC21C', '#A855F7'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'sapphire',
      active: 'cyan',
      locked: 'gold',
    },
    signatureMotif: 'Extruded 2.5D sapphire matrix, hovering cyan lock-in beam head, 3-pass glowing energy conduits, and molten-gold checkpoints.',
    hudAccent: '#08BCEB',
    choreography: {
      onMove: '160ms 2.5D spring lock-in pop + continuous 3-pass glowing SVG cyan conduit extending between cell centers + volumetric head beam.',
      onCheckpointOrMatch: 'Molten-gold ignition pulse + Canvas 4-point star-flare burst + emerald crystal shimmer lock when sequenced.',
      onInvalid: '220ms horizontal recoil shake + rose-crimson rim flash + concise non-hue reason banner ("Wall blocked", "Visit checkpoint N first").',
      onWin: 'Staggered diagonal emerald-gold crystal resonance cascade + sweeping cyan-violet-gold kinetic ribbon + <60 star-flare burst + 3-star Luminous card.',
      onLose: 'Calm amber-rose stall pulse on trapped head tile + soft board dim + immediate Undo / Reset affordances.',
    },
    parityChecks: [
      'Chamfered sapphire 2px luminous bezel with subtle cyan blueprint lines frames extruded 2.5D tiles',
      'Continuous 3-pass cyan energy conduit and hovering lock-in beam echo the GridLock 3D icon in motion',
      'Checkpoints ignite with 4-point star flares and full victory/dead-end feedback works across Dark, Daylight Paper, and Reduced Motion',
    ],
  },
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
      active: 'gold',
      locked: 'emerald',
    },
    signatureMotif: 'Faceted 2.5D sapphire card backs flipping in 3D into molten-gold faces with emerald match lock-in.',
    hudAccent: '#08BCEB',
    choreography: {
      onMove: '320ms perspective rotateY(180deg) flip with extruded card edge and mid-flip diagonal specular glare sweep.',
      onCheckpointOrMatch: 'Dual-card ignition pop + emerald crystal shimmer sweep + 4-point cyan/gold star-flare burst.',
      onInvalid: '420ms inspect pause followed by 220ms rose-rim recoil shake before flipping back to sapphire foil.',
      onWin: 'Staggered emerald-gold card shimmer cascade + kinetic energy ribbon + 3-star Luminous result card.',
      onLose: 'Calm move-cap notice with soft dim and instant Retry CTA.',
    },
    parityChecks: [
      '2px gradient glass bezel wraps the 4×4 stage with zero heavy dark outlines',
      '3D card flips mirror the Daily Flip icon mid-flip sapphire-to-gold reveal with specular glare',
      'Matched pairs lock into emerald crystal with star flares and unique per-star SVG rating gradients',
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
    choreography: {
      onMove: 'Smooth 60fps paddle beam glide with subtle velocity tilt and plasma orb comet trail.',
      onCheckpointOrMatch: 'Armored brick specular fracture flash + 4-point shatter sparks on break.',
      onInvalid: 'Soft viewport edge thump + rose rim pulse on missed ball.',
      onWin: 'Stage clear golden ribbon sweep + star-flare burst + glass result overlay.',
      onLose: 'Calm viewport dim + glass Game-Over scorecard with 1-tap Play Again.',
    },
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
    signatureMotif: 'Emerald prism tray with progressive 2.5D jewel-tier cubes escalating from teal to solar gold.',
    hudAccent: '#10B981',
    choreography: {
      onMove: '150ms smooth slide glide along recessed emerald wells.',
      onCheckpointOrMatch: 'Fusion pop (scale 1.12) + specular flash + 4-point merge spark burst.',
      onInvalid: '180ms subtle tray bump when no tiles can shift in chosen direction.',
      onWin: 'Target molten-gold tile supernova bloom + diagonal shimmer wave + 3-star result card.',
      onLose: 'Board lock gentle amber pulse with clear Undo / New Run actions.',
    },
    parityChecks: [
      'Emerald prism tray bezel matches the Merge Rush 3D tile stack icon',
      'Tier progression shifts smoothly across emerald, cyan, amethyst, and gold stops with 2.5D lips',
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
    choreography: {
      onMove: 'Energized 3-pass cyan conduit illuminates sequentially along traced cells.',
      onCheckpointOrMatch: 'Solar-amber node ignites with gold ring ripple and star spark.',
      onInvalid: '220ms insulated-wall recoil + rose highlight + non-hue alert cue.',
      onWin: 'Sequential pulse wave from node 1 to final terminal + emerald circuit lock.',
      onLose: 'Calm open-circuit dim + immediate Step Back / Reset controls.',
    },
    parityChecks: [
      'Circuit conduits emit capped neon bloom matching the Circuit Run 3D icon',
      'Power junctions use sculpted 2.5D gold nodes without flat 1px gray boxes',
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
    choreography: {
      onMove: 'Responsive craft banking + glowing cyan thruster ribbon.',
      onCheckpointOrMatch: 'Gate clear harmonic chime + golden orb absorption flare.',
      onInvalid: 'Shield graze rose flash + brief micro screen-shake (reduced-motion safe).',
      onWin: 'Sector warp ribbon sweep + celebratory star-flare burst.',
      onLose: 'Clean craft dissolve + glass Game-Over overlay with instant retry.',
    },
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
    choreography: {
      onMove: 'Legal cards lift 14px with gold glow; played card arcs smoothly onto center felt.',
      onCheckpointOrMatch: 'Trick sweep slides winning cards smoothly toward trick leader (350ms).',
      onInvalid: 'Illegal suit tap shakes gently with concise inline cue ("Follow ♥").',
      onWin: 'Gold dealer rim flare + star-flare burst + clean round summary.',
      onLose: 'Clear Thulla / round-end highlight + instant Next Hand button.',
    },
    parityChecks: [
      'Emerald felt arena pairs with warm gold rim from the Bhaabi 3D icon',
      'Card faces preserve crisp suit contrast (ruby crimson / deep obsidian) on ivory stock',
      'Turn indicators use clean gold rim glow paired with explicit text (never hue alone)',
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
    signatureMotif: 'Warm cloud-soft daylight playground with bouncy 2.5D candy-glass tiles and 56px+ touch targets.',
    hudAccent: '#38BDF8',
    choreography: {
      onMove: 'Bouncy tactile cushion press + cheerful marimba note.',
      onCheckpointOrMatch: 'Friendly star-flare sparkle + encouraging icon sticker pop.',
      onInvalid: 'Gentle wobble + calm encouraging prompt ("Try another!")—never harsh buzzers.',
      onWin: 'Warm rainbow-gold star shower + celebratory sticker award.',
      onLose: 'No punishing lose states; gentle guided hint keeps play joyful.',
    },
    parityChecks: [
      'Always-bright warm daylight surface isolated from dark obsidian arcade skins',
      'Oversized soft rounded 2.5D candy tiles with generous 56px+ hit areas',
      'Zero dark horror/neon harshness; gentle celebratory sparkle physics',
    ],
  },
  {
    id: 'hellfire-rider',
    title: 'Hellfire Rider',
    iconKey: 'hellfire-rider',
    route: '/arcade/hellfire-rider',
    domain: 'Arcade Action',
    renderer: 'canvas-2d',
    frameArchetype: 'recessed-cosmic-viewport',
    status: 'pilot',
    iconPalette: ['#FDE047', '#F97316', '#DC2626', '#38F2FF'],
    stateMaterials: {
      well: 'recessed-well',
      idle: 'ruby',
      active: 'gold',
      locked: 'cyan',
    },
    signatureMotif: 'Blazing raked chopper with twin molten fire tire trails, physics hellfire chain whip, flaming stunt rings, and skyscraper wall-ride ascents.',
    hudAccent: '#F97316',
    choreography: {
      onMove: '60fps raked chopper suspension bounce, dual additive fire tire trails, wind-whipped skull flame mane, and mid-air 360° backflip arcs.',
      onCheckpointOrMatch: 'Flaming stunt ring clear + molten chain smash burst + 4-point gold/orange star flares + escalating combo multiplier.',
      onInvalid: 'Shield graze micro-shake + ember scatter + clear non-hue warning callout on hard landing or barricade clip.',
      onWin: 'Penance Overdrive crimson-gold slow-mo gaze lock detonating all threats + blue-flame turbo surge + animated 3-star run scorecard.',
      onLose: 'Dramatic ember scatter + calm glass Run Summary overlay with distance, flips, chain smashes, and 1-tap Ride Again.',
    },
    parityChecks: [
      'Recessed midnight-indigo highway & skyscraper glass viewport framed by a 2px hellfire-cyan luminous rim',
      'Iconic blazing skull chopper, twin molten tire trails, and articulated hellfire chain whip echo the 3D icon',
      'Unboxed DM Mono tabular telemetry, <= 15% floating HUD, and full keyboard + mobile thumb parity',
    ],
  },
];

export function getGameArtContract(gameId: string): GameArtDirectionContract | undefined {
  return GAME_ART_CONTRACTS.find((c) => c.id === gameId);
}

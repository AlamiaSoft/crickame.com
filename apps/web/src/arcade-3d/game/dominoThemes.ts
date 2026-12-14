import { DominoPiece, DominoThemeId, PixelArtId } from './dominoTypes';

export interface DominoTilePalette {
  top: string;
  face: string;
  side: string;
  glow: string;
  ripple: string;
}

export interface DominoThemeDef {
  id: DominoThemeId;
  name: string;
  unlockStars: number;
  swatch: string;
  backdrop: string;
  frameFill: string;
  frameStroke: string;
  surfaceInner: string;
  surfaceOuter: string;
  surfaceRim: string;
  dotColor: string;
  tiles: Record<DominoPiece['color'], DominoTilePalette>;
}

export const DOMINO_THEMES: DominoThemeDef[] = [
  {
    id: 'WALNUT',
    name: 'Warm Walnut',
    unlockStars: 0,
    swatch: '#F59E0B',
    backdrop: '#0A0C12',
    frameFill: '#2B1D14',
    frameStroke: '#6D482F',
    surfaceInner: '#1C2436',
    surfaceOuter: '#0F131E',
    surfaceRim: 'rgba(251, 191, 36, 0.22)',
    dotColor: 'rgba(148, 163, 184, 0.12)',
    tiles: {
      AMBER: {
        top: '#FEF3C7',
        face: '#F59E0B',
        side: '#B45309',
        glow: 'rgba(245, 158, 11, 0.55)',
        ripple: '#FBBF24',
      },
      TEAL: {
        top: '#CCFBF1',
        face: '#14B8A6',
        side: '#0F766E',
        glow: 'rgba(20, 184, 166, 0.55)',
        ripple: '#2DD4BF',
      },
      GOLD: {
        top: '#FEF9C3',
        face: '#FACC15',
        side: '#CA8A04',
        glow: 'rgba(250, 204, 21, 0.7)',
        ripple: '#FDE047',
      },
      ROSE: {
        top: '#FFE4E6',
        face: '#F43F5E',
        side: '#BE123C',
        glow: 'rgba(244, 63, 94, 0.55)',
        ripple: '#FB7185',
      },
    },
  },
  {
    id: 'ICE',
    name: 'Frosted Ice',
    unlockStars: 0,
    swatch: '#38BDF8',
    backdrop: '#070E18',
    frameFill: '#1B2B40',
    frameStroke: '#60A5FA',
    surfaceInner: '#12243B',
    surfaceOuter: '#0A1424',
    surfaceRim: 'rgba(125, 211, 252, 0.28)',
    dotColor: 'rgba(186, 230, 253, 0.14)',
    tiles: {
      AMBER: {
        top: '#E0F2FE',
        face: '#38BDF8',
        side: '#0284C7',
        glow: 'rgba(56, 189, 248, 0.6)',
        ripple: '#7DD3FC',
      },
      TEAL: {
        top: '#D1FAE5',
        face: '#34D399',
        side: '#059669',
        glow: 'rgba(52, 211, 153, 0.55)',
        ripple: '#6EE7B7',
      },
      GOLD: {
        top: '#FEFCE8',
        face: '#FDE047',
        side: '#CA8A04',
        glow: 'rgba(253, 224, 71, 0.72)',
        ripple: '#FEF08A',
      },
      ROSE: {
        top: '#EDE9FE',
        face: '#A78BFA',
        side: '#6D28D9',
        glow: 'rgba(167, 139, 250, 0.6)',
        ripple: '#C4B5FD',
      },
    },
  },
  {
    id: 'NEON',
    name: 'Neon Cyber',
    unlockStars: 6,
    swatch: '#EC4899',
    backdrop: '#05050B',
    frameFill: '#141122',
    frameStroke: '#EC4899',
    surfaceInner: '#131326',
    surfaceOuter: '#080812',
    surfaceRim: 'rgba(34, 211, 238, 0.3)',
    dotColor: 'rgba(236, 72, 153, 0.15)',
    tiles: {
      AMBER: {
        top: '#CFFAFE',
        face: '#06B6D4',
        side: '#0E7490',
        glow: 'rgba(6, 182, 212, 0.75)',
        ripple: '#22D3EE',
      },
      TEAL: {
        top: '#ECFCCB',
        face: '#84CC16',
        side: '#4D7C0F',
        glow: 'rgba(132, 204, 22, 0.7)',
        ripple: '#A3E635',
      },
      GOLD: {
        top: '#FEF9C3',
        face: '#FACC15',
        side: '#A16207',
        glow: 'rgba(250, 204, 21, 0.8)',
        ripple: '#FDE047',
      },
      ROSE: {
        top: '#FCE7F3',
        face: '#EC4899',
        side: '#9D174D',
        glow: 'rgba(236, 72, 153, 0.75)',
        ripple: '#F472B6',
      },
    },
  },
  {
    id: 'SAKURA',
    name: 'Sakura Ceramic',
    unlockStars: 12,
    swatch: '#FB7185',
    backdrop: '#120A10',
    frameFill: '#3D1F2D',
    frameStroke: '#F472B6',
    surfaceInner: '#271726',
    surfaceOuter: '#160D17',
    surfaceRim: 'rgba(251, 113, 133, 0.25)',
    dotColor: 'rgba(253, 164, 175, 0.14)',
    tiles: {
      AMBER: {
        top: '#FFF1F2',
        face: '#FB7185',
        side: '#BE123C',
        glow: 'rgba(251, 113, 133, 0.6)',
        ripple: '#FDA4AF',
      },
      TEAL: {
        top: '#ECFDF5',
        face: '#34D399',
        side: '#047857',
        glow: 'rgba(52, 211, 153, 0.55)',
        ripple: '#6EE7B7',
      },
      GOLD: {
        top: '#FEF3C7',
        face: '#FBBF24',
        side: '#B45309',
        glow: 'rgba(251, 191, 36, 0.7)',
        ripple: '#FDE68A',
      },
      ROSE: {
        top: '#FDF4FF',
        face: '#E879F9',
        side: '#A21CAF',
        glow: 'rgba(232, 121, 249, 0.6)',
        ripple: '#F0ABFC',
      },
    },
  },
  {
    id: 'CANDY',
    name: 'Candy Pastel',
    unlockStars: 18,
    swatch: '#C084FC',
    backdrop: '#0E0B1A',
    frameFill: '#332854',
    frameStroke: '#C084FC',
    surfaceInner: '#211B38',
    surfaceOuter: '#141026',
    surfaceRim: 'rgba(249, 168, 212, 0.28)',
    dotColor: 'rgba(216, 180, 254, 0.14)',
    tiles: {
      AMBER: {
        top: '#FFEDD5',
        face: '#FB923C',
        side: '#C2410C',
        glow: 'rgba(251, 146, 60, 0.6)',
        ripple: '#FDBA74',
      },
      TEAL: {
        top: '#CCFBF1',
        face: '#2DD4BF',
        side: '#0F766E',
        glow: 'rgba(45, 212, 191, 0.6)',
        ripple: '#5EEAD4',
      },
      GOLD: {
        top: '#FEF9C3',
        face: '#FDE047',
        side: '#CA8A04',
        glow: 'rgba(253, 224, 71, 0.72)',
        ripple: '#FEF08A',
      },
      ROSE: {
        top: '#F3E8FF',
        face: '#C084FC',
        side: '#7E22CE',
        glow: 'rgba(192, 132, 252, 0.65)',
        ripple: '#D8B4FE',
      },
    },
  },
];

export function getDominoTheme(id: DominoThemeId): DominoThemeDef {
  return DOMINO_THEMES.find((t) => t.id === id) ?? DOMINO_THEMES[0];
}

// ============================================================================
// PIXEL-ART MOSAIC REVEAL PATTERNS (9x9 compact grids rendered softly beneath
// the tabletop and blooming into luminous mosaic art as dominoes topple!)
// Legend: '.' = empty, '1' = primary, '2' = secondary, '3' = highlight
// ============================================================================

export interface PixelArtDef {
  id: PixelArtId;
  label: string;
  colors: { '1': string; '2': string; '3': string };
  grid: string[];
}

export const PIXEL_ART_LIBRARY: Record<PixelArtId, PixelArtDef> = {
  HEART: {
    id: 'HEART',
    label: 'Luminous Heart',
    colors: { '1': '#F43F5E', '2': '#FB7185', '3': '#FEF08A' },
    grid: [
      '.11...11.',
      '1221.1221',
      '123212221',
      '122222221',
      '.1222221.',
      '..12221..',
      '...121...',
      '....1....',
    ],
  },
  BOLT: {
    id: 'BOLT',
    label: 'Golden Lightning',
    colors: { '1': '#F59E0B', '2': '#FACC15', '3': '#FEF9C3' },
    grid: [
      '....111..',
      '...1231..',
      '..1231...',
      '.1222211.',
      '.1112321.',
      '...1231..',
      '..1221...',
      '.111.....',
    ],
  },
  NOTE: {
    id: 'NOTE',
    label: 'Harmony Note',
    colors: { '1': '#14B8A6', '2': '#2DD4BF', '3': '#FEF08A' },
    grid: [
      '....11111',
      '....12221',
      '....1...1',
      '....1...1',
      '..111..11',
      '.1231.123',
      '.1221.122',
      '..11...11',
    ],
  },
  STAR: {
    id: 'STAR',
    label: 'Acoustic Star',
    colors: { '1': '#F59E0B', '2': '#FDE047', '3': '#FFFFFF' },
    grid: [
      '....1....',
      '...121...',
      '111232111',
      '.1233321.',
      '..12321..',
      '.1221221.',
      '121...121',
      '11.....11',
    ],
  },
  DIAMOND: {
    id: 'DIAMOND',
    label: 'Prism Gem',
    colors: { '1': '#06B6D4', '2': '#67E8F9', '3': '#FEF9C3' },
    grid: [
      '..11111..',
      '.1233221.',
      '123222221',
      '122232221',
      '.1222221.',
      '..12221..',
      '...121...',
      '....1....',
    ],
  },
  MOON: {
    id: 'MOON',
    label: 'Crescent Nocturne',
    colors: { '1': '#818CF8', '2': '#FDE047', '3': '#FEF9C3' },
    grid: [
      '...222...',
      '..232....',
      '.232...1.',
      '.232..131',
      '.232...1.',
      '..232....',
      '...2222..',
      '....22...',
    ],
  },
  ROCKET: {
    id: 'ROCKET',
    label: 'Starbound Rocket',
    colors: { '1': '#38BDF8', '2': '#F43F5E', '3': '#FDE047' },
    grid: [
      '....2....',
      '...212...',
      '..11311..',
      '..13331..',
      '..11111..',
      '.2111112.',
      '22.333.22',
      '...3.3...',
    ],
  },
  CROWN: {
    id: 'CROWN',
    label: 'Royal Crown',
    colors: { '1': '#F59E0B', '2': '#FDE047', '3': '#F43F5E' },
    grid: [
      '.........',
      '1...3...1',
      '12.121.21',
      '122232221',
      '123222321',
      '122222221',
      '111111111',
      '.........',
    ],
  },
  BUTTERFLY: {
    id: 'BUTTERFLY',
    label: 'Prism Butterfly',
    colors: { '1': '#EC4899', '2': '#2DD4BF', '3': '#FEF08A' },
    grid: [
      '11.....11',
      '121.3.121',
      '122131221',
      '.1223221.',
      '..11311..',
      '.1213121.',
      '121.3.121',
      '11.....11',
    ],
  },
  CAT: {
    id: 'CAT',
    label: 'Lucky Cat',
    colors: { '1': '#F59E0B', '2': '#FEF3C7', '3': '#34D399' },
    grid: [
      '.1.....1.',
      '.11...11.',
      '.1211121.',
      '122222221',
      '123222321',
      '122212221',
      '.1222221.',
      '..11111..',
    ],
  },
  SUN: {
    id: 'SUN',
    label: 'Solar Burst',
    colors: { '1': '#F97316', '2': '#FACC15', '3': '#FEF9C3' },
    grid: [
      '....1....',
      '.1..2..1.',
      '..22322..',
      '.1233321.',
      '123333321',
      '.1233321.',
      '..22322..',
      '.1..2..1.',
    ],
  },
  TROPHY: {
    id: 'TROPHY',
    label: 'Symphony Trophy',
    colors: { '1': '#F59E0B', '2': '#FDE047', '3': '#FFFFFF' },
    grid: [
      '.1111111.',
      '122332221',
      '122322221',
      '.1222221.',
      '..12221..',
      '...121...',
      '..12221..',
      '.1111111.',
    ],
  },
};

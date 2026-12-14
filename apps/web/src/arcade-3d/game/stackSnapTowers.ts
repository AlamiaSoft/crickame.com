import { BlockMaterial, StackBlock, StackLayerSpec, StackTowerDef } from './stackSnapTypes';

export const STAGE_W = 900;
export const STAGE_H = 660;
export const PEDESTAL_Y = 564;
export const PEDESTAL_W = 286;
export const TOWER_W = 224;
export const BLOCK_H = 38;

export const MATERIAL_PROPS: Record<
  BlockMaterial,
  {
    label: string;
    mass: number;
    friction: number;
    fillTop: string;
    fillBottom: string;
    border: string;
    glow: string;
    trim: string;
    points: number;
  }
> = {
  CYAN: {
    label: 'Neon Slate',
    mass: 1.0,
    friction: 0.72,
    fillTop: '#164E63',
    fillBottom: '#0B2533',
    border: '#22D3EE',
    glow: '#06B6D4',
    trim: '#67E8F9',
    points: 100,
  },
  AMBER: {
    label: 'Amber Alloy',
    mass: 1.05,
    friction: 0.76,
    fillTop: '#78350F',
    fillBottom: '#351806',
    border: '#FBBF24',
    glow: '#F59E0B',
    trim: '#FDE68A',
    points: 100,
  },
  ICE: {
    label: 'Ice Glass',
    mass: 0.75,
    friction: 0.24,
    fillTop: '#0E7490',
    fillBottom: '#164E63',
    border: '#A5F3FC',
    glow: '#67E8F9',
    trim: '#ECFEFF',
    points: 140,
  },
  GOLD: {
    label: 'Gold Bullion',
    mass: 2.1,
    friction: 0.86,
    fillTop: '#B45309',
    fillBottom: '#5C2A04',
    border: '#FDE047',
    glow: '#FACC15',
    trim: '#FEF9C3',
    points: 240,
  },
  MAGNET: {
    label: 'Magnet Pulse',
    mass: 1.0,
    friction: 0.55,
    fillTop: '#4C1D95',
    fillBottom: '#230D4A',
    border: '#C084FC',
    glow: '#A855F7',
    trim: '#E9D5FF',
    points: 180,
  },
  VELVET: {
    label: 'Velvet Grip',
    mass: 1.2,
    friction: 1.45,
    fillTop: '#881337',
    fillBottom: '#3F0718',
    border: '#FB7185',
    glow: '#F43F5E',
    trim: '#FDA4AF',
    points: 200,
  },
};

// Reusable layer builders (all widths fit cleanly inside TOWER_W = 224)
const full = (mat: BlockMaterial): StackLayerSpec => ({
  blocks: [{ x: 0, w: TOWER_W, material: mat }],
});

const pair = (leftMat: BlockMaterial, rightMat: BlockMaterial): StackLayerSpec => ({
  blocks: [
    { x: -57, w: 108, material: leftMat },
    { x: 57, w: 108, material: rightMat },
  ],
});

const triple = (a: BlockMaterial, b: BlockMaterial, c: BlockMaterial): StackLayerSpec => ({
  blocks: [
    { x: -75, w: 71, material: a },
    { x: 0, w: 71, material: b },
    { x: 75, w: 71, material: c },
  ],
});

const splitAsym = (
  heavyLeft: boolean,
  wideMat: BlockMaterial,
  narrowMat: BlockMaterial
): StackLayerSpec =>
  heavyLeft
    ? {
        blocks: [
          { x: -37, w: 146, material: wideMat },
          { x: 76, w: 70, material: narrowMat },
        ],
      }
    : {
        blocks: [
          { x: -76, w: 70, material: narrowMat },
          { x: 37, w: 146, material: wideMat },
        ],
      };

const centerKeystone = (mat: BlockMaterial): StackLayerSpec => ({
  blocks: [{ x: 0, w: 132, material: mat }],
});

export const STACK_TOWERS: StackTowerDef[] = [
  {
    index: 1,
    name: 'First Snap',
    subtitle: '6 Floors · Classic Neon & Amber',
    tip: 'Swipe fast or tap either edge of a bottom block to whip it clean out!',
    layers: [
      full('CYAN'),
      full('AMBER'),
      full('CYAN'),
      pair('AMBER', 'AMBER'),
      full('CYAN'),
      full('AMBER'),
    ],
  },
  {
    index: 2,
    name: 'Tablecloth Whip',
    subtitle: '8 Floors · Slippery Ice Glass',
    tip: 'Ice Glass has ultra-low friction — chain rapid snaps for 4× Speed Combos!',
    layers: [
      full('ICE'),
      full('CYAN'),
      full('ICE'),
      pair('ICE', 'CYAN'),
      full('AMBER'),
      full('ICE'),
      pair('CYAN', 'ICE'),
      full('CYAN'),
    ],
  },
  {
    index: 3,
    name: 'Twin Pillars',
    subtitle: '9 Floors · Split Archways',
    tip: 'On 2-block floors, whip BOTH halves quickly before the tower tips!',
    layers: [
      pair('CYAN', 'CYAN'),
      full('AMBER'),
      pair('ICE', 'ICE'),
      pair('AMBER', 'CYAN'),
      full('CYAN'),
      triple('CYAN', 'ICE', 'CYAN'),
      full('AMBER'),
      pair('CYAN', 'AMBER'),
      full('CYAN'),
    ],
  },
  {
    index: 4,
    name: 'Gold Bullion',
    subtitle: '10 Floors · Heavy Counterweights',
    tip: 'Gold Bullion blocks carry 2× mass & 2× points — clear them cleanly to stay centered.',
    layers: [
      full('CYAN'),
      pair('GOLD', 'CYAN'),
      full('ICE'),
      pair('CYAN', 'GOLD'),
      full('AMBER'),
      triple('ICE', 'GOLD', 'ICE'),
      full('CYAN'),
      pair('GOLD', 'AMBER'),
      full('ICE'),
      full('GOLD'),
    ],
  },
  {
    index: 5,
    name: 'Cantilever',
    subtitle: '10 Floors · Asymmetric Balance',
    tip: 'Watch the top Crown Lean Gauge! Whip the wide slab fast to trigger a Clutch Save.',
    layers: [
      splitAsym(true, 'CYAN', 'ICE'),
      full('AMBER'),
      splitAsym(false, 'CYAN', 'ICE'),
      pair('GOLD', 'CYAN'),
      splitAsym(true, 'AMBER', 'CYAN'),
      full('ICE'),
      splitAsym(false, 'GOLD', 'ICE'),
      pair('CYAN', 'AMBER'),
      full('CYAN'),
      full('AMBER'),
    ],
  },
  {
    index: 6,
    name: 'Magnet Spire',
    subtitle: '11 Floors · Violet Stabilizers',
    tip: 'Snapping a Violet Magnet block sends a pulse that straightens a leaning tower!',
    layers: [
      pair('CYAN', 'GOLD'),
      full('MAGNET'),
      splitAsym(false, 'AMBER', 'ICE'),
      pair('GOLD', 'CYAN'),
      full('MAGNET'),
      triple('AMBER', 'MAGNET', 'AMBER'),
      splitAsym(true, 'CYAN', 'GOLD'),
      full('ICE'),
      pair('CYAN', 'MAGNET'),
      full('AMBER'),
      full('CYAN'),
    ],
  },
  {
    index: 7,
    name: 'Velvet Grip',
    subtitle: '12 Floors · High-Friction Crimson',
    tip: 'Crimson Velvet blocks tug sideways if dragged slowly — whip them FAST!',
    layers: [
      full('VELVET'),
      full('ICE'),
      pair('VELVET', 'CYAN'),
      full('MAGNET'),
      full('VELVET'),
      pair('ICE', 'VELVET'),
      triple('CYAN', 'GOLD', 'CYAN'),
      full('VELVET'),
      splitAsym(true, 'AMBER', 'ICE'),
      full('MAGNET'),
      pair('VELVET', 'GOLD'),
      full('CYAN'),
    ],
  },
  {
    index: 8,
    name: 'Needle Crown',
    subtitle: '12 Floors · Center Keystones',
    tip: 'Narrow center keystones pivot fast — keep your flick speed razor sharp!',
    layers: [
      centerKeystone('CYAN'),
      pair('ICE', 'ICE'),
      centerKeystone('GOLD'),
      full('MAGNET'),
      centerKeystone('VELVET'),
      pair('GOLD', 'CYAN'),
      centerKeystone('ICE'),
      triple('VELVET', 'MAGNET', 'VELVET'),
      centerKeystone('AMBER'),
      pair('CYAN', 'GOLD'),
      centerKeystone('ICE'),
      full('GOLD'),
    ],
  },
  {
    index: 9,
    name: 'Clutch Gauntlet',
    subtitle: '14 Floors · Slow-Mo Mastery',
    tip: 'When Slow-Mo kicks in, snap the remaining block on that row to save the Crown!',
    layers: [
      splitAsym(true, 'VELVET', 'ICE'),
      pair('GOLD', 'CYAN'),
      full('MAGNET'),
      triple('ICE', 'VELVET', 'GOLD'),
      splitAsym(false, 'GOLD', 'VELVET'),
      centerKeystone('ICE'),
      full('MAGNET'),
      pair('VELVET', 'VELVET'),
      splitAsym(true, 'CYAN', 'GOLD'),
      triple('GOLD', 'MAGNET', 'ICE'),
      full('VELVET'),
      pair('ICE', 'GOLD'),
      centerKeystone('AMBER'),
      full('GOLD'),
    ],
  },
  {
    index: 10,
    name: 'Obsidian Skyscraper',
    subtitle: '16 Floors · Grand Demolition Finale',
    tip: 'Every material, every cantilever, 16 stories high. Land the Crown in style!',
    layers: [
      full('ICE'),
      pair('GOLD', 'VELVET'),
      splitAsym(true, 'CYAN', 'ICE'),
      full('MAGNET'),
      triple('VELVET', 'GOLD', 'CYAN'),
      centerKeystone('ICE'),
      pair('VELVET', 'GOLD'),
      splitAsym(false, 'AMBER', 'VELVET'),
      full('MAGNET'),
      triple('ICE', 'GOLD', 'ICE'),
      splitAsym(true, 'GOLD', 'CYAN'),
      centerKeystone('VELVET'),
      pair('MAGNET', 'GOLD'),
      full('VELVET'),
      pair('ICE', 'GOLD'),
      full('GOLD'),
    ],
  },
];

export function generateEndlessLayer(floorNum: number): StackLayerSpec {
  const r = Math.random();
  if (floorNum < 3) {
    return full(floorNum % 2 === 0 ? 'CYAN' : 'AMBER');
  }
  if (floorNum % 7 === 6) {
    return full('MAGNET');
  }
  if (floorNum < 6) {
    if (r < 0.45) return full('ICE');
    if (r < 0.78) return pair('CYAN', 'AMBER');
    return full('CYAN');
  }
  if (floorNum < 12) {
    if (r < 0.25) return pair('GOLD', 'CYAN');
    if (r < 0.48) return full('ICE');
    if (r < 0.7) return splitAsym(Math.random() < 0.5, 'CYAN', 'ICE');
    if (r < 0.88) return triple('CYAN', 'ICE', 'CYAN');
    return centerKeystone('AMBER');
  }

  // High-altitude thrilling mix
  const pickMat = (): BlockMaterial => {
    const roll = Math.random();
    if (roll < 0.24) return 'CYAN';
    if (roll < 0.42) return 'AMBER';
    if (roll < 0.6) return 'ICE';
    if (roll < 0.77) return 'GOLD';
    if (roll < 0.92) return 'VELVET';
    return 'MAGNET';
  };

  if (r < 0.28) return pair(pickMat(), pickMat());
  if (r < 0.52) return splitAsym(Math.random() < 0.5, pickMat(), pickMat());
  if (r < 0.72) return triple(pickMat(), pickMat(), pickMat());
  if (r < 0.86) return centerKeystone(pickMat());
  return full(pickMat());
}

export function buildBlocksFromLayers(
  layers: StackLayerSpec[],
  startRow: number,
  nextIdRef: { current: number }
): StackBlock[] {
  const blocks: StackBlock[] = [];
  layers.forEach((layer, idx) => {
    const row = startRow + idx;
    const wy = PEDESTAL_Y - (row + 0.5) * BLOCK_H;
    for (const spec of layer.blocks) {
      const props = MATERIAL_PROPS[spec.material];
      blocks.push({
        id: nextIdRef.current++,
        row,
        x: spec.x,
        w: spec.w,
        h: BLOCK_H,
        material: spec.material,
        mass: props.mass,
        friction: props.friction,
        state: 'STACKED',
        wx: STAGE_W * 0.5 + spec.x,
        wy,
        vx: 0,
        vy: 0,
        angle: 0,
        vAngle: 0,
        snapDir: 1,
        flash: 0,
        alpha: 1,
      });
    }
  });
  return blocks;
}

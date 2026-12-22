import seededLevelsRaw from './seededTopplerLevels.json';
import type {
  BlockColorTag,
  ProjectileSkinDef,
  ProjectileSkinId,
  TopplerAimMode,
  TopplerLevelDef,
  TopplerProgress,
  TowerBlockSpec,
} from './topplerTypes';

export const PROJECTILE_SKINS: ProjectileSkinDef[] = [
  {
    id: 'iron',
    name: 'Wrecking Ball',
    tagline: 'Balanced heavy forged steel sphere',
    unlockClears: 0,
    mass: 6.0,
    radius: 0.44,
    accentHex: '#94A3B8',
  },
  {
    id: 'bowling',
    name: 'Pro Bowling Ball',
    tagline: 'Extra-dense momentum smasher',
    unlockClears: 2,
    mass: 9.2,
    radius: 0.48,
    accentHex: '#38BDF8',
  },
  {
    id: 'tnt_crate',
    name: 'TNT Crate',
    tagline: 'Detonates on impact for huge shockwaves',
    unlockClears: 4,
    mass: 5.5,
    radius: 0.46,
    accentHex: '#F97316',
  },
  {
    id: 'black_hole',
    name: 'Black Hole',
    tagline: 'Pulls nearby blocks inward before slinging them out',
    unlockClears: 6,
    mass: 7.5,
    radius: 0.46,
    accentHex: '#C084FC',
  },
];

function buildRingLayer(
  y: number,
  radius: number,
  count: number,
  w: number,
  h: number,
  d: number,
  color: BlockColorTag,
  weakIndex = -1
): TowerBlockSpec[] {
  const out: TowerBlockSpec[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    out.push({
      lx: Math.cos(a) * radius,
      ly: y,
      lz: Math.sin(a) * radius,
      w,
      h,
      d,
      color,
      isWeakPoint: i === weakIndex,
    });
  }
  return out;
}

const HANDCRAFTED_TOPPLER_LEVELS: TopplerLevelDef[] = [
  {
    id: 1,
    name: 'Crimson Spire',
    subtitle: 'Clockwise turntable stack with a glowing crimson weak core',
    ammo: 5,
    tableMotion: 'cw',
    tableMotionLabel: 'Clockwise Spin',
    spinSpeed: 0.5,
    targetLineY: 1.05,
    hint: 'Hit the glowing Crimson Weak Point as it spins clockwise to blast the stack below the line!',
    blocks: [
      { lx: -1.1, ly: 0, lz: 0, w: 0.85, h: 1.2, d: 0.85, color: 'crimson' },
      { lx: 0, ly: 0, lz: 0, w: 0.9, h: 1.2, d: 0.9, color: 'crimson', isWeakPoint: true },
      { lx: 1.1, ly: 0, lz: 0, w: 0.85, h: 1.2, d: 0.85, color: 'crimson' },
      { lx: -0.65, ly: 1.2, lz: 0, w: 1.15, h: 0.9, d: 0.85, color: 'amber' },
      { lx: 0.65, ly: 1.2, lz: 0, w: 1.15, h: 0.9, d: 0.85, color: 'amber' },
      { lx: 0, ly: 2.1, lz: 0, w: 1.1, h: 1.0, d: 0.9, color: 'crimson' },
    ],
  },
  {
    id: 2,
    name: 'Twin Turntable',
    subtitle: 'Anti-clockwise dual color-linked pillars',
    ammo: 5,
    tableMotion: 'ccw',
    tableMotionLabel: 'Anti-Clockwise Spin',
    spinSpeed: 0.62,
    targetLineY: 1.1,
    hint: 'Counter-rotating table! Lead the Cyan or Crimson weak cores as they sweep anti-clockwise.',
    blocks: [
      { lx: -1.3, ly: 0, lz: 0.5, w: 0.85, h: 1.3, d: 0.85, color: 'cyan' },
      { lx: -1.3, ly: 1.3, lz: 0.5, w: 0.85, h: 1.0, d: 0.85, color: 'cyan', isWeakPoint: true },
      { lx: -1.3, ly: 2.3, lz: 0.5, w: 0.85, h: 0.9, d: 0.85, color: 'cyan' },
      { lx: 1.3, ly: 0, lz: -0.5, w: 0.85, h: 1.3, d: 0.85, color: 'crimson' },
      { lx: 1.3, ly: 1.3, lz: -0.5, w: 0.85, h: 1.0, d: 0.85, color: 'crimson', isWeakPoint: true },
      { lx: 1.3, ly: 2.3, lz: -0.5, w: 0.85, h: 0.9, d: 0.85, color: 'crimson' },
      { lx: 0, ly: 3.2, lz: 0, w: 3.5, h: 0.42, d: 1.1, color: 'amber' },
      { lx: 0, ly: 3.62, lz: 0, w: 0.95, h: 0.95, d: 0.95, color: 'amber' },
    ],
  },
  {
    id: 3,
    name: 'Elevator Ring',
    subtitle: 'Hydraulic platform moving up & down beneath an amber crown',
    ammo: 6,
    tableMotion: 'vertical_bob',
    tableMotionLabel: 'Elevator Lift',
    spinSpeed: 0,
    bobAmplitude: 0.72,
    bobSpeed: 1.45,
    targetLineY: 1.05,
    hint: 'The table rises and falls vertically — snipe the glowing core as the elevator peaks!',
    blocks: [
      ...buildRingLayer(0, 1.25, 4, 0.85, 1.35, 0.85, 'amber', 0),
      { lx: 0, ly: 1.35, lz: 0, w: 2.8, h: 0.42, d: 2.8, color: 'steel' },
      { lx: -0.75, ly: 1.77, lz: 0, w: 0.82, h: 1.1, d: 0.82, color: 'cyan' },
      { lx: 0.75, ly: 1.77, lz: 0, w: 0.82, h: 1.1, d: 0.82, color: 'cyan', isWeakPoint: true },
      { lx: 0, ly: 2.87, lz: 0, w: 1.2, h: 0.95, d: 0.95, color: 'cyan' },
    ],
  },
  {
    id: 4,
    name: 'Reversing Pagoda',
    subtitle: 'Turntable flips CW/CCW spin direction every 3.5 seconds',
    ammo: 6,
    tableMotion: 'reverse_spin',
    tableMotionLabel: 'Reverse-Spin Deck',
    spinSpeed: 0.82,
    reverseSpinInterval: 3.5,
    targetLineY: 1.1,
    hint: 'Time your shot during the brief reversal pause as the deck switches spin direction!',
    blocks: [
      { lx: -1.15, ly: 0, lz: -0.7, w: 0.82, h: 1.25, d: 0.82, color: 'violet' },
      { lx: 1.15, ly: 0, lz: -0.7, w: 0.82, h: 1.25, d: 0.82, color: 'violet' },
      { lx: 0, ly: 0, lz: 1.05, w: 0.9, h: 1.25, d: 0.9, color: 'violet', isWeakPoint: true },
      { lx: 0, ly: 1.25, lz: 0, w: 2.9, h: 0.4, d: 2.5, color: 'steel' },
      { lx: -0.8, ly: 1.65, lz: 0, w: 0.8, h: 1.1, d: 0.8, color: 'crimson' },
      { lx: 0.8, ly: 1.65, lz: 0, w: 0.8, h: 1.1, d: 0.8, color: 'crimson', isWeakPoint: true },
      { lx: 0, ly: 2.75, lz: 0, w: 2.2, h: 0.38, d: 1.0, color: 'crimson' },
      { lx: 0, ly: 3.13, lz: 0, w: 0.95, h: 1.0, d: 0.95, color: 'amber' },
    ],
  },
  {
    id: 5,
    name: 'Still Bastion',
    subtitle: 'Stationary armored fortress testing precision weak-point hits',
    ammo: 6,
    tableMotion: 'still',
    tableMotionLabel: 'Still Pedestal',
    spinSpeed: 0,
    targetLineY: 1.1,
    hint: 'Stationary table — thread a shot past the front steel shield into the glowing Cyan core!',
    blocks: [
      { lx: 0, ly: 0, lz: 1.35, w: 1.5, h: 1.8, d: 0.55, color: 'steel' },
      { lx: -1.15, ly: 0, lz: -0.5, w: 0.85, h: 1.3, d: 0.85, color: 'cyan' },
      { lx: 0, ly: 0, lz: -0.3, w: 0.92, h: 1.3, d: 0.92, color: 'cyan', isWeakPoint: true },
      { lx: 1.15, ly: 0, lz: -0.5, w: 0.85, h: 1.3, d: 0.85, color: 'cyan' },
      { lx: 0, ly: 1.3, lz: -0.4, w: 3.0, h: 0.4, d: 1.2, color: 'cyan' },
      { lx: -0.7, ly: 1.7, lz: -0.4, w: 0.85, h: 1.15, d: 0.85, color: 'amber' },
      { lx: 0.7, ly: 1.7, lz: -0.4, w: 0.85, h: 1.15, d: 0.85, color: 'amber', isWeakPoint: true },
      { lx: 0, ly: 2.85, lz: -0.4, w: 1.2, h: 0.95, d: 0.95, color: 'amber' },
    ],
  },
  {
    id: 6,
    name: 'Skyline Lift Jenga',
    subtitle: 'Spinning AND rising/falling 4-tier alternating stack',
    ammo: 6,
    tableMotion: 'bob_and_spin',
    tableMotionLabel: 'Spinning Elevator',
    spinSpeed: 0.78,
    bobAmplitude: 0.62,
    bobSpeed: 1.35,
    targetLineY: 1.05,
    hint: 'Spinning Elevator! Take out the base Crimson weak point or blast the waist with TNT!',
    blocks: [
      { lx: -0.9, ly: 0, lz: 0, w: 0.78, h: 1.1, d: 1.7, color: 'crimson' },
      { lx: 0, ly: 0, lz: 0, w: 0.78, h: 1.1, d: 1.7, color: 'crimson', isWeakPoint: true },
      { lx: 0.9, ly: 0, lz: 0, w: 0.78, h: 1.1, d: 1.7, color: 'crimson' },
      { lx: 0, ly: 1.1, lz: -0.75, w: 2.3, h: 0.85, d: 0.72, color: 'amber' },
      { lx: 0, ly: 1.1, lz: 0.75, w: 2.3, h: 0.85, d: 0.72, color: 'amber', isWeakPoint: true },
      { lx: -0.8, ly: 1.95, lz: 0, w: 0.78, h: 1.0, d: 1.5, color: 'violet' },
      { lx: 0.8, ly: 1.95, lz: 0, w: 0.78, h: 1.0, d: 1.5, color: 'violet' },
      { lx: 0, ly: 2.95, lz: 0, w: 1.9, h: 0.85, d: 1.2, color: 'violet', isWeakPoint: true },
    ],
  },
  {
    id: 7,
    name: 'Vortex Citadel',
    subtitle: 'Five-pillar outer ring reversing spin around a volatile twin core',
    ammo: 7,
    tableMotion: 'reverse_spin',
    tableMotionLabel: 'Reverse-Spin Deck',
    spinSpeed: 1.05,
    reverseSpinInterval: 4.0,
    targetLineY: 1.1,
    hint: 'Black Hole or TNT Crate wrecks the entire ring in a single pull!',
    blocks: [
      ...buildRingLayer(0, 1.55, 5, 0.78, 1.4, 0.78, 'cyan', 1),
      { lx: 0, ly: 0, lz: 0, w: 0.95, h: 1.4, d: 0.95, color: 'crimson', isWeakPoint: true },
      { lx: 0, ly: 1.4, lz: 0, w: 3.2, h: 0.4, d: 3.2, color: 'steel' },
      { lx: -0.8, ly: 1.8, lz: 0, w: 0.85, h: 1.1, d: 0.85, color: 'crimson' },
      { lx: 0.8, ly: 1.8, lz: 0, w: 0.85, h: 1.1, d: 0.85, color: 'crimson' },
      { lx: 0, ly: 2.9, lz: 0, w: 1.3, h: 1.0, d: 1.0, color: 'amber', isWeakPoint: true },
    ],
  },
  {
    id: 8,
    name: 'Whirlwind Monolith',
    subtitle: 'Fast anti-clockwise tower with dual steel baffles',
    ammo: 7,
    tableMotion: 'ccw',
    tableMotionLabel: 'Anti-Clockwise Spin',
    spinSpeed: 1.12,
    targetLineY: 1.05,
    hint: 'Chain the Violet base core into the Amber upper deck as it sweeps anti-clockwise!',
    blocks: [
      { lx: -1.4, ly: 0, lz: 0, w: 0.55, h: 1.7, d: 1.3, color: 'steel' },
      { lx: 1.4, ly: 0, lz: 0, w: 0.55, h: 1.7, d: 1.3, color: 'steel' },
      { lx: 0, ly: 0, lz: -0.75, w: 1.0, h: 1.35, d: 0.8, color: 'violet', isWeakPoint: true },
      { lx: 0, ly: 0, lz: 0.75, w: 1.0, h: 1.35, d: 0.8, color: 'violet' },
      { lx: 0, ly: 1.7, lz: 0, w: 3.1, h: 0.42, d: 2.0, color: 'amber' },
      { lx: -0.9, ly: 2.12, lz: 0, w: 0.85, h: 1.05, d: 0.85, color: 'amber', isWeakPoint: true },
      { lx: 0.9, ly: 2.12, lz: 0, w: 0.85, h: 1.05, d: 0.85, color: 'amber' },
      { lx: 0, ly: 3.17, lz: 0, w: 1.4, h: 1.0, d: 1.0, color: 'crimson', isWeakPoint: true },
    ],
  },
  {
    id: 9,
    name: 'Triple Crown Lift',
    subtitle: 'Three orbiting mini-towers on a spinning elevator deck',
    ammo: 7,
    tableMotion: 'bob_and_spin',
    tableMotionLabel: 'Spinning Elevator',
    spinSpeed: 0.95,
    bobAmplitude: 0.68,
    bobSpeed: 1.5,
    targetLineY: 1.0,
    hint: 'Each mini-tower has a color-matched weak base — pick them off cleanly as they pass center.',
    blocks: [
      ...buildRingLayer(0, 1.55, 3, 0.9, 1.2, 0.9, 'crimson', 0),
      ...buildRingLayer(1.2, 1.55, 3, 0.85, 1.1, 0.85, 'cyan', 1),
      ...buildRingLayer(2.3, 1.55, 3, 0.8, 0.95, 0.8, 'amber', 2),
      { lx: 0, ly: 0, lz: 0, w: 0.95, h: 1.6, d: 0.95, color: 'violet', isWeakPoint: true },
      { lx: 0, ly: 1.6, lz: 0, w: 0.9, h: 1.4, d: 0.9, color: 'violet' },
    ],
  },
  {
    id: 10,
    name: 'Titan Rotor Finale',
    subtitle: 'Massive 4-story fortress spinning at top speed',
    ammo: 8,
    tableMotion: 'reverse_spin',
    tableMotionLabel: 'Reverse-Spin Deck',
    spinSpeed: 1.22,
    reverseSpinInterval: 3.8,
    targetLineY: 1.0,
    hint: 'Unleash the Black Hole or TNT Crate into the lower color cores to obliterate the Titan!',
    blocks: [
      ...buildRingLayer(0, 1.6, 4, 0.85, 1.35, 0.85, 'crimson', 0),
      { lx: 0, ly: 0, lz: 0, w: 0.95, h: 1.35, d: 0.95, color: 'amber', isWeakPoint: true },
      { lx: 0, ly: 1.35, lz: 0, w: 3.5, h: 0.42, d: 3.5, color: 'steel' },
      ...buildRingLayer(1.77, 1.2, 4, 0.8, 1.15, 0.8, 'cyan', 2),
      { lx: 0, ly: 2.92, lz: 0, w: 2.6, h: 0.4, d: 2.6, color: 'violet' },
      { lx: 0, ly: 3.32, lz: 0, w: 1.15, h: 1.15, d: 1.15, color: 'violet', isWeakPoint: true },
    ],
  },
];

const SEEDED_EXTRA = (seededLevelsRaw as TopplerLevelDef[]).filter(
  (l) => l.id > HANDCRAFTED_TOPPLER_LEVELS.length
);

export const TOPPLER_LEVELS: TopplerLevelDef[] = [
  ...HANDCRAFTED_TOPPLER_LEVELS,
  ...SEEDED_EXTRA,
];

const STORAGE_KEY = 'tower_toppler_progress_v1';

export function loadTopplerProgress(): TopplerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        clearsCount: 0,
        bestStars: {},
        selectedSkin: 'iron',
        aimMode: 'tap',
      };
    }
    const parsed = JSON.parse(raw) as Partial<TopplerProgress>;
    return {
      clearsCount: typeof parsed.clearsCount === 'number' ? parsed.clearsCount : 0,
      bestStars: parsed.bestStars ?? {},
      selectedSkin: parsed.selectedSkin ?? 'iron',
      aimMode: parsed.aimMode === 'slingshot' ? 'slingshot' : 'tap',
    };
  } catch {
    return {
      clearsCount: 0,
      bestStars: {},
      selectedSkin: 'iron',
      aimMode: 'tap',
    };
  }
}

export function saveTopplerProgress(p: TopplerProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore
  }
}

export function recordTopplerClear(
  prev: TopplerProgress,
  levelId: number,
  stars: number
): TopplerProgress {
  const wasCleared = (prev.bestStars[levelId] ?? 0) > 0;
  const next: TopplerProgress = {
    ...prev,
    clearsCount: prev.clearsCount + (wasCleared ? 0 : 1),
    bestStars: {
      ...prev.bestStars,
      [levelId]: Math.max(prev.bestStars[levelId] ?? 0, stars),
    },
  };
  saveTopplerProgress(next);
  return next;
}

export function updateTopplerSkin(
  prev: TopplerProgress,
  skin: ProjectileSkinId
): TopplerProgress {
  const next = { ...prev, selectedSkin: skin };
  saveTopplerProgress(next);
  return next;
}

export function updateTopplerAimMode(
  prev: TopplerProgress,
  aimMode: TopplerAimMode
): TopplerProgress {
  const next = { ...prev, aimMode };
  saveTopplerProgress(next);
  return next;
}

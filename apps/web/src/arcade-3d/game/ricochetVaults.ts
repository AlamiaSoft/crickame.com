import {
  PuckSkinMeta,
  VaultBumper,
  VaultDefinition,
  VaultGem,
  VaultMagnet,
  VaultPortal,
  VaultSplitter,
  VaultSwitch,
  VaultTarget,
  VaultWall,
  VaultWorldTheme,
  WallKind,
} from './ricochetTypes';

export const VAULT_W = 960;
export const VAULT_H = 600;
export const VAULT_PAD = 42;
const PAD = VAULT_PAD;

export const WORLD_THEMES: Record<
  VaultWorldTheme,
  {
    title: string;
    subtitle: string;
    floorBg: string;
    gridLine: string;
    spotlight: string;
    accent: string;
  }
> = {
  MUSEUM: {
    title: 'Museum of Mirrors',
    subtitle: 'Classic bank angles, glass panes & laser switches',
    floorBg: '#0B1322',
    gridLine: 'rgba(148, 163, 184, 0.075)',
    spotlight: 'rgba(56, 189, 248, 0.09)',
    accent: '#38BDF8',
  },
  PINBALL: {
    title: 'Pinball Parlor',
    subtitle: 'Springy boing bumpers & bouncy combo rooms',
    floorBg: '#120E24',
    gridLine: 'rgba(192, 132, 252, 0.08)',
    spotlight: 'rgba(244, 114, 182, 0.1)',
    accent: '#F472B6',
  },
  PRISM_LAB: {
    title: 'Prism Split Lab',
    subtitle: 'Twin-puck splitters, warp portals & gravity curves',
    floorBg: '#08181D',
    gridLine: 'rgba(45, 212, 191, 0.08)',
    spotlight: 'rgba(34, 211, 238, 0.1)',
    accent: '#2DD4BF',
  },
  PENTHOUSE: {
    title: 'Clockwork Penthouse',
    subtitle: 'Master vaults combining every toy in the heist',
    floorBg: '#15120D',
    gridLine: 'rgba(251, 191, 36, 0.075)',
    spotlight: 'rgba(245, 158, 11, 0.1)',
    accent: '#FBBF24',
  },
  CRYSTAL_CITADEL: {
    title: 'Crystal Citadel',
    subtitle: 'Shatterable glass labyrinths, twin splitters & orbital curves',
    floorBg: '#071423',
    gridLine: 'rgba(103, 232, 249, 0.085)',
    spotlight: 'rgba(56, 189, 248, 0.11)',
    accent: '#67E8F9',
  },
  OBSIDIAN_SANCTUM: {
    title: 'Obsidian Sanctum',
    subtitle: 'Double laser-locks, prism cascades & grand master vaults',
    floorBg: '#130A18',
    gridLine: 'rgba(251, 113, 133, 0.08)',
    spotlight: 'rgba(244, 63, 94, 0.1)',
    accent: '#FB7185',
  },
};

export const PUCK_SKINS: PuckSkinMeta[] = [
  {
    id: 'PIP',
    name: 'Prism Pip',
    tagline: 'Bright cyan explorer with wide curious eyes',
    starsRequired: 0,
    bodyColor: '#E0F2FE',
    accentColor: '#00F0FF',
    trailColors: ['#00F0FF', '#38BDF8', '#A855F7'],
  },
  {
    id: 'GOLDEN_CUE',
    name: 'Golden Cue',
    tagline: 'Polished championship gold with warm comet sparks',
    starsRequired: 3,
    bodyColor: '#FEF3C7',
    accentColor: '#F59E0B',
    trailColors: ['#FDE047', '#F59E0B', '#FB923C'],
  },
  {
    id: 'DISCO',
    name: 'Disco Ball',
    tagline: 'Mirror-faceted party orb with violet groove trail',
    starsRequired: 6,
    bodyColor: '#F5F3FF',
    accentColor: '#C084FC',
    trailColors: ['#E879F9', '#A855F7', '#38BDF8'],
  },
  {
    id: 'COMET_CAT',
    name: 'Comet Cat',
    tagline: 'Cheeky coral kitty orb with ears & starry tail',
    starsRequired: 9,
    bodyColor: '#FFE4E6',
    accentColor: '#FB7185',
    trailColors: ['#FDA4AF', '#FB7185', '#FBBF24'],
  },
  {
    id: 'STAR_NINJA',
    name: 'Paper Ninja',
    tagline: 'Crisp mint-emerald stealth orb with headband',
    starsRequired: 12,
    bodyColor: '#D1FAE5',
    accentColor: '#10B981',
    trailColors: ['#6EE7B7', '#10B981', '#2DD4BF'],
  },
  {
    id: 'RAINBOW',
    name: 'Rainbow Prism',
    tagline: 'Full-spectrum shimmering champion ribbon',
    starsRequired: 18,
    bodyColor: '#FFFFFF',
    accentColor: '#38BDF8',
    trailColors: ['#F43F5E', '#FBBF24', '#34D399', '#38BDF8', '#A855F7'],
  },
];

export function getSkinMeta(id: string): PuckSkinMeta {
  return PUCK_SKINS.find((s) => s.id === id) || PUCK_SKINS[0];
}

function outerBounds(prefix: string): VaultWall[] {
  return [
    { id: `${prefix}-top`, x1: PAD, y1: PAD, x2: VAULT_W - PAD, y2: PAD, kind: 'STEEL' },
    { id: `${prefix}-right`, x1: VAULT_W - PAD, y1: PAD, x2: VAULT_W - PAD, y2: VAULT_H - PAD, kind: 'STEEL' },
    { id: `${prefix}-bottom`, x1: VAULT_W - PAD, y1: VAULT_H - PAD, x2: PAD, y2: VAULT_H - PAD, kind: 'STEEL' },
    { id: `${prefix}-left`, x1: PAD, y1: VAULT_H - PAD, x2: PAD, y2: PAD, kind: 'STEEL' },
  ];
}

function w(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  kind: WallKind = 'STEEL',
  gateId?: string
): VaultWall {
  return {
    id,
    x1,
    y1,
    x2,
    y2,
    kind,
    gateId,
    active: true,
    broken: false,
    flash: 0,
  };
}

function tgt(
  id: string,
  x: number,
  y: number,
  kind: 'SENTINEL' | 'CORE' = 'SENTINEL',
  patrol?: { axis: 'X' | 'Y'; range: number; speed: number; phase?: number }
): VaultTarget {
  return {
    id,
    x,
    y,
    baseX: x,
    baseY: y,
    r: kind === 'CORE' ? 23 : 19,
    kind,
    alive: true,
    patrolAxis: patrol?.axis,
    patrolRange: patrol?.range,
    patrolSpeed: patrol?.speed,
    patrolPhase: patrol?.phase ?? 0,
    hitFlash: 0,
  };
}

function gem(id: string, x: number, y: number): VaultGem {
  return { id, x, y, r: 12, collected: false };
}

function sw(id: string, x: number, y: number, gateId: string): VaultSwitch {
  return { id, x, y, r: 17, gateId, triggered: false, pulse: 0 };
}

function portal(id: string, x: number, y: number, pairId: string, color: string): VaultPortal {
  return { id, x, y, r: 22, pairId, color, cooldown: 0 };
}

function bumper(id: string, x: number, y: number, r = 24, color = '#F472B6'): VaultBumper {
  return { id, x, y, r, color, pulse: 0 };
}

function splitter(id: string, x: number, y: number): VaultSplitter {
  return { id, x, y, r: 20, used: false, pulse: 0 };
}

function magnet(id: string, x: number, y: number, pullRadius = 155, strength = 1550): VaultMagnet {
  return { id, x, y, r: 19, pullRadius, strength, pulse: 0 };
}

function cloneVault(v: VaultDefinition): VaultDefinition {
  return {
    ...v,
    launcher: { ...v.launcher },
    walls: v.walls.map((item) => ({ ...item })),
    switches: v.switches.map((item) => ({ ...item })),
    portals: v.portals.map((item) => ({ ...item })),
    bumpers: v.bumpers.map((item) => ({ ...item })),
    splitters: v.splitters.map((item) => ({ ...item })),
    magnets: v.magnets.map((item) => ({ ...item })),
    targets: v.targets.map((item) => ({ ...item })),
    gems: v.gems.map((item) => ({ ...item })),
  };
}

export const HANDCRAFTED_VAULTS: VaultDefinition[] = [
  // =========================================================================
  // WORLD 1: MUSEUM OF MIRRORS (Vaults 01–03)
  // =========================================================================
  {
    index: 1,
    name: 'The Bank Job',
    subtitle: 'Bank off the upper mirror to pop both drones in one clean shot.',
    seedLabel: 'VAULT-01',
    worldTheme: 'MUSEUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 165, y: 465 },
    maxPucks: 2,
    maxBounces: 7,
    walls: [
      ...outerBounds('v1'),
      w('v1-bulk', 430, 230, 430, 558, 'STEEL'),
      w('v1-mir1', 420, 75, 580, 145, 'MIRROR'),
      w('v1-mir2', 840, 445, 915, 365, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [],
    splitters: [],
    magnets: [],
    targets: [tgt('v1-t1', 645, 315), tgt('v1-t2', 770, 440, 'CORE')],
    gems: [gem('v1-g1', 505, 190)],
  },

  {
    index: 2,
    name: 'Glass Ceiling',
    subtitle: 'Shatter right through cyan glass barriers without losing a bounce.',
    seedLabel: 'VAULT-02',
    worldTheme: 'MUSEUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 155, y: 300 },
    maxPucks: 2,
    maxBounces: 7,
    walls: [
      ...outerBounds('v2'),
      w('v2-s1', 450, 42, 450, 205, 'STEEL'),
      w('v2-glass', 450, 205, 450, 395, 'GLASS'),
      w('v2-s2', 450, 395, 450, 558, 'STEEL'),
      w('v2-m1', 820, 72, 916, 175, 'MIRROR'),
      w('v2-m2', 916, 425, 820, 528, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [],
    splitters: [],
    magnets: [],
    targets: [tgt('v2-t1', 640, 300), tgt('v2-t2', 790, 215), tgt('v2-t3', 790, 415, 'CORE')],
    gems: [gem('v2-g1', 540, 300)],
  },

  {
    index: 3,
    name: 'Kill Switch',
    subtitle: 'Tap the amber switch to drop the red laser gate mid-flight.',
    seedLabel: 'VAULT-03',
    worldTheme: 'MUSEUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 170, y: 470 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v3'),
      w('v3-w1', 540, 42, 540, 200, 'STEEL'),
      w('v3-laser', 540, 200, 540, 415, 'LASER_GATE', 'gate-a'),
      w('v3-w2', 540, 415, 540, 558, 'STEEL'),
      w('v3-m1', 260, 70, 420, 125, 'MIRROR'),
    ],
    switches: [sw('v3-sw1', 330, 185, 'gate-a')],
    portals: [],
    bumpers: [],
    splitters: [],
    magnets: [],
    targets: [tgt('v3-t1', 705, 305), tgt('v3-t2', 825, 375, 'CORE')],
    gems: [gem('v3-g1', 625, 250)],
  },

  // =========================================================================
  // WORLD 2: PINBALL PARLOR (Vaults 04–06)
  // =========================================================================
  {
    index: 4,
    name: 'Boing Bounce!',
    subtitle: 'Springy pink pinball bumpers give a FREE boost bounce—aim for a wild chain!',
    seedLabel: 'VAULT-04',
    worldTheme: 'PINBALL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 150, y: 465 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v4b'),
      w('v4b-wall', 395, 255, 395, 558, 'STEEL'),
      w('v4b-m1', 805, 58, 912, 165, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [
      bumper('v4b-bp1', 370, 155, 26, '#F472B6'),
      bumper('v4b-bp2', 645, 425, 26, '#FBBF24'),
    ],
    splitters: [],
    magnets: [],
    targets: [
      tgt('v4b-t1', 555, 210),
      tgt('v4b-t2', 745, 270),
      tgt('v4b-t3', 535, 455, 'CORE'),
    ],
    gems: [gem('v4b-g1', 465, 175), gem('v4b-g2', 745, 395)],
  },

  {
    index: 5,
    name: 'Mirror Maze',
    subtitle: 'Thread the Z-channel mirrors and bounce off the center bumper.',
    seedLabel: 'VAULT-05',
    worldTheme: 'PINBALL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 145, y: 150 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v4'),
      w('v4-p1', 340, 42, 340, 375, 'STEEL'),
      w('v4-p2', 625, 225, 625, 558, 'STEEL'),
      w('v4-m1', 100, 445, 215, 550, 'MIRROR'),
      w('v4-m2', 500, 58, 640, 125, 'MIRROR'),
      w('v4-g', 755, 210, 755, 440, 'GLASS'),
    ],
    switches: [],
    portals: [],
    bumpers: [bumper('v4-bp1', 485, 470, 22, '#F472B6')],
    splitters: [],
    magnets: [],
    targets: [tgt('v4-t1', 485, 315), tgt('v4-t2', 845, 265), tgt('v4-t3', 845, 410, 'CORE')],
    gems: [gem('v4-g1', 210, 420), gem('v4-g2', 685, 160)],
  },

  {
    index: 6,
    name: 'Pinball Patrol',
    subtitle: 'Catch patrolling drones while bouncing between twin arcade bumpers.',
    seedLabel: 'VAULT-06',
    worldTheme: 'PINBALL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 155, y: 485 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v6'),
      w('v6-bar', 330, 290, 620, 290, 'STEEL'),
      w('v6-m1', 62, 130, 165, 52, 'MIRROR'),
      w('v6-m2', 795, 52, 898, 135, 'MIRROR'),
      w('v6-glass', 700, 290, 918, 290, 'GLASS'),
    ],
    switches: [],
    portals: [],
    bumpers: [
      bumper('v6-bp1', 240, 290, 22, '#FBBF24'),
      bumper('v6-bp2', 835, 470, 24, '#F472B6'),
    ],
    splitters: [],
    magnets: [],
    targets: [
      tgt('v6-t1', 475, 165, 'SENTINEL', { axis: 'X', range: 130, speed: 1.5, phase: 0 }),
      tgt('v6-t2', 760, 405, 'SENTINEL', { axis: 'Y', range: 60, speed: 1.7, phase: 1.2 }),
      tgt('v6-t3', 515, 455, 'CORE'),
    ],
    gems: [gem('v6-g1', 475, 100)],
  },

  // =========================================================================
  // WORLD 3: PRISM SPLIT LAB (Vaults 07–09)
  // =========================================================================
  {
    index: 7,
    name: 'Seeing Double',
    subtitle: 'Hit the Prism Splitter crystal to divide into TWO pucks and sweep both chambers!',
    seedLabel: 'VAULT-07',
    worldTheme: 'PRISM_LAB',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 140, y: 300 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v7s'),
      // Horizontal splitter divider creating upper and lower rooms
      w('v7s-mid', 435, 300, 918, 300, 'STEEL'),
      w('v7s-m1', 810, 56, 912, 152, 'MIRROR'),
      w('v7s-m2', 810, 544, 912, 448, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [],
    splitters: [splitter('v7s-sp1', 350, 300)],
    magnets: [],
    targets: [
      tgt('v7s-t1', 610, 175),
      tgt('v7s-t2', 775, 175),
      tgt('v7s-t3', 610, 425),
      tgt('v7s-t4', 775, 425, 'CORE'),
    ],
    gems: [gem('v7s-g1', 505, 225), gem('v7s-g2', 505, 375)],
  },

  {
    index: 8,
    name: 'Quantum Breach',
    subtitle: 'Jump through the cyan portal, then split inside the sealed chamber!',
    seedLabel: 'VAULT-08',
    worldTheme: 'PRISM_LAB',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 170, y: 300 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v5'),
      w('v5-seal', 485, 42, 485, 558, 'STEEL'),
      w('v5-m1', 790, 58, 916, 168, 'MIRROR'),
      w('v5-m2', 790, 542, 916, 432, 'MIRROR'),
    ],
    switches: [],
    portals: [
      portal('v5-pA', 355, 175, 'v5-pB', '#00F0FF'),
      portal('v5-pB', 595, 415, 'v5-pA', '#A855F7'),
    ],
    bumpers: [],
    splitters: [splitter('v5-sp', 670, 345)],
    magnets: [],
    targets: [tgt('v5-t1', 755, 280), tgt('v5-t2', 835, 215), tgt('v5-t3', 730, 145, 'CORE')],
    gems: [gem('v5-g1', 265, 235), gem('v5-g2', 820, 360)],
  },

  {
    index: 9,
    name: 'Curveball Vault',
    subtitle: 'Aim near the Gravity Magnet orb to bend your shot smoothly around the steel wall!',
    seedLabel: 'VAULT-09',
    worldTheme: 'PRISM_LAB',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 145, y: 455 },
    maxPucks: 2,
    maxBounces: 8,
    walls: [
      ...outerBounds('v9m'),
      w('v9m-wall', 475, 240, 475, 558, 'STEEL'),
      w('v9m-glass', 675, 285, 675, 558, 'GLASS'),
      w('v9m-m1', 805, 58, 912, 160, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [],
    splitters: [],
    magnets: [magnet('v9m-mag1', 540, 180, 175, 1700)],
    targets: [
      tgt('v9m-t1', 595, 365),
      tgt('v9m-t2', 775, 395),
      tgt('v9m-t3', 785, 225, 'CORE'),
    ],
    gems: [gem('v9m-g1', 420, 155), gem('v9m-g2', 605, 470)],
  },

  // =========================================================================
  // WORLD 4: CLOCKWORK PENTHOUSE (Vaults 10–12)
  // =========================================================================
  {
    index: 10,
    name: 'Diamond Vault',
    subtitle: 'Four beveled mirrors surround a glass diamond with a central gravity pull.',
    seedLabel: 'VAULT-10',
    worldTheme: 'PENTHOUSE',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 135, y: 300 },
    maxPucks: 2,
    maxBounces: 9,
    walls: [
      ...outerBounds('v7'),
      w('v7-c1', 42, 185, 185, 42, 'MIRROR'),
      w('v7-c2', 775, 42, 918, 185, 'MIRROR'),
      w('v7-c3', 918, 415, 775, 558, 'MIRROR'),
      w('v7-c4', 185, 558, 42, 415, 'MIRROR'),
      w('v7-d1', 480, 155, 625, 300, 'GLASS'),
      w('v7-d2', 625, 300, 480, 445, 'GLASS'),
      w('v7-d3', 480, 445, 335, 300, 'STEEL'),
      w('v7-d4', 335, 300, 480, 155, 'STEEL'),
    ],
    switches: [],
    portals: [],
    bumpers: [bumper('v7-bp1', 250, 155, 22, '#FBBF24')],
    splitters: [],
    magnets: [],
    targets: [
      tgt('v7-t1', 480, 300, 'CORE'),
      tgt('v7-t2', 745, 195),
      tgt('v7-t3', 745, 405),
      tgt('v7-t4', 480, 105),
    ],
    gems: [gem('v7-g1', 480, 495), gem('v7-g2', 745, 300)],
  },

  {
    index: 11,
    name: 'Redline Bypass',
    subtitle: 'Trip the switch, smash the glass shield, and split through the back vault.',
    seedLabel: 'VAULT-11',
    worldTheme: 'PENTHOUSE',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 140, y: 475 },
    maxPucks: 2,
    maxBounces: 9,
    walls: [
      ...outerBounds('v8'),
      w('v8-w1', 410, 42, 410, 260, 'STEEL'),
      w('v8-laser', 410, 260, 410, 445, 'LASER_GATE', 'gate-8'),
      w('v8-w2', 410, 445, 410, 558, 'STEEL'),
      w('v8-glass', 665, 160, 665, 440, 'GLASS'),
      w('v8-m1', 110, 65, 250, 130, 'MIRROR'),
      w('v8-m2', 810, 455, 912, 365, 'MIRROR'),
    ],
    switches: [sw('v8-sw', 245, 200, 'gate-8')],
    portals: [],
    bumpers: [bumper('v8-bp', 535, 470, 22, '#F472B6')],
    splitters: [splitter('v8-sp', 595, 330)],
    magnets: [],
    targets: [
      tgt('v8-t1', 535, 345),
      tgt('v8-t2', 785, 235),
      tgt('v8-t3', 785, 395, 'CORE'),
      tgt('v8-t4', 535, 165, 'SENTINEL', { axis: 'X', range: 70, speed: 1.5, phase: 0.4 }),
    ],
    gems: [gem('v8-g1', 535, 265)],
  },

  {
    index: 12,
    name: 'The Grand Heist',
    subtitle: 'Every toy in one room: mirrors, laser switch, portal, splitter & bumper!',
    seedLabel: 'VAULT-12',
    worldTheme: 'PENTHOUSE',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 135, y: 300 },
    maxPucks: 2,
    maxBounces: 10,
    walls: [
      ...outerBounds('v10'),
      w('v10-s1', 385, 42, 385, 210, 'STEEL'),
      w('v10-laser', 385, 210, 385, 390, 'LASER_GATE', 'gate-10'),
      w('v10-s2', 385, 390, 385, 558, 'STEEL'),
      w('v10-glass1', 640, 120, 640, 480, 'GLASS'),
      w('v10-m1', 160, 52, 295, 105, 'MIRROR'),
      w('v10-m2', 805, 55, 914, 155, 'MIRROR'),
      w('v10-m3', 805, 545, 914, 445, 'MIRROR'),
    ],
    switches: [sw('v10-sw', 250, 165, 'gate-10')],
    portals: [
      portal('v10-pA', 515, 475, 'v10-pB', '#00F0FF'),
      portal('v10-pB', 780, 300, 'v10-pA', '#A855F7'),
    ],
    bumpers: [bumper('v10-bp', 515, 95, 22, '#FBBF24')],
    splitters: [splitter('v10-sp', 575, 295)],
    magnets: [],
    targets: [
      tgt('v10-t1', 515, 295),
      tgt('v10-t2', 515, 185),
      tgt('v10-t3', 745, 180),
      tgt('v10-t4', 745, 425),
      tgt('v10-t5', 855, 300, 'CORE'),
    ],
    gems: [gem('v10-g1', 515, 385), gem('v10-g2', 780, 120)],
  },

  // =========================================================================
  // WORLD 5: CRYSTAL CITADEL (Vaults 13–15)
  // =========================================================================
  {
    index: 13,
    name: 'Hall of Shards',
    subtitle: 'Shatter three frosted glass shields & split into a four-puck crystal storm!',
    seedLabel: 'VAULT-13',
    worldTheme: 'CRYSTAL_CITADEL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 120, y: 300 },
    maxPucks: 2,
    maxBounces: 10,
    walls: [
      ...outerBounds('v13'),
      // Twin chevron glass gallery panes
      w('v13-g1', 355, 115, 455, 255, 'GLASS'),
      w('v13-g2', 355, 485, 455, 345, 'GLASS'),
      w('v13-g3', 645, 165, 645, 435, 'GLASS'),
      // Obsidian center spire & angled bank mirrors
      w('v13-st1', 495, 265, 565, 300, 'STEEL'),
      w('v13-st2', 495, 335, 565, 300, 'STEEL'),
      w('v13-m1', 795, 52, 912, 165, 'MIRROR'),
      w('v13-m2', 795, 548, 912, 435, 'MIRROR'),
      w('v13-m3', 210, 52, 330, 96, 'MIRROR'),
      w('v13-m4', 210, 548, 330, 504, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [],
    splitters: [
      splitter('v13-sp1', 265, 300),
      splitter('v13-sp2', 550, 160),
      splitter('v13-sp3', 550, 440),
    ],
    magnets: [],
    targets: [
      tgt('v13-t1', 735, 155),
      tgt('v13-t2', 735, 445),
      tgt('v13-t3', 845, 300, 'CORE'),
      tgt('v13-t4', 455, 145),
      tgt('v13-t5', 455, 455),
    ],
    gems: [gem('v13-g1', 395, 300), gem('v13-g2', 740, 300)],
  },

  {
    index: 14,
    name: 'Portal Pinball',
    subtitle: 'Warp straight into a sealed neon bumper ring and bounce across patrolling drones!',
    seedLabel: 'VAULT-14',
    worldTheme: 'CRYSTAL_CITADEL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 130, y: 470 },
    maxPucks: 2,
    maxBounces: 10,
    walls: [
      ...outerBounds('v14'),
      // Fully sealed interior pinball vault wall
      w('v14-seal', 360, 42, 360, 558, 'STEEL'),
      w('v14-shelf', 625, 42, 625, 220, 'STEEL'),
      w('v14-glass', 625, 360, 625, 558, 'GLASS'),
      w('v14-m1', 790, 54, 912, 162, 'MIRROR'),
      w('v14-m2', 80, 56, 210, 128, 'MIRROR'),
    ],
    switches: [],
    portals: [
      portal('v14-pA', 245, 185, 'v14-pB', '#00F0FF'),
      portal('v14-pB', 455, 475, 'v14-pA', '#A855F7'),
    ],
    bumpers: [
      bumper('v14-bp1', 495, 240, 25, '#F472B6'),
      bumper('v14-bp2', 565, 355, 23, '#38BDF8'),
      bumper('v14-bp3', 775, 445, 25, '#FBBF24'),
    ],
    splitters: [splitter('v14-sp1', 495, 345)],
    magnets: [],
    targets: [
      tgt('v14-t1', 495, 125, 'SENTINEL', { axis: 'X', range: 65, speed: 1.4, phase: 0 }),
      tgt('v14-t2', 740, 210),
      tgt('v14-t3', 845, 315, 'CORE'),
      tgt('v14-t4', 700, 490),
    ],
    gems: [gem('v14-g1', 210, 325), gem('v14-g2', 755, 320)],
  },

  {
    index: 15,
    name: 'Orbital Slingshot',
    subtitle: 'Thread an S-curve between twin gravity wells to crack the shielded crystal core!',
    seedLabel: 'VAULT-15',
    worldTheme: 'CRYSTAL_CITADEL',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 120, y: 475 },
    maxPucks: 2,
    maxBounces: 10,
    walls: [
      ...outerBounds('v15'),
      // Staggered obsidian baffles forcing an S-curve gravity arc
      w('v15-b1', 375, 255, 375, 558, 'STEEL'),
      w('v15-b2', 635, 42, 635, 340, 'STEEL'),
      // Glass diamond cage guarding the vault core
      w('v15-gl1', 745, 195, 865, 195, 'GLASS'),
      w('v15-gl2', 745, 195, 745, 335, 'GLASS'),
      w('v15-m1', 805, 545, 914, 440, 'MIRROR'),
    ],
    switches: [],
    portals: [],
    bumpers: [bumper('v15-bp1', 845, 470, 22, '#67E8F9')],
    splitters: [],
    magnets: [
      magnet('v15-mg1', 430, 175, 170, 1680),
      magnet('v15-mg2', 580, 425, 170, 1680),
    ],
    targets: [
      tgt('v15-t1', 505, 285),
      tgt('v15-t2', 725, 435),
      tgt('v15-t3', 825, 265, 'CORE'),
      tgt('v15-t4', 755, 115),
    ],
    gems: [gem('v15-g1', 315, 185), gem('v15-g2', 685, 315)],
  },

  // =========================================================================
  // WORLD 6: OBSIDIAN SANCTUM (Vaults 16–18)
  // =========================================================================
  {
    index: 16,
    name: 'Double Lock',
    subtitle: 'Disable two separate crimson laser gates in one smooth sequence!',
    seedLabel: 'VAULT-16',
    worldTheme: 'OBSIDIAN_SANCTUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 130, y: 475 },
    maxPucks: 2,
    maxBounces: 11,
    walls: [
      ...outerBounds('v16'),
      // First laser bulkhead
      w('v16-s1', 370, 42, 370, 225, 'STEEL'),
      w('v16-l1', 370, 225, 370, 405, 'LASER_GATE', 'gate-16a'),
      w('v16-s2', 370, 405, 370, 558, 'STEEL'),
      // Second laser bulkhead
      w('v16-s3', 665, 42, 665, 190, 'STEEL'),
      w('v16-l2', 665, 190, 665, 375, 'LASER_GATE', 'gate-16b'),
      w('v16-s4', 665, 375, 665, 558, 'STEEL'),
      // Corner mirrors
      w('v16-m1', 120, 55, 275, 110, 'MIRROR'),
      w('v16-m2', 450, 545, 585, 505, 'MIRROR'),
      w('v16-m3', 805, 55, 912, 165, 'MIRROR'),
    ],
    switches: [
      sw('v16-sw1', 235, 175, 'gate-16a'),
      sw('v16-sw2', 525, 445, 'gate-16b'),
    ],
    portals: [],
    bumpers: [bumper('v16-bp1', 520, 145, 22, '#FBBF24')],
    splitters: [splitter('v16-sp1', 735, 285)],
    magnets: [],
    targets: [
      tgt('v16-t1', 515, 295),
      tgt('v16-t2', 815, 210),
      tgt('v16-t3', 815, 365),
      tgt('v16-t4', 845, 475, 'CORE'),
    ],
    gems: [gem('v16-g1', 440, 240), gem('v16-g2', 775, 285)],
  },

  {
    index: 17,
    name: 'Prism Cascade',
    subtitle: 'Bank into the upper prism crown to unleash a cascading 4-puck fan sweep!',
    seedLabel: 'VAULT-17',
    worldTheme: 'OBSIDIAN_SANCTUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 135, y: 300 },
    maxPucks: 2,
    maxBounces: 11,
    walls: [
      ...outerBounds('v17'),
      // Diamond mirror room with central steel shield blocking direct shots
      w('v17-shield', 295, 215, 295, 385, 'STEEL'),
      w('v17-m1', 150, 52, 320, 92, 'MIRROR'),
      w('v17-m2', 150, 548, 320, 508, 'MIRROR'),
      w('v17-m3', 795, 52, 914, 170, 'MIRROR'),
      w('v17-m4', 795, 548, 914, 430, 'MIRROR'),
      w('v17-g1', 555, 85, 555, 255, 'GLASS'),
      w('v17-g2', 555, 345, 555, 515, 'GLASS'),
    ],
    switches: [],
    portals: [],
    bumpers: [bumper('v17-bp1', 555, 300, 25, '#FB7185')],
    splitters: [
      splitter('v17-sp1', 420, 175),
      splitter('v17-sp2', 420, 425),
      splitter('v17-sp3', 705, 300),
    ],
    magnets: [],
    targets: [
      tgt('v17-t1', 650, 155),
      tgt('v17-t2', 650, 445),
      tgt('v17-t3', 820, 195),
      tgt('v17-t4', 820, 405),
      tgt('v17-t5', 855, 300, 'CORE'),
    ],
    gems: [gem('v17-g1', 420, 300), gem('v17-g2', 755, 130), gem('v17-g3', 755, 470)],
  },

  {
    index: 18,
    name: 'Citadel Finale',
    subtitle: 'The ultimate sanctum: mirrors, laser lock, portal, magnet, bumpers & prism split!',
    seedLabel: 'VAULT-18',
    worldTheme: 'OBSIDIAN_SANCTUM',
    width: VAULT_W,
    height: VAULT_H,
    launcher: { x: 125, y: 475 },
    maxPucks: 2,
    maxBounces: 12,
    walls: [
      ...outerBounds('v18'),
      w('v18-s1', 355, 42, 355, 200, 'STEEL'),
      w('v18-laser', 355, 200, 355, 375, 'LASER_GATE', 'gate-18'),
      w('v18-s2', 355, 375, 355, 558, 'STEEL'),
      // Glass inner sanctuary surrounding the core
      w('v18-gl1', 685, 150, 685, 450, 'GLASS'),
      w('v18-m1', 90, 55, 245, 118, 'MIRROR'),
      w('v18-m2', 795, 52, 914, 165, 'MIRROR'),
      w('v18-m3', 795, 548, 914, 435, 'MIRROR'),
    ],
    switches: [sw('v18-sw1', 220, 185, 'gate-18')],
    portals: [
      portal('v18-pA', 475, 480, 'v18-pB', '#00F0FF'),
      portal('v18-pB', 765, 130, 'v18-pA', '#A855F7'),
    ],
    bumpers: [
      bumper('v18-bp1', 495, 115, 22, '#FBBF24'),
      bumper('v18-bp2', 595, 465, 22, '#F472B6'),
    ],
    splitters: [splitter('v18-sp1', 590, 295)],
    magnets: [magnet('v18-mg1', 515, 275, 145, 1480)],
    targets: [
      tgt('v18-t1', 465, 205),
      tgt('v18-t2', 490, 385),
      tgt('v18-t3', 775, 230, 'SENTINEL', { axis: 'Y', range: 55, speed: 1.5, phase: 0.4 }),
      tgt('v18-t4', 775, 415),
      tgt('v18-t5', 860, 300, 'CORE'),
    ],
    gems: [gem('v18-g1', 435, 300), gem('v18-g2', 775, 325)],
  },
];

// Deterministic PRNG for Daily Vault & Endless procedural rooms (Vault 19+)
function createRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyDateKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyVaultSeed(): string {
  return `DAILY-${getDailyDateKey().replace(/-/g, '')}`;
}

const ALL_THEMES: VaultWorldTheme[] = [
  'MUSEUM',
  'PINBALL',
  'PRISM_LAB',
  'PENTHOUSE',
  'CRYSTAL_CITADEL',
  'OBSIDIAN_SANCTUM',
];

type ProceduralArchetype =
  | 'MIRROR_HALL'
  | 'GLASS_GALLERY'
  | 'ORBITAL_CURVE'
  | 'PORTAL_BREACH'
  | 'PINBALL_ARENA'
  | 'LASER_GAUNTLET';

const ARCHETYPE_LIST: {
  id: ProceduralArchetype;
  title: string;
  subtitle: string;
  preferredThemes: VaultWorldTheme[];
}[] = [
  {
    id: 'MIRROR_HALL',
    title: 'Mirror Hall',
    subtitle: 'Bank across angled obsidian deflectors around the central monument.',
    preferredThemes: ['MUSEUM', 'PENTHOUSE'],
  },
  {
    id: 'GLASS_GALLERY',
    title: 'Glass Gallery',
    subtitle: 'Shatter staggered crystal panes & split through dual chambers.',
    preferredThemes: ['CRYSTAL_CITADEL', 'PRISM_LAB'],
  },
  {
    id: 'ORBITAL_CURVE',
    title: 'Orbital Curve',
    subtitle: 'Slingshot around gravity wells to curve past staggered steel baffles.',
    preferredThemes: ['CRYSTAL_CITADEL', 'PRISM_LAB', 'OBSIDIAN_SANCTUM'],
  },
  {
    id: 'PORTAL_BREACH',
    title: 'Portal Breach',
    subtitle: 'Jump straight behind the sealed titanium bulkhead via warp gates.',
    preferredThemes: ['PRISM_LAB', 'OBSIDIAN_SANCTUM'],
  },
  {
    id: 'PINBALL_ARENA',
    title: 'Pinball Arena',
    subtitle: 'Chain free boing bumper deflections into a high-speed drone sweep.',
    preferredThemes: ['PINBALL', 'PENTHOUSE'],
  },
  {
    id: 'LASER_GAUNTLET',
    title: 'Laser Gauntlet',
    subtitle: 'Drop the crimson laser lock mid-flight and pierce the inner glass vault.',
    preferredThemes: ['OBSIDIAN_SANCTUM', 'MUSEUM'],
  },
];

function pointNearSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function generateProceduralVault(vaultIndex: number, seedPrefix: string): VaultDefinition {
  const seed = `${seedPrefix}-V${vaultIndex}`;
  const rng = createRng(seed);

  // Rotate cleanly across all 6 distinct architectural archetypes
  const archIndex =
    (vaultIndex - 1 + Math.floor(rng() * ARCHETYPE_LIST.length)) % ARCHETYPE_LIST.length;
  const arch = ARCHETYPE_LIST[archIndex];

  const walls: VaultWall[] = [...outerBounds(seed)];
  const switches: VaultSwitch[] = [];
  const portals: VaultPortal[] = [];
  const bumpers: VaultBumper[] = [];
  const splitters: VaultSplitter[] = [];
  const magnets: VaultMagnet[] = [];
  const targets: VaultTarget[] = [];
  const gems: VaultGem[] = [];

  const launchY = Math.round(145 + rng() * 310);
  let launcher = { x: 132, y: launchY };

  if (arch.id === 'MIRROR_HALL') {
    // Angled 4-mirror gallery with central diamond obsidian pillar + splitter
    launcher = { x: 130, y: Math.round(230 + rng() * 140) };
    const cx = Math.round(455 + rng() * 45);
    const cy = Math.round(270 + rng() * 60);
    walls.push(w(`${seed}-ob1`, cx, cy - 95, cx + 65, cy, 'STEEL'));
    walls.push(w(`${seed}-ob2`, cx + 65, cy, cx, cy + 95, 'STEEL'));
    walls.push(w(`${seed}-ob3`, cx, cy + 95, cx - 65, cy, 'STEEL'));
    walls.push(w(`${seed}-ob4`, cx - 65, cy, cx, cy - 95, 'STEEL'));
    walls.push(w(`${seed}-m1`, 175, 52, 330, 102, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 175, 548, 330, 498, 'MIRROR'));
    walls.push(w(`${seed}-m3`, 785, 52, 912, 175, 'MIRROR'));
    walls.push(w(`${seed}-m4`, 785, 548, 912, 425, 'MIRROR'));
    if (rng() > 0.35) {
      splitters.push(splitter(`${seed}-sp1`, Math.round(625 + rng() * 45), cy));
    }
    bumpers.push(bumper(`${seed}-bp1`, Math.round(285 + rng() * 40), Math.round(cy + (rng() > 0.5 ? -135 : 135)), 23, '#FBBF24'));
  } else if (arch.id === 'GLASS_GALLERY') {
    // Multi-pane shatterable frosted glass corridor + twin splitters
    launcher = { x: 125, y: 300 };
    const midX = Math.round(415 + rng() * 45);
    walls.push(w(`${seed}-g1`, midX, 110, midX + 75, 255, 'GLASS'));
    walls.push(w(`${seed}-g2`, midX, 490, midX + 75, 345, 'GLASS'));
    walls.push(w(`${seed}-div`, midX + 105, 300, 918, 300, 'STEEL'));
    walls.push(w(`${seed}-g3`, 695, 110, 695, 270, 'GLASS'));
    walls.push(w(`${seed}-g4`, 695, 330, 695, 490, 'GLASS'));
    walls.push(w(`${seed}-m1`, 795, 54, 912, 162, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 795, 546, 912, 438, 'MIRROR'));
    splitters.push(splitter(`${seed}-sp1`, Math.round(295 + rng() * 40), 300));
    if (rng() > 0.4) {
      splitters.push(splitter(`${seed}-sp2`, 605, Math.round(rng() > 0.5 ? 175 : 425)));
    }
  } else if (arch.id === 'ORBITAL_CURVE') {
    // Twin offset steel baffles + dual counter-pull gravity magnets
    const flip = rng() > 0.5;
    launcher = { x: 125, y: flip ? 145 : 455 };
    const x1 = Math.round(365 + rng() * 35);
    const x2 = Math.round(620 + rng() * 40);
    if (flip) {
      walls.push(w(`${seed}-b1`, x1, PAD, x1, 340, 'STEEL'));
      walls.push(w(`${seed}-b2`, x2, 260, x2, VAULT_H - PAD, 'STEEL'));
      magnets.push(magnet(`${seed}-mg1`, x1 + 65, 425, 165, 1620));
      magnets.push(magnet(`${seed}-mg2`, x2 - 60, 175, 160, 1580));
    } else {
      walls.push(w(`${seed}-b1`, x1, 260, x1, VAULT_H - PAD, 'STEEL'));
      walls.push(w(`${seed}-b2`, x2, PAD, x2, 340, 'STEEL'));
      magnets.push(magnet(`${seed}-mg1`, x1 + 65, 175, 165, 1620));
      magnets.push(magnet(`${seed}-mg2`, x2 - 60, 425, 160, 1580));
    }
    walls.push(w(`${seed}-gl`, 755, 160, 755, 440, 'GLASS'));
    walls.push(w(`${seed}-m1`, 800, 52, 912, 160, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 800, 548, 912, 440, 'MIRROR'));
  } else if (arch.id === 'PORTAL_BREACH') {
    // Fully sealed steel vault chamber accessed via warp portals
    const flip = rng() > 0.5;
    launcher = { x: 135, y: flip ? 165 : 435 };
    const sealX = Math.round(375 + rng() * 55);
    walls.push(w(`${seed}-seal`, sealX, PAD, sealX, VAULT_H - PAD, 'STEEL'));
    walls.push(w(`${seed}-gl`, Math.round(655 + rng() * 35), 140, Math.round(655 + rng() * 35), 460, 'GLASS'));
    walls.push(w(`${seed}-m1`, 790, 54, 912, 165, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 790, 546, 912, 435, 'MIRROR'));
    portals.push(
      portal(`${seed}-pA`, Math.round(240 + rng() * 60), flip ? 430 : 170, `${seed}-pB`, '#00F0FF'),
      portal(`${seed}-pB`, sealX + 105, flip ? 175 : 425, `${seed}-pA`, '#A855F7')
    );
    bumpers.push(bumper(`${seed}-bp1`, sealX + 150, flip ? 415 : 185, 24, '#F472B6'));
    if (rng() > 0.35) {
      splitters.push(splitter(`${seed}-sp1`, sealX + 195, 300));
    }
  } else if (arch.id === 'PINBALL_ARENA') {
    // Open neon arcade room with 3 springy bumpers + horizontal floating bar
    launcher = { x: 135, y: Math.round(420 + rng() * 65) };
    walls.push(w(`${seed}-bar`, 320, 295, 595, 295, 'STEEL'));
    walls.push(w(`${seed}-gl`, 650, 295, 918, 295, 'GLASS'));
    walls.push(w(`${seed}-m1`, 64, 130, 170, 52, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 790, 52, 905, 145, 'MIRROR'));
    walls.push(w(`${seed}-m3`, 805, 548, 912, 445, 'MIRROR'));
    bumpers.push(
      bumper(`${seed}-bp1`, 245, 265, 24, '#F472B6'),
      bumper(`${seed}-bp2`, 510, 155, 24, '#FBBF24'),
      bumper(`${seed}-bp3`, 755, 445, 25, '#38BDF8')
    );
    if (rng() > 0.5) {
      splitters.push(splitter(`${seed}-sp1`, 620, 185));
    }
  } else {
    // LASER_GAUNTLET: laser gate + amber kill switch + frosted glass inner vault
    const divX = Math.round(390 + rng() * 60);
    const gapTop = Math.round(165 + rng() * 55);
    const gapBot = gapTop + 190;
    walls.push(w(`${seed}-s1`, divX, PAD, divX, gapTop, 'STEEL'));
    walls.push(w(`${seed}-lg`, divX, gapTop, divX, gapBot, 'LASER_GATE', `${seed}-gate`));
    walls.push(w(`${seed}-s2`, divX, gapBot, divX, VAULT_H - PAD, 'STEEL'));
    switches.push(
      sw(`${seed}-sw`, Math.round(230 + rng() * 85), Math.round(135 + rng() * 320), `${seed}-gate`)
    );
    const glassX = Math.round(635 + rng() * 55);
    walls.push(w(`${seed}-gl`, glassX, 125, glassX, 475, 'GLASS'));
    walls.push(w(`${seed}-m1`, 135, 52, 275, 108, 'MIRROR'));
    walls.push(w(`${seed}-m2`, 785, 54, 912, 165, 'MIRROR'));
    walls.push(w(`${seed}-m3`, 785, 546, 912, 435, 'MIRROR'));
    if (rng() > 0.4) {
      splitters.push(splitter(`${seed}-sp1`, Math.round((divX + glassX) * 0.5), 300));
    } else {
      bumpers.push(bumper(`${seed}-bp1`, Math.round((divX + glassX) * 0.5), 455, 23, '#FBBF24'));
    }
  }

  // Safely place targets with guaranteed clearance from walls, toys, and launcher
  const targetCount = Math.min(5, 3 + Math.floor((vaultIndex - 1) / 3));
  const minX = arch.id === 'PORTAL_BREACH' ? 470 : 445;

  const isClearSpot = (cx: number, cy: number, pad = 42): boolean => {
    if (cx < minX || cx > VAULT_W - 86 || cy < 100 || cy > VAULT_H - 100) return false;
    if (Math.hypot(cx - launcher.x, cy - launcher.y) < 120) return false;
    for (const wall of walls) {
      if (pointNearSegment(cx, cy, wall.x1, wall.y1, wall.x2, wall.y2) < pad) return false;
    }
    if (targets.some((t) => Math.hypot(t.x - cx, t.y - cy) < 78)) return false;
    if (splitters.some((sp) => Math.hypot(sp.x - cx, sp.y - cy) < 64)) return false;
    if (magnets.some((mg) => Math.hypot(mg.x - cx, mg.y - cy) < 68)) return false;
    if (bumpers.some((bp) => Math.hypot(bp.x - cx, bp.y - cy) < 68)) return false;
    if (portals.some((pt) => Math.hypot(pt.x - cx, pt.y - cy) < 66)) return false;
    if (switches.some((s) => Math.hypot(s.x - cx, s.y - cy) < 58)) return false;
    return true;
  };

  for (let i = 0; i < targetCount; i++) {
    let tx = 580 + i * 55;
    let ty = 170 + (i % 3) * 125;
    for (let attempt = 0; attempt < 60; attempt++) {
      const cx = Math.round(minX + rng() * (VAULT_W - 95 - minX));
      const cy = Math.round(112 + rng() * (VAULT_H - 224));
      if (isClearSpot(cx, cy, 40)) {
        tx = cx;
        ty = cy;
        break;
      }
    }
    const isLast = i === targetCount - 1;
    const moves = !isLast && rng() > 0.62 && arch.id !== 'ORBITAL_CURVE';
    targets.push(
      tgt(
        `${seed}-t${i}`,
        tx,
        ty,
        isLast ? 'CORE' : 'SENTINEL',
        moves
          ? { axis: rng() > 0.5 ? 'Y' : 'X', range: 46, speed: 1.45, phase: rng() * Math.PI * 2 }
          : undefined
      )
    );
  }

  // Place 1–2 collectible bonus gems in clear pockets
  const gemCount = vaultIndex >= 3 ? 2 : 1;
  for (let g = 0; g < gemCount; g++) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const gx = Math.round(330 + rng() * 510);
      const gy = Math.round(115 + rng() * 370);
      if (
        isClearSpot(gx, gy, 32) &&
        !gems.some((existing) => Math.hypot(existing.x - gx, existing.y - gy) < 85)
      ) {
        gems.push(gem(`${seed}-g${g}`, gx, gy));
        break;
      }
    }
  }

  const themePool = arch.preferredThemes.length > 0 ? arch.preferredThemes : ALL_THEMES;
  const worldTheme = themePool[Math.floor(rng() * themePool.length) % themePool.length];
  const isDaily = seedPrefix.startsWith('DAILY');

  return {
    index: vaultIndex,
    name: isDaily ? `Daily ${arch.title} #${vaultIndex}` : `${arch.title} #${vaultIndex}`,
    subtitle: arch.subtitle,
    seedLabel: seed,
    worldTheme,
    width: VAULT_W,
    height: VAULT_H,
    launcher,
    maxPucks: 2,
    maxBounces: 10,
    walls,
    switches,
    portals,
    bumpers,
    splitters,
    magnets,
    targets,
    gems,
  };
}

export function getVaultForStage(mode: 'CAMPAIGN' | 'DAILY', stageNum: number): VaultDefinition {
  if (mode === 'DAILY') {
    return generateProceduralVault(stageNum, getDailyVaultSeed());
  }
  if (stageNum >= 1 && stageNum <= HANDCRAFTED_VAULTS.length) {
    return cloneVault(HANDCRAFTED_VAULTS[stageNum - 1]);
  }
  return generateProceduralVault(stageNum, 'ENDLESS-HEIST');
}

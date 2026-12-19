import {
  FLOOR_Y,
  PieceKind,
  StackPieceSpec,
  VaultSaveProfile,
  VaultStageSpec,
} from './types';

export const VAULT_PROFILE_KEY = 'gamepad_ricochet_vault_profile_v1';
export const VAULT_BEST_KEY = 'gamepad_ricochet_vault_best';

const DEG = Math.PI / 180;

/** Helper to stack a clean glass-and-target tower upward from a base Y (defaults to vault floor) */
function buildStackTower(
  centerX: number,
  baseY: number,
  tiers: Array<{
    pillarH: number;
    spanW: number;
    pillarKind?: PieceKind;
    beamKind?: PieceKind;
    centerTarget?: boolean;
    sideTargets?: boolean;
    topTarget?: boolean;
  }>
): StackPieceSpec[] {
  const out: StackPieceSpec[] = [];
  let y = baseY;

  for (const t of tiers) {
    const pW = 22;
    const beamH = 20;
    const pKind = t.pillarKind ?? 'glass';
    const bKind = t.beamKind ?? 'glass';

    // Left and right vertical pillars
    const halfSpan = t.spanW * 0.5 - pW * 0.5;
    out.push({ kind: pKind, x: centerX - halfSpan, y: y - t.pillarH * 0.5, w: pW, h: t.pillarH });
    out.push({ kind: pKind, x: centerX + halfSpan, y: y - t.pillarH * 0.5, w: pW, h: t.pillarH });

    if (t.centerTarget) {
      out.push({ kind: 'target', x: centerX, y: y - 24, w: 42, h: 42 });
    }
    if (t.sideTargets) {
      out.push({ kind: 'target', x: centerX - halfSpan - 36, y: y - 22, w: 38, h: 38 });
      out.push({ kind: 'target', x: centerX + halfSpan + 36, y: y - 22, w: 38, h: 38 });
    }

    // Horizontal lintel beam resting cleanly atop both pillars
    y -= t.pillarH;
    out.push({ kind: bKind, x: centerX, y: y - beamH * 0.5, w: t.spanW + 18, h: beamH });
    y -= beamH;

    if (t.topTarget) {
      out.push({ kind: 'target', x: centerX, y: y - 23, w: 44, h: 44 });
    }
  }

  return out;
}

export const RICOCHET_VAULT_STAGES: VaultStageSpec[] = [
  {
    id: 'vault-01',
    index: 0,
    name: 'First Bank Shot',
    subtitle: 'Steel Barrier · Ceiling Bumper',
    tip: 'Drag to aim off the angled ceiling bumper! Every wall or bumper bounce doubles your ball size & mass.',
    launcher: { x: 150, y: 545 },
    starThresholds: [1600, 3400, 5600],
    steelWalls: [
      { x: 560, y: FLOOR_Y - 190, w: 34, h: 380 },
    ],
    bumpers: [
      { x: 575, y: 120, length: 240, angle: 12 * DEG, accent: 'cyan' },
      { x: 1185, y: 260, length: 190, angle: 76 * DEG, accent: 'amber' },
    ],
    pieces: [
      ...buildStackTower(885, FLOOR_Y, [
        { pillarH: 105, spanW: 155, centerTarget: true },
        { pillarH: 95, spanW: 135, centerTarget: true },
        { pillarH: 85, spanW: 110, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-02',
    index: 1,
    name: 'Triple Ricochet',
    subtitle: '3-Bounce Wrecking Ball Setup',
    tip: 'Bounce Floor -> Ceiling -> Back Bumper to swell into an 8× WRECKING BALL before smashing the crystal stack!',
    launcher: { x: 145, y: 360 },
    starThresholds: [2200, 4800, 7800],
    steelWalls: [
      { x: 605, y: FLOOR_Y - 220, w: 34, h: 440 },
    ],
    bumpers: [
      { x: 350, y: FLOOR_Y - 40, length: 195, angle: -18 * DEG, accent: 'cyan' },
      { x: 585, y: 112, length: 235, angle: 14 * DEG, accent: 'amber' },
      { x: 1180, y: 255, length: 215, angle: 72 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(900, FLOOR_Y, [
        { pillarH: 110, spanW: 180, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 95, spanW: 150, centerTarget: true },
        { pillarH: 85, spanW: 120, centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-03',
    index: 2,
    name: 'The Mail Slot',
    subtitle: 'Thread Tiny Marble · Expand Inside',
    tip: 'Only a tiny 1× marble fits through the narrow steel slit! Slip inside, hit the rear angled bumper, and expand into a giant ball!',
    launcher: { x: 150, y: 420 },
    starThresholds: [2400, 5000, 8200],
    steelWalls: [
      { x: 590, y: 175, w: 34, h: 295 },
      { x: 590, y: FLOOR_Y - 130, w: 34, h: 260 },
    ],
    bumpers: [
      { x: 1175, y: 310, length: 230, angle: 72 * DEG, accent: 'cyan' },
      { x: 920, y: 112, length: 240, angle: -14 * DEG, accent: 'amber' },
      { x: 340, y: 135, length: 185, angle: 22 * DEG, accent: 'emerald' },
    ],
    pieces: [
      ...buildStackTower(825, FLOOR_Y, [
        { pillarH: 105, spanW: 150, centerTarget: true },
        { pillarH: 92, spanW: 125, centerTarget: true },
      ]),
      ...buildStackTower(1025, FLOOR_Y, [
        { pillarH: 105, spanW: 145, centerTarget: true },
        { pillarH: 90, spanW: 115, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-04',
    index: 3,
    name: 'Pinball Chute',
    subtitle: 'Rapid Zig-Zag Growth Corridor',
    tip: 'Fire into the angled bumper chute on the left to hit 8× WRECKING BALL velocity before plowing horizontally into the glass wall!',
    launcher: { x: 145, y: 580 },
    starThresholds: [2800, 5800, 9200],
    steelWalls: [
      { x: 565, y: 210, w: 34, h: 365 },
      { x: 565, y: FLOOR_Y - 75, w: 34, h: 150 },
    ],
    bumpers: [
      { x: 145, y: 155, length: 195, angle: -34 * DEG, accent: 'cyan' },
      { x: 430, y: 145, length: 190, angle: 34 * DEG, accent: 'amber' },
      { x: 330, y: 455, length: 210, angle: -22 * DEG, accent: 'magenta' },
      { x: 1180, y: 410, length: 220, angle: 82 * DEG, accent: 'emerald' },
    ],
    pieces: [
      ...buildStackTower(790, FLOOR_Y, [
        { pillarH: 105, spanW: 140, centerTarget: true },
        { pillarH: 95, spanW: 120, centerTarget: true },
      ]),
      ...buildStackTower(995, FLOOR_Y, [
        { pillarH: 105, spanW: 145, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 95, spanW: 125, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-05',
    index: 4,
    name: 'Twin Bunkers',
    subtitle: 'Dual Steel Shields · High Lob',
    tip: 'Two armored steel walls protect separate glass stacks. Bank off the upper skylight bumpers to drop a giant ball across both!',
    launcher: { x: 140, y: 565 },
    starThresholds: [2600, 5600, 9000],
    steelWalls: [
      { x: 470, y: FLOOR_Y - 170, w: 32, h: 340 },
      { x: 840, y: FLOOR_Y - 155, w: 32, h: 310 },
    ],
    bumpers: [
      { x: 470, y: 110, length: 225, angle: 16 * DEG, accent: 'cyan' },
      { x: 880, y: 120, length: 220, angle: 10 * DEG, accent: 'amber' },
      { x: 1190, y: 310, length: 220, angle: 78 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(655, FLOOR_Y, [
        { pillarH: 100, spanW: 140, centerTarget: true },
        { pillarH: 88, spanW: 118, topTarget: true },
      ]),
      ...buildStackTower(1030, FLOOR_Y, [
        { pillarH: 105, spanW: 150, centerTarget: true },
        { pillarH: 92, spanW: 125, centerTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-06',
    index: 5,
    name: 'The Underpass',
    subtitle: 'Low Steel Roof · Floor Ramp',
    tip: 'A low steel bulkhead blocks high arcs. Bounce under the wall off the floor ramp to rocket upward into the elevated glass deck!',
    launcher: { x: 145, y: 475 },
    starThresholds: [2500, 5400, 8600],
    steelWalls: [
      { x: 520, y: 245, w: 36, h: 430 },
      { x: 935, y: FLOOR_Y - 210, w: 320, h: 28 },
    ],
    bumpers: [
      { x: 530, y: FLOOR_Y - 38, length: 220, angle: -24 * DEG, accent: 'cyan' },
      { x: 1185, y: 300, length: 210, angle: 76 * DEG, accent: 'amber' },
      { x: 845, y: 108, length: 220, angle: -10 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(920, FLOOR_Y - 224, [
        { pillarH: 95, spanW: 165, centerTarget: true },
        { pillarH: 85, spanW: 135, centerTarget: true, topTarget: true },
      ]),
      { kind: 'glass', x: 830, y: FLOOR_Y - 52, w: 24, h: 104 },
      { kind: 'target', x: 935, y: FLOOR_Y - 26, w: 46, h: 46 },
      { kind: 'glass', x: 1040, y: FLOOR_Y - 52, w: 24, h: 104 },
    ],
  },
  {
    id: 'vault-07',
    index: 6,
    name: 'Glass Cathedral',
    subtitle: 'Tall 4-Tier Crystal Spire',
    tip: 'Charge up 3 bounces off the arched bumpers to send an 8× Wrecking Ball straight through the cathedral base pillars!',
    launcher: { x: 145, y: 550 },
    starThresholds: [3200, 6800, 10800],
    steelWalls: [
      { x: 545, y: FLOOR_Y - 215, w: 36, h: 430 },
    ],
    bumpers: [
      { x: 310, y: 165, length: 195, angle: -26 * DEG, accent: 'cyan' },
      { x: 645, y: 105, length: 230, angle: 16 * DEG, accent: 'amber' },
      { x: 1180, y: 240, length: 230, angle: 70 * DEG, accent: 'magenta' },
      { x: 1180, y: 525, length: 185, angle: 104 * DEG, accent: 'emerald' },
    ],
    pieces: [
      ...buildStackTower(890, FLOOR_Y, [
        { pillarH: 102, spanW: 210, pillarKind: 'crystal', centerTarget: true, sideTargets: true },
        { pillarH: 92, spanW: 175, centerTarget: true },
        { pillarH: 86, spanW: 140, centerTarget: true },
        { pillarH: 78, spanW: 105, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-08',
    index: 7,
    name: 'Shatter Well',
    subtitle: 'Armored Chimney Drop',
    tip: 'Targets sit deep inside a twin-walled steel well. Bank off the left and right upper bumpers to drop a massive wrecking ball down the chute!',
    launcher: { x: 140, y: 530 },
    starThresholds: [2600, 5600, 9000],
    steelWalls: [
      { x: 690, y: FLOOR_Y - 205, w: 34, h: 410 },
      { x: 1070, y: FLOOR_Y - 205, w: 34, h: 410 },
    ],
    bumpers: [
      { x: 430, y: 135, length: 215, angle: 24 * DEG, accent: 'cyan' },
      { x: 880, y: 100, length: 250, angle: 4 * DEG, accent: 'amber' },
      { x: 1185, y: 175, length: 180, angle: 56 * DEG, accent: 'magenta', boost: 1.26 },
    ],
    pieces: [
      ...buildStackTower(880, FLOOR_Y, [
        { pillarH: 105, spanW: 195, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 95, spanW: 165, centerTarget: true },
        { pillarH: 85, spanW: 135, centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-09',
    index: 8,
    name: 'Diamond Bunker',
    subtitle: 'Angled Steel Shield · Wing Bumpers',
    tip: 'An angled steel roof deflects high drops. Ricochet off the floor wedge and back-wall bumper to strike cleanly from behind!',
    launcher: { x: 140, y: 465 },
    starThresholds: [2800, 6000, 9600],
    steelWalls: [
      { x: 590, y: 350, w: 34, h: 250, angle: 34 * DEG },
      { x: 590, y: 545, w: 34, h: 210, angle: -24 * DEG },
    ],
    bumpers: [
      { x: 355, y: 120, length: 205, angle: 18 * DEG, accent: 'cyan' },
      { x: 890, y: 115, length: 225, angle: 16 * DEG, accent: 'amber' },
      { x: 1185, y: 375, length: 235, angle: 78 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(935, FLOOR_Y, [
        { pillarH: 110, spanW: 185, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 95, spanW: 155, centerTarget: true },
        { pillarH: 85, spanW: 120, centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-10',
    index: 9,
    name: 'Crystal Fortress',
    subtitle: 'Reinforced Crystal Slabs · 8× Needed',
    tip: 'Thick violet crystal beams resist tiny marbles. Chain 3 bounces first—an 8× Wrecking Ball shatters reinforced crystal on impact!',
    launcher: { x: 145, y: 565 },
    starThresholds: [3400, 7200, 11500],
    steelWalls: [
      { x: 550, y: FLOOR_Y - 210, w: 36, h: 420 },
    ],
    bumpers: [
      { x: 265, y: 145, length: 195, angle: -28 * DEG, accent: 'cyan' },
      { x: 595, y: 105, length: 220, angle: 18 * DEG, accent: 'amber' },
      { x: 1185, y: 295, length: 235, angle: 74 * DEG, accent: 'magenta', boost: 1.26 },
      { x: 370, y: FLOOR_Y - 38, length: 185, angle: -18 * DEG, accent: 'emerald', boost: 1.28 },
    ],
    pieces: [
      ...buildStackTower(885, FLOOR_Y, [
        { pillarH: 110, spanW: 205, pillarKind: 'crystal', beamKind: 'crystal', centerTarget: true },
        { pillarH: 98, spanW: 170, pillarKind: 'crystal', beamKind: 'glass', centerTarget: true },
        { pillarH: 88, spanW: 135, pillarKind: 'glass', beamKind: 'crystal', centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-11',
    index: 10,
    name: 'Domino Gallery',
    subtitle: 'Long Crystal Row · Kinetic Chain',
    tip: 'Bank a 4× or 8× Wrecking Ball over the steel blast wall into the front column and watch the entire crystal gallery collapse like dominoes!',
    launcher: { x: 135, y: 560 },
    starThresholds: [3200, 6800, 10800],
    steelWalls: [
      { x: 440, y: FLOOR_Y - 195, w: 34, h: 390 },
    ],
    bumpers: [
      { x: 430, y: 112, length: 230, angle: 18 * DEG, accent: 'cyan' },
      { x: 1185, y: 330, length: 230, angle: 82 * DEG, accent: 'amber' },
      { x: 255, y: 310, length: 170, angle: -62 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(615, FLOOR_Y, [
        { pillarH: 130, spanW: 105, centerTarget: true },
        { pillarH: 100, spanW: 90, topTarget: true },
      ]),
      ...buildStackTower(805, FLOOR_Y, [
        { pillarH: 130, spanW: 105, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 100, spanW: 90, topTarget: true },
      ]),
      ...buildStackTower(995, FLOOR_Y, [
        { pillarH: 130, spanW: 105, centerTarget: true },
        { pillarH: 100, spanW: 90, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-12',
    index: 11,
    name: 'Mirror Funnel',
    subtitle: 'V-Bumper Accelerator · Hyper Smash',
    tip: 'Thread the upper V-funnel of angled bumpers to stack 3 instant ricochets and drop a blazing 8× Wrecking Ball through the glass roof!',
    launcher: { x: 145, y: 550 },
    starThresholds: [3400, 7200, 11400],
    steelWalls: [
      { x: 525, y: FLOOR_Y - 230, w: 36, h: 460 },
      { x: 1110, y: FLOOR_Y - 165, w: 32, h: 330 },
    ],
    bumpers: [
      { x: 560, y: 118, length: 205, angle: 28 * DEG, accent: 'cyan' },
      { x: 940, y: 118, length: 205, angle: -28 * DEG, accent: 'amber' },
      { x: 750, y: 74, length: 195, angle: 0, accent: 'magenta', boost: 1.28 },
    ],
    pieces: [
      ...buildStackTower(818, FLOOR_Y, [
        { pillarH: 108, spanW: 215, pillarKind: 'crystal', beamKind: 'crystal', centerTarget: true, sideTargets: true },
        { pillarH: 95, spanW: 175, centerTarget: true },
        { pillarH: 85, spanW: 135, centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-13',
    index: 12,
    name: 'Crossfire Baffles',
    subtitle: 'Staggered Steel Maze · Precision Bank',
    tip: 'Two staggered steel baffles force a clever S-curve bank shot. Use the multi-bounce trajectory preview to nail the gap!',
    launcher: { x: 135, y: 215 },
    starThresholds: [3200, 6800, 10800],
    steelWalls: [
      { x: 460, y: 215, w: 34, h: 375 },
      { x: 710, y: FLOOR_Y - 205, w: 34, h: 410 },
    ],
    bumpers: [
      { x: 455, y: FLOOR_Y - 38, length: 225, angle: -18 * DEG, accent: 'cyan' },
      { x: 705, y: 108, length: 235, angle: 16 * DEG, accent: 'amber' },
      { x: 1185, y: 310, length: 235, angle: 76 * DEG, accent: 'magenta' },
    ],
    pieces: [
      ...buildStackTower(965, FLOOR_Y, [
        { pillarH: 110, spanW: 195, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 95, spanW: 165, beamKind: 'crystal', centerTarget: true },
        { pillarH: 88, spanW: 130, centerTarget: true, topTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-14',
    index: 13,
    name: 'Sky Vault',
    subtitle: 'Elevated Steel Shelf · Two-Story Stack',
    tip: 'One target hides beneath the steel shelf while a crystal shrine sits above it. Use both lower and upper bumpers!',
    launcher: { x: 145, y: 550 },
    starThresholds: [3500, 7400, 11800],
    steelWalls: [
      { x: 525, y: FLOOR_Y - 195, w: 34, h: 390 },
      { x: 905, y: FLOOR_Y - 235, w: 325, h: 28 },
    ],
    bumpers: [
      { x: 520, y: 105, length: 235, angle: 14 * DEG, accent: 'cyan' },
      { x: 1188, y: 225, length: 190, angle: 72 * DEG, accent: 'amber' },
      { x: 1188, y: 520, length: 195, angle: 108 * DEG, accent: 'magenta' },
      { x: 295, y: 200, length: 170, angle: -34 * DEG, accent: 'emerald' },
    ],
    pieces: [
      ...buildStackTower(905, FLOOR_Y - 249, [
        { pillarH: 98, spanW: 175, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 84, spanW: 135, centerTarget: true, topTarget: true },
      ]),
      ...buildStackTower(905, FLOOR_Y, [
        { pillarH: 105, spanW: 175, centerTarget: true },
      ]),
    ],
  },
  {
    id: 'vault-15',
    index: 14,
    name: 'Grand Sovereign Vault',
    subtitle: 'Boss Fortress · Maximum Kinetic Carnage',
    tip: 'The ultimate bank-shot vault! Thread the ceiling bumpers to unleash an 8× Wrecking Ball straight through the twin crystal palace!',
    launcher: { x: 140, y: 560 },
    starThresholds: [4500, 9200, 14500],
    steelWalls: [
      { x: 475, y: FLOOR_Y - 220, w: 36, h: 440 },
      { x: 475, y: 120, w: 36, h: 110 },
    ],
    bumpers: [
      { x: 265, y: 165, length: 195, angle: -28 * DEG, accent: 'cyan' },
      { x: 655, y: 104, length: 230, angle: 16 * DEG, accent: 'amber' },
      { x: 1035, y: 108, length: 220, angle: -18 * DEG, accent: 'magenta', boost: 1.26 },
      { x: 1188, y: 360, length: 240, angle: 82 * DEG, accent: 'emerald', boost: 1.28 },
    ],
    pieces: [
      ...buildStackTower(735, FLOOR_Y, [
        { pillarH: 108, spanW: 165, pillarKind: 'crystal', beamKind: 'crystal', centerTarget: true },
        { pillarH: 94, spanW: 140, centerTarget: true },
        { pillarH: 84, spanW: 112, topTarget: true },
      ]),
      ...buildStackTower(995, FLOOR_Y, [
        { pillarH: 108, spanW: 175, pillarKind: 'crystal', beamKind: 'crystal', centerTarget: true },
        { pillarH: 94, spanW: 145, pillarKind: 'crystal', centerTarget: true },
        { pillarH: 84, spanW: 115, centerTarget: true, topTarget: true },
      ]),
    ],
  },
];

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function generateSeededVault(
  seed: number,
  wave: number,
  name: string,
  subtitle: string
): VaultStageSpec {
  const rng = makeRng(seed);
  const wallX = 480 + Math.round(rng() * 110);
  const wallH = 340 + Math.round(rng() * 110);
  const launcherY = 380 + Math.round(rng() * 185);
  const dualTowers = wave >= 3 && rng() > 0.42;

  const steelWalls = [{ x: wallX, y: FLOOR_Y - wallH * 0.5, w: 34, h: wallH }];
  if (wave >= 4 && rng() > 0.5) {
    steelWalls.push({ x: wallX, y: 110, w: 34, h: 120 });
  }

  const bumpers = [
    {
      x: wallX + Math.round((rng() - 0.3) * 120),
      y: 108 + Math.round(rng() * 26),
      length: 225,
      angle: (10 + rng() * 14) * DEG,
      accent: 'cyan' as const,
    },
    {
      x: 1182,
      y: 255 + Math.round(rng() * 130),
      length: 225,
      angle: (72 + rng() * 14) * DEG,
      accent: 'amber' as const,
    },
    {
      x: 280 + Math.round(rng() * 110),
      y: FLOOR_Y - 40,
      length: 195,
      angle: -(16 + rng() * 10) * DEG,
      accent: 'magenta' as const,
      boost: 1.26,
    },
  ];

  const pieces: StackPieceSpec[] = [];
  const useCrystal = wave >= 2;
  if (dualTowers) {
    pieces.push(
      ...buildStackTower(wallX + 215, FLOOR_Y, [
        { pillarH: 105, spanW: 150, pillarKind: useCrystal ? 'crystal' : 'glass', centerTarget: true },
        { pillarH: 90, spanW: 125, topTarget: true },
      ]),
      ...buildStackTower(wallX + 435, FLOOR_Y, [
        { pillarH: 105, spanW: 155, pillarKind: useCrystal ? 'crystal' : 'glass', centerTarget: true },
        { pillarH: 90, spanW: 125, centerTarget: true, topTarget: true },
      ])
    );
  } else {
    pieces.push(
      ...buildStackTower(wallX + 315, FLOOR_Y, [
        { pillarH: 108, spanW: 185, pillarKind: useCrystal ? 'crystal' : 'glass', centerTarget: true },
        { pillarH: 95, spanW: 155, beamKind: wave >= 4 ? 'crystal' : 'glass', centerTarget: true },
        { pillarH: 85, spanW: 125, centerTarget: true, topTarget: true },
      ])
    );
  }

  const baseTarget = dualTowers ? 3400 : 2500;
  return {
    id: `vault-seed-${seed}-${wave}`,
    index: wave - 1,
    name,
    subtitle,
    tip: 'Bank off angled bumpers to double mass up to 8× Wrecking Ball for huge kinetic damage!',
    launcher: { x: 145, y: launcherY },
    starThresholds: [baseTarget, Math.round(baseTarget * 2.1), Math.round(baseTarget * 3.3)],
    steelWalls,
    bumpers,
    pieces,
  };
}

export function generateDailyVault(): VaultStageSpec {
  const key = getTodayDateKey();
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return generateSeededVault(hash >>> 0, 4, `Daily Vault · ${key}`, 'Seeded 3-Ball Bank-Shot Challenge');
}

export function generateEndlessVault(wave: number): VaultStageSpec {
  return generateSeededVault(
    (wave * 6151 + 918273) >>> 0,
    wave,
    `Endless Vault #${wave}`,
    wave >= 4 ? 'Armored Crystal Stack' : 'Procedural Bank-Shot Vault'
  );
}

export const DEFAULT_VAULT_PROFILE: VaultSaveProfile = {
  bestScore: 0,
  bestSingleVaultDamage: 0,
  bestEndlessWave: 0,
  unlockedStage: 0,
  starsByStage: {},
  dailyBestDate: '',
  dailyBestScore: 0,
};

export function loadVaultProfile(): VaultSaveProfile {
  try {
    const raw = localStorage.getItem(VAULT_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_VAULT_PROFILE };
    const p = JSON.parse(raw) as Partial<VaultSaveProfile>;
    return {
      bestScore: Number.isFinite(p.bestScore) ? Number(p.bestScore) : 0,
      bestSingleVaultDamage: Number.isFinite(p.bestSingleVaultDamage)
        ? Number(p.bestSingleVaultDamage)
        : 0,
      bestEndlessWave: Number.isFinite(p.bestEndlessWave) ? Number(p.bestEndlessWave) : 0,
      unlockedStage: Number.isFinite(p.unlockedStage)
        ? Math.max(0, Math.min(RICOCHET_VAULT_STAGES.length - 1, Math.floor(Number(p.unlockedStage))))
        : 0,
      starsByStage: p.starsByStage && typeof p.starsByStage === 'object' ? { ...p.starsByStage } : {},
      dailyBestDate: typeof p.dailyBestDate === 'string' ? p.dailyBestDate : '',
      dailyBestScore: Number.isFinite(p.dailyBestScore) ? Number(p.dailyBestScore) : 0,
    };
  } catch {
    return { ...DEFAULT_VAULT_PROFILE };
  }
}

export function saveVaultProfile(profile: VaultSaveProfile): void {
  try {
    localStorage.setItem(VAULT_PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(VAULT_BEST_KEY, String(profile.bestScore));
  } catch {
    // ignore storage errors
  }
}

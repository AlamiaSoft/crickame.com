import {
  generateLetterClassicStage,
  generateLetterPuzzleStage,
} from './letterTables';
import {
  BALL_R,
  DEFAULT_STUDIO_SETTINGS,
  PoolSaveData,
  StageDefinition,
  StudioVisualSettings,
  TABLE_BAIZE_PRESETS,
  TableBaizePresetId,
} from './types';

export const CAMPAIGN_WORLDS = [
  'Geometric Classics',
  'Bumper Arcade',
  'Portal Dimensions',
  'Moving Mazes',
  'Letter Legends',
] as const;

export const CAMPAIGN_STAGES: StageDefinition[] = [
  // === STAGES 1–10: Exact Campaign Pack from Specification ===
  {
    stageId: 1,
    title: 'First Bank',
    world: 'Geometric Classics',
    mode: 'puzzle_8ball',
    parShots: 3,
    starThresholds: [3, 2, 1],
    theme: { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 120],
          [980, 120],
          [980, 560],
          [120, 560],
        ],
      },
    ],
    pockets: [
      { x: 128, y: 128, r: 26, type: 'standard' },
      { x: 972, y: 128, r: 26, type: 'standard' },
      { x: 972, y: 552, r: 26, type: 'standard' },
      { x: 128, y: 552, r: 26, type: 'standard' },
    ],
    mechanics: [],
    balls: [
      { num: 0, x: 260, y: 340 },
      { num: 1, x: 620, y: 240 },
      { num: 2, x: 620, y: 440 },
      { num: 8, x: 820, y: 340 },
    ],
    hint: 'Clear balls 1 and 2 first, then sink the 8-Ball last.',
  },
  {
    stageId: 2,
    title: 'The L-Bend',
    world: 'Geometric Classics',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#1e3a8a', rail: '#334155', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [140, 100],
          [560, 100],
          [560, 340],
          [960, 340],
          [960, 580],
          [140, 580],
        ],
      },
    ],
    pockets: [
      { x: 148, y: 108, r: 26, type: 'standard' },
      { x: 552, y: 108, r: 26, type: 'standard' },
      { x: 952, y: 348, r: 26, type: 'standard' },
      { x: 952, y: 572, r: 26, type: 'standard' },
      { x: 148, y: 572, r: 26, type: 'standard' },
    ],
    mechanics: [{ type: 'bumper', x: 490, y: 410, r: 22, restitution: 1.15 }],
    balls: [
      { num: 0, x: 340, y: 190 },
      { num: 3, x: 340, y: 450 },
      { num: 4, x: 720, y: 460 },
      { num: 8, x: 860, y: 460 },
    ],
    hint: 'Use the corner bumper or cushion English to turn around the L-bend.',
  },
  {
    stageId: 3,
    title: 'Donut Orbit',
    world: 'Geometric Classics',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 2],
    theme: { felt: '#065f46', rail: '#4c1d95', accent: '#a78bfa' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 100],
          [990, 100],
          [990, 580],
          [110, 580],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [360, 240],
          [740, 240],
          [740, 440],
          [360, 440],
        ],
      },
    ],
    pockets: [
      { x: 118, y: 108, r: 26, type: 'standard' },
      { x: 550, y: 104, r: 24, type: 'standard' },
      { x: 982, y: 108, r: 26, type: 'standard' },
      { x: 982, y: 572, r: 26, type: 'standard' },
      { x: 550, y: 576, r: 24, type: 'standard' },
      { x: 118, y: 572, r: 26, type: 'standard' },
    ],
    mechanics: [],
    balls: [
      { num: 0, x: 235, y: 340 },
      { num: 5, x: 550, y: 170 },
      { num: 6, x: 550, y: 510 },
      { num: 7, x: 865, y: 260 },
      { num: 8, x: 865, y: 420 },
    ],
    hint: 'Orbit the central island using top and bottom lanes.',
  },
  {
    stageId: 4,
    title: 'Pinball Diamond',
    world: 'Bumper Arcade',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#701a75', rail: '#1e293b', accent: '#f43f5e' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [550, 100],
          [1000, 340],
          [550, 610],
          [100, 340],
        ],
      },
    ],
    pockets: [
      { x: 550, y: 104, r: 26, type: 'standard' },
      { x: 988, y: 340, r: 26, type: 'standard' },
      { x: 550, y: 598, r: 26, type: 'standard' },
      { x: 112, y: 340, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'bumper', x: 450, y: 270, r: 24, restitution: 1.3 },
      { type: 'bumper', x: 450, y: 410, r: 24, restitution: 1.3 },
      { type: 'bumper', x: 650, y: 340, r: 28, restitution: 1.35 },
    ],
    balls: [
      { num: 0, x: 260, y: 340 },
      { num: 9, x: 550, y: 210 },
      { num: 10, x: 550, y: 470 },
      { num: 8, x: 800, y: 340 },
    ],
    hint: 'High-restitution bumpers can slingshot balls across the diamond!',
  },
  {
    stageId: 5,
    title: 'Hourglass Bottleneck',
    world: 'Bumper Arcade',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#0f766e', rail: '#3f2e21', accent: '#fbbf24' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 110],
          [460, 110],
          [510, 285],
          [590, 285],
          [640, 110],
          [990, 110],
          [990, 570],
          [640, 570],
          [590, 395],
          [510, 395],
          [460, 570],
          [110, 570],
        ],
      },
    ],
    pockets: [
      { x: 118, y: 118, r: 26, type: 'standard' },
      { x: 982, y: 118, r: 26, type: 'standard' },
      { x: 982, y: 562, r: 26, type: 'standard' },
      { x: 118, y: 562, r: 26, type: 'standard' },
      { x: 455, y: 118, r: 24, type: 'hazard' },
      { x: 455, y: 562, r: 24, type: 'hazard' },
    ],
    mechanics: [{ type: 'boost', x: 500, y: 325, w: 100, h: 30, vx: 550, vy: 0 }],
    balls: [
      { num: 0, x: 240, y: 340 },
      { num: 1, x: 380, y: 340 },
      { num: 2, x: 760, y: 240 },
      { num: 3, x: 760, y: 440 },
      { num: 8, x: 860, y: 340 },
    ],
    hint: 'Thread the boost bridge while dodging the red skull hazards!',
  },
  {
    stageId: 6,
    title: 'Twin Chambers',
    world: 'Portal Dimensions',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#312e81', rail: '#1e1b4b', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 120],
          [500, 120],
          [500, 560],
          [110, 560],
        ],
      },
      {
        winding: 'CCW',
        vertices: [
          [600, 120],
          [990, 120],
          [990, 560],
          [600, 560],
        ],
      },
    ],
    pockets: [
      { x: 118, y: 128, r: 26, type: 'standard' },
      { x: 118, y: 552, r: 26, type: 'standard' },
      { x: 982, y: 128, r: 26, type: 'standard' },
      { x: 982, y: 552, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'p1', x: 410, y: 230, r: 25, targetId: 'p2', color: '#38bdf8' },
      { type: 'portal', id: 'p2', x: 690, y: 450, r: 25, targetId: 'p1', color: '#f472b6' },
    ],
    balls: [
      { num: 0, x: 220, y: 230 },
      { num: 11, x: 790, y: 340 },
      { num: 12, x: 850, y: 250 },
      { num: 8, x: 890, y: 190 },
    ],
    hint: 'Fire through the cyan portal to warp into the second island preserving your velocity!',
  },
  {
    stageId: 7,
    title: 'Ice Vault',
    world: 'Portal Dimensions',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#0c4a6e', rail: '#334155', accent: '#7dd3fc' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 110],
          [980, 110],
          [980, 570],
          [120, 570],
        ],
      },
    ],
    pockets: [
      { x: 972, y: 118, r: 26, type: 'standard' },
      { x: 972, y: 562, r: 26, type: 'standard' },
      { x: 128, y: 118, r: 25, type: 'hazard' },
      { x: 128, y: 562, r: 25, type: 'hazard' },
    ],
    mechanics: [
      { type: 'breakable', id: 'ice1', x: 760, y: 220, w: 24, h: 110, hp: 2 },
      { type: 'breakable', id: 'ice2', x: 760, y: 460, w: 24, h: 110, hp: 2 },
      { type: 'breakable', id: 'ice3', x: 760, y: 340, w: 24, h: 110, hp: 1 },
    ],
    balls: [
      { num: 0, x: 280, y: 340 },
      { num: 4, x: 520, y: 340 },
      { num: 5, x: 860, y: 210 },
      { num: 6, x: 860, y: 470 },
      { num: 8, x: 890, y: 340 },
    ],
    hint: 'Shatter the center 1-HP ice barrier first to breach the vault.',
  },
  {
    stageId: 8,
    title: 'One-Way Highway',
    world: 'Moving Mazes',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#1e293b', rail: '#7c2d12', accent: '#10b981' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 100],
          [990, 100],
          [990, 580],
          [110, 580],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [320, 270],
          [780, 270],
          [780, 410],
          [320, 410],
        ],
      },
    ],
    pockets: [
      { x: 118, y: 108, r: 26, type: 'standard' },
      { x: 982, y: 108, r: 26, type: 'standard' },
      { x: 982, y: 572, r: 26, type: 'standard' },
      { x: 118, y: 572, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'gate', x1: 550, y1: 100, x2: 550, y2: 270, allowDirX: 1, allowDirY: 0 },
      { type: 'gate', x1: 550, y1: 410, x2: 550, y2: 580, allowDirX: -1, allowDirY: 0 },
      { type: 'boost', x: 840, y: 290, w: 40, h: 100, vx: 0, vy: 480 },
    ],
    balls: [
      { num: 0, x: 220, y: 185 },
      { num: 13, x: 680, y: 185 },
      { num: 14, x: 885, y: 495 },
      { num: 15, x: 420, y: 495 },
      { num: 8, x: 220, y: 495 },
    ],
    hint: 'Travel clockwise through the emerald one-way laser gates and ride the right boost pad.',
  },
  {
    stageId: 9,
    title: 'Pendulum Corridor',
    world: 'Moving Mazes',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#3f1d2e', rail: '#1f2937', accent: '#fb7185' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 120],
          [990, 120],
          [990, 560],
          [110, 560],
        ],
      },
    ],
    pockets: [
      { x: 982, y: 128, r: 26, type: 'standard' },
      { x: 982, y: 340, r: 25, type: 'standard' },
      { x: 982, y: 552, r: 26, type: 'standard' },
      { x: 550, y: 124, r: 24, type: 'hazard' },
      { x: 550, y: 556, r: 24, type: 'hazard' },
    ],
    mechanics: [
      { type: 'mover', x1: 450, y1: 150, x2: 450, y2: 290, moveX: 0, moveY: 220, speed: 1.6, phase: 0 },
      { type: 'mover', x1: 670, y1: 390, x2: 670, y2: 530, moveX: 0, moveY: -220, speed: 1.6, phase: 1.57 },
    ],
    balls: [
      { num: 0, x: 230, y: 340 },
      { num: 1, x: 560, y: 240 },
      { num: 2, x: 560, y: 440 },
      { num: 3, x: 820, y: 220 },
      { num: 8, x: 860, y: 340 },
    ],
    hint: 'Time your stroke between the oscillating sweepers to reach the right-side pockets.',
  },
  {
    stageId: 10,
    title: 'Grand Legend Arena',
    world: 'Moving Mazes',
    mode: 'puzzle_8ball',
    parShots: 6,
    starThresholds: [6, 5, 4],
    theme: { felt: '#064e3b', rail: '#78350f', accent: '#f59e0b' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [260, 80],
          [840, 80],
          [1020, 340],
          [840, 600],
          [260, 600],
          [80, 340],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [500, 290],
          [600, 290],
          [600, 390],
          [500, 390],
        ],
      },
    ],
    pockets: [
      { x: 266, y: 88, r: 26, type: 'standard' },
      { x: 834, y: 88, r: 26, type: 'standard' },
      { x: 1008, y: 340, r: 26, type: 'standard' },
      { x: 834, y: 592, r: 26, type: 'standard' },
      { x: 266, y: 592, r: 26, type: 'standard' },
      { x: 92, y: 340, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'alpha', x: 310, y: 200, r: 23, targetId: 'beta', color: '#38bdf8' },
      { type: 'portal', id: 'beta', x: 790, y: 480, r: 23, targetId: 'alpha', color: '#f472b6' },
      { type: 'bumper', x: 780, y: 210, r: 24, restitution: 1.25 },
      { type: 'bumper', x: 320, y: 470, r: 24, restitution: 1.25 },
      { type: 'breakable', id: 'shield', x: 890, y: 340, w: 22, h: 95, hp: 1 },
    ],
    balls: [
      { num: 0, x: 200, y: 340 },
      { num: 1, x: 550, y: 175 },
      { num: 9, x: 550, y: 505 },
      { num: 2, x: 730, y: 340 },
      { num: 10, x: 815, y: 300 },
      { num: 8, x: 945, y: 340 },
    ],
    hint: 'Combine hexagonal banks, portals, and the ice shield breaker to claim the crown!',
  },

  // === BONUS MASTER STAGES 11–16 ===
  {
    stageId: 11,
    title: 'Octagon Bank Vault',
    world: 'Geometric Classics',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#14532d', rail: '#3f2e21', accent: '#fbbf24' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [320, 90],
          [780, 90],
          [990, 230],
          [990, 450],
          [780, 590],
          [320, 590],
          [110, 450],
          [110, 230],
        ],
      },
    ],
    pockets: [
      { x: 325, y: 98, r: 25, type: 'standard' },
      { x: 775, y: 98, r: 25, type: 'standard' },
      { x: 775, y: 582, r: 25, type: 'standard' },
      { x: 325, y: 582, r: 25, type: 'standard' },
    ],
    mechanics: [{ type: 'bumper', x: 550, y: 340, r: 30, restitution: 1.2 }],
    balls: [
      { num: 0, x: 230, y: 340 },
      { num: 2, x: 550, y: 200 },
      { num: 5, x: 550, y: 480 },
      { num: 8, x: 860, y: 340 },
    ],
    hint: 'Use the 45-degree corner rails to bend clean banks around the center bumper.',
  },
  {
    stageId: 12,
    title: 'Pinball Slalom',
    world: 'Bumper Arcade',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#701a75', rail: '#0f172a', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 110],
          [980, 110],
          [980, 570],
          [120, 570],
        ],
      },
    ],
    pockets: [
      { x: 972, y: 118, r: 26, type: 'standard' },
      { x: 972, y: 562, r: 26, type: 'standard' },
      { x: 550, y: 116, r: 24, type: 'standard' },
      { x: 550, y: 564, r: 24, type: 'standard' },
    ],
    mechanics: [
      { type: 'bumper', x: 390, y: 240, r: 26, restitution: 1.35 },
      { type: 'bumper', x: 390, y: 440, r: 26, restitution: 1.35 },
      { type: 'bumper', x: 640, y: 340, r: 28, restitution: 1.4 },
      { type: 'boost', x: 760, y: 320, w: 90, h: 40, vx: 520, vy: 0 },
    ],
    balls: [
      { num: 0, x: 210, y: 340 },
      { num: 6, x: 510, y: 230 },
      { num: 7, x: 510, y: 450 },
      { num: 8, x: 890, y: 340 },
    ],
  },
  {
    stageId: 13,
    title: 'Portal Bank Shot',
    world: 'Portal Dimensions',
    mode: 'puzzle_8ball',
    parShots: 4,
    starThresholds: [4, 3, 2],
    theme: { felt: '#1e3a8a', rail: '#334155', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [100, 100],
          [1000, 100],
          [1000, 580],
          [100, 580],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [480, 130],
          [530, 130],
          [530, 440],
          [480, 440],
        ],
      },
    ],
    pockets: [
      { x: 110, y: 110, r: 26, type: 'standard' },
      { x: 990, y: 570, r: 26, type: 'standard' },
      { x: 990, y: 110, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'pA', x: 280, y: 470, r: 24, targetId: 'pB', color: '#38bdf8' },
      { type: 'portal', id: 'pB', x: 740, y: 200, r: 24, targetId: 'pA', color: '#f472b6' },
      { type: 'bumper', x: 750, y: 420, r: 25, restitution: 1.25 },
    ],
    balls: [
      { num: 0, x: 240, y: 220 },
      { num: 1, x: 680, y: 280 },
      { num: 2, x: 850, y: 470 },
      { num: 8, x: 910, y: 510 },
    ],
  },
  {
    stageId: 14,
    title: 'Glacier Split',
    world: 'Portal Dimensions',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#0c4a6e', rail: '#1e293b', accent: '#7dd3fc' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [110, 110],
          [510, 110],
          [510, 570],
          [110, 570],
        ],
      },
      {
        winding: 'CCW',
        vertices: [
          [590, 110],
          [990, 110],
          [990, 570],
          [590, 570],
        ],
      },
    ],
    pockets: [
      { x: 118, y: 118, r: 25, type: 'hazard' },
      { x: 118, y: 562, r: 26, type: 'standard' },
      { x: 982, y: 118, r: 26, type: 'standard' },
      { x: 982, y: 562, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'g1', x: 430, y: 340, r: 25, targetId: 'g2', color: '#38bdf8' },
      { type: 'portal', id: 'g2', x: 670, y: 340, r: 25, targetId: 'g1', color: '#a78bfa' },
      { type: 'breakable', id: 'gl1', x: 810, y: 240, w: 24, h: 120, hp: 1 },
      { type: 'breakable', id: 'gl2', x: 810, y: 440, w: 24, h: 120, hp: 1 },
    ],
    balls: [
      { num: 0, x: 220, y: 340 },
      { num: 3, x: 340, y: 340 },
      { num: 10, x: 895, y: 215 },
      { num: 11, x: 895, y: 465 },
      { num: 8, x: 910, y: 340 },
    ],
  },
  {
    stageId: 15,
    title: 'Laser Gauntlet',
    world: 'Moving Mazes',
    mode: 'puzzle_8ball',
    parShots: 5,
    starThresholds: [5, 4, 3],
    theme: { felt: '#1e293b', rail: '#4c1d95', accent: '#10b981' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 110],
          [980, 110],
          [980, 570],
          [120, 570],
        ],
      },
    ],
    pockets: [
      { x: 972, y: 118, r: 26, type: 'standard' },
      { x: 972, y: 562, r: 26, type: 'standard' },
      { x: 128, y: 340, r: 24, type: 'hazard' },
    ],
    mechanics: [
      { type: 'gate', x1: 420, y1: 110, x2: 420, y2: 340, allowDirX: 1, allowDirY: 0 },
      { type: 'gate', x1: 680, y1: 340, x2: 680, y2: 570, allowDirX: 1, allowDirY: 0 },
      { type: 'mover', x1: 550, y1: 140, x2: 550, y2: 280, moveX: 0, moveY: 260, speed: 1.9, phase: 0 },
    ],
    balls: [
      { num: 0, x: 240, y: 240 },
      { num: 12, x: 520, y: 230 },
      { num: 13, x: 770, y: 450 },
      { num: 8, x: 865, y: 220 },
    ],
  },
  {
    stageId: 16,
    title: 'Crown Citadel',
    world: 'Moving Mazes',
    mode: 'puzzle_8ball',
    parShots: 6,
    starThresholds: [6, 5, 4],
    theme: { felt: '#064e3b', rail: '#5c2d16', accent: '#fbbf24' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [150, 90],
          [950, 90],
          [1020, 340],
          [950, 590],
          [150, 590],
          [80, 340],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [490, 270],
          [610, 270],
          [610, 410],
          [490, 410],
        ],
      },
    ],
    pockets: [
      { x: 158, y: 98, r: 26, type: 'standard' },
      { x: 942, y: 98, r: 26, type: 'standard' },
      { x: 942, y: 582, r: 26, type: 'standard' },
      { x: 158, y: 582, r: 26, type: 'standard' },
      { x: 92, y: 340, r: 24, type: 'hazard' },
      { x: 1008, y: 340, r: 26, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'c1', x: 290, y: 190, r: 23, targetId: 'c2', color: '#38bdf8' },
      { type: 'portal', id: 'c2', x: 810, y: 490, r: 23, targetId: 'c1', color: '#f472b6' },
      { type: 'boost', x: 470, y: 150, w: 160, h: 36, vx: 520, vy: 0 },
      { type: 'mover', x1: 720, y1: 120, x2: 720, y2: 240, moveX: 0, moveY: 160, speed: 1.5, phase: 0.4 },
      { type: 'breakable', id: 'cice', x: 880, y: 340, w: 22, h: 110, hp: 2 },
    ],
    balls: [
      { num: 0, x: 230, y: 340 },
      { num: 1, x: 390, y: 170 },
      { num: 4, x: 550, y: 500 },
      { num: 7, x: 810, y: 210 },
      { num: 8, x: 945, y: 340 },
    ],
  },

  // === WORLD 05: LETTER LEGENDS (STAGES 17–24) ===
  generateLetterPuzzleStage('T', 1, {
    stageId: 17,
    titleOverride: 'T-Junction Bank',
  }),
  generateLetterPuzzleStage('U', 1, {
    stageId: 18,
    titleOverride: 'U-Turn Canyon',
  }),
  generateLetterPuzzleStage('H', 1, {
    stageId: 19,
    titleOverride: 'H-Bridge Hallway',
  }),
  generateLetterPuzzleStage('Z', 1, {
    stageId: 20,
    titleOverride: 'Z-Zag Ricochet',
  }),
  generateLetterPuzzleStage('X', 1, {
    stageId: 21,
    titleOverride: 'X-Factor Crossfire',
    includeArcadeBumper: true,
  }),
  generateLetterPuzzleStage('S', 1, {
    stageId: 22,
    titleOverride: 'S-Curve Speedway',
  }),
  generateLetterPuzzleStage('B', 1, {
    stageId: 23,
    titleOverride: 'B-Vault Twin Islands',
  }),
  generateLetterPuzzleStage('A', 1, {
    stageId: 24,
    titleOverride: 'A-Frame Pyramid',
  }),
];

// === CLASSIC 8-BALL 15-BALL RACK HELPER ===
function build15BallRack(apexX: number, apexY: number, cueX: number, cueY: number) {
  // Standard 8-ball triangle order (8 in center, solid & stripe on back corners)
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 15, 7];
  const balls = [{ num: 0, x: cueX, y: cueY }];
  const dx = BALL_R * 2 * 0.875 + 0.6;
  const dy = BALL_R * 2 + 0.7;
  let idx = 0;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col <= row; col += 1) {
      const bx = apexX + row * dx;
      const by = apexY + (col - row * 0.5) * dy;
      balls.push({ num: order[idx], x: Math.round(bx), y: Math.round(by) });
      idx += 1;
    }
  }
  return balls;
}

export interface ClassicTableTemplate {
  id: string;
  name: string;
  subtitle: string;
  stage: StageDefinition;
}

export const CLASSIC_8BALL_TABLES: ClassicTableTemplate[] = [
  {
    id: 'classic_rect',
    name: 'Classic Tournament',
    subtitle: 'Standard 6-Pocket Championship Felt',
    stage: {
      stageId: 101,
      title: 'Classic 8-Ball — Tournament',
      world: 'Classic 8-Ball',
      mode: 'classic_8ball',
      parShots: 15,
      starThresholds: [15, 12, 8],
      theme: { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' },
      playablePolygons: [
        {
          winding: 'CCW',
          vertices: [
            [110, 110],
            [990, 110],
            [990, 570],
            [110, 570],
          ],
        },
      ],
      pockets: [
        { x: 118, y: 118, r: 26, type: 'standard' },
        { x: 550, y: 112, r: 24, type: 'standard' },
        { x: 982, y: 118, r: 26, type: 'standard' },
        { x: 982, y: 562, r: 26, type: 'standard' },
        { x: 550, y: 568, r: 24, type: 'standard' },
        { x: 118, y: 562, r: 26, type: 'standard' },
      ],
      mechanics: [],
      balls: build15BallRack(710, 340, 290, 340),
    },
  },
  {
    id: 'classic_hexagon',
    name: 'Hexagon Club',
    subtitle: '60° Angled Bank-Shot Arena',
    stage: {
      stageId: 102,
      title: 'Classic 8-Ball — Hexagon Club',
      world: 'Classic 8-Ball',
      mode: 'classic_8ball',
      parShots: 15,
      starThresholds: [15, 12, 8],
      theme: { felt: '#1e3a8a', rail: '#334155', accent: '#38bdf8' },
      playablePolygons: [
        {
          winding: 'CCW',
          vertices: [
            [260, 85],
            [840, 85],
            [1015, 340],
            [840, 595],
            [260, 595],
            [85, 340],
          ],
        },
      ],
      pockets: [
        { x: 266, y: 92, r: 26, type: 'standard' },
        { x: 834, y: 92, r: 26, type: 'standard' },
        { x: 1004, y: 340, r: 26, type: 'standard' },
        { x: 834, y: 588, r: 26, type: 'standard' },
        { x: 266, y: 588, r: 26, type: 'standard' },
        { x: 96, y: 340, r: 26, type: 'standard' },
      ],
      mechanics: [],
      balls: build15BallRack(680, 340, 275, 340),
    },
  },
  {
    id: 'classic_donut',
    name: 'Donut Ring',
    subtitle: 'Central Island Orbit Match',
    stage: {
      stageId: 103,
      title: 'Classic 8-Ball — Donut Ring',
      world: 'Classic 8-Ball',
      mode: 'classic_8ball',
      parShots: 15,
      starThresholds: [15, 12, 8],
      theme: { felt: '#065f46', rail: '#4c1d95', accent: '#a78bfa' },
      playablePolygons: [
        {
          winding: 'CCW',
          vertices: [
            [105, 95],
            [995, 95],
            [995, 585],
            [105, 585],
          ],
        },
        {
          winding: 'CW',
          vertices: [
            [455, 285],
            [645, 285],
            [645, 395],
            [455, 395],
          ],
        },
      ],
      pockets: [
        { x: 114, y: 104, r: 26, type: 'standard' },
        { x: 550, y: 99, r: 24, type: 'standard' },
        { x: 986, y: 104, r: 26, type: 'standard' },
        { x: 986, y: 576, r: 26, type: 'standard' },
        { x: 550, y: 581, r: 24, type: 'standard' },
        { x: 114, y: 576, r: 26, type: 'standard' },
      ],
      mechanics: [],
      balls: build15BallRack(745, 340, 240, 340),
    },
  },
  {
    id: 'classic_lbend',
    name: 'L-Bend Lounge',
    subtitle: 'Corner-Turn Tactical 8-Ball',
    stage: {
      stageId: 104,
      title: 'Classic 8-Ball — L-Bend',
      world: 'Classic 8-Ball',
      mode: 'classic_8ball',
      parShots: 15,
      starThresholds: [15, 12, 8],
      theme: { felt: '#0f766e', rail: '#3f2e21', accent: '#fbbf24' },
      playablePolygons: [
        {
          winding: 'CCW',
          vertices: [
            [120, 95],
            [560, 95],
            [560, 275],
            [980, 275],
            [980, 585],
            [120, 585],
          ],
        },
      ],
      pockets: [
        { x: 128, y: 103, r: 26, type: 'standard' },
        { x: 552, y: 103, r: 26, type: 'standard' },
        { x: 972, y: 283, r: 26, type: 'standard' },
        { x: 972, y: 577, r: 26, type: 'standard' },
        { x: 550, y: 580, r: 24, type: 'standard' },
        { x: 128, y: 577, r: 26, type: 'standard' },
      ],
      mechanics: [],
      balls: build15BallRack(695, 430, 270, 430),
    },
  },
  {
    id: 'classic_arcade',
    name: 'Portal Arcade 8-Ball',
    subtitle: '15-Ball Chaos with Linked Portals',
    stage: {
      stageId: 105,
      title: 'Classic 8-Ball — Portal Arena',
      world: 'Classic 8-Ball',
      mode: 'classic_8ball',
      parShots: 15,
      starThresholds: [15, 12, 8],
      theme: { felt: '#312e81', rail: '#1e1b4b', accent: '#38bdf8' },
      playablePolygons: [
        {
          winding: 'CCW',
          vertices: [
            [110, 110],
            [990, 110],
            [990, 570],
            [110, 570],
          ],
        },
      ],
      pockets: [
        { x: 118, y: 118, r: 26, type: 'standard' },
        { x: 550, y: 112, r: 24, type: 'standard' },
        { x: 982, y: 118, r: 26, type: 'standard' },
        { x: 982, y: 562, r: 26, type: 'standard' },
        { x: 550, y: 568, r: 24, type: 'standard' },
        { x: 118, y: 562, r: 26, type: 'standard' },
      ],
      mechanics: [
        { type: 'portal', id: 'cp1', x: 350, y: 205, r: 22, targetId: 'cp2', color: '#38bdf8' },
        { type: 'portal', id: 'cp2', x: 750, y: 475, r: 22, targetId: 'cp1', color: '#f472b6' },
      ],
      balls: build15BallRack(710, 340, 260, 340),
    },
  },
  {
    id: 'classic_letter_t',
    name: 'Letter T — Junction',
    subtitle: 'Right-Angle Crossbar & Blind Vertical Stem',
    stage: generateLetterClassicStage('T'),
  },
  {
    id: 'classic_letter_h',
    name: 'Letter H — Bridge',
    subtitle: 'Twin Galleries Split by Center Corridor',
    stage: generateLetterClassicStage('H'),
  },
  {
    id: 'classic_letter_s',
    name: 'Letter S — Speedway',
    subtitle: 'Curved Double-Hairpin Racetrack 8-Ball',
    stage: generateLetterClassicStage('S'),
  },
  {
    id: 'classic_letter_o',
    name: 'Letter O — Oval Ring',
    subtitle: 'Closed-Loop Elliptical Island Orbit',
    stage: generateLetterClassicStage('O'),
  },
];

// === DAILY TRICK-SHOT CHALLENGES ===
const DAILY_TRICK_SHOTS: StageDefinition[] = [
  {
    stageId: 901,
    title: 'Daily Trick-Shot: Portal Carom',
    world: 'Daily Challenge',
    mode: 'puzzle_8ball',
    parShots: 2,
    maxShots: 3,
    starThresholds: [2, 1, 0],
    theme: { felt: '#312e81', rail: '#1e1b4b', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [120, 110],
          [980, 110],
          [980, 570],
          [120, 570],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [510, 110],
          [590, 110],
          [590, 420],
          [510, 420],
        ],
      },
    ],
    pockets: [
      { x: 972, y: 118, r: 27, type: 'standard' },
      { x: 972, y: 562, r: 27, type: 'standard' },
      { x: 128, y: 562, r: 25, type: 'hazard' },
    ],
    mechanics: [
      { type: 'portal', id: 'dp1', x: 360, y: 240, r: 25, targetId: 'dp2', color: '#38bdf8' },
      { type: 'portal', id: 'dp2', x: 720, y: 240, r: 25, targetId: 'dp1', color: '#f472b6' },
      { type: 'boost', x: 760, y: 465, w: 120, h: 36, vx: 500, vy: 80 },
    ],
    balls: [
      { num: 0, x: 210, y: 240 },
      { num: 1, x: 850, y: 180 },
      { num: 8, x: 880, y: 495 },
    ],
    hint: 'Warp straight into the 1-Ball, then sweep the 8-Ball down the boost lane!',
  },
  {
    stageId: 902,
    title: 'Daily Trick-Shot: Diamond Ricochet',
    world: 'Daily Challenge',
    mode: 'puzzle_8ball',
    parShots: 2,
    maxShots: 3,
    starThresholds: [2, 1, 0],
    theme: { felt: '#701a75', rail: '#1e293b', accent: '#fbbf24' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [550, 95],
          [1000, 340],
          [550, 585],
          [100, 340],
        ],
      },
    ],
    pockets: [
      { x: 986, y: 340, r: 27, type: 'standard' },
      { x: 550, y: 103, r: 27, type: 'standard' },
      { x: 550, y: 577, r: 27, type: 'standard' },
    ],
    mechanics: [
      { type: 'bumper', x: 550, y: 340, r: 26, restitution: 1.35 },
      { type: 'breakable', id: 'db1', x: 790, y: 340, w: 22, h: 90, hp: 1 },
    ],
    balls: [
      { num: 0, x: 235, y: 340 },
      { num: 9, x: 550, y: 220 },
      { num: 8, x: 870, y: 340 },
    ],
    hint: 'Pot the 9-Ball off the top lane, shatter the ice, and finish the 8-Ball in 2 shots!',
  },
  {
    stageId: 903,
    title: 'Daily Trick-Shot: Split Express',
    world: 'Daily Challenge',
    mode: 'puzzle_8ball',
    parShots: 2,
    maxShots: 3,
    starThresholds: [2, 1, 0],
    theme: { felt: '#0f766e', rail: '#3f2e21', accent: '#38bdf8' },
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [115, 115],
          [495, 115],
          [495, 565],
          [115, 565],
        ],
      },
      {
        winding: 'CCW',
        vertices: [
          [605, 115],
          [985, 115],
          [985, 565],
          [605, 565],
        ],
      },
    ],
    pockets: [
      { x: 977, y: 123, r: 27, type: 'standard' },
      { x: 977, y: 557, r: 27, type: 'standard' },
    ],
    mechanics: [
      { type: 'portal', id: 'sp1', x: 405, y: 340, r: 25, targetId: 'sp2', color: '#38bdf8' },
      { type: 'portal', id: 'sp2', x: 690, y: 340, r: 25, targetId: 'sp1', color: '#f472b6' },
      { type: 'bumper', x: 820, y: 340, r: 22, restitution: 1.3 },
    ],
    balls: [
      { num: 0, x: 215, y: 340 },
      { num: 3, x: 830, y: 235 },
      { num: 8, x: 865, y: 455 },
    ],
    hint: 'Angle your warp shot slightly upward to pot the 3-Ball and leave shape for the 8-Ball.',
  },
  {
    ...generateLetterPuzzleStage('S', 1, {
      stageId: 904,
      titleOverride: 'Daily Trick-Shot: S-Curve Sweep',
    }),
    world: 'Daily Challenge',
    parShots: 3,
    maxShots: 4,
    starThresholds: [3, 2, 1],
    balls: [
      { num: 0, x: 760, y: 148 },
      { num: 2, x: 230, y: 244 },
      { num: 8, x: 865, y: 436 },
    ],
    hint: 'Use top spin around the curved S-hairpins to sweep both object balls in 3 shots!',
  },
  {
    ...generateLetterPuzzleStage('Z', 1, {
      stageId: 905,
      titleOverride: 'Daily Trick-Shot: Z-Bank Express',
    }),
    world: 'Daily Challenge',
    parShots: 2,
    maxShots: 3,
    starThresholds: [2, 1, 0],
    balls: [
      { num: 0, x: 255, y: 156 },
      { num: 5, x: 550, y: 340 },
      { num: 8, x: 825, y: 524 },
    ],
    hint: 'Bank down the 45-degree Z-chute to chain the 5-Ball and 8-Ball in 2 strokes!',
  },
];

export function getTodayDateKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyTrickShotStage(): { dateKey: string; stage: StageDefinition } {
  const dateKey = getTodayDateKey();
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const picked = DAILY_TRICK_SHOTS[hash % DAILY_TRICK_SHOTS.length];
  return {
    dateKey,
    stage: {
      ...picked,
      title: `${picked.title} (${dateKey})`,
    },
  };
}

// === PERSISTENCE (localStorage) ===
const SAVE_KEY = 'gamepad_eight_ball_legend_save_v1';
const VISUAL_MIGRATION_VERSION = 2;
export const HUB_BEST_SCORE_KEY = 'gamepad_eight_ball_legend_best';

const DEFAULT_SAVE: PoolSaveData = {
  stages: {},
  unlockedUpTo: 1,
  totalScore: 0,
  dailyCompletedDates: [],
  dailyStreak: 0,
  customStages: [],
  muted: false,
  selectedCueId: 'gamepad_pulse',
  controlScheme: 'pullbar',
  tableVisualStyle: 'gamepad_neon',
  tableBaizeId: 'gamepad_teal',
  studioSettings: { ...DEFAULT_STUDIO_SETTINGS },
  golfBestStreak: 0,
  golfTotalAces: 0,
  golfDailyScores: {},
};

function sanitizeStudioSettings(raw: Partial<StudioVisualSettings> | undefined): StudioVisualSettings {
  const clamp = (v: unknown, lo: number, hi: number, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
  return {
    neonGlow: clamp(raw?.neonGlow, 0, 1, DEFAULT_STUDIO_SETTINGS.neonGlow),
    glowBlur: clamp(raw?.glowBlur, 0, 1, DEFAULT_STUDIO_SETTINGS.glowBlur),
    lighting: clamp(raw?.lighting, 0.7, 1.4, DEFAULT_STUDIO_SETTINGS.lighting),
    neonRim: clamp(raw?.neonRim, 0, 1, DEFAULT_STUDIO_SETTINGS.neonRim),
  };
}

export function loadPoolSave(): PoolSaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        stages: {},
        dailyCompletedDates: [],
        customStages: [],
        studioSettings: { ...DEFAULT_STUDIO_SETTINGS },
        golfDailyScores: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<PoolSaveData> & { visualVersion?: number };
    const isMigrated = (parsed.visualVersion ?? 0) >= VISUAL_MIGRATION_VERSION;
    const rawCue = typeof parsed.selectedCueId === 'string' ? parsed.selectedCueId : 'gamepad_pulse';
    const migratedCue = !isMigrated && rawCue === 'classic_maple' ? 'gamepad_pulse' : rawCue;
    const migratedStyle = isMigrated
      ? parsed.tableVisualStyle === 'classic_club'
        ? 'classic_club'
        : 'gamepad_neon'
      : 'gamepad_neon';

    const validBaizeIds = new Set<TableBaizePresetId>(TABLE_BAIZE_PRESETS.map((p) => p.id));
    const loadedBaizeId: TableBaizePresetId =
      typeof parsed.tableBaizeId === 'string' &&
      validBaizeIds.has(parsed.tableBaizeId as TableBaizePresetId)
        ? (parsed.tableBaizeId as TableBaizePresetId)
        : 'gamepad_teal';

    const loaded: PoolSaveData = {
      stages: parsed.stages ?? {},
      unlockedUpTo: Math.max(1, parsed.unlockedUpTo ?? 1),
      totalScore: parsed.totalScore ?? 0,
      dailyCompletedDates: Array.isArray(parsed.dailyCompletedDates) ? parsed.dailyCompletedDates : [],
      dailyStreak: parsed.dailyStreak ?? 0,
      customStages: Array.isArray(parsed.customStages) ? parsed.customStages : [],
      muted: Boolean(parsed.muted),
      selectedCueId: migratedCue,
      controlScheme: parsed.controlScheme === 'slingshot' ? 'slingshot' : 'pullbar',
      tableVisualStyle: migratedStyle,
      tableBaizeId: loadedBaizeId,
      studioSettings: sanitizeStudioSettings(parsed.studioSettings),
      golfBestStreak: typeof parsed.golfBestStreak === 'number' ? parsed.golfBestStreak : 0,
      golfTotalAces: typeof parsed.golfTotalAces === 'number' ? parsed.golfTotalAces : 0,
      golfDailyScores:
        parsed.golfDailyScores && typeof parsed.golfDailyScores === 'object'
          ? parsed.golfDailyScores
          : {},
    };
    if (!isMigrated) {
      savePoolSave(loaded);
    }
    return loaded;
  } catch {
    return {
      ...DEFAULT_SAVE,
      stages: {},
      dailyCompletedDates: [],
      customStages: [],
      studioSettings: { ...DEFAULT_STUDIO_SETTINGS },
      golfDailyScores: {},
    };
  }
}

export function savePoolSave(data: PoolSaveData): void {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({ ...data, visualVersion: VISUAL_MIGRATION_VERSION })
    );
    const prevHub = Number(localStorage.getItem(HUB_BEST_SCORE_KEY) || '0');
    if (data.totalScore > (Number.isFinite(prevHub) ? prevHub : 0)) {
      localStorage.setItem(HUB_BEST_SCORE_KEY, String(data.totalScore));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function getTotalStars(data: PoolSaveData): number {
  return Object.values(data.stages).reduce((sum, rec) => sum + (rec.stars || 0), 0);
}

/** Encodes a custom stage JSON into a compact URL-safe base64 string for 1-click sharing */
export function encodeStageForUrl(stage: StageDefinition): string {
  const json = JSON.stringify(stage);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decodes a shared custom stage URL parameter back into a StageDefinition */
export function decodeStageFromUrl(encoded: string): StageDefinition | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const bin = atob(padded + '='.repeat(padLen));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<StageDefinition>;
    if (!parsed || !Array.isArray(parsed.playablePolygons) || !Array.isArray(parsed.balls)) {
      return null;
    }
    return {
      stageId: typeof parsed.stageId === 'number' ? parsed.stageId : 9999,
      title: typeof parsed.title === 'string' ? parsed.title : 'Shared Table',
      world: typeof parsed.world === 'string' ? parsed.world : 'Shared Challenge',
      mode: parsed.mode === 'classic_8ball' ? 'classic_8ball' : 'puzzle_8ball',
      parShots: typeof parsed.parShots === 'number' ? parsed.parShots : 4,
      starThresholds: Array.isArray(parsed.starThresholds) && parsed.starThresholds.length === 3
        ? (parsed.starThresholds as [number, number, number])
        : [4, 3, 2],
      theme: parsed.theme ?? { felt: '#14532d', rail: '#5c2d16', accent: '#f59e0b' },
      playablePolygons: parsed.playablePolygons,
      pockets: Array.isArray(parsed.pockets) ? parsed.pockets : [],
      mechanics: Array.isArray(parsed.mechanics) ? parsed.mechanics : [],
      balls: parsed.balls,
    };
  } catch {
    return null;
  }
}

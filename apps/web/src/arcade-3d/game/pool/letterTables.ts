import { compileTable, findNearestSafeSpot, isValidBallPlacement } from './TableCompiler';
import {
  BALL_R,
  MechanicDef,
  PocketDef,
  PocketGolfStyle,
  PolygonDef,
  StageDefinition,
  TABLE_THEME_PRESETS,
  TableTheme,
} from './types';

export type LetterCategory = 'right_angle' | 'diagonal' | 'curved' | 'closed_loop';

export interface LetterCategoryMeta {
  id: LetterCategory;
  label: string;
  tagline: string;
}

export const LETTER_CATEGORIES: LetterCategoryMeta[] = [
  {
    id: 'right_angle',
    label: 'Right-Angle',
    tagline: '90° blind corners and bank-shot shields (L, T, U, H, E, F, I)',
  },
  {
    id: 'diagonal',
    label: 'Diagonal',
    tagline: '45° and 60° ricochet tunnels and pinch points (Z, N, V, W, X, Y, M)',
  },
  {
    id: 'curved',
    label: 'Curved',
    tagline: 'Sweeping multi-bounce racetrack walls (S, C, G, J)',
  },
  {
    id: 'closed_loop',
    label: 'Closed-Loop',
    tagline: 'Central island cutouts forcing channel navigation (O, D, P, B, A, R)',
  },
];

export interface LetterBlueprint {
  letter: string;
  title: string;
  category: LetterCategory;
  blurb: string;
  theme: TableTheme;
  parShots: number;
  playablePolygons: PolygonDef[];
  pockets: PocketDef[];
  /** Curated playable anchor zones: index 0 = cue spawn, last = 8-ball finale, middle = object ball spots */
  anchors: Array<[number, number]>;
  /** Optional mechanic spots that complement the letter geometry */
  mechanicHints?: MechanicDef[];
}

/**
 * Samples an elliptical arc in Y-down coordinates with sub-pixel precision (0.1px)
 * so curved cushions and rails look genuinely circular in both 2D and 3D views.
 */
function sampleArc(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startRad: number,
  endRad: number,
  steps: number,
  includeEnd = true
): [number, number][] {
  const pts: [number, number][] = [];
  const count = includeEnd ? steps : steps - 1;
  for (let i = 0; i <= count; i += 1) {
    const t = i / steps;
    const a = startRad + (endRad - startRad) * t;
    const x = Math.round((cx + Math.cos(a) * rx) * 10) / 10;
    const y = Math.round((cy + Math.sin(a) * ry) * 10) / 10;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(x - prev[0], y - prev[1]) >= 1.5) {
      pts.push([x, y]);
    }
  }
  return pts;
}

/** Deduplicates consecutive vertices that are too close to avoid degenerate rail segments. */
function cleanVertices(verts: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const pt of verts) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) >= 1.5) {
      out.push([Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10]);
    }
  }
  if (out.length > 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 1.5) {
      out.pop();
    }
  }
  return out;
}

/** Smooth S-curve racetrack polygon with guaranteed 136px wide corridor and 56px divider walls */
function buildLetterSPolygon(): [number, number][] {
  // Top bar y in [80..216], Middle bar y in [272..408], Bottom bar y in [464..600]
  // Left semicircle bend centered at (315, 244), R_outer=164, R_inner=28
  // Right semicircle bend centered at (785, 436), R_outer=164, R_inner=28
  const verts: [number, number][] = [];
  // Top-right tip (890, 216) -> (890, 80) -> top-left outer (315, 80)
  verts.push([890, 216], [890, 80]);
  // Left outer semicircle: -PI/2 (315, 80) -> -PI (151, 244) -> -1.5*PI (315, 408)
  verts.push(...sampleArc(315, 244, 164, 164, -Math.PI * 0.5, -Math.PI * 1.5, 36, true));
  // Middle bottom rail right to right inner bend (785, 408)
  // Right inner semicircle: -PI/2 (785, 408) -> 0 (813, 436) -> +PI/2 (785, 464)
  verts.push(...sampleArc(785, 436, 28, 28, -Math.PI * 0.5, Math.PI * 0.5, 20, true));
  // Bottom inner rail left to bottom-left tip (210, 464) -> (210, 600)
  verts.push([210, 464], [210, 600]);
  // Bottom outer rail right to right outer bend (785, 600)
  // Right outer semicircle: +PI/2 (785, 600) -> 0 (949, 436) -> -PI/2 (785, 272)
  verts.push(...sampleArc(785, 436, 164, 164, Math.PI * 0.5, -Math.PI * 0.5, 36, true));
  // Middle top rail left to left inner bend (315, 272)
  // Left inner semicircle: +PI/2 (315, 272) -> +PI (287, 244) -> +1.5*PI (315, 216)
  verts.push(...sampleArc(315, 244, 28, 28, Math.PI * 0.5, Math.PI * 1.5, 20, true));
  return cleanVertices(verts);
}

/** Smooth bold curved C polygon */
function buildLetterCPolygon(): [number, number][] {
  // Centered at (585, 340): outer rx=400, ry=252; inner rx=212, ry=112
  const outer = sampleArc(585, 340, 400, 252, Math.PI * 0.24, Math.PI * 1.76, 56, true);
  const inner = sampleArc(585, 340, 212, 112, Math.PI * 1.76, Math.PI * 0.24, 40, true);
  return cleanVertices([...outer, ...inner]);
}

/** Smooth bold curved G polygon with inward crossbar alcove */
function buildLetterGPolygon(): [number, number][] {
  // Outer C-arc from bottom-right (+0.22*PI) around bottom->left->top to top-right (1.78*PI)
  const outer = sampleArc(575, 340, 395, 250, Math.PI * 0.22, Math.PI * 1.78, 56, true);
  // Inner arc returns from top-right (1.78*PI) around top->left->bottom to bottom-right (+0.34*PI)
  const inner = sampleArc(575, 340, 212, 112, Math.PI * 1.78, Math.PI * 0.34, 40, true);
  // Inward horizontal G-shelf at y in [322..432], x from 585 to 938
  const shelf: [number, number][] = [
    [760, 432],
    [585, 432],
    [585, 322],
    [938, 322],
    [938, 468],
  ];
  return cleanVertices([...outer, ...inner, ...shelf]);
}

/** Smooth bold curved J hook polygon */
function buildLetterJPolygon(): [number, number][] {
  // Wide top bar x=[460..920], y=[85..210], right vertical stem x=[645..835], bottom hook around (510, 395)
  const outerHook = sampleArc(510, 395, 325, 195, 0, Math.PI, 36, true);
  const innerHook = sampleArc(510, 395, 135, 72, Math.PI, 0, 24, true);
  const verts: [number, number][] = [
    [460, 85],
    [920, 85],
    [920, 210],
    [835, 210],
    ...outerHook, // (835, 395) -> bottom (510, 590) -> left tip (185, 395)
    [185, 340],
    [375, 340],
    ...innerHook, // (375, 395) -> inner bottom (510, 467) -> (645, 395)
    [645, 210],
    [460, 210],
  ];
  return cleanVertices(verts);
}

/** Smooth bold D outer + D inner island hole */
function buildLetterDPolygons(): PolygonDef[] {
  const outerBow = sampleArc(530, 340, 415, 252, -Math.PI * 0.5, Math.PI * 0.5, 40, true);
  const outer = cleanVertices([[170, 88], ...outerBow, [170, 592]]);
  const innerBow = sampleArc(530, 340, 215, 118, -Math.PI * 0.5, Math.PI * 0.5, 32, true);
  const hole = cleanVertices([[355, 222], ...innerBow, [355, 458]]).reverse();
  return [
    { winding: 'CCW', vertices: outer },
    { winding: 'CW', vertices: hole },
  ];
}

/** Smooth bold O oval ring outer + inner island hole */
function buildLetterOPolygons(): PolygonDef[] {
  const outer = sampleArc(550, 340, 430, 252, 0, Math.PI * 2, 64, false);
  const hole = sampleArc(550, 340, 215, 110, 0, Math.PI * 2, 48, false).reverse();
  return [
    { winding: 'CCW', vertices: cleanVertices(outer) },
    { winding: 'CW', vertices: cleanVertices(hole) },
  ];
}

/** Smooth bold P outer + upper bowl CW island hole */
function buildLetterPPolygons(): PolygonDef[] {
  const upperBow = sampleArc(605, 248, 315, 160, -Math.PI * 0.5, Math.PI * 0.5, 36, true);
  const outer = cleanVertices([
    [185, 88],
    ...upperBow, // (605, 88) -> (920, 248) -> (605, 408)
    [375, 408],
    [375, 592],
    [185, 592],
  ]);
  const holeBow = sampleArc(595, 248, 128, 56, -Math.PI * 0.5, Math.PI * 0.5, 24, true);
  const hole = cleanVertices([[375, 192], ...holeBow, [375, 304]]).reverse();
  return [
    { winding: 'CCW', vertices: outer },
    { winding: 'CW', vertices: hole },
  ];
}

/** Smooth bold B outer + TWO interior CW island holes! */
function buildLetterBPolygons(): PolygonDef[] {
  const topLobe = sampleArc(610, 214, 285, 126, -Math.PI * 0.5, Math.PI * 0.36, 28, true);
  const botLobe = sampleArc(620, 466, 305, 126, -Math.PI * 0.36, Math.PI * 0.5, 28, true);
  const outer = cleanVertices([
    [175, 88],
    ...topLobe,
    [820, 340],
    ...botLobe,
    [175, 592],
  ]);

  const topHoleBow = sampleArc(590, 224, 115, 44, -Math.PI * 0.5, Math.PI * 0.5, 20, true);
  const topHole = cleanVertices([[365, 180], ...topHoleBow, [365, 268]]).reverse();

  const botHoleBow = sampleArc(605, 456, 125, 44, -Math.PI * 0.5, Math.PI * 0.5, 20, true);
  const botHole = cleanVertices([[365, 412], ...botHoleBow, [365, 500]]).reverse();

  return [
    { winding: 'CCW', vertices: outer },
    { winding: 'CW', vertices: topHole },
    { winding: 'CW', vertices: botHole },
  ];
}

/** Smooth bold R outer + upper CW island hole + angled kick leg */
function buildLetterRPolygons(): PolygonDef[] {
  const upperBow = sampleArc(595, 244, 305, 156, -Math.PI * 0.5, Math.PI * 0.44, 34, true);
  const outer = cleanVertices([
    [180, 88],
    ...upperBow,
    [715, 396],
    [930, 592],
    [710, 592],
    [500, 400],
    [370, 400],
    [370, 592],
    [180, 592],
  ]);
  const holeBow = sampleArc(585, 244, 122, 54, -Math.PI * 0.5, Math.PI * 0.5, 24, true);
  const hole = cleanVertices([[370, 190], ...holeBow, [370, 298]]).reverse();
  return [
    { winding: 'CCW', vertices: outer },
    { winding: 'CW', vertices: hole },
  ];
}

export const LETTER_BLUEPRINTS: LetterBlueprint[] = [
  // =========================================================================
  // 1. RIGHT-ANGLE LETTERS: L, T, U, H, E, F, I
  // =========================================================================
  {
    letter: 'L',
    title: 'L-Corner Alley',
    category: 'right_angle',
    blurb: 'Classic 90° blind turn rewarding bank-shot angle control.',
    theme: TABLE_THEME_PRESETS[0].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [170, 90],
          [415, 90],
          [415, 365],
          [930, 365],
          [930, 590],
          [170, 590],
        ],
      },
    ],
    pockets: [
      { x: 178, y: 98, r: 26, type: 'standard' },
      { x: 407, y: 98, r: 26, type: 'standard' },
      { x: 922, y: 373, r: 26, type: 'standard' },
      { x: 922, y: 582, r: 26, type: 'standard' },
      { x: 178, y: 582, r: 26, type: 'standard' },
    ],
    anchors: [
      [290, 190],
      [290, 465],
      [560, 475],
      [730, 445],
      [835, 510],
    ],
  },
  {
    letter: 'T',
    title: 'T-Junction Bank',
    category: 'right_angle',
    blurb: 'Wide top crossbar feeding a shielded central vertical stem.',
    theme: TABLE_THEME_PRESETS[1].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [140, 90],
          [960, 90],
          [960, 285],
          [665, 285],
          [665, 592],
          [435, 592],
          [435, 285],
          [140, 285],
        ],
      },
    ],
    pockets: [
      { x: 148, y: 98, r: 26, type: 'standard' },
      { x: 952, y: 98, r: 26, type: 'standard' },
      { x: 952, y: 277, r: 26, type: 'standard' },
      { x: 148, y: 277, r: 26, type: 'standard' },
      { x: 443, y: 584, r: 26, type: 'standard' },
      { x: 657, y: 584, r: 26, type: 'standard' },
    ],
    anchors: [
      [550, 485],
      [550, 220],
      [300, 185],
      [800, 185],
      [860, 185],
    ],
  },
  {
    letter: 'U',
    title: 'U-Turn Canyon',
    category: 'right_angle',
    blurb: 'Two parallel dead-end wings linked by a double-bank base.',
    theme: TABLE_THEME_PRESETS[2].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [160, 90],
          [365, 90],
          [365, 405],
          [735, 405],
          [735, 90],
          [940, 90],
          [940, 590],
          [160, 590],
        ],
      },
    ],
    pockets: [
      { x: 168, y: 98, r: 26, type: 'standard' },
      { x: 357, y: 98, r: 26, type: 'standard' },
      { x: 743, y: 98, r: 26, type: 'standard' },
      { x: 932, y: 98, r: 26, type: 'standard' },
      { x: 932, y: 582, r: 26, type: 'standard' },
      { x: 168, y: 582, r: 26, type: 'standard' },
    ],
    anchors: [
      [262, 200],
      [262, 470],
      [550, 495],
      [838, 460],
      [838, 220],
    ],
  },
  {
    letter: 'H',
    title: 'H-Bridge Hallway',
    category: 'right_angle',
    blurb: 'Twin vertical galleries connected across a tight center bridge.',
    theme: TABLE_THEME_PRESETS[4].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [160, 90],
          [360, 90],
          [360, 255],
          [740, 255],
          [740, 90],
          [940, 90],
          [940, 590],
          [740, 590],
          [740, 425],
          [360, 425],
          [360, 590],
          [160, 590],
        ],
      },
    ],
    pockets: [
      { x: 168, y: 98, r: 26, type: 'standard' },
      { x: 932, y: 98, r: 26, type: 'standard' },
      { x: 932, y: 582, r: 26, type: 'standard' },
      { x: 168, y: 582, r: 26, type: 'standard' },
      { x: 352, y: 98, r: 25, type: 'standard' },
      { x: 748, y: 582, r: 25, type: 'standard' },
    ],
    anchors: [
      [260, 340],
      [260, 190],
      [550, 340],
      [840, 200],
      [840, 480],
    ],
  },
  {
    letter: 'E',
    title: 'E-Triple Deck',
    category: 'right_angle',
    blurb: 'Three parallel firing bays branching off one master spine.',
    theme: TABLE_THEME_PRESETS[3].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [175, 88],
          [920, 88],
          [920, 218],
          [370, 218],
          [370, 275],
          [815, 275],
          [815, 405],
          [370, 405],
          [370, 462],
          [920, 462],
          [920, 592],
          [175, 592],
        ],
      },
    ],
    pockets: [
      { x: 183, y: 96, r: 25, type: 'standard' },
      { x: 912, y: 153, r: 26, type: 'standard' },
      { x: 807, y: 340, r: 26, type: 'standard' },
      { x: 912, y: 527, r: 26, type: 'standard' },
      { x: 183, y: 584, r: 25, type: 'standard' },
    ],
    anchors: [
      [272, 340],
      [560, 153],
      [600, 340],
      [560, 527],
      [780, 153],
    ],
  },
  {
    letter: 'F',
    title: 'F-Fork Alcove',
    category: 'right_angle',
    blurb: 'Asymmetric upper shelves over a long south breakaway lane.',
    theme: TABLE_THEME_PRESETS[5].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [185, 88],
          [920, 88],
          [920, 240],
          [390, 240],
          [390, 300],
          [815, 300],
          [815, 445],
          [390, 445],
          [390, 592],
          [185, 592],
        ],
      },
    ],
    pockets: [
      { x: 193, y: 96, r: 26, type: 'standard' },
      { x: 912, y: 164, r: 26, type: 'standard' },
      { x: 807, y: 372, r: 26, type: 'standard' },
      { x: 193, y: 584, r: 26, type: 'standard' },
      { x: 382, y: 584, r: 25, type: 'standard' },
    ],
    anchors: [
      [288, 500],
      [288, 280],
      [590, 372],
      [640, 164],
      [815, 164],
    ],
  },
  {
    letter: 'I',
    title: 'I-Beam Pillar',
    category: 'right_angle',
    blurb: 'Wide top and bottom serifs bridged by a precision center shaft.',
    theme: TABLE_THEME_PRESETS[6].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [200, 88],
          [900, 88],
          [900, 232],
          [660, 232],
          [660, 448],
          [900, 448],
          [900, 592],
          [200, 592],
          [200, 448],
          [440, 448],
          [440, 232],
          [200, 232],
        ],
      },
    ],
    pockets: [
      { x: 208, y: 96, r: 26, type: 'standard' },
      { x: 892, y: 96, r: 26, type: 'standard' },
      { x: 892, y: 584, r: 26, type: 'standard' },
      { x: 208, y: 584, r: 26, type: 'standard' },
      { x: 892, y: 224, r: 24, type: 'standard' },
      { x: 208, y: 456, r: 24, type: 'standard' },
    ],
    anchors: [
      [330, 520],
      [550, 340],
      [340, 160],
      [740, 520],
      [770, 160],
    ],
  },

  // =========================================================================
  // 2. DIAGONAL LETTERS: Z, N, V, W, X, Y, M
  // =========================================================================
  {
    letter: 'Z',
    title: 'Z-Zag Ricochet',
    category: 'diagonal',
    blurb: '45° diagonal tunnel linking upper and lower blind pockets.',
    theme: TABLE_THEME_PRESETS[7].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [155, 88],
          [945, 88],
          [945, 224],
          [415, 456],
          [945, 456],
          [945, 592],
          [155, 592],
          [155, 456],
          [685, 224],
          [155, 224],
        ],
      },
    ],
    pockets: [
      { x: 163, y: 96, r: 26, type: 'standard' },
      { x: 937, y: 96, r: 26, type: 'standard' },
      { x: 937, y: 584, r: 26, type: 'standard' },
      { x: 163, y: 584, r: 26, type: 'standard' },
      { x: 937, y: 464, r: 24, type: 'standard' },
    ],
    anchors: [
      [275, 156],
      [760, 156],
      [550, 340],
      [340, 524],
      [815, 524],
    ],
  },
  {
    letter: 'N',
    title: 'N-Slash Corridor',
    category: 'diagonal',
    blurb: 'Twin vertical alleys linked by an angled downhill cross-chute.',
    theme: TABLE_THEME_PRESETS[1].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [160, 88],
          [355, 88],
          [745, 388],
          [745, 88],
          [940, 88],
          [940, 592],
          [745, 592],
          [355, 292],
          [355, 592],
          [160, 592],
        ],
      },
    ],
    pockets: [
      { x: 168, y: 96, r: 26, type: 'standard' },
      { x: 168, y: 584, r: 26, type: 'standard' },
      { x: 932, y: 96, r: 26, type: 'standard' },
      { x: 932, y: 584, r: 26, type: 'standard' },
      { x: 753, y: 96, r: 24, type: 'standard' },
    ],
    anchors: [
      [255, 480],
      [255, 185],
      [550, 340],
      [842, 480],
      [842, 195],
    ],
  },
  {
    letter: 'V',
    title: 'V-Chevron Wedge',
    category: 'diagonal',
    blurb: 'Dual angled chutes funneling straight into a sharp bottom apex.',
    theme: TABLE_THEME_PRESETS[0].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [140, 90],
          [348, 90],
          [550, 392],
          [752, 90],
          [960, 90],
          [668, 592],
          [432, 592],
        ],
      },
    ],
    pockets: [
      { x: 150, y: 98, r: 26, type: 'standard' },
      { x: 340, y: 98, r: 25, type: 'standard' },
      { x: 760, y: 98, r: 25, type: 'standard' },
      { x: 950, y: 98, r: 26, type: 'standard' },
      { x: 550, y: 582, r: 27, type: 'standard' },
    ],
    anchors: [
      [270, 185],
      [410, 390],
      [550, 495],
      [690, 390],
      [825, 190],
    ],
  },
  {
    letter: 'W',
    title: 'W-Zigzag Gauntlet',
    category: 'diagonal',
    blurb: 'Four angled chutes forming a double-valley bank-shot course.',
    theme: TABLE_THEME_PRESETS[4].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [100, 92],
          [265, 92],
          [365, 392],
          [480, 185],
          [620, 185],
          [735, 392],
          [835, 92],
          [1000, 92],
          [830, 590],
          [665, 590],
          [550, 378],
          [435, 590],
          [270, 590],
        ],
      },
    ],
    pockets: [
      { x: 112, y: 100, r: 25, type: 'standard' },
      { x: 988, y: 100, r: 25, type: 'standard' },
      { x: 352, y: 582, r: 26, type: 'standard' },
      { x: 748, y: 582, r: 26, type: 'standard' },
      { x: 550, y: 193, r: 25, type: 'standard' },
    ],
    anchors: [
      [205, 195],
      [355, 490],
      [550, 290],
      [745, 490],
      [895, 195],
    ],
  },
  {
    letter: 'X',
    title: 'X-Factor Crossfire',
    category: 'diagonal',
    blurb: 'Four diagonal bays colliding in an open central crossroads.',
    theme: TABLE_THEME_PRESETS[3].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [145, 88],
          [358, 88],
          [550, 224],
          [742, 88],
          [955, 88],
          [715, 340],
          [955, 592],
          [742, 592],
          [550, 456],
          [358, 592],
          [145, 592],
          [385, 340],
        ],
      },
    ],
    pockets: [
      { x: 158, y: 98, r: 26, type: 'standard' },
      { x: 942, y: 98, r: 26, type: 'standard' },
      { x: 942, y: 582, r: 26, type: 'standard' },
      { x: 158, y: 582, r: 26, type: 'standard' },
    ],
    anchors: [
      [285, 185],
      [550, 340],
      [805, 190],
      [300, 495],
      [815, 495],
    ],
  },
  {
    letter: 'Y',
    title: 'Y-Split Fork',
    category: 'diagonal',
    blurb: 'Single southern launch stem splitting into dual angled wings.',
    theme: TABLE_THEME_PRESETS[2].theme,
    parShots: 4,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [150, 88],
          [362, 88],
          [550, 272],
          [738, 88],
          [950, 88],
          [662, 372],
          [662, 592],
          [438, 592],
          [438, 372],
        ],
      },
    ],
    pockets: [
      { x: 162, y: 96, r: 26, type: 'standard' },
      { x: 355, y: 96, r: 25, type: 'standard' },
      { x: 745, y: 96, r: 25, type: 'standard' },
      { x: 938, y: 96, r: 26, type: 'standard' },
      { x: 446, y: 584, r: 25, type: 'standard' },
      { x: 654, y: 584, r: 25, type: 'standard' },
    ],
    anchors: [
      [550, 500],
      [550, 350],
      [330, 190],
      [770, 190],
      [845, 145],
    ],
  },
  {
    letter: 'M',
    title: 'M-Crown Archway',
    category: 'diagonal',
    blurb: 'Twin pillars crowned by a V-shaped high bridge for steep banks.',
    theme: TABLE_THEME_PRESETS[6].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [115, 592],
          [115, 90],
          [320, 90],
          [550, 305],
          [780, 90],
          [985, 90],
          [985, 592],
          [795, 592],
          [795, 300],
          [550, 505],
          [305, 300],
          [305, 592],
        ],
      },
    ],
    pockets: [
      { x: 123, y: 98, r: 26, type: 'standard' },
      { x: 977, y: 98, r: 26, type: 'standard' },
      { x: 977, y: 584, r: 26, type: 'standard' },
      { x: 123, y: 584, r: 26, type: 'standard' },
      { x: 550, y: 495, r: 26, type: 'standard' },
    ],
    anchors: [
      [210, 485],
      [215, 195],
      [550, 395],
      [885, 195],
      [890, 485],
    ],
  },

  // =========================================================================
  // 3. CURVED LETTERS: S, C, G, J
  // =========================================================================
  {
    letter: 'S',
    title: 'S-Curve Speedway',
    category: 'curved',
    blurb: 'Two sweeping hairpin turns acting as a winding pool racetrack.',
    theme: TABLE_THEME_PRESETS[7].theme,
    parShots: 5,
    playablePolygons: [{ winding: 'CCW', vertices: buildLetterSPolygon() }],
    pockets: [
      { x: 882, y: 90, r: 25, type: 'standard' },
      { x: 882, y: 206, r: 25, type: 'standard' },
      { x: 162, y: 244, r: 26, type: 'standard' },
      { x: 938, y: 436, r: 26, type: 'standard' },
      { x: 218, y: 532, r: 26, type: 'standard' },
    ],
    anchors: [
      [780, 148],
      [440, 148],
      [230, 244],
      [560, 340],
      [865, 436],
      [385, 532],
    ],
  },
  {
    letter: 'C',
    title: 'C-Crescent Orbit',
    category: 'curved',
    blurb: 'Continuous 270° curved rail built for multi-kiss follow shots.',
    theme: TABLE_THEME_PRESETS[5].theme,
    parShots: 4,
    playablePolygons: [{ winding: 'CCW', vertices: buildLetterCPolygon() }],
    pockets: [
      { x: 840, y: 170, r: 26, type: 'standard' },
      { x: 585, y: 98, r: 26, type: 'standard' },
      { x: 196, y: 340, r: 27, type: 'standard' },
      { x: 585, y: 582, r: 26, type: 'standard' },
      { x: 840, y: 510, r: 26, type: 'standard' },
    ],
    anchors: [
      [755, 195],
      [485, 165],
      [285, 340],
      [485, 515],
      [755, 485],
    ],
  },
  {
    letter: 'G',
    title: 'G-Vault Hook',
    category: 'curved',
    blurb: 'Curved outer sweep hiding an interior crossbar treasure shelf.',
    theme: TABLE_THEME_PRESETS[2].theme,
    parShots: 5,
    playablePolygons: [{ winding: 'CCW', vertices: buildLetterGPolygon() }],
    pockets: [
      { x: 828, y: 172, r: 25, type: 'standard' },
      { x: 575, y: 98, r: 25, type: 'standard' },
      { x: 190, y: 340, r: 26, type: 'standard' },
      { x: 575, y: 582, r: 25, type: 'standard' },
      { x: 595, y: 377, r: 26, type: 'standard' },
    ],
    anchors: [
      [740, 190],
      [450, 165],
      [275, 340],
      [540, 520],
      [845, 405],
      [690, 377],
    ],
  },
  {
    letter: 'J',
    title: 'J-Hook Bend',
    category: 'curved',
    blurb: 'Fast vertical straightaway plunging into a sweeping left hook.',
    theme: TABLE_THEME_PRESETS[1].theme,
    parShots: 4,
    playablePolygons: [{ winding: 'CCW', vertices: buildLetterJPolygon() }],
    pockets: [
      { x: 468, y: 148, r: 25, type: 'standard' },
      { x: 912, y: 148, r: 26, type: 'standard' },
      { x: 510, y: 580, r: 26, type: 'standard' },
      { x: 280, y: 348, r: 26, type: 'standard' },
    ],
    anchors: [
      [740, 155],
      [740, 340],
      [695, 485],
      [485, 528],
      [280, 440],
    ],
  },

  // =========================================================================
  // 4. CLOSED-LOOP LETTERS: O, D, P, B, A, R
  // =========================================================================
  {
    letter: 'O',
    title: 'O-Ring Oval',
    category: 'closed_loop',
    blurb: 'Smooth curved ring circling an elliptical center bumper island.',
    theme: TABLE_THEME_PRESETS[0].theme,
    parShots: 5,
    playablePolygons: buildLetterOPolygons(),
    pockets: [
      { x: 550, y: 98, r: 26, type: 'standard' },
      { x: 968, y: 340, r: 27, type: 'standard' },
      { x: 550, y: 582, r: 26, type: 'standard' },
      { x: 132, y: 340, r: 27, type: 'standard' },
    ],
    anchors: [
      [230, 340],
      [550, 165],
      [550, 515],
      [845, 260],
      [855, 415],
    ],
  },
  {
    letter: 'D',
    title: 'D-Shield Orbit',
    category: 'closed_loop',
    blurb: 'Flat left bank-wall paired with a sweeping curved right orbit.',
    theme: TABLE_THEME_PRESETS[6].theme,
    parShots: 5,
    playablePolygons: buildLetterDPolygons(),
    pockets: [
      { x: 178, y: 96, r: 26, type: 'standard' },
      { x: 178, y: 584, r: 26, type: 'standard' },
      { x: 540, y: 98, r: 25, type: 'standard' },
      { x: 932, y: 340, r: 27, type: 'standard' },
      { x: 540, y: 582, r: 25, type: 'standard' },
    ],
    anchors: [
      [262, 340],
      [262, 180],
      [560, 156],
      [560, 524],
      [835, 340],
    ],
  },
  {
    letter: 'P',
    title: 'P-Loop Chamber',
    category: 'closed_loop',
    blurb: 'South approach lane opening into an upper island roundabout.',
    theme: TABLE_THEME_PRESETS[4].theme,
    parShots: 5,
    playablePolygons: buildLetterPPolygons(),
    pockets: [
      { x: 193, y: 96, r: 25, type: 'standard' },
      { x: 193, y: 584, r: 26, type: 'standard' },
      { x: 367, y: 584, r: 25, type: 'standard' },
      { x: 605, y: 98, r: 25, type: 'standard' },
      { x: 908, y: 248, r: 27, type: 'standard' },
    ],
    anchors: [
      [280, 505],
      [280, 260],
      [560, 140],
      [580, 355],
      [818, 248],
    ],
  },
  {
    letter: 'B',
    title: 'B-Vault Twin Islands',
    category: 'closed_loop',
    blurb: 'Dual interior island cutouts forming a three-tier figure-eight.',
    theme: TABLE_THEME_PRESETS[3].theme,
    parShots: 5,
    playablePolygons: buildLetterBPolygons(),
    pockets: [
      { x: 183, y: 96, r: 25, type: 'standard' },
      { x: 183, y: 584, r: 25, type: 'standard' },
      { x: 882, y: 214, r: 26, type: 'standard' },
      { x: 912, y: 466, r: 26, type: 'standard' },
      { x: 605, y: 98, r: 24, type: 'standard' },
      { x: 615, y: 582, r: 24, type: 'standard' },
    ],
    anchors: [
      [270, 340],
      [560, 340],
      [785, 214],
      [580, 134],
      [805, 466],
      [590, 546],
    ],
  },
  {
    letter: 'A',
    title: 'A-Frame Pyramid',
    category: 'closed_loop',
    blurb: 'Twin sloped climb lanes ringing a triangular summit island.',
    theme: TABLE_THEME_PRESETS[0].theme,
    parShots: 5,
    playablePolygons: [
      {
        winding: 'CCW',
        vertices: [
          [455, 86],
          [645, 86],
          [955, 592],
          [758, 592],
          [692, 480],
          [408, 480],
          [342, 592],
          [145, 592],
        ],
      },
      {
        winding: 'CW',
        vertices: [
          [550, 215],
          [465, 368],
          [635, 368],
        ],
      },
    ],
    pockets: [
      { x: 550, y: 96, r: 26, type: 'standard' },
      { x: 158, y: 582, r: 26, type: 'standard' },
      { x: 942, y: 582, r: 26, type: 'standard' },
      { x: 334, y: 584, r: 24, type: 'standard' },
      { x: 766, y: 584, r: 24, type: 'standard' },
    ],
    anchors: [
      [265, 525],
      [550, 424],
      [395, 340],
      [705, 340],
      [550, 152],
      [835, 525],
    ],
  },
  {
    letter: 'R',
    title: 'R-Kick Loop',
    category: 'closed_loop',
    blurb: 'Upper island orbit paired with a sharp diagonal southern kick leg.',
    theme: TABLE_THEME_PRESETS[7].theme,
    parShots: 5,
    playablePolygons: buildLetterRPolygons(),
    pockets: [
      { x: 188, y: 96, r: 25, type: 'standard' },
      { x: 188, y: 584, r: 25, type: 'standard' },
      { x: 888, y: 244, r: 26, type: 'standard' },
      { x: 912, y: 582, r: 26, type: 'standard' },
      { x: 722, y: 582, r: 24, type: 'standard' },
    ],
    anchors: [
      [275, 505],
      [275, 245],
      [575, 140],
      [795, 244],
      [620, 420],
      [805, 528],
    ],
  },
];

export function getLetterBlueprint(letter: string): LetterBlueprint | undefined {
  const key = letter.trim().toUpperCase();
  return LETTER_BLUEPRINTS.find((bp) => bp.letter === key);
}

/** Deterministic PRNG (mulberry32) so any letter + seed reproduces the exact same puzzle */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a validated, playable trick-shot puzzle stage for ANY of the 24 letter silhouettes.
 * Passing different integer seeds shuffles ball layouts, theme accents, and optional corner bumpers!
 */
export function generateLetterPuzzleStage(
  letter: string,
  seed = 1,
  options?: { includeArcadeBumper?: boolean; stageId?: number; titleOverride?: string }
): StageDefinition {
  const bp = getLetterBlueprint(letter) ?? LETTER_BLUEPRINTS[0];
  const rand = mulberry32(seed * 2654435761 + bp.letter.charCodeAt(0) * 97);

  // Use curated theme on seed 1, or deterministic theme variation on shuffled seeds
  const theme =
    seed === 1
      ? bp.theme
      : TABLE_THEME_PRESETS[Math.floor(rand() * TABLE_THEME_PRESETS.length)].theme;

  const baseStage: StageDefinition = {
    stageId: options?.stageId ?? 2000 + bp.letter.charCodeAt(0) * 10 + (seed % 10),
    title:
      options?.titleOverride ??
      (seed === 1 ? bp.title : `${bp.title} #${seed}`),
    world: 'Letter Legends',
    mode: 'puzzle_8ball',
    parShots: bp.parShots,
    starThresholds: [bp.parShots, Math.max(2, bp.parShots - 1), Math.max(1, bp.parShots - 2)],
    theme: { ...theme },
    playablePolygons: bp.playablePolygons.map((p) => ({
      winding: p.winding,
      vertices: p.vertices.map(([x, y]): [number, number] => [x, y]),
    })),
    pockets: bp.pockets.map((pk) => ({ ...pk })),
    mechanics: [],
    balls: [],
    hint: bp.blurb,
  };

  const compiled = compileTable(baseStage);
  const placed: Array<{ num: number; x: number; y: number }> = [];

  // Build candidate anchors (shuffled jitter for seed > 1 while preserving distinct rooms)
  const anchors = [...bp.anchors];
  if (seed > 1 && anchors.length >= 4) {
    // Optionally swap cue spawn & finale ends on alternate seeds so the table plays in reverse!
    if (rand() > 0.5) {
      anchors.reverse();
    }
  }

  const jitter = seed === 1 ? 0 : 28;
  const pickSafe = (ax: number, ay: number) => {
    const tx = ax + (rand() - 0.5) * 2 * jitter;
    const ty = ay + (rand() - 0.5) * 2 * jitter;
    const spot = findNearestSafeSpot(tx, ty, compiled, placed);
    return { x: Math.round(spot.x), y: Math.round(spot.y) };
  };

  // Cue ball (0)
  const cueSpot = pickSafe(anchors[0][0], anchors[0][1]);
  placed.push({ num: 0, x: cueSpot.x, y: cueSpot.y });

  // 3–4 Object balls drawn from vibrant solids/stripes
  const paletteNums = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  const midAnchors = anchors.slice(1, -1);
  const targetCount = Math.min(4, Math.max(3, midAnchors.length));
  for (let i = 0; i < targetCount; i += 1) {
    const a = midAnchors[i % midAnchors.length];
    const num = paletteNums[(Math.floor(rand() * paletteNums.length) + i * 3) % paletteNums.length];
    const usedNums = new Set(placed.map((b) => b.num));
    let finalNum = num;
    while (usedNums.has(finalNum)) {
      finalNum = (finalNum % 15) + 1;
      if (finalNum === 8) finalNum = 9;
    }
    const spot = pickSafe(a[0], a[1]);
    placed.push({ num: finalNum, x: spot.x, y: spot.y });
  }

  // 8-Ball finale at the deepest/farthest anchor
  const lastA = anchors[anchors.length - 1];
  const eightSpot = pickSafe(lastA[0], lastA[1]);
  placed.push({ num: 8, x: eightSpot.x, y: eightSpot.y });

  baseStage.balls = placed;

  // Optional seeded corner bumper on shuffled seeds (only placed if plenty of room away from balls/pockets/rails)
  if (options?.includeArcadeBumper || (seed > 1 && rand() > 0.45)) {
    const mid = anchors[Math.floor(anchors.length / 2)];
    const candidate = findNearestSafeSpot(
      mid[0] + (rand() - 0.5) * 60,
      mid[1] + (rand() - 0.5) * 60,
      compiled,
      placed
    );
    if (isValidBallPlacement(candidate.x, candidate.y, compiled, BALL_R * 2.1)) {
      const clearOfBalls = placed.every(
        (b) => Math.hypot(b.x - candidate.x, b.y - candidate.y) > BALL_R * 3.4
      );
      if (clearOfBalls) {
        baseStage.mechanics.push({
          type: 'bumper',
          x: Math.round(candidate.x),
          y: Math.round(candidate.y),
          r: 20,
          restitution: 1.25,
        });
      }
    }
  }

  return baseStage;
}

/**
 * Generates a full 15-ball Classic 8-Ball match on ANY of the 24 letter shapes!
 * Automatically places the cue ball in the opening lane and distributes the 15-ball set
 * safely inside the letter's playable chambers with zero overlaps.
 */
export function generateLetterClassicStage(letter: string): StageDefinition {
  const bp = getLetterBlueprint(letter) ?? LETTER_BLUEPRINTS[0];
  const stage: StageDefinition = {
    stageId: 3000 + bp.letter.charCodeAt(0),
    title: `Classic 8-Ball — Letter ${bp.letter}`,
    world: 'Classic 8-Ball',
    mode: 'classic_8ball',
    parShots: 15,
    starThresholds: [15, 12, 8],
    theme: { ...bp.theme },
    playablePolygons: bp.playablePolygons.map((p) => ({
      winding: p.winding,
      vertices: p.vertices.map(([x, y]): [number, number] => [x, y]),
    })),
    pockets: bp.pockets.map((pk) => ({ ...pk })),
    mechanics: [],
    balls: [],
    hint: `15-Ball Solids vs. Stripes on the ${bp.title} layout.`,
  };

  const compiled = compileTable(stage);
  const placed: Array<{ num: number; x: number; y: number }> = [];

  // Cue ball at anchor[0]
  const cueSpot = findNearestSafeSpot(bp.anchors[0][0], bp.anchors[0][1], compiled, placed);
  placed.push({ num: 0, x: Math.round(cueSpot.x), y: Math.round(cueSpot.y) });

  // Try compact triangle rack near the largest interior zone, falling back to anchor-distributed safe spots
  const order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 15, 7];
  const clusterAnchors = bp.anchors.slice(1);
  const dx = BALL_R * 2.05;
  const dy = BALL_R * 2.15;

  // Attempt triangle centered on the last or middle anchor first
  const rackAnchor = clusterAnchors[Math.floor(clusterAnchors.length / 2)] ?? [640, 340];
  let idx = 0;
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col <= row; col += 1) {
      const ballNum = order[idx];
      const idealX = rackAnchor[0] + (row - 2) * dx;
      const idealY = rackAnchor[1] + (col - row * 0.5) * dy;

      let chosen: { x: number; y: number } | null = null;
      if (
        isValidBallPlacement(idealX, idealY, compiled, BALL_R * 1.05) &&
        placed.every((b) => Math.hypot(b.x - idealX, b.y - idealY) > BALL_R * 2.1)
      ) {
        chosen = { x: idealX, y: idealY };
      } else {
        const fallbackAnchor = clusterAnchors[idx % clusterAnchors.length] ?? rackAnchor;
        chosen = findNearestSafeSpot(fallbackAnchor[0], fallbackAnchor[1], compiled, placed);
      }

      placed.push({
        num: ballNum,
        x: Math.round(chosen.x),
        y: Math.round(chosen.y),
      });
      idx += 1;
    }
  }

  stage.balls = placed;
  return stage;
}

/** Creates a clean Stage Editor starting template from any of the 24 letter shapes */
export function createEditorPresetFromLetter(letter: string): StageDefinition {
  const st = generateLetterPuzzleStage(letter, 1, {
    stageId: Math.floor(1000 + Math.random() * 8999),
  });
  st.world = 'Custom Workshop';
  st.title = `Letter ${letter.toUpperCase()} Custom`;
  return st;
}

const PAR_TWO_LETTERS = new Set(['L', 'T', 'V', 'X', 'Y', 'J', 'C', 'D', 'A', 'I']);

/** Returns golf medal label & color based on strokes vs par */
export function getGolfScoreLabel(
  strokes: number,
  par: number
): { label: string; diff: number; color: string } {
  const diff = strokes - par;
  if (strokes === 1) return { label: 'HOLE-IN-ONE!', diff, color: '#fbbf24' };
  if (diff <= -2) return { label: 'EAGLE!', diff, color: '#38bdf8' };
  if (diff === -1) return { label: 'BIRDIE!', diff, color: '#34d399' };
  if (diff === 0) return { label: 'PAR', diff, color: '#e2e8f0' };
  if (diff === 1) return { label: 'BOGEY', diff, color: '#fb923c' };
  return { label: `+${diff}`, diff, color: '#f43f5e' };
}

/**
 * Generates a Pocket Golf / Slingshot Puzzle Shot hole on any of the 24 letter shapes.
 * Seals all pockets except 1 glowing Target Cup at the farthest blind corner from the Tee!
 */
export function generatePocketGolfHole(opts: {
  holeNum: number;
  seed: number;
  letter?: string;
  golfStyle?: PocketGolfStyle;
  arcadeObstacles?: boolean;
}): StageDefinition {
  const golfStyle: PocketGolfStyle = opts.golfStyle ?? 'direct';
  const arcadeObstacles = opts.arcadeObstacles ?? true;
  const rand = mulberry32(opts.seed * 7919 + opts.holeNum * 104729);

  const bp =
    (opts.letter ? getLetterBlueprint(opts.letter) : undefined) ??
    LETTER_BLUEPRINTS[Math.floor(rand() * LETTER_BLUEPRINTS.length)];

  // Pick a tee anchor (flip direction half the time for variety across seeds)
  const anchors = [...bp.anchors];
  if (rand() > 0.5 && anchors.length >= 2) {
    anchors.reverse();
  }
  const rawTee = anchors[0];

  // Pick the FARTHEST standard pocket from the tee as the single Target Cup!
  const standardPockets = bp.pockets.filter((p) => p.type === 'standard');
  const sortedByDist = [...standardPockets].sort(
    (a, b) =>
      Math.hypot(b.x - rawTee[0], b.y - rawTee[1]) - Math.hypot(a.x - rawTee[0], a.y - rawTee[1])
  );
  const targetCup: PocketDef = {
    ...(sortedByDist[0] ?? { x: 860, y: 480, r: 27, type: 'standard' }),
    r: 28,
    type: 'standard',
  };

  const holePockets: PocketDef[] = [targetCup];

  // On Hole 3+ with Arcade Obstacles enabled, optionally turn 1 mid-course pocket into a Skull Hazard trap
  if (arcadeObstacles && opts.holeNum >= 3 && sortedByDist.length >= 3 && rand() > 0.45) {
    const midTrap = sortedByDist[Math.floor(sortedByDist.length * 0.5)];
    if (
      Math.hypot(midTrap.x - rawTee[0], midTrap.y - rawTee[1]) > 140 &&
      Math.hypot(midTrap.x - targetCup.x, midTrap.y - targetCup.y) > 150
    ) {
      holePockets.push({ ...midTrap, r: 24, type: 'hazard' });
    }
  }

  const basePar = PAR_TWO_LETTERS.has(bp.letter) ? 2 : 3;
  const parShots = golfStyle === 'carom' ? Math.min(4, basePar + 1) : basePar;
  const maxShots = parShots + 2;

  const theme =
    opts.holeNum === 1 && !opts.letter
      ? TABLE_THEME_PRESETS[0].theme
      : TABLE_THEME_PRESETS[Math.floor(rand() * TABLE_THEME_PRESETS.length)].theme;

  const stage: StageDefinition = {
    stageId: 5000 + opts.holeNum * 100 + bp.letter.charCodeAt(0),
    title: `Hole ${opts.holeNum} · Letter ${bp.letter}`,
    world: 'Pocket Golf',
    mode: 'pocket_golf',
    parShots,
    maxShots,
    starThresholds: [maxShots - 1, maxShots - parShots, 0],
    theme: { ...theme },
    playablePolygons: bp.playablePolygons.map((p) => ({
      winding: p.winding,
      vertices: p.vertices.map(([x, y]): [number, number] => [x, y]),
    })),
    pockets: holePockets,
    mechanics: [],
    balls: [],
    hint:
      golfStyle === 'direct'
        ? `Slingshot the ball around Letter ${bp.letter} into the glowing Target Cup in ${parShots} shots or less!`
        : `Bank the Cue Ball around Letter ${bp.letter} to sink the 8-Ball into the Target Cup within Par ${parShots}!`,
    golfMeta: {
      letter: bp.letter,
      holeNum: opts.holeNum,
      seed: opts.seed,
      golfStyle,
      arcadeObstacles,
      teePos: { x: rawTee[0], y: rawTee[1] },
    },
  };

  const compiled = compileTable(stage);
  const placed: Array<{ num: number; x: number; y: number }> = [];

  // Tee striker / cue ball
  const teeSpot = findNearestSafeSpot(rawTee[0], rawTee[1], compiled, placed);
  placed.push({ num: 0, x: Math.round(teeSpot.x), y: Math.round(teeSpot.y) });
  if (stage.golfMeta) {
    stage.golfMeta.teePos = { x: Math.round(teeSpot.x), y: Math.round(teeSpot.y) };
  }

  // In 'carom' variant, add a lone 8-Ball positioned between mid-corridor and the Target Cup
  if (golfStyle === 'carom') {
    const farAnchor = anchors[Math.max(1, anchors.length - 2)] ?? [
      (teeSpot.x + targetCup.x) * 0.5,
      (teeSpot.y + targetCup.y) * 0.5,
    ];
    const eightSpot = findNearestSafeSpot(farAnchor[0], farAnchor[1], compiled, placed);
    placed.push({ num: 8, x: Math.round(eightSpot.x), y: Math.round(eightSpot.y) });
  }

  stage.balls = placed;

  // Progressive Arcade Obstacles (Hole 2+): corner bumper or mid-corridor boost strip
  if (arcadeObstacles && opts.holeNum >= 2) {
    const midIdx = Math.max(1, Math.floor(anchors.length / 2));
    const midA = anchors[midIdx] ?? [(teeSpot.x + targetCup.x) * 0.5, (teeSpot.y + targetCup.y) * 0.5];
    const obsSpot = findNearestSafeSpot(
      midA[0] + (rand() - 0.5) * 34,
      midA[1] + (rand() - 0.5) * 34,
      compiled,
      placed
    );
    const clearOfBalls = placed.every(
      (b) => Math.hypot(b.x - obsSpot.x, b.y - obsSpot.y) > BALL_R * 3.8
    );
    const clearOfCup = Math.hypot(targetCup.x - obsSpot.x, targetCup.y - obsSpot.y) > 95;

    if (clearOfBalls && clearOfCup && isValidBallPlacement(obsSpot.x, obsSpot.y, compiled, BALL_R * 2.1)) {
      stage.mechanics.push({
        type: 'bumper',
        x: Math.round(obsSpot.x),
        y: Math.round(obsSpot.y),
        r: 20,
        restitution: 1.25,
      });
    }
  }

  return stage;
}

/** Generates a deterministic Daily 9-Hole Pocket Golf Tour (9 distinct letter shapes for today's date) */
export function generateDailyGolfTour(
  dateKey: string,
  golfStyle: PocketGolfStyle = 'direct',
  arcadeObstacles = true
): StageDefinition[] {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const rand = mulberry32(hash ^ 0x9e3779b9);

  // Shuffle letter pool without repeats so all 9 holes are distinct letter shapes!
  const pool = [...LETTER_BLUEPRINTS];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const holes: StageDefinition[] = [];
  for (let h = 0; h < 9; h += 1) {
    const bp = pool[h % pool.length];
    const hole = generatePocketGolfHole({
      holeNum: h + 1,
      seed: (hash % 9000) + h * 17 + 1,
      letter: bp.letter,
      golfStyle,
      arcadeObstacles,
    });
    hole.title = `Tour Hole ${h + 1}/9 · Letter ${bp.letter}`;
    holes.push(hole);
  }
  return holes;
}

import seededBladeBoomerangRaw from './seededBladeBoomerangLevels.json';
import seededBoomerangRaw from './seededBoomerangLevels.json';
import seededPinballRaw from './seededPinballLevels.json';
import seededPortalRaw from './seededPortalLevels.json';
import seededPrismRaw from './seededPrismLevels.json';
import seededSonarRaw from './seededSonarLevels.json';
import seededWhistleRaw from './seededWhistleLevels.json';
import type {
  TrickshotGameId,
  TrickshotLevelDef,
  TrickshotProgress,
} from './trickshotTypes';

const HANDCRAFTED_WHISTLE: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'whistle',
    name: 'First Whistle',
    chapterLabel: 'Sector 1 · Whistle Chain',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 5,
    maxRedirects: 4,
    hint: 'Hit the first target — time freezes! Tap or drag straight toward the next target to chain all 3 in one arrow.',
    walls: [
      { x1: 0.45, y1: 0.06, x2: 0.45, y2: 0.45, kind: 'steel' },
      { x1: 0.68, y1: 0.55, x2: 0.68, y2: 0.94, kind: 'steel' },
    ],
    targets: [
      { x: 0.34, y: 0.54, radius: 0.032 },
      { x: 0.56, y: 0.24, radius: 0.032 },
      { x: 0.84, y: 0.72, radius: 0.032 },
    ],
  },
  {
    id: 2,
    gameId: 'whistle',
    name: 'Corridor S-Curve',
    chapterLabel: 'Sector 1 · Whistle Chain',
    shooter: { x: 0.1, y: 0.8 },
    maxShots: 3,
    maxBounces: 5,
    maxRedirects: 5,
    hint: 'Weave your whistling arrow around both steel walls in one crisp 4-target chain!',
    walls: [
      { x1: 0.36, y1: 0.3, x2: 0.36, y2: 0.95, kind: 'steel' },
      { x1: 0.64, y1: 0.05, x2: 0.64, y2: 0.7, kind: 'steel' },
    ],
    targets: [
      { x: 0.24, y: 0.22, radius: 0.031 },
      { x: 0.5, y: 0.24, radius: 0.031 },
      { x: 0.5, y: 0.8, radius: 0.031 },
      { x: 0.82, y: 0.78, radius: 0.031 },
    ],
  },
  {
    id: 3,
    gameId: 'whistle',
    name: 'Diamond Relay',
    chapterLabel: 'Sector 1 · Whistle Chain',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 6,
    maxRedirects: 5,
    hint: 'Loop clockwise around the central mirror diamond — bank off walls anytime!',
    walls: [
      { x1: 0.4, y1: 0.5, x2: 0.52, y2: 0.36, kind: 'mirror' },
      { x1: 0.52, y1: 0.36, x2: 0.64, y2: 0.5, kind: 'mirror' },
      { x1: 0.64, y1: 0.5, x2: 0.52, y2: 0.64, kind: 'steel' },
    ],
    targets: [
      { x: 0.3, y: 0.22, radius: 0.03 },
      { x: 0.74, y: 0.22, radius: 0.03 },
      { x: 0.84, y: 0.62, radius: 0.03 },
      { x: 0.46, y: 0.84, radius: 0.03 },
    ],
  },
];

const HANDCRAFTED_PRISM: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'prism',
    name: 'First Spectrum',
    chapterLabel: 'Optic Chamber 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 5,
    hint: 'Aim straight into the Crystal Prism! It splits your white beam into Red (R), Gold (G), and Cyan (C) rays.',
    walls: [
      { x1: 0.28, y1: 0.06, x2: 0.28, y2: 0.24, kind: 'steel' },
      { x1: 0.28, y1: 0.76, x2: 0.28, y2: 0.94, kind: 'steel' },
    ],
    prisms: [
      {
        x: 0.42,
        y: 0.5,
        radius: 0.038,
        outputs: [
          { color: 'red', angleOffsetDeg: -32 },
          { color: 'gold', angleOffsetDeg: 0 },
          { color: 'cyan', angleOffsetDeg: 32 },
        ],
      },
    ],
    targets: [
      { x: 0.72, y: 0.24, radius: 0.032, colorLock: 'red' },
      { x: 0.78, y: 0.5, radius: 0.032, colorLock: 'gold' },
      { x: 0.72, y: 0.76, radius: 0.032, colorLock: 'cyan' },
    ],
  },
  {
    id: 2,
    gameId: 'prism',
    name: 'Mirror Refraction',
    chapterLabel: 'Optic Chamber 1',
    shooter: { x: 0.1, y: 0.32 },
    maxShots: 3,
    maxBounces: 5,
    hint: 'Hit the prism at an angle so the Cyan beam banks off the bottom mirror into the corner target!',
    walls: [
      { x1: 0.54, y1: 0.9, x2: 0.76, y2: 0.86, kind: 'mirror' },
      { x1: 0.54, y1: 0.1, x2: 0.76, y2: 0.14, kind: 'mirror' },
    ],
    prisms: [
      {
        x: 0.42,
        y: 0.46,
        radius: 0.038,
        outputs: [
          { color: 'red', angleOffsetDeg: -34 },
          { color: 'gold', angleOffsetDeg: 0 },
          { color: 'cyan', angleOffsetDeg: 34 },
        ],
      },
    ],
    targets: [
      { x: 0.76, y: 0.28, radius: 0.031, colorLock: 'red' },
      { x: 0.82, y: 0.56, radius: 0.031, colorLock: 'gold' },
      { x: 0.68, y: 0.78, radius: 0.031, colorLock: 'cyan' },
    ],
  },
  {
    id: 3,
    gameId: 'prism',
    name: 'Twin Crystal Vault',
    chapterLabel: 'Optic Chamber 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Split your white laser across the chamber — white targets break from any beam color!',
    walls: [{ x1: 0.52, y1: 0.4, x2: 0.52, y2: 0.6, kind: 'mirror' }],
    prisms: [
      {
        x: 0.34,
        y: 0.5,
        radius: 0.036,
        outputs: [
          { color: 'red', angleOffsetDeg: -36 },
          { color: 'cyan', angleOffsetDeg: 36 },
        ],
      },
    ],
    targets: [
      { x: 0.64, y: 0.22, radius: 0.031, colorLock: 'red' },
      { x: 0.64, y: 0.78, radius: 0.031, colorLock: 'cyan' },
      { x: 0.85, y: 0.5, radius: 0.031, colorLock: 'white' },
    ],
  },
];

const HANDCRAFTED_PORTAL: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'portal',
    name: 'Through The Wall',
    chapterLabel: 'Warp Sector 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Shoot into Orange Portal A to warp out Cyan B Overcharged — or use Move A / Move B (keys 2 / 3) to mount Portals onto ANY wall!',
    walls: [{ x1: 0.48, y1: 0.04, x2: 0.48, y2: 0.96, kind: 'steel' }],
    portals: [
      {
        id: 'A',
        label: 'A',
        ax: 0.34,
        ay: 0.36,
        aAngleDeg: 180,
        bx: 0.58,
        by: 0.52,
        bAngleDeg: 0,
        radius: 0.046,
        colorA: '#F97316',
        colorB: '#22D3EE',
      },
    ],
    targets: [
      { x: 0.76, y: 0.52, radius: 0.032, armored: true },
      { x: 0.87, y: 0.52, radius: 0.031, armored: true },
      { x: 0.32, y: 0.76, radius: 0.03 },
    ],
  },
  {
    id: 2,
    gameId: 'portal',
    name: 'Chimney Drop',
    chapterLabel: 'Warp Sector 1',
    shooter: { x: 0.1, y: 0.66 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Drop your shot into Portal A so it fires straight downward into the sealed bunker!',
    walls: [
      { x1: 0.44, y1: 0.44, x2: 0.94, y2: 0.44, kind: 'steel' },
      { x1: 0.44, y1: 0.44, x2: 0.44, y2: 0.94, kind: 'steel' },
    ],
    portals: [
      {
        id: 'A',
        label: 'A',
        ax: 0.3,
        ay: 0.28,
        aAngleDeg: 180,
        bx: 0.7,
        by: 0.54,
        bAngleDeg: 90,
        radius: 0.046,
        colorA: '#F97316',
        colorB: '#22D3EE',
      },
    ],
    targets: [
      { x: 0.7, y: 0.74, radius: 0.032, armored: true },
      { x: 0.82, y: 0.82, radius: 0.03, armored: true },
      { x: 0.68, y: 0.22, radius: 0.03 },
    ],
  },
  {
    id: 3,
    gameId: 'portal',
    name: 'Double Warp Relay',
    chapterLabel: 'Warp Sector 1',
    shooter: { x: 0.1, y: 0.28 },
    maxShots: 3,
    maxBounces: 6,
    hint: 'Chain through Portal A and then Portal B to wipe every armored chamber in a single warp shot!',
    walls: [
      { x1: 0.38, y1: 0.04, x2: 0.38, y2: 0.64, kind: 'steel' },
      { x1: 0.66, y1: 0.36, x2: 0.66, y2: 0.96, kind: 'steel' },
    ],
    portals: [
      {
        id: 'A',
        label: 'A',
        ax: 0.26,
        ay: 0.28,
        aAngleDeg: 180,
        bx: 0.52,
        by: 0.2,
        bAngleDeg: 90,
        radius: 0.044,
        colorA: '#F97316',
        colorB: '#22D3EE',
      },
      {
        id: 'B',
        label: 'B',
        ax: 0.52,
        ay: 0.82,
        aAngleDeg: -90,
        bx: 0.8,
        by: 0.78,
        bAngleDeg: -90,
        radius: 0.044,
        colorA: '#A855F7',
        colorB: '#10B981',
      },
    ],
    targets: [
      { x: 0.52, y: 0.52, radius: 0.031, armored: true },
      { x: 0.8, y: 0.44, radius: 0.031, armored: true },
      { x: 0.8, y: 0.22, radius: 0.03, armored: true },
    ],
  },
];

const HANDCRAFTED_BOOMERANG: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'boomerang',
    name: 'First Curve',
    chapterLabel: 'Arc Sector 1',
    shooter: { x: 0.12, y: 0.5 },
    maxShots: 3,
    maxBounces: 5,
    defaultCurveDir: 1,
    hint: 'Move cursor further for a wider loop! Arc right around the steel pillar to sweep all 3 targets in one boomerang throw.',
    walls: [{ x1: 0.44, y1: 0.3, x2: 0.44, y2: 0.72, kind: 'steel' }],
    targets: [
      { x: 0.54, y: 0.22, radius: 0.032 },
      { x: 0.78, y: 0.5, radius: 0.032 },
      { x: 0.54, y: 0.78, radius: 0.032 },
    ],
  },
  {
    id: 2,
    gameId: 'boomerang',
    name: 'Return Backstab',
    chapterLabel: 'Arc Sector 1',
    shooter: { x: 0.12, y: 0.52 },
    maxShots: 3,
    maxBounces: 5,
    defaultCurveDir: 1,
    hint: 'Armored (ARM) targets deflect outbound shots — curve around the bunker so your Golden Return Sweep smashes it from behind!',
    walls: [
      { x1: 0.44, y1: 0.36, x2: 0.44, y2: 0.78, kind: 'steel' },
      { x1: 0.44, y1: 0.36, x2: 0.68, y2: 0.36, kind: 'steel' },
    ],
    targets: [
      { x: 0.54, y: 0.2, radius: 0.031 },
      { x: 0.82, y: 0.46, radius: 0.031 },
      { x: 0.58, y: 0.6, radius: 0.033, armored: true },
    ],
  },
  {
    id: 3,
    gameId: 'boomerang',
    name: 'Double Alley Sweep',
    chapterLabel: 'Arc Sector 1',
    shooter: { x: 0.12, y: 0.46 },
    maxShots: 3,
    maxBounces: 5,
    defaultCurveDir: -1,
    hint: 'Flip Curve Left / Right (button, Space, or right-click) to thread both alleys and catch your boomerang for +1 Throw!',
    walls: [
      { x1: 0.38, y1: 0.06, x2: 0.38, y2: 0.44, kind: 'steel' },
      { x1: 0.66, y1: 0.56, x2: 0.66, y2: 0.94, kind: 'steel' },
    ],
    targets: [
      { x: 0.52, y: 0.24, radius: 0.03 },
      { x: 0.82, y: 0.38, radius: 0.03 },
      { x: 0.5, y: 0.78, radius: 0.031, armored: true },
      { x: 0.26, y: 0.74, radius: 0.03 },
    ],
  },
];

const HANDCRAFTED_PINBALL: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'pinball',
    name: 'Bumper Ignition',
    chapterLabel: 'Arcade Table 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 7,
    hint: 'Ricochet off the glowing Pinball Bumper to boost to Power ×2 and shatter P2 targets — every bumper refunds +1 bounce!',
    walls: [
      { x1: 0.72, y1: 0.06, x2: 0.94, y2: 0.24, kind: 'mirror' },
      { x1: 0.72, y1: 0.94, x2: 0.94, y2: 0.76, kind: 'mirror' },
    ],
    bumpers: [
      { x: 0.42, y: 0.5, radius: 0.044, boostMult: 1.26, color: '#FACC15' },
    ],
    targets: [
      { x: 0.68, y: 0.24, radius: 0.032, requiredPower: 2 },
      { x: 0.82, y: 0.5, radius: 0.031 },
      { x: 0.68, y: 0.76, radius: 0.032, requiredPower: 2 },
    ],
  },
  {
    id: 2,
    gameId: 'pinball',
    name: 'Pinball Triangle',
    chapterLabel: 'Arcade Table 1',
    shooter: { x: 0.1, y: 0.52 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Chain hits inside the 3-bumper cluster to ignite Power ×3 (OVERDRIVE) and smash the P3 vault target!',
    walls: [
      { x1: 0.68, y1: 0.06, x2: 0.68, y2: 0.34, kind: 'steel' },
      { x1: 0.68, y1: 0.66, x2: 0.68, y2: 0.94, kind: 'steel' },
    ],
    bumpers: [
      { x: 0.38, y: 0.34, radius: 0.041, boostMult: 1.24, color: '#FACC15' },
      { x: 0.38, y: 0.68, radius: 0.041, boostMult: 1.24, color: '#F472B6' },
      { x: 0.55, y: 0.51, radius: 0.041, boostMult: 1.28, color: '#38BDF8' },
    ],
    targets: [
      { x: 0.54, y: 0.2, radius: 0.03, requiredPower: 2 },
      { x: 0.84, y: 0.5, radius: 0.034, requiredPower: 3 },
      { x: 0.54, y: 0.82, radius: 0.03, requiredPower: 2 },
    ],
  },
  {
    id: 3,
    gameId: 'pinball',
    name: 'Overdrive Vault',
    chapterLabel: 'Arcade Table 1',
    shooter: { x: 0.1, y: 0.26 },
    maxShots: 3,
    maxBounces: 8,
    hint: 'Bank off twin bumpers and mirrors to reach Overdrive speed and intercept the patrolling P3 target!',
    walls: [
      { x1: 0.44, y1: 0.48, x2: 0.66, y2: 0.48, kind: 'mirror' },
      { x1: 0.78, y1: 0.08, x2: 0.94, y2: 0.28, kind: 'mirror' },
    ],
    bumpers: [
      { x: 0.34, y: 0.32, radius: 0.04, boostMult: 1.26, color: '#FACC15' },
      { x: 0.56, y: 0.72, radius: 0.042, boostMult: 1.28, color: '#38BDF8' },
    ],
    targets: [
      { x: 0.64, y: 0.24, radius: 0.03, requiredPower: 2 },
      { x: 0.84, y: 0.54, radius: 0.033, requiredPower: 3, patrolDy: 0.14, patrolSpeed: 1.2 },
      { x: 0.34, y: 0.78, radius: 0.03, requiredPower: 2 },
    ],
  },
];

const HANDCRAFTED_SONAR: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'sonar',
    name: 'First Echo',
    chapterLabel: 'Stealth Sector 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 6,
    sonarPings: 3,
    hint: 'Your initial Sonar Ping reveals hidden walls & targets! Press Ping (Space / Right-Click) anytime, and wall bounces emit extra echoes.',
    walls: [
      { x1: 0.44, y1: 0.42, x2: 0.44, y2: 0.94, kind: 'steel' },
      { x1: 0.68, y1: 0.06, x2: 0.68, y2: 0.52, kind: 'mirror' },
    ],
    targets: [
      { x: 0.56, y: 0.22, radius: 0.032 },
      { x: 0.58, y: 0.74, radius: 0.032 },
      { x: 0.84, y: 0.68, radius: 0.032 },
    ],
  },
  {
    id: 2,
    gameId: 'sonar',
    name: 'Shadow Bankshot',
    chapterLabel: 'Stealth Sector 1',
    shooter: { x: 0.1, y: 0.66 },
    maxShots: 3,
    maxBounces: 6,
    sonarPings: 3,
    hint: 'Map the central bunker with a Sonar Ping, then bank off the ceiling — every ricochet sends a fresh echo pulse!',
    walls: [
      { x1: 0.38, y1: 0.36, x2: 0.66, y2: 0.36, kind: 'steel' },
      { x1: 0.38, y1: 0.36, x2: 0.38, y2: 0.86, kind: 'steel' },
    ],
    targets: [
      { x: 0.54, y: 0.18, radius: 0.031 },
      { x: 0.56, y: 0.64, radius: 0.032 },
      { x: 0.82, y: 0.72, radius: 0.031 },
    ],
  },
  {
    id: 3,
    gameId: 'sonar',
    name: 'Midnight Patrol',
    chapterLabel: 'Stealth Sector 1',
    shooter: { x: 0.1, y: 0.5 },
    maxShots: 3,
    maxBounces: 7,
    sonarPings: 3,
    hint: 'Time your Sonar Ping to track the patrolling target in the dark — Slow-Mo Kill Cam lights up the entire room!',
    walls: [
      { x1: 0.36, y1: 0.06, x2: 0.36, y2: 0.44, kind: 'steel' },
      { x1: 0.62, y1: 0.56, x2: 0.62, y2: 0.94, kind: 'steel' },
    ],
    targets: [
      { x: 0.52, y: 0.24, radius: 0.031 },
      { x: 0.78, y: 0.42, radius: 0.032, patrolDy: 0.16, patrolSpeed: 1.35 },
      { x: 0.48, y: 0.78, radius: 0.031 },
    ],
  },
];

function mergeWithSeeded(
  handcrafted: TrickshotLevelDef[],
  seeded: TrickshotLevelDef[]
): TrickshotLevelDef[] {
  const tail = seeded.slice(handcrafted.length).map((lvl, idx) => ({
    ...lvl,
    id: handcrafted.length + idx + 1,
  }));
  return [...handcrafted, ...tail];
}

const HANDCRAFTED_BLADE_BOOMERANG: TrickshotLevelDef[] = [
  {
    id: 1,
    gameId: 'bladeboomerang',
    name: 'First Timber Slice',
    chapterLabel: 'Sawmill Sector 1',
    shooter: { x: 0.11, y: 0.5 },
    maxShots: 3,
    maxBounces: 5,
    defaultCurveDir: 1,
    hint: 'Your serrated Blade Boomerang SHREDS straight through brown Wooden Barricades! Curve right through the planks to wipe all 3 targets.',
    walls: [
      { x1: 0.42, y1: 0.16, x2: 0.42, y2: 0.84, kind: 'wood' },
      { x1: 0.66, y1: 0.36, x2: 0.66, y2: 0.64, kind: 'steel' },
    ],
    targets: [
      { x: 0.56, y: 0.24, radius: 0.032 },
      { x: 0.82, y: 0.5, radius: 0.032 },
      { x: 0.56, y: 0.76, radius: 0.032 },
    ],
  },
  {
    id: 2,
    gameId: 'bladeboomerang',
    name: 'Twin Razor Split',
    chapterLabel: 'Sawmill Sector 1',
    shooter: { x: 0.11, y: 0.5 },
    maxShots: 3,
    maxBounces: 5,
    defaultCurveDir: 1,
    hint: 'Tap mid-flight (or press Space / Split) to split your Blade Boomerang into TWO counter-curving Twin Blades that crack Armored (ARM) targets!',
    walls: [
      { x1: 0.48, y1: 0.36, x2: 0.48, y2: 0.64, kind: 'steel' },
      { x1: 0.64, y1: 0.1, x2: 0.64, y2: 0.36, kind: 'wood' },
      { x1: 0.64, y1: 0.64, x2: 0.64, y2: 0.9, kind: 'wood' },
    ],
    targets: [
      { x: 0.76, y: 0.24, radius: 0.032, armored: true },
      { x: 0.76, y: 0.76, radius: 0.032, armored: true },
      { x: 0.34, y: 0.5, radius: 0.03 },
    ],
  },
  {
    id: 3,
    gameId: 'bladeboomerang',
    name: 'Sawmill Vault',
    chapterLabel: 'Sawmill Sector 1',
    shooter: { x: 0.11, y: 0.46 },
    maxShots: 3,
    maxBounces: 6,
    defaultCurveDir: 1,
    hint: 'Carve through both timber walls, split mid-air to clear both armored vaults, and catch a returning blade for +1 Throw!',
    walls: [
      { x1: 0.36, y1: 0.14, x2: 0.36, y2: 0.54, kind: 'wood' },
      { x1: 0.36, y1: 0.64, x2: 0.36, y2: 0.9, kind: 'steel' },
      { x1: 0.64, y1: 0.34, x2: 0.64, y2: 0.78, kind: 'wood' },
      { x1: 0.78, y1: 0.08, x2: 0.92, y2: 0.24, kind: 'mirror' },
    ],
    targets: [
      { x: 0.5, y: 0.24, radius: 0.031 },
      { x: 0.82, y: 0.42, radius: 0.032, armored: true },
      { x: 0.8, y: 0.74, radius: 0.032, armored: true },
      { x: 0.5, y: 0.78, radius: 0.03 },
    ],
  },
];

export const TRICKSHOT_LEVELS_BY_GAME: Record<
  TrickshotGameId,
  TrickshotLevelDef[]
> = {
  whistle: mergeWithSeeded(
    HANDCRAFTED_WHISTLE,
    seededWhistleRaw as TrickshotLevelDef[]
  ),
  prism: mergeWithSeeded(
    HANDCRAFTED_PRISM,
    seededPrismRaw as TrickshotLevelDef[]
  ),
  portal: mergeWithSeeded(
    HANDCRAFTED_PORTAL,
    seededPortalRaw as TrickshotLevelDef[]
  ),
  boomerang: mergeWithSeeded(
    HANDCRAFTED_BOOMERANG,
    seededBoomerangRaw as TrickshotLevelDef[]
  ),
  bladeboomerang: mergeWithSeeded(
    HANDCRAFTED_BLADE_BOOMERANG,
    seededBladeBoomerangRaw as TrickshotLevelDef[]
  ),
  pinball: mergeWithSeeded(
    HANDCRAFTED_PINBALL,
    seededPinballRaw as TrickshotLevelDef[]
  ),
  sonar: mergeWithSeeded(
    HANDCRAFTED_SONAR,
    seededSonarRaw as TrickshotLevelDef[]
  ),
};

function storageKey(gameId: TrickshotGameId): string {
  return `trickshot_pack_progress_${gameId}_v1`;
}

export function loadTrickshotProgress(
  gameId: TrickshotGameId
): TrickshotProgress {
  try {
    const raw = localStorage.getItem(storageKey(gameId));
    if (raw) {
      const p = JSON.parse(raw) as Partial<TrickshotProgress>;
      const bestStars = p.bestStars ?? {};
      return {
        bestStars,
        oneShotClears: p.oneShotClears ?? 0,
        clearedCount: Object.keys(bestStars).length,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { bestStars: {}, oneShotClears: 0, clearedCount: 0 };
}

export function recordTrickshotClear(
  gameId: TrickshotGameId,
  levelId: number,
  stars: number,
  isOneShot: boolean
): TrickshotProgress {
  const prev = loadTrickshotProgress(gameId);
  const prevStars = prev.bestStars[levelId] ?? 0;
  const bestStars = {
    ...prev.bestStars,
    [levelId]: Math.max(prevStars, stars),
  };
  const next: TrickshotProgress = {
    bestStars,
    oneShotClears:
      prev.oneShotClears + (isOneShot && prevStars < 3 ? 1 : 0),
    clearedCount: Object.keys(bestStars).length,
  };
  try {
    localStorage.setItem(storageKey(gameId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

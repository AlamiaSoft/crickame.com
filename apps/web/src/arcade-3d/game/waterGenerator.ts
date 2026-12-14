import { createSeededRng, hashString } from './rng';
import {
  AquaHazard,
  AquaHoop,
  AquaSeesaw,
  BonusBubble,
  CrossCurrent,
  OneWayFlap,
  PieceColorKey,
  PieceKind,
  PinballBumper,
  PressureSwitch,
  RingPeg,
  ScorePocket,
  SeaCreature,
  SluiceGate,
  SolidLedge,
  WaterCartridge,
  WaterLevelBoard,
  WaterPiece,
  WaterWheel,
} from './waterTypes';

export const TANK_W = 460;
export const TANK_H = 620;
export const WATER_SURFACE_Y = 42;
export const LEFT_NOZZLE_X = 114;
export const RIGHT_NOZZLE_X = 346;
export const NOZZLE_Y = TANK_H - 12;

export const PIECE_PALETTES: Record<
  PieceColorKey,
  { fill: string; highlight: string; deep: string; glow: string }
> = {
  coral: {
    fill: '#FB7185',
    highlight: '#FFE4E6',
    deep: '#BE123C',
    glow: 'rgba(251, 113, 133, 0.55)',
  },
  amber: {
    fill: '#FBBF24',
    highlight: '#FEF3C7',
    deep: '#B45309',
    glow: 'rgba(251, 191, 36, 0.55)',
  },
  cyan: {
    fill: '#22D3EE',
    highlight: '#CFFAFE',
    deep: '#0E7490',
    glow: 'rgba(34, 211, 238, 0.58)',
  },
  emerald: {
    fill: '#34D399',
    highlight: '#D1FAE5',
    deep: '#047857',
    glow: 'rgba(52, 211, 153, 0.55)',
  },
  violet: {
    fill: '#A78BFA',
    highlight: '#EDE9FE',
    deep: '#6D28D9',
    glow: 'rgba(167, 139, 250, 0.55)',
  },
  rose: {
    fill: '#F472B6',
    highlight: '#FCE7F3',
    deep: '#9D174D',
    glow: 'rgba(244, 114, 182, 0.55)',
  },
};

const COLOR_CYCLE: PieceColorKey[] = ['coral', 'amber', 'cyan', 'emerald', 'violet', 'rose'];

const WATER_PALETTES = [
  { top: '#0B4A6F', bottom: '#07223B' }, // Crystal Lagoon
  { top: '#0D5C63', bottom: '#062730' }, // Tropical Teal
  { top: '#1E3A8A', bottom: '#0A1942' }, // Deep Sapphire
  { top: '#3B2667', bottom: '#11163A' }, // Bioluminescent Dusk
];

export const CARTRIDGE_META: Record<
  WaterCartridge,
  { label: string; shortLabel: string; tagline: string; accent: string }
> = {
  REMIX: {
    label: 'Remix Campaign',
    shortLabel: 'Remix',
    tagline: 'Pinball, rings, hoops & scrolling reef platformers',
    accent: '#22D3EE',
  },
  PINBALL: {
    label: 'Aqua Pinball',
    shortLabel: 'Pinball',
    tagline: 'Bumpers, waterwheels, pufferfish & scoring pockets',
    accent: '#FB7185',
  },
  RINGS: {
    label: 'Ring Toss',
    shortLabel: 'Rings',
    tagline: 'Float buoyant rings onto pegs past darting fish',
    accent: '#FBBF24',
  },
  HOOPS: {
    label: 'Aqua Hoops',
    shortLabel: 'Hoops',
    tagline: 'Swish underwater shots off backboards & jellyfish',
    accent: '#34D399',
  },
  CLIMB: {
    label: 'Vertical Climb',
    shortLabel: 'Climb ↑',
    tagline: 'Scrolling multi-floor water tower platformer',
    accent: '#A78BFA',
  },
  REEF_RUN: {
    label: 'Reef Run',
    shortLabel: 'Reef →',
    tagline: 'Horizontal twin-jet underwater platformer',
    accent: '#38BDF8',
  },
  DAILY: {
    label: 'Daily UTC',
    shortLabel: 'Daily',
    tagline: 'Global seeded daily water challenge',
    accent: '#38BDF8',
  },
};

function makePieces(
  count: number,
  kind: PieceKind,
  rng: () => number,
  tankW: number,
  tankH: number,
  startId = 1
): WaterPiece[] {
  const pieces: WaterPiece[] = [];
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? LEFT_NOZZLE_X : RIGHT_NOZZLE_X;
    const jitterX = (rng() - 0.5) * 68;
    const x = Math.max(46, Math.min(tankW - 46, side + jitterX));
    const y = tankH - 42 - Math.floor(i / 2) * 32 - rng() * 14;
    const r = kind === 'RING' ? 17 : kind === 'SUB' ? 15.5 : kind === 'PEARL' ? 14.5 : 13.5;
    pieces.push({
      id: startId + i,
      kind,
      color: COLOR_CYCLE[i % COLOR_CYCLE.length],
      x,
      y,
      prevX: x,
      prevY: y,
      vx: (rng() - 0.5) * 20,
      vy: 0,
      r,
      angle: rng() * Math.PI * 2,
      angularVel: 0,
      gravityScale: kind === 'RING' ? 0.72 : kind === 'SUB' ? 0.76 : kind === 'PEARL' ? 0.84 : 1.0,
      seatedPegId: null,
      lockedPocketId: null,
      hoopCooldown: 0,
      invulnTimer: 0,
      trail: [],
      flash: 0,
    });
  }
  return pieces;
}

function makeBonuses(coords: [number, number][]): BonusBubble[] {
  return coords.map(([x, y], idx) => ({
    id: idx + 1,
    x,
    y,
    baseY: y,
    r: 11,
    collected: false,
    phase: idx * 1.15,
  }));
}

function makeMiniFishSchool(
  count: number,
  tankW: number,
  yMin: number,
  yMax: number,
  rng: () => number,
  uid: () => number
): SeaCreature[] {
  const palettes = [
    { color: '#FB923C', accent: '#FFFFFF' }, // Clownfish
    { color: '#38BDF8', accent: '#FEF08A' }, // Blue Tang
    { color: '#F472B6', accent: '#CFFAFE' }, // Reef Tetra
    { color: '#FBBF24', accent: '#F8FAFC' }, // Sunburst Guppy
  ];
  const list: SeaCreature[] = [];
  for (let i = 0; i < count; i++) {
    const pal = palettes[i % palettes.length];
    const fx = 64 + rng() * (tankW - 128);
    const fy = yMin + rng() * Math.max(40, yMax - yMin);
    const dir: 1 | -1 = rng() < 0.5 ? 1 : -1;
    list.push({
      id: uid(),
      kind: 'MINI_FISH',
      x: fx,
      y: fy,
      vx: dir * (38 + rng() * 28),
      vy: 0,
      baseX: fx,
      baseY: fy,
      patrolMinX: 34,
      patrolMaxX: tankW - 34,
      r: 12,
      facing: dir,
      color: pal.color,
      accent: pal.accent,
      phase: rng() * Math.PI * 2,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });
  }
  return list;
}

type Archetype =
  | 'PINBALL_CLASSIC'
  | 'RING_TOSS'
  | 'AQUA_HOOPS'
  | 'BUBBLE_CLIMB'
  | 'REEF_RUN'
  | 'SWITCH_PINBALL'
  | 'HYBRID_ARENA';

function chooseArchetype(
  cartridge: WaterCartridge,
  level: number,
  rng: () => number
): Archetype {
  if (cartridge === 'PINBALL') return level % 3 === 0 ? 'SWITCH_PINBALL' : 'PINBALL_CLASSIC';
  if (cartridge === 'RINGS') return 'RING_TOSS';
  if (cartridge === 'HOOPS') return 'AQUA_HOOPS';
  if (cartridge === 'CLIMB') return 'BUBBLE_CLIMB';
  if (cartridge === 'REEF_RUN') return 'REEF_RUN';

  // REMIX & DAILY: Showcase every pillar cleanly in Levels 1-5, then procedurally mash up!
  if (level === 1) return 'PINBALL_CLASSIC';
  if (level === 2) return 'RING_TOSS';
  if (level === 3) return 'AQUA_HOOPS';
  if (level === 4) return 'BUBBLE_CLIMB';
  if (level === 5) return 'REEF_RUN';

  const pool: Archetype[] = [
    'SWITCH_PINBALL',
    'HYBRID_ARENA',
    'REEF_RUN',
    'BUBBLE_CLIMB',
    'RING_TOSS',
    'AQUA_HOOPS',
    'PINBALL_CLASSIC',
  ];
  return pool[Math.floor(rng() * pool.length)];
}

export function generateWaterBoard(
  cartridge: WaterCartridge,
  level: number,
  seedKey: string
): WaterLevelBoard {
  const rng = createSeededRng(hashString(`${seedKey}:${cartridge}:L${level}`));
  const archetype = chooseArchetype(cartridge, level, rng);
  const tint = WATER_PALETTES[(level - 1) % WATER_PALETTES.length];
  const tier = Math.min(5, Math.floor((level - 1) / 2));

  const ledges: SolidLedge[] = [];
  const bumpers: PinballBumper[] = [];
  const pockets: ScorePocket[] = [];
  const pegs: RingPeg[] = [];
  const hoops: AquaHoop[] = [];
  const flaps: OneWayFlap[] = [];
  const switches: PressureSwitch[] = [];
  const gates: SluiceGate[] = [];
  const wheels: WaterWheel[] = [];
  const currents: CrossCurrent[] = [];
  const seesaws: AquaSeesaw[] = [];
  const creatures: SeaCreature[] = [];
  const hazards: AquaHazard[] = [];
  let bonuses: BonusBubble[] = [];
  let pieces: WaterPiece[] = [];

  let nextId = 1;
  const uid = () => nextId++;

  // =========================================================================
  // 1) VERTICAL SCROLLING PLATFORMER — BUBBLE CLIMB SHAFT (460 x 1060)
  // =========================================================================
  if (archetype === 'BUBBLE_CLIMB') {
    const w = TANK_W;
    const h = 1060;
    const spawnPoint = { x: w * 0.5, y: h - 68 };

    // Hero Pearl + 1 companion pearl so you can race or trigger switches easily!
    const hero: WaterPiece = {
      id: uid(),
      isHero: true,
      kind: 'PEARL',
      color: 'cyan',
      x: spawnPoint.x,
      y: spawnPoint.y,
      prevX: spawnPoint.x,
      prevY: spawnPoint.y,
      vx: 0,
      vy: 0,
      r: 15,
      angle: 0,
      angularVel: 0,
      gravityScale: 0.78,
      seatedPegId: null,
      lockedPocketId: null,
      hoopCooldown: 0,
      invulnTimer: 0,
      trail: [],
      flash: 0,
    };
    pieces = [hero];

    // Top curved guide bevels
    ledges.push(
      { id: uid(), x1: 6, y1: 112, x2: 52, y2: 52, thickness: 8, color: 'rgba(186,230,253,0.38)' },
      { id: uid(), x1: w - 6, y1: 112, x2: w - 52, y2: 52, thickness: 8, color: 'rgba(186,230,253,0.38)' }
    );

    // Floor 1 (y = 855): One-way acrylic flaps on both wings so you never fall back to the very bottom!
    ledges.push({ id: uid(), x1: 162, y1: 855, x2: 298, y2: 855, thickness: 10, color: '#38BDF8' });
    flaps.push(
      { id: uid(), xLeft: 24, xRight: 156, y: 855, hingeSide: 'LEFT', openAngle: 0, color: '#34D399' },
      { id: uid(), xLeft: 304, xRight: w - 24, y: 855, hingeSide: 'RIGHT', openAngle: 0, color: '#34D399' }
    );

    // Floor 2 (y = 655): Jellyfish Trampoline + Rhythmic Pufferfish + Cross-Current
    ledges.push(
      { id: uid(), x1: 24, y1: 655, x2: 142, y2: 655, thickness: 10, color: '#38BDF8' },
      { id: uid(), x1: w - 142, y1: 655, x2: w - 24, y2: 655, thickness: 10, color: '#38BDF8' }
    );
    flaps.push({
      id: uid(),
      xLeft: 148,
      xRight: 312,
      y: 655,
      hingeSide: rng() < 0.5 ? 'LEFT' : 'RIGHT',
      openAngle: 0,
      color: '#34D399',
    });

    // Drifting Jellyfish trampoline lifting from Floor 1 -> Floor 2
    creatures.push({
      id: uid(),
      kind: 'JELLY',
      x: 230,
      y: 765,
      vx: 0,
      vy: 0,
      baseX: 230,
      baseY: 765,
      patrolMinX: 110,
      patrolMaxX: 350,
      r: 22,
      facing: 1,
      color: '#C084FC',
      accent: '#F5D0FE',
      phase: 0.4,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    // Rhythmic Pufferfish guarding mid-shaft
    creatures.push({
      id: uid(),
      kind: 'PUFFER',
      x: 230,
      y: 552,
      vx: 28,
      vy: 0,
      baseX: 230,
      baseY: 552,
      patrolMinX: 120,
      patrolMaxX: 340,
      r: 18,
      facing: 1,
      color: '#FBBF24',
      accent: '#FEF3C7',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    // Floor 3 (y = 445): Pressure Switch ledge + Patrolling Hermit Crab + Spiky Urchin hazard
    const swLeft = rng() < 0.5;
    const gateId = uid();
    const swX = swLeft ? 92 : w - 92;
    ledges.push({
      id: uid(),
      x1: swLeft ? 24 : w - 160,
      y1: 445,
      x2: swLeft ? 160 : w - 24,
      y2: 445,
      thickness: 10,
      color: '#FBBF24',
    });
    switches.push({
      id: uid(),
      x: swX,
      y: 438,
      w: 76,
      linkedGateId: gateId,
      pressed: false,
      latched: false,
      holdTime: 0,
      color: '#FBBF24',
    });
    flaps.push({
      id: uid(),
      xLeft: swLeft ? 172 : 148,
      xRight: swLeft ? 312 : 288,
      y: 445,
      hingeSide: swLeft ? 'RIGHT' : 'LEFT',
      openAngle: 0,
      color: '#34D399',
    });

    // Patrolling Hermit Crab on Floor 1 middle shelf!
    creatures.push({
      id: uid(),
      kind: 'CRAB',
      x: 230,
      y: 841,
      vx: 44,
      vy: 0,
      baseX: 230,
      baseY: 841,
      patrolMinX: 174,
      patrolMaxX: 286,
      r: 15,
      facing: 1,
      color: '#FB7185',
      accent: '#FDE047',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    // Spiky Sea Urchin on opposite side of Floor 3
    hazards.push({
      id: uid(),
      kind: 'URCHIN',
      x: swLeft ? w - 64 : 64,
      y: 495,
      r: 17,
      phase: 0,
      pulse: 0,
    });

    // Cross-current helping sweep toward the switch
    currents.push({
      id: uid(),
      x: 70,
      y: 500,
      w: 320,
      h: 36,
      dir: swLeft ? -1 : 1,
      strength: 160,
      phase: 0,
    });

    // Floor 4 (y = 246): Glass Sluice Gate unsealing the sunlit Crown Vault!
    ledges.push(
      { id: uid(), x1: 22, y1: 246, x2: 154, y2: 246, thickness: 10, color: '#A78BFA' },
      { id: uid(), x1: 306, y1: 246, x2: w - 22, y2: 246, thickness: 10, color: '#A78BFA' }
    );
    gates.push({
      id: gateId,
      x1: 158,
      y1: 246,
      x2: 302,
      y2: 246,
      openProgress: 0,
      isOpen: false,
      color: '#FBBF24',
    });

    // Sunlit Surface Crown Vault!
    pockets.push({
      id: uid(),
      x: w * 0.5,
      y: 146,
      w: 72,
      h: 40,
      label: 'CROWN',
      isVault: true,
      filledByPieceId: null,
      pulse: 0,
      alignGlow: 0,
    });

    creatures.push(...makeMiniFishSchool(4, w, 290, 930, rng, uid));
    bonuses = makeBonuses([
      [230, 710],
      [swLeft ? 320 : 140, 360],
      [230, 198],
    ]);

    return {
      level,
      title: 'Vertical Shaft Climb',
      subtitle: 'Climb 4 flooded decks past pufferfish & crabs, hit the switch & reach the Crown!',
      boardKindLabel: 'Vertical Platformer',
      cameraMode: 'VERTICAL_SCROLL',
      tankW: w,
      tankH: h,
      goalType: 'CLIMB_VAULT',
      goalTarget: 1,
      goalLabel: 'Crown Vault',
      timeLimitSec: 65,
      parTimeSec: 36,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // =========================================================================
  // 2) HORIZONTAL SCROLLING PLATFORMER — PANORAMIC REEF RUN (1280 x 560)
  // =========================================================================
  if (archetype === 'REEF_RUN') {
    const w = 1280;
    const h = 560;
    const spawnPoint = { x: 88, y: 310 };

    const sub: WaterPiece = {
      id: uid(),
      isHero: true,
      kind: 'SUB',
      color: 'amber',
      x: spawnPoint.x,
      y: spawnPoint.y,
      prevX: spawnPoint.x,
      prevY: spawnPoint.y,
      vx: 30,
      vy: 0,
      r: 15.5,
      angle: 0,
      angularVel: 0,
      gravityScale: 0.72,
      seatedPegId: null,
      lockedPocketId: null,
      hoopCooldown: 0,
      invulnTimer: 0,
      trail: [],
      flash: 0,
    };
    pieces = [sub];

    // Reef Coral Canyon Ledges (upper & lower obstacles to weave through!)
    ledges.push(
      // Zone 1 Reef Arch
      { id: uid(), x1: 220, y1: 110, x2: 220, y2: 248, thickness: 12, color: '#38BDF8' },
      { id: uid(), x1: 220, y1: 420, x2: 375, y2: 420, thickness: 12, color: '#38BDF8' },
      // Zone 2 Mid Reef Shelf + Switch Pedestal
      { id: uid(), x1: 500, y1: 360, x2: 655, y2: 360, thickness: 12, color: '#38BDF8' },
      { id: uid(), x1: 695, y1: 185, x2: 835, y2: 185, thickness: 10, color: '#FBBF24' },
      // Zone 3 Airlock Chamber Walls (top & bottom of vertical sluice gate!)
      { id: uid(), x1: 995, y1: 48, x2: 995, y2: 205, thickness: 12, color: '#A78BFA' },
      { id: uid(), x1: 995, y1: 355, x2: 995, y2: h - 18, thickness: 12, color: '#A78BFA' }
    );

    // One-way boost flap in Zone 1
    flaps.push({
      id: uid(),
      xLeft: 380,
      xRight: 495,
      y: 360,
      hingeSide: 'LEFT',
      openAngle: 0,
      color: '#34D399',
    });

    // Pressure Switch on Zone 2 upper shelf -> opens Vertical Airlock Sluice Gate!
    const gateId = uid();
    switches.push({
      id: uid(),
      x: 765,
      y: 178,
      w: 78,
      linkedGateId: gateId,
      pressed: false,
      latched: false,
      holdTime: 0,
      color: '#FBBF24',
    });

    gates.push({
      id: gateId,
      x1: 995,
      y1: 208,
      x2: 995,
      y2: 352,
      vertical: true,
      openProgress: 0,
      isOpen: false,
      color: '#FBBF24',
    });

    // Jellyfish Trampolines across the canyon!
    creatures.push(
      {
        id: uid(),
        kind: 'JELLY',
        x: 318,
        y: 342,
        vx: 0,
        vy: 0,
        baseX: 318,
        baseY: 342,
        patrolMinX: 280,
        patrolMaxX: 360,
        r: 22,
        facing: 1,
        color: '#C084FC',
        accent: '#F5D0FE',
        phase: 0,
        inflate: 0,
        bounceAnim: 0,
        fleeTimer: 0,
      },
      {
        id: uid(),
        kind: 'JELLY',
        x: 880,
        y: 390,
        vx: 0,
        vy: 0,
        baseX: 880,
        baseY: 390,
        patrolMinX: 840,
        patrolMaxX: 930,
        r: 22,
        facing: 1,
        color: '#22D3EE',
        accent: '#CFFAFE',
        phase: 1.8,
        inflate: 0,
        bounceAnim: 0,
        fleeTimer: 0,
      }
    );

    // Rhythmic Pufferfish & Patrolling Hermit Crab
    creatures.push(
      {
        id: uid(),
        kind: 'PUFFER',
        x: 615,
        y: 235,
        vx: 32,
        vy: 0,
        baseX: 615,
        baseY: 235,
        patrolMinX: 525,
        patrolMaxX: 670,
        r: 18,
        facing: 1,
        color: '#FBBF24',
        accent: '#FEF3C7',
        phase: 0.7,
        inflate: 0,
        bounceAnim: 0,
        fleeTimer: 0,
      },
      {
        id: uid(),
        kind: 'CRAB',
        x: 565,
        y: 346,
        vx: 46,
        vy: 0,
        baseX: 565,
        baseY: 346,
        patrolMinX: 515,
        patrolMaxX: 638,
        r: 15,
        facing: 1,
        color: '#FB7185',
        accent: '#FDE047',
        phase: 0,
        inflate: 0,
        bounceAnim: 0,
        fleeTimer: 0,
      }
    );

    // Forward Reef Jetstream Current
    currents.push({
      id: uid(),
      x: 340,
      y: 152,
      w: 250,
      h: 42,
      dir: 1,
      strength: 215,
      phase: 0,
    });

    // Spiky Sea Urchins on canyon floor
    hazards.push(
      { id: uid(), kind: 'URCHIN', x: 445, y: 492, r: 18, phase: 0.2, pulse: 0 },
      { id: uid(), kind: 'URCHIN', x: 760, y: 472, r: 18, phase: 1.5, pulse: 0 }
    );

    // Spinning waterwheel booster inside Zone 2
    wheels.push({
      id: uid(),
      x: 840,
      y: 280,
      r: 36,
      angle: 0,
      angularVel: 1.1,
      color: '#34D399',
    });

    // Finish Airlock Vault at far right!
    pockets.push({
      id: uid(),
      x: 1152,
      y: 282,
      w: 76,
      h: 44,
      label: 'AIRLOCK',
      isVault: true,
      filledByPieceId: null,
      pulse: 0,
      alignGlow: 0,
    });

    creatures.push(...makeMiniFishSchool(6, w, 120, 440, rng, uid));
    bonuses = makeBonuses([
      [295, 225],
      [585, 145],
      [915, 250],
    ]);

    return {
      level,
      title: 'Panoramic Reef Run',
      subtitle: 'Left Jet steers Right · Right Jet steers Left! Hit the switch & dock in the Airlock!',
      boardKindLabel: 'Horizontal Platformer',
      cameraMode: 'HORIZONTAL_SCROLL',
      tankW: w,
      tankH: h,
      goalType: 'REEF_FINISH',
      goalTarget: 1,
      goalLabel: 'Reach Airlock',
      timeLimitSec: 65,
      parTimeSec: 34,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // =========================================================================
  // FIXED SINGLE-SCREEN HANDHELD WATER TANKS (460 x 620)
  // =========================================================================
  const w = TANK_W;
  const h = TANK_H;
  const spawnPoint = { x: w * 0.5, y: h - 68 };

  ledges.push(
    { id: uid(), x1: 6, y1: 112, x2: 52, y2: 52, thickness: 8, color: 'rgba(186,230,253,0.38)' },
    { id: uid(), x1: w - 6, y1: 112, x2: w - 52, y2: 52, thickness: 8, color: 'rgba(186,230,253,0.38)' }
  );

  // 3) AQUA PINBALL
  if (archetype === 'PINBALL_CLASSIC') {
    const pocketCount = Math.min(4, 3 + (level >= 6 ? 1 : 0));
    const ballCount = pocketCount + 2;
    pieces = makePieces(ballCount, 'BALL', rng, w, h);

    const pocketCoords: [number, number][] =
      pocketCount === 3
        ? [
            [110, 206 + (rng() - 0.5) * 24],
            [230, 148 + (rng() - 0.5) * 22],
            [350, 206 + (rng() - 0.5) * 24],
          ]
        : [
            [92, 222],
            [184, 144],
            [276, 144],
            [368, 222],
          ];

    pocketCoords.forEach(([px, py], i) => {
      pockets.push({
        id: uid(),
        x: px,
        y: py,
        w: 60,
        h: 34,
        label: `${(i + 1) * 100}`,
        isVault: false,
        filledByPieceId: null,
        pulse: 0,
        alignGlow: 0,
      });
    });

    const bumperY = 308 + (rng() - 0.5) * 18;
    bumpers.push(
      { id: uid(), x: 146, y: bumperY, r: 21, color: '#FB7185', points: 40, pulse: 0 },
      { id: uid(), x: 314, y: bumperY, r: 21, color: '#22D3EE', points: 40, pulse: 0 }
    );

    // Living Jellyfish Trampoline OR Rhythmic Pufferfish in center!
    creatures.push({
      id: uid(),
      kind: level === 1 ? 'JELLY' : 'PUFFER',
      x: 230,
      y: bumperY - 52,
      vx: level === 1 ? 0 : 24,
      vy: 0,
      baseX: 230,
      baseY: bumperY - 52,
      patrolMinX: 165,
      patrolMaxX: 295,
      r: 20,
      facing: 1,
      color: level === 1 ? '#C084FC' : '#FBBF24',
      accent: '#FEF3C7',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    wheels.push({
      id: uid(),
      x: 230 + (rng() - 0.5) * 34,
      y: 422,
      r: 40,
      angle: rng() * Math.PI,
      angularVel: 0.7,
      color: '#38BDF8',
    });

    // Subtle Drain Vent hazard at bottom center on Level 2+
    if (level >= 2) {
      hazards.push({ id: uid(), kind: 'DRAIN', x: 230, y: h - 34, r: 16, phase: 0, pulse: 0 });
    }

    creatures.push(...makeMiniFishSchool(3, w, 160, 440, rng, uid));
    bonuses = makeBonuses([
      [230, 212],
      [92, 310],
      [368, 310],
    ]);

    return {
      level,
      title: level === 1 ? 'Pinball Cascade' : `Pinball Reef ${level}`,
      subtitle: 'Bounce spheres off bumpers & jellyfish into every glowing pocket before time runs out!',
      boardKindLabel: 'Aqua Pinball',
      cameraMode: 'FIXED',
      tankW: w,
      tankH: h,
      goalType: 'POCKETS',
      goalTarget: pocketCount,
      goalLabel: 'Fill Pockets',
      timeLimitSec: 55 + pocketCount * 5,
      parTimeSec: 32 + pocketCount * 5,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // 4) WATER RING TOSS
  if (archetype === 'RING_TOSS') {
    const goalTarget = Math.min(6, 4 + Math.floor(tier / 2));
    const ringCount = goalTarget + 2;
    pieces = makePieces(ringCount, 'RING', rng, w, h);

    const movingPegs = level >= 4 || rng() > 0.65;
    pegs.push(
      {
        id: uid(),
        x: 142,
        baseX: 142,
        baseY: 346,
        tipY: 222,
        angle: 0.06,
        moveAmp: movingPegs ? 24 : 0,
        moveSpeed: 1.0,
        color: '#FBBF24',
        stackedPieceIds: [],
        pulse: 0,
        alignGlow: 0,
      },
      {
        id: uid(),
        x: 318,
        baseX: 318,
        baseY: 346,
        tipY: 222,
        angle: -0.06,
        moveAmp: movingPegs ? 24 : 0,
        moveSpeed: 1.0,
        color: '#22D3EE',
        stackedPieceIds: [],
        pulse: 0,
        alignGlow: 0,
      }
    );

    // Rhythmic Pufferfish swimming between the pegs!
    creatures.push({
      id: uid(),
      kind: 'PUFFER',
      x: 230,
      y: 386,
      vx: 26,
      vy: 0,
      baseX: 230,
      baseY: 386,
      patrolMinX: 170,
      patrolMaxX: 290,
      r: 18,
      facing: 1,
      color: '#FBBF24',
      accent: '#FEF3C7',
      phase: 0.4,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    currents.push({
      id: uid(),
      x: 74,
      y: 116,
      w: 312,
      h: 40,
      dir: rng() < 0.5 ? 1 : -1,
      strength: 155,
      phase: 0,
    });

    if (level >= 3) {
      hazards.push({ id: uid(), kind: 'URCHIN', x: 230, y: 492, r: 16, phase: 0, pulse: 0 });
    }

    creatures.push(...makeMiniFishSchool(3, w, 150, 420, rng, uid));
    bonuses = makeBonuses([
      [230, 134],
      [142, 182],
      [318, 182],
    ]);

    return {
      level,
      title: movingPegs ? 'Drifting Ring Pegs' : 'Coral Ring Toss',
      subtitle: 'Tap gently for precision puffs and thread rings onto the glowing peg tips!',
      boardKindLabel: 'Ring Toss',
      cameraMode: 'FIXED',
      tankW: w,
      tankH: h,
      goalType: 'RINGS',
      goalTarget,
      goalLabel: 'Hook Rings',
      timeLimitSec: 55 + goalTarget * 4,
      parTimeSec: 28 + goalTarget * 5,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // 5) AQUA HOOPS
  if (archetype === 'AQUA_HOOPS') {
    const goalTarget = Math.min(6, 4 + Math.floor(tier / 2));
    pieces = makePieces(4, 'BALL', rng, w, h);
    const movingHoop = level >= 5 || rng() > 0.65;

    if (movingHoop) {
      hoops.push({
        id: uid(),
        x: 230,
        baseX: 230,
        y: 208,
        rimWidth: 78,
        side: 'CENTER',
        moveAmp: 82,
        moveSpeed: 1.0,
        swishes: 0,
        netWave: 0,
        pulse: 0,
        alignGlow: 0,
      });
    } else {
      hoops.push(
        {
          id: uid(),
          x: 92,
          baseX: 92,
          y: 232,
          rimWidth: 74,
          side: 'LEFT',
          moveAmp: 0,
          moveSpeed: 0,
          swishes: 0,
          netWave: 0,
          pulse: 0,
          alignGlow: 0,
        },
        {
          id: uid(),
          x: w - 92,
          baseX: w - 92,
          y: 232,
          rimWidth: 74,
          side: 'RIGHT',
          moveAmp: 0,
          moveSpeed: 0,
          swishes: 0,
          netWave: 0,
          pulse: 0,
          alignGlow: 0,
        }
      );
    }

    // Center Jellyfish trampoline for alley-oop dunks!
    creatures.push({
      id: uid(),
      kind: 'JELLY',
      x: 230,
      y: 324,
      vx: 0,
      vy: 0,
      baseX: 230,
      baseY: 324,
      patrolMinX: 180,
      patrolMaxX: 280,
      r: 22,
      facing: 1,
      color: '#C084FC',
      accent: '#F5D0FE',
      phase: 0.2,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    seesaws.push({
      id: uid(),
      x: 230,
      y: 426,
      halfLen: 74,
      angle: 0,
      angularVel: 0,
      color: '#34D399',
    });

    // Patrolling Hermit Crab on a small center-high ledge on Level 3+
    ledges.push({ id: uid(), x1: 180, y1: 162, x2: 280, y2: 162, thickness: 9, color: '#38BDF8' });
    creatures.push({
      id: uid(),
      kind: 'CRAB',
      x: 230,
      y: 148,
      vx: 40,
      vy: 0,
      baseX: 230,
      baseY: 148,
      patrolMinX: 192,
      patrolMaxX: 268,
      r: 14,
      facing: 1,
      color: '#FB7185',
      accent: '#FDE047',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    creatures.push(...makeMiniFishSchool(3, w, 175, 440, rng, uid));
    bonuses = makeBonuses([
      [230, 108],
      [96, 174],
      [364, 174],
    ]);

    return {
      level,
      title: movingHoop ? 'Moving Rim Splash' : 'Reef Aqua Hoops',
      subtitle: 'Bounce off the Jellyfish trampoline and bank spheres through the hoops!',
      boardKindLabel: 'Aqua Hoops',
      cameraMode: 'FIXED',
      tankW: w,
      tankH: h,
      goalType: 'HOOPS',
      goalTarget,
      goalLabel: 'Swish Hoops',
      timeLimitSec: 55 + goalTarget * 4,
      parTimeSec: 28 + goalTarget * 5,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // 6) SWITCH-GATE PINBALL
  if (archetype === 'SWITCH_PINBALL') {
    pieces = makePieces(5, 'BALL', rng, w, h);
    const gateId = uid();

    ledges.push(
      { id: uid(), x1: 118, y1: 198, x2: 168, y2: 198, thickness: 9, color: '#22D3EE' },
      { id: uid(), x1: 292, y1: 198, x2: 342, y2: 198, thickness: 9, color: '#22D3EE' }
    );
    gates.push({
      id: gateId,
      x1: 170,
      y1: 198,
      x2: 290,
      y2: 198,
      openProgress: 0,
      isOpen: false,
      color: '#FBBF24',
    });

    pockets.push(
      { id: uid(), x: 230, y: 144, w: 60, h: 36, label: 'VAULT', isVault: true, filledByPieceId: null, pulse: 0, alignGlow: 0 },
      { id: uid(), x: 84, y: 244, w: 58, h: 34, label: '200', isVault: false, filledByPieceId: null, pulse: 0, alignGlow: 0 },
      { id: uid(), x: 376, y: 244, w: 58, h: 34, label: '200', isVault: false, filledByPieceId: null, pulse: 0, alignGlow: 0 }
    );

    const swX = rng() < 0.5 ? 124 : 336;
    ledges.push({
      id: uid(),
      x1: swX - 46,
      y1: 356,
      x2: swX + 46,
      y2: 356,
      thickness: 9,
      color: '#FBBF24',
    });
    switches.push({
      id: uid(),
      x: swX,
      y: 349,
      w: 68,
      linkedGateId: gateId,
      pressed: false,
      latched: false,
      holdTime: 0,
      color: '#FBBF24',
    });

    bumpers.push({ id: uid(), x: 230, y: 290, r: 21, color: '#FB7185', points: 50, pulse: 0 });
    creatures.push({
      id: uid(),
      kind: 'PUFFER',
      x: swX < 230 ? 338 : 122,
      y: 354,
      vx: 20,
      vy: 0,
      baseX: swX < 230 ? 338 : 122,
      baseY: 354,
      patrolMinX: swX < 230 ? 290 : 74,
      patrolMaxX: swX < 230 ? 386 : 170,
      r: 18,
      facing: 1,
      color: '#FBBF24',
      accent: '#FEF3C7',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    });

    wheels.push({
      id: uid(),
      x: 230,
      y: 444,
      r: 38,
      angle: 0,
      angularVel: 0.8,
      color: '#34D399',
    });
    hazards.push({ id: uid(), kind: 'DRAIN', x: 230, y: h - 34, r: 16, phase: 0, pulse: 0 });
    creatures.push(...makeMiniFishSchool(3, w, 160, 440, rng, uid));
    bonuses = makeBonuses([
      [230, 232],
      [96, 168],
      [364, 168],
    ]);

    return {
      level,
      title: 'Vault Switch Pinball',
      subtitle: 'Tap the amber switch to unlock the Vault, avoid the drain & fill all 3 pockets!',
      boardKindLabel: 'Switch Pinball',
      cameraMode: 'FIXED',
      tankW: w,
      tankH: h,
      goalType: 'POCKETS',
      goalTarget: 3,
      goalLabel: 'Fill Pockets',
      timeLimitSec: 65,
      parTimeSec: 40,
      maxLives: 3,
      waterTintTop: tint.top,
      waterTintBottom: tint.bottom,
      pieces,
      ledges,
      bumpers,
      pockets,
      pegs,
      hoops,
      flaps,
      switches,
      gates,
      wheels,
      currents,
      seesaws,
      bonuses,
      creatures,
      hazards,
      spawnPoint,
    };
  }

  // 7) MEGA HYBRID ARENA
  pieces = makePieces(5, 'BALL', rng, w, h);
  pockets.push(
    { id: uid(), x: 98, y: 204, w: 58, h: 34, label: '250', isVault: false, filledByPieceId: null, pulse: 0, alignGlow: 0 },
    { id: uid(), x: 362, y: 204, w: 58, h: 34, label: '250', isVault: false, filledByPieceId: null, pulse: 0, alignGlow: 0 }
  );
  hoops.push({
    id: uid(),
    x: 230,
    baseX: 230,
    y: 184,
    rimWidth: 76,
    side: 'CENTER',
    moveAmp: 54,
    moveSpeed: 0.95,
    swishes: 0,
    netWave: 0,
    pulse: 0,
    alignGlow: 0,
  });
  flaps.push(
    { id: uid(), xLeft: 32, xRight: 138, y: 344, hingeSide: 'LEFT', openAngle: 0, color: '#34D399' },
    { id: uid(), xLeft: w - 138, xRight: w - 32, y: 344, hingeSide: 'RIGHT', openAngle: 0, color: '#34D399' }
  );
  seesaws.push({
    id: uid(),
    x: 230,
    y: 422,
    halfLen: 72,
    angle: 0,
    angularVel: 0,
    color: '#FBBF24',
  });
  creatures.push(
    {
      id: uid(),
      kind: 'JELLY',
      x: 162,
      y: 282,
      vx: 0,
      vy: 0,
      baseX: 162,
      baseY: 282,
      patrolMinX: 130,
      patrolMaxX: 190,
      r: 20,
      facing: 1,
      color: '#C084FC',
      accent: '#F5D0FE',
      phase: 0,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    },
    {
      id: uid(),
      kind: 'PUFFER',
      x: 298,
      y: 282,
      vx: 22,
      vy: 0,
      baseX: 298,
      baseY: 282,
      patrolMinX: 260,
      patrolMaxX: 340,
      r: 18,
      facing: -1,
      color: '#FBBF24',
      accent: '#FEF3C7',
      phase: 1.2,
      inflate: 0,
      bounceAnim: 0,
      fleeTimer: 0,
    },
    ...makeMiniFishSchool(3, w, 140, 440, rng, uid)
  );
  hazards.push({ id: uid(), kind: 'URCHIN', x: 230, y: 492, r: 16, phase: 0, pulse: 0 });
  currents.push({
    id: uid(),
    x: 112,
    y: 112,
    w: 236,
    h: 36,
    dir: rng() < 0.5 ? 1 : -1,
    strength: 170,
    phase: 0,
  });
  bonuses = makeBonuses([
    [230, 128],
    [102, 286],
    [358, 286],
  ]);

  return {
    level,
    title: `Aqua Mashup ${level}`,
    subtitle: 'Score 4 goals across pockets & the moving hoop while dodging the spiky urchin!',
    boardKindLabel: 'Hybrid Remix',
    cameraMode: 'FIXED',
    tankW: w,
    tankH: h,
    goalType: 'HYBRID',
    goalTarget: 4,
    goalLabel: 'Goals',
    timeLimitSec: 65,
    parTimeSec: 38,
    maxLives: 3,
    waterTintTop: tint.top,
    waterTintBottom: tint.bottom,
    pieces,
    ledges,
    bumpers,
    pockets,
    pegs,
    hoops,
    flaps,
    switches,
    gates,
    wheels,
    currents,
    seesaws,
    bonuses,
    creatures,
    hazards,
    spawnPoint,
  };
}

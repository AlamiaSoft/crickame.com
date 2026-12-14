import { SeededRng } from './rng';

export type RampSegmentKind = 'SLOPE' | 'FLAT' | 'LAUNCH' | 'TURBO' | 'SPRING' | 'GLASS_BRIDGE';

export interface RampSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: RampSegmentKind;
  tier?: 'UPPER' | 'LOWER';
  hasLeftWall?: boolean;
  hasRightWall?: boolean;
}

export interface SkyCoin {
  id: number;
  x: number;
  y: number;
  collected: boolean;
  bobOffset: number;
}

export interface GlassStuntGate {
  id: number;
  x: number;
  /** Vertical center of the glass pane in world coordinates */
  y: number;
  /** Height of the shatterable frosted glass panel */
  height: number;
  broken: boolean;
  color: string;
}

export interface RampStageMeta {
  stage: number;
  name: string;
  tagline: string;
  archetype: string;
  skyStart: number;
  accentHex: string;
}

export interface BuiltRampStage {
  meta: RampStageMeta;
  segments: RampSegment[];
  coins: SkyCoin[];
  gates: GlassStuntGate[];
  startX: number;
  finishX: number;
}

export type CarLiveryId =
  | 'COVER_APEX'
  | 'SOLAR_DRIFT'
  | 'CRYO_GT'
  | 'HYPER_BERRY'
  | 'EMERALD_VORTEX'
  | 'PRISM_PHANTOM';

export interface CarLivery {
  id: CarLiveryId;
  name: string;
  subtitle: string;
  starsRequired: number;
  /** Glossy primary supercar body paint */
  bodyPrimary: string;
  /** Secondary upper deck / louver accent paint */
  bodySecondary: string;
  /** Primary neon pinstripe contour trim (cyan on cover art) */
  neonPrimary: string;
  /** Secondary neon intake & rear diffuser trim (hot pink/magenta on cover art) */
  neonSecondary: string;
  /** Warm sunset rim / splitter accent (amber-gold on cover art) */
  neonAccent: string;
  /** Smoked glass canopy tint */
  canopyHex: string;
  /** Afterburner inner plasma core */
  jetCore: string;
  /** Afterburner trailing warm ribbon */
  jetTrail: string;
}

export const CAR_LIVERIES: CarLivery[] = [
  {
    id: 'COVER_APEX',
    name: 'Apex Synth',
    subtitle: 'Cover-Art Cobalt, Cyan & Magenta',
    starsRequired: 0,
    bodyPrimary: '#1A2456',
    bodySecondary: '#311E68',
    neonPrimary: '#00F0FF',
    neonSecondary: '#FF2E93',
    neonAccent: '#FFA52C',
    canopyHex: '#0D1736',
    jetCore: '#38BDF8',
    jetTrail: '#FF8A2B',
  },
  {
    id: 'SOLAR_DRIFT',
    name: 'Solar Drift',
    subtitle: 'Midnight Obsidian & Sunset Gold',
    starsRequired: 0,
    bodyPrimary: '#1A1624',
    bodySecondary: '#362218',
    neonPrimary: '#FBBF24',
    neonSecondary: '#F97316',
    neonAccent: '#38BDF8',
    canopyHex: '#12101A',
    jetCore: '#FEF08A',
    jetTrail: '#FB923C',
  },
  {
    id: 'CRYO_GT',
    name: 'Cryo GT',
    subtitle: 'Glacier Crystal & Ice Plasma',
    starsRequired: 3,
    bodyPrimary: '#17304A',
    bodySecondary: '#1E4668',
    neonPrimary: '#67E8F9',
    neonSecondary: '#38BDF8',
    neonAccent: '#E0F2FE',
    canopyHex: '#0A192F',
    jetCore: '#E0F2FE',
    jetTrail: '#22D3EE',
  },
  {
    id: 'HYPER_BERRY',
    name: 'Hyper Violet',
    subtitle: 'Ultraviolet Coupe & Neon Rose',
    starsRequired: 6,
    bodyPrimary: '#2A1242',
    bodySecondary: '#471559',
    neonPrimary: '#F472B6',
    neonSecondary: '#C084FC',
    neonAccent: '#38BDF8',
    canopyHex: '#170A26',
    jetCore: '#FBCFE8',
    jetTrail: '#E879F9',
  },
  {
    id: 'EMERALD_VORTEX',
    name: 'Emerald Vortex',
    subtitle: 'Carbon Slate & Electric Lime',
    starsRequired: 10,
    bodyPrimary: '#10262A',
    bodySecondary: '#123836',
    neonPrimary: '#34D399',
    neonSecondary: '#22D3EE',
    neonAccent: '#A3E635',
    canopyHex: '#08181A',
    jetCore: '#A7F3D0',
    jetTrail: '#10B981',
  },
  {
    id: 'PRISM_PHANTOM',
    name: 'Prism Sovereign',
    subtitle: 'Holographic Pearl & Royal Gold',
    starsRequired: 15,
    bodyPrimary: '#20263D',
    bodySecondary: '#382B66',
    neonPrimary: '#FDE047',
    neonSecondary: '#38BDF8',
    neonAccent: '#F472B6',
    canopyHex: '#0F1324',
    jetCore: '#FFFFFF',
    jetTrail: '#F59E0B',
  },
];

export function getCarLiveryById(id: CarLiveryId): CarLivery {
  return CAR_LIVERIES.find((l) => l.id === id) ?? CAR_LIVERIES[0];
}

export interface RampProfile {
  bestScore: number;
  starsByStage: Record<number, number>;
  selectedLivery: CarLiveryId;
}

const PROFILE_KEY = 'gamepad_ramp_profile_v3';
const LEGACY_BEST_KEY = 'gamepad_ramp_best';

export function loadRampProfile(): RampProfile {
  let legacyBest = 0;
  try {
    const b = Number(localStorage.getItem(LEGACY_BEST_KEY) || '0');
    if (Number.isFinite(b) && b > 0) legacyBest = b;
  } catch {
    // ignore
  }
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RampProfile>;
      const validLivery = CAR_LIVERIES.some((l) => l.id === parsed.selectedLivery)
        ? (parsed.selectedLivery as CarLiveryId)
        : 'COVER_APEX';
      return {
        bestScore: Math.max(legacyBest, Number(parsed.bestScore) || 0),
        starsByStage:
          parsed.starsByStage && typeof parsed.starsByStage === 'object' ? parsed.starsByStage : {},
        selectedLivery: validLivery,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    bestScore: legacyBest,
    starsByStage: {},
    selectedLivery: 'COVER_APEX',
  };
}

export function saveRampProfile(profile: RampProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    localStorage.setItem(LEGACY_BEST_KEY, String(profile.bestScore));
  } catch {
    // ignore storage errors
  }
}

export function getTotalRampStars(profile: RampProfile): number {
  let total = 0;
  for (const val of Object.values(profile.starsByStage)) {
    total += Math.max(0, Math.min(3, Number(val) || 0));
  }
  return total;
}

export const HANDCRAFTED_STAGE_COUNT = 10;

export const HANDCRAFTED_STAGES_META: RampStageMeta[] = [
  {
    stage: 1,
    name: 'Sunset Viaduct',
    tagline: 'Cover-art twilight viaduct, turbo strip & first glass gate',
    archetype: 'Coastal Highway',
    skyStart: 1.0,
    accentHex: '#00F0FF',
  },
  {
    stage: 2,
    name: 'Twilight Gorge',
    tagline: 'Twin launch kickers & soaring mid-air flip canyons',
    archetype: 'Kicker Canyon',
    skyStart: 1.18,
    accentHex: '#FF2E93',
  },
  {
    stage: 3,
    name: 'Twin-Deck Skyway',
    tagline: 'Upper crystal bridge packed with rings vs. safe lower road',
    archetype: 'Split-Level',
    skyStart: 0.35,
    accentHex: '#22D3EE',
  },
  {
    stage: 4,
    name: 'Spring Canyon',
    tagline: 'High-altitude bounce pads & triple ring parabolas',
    archetype: 'Spring Vault',
    skyStart: 1.48,
    accentHex: '#FACC15',
  },
  {
    stage: 5,
    name: 'Glass Gauntlet',
    tagline: 'Shatter 4 frosted acrylic sky-gates in one unbroken run',
    archetype: 'Shatter Run',
    skyStart: 2.05,
    accentHex: '#E879F9',
  },
  {
    stage: 6,
    name: 'Starlight Overpass',
    tagline: 'Midnight downhill velocity run with chained turbo pads',
    archetype: 'Hyper Turbo',
    skyStart: 2.8,
    accentHex: '#38BDF8',
  },
  {
    stage: 7,
    name: 'Split-Level Spire',
    tagline: 'Double upper-glass skyways & steep drop-ins',
    archetype: 'Split-Level',
    skyStart: 0.92,
    accentHex: '#34D399',
  },
  {
    stage: 8,
    name: 'Neon Half-Pipe',
    tagline: 'Deep dive bowls & monster launch lips for double flips',
    archetype: 'Big Air',
    skyStart: 2.3,
    accentHex: '#A855F7',
  },
  {
    stage: 9,
    name: 'Obsidian Viaduct',
    tagline: 'Turbo decks, spring trampolines & back-to-back glass gates',
    archetype: 'Master Tech',
    skyStart: 3.05,
    accentHex: '#FB7185',
  },
  {
    stage: 10,
    name: 'Horizon Finale',
    tagline: 'Grand stunt gauntlet combining every ramp toy at max speed',
    archetype: 'Grand Finale',
    skyStart: 1.12,
    accentHex: '#00F0FF',
  },
];

export function getStageMeta(stage: number): RampStageMeta {
  if (stage >= 1 && stage <= HANDCRAFTED_STAGES_META.length) {
    return HANDCRAFTED_STAGES_META[stage - 1];
  }
  const endlessIndex = stage - HANDCRAFTED_STAGES_META.length;
  const archetypes = [
    { name: 'Turbo Canyon', tagline: 'Endless high-velocity turbo & glass-gate run', archetype: 'Endless Turbo', accentHex: '#F472B6' },
    { name: 'Glass Skyway', tagline: 'Endless crystal upper decks & shatter gates', archetype: 'Endless Glass', accentHex: '#22D3EE' },
    { name: 'Spring Gorge', tagline: 'Endless super-spring vaults & double-flip gaps', archetype: 'Endless Spring', accentHex: '#FACC15' },
    { name: 'Twin-Deck Night', tagline: 'Endless split-level starlight highway', archetype: 'Endless Split', accentHex: '#A855F7' },
  ];
  const pick = archetypes[(endlessIndex - 1) % archetypes.length];
  return {
    stage,
    name: `${pick.name} ${endlessIndex}`,
    tagline: pick.tagline,
    archetype: pick.archetype,
    skyStart: ((stage - 1) * 0.78) % 4,
    accentHex: pick.accentHex,
  };
}

class CourseBuilder {
  public segments: RampSegment[] = [];
  public coins: SkyCoin[] = [];
  public gates: GlassStuntGate[] = [];
  public curX = 40;
  public curY = 240;
  private coinId = 1;
  private gateId = 1;

  public addOpeningSlope(len = 460, drop = 122): this {
    this.segments.push({
      x1: this.curX,
      y1: this.curY,
      x2: this.curX + len,
      y2: this.curY + drop,
      kind: 'SLOPE',
      hasLeftWall: true,
    });
    this.curX += len;
    this.curY += drop;
    return this;
  }

  public addSeg(len: number, drop: number, kind: RampSegmentKind, coinCount = 1): this {
    const x1 = this.curX;
    const y1 = this.curY;
    const x2 = x1 + len;
    const y2 = y1 + drop;
    this.segments.push({ x1, y1, x2, y2, kind });
    for (let i = 1; i <= coinCount; i++) {
      const t = i / (coinCount + 1);
      this.coins.push({
        id: this.coinId++,
        x: x1 + len * t,
        y: y1 + drop * t - 42,
        collected: false,
        bobOffset: (this.coinId * 0.65) % (Math.PI * 2),
      });
    }
    this.curX = x2;
    this.curY = y2;
    return this;
  }

  public addKicker(runLen = 260, runDrop = 86, lipLen = 175, lipLift = 48): this {
    this.addSeg(runLen, runDrop, 'SLOPE', 1);
    this.addSeg(lipLen, -lipLift, 'LAUNCH', 1);
    return this;
  }

  public addTurbo(len = 340, drop = 24): this {
    return this.addSeg(len, drop, 'TURBO', 2);
  }

  public addSpringDeck(leadLen = 220, springLen = 135): this {
    this.addSeg(leadLen, 20, 'FLAT', 1);
    this.addSeg(springLen, -14, 'SPRING', 0);
    return this;
  }

  public addGap(
    gap: number,
    dy: number,
    arcH = 82,
    opts?: { withGate?: boolean; gateColor?: string; coinCount?: number }
  ): this {
    const startX = this.curX;
    const startY = this.curY;
    const endY = startY + dy;
    const count = opts?.coinCount ?? 3;
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      const x = startX + gap * t;
      const baseY = startY + (endY - startY) * t;
      const y = baseY - Math.sin(t * Math.PI) * arcH - 34;
      this.coins.push({
        id: this.coinId++,
        x,
        y,
        collected: false,
        bobOffset: k * 0.75,
      });
    }
    if (opts?.withGate) {
      const gx = startX + gap * 0.52;
      const gy = startY + dy * 0.5 - arcH * 0.66 - 26;
      this.gates.push({
        id: this.gateId++,
        x: gx,
        y: gy,
        height: 118,
        broken: false,
        color: opts.gateColor ?? '#38BDF8',
      });
    }
    this.curX += gap;
    this.curY += dy;
    return this;
  }

  /**
   * Risk / Reward Split-Level Section:
   * - Upper Glass Bridge packed with high-value sky rings + glass shatter gate
   * - Lower safe highway below so players can choose high-air risk or steady speed!
   */
  public addSplitDeck(len = 620, upperOffset = 148, gateColor = '#22D3EE'): this {
    const x1 = this.curX;
    const yLower = this.curY + 34;
    const yUpper = this.curY - upperOffset;

    // Lower steady highway
    this.segments.push({
      x1,
      y1: yLower,
      x2: x1 + len,
      y2: yLower + 26,
      kind: 'FLAT',
      tier: 'LOWER',
    });
    this.coins.push({
      id: this.coinId++,
      x: x1 + len * 0.5,
      y: yLower - 36,
      collected: false,
      bobOffset: 0.4,
    });

    // Upper crystal glass skyway (starts slightly forward so jumping off the kicker lands right on it!)
    const ux1 = x1 + 36;
    const ux2 = x1 + len - 36;
    this.segments.push({
      x1: ux1,
      y1: yUpper,
      x2: ux2,
      y2: yUpper + 12,
      kind: 'GLASS_BRIDGE',
      tier: 'UPPER',
    });

    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      this.coins.push({
        id: this.coinId++,
        x: ux1 + (ux2 - ux1) * t,
        y: yUpper + 12 * t - 42,
        collected: false,
        bobOffset: k * 0.6,
      });
    }
    this.gates.push({
      id: this.gateId++,
      x: ux1 + (ux2 - ux1) * 0.56,
      y: yUpper - 54,
      height: 116,
      broken: false,
      color: gateColor,
    });

    // Rejoin at lower-mid elevation so either route flows smoothly into the next slope
    this.curX = x1 + len;
    this.curY = yLower + 26;
    return this;
  }

  public addGateOnDeck(offsetBack: number, color = '#F472B6'): this {
    this.gates.push({
      id: this.gateId++,
      x: this.curX - offsetBack,
      y: this.curY - 62,
      height: 118,
      broken: false,
      color,
    });
    return this;
  }

  public addFinishDeck(): number {
    const start = this.curX + 44;
    const y = this.curY + 14;
    const finLen = 620;
    this.segments.push({
      x1: start,
      y1: y,
      x2: start + finLen,
      y2: y,
      kind: 'FLAT',
      hasRightWall: true,
    });
    return start + 260;
  }
}

export function buildRampStage(stage: number): BuiltRampStage {
  const meta = getStageMeta(stage);
  const b = new CourseBuilder();

  switch (stage) {
    case 1:
      // Stage 1: Sunset Viaduct — welcoming flow, first turbo strip, gentle canyon jump & first glass gate!
      b.addOpeningSlope(480, 124)
        .addSeg(380, 0, 'FLAT', 2)
        .addTurbo(320, 22)
        .addGap(115, 16, 78, { withGate: true, gateColor: '#38BDF8' })
        .addSeg(420, 92, 'SLOPE', 2)
        .addSeg(380, 0, 'FLAT', 2)
        .addKicker(260, 74, 175, 46)
        .addGap(132, 22, 92, { withGate: true, gateColor: '#F59E0B' })
        .addSeg(420, 62, 'SLOPE', 2);
      break;

    case 2:
      // Stage 2: Hellfire Gorge — twin kickers & soaring backflip canyons
      b.addOpeningSlope(460, 128)
        .addKicker(260, 82, 175, 48)
        .addGap(155, 24, 108, { withGate: true, gateColor: '#F97316' })
        .addSeg(420, 90, 'SLOPE', 2)
        .addTurbo(340, 32)
        .addKicker(240, 76, 180, 52)
        .addGap(175, 32, 118, { withGate: true, gateColor: '#F472B6' })
        .addSeg(440, 20, 'FLAT', 2)
        .addKicker(280, 96, 175, 50)
        .addGap(160, 18, 105);
      break;

    case 3:
      // Stage 3: Twin-Deck Skyway — introduces risk/reward Upper Crystal Skyway!
      b.addOpeningSlope(470, 128)
        .addKicker(240, 72, 175, 50)
        .addGap(92, -6, 90)
        .addSplitDeck(640, 140, '#22D3EE')
        .addGap(130, 26, 86)
        .addTurbo(350, 36)
        .addKicker(240, 74, 175, 48)
        .addGap(102, -4, 96)
        .addSplitDeck(620, 146, '#34D399')
        .addSeg(340, 54, 'SLOPE', 2);
      break;

    case 4:
      // Stage 4: Spring Canyon — bounce trampolines & giant sky-ring parabolas
      b.addOpeningSlope(450, 120)
        .addSpringDeck(220, 140)
        .addGap(175, -14, 148, { withGate: true, gateColor: '#FACC15', coinCount: 4 })
        .addSeg(440, 96, 'SLOPE', 2)
        .addSpringDeck(200, 140)
        .addGap(195, 18, 155, { withGate: true, gateColor: '#38BDF8', coinCount: 4 })
        .addTurbo(340, 24)
        .addSpringDeck(180, 140)
        .addGap(185, 22, 148, { coinCount: 4 })
        .addSeg(380, 48, 'SLOPE', 2);
      break;

    case 5:
      // Stage 5: Glass Gauntlet — 4 consecutive frosted glass gates across turbo & kicker runs
      b.addOpeningSlope(470, 130)
        .addTurbo(340, 32)
        .addGateOnDeck(95, '#E879F9')
        .addGap(148, 22, 92, { withGate: true, gateColor: '#38BDF8' })
        .addKicker(250, 84, 175, 52)
        .addGap(170, 24, 112, { withGate: true, gateColor: '#F472B6' })
        .addSeg(390, 82, 'SLOPE', 2)
        .addSpringDeck(180, 135)
        .addGap(182, 14, 142, { withGate: true, gateColor: '#22D3EE', coinCount: 4 })
        .addTurbo(360, 40)
        .addGateOnDeck(110, '#F59E0B');
      break;

    case 6:
      // Stage 6: Starlight Overpass — high-speed night turbo chain
      b.addOpeningSlope(490, 142)
        .addTurbo(360, 48)
        .addGap(162, 34, 96, { withGate: true, gateColor: '#38BDF8' })
        .addTurbo(340, 42)
        .addKicker(240, 86, 180, 52)
        .addGap(198, 28, 126, { withGate: true, gateColor: '#A855F7', coinCount: 4 })
        .addSeg(420, 88, 'SLOPE', 2)
        .addTurbo(360, 36)
        .addGap(172, 24, 102, { withGate: true, gateColor: '#34D399' })
        .addSeg(380, 20, 'FLAT', 2);
      break;

    case 7:
      // Stage 7: Split-Level Spire — double upper crystal viaducts + spring bounce
      b.addOpeningSlope(460, 128)
        .addSpringDeck(200, 135)
        .addGap(110, -10, 122)
        .addSplitDeck(660, 152, '#34D399')
        .addGap(154, 28, 98, { withGate: true, gateColor: '#F59E0B' })
        .addTurbo(340, 42)
        .addKicker(240, 76, 175, 50)
        .addGap(108, -8, 108)
        .addSplitDeck(660, 156, '#22D3EE')
        .addGap(150, 24, 94)
        .addSeg(360, 62, 'SLOPE', 2);
      break;

    case 8:
      // Stage 8: Phantom Half-Pipe — deep speed drops into steep double-flip kickers
      b.addOpeningSlope(500, 152)
        .addKicker(290, 118, 185, 58)
        .addGap(205, 22, 138, { withGate: true, gateColor: '#A855F7', coinCount: 4 })
        .addSeg(420, 118, 'SLOPE', 2)
        .addKicker(270, 108, 185, 56)
        .addGap(215, 28, 144, { withGate: true, gateColor: '#F472B6', coinCount: 4 })
        .addTurbo(360, 38)
        .addSpringDeck(180, 140)
        .addGap(202, 16, 158, { withGate: true, gateColor: '#38BDF8', coinCount: 4 })
        .addSeg(400, 44, 'SLOPE', 2);
      break;

    case 9:
      // Stage 9: Obsidian Viaduct — technical showcase of turbo, split-level, spring, and glass gates
      b.addOpeningSlope(470, 135)
        .addTurbo(340, 40)
        .addGateOnDeck(95, '#FB7185')
        .addGap(166, 22, 104, { withGate: true, gateColor: '#38BDF8' })
        .addKicker(240, 82, 175, 52)
        .addGap(104, -6, 104)
        .addSplitDeck(660, 152, '#E879F9')
        .addGap(162, 26, 100)
        .addSpringDeck(190, 140)
        .addGap(205, 18, 156, { withGate: true, gateColor: '#FACC15', coinCount: 4 })
        .addTurbo(360, 38)
        .addKicker(250, 84, 180, 52)
        .addGap(178, 22, 114, { withGate: true, gateColor: '#34D399' });
      break;

    case 10:
      // Stage 10: Inferno Finale — grand stunt gauntlet!
      b.addOpeningSlope(500, 148)
        .addTurbo(380, 48)
        .addGateOnDeck(100, '#F97316')
        .addKicker(250, 88, 185, 56)
        .addGap(195, 18, 132, { withGate: true, gateColor: '#F97316', coinCount: 4 })
        .addSpringDeck(190, 140)
        .addGap(112, -12, 128)
        .addSplitDeck(680, 156, '#39FF14')
        .addGap(175, 28, 114, { withGate: true, gateColor: '#22D3EE', coinCount: 4 })
        .addTurbo(360, 46)
        .addKicker(260, 94, 185, 56)
        .addGap(212, 20, 142, { withGate: true, gateColor: '#F472B6', coinCount: 4 })
        .addSeg(420, 36, 'SLOPE', 2);
      break;

    default: {
      // Multi-Archetype Endless Generator (Stages 11+)
      const rng = new SeededRng(stage * 9173 + 1337);
      const endlessMode = (stage - HANDCRAFTED_STAGE_COUNT - 1) % 4;
      b.addOpeningSlope(480, 136);
      const sections = 8 + Math.min(5, Math.floor((stage - 10) * 0.5));
      const gatePalette = ['#38BDF8', '#F97316', '#39FF14', '#F472B6', '#FACC15', '#A855F7'];

      for (let i = 0; i < sections; i++) {
        const gColor = gatePalette[(stage + i) % gatePalette.length];
        const roll = rng.next();

        if (endlessMode === 3 && i % 3 === 1) {
          b.addKicker(230, 74, 175, 50)
            .addGap(102, -6, 102)
            .addSplitDeck(640, 148, gColor)
            .addGap(rng.range(135, 175), rng.range(12, 34), 98);
        } else if (endlessMode === 2 && roll < 0.55) {
          b.addSpringDeck(190, 140).addGap(rng.range(168, 212), rng.range(-8, 28), 148, {
            withGate: i % 2 === 0,
            gateColor: gColor,
            coinCount: 4,
          });
        } else if (endlessMode === 0 && roll < 0.52) {
          b.addTurbo(rng.range(320, 400), rng.range(26, 48)).addGap(
            rng.range(142, 192),
            rng.range(14, 38),
            102,
            { withGate: i % 2 === 0, gateColor: gColor }
          );
        } else if (roll < 0.32) {
          b.addSeg(rng.range(380, 500), rng.range(84, 138), 'SLOPE', 2).addGap(
            rng.range(130, 185),
            rng.range(10, 36),
            94,
            { withGate: endlessMode === 1 || i % 3 === 0, gateColor: gColor }
          );
        } else if (roll < 0.68) {
          b.addKicker(rng.range(240, 300), rng.range(80, 114), 180, 54).addGap(
            rng.range(165, 215),
            rng.range(12, 34),
            128,
            { withGate: true, gateColor: gColor, coinCount: 4 }
          );
        } else {
          b.addTurbo(330, 32)
            .addSpringDeck(160, 135)
            .addGap(rng.range(175, 215), rng.range(4, 28), 146, {
              withGate: i % 2 === 1,
              gateColor: gColor,
              coinCount: 4,
            });
        }
      }
      b.addSeg(360, 38, 'SLOPE', 2);
      break;
    }
  }

  const finishX = b.addFinishDeck();
  return {
    meta,
    segments: b.segments,
    coins: b.coins,
    gates: b.gates,
    startX: 115,
    finishX,
  };
}

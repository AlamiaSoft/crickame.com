import {
  BrassDeflector,
  BridgeHintZone,
  ChimeBell,
  DominoLevelDef,
  DominoPiece,
  DominoSplitter,
  MarbleLauncher,
  MelodyId,
  PixelArtId,
  SpringJumpPad,
} from './dominoTypes';

export const BOARD_W = 960;
export const BOARD_H = 600;
export const DOMINO_SPACING = 26;

interface BuilderCtx {
  dominoes: DominoPiece[];
  seq: number;
}

function addLine(
  ctx: BuilderCtx,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: DominoPiece['color'],
  opts?: { starterFirst?: boolean; noteOffset?: number; spacing?: number; feverIndex?: number }
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const spacing = opts?.spacing ?? DOMINO_SPACING;
  const count = Math.max(2, Math.floor(dist / spacing) + 1);
  const angle = Math.atan2(dy, dx);
  const noteOffset = opts?.noteOffset ?? 0;

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    ctx.dominoes.push({
      id: `d-${ctx.seq++}`,
      x: x1 + dx * t,
      y: y1 + dy * t,
      angle,
      fall: 0,
      falling: false,
      fallAngle: angle,
      noteIndex: noteOffset + i,
      color,
      isStarter: Boolean(opts?.starterFirst && i === 0),
      isFever: opts?.feverIndex !== undefined && i === opts.feverIndex,
    });
  }
}

function addArc(
  ctx: BuilderCtx,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  color: DominoPiece['color'],
  opts?: { starterFirst?: boolean; noteOffset?: number; spacing?: number; feverIndex?: number }
): void {
  const arcLen = Math.abs(endAng - startAng) * radius;
  const spacing = opts?.spacing ?? DOMINO_SPACING;
  const count = Math.max(3, Math.floor(arcLen / spacing) + 1);
  const dir = endAng >= startAng ? 1 : -1;
  const noteOffset = opts?.noteOffset ?? 0;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const a = startAng + (endAng - startAng) * t;
    const tangent = a + dir * (Math.PI / 2);
    ctx.dominoes.push({
      id: `d-${ctx.seq++}`,
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
      angle: tangent,
      fall: 0,
      falling: false,
      fallAngle: tangent,
      noteIndex: noteOffset + i,
      color,
      isStarter: Boolean(opts?.starterFirst && i === 0),
      isFever: opts?.feverIndex !== undefined && i === opts.feverIndex,
    });
  }
}

function launcher(
  id: string,
  x: number,
  y: number,
  angleDeg: number,
  speed = 480,
  autoStart = false
): MarbleLauncher {
  return {
    id,
    x,
    y,
    angle: (angleDeg * Math.PI) / 180,
    speed,
    autoStart,
    triggered: false,
    pulse: 0,
  };
}

function deflector(
  id: string,
  x: number,
  y: number,
  angleDeg: number,
  length = 96,
  rotatable = true
): BrassDeflector {
  return {
    id,
    x,
    y,
    length,
    angle: (angleDeg * Math.PI) / 180,
    rotatable,
    pulse: 0,
  };
}

function bell(
  id: string,
  x: number,
  y: number,
  chordIndex: number,
  triggersLauncherId?: string
): ChimeBell {
  return {
    id,
    x,
    y,
    r: 24,
    chordIndex,
    rung: false,
    pulse: 0,
    triggersLauncherId,
  };
}

function splitter(id: string, x: number, y: number, angleDegs: number[]): DominoSplitter {
  return {
    id,
    x,
    y,
    angles: angleDegs.map((deg) => (deg * Math.PI) / 180),
    triggered: false,
    pulse: 0,
  };
}

function jumpPad(
  id: string,
  x: number,
  y: number,
  targetX: number,
  targetY: number
): SpringJumpPad {
  return {
    id,
    x,
    y,
    targetX,
    targetY,
    triggered: false,
    pulse: 0,
  };
}

function buildLevel(
  cfg: {
    index: number;
    name: string;
    subtitle: string;
    melody: MelodyId;
    melodyLabel: string;
    pixelArt: PixelArtId;
    pixelArtLabel: string;
    bridgeBudget: number;
  },
  setup: (
    ctx: BuilderCtx,
    launchers: MarbleLauncher[],
    deflectors: BrassDeflector[],
    bells: ChimeBell[],
    splitters: DominoSplitter[],
    jumpPads: SpringJumpPad[],
    hints: BridgeHintZone[]
  ) => void
): DominoLevelDef {
  const ctx: BuilderCtx = { dominoes: [], seq: 1 };
  const launchers: MarbleLauncher[] = [];
  const deflectors: BrassDeflector[] = [];
  const bells: ChimeBell[] = [];
  const splitters: DominoSplitter[] = [];
  const jumpPads: SpringJumpPad[] = [];
  const hints: BridgeHintZone[] = [];
  setup(ctx, launchers, deflectors, bells, splitters, jumpPads, hints);
  return {
    ...cfg,
    dominoes: ctx.dominoes,
    launchers,
    deflectors,
    bells,
    splitters,
    jumpPads,
    hints,
  };
}

export interface BridgeSlot {
  x: number;
  y: number;
  angle: number;
  hintIdx: number;
}

/** Generate clean snap-to-slot ghost domino positions along every gap hint zone */
export function computeBridgeSlots(hints: BridgeHintZone[]): BridgeSlot[] {
  const slots: BridgeSlot[] = [];
  hints.forEach((h, hintIdx) => {
    const dx = h.x2 - h.x1;
    const dy = h.y2 - h.y1;
    const dist = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx);
    const count = Math.max(2, Math.round(dist / DOMINO_SPACING) + 1);
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      slots.push({
        x: h.x1 + dx * t,
        y: h.y1 + dy * t,
        angle,
        hintIdx,
      });
    }
  });
  return slots;
}

export const DOMINO_LEVELS: DominoLevelDef[] = [
  // 01 — First Cascade (Classic Pentatonic + Luminous Heart Reveal)
  buildLevel(
    {
      index: 1,
      name: 'First Cascade',
      subtitle: 'Fill the glowing golden gap slots, then press SPARK!',
      melody: 'PENTATONIC',
      melodyLabel: 'Pentatonic Flow',
      pixelArt: 'HEART',
      pixelArtLabel: 'Luminous Heart',
      bridgeBudget: 5,
    },
    (ctx, _l, _d, bells, _sp, _jp, hints) => {
      addLine(ctx, 130, 300, 380, 300, 'AMBER', {
        starterFirst: true,
        noteOffset: 0,
        feverIndex: 5,
      });
      hints.push({ x1: 406, y1: 300, x2: 462, y2: 300 });
      addLine(ctx, 488, 300, 770, 300, 'TEAL', { noteOffset: 5 });
      bells.push(bell('b1-end', 816, 300, 0));
    }
  ),

  // 02 — Brass Deflector (Ode to Joy + Golden Lightning Reveal)
  buildLevel(
    {
      index: 2,
      name: 'Brass Deflector',
      subtitle: 'Tap or drag the brass paddle until the dotted beam locks green!',
      melody: 'ODE_TO_JOY',
      melodyLabel: 'Ode to Joy',
      pixelArt: 'BOLT',
      pixelArtLabel: 'Golden Lightning',
      bridgeBudget: 0,
    },
    (ctx, launchers, deflectors, bells) => {
      addLine(ctx, 120, 165, 355, 165, 'AMBER', { starterFirst: true, noteOffset: 0 });
      launchers.push(launcher('l2-1', 402, 165, 0, 500, false));
      deflectors.push(deflector('df2-1', 720, 165, 15, 96, true));
      addLine(ctx, 720, 290, 720, 445, 'TEAL', { noteOffset: 8, feverIndex: 3 });
      addArc(ctx, 640, 445, 80, 0, Math.PI / 2, 'TEAL', { noteOffset: 14 });
      addLine(ctx, 635, 525, 250, 525, 'GOLD', { noteOffset: 16 });
      bells.push(bell('b2-end', 202, 525, 1));
    }
  ),

  // 03 — Prism Fan (NEW 1->3 SPLITTER! + Twinkle Star + Acoustic Star Reveal)
  buildLevel(
    {
      index: 3,
      name: 'Prism Fan',
      subtitle: 'Bridge into the 1→3 Prism Splitter to fire three musical waves at once!',
      melody: 'TWINKLE',
      melodyLabel: 'Twinkle Chime',
      pixelArt: 'STAR',
      pixelArtLabel: 'Acoustic Star',
      bridgeBudget: 5,
    },
    (ctx, _l, _d, bells, splitters, _jp, hints) => {
      addLine(ctx, 110, 300, 265, 300, 'AMBER', { starterFirst: true, noteOffset: 0 });
      hints.push({ x1: 290, y1: 300, x2: 345, y2: 300 });
      // 1->3 Splitter at (395, 300) shooting Upper-Right (-38deg), Straight Right (0deg), Lower-Right (+38deg)
      splitters.push(splitter('sp3-1', 395, 300, [-38, 0, 38]));
      // Branch 1 (Top)
      addLine(ctx, 435, 268, 535, 188, 'TEAL', { noteOffset: 4 });
      addLine(ctx, 560, 180, 770, 180, 'TEAL', { noteOffset: 8, feverIndex: 4 });
      bells.push(bell('b3-top', 816, 180, 0));
      // Branch 2 (Middle)
      addLine(ctx, 445, 300, 770, 300, 'GOLD', { noteOffset: 10 });
      bells.push(bell('b3-mid', 816, 300, 1));
      // Branch 3 (Bottom)
      addLine(ctx, 435, 332, 535, 412, 'ROSE', { noteOffset: 14 });
      addLine(ctx, 560, 420, 770, 420, 'ROSE', { noteOffset: 18 });
      bells.push(bell('b3-bot', 816, 420, 2));
    }
  ),

  // 04 — Acoustic Wave (Canon Cascade + Harmony Note Reveal)
  buildLevel(
    {
      index: 4,
      name: 'Acoustic Wave',
      subtitle: 'Bridge both curved gaps to conduct a silky Canon S-curve.',
      melody: 'CANON',
      melodyLabel: 'Canon Cascade',
      pixelArt: 'NOTE',
      pixelArtLabel: 'Harmony Note',
      bridgeBudget: 10,
    },
    (ctx, _l, _d, bells, _sp, _jp, hints) => {
      addArc(ctx, 240, 300, 120, Math.PI, Math.PI * 1.88, 'AMBER', {
        starterFirst: true,
        noteOffset: 0,
        feverIndex: 6,
      });
      hints.push({ x1: 365, y1: 276, x2: 400, y2: 332 });
      addArc(ctx, 515, 300, 115, Math.PI * 0.85, Math.PI * 0.08, 'TEAL', {
        noteOffset: 10,
      });
      hints.push({ x1: 646, y1: 313, x2: 698, y2: 274 });
      addLine(ctx, 720, 258, 832, 170, 'GOLD', { noteOffset: 20 });
      bells.push(bell('b4-1', 868, 142, 3));
    }
  ),

  // 05 — Sky Leap (NEW SPRING JUMP PAD! + Synth Arp + Starbound Rocket Reveal)
  buildLevel(
    {
      index: 5,
      name: 'Sky Leap',
      subtitle: 'Bridge to the Spring Pad and watch the orb leap right over the glowing canyon!',
      melody: 'SYNTH_ARP',
      melodyLabel: 'Synthwave Arp',
      pixelArt: 'ROCKET',
      pixelArtLabel: 'Starbound Rocket',
      bridgeBudget: 6,
    },
    (ctx, _l, _d, bells, _sp, jumpPads, hints) => {
      // Top-left run into gap -> Spring Pad #1 -> leaps across center to top-right!
      addLine(ctx, 110, 185, 255, 185, 'AMBER', { starterFirst: true, noteOffset: 0 });
      hints.push({ x1: 280, y1: 185, x2: 336, y2: 185 });
      jumpPads.push(jumpPad('jp5-1', 382, 185, 610, 185));
      // Decorative crossing middle track that gets leapt over, then hit via Jump Pad #2!
      addLine(ctx, 648, 185, 815, 185, 'TEAL', { noteOffset: 8, feverIndex: 3 });
      addArc(ctx, 815, 270, 85, -Math.PI / 2, Math.PI / 2, 'TEAL', { noteOffset: 14 });
      jumpPads.push(jumpPad('jp5-2', 785, 355, 510, 445));
      addLine(ctx, 470, 445, 200, 445, 'ROSE', { noteOffset: 18 });
      bells.push(bell('b5-end', 150, 445, 3));
    }
  ),

  // 06 — Double Ricochet (Pentatonic + Prism Gem Reveal)
  buildLevel(
    {
      index: 6,
      name: 'Double Ricochet',
      subtitle: 'Rotate both brass paddles so the golden beam zig-zags into the bottom ribbon!',
      melody: 'PENTATONIC',
      melodyLabel: 'Pentatonic Flow',
      pixelArt: 'DIAMOND',
      pixelArtLabel: 'Prism Gem',
      bridgeBudget: 0,
    },
    (ctx, launchers, deflectors, bells) => {
      addLine(ctx, 110, 130, 290, 130, 'AMBER', { starterFirst: true, noteOffset: 0 });
      launchers.push(launcher('l6-1', 335, 130, 0, 520, false));
      deflectors.push(deflector('df6-1', 770, 130, 15, 96, true));
      deflectors.push(deflector('df6-2', 770, 445, 105, 96, true));
      bells.push(bell('b6-mid', 770, 285, 1));
      addLine(ctx, 660, 445, 210, 445, 'TEAL', { noteOffset: 4, feverIndex: 7 });
      bells.push(bell('b6-end', 160, 445, 0));
    }
  ),

  // 07 — Bell Relay (Ode to Joy + Crescent Nocturne Reveal)
  buildLevel(
    {
      index: 7,
      name: 'Bell Relay',
      subtitle: 'Bridge the top gap to ring the relay bell, then aim the lower paddle straight up!',
      melody: 'ODE_TO_JOY',
      melodyLabel: 'Ode to Joy',
      pixelArt: 'MOON',
      pixelArtLabel: 'Crescent Nocturne',
      bridgeBudget: 5,
    },
    (ctx, launchers, deflectors, bells, _sp, _jp, hints) => {
      addLine(ctx, 115, 155, 310, 155, 'AMBER', { starterFirst: true, noteOffset: 0 });
      hints.push({ x1: 334, y1: 155, x2: 394, y2: 155 });
      addLine(ctx, 418, 155, 620, 155, 'GOLD', { noteOffset: 8 });
      bells.push(bell('b7-relay', 668, 155, 2, 'l7-2'));

      launchers.push(launcher('l7-2', 145, 445, 0, 510, false));
      deflectors.push(deflector('df7-1', 455, 445, 105, 96, true));
      addLine(ctx, 455, 365, 455, 275, 'TEAL', { noteOffset: 15 });
      addLine(ctx, 478, 275, 815, 275, 'ROSE', { noteOffset: 18, feverIndex: 5 });
      bells.push(bell('b7-end', 862, 275, 0));
    }
  ),

  // 08 — Spiral Waltz (Waltz Ascending + Lucky Cat Reveal)
  buildLevel(
    {
      index: 8,
      name: 'Spiral Waltz',
      subtitle: 'Fill the two spiral gaps to hear a smooth 3-octave ascending waltz!',
      melody: 'WALTZ',
      melodyLabel: 'Waltz Ascending',
      pixelArt: 'CAT',
      pixelArtLabel: 'Lucky Cat',
      bridgeBudget: 10,
    },
    (ctx, _l, _d, bells, _sp, _jp, hints) => {
      addArc(ctx, 480, 300, 215, Math.PI * 0.95, Math.PI * 2.02, 'AMBER', {
        starterFirst: true,
        noteOffset: 0,
        feverIndex: 10,
      });
      hints.push({ x1: 682, y1: 330, x2: 636, y2: 368 });
      addArc(ctx, 480, 300, 160, Math.PI * 0.16, Math.PI * 1.12, 'TEAL', {
        noteOffset: 9,
      });
      hints.push({ x1: 350, y1: 234, x2: 406, y2: 218 });
      addArc(ctx, 480, 300, 102, Math.PI * 1.32, Math.PI * 2.48, 'ROSE', {
        noteOffset: 15,
      });
      bells.push(bell('b8-center', 480, 300, 3));
      addLine(ctx, 480, 382, 480, 336, 'GOLD', { noteOffset: 21 });
    }
  ),

  // 09 — Diamond Court (Synth Arp + Royal Crown Reveal)
  buildLevel(
    {
      index: 9,
      name: 'Diamond Court',
      subtitle: 'Aim both corner brass paddles so one marble sweeps the entire court!',
      melody: 'SYNTH_ARP',
      melodyLabel: 'Synthwave Arp',
      pixelArt: 'CROWN',
      pixelArtLabel: 'Royal Crown',
      bridgeBudget: 0,
    },
    (ctx, launchers, deflectors, bells) => {
      launchers.push(launcher('l9-1', 120, 140, 0, 530, true));
      addLine(ctx, 215, 140, 580, 140, 'AMBER', { noteOffset: 0, feverIndex: 6 });
      deflectors.push(deflector('df9-1', 815, 140, 15, 96, true));
      addLine(ctx, 815, 225, 815, 375, 'TEAL', { noteOffset: 10 });
      deflectors.push(deflector('df9-2', 815, 465, 165, 96, true));
      addLine(ctx, 725, 465, 265, 465, 'ROSE', { noteOffset: 16 });
      bells.push(bell('b9-end', 202, 465, 0));
    }
  ),

  // 10 — Butterfly Orchestra (Splitter + Brass Paddle + Prism Butterfly Reveal)
  buildLevel(
    {
      index: 10,
      name: 'Butterfly Orchestra',
      subtitle: 'Bridge into the Splitter and aim the right paddle for dual wing melodies!',
      melody: 'CANON',
      melodyLabel: 'Canon Cascade',
      pixelArt: 'BUTTERFLY',
      pixelArtLabel: 'Prism Butterfly',
      bridgeBudget: 6,
    },
    (ctx, launchers, deflectors, bells, splitters, _jp, hints) => {
      addLine(ctx, 105, 300, 220, 300, 'AMBER', { starterFirst: true, noteOffset: 0 });
      hints.push({ x1: 245, y1: 300, x2: 300, y2: 300 });
      splitters.push(splitter('sp10-1', 348, 300, [-42, 42]));

      // Upper Wing -> Launcher -> Corner Deflector -> Right vertical
      addLine(ctx, 385, 264, 465, 184, 'GOLD', { noteOffset: 4 });
      addLine(ctx, 488, 175, 550, 175, 'GOLD', { noteOffset: 8 });
      launchers.push(launcher('l10-top', 598, 175, 0, 500, false));
      deflectors.push(deflector('df10-1', 820, 175, 15, 96, true));
      addLine(ctx, 820, 265, 820, 465, 'TEAL', { noteOffset: 12, feverIndex: 4 });
      bells.push(bell('b10-1', 820, 515, 1));

      // Lower Wing
      addLine(ctx, 385, 336, 465, 416, 'ROSE', { noteOffset: 6 });
      addLine(ctx, 488, 428, 690, 428, 'ROSE', { noteOffset: 14 });
      bells.push(bell('b10-2', 738, 428, 3));
    }
  ),

  // 11 — Solar Vault (Spring Jump + Brass Deflector + Solar Burst Reveal)
  buildLevel(
    {
      index: 11,
      name: 'Solar Vault',
      subtitle: 'Aim the top deflector into the Spring Pad to vault across to the golden sun bells!',
      melody: 'TWINKLE',
      melodyLabel: 'Twinkle Chime',
      pixelArt: 'SUN',
      pixelArtLabel: 'Solar Burst',
      bridgeBudget: 5,
    },
    (ctx, launchers, deflectors, bells, _sp, jumpPads, hints) => {
      launchers.push(launcher('l11-1', 125, 145, 0, 510, true));
      deflectors.push(deflector('df11-1', 440, 145, 15, 96, true));
      addLine(ctx, 440, 230, 440, 390, 'AMBER', { noteOffset: 0, feverIndex: 3 });
      jumpPads.push(jumpPad('jp11-1', 440, 455, 760, 455));
      addLine(ctx, 760, 415, 760, 250, 'TEAL', { noteOffset: 8 });
      hints.push({ x1: 740, y1: 226, x2: 675, y2: 226 });
      addLine(ctx, 648, 226, 560, 226, 'GOLD', { noteOffset: 16 });
      bells.push(bell('b11-sun', 515, 226, 2));
      // Extra bonus wing left of jump pad
      addLine(ctx, 398, 455, 185, 455, 'ROSE', { noteOffset: 12 });
      bells.push(bell('b11-left', 140, 455, 0));
    }
  ),

  // 12 — Grand Symphony (All Toys Combined! + Pentatonic Grand Finale + Trophy Reveal)
  buildLevel(
    {
      index: 12,
      name: 'Grand Symphony',
      subtitle: 'Combine bridges, paddles, a spring jump, and a 1→3 splitter for the Trophy finale!',
      melody: 'PENTATONIC',
      melodyLabel: 'Grand Pentatonic',
      pixelArt: 'TROPHY',
      pixelArtLabel: 'Symphony Trophy',
      bridgeBudget: 9,
    },
    (ctx, launchers, deflectors, bells, splitters, jumpPads, hints) => {
      // Act 1: Top-left -> Bridge -> Bell Relay
      addLine(ctx, 105, 130, 270, 130, 'AMBER', { starterFirst: true, noteOffset: 0 });
      hints.push({ x1: 294, y1: 130, x2: 354, y2: 130 });
      addLine(ctx, 378, 130, 540, 130, 'GOLD', { noteOffset: 4, feverIndex: 3 });
      bells.push(bell('b12-1', 590, 130, 0, 'l12-1'));

      // Act 2: Marble #1 -> Deflector #1 -> Spring Jump across right side!
      launchers.push(launcher('l12-1', 655, 130, 0, 520, false));
      deflectors.push(deflector('df12-1', 835, 130, 15, 96, true));
      addLine(ctx, 835, 215, 835, 345, 'TEAL', { noteOffset: 7 });
      bells.push(bell('b12-2', 835, 395, 2, 'l12-2'));

      // Act 3: Marble #2 -> Deflector #2 -> Left ascent -> Bridge -> Splitter Finale!
      launchers.push(launcher('l12-2', 770, 485, 180, 520, false));
      deflectors.push(deflector('df12-2', 175, 485, 75, 96, true));
      addLine(ctx, 175, 405, 175, 300, 'ROSE', { noteOffset: 3 });
      hints.push({ x1: 198, y1: 292, x2: 262, y2: 292 });
      jumpPads.push(jumpPad('jp12-1', 306, 292, 468, 292));
      splitters.push(splitter('sp12-1', 512, 292, [-28, 0, 28]));
      addLine(ctx, 552, 265, 655, 222, 'GOLD', { noteOffset: 8 });
      addLine(ctx, 555, 292, 658, 292, 'AMBER', { noteOffset: 10, feverIndex: 2 });
      addLine(ctx, 552, 319, 655, 362, 'TEAL', { noteOffset: 12 });
      bells.push(bell('b12-finale', 706, 292, 3));
    }
  ),
];

export function cloneDominoLevel(level: DominoLevelDef): DominoLevelDef {
  return {
    ...level,
    dominoes: level.dominoes.map((d) => ({ ...d })),
    launchers: level.launchers.map((l) => ({ ...l })),
    deflectors: level.deflectors.map((d) => ({ ...d })),
    bells: level.bells.map((b) => ({ ...b })),
    splitters: level.splitters.map((sp) => ({ ...sp, angles: [...sp.angles] })),
    jumpPads: level.jumpPads.map((jp) => ({ ...jp })),
    hints: level.hints.map((h) => ({ ...h })),
  };
}

export function createSandboxStarterLevel(): DominoLevelDef {
  const ctx: BuilderCtx = { dominoes: [], seq: 1 };
  addArc(ctx, 320, 300, 135, Math.PI * 0.9, Math.PI * 1.95, 'AMBER', {
    starterFirst: true,
    noteOffset: 0,
    feverIndex: 8,
  });
  addArc(ctx, 590, 300, 135, Math.PI * 0.95, Math.PI * 0.05, 'TEAL', {
    noteOffset: 6,
  });
  return {
    index: 0,
    name: 'Free Studio',
    subtitle: 'Paint domino ribbons, Rainbow Fever tiles, Splitters & Bells, then tap SPARK!',
    melody: 'PENTATONIC',
    melodyLabel: 'Pentatonic Flow',
    pixelArt: 'STAR',
    pixelArtLabel: 'Acoustic Star',
    bridgeBudget: 160,
    dominoes: ctx.dominoes,
    launchers: [],
    deflectors: [],
    bells: [bell('sb-bell-1', 760, 300, 0)],
    splitters: [],
    jumpPads: [],
    hints: [],
  };
}

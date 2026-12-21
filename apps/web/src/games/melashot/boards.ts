import seededBoardsJson from './seededMelaBoards.json';
import type {
  BoardTarget,
  BoardTierDef,
  MelaPrizeDef,
  SeededMelaBoardsFile,
} from './types';

export const MELA_PRIZES: MelaPrizeDef[] = [
  {
    id: 'brass_whistle',
    name: 'Brass Whistle',
    tier: 'classic',
    valueLabel: 'Classic Prize',
    description: 'Loud shiny brass referee whistle on a bright red lanyard.',
    accentHex: '#F59E0B',
  },
  {
    id: 'kancha_jar',
    name: 'Glass Marble Pouch',
    tier: 'classic',
    valueLabel: 'Classic Prize',
    description: 'Net pouch packed with swirling emerald & cobalt glass marbles.',
    accentHex: '#10B981',
  },
  {
    id: 'rocket_pack',
    name: 'Retro Toy Rocket',
    tier: 'classic',
    valueLabel: 'Classic Prize',
    description: 'Glossy red-and-silver molded plastic space rocket figurine.',
    accentHex: '#F43F5E',
  },
  {
    id: 'charkhi_spool',
    name: 'Wooden Kite Spool',
    tier: 'grand',
    valueLabel: 'Grand Prize',
    description: 'Painted wooden spool wound with bright festive kite string.',
    accentHex: '#EC4899',
  },
  {
    id: 'windup_jeep',
    name: 'Tin Wind-Up Jeep',
    tier: 'grand',
    valueLabel: 'Grand Prize',
    description: 'Retro painted tinplate jeep with a brass key on the side.',
    accentHex: '#38BDF8',
  },
  {
    id: 'mela_trophy',
    name: 'Golden Fair Cup',
    tier: 'grand',
    valueLabel: 'Grand Jackpot',
    description:
      'The stall keeper’s top-shelf golden ribbon cup for full-board sharpshooters.',
    accentHex: '#FACC15',
  },
];

const seededData = seededBoardsJson as unknown as SeededMelaBoardsFile;

export const MELA_SEED_INFO = {
  seed: seededData.seed,
  count: seededData.count,
  generatedAt: seededData.generatedAt,
};

export const MELA_BOARDS: BoardTierDef[] = seededData.boards;

const BALLOON_COLORS = [
  { main: '#EF4444', accent: '#FCA5A5' }, // Crimson red
  { main: '#F59E0B', accent: '#FDE68A' }, // Marigold yellow
  { main: '#10B981', accent: '#6EE7B7' }, // Emerald green
  { main: '#3B82F6', accent: '#93C5FD' }, // Royal blue
  { main: '#EC4899', accent: '#F9A8D4' }, // Rose pink
  { main: '#8B5CF6', accent: '#C4B5FD' }, // Festive violet
];

export function getPrizeById(id: string): MelaPrizeDef {
  return MELA_PRIZES.find((p) => p.id === id) ?? MELA_PRIZES[0];
}

export function buildBoardTargets(board: BoardTierDef): BoardTarget[] {
  let nextId = 1;
  const targets: BoardTarget[] = [];

  for (const spec of board.targetSpecs) {
    const id = nextId++;
    let radius = 20;
    let color = '#F8FAFC';
    let accentColor = '#E11D48';

    if (spec.kind === 'balloon') {
      const pal =
        BALLOON_COLORS[
          Math.abs(spec.colorIndex ?? id) % BALLOON_COLORS.length
        ];
      radius = 21;
      color = pal.main;
      accentColor = pal.accent;
    } else if (spec.kind === 'gold_balloon') {
      radius = 22;
      color = '#FACC15';
      accentColor = '#FEF9C3';
    } else if (spec.kind === 'pin') {
      radius = 20;
      color = '#F8FAFC';
      accentColor = spec.variant ? '#2563EB' : '#E11D48';
    } else if (spec.kind === 'rocket') {
      radius = 20;
      color = spec.variant ? '#0EA5E9' : '#EF4444';
      accentColor = spec.variant ? '#E0F2FE' : '#F8FAFC';
    } else if (spec.kind === 'duck') {
      radius = 19;
      color = '#FACC15';
      accentColor = '#F97316';
    } else if (spec.kind === 'robot') {
      radius = 20;
      color = '#0284C7';
      accentColor = '#F87171';
    } else if (spec.kind === 'cap') {
      radius = 14;
      color = '#DC2626';
      accentColor = '#F8FAFC';
    } else if (spec.kind === 'bell') {
      radius = 17;
      color = '#F59E0B';
      accentColor = '#FEF3C7';
    }

    targets.push({
      id,
      kind: spec.kind,
      bx: spec.bx,
      by: spec.by,
      x: spec.bx,
      y: spec.by,
      radius,
      color,
      accentColor,
      hp: 1,
      maxHp: 1,
      motion: spec.motion,
      motionPhase: spec.motionPhase ?? (id * 1.37) % (Math.PI * 2),
      motionAmp:
        spec.motionAmp ?? (spec.motion === 'pendulum' ? 0.055 : 0.008),
      motionSpeed:
        spec.motionSpeed ?? (spec.motion === 'pendulum' ? 2.0 : 2.1),
      wheelCx: spec.wheelCx,
      wheelCy: spec.wheelCy,
      wheelR: spec.wheelR,
      wheelAngle: spec.wheelAngle,
      hitFlash: 0,
      popped: false,
      hasShelf: spec.hasShelf,
    });
  }

  return targets;
}

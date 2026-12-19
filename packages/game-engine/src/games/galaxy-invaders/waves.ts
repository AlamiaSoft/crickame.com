import type {
  BossEntity,
  GalaxyInvadersConfig,
  InvaderEntity,
  InvaderKind,
  ShieldBlock,
} from './types';

export const DEFAULT_GALAXY_INVADERS_CONFIG: GalaxyInvadersConfig = {
  worldWidth: 960,
  worldHeight: 600,
  lives: 3,
  maxLives: 5,
  campaignWaves: 5,
  seed: 20261208,
  mode: 'campaign',
};

export interface WaveDefinition {
  title: string;
  subtitle: string;
  invaders: InvaderEntity[];
  boss: BossEntity | null;
}

const INVADER_STATS: Record<InvaderKind, { hp: number; points: number; w: number; h: number }> = {
  scout: { hp: 1, points: 50, w: 36, h: 26 },
  striker: { hp: 1, points: 80, w: 38, h: 26 },
  diver: { hp: 2, points: 130, w: 40, h: 28 },
  tank: { hp: 3, points: 180, w: 44, h: 30 },
  commander: { hp: 2, points: 150, w: 42, h: 28 },
};

export const GALAXY_INVADERS_WAVE_TEMPLATES_COUNT = 12;

const WAVE_TEMPLATES: Array<{ title: string; subtitle: string; rows: string[] }> = [
  {
    title: 'Sector 1 · Recon Swarm',
    subtitle: 'Clear the vanguard and watch for weapon drops.',
    rows: [
      '..C.C.C..',
      '.SSSSSSS.',
      'rrrrrrrrr',
      'rrrrrrrrr',
    ],
  },
  {
    title: 'Sector 2 · V-Wing Dive-Bombers',
    subtitle: 'Adaptive divers detach and swoop toward your fighter!',
    rows: [
      'D..C.C..D',
      '.D.SSS.D.',
      '..DrrrD..',
      '.rrrrrrr.',
    ],
  },
  {
    title: 'Sector 3 · Armored Phalanx',
    subtitle: 'Break the 3-HP Heavy Tanks shielding the strikers.',
    rows: [
      '.C.D.D.C.',
      'SS.SSS.SS',
      '.T.T.T.T.',
      'rrrrrrrrr',
    ],
  },
  {
    title: 'Sector 4 · Twin-Escort Storm',
    subtitle: 'Dual pincer wings with high-tempo plasma fire.',
    rows: [
      'C.D...D.C',
      'TT.S.S.TT',
      'SDDrrrDDS',
      'rrr.T.rrr',
    ],
  },
  {
    title: 'Sector 5 · Crescent Spearhead',
    subtitle: 'Hold the center bunker against diving flankers.',
    rows: [
      'C.SS.SS.C',
      'D.TTTTT.D',
      '.S.rrr.S.',
      '..rrDrr..',
    ],
  },
  {
    title: 'Sector 6 · Iron Bastion',
    subtitle: 'Layered tanks screen twin commander ships.',
    rows: [
      'T.C.C.C.T',
      '.TTTTTTT.',
      'DS.rrr.SD',
      '.rrrrrrr.',
    ],
  },
  {
    title: 'Sector 7 · Comet Cascade',
    subtitle: 'Staggered dive squadrons sweep across the flanks.',
    rows: [
      'D..D.D..D',
      '.C.SSS.C.',
      'SS.D.D.SS',
      'rr.rrr.rr',
    ],
  },
  {
    title: 'Sector 8 · Plasma Crossfire',
    subtitle: 'Watch for rapid alternating striker volleys.',
    rows: [
      'S.C.T.C.S',
      'D.S.T.S.D',
      '.TTT.TTT.',
      'rr.S.S.rr',
    ],
  },
  {
    title: 'Sector 9 · Starfall Pincer',
    subtitle: 'High-speed divers converge from both wingtips.',
    rows: [
      'DD.C.C.DD',
      '.S.TTT.S.',
      'C..SSS..C',
      'rrr.D.rrr',
    ],
  },
  {
    title: 'Sector 10 · Siege Corridor',
    subtitle: 'Breach the twin vertical walls of armored drones.',
    rows: [
      'TC.D.D.CT',
      'TS.SSS.ST',
      'TD.rrr.DT',
      '.r.TTT.r.',
    ],
  },
  {
    title: 'Sector 11 · Nebula Vanguard',
    subtitle: 'Commanders coordinate heavy dive formations.',
    rows: [
      'C.C.C.C.C',
      '.DDTTTDD.',
      'SS.SSS.SS',
      'rrDrrrDrr',
    ],
  },
  {
    title: 'Sector 12 · Zenith Armada',
    subtitle: 'Maximum density swarm across all orbital lanes.',
    rows: [
      'T.C.D.C.T',
      'DT.SSS.TD',
      'SS.TTT.SS',
      'rrDrrrDrr',
    ],
  },
];

const BOSS_TIERS: ReadonlyArray<{ name: string; baseHp: number; baseVx: number; escorts: string[] }> = [
  { name: 'Sector 5 Dreadnought', baseHp: 55, baseVx: 115, escorts: ['D.C...C.D', 'S.......S'] },
  { name: 'Nebula Carrier Mk.II', baseHp: 80, baseVx: 135, escorts: ['D.C.T.C.D', 'SS.....SS'] },
  { name: 'Omega Dreadnought Mk.III', baseHp: 110, baseVx: 155, escorts: ['T.C.D.C.T', 'SD.....DS'] },
];

export function generateGalaxyInvadersWavePayload(wave: number, seed: number): {
  title: string;
  subtitle: string;
  isBoss: boolean;
  bossName: string | null;
  rows: string[];
  seed: number;
} {
  const isBoss = wave % DEFAULT_GALAXY_INVADERS_CONFIG.campaignWaves === 0;
  if (isBoss) {
    const tierIdx = Math.floor((wave - 1) / DEFAULT_GALAXY_INVADERS_CONFIG.campaignWaves) % BOSS_TIERS.length;
    const boss = BOSS_TIERS[tierIdx]!;
    return {
      title: `Wave ${wave} · ${boss.name}`,
      subtitle: 'Shatter the Dreadnought core!',
      isBoss: true,
      bossName: boss.name,
      rows: [...boss.escorts],
      seed,
    };
  }
  const tpl = WAVE_TEMPLATES[(Math.max(1, wave) - 1) % WAVE_TEMPLATES.length]!;
  return {
    title: `Wave ${wave} · ${tpl.title.split('·')[1]?.trim() || tpl.title}`,
    subtitle: tpl.subtitle,
    isBoss: false,
    bossName: null,
    rows: [...tpl.rows],
    seed,
  };
}

const CHAR_TO_KIND: Record<string, InvaderKind> = {
  r: 'scout',
  S: 'striker',
  D: 'diver',
  T: 'tank',
  C: 'commander',
};

export function createShieldBunkers(worldWidth: number): ShieldBlock[] {
  const blocks: ShieldBlock[] = [];
  const centers = [worldWidth * 0.23, worldWidth * 0.5, worldWidth * 0.77];
  const blockW = 28;
  const blockH = 14;
  const baseY = 468;
  let id = 1;

  centers.forEach((cx, bunkerIndex) => {
    // Arch shape: 3 top blocks + 2 side legs (5 blocks per bunker)
    const offsets: Array<[number, number]> = [
      [-1, 0],
      [0, 0],
      [1, 0],
      [-1, 1],
      [1, 1],
    ];
    for (const [ox, oy] of offsets) {
      blocks.push({
        id: id++,
        bunkerIndex,
        x: Math.round(cx + ox * blockW - blockW / 2),
        y: baseY + oy * blockH,
        width: blockW - 2,
        height: blockH - 2,
        hp: 3,
        maxHp: 3,
      });
    }
  });

  return blocks;
}

export function buildWaveDefinition(
  wave: number,
  config: GalaxyInvadersConfig,
  startId = 100
): WaveDefinition {
  const isBossWave = wave % config.campaignWaves === 0;
  const tier = Math.floor((wave - 1) / config.campaignWaves);
  const hpBonus = tier;
  let id = startId;

  if (isBossWave) {
    const bossTier = BOSS_TIERS[tier % BOSS_TIERS.length]!;
    const cycleOverflow = Math.max(0, tier - (BOSS_TIERS.length - 1));
    const bossHp = bossTier.baseHp + cycleOverflow * 25;
    const boss: BossEntity = {
      name:
        tier < BOSS_TIERS.length
          ? bossTier.name
          : `Omega Dreadnought Mk.${tier + 1}`,
      x: config.worldWidth / 2,
      y: 112,
      width: 176,
      height: 68,
      vx: bossTier.baseVx + cycleOverflow * 15,
      hp: bossHp,
      maxHp: bossHp,
      fireTimer: 1.0,
      minionTimer: 5.5,
      phase: 1,
      alive: true,
    };

    // Flanking escort wings scaled by boss tier
    const invaders = materializeFormation(bossTier.escorts, config.worldWidth, hpBonus, id, 196);
    return {
      title: `Wave ${wave} · ${boss.name}`,
      subtitle: 'Shatter the Dreadnought core to unlock Endless Mode!',
      invaders,
      boss,
    };
  }

  const templateIdx = (wave - 1) % WAVE_TEMPLATES.length;
  const tpl = WAVE_TEMPLATES[templateIdx]!;
  const invaders = materializeFormation(tpl.rows, config.worldWidth, hpBonus, id, 78);

  return {
    title: tier === 0 ? tpl.title : `Endless Wave ${wave} · ${tpl.title.split('·')[1]?.trim() || 'Swarm'}`,
    subtitle: tier === 0 ? tpl.subtitle : 'Escalating Endless Sector — hold the line!',
    invaders,
    boss: null,
  };
}

function materializeFormation(
  rows: string[],
  worldWidth: number,
  hpBonus: number,
  startId: number,
  topY: number
): InvaderEntity[] {
  const cols = Math.max(...rows.map((r) => r.length));
  const spacingX = 72;
  const spacingY = 50;
  const formationWidth = (cols - 1) * spacingX;
  const startX = (worldWidth - formationWidth) / 2;

  const list: InvaderEntity[] = [];
  let id = startId;

  rows.forEach((rowStr, rIdx) => {
    for (let cIdx = 0; cIdx < rowStr.length; cIdx++) {
      const ch = rowStr[cIdx]!;
      const kind = CHAR_TO_KIND[ch];
      if (!kind) continue;
      const spec = INVADER_STATS[kind];
      const homeX = startX + cIdx * spacingX;
      const homeY = topY + rIdx * spacingY;
      const maxHp = spec.hp + hpBonus;
      list.push({
        id: id++,
        kind,
        row: rIdx,
        col: cIdx,
        x: homeX,
        y: homeY,
        homeX,
        homeY,
        width: spec.w,
        height: spec.h,
        hp: maxHp,
        maxHp,
        points: spec.points + hpBonus * 40,
        alive: true,
        diving: false,
        divePhase: 0,
        diveOriginX: homeX,
        diveOriginY: homeY,
        diveTargetX: homeX,
      });
    }
  });

  return list;
}

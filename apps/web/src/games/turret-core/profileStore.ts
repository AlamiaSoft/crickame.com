import type {
  PlayerProfile,
  RankGrade,
  TurretWorldId,
  TurretWorldRules,
  WorkshopLevels,
  WorkshopUpgradeMeta,
} from './types';

export type { WorkshopUpgradeMeta };

const STORAGE_PREFIX = 'gamepad_turret_profile_v1_';

export const DEFAULT_WORKSHOP_UPGRADES: WorkshopUpgradeMeta[] = [
  {
    key: 'radiusLv',
    name: 'Airburst Payload',
    description: 'Expands flak and plasma explosion blast radius for bigger multi-hits.',
    maxLevel: 4,
    baseCost: 120,
    costStep: 110,
    perLevelLabel: '+10% Blast Radius',
  },
  {
    key: 'ammoLv',
    name: 'Extended Drum',
    description: 'Adds extra ready shells to your turret magazine before reloading.',
    maxLevel: 4,
    baseCost: 140,
    costStep: 125,
    perLevelLabel: '+1 Max Shell',
  },
  {
    key: 'reloadLv',
    name: 'Auto-Loader',
    description: 'Speeds up shell replenishment between rapid tap volleys.',
    maxLevel: 4,
    baseCost: 110,
    costStep: 100,
    perLevelLabel: '+14% Reload Speed',
  },
  {
    key: 'feverLv',
    name: 'Overclock Core',
    description: 'Charges Fever faster and extends Overclock 2x score duration.',
    maxLevel: 4,
    baseCost: 150,
    costStep: 130,
    perLevelLabel: '+18% Fever Charge',
  },
];

export const WORKSHOP_UPGRADES = DEFAULT_WORKSHOP_UPGRADES;

function createDefaultProfile(): PlayerProfile {
  return {
    version: 1,
    coins: 0,
    unlockedStage: 1,
    stageRecords: {},
    workshop: {
      radiusLv: 0,
      ammoLv: 0,
      reloadLv: 0,
      feverLv: 0,
    },
  };
}

const RANK_ORDER: Record<RankGrade, number> = {
  C: 1,
  B: 2,
  A: 3,
  S: 4,
  'S+': 5,
};

function keyForWorld(worldId: TurretWorldId): string {
  return `${STORAGE_PREFIX}${worldId}`;
}

export function loadPlayerProfile(worldId: TurretWorldId): PlayerProfile {
  try {
    const raw = localStorage.getItem(keyForWorld(worldId));
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const def = createDefaultProfile();
    return {
      version: 1,
      coins: typeof parsed.coins === 'number' ? Math.max(0, Math.floor(parsed.coins)) : 0,
      unlockedStage:
        typeof parsed.unlockedStage === 'number' && parsed.unlockedStage >= 1
          ? Math.floor(parsed.unlockedStage)
          : 1,
      stageRecords: parsed.stageRecords && typeof parsed.stageRecords === 'object' ? parsed.stageRecords : {},
      workshop: {
        radiusLv: parsed.workshop?.radiusLv ?? def.workshop.radiusLv,
        ammoLv: parsed.workshop?.ammoLv ?? def.workshop.ammoLv,
        reloadLv: parsed.workshop?.reloadLv ?? def.workshop.reloadLv,
        feverLv: parsed.workshop?.feverLv ?? def.workshop.feverLv,
      },
    };
  } catch {
    return createDefaultProfile();
  }
}

export function savePlayerProfile(worldId: TurretWorldId, profile: PlayerProfile): void {
  try {
    localStorage.setItem(keyForWorld(worldId), JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

export function getUpgradeCost(meta: WorkshopUpgradeMeta, currentLevel: number): number {
  return meta.baseCost + currentLevel * meta.costStep;
}

export function purchaseWorkshopUpgrade(
  worldId: TurretWorldId,
  profile: PlayerProfile,
  key: keyof WorkshopLevels,
  upgrades: WorkshopUpgradeMeta[] = DEFAULT_WORKSHOP_UPGRADES
): PlayerProfile | null {
  const meta = upgrades.find((u) => u.key === key);
  if (!meta) return null;
  const lv = profile.workshop[key];
  if (lv >= meta.maxLevel) return null;
  const cost = getUpgradeCost(meta, lv);
  if (profile.coins < cost) return null;

  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins - cost,
    workshop: {
      ...profile.workshop,
      [key]: lv + 1,
    },
  };
  savePlayerProfile(worldId, next);
  return next;
}

export function recordStageCompletion(
  worldId: TurretWorldId,
  profile: PlayerProfile,
  stageId: number,
  stars: number,
  score: number,
  rank: RankGrade,
  coinsEarned: number,
  totalStages = 120
): PlayerProfile {
  const existing = profile.stageRecords[stageId] ?? {
    stars: 0,
    bestScore: 0,
    bestRank: null,
  };

  const bestRank =
    !existing.bestRank || RANK_ORDER[rank] > RANK_ORDER[existing.bestRank]
      ? rank
      : existing.bestRank;

  const nextUnlocked = Math.min(
    Math.max(1, totalStages),
    Math.max(profile.unlockedStage ?? 1, stageId + 1)
  );

  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins + coinsEarned,
    unlockedStage: nextUnlocked,
    stageRecords: {
      ...profile.stageRecords,
      [stageId]: {
        stars: Math.max(existing.stars, stars),
        bestScore: Math.max(existing.bestScore, score),
        bestRank,
      },
    },
  };
  savePlayerProfile(worldId, next);
  return next;
}

export function addBonusCoins(
  worldId: TurretWorldId,
  profile: PlayerProfile,
  amount: number
): PlayerProfile {
  const next: PlayerProfile = {
    ...profile,
    coins: profile.coins + amount,
  };
  savePlayerProfile(worldId, next);
  return next;
}

export function computeTurretStatsFromWorkshop(
  workshop: WorkshopLevels,
  rules?: Pick<TurretWorldRules, 'defaultMaxAmmo' | 'defaultReloadDuration'>
) {
  const baseAmmo = rules?.defaultMaxAmmo ?? 6;
  const baseReload = rules?.defaultReloadDuration ?? 0.42;
  return {
    blastRadiusMult: 1 + workshop.radiusLv * 0.1,
    maxAmmo: baseAmmo + workshop.ammoLv,
    reloadDuration: Math.max(0.2, baseReload * Math.pow(0.87, workshop.reloadLv)),
    feverGainMult: 1 + workshop.feverLv * 0.18,
    feverDurationSec: 7.0 + workshop.feverLv * 0.85,
  };
}

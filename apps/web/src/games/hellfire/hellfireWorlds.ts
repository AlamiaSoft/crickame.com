/**
 * GAMEPAD.win — Hellfire Rider Worlds, Chopper Skins & Viral Share Helpers
 *
 * Defines the 5 playable worlds, 4 iconic chopper skins (with progression unlocks),
 * and spoiler-free viral emoji share cards + 1v1 target challenge links.
 */

export type HellfireWorldId =
  | 'highway'
  | 'skyscraper'
  | 'bridge'
  | 'cemetery'
  | 'citadel';

export type HellfireBikeSkinId =
  | 'classic'
  | 'vengeance'
  | 'reaper'
  | 'overlord';

export interface HellfireWorldDef {
  readonly id: HellfireWorldId;
  readonly order: number;
  readonly name: string;
  readonly shortName: string;
  readonly emoji: string;
  readonly tagline: string;
  readonly accentHex: string;
  readonly sectorDistanceM: number; // Distance to complete sector in Campaign or cycle in Endless
  readonly speedBonus: number;
  readonly hasBoss: boolean;
  readonly skyStops: readonly [string, string, string, string];
  readonly trackEdgeHex: string;
}

export interface HellfireBikeSkin {
  readonly id: HellfireBikeSkinId;
  readonly name: string;
  readonly tagline: string;
  readonly cHot: string;
  readonly cGold: string;
  readonly cMid: string;
  readonly cDeep: string;
  readonly forkTint: string;
  readonly tankTop: string;
  readonly unlockLabel: string;
  readonly isUnlocked: (stats: {
    bestScore: number;
    totalFlips: number;
    totalSmashes: number;
    bossesDefeated: number;
  }) => boolean;
}

export const HELLFIRE_WORLDS: ReadonlyArray<HellfireWorldDef> = [
  {
    id: 'highway',
    order: 1,
    name: 'Midnight Highway',
    shortName: 'Highway',
    emoji: '🛣️',
    tagline: 'Desert mesas, canyon stunt ramps & blazing rings of fire',
    accentHex: '#F97316',
    sectorDistanceM: 680,
    speedBonus: 0,
    hasBoss: false,
    skyStops: ['#050816', '#11112E', '#2A1228', '#4C1718'],
    trackEdgeHex: '#F97316',
  },
  {
    id: 'skyscraper',
    order: 2,
    name: 'Obsidian Skyscraper',
    shortName: 'Skyscraper',
    emoji: '🏙️',
    tagline: 'Vertical glass wall-ride, shattering panes & rooftop grapples',
    accentHex: '#38F2FF',
    sectorDistanceM: 560,
    speedBonus: 35,
    hasBoss: false,
    skyStops: ['#060E24', '#0D1E47', '#132B63', '#1B3A7A'],
    trackEdgeHex: '#38F2FF',
  },
  {
    id: 'bridge',
    order: 3,
    name: 'Brimstone Bridge',
    shortName: 'Bridge',
    emoji: '🌉',
    tagline: 'Suspension steel over magma with erupting lava geysers',
    accentHex: '#FB923C',
    sectorDistanceM: 640,
    speedBonus: 65,
    hasBoss: false,
    skyStops: ['#090612', '#260C1A', '#541614', '#7C2D12'],
    trackEdgeHex: '#FDE047',
  },
  {
    id: 'cemetery',
    order: 4,
    name: 'Cursed Catacombs',
    shortName: 'Catacombs',
    emoji: '💀',
    tagline: 'Spectral mist, soul ember trails & dense wraith ambushes',
    accentHex: '#A855F7',
    sectorDistanceM: 640,
    speedBonus: 90,
    hasBoss: false,
    skyStops: ['#050814', '#130D2E', '#1E1645', '#0F2E36'],
    trackEdgeHex: '#34D399',
  },
  {
    id: 'citadel',
    order: 5,
    name: "Hell's Citadel",
    shortName: 'Citadel',
    emoji: '🏰',
    tagline: 'Volcanic spire showdown against the hovering Demon Warden',
    accentHex: '#F43F5E',
    sectorDistanceM: 760,
    speedBonus: 115,
    hasBoss: true,
    skyStops: ['#0B040E', '#2B081B', '#5E0E24', '#881337'],
    trackEdgeHex: '#FB7185',
  },
];

export const HELLFIRE_BIKE_SKINS: ReadonlyArray<HellfireBikeSkin> = [
  {
    id: 'classic',
    name: 'Classic Hellcycle',
    tagline: 'Chrome raked fork & molten inferno',
    cHot: '#FFFFFF',
    cGold: '#FDE047',
    cMid: '#F97316',
    cDeep: '#DC2626',
    forkTint: '#CBD5E1',
    tankTop: '#334155',
    unlockLabel: 'Unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'vengeance',
    name: 'Blue-Flame Ghost',
    tagline: 'Superheated cyan plasma & titanium',
    cHot: '#FFFFFF',
    cGold: '#A5F3FC',
    cMid: '#38F2FF',
    cDeep: '#1D4ED8',
    forkTint: '#E0F2FE',
    tankTop: '#1E3A8A',
    unlockLabel: 'Unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'reaper',
    name: 'Spectral Reaper',
    tagline: 'Toxic green hellfire & cursed bone steel',
    cHot: '#ECFDF5',
    cGold: '#A3E635',
    cMid: '#22C55E',
    cDeep: '#15803D',
    forkTint: '#D1FAE5',
    tankTop: '#14532D',
    unlockLabel: 'Unlocked',
    isUnlocked: () => true,
  },
  {
    id: 'overlord',
    name: 'Solar Overlord',
    tagline: 'Gilded molten gold & crimson nova',
    cHot: '#FFFFFF',
    cGold: '#FEF08A',
    cMid: '#F59E0B',
    cDeep: '#BE123C',
    forkTint: '#FEF08A',
    tankTop: '#78350F',
    unlockLabel: 'Score 4,500+ or Beat Boss',
    isUnlocked: (s) => s.bestScore >= 4500 || s.bossesDefeated >= 1,
  },
];

export function getHellfireWorld(id: HellfireWorldId): HellfireWorldDef {
  return HELLFIRE_WORLDS.find((w) => w.id === id) ?? HELLFIRE_WORLDS[0]!;
}

export function getNextHellfireWorld(id: HellfireWorldId): HellfireWorldDef {
  const idx = HELLFIRE_WORLDS.findIndex((w) => w.id === id);
  return HELLFIRE_WORLDS[(idx + 1) % HELLFIRE_WORLDS.length]!;
}

export function getHellfireBikeSkin(id: HellfireBikeSkinId): HellfireBikeSkin {
  return HELLFIRE_BIKE_SKINS.find((s) => s.id === id) ?? HELLFIRE_BIKE_SKINS[0]!;
}

export function buildHellfireShareText(params: {
  mode: 'daily' | 'campaign' | 'endless';
  dailyNumber: number;
  worldName: string;
  worldsVisited: ReadonlyArray<HellfireWorldId>;
  score: number;
  distanceM: number;
  flips: number;
  smashes: number;
  grazes: number;
  bossesDefeated: number;
  stars: number;
}): string {
  const modeLabel =
    params.mode === 'daily'
      ? `Daily #${params.dailyNumber}`
      : params.mode === 'campaign'
        ? params.worldName
        : 'Endless Hellride';

  const starStr = '⭐'.repeat(Math.max(1, Math.min(3, params.stars)));
  const routeEmojis = (params.worldsVisited.length > 0 ? params.worldsVisited : ['highway'])
    .map((id) => getHellfireWorld(id as HellfireWorldId).emoji)
    .join('→');

  const bossBit = params.bossesDefeated > 0 ? ` · 👹×${params.bossesDefeated} Warden Banished` : '';
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://play.gamepad.win';
  const challengeUrl = `${origin}/arcade/hellfire-rider?challenge=${params.score}&mode=${params.mode}`;

  return [
    `🔥 HELLFIRE RIDER · ${modeLabel} ${starStr}`,
    `🏁 ${params.score.toLocaleString()} pts · ${params.distanceM}m · ${routeEmojis}`,
    `⛓️ ${params.smashes} Smashes · 🔄 ${params.flips} Flips · ⚡ ${params.grazes} Grazes${bossBit}`,
    `Can you beat my ride? ${challengeUrl}`,
  ].join('\n');
}

/**
 * Reusable 2D Platformer Engine (Horizontal, Vertical & Mixed) & `Woodland Trail` v2 Campaign
 *
 * ZERO-RUNTIME-SOLVER ARCHITECTURE:
 * - Every stage is declarative (`SideScrollerStageSpec`) with deterministic
 *   author/seed-time reachability verification (`verifySideScrollerStage`).
 * - Fixed-timestep physics (`stepSideScrollerPhysics`) emits language-independent
 *   Story-Engine-ready events (`collect`, `checkpoint`, `spring`, `ferry_board`,
 *   `double_jump`, `damage`, `enemy_alert`, `goal_reached`, `respawn`) so any
 *   Woodland Trail episode plugs cleanly into the Interactive Story Engine later.
 */

import {
  CRITTERLINK_BOAT_URL,
  CRITTERLINK_CRITTERS,
  CRITTERLINK_WORLDS,
  getCritterById,
  type CritterProfile,
  type CritterlinkWorldBiome,
} from '../critterlink';

export const WOODLAND_CLIFF_TEX_URL = '/assets/woodland-trail/cliff-earth-tex.jpg';
export const WOODLAND_TRAIL_BOAT_URL = CRITTERLINK_BOAT_URL;

export type SideScrollerScrollAxis = 'horizontal' | 'vertical' | 'mixed';
export type SideScrollerTimeOfDay = 'dawn' | 'day' | 'golden_hour' | 'twilight' | 'night';
export type SideScrollerDifficultyMode = 'cozy' | 'classic';
export type SideScrollerHeroAbility = 'flutter' | 'dash' | 'double_jump';
export type SideScrollerEnemyKind = 'river_climber' | 'path_patroller' | 'water_leaper' | 'canopy_swooper';

export type SideScrollerCollectibleKind =
  | 'berry'
  | 'acorn'
  | 'chick'
  | 'carrot'
  | 'apple'
  | 'corn'
  | 'shell'
  | 'banana'
  | 'bamboo'
  | 'pinecone'
  | 'firefly_jar'
  | 'duckling';

export type SideScrollerPlatformKind =
  | 'ground'
  | 'bridge'
  | 'moving'
  | 'ferry'
  | 'spring'
  | 'crumble';

export interface SideScrollerPlatform {
  id: string;
  kind: SideScrollerPlatformKind;
  x: number;
  y: number;
  w: number;
  h: number;
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  springBoost?: number;
  oneWay?: boolean;
}

export interface SideScrollerHazard {
  id: string;
  kind: 'water' | 'thorns';
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SideScrollerEnemy {
  id: string;
  kind: SideScrollerEnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  patrolMinX?: number;
  patrolMaxX?: number;
  speed?: number;
  phase?: number;
  /** `river_climber`: water surface Y where crab emerges/dives */
  waterY?: number;
  /** `river_climber`: riverbank edge X for vertical climb */
  bankX?: number;
  /** `river_climber`: top surface Y of path being patrolled */
  pathY?: number;
  /** `river_climber`: farthest X along the path before turning back */
  pathEndX?: number;
  /** Cycle length in seconds for deterministic timing patterns */
  cycleSec?: number;
  /** `water_leaper`: peak jump height above waterY in world px */
  leapHeight?: number;
  /** `canopy_swooper`: flight oscillation radii */
  amplitudeX?: number;
  amplitudeY?: number;
}

export interface SideScrollerEnemyPose {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  state: 'submerged' | 'telegraph' | 'climbing' | 'patrol' | 'descending' | 'leaping' | 'swooping';
  active: boolean;
  animPhase: number;
  tiltRad: number;
}

export interface SideScrollerCheckpoint {
  id: string;
  x: number;
  y: number;
}

export interface SideScrollerCollectible {
  id: string;
  kind: SideScrollerCollectibleKind;
  x: number;
  y: number;
  points: number;
}

export interface SideScrollerStoryBeat {
  id: string;
  triggerX: number;
  triggerY?: number;
  text: string;
  durationSec?: number;
}

export interface WoodlandTrailChapter {
  id: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  biomeId: string;
  secondaryBiomeId: string;
  stageRange: readonly [number, number];
  defaultTimeOfDay: SideScrollerTimeOfDay;
  badgeColor: string;
}

export interface SideScrollerStageSpec {
  id: number;
  slug: string;
  chapter: 1 | 2 | 3 | 4;
  scrollAxis: SideScrollerScrollAxis;
  timeOfDay: SideScrollerTimeOfDay;
  title: string;
  storyIntro: string;
  biomeId: string;
  backdropUrl: string;
  defaultHeroId: string;
  goalCritterId: string;
  worldWidth: number;
  worldHeight: number;
  waterLevelY: number;
  spawn: { x: number; y: number };
  goal: { x: number; y: number; w: number; h: number };
  parTimeSec: number;
  platforms: SideScrollerPlatform[];
  hazards: SideScrollerHazard[];
  enemies: SideScrollerEnemy[];
  checkpoints: SideScrollerCheckpoint[];
  collectibles: SideScrollerCollectible[];
  storyBeats: SideScrollerStoryBeat[];
}

export interface HeroCollectibleTheme {
  hudLabel: string;
  primaryName: string;
  primaryIcon: SideScrollerCollectibleKind;
  treatName: string;
  treatIcon: SideScrollerCollectibleKind;
  rescueName: string;
  rescueIcon: SideScrollerCollectibleKind;
}

export interface SideScrollerHeroProfile {
  id: string;
  name: string;
  species: string;
  sheetUrl: string;
  walkSheetUrl: string;
  /** Direction the source artwork naturally faces (+1 right, -1 left) */
  nativeFacing: 1 | -1;
  /** True when hero sheet is a 4-frame single-pose strip rather than expressions */
  usesWalkAsExpressions?: boolean;
  /** True for vertical-climbing specialists (double jump!) */
  climberSpecialty?: boolean;
  accentHex: string;
  ability: SideScrollerHeroAbility;
  abilityLabel: string;
  moveSpeed: number;
  jumpSpeed: number;
  gravity: number;
  flutterFallSpeed: number;
  dashSpeed: number;
  collectibleTheme: HeroCollectibleTheme;
}

export interface WoodlandGoalFriend {
  id: string;
  name: string;
  imageUrl: string;
  isSheet4: boolean;
  idleFrame: number;
  cheerFrame: number;
  nativeFacing: 1 | -1;
}

export interface SideScrollerPhysicsInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  abilityJustPressed: boolean;
}

export type SideScrollerEventType =
  | 'collect'
  | 'checkpoint'
  | 'spring'
  | 'ferry_board'
  | 'double_jump'
  | 'damage'
  | 'enemy_alert'
  | 'goal_reached'
  | 'respawn';

export interface SideScrollerEvent {
  type: SideScrollerEventType;
  id?: string;
  x: number;
  y: number;
  points?: number;
}

export interface SideScrollerRuntimeState {
  heroId: string;
  difficultyMode: SideScrollerDifficultyMode;
  time: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  ridingPlatformId: string | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashTimer: number;
  dashCooldown: number;
  fluttering: boolean;
  doubleJumpUsed: boolean;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  gesture: 'none' | 'cheer' | 'startled' | 'happy' | 'alert';
  gestureTimer: number;
  nearbyEnemyAlert: boolean;
  squash: number;
  walkPhase: number;
  respawnPoint: { x: number; y: number };
  activeCheckpoints: string[];
  collectedIds: string[];
  crumbleTimers: Record<string, { state: 'solid' | 'shaking' | 'gone'; timer: number }>;
  boardedFerries: string[];
  score: number;
  deaths: number;
  won: boolean;
  lastBeatId: string | null;
}

export interface SideScrollerVerification {
  valid: boolean;
  errors: string[];
  collectibleCount: number;
  platformCount: number;
  enemyCount: number;
  thornCount: number;
  maxGapPx: number;
  maxStepRisePx: number;
  reachableGoal: boolean;
  reachablePlatformCount: number;
}

// ---------------------------------------------------------------------------
// 8 High-Fidelity Biomes (4 Critterlink + 4 Local GTX 1080 Ti Painted Worlds)
// ---------------------------------------------------------------------------

export const WOODLAND_TRAIL_WORLDS: readonly CritterlinkWorldBiome[] = [
  ...CRITTERLINK_WORLDS.map((w) => {
    const webpMap: Record<string, string> = {
      'sunlit-meadow': '/assets/woodland-trail/sunlit-meadow-bg.webp',
      'mushroom-hollow': '/assets/woodland-trail/mushroom-hollow-bg.webp',
      'blossom-canopy': '/assets/woodland-trail/blossom-canopy-bg.webp',
      'golden-lantern-grove': '/assets/woodland-trail/golden-lantern-bg.webp',
    };
    return webpMap[w.id] ? { ...w, backdropUrl: webpMap[w.id]! } : w;
  }),
  {
    id: 'emerald-waterfall',
    name: 'Emerald Waterfall',
    rangeLabel: 'Ch. 2 · Falls',
    backdropUrl: '/assets/woodland-trail/emerald-waterfall-bg.webp',
    skyTop: '#CBECE6',
    skyBottom: '#E9F8F3',
    overlayTint: 'rgba(220, 248, 242, 0.16)',
    islandTop: '#56B87A',
    islandConnectedTop: '#95E38E',
    islandSide: '#397C56',
    pathDry: '#D9CBB0',
    pathLit: '#95E38E',
    pathGlow: 'rgba(86, 184, 122, 0.55)',
    waterTop: '#36B8C9',
    waterDeep: '#197D96',
    pollenColor: '#D6F8FF',
  },
  {
    id: 'ancient-banyan',
    name: 'Ancient Banyan Canopy',
    rangeLabel: 'Ch. 1 · Climbs',
    backdropUrl: '/assets/woodland-trail/ancient-banyan-canopy-bg.webp',
    skyTop: '#D4EAD1',
    skyBottom: '#EFF9E6',
    overlayTint: 'rgba(235, 250, 226, 0.14)',
    islandTop: '#64B268',
    islandConnectedTop: '#A4DE7A',
    islandSide: '#407144',
    pathDry: '#D9C6A3',
    pathLit: '#A4DE7A',
    pathGlow: 'rgba(124, 179, 66, 0.55)',
    waterTop: '#58B8B0',
    waterDeep: '#2C7B7A',
    pollenColor: '#FFF7C2',
  },
  {
    id: 'autumn-maple-gorge',
    name: 'Autumn Maple Gorge',
    rangeLabel: 'Ch. 3 · Gorge',
    backdropUrl: '/assets/woodland-trail/autumn-maple-gorge-bg.webp',
    skyTop: '#FDE2BE',
    skyBottom: '#FCEFD9',
    overlayTint: 'rgba(255, 232, 198, 0.16)',
    islandTop: '#D98A4E',
    islandConnectedTop: '#F2BC6B',
    islandSide: '#8C4D2A',
    pathDry: '#DFC5A0',
    pathLit: '#F2BC6B',
    pathGlow: 'rgba(224, 122, 60, 0.55)',
    waterTop: '#4A99B8',
    waterDeep: '#296280',
    pollenColor: '#FFE0B2',
  },
  {
    id: 'starlit-firefly-glade',
    name: 'Starlit Firefly Glade',
    rangeLabel: 'Ch. 4 · Night',
    backdropUrl: '/assets/woodland-trail/starlit-firefly-glade-bg.webp',
    skyTop: '#16204A',
    skyBottom: '#2B3A6B',
    overlayTint: 'rgba(18, 28, 66, 0.22)',
    islandTop: '#4D8E7A',
    islandConnectedTop: '#8BD1AE',
    islandSide: '#2C564B',
    pathDry: '#8B9EB0',
    pathLit: '#FFD166',
    pathGlow: 'rgba(255, 209, 102, 0.65)',
    waterTop: '#2E6E9E',
    waterDeep: '#183C5C',
    pollenColor: '#FEF08A',
  },
];

export const WOODLAND_TRAIL_CHAPTERS: readonly WoodlandTrailChapter[] = [
  {
    id: 1,
    title: 'Sunlit Acorn Meadow',
    subtitle: 'Long meadows, thorns, first riverboat & canopy climbs',
    biomeId: 'sunlit-meadow',
    secondaryBiomeId: 'ancient-banyan',
    stageRange: [1, 10],
    defaultTimeOfDay: 'day',
    badgeColor: '#52B788',
  },
  {
    id: 2,
    title: 'Whispering Brook & Falls',
    subtitle: 'Wide ferry rivers, snapping river crabs & waterfall climbs',
    biomeId: 'mushroom-hollow',
    secondaryBiomeId: 'emerald-waterfall',
    stageRange: [11, 20],
    defaultTimeOfDay: 'golden_hour',
    badgeColor: '#2AB7CA',
  },
  {
    id: 3,
    title: 'Blossom & Maple Gorge',
    subtitle: 'Crumbling ledges, dusk bats, beetles & high autumn peaks',
    biomeId: 'blossom-canopy',
    secondaryBiomeId: 'autumn-maple-gorge',
    stageRange: [21, 30],
    defaultTimeOfDay: 'golden_hour',
    badgeColor: '#E07A3C',
  },
  {
    id: 4,
    title: 'Starlit Lantern Sanctuary',
    subtitle: 'Dynamic lantern glow, fireflies & grand nocturnal ascents',
    biomeId: 'golden-lantern-grove',
    secondaryBiomeId: 'starlit-firefly-glade',
    stageRange: [31, 40],
    defaultTimeOfDay: 'night',
    badgeColor: '#7C65E8',
  },
];

// ---------------------------------------------------------------------------
// 8 Playable Heroes (All with Verified nativeFacing: 1 & Walk Sheets!)
// ---------------------------------------------------------------------------

export const WOODLAND_TRAIL_HEROES: readonly SideScrollerHeroProfile[] = [
  {
    id: 'hazel-hen',
    name: 'Hazel',
    species: 'Mother Hen',
    sheetUrl: getCritterById('hazel-hen').sheetUrl,
    walkSheetUrl: getCritterById('hazel-hen').walkSheetUrl!,
    nativeFacing: 1,
    accentHex: '#E86F5A',
    ability: 'flutter',
    abilityLabel: 'Flutter Glide',
    moveSpeed: 270,
    jumpSpeed: 575,
    gravity: 1320,
    flutterFallSpeed: 118,
    dashSpeed: 520,
    collectibleTheme: {
      hudLabel: 'Grain',
      primaryName: 'Golden Grain',
      primaryIcon: 'corn',
      treatName: 'Sweet Berry',
      treatIcon: 'berry',
      rescueName: 'Lost Chick',
      rescueIcon: 'chick',
    },
  },
  {
    id: 'pip-fox',
    name: 'Pip',
    species: 'Woodland Fox',
    sheetUrl: getCritterById('pip-fox').sheetUrl,
    walkSheetUrl: getCritterById('pip-fox').walkSheetUrl!,
    nativeFacing: 1,
    accentHex: '#FF7E67',
    ability: 'dash',
    abilityLabel: 'Swift Dash',
    moveSpeed: 305,
    jumpSpeed: 560,
    gravity: 1340,
    flutterFallSpeed: 210,
    dashSpeed: 650,
    collectibleTheme: {
      hudLabel: 'Berries',
      primaryName: 'Wild Berry',
      primaryIcon: 'berry',
      treatName: 'Oak Acorn',
      treatIcon: 'acorn',
      rescueName: 'Firefly Jar',
      rescueIcon: 'firefly_jar',
    },
  },
  {
    id: 'clover-bunny',
    name: 'Clover',
    species: 'Meadow Bunny',
    sheetUrl: getCritterById('clover-bunny').sheetUrl,
    walkSheetUrl: '/assets/woodland-trail/clover-bunny-walk.jpg',
    nativeFacing: 1,
    accentHex: '#F48FB1',
    ability: 'flutter',
    abilityLabel: 'High Hop',
    moveSpeed: 280,
    jumpSpeed: 645,
    gravity: 1290,
    flutterFallSpeed: 160,
    dashSpeed: 530,
    collectibleTheme: {
      hudLabel: 'Carrots',
      primaryName: 'Crisp Carrot',
      primaryIcon: 'carrot',
      treatName: 'Wild Berry',
      treatIcon: 'berry',
      rescueName: 'Orchard Apple',
      rescueIcon: 'apple',
    },
  },
  {
    id: 'barnaby-hedgehog',
    name: 'Barnaby',
    species: 'Hedgehog',
    sheetUrl: getCritterById('barnaby-hedgehog').sheetUrl,
    walkSheetUrl: '/assets/woodland-trail/barnaby-hedgehog-walk.jpg',
    nativeFacing: 1,
    accentHex: '#52B788',
    ability: 'dash',
    abilityLabel: 'Acorn Roll',
    moveSpeed: 260,
    jumpSpeed: 555,
    gravity: 1320,
    flutterFallSpeed: 220,
    dashSpeed: 625,
    collectibleTheme: {
      hudLabel: 'Apples',
      primaryName: 'Orchard Apple',
      primaryIcon: 'apple',
      treatName: 'Oak Acorn',
      treatIcon: 'acorn',
      rescueName: 'Wild Berry',
      rescueIcon: 'berry',
    },
  },
  {
    id: 'milo-otter',
    name: 'Milo',
    species: 'River Otter',
    sheetUrl: '/assets/woodland-trail/milo-otter-expressions.jpg',
    walkSheetUrl: '/assets/woodland-trail/milo-otter-walk.jpg',
    nativeFacing: 1,
    accentHex: '#38BDF8',
    ability: 'dash',
    abilityLabel: 'River Skip',
    moveSpeed: 295,
    jumpSpeed: 570,
    gravity: 1310,
    flutterFallSpeed: 190,
    dashSpeed: 660,
    collectibleTheme: {
      hudLabel: 'Shells',
      primaryName: 'River Shell',
      primaryIcon: 'shell',
      treatName: 'Wild Berry',
      treatIcon: 'berry',
      rescueName: 'Baby Duckling',
      rescueIcon: 'duckling',
    },
  },
  {
    id: 'willow-squirrel',
    name: 'Willow',
    species: 'Climbing Squirrel',
    sheetUrl: '/assets/woodland-trail/willow-squirrel-walk.jpg',
    walkSheetUrl: '/assets/woodland-trail/willow-squirrel-walk.jpg',
    nativeFacing: 1,
    usesWalkAsExpressions: true,
    climberSpecialty: true,
    accentHex: '#E07A3C',
    ability: 'double_jump',
    abilityLabel: 'Double Leap',
    moveSpeed: 290,
    jumpSpeed: 585,
    gravity: 1290,
    flutterFallSpeed: 180,
    dashSpeed: 560,
    collectibleTheme: {
      hudLabel: 'Acorns',
      primaryName: 'Oak Acorn',
      primaryIcon: 'acorn',
      treatName: 'Pinecone',
      treatIcon: 'pinecone',
      rescueName: 'Orchard Apple',
      rescueIcon: 'apple',
    },
  },
  {
    id: 'koko-monkey',
    name: 'Koko',
    species: 'Canopy Monkey',
    sheetUrl: '/assets/woodland-trail/koko-monkey-expressions.jpg',
    walkSheetUrl: '/assets/woodland-trail/koko-monkey-walk.jpg',
    nativeFacing: 1,
    climberSpecialty: true,
    accentHex: '#14B8A6',
    ability: 'double_jump',
    abilityLabel: 'Vine Jump',
    moveSpeed: 296,
    jumpSpeed: 610,
    gravity: 1280,
    flutterFallSpeed: 175,
    dashSpeed: 590,
    collectibleTheme: {
      hudLabel: 'Bananas',
      primaryName: 'Golden Banana',
      primaryIcon: 'banana',
      treatName: 'Pinecone',
      treatIcon: 'pinecone',
      rescueName: 'Wild Berry',
      rescueIcon: 'berry',
    },
  },
  {
    id: 'mochi-panda',
    name: 'Mochi',
    species: 'Red Panda',
    sheetUrl: '/assets/woodland-trail/mochi-panda-expressions.jpg',
    walkSheetUrl: '/assets/woodland-trail/mochi-panda-walk.jpg',
    nativeFacing: 1,
    climberSpecialty: true,
    accentHex: '#D95D39',
    ability: 'double_jump',
    abilityLabel: 'Cloud Hop',
    moveSpeed: 278,
    jumpSpeed: 595,
    gravity: 1290,
    flutterFallSpeed: 170,
    dashSpeed: 565,
    collectibleTheme: {
      hudLabel: 'Bamboo',
      primaryName: 'Bamboo Shoot',
      primaryIcon: 'bamboo',
      treatName: 'Orchard Apple',
      treatIcon: 'apple',
      rescueName: 'Firefly Jar',
      rescueIcon: 'firefly_jar',
    },
  },
];

export const WOODLAND_TRAIL_ENEMY_ASSETS = {
  river_climber: { url: '/assets/woodland-trail/enemy-river-crab.jpg', nativeFacing: 1 as const, label: 'Snappy River Crab' },
  path_patroller: { url: '/assets/woodland-trail/enemy-bramble-beetle.jpg', nativeFacing: -1 as const, label: 'Bramble Beetle' },
  water_leaper: { url: '/assets/woodland-trail/enemy-splash-frog.jpg', nativeFacing: 1 as const, label: 'Splash River Frog' },
  canopy_swooper: { url: '/assets/woodland-trail/enemy-dusk-bat.jpg', nativeFacing: 1 as const, label: 'Dusk Bat' },
} as const;

export const WOODLAND_GOAL_FRIENDS: readonly WoodlandGoalFriend[] = [
  { id: 'chicks-nest', name: 'Chicks Nest', imageUrl: getCritterById('chicks-nest').sheetUrl, isSheet4: true, idleFrame: 2, cheerFrame: 3, nativeFacing: 1 },
  { id: 'bramble-owl', name: 'Bramble', imageUrl: getCritterById('bramble-owl').sheetUrl, isSheet4: true, idleFrame: 2, cheerFrame: 3, nativeFacing: 1 },
  { id: 'pip-fox', name: 'Pip', imageUrl: getCritterById('pip-fox').sheetUrl, isSheet4: true, idleFrame: 2, cheerFrame: 3, nativeFacing: 1 },
  { id: 'clover-bunny', name: 'Clover', imageUrl: getCritterById('clover-bunny').sheetUrl, isSheet4: true, idleFrame: 2, cheerFrame: 3, nativeFacing: 1 },
  { id: 'barnaby-hedgehog', name: 'Barnaby', imageUrl: getCritterById('barnaby-hedgehog').sheetUrl, isSheet4: true, idleFrame: 2, cheerFrame: 3, nativeFacing: 1 },
  { id: 'baby-fawn', name: 'Baby Fawn', imageUrl: '/assets/woodland-trail/friend-baby-fawn.jpg', isSheet4: false, idleFrame: 0, cheerFrame: 0, nativeFacing: -1 },
  { id: 'duckling-raft', name: 'Ducklings', imageUrl: '/assets/woodland-trail/friend-ducklings.jpg', isSheet4: false, idleFrame: 0, cheerFrame: 0, nativeFacing: 1 },
];

export function getWoodlandHeroById(id: string): SideScrollerHeroProfile {
  return WOODLAND_TRAIL_HEROES.find((h) => h.id === id) ?? WOODLAND_TRAIL_HEROES[0]!;
}

export function getWoodlandCritterById(id: string): CritterProfile {
  return getCritterById(id);
}

export function getWoodlandGoalFriendById(id: string): WoodlandGoalFriend {
  return WOODLAND_GOAL_FRIENDS.find((f) => f.id === id) ?? WOODLAND_GOAL_FRIENDS[0]!;
}

export function getWoodlandWorldById(id: string): CritterlinkWorldBiome {
  return WOODLAND_TRAIL_WORLDS.find((w) => w.id === id) ?? WOODLAND_TRAIL_WORLDS[0]!;
}

export function getWoodlandChapterById(chapter: number): WoodlandTrailChapter {
  return WOODLAND_TRAIL_CHAPTERS.find((c) => c.id === chapter) ?? WOODLAND_TRAIL_CHAPTERS[0]!;
}

// ---------------------------------------------------------------------------
// Deterministic Platforms & Enemies (Zero Runtime Solvers)
// ---------------------------------------------------------------------------

export function getPlatformBoundsAtTime(
  p: SideScrollerPlatform,
  time: number,
): { x: number; y: number; w: number; h: number } {
  const amp = p.moveRange ?? 0;
  if ((p.kind === 'moving' || p.kind === 'ferry') && amp > 0) {
    const offset = Math.sin(time * (p.moveSpeed ?? 1.0) + (p.movePhase ?? 0)) * amp;
    if (p.moveAxis === 'y') return { x: p.x, y: p.y + offset, w: p.w, h: p.h };
    return { x: p.x + offset, y: p.y, w: p.w, h: p.h };
  }
  return { x: p.x, y: p.y, w: p.w, h: p.h };
}

/**
 * Pure deterministic enemy pose evaluator.
 * Supports:
 * - `river_climber`: submerged -> telegraph bubbles -> climbing bank -> patrolling path -> descending back into river
 * - `path_patroller`: steady patrol with brief turn pauses
 * - `water_leaper`: submerged -> ripple telegraph -> parabolic splash jump -> submerged
 * - `canopy_swooper`: figure-8 / sine flight across wide rivers and vertical shafts
 */
export function getEnemyPoseAtTime(enemy: SideScrollerEnemy, time: number): SideScrollerEnemyPose {
  const phaseOffset = enemy.phase ?? 0;

  if (enemy.kind === 'river_climber') {
    const cycle = Math.max(4, enemy.cycleSec ?? 9.2);
    const u = (((time + phaseOffset) % cycle) + cycle) % cycle / cycle;
    const waterY = enemy.waterY ?? enemy.y + 90;
    const bankX = enemy.bankX ?? enemy.x;
    const pathY = (enemy.pathY ?? enemy.y) - enemy.h;
    const pathEndX = enemy.pathEndX ?? bankX + 240;
    const dirSign: 1 | -1 = pathEndX >= bankX ? 1 : -1;

    if (u < 0.22) {
      const telegraph = u >= 0.12;
      return {
        x: bankX - enemy.w * 0.5,
        y: waterY + 26,
        w: enemy.w,
        h: enemy.h,
        facing: dirSign,
        state: telegraph ? 'telegraph' : 'submerged',
        active: false,
        animPhase: time * 4,
        tiltRad: 0,
      };
    }
    if (u < 0.36) {
      const t = (u - 0.22) / 0.14;
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const y = waterY - enemy.h * 0.4 + (pathY - (waterY - enemy.h * 0.4)) * ease;
      return {
        x: bankX - enemy.w * 0.5,
        y,
        w: enemy.w,
        h: enemy.h,
        facing: dirSign,
        state: 'climbing',
        active: true,
        animPhase: time * 10,
        tiltRad: dirSign * -0.45,
      };
    }
    if (u < 0.74) {
      const t = (u - 0.36) / 0.38;
      const tri = t < 0.5 ? t * 2 : (1 - t) * 2;
      const facing: 1 | -1 = t < 0.5 ? dirSign : (dirSign === 1 ? -1 : 1);
      const x = bankX + (pathEndX - bankX) * tri - enemy.w * 0.5;
      return {
        x,
        y: pathY,
        w: enemy.w,
        h: enemy.h,
        facing,
        state: 'patrol',
        active: true,
        animPhase: time * 9,
        tiltRad: Math.sin(time * 12) * 0.06,
      };
    }
    if (u < 0.88) {
      const t = (u - 0.74) / 0.14;
      const y = pathY + (waterY + 12 - pathY) * t;
      return {
        x: bankX - enemy.w * 0.5,
        y,
        w: enemy.w,
        h: enemy.h,
        facing: dirSign === 1 ? -1 : 1,
        state: 'descending',
        active: true,
        animPhase: time * 10,
        tiltRad: dirSign * 0.45,
      };
    }
    return {
      x: bankX - enemy.w * 0.5,
      y: waterY + 26,
      w: enemy.w,
      h: enemy.h,
      facing: dirSign,
      state: 'submerged',
      active: false,
      animPhase: time * 3,
      tiltRad: 0,
    };
  }

  if (enemy.kind === 'water_leaper') {
    const cycle = Math.max(2.6, enemy.cycleSec ?? 3.8);
    const u = (((time + phaseOffset) % cycle) + cycle) % cycle / cycle;
    const waterY = enemy.waterY ?? enemy.y + 40;
    const leapH = enemy.leapHeight ?? 155;
    if (u < 0.42) {
      return {
        x: enemy.x,
        y: waterY + 18,
        w: enemy.w,
        h: enemy.h,
        facing: 1,
        state: u >= 0.26 ? 'telegraph' : 'submerged',
        active: false,
        animPhase: time * 5,
        tiltRad: 0,
      };
    }
    if (u < 0.84) {
      const t = (u - 0.42) / 0.42;
      const arc = Math.sin(t * Math.PI);
      const y = waterY - enemy.h * 0.6 - arc * leapH;
      return {
        x: enemy.x,
        y,
        w: enemy.w,
        h: enemy.h,
        facing: 1,
        state: 'leaping',
        active: true,
        animPhase: t,
        tiltRad: (t - 0.5) * 0.35,
      };
    }
    return {
      x: enemy.x,
      y: waterY + 18,
      w: enemy.w,
      h: enemy.h,
      facing: 1,
      state: 'submerged',
      active: false,
      animPhase: time * 3,
      tiltRad: 0,
    };
  }

  if (enemy.kind === 'canopy_swooper') {
    const spd = enemy.speed ?? 1.2;
    const ax = enemy.amplitudeX ?? 110;
    const ay = enemy.amplitudeY ?? 36;
    const theta = time * spd + phaseOffset;
    const x = enemy.x + Math.sin(theta) * ax;
    const y = enemy.y + Math.sin(theta * 2) * ay;
    const vx = Math.cos(theta) * ax * spd;
    return {
      x,
      y,
      w: enemy.w,
      h: enemy.h,
      facing: vx >= 0 ? 1 : -1,
      state: 'swooping',
      active: true,
      animPhase: time * 11,
      tiltRad: Math.sin(theta * 2) * 0.14,
    };
  }

  // Default: `path_patroller` (Bramble Beetle)
  const minX = enemy.patrolMinX ?? enemy.x - 90;
  const maxX = enemy.patrolMaxX ?? enemy.x + 90;
  const span = Math.max(10, maxX - minX);
  const spd = Math.max(20, enemy.speed ?? 68);
  const period = (span * 2) / spd;
  const raw = (((time + phaseOffset) % period) + period) % period;
  const goingRight = raw < period * 0.5;
  const localT = goingRight ? raw / (period * 0.5) : (raw - period * 0.5) / (period * 0.5);
  // Subtle turn pause easing near edges
  const eased = Math.max(0, Math.min(1, (localT - 0.04) / 0.92));
  const x = goingRight ? minX + span * eased : maxX - span * eased;
  return {
    x,
    y: enemy.y,
    w: enemy.w,
    h: enemy.h,
    facing: goingRight ? 1 : -1,
    state: 'patrol',
    active: true,
    animPhase: time * 8,
    tiltRad: Math.sin(time * 10) * 0.05,
  };
}

// ---------------------------------------------------------------------------
// Physics & State Machine
// ---------------------------------------------------------------------------

export function createInitialSideScrollerState(
  stage: SideScrollerStageSpec,
  heroId?: string,
  difficultyMode: SideScrollerDifficultyMode = 'cozy',
): SideScrollerRuntimeState {
  const safeHeroId = heroId ? getWoodlandHeroById(heroId).id : getWoodlandHeroById(stage.defaultHeroId).id;
  const maxHearts = difficultyMode === 'classic' ? 1 : 3;
  return {
    heroId: safeHeroId,
    difficultyMode,
    time: 0,
    x: stage.spawn.x,
    y: stage.spawn.y,
    vx: 0,
    vy: 0,
    w: 38,
    h: 48,
    facing: 1,
    grounded: false,
    ridingPlatformId: null,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    fluttering: false,
    doubleJumpUsed: false,
    hearts: maxHearts,
    maxHearts,
    invulnTimer: 0,
    gesture: 'none',
    gestureTimer: 0,
    nearbyEnemyAlert: false,
    squash: 1,
    walkPhase: 0,
    respawnPoint: { x: stage.spawn.x, y: stage.spawn.y },
    activeCheckpoints: [],
    collectedIds: [],
    crumbleTimers: {},
    boardedFerries: [],
    score: 0,
    deaths: 0,
    won: false,
    lastBeatId: null,
  };
}

function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

/**
 * Pure fixed-timestep 2D platformer physics step (horizontal, vertical & mixed).
 */
export function stepSideScrollerPhysics(
  state: SideScrollerRuntimeState,
  stage: SideScrollerStageSpec,
  input: SideScrollerPhysicsInput,
  rawDt: number,
): SideScrollerEvent[] {
  const events: SideScrollerEvent[] = [];
  if (state.won) return events;

  const dt = Math.max(0.001, Math.min(0.05, rawDt));
  const hero = getWoodlandHeroById(state.heroId);
  const prevTime = state.time;
  state.time += dt;

  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.gestureTimer > 0) {
    state.gestureTimer = Math.max(0, state.gestureTimer - dt);
    if (state.gestureTimer <= 0 && !state.won) state.gesture = 'none';
  }

  // 1. Update crumble stone timers
  for (const p of stage.platforms) {
    if (p.kind !== 'crumble') continue;
    const c = state.crumbleTimers[p.id];
    if (!c) continue;
    c.timer -= dt;
    if (c.state === 'shaking' && c.timer <= 0) {
      c.state = 'gone';
      c.timer = 2.6;
      if (state.ridingPlatformId === p.id) {
        state.ridingPlatformId = null;
        state.grounded = false;
      }
    } else if (c.state === 'gone' && c.timer <= 0) {
      c.state = 'solid';
      c.timer = 0;
    }
  }

  // 2. Carry hero horizontally/vertically if standing on a moving platform or ferry boat
  if (state.ridingPlatformId) {
    const plat = stage.platforms.find((p) => p.id === state.ridingPlatformId);
    if (plat && (plat.kind === 'moving' || plat.kind === 'ferry')) {
      const before = getPlatformBoundsAtTime(plat, prevTime);
      const after = getPlatformBoundsAtTime(plat, state.time);
      state.x += after.x - before.x;
      state.y += after.y - before.y;
    }
  }

  // 3. Timers & ability cooldowns
  state.coyoteTimer = state.grounded ? 0.11 : Math.max(0, state.coyoteTimer - dt);
  state.jumpBufferTimer = input.jumpJustPressed ? 0.12 : Math.max(0, state.jumpBufferTimer - dt);
  state.dashCooldown = Math.max(0, state.dashCooldown - dt);
  if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - dt);

  // 4. Horizontal acceleration / Dash ability
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (moveDir !== 0) state.facing = moveDir > 0 ? 1 : -1;

  if (input.abilityJustPressed && hero.ability === 'dash' && state.dashCooldown <= 0) {
    state.dashTimer = 0.22;
    state.dashCooldown = 1.0;
    state.vx = state.facing * hero.dashSpeed;
    state.vy = Math.min(state.vy, 0);
    state.squash = 0.84;
  } else if (state.dashTimer <= 0) {
    const targetVx = moveDir * hero.moveSpeed;
    const accel = state.grounded ? 2350 : 1500;
    if (state.vx < targetVx) state.vx = Math.min(targetVx, state.vx + accel * dt);
    else if (state.vx > targetVx) state.vx = Math.max(targetVx, state.vx - accel * dt);
  }

  // 5. Jump (with coyote time + jump buffer) & Double Jump (climbing heroes!) & Flutter Glide
  let jumpedThisTick = false;
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = -hero.jumpSpeed;
    state.grounded = false;
    state.ridingPlatformId = null;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.doubleJumpUsed = false;
    state.squash = 1.18;
    jumpedThisTick = true;
  } else if (
    !jumpedThisTick &&
    !state.grounded &&
    hero.ability === 'double_jump' &&
    !state.doubleJumpUsed &&
    (input.jumpJustPressed || input.abilityJustPressed)
  ) {
    state.vy = -hero.jumpSpeed * 0.94;
    state.doubleJumpUsed = true;
    state.jumpBufferTimer = 0;
    state.squash = 1.2;
    events.push({ type: 'double_jump', x: state.x + state.w * 0.5, y: state.y + state.h });
  }

  if (!input.jumpHeld && state.vy < -hero.jumpSpeed * 0.45) {
    state.vy *= 0.86;
  }

  const canFlutter =
    !state.grounded &&
    hero.ability === 'flutter' &&
    input.jumpHeld &&
    state.vy > 0 &&
    state.dashTimer <= 0;
  state.fluttering = canFlutter;

  if (state.dashTimer > 0) {
    state.vy = 0;
  } else {
    state.vy += hero.gravity * dt;
    const maxFall = canFlutter ? hero.flutterFallSpeed : 920;
    if (state.vy > maxFall) state.vy = maxFall;
  }

  // 6. Integrate X with solid cliff side-wall blocking (+6px toe-step forgiveness)
  const nextX = Math.max(12, Math.min(stage.worldWidth - state.w - 12, state.x + state.vx * dt));
  state.x = nextX;
  for (const p of stage.platforms) {
    if (p.kind !== 'ground' || p.oneWay) continue;
    const b = getPlatformBoundsAtTime(p, state.time);
    // Ignore when feet are nearly level with top surface (toe forgiveness)
    if (state.y + state.h <= b.y + 8) continue;
    if (aabbOverlap(state.x, state.y + 4, state.w, state.h - 8, b.x, b.y, b.w, b.h)) {
      if (state.vx > 0) {
        state.x = b.x - state.w;
        state.vx = 0;
      } else if (state.vx < 0) {
        state.x = b.x + b.w;
        state.vx = 0;
      }
    }
  }

  // 7. Integrate Y & resolve platform collisions
  const prevBottom = state.y + state.h;
  const wasGrounded = state.grounded;
  state.y += state.vy * dt;
  state.grounded = false;
  state.ridingPlatformId = null;

  for (const p of stage.platforms) {
    if (p.kind === 'crumble' && state.crumbleTimers[p.id]?.state === 'gone') continue;
    const b = getPlatformBoundsAtTime(p, state.time);
    const curBottom = state.y + state.h;
    const horizOverlap = state.x + state.w > b.x + 3 && state.x < b.x + b.w - 3;
    if (!horizOverlap) continue;

    // Landing on top surface
    if (state.vy >= 0 && prevBottom <= b.y + 18 && curBottom >= b.y) {
      state.y = b.y - state.h;
      state.doubleJumpUsed = false;

      if (p.kind === 'spring') {
        const boost = p.springBoost ?? 1.48;
        state.vy = -hero.jumpSpeed * boost;
        state.grounded = false;
        state.squash = 1.28;
        state.gesture = 'cheer';
        state.gestureTimer = 0.42;
        events.push({ type: 'spring', id: p.id, x: state.x + state.w * 0.5, y: b.y });
      } else {
        state.vy = 0;
        state.grounded = true;
        state.ridingPlatformId = p.id;
        if (!wasGrounded) state.squash = 0.84;

        if (p.kind === 'ferry' && !state.boardedFerries.includes(p.id)) {
          state.boardedFerries.push(p.id);
          events.push({ type: 'ferry_board', id: p.id, x: state.x + state.w * 0.5, y: b.y });
        }
        if (p.kind === 'crumble' && (!state.crumbleTimers[p.id] || state.crumbleTimers[p.id]?.state === 'solid')) {
          state.crumbleTimers[p.id] = { state: 'shaking', timer: 0.65 };
        }
      }
      continue;
    }

    // Solid head bonk only for thick non-one-way ground cliffs
    if (!p.oneWay && p.kind === 'ground' && aabbOverlap(state.x, state.y, state.w, state.h, b.x, b.y, b.w, b.h)) {
      if (state.vy < 0 && state.y > b.y) {
        state.y = b.y + b.h;
        state.vy = 0;
      }
    }
  }

  // Smooth squash recovery & walk cycle phase
  state.squash += (1 - state.squash) * Math.min(1, dt * 14);
  if (state.grounded && Math.abs(state.vx) > 20) {
    state.walkPhase += Math.abs(state.vx) * dt * 0.048;
  }

  // 8. Collectibles
  for (const col of stage.collectibles) {
    if (state.collectedIds.includes(col.id)) continue;
    if (aabbOverlap(state.x - 4, state.y - 4, state.w + 8, state.h + 8, col.x - 19, col.y - 19, 38, 38)) {
      state.collectedIds.push(col.id);
      state.score += col.points;
      state.gesture = 'happy';
      state.gestureTimer = 0.42;
      events.push({ type: 'collect', id: col.id, x: col.x, y: col.y, points: col.points });
    }
  }

  // 9. Lantern Checkpoints
  for (const cp of stage.checkpoints) {
    if (state.activeCheckpoints.includes(cp.id)) continue;
    if (aabbOverlap(state.x, state.y, state.w, state.h, cp.x - 26, cp.y - 58, 52, 66)) {
      state.activeCheckpoints.push(cp.id);
      state.respawnPoint = { x: cp.x - state.w * 0.5, y: cp.y - state.h - 4 };
      state.hearts = state.maxHearts;
      state.gesture = 'cheer';
      state.gestureTimer = 0.55;
      events.push({ type: 'checkpoint', id: cp.id, x: cp.x, y: cp.y });
    }
  }

  // 10. Water / Fall-Out Hazards (always splash respawn)
  let fellInWater = state.y > stage.worldHeight + 120;
  if (!fellInWater) {
    for (const hz of stage.hazards) {
      if (hz.kind !== 'water') continue;
      if (aabbOverlap(state.x + 5, state.y + 6, state.w - 10, state.h - 8, hz.x, hz.y, hz.w, hz.h)) {
        fellInWater = true;
        break;
      }
    }
  }
  if (fellInWater) {
    state.deaths += 1;
    state.hearts = state.maxHearts;
    state.invulnTimer = 1.0;
    state.x = state.respawnPoint.x;
    state.y = state.respawnPoint.y;
    state.vx = 0;
    state.vy = 0;
    state.grounded = false;
    state.ridingPlatformId = null;
    state.dashTimer = 0;
    state.doubleJumpUsed = false;
    state.gesture = 'startled';
    state.gestureTimer = 0.6;
    events.push({ type: 'respawn', x: state.x + state.w * 0.5, y: state.y + state.h * 0.5 });
    return events;
  }

  // 11. Active Enemy Proximity Alert & Contact (Thorns + Enemies)
  let alertNow = false;
  let hurtBy: { id?: string; x: number; y: number } | null = null;
  for (const enemy of stage.enemies) {
    const pose = getEnemyPoseAtTime(enemy, state.time);
    if (!pose.active) {
      if (pose.state === 'telegraph') {
        const dx = Math.abs(state.x + state.w * 0.5 - (pose.x + pose.w * 0.5));
        const dy = Math.abs(state.y + state.h * 0.5 - (pose.y + pose.h * 0.5));
        if (dx < 210 && dy < 140) alertNow = true;
      }
      continue;
    }
    const dx = Math.abs(state.x + state.w * 0.5 - (pose.x + pose.w * 0.5));
    const dy = Math.abs(state.y + state.h * 0.5 - (pose.y + pose.h * 0.5));
    if (dx < 175 && dy < 95) alertNow = true;

    if (
      state.invulnTimer <= 0 &&
      aabbOverlap(state.x + 6, state.y + 6, state.w - 12, state.h - 10, pose.x + 6, pose.y + 6, pose.w - 12, pose.h - 10)
    ) {
      hurtBy = { id: enemy.id, x: pose.x + pose.w * 0.5, y: pose.y + pose.h * 0.5 };
    }
  }
  if (!hurtBy && state.invulnTimer <= 0) {
    for (const hz of stage.hazards) {
      if (hz.kind !== 'thorns') continue;
      if (aabbOverlap(state.x + 6, state.y + 6, state.w - 12, state.h - 8, hz.x + 5, hz.y + 6, hz.w - 10, hz.h - 6)) {
        hurtBy = { id: hz.id, x: hz.x + hz.w * 0.5, y: hz.y };
        break;
      }
    }
  }

  if (alertNow && !state.nearbyEnemyAlert) {
    events.push({ type: 'enemy_alert', x: state.x + state.w * 0.5, y: state.y });
  }
  state.nearbyEnemyAlert = alertNow;

  if (hurtBy) {
    if (state.difficultyMode === 'cozy' && state.hearts > 1) {
      state.hearts -= 1;
      state.invulnTimer = 1.45;
      const knockDir = state.x + state.w * 0.5 >= hurtBy.x ? 1 : -1;
      state.vx = knockDir * 220;
      state.vy = -330;
      state.grounded = false;
      state.ridingPlatformId = null;
      state.gesture = 'startled';
      state.gestureTimer = 0.6;
      events.push({ type: 'damage', id: hurtBy.id, x: state.x + state.w * 0.5, y: state.y + state.h * 0.5 });
    } else {
      state.deaths += 1;
      state.hearts = state.maxHearts;
      state.invulnTimer = 1.1;
      state.x = state.respawnPoint.x;
      state.y = state.respawnPoint.y;
      state.vx = 0;
      state.vy = 0;
      state.grounded = false;
      state.ridingPlatformId = null;
      state.dashTimer = 0;
      state.doubleJumpUsed = false;
      state.gesture = 'startled';
      state.gestureTimer = 0.6;
      events.push({ type: 'respawn', id: hurtBy.id, x: state.x + state.w * 0.5, y: state.y + state.h * 0.5 });
      return events;
    }
  }

  // 12. Goal Reunion check
  if (aabbOverlap(state.x, state.y, state.w, state.h, stage.goal.x, stage.goal.y, stage.goal.w, stage.goal.h)) {
    state.won = true;
    state.gesture = 'cheer';
    state.gestureTimer = 99;
    state.score += computeWoodlandTrailBonus(state.time, stage.parTimeSec, state.deaths, state.difficultyMode);
    events.push({ type: 'goal_reached', x: stage.goal.x + stage.goal.w * 0.5, y: stage.goal.y });
  }

  return events;
}

export function computeWoodlandTrailBonus(
  timeSec: number,
  parTimeSec: number,
  deaths: number,
  difficultyMode: SideScrollerDifficultyMode = 'cozy',
): number {
  const speedBonus = Math.max(0, Math.round((parTimeSec * 1.6 - timeSec) * 12));
  const cleanBonus = Math.max(0, 300 - deaths * 75);
  const raw = 500 + speedBonus + cleanBonus;
  return difficultyMode === 'classic' ? Math.round(raw * 1.25) : raw;
}

export function computeWoodlandTrailScore(
  collectedPoints: number,
  timeSec: number,
  parTimeSec: number,
  deaths: number,
  difficultyMode: SideScrollerDifficultyMode = 'cozy',
): number {
  return Math.max(100, collectedPoints + computeWoodlandTrailBonus(timeSec, parTimeSec, deaths, difficultyMode));
}

// ---------------------------------------------------------------------------
// Author/Seed-Time Reachability Verifier (Zero Runtime Solver)
// ---------------------------------------------------------------------------

export function verifySideScrollerStage(stage: unknown): SideScrollerVerification {
  const errors: string[] = [];
  const emptyFail = (msg: string): SideScrollerVerification => ({
    valid: false,
    errors: [...errors, msg],
    collectibleCount: 0,
    platformCount: 0,
    enemyCount: 0,
    thornCount: 0,
    maxGapPx: 0,
    maxStepRisePx: 0,
    reachableGoal: false,
    reachablePlatformCount: 0,
  });

  if (!stage || typeof stage !== 'object') {
    return emptyFail('Stage payload must be an object');
  }
  const s = stage as Partial<SideScrollerStageSpec>;
  if (!s.title || typeof s.title !== 'string') errors.push('Stage title is required');
  if (!Array.isArray(s.platforms) || s.platforms.length < 2) {
    return emptyFail('Stage needs at least 2 platforms');
  }
  if (!s.spawn || !s.goal) return emptyFail('spawn and goal are required');
  if (!s.parTimeSec || s.parTimeSec <= 0) errors.push('parTimeSec must be > 0');
  if ((s.worldWidth ?? 0) < 600) errors.push('worldWidth must be >= 600');
  if ((s.worldHeight ?? 0) < 500) errors.push('worldHeight must be >= 500');
  if (s.goal.y < 80) errors.push(`goal.y (${Math.round(s.goal.y)}) is too close to top of world (< 80px)`);
  if (s.spawn.y < 40) errors.push(`spawn.y (${Math.round(s.spawn.y)}) is too close to top of world (< 40px)`);

  // Conservative baseline hero kinematics (guarantees ALL 8 heroes can clear every stage even without double-jump!)
  const BASE_JUMP_V = 555;
  const BASE_GRAVITY = 1320;
  const BASE_VX = 255;
  const HERO_W = 38;

  const nonSprings = s.platforms.filter((p) => p.kind !== 'spring');
  const springs = s.platforms.filter((p) => p.kind === 'spring');

  const sweepX = (p: SideScrollerPlatform) =>
    (p.kind === 'moving' || p.kind === 'ferry') && p.moveAxis !== 'y' ? (p.moveRange ?? 0) : 0;
  const sweepY = (p: SideScrollerPlatform) =>
    (p.kind === 'moving' || p.kind === 'ferry') && p.moveAxis === 'y' ? (p.moveRange ?? 0) : 0;

  const findSupport = (x: number, y: number, w: number, h: number): SideScrollerPlatform | undefined => {
    const cx = x + w * 0.5;
    const bottom = y + h;
    let best: SideScrollerPlatform | undefined;
    let bestDist = Infinity;
    for (const p of nonSprings) {
      const left = p.x - sweepX(p) - 16;
      const right = p.x + p.w + sweepX(p) + 16;
      if (cx < left || cx > right) continue;
      const d = p.y - bottom;
      if (d >= -28 && d <= 140 && Math.abs(d) < bestDist) {
        bestDist = Math.abs(d);
        best = p;
      }
    }
    return best;
  };

  const spawnPlat = findSupport(s.spawn.x, s.spawn.y, HERO_W, 48);
  const goalPlat = findSupport(s.goal.x, s.goal.y, s.goal.w, s.goal.h);
  if (!spawnPlat) errors.push('No supporting platform found directly beneath spawn');
  if (!goalPlat) errors.push('No supporting platform found directly beneath goal');

  // Build directed kinematic jump graph A -> B
  const adj = new Map<string, string[]>();
  let maxGapPx = 0;
  let maxStepRisePx = 0;

  for (const a of nonSprings) {
    const edges: string[] = [];
    const hasSpringOnA = springs.some(
      (sp) =>
        sp.x + sp.w > a.x - 4 &&
        sp.x < a.x + a.w + 4 &&
        Math.abs(sp.y + sp.h - a.y) <= 30,
    );
    const jumpV = hasSpringOnA ? BASE_JUMP_V * 1.44 : BASE_JUMP_V;
    const maxSafeRise = ((jumpV * jumpV) / (2 * BASE_GRAVITY)) * 0.9;
    const aTopY = a.y - sweepY(a);
    const aLeft = a.x - sweepX(a);
    const aRight = a.x + a.w + sweepX(a);

    for (const b of nonSprings) {
      if (a.id === b.id) continue;
      const bTopY = b.y + sweepY(b) * 0.25;
      const dy = aTopY - bTopY; // positive = jumping UP to b
      if (dy > maxSafeRise) continue;

      // Reject jumping straight up through a solid non-oneWay ceiling wider than platform A
      if (dy > 0 && !b.oneWay && b.kind === 'ground' && aLeft >= b.x - 4 && aRight <= b.x + b.w + 4) {
        continue;
      }

      const bLeft = b.x - sweepX(b);
      const bRight = b.x + b.w + sweepX(b);
      const gapX = Math.max(0, bLeft - aRight, aLeft - bRight);

      // Compute exact conservative airtime at landing elevation bTopY
      const disc = Math.max(0, jumpV * jumpV - 2 * BASE_GRAVITY * Math.max(0, dy));
      let tLand = (jumpV + Math.sqrt(disc)) / BASE_GRAVITY;
      if (dy < 0) {
        tLand += Math.min(0.8, Math.sqrt((2 * Math.abs(dy)) / BASE_GRAVITY));
      }
      const maxReachX = BASE_VX * tLand * 0.8 + HERO_W * 0.4;
      if (gapX <= maxReachX) {
        edges.push(b.id);
        if (gapX > maxGapPx) maxGapPx = gapX;
        if (dy > maxStepRisePx) maxStepRisePx = dy;
      }
    }
    adj.set(a.id, edges);
  }

  // BFS reachability from spawnPlat
  const visited = new Set<string>();
  if (spawnPlat) {
    const queue: string[] = [spawnPlat.id];
    visited.add(spawnPlat.id);
    while (queue.length > 0) {
      const id = queue.shift()!;
      for (const nextId of adj.get(id) ?? []) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }
  }

  const reachableGoal = Boolean(goalPlat && visited.has(goalPlat.id));
  if (spawnPlat && goalPlat && !reachableGoal) {
    errors.push(`Goal platform ${goalPlat.id} is NOT reachable from spawn platform ${spawnPlat.id} (stage is unplayable)`);
  }

  for (const cp of s.checkpoints ?? []) {
    const cpPlat = findSupport(cp.x - 16, cp.y - 48, 32, 48);
    if (cpPlat && !visited.has(cpPlat.id)) {
      errors.push(`Checkpoint ${cp.id} on ${cpPlat.id} is unreachable from spawn`);
    }
  }

  const enemies = Array.isArray(s.enemies) ? s.enemies : [];
  for (const e of enemies) {
    if (!e.id || e.w <= 0 || e.h <= 0) errors.push(`Invalid enemy ${e.id ?? 'unknown'}`);
    if ((e.kind === 'river_climber' || e.kind === 'water_leaper') && (e.cycleSec ?? 4) <= 0) {
      errors.push(`Enemy ${e.id} cycleSec must be > 0`);
    }
  }

  const thornCount = Array.isArray(s.hazards) ? s.hazards.filter((h) => h.kind === 'thorns').length : 0;

  return {
    valid: errors.length === 0,
    errors,
    collectibleCount: Array.isArray(s.collectibles) ? s.collectibles.length : 0,
    platformCount: s.platforms.length,
    enemyCount: enemies.length,
    thornCount,
    maxGapPx,
    maxStepRisePx,
    reachableGoal,
    reachablePlatformCount: visited.size,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Verified Generator (Long Meadows, Wide Ferries, Vertical Climbs)
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GenerateWoodlandTrailOptions {
  id: number;
  slug?: string;
  chapter?: 1 | 2 | 3 | 4;
  scrollAxis?: SideScrollerScrollAxis;
  timeOfDay?: SideScrollerTimeOfDay;
  title: string;
  storyIntro: string;
  biomeId: string;
  heroId?: string;
  goalCritterId?: string;
  segments?: number;
  includeFerry?: boolean;
  includeSprings?: boolean;
  includeMoving?: boolean;
  includeCrumble?: boolean;
  includeThorns?: boolean;
  includeEnemies?: boolean;
  wideRiver?: boolean;
  seed: number;
}

export function generateVerifiedWoodlandTrailStage(opts: GenerateWoodlandTrailOptions): SideScrollerStageSpec {
  const rng = mulberry32(opts.seed >>> 0);
  const biome = getWoodlandWorldById(opts.biomeId);
  const hero = getWoodlandHeroById(opts.heroId ?? 'hazel-hen');
  const goalFriend = getWoodlandGoalFriendById(opts.goalCritterId ?? 'chicks-nest');
  const chapter: 1 | 2 | 3 | 4 = opts.chapter ?? (opts.id <= 10 ? 1 : opts.id <= 20 ? 2 : opts.id <= 30 ? 3 : 4);
  const scrollAxis: SideScrollerScrollAxis = opts.scrollAxis ?? 'horizontal';
  const timeOfDay: SideScrollerTimeOfDay = opts.timeOfDay ?? getWoodlandChapterById(chapter).defaultTimeOfDay;
  const theme = hero.collectibleTheme;

  const platforms: SideScrollerPlatform[] = [];
  const hazards: SideScrollerHazard[] = [];
  const enemies: SideScrollerEnemy[] = [];
  const checkpoints: SideScrollerCheckpoint[] = [];
  const collectibles: SideScrollerCollectible[] = [];
  const storyBeats: SideScrollerStoryBeat[] = [];

  // -------------------------------------------------------------------------
  // VERTICAL CLIMB STAGE GENERATOR (Koko Monkey / Willow Squirrel / Mochi!)
  // Builds upward from y = 0, then shifts so summitY === 280 (zero clipping,
  // 100% pass-through oneWay climb tiers, guaranteed BFS reachability!)
  // -------------------------------------------------------------------------
  if (scrollAxis === 'vertical') {
    const worldWidth = 1040;
    const tiers = Math.max(11, Math.min(18, Math.round(opts.segments ?? 13)));
    let curY = 0;

    // Wide base meadow island
    const basePlat: SideScrollerPlatform = {
      id: 'p_v_base',
      kind: 'ground',
      x: 120,
      y: curY,
      w: 800,
      h: 220,
    };
    platforms.push(basePlat);
    storyBeats.push({
      id: 'beat_start',
      triggerX: 0,
      triggerY: curY,
      text: opts.storyIntro,
      durationSec: 4.0,
    });
    collectibles.push({
      id: 'c_v_start',
      kind: theme.primaryIcon,
      x: 520,
      y: curY - 46,
      points: 60,
    });

    const cp1Tier = Math.floor(tiers * 0.35);
    const cp2Tier = Math.floor(tiers * 0.68);
    let prevPlat: SideScrollerPlatform = basePlat;
    let prevHadSpring = false;
    let dir: -1 | 1 = -1;

    for (let i = 0; i < tiers; i++) {
      // Rise uses lower tier's spring state (never exceeding baseline single-jump peak!)
      const rise = prevHadSpring ? Math.round(142 + rng() * 24) : Math.round(80 + rng() * 18);
      curY -= rise;

      const isMoving = Boolean(opts.includeMoving && i > 0 && i % 5 === 3);
      const isCrumble = Boolean(opts.includeCrumble && !isMoving && i % 5 === 4);
      const pw = isMoving ? 175 : Math.round(230 + rng() * 110);

      // Compute horizontally reachable X overlapping or within <= 90px of previous tier!
      dir = i % 2 === 0 ? -1 : 1;
      const desiredShift = 155 + Math.round(rng() * 75);
      const rawX =
        dir < 0
          ? prevPlat.x + prevPlat.w * 0.4 - desiredShift - pw * 0.35
          : prevPlat.x + prevPlat.w * 0.6 + desiredShift - pw * 0.65;
      const maxGapAllowed = 86;
      const minReachX = prevPlat.x - pw - maxGapAllowed;
      const maxReachX = prevPlat.x + prevPlat.w + maxGapAllowed;
      const boundedX = Math.max(minReachX, Math.min(maxReachX, rawX));
      const clampedX = Math.max(85, Math.min(worldWidth - pw - 85, boundedX));

      // ALL climb tiers are pass-through oneWay so heroes never bonk heads underneath!
      const tierPlat: SideScrollerPlatform = {
        id: `p_v_${i}`,
        kind: isMoving ? 'moving' : isCrumble ? 'crumble' : i % 3 === 0 ? 'ground' : 'bridge',
        x: clampedX,
        y: curY,
        w: pw,
        h: i % 3 === 0 ? 48 : 28,
        oneWay: true,
        moveAxis: isMoving ? 'x' : undefined,
        moveRange: isMoving ? 70 : undefined,
        moveSpeed: isMoving ? 0.92 : undefined,
        movePhase: i * 1.3,
      };
      platforms.push(tierPlat);

      // Place optional spring ON THIS tier to launch up to tier i+1!
      const putSpringHere = Boolean(opts.includeSprings && i < tiers - 1 && i % 4 === 2 && !isMoving && !isCrumble);
      if (putSpringHere) {
        platforms.push({
          id: `p_v_spring_${i}`,
          kind: 'spring',
          x: clampedX + pw * 0.5 - 26,
          y: curY - 24,
          w: 52,
          h: 24,
          springBoost: 1.48,
        });
      }

      collectibles.push({
        id: `c_v_${i}`,
        kind: i % 4 === 3 ? theme.rescueIcon : i % 2 === 0 ? theme.primaryIcon : theme.treatIcon,
        x: clampedX + pw * 0.5,
        y: curY - (putSpringHere ? 108 : 44),
        points: i % 4 === 3 ? 150 : i % 2 === 0 ? 60 : 100,
      });

      if (i === cp1Tier || i === cp2Tier) {
        checkpoints.push({
          id: `cp_v_${i}`,
          x: clampedX + pw * 0.3,
          y: curY,
        });
      }

      if (opts.includeEnemies && i % 4 === 1 && pw >= 220 && !putSpringHere) {
        enemies.push({
          id: `en_v_beetle_${i}`,
          kind: 'path_patroller',
          x: clampedX + pw * 0.5 - 21,
          y: curY - 40,
          w: 42,
          h: 40,
          patrolMinX: clampedX + 20,
          patrolMaxX: clampedX + pw - 62,
          speed: 58 + chapter * 7,
          phase: i * 0.9,
        });
      }
      if (opts.includeEnemies && i % 5 === 3 && i >= 3) {
        enemies.push({
          id: `en_v_bat_${i}`,
          kind: 'canopy_swooper',
          x: worldWidth * 0.5 - 24,
          y: curY - 52,
          w: 48,
          h: 44,
          amplitudeX: 165,
          amplitudeY: 24,
          speed: 1.0 + chapter * 0.08,
          phase: i * 1.1,
        });
      }

      prevPlat = tierPlat;
      prevHadSpring = putSpringHere;
    }

    // Summit Goal Sanctuary — ALWAYS pass-through oneWay & guaranteed reachable from last tier!
    const summitRise = prevHadSpring ? 146 : 86;
    const summitY = curY - summitRise;
    const summitW = 460;
    const summitX = Math.max(90, Math.min(worldWidth - summitW - 90, Math.round(prevPlat.x + prevPlat.w * 0.5 - summitW * 0.5)));
    platforms.push({
      id: 'p_v_summit',
      kind: 'ground',
      x: summitX,
      y: summitY,
      w: summitW,
      h: 64,
      oneWay: true,
    });
    const goal = { x: summitX + summitW * 0.5 - 36, y: summitY - 76, w: 72, h: 72 };
    storyBeats.push({
      id: 'beat_summit',
      triggerX: 0,
      triggerY: summitY + 260,
      text: `${goalFriend.name} waits at the summit!`,
      durationSec: 3.0,
    });

    // Shift entire vertical world downward so summitY === 280 ALWAYS (generous sky headroom!)
    const offsetY = 280 - summitY;
    for (const p of platforms) p.y += offsetY;
    for (const e of enemies) e.y += offsetY;
    for (const cp of checkpoints) cp.y += offsetY;
    for (const col of collectibles) col.y += offsetY;
    for (const b of storyBeats) {
      if (b.triggerY !== undefined) b.triggerY += offsetY;
    }
    goal.y += offsetY;
    const baseY = basePlat.y;
    const worldHeight = baseY + 180;
    const waterLevelY = baseY + 96;
    hazards.push({
      id: 'hz_v_water',
      kind: 'water',
      x: -200,
      y: waterLevelY,
      w: worldWidth + 400,
      h: 160,
    });

    return {
      id: opts.id,
      slug: opts.slug ?? `woodland-trail-${opts.id}`,
      chapter,
      scrollAxis: 'vertical',
      timeOfDay,
      title: opts.title,
      storyIntro: opts.storyIntro,
      biomeId: biome.id,
      backdropUrl: biome.backdropUrl,
      defaultHeroId: hero.id,
      goalCritterId: goalFriend.id,
      worldWidth,
      worldHeight,
      waterLevelY,
      spawn: { x: 495, y: baseY - 56 },
      goal,
      parTimeSec: Math.max(26, Math.round(tiers * 3.8)),
      platforms,
      hazards,
      enemies,
      checkpoints,
      collectibles,
      storyBeats,
    };
  }

  // -------------------------------------------------------------------------
  // HORIZONTAL / MIXED STAGE GENERATOR (Long Meadows + Thorns + Wide Ferries)
  // -------------------------------------------------------------------------
  const worldHeight = 600;
  const waterLevelY = 520;
  const segments = Math.max(7, Math.min(13, Math.round(opts.segments ?? 9)));
  let cursorX = 0;
  let currentY = 424;

  // Generous starting meadow
  platforms.push({
    id: 'p_start',
    kind: 'ground',
    x: cursorX,
    y: currentY,
    w: 440,
    h: 240,
  });
  storyBeats.push({
    id: 'beat_start',
    triggerX: 60,
    text: opts.storyIntro,
    durationSec: 4.0,
  });
  collectibles.push(
    { id: 'c_start_1', kind: theme.primaryIcon, x: 220, y: currentY - 40, points: 60 },
    { id: 'c_start_2', kind: theme.primaryIcon, x: 310, y: currentY - 40, points: 60 },
  );
  cursorX += 440;

  const ferrySegIdx = opts.includeFerry ? Math.max(2, Math.floor(segments * 0.48)) : -1;
  const cp1Idx = Math.max(2, Math.floor(segments * 0.32));
  const cp2Idx = Math.max(cp1Idx + 2, Math.floor(segments * 0.68));
  let crabPlaced = false;

  for (let i = 0; i < segments; i++) {
    // WIDE RIVERBOAT FERRY CROSSING (with leaping frogs & dusk bats!)
    if (i === ferrySegIdx) {
      const riverW = opts.wideRiver ? 760 + Math.min(280, chapter * 65) : 580 + Math.min(180, chapter * 45);
      const ferryW = 148;
      const moveRange = Math.round((riverW - ferryW - 44) * 0.5);
      const ferrySpeed = Math.max(0.46, 0.58 - chapter * 0.02);

      hazards.push({
        id: `hz_river_${i}`,
        kind: 'water',
        x: cursorX,
        y: waterLevelY,
        w: riverW,
        h: 140,
      });
      platforms.push({
        id: `p_ferry_${i}`,
        kind: 'ferry',
        x: cursorX + Math.round((riverW - ferryW) * 0.5),
        y: waterLevelY - 20,
        w: ferryW,
        h: 26,
        moveAxis: 'x',
        moveRange,
        moveSpeed: ferrySpeed,
        movePhase: -Math.PI * 0.5,
        oneWay: true,
      });

      // Collectible trail guiding player across the wide river
      const colSteps = Math.max(4, Math.floor(riverW / 160));
      for (let c = 1; c <= colSteps; c++) {
        collectibles.push({
          id: `c_ferry_${i}_${c}`,
          kind: c === Math.ceil(colSteps * 0.5) ? theme.rescueIcon : theme.treatIcon,
          x: cursorX + (riverW * c) / (colSteps + 1),
          y: waterLevelY - (c % 2 === 0 ? 112 : 78),
          points: c === Math.ceil(colSteps * 0.5) ? 150 : 100,
        });
      }

      if (opts.includeEnemies) {
        const frogCount = opts.wideRiver ? 2 : 1;
        for (let f = 0; f < frogCount; f++) {
          const fx = cursorX + Math.round((riverW * (f + 1)) / (frogCount + 1)) - 22;
          enemies.push({
            id: `en_frog_${i}_${f}`,
            kind: 'water_leaper',
            x: fx,
            y: waterLevelY - 12,
            w: 44,
            h: 44,
            waterY: waterLevelY,
            leapHeight: 142 + (f % 2) * 26,
            cycleSec: 4.1 + f * 0.8,
            phase: f * 1.9,
          });
        }
        if (chapter >= 2) {
          enemies.push({
            id: `en_bat_river_${i}`,
            kind: 'canopy_swooper',
            x: cursorX + riverW * 0.5 - 24,
            y: waterLevelY - 195,
            w: 48,
            h: 44,
            amplitudeX: Math.min(220, riverW * 0.28),
            amplitudeY: 28,
            speed: 0.95 + chapter * 0.08,
            phase: 0.5,
          });
        }
      }

      storyBeats.push({
        id: `beat_ferry_${i}`,
        triggerX: Math.max(80, cursorX - 90),
        text: opts.includeEnemies
          ? 'All aboard! Watch for leaping frogs over the river.'
          : 'All aboard the wide wooden riverboat!',
        durationSec: 3.4,
      });

      cursorX += riverW;
      currentY = 424;
      const bankW = 460;
      platforms.push({
        id: `p_bank_after_ferry_${i}`,
        kind: 'ground',
        x: cursorX,
        y: currentY,
        w: bankW,
        h: 240,
      });
      checkpoints.push({
        id: `cp_ferry_${i}`,
        x: cursorX + 110,
        y: currentY,
      });

      // Signature river-climbing crab emerging straight out of the wide river onto this bank!
      if (opts.includeEnemies && !crabPlaced) {
        crabPlaced = true;
        enemies.push({
          id: `en_crab_ferry_${i}`,
          kind: 'river_climber',
          x: cursorX + 140,
          y: currentY - 46,
          w: 50,
          h: 46,
          waterY: waterLevelY,
          bankX: cursorX + 26,
          pathY: currentY,
          pathEndX: cursorX + bankW - 80,
          cycleSec: 9.2,
          phase: 1.5,
        });
      }
      cursorX += bankW;
      continue;
    }

    // Gap over sparkling brook
    const gap = Math.round(92 + rng() * 54);
    hazards.push({
      id: `hz_gap_${i}`,
      kind: 'water',
      x: cursorX,
      y: waterLevelY,
      w: gap,
      h: 140,
    });
    collectibles.push({
      id: `c_arc_${i}`,
      kind: i % 3 === 1 ? theme.treatIcon : theme.primaryIcon,
      x: cursorX + gap * 0.5,
      y: currentY - 96,
      points: i % 3 === 1 ? 100 : 60,
    });
    cursorX += gap;

    // Platform elevation step (always safely jumpable)
    const stepDelta = Math.round((rng() - 0.52) * 78);
    currentY = Math.max(296, Math.min(436, currentY + stepDelta));

    const isLongMeadow = i % 3 === 0 || (i === 1 && opts.includeThorns);
    const useMoving = !isLongMeadow && Boolean(opts.includeMoving && i % 4 === 2);
    const useCrumble = !isLongMeadow && !useMoving && Boolean(opts.includeCrumble && i % 4 === 3);

    if (useMoving) {
      platforms.push({
        id: `p_move_${i}`,
        kind: 'moving',
        x: cursorX,
        y: currentY,
        w: 142,
        h: 26,
        moveAxis: 'y',
        moveRange: 44,
        moveSpeed: 1.35,
        movePhase: i * 1.1,
        oneWay: true,
      });
      collectibles.push({
        id: `c_move_${i}`,
        kind: theme.treatIcon,
        x: cursorX + 71,
        y: currentY - 64,
        points: 100,
      });
      cursorX += 162;
    } else if (useCrumble) {
      platforms.push({
        id: `p_crumble_${i}`,
        kind: 'crumble',
        x: cursorX,
        y: currentY,
        w: 155,
        h: 32,
        oneWay: true,
      });
      collectibles.push({
        id: `c_crumble_${i}`,
        kind: theme.treatIcon,
        x: cursorX + 78,
        y: currentY - 48,
        points: 100,
      });
      cursorX += 155;
    } else {
      const segW = isLongMeadow ? Math.round(540 + rng() * 260) : Math.round(250 + rng() * 140);
      const isBridge = !isLongMeadow && i % 2 === 1;
      platforms.push({
        id: `p_ground_${i}`,
        kind: isBridge ? 'bridge' : 'ground',
        x: cursorX,
        y: currentY,
        w: segW,
        h: isBridge ? 30 : worldHeight - currentY + 120,
        oneWay: isBridge,
      });

      // Long ground meadow: thorns + patrolling beetle + river-climbing crab!
      if (isLongMeadow) {
        if (opts.includeThorns) {
          const thornCount = segW >= 680 ? 2 : 1;
          for (let t = 0; t < thornCount; t++) {
            const tx = cursorX + Math.round((segW * (t + 1)) / (thornCount + 1)) - 34;
            hazards.push({
              id: `hz_thorns_${i}_${t}`,
              kind: 'thorns',
              x: tx,
              y: currentY - 24,
              w: 68,
              h: 24,
            });
            collectibles.push({
              id: `c_thorn_arc_${i}_${t}`,
              kind: theme.primaryIcon,
              x: tx + 34,
              y: currentY - 96,
              points: 60,
            });
          }
        }
        if (opts.includeEnemies && (!crabPlaced || i === segments - 2)) {
          crabPlaced = true;
          enemies.push({
            id: `en_crab_${i}`,
            kind: 'river_climber',
            x: cursorX + 100,
            y: currentY - 46,
            w: 50,
            h: 46,
            waterY: waterLevelY,
            bankX: cursorX + 26,
            pathY: currentY,
            pathEndX: cursorX + Math.min(segW - 72, 290),
            cycleSec: 9.0,
            phase: i * 1.4,
          });
          storyBeats.push({
            id: `beat_crab_${i}`,
            triggerX: Math.max(80, cursorX - 100),
            text: 'Watch the bubbles! Wait when the River Crab climbs up.',
            durationSec: 3.4,
          });
        } else if (opts.includeEnemies) {
          enemies.push({
            id: `en_beetle_${i}`,
            kind: 'path_patroller',
            x: cursorX + segW * 0.5,
            y: currentY - 40,
            w: 44,
            h: 40,
            patrolMinX: cursorX + 46,
            patrolMaxX: cursorX + segW - 92,
            speed: 65 + chapter * 9,
            phase: i * 0.7,
          });
        }
        collectibles.push(
          { id: `c_long_a_${i}`, kind: theme.primaryIcon, x: cursorX + 115, y: currentY - 42, points: 60 },
          { id: `c_long_b_${i}`, kind: theme.rescueIcon, x: cursorX + segW - 115, y: currentY - 46, points: 150 },
        );
      } else if (opts.includeSprings && i % 3 === 1) {
        platforms.push({
          id: `p_spring_${i}`,
          kind: 'spring',
          x: cursorX + segW - 64,
          y: currentY - 24,
          w: 52,
          h: 24,
          springBoost: 1.48,
        });
        collectibles.push({
          id: `c_spring_${i}`,
          kind: theme.rescueIcon,
          x: cursorX + segW - 38,
          y: currentY - 190,
          points: 150,
        });
      } else {
        collectibles.push({
          id: `c_plat_${i}`,
          kind: theme.primaryIcon,
          x: cursorX + segW * 0.5,
          y: currentY - 42,
          points: 60,
        });
      }

      if ((i === cp1Idx || i === cp2Idx) && checkpoints.length < 3) {
        checkpoints.push({
          id: `cp_${i}`,
          x: cursorX + Math.min(120, segW * 0.4),
          y: currentY,
        });
      }

      cursorX += segW;
    }
  }

  // Final Goal Sanctuary island
  const finalGap = 96;
  hazards.push({
    id: 'hz_goal_gap',
    kind: 'water',
    x: cursorX,
    y: waterLevelY,
    w: finalGap,
    h: 140,
  });
  cursorX += finalGap;
  currentY = 408;
  const goalW = 360;
  platforms.push({
    id: 'p_goal',
    kind: 'ground',
    x: cursorX,
    y: currentY,
    w: goalW,
    h: 240,
  });
  const worldWidth = cursorX + goalW;
  const goal = { x: cursorX + 185, y: currentY - 72, w: 72, h: 72 };
  storyBeats.push({
    id: 'beat_goal',
    triggerX: cursorX - 90,
    text: `${goalFriend.name} is right ahead!`,
    durationSec: 3.0,
  });

  return {
    id: opts.id,
    slug: opts.slug ?? `woodland-trail-${opts.id}`,
    chapter,
    scrollAxis,
    timeOfDay,
    title: opts.title,
    storyIntro: opts.storyIntro,
    biomeId: biome.id,
    backdropUrl: biome.backdropUrl,
    defaultHeroId: hero.id,
    goalCritterId: goalFriend.id,
    worldWidth,
    worldHeight,
    waterLevelY,
    spawn: { x: 90, y: 424 - 54 },
    goal,
    parTimeSec: Math.max(24, Math.round(worldWidth / 155)),
    platforms,
    hazards,
    enemies,
    checkpoints,
    collectibles,
    storyBeats,
  };
}

// ---------------------------------------------------------------------------
// 40 Pre-Verified Campaign Stages Across 4 Chapters
// ---------------------------------------------------------------------------

interface StageMetaSeed {
  chapter: 1 | 2 | 3 | 4;
  title: string;
  storyIntro: string;
  biomeId: string;
  heroId: string;
  goalCritterId: string;
  scrollAxis: SideScrollerScrollAxis;
  timeOfDay: SideScrollerTimeOfDay;
  segments: number;
  includeFerry: boolean;
  wideRiver: boolean;
  includeSprings: boolean;
  includeMoving: boolean;
  includeCrumble: boolean;
  includeThorns: boolean;
  includeEnemies: boolean;
}

const TRAIL_STAGE_META: readonly StageMetaSeed[] = [
  // CHAPTER 1 — Sunlit Acorn Meadow (1–10)
  { chapter: 1, title: 'Acorn Meadow Trail', storyIntro: 'Follow the golden grain along the sunlit meadow to the chicks!', biomeId: 'sunlit-meadow', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'dawn', segments: 7, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: true, includeEnemies: false },
  { chapter: 1, title: 'Bramble Patch Run', storyIntro: 'Hop cleanly over prickly bramble bushes along the long trail!', biomeId: 'sunlit-meadow', heroId: 'clover-bunny', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 7, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Whispering Ferry Crossing', storyIntro: 'Board the wide wooden riverboat across the shimmering brook!', biomeId: 'sunlit-meadow', heroId: 'hazel-hen', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 8, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: true, includeEnemies: false },
  { chapter: 1, title: 'Crab Creek Banks', storyIntro: 'Watch the river bubbles — wait for Snappy Crab to pass!', biomeId: 'sunlit-meadow', heroId: 'barnaby-hedgehog', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 8, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Willow Banyan Ascent', storyIntro: 'Vertical Climb! Use Willow’s Double Leap to scale the giant banyan!', biomeId: 'ancient-banyan', heroId: 'willow-squirrel', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'day', segments: 11, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: false, includeEnemies: false },
  { chapter: 1, title: 'Foxfoot Longpath', storyIntro: 'Pip dashes between thorns and patrolling Bramble Beetles!', biomeId: 'sunlit-meadow', heroId: 'pip-fox', goalCritterId: 'clover-bunny', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 8, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Clover Carrot Mile', storyIntro: 'High hops over sunlit meadows packed with crisp carrots!', biomeId: 'sunlit-meadow', heroId: 'clover-bunny', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 8, includeFerry: true, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Barnaby Apple Orchard', storyIntro: 'Roll through the orchard avoiding thorn hedges and river crabs!', biomeId: 'sunlit-meadow', heroId: 'barnaby-hedgehog', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Meadow River Rapids', storyIntro: 'Milo’s wide ferry journey past leaping Splash Frogs!', biomeId: 'sunlit-meadow', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: false, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 1, title: 'Koko Canopy Spire', storyIntro: 'Vertical Climb! Koko’s Vine Jump climbs toward the treetop sun!', biomeId: 'ancient-banyan', heroId: 'koko-monkey', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'golden_hour', segments: 12, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: false, includeEnemies: true },

  // CHAPTER 2 — Whispering Brook & Falls (11–20)
  { chapter: 2, title: 'Emerald Mist Entry', storyIntro: 'Enter the misty falls where river shells glitter along the shore!', biomeId: 'emerald-waterfall', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'dawn', segments: 8, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: false, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Snapping Shore Crossing', storyIntro: 'Wide ferry + climbing River Crabs guarding the misty banks!', biomeId: 'emerald-waterfall', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Mushroom Hollow March', storyIntro: 'Long damp paths through Bramble Beetles and moss springs!', biomeId: 'mushroom-hollow', heroId: 'barnaby-hedgehog', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 9, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Frog Leap Lagoon', storyIntro: 'Steady your footing on the boat as Splash Frogs arc overhead!', biomeId: 'emerald-waterfall', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'day', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Mochi Waterfall Climb', storyIntro: 'Vertical Climb! Mochi Red Panda hops up the roaring cascade!', biomeId: 'emerald-waterfall', heroId: 'mochi-panda', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'day', segments: 13, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },
  { chapter: 2, title: 'Toadstool Bend', storyIntro: 'Chain toadstool bounces above deep mossy canyon pools!', biomeId: 'mushroom-hollow', heroId: 'clover-bunny', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Pebbleback Long Trail', storyIntro: 'A sweeping two-river expedition across Mushroom Hollow!', biomeId: 'mushroom-hollow', heroId: 'pip-fox', goalCritterId: 'barnaby-hedgehog', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Otter Slide Rapids', storyIntro: 'Swift dashes past Dusk Bats hovering over the wide ferry!', biomeId: 'emerald-waterfall', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Spotted Cap Canyon', storyIntro: 'Patrol beetles and crumbling stepping stones along the ridge!', biomeId: 'mushroom-hollow', heroId: 'hazel-hen', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 2, title: 'Twin Falls Summit', storyIntro: 'Vertical Climb! Koko leaps between misty waterfall terraces!', biomeId: 'emerald-waterfall', heroId: 'koko-monkey', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'golden_hour', segments: 14, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },

  // CHAPTER 3 — Blossom & Maple Gorge (21–30)
  { chapter: 3, title: 'Sakura Breeze Trail', storyIntro: 'Pink petals drift across crumbling bridges and golden trails!', biomeId: 'blossom-canopy', heroId: 'clover-bunny', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 9, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Amber Valley Longpath', storyIntro: 'Long autumn meadows glowing with crimson maple leaves!', biomeId: 'autumn-maple-gorge', heroId: 'willow-squirrel', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: false, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Dusk Wing Gorge', storyIntro: 'Purple Dusk Bats swoop across the golden riverboat crossing!', biomeId: 'autumn-maple-gorge', heroId: 'pip-fox', goalCritterId: 'bramble-owl', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Petal Rapids Express', storyIntro: 'Cross the wide blossom river while frogs leap the bow!', biomeId: 'blossom-canopy', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Willow Maple Ascent', storyIntro: 'Vertical Climb! Willow races golden leaves up the autumn gorge!', biomeId: 'autumn-maple-gorge', heroId: 'willow-squirrel', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'golden_hour', segments: 15, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },
  { chapter: 3, title: 'Crimson Thorn Mile', storyIntro: 'Careful timing through thorns, beetles, and climbing crabs!', biomeId: 'autumn-maple-gorge', heroId: 'barnaby-hedgehog', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Blossom Twilight Walk', storyIntro: 'Lanterns begin to glow as twilight settles over the petals!', biomeId: 'blossom-canopy', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Red Panda Ridge', storyIntro: 'Mochi bounds cleanly across shifting autumn decks!', biomeId: 'autumn-maple-gorge', heroId: 'mochi-panda', goalCritterId: 'pip-fox', scrollAxis: 'horizontal', timeOfDay: 'golden_hour', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Sunset Arch Crossing', storyIntro: 'Wide glowing river beneath crimson hills and swooping bats!', biomeId: 'autumn-maple-gorge', heroId: 'pip-fox', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 3, title: 'Koko Blossom Peak', storyIntro: 'Vertical Climb! High vine leaps above the glowing gorge!', biomeId: 'autumn-maple-gorge', heroId: 'koko-monkey', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'twilight', segments: 16, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },

  // CHAPTER 4 — Starlit Lantern Sanctuary (31–40)
  { chapter: 4, title: 'Lantern Dusk Walk', storyIntro: 'Light each lantern checkpoint to illuminate the woodland path!', biomeId: 'golden-lantern-grove', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: false, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Starlit Firefly Trail', storyIntro: 'Fireflies dance across the night! Follow your warm lantern aura.', biomeId: 'starlit-firefly-glade', heroId: 'pip-fox', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 10, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Moonlit Ferry Passage', storyIntro: 'Ride the lantern-lit riverboat through the starry mist!', biomeId: 'starlit-firefly-glade', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Midnight Crab Shore', storyIntro: 'Listen for river splashes as crabs climb into the lantern light!', biomeId: 'starlit-firefly-glade', heroId: 'barnaby-hedgehog', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Mochi Starlit Ascent', storyIntro: 'Vertical Climb! Ascend through pulsing fireflies under the moon!', biomeId: 'starlit-firefly-glade', heroId: 'mochi-panda', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'night', segments: 16, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },
  { chapter: 4, title: 'Golden Grove Gauntlet', storyIntro: 'Every obstacle shines beneath the hanging sanctuary lanterns!', biomeId: 'golden-lantern-grove', heroId: 'clover-bunny', goalCritterId: 'baby-fawn', scrollAxis: 'horizontal', timeOfDay: 'twilight', segments: 11, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Indigo Meadow Run', storyIntro: 'Swift hops past thorns, beetles, and nocturnal bats!', biomeId: 'starlit-firefly-glade', heroId: 'willow-squirrel', goalCritterId: 'pip-fox', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 12, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Lantern River Odyssey', storyIntro: 'The longest moonlit boat crossing across the glowing valley!', biomeId: 'golden-lantern-grove', heroId: 'milo-otter', goalCritterId: 'duckling-raft', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 12, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Sanctuary Eve Marathon', storyIntro: 'A sweeping night expedition uniting meadows, thorns & ferries!', biomeId: 'starlit-firefly-glade', heroId: 'hazel-hen', goalCritterId: 'chicks-nest', scrollAxis: 'horizontal', timeOfDay: 'night', segments: 12, includeFerry: true, wideRiver: true, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: true, includeEnemies: true },
  { chapter: 4, title: 'Grand Starlit Climb', storyIntro: 'Final Vertical Climb! Koko reaches the Grand Sanctuary summit!', biomeId: 'starlit-firefly-glade', heroId: 'koko-monkey', goalCritterId: 'bramble-owl', scrollAxis: 'vertical', timeOfDay: 'night', segments: 17, includeFerry: false, wideRiver: false, includeSprings: true, includeMoving: true, includeCrumble: true, includeThorns: false, includeEnemies: true },
];

export const WOODLAND_TRAIL_STAGES: readonly SideScrollerStageSpec[] = TRAIL_STAGE_META.map(
  (meta, idx) =>
    generateVerifiedWoodlandTrailStage({
      id: idx + 1,
      slug: `woodland-trail-${idx + 1}`,
      chapter: meta.chapter,
      scrollAxis: meta.scrollAxis,
      timeOfDay: meta.timeOfDay,
      title: meta.title,
      storyIntro: meta.storyIntro,
      biomeId: meta.biomeId,
      heroId: meta.heroId,
      goalCritterId: meta.goalCritterId,
      segments: meta.segments,
      includeFerry: meta.includeFerry,
      wideRiver: meta.wideRiver,
      includeSprings: meta.includeSprings,
      includeMoving: meta.includeMoving,
      includeCrumble: meta.includeCrumble,
      includeThorns: meta.includeThorns,
      includeEnemies: meta.includeEnemies,
      seed: 20261221 + (idx + 1) * 4999,
    }),
);

export function getDailyWoodlandTrailStageIndex(utcDateKey: string): number {
  let h = 0;
  for (let i = 0; i < utcDateKey.length; i++) {
    h = (h * 31 + utcDateKey.charCodeAt(i)) >>> 0;
  }
  return h % WOODLAND_TRAIL_STAGES.length;
}

export { CRITTERLINK_CRITTERS as WOODLAND_TRAIL_CRITTERS };

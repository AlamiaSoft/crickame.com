import type { CarromHudSnapshot } from './carromEngine';
import type { ClassicLudoHudSnapshot } from './classicLudoEngine';
import type { HudSnapshot } from './engine';
import type { FlipHudSnapshot } from './flipEngine';
import type { GolfHudSnapshot } from './golfEngine';
import type { HordeHudSnapshot } from './hordeEngine';
import type { LudoHudSnapshot } from './ludoEngine';
import type { MergeHudSnapshot } from './mergeEngine';
import type { RicochetHudSnapshot } from './ricochetEngine';
import type { SliceHudSnapshot } from './sliceEngine';
import type { StackHudSnapshot } from './stackEngine';
import type { BladeSkin, GameId } from './types';

export const TOTAL_HORDE_ARCHETYPES = 45;
export const TOTAL_SLICE_DAILY_ROUNDS = 8;

export const INITIAL_ORBIT_HUD: HudSnapshot = {
  score: 0,
  streak: 1,
  planetsReached: 0,
  perfectSnaps: 0,
  grazes: 0,
  currentPlanetKind: 'anchor',
  unstableRatio: null,
  boostUsed: false,
  magnetCharges: 0,
  duelBeatNotified: false,
};

export const INITIAL_HORDE_HUD: HordeHudSnapshot = {
  score: 0,
  hp: 6,
  maxHp: 6,
  level: 1,
  xpRatio: 0,
  wave: 1,
  kills: 0,
  sectorKills: 0,
  sectorTargetKills: 12,
  sectorName: 'Docking Ring Alpha',
  totalArchetypes: TOTAL_HORDE_ARCHETYPES,
  survivedSeconds: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_RICOCHET_HUD: RicochetHudSnapshot = {
  score: 0,
  stage: 1,
  totalDailyStages: 5,
  shotsLeft: 3,
  maxShots: 3,
  targetsLeft: 3,
  totalTargets: 3,
  banks: 0,
  lives: 2,
  maxLives: 2,
  triBounceCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_STACK_HUD: StackHudSnapshot = {
  score: 0,
  floors: 0,
  streak: 0,
  perfects: 0,
  crushes: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_MERGE_HUD: MergeHudSnapshot = {
  score: 0,
  merges: 0,
  maxTier: 0,
  maxTierEmoji: '🫐',
  chain: 0,
  overflowRatio: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_SLICE_HUD: SliceHudSnapshot = {
  score: 0,
  round: 1,
  totalDailyRounds: TOTAL_SLICE_DAILY_ROUNDS,
  streak: 0,
  perfects: 0,
  lives: 3,
  maxLives: 3,
  targetPct: 50,
  targetGrams: 100,
  cutsRequired: 1,
  cutsMade: 0,
  laserGuides: 1,
  laserActive: false,
  lastErrorPct: null,
  lastGrade: null,
  duelBeatNotified: false,
};

export const INITIAL_FLIP_HUD: FlipHudSnapshot = {
  score: 0,
  level: 1,
  totalDailyLevels: 5,
  distance: 0,
  coins: 0,
  shieldActive: false,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_GOLF_HUD: GolfHudSnapshot = {
  score: 0,
  hole: 1,
  totalDailyHoles: 5,
  strokes: 0,
  maxStrokes: 4,
  par: 2,
  lives: 3,
  maxLives: 3,
  proAimCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_CARROM_HUD: CarromHudSnapshot = {
  score: 0,
  rack: 1,
  totalDailyRacks: 3,
  shotsLeft: 11,
  maxShots: 11,
  whiteLeft: 7,
  darkLeft: 7,
  queenState: 'on_board',
  turn: 'player',
  lives: 2,
  maxLives: 2,
  precisionCharges: 0,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_LUDO_HUD: LudoHudSnapshot = {
  score: 0,
  round: 1,
  turn: 'player',
  diceValue: null,
  phase: 'ROLL',
  playerHome: 0,
  botHome: 0,
  captures: 0,
  turns: 0,
  loadedSixReady: false,
  boostUsed: false,
  duelBeatNotified: false,
};

export const INITIAL_CLASSIC_LUDO_HUD: ClassicLudoHudSnapshot = {
  score: 0,
  format: '4p',
  activeSeat: 0,
  activeSeatLabel: 'You (Red)',
  activeSeatColor: '#EF4444',
  isHumanTurn: true,
  diceValue: null,
  phase: 'ROLL',
  homeCounts: [0, 0, 0, 0],
  captures: 0,
  turns: 0,
  loadedSixReady: false,
  boostUsed: false,
  duelBeatNotified: false,
};

export const BLADE_OPTIONS: Array<{ id: BladeSkin; label: string }> = [
  { id: 'chef', label: 'Chef' },
  { id: 'katana', label: 'Katana' },
  { id: 'laser', label: 'Laser' },
  { id: 'wheel', label: 'Wheel' },
];

export const BOOST_LABELS: Record<GameId, string> = {
  orbit: '3x Magnet',
  horde: 'Bonus Draft',
  ricochet: '3-Bounce Sight (3)',
  stack: 'Slow-Mo (4)',
  merge: 'Swap + Settle',
  slice: '+2 Laser Guides',
  flip: 'Phase Shield',
  golf: 'Pro Aim (3)',
  carrom: 'Pro Striker Sight (3)',
  ludo: 'Loaded 6 Die',
  classic_ludo: 'Loaded 6 Die',
};

export const ARCADE_ID_TO_PLATFORM_SLUG: Record<GameId, string> = {
  slice: 'slice-balance',
  merge: 'snack-drop',
  orbit: 'orbit-snap',
  horde: 'tiny-horde',
  ricochet: 'ricochet-shot',
  stack: 'stack-crush',
  flip: 'flip-stick',
  golf: 'pocket-golf',
  carrom: 'carrom-strike',
  ludo: 'turbo-ludo',
  classic_ludo: 'classic-ludo',
};

const ROUTE_GAME_MAP: Record<string, GameId> = {
  '/arcade/slice-balance': 'slice',
  '/slice-balance': 'slice',
  '/arcade/snack-drop': 'merge',
  '/snack-drop': 'merge',
  '/arcade/orbit-snap': 'orbit',
  '/orbit-snap': 'orbit',
  '/arcade/tiny-horde': 'horde',
  '/tiny-horde': 'horde',
  '/arcade/ricochet-shot': 'ricochet',
  '/ricochet-shot': 'ricochet',
  '/arcade/stack-crush': 'stack',
  '/stack-crush': 'stack',
  '/arcade/flip-stick': 'flip',
  '/flip-stick': 'flip',
  '/arcade/pocket-golf': 'golf',
  '/pocket-golf': 'golf',
  '/board/carrom-strike': 'carrom',
  '/arcade/carrom-strike': 'carrom',
  '/carrom-strike': 'carrom',
  '/board/turbo-ludo': 'ludo',
  '/arcade/turbo-ludo': 'ludo',
  '/turbo-ludo': 'ludo',
  '/board/classic-ludo': 'classic_ludo',
  '/arcade/classic-ludo': 'classic_ludo',
  '/classic-ludo': 'classic_ludo',
};

export function detectRouteGame(): GameId | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  if (ROUTE_GAME_MAP[path]) return ROUTE_GAME_MAP[path]!;
  try {
    const queryRoute = new URLSearchParams(window.location.search)
      .get('routeGame')
      ?.toLowerCase()
      .replace(/\/+$/, '');
    if (queryRoute && ROUTE_GAME_MAP[queryRoute]) {
      return ROUTE_GAME_MAP[queryRoute]!;
    }
  } catch {
    // Ignore URLSearchParams errors
  }
  return null;
}

export function isStudioRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  if (path === '/studio' || path === '/workshop' || path === '/creator') return true;
  try {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('studio') === '1' && sp.get('play') !== '1') return true;
  } catch {
    // Ignore URLSearchParams errors
  }
  return false;
}

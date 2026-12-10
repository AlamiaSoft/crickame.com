export type GameSpecMechanic =
  | 'tile_maze'
  | 'road_racer'
  | 'platformer'
  | 'sky_dodge'
  | 'dodge_collect'
  | 'lane_runner'
  | 'brick_breaker'
  | 'arena_shooter'
  | 'tap_fly'
  | 'target_flick';

export type GameSpecThemeStyle = 'neon' | 'retro' | 'pastel' | 'minimal' | 'space' | 'daylight';
export type GameSpecPlayerShape = 'circle' | 'ship' | 'paddle' | 'cube' | 'orb';
export type GameSpecSpawnPattern = 'rain' | 'radial' | 'waves' | 'lanes' | 'grid';

export type GameSpecEnvironment =
  | 'sky'
  | 'jungle'
  | 'meadow'
  | 'city'
  | 'ocean'
  | 'space'
  | 'volcano'
  | 'desert'
  | 'cyber'
  | 'retro';

export type GameSpecPlayerSprite =
  | 'parrot'
  | 'duck'
  | 'bird'
  | 'starfish'
  | 'dragon'
  | 'jet'
  | 'rocket'
  | 'hero'
  | 'car'
  | 'fish'
  | 'wizard'
  | 'ship'
  | 'orb'
  | 'paddle'
  | 'cube';

export type GameSpecHazardSprite =
  | 'eagle'
  | 'octopus'
  | 'police'
  | 'meteor'
  | 'missile'
  | 'shark'
  | 'drone'
  | 'ghost'
  | 'fireball'
  | 'spike'
  | 'pillar'
  | 'car';

export type GameSpecTargetSprite =
  | 'fruit'
  | 'feather'
  | 'coin'
  | 'star'
  | 'gem'
  | 'bolt'
  | 'ring'
  | 'key'
  | 'nest'
  | 'flag';

export type GameSpecHazardMode = 'enemies' | 'gates' | 'mixed';

export type VectorRigShapeType = 'ellipse' | 'rect' | 'triangle' | 'circle' | 'star';
export type VectorRigAnim = 'none' | 'flap' | 'bob' | 'spin' | 'pulse' | 'wag';

/**
 * Safe, normalized [-1..1] declarative geometric shape used to render
 * arbitrary AI-designed heroes, enemies, collectibles, and goals on Canvas 2D
 * with zero untrusted JS execution.
 */
export interface VectorRigPart {
  type: VectorRigShapeType;
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
  color: string;
  anim?: VectorRigAnim;
}

export interface SpriteSheetFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  anchorX?: number;
  anchorY?: number;
}

export interface SpriteSheetAnimations {
  idle?: [number, number];
  move?: [number, number];
  jump?: [number, number];
  hit?: [number, number];
}

export interface SpriteSheetConfig {
  atlasUrl: string;
  frameW: number;
  frameH: number;
  frames: SpriteSheetFrame[];
  fps: number;
  pixelated?: boolean;
  animations?: SpriteSheetAnimations;
}

export interface GameSpecTheme {
  bgTop: string;
  bgBottom: string;
  accent: string;
  playerColor: string;
  targetColor: string;
  hazardColor: string;
  gridOpacity: number;
  style: GameSpecThemeStyle;
}

export type GameSpecBiomeAtmosphere =
  | 'default'
  | 'clear'
  | 'stars'
  | 'bubbles'
  | 'embers'
  | 'snow'
  | 'petals'
  | 'rain'
  | 'neon_grid';

export interface GameSpecVisuals {
  environment: GameSpecEnvironment;
  playerSprite: GameSpecPlayerSprite;
  playerSecondaryColor: string;
  hazardSprite: GameSpecHazardSprite;
  hazardSecondaryColor: string;
  targetSprite: GameSpecTargetSprite;
  goalSprite?: GameSpecTargetSprite;
  hazardMode: GameSpecHazardMode;
  biomeAtmosphere?: GameSpecBiomeAtmosphere;
  playerRig?: VectorRigPart[];
  hazardRig?: VectorRigPart[];
  targetRig?: VectorRigPart[];
  goalRig?: VectorRigPart[];
  playerSpriteSheet?: SpriteSheetConfig;
  hazardSpriteSheet?: SpriteSheetConfig;
}

export interface GameSpecAbilities {
  nitroBoost: boolean;
  doubleJump: boolean;
  mazeKeys: boolean;
  patrolEnemies: boolean;
  mazeSize: number; // odd integer 7..15
  raceDistance: number; // target meters for road_racer (800..4000)
}

export interface GameSpecPlayerConfig {
  shape: GameSpecPlayerShape;
  size: number;
  speed: number;
  lives: number;
}

export interface GameSpecPhysicsConfig {
  gravity: number;
  drag: number;
  bounce: number;
  speedScale: number;
}

export interface GameSpecSpawnerConfig {
  targetRate: number;
  hazardRate: number;
  hazardSpeed: number;
  maxHazards: number;
  pattern: GameSpecSpawnPattern;
}

export interface GameSpecScoringConfig {
  targetPoints: number;
  streakBonus: number;
  winScore: number;
  timeLimitSec: number;
}

export interface GameSpecControlsConfig {
  gestureLabel: string;
}

export type GameSpecAudioProfile =
  | 'auto'
  | 'ocean_chill'
  | 'city_synthwave'
  | 'meadow_playful'
  | 'sky_breeze'
  | 'space_cosmic'
  | 'volcano_tribal'
  | 'jungle_percussion'
  | 'desert_mirage'
  | 'retro_chiptune'
  | 'silent';

export type GameSpecSfxIntensity = 'subtle' | 'arcade' | 'punchy';

/**
 * Forward-compatible tier hook: defaults to zero-cost procedural Web Audio;
 * 'premium_pack' and 'ai_generated' are reserved for future Gold Creator Pass tiers.
 */
export type GameSpecAudioTier = 'procedural' | 'premium_pack' | 'ai_generated';

export type GameSpecSynthWave = 'default' | 'sine' | 'triangle' | 'sawtooth' | 'square';

export interface GameSpecAudioConfig {
  musicProfile: GameSpecAudioProfile;
  tempoScale: number; // 0.85 .. 1.25
  sfxIntensity: GameSpecSfxIntensity;
  synthWave?: GameSpecSynthWave;
  reverbMix?: number; // 0 .. 0.6
  audioTier?: GameSpecAudioTier;
  customTrackUrl?: string;
}

export const AUDIO_PROFILE_META: Record<
  GameSpecAudioProfile,
  { label: string; bpmLabel: string; mood: string }
> = {
  auto: { label: 'Auto (Match World)', bpmLabel: 'Adaptive', mood: 'Matches world & genre' },
  ocean_chill: { label: 'Ocean Drift', bpmLabel: '98 BPM', mood: 'Aquatic Rhodes & bubbles' },
  city_synthwave: { label: 'Midnight Synthwave', bpmLabel: '132 BPM', mood: 'Turbo neon highway drive' },
  meadow_playful: { label: 'Meadow Kalimba', bpmLabel: '108 BPM', mood: 'Bright acoustic puzzle' },
  sky_breeze: { label: 'Sky Soar', bpmLabel: '116 BPM', mood: 'Uplifting breezy arps' },
  space_cosmic: { label: 'Cosmic Pulse', bpmLabel: '122 BPM', mood: 'Deep synth pads & lasers' },
  volcano_tribal: { label: 'Volcano Drums', bpmLabel: '128 BPM', mood: 'Heavy tribal percussion' },
  jungle_percussion: { label: 'Jungle Marimba', bpmLabel: '118 BPM', mood: 'Rhythmic canopy groove' },
  desert_mirage: { label: 'Desert Mirage', bpmLabel: '112 BPM', mood: 'Phrygian plucked strings' },
  retro_chiptune: { label: '8-Bit Arcade', bpmLabel: '136 BPM', mood: 'Crisp chiptune pulse' },
  silent: { label: 'SFX Only (No Music)', bpmLabel: '0 BPM', mood: 'Sound effects without BGM' },
};

export function resolveAudioProfile(
  env: GameSpecEnvironment,
  mechanic: GameSpecMechanic,
  requested?: GameSpecAudioProfile
): Exclude<GameSpecAudioProfile, 'auto'> {
  if (requested && requested !== 'auto') return requested;
  if (mechanic === 'road_racer') return 'city_synthwave';
  switch (env) {
    case 'ocean':
      return 'ocean_chill';
    case 'city':
      return 'city_synthwave';
    case 'meadow':
      return 'meadow_playful';
    case 'sky':
      return 'sky_breeze';
    case 'space':
      return 'space_cosmic';
    case 'volcano':
      return 'volcano_tribal';
    case 'jungle':
      return 'jungle_percussion';
    case 'desert':
      return 'desert_mirage';
    case 'retro':
      return 'retro_chiptune';
    case 'cyber':
    default:
      return mechanic === 'tile_maze' ? 'meadow_playful' : 'space_cosmic';
  }
}

/**
 * Milestone 3: Safe Declarative Rule/Event Engine (zero eval / zero untrusted code),
 * Spawnable Power-Ups, and Multi-Archetype Secondary Enemy Definitions.
 */
export type GameSpecRuleTrigger =
  | 'on_collect'
  | 'on_streak'
  | 'every_n_sec'
  | 'on_near_miss'
  | 'on_damage';

export type GameSpecRuleEffect =
  | 'freeze_hazards'
  | 'grant_shield'
  | 'speed_surge'
  | 'magnet_pull'
  | 'slow_mo'
  | 'score_burst';

export interface GameSpecRule {
  id: string;
  when: GameSpecRuleTrigger;
  threshold: number;
  effect: GameSpecRuleEffect;
  durationSec: number;
  cooldownSec: number;
  label: string;
}

export type GameSpecPowerUpKind = 'shield' | 'magnet' | 'slow_mo' | 'freeze' | 'speed_surge';

export interface GameSpecPowerUpConfig {
  enabled: boolean;
  types: GameSpecPowerUpKind[];
  spawnIntervalSec: number;
  durationSec: number;
}

export type GameSpecEnemyBehavior = 'chaser' | 'bouncer' | 'ambush' | 'sniper' | 'patrol';

export interface GameSpecSecondaryEnemyConfig {
  enabled: boolean;
  name: string;
  sprite: GameSpecHazardSprite;
  color: string;
  secondaryColor: string;
  rig?: VectorRigPart[];
  behavior: GameSpecEnemyBehavior;
  speedScale: number;
  spawnShare: number;
}

export const RULE_TRIGGER_META: Record<
  GameSpecRuleTrigger,
  { label: string; unitLabel: string; defaultThreshold: number; min: number; max: number }
> = {
  on_streak: { label: 'On Streak', unitLabel: 'combo', defaultThreshold: 3, min: 2, max: 10 },
  on_collect: { label: 'Every N Pickups', unitLabel: 'pickups', defaultThreshold: 3, min: 1, max: 10 },
  every_n_sec: { label: 'Every N Seconds', unitLabel: 'sec', defaultThreshold: 12, min: 5, max: 30 },
  on_near_miss: { label: 'On Near Miss', unitLabel: 'dodges', defaultThreshold: 1, min: 1, max: 5 },
  on_damage: { label: 'When Hit', unitLabel: 'hits', defaultThreshold: 1, min: 1, max: 3 },
};

export const RULE_EFFECT_META: Record<
  GameSpecRuleEffect,
  { label: string; color: string; shortDesc: string }
> = {
  freeze_hazards: { label: 'Freeze Foes', color: '#38BDF8', shortDesc: 'Freezes hazards solid in ice' },
  grant_shield: { label: 'Grant Shield', color: '#22D3EE', shortDesc: 'Absorbs the next hit safely' },
  speed_surge: { label: 'Speed Surge', color: '#FACC15', shortDesc: 'Boosts hero speed & trail' },
  magnet_pull: { label: 'Treasure Magnet', color: '#C084FC', shortDesc: 'Pulls nearby pickups to hero' },
  slow_mo: { label: 'Slow Motion', color: '#818CF8', shortDesc: 'Slows hazards to 0.45× speed' },
  score_burst: { label: 'Score Burst', color: '#34D399', shortDesc: 'Instant +250 bonus score' },
};

export const POWERUP_META: Record<
  GameSpecPowerUpKind,
  { label: string; shortTag: string; color: string; desc: string }
> = {
  shield: { label: 'Shield', shortTag: 'SHD', color: '#22D3EE', desc: 'Blocks 1 hazard hit' },
  magnet: { label: 'Magnet', shortTag: 'MAG', color: '#C084FC', desc: 'Draws pickups in' },
  slow_mo: { label: 'Slow-Mo', shortTag: 'SLO', color: '#818CF8', desc: 'Slows enemy time' },
  freeze: { label: 'Freeze', shortTag: 'ICE', color: '#7DD3FC', desc: 'Freezes all foes' },
  speed_surge: { label: 'Surge', shortTag: 'SPD', color: '#FACC15', desc: 'Turbo hero speed' },
};

export const ENEMY_BEHAVIOR_META: Record<
  GameSpecEnemyBehavior,
  { label: string; desc: string }
> = {
  chaser: { label: 'Chaser', desc: 'Steers gently toward your hero' },
  bouncer: { label: 'Bouncer', desc: 'Ricochets diagonally off screen walls' },
  ambush: { label: 'Ambush', desc: 'Pauses briefly then lunges forward' },
  sniper: { label: 'Sniper', desc: 'Fires dodgeable glowing bolts' },
  patrol: { label: 'Patrol', desc: 'Sweeps steadily across lanes' },
};

/**
 * Declarative, serializable, engine-agnostic 2D arcade game specification.
 * Supports V1 presets & V2 composable worlds (tile_maze, road_racer, platformer),
 * safe Vector-Rig procedural sprites, abilities, procedural world audio,
 * declarative trigger rules, spawnable power-ups, and multi-archetype enemies.
 */
export interface GameSpecV1 {
  version: 1;
  id: string;
  title: string;
  tagline: string;
  author: string;
  createdAt: number;
  seed: number;
  mechanic: GameSpecMechanic;
  theme: GameSpecTheme;
  visuals: GameSpecVisuals;
  abilities: GameSpecAbilities;
  player: GameSpecPlayerConfig;
  physics: GameSpecPhysicsConfig;
  spawner: GameSpecSpawnerConfig;
  scoring: GameSpecScoringConfig;
  controls: GameSpecControlsConfig;
  audio?: GameSpecAudioConfig;
  rules?: GameSpecRule[];
  powerups?: GameSpecPowerUpConfig;
  secondaryEnemy?: GameSpecSecondaryEnemyConfig;
}

export const MECHANIC_META: Record<
  GameSpecMechanic,
  { label: string; defaultGesture: string; shortDesc: string }
> = {
  tile_maze: {
    label: 'Maze & Puzzle',
    defaultGesture: 'Swipe or Arrows to Navigate',
    shortDesc: 'Solve seeded mazes to guide your hero safely to the goal',
  },
  road_racer: {
    label: '2D Road Racer',
    defaultGesture: 'Steer + Nitro Boost',
    shortDesc: 'Drift curved highways, dodge rivals, and blast past the finish line',
  },
  platformer: {
    label: 'Platformer Jump',
    defaultGesture: 'Move & Jump to Goal',
    shortDesc: 'Leap across solid ledges, collect treasures, and reach the flag',
  },
  sky_dodge: {
    label: 'Sky / Swim Flyer',
    defaultGesture: 'Drag or Arrows to Fly',
    shortDesc: 'Soar or swim sideways dodging swooping foes and grabbing pickups',
  },
  dodge_collect: {
    label: 'Dodge & Collect',
    defaultGesture: 'Drag to Steer',
    shortDesc: 'Weave through hazards and chain glowing pickups',
  },
  lane_runner: {
    label: 'Lane Sprint',
    defaultGesture: 'Tap Left / Right',
    shortDesc: 'Snap across fast arcade lanes to dodge waves',
  },
  brick_breaker: {
    label: 'Brick Bounce',
    defaultGesture: 'Drag Paddle',
    shortDesc: 'Deflect orbs to smash colorful block formations',
  },
  arena_shooter: {
    label: 'Arena Blaster',
    defaultGesture: 'Drag to Steer',
    shortDesc: 'Steer while auto-firing bolts at incoming swarms',
  },
  tap_fly: {
    label: 'Flap & Weave',
    defaultGesture: 'Tap to Flap',
    shortDesc: 'Pulse upward through moving gates or aerial hazards',
  },
  target_flick: {
    label: 'Slingshot Flick',
    defaultGesture: 'Pull & Release',
    shortDesc: 'Aim bank shots into moving targets with combos',
  },
};

const VALID_MECHANICS: readonly GameSpecMechanic[] = [
  'tile_maze',
  'road_racer',
  'platformer',
  'sky_dodge',
  'dodge_collect',
  'lane_runner',
  'brick_breaker',
  'arena_shooter',
  'tap_fly',
  'target_flick',
];

const VALID_STYLES: readonly GameSpecThemeStyle[] = [
  'neon',
  'retro',
  'pastel',
  'minimal',
  'space',
  'daylight',
];

const VALID_SHAPES: readonly GameSpecPlayerShape[] = [
  'circle',
  'ship',
  'paddle',
  'cube',
  'orb',
];

const VALID_PATTERNS: readonly GameSpecSpawnPattern[] = [
  'rain',
  'radial',
  'waves',
  'lanes',
  'grid',
];

const VALID_ENVIRONMENTS: readonly GameSpecEnvironment[] = [
  'sky',
  'jungle',
  'meadow',
  'city',
  'ocean',
  'space',
  'volcano',
  'desert',
  'cyber',
  'retro',
];

const VALID_PLAYER_SPRITES: readonly GameSpecPlayerSprite[] = [
  'parrot',
  'duck',
  'bird',
  'starfish',
  'dragon',
  'jet',
  'rocket',
  'hero',
  'car',
  'fish',
  'wizard',
  'ship',
  'orb',
  'paddle',
  'cube',
];

const VALID_HAZARD_SPRITES: readonly GameSpecHazardSprite[] = [
  'eagle',
  'octopus',
  'police',
  'meteor',
  'missile',
  'shark',
  'drone',
  'ghost',
  'fireball',
  'spike',
  'pillar',
  'car',
];

const VALID_TARGET_SPRITES: readonly GameSpecTargetSprite[] = [
  'fruit',
  'feather',
  'coin',
  'star',
  'gem',
  'bolt',
  'ring',
  'key',
  'nest',
  'flag',
];

const VALID_HAZARD_MODES: readonly GameSpecHazardMode[] = ['enemies', 'gates', 'mixed'];
const VALID_RIG_SHAPES: readonly VectorRigShapeType[] = [
  'ellipse',
  'rect',
  'triangle',
  'circle',
  'star',
];
const VALID_RIG_ANIMS: readonly VectorRigAnim[] = [
  'none',
  'flap',
  'bob',
  'spin',
  'pulse',
  'wag',
];
const VALID_AUDIO_PROFILES: readonly GameSpecAudioProfile[] = [
  'auto',
  'ocean_chill',
  'city_synthwave',
  'meadow_playful',
  'sky_breeze',
  'space_cosmic',
  'volcano_tribal',
  'jungle_percussion',
  'desert_mirage',
  'retro_chiptune',
  'silent',
];
const VALID_SFX_INTENSITIES: readonly GameSpecSfxIntensity[] = ['subtle', 'arcade', 'punchy'];
const VALID_AUDIO_TIERS: readonly GameSpecAudioTier[] = [
  'procedural',
  'premium_pack',
  'ai_generated',
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function safeStr(value: unknown, maxLen: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function safeHex(value: unknown, fallback: string): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

function pickOne<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function sanitizeVectorRig(raw: unknown): VectorRigPart[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const parts: VectorRigPart[] = [];
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = pickOne<VectorRigShapeType>(obj.type, VALID_RIG_SHAPES, 'circle');
    parts.push({
      type,
      x: Number(clampNum(obj.x, -1.2, 1.2, 0).toFixed(2)),
      y: Number(clampNum(obj.y, -1.2, 1.2, 0).toFixed(2)),
      w: Number(clampNum(obj.w, 0.12, 1.6, 0.5).toFixed(2)),
      h: Number(clampNum(obj.h, 0.12, 1.6, 0.5).toFixed(2)),
      rot: Number(clampNum(obj.rot, -3.15, 3.15, 0).toFixed(2)),
      color: safeHex(obj.color, '#38BDF8'),
      anim: pickOne<VectorRigAnim>(obj.anim, VALID_RIG_ANIMS, 'none'),
    });
  }
  return parts.length >= 2 ? parts : undefined;
}

const SAFE_SPRITE_PATH_RE = /^\/api\/studio\/sprites\/[a-z0-9_-]{4,48}\.(?:webp|png)$/i;
const SAFE_SPRITE_HTTPS_RE =
  /^https?:\/\/(?:(?:api|play)\.)?gamepad\.win\/api\/studio\/sprites\/[a-z0-9_-]{4,48}\.(?:webp|png)$|^http:\/\/(?:127\.0\.0\.1|localhost):\d+\/api\/studio\/sprites\/[a-z0-9_-]{4,48}\.(?:webp|png)$/i;
const SAFE_SPRITE_DATA_RE = /^data:image\/(?:webp|png);base64,[A-Za-z0-9+/=]+$/;

export function isSafeSpriteAtlasUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (SAFE_SPRITE_PATH_RE.test(trimmed) || SAFE_SPRITE_HTTPS_RE.test(trimmed)) {
    return true;
  }
  return trimmed.length <= 49152 && SAFE_SPRITE_DATA_RE.test(trimmed);
}

export function sanitizeSpriteSheet(raw: unknown): SpriteSheetConfig | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (!isSafeSpriteAtlasUrl(obj.atlasUrl)) return undefined;
  if (!Array.isArray(obj.frames) || obj.frames.length === 0) return undefined;

  const frameW = Math.round(clampNum(obj.frameW, 16, 256, 64));
  const frameH = Math.round(clampNum(obj.frameH, 16, 256, 64));
  const frames: SpriteSheetFrame[] = [];
  for (const item of obj.frames.slice(0, 16)) {
    if (!item || typeof item !== 'object') continue;
    const f = item as Record<string, unknown>;
    frames.push({
      x: Math.round(clampNum(f.x, 0, 4096, 0)),
      y: Math.round(clampNum(f.y, 0, 4096, 0)),
      w: Math.round(clampNum(f.w, 8, 256, frameW)),
      h: Math.round(clampNum(f.h, 8, 256, frameH)),
      anchorX:
        f.anchorX !== undefined ? Number(clampNum(f.anchorX, 0, 1, 0.5).toFixed(3)) : undefined,
      anchorY:
        f.anchorY !== undefined ? Number(clampNum(f.anchorY, 0, 1, 1.0).toFixed(3)) : undefined,
    });
  }
  if (frames.length === 0) return undefined;

  let animations: SpriteSheetAnimations | undefined;
  if (obj.animations && typeof obj.animations === 'object') {
    const rawAnims = obj.animations as Record<string, unknown>;
    const clean: SpriteSheetAnimations = {};
    for (const state of ['idle', 'move', 'jump', 'hit'] as const) {
      const tuple = rawAnims[state];
      if (Array.isArray(tuple) && tuple.length === 2) {
        const start = Math.round(clampNum(tuple[0], 0, frames.length - 1, 0));
        const count = Math.round(clampNum(tuple[1], 1, frames.length - start, 1));
        clean[state] = [start, count];
      }
    }
    if (Object.keys(clean).length > 0) animations = clean;
  }

  return {
    atlasUrl: obj.atlasUrl.trim(),
    frameW,
    frameH,
    frames,
    fps: Math.round(clampNum(obj.fps, 1, 24, 8)),
    pixelated: typeof obj.pixelated === 'boolean' ? obj.pixelated : true,
    ...(animations ? { animations } : {}),
  };
}

export function generateGameSpecId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `gs_${Date.now().toString(36)}_${rand}`;
}

export function hashPromptSeed(text: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1337;
}

export const GAME_SPEC_PRESETS: GameSpecV1[] = [
  {
    version: 1,
    id: 'preset_duck_maze',
    title: 'Duckling Nest Maze',
    tagline: 'Guide the little duck through sunlit meadow hedges home to its nest',
    author: 'GamePad Studio',
    createdAt: 1740000000000,
    seed: 24811,
    mechanic: 'tile_maze',
    theme: {
      bgTop: '#2E7D32',
      bgBottom: '#1B5E20',
      accent: '#FACC15',
      playerColor: '#FDE047',
      targetColor: '#F59E0B',
      hazardColor: '#EA580C',
      gridOpacity: 0,
      style: 'daylight',
    },
    visuals: {
      environment: 'meadow',
      playerSprite: 'duck',
      playerSecondaryColor: '#F97316',
      hazardSprite: 'spike',
      hazardSecondaryColor: '#FEF3C7',
      targetSprite: 'coin',
      goalSprite: 'nest',
      hazardMode: 'enemies',
    },
    abilities: {
      nitroBoost: false,
      doubleJump: false,
      mazeKeys: false,
      patrolEnemies: true,
      mazeSize: 9,
      raceDistance: 1500,
    },
    player: { shape: 'orb', size: 18, speed: 320, lives: 3 },
    physics: { gravity: 0, drag: 0.92, bounce: 0.3, speedScale: 1.0 },
    spawner: { targetRate: 1.0, hazardRate: 1.0, hazardSpeed: 130, maxHazards: 4, pattern: 'grid' },
    scoring: { targetPoints: 100, streakBonus: 25, winScore: 0, timeLimitSec: 0 },
    controls: { gestureLabel: 'Swipe or Arrows to Maze' },
  },
  {
    version: 1,
    id: 'preset_turbo_drift',
    title: 'Midnight Street Drift',
    tagline: 'Weave through city highway curves, fire Nitro, and outrun police',
    author: 'GamePad Studio',
    createdAt: 1740000000000,
    seed: 67209,
    mechanic: 'road_racer',
    theme: {
      bgTop: '#0B1026',
      bgBottom: '#1D183B',
      accent: '#06B6D4',
      playerColor: '#EF4444',
      targetColor: '#38BDF8',
      hazardColor: '#2563EB',
      gridOpacity: 0,
      style: 'neon',
    },
    visuals: {
      environment: 'city',
      playerSprite: 'car',
      playerSecondaryColor: '#F8FAFC',
      hazardSprite: 'police',
      hazardSecondaryColor: '#F43F5E',
      targetSprite: 'bolt',
      goalSprite: 'flag',
      hazardMode: 'enemies',
    },
    abilities: {
      nitroBoost: true,
      doubleJump: false,
      mazeKeys: false,
      patrolEnemies: false,
      mazeSize: 9,
      raceDistance: 1800,
    },
    player: { shape: 'cube', size: 20, speed: 410, lives: 3 },
    physics: { gravity: 0, drag: 0.94, bounce: 0.4, speedScale: 1.15 },
    spawner: { targetRate: 1.2, hazardRate: 1.6, hazardSpeed: 280, maxHazards: 9, pattern: 'lanes' },
    scoring: { targetPoints: 150, streakBonus: 30, winScore: 0, timeLimitSec: 0 },
    controls: { gestureLabel: 'Steer + Nitro Boost' },
  },
  {
    version: 1,
    id: 'preset_parrot_skies',
    title: 'Parrot Sky Escape',
    tagline: 'Soar through sunlit clouds dodging swooping golden eagles',
    author: 'GamePad Studio',
    createdAt: 1740000000000,
    seed: 31804,
    mechanic: 'sky_dodge',
    theme: {
      bgTop: '#2998E8',
      bgBottom: '#A6E1FA',
      accent: '#FACC15',
      playerColor: '#16C75B',
      targetColor: '#F59E0B',
      hazardColor: '#5C3A21',
      gridOpacity: 0,
      style: 'daylight',
    },
    visuals: {
      environment: 'sky',
      playerSprite: 'parrot',
      playerSecondaryColor: '#EF4444',
      hazardSprite: 'eagle',
      hazardSecondaryColor: '#F8FAFC',
      targetSprite: 'fruit',
      goalSprite: 'feather',
      hazardMode: 'enemies',
    },
    abilities: {
      nitroBoost: false,
      doubleJump: false,
      mazeKeys: false,
      patrolEnemies: false,
      mazeSize: 9,
      raceDistance: 1500,
    },
    player: { shape: 'orb', size: 20, speed: 380, lives: 3 },
    physics: { gravity: 0, drag: 0.92, bounce: 0.4, speedScale: 1.0 },
    spawner: { targetRate: 1.3, hazardRate: 1.5, hazardSpeed: 235, maxHazards: 10, pattern: 'waves' },
    scoring: { targetPoints: 100, streakBonus: 25, winScore: 2500, timeLimitSec: 0 },
    controls: { gestureLabel: 'Drag or Arrows to Fly' },
  },
  {
    version: 1,
    id: 'preset_coral_starfish',
    title: 'Reef Starfish Dash',
    tagline: 'Swim past giant octopuses and collect shimmering golden pearls',
    author: 'GamePad Studio',
    createdAt: 1740000000000,
    seed: 88312,
    mechanic: 'sky_dodge',
    theme: {
      bgTop: '#0B5E86',
      bgBottom: '#05283D',
      accent: '#38BDF8',
      playerColor: '#FB923C',
      targetColor: '#FDE047',
      hazardColor: '#A855F7',
      gridOpacity: 0,
      style: 'minimal',
    },
    visuals: {
      environment: 'ocean',
      playerSprite: 'starfish',
      playerSecondaryColor: '#FED7AA',
      hazardSprite: 'octopus',
      hazardSecondaryColor: '#F472B6',
      targetSprite: 'gem',
      goalSprite: 'gem',
      hazardMode: 'enemies',
    },
    abilities: {
      nitroBoost: false,
      doubleJump: false,
      mazeKeys: false,
      patrolEnemies: false,
      mazeSize: 9,
      raceDistance: 1500,
    },
    player: { shape: 'orb', size: 19, speed: 360, lives: 3 },
    physics: { gravity: 0, drag: 0.92, bounce: 0.4, speedScale: 1.0 },
    spawner: { targetRate: 1.3, hazardRate: 1.4, hazardSpeed: 215, maxHazards: 9, pattern: 'waves' },
    scoring: { targetPoints: 120, streakBonus: 25, winScore: 2500, timeLimitSec: 0 },
    controls: { gestureLabel: 'Drag or Arrows to Swim' },
  },
];

function inferDefaultEnvironment(style: GameSpecThemeStyle, mechanic: GameSpecMechanic): GameSpecEnvironment {
  if (mechanic === 'tile_maze') return 'meadow';
  if (mechanic === 'road_racer') return 'city';
  if (mechanic === 'platformer') return 'sky';
  if (style === 'space') return 'space';
  if (style === 'retro') return 'retro';
  if (style === 'daylight') return 'sky';
  if (mechanic === 'sky_dodge') return 'sky';
  return 'cyber';
}

function inferDefaultPlayerSprite(shape: GameSpecPlayerShape, mechanic: GameSpecMechanic): GameSpecPlayerSprite {
  if (mechanic === 'brick_breaker' || shape === 'paddle') return 'paddle';
  if (mechanic === 'road_racer' || mechanic === 'lane_runner') return 'car';
  if (mechanic === 'tile_maze') return 'duck';
  if (mechanic === 'platformer') return 'hero';
  if (mechanic === 'sky_dodge') return 'bird';
  if (shape === 'ship') return 'jet';
  if (shape === 'cube') return 'cube';
  return 'orb';
}

function inferDefaultHazardSprite(mechanic: GameSpecMechanic, env: GameSpecEnvironment): GameSpecHazardSprite {
  if (mechanic === 'road_racer') return 'police';
  if (mechanic === 'lane_runner') return 'car';
  if (mechanic === 'sky_dodge') return env === 'ocean' ? 'octopus' : env === 'space' ? 'meteor' : 'eagle';
  if (mechanic === 'tap_fly') return 'pillar';
  if (env === 'ocean') return 'shark';
  if (env === 'space') return 'meteor';
  if (env === 'volcano') return 'fireball';
  return 'drone';
}

function inferDefaultTargetSprite(env: GameSpecEnvironment, mechanic: GameSpecMechanic): GameSpecTargetSprite {
  if (mechanic === 'road_racer') return 'bolt';
  if (env === 'jungle' || env === 'sky') return 'fruit';
  if (env === 'space') return 'star';
  if (env === 'ocean') return 'gem';
  return 'coin';
}

function inferDefaultGoalSprite(mechanic: GameSpecMechanic, env: GameSpecEnvironment): GameSpecTargetSprite {
  if (mechanic === 'tile_maze') return env === 'meadow' ? 'nest' : 'flag';
  return 'flag';
}

/**
 * Strictly validates and clamps any untrusted object into a playable GameSpecV1.
 */
export function validateAndNormalizeGameSpec(
  raw: unknown,
  fallbackAuthor = 'Creator'
): GameSpecV1 {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const mechanic = pickOne<GameSpecMechanic>(obj.mechanic, VALID_MECHANICS, 'dodge_collect');
  const defaultMeta = MECHANIC_META[mechanic];

  const rawTheme = (obj.theme && typeof obj.theme === 'object' ? obj.theme : {}) as Record<string, unknown>;
  const rawVisuals = (obj.visuals && typeof obj.visuals === 'object' ? obj.visuals : {}) as Record<string, unknown>;
  const rawAbilities = (obj.abilities && typeof obj.abilities === 'object' ? obj.abilities : {}) as Record<string, unknown>;
  const rawPlayer = (obj.player && typeof obj.player === 'object' ? obj.player : {}) as Record<string, unknown>;
  const rawPhysics = (obj.physics && typeof obj.physics === 'object' ? obj.physics : {}) as Record<string, unknown>;
  const rawSpawner = (obj.spawner && typeof obj.spawner === 'object' ? obj.spawner : {}) as Record<string, unknown>;
  const rawScoring = (obj.scoring && typeof obj.scoring === 'object' ? obj.scoring : {}) as Record<string, unknown>;
  const rawControls = (obj.controls && typeof obj.controls === 'object' ? obj.controls : {}) as Record<string, unknown>;

  const title = safeStr(obj.title, 40, 'Custom Arcade');
  const tagline = safeStr(obj.tagline, 90, defaultMeta.shortDesc);

  const style = pickOne<GameSpecThemeStyle>(
    rawTheme.style,
    VALID_STYLES,
    mechanic === 'sky_dodge' || mechanic === 'tile_maze' || mechanic === 'platformer'
      ? 'daylight'
      : 'neon'
  );
  const shape = pickOne<GameSpecPlayerShape>(
    rawPlayer.shape,
    VALID_SHAPES,
    mechanic === 'brick_breaker' ? 'paddle' : mechanic === 'arena_shooter' ? 'ship' : 'orb'
  );

  const environment = pickOne<GameSpecEnvironment>(
    rawVisuals.environment,
    VALID_ENVIRONMENTS,
    inferDefaultEnvironment(style, mechanic)
  );
  const playerSprite = pickOne<GameSpecPlayerSprite>(
    rawVisuals.playerSprite,
    VALID_PLAYER_SPRITES,
    inferDefaultPlayerSprite(shape, mechanic)
  );
  const hazardSprite = pickOne<GameSpecHazardSprite>(
    rawVisuals.hazardSprite,
    VALID_HAZARD_SPRITES,
    inferDefaultHazardSprite(mechanic, environment)
  );
  const targetSprite = pickOne<GameSpecTargetSprite>(
    rawVisuals.targetSprite,
    VALID_TARGET_SPRITES,
    inferDefaultTargetSprite(environment, mechanic)
  );
  const goalSprite = pickOne<GameSpecTargetSprite>(
    rawVisuals.goalSprite,
    VALID_TARGET_SPRITES,
    inferDefaultGoalSprite(mechanic, environment)
  );
  const hazardMode = pickOne<GameSpecHazardMode>(
    rawVisuals.hazardMode,
    VALID_HAZARD_MODES,
    mechanic === 'tap_fly' ? 'gates' : 'enemies'
  );

  const defaultBgTop =
    environment === 'sky'
      ? '#2998E8'
      : environment === 'meadow'
      ? '#2E7D32'
      : environment === 'city'
      ? '#0B1026'
      : '#080D1F';
  const defaultBgBottom =
    environment === 'sky'
      ? '#A6E1FA'
      : environment === 'meadow'
      ? '#1B5E20'
      : environment === 'city'
      ? '#1D183B'
      : '#121D3A';
  const defaultGridOpacity = environment === 'cyber' || environment === 'retro' ? 0.14 : 0;

  let mazeSize = Math.round(clampNum(rawAbilities.mazeSize, 7, 15, 9));
  if (mazeSize % 2 === 0) mazeSize = Math.min(15, mazeSize + 1);

  const defaultGravity =
    mechanic === 'platformer' ? 1150 : mechanic === 'tap_fly' ? 840 : 0;

  return {
    version: 1,
    id: safeStr(obj.id, 48, generateGameSpecId()).replace(/[^a-zA-Z0-9_-]/g, ''),
    title,
    tagline,
    author: safeStr(obj.author, 24, fallbackAuthor),
    createdAt: clampNum(obj.createdAt, 1600000000000, 4102444800000, Date.now()),
    seed: Math.floor(clampNum(obj.seed, 1, 2147483647, hashPromptSeed(`${title}:${mechanic}`))),
    mechanic,
    theme: {
      bgTop: safeHex(rawTheme.bgTop, defaultBgTop),
      bgBottom: safeHex(rawTheme.bgBottom, defaultBgBottom),
      accent: safeHex(rawTheme.accent, '#38BDF8'),
      playerColor: safeHex(rawTheme.playerColor, '#38BDF8'),
      targetColor: safeHex(rawTheme.targetColor, '#FACC15'),
      hazardColor: safeHex(rawTheme.hazardColor, '#FB7185'),
      gridOpacity: clampNum(rawTheme.gridOpacity, 0, 0.35, defaultGridOpacity),
      style,
    },
    visuals: {
      environment,
      playerSprite,
      playerSecondaryColor: safeHex(rawVisuals.playerSecondaryColor, safeHex(rawTheme.accent, '#FACC15')),
      hazardSprite,
      hazardSecondaryColor: safeHex(rawVisuals.hazardSecondaryColor, '#F8FAFC'),
      targetSprite,
      goalSprite,
      hazardMode,
      biomeAtmosphere: pickOne<GameSpecBiomeAtmosphere>(
        rawVisuals.biomeAtmosphere,
        ['default', 'clear', 'stars', 'bubbles', 'embers', 'snow', 'petals', 'rain', 'neon_grid'],
        'default'
      ),
      playerRig: sanitizeVectorRig(rawVisuals.playerRig),
      hazardRig: sanitizeVectorRig(rawVisuals.hazardRig),
      targetRig: sanitizeVectorRig(rawVisuals.targetRig),
      goalRig: sanitizeVectorRig(rawVisuals.goalRig),
      playerSpriteSheet: sanitizeSpriteSheet(rawVisuals.playerSpriteSheet),
      hazardSpriteSheet: sanitizeSpriteSheet(rawVisuals.hazardSpriteSheet),
    },
    abilities: {
      nitroBoost:
        typeof rawAbilities.nitroBoost === 'boolean'
          ? rawAbilities.nitroBoost
          : mechanic === 'road_racer',
      doubleJump:
        typeof rawAbilities.doubleJump === 'boolean'
          ? rawAbilities.doubleJump
          : mechanic === 'platformer',
      mazeKeys: Boolean(rawAbilities.mazeKeys),
      patrolEnemies:
        typeof rawAbilities.patrolEnemies === 'boolean'
          ? rawAbilities.patrolEnemies
          : mechanic === 'platformer',
      mazeSize,
      raceDistance: Math.round(clampNum(rawAbilities.raceDistance, 800, 4500, 1800)),
    },
    player: {
      shape,
      size: Math.round(clampNum(rawPlayer.size, 12, 30, 19)),
      speed: Math.round(clampNum(rawPlayer.speed, 160, 620, 360)),
      lives: Math.round(clampNum(rawPlayer.lives, 1, 5, 3)),
    },
    physics: {
      gravity: Math.round(clampNum(rawPhysics.gravity, 0, 1500, defaultGravity)),
      drag: Number(clampNum(rawPhysics.drag, 0.75, 1, 0.92).toFixed(2)),
      bounce: Number(clampNum(rawPhysics.bounce, 0.1, 1.15, mechanic === 'brick_breaker' ? 1 : 0.5).toFixed(2)),
      speedScale: Number(clampNum(rawPhysics.speedScale, 0.65, 1.75, 1.0).toFixed(2)),
    },
    spawner: {
      targetRate: Number(clampNum(rawSpawner.targetRate, 0.4, 3.5, 1.3).toFixed(2)),
      hazardRate: Number(clampNum(rawSpawner.hazardRate, 0.4, 4.0, 1.4).toFixed(2)),
      hazardSpeed: Math.round(clampNum(rawSpawner.hazardSpeed, 90, 460, 215)),
      maxHazards: Math.round(clampNum(rawSpawner.maxHazards, 3, 24, 11)),
      pattern: pickOne<GameSpecSpawnPattern>(
        rawSpawner.pattern,
        VALID_PATTERNS,
        mechanic === 'lane_runner' || mechanic === 'road_racer'
          ? 'lanes'
          : mechanic === 'brick_breaker' || mechanic === 'tile_maze'
          ? 'grid'
          : mechanic === 'arena_shooter'
          ? 'radial'
          : mechanic === 'sky_dodge'
          ? 'waves'
          : 'rain'
      ),
    },
    scoring: {
      targetPoints: Math.round(clampNum(rawScoring.targetPoints, 10, 500, 100)),
      streakBonus: Math.round(clampNum(rawScoring.streakBonus, 0, 150, 25)),
      winScore: Math.round(
        clampNum(
          rawScoring.winScore,
          0,
          50000,
          mechanic === 'tile_maze' || mechanic === 'road_racer' || mechanic === 'platformer'
            ? 0
            : 2500
        )
      ),
      timeLimitSec: Math.round(clampNum(rawScoring.timeLimitSec, 0, 180, 0)),
    },
    controls: {
      gestureLabel: safeStr(rawControls.gestureLabel, 30, defaultMeta.defaultGesture),
    },
    audio: (() => {
      const rawAudio = (obj.audio ?? {}) as Record<string, unknown>;
      return {
        musicProfile: pickOne<GameSpecAudioProfile>(
          rawAudio.musicProfile,
          VALID_AUDIO_PROFILES,
          'auto'
        ),
        tempoScale: Number(clampNum(rawAudio.tempoScale, 0.85, 1.25, 1.0).toFixed(2)),
        sfxIntensity: pickOne<GameSpecSfxIntensity>(
          rawAudio.sfxIntensity,
          VALID_SFX_INTENSITIES,
          'arcade'
        ),
        synthWave: pickOne<GameSpecSynthWave>(
          rawAudio.synthWave,
          ['default', 'sine', 'triangle', 'sawtooth', 'square'],
          'default'
        ),
        reverbMix:
          typeof rawAudio.reverbMix === 'number' && Number.isFinite(rawAudio.reverbMix)
            ? Number(clampNum(rawAudio.reverbMix, 0, 0.6, 0.26).toFixed(2))
            : undefined,
        audioTier: pickOne<GameSpecAudioTier>(
          rawAudio.audioTier,
          VALID_AUDIO_TIERS,
          'procedural'
        ),
      };
    })(),
    rules: (() => {
      if (!Array.isArray(obj.rules)) return [];
      const validTriggers: readonly GameSpecRuleTrigger[] = [
        'on_collect',
        'on_streak',
        'every_n_sec',
        'on_near_miss',
        'on_damage',
      ];
      const validEffects: readonly GameSpecRuleEffect[] = [
        'freeze_hazards',
        'grant_shield',
        'speed_surge',
        'magnet_pull',
        'slow_mo',
        'score_burst',
      ];
      const out: GameSpecRule[] = [];
      for (const item of obj.rules.slice(0, 4)) {
        if (!item || typeof item !== 'object') continue;
        const r = item as Record<string, unknown>;
        const when = pickOne<GameSpecRuleTrigger>(r.when, validTriggers, 'on_streak');
        const effect = pickOne<GameSpecRuleEffect>(r.effect, validEffects, 'freeze_hazards');
        const meta = RULE_TRIGGER_META[when];
        const threshold = Math.round(clampNum(r.threshold, meta.min, meta.max, meta.defaultThreshold));
        const durationSec = Number(clampNum(r.durationSec, 1.5, 10, 4).toFixed(1));
        const cooldownSec = Number(clampNum(r.cooldownSec, 2, 20, 6).toFixed(1));
        const fallbackLabel = `${meta.label} (${threshold}) → ${RULE_EFFECT_META[effect].label}`;
        out.push({
          id: safeStr(r.id, 32, `rule_${out.length + 1}`).replace(/[^a-zA-Z0-9_-]/g, ''),
          when,
          threshold,
          effect,
          durationSec,
          cooldownSec,
          label: safeStr(r.label, 48, fallbackLabel),
        });
      }
      return out;
    })(),
    powerups: (() => {
      const rawPu = (obj.powerups && typeof obj.powerups === 'object'
        ? obj.powerups
        : {}) as Record<string, unknown>;
      const validKinds: readonly GameSpecPowerUpKind[] = [
        'shield',
        'magnet',
        'slow_mo',
        'freeze',
        'speed_surge',
      ];
      const enabled = Boolean(rawPu.enabled);
      const rawTypes = Array.isArray(rawPu.types) ? rawPu.types : [];
      const types: GameSpecPowerUpKind[] = [];
      for (const t of rawTypes) {
        if (typeof t === 'string' && (validKinds as readonly string[]).includes(t)) {
          const k = t as GameSpecPowerUpKind;
          if (!types.includes(k)) types.push(k);
        }
      }
      return {
        enabled,
        types: types.length > 0 ? types : ['shield', 'magnet'],
        spawnIntervalSec: Number(clampNum(rawPu.spawnIntervalSec, 6, 25, 11).toFixed(1)),
        durationSec: Number(clampNum(rawPu.durationSec, 3, 10, 5.5).toFixed(1)),
      };
    })(),
    secondaryEnemy: (() => {
      const rawSec = (obj.secondaryEnemy && typeof obj.secondaryEnemy === 'object'
        ? obj.secondaryEnemy
        : null) as Record<string, unknown> | null;
      if (!rawSec || !rawSec.enabled) return undefined;
      const validBehaviors: readonly GameSpecEnemyBehavior[] = [
        'chaser',
        'bouncer',
        'ambush',
        'sniper',
        'patrol',
      ];
      return {
        enabled: true,
        name: safeStr(rawSec.name, 32, 'Elite Rival'),
        sprite: pickOne<GameSpecHazardSprite>(rawSec.sprite, VALID_HAZARD_SPRITES, 'drone'),
        color: safeHex(rawSec.color, '#F97316'),
        secondaryColor: safeHex(rawSec.secondaryColor, '#FDE047'),
        rig: sanitizeVectorRig(rawSec.rig),
        behavior: pickOne<GameSpecEnemyBehavior>(rawSec.behavior, validBehaviors, 'chaser'),
        speedScale: Number(clampNum(rawSec.speedScale, 0.65, 1.5, 1.05).toFixed(2)),
        spawnShare: Number(clampNum(rawSec.spawnShare, 0.15, 0.55, 0.35).toFixed(2)),
      };
    })(),
  };
}

/**
 * Deterministic instant template synthesizer (zero API calls required).
 * Parses mechanic (including maze, 2D road racer, platformer, sky/swim flyer),
 * character sprites, environment, pacing, palette, and lives keywords.
 */
export function buildTemplateGameSpecFromPrompt(
  prompt: string,
  author = 'Player'
): GameSpecV1 {
  const lower = prompt.toLowerCase();

  let mechanic: GameSpecMechanic = 'dodge_collect';
  if (/maze|labyrinth|puzzle|nest|exit|start to|key.*door|path/.test(lower)) {
    mechanic = 'tile_maze';
  } else if (/need for speed|drift|nitro|highway|racer|racing|circuit|police|street race|car/.test(lower)) {
    mechanic = 'road_racer';
  } else if (/platform|jump|mario|ledge|hop|flag|climb/.test(lower)) {
    mechanic = 'platformer';
  } else if (/brick|paddle|breakout|pong|bounce|block/.test(lower)) {
    mechanic = 'brick_breaker';
  } else if (/shoot|laser|blast|swarm|zombie|alien|invader|horde|bullet/.test(lower)) {
    mechanic = 'arena_shooter';
  } else if (/pipe|flappy|tunnel|pillar|gate/.test(lower)) {
    mechanic = 'tap_fly';
  } else if (/fly|flying|soar|swim|ocean|starfish|octopus|parrot|bird|eagle|dragon|jet|plane|wing|sky|cloud/.test(lower)) {
    mechanic = 'sky_dodge';
  } else if (/lane|runner|subway|sprint|track|traffic/.test(lower)) {
    mechanic = 'lane_runner';
  } else if (/flick|sling|golf|aim|archery|target|cannon|ricochet/.test(lower)) {
    mechanic = 'target_flick';
  }

  let environment: GameSpecEnvironment = 'cyber';
  let theme: GameSpecTheme = {
    bgTop: '#070D21',
    bgBottom: '#131E3E',
    accent: '#38BDF8',
    playerColor: '#38BDF8',
    targetColor: '#FACC15',
    hazardColor: '#FB7185',
    gridOpacity: 0.14,
    style: 'neon',
  };

  if (/duck|meadow|pond|farm|garden|nest|bunny|frog/.test(lower)) {
    environment = 'meadow';
    theme = {
      bgTop: '#2E7D32',
      bgBottom: '#1B5E20',
      accent: '#FACC15',
      playerColor: '#FDE047',
      targetColor: '#F59E0B',
      hazardColor: '#EA580C',
      gridOpacity: 0,
      style: 'daylight',
    };
  } else if (/need for speed|city|highway|street|police|drift|midnight|asphalt|car/.test(lower)) {
    environment = 'city';
    theme = {
      bgTop: '#0B1026',
      bgBottom: '#1D183B',
      accent: '#06B6D4',
      playerColor: '#EF4444',
      targetColor: '#38BDF8',
      hazardColor: '#2563EB',
      gridOpacity: 0,
      style: 'neon',
    };
  } else if (/ocean|sea|fish|shark|starfish|octopus|whale|swim|underwater|coral|reef/.test(lower)) {
    environment = 'ocean';
    theme = {
      bgTop: '#0B5E86',
      bgBottom: '#05283D',
      accent: '#38BDF8',
      playerColor: '#FB923C',
      targetColor: '#FDE047',
      hazardColor: '#A855F7',
      gridOpacity: 0,
      style: 'minimal',
    };
  } else if (/parrot|jungle|tropical|rainforest|forest|emerald|leaf/.test(lower)) {
    environment = 'jungle';
    theme = {
      bgTop: '#1E88C7',
      bgBottom: '#65C47C',
      accent: '#FACC15',
      playerColor: '#16C75B',
      targetColor: '#F59E0B',
      hazardColor: '#5B371E',
      gridOpacity: 0,
      style: 'daylight',
    };
  } else if (/sky|cloud|bird|eagle|hawk|falcon|fly|soar|sunny/.test(lower)) {
    environment = 'sky';
    theme = {
      bgTop: '#2998E8',
      bgBottom: '#A6E1FA',
      accent: '#FACC15',
      playerColor: '#22C55E',
      targetColor: '#F59E0B',
      hazardColor: '#5C3A21',
      gridOpacity: 0,
      style: 'daylight',
    };
  } else if (/lava|magma|fire|volcano|inferno|dragon/.test(lower)) {
    environment = 'volcano';
    theme = {
      bgTop: '#24090B',
      bgBottom: '#591616',
      accent: '#F97316',
      playerColor: '#FDE047',
      targetColor: '#38BDF8',
      hazardColor: '#EF4444',
      gridOpacity: 0,
      style: 'neon',
    };
  } else if (/desert|sand|dune|egypt|canyon|sunset/.test(lower)) {
    environment = 'desert';
    theme = {
      bgTop: '#D97706',
      bgBottom: '#FDE68A',
      accent: '#EA580C',
      playerColor: '#0284C7',
      targetColor: '#FACC15',
      hazardColor: '#7C2D12',
      gridOpacity: 0,
      style: 'daylight',
    };
  } else if (/space|galaxy|star|meteor|asteroid|rocket|planet|alien/.test(lower)) {
    environment = 'space';
    theme = {
      bgTop: '#050816',
      bgBottom: '#111B3C',
      accent: '#38BDF8',
      playerColor: '#38BDF8',
      targetColor: '#FACC15',
      hazardColor: '#FB7185',
      gridOpacity: 0,
      style: 'space',
    };
  } else if (/retro|pixel|8-bit|arcade|synth/.test(lower)) {
    environment = 'retro';
    theme = {
      bgTop: '#0E0922',
      bgBottom: '#1D1242',
      accent: '#22D3EE',
      playerColor: '#4ADE80',
      targetColor: '#FACC15',
      hazardColor: '#F43F5E',
      gridOpacity: 0.2,
      style: 'retro',
    };
  }

  let playerSprite: GameSpecPlayerSprite = inferDefaultPlayerSprite('orb', mechanic);
  let playerSecondaryColor = theme.accent;
  if (/duck/.test(lower)) {
    playerSprite = 'duck';
    playerSecondaryColor = '#F97316';
  } else if (/parrot|macaw/.test(lower)) {
    playerSprite = 'parrot';
    playerSecondaryColor = '#EF4444';
  } else if (/starfish/.test(lower)) {
    playerSprite = 'starfish';
    playerSecondaryColor = '#FED7AA';
  } else if (/bird|owl|sparrow|pigeon|robin|crow/.test(lower)) {
    playerSprite = 'bird';
    playerSecondaryColor = '#FACC15';
  } else if (/dragon/.test(lower)) {
    playerSprite = 'dragon';
    playerSecondaryColor = '#F97316';
  } else if (/jet|plane|fighter/.test(lower)) {
    playerSprite = 'jet';
    playerSecondaryColor = '#E0F2FE';
  } else if (/rocket|spaceship|ship/.test(lower)) {
    playerSprite = 'rocket';
    playerSecondaryColor = '#F97316';
  } else if (/fish|dolphin|turtle|diver|sub/.test(lower)) {
    playerSprite = 'fish';
    playerSecondaryColor = '#FEF08A';
  } else if (/car|racer|need for speed|drift|coupe|supercar/.test(lower)) {
    playerSprite = 'car';
    playerSecondaryColor = '#F8FAFC';
  } else if (/wizard|mage|witch/.test(lower)) {
    playerSprite = 'wizard';
    playerSecondaryColor = '#C084FC';
  } else if (/hero|knight|ninja|super/.test(lower)) {
    playerSprite = 'hero';
    playerSecondaryColor = '#EF4444';
  }

  let hazardSprite: GameSpecHazardSprite = inferDefaultHazardSprite(mechanic, environment);
  let hazardSecondaryColor = '#F8FAFC';
  if (/octopus|squid|kraken/.test(lower)) {
    hazardSprite = 'octopus';
    hazardSecondaryColor = '#F472B6';
  } else if (/police|cop|cruiser/.test(lower)) {
    hazardSprite = 'police';
    hazardSecondaryColor = '#F43F5E';
  } else if (/eagle|hawk|falcon|vulture/.test(lower)) {
    hazardSprite = 'eagle';
    hazardSecondaryColor = '#F8FAFC';
  } else if (/shark|whale|piranha/.test(lower)) {
    hazardSprite = 'shark';
    hazardSecondaryColor = '#E2E8F0';
  } else if (/missile|torpedo/.test(lower)) {
    hazardSprite = 'missile';
    hazardSecondaryColor = '#F97316';
  } else if (/meteor|asteroid|rock/.test(lower)) {
    hazardSprite = 'meteor';
    hazardSecondaryColor = '#9A3412';
  } else if (/fire|fireball|flame|lava/.test(lower)) {
    hazardSprite = 'fireball';
    hazardSecondaryColor = '#FDE047';
  } else if (/ghost|spirit|phantom/.test(lower)) {
    hazardSprite = 'ghost';
    hazardSecondaryColor = '#E2E8F0';
  } else if (/drone|robot|alien|ufo/.test(lower)) {
    hazardSprite = 'drone';
    hazardSecondaryColor = '#FDE047';
  } else if (/pipe|pillar|wall/.test(lower)) {
    hazardSprite = 'pillar';
    hazardSecondaryColor = '#FCA5A5';
  }

  const targetSprite: GameSpecTargetSprite =
    /key/.test(lower)
      ? 'key'
      : /feather/.test(lower)
      ? 'feather'
      : /fruit|mango|berry|apple|seed/.test(lower)
      ? 'fruit'
      : /gem|pearl|crystal|diamond/.test(lower)
      ? 'gem'
      : /star/.test(lower)
      ? 'star'
      : /nitro|bolt|energy/.test(lower)
      ? 'bolt'
      : inferDefaultTargetSprite(environment, mechanic);

  const goalSprite: GameSpecTargetSprite = /nest|home/.test(lower) ? 'nest' : 'flag';

  const fast = /fast|turbo|chaos|hyper|hard|insane|speed|nitro/.test(lower);
  const chill = /chill|slow|easy|relax|casual|calm|small/.test(lower);
  const livesMatch = lower.match(/\b([1-5])\s*(?:lives|life|hearts|hp)\b/);
  const lives = livesMatch ? Number(livesMatch[1]) : chill ? 4 : fast ? 2 : 3;

  const words = prompt
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(
      (w) =>
        w.length > 2 &&
        !/^(make|build|create|game|where|with|that|the|and|for|you|your|who|from|into|have|own|version)$/.test(
          w.toLowerCase()
        )
    );
  const titleWords = words
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  const title = titleWords.length > 0 ? titleWords.join(' ') : `${MECHANIC_META[mechanic].label}`;

  return validateAndNormalizeGameSpec(
    {
      version: 1,
      id: generateGameSpecId(),
      title,
      tagline: prompt.trim().slice(0, 86) || MECHANIC_META[mechanic].shortDesc,
      author,
      createdAt: Date.now(),
      seed: hashPromptSeed(prompt || title),
      mechanic,
      theme,
      visuals: {
        environment,
        playerSprite,
        playerSecondaryColor,
        hazardSprite,
        hazardSecondaryColor,
        targetSprite,
        goalSprite,
        hazardMode: mechanic === 'tap_fly' ? 'gates' : 'enemies',
      },
      abilities: {
        nitroBoost: mechanic === 'road_racer' || /nitro|boost/.test(lower),
        doubleJump: mechanic === 'platformer',
        mazeKeys: /key|lock|gate/.test(lower),
        patrolEnemies: /fox|enemy|guard|patrol|monster|shark/.test(lower) || mechanic === 'platformer',
        mazeSize: /small|tiny|mini/.test(lower) ? 7 : /big|large|huge/.test(lower) ? 13 : 9,
        raceDistance: fast ? 2200 : 1600,
      },
      player: {
        shape:
          mechanic === 'brick_breaker'
            ? 'paddle'
            : mechanic === 'arena_shooter' || /ship|rocket|space/.test(lower)
            ? 'ship'
            : mechanic === 'lane_runner' || mechanic === 'road_racer'
            ? 'cube'
            : 'orb',
        size: 19,
        speed: fast ? 430 : chill ? 310 : 370,
        lives,
      },
      physics: {
        gravity: mechanic === 'platformer' ? 1150 : mechanic === 'tap_fly' ? 840 : 0,
        drag: 0.92,
        bounce: mechanic === 'brick_breaker' ? 1 : 0.5,
        speedScale: fast ? 1.25 : chill ? 0.85 : 1.0,
      },
      spawner: {
        targetRate: 1.35,
        hazardRate: fast ? 2.0 : chill ? 1.0 : 1.45,
        hazardSpeed: fast ? 285 : chill ? 165 : 225,
        maxHazards: fast ? 13 : chill ? 7 : 10,
        pattern:
          mechanic === 'lane_runner' || mechanic === 'road_racer'
            ? 'lanes'
            : mechanic === 'brick_breaker' || mechanic === 'tile_maze'
            ? 'grid'
            : mechanic === 'arena_shooter'
            ? 'radial'
            : mechanic === 'sky_dodge'
            ? 'waves'
            : 'rain',
      },
      scoring: {
        targetPoints: 100,
        streakBonus: 25,
        winScore: mechanic === 'tile_maze' || mechanic === 'road_racer' || mechanic === 'platformer' ? 0 : 2500,
        timeLimitSec: 0,
      },
      controls: {
        gestureLabel: MECHANIC_META[mechanic].defaultGesture,
      },
      audio: {
        musicProfile: 'auto',
        tempoScale: fast ? 1.12 : chill ? 0.92 : 1.0,
        sfxIntensity: fast ? 'punchy' : chill ? 'subtle' : 'arcade',
        audioTier: 'procedural',
      },
    },
    author
  );
}

const STORAGE_KEY = 'gamepad_ai_gamespecs_v1';

export function loadMyGameSpecs(): GameSpecV1[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 30).map((item) => validateAndNormalizeGameSpec(item));
  } catch {
    return [];
  }
}

export function saveMyGameSpec(spec: GameSpecV1): GameSpecV1[] {
  const normalized = validateAndNormalizeGameSpec(spec);
  if (typeof window === 'undefined') return [normalized];
  const existing = loadMyGameSpecs().filter((s) => s.id !== normalized.id);
  const next = [normalized, ...existing].slice(0, 30);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function deleteMyGameSpec(id: string): GameSpecV1[] {
  if (typeof window === 'undefined') return [];
  const next = loadMyGameSpecs().filter((s) => s.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota issues
  }
  return next;
}

export function encodeGameSpecForUrl(spec: GameSpecV1): string {
  const json = JSON.stringify(validateAndNormalizeGameSpec(spec));
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeGameSpecFromUrl(search: string): GameSpecV1 | null {
  try {
    const params = new URLSearchParams(search);
    const token = params.get('game_spec');
    if (!token || token.length > 9000) return null;
    const base64 = token.replace(/-/g, '+').replace(/_/g, '/');
    const pad = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
    const bin = atob(base64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return validateAndNormalizeGameSpec(JSON.parse(json));
  } catch {
    return null;
  }
}

export function clearGameSpecQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('game_spec')) return;
    url.searchParams.delete('game_spec');
    window.history.replaceState({}, '', url.pathname + url.search + url.hash);
  } catch {
    // Ignore history errors
  }
}

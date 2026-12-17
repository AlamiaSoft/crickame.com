/**
 * Portable GameSpec (.gamespec.json) & Modular Asset (.arcade-asset.json) Codec
 *
 * Empowers creators to customize, save, export, import, and remix both complete games
 * and individual game building blocks:
 *   - world : Backdrop sky/ground gradients, environment biome, accent & style
 *   - actor : Hero/enemy/goal sprite, primary & secondary colors, and custom Vector Rig
 *   - audio : Procedural Web Audio soundtrack profile, tempo scale & SFX intensity
 *
 * All imported payloads are strictly validated and clamped (max 64 KB, zero executable code).
 */
import {
  type GameSpecAudioConfig,
  type GameSpecAudioProfile,
  type GameSpecBiomeAtmosphere,
  type GameSpecEnvironment,
  type GameSpecHazardSprite,
  type GameSpecPlayerSprite,
  type GameSpecPowerUpConfig,
  type GameSpecRule,
  type GameSpecSfxIntensity,
  type GameSpecSynthWave,
  type GameSpecTargetSprite,
  type GameSpecThemeStyle,
  type GameSpecV1,
  sanitizeSpriteSheet,
  type SpriteSheetConfig,
  validateAndNormalizeGameSpec,
  type VectorRigPart,
} from './gameSpec';
import { verifyAndRepairGameSpec } from './gameSpecVerifier';
import type { StudioWorldSpec } from '../studio-factory/types';
import { sanitizeStudioWorldSpec, worldSpecToV1WorldPayload } from '../studio-factory/world-spec';

export type TemplateKind = 'user' | 'community' | 'system';
export type ArcadeAssetType = 'world' | 'actor' | 'audio' | 'rule';
export type ActorAssetRole = 'hero' | 'enemy' | 'goal';

export interface WorldAssetPayload {
  environment: GameSpecEnvironment;
  bgTop: string;
  bgBottom: string;
  accent: string;
  gridOpacity: number;
  style: GameSpecThemeStyle;
  biomeAtmosphere?: GameSpecBiomeAtmosphere;
  worldSpec?: StudioWorldSpec;
}

export interface ActorAssetPayload {
  role: ActorAssetRole;
  sprite: GameSpecPlayerSprite | GameSpecHazardSprite | GameSpecTargetSprite;
  primaryColor: string;
  secondaryColor: string;
  rig?: VectorRigPart[];
  spriteSheet?: SpriteSheetConfig;
}

export interface AudioAssetPayload {
  musicProfile: GameSpecAudioProfile;
  tempoScale: number;
  sfxIntensity: GameSpecSfxIntensity;
  synthWave?: GameSpecSynthWave;
  reverbMix?: number;
}

export interface RuleAssetPayload {
  rules: GameSpecRule[];
  powerups: GameSpecPowerUpConfig;
}

export type ArcadeAssetPayload =
  | WorldAssetPayload
  | ActorAssetPayload
  | AudioAssetPayload
  | RuleAssetPayload;

export interface ArcadeAssetRecord {
  id: string;
  slug: string;
  assetType: ArcadeAssetType;
  name: string;
  description: string;
  author: string;
  templateKind: TemplateKind;
  parentAssetId?: string | null;
  usageCount: number;
  createdAt: number;
  updatedAt: number;
  payload: ArcadeAssetPayload;
}

export interface ArcadeGameRecord {
  id: string;
  slug: string;
  title: string;
  author: string;
  mechanic: GameSpecV1['mechanic'];
  environment: GameSpecEnvironment;
  templateKind: TemplateKind;
  parentGameId?: string | null;
  visibility: 'public' | 'unlisted';
  playCount: number;
  remixCount: number;
  createdAt: number;
  updatedAt: number;
  spec: GameSpecV1;
}

export interface ExportedGameBundle {
  format: 'gamepad-gamespec';
  schemaVersion: 2;
  exportedAt: string;
  templateKind: TemplateKind;
  spec: GameSpecV1;
}

export interface ExportedAssetBundle {
  format: 'gamepad-arcade-asset';
  schemaVersion: 2;
  exportedAt: string;
  asset: ArcadeAssetRecord;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{2,47}$/;

function safeHex(val: unknown, fallback: string): string {
  return typeof val === 'string' && HEX_RE.test(val.trim()) ? val.trim().toUpperCase() : fallback;
}

function safeText(val: unknown, max: number, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[\r\n\t]+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, max) : fallback;
}

export function slugifyName(input: string, prefix = 'item'): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || prefix}-${suffix}`;
}

export function isValidSlug(slug: string): boolean {
  return SLUG_RE.test(slug);
}

export function generateAssetId(): string {
  return `ast_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function validateAndNormalizeArcadeAsset(
  raw: unknown,
  fallbackAuthor = 'Player'
): ArcadeAssetRecord {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawType = obj.assetType;
  const assetType: ArcadeAssetType =
    rawType === 'world' || rawType === 'actor' || rawType === 'audio' || rawType === 'rule'
      ? rawType
      : 'world';

  const rawKind = obj.templateKind;
  const templateKind: TemplateKind =
    rawKind === 'system' || rawKind === 'community' || rawKind === 'user' ? rawKind : 'user';

  const name = safeText(obj.name, 40, `Custom ${assetType}`);
  const rawSlug = typeof obj.slug === 'string' ? obj.slug.trim().toLowerCase() : '';
  const slug = isValidSlug(rawSlug) ? rawSlug : slugifyName(name, assetType);
  const rawPayload = (obj.payload && typeof obj.payload === 'object'
    ? obj.payload
    : {}) as Record<string, unknown>;

  let payload: ArcadeAssetPayload;
  if (assetType === 'world') {
    const cleanWorld = rawPayload.worldSpec ? sanitizeStudioWorldSpec(rawPayload.worldSpec) : undefined;
    const synced = cleanWorld ? worldSpecToV1WorldPayload(cleanWorld) : undefined;
    // Reuse GameSpec validator for guaranteed valid environment/style/theme bounds
    const probe = validateAndNormalizeGameSpec({
      visuals: {
        environment: synced?.environment ?? rawPayload.environment,
        biomeAtmosphere: synced?.biomeAtmosphere ?? rawPayload.biomeAtmosphere,
      },
      theme: {
        bgTop: synced?.bgTop ?? rawPayload.bgTop,
        bgBottom: synced?.bgBottom ?? rawPayload.bgBottom,
        accent: synced?.accent ?? rawPayload.accent,
        gridOpacity: synced?.gridOpacity ?? rawPayload.gridOpacity,
        style: synced?.style ?? rawPayload.style,
      },
    });
    payload = {
      environment: probe.visuals.environment,
      bgTop: safeHex(synced?.bgTop ?? rawPayload.bgTop, probe.theme.bgTop),
      bgBottom: safeHex(synced?.bgBottom ?? rawPayload.bgBottom, probe.theme.bgBottom),
      accent: safeHex(synced?.accent ?? rawPayload.accent, probe.theme.accent),
      gridOpacity: probe.theme.gridOpacity,
      style: probe.theme.style,
      biomeAtmosphere: probe.visuals.biomeAtmosphere,
      ...(cleanWorld ? { worldSpec: cleanWorld } : {}),
    };
  } else if (assetType === 'actor') {
    const role: ActorAssetRole =
      rawPayload.role === 'enemy' || rawPayload.role === 'goal' ? rawPayload.role : 'hero';
    const probe = validateAndNormalizeGameSpec({
      visuals: {
        playerSprite: role === 'hero' ? rawPayload.sprite : undefined,
        hazardSprite: role === 'enemy' ? rawPayload.sprite : undefined,
        goalSprite: role === 'goal' ? rawPayload.sprite : undefined,
        playerRig: role === 'hero' ? rawPayload.rig : undefined,
        hazardRig: role === 'enemy' ? rawPayload.rig : undefined,
        goalRig: role === 'goal' ? rawPayload.rig : undefined,
      },
    });
    const sprite =
      role === 'hero'
        ? probe.visuals.playerSprite
        : role === 'enemy'
        ? probe.visuals.hazardSprite
        : probe.visuals.goalSprite ?? 'flag';
    const rig =
      role === 'hero'
        ? probe.visuals.playerRig
        : role === 'enemy'
        ? probe.visuals.hazardRig
        : probe.visuals.goalRig;

    payload = {
      role,
      sprite,
      primaryColor: safeHex(rawPayload.primaryColor, '#38BDF8'),
      secondaryColor: safeHex(rawPayload.secondaryColor, '#FACC15'),
      rig,
      spriteSheet: sanitizeSpriteSheet(rawPayload.spriteSheet),
    };
  } else if (assetType === 'audio') {
    const probe = validateAndNormalizeGameSpec({
      audio: {
        musicProfile: rawPayload.musicProfile,
        tempoScale: rawPayload.tempoScale,
        sfxIntensity: rawPayload.sfxIntensity,
        synthWave: rawPayload.synthWave,
        reverbMix: rawPayload.reverbMix,
      },
    });
    const audio: GameSpecAudioConfig = probe.audio ?? {
      musicProfile: 'auto',
      tempoScale: 1.0,
      sfxIntensity: 'arcade',
    };
    payload = {
      musicProfile: audio.musicProfile,
      tempoScale: audio.tempoScale,
      sfxIntensity: audio.sfxIntensity,
      synthWave: audio.synthWave,
      reverbMix: audio.reverbMix,
    };
  } else {
    const probe = validateAndNormalizeGameSpec({
      rules: rawPayload.rules,
      powerups: rawPayload.powerups,
    });
    payload = {
      rules: probe.rules ?? [],
      powerups: probe.powerups ?? {
        enabled: true,
        types: ['shield', 'magnet'],
        spawnIntervalSec: 11,
        durationSec: 5.5,
      },
    };
  }

  const now = Date.now();
  return {
    id: safeText(obj.id, 48, generateAssetId()),
    slug,
    assetType,
    name,
    description: safeText(obj.description, 100, `Reusable ${assetType} asset`),
    author: safeText(obj.author, 28, fallbackAuthor),
    templateKind,
    parentAssetId:
      typeof obj.parentAssetId === 'string' && obj.parentAssetId.trim()
        ? obj.parentAssetId.trim().slice(0, 48)
        : null,
    usageCount:
      typeof obj.usageCount === 'number' && Number.isFinite(obj.usageCount)
        ? Math.max(0, Math.floor(obj.usageCount))
        : 0,
    createdAt:
      typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) ? obj.createdAt : now,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now,
    payload,
  };
}

export function extractWorldAssetFromSpec(
  spec: GameSpecV1,
  name?: string,
  author = 'Player'
): ArcadeAssetRecord {
  return validateAndNormalizeArcadeAsset(
    {
      assetType: 'world',
      name: name?.trim() || `${spec.title} World`,
      description: `${spec.visuals.environment} palette & backdrop`,
      author,
      templateKind: 'user',
      payload: {
        environment: spec.visuals.environment,
        bgTop: spec.theme.bgTop,
        bgBottom: spec.theme.bgBottom,
        accent: spec.theme.accent,
        gridOpacity: spec.theme.gridOpacity,
        style: spec.theme.style,
        biomeAtmosphere: spec.visuals.biomeAtmosphere,
      },
    },
    author
  );
}

export function extractActorAssetFromSpec(
  spec: GameSpecV1,
  role: ActorAssetRole,
  name?: string,
  author = 'Player'
): ArcadeAssetRecord {
  const sprite =
    role === 'hero'
      ? spec.visuals.playerSprite
      : role === 'enemy'
      ? spec.visuals.hazardSprite
      : spec.visuals.goalSprite ?? spec.visuals.targetSprite;
  const primaryColor =
    role === 'hero'
      ? spec.theme.playerColor
      : role === 'enemy'
      ? spec.theme.hazardColor
      : spec.theme.targetColor;
  const secondaryColor =
    role === 'hero'
      ? spec.visuals.playerSecondaryColor
      : role === 'enemy'
      ? spec.visuals.hazardSecondaryColor
      : spec.theme.accent;
  const rig =
    role === 'hero'
      ? spec.visuals.playerRig
      : role === 'enemy'
      ? spec.visuals.hazardRig
      : spec.visuals.goalRig;
  const spriteSheet =
    role === 'hero'
      ? spec.visuals.playerSpriteSheet
      : role === 'enemy'
      ? spec.visuals.hazardSpriteSheet
      : undefined;

  return validateAndNormalizeArcadeAsset(
    {
      assetType: 'actor',
      name: name?.trim() || `${spec.title} ${role === 'hero' ? 'Hero' : role === 'enemy' ? 'Foe' : 'Goal'}`,
      description: spriteSheet
        ? `Animated ${role} sprite sheet (${spriteSheet.frames.length} frames)`
        : `Reusable ${role} sprite (${sprite})`,
      author,
      templateKind: 'user',
      payload: {
        role,
        sprite,
        primaryColor,
        secondaryColor,
        rig,
        spriteSheet,
      },
    },
    author
  );
}

export function extractAudioAssetFromSpec(
  spec: GameSpecV1,
  name?: string,
  author = 'Player'
): ArcadeAssetRecord {
  const audio = spec.audio ?? {
    musicProfile: 'auto' as const,
    tempoScale: 1.0,
    sfxIntensity: 'arcade' as const,
  };
  return validateAndNormalizeArcadeAsset(
    {
      assetType: 'audio',
      name: name?.trim() || `${spec.title} Soundtrack`,
      description: `${audio.musicProfile} · ${audio.sfxIntensity} SFX`,
      author,
      templateKind: 'user',
      payload: {
        musicProfile: audio.musicProfile,
        tempoScale: audio.tempoScale,
        sfxIntensity: audio.sfxIntensity,
        synthWave: audio.synthWave,
        reverbMix: audio.reverbMix,
      },
    },
    author
  );
}

export function extractRuleAssetFromSpec(
  spec: GameSpecV1,
  name?: string,
  author = 'Player'
): ArcadeAssetRecord {
  const rules = spec.rules ?? [];
  const powerups = spec.powerups ?? {
    enabled: false,
    types: ['shield', 'magnet'] as const,
    spawnIntervalSec: 11,
    durationSec: 5.5,
  };
  return validateAndNormalizeArcadeAsset(
    {
      assetType: 'rule',
      name: name?.trim() || `${spec.title} Rules`,
      description: `${rules.length} trigger(s) · ${powerups.enabled ? powerups.types.join(', ') : 'no pickups'}`,
      author,
      templateKind: 'user',
      payload: {
        rules,
        powerups,
      },
    },
    author
  );
}

export function applyAssetToGameSpec(spec: GameSpecV1, asset: ArcadeAssetRecord): GameSpecV1 {
  if (asset.assetType === 'world') {
    const w = asset.payload as WorldAssetPayload;
    return validateAndNormalizeGameSpec({
      ...spec,
      visuals: {
        ...spec.visuals,
        environment: w.environment,
        biomeAtmosphere: w.biomeAtmosphere ?? spec.visuals.biomeAtmosphere,
      },
      theme: {
        ...spec.theme,
        bgTop: w.bgTop,
        bgBottom: w.bgBottom,
        accent: w.accent,
        gridOpacity: w.gridOpacity,
        style: w.style,
      },
    });
  }

  if (asset.assetType === 'actor') {
    const a = asset.payload as ActorAssetPayload;
    if (a.role === 'hero') {
      return validateAndNormalizeGameSpec({
        ...spec,
        theme: { ...spec.theme, playerColor: a.primaryColor },
        visuals: {
          ...spec.visuals,
          playerSprite: a.sprite as GameSpecPlayerSprite,
          playerSecondaryColor: a.secondaryColor,
          playerRig: a.rig,
          playerSpriteSheet: a.spriteSheet,
        },
      });
    }
    if (a.role === 'enemy') {
      return validateAndNormalizeGameSpec({
        ...spec,
        theme: { ...spec.theme, hazardColor: a.primaryColor },
        visuals: {
          ...spec.visuals,
          hazardSprite: a.sprite as GameSpecHazardSprite,
          hazardSecondaryColor: a.secondaryColor,
          hazardRig: a.rig,
          hazardSpriteSheet: a.spriteSheet,
        },
      });
    }
    return validateAndNormalizeGameSpec({
      ...spec,
      theme: { ...spec.theme, targetColor: a.primaryColor },
      visuals: {
        ...spec.visuals,
        goalSprite: a.sprite as GameSpecTargetSprite,
        goalRig: a.rig,
      },
    });
  }

  if (asset.assetType === 'audio') {
    const au = asset.payload as AudioAssetPayload;
    return validateAndNormalizeGameSpec({
      ...spec,
      audio: {
        musicProfile: au.musicProfile,
        tempoScale: au.tempoScale,
        sfxIntensity: au.sfxIntensity,
        synthWave: au.synthWave,
        reverbMix: au.reverbMix,
        audioTier: 'procedural',
      },
    });
  }

  const rl = asset.payload as RuleAssetPayload;
  return validateAndNormalizeGameSpec({
    ...spec,
    rules: rl.rules,
    powerups: rl.powerups,
  });
}

export function createExportedGameBundle(
  spec: GameSpecV1,
  templateKind: TemplateKind = 'user'
): ExportedGameBundle {
  return {
    format: 'gamepad-gamespec',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    templateKind,
    spec: verifyAndRepairGameSpec(validateAndNormalizeGameSpec(spec)).spec,
  };
}

export function createExportedAssetBundle(asset: ArcadeAssetRecord): ExportedAssetBundle {
  return {
    format: 'gamepad-arcade-asset',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    asset: validateAndNormalizeArcadeAsset(asset),
  };
}

export type ParsedImportResult =
  | { kind: 'game'; spec: GameSpecV1; templateKind: TemplateKind }
  | { kind: 'asset'; asset: ArcadeAssetRecord };

export function parseImportedJsonFile(
  rawText: string,
  fallbackAuthor = 'Player'
): ParsedImportResult {
  if (rawText.length > 65536) {
    throw new Error('File exceeds the 64 KB safety limit.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON file. Choose a .gamespec.json or .arcade-asset.json export.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Unsupported JSON structure.');
  }
  const obj = parsed as Record<string, unknown>;

  if (obj.format === 'gamepad-arcade-asset' && obj.asset && typeof obj.asset === 'object') {
    return {
      kind: 'asset',
      asset: validateAndNormalizeArcadeAsset(obj.asset, fallbackAuthor),
    };
  }

  if (
    obj.assetType === 'world' ||
    obj.assetType === 'actor' ||
    obj.assetType === 'audio' ||
    obj.assetType === 'rule'
  ) {
    return {
      kind: 'asset',
      asset: validateAndNormalizeArcadeAsset(obj, fallbackAuthor),
    };
  }

  const rawSpec = obj.format === 'gamepad-gamespec' && obj.spec ? obj.spec : obj;
  if (!rawSpec || typeof rawSpec !== 'object') {
    throw new Error('Could not find a valid GameSpec inside this file.');
  }
  const normalized = validateAndNormalizeGameSpec(rawSpec, fallbackAuthor);
  const verified = verifyAndRepairGameSpec(normalized).spec;
  const templateKind: TemplateKind =
    obj.templateKind === 'system' || obj.templateKind === 'community' ? obj.templateKind : 'user';
  return { kind: 'game', spec: verified, templateKind };
}

export function triggerJsonDownload(filename: string, data: unknown): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Built-in System Modular Assets (seeded into local preview store & Cloudflare D1)
 */
export const SYSTEM_ARCADE_ASSETS: ArcadeAssetRecord[] = [
  validateAndNormalizeArcadeAsset({
    id: 'sys_world_ocean',
    slug: 'system-ocean-reef',
    assetType: 'world',
    name: 'Coral Reef Deep',
    description: 'Sunlit turquoise ocean backdrop with deep sea gradient',
    author: 'System',
    templateKind: 'system',
    payload: {
      environment: 'ocean',
      bgTop: '#0B5E86',
      bgBottom: '#05283D',
      accent: '#38BDF8',
      gridOpacity: 0,
      style: 'minimal',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_world_meadow',
    slug: 'system-sunlit-meadow',
    assetType: 'world',
    name: 'Sunlit Meadow',
    description: 'Lush hedge-garden greens for cozy maze & platformer worlds',
    author: 'System',
    templateKind: 'system',
    payload: {
      environment: 'meadow',
      bgTop: '#2E7D32',
      bgBottom: '#1B5E20',
      accent: '#FACC15',
      gridOpacity: 0,
      style: 'daylight',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_world_city',
    slug: 'system-midnight-highway',
    assetType: 'world',
    name: 'Midnight City Neon',
    description: 'Twilight synthwave skyline for 2D road racers',
    author: 'System',
    templateKind: 'system',
    payload: {
      environment: 'city',
      bgTop: '#0B1026',
      bgBottom: '#1D183B',
      accent: '#06B6D4',
      gridOpacity: 0,
      style: 'neon',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_actor_duck',
    slug: 'system-hero-duckling',
    assetType: 'actor',
    name: 'Golden Duckling',
    description: 'Bright yellow meadow duck hero with orange bill',
    author: 'System',
    templateKind: 'system',
    payload: {
      role: 'hero',
      sprite: 'duck',
      primaryColor: '#FDE047',
      secondaryColor: '#F97316',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_actor_starfish',
    slug: 'system-hero-starfish',
    assetType: 'actor',
    name: 'Coral Starfish',
    description: 'Vibrant orange ocean starfish scout',
    author: 'System',
    templateKind: 'system',
    payload: {
      role: 'hero',
      sprite: 'starfish',
      primaryColor: '#FB923C',
      secondaryColor: '#FED7AA',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_actor_police',
    slug: 'system-foe-police',
    assetType: 'actor',
    name: 'Interceptor Cruiser',
    description: 'Flashing siren highway police rival',
    author: 'System',
    templateKind: 'system',
    payload: {
      role: 'enemy',
      sprite: 'police',
      primaryColor: '#2563EB',
      secondaryColor: '#F43F5E',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_audio_synthwave',
    slug: 'system-audio-synthwave',
    assetType: 'audio',
    name: 'Turbo Outrun 132',
    description: 'Punchy midnight synthwave drive at 132 BPM',
    author: 'System',
    templateKind: 'system',
    payload: {
      musicProfile: 'city_synthwave',
      tempoScale: 1.08,
      sfxIntensity: 'punchy',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_audio_ocean',
    slug: 'system-audio-ocean',
    assetType: 'audio',
    name: 'Reef Chill 98',
    description: 'Relaxed aquatic Rhodes & soft bubbles at 98 BPM',
    author: 'System',
    templateKind: 'system',
    payload: {
      musicProfile: 'ocean_chill',
      tempoScale: 0.96,
      sfxIntensity: 'subtle',
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_rule_freeze_streak',
    slug: 'system-rule-freeze-streak',
    assetType: 'rule',
    name: 'Cryo Streak & Shield',
    description: '3× streak freezes enemies + Shield & Freeze power-ups',
    author: 'System',
    templateKind: 'system',
    payload: {
      rules: [
        {
          id: 'r_freeze',
          when: 'on_streak',
          threshold: 3,
          effect: 'freeze_hazards',
          durationSec: 4,
          cooldownSec: 8,
          label: '3× Streak → Freeze Foes',
        },
        {
          id: 'r_hit_slow',
          when: 'on_damage',
          threshold: 1,
          effect: 'slow_mo',
          durationSec: 3,
          cooldownSec: 7,
          label: 'When Hit → Slow Motion',
        },
      ],
      powerups: {
        enabled: true,
        types: ['shield', 'freeze'],
        spawnIntervalSec: 11,
        durationSec: 5.5,
      },
    },
  }),
  validateAndNormalizeArcadeAsset({
    id: 'sys_rule_magnet_rush',
    slug: 'system-rule-magnet-rush',
    assetType: 'rule',
    name: 'Magnet & Turbo Surge',
    description: 'Pickups trigger Magnet pull + Near-miss grants Speed Surge',
    author: 'System',
    templateKind: 'system',
    payload: {
      rules: [
        {
          id: 'r_mag',
          when: 'on_collect',
          threshold: 3,
          effect: 'magnet_pull',
          durationSec: 5,
          cooldownSec: 8,
          label: '3 Pickups → Magnet Pull',
        },
        {
          id: 'r_miss',
          when: 'on_near_miss',
          threshold: 1,
          effect: 'speed_surge',
          durationSec: 3.5,
          cooldownSec: 6,
          label: 'Near Miss → Speed Surge',
        },
      ],
      powerups: {
        enabled: true,
        types: ['magnet', 'speed_surge', 'slow_mo'],
        spawnIntervalSec: 10,
        durationSec: 5,
      },
    },
  }),
];

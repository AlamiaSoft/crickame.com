import type { GameSpecV1 } from '../creator-studio/gameSpec';
import { validateBehaviorRules } from './behavior-rules';
import { validateCapabilityGraph } from './capability-registry';
import { validatePluginRefs } from './plugin-registry';
import { sanitizeWorldBackdrop } from './scene-ir';
import { sanitizeStudioWorldSpec, worldSpecToLegacyBackdrop } from './world-spec';
import type {
  BehaviorRuleNode,
  CapabilityBinding,
  CreationSource,
  CreationTier,
  GamePackageV2,
  GameSpecV2,
  MechanicPluginRef,
  StudioPlatformSkin,
  StudioAnchorSkin,
  StudioOrbiterSkin,
  StudioBoardSkin,
  StudioSlotStyleOverride,
  StudioScenePalette,
  StudioWorldBackdrop,
  StudioWorldSpec,
} from './types';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const PLATFORM_SKIN_SET = new Set<StudioPlatformSkin>([
  'default',
  'mario_brick',
  'meadow_grass',
  'timber_plank',
  'ice_crystal',
  'neon_glass',
  'steel_girder',
]);
const ANCHOR_SKIN_SET = new Set<StudioAnchorSkin>([
  'default',
  'gas_giant',
  'crater_moon',
  'paper_lantern',
  'crystal_star',
  'candy_world',
  'magma_core',
]);
const ORBITER_SKIN_SET = new Set<StudioOrbiterSkin>([
  'default',
  'comet_glow',
  'mini_rocket',
  'star_drone',
  'plasma_orb',
  'hero_sprite',
]);
const BOARD_SKIN_SET = new Set<StudioBoardSkin>([
  'default',
  'circuit_neon',
  'stone_ruins',
  'meadow_tiles',
  'frost_glass',
]);

function sanitizeAssetImageUrl(raw: unknown): string | undefined {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (
    s &&
    s.length <= 360_000 &&
    (s.startsWith('/assets/') ||
      s.startsWith('https://') ||
      s.startsWith('http://') ||
      s.startsWith('data:image/'))
  ) {
    return s;
  }
  return undefined;
}

const SLOT_KEY_RE = /^[a-z0-9_-]{1,32}$/i;
const SKIN_ID_RE = /^[a-z0-9_-]{1,32}$/i;

function sanitizeSlotStyles(raw: unknown): Record<string, StudioSlotStyleOverride> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, StudioSlotStyleOverride> = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 24) break;
    const key = k.trim();
    if (!SLOT_KEY_RE.test(key) || !v || typeof v !== 'object') continue;
    const src = v as Record<string, unknown>;
    const entry: StudioSlotStyleOverride = {};
    if (typeof src.skin === 'string' && SKIN_ID_RE.test(src.skin.trim())) {
      entry.skin = src.skin.trim();
    }
    const tex = sanitizeAssetImageUrl(src.textureUrl);
    if (tex) entry.textureUrl = tex;
    if (typeof src.color === 'string' && HEX_COLOR_RE.test(src.color.trim())) {
      entry.color = src.color.trim().toUpperCase();
    }
    if (typeof src.accentColor === 'string' && HEX_COLOR_RE.test(src.accentColor.trim())) {
      entry.accentColor = src.accentColor.trim().toUpperCase();
    }
    if (src.scale !== undefined) {
      const n = Number(src.scale);
      if (Number.isFinite(n)) {
        entry.scale = Math.max(0.5, Math.min(1.6, Number(n.toFixed(2))));
      }
    }
    if (typeof src.label === 'string') {
      const lbl = src.label.trim().slice(0, 32);
      if (lbl) entry.label = lbl;
    }
    if (typeof src.visible === 'boolean') {
      entry.visible = src.visible;
    }
    if (Object.keys(entry).length > 0) {
      out[key] = entry;
      count += 1;
    }
  }
  return count > 0 ? out : undefined;
}

function sanitizeSkinEnum<T extends string>(raw: unknown, allowed: Set<T>): T | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim() as T;
  return allowed.has(trimmed) ? trimmed : undefined;
}
const PALETTE_KEYS: ReadonlyArray<keyof StudioScenePalette> = [
  'bgTop',
  'bgBottom',
  'surface',
  'primary',
  'accent',
  'danger',
  'text',
];

function sanitizeCustomPalette(raw: unknown): Partial<StudioScenePalette> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const out: Partial<StudioScenePalette> = {};
  let count = 0;
  for (const key of PALETTE_KEYS) {
    const val = src[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (HEX_COLOR_RE.test(trimmed)) {
        out[key] = trimmed;
        count += 1;
      }
    }
  }
  return count > 0 ? out : undefined;
}

function slugify(input: string, fallback = 'studio-game'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

function normalizeStarThresholds(
  raw: unknown
): readonly [number, number, number, number, number] {
  if (Array.isArray(raw) && raw.length === 5) {
    const nums = raw.map((v) => Math.max(1, Math.round(Number(v) || 0)));
    if (nums.every((n, idx) => idx === 0 || n > (nums[idx - 1] ?? 0))) {
      return [nums[0]!, nums[1]!, nums[2]!, nums[3]!, nums[4]!];
    }
  }
  return [300, 900, 1800, 3200, 5000];
}

export function validateAndNormalizeGameSpecV2(raw: unknown): {
  spec: GameSpecV2;
  errors: string[];
  warnings: string[];
} {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const errors: string[] = [];
  const warnings: string[] = [];

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim().slice(0, 48)
      : 'Untitled Studio Game';
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? slugify(obj.id)
      : slugify(title);

  const rawArchetype = String(obj.archetype ?? 'arcade');
  const archetype: GameSpecV2['archetype'] =
    rawArchetype === 'puzzle' ||
    rawArchetype === 'board' ||
    rawArchetype === 'cards' ||
    rawArchetype === 'kids'
      ? rawArchetype
      : 'arcade';

  const rawOrientation = String(obj.orientation ?? 'portrait');
  const orientation: GameSpecV2['orientation'] =
    rawOrientation === 'landscape' || rawOrientation === 'adaptive'
      ? rawOrientation
      : 'portrait';

  const capabilities = Array.isArray(obj.capabilities)
    ? (obj.capabilities as CapabilityBinding[])
    : [];
  const capValidation = validateCapabilityGraph(capabilities);
  errors.push(...capValidation.errors);
  warnings.push(...capValidation.warnings);

  const normalizedCapabilities: CapabilityBinding[] = capabilities
    .filter((b): b is CapabilityBinding => Boolean(b && typeof b.capabilityId === 'string'))
    .map((b) => ({
      capabilityId: b.capabilityId.trim(),
      ...(b.versionRange ? { versionRange: String(b.versionRange).trim() } : {}),
      params: capValidation.resolvedParams[b.capabilityId.trim()] ?? {},
    }));

  const behaviorRules = Array.isArray(obj.behaviorRules)
    ? (obj.behaviorRules as BehaviorRuleNode[])
    : [];
  const ruleValidation = validateBehaviorRules(behaviorRules);
  errors.push(...ruleValidation.errors);

  const plugins = Array.isArray(obj.plugins)
    ? (obj.plugins as MechanicPluginRef[])
    : undefined;
  const pluginValidation = validatePluginRefs(plugins);
  errors.push(...pluginValidation.errors);

  const rawAssets =
    obj.assets && typeof obj.assets === 'object'
      ? (obj.assets as Record<string, unknown>)
      : {};
  const spriteSheetUrls: Record<string, string> = {};
  if (rawAssets.spriteSheetUrls && typeof rawAssets.spriteSheetUrls === 'object') {
    for (const [k, v] of Object.entries(rawAssets.spriteSheetUrls as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        spriteSheetUrls[k.trim().slice(0, 48)] = v.trim();
      }
    }
  }

  const rawAudio =
    obj.audio && typeof obj.audio === 'object'
      ? (obj.audio as Record<string, unknown>)
      : {};
  const rawProgression =
    obj.progression && typeof obj.progression === 'object'
      ? (obj.progression as Record<string, unknown>)
      : {};
  const rawScoring =
    obj.scoring && typeof obj.scoring === 'object'
      ? (obj.scoring as Record<string, unknown>)
      : {};

  const starThresholds = normalizeStarThresholds(rawScoring.starThresholds);
  const maxValidRawScore = Math.max(
    starThresholds[4] + 1000,
    Math.round(Number(rawScoring.maxValidRawScore) || 250000)
  );
  const maxScorePerSecond = Math.max(
    50,
    Math.round(Number(rawScoring.maxScorePerSecond) || 1200)
  );

  const world = sanitizeStudioWorldSpec(rawAssets.world);
  const customPalette =
    sanitizeCustomPalette(rawAssets.customPalette) ?? (world ? world.palette : undefined);
  const backdrop =
    sanitizeWorldBackdrop(rawAssets.backdrop) ??
    (world ? worldSpecToLegacyBackdrop(world) : undefined);
  const worldAssetSlug =
    typeof rawAssets.worldAssetSlug === 'string' && rawAssets.worldAssetSlug.trim()
      ? rawAssets.worldAssetSlug.trim().slice(0, 64)
      : undefined;

  const rawBgUrl = typeof rawAssets.backgroundImageUrl === 'string' ? rawAssets.backgroundImageUrl.trim() : '';
  const backgroundImageUrl =
    rawBgUrl &&
    rawBgUrl.length <= 360_000 &&
    (rawBgUrl.startsWith('/assets/') ||
      rawBgUrl.startsWith('https://') ||
      rawBgUrl.startsWith('http://') ||
      rawBgUrl.startsWith('data:image/'))
      ? rawBgUrl
      : undefined;

  const objectScales: Record<string, number> = {};
  if (rawAssets.objectScales && typeof rawAssets.objectScales === 'object') {
    for (const [k, v] of Object.entries(rawAssets.objectScales as Record<string, unknown>)) {
      const n = Number(v);
      if (Number.isFinite(n)) {
        objectScales[k.trim().slice(0, 32)] = Math.max(0.5, Math.min(1.6, Number(n.toFixed(2))));
      }
    }
  }

  const objectLabels: Record<string, string> = {};
  if (rawAssets.objectLabels && typeof rawAssets.objectLabels === 'object') {
    for (const [k, v] of Object.entries(rawAssets.objectLabels as Record<string, unknown>)) {
      if (typeof v === 'string' && v.trim()) {
        objectLabels[k.trim().slice(0, 32)] = v.trim().slice(0, 32);
      }
    }
  }

  const audioPack =
    typeof rawAssets.audioPack === 'string' && rawAssets.audioPack.trim()
      ? rawAssets.audioPack.trim().slice(0, 32)
      : undefined;

  const musicTrackId =
    typeof rawAssets.musicTrackId === 'string' && rawAssets.musicTrackId.trim()
      ? rawAssets.musicTrackId.trim().slice(0, 48)
      : undefined;

  const platformSkin = sanitizeSkinEnum(rawAssets.platformSkin, PLATFORM_SKIN_SET);
  const platformTextureUrl = sanitizeAssetImageUrl(rawAssets.platformTextureUrl);
  const anchorSkin = sanitizeSkinEnum(rawAssets.anchorSkin, ANCHOR_SKIN_SET);
  const anchorTextureUrl = sanitizeAssetImageUrl(rawAssets.anchorTextureUrl);
  const orbiterSkin = sanitizeSkinEnum(rawAssets.orbiterSkin, ORBITER_SKIN_SET);
  const rawTrailColor =
    typeof rawAssets.orbiterTrailColor === 'string' ? rawAssets.orbiterTrailColor.trim() : '';
  const orbiterTrailColor = HEX_COLOR_RE.test(rawTrailColor)
    ? rawTrailColor.toUpperCase()
    : undefined;
  const boardSkin = sanitizeSkinEnum(rawAssets.boardSkin, BOARD_SKIN_SET);
  const disableAtmosphere = rawAssets.disableAtmosphere === true ? true : undefined;
  const slotStyles = sanitizeSlotStyles(rawAssets.slotStyles);

  const spec: GameSpecV2 = {
    schemaVersion: 3,
    id,
    title,
    archetype,
    orientation,
    capabilities: normalizedCapabilities,
    behaviorRules,
    ...(plugins && plugins.length > 0 ? { plugins } : {}),
    assets: {
      ...(typeof rawAssets.heroSpriteId === 'string' && rawAssets.heroSpriteId.trim()
        ? { heroSpriteId: rawAssets.heroSpriteId.trim().slice(0, 48) }
        : {}),
      spriteSheetUrls,
      paletteId:
        typeof rawAssets.paletteId === 'string' && rawAssets.paletteId.trim()
          ? rawAssets.paletteId.trim().slice(0, 48)
          : world?.id || 'cosmic-sapphire',
      ...(customPalette ? { customPalette } : {}),
      ...(backdrop ? { backdrop } : {}),
      ...(world ? { world } : {}),
      ...(worldAssetSlug ? { worldAssetSlug } : {}),
      ...(backgroundImageUrl ? { backgroundImageUrl } : {}),
      ...(Object.keys(objectScales).length > 0 ? { objectScales } : {}),
      ...(Object.keys(objectLabels).length > 0 ? { objectLabels } : {}),
      ...(audioPack ? { audioPack } : {}),
      ...(musicTrackId ? { musicTrackId } : {}),
      ...(platformSkin ? { platformSkin } : {}),
      ...(platformTextureUrl ? { platformTextureUrl } : {}),
      ...(anchorSkin ? { anchorSkin } : {}),
      ...(anchorTextureUrl ? { anchorTextureUrl } : {}),
      ...(orbiterSkin ? { orbiterSkin } : {}),
      ...(orbiterTrailColor ? { orbiterTrailColor } : {}),
      ...(boardSkin ? { boardSkin } : {}),
      ...(disableAtmosphere ? { disableAtmosphere } : {}),
      ...(slotStyles ? { slotStyles } : {}),
    },
    audio: {
      profileId:
        typeof rawAudio.profileId === 'string' && rawAudio.profileId.trim()
          ? rawAudio.profileId.trim().slice(0, 48)
          : 'adaptive-synth',
      enableAdaptiveTempo:
        rawAudio.enableAdaptiveTempo === undefined ? true : Boolean(rawAudio.enableAdaptiveTempo),
      targetLufs:
        typeof rawAudio.targetLufs === 'number' && Number.isFinite(rawAudio.targetLufs)
          ? Math.max(-24, Math.min(-9, rawAudio.targetLufs))
          : -14,
    },
    progression: {
      mode:
        rawProgression.mode === 'endless' || rawProgression.mode === 'timed'
          ? rawProgression.mode
          : 'summit_stages',
      ...(typeof rawProgression.stageGeneratorSeed === 'string' &&
      rawProgression.stageGeneratorSeed.trim()
        ? { stageGeneratorSeed: rawProgression.stageGeneratorSeed.trim().slice(0, 64) }
        : {}),
      supportsDailySeed:
        rawProgression.supportsDailySeed === undefined
          ? true
          : Boolean(rawProgression.supportsDailySeed),
      supportsDuelSeed:
        rawProgression.supportsDuelSeed === undefined
          ? true
          : Boolean(rawProgression.supportsDuelSeed),
    },
    scoring: {
      starThresholds,
      maxValidRawScore,
      maxScorePerSecond,
    },
    ...(obj.legacyV1 && typeof obj.legacyV1 === 'object'
      ? { legacyV1: obj.legacyV1 as GameSpecV1 }
      : {}),
  };

  return { spec, errors, warnings };
}

export function validateAndNormalizeGamePackageV2(raw: unknown): {
  pkg: GamePackageV2;
  errors: string[];
  warnings: string[];
} {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const { spec, errors, warnings } = validateAndNormalizeGameSpecV2(obj.spec ?? {});

  const slug =
    typeof obj.slug === 'string' && obj.slug.trim()
      ? slugify(obj.slug)
      : slugify(spec.title);
  const packageId =
    typeof obj.packageId === 'string' && obj.packageId.trim()
      ? slugify(obj.packageId)
      : `pkg-${slug}`;

  const tier: CreationTier =
    obj.tier === 'factory_official' || obj.tier === 'creator_remix'
      ? obj.tier
      : 'community';

  const rawProv =
    obj.provenance && typeof obj.provenance === 'object'
      ? (obj.provenance as Record<string, unknown>)
      : {};
  const createdWith: CreationSource =
    rawProv.createdWith === 'ai_mcp' || rawProv.createdWith === 'hybrid'
      ? rawProv.createdWith
      : 'studio_ui';

  const now = Date.now();
  const pkg: GamePackageV2 = {
    packageId,
    slug,
    version:
      typeof obj.version === 'string' && /^\d+\.\d+\.\d+$/.test(obj.version.trim())
        ? obj.version.trim()
        : '1.0.0',
    tier,
    provenance: {
      parentPackageId:
        typeof rawProv.parentPackageId === 'string' && rawProv.parentPackageId.trim()
          ? rawProv.parentPackageId.trim()
          : null,
      parentVersion:
        typeof rawProv.parentVersion === 'string' && rawProv.parentVersion.trim()
          ? rawProv.parentVersion.trim()
          : null,
      authorId:
        typeof rawProv.authorId === 'string' && rawProv.authorId.trim()
          ? rawProv.authorId.trim().slice(0, 64)
          : 'creator',
      authorDisplay:
        typeof rawProv.authorDisplay === 'string' && rawProv.authorDisplay.trim()
          ? rawProv.authorDisplay.trim().slice(0, 32)
          : 'Creator',
      createdWith,
      createdAt: typeof rawProv.createdAt === 'number' ? rawProv.createdAt : now,
      updatedAt: typeof rawProv.updatedAt === 'number' ? rawProv.updatedAt : now,
    },
    spec,
  };

  return { pkg, errors, warnings };
}

export function createGamePackageV2(input: {
  title: string;
  slug?: string;
  archetype?: GameSpecV2['archetype'];
  orientation?: GameSpecV2['orientation'];
  capabilities: CapabilityBinding[];
  behaviorRules?: BehaviorRuleNode[];
  plugins?: MechanicPluginRef[];
  assets?: Partial<GameSpecV2['assets']>;
  audio?: Partial<GameSpecV2['audio']>;
  progression?: Partial<GameSpecV2['progression']>;
  scoring?: Partial<GameSpecV2['scoring']>;
  authorId?: string;
  authorDisplay?: string;
  tier?: CreationTier;
  createdWith?: CreationSource;
  now?: number;
}): { pkg: GamePackageV2; errors: string[]; warnings: string[] } {
  const timestamp = input.now ?? Date.now();
  const slug = slugify(input.slug || input.title);
  return validateAndNormalizeGamePackageV2({
    packageId: `pkg-${slug}`,
    slug,
    version: '1.0.0',
    tier: input.tier ?? 'community',
    provenance: {
      parentPackageId: null,
      parentVersion: null,
      authorId: input.authorId ?? 'studio',
      authorDisplay: input.authorDisplay ?? 'Creator',
      createdWith: input.createdWith ?? 'ai_mcp',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    spec: {
      schemaVersion: 3,
      id: slug,
      title: input.title,
      archetype: input.archetype ?? 'arcade',
      orientation: input.orientation ?? 'portrait',
      capabilities: input.capabilities,
      behaviorRules: input.behaviorRules ?? [],
      plugins: input.plugins,
      assets: input.assets ?? {},
      audio: input.audio ?? {},
      progression: input.progression ?? {},
      scoring: input.scoring ?? {},
    },
  });
}

export function forkGamePackageV2(
  parent: GamePackageV2,
  overrides: {
    title?: string;
    slug?: string;
    authorId?: string;
    authorDisplay?: string;
    createdWith?: CreationSource;
    patchCapabilities?: CapabilityBinding[];
    behaviorRules?: BehaviorRuleNode[];
    customPalette?: Partial<StudioScenePalette> | null;
    backdrop?: StudioWorldBackdrop | null;
    world?: StudioWorldSpec | null;
    worldAssetSlug?: string | null;
    spriteSheetUrls?: Record<string, string>;
    backgroundImageUrl?: string | null;
    objectScales?: Record<string, number> | null;
    objectLabels?: Record<string, string> | null;
    audioPack?: string | null;
    musicTrackId?: string | null;
    platformSkin?: StudioPlatformSkin | null;
    platformTextureUrl?: string | null;
    anchorSkin?: StudioAnchorSkin | null;
    anchorTextureUrl?: string | null;
    orbiterSkin?: StudioOrbiterSkin | null;
    orbiterTrailColor?: string | null;
    boardSkin?: StudioBoardSkin | null;
    disableAtmosphere?: boolean | null;
    slotStyles?: Record<string, StudioSlotStyleOverride> | null;
    now?: number;
  }
): { pkg: GamePackageV2; errors: string[]; warnings: string[] } {
  const timestamp = overrides.now ?? Date.now();
  const title = overrides.title?.trim() || `${parent.spec.title} Remix`.slice(0, 48);
  const slug = slugify(overrides.slug || title, `${parent.slug}-remix`);

  const mergedCaps = new Map<string, CapabilityBinding>(
    parent.spec.capabilities.map((c) => [c.capabilityId, { ...c, params: { ...(c.params ?? {}) } }])
  );
  for (const patch of overrides.patchCapabilities ?? []) {
    const prev = mergedCaps.get(patch.capabilityId);
    mergedCaps.set(patch.capabilityId, {
      capabilityId: patch.capabilityId,
      versionRange: patch.versionRange ?? prev?.versionRange,
      params: { ...(prev?.params ?? {}), ...(patch.params ?? {}) },
    });
  }

  const nextAssets: GameSpecV2['assets'] = {
    ...parent.spec.assets,
    spriteSheetUrls: {
      ...parent.spec.assets.spriteSheetUrls,
      ...(overrides.spriteSheetUrls ?? {}),
    },
  };
  if (overrides.world === null) {
    delete nextAssets.world;
    delete nextAssets.worldAssetSlug;
  } else if (overrides.world !== undefined) {
    nextAssets.world = overrides.world;
    if (overrides.customPalette === undefined) {
      nextAssets.customPalette = overrides.world.palette;
    }
    if (overrides.backdrop === undefined) {
      nextAssets.backdrop = worldSpecToLegacyBackdrop(overrides.world);
    }
  }
  if (overrides.worldAssetSlug === null) {
    delete nextAssets.worldAssetSlug;
  } else if (overrides.worldAssetSlug !== undefined) {
    nextAssets.worldAssetSlug = overrides.worldAssetSlug;
  }
  if (overrides.customPalette === null) {
    delete nextAssets.customPalette;
  } else if (overrides.customPalette !== undefined) {
    nextAssets.customPalette = overrides.customPalette;
  }
  if (overrides.backdrop === null) {
    delete nextAssets.backdrop;
  } else if (overrides.backdrop !== undefined) {
    nextAssets.backdrop = overrides.backdrop;
  }
  if (overrides.backgroundImageUrl === null) {
    delete nextAssets.backgroundImageUrl;
  } else if (overrides.backgroundImageUrl !== undefined) {
    nextAssets.backgroundImageUrl = overrides.backgroundImageUrl;
  }
  if (overrides.objectScales === null) {
    delete nextAssets.objectScales;
  } else if (overrides.objectScales !== undefined) {
    nextAssets.objectScales = {
      ...(parent.spec.assets.objectScales ?? {}),
      ...overrides.objectScales,
    };
  }
  if (overrides.objectLabels === null) {
    delete nextAssets.objectLabels;
  } else if (overrides.objectLabels !== undefined) {
    nextAssets.objectLabels = {
      ...(parent.spec.assets.objectLabels ?? {}),
      ...overrides.objectLabels,
    };
  }
  if (overrides.audioPack === null) {
    delete nextAssets.audioPack;
  } else if (overrides.audioPack !== undefined) {
    nextAssets.audioPack = overrides.audioPack;
  }
  if (overrides.musicTrackId === null) {
    delete nextAssets.musicTrackId;
  } else if (overrides.musicTrackId !== undefined) {
    nextAssets.musicTrackId = overrides.musicTrackId;
  }
  if (overrides.platformSkin === null) {
    delete nextAssets.platformSkin;
  } else if (overrides.platformSkin !== undefined) {
    nextAssets.platformSkin = overrides.platformSkin;
  }
  if (overrides.platformTextureUrl === null) {
    delete nextAssets.platformTextureUrl;
  } else if (overrides.platformTextureUrl !== undefined) {
    nextAssets.platformTextureUrl = overrides.platformTextureUrl;
  }
  if (overrides.anchorSkin === null) {
    delete nextAssets.anchorSkin;
  } else if (overrides.anchorSkin !== undefined) {
    nextAssets.anchorSkin = overrides.anchorSkin;
  }
  if (overrides.anchorTextureUrl === null) {
    delete nextAssets.anchorTextureUrl;
  } else if (overrides.anchorTextureUrl !== undefined) {
    nextAssets.anchorTextureUrl = overrides.anchorTextureUrl;
  }
  if (overrides.orbiterSkin === null) {
    delete nextAssets.orbiterSkin;
  } else if (overrides.orbiterSkin !== undefined) {
    nextAssets.orbiterSkin = overrides.orbiterSkin;
  }
  if (overrides.orbiterTrailColor === null) {
    delete nextAssets.orbiterTrailColor;
  } else if (overrides.orbiterTrailColor !== undefined) {
    nextAssets.orbiterTrailColor = overrides.orbiterTrailColor;
  }
  if (overrides.boardSkin === null) {
    delete nextAssets.boardSkin;
  } else if (overrides.boardSkin !== undefined) {
    nextAssets.boardSkin = overrides.boardSkin;
  }
  if (overrides.disableAtmosphere === null || overrides.disableAtmosphere === false) {
    delete nextAssets.disableAtmosphere;
  } else if (overrides.disableAtmosphere === true) {
    nextAssets.disableAtmosphere = true;
  }
  if (overrides.slotStyles === null) {
    delete nextAssets.slotStyles;
  } else if (overrides.slotStyles !== undefined) {
    const merged: Record<string, StudioSlotStyleOverride> = {
      ...(parent.spec.assets.slotStyles ?? {}),
    };
    for (const [slotKey, patch] of Object.entries(overrides.slotStyles)) {
      merged[slotKey] = { ...(merged[slotKey] ?? {}), ...patch };
    }
    nextAssets.slotStyles = merged;
  }

  return validateAndNormalizeGamePackageV2({
    packageId: `pkg-${slug}`,
    slug,
    version: '1.0.0',
    tier: 'creator_remix',
    provenance: {
      parentPackageId: parent.packageId,
      parentVersion: parent.version,
      authorId: overrides.authorId ?? 'creator-remix',
      authorDisplay: overrides.authorDisplay ?? 'Remixer',
      createdWith: overrides.createdWith ?? 'studio_ui',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
    spec: {
      ...parent.spec,
      id: slug,
      title,
      capabilities: [...mergedCaps.values()],
      behaviorRules:
        overrides.behaviorRules !== undefined ? overrides.behaviorRules : parent.spec.behaviorRules,
      assets: nextAssets,
    },
  });
}

export function adaptGameSpecV1ToV2(
  v1: GameSpecV1,
  opts?: { tier?: CreationTier; createdWith?: CreationSource; now?: number }
): GamePackageV2 {
  const slug = slugify(v1.id || v1.title, 'legacy-game');
  const usesClimbWorld = v1.mechanic === 'platformer' || v1.mechanic === 'tap_fly';
  const gravity = Math.max(600, Math.min(2600, Number(v1.physics?.gravity) || 1200));
  const speed = Math.max(80, Math.min(520, Number(v1.player?.speed) || 240));
  const winScore = Math.max(500, Number(v1.scoring?.winScore) || 3000);

  const capabilities: CapabilityBinding[] = [
    usesClimbWorld
      ? {
          capabilityId: 'world.vertical_climb_camera',
          params: { viewportWidth: 390, viewportHeight: 720, clampMarginPx: 16, floorSpacingPx: 96 },
        }
      : {
          capabilityId: 'world.arena_bounds',
          params: { viewportWidth: 480, viewportHeight: 720, clampMarginPx: 12, wrapHorizontal: false },
        },
    {
      capabilityId: 'physics.platformer_2d',
      params: { gravity, jumpVelocity: 620, maxFallSpeed: 900, horizontalSpeed: speed },
    },
    {
      capabilityId: 'controls.tap_jump_fast_drop',
      params: { coyoteMs: 110, jumpBufferMs: 120, fastDropVelocity: 840, allowHorizontalNudge: true },
    },
    {
      capabilityId: 'actors.sprite_sheet_hero',
      params: {
        spriteId: v1.visuals?.playerSprite || 'hero',
        widthPx: Math.max(24, Math.min(96, Math.round(Number(v1.player?.size) || 40))),
        heightPx: Math.max(24, Math.min(96, Math.round(Number(v1.player?.size) || 40))),
        frameCols: 4,
        frameRows: 2,
      },
    },
    {
      capabilityId: 'presentation.luminous_vertical_stage',
      params: {
        themePreset: v1.theme?.style === 'daylight' ? 'daylight-paper' : 'cosmic-tower',
        subscribeGlobalVisualSettings: true,
        parallaxLayers: 2,
        showLandingZoneGlow: true,
      },
    },
    {
      capabilityId: 'audio.adaptive_tempo_synth',
      params: {
        useEarSafeMasterBus: true,
        baseBpm: 116,
        climaxBpmBoost: 12,
        masterCeiling: 0.85,
      },
    },
  ];

  const { pkg } = validateAndNormalizeGamePackageV2({
    packageId: `pkg-${slug}`,
    slug,
    version: '1.0.0',
    tier: opts?.tier ?? 'community',
    provenance: {
      parentPackageId: null,
      parentVersion: null,
      authorId: v1.author || 'creator',
      authorDisplay: v1.author || 'Creator',
      createdWith: opts?.createdWith ?? 'studio_ui',
      createdAt: v1.createdAt || opts?.now || Date.now(),
      updatedAt: opts?.now || Date.now(),
    },
    spec: {
      schemaVersion: 3,
      id: slug,
      title: v1.title || 'Legacy Studio Game',
      archetype: 'arcade',
      orientation: 'portrait',
      capabilities,
      behaviorRules: [],
      assets: {
        heroSpriteId: v1.visuals?.playerSprite || 'hero',
        spriteSheetUrls: v1.visuals?.playerSpriteSheet?.atlasUrl
          ? { hero: v1.visuals.playerSpriteSheet.atlasUrl }
          : {},
        paletteId: v1.theme?.style || 'cosmic-sapphire',
      },
      audio: {
        profileId: String(v1.audio?.musicProfile || 'auto'),
        enableAdaptiveTempo: true,
        targetLufs: -14,
      },
      progression: {
        mode: 'endless',
        stageGeneratorSeed: String(v1.seed || 1),
        supportsDailySeed: true,
        supportsDuelSeed: true,
      },
      scoring: {
        starThresholds: [
          Math.max(100, Math.round(winScore * 0.15)),
          Math.max(250, Math.round(winScore * 0.35)),
          Math.max(500, Math.round(winScore * 0.6)),
          Math.max(800, Math.round(winScore * 0.85)),
          Math.max(1000, winScore),
        ],
        maxValidRawScore: Math.max(50000, winScore * 20),
        maxScorePerSecond: 1200,
      },
      legacyV1: v1,
    },
  });

  return pkg;
}

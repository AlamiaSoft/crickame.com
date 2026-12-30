import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Dices,
  ExternalLink,
  Eye,
  GitFork,
  Globe,
  Grid,
  Lightbulb,
  Link2,
  Lock,
  Palette,
  Play,
  Bot,
  Redo2,
  RotateCcw,
  Save,
  Share2,
  Sliders,
  Sparkles,
  Undo2,
  Upload,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioEngine } from '@alamiasoft/juicekit';
import { AUDIO_PACKS, type AudioPack } from '@alamiasoft/juicekit-schema';
import {
  FACTORY_CATALOG_PACKAGES,
  FIXED_DT,
  STUDIO_SPRITE_LIBRARY,
  STUDIO_WORLD_REGISTRY,
  buildGameObjectManifest,
  certifyGamePackage,
  createStudioSimulation,
  forkGamePackageV2,
  getStudioCapability,
  type CapabilityBinding,
  type GameObjectRole,
  type GamePackageV2,
  type StudioAnchorSkin,
  type StudioBoardSkin,
  type StudioOrbiterSkin,
  type StudioPlatformSkin,
  type StudioScenePalette,
  type StudioSimulation,
  type StudioSimulationSnapshot,
  type StudioSlotStyleOverride,
  type StudioWorldBackdrop,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';
import {
  buildAbsolutePlayUrl,
  getStudioAuthHeaders,
  recordLocalPublishedRemix,
  shareOrCopyUrl,
  updateFactoryRemix,
  type StudioVisibility,
} from '../../services/studio-creations';
import { StudioPackageAudio } from '../game/studioPackageAudio';
import { StudioPackageRenderer } from '../game/studioPackageRenderer';
import { AnimatedSpriteThumbnail } from './AnimatedSpriteCastPicker';
import { StudioResponsiveStageFrame } from './StudioResponsiveStageFrame';
import { useStudioAssetPacks } from '../../services/studio-asset-packs';

export interface StudioVisualRemixPatch {
  nonce: number;
  baseSlug?: string;
  backgroundImageUrl?: string | null;
  platformTextureUrl?: string | null;
  anchorTextureUrl?: string | null;
  heroSpriteUrl?: string;
  enemySpriteUrl?: string;
  customPalette?: Partial<StudioScenePalette>;
  worldSpec?: StudioWorldSpec;
  disableAtmosphere?: boolean;
  focusRole?: GameObjectRole;
  label?: string;
}

interface EditorSnapshot {
  title: string;
  bindings: CapabilityBinding[];
  customPalette?: Partial<StudioScenePalette>;
  backdrop?: StudioWorldBackdrop;
  worldSpec?: StudioWorldSpec;
  spriteSheetUrls: Record<string, string>;
  backgroundImageUrl?: string;
  objectScales: Record<string, number>;
  objectLabels: Record<string, string>;
  audioPack: AudioPack;
  musicTrackId: string;
  platformSkin: StudioPlatformSkin;
  platformTextureUrl?: string;
  anchorSkin: StudioAnchorSkin;
  anchorTextureUrl?: string;
  orbiterSkin: StudioOrbiterSkin;
  orbiterTrailColor: string;
  boardSkin: StudioBoardSkin;
  disableAtmosphere: boolean;
  slotStyles: Record<string, StudioSlotStyleOverride>;
}

const PLATFORM_SKIN_OPTIONS: ReadonlyArray<{ id: StudioPlatformSkin; label: string; swatch: string }> = [
  { id: 'default', label: 'Default', swatch: 'linear-gradient(135deg, #38BDF8, #1E3A8A)' },
  { id: 'mario_brick', label: 'Mario Brick', swatch: 'linear-gradient(135deg, #EA580C, #7C2D12)' },
  { id: 'meadow_grass', label: 'Meadow Grass', swatch: 'linear-gradient(180deg, #4ADE80 0 38%, #854D0E 38%)' },
  { id: 'timber_plank', label: 'Timber Plank', swatch: 'linear-gradient(135deg, #B45309, #78350F)' },
  { id: 'ice_crystal', label: 'Ice Crystal', swatch: 'linear-gradient(135deg, #E0F2FE, #0284C7)' },
  { id: 'neon_glass', label: 'Neon Glass', swatch: 'linear-gradient(135deg, #2BE4FF, #9B83FF)' },
  { id: 'steel_girder', label: 'Steel Girder', swatch: 'linear-gradient(135deg, #94A3B8, #1E293B)' },
];

const ANCHOR_SKIN_OPTIONS: ReadonlyArray<{ id: StudioAnchorSkin; label: string; swatch: string }> = [
  { id: 'default', label: 'Default', swatch: 'radial-gradient(circle at 35% 35%, #7CEEFF, #0284C7)' },
  { id: 'gas_giant', label: 'Gas Giant', swatch: 'radial-gradient(circle at 35% 35%, #FFFBEB, #EA580C 55%, #3B0764)' },
  { id: 'crater_moon', label: 'Crater Moon', swatch: 'radial-gradient(circle at 35% 35%, #F8FAFC, #64748B)' },
  { id: 'paper_lantern', label: 'Paper Lantern', swatch: 'radial-gradient(circle at 50% 45%, #FEF08A, #FB7185)' },
  { id: 'crystal_star', label: 'Crystal Star', swatch: 'radial-gradient(circle at 40% 35%, #FFFFFF, #2BE4FF 55%, #6366F1)' },
  { id: 'candy_world', label: 'Candy World', swatch: 'linear-gradient(135deg, #F472B6 0 40%, #FFFFFF 40% 60%, #F472B6 60%)' },
  { id: 'magma_core', label: 'Magma Core', swatch: 'radial-gradient(circle at 45% 45%, #FDE047, #EA580C 50%, #1C1917)' },
];

const ORBITER_STYLE_OPTIONS: ReadonlyArray<{ id: StudioOrbiterSkin; label: string }> = [
  { id: 'comet_glow', label: 'Comet Glow' },
  { id: 'mini_rocket', label: 'Mini Rocket' },
  { id: 'star_drone', label: 'Star Drone' },
  { id: 'plasma_orb', label: 'Plasma Orb' },
  { id: 'hero_sprite', label: 'Character Sprite' },
];

const TRAIL_COLOR_SWATCHES = ['#2BE4FF', '#FACC15', '#FB7185', '#34D399', '#C084FC', '#FFFFFF'] as const;

const BOARD_SKIN_OPTIONS: ReadonlyArray<{ id: StudioBoardSkin; label: string; swatch: string }> = [
  { id: 'default', label: 'Default', swatch: 'linear-gradient(135deg, #1F345C, #172347)' },
  { id: 'circuit_neon', label: 'Circuit Neon', swatch: 'linear-gradient(135deg, #0E4C6E, #0B122B)' },
  { id: 'stone_ruins', label: 'Stone Ruins', swatch: 'linear-gradient(135deg, #78716C, #292524)' },
  { id: 'meadow_tiles', label: 'Meadow Tiles', swatch: 'linear-gradient(135deg, #22C55E, #14532D)' },
  { id: 'frost_glass', label: 'Frost Glass', swatch: 'linear-gradient(135deg, #38BDF8, #0F2544)' },
];

const MOVEMENT_PRESETS = [
  { id: 'balanced', label: 'Balanced', gravityScale: 1, speedScale: 1 },
  { id: 'snappy', label: 'Snappy', gravityScale: 1.18, speedScale: 1.12 },
  { id: 'floaty', label: 'Floaty', gravityScale: 0.84, speedScale: 0.94 },
  { id: 'turbo', label: 'Turbo', gravityScale: 1.12, speedScale: 1.24 },
] as const;

const ENEMY_BEHAVIORS = [
  { id: 'patrol', label: 'Patrol (Balanced)', speedScale: 1 },
  { id: 'steady', label: 'Steady (Chill)', speedScale: 0.82 },
  { id: 'swift', label: 'Swift (Challenging)', speedScale: 1.22 },
] as const;

const SOUNDTRACK_OPTIONS = [
  { id: 'cosmic-rush', label: 'Cosmic Arcade Rush', pack: 'arcade' as AudioPack },
  { id: 'forest-dawn', label: 'Forest at Dawn', pack: 'cozy' as AudioPack },
  { id: 'ocean-drift', label: 'Ocean Drift', pack: 'minimal' as AudioPack },
  { id: 'neon-foundry', label: 'Neon Foundry Pulse', pack: 'cyber' as AudioPack },
  { id: 'retro-pulse', label: 'Retro Chiptune Run', pack: 'retro' as AudioPack },
] as const;

function cloneBindings(list: readonly CapabilityBinding[]): CapabilityBinding[] {
  return list.map((b) => ({
    ...b,
    params: { ...(b.params ?? {}) },
  }));
}

function snapshotFromPackage(pkg: GamePackageV2): EditorSnapshot {
  return {
    title: `${pkg.spec.title} Remix`.slice(0, 48),
    bindings: cloneBindings(pkg.spec.capabilities),
    customPalette: pkg.spec.assets.customPalette ? { ...pkg.spec.assets.customPalette } : undefined,
    backdrop: pkg.spec.assets.backdrop,
    worldSpec: pkg.spec.assets.world,
    spriteSheetUrls: {
      hero: pkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png',
      enemy: pkg.spec.assets.spriteSheetUrls.enemy || '/assets/sprites/slime-patroller.svg',
      collectible: pkg.spec.assets.spriteSheetUrls.collectible || '/assets/sprites/star-gem.svg',
    },
    backgroundImageUrl: pkg.spec.assets.backgroundImageUrl,
    objectScales: { ...(pkg.spec.assets.objectScales ?? {}) },
    objectLabels: { ...(pkg.spec.assets.objectLabels ?? {}) },
    audioPack: (pkg.spec.assets.audioPack as AudioPack) || 'arcade',
    musicTrackId: pkg.spec.assets.musicTrackId || 'cosmic-rush',
    platformSkin: pkg.spec.assets.platformSkin || 'default',
    platformTextureUrl: pkg.spec.assets.platformTextureUrl,
    anchorSkin: pkg.spec.assets.anchorSkin || 'default',
    anchorTextureUrl: pkg.spec.assets.anchorTextureUrl,
    orbiterSkin: pkg.spec.assets.orbiterSkin || 'default',
    orbiterTrailColor: pkg.spec.assets.orbiterTrailColor || '#2BE4FF',
    boardSkin: pkg.spec.assets.boardSkin || 'default',
    disableAtmosphere: Boolean(pkg.spec.assets.disableAtmosphere),
    slotStyles: pkg.spec.assets.slotStyles
      ? Object.fromEntries(
          Object.entries(pkg.spec.assets.slotStyles).map(([k, v]) => [k, { ...v }])
        )
      : {},
  };
}

function compressUploadedImage(
  file: File,
  maxW: number,
  maxH: number,
  mime: 'image/png' | 'image/jpeg'
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image file.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const ratio = Math.min(1, maxW / Math.max(1, img.naturalWidth), maxH / Math.max(1, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * ratio));
        const h = Math.max(1, Math.round(img.naturalHeight * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL(mime, mime === 'image/jpeg' ? 0.78 : undefined));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export interface StudioVisualRemixEditorProps {
  initialBaseSlug?: string;
  initialVisualPatch?: StudioVisualRemixPatch;
  playerName: string;
  onOpenMyRemixes?: () => void;
  onRemixSaved?: () => void;
}

export function StudioVisualRemixEditor({
  initialBaseSlug,
  initialVisualPatch,
  playerName,
  onOpenMyRemixes,
  onRemixSaved,
}: StudioVisualRemixEditorProps) {
  const [catalog, setCatalog] = useState<GamePackageV2[]>(() => [...FACTORY_CATALOG_PACKAGES]);
  const [parentSlug, setParentSlug] = useState<string>(() => {
    if (initialBaseSlug && FACTORY_CATALOG_PACKAGES.some((p) => p.slug === initialBaseSlug)) {
      return initialBaseSlug;
    }
    return FACTORY_CATALOG_PACKAGES[0]?.slug ?? 'cat-jump';
  });

  const parentPkg = useMemo(
    () => catalog.find((p) => p.slug === parentSlug) ?? FACTORY_CATALOG_PACKAGES[0]!,
    [catalog, parentSlug]
  );

  const [draft, setDraft] = useState<EditorSnapshot>(() => snapshotFromPackage(parentPkg));
  const [history, setHistory] = useState<EditorSnapshot[]>([]);
  const [future, setFuture] = useState<EditorSnapshot[]>([]);
  const [selectedRole, setSelectedRole] = useState<GameObjectRole>('hero');
  const [editorMode, setEditorMode] = useState<'edit' | 'play' | 'bot'>('edit');
  const [botSkill, setBotSkill] = useState<'skilled' | 'novice'>('skilled');
  const { packs: studioPacks } = useStudioAssetPacks();
  const [compareOriginal, setCompareOriginal] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [authorDisplay, setAuthorDisplay] = useState(playerName || 'Creator');
  const [visibility, setVisibility] = useState<'private' | 'friends' | 'public'>('private');
  const [saveOpen, setSaveOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [updatingVis, setUpdatingVis] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [themeIdx, setThemeIdx] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [saveResult, setSaveResult] = useState<{
    slug?: string;
    playUrl?: string;
    visibility?: StudioVisibility;
    error?: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<StudioSimulation | null>(null);
  const rendererRef = useRef<StudioPackageRenderer | null>(null);
  const gameAudioRef = useRef<StudioPackageAudio | null>(null);
  const juiceAudioRef = useRef<AudioEngine | null>(null);
  const jumpQueuedRef = useRef(false);
  const dropQueuedRef = useRef(false);
  const nudgeRef = useRef(0);
  const gridDragActiveRef = useRef(false);
  const lastGridCellRef = useRef(-1);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);
  const botRestartTimerRef = useRef<number | null>(null);
  const botRestartedForEndRef = useRef(false);
  const lastAppliedPatchNonceRef = useRef<number>(0);
  const pendingFocusRoleRef = useRef<GameObjectRole | null>(null);

  if (!juiceAudioRef.current) {
    juiceAudioRef.current = new AudioEngine({ initial: { pack: draft.audioPack } });
  }

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2400);
  }, []);

  // Load any public remixes alongside built-in Factory catalog
  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/factory/packages`, {
      credentials: 'include',
      headers: getStudioAuthHeaders(),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { packages?: GamePackageV2[] } | null) => {
        if (!cancelled && Array.isArray(data?.packages) && data.packages.length > 0) {
          setCatalog(data.packages);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Switch if caller supplies a new initialBaseSlug (e.g. from Feed / My Remixes)
  useEffect(() => {
    if (!initialBaseSlug) return;
    const match = catalog.find((p) => p.slug === initialBaseSlug);
    if (match && match.slug !== parentSlug) {
      if (initialVisualPatch && initialVisualPatch.nonce !== lastAppliedPatchNonceRef.current) {
        return;
      }
      setParentSlug(match.slug);
      setDraft(snapshotFromPackage(match));
      setHistory([]);
      setFuture([]);
      setEditorMode('edit');
      setSaveResult(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBaseSlug, catalog]);

  // Apply one-shot visual patch handed off from Worlds & Stages or Asset Library
  useEffect(() => {
    if (!initialVisualPatch || initialVisualPatch.nonce === lastAppliedPatchNonceRef.current) {
      return;
    }
    lastAppliedPatchNonceRef.current = initialVisualPatch.nonce;

    const targetSlug = initialVisualPatch.baseSlug;
    const matchedPkg = targetSlug ? catalog.find((p) => p.slug === targetSlug) : undefined;
    const switchingSlug = Boolean(matchedPkg && matchedPkg.slug !== parentSlug);

    const applyPatchFields = (base: EditorSnapshot): EditorSnapshot => {
      const next: EditorSnapshot = {
        ...base,
        spriteSheetUrls: { ...base.spriteSheetUrls },
        objectScales: { ...base.objectScales },
        objectLabels: { ...base.objectLabels },
        slotStyles: Object.fromEntries(
          Object.entries(base.slotStyles).map(([k, v]) => [k, { ...v }])
        ),
      };
      if (initialVisualPatch.backgroundImageUrl !== undefined) {
        next.backgroundImageUrl = initialVisualPatch.backgroundImageUrl || undefined;
      }
      if (initialVisualPatch.platformTextureUrl !== undefined) {
        next.platformTextureUrl = initialVisualPatch.platformTextureUrl || undefined;
      }
      if (initialVisualPatch.anchorTextureUrl !== undefined) {
        next.anchorTextureUrl = initialVisualPatch.anchorTextureUrl || undefined;
      }
      if (initialVisualPatch.heroSpriteUrl) {
        next.spriteSheetUrls.hero = initialVisualPatch.heroSpriteUrl;
      }
      if (initialVisualPatch.enemySpriteUrl) {
        next.spriteSheetUrls.enemy = initialVisualPatch.enemySpriteUrl;
      }
      if (initialVisualPatch.customPalette) {
        next.customPalette = { ...(base.customPalette ?? {}), ...initialVisualPatch.customPalette };
      }
      if (initialVisualPatch.worldSpec) {
        next.worldSpec = initialVisualPatch.worldSpec;
      }
      if (initialVisualPatch.disableAtmosphere !== undefined) {
        next.disableAtmosphere = initialVisualPatch.disableAtmosphere;
      }
      return next;
    };

    if (initialVisualPatch.focusRole) {
      pendingFocusRoleRef.current = initialVisualPatch.focusRole;
      setSelectedRole(initialVisualPatch.focusRole);
    }

    if (switchingSlug && matchedPkg) {
      setParentSlug(matchedPkg.slug);
      setDraft(applyPatchFields(snapshotFromPackage(matchedPkg)));
      setHistory([]);
      setFuture([]);
      setEditorMode('edit');
      setCompareOriginal(false);
      setSaveResult(null);
    } else {
      setDraft((prev) => {
        setHistory((h) => [...h.slice(-29), prev]);
        setFuture([]);
        return applyPatchFields(prev);
      });
      setSaveResult(null);
    }

    flashToast(
      initialVisualPatch.label
        ? `Applied "${initialVisualPatch.label}"`
        : 'Applied asset to Visual Remix'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialVisualPatch, catalog]);

  const commitChange = useCallback(
    (updater: (prev: EditorSnapshot) => EditorSnapshot) => {
      setDraft((prev) => {
        const next = updater(prev);
        setHistory((h) => [...h.slice(-29), prev]);
        setFuture([]);
        return next;
      });
      setSaveResult(null);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const previous = h[h.length - 1]!;
      setDraft((curr) => {
        setFuture((f) => [curr, ...f.slice(0, 29)]);
        return previous;
      });
      flashToast('Undid last change');
      return h.slice(0, -1);
    });
  }, [flashToast]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0]!;
      setDraft((curr) => {
        setHistory((h) => [...h.slice(-29), curr]);
        return next;
      });
      flashToast('Redid change');
      return f.slice(1);
    });
  }, [flashToast]);

  const handleSelectBase = (slug: string) => {
    const found = catalog.find((p) => p.slug === slug);
    if (!found) return;
    setParentSlug(slug);
    setDraft(snapshotFromPackage(found));
    setHistory([]);
    setFuture([]);
    setEditorMode('edit');
    setCompareOriginal(false);
    setSaveResult(null);
    flashToast(`Loaded ${found.spec.title}`);
  };

  const { pkg: draftPkg, errors: draftErrors } = useMemo(
    () =>
      forkGamePackageV2(parentPkg, {
        title: draft.title,
        authorDisplay,
        createdWith: 'studio_ui',
        patchCapabilities: draft.bindings,
        customPalette: draft.customPalette ?? null,
        backdrop: draft.backdrop ?? null,
        world: draft.worldSpec ?? null,
        spriteSheetUrls: draft.spriteSheetUrls,
        backgroundImageUrl: draft.backgroundImageUrl ?? null,
        objectScales: draft.objectScales,
        objectLabels: draft.objectLabels,
        audioPack: draft.audioPack,
        musicTrackId: draft.musicTrackId,
        platformSkin: draft.platformSkin,
        platformTextureUrl: draft.platformTextureUrl ?? null,
        anchorSkin: draft.anchorSkin,
        anchorTextureUrl: draft.anchorTextureUrl ?? null,
        orbiterSkin: draft.orbiterSkin,
        orbiterTrailColor: draft.orbiterTrailColor,
        boardSkin: draft.boardSkin,
        disableAtmosphere: draft.disableAtmosphere,
        slotStyles: draft.slotStyles,
        now: parentPkg.provenance.updatedAt,
      }),
    [parentPkg, draft, authorDisplay]
  );

  const activePkg = compareOriginal ? parentPkg : draftPkg;
  const certReport = useMemo(() => certifyGamePackage(draftPkg), [draftPkg]);
  const manifest = useMemo(() => buildGameObjectManifest(activePkg), [activePkg]);
  const selectedObj = useMemo(
    () => manifest.objects.find((o) => o.role === selectedRole) ?? manifest.objects[0]!,
    [manifest, selectedRole]
  );

  // Keep selectedRole valid & auto-select the archetype's primary object when switching games
  useEffect(() => {
    if (!manifest.objects.some((o) => o.role === selectedRole)) {
      const first = manifest.objects[0];
      if (first) setSelectedRole(first.role);
    }
  }, [manifest.objects, selectedRole]);

  useEffect(() => {
    if (pendingFocusRoleRef.current) {
      const targetRole = pendingFocusRoleRef.current;
      pendingFocusRoleRef.current = null;
      if (manifest.objects.some((o) => o.role === targetRole)) {
        setSelectedRole(targetRole);
        return;
      }
    }
    const first = manifest.objects[0];
    if (first) setSelectedRole(first.role);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parentSlug]);

  const getCapParam = useCallback(
    <T extends number | boolean | string>(capId: string, key: string, fallback: T): T => {
      const b = draft.bindings.find((x) => x.capabilityId === capId);
      const val = b?.params?.[key];
      if (val !== undefined && typeof val === typeof fallback) return val as T;
      const def = getStudioCapability(capId)?.parameters.find((p) => p.key === key);
      if (def?.defaultValue !== undefined && typeof def.defaultValue === typeof fallback) {
        return def.defaultValue as T;
      }
      return fallback;
    },
    [draft.bindings]
  );

  const setCapParam = useCallback(
    (capId: string, key: string, val: number | boolean | string) => {
      commitChange((prev) => ({
        ...prev,
        bindings: prev.bindings.map((b) =>
          b.capabilityId === capId ? { ...b, params: { ...(b.params ?? {}), [key]: val } } : b
        ),
      }));
    },
    [commitChange]
  );

  const updateSlotStyle = useCallback(
    (slotId: string, patch: Partial<StudioSlotStyleOverride>) => {
      commitChange((prev) => ({
        ...prev,
        slotStyles: {
          ...prev.slotStyles,
          [slotId]: { ...(prev.slotStyles[slotId] ?? {}), ...patch },
        },
      }));
    },
    [commitChange]
  );

  const [hudScore, setHudScore] = useState(0);
  const [hudStatus, setHudStatus] = useState<'PLAYING' | 'WON' | 'LOST'>('PLAYING');
  const [canvasRect, setCanvasRect] = useState<{ w: number; h: number }>({ w: 780, h: 440 });
  const editSnapshotRef = useRef<StudioSimulationSnapshot | null>(null);
  const [editSnapshot, setEditSnapshot] = useState<StudioSimulationSnapshot | null>(null);
  const editElapsedRef = useRef(0);

  // Persistent renderer created ONCE so dragging Visual Scale / swapping sprites never flickers
  useEffect(() => {
    const renderer = new StudioPackageRenderer(
      activePkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png',
      activePkg.spec.assets.spriteSheetUrls.enemy || '/assets/sprites/slime-patroller.svg',
      activePkg.spec.assets.spriteSheetUrls.collectible || '/assets/sprites/star-gem.svg',
      activePkg.spec.assets.backgroundImageUrl,
      activePkg.spec.assets.objectScales
    );
    rendererRef.current = renderer;
    if (!gameAudioRef.current) {
      gameAudioRef.current = new StudioPackageAudio();
    }
    return () => {
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push live visual asset changes straight into the persistent renderer
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSpriteUrl(
      activePkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png'
    );
    renderer.setEnemySpriteUrl(
      activePkg.spec.assets.spriteSheetUrls.enemy || '/assets/sprites/slime-patroller.svg'
    );
    renderer.setCollectibleSpriteUrl(
      activePkg.spec.assets.spriteSheetUrls.collectible || '/assets/sprites/star-gem.svg'
    );
    renderer.setBackgroundImageUrl(activePkg.spec.assets.backgroundImageUrl);
    renderer.setObjectScales(activePkg.spec.assets.objectScales);
    renderer.setSkinOptions({
      platformSkin: activePkg.spec.assets.platformSkin,
      platformTextureUrl: activePkg.spec.assets.platformTextureUrl,
      anchorSkin: activePkg.spec.assets.anchorSkin,
      anchorTextureUrl: activePkg.spec.assets.anchorTextureUrl,
      orbiterSkin: activePkg.spec.assets.orbiterSkin,
      orbiterTrailColor: activePkg.spec.assets.orbiterTrailColor,
      boardSkin: activePkg.spec.assets.boardSkin,
      disableAtmosphere: activePkg.spec.assets.disableAtmosphere,
      slotStyles: activePkg.spec.assets.slotStyles,
    });
  }, [
    activePkg.spec.assets.spriteSheetUrls.hero,
    activePkg.spec.assets.spriteSheetUrls.enemy,
    activePkg.spec.assets.spriteSheetUrls.collectible,
    activePkg.spec.assets.backgroundImageUrl,
    activePkg.spec.assets.objectScales,
    activePkg.spec.assets.platformSkin,
    activePkg.spec.assets.platformTextureUrl,
    activePkg.spec.assets.anchorSkin,
    activePkg.spec.assets.anchorTextureUrl,
    activePkg.spec.assets.orbiterSkin,
    activePkg.spec.assets.orbiterTrailColor,
    activePkg.spec.assets.boardSkin,
    activePkg.spec.assets.disableAtmosphere,
    activePkg.spec.assets.slotStyles,
  ]);

  // Structural simulation key — excludes sprite URLs, scales, and labels so UI edits keep hero alive
  const simKey = useMemo(
    () =>
      JSON.stringify({
        slug: activePkg.slug,
        mode: editorMode,
        compare: compareOriginal,
        caps: activePkg.spec.capabilities,
        world: activePkg.spec.assets.world?.id ?? null,
        palette: activePkg.spec.assets.customPalette ?? null,
        backdrop: activePkg.spec.assets.backdrop ?? null,
      }),
    [
      activePkg.slug,
      editorMode,
      compareOriginal,
      activePkg.spec.capabilities,
      activePkg.spec.assets.world?.id,
      activePkg.spec.assets.customPalette,
      activePkg.spec.assets.backdrop,
    ]
  );

  // Re-create simulation only when structural game/world/mode changes
  useEffect(() => {
    if (botRestartTimerRef.current !== null) {
      window.clearTimeout(botRestartTimerRef.current);
      botRestartTimerRef.current = null;
    }
    botRestartedForEndRef.current = false;
    const sim = createStudioSimulation(activePkg, {
      stage: 1,
      seed: `${activePkg.slug}:visual-remix:${editorMode}`,
    });
    simRef.current = sim;
    const snap = sim.getSnapshot();
    editSnapshotRef.current = snap;
    setEditSnapshot(snap);
    editElapsedRef.current = 0;
    setHudScore(snap.score);
    setHudStatus(snap.status);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simKey]);

  // Track canvas container size for pixel-accurate Edit Mode hotspot projection
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setCanvasRect({ w: r.width, h: r.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 60 FPS live canvas loop (hero stays planted in Edit Mode; full physics in Playtest Mode)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      acc += dt;

      const sim = simRef.current;
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;

      if (sim && renderer && canvas) {
        let renderSnap: StudioSimulationSnapshot;
        if (editorMode === 'play') {
          while (acc >= FIXED_DT) {
            sim.step({
              jumpPressed: jumpQueuedRef.current,
              fastDropPressed: dropQueuedRef.current,
              nudgeX: nudgeRef.current,
            });
            jumpQueuedRef.current = false;
            dropQueuedRef.current = false;
            acc -= FIXED_DT;
          }
          renderSnap = sim.getSnapshot();
          setHudScore(renderSnap.score);
          setHudStatus(renderSnap.status);
        } else if (editorMode === 'bot') {
          while (acc >= FIXED_DT) {
            const pre = sim.getSnapshot();
            if (pre.status === 'PLAYING') {
              const botInput = sim.getCoPilotInput?.(botSkill);
              sim.step(botInput ?? {});
            }
            acc -= FIXED_DT;
          }
          renderSnap = sim.getSnapshot();
          setHudScore(renderSnap.score);
          setHudStatus(renderSnap.status);
          if (
            (renderSnap.status === 'WON' || renderSnap.status === 'LOST') &&
            !botRestartedForEndRef.current
          ) {
            botRestartedForEndRef.current = true;
            botRestartTimerRef.current = window.setTimeout(() => {
              botRestartTimerRef.current = null;
              botRestartedForEndRef.current = false;
              const nextSim = createStudioSimulation(activePkg, {
                stage: 1,
                seed: `${activePkg.slug}:bot:${Date.now()}`,
              });
              simRef.current = nextSim;
              const s = nextSim.getSnapshot();
              setHudScore(s.score);
              setHudStatus(s.status);
            }, 1350);
          }
        } else {
          // Keep tick-0 positions steady so sliding bars/hazards never knock the hero off-screen
          acc = 0;
          editElapsedRef.current += dt;
          const baseSnap = editSnapshotRef.current ?? sim.getSnapshot();
          renderSnap = { ...baseSnap, elapsedSec: editElapsedRef.current };
        }

        const rect = canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          rafId = window.requestAnimationFrame(loop);
          return;
        }
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          renderer.render(ctx, renderSnap, rect.width, rect.height);
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (botRestartTimerRef.current !== null) {
        window.clearTimeout(botRestartTimerRef.current);
        botRestartTimerRef.current = null;
      }
    };
  }, [editorMode, botSkill, activePkg]);

  // Project live SceneIR nodes into exact canvas-percentage hotspot boxes for Edit Mode
  const projectedHotspots = useMemo(() => {
    const snap = editSnapshot;
    const scene = snap?.scene;
    if (!scene || canvasRect.w <= 0 || canvasRect.h <= 0) return [];

    const vw = Math.max(1, scene.camera.viewportWidth);
    const vh = Math.max(1, scene.camera.viewportHeight);
    const projScale = Math.min(canvasRect.w / vw, canvasRect.h / vh);
    const offsetX = (canvasRect.w - vw * projScale) / 2;
    const offsetY = (canvasRect.h - vh * projScale) / 2;
    const scales = activePkg.spec.assets.objectScales ?? {};

    const toPctBox = (
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      pad = 6
    ) => {
      const px = offsetX + (sx - scene.camera.x) * projScale - pad;
      const py = offsetY + (sy - scene.camera.y) * projScale - pad;
      const pw = sw * projScale + pad * 2;
      const ph = sh * projScale + pad * 2;
      return {
        left: Math.max(1, Math.min(96, (px / canvasRect.w) * 100)),
        top: Math.max(10, Math.min(88, (py / canvasRect.h) * 100)),
        width: Math.max(4, Math.min(94, (pw / canvasRect.w) * 100)),
        height: Math.max(5, Math.min(82, (ph / canvasRect.h) * 100)),
      };
    };

    const byRole = new Map<GameObjectRole, { role: GameObjectRole; label: string; box: { left: number; top: number; width: number; height: number } }>();
    const manifestByRole = new Map(manifest.objects.map((o) => [o.role, o]));

    if (manifest.controlProfile === 'grid_puzzle' && scene.hitGrid) {
      const hg = scene.hitGrid;
      byRole.set('obstacle', {
        role: 'obstacle',
        label: manifestByRole.get('obstacle')?.label ?? 'Board & Rules',
        box: toPctBox(hg.boardX, hg.boardY, hg.cols * hg.cellSize, hg.rows * hg.cellSize, 6),
      });
    }

    for (const node of scene.nodes) {
      if (node.kind === 'sprite') {
        const role: GameObjectRole =
          node.sheetRole === 'enemy'
            ? 'enemy'
            : node.sheetRole === 'collectible'
              ? 'collectible'
              : 'hero';
        if (!manifestByRole.has(role) || byRole.has(role)) continue;
        const visScale = Math.max(0.5, Math.min(1.6, scales[role] ?? 1));
        const w = node.width * visScale;
        const h = node.height * visScale;
        // Hero/enemy scale upward from bottom-center (feet planted)
        const topLeftY =
          role === 'hero' || role === 'enemy'
            ? node.y + node.height / 2 - h
            : node.y - h / 2;
        byRole.set(role, {
          role,
          label: manifestByRole.get(role)?.label ?? role,
          box: toPctBox(node.x - w / 2, topLeftY, w, h, 5),
        });
      } else if (
        node.kind === 'box' &&
        !byRole.has('obstacle') &&
        manifestByRole.has('obstacle') &&
        ((node.id.startsWith('bar-') && !node.id.startsWith('bar-perf-')) ||
          node.id.startsWith('plat-') ||
          node.id.includes('floor') ||
          node.id.includes('platform'))
      ) {
        byRole.set('obstacle', {
          role: 'obstacle',
          label: manifestByRole.get('obstacle')?.label ?? 'Platforms',
          box: toPctBox(node.x, node.y, node.width, node.height, 4),
        });
      } else if (
        node.kind === 'circle' &&
        node.id.startsWith('anchor-core-') &&
        !byRole.has('obstacle') &&
        manifest.controlProfile === 'one_tap_action' &&
        manifestByRole.has('obstacle')
      ) {
        const asc = Math.max(0.6, Math.min(1.6, scales.obstacle ?? 1));
        const r = node.radius * asc;
        byRole.set('obstacle', {
          role: 'obstacle',
          label: manifestByRole.get('obstacle')?.label ?? 'Orbits & Anchors',
          box: toPctBox(node.x - r, node.y - r, r * 2, r * 2, 10),
        });
      } else if (
        node.kind === 'ring' &&
        node.slotId === 'goal' &&
        !byRole.has('goal') &&
        manifestByRole.has('goal')
      ) {
        const gScale = Math.max(0.6, Math.min(1.5, activePkg.spec.assets.slotStyles?.goal?.scale ?? 1));
        const r = node.radius * gScale;
        const gLbl = activePkg.spec.assets.slotStyles?.goal?.label;
        byRole.set('goal', {
          role: 'goal',
          label: gLbl || manifestByRole.get('goal')?.label || 'Goal',
          box: toPctBox(node.x - r, node.y - r, r * 2, r * 2, 6),
        });
      } else if (
        node.kind === 'circle' &&
        node.id === 'comet-orb' &&
        !byRole.has('hero') &&
        manifestByRole.has('hero')
      ) {
        const hsc = Math.max(0.5, Math.min(1.6, scales.hero ?? 1));
        const r = node.radius * hsc;
        byRole.set('hero', {
          role: 'hero',
          label: manifestByRole.get('hero')?.label ?? 'Orbiter',
          box: toPctBox(node.x - r, node.y - r, r * 2, r * 2, 8),
        });
      }
    }

    return Array.from(byRole.values());
  }, [editSnapshot, canvasRect, manifest.objects, manifest.controlProfile, activePkg.spec.assets.objectScales, activePkg.spec.assets.slotStyles]);

  // Grid Puzzle pointer mapping for live Playtest tracing
  const handleGridCanvasPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, isDrag: boolean) => {
      if (editorMode !== 'play' || manifest.controlProfile !== 'grid_puzzle') return;
      if (!isDrag) gridDragActiveRef.current = true;
      else if (!gridDragActiveRef.current) return;

      const sim = simRef.current;
      const canvas = canvasRef.current;
      const snap = sim?.getSnapshot();
      const hg = snap?.scene?.hitGrid;
      const cam = snap?.scene?.camera;
      if (!sim || !canvas || !hg || !cam) return;

      const rect = canvas.getBoundingClientRect();
      const vw = Math.max(1, cam.viewportWidth);
      const vh = Math.max(1, cam.viewportHeight);
      const projScale = Math.min(rect.width / vw, rect.height / vh);
      const offsetX = (rect.width - vw * projScale) / 2;
      const offsetY = (rect.height - vh * projScale) / 2;
      const worldX = (e.clientX - rect.left - offsetX) / Math.max(0.01, projScale) + cam.x;
      const worldY = (e.clientY - rect.top - offsetY) / Math.max(0.01, projScale) + cam.y;

      const col = Math.floor((worldX - hg.boardX) / hg.cellSize);
      const row = Math.floor((worldY - hg.boardY) / hg.cellSize);
      if (col < 0 || col >= hg.cols || row < 0 || row >= hg.rows) return;
      const cell = row * hg.cols + col;
      if (isDrag && cell === lastGridCellRef.current) return;
      lastGridCellRef.current = cell;

      const gp = snap.gridPuzzle;
      if (!gp || snap.status !== 'PLAYING') return;
      const head = gp.path[gp.path.length - 1];
      if (cell === head) return;
      const idx = gp.path.indexOf(cell);
      const next =
        idx >= 0
          ? !isDrag || idx === gp.path.length - 2
            ? sim.step({ gridCommand: { type: 'CUT', cell } })
            : snap
          : sim.step({ gridCommand: { type: 'STEP', cell } });
      setHudScore(next.score);
      setHudStatus(next.status);
    },
    [editorMode, manifest.controlProfile]
  );

  useEffect(() => {
    const stopDrag = () => {
      gridDragActiveRef.current = false;
      lastGridCellRef.current = -1;
    };
    window.addEventListener('pointerup', stopDrag);
    return () => window.removeEventListener('pointerup', stopDrag);
  }, []);

  // Keyboard controls while in Playtest Mode
  useEffect(() => {
    if (editorMode !== 'play') return;
    const onDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        jumpQueuedRef.current = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        dropQueuedRef.current = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        nudgeRef.current = -1;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        nudgeRef.current = 1;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        nudgeRef.current = 0;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      nudgeRef.current = 0;
    };
  }, [editorMode]);

  // Helper: play a JuiceKit SFX preview
  const playSfxPreview = useCallback(
    (hook: 'click' | 'combo' | 'coin' | 'super' | 'hit' | 'victory') => {
      try {
        juiceAudioRef.current?.setConfig({ pack: draft.audioPack });
        juiceAudioRef.current?.play(hook);
      } catch {
        // Ignore blocked audio context
      }
    },
    [draft.audioPack]
  );

  // Cycle curated world biome + palette + audio combo
  const applyWorldPreset = useCallback(
    (world: StudioWorldSpec, nextPack?: AudioPack) => {
      commitChange((prev) => ({
        ...prev,
        worldSpec: world,
        customPalette: { ...world.palette },
        backdrop: undefined,
        disableAtmosphere: false,
        ...(nextPack ? { audioPack: nextPack } : {}),
      }));
      playSfxPreview('combo');
      flashToast(`Applied biome: ${world.name}`);
    },
    [commitChange, playSfxPreview, flashToast]
  );

  const handleThemeSwap = () => {
    const nextIdx = (themeIdx + 1) % Math.max(1, STUDIO_WORLD_REGISTRY.length);
    setThemeIdx(nextIdx);
    const preset = STUDIO_WORLD_REGISTRY[nextIdx]?.worldSpec;
    if (preset) {
      applyWorldPreset(preset, AUDIO_PACKS[nextIdx % AUDIO_PACKS.length]);
    }
  };

  const handleRandomize = () => {
    const heroes = STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'hero');
    const enemies = STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'enemy');
    const collectibles = STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'collectible');
    const worldEntry =
      STUDIO_WORLD_REGISTRY[Math.floor(Math.random() * STUDIO_WORLD_REGISTRY.length)];
    const pack = AUDIO_PACKS[Math.floor(Math.random() * AUDIO_PACKS.length)] || 'arcade';

    commitChange((prev) => ({
      ...prev,
      spriteSheetUrls: {
        hero: heroes[Math.floor(Math.random() * heroes.length)]?.atlasUrl || prev.spriteSheetUrls.hero!,
        enemy: enemies[Math.floor(Math.random() * enemies.length)]?.atlasUrl || prev.spriteSheetUrls.enemy!,
        collectible:
          collectibles[Math.floor(Math.random() * collectibles.length)]?.atlasUrl ||
          prev.spriteSheetUrls.collectible!,
      },
      worldSpec: worldEntry?.worldSpec ?? prev.worldSpec,
      customPalette: worldEntry?.worldSpec ? { ...worldEntry.worldSpec.palette } : prev.customPalette,
      backgroundImageUrl: undefined,
      audioPack: pack,
    }));
    playSfxPreview('super');
    flashToast(`Randomized look${worldEntry ? ` · ${worldEntry.worldSpec.name}` : ''}`);
  };

  const handleAiSuggest = async () => {
    if (aiBusy) return;
    setAiBusy(true);
    try {
      const prompt = `Vibrant luminous biome and theme for ${parentPkg.spec.title}`;
      const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/world`, {
        method: 'POST',
        credentials: 'include',
        headers: getStudioAuthHeaders(true),
        body: JSON.stringify({ prompt, mode: 'create' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { world?: StudioWorldSpec };
        if (data.world) {
          applyWorldPreset(data.world, 'cyber');
          setAiBusy(false);
          return;
        }
      }
      handleThemeSwap();
    } catch {
      handleThemeSwap();
    } finally {
      setAiBusy(false);
    }
  };

  const handleSpriteUpload = async (role: 'hero' | 'enemy' | 'collectible', e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashToast('Please choose a PNG, WebP, or JPEG image.');
      return;
    }
    try {
      const dataUrl = await compressUploadedImage(file, 512, 256, 'image/png');
      commitChange((prev) => ({
        ...prev,
        spriteSheetUrls: { ...prev.spriteSheetUrls, [role]: dataUrl },
      }));
      flashToast(`Custom ${role} sprite loaded`);
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Failed to load sprite');
    }
  };

  const handleBackgroundUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashToast('Please choose a PNG, WebP, or JPEG background.');
      return;
    }
    try {
      const dataUrl = await compressUploadedImage(file, 960, 540, 'image/jpeg');
      commitChange((prev) => ({ ...prev, backgroundImageUrl: dataUrl }));
      setSelectedRole('environment');
      flashToast('Custom background applied');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Failed to load background');
    }
  };

  const updateCapabilityParam = (pred: (capId: string) => boolean, key: string, val: number | boolean) => {
    commitChange((prev) => ({
      ...prev,
      bindings: prev.bindings.map((b) =>
        pred(b.capabilityId) ? { ...b, params: { ...(b.params ?? {}), [key]: val } } : b
      ),
    }));
  };

  const applyMovementPreset = (presetId: (typeof MOVEMENT_PRESETS)[number]['id']) => {
    const preset = MOVEMENT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    commitChange((prev) => ({
      ...prev,
      bindings: prev.bindings.map((b) => {
        if (b.capabilityId.includes('physics') || b.capabilityId.includes('platformer')) {
          const baseGrav = Number(b.params?.gravity ?? 1200);
          return {
            ...b,
            params: {
              ...(b.params ?? {}),
              ...(b.params?.gravity !== undefined
                ? { gravity: Math.max(700, Math.min(1800, Math.round(baseGrav * preset.gravityScale))) }
                : {}),
              ...(b.params?.moveSpeed !== undefined
                ? { moveSpeed: Math.max(180, Math.min(420, Math.round(260 * preset.speedScale))) }
                : {}),
            },
          };
        }
        return b;
      }),
    }));
    playSfxPreview('click');
    flashToast(`Movement preset: ${preset.label}`);
  };

  const handleTextureUpload = async (
    field: 'platformTextureUrl' | 'anchorTextureUrl',
    maxW: number,
    maxH: number,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashToast('Please choose a PNG, WebP, or JPEG image.');
      return;
    }
    try {
      const dataUrl = await compressUploadedImage(file, maxW, maxH, 'image/png');
      commitChange((prev) => ({ ...prev, [field]: dataUrl }));
      flashToast(field === 'platformTextureUrl' ? 'Custom platform texture applied' : 'Custom planet image applied');
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Failed to load texture');
    }
  };

  const handleSaveRemix = async () => {
    setSaving(true);
    setSaveResult(null);
    setCopiedUrl(false);
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(parentPkg.slug)}/remix`,
        {
          method: 'POST',
          credentials: 'include',
          headers: getStudioAuthHeaders(true),
          body: JSON.stringify({
            title: draft.title,
            authorDisplay,
            visibility,
            patchCapabilities: draft.bindings,
            customPalette: draft.customPalette ?? null,
            backdrop: draft.backdrop ?? null,
            world: draft.worldSpec ?? null,
            spriteSheetUrls: draft.spriteSheetUrls,
            backgroundImageUrl: draft.backgroundImageUrl ?? null,
            objectScales: draft.objectScales,
            objectLabels: draft.objectLabels,
            audioPack: draft.audioPack,
            musicTrackId: draft.musicTrackId,
            platformSkin: draft.platformSkin,
            platformTextureUrl: draft.platformTextureUrl ?? null,
            anchorSkin: draft.anchorSkin,
            anchorTextureUrl: draft.anchorTextureUrl ?? null,
            orbiterSkin: draft.orbiterSkin,
            orbiterTrailColor: draft.orbiterTrailColor,
            boardSkin: draft.boardSkin,
            disableAtmosphere: draft.disableAtmosphere,
            slotStyles: draft.slotStyles,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        slug?: string;
        playUrl?: string;
        visibility?: StudioVisibility;
        error?: string;
      };
      if (!res.ok) {
        setSaveResult({ error: data.error || `Save failed (${res.status})` });
      } else {
        const finalVis = data.visibility || visibility;
        if (data.slug) {
          recordLocalPublishedRemix({
            slug: data.slug,
            title: draft.title,
            parentSlug: parentPkg.slug,
            visibility: finalVis,
          });
        }
        setSaveResult({
          slug: data.slug,
          playUrl: data.playUrl,
          visibility: finalVis,
        });
        onRemixSaved?.();
        playSfxPreview('victory');
      }
    } catch (err) {
      setSaveResult({ error: err instanceof Error ? err.message : 'Network error' });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickVisibilityFlip = async (next: 'private' | 'friends' | 'public') => {
    if (!saveResult?.slug || updatingVis) return;
    setUpdatingVis(true);
    try {
      const updated = await updateFactoryRemix(saveResult.slug, { visibility: next });
      setVisibility(next);
      setSaveResult((prev) => (prev ? { ...prev, visibility: updated.visibility } : prev));
      flashToast(`Visibility updated to ${next}`);
    } catch (err) {
      flashToast(err instanceof Error ? err.message : 'Could not update visibility');
    } finally {
      setUpdatingVis(false);
    }
  };

  const handleShareSaved = async (preferCopy: boolean) => {
    if (!saveResult?.slug) return;
    const outcome = await shareOrCopyUrl({
      title: draft.title,
      text: `Play my GamePad remix: ${draft.title}`,
      url: buildAbsolutePlayUrl(saveResult.slug),
      preferCopy,
    });
    if (outcome === 'copied') {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const currentScale = Math.round((draft.objectScales[selectedRole] ?? 1) * 100);
  const currentPalette = draft.customPalette ?? activePkg.spec.assets.customPalette ?? {};
  const castSprites = useMemo(() => {
    if (selectedRole === 'enemy') {
      return STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'enemy' || s.role === 'hero');
    }
    if (selectedRole === 'collectible') {
      return STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'collectible' || s.role === 'hero');
    }
    return STUDIO_SPRITE_LIBRARY.filter((s) => s.role === 'hero' || s.role === 'enemy');
  }, [selectedRole]);

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#2BE4FF]">
            Visual Remix Studio
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Make this game yours.
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Click any object on the live stage to swap sprites, tune feel, change biomes, or preview audio. Collision hitboxes stay safely locked.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2BE4FF] via-[#9B83FF] to-[#FFC96B] text-[#070B1E] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer hover:brightness-110"
          >
            <Save className="w-4 h-4" />
            Save as Remix
          </button>
        </div>
      </div>

      {/* Main 2-Column Visual Editor Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        {/* LEFT: Live Interactive Stage */}
        <section
          data-luminous-stage="true"
          className="rounded-2xl bg-[#101728] border border-[#26334C] p-3.5 sm:p-4 space-y-3"
        >
          {/* Top Stage Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <select
                aria-label="Choose base game to remix"
                value={parentSlug}
                onChange={(e) => handleSelectBase(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-[#0B1222] border border-[#26334C] text-xs font-bold text-white cursor-pointer max-w-[200px]"
              >
                {catalog.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.spec.title}
                  </option>
                ))}
              </select>
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                Cert {certReport.score}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#0B1222] border border-[#26334C]">
                <button
                  type="button"
                  onClick={() => {
                    setCompareOriginal(false);
                    setEditorMode('edit');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
                    editorMode === 'edit'
                      ? 'bg-[#2BE4FF] text-[#070B1E]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompareOriginal(false);
                    setEditorMode('play');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    editorMode === 'play'
                      ? 'bg-amber-400 text-[#070B1E]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Play className="w-3 h-3 fill-current" />
                  Playtest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCompareOriginal(false);
                    setEditorMode('bot');
                  }}
                  style={editorMode === 'bot' ? { backgroundColor: '#9B83FF', color: '#070B1E' } : undefined}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    editorMode === 'bot'
                      ? 'shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5" />
                  Bot Play
                </button>
              </div>

              {editorMode === 'bot' && (
                <button
                  type="button"
                  onClick={() => setBotSkill((s) => (s === 'skilled' ? 'novice' : 'skilled'))}
                  title="Switch bot skill level"
                  className="px-2 py-1.5 rounded-xl bg-[#9B83FF]/15 border border-[#9B83FF]/45 text-[10px] font-extrabold uppercase tracking-wider text-[#E5DFFF] cursor-pointer"
                >
                  {botSkill}
                </button>
              )}

              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                title="Undo"
                aria-label="Undo last change"
                className="p-1.5 rounded-xl bg-[#0B1222] border border-[#26334C] text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={future.length === 0}
                onClick={handleRedo}
                title="Redo"
                aria-label="Redo change"
                className="p-1.5 rounded-xl bg-[#0B1222] border border-[#26334C] text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                title="Toggle object guide grid"
                aria-label="Toggle guide grid"
                className={`p-1.5 rounded-xl border cursor-pointer ${
                  showGrid
                    ? 'bg-[#2BE4FF]/15 border-[#2BE4FF]/45 text-[#2BE4FF]'
                    : 'bg-[#0B1222] border-[#26334C] text-slate-400'
                }`}
              >
                <Grid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCompareOriginal((c) => !c)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                  compareOriginal
                    ? 'bg-[#9B83FF]/25 border-[#9B83FF]/60 text-white'
                    : 'bg-[#0B1222] border-[#26334C] text-slate-300 hover:bg-white/10'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                {compareOriginal ? 'Original' : 'Compare'}
              </button>
              <button
                type="button"
                onClick={handleRandomize}
                className="px-2.5 py-1.5 rounded-xl bg-[#0B1222] border border-[#26334C] text-[#FFC96B] hover:bg-white/10 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Dices className="w-3.5 h-3.5" />
                Randomize
              </button>
            </div>
          </div>

          {/* Interactive 60 FPS Canvas Stage with Responsive Viewport Preview */}
          <StudioResponsiveStageFrame
            fillHeight={440}
            maxPreviewHeight={560}
            scaleMode="resize"
            label="Viewport"
          >
            <div className="relative w-full h-full overflow-hidden bg-[#070B1E] select-none">
            <canvas
              ref={canvasRef}
              onPointerDown={(e) => {
                if (editorMode === 'play' && manifest.controlProfile === 'grid_puzzle') {
                  handleGridCanvasPointer(e, false);
                }
              }}
              onPointerMove={(e) => {
                if (editorMode === 'play' && manifest.controlProfile === 'grid_puzzle') {
                  handleGridCanvasPointer(e, true);
                }
              }}
              onClick={() => {
                if (editorMode === 'play') {
                  if (manifest.controlProfile !== 'grid_puzzle') {
                    jumpQueuedRef.current = true;
                  }
                } else {
                  setSelectedRole('environment');
                }
              }}
              className="w-full h-full block cursor-pointer touch-none"
            />

            {/* Subtle Edit-Mode Guide Grid */}
            {editorMode === 'edit' && showGrid && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
                  backgroundSize: '40px 40px',
                }}
              />
            )}

            {/* Top HUD Status Chips */}
            <div className="pointer-events-none absolute top-3 inset-x-2.5 flex items-center justify-between gap-1.5 z-10">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="px-2.5 py-1 rounded-lg bg-[#070B1E]/75 border border-white/15 text-[11px] font-bold text-white backdrop-blur-md whitespace-nowrap truncate max-w-[160px] sm:max-w-[240px]">
                  {compareOriginal ? `ORIGINAL · ${parentPkg.spec.title}` : draft.title}
                </span>
                {editorMode === 'edit' && canvasRect.w >= 340 && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#070B1E]/75 border border-[#2BE4FF]/35 text-[10px] font-bold text-[#7CEEFF] backdrop-blur-md whitespace-nowrap shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    Hitbox Locked
                  </span>
                )}
              </div>

              <span className="px-2 py-1 rounded-lg bg-[#070B1E]/75 border border-white/15 text-[10px] sm:text-[11px] font-mono font-bold text-[#FFC96B] backdrop-blur-md whitespace-nowrap shrink-0">
                {editorMode === 'bot'
                  ? `BOT (${botSkill.toUpperCase()}) · SCORE ${hudScore} · ${hudStatus}`
                  : editorMode === 'play'
                    ? `SCORE ${hudScore} · ${hudStatus}`
                    : 'EDIT MODE'}
              </span>
            </div>

            {/* Clickable Object Selection Hotspots (projected from live SceneIR nodes) */}
            {editorMode === 'edit' &&
              projectedHotspots.map((item) => {
                const selected = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedRole(item.role);
                    }}
                    style={{
                      left: `${item.box.left}%`,
                      top: `${item.box.top}%`,
                      width: `${item.box.width}%`,
                      height: `${item.box.height}%`,
                    }}
                    aria-label={`Select ${item.label}`}
                    className={`absolute rounded-xl border-2 transition-[border-color,background-color,box-shadow] cursor-pointer z-10 flex items-start justify-center ${
                      selected
                        ? 'border-[#2BE4FF] bg-[#2BE4FF]/12 shadow-[0_0_0_3px_rgba(43,228,255,0.22)]'
                        : 'border-white/30 bg-white/[0.03] hover:border-[#2BE4FF]/80 hover:bg-[#2BE4FF]/10'
                    }`}
                  >
                    <span
                      className={`-mt-6 px-2 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide whitespace-nowrap pointer-events-none ${
                        selected
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'bg-[#070B1E]/85 text-white border border-white/20'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}

            {/* Adaptive Playtest Controls Bar (strictly matched to game controlProfile) */}
            {editorMode === 'play' && (
              <div className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-2 z-10">
                {manifest.controlProfile === 'grid_puzzle' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current?.step({ gridCommand: { type: 'UNDO' } });
                        const s = simRef.current?.getSnapshot();
                        if (s) {
                          setHudScore(s.score);
                          setHudStatus(s.status);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#070B1E]/85 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5 text-[#2BE4FF]" />
                      Undo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current?.step({ gridCommand: { type: 'HINT' } });
                        const s = simRef.current?.getSnapshot();
                        if (s) {
                          setHudScore(s.score);
                          setHudStatus(s.status);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-400 text-[#070B1E] text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5" />
                      Hint
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current?.step({ gridCommand: { type: 'RESET' } });
                        const s = simRef.current?.getSnapshot();
                        if (s) {
                          setHudScore(s.score);
                          setHudStatus(s.status);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#070B1E]/85 border border-white/20 text-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset
                    </button>
                  </>
                ) : manifest.controlProfile === 'one_tap_action' ? (
                  <>
                    <button
                      type="button"
                      onPointerDown={() => (jumpQueuedRef.current = true)}
                      className="px-7 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-[#2BE4FF] text-[#070B1E] text-xs font-extrabold tracking-wide cursor-pointer"
                    >
                      LAUNCH / SNAP
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current = createStudioSimulation(activePkg, {
                          stage: 1,
                          seed: `${activePkg.slug}:retry:${Date.now()}`,
                        });
                        setHudScore(0);
                        setHudStatus('PLAYING');
                      }}
                      className="p-2 rounded-xl bg-[#070B1E]/85 border border-white/20 text-amber-300 cursor-pointer"
                      aria-label="Restart playtest"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onPointerDown={() => (nudgeRef.current = -1)}
                      onPointerUp={() => (nudgeRef.current = 0)}
                      onPointerLeave={() => (nudgeRef.current = 0)}
                      className="px-3.5 py-2 rounded-xl bg-[#070B1E]/80 border border-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => (jumpQueuedRef.current = true)}
                      className="px-6 py-2 rounded-xl bg-[#2BE4FF] text-[#070B1E] text-xs font-extrabold cursor-pointer"
                    >
                      JUMP
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => (nudgeRef.current = 1)}
                      onPointerUp={() => (nudgeRef.current = 0)}
                      onPointerLeave={() => (nudgeRef.current = 0)}
                      className="px-3.5 py-2 rounded-xl bg-[#070B1E]/80 border border-white/20 text-white text-xs font-bold cursor-pointer"
                    >
                      →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current = createStudioSimulation(activePkg, {
                          stage: 1,
                          seed: `${activePkg.slug}:retry:${Date.now()}`,
                        });
                        setHudScore(0);
                        setHudStatus('PLAYING');
                      }}
                      className="p-2 rounded-xl bg-[#070B1E]/80 border border-white/20 text-amber-300 cursor-pointer"
                      aria-label="Restart playtest"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Edit Mode Bottom Hint */}
            {editorMode === 'edit' && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#070B1E]/82 border border-white/15 text-[11px] font-medium text-slate-200 whitespace-nowrap max-w-[92%] truncate z-10">
                Click any object to customize · Click empty background to change biome
              </div>
            )}

            {/* Bot Play Bottom Status */}
            {editorMode === 'bot' && (
              <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#1C1438]/90 border border-[#9B83FF]/50 text-[11px] font-bold text-[#E5DFFF] whitespace-nowrap max-w-[92%] truncate z-10 inline-flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-[#2BE4FF]" />
                Live Bot Playing ({botSkill}) · Swap biomes, bricks, planets &amp; skins in real time
              </div>
            )}

            {/* Grid Puzzle Helper Hint in Playtest Mode */}
            {editorMode === 'play' && manifest.controlProfile === 'grid_puzzle' && (
              <div className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#070B1E]/80 border border-[#2BE4FF]/30 text-[10px] font-semibold text-[#7CEEFF] whitespace-nowrap max-w-[94%] truncate z-10">
                Click or drag from tile 1 to trace · Click an earlier tile to backtrack
              </div>
            )}
            </div>
          </StudioResponsiveStageFrame>

          {/* Bottom Stage Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-400 text-[11px] font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Live scene · 60 FPS target · {draft.audioPack} audio
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleThemeSwap}
                className="px-3 py-1.5 rounded-xl bg-[#0B1222] hover:bg-white/10 border border-[#26334C] text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[#9B83FF]" />
                Theme Swap
              </button>
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => void handleAiSuggest()}
                className="px-3 py-1.5 rounded-xl bg-[#30284C] hover:bg-[#3B315E] border border-[#9B83FF]/45 text-[#E5DFFF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {aiBusy ? 'Thinking…' : 'AI Suggest'}
              </button>
              <button
                type="button"
                onClick={() => bgUploadRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-[#0B1222] hover:bg-white/10 border border-[#26334C] text-[#2BE4FF] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload BG
              </button>
              <input
                ref={bgUploadRef}
                type="file"
                accept="image/png,image/webp,image/jpeg"
                className="hidden"
                onChange={(e) => void handleBackgroundUpload(e)}
              />
            </div>
          </div>
        </section>

        {/* RIGHT: Contextual Object Inspector (strictly adapted to selected game's driver & capabilities) */}
        <aside className="rounded-2xl bg-[#101728] border border-[#26334C] p-4 space-y-4">
          {/* Dynamic Role Switcher Pills from GameObjectManifest */}
          <div className="flex flex-wrap gap-1">
            {manifest.objects.map((obj) => (
              <button
                key={obj.id}
                type="button"
                onClick={() => setSelectedRole(obj.role)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider cursor-pointer border transition-colors ${
                  selectedObj.role === obj.role
                    ? 'bg-[#2BE4FF] text-[#070B1E] border-[#7CEEFF]'
                    : 'bg-[#0B1222] text-slate-400 border-[#26334C] hover:text-white'
                }`}
              >
                {obj.shortLabel}
              </button>
            ))}
          </div>

          <div className="border-b border-[#26334C] pb-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-white">
                {selectedObj.label}
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9px] font-mono uppercase text-slate-300">
                {manifest.driverId}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
              {selectedObj.description}
            </p>
          </div>

          {/* Declarative RemixControlSpec Controls (auto-driven from GameObjectManifest) */}
          {selectedObj.controls && selectedObj.controls.length > 0 && (
            <div className="space-y-3">
              {selectedObj.controls.map((ctrl, idx) => {
                const slotStyle = draft.slotStyles[selectedObj.id] ?? {};
                if (ctrl.kind === 'slot_label') {
                  return (
                    <label key={`${selectedObj.id}-lbl-${idx}`} className="block space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        {ctrl.label}
                      </span>
                      <input
                        type="text"
                        maxLength={32}
                        placeholder={ctrl.placeholder}
                        value={slotStyle.label ?? ctrl.defaultValue ?? ''}
                        onChange={(e) => updateSlotStyle(selectedObj.id, { label: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-xs text-white focus:border-[#2BE4FF] focus:outline-none"
                      />
                    </label>
                  );
                }
                if (ctrl.kind === 'slot_skin') {
                  const activeSkin = slotStyle.skin ?? ctrl.options[0]?.id;
                  return (
                    <div key={`${selectedObj.id}-skin-${idx}`} className="space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        {ctrl.label}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ctrl.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateSlotStyle(selectedObj.id, { skin: opt.id });
                              playSfxPreview('click');
                            }}
                            className={`p-1.5 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                              activeSkin === opt.id
                                ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                                : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                            }`}
                          >
                            <span
                              className="w-4 h-4 rounded shrink-0 border border-white/20"
                              style={{ background: opt.swatch }}
                            />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                }
                if (ctrl.kind === 'slot_color') {
                  const val = slotStyle[ctrl.field] ?? ctrl.defaultHex;
                  return (
                    <div key={`${selectedObj.id}-col-${ctrl.field}-${idx}`} className="space-y-1.5">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        {ctrl.label}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(ctrl.swatches ?? ['#FACC15', '#2BE4FF', '#9B83FF', '#34D399', '#FB7185', '#FFFFFF']).map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            aria-label={`${ctrl.label} ${hex}`}
                            onClick={() => updateSlotStyle(selectedObj.id, { [ctrl.field]: hex })}
                            style={{ backgroundColor: hex }}
                            className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                              val.toUpperCase() === hex ? 'border-white scale-110' : 'border-white/20'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          aria-label={ctrl.label}
                          value={val}
                          onChange={(e) =>
                            updateSlotStyle(selectedObj.id, {
                              [ctrl.field]: e.target.value.toUpperCase(),
                            })
                          }
                          className="w-7 h-6 rounded border border-[#26334C] bg-[#0B1222] cursor-pointer"
                        />
                      </div>
                    </div>
                  );
                }
                if (ctrl.kind === 'slot_scale') {
                  const val = Math.round((slotStyle.scale ?? 1) * 100);
                  return (
                    <label key={`${selectedObj.id}-scl-${idx}`} className="block space-y-1">
                      <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>{ctrl.label}</span>
                        <span className="font-mono text-[#2BE4FF]">{val}%</span>
                      </div>
                      <input
                        type="range"
                        min={Math.round(ctrl.min * 100)}
                        max={Math.round(ctrl.max * 100)}
                        step={Math.max(1, Math.round(ctrl.step * 100))}
                        value={val}
                        onChange={(e) =>
                          updateSlotStyle(selectedObj.id, {
                            scale: Number((Number(e.target.value) / 100).toFixed(2)),
                          })
                        }
                        className="w-full accent-[#2BE4FF]"
                      />
                    </label>
                  );
                }
                if (ctrl.kind === 'slot_toggle') {
                  const checked = slotStyle[ctrl.field] ?? ctrl.defaultValue;
                  return (
                    <label
                      key={`${selectedObj.id}-tgl-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      <span>{ctrl.label}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          updateSlotStyle(selectedObj.id, { [ctrl.field]: e.target.checked })
                        }
                        className="accent-[#2BE4FF]"
                      />
                    </label>
                  );
                }
                if (ctrl.kind === 'cap_slider') {
                  const curr = getCapParam(ctrl.capId, ctrl.paramKey, ctrl.min);
                  return (
                    <label key={`${selectedObj.id}-cs-${ctrl.paramKey}`} className="block space-y-1">
                      <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        <span>{ctrl.label}</span>
                        <span className="font-mono text-[#2BE4FF]">
                          {curr}
                          {ctrl.unit ?? ''}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={ctrl.min}
                        max={ctrl.max}
                        step={ctrl.step}
                        value={curr}
                        onChange={(e) => setCapParam(ctrl.capId, ctrl.paramKey, Number(e.target.value))}
                        className="w-full accent-[#2BE4FF]"
                      />
                    </label>
                  );
                }
                const checked = getCapParam(ctrl.capId, ctrl.paramKey, false);
                return (
                  <label
                    key={`${selectedObj.id}-ct-${ctrl.paramKey}`}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    <span>{ctrl.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setCapParam(ctrl.capId, ctrl.paramKey, e.target.checked)}
                      className="accent-[#2BE4FF]"
                    />
                  </label>
                );
              })}
            </div>
          )}

          {/* Optional Token Toggle (Grid Puzzle) or Orbiter Style (Orbital Slingshot) */}
          {selectedObj.editableProps.includes('token_toggle') && (() => {
            const isGrid = manifest.controlProfile === 'grid_puzzle';
            if (!isGrid) {
              const showHero = getCapParam('world.orbital_slingshot', 'showHeroSprite', false);
              const activeStyle: StudioOrbiterSkin = showHero
                ? 'hero_sprite'
                : draft.orbiterSkin === 'default'
                  ? 'comet_glow'
                  : draft.orbiterSkin;
              return (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Orbiter Style
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ORBITER_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const useSprite = opt.id === 'hero_sprite';
                            commitChange((prev) => ({
                              ...prev,
                              orbiterSkin: opt.id,
                              bindings: prev.bindings.map((b) =>
                                b.capabilityId === 'world.orbital_slingshot'
                                  ? { ...b, params: { ...(b.params ?? {}), showHeroSprite: useSprite } }
                                  : b
                              ),
                              spriteSheetUrls:
                                useSprite && !prev.spriteSheetUrls.hero
                                  ? { ...prev.spriteSheetUrls, hero: '/assets/sprites/cat-climber.png' }
                                  : prev.spriteSheetUrls,
                            }));
                            playSfxPreview('click');
                            flashToast(`Orbiter: ${opt.label}`);
                          }}
                          className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            activeStyle === opt.id
                              ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                              : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Orbiter Trail Color
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {TRAIL_COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          aria-label={`Trail color ${hex}`}
                          onClick={() =>
                            commitChange((prev) => ({ ...prev, orbiterTrailColor: hex }))
                          }
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                            draft.orbiterTrailColor.toUpperCase() === hex
                              ? 'border-white scale-110'
                              : 'border-white/20'
                          }`}
                        />
                      ))}
                      <input
                        type="color"
                        value={draft.orbiterTrailColor}
                        onChange={(e) =>
                          commitChange((prev) => ({
                            ...prev,
                            orbiterTrailColor: e.target.value.toUpperCase(),
                          }))
                        }
                        className="w-7 h-6 rounded border border-[#26334C] bg-[#0B1222] cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              );
            }

            const capId = 'world.grid_path_board';
            const key = 'showHeroToken';
            const enabled = getCapParam(capId, key, false);
            return (
              <label className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#0B1222] border border-[#26334C] cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Show Character Token</div>
                  <div className="text-[10px] text-slate-400">
                    {enabled ? 'Sprite visible on live board' : 'Using default geometric marker'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    commitChange((prev) => ({
                      ...prev,
                      bindings: prev.bindings.map((b) =>
                        b.capabilityId === capId ? { ...b, params: { ...(b.params ?? {}), [key]: checked } } : b
                      ),
                      spriteSheetUrls:
                        checked && !prev.spriteSheetUrls.hero
                          ? { ...prev.spriteSheetUrls, hero: '/assets/sprites/cat-climber.png' }
                          : prev.spriteSheetUrls,
                    }));
                  }}
                  className="w-4 h-4 accent-[#2BE4FF]"
                />
              </label>
            );
          })()}

          {/* Grid Puzzle Board & Rules (Circuit Run, Star Trail) */}
          {selectedObj.editableProps.includes('grid_rules') && (() => {
            const themeVariant = getCapParam('world.grid_path_board', 'themeVariant', 'circuit_amber');
            const gridSize = getCapParam('world.grid_path_board', 'gridSize', 6);
            const waypointCount = getCapParam('world.grid_path_board', 'waypointCount', 7);
            const wallCount = getCapParam('world.grid_path_board', 'wallCount', 4);
            const maxHints = getCapParam('controls.grid_trace_input', 'maxHints', 3);
            const allowUndo = getCapParam('controls.grid_trace_input', 'allowUndo', true);
            const allowCutBacktrack = getCapParam('controls.grid_trace_input', 'allowCutBacktrack', true);
            return (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Board Tile Skin
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BOARD_SKIN_OPTIONS.map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => {
                          commitChange((prev) => ({ ...prev, boardSkin: sk.id }));
                          playSfxPreview('click');
                        }}
                        className={`p-1.5 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                          draft.boardSkin === sk.id
                            ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                            : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded shrink-0 border border-white/20"
                          style={{ background: sk.swatch }}
                        />
                        <span className="truncate">{sk.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Board Theme
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['circuit_amber', 'Circuit Amber'],
                        ['star_trail', 'Star Trail'],
                        ['frost_prism', 'Frost Prism'],
                        ['bot_meadow', 'Bot Meadow'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCapParam('world.grid_path_board', 'themeVariant', id)}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          themeVariant === id
                            ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                            : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Grid Size</span>
                    <span className="font-mono text-[#2BE4FF]">{gridSize}×{gridSize}</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={8}
                    step={1}
                    value={gridSize}
                    onChange={(e) => {
                      const nextSize = Number(e.target.value);
                      const maxWp = Math.max(3, nextSize * nextSize - 2);
                      commitChange((prev) => ({
                        ...prev,
                        bindings: prev.bindings.map((b) =>
                          b.capabilityId === 'world.grid_path_board'
                            ? {
                                ...b,
                                params: {
                                  ...(b.params ?? {}),
                                  gridSize: nextSize,
                                  waypointCount: Math.min(Number(b.params?.waypointCount ?? 5), maxWp),
                                },
                              }
                            : b
                        ),
                      }));
                    }}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Waypoints</span>
                    <span className="font-mono text-[#2BE4FF]">{waypointCount}</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={Math.min(12, Math.max(3, gridSize * gridSize - 2))}
                    step={1}
                    value={waypointCount}
                    onChange={(e) => setCapParam('world.grid_path_board', 'waypointCount', Number(e.target.value))}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Barrier Walls</span>
                    <span className="font-mono text-[#2BE4FF]">{wallCount}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={wallCount}
                    onChange={(e) => setCapParam('world.grid_path_board', 'wallCount', Number(e.target.value))}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Max Hints</span>
                    <span className="font-mono text-[#FFC96B]">{maxHints}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={1}
                    value={maxHints}
                    onChange={(e) => setCapParam('controls.grid_trace_input', 'maxHints', Number(e.target.value))}
                    className="w-full accent-[#FFC96B]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer">
                    <span>Allow Undo</span>
                    <input
                      type="checkbox"
                      checked={allowUndo}
                      onChange={(e) => setCapParam('controls.grid_trace_input', 'allowUndo', e.target.checked)}
                      className="accent-[#2BE4FF]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer">
                    <span>Backtrack</span>
                    <input
                      type="checkbox"
                      checked={allowCutBacktrack}
                      onChange={(e) => setCapParam('controls.grid_trace_input', 'allowCutBacktrack', e.target.checked)}
                      className="accent-[#2BE4FF]"
                    />
                  </label>
                </div>
              </div>
            );
          })()}

          {/* Orbital Slingshot Controls (Orbit Snap, Sky Grapple) */}
          {selectedObj.editableProps.includes('orbital_physics') && (() => {
            const anchorStyle = getCapParam('world.orbital_slingshot', 'anchorStyle', 'planets');
            const targetAnchors = getCapParam('world.orbital_slingshot', 'targetAnchors', 12);
            const orbitSpeedRad = getCapParam('physics.orbital_slingshot', 'orbitSpeedRad', 2.6);
            const launchSpeedPx = getCapParam('physics.orbital_slingshot', 'launchSpeedPx', 430);
            const captureRadiusPx = getCapParam('physics.orbital_slingshot', 'captureRadiusPx', 56);
            const magnetAssist = getCapParam('physics.orbital_slingshot', 'magnetAssist', 0.35);
            const planetScale = Math.round((draft.objectScales.obstacle ?? 1) * 100);
            return (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Planet / Anchor Skin
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ANCHOR_SKIN_OPTIONS.map((sk) => (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => {
                          commitChange((prev) => ({
                            ...prev,
                            anchorSkin: sk.id,
                            anchorTextureUrl: undefined,
                          }));
                          playSfxPreview('click');
                          flashToast(`Planet skin: ${sk.label}`);
                        }}
                        className={`p-1.5 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                          !draft.anchorTextureUrl && draft.anchorSkin === sk.id
                            ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                            : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-full shrink-0 border border-white/20"
                          style={{ background: sk.swatch }}
                        />
                        <span className="truncate">{sk.label}</span>
                      </button>
                    ))}
                  </div>
                  {studioPacks.planets.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5 pt-1">
                      {studioPacks.planets.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() =>
                            commitChange((prev) => ({ ...prev, anchorTextureUrl: pl.url }))
                          }
                          className={`p-1 rounded-lg border text-center cursor-pointer ${
                            draft.anchorTextureUrl === pl.url
                              ? 'border-[#2BE4FF] bg-[#2BE4FF]/15 text-white'
                              : 'border-[#26334C] bg-[#0B1222] text-slate-300'
                          }`}
                        >
                          <img src={pl.url} alt={pl.label} className="w-8 h-8 rounded-full mx-auto object-cover" />
                          <div className="text-[9px] font-bold truncate mt-0.5">{pl.label}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-1.5 pt-0.5">
                    <label className="flex-1 py-1.5 px-2.5 rounded-lg border border-dashed border-[#42547A] bg-[#0B1222] hover:bg-white/5 text-[10px] font-bold text-[#7CEEFF] flex items-center justify-center gap-1 cursor-pointer">
                      <Upload className="w-3 h-3" />
                      Custom Planet Image
                      <input
                        type="file"
                        accept="image/png,image/webp,image/jpeg"
                        className="hidden"
                        onChange={(e) => void handleTextureUpload('anchorTextureUrl', 256, 256, e)}
                      />
                    </label>
                    {draft.anchorTextureUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          commitChange((prev) => ({ ...prev, anchorTextureUrl: undefined }))
                        }
                        className="px-2 rounded-lg bg-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Planet Visual Scale</span>
                    <span className="font-mono text-[#2BE4FF]">{planetScale}%</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={155}
                    step={5}
                    value={planetScale}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      commitChange((prev) => ({
                        ...prev,
                        objectScales: {
                          ...prev.objectScales,
                          obstacle: Number((pct / 100).toFixed(2)),
                        },
                      }));
                    }}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Anchor Behavior Style
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['planets', 'Planets'],
                        ['grapple_hooks', 'Hooks'],
                        ['nebula_cores', 'Cores'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCapParam('world.orbital_slingshot', 'anchorStyle', id)}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          anchorStyle === id
                            ? 'bg-[#9B83FF]/20 border-[#9B83FF] text-white'
                            : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {[
                  { label: 'Orbit Speed', cap: 'physics.orbital_slingshot', key: 'orbitSpeedRad', val: orbitSpeedRad, min: 1.5, max: 4.2, step: 0.1, unit: ' rad/s' },
                  { label: 'Launch Speed', cap: 'physics.orbital_slingshot', key: 'launchSpeedPx', val: launchSpeedPx, min: 320, max: 620, step: 10, unit: ' px/s' },
                  { label: 'Capture Radius', cap: 'physics.orbital_slingshot', key: 'captureRadiusPx', val: captureRadiusPx, min: 42, max: 74, step: 2, unit: ' px' },
                  { label: 'Magnet Assist', cap: 'physics.orbital_slingshot', key: 'magnetAssist', val: magnetAssist, min: 0, max: 0.65, step: 0.05, unit: '' },
                  { label: 'Target Anchors', cap: 'world.orbital_slingshot', key: 'targetAnchors', val: targetAnchors, min: 6, max: 18, step: 1, unit: '' },
                ].map((ctrl) => (
                  <label key={ctrl.key} className="block space-y-1">
                    <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      <span>{ctrl.label}</span>
                      <span className="font-mono text-[#2BE4FF]">{ctrl.val}{ctrl.unit}</span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      step={ctrl.step}
                      value={ctrl.val}
                      onChange={(e) => setCapParam(ctrl.cap, ctrl.key, Number(e.target.value))}
                      className="w-full accent-[#2BE4FF]"
                    />
                  </label>
                ))}
              </div>
            );
          })()}

          {/* Platform / Bar Skin Selector (Cat Jump & Side-Scrollers) */}
          {selectedRole === 'obstacle' &&
            (manifest.controlProfile === 'tap_jump' || manifest.controlProfile === 'side_platformer') && (
              <div className="space-y-2 pb-2 border-b border-[#26334C]">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Platform / Bar Skin
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PLATFORM_SKIN_OPTIONS.map((sk) => (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => {
                        commitChange((prev) => ({
                          ...prev,
                          platformSkin: sk.id,
                          platformTextureUrl: undefined,
                        }));
                        playSfxPreview('click');
                        flashToast(`Platform skin: ${sk.label}`);
                      }}
                      className={`p-1.5 rounded-lg text-[10px] font-bold border cursor-pointer flex items-center gap-1.5 ${
                        !draft.platformTextureUrl && draft.platformSkin === sk.id
                          ? 'bg-[#2BE4FF]/20 border-[#2BE4FF] text-white'
                          : 'bg-[#0B1222] border-[#26334C] text-slate-300'
                      }`}
                    >
                      <span
                        className="w-5 h-3.5 rounded shrink-0 border border-white/20"
                        style={{ background: sk.swatch }}
                      />
                      <span className="truncate">{sk.label}</span>
                    </button>
                  ))}
                </div>
                {studioPacks.platforms.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {studioPacks.platforms.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() =>
                          commitChange((prev) => ({ ...prev, platformTextureUrl: pl.url }))
                        }
                        className={`p-1 rounded-lg border text-left cursor-pointer ${
                          draft.platformTextureUrl === pl.url
                            ? 'border-[#2BE4FF] bg-[#2BE4FF]/15 text-white'
                            : 'border-[#26334C] bg-[#0B1222] text-slate-300'
                        }`}
                      >
                        <img src={pl.url} alt={pl.label} className="w-full h-5 rounded object-cover" />
                        <div className="text-[9px] font-bold truncate mt-0.5">{pl.label}</div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-1.5">
                  <label className="flex-1 py-1.5 px-2.5 rounded-lg border border-dashed border-[#42547A] bg-[#0B1222] hover:bg-white/5 text-[10px] font-bold text-[#7CEEFF] flex items-center justify-center gap-1 cursor-pointer">
                    <Upload className="w-3 h-3" />
                    Upload Bar Texture
                    <input
                      type="file"
                      accept="image/png,image/webp,image/jpeg"
                      className="hidden"
                      onChange={(e) => void handleTextureUpload('platformTextureUrl', 256, 128, e)}
                    />
                  </label>
                  {draft.platformTextureUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((prev) => ({ ...prev, platformTextureUrl: undefined }))
                      }
                      className="px-2 rounded-lg bg-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}

          {/* Sliding Bars & Summit Controls (Cat Jump) */}
          {selectedObj.editableProps.includes('bar_spawner') && (() => {
            const baseBarWidth = getCapParam('behaviors.sliding_bar_spawner', 'baseBarWidth', 164);
            const baseSpeed = getCapParam('behaviors.sliding_bar_spawner', 'baseSpeed', 132);
            const summitBars = getCapParam('progression.summit_tower_campaign', 'summitBars', 12);
            return (
              <div className="space-y-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Bar Width</span>
                    <span className="font-mono text-[#2BE4FF]">{baseBarWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={110}
                    max={210}
                    step={4}
                    value={baseBarWidth}
                    onChange={(e) => setCapParam('behaviors.sliding_bar_spawner', 'baseBarWidth', Number(e.target.value))}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Slide Speed</span>
                    <span className="font-mono text-[#2BE4FF]">{baseSpeed}</span>
                  </div>
                  <input
                    type="range"
                    min={95}
                    max={210}
                    step={5}
                    value={baseSpeed}
                    onChange={(e) => setCapParam('behaviors.sliding_bar_spawner', 'baseSpeed', Number(e.target.value))}
                    className="w-full accent-[#2BE4FF]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    <span>Summit Floors</span>
                    <span className="font-mono text-[#FFC96B]">{summitBars}</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={20}
                    step={1}
                    value={summitBars}
                    onChange={(e) => setCapParam('progression.summit_tower_campaign', 'summitBars', Number(e.target.value))}
                    className="w-full accent-[#FFC96B]"
                  />
                </label>
              </div>
            );
          })()}

          {/* Sprite Picker (only when editableProps includes 'sprite') */}
          {selectedObj.editableProps.includes('sprite') &&
            (selectedRole === 'hero' || selectedRole === 'enemy' || selectedRole === 'collectible') && (
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Replace Sprite
              </div>
              <div className="grid grid-cols-2 gap-2">
                {castSprites.map((sp) => {
                  const isCurrent = draft.spriteSheetUrls[selectedRole] === sp.atlasUrl;
                  return (
                    <button
                      key={sp.slug}
                      type="button"
                      onClick={() => {
                        commitChange((prev) => ({
                          ...prev,
                          spriteSheetUrls: {
                            ...prev.spriteSheetUrls,
                            [selectedRole]: sp.atlasUrl,
                          },
                          objectLabels: {
                            ...prev.objectLabels,
                            [selectedRole]: sp.name,
                          },
                        }));
                        playSfxPreview('click');
                        flashToast(`Swapped ${selectedObj.shortLabel} → ${sp.name}`);
                      }}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                        isCurrent
                          ? 'bg-[#2BE4FF]/15 border-[#2BE4FF] text-white'
                          : 'bg-[#0B1222] border-[#26334C] text-slate-300 hover:border-[#2BE4FF]/50'
                      }`}
                    >
                      <div className="h-12 flex items-center justify-center rounded-lg bg-[#070B1E]/70 mb-1.5 overflow-hidden">
                        <AnimatedSpriteThumbnail entry={sp} size={44} />
                      </div>
                      <div className="text-[11px] font-bold truncate">{sp.name}</div>
                    </button>
                  );
                })}
              </div>

              <label className="mt-1 w-full py-2 px-3 rounded-xl border border-dashed border-[#42547A] bg-[#0B1222] hover:bg-white/5 text-[11px] font-bold text-[#7CEEFF] flex items-center justify-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Custom Sprite
                <input
                  type="file"
                  accept="image/png,image/webp,image/jpeg"
                  className="hidden"
                  onChange={(e) => void handleSpriteUpload(selectedRole, e)}
                />
              </label>
            </div>
          )}

          {/* Object Display Name */}
          {selectedObj.editableProps.includes('name') && selectedRole !== 'environment' && (
            <label className="block space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Object Name
              </span>
              <input
                type="text"
                maxLength={32}
                value={draft.objectLabels[selectedRole] ?? selectedObj.label}
                onChange={(e) =>
                  commitChange((prev) => ({
                    ...prev,
                    objectLabels: {
                      ...prev.objectLabels,
                      [selectedRole]: e.target.value,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-xs text-white focus:border-[#2BE4FF] focus:outline-none"
              />
            </label>
          )}

          {/* Visual Scale Slider */}
          {selectedObj.editableProps.includes('scale') &&
            (selectedRole === 'hero' || selectedRole === 'enemy' || selectedRole === 'collectible') && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                <span>Visual Scale</span>
                <span className="font-mono text-[#2BE4FF]">{currentScale}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={currentScale}
                onChange={(e) => {
                  const pct = Number(e.target.value);
                  commitChange((prev) => ({
                    ...prev,
                    objectScales: {
                      ...prev.objectScales,
                      [selectedRole]: Number((pct / 100).toFixed(2)),
                    },
                  }));
                }}
                className="w-full accent-[#2BE4FF]"
              />
              <div className="text-[10px] text-slate-500">
                Physics collision box stays locked for fair gameplay.
              </div>
            </div>
          )}

          {/* Platformer Movement Presets (ONLY on games with physics.platformer_2d) */}
          {selectedObj.editableProps.includes('platformer_physics') && (
            <div className="space-y-2.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Movement Preset
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {MOVEMENT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyMovementPreset(p.id)}
                    className="py-1.5 px-2.5 rounded-lg bg-[#0B1222] hover:bg-[#2BE4FF]/15 border border-[#26334C] text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Side-Scroller Abilities (ONLY when controls.platformer_moveset exists) */}
          {selectedObj.editableProps.includes('abilities') && (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer">
                <span>Double Jump</span>
                <input
                  type="checkbox"
                  checked={getCapParam('controls.platformer_moveset', 'allowDoubleJump', false)}
                  onChange={(e) => setCapParam('controls.platformer_moveset', 'allowDoubleJump', e.target.checked)}
                  className="accent-[#2BE4FF]"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-[11px] font-semibold text-slate-200 cursor-pointer">
                <span>Dash</span>
                <input
                  type="checkbox"
                  checked={getCapParam('controls.platformer_moveset', 'allowDash', false)}
                  onChange={(e) => setCapParam('controls.platformer_moveset', 'allowDash', e.target.checked)}
                  className="accent-[#2BE4FF]"
                />
              </label>
            </div>
          )}

          {/* Hero/Orbiter SFX Preview */}
          {selectedObj.editableProps.includes('audio') && selectedRole === 'hero' && (
            <button
              type="button"
              onClick={() => playSfxPreview('super')}
              className="w-full py-2 rounded-xl bg-[#0B1222] hover:bg-white/10 border border-[#26334C] text-[11px] font-bold text-[#FFC96B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Preview Action Sound
            </button>
          )}

          {/* Enemy Behavior Presets (Side-Scrollers only) */}
          {selectedObj.editableProps.includes('enemy_behavior') && (
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Behavior Preset
              </div>
              <div className="space-y-1.5">
                {ENEMY_BEHAVIORS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      updateCapabilityParam(
                        (id) => id.includes('enemy') || id.includes('hazard'),
                        'speedMultiplier',
                        b.speedScale
                      );
                      flashToast(`Enemy pace: ${b.label}`);
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-[#0B1222] hover:bg-[#9B83FF]/15 border border-[#26334C] text-left text-[11px] font-bold text-slate-200 cursor-pointer"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Surface Colors (tint) */}
          {selectedObj.editableProps.includes('tint') && selectedRole !== 'environment' && (
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Surface Colors
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['primary', 'Primary'],
                    ['accent', 'Accent'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1 text-[11px] text-slate-300 font-semibold">
                    <span>{label}</span>
                    <input
                      type="color"
                      value={
                        typeof currentPalette[key] === 'string'
                          ? currentPalette[key]!
                          : key === 'primary'
                            ? '#2BE4FF'
                            : '#FFC96B'
                      }
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          customPalette: {
                            ...(prev.customPalette ?? {}),
                            [key]: e.target.value,
                          },
                        }))
                      }
                      className="w-full h-9 rounded-lg border border-[#26334C] bg-[#0B1222] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Background / Biome & Audio Inspector */}
          {selectedRole === 'environment' && (
            <div className="space-y-3.5">
              {/* Illustrated Biome Scenery Gallery (Starter SVGs + ComfyUI Pack Manifest) */}
              {studioPacks.biomes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Illustrated Biomes
                    </span>
                    {draft.backgroundImageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          commitChange((prev) => ({ ...prev, backgroundImageUrl: undefined }))
                        }
                        className="text-[10px] font-bold text-[#2BE4FF] hover:underline cursor-pointer"
                      >
                        Procedural Only
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                    {studioPacks.biomes.map((biome) => {
                      const active = draft.backgroundImageUrl === biome.url;
                      return (
                        <button
                          key={biome.id}
                          type="button"
                          onClick={() => {
                            commitChange((prev) => ({
                              ...prev,
                              backgroundImageUrl: biome.url,
                              ...(biome.palette ? { customPalette: { ...biome.palette } } : {}),
                            }));
                            playSfxPreview('combo');
                            flashToast(`Biome: ${biome.label}`);
                          }}
                          className={`p-1.5 rounded-xl border text-left cursor-pointer transition-colors ${
                            active
                              ? 'border-[#2BE4FF] bg-[#2BE4FF]/15 text-white'
                              : 'border-[#26334C] bg-[#0B1222] text-slate-300 hover:border-[#2BE4FF]/45'
                          }`}
                        >
                          <img
                            src={biome.url}
                            alt={biome.label}
                            className="w-full h-11 rounded-md object-cover mb-1 border border-white/10"
                          />
                          <div className="text-[10px] font-bold truncate">{biome.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Procedural Atmosphere Presets
                  </span>
                  {!draft.disableAtmosphere && (
                    <button
                      type="button"
                      onClick={() => {
                        commitChange((prev) => ({
                          ...prev,
                          disableAtmosphere: true,
                          worldSpec: undefined,
                          backdrop: undefined,
                        }));
                        flashToast('Procedural atmosphere disabled');
                      }}
                      className="text-[10px] font-bold text-[#2BE4FF] hover:underline cursor-pointer"
                    >
                      None / Clear
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-[195px] overflow-y-auto pr-1">
                  <button
                    type="button"
                    onClick={() => {
                      commitChange((prev) => ({
                        ...prev,
                        disableAtmosphere: true,
                        worldSpec: undefined,
                        backdrop: undefined,
                      }));
                      flashToast('Procedural atmosphere disabled');
                    }}
                    className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                      draft.disableAtmosphere
                        ? 'border-[#2BE4FF] bg-[#2BE4FF]/15 text-white'
                        : 'border-[#26334C] bg-[#0B1222] text-slate-300 hover:border-[#2BE4FF]/45'
                    }`}
                  >
                    <div className="h-6 rounded-md mb-1 border border-dashed border-white/25 bg-[#070B1E] flex items-center justify-center text-[9px] font-mono uppercase text-slate-400">
                      Off
                    </div>
                    <div className="text-[10px] font-bold truncate">None (Off)</div>
                  </button>
                  {STUDIO_WORLD_REGISTRY.slice(0, 8).map((entry) => {
                    const active =
                      !draft.disableAtmosphere && draft.worldSpec?.id === entry.worldSpec.id;
                    return (
                      <button
                        key={entry.worldSpec.id}
                        type="button"
                        onClick={() => applyWorldPreset(entry.worldSpec)}
                        className={`p-2 rounded-xl border text-left cursor-pointer transition-colors ${
                          active
                            ? 'border-[#2BE4FF] bg-[#2BE4FF]/15 text-white'
                            : 'border-[#26334C] bg-[#0B1222] text-slate-300 hover:border-[#2BE4FF]/45'
                        }`}
                      >
                        <div
                          className="h-6 rounded-md mb-1 border border-white/10"
                          style={{
                            background: `linear-gradient(135deg, ${entry.worldSpec.environment.skyTop}, ${entry.worldSpec.environment.skyBottom})`,
                          }}
                        />
                        <div className="text-[10px] font-bold truncate">{entry.worldSpec.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => bgUploadRef.current?.click()}
                  className="flex-1 py-2 rounded-xl bg-[#0B1222] hover:bg-white/10 border border-dashed border-[#42547A] text-[#7CEEFF] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Custom BG
                </button>
                {draft.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      commitChange((prev) => ({ ...prev, backgroundImageUrl: undefined }))
                    }
                    className="px-2.5 py-2 rounded-xl bg-white/10 text-slate-300 text-[11px] font-bold cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Soundtrack &amp; SFX Pack
                </div>
                <select
                  value={draft.musicTrackId}
                  onChange={(e) => {
                    const track = SOUNDTRACK_OPTIONS.find((t) => t.id === e.target.value);
                    if (!track) return;
                    commitChange((prev) => ({
                      ...prev,
                      musicTrackId: track.id,
                      audioPack: track.pack,
                    }));
                    juiceAudioRef.current?.setConfig({ pack: track.pack });
                    juiceAudioRef.current?.play('combo');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-xs text-white"
                >
                  {SOUNDTRACK_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} ({t.pack})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => playSfxPreview('combo')}
                  className="w-full py-1.5 rounded-xl bg-[#0B1222] hover:bg-white/10 border border-[#26334C] text-[11px] font-bold text-[#FFC96B] inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Preview Audio Pack
                </button>
              </div>
            </div>
          )}

          {/* Collapsed Advanced Capabilities Drawer (Power Users / Devs) */}
          <div className="rounded-xl bg-[#0B1222] border border-[#26334C] overflow-hidden">
            <button
              type="button"
              onClick={() => setAdvancedOpen((o) => !o)}
              aria-expanded={advancedOpen}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-white/5"
            >
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-200 min-w-0">
                <Sliders className="w-3.5 h-3.5 text-[#9B83FF] shrink-0" />
                <span className="truncate">Advanced Capabilities ({draft.bindings.length})</span>
              </span>
              <span className="inline-flex items-center gap-1.5 shrink-0">
                <span className="px-1.5 py-0.5 rounded bg-[#30284C] text-[9px] font-bold uppercase tracking-wider text-[#C7B9FF]">
                  Power
                </span>
                {advancedOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                )}
              </span>
            </button>

            {advancedOpen && (
              <div className="px-3 pb-3 pt-1 border-t border-[#26334C] max-h-[300px] overflow-y-auto space-y-3">
                {draft.bindings.map((binding) => {
                  const def = getStudioCapability(binding.capabilityId);
                  if (!def) return null;
                  const params = def.parameters.filter(
                    (p) => p.type === 'number' || p.type === 'boolean' || p.type === 'enum'
                  );
                  if (params.length === 0) return null;
                  return (
                    <div key={def.id} className="space-y-2 pt-1 border-t border-white/5 first:border-t-0 first:pt-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-extrabold text-white truncate">
                          {def.title}
                        </span>
                        <span className="text-[9px] font-mono text-slate-500 truncate">
                          {def.id}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {params.map((param) => {
                          const currVal =
                            binding.params?.[param.key] !== undefined
                              ? binding.params[param.key]!
                              : param.defaultValue;
                          if (param.type === 'boolean') {
                            return (
                              <label
                                key={param.key}
                                className="flex items-center justify-between gap-2 text-[11px] text-slate-300 cursor-pointer"
                              >
                                <span className="font-mono text-[10px] truncate">{param.key}</span>
                                <input
                                  type="checkbox"
                                  checked={Boolean(currVal)}
                                  onChange={(e) => setCapParam(def.id, param.key, e.target.checked)}
                                  className="accent-[#2BE4FF]"
                                />
                              </label>
                            );
                          }
                          if (param.type === 'enum' && param.enumValues) {
                            return (
                              <label key={param.key} className="block space-y-0.5 text-[10px] text-slate-300">
                                <span className="font-mono text-slate-400">{param.key}</span>
                                <select
                                  value={String(currVal)}
                                  onChange={(e) => setCapParam(def.id, param.key, e.target.value)}
                                  className="w-full px-2 py-1 rounded-lg bg-[#101728] border border-[#26334C] text-[11px] text-white"
                                >
                                  {param.enumValues.map((opt) => (
                                    <option key={String(opt)} value={String(opt)}>
                                      {String(opt)}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            );
                          }
                          const numVal = Number(currVal);
                          return (
                            <label key={param.key} className="block space-y-0.5">
                              <div className="flex justify-between text-[10px]">
                                <span className="font-mono text-slate-400 truncate">{param.key}</span>
                                <span className="font-mono text-[#2BE4FF]">{numVal}</span>
                              </div>
                              <input
                                type="range"
                                min={param.min ?? 0}
                                max={param.max ?? Math.max(100, numVal)}
                                step={param.step ?? 1}
                                value={Number.isFinite(numVal) ? numVal : 0}
                                onChange={(e) => setCapParam(def.id, param.key, Number(e.target.value))}
                                className="w-full accent-[#2BE4FF]"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Save Button Shortcut */}
          <button
            type="button"
            onClick={() => setSaveOpen(true)}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#9B83FF] text-[#070B1E] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Save Remix &amp; Share URL
          </button>
        </aside>
      </div>

      {/* Save as Remix Dialog */}
      {saveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save visual remix"
          className="fixed inset-0 z-[70] bg-[#070B1E]/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-3xl bg-[#101728] border border-[#2BE4FF]/35 p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#2BE4FF]">
                  Save as Remix
                </div>
                <h3 className="font-display text-xl font-extrabold text-white mt-0.5">
                  Keep original safe &amp; save your version
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSaveOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 text-white cursor-pointer"
                aria-label="Close save dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-xs space-y-1">
                <span className="font-bold text-slate-300">Remix Title</span>
                <input
                  type="text"
                  maxLength={48}
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-white text-xs"
                />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-bold text-slate-300">Creator Handle</span>
                <input
                  type="text"
                  maxLength={28}
                  value={authorDisplay}
                  onChange={(e) => setAuthorDisplay(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B1222] border border-[#26334C] text-white text-xs"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Visibility (defaults to Private)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['private', 'Private', Lock],
                    ['friends', 'Friends', Link2],
                    ['public', 'Public', Globe],
                  ] as const
                ).map(([id, label, Icon]) => {
                  const active = visibility === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setVisibility(id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer border ${
                        active
                          ? id === 'public'
                            ? 'bg-emerald-500/25 border-emerald-400/55 text-emerald-200'
                            : id === 'friends'
                              ? 'bg-amber-500/25 border-amber-400/55 text-amber-200'
                              : 'bg-white/15 border-white/30 text-white'
                          : 'bg-[#0B1222] border-[#26334C] text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {draftErrors.length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                {draftErrors[0]}
              </div>
            )}

            {!saveResult?.slug ? (
              <button
                type="button"
                disabled={saving || draftErrors.length > 0 || !certReport.certified}
                onClick={() => void handleSaveRemix()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#FFC96B] to-orange-400 text-[#070B1E] font-extrabold text-xs disabled:opacity-50 cursor-pointer"
              >
                {saving
                  ? 'Saving Remix…'
                  : visibility === 'private'
                    ? 'Save Private Remix'
                    : visibility === 'friends'
                      ? 'Save Friends / Link Remix'
                      : 'Publish Public Remix'}
              </button>
            ) : (
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 space-y-2.5 text-xs">
                <div className="font-extrabold text-emerald-200">Remix saved &amp; certified!</div>
                <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#070B1E]/80 border border-white/10">
                  <code className="text-[11px] text-[#7CEEFF] truncate flex-1">
                    {buildAbsolutePlayUrl(saveResult.slug)}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleShareSaved(true)}
                    className="p-1 rounded bg-white/10 text-white cursor-pointer"
                    aria-label="Copy URL"
                  >
                    {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={saveResult.playUrl}
                    className="py-2 rounded-xl bg-amber-400 text-[#070B1E] font-extrabold text-center no-underline inline-flex items-center justify-center gap-1"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play Now
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleShareSaved(false)}
                    className="py-2 rounded-xl bg-[#2BE4FF]/20 border border-[#2BE4FF]/45 text-[#7CEEFF] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share URL
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['private', 'friends', 'public'] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      disabled={updatingVis}
                      onClick={() => void handleQuickVisibilityFlip(id)}
                      className={`py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                        saveResult.visibility === id
                          ? 'bg-emerald-400 text-[#070B1E]'
                          : 'bg-[#070B1E]/70 text-slate-300'
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setSaveOpen(false);
                      onOpenMyRemixes?.();
                    }}
                    className="text-[#7CEEFF] font-bold underline bg-transparent border-0 p-0 cursor-pointer inline-flex items-center gap-1"
                  >
                    <GitFork className="w-3 h-3" />
                    Open My Remixes
                  </button>
                  {saveResult.visibility === 'public' && (
                    <a
                      href={`/?g=${encodeURIComponent(saveResult.slug)}`}
                      className="text-emerald-200 font-bold underline inline-flex items-center gap-0.5"
                    >
                      View in Feed
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}

            {saveResult?.error && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                {saveResult.error}
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[80] px-4 py-2.5 rounded-xl bg-[#101733] border border-[#2BE4FF]/50 text-xs font-bold text-white shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

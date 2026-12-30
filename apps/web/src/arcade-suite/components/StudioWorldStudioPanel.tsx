import {
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  Download,
  Eye,
  EyeOff,
  GitFork,
  Globe,
  Layers,
  Loader2,
  Palette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FACTORY_CATALOG_PACKAGES,
  STUDIO_BACKDROP_PARTICLE_MOTIONS,
  STUDIO_BACKDROP_PARTICLE_SHAPES,
  STUDIO_BACKDROP_WASH_KINDS,
  STUDIO_PALETTE_FIELDS,
  STUDIO_WORLD_BIOME_IDS,
  STUDIO_WORLD_GROUND_SURFACES,
  STUDIO_WORLD_LANDMARK_KINDS,
  STUDIO_WORLD_PRESETS,
  STUDIO_WORLD_REGISTRY,
  STUDIO_WORLD_SURFACE_FINISHES,
  STUDIO_WORLD_TIME_OF_DAY_OPTIONS,
  STUDIO_WORLD_WEATHER_KINDS,
  applyDeterministicWorldDirector,
  createStudioSimulation,
  forkGamePackageV2,
  reconcileWorldLayerOrder,
  sanitizeStudioWorldSpec,
  type GamePackageV2,
  type StudioBackdropParticleLayer,
  type StudioBackdropParticleMotion,
  type StudioBackdropParticleShape,
  type StudioBackdropWashKind,
  type StudioBackdropWashLayer,
  type StudioScenePalette,
  type StudioSimulation,
  type StudioSimulationSnapshot,
  type StudioWorldBiomeId,
  type StudioWorldDepthBand,
  type StudioWorldDirectorMode,
  type StudioWorldGroundSurface,
  type StudioWorldLandmark,
  type StudioWorldLandmarkKind,
  type StudioWorldSpec,
  type StudioWorldSurfaceFinish,
  type StudioWorldTimeOfDay,
  type StudioWorldWeatherKind,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';
import { useStudioAssetPacks, type StudioAssetPackEntry } from '../../services/studio-asset-packs';
import { StudioResponsiveStageFrame } from './StudioResponsiveStageFrame';
import { StudioPackageRenderer } from '../game/studioPackageRenderer';

const StudioPackage3DCanvas = lazy(() =>
  import('./StudioPackage3DCanvas').then((m) => ({ default: m.StudioPackage3DCanvas }))
);

interface WorldHistoryEntry {
  world: StudioWorldSpec;
  label: string;
}

interface CloudWorldItem {
  slug: string;
  name: string;
  summary: string;
  biomeId: string;
  templateKind: 'system' | 'community' | 'user';
  author: string;
  worldSpec: StudioWorldSpec;
  backgroundImageUrl?: string;
  sourceBadge?: string;
  tags?: string[];
  isIllustratedPack?: boolean;
}

export interface StudioWorldStudioPanelProps {
  initialWorld?: StudioWorldSpec;
  onUseWorldInFactory: (world: StudioWorldSpec, slug?: string) => void;
  onOpenInVisualRemix?: (opts: {
    world: StudioWorldSpec;
    backgroundImageUrl?: string;
    label?: string;
  }) => void;
}

const MAX_HISTORY = 30;

function cloneWorld(w: StudioWorldSpec): StudioWorldSpec {
  return JSON.parse(JSON.stringify(w)) as StudioWorldSpec;
}

function worldSpecFromBiomePack(entry: StudioAssetPackEntry): StudioWorldSpec {
  const base = cloneWorld(STUDIO_WORLD_PRESETS[8]!);
  const pal = entry.palette;
  return {
    ...base,
    id: `pack-${entry.id}`,
    name: entry.label,
    summary: entry.tags?.length
      ? `Illustrated biome (${entry.tags.join(', ')})`
      : 'Illustrated studio biome pack',
    environment: {
      ...base.environment,
      ...(pal?.bgTop ? { skyTop: pal.bgTop } : {}),
      ...(pal?.bgBottom ? { skyBottom: pal.bgBottom } : {}),
    },
    palette: {
      ...base.palette,
      ...(pal ?? {}),
    },
  };
}

function toHexInput(hex: string): string {
  const t = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(t)) return t;
  if (/^#[0-9a-fA-F]{3}$/.test(t)) {
    const [, r, g, b] = t.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#2BE4FF';
}

const DIRECTOR_QUICK_EXAMPLES: Array<{ mode: StudioWorldDirectorMode; label: string; prompt: string }> = [
  { mode: 'create', label: 'Floating Islands Sunset', prompt: 'Create a magical floating island world at sunset' },
  { mode: 'modify', label: 'Denser Clouds + Waterfalls', prompt: 'Make the clouds denser and add waterfalls' },
  { mode: 'transform', label: 'Dark Fantasy Shift', prompt: 'Turn this peaceful world into a dark fantasy environment' },
];

export function StudioWorldStudioPanel({
  initialWorld,
  onUseWorldInFactory,
  onOpenInVisualRemix,
}: StudioWorldStudioPanelProps) {
  const { packs: studioPacks } = useStudioAssetPacks();
  const seedWorld = useMemo(
    () => cloneWorld(initialWorld ?? STUDIO_WORLD_PRESETS[8]!),
    [initialWorld]
  );

  const [history, setHistory] = useState<WorldHistoryEntry[]>([
    { world: seedWorld, label: `Loaded ${seedWorld.name}` },
  ]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const currentWorld = history[historyIdx]?.world ?? seedWorld;

  const [libraryFilter, setLibraryFilter] = useState<
    'all' | 'illustrated' | 'game_import' | 'canonical' | 'cloud'
  >('all');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [cloudWorlds, setCloudWorlds] = useState<CloudWorldItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string | undefined>(seedWorld.id);
  const [selectedBackdropImageUrl, setSelectedBackdropImageUrl] = useState<string | null>(null);
  const [selectedBackdropLabel, setSelectedBackdropLabel] = useState<string | null>(null);
  const [showProceduralOverlay, setShowProceduralOverlay] = useState<boolean>(false);

  // Preview & Inspector state
  const [renderMode, setRenderMode] = useState<'2d' | '3d'>('2d');
  const [hostGameSlug, setHostGameSlug] = useState<string>('world-only');
  const [subTab, setSubTab] = useState<'director' | 'layers' | 'env' | 'lighting' | 'palette'>('director');

  // AI Director state
  const [directorMode, setDirectorMode] = useState<StudioWorldDirectorMode>('modify');
  const [directorPrompt, setDirectorPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDiff, setAiDiff] = useState<{ summary: string; changes: string[]; source: string } | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const [saveVisibility, setSaveVisibility] = useState<'user' | 'community'>('community');

  // Live Renderer + Simulation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<StudioPackageRenderer | null>(null);
  const simRef = useRef<StudioSimulation | null>(null);
  const snapshotRef = useRef<StudioSimulationSnapshot | null>(null);
  const renderModeRef = useRef<'2d' | '3d'>(renderMode);
  renderModeRef.current = renderMode;

  const pushWorldRevision = useCallback(
    (next: StudioWorldSpec, label: string) => {
      const clean = sanitizeStudioWorldSpec(next);
      if (!clean) return;
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const appended = [...sliced, { world: cloneWorld(clean), label }];
        if (appended.length > MAX_HISTORY) {
          const trimmed = appended.slice(appended.length - MAX_HISTORY);
          setHistoryIdx(trimmed.length - 1);
          return trimmed;
        }
        setHistoryIdx(appended.length - 1);
        return appended;
      });
    },
    [historyIdx]
  );

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    setHistoryIdx((idx) => Math.max(0, idx - 1));
    setStatusBanner(null);
  }, [canUndo]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    setHistoryIdx((idx) => Math.min(history.length - 1, idx + 1));
    setStatusBanner(null);
  }, [canRedo, history.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  // Fetch unified worlds library (canonical presets + D1 saved worlds)
  useEffect(() => {
    let active = true;
    void fetch(`${getApiBaseUrl()}/api/studio/worlds`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { worlds?: CloudWorldItem[] } | null) => {
        if (!active || !Array.isArray(data?.worlds)) return;
        setCloudWorlds(data.worlds);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Build preview host GamePackageV2 with currentWorld attached
  const previewPkg = useMemo(() => {
    const base =
      FACTORY_CATALOG_PACKAGES.find((p) => p.slug === hostGameSlug) ?? FACTORY_CATALOG_PACKAGES[0]!;
    return forkGamePackageV2(base, {
      title: `${base.spec.title} • ${currentWorld.name}`.slice(0, 48),
      world: currentWorld,
      customPalette: currentWorld.palette,
    }).pkg;
  }, [hostGameSlug, currentWorld]);

  useEffect(() => {
    simRef.current = createStudioSimulation(previewPkg, { seed: `world-studio:${previewPkg.slug}` });
    snapshotRef.current = simRef.current.getSnapshot();
  }, [previewPkg]);

  useEffect(() => {
    const renderer = new StudioPackageRenderer(
      previewPkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png',
      previewPkg.spec.assets.spriteSheetUrls.enemy,
      previewPkg.spec.assets.spriteSheetUrls.collectible
    );
    renderer.setBackgroundImageUrl(selectedBackdropImageUrl);
    renderer.setSkinOptions({
      disableAtmosphere: Boolean(selectedBackdropImageUrl && !showProceduralOverlay),
    });
    rendererRef.current = renderer;

    let rafId = 0;
    let frameTick = 0;
    const loop = () => {
      frameTick += 1;
      const sim = simRef.current;
      if (sim) {
        let snap: StudioSimulationSnapshot;
        if (hostGameSlug === 'world-only') {
          const baseSnap = sim.getSnapshot();
          snap = {
            ...baseSnap,
            elapsedSec: Number((frameTick / 60).toFixed(3)),
            scene: baseSnap.scene
              ? {
                  ...baseSnap.scene,
                  camera: {
                    ...baseSnap.scene.camera,
                    x: Math.sin(frameTick * 0.01) * 40,
                    y: 0,
                    showTowerRails: false,
                  },
                  nodes: [],
                  hitGrid: undefined,
                }
              : undefined,
          };
        } else {
          const botIn = sim.getCoPilotInput?.() ?? {};
          snap = sim.step(botIn);
          if (snap.status !== 'PLAYING' && frameTick % 90 === 0) {
            const nextSim = createStudioSimulation(previewPkg, { seed: `ws:${frameTick}` });
            simRef.current = nextSim;
            snap = nextSim.getSnapshot();
          }
        }
        snapshotRef.current = snap;
        const canvas = canvasRef.current;
        if (renderModeRef.current === '2d' && canvas) {
          const rect = canvas.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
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
              renderer.render(ctx, snap, rect.width, rect.height);
            }
          }
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      renderer.dispose();
    };
  }, [hostGameSlug, previewPkg]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setBackgroundImageUrl(selectedBackdropImageUrl);
    renderer.setSkinOptions({
      disableAtmosphere: Boolean(selectedBackdropImageUrl && !showProceduralOverlay),
    });
  }, [selectedBackdropImageUrl, showProceduralOverlay]);

  const handleRunDirector = async (
    overrideMode?: StudioWorldDirectorMode,
    overridePrompt?: string
  ) => {
    const mode = overrideMode ?? directorMode;
    const prompt = (overridePrompt ?? directorPrompt).trim();
    if (prompt.length < 3) {
      setStatusBanner({ text: 'Describe the world operation (at least 3 characters).', tone: 'warn' });
      return;
    }
    setAiBusy(true);
    setStatusBanner(null);
    const recentEdits = history.slice(Math.max(0, historyIdx - 3), historyIdx + 1).map((h) => h.label);

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/world`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt,
          driverId: hostGameSlug === 'world-only' ? 'side_scroll' : undefined,
          currentWorld,
          recentEdits,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        worldSpec?: StudioWorldSpec;
        summary?: string;
        changes?: string[];
        source?: string;
        error?: string;
      };

      const nextSpec = data.worldSpec
        ? sanitizeStudioWorldSpec(data.worldSpec)
        : applyDeterministicWorldDirector({ mode, prompt, currentWorld }).worldSpec;
      if (!nextSpec) {
        setStatusBanner({ text: data.error || 'Could not synthesize world.', tone: 'warn' });
        return;
      }
      const label = `${mode.toUpperCase()}: ${prompt.slice(0, 28)}`;
      pushWorldRevision(nextSpec, label);
      setAiDiff({
        summary: data.summary || `${mode} applied to world`,
        changes: data.changes ?? [label],
        source: data.source || 'offline_deterministic',
      });
      setDirectorPrompt('');
    } catch {
      const fallback = applyDeterministicWorldDirector({ mode, prompt, currentWorld });
      pushWorldRevision(fallback.worldSpec, `${mode.toUpperCase()}: ${prompt.slice(0, 28)}`);
      setAiDiff({
        summary: fallback.summary,
        changes: fallback.changes,
        source: 'offline_deterministic',
      });
      setDirectorPrompt('');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveToLibrary = async (remixMode = false) => {
    setSavingCloud(true);
    setStatusBanner(null);
    try {
      const targetName = remixMode ? `${currentWorld.name} Remix`.slice(0, 48) : currentWorld.name;
      const specToSave = cloneWorld({ ...currentWorld, name: targetName });
      const res = await fetch(`${getApiBaseUrl()}/api/studio/worlds`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: targetName,
          description: specToSave.summary || `${specToSave.environment.biomeId} world preset`,
          templateKind: saveVisibility,
          worldSpec: specToSave,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        world?: CloudWorldItem;
        error?: string;
      };
      if (!res.ok || !data.world) {
        setStatusBanner({ text: data.error || 'Could not save world to library.', tone: 'warn' });
        return;
      }
      setCloudWorlds((prev) => [data.world!, ...prev.filter((w) => w.slug !== data.world!.slug)]);
      setSelectedSlug(data.world.slug);
      setStatusBanner({ text: `Saved "${data.world.name}" (${data.world.slug}) to World Library!`, tone: 'ok' });
    } catch (err) {
      setStatusBanner({ text: err instanceof Error ? err.message : 'Save failed.', tone: 'warn' });
    } finally {
      setSavingCloud(false);
    }
  };

  const handleExportWorldJson = () => {
    const blob = new Blob([JSON.stringify(currentWorld, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentWorld.id || 'studio-world'}.world.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateWorld = (mutator: (draft: StudioWorldSpec) => StudioWorldSpec, label: string) => {
    const next = mutator(cloneWorld(currentWorld));
    next.layerOrder = reconcileWorldLayerOrder(next);
    pushWorldRevision(next, label);
  };

  // Layer ordering helpers
  const layerMetaMap = useMemo(() => {
    const map = new Map<
      string,
      { kind: 'wash' | 'landmark' | 'particle'; title: string; visible: boolean; color: string }
    >();
    currentWorld.atmosphere.washes.forEach((w) =>
      map.set(w.id, { kind: 'wash', title: `Atmosphere: ${w.kind}`, visible: w.visible !== false, color: w.color })
    );
    currentWorld.landmarks.forEach((l) =>
      map.set(l.id, { kind: 'landmark', title: `Landmark: ${l.kind.replace('_', ' ')}`, visible: l.visible !== false, color: l.color })
    );
    currentWorld.particles.forEach((p) =>
      map.set(p.id, { kind: 'particle', title: `Particles: ${p.shape} (${p.motion})`, visible: p.visible !== false, color: p.color })
    );
    return map;
  }, [currentWorld]);

  const orderedLayerIds = useMemo(
    () => reconcileWorldLayerOrder(currentWorld),
    [currentWorld]
  );

  const moveLayer = (id: string, delta: -1 | 1) => {
    const idx = orderedLayerIds.indexOf(id);
    const swapIdx = idx + delta;
    if (idx < 0 || swapIdx < 0 || swapIdx >= orderedLayerIds.length) return;
    const nextOrder = [...orderedLayerIds];
    [nextOrder[idx], nextOrder[swapIdx]] = [nextOrder[swapIdx]!, nextOrder[idx]!];
    updateWorld((w) => ({ ...w, layerOrder: nextOrder }), 'Reordered layer');
  };

  const toggleLayerVisibility = (id: string) => {
    updateWorld(
      (w) => ({
        ...w,
        atmosphere: {
          ...w.atmosphere,
          washes: w.atmosphere.washes.map((x) => (x.id === id ? { ...x, visible: !(x.visible !== false) } : x)),
        },
        landmarks: w.landmarks.map((x) => (x.id === id ? { ...x, visible: !(x.visible !== false) } : x)),
        particles: w.particles.map((x) => (x.id === id ? { ...x, visible: !(x.visible !== false) } : x)),
      }),
      'Toggled layer visibility'
    );
  };

  const removeLayer = (id: string) => {
    updateWorld(
      (w) => ({
        ...w,
        atmosphere: { ...w.atmosphere, washes: w.atmosphere.washes.filter((x) => x.id !== id) },
        landmarks: w.landmarks.filter((x) => x.id !== id),
        particles: w.particles.filter((x) => x.id !== id),
      }),
      'Removed layer'
    );
  };

  // Unified Library Cards (Illustrated Studio Packs + 10 Built-in presets + 8 Harvested Game Worlds + D1 custom/community worlds)
  const libraryItems = useMemo(() => {
    const seen = new Set<string>();
    const list: CloudWorldItem[] = [];
    if (libraryFilter === 'all' || libraryFilter === 'illustrated') {
      for (const entry of studioPacks.biomes) {
        const slug = `pack:${entry.id}`;
        if (seen.has(slug)) continue;
        seen.add(slug);
        const worldSpec = worldSpecFromBiomePack(entry);
        list.push({
          slug,
          name: entry.label,
          summary: worldSpec.summary || 'Illustrated studio biome pack',
          biomeId: worldSpec.environment.biomeId,
          templateKind: 'system',
          author: entry.source === 'comfyui' ? 'ComfyUI Pack' : 'Studio Pack',
          worldSpec,
          backgroundImageUrl: entry.url,
          sourceBadge: entry.source === 'comfyui' ? 'ComfyUI' : 'Pack',
          tags: entry.tags,
          isIllustratedPack: true,
        });
      }
    }
    if (libraryFilter === 'all' || libraryFilter === 'game_import' || libraryFilter === 'canonical') {
      for (const entry of STUDIO_WORLD_REGISTRY) {
        if (libraryFilter === 'game_import' && entry.templateKind !== 'game_import') continue;
        if (libraryFilter === 'canonical' && entry.templateKind !== 'system') continue;
        seen.add(entry.slug);
        list.push({
          slug: entry.slug,
          name: entry.name,
          summary: entry.description,
          biomeId: entry.worldSpec.environment.biomeId,
          templateKind: 'system',
          author: entry.sourceGameName,
          worldSpec: entry.worldSpec,
        });
      }
    }
    if (libraryFilter === 'all' || libraryFilter === 'cloud') {
      for (const cw of cloudWorlds) {
        if (!seen.has(cw.slug)) {
          seen.add(cw.slug);
          list.push(cw);
        }
      }
    }
    const q = libraryQuery.trim().toLowerCase();
    return q
      ? list.filter((w) =>
          `${w.name} ${w.summary} ${w.biomeId} ${w.author} ${(w.tags ?? []).join(' ')}`
            .toLowerCase()
            .includes(q)
        )
      : list;
  }, [libraryFilter, libraryQuery, cloudWorlds, studioPacks.biomes]);

  return (
    <div className="space-y-4">
      {/* Top World Studio Header + Non-Destructive Undo / Redo Bar */}
      <div className="rounded-3xl bg-[#0D1528] border border-cyan-400/25 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-300" />
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-white">
              World Studio — {currentWorld.name}
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-cyan-400/15 text-cyan-300 text-[10px] font-bold uppercase">
              {currentWorld.environment.biomeId}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Design reusable 2D &amp; Three.js 3D worlds with composable environments, landmarks, lighting &amp; non-destructive AI direction.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            title="Redo (Ctrl+Y)"
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
            Redo
          </button>
          <button
            type="button"
            onClick={() => pushWorldRevision(seedWorld, 'Reset to initial')}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          {onOpenInVisualRemix && (
            <button
              type="button"
              onClick={() =>
                onOpenInVisualRemix({
                  world: currentWorld,
                  backgroundImageUrl: selectedBackdropImageUrl ?? undefined,
                  label: selectedBackdropLabel ?? currentWorld.name,
                })
              }
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Open in Visual Remix
            </button>
          )}
          <button
            type="button"
            onClick={() => onUseWorldInFactory(currentWorld, selectedSlug)}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Apply to Factory Game
          </button>
        </div>
      </div>

      {/* History Timeline Strip */}
      {history.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
            History ({historyIdx + 1}/{history.length}):
          </span>
          {history.map((entry, idx) => (
            <button
              key={`${idx}-${entry.label}`}
              type="button"
              onClick={() => setHistoryIdx(idx)}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer border ${
                idx === historyIdx
                  ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                  : 'bg-slate-900/80 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {idx + 1}. {entry.label}
            </button>
          ))}
        </div>
      )}

      {/* World Presets & Cloud Library Grid */}
      <div className="rounded-2xl bg-[#0D1528] border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-white">
            Canonical 8 Biomes, Game Imports &amp; Reusable World Templates
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={libraryQuery}
              onChange={(e) => setLibraryQuery(e.target.value)}
              placeholder="Search worlds (e.g. Hellfire, Cosmos)..."
              className="px-2.5 py-1 rounded-lg bg-slate-950 border border-white/15 text-[11px] text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
            />
            {(['all', 'illustrated', 'game_import', 'canonical', 'cloud'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setLibraryFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  libraryFilter === f ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                {f === 'all'
                  ? `All Worlds (${STUDIO_WORLD_REGISTRY.length + studioPacks.biomes.length + cloudWorlds.length})`
                  : f === 'illustrated'
                    ? `Illustrated Biomes (${studioPacks.biomes.length})`
                    : f === 'game_import'
                      ? 'Game Imports (8)'
                      : f === 'canonical'
                        ? 'Built-in Presets (10)'
                        : `Cloud (${cloudWorlds.length})`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2 max-h-80 overflow-y-auto pr-1">
          {libraryItems.map((item) => {
            const active = selectedSlug === item.slug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => {
                  setSelectedSlug(item.slug);
                  pushWorldRevision(cloneWorld(item.worldSpec), `Loaded ${item.name}`);
                  setSelectedBackdropImageUrl(item.backgroundImageUrl ?? null);
                  setSelectedBackdropLabel(item.backgroundImageUrl ? item.name : null);
                  setShowProceduralOverlay(!item.backgroundImageUrl);
                  setAiDiff(null);
                  setStatusBanner(null);
                }}
                className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                  active
                    ? 'bg-cyan-400/15 border-cyan-300 shadow'
                    : 'bg-slate-950/75 border-white/10 hover:border-white/25'
                }`}
              >
                {item.backgroundImageUrl ? (
                  <div className="h-14 rounded-lg mb-1.5 relative overflow-hidden border border-white/10 bg-[#070B16]">
                    <img
                      src={item.backgroundImageUrl}
                      alt={item.name}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-cyan-200 backdrop-blur-sm">
                      {item.sourceBadge ?? 'Pack'}
                    </span>
                    <span
                      className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border border-white/70 shadow"
                      style={{ backgroundColor: item.worldSpec.palette.primary }}
                    />
                  </div>
                ) : (
                  <div
                    className="h-14 rounded-lg mb-1.5 border border-white/10 flex items-center justify-between px-1.5"
                    style={{
                      background: `linear-gradient(180deg, ${item.worldSpec.environment.skyTop}, ${item.worldSpec.environment.skyBottom})`,
                    }}
                  >
                    <span className="px-1.5 py-0.5 rounded bg-black/45 text-[9px] font-bold text-slate-200 truncate max-w-[100px]">
                      {item.author}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/50 shrink-0"
                      style={{ backgroundColor: item.worldSpec.palette.primary }}
                    />
                  </div>
                )}
                <div className="text-xs font-extrabold text-white truncate">{item.name}</div>
                <div className="text-[10px] text-slate-400 truncate">
                  {item.isIllustratedPack
                    ? item.tags?.slice(0, 3).join(' · ') || 'Illustrated biome'
                    : `${item.worldSpec.environment.biomeId} · ${item.worldSpec.landmarks.length} landmarks`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace: Live Dual 2D/3D Preview + Subsystem Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left/Center: Live Stage Preview + Save/Export Controls */}
        <div className="lg:col-span-5 space-y-3">
          <div className="rounded-3xl bg-[#0D1528] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                aria-label="Preview inside game"
                value={hostGameSlug}
                onChange={(e) => setHostGameSlug(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
              >
                <option value="world-only">World Diorama Only</option>
                {FACTORY_CATALOG_PACKAGES.map((pkg) => (
                  <option key={pkg.slug} value={pkg.slug}>
                    In-Game: {pkg.spec.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setRenderMode((r) => (r === '2d' ? '3d' : '2d'))}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer ${
                  renderMode === '3d'
                    ? 'bg-indigo-500 border-indigo-400 text-white'
                    : 'bg-cyan-400/20 border-cyan-400/40 text-cyan-200'
                }`}
              >
                <Box className="w-3.5 h-3.5" />
                {renderMode.toUpperCase()} Live
              </button>
            </div>

            <StudioResponsiveStageFrame
              fillHeight={320}
              maxPreviewHeight={460}
              scaleMode="resize"
              label="Viewport"
            >
              <div className="w-full h-full overflow-hidden bg-[#050814]">
                {renderMode === '3d' ? (
                  <Suspense
                    fallback={
                      <div className="w-full h-full flex items-center justify-center text-xs text-cyan-200">
                        Loading 3D World Stage...
                      </div>
                    }
                  >
                    <StudioPackage3DCanvas
                      snapshot={snapshotRef.current}
                      getSnapshot={() => snapshotRef.current}
                      spriteUrl={previewPkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png'}
                      onTap={() => {}}
                    />
                  </Suspense>
                ) : (
                  <canvas ref={canvasRef} className="w-full h-full block" />
                )}
              </div>
            </StudioResponsiveStageFrame>

            {selectedBackdropImageUrl && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-cyan-500/10 border border-cyan-400/30">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={selectedBackdropImageUrl}
                    alt={selectedBackdropLabel ?? 'Illustrated backdrop'}
                    className="w-9 h-7 rounded-md object-cover border border-white/20 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300 leading-none">
                      Illustrated Backdrop
                    </div>
                    <div className="text-[11px] font-bold text-white truncate mt-0.5">
                      {selectedBackdropLabel ?? 'Studio Biome Pack'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowProceduralOverlay((v) => !v)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      showProceduralOverlay
                        ? 'bg-violet-500/25 border-violet-300/60 text-violet-100'
                        : 'bg-slate-950/70 border-white/15 text-slate-300'
                    }`}
                  >
                    Procedural Overlay: {showProceduralOverlay ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBackdropImageUrl(null);
                      setSelectedBackdropLabel(null);
                      setShowProceduralOverlay(true);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-slate-200 cursor-pointer"
                  >
                    Clear Image
                  </button>
                </div>
              </div>
            )}

            {/* Persistence Bar */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="col-span-2 flex items-center gap-2">
                <input
                  type="text"
                  maxLength={48}
                  value={currentWorld.name}
                  onChange={(e) =>
                    pushWorldRevision({ ...currentWorld, name: e.target.value }, 'Renamed world')
                  }
                  placeholder="World title..."
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                />
                <select
                  value={saveVisibility}
                  onChange={(e) => setSaveVisibility(e.target.value as 'user' | 'community')}
                  className="px-2 py-1.5 rounded-xl bg-slate-950 border border-white/15 text-[11px] font-bold text-slate-200"
                >
                  <option value="community">Public</option>
                  <option value="user">Private</option>
                </select>
              </div>
              <button
                type="button"
                disabled={savingCloud}
                onClick={() => void handleSaveToLibrary(false)}
                className="py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingCloud ? 'Saving...' : 'Save World'}
              </button>
              <button
                type="button"
                disabled={savingCloud}
                onClick={() => void handleSaveToLibrary(true)}
                className="py-2 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <GitFork className="w-3.5 h-3.5 text-cyan-300" />
                Duplicate Remix
              </button>
              <button
                type="button"
                onClick={handleExportWorldJson}
                className="col-span-2 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .world.json
              </button>
            </div>

            {statusBanner && (
              <div
                className={`text-[11px] px-3 py-2 rounded-xl ${
                  statusBanner.tone === 'ok'
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                    : 'bg-rose-500/15 text-rose-200 border border-rose-400/30'
                }`}
              >
                {statusBanner.text}
              </div>
            )}
          </div>
        </div>

        {/* Right: Composable Subsystems & AI Director */}
        <div className="lg:col-span-7 rounded-3xl bg-[#0D1528] border border-white/10 p-4 space-y-3">
          {/* Inspector Sub-Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-white/10 pb-2.5">
            {(
              [
                { id: 'director', label: 'AI Director', icon: Wand2 },
                { id: 'layers', label: `Layers (${orderedLayerIds.length})`, icon: Layers },
                { id: 'env', label: 'Environment & Landmarks', icon: Globe },
                { id: 'lighting', label: 'Lighting & Fog', icon: Sun },
                { id: 'palette', label: 'Palette & Finish', icon: Palette },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                  subTab === id
                    ? 'bg-indigo-500 text-white'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {subTab === 'director' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'create', label: 'Create New' },
                    { id: 'modify', label: 'Modify Current' },
                    { id: 'transform', label: 'Transform Mood' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDirectorMode(m.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border ${
                      directorMode === m.id
                        ? 'bg-indigo-500/25 border-indigo-300 text-indigo-200'
                        : 'bg-slate-950/70 border-white/10 text-slate-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={directorPrompt}
                  onChange={(e) => setDirectorPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleRunDirector();
                    }
                  }}
                  placeholder={
                    directorMode === 'create'
                      ? 'e.g. "Create a magical floating island world at sunset"'
                      : directorMode === 'modify'
                        ? 'e.g. "Make the clouds denser and add waterfalls"'
                        : 'e.g. "Turn this world into a dark fantasy environment"'
                  }
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white focus:border-indigo-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => void handleRunDirector()}
                  className="px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  Run Director
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {DIRECTOR_QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setDirectorMode(ex.mode);
                      void handleRunDirector(ex.mode, ex.prompt);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-300 cursor-pointer"
                  >
                    {ex.mode.toUpperCase()}: {ex.label}
                  </button>
                ))}
              </div>

              {aiDiff && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-300 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      {aiDiff.summary} ({aiDiff.source})
                    </span>
                    {canUndo && (
                      <button
                        type="button"
                        onClick={handleUndo}
                        className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Undo AI Edit
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {aiDiff.changes.map((c, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-full bg-slate-950/70 text-[10px] text-slate-300"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {subTab === 'layers' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={currentWorld.atmosphere.washes.length >= 4}
                  onClick={() =>
                    updateWorld(
                      (w) => ({
                        ...w,
                        atmosphere: {
                          ...w.atmosphere,
                          washes: [
                            ...w.atmosphere.washes,
                            {
                              id: `wash-${Date.now().toString(36).slice(-4)}`,
                              kind: 'clouds',
                              color: w.palette.primary,
                              secondaryColor: w.palette.accent,
                              intensity: 0.55,
                              scale: 1.2,
                              driftSpeed: 0.35,
                              depthBand: 'far',
                              visible: true,
                            },
                          ],
                        },
                      }),
                      'Added atmosphere wash'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/35 text-xs font-bold text-indigo-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Wash
                </button>
                <button
                  type="button"
                  disabled={currentWorld.landmarks.length >= 6}
                  onClick={() =>
                    updateWorld(
                      (w) => ({
                        ...w,
                        landmarks: [
                          ...w.landmarks,
                          {
                            id: `landmark-${Date.now().toString(36).slice(-4)}`,
                            kind: 'floating_islands',
                            color: w.palette.surface,
                            accentColor: w.palette.primary,
                            scale: 1.05,
                            opacity: 0.8,
                            parallax: 0.24,
                            depthBand: 'mid',
                            visible: true,
                          },
                        ],
                      }),
                      'Added landmark layer'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs font-bold text-emerald-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Landmark
                </button>
                <button
                  type="button"
                  disabled={currentWorld.particles.length >= 4}
                  onClick={() =>
                    updateWorld(
                      (w) => ({
                        ...w,
                        particles: [
                          ...w.particles,
                          {
                            id: `particles-${Date.now().toString(36).slice(-4)}`,
                            shape: 'star',
                            motion: 'twinkle',
                            density: 44,
                            speed: 1.1,
                            size: 2.2,
                            color: w.palette.primary,
                            parallax: 0.24,
                            depthBand: 'near',
                            visible: true,
                          },
                        ],
                      }),
                      'Added particle layer'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-xs font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Particles
                </button>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                {orderedLayerIds.map((id, idx) => {
                  const meta = layerMetaMap.get(id);
                  if (!meta) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-950/75 border border-white/10"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span
                          className={`text-xs font-bold truncate ${
                            meta.visible ? 'text-white' : 'text-slate-500 line-through'
                          }`}
                        >
                          {meta.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveLayer(id, -1)}
                          className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                          aria-label="Move layer up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === orderedLayerIds.length - 1}
                          onClick={() => moveLayer(id, 1)}
                          className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 cursor-pointer"
                          aria-label="Move layer down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleLayerVisibility(id)}
                          className="p-1 rounded bg-white/5 hover:bg-white/15 text-cyan-300 cursor-pointer"
                          aria-label="Toggle layer visibility"
                        >
                          {meta.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLayer(id)}
                          className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                          aria-label="Delete layer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {subTab === 'env' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Biome</span>
                  <select
                    value={currentWorld.environment.biomeId}
                    onChange={(e) =>
                      updateWorld(
                        (w) => ({
                          ...w,
                          environment: { ...w.environment, biomeId: e.target.value as StudioWorldBiomeId },
                        }),
                        'Updated biome'
                      )
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                  >
                    {STUDIO_WORLD_BIOME_IDS.map((b) => (
                      <option key={b.id} value={b.id}>{b.label}</option>
                    ))}
                  </select>
                </label>

                <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                  <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Ground Surface</span>
                  <select
                    value={currentWorld.environment.groundSurface}
                    onChange={(e) =>
                      updateWorld(
                        (w) => ({
                          ...w,
                          environment: { ...w.environment, groundSurface: e.target.value as StudioWorldGroundSurface },
                        }),
                        'Updated ground surface'
                      )
                    }
                    className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                  >
                    {STUDIO_WORLD_GROUND_SURFACES.map((g) => (
                      <option key={g.id} value={g.id}>{g.label}</option>
                    ))}
                  </select>
                </label>

                <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10 flex items-center gap-3">
                  <div>
                    <span className="block text-[10px] text-slate-400">Sky Top</span>
                    <input
                      type="color"
                      value={toHexInput(currentWorld.environment.skyTop)}
                      onChange={(e) =>
                        updateWorld(
                          (w) => ({ ...w, environment: { ...w.environment, skyTop: e.target.value.toUpperCase() } }),
                          'Updated sky top'
                        )
                      }
                      className="w-8 h-8 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400">Sky Bottom</span>
                    <input
                      type="color"
                      value={toHexInput(currentWorld.environment.skyBottom)}
                      onChange={(e) =>
                        updateWorld(
                          (w) => ({ ...w, environment: { ...w.environment, skyBottom: e.target.value.toUpperCase() } }),
                          'Updated sky bottom'
                        )
                      }
                      className="w-8 h-8 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Water Level</span>
                      <span>{Math.round((currentWorld.environment.waterLevel ?? 0) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.6}
                      step={0.05}
                      value={currentWorld.environment.waterLevel ?? 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateWorld(
                          (w) => ({
                            ...w,
                            environment: {
                              ...w.environment,
                              waterLevel: val > 0 ? val : undefined,
                              waterColor: w.environment.waterColor ?? '#38BDF8',
                            },
                          }),
                          'Updated water level'
                        );
                      }}
                      className="w-full accent-cyan-400"
                    />
                  </div>
                </div>
              </div>

              {/* Landmarks inline editor */}
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {currentWorld.landmarks.map((lm, idx) => (
                  <div
                    key={lm.id}
                    className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 items-center text-xs"
                  >
                    <select
                      value={lm.kind}
                      onChange={(e) =>
                        updateWorld(
                          (w) => ({
                            ...w,
                            landmarks: w.landmarks.map((x, i) =>
                              i === idx ? { ...x, kind: e.target.value as StudioWorldLandmarkKind } : x
                            ),
                          }),
                          'Changed landmark'
                        )
                      }
                      className="px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                    >
                      {STUDIO_WORLD_LANDMARK_KINDS.map((k) => (
                        <option key={k.id} value={k.id}>{k.label}</option>
                      ))}
                    </select>
                    <select
                      value={lm.depthBand}
                      onChange={(e) =>
                        updateWorld(
                          (w) => ({
                            ...w,
                            landmarks: w.landmarks.map((x, i) =>
                              i === idx ? { ...x, depthBand: e.target.value as StudioWorldDepthBand } : x
                            ),
                          }),
                          'Changed landmark depth'
                        )
                      }
                      className="px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                    >
                      <option value="far">Far Depth</option>
                      <option value="mid">Mid Depth</option>
                      <option value="near">Near Depth</option>
                    </select>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={toHexInput(lm.color)}
                        onChange={(e) =>
                          updateWorld(
                            (w) => ({
                              ...w,
                              landmarks: w.landmarks.map((x, i) =>
                                i === idx ? { ...x, color: e.target.value.toUpperCase() } : x
                              ),
                            }),
                            'Updated landmark color'
                          )
                        }
                        className="w-6 h-6 rounded bg-transparent cursor-pointer"
                      />
                      <span className="text-[10px] text-slate-400">Scale {lm.scale.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.1}
                      value={lm.scale}
                      onChange={(e) =>
                        updateWorld(
                          (w) => ({
                            ...w,
                            landmarks: w.landmarks.map((x, i) =>
                              i === idx ? { ...x, scale: Number(e.target.value) } : x
                            ),
                          }),
                          'Scaled landmark'
                        )
                      }
                      className="w-full accent-emerald-400"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {subTab === 'lighting' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Time of Day</span>
                <select
                  value={currentWorld.lighting.timeOfDay}
                  onChange={(e) =>
                    updateWorld(
                      (w) => ({
                        ...w,
                        lighting: { ...w.lighting, timeOfDay: e.target.value as StudioWorldTimeOfDay },
                      }),
                      'Updated time of day'
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                >
                  {STUDIO_WORLD_TIME_OF_DAY_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </label>

              <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Weather</span>
                <select
                  value={currentWorld.atmosphere.weather}
                  onChange={(e) =>
                    updateWorld(
                      (w) => ({
                        ...w,
                        atmosphere: { ...w.atmosphere, weather: e.target.value as StudioWorldWeatherKind },
                      }),
                      'Updated weather'
                    )
                  }
                  className="w-full px-2 py-1 rounded bg-slate-900 text-white border border-white/10"
                >
                  {STUDIO_WORLD_WEATHER_KINDS.map((w) => (
                    <option key={w.id} value={w.id}>{w.label}</option>
                  ))}
                </select>
              </label>

              <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                  <span>Fog Density</span>
                  <span className="font-mono text-cyan-300">{currentWorld.atmosphere.fogDensity.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.05}
                  value={currentWorld.atmosphere.fogDensity}
                  onChange={(e) =>
                    updateWorld(
                      (w) => ({ ...w, atmosphere: { ...w.atmosphere, fogDensity: Number(e.target.value) } }),
                      'Adjusted fog'
                    )
                  }
                  className="w-full accent-indigo-400"
                />
              </label>

              <label className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                  <span>Glow Multiplier</span>
                  <span className="font-mono text-amber-300">{currentWorld.lighting.glowMultiplier.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={1.8}
                  step={0.05}
                  value={currentWorld.lighting.glowMultiplier}
                  onChange={(e) =>
                    updateWorld(
                      (w) => ({ ...w, lighting: { ...w.lighting, glowMultiplier: Number(e.target.value) } }),
                      'Adjusted glow'
                    )
                  }
                  className="w-full accent-amber-400"
                />
              </label>
            </div>
          )}

          {subTab === 'palette' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase text-slate-400">Surface Finish:</span>
                {STUDIO_WORLD_SURFACE_FINISHES.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() =>
                      updateWorld((w) => ({ ...w, surfaceFinish: sf.id }), `Set ${sf.label} finish`)
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                      currentWorld.surfaceFinish === sf.id
                        ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                        : 'bg-slate-950 border-white/10 text-slate-300'
                    }`}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STUDIO_PALETTE_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-950/75 border border-white/10"
                  >
                    <input
                      type="color"
                      value={toHexInput(currentWorld.palette[field.key] ?? '#FFFFFF')}
                      onChange={(e) => {
                        const hex = e.target.value.toUpperCase();
                        updateWorld(
                          (w) => ({ ...w, palette: { ...w.palette, [field.key]: hex } }),
                          `Updated ${field.label}`
                        );
                      }}
                      className="w-8 h-8 rounded bg-transparent cursor-pointer shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-white truncate">{field.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{field.role}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

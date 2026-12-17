import {
  getStudioWorldRegistryEntry,
  sanitizeStudioWorldSpec,
  STUDIO_FX_REGISTRY,
  STUDIO_UI_REGISTRY,
  type StudioProjectManifest,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import {
  getPlatformVisualSettings,
  setPlatformVisualSettings,
  type PlatformVisualStyle,
} from './platform-visual-settings';
import { getApiBaseUrl } from './storage';

export type StudioArcade3DBackdropId = 'none' | 'obsidian-chamber' | 'warm-music-studio';
export type StudioDominoThemeOverrideId = 'WALNUT' | 'ICE' | 'NEON' | 'SAKURA' | 'CANDY';

export interface StudioWorkspacePreferences {
  defaultPreviewRenderer: 'auto' | '2d' | '3d';
  autoSaveDrafts: boolean;
  showRemixBanner: boolean;
}

const DEFAULT_WORKSPACE_PREFS: StudioWorkspacePreferences = {
  defaultPreviewRenderer: 'auto',
  autoSaveDrafts: true,
  showRemixBanner: true,
};

const DRAFTS_STORAGE_KEY = 'gamepad_studio_project_drafts_v1';
const CLOUD_CACHE_KEY = 'gamepad_studio_cloud_project_cache_v1';
const WORKSPACE_PREFS_KEY = 'gamepad_studio_workspace_prefs_v1';

export function getStudioWorkspacePrefs(): StudioWorkspacePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_WORKSPACE_PREFS };
  try {
    const raw = window.localStorage.getItem(WORKSPACE_PREFS_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE_PREFS };
    const parsed = JSON.parse(raw) as Partial<StudioWorkspacePreferences>;
    return {
      defaultPreviewRenderer:
        parsed.defaultPreviewRenderer === '2d' || parsed.defaultPreviewRenderer === '3d'
          ? parsed.defaultPreviewRenderer
          : 'auto',
      autoSaveDrafts:
        typeof parsed.autoSaveDrafts === 'boolean' ? parsed.autoSaveDrafts : true,
      showRemixBanner:
        typeof parsed.showRemixBanner === 'boolean' ? parsed.showRemixBanner : true,
    };
  } catch {
    return { ...DEFAULT_WORKSPACE_PREFS };
  }
}

export function setStudioWorkspacePrefs(
  patch: Partial<StudioWorkspacePreferences>
): StudioWorkspacePreferences {
  const next = { ...getStudioWorkspacePrefs(), ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(WORKSPACE_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  return next;
}

export function clearAllStudioLocalDrafts(): number {
  if (typeof window === 'undefined') return 0;
  const count = listStudioProjectDrafts().length;
  try {
    window.localStorage.removeItem(DRAFTS_STORAGE_KEY);
    window.localStorage.removeItem(CLOUD_CACHE_KEY);
  } catch {
    // ignore
  }
  return count;
}

export function listStudioProjectDrafts(): StudioProjectManifest[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StudioProjectManifest[]) : [];
  } catch {
    return [];
  }
}

export function loadStudioProjectDraft(
  projectIdOrBaseGameId: string
): StudioProjectManifest | null {
  const clean = (projectIdOrBaseGameId || '').trim().toLowerCase();
  if (!clean) return null;
  const list = listStudioProjectDrafts();
  const direct =
    list.find(
      (d) =>
        d.projectId.toLowerCase() === clean ||
        d.baseGameId.toLowerCase() === clean ||
        `draft:${d.baseGameId.toLowerCase()}` === clean
    ) ?? null;
  if (direct) return direct;

  if (typeof window !== 'undefined') {
    try {
      const rawCache = window.localStorage.getItem(CLOUD_CACHE_KEY);
      if (rawCache) {
        const cache = JSON.parse(rawCache) as Record<string, StudioProjectManifest>;
        if (cache[clean]) return cache[clean]!;
      }
    } catch {
      // ignore malformed cache
    }
  }
  return null;
}

export function saveStudioProjectDraft(
  manifest: StudioProjectManifest,
  cloudSlugAlias?: string
): void {
  if (typeof window === 'undefined') return;
  try {
    if (cloudSlugAlias) {
      const rawCache = window.localStorage.getItem(CLOUD_CACHE_KEY);
      const cache = rawCache ? (JSON.parse(rawCache) as Record<string, StudioProjectManifest>) : {};
      cache[cloudSlugAlias.trim().toLowerCase()] = manifest;
      window.localStorage.setItem(CLOUD_CACHE_KEY, JSON.stringify(cache));
      return;
    }
    const current = listStudioProjectDrafts().filter(
      (d) => d.projectId !== manifest.projectId && d.baseGameId !== manifest.baseGameId
    );
    window.localStorage.setItem(
      DRAFTS_STORAGE_KEY,
      JSON.stringify([manifest, ...current].slice(0, 20))
    );
  } catch {
    // ignore quota errors
  }
}

export function deleteStudioProjectDraft(baseGameId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = listStudioProjectDrafts().filter(
      (d) => d.baseGameId !== baseGameId && d.projectId !== `draft:${baseGameId}`
    );
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function resolveActiveStudioProject(
  expectedBaseGameId: string
): StudioProjectManifest | null {
  if (typeof window === 'undefined') return null;
  try {
    const search = new URLSearchParams(window.location.search);
    const paramId = search.get('studioProject')?.trim();
    if (!paramId) return null;
    const draft = loadStudioProjectDraft(paramId);
    if (!draft) return null;
    if (draft.baseGameId.toLowerCase() !== expectedBaseGameId.toLowerCase()) {
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function hydrateActiveStudioProject(
  expectedBaseGameId: string,
  onResolved: (manifest: StudioProjectManifest) => void
): StudioProjectManifest | null {
  const local = resolveActiveStudioProject(expectedBaseGameId);
  if (local) return local;
  if (typeof window === 'undefined') return null;

  try {
    const search = new URLSearchParams(window.location.search);
    const paramId = search.get('studioProject')?.trim();
    if (!paramId || paramId.toLowerCase().startsWith('draft:')) return null;

    void fetch(`${getApiBaseUrl()}/api/studio/projects/${encodeURIComponent(paramId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { project?: StudioProjectManifest } | null) => {
        const proj = data?.project;
        if (!proj) return;
        if (proj.baseGameId.toLowerCase() !== expectedBaseGameId.toLowerCase()) return;
        saveStudioProjectDraft(proj, paramId);
        onResolved(proj);
      })
      .catch(() => {
        // Silent baseline preservation on offline/404
      });
  } catch {
    // ignore URL errors
  }
  return null;
}

export function resolveWorldSpecOverride(
  manifest: StudioProjectManifest | null
): StudioWorldSpec | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'world.backdrop');
  if (!slot?.activeRef) return null;
  if (slot.activeRef.assetId === slot.defaultRef.assetId && !slot.activeRef.overrides) {
    return null;
  }
  const snapKey = `${slot.activeRef.registry}:${slot.activeRef.assetId}@${slot.activeRef.version}`;
  const raw =
    manifest.pinnedSnapshots[snapKey] ??
    getStudioWorldRegistryEntry(slot.activeRef.assetId)?.worldSpec;
  return raw ? sanitizeStudioWorldSpec(raw) ?? null : null;
}

export function resolveFxColorOverride(
  manifest: StudioProjectManifest | null
): { primary: string; secondary: string; name: string } | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'fx.gameplay');
  if (!slot?.activeRef) return null;
  if (slot.activeRef.assetId === slot.defaultRef.assetId && !slot.activeRef.overrides) {
    return null;
  }
  const snapKey = `${slot.activeRef.registry}:${slot.activeRef.assetId}@${slot.activeRef.version}`;
  const snap = manifest.pinnedSnapshots[snapKey] as
    | { primaryColor?: string; secondaryColor?: string; name?: string }
    | undefined;
  const reg = STUDIO_FX_REGISTRY.find((f) => f.id === slot.activeRef!.assetId);
  const primary = snap?.primaryColor ?? reg?.primaryColor;
  if (!primary) return null;
  return {
    primary,
    secondary: snap?.secondaryColor ?? reg?.secondaryColor ?? '#FFFFFF',
    name: snap?.name ?? reg?.name ?? slot.activeRef.assetId,
  };
}

export function resolveArcade3DBackdropPreset(
  manifest: StudioProjectManifest | null
): StudioArcade3DBackdropId | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'world.backdrop');
  if (!slot?.activeRef) return null;
  if (slot.activeRef.assetId === slot.defaultRef.assetId) return null;
  const id = slot.activeRef.assetId.toLowerCase();
  if (id === 'arcade3d-warm-music-studio') return 'warm-music-studio';
  if (id === 'arcade3d-obsidian-chamber') return 'obsidian-chamber';
  return 'obsidian-chamber';
}

export function resolveDominoThemeOverride(
  manifest: StudioProjectManifest | null
): StudioDominoThemeOverrideId | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'entity.primary');
  if (!slot?.activeRef) return null;
  if (slot.activeRef.assetId === slot.defaultRef.assetId) return null;
  const id = slot.activeRef.assetId.toLowerCase();
  if (id.includes('ice') || id.includes('frosted')) return 'ICE';
  if (id.includes('walnut') || id.includes('maple')) return 'WALNUT';
  if (id.includes('sakura') || id.includes('rose')) return 'SAKURA';
  if (id.includes('candy') || id.includes('sweet')) return 'CANDY';
  return 'NEON';
}

export function applyDomThemeOverride(
  manifest: StudioProjectManifest | null,
  options?: { isKidsZone?: boolean }
): () => void {
  if (options?.isKidsZone || !manifest || typeof document === 'undefined') {
    return () => {};
  }
  const slot = manifest.slots.find((s) => s.slotId === 'ui.theme');
  if (!slot?.activeRef || slot.activeRef.assetId === slot.defaultRef.assetId) {
    return () => {};
  }
  const snapKey = `${slot.activeRef.registry}:${slot.activeRef.assetId}@${slot.activeRef.version}`;
  const snap = manifest.pinnedSnapshots[snapKey] as
    | { tokens?: Record<string, string | number> }
    | undefined;
  const reg = STUDIO_UI_REGISTRY.find((u) => u.id === slot.activeRef!.assetId);
  const tokens = snap?.tokens ?? reg?.tokens;
  if (!tokens) return () => {};

  const root = document.documentElement;
  const prevPrimary = root.style.getPropertyValue('--gp-primary');
  const prevAccent = root.style.getPropertyValue('--gp-accent');
  const prevSettings = getPlatformVisualSettings();

  if (typeof tokens.primary === 'string') {
    root.style.setProperty('--gp-primary', tokens.primary);
  }
  if (typeof tokens.secondary === 'string') {
    root.style.setProperty('--gp-accent', tokens.secondary);
  } else if (typeof tokens.accentHex === 'string') {
    root.style.setProperty('--gp-accent', tokens.accentHex);
  }
  if (
    typeof tokens.neonGlow === 'number' ||
    typeof tokens.lighting === 'number' ||
    typeof tokens.visualStyle === 'string'
  ) {
    setPlatformVisualSettings({
      visualStyle:
        tokens.visualStyle === 'classic_club'
          ? 'classic_club'
          : (tokens.visualStyle as PlatformVisualStyle | undefined) ?? prevSettings.visualStyle,
      studio: {
        neonGlow:
          typeof tokens.neonGlow === 'number' ? tokens.neonGlow : prevSettings.studio.neonGlow,
        glowBlur:
          typeof tokens.glowBlur === 'number' ? tokens.glowBlur : prevSettings.studio.glowBlur,
        lighting:
          typeof tokens.lighting === 'number' ? tokens.lighting : prevSettings.studio.lighting,
        neonRim: prevSettings.studio.neonRim,
      },
    });
  }

  return () => {
    if (prevPrimary) root.style.setProperty('--gp-primary', prevPrimary);
    else root.style.removeProperty('--gp-primary');
    if (prevAccent) root.style.setProperty('--gp-accent', prevAccent);
    else root.style.removeProperty('--gp-accent');
  };
}

export function mountStudioRemixBanner(
  manifest: StudioProjectManifest | null,
  originalRoute: string
): () => void {
  if (!manifest || typeof document === 'undefined') return () => {};
  if (!getStudioWorkspacePrefs().showRemixBanner) return () => {};
  const existing = document.getElementById('gamepad-studio-remix-pill');
  if (existing) existing.remove();

  const bar = document.createElement('div');
  bar.id = 'gamepad-studio-remix-pill';
  bar.style.cssText =
    'position:fixed;left:12px;bottom:12px;z-index:60;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(11,16,30,0.88);backdrop-filter:blur(10px);border:1px solid rgba(43,228,255,0.45);color:#EDF3FF;font:600 11px/1.2 "Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);';

  const label = document.createElement('span');
  label.textContent = `Studio Remix · ${manifest.title}`;

  const editLink = document.createElement('a');
  editLink.href = `/studio?tab=projects&project=game:${encodeURIComponent(manifest.baseGameId)}`;
  editLink.textContent = 'Edit';
  editLink.style.cssText =
    'color:#2BE4FF;text-decoration:none;font-weight:700;padding:2px 6px;border-radius:999px;background:rgba(43,228,255,0.14);';

  const resetLink = document.createElement('a');
  resetLink.href = originalRoute;
  resetLink.textContent = 'Reset to Original';
  resetLink.style.cssText =
    'color:#FDE047;text-decoration:none;font-weight:700;padding:2px 6px;border-radius:999px;background:rgba(250,204,21,0.14);';

  bar.append(label, editLink, resetLink);
  document.body.appendChild(bar);

  return () => {
    bar.remove();
  };
}

export type StudioPoolBaizeOverrideId =
  | 'gamepad_teal'
  | 'obsidian_carbon'
  | 'midnight_cobalt'
  | 'neon_emerald'
  | 'ultraviolet'
  | 'crimson_velvet';

export function resolvePoolBaizeOverride(
  manifest: StudioProjectManifest | null
): StudioPoolBaizeOverrideId | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'world.backdrop');
  if (!slot?.activeRef || slot.activeRef.assetId === slot.defaultRef.assetId) {
    return null;
  }
  const id = slot.activeRef.assetId.toLowerCase();
  if (id.includes('volcano') || id.includes('bridge') || id.includes('citadel')) {
    return 'crimson_velvet';
  }
  if (id.includes('meadow') || id.includes('jungle')) {
    return 'neon_emerald';
  }
  if (id.includes('ocean') || id.includes('sky') || id.includes('aurora')) {
    return 'midnight_cobalt';
  }
  if (id.includes('cemetery') || id.includes('space')) {
    return 'ultraviolet';
  }
  return 'obsidian_carbon';
}

export function resolveCueSkinOverride(
  manifest: StudioProjectManifest | null
): string | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'entity.primary');
  if (!slot?.activeRef || slot.activeRef.assetId === slot.defaultRef.assetId) {
    return null;
  }
  const id = slot.activeRef.assetId.toLowerCase();
  if (id.startsWith('cue-')) {
    return id.slice(4).replace(/-/g, '_');
  }
  if (id.includes('walnut') || id.includes('wood')) return 'walnut_sovereign';
  if (id.includes('maple')) return 'classic_maple';
  return 'gamepad_pulse';
}

export function resolveHellfireWorldIndexOverride(
  manifest: StudioProjectManifest | null
): number | null {
  if (!manifest) return null;
  const slot = manifest.slots.find((s) => s.slotId === 'world.backdrop');
  if (!slot?.activeRef || slot.activeRef.assetId === slot.defaultRef.assetId) {
    return null;
  }
  const id = slot.activeRef.assetId.toLowerCase();
  if (id === 'hellfire-skyscraper' || id === 'city') return 1;
  if (id === 'hellfire-bridge' || id === 'volcano') return 2;
  if (id === 'hellfire-cemetery' || id === 'aurora-starlight') return 3;
  if (id === 'hellfire-citadel') return 4;
  if (id === 'hellfire-highway' || id === 'desert') return 0;
  return 0;
}

export function mountCanvasBackdropStyle(
  canvas: HTMLCanvasElement,
  worldSpec: StudioWorldSpec | null
): () => void {
  const parent = canvas.parentElement;
  if (!worldSpec || !parent || typeof document === 'undefined') {
    return () => {};
  }
  const prevBg = parent.style.background;
  const prevShadow = parent.style.boxShadow;
  parent.style.background = `linear-gradient(180deg, ${worldSpec.environment.skyTop} 0%, ${worldSpec.environment.skyMid} 55%, ${worldSpec.environment.skyBottom} 100%)`;
  parent.style.boxShadow = `0 0 36px ${worldSpec.lighting.rimColor}33`;
  return () => {
    parent.style.background = prevBg;
    parent.style.boxShadow = prevShadow;
  };
}

export function mountDomStudioSlotHost(
  baseGameId: string,
  originalRoute: string,
  options?: { isKidsZone?: boolean; backdropEl?: HTMLElement | null }
): () => void {
  if (options?.isKidsZone || typeof document === 'undefined') {
    return () => {};
  }
  let cleanups: Array<() => void> = [];
  const disposeAll = () => {
    for (const fn of cleanups) fn();
    cleanups = [];
  };

  const applyManifest = (manifest: StudioProjectManifest | null) => {
    disposeAll();
    if (!manifest) return;

    cleanups.push(applyDomThemeOverride(manifest, { isKidsZone: false }));
    cleanups.push(mountStudioRemixBanner(manifest, originalRoute));

    const worldOverride = resolveWorldSpecOverride(manifest);
    const fxOverride = resolveFxColorOverride(manifest);
    const targetEl = options?.backdropEl ?? document.body;

    if (worldOverride && targetEl) {
      const prevBg = targetEl.style.background;
      targetEl.style.background = `linear-gradient(180deg, ${worldOverride.environment.skyTop} 0%, ${worldOverride.environment.skyMid} 52%, ${worldOverride.environment.skyBottom} 100%)`;
      cleanups.push(() => {
        targetEl.style.background = prevBg;
      });
    }

    if (fxOverride) {
      const root = document.documentElement;
      const prevP = root.style.getPropertyValue('--studio-fx-primary');
      const prevS = root.style.getPropertyValue('--studio-fx-secondary');
      root.style.setProperty('--studio-fx-primary', fxOverride.primary);
      root.style.setProperty('--studio-fx-secondary', fxOverride.secondary);
      cleanups.push(() => {
        if (prevP) root.style.setProperty('--studio-fx-primary', prevP);
        else root.style.removeProperty('--studio-fx-primary');
        if (prevS) root.style.setProperty('--studio-fx-secondary', prevS);
        else root.style.removeProperty('--studio-fx-secondary');
      });
    }
  };

  const sync = hydrateActiveStudioProject(baseGameId, applyManifest);
  applyManifest(sync);

  return disposeAll;
}

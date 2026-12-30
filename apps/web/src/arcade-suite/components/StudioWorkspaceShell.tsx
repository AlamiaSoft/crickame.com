import {
  ArrowLeft,
  Blocks,
  Box,
  Clock,
  Crown,
  GitFork,
  Globe,
  Home,
  Layers,
  Music,
  Play,
  Plus,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  getFactoryPackageBySlug,
  getStudioProjectById,
  getStudioWorkspaceStats,
  type GamePackageV2,
  type StudioProjectManifest,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import type { CommunityUgcLevelDTO } from '../../services/ugc-cloud';
import { getApiBaseUrl } from '../../services/storage';
import type { UgcGameId } from '../game/arcadeUgc';
import type { GameSpecV1 } from '../game/gameSpec';
import {
  getStudioAuthHeaders,
  fetchMyStudioCreations,
} from '../../services/studio-creations';
import { resolveRemixTarget } from '../game/remixHelper';
import type { StudioAiQuotaStatus } from './AnimatedSpriteCastPicker';
import type { StudioVisualRemixPatch } from './StudioVisualRemixEditor';

const StudioMyCreationsPanel = lazy(() =>
  import('./StudioMyCreationsPanel').then((m) => ({ default: m.StudioMyCreationsPanel }))
);
const StudioVisualRemixEditor = lazy(() =>
  import('./StudioVisualRemixEditor').then((m) => ({ default: m.StudioVisualRemixEditor }))
);
const StudioAudioLibraryPanel = lazy(() =>
  import('./StudioAudioLibraryPanel').then((m) => ({ default: m.StudioAudioLibraryPanel }))
);

const StudioExportPanel = lazy(() =>
  import('./StudioExportPanel').then((m) => ({ default: m.StudioExportPanel }))
);
const StudioJuiceKitBlueprintPanel = lazy(() =>
  import('./StudioJuiceKitBlueprintPanel').then((m) => ({ default: m.StudioJuiceKitBlueprintPanel }))
);

const StudioOverviewPanel = lazy(() =>
  import('./StudioOverviewPanel').then((m) => ({ default: m.StudioOverviewPanel }))
);
const StudioProjectsPanel = lazy(() =>
  import('./StudioProjectsPanel').then((m) => ({ default: m.StudioProjectsPanel }))
);
const StudioWorldStudioPanel = lazy(() =>
  import('./StudioWorldStudioPanel').then((m) => ({ default: m.StudioWorldStudioPanel }))
);
const StudioAssetLibraryPanel = lazy(() =>
  import('./StudioAssetLibraryPanel').then((m) => ({ default: m.StudioAssetLibraryPanel }))
);
const StudioEffectsLibraryPanel = lazy(() =>
  import('./StudioEffectsUiPanels').then((m) => ({ default: m.StudioEffectsLibraryPanel }))
);
const StudioUiLibraryPanel = lazy(() =>
  import('./StudioEffectsUiPanels').then((m) => ({ default: m.StudioUiLibraryPanel }))
);
const StudioRemixTemplatesPanel = lazy(() =>
  import('./StudioManagePanels').then((m) => ({ default: m.StudioRemixTemplatesPanel }))
);
const StudioAiDirectorPanel = lazy(() =>
  import('./StudioManagePanels').then((m) => ({ default: m.StudioAiDirectorPanel }))
);
const StudioImportsMigrationPanel = lazy(() =>
  import('./StudioManagePanels').then((m) => ({ default: m.StudioImportsMigrationPanel }))
);
const StudioVersionsPanel = lazy(() =>
  import('./StudioManagePanels').then((m) => ({ default: m.StudioVersionsPanel }))
);
const StudioSettingsPanel = lazy(() =>
  import('./StudioManagePanels').then((m) => ({ default: m.StudioSettingsPanel }))
);
const StudioPackagePlayOverlay = lazy(() =>
  import('./StudioPackagePlayOverlay').then((m) => ({ default: m.StudioPackagePlayOverlay }))
);

export type StudioTabId =
  | 'overview'
  | 'visual-remix'
  | 'my-remixes'
  | 'projects'
  | 'worlds'
  | 'assets'
  | 'effects'
  | 'ui'
  | 'audio'
  | 'juicekit'
  | 'remix'
  | 'export'
  | 'ai'
  | 'imports'
  | 'versions'
  | 'settings';

export interface StudioWorkspaceShellProps {
  onClose: () => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
  onPlayCommunityLevel?: (level: CommunityUgcLevelDTO) => void;
  onOpenAiBuilder?: () => void;
  onRemixGameSpec?: (spec: GameSpecV1) => void;
  myAiGamesCount?: number;
}

const PAGE_LABELS: Record<StudioTabId, string> = {
  overview: 'Overview',
  'visual-remix': 'Visual Remix',
  'my-remixes': 'My Remixes',
  projects: 'Game Projects',
  worlds: 'Worlds & Stages',
  assets: 'Asset Library',
  effects: 'Effects & Animation',
  ui: 'UI Library',
  audio: 'Audio',
  juicekit: 'Templates & Blueprints',
  remix: 'Factory & Level Makers',
  export: 'Publish & Export',
  ai: 'AI Creator',
  imports: 'Imports & Migration',
  versions: 'Versions & History',
  settings: 'Settings',
};

function detectInitialStudioRoute(): {
  tab: StudioTabId;
  projectId: string | null;
  assetSubTab: 'all' | 'sheets';
  uiSubView: 'themes' | 'hud';
  remixSlug: string | null;
} {
  if (typeof window === 'undefined') {
    return { tab: 'overview', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: null };
  }
  const search = new URLSearchParams(window.location.search);
  const rawTab = search.get('tab')?.trim().toLowerCase();
  const rawTool = search.get('tool')?.trim().toLowerCase();
  const rawView = search.get('view')?.trim().toLowerCase();
  const rawProject = search.get('project')?.trim();
  const rawFactory = search.get('factory')?.trim().toLowerCase();
  const rawRemix = search.get('remix')?.trim().toLowerCase() || null;

  if (rawRemix && !rawTab && !rawProject) {
    if (getFactoryPackageBySlug(rawRemix)) {
      return {
        tab: 'visual-remix',
        projectId: rawRemix,
        assetSubTab: 'all',
        uiSubView: 'themes',
        remixSlug: rawRemix,
      };
    }
    const matched =
      getStudioProjectById(rawRemix) ?? getStudioProjectById(`factory:${rawRemix}`);
    if (matched) {
      return {
        tab: 'visual-remix',
        projectId: rawRemix,
        assetSubTab: 'all',
        uiSubView: 'themes',
        remixSlug: rawRemix,
      };
    }
    return {
      tab: 'visual-remix',
      projectId: rawRemix,
      assetSubTab: 'all',
      uiSubView: 'themes',
      remixSlug: rawRemix,
    };
  }

  if (rawProject) {
    const matched = getStudioProjectById(rawProject);
    if (matched) {
      return { tab: 'projects', projectId: matched.projectId, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
    }
  }

  if (rawTab === 'juicekit' || rawTab === 'blueprint' || rawTool === 'juicekit' || rawTool === 'blueprint') {
    return { tab: 'juicekit', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (rawTab === 'hud' || rawTool === 'hud' || (rawTab === 'ui' && rawView === 'hud')) {
    return { tab: 'ui', projectId: null, assetSubTab: 'all', uiSubView: 'hud', remixSlug: rawRemix };
  }

  if (rawTab === 'worlds' || rawTool === 'worlds' || search.get('worlds') === '1') {
    return { tab: 'worlds', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (
    rawTab === 'sprites' ||
    rawTab === 'assets' ||
    rawTool === 'sprites' ||
    search.get('sprites') === '1'
  ) {
    return {
      tab: 'assets',
      projectId: null,
      assetSubTab: rawTab === 'sprites' || rawTool === 'sprites' || search.get('sprites') === '1' ? 'sheets' : 'all',
      uiSubView: 'themes',
      remixSlug: rawRemix,
    };
  }
  if (rawTab === 'factory' || rawTool === 'factory') {
    return {
      tab: 'projects',
      projectId: rawFactory ? `factory:${rawFactory}` : 'factory:cat-jump',
      assetSubTab: 'all',
      uiSubView: 'themes',
      remixSlug: rawRemix,
    };
  }
  if (rawTab === 'visual-remix' || rawTab === 'visual' || rawTab === 'editor') {
    return { tab: 'visual-remix', projectId: rawFactory || rawRemix, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (rawTab === 'audio' || rawTab === 'sound' || rawTab === 'music') {
    return { tab: 'audio', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (rawTab === 'my-remixes' || rawTab === 'mine' || rawTab === 'creations') {
    return { tab: 'my-remixes', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (rawTab === 'builder' || rawTab === 'levels' || rawTab === 'community' || rawTab === 'remix') {
    return { tab: 'remix', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (rawTab === 'export' || rawTab === 'publish') {
    return { tab: 'export', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  if (
    rawTab === 'overview' ||
    rawTab === 'projects' ||
    rawTab === 'effects' ||
    rawTab === 'ui' ||
    rawTab === 'ai' ||
    rawTab === 'imports' ||
    rawTab === 'versions' ||
    rawTab === 'settings'
  ) {
    return { tab: rawTab, projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
  }
  return { tab: 'overview', projectId: null, assetSubTab: 'all', uiSubView: 'themes', remixSlug: rawRemix };
}

export function StudioWorkspaceShell({
  onClose,
  onSelectGolfMaker,
  onSelectArcadeStudio,
  onPlayCommunityLevel,
  onOpenAiBuilder,
  onRemixGameSpec,
  myAiGamesCount = 0,
}: StudioWorkspaceShellProps) {
  const initialRoute = useMemo(() => detectInitialStudioRoute(), []);
  const remixContext = useMemo(
    () => resolveRemixTarget(initialRoute.remixSlug),
    [initialRoute.remixSlug]
  );
  const stats = useMemo(() => getStudioWorkspaceStats(), []);

  const [activeTab, setActiveTab] = useState<StudioTabId>(initialRoute.tab);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(initialRoute.projectId);
  const [assetSubTab, setAssetSubTab] = useState<'all' | 'sheets'>(initialRoute.assetSubTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [aiInitialPrompt, setAiInitialPrompt] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newProjectTitle, setNewProjectTitle] = useState('');
  const [newProjectMode, setNewProjectMode] = useState<'factory_v2' | 'ai_builder' | 'world' | 'level_maker'>('factory_v2');

  const [quota, setQuota] = useState<StudioAiQuotaStatus | null>(null);
  const [cloudWorldCount, setCloudWorldCount] = useState(0);
  const [cloudPackageCount, setCloudPackageCount] = useState(0);
  const [myRemixCount, setMyRemixCount] = useState(0);
  const [visualRemixSlug, setVisualRemixSlug] = useState<string | undefined>(() =>
    initialRoute.tab === 'visual-remix'
      ? initialRoute.projectId?.replace(/^factory:/, '') || initialRoute.remixSlug || 'cat-jump'
      : initialRoute.remixSlug || undefined
  );
  const [visualRemixPatch, setVisualRemixPatch] = useState<StudioVisualRemixPatch | undefined>(
    undefined
  );

  const [selectedHeroSprite, setSelectedHeroSprite] = useState<
    { url: string; name?: string; nonce: number } | undefined
  >(undefined);
  const [selectedWorldState, setSelectedWorldState] = useState<
    { world: StudioWorldSpec; slug?: string; nonce: number } | undefined
  >(undefined);
  const [previewState, setPreviewState] = useState<{
    pkg: GamePackageV2;
    renderMode: '2d' | '3d';
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const search = new URLSearchParams(window.location.search);
    const factorySlug = search.get('factory')?.trim().toLowerCase();
    const hasFactoryTab = search.get('tab')?.toLowerCase() === 'factory' || search.get('tool')?.toLowerCase() === 'factory';
    if (!factorySlug || hasFactoryTab) return null;
    const found = getFactoryPackageBySlug(factorySlug);
    if (!found) return null;
    return {
      pkg: found,
      renderMode: search.get('render')?.toLowerCase() === '3d' ? '3d' : '2d',
    };
  });

  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/ai/quota`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudioAiQuotaStatus | null) => {
        if (!cancelled && data?.sprites) setQuota(data);
      })
      .catch(() => {});

    void fetch(`${getApiBaseUrl()}/api/studio/worlds`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { worlds?: Array<{ templateKind?: string }> } | null) => {
        if (!cancelled && Array.isArray(data?.worlds)) {
          setCloudWorldCount(data.worlds.filter((w) => w.templateKind !== 'system').length);
        }
      })
      .catch(() => {});

    void fetch(`${getApiBaseUrl()}/api/studio/factory/packages`, {
      credentials: 'include',
      headers: getStudioAuthHeaders(),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { packages?: GamePackageV2[] } | null) => {
        if (!cancelled && Array.isArray(data?.packages)) {
          const customCount = data.packages.filter((p) => p.tier !== 'system' && p.tier !== 'factory_official').length;
          setCloudPackageCount(customCount);
        }
      })
      .catch(() => {});

    void fetchMyStudioCreations()
      .then((data) => {
        if (!cancelled) setMyRemixCount(data.remixes.length);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const syncUrl = (tab: StudioTabId, projectId: string | null) => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('tab', tab);
    if (projectId) url.searchParams.set('project', projectId);
    else url.searchParams.delete('project');
    url.searchParams.delete('tool');
    window.history.replaceState({}, '', url.toString());
  };

  const switchTab = (next: StudioTabId, nextProjectId: string | null = null) => {
    setActiveTab(next);
    if (next !== 'projects') {
      setSelectedProjectId(null);
      syncUrl(next, null);
    } else {
      setSelectedProjectId(nextProjectId);
      syncUrl(next, nextProjectId);
    }
  };

  const openProject = (proj: StudioProjectManifest | null) => {
    if (!proj) {
      switchTab('projects', null);
      return;
    }
    switchTab('projects', proj.projectId);
  };

  const handleConfirmCreate = () => {
    setCreateOpen(false);
    if (newProjectMode === 'ai_builder') {
      onOpenAiBuilder?.();
      return;
    }
    if (newProjectMode === 'world') {
      switchTab('worlds');
      return;
    }
    if (newProjectMode === 'level_maker') {
      switchTab('remix');
      return;
    }
    const base = getStudioProjectById('factory:cat-jump') ?? null;
    openProject(base);
  };

  const workspaceNav: Array<{ id: StudioTabId; label: string; icon: typeof Home; count?: number; badge?: string }> = [
    { id: 'overview', label: 'Overview', icon: Home },
    { id: 'visual-remix', label: 'Visual Remix', icon: Sparkles, badge: 'NEW' },
    {
      id: 'my-remixes',
      label: 'My Remixes',
      icon: GitFork,
      count: myRemixCount,
    },
  ];

  const createNav: Array<{ id: StudioTabId; label: string; icon: typeof Wand2; badge?: string }> = [
    { id: 'juicekit', label: 'Templates', icon: Layers, badge: '23' },
    { id: 'worlds', label: 'Worlds & Stages', icon: Globe },
    { id: 'assets', label: 'Asset Library', icon: Box },
    { id: 'audio', label: 'Audio', icon: Music },
    { id: 'ai', label: 'AI Creator', icon: Wand2, badge: 'AI' },
  ];

  const manageNav: Array<{ id: StudioTabId; label: string; icon: typeof Clock }> = [
    { id: 'versions', label: 'Versions & History', icon: Clock },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const quotaPct = quota?.sprites.limit
    ? Math.min(100, Math.round((quota.sprites.remaining / quota.sprites.limit) * 100))
    : 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#07090F] text-[#EDF3FF] flex flex-col lg:flex-row overflow-hidden"
      style={{
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        ['--font-display' as string]: "'Bricolage Grotesque', system-ui, sans-serif",
        ['--font-ui' as string]: "'Plus Jakarta Sans', system-ui, sans-serif",
        ['--font-mono' as string]: "'DM Mono', ui-monospace, monospace",
      }}
    >
      {/* Left Sidebar (Desktop) + Scrollable Bar (Mobile) */}
      <aside className="lg:w-60 bg-[#0B101C] border-b lg:border-b-0 lg:border-r border-[#26334C] flex flex-col shrink-0">
        <div className="px-4 py-3.5 flex items-center justify-between lg:justify-start gap-2.5 border-b border-[#26334C]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#2BE4FF] via-[#9B83FF] to-[#FFC96B] flex items-center justify-center text-slate-950 font-extrabold text-sm shadow-lg shrink-0">
              G
            </div>
            <div className="min-w-0">
              <div
                className="text-base font-extrabold tracking-tight leading-none text-white truncate"
                style={{ fontFamily: "'Bricolage Grotesque', system-ui, sans-serif" }}
              >
                GamePad Studio
              </div>
              <div className="text-[11px] font-semibold text-slate-400 mt-0.5 truncate">
                Creator Studio
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="lg:hidden px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create</span>
          </button>
        </div>

        <nav
          aria-label="Studio Workspace Navigation"
          className="flex lg:flex-col gap-1 p-2.5 lg:p-3 overflow-x-auto lg:overflow-y-auto lg:flex-1"
        >
          <div className="hidden lg:block px-3 pt-1 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Workspace
          </div>
          {workspaceNav.map(({ id, label, icon: Icon, count }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`min-h-[40px] px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-3 whitespace-nowrap cursor-pointer transition-colors border ${
                  active
                    ? 'bg-gradient-to-r from-[#253956] to-[#242444] border-[#42547A] text-white shadow-[inset_2px_0_0_#2BE4FF]'
                    : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0 text-cyan-300" />
                <span className="truncate">{label}</span>
                {typeof count === 'number' && (
                  <span className="hidden lg:inline-flex ml-auto px-1.5 py-0.5 rounded-full bg-[#26344B] text-[10px] font-mono text-slate-200">
                    {count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="hidden lg:block px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Create &amp; discover
          </div>
          {createNav.map(({ id, label, icon: Icon, badge }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`min-h-[40px] px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-3 whitespace-nowrap cursor-pointer transition-colors border ${
                  active
                    ? 'bg-gradient-to-r from-[#253956] to-[#242444] border-[#42547A] text-white shadow-[inset_2px_0_0_#2BE4FF]'
                    : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0 text-violet-300" />
                <span className="truncate">{label}</span>
                {badge && (
                  <span className="hidden lg:inline-flex ml-auto px-2 py-0.5 rounded-full bg-[#30284C] text-[10px] text-[#C7B9FF]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="hidden lg:block px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
            Manage
          </div>
          {manageNav.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`min-h-[40px] px-3 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-3 whitespace-nowrap cursor-pointer transition-colors border ${
                  active
                    ? 'bg-gradient-to-r from-[#253956] to-[#242444] border-[#42547A] text-white shadow-[inset_2px_0_0_#2BE4FF]'
                    : 'border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0 text-slate-400" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Real AI Quota & Creator Tier Footer */}
        <div className="hidden lg:block m-3 p-3 rounded-xl border border-[#26334C] bg-[#12192A] space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#FFC96B] to-[#9B83FF] flex items-center justify-center text-slate-950 font-extrabold text-xs shrink-0">
              {quota?.hasCreatorPass ? <Crown className="w-3.5 h-3.5" /> : 'C'}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-white truncate">
                {quota?.hasCreatorPass ? 'Creator Pass' : quota?.requiresSignIn ? 'Guest Session' : 'Creator Tier'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {quota
                  ? quota.requiresSignIn
                    ? 'Sign in for AI sprite quota'
                    : `AI Sprites: ${quota.sprites.remaining}/${quota.sprites.limit} today`
                  : 'Connected · Production'}
              </div>
            </div>
          </div>
          <div className="h-1.5 rounded-full bg-[#29344A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2BE4FF] to-[#9B83FF]"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Sticky Topbar */}
        <header className="h-16 px-4 sm:px-6 border-b border-[#26334C] bg-[#0B101C]/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
            <div className="text-xs text-slate-400 truncate">
              GamePad <span className="text-slate-600">/</span>{' '}
              <b className="text-white">{PAGE_LABELS[activeTab]}</b>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block w-56 md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.trim()) {
                    switchTab('projects', null);
                  }
                }}
                placeholder="Search projects..."
                className="w-full rounded-xl bg-[#111A2A] border border-[#26334C] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
              />
            </div>

            <a
              href="/arcade/cat-jump"
              className="hidden md:inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play Cat Jump</span>
            </a>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="hidden lg:inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#9B83FF] text-slate-950 text-xs font-extrabold shadow-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-7xl mx-auto">
            {remixContext && (
              <div className="mb-5 rounded-2xl border border-cyan-400/40 bg-gradient-to-r from-[#0F2447] via-[#131C3A] to-[#1E173B] p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-cyan-400/20 border border-cyan-300/40 text-cyan-200 flex items-center justify-center shrink-0">
                    <GitFork className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                      Remixing {remixContext.creatorHandle} · {remixContext.category}
                    </div>
                    <div className="font-display text-base font-extrabold text-white truncate">
                      {remixContext.name}
                    </div>
                    <p className="text-xs text-slate-300 truncate max-w-xl">
                      {remixContext.shortDescription}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onRemixGameSpec && (
                    <button
                      type="button"
                      onClick={() => onRemixGameSpec(remixContext.starterSpec)}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      Fork in AI Builder
                    </button>
                  )}
                  {remixContext.ugcMakerGameId && (
                    <button
                      type="button"
                      onClick={() => {
                        if (remixContext.ugcMakerGameId === 'golf') onSelectGolfMaker();
                        else if (remixContext.ugcMakerGameId) {
                          onSelectArcadeStudio(remixContext.ugcMakerGameId);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold cursor-pointer"
                    >
                      Open Level Maker
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => switchTab('export')}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-cyan-200 text-xs font-bold cursor-pointer"
                  >
                    Export Multi-Target
                  </button>
                </div>
              </div>
            )}
            <Suspense
              fallback={
                <div className="py-16 text-center text-xs text-cyan-200">
                  Loading Studio workspace...
                </div>
              }
            >
              {activeTab === 'overview' && (
                <StudioOverviewPanel
                  cloudPackageCount={cloudPackageCount}
                  cloudWorldCount={cloudWorldCount}
                  myRemixCount={myRemixCount}
                  onNavigate={(tab) => switchTab(tab)}
                  onOpenVisualRemix={(slug) => {
                    if (slug) setVisualRemixSlug(slug);
                    switchTab('visual-remix');
                  }}
                  onOpenProject={openProject}
                  onOpenCreate={() => setCreateOpen(true)}
                  onRunAiDirection={(prompt) => {
                    setAiInitialPrompt(prompt);
                    switchTab('ai');
                  }}
                />
              )}

              {activeTab === 'visual-remix' && (
                <StudioVisualRemixEditor
                  initialBaseSlug={visualRemixSlug}
                  initialVisualPatch={visualRemixPatch}
                  playerName={
                    typeof localStorage !== 'undefined'
                      ? localStorage.getItem('gamepad_player_nickname') || 'Creator'
                      : 'Creator'
                  }
                  onOpenMyRemixes={() => switchTab('my-remixes')}
                  onRemixSaved={() => setMyRemixCount((c) => c + 1)}
                />
              )}

              {activeTab === 'audio' && <StudioAudioLibraryPanel />}

              {activeTab === 'my-remixes' && (
                <StudioMyCreationsPanel
                  onCountChange={setMyRemixCount}
                  onOpenRemixTab={(baseSlug) => {
                    setVisualRemixSlug(baseSlug || 'cat-jump');
                    switchTab('visual-remix');
                  }}
                />
              )}

              {activeTab === 'projects' && (
                <StudioProjectsPanel
                  selectedProjectId={selectedProjectId}
                  searchQuery={searchQuery}
                  initialHeroSpriteUrl={selectedHeroSprite?.url}
                  heroSpriteSelectionNonce={selectedHeroSprite?.nonce}
                  initialWorld={selectedWorldState?.world}
                  worldSelectionNonce={selectedWorldState?.nonce}
                  onSelectProject={openProject}
                  onPreviewPackage={(pkg, renderMode) => setPreviewState({ pkg, renderMode })}
                  onOpenSpriteViewer={() => {
                    setAssetSubTab('sheets');
                    switchTab('assets');
                  }}
                  onOpenWorldStudio={(world) => {
                    if (world) {
                      setSelectedWorldState({ world, nonce: Date.now() });
                    }
                    switchTab('worlds');
                  }}
                  onOpenCreate={() => setCreateOpen(true)}
                  onOpenImports={() => switchTab('imports')}
                />
              )}

              {activeTab === 'worlds' && (
                <StudioWorldStudioPanel
                  initialWorld={selectedWorldState?.world}
                  onUseWorldInFactory={(world, slug) => {
                    setSelectedWorldState({ world, slug, nonce: Date.now() });
                    switchTab('projects', 'factory:cat-jump');
                  }}
                  onOpenInVisualRemix={({ world, backgroundImageUrl, label }) => {
                    const targetSlug = visualRemixSlug || 'cat-jump';
                    setVisualRemixSlug(targetSlug);
                    setVisualRemixPatch({
                      nonce: Date.now(),
                      baseSlug: targetSlug,
                      worldSpec: world,
                      backgroundImageUrl: backgroundImageUrl ?? null,
                      customPalette: world.palette,
                      disableAtmosphere: Boolean(backgroundImageUrl),
                      focusRole: 'world',
                      label: label ?? world.name,
                    });
                    switchTab('visual-remix');
                  }}
                />
              )}

              {(activeTab === 'assets' || activeTab === 'effects') && (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#101728] border border-[#26334C]">
                    <button
                      type="button"
                      onClick={() => switchTab('assets')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'assets'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Sprites &amp; Cast
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('effects')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'effects'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Effects &amp; Animation
                    </button>
                  </div>
                  {activeTab === 'assets' ? (
                    <StudioAssetLibraryPanel
                      initialSubTab={assetSubTab}
                      onUseSpriteInFactory={(entry) => {
                        const isEnemy = entry.role === 'enemy';
                        if (!isEnemy) {
                          setSelectedHeroSprite({
                            url: entry.atlasUrl,
                            name: entry.name,
                            nonce: Date.now(),
                          });
                        }
                        setVisualRemixSlug('cat-jump');
                        setVisualRemixPatch({
                          nonce: Date.now(),
                          baseSlug: 'cat-jump',
                          ...(isEnemy
                            ? { enemySpriteUrl: entry.atlasUrl, focusRole: 'enemy' as const }
                            : { heroSpriteUrl: entry.atlasUrl, focusRole: 'hero' as const }),
                          label: entry.name,
                        });
                        switchTab('visual-remix');
                      }}
                      onUsePackAssetInRemix={(item) => {
                        const nonce = Date.now();
                        if (item.category === 'biome') {
                          const targetSlug = visualRemixSlug || 'cat-jump';
                          setVisualRemixSlug(targetSlug);
                          setVisualRemixPatch({
                            nonce,
                            baseSlug: targetSlug,
                            backgroundImageUrl: item.entry.url,
                            customPalette: item.entry.palette,
                            disableAtmosphere: true,
                            focusRole: 'world',
                            label: item.entry.label,
                          });
                        } else if (item.category === 'platform') {
                          setVisualRemixSlug('cat-jump');
                          setVisualRemixPatch({
                            nonce,
                            baseSlug: 'cat-jump',
                            platformTextureUrl: item.entry.url,
                            focusRole: 'platform',
                            label: item.entry.label,
                          });
                        } else if (item.category === 'planet') {
                          setVisualRemixSlug('orbit-snap');
                          setVisualRemixPatch({
                            nonce,
                            baseSlug: 'orbit-snap',
                            anchorTextureUrl: item.entry.url,
                            focusRole: 'anchor',
                            label: item.entry.label,
                          });
                        } else {
                          setVisualRemixSlug('orbit-snap');
                          setVisualRemixPatch({
                            nonce,
                            baseSlug: 'orbit-snap',
                            focusRole: 'orbiter',
                            label: item.entry.label,
                          });
                        }
                        switchTab('visual-remix');
                      }}
                      onOpenImports={() => switchTab('imports')}
                    />
                  ) : (
                    <StudioEffectsLibraryPanel />
                  )}
                </div>
              )}

              {(activeTab === 'juicekit' || activeTab === 'remix') && (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#101728] border border-[#26334C]">
                    <button
                      type="button"
                      onClick={() => switchTab('juicekit')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'juicekit'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      JuiceKit 23 Templates
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('remix')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'remix'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Factory &amp; Level Makers
                    </button>
                  </div>
                  {activeTab === 'juicekit' ? (
                    <StudioJuiceKitBlueprintPanel />
                  ) : (
                    <StudioRemixTemplatesPanel
                      onOpenProject={(proj) => {
                        if (proj.kind === 'factory_v2') {
                          setVisualRemixSlug(proj.projectId.replace(/^factory:/, ''));
                          switchTab('visual-remix');
                        } else {
                          openProject(proj);
                        }
                      }}
                      onSelectGolfMaker={onSelectGolfMaker}
                      onSelectArcadeStudio={onSelectArcadeStudio}
                      onPlayCommunityLevel={onPlayCommunityLevel}
                      onOpenAiBuilder={onOpenAiBuilder}
                      myAiGamesCount={myAiGamesCount}
                    />
                  )}
                </div>
              )}

              {activeTab === 'ai' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {[
                      ['01', 'Game Director', 'Loop & mechanics'],
                      ['02', 'World Designer', 'Biomes & stages'],
                      ['03', 'Asset Artist', 'Sprites & palette'],
                      ['04', 'Gameplay Eng.', 'Physics & rules'],
                      ['05', 'Playtest Agent', 'Balance & 8-gate QA'],
                    ].map(([num, title, desc]) => (
                      <div
                        key={num}
                        className="rounded-xl bg-[#101728] border border-[#26334C] p-3"
                      >
                        <div className="text-[10px] font-mono font-bold text-[#2BE4FF]">{num}</div>
                        <div className="text-xs font-extrabold text-white mt-0.5">{title}</div>
                        <div className="text-[10px] text-slate-400">{desc}</div>
                      </div>
                    ))}
                  </div>
                  <StudioAiDirectorPanel
                    initialPrompt={aiInitialPrompt}
                    onApplyWorldProposal={(world) => {
                      setSelectedWorldState({ world, nonce: Date.now() });
                      switchTab('worlds');
                    }}
                    onApplyProjectProposal={(manifest) => {
                      const base = getStudioProjectById(manifest.baseGameId) ?? manifest;
                      openProject(base);
                    }}
                    onOpenFxTab={() => switchTab('effects')}
                    onOpenUiTab={() => switchTab('ui')}
                  />
                </div>
              )}

              {(activeTab === 'versions' || activeTab === 'export' || activeTab === 'imports') && (
                <div className="space-y-4">
                  <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#101728] border border-[#26334C]">
                    {(
                      [
                        ['versions', 'History'],
                        ['export', 'Publish & Export'],
                        ['imports', 'Imports & Migration'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => switchTab(id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          activeTab === id
                            ? 'bg-[#2BE4FF] text-[#070B1E]'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {activeTab === 'export' ? (
                    <StudioExportPanel
                      initialGameId={remixContext?.id ?? selectedProjectId ?? 'my-gamepad-game'}
                      initialTitle={remixContext ? `${remixContext.name} Remix` : 'My GAMEPAD Game'}
                      initialThemeColor={remixContext?.themeColor ?? '#08BCEB'}
                    />
                  ) : activeTab === 'imports' ? (
                    <StudioImportsMigrationPanel
                      onOpenProjectById={(pid) => {
                        const found = getStudioProjectById(pid) ?? null;
                        openProject(found);
                      }}
                      onNavigateTab={(tab) => switchTab(tab)}
                    />
                  ) : (
                    <StudioVersionsPanel
                      onOpenProjectById={(pid) => {
                        const found = getStudioProjectById(pid) ?? null;
                        openProject(found);
                      }}
                    />
                  )}
                </div>
              )}

              {(activeTab === 'settings' || activeTab === 'ui') && (
                <div className="space-y-4">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#101728] border border-[#26334C]">
                    <button
                      type="button"
                      onClick={() => switchTab('settings')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'settings'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Workspace Settings
                    </button>
                    <button
                      type="button"
                      onClick={() => switchTab('ui')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        activeTab === 'ui'
                          ? 'bg-[#2BE4FF] text-[#070B1E]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      UI &amp; HUD Workbench
                    </button>
                  </div>
                  {activeTab === 'ui' ? (
                    <StudioUiLibraryPanel initialView={initialRoute.uiSubView} />
                  ) : (
                    <StudioSettingsPanel />
                  )}
                </div>
              )}
            </Suspense>
          </div>
        </main>
      </div>

      {/* Create Project Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#121B2C] border border-[#3A4966] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold text-white">
                  Create a project or asset
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Open an existing Studio workflow or start a new Factory V2 experience.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-300">Project title (optional)</span>
                <input
                  type="text"
                  value={newProjectTitle}
                  onChange={(e) => setNewProjectTitle(e.target.value)}
                  placeholder="My Custom GamePad Remix"
                  className="w-full rounded-xl bg-[#0D1524] border border-[#26334C] px-3 py-2 text-white outline-none focus:border-cyan-400"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-semibold text-slate-300">Creation workflow</span>
                <select
                  value={newProjectMode}
                  onChange={(e) =>
                    setNewProjectMode(
                      e.target.value as 'factory_v2' | 'ai_builder' | 'world' | 'level_maker'
                    )
                  }
                  className="w-full rounded-xl bg-[#0D1524] border border-[#26334C] px-3 py-2 text-white"
                >
                  <option value="factory_v2">Factory V2 Composable Game (2D + Three.js)</option>
                  <option value="world">New Environment in World Studio</option>
                  <option value="ai_builder">Split-Pane AI Game &amp; Cast Builder</option>
                  <option value="level_maker">Arcade / Board Level Maker</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmCreate}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#9B83FF] text-slate-950 text-xs font-extrabold cursor-pointer"
              >
                Continue →
              </button>
            </div>
          </div>
        </div>
      )}

      {previewState && (
        <Suspense fallback={null}>
          <StudioPackagePlayOverlay
            pkg={previewState.pkg}
            mode="studio_preview"
            initialRenderMode={previewState.renderMode}
            onClose={() => setPreviewState(null)}
          />
        </Suspense>
      )}
    </div>
  );
}

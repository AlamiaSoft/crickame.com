import {
  ArrowLeft,
  Blocks,
  Crown,
  Globe,
  Layers,
  Play,
  Sparkles,
  Wand2,
  Wrench,
} from 'lucide-react';
import { Suspense, lazy, useEffect, useState } from 'react';
import { getFactoryPackageBySlug, type GamePackageV2 } from '@crickiq/game-engine';
import {
  fetchCommunityUgcLevels,
  recordCommunityUgcPlay,
  type CommunityUgcLevelDTO,
} from '../../services/ugc-cloud';
import { getApiBaseUrl } from '../../services/storage';
import type { UgcGameId } from '../game/arcadeUgc';
import { getGameLabel } from '../game/duel';
import type { StudioAiQuotaStatus } from './AnimatedSpriteCastPicker';
import { StudioFactoryRemixModal } from './StudioFactoryRemixModal';
import { StudioSpriteHubPanel } from './StudioSpriteHubPanel';

const StudioWorldStudioPanel = lazy(() =>
  import('./StudioWorldStudioPanel').then((m) => ({ default: m.StudioWorldStudioPanel }))
);

const StudioPackagePlayOverlay = lazy(() =>
  import('./StudioPackagePlayOverlay').then((m) => ({ default: m.StudioPackagePlayOverlay }))
);

export type StudioTabId = 'factory' | 'worlds' | 'sprites' | 'builder' | 'levels' | 'community';

const STUDIO_LEVEL_GAMES: Array<{ id: UgcGameId; subtitle: string }> = [
  { id: 'ricochet', subtitle: 'Puzzle Maker' },
  { id: 'horde', subtitle: 'Sector Architect' },
  { id: 'carrom', subtitle: 'Trickshot Maker' },
  { id: 'orbit', subtitle: 'Constellation Editor' },
  { id: 'slice', subtitle: 'Shape Studio' },
  { id: 'classic_ludo', subtitle: 'House Rules Lab' },
  { id: 'ludo', subtitle: 'House Rules Lab' },
  { id: 'merge', subtitle: 'Challenge Designer' },
  { id: 'stack', subtitle: 'Challenge Designer' },
];

export interface StudioWorkspaceShellProps {
  onClose: () => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
  onPlayCommunityLevel?: (level: CommunityUgcLevelDTO) => void;
  onOpenAiBuilder?: () => void;
  myAiGamesCount?: number;
}

function detectInitialStudioTab(): StudioTabId {
  if (typeof window === 'undefined') return 'factory';
  const search = new URLSearchParams(window.location.search);
  const tab = search.get('tab')?.trim().toLowerCase();
  if (
    tab === 'factory' ||
    tab === 'worlds' ||
    tab === 'sprites' ||
    tab === 'builder' ||
    tab === 'levels' ||
    tab === 'community'
  ) {
    return tab;
  }
  const tool = search.get('tool')?.trim().toLowerCase();
  if (tool === 'worlds' || search.get('worlds') === '1') return 'worlds';
  if (tool === 'sprites' || search.get('sprites') === '1') return 'sprites';
  if (tool === 'factory') return 'factory';
  return 'factory';
}

export function StudioWorkspaceShell({
  onClose,
  onSelectGolfMaker,
  onSelectArcadeStudio,
  onPlayCommunityLevel,
  onOpenAiBuilder,
  myAiGamesCount = 0,
}: StudioWorkspaceShellProps) {
  const [activeTab, setActiveTab] = useState<StudioTabId>(() => detectInitialStudioTab());
  const [quota, setQuota] = useState<StudioAiQuotaStatus | null>(null);
  const [selectedHeroSprite, setSelectedHeroSprite] = useState<
    { url: string; name?: string; nonce: number } | undefined
  >(undefined);
  const [selectedWorldState, setSelectedWorldState] = useState<
    { world: import('@crickiq/game-engine').StudioWorldSpec; slug?: string; nonce: number } | undefined
  >(undefined);
  const [previewState, setPreviewState] = useState<{
    pkg: GamePackageV2;
    renderMode: '2d' | '3d';
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const search = new URLSearchParams(window.location.search);
    const factorySlug = search.get('factory')?.trim().toLowerCase();
    if (!factorySlug) return null;
    const found = getFactoryPackageBySlug(factorySlug);
    if (!found) return null;
    return {
      pkg: found,
      renderMode: search.get('render')?.toLowerCase() === '3d' ? '3d' : '2d',
    };
  });

  const [communityLevels, setCommunityLevels] = useState<CommunityUgcLevelDTO[]>([]);
  const [factoryPackages, setFactoryPackages] = useState<GamePackageV2[]>([]);
  const [loadingCommunity, setLoadingCommunity] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/ai/quota`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: StudioAiQuotaStatus | null) => {
        if (!cancelled && data?.sprites) setQuota(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'community') return;
    let active = true;
    setLoadingCommunity(true);
    void Promise.all([
      fetchCommunityUgcLevels().catch(() => [] as CommunityUgcLevelDTO[]),
      fetch(`${getApiBaseUrl()}/api/studio/factory/packages`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { packages?: GamePackageV2[] } | null) => d?.packages ?? [])
        .catch(() => [] as GamePackageV2[]),
    ]).then(([levels, pkgs]) => {
      if (!active) return;
      setCommunityLevels(levels);
      setFactoryPackages(pkgs);
      setLoadingCommunity(false);
    });
    return () => {
      active = false;
    };
  }, [activeTab]);

  const switchTab = (next: StudioTabId) => {
    setActiveTab(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', next);
      url.searchParams.delete('tool');
      window.history.replaceState({}, '', url.toString());
    }
  };

  const navItems: Array<{ id: StudioTabId; label: string; icon: typeof Layers }> = [
    { id: 'factory', label: 'Factory V2', icon: Layers },
    { id: 'worlds', label: 'Worlds', icon: Globe },
    { id: 'sprites', label: 'Sprites', icon: Sparkles },
    { id: 'builder', label: 'AI Builder', icon: Wand2 },
    { id: 'levels', label: 'Level Makers', icon: Wrench },
    { id: 'community', label: 'Community', icon: Globe },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#070B16] text-white flex flex-col overflow-hidden">
      {/* Top Studio Application Bar */}
      <header className="w-full px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0B1224]/95 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Blocks className="w-4 h-4 text-cyan-400 shrink-0" />
              <h1 className="font-display text-base sm:text-lg font-extrabold truncate">
                GAMEPAD Creator Studio
              </h1>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Full-page AI Game Factory, Animated Sprite Hub, Level Makers &amp; Certified Publishing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {quota && (
            <div className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-slate-200">
              {quota.hasCreatorPass ? <Crown className="w-3.5 h-3.5 text-amber-300" /> : null}
              <span>
                {quota.requiresSignIn
                  ? 'Guest · Sign in for 2 AI sprites/day'
                  : `AI Sprites: ${quota.sprites.remaining}/${quota.sprites.limit} left today`}
              </span>
            </div>
          )}
          <a
            href="/arcade/cat-jump"
            className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play Cat Jump</span>
          </a>
        </div>
      </header>

      {/* Body Layout: Left Sidebar (Desktop) + Scrollable Main Pane */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <nav
          aria-label="Studio Workspace Navigation"
          className="flex lg:flex-col gap-1.5 p-2.5 lg:p-3 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0A1020] overflow-x-auto lg:w-56 shrink-0"
        >
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-400 text-slate-950 shadow-md'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-5xl mx-auto">
            <div className={activeTab === 'factory' ? '' : 'hidden'}>
              <StudioFactoryRemixModal
                embedded
                playerName="Creator"
                initialHeroSpriteUrl={selectedHeroSprite?.url}
                heroSpriteSelectionNonce={selectedHeroSprite?.nonce}
                initialWorld={selectedWorldState?.world}
                worldSelectionNonce={selectedWorldState?.nonce}
                onPreviewPackage={(pkg, renderMode) => setPreviewState({ pkg, renderMode })}
                onOpenSpriteViewer={() => switchTab('sprites')}
                onOpenWorldStudio={(world) => {
                  if (world) {
                    setSelectedWorldState({ world, nonce: Date.now() });
                  }
                  switchTab('worlds');
                }}
              />
            </div>

            {activeTab === 'worlds' && (
              <Suspense
                fallback={
                  <div className="py-16 text-center text-xs text-cyan-200">
                    Loading World Studio...
                  </div>
                }
              >
                <StudioWorldStudioPanel
                  initialWorld={selectedWorldState?.world}
                  onUseWorldInFactory={(world, slug) => {
                    setSelectedWorldState({ world, slug, nonce: Date.now() });
                    switchTab('factory');
                  }}
                />
              </Suspense>
            )}

            {activeTab === 'sprites' && (
              <StudioSpriteHubPanel
                onUseInFactory={(entry) => {
                  setSelectedHeroSprite({
                    url: entry.atlasUrl,
                    name: entry.name,
                    nonce: Date.now(),
                  });
                  switchTab('factory');
                }}
              />
            )}

            {activeTab === 'builder' && (
              <div className="rounded-3xl bg-[#0D1528] border border-cyan-400/25 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                      AI Game &amp; Cast Builder
                    </div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold">
                      Compose Classic Studio Games with Animated Sprites
                    </h2>
                    <p className="text-xs text-slate-300 mt-1 max-w-2xl">
                      Select your world, physics, and animated hero/enemy sprites (including Cat Climber or custom AI-generated sheets) in the split-pane builder.
                    </p>
                  </div>
                  {onOpenAiBuilder && (
                    <button
                      type="button"
                      onClick={onOpenAiBuilder}
                      className="px-5 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-sm font-extrabold inline-flex items-center gap-2 shadow-lg cursor-pointer"
                    >
                      <Wand2 className="w-4 h-4" />
                      <span>
                        Launch Split-Pane Builder {myAiGamesCount > 0 ? `(${myAiGamesCount} Saved)` : ''}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'levels' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={onSelectGolfMaker}
                  className="p-4 rounded-2xl bg-[#0D1528] hover:bg-slate-800/80 border border-emerald-400/35 text-left cursor-pointer transition-colors"
                >
                  <div className="text-sm font-extrabold text-white">Pocket Golf — Course Maker</div>
                  <div className="text-xs text-slate-400 mt-1">
                    Rails, bumpers, portals &amp; par targets
                  </div>
                </button>
                {STUDIO_LEVEL_GAMES.map(({ id, subtitle }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectArcadeStudio(id)}
                    className="p-4 rounded-2xl bg-[#0D1528] hover:bg-slate-800/80 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer transition-colors"
                  >
                    <div className="text-sm font-extrabold text-white">{getGameLabel(id)}</div>
                    <div className="text-xs text-slate-400 mt-1">{subtitle}</div>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'community' && (
              <div className="space-y-5">
                {factoryPackages.length > 0 && (
                  <div className="space-y-2.5">
                    <h2 className="text-sm font-extrabold text-cyan-300 uppercase tracking-wider">
                      Certified Factory V2 Games &amp; Remixes
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {factoryPackages.map((pkg) => (
                        <div
                          key={pkg.slug}
                          className="p-4 rounded-2xl bg-[#0D1528] border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-white truncate">
                              {pkg.spec.title}
                            </div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {pkg.tier} · By {pkg.provenance.authorDisplay}
                            </div>
                          </div>
                          <a
                            href={`/arcade/play/${pkg.slug}`}
                            className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold"
                          >
                            Play
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h2 className="text-sm font-extrabold text-slate-300 uppercase tracking-wider">
                    Community UGC Levels
                  </h2>
                  {loadingCommunity ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Loading verified Community Levels...
                    </div>
                  ) : communityLevels.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No public Community Levels published yet. Unlock Creator Pass to publish yours!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {communityLevels.map((lvl) => (
                        <div
                          key={lvl.id}
                          className="p-3.5 rounded-2xl bg-[#0D1528] border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">{lvl.title}</div>
                            <div className="text-xs text-slate-400 mt-0.5">
                              {lvl.gameId === 'golf' ? 'Pocket Golf' : getGameLabel(lvl.gameId as UgcGameId)}{' '}
                              · By {lvl.authorName} · {lvl.playsCount} plays
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void recordCommunityUgcPlay(lvl.id);
                              onPlayCommunityLevel?.(lvl);
                            }}
                            className="shrink-0 px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Play
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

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

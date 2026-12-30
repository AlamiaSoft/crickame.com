import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { getFactoryPackageBySlug, type GamePackageV2 } from '@crickiq/game-engine';
import { resolveAppHref } from '../../services/native-routes';
import {
  getStudioAuthHeaders,
  type StudioVisibility,
} from '../../services/studio-creations';
import { getApiBaseUrl } from '../../services/storage';
import {
  isFeedAttractMode,
  isFeedEmbedMode,
  mountFeedEmbedBridge,
} from '../../services/feed-embed';
import { fetchGameBySlug, recordGamePlay } from '../game/arcadeLibraryClient';
import { soundEngine } from '../game/audio';
import { isCoPilotAuthorized, setRuntimeAdminSessionToken } from '../game/coPilotAccess';
import { ARCADE_ID_TO_PLATFORM_SLUG } from '../game/hudDefaults';
import { createBuiltinArcadeCoPilotAdapter, type CoPilotTelemetry } from '../game/coPilotTester';
import type { ArcadeEngineRefs } from '../game/engineMount';
import type { GameId, GameState } from '../game/types';
import { useCoPilotSession } from './CoPilotTesterBar';
import {
  clearGameSpecQueryParam,
  decodeGameSpecFromUrl,
  deleteMyGameSpec,
  type GameSpecV1,
  loadMyGameSpecs,
  saveMyGameSpec,
} from '../game/gameSpec';

const AiGameBuilderModal = lazy(() =>
  import('./AiGameBuilderModal').then((m) => ({ default: m.AiGameBuilderModal }))
);
const AdminAiConfigModal = lazy(() =>
  import('./AdminAiConfigModal').then((m) => ({ default: m.AdminAiConfigModal }))
);
const GameSpecPlayOverlay = lazy(() =>
  import('./GameSpecPlayOverlay').then((m) => ({ default: m.GameSpecPlayOverlay }))
);
const StudioPackagePlayOverlay = lazy(() =>
  import('./StudioPackagePlayOverlay').then((m) => ({ default: m.StudioPackagePlayOverlay }))
);
const StudioSpriteViewerModal = lazy(() =>
  import('./StudioSpriteViewerModal').then((m) => ({ default: m.StudioSpriteViewerModal }))
);
const StudioFactoryRemixModal = lazy(() =>
  import('./StudioFactoryRemixModal').then((m) => ({ default: m.StudioFactoryRemixModal }))
);

function detectInitialFactoryPackage(): {
  pkg: GamePackageV2 | null;
  mode: 'player' | 'studio_preview';
  renderMode: '2d' | '3d';
  spritesOpen: boolean;
  standaloneSpritesOpen: boolean;
  factoryRemixerOpen: boolean;
  remoteSlug: string | null;
} {
  if (typeof window === 'undefined') {
    return {
      pkg: null,
      mode: 'player',
      renderMode: '2d',
      spritesOpen: false,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: false,
      remoteSlug: null,
    };
  }
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const search = new URLSearchParams(window.location.search);
  const studioFlag = search.get('studio') === '1';
  const spritesOpen = search.get('sprites') === '1';
  const renderMode = search.get('render')?.trim().toLowerCase() === '3d' ? '3d' : '2d';

  const querySlug = search.get('factory')?.trim().toLowerCase();
  if (querySlug) {
    const found = getFactoryPackageBySlug(querySlug);
    const playFlag = search.get('play') === '1' && !studioFlag;
    return {
      pkg: found ?? null,
      mode: playFlag ? 'player' : 'studio_preview',
      renderMode,
      spritesOpen,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: false,
      remoteSlug: found ? null : querySlug,
    };
  }

  // Note: /studio?tab=sprites|factory and ?tool=sprites|factory are rendered inline
  // inside StudioWorkspaceShell; overlays handle dedicated player/preview routes only.

  if (path === '/arcade/cat-jump' || path === '/cat-jump') {
    return {
      pkg: getFactoryPackageBySlug('cat-jump') ?? null,
      mode: studioFlag ? 'studio_preview' : 'player',
      renderMode,
      spritesOpen: studioFlag && spritesOpen,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: false,
      remoteSlug: null,
    };
  }

  const dynMatch = path.match(/^\/arcade\/play\/([a-z0-9][a-z0-9-]{1,47})$/i);
  if (dynMatch) {
    const slug = dynMatch[1]!.toLowerCase();
    const found = getFactoryPackageBySlug(slug);
    return {
      pkg: found ?? null,
      mode: studioFlag ? 'studio_preview' : 'player',
      renderMode,
      spritesOpen: studioFlag && spritesOpen,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: false,
      remoteSlug: found ? null : slug,
    };
  }

  return {
    pkg: null,
    mode: 'player',
    renderMode: '2d',
    spritesOpen: false,
    standaloneSpritesOpen: false,
    factoryRemixerOpen: false,
    remoteSlug: null,
  };
}

export function useCreatorStudioState() {
  const [myGameSpecs, setMyGameSpecs] = useState<GameSpecV1[]>(() => loadMyGameSpecs());
  const [incomingGameSpec, setIncomingGameSpec] = useState<GameSpecV1 | null>(() =>
    typeof window !== 'undefined' ? decodeGameSpecFromUrl(window.location.search) : null
  );
  const [aiBuilderOpen, setAiBuilderOpen] = useState(false);
  const [aiBuilderDraft, setAiBuilderDraft] = useState<GameSpecV1 | null>(null);
  const [playingGameSpec, setPlayingGameSpec] = useState<GameSpecV1 | null>(null);
  const [playingGameSlug, setPlayingGameSlug] = useState<string | null>(null);
  const [initialFactory] = useState(() => detectInitialFactoryPackage());
  const [playingFactoryPkg, setPlayingFactoryPkg] = useState<GamePackageV2 | null>(
    initialFactory.pkg
  );
  const [playingFactoryMeta, setPlayingFactoryMeta] = useState<{
    visibility?: StudioVisibility;
    isOwner?: boolean;
    parentSlug?: string | null;
    remixCount?: number;
  } | null>(null);
  const [factoryRemoteError, setFactoryRemoteError] = useState<{
    status: number;
    message: string;
  } | null>(null);
  const [factoryPlayMode, setFactoryPlayMode] = useState<'player' | 'studio_preview'>(
    initialFactory.mode
  );
  const [factoryRenderMode, setFactoryRenderMode] = useState<'2d' | '3d'>(
    initialFactory.renderMode
  );
  const [factorySpritesOpen, setFactorySpritesOpen] = useState<boolean>(
    initialFactory.spritesOpen
  );
  const [standaloneSpritesOpen, setStandaloneSpritesOpen] = useState<boolean>(
    initialFactory.standaloneSpritesOpen
  );
  const [factoryRemixerOpen, setFactoryRemixerOpen] = useState<boolean>(
    initialFactory.factoryRemixerOpen
  );
  const [adminAiOpen, setAdminAiOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);

  useEffect(() => {
    setRuntimeAdminSessionToken(adminToken);
  }, [adminToken]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('game')?.trim().toLowerCase();
    if (!slug || !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(slug)) return;
    let cancelled = false;
    void fetchGameBySlug(slug)
      .then((record) => {
        if (cancelled || !record) return;
        setPlayingGameSpec(record.spec);
        setPlayingGameSlug(record.slug);
        void recordGamePlay(record.slug);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const remixSlug = new URLSearchParams(window.location.search).get('remix')?.trim().toLowerCase();
    if (!remixSlug || !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(remixSlug)) return;
    let cancelled = false;
    void fetchGameBySlug(remixSlug)
      .then((record) => {
        if (cancelled || !record) return;
        setAiBuilderDraft({
          ...record.spec,
          id: `${record.spec.id}-remix`,
          title: `${record.spec.title} Remix`.slice(0, 48),
        });
        setAiBuilderOpen(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const slug = initialFactory.remoteSlug;
    if (!slug) return;
    let cancelled = false;
    setFactoryRemoteError(null);
    void fetch(`${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(slug)}`, {
      credentials: 'include',
      headers: getStudioAuthHeaders(),
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          package?: GamePackageV2;
          visibility?: StudioVisibility;
          isOwner?: boolean;
          parentSlug?: string | null;
          remixCount?: number;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setFactoryRemoteError({
            status: res.status,
            message:
              data.error ||
              (res.status === 403
                ? 'This remix is private. Only its creator can play it right now.'
                : 'This game could not be found.'),
          });
          return;
        }
        if (data?.package) {
          setPlayingFactoryPkg(data.package);
          setPlayingFactoryMeta({
            visibility: data.visibility,
            isOwner: data.isOwner,
            parentSlug: data.parentSlug ?? null,
            remixCount: data.remixCount ?? 0,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFactoryRemoteError({
            status: 0,
            message: 'Unable to load this remix right now. Please check your connection.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialFactory.remoteSlug]);

  return {
    myGameSpecs,
    setMyGameSpecs,
    incomingGameSpec,
    aiBuilderOpen,
    setAiBuilderOpen,
    aiBuilderDraft,
    setAiBuilderDraft,
    playingGameSpec,
    setPlayingGameSpec,
    playingGameSlug,
    setPlayingGameSlug,
    playingFactoryPkg,
    setPlayingFactoryPkg,
    playingFactoryMeta,
    factoryRemoteError,
    setFactoryRemoteError,
    factoryPlayMode,
    setFactoryPlayMode,
    factoryRenderMode,
    setFactoryRenderMode,
    factorySpritesOpen,
    setFactorySpritesOpen,
    standaloneSpritesOpen,
    setStandaloneSpritesOpen,
    factoryRemixerOpen,
    setFactoryRemixerOpen,
    openFactoryPackage: (
      slug: string,
      opts?: { mode?: 'player' | 'studio_preview'; renderMode?: '2d' | '3d'; spritesOpen?: boolean }
    ) => {
      const found = getFactoryPackageBySlug(slug);
      if (!found) return;
      setFactoryPlayMode(opts?.mode ?? 'studio_preview');
      setFactoryRenderMode(opts?.renderMode ?? '2d');
      setFactorySpritesOpen(Boolean(opts?.spritesOpen));
      setPlayingFactoryPkg(found);
    },
    adminAiOpen,
    setAdminAiOpen,
    adminToken,
    setAdminToken,
    openAiBuilder: () => {
      setAiBuilderDraft(null);
      setAiBuilderOpen(true);
    },
    openAdminAi: () => setAdminAiOpen(true),
    playGameSpec: (spec: GameSpecV1) => {
      clearGameSpecQueryParam();
      setIncomingGameSpec(null);
      setPlayingGameSpec(spec);
    },
    remixGameSpec: (spec: GameSpecV1) => {
      clearGameSpecQueryParam();
      setIncomingGameSpec(null);
      setAiBuilderDraft(spec);
      setAiBuilderOpen(true);
    },
    dismissGameSpec: () => {
      clearGameSpecQueryParam();
      setIncomingGameSpec(null);
    },
  };
}

export function CreatorStudioOverlays({
  playerName,
  studio,
}: {
  playerName: string;
  studio: ReturnType<typeof useCreatorStudioState>;
}) {
  return (
    <Suspense fallback={null}>
      {studio.aiBuilderOpen && (
        <AiGameBuilderModal
          playerName={playerName}
          initialSpec={studio.aiBuilderDraft}
          mySpecs={studio.myGameSpecs}
          onClose={() => studio.setAiBuilderOpen(false)}
          onSaveSpec={(spec) => studio.setMyGameSpecs(saveMyGameSpec(spec))}
          onDeleteSpec={(id) => studio.setMyGameSpecs(deleteMyGameSpec(id))}
          onPlayFullscreen={(spec) => {
            studio.setAiBuilderOpen(false);
            studio.setPlayingGameSpec(spec);
          }}
          onOpenAdminAi={() => studio.setAdminAiOpen(true)}
        />
      )}
      {studio.playingGameSpec && (
        <GameSpecPlayOverlay
          spec={studio.playingGameSpec}
          shareSlug={studio.playingGameSlug}
          onClose={() => {
            studio.setPlayingGameSpec(null);
            studio.setPlayingGameSlug(null);
            if (typeof window !== 'undefined' && window.location.search.includes('game=')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('game');
              window.history.replaceState({}, '', url.toString());
            }
          }}
          onEditInBuilder={(spec) => {
            studio.setPlayingGameSpec(null);
            studio.setPlayingGameSlug(null);
            studio.setAiBuilderDraft(spec);
            studio.setAiBuilderOpen(true);
          }}
        />
      )}
      {studio.factoryRemoteError && !studio.playingFactoryPkg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Remix unavailable"
          className="fixed inset-0 z-[70] bg-[#070B1E] text-white flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#101733] border border-white/15 p-6 text-center space-y-4 shadow-2xl">
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              {studio.factoryRemoteError.status === 403 ? 'Private Remix' : 'Remix Not Found'}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">
              {studio.factoryRemoteError.message}
            </p>
            <div className="flex flex-col gap-2">
              <a
                href="/studio?tab=my-remixes"
                className="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-xs no-underline"
              >
                Open My Remixes in Studio
              </a>
              <a
                href="/"
                className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs no-underline"
              >
                Back to Feed
              </a>
            </div>
          </div>
        </div>
      )}
      {studio.playingFactoryPkg && (
        <StudioPackagePlayOverlay
          pkg={studio.playingFactoryPkg}
          meta={studio.playingFactoryMeta ?? undefined}
          mode={studio.factoryPlayMode}
          initialRenderMode={studio.factoryRenderMode}
          initialSpritesOpen={studio.factorySpritesOpen}
          onClose={() => {
            studio.setPlayingFactoryPkg(null);
            studio.setFactorySpritesOpen(false);
            if (typeof window !== 'undefined') {
              const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
              if (
                path === '/arcade/cat-jump' ||
                path === '/cat-jump' ||
                path.startsWith('/arcade/play/')
              ) {
                window.location.href = resolveAppHref('/arcade');
              }
            }
          }}
        />
      )}
      {studio.factoryRemixerOpen && (
        <StudioFactoryRemixModal
          playerName={playerName}
          onClose={() => {
            studio.setFactoryRemixerOpen(false);
            if (typeof window !== 'undefined' && window.location.search.includes('tool=factory')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('tool');
              window.history.replaceState({}, '', url.toString());
            }
          }}
          onPreviewPackage={(pkg, renderMode) => {
            studio.setFactoryPlayMode('studio_preview');
            studio.setFactoryRenderMode(renderMode);
            studio.setPlayingFactoryPkg(pkg);
          }}
          onOpenSpriteViewer={() => studio.setStandaloneSpritesOpen(true)}
        />
      )}
      {studio.standaloneSpritesOpen && (
        <StudioSpriteViewerModal
          title="Creator Studio — Sprite Sheet Viewer"
          onClose={() => {
            studio.setStandaloneSpritesOpen(false);
            if (typeof window !== 'undefined' && window.location.search.includes('tool=')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('tool');
              url.searchParams.delete('sprites');
              window.history.replaceState({}, '', url.toString());
            }
          }}
        />
      )}
      {studio.adminAiOpen && (
        <AdminAiConfigModal
          adminToken={studio.adminToken}
          onTokenChange={studio.setAdminToken}
          onClose={() => studio.setAdminAiOpen(false)}
        />
      )}
    </Suspense>
  );
}

export function useBuiltinCoPilotSession(params: {
  activeGame: GameId;
  engineRefs: ArcadeEngineRefs;
  runNonce: number;
  score: number;
  gameState: GameState;
  enabled: boolean;
  getCanvas: () => HTMLCanvasElement | null;
  onReset: () => void;
}) {
  const [feedEngaged, setFeedEngaged] = useState<boolean>(() => !isFeedEmbedMode());
  const telemetryRef = useRef<CoPilotTelemetry>({ score: 0, status: 'PLAYING' });
  telemetryRef.current = {
    score: params.score,
    status:
      params.gameState === 'PLAYING'
        ? 'PLAYING'
        : params.gameState === 'LEVEL_UP'
        ? 'LEVEL_UP'
        : params.gameState === 'PAUSED'
        ? 'PAUSED'
        : 'LOST',
  };
  const resetRef = useRef(params.onReset);
  resetRef.current = params.onReset;

  const isFeed = isFeedEmbedMode();
  const isAttract = isFeedAttractMode();
  const platformSlug = ARCADE_ID_TO_PLATFORM_SLUG[params.activeGame] ?? params.activeGame;

  useEffect(() => {
    if (!isFeed) return;
    soundEngine.setMuted(true);
    const bridge = mountFeedEmbedBridge({
      gameId: platformSlug,
      capabilities: ['engage', 'mute', 'pause', 'insets'],
      onMuteChange: (muted) => {
        soundEngine.setMuted(muted);
      },
      onEngagedChange: (engaged) => {
        setFeedEngaged(engaged);
        if (engaged) {
          document.body.classList.remove('gp-feed-attract-preview');
          resetRef.current();
        } else {
          soundEngine.setMuted(true);
          if (isAttract) {
            document.body.classList.add('gp-feed-attract-preview');
          }
        }
      },
    });
    return () => {
      bridge?.destroy();
    };
  }, [isFeed, isAttract, platformSlug]);

  useEffect(() => {
    if (!isFeed) return;
    document.body.classList.toggle('gp-feed-attract-preview', !feedEngaged);
    return () => {
      document.body.classList.remove('gp-feed-attract-preview');
    };
  }, [isFeed, feedEngaged]);

  const feedAttractActive = isAttract && !feedEngaged;

  const adapter = useMemo(
    () =>
      createBuiltinArcadeCoPilotAdapter({
        activeGame: params.activeGame,
        refs: params.engineRefs,
        getCanvas: params.getCanvas,
        getTelemetry: () => telemetryRef.current,
        onReset: () => resetRef.current(),
      }),
    [params.activeGame, params.engineRefs, params.runNonce]
  );

  return useCoPilotSession(
    adapter,
    (params.enabled && isCoPilotAuthorized()) || feedAttractActive,
    { feedAttractMode: feedAttractActive }
  );
}

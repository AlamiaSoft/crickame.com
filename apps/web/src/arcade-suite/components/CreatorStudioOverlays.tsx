import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { getFactoryPackageBySlug, type GamePackageV2 } from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';
import { fetchGameBySlug, recordGamePlay } from '../game/arcadeLibraryClient';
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
  const toolParam = search.get('tool')?.trim().toLowerCase();
  const renderMode = search.get('render')?.trim().toLowerCase() === '3d' ? '3d' : '2d';

  if (
    (path === '/studio' || path === '/workshop' || path === '/creator') &&
    toolParam === 'factory'
  ) {
    return {
      pkg: null,
      mode: 'studio_preview',
      renderMode,
      spritesOpen: false,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: true,
      remoteSlug: null,
    };
  }

  if (
    (path === '/studio' || path === '/workshop' || path === '/creator') &&
    (toolParam === 'sprites' || spritesOpen) &&
    !search.has('factory')
  ) {
    return {
      pkg: null,
      mode: 'studio_preview',
      renderMode,
      spritesOpen: false,
      standaloneSpritesOpen: true,
      factoryRemixerOpen: false,
      remoteSlug: null,
    };
  }

  const querySlug = search.get('factory')?.trim().toLowerCase();
  if (querySlug) {
    const found = getFactoryPackageBySlug(querySlug);
    return {
      pkg: found ?? null,
      mode: 'studio_preview',
      renderMode,
      spritesOpen,
      standaloneSpritesOpen: false,
      factoryRemixerOpen: false,
      remoteSlug: found ? null : querySlug,
    };
  }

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
    if (typeof window === 'undefined') return;
    const slug = new URLSearchParams(window.location.search).get('game')?.trim().toLowerCase();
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
    const slug = initialFactory.remoteSlug;
    if (!slug) return;
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(slug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { package?: GamePackageV2 } | null) => {
        if (!cancelled && data?.package) {
          setPlayingFactoryPkg(data.package);
        }
      })
      .catch(() => {});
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
      {studio.playingFactoryPkg && (
        <StudioPackagePlayOverlay
          pkg={studio.playingFactoryPkg}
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
                window.location.href = '/arcade';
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
  const telemetryRef = useRef<CoPilotTelemetry>({ score: 0, status: 'PLAYING' });
  telemetryRef.current = {
    score: params.score,
    status:
      params.gameState === 'PLAYING'
        ? 'PLAYING'
        : params.gameState === 'PAUSED' || params.gameState === 'LEVEL_UP'
        ? 'PAUSED'
        : 'LOST',
  };
  const resetRef = useRef(params.onReset);
  resetRef.current = params.onReset;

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

  return useCoPilotSession(adapter, params.enabled);
}

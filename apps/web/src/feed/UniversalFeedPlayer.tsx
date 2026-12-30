import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ExternalLink,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { FeedGameCardDTO } from '@crickiq/shared';
import { resolveCatalogIconUri } from '../components/hub/hub-renderer';
import {
  isBrowserFullscreenAllowed,
  resolveAppHref,
  resolveIframeTargetOrigin,
} from '../services/native-routes';
import {
  buildFeedIframeUrl,
  FeedHostBridge,
  resolveIframeSandboxPolicy,
  shouldUseVideoClipPreview,
  type FeedSlotRole,
} from './feed-bridge';

const prefetchedRoutes = new Set<string>();

function prefetchRoute(route: string): void {
  if (typeof document === 'undefined' || !route) return;
  const resolved = resolveAppHref(route);
  if (!resolved || !resolved.startsWith('/') || resolved.startsWith('//')) return;
  if (prefetchedRoutes.has(resolved)) return;
  prefetchedRoutes.add(resolved);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = resolved;
  link.as = 'document';
  document.head.appendChild(link);
}

export interface UniversalFeedPlayerProps {
  game: FeedGameCardDTO;
  slotRole: FeedSlotRole;
  engaged: boolean;
  muted: boolean;
  hasUserInteracted?: boolean;
  hasNextGame?: boolean;
  onNextGame?: () => void;
  onToggleMute: () => void;
  onExitToFeed: () => void;
  onRunComplete?: (score: number, stage?: number) => void;
}

function FeedPosterStage({
  game,
  slotRole,
}: {
  game: FeedGameCardDTO;
  slotRole: FeedSlotRole;
}) {
  const iconUri = useMemo(() => resolveCatalogIconUri(game.iconKey), [game.iconKey]);
  const [g1, g2] = game.gradient;

  useEffect(() => {
    if (slotRole === 'adjacent') {
      prefetchRoute(game.route);
    }
  }, [slotRole, game.route]);

  const orientationLabel =
    game.orientationPolicy === 'landscape'
      ? 'Landscape'
      : game.orientationPolicy === 'portrait'
        ? 'Portrait'
        : 'Adaptive';

  return (
    <div
      data-luminous-stage="true"
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{
        background: `radial-gradient(circle at 50% 34%, ${g1}55 0%, ${g2}38 38%, #070B1E 78%)`,
      }}
    >
      {/* Subtle luminous radial rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[min(90vw,540px)] h-[min(90vw,540px)] rounded-full opacity-25 blur-3xl"
        style={{ background: `linear-gradient(135deg, ${g1}, ${g2})` }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[min(78vw,420px)] h-[min(78vw,420px)] rounded-full border border-white/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[min(56vw,290px)] h-[min(56vw,290px)] rounded-full border border-white/10"
      />

      {/* Official 3D Studio SVG Icon Stage Centerpiece */}
      <div className="relative z-10 -mt-20 sm:-mt-16 flex flex-col items-center gap-4 px-6">
        <div
          className="w-36 h-36 sm:w-44 sm:h-44 rounded-[36px] flex items-center justify-center gp-feed-poster-ring gp-feed-float"
          style={{ background: `linear-gradient(145deg, ${g1}, ${g2})` }}
        >
          <img
            src={iconUri}
            alt={game.name}
            className="w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-2xl select-none"
            draggable={false}
          />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase text-white/75 gp-feed-mono">
          {game.orientationPolicy === 'landscape' ? (
            <Monitor className="w-3.5 h-3.5" />
          ) : (
            <Smartphone className="w-3.5 h-3.5" />
          )}
          <span>{orientationLabel}</span>
          <span className="opacity-50">·</span>
          <span>{game.metaLabel || game.category}</span>
        </div>
      </div>
    </div>
  );
}

function FeedVideoPreviewStage({
  game,
  active,
  muted,
  hasUserInteracted,
  onVideoError,
}: {
  game: FeedGameCardDTO;
  active: boolean;
  muted: boolean;
  hasUserInteracted: boolean;
  onVideoError: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);

  useEffect(() => {
    setVideoReady(false);
    setAutoplayMutedFallback(false);
  }, [game.previewVideoUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !game.previewVideoUrl) return;

    // Preload pool: keep adjacent videos buffered & decoded at frame 0, paused & muted
    if (!active) {
      video.muted = true;
      video.pause();
      if (video.currentTime > 0.2) {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek error before metadata ready
        }
      }
      setAutoplayMutedFallback(false);
      return;
    }

    let cancelled = false;

    const tryPlay = async () => {
      video.volume = 1.0;
      video.muted = muted;
      try {
        await video.play();
        if (!cancelled) {
          setAutoplayMutedFallback(false);
        }
      } catch {
        // Browser blocked unmuted autoplay prior to user gesture — start muted & offer pill
        if (!muted && !cancelled) {
          video.muted = true;
          setAutoplayMutedFallback(true);
          try {
            await video.play();
          } catch {
            // Keep poster visible if video playback itself is blocked
          }
        }
      }
    };

    void tryPlay();

    const onVisibility = () => {
      if (document.hidden || !active) {
        video.pause();
      } else {
        void tryPlay();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      video.pause();
    };
  }, [game.previewVideoUrl, active, muted, hasUserInteracted]);

  const handleTapForMusic = (ev: React.MouseEvent<HTMLButtonElement>) => {
    ev.stopPropagation();
    const video = videoRef.current;
    if (!video) return;
    video.volume = 1.0;
    video.muted = false;
    setAutoplayMutedFallback(false);
    void video.play().catch(() => {});
  };

  return (
    <div
      data-luminous-stage="true"
      className="relative w-full h-full overflow-hidden flex items-center justify-center bg-[#070B1E]"
    >
      {!videoReady && (
        <div className="absolute inset-0 z-0">
          <FeedPosterStage game={game} slotRole={active ? 'active' : 'adjacent'} />
        </div>
      )}

      <video
        ref={videoRef}
        src={game.previewVideoUrl ?? undefined}
        loop
        playsInline
        muted={!active || muted}
        preload="auto"
        crossOrigin="anonymous"
        onLoadedData={() => setVideoReady(true)}
        onError={onVideoError}
        className={`relative z-10 w-full h-full object-contain pointer-events-none transition-opacity duration-200 ${
          videoReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {active && autoplayMutedFallback && !muted && (
        <button
          type="button"
          onClick={handleTapForMusic}
          aria-label="Enable game music"
          className="absolute top-16 right-4 z-30 inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-[#101733]/85 hover:bg-[#18224A] border border-[#08BCEB]/50 text-[#7CEEFF] text-xs font-bold backdrop-blur-md shadow-lg cursor-pointer active:scale-95 transition-transform"
        >
          <VolumeX className="w-3.5 h-3.5" />
          <span>Tap for music</span>
        </button>
      )}
    </div>
  );
}

export function UniversalFeedPlayer({
  game,
  slotRole,
  engaged,
  muted,
  hasUserInteracted = false,
  hasNextGame = false,
  onNextGame,
  onToggleMute,
  onExitToFeed,
  onRunComplete,
}: UniversalFeedPlayerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const bridgeRef = useRef<FeedHostBridge | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveScore, setLiveScore] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [runNonce, setRunNonce] = useState(0);
  const [runFinished, setRunFinished] = useState<{ score: number; stage?: number } | null>(null);
  const [dwellReady, setDwellReady] = useState(false);

  const isMobileCoarsePointer = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(pointer: coarse) and (max-width: 900px)').matches;
  }, []);

  useEffect(() => {
    setVideoFailed(false);
    setRunFinished(null);
  }, [game.id, game.previewVideoUrl]);

  useEffect(() => {
    if (!engaged) {
      setRunFinished(null);
    }
  }, [engaged]);

  const isLiveAttract = game.previewMode === 'live-attract';

  // 350ms swipe-dwell guard so fast swiping across live-attract games never cold-boots iframes
  useEffect(() => {
    if (slotRole !== 'active' || !isLiveAttract || engaged) {
      setDwellReady(false);
      return;
    }
    const timer = window.setTimeout(() => setDwellReady(true), 350);
    return () => window.clearTimeout(timer);
  }, [slotRole, isLiveAttract, engaged, game.id]);

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const engagedRef = useRef(engaged);
  engagedRef.current = engaged;
  const lastEngageSentAtRef = useRef(0);
  const hasUserInteractedRef = useRef(hasUserInteracted);
  hasUserInteractedRef.current = hasUserInteracted;
  const exitRef = useRef(onExitToFeed);
  exitRef.current = onExitToFeed;
  const runCompleteRef = useRef(onRunComplete);
  runCompleteRef.current = onRunComplete;

  const useVideoClip =
    (slotRole === 'active' || slotRole === 'adjacent') &&
    !engaged &&
    !videoFailed &&
    shouldUseVideoClipPreview(game, isMobileCoarsePointer);
  const iframeUrl = useMemo(
    () => buildFeedIframeUrl(game.route, { autoplay: true, attract: isLiveAttract }),
    [game.route, isLiveAttract]
  );
  const sandboxPolicy = useMemo(() => resolveIframeSandboxPolicy(game.source), [game.source]);
  const shouldMountIframe =
    slotRole === 'active' &&
    ((isLiveAttract && !useVideoClip && dwellReady) || engaged) &&
    Boolean(iframeUrl);

  const isPortraitViewport =
    typeof window !== 'undefined' ? window.innerWidth < window.innerHeight : true;
  const showRotateHint = game.orientationPolicy === 'landscape' && isPortraitViewport;

  useEffect(() => {
    if (!shouldMountIframe) return;

    setLoading(true);
    setLiveScore(null);

    const bridge = new FeedHostBridge({
      gameId: game.id,
      getTargetWindow: () => iframeRef.current?.contentWindow ?? null,
      targetOrigin: iframeUrl ? resolveIframeTargetOrigin(iframeUrl) : '*',
      onReady: () => {
        setLoading(false);
        const activeEngaged = engagedRef.current;
        bridge.setMuted(mutedRef.current || (!activeEngaged && !hasUserInteractedRef.current));
        bridge.setKidsSafe(false);
        bridge.setInsets({ topPx: activeEngaged ? 44 : 0, bottomPx: 0, adBottomPx: 0 });
        if (activeEngaged) {
          lastEngageSentAtRef.current = Date.now();
          bridge.engage();
        } else {
          bridge.disengage();
        }
      },
      onEngagedAck: (ackEngaged) => {
        if (!ackEngaged && engagedRef.current) {
          // Ignore stale disengage ack emitted while transitioning to engaged play
          if (Date.now() - lastEngageSentAtRef.current < 1800) {
            return;
          }
          exitRef.current();
        }
      },
      onScore: (score) => {
        setLiveScore(score);
      },
      onStageClear: (stage, _stars, score) => {
        if (typeof score === 'number') setLiveScore(score);
        runCompleteRef.current?.(score ?? 0, stage);
      },
      onGameOver: (score, stage) => {
        setLiveScore(score);
        if (engagedRef.current) {
          setRunFinished({ score, stage });
        }
        runCompleteRef.current?.(score, stage);
      },
    });

    bridge.attach();
    bridgeRef.current = bridge;

    const onVisibility = () => {
      if (document.hidden) {
        bridge.pause();
      } else {
        bridge.resume();
      }
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFsChange);

    // Failsafe clear of loading veil for legacy games that don't emit `ready`
    const fallbackTimer = window.setTimeout(() => setLoading(false), 3200);

    return () => {
      window.clearTimeout(fallbackTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFsChange);
      bridge.disengage();
      bridge.destroy();
      bridgeRef.current = null;
    };
  }, [game.id, shouldMountIframe]);

  useEffect(() => {
    const bridge = bridgeRef.current;
    if (!bridge) return;
    if (engaged) {
      lastEngageSentAtRef.current = Date.now();
      bridge.setMuted(muted);
      bridge.setInsets({ topPx: 44, bottomPx: 0, adBottomPx: 0 });
      bridge.engage();
    } else {
      bridge.setMuted(muted || !hasUserInteracted);
      bridge.setInsets({ topPx: 0, bottomPx: 0, adBottomPx: 0 });
      bridge.disengage();
    }
  }, [engaged, muted, hasUserInteracted]);

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      shellRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  // Distant slots stay completely unmounted (strict mobile RAM budget, AT-11)
  if (slotRole === 'unmounted') {
    const [, g2] = game.gradient;
    return (
      <div
        aria-hidden="true"
        className="w-full h-full"
        style={{ background: `linear-gradient(160deg, ${g2}33 0%, #070B1E 100%)` }}
      />
    );
  }

  // Active or adjacent browse slot with R2 gameplay+music clip (preloaded at frame 0 for instant swipe!)
  if (useVideoClip && game.previewVideoUrl) {
    return (
      <FeedVideoPreviewStage
        game={game}
        active={slotRole === 'active'}
        muted={muted}
        hasUserInteracted={hasUserInteracted}
        onVideoError={() => setVideoFailed(true)}
      />
    );
  }

  // Adjacent slots or static-poster browse slots show ONLY the 3D SVG poster (no iframe, AT-11)
  if (!shouldMountIframe || !iframeUrl) {
    return <FeedPosterStage game={game} slotRole={slotRole} />;
  }

  return (
    <div
      ref={shellRef}
      data-luminous-stage="true"
      className="relative w-full h-full flex flex-col bg-[#070B1E]"
    >
      {/* Slim 44px Host Player Bar — shown only when engaged so browsing stays full-bleed */}
      {engaged && (
        <header className="h-[44px] shrink-0 px-2.5 sm:px-3 flex items-center justify-between gap-2 bg-[#101733]/95 border-b border-[#28376B] backdrop-blur-md z-20">
          <button
            type="button"
            onClick={onExitToFeed}
            aria-label="Back to feed"
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-full bg-[#18224A] hover:bg-[#223066] border border-[#28376B] text-[#F8FAFF] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer active:scale-95 transition-transform"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Feed</span>
          </button>

          <div className="min-w-0 flex items-center justify-center gap-2">
            <span className="gp-feed-display text-xs sm:text-sm font-bold text-[#F8FAFF] truncate">
              {game.name}
            </span>
            {liveScore !== null && (
              <span className="gp-feed-mono px-2 py-0.5 rounded-full bg-[#08BCEB]/20 border border-[#08BCEB]/40 text-[#7CEEFF] text-[11px] font-bold shrink-0">
                {liveScore.toLocaleString()}
              </span>
            )}
            {showRotateHint && (
              <span className="hidden xs:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FFC21C]/15 text-[#FFC21C] text-[10px] font-bold shrink-0">
                Rotate for wide view
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute game' : 'Mute game'}
              className="w-8 h-8 rounded-full bg-[#18224A] hover:bg-[#223066] border border-[#28376B] text-[#F8FAFF] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            {isBrowserFullscreenAllowed() && (
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="hidden sm:flex w-8 h-8 rounded-full bg-[#18224A] hover:bg-[#223066] border border-[#28376B] text-[#F8FAFF] items-center justify-center cursor-pointer active:scale-95 transition-transform"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <a
              href={resolveAppHref(game.route)}
              title={`Open ${game.name} full page`}
              aria-label={`Open ${game.name} full page`}
              className="w-8 h-8 rounded-full bg-[#18224A] hover:bg-[#223066] border border-[#28376B] text-[#9FB0D9] hover:text-[#F8FAFF] flex items-center justify-center"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </header>
      )}

      {/* Sandboxed Live Game Runtime Container (same iframe stays mounted across browse ↔ engage!) */}
      <div className="relative flex-1 min-h-0 w-full bg-[#070B1E]">
        {loading && (
          <div className="absolute inset-0 z-0">
            <FeedPosterStage game={game} slotRole="active" />
          </div>
        )}

        <iframe
          key={`${game.id}-${runNonce}`}
          ref={iframeRef}
          src={iframeUrl}
          title={game.name}
          sandbox={sandboxPolicy}
          allow="fullscreen; autoplay; gamepad"
          onLoad={() => {
            window.setTimeout(() => setLoading(false), 260);
            const bridge = bridgeRef.current;
            if (bridge) {
              const activeEngaged = engagedRef.current;
              bridge.setMuted(mutedRef.current || (!activeEngaged && !hasUserInteractedRef.current));
              bridge.setKidsSafe(false);
              bridge.setInsets({ topPx: activeEngaged ? 44 : 0, bottomPx: 0, adBottomPx: 0 });
              if (activeEngaged) {
                bridge.engage();
              } else {
                bridge.disengage();
              }
            }
          }}
          className={`relative z-10 w-full h-full border-0 block bg-[#070B1E] transition-opacity duration-300 ${
            engaged ? 'pointer-events-auto' : 'pointer-events-none'
          } ${loading ? 'opacity-0' : 'opacity-100'}`}
        />

        {/* Post-run quick overlay (Replay / Next Game) inside engaged mode */}
        {engaged && runFinished && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-30 flex items-center justify-between sm:justify-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#101733]/92 border border-[#08BCEB]/45 backdrop-blur-xl shadow-2xl text-[#F8FAFF]"
          >
            <div className="flex flex-col min-w-0 pr-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9FB0D9]">
                Run Complete
              </span>
              <span className="gp-feed-mono text-sm font-extrabold text-[#7CEEFF]">
                {runFinished.score.toLocaleString()} pts
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setRunFinished(null);
                setLiveScore(null);
                setRunNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#18224A] hover:bg-[#223066] border border-[#28376B] text-xs font-extrabold text-[#F8FAFF] cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Replay
            </button>

            {hasNextGame && onNextGame && (
              <button
                type="button"
                onClick={() => {
                  setRunFinished(null);
                  onNextGame();
                }}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl bg-[#08BCEB] hover:bg-[#2BE4FF] text-[#070B1E] text-xs font-extrabold cursor-pointer whitespace-nowrap"
              >
                Next Game
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              aria-label="Dismiss run summary"
              onClick={() => setRunFinished(null)}
              className="w-7 h-7 rounded-full hover:bg-white/10 text-[#9FB0D9] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

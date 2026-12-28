import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  Flame,
  Heart,
  KeyRound,
  Pause,
  Pencil,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { buildShortGameShareUrl } from '../game/arcadeLibraryClient';
import { soundEngine } from '../game/audio';
import {
  isFeedAttractMode,
  isFeedEmbedMode,
  mountFeedEmbedBridge,
  type FeedEmbedBridgeHandle,
} from '../../services/feed-embed';
import { useCoPilotAuthorized } from '../game/coPilotAccess';
import { createGameSpecCoPilotAdapter } from '../game/coPilotTester';
import {
  encodeGameSpecForUrl,
  type GameSpecV1,
  MECHANIC_META,
} from '../game/gameSpec';
import {
  type GameSpecHudSnapshot,
  GameSpecRuntime,
} from '../game/gameSpecEngine';
import {
  CoPilotCursorOverlay,
  CoPilotTesterBar,
  useCoPilotSession,
} from './CoPilotTesterBar';

interface GameSpecPlayOverlayProps {
  spec: GameSpecV1;
  shareSlug?: string | null;
  onClose: () => void;
  onEditInBuilder: (spec: GameSpecV1) => void;
}

export function GameSpecPlayOverlay({
  spec,
  shareSlug,
  onClose,
  onEditInBuilder,
}: GameSpecPlayOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<GameSpecRuntime | null>(null);
  const feedBridgeRef = useRef<FeedEmbedBridgeHandle | null>(null);
  const [copied, setCopied] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [feedEngaged, setFeedEngaged] = useState<boolean>(() => !isFeedEmbedMode());
  const canUseCoPilot = useCoPilotAuthorized();
  const [coPilotOpen, setCoPilotOpen] = useState(false);
  const isFeed = isFeedEmbedMode();
  const feedAttractActive = isFeedAttractMode() && !feedEngaged;

  useEffect(() => {
    if (!isFeed) return;
    soundEngine.setMuted(true);
    setMuted(true);
    const bridge = mountFeedEmbedBridge({
      gameId: shareSlug || spec.id,
      capabilities: ['engage', 'mute', 'pause', 'insets'],
      onMuteChange: (nextMuted) => {
        soundEngine.setMuted(nextMuted);
        setMuted(nextMuted);
      },
      onEngagedChange: (engaged) => {
        setFeedEngaged(engaged);
        if (engaged) {
          runtimeRef.current?.reset();
        } else {
          soundEngine.setMuted(true);
          setMuted(true);
        }
      },
    });
    feedBridgeRef.current = bridge;
    return () => {
      bridge?.destroy();
      feedBridgeRef.current = null;
    };
  }, [isFeed, shareSlug, spec.id]);

  const coPilotAdapter = useMemo(
    () => createGameSpecCoPilotAdapter(() => runtimeRef.current, spec.title),
    [spec.id, spec.title]
  );
  const coPilotSession = useCoPilotSession(
    coPilotAdapter,
    (coPilotOpen && canUseCoPilot) || feedAttractActive,
    { feedAttractMode: feedAttractActive }
  );

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const [hud, setHud] = useState<GameSpecHudSnapshot>({
    score: 0,
    lives: spec.player.lives,
    maxLives: spec.player.lives,
    streak: 0,
    wave: 1,
    progressRatio: 0,
    timeRemainingSec: spec.scoring.timeLimitSec > 0 ? spec.scoring.timeLimitSec : null,
    status: 'PLAYING',
    hasInteracted: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const runtime = new GameSpecRuntime(canvas, spec, (snapshot) => {
      setHud(snapshot);
    });
    runtimeRef.current = runtime;
    runtime.startLoop();

    let resizeRaf: number | null = null;
    const scheduleResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null;
        runtime.resize();
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        runtime.togglePause();
        return;
      }
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      runtime.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => runtime.handleKeyUp(e.code);

    window.addEventListener('resize', scheduleResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let observer: ResizeObserver | null = null;
    const target = canvas.parentElement ?? canvas;
    if (typeof ResizeObserver !== 'undefined' && target) {
      observer = new ResizeObserver(() => scheduleResize());
      observer.observe(target);
    }
    scheduleResize();

    return () => {
      if (resizeRaf !== null) window.cancelAnimationFrame(resizeRaf);
      observer?.disconnect();
      window.removeEventListener('resize', scheduleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      runtime.stopLoop();
      runtimeRef.current = null;
    };
  }, [spec]);

  const handleCopyShare = async () => {
    try {
      const url = shareSlug
        ? buildShortGameShareUrl(shareSlug)
        : `${window.location.origin}${window.location.pathname}?game_spec=${encodeGameSpecForUrl(spec)}`;
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const isEnded = hud.status === 'WON' || hud.status === 'LOST';
  const showProgressBar =
    spec.scoring.winScore > 0 ||
    spec.mechanic === 'road_racer' ||
    spec.mechanic === 'tile_maze' ||
    spec.mechanic === 'platformer';

  return (
    <div className="fixed inset-0 z-40 h-[100dvh] w-full flex flex-col overflow-hidden bg-[#060914] select-none">
      {/* Phase 1 Standardized Visual HUD Header */}
      {(!isFeed || feedEngaged) && (
      <header
        className="relative shrink-0 z-30 w-full bg-[#080D1C]/95 border-b border-white/[0.08] px-2 sm:px-4 pb-1.5"
        style={{ paddingTop: 'max(0.375rem, env(safe-area-inset-top))' }}
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 min-h-[44px]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (isFeed && feedBridgeRef.current) {
                  feedBridgeRef.current.requestExitToFeed();
                  return;
                }
                onClose();
              }}
              aria-label="Back to arcade hub"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-mono-tabular text-lg sm:text-2xl font-extrabold text-white leading-none">
                {hud.score.toLocaleString()}
              </span>
              <span className="text-[11px] text-slate-400 truncate max-w-[130px] sm:max-w-[200px]">
                {spec.title}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 text-xs sm:text-sm font-mono-tabular">
            {hud.speedKmh !== undefined ? (
              <div className="flex items-center gap-1 text-amber-300 font-bold whitespace-nowrap">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>{hud.speedKmh} km/h</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-slate-200 font-semibold whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  {spec.mechanic === 'tile_maze' || spec.mechanic === 'platformer'
                    ? `S${hud.wave}/3`
                    : `W${hud.wave}`}
                </span>
              </div>
            )}

            {hud.needsKey && (
              <KeyRound
                className={`w-4 h-4 shrink-0 ${
                  hud.hasKey ? 'text-emerald-400' : 'text-amber-400 opacity-60'
                }`}
              />
            )}

            {hud.streak > 1 && (
              <div className="flex items-center gap-0.5 text-amber-400 font-bold whitespace-nowrap">
                <Flame className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>×{hud.streak}</span>
              </div>
            )}

            {hud.activeBuffs && hud.activeBuffs.length > 0 && (
              <div className="hidden sm:flex items-center gap-2 whitespace-nowrap">
                {hud.activeBuffs.map((buff) => (
                  <span
                    key={buff.id}
                    className="font-bold text-xs tracking-tight"
                    style={{ color: buff.color }}
                  >
                    {buff.shortTag}
                    {buff.remainingSec > 0 ? ` ${buff.remainingSec.toFixed(1)}s` : ''}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-0.5 text-rose-400 shrink-0">
              {Array.from({ length: hud.maxLives }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    idx < hud.lives ? 'fill-current text-rose-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {canUseCoPilot && (
            <button
              type="button"
              onClick={() => setCoPilotOpen((v) => !v)}
              aria-label={coPilotOpen ? 'Close Co-Pilot playtester' : 'Open Co-Pilot playtester'}
              title="Co-Pilot Auto-Playtester"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl cursor-pointer transition-colors ${
                coPilotOpen
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                  : 'text-slate-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Bot className="w-5 h-5" />
            </button>
            )}
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              {muted ? <VolumeX className="w-5 h-5 text-slate-500" /> : <Volume2 className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => runtimeRef.current?.togglePause()}
              aria-label={hud.status === 'PAUSED' ? 'Resume' : 'Pause'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              {hud.status === 'PAUSED' ? (
                <Play className="w-5 h-5" />
              ) : (
                <Pause className="w-5 h-5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => runtimeRef.current?.reset()}
              aria-label="Restart game"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showProgressBar && (
          <div className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-white/[0.06] overflow-hidden">
            <div
              className="h-full w-full origin-left bg-cyan-400 transition-transform duration-150"
              style={{ transform: `scaleX(${Math.max(0.02, hud.progressRatio)})` }}
            />
          </div>
        )}
      </header>
      )}

      {canUseCoPilot && coPilotOpen && (!isFeed || feedEngaged) && (
        <CoPilotTesterBar
          session={coPilotSession}
          gameTitle={spec.title}
          onClose={() => setCoPilotOpen(false)}
        />
      )}

      {/* Unobstructed Flex Playfield */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            coPilotSession.notifyHumanInput();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            runtimeRef.current?.handlePointerDown(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => runtimeRef.current?.handlePointerMove(e.clientX, e.clientY)}
          onPointerUp={(e) => runtimeRef.current?.handlePointerUp(e.clientX, e.clientY)}
          onPointerCancel={(e) => runtimeRef.current?.handlePointerUp(e.clientX, e.clientY)}
          className="block w-full h-full touch-canvas cursor-pointer"
          aria-label={`${spec.title} playfield`}
        />

        {canUseCoPilot && coPilotOpen && <CoPilotCursorOverlay session={coPilotSession} />}

        {hud.status === 'PLAYING' && !hud.hasInteracted && (!isFeed || feedEngaged) && (
          <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
            <div className="inline-flex items-center gap-2 rounded-2xl bg-slate-950/75 border border-white/10 backdrop-blur-sm px-3.5 py-2 shadow-lg">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              <span className="font-display text-xs sm:text-sm font-bold text-slate-100 whitespace-nowrap">
                {spec.controls.gestureLabel || MECHANIC_META[spec.mechanic].defaultGesture}
              </span>
            </div>
          </div>
        )}

        {/* Pause / Game Over Overlay */}
        {(hud.status === 'PAUSED' || isEnded) && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center p-5 bg-slate-950/75 backdrop-blur-sm"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="w-full max-w-xs bg-[#0D1426] border border-white/10 rounded-3xl p-6 text-center shadow-2xl">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-400">
                {hud.status === 'WON' && <Trophy className="w-4 h-4 text-amber-400" />}
                <span>
                  {hud.status === 'WON'
                    ? 'Victory!'
                    : hud.status === 'LOST'
                    ? 'Run Ended'
                    : 'Paused'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{spec.title}</span>
              </div>

              <div className="mt-1 font-display text-4xl font-extrabold text-white font-mono-tabular">
                {hud.score.toLocaleString()}
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                {hud.status === 'PAUSED' ? (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.togglePause()}
                    className="min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => runtimeRef.current?.reset()}
                    className="min-h-[48px] px-4 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onEditInBuilder(spec)}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Remix</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyShare()}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5 text-amber-300" />
                        <span>Share</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                >
                  Back to Hub
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Dedicated Safe-Area Mobile Control Footer for Road Racer / Platformer / Maze */}
      {(spec.mechanic === 'road_racer' ||
        spec.mechanic === 'platformer' ||
        spec.mechanic === 'tile_maze') && (
        <div
          className="shrink-0 bg-[#080D1C]/95 border-t border-white/[0.08] px-3 pt-2"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
        >
          <div className="max-w-md mx-auto">
            {spec.mechanic === 'road_racer' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualMoveX(-1)}
                  onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                  onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                  className="min-h-[48px] px-5 rounded-xl bg-slate-800 active:bg-slate-700 text-white cursor-pointer"
                  aria-label="Steer Left"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualAction(true)}
                  onPointerUp={() => runtimeRef.current?.setVirtualAction(false)}
                  onPointerLeave={() => runtimeRef.current?.setVirtualAction(false)}
                  className="flex-1 min-h-[48px] px-3 rounded-xl bg-cyan-500/20 active:bg-cyan-400/35 border border-cyan-400/40 text-cyan-200 font-display font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Flame className="w-4 h-4 text-cyan-300" />
                  <span>NITRO</span>
                  <span className="w-16 h-2 rounded-full bg-slate-900 overflow-hidden">
                    <span
                      className="block h-full bg-cyan-400"
                      style={{ width: `${Math.round((hud.nitroRatio ?? 1) * 100)}%` }}
                    />
                  </span>
                </button>
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualMoveX(1)}
                  onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                  onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                  className="min-h-[48px] px-5 rounded-xl bg-slate-800 active:bg-slate-700 text-white cursor-pointer"
                  aria-label="Steer Right"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}

            {spec.mechanic === 'platformer' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualMoveX(-1)}
                  onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                  onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                  className="min-h-[48px] px-6 rounded-xl bg-slate-800 active:bg-slate-700 text-white cursor-pointer"
                  aria-label="Move Left"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualMoveX(1)}
                  onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                  onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                  className="min-h-[48px] px-6 rounded-xl bg-slate-800 active:bg-slate-700 text-white cursor-pointer"
                  aria-label="Move Right"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => runtimeRef.current?.setVirtualAction(true)}
                  onPointerUp={() => runtimeRef.current?.setVirtualAction(false)}
                  className="flex-1 min-h-[48px] px-4 rounded-xl bg-emerald-500/20 active:bg-emerald-400/35 border border-emerald-400/40 text-emerald-200 font-display font-bold text-sm cursor-pointer"
                >
                  JUMP
                </button>
              </div>
            )}

            {spec.mechanic === 'tile_maze' && (
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.triggerMazeDirection(-1, 0)}
                  className="min-h-[46px] rounded-xl bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Move Left"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.triggerMazeDirection(0, -1)}
                  className="min-h-[46px] rounded-xl bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Move Up"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.triggerMazeDirection(0, 1)}
                  className="min-h-[46px] rounded-xl bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Move Down"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => runtimeRef.current?.triggerMazeDirection(1, 0)}
                  className="min-h-[46px] rounded-xl bg-slate-800 active:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Move Right"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

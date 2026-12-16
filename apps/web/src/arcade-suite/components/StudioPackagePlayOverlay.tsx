import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bot,
  Box,
  CheckCircle2,
  Eye,
  Lightbulb,
  Play,
  RotateCcw,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FIXED_DT,
  certifyGamePackage,
  computeSideScrollerBotInput,
  createStudioSimulation,
  getGridBoardRect,
  type GamePackageV2,
  type StudioGridCommand,
  type StudioSimulation,
  type StudioSimulationSnapshot,
} from '@crickiq/game-engine';
import { reportGameScore } from '../../services/score-reporter';
import { StudioPackageAudio } from '../game/studioPackageAudio';
import { StudioPackageRenderer } from '../game/studioPackageRenderer';
import { StudioSpriteViewerModal } from './StudioSpriteViewerModal';

const StudioPackage3DCanvas = lazy(() =>
  import('./StudioPackage3DCanvas').then((m) => ({ default: m.StudioPackage3DCanvas }))
);

export interface StudioPackagePlayOverlayProps {
  pkg: GamePackageV2;
  mode?: 'player' | 'studio_preview';
  initialRenderMode?: '2d' | '3d';
  initialSpritesOpen?: boolean;
  onClose: () => void;
}

export function StudioPackagePlayOverlay({
  pkg,
  mode = 'player',
  initialRenderMode = '2d',
  initialSpritesOpen = false,
  onClose,
}: StudioPackagePlayOverlayProps) {
  const isStudioPreview = mode === 'studio_preview';
  const isGridPuzzle = useMemo(
    () => pkg.spec.capabilities.some((c) => c.capabilityId === 'world.grid_path_board'),
    [pkg]
  );
  const isSideScroller = useMemo(
    () => pkg.spec.capabilities.some((c) => c.capabilityId === 'world.side_scroll_tilemap'),
    [pkg]
  );
  const allowDash = useMemo(() => {
    const cap = pkg.spec.capabilities.find((c) => c.capabilityId === 'controls.platformer_moveset');
    return Boolean(cap?.params?.allowDash);
  }, [pkg]);
  const [renderMode, setRenderMode] = useState<'2d' | '3d'>(initialRenderMode);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [stage, setStage] = useState(1);
  const [botEnabled, setBotEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [spriteViewerOpen, setSpriteViewerOpen] = useState(
    isStudioPreview && initialSpritesOpen
  );
  const [heroSpriteUrl, setHeroSpriteUrl] = useState(
    pkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png'
  );
  const enemySpriteUrl =
    pkg.spec.assets.spriteSheetUrls.enemy || '/assets/sprites/slime-patroller.svg';
  const collectibleSpriteUrl =
    pkg.spec.assets.spriteSheetUrls.collectible || '/assets/sprites/star-gem.svg';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<StudioSimulation | null>(null);
  const rendererRef = useRef<StudioPackageRenderer | null>(null);
  const renderModeRef = useRef<'2d' | '3d'>(renderMode);
  renderModeRef.current = renderMode;
  const audioRef = useRef<StudioPackageAudio | null>(null);
  const jumpQueuedRef = useRef(false);
  const fastDropQueuedRef = useRef(false);
  const dashQueuedRef = useRef(false);
  const leftHeldRef = useRef(false);
  const rightHeldRef = useRef(false);
  const nudgeRef = useRef(0);
  const gridDragActiveRef = useRef(false);
  const lastGridDragCellRef = useRef(-1);
  const reportedRunRef = useRef(false);
  const seenEventTickRef = useRef(-1);

  const certReport = useMemo(() => certifyGamePackage(pkg), [pkg]);
  const [hud, setHud] = useState<StudioSimulationSnapshot | null>(null);

  const initSimulation = useCallback(
    (nextStage: number) => {
      const sim = createStudioSimulation(pkg, {
        stage: nextStage,
        seed: `${pkg.slug}:stage-${nextStage}:${Date.now()}`,
      });
      simRef.current = sim;
      seenEventTickRef.current = -1;
      reportedRunRef.current = false;
      setHud(sim.getSnapshot());
    },
    [pkg]
  );

  useEffect(() => {
    const renderer = new StudioPackageRenderer(heroSpriteUrl, enemySpriteUrl, collectibleSpriteUrl);
    rendererRef.current = renderer;
    const audio = new StudioPackageAudio();
    audioRef.current = audio;
    initSimulation(1);

    return () => {
      renderer.dispose();
      audio.dispose();
    };
  }, [initSimulation]);

  useEffect(() => {
    rendererRef.current?.setSpriteUrl(heroSpriteUrl);
  }, [heroSpriteUrl]);

  useEffect(() => {
    audioRef.current?.setMuted(muted);
  }, [muted]);

  const startPlay = useCallback(
    (nextStage = stage) => {
      audioRef.current?.unlock();
      audioRef.current?.startMusic();
      initSimulation(nextStage);
      setPhase('playing');
    },
    [initSimulation, stage]
  );

  const handleSnapshotOutcomes = useCallback(
    (snap: StudioSimulationSnapshot) => {
      const progressRatio = Math.min(1, snap.barsCleared / Math.max(1, snap.summitTargetBars));
      audioRef.current?.setIntensity(snap.feverActive ? 1 : progressRatio);
      for (const ev of snap.recentEvents) {
        if (ev.tick > seenEventTickRef.current) {
          audioRef.current?.playEvent(ev.type, snap.combo);
        }
      }
      if (snap.recentEvents.length > 0) {
        seenEventTickRef.current =
          snap.recentEvents[snap.recentEvents.length - 1]?.tick ?? seenEventTickRef.current;
      }

      if (snap.status === 'WON' || snap.status === 'LOST') {
        audioRef.current?.stopMusic();
        setPhase(snap.status === 'WON' ? 'won' : 'lost');
        setHud(snap);
        if (!reportedRunRef.current && snap.score > 0) {
          reportedRunRef.current = true;
          void reportGameScore({
            gameId: pkg.slug,
            rawScore: snap.score,
            won: snap.status === 'WON',
            mode: isGridPuzzle ? 'puzzle' : 'arcade',
            durationSeconds: Math.max(1, Math.round(snap.elapsedSec)),
          }).catch(() => {});
        }
      }
    },
    [isGridPuzzle, pkg.slug]
  );

  const dispatchGridCommand = useCallback(
    (cmd: StudioGridCommand) => {
      const sim = simRef.current;
      if (!sim || phase !== 'playing') return;
      audioRef.current?.unlock();
      const nextSnap = sim.step({ gridCommand: cmd });
      handleSnapshotOutcomes(nextSnap);
      setHud(nextSnap);
    },
    [handleSnapshotOutcomes, phase]
  );

  const handleGridCellInteract = useCallback(
    (cell: number, isDrag: boolean) => {
      if (phase === 'ready' && !isDrag) {
        startPlay(stage);
        return;
      }
      const snap = simRef.current?.getSnapshot();
      const gp = snap?.gridPuzzle;
      if (!gp || phase !== 'playing') return;
      const head = gp.path[gp.path.length - 1];
      if (cell === head) return;
      const idx = gp.path.indexOf(cell);
      if (idx >= 0) {
        if (!isDrag || idx === gp.path.length - 2) {
          dispatchGridCommand({ type: 'CUT', cell });
        }
        return;
      }
      dispatchGridCommand({ type: 'STEP', cell });
    },
    [dispatchGridCommand, phase, stage, startPlay]
  );

  // Main fixed-timestep simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const sim = simRef.current;
      const renderer = rendererRef.current;
      const canvas = canvasRef.current;
      if (sim) {
        if (phase === 'playing' && !spriteViewerOpen) {
          accumulator += dt;
          let steps = 0;
          while (accumulator >= FIXED_DT && steps < 4) {
            accumulator -= FIXED_DT;
            steps += 1;

            let jumpPressed = jumpQueuedRef.current;
            let fastDropPressed = fastDropQueuedRef.current;
            let dashPressed = dashQueuedRef.current;
            jumpQueuedRef.current = false;
            fastDropQueuedRef.current = false;
            dashQueuedRef.current = false;
            let stepNudge = leftHeldRef.current !== rightHeldRef.current
              ? (rightHeldRef.current ? 1 : -1)
              : nudgeRef.current;

            let gridCmd: StudioGridCommand | undefined;
            const currentSnap = sim.getSnapshot();
            if (isStudioPreview && botEnabled && currentSnap.status === 'PLAYING') {
              if (currentSnap.worldMode === 'grid_puzzle') {
                if (currentSnap.tick % 6 === 0) {
                  gridCmd = sim.getCoPilotGridCommand();
                }
              } else if (currentSnap.worldMode === 'side_scroll') {
                const botIn = computeSideScrollerBotInput(currentSnap, 'skilled');
                jumpPressed = Boolean(botIn.jumpPressed);
                stepNudge = botIn.nudgeX ?? 0;
              } else {
                const nextBar = currentSnap.bars.find((b) => !b.landed);
                if (currentSnap.hero.state === 'claw_hang') {
                  jumpPressed = true;
                } else if (nextBar && currentSnap.hero.onBarId !== null) {
                  const leadEdge = nextBar.vx >= 0 ? nextBar.x + nextBar.width : nextBar.x;
                  const edgeDist =
                    nextBar.vx >= 0
                      ? currentSnap.hero.x - currentSnap.hero.width * 0.45 - leadEdge
                      : leadEdge - (currentSnap.hero.x + currentSnap.hero.width * 0.45);
                  if (edgeDist >= 4 && edgeDist <= 38) {
                    jumpPressed = true;
                  }
                } else if (
                  nextBar &&
                  currentSnap.hero.onBarId === null &&
                  currentSnap.hero.vy > 0 &&
                  currentSnap.hero.y + currentSnap.hero.height / 2 < nextBar.y - 4 &&
                  currentSnap.hero.x >= nextBar.x + 12 &&
                  currentSnap.hero.x <= nextBar.x + nextBar.width - 12
                ) {
                  fastDropPressed = true;
                }
              }
            }

            const snap = sim.step({
              jumpPressed,
              fastDropPressed,
              dashPressed,
              nudgeX: stepNudge,
              ...(gridCmd ? { gridCommand: gridCmd } : {}),
            });

            handleSnapshotOutcomes(snap);
            if (snap.status === 'WON' || snap.status === 'LOST') {
              break;
            }
          }
          setHud(sim.getSnapshot());
        }

        if (renderModeRef.current === '2d' && renderer && canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderer.render(ctx, sim.getSnapshot(), canvas.width, canvas.height);
          }
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, botEnabled, isStudioPreview, pkg.slug, spriteViewerOpen, handleSnapshotOutcomes]);

  const handleTapStage = useCallback(() => {
    if (isGridPuzzle) {
      if (phase === 'ready') startPlay(stage);
      return;
    }
    if (phase === 'ready') {
      startPlay(stage);
      return;
    }
    if (phase !== 'playing') return;
    audioRef.current?.unlock();
    const snap = simRef.current?.getSnapshot();
    if (snap && snap.hero.onBarId === null && snap.hero.state === 'fall') {
      fastDropQueuedRef.current = true;
    } else {
      jumpQueuedRef.current = true;
    }
  }, [isGridPuzzle, phase, stage, startPlay]);

  const handle2dCanvasPointer = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>, isDrag: boolean) => {
      if (!isGridPuzzle) {
        if (!isDrag) handleTapStage();
        return;
      }
      if (!isDrag) gridDragActiveRef.current = true;
      else if (!gridDragActiveRef.current) return;

      const canvas = canvasRef.current;
      const snap = simRef.current?.getSnapshot();
      const gp = snap?.gridPuzzle;
      if (!canvas || !gp) {
        if (!isDrag && phase === 'ready') startPlay(stage);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
      const board = getGridBoardRect(canvas.width, canvas.height, gp.rows, gp.cols);
      const col = Math.floor((lx - board.boardX) / board.cellSize);
      const row = Math.floor((ly - board.boardY) / board.cellSize);
      if (col < 0 || col >= gp.cols || row < 0 || row >= gp.rows) return;
      const cell = row * gp.cols + col;
      if (isDrag && cell === lastGridDragCellRef.current) return;
      lastGridDragCellRef.current = cell;
      handleGridCellInteract(cell, isDrag);
    },
    [handleGridCellInteract, handleTapStage, isGridPuzzle, phase, stage, startPlay]
  );

  useEffect(() => {
    const endDrag = () => {
      gridDragActiveRef.current = false;
      lastGridDragCellRef.current = -1;
    };
    window.addEventListener('pointerup', endDrag);
    return () => window.removeEventListener('pointerup', endDrag);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (spriteViewerOpen) return;
      if (isGridPuzzle) {
        if (phase === 'ready' && (e.code === 'Space' || e.code === 'Enter')) {
          e.preventDefault();
          startPlay(stage);
          return;
        }
        const gp = simRef.current?.getSnapshot().gridPuzzle;
        if (!gp || phase !== 'playing') return;
        const head = gp.path[gp.path.length - 1] ?? 0;
        const r = Math.floor(head / gp.cols);
        const c = head % gp.cols;
        let target = -1;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') target = r > 0 ? head - gp.cols : -1;
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') target = r + 1 < gp.rows ? head + gp.cols : -1;
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA') target = c > 0 ? head - 1 : -1;
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') target = c + 1 < gp.cols ? head + 1 : -1;
        else if (e.code === 'KeyZ' || e.code === 'Backspace') {
          e.preventDefault();
          dispatchGridCommand({ type: 'UNDO' });
          return;
        } else if (e.code === 'KeyH') {
          e.preventDefault();
          dispatchGridCommand({ type: 'HINT' });
          return;
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          dispatchGridCommand({ type: 'RESET' });
          return;
        }
        if (target >= 0) {
          e.preventDefault();
          handleGridCellInteract(target, false);
        }
        return;
      }
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (phase === 'ready') startPlay(stage);
        else jumpQueuedRef.current = true;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        fastDropQueuedRef.current = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyX') {
        e.preventDefault();
        dashQueuedRef.current = true;
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        leftHeldRef.current = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        rightHeldRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        leftHeldRef.current = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        rightHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dispatchGridCommand, handleGridCellInteract, isGridPuzzle, phase, stage, startPlay, spriteViewerOpen]);

  return (
    <div className="fixed inset-0 z-50 bg-[#070B16] text-white flex flex-col items-center justify-between overflow-hidden">
      {/* Compact Header HUD */}
      <header
        className={`w-full ${isSideScroller ? 'max-w-[780px]' : 'max-w-[460px]'} px-3 py-2.5 flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1224]/90 backdrop-blur-md z-10`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              audioRef.current?.stopMusic();
              onClose();
            }}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
            aria-label="Exit game"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="font-display font-extrabold text-sm whitespace-nowrap">
              {pkg.spec.title}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-cyan-300 font-semibold whitespace-nowrap">
              <span>
                {isGridPuzzle
                  ? `Stage ${stage} • Cells ${hud?.gridPuzzle?.path.length ?? 1}/${(hud?.gridPuzzle?.rows ?? 6) * (hud?.gridPuzzle?.cols ?? 6)} • Node ${Math.min(hud?.gridPuzzle?.nextCheckpoint ?? 1, hud?.gridPuzzle?.totalCheckpoints ?? 1)}/${hud?.gridPuzzle?.totalCheckpoints ?? 1}`
                  : isSideScroller
                    ? `Stage ${stage} • Lives ${hud?.lives ?? 3} • Gems ${hud?.collectiblesCollected ?? 0}/${hud?.collectiblesTotal ?? 0}`
                    : `Stage ${stage} • Floor ${hud?.barsCleared ?? 0}/${hud?.summitTargetBars ?? 12}`}
              </span>
              {isStudioPreview && (
                <span
                  className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold"
                  title="Automated Studio Certification"
                >
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  {certReport.score}%
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="px-2.5 py-1 rounded-xl bg-white/10 text-right">
            <div className="text-xs font-extrabold leading-tight">{hud?.score ?? 0}</div>
            <div className="text-[10px] text-amber-300 font-bold leading-tight">
              {hud && hud.combo > 0 ? `×${hud.combo} STREAK` : 'READY'}
            </div>
          </div>
          {isStudioPreview && (
            <>
              <button
                type="button"
                onClick={() => setSpriteViewerOpen(true)}
                className="px-2.5 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/35 text-cyan-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                Sprites
              </button>
              <button
                type="button"
                onClick={() => setBotEnabled((b) => !b)}
                className={`p-1.5 rounded-xl border text-xs cursor-pointer ${
                  botEnabled
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/10 text-slate-200 border-white/10'
                }`}
                title="Toggle CoPilot Bot Playtester"
              >
                <Bot className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setRenderMode((r) => (r === '2d' ? '3d' : '2d'))}
            className={`px-2 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer ${
              renderMode === '3d'
                ? 'bg-indigo-500/80 text-white border-indigo-400'
                : 'bg-white/10 text-slate-200 border-white/10'
            }`}
            title="Switch between 2D Luminous and 3D WebGL stage"
          >
            <Box className="w-3.5 h-3.5" />
            {renderMode.toUpperCase()}
          </button>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/15 cursor-pointer"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main
        className={`relative flex-1 w-full ${
          isSideScroller ? 'max-w-[780px]' : 'max-w-[460px]'
        } flex items-center justify-center overflow-hidden px-2 py-2`}
      >
        <div
          className={`relative w-full ${
            isSideScroller
              ? 'max-h-[460px] aspect-[720/420]'
              : isGridPuzzle
                ? 'max-h-[580px] aspect-[420/520]'
                : 'h-full max-h-[760px] aspect-[390/720]'
          } rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-[#081022]`}
        >
          {renderMode === '3d' ? (
            <Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-xs text-cyan-200">
                  Loading 3D Stage...
                </div>
              }
            >
              <StudioPackage3DCanvas
                snapshot={hud}
                getSnapshot={() => simRef.current?.getSnapshot() ?? null}
                spriteUrl={heroSpriteUrl}
                onTap={handleTapStage}
                onGridCellInteract={isGridPuzzle ? handleGridCellInteract : undefined}
              />
            </Suspense>
          ) : (
            <canvas
              ref={canvasRef}
              width={hud?.viewportWidth ?? (isSideScroller ? 720 : isGridPuzzle ? 420 : 390)}
              height={hud?.viewportHeight ?? (isSideScroller ? 420 : isGridPuzzle ? 520 : 720)}
              onPointerDown={(e) => handle2dCanvasPointer(e, false)}
              onPointerMove={(e) => handle2dCanvasPointer(e, true)}
              className="w-full h-full block touch-none cursor-pointer"
            />
          )}
          {isGridPuzzle && phase === 'playing' && hud?.gridPuzzle?.stuckMessage && (
            <div className="pointer-events-none absolute bottom-2 left-2 right-2 rounded-xl bg-rose-950/90 border border-rose-400/40 px-3 py-1.5 text-[11px] font-semibold text-rose-100 text-center">
              {hud.gridPuzzle.stuckMessage}
            </div>
          )}

          {/* Scrollable Responsive Ready / End Popups (never clips on short mobile screens) */}
          {phase === 'ready' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="w-full max-w-xs rounded-3xl bg-[#0F1933]/95 border border-cyan-400/30 p-5 text-center shadow-2xl max-h-[85dvh] overflow-y-auto">
                {isStudioPreview && (
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                    Studio Preview Mode
                  </div>
                )}
                <h1 className="font-display text-2xl font-extrabold mb-2">{pkg.spec.title}</h1>
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  {isGridPuzzle
                    ? 'Trace one continuous path through every grid tile while linking numbered nodes (1 → 2 → 3…) without crossing barriers!'
                    : isSideScroller
                      ? 'Run, double-jump, wall-kick, and stomp patrol slimes to collect gems and reach the glowing Goal Portal!'
                      : "Tap anywhere to leap onto incoming sliding bars! Land cleanly in the glowing gold center for Perfect combos — don't get clipped from the side!"}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => startPlay(stage)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {isGridPuzzle ? 'Start Board' : isSideScroller ? 'Start Adventure' : 'Start Tower Climb'}
                  </button>
                  {isStudioPreview && (
                    <button
                      type="button"
                      onClick={() => setSpriteViewerOpen(true)}
                      className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-cyan-300" />
                      Inspect Hero Sprite Sheet
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {(phase === 'won' || phase === 'lost') && (
            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="w-full max-w-xs rounded-3xl bg-[#0F1933]/95 border border-white/15 p-5 text-center shadow-2xl max-h-[85dvh] overflow-y-auto">
                <div
                  className={`text-xs font-extrabold uppercase tracking-wider mb-1 ${
                    phase === 'won' ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {phase === 'won'
                    ? `Stage ${stage} Cleared!`
                    : isSideScroller
                      ? 'Out of Lives!'
                      : 'Tumbled Off Tower!'}
                </div>
                <div className="text-3xl font-display font-extrabold mb-1">
                  {hud?.score ?? 0}
                </div>
                <div className="text-xs text-slate-300 mb-4">
                  {isGridPuzzle
                    ? `Moves: ${hud?.gridPuzzle?.moveCount ?? 0} • Hints Used: ${hud?.gridPuzzle?.hintsUsed ?? 0}/${hud?.gridPuzzle?.maxHints ?? 3}`
                    : isSideScroller
                      ? `Gems: ${hud?.collectiblesCollected ?? 0}/${hud?.collectiblesTotal ?? 0} • Stomps: ${hud?.enemiesDefeated ?? 0}`
                      : `Floors: ${hud?.barsCleared ?? 0}/${hud?.summitTargetBars ?? 12} • Best Streak: ×${hud?.maxCombo ?? 0} • Perfects: ${hud?.perfectLandings ?? 0}`}
                </div>
                <div className="flex flex-col gap-2">
                  {phase === 'won' && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = stage + 1;
                        setStage(next);
                        startPlay(next);
                      }}
                      className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      {isGridPuzzle ? `Next Board (Stage ${stage + 1})` : `Climb Stage ${stage + 1}`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => startPlay(stage)}
                    className="w-full py-2.5 rounded-2xl bg-cyan-400 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Play Stage {stage} Again
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Touch Controls */}
      <footer
        className={`w-full ${isSideScroller ? 'max-w-[780px]' : 'max-w-[460px]'} px-3 py-2 flex items-center justify-between gap-2 border-t border-white/10 bg-[#0B1224]/90 z-10`}
      >
        {isGridPuzzle ? (
          <>
            <button
              type="button"
              disabled={!hud?.gridPuzzle?.allowUndo}
              onClick={() => dispatchGridCommand({ type: 'UNDO' })}
              className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Undo2 className="w-4 h-4 text-cyan-300" />
              Undo
            </button>
            <button
              type="button"
              disabled={(hud?.gridPuzzle?.hintsUsed ?? 0) >= (hud?.gridPuzzle?.maxHints ?? 0)}
              onClick={() => dispatchGridCommand({ type: 'HINT' })}
              className="flex-1 py-2.5 rounded-xl bg-amber-400 text-slate-950 disabled:opacity-40 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4" />
              Hint ({Math.max(0, (hud?.gridPuzzle?.maxHints ?? 0) - (hud?.gridPuzzle?.hintsUsed ?? 0))})
            </button>
            <button
              type="button"
              onClick={() => dispatchGridCommand({ type: 'RESET' })}
              className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-rose-300" />
              Reset
            </button>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={() => (nudgeRef.current = -1)}
                onPointerUp={() => (nudgeRef.current = 0)}
                onPointerLeave={() => (nudgeRef.current = 0)}
                className="px-3.5 py-2 rounded-xl bg-white/10 active:bg-cyan-400 active:text-slate-950 cursor-pointer"
                aria-label="Nudge left"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onPointerDown={() => (nudgeRef.current = 1)}
                onPointerUp={() => (nudgeRef.current = 0)}
                onPointerLeave={() => (nudgeRef.current = 0)}
                className="px-3.5 py-2 rounded-xl bg-white/10 active:bg-cyan-400 active:text-slate-950 cursor-pointer"
                aria-label="Nudge right"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onPointerDown={() => {
                if (phase === 'ready') startPlay(stage);
                else {
                  audioRef.current?.unlock();
                  jumpQueuedRef.current = true;
                }
              }}
              className="flex-1 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              JUMP
            </button>

            {isSideScroller ? (
              allowDash ? (
                <button
                  type="button"
                  onPointerDown={() => {
                    audioRef.current?.unlock();
                    dashQueuedRef.current = true;
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/10 active:bg-amber-400 active:text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  Dash
                </button>
              ) : null
            ) : (
              <button
                type="button"
                onPointerDown={() => {
                  audioRef.current?.unlock();
                  fastDropQueuedRef.current = true;
                }}
                className="px-3.5 py-2 rounded-xl bg-white/10 active:bg-amber-400 active:text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowDown className="w-4 h-4" />
                Drop
              </button>
            )}
          </>
        )}
      </footer>

      {isStudioPreview && spriteViewerOpen && (
        <StudioSpriteViewerModal
          spriteUrl={heroSpriteUrl}
          title={`${pkg.spec.title} — Hero Sprite Sheet`}
          onClose={() => setSpriteViewerOpen(false)}
          onSelectSpriteUrl={(nextUrl) => setHeroSpriteUrl(nextUrl)}
        />
      )}
    </div>
  );
}

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Bot,
  Box,
  Check,
  CheckCircle2,
  Eye,
  GitFork,
  Lightbulb,
  LogOut,
  Play,
  RotateCcw,
  Settings,
  Share2,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  buildAbsolutePlayUrl,
  fetchPublicRemixes,
  shareOrCopyUrl,
  type StudioVisibility,
} from '../../services/studio-creations';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FIXED_DT,
  certifyGamePackage,
  createStudioSimulation,
  resolveStudioWorldDriver,
  type GamePackageV2,
  type StudioGridCommand,
  type StudioSimulation,
  type StudioSimulationSnapshot,
} from '@crickiq/game-engine';
import { InfoGlyph } from '../../components/hud/StandardGameHud';
import { reportGameScore } from '../../services/score-reporter';
import { useCoPilotAuthorized } from '../game/coPilotAccess';
import { StudioPackageAudio } from '../game/studioPackageAudio';
import { StudioPackageRenderer } from '../game/studioPackageRenderer';
import { StudioSpriteViewerModal } from './StudioSpriteViewerModal';

const StudioPackage3DCanvas = lazy(() =>
  import('./StudioPackage3DCanvas').then((m) => ({ default: m.StudioPackage3DCanvas }))
);

export interface StudioPackagePlayOverlayProps {
  pkg: GamePackageV2;
  meta?: {
    visibility?: StudioVisibility;
    isOwner?: boolean;
    parentSlug?: string | null;
    remixCount?: number;
  };
  mode?: 'player' | 'studio_preview';
  initialRenderMode?: '2d' | '3d';
  initialSpritesOpen?: boolean;
  onClose: () => void;
}

export function StudioPackagePlayOverlay({
  pkg,
  meta,
  mode = 'player',
  initialRenderMode = '2d',
  initialSpritesOpen = false,
  onClose,
}: StudioPackagePlayOverlayProps) {
  const isStudioPreview = mode === 'studio_preview';
  const canUseBot = isStudioPreview && useCoPilotAuthorized();
  const driver = useMemo(() => resolveStudioWorldDriver(pkg), [pkg]);
  const isGridPuzzle = driver.controlProfile === 'grid_puzzle';
  const isSideScroller = driver.controlProfile === 'side_platformer';
  const isOneTap = driver.controlProfile === 'one_tap_action';

  const allowDash = useMemo(() => {
    const cap = pkg.spec.capabilities.find((c) => c.capabilityId === 'controls.platformer_moveset');
    return Boolean(cap?.params?.allowDash);
  }, [pkg]);

  const [renderMode, setRenderMode] = useState<'2d' | '3d'>(initialRenderMode);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'won' | 'lost'>('ready');
  const [stage, setStage] = useState(1);
  const [botEnabled, setBotEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hudMenuOpen, setHudMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);
  const [publicRemixTotal, setPublicRemixTotal] = useState<number>(meta?.remixCount ?? 0);
  const parentSlug = useMemo(() => {
    if (meta?.parentSlug) return meta.parentSlug;
    const raw = pkg.provenance?.parentPackageId || '';
    const cleaned = raw.trim().toLowerCase().replace(/^pkg-/, '');
    return cleaned && cleaned !== pkg.slug ? cleaned : null;
  }, [meta?.parentSlug, pkg.provenance?.parentPackageId, pkg.slug]);

  useEffect(() => {
    let cancelled = false;
    void fetchPublicRemixes(pkg.slug)
      .then((res) => {
        if (!cancelled) {
          setPublicRemixTotal(Math.max(meta?.remixCount ?? 0, res.total));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pkg.slug, meta?.remixCount]);

  const handleShareGame = useCallback(async () => {
    const res = await shareOrCopyUrl({
      title: pkg.spec.title,
      text: `Play ${pkg.spec.title} on GamePad`,
      url: buildAbsolutePlayUrl(pkg.slug),
    });
    if (res === 'copied' || res === 'shared') {
      setSharedFeedback(true);
      window.setTimeout(() => setSharedFeedback(false), 2000);
    }
  }, [pkg.slug, pkg.spec.title]);
  const [spriteViewerOpen, setSpriteViewerOpen] = useState(
    isStudioPreview && initialSpritesOpen
  );
  const [heroSpriteUrl, setHeroSpriteUrl] = useState(
    pkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png'
  );
  useEffect(() => {
    setHeroSpriteUrl(pkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png');
  }, [pkg.spec.assets.spriteSheetUrls.hero]);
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
    const renderer = new StudioPackageRenderer(
      heroSpriteUrl,
      enemySpriteUrl,
      collectibleSpriteUrl,
      pkg.spec.assets.backgroundImageUrl,
      pkg.spec.assets.objectScales
    );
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
    rendererRef.current?.setEnemySpriteUrl(enemySpriteUrl);
    rendererRef.current?.setCollectibleSpriteUrl(collectibleSpriteUrl);
  }, [heroSpriteUrl, enemySpriteUrl, collectibleSpriteUrl]);

  useEffect(() => {
    rendererRef.current?.setBackgroundImageUrl(pkg.spec.assets.backgroundImageUrl);
    rendererRef.current?.setObjectScales(pkg.spec.assets.objectScales);
    rendererRef.current?.setSkinOptions({
      platformSkin: pkg.spec.assets.platformSkin,
      platformTextureUrl: pkg.spec.assets.platformTextureUrl,
      anchorSkin: pkg.spec.assets.anchorSkin,
      anchorTextureUrl: pkg.spec.assets.anchorTextureUrl,
      orbiterSkin: pkg.spec.assets.orbiterSkin,
      orbiterTrailColor: pkg.spec.assets.orbiterTrailColor,
      boardSkin: pkg.spec.assets.boardSkin,
      disableAtmosphere: pkg.spec.assets.disableAtmosphere,
      slotStyles: pkg.spec.assets.slotStyles,
    });
  }, [
    pkg.spec.assets.backgroundImageUrl,
    pkg.spec.assets.objectScales,
    pkg.spec.assets.platformSkin,
    pkg.spec.assets.platformTextureUrl,
    pkg.spec.assets.anchorSkin,
    pkg.spec.assets.anchorTextureUrl,
    pkg.spec.assets.orbiterSkin,
    pkg.spec.assets.orbiterTrailColor,
    pkg.spec.assets.boardSkin,
    pkg.spec.assets.disableAtmosphere,
    pkg.spec.assets.slotStyles,
  ]);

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

            let stepInput = {
              jumpPressed: jumpQueuedRef.current,
              fastDropPressed: fastDropQueuedRef.current,
              dashPressed: dashQueuedRef.current,
              nudgeX:
                leftHeldRef.current !== rightHeldRef.current
                  ? rightHeldRef.current
                    ? 1
                    : -1
                  : nudgeRef.current,
            };
            jumpQueuedRef.current = false;
            fastDropQueuedRef.current = false;
            dashQueuedRef.current = false;

            if (canUseBot && botEnabled && sim.getSnapshot().status === 'PLAYING') {
              const copilotInput = sim.getCoPilotInput('skilled');
              if (copilotInput) {
                stepInput = { ...stepInput, ...copilotInput };
              }
            }

            const snap = sim.step(stepInput);
            handleSnapshotOutcomes(snap);
            if (snap.status === 'WON' || snap.status === 'LOST') break;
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
  }, [phase, botEnabled, canUseBot, spriteViewerOpen, handleSnapshotOutcomes]);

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
    if (isOneTap) {
      jumpQueuedRef.current = true;
      return;
    }
    const snap = simRef.current?.getSnapshot();
    if (snap && snap.hero.onBarId === null && snap.hero.state === 'fall') {
      fastDropQueuedRef.current = true;
    } else {
      jumpQueuedRef.current = true;
    }
  }, [isGridPuzzle, isOneTap, phase, stage, startPlay]);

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
      const hg = snap?.scene?.hitGrid;
      if (!canvas || !hg) {
        if (!isDrag && phase === 'ready') startPlay(stage);
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * canvas.width;
      const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * canvas.height;
      const col = Math.floor((lx - hg.boardX) / hg.cellSize);
      const row = Math.floor((ly - hg.boardY) / hg.cellSize);
      if (col < 0 || col >= hg.cols || row < 0 || row >= hg.rows) return;
      const cell = row * hg.cols + col;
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') leftHeldRef.current = false;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') rightHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [dispatchGridCommand, handleGridCellInteract, isGridPuzzle, phase, stage, startPlay, spriteViewerOpen]);

  const maxWidthClass = driver.maxWidthClass ?? 'max-w-[460px]';
  const stageContainerSize = isSideScroller
    ? 'max-w-full max-h-full w-auto h-full aspect-[720/420]'
    : isGridPuzzle
      ? 'max-w-full max-h-full w-auto h-full aspect-[420/520]'
      : 'max-w-full max-h-full w-auto h-full aspect-[390/720]';

  return (
    <div className="fixed inset-0 z-50 bg-[#070B1E] text-[#F8FAFF] flex flex-col items-center justify-between overflow-hidden">
      <header
        className={`relative w-full ${maxWidthClass} px-3 pt-2.5 pb-1.5 z-30 shrink-0`}
      >
        <div className="flex items-center justify-between gap-2">
          {/* Top-Left: Tiny circular `i` toggle (HUD v2) */}
          <button
            type="button"
            onClick={() => setHudMenuOpen((open) => !open)}
            aria-expanded={hudMenuOpen}
            aria-label={hudMenuOpen ? 'Hide game controls' : 'Show game controls'}
            title={hudMenuOpen ? 'Hide controls' : 'Game info & controls'}
            className={`flex items-center justify-center p-0 aspect-square w-8 h-8 sm:w-9 sm:h-9 rounded-full border backdrop-blur-md shadow-lg transition active:scale-95 shrink-0 cursor-pointer ${
              hudMenuOpen
                ? 'bg-[#08BCEB] border-[#7CEEFF] text-[#070B1E] shadow-[0_0_18px_rgba(8,188,235,0.45)]'
                : 'bg-[#101733]/85 hover:bg-[#18224A]/95 border-[#28376B] text-[#F8FAFF]'
            }`}
          >
            {hudMenuOpen ? <X className="w-4 h-4" /> : <InfoGlyph className="w-4 h-4" />}
          </button>

          {/* Top-Center: Compact Score + Streak/Stage Capsule */}
          <div className="rounded-full border border-[#2BE4FF]/30 bg-[#101733]/88 backdrop-blur-md px-3.5 py-1 shadow-lg flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 leading-none">
              <Star className="w-3.5 h-3.5 text-[#FFC21C] fill-[#FFC21C] shrink-0" />
              <span className="font-mono-tabular text-sm sm:text-base font-extrabold text-[#F8FAFF]">
                {(hud?.score ?? 0).toLocaleString()}
              </span>
            </div>
            <span className="h-3.5 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="font-mono-tabular text-[11px] font-bold text-[#7CEEFF] whitespace-nowrap leading-none">
              {hud && hud.combo > 0 ? `×${hud.combo}` : `S${stage}`}
            </span>
          </div>

          {/* Top-Right: Tiny circular Settings gear */}
          <button
            type="button"
            onClick={() => {
              setHudMenuOpen(false);
              setSettingsOpen(true);
            }}
            aria-label="Game settings"
            title="Game Settings"
            className="flex items-center justify-center p-0 aspect-square w-8 h-8 sm:w-9 sm:h-9 rounded-full border border-[#28376B] bg-[#101733]/85 hover:bg-[#18224A]/95 backdrop-blur-md active:scale-95 text-[#F8FAFF] shadow-lg transition shrink-0 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        {/* Collapsible `i` Control Bar */}
        {hudMenuOpen && (
          <div
            role="toolbar"
            aria-label="Game controls menu"
            className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[#2BE4FF]/28 bg-[#101733]/95 px-2 py-1.5 shadow-2xl backdrop-blur-md max-w-full"
          >
            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                audioRef.current?.stopMusic();
                onClose();
              }}
              aria-label="Exit game"
              className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#FF4D5A]/20 hover:border-[#FF4D5A]/60 text-[11px] font-semibold text-[#F8FAFF] hover:text-rose-100 whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3 h-3" />
              <span>Exit</span>
            </button>

            <button
              type="button"
              onClick={() => setRenderMode((r) => (r === '2d' ? '3d' : '2d'))}
              className={`h-7 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                renderMode === '3d'
                  ? 'bg-[#08BCEB]/20 text-[#7CEEFF] border-[#2BE4FF]/55'
                  : 'bg-[#18224A]/90 text-[#F8FAFF] border-[#28376B]'
              }`}
              title="Switch between 2D Luminous and 3D WebGL stage"
            >
              <Box className="w-3 h-3" />
              <span>{renderMode.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setHudMenuOpen(false);
                startPlay(stage);
              }}
              className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#1F2D60] text-[11px] font-semibold text-[#F8FAFF] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-[#2BE4FF]" />
              <span>Restart</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareGame()}
              className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#1F2D60] text-[11px] font-semibold text-[#7CEEFF] whitespace-nowrap cursor-pointer"
            >
              {sharedFeedback ? <Check className="w-3 h-3 text-emerald-300" /> : <Share2 className="w-3 h-3" />}
              <span>{sharedFeedback ? 'Copied!' : 'Share'}</span>
            </button>

            <a
              href={`/studio?remix=${encodeURIComponent(pkg.slug)}`}
              className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#28376B] bg-[#18224A]/90 hover:bg-[#1F2D60] text-[11px] font-semibold text-amber-200 whitespace-nowrap no-underline"
            >
              <GitFork className="w-3 h-3" />
              <span>Remix</span>
            </a>

            {publicRemixTotal > 0 && (
              <a
                href={`/?remixedFrom=${encodeURIComponent(pkg.slug)}`}
                className="flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#08BCEB]/45 bg-[#08BCEB]/15 text-[11px] font-bold text-[#7CEEFF] whitespace-nowrap no-underline"
              >
                <span>
                  {publicRemixTotal} {publicRemixTotal === 1 ? 'Remix' : 'Remixes'}
                </span>
              </a>
            )}

            {isStudioPreview && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setHudMenuOpen(false);
                    setSpriteViewerOpen(true);
                  }}
                  className="h-7 px-2.5 rounded-lg bg-[#08BCEB]/18 hover:bg-[#08BCEB]/28 border border-[#08BCEB]/55 text-[#7CEEFF] text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Sprites</span>
                </button>
                {canUseBot && (
                <button
                  type="button"
                  onClick={() => setBotEnabled((b) => !b)}
                  className={`h-7 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    botEnabled
                      ? 'bg-[#08BCEB] text-[#070B1E] border-[#7CEEFF]'
                      : 'bg-[#18224A]/90 text-[#F8FAFF] border-[#28376B]'
                  }`}
                  title="Toggle CoPilot Bot Playtester"
                >
                  <Bot className="w-3 h-3" />
                  <span>Bot</span>
                </button>
                )}
                <span
                  className="inline-flex items-center gap-0.5 px-2 h-7 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold whitespace-nowrap"
                  title="Automated Studio Certification"
                >
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  {certReport.score}%
                </span>
              </>
            )}

            <span className="h-4 w-px bg-[#9FB0D9]/25 shrink-0" aria-hidden="true" />
            <span className="px-1 text-[11px] font-mono-tabular text-[#9FB0D9] whitespace-nowrap">
              {pkg.spec.title} · {hud?.scene?.hudSubtitle ?? `Stage ${stage}`}
            </span>
          </div>
        )}
      </header>

      <main className={`relative flex-1 min-h-0 w-full ${maxWidthClass} flex items-center justify-center overflow-hidden px-2 py-2`}>
        <div className={`relative ${stageContainerSize} rounded-3xl overflow-hidden border border-[#28376B] shadow-2xl bg-[#081022]`}>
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
              width={hud?.viewportWidth ?? 420}
              height={hud?.viewportHeight ?? 520}
              onPointerDown={(e) => handle2dCanvasPointer(e, false)}
              onPointerMove={(e) => handle2dCanvasPointer(e, true)}
              className="w-full h-full block touch-none cursor-pointer"
            />
          )}

          {phase === 'playing' && hud?.scene?.bannerMessage && (
            <div className="pointer-events-none absolute bottom-2 left-2 right-2 rounded-xl bg-rose-950/90 border border-rose-400/40 px-3 py-1.5 text-[11px] font-semibold text-rose-100 text-center">
              {hud.scene.bannerMessage}
            </div>
          )}

          {phase === 'ready' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
              <div className="w-full max-w-xs rounded-3xl bg-[#0F1933]/95 border border-cyan-400/30 p-5 text-center shadow-2xl max-h-[85dvh] overflow-y-auto">
                {isStudioPreview && (
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                    Studio Preview Mode
                  </div>
                )}
                <h1 className="font-display text-2xl font-extrabold mb-2">{pkg.spec.title}</h1>
                {(parentSlug || meta?.visibility === 'private' || meta?.visibility === 'friends') && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 mb-2.5">
                    {meta?.visibility === 'private' && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-700/70 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                        Private
                      </span>
                    )}
                    {meta?.visibility === 'friends' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                        Friends / Link
                      </span>
                    )}
                    {parentSlug && (
                      <a
                        href={`/?remixedFrom=${encodeURIComponent(parentSlug)}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-bold text-cyan-200 no-underline"
                      >
                        <GitFork className="w-2.5 h-2.5" />
                        From {parentSlug}
                      </a>
                    )}
                  </div>
                )}
                <p className="text-xs text-slate-300 mb-4 leading-relaxed">
                  {driver.readyCopy.description}
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => startPlay(stage)}
                    className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {driver.readyCopy.ctaLabel}
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleShareGame()}
                      className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {sharedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Share2 className="w-3.5 h-3.5 text-cyan-300" />}
                      {sharedFeedback ? 'Copied!' : 'Share'}
                    </button>
                    <a
                      href={`/studio?remix=${encodeURIComponent(pkg.slug)}`}
                      className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1 text-white no-underline"
                    >
                      <GitFork className="w-3.5 h-3.5 text-amber-300" />
                      Remix
                    </a>
                  </div>
                  {publicRemixTotal > 0 && (
                    <a
                      href={`/?remixedFrom=${encodeURIComponent(pkg.slug)}`}
                      className="w-full py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-[11px] font-bold no-underline"
                    >
                      View {publicRemixTotal} public {publicRemixTotal === 1 ? 'remix' : 'remixes'} →
                    </a>
                  )}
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
                  {phase === 'won' ? `Stage ${stage} Cleared!` : driver.readyCopy.lostTitle}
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
                      {isGridPuzzle ? `Next Board (Stage ${stage + 1})` : `Play Stage ${stage + 1}`}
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
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleShareGame()}
                      className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {sharedFeedback ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Share2 className="w-3.5 h-3.5 text-cyan-300" />}
                      {sharedFeedback ? 'Copied!' : 'Share URL'}
                    </button>
                    <a
                      href={`/studio?remix=${encodeURIComponent(pkg.slug)}`}
                      className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1 text-white no-underline"
                    >
                      <GitFork className="w-3.5 h-3.5 text-amber-300" />
                      Remix This
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer
        className={`w-full ${maxWidthClass} px-3 py-2 flex items-center justify-between gap-2 border-t border-white/10 bg-[#0B1224]/90 z-10`}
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
        ) : isOneTap ? (
          <button
            type="button"
            onPointerDown={() => {
              if (phase === 'ready') startPlay(stage);
              else {
                audioRef.current?.unlock();
                jumpQueuedRef.current = true;
              }
            }}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-extrabold text-sm tracking-wide cursor-pointer"
          >
            LAUNCH / SNAP
          </button>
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

      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#070B1E]/72 backdrop-blur-sm flex items-center justify-center p-4"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Game Settings"
            className="w-full max-w-xs rounded-2xl border border-[#2BE4FF]/28 bg-[#101733]/96 p-4 space-y-4 shadow-2xl text-[#F8FAFF]"
          >
            <div className="flex items-center justify-between border-b border-[#28376B] pb-2.5">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Settings className="w-4 h-4 text-[#2BE4FF]" />
                Settings
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
                className="p-0 aspect-square h-7 w-7 rounded-full border border-[#28376B] bg-[#18224A] hover:border-[#2BE4FF]/55 text-[#F8FAFF] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9FB0D9]">Sound &amp; Music</span>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className={`h-8 px-3 rounded-lg border font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    muted
                      ? 'border-[#28376B] bg-[#18224A] text-[#9FB0D9]'
                      : 'border-[#2BE4FF]/55 bg-[#08BCEB]/20 text-[#7CEEFF]'
                  }`}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  {muted ? 'Muted' : 'On'}
                </button>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#9FB0D9]">Renderer</span>
                <button
                  type="button"
                  onClick={() => setRenderMode((r) => (r === '2d' ? '3d' : '2d'))}
                  className="h-8 px-3 rounded-lg border border-[#08BCEB]/55 bg-[#08BCEB]/18 font-semibold inline-flex items-center gap-1.5 text-[#7CEEFF] cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5" />
                  {renderMode === '3d' ? '3D WebGL' : '2D Luminous'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              className="w-full h-9 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#1D6EFF] hover:brightness-110 text-[#070B1E] font-bold text-xs cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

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

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Lightbulb,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Undo2,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Zap,
  ShieldAlert,
  Play,
  Eye,
} from 'lucide-react';
import '../../ui/luminous-primitives/luminous-primitives.css';
import { getGameIconSvg } from '../../assets/game-icons';
import {
  GAME_ART_CONTRACTS,
  LUMINOUS_PARITY_GATES,
  LuminousParticleSystem,
  renderGridLockKeyholeSvg,
  renderLuminousEnergyConduitSvg,
  renderLuminousKineticRibbonSvg,
  renderLuminousRatingStars,
  renderLuminousStarFlareSvg,
  type LuminousMaterialRole,
} from '../../ui/luminous-primitives';
import {
  GRIDLOCK_STAGES,
  calculateGridLockStars,
  computeGridLockHint,
  coordKey,
  createGridLockState,
  getCheckpointOrder,
  isWallCell,
  resetGridLockStage,
  stepGridLockToCell,
  undoGridLockStep,
  type GridLockHint,
  type GridLockStage,
  type GridLockState,
} from './gridlockEngine';
import { soundEngine } from '../../games/hellfire/hellfire-audio';

interface LuminousGridLockLabProps {
  onBack: () => void;
}

type LabTheme = 'dark' | 'light';
type CueTone = 'neutral' | 'step' | 'checkpoint' | 'blocked' | 'stalled' | 'hint' | 'win';

interface LiveCueBanner {
  tone: CueTone;
  text: string;
}

const SWATCH_ROLES: ReadonlyArray<{ role: LuminousMaterialRole | 'obsidian-wall'; label: string; glyph: string }> = [
  { role: 'recessed-well', label: 'Well', glyph: '·' },
  { role: 'cyan', label: 'Cyan', glyph: '7' },
  { role: 'gold', label: 'Gold', glyph: '2' },
  { role: 'emerald', label: 'Lock', glyph: '1' },
  { role: 'sapphire', label: 'Frame', glyph: '◆' },
  { role: 'obsidian-wall', label: 'Wall', glyph: '✕' },
];

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const LuminousGridLockLab: React.FC<LuminousGridLockLabProps> = ({ onBack }) => {
  const [stageId, setStageId] = useState<GridLockStage['id']>('warmup-4x4');
  const [gameState, setGameState] = useState<GridLockState>(() => createGridLockState('warmup-4x4'));
  const [theme, setTheme] = useState<LabTheme>('dark');
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [cue, setCue] = useState<LiveCueBanner>({
    tone: 'neutral',
    text: 'Drag or tap from Checkpoint 1 to energize every open tile and seal all checkpoints in order.',
  });
  const [hint, setHint] = useState<GridLockHint | null>(null);
  const [showVictoryCard, setShowVictoryCard] = useState<boolean>(true);
  const [auditTab, setAuditTab] = useState<'choreography' | 'gates'>('choreography');

  // Animation trigger states (keyed by coordKey + nonce so CSS keyframes reliably re-trigger)
  const [stepAnim, setStepAnim] = useState<{ key: string; nonce: number } | null>(null);
  const [checkpointAnim, setCheckpointAnim] = useState<{ key: string; nonce: number } | null>(null);
  const [recoilAnim, setRecoilAnim] = useState<{ key: string; nonce: number } | null>(null);
  const [winWaveNonce, setWinWaveNonce] = useState<number>(0);
  const [simulatedStall, setSimulatedStall] = useState<boolean>(false);

  const gridRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleSysRef = useRef<LuminousParticleSystem | null>(null);
  const draggingRef = useRef<boolean>(false);
  const lastDragKeyRef = useRef<string | null>(null);
  const animNonceRef = useRef<number>(1);
  const gameStateRef = useRef<GridLockState>(gameState);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const gridLockContract = useMemo(
    () => GAME_ART_CONTRACTS.find((c) => c.id === 'gridlock') ?? GAME_ART_CONTRACTS[0]!,
    [],
  );

  const gridLockIconSvg = useMemo(() => getGameIconSvg('gridlock'), []);
  const keyholeSvg = useMemo(() => renderGridLockKeyholeSvg(), []);
  const kineticRibbonSvg = useMemo(() => renderLuminousKineticRibbonSvg(), []);
  const flareBadgeSvg = useMemo(() => renderLuminousStarFlareSvg(18, '#FFE566'), []);

  // Initialize Canvas 2D LuminousParticleSystem overlay
  useEffect(() => {
    const canvas = fxCanvasRef.current;
    if (!canvas) return;
    const system = new LuminousParticleSystem(canvas);
    system.setReducedMotion(reducedMotion);
    particleSysRef.current = system;
    system.resize();

    const handleResize = () => system.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      system.dispose();
      particleSysRef.current = null;
    };
  }, []);

  useEffect(() => {
    particleSysRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  // Stage elapsed timer (pauses cleanly on win)
  useEffect(() => {
    if (gameState.status === 'won') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gameState.status, stageId]);

  const nextNonce = () => {
    animNonceRef.current += 1;
    return animNonceRef.current;
  };

  const getCellNormalizedCenter = useCallback(
    (row: number, col: number, stage: GridLockStage): { x: number; y: number } => ({
      x: (col + 0.5) / stage.cols,
      y: (row + 0.5) / stage.rows,
    }),
    [],
  );

  const triggerHaptic = useCallback(
    (pattern: number | number[]) => {
      if (reducedMotion) return;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(pattern);
        } catch {
          /* ignore unsupported haptics */
        }
      }
    },
    [reducedMotion],
  );

  const selectStage = useCallback((nextId: GridLockStage['id']) => {
    setStageId(nextId);
    const fresh = createGridLockState(nextId);
    setGameState(fresh);
    setElapsedSec(0);
    setHint(null);
    setSimulatedStall(false);
    setShowVictoryCard(true);
    setStepAnim(null);
    setCheckpointAnim(null);
    setRecoilAnim(null);
    particleSysRef.current?.clear();
    setCue({
      tone: 'neutral',
      text: `${fresh.stage.shortLabel} loaded — energize all ${fresh.playableCount} tiles and lock Checkpoints 1–${fresh.stage.checkpoints.length}.`,
    });
  }, []);

  const applyStepToCell = useCallback(
    (row: number, col: number) => {
      const current = gameStateRef.current;
      const result = stepGridLockToCell(current, row, col);
      const cellKey = coordKey(row, col);

      setSimulatedStall(false);

      if (result.kind === 'blocked') {
        const nonce = nextNonce();
        setRecoilAnim({ key: cellKey, nonce });
        setCue({ tone: 'blocked', text: result.message });
        soundEngine.playGridLockBlocked();
        triggerHaptic([12, 24, 12]);
        return;
      }

      setGameState(result.state);
      setHint(null);

      if (result.kind === 'backtrack') {
        setCue({
          tone: result.becameStalled ? 'stalled' : 'neutral',
          text: result.message,
        });
        soundEngine.playGridLockBacktrack();
        return;
      }

      if (result.kind === 'step') {
        const nonce = nextNonce();
        setStepAnim({ key: cellKey, nonce });
        setCue({
          tone: result.becameStalled ? 'stalled' : 'step',
          text: result.message,
        });
        if (result.becameStalled) {
          soundEngine.playGridLockStall();
          triggerHaptic([18, 30, 18]);
        } else {
          soundEngine.playGridLockStep(result.state.path.length);
          triggerHaptic(8);
          const norm = getCellNormalizedCenter(row, col, result.state.stage);
          particleSysRef.current?.burstStarFlares(norm.x, norm.y, 6, ['#88F4FF', '#38F2FF', '#FFFFFF']);
        }
        return;
      }

      if (result.kind === 'checkpoint') {
        const nonce = nextNonce();
        setCheckpointAnim({ key: cellKey, nonce });
        setCue({
          tone: result.becameStalled ? 'stalled' : 'checkpoint',
          text: result.message,
        });
        soundEngine.playGridLockCheckpoint(result.checkpointOrder ?? 2);
        triggerHaptic([14, 22, 18]);
        const norm = getCellNormalizedCenter(row, col, result.state.stage);
        particleSysRef.current?.burstStarFlares(norm.x, norm.y, 14, ['#FFF7B2', '#FFC21C', '#6EE7B7', '#38F2FF']);
        return;
      }

      if (result.kind === 'win') {
        const nonce = nextNonce();
        setCheckpointAnim({ key: cellKey, nonce });
        setWinWaveNonce(nonce);
        setShowVictoryCard(true);
        setCue({ tone: 'win', text: result.message });
        soundEngine.playGridLockWin();
        triggerHaptic([16, 28, 22, 28, 36]);
        particleSysRef.current?.resize();
        particleSysRef.current?.celebrateWin();
      }
    },
    [getCellNormalizedCenter, triggerHaptic],
  );

  const handleUndo = useCallback(() => {
    setSimulatedStall(false);
    setHint(null);
    setGameState((prev) => {
      if (prev.path.length <= 1 || prev.status === 'won') return prev;
      const undone = undoGridLockStep(prev);
      soundEngine.playGridLockBacktrack();
      setCue({
        tone: undone.status === 'stalled' ? 'stalled' : 'neutral',
        text: `Stepped back to cell ${undone.path.length}/${undone.playableCount}.`,
      });
      return undone;
    });
  }, []);

  const handleReset = useCallback(() => {
    setSimulatedStall(false);
    setHint(null);
    setShowVictoryCard(true);
    setStepAnim(null);
    setCheckpointAnim(null);
    setRecoilAnim(null);
    particleSysRef.current?.clear();
    setGameState((prev) => {
      const fresh = resetGridLockStage(prev);
      setCue({
        tone: 'neutral',
        text: `${fresh.stage.shortLabel} reset — ready to trace from Checkpoint 1.`,
      });
      return fresh;
    });
    setElapsedSec(0);
    soundEngine.playGridLockBacktrack();
  }, []);

  const handleHint = useCallback(() => {
    const current = gameStateRef.current;
    if (current.status === 'won') return;
    const computed = computeGridLockHint(current);
    if (!computed) return;
    setSimulatedStall(false);
    setHint(computed);
    setGameState((prev) => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
    setCue({ tone: 'hint', text: computed.message });
    soundEngine.playGridLockHint();
    const norm = getCellNormalizedCenter(computed.cell.row, computed.cell.col, current.stage);
    particleSysRef.current?.burstStarFlares(norm.x, norm.y, 8, ['#38F2FF', '#FFF7B2', '#FFFFFF']);
  }, [getCellNormalizedCenter]);

  const handleNextStage = useCallback(() => {
    const idx = GRIDLOCK_STAGES.findIndex((s) => s.id === stageId);
    const next = GRIDLOCK_STAGES[(idx + 1) % GRIDLOCK_STAGES.length];
    if (next) selectStage(next.id);
  }, [selectStage, stageId]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !muted;
    soundEngine.setMuted(nextMuted);
    setMuted(nextMuted);
  }, [muted]);

  // Choreography Test Deck handlers (real live stage cues)
  const triggerTestStep = useCallback(() => {
    const current = gameStateRef.current;
    if (current.status === 'won') {
      const head = current.path[current.path.length - 1];
      if (!head) return;
      setStepAnim({ key: coordKey(head.row, head.col), nonce: nextNonce() });
      soundEngine.playGridLockStep(current.path.length);
      return;
    }
    const nextHint = computeGridLockHint(current);
    if (nextHint && nextHint.action === 'step') {
      applyStepToCell(nextHint.cell.row, nextHint.cell.col);
    } else {
      const head = current.path[current.path.length - 1];
      if (!head) return;
      setStepAnim({ key: coordKey(head.row, head.col), nonce: nextNonce() });
      setCue({ tone: 'step', text: 'Step Lock cue fired on active head cube.' });
      soundEngine.playGridLockStep(current.path.length);
    }
  }, [applyStepToCell]);

  const triggerTestCheckpointFlare = useCallback(() => {
    const current = gameStateRef.current;
    const nextCp =
      current.stage.checkpoints.find((c) => c.order === current.nextCheckpointOrder) ??
      current.stage.checkpoints[current.stage.checkpoints.length - 1];
    if (!nextCp) return;
    const key = coordKey(nextCp.row, nextCp.col);
    setCheckpointAnim({ key, nonce: nextNonce() });
    setCue({
      tone: 'checkpoint',
      text: `Checkpoint #${nextCp.order} star flare ignition previewed.`,
    });
    soundEngine.playGridLockCheckpoint(nextCp.order);
    const norm = getCellNormalizedCenter(nextCp.row, nextCp.col, current.stage);
    particleSysRef.current?.burstStarFlares(norm.x, norm.y, 16, ['#FFF7B2', '#FFC21C', '#6EE7B7', '#38F2FF']);
  }, [getCellNormalizedCenter]);

  const triggerTestBlockedRecoil = useCallback(() => {
    const current = gameStateRef.current;
    const targetWall = current.stage.walls[0] ?? { row: 0, col: 1 };
    const key = coordKey(targetWall.row, targetWall.col);
    setRecoilAnim({ key, nonce: nextNonce() });
    setCue({
      tone: 'blocked',
      text: 'Blocked move recoil previewed — horizontal shake + ruby rim + low tone.',
    });
    soundEngine.playGridLockBlocked();
    triggerHaptic([12, 24, 12]);
  }, [triggerHaptic]);

  const triggerTestDeadEndStall = useCallback(() => {
    setSimulatedStall(true);
    setCue({
      tone: 'stalled',
      text: 'Dead end — no legal moves from active head. Undo or Reset to recover.',
    });
    soundEngine.playGridLockStall();
  }, []);

  const triggerReplayWinWave = useCallback(() => {
    const current = gameStateRef.current;
    const solvedMoves = Math.max(current.moves, current.stage.solutionPath.length - 1);
    const starsEarned = calculateGridLockStars(solvedMoves, current.stage.parMoves, current.hintsUsed);
    const wonState: GridLockState = {
      ...current,
      path: [...current.stage.solutionPath],
      moves: solvedMoves,
      nextCheckpointOrder: current.stage.checkpoints.length + 1,
      status: 'won',
      starsEarned,
    };
    const nonce = nextNonce();
    setSimulatedStall(false);
    setHint(null);
    setGameState(wonState);
    setWinWaveNonce(nonce);
    setShowVictoryCard(true);
    setCue({
      tone: 'win',
      text: `Victory cascade triggered — ${starsEarned}/3 luminous stars, emerald-gold wave & kinetic ribbon.`,
    });
    soundEngine.playGridLockWin();
    particleSysRef.current?.resize();
    particleSysRef.current?.celebrateWin();
  }, []);

  // Keyboard navigation (Arrow/WASD, Z/U/Backspace Undo, H Hint, R Reset)
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLTextAreaElement) return;
      const key = ev.key.toLowerCase();
      const current = gameStateRef.current;
      const head = current.path[current.path.length - 1];
      if (!head) return;

      if (key === 'arrowup' || key === 'w') {
        ev.preventDefault();
        applyStepToCell(head.row - 1, head.col);
      } else if (key === 'arrowdown' || key === 's') {
        ev.preventDefault();
        applyStepToCell(head.row + 1, head.col);
      } else if (key === 'arrowleft' || key === 'a') {
        ev.preventDefault();
        applyStepToCell(head.row, head.col - 1);
      } else if (key === 'arrowright' || key === 'd') {
        ev.preventDefault();
        applyStepToCell(head.row, head.col + 1);
      } else if (key === 'z' || key === 'u' || key === 'backspace') {
        ev.preventDefault();
        handleUndo();
      } else if (key === 'h') {
        ev.preventDefault();
        handleHint();
      } else if (key === 'r') {
        ev.preventDefault();
        handleReset();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [applyStepToCell, handleHint, handleReset, handleUndo]);

  // Pointer drag-to-trace handlers
  const handleCellPointerDown = (row: number, col: number, ev: React.PointerEvent) => {
    ev.preventDefault();
    draggingRef.current = true;
    const key = coordKey(row, col);
    lastDragKeyRef.current = key;

    const current = gameStateRef.current;
    const head = current.path[current.path.length - 1];
    // Tapping the current head starts dragging without emitting a backtrack cue
    if (head && head.row === row && head.col === col) {
      return;
    }
    applyStepToCell(row, col);
  };

  const handleGridPointerMove = (ev: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const hit = document.elementFromPoint(ev.clientX, ev.clientY);
    const cellBtn = hit?.closest<HTMLElement>('[data-grid-cell]');
    if (!cellBtn) return;
    const cellKey = cellBtn.dataset.gridCell;
    if (!cellKey || cellKey === lastDragKeyRef.current) return;
    lastDragKeyRef.current = cellKey;
    const [rStr, cStr] = cellKey.split(',');
    const r = Number(rStr);
    const c = Number(cStr);
    if (!Number.isNaN(r) && !Number.isNaN(c)) {
      applyStepToCell(r, c);
    }
  };

  useEffect(() => {
    const endDrag = () => {
      draggingRef.current = false;
      lastDragKeyRef.current = null;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    return () => {
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
    };
  }, []);

  // Build path lookup map for O(1) cell rendering
  const pathIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    gameState.path.forEach((coord, idx) => {
      map.set(coordKey(coord.row, coord.col), idx);
    });
    return map;
  }, [gameState.path]);

  // Compute 3-pass glowing SVG conduit connecting visited tile centers
  const conduitSvg = useMemo(() => {
    const { rows, cols } = gameState.stage;
    return renderLuminousEnergyConduitSvg({
      cols,
      rows,
      points: gameState.path,
      won: gameState.status === 'won',
    });
  }, [gameState.path, gameState.stage, gameState.status]);

  const victoryStarsSvg = useMemo(
    () => renderLuminousRatingStars(gameState.starsEarned || 3, 3, `gl-win-${winWaveNonce}`, !reducedMotion),
    [gameState.starsEarned, winWaveNonce, reducedMotion],
  );

  const isLight = theme === 'light';
  const checkpointsLocked = Math.min(gameState.stage.checkpoints.length, gameState.nextCheckpointOrder - 1);
  const isStalled = gameState.status === 'stalled' || simulatedStall;

  // Theme-adaptive surface classes (strictly matching Luminous Cosmic Dark & Daylight Paper Light)
  const shellText = isLight ? 'text-[#0E172A]' : 'text-[#F5F9FF]';
  const mutedText = isLight ? 'text-[#52607A]' : 'text-[#9CB0D9]';
  const panelSurface = isLight
    ? 'bg-white/95 border border-slate-200/90 shadow-[0_12px_30px_rgba(14,23,42,0.08)]'
    : 'bg-[#0F1733]/92 border border-white/10 shadow-[0_16px_38px_rgba(2,6,23,0.45)]';
  const insetSurface = isLight
    ? 'bg-[#EEF2FA] border border-slate-200/90'
    : 'bg-[#080F26]/85 border border-white/10';
  const subtleBtn = isLight
    ? 'bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 shadow-xs'
    : 'bg-white/5 hover:bg-white/10 text-slate-100 border border-white/12';

  const cueAccentClass: Record<CueTone, string> = {
    neutral: isLight
      ? 'bg-slate-100/90 border-slate-200 text-slate-700'
      : 'bg-[#0E1736]/90 border-white/10 text-slate-200',
    step: isLight
      ? 'bg-sky-50 border-sky-200 text-sky-900'
      : 'bg-cyan-500/10 border-cyan-400/30 text-cyan-100',
    checkpoint: isLight
      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
      : 'bg-emerald-500/12 border-emerald-400/35 text-emerald-100',
    blocked: isLight
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : 'bg-rose-500/12 border-rose-400/35 text-rose-100',
    stalled: isLight
      ? 'bg-amber-50 border-amber-300 text-amber-950'
      : 'bg-amber-500/14 border-amber-400/40 text-amber-100',
    hint: isLight
      ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
      : 'bg-indigo-500/14 border-cyan-400/35 text-cyan-100',
    win: isLight
      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
      : 'bg-emerald-500/16 border-emerald-400/45 text-emerald-100',
  };

  return (
    <div
      className={`gp-luminous-shell min-h-screen w-full transition-colors duration-200 ${shellText}`}
      data-luminous-theme={theme}
      data-reduced-motion={reducedMotion ? 'true' : 'false'}
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      {/* Top Studio Bar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-md border-b transition-colors ${
          isLight
            ? 'bg-[#F4F6FA]/90 border-slate-200/90'
            : 'bg-[#070B1E]/88 border-white/10'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Back + Official 3D Icon + Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arcade Hub</span>
            </button>

            <div className="flex items-center gap-2.5 pl-1 min-w-0">
              <div
                className="w-9 h-9 rounded-xl overflow-hidden shrink-0 shadow-[0_6px_18px_rgba(8,188,235,0.28)]"
                dangerouslySetInnerHTML={{ __html: gridLockIconSvg }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1
                    className="text-base sm:text-lg font-extrabold tracking-tight leading-none truncate m-0"
                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                  >
                    GridLock
                  </h1>
                  <span
                    className={`text-[10px] font-medium uppercase tracking-wider whitespace-nowrap ${
                      isLight ? 'text-sky-700' : 'text-cyan-300'
                    }`}
                    style={{ fontFamily: "'DM Mono', monospace" }}
                  >
                    Luminous Lab Pilot
                  </span>
                </div>
                <p className={`text-[11px] m-0 mt-0.5 truncate hidden sm:block ${mutedText}`}>
                  Sculpted 2.5D Icon-to-Stage &amp; Motion Choreography Showcase
                </p>
              </div>
            </div>
          </div>

          {/* Center: Stage Selector */}
          <div
            className={`inline-flex items-center rounded-xl p-1 ${
              isLight ? 'bg-slate-200/75 border border-slate-300/80' : 'bg-[#0C1430] border border-white/10'
            }`}
            role="group"
            aria-label="GridLock Stage Selector"
          >
            {GRIDLOCK_STAGES.map((stage) => {
              const active = stage.id === stageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => selectStage(stage.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? isLight
                        ? 'bg-white text-sky-700 shadow-xs'
                        : 'bg-gradient-to-b from-[#1A2B5E] to-[#111C42] text-cyan-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                      : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {stage.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Right: Theme, Reduced Motion, Audio */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${subtleBtn}`}
              title="Toggle Cosmic Dark / Daylight Paper theme"
            >
              {isLight ? <Moon className="w-3.5 h-3.5 text-indigo-600" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
              <span className="hidden sm:inline">{isLight ? 'Daylight' : 'Cosmic Dark'}</span>
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion((prev) => !prev)}
              aria-pressed={reducedMotion}
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                reducedMotion
                  ? isLight
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-amber-500/18 text-amber-200 border border-amber-400/40'
                  : subtleBtn
              }`}
              title="Toggle Reduced Motion audit mode"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer ${subtleBtn}`}
              title={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-cyan-400" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Two-Column Workspace */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-5 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT / PRIMARY FOCAL ANCHOR: Live Playable GridLock Luminous Stage */}
          <section className="lg:col-span-7 flex flex-col gap-3.5">
            {/* Unboxed Zero-Pill Tabular Telemetry Strip */}
            <div
              className={`flex flex-wrap items-center justify-between gap-x-5 gap-y-2 px-1 pb-2 border-b ${
                isLight ? 'border-slate-200/90' : 'border-white/10'
              }`}
              style={{ fontFamily: "'DM Mono', monospace" }}
            >
              <div className="flex items-center gap-4 sm:gap-6 tabular-nums text-xs">
                <div>
                  <span className={`block text-[10px] uppercase tracking-widest ${mutedText}`}>Cells</span>
                  <strong className="text-sm sm:text-base font-medium">
                    {gameState.path.length}
                    <span className={`text-xs ${mutedText}`}>/{gameState.playableCount}</span>
                  </strong>
                </div>
                <div className={`h-6 w-px ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                <div>
                  <span className={`block text-[10px] uppercase tracking-widest ${mutedText}`}>Checkpoints</span>
                  <strong className="text-sm sm:text-base font-medium">
                    {checkpointsLocked}
                    <span className={`text-xs ${mutedText}`}>/{gameState.stage.checkpoints.length}</span>
                  </strong>
                </div>
                <div className={`h-6 w-px ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                <div>
                  <span className={`block text-[10px] uppercase tracking-widest ${mutedText}`}>Moves</span>
                  <strong className="text-sm sm:text-base font-medium">
                    {gameState.moves}
                    <span className={`text-xs ${mutedText}`}> (par {gameState.stage.parMoves})</span>
                  </strong>
                </div>
                <div className={`h-6 w-px ${isLight ? 'bg-slate-200' : 'bg-white/10'}`} />
                <div>
                  <span className={`block text-[10px] uppercase tracking-widest ${mutedText}`}>Time</span>
                  <strong className="text-sm sm:text-base font-medium">{formatClock(elapsedSec)}</strong>
                </div>
              </div>

              <div className="text-[11px] uppercase tracking-wider font-medium">
                {gameState.status === 'won' ? (
                  <span className="text-emerald-400">Circuit Locked</span>
                ) : isStalled ? (
                  <span className="text-amber-400">Dead End</span>
                ) : (
                  <span className={isLight ? 'text-sky-700' : 'text-cyan-300'}>
                    Target Node #{gameState.nextCheckpointOrder}
                  </span>
                )}
              </div>
            </div>

            {/* Chamfered Sapphire Luminous Board */}
            <div
              className="gp-luminous-board relative mx-auto w-full max-w-[540px]"
              data-luminous-stage="true"
              data-frame-archetype="chamfered-sapphire"
            >
              <div className="gp-luminous-board-inner relative" data-luminous-stage="true">
                {/* Victory Kinetic Ribbon Sweep (Cyan -> Violet -> Gold) */}
                {gameState.status === 'won' && (
                  <div
                    key={`ribbon-${winWaveNonce}`}
                    className="gp-victory-ribbon"
                    dangerouslySetInnerHTML={{ __html: kineticRibbonSvg }}
                    aria-hidden="true"
                  />
                )}

                {/* Playable Grid Stage + Synchronized Conduit & Canvas FX Layers */}
                <div
                  ref={gridRef}
                  onPointerMove={handleGridPointerMove}
                  className="relative aspect-square w-full select-none touch-none"
                >
                  {/* Layer 2: 3-Pass Glowing Energy Conduit SVG */}
                  {gameState.path.length > 1 && (
                    <div
                      className="pointer-events-none absolute inset-0 z-10"
                      dangerouslySetInnerHTML={{ __html: conduitSvg }}
                      aria-hidden="true"
                    />
                  )}

                  {/* Layer 1: Sculpted 2.5D Luminous Tiles */}
                  <div
                    className="relative z-10 grid h-full w-full"
                    style={{
                      gridTemplateColumns: `repeat(${gameState.stage.cols}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${gameState.stage.rows}, minmax(0, 1fr))`,
                      gap: gameState.stage.cols >= 6 ? '7px' : '10px',
                    }}
                    role="grid"
                    aria-label={`GridLock ${gameState.stage.name} puzzle grid`}
                  >
                    {Array.from({ length: gameState.stage.rows }).map((_, r) =>
                      Array.from({ length: gameState.stage.cols }).map((__, c) => {
                        const key = coordKey(r, c);
                        const wall = isWallCell(gameState.stage, r, c);
                        const cpOrder = getCheckpointOrder(gameState.stage, r, c);
                        const pathIdx = pathIndexMap.get(key);
                        const visited = pathIdx !== undefined;
                        const isHead = visited && pathIdx === gameState.path.length - 1;
                        const isNextTargetCp = cpOrder !== null && cpOrder === gameState.nextCheckpointOrder && !visited;
                        const isHintCell = hint !== null && hint.cell.row === r && hint.cell.col === c;

                        let role: LuminousMaterialRole | 'obsidian-wall' = 'recessed-well';
                        if (wall) {
                          role = 'obsidian-wall';
                        } else if (visited && cpOrder !== null) {
                          role = 'emerald';
                        } else if (visited) {
                          role = gameState.status === 'won' ? 'emerald' : 'cyan';
                        } else if (cpOrder !== null) {
                          role = 'gold';
                        }

                        const animClasses: string[] = [];
                        if (stepAnim?.key === key) animClasses.push('gp-anim-step');
                        if (checkpointAnim?.key === key) animClasses.push('gp-anim-checkpoint');
                        if (recoilAnim?.key === key) animClasses.push('gp-anim-recoil');
                        if (isHintCell) animClasses.push('gp-anim-hint');
                        if (isHead && isStalled) animClasses.push('gp-anim-stall');
                        if (gameState.status === 'won' && visited) animClasses.push('gp-anim-win');

                        const waveDelay =
                          gameState.status === 'won' && visited && !reducedMotion
                            ? `${Math.min(pathIdx * 36, 920)}ms`
                            : '0ms';

                        const ariaLabel = wall
                          ? `Row ${r + 1} Column ${c + 1}, obsidian barrier`
                          : cpOrder !== null
                            ? `Row ${r + 1} Column ${c + 1}, Checkpoint ${cpOrder}, ${visited ? 'locked' : 'unreached'}`
                            : `Row ${r + 1} Column ${c + 1}, ${isHead ? 'active circuit head' : visited ? `visited step ${pathIdx + 1}` : 'open recessed tile'}`;

                        return (
                          <button
                            key={`${key}-${recoilAnim?.key === key ? recoilAnim.nonce : 0}-${stepAnim?.key === key ? stepAnim.nonce : 0}-${checkpointAnim?.key === key ? checkpointAnim.nonce : 0}-${gameState.status === 'won' ? winWaveNonce : 0}`}
                            type="button"
                            data-grid-cell={key}
                            data-role={role}
                            data-current={isHead ? 'true' : undefined}
                            disabled={false}
                            aria-label={ariaLabel}
                            onPointerDown={(ev) => handleCellPointerDown(r, c, ev)}
                            style={
                              {
                                '--gp-wave-delay': waveDelay,
                              } as React.CSSProperties
                            }
                            className={`gp-luminous-tile relative flex items-center justify-center min-h-[44px] min-w-[44px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${animClasses.join(' ')}`}
                          >
                            {/* Volumetric Cyan Lock-In Beam above Active Head Cube (mirrors GridLock 3D icon) */}
                            {isHead && gameState.status !== 'won' && (
                              <span className="gp-head-beam" aria-hidden="true" />
                            )}

                            {/* Next-checkpoint subtle target frame */}
                            {isNextTargetCp && (
                              <span
                                className="pointer-events-none absolute inset-1 rounded-lg border border-white/60"
                                aria-hidden="true"
                              />
                            )}

                            {/* Tile Content */}
                            {wall ? (
                              <span
                                className="text-xs font-bold tracking-widest opacity-45 select-none"
                                aria-hidden="true"
                              >
                                ╳
                              </span>
                            ) : isHead ? (
                              <span className="relative z-10 flex flex-col items-center justify-center">
                                {cpOrder !== null ? (
                                  <span
                                    className="text-base sm:text-xl font-extrabold leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
                                    style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                                  >
                                    {cpOrder}
                                  </span>
                                ) : (
                                  <span
                                    className="w-6 h-7 sm:w-7 sm:h-8 flex items-center justify-center drop-shadow-[0_2px_6px_rgba(8,188,235,0.55)]"
                                    dangerouslySetInnerHTML={{ __html: keyholeSvg }}
                                    aria-hidden="true"
                                  />
                                )}
                              </span>
                            ) : cpOrder !== null ? (
                              <span className="relative z-10 flex flex-col items-center justify-center">
                                <span
                                  className="text-base sm:text-xl font-extrabold leading-none"
                                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                                >
                                  {cpOrder}
                                </span>
                                {visited && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider opacity-90 leading-none mt-0.5">
                                    ✓
                                  </span>
                                )}
                              </span>
                            ) : visited ? (
                              <span
                                className="relative z-10 text-[11px] font-medium tabular-nums opacity-80"
                                style={{ fontFamily: "'DM Mono', monospace" }}
                              >
                                {pathIdx + 1}
                              </span>
                            ) : isHintCell ? (
                              <span
                                className="relative z-10 w-5 h-5 flex items-center justify-center"
                                dangerouslySetInnerHTML={{ __html: flareBadgeSvg }}
                                aria-hidden="true"
                              />
                            ) : (
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  isLight ? 'bg-slate-400/55' : 'bg-cyan-300/25'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        );
                      }),
                    )}
                  </div>

                  {/* Layer 4: 60fps Mobile-Safe Luminous Canvas Particle Overlay */}
                  <canvas
                    ref={fxCanvasRef}
                    className="pointer-events-none absolute inset-0 z-20 h-full w-full"
                    aria-hidden="true"
                  />

                  {/* Luminous Victory Overlay */}
                  {gameState.status === 'won' && showVictoryCard && (
                    <div
                      className={`absolute inset-0 z-30 flex items-center justify-center p-4 rounded-2xl backdrop-blur-sm ${
                        isLight ? 'bg-[#F4F6FA]/75' : 'bg-[#060B1D]/76'
                      }`}
                    >
                      <div
                        className={`w-full max-w-[330px] rounded-2xl p-5 text-center ${
                          isLight
                            ? 'bg-white border border-emerald-200 shadow-[0_20px_48px_rgba(14,23,42,0.18)]'
                            : 'bg-gradient-to-b from-[#132046] to-[#0B122C] border border-emerald-400/35 shadow-[0_22px_52px_rgba(2,6,23,0.7)]'
                        }`}
                      >
                        <div className="flex justify-center mb-2" dangerouslySetInnerHTML={{ __html: victoryStarsSvg }} />
                        <h2
                          className="text-xl font-extrabold tracking-tight m-0"
                          style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                        >
                          Circuit Locked!
                        </h2>
                        <p className={`text-xs mt-1 mb-4 ${mutedText}`}>
                          {gameState.stage.name} sealed with full luminous continuity.
                        </p>

                        <div
                          className={`grid grid-cols-3 gap-2 rounded-xl p-2.5 mb-4 tabular-nums text-xs ${insetSurface}`}
                          style={{ fontFamily: "'DM Mono', monospace" }}
                        >
                          <div>
                            <span className={`block text-[10px] uppercase ${mutedText}`}>Moves</span>
                            <strong>{gameState.moves}</strong>
                          </div>
                          <div>
                            <span className={`block text-[10px] uppercase ${mutedText}`}>Time</span>
                            <strong>{formatClock(elapsedSec)}</strong>
                          </div>
                          <div>
                            <span className={`block text-[10px] uppercase ${mutedText}`}>Hints</span>
                            <strong>{gameState.hintsUsed}</strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleReset}
                            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap ${subtleBtn}`}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Replay</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleNextStage}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-[#05231B] bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#059669] shadow-[0_6px_18px_rgba(16,185,129,0.38)] hover:brightness-105 cursor-pointer whitespace-nowrap"
                          >
                            <span>Next Stage</span>
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setShowVictoryCard(false)}
                          className={`mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${mutedText} hover:underline`}
                        >
                          <Eye className="w-3 h-3" />
                          <span>Inspect locked board</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Non-Hue Feedback Cue Banner */}
            <div
              role="status"
              aria-live="polite"
              className={`mx-auto w-full max-w-[540px] rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs font-medium transition-colors ${cueAccentClass[cue.tone]}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {cue.tone === 'win' || cue.tone === 'checkpoint' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : cue.tone === 'blocked' ? (
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                ) : cue.tone === 'stalled' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                ) : cue.tone === 'hint' ? (
                  <Lightbulb className="w-4 h-4 shrink-0 text-cyan-400" />
                ) : (
                  <Zap className="w-4 h-4 shrink-0 text-cyan-400" />
                )}
                <span className="leading-snug">{cue.text}</span>
              </div>

              {gameState.status === 'won' && !showVictoryCard && (
                <button
                  type="button"
                  onClick={() => setShowVictoryCard(true)}
                  className="text-[11px] font-bold underline whitespace-nowrap cursor-pointer"
                >
                  Summary
                </button>
              )}
            </div>

            {/* Stage Action Controls */}
            <div className="mx-auto w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={gameState.path.length <= 1 || gameState.status === 'won'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${subtleBtn}`}
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Undo</span>
                </button>

                <button
                  type="button"
                  onClick={handleHint}
                  disabled={gameState.status === 'won'}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                    isLight
                      ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200'
                      : 'bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                  }`}
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>Hint</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${subtleBtn}`}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleNextStage}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-[#051829] bg-gradient-to-b from-[#67F6FF] via-[#08BCEB] to-[#1769F5] shadow-[0_6px_18px_rgba(8,188,235,0.34)] hover:brightness-105 transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Next Stage</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </section>

          {/* RIGHT COMPANION COLUMN: Official Icon Parity + Live Choreography Inspector */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            {/* Card 1: Icon-to-Stage DNA & Live 2.5D Material Swatches */}
            <div className={`rounded-2xl p-4 sm:p-5 ${panelSurface}`}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2
                  className="text-sm sm:text-base font-extrabold tracking-tight m-0"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Icon-to-Stage DNA
                </h2>
                <span
                  className={`text-[10px] uppercase tracking-widest ${mutedText}`}
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Pilot Contract
                </span>
              </div>

              <div className={`rounded-xl p-3.5 flex items-center gap-3.5 mb-3.5 ${insetSurface}`}>
                <div
                  className="w-20 h-20 rounded-2xl overflow-hidden shrink-0 shadow-[0_10px_26px_rgba(8,188,235,0.32)]"
                  dangerouslySetInnerHTML={{ __html: gridLockIconSvg }}
                  aria-label="Official GridLock 3D Studio Icon"
                />
                <div className="min-w-0">
                  <p className={`text-xs leading-relaxed m-0 mb-2 ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                    {gridLockContract.signatureMotif}
                  </p>
                  <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                    {gridLockContract.iconPalette.map((hex) => (
                      <span
                        key={hex}
                        className={`inline-flex items-center gap-1 text-[10px] ${mutedText}`}
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-xs inline-block shadow-xs"
                          style={{ backgroundColor: hex }}
                        />
                        {hex}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live 2.5D Material Swatch Strip */}
              <div>
                <div
                  className={`text-[10px] uppercase tracking-widest mb-2 ${mutedText}`}
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Live 2.5D Extruded Tile Materials ({isLight ? 'Daylight' : 'Cosmic Dark'})
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {SWATCH_ROLES.map((sw) => (
                    <div key={sw.role} className="flex flex-col items-center gap-1">
                      <div
                        className="gp-luminous-tile w-full aspect-square flex items-center justify-center text-xs font-extrabold"
                        data-role={sw.role}
                      >
                        <span>{sw.glyph}</span>
                      </div>
                      <span
                        className={`text-[10px] ${mutedText}`}
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        {sw.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Card 2: Interactive Choreography Test Deck */}
            <div className={`rounded-2xl p-4 sm:p-5 ${panelSurface}`}>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2
                  className="text-sm sm:text-base font-extrabold tracking-tight m-0"
                  style={{ fontFamily: "'Bricolage Grotesque', sans-serif" }}
                >
                  Motion Choreography Deck
                </h2>
                <span
                  className={`text-[10px] uppercase tracking-widest ${isLight ? 'text-sky-700' : 'text-cyan-300'}`}
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  Live Triggers
                </span>
              </div>
              <p className={`text-xs m-0 mb-3 ${mutedText}`}>
                Trigger every required gameplay animation, star-flare particle burst, and ear-safe audio cue directly on the live board.
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={triggerTestStep}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isLight
                      ? 'bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200'
                      : 'bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-200 border border-cyan-400/30'
                  }`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Step Lock</span>
                </button>

                <button
                  type="button"
                  onClick={triggerTestCheckpointFlare}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isLight
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                      : 'bg-amber-500/14 hover:bg-amber-500/22 text-amber-200 border border-amber-400/35'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Checkpoint Flare</span>
                </button>

                <button
                  type="button"
                  onClick={triggerTestBlockedRecoil}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    isLight
                      ? 'bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200'
                      : 'bg-rose-500/12 hover:bg-rose-500/20 text-rose-200 border border-rose-400/35'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Blocked Recoil</span>
                </button>

                <button
                  type="button"
                  onClick={triggerTestDeadEndStall}
                  className={`inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${subtleBtn}`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Dead-End Stall</span>
                </button>

                <button
                  type="button"
                  onClick={triggerReplayWinWave}
                  className="col-span-2 sm:col-span-1 lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-bold text-[#05231B] bg-gradient-to-b from-[#6EE7B7] via-[#10B981] to-[#059669] shadow-[0_6px_18px_rgba(16,185,129,0.3)] hover:brightness-105 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Replay Full Win Celebration Wave</span>
                </button>
              </div>
            </div>

            {/* Card 3: Contract Spec & 14-Gate Verification Rubric */}
            <div className={`rounded-2xl p-4 sm:p-5 ${panelSurface}`}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div
                  className={`inline-flex items-center rounded-lg p-0.5 ${
                    isLight ? 'bg-slate-200/75' : 'bg-[#080F26] border border-white/10'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setAuditTab('choreography')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      auditTab === 'choreography'
                        ? isLight
                          ? 'bg-white text-sky-700 shadow-xs'
                          : 'bg-[#172552] text-cyan-200'
                        : mutedText
                    }`}
                  >
                    5 Cue Contracts
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuditTab('gates')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                      auditTab === 'gates'
                        ? isLight
                          ? 'bg-white text-sky-700 shadow-xs'
                          : 'bg-[#172552] text-cyan-200'
                        : mutedText
                    }`}
                  >
                    14 Parity Gates
                  </button>
                </div>

                <span
                  className="text-[11px] font-medium text-emerald-400 tabular-nums"
                  style={{ fontFamily: "'DM Mono', monospace" }}
                >
                  14/14 Pass
                </span>
              </div>

              {auditTab === 'choreography' ? (
                <dl className="space-y-2 m-0 text-xs">
                  {[
                    { label: 'On Move', color: 'text-cyan-400', text: gridLockContract.choreography.onMove },
                    {
                      label: 'Checkpoint Lock',
                      color: 'text-amber-400',
                      text: gridLockContract.choreography.onCheckpointOrMatch,
                    },
                    { label: 'Blocked / Invalid', color: 'text-rose-400', text: gridLockContract.choreography.onInvalid },
                    { label: 'Win Celebration', color: 'text-emerald-400', text: gridLockContract.choreography.onWin },
                    { label: 'Dead-End / Stall', color: 'text-violet-400', text: gridLockContract.choreography.onLose },
                  ].map((item) => (
                    <div key={item.label} className={`rounded-xl p-2.5 ${insetSurface}`}>
                      <dt
                        className={`text-[10px] font-bold uppercase tracking-wider mb-0.5 ${item.color}`}
                        style={{ fontFamily: "'DM Mono', monospace" }}
                      >
                        {item.label}
                      </dt>
                      <dd className={`m-0 leading-snug ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                        {item.text}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <ul className="space-y-1.5 m-0 p-0 list-none max-h-[290px] overflow-y-auto pr-1">
                  {LUMINOUS_PARITY_GATES.map((gate) => (
                    <li
                      key={gate.id}
                      className={`flex items-start gap-2 rounded-lg px-2.5 py-2 text-[11px] ${insetSurface}`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-semibold">{gate.id}. {gate.label}</span>
                        <span className={`block text-[10px] leading-snug mt-0.5 ${mutedText}`}>
                          {gate.detail}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
};

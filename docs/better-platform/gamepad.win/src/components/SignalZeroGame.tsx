import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../game/audio';
import { getDailyNumber, getTodayUTCDateString, hashString } from '../game/prng';
import { generateSignalBoard, SignalBoard, SignalTile, traceSignalBoard } from '../game/signalGenerator';
import { DuelChallenge, GameMode, GameState, RunStats } from '../game/types';

export interface SignalHudSnapshot {
  score: number;
  boardsCleared: number;
  stageNumber: number;
  totalDailyStages: number;
  movesThisBoard: number;
  parMoves: number;
  timeLeft: number | null;
  elapsedSeconds: number;
  boostUsed: boolean;
  duelBeatNotified: boolean;
}

interface SignalZeroGameProps {
  mode: GameMode;
  gameState: GameState;
  duelChallenge: DuelChallenge | null;
  runNonce: number;
  boardSkin?: string;
  reviveSignalNonce?: number;
  boostSignalNonce?: number;
  onHudUpdate: (hud: SignalHudSnapshot) => void;
  onGameOver: (stats: RunStats) => void;
}

const DAILY_TOTAL_STAGES = 5;
const BLITZ_START_SECONDS = 60;

export function SignalZeroGame({
  mode,
  gameState,
  duelChallenge,
  runNonce,
  boardSkin = 'slate',
  reviveSignalNonce = 0,
  boostSignalNonce = 0,
  onHudUpdate,
  onGameOver,
}: SignalZeroGameProps) {
  const dailyDate = useMemo(() => getTodayUTCDateString(), []);
  const dailyNumber = useMemo(() => getDailyNumber(dailyDate), [dailyDate]);

  const seed = useMemo(() => {
    if (duelChallenge) return duelChallenge.seed;
    if (mode === 'daily') return hashString(`signal-zero-daily-${dailyDate}`);
    return Math.floor(100000 + Math.random() * 899999999);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, duelChallenge, dailyDate, runNonce]);

  const [stageNumber, setStageNumber] = useState(1);
  const [board, setBoard] = useState<SignalBoard>(() => generateSignalBoard(seed, 1));
  const [score, setScore] = useState(0);
  const [boardsCleared, setBoardsCleared] = useState(0);
  const [movesThisBoard, setMovesThisBoard] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(mode === 'daily' ? null : BLITZ_START_SECONDS);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [solvingFlash, setSolvingFlash] = useState(false);
  const [duelBeatNotified, setDuelBeatNotified] = useState(false);
  const [boostUsed, setBoostUsed] = useState(false);
  const [hintTileKey, setHintTileKey] = useState<string | null>(null);

  const onHudUpdateRef = useRef(onHudUpdate);
  const onGameOverRef = useRef(onGameOver);
  onHudUpdateRef.current = onHudUpdate;
  onGameOverRef.current = onGameOver;

  const solveTimeoutRef = useRef<number | null>(null);
  const solvingLockRef = useRef(false);
  const prevLitCountRef = useRef(0);
  const finishedRef = useRef(false);
  const reviveUsedRef = useRef(false);
  const justRevivedRef = useRef(false);
  const prevReviveNonceRef = useRef(reviveSignalNonce);
  const prevBoostNonceRef = useRef(boostSignalNonce);

  const stageNumberRef = useRef(stageNumber);
  const boardRef = useRef(board);
  const scoreRef = useRef(0);
  const boardsClearedRef = useRef(0);
  const movesThisBoardRef = useRef(0);
  const totalMovesRef = useRef(0);
  const totalParRef = useRef(0);
  const signalLogRef = useRef<string[]>([]);
  const elapsedSecondsRef = useRef(0);
  const boardStartElapsedRef = useRef(0);
  const duelBeatNotifiedRef = useRef(false);

  const clearSolveTimeout = useCallback(() => {
    if (solveTimeoutRef.current !== null) {
      window.clearTimeout(solveTimeoutRef.current);
      solveTimeoutRef.current = null;
    }
  }, []);

  // Reset run state whenever seed / mode / runNonce changes (and clean up timers on unmount)
  useEffect(() => {
    clearSolveTimeout();
    solvingLockRef.current = false;
    finishedRef.current = false;
    reviveUsedRef.current = false;
    justRevivedRef.current = false;
    prevLitCountRef.current = 0;

    const initialBoard = generateSignalBoard(seed, 1);
    stageNumberRef.current = 1;
    boardRef.current = initialBoard;
    scoreRef.current = 0;
    boardsClearedRef.current = 0;
    movesThisBoardRef.current = 0;
    totalMovesRef.current = 0;
    totalParRef.current = 0;
    signalLogRef.current = [];
    elapsedSecondsRef.current = 0;
    boardStartElapsedRef.current = 0;
    duelBeatNotifiedRef.current = false;

    setStageNumber(1);
    setBoard(initialBoard);
    setScore(0);
    setBoardsCleared(0);
    setMovesThisBoard(0);
    setTimeLeft(mode === 'daily' ? null : BLITZ_START_SECONDS);
    setElapsedSeconds(0);
    setSolvingFlash(false);
    setDuelBeatNotified(false);
    setBoostUsed(false);
    setHintTileKey(null);

    return () => {
      clearSolveTimeout();
    };
  }, [seed, mode, runNonce, clearSolveTimeout]);

  const trace = useMemo(() => traceSignalBoard(board), [board]);

  const finishGame = useCallback(
    (reason: 'complete' | 'timeup') => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      clearSolveTimeout();
      onGameOverRef.current({
        game: 'signal',
        mode,
        seed,
        dailyNumber,
        dailyDate,
        score: scoreRef.current,
        planetsReached: 0,
        perfectSnaps: 0,
        grazes: 0,
        maxStreak: 1,
        flightLog: [],
        failureReason: reason,
        boardsCleared: boardsClearedRef.current,
        movesUsed: totalMovesRef.current,
        parMoves: totalParRef.current,
        elapsedSeconds: Math.round(elapsedSecondsRef.current),
        signalLog: signalLogRef.current,
        canRevive: mode === 'endless' && !reviveUsedRef.current,
        isNewBest: false,
        duelChallenge,
      });
    },
    [clearSolveTimeout, dailyDate, dailyNumber, duelChallenge, mode, seed]
  );

  // Endless Revive: +15s surge
  useEffect(() => {
    if (reviveSignalNonce === prevReviveNonceRef.current) return;
    prevReviveNonceRef.current = reviveSignalNonce;
    if (mode !== 'endless' || reviveUsedRef.current) return;
    reviveUsedRef.current = true;
    justRevivedRef.current = true;
    finishedRef.current = false;
    setTimeLeft(15);
    soundEngine.playSignalSolved();
  }, [reviveSignalNonce, mode]);

  // Endless Pulse Hint boost: evaluate single-tile move that maximizes lit beam / receivers
  useEffect(() => {
    if (boostSignalNonce === prevBoostNonceRef.current) return;
    prevBoostNonceRef.current = boostSignalNonce;
    if (mode !== 'endless' || boostUsed || finishedRef.current || solvingLockRef.current) return;

    const currentBoard = boardRef.current;
    const baseTrace = traceSignalBoard(currentBoard);
    let bestTile: { r: number; c: number; score: number } | null = null;

    for (let r = 0; r < currentBoard.tiles.length; r++) {
      for (let c = 0; c < currentBoard.tiles[r].length; c++) {
        const cell = currentBoard.tiles[r][c];
        if (cell.kind !== 'mirror' && cell.kind !== 'splitter' && cell.kind !== 'elbow') continue;
        const mod = cell.kind === 'elbow' ? 4 : 2;
        const nextRot = (cell.rot + 1) % mod;
        const testTiles = currentBoard.tiles.map((row, rIdx) =>
          row.map((t, cIdx) => (rIdx === r && cIdx === c ? { ...t, rot: nextRot } : t))
        );
        const testTrace = traceSignalBoard({ ...currentBoard, tiles: testTiles });
        const metric =
          (testTrace.solved ? 1000 : 0) +
          testTrace.litReceivers.size * 50 +
          testTrace.litTileKeys.size * 3;
        const baseMetric =
          baseTrace.litReceivers.size * 50 + baseTrace.litTileKeys.size * 3;
        if (!bestTile || metric > bestTile.score) {
          bestTile = { r, c, score: metric - baseMetric };
        }
      }
    }

    setBoostUsed(true);
    if (bestTile) {
      const target = currentBoard.tiles[bestTile.r][bestTile.c];
      const mod = target.kind === 'elbow' ? 4 : 2;
      const nextTiles = currentBoard.tiles.map((row, rIdx) =>
        row.map((t, cIdx) =>
          rIdx === bestTile!.r && cIdx === bestTile!.c ? { ...t, rot: (t.rot + 1) % mod } : t
        )
      );
      const nextBoard: SignalBoard = { ...currentBoard, tiles: nextTiles };
      boardRef.current = nextBoard;
      setBoard(nextBoard);
      setHintTileKey(`${bestTile.r},${bestTile.c}`);
      soundEngine.playSignalReceiverLit();
      window.setTimeout(() => setHintTileKey(null), 1100);
    }
  }, [boostSignalNonce, boostUsed, mode]);

  // Timer tick (counts up in Daily, counts down in Blitz / Duel)
  useEffect(() => {
    if (gameState !== 'PLAYING' || finishedRef.current) return;
    const interval = window.setInterval(() => {
      elapsedSecondsRef.current += 0.2;
      setElapsedSeconds(elapsedSecondsRef.current);
      if (mode !== 'daily') {
        setTimeLeft((prev) => {
          if (prev === null) return null;
          return Math.max(0, prev - 0.2);
        });
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [gameState, mode]);

  // Detect Blitz time expiration
  useEffect(() => {
    if (justRevivedRef.current) {
      if (timeLeft !== null && timeLeft > 0) {
        justRevivedRef.current = false;
      }
      return;
    }
    if (mode !== 'daily' && timeLeft !== null && timeLeft <= 0 && !finishedRef.current && gameState === 'PLAYING') {
      soundEngine.playCrash();
      finishGame('timeup');
    }
  }, [mode, timeLeft, gameState, finishGame]);

  // Emit HUD snapshot
  useEffect(() => {
    onHudUpdateRef.current({
      score,
      boardsCleared,
      stageNumber,
      totalDailyStages: DAILY_TOTAL_STAGES,
      movesThisBoard,
      parMoves: board.parMoves,
      timeLeft,
      elapsedSeconds: Math.floor(elapsedSeconds),
      boostUsed,
      duelBeatNotified,
    });
  }, [
    score,
    boardsCleared,
    stageNumber,
    movesThisBoard,
    board.parMoves,
    timeLeft,
    elapsedSeconds,
    boostUsed,
    duelBeatNotified,
  ]);

  // Play receiver lit ping when new receiver turns on
  useEffect(() => {
    const litCount = trace.litReceivers.size;
    if (litCount > prevLitCountRef.current && !trace.solved) {
      soundEngine.playSignalReceiverLit();
    }
    prevLitCountRef.current = litCount;
  }, [trace.litReceivers.size, trace.solved]);

  // Handle board solve without cancelling the 380ms transition timeout on re-renders
  useEffect(() => {
    if (!trace.solved || solvingLockRef.current || gameState !== 'PLAYING' || finishedRef.current) return;

    solvingLockRef.current = true;
    setSolvingFlash(true);
    soundEngine.playSignalSolved();

    const boardTime = Math.max(1, elapsedSecondsRef.current - boardStartElapsedRef.current);
    const boardMoves = movesThisBoardRef.current;
    const boardPar = boardRef.current.parMoves;
    const extraMoves = Math.max(0, boardMoves - boardPar);
    const parBonus = extraMoves === 0 ? 350 : Math.max(0, 220 - extraMoves * 65);
    const speedBonus = Math.max(0, Math.round(250 - boardTime * 12));
    const stagePoints = (mode === 'daily' ? 750 : 500) + parBonus + speedBonus;

    scoreRef.current += stagePoints;
    boardsClearedRef.current += 1;
    totalMovesRef.current += boardMoves;
    totalParRef.current += boardPar;
    signalLogRef.current = [...signalLogRef.current, extraMoves === 0 ? '🟩' : '🟨'];

    setScore(scoreRef.current);
    setBoardsCleared(boardsClearedRef.current);

    if (duelChallenge && !duelBeatNotifiedRef.current && scoreRef.current > duelChallenge.targetScore) {
      duelBeatNotifiedRef.current = true;
      setDuelBeatNotified(true);
      soundEngine.playDuelWin();
    }

    clearSolveTimeout();
    solveTimeoutRef.current = window.setTimeout(() => {
      solveTimeoutRef.current = null;
      if (finishedRef.current) return;

      const currentStage = stageNumberRef.current;
      if (mode === 'daily' && currentStage >= DAILY_TOTAL_STAGES) {
        finishGame('complete');
        return;
      }

      const nextStage = currentStage + 1;
      const nextBoard = generateSignalBoard(seed, nextStage);

      prevLitCountRef.current = 0;
      stageNumberRef.current = nextStage;
      boardRef.current = nextBoard;
      movesThisBoardRef.current = 0;
      boardStartElapsedRef.current = elapsedSecondsRef.current;
      solvingLockRef.current = false;

      setStageNumber(nextStage);
      setBoard(nextBoard);
      setMovesThisBoard(0);
      setSolvingFlash(false);

      if (mode !== 'daily') {
        setTimeLeft((prev) => (prev === null ? null : Math.min(75, prev + 4)));
      }
    }, 380);
  }, [trace.solved, gameState, mode, seed, duelChallenge, finishGame, clearSolveTimeout]);

  const rotateTile = (r: number, c: number) => {
    if (gameState !== 'PLAYING' || solvingLockRef.current || finishedRef.current) return;
    const currentBoard = boardRef.current;
    const target = currentBoard.tiles[r][c];
    if (target.kind !== 'mirror' && target.kind !== 'splitter' && target.kind !== 'elbow') return;

    soundEngine.unlock();
    soundEngine.playSignalRotate();

    const mod = target.kind === 'elbow' ? 4 : 2;
    const nextTiles = currentBoard.tiles.map((row, rIdx) =>
      row.map((cell, cIdx) =>
        rIdx === r && cIdx === c ? { ...cell, rot: (cell.rot + 1) % mod } : cell
      )
    );
    const nextBoard: SignalBoard = { ...currentBoard, tiles: nextTiles };
    boardRef.current = nextBoard;
    movesThisBoardRef.current += 1;

    setBoard(nextBoard);
    setMovesThisBoard(movesThisBoardRef.current);
  };

  return (
    <div className="w-full h-[100dvh] bg-[#060914] flex flex-col items-center justify-center px-4 pt-16 pb-6 select-none">
      <div className="w-full max-w-[min(92vw,430px)] space-y-3">
        {/* Compact Circuit Telemetry */}
        <div className="flex items-center justify-between text-xs text-slate-400 font-mono-tabular px-1">
          <span>
            {mode === 'daily'
              ? `Circuit ${stageNumber}/${DAILY_TOTAL_STAGES}`
              : `Circuit #${stageNumber}`}
          </span>
          <span>
            Moves {movesThisBoard} · Par {board.parMoves}
          </span>
          <span>
            Nodes {trace.litReceivers.size}/{trace.totalReceivers}
          </span>
        </div>

        {/* 6x6 Interactive Laser Grid */}
        <div
          className={`relative w-full aspect-square rounded-3xl p-2 sm:p-2.5 shadow-2xl overflow-hidden border ${
            boardSkin === 'blueprint'
              ? 'bg-[#081A33] border-sky-400/25'
              : boardSkin === 'matrix'
              ? 'bg-[#051812] border-emerald-400/25'
              : boardSkin === 'terminal'
              ? 'bg-[#191206] border-amber-400/25'
              : 'bg-[#0B1224] border-white/10'
          }`}
        >
          <div className="relative w-full h-full">
            {/* Grid Cells */}
            <div className="grid grid-cols-6 grid-rows-6 gap-1.5 w-full h-full">
              {board.tiles.map((row, r) =>
                row.map((tile, c) => {
                  const key = `${r},${c}`;
                  const isLit = trace.litTileKeys.has(key);
                  const isReceiverLit = trace.litReceivers.has(key);
                  const isInteractive =
                    tile.kind === 'mirror' || tile.kind === 'splitter' || tile.kind === 'elbow';
                  const isHinted = hintTileKey === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!isInteractive}
                      onPointerDown={(e) => {
                        if (e.button !== 0 && e.pointerType === 'mouse') return;
                        e.stopPropagation();
                        if (isInteractive) rotateTile(r, c);
                      }}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && isInteractive) {
                          e.preventDefault();
                          e.stopPropagation();
                          rotateTile(r, c);
                        }
                      }}
                      aria-label={`Row ${r + 1} Column ${c + 1} ${tile.kind}`}
                      className={`relative rounded-xl flex items-center justify-center transition-colors touch-canvas ${
                        tile.kind === 'wall'
                          ? 'bg-slate-800/90 border border-white/5 cursor-default'
                          : isInteractive
                          ? `bg-slate-900/95 hover:bg-slate-800/95 border ${
                              isHinted
                                ? 'border-cyan-300 ring-2 ring-cyan-400/60'
                                : stageNumber === 1 && movesThisBoard === 0
                                ? 'border-amber-400/70 ring-1 ring-amber-400/35'
                                : isLit
                                ? 'border-cyan-400/50'
                                : 'border-white/10'
                            } active:scale-95 cursor-pointer`
                          : 'bg-slate-950/55 border border-white/5 cursor-default'
                      }`}
                    >
                      <SignalTileGlyph tile={tile} isLit={isLit} isReceiverLit={isReceiverLit} solvedFlash={solvingFlash} />
                    </button>
                  );
                })
              )}
            </div>

            {/* Live Laser Beam SVG Overlay */}
            <svg
              viewBox="0 0 600 600"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              {trace.segments.map((seg, idx) => {
                const x1 = seg.c1 * 100 + 50;
                const y1 = seg.r1 * 100 + 50;
                const x2 = seg.c2 * 100 + 50;
                const y2 = seg.r2 * 100 + 50;
                const beamOuter = solvingFlash
                  ? 'rgba(16, 185, 129, 0.35)'
                  : boardSkin === 'matrix'
                  ? 'rgba(16, 185, 129, 0.34)'
                  : boardSkin === 'terminal'
                  ? 'rgba(245, 158, 11, 0.34)'
                  : 'rgba(34, 211, 238, 0.32)';
                const beamCore = solvingFlash
                  ? '#6EE7B7'
                  : boardSkin === 'matrix'
                  ? '#6EE7B7'
                  : boardSkin === 'terminal'
                  ? '#FDE047'
                  : '#A5F3FC';

                return (
                  <g key={`${idx}-${x1}-${y1}-${x2}-${y2}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={beamOuter}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={beamCore}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          {stageNumber === 1 && movesThisBoard === 0
            ? 'Tap glowing mirrors to bounce the cyan laser into the emerald ring.'
            : 'Tap mirrors, splitters, and prism elbows to route the beam to all receivers.'}
        </p>
      </div>
    </div>
  );
}

function SignalTileGlyph({
  tile,
  isLit,
  isReceiverLit,
  solvedFlash,
}: {
  tile: SignalTile;
  isLit: boolean;
  isReceiverLit: boolean;
  solvedFlash: boolean;
}) {
  if (tile.kind === 'empty') {
    return <span className="w-1 h-1 rounded-full bg-slate-800" />;
  }

  if (tile.kind === 'wall') {
    return (
      <svg viewBox="0 0 40 40" className="w-7 h-7" aria-hidden="true">
        <rect x="6" y="6" width="28" height="28" rx="5" fill="#1E293B" stroke="#334155" strokeWidth="2" />
        <line x1="12" y1="12" x2="28" y2="28" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        <line x1="28" y1="12" x2="12" y2="28" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (tile.kind === 'emitter') {
    // rot: 0 Up, 1 Right, 2 Down, 3 Left -> SVG base faces Up (-90deg from +X), so rotate rot*90deg
    return (
      <svg
        viewBox="0 0 40 40"
        className="w-8 h-8"
        style={{ transform: `rotate(${tile.rot * 90}deg)` }}
        aria-hidden="true"
      >
        <circle cx="20" cy="22" r="10" fill="#F59E0B" />
        <polygon points="20,4 27,17 13,17" fill="#FDE047" />
        <circle cx="20" cy="22" r="4" fill="#FFFBEB" />
      </svg>
    );
  }

  if (tile.kind === 'receiver') {
    const activeColor = solvedFlash || isReceiverLit ? '#10B981' : '#475569';
    const coreColor = solvedFlash || isReceiverLit ? '#A7F3D0' : '#1E293B';
    return (
      <svg viewBox="0 0 40 40" className="w-8 h-8" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r="12"
          fill="none"
          stroke={activeColor}
          strokeWidth="3"
        />
        <circle cx="20" cy="20" r="6" fill={coreColor} />
      </svg>
    );
  }

  if (tile.kind === 'mirror') {
    // rot 0: '/' (-45deg), rot 1: '\' (+45deg)
    const angle = tile.rot % 2 === 0 ? -45 : 45;
    return (
      <svg
        viewBox="0 0 40 40"
        className="w-8 h-8 transition-transform duration-100"
        style={{ transform: `rotate(${angle}deg)` }}
        aria-hidden="true"
      >
        <rect
          x="5"
          y="17"
          width="30"
          height="6"
          rx="3"
          fill={isLit ? '#38BDF8' : '#94A3B8'}
        />
        <rect x="7" y="18.5" width="26" height="2" rx="1" fill="#E0F2FE" />
      </svg>
    );
  }

  if (tile.kind === 'splitter') {
    // rot 0: horizontal '—', rot 1: vertical '|'
    const angle = tile.rot % 2 === 0 ? 0 : 90;
    return (
      <svg
        viewBox="0 0 40 40"
        className="w-8 h-8 transition-transform duration-100"
        style={{ transform: `rotate(${angle}deg)` }}
        aria-hidden="true"
      >
        <rect
          x="5"
          y="16"
          width="30"
          height="8"
          rx="4"
          fill={isLit ? '#A78BFA' : '#6366F1'}
        />
        <polygon points="8,20 14,15 14,25" fill="#F5F3FF" />
        <polygon points="32,20 26,15 26,25" fill="#F5F3FF" />
      </svg>
    );
  }

  // elbow: rot 0 opens Right & Down (L-corner top-left barrier)
  return (
    <svg
      viewBox="0 0 40 40"
      className="w-8 h-8 transition-transform duration-100"
      style={{ transform: `rotate(${(tile.rot % 4) * 90}deg)` }}
      aria-hidden="true"
    >
      <path
        d="M10 30 L10 10 L30 10"
        fill="none"
        stroke={isLit ? '#FBBF24' : '#94A3B8'}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="24" r="3.5" fill={isLit ? '#38BDF8' : '#334155'} />
    </svg>
  );
}

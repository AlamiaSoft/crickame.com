import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lightbulb, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import {
  applyGameCommand,
  canStep,
  createInitialState,
  wallKey,
  type CircuitRunPuzzle,
  type CircuitRunState,
} from '../../engine/circuitRunEngine';
import type { GridSolvePayload } from './GridLockBoard';

interface CircuitRunBoardProps {
  puzzle: CircuitRunPuzzle;
  title: string;
  badgeLabel?: string;
  challengeTarget?: {
    creatorName: string;
    moves: number;
    seconds: number;
    score: number;
  } | null;
  onSolved: (result: GridSolvePayload) => void;
  onShareChallenge?: (result: GridSolvePayload) => Promise<string | null>;
  onNewPuzzle?: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const CircuitRunBoard: React.FC<CircuitRunBoardProps> = ({
  puzzle,
  title,
  badgeLabel,
  challengeTarget,
  onSolved,
  onShareChallenge,
  onNewPuzzle,
}) => {
  const [state, setState] = useState<CircuitRunState>(() => createInitialState(puzzle));
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [solvedResult, setSolvedResult] = useState<GridSolvePayload | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const draggingRef = useRef(false);

  const puzzleKey = `${puzzle.level}:${puzzle.seed}:${puzzle.rows}x${puzzle.cols}`;

  useEffect(() => {
    setState(createInitialState(puzzle));
    setElapsedSeconds(0);
    setSolvedResult(null);
    setCopiedUrl(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzleKey]);

  useEffect(() => {
    if (solvedResult) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [solvedResult]);

  useEffect(() => {
    const endDrag = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointerup', endDrag);
    return () => window.removeEventListener('pointerup', endDrag);
  }, []);

  const wallSet = useMemo(
    () => new Set(puzzle.walls.map(([a, b]) => wallKey(a, b))),
    [puzzle.walls]
  );

  const totalCells = puzzle.rows * puzzle.cols;

  const commitState = (next: CircuitRunState) => {
    setState(next);
    if (next.status === 'won' && !solvedResult) {
      const speedBonus = Math.max(0, 420 - Math.round(elapsedSeconds * 2));
      const efficiencyPenalty = Math.max(0, next.hintsUsed * 95);
      const score = Math.max(300, Math.min(1800, 1180 + speedBonus - efficiencyPenalty));
      const payload: GridSolvePayload = {
        moves: next.moveCount || totalCells,
        par: totalCells - 1,
        seconds: Math.max(1, elapsedSeconds),
        score,
        hintsUsed: next.hintsUsed,
      };
      setSolvedResult(payload);
      onSolved(payload);
    }
  };

  const interactCell = (cellIdx: number, isDrag: boolean) => {
    if (solvedResult) return;
    const head = state.path[state.path.length - 1];
    if (cellIdx === head) return;

    const existingIdx = state.path.indexOf(cellIdx);
    if (existingIdx >= 0) {
      // Allow backtracking by dragging to previous node or clicking earlier node
      if (!isDrag || existingIdx === state.path.length - 2) {
        commitState(applyGameCommand(state, puzzle, { type: 'CUT', cell: cellIdx }));
      }
      return;
    }

    if (canStep(puzzle, state.path, cellIdx, wallSet)) {
      commitState(applyGameCommand(state, puzzle, { type: 'STEP', cell: cellIdx }));
    }
  };

  const handleShare = async () => {
    if (!solvedResult || !onShareChallenge) return;
    const url = await onShareChallenge(solvedResult);
    if (url) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2200);
      } catch {
        // ignore
      }
    }
  };

  const cellSize = 54;
  const pad = 16;
  const width = puzzle.cols * cellSize + pad * 2;
  const height = puzzle.rows * cellSize + pad * 2;
  const cellCenter = (idx: number) => ({
    x: pad + (idx % puzzle.cols) * cellSize + cellSize / 2,
    y: pad + Math.floor(idx / puzzle.cols) * cellSize + cellSize / 2,
  });

  const pathPoints = state.path
    .map((idx) => {
      const pt = cellCenter(idx);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  const headCell = state.path[state.path.length - 1];
  const visitedSet = new Set(state.path);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-stone-100">{title}</h2>
            {badgeLabel && (
              <span className="font-mono-tabular text-xs text-amber-300 border-l border-stone-700 pl-2.5">
                {badgeLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            Draw one continuous circuit through every tile in checkpoint order (1 → {Math.max(...puzzle.numbers)}), avoiding amber barriers.
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono-tabular text-xs">
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Powered</span>
            <span className="text-emerald-300 font-bold text-sm">
              {state.path.length}/{totalCells}
            </span>
          </div>
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Time</span>
            <span className="text-stone-200 font-bold text-sm">{formatClock(elapsedSeconds)}</span>
          </div>
        </div>
      </div>

      {challengeTarget && (
        <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="text-cyan-100">
            Challenge from <strong className="text-white">{challengeTarget.creatorName}</strong>
          </span>
          <span className="font-mono-tabular text-cyan-200">
            Beat {formatClock(challengeTarget.seconds)} ({challengeTarget.score} pts)
          </span>
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <div className="w-full max-w-[420px] aspect-square rounded-2xl border border-amber-200/20 bg-[#0c1110] p-2 shadow-2xl touch-none">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-full select-none"
            role="application"
            aria-label={`Circuit Run ${puzzle.rows} by ${puzzle.cols} Hamiltonian path puzzle`}
          >
            {/* Grid Cells */}
            {Array.from({ length: totalCells }).map((_, idx) => {
              const r = Math.floor(idx / puzzle.cols);
              const c = idx % puzzle.cols;
              const x = pad + c * cellSize;
              const y = pad + r * cellSize;
              const isVisited = visitedSet.has(idx);
              const isHead = idx === headCell;
              const steppable = !solvedResult && canStep(puzzle, state.path, idx, wallSet);

              return (
                <rect
                  key={`tile-${idx}`}
                  x={x + 2}
                  y={y + 2}
                  width={cellSize - 4}
                  height={cellSize - 4}
                  rx={8}
                  fill={isHead ? '#0f3d35' : isVisited ? '#122923' : '#141a18'}
                  stroke={steppable ? '#38bdf8' : isVisited ? '#10b981' : '#26302c'}
                  strokeWidth={steppable || isHead ? 1.8 : 1}
                  className="cursor-pointer"
                  onPointerDown={() => {
                    draggingRef.current = true;
                    interactCell(idx, false);
                  }}
                  onPointerEnter={() => {
                    if (draggingRef.current) {
                      interactCell(idx, true);
                    }
                  }}
                />
              );
            })}

            {/* Continuous Conduit Path */}
            {state.path.length > 1 && (
              <polyline
                points={pathPoints}
                fill="none"
                stroke="#34d399"
                strokeWidth={10}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.78}
                className="pointer-events-none"
              />
            )}

            {/* Barrier Walls */}
            {puzzle.walls.map(([a, b], idx) => {
              const ra = Math.floor(a / puzzle.cols);
              const ca = a % puzzle.cols;
              const rb = Math.floor(b / puzzle.cols);
              const cb = b % puzzle.cols;
              const horizontal = ra !== rb;
              const x1 = horizontal ? pad + ca * cellSize + 4 : pad + Math.max(ca, cb) * cellSize;
              const y1 = horizontal ? pad + Math.max(ra, rb) * cellSize : pad + ra * cellSize + 4;
              const x2 = horizontal ? pad + (ca + 1) * cellSize - 4 : x1;
              const y2 = horizontal ? y1 : pad + (ra + 1) * cellSize - 4;
              return (
                <line
                  key={`wall-${idx}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#f59e0b"
                  strokeWidth={4.5}
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              );
            })}

            {/* Numbered Checkpoints */}
            {puzzle.numbers.map((num, idx) => {
              if (!num) return null;
              const pt = cellCenter(idx);
              const reached = visitedSet.has(idx);
              return (
                <g key={`cp-${idx}`} className="pointer-events-none">
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={14}
                    fill={reached ? '#10b981' : '#1c2422'}
                    stroke={reached ? '#d1fae5' : '#fbbf24'}
                    strokeWidth={2}
                  />
                  <text
                    x={pt.x}
                    y={pt.y + 4.5}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="700"
                    fill={reached ? '#052e16' : '#fef3c7'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {num}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={state.history.length <= 1 || Boolean(solvedResult)}
            onClick={() => commitState(applyGameCommand(state, puzzle, { type: 'UNDO' }))}
            className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={Boolean(solvedResult)}
            onClick={() => commitState(applyGameCommand(state, puzzle, { type: 'HINT' }))}
            className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-950/35 hover:bg-emerald-900/45 disabled:opacity-40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5"
          >
            <Lightbulb className="w-3.5 h-3.5 text-emerald-400" />
            Power Hint
          </button>
          <button
            type="button"
            onClick={() => {
              setState(createInitialState(puzzle));
              setSolvedResult(null);
              setElapsedSeconds(0);
            }}
            className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {solvedResult && (
        <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <div className="font-display text-base font-bold text-stone-100">
                Circuit Completed — {solvedResult.score.toLocaleString('en-US')} pts
              </div>
              <div className="font-mono-tabular text-xs text-emerald-200">
                All {totalCells} nodes connected · {formatClock(solvedResult.seconds)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onShareChallenge && (
              <button
                type="button"
                onClick={handleShare}
                className="h-9 px-3.5 rounded-lg border border-amber-400/45 bg-amber-500/15 hover:bg-amber-500/25 text-xs font-semibold text-amber-200 flex items-center gap-1.5 whitespace-nowrap"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Challenge Link Copied' : 'Challenge Friend'}
              </button>
            )}
            {onNewPuzzle && (
              <button
                type="button"
                onClick={onNewPuzzle}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold whitespace-nowrap"
              >
                Next Circuit
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

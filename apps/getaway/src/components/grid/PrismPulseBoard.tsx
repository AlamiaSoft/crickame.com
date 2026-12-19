import React, { useEffect, useState } from 'react';
import { Check, Lightbulb, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import {
  computePrismPulseScore,
  solvePrismPulseGF2,
  togglePrismPulseCross,
} from '@grid-engine/prism-pulse';
import type { GridSolvePayload } from './GridLockBoard';

interface PrismPulseBoardProps {
  title: string;
  size: number;
  initialGrid: number[];
  par: number;
  badgeLabel?: string;
  challengeTarget?: {
    creatorName: string;
    moves: number;
    seconds: number;
    score: number;
  } | null;
  onSolved: (result: GridSolvePayload) => void;
  onShareChallenge?: (result: GridSolvePayload) => Promise<string | null>;
  onNewBoard?: () => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PrismPulseBoard: React.FC<PrismPulseBoardProps> = ({
  title,
  size,
  initialGrid,
  par,
  badgeLabel,
  challengeTarget,
  onSolved,
  onShareChallenge,
  onNewBoard,
}) => {
  const [grid, setGrid] = useState<number[]>(() => [...initialGrid]);
  const [history, setHistory] = useState<number[][]>([]);
  const [hintIdx, setHintIdx] = useState<number | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [solvedResult, setSolvedResult] = useState<GridSolvePayload | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const initialKey = `${size}:${initialGrid.join('')}`;

  useEffect(() => {
    setGrid([...initialGrid]);
    setHistory([]);
    setHintIdx(null);
    setHintsUsed(0);
    setElapsedSeconds(0);
    setSolvedResult(null);
    setCopiedUrl(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);

  useEffect(() => {
    if (solvedResult) return;
    const id = window.setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [solvedResult]);

  const moves = history.length;
  const litCount = grid.reduce((acc, v) => acc + (v ? 1 : 0), 0);

  const handleTapCell = (r: number, c: number) => {
    if (solvedResult) return;
    const next = [...grid];
    togglePrismPulseCross(next, size, r, c);
    const nextMoves = history.length + 1;
    setHistory((prev) => [...prev, [...grid]]);
    setGrid(next);
    setHintIdx(null);

    if (next.every((v) => v === 1)) {
      const score = computePrismPulseScore(nextMoves, par, hintsUsed, elapsedSeconds);
      const result: GridSolvePayload = {
        moves: nextMoves,
        par,
        seconds: Math.max(1, elapsedSeconds),
        score,
        hintsUsed,
      };
      setSolvedResult(result);
      onSolved(result);
    }
  };

  const handleUndo = () => {
    if (history.length === 0 || solvedResult) return;
    setGrid(history[history.length - 1]);
    setHistory((h) => h.slice(0, -1));
    setHintIdx(null);
  };

  const handleReset = () => {
    setGrid([...initialGrid]);
    setHistory([]);
    setHintIdx(null);
    setSolvedResult(null);
    setElapsedSeconds(0);
  };

  const handleHint = () => {
    if (solvedResult) return;
    const optimal = solvePrismPulseGF2(grid, size);
    if (optimal.length > 0) {
      setHintIdx(optimal[0].idx);
      setHintsUsed((n) => n + 1);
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

  const gridColsClass =
    size === 6 ? 'grid-cols-6' : size === 5 ? 'grid-cols-5' : 'grid-cols-4';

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
            Tap any prism to invert its cross (+). Illuminate all {size * size} cells in minimum moves.
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono-tabular text-xs">
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Lit</span>
            <span className="text-cyan-300 font-bold text-sm">
              {litCount}/{size * size}
            </span>
          </div>
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Moves / Par</span>
            <span className={moves <= par ? 'text-emerald-300 font-bold text-sm' : 'text-amber-300 font-bold text-sm'}>
              {moves} / {par}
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
            Beat {challengeTarget.moves} moves · {formatClock(challengeTarget.seconds)} ({challengeTarget.score} pts)
          </span>
        </div>
      )}

      <div className="flex flex-col items-center gap-4">
        <div className="w-full max-w-[380px] aspect-square rounded-2xl border border-amber-200/20 bg-[#0c1110] p-3 shadow-2xl">
          <div className={`grid ${gridColsClass} gap-2 w-full h-full`}>
            {grid.map((val, idx) => {
              const r = Math.floor(idx / size);
              const c = idx % size;
              const isLit = val === 1;
              const isHint = hintIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTapCell(r, c)}
                  aria-label={`Row ${r + 1} Column ${c + 1}, ${isLit ? 'illuminated' : 'dark'}`}
                  className={`relative rounded-xl border transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    isHint
                      ? 'border-emerald-300 ring-2 ring-emerald-400/70'
                      : isLit
                      ? 'border-amber-300/75 bg-gradient-to-br from-amber-400 to-amber-600 shadow-[0_0_18px_rgba(245,158,11,0.32)]'
                      : 'border-stone-800 bg-[#141a18] hover:border-stone-600'
                  } ${isHint && !isLit ? 'bg-emerald-950/60' : ''}`}
                >
                  <span
                    className={`block w-2.5 h-2.5 rounded-full mx-auto transition-transform ${
                      isLit ? 'bg-amber-100 scale-100' : 'bg-stone-700 scale-75'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            disabled={history.length === 0 || Boolean(solvedResult)}
            onClick={handleUndo}
            className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 disabled:opacity-40 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
          >
            <Undo2 className="w-3.5 h-3.5" />
            Undo
          </button>
          <button
            type="button"
            disabled={Boolean(solvedResult)}
            onClick={handleHint}
            className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-950/35 hover:bg-emerald-900/45 disabled:opacity-40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5"
          >
            <Lightbulb className="w-3.5 h-3.5 text-emerald-400" />
            GF(2) Optimal Hint
          </button>
          <button
            type="button"
            onClick={handleReset}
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
                Matrix Illuminated — {solvedResult.score.toLocaleString('en-US')} pts
              </div>
              <div className="font-mono-tabular text-xs text-emerald-200">
                {solvedResult.moves} moves (Par {solvedResult.par}) ·{' '}
                {formatClock(solvedResult.seconds)}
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
            {onNewBoard && (
              <button
                type="button"
                onClick={onNewBoard}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold whitespace-nowrap"
              >
                New Matrix
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

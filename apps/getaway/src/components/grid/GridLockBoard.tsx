import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Lightbulb, RotateCcw, Share2, Trophy, Undo2 } from 'lucide-react';
import {
  computeGridlockIsoScore,
  getGridlockIsoNextHint,
  getGridlockIsoValidMoves,
  type GridlockIsoBlock,
  type GridlockIsoBlockType,
  type GridlockIsoLevel,
  type GridlockIsoMove,
} from '@grid-engine/gridlock-iso';

export interface GridSolvePayload {
  moves: number;
  par: number;
  seconds: number;
  score: number;
  hintsUsed: number;
}

interface GridLockBoardProps {
  level: GridlockIsoLevel;
  badgeLabel?: string;
  challengeTarget?: {
    creatorName: string;
    moves: number;
    seconds: number;
    score: number;
  } | null;
  onSolved: (result: GridSolvePayload) => void;
  onShareChallenge?: (result: GridSolvePayload) => Promise<string | null>;
  onNextLevel?: () => void;
}

const BLOCK_FILLS: Record<GridlockIsoBlockType, { fill: string; stroke: string; accent: string }> = {
  key: { fill: '#0891b2', stroke: '#67e8f9', accent: '#cffafe' },
  royal: { fill: '#1d4ed8', stroke: '#60a5fa', accent: '#bfdbfe' },
  violet: { fill: '#6d28d9', stroke: '#a78bfa', accent: '#ddd6fe' },
  cyan: { fill: '#0f766e', stroke: '#2dd4bf', accent: '#ccfbf1' },
  amber: { fill: '#b45309', stroke: '#fbbf24', accent: '#fef3c7' },
};

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const GridLockBoard: React.FC<GridLockBoardProps> = ({
  level,
  badgeLabel,
  challengeTarget,
  onSolved,
  onShareChallenge,
  onNextLevel,
}) => {
  const [blocks, setBlocks] = useState<GridlockIsoBlock[]>(() =>
    level.blocks.map((b) => ({ ...b }))
  );
  const [history, setHistory] = useState<GridlockIsoBlock[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>('key');
  const [hintMove, setHintMove] = useState<GridlockIsoMove | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [solvedResult, setSolvedResult] = useState<GridSolvePayload | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Reset board cleanly whenever level changes
  useEffect(() => {
    setBlocks(level.blocks.map((b) => ({ ...b })));
    setHistory([]);
    setSelectedId('key');
    setHintMove(null);
    setHintsUsed(0);
    setElapsedSeconds(0);
    setSolvedResult(null);
    setCopiedUrl(false);
  }, [level]);

  // Live solve timer
  useEffect(() => {
    if (solvedResult) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [solvedResult]);

  const moves = history.length;

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.id === selectedId),
    [blocks, selectedId]
  );

  const validMoves = useMemo(
    () => (solvedResult ? [] : getGridlockIsoValidMoves(level.size, blocks, selectedBlock)),
    [level.size, blocks, selectedBlock, solvedResult]
  );

  const applySlide = useCallback(
    (blockId: string, toR: number, toC: number) => {
      if (solvedResult) return;
      const target = blocks.find((b) => b.id === blockId);
      if (!target || (target.r === toR && target.c === toC)) return;

      const allowed = getGridlockIsoValidMoves(level.size, blocks, target);
      if (!allowed.some((m) => m.r === toR && m.c === toC)) return;

      const nextBlocks = blocks.map((b) =>
        b.id === blockId ? { ...b, r: toR, c: toC } : { ...b }
      );
      const nextMoves = history.length + 1;
      setHistory((prev) => [...prev, blocks.map((b) => ({ ...b }))]);
      setBlocks(nextBlocks);
      setSelectedId(blockId);
      setHintMove(null);

      const keyBlock = nextBlocks.find((b) => b.type === 'key');
      if (keyBlock && keyBlock.r === level.exit.r && keyBlock.c === level.exit.c) {
        const rawScore = computeGridlockIsoScore(nextMoves, level.par, elapsedSeconds);
        const finalScore = Math.max(200, rawScore - hintsUsed * 80);
        const result: GridSolvePayload = {
          moves: nextMoves,
          par: level.par,
          seconds: Math.max(1, elapsedSeconds),
          score: finalScore,
          hintsUsed,
        };
        setSolvedResult(result);
        onSolved(result);
      }
    },
    [blocks, history.length, level, elapsedSeconds, hintsUsed, solvedResult, onSolved]
  );

  // Keyboard arrow navigation for selected block
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (solvedResult || !selectedBlock) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const deltaMap: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const delta = deltaMap[e.key];
      if (!delta) return;
      e.preventDefault();
      const [dr, dc] = delta;
      const nr = selectedBlock.r + dr;
      const nc = selectedBlock.c + dc;
      if (validMoves.some((m) => m.r === nr && m.c === nc)) {
        applySlide(selectedBlock.id, nr, nc);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBlock, validMoves, solvedResult, applySlide]);

  const handleUndo = () => {
    if (history.length === 0 || solvedResult) return;
    const prev = history[history.length - 1];
    setBlocks(prev);
    setHistory((h) => h.slice(0, -1));
    setHintMove(null);
  };

  const handleReset = () => {
    setBlocks(level.blocks.map((b) => ({ ...b })));
    setHistory([]);
    setSelectedId('key');
    setHintMove(null);
    setSolvedResult(null);
    setElapsedSeconds(0);
  };

  const handleHint = () => {
    if (solvedResult) return;
    const hint = getGridlockIsoNextHint(level, blocks);
    if (hint) {
      setSelectedId(hint.blockId);
      setHintMove(hint);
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
        // ignore clipboard failure
      }
    }
  };

  const cellSize = 72;
  const pad = 16;
  const boardPx = level.size * cellSize + pad * 2;

  return (
    <div className="space-y-4">
      {/* Header Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-stone-100">{level.name}</h2>
            {badgeLabel && (
              <span className="font-mono-tabular text-xs text-amber-300 border-l border-stone-700 pl-2.5">
                {badgeLabel}
              </span>
            )}
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            Select a tile and tap a lit lane (or use arrow keys) to guide the cyan Key to the gold Exit pad.
          </p>
        </div>

        <div className="flex items-center gap-4 font-mono-tabular text-xs">
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Moves / Par</span>
            <span className={moves <= level.par ? 'text-emerald-300 font-bold text-sm' : 'text-amber-300 font-bold text-sm'}>
              {moves} / {level.par}
            </span>
          </div>
          <div>
            <span className="text-stone-500 block text-[10px] uppercase">Time</span>
            <span className="text-stone-200 font-bold text-sm">{formatClock(elapsedSeconds)}</span>
          </div>
        </div>
      </div>

      {/* Friend Challenge Target Banner */}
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

      {/* Interactive SVG Sliding Grid */}
      <div className="flex flex-col items-center gap-4">
        <div className="w-full max-w-[400px] aspect-square rounded-2xl border border-amber-200/20 bg-[#0c1110] p-2 shadow-2xl">
          <svg
            viewBox={`0 0 ${boardPx} ${boardPx}`}
            className="w-full h-full select-none"
            role="application"
            aria-label={`GridLock ${level.size} by ${level.size} sliding puzzle`}
          >
            {/* Grid Slots */}
            {Array.from({ length: level.size }).map((_, r) =>
              Array.from({ length: level.size }).map((__, c) => {
                const isExit = r === level.exit.r && c === level.exit.c;
                const moveMatch = validMoves.find((m) => m.r === r && m.c === c);
                const isHintDest =
                  hintMove !== null && hintMove.toR === r && hintMove.toC === c;
                const x = pad + c * cellSize;
                const y = pad + r * cellSize;

                return (
                  <g
                    key={`cell-${r}-${c}`}
                    onClick={() => {
                      if (moveMatch && selectedBlock) {
                        applySlide(selectedBlock.id, moveMatch.r, moveMatch.c);
                      }
                    }}
                    className={moveMatch ? 'cursor-pointer' : undefined}
                  >
                    <rect
                      x={x + 3}
                      y={y + 3}
                      width={cellSize - 6}
                      height={cellSize - 6}
                      rx={10}
                      fill={
                        isExit
                          ? '#2b2109'
                          : isHintDest
                          ? '#113a34'
                          : moveMatch
                          ? '#162724'
                          : '#131917'
                      }
                      stroke={
                        isHintDest
                          ? '#34d399'
                          : isExit
                          ? '#f59e0b'
                          : moveMatch
                          ? '#38bdf8'
                          : '#26302c'
                      }
                      strokeWidth={isExit || isHintDest ? 2 : 1.2}
                      strokeDasharray={isExit ? '5 3' : undefined}
                    />
                    {isExit && (
                      <text
                        x={x + cellSize / 2}
                        y={y + cellSize / 2 + 4}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#fbbf24"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        EXIT
                      </text>
                    )}
                    {moveMatch && !isExit && (
                      <circle
                        cx={x + cellSize / 2}
                        cy={y + cellSize / 2}
                        r={isHintDest ? 7 : 5}
                        fill={isHintDest ? '#34d399' : '#38bdf8'}
                        opacity={0.85}
                      />
                    )}
                  </g>
                );
              })
            )}

            {/* Sliding Blocks */}
            {blocks.map((block) => {
              const palette = BLOCK_FILLS[block.type];
              const isSelected = selectedId === block.id;
              const isHintBlock = hintMove?.blockId === block.id;
              const x = pad + block.c * cellSize + 5;
              const y = pad + block.r * cellSize + 5;
              const w = block.w * cellSize - 10;
              const h = block.h * cellSize - 10;

              // Check if tapping this block is actually a destination for the currently selected block
              const overlappingDest =
                selectedBlock && selectedBlock.id !== block.id
                  ? null
                  : validMoves.find(
                      (m) =>
                        m.r >= block.r &&
                        m.r < block.r + block.h &&
                        m.c >= block.c &&
                        m.c < block.c + block.w
                    );

              return (
                <g
                  key={block.id}
                  onClick={() => {
                    if (overlappingDest && selectedBlock) {
                      applySlide(selectedBlock.id, overlappingDest.r, overlappingDest.c);
                    } else {
                      setSelectedId(block.id);
                    }
                  }}
                  className="cursor-pointer transition-all duration-150"
                >
                  <rect
                    x={x}
                    y={y}
                    width={w}
                    height={h}
                    rx={12}
                    fill={palette.fill}
                    stroke={
                      isHintBlock
                        ? '#34d399'
                        : isSelected
                        ? '#fde68a'
                        : palette.stroke
                    }
                    strokeWidth={isSelected || isHintBlock ? 3 : 1.5}
                  />
                  {/* Subtle inner bevel highlight */}
                  <rect
                    x={x + 4}
                    y={y + 4}
                    width={w - 8}
                    height={Math.max(8, h * 0.25)}
                    rx={6}
                    fill={palette.accent}
                    opacity={0.18}
                  />
                  {block.type === 'key' ? (
                    <g>
                      <polygon
                        points={`${x + w / 2},${y + h / 2 - 12} ${x + w / 2 + 12},${y + h / 2} ${x + w / 2},${y + h / 2 + 12} ${x + w / 2 - 12},${y + h / 2}`}
                        fill="#e0f2fe"
                      />
                      <circle cx={x + w / 2} cy={y + h / 2} r={4} fill="#0369a1" />
                    </g>
                  ) : (
                    <line
                      x1={block.w > block.h ? x + 16 : x + w / 2}
                      y1={block.h > block.w ? y + 16 : y + h / 2}
                      x2={block.w > block.h ? x + w - 16 : x + w / 2}
                      y2={block.h > block.w ? y + h - 16 : y + h / 2}
                      stroke={palette.accent}
                      strokeWidth={3}
                      strokeLinecap="round"
                      opacity={0.55}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Tactile Board Controls */}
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
            Optimal Hint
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

      {/* Solve Victory Summary */}
      {solvedResult && (
        <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-400 shrink-0" />
            <div>
              <div className="font-display text-base font-bold text-stone-100">
                Puzzle Cleared — {solvedResult.score.toLocaleString('en-US')} pts
              </div>
              <div className="font-mono-tabular text-xs text-emerald-200">
                {solvedResult.moves} moves (Par {solvedResult.par}) ·{' '}
                {formatClock(solvedResult.seconds)}
                {challengeTarget &&
                  (solvedResult.score >= challengeTarget.score
                    ? ` · Beat ${challengeTarget.creatorName}!`
                    : ` · ${challengeTarget.creatorName} leads by ${challengeTarget.score - solvedResult.score} pts`)}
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
            {onNextLevel && (
              <button
                type="button"
                onClick={onNextLevel}
                className="h-9 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold whitespace-nowrap"
              >
                Next Grid
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

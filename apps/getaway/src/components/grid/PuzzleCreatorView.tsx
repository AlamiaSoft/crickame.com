import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eraser,
  Play,
  RefreshCw,
  Shuffle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  solveGridlockIsoBFS,
  type GridlockIsoBlock,
} from '@grid-engine/gridlock-iso';
import {
  solvePrismPulseGF2,
  togglePrismPulseCross,
} from '@grid-engine/prism-pulse';
import { buildGridShareUrl } from '../../hooks/useGridMasters';
import type {
  CustomGridlockPayload,
  CustomGridPuzzleRecord,
  CustomPrismPayload,
} from '../../server/gridStore';

interface PuzzleCreatorViewProps {
  customPuzzles: CustomGridPuzzleRecord[];
  loading: boolean;
  hasClubPass: boolean;
  createdCount: number;
  onRefresh: () => void;
  onPublish: (input: {
    gameId: 'gridlock' | 'prism';
    title: string;
    par: number;
    payload: CustomGridlockPayload | CustomPrismPayload;
  }) => Promise<{ ok: boolean; puzzle?: CustomGridPuzzleRecord; error?: string }>;
  onPlayCustomPuzzle: (puzzle: CustomGridPuzzleRecord) => void;
  onOpenPass: () => void;
}

type GridLockTool = 'key' | 'exit' | 'block1' | 'horiz2' | 'vert2' | 'erase';

const FREE_CUSTOM_LIMIT = 2;

const DEFAULT_LOCK_BLOCKS: GridlockIsoBlock[] = [
  { id: 'key', type: 'key', r: 0, c: 0, w: 1, h: 1 },
  { id: 'b1', type: 'amber', r: 1, c: 0, w: 2, h: 1 },
  { id: 'b2', type: 'violet', r: 0, c: 2, w: 1, h: 2 },
  { id: 'b3', type: 'royal', r: 2, c: 2, w: 1, h: 1 },
];

function createDefaultPrismGrid(size: 4 | 5): number[] {
  const arr = new Array<number>(size * size).fill(1);
  togglePrismPulseCross(arr, size, 1, 1);
  togglePrismPulseCross(arr, size, size - 2, size - 2);
  togglePrismPulseCross(arr, size, 0, size - 1);
  return arr;
}

function areaFree(
  size: number,
  blocks: GridlockIsoBlock[],
  r: number,
  c: number,
  w: number,
  h: number
): boolean {
  if (r < 0 || c < 0 || r + h > size || c + w > size) return false;
  for (const b of blocks) {
    const overlapR = r < b.r + b.h && r + h > b.r;
    const overlapC = c < b.c + b.w && c + w > b.c;
    if (overlapR && overlapC) return false;
  }
  return true;
}

export const PuzzleCreatorView: React.FC<PuzzleCreatorViewProps> = ({
  customPuzzles,
  loading,
  hasClubPass,
  createdCount,
  onRefresh,
  onPublish,
  onPlayCustomPuzzle,
  onOpenPass,
}) => {
  const [editorMode, setEditorMode] = useState<'gridlock' | 'prism'>('gridlock');
  const [title, setTitle] = useState('');
  const [size, setSize] = useState<4 | 5>(4);

  const [lockTool, setLockTool] = useState<GridLockTool>('block1');
  const [lockExit, setLockExit] = useState<{ r: number; c: number }>({ r: 3, c: 3 });
  const [lockBlocks, setLockBlocks] = useState<GridlockIsoBlock[]>(DEFAULT_LOCK_BLOCKS);

  const [prismGrid, setPrismGrid] = useState<number[]>(() => createDefaultPrismGrid(4));

  const [publishing, setPublishing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [publishedPuzzle, setPublishedPuzzle] = useState<CustomGridPuzzleRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleSizeChange = (nextSize: 4 | 5) => {
    setSize(nextSize);
    setLockExit({ r: nextSize - 1, c: nextSize - 1 });
    setLockBlocks((prev) =>
      prev.filter((b) => b.r + b.h <= nextSize && b.c + b.w <= nextSize)
    );
    setPrismGrid(createDefaultPrismGrid(nextSize));
    setFormError(null);
  };

  const lockVerification = useMemo(() => {
    const keyBlock = lockBlocks.find((b) => b.type === 'key');
    if (!keyBlock) {
      return { solvable: false, par: 0, reason: 'Place the cyan Key tile first.' };
    }
    if (keyBlock.r === lockExit.r && keyBlock.c === lockExit.c) {
      return { solvable: false, par: 0, reason: 'Key cannot start on the Exit pad.' };
    }
    if (lockBlocks.length < 2) {
      return { solvable: false, par: 0, reason: 'Add at least 1 blocker tile.' };
    }
    const res = solveGridlockIsoBFS(size, lockExit, lockBlocks, 35000);
    if (!Number.isFinite(res.distance) || res.distance <= 0) {
      return { solvable: false, par: 0, reason: 'Unsolvable layout — adjust blockers.' };
    }
    return { solvable: true, par: res.distance, reason: `Verified solvable · Optimal Par: ${res.distance}` };
  }, [size, lockExit, lockBlocks]);

  const prismVerification = useMemo(() => {
    if (prismGrid.every((v) => v === 1)) {
      return { solvable: false, par: 0, reason: 'All prisms are already lit — darken some tiles.' };
    }
    const moves = solvePrismPulseGF2(prismGrid, size);
    if (moves.length === 0) {
      return { solvable: false, par: 0, reason: 'Unsolvable GF(2) parity — use Scramble or tap tiles.' };
    }
    return {
      solvable: true,
      par: moves.length,
      reason: `Verified solvable · GF(2) Optimal Par: ${moves.length}`,
    };
  }, [prismGrid, size]);

  const activeVerification =
    editorMode === 'gridlock' ? lockVerification : prismVerification;

  const handleLockCellClick = (r: number, c: number) => {
    setFormError(null);
    setPublishedPuzzle(null);

    const existing = lockBlocks.find(
      (b) => r >= b.r && r < b.r + b.h && c >= b.c && c < b.c + b.w
    );

    if (lockTool === 'exit') {
      setLockExit({ r, c });
      return;
    }

    if (lockTool === 'erase') {
      if (existing && existing.type !== 'key') {
        setLockBlocks((prev) => prev.filter((b) => b.id !== existing.id));
      }
      return;
    }

    if (lockTool === 'key') {
      if (existing && existing.type !== 'key') return;
      setLockBlocks((prev) => {
        const withoutKey = prev.filter((b) => b.type !== 'key');
        return [{ id: 'key', type: 'key', r, c, w: 1, h: 1 }, ...withoutKey];
      });
      return;
    }

    if (existing) {
      if (existing.type !== 'key') {
        setLockBlocks((prev) => prev.filter((b) => b.id !== existing.id));
      }
      return;
    }

    if (lockBlocks.length >= 14) {
      setFormError('Maximum 14 blocks per custom GridLock puzzle.');
      return;
    }

    const spec =
      lockTool === 'horiz2'
        ? { w: 2, h: 1, type: 'amber' as const }
        : lockTool === 'vert2'
        ? { w: 1, h: 2, type: 'violet' as const }
        : {
            w: 1,
            h: 1,
            type: (lockBlocks.length % 2 === 0 ? 'royal' : 'cyan') as GridlockIsoBlock['type'],
          };

    if (!areaFree(size, lockBlocks, r, c, spec.w, spec.h)) {
      setFormError('Tile does not fit in that slot.');
      return;
    }

    const nextId = `b_${Date.now().toString(36).slice(-4)}_${lockBlocks.length}`;
    setLockBlocks((prev) => [
      ...prev,
      { id: nextId, type: spec.type, r, c, w: spec.w, h: spec.h },
    ]);
  };

  const handlePrismCellClick = (r: number, c: number) => {
    setFormError(null);
    setPublishedPuzzle(null);
    setPrismGrid((prev) => {
      const next = [...prev];
      togglePrismPulseCross(next, size, r, c);
      return next;
    });
  };

  const handleScramblePrism = () => {
    const arr = new Array<number>(size * size).fill(1);
    const flips = size === 5 ? 6 : 4;
    for (let i = 0; i < flips; i++) {
      const r = Math.floor(Math.random() * size);
      const c = Math.floor(Math.random() * size);
      togglePrismPulseCross(arr, size, r, c);
    }
    if (arr.every((v) => v === 1)) {
      togglePrismPulseCross(arr, size, 1, 1);
    }
    setPrismGrid(arr);
    setPublishedPuzzle(null);
  };

  const handleCopyCodeUrl = async (code: string) => {
    const url = buildGridShareUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const atFreeLimit = !hasClubPass && createdCount >= FREE_CUSTOM_LIMIT;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (atFreeLimit) {
      onOpenPass();
      return;
    }
    if (!activeVerification.solvable) {
      setFormError(activeVerification.reason);
      return;
    }
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError('Give your puzzle a title (at least 2 characters).');
      return;
    }

    setPublishing(true);
    const payload: CustomGridlockPayload | CustomPrismPayload =
      editorMode === 'gridlock'
        ? {
            size,
            exit: lockExit,
            blocks: lockBlocks.map((b) => ({
              id: b.id,
              type: b.type,
              r: b.r,
              c: b.c,
              w: b.w,
              h: b.h,
            })),
          }
        : {
            size,
            initialGrid: [...prismGrid],
          };

    const res = await onPublish({
      gameId: editorMode,
      title: cleanTitle,
      par: activeVerification.par,
      payload,
    });
    setPublishing(false);

    if (!res.ok || !res.puzzle) {
      setFormError(res.error || 'Could not publish puzzle.');
      return;
    }
    setPublishedPuzzle(res.puzzle);
    setTitle('');
  };

  const gridColsClass = size === 5 ? 'grid-cols-5' : 'grid-cols-4';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-xl border border-amber-200/18 bg-[#101412] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-3">
            <div>
              <h2 className="font-display text-xl font-bold text-stone-100">
                Custom Puzzle Studio
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Every puzzle is mathematically verified solvable before you can publish and share it.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {(['gridlock', 'prism'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setEditorMode(m);
                    setFormError(null);
                    setPublishedPuzzle(null);
                  }}
                  className={`h-8 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    editorMode === m
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-stone-800 bg-[#0b0f0d] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {m === 'gridlock' ? 'GridLock' : 'Prism Pulse'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-wider text-stone-500 mr-1">
                Grid
              </span>
              {([4, 5] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleSizeChange(sz)}
                  className={`h-7 px-2.5 rounded-md font-mono-tabular text-xs font-semibold border ${
                    size === sz
                      ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                      : 'border-stone-800 bg-[#0b0f0d] text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>

            {editorMode === 'gridlock' ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'key', label: 'Key' },
                    { id: 'exit', label: 'Exit' },
                    { id: 'block1', label: '1×1' },
                    { id: 'horiz2', label: '2×1' },
                    { id: 'vert2', label: '1×2' },
                    { id: 'erase', label: 'Erase' },
                  ] as const
                ).map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setLockTool(tool.id)}
                    className={`h-7 px-2.5 rounded-md text-xs font-medium border flex items-center gap-1 ${
                      lockTool === tool.id
                        ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                        : 'border-stone-800 bg-[#0b0f0d] text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {tool.id === 'erase' && <Eraser className="w-3 h-3" />}
                    {tool.label}
                  </button>
                ))}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleScramblePrism}
                className="h-7 px-3 rounded-md border border-stone-700 bg-[#0b0f0d] hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5 text-amber-400" />
                Scramble Pattern
              </button>
            )}
          </div>

          <div className="flex justify-center py-1">
            {editorMode === 'gridlock' ? (
              <div className="w-full max-w-[320px] aspect-square rounded-xl border border-stone-800 bg-[#0b0f0d] p-2.5">
                <div className={`grid ${gridColsClass} gap-1.5 w-full h-full`}>
                  {Array.from({ length: size * size }).map((_, idx) => {
                    const r = Math.floor(idx / size);
                    const c = idx % size;
                    const isExit = lockExit.r === r && lockExit.c === c;
                    const block = lockBlocks.find(
                      (b) => r >= b.r && r < b.r + b.h && c >= b.c && c < b.c + b.w
                    );

                    let cellClass =
                      'border-stone-800 bg-[#141a18] hover:border-stone-600 text-stone-500';
                    let label = '';
                    if (block?.type === 'key') {
                      cellClass = 'border-cyan-300 bg-cyan-700 text-cyan-50 font-bold';
                      label = 'KEY';
                    } else if (block?.type === 'amber') {
                      cellClass = 'border-amber-300/70 bg-amber-700/80 text-amber-100';
                      label = '2×1';
                    } else if (block?.type === 'violet') {
                      cellClass = 'border-violet-300/70 bg-violet-700/80 text-violet-100';
                      label = '1×2';
                    } else if (block) {
                      cellClass = 'border-blue-400/70 bg-blue-800/75 text-blue-100';
                      label = '1×1';
                    } else if (isExit) {
                      cellClass =
                        'border-amber-400 border-dashed bg-amber-950/50 text-amber-300 font-bold';
                      label = 'EXIT';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleLockCellClick(r, c)}
                        className={`rounded-lg border font-mono-tabular text-[11px] flex items-center justify-center transition-colors ${cellClass}`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="w-full max-w-[320px] aspect-square rounded-xl border border-stone-800 bg-[#0b0f0d] p-2.5">
                <div className={`grid ${gridColsClass} gap-1.5 w-full h-full`}>
                  {prismGrid.map((val, idx) => {
                    const r = Math.floor(idx / size);
                    const c = idx % size;
                    const isLit = val === 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handlePrismCellClick(r, c)}
                        aria-label={`Toggle prism cross at row ${r + 1} col ${c + 1}`}
                        className={`rounded-lg border transition-colors flex items-center justify-center ${
                          isLit
                            ? 'border-amber-300/70 bg-gradient-to-br from-amber-400 to-amber-600'
                            : 'border-stone-800 bg-[#141a18] hover:border-stone-600'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isLit ? 'bg-amber-100' : 'bg-stone-700'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div
            className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center gap-2 ${
              activeVerification.solvable
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : 'border-amber-500/35 bg-amber-950/25 text-amber-200'
            }`}
          >
            {activeVerification.solvable ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="font-mono-tabular">{activeVerification.reason}</span>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-xl border border-stone-800 bg-[#101412] p-4 sm:p-5 flex flex-col justify-between gap-5">
          <form onSubmit={handlePublish} className="space-y-4">
            <div className="border-b border-stone-800 pb-3">
              <h3 className="font-display text-lg font-bold text-stone-100">
                Publish &amp; Share
              </h3>
              <p className="text-xs text-stone-400 mt-0.5">
                {hasClubPass
                  ? 'Master Pass active — unlimited custom puzzles unlocked.'
                  : `Free tier includes ${FREE_CUSTOM_LIMIT} custom puzzles (${Math.min(createdCount, FREE_CUSTOM_LIMIT)}/${FREE_CUSTOM_LIMIT} used).`}
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="custom-puzzle-title"
                className="block text-xs font-medium text-stone-300"
              >
                Puzzle Title
              </label>
              <input
                id="custom-puzzle-title"
                type="text"
                maxLength={44}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  editorMode === 'gridlock' ? 'e.g. Obsidian Vault' : 'e.g. Twin Starburst'
                }
                className="w-full h-10 rounded-lg border border-stone-700 bg-[#0b0f0d] px-3 text-sm text-stone-100 placeholder:text-stone-600 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-lg border border-stone-800 bg-[#0b0f0d] p-3 font-mono-tabular text-xs">
              <div>
                <span className="text-[10px] uppercase text-stone-500 block">Engine</span>
                <span className="text-stone-100 font-semibold">
                  {editorMode === 'gridlock' ? 'GridLock BFS' : 'Prism GF(2)'}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-stone-500 block">Verified Par</span>
                <span className="text-amber-300 font-bold">
                  {activeVerification.solvable ? `${activeVerification.par} moves` : '—'}
                </span>
              </div>
            </div>

            {formError && (
              <p className="text-xs text-amber-300 leading-relaxed">{formError}</p>
            )}

            {atFreeLimit ? (
              <button
                type="button"
                onClick={onOpenPass}
                className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Crown className="w-4 h-4" />
                Unlock Unlimited Creator with Master Pass
              </button>
            ) : (
              <button
                type="submit"
                disabled={publishing || !activeVerification.solvable}
                className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                {publishing ? 'Publishing...' : 'Publish Verified Puzzle'}
              </button>
            )}
          </form>

          {publishedPuzzle && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4 space-y-3">
              <div>
                <div className="text-xs text-emerald-300 font-semibold">
                  Published to Community Gallery
                </div>
                <div className="font-display text-base font-bold text-stone-100 mt-0.5">
                  {publishedPuzzle.title}
                </div>
                <div className="font-mono-tabular text-xs text-stone-300 mt-0.5">
                  Code: {publishedPuzzle.code} · Par {publishedPuzzle.par}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlayCustomPuzzle(publishedPuzzle)}
                  className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play Now
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCodeUrl(publishedPuzzle.code)}
                  className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
                >
                  {copiedCode === publishedPuzzle.code ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedCode === publishedPuzzle.code ? 'Copied' : 'Share Link'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between border-b border-stone-800 pb-2.5">
          <div>
            <h3 className="font-display text-xl font-bold text-stone-100">
              Community Grid Gallery
            </h3>
            <p className="text-xs text-stone-400">
              Play verified community-created GridLock and Prism Pulse boards or copy a direct challenge link.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="h-8 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {customPuzzles.map((puzzle) => (
            <div
              key={puzzle.code}
              className="rounded-xl border border-stone-800 bg-[#101412] p-4 flex flex-col justify-between gap-3.5 hover:border-amber-300/35 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span className="text-amber-300 font-semibold uppercase">
                    {puzzle.gameId === 'gridlock' ? 'GridLock' : 'Prism Pulse'} · {puzzle.payload.size}×{puzzle.payload.size}
                  </span>
                  <span className="text-stone-400">{puzzle.code}</span>
                </div>
                <h4 className="font-display text-base font-bold text-stone-100 truncate">
                  {puzzle.title}
                </h4>
                <div className="text-xs text-stone-400">
                  by {puzzle.authorName} ·{' '}
                  <span className="capitalize text-stone-300">{puzzle.difficulty}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-y border-stone-800/80 py-2 font-mono-tabular text-xs">
                <div>
                  <span className="text-[10px] uppercase text-stone-500 block">Par</span>
                  <span className="text-stone-100 font-semibold">{puzzle.par}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-stone-500 block">Solves</span>
                  <span className="text-emerald-300 font-semibold">{puzzle.solves}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-stone-500 block">Best</span>
                  <span className="text-amber-300 font-semibold">
                    {puzzle.bestMoves !== null ? `${puzzle.bestMoves}m` : '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onPlayCustomPuzzle(puzzle)}
                  className="flex-1 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play Grid
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCodeUrl(puzzle.code)}
                  className="h-9 px-3 rounded-lg border border-stone-700 bg-stone-900 hover:bg-stone-800 text-xs font-semibold text-stone-200 flex items-center gap-1.5"
                >
                  {copiedCode === puzzle.code ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedCode === puzzle.code ? 'Copied' : 'Link'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

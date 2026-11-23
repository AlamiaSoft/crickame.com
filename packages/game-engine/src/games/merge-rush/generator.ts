import { applyMove, legalMoves, neighbors } from './rules';
import { solve } from './solver';
import {
  DIFFICULTIES,
  plusWild,
  timesWild,
  type Difficulty,
  type Grid,
  type MergeRushPuzzle,
  type Move,
} from './types';

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Split = { t: number; s: number; tVal: number; sVal: number };

function pick<T>(rng: () => number, arr: readonly T[]): T {
  const idx = Math.floor(rng() * arr.length);
  return arr[idx] ?? (arr[0] as T);
}

function weightedPick<T>(rng: () => number, items: readonly T[], weight: (x: T) => number): T {
  let total = 0;
  const ws = items.map((x) => {
    const w = Math.max(0, weight(x));
    total += w;
    return w;
  });
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const w = ws[i] ?? 0;
    r -= w;
    if (r <= 0 && item !== undefined) return item;
  }
  return items[items.length - 1] ?? (items[0] as T);
}

export function tryGenerate(
  rows: number,
  cols: number,
  rng: () => number,
  finalValue: number,
  wildBudget: number,
  chainBias: number,
): { grid: Grid; solution: Move[] } | null {
  const n = rows * cols;
  const grid: Grid = new Array(n).fill(0);
  const start = Math.floor(rng() * n);
  grid[start] = finalValue;
  const reverseMoves: Move[] = [];
  let wilds = wildBudget;
  let last = start;
  let filled = 1;
  const wildEvery = wildBudget > 0 ? Math.max(1, Math.floor((n - 1) / (wildBudget + 1))) : Infinity;

  while (filled < n) {
    const options: Split[] = [];
    const wildOptions: Split[] = [];
    for (let t = 0; t < n; t++) {
      const v = grid[t];
      if (v === undefined || v <= 0) continue;
      for (const s of neighbors(t, rows, cols)) {
        if (grid[s] !== 0) continue;
        if (v % 2 === 0) options.push({ t, s, tVal: v / 2, sVal: v / 2 });
        if (wilds > 0 && v >= 4 && v <= 48) {
          for (let w = 1; w <= 4; w++) {
            const num = v - w;
            if (num < 2) continue;
            wildOptions.push({ t, s, tVal: num, sVal: plusWild(w) });
            wildOptions.push({ t, s, tVal: plusWild(w), sVal: num });
          }
          for (const w of [2, 3]) {
            if (v % w !== 0 || v / w < 2) continue;
            const num = v / w;
            wildOptions.push({ t, s, tVal: num, sVal: timesWild(w) });
            wildOptions.push({ t, s, tVal: timesWild(w), sVal: num });
          }
        }
      }
    }

    const wantWild = wildOptions.length > 0 && (filled % wildEvery === 0 || options.length === 0 || rng() < 0.08);
    const pool = wantWild ? wildOptions : options;
    if (pool.length === 0) return null;

    const lastNeighbours = new Set(neighbors(last, rows, cols));
    const counts = new Map<number, number>();
    for (const c of grid) if (c !== undefined && c > 0) counts.set(c, (counts.get(c) ?? 0) + 1);
    const split = weightedPick(rng, pool, (o) => {
      const v = grid[o.t] ?? 0;
      let w = Math.pow(v, 0.8);
      if (o.t === last || lastNeighbours.has(o.t)) w *= 1 + chainBias * 6;
      if (o.tVal > 0 && o.tVal % 2 === 1 && o.tVal > 1) w *= 0.6;
      const half = o.tVal > 0 ? o.tVal : o.sVal;
      w /= 1 + 0.6 * (counts.get(half) ?? 0) ** 2;
      return w;
    });

    grid[split.t] = split.tVal;
    grid[split.s] = split.sVal;
    if (split.sVal < 0 || split.tVal < 0) wilds--;
    reverseMoves.push({ from: split.s, to: split.t });
    last = rng() < 0.5 ? split.t : split.s;
    filled++;
  }

  if (wildBudget > 0 && wilds === wildBudget) return null;
  return { grid, solution: reverseMoves.reverse() };
}

export function trapRatio(grid: Grid, rows: number, cols: number, maxNodes = 4_000, sample = 12): number {
  let moves = legalMoves(grid, rows, cols);
  if (!moves.length) return 0;
  if (moves.length > sample) {
    const step = moves.length / sample;
    const sampled: Move[] = [];
    for (let k = 0; k < sample; k++) {
      const m = moves[Math.floor(k * step)];
      if (m) sampled.push(m);
    }
    moves = sampled;
  }
  let dead = 0;
  const memo = new Set<string>();
  for (const m of moves) {
    const r = solve(applyMove(grid, m), rows, cols, maxNodes, memo);
    if (r.status === 'unsolvable') dead++;
  }
  return dead / moves.length;
}

const MIN_DISTINCT: Record<Difficulty, number> = { easy: 4, medium: 6, hard: 7 };
const MIN_TRAPS: Record<Difficulty, number> = { easy: 0.15, medium: 0.25, hard: 0.2 };

export function generatePuzzle(level: string, seed: number): MergeRushPuzzle {
  const difficulty: Difficulty = level === 'medium' || level === 'hard' ? level : 'easy';
  const cfg = DIFFICULTIES[difficulty];
  const rng = mulberry32(seed);
  let fallback: { grid: Grid; solution: Move[] } | null = null;
  let targetVal = 0;

  for (let attempt = 0; attempt < 300; attempt++) {
    const finalValue = pick(rng, cfg.finals);
    const wildBudget = cfg.wild[0] + Math.floor(rng() * (cfg.wild[1] - cfg.wild[0] + 1));
    const chainBias = 0.2 + rng() * 0.7;
    const res = tryGenerate(cfg.rows, cfg.cols, rng, finalValue, wildBudget, chainBias);
    if (!res) continue;
    if (Math.max(...res.grid) > 512) continue;
    const distinct = new Set(res.grid.filter((c) => c > 0)).size;
    if (distinct < MIN_DISTINCT[difficulty]) continue;
    if (solve(res.grid, cfg.rows, cfg.cols, 20_000).status !== 'solved') continue;
    fallback ??= res;
    targetVal = finalValue;
    if (trapRatio(res.grid, cfg.rows, cfg.cols) < MIN_TRAPS[difficulty]) continue;
    return {
      game: 'merge-rush',
      level: difficulty,
      seed,
      rows: cfg.rows,
      cols: cfg.cols,
      grid: res.grid,
      solution: res.solution,
      targetValue: finalValue,
    };
  }

  if (!fallback) throw new Error('Could not generate solvable Merge Rush puzzle');
  return {
    game: 'merge-rush',
    level: difficulty,
    seed,
    rows: cfg.rows,
    cols: cfg.cols,
    grid: fallback.grid,
    solution: fallback.solution,
    targetValue: targetVal || 128,
  };
}

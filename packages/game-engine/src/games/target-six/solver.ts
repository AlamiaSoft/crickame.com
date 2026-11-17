import { applyOperator } from './rules';
import type { Operator, SolutionStep } from './types';

const OPS: readonly Operator[] = ['+', '-', '*', '/'];

function without(tiles: number[], i: number, j: number, v: number): number[] {
  const next = tiles.filter((_, idx) => idx !== i && idx !== j);
  next.push(v);
  return next.sort((x, y) => y - x);
}

/** Skip no-op moves (x*1, x/1) — they never help a solution. */
const isNoop = (b: number, op: Operator) => b === 1 && (op === '*' || op === '/');

/**
 * Minimum number of operations needed to produce each reachable value.
 * Steps are fully determined by how many tiles remain, so memoising on the sorted
 * multiset is exact. 2-tile states are not memoised (cheap, and they are the bulk).
 */
export function solveMinSteps(numbers: readonly number[]): Map<number, number> {
  const n = numbers.length;
  const best = new Map<number, number>();
  const seen = new Set<string>();
  const dfs = (tiles: number[]): void => {
    const len = tiles.length;
    if (len < 2) return;
    if (len >= 3) {
      const key = tiles.join(',');
      if (seen.has(key)) return;
      seen.add(key);
    }
    const steps = n - len + 1;
    for (let i = 0; i < len - 1; i++) {
      for (let j = i + 1; j < len; j++) {
        const a = tiles[i] as number;
        const b = tiles[j] as number; // a >= b (sorted descending)
        for (const op of OPS) {
          if (isNoop(b, op)) continue;
          const v = applyOperator(a, b, op);
          if (v === null) continue;
          const prev = best.get(v);
          if (prev === undefined || steps < prev) best.set(v, steps);
          if (len > 2) dfs(without(tiles, i, j, v));
        }
      }
    }
  };
  dfs([...numbers].sort((x, y) => y - x));
  return best;
}

/** A shortest solution (iterative deepening), or null if the target is unreachable. */
export function findSolution(numbers: readonly number[], target: number): SolutionStep[] | null {
  const n = numbers.length;
  const start = [...numbers].sort((x, y) => y - x);
  for (let limit = 1; limit < n; limit++) {
    const seen = new Set<string>();
    const path: SolutionStep[] = [];
    const dfs = (tiles: number[]): boolean => {
      const len = tiles.length;
      const used = n - len;
      if (len < 2 || used >= limit) return false;
      if (len >= 3) {
        const key = tiles.join(',');
        if (seen.has(key)) return false;
        seen.add(key);
      }
      for (let i = 0; i < len - 1; i++) {
        for (let j = i + 1; j < len; j++) {
          const a = tiles[i] as number;
          const b = tiles[j] as number;
          for (const op of OPS) {
            if (isNoop(b, op)) continue;
            const v = applyOperator(a, b, op);
            if (v === null) continue;
            path.push({ a, b, op, result: v });
            if (v === target) return true;
            if (dfs(without(tiles, i, j, v))) return true;
            path.pop();
          }
        }
      }
      return false;
    };
    if (dfs(start)) return [...path];
  }
  return null;
}

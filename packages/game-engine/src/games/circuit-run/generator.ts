import { mulberry32 } from '../../prng';
import { neighbours4, wallKey } from './rules';
import { solvePaths } from './solver';
import type { CircuitRunPuzzle, Difficulty, Wall } from './types';

type RngFn = () => number;

interface LevelConfig {
  size: number;
  waypoints: number;
  walls: number;
  wallBias: number;
}

const LEVELS: Record<Difficulty, LevelConfig> = {
  easy: { size: 6, waypoints: 8, walls: 0, wallBias: 0 },
  medium: { size: 7, waypoints: 7, walls: 6, wallBias: 0.6 },
  hard: { size: 8, waypoints: 6, walls: 12, wallBias: 0.85 },
};

/**
 * Generate a random Hamiltonian path across rows × cols using backbite moves.
 */
export function randomHamiltonianPath(rows: number, cols: number, rng: RngFn): number[] {
  const n = rows * cols;
  const path: number[] = [];

  // Start with a standard snake path
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      path.push(r * cols + (r % 2 ? cols - 1 - k : k));
    }
  }

  const pos = new Int32Array(n);
  const reindex = (from: number) => {
    for (let i = from; i < n; i++) {
      const cell = path[i];
      if (cell !== undefined) pos[cell] = i;
    }
  };
  reindex(0);

  const steps = n * n * 2;
  for (let s = 0; s < steps; s++) {
    if (rng() < 0.5) {
      path.reverse();
      reindex(0);
    }

    const end = path[n - 1];
    const prev = path[n - 2];
    if (end === undefined || prev === undefined) continue;

    const options = neighbours4(end, rows, cols).filter((q) => q !== prev);
    if (options.length === 0) continue;

    const q = options[Math.floor(rng() * options.length)];
    if (q === undefined) continue;

    const i = pos[q];
    if (i === undefined) continue;
    // Reverse segment between i + 1 and n - 1
    let a = i + 1;
    let b = n - 1;
    while (a < b) {
      const tempA = path[a];
      const tempB = path[b];
      if (tempA !== undefined && tempB !== undefined) {
        path[a] = tempB;
        path[b] = tempA;
      }
      a++;
      b--;
    }
    reindex(i + 1);
  }

  return path;
}

/**
 * Deterministically generate a valid Circuit Run puzzle with a unique Hamiltonian solution.
 */
export function generateCircuitRunPuzzle(level: Difficulty = 'easy', seed: number): CircuitRunPuzzle {
  const cfg = LEVELS[level] ?? LEVELS.easy;
  const rng = mulberry32(seed);
  const rows = cfg.size;
  const cols = cfg.size;
  const n = rows * cols;

  for (let attempt = 0; attempt < 25; attempt++) {
    const path = randomHamiltonianPath(rows, cols, rng);
    const pos = new Int32Array(n);
    path.forEach((c, i) => {
      pos[c] = i;
    });

    // Checkpoints distributed along the path
    const way = new Set<number>([0, n - 1]);
    const gaps = cfg.waypoints - 1;
    for (let g = 1; g < gaps; g++) {
      const centre = Math.round((g * (n - 1)) / gaps);
      const jitter = Math.round((rng() - 0.5) * ((n - 1) / gaps) * 0.6);
      way.add(Math.min(n - 2, Math.max(1, centre + jitter)));
    }

    const walls: Wall[] = [];
    const wallSet = new Set<string>();

    for (let step = 0; step < 120; step++) {
      const order = [...way].sort((a, b) => a - b);
      const numbers = new Array(n).fill(0);
      order.forEach((idx, k) => {
        const cell = path[idx];
        if (cell !== undefined) numbers[cell] = k + 1;
      });

      const res = solvePaths(rows, cols, numbers, wallSet);

      if (!res.timeout && res.paths.length === 1) {
        // Trim redundant checkpoints if possible
        for (const idx of order.slice(1, -1)) {
          way.delete(idx);
          const o = [...way].sort((a, b) => a - b);
          const nums = new Array(n).fill(0);
          o.forEach((ix, k) => {
            const cell = path[ix];
            if (cell !== undefined) nums[cell] = k + 1;
          });

          const r = solvePaths(rows, cols, nums, wallSet, 2, 60_000);
          if (r.timeout || r.paths.length !== 1) {
            way.add(idx);
          }
        }

        const final = [...way].sort((a, b) => a - b);
        const nums = new Array(n).fill(0);
        final.forEach((ix, k) => {
          const cell = path[ix];
          if (cell !== undefined) nums[cell] = k + 1;
        });

        return {
          game: 'circuit-run',
          level,
          seed,
          rows,
          cols,
          numbers: nums,
          walls,
          solution: path,
        };
      }

      if (res.timeout || res.paths.length === 0) {
        // Add checkpoint in the middle of the longest gap
        let bestGap = 0;
        let at = -1;
        for (let k = 1; k < order.length; k++) {
          const prev = order[k - 1];
          const curr = order[k];
          if (prev !== undefined && curr !== undefined && curr - prev > bestGap) {
            bestGap = curr - prev;
            at = Math.floor((curr + prev) / 2);
          }
        }
        if (at <= 0 || way.has(at)) break;
        way.add(at);
        continue;
      }

      const rival = res.paths.find((p) => p.some((c, i) => c !== path[i]));
      if (!rival) break;

      // Option 1: add a wall where the rival steps but the true path doesn't
      if (walls.length < cfg.walls && rng() < cfg.wallBias) {
        const steps: Wall[] = [];
        for (let i = 0; i + 1 < rival.length; i++) {
          const a = rival[i];
          const b = rival[i + 1];
          if (a !== undefined && b !== undefined) {
            const posA = pos[a];
            const posB = pos[b];
            if (posA !== undefined && posB !== undefined && Math.abs(posA - posB) !== 1) {
              steps.push([Math.min(a, b), Math.max(a, b)]);
            }
          }
        }

        if (steps.length > 0) {
          const w = steps[Math.floor(rng() * steps.length)];
          if (w) {
            walls.push(w);
            wallSet.add(wallKey(w[0], w[1]));
            continue;
          }
        }
      }

      // Option 2: add checkpoints that the rival visits in the wrong order
      const d = rival.findIndex((c, i) => c !== path[i]);
      if (d >= 0) {
        way.add(d);
        const rivalCell = rival[d];
        if (rivalCell !== undefined) {
          const rivalPos = pos[rivalCell];
          if (rivalPos !== undefined) way.add(rivalPos);
        }
      }
    }
  }

  throw new Error(`Could not generate unique circuit-run puzzle for level ${level} seed ${seed}`);
}

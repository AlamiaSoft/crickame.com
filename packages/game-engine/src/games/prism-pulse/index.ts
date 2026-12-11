/**
 * Prism Pulse — Cosmic Cascade Optical Matrix Engine & Exact GF(2) Solver
 *
 * Lights-Out optical matrix on 4x4, 5x5, 6x6, Daily UTC, and 1v1 Seeded Duel boards.
 * Uses GF(2) Gaussian Elimination with minimum-weight nullspace search for
 * guaranteed optimal Par & interactive Hint steps.
 */

export interface PrismPulseTier {
  id: number;
  label: string;
  name: string;
  size: number;
  scrambleMin: number;
  scrambleMax: number;
  daily: boolean;
}

export interface PrismPulseHintMove {
  idx: number;
  r: number;
  c: number;
}

export const PRISM_PULSE_TIERS: readonly PrismPulseTier[] = [
  { id: 0, label: '4×4', name: 'Spark Matrix', size: 4, scrambleMin: 4, scrambleMax: 6, daily: false },
  { id: 1, label: '5×5', name: 'Prism Core', size: 5, scrambleMin: 6, scrambleMax: 9, daily: false },
  { id: 2, label: '6×6', name: 'Nova Cascade', size: 6, scrambleMin: 8, scrambleMax: 12, daily: false },
  { id: 3, label: 'Daily UTC', name: 'Daily Spectrum', size: 5, scrambleMin: 7, scrambleMax: 10, daily: true },
];

export function createPrismPulseRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getPrismPulseDailySeed(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `DAILY-${y}-${m}-${d}`;
}

export function generatePrismPulseDuelCode(rng: () => number = Math.random): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'DUEL-';
  for (let i = 0; i < 6; i++) {
    const ch = chars[Math.floor(rng() * chars.length)] ?? 'A';
    out += ch;
  }
  return out;
}

export function togglePrismPulseCross(arr: number[], n: number, r: number, c: number): void {
  const dirs: readonly [number, number][] = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
      const idx = nr * n + nc;
      arr[idx] = arr[idx] ? 0 : 1;
    }
  }
}

export function solvePrismPulseGF2(grid: readonly number[], n: number): PrismPulseHintMove[] {
  const m = n * n;
  const rows: Uint8Array[] = [];

  for (let i = 0; i < m; i++) {
    const r = Math.floor(i / n);
    const c = i % n;
    const row = new Uint8Array(m + 1);
    for (let j = 0; j < m; j++) {
      const jr = Math.floor(j / n);
      const jc = j % n;
      if (Math.abs(r - jr) + Math.abs(c - jc) <= 1) {
        row[j] = 1;
      }
    }
    row[m] = grid[i] ? 0 : 1;
    rows.push(row);
  }

  const pivotColForRow = new Int16Array(m).fill(-1);
  const pivotRowForCol = new Int16Array(m).fill(-1);
  let rPtr = 0;

  for (let col = 0; col < m && rPtr < m; col++) {
    let pivot = -1;
    for (let r = rPtr; r < m; r++) {
      const row = rows[r];
      if (row && row[col] === 1) {
        pivot = r;
        break;
      }
    }
    if (pivot === -1) continue;

    if (pivot !== rPtr) {
      const tmp = rows[rPtr]!;
      rows[rPtr] = rows[pivot]!;
      rows[pivot] = tmp;
    }

    const pRow = rows[rPtr]!;
    for (let r = 0; r < m; r++) {
      const curRow = rows[r];
      if (r !== rPtr && curRow && curRow[col] === 1) {
        for (let k = col; k <= m; k++) {
          curRow[k] = (curRow[k] ?? 0) ^ (pRow[k] ?? 0);
        }
      }
    }

    pivotColForRow[rPtr] = col;
    pivotRowForCol[col] = rPtr;
    rPtr++;
  }

  for (let r = rPtr; r < m; r++) {
    const row = rows[r];
    if (row && row[m] === 1) return [];
  }

  const freeCols: number[] = [];
  for (let col = 0; col < m; col++) {
    if (pivotRowForCol[col] === -1) freeCols.push(col);
  }

  const searchBits = Math.min(freeCols.length, 10);
  const totalCombos = 1 << searchBits;
  let bestVec: Uint8Array | null = null;
  let bestWeight = Infinity;

  for (let mask = 0; mask < totalCombos; mask++) {
    const x = new Uint8Array(m);
    for (let b = 0; b < searchBits; b++) {
      const fc = freeCols[b];
      if (fc !== undefined && ((mask >> b) & 1)) {
        x[fc] = 1;
      }
    }
    let weight = 0;
    for (let b = 0; b < searchBits; b++) {
      const fc = freeCols[b];
      if (fc !== undefined) weight += x[fc] ?? 0;
    }

    for (let r = 0; r < rPtr; r++) {
      const pCol = pivotColForRow[r] ?? -1;
      const curRow = rows[r];
      if (pCol < 0 || !curRow) continue;
      let val = curRow[m] ?? 0;
      for (let fIdx = 0; fIdx < searchBits; fIdx++) {
        const fc = freeCols[fIdx];
        if (fc !== undefined && curRow[fc] === 1) {
          val ^= x[fc] ?? 0;
        }
      }
      x[pCol] = val;
      weight += val;
    }

    if (weight < bestWeight) {
      bestWeight = weight;
      bestVec = x;
    }
  }

  const moves: PrismPulseHintMove[] = [];
  if (!bestVec) return moves;
  for (let idx = 0; idx < m; idx++) {
    if (bestVec[idx] === 1) {
      moves.push({ idx, r: Math.floor(idx / n), c: idx % n });
    }
  }
  return moves;
}

export function generatePrismPulseBoard(
  tier: PrismPulseTier,
  seedStr: string,
): { initialGrid: number[]; par: number } {
  const n = tier.size;
  const m = n * n;
  const rng = createPrismPulseRng(seedStr);

  for (let attempt = 0; attempt < 8; attempt++) {
    const grid = new Array<number>(m).fill(1);
    const k = tier.scrambleMin + Math.floor(rng() * (tier.scrambleMax - tier.scrambleMin + 1));
    const indices = Array.from({ length: m }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = indices[i]!;
      indices[i] = indices[j]!;
      indices[j] = tmp;
    }
    for (let t = 0; t < k; t++) {
      const idx = indices[t];
      if (idx !== undefined) {
        togglePrismPulseCross(grid, n, Math.floor(idx / n), idx % n);
      }
    }
    if (grid.some((v) => v === 0)) {
      const solution = solvePrismPulseGF2(grid, n);
      return {
        initialGrid: grid,
        par: solution.length > 0 ? solution.length : k,
      };
    }
  }

  const fallback = new Array<number>(m).fill(1);
  togglePrismPulseCross(fallback, n, 1, 1);
  return { initialGrid: fallback, par: 1 };
}

export function computePrismPulseScore(moves: number, par: number, hintsUsed: number, elapsedSeconds: number): number {
  const overPar = Math.max(0, moves - par);
  const efficiencyBonus = Math.max(0, 500 - overPar * 65 - hintsUsed * 90);
  const speedBonus = Math.max(0, 260 - Math.round(Math.max(0, elapsedSeconds) * 2));
  return Math.min(1600, Math.round(840 + efficiencyBonus + speedBonus));
}

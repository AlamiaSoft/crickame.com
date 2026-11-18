/**
 * GamePad Puzzle Category Engine: Board, Grid & Graph Primitives (P9-06)
 * Provides 2D grid operations, graph pathfinding, and tile shift/merge mechanics.
 */

import type { PuzzleGrid } from '@crickiq/shared';

export interface GridCoordinate {
  row: number;
  col: number;
}

/**
 * Creates a 2D puzzle grid filled with a default value.
 */
export function createGrid<T>(rows: number, cols: number, initialValue: T): PuzzleGrid<T> {
  const cells: T[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () =>
      typeof initialValue === 'object' && initialValue !== null
        ? JSON.parse(JSON.stringify(initialValue))
        : initialValue
    )
  );

  return { rows, cols, cells };
}

/**
 * Clones a 2D puzzle grid deeply.
 */
export function cloneGrid<T>(grid: PuzzleGrid<T>): PuzzleGrid<T> {
  return {
    rows: grid.rows,
    cols: grid.cols,
    cells: grid.cells.map((row) => [...row])
  };
}

/**
 * Safe bounds check for coordinates.
 */
export function isWithinBounds<T>(grid: PuzzleGrid<T>, row: number, col: number): boolean {
  return row >= 0 && row < grid.rows && col >= 0 && col < grid.cols;
}

/**
 * Retrieves a cell safely from a grid or undefined if out of bounds.
 */
export function getGridCell<T>(grid: PuzzleGrid<T>, row: number, col: number): T | undefined {
  if (!isWithinBounds(grid, row, col)) return undefined;
  return grid.cells[row]?.[col];
}

/**
 * Sets a cell value in place. Returns true if within bounds and updated.
 */
export function setGridCell<T>(grid: PuzzleGrid<T>, row: number, col: number, value: T): boolean {
  if (!isWithinBounds(grid, row, col) || !grid.cells[row]) return false;
  grid.cells[row]![col] = value;
  return true;
}

/**
 * Returns orthogonal (and optionally diagonal) neighboring coordinates.
 */
export function getNeighbors<T>(
  grid: PuzzleGrid<T>,
  row: number,
  col: number,
  allowDiagonal = false
): GridCoordinate[] {
  const deltas: [number, number][] = [
    [-1, 0], // Up
    [1, 0],  // Down
    [0, -1], // Left
    [0, 1]   // Right
  ];

  if (allowDiagonal) {
    deltas.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
  }

  const neighbors: GridCoordinate[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (isWithinBounds(grid, nr, nc)) {
      neighbors.push({ row: nr, col: nc });
    }
  }

  return neighbors;
}

/**
 * Breadth-First-Search (BFS) pathfinding on a graph or grid.
 */
export function findShortestPath<T>(
  start: T,
  isGoal: (node: T) => boolean,
  getAdjacent: (node: T) => T[],
  keyFn: (node: T) => string
): T[] | null {
  const queue: { current: T; path: T[] }[] = [{ current: start, path: [start] }];
  const visited = new Set<string>([keyFn(start)]);

  while (queue.length > 0) {
    const { current, path } = queue.shift()!;

    if (isGoal(current)) {
      return path;
    }

    for (const neighbor of getAdjacent(current)) {
      const key = keyFn(neighbor);
      if (!visited.has(key)) {
        visited.add(key);
        queue.push({ current: neighbor, path: [...path, neighbor] });
      }
    }
  }

  return null;
}

export type ShiftDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Shifts and merges a 1D line of numbers (2048/Merge Rush mechanic).
 * Returns shifted line and points gained from merges.
 */
export function shiftAndMergeLine(line: (number | null)[]): {
  newLine: (number | null)[];
  scoreGained: number;
  changed: boolean;
} {
  const filtered = line.filter((v): v is number => v !== null && v > 0);
  const result: number[] = [];
  let scoreGained = 0;

  let i = 0;
  while (i < filtered.length) {
    const currentVal = filtered[i]!;
    const nextVal = i + 1 < filtered.length ? filtered[i + 1] : undefined;

    if (nextVal !== undefined && currentVal === nextVal) {
      const mergedVal = currentVal * 2;
      result.push(mergedVal);
      scoreGained += mergedVal;
      i += 2;
    } else {
      result.push(currentVal);
      i++;
    }
  }

  const padded: (number | null)[] = [...result];
  while (padded.length < line.length) {
    padded.push(null);
  }

  const changed = line.some((val, idx) => val !== padded[idx]);

  return { newLine: padded, scoreGained, changed };
}

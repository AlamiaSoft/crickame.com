import { describe, expect, it } from 'vitest';
import { calculateGridLockScore, createDailyGridLockPuzzle, validateGridLockPath, validateGridLockProgress } from '../src/games/gridlock';

function expectedRoute(date: string, size: number): number[] {
  const base: number[] = [];
  for (let row = 0; row < size; row += 1) {
    if (row % 2 === 0) for (let col = 0; col < size; col += 1) base.push(row * size + col);
    else for (let col = size - 1; col >= 0; col -= 1) base.push(row * size + col);
  }
  const seed = date.split('').reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261) || 1;
  const transform = seed % 8;
  return base.map((cell) => {
    const row = Math.floor(cell / size), col = cell % size;
    if (transform === 1) return col * size + size - 1 - row;
    if (transform === 2) return (size - 1 - row) * size + size - 1 - col;
    if (transform === 3) return (size - 1 - col) * size + row;
    if (transform === 4) return row * size + size - 1 - col;
    if (transform === 5) return (size - 1 - row) * size + col;
    if (transform === 6) return col * size + row;
    if (transform === 7) return (size - 1 - col) * size + size - 1 - row;
    return cell;
  });
}

describe('GridLock daily challenge', () => {
  it('is deterministic for a given UTC date', () => {
    expect(createDailyGridLockPuzzle('2026-11-12')).toEqual(createDailyGridLockPuzzle('2026-11-12'));
  });

  it('generates valid, varied checkpoint routes across all eight board symmetries', () => {
    const transforms = new Set<number>();
    const checkpointPatterns = new Set<string>();
    for (let day = 0; day < 12; day += 1) {
      const date = new Date(Date.UTC(2026, 10, 1 + day)).toISOString().slice(0, 10);
      const puzzle = createDailyGridLockPuzzle(date);
      const seed = date.split('').reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261) || 1;
      transforms.add(seed % 8);
      const route = expectedRoute(date, puzzle.size);
      checkpointPatterns.add(puzzle.checkpoints.join(','));
      expect(validateGridLockPath(puzzle, route).valid).toBe(true);
      expect(puzzle.checkpoints[0]).toBe(route[0]);
      expect(puzzle.checkpoints[puzzle.checkpoints.length - 1]).toBe(route[route.length - 1]);
      const checkpointPositions = puzzle.checkpoints.map((cell) => route.indexOf(cell));
      expect(checkpointPositions.every((position, index) => index === 0 || position > checkpointPositions[index - 1]!)).toBe(true);
      expect(puzzle.checkpoints.length).toBeGreaterThanOrEqual(6);
      expect(puzzle.checkpoints.length).toBeLessThanOrEqual(8);
    }
    expect(transforms.size).toBe(8);
    expect(checkpointPatterns.size).toBe(12);
  });

  it('accepts valid partial progress and rejects invalid partial progress', () => {
    const date = '2026-11-12';
    const puzzle = createDailyGridLockPuzzle(date);
    const route = expectedRoute(date, puzzle.size);
    expect(validateGridLockProgress(puzzle, route.slice(0, 12)).valid).toBe(true);
    expect(validateGridLockProgress(puzzle, route.slice(0, 0)).valid).toBe(false);
    const invalid = [...route.slice(0, 12)];
    invalid[5] = invalid[2]!;
    expect(validateGridLockProgress(puzzle, invalid).valid).toBe(false);
  });

  it('rejects repeated, diagonal, incomplete and out-of-order paths', () => {
    const puzzle = createDailyGridLockPuzzle('2026-11-12');
    const route = expectedRoute('2026-11-12', puzzle.size);
    expect(validateGridLockPath(puzzle, route.slice(0, -1)).valid).toBe(false);
    const repeated = [...route];
    repeated[2] = repeated[0]!;
    expect(validateGridLockPath(puzzle, repeated).valid).toBe(false);
    const diagonal = [...route];
    diagonal[1] = (diagonal[0] || 0) + puzzle.size + 1;
    expect(validateGridLockPath(puzzle, diagonal).valid).toBe(false);
    const outOfOrder = [...route];
    [outOfOrder[4], outOfOrder[8]] = [outOfOrder[8]!, outOfOrder[4]!];
    expect(validateGridLockPath(puzzle, outOfOrder).valid).toBe(false);
  });

  it('rejects invalid dates and keeps scores bounded', () => {
    expect(() => createDailyGridLockPuzzle('2026-02-31')).toThrow();
    expect(calculateGridLockScore(0)).toBe(1000);
    expect(calculateGridLockScore(30)).toBe(940);
    expect(calculateGridLockScore(900)).toBe(100);
    expect(calculateGridLockScore(-10)).toBe(1000);
  });
});

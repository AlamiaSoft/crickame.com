import { describe, expect, it } from 'vitest';
import { calculateGridLockScore, createDailyGridLockPuzzle, validateGridLockPath } from '../src/games/gridlock';

function expectedRoute(date: string, size: number): number[] {
  const base: number[] = [];
  for (let row = 0; row < size; row += 1) {
    if (row % 2 === 0) for (let col = 0; col < size; col += 1) base.push(row * size + col);
    else for (let col = size - 1; col >= 0; col -= 1) base.push(row * size + col);
  }
  const day = Math.floor((Date.parse(`${date}T00:00:00Z`) - Date.UTC(2020, 0, 1)) / 86400000);
  const transform = ((day % 4) + 4) % 4;
  return base.map((cell) => {
    const row = Math.floor(cell / size), col = cell % size;
    if (transform === 1) return col * size + size - 1 - row;
    if (transform === 2) return (size - 1 - row) * size + size - 1 - col;
    if (transform === 3) return (size - 1 - col) * size + row;
    return cell;
  });
}

describe('GridLock daily challenge', () => {
  it('is deterministic for a given UTC date', () => {
    expect(createDailyGridLockPuzzle('2026-11-12')).toEqual(createDailyGridLockPuzzle('2026-11-12'));
  });

  it('generates valid checkpoint routes across all four board transforms', () => {
    for (let day = 0; day < 12; day += 1) {
      const date = new Date(Date.UTC(2026, 10, 1 + day)).toISOString().slice(0, 10);
      const puzzle = createDailyGridLockPuzzle(date);
      const route = expectedRoute(date, puzzle.size);
      expect(validateGridLockPath(puzzle, route).valid).toBe(true);
      expect(puzzle.checkpoints).toEqual(route.filter((_, index) => index % 4 === 0));
    }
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

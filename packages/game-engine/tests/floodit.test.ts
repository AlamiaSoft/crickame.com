import { describe, expect, it } from 'vitest';
import {
  applyFloodItCommand,
  buildFloodItShareText,
  calculateFloodItScore,
  createInitialFloodItState,
  floodItAdapter,
  generateFloodItConfig,
  getOrGenerateDailyFloodItConfig,
} from '../src/games/floodit';

describe('FloodIt Engine', () => {
  it('generates deterministic daily configs and practice difficulties', () => {
    const d1 = getOrGenerateDailyFloodItConfig('2026-12-07');
    const d2 = getOrGenerateDailyFloodItConfig('2026-12-07');
    expect(d1.initialBoard).toEqual(d2.initialBoard);
    expect(d1.size).toBe(12);
    expect(d1.maxTurns).toBe(22);

    const easy = generateFloodItConfig('easy', 42);
    expect(easy.size).toBe(10);
    expect(easy.maxTurns).toBe(19);
  });

  it('expands connected region, rejects same-color no-op, and supports undo', () => {
    const config = {
      id: 'test-flood',
      difficulty: 'easy' as const,
      size: 2,
      maxTurns: 4,
      colorCount: 6,
      seed: 1,
      initialBoard: [0, 1, 1, 2],
    };
    let state = createInitialFloodItState(config);
    expect(state.capturedCount).toBe(1);

    // Same color rejected
    const noop = applyFloodItCommand(state, { type: 'FLOOD', color: 0 }, config);
    expect(noop.accepted).toBe(false);

    // Flood to color 1 captures both adjacent 1s
    const step1 = applyFloodItCommand(state, { type: 'FLOOD', color: 1 }, config);
    expect(step1.accepted).toBe(true);
    expect(step1.state.capturedCount).toBe(3);
    expect(step1.state.turnsUsed).toBe(1);

    // Undo restores previous board
    const undone = applyFloodItCommand(step1.state, { type: 'UNDO' }, config);
    expect(undone.accepted).toBe(true);
    expect(undone.state.capturedCount).toBe(1);
    expect(undone.state.turnsUsed).toBe(0);

    // Finish winning on move 2
    const step2 = applyFloodItCommand(step1.state, { type: 'FLOOD', color: 2 }, config);
    expect(step2.state.status).toBe('won');
    expect(calculateFloodItScore(step2.state)).toBeGreaterThan(600);
    expect(buildFloodItShareText(step2.state, 'Daily')).toContain('2/4');
    expect(floodItAdapter.validateCompletion(step2.state, config, { playerId: 'p1', date: '2026-12-07', now: new Date() }).valid).toBe(true);
  });
});

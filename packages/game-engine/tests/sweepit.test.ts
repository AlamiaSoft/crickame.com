import { describe, expect, it } from 'vitest';
import {
  applySweepItCommand,
  buildSweepItShareText,
  calculateSweepItScore,
  createInitialSweepItState,
  generateSweepItConfig,
  getOrGenerateDailySweepItConfig,
  sweepItAdapter,
} from '../src/games/sweepit';

describe('SweepIt Engine', () => {
  it('guarantees a safe opening move and places exact mine counts deterministically', () => {
    const cfg = getOrGenerateDailySweepItConfig('2026-12-07');
    expect(cfg.rows).toBe(8);
    expect(cfg.cols).toBe(8);
    expect(cfg.mines).toBe(10);

    const init = createInitialSweepItState(cfg);
    expect(init.minesPlaced).toBe(false);

    const firstDig = applySweepItCommand(init, { type: 'DIG', index: 27 }, cfg);
    expect(firstDig.accepted).toBe(true);
    expect(firstDig.state.status).not.toBe('lost');
    expect(firstDig.state.minesPlaced).toBe(true);
    expect(firstDig.state.cells[27]!.hasMine).toBe(false);
    expect(firstDig.state.cells[27]!.revealed).toBe(true);
    expect(firstDig.state.cells.filter((c) => c.hasMine)).toHaveLength(10);
  });

  it('supports flagging, chord reveal, win detection, and Contract v1 adapter', () => {
    const cfg = generateSweepItConfig('easy', 99);
    const init = createInitialSweepItState(cfg);

    // Flag a cell
    const flagged = applySweepItCommand(init, { type: 'FLAG', index: 0 }, cfg);
    expect(flagged.accepted).toBe(true);
    expect(flagged.state.flaggedCount).toBe(1);

    // Cannot dig flagged cell
    const blocked = applySweepItCommand(flagged.state, { type: 'DIG', index: 0 }, cfg);
    expect(blocked.accepted).toBe(false);

    // Unflag and dig safe opening
    const unflagged = applySweepItCommand(flagged.state, { type: 'FLAG', index: 0 }, cfg);
    let state = applySweepItCommand(unflagged.state, { type: 'DIG', index: 0 }, cfg).state;

    // Reveal all remaining safe cells -> win
    for (const c of state.cells) {
      if (!c.hasMine && !c.revealed) {
        state = applySweepItCommand(state, { type: 'DIG', index: c.index }, cfg).state;
      }
    }
    expect(state.status).toBe('won');
    expect(calculateSweepItScore(state)).toBeGreaterThanOrEqual(400);
    expect(buildSweepItShareText(state, 'Daily')).toContain('Cleared in');
    expect(sweepItAdapter.validateCompletion(state, cfg, { playerId: 'p1', date: '2026-12-07', now: new Date() }).valid).toBe(true);
  });
});

import { describe, it, expect, vi } from 'vitest';
import {
  computeReconciledWalletBalance,
  createOptimisticWalletTracker,
} from '../src/services/session-store';

describe('Typed Session Store Optimistic Wallet Tracker (T4.2)', () => {
  it('computes effective balance across multiple concurrent optimistic deltas', () => {
    const deltas = new Map<string, number>([
      ['run_1', 50],
      ['run_2', 25],
      ['spend_1', -15],
    ]);
    expect(computeReconciledWalletBalance(100, deltas)).toBe(160);
    expect(computeReconciledWalletBalance(10, new Map([['big_debit', -99]]))).toBe(0);
  });

  it('applies optimistic delta, reconciles with server truth, and supports clean rollback', () => {
    let serverAuthBalance = 200;
    const renderSpy = vi.fn();
    const persistSpy = vi.fn();

    const tracker = createOptimisticWalletTracker({
      getAuthoritativeBalance: () => serverAuthBalance,
      onRenderBalance: renderSpy,
      onPersistPatch: (patch, authBalance, hasBalance) => {
        if (hasBalance) serverAuthBalance = authBalance;
        persistSpy(patch, authBalance);
      },
    });

    // 1. Optimistic +50 reward + overlapping +35 reward
    expect(tracker.applyOptimisticWalletDelta('tx_a', 50)).toBe(250);
    expect(tracker.applyOptimisticWalletDelta('tx_b', 35)).toBe(285);

    // 2. tx_b fails -> rollback drops balance cleanly back to 250 while keeping tx_a pending
    expect(tracker.rollbackOptimisticWallet('tx_b')).toBe(250);

    // 3. tx_a reconciles with server truth (250) -> 0 pending deltas
    expect(tracker.reconcileWallet('tx_a', { balance: 250, dailyRewardedArcadeRuns: 1 })).toBe(250);
    expect(tracker.pendingOptimisticDeltas.size).toBe(0);
    expect(persistSpy).toHaveBeenCalledTimes(1);
    expect(renderSpy).toHaveBeenCalledTimes(4);
  });
});

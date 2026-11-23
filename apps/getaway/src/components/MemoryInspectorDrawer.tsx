import React from 'react';
import { Brain, Check, Cpu, Eye, ShieldAlert, X } from 'lucide-react';
import { ENDGAME_CARD_THRESHOLD } from '../engine/botMemory';
import { isRedSuit, rankLabel, SUIT_NAME, SUIT_SYMBOL, SUITS } from '../engine/deck';
import { BotMemorySnapshot, GameState } from '../engine/types';

interface MemoryInspectorDrawerProps {
  open: boolean;
  state: GameState;
  observerId: number;
  snapshot: BotMemorySnapshot | null;
  lastBotNote: string | null;
  onSelectObserver: (seatId: number) => void;
  onClose: () => void;
}

export const MemoryInspectorDrawer: React.FC<MemoryInspectorDrawerProps> = ({
  open,
  state,
  observerId,
  snapshot,
  lastBotNote,
  onSelectObserver,
  onClose,
}) => {
  if (!open || !snapshot) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Live Bot Memory Inspector"
        className="relative z-10 w-full max-w-md h-full bg-[#111513] border-l border-amber-200/15 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-800">
          <div className="flex items-center gap-2.5">
            <Brain className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-semibold text-stone-100">
              Live Bot Memory Inspector
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close memory inspector"
            className="p-2 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto drawer-scroll px-5 py-5 space-y-6">
          {/* Perspective Selector */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-stone-300 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-stone-400" />
                Memory Perspective
              </span>
              <span className="text-[11px] text-stone-400 font-mono-tabular">
                {snapshot.totalRemainingCards} cards in play
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectObserver(p.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    observerId === p.id
                      ? 'bg-amber-500 text-stone-950 font-semibold'
                      : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  {p.name}
                  {p.escaped ? ' (Safe)' : ''}
                </button>
              ))}
            </div>
          </section>

          {/* Solver & Heads-Up Deduction Status */}
          <section className="rounded-xl bg-stone-900/90 border border-stone-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-300 font-medium flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-amber-400" />
                Endgame Alpha-Beta Solver
              </span>
              <span
                className={`font-mono-tabular font-semibold ${
                  snapshot.endgameSolverActive
                    ? 'text-amber-300'
                    : 'text-stone-400'
                }`}
              >
                {snapshot.endgameSolverActive
                  ? 'ACTIVE (≤14 cards)'
                  : `Standby (${snapshot.totalRemainingCards} / ${ENDGAME_CARD_THRESHOLD})`}
              </span>
            </div>
            {snapshot.isHeadsUp && (
              <div className="text-[11px] text-emerald-300 font-medium">
                Heads-Up Exact Deduction Active — 100% of opponent&apos;s hand resolved from Unseen Pool.
              </div>
            )}
            {lastBotNote && (
              <div className="pt-2 border-t border-stone-800 text-[11px] text-stone-300 leading-relaxed">
                <span className="text-stone-500">Latest AI Move: </span>
                {lastBotNote}
              </div>
            )}
          </section>

          {/* Unseen Cards & Dynamic Suit Danger */}
          <section>
            <div className="flex items-baseline justify-between mb-2.5">
              <h3 className="text-sm font-semibold text-stone-200">
                Unseen Cards &amp; Suit Danger
              </h3>
              <span className="text-xs text-stone-400 font-mono-tabular">
                {snapshot.unseenPool.length} unseen · {state.burnedPile.length} burned
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SUITS.map((suit) => {
                const info = snapshot.suitDanger[suit];
                const red = isRedSuit(suit);
                const riskPct = Math.round(info.voidRisk * 100);
                return (
                  <div
                    key={suit}
                    className={`rounded-xl border p-3 ${
                      info.highThullaRisk
                        ? 'bg-red-950/35 border-red-500/40'
                        : 'bg-stone-900/80 border-stone-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-stone-200 flex items-center gap-1.5">
                        <span className={red ? 'text-red-400 text-sm' : 'text-stone-100 text-sm'}>
                          {SUIT_SYMBOL[suit]}
                        </span>
                        {SUIT_NAME[suit]}
                      </span>
                      <span className="font-mono-tabular text-sm font-bold text-stone-100">
                        {info.unseenCount}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full rounded-full bg-stone-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-200 ${
                          riskPct >= 65
                            ? 'bg-red-500'
                            : riskPct >= 30
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.max(4, riskPct)}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="text-stone-400 font-mono-tabular">
                        Void risk {riskPct}%
                      </span>
                      {info.highThullaRisk ? (
                        <span className="text-red-300 font-semibold flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3" />
                          Risk
                        </span>
                      ) : (
                        <span className="text-emerald-400">Safe</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* N x 4 Void Matrix */}
          <section>
            <div className="flex items-baseline justify-between mb-2">
              <h3 className="text-sm font-semibold text-stone-200">
                N × 4 Void Matrix
              </h3>
              <span className="text-[11px] text-stone-400">
                ✓ Possible · VOID Confirmed
              </span>
            </div>

            <div className="rounded-xl border border-stone-800 overflow-hidden bg-stone-950/60">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-stone-800 bg-stone-900/90 text-stone-400">
                    <th className="py-2 px-3 text-left font-medium">Player</th>
                    {SUITS.map((suit) => (
                      <th key={suit} className="py-2 px-2 text-center font-semibold">
                        <span className={isRedSuit(suit) ? 'text-red-400' : 'text-stone-200'}>
                          {SUIT_SYMBOL[suit]}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-800/70">
                  {state.players.map((p) => {
                    const row = snapshot.voidMatrix[p.id];
                    return (
                      <tr
                        key={p.id}
                        className={p.escaped ? 'opacity-45' : ''}
                      >
                        <td className="py-2 px-3 font-medium text-stone-200 whitespace-nowrap">
                          {p.name}
                          {p.id === observerId && (
                            <span className="ml-1 text-[10px] text-amber-400">
                              (You)
                            </span>
                          )}
                          <span className="ml-1.5 text-[10px] font-mono-tabular text-stone-500">
                            {p.escaped ? 'Safe' : `${p.hand.length}`}
                          </span>
                        </td>
                        {SUITS.map((suit) => {
                          const isVoid = row?.[suit] ?? false;
                          return (
                            <td key={suit} className="py-2 px-1 text-center">
                              {isVoid ? (
                                <span className="inline-block px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-mono-tabular text-[10px] font-bold">
                                  VOID
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center justify-center text-emerald-400"
                                  aria-label="May hold suit"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Known Pickup Cards per Opponent */}
          <section>
            <h3 className="text-sm font-semibold text-stone-200 mb-2">
              Known Opponent Cards (Thulla Pickups)
            </h3>
            <div className="space-y-2.5">
              {state.players
                .filter((p) => p.id !== observerId && !p.escaped)
                .map((opp) => {
                  const known = snapshot.knownCards[opp.id] ?? [];
                  return (
                    <div
                      key={opp.id}
                      className="rounded-xl border border-stone-800 bg-stone-900/60 p-3"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-stone-200">
                          {opp.name}
                        </span>
                        <span className="text-[11px] font-mono-tabular text-stone-400">
                          {known.length} / {opp.hand.length} known
                        </span>
                      </div>
                      {known.length === 0 ? (
                        <p className="text-[11px] text-stone-500">
                          No revealed Thulla pickup cards currently held.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {known.map((card) => {
                            const red = isRedSuit(card.suit);
                            return (
                              <span
                                key={card.id}
                                className={`inline-flex items-center px-2 py-0.5 rounded bg-[#fdfcf8] text-xs font-bold font-mono-tabular shadow-sm ${
                                  red ? 'text-red-700' : 'text-stone-900'
                                }`}
                              >
                                {rankLabel(card.rank)}
                                {SUIT_SYMBOL[card.suit]}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};

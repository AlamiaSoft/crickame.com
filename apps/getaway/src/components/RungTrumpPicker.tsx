import React from 'react';
import { Crown } from 'lucide-react';
import { isRedSuit, SUIT_NAME, SUIT_SYMBOL, SUITS } from '../engine/deck';
import type { Card, Suit } from '../engine/types';

interface RungTrumpPickerProps {
  hand5: Card[];
  onSelectTrump: (suit: Suit) => void;
}

export const RungTrumpPicker: React.FC<RungTrumpPickerProps> = ({
  hand5,
  onSelectTrump,
}) => {
  const counts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
  for (const c of hand5) {
    counts[c.suit] += 1;
  }

  return (
    <div
      role="dialog"
      aria-label="Choose Rung Trump Suit"
      className="pointer-events-auto relative z-30 w-full max-w-[330px] rounded-2xl bg-[#101613]/95 border border-amber-300/45 px-4 py-3.5 shadow-[0_18px_48px_rgba(0,0,0,0.75)] backdrop-blur-md"
    >
      <div className="flex items-center justify-center gap-1.5 text-center mb-2.5">
        <Crown className="w-4 h-4 text-amber-400 shrink-0" />
        <h2 className="font-display text-sm sm:text-base font-bold text-amber-100">
          Declare Rung (Trump)
        </h2>
      </div>
      <p className="text-[11px] text-stone-400 text-center mb-3">
        Inspect your 5 cards below and choose the trump suit
      </p>

      <div className="grid grid-cols-2 gap-2">
        {SUITS.map((suit) => {
          const red = isRedSuit(suit);
          const count = counts[suit];
          return (
            <button
              key={suit}
              type="button"
              onClick={() => onSelectTrump(suit)}
              className={`min-h-[46px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                red
                  ? 'bg-stone-950/90 border-red-400/35 hover:border-red-400 hover:bg-red-950/40 text-red-200'
                  : 'bg-stone-950/90 border-stone-600/60 hover:border-amber-300 hover:bg-stone-800/80 text-stone-100'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`text-xl leading-none ${
                    red ? 'text-red-400' : 'text-stone-100'
                  }`}
                >
                  {SUIT_SYMBOL[suit]}
                </span>
                <span className="text-xs sm:text-sm font-bold truncate">
                  {SUIT_NAME[suit]}
                </span>
              </span>
              <span
                className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full text-[11px] font-mono-tabular font-bold ${
                  count >= 2
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                    : 'bg-stone-800 text-stone-400'
                }`}
                title={`You hold ${count} ${SUIT_NAME[suit]} in your 5-card hand`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

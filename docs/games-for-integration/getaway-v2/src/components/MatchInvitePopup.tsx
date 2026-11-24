import React, { useEffect, useRef } from 'react';
import { Check, Coins, Users, X } from 'lucide-react';
import { formatCoins } from '../engine/economy';
import { soundEngine } from '../engine/sound';
import type { MatchInvite } from '../multiplayer/types';

interface MatchInvitePopupProps {
  invites: MatchInvite[];
  onAccept: (code: string) => void;
  onDecline: (code: string) => void;
}

export const MatchInvitePopup: React.FC<MatchInvitePopupProps> = ({
  invites,
  onAccept,
  onDecline,
}) => {
  const seenCodesRef = useRef<Set<string>>(new Set());

  // Play a gentle chime strictly when a genuinely new match invite arrives
  useEffect(() => {
    let hasNew = false;
    for (const inv of invites) {
      if (!seenCodesRef.current.has(inv.code)) {
        seenCodesRef.current.add(inv.code);
        hasNew = true;
      }
    }
    if (hasNew) {
      soundEngine.playInviteChime();
    }
  }, [invites]);

  if (invites.length === 0) return null;

  const primary = invites[0];
  const extraCount = invites.length - 1;
  const maxPot = primary.maxPlayers * primary.bootAmount;
  const diffLabel =
    primary.difficulty === 'easy'
      ? 'Easy'
      : primary.difficulty === 'medium'
      ? 'Medium'
      : 'Hard';

  const gameLabel =
    primary.gameType === 'rung'
      ? `Rung · ${primary.rungVariant === 'double_sar' ? 'Double Sar' : 'Single Sar'}`
      : 'Getaway';

  return (
    <aside
      role="alertdialog"
      aria-live="polite"
      aria-label="Incoming match request"
      className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 sm:w-[360px] rounded-2xl bg-[#111714]/98 border border-emerald-400/50 shadow-[0_16px_48px_rgba(0,0,0,0.75)] p-4 space-y-3 transition-all"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0 mt-0.5">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              {gameLabel}
            </div>
            <h3 className="font-display text-sm font-bold text-amber-100 leading-snug text-balance">
              {primary.requesterName} is asking for a match
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-stone-300">
              <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                <Coins className="w-3 h-3 shrink-0" />
                {formatCoins(primary.bootAmount)} Boot
              </span>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span>
                {primary.filledSeats}/{primary.maxPlayers} joined
              </span>
              <span aria-hidden="true" className="text-stone-600">
                ·
              </span>
              <span>Up to {formatCoins(maxPot)} Pot</span>
            </div>
            <div className="mt-0.5 text-[10px] text-stone-400">
              Room {primary.code} · {diffLabel} · Start anytime once 2+ join
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDecline(primary.code)}
          aria-label="Dismiss match request"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => onDecline(primary.code)}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-stone-700 hover:bg-stone-800 text-xs font-semibold text-stone-300 transition-colors whitespace-nowrap"
        >
          Decline
        </button>
        <button
          type="button"
          onClick={() => onAccept(primary.code)}
          className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors shadow-[0_6px_20px_rgba(16,185,129,0.3)] whitespace-nowrap"
        >
          <Check className="w-4 h-4" />
          Accept &amp; Join
        </button>
      </div>

      {extraCount > 0 && (
        <div className="text-[10px] text-stone-400 text-right font-mono-tabular">
          +{extraCount} more open match {extraCount === 1 ? 'request' : 'requests'}
        </div>
      )}
    </aside>
  );
};

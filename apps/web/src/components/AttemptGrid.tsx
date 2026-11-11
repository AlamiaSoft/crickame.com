import React from 'react';
import { MAX_ATTEMPTS } from '@crickiq/shared';
import { Check, X } from 'lucide-react';

export interface PastAttempt {
  guess: string;
  isCorrect: boolean;
}

interface AttemptGridProps {
  attempts: PastAttempt[];
}

export const AttemptGrid: React.FC<AttemptGridProps> = ({ attempts }) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs text-slate-400 px-1 font-medium">
        <span>Attempts ({attempts.length}/{MAX_ATTEMPTS})</span>
        <span className="text-[11px] text-slate-400">Max 6 Guesses</span>
      </div>

      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: MAX_ATTEMPTS }).map((_, i) => {
          const attempt = attempts[i];
          const isFilled = !!attempt;
          const isCurrent = i === attempts.length;

          let badgeColor = 'bg-slate-900 border-slate-800 text-slate-600';
          if (isFilled) {
            badgeColor = attempt.isCorrect
              ? 'bg-emerald-600/30 border-emerald-500 text-emerald-300 font-bold'
              : 'bg-rose-950/40 border-rose-800/80 text-rose-300';
          } else if (isCurrent) {
            badgeColor = 'bg-slate-800/80 border-slate-700 ring-2 ring-emerald-500/50';
          }

          return (
            <div
              key={i}
              className={`h-12 rounded-xl border flex flex-col items-center justify-center transition-all ${badgeColor}`}
            >
              {isFilled ? (
                <>
                  {attempt.isCorrect ? (
                    <Check className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <X className="w-4 h-4 text-rose-400" />
                  )}
                  <span className="text-[9px] truncate max-w-[44px] px-0.5 mt-0.5">
                    {attempt.guess}
                  </span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-500">{i + 1}</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React from 'react';
import { PublicPuzzleDTO, ProgressiveHint } from '@crickiq/shared';
import { Lock, Unlock, Lightbulb } from 'lucide-react';

interface PuzzleCardProps {
  puzzle: PublicPuzzleDTO;
  revealedHints: ProgressiveHint[];
}

export const PuzzleCard: React.FC<PuzzleCardProps> = ({ puzzle, revealedHints }) => {
  return (
    <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
      {/* Category Pill and Difficulty */}
      <div className="flex items-center justify-between text-xs">
        <span className="bg-emerald-950/60 border border-emerald-700/50 text-emerald-400 px-2.5 py-1 rounded-full font-semibold uppercase tracking-wider">
          {puzzle.categoryLabel}
        </span>
        <span className="text-slate-400 capitalize">
          Difficulty: <strong className="text-slate-200">{puzzle.difficulty}</strong>
        </span>
      </div>

      {/* Primary Mystery Question */}
      <div className="space-y-1">
        <p className="text-xs uppercase tracking-wider text-slate-400 font-semibold">Today's Mystery</p>
        <h2 className="text-lg md:text-xl font-medium text-slate-100 leading-snug">
          "{puzzle.question}"
        </h2>
      </div>

      {/* Progressive Hint List */}
      <div className="space-y-2 pt-2 border-t border-slate-800/80">
        <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
          <span className="flex items-center gap-1.5">
            <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
            Progressive Clues
          </span>
          <span>
            {revealedHints.length} of {puzzle.totalHints} Unlocked
          </span>
        </div>

        <div className="space-y-2">
          {Array.from({ length: puzzle.totalHints }, (_, i) => {
            const hintOrder = i + 1;
            const unlocked = revealedHints.find((h) => h.order === hintOrder);

            return (
              <div
                key={hintOrder}
                className={`p-3 rounded-xl border transition-all text-sm flex items-start gap-3 ${
                  unlocked
                    ? 'bg-amber-950/20 border-amber-800/40 text-amber-200'
                    : 'bg-slate-950/40 border-slate-800/50 text-slate-400'
                }`}
              >
                <div className="mt-0.5">
                  {unlocked ? (
                    <Unlock className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </div>
                <div className="flex-1">
                  <span className="text-xs uppercase tracking-wider font-semibold block mb-0.5 text-slate-400">
                    Clue {hintOrder}
                  </span>
                  {unlocked ? (
                    <p className="leading-relaxed text-slate-200">{unlocked.text}</p>
                  ) : (
                    <p className="italic text-xs text-slate-400">
                      Unlocks on attempt #{hintOrder}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

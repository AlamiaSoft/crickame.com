import React, { useState } from 'react';
import { Send, Loader2 } from 'lucide-react';

interface GuessInputProps {
  onSubmit: (guess: string) => Promise<void>;
  disabled: boolean;
  isSubmitting: boolean;
}

export const GuessInput: React.FC<GuessInputProps> = ({ onSubmit, disabled, isSubmitting }) => {
  const [guess, setGuess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guess.trim();
    if (!trimmed || disabled || isSubmitting) return;

    await onSubmit(trimmed);
    setGuess('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="relative flex items-center">
        <input
          type="text"
          value={guess}
          onChange={(e) => setGuess(e.target.value)}
          disabled={disabled || isSubmitting}
          placeholder={disabled ? 'Game completed' : 'Enter your guess (e.g. player name, match)...'}
          className="w-full bg-slate-900 border border-slate-700 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 rounded-xl px-4 py-3.5 pr-12 text-sm text-white placeholder-slate-500 outline-none transition disabled:opacity-50"
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
        />

        <button
          type="submit"
          disabled={!guess.trim() || disabled || isSubmitting}
          className="absolute right-2 p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white disabled:opacity-30 disabled:pointer-events-none transition"
          aria-label="Submit Guess"
        >
          {isSubmitting ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Send className="w-5 h-5" />
          )}
        </button>
      </div>
      <p className="text-[11px] text-slate-500 text-center">
        Aliases and common spellings are recognized. Type accurately!
      </p>
    </form>
  );
};

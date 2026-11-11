import React, { useState, useEffect } from 'react';
import { PublicPuzzleDTO, ProgressiveHint, TerminalResultDTO, PlayerStatsDTO } from '@crickiq/shared';
import { Header } from './components/Header';
import { PuzzleCard } from './components/PuzzleCard';
import { AttemptGrid, PastAttempt } from './components/AttemptGrid';
import { GuessInput } from './components/GuessInput';
import { ResultModal } from './components/ResultModal';
import { StatsModal } from './components/StatsModal';
import { fetchDailyPuzzle, submitGuess, fetchPlayerStats } from './services/api';
import { Loader2, AlertCircle } from 'lucide-react';

export const App: React.FC = () => {
  const [puzzle, setPuzzle] = useState<PublicPuzzleDTO | null>(null);
  const [revealedHints, setRevealedHints] = useState<ProgressiveHint[]>([]);
  const [attempts, setAttempts] = useState<PastAttempt[]>([]);
  const [terminalResult, setTerminalResult] = useState<TerminalResultDTO | null>(null);
  const [playerStats, setPlayerStats] = useState<PlayerStatsDTO | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showStatsModal, setShowStatsModal] = useState(false);
  const [startTime] = useState<number>(Date.now());

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [dailyData, statsData] = await Promise.all([
          fetchDailyPuzzle(),
          fetchPlayerStats().catch(() => null)
        ]);

        setPuzzle(dailyData);
        setRevealedHints(dailyData.revealedHints || []);
        if (statsData) setPlayerStats(statsData);
      } catch (err: any) {
        setError(err.message || 'Could not connect to CrickIQ server');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleGuessSubmit = async (guessString: string) => {
    if (!puzzle || terminalResult || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const timeTaken = Math.round((Date.now() - startTime) / 1000);
      const res = await submitGuess(puzzle.id, guessString, timeTaken);

      const newAttempt: PastAttempt = {
        guess: guessString,
        isCorrect: res.isCorrect
      };
      setAttempts((prev) => [...prev, newAttempt]);

      if (res.unlockedHint) {
        setRevealedHints((prev) => {
          if (!prev.some((h) => h.order === res.unlockedHint!.order)) {
            return [...prev, res.unlockedHint!];
          }
          return prev;
        });
      }

      if (res.terminalResult) {
        setTerminalResult(res.terminalResult);
        // Refresh player stats
        fetchPlayerStats().then(setPlayerStats).catch(() => {});
      }
    } catch (err: any) {
      alert(err.message || 'Error submitting guess');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-950 text-slate-400">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500 mb-4" />
        <p className="text-sm font-medium tracking-wide">Pitching the Daily Wicket...</p>
      </div>
    );
  }

  if (error || !puzzle) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-950 text-slate-300 text-center">
        <AlertCircle className="w-12 h-12 text-rose-500 mb-3" />
        <h2 className="text-xl font-bold text-white mb-1">Match Delayed</h2>
        <p className="text-sm text-slate-400 max-w-sm mb-4">{error || 'Unable to load puzzle'}</p>
        <button
          onClick={() => window.location.reload()}
          className="bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm transition"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <Header
        currentStreak={playerStats?.currentStreak || 0}
        onOpenStats={() => setShowStatsModal(true)}
        onOpenHelp={() =>
          alert(
            "🏏 How to play CrickIQ:\n\n• You have 6 attempts to solve today's mystery cricket trivia.\n• Each incorrect guess unlocks a new progressive hint.\n• Guess accurately and fast to earn bonus points!\n• Answers are validated server-side.\n• A new puzzle releases daily at 00:00 UTC."
          )
        }
      />

      {/* Main Game Arena */}
      <main className="flex-1 max-w-md w-full mx-auto p-4 flex flex-col justify-between space-y-4">
        {/* Upper: Puzzle and Hints */}
        <div className="space-y-4">
          <PuzzleCard puzzle={puzzle} revealedHints={revealedHints} />
          <AttemptGrid attempts={attempts} />
        </div>

        {/* Lower: Guess Input */}
        <div className="pt-2 sticky bottom-4 z-10 bg-slate-950/80 backdrop-blur-md pb-2">
          <GuessInput
            onSubmit={handleGuessSubmit}
            disabled={!!terminalResult}
            isSubmitting={isSubmitting}
          />
        </div>
      </main>

      {/* Result Modal upon game completion */}
      {terminalResult && (
        <ResultModal
          puzzleId={puzzle.id}
          result={terminalResult}
          onClose={() => setTerminalResult(null)}
        />
      )}

      {/* Stats Modal */}
      {showStatsModal && (
        <StatsModal
          stats={playerStats}
          onClose={() => setShowStatsModal(false)}
        />
      )}
    </div>
  );
};

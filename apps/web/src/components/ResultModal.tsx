import React, { useState, useEffect } from 'react';
import { TerminalResultDTO } from '@crickiq/shared';
import { Trophy, Frown, Share2, Copy, Check, Users, Clock } from 'lucide-react';
import { createFriendChallenge } from '../services/api';

interface ResultModalProps {
  puzzleId: string;
  result: TerminalResultDTO;
  onClose: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({ puzzleId, result, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [challengeUrl, setChallengeUrl] = useState<string | null>(null);
  const [countdown, setCountdown] = useState('');

  const isWon = result.status === 'WON';

  // Calculate countdown to next 00:00:00 UTC
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const tomorrowUTC = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
        0, 0, 0
      ));
      const diffMs = tomorrowUTC.getTime() - now.getTime();

      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diffMs % (1000 * 60)) / 1000);

      setCountdown(
        `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      );
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleCopyGrid = async () => {
    try {
      await navigator.clipboard.writeText(result.shareGrid);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback
    }
  };

  const handleShareWhatsApp = () => {
    const encoded = encodeURIComponent(result.shareGrid);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const handleCreateChallenge = async () => {
    try {
      const challenge = await createFriendChallenge(puzzleId, result.score, result.attemptsCount);
      const url = `${window.location.origin}/?challenge=${challenge.code}`;
      setChallengeUrl(url);
      await navigator.clipboard.writeText(url);
      alert('1v1 Friend Challenge link copied to clipboard!');
    } catch {
      alert('Could not create challenge link');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-slate-900 border border-slate-800 rounded-t-3xl sm:rounded-3xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto space-y-5">
        {/* Header Icon & Title */}
        <div className="text-center space-y-1">
          {isWon ? (
            <div className="inline-flex p-3 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-400 mb-2">
              <Trophy className="w-8 h-8" />
            </div>
          ) : (
            <div className="inline-flex p-3 rounded-full bg-rose-950/80 border border-rose-500/40 text-rose-400 mb-2">
              <Frown className="w-8 h-8" />
            </div>
          )}

          <h3 className="text-2xl font-bold text-white">
            {isWon ? 'Stumps! Brilliant Play!' : 'Out! Better Luck Tomorrow!'}
          </h3>
          <p className="text-xs text-slate-400">
            {isWon
              ? `Solved in ${result.attemptsCount} guess${result.attemptsCount === 1 ? '' : 'es'}`
              : 'All 6 attempts used'}
          </p>
        </div>

        {/* Answer Reveal Box */}
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 text-center space-y-1">
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Correct Answer
          </span>
          <p className="text-xl font-bold text-emerald-400">{result.correctAnswer}</p>
          <p className="text-xs text-slate-300 pt-1 leading-relaxed border-t border-slate-800/80 mt-2">
            {result.explanation}
          </p>
        </div>

        {/* Score & Streak Metrics */}
        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="bg-slate-800/50 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Points Earned</span>
            <p className="text-xl font-black text-amber-400">{result.score}</p>
          </div>
          <div className="bg-slate-800/50 border border-slate-700/60 p-3 rounded-xl">
            <span className="text-[10px] text-slate-400 uppercase font-semibold">Current Streak</span>
            <p className="text-xl font-black text-amber-400 flex items-center justify-center gap-1">
              <span className="material-symbols-outlined text-amber-400 text-lg">local_fire_department</span>
              <span>{result.streak.current} Days</span>
            </p>
          </div>
        </div>

        {/* Social Sharing Actions */}
        <div className="space-y-2 pt-2">
          <button
            onClick={handleShareWhatsApp}
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-semibold py-3 px-4 rounded-xl transition"
          >
            <Share2 className="w-4 h-4" />
            Share Result on WhatsApp
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopyGrid}
              className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 active:scale-98 text-slate-200 text-xs font-medium py-2.5 px-3 rounded-xl border border-slate-700 transition"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied Grid!' : 'Copy Emoji Grid'}
            </button>

            <button
              onClick={handleCreateChallenge}
              className="flex items-center justify-center gap-2 bg-amber-950/40 hover:bg-amber-900/50 active:scale-98 text-amber-300 text-xs font-medium py-2.5 px-3 rounded-xl border border-amber-800/50 transition"
            >
              <Users className="w-4 h-4" />
              Challenge Friend
            </button>
          </div>

          {challengeUrl && (
            <div className="p-2 rounded-lg bg-slate-950 border border-amber-800/50 text-[11px] text-amber-300 break-all select-all">
              Challenge URL: {challengeUrl}
            </div>
          )}
        </div>

        {/* Countdown to Next UTC Daily Wicket */}
        <div className="pt-2 border-t border-slate-800 text-center flex items-center justify-center gap-2 text-xs text-slate-400 font-mono">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>Next Daily Wicket in: <strong className="text-white">{countdown}</strong></span>
        </div>

        <button
          onClick={onClose}
          className="w-full text-xs text-slate-400 hover:text-white py-1 transition"
        >
          Close
        </button>
      </div>
    </div>
  );
};

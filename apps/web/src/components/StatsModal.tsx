import React from 'react';
import { PlayerStatsDTO } from '@crickiq/shared';
import { X, Trophy, Flame, Target, Award } from 'lucide-react';

interface StatsModalProps {
  stats: PlayerStatsDTO | null;
  onClose: () => void;
}

export const StatsModal: React.FC<StatsModalProps> = ({ stats, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="font-bold text-lg text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            Your Cricket Stats
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {stats ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-950/60 border border-slate-800/80 p-3.5 rounded-2xl text-center">
              <Target className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
              <p className="text-2xl font-black text-white">{stats.totalPlayed}</p>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Played</span>
            </div>

            <div className="bg-slate-950/60 border border-slate-800/80 p-3.5 rounded-2xl text-center">
              <Award className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
              <p className="text-2xl font-black text-white">{stats.winRate}%</p>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Win Rate</span>
            </div>

            <div className="bg-slate-950/60 border border-slate-800/80 p-3.5 rounded-2xl text-center">
              <Flame className="w-5 h-5 text-amber-400 mx-auto mb-1" />
              <p className="text-2xl font-black text-amber-400">{stats.currentStreak}</p>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Current Streak</span>
            </div>

            <div className="bg-slate-950/60 border border-slate-800/80 p-3.5 rounded-2xl text-center">
              <Trophy className="w-5 h-5 text-amber-400 mx-auto mb-1" />
              <p className="text-2xl font-black text-amber-400">{stats.maxStreak}</p>
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Max Streak</span>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-slate-500 text-sm">
            Loading stats...
          </div>
        )}

        <div className="text-[11px] text-slate-500 text-center border-t border-slate-800/80 pt-3">
          Stats are stored anonymously on this device.
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Flame, BarChart2, HelpCircle } from 'lucide-react';

interface HeaderProps {
  currentStreak: number;
  onOpenStats: () => void;
  onOpenHelp: () => void;
}

export const Header: React.FC<HeaderProps> = ({ currentStreak, onOpenStats, onOpenHelp }) => {
  return (
    <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md sticky top-0 z-20">
      <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-2xl text-emerald-400">sports_cricket</span>
          <div>
            <h1 className="font-bold text-lg leading-tight tracking-tight bg-gradient-to-r from-emerald-400 to-amber-300 bg-clip-text text-transparent">
              CrickIQ
            </h1>
            <p className="text-[10px] text-slate-400 font-medium -mt-1 tracking-wider uppercase">
              The Daily Wicket
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-amber-950/40 border border-amber-800/50 px-2 py-1 rounded-full text-amber-400 text-xs font-semibold">
            <Flame className="w-3.5 h-3.5 fill-amber-400" />
            <span>{currentStreak}</span>
          </div>

          <button
            onClick={onOpenStats}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="View Statistics"
          >
            <BarChart2 className="w-5 h-5" />
          </button>

          <button
            onClick={onOpenHelp}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="How to play"
          >
            <HelpCircle className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { fetchWeeklyCompetition, WeeklyCompetitionDTO } from '../../services/api';

export interface ScreenDLeaderboardProps {
  readonly onGoHome: () => void;
}

export const ScreenDLeaderboard: React.FC<ScreenDLeaderboardProps> = ({ onGoHome }) => {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'weekly' | 'daily' | 'alltime'>('weekly');
  const [data, setData] = useState<WeeklyCompetitionDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      try {
        const result = await fetchWeeklyCompetition();
        setData(result);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  const top3 = data?.leaderboard.slice(0, 3) || [];
  const rest = data?.leaderboard.slice(3) || [];

  return (
    <div className="flex flex-col gap-4 animate-fade-in relative pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-[28px] font-extrabold uppercase tracking-wide text-white leading-none">
          {t('leaderboard')}
        </h1>
        <button
          onClick={onGoHome}
          className="text-on-surface-variant hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-container-low border border-outline-variant/30">
        <button
          onClick={() => setActiveTab('weekly')}
          className={`py-2 rounded-lg font-headline text-[15px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
            activeTab === 'weekly'
              ? 'bg-primary text-surface shadow-[0_0_12px_rgba(204,255,0,0.3)]'
              : 'text-on-surface-variant hover:text-white'
          }`}
        >
          <span>{t('weeklyBlitz')}</span>
          <span className="material-symbols-outlined text-sm">bolt</span>
        </button>
        <button
          onClick={() => setActiveTab('daily')}
          className={`py-2 rounded-lg font-headline text-[15px] font-bold uppercase tracking-wider transition-all ${
            activeTab === 'daily'
              ? 'bg-primary text-surface shadow-[0_0_12px_rgba(204,255,0,0.3)]'
              : 'text-on-surface-variant hover:text-white'
          }`}
        >
          {t('daily')}
        </button>
        <button
          onClick={() => setActiveTab('alltime')}
          className={`py-2 rounded-lg font-headline text-[15px] font-bold uppercase tracking-wider transition-all ${
            activeTab === 'alltime'
              ? 'bg-primary text-surface shadow-[0_0_12px_rgba(204,255,0,0.3)]'
              : 'text-on-surface-variant hover:text-white'
          }`}
        >
          {t('allTime')}
        </button>
      </div>

      {/* Weekly Blitz PKR Prize Pool Banner */}
      {activeTab === 'weekly' && (
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-secondary-container/90 via-surface-container-low to-surface-container border border-primary/40 p-4 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-primary font-bold flex items-center gap-1">
              <span className="material-symbols-outlined text-[14px]">stars</span>
              {t('weeklyPrizePool')}
            </span>
            <span className="font-mono text-[10px] text-on-surface-variant">
              Mon 00:00 – Sun 23:59 UTC
            </span>
          </div>

          <div className="flex items-baseline justify-between">
            <span className="font-headline text-[34px] font-extrabold text-white tracking-wide">
              {t('prizePoolAmount')}
            </span>
            <span className="font-mono text-[11px] text-primary px-2.5 py-0.5 rounded-full bg-surface-container-lowest border border-primary/40 font-bold">
              1st: 5k • 2nd: 2k • 3rd: 1k
            </span>
          </div>
        </section>
      )}

      {/* Podium Top 3 Risers */}
      {top3.length >= 3 && (
        <section className="grid grid-cols-3 gap-2 items-end pt-4 pb-2">
          {/* Rank 2 (Left) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-surface-container-high border-2 border-outline-variant/60 flex items-center justify-center mb-1">
              <span className="font-headline text-[16px] font-extrabold text-white">2</span>
            </div>
            <span className="font-body text-[11px] font-bold text-white truncate max-w-[90px]">
              {top3[1]?.nickname}
            </span>
            <span className="font-mono text-[10px] text-secondary font-bold">
              {top3[1]?.totalScore} pts
            </span>
            <div className="w-full h-16 rounded-t-xl bg-surface-container-high border border-outline-variant/30 mt-2 flex items-center justify-center font-headline text-[18px] text-slate-300">
              <span className="material-symbols-outlined text-2xl text-slate-300">military_tech</span>
            </div>
          </div>

          {/* Rank 1 (Center Elevated) */}
          <div className="flex flex-col items-center -mt-4">
            <div className="w-12 h-12 rounded-full bg-surface-container-high border-2 border-primary flex items-center justify-center mb-1 shadow-[0_0_16px_rgba(204,255,0,0.5)]">
              <span className="material-symbols-outlined text-primary text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                crown
              </span>
            </div>
            <span className="font-body text-[12px] font-extrabold text-primary truncate max-w-[100px]">
              {top3[0]?.nickname}
            </span>
            <span className="font-mono text-[11px] text-white font-extrabold">
              {top3[0]?.totalScore} pts
            </span>
            <div className="w-full h-22 rounded-t-xl bg-secondary-container/90 border border-primary/50 mt-2 flex items-center justify-center font-headline text-[24px] shadow-[0_0_20px_rgba(204,255,0,0.2)]">
              <span className="material-symbols-outlined text-3xl text-yellow-400">trophy</span>
            </div>
          </div>

          {/* Rank 3 (Right) */}
          <div className="flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-surface-container-high border-2 border-outline-variant/60 flex items-center justify-center mb-1">
              <span className="font-headline text-[16px] font-extrabold text-white">3</span>
            </div>
            <span className="font-body text-[11px] font-bold text-white truncate max-w-[90px]">
              {top3[2]?.nickname}
            </span>
            <span className="font-mono text-[10px] text-secondary font-bold">
              {top3[2]?.totalScore} pts
            </span>
            <div className="w-full h-12 rounded-t-xl bg-surface-container-high border border-outline-variant/30 mt-2 flex items-center justify-center font-headline text-[18px] text-amber-600">
              <span className="material-symbols-outlined text-2xl text-amber-600">workspace_premium</span>
            </div>
          </div>
        </section>
      )}

      {/* Leaderboard Rows Table */}
      <section className="flex flex-col gap-1.5 rounded-2xl bg-surface-container-low border border-outline-variant/30 p-2.5">
        <div className="grid grid-cols-12 px-3 py-1 font-mono text-[10px] text-on-surface-variant uppercase tracking-wider">
          <span className="col-span-2">{t('rank')}</span>
          <span className="col-span-6">{t('player')}</span>
          <span className="col-span-2 text-right">{t('score')}</span>
          <span className="col-span-2 text-right">{t('balls')}</span>
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-on-surface-variant text-[13px]">
            Loading leaderboard...
          </div>
        ) : (
          rest.map((entry) => (
            <div
              key={entry.playerId}
              className="grid grid-cols-12 items-center px-3 py-2 rounded-xl bg-surface-container hover:bg-surface-bright transition-colors border border-outline-variant/20"
            >
              <span className="col-span-2 font-mono text-[12px] font-bold text-on-surface-variant">
                #{entry.rank}
              </span>
              <span className="col-span-6 font-body text-[13px] font-medium text-white truncate pr-2">
                {entry.nickname}
              </span>
              <span className="col-span-2 font-mono text-[12px] font-bold text-primary text-right">
                {entry.totalScore}
              </span>
              <span className="col-span-2 font-mono text-[12px] text-on-surface-variant text-right">
                {entry.totalAttempts}
              </span>
            </div>
          ))
        )}
      </section>

      {/* Personal Sticky Rank Card */}
      {data?.personal && (
        <div className="fixed bottom-16 inset-x-0 z-40 max-w-md mx-auto px-4 pb-2">
          <div className="rounded-xl bg-surface-container-highest/95 backdrop-blur-xl border border-primary/50 p-3 shadow-[0_4px_24px_rgba(0,0,0,0.8)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary text-surface flex items-center justify-center font-mono font-extrabold text-[12px]">
                #{data.personal.rank}
              </div>
              <div className="flex flex-col">
                <span className="font-body text-[13px] font-bold text-white leading-none">
                  {data.personal.nickname} ({t('youTop')} {data.personal.percentile}%)
                </span>
                <span className="font-mono text-[10px] text-secondary mt-0.5">
                  {data.personal.puzzlesSolved} solved • {data.personal.totalAttempts} balls
                </span>
              </div>
            </div>

            <span className="font-headline text-[22px] font-extrabold text-primary">
              {data.personal.totalScore} pts
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

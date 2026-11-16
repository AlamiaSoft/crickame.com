import React, { useState } from 'react';
import { useTranslation, SupportedLanguage } from '../../hooks/useTranslation';
import {
  ExtendedPlayerStatsDTO,
  updatePlayerProfileApi
} from '../../services/api';
import { getSiteUrl } from '../../services/siteConfig';

export interface ScreenFProfileProps {
  readonly stats: ExtendedPlayerStatsDTO | null;
  readonly onStatsUpdated: () => void;
  readonly onGoHome: () => void;
}

export const ScreenFProfile: React.FC<ScreenFProfileProps> = ({
  stats,
  onStatsUpdated,
  onGoHome
}) => {
  const { lang, setLanguage, t } = useTranslation();

  const [nickname, setNickname] = useState(stats?.nickname || 'CricketExpert');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [copiedStats, setCopiedStats] = useState(false);

  const dist = stats?.guessDistribution || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const maxVal = Math.max(...Object.values(dist), 1);

  const handleSaveNickname = async () => {
    if (!nickname.trim()) return;
    setIsSaving(true);
    try {
      await updatePlayerProfileApi(nickname.trim(), lang);
      setIsEditing(false);
      onStatsUpdated();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleShareStats = async () => {
    const siteUrl = getSiteUrl();
    const text = `🏏 CrickIQ Career Card:\n👤 ${nickname}\n🔥 Best Streak: ${stats?.maxStreak ?? 0} days\n🏆 Wins: ${stats?.totalWins ?? 0}/${stats?.totalPlayed ?? 0} (${stats?.winRate ?? 0}% WR)\n⚡ Avg Deliveries: ${stats?.avgBallsPerSolve ?? '—'}\n\nTest your cricket intellect:`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'CrickIQ Career Card', text, url: siteUrl });
      } else {
        await navigator.clipboard.writeText(`${text} ${siteUrl}`);
        setCopiedStats(true);
        setTimeout(() => setCopiedStats(false), 2000);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div className="flex flex-col gap-4 animate-fade-in relative pb-16">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-[28px] font-extrabold uppercase tracking-wide text-white leading-none">
          {t('profile')}
        </h1>
        <button
          onClick={onGoHome}
          className="text-on-surface-variant hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* 1. Identity & Editable Nickname */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-secondary-container/90 border-2 border-primary/40 flex items-center justify-center text-primary shadow-[0_0_12px_rgba(204,255,0,0.2)]">
            <span className="material-symbols-outlined text-[28px]">
              sports_cricket
            </span>
          </div>

          <div className="flex flex-col">
            {isEditing ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={25}
                  className="px-2 py-1 rounded bg-surface-container border border-primary text-white font-body text-[14px] font-semibold focus:outline-none"
                />
                <button
                  onClick={handleSaveNickname}
                  disabled={isSaving}
                  className="px-2.5 py-1 rounded bg-primary text-surface font-body text-[11px] font-bold"
                >
                  {isSaving ? '...' : t('save')}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <span className="font-headline text-[22px] font-extrabold text-white leading-none">
                  {nickname}
                </span>
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-on-surface-variant hover:text-primary transition-colors p-1"
                >
                  <span className="material-symbols-outlined text-[16px]">edit</span>
                </button>
              </div>
            )}
            <span className="font-mono text-[10px] text-on-surface-variant mt-0.5">
              ID: {stats?.playerId ? `${stats.playerId.slice(0, 10)}...` : 'Guest'}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="font-mono text-[10px] text-on-surface-variant uppercase">Rating</span>
          <span className="font-headline text-[20px] font-bold text-secondary">
            {stats?.eloRating ?? 1200}
          </span>
        </div>
      </section>

      {/* 2. Career Telemetry Grid */}
      <section className="grid grid-cols-3 gap-2">
        <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 flex flex-col items-center text-center">
          <span className="font-headline text-[24px] font-extrabold text-white">
            {stats?.totalPlayed ?? 0}
          </span>
          <span className="font-body text-[11px] text-on-surface-variant">
            {t('gamesPlayed')}
          </span>
        </div>

        <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 flex flex-col items-center text-center">
          <span className="font-headline text-[24px] font-extrabold text-primary">
            {stats?.winRate ?? 0}%
          </span>
          <span className="font-body text-[11px] text-on-surface-variant">
            {t('winRate')}
          </span>
        </div>

        <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/30 flex flex-col items-center text-center">
          <span className="font-headline text-[24px] font-extrabold text-secondary">
            {stats?.maxStreak ?? 0}
          </span>
          <span className="font-body text-[11px] text-on-surface-variant">
            {t('maxStreak')}
          </span>
        </div>
      </section>

      {/* 3. 6-Ball Sweet Spot Histogram */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-white font-bold flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[16px]">bar_chart</span>
            {t('sweetSpot')}
          </span>
          <span className="font-mono text-[10px] text-on-surface-variant">
            Avg: {stats?.avgBallsPerSolve ?? '—'} balls
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {[1, 2, 3, 4, 5, 6].map((ballNum) => {
            const count = dist[ballNum] || 0;
            const pct = Math.max(Math.round((count / maxVal) * 100), 8);
            const isHighest = count > 0 && count === maxVal;

            return (
              <div key={ballNum} className="flex items-center gap-2.5">
                <span className="font-mono text-[11px] text-on-surface-variant font-bold w-4 text-center">
                  {ballNum}
                </span>
                <div className="flex-1 h-6 rounded bg-surface-container overflow-hidden flex items-center px-2">
                  <div
                    style={{ width: `${pct}%` }}
                    className={`h-full rounded-sm flex items-center justify-end px-2 transition-all ${
                      isHighest ? 'bg-primary text-surface font-extrabold' : 'bg-secondary-container text-white'
                    }`}
                  >
                    <span className="font-mono text-[10px] font-bold">
                      {count}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Language Selection */}
      <section className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 flex flex-col gap-2.5">
        <span className="font-mono text-[11px] uppercase tracking-wider text-white font-bold flex items-center gap-1.5">
          <span className="material-symbols-outlined text-secondary text-[16px]">translate</span>
          {t('language')} / زبان / भाषा
        </span>

        <div className="grid grid-cols-3 gap-2">
          {[
            { code: 'en' as SupportedLanguage, label: 'English', native: 'English' },
            { code: 'ur' as SupportedLanguage, label: 'Urdu', native: 'اردو (RTL)' },
            { code: 'hi' as SupportedLanguage, label: 'Hindi', native: 'हिंदी' }
          ].map((item) => (
            <button
              key={item.code}
              onClick={() => setLanguage(item.code)}
              className={`p-2.5 rounded-xl border text-center transition-all ${
                lang === item.code
                  ? 'bg-secondary-container border-primary text-primary font-bold shadow-[0_0_12px_rgba(204,255,0,0.2)]'
                  : 'bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-white'
              }`}
            >
              <span className="font-body text-[13px] block">{item.native}</span>
              <span className="font-mono text-[9px] uppercase tracking-wider opacity-70">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 5. Share Career Card Button */}
      <button
        onClick={handleShareStats}
        className="w-full py-3.5 rounded-xl bg-whatsapp hover:bg-[#20ba5a] text-surface font-headline text-[18px] font-extrabold tracking-wider uppercase transition-all shadow-[0_0_16px_rgba(37,211,102,0.3)] active:scale-[0.98] flex items-center justify-center gap-2 border-b-4 border-[#1aa34e]"
      >
        <span className="material-symbols-outlined text-[20px]">share</span>
        {copiedStats ? 'Card Copied to Clipboard!' : 'Share Career Card on WhatsApp'}
      </button>
    </div>
  );
};

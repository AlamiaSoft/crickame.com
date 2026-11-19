import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { ExtendedPuzzleDTO, ExtendedPlayerStatsDTO } from '../../services/api';
import { getSiteUrl } from '../../services/siteConfig';

export interface ScreenAHomeProps {
  readonly puzzle: ExtendedPuzzleDTO | null;
  readonly stats: ExtendedPlayerStatsDTO | null;
  readonly isCompleted: boolean;
  readonly onStartGame: () => void;
  readonly onViewResults: () => void;
  readonly onOpenLeaderboard?: () => void;
  readonly onOpenDuels?: () => void;
}

export const ScreenAHome: React.FC<ScreenAHomeProps> = ({
  puzzle,
  stats,
  isCompleted,
  onStartGame,
  onViewResults,
  onOpenLeaderboard,
  onOpenDuels
}) => {
  const { t } = useTranslation();

  const [timeLeft, setTimeLeft] = useState('08:32:26');

  useEffect(() => {
    function updateCountdown() {
      const now = new Date();
      const tomorrow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
      const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
      const hours = Math.floor(diffMs / (1000 * 60 * 60));
      const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
      const secs = Math.floor((diffMs % (1000 * 60)) / 1000);
      setTimeLeft(
        `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    }
    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const wicketNumber = puzzle?.scheduledDate ? puzzle.scheduledDate.split('-')[2] : '042';
  const currentStreak = stats?.currentStreak ?? 14;
  const bestRecord = stats?.bestRecord ?? '2/6';

  const shareWhatsApp = () => {
    const siteUrl = getSiteUrl();
    const text = encodeURIComponent(
      `CrickIQ Showdown: Can you solve today's Daily Wicket #${wicketNumber}? Takes ~60s: ${siteUrl}/play.html`
    );
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  };

  return (
    <div className="flex flex-col w-full gap-space-md select-none animate-fade-in">
      {/* 1. Daily Puzzle Hero Card (Flagship Ritual) */}
      <section className="relative overflow-hidden rounded-xl bg-surface-container-low shadow-[0_16px_40px_-12px_rgba(0,0,0,0.85)] p-space-md flex flex-col gap-space-md">
        {/* Atmospheric Stadium Lighting Flare */}
        <div className="absolute -top-24 -right-16 w-56 h-56 rounded-full bg-primary-fixed/10 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 -left-16 w-48 h-48 rounded-full bg-secondary-container/40 blur-2xl pointer-events-none" />

        {/* Top Badge Header: Wicket ID & Live Countdown */}
        <div className="relative z-10 flex items-center justify-between gap-space-xs flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container shadow-[0_0_14px_rgba(255, 194, 28,0.35)]">
            <span className="material-symbols-outlined text-body-sm leading-none" style={{ fontVariationSettings: "'FILL' 1" }}>
              sports_cricket
            </span>
            <span className="font-label-mono text-label-mono font-bold tracking-wider uppercase">
              TODAY'S WICKET #{wicketNumber}
            </span>
          </div>
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high text-on-surface-variant">
            <span className="material-symbols-outlined text-body-sm leading-none text-secondary">
              hourglass_top
            </span>
            <span className="font-label-sm-mono text-label-sm-mono font-medium tracking-tight" id="daily-countdown">
              {t('resetsIn')} {timeLeft}
            </span>
          </div>
        </div>

        {/* Central Silhouette Teaser Visual */}
        <div className="relative z-10 w-full h-32 rounded-lg bg-surface-container-lowest flex items-center justify-center overflow-hidden">
          {/* Pitch Stumps Silhouette Graphic */}
          <div className="absolute inset-0 opacity-20 flex items-center justify-center scale-150">
            <div className="w-1.5 h-20 bg-primary-fixed mx-2 rounded-t-sm" />
            <div className="w-1.5 h-20 bg-primary-fixed mx-2 rounded-t-sm" />
            <div className="w-1.5 h-20 bg-primary-fixed mx-2 rounded-t-sm" />
          </div>
          {/* Mystery Bowler Player Art Backdrop */}
          <img
            className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-40"
            alt="Dramatic silhouette of legendary cricket bowler in delivery stride"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuDL80__EfwBLAY_QZ9A-mtuGSoyMe6Zxqbb5qm_y9eh_msJQ1RWflNDY5EeEUfsIyeeIMTEurXqQV54rHAOq36l7SfF8sU0-wxy4GLJBf9Cr0Htgvq6wDMRZquziVnbGdHzdgUkWQX1p7qDI1rM7LY_OKe8QmWiZOEKN9g3d413o8orMGe8vXU-ln-j0gp6hN7M0TLcfcvfJBsqWr00jPYHk0u_STn1kuKqNobPHDw"
          />
          <div className="relative z-10 flex flex-col items-center justify-center text-center px-space-sm">
            <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-widest text-primary-fixed mb-0.5">
              Mystery Delivery Loaded
            </span>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-primary-container animate-ping" />
              <span className="font-headline-md text-headline-md text-primary tracking-wide uppercase">
                {t('mysteryQuestion')}
              </span>
            </div>
          </div>
        </div>

        {/* Metadata Matrix Row */}
        <div className="relative z-10 grid grid-cols-3 gap-space-xs text-center">
          <div className="bg-surface-container p-2 rounded-lg flex flex-col items-center justify-center">
            <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
              {t('category')}
            </span>
            <span className="font-body-sm text-body-sm font-semibold text-on-surface mt-0.5 truncate w-full">
              {puzzle?.categoryLabel || 'Test Legends'}
            </span>
          </div>
          <div className="bg-surface-container p-2 rounded-lg flex flex-col items-center justify-center">
            <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
              {t('difficulty')}
            </span>
            <div className="flex items-center gap-0.5 mt-0.5 text-primary-container">
              <span className="font-label-sm-mono text-label-sm-mono font-bold">
                {puzzle?.difficulty ? puzzle.difficulty.slice(0, 3).toUpperCase() : 'MED'}
              </span>
              <span className="material-symbols-outlined text-[13px] leading-none" style={{ fontVariationSettings: "'FILL' 1" }}>
                speed
              </span>
            </div>
          </div>
          <div className="bg-surface-container p-2 rounded-lg flex flex-col items-center justify-center">
            <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
              {t('attempts')}
            </span>
            <span className="font-label-mono text-label-mono text-secondary font-bold mt-0.5">
              6 Tries
            </span>
          </div>
        </div>

        {/* Sponsor Banner (if present) */}
        {puzzle?.sponsor && (
          <div className="relative z-10 flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-surface-container-high/80 text-center">
            <span className="font-label-sm-mono text-[10px] text-on-surface-variant">
              {t('poweredBy')}
            </span>
            <span className="font-body-sm text-[11px] font-bold text-primary-container">
              {puzzle.sponsor.name}
            </span>
            {puzzle.sponsor.tagline && (
              <span className="font-label-sm-mono text-[10px] text-secondary">
                • {puzzle.sponsor.tagline}
              </span>
            )}
          </div>
        )}

        {/* Global Participation Telemetry */}
        <div className="relative z-10 flex items-center justify-center gap-space-xs py-1 px-space-sm bg-surface-container-high/60 rounded-full">
          <span className="material-symbols-outlined text-primary-container text-body-sm leading-none animate-pulse">
            bolt
          </span>
          <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant">
            <strong className="text-on-surface font-semibold">48,290</strong> playing today across 18 nations
          </span>
        </div>

        {/* Glowing Tactile Play CTA */}
        {isCompleted ? (
          <button
            onClick={onViewResults}
            className="relative z-10 group flex flex-col items-center justify-center w-full py-3.5 px-space-md bg-secondary-container text-white rounded-xl shadow-[0_4px_24px_rgba(25,83,57,0.5)] active:scale-[0.98] transition-transform select-none"
          >
            <div className="flex items-center justify-center gap-2">
              <span className="material-symbols-outlined text-headline-md leading-none text-primary-container">
                fact_check
              </span>
              <span className="font-headline-md text-headline-md tracking-wider uppercase leading-none">
                {t('viewResults')}
              </span>
              <span className="material-symbols-outlined text-headline-md leading-none group-hover:translate-x-1 transition-transform">
                arrow_forward
              </span>
            </div>
            <span className="font-label-sm-mono text-label-sm-mono text-on-secondary-container tracking-wide font-medium mt-0.5">
              Completed • Tap to inspect scorecard & share
            </span>
          </button>
        ) : (
          <button
            onClick={onStartGame}
            className="relative z-10 group flex flex-col items-center justify-center w-full py-3.5 px-space-md bg-primary-container text-on-primary-container rounded-xl shadow-[0_4px_24px_rgba(255, 194, 28,0.35)] active:scale-[0.98] transition-transform select-none"
          >
            <div className="flex items-center justify-center gap-2">
              <span className="font-headline-md text-headline-md tracking-wider uppercase leading-none">
                {t('playTodayWicket')}
              </span>
              <span className="material-symbols-outlined text-headline-md leading-none group-hover:translate-x-1 transition-transform">
                arrow_forward
              </span>
            </div>
            <span className="font-label-sm-mono text-label-sm-mono text-on-primary-container/80 tracking-wide font-medium mt-0.5">
              Takes ~60 seconds • Guess via 6 stats clues
            </span>
          </button>
        )}
      </section>

      {/* 2. Player Streak & Personal Best Stat Matrix (Tactile Grid) */}
      <section className="grid grid-cols-2 gap-gutter w-full">
        {/* Card 1: Streak */}
        <div className="relative overflow-hidden bg-surface-container-low p-space-md rounded-xl shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-widest text-on-surface-variant">
              {t('streak')}
            </span>
            <div className="w-6 h-6 rounded-full bg-secondary-container flex items-center justify-center text-primary-container">
              <span className="material-symbols-outlined text-[16px] leading-none" style={{ fontVariationSettings: "'FILL' 1" }}>
                local_fire_department
              </span>
            </div>
          </div>
          <div className="my-space-xs">
            <div className="flex items-baseline gap-1">
              <span className="font-stat-display text-stat-display text-primary-container leading-none">
                {currentStreak}
              </span>
              <span className="font-headline-md text-headline-md text-on-surface leading-none uppercase">
                DAYS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-tertiary-fixed-dim" />
            <span className="font-label-sm-mono text-label-sm-mono text-secondary truncate">
              Top 4% worldwide
            </span>
          </div>
        </div>

        {/* Card 2: Personal Best */}
        <div className="relative overflow-hidden bg-surface-container-low p-space-md rounded-xl shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-widest text-on-surface-variant">
              Record
            </span>
            <div className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[16px] leading-none" style={{ fontVariationSettings: "'FILL' 1" }}>
                electric_bolt
              </span>
            </div>
          </div>
          <div className="my-space-xs">
            <div className="flex items-baseline gap-1">
              <span className="font-stat-display text-stat-display text-primary leading-none">
                {bestRecord}
              </span>
              <span className="font-headline-md text-headline-md text-on-surface-variant leading-none uppercase">
                WKTS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-fixed" />
            <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant truncate">
              Avg: 3.4 attempts
            </span>
          </div>
        </div>
      </section>

      {/* 3. Weekly Friend Leaderboard Preview */}
      <section className="bg-surface-container-low rounded-xl p-space-md flex flex-col gap-space-sm shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-space-xs">
            <span className="material-symbols-outlined text-secondary text-body-lg">
              group
            </span>
            <h3 className="font-title-md text-title-md text-primary tracking-tight font-semibold">
              Friend Standings
            </h3>
          </div>
          <button
            onClick={onOpenLeaderboard}
            className="font-label-sm-mono text-label-sm-mono uppercase tracking-wider text-primary-container font-semibold hover:underline flex items-center gap-0.5"
          >
            View All
            <span className="material-symbols-outlined text-[14px] leading-none">chevron_right</span>
          </button>
        </div>

        <div className="flex flex-col gap-1.5 mt-1">
          {/* Friend 1 */}
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container">
            <div className="flex items-center gap-space-sm min-w-0">
              <div className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center font-label-mono text-label-mono text-primary font-bold">
                1
              </div>
              <img
                className="w-8 h-8 rounded-full object-cover shrink-0"
                alt="Alex M."
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuDFECZV38Vte1y9qun1AQ19xmxwRgasdIaPj4Q7G-wrBmKgW4zkPlPWlUN7Gxqhfhi5WS1uMSPnldQlx1CJTm6g8Ig_SMl4VCQd-_RDZtu-h291va5cxkHvg1yo_sCEKOtx5zdcvEmZGM_WgkKrQctpiufW_bM3vXgJzl6QmfjbvqU_tmz8Vn6ZLBIxz24gYlWDLNybw_M4ru2pCN1BdO6lW7bSnZH8L6VGfqkqDQA"
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-body-md text-body-md font-semibold text-primary truncate">Alex M.</span>
                  <span className="px-1 py-0.5 rounded bg-white/10 font-mono text-[9px] text-slate-300 font-bold">AU</span>
                </div>
                <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant">6/7 completed</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="font-headline-md text-headline-md text-primary leading-none">18</span>
              <span className="font-label-sm-mono text-label-sm-mono text-secondary block">PTS</span>
            </div>
          </div>

          {/* Friend 2 (Current User Highlight) */}
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-secondary-container/50 shadow-[0_0_12px_rgba(255, 194, 28,0.1)]">
            <div className="flex items-center gap-space-sm min-w-0">
              <div className="w-6 h-6 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center font-label-mono text-label-mono font-bold">
                2
              </div>
              <div className="relative shrink-0">
                <img
                  className="w-8 h-8 rounded-full object-cover"
                  alt="You"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuClIN8CbkAOUbfZaQVb53VoNcMGNYIevpZyZkvjaI7ckjQRaLpNEnbT8ObtY0_ptaa_vyCAVbupKijZbPlL36ETf-7WN9jTToeRSjRUbwWkjP_581Hc0h_hRWiInxGVtMNWRz30ZW-KTKLcFIUGGnLbSoUqVcMED2-VJT5V51wgIxTjMfThL-fVlnH-TULiDZUiN_CJVx7RP0JqI9ayuYpvPSZO8Cr5T5OfQmocQ3c"
                />
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-primary-container rounded-full" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-body-md text-body-md font-bold text-primary-fixed truncate">You</span>
                  <span className="px-1 py-0.5 rounded bg-white/10 font-mono text-[9px] text-slate-300 font-bold">IN</span>
                  <span className="px-1.5 py-0.2 rounded bg-primary-fixed/20 text-primary-fixed text-[9px] font-label-sm-mono uppercase font-bold">
                    Me
                  </span>
                </div>
                <span className="font-label-sm-mono text-label-sm-mono text-on-secondary-container">6/7 completed</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="font-headline-md text-headline-md text-primary-fixed leading-none">17</span>
              <span className="font-label-sm-mono text-label-sm-mono text-primary-fixed-dim block">PTS</span>
            </div>
          </div>

          {/* Friend 3 */}
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container">
            <div className="flex items-center gap-space-sm min-w-0">
              <div className="w-6 h-6 rounded-full bg-surface-container-high flex items-center justify-center font-label-mono text-label-mono text-on-surface-variant font-bold">
                3
              </div>
              <img
                className="w-8 h-8 rounded-full object-cover shrink-0"
                alt="Tariq K."
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCB2r27SHgcIZJI7hSggeaCDnpGuLP9Z9NBmDGbYjfzOB-Qkr9GCeRIQ8eGUZA8hM5oShPmvCxtJNosSPyJQi437jS5cDWq0d40ntHYENlgAKEU8cndJHFKfkv7UnPFQ7gJdKNa5V3DdGLJS2qXcfMyQC_Fm1-zN8wkB0XOiaQ3MAOrvwjCqW7dTTOvfu_SP4fpWozylmy4DHLDACkubt9-UPmQ41qGW1NiV3xYQFs"
              />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-body-md text-body-md font-semibold text-primary truncate">Tariq K.</span>
                  <span className="px-1 py-0.5 rounded bg-white/10 font-mono text-[9px] text-slate-300 font-bold">PK</span>
                </div>
                <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant">5/7 completed</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="font-headline-md text-headline-md text-on-surface leading-none">14</span>
              <span className="font-label-sm-mono text-label-sm-mono text-secondary block">PTS</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Viral WhatsApp Challenge Invitation Banner */}
      <section className="relative overflow-hidden rounded-xl bg-surface-container-high p-space-md flex flex-col gap-space-sm shadow-md">
        <div className="flex items-start justify-between gap-space-xs">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-full bg-on-tertiary-container text-tertiary font-label-sm-mono text-[10px] font-bold uppercase tracking-wider">
                Group Rivalry
              </span>
            </div>
            <h4 className="font-headline-md text-headline-md text-primary uppercase leading-tight">
              Beat Your Friends Today
            </h4>
            <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
              Think you know cricket stats better than your group chat? Challenge them on Wicket #{wicketNumber}.
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-on-tertiary-container flex items-center justify-center text-tertiary shrink-0 shadow-sm">
            <span className="material-symbols-outlined text-headline-md">send_to_mobile</span>
          </div>
        </div>
        {/* WhatsApp Trigger Action */}
        <button
          onClick={shareWhatsApp}
          className="flex items-center justify-center gap-2 w-full py-2.5 px-space-md rounded-lg bg-[#25D366] hover:bg-[#20ba59] text-[#062410] font-headline-md text-[18px] uppercase tracking-wider transition-colors active:scale-[0.99] font-bold shadow-md"
        >
          <span className="material-symbols-outlined text-body-lg">share</span>
          <span>Share Challenge to WhatsApp</span>
        </button>
      </section>

      {/* 5. Quick Mode Switcher & Prediction Teaser */}
      <section className="rounded-xl bg-surface-container-low p-space-md flex items-center justify-between gap-space-sm shadow-md">
        <div className="flex items-center gap-space-sm min-w-0">
          <div className="w-10 h-10 rounded-lg bg-surface-container flex items-center justify-center text-primary-fixed shrink-0">
            <span className="material-symbols-outlined text-headline-md">query_stats</span>
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-label-sm-mono text-label-sm-mono text-primary-container uppercase font-bold tracking-wider">
                Match Prediction
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
            </div>
            <span className="font-body-md text-body-md font-semibold text-primary truncate">
              Ind vs Aus • 2nd Test
            </span>
            <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant">
              Locks in 2d 14h • 500 Pts Pool
            </span>
          </div>
        </div>
        <button
          onClick={onOpenDuels}
          className="px-3 py-1.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-primary font-headline-md text-body-md uppercase tracking-wider shrink-0 transition-colors"
        >
          Predict
        </button>
      </section>
    </div>
  );
};

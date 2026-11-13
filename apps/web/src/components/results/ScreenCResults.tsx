import React, { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { TerminalResultDTO } from '@crickiq/shared';
import { ExtendedPuzzleDTO, createFriendChallenge } from '../../services/api';

export interface ScreenCResultsProps {
  readonly result: TerminalResultDTO;
  readonly puzzle: ExtendedPuzzleDTO;
  readonly onGoHome: () => void;
  readonly onOpenDuels: () => void;
}

export const ScreenCResults: React.FC<ScreenCResultsProps> = ({
  result,
  puzzle,
  onGoHome,
  onOpenDuels
}) => {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const [isCreatingChallenge, setIsCreatingChallenge] = useState(false);

  const isWon = result.status === 'WON';
  const wicketNumber = puzzle.scheduledDate ? puzzle.scheduledDate.split('-')[2] : '042';

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: result.shareGrid });
      } else {
        await navigator.clipboard.writeText(result.shareGrid);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
    } catch {
      try {
        await navigator.clipboard.writeText(result.shareGrid);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch {
        // Ignore
      }
    }
  };

  const handleCreateWhatsAppDuel = async () => {
    setIsCreatingChallenge(true);
    try {
      const challenge = await createFriendChallenge(puzzle.id, result.score, result.attemptsCount);
      const duelUrl = `${window.location.origin}/?duel=${challenge.code}`;
      const text = `🏏 CrickIQ 1v1 Challenge!\nI solved Wicket #${wicketNumber} in ${result.attemptsCount} balls (${result.score} pts)!\nCan you beat my delivery economy?\n\nPlay here: ${duelUrl}`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreatingChallenge(false);
    }
  };

  return (
    <div className="flex flex-col w-full pb-6 space-y-space-md select-none animate-fade-in">
      {/* 1. Celebration Hero */}
      <div className="relative overflow-hidden rounded-xl bg-surface-container-low p-space-md shadow-xl text-center border border-outline-variant/30">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-primary-container/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 w-36 h-36 rounded-full bg-secondary-container/20 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center space-y-space-xs">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container shadow-inner">
            <span
              className="material-symbols-outlined text-primary-container text-body-sm animate-pulse"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              sports_baseball
            </span>
            <span className="font-label-mono text-label-mono tracking-widest uppercase text-primary-container font-bold">
              {isWon ? 'Wicket Clean Bowled!' : 'Innings Concluded'}
            </span>
          </div>

          <h1 className="font-headline-xl-mobile text-headline-xl-mobile uppercase tracking-tight text-primary mt-1">
            {isWon ? 'CLEAN BOWLED! 🎯' : 'OUT OF DELIVERIES!'}
          </h1>

          {/* Quick Stats Telemetry Strip */}
          <div className="w-full flex items-center justify-around py-2.5 px-3 rounded-lg bg-surface-container mt-2 border border-outline-variant/20">
            <div className="flex flex-col items-center">
              <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
                Solved In
              </span>
              <span className="font-headline-md text-headline-md text-primary-container leading-none mt-0.5">
                {result.attemptsCount}/6 Balls
              </span>
            </div>

            <div className="w-[1px] h-6 bg-surface-container-highest" />

            <div className="flex flex-col items-center">
              <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
                Time
              </span>
              <span className="font-headline-md text-headline-md text-tertiary-fixed leading-none mt-0.5">
                {result.timeTakenSeconds > 0 ? `${result.timeTakenSeconds}s` : '38s'}
              </span>
            </div>

            <div className="w-[1px] h-6 bg-surface-container-highest" />

            <div className="flex flex-col items-center">
              <span className="font-label-sm-mono text-label-sm-mono text-on-surface-variant uppercase">
                Match Score
              </span>
              <span className="font-headline-md text-headline-md text-primary leading-none mt-0.5">
                +{result.score}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Hero Bowler Reveal Card */}
      <div className="relative rounded-xl bg-surface-container overflow-hidden shadow-xl border border-outline-variant/30">
        <div className="relative h-44 w-full overflow-hidden bg-surface-container-high">
          <img
            className="w-full h-full object-cover object-top opacity-60"
            alt="Legendary cricket player in action under stadium floodlights"
            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCFAKlXtfc9TXdVevWDefMajVma2YKque8fM1HWzBfEgSjIOC3-9mV9IJSLRdbZXRZUdLOTNFBHrOUYuEJV6W1zFNrjr3hZf7rbXZp6dzW4VPJget6iw_WjmhZfYqZg2EkE9fgNt8lp9H1YxHUuInmssM6tfbfTP_ocjVr2S1-k3FuGmiplJgcdD42NloeuwWb3svQM1WZRDxsgcYkMhkd2OPaR6v69jmuWsTRpsj8"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-surface-container via-surface-container/60 to-transparent" />

          <div className="absolute top-space-sm left-space-sm flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container-lowest/80 backdrop-blur-md border border-outline-variant/30">
            <span className="w-2 h-2 rounded-full bg-primary-container" />
            <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-wider text-on-surface">
              Daily Wicket #{wicketNumber}
            </span>
          </div>

          <div className="absolute top-space-sm right-space-sm px-2.5 py-1 rounded-full bg-secondary-container/90 text-on-secondary-container border border-secondary/30">
            <span className="font-label-sm-mono text-label-sm-mono uppercase tracking-wider font-semibold">
              Verified Legend
            </span>
          </div>
        </div>

        {/* Revealed Legend Details */}
        <div className="p-space-md flex flex-col gap-space-sm -mt-6 relative z-10">
          <div className="flex flex-col">
            <h2 className="font-headline-xl text-headline-xl text-primary font-bold tracking-tight uppercase leading-none">
              {result.correctAnswer}
            </h2>
            <span className="font-label-mono text-label-mono text-secondary mt-1">
              {puzzle.categoryLabel} • Official Hall of Fame
            </span>
          </div>

          {/* Historical Narrative */}
          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant/30">
            <span className="font-label-sm-mono text-[10px] text-primary-container uppercase font-bold block mb-1">
              Match Story & Significance
            </span>
            <p className="font-body-md text-body-md text-on-surface leading-relaxed">
              {result.explanation}
            </p>
          </div>

          {/* Sponsor Tag */}
          {puzzle.sponsor && (
            <div className="flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-surface-container-high/60 border border-outline-variant/20 mx-auto text-center">
              <span className="font-label-sm-mono text-[10px] text-on-surface-variant">
                {t('poweredBy')}
              </span>
              <span className="font-body-sm text-[11px] font-bold text-primary-container">
                {puzzle.sponsor.name}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Action Buttons: WhatsApp Share & 1v1 Challenge */}
      <div className="flex flex-col gap-space-sm">
        {/* WhatsApp Share CTA */}
        <button
          onClick={handleShare}
          className="w-full py-4 px-space-md rounded-xl bg-whatsapp hover:bg-[#20ba59] active:scale-[0.98] transition-transform text-[#062410] font-headline-md text-headline-md tracking-wider uppercase font-extrabold flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(37,211,102,0.35)]"
        >
          <span className="material-symbols-outlined text-[24px]">share</span>
          <span>{copied ? 'SCORECARD COPIED! 📋' : 'SHARE ON WHATSAPP'}</span>
        </button>

        {/* 1v1 Challenge Button */}
        <button
          onClick={handleCreateWhatsAppDuel}
          disabled={isCreatingChallenge}
          className="w-full py-3.5 px-space-md rounded-xl bg-gradient-to-r from-primary-container to-secondary hover:opacity-95 text-surface-container-lowest font-headline-md tracking-wider uppercase font-bold shadow-[0_0_16px_rgba(255, 194, 28,0.25)] flex items-center justify-center gap-2 transition-opacity"
        >
          <span className="material-symbols-outlined text-[20px]">swords</span>
          <span>{isCreatingChallenge ? 'Creating Duel...' : 'CHALLENGE FRIEND ON WHATSAPP'}</span>
        </button>

        <div className="grid grid-cols-2 gap-space-xs pt-1">
          <button
            onClick={onGoHome}
            className="py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface font-label-mono text-label-mono uppercase transition-colors"
          >
            Lobby
          </button>
          <button
            onClick={onOpenDuels}
            className="py-2.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-primary-container font-label-mono text-label-mono uppercase transition-colors"
          >
            Duels Arena
          </button>
        </div>
      </div>
    </div>
  );
};

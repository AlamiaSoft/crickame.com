import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import {
  fetchPlayerDuels,
  createFriendChallenge,
  DuelsResponseDTO,
  ExtendedPuzzleDTO
} from '../../services/api';

export interface ScreenEDuelsProps {
  readonly puzzle: ExtendedPuzzleDTO | null;
  readonly onGoHome: () => void;
  readonly onPlayDuel?: (code: string) => void;
}

export const ScreenEDuels: React.FC<ScreenEDuelsProps> = ({
  puzzle,
  onGoHome
}) => {
  const { t } = useTranslation();
  const [data, setData] = useState<DuelsResponseDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    async function loadDuels() {
      setIsLoading(true);
      try {
        const result = await fetchPlayerDuels();
        setData(result);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDuels();
  }, []);

  const handleCreateWhatsAppChallenge = async () => {
    if (!puzzle) return;
    setIsCreating(true);
    try {
      const challenge = await createFriendChallenge(puzzle.id, 600, 2);
      const duelUrl = `${window.location.origin}/?duel=${challenge.code}`;
      const text = `🏏 CrickIQ 1v1 Challenge!\nI challenge you to today's mystery wicket!\nCan you solve it in fewer balls than me?\n\nAccept here: ${duelUrl}`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
      // Refresh list
      const updated = await fetchPlayerDuels();
      setData(updated);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  const record = data?.record ?? { wins: 0, losses: 0, draws: 0, totalPlayed: 0, winRate: 0 };

  return (
    <div className="flex flex-col gap-4 animate-fade-in relative pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="font-headline text-[28px] font-extrabold uppercase tracking-wide text-white leading-none">
          {t('duels')}
        </h1>
        <button
          onClick={onGoHome}
          className="text-on-surface-variant hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>
      </div>

      {/* 1. 1v1 Record Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-surface-container-low border border-outline-variant/30 p-4 shadow-[0_8px_30px_rgba(0,0,0,0.6)] flex items-center justify-between">
        <div className="flex flex-col">
          <span className="font-mono text-[10px] text-on-surface-variant uppercase tracking-wider">
            {t('h2hRecord')}
          </span>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="font-headline text-[32px] font-extrabold text-white leading-none">
              {record.wins}-{record.losses}
            </span>
            <span className="font-mono text-[12px] text-secondary font-bold">
              ({record.winRate}% WR)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/40">
          <span className="material-symbols-outlined text-primary text-[18px]">
            military_tech
          </span>
          <span className="font-mono text-[12px] font-bold text-white">
            1,200 ELO
          </span>
        </div>
      </section>

      {/* 2. Challenge a Friend Card */}
      <section className="rounded-2xl bg-gradient-to-br from-surface-container-low via-surface-container to-surface-container-high border border-primary/40 p-5 shadow-lg flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-whatsapp/20 flex items-center justify-center text-whatsapp">
            <span className="material-symbols-outlined text-[20px]">send</span>
          </div>
          <h2 className="font-headline text-[20px] font-extrabold text-white uppercase tracking-wide leading-none">
            {t('challengeFriend')}
          </h2>
        </div>

        <p className="font-body text-[13px] text-on-surface-variant leading-relaxed">
          {t('challengeDesc')}
        </p>

        <button
          onClick={handleCreateWhatsAppChallenge}
          disabled={isCreating}
          className="w-full py-3.5 rounded-xl bg-whatsapp hover:bg-[#20ba5a] text-surface font-headline text-[18px] font-extrabold tracking-wider uppercase transition-all shadow-[0_0_20px_rgba(37,211,102,0.3)] active:scale-[0.98] flex items-center justify-center gap-2 border-b-4 border-[#1aa34e]"
        >
          <span className="material-symbols-outlined text-[20px]">
            share
          </span>
          {isCreating ? 'Generating...' : t('sendChallenge')}
        </button>
      </section>

      {/* 3. Active & Recent Duels List */}
      <section className="flex flex-col gap-2.5">
        <h3 className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider font-semibold px-1">
          {t('activeDuels')} ({data?.activeDuels.length ?? 0})
        </h3>

        {isLoading ? (
          <div className="py-6 text-center text-on-surface-variant text-[13px]">
            Loading duels...
          </div>
        ) : (data?.activeDuels.length ?? 0) === 0 ? (
          <div className="p-4 rounded-xl bg-surface-container-low border border-dashed border-outline-variant/30 text-center text-on-surface-variant text-[13px]">
            No pending matches. Challenge a cricket buddy above!
          </div>
        ) : (
          data?.activeDuels.map((duel) => (
            <div
              key={duel.code}
              className="rounded-xl bg-surface-container-low border border-outline-variant/30 p-3 flex items-center justify-between"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-surface-container-high border border-outline-variant/40 flex items-center justify-center">
                  <span className="material-symbols-outlined text-secondary text-[18px]">
                    hourglass_top
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-body text-[13px] font-bold text-white">
                    Match #{duel.code.slice(3, 7)}
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-variant">
                    {t('waitingForOpponent')}
                  </span>
                </div>
              </div>

              <span className="font-mono text-[11px] text-primary font-bold px-2 py-0.5 rounded bg-surface-container">
                {duel.creatorAttempts}/6 balls
              </span>
            </div>
          ))
        )}
      </section>
    </div>
  );
};

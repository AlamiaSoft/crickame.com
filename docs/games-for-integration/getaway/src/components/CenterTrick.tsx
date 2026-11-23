import React from 'react';
import { Flame } from 'lucide-react';
import { SUIT_NAME, SUIT_SYMBOL } from '../engine/deck';
import { getCurrentTrickHighPlay } from '../engine/gameEngine';
import { LastTrickSummary, PlayerState, Suit, TrickPlay } from '../engine/types';
import { PlayingCard } from './PlayingCard';

interface CenterTrickProps {
  plays: TrickPlay[];
  ledSuit: Suit | null;
  players: Array<Pick<PlayerState, 'id' | 'name'>>;
  resolvingSummary: LastTrickSummary | null;
  sweepTargetOffset?: { x: number; y: number } | null;
  statusHint: string;
  localSeatId?: number | null;
}

export const CenterTrick: React.FC<CenterTrickProps> = ({
  plays,
  ledSuit,
  players,
  resolvingSummary,
  sweepTargetOffset,
  statusHint,
  localSeatId = 0,
}) => {
  const activePlays = resolvingSummary ? resolvingSummary.plays : plays;
  const activeLedSuit = resolvingSummary ? resolvingSummary.ledSuit : ledSuit;
  const highPlay = getCurrentTrickHighPlay(activePlays, activeLedSuit);
  const isThulla = resolvingSummary?.type === 'thulla';
  const isSweeping = Boolean(sweepTargetOffset);

  const count = activePlays.length;

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full pointer-events-none select-none">
      {/* Clean Suit Name indicator when trick is active */}
      {activeLedSuit && !isThulla && (
        <div
          aria-label={`Led suit: ${SUIT_NAME[activeLedSuit]}`}
          className={`mb-2 text-xs font-semibold tracking-wide ${
            activeLedSuit === 'H' || activeLedSuit === 'D'
              ? 'text-red-300'
              : 'text-stone-100'
          }`}
        >
          {SUIT_NAME[activeLedSuit]}
        </div>
      )}

      {/* Center fanned trick cards */}
      <div className="relative flex items-center justify-center min-h-[112px] sm:min-h-[136px] md:min-h-[152px] w-full max-w-[380px]">
        {activePlays.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center px-4 py-3 rounded-2xl border border-amber-300/15 bg-black/15">
            <span className="font-display text-sm sm:text-base text-amber-100/85">
              {statusHint}
            </span>
          </div>
        ) : (
          activePlays.map((play, idx) => {
            const mid = (count - 1) / 2;
            const offset = idx - mid;
            const spreadX = count <= 4 ? 38 : count <= 6 ? 30 : 24;
            const tx = offset * spreadX;
            const ty = Math.abs(offset) * 4;
            const rot = offset * (count <= 4 ? 7 : 5);

            const isHighest =
              highPlay !== null && play.card.id === highPlay.card.id;
            const isFromLocal =
              localSeatId !== null && play.playerId === localSeatId;

            const cardStyle = {
              left: '50%',
              top: '50%',
              marginLeft: `${tx}px`,
              marginTop: `${ty}px`,
              zIndex: play.isThulla ? 40 : 10 + idx,
              '--final-rot': `${rot}deg`,
              '--throw-rot': `${rot * 1.4}deg`,
              '--throw-x': `${isFromLocal ? 0 : offset * 30}px`,
              '--throw-y': `${isFromLocal ? 70 : -45}px`,
              '--sweep-x': `${sweepTargetOffset?.x ?? 0}px`,
              '--sweep-y': `${sweepTargetOffset?.y ?? -110}px`,
            } as React.CSSProperties;

            return (
              <div
                key={`${play.playerId}-${play.card.id}-${idx}`}
                style={cardStyle}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isSweeping ? 'animate-card-sweep' : 'animate-card-throw'
                }`}
              >
                <PlayingCard
                  card={play.card}
                  className="w-[64px] h-[90px] sm:w-[78px] sm:h-[109px] md:w-[88px] md:h-[123px]"
                  highlighted={isHighest && !isThulla}
                  dangerRing={play.isThulla || (isThulla && isHighest)}
                />
              </div>
            );
          })
        )}

        {/* Bold animated THULLA! burst stamp */}
        {isThulla && resolvingSummary && (
          <div className="absolute inset-x-0 -top-6 sm:-top-8 z-50 flex flex-col items-center justify-center animate-thulla-pop">
            <div className="flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-gradient-to-r from-red-800 via-red-700 to-red-800 px-4 py-1.5 shadow-[0_10px_35px_rgba(220,38,38,0.75)]">
              <Flame className="w-5 h-5 text-amber-300 shrink-0" />
              <span className="font-display text-lg sm:text-2xl font-bold tracking-wider text-amber-100">
                THULLA!
              </span>
            </div>
            <div className="mt-1.5 rounded-lg bg-black/80 border border-red-400/40 px-3 py-1 text-[11px] sm:text-xs font-medium text-stone-100 shadow-lg">
              {players[resolvingSummary.thullaById ?? 0]?.name} cut{' '}
              {SUIT_SYMBOL[resolvingSummary.ledSuit]} —{' '}
              <span className="text-amber-300 font-semibold">
                {players[resolvingSummary.winnerOrVictimId]?.name}
              </span>{' '}
              picks up {resolvingSummary.plays.length} cards
            </div>
          </div>
        )}

        {/* Clean trick / Must-lead notification */}
        {resolvingSummary && resolvingSummary.type === 'clean' && (
          <div className="absolute -bottom-7 z-40 rounded-lg bg-black/75 border border-emerald-400/35 px-3 py-1 text-[11px] font-medium text-emerald-100 whitespace-nowrap shadow">
            Clean Trick Burned ·{' '}
            <span className="text-amber-300 font-semibold">
              {players[resolvingSummary.winnerOrVictimId]?.name}
            </span>{' '}
            {resolvingSummary.mustLeadDrawnCard
              ? `must lead (drew 1 card)`
              : `wins trick`}
          </div>
        )}
      </div>
    </div>
  );
};

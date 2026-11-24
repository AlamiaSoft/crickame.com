import React from 'react';
import { Sparkles } from 'lucide-react';
import { SUIT_NAME } from '../engine/deck';
import {
  getRungTrickHighPlay,
  type RungLastTrickSummary,
  type RungTrickPlay,
} from '../engine/rungEngine';
import type { RungTeam, RungVariant, Suit } from '../engine/types';
import { PlayingCard } from './PlayingCard';

interface RungCenterTrickProps {
  plays: RungTrickPlay[];
  ledSuit: Suit | null;
  trumpSuit: Suit | null;
  variant: RungVariant;
  viewerTeam: RungTeam;
  players: Array<{ id: number; name: string; team: RungTeam }>;
  resolvingSummary: RungLastTrickSummary | null;
  sweepTargetOffset?: { x: number; y: number } | null;
  statusHint: string;
  localSeatId?: number | null;
}

export const RungCenterTrick: React.FC<RungCenterTrickProps> = ({
  plays,
  ledSuit,
  trumpSuit,
  variant,
  viewerTeam,
  players,
  resolvingSummary,
  sweepTargetOffset,
  statusHint,
  localSeatId = 0,
}) => {
  const activePlays = resolvingSummary ? resolvingSummary.plays : plays;
  const activeLedSuit = resolvingSummary ? resolvingSummary.ledSuit : ledSuit;
  const activeTrumpSuit = resolvingSummary
    ? resolvingSummary.trumpSuit
    : trumpSuit;
  const highPlay = getRungTrickHighPlay(
    activePlays,
    activeLedSuit,
    activeTrumpSuit
  );
  const isSweeping = Boolean(sweepTargetOffset);
  const count = activePlays.length;

  const winnerTeamLabel =
    resolvingSummary &&
    (resolvingSummary.winnerTeam === viewerTeam ? 'Your Team' : 'Opponents');

  return (
    <div className="relative flex flex-col items-center justify-center w-full h-full pointer-events-none select-none">
      {/* Clean Suit Name indicator only (consistent with Getaway) */}
      {activeLedSuit && (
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
            const spreadX = 38;
            const tx = offset * spreadX;
            const ty = Math.abs(offset) * 4;
            const rot = offset * 7;

            const isHighest =
              highPlay !== null && play.card.id === highPlay.card.id;
            const isFromLocal =
              localSeatId !== null && play.playerId === localSeatId;

            const cardStyle = {
              left: '50%',
              top: '50%',
              marginLeft: `${tx}px`,
              marginTop: `${ty}px`,
              zIndex: play.isTrumpCut ? 30 + idx : 10 + idx,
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
                  highlighted={isHighest}
                  dangerRing={play.isTrumpCut && isHighest}
                />
              </div>
            );
          })
        )}

        {/* Brief Trump Cut Stamp */}
        {resolvingSummary?.wasTrumpCut && (
          <div className="absolute -top-6 z-40 flex items-center gap-1.5 rounded-lg border border-amber-300/70 bg-amber-950/90 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-100 shadow-lg whitespace-nowrap">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>RUNG CUT</span>
          </div>
        )}

        {/* Resolving Trick Summary Pill */}
        {resolvingSummary && (
          <div className="absolute -bottom-7 z-40 rounded-lg bg-black/80 border border-emerald-400/35 px-3 py-1 text-[11px] font-medium text-emerald-100 whitespace-nowrap shadow">
            <span className="text-amber-300 font-semibold">
              {players[resolvingSummary.winnerId]?.name}
            </span>{' '}
            {variant === 'single_sar' ? (
              <span>won trick · {winnerTeamLabel} +1</span>
            ) : resolvingSummary.doubleSarCollected > 0 ? (
              <span className="text-emerald-300 font-semibold">
                swept +{resolvingSummary.doubleSarCollected} tricks ({winnerTeamLabel})!
              </span>
            ) : (
              <span>
                leads Sar pile ({resolvingSummary.doubleSarPileAfter} waiting)
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

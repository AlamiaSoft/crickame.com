import React, { useEffect, useRef, useState } from 'react';
import { Card } from '../engine/types';
import { PlayingCard } from './PlayingCard';

interface PlayerHandProps {
  hand: Card[];
  legalCardIds: Set<string>;
  isMyTurn: boolean;
  isHuman: boolean;
  onPlayCard: (cardId: string) => void;
  selectedCardId?: string | null;
}

export const PlayerHand: React.FC<PlayerHandProps> = ({
  hand,
  legalCardIds,
  isMyTurn,
  isHuman,
  onPlayCard,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const firstCardRef = useRef<HTMLButtonElement>(null);
  const [containerWidth, setContainerWidth] = useState(900);
  const [measuredCardWidth, setMeasuredCardWidth] = useState(46);
  const [tappedCardId, setTappedCardId] = useState<string | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setContainerWidth(el.clientWidth);
      if (firstCardRef.current) {
        const w = firstCardRef.current.getBoundingClientRect().width;
        if (w > 10) setMeasuredCardWidth(Math.round(w));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (firstCardRef.current) ro.observe(firstCardRef.current);
    return () => ro.disconnect();
  }, [hand.length]);

  // Reset tap preview when turn or hand changes
  useEffect(() => {
    setTappedCardId(null);
  }, [hand.length, isMyTurn]);

  if (hand.length === 0) {
    return null;
  }

  // Dynamic horizontal overlap adapts automatically to CSS .card width
  const cardWidth = measuredCardWidth;
  const count = hand.length;
  const usableWidth = Math.max(240, containerWidth - 24);
  const idealStep = Math.round(cardWidth * 0.72);
  const neededWidthAtIdeal = cardWidth + (count - 1) * idealStep;
  const step =
    count <= 1
      ? 0
      : neededWidthAtIdeal <= usableWidth
      ? idealStep
      : Math.max(14, Math.floor((usableWidth - cardWidth) / (count - 1)));

  const negativeMargin = count <= 1 ? 0 : step - cardWidth;

  const handleCardClick = (card: Card, playable: boolean) => {
    if (!isHuman || !isMyTurn || !playable) return;
    const tightlyPacked = step < 22;
    if (tightlyPacked && tappedCardId !== card.id) {
      setTappedCardId(card.id);
      return;
    }
    setTappedCardId(null);
    onPlayCard(card.id);
  };

  return (
    <div
      ref={containerRef}
      className="w-full flex items-end justify-center px-3 pb-1.5 pt-2 overflow-visible"
    >
      <div className="flex items-end justify-center">
        {hand.map((card, idx) => {
          const playable = isHuman && isMyTurn && legalCardIds.has(card.id);
          const isElevated = tappedCardId === card.id;
          const shouldDim = isHuman && isMyTurn && !playable;

          return (
            <button
              key={card.id}
              ref={idx === 0 ? firstCardRef : undefined}
              type="button"
              disabled={!playable}
              onClick={() => handleCardClick(card, playable)}
              aria-label={`Play ${card.id}`}
              style={{
                marginLeft: idx === 0 ? 0 : `${negativeMargin}px`,
                zIndex: isElevated ? 60 : idx + 1,
              }}
              className={`card group relative shrink-0 rounded-[7px] transition-transform duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                playable
                  ? isElevated
                    ? '-translate-y-5 scale-110 cursor-pointer'
                    : 'cursor-pointer hover:-translate-y-4 hover:scale-110 hover:z-50 active:-translate-y-2.5'
                  : 'cursor-default'
              }`}
            >
              <PlayingCard
                card={card}
                className="w-full h-full"
                highlighted={playable && isElevated}
                dimmed={shouldDim}
                compact={true}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

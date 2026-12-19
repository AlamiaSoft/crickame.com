import React from 'react';
import { isRedSuit, rankLabel } from '../engine/deck';
import { Card, Rank, Suit } from '../engine/types';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  className?: string;
  highlighted?: boolean;
  dangerRing?: boolean;
  dimmed?: boolean;
  compact?: boolean;
}

function SuitGlyph({
  suit,
  x,
  y,
  size,
  inverted = false,
  fill,
}: {
  suit: Suit;
  x: number;
  y: number;
  size: number;
  inverted?: boolean;
  fill: string;
}) {
  const scale = size / 24;
  const transform = inverted
    ? `translate(${x}, ${y}) rotate(180) scale(${scale}) translate(-12, -12)`
    : `translate(${x}, ${y}) scale(${scale}) translate(-12, -12)`;

  switch (suit) {
    case 'S':
      return (
        <path
          transform={transform}
          fill={fill}
          d="M12 2C12 2 4 9.2 4 14.3C4 17.5 6.4 19.4 8.9 19.4C10.2 19.4 11.2 18.8 11.8 18C11.7 19.6 11 21 9.5 22H14.5C13 21 12.3 19.6 12.2 18C12.8 18.8 13.8 19.4 15.1 19.4C17.6 19.4 20 17.5 20 14.3C20 9.2 12 2 12 2Z"
        />
      );
    case 'H':
      return (
        <path
          transform={transform}
          fill={fill}
          d="M12 21.3L10.55 20C5.4 15.36 2 12.28 2 8.5C2 5.42 4.42 3 7.5 3C9.24 3 10.91 3.81 12 5.09C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.42 22 8.5C22 12.28 18.6 15.36 13.45 20L12 21.3Z"
        />
      );
    case 'D':
      return (
        <path
          transform={transform}
          fill={fill}
          d="M12 2L20.2 12L12 22L3.8 12L12 2Z"
        />
      );
    case 'C':
      return (
        <path
          transform={transform}
          fill={fill}
          d="M12 2.5C9.6 2.5 7.7 4.4 7.7 6.8C7.7 8 8.2 9.1 9 9.8C8.4 9.5 7.7 9.3 6.9 9.3C4.6 9.3 2.7 11.2 2.7 13.5C2.7 15.8 4.6 17.7 6.9 17.7C8.6 17.7 10.1 16.7 10.8 15.2C10.9 17.6 10.2 19.9 8.7 21.5H15.3C13.8 19.9 13.1 17.6 13.2 15.2C13.9 16.7 15.4 17.7 17.1 17.7C19.4 17.7 21.3 15.8 21.3 13.5C21.3 11.2 19.4 9.3 17.1 9.3C16.3 9.3 15.6 9.5 15 9.8C15.8 9.1 16.3 8 16.3 6.8C16.3 4.4 14.4 2.5 12 2.5Z"
        />
      );
  }
}

// Standard balanced pip coordinates in 140x196 card coordinate system
// [x, y, inverted]
const PIP_LAYOUTS: Record<number, [number, number, boolean][]> = {
  2: [
    [70, 50, false],
    [70, 146, true],
  ],
  3: [
    [70, 48, false],
    [70, 98, false],
    [70, 148, true],
  ],
  4: [
    [50, 50, false],
    [90, 50, false],
    [50, 146, true],
    [90, 146, true],
  ],
  5: [
    [50, 50, false],
    [90, 50, false],
    [70, 98, false],
    [50, 146, true],
    [90, 146, true],
  ],
  6: [
    [50, 48, false],
    [90, 48, false],
    [50, 98, false],
    [90, 98, false],
    [50, 148, true],
    [90, 148, true],
  ],
  7: [
    [50, 48, false],
    [90, 48, false],
    [70, 73, false],
    [50, 98, false],
    [90, 98, false],
    [50, 148, true],
    [90, 148, true],
  ],
  8: [
    [50, 48, false],
    [90, 48, false],
    [70, 73, false],
    [50, 98, false],
    [90, 98, false],
    [70, 123, true],
    [50, 148, true],
    [90, 148, true],
  ],
  9: [
    [50, 44, false],
    [90, 44, false],
    [50, 79, false],
    [90, 79, false],
    [70, 98, false],
    [50, 117, true],
    [90, 117, true],
    [50, 152, true],
    [90, 152, true],
  ],
  10: [
    [50, 44, false],
    [90, 44, false],
    [70, 62, false],
    [50, 80, false],
    [90, 80, false],
    [50, 116, true],
    [90, 116, true],
    [70, 134, true],
    [50, 152, true],
    [90, 152, true],
  ],
};

function CourtEmblem({ rank, suit, color }: { rank: Rank; suit: Suit; color: string }) {
  const gold = '#c89b3c';
  const royalBg = isRedSuit(suit) ? '#fef2f2' : '#f3f4f6';

  return (
    <g>
      {/* Inner court frame */}
      <rect
        x="34"
        y="34"
        width="72"
        height="128"
        rx="6"
        fill={royalBg}
        stroke={gold}
        strokeWidth="1.5"
      />
      <rect
        x="38"
        y="38"
        width="64"
        height="120"
        rx="4"
        fill="none"
        stroke={color}
        strokeWidth="0.7"
        strokeOpacity="0.3"
      />

      {/* Top & bottom small court suit markers */}
      <SuitGlyph suit={suit} x={48} y={50} size={13} fill={color} />
      <SuitGlyph suit={suit} x={92} y={146} size={13} inverted fill={color} />

      {/* Center geometric royal insignia */}
      {rank === 13 && (
        // King: Royal 5-point crown + crossed diamond sash
        <g transform="translate(70, 98)">
          <circle cx="0" cy="0" r="24" fill="#ffffff" stroke={gold} strokeWidth="1.5" />
          <path
            d="M-15 6 L-17 -9 L-8 -2 L0 -14 L8 -2 L17 -9 L15 6 Z"
            fill={gold}
            stroke={color}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="-15" y="7" width="30" height="4.5" rx="1.5" fill={color} />
          <circle cx="0" cy="-16" r="2.2" fill={color} />
          <circle cx="-17" cy="-11" r="1.8" fill={color} />
          <circle cx="17" cy="-11" r="1.8" fill={color} />
        </g>
      )}

      {rank === 12 && (
        // Queen: Diadem tiara + central jewel
        <g transform="translate(70, 98)">
          <circle cx="0" cy="0" r="24" fill="#ffffff" stroke={gold} strokeWidth="1.5" />
          <path
            d="M-14 8 C-14 -4 -6 -12 0 -15 C6 -12 14 -4 14 8 Z"
            fill="none"
            stroke={gold}
            strokeWidth="2"
          />
          <path
            d="M-14 8 L-10 -5 L-4 2 L0 -12 L4 2 L10 -5 L14 8 Z"
            fill={color}
            fillOpacity="0.88"
          />
          <circle cx="0" cy="1" r="3.4" fill={gold} />
          <rect x="-14" y="8" width="28" height="3.5" rx="1.5" fill={gold} />
        </g>
      )}

      {rank === 11 && (
        // Jack: Heraldic shield & chevron
        <g transform="translate(70, 98)">
          <circle cx="0" cy="0" r="24" fill="#ffffff" stroke={gold} strokeWidth="1.5" />
          <path
            d="M0 -15 L14 -9 L12 5 C11 11 6 15 0 17 C-6 15 -11 11 -12 5 L-14 -9 Z"
            fill={color}
            stroke={gold}
            strokeWidth="1.4"
          />
          <path d="M-8 -1 L0 6 L8 -1" fill="none" stroke={gold} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="0" cy="-6" r="2.5" fill="#fdfcf8" />
        </g>
      )}

      {/* Subtle mirrored court monogram */}
      <text
        x="70"
        y="64"
        textAnchor="middle"
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="700"
        fontSize="12"
        fill={color}
        opacity="0.7"
      >
        {rankLabel(rank)}
      </text>
      <text
        x="70"
        y="141"
        textAnchor="middle"
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="700"
        fontSize="12"
        fill={color}
        opacity="0.7"
      >
        {rankLabel(rank)}
      </text>
    </g>
  );
}

export const PlayingCard: React.FC<PlayingCardProps> = React.memo(
  ({
    card,
    faceDown = false,
    className = '',
    highlighted = false,
    dangerRing = false,
    dimmed = false,
    compact = false,
  }) => {
    const borderClass = dangerRing
      ? 'ring-2 ring-red-500 shadow-[0_0_20px_rgba(239,68,68,0.65)]'
      : highlighted
      ? 'ring-2 ring-amber-400 shadow-[0_8px_22px_rgba(245,158,11,0.4)]'
      : 'shadow-[0_6px_16px_rgba(0,0,0,0.45)]';

    if (faceDown || !card) {
      return (
        <div
          className={`relative select-none rounded-[8px] overflow-hidden ${borderClass} ${className}`}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 140 196"
            className="block w-full h-full"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect width="140" height="196" rx="10" fill="#f8f5ee" />
            <rect x="7" y="7" width="126" height="182" rx="6" fill="var(--card-back-bg, #132238)" />
            <rect
              x="12"
              y="12"
              width="116"
              height="172"
              rx="4"
              fill="none"
              stroke="var(--card-back-accent, #d4a24c)"
              strokeWidth="1.5"
              strokeOpacity="0.85"
            />
            <defs>
              <pattern
                id="cardBackLattice"
                width="16"
                height="16"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M8 0 L16 8 L8 16 L0 8 Z"
                  fill="none"
                  stroke="var(--card-back-accent, #d4a24c)"
                  strokeWidth="0.7"
                  strokeOpacity="0.32"
                />
                <circle cx="8" cy="8" r="1.3" fill="var(--card-back-accent, #d4a24c)" fillOpacity="0.4" />
              </pattern>
            </defs>
            <rect
              x="15"
              y="15"
              width="110"
              height="166"
              rx="3"
              fill="url(#cardBackLattice)"
            />
            {/* Center Gold Medallion */}
            <ellipse
              cx="70"
              cy="98"
              rx="22"
              ry="32"
              fill="var(--card-back-core, #0d1829)"
              stroke="var(--card-back-accent, #d4a24c)"
              strokeWidth="1.6"
            />
            <path
              d="M70 76 L80 98 L70 120 L60 98 Z"
              fill="var(--card-back-accent, #d4a24c)"
              fillOpacity="0.85"
            />
            <circle cx="70" cy="98" r="4.5" fill="var(--card-back-bg, #132238)" />
          </svg>
        </div>
      );
    }

    const red = isRedSuit(card.suit);
    const inkColor = red ? '#c81e1e' : '#111827';
    const label = rankLabel(card.rank);
    const isTen = card.rank === 10;
    const isCourt = card.rank >= 11 && card.rank <= 13;
    const isAce = card.rank === 14;
    const isAceOfSpades = card.id === 'AS';

    return (
      <div
        className={`relative select-none rounded-[9px] overflow-hidden transition-[opacity,filter] duration-150 ${borderClass} ${
          dimmed ? 'opacity-50 saturate-50 brightness-90' : ''
        } ${className}`}
      >
        <svg
          viewBox="0 0 140 196"
          className="block w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Crisp warm ivory card stock */}
          <rect
            x="0.75"
            y="0.75"
            width="138.5"
            height="194.5"
            rx="10"
            fill="#fdfcf8"
            stroke="#d6cfc0"
            strokeWidth="1.5"
          />

          {/* Top-Left Corner Index (extra sharp & readable when compact or tightly fanned) */}
          <text
            x={compact ? (isTen ? '21' : '22') : isTen ? '16' : '17'}
            y={compact ? '36' : '29'}
            textAnchor="middle"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontWeight="800"
            fontSize={compact ? (isTen ? '29' : '33') : isTen ? '21' : '24'}
            letterSpacing={isTen ? '-1.8' : '0'}
            fill={inkColor}
          >
            {label}
          </text>
          <SuitGlyph
            suit={card.suit}
            x={compact ? 22 : 17}
            y={compact ? 59 : 47}
            size={compact ? 22 : 17}
            fill={inkColor}
          />

          {/* Bottom-Right Mirrored Corner Index */}
          {!compact && (
            <g transform="rotate(180 70 98)">
              <text
                x={isTen ? '16' : '17'}
                y="29"
                textAnchor="middle"
                fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
                fontWeight="800"
                fontSize={isTen ? '21' : '24'}
                letterSpacing={isTen ? '-1.5' : '0'}
                fill={inkColor}
              >
                {label}
              </text>
              <SuitGlyph suit={card.suit} x={17} y={47} size={17} fill={inkColor} />
            </g>
          )}

          {/* Card Center Artwork */}
          {isAce && (
            <g>
              {isAceOfSpades ? (
                <g>
                  <circle
                    cx="70"
                    cy="98"
                    r="34"
                    fill="none"
                    stroke="#d4a24c"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                  <SuitGlyph suit="S" x={70} y={98} size={58} fill={inkColor} />
                  <circle cx="70" cy="96" r="5" fill="#d4a24c" />
                </g>
              ) : (
                <SuitGlyph suit={card.suit} x={70} y={98} size={54} fill={inkColor} />
              )}
            </g>
          )}

          {isCourt && <CourtEmblem rank={card.rank} suit={card.suit} color={inkColor} />}

          {!isAce && !isCourt && PIP_LAYOUTS[card.rank] && (
            <g>
              {PIP_LAYOUTS[card.rank].map(([px, py, inv], idx) => (
                <SuitGlyph
                  key={idx}
                  suit={card.suit}
                  x={px}
                  y={py}
                  size={card.rank >= 9 ? 20 : 23}
                  inverted={inv}
                  fill={inkColor}
                />
              ))}
            </g>
          )}
        </svg>
      </div>
    );
  }
);

PlayingCard.displayName = 'PlayingCard';

/**
 * GamePad Card Category Engine: Dealing, Flow & Trick Management (P9-04)
 * Provides dealing patterns, turn progression, trick resolution, and 2v2 partner teams.
 */

import type {
  PlayingCard,
  CardSuit,
  CardTrick,
  PlayedCard,
  CardTeam
} from '@crickiq/shared';

export type TurnDirection = 'clockwise' | 'counter_clockwise';

export interface DealResult {
  hands: Record<number, PlayingCard[]>;
  remainingDeck: PlayingCard[];
}

/**
 * Distributes cards round-robin across seats.
 */
export function dealRoundRobin(
  deck: readonly PlayingCard[],
  playerSeats: readonly number[],
  cardsPerPlayer?: number
): DealResult {
  const hands: Record<number, PlayingCard[]> = {};
  for (const seat of playerSeats) {
    hands[seat] = [];
  }

  const workingDeck = [...deck];
  const maxDeals =
    cardsPerPlayer !== undefined
      ? cardsPerPlayer * playerSeats.length
      : workingDeck.length;

  let dealCount = 0;
  while (workingDeck.length > 0 && dealCount < maxDeals) {
    const seat = playerSeats[dealCount % playerSeats.length]!;
    const card = workingDeck.shift();
    if (card) {
      hands[seat]!.push(card);
      dealCount++;
    }
  }

  return { hands, remainingDeck: workingDeck };
}

/**
 * Batch dealing (e.g., 5 cards first round, then remaining in batches like 4 and 4).
 * Common in games like Rung / Court Piece.
 */
export function dealBatch(
  deck: readonly PlayingCard[],
  playerSeats: readonly number[],
  batchSizes: readonly number[]
): DealResult {
  const hands: Record<number, PlayingCard[]> = {};
  for (const seat of playerSeats) {
    hands[seat] = [];
  }

  const workingDeck = [...deck];

  for (const batchSize of batchSizes) {
    for (const seat of playerSeats) {
      for (let i = 0; i < batchSize; i++) {
        const card = workingDeck.shift();
        if (card) {
          hands[seat]!.push(card);
        }
      }
    }
  }

  return { hands, remainingDeck: workingDeck };
}

/**
 * Calculates the next seat index in sequence.
 * Skips inactive or cleared seats if provided.
 */
export function getNextSeat(options: {
  currentSeat: number;
  totalSeats: number;
  direction?: TurnDirection;
  activeSeats?: readonly number[];
}): number {
  const {
    currentSeat,
    totalSeats,
    direction = 'clockwise',
    activeSeats
  } = options;

  if (totalSeats <= 0) return currentSeat;

  const step = direction === 'clockwise' ? 1 : -1;
  let next = currentSeat;

  for (let attempt = 0; attempt < totalSeats; attempt++) {
    next = (next + step + totalSeats) % totalSeats;
    if (!activeSeats || activeSeats.includes(next)) {
      return next;
    }
  }

  return currentSeat;
}

/**
 * Creates an empty initial trick for a given round.
 */
export function createEmptyTrick(trickNumber: number, _leadSeatIndex = 0): CardTrick {
  return {
    trickNumber,
    cards: [],
    isCompleted: false
  };
}

/**
 * Resolves the winning card and winner seat index for a trick.
 * Evaluation rules:
 * 1. If any trump card is played, the highest trump card wins.
 * 2. Otherwise, the highest card matching the leadSuit wins.
 * 3. Cards not matching the lead suit (and not trump) cannot win.
 */
export function evaluateTrickWinner(
  trick: CardTrick,
  trumpSuit?: CardSuit
): { winnerSeatIndex: number; winningCard: PlayingCard } | null {
  if (!trick.cards || trick.cards.length === 0) {
    return null;
  }

  const firstCard = trick.cards[0]!;
  const leadSuit = trick.leadSuit ?? firstCard.card.suit;
  let winningPlayedCard: PlayedCard = firstCard;
  let highestValue = winningPlayedCard.card.value;
  let hasTrump = trumpSuit ? winningPlayedCard.card.suit === trumpSuit : false;

  for (let i = 1; i < trick.cards.length; i++) {
    const candidate = trick.cards[i]!;
    const isTrump = trumpSuit ? candidate.card.suit === trumpSuit : false;

    if (isTrump) {
      if (!hasTrump) {
        // First trump seen beats non-trump lead
        hasTrump = true;
        winningPlayedCard = candidate;
        highestValue = candidate.card.value;
      } else if (candidate.card.value > highestValue) {
        // Higher trump
        winningPlayedCard = candidate;
        highestValue = candidate.card.value;
      }
    } else if (!hasTrump) {
      // Must match lead suit to challenge
      if (candidate.card.suit === leadSuit && candidate.card.value > highestValue) {
        winningPlayedCard = candidate;
        highestValue = candidate.card.value;
      }
    }
  }

  return {
    winnerSeatIndex: winningPlayedCard.seatIndex,
    winningCard: winningPlayedCard.card
  };
}

/**
 * Creates 2v2 partner teams from seats.
 * By standard convention: Seat 0 & Seat 2 (Team 1) vs Seat 1 & Seat 3 (Team 2).
 */
export function create2v2Teams(team1Name = 'Team 1', team2Name = 'Team 2'): CardTeam[] {
  return [
    {
      id: 'team-1',
      name: team1Name,
      seatIndices: [0, 2],
      tricksWon: 0,
      score: 0
    },
    {
      id: 'team-2',
      name: team2Name,
      seatIndices: [1, 3],
      tricksWon: 0,
      score: 0
    }
  ];
}

/**
 * Awards a completed trick to the team of the winner.
 */
export function awardTrickToTeam(teams: readonly CardTeam[], winnerSeatIndex: number): CardTeam[] {
  return teams.map((team) => {
    if (team.seatIndices.includes(winnerSeatIndex)) {
      return {
        ...team,
        tricksWon: team.tricksWon + 1
      };
    }
    return team;
  });
}

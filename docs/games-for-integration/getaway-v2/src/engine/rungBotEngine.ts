import { SUITS } from './deck.ts';
import {
  getRungLegalMoves,
  getRungTrickHighPlay,
  opposingTeam,
  partnerOfSeat,
  type RungGameState,
  teamForSeat,
} from './rungEngine.ts';
import type { Card, GameDifficulty, Rank, Suit } from './types.ts';

export interface RungBotDecision {
  card: Card;
  reason: string;
}

function honorWeight(rank: Rank): number {
  switch (rank) {
    case 14:
      return 10;
    case 13:
      return 6.5;
    case 12:
      return 4;
    case 11:
      return 2;
    case 10:
      return 1;
    default:
      return 0;
  }
}

/**
 * Selects the optimal Rung (trump suit) from the initial 5-card deal.
 */
export function chooseRungTrump(
  hand5: Card[],
  difficulty: GameDifficulty = 'medium',
  rng: () => number = Math.random
): Suit {
  const bySuit: Record<Suit, Card[]> = { S: [], H: [], D: [], C: [] };
  for (const c of hand5) {
    bySuit[c.suit].push(c);
  }

  let bestSuit: Suit = 'S';
  let bestScore = -Infinity;

  for (const suit of SUITS) {
    const cards = bySuit[suit];
    if (cards.length === 0) continue;

    let score = cards.length * 11;
    if (difficulty === 'easy') {
      // Easy calls mostly on length with a small random jitter
      score += cards.reduce((acc, c) => acc + c.rank * 0.25, 0) + rng() * 6;
    } else {
      // Medium & Hard evaluate suit length + high honors + 3-card/4-card control bonus
      score += cards.reduce((acc, c) => acc + honorWeight(c.rank), 0);
      if (cards.length >= 3) score += 6;
      if (cards.length >= 4) score += 8;
      if (difficulty === 'medium') score += rng() * 1.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSuit = suit;
    }
  }

  return bestSuit;
}

function lowestCard(cards: Card[]): Card {
  return cards.reduce((best, c) => (c.rank < best.rank ? c : best), cards[0]);
}

function highestCard(cards: Card[]): Card {
  return cards.reduce((best, c) => (c.rank > best.rank ? c : best), cards[0]);
}

function countHigherUnseenInSuit(
  state: RungGameState,
  hand: Card[],
  card: Card
): number {
  const seenHigher = new Set<number>();
  for (const c of state.playedCards) {
    if (c.suit === card.suit && c.rank > card.rank) seenHigher.add(c.rank);
  }
  for (const play of state.currentTrick) {
    if (play.card.suit === card.suit && play.card.rank > card.rank) {
      seenHigher.add(play.card.rank);
    }
  }
  for (const c of hand) {
    if (c.suit === card.suit && c.rank > card.rank) seenHigher.add(c.rank);
  }
  const possibleHigher = 14 - card.rank;
  return Math.max(0, possibleHigher - seenHigher.size);
}

function isMasterCard(state: RungGameState, hand: Card[], card: Card): boolean {
  return countHigherUnseenInSuit(state, hand, card) === 0;
}

function opponentsLeftToAct(state: RungGameState, playerId: number): number[] {
  const myTeam = teamForSeat(playerId);
  const acted = new Set(state.currentTrick.map((p) => p.playerId));
  acted.add(playerId);
  const remaining: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (!acted.has(i) && teamForSeat(i) !== myTeam) {
      remaining.push(i);
    }
  }
  return remaining;
}

function chooseSloughCard(
  state: RungGameState,
  legal: Card[],
  trumpSuit: Suit,
  hardMode: boolean
): Card {
  const nonTrumps = legal.filter((c) => c.suit !== trumpSuit);
  const pool = nonTrumps.length > 0 ? nonTrumps : legal;

  if (!hardMode) {
    return lowestCard(pool);
  }

  // Hard mode prefers shedding a low card from a short non-master suit to create a cutting void
  const suitCounts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
  for (const c of pool) suitCounts[c.suit] += 1;

  let best = pool[0];
  let bestScore = -Infinity;
  for (const c of pool) {
    const masterPenalty = isMasterCard(state, legal, c) ? -40 : 0;
    const rankScore = 15 - c.rank;
    const voidCreationBonus =
      suitCounts[c.suit] === 1 && c.rank <= 10 ? 8 : suitCounts[c.suit] === 2 && c.rank <= 8 ? 3 : 0;
    const score = rankScore + voidCreationBonus + masterPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * Partner-aware Rung AI across Easy, Medium, and Hard difficulties.
 */
export function chooseRungMove(
  state: RungGameState,
  playerId: number,
  difficulty: GameDifficulty = 'medium',
  rng: () => number = Math.random
): RungBotDecision {
  const legal = getRungLegalMoves(state, playerId);
  if (legal.length <= 1) {
    return {
      card: legal[0],
      reason: 'Forced legal play',
    };
  }

  const trumpSuit = state.trumpSuit ?? 'S';
  const myTeam = teamForSeat(playerId);
  const oppTeam = opposingTeam(myTeam);
  const partnerId = partnerOfSeat(playerId);

  // Easy difficulty: playful mix of random legal moves and basic card sense
  if (difficulty === 'easy') {
    if (rng() < 0.55) {
      const idx = Math.floor(rng() * legal.length);
      return { card: legal[idx], reason: 'Casual play' };
    }
    if (state.ledSuit === null) {
      return { card: highestCard(legal), reason: 'Leading high card' };
    }
    return { card: lowestCard(legal), reason: 'Playing low card' };
  }

  const hardMode = difficulty === 'hard';
  const isDoubleSar = state.variant === 'double_sar';
  // High urgency in Double Sar when either team has 1 consecutive trick on the pile
  const doubleSarUrgent =
    isDoubleSar &&
    state.doubleSarPile > 0 &&
    (state.doubleSarLastWinnerTeam === myTeam ||
      state.doubleSarLastWinnerTeam === oppTeam);

  // 1. LEADING A NEW TRICK
  if (state.ledSuit === null || state.currentTrick.length === 0) {
    const nonTrumps = legal.filter((c) => c.suit !== trumpSuit);
    const trumps = legal.filter((c) => c.suit === trumpSuit);

    // Cash a guaranteed non-trump master (Ace or promoted boss) if opponents aren't known void in that suit
    const safeMasters = nonTrumps.filter((c) => {
      if (!isMasterCard(state, legal, c)) return false;
      if (!hardMode) return c.rank === 14;
      const opp1 = (playerId + 1) % 4;
      const opp2 = (playerId + 3) % 4;
      const oppKnownVoid =
        state.voidSuits[opp1][c.suit] || state.voidSuits[opp2][c.suit];
      return !oppKnownVoid;
    });

    if (safeMasters.length > 0) {
      return {
        card: highestCard(safeMasters),
        reason: 'Cashing boss winner',
      };
    }

    // Hard mode: draw opponent trumps if holding strong trump length + top trump
    if (
      hardMode &&
      trumps.length >= 4 &&
      trumps.some((t) => isMasterCard(state, legal, t))
    ) {
      return {
        card: highestCard(trumps),
        reason: 'Drawing trumps from strength',
      };
    }

    // Double Sar urgent sweep: lead strongest trump master if we have one
    if (doubleSarUrgent && trumps.length > 0) {
      const bossTrump = trumps.find((t) => isMasterCard(state, legal, t));
      if (bossTrump) {
        return {
          card: bossTrump,
          reason: 'Pressing Double Sar sweep with boss trump',
        };
      }
    }

    // Otherwise lead low from longest non-trump suit (avoiding suits opponents can trump in Hard mode)
    if (nonTrumps.length > 0) {
      const counts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
      for (const c of nonTrumps) counts[c.suit] += 1;

      const sortedSuits = [...new Set(nonTrumps.map((c) => c.suit))].sort(
        (a, b) => {
          if (hardMode) {
            const opp1 = (playerId + 1) % 4;
            const opp2 = (playerId + 3) % 4;
            const aDanger =
              (state.voidSuits[opp1][a] ? 1 : 0) +
              (state.voidSuits[opp2][a] ? 1 : 0);
            const bDanger =
              (state.voidSuits[opp1][b] ? 1 : 0) +
              (state.voidSuits[opp2][b] ? 1 : 0);
            if (aDanger !== bDanger) return aDanger - bDanger;
          }
          return counts[b] - counts[a];
        }
      );

      const leadSuitCards = nonTrumps.filter((c) => c.suit === sortedSuits[0]);
      // If we hold K-Q or Q-J sequence, lead top of sequence; else lead low
      const top = highestCard(leadSuitCards);
      const hasAdjacentSupport = leadSuitCards.some(
        (c) => c.rank === top.rank - 1 && top.rank >= 11
      );
      return {
        card: hasAdjacentSupport ? top : lowestCard(leadSuitCards),
        reason: hasAdjacentSupport
          ? 'Leading top of honor sequence'
          : 'Probing from long suit',
      };
    }

    // Only trumps left
    return {
      card: lowestCard(trumps),
      reason: 'Leading low trump',
    };
  }

  // 2. FOLLOWING OR DISCARDING IN AN ACTIVE TRICK
  const highPlay = getRungTrickHighPlay(
    state.currentTrick,
    state.ledSuit,
    trumpSuit
  );
  const partnerIsWinning = highPlay?.playerId === partnerId;
  const remainingOpps = opponentsLeftToAct(state, playerId);
  const isLastToAct = state.currentTrick.length === 3;
  const followingLedSuit = legal[0].suit === state.ledSuit;

  // Check if partner's winning card is reasonably safe
  const partnerWinIsSafe =
    partnerIsWinning &&
    highPlay !== null &&
    (isLastToAct ||
      isMasterCard(state, legal, highPlay.card) ||
      highPlay.card.suit === trumpSuit ||
      highPlay.card.rank >= (hardMode ? 13 : 12));

  if (followingLedSuit) {
    // If partner is winning safely, duck low so we don't overtake our own partner!
    if (partnerWinIsSafe) {
      return {
        card: lowestCard(legal),
        reason: 'Supporting partner win with low card',
      };
    }

    // If an opponent already trumped a non-trump led suit, we cannot beat it while following suit -> duck low
    const alreadyTrumped =
      state.ledSuit !== trumpSuit && highPlay?.card.suit === trumpSuit;
    if (alreadyTrumped) {
      return {
        card: lowestCard(legal),
        reason: 'Trick already trumped — playing low',
      };
    }

    // Find legal cards that beat the current winning card
    const currentHighRank = highPlay ? highPlay.card.rank : 0;
    const winners = legal
      .filter((c) => c.rank > currentHighRank)
      .sort((a, b) => a.rank - b.rank);

    if (winners.length > 0) {
      if (isLastToAct) {
        // Last seat: win as cheaply as possible!
        return {
          card: winners[0],
          reason: 'Winning trick cheaply in 4th seat',
        };
      }
      // 2nd or 3rd seat: win with boss card or strong honor if opponents still behind
      const bossWinner = winners.find((c) => isMasterCard(state, legal, c));
      if (bossWinner) {
        return {
          card: bossWinner,
          reason: 'Taking control with master card',
        };
      }
      if (remainingOpps.length === 0 || doubleSarUrgent || !partnerIsWinning) {
        return {
          card: hardMode ? highestCard(winners) : winners[0],
          reason: 'Winning trick against opponents',
        };
      }
    }

    return {
      card: lowestCard(legal),
      reason: 'Cannot beat high card — ducking low',
    };
  }

  // 3. VOID IN LED SUIT (CAN TRUMP CUT OR SLOUGH)
  const trumpsInHand = legal
    .filter((c) => c.suit === trumpSuit)
    .sort((a, b) => a.rank - b.rank);

  if (partnerWinIsSafe) {
    return {
      card: chooseSloughCard(state, legal, trumpSuit, hardMode),
      reason: 'Partner holds trick — discarding loser',
    };
  }

  if (trumpsInHand.length > 0) {
    if (highPlay?.card.suit === trumpSuit) {
      // Must over-trump to beat existing trump
      const overTrumps = trumpsInHand.filter(
        (t) => t.rank > highPlay.card.rank
      );
      if (overTrumps.length > 0) {
        return {
          card: overTrumps[0],
          reason: 'Over-trumping opponent cut',
        };
      }
      // Cannot over-trump -> slough off-suit loser
      return {
        card: chooseSloughCard(state, legal, trumpSuit, hardMode),
        reason: 'Cannot over-trump — sloughing loser',
      };
    }

    // Fresh trump cut against opponent's led-suit high card
    const cutCard =
      doubleSarUrgent && !isLastToAct && trumpsInHand.length >= 2
        ? trumpsInHand[Math.min(1, trumpsInHand.length - 1)]
        : trumpsInHand[0];
    return {
      card: cutCard,
      reason: 'Cutting trick with Rung',
    };
  }

  // No trumps available — discard weakest card
  return {
    card: chooseSloughCard(state, legal, trumpSuit, hardMode),
    reason: 'Void with no trumps — discarding low',
  };
}

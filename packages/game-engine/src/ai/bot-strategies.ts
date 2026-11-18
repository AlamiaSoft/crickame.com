/**
 * GamePad AI Bot Strategies & Difficulty Adapters (P10-08)
 * Provides heuristic decision engines for Card and Puzzle games across Novice, Intermediate, and Expert tiers.
 */

import type {
  IBotAdapter,
  BotDecisionContext,
  BotDecision,
  CardGameEngineState,
  CardCommand,
  PuzzleEngineState,
  PuzzleCommand,
  PlayingCard
} from '@crickiq/shared';
import { getLegalCards } from '../categories/card/validator';

/**
 * Heuristic AI strategy for Trick-Taking and Shedding Card Games (e.g. Bhaabi, Rung).
 */
export class CardBotStrategy implements IBotAdapter<CardGameEngineState, CardCommand> {
  readonly gameId = 'cards-standard-bot';

  decideMove(context: BotDecisionContext<CardGameEngineState>): BotDecision<CardCommand> {
    const { state, seatIndex, difficulty } = context;
    const hand = state.hands[seatIndex] ?? [];

    if (hand.length === 0) {
      throw new Error(`Bot at seat ${seatIndex} has no cards in hand.`);
    }

    const currentTrick = state.currentTrick;
    const leadSuit = currentTrick.leadSuit ?? (currentTrick.cards.length > 0 ? currentTrick.cards[0]?.card.suit : undefined);
    const legalCards = getLegalCards(hand, leadSuit);

    if (legalCards.length === 0) {
      throw new Error(`No legal cards found for bot at seat ${seatIndex}.`);
    }

    // 1. Novice Strategy: Random or first legal card
    if (difficulty === 'novice') {
      const randomCard = legalCards[Math.floor(Math.random() * legalCards.length)]!;
      return {
        command: { type: 'PLAY_CARD', cardId: randomCard.id },
        thinkingTimeMs: 400,
        rationale: 'Novice random legal card selection.'
      };
    }

    // 2. Intermediate & Expert Strategy: Heuristic card play
    let chosenCard: PlayingCard;
    let rationale = '';

    const isLeading = currentTrick.cards.length === 0;

    if (isLeading) {
      // When leading, play lowest value card to preserve high cards
      const sorted = [...legalCards].sort((a, b) => a.value - b.value);
      chosenCard = sorted[0]!;
      rationale = `Leading with lowest value card: ${chosenCard.id}`;
    } else {
      const isVoid = leadSuit && !hand.some((c) => c.suit === leadSuit);

      if (isVoid) {
        // Void in lead suit:
        // In shedding games like Bhaabi, discard the highest card in hand (shed liability!)
        const sortedDesc = [...legalCards].sort((a, b) => b.value - a.value);
        chosenCard = sortedDesc[0]!;
        rationale = `Void in lead suit; shedding highest rank liability: ${chosenCard.id}`;
      } else {
        // Following suit:
        // Find current winning card in trick
        const currentHighest = currentTrick.cards
          .filter((pc) => pc.card.suit === leadSuit)
          .reduce((highest, curr) => (curr.card.value > highest ? curr.card.value : highest), 0);

        // Can we win?
        const winningCandidates = legalCards.filter((c) => c.value > currentHighest).sort((a, b) => a.value - b.value);

        if (winningCandidates.length > 0 && difficulty === 'expert') {
          // Play lowest winning card
          chosenCard = winningCandidates[0]!;
          rationale = `Playing lowest winning card: ${chosenCard.id}`;
        } else {
          // Cannot win or intermediate: play lowest card to minimize loss
          const sorted = [...legalCards].sort((a, b) => a.value - b.value);
          chosenCard = sorted[0]!;
          rationale = `Saving high cards; playing lowest in suit: ${chosenCard.id}`;
        }
      }
    }

    return {
      command: { type: 'PLAY_CARD', cardId: chosenCard.id },
      thinkingTimeMs: difficulty === 'expert' ? 900 : 650,
      rationale
    };
  }
}

/**
 * Heuristic AI strategy for Puzzle Games (e.g. Merge Rush).
 */
export class PuzzleBotStrategy implements IBotAdapter<PuzzleEngineState, PuzzleCommand> {
  readonly gameId = 'puzzle-standard-bot';

  decideMove(context: BotDecisionContext<PuzzleEngineState>): BotDecision<PuzzleCommand> {
    const { difficulty } = context;
    const directions = ['left', 'down', 'right', 'up'];
    const chosenDir = directions[Math.floor(Math.random() * directions.length)];

    return {
      command: { type: 'MAKE_MOVE', move: { direction: chosenDir } },
      thinkingTimeMs: difficulty === 'expert' ? 500 : 300,
      rationale: `Simulated puzzle move in direction: ${chosenDir}`
    };
  }
}

/**
 * Specialized Bhaabi Dhola AI Bot Strategy with Tiered Difficulty Levels (P11-06).
 */
export class BhaabiBotStrategy implements IBotAdapter<any, { type: 'PLAY_CARD'; cardId: string }> {
  readonly gameId = 'bhaabi-dhola-bot';

  decideMove(context: BotDecisionContext<any>): BotDecision<{ type: 'PLAY_CARD'; cardId: string }> {
    const { state, seatIndex, difficulty } = context;
    const hand: PlayingCard[] = state.hands[seatIndex] ?? [];

    if (hand.length === 0) {
      throw new Error(`Bhaabi bot at seat ${seatIndex} has no cards.`);
    }

    // 1. Opening trick requirement: if opening trick and empty, must play S-A
    if (state.openingTrickPending && state.currentTrick.cards.length === 0) {
      const aceOfSpades = hand.find((c) => c.id === 'S-A');
      if (aceOfSpades) {
        return {
          command: { type: 'PLAY_CARD', cardId: 'S-A' },
          thinkingTimeMs: 400,
          rationale: 'Mandatory opening trick lead with Ace of Spades (♠A).'
        };
      }
    }

    const currentTrick = state.currentTrick;
    const leadSuit = currentTrick.leadSuit ?? (currentTrick.cards.length > 0 ? currentTrick.cards[0]?.card.suit : undefined);
    const legalCards = getLegalCards(hand, leadSuit);

    if (legalCards.length === 0) {
      throw new Error(`No legal cards for Bhaabi bot at seat ${seatIndex}.`);
    }

    // Tier 1: Novice
    if (difficulty === 'novice') {
      const randomCard = legalCards[Math.floor(Math.random() * legalCards.length)]!;
      return {
        command: { type: 'PLAY_CARD', cardId: randomCard.id },
        thinkingTimeMs: 450,
        rationale: 'Novice Bhaabi bot random legal play.'
      };
    }

    // Tier 2 & 3: Intermediate & Expert
    const isLeading = currentTrick.cards.length === 0;

    if (isLeading) {
      // In Bhaabi, leading low is safe, and voiding short suits is optimal
      if (difficulty === 'expert') {
        // Group by suit to find shortest suit in hand (to void suit quickly for Thoka opportunities)
        const suitsCount: Record<string, number> = {};
        hand.forEach((c) => {
          suitsCount[c.suit] = (suitsCount[c.suit] ?? 0) + 1;
        });

        // Sort legal cards by suit count ascending, then value ascending
        const sorted = [...legalCards].sort((a, b) => {
          const countDiff = (suitsCount[a.suit] ?? 0) - (suitsCount[b.suit] ?? 0);
          return countDiff !== 0 ? countDiff : a.value - b.value;
        });

        const chosen = sorted[0]!;
        return {
          command: { type: 'PLAY_CARD', cardId: chosen.id },
          thinkingTimeMs: 800,
          rationale: `Expert lead: clearing short suit '${chosen.suit}' with lowest card ${chosen.id}.`
        };
      } else {
        // Intermediate: play absolute lowest card in hand
        const sorted = [...legalCards].sort((a, b) => a.value - b.value);
        const chosen = sorted[0]!;
        return {
          command: { type: 'PLAY_CARD', cardId: chosen.id },
          thinkingTimeMs: 600,
          rationale: `Intermediate lead: preserving high cards with lowest rank ${chosen.id}.`
        };
      }
    }

    // Following: check if void (Thoka opportunity!)
    const isVoid = leadSuit && !hand.some((c) => c.suit === leadSuit);

    if (isVoid) {
      // THOKA! Shed highest liability rank in hand
      const sortedDesc = [...legalCards].sort((a, b) => b.value - a.value);
      const chosen = sortedDesc[0]!;
      return {
        command: { type: 'PLAY_CARD', cardId: chosen.id },
        thinkingTimeMs: difficulty === 'expert' ? 700 : 500,
        rationale: `Thoka hit! Void in '${leadSuit}'; dumping highest liability ${chosen.id}.`
      };
    }

    // Following suit:
    // In shedding game, play lowest in suit to avoid winning trick and having to lead
    const sorted = [...legalCards].sort((a, b) => a.value - b.value);
    const chosen = sorted[0]!;
    return {
      command: { type: 'PLAY_CARD', cardId: chosen.id },
      thinkingTimeMs: difficulty === 'expert' ? 750 : 550,
      rationale: `Following suit '${leadSuit}' with lowest card ${chosen.id} to avoid winning trick.`
    };
  }
}

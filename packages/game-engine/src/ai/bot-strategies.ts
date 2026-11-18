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

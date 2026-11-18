/**
 * GamePad Card Category Engine Implementation (P9-01 - P9-05)
 * Extends BaseCategoryEngine with authoritative trick-taking, deck distribution, and secrecy.
 */

import { BaseCategoryEngine } from '../category-engine-base';
import {
  createDeck,
  shuffleDeck,
  removeCardFromHand
} from './deck';
import {
  dealRoundRobin,
  getNextSeat,
  createEmptyTrick,
  evaluateTrickWinner,
  create2v2Teams,
  awardTrickToTeam
} from './flow';
import { validateCardPlay } from './validator';
import type {
  CardGameEngineState,
  CardCommand,
  CardEvent,
  CategoryEngineId,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  GameCategory,
  GameManifest,
  CardCategoryConfig
} from '@crickiq/shared';

export class CardCategoryEngine extends BaseCategoryEngine<
  CardGameEngineState,
  CardCommand,
  CardEvent
> {
  readonly id: CategoryEngineId = 'cards';
  readonly category: GameCategory = 'cards';
  readonly displayName = 'GamePad Card Category Engine';
  readonly version = '1.0.0';
  readonly supportedGdkVersion = '1.0.0';
  readonly capabilities: readonly string[] = [
    'deck_shuffling',
    'trick_taking',
    'hand_management',
    'partner_teams',
    'hidden_information',
    'secrecy_projection'
  ] as const;

  protected override onValidateManifest(
    manifest: GameManifest,
    errors: string[],
    _warnings: string[]
  ): void {
    if (manifest.minPlayers < 2) {
      errors.push('Card games require at least 2 players.');
    }
  }

  createInitialState(configInput?: unknown): CardGameEngineState {
    const config = (configInput ?? {}) as CardCategoryConfig & {
      playerCount?: number;
      seed?: string | number;
    };

    const playerCount = config.playerCount ?? 4;
    const playerSeats = Array.from({ length: playerCount }, (_, i) => i);

    const rawDeck = createDeck({
      deckType: config.deckType ?? 'standard_52',
      excludedRanks: config.excludedRanks
    });

    const shuffledDeck = shuffleDeck(rawDeck, config.seed);

    const { hands, remainingDeck } = dealRoundRobin(
      shuffledDeck,
      playerSeats,
      config.cardsPerPlayer
    );

    const teams = config.enableTeams && playerCount === 4 ? create2v2Teams() : undefined;

    return {
      deck: remainingDeck,
      hands,
      currentTrick: createEmptyTrick(1, 0),
      trickHistory: [],
      trumpSuit: undefined,
      leadSeatIndex: 0,
      activeSeatIndex: 0,
      teams,
      config
    };
  }

  validateCommand(
    state: CardGameEngineState,
    command: CardCommand,
    actorSeatIndex = 0
  ): CategoryCommandValidationResult {
    switch (command.type) {
      case 'PLAY_CARD': {
        const hand = state.hands[actorSeatIndex] ?? [];
        const cardToPlay = hand.find((c) => c.id === command.cardId);

        if (!cardToPlay) {
          return {
            valid: false,
            error: `Card '${command.cardId}' not in player's hand.`,
            code: 'ERR_CARD_NOT_FOUND'
          };
        }

        return validateCardPlay({
          actorSeatIndex,
          activeSeatIndex: state.activeSeatIndex,
          hand,
          cardToPlay,
          currentTrick: state.currentTrick,
          trumpSuit: state.trumpSuit,
          allowThoka: state.config?.allowThoka
        });
      }

      case 'DECLARE_TRUMP': {
        if (state.trumpSuit !== undefined) {
          return {
            valid: false,
            error: 'Trump suit has already been declared.',
            code: 'ERR_TRUMP_ALREADY_SET'
          };
        }
        if (actorSeatIndex !== state.leadSeatIndex) {
          return {
            valid: false,
            error: 'Only the lead player/caller may declare trump.',
            code: 'ERR_NOT_TRUMP_CALLER'
          };
        }
        return { valid: true };
      }

      case 'PASS_TURN': {
        return {
          valid: false,
          error: 'Passing turn is not allowed in trick-taking card games.',
          code: 'ERR_CANNOT_PASS'
        };
      }

      default:
        return {
          valid: false,
          error: `Unknown command type: ${(command as { type: string }).type}`,
          code: 'ERR_UNKNOWN_COMMAND'
        };
    }
  }

  reduce(
    state: CardGameEngineState,
    command: CardCommand,
    actorSeatIndex = 0
  ): CategoryReduceResult<CardGameEngineState, CardEvent> {
    const events: CardEvent[] = [];

    switch (command.type) {
      case 'DECLARE_TRUMP': {
        const nextState: CardGameEngineState = {
          ...state,
          trumpSuit: command.suit
        };
        events.push({
          type: 'TRUMP_DECLARED',
          seatIndex: actorSeatIndex,
          suit: command.suit
        });
        return { nextState, events };
      }

      case 'PLAY_CARD': {
        const hand = state.hands[actorSeatIndex] ?? [];
        const removalResult = removeCardFromHand(hand, command.cardId);

        if (!removalResult) {
          return { nextState: state, events };
        }

        const { newHand, removedCard } = removalResult;
        const newHands = {
          ...state.hands,
          [actorSeatIndex]: newHand
        };

        const playedCard = {
          seatIndex: actorSeatIndex,
          card: removedCard,
          playedAt: Date.now()
        };

        const updatedCards = [...state.currentTrick.cards, playedCard];
        const leadSuit = state.currentTrick.leadSuit ?? removedCard.suit;

        events.push({
          type: 'CARD_PLAYED',
          seatIndex: actorSeatIndex,
          card: removedCard
        });

        if (newHand.length === 0) {
          events.push({
            type: 'PLAYER_CLEARED',
            seatIndex: actorSeatIndex
          });
        }

        const totalPlayers = Object.keys(state.hands).length;
        const isTrickComplete = updatedCards.length >= totalPlayers;

        if (isTrickComplete) {
          const completedTrick = {
            ...state.currentTrick,
            leadSuit,
            cards: updatedCards,
            isCompleted: true
          };

          const resolution = evaluateTrickWinner(completedTrick, state.trumpSuit);
          const winnerSeat = resolution?.winnerSeatIndex ?? actorSeatIndex;
          completedTrick.winnerSeatIndex = winnerSeat;

          events.push({
            type: 'TRICK_COMPLETED',
            winnerSeatIndex: winnerSeat,
            trick: completedTrick
          });

          const newTeams = state.teams ? awardTrickToTeam(state.teams, winnerSeat) : undefined;

          // Start fresh trick with the winner as new lead
          const nextTrick = createEmptyTrick(state.currentTrick.trickNumber + 1, winnerSeat);

          const nextState: CardGameEngineState = {
            ...state,
            hands: newHands,
            currentTrick: nextTrick,
            trickHistory: [...state.trickHistory, completedTrick],
            leadSeatIndex: winnerSeat,
            activeSeatIndex: winnerSeat,
            teams: newTeams
          };

          return { nextState, events };
        }

        // Trick continues: advance to next seat
        const nextSeat = getNextSeat({
          currentSeat: actorSeatIndex,
          totalSeats: totalPlayers,
          direction: state.config?.turnDirection ?? 'clockwise'
        });

        const nextTrick = {
          ...state.currentTrick,
          leadSuit,
          cards: updatedCards
        };

        const nextState: CardGameEngineState = {
          ...state,
          hands: newHands,
          currentTrick: nextTrick,
          activeSeatIndex: nextSeat
        };

        return { nextState, events };
      }

      default:
        return { nextState: state, events };
    }
  }
}

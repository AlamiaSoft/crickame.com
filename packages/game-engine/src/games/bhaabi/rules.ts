/**
 * GamePad Bhaabi Dhola Authoritative State Machine & Turn Reducer (P11-03)
 */

import type { PlayingCard, PlayedCard, CardTrick } from '@crickiq/shared';
import { createDeck, shuffleDeck, removeCardFromHand, sortHand } from '../../categories/card/deck';
import { dealRoundRobin, createEmptyTrick } from '../../categories/card/flow';
import type { BhaabiConfig, BhaabiState, BhaabiCommand, BhaabiEvent } from './types';
import { validateBhaabiConfig, validateBhaabiCommand } from './validation';

/**
 * Returns the next active player seat in clockwise order, skipping cleared players.
 */
export function getNextActiveSeat(
  currentSeat: number,
  playerCount: number,
  clearedSeats: Set<number>,
  hands?: Record<number, PlayingCard[]>
): number {
  for (let i = 1; i <= playerCount; i++) {
    const candidate = (currentSeat + i) % playerCount;
    const isCleared = clearedSeats.has(candidate);
    const hasNoCards = hands ? (hands[candidate]?.length ?? 0) === 0 : false;
    if (!isCleared && !hasNoCards) {
      return candidate;
    }
  }
  return currentSeat;
}

/**
 * Initializes a new authoritative Bhaabi Dhola match (P11-03).
 */
export function createInitialBhaabiState(config: BhaabiConfig): BhaabiState {
  const val = validateBhaabiConfig(config);
  if (!val.valid) {
    throw new Error(val.error);
  }

  const { playerCount, seed } = config;
  const playerSeats = Array.from({ length: playerCount }, (_, i) => i);

  const rawDeck = createDeck({ deckType: 'standard_52' });
  const shuffledDeck = shuffleDeck(rawDeck, seed);

  // Deal all 52 cards round-robin
  const { hands } = dealRoundRobin(shuffledDeck, playerSeats);

  // Sort each player's hand and locate the Ace of Spades (♠A)
  let openingLeadSeat = 0;
  const sortedHands: Record<number, PlayingCard[]> = {};

  for (const seat of playerSeats) {
    const hand = hands[seat] ?? [];
    sortedHands[seat] = sortHand(hand);

    if (hand.some((c) => c.id === 'S-A')) {
      openingLeadSeat = seat;
    }
  }

  return {
    hands: sortedHands,
    currentTrick: createEmptyTrick(1, openingLeadSeat),
    trickHistory: [],
    leadSeatIndex: openingLeadSeat,
    activeSeatIndex: openingLeadSeat,
    clearedPlayers: [],
    bhaabiSeatIndex: undefined,
    openingTrickPending: true,
    lastThoka: undefined,
    turnCount: 0,
    isGameOver: false
  };
}

/**
 * Authoritatively executes a command and transitions Bhaabi match state (P11-03).
 */
export function applyBhaabiCommand(
  state: BhaabiState,
  command: BhaabiCommand,
  config: BhaabiConfig,
  actorSeatIndex: number
): { nextState: BhaabiState; events: BhaabiEvent[] } {
  const val = validateBhaabiCommand(state, command, actorSeatIndex);
  if (!val.valid) {
    const err = new Error(val.error);
    (err as any).code = val.code;
    throw err;
  }

  if (command.type === 'RESET_GAME') {
    return {
      nextState: createInitialBhaabiState(config),
      events: []
    };
  }

  const events: BhaabiEvent[] = [];
  const currentHand = state.hands[actorSeatIndex] ?? [];
  const removal = removeCardFromHand(currentHand, command.cardId);

  if (!removal) {
    return { nextState: state, events };
  }

  const { newHand, removedCard } = removal;
  const newHands = {
    ...state.hands,
    [actorSeatIndex]: newHand
  };

  const playedCard: PlayedCard = {
    seatIndex: actorSeatIndex,
    card: removedCard,
    playedAt: Date.now()
  };

  events.push({
    type: 'CARD_PLAYED',
    seatIndex: actorSeatIndex,
    card: removedCard
  });

  const clearedSet = new Set<number>(state.clearedPlayers);
  for (let s = 0; s < config.playerCount; s++) {
    if ((state.hands[s]?.length ?? 0) === 0) {
      clearedSet.add(s);
    }
  }

  const updatedTrickCards = [...state.currentTrick.cards, playedCard];
  const leadSuit = state.currentTrick.leadSuit ?? removedCard.suit;

  // ==========================================
  // CASE 1: OPENING TRICK (♠A Invariant)
  // ==========================================
  if (state.openingTrickPending) {
    const participatingSeats = new Set<number>();
    state.currentTrick.cards.forEach((pc) => participatingSeats.add(pc.seatIndex));
    participatingSeats.add(actorSeatIndex);
    for (let s = 0; s < config.playerCount; s++) {
      if ((newHands[s]?.length ?? 0) > 0) participatingSeats.add(s);
    }

    const isOpeningTrickComplete = updatedTrickCards.length >= participatingSeats.size;

    if (isOpeningTrickComplete) {
      // Find highest spade to determine second trick lead
      const spades = updatedTrickCards.filter((pc) => pc.card.suit === 'spades');
      const winningPlayedCard = spades.reduce((highest, curr) =>
        curr.card.value > highest.card.value ? curr : highest,
        spades[0]!
      );

      const winnerSeat = winningPlayedCard.seatIndex;
      const completedTrick: CardTrick = {
        ...state.currentTrick,
        leadSuit: 'spades',
        cards: updatedTrickCards,
        winnerSeatIndex: winnerSeat,
        isCompleted: true
      };

      events.push({
        type: 'TRICK_COMPLETED',
        winnerSeatIndex: winnerSeat,
        trick: completedTrick
      });

      // Check for any player who emptied their hand on opening trick
      for (let seat = 0; seat < config.playerCount; seat++) {
        if ((newHands[seat]?.length ?? 0) === 0 && !clearedSet.has(seat)) {
          clearedSet.add(seat);
          events.push({
            type: 'PLAYER_GOT_AWAY',
            seatIndex: seat,
            standing: clearedSet.size
          });
        }
      }

      const nextLead = (clearedSet.has(winnerSeat) || (newHands[winnerSeat]?.length ?? 0) === 0)
        ? getNextActiveSeat(winnerSeat, config.playerCount, clearedSet, newHands)
        : winnerSeat;

      return {
        nextState: {
          ...state,
          hands: newHands,
          currentTrick: createEmptyTrick(2, nextLead),
          trickHistory: [...state.trickHistory, completedTrick],
          leadSeatIndex: nextLead,
          activeSeatIndex: nextLead,
          clearedPlayers: Array.from(clearedSet),
          openingTrickPending: false,
          turnCount: state.turnCount + 1
        },
        events
      };
    }

    // Opening trick continues
    const nextSeat = getNextActiveSeat(actorSeatIndex, config.playerCount, clearedSet, newHands);
    return {
      nextState: {
        ...state,
        hands: newHands,
        currentTrick: {
          ...state.currentTrick,
          leadSuit: 'spades',
          cards: updatedTrickCards
        },
        activeSeatIndex: nextSeat,
        turnCount: state.turnCount + 1
      },
      events
    };
  }

  // ==========================================
  // CASE 2: NORMAL ROUNDS (Thoka & Trick Flow)
  // ==========================================
  const isOffSuit = removedCard.suit !== leadSuit && state.currentTrick.cards.length > 0;

  // Subcase 2A: THOKA / DHOLA TRIGGERED!
  if (isOffSuit) {
    // Highest lead-suit card played so far must pick up all cards
    const leadSuitCards = state.currentTrick.cards.filter((pc) => pc.card.suit === leadSuit);
    const penaltyCard = leadSuitCards.reduce((highest, curr) =>
      curr.card.value > highest.card.value ? curr : highest,
      leadSuitCards[0]!
    );

    const penaltySeat = penaltyCard.seatIndex;
    const cardsToPickup = updatedTrickCards.map((pc) => pc.card);

    // Add all cards in trick to penalty recipient
    newHands[penaltySeat] = sortHand([...(newHands[penaltySeat] ?? []), ...cardsToPickup]);

    events.push({
      type: 'THOKA_TRIGGERED',
      penaltySeatIndex: penaltySeat,
      thokaSeatIndex: actorSeatIndex,
      cardsCount: cardsToPickup.length
    });

    // Check if any players have cleared their hand (penaltySeat picked up cards so cannot be cleared)
    for (let s = 0; s < config.playerCount; s++) {
      if (s !== penaltySeat && (newHands[s]?.length ?? 0) === 0 && !clearedSet.has(s)) {
        clearedSet.add(s);
        events.push({
          type: 'PLAYER_GOT_AWAY',
          seatIndex: s,
          standing: clearedSet.size
        });
      }
    }

    // Check game over (only 1 player remains holding cards)
    const remainingHolders = Object.entries(newHands).filter(([_, h]) => (h?.length ?? 0) > 0);
    const isGameOver = remainingHolders.length <= 1;
    let bhaabiSeatIndex: number | undefined;

    if (isGameOver && remainingHolders.length === 1) {
      bhaabiSeatIndex = Number(remainingHolders[0]![0]);
      events.push({
        type: 'BHAABI_DECLARED',
        bhaabiSeatIndex
      });
    }

    // The player who gets hit by the thulla/thoka (penalty recipient) plays the first card of the next trick
    const nextLead = (clearedSet.has(penaltySeat) || (newHands[penaltySeat]?.length ?? 0) === 0)
      ? getNextActiveSeat(penaltySeat, config.playerCount, clearedSet, newHands)
      : penaltySeat;

    const completedTrick: CardTrick = {
      ...state.currentTrick,
      leadSuit,
      cards: updatedTrickCards,
      winnerSeatIndex: penaltySeat,
      isCompleted: true
    };

    return {
      nextState: {
        ...state,
        hands: newHands,
        currentTrick: createEmptyTrick(state.currentTrick.trickNumber + 1, nextLead),
        trickHistory: [...state.trickHistory, completedTrick],
        leadSeatIndex: nextLead,
        activeSeatIndex: nextLead,
        clearedPlayers: Array.from(clearedSet),
        bhaabiSeatIndex,
        isGameOver,
        lastThoka: {
          penaltySeatIndex: penaltySeat,
          thokaSeatIndex: actorSeatIndex,
          cardsCount: cardsToPickup.length,
          timestamp: Date.now()
        },
        turnCount: state.turnCount + 1
      },
      events
    };
  }

  // Subcase 2B: CLEAN TRICK (Following Suit)
  const participatingSeats = new Set<number>();
  state.currentTrick.cards.forEach((pc) => participatingSeats.add(pc.seatIndex));
  participatingSeats.add(actorSeatIndex);
  for (let s = 0; s < config.playerCount; s++) {
    if ((newHands[s]?.length ?? 0) > 0) participatingSeats.add(s);
  }

  const isTrickComplete = updatedTrickCards.length >= participatingSeats.size;

  if (isTrickComplete) {
    // Highest lead-suit card wins the trick cleanly
    const leadSuitCards = updatedTrickCards.filter((pc) => pc.card.suit === leadSuit);
    const winningPlayedCard = leadSuitCards.reduce((highest, curr) =>
      curr.card.value > highest.card.value ? curr : highest,
      leadSuitCards[0]!
    );

    const winnerSeat = winningPlayedCard.seatIndex;
    const completedTrick: CardTrick = {
      ...state.currentTrick,
      leadSuit,
      cards: updatedTrickCards,
      winnerSeatIndex: winnerSeat,
      isCompleted: true
    };

    events.push({
      type: 'TRICK_COMPLETED',
      winnerSeatIndex: winnerSeat,
      trick: completedTrick
    });

    // Check if any players have cleared their hand!
    for (let s = 0; s < config.playerCount; s++) {
      if ((newHands[s]?.length ?? 0) === 0 && !clearedSet.has(s)) {
        clearedSet.add(s);
        events.push({
          type: 'PLAYER_GOT_AWAY',
          seatIndex: s,
          standing: clearedSet.size
        });
      }
    }

    const remainingHolders = Object.entries(newHands).filter(([_, h]) => (h?.length ?? 0) > 0);
    const isGameOver = remainingHolders.length <= 1;
    let bhaabiSeatIndex: number | undefined;

    if (isGameOver && remainingHolders.length === 1) {
      bhaabiSeatIndex = Number(remainingHolders[0]![0]);
      events.push({
        type: 'BHAABI_DECLARED',
        bhaabiSeatIndex
      });
    }

    const nextLead = (clearedSet.has(winnerSeat) || (newHands[winnerSeat]?.length ?? 0) === 0)
      ? getNextActiveSeat(winnerSeat, config.playerCount, clearedSet, newHands)
      : winnerSeat;

    return {
      nextState: {
        ...state,
        hands: newHands,
        currentTrick: createEmptyTrick(state.currentTrick.trickNumber + 1, nextLead),
        trickHistory: [...state.trickHistory, completedTrick],
        leadSeatIndex: nextLead,
        activeSeatIndex: nextLead,
        clearedPlayers: Array.from(clearedSet),
        bhaabiSeatIndex,
        isGameOver,
        turnCount: state.turnCount + 1
      },
      events
    };
  }

  // Trick continues to next active clockwise seat
  const nextSeat = getNextActiveSeat(actorSeatIndex, config.playerCount, clearedSet, newHands);
  return {
    nextState: {
      ...state,
      hands: newHands,
      currentTrick: {
        ...state.currentTrick,
        leadSuit,
        cards: updatedTrickCards
      },
      activeSeatIndex: nextSeat,
      turnCount: state.turnCount + 1
    },
    events
  };
}

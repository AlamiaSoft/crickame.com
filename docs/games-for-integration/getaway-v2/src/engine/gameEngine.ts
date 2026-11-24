import {
  BOT_SEAT0_NAME,
  PLAYER_NAMES,
  shuffleDeck,
  sortHand,
} from './deck.ts';
import { DIFFICULTY_EXPERTISE } from './types.ts';
import type {
  BotTier,
  Card,
  ExpertisePreset,
  GameConfig,
  GameDifficulty,
  GameState,
  LastTrickSummary,
  PlayerState,
  Suit,
  TrickPlay,
} from './types.ts';

export function tierForDifficulty(difficulty: GameDifficulty): BotTier {
  switch (difficulty) {
    case 'easy':
      return 'casual';
    case 'medium':
      return 'tactical';
    case 'hard':
      return 'grandmaster';
  }
}

export function buildSeatTiers(
  playerCount: number,
  preset: ExpertisePreset
): BotTier[] {
  const tiers: BotTier[] = [];
  for (let i = 0; i < playerCount; i++) {
    if (preset === 'mixed') {
      // Seat 0 & Seat 1 Grandmaster, middle seats mix Tactical & Casual for clear benchmark contrast
      if (i === 0) {
        tiers.push('grandmaster');
      } else if (i === 1 && playerCount >= 4) {
        tiers.push('grandmaster');
      } else if (i === 2 && playerCount >= 3) {
        tiers.push('tactical');
      } else {
        tiers.push('casual');
      }
    } else {
      tiers.push(preset);
    }
  }
  return tiers;
}

export function getActiveParticipantsClockwise(
  players: PlayerState[],
  leaderId: number
): number[] {
  const n = players.length;
  const order: number[] = [];
  for (let offset = 0; offset < n; offset++) {
    const id = (leaderId + offset) % n;
    if (!players[id].escaped && players[id].hand.length > 0) {
      order.push(id);
    }
  }
  return order;
}

export function getNextActivePlayerClockwise(
  players: PlayerState[],
  fromId: number
): number {
  const n = players.length;
  for (let offset = 1; offset <= n; offset++) {
    const id = (fromId + offset) % n;
    if (!players[id].escaped && players[id].hand.length > 0) {
      return id;
    }
  }
  return fromId;
}

export function createGameState(
  config: GameConfig,
  rng: () => number = Math.random
): GameState {
  const n = Math.max(2, Math.min(8, config.playerCount));
  const deck = shuffleDeck(rng);

  const hands: Card[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < deck.length; i++) {
    hands[i % n].push(deck[i]);
  }

  const difficultyPct = config.useDifficultyMode
    ? DIFFICULTY_EXPERTISE[config.difficulty]
    : null;
  const difficultyTier = tierForDifficulty(config.difficulty);

  let aceOfSpadesOwner = 0;
  const players: PlayerState[] = hands.map((rawHand, id) => {
    const hand = sortHand(rawHand);
    if (hand.some((c) => c.id === 'AS')) {
      aceOfSpadesOwner = id;
    }
    const isHuman = id === 0 && config.seat0Mode === 'human';
    const tier = config.useDifficultyMode
      ? difficultyTier
      : config.seatTiers[id] ?? 'tactical';
    return {
      id,
      name: id === 0 ? (isHuman ? PLAYER_NAMES[0] : BOT_SEAT0_NAME) : PLAYER_NAMES[id] ?? `Seat ${id + 1}`,
      isHuman,
      tier,
      expertisePct: isHuman ? null : difficultyPct,
      hand,
      escaped: false,
      escapeOrder: null,
      escapeTurn: null,
      thullasDelivered: 0,
      thullasPickedUp: 0,
    };
  });

  const activeParticipants = getActiveParticipantsClockwise(
    players,
    aceOfSpadesOwner
  );

  return {
    players,
    burnedPile: [],
    currentTrick: [],
    ledSuit: null,
    trickLeaderId: aceOfSpadesOwner,
    currentTurnId: aceOfSpadesOwner,
    trickNumber: 1,
    turnNumber: 0,
    rules: { ...config.rules },
    escapeCount: 0,
    isGameOver: false,
    bhabhiId: null,
    lastTrick: null,
    totalThullas: 0,
    activeParticipantsAtTrickStart: activeParticipants,
  };
}

export function getLegalMoves(state: GameState, playerId: number): Card[] {
  if (state.isGameOver || state.currentTurnId !== playerId) return [];
  const player = state.players[playerId];
  if (!player || player.escaped || player.hand.length === 0) return [];

  // Trick 1 opening lead MUST be Ace of Spades
  if (state.trickNumber === 1 && state.currentTrick.length === 0) {
    const aceSpades = player.hand.find((c) => c.id === 'AS');
    if (aceSpades) return [aceSpades];
  }

  // Leading a trick: any card in hand is legal
  if (state.currentTrick.length === 0 || state.ledSuit === null) {
    return player.hand;
  }

  // Following suit if possible; otherwise any card (Thulla)
  const matchingSuit = player.hand.filter((c) => c.suit === state.ledSuit);
  return matchingSuit.length > 0 ? matchingSuit : player.hand;
}

export function getCurrentTrickHighPlay(
  trick: TrickPlay[],
  ledSuit: Suit | null
): TrickPlay | null {
  if (!ledSuit || trick.length === 0) return null;
  let high: TrickPlay | null = null;
  for (const play of trick) {
    if (play.card.suit === ledSuit) {
      if (!high || play.card.rank > high.card.rank) {
        high = play;
      }
    }
  }
  return high;
}

export function applyMove(state: GameState, cardId: string): GameState {
  if (state.isGameOver) return state;

  const actorId = state.currentTurnId;
  const actor = state.players[actorId];
  const legal = getLegalMoves(state, actorId);
  const chosenCard = legal.find((c) => c.id === cardId);

  if (!chosenCard) {
    throw new Error(
      `Illegal move: seat ${actorId} (${actor.name}) attempted to play ${cardId}`
    );
  }

  // Clone mutable player arrays shallowly
  const players: PlayerState[] = state.players.map((p) =>
    p.id === actorId
      ? {
          ...p,
          hand: p.hand.filter((c) => c.id !== chosenCard.id),
        }
      : { ...p, hand: [...p.hand] }
  );

  const ledSuit: Suit =
    state.currentTrick.length === 0 ? chosenCard.suit : state.ledSuit!;
  const isThulla =
    state.currentTrick.length > 0 && chosenCard.suit !== ledSuit;

  const play: TrickPlay = {
    playerId: actorId,
    card: chosenCard,
    isThulla,
  };

  const currentTrick: TrickPlay[] = [...state.currentTrick, play];
  const nextTurnNumber = state.turnNumber + 1;
  let escapeCount = state.escapeCount;
  let totalThullas = state.totalThullas;
  let burnedPile = state.burnedPile;

  // Case 1: THULLA (off-suit interrupt)
  if (isThulla) {
    totalThullas += 1;
    players[actorId].thullasDelivered += 1;

    const highPlay = getCurrentTrickHighPlay(currentTrick, ledSuit)!;
    const victimId = highPlay.playerId;

    // Victim picks up all cards in the active trick
    const pickedUpCards = currentTrick.map((tp) => tp.card);
    players[victimId].hand = sortHand([
      ...players[victimId].hand,
      ...pickedUpCards,
    ]);
    players[victimId].thullasPickedUp += 1;

    // Any player (other than victim) whose hand is now empty escapes immediately
    const newlyEscapedIds: number[] = [];
    for (const pid of state.activeParticipantsAtTrickStart) {
      if (pid === victimId) continue;
      if (!players[pid].escaped && players[pid].hand.length === 0) {
        escapeCount += 1;
        players[pid].escaped = true;
        players[pid].escapeOrder = escapeCount;
        players[pid].escapeTurn = nextTurnNumber;
        newlyEscapedIds.push(pid);
      }
    }

    const remainingActive = players.filter((p) => !p.escaped);
    const isGameOver = remainingActive.length <= 1;
    const bhabhiId = isGameOver ? (remainingActive[0]?.id ?? victimId) : null;

    // Under both Mode A (Victim Leads) and Mode B (Highest Card Leads),
    // the highest-led-suit card player IS the victim who leads next.
    const nextLeaderId = victimId;

    const lastTrick: LastTrickSummary = {
      trickNumber: state.trickNumber,
      type: 'thulla',
      plays: currentTrick,
      ledSuit,
      winnerOrVictimId: victimId,
      thullaById: actorId,
      nextLeaderId,
      newlyEscapedIds,
    };

    const nextParticipants = isGameOver
      ? []
      : getActiveParticipantsClockwise(players, nextLeaderId);

    return {
      ...state,
      players,
      burnedPile,
      currentTrick: [],
      ledSuit: null,
      trickLeaderId: nextLeaderId,
      currentTurnId: nextLeaderId,
      trickNumber: state.trickNumber + 1,
      turnNumber: nextTurnNumber,
      escapeCount,
      isGameOver,
      bhabhiId,
      lastTrick,
      totalThullas,
      activeParticipantsAtTrickStart: nextParticipants,
    };
  }

  // Case 2: Clean Trick Complete
  if (currentTrick.length >= state.activeParticipantsAtTrickStart.length) {
    const highPlay = getCurrentTrickHighPlay(currentTrick, ledSuit)!;
    const winnerId = highPlay.playerId;
    const newlyEscapedIds: number[] = [];
    let mustLeadDrawnCard: Card | undefined;

    // Non-winners who emptied their hand escape first in play order
    for (const tp of currentTrick) {
      const pid = tp.playerId;
      if (pid === winnerId) continue;
      if (!players[pid].escaped && players[pid].hand.length === 0) {
        escapeCount += 1;
        players[pid].escaped = true;
        players[pid].escapeOrder = escapeCount;
        players[pid].escapeTurn = nextTurnNumber;
        newlyEscapedIds.push(pid);
      }
    }

    const otherActivePlayers = players.filter(
      (p) => !p.escaped && p.id !== winnerId
    );
    const winnerEmptied = players[winnerId].hand.length === 0;

    let nextLeaderId = winnerId;
    let isGameOver = false;
    let bhabhiId: number | null = null;

    if (otherActivePlayers.length === 0) {
      // Everyone else already escaped; winner is the last remaining player (Bhabhi)
      burnedPile = [...burnedPile, ...currentTrick.map((tp) => tp.card)];
      isGameOver = true;
      bhabhiId = winnerId;
    } else if (winnerEmptied) {
      if (state.rules.lastCardEscapeRule === 'immediate') {
        escapeCount += 1;
        players[winnerId].escaped = true;
        players[winnerId].escapeOrder = escapeCount;
        players[winnerId].escapeTurn = nextTurnNumber;
        newlyEscapedIds.push(winnerId);

        burnedPile = [...burnedPile, ...currentTrick.map((tp) => tp.card)];

        const remainingActive = players.filter((p) => !p.escaped);
        if (remainingActive.length <= 1) {
          isGameOver = true;
          bhabhiId = remainingActive[0]?.id ?? null;
        } else {
          nextLeaderId = getNextActivePlayerClockwise(players, winnerId);
        }
      } else {
        // Must Lead rule: winner cannot escape on a won trick and draws lowest card from the trick to lead next
        const sortedTrickCards = currentTrick
          .map((tp) => tp.card)
          .sort((a, b) => a.rank - b.rank);
        mustLeadDrawnCard = sortedTrickCards[0];
        players[winnerId].hand = sortHand([
          ...players[winnerId].hand,
          mustLeadDrawnCard,
        ]);
        burnedPile = [...burnedPile, ...sortedTrickCards.slice(1)];
        nextLeaderId = winnerId;
      }
    } else {
      burnedPile = [...burnedPile, ...currentTrick.map((tp) => tp.card)];
      nextLeaderId = winnerId;
    }

    const lastTrick: LastTrickSummary = {
      trickNumber: state.trickNumber,
      type: 'clean',
      plays: currentTrick,
      ledSuit,
      winnerOrVictimId: winnerId,
      nextLeaderId,
      mustLeadDrawnCard,
      newlyEscapedIds,
    };

    const nextParticipants = isGameOver
      ? []
      : getActiveParticipantsClockwise(players, nextLeaderId);

    return {
      ...state,
      players,
      burnedPile,
      currentTrick: [],
      ledSuit: null,
      trickLeaderId: nextLeaderId,
      currentTurnId: nextLeaderId,
      trickNumber: state.trickNumber + 1,
      turnNumber: nextTurnNumber,
      escapeCount,
      isGameOver,
      bhabhiId,
      lastTrick,
      totalThullas,
      activeParticipantsAtTrickStart: nextParticipants,
    };
  }

  // Case 3: Trick continues to next participant
  const nextTurnId = state.activeParticipantsAtTrickStart[currentTrick.length];

  return {
    ...state,
    players,
    burnedPile,
    currentTrick,
    ledSuit,
    turnNumber: nextTurnNumber,
    currentTurnId: nextTurnId,
    escapeCount,
    totalThullas,
  };
}

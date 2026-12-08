import { BOT_SEAT0_NAME, PLAYER_NAMES, shuffleDeck, sortHand } from './deck.ts';
import type {
  Card,
  GameDifficulty,
  RungTeam,
  RungVariant,
  Suit,
} from './types.ts';

export type RungPhase = 'CALLING_RUNG' | 'PLAYING_TRICK' | 'GAME_OVER';

export interface RungTrickPlay {
  playerId: number;
  card: Card;
  isTrumpCut: boolean;
}

export interface RungLastTrickSummary {
  trickNumber: number;
  plays: RungTrickPlay[];
  ledSuit: Suit;
  trumpSuit: Suit;
  winnerId: number;
  winnerTeam: RungTeam;
  wasTrumpCut: boolean;
  doubleSarCollected: number;
  doubleSarPileAfter: number;
  nextLeaderId: number;
}

export interface RungPlayerState {
  id: number;
  name: string;
  team: RungTeam;
  isHuman: boolean;
  difficulty: GameDifficulty;
  hand: Card[];
  remainingDealCards: Card[];
  tricksWonPersonally: number;
}

export interface RungGameState {
  variant: RungVariant;
  phase: RungPhase;
  players: RungPlayerState[];
  trumpCallerId: number;
  trumpSuit: Suit | null;
  currentTrick: RungTrickPlay[];
  ledSuit: Suit | null;
  trickLeaderId: number;
  currentTurnId: number;
  trickNumber: number;
  turnNumber: number;
  teamTricks: Record<RungTeam, number>;
  doubleSarPile: number;
  doubleSarLastWinnerTeam: RungTeam | null;
  doubleSarConsecutive: number;
  playedCards: Card[];
  voidSuits: Record<number, Record<Suit, boolean>>;
  lastTrick: RungLastTrickSummary | null;
  isGameOver: boolean;
  winnerTeam: RungTeam | null;
  isKot: boolean;
}

export function teamForSeat(seatId: number): RungTeam {
  return seatId % 2 === 0 ? 'A' : 'B';
}

export function partnerOfSeat(seatId: number): number {
  return (seatId + 2) % 4;
}

export function opposingTeam(team: RungTeam): RungTeam {
  return team === 'A' ? 'B' : 'A';
}

function createInitialVoidMap(): Record<number, Record<Suit, boolean>> {
  const map: Record<number, Record<Suit, boolean>> = {};
  for (let i = 0; i < 4; i++) {
    map[i] = { S: false, H: false, D: false, C: false };
  }
  return map;
}

export interface CreateRungOptions {
  variant?: RungVariant;
  difficulty?: GameDifficulty;
  seat0Mode?: 'human' | 'bot';
  trumpCallerId?: number;
  seatNames?: string[];
  humanSeats?: boolean[];
  rng?: () => number;
}

/**
 * Deals a fresh 4-player (2v2) Rung hand using the authentic 5-4-4 sequence:
 * 5 cards dealt to each player first while the Trump Caller inspects their hand
 * and declares Rung, then the remaining 8 cards (4 + 4) are dealt on selection.
 */
export function createRungGameState(
  options: CreateRungOptions = {}
): RungGameState {
  const rng = options.rng ?? Math.random;
  const variant: RungVariant =
    options.variant === 'double_sar' ? 'double_sar' : 'single_sar';
  const difficulty: GameDifficulty = options.difficulty ?? 'medium';
  const seat0Mode = options.seat0Mode ?? 'human';

  const deck = shuffleDeck(rng);
  const callerRaw =
    typeof options.trumpCallerId === 'number'
      ? ((Math.floor(options.trumpCallerId) % 4) + 4) % 4
      : Math.floor(rng() * 4);

  const initialFive: Card[][] = [[], [], [], []];
  const remainingEight: Card[][] = [[], [], [], []];

  // Authentic 5-4-4 deal order starting from caller clockwise
  let cursor = 0;
  for (let round = 0; round < 5; round++) {
    for (let offset = 0; offset < 4; offset++) {
      const seat = (callerRaw + offset) % 4;
      initialFive[seat].push(deck[cursor++]);
    }
  }
  // Second packet of 4 cards each
  for (let round = 0; round < 4; round++) {
    for (let offset = 0; offset < 4; offset++) {
      const seat = (callerRaw + offset) % 4;
      remainingEight[seat].push(deck[cursor++]);
    }
  }
  // Third packet of 4 cards each
  for (let round = 0; round < 4; round++) {
    for (let offset = 0; offset < 4; offset++) {
      const seat = (callerRaw + offset) % 4;
      remainingEight[seat].push(deck[cursor++]);
    }
  }

  const players: RungPlayerState[] = Array.from({ length: 4 }, (_, idx) => {
    const isHuman = options.humanSeats
      ? Boolean(options.humanSeats[idx])
      : idx === 0 && seat0Mode === 'human';
    const defaultName =
      idx === 0 && !isHuman
        ? BOT_SEAT0_NAME
        : PLAYER_NAMES[idx] ?? `Seat ${idx + 1}`;
    const name = options.seatNames?.[idx] ?? defaultName;

    return {
      id: idx,
      name,
      team: teamForSeat(idx),
      isHuman,
      difficulty,
      hand: sortHand(initialFive[idx]),
      remainingDealCards: remainingEight[idx],
      tricksWonPersonally: 0,
    };
  });

  return {
    variant,
    phase: 'CALLING_RUNG',
    players,
    trumpCallerId: callerRaw,
    trumpSuit: null,
    currentTrick: [],
    ledSuit: null,
    trickLeaderId: callerRaw,
    currentTurnId: callerRaw,
    trickNumber: 1,
    turnNumber: 0,
    teamTricks: { A: 0, B: 0 },
    doubleSarPile: 0,
    doubleSarLastWinnerTeam: null,
    doubleSarConsecutive: 0,
    playedCards: [],
    voidSuits: createInitialVoidMap(),
    lastTrick: null,
    isGameOver: false,
    winnerTeam: null,
    isKot: false,
  };
}

/**
 * Declares Rung (trump suit) during CALLING_RUNG and immediately deals
 * the remaining 8 cards (4 + 4) to complete each player's 13-card hand.
 */
export function selectRungTrump(
  state: RungGameState,
  suit: Suit
): RungGameState {
  if (state.phase !== 'CALLING_RUNG') {
    return state;
  }

  const players = state.players.map((p) => ({
    ...p,
    hand: sortHand([...p.hand, ...p.remainingDealCards]),
    remainingDealCards: [],
  }));

  return {
    ...state,
    phase: 'PLAYING_TRICK',
    trumpSuit: suit,
    players,
    trickLeaderId: state.trumpCallerId,
    currentTurnId: state.trumpCallerId,
    ledSuit: null,
    currentTrick: [],
    trickNumber: 1,
  };
}

export function getRungLegalMoves(
  state: RungGameState,
  playerId: number
): Card[] {
  if (state.phase !== 'PLAYING_TRICK' || state.isGameOver) return [];
  if (state.currentTurnId !== playerId) return [];
  const player = state.players[playerId];
  if (!player || player.hand.length === 0) return [];

  if (state.ledSuit === null) {
    return player.hand;
  }

  const matching = player.hand.filter((c) => c.suit === state.ledSuit);
  if (matching.length > 0) {
    return matching;
  }
  return player.hand;
}

/**
 * Determines which play currently wins the trick:
 * - If any card of the Rung (trump) suit was played, the highest trump card wins.
 * - Otherwise, the highest card of the led suit wins.
 */
export function getRungTrickHighPlay(
  plays: RungTrickPlay[],
  ledSuit: Suit | null,
  trumpSuit: Suit | null
): RungTrickPlay | null {
  if (plays.length === 0 || !ledSuit) return null;

  const trumpPlays = trumpSuit
    ? plays.filter((p) => p.card.suit === trumpSuit)
    : [];

  if (trumpPlays.length > 0) {
    let best = trumpPlays[0];
    for (let i = 1; i < trumpPlays.length; i++) {
      if (trumpPlays[i].card.rank > best.card.rank) {
        best = trumpPlays[i];
      }
    }
    return best;
  }

  const ledPlays = plays.filter((p) => p.card.suit === ledSuit);
  if (ledPlays.length === 0) return plays[0];

  let best = ledPlays[0];
  for (let i = 1; i < ledPlays.length; i++) {
    if (ledPlays[i].card.rank > best.card.rank) {
      best = ledPlays[i];
    }
  }
  return best;
}

export function applyRungMove(
  state: RungGameState,
  cardId: string
): RungGameState {
  if (state.phase !== 'PLAYING_TRICK' || state.isGameOver || !state.trumpSuit) {
    return state;
  }

  const actorId = state.currentTurnId;
  const actor = state.players[actorId];
  const legal = getRungLegalMoves(state, actorId);
  const card = legal.find((c) => c.id === cardId);
  if (!actor || !card) {
    return state;
  }

  const ledSuit: Suit = state.ledSuit ?? card.suit;
  const isVoidPlay = state.ledSuit !== null && card.suit !== state.ledSuit;
  const isTrumpCut = isVoidPlay && card.suit === state.trumpSuit;

  const nextVoidSuits: Record<number, Record<Suit, boolean>> = {
    0: { ...state.voidSuits[0] },
    1: { ...state.voidSuits[1] },
    2: { ...state.voidSuits[2] },
    3: { ...state.voidSuits[3] },
  };
  if (isVoidPlay && state.ledSuit) {
    nextVoidSuits[actorId][state.ledSuit] = true;
  }

  const nextPlayers = state.players.map((p) =>
    p.id === actorId
      ? { ...p, hand: p.hand.filter((c) => c.id !== card.id) }
      : { ...p }
  );

  const nextTrick: RungTrickPlay[] = [
    ...state.currentTrick,
    {
      playerId: actorId,
      card,
      isTrumpCut,
    },
  ];

  const nextPlayedCards = [...state.playedCards, card];
  const nextTurnNumber = state.turnNumber + 1;

  // Trick still in progress
  if (nextTrick.length < 4) {
    return {
      ...state,
      players: nextPlayers,
      currentTrick: nextTrick,
      ledSuit,
      currentTurnId: (actorId + 1) % 4,
      turnNumber: nextTurnNumber,
      playedCards: nextPlayedCards,
      voidSuits: nextVoidSuits,
    };
  }

  // Trick complete (4 cards played)
  const winningPlay = getRungTrickHighPlay(
    nextTrick,
    ledSuit,
    state.trumpSuit
  )!;
  const winnerId = winningPlay.playerId;
  const winnerTeam = teamForSeat(winnerId);
  const wasTrumpCut =
    winningPlay.card.suit === state.trumpSuit && ledSuit !== state.trumpSuit;

  nextPlayers[winnerId] = {
    ...nextPlayers[winnerId],
    tricksWonPersonally: nextPlayers[winnerId].tricksWonPersonally + 1,
  };

  const nextTeamTricks: Record<RungTeam, number> = {
    A: state.teamTricks.A,
    B: state.teamTricks.B,
  };

  let nextDoubleSarPile = state.doubleSarPile;
  let nextDoubleSarLastWinner: RungTeam | null = state.doubleSarLastWinnerTeam;
  let nextDoubleSarConsecutive = state.doubleSarConsecutive;
  let doubleSarCollected = 0;

  if (state.variant === 'single_sar') {
    nextTeamTricks[winnerTeam] += 1;
  } else {
    // Double Sar: winning team sweeps the accumulated center pile upon winning 2 consecutive tricks.
    // On Trick 13, any remaining uncollected pile is awarded to the Trick 13 winner so every hand settles cleanly.
    const pileWithCurrent = state.doubleSarPile + 1;
    const isConsecutiveWin = state.doubleSarLastWinnerTeam === winnerTeam;
    const isFinalTrick = state.trickNumber >= 13;

    if (isConsecutiveWin || isFinalTrick) {
      nextTeamTricks[winnerTeam] += pileWithCurrent;
      doubleSarCollected = pileWithCurrent;
      nextDoubleSarPile = 0;
      nextDoubleSarLastWinner = null;
      nextDoubleSarConsecutive = 0;
    } else {
      nextDoubleSarPile = pileWithCurrent;
      nextDoubleSarLastWinner = winnerTeam;
      nextDoubleSarConsecutive = 1;
      doubleSarCollected = 0;
    }
  }

  const reachedSeven = nextTeamTricks.A >= 7 || nextTeamTricks.B >= 7;
  const allTricksDone = state.trickNumber >= 13;
  const isGameOver = reachedSeven || allTricksDone;

  let finalWinnerTeam: RungTeam | null = null;
  let isKot = false;
  if (isGameOver) {
    finalWinnerTeam = nextTeamTricks.A >= nextTeamTricks.B ? 'A' : 'B';
    const loserTeam = opposingTeam(finalWinnerTeam);
    isKot = nextTeamTricks[finalWinnerTeam] >= 7 && nextTeamTricks[loserTeam] === 0;
  }

  const lastTrick: RungLastTrickSummary = {
    trickNumber: state.trickNumber,
    plays: nextTrick,
    ledSuit,
    trumpSuit: state.trumpSuit,
    winnerId,
    winnerTeam,
    wasTrumpCut,
    doubleSarCollected,
    doubleSarPileAfter: nextDoubleSarPile,
    nextLeaderId: winnerId,
  };

  return {
    ...state,
    phase: isGameOver ? 'GAME_OVER' : 'PLAYING_TRICK',
    players: nextPlayers,
    currentTrick: [],
    ledSuit: null,
    trickLeaderId: winnerId,
    currentTurnId: winnerId,
    trickNumber: state.trickNumber + 1,
    turnNumber: nextTurnNumber,
    teamTricks: nextTeamTricks,
    doubleSarPile: nextDoubleSarPile,
    doubleSarLastWinnerTeam: nextDoubleSarLastWinner,
    doubleSarConsecutive: nextDoubleSarConsecutive,
    playedCards: nextPlayedCards,
    voidSuits: nextVoidSuits,
    lastTrick,
    isGameOver,
    winnerTeam: finalWinnerTeam,
    isKot,
  };
}

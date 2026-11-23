import { CARD_BY_ID, FULL_DECK, SUITS } from './deck.ts';
import type {
  BotMemorySnapshot,
  Card,
  GameState,
  LastTrickSummary,
  Suit,
  SuitDangerInfo,
} from './types.ts';

export const ENDGAME_CARD_THRESHOLD = 14;

/**
 * Tracks all public card-counting knowledge for a single seat:
 * - Exact Known Opponent Cards (from Thulla pickups / must-lead draws / Heads-Up deduction)
 * - Void Matrix (from off-suit plays, 0-unseen suits, or exact known-hand exhaustion)
 * - Unseen Pool & Dynamic N-Player Suit Danger
 */
export class SeatMemory {
  readonly observerId: number;
  readonly playerCount: number;
  // Known exact card IDs currently held by each player
  private knownIds: Map<number, Set<string>> = new Map();
  // Confirmed void status per player & suit
  private voidMatrix: Map<number, Record<Suit, boolean>> = new Map();
  // Track if a player was already confirmed void in a suit right before picking up cards of that suit
  // so once they play those exact picked-up cards of that suit, we know they are void again.
  private exactSuitCountKnown: Map<number, Record<Suit, number | null>> = new Map();

  constructor(observerId: number, playerCount: number) {
    this.observerId = observerId;
    this.playerCount = playerCount;
    for (let p = 0; p < playerCount; p++) {
      this.knownIds.set(p, new Set());
      this.voidMatrix.set(p, { S: false, H: false, D: false, C: false });
      this.exactSuitCountKnown.set(p, { S: null, H: null, D: null, C: null });
    }
  }

  clone(): SeatMemory {
    const copy = new SeatMemory(this.observerId, this.playerCount);
    for (let p = 0; p < this.playerCount; p++) {
      copy.knownIds.set(p, new Set(this.knownIds.get(p)));
      copy.voidMatrix.set(p, { ...this.voidMatrix.get(p)! });
      copy.exactSuitCountKnown.set(p, { ...this.exactSuitCountKnown.get(p)! });
    }
    return copy;
  }

  /**
   * Called every time ANY single card is played publicly on the table.
   */
  observePlay(
    playerId: number,
    card: Card,
    ledSuit: Suit,
    isThulla: boolean
  ): void {
    // Remove played card from known hand
    this.knownIds.get(playerId)?.delete(card.id);

    // Update exact known suit count if tracked
    const exactCounts = this.exactSuitCountKnown.get(playerId);
    if (exactCounts && exactCounts[card.suit] !== null) {
      const nextCount = Math.max(0, exactCounts[card.suit]! - 1);
      exactCounts[card.suit] = nextCount;
      if (nextCount === 0) {
        this.voidMatrix.get(playerId)![card.suit] = true;
      }
    }

    // Immediate void deduction on off-suit play
    if (isThulla) {
      const voids = this.voidMatrix.get(playerId)!;
      voids[ledSuit] = true;
      if (exactCounts) {
        exactCounts[ledSuit] = 0;
      }
    }
  }

  /**
   * Called when a trick resolves (clean or thulla) to record picked-up cards and escapes.
   */
  observeTrickResolution(summary: LastTrickSummary, state: GameState): void {
    if (summary.type === 'thulla') {
      const victimId = summary.winnerOrVictimId;
      const victimKnown = this.knownIds.get(victimId)!;
      const victimVoids = this.voidMatrix.get(victimId)!;
      const victimExact = this.exactSuitCountKnown.get(victimId)!;

      const addedBySuit: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
      for (const play of summary.plays) {
        victimKnown.add(play.card.id);
        addedBySuit[play.card.suit] += 1;
      }

      for (const suit of SUITS) {
        if (addedBySuit[suit] > 0) {
          if (victimVoids[suit]) {
            // Was confirmed void before pickup: now holds EXACTLY addedBySuit[suit] cards of this suit!
            victimExact[suit] = addedBySuit[suit];
            victimVoids[suit] = false;
          } else if (victimExact[suit] !== null) {
            victimExact[suit] = victimExact[suit]! + addedBySuit[suit];
          }
        }
      }
    } else if (summary.mustLeadDrawnCard) {
      const winnerId = summary.winnerOrVictimId;
      const card = summary.mustLeadDrawnCard;
      const winnerKnown = this.knownIds.get(winnerId)!;
      const winnerVoids = this.voidMatrix.get(winnerId)!;
      const winnerExact = this.exactSuitCountKnown.get(winnerId)!;
      winnerKnown.add(card.id);
      if (winnerVoids[card.suit]) {
        winnerExact[card.suit] = 1;
        winnerVoids[card.suit] = false;
      } else if (winnerExact[card.suit] !== null) {
        winnerExact[card.suit] = winnerExact[card.suit]! + 1;
      }
    }

    // Clear memory for escaped players
    for (const pid of summary.newlyEscapedIds) {
      this.knownIds.get(pid)?.clear();
      this.voidMatrix.set(pid, { S: true, H: true, D: true, C: true });
      this.exactSuitCountKnown.set(pid, { S: 0, H: 0, D: 0, C: 0 });
    }

    this.reconcileDeductions(state);
  }

  /**
   * Reconciles exact logical deductions from current public table state + observer's own hand:
   * - Unseen pool exhaustion (`UnseenCount[suit] === 0`)
   * - Known hand saturation (`Known[p].size === hand.length`)
   * - Heads-Up 100% deduction (`activePlayers === 2 => OpponentHand === UnseenPool`)
   */
  reconcileDeductions(state: GameState): void {
    const observer = state.players[this.observerId];
    if (!observer) return;

    // Observer always knows own voids exactly
    const myVoids = this.voidMatrix.get(this.observerId)!;
    for (const suit of SUITS) {
      myVoids[suit] = !observer.hand.some((c) => c.suit === suit);
    }

    const unseenPool = this.getUnseenPool(state);
    const unseenBySuit: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
    for (const c of unseenPool) {
      unseenBySuit[c.suit] += 1;
    }

    const activeOpponents = state.players.filter(
      (p) => !p.escaped && p.id !== this.observerId
    );

    // 1. Heads-Up 100% exact opponent hand deduction
    if (activeOpponents.length === 1 && !observer.escaped) {
      const opp = activeOpponents[0];
      const oppKnown = this.knownIds.get(opp.id)!;
      oppKnown.clear();
      for (const c of unseenPool) {
        oppKnown.add(c.id);
      }
      const oppVoids = this.voidMatrix.get(opp.id)!;
      const oppExact = this.exactSuitCountKnown.get(opp.id)!;
      for (const suit of SUITS) {
        oppVoids[suit] = unseenBySuit[suit] === 0;
        oppExact[suit] = unseenBySuit[suit];
      }
      return;
    }

    // 2. Zero-unseen suit deduction across all opponents
    for (const opp of activeOpponents) {
      const oppVoids = this.voidMatrix.get(opp.id)!;
      const oppKnown = this.knownIds.get(opp.id)!;
      const oppExact = this.exactSuitCountKnown.get(opp.id)!;

      for (const suit of SUITS) {
        if (unseenBySuit[suit] === 0) {
          oppVoids[suit] = true;
          oppExact[suit] = 0;
        }
      }

      // 3. If every card in opp's hand is known, we know all their voids
      if (oppKnown.size === opp.hand.length) {
        const suitCounts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
        for (const id of oppKnown) {
          const card = CARD_BY_ID.get(id);
          if (card) suitCounts[card.suit] += 1;
        }
        for (const suit of SUITS) {
          oppVoids[suit] = suitCounts[suit] === 0;
          oppExact[suit] = suitCounts[suit];
        }
      }
    }

    // 4. If all unseen cards of a suit are accounted for in Known[other], remaining opponents are void
    for (const suit of SUITS) {
      let knownInSuitTotal = 0;
      for (const opp of activeOpponents) {
        const oppKnown = this.knownIds.get(opp.id)!;
        for (const id of oppKnown) {
          if (CARD_BY_ID.get(id)?.suit === suit) {
            knownInSuitTotal += 1;
          }
        }
      }
      if (knownInSuitTotal === unseenBySuit[suit] && unseenBySuit[suit] > 0) {
        for (const opp of activeOpponents) {
          const oppKnown = this.knownIds.get(opp.id)!;
          let oppHasKnown = false;
          for (const id of oppKnown) {
            if (CARD_BY_ID.get(id)?.suit === suit) {
              oppHasKnown = true;
              break;
            }
          }
          if (!oppHasKnown) {
            this.voidMatrix.get(opp.id)![suit] = true;
            this.exactSuitCountKnown.get(opp.id)![suit] = 0;
          }
        }
      }
    }
  }

  getUnseenPool(state: GameState): Card[] {
    const seen = new Set<string>();
    const observer = state.players[this.observerId];
    if (observer) {
      for (const c of observer.hand) seen.add(c.id);
    }
    for (const c of state.burnedPile) seen.add(c.id);
    for (const play of state.currentTrick) seen.add(play.card.id);

    return FULL_DECK.filter((c) => !seen.has(c.id));
  }

  getKnownCards(playerId: number): Card[] {
    const ids = this.knownIds.get(playerId);
    if (!ids) return [];
    const cards: Card[] = [];
    for (const id of ids) {
      const card = CARD_BY_ID.get(id);
      if (card) cards.push(card);
    }
    return cards.sort((a, b) => b.rank - a.rank);
  }

  isVoid(playerId: number, suit: Suit): boolean {
    return this.voidMatrix.get(playerId)?.[suit] ?? false;
  }

  /**
   * Returns active opponent IDs who still need to play AFTER observerId in the current trick
   * (or all active opponents if observerId is leading a fresh trick).
   */
  getPlayersBehindMe(state: GameState): number[] {
    if (state.currentTrick.length === 0) {
      return state.players
        .filter((p) => !p.escaped && p.hand.length > 0 && p.id !== this.observerId)
        .map((p) => p.id);
    }
    const myIndex = state.activeParticipantsAtTrickStart.indexOf(this.observerId);
    if (myIndex === -1) return [];
    return state.activeParticipantsAtTrickStart.slice(myIndex + 1);
  }

  /**
   * Computes dynamic N-player suit danger & void probability for each suit.
   */
  computeSuitDanger(state: GameState, targetPlayerIds?: number[]): Record<Suit, SuitDangerInfo> {
    this.reconcileDeductions(state);

    const unseenPool = this.getUnseenPool(state);
    const unseenBySuit: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
    for (const c of unseenPool) unseenBySuit[c.suit] += 1;

    const activePlayers = state.players.filter((p) => !p.escaped);
    const activeOpponents = activePlayers.filter((p) => p.id !== this.observerId);
    const behindIds = targetPlayerIds ?? this.getPlayersBehindMe(state);

    // Total unknown card slots across all opponents
    let totalUnknownCards = 0;
    const unknownSlotsByOpp = new Map<number, number>();
    for (const opp of activeOpponents) {
      const knownCount = this.knownIds.get(opp.id)?.size ?? 0;
      const unknownSlots = Math.max(0, opp.hand.length - knownCount);
      unknownSlotsByOpp.set(opp.id, unknownSlots);
      totalUnknownCards += unknownSlots;
    }

    const result = {} as Record<Suit, SuitDangerInfo>;

    for (const suit of SUITS) {
      const unseenCount = unseenBySuit[suit];
      let knownVoidsBehind = 0;
      const uncertainBehind: number[] = [];

      // Count known cards of this suit held by ALL active opponents
      let knownSuitCardsAll = 0;
      for (const opp of activeOpponents) {
        const oppKnown = this.knownIds.get(opp.id);
        if (oppKnown) {
          for (const id of oppKnown) {
            if (CARD_BY_ID.get(id)?.suit === suit) {
              knownSuitCardsAll += 1;
            }
          }
        }
      }
      const unknownSuitCards = Math.max(0, unseenCount - knownSuitCardsAll);

      for (const pid of behindIds) {
        if (this.isVoid(pid, suit)) {
          knownVoidsBehind += 1;
          continue;
        }
        const oppKnown = this.knownIds.get(pid);
        let oppHasKnownSuit = false;
        if (oppKnown) {
          for (const id of oppKnown) {
            if (CARD_BY_ID.get(id)?.suit === suit) {
              oppHasKnownSuit = true;
              break;
            }
          }
        }
        if (!oppHasKnownSuit) {
          uncertainBehind.push(pid);
        }
      }

      let voidRisk = 0;
      if (behindIds.length === 0) {
        voidRisk = 0;
      } else if (knownVoidsBehind > 0) {
        voidRisk = 1.0;
      } else if (unknownSuitCards < uncertainBehind.length) {
        // Pigeonhole principle: strictly fewer unknown suit cards than uncertain players behind
        voidRisk = 1.0;
      } else if (uncertainBehind.length > 0 && totalUnknownCards > 0) {
        // Hypergeometric probability at least one uncertain player behind holds 0 cards of suit
        let probAllHaveSuit = 1.0;
        for (const pid of uncertainBehind) {
          const h = unknownSlotsByOpp.get(pid) ?? 0;
          if (h <= 0) {
            probAllHaveSuit = 0;
            break;
          }
          let pVoid = 1.0;
          for (let i = 0; i < unknownSuitCards; i++) {
            const denom = totalUnknownCards - i;
            if (denom <= 0) break;
            const numer = totalUnknownCards - h - i;
            if (numer <= 0) {
              pVoid = 0;
              break;
            }
            pVoid *= numer / denom;
          }
          probAllHaveSuit *= 1 - pVoid;
        }
        voidRisk = Math.max(0, Math.min(1, 1 - probAllHaveSuit));
      }

      const highThullaRisk =
        behindIds.length > 0 &&
        (knownVoidsBehind > 0 ||
          unseenCount < activePlayers.length ||
          voidRisk >= 0.35);

      result[suit] = {
        suit,
        unseenCount,
        knownVoidsBehind,
        voidRisk,
        highThullaRisk,
      };
    }

    return result;
  }

  snapshot(state: GameState): BotMemorySnapshot {
    this.reconcileDeductions(state);
    const unseenPool = this.getUnseenPool(state);
    const unseenBySuit: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
    for (const c of unseenPool) unseenBySuit[c.suit] += 1;

    const knownCards: Record<number, Card[]> = {};
    const voidMatrix: Record<number, Record<Suit, boolean>> = {};

    for (let p = 0; p < this.playerCount; p++) {
      knownCards[p] = this.getKnownCards(p);
      voidMatrix[p] = { ...this.voidMatrix.get(p)! };
    }

    const activePlayers = state.players.filter((p) => !p.escaped);
    const totalRemainingCards = activePlayers.reduce(
      (sum, p) => sum + p.hand.length,
      0
    );

    // Show danger against all active opponents (or players behind if observer's turn)
    const targetBehind =
      state.currentTurnId === this.observerId
        ? this.getPlayersBehindMe(state)
        : activePlayers
            .filter((p) => p.id !== this.observerId)
            .map((p) => p.id);

    const suitDanger = this.computeSuitDanger(state, targetBehind);

    return {
      observerId: this.observerId,
      unseenPool,
      unseenBySuit,
      knownCards,
      voidMatrix,
      suitDanger,
      activePlayerCount: activePlayers.length,
      totalRemainingCards,
      isHeadsUp: activePlayers.length === 2,
      endgameSolverActive: totalRemainingCards <= ENDGAME_CARD_THRESHOLD,
    };
  }
}

/**
 * Container holding independent SeatMemory instances for every seat 0..N-1
 * so each bot only relies on its own hand + public table events.
 */
export class TableMemoryManager {
  private memories: SeatMemory[];

  constructor(playerCount: number) {
    this.memories = Array.from(
      { length: playerCount },
      (_, seatId) => new SeatMemory(seatId, playerCount)
    );
  }

  getSeatMemory(seatId: number): SeatMemory {
    return this.memories[seatId];
  }

  observeMove(
    prevState: GameState,
    card: Card,
    nextState: GameState
  ): void {
    const actorId = prevState.currentTurnId;
    const ledSuit: Suit =
      prevState.currentTrick.length === 0 ? card.suit : prevState.ledSuit!;
    const isThulla =
      prevState.currentTrick.length > 0 && card.suit !== ledSuit;

    const trickResolved =
      nextState.trickNumber > prevState.trickNumber &&
      nextState.lastTrick !== null;

    for (const mem of this.memories) {
      mem.observePlay(actorId, card, ledSuit, isThulla);
      if (trickResolved && nextState.lastTrick) {
        mem.observeTrickResolution(nextState.lastTrick, nextState);
      } else {
        mem.reconcileDeductions(nextState);
      }
    }
  }
}

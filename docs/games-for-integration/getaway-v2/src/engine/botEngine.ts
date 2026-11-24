import { cardLabel, SUIT_SYMBOL, SUITS } from './deck.ts';
import { ENDGAME_CARD_THRESHOLD } from './botMemory.ts';
import type { SeatMemory } from './botMemory.ts';
import { solveEndgame } from './endgameSolver.ts';
import { getCurrentTrickHighPlay, getLegalMoves } from './gameEngine.ts';
import type { BotDecision, BotTier, Card, GameState, Suit, SuitDangerInfo } from './types.ts';

/**
 * Deterministic 0..99 roll derived from public turn state + actor hand
 * so difficulty expertise percentages (25%, 50%, 90%) are 100% reproducible.
 */
function deterministicPercent(
  state: GameState,
  playerId: number,
  legal: Card[]
): number {
  let h =
    ((state.trickNumber * 374761393) ^
      (state.turnNumber * 668265263) ^
      ((playerId + 1) * 2147483647) ^
      (state.burnedPile.length * 1274126177)) >>>
    0;
  for (let i = 0; i < legal.length; i++) {
    const c = legal[i];
    h = Math.imul(h ^ (c.rank * 31 + c.suit.charCodeAt(0)), 2246822519) >>> 0;
  }
  h = Math.imul(h ^ (h >>> 15), 3266489917) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h % 100;
}

/**
 * Deterministic N-player AI Engine for Getaway (Bhabhi).
 * Supports Casual, Tactical (Card Counter), Grandmaster (Tactical + Alpha-Beta Solver),
 * as well as scaled expertise percentages (Easy 25%, Medium 50%, Hard 90%).
 * Zero ML dependencies; strictly uses public table state + own hand via SeatMemory.
 */
export class BotEngine {
  chooseMove(
    state: GameState,
    playerId: number,
    tier: BotTier,
    memory: SeatMemory,
    expertisePct?: number | null
  ): BotDecision {
    const legal = getLegalMoves(state, playerId);
    if (legal.length === 0) {
      throw new Error(`No legal moves for seat ${playerId}`);
    }
    if (legal.length === 1) {
      return {
        card: legal[0],
        reason:
          state.trickNumber === 1 && state.currentTrick.length === 0
            ? 'Opening trick with Ace of Spades'
            : `Only legal card (${cardLabel(legal[0])})`,
        usedEndgameSolver: false,
      };
    }

    // Difficulty percentage mode (Easy 25%, Medium 50%, Hard 90%)
    if (expertisePct !== null && expertisePct !== undefined) {
      const clamped = Math.max(0, Math.min(100, expertisePct));
      const roll = deterministicPercent(state, playerId, legal);
      if (roll < clamped) {
        const expertDecision = this.chooseExpertMove(
          state,
          playerId,
          legal,
          memory,
          clamped >= 50
        );
        return {
          ...expertDecision,
          reason: `[${clamped}% Expertise] ${expertDecision.reason}`,
        };
      }
      const casualDecision = this.chooseCasualMove(state, legal);
      return {
        ...casualDecision,
        reason: `[${clamped}% Expertise · Casual] ${casualDecision.reason}`,
      };
    }

    if (tier === 'casual') {
      return this.chooseCasualMove(state, legal);
    }

    return this.chooseExpertMove(
      state,
      playerId,
      legal,
      memory,
      tier === 'grandmaster'
    );
  }

  private chooseExpertMove(
    state: GameState,
    playerId: number,
    legal: Card[],
    memory: SeatMemory,
    enableEndgameSolver: boolean
  ): BotDecision {
    // Grandmaster / High expertise switches to Paranoid Minimax + Alpha-Beta once remaining cards <= 14
    if (enableEndgameSolver) {
      const totalRemaining = state.players
        .filter((p) => !p.escaped)
        .reduce((sum, p) => sum + p.hand.length, 0);

      if (totalRemaining <= ENDGAME_CARD_THRESHOLD) {
        const solved = solveEndgame(state, playerId, memory);
        if (solved) {
          const outcomeTag =
            solved.score >= 100
              ? 'forced escape line'
              : solved.score <= -100
              ? 'defensive survival line'
              : `eval ${solved.score > 0 ? '+' : ''}${solved.score}`;
          return {
            card: solved.bestCard,
            reason: `Alpha-Beta Endgame Solver (${outcomeTag}, ${solved.nodesSearched} nodes)`,
            usedEndgameSolver: true,
            endgameScore: solved.score,
          };
        }
      }
    }

    // Tactical (and Grandmaster early/mid-game)
    return this.chooseTacticalMove(state, playerId, legal, memory);
  }

  /**
   * TIER 1: CASUAL
   * Greedy heuristic with zero card counting or void tracking:
   * - Leading: plays highest rank card
   * - Following suit: plays lowest winning card if able to beat current high, else highest losing card
   * - Void (Thulla): plays highest card naively
   */
  private chooseCasualMove(state: GameState, legal: Card[]): BotDecision {
    const sortedAsc = [...legal].sort((a, b) => a.rank - b.rank);
    const sortedDesc = [...legal].sort((a, b) => b.rank - a.rank);

    // Leading
    if (state.currentTrick.length === 0 || state.ledSuit === null) {
      return {
        card: sortedDesc[0],
        reason: `Casual greedy lead (${cardLabel(sortedDesc[0])})`,
        usedEndgameSolver: false,
      };
    }

    const ledSuit = state.ledSuit;
    const isVoid = legal[0].suit !== ledSuit;

    if (isVoid) {
      return {
        card: sortedDesc[0],
        reason: `Casual Thulla dump (${cardLabel(sortedDesc[0])})`,
        usedEndgameSolver: false,
      };
    }

    const highPlay = getCurrentTrickHighPlay(state.currentTrick, ledSuit)!;
    const winners = sortedAsc.filter((c) => c.rank > highPlay.card.rank);
    if (winners.length > 0) {
      return {
        card: winners[0],
        reason: `Casual lowest winning card (${cardLabel(winners[0])})`,
        usedEndgameSolver: false,
      };
    }

    // Highest losing card
    return {
      card: sortedDesc[0],
      reason: `Casual highest under-card (${cardLabel(sortedDesc[0])})`,
      usedEndgameSolver: false,
    };
  }

  /**
   * TIER 2: TACTICAL (N-Player Card Counter)
   * Uses Unseen Pool, Known Pickup Cards, Void Matrix, and Dynamic Suit Danger.
   */
  private chooseTacticalMove(
    state: GameState,
    playerId: number,
    legal: Card[],
    memory: SeatMemory
  ): BotDecision {
    memory.reconcileDeductions(state);
    const me = state.players[playerId];
    const activePlayers = state.players.filter((p) => !p.escaped);
    const activeOpponents = activePlayers.filter((p) => p.id !== playerId);
    const unseenPool = memory.getUnseenPool(state);

    const unseenBySuit: Record<Suit, Card[]> = { S: [], H: [], D: [], C: [] };
    for (const c of unseenPool) unseenBySuit[c.suit].push(c);

    // 1. LEADING A NEW TRICK
    if (state.currentTrick.length === 0 || state.ledSuit === null) {
      const danger = memory.computeSuitDanger(state, activeOpponents.map((o) => o.id));
      return this.chooseTacticalLead(
        state,
        me.hand,
        activePlayers.length,
        activeOpponents,
        unseenBySuit,
        danger,
        memory
      );
    }

    const ledSuit = state.ledSuit;
    const isVoid = legal[0].suit !== ledSuit;

    // 2. DELIVERING A THULLA (VOID IN LED SUIT)
    if (isVoid) {
      const dangerAll = memory.computeSuitDanger(
        state,
        activeOpponents.map((o) => o.id)
      );
      return this.chooseTacticalThulla(state, me.hand, dangerAll, unseenBySuit);
    }

    // 3. FOLLOWING SUIT
    const behindIds = memory.getPlayersBehindMe(state);
    const dangerBehind = memory.computeSuitDanger(state, behindIds);
    return this.chooseTacticalFollow(
      state,
      me.hand,
      legal,
      ledSuit,
      behindIds,
      dangerBehind[ledSuit],
      unseenBySuit,
      activePlayers.length,
      memory
    );
  }

  private chooseTacticalLead(
    state: GameState,
    hand: Card[],
    activePlayerCount: number,
    activeOpponents: GameState['players'],
    unseenBySuit: Record<Suit, Card[]>,
    danger: Record<Suit, SuitDangerInfo>,
    memory: SeatMemory
  ): BotDecision {
    const bySuit = new Map<Suit, Card[]>();
    for (const c of hand) {
      const arr = bySuit.get(c.suit) ?? [];
      arr.push(c);
      bySuit.set(c.suit, arr);
    }
    for (const arr of bySuit.values()) arr.sort((a, b) => a.rank - b.rank);

    // Check if we hold dangerous high cards (Q/K/A) in unsafe suits
    const hasUnsafeHighCards = hand.some(
      (c) =>
        c.rank >= 12 &&
        (danger[c.suit].knownVoidsBehind > 0 ||
          danger[c.suit].unseenCount < activePlayerCount ||
          danger[c.suit].voidRisk >= 0.25)
    );

    // Target check: opponents down to 1-2 cards with Known cards
    const lowCardOpps = activeOpponents.filter((o) => o.hand.length <= 2);
    for (const opp of lowCardOpps) {
      const known = memory.getKnownCards(opp.id);
      if (known.length === 0) continue;

      // If a 1-card opponent has a known high card in a suit where we hold a strictly lower card
      // AND nobody else is void (or someone else IS void so that 1-card opponent gets Thulla'd!), trap them!
      for (const kCard of known) {
        const myCardsInSuit = bySuit.get(kCard.suit);
        if (!myCardsInSuit || myCardsInSuit.length === 0) continue;
        const under = myCardsInSuit.find((c) => c.rank < kCard.rank);
        if (under) {
          // Ensure we don't accidentally absorb a Thulla ourselves if opp is behind a void player
          const oppIdx = state.activeParticipantsAtTrickStart.indexOf(opp.id);
          const someoneVoidBeforeOpp = state.activeParticipantsAtTrickStart
            .slice(1, Math.max(1, oppIdx))
            .some((pid) => memory.isVoid(pid, kCard.suit));
          if (!someoneVoidBeforeOpp) {
            return {
              card: under,
              reason: `Targeting low-card ${opp.name} (known ${cardLabel(kCard)}) with ${cardLabel(under)}`,
              usedEndgameSolver: false,
            };
          }
        }
      }
    }

    // Rule A: Lead high honors (A, K, Q, J) ONLY when Danger[suit] === 0 and UnseenCount >= activePlayers
    const safeHonorCandidates: { card: Card; score: number }[] = [];
    for (const [suit, cards] of bySuit.entries()) {
      const info = danger[suit];
      const isCompletelySafe =
        info.knownVoidsBehind === 0 &&
        info.unseenCount >= activePlayerCount &&
        info.voidRisk < 0.16;

      if (!isCompletelySafe) continue;

      const highestInSuit = cards[cards.length - 1];
      if (highestInSuit.rank >= 11) {
        const higherUnseen = unseenBySuit[suit].filter(
          (u) => u.rank > highestInSuit.rank
        ).length;
        // Prefer shedding a high non-boss card (passes lead AND burns high card!),
        // or burning boss A/K while suit has plenty of unseen cushion
        let score = highestInSuit.rank * 6 + (info.unseenCount - activePlayerCount) * 4;
        if (higherUnseen > 0) {
          score += 22; // Great: someone else will overtake and take lead!
        } else if (info.unseenCount >= activePlayerCount + 1 && !hasUnsafeHighCards) {
          score += 10;
        } else if (hasUnsafeHighCards && cards.length === 1) {
          // If we have unsafe high cards elsewhere, keeping lead with boss isn't ideal unless safe
          score -= 10;
        }
        safeHonorCandidates.push({ card: highestInSuit, score });
      }
    }

    if (safeHonorCandidates.length > 0 && (!hasUnsafeHighCards || safeHonorCandidates.some((c) => c.score >= 95))) {
      safeHonorCandidates.sort((a, b) => b.score - a.score);
      const pick = safeHonorCandidates[0].card;
      return {
        card: pick,
        reason: `Safe high honor lead in ${SUIT_SYMBOL[pick.suit]} (${danger[pick.suit].unseenCount} unseen, 0 voids)`,
        usedEndgameSolver: false,
      };
    }

    // Rule B: Pass the lead cleanly with a low card (2-6) in the safest suit
    // where at least one opponent holds a higher card
    const lowPassCandidates: { card: Card; score: number }[] = [];
    for (const [suit, cards] of bySuit.entries()) {
      const info = danger[suit];
      const lowest = cards[0];
      const higherUnseen = unseenBySuit[suit].filter(
        (u) => u.rank > lowest.rank
      ).length;

      // Avoid feeding a 1-card opponent an easy win-free escape if possible
      const helpsOneCardOppEscape = lowCardOpps.some(
        (o) => o.hand.length === 1 && !memory.isVoid(o.id, suit)
      );

      let score =
        (1 - info.voidRisk) * 70 -
        info.knownVoidsBehind * 45 -
        lowest.rank * 4 +
        (higherUnseen > 0 ? 25 : -40) +
        (cards.length === 1 && lowest.rank <= 7 ? 12 : 0) - // create void cleanly
        (helpsOneCardOppEscape ? 18 : 0);

      // Strong bonus for true low pass cards (2..5)
      if (lowest.rank <= 5 && info.knownVoidsBehind === 0) {
        score += 18;
      }

      lowPassCandidates.push({ card: lowest, score });
    }

    lowPassCandidates.sort((a, b) => b.score - a.score);
    const bestPass = lowPassCandidates[0].card;
    return {
      card: bestPass,
      reason: `Passing lead safely with ${cardLabel(bestPass)} (${Math.round(
        danger[bestPass.suit].voidRisk * 100
      )}% void risk)`,
      usedEndgameSolver: false,
    };
  }

  private chooseTacticalFollow(
    state: GameState,
    fullHand: Card[],
    legal: Card[],
    ledSuit: Suit,
    behindIds: number[],
    suitDanger: SuitDangerInfo,
    unseenBySuit: Record<Suit, Card[]>,
    activePlayerCount: number,
    memory: SeatMemory
  ): BotDecision {
    const sortedAsc = [...legal].sort((a, b) => a.rank - b.rank);
    const sortedDesc = [...legal].sort((a, b) => b.rank - a.rank);

    const highPlay = getCurrentTrickHighPlay(state.currentTrick, ledSuit)!;
    const highRank = highPlay.card.rank;

    const ducks = sortedDesc.filter((c) => c.rank < highRank); // descending: highest duck first
    const overtakes = sortedAsc.filter((c) => c.rank > highRank); // ascending: lowest overtake first

    // Case 1: LAST player in the trick — GUARANTEED CLEAN TRICK (zero Thulla risk!)
    if (behindIds.length === 0) {
      // If we can duck with a high card (>= 9) OR we have no safe low exit card if we take the lead, duck!
      const hasSafeExitIfWin = fullHand.some(
        (c) => c.id !== sortedDesc[0].id && c.rank <= 6
      );
      if (ducks.length > 0) {
        const bestDuck = ducks[0];
        // If our top overtake is a dangerous Ace/King AND we have a safe low exit card, burn the A/K permanently!
        if (
          overtakes.length > 0 &&
          sortedDesc[0].rank >= 13 &&
          hasSafeExitIfWin &&
          bestDuck.rank <= 8
        ) {
          return {
            card: sortedDesc[0],
            reason: `Last to act on clean trick — burning ${cardLabel(sortedDesc[0])} permanently`,
            usedEndgameSolver: false,
          };
        }
        return {
          card: bestDuck,
          reason: `Last to act — ducking with highest under-card ${cardLabel(bestDuck)}`,
          usedEndgameSolver: false,
        };
      }

      // Forced to win clean trick: shed highest card to permanently burn it
      return {
        card: sortedDesc[0],
        reason: `Last to act & forced to win — burning highest ${cardLabel(sortedDesc[0])}`,
        usedEndgameSolver: false,
      };
    }

    // Case 2: Players remain behind us — evaluate Thulla risk behind
    const riskyBehind =
      suitDanger.knownVoidsBehind > 0 ||
      suitDanger.unseenCount <= behindIds.length ||
      suitDanger.voidRisk >= 0.25;

    if (riskyBehind) {
      // DUCK strictly below current table high so someone else absorbs any Thulla!
      if (ducks.length > 0) {
        return {
          card: ducks[0],
          reason: `Thulla danger behind (${Math.round(
            suitDanger.voidRisk * 100
          )}%) — ducking with ${cardLabel(ducks[0])}`,
          usedEndgameSolver: false,
        };
      }

      // Forced to overtake despite risk:
      // Check if an opponent playing BEFORE the first known-void player can still overtake us
      const firstVoidIdx = behindIds.findIndex((pid) => memory.isVoid(pid, ledSuit));
      const buffersBeforeVoid =
        firstVoidIdx === -1 ? behindIds : behindIds.slice(0, firstVoidIdx);
      const lowestOvertake = overtakes[0];
      const higherUnseenCount = unseenBySuit[ledSuit].filter(
        (u) => u.rank > lowestOvertake.rank
      ).length;

      if (buffersBeforeVoid.length > 0 && higherUnseenCount > 0) {
        return {
          card: lowestOvertake,
          reason: `Forced overtake under risk — playing lowest ${cardLabel(lowestOvertake)} hoping behind overtakes`,
          usedEndgameSolver: false,
        };
      }

      // Likely getting hit with Thulla either way; play lowest to avoid giving away unnecessary info if survived
      return {
        card: lowestOvertake,
        reason: `Forced high card under Thulla pressure (${cardLabel(lowestOvertake)})`,
        usedEndgameSolver: false,
      };
    }

    // Case 3: Safe behind (low void risk)
    // Prefer ducking with a solid mid/high card (>= 8) to avoid taking lead AND shed value
    if (ducks.length > 0) {
      const bestDuck = ducks[0];
      // If we hold an A/K and suit is super deep & safe, burn it; otherwise duck cleanly!
      if (
        sortedDesc[0].rank >= 13 &&
        suitDanger.unseenCount >= activePlayerCount + 1 &&
        bestDuck.rank <= 7
      ) {
        return {
          card: sortedDesc[0],
          reason: `Safe deep suit — shedding honor ${cardLabel(sortedDesc[0])}`,
          usedEndgameSolver: false,
        };
      }
      return {
        card: bestDuck,
        reason: `Safe follow — shedding highest under-card ${cardLabel(bestDuck)}`,
        usedEndgameSolver: false,
      };
    }

    // Must overtake on a safe trick: shed highest card to burn it permanently
    return {
      card: sortedDesc[0],
      reason: `Safe follow — shedding highest ${cardLabel(sortedDesc[0])}`,
      usedEndgameSolver: false,
    };
  }

  private chooseTacticalThulla(
    state: GameState,
    hand: Card[],
    dangerAll: Record<Suit, SuitDangerInfo>,
    unseenBySuit: Record<Suit, Card[]>
  ): BotDecision {
    const suitCounts: Record<Suit, number> = { S: 0, H: 0, D: 0, C: 0 };
    for (const c of hand) suitCounts[c.suit] += 1;

    // Count how many safe low exit cards we have so we don't throw away our only exit
    const lowExitCount = hand.filter(
      (c) => c.rank <= 5 && dangerAll[c.suit].voidRisk < 0.25
    ).length;

    let bestCard = hand[0];
    let bestScore = -Infinity;

    for (const card of hand) {
      const suitInfo = dangerAll[card.suit];
      const countInSuit = suitCounts[card.suit];
      const higherUnseen = unseenBySuit[card.suit].filter(
        (u) => u.rank > card.rank
      ).length;

      let score = card.rank * 12;

      // Huge bonus for dumping cards from our most dangerous suits (where opponents are void!)
      score += suitInfo.voidRisk * 45 + suitInfo.knownVoidsBehind * 22;

      // Boss cards (no higher unseen card) are extra deadly to keep — dump them!
      if (higherUnseen === 0 && card.rank >= 11) {
        score += 24;
      }

      // Breaking a singleton high card creates a brand-new void!
      if (countInSuit === 1 && card.rank >= 10) {
        score += 36;
      } else if (countInSuit === 1 && card.rank >= 7) {
        score += 18;
      } else if (countInSuit === 2 && card.rank >= 12) {
        score += 14;
      }

      // Protect our sole safe low exit card
      if (card.rank <= 5 && suitInfo.voidRisk < 0.25 && lowExitCount <= 1) {
        score -= 45;
      }

      // Tie-break deterministically by suit order
      score += (4 - SUITS.indexOf(card.suit)) * 0.01;

      if (score > bestScore) {
        bestScore = score;
        bestCard = card;
      }
    }

    const highPlay = getCurrentTrickHighPlay(state.currentTrick, state.ledSuit);
    const victimName = highPlay
      ? state.players[highPlay.playerId].name
      : 'victim';

    const singletonNote =
      suitCounts[bestCard.suit] === 1 ? ' (creates new void)' : '';

    return {
      card: bestCard,
      reason: `Thulla onto ${victimName}: dumping ${cardLabel(bestCard)}${singletonNote}`,
      usedEndgameSolver: false,
    };
  }
}

export const sharedBotEngine = new BotEngine();

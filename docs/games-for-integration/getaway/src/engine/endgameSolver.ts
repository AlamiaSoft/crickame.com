import { sortHand } from './deck.ts';
import { applyMove, getCurrentTrickHighPlay, getLegalMoves } from './gameEngine.ts';
import type { SeatMemory } from './botMemory.ts';
import type { Card, GameState, Suit } from './types.ts';

interface TTEntry {
  score: number;
  depth: number;
  flag: 'EXACT' | 'LOWER' | 'UPPER';
}

export interface EndgameSolveResult {
  bestCard: Card;
  score: number;
  nodesSearched: number;
  exact: boolean;
}

const MAX_NODES_DEFAULT = 5500;
const MAX_DEPTH_DEFAULT = 24;
const TT_MAX_SIZE = 12000;

/**
 * Builds a deterministic, belief-consistent GameState using ONLY information
 * observable by `myId` via `memory` (no peeking at hidden opponent hands).
 * In Heads-Up (2 active players), this reconstruction is 100% exact.
 */
function buildBeliefGameState(
  state: GameState,
  myId: number,
  memory: SeatMemory
): GameState {
  const activeOpps = state.players.filter(
    (p) => !p.escaped && p.id !== myId
  );

  // Heads-Up: 100% exact deduction from unseenPool
  const unseenPool = memory.getUnseenPool(state);
  if (activeOpps.length === 1) {
    const soleOppId = activeOpps[0].id;
    const exactHand = sortHand(unseenPool);
    return {
      ...state,
      players: state.players.map((p) =>
        p.id === soleOppId ? { ...p, hand: exactHand } : { ...p, hand: [...p.hand] }
      ),
    };
  }

  // Multi-opponent deterministic constraint assignment
  const assignedHands = new Map<number, Card[]>();
  const remainingSlots = new Map<number, number>();
  const usedIds = new Set<string>();

  for (const opp of activeOpps) {
    const known = memory.getKnownCards(opp.id).filter((c) =>
      unseenPool.some((u) => u.id === c.id)
    );
    const cappedKnown = known.slice(0, opp.hand.length);
    assignedHands.set(opp.id, [...cappedKnown]);
    for (const c of cappedKnown) usedIds.add(c.id);
    remainingSlots.set(opp.id, Math.max(0, opp.hand.length - cappedKnown.length));
  }

  // Remaining unknown cards sorted high-to-low for deterministic assignment
  const unknownCards = unseenPool
    .filter((c) => !usedIds.has(c.id))
    .sort((a, b) => b.rank - a.rank || a.suit.localeCompare(b.suit));

  // Order unknown cards by most-constrained (fewest non-void opponents) first
  unknownCards.sort((a, b) => {
    const eligA = activeOpps.filter((o) => !memory.isVoid(o.id, a.suit)).length;
    const eligB = activeOpps.filter((o) => !memory.isVoid(o.id, b.suit)).length;
    return eligA - eligB || b.rank - a.rank;
  });

  // Small bounded backtracking to respect all Void constraints
  let backtrackSteps = 0;
  const assignRecursive = (idx: number): boolean => {
    if (idx >= unknownCards.length) return true;
    if (++backtrackSteps > 600) return false;

    const card = unknownCards[idx];
    // Try non-void opponents with remaining slots first
    const candidates = activeOpps
      .filter((o) => (remainingSlots.get(o.id) ?? 0) > 0 && !memory.isVoid(o.id, card.suit))
      .sort((a, b) => (remainingSlots.get(b.id) ?? 0) - (remainingSlots.get(a.id) ?? 0));

    for (const opp of candidates) {
      assignedHands.get(opp.id)!.push(card);
      remainingSlots.set(opp.id, remainingSlots.get(opp.id)! - 1);
      if (assignRecursive(idx + 1)) return true;
      assignedHands.get(opp.id)!.pop();
      remainingSlots.set(opp.id, remainingSlots.get(opp.id)! + 1);
    }
    return false;
  };

  if (!assignRecursive(0)) {
    // Fallback greedy fill if constraints couldn't be fully satisfied within step budget
    for (const card of unknownCards) {
      let target = activeOpps.find(
        (o) => (remainingSlots.get(o.id) ?? 0) > 0 && !memory.isVoid(o.id, card.suit)
      );
      if (!target) {
        target = activeOpps.find((o) => (remainingSlots.get(o.id) ?? 0) > 0);
      }
      if (target) {
        assignedHands.get(target.id)!.push(card);
        remainingSlots.set(target.id, remainingSlots.get(target.id)! - 1);
      }
    }
  }

  return {
    ...state,
    players: state.players.map((p) => {
      const assigned = assignedHands.get(p.id);
      return assigned ? { ...p, hand: sortHand(assigned) } : { ...p, hand: [...p.hand] };
    }),
  };
}

/**
 * Computes a compact canonical state hash for the Transposition Table.
 */
function hashState(state: GameState): string {
  const handParts: string[] = [];
  for (let i = 0; i < state.players.length; i++) {
    const p = state.players[i];
    if (p.escaped) {
      handParts.push('E');
    } else {
      handParts.push(p.hand.map((c) => c.id).join('.'));
    }
  }
  const trickPart = state.currentTrick
    .map((tp) => `${tp.playerId}:${tp.card.id}`)
    .join(',');
  return `${state.currentTurnId}|${state.trickLeaderId}|${trickPart}|${handParts.join('/')}`;
}

/**
 * Evaluates a non-terminal endgame position from `myId`'s perspective.
 * Range strictly inside (-90, +90) so terminal +100 / -100 always dominate.
 */
function evaluateHeuristic(state: GameState, myId: number): number {
  const me = state.players[myId];
  if (me.escaped) return 100;
  if (state.isGameOver) {
    return state.bhabhiId === myId ? -100 : 100;
  }

  const activeOpps = state.players.filter((p) => !p.escaped && p.id !== myId);
  const avgOppCards =
    activeOpps.reduce((sum, p) => sum + p.hand.length, 0) /
    Math.max(1, activeOpps.length);

  // Fewer cards is better, lower average rank is better, having voids is good
  let myRankPenalty = 0;
  const mySuits = new Set<Suit>();
  for (const c of me.hand) {
    mySuits.add(c.suit);
    if (c.rank >= 11) {
      myRankPenalty += (c.rank - 9) * 1.8;
    }
  }
  const voidBonus = (4 - mySuits.size) * 4;
  const leadPenalty = state.currentTurnId === myId && state.currentTrick.length === 0 ? -3 : 0;

  const score =
    (avgOppCards - me.hand.length) * 12 - myRankPenalty + voidBonus + leadPenalty;
  return Math.max(-85, Math.min(85, Math.round(score)));
}

/**
 * Prunes strategically equivalent adjacent cards in the same suit
 * when no other active player holds any card strictly between them.
 */
function pruneEquivalentMoves(
  legal: Card[],
  state: GameState,
  actorId: number
): Card[] {
  if (legal.length <= 2) return legal;

  const oppRanksBySuit: Record<Suit, number[]> = { S: [], H: [], D: [], C: [] };
  for (const p of state.players) {
    if (p.escaped || p.id === actorId) continue;
    for (const c of p.hand) {
      oppRanksBySuit[c.suit].push(c.rank);
    }
  }
  // Also consider current trick high card if ledSuit exists
  const highPlay = getCurrentTrickHighPlay(state.currentTrick, state.ledSuit);
  if (highPlay) {
    oppRanksBySuit[highPlay.card.suit].push(highPlay.card.rank);
  }

  const bySuit = new Map<Suit, Card[]>();
  for (const c of legal) {
    const arr = bySuit.get(c.suit) ?? [];
    arr.push(c);
    bySuit.set(c.suit, arr);
  }

  const pruned: Card[] = [];
  for (const [suit, cards] of bySuit.entries()) {
    cards.sort((a, b) => a.rank - b.rank);
    const blockers = oppRanksBySuit[suit];
    pruned.push(cards[0]);
    for (let i = 1; i < cards.length; i++) {
      const prev = cards[i - 1];
      const curr = cards[i];
      const hasIntervening = blockers.some(
        (r) => r > prev.rank && r < curr.rank
      );
      // Always keep highest card of suit as well as cards separated by an opponent card
      if (hasIntervening || i === cards.length - 1) {
        pruned.push(curr);
      }
    }
  }
  return pruned;
}

/**
 * Orders legal moves to maximize Alpha-Beta cutoffs.
 */
function orderMoves(
  moves: Card[],
  state: GameState,
  isMaximizing: boolean
): Card[] {
  if (moves.length <= 1) return moves;
  const highPlay = getCurrentTrickHighPlay(state.currentTrick, state.ledSuit);

  return [...moves].sort((a, b) => {
    // Delivering a Thulla: try highest card first
    if (state.ledSuit && a.suit !== state.ledSuit && b.suit !== state.ledSuit) {
      return b.rank - a.rank;
    }
    // Following suit: try highest ducking card first, then lowest overtaking
    if (highPlay && state.ledSuit && a.suit === state.ledSuit && b.suit === state.ledSuit) {
      const aDucks = a.rank < highPlay.card.rank;
      const bDucks = b.rank < highPlay.card.rank;
      if (aDucks !== bDucks) return aDucks ? -1 : 1;
      if (aDucks) return b.rank - a.rank; // highest safe duck first
      return a.rank - b.rank; // lowest overtake first
    }
    // Leading: maximizer prefers low safe exit or high burn depending on hand; try low first then high
    return isMaximizing ? a.rank - b.rank : b.rank - a.rank;
  });
}

/**
 * Paranoid Minimax Solver with Alpha-Beta Pruning & Transposition Table.
 * Maximizes `myId` escaping (+100) vs becoming Bhabhi (-100), assuming all
 * remaining opponents cooperate minimally against `myId`.
 */
export function solveEndgame(
  state: GameState,
  myId: number,
  memory: SeatMemory,
  maxNodes: number = MAX_NODES_DEFAULT,
  maxDepth: number = MAX_DEPTH_DEFAULT
): EndgameSolveResult | null {
  const legalRoot = getLegalMoves(state, myId);
  if (legalRoot.length === 0) return null;
  if (legalRoot.length === 1) {
    return {
      bestCard: legalRoot[0],
      score: 0,
      nodesSearched: 1,
      exact: true,
    };
  }

  const beliefState = buildBeliefGameState(state, myId, memory);
  const tt = new Map<string, TTEntry>();
  let nodes = 0;
  let aborted = false;

  const alphaBeta = (
    curState: GameState,
    depth: number,
    alpha: number,
    beta: number
  ): number => {
    nodes += 1;
    if (nodes >= maxNodes) {
      aborted = true;
      return evaluateHeuristic(curState, myId);
    }

    // Terminal checks
    if (curState.players[myId].escaped) {
      return 100 + depth;
    }
    if (curState.isGameOver) {
      return curState.bhabhiId === myId ? -100 - depth : 100 + depth;
    }
    if (depth <= 0) {
      return evaluateHeuristic(curState, myId);
    }

    const key = hashState(curState);
    const cached = tt.get(key);
    const origAlpha = alpha;
    if (cached && cached.depth >= depth) {
      if (cached.flag === 'EXACT') return cached.score;
      if (cached.flag === 'LOWER') alpha = Math.max(alpha, cached.score);
      else if (cached.flag === 'UPPER') beta = Math.min(beta, cached.score);
      if (alpha >= beta) return cached.score;
    }

    const actorId = curState.currentTurnId;
    const isMax = actorId === myId;
    const rawLegal = getLegalMoves(curState, actorId);
    const pruned = pruneEquivalentMoves(rawLegal, curState, actorId);
    const moves = orderMoves(pruned, curState, isMax);

    let bestScore = isMax ? -Infinity : Infinity;

    for (const move of moves) {
      const next = applyMove(curState, move.id);
      const score = alphaBeta(next, depth - 1, alpha, beta);

      if (isMax) {
        if (score > bestScore) bestScore = score;
        if (bestScore > alpha) alpha = bestScore;
      } else {
        if (score < bestScore) bestScore = score;
        if (bestScore < beta) beta = bestScore;
      }

      if (alpha >= beta || aborted) break;
    }

    if (!aborted && tt.size < TT_MAX_SIZE) {
      let flag: 'EXACT' | 'LOWER' | 'UPPER' = 'EXACT';
      if (bestScore <= origAlpha) flag = 'UPPER';
      else if (bestScore >= beta) flag = 'LOWER';
      tt.set(key, { score: bestScore, depth, flag });
    }

    return bestScore;
  };

  const rootMoves = orderMoves(
    pruneEquivalentMoves(legalRoot, beliefState, myId),
    beliefState,
    true
  );

  let bestCard = rootMoves[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (const move of rootMoves) {
    const next = applyMove(beliefState, move.id);
    const score = alphaBeta(next, maxDepth - 1, alpha, beta);
    if (score > bestScore) {
      bestScore = score;
      bestCard = move;
    }
    if (bestScore > alpha) {
      alpha = bestScore;
    }
    // Immediate winning escape found
    if (bestScore >= 100) break;
  }

  return {
    bestCard,
    score: bestScore,
    nodesSearched: nodes,
    exact: !aborted,
  };
}

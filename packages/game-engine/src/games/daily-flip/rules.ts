import { DailyFlipCommand, DailyFlipPuzzle, DailyFlipState } from './types';

export function createInitialState(): DailyFlipState {
  return {
    moves: 0,
    matchedPairsCount: 0,
    matchedCardIndices: [],
    faceUpCardIndices: [],
    flipsPerCard: {},
    isComplete: false,
    startedAt: null,
    completedAt: null,
    durationMs: 0,
  };
}

export function reduce(
  state: DailyFlipState,
  command: DailyFlipCommand,
  puzzle: DailyFlipPuzzle,
): DailyFlipState {
  switch (command.type) {
    case 'reset':
      return createInitialState();

    case 'clearMismatch': {
      if (state.faceUpCardIndices.length < 2) return state;
      return {
        ...state,
        faceUpCardIndices: [],
      };
    }

    case 'flip': {
      if (state.isComplete) return state;
      const idx = command.cardIndex;
      if (idx < 0 || idx >= puzzle.cards.length) return state;
      if (state.matchedCardIndices.includes(idx)) return state;
      if (state.faceUpCardIndices.includes(idx)) return state;

      const now = command.timestamp ?? Date.now();
      const startedAt = state.startedAt ?? now;
      const updatedFlips = {
        ...state.flipsPerCard,
        [idx]: (state.flipsPerCard[idx] || 0) + 1,
      };

      // If already two mismatched cards face-up, clear them first
      let currentFaceUp = state.faceUpCardIndices;
      if (currentFaceUp.length >= 2) {
        currentFaceUp = [];
      }

      if (currentFaceUp.length === 0) {
        return {
          ...state,
          startedAt,
          faceUpCardIndices: [idx],
          flipsPerCard: updatedFlips,
        };
      }

      // Second card flipped
      const firstIdx = currentFaceUp[0];
      if (firstIdx === undefined) return state;
      const secondIdx = idx;
      const firstCard = puzzle.cards[firstIdx];
      const secondCard = puzzle.cards[secondIdx];
      if (!firstCard || !secondCard) return state;
      const isMatch = firstCard.pairId === secondCard.pairId;
      const moves = state.moves + 1;

      if (isMatch) {
        const newMatchedCount = state.matchedPairsCount + 1;
        const isComplete = newMatchedCount >= puzzle.pairs;
        const completedAt = isComplete ? now : null;
        const durationMs = isComplete ? Math.max(0, completedAt! - startedAt) : 0;

        return {
          ...state,
          moves,
          startedAt,
          completedAt,
          durationMs,
          matchedPairsCount: newMatchedCount,
          matchedCardIndices: [...state.matchedCardIndices, firstIdx, secondIdx],
          faceUpCardIndices: [],
          flipsPerCard: updatedFlips,
          isComplete,
        };
      }

      // Mismatch
      return {
        ...state,
        moves,
        startedAt,
        faceUpCardIndices: [firstIdx, secondIdx],
        flipsPerCard: updatedFlips,
      };
    }

    default:
      return state;
  }
}

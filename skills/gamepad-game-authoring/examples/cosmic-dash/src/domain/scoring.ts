import { CosmicState } from './types';

export function calculateScore(state: CosmicState): number {
  return state.score;
}

export function generateShareGrid(state: CosmicState): string {
  const stars = state.score >= 2500 ? '⭐⭐⭐' : state.score >= 1200 ? '⭐⭐' : '⭐';
  const crystalRow = '💎'.repeat(Math.min(5, Math.ceil(state.crystalsCollected / 4)));
  return [
    `🚀 Cosmic Dash - Arcade Run`,
    `Score: ${state.score} ${stars}`,
    `Crystals: ${state.crystalsCollected} ${crystalRow}`,
    `Near Misses: ${state.nearMissCount}`,
    `Time: ${Math.floor(state.elapsedSeconds)}s`,
    `🎮 gamepad.win/arcade`,
  ].join('\n');
}

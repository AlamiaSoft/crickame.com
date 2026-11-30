import { CosmicState } from './types';

export function calculateScore(state: CosmicState): number {
  return state.score;
}

export function generateShareGrid(state: CosmicState, options?: { url?: string }): string {
  const stars = state.score >= 14000 ? '⭐⭐⭐' : state.score >= 5000 ? '⭐⭐' : '⭐';
  const sectorsCleared = state.currentSector - (state.isVictory ? 0 : 1);
  const sectorIcons = '🪐'.repeat(Math.max(1, Math.min(5, sectorsCleared)));
  const crystalRow = '💎'.repeat(Math.min(5, Math.ceil(state.crystalsCollected / 5)));
  const shareUrl = options?.url ?? 'https://play.gamepad.win/cosmic-dash';

  return [
    `🚀 Cosmic Dash - GAMEPAD.win`,
    `Sector ${state.currentSector}/5 ${sectorIcons}`,
    `Score: ${state.score.toLocaleString()} ${stars}`,
    `Crystals: ${state.crystalsCollected} ${crystalRow}`,
    `Near Misses: ${state.nearMissCount}`,
    `Time: ${Math.floor(state.elapsedSeconds)}s`,
    `🎮 ${shareUrl}`,
  ].join('\n');
}

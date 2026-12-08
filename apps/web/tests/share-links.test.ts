import { describe, it, expect } from 'vitest';
import {
  buildDailyFlipShareText,
  buildFloodItShareText,
  buildGalaxyInvadersShareText,
  buildNumberStepsShareText,
  buildSweepItShareText,
  formatCircuitRunShareText,
  formatMergeRushShareGrid,
  generateCosmicDashShareGrid,
  generateDailyFlipPuzzle,
  generateShareGrid,
  RoomCodeGenerator,
  scoreDailyFlipState,
} from '@crickiq/game-engine';
import { getSiteUrl } from '../src/services/siteConfig';

const LEGACY_URL_RE = /(workers\.dev|pages\.dev|amr-shah|crickame\.com|\.html\b)/i;

function assertCanonicalGamepadUrl(text: string, expectedSubstring: string) {
  expect(text).toContain(expectedSubstring);
  expect(text).not.toMatch(LEGACY_URL_RE);
}

describe('Platform-Wide Canonical Share Links (gamepad.win / play.gamepad.win)', () => {
  it('getSiteUrl() defaults to https://play.gamepad.win and never leaks legacy hosts', () => {
    const url = getSiteUrl();
    expect(url).toBe('https://play.gamepad.win');
    expect(url).not.toMatch(LEGACY_URL_RE);
  });

  it('every game share builder emits clean play.gamepad.win links with zero legacy domains or .html paths', () => {
    // Daily Flip
    const dfPuzzle = generateDailyFlipPuzzle({ date: '2026-12-07', size: '4x4' });
    const dfState = {
      matchedPairIds: [],
      flippedIndices: [],
      flipsPerCard: {},
      moves: 8,
      status: 'won' as const,
      startedAt: 1000,
      completedAt: 12000,
    };
    const dfShare = buildDailyFlipShareText({
      puzzle: dfPuzzle,
      state: dfState,
      score: scoreDailyFlipState(dfState, dfPuzzle.pairs),
    });
    assertCanonicalGamepadUrl(dfShare, 'https://play.gamepad.win/puzzles/daily-flip');

    // Merge Rush
    const mrShare = formatMergeRushShareGrid({
      finalValue: 16,
      moveCount: 14,
      optimalMoves: 14,
      timeMs: 45000,
      hintsUsed: 0,
      difficulty: 'medium',
      dateStr: '2026-12-07',
    });
    assertCanonicalGamepadUrl(mrShare, 'https://play.gamepad.win/puzzles/merge-rush');

    // Circuit Run
    const crShare = formatCircuitRunShareText({
      seed: 101,
      level: 'medium',
      timeSeconds: 32,
      stars: 3,
      score: 900,
      hintsUsed: 0,
    });
    assertCanonicalGamepadUrl(crShare, 'https://play.gamepad.win/puzzles/circuit-run');

    // Cosmic Dash
    const cdShare = generateCosmicDashShareGrid({
      phase: 'VICTORY',
      score: 1200,
      sector: 5,
      crystals: 12,
      shields: 2,
      elapsedSeconds: 50,
      comboMultiplier: 3,
      comboTimer: 0,
      playerX: 0.5,
      playerY: 0.8,
      hazards: [],
      pickups: [],
      particles: [],
      invulnerableTimer: 0,
      sectorProgress: 1,
    } as any);
    assertCanonicalGamepadUrl(cdShare, 'https://play.gamepad.win/cosmic-dash');

    // Number Steps
    const nsShare = buildNumberStepsShareText(
      { moves: [{ op: '+', value: 4 }, { op: '+', value: 4 }] } as any,
      { reachedExact: true, movesUsed: 2, parMoves: 2, distance: 0, rawScore: 100, stars: 3 },
      { label: 'Daily 2026-12-07' }
    );
    assertCanonicalGamepadUrl(nsShare, 'https://play.gamepad.win/kids/number-steps');

    // FloodIt
    assertCanonicalGamepadUrl(
      buildFloodItShareText({ status: 'WON', turnsUsed: 15, maxTurns: 22, moveHistory: [0, 1, 2] } as any, 'Daily'),
      'https://play.gamepad.win/puzzles/floodit'
    );

    // SweepIt
    assertCanonicalGamepadUrl(
      buildSweepItShareText({ status: 'WON', elapsedSeconds: 42, safeTotal: 54, revealedSafe: 54 } as any, 'Daily'),
      'https://play.gamepad.win/puzzles/sweepit'
    );

    // Galaxy Invaders
    assertCanonicalGamepadUrl(
      buildGalaxyInvadersShareText({ wave: 5, inEndless: false, phase: 'VICTORY', score: 3400, lives: 3, kills: 42, maxCombo: 9 } as any),
      'https://play.gamepad.win/arcade/galaxy-invaders'
    );

    // Core Daily Share Grid
    const coreShare = generateShareGrid({
      puzzleIdOrNumber: 42,
      attempts: [{ isCorrect: true }],
      streakDays: 3,
    });
    assertCanonicalGamepadUrl(coreShare, 'https://play.gamepad.win');

    // Multiplayer Room Invitation
    const roomInvite = RoomCodeGenerator.createInvitation('r1', 'AB34XY', 'bhaabi', 'Bhaabi');
    assertCanonicalGamepadUrl(roomInvite.inviteUrl, 'https://play.gamepad.win/cards/bhaabi?join=AB34XY');
    assertCanonicalGamepadUrl(roomInvite.shareableText, 'https://play.gamepad.win/cards/bhaabi?join=AB34XY');
  });
});

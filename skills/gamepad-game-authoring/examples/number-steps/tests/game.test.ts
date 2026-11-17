import { describe, expect, it } from 'vitest';
import { gameAdapter, manifest } from '../src/adapter';
import type { GameContext } from '../src/contract/gamepad-contract-v1';
import {
  findShortestPath,
  generatePuzzle,
  toPublicChallenge,
} from '../src/domain/generator';
import { applyGameCommand, createInitialState } from '../src/domain/rules';
import { evaluateGameScore } from '../src/domain/scoring';
import type { NumberStepsConfig } from '../src/domain/types';
import {
  validateGameCompletion,
  validateGameState,
} from '../src/domain/validation';

const dummyContext: GameContext = {
  sessionId: 'test-session-123',
  playerId: 'player-test-456',
  challengeDate: '2026-11-17',
  now: '2026-11-17T12:00:00.000Z',
};

const fixedConfig: NumberStepsConfig = {
  id: 'test-puzzle',
  seed: 'test-seed-42',
  difficulty: 'easy',
  startNumber: 20,
  targetNumber: 35,
  stepValues: [2, 5, 10],
  maxMoves: 5,
  parMoves: 2, // 20 + 10 + 5 = 35
  solution: [
    { op: '+', value: 10 },
    { op: '+', value: 5 },
  ],
};

describe('Number Steps - Domain Rules & Immutability', () => {
  it('creates a valid initial state', () => {
    const state = createInitialState(fixedConfig);
    expect(state.currentValue).toBe(20);
    expect(state.startNumber).toBe(20);
    expect(state.targetNumber).toBe(35);
    expect(state.moves).toHaveLength(0);
    expect(state.status).toBe('playing');
    expect(state.bestDistance).toBe(15);
    expect(state.bestValue).toBe(20);
  });

  it('accepts legal addition and subtraction steps without mutating input state', () => {
    const s0 = createInitialState(fixedConfig);
    const r1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig);
    expect(r1.accepted).toBe(true);
    expect(r1.state.currentValue).toBe(30);
    expect(r1.state.bestDistance).toBe(5);
    // Input state s0 must remain untouched
    expect(s0.currentValue).toBe(20);
    expect(s0.moves).toHaveLength(0);

    // Subtract step
    const r2 = applyGameCommand(r1.state, { type: 'step', op: '-', value: 5 }, fixedConfig);
    expect(r2.accepted).toBe(true);
    expect(r2.state.currentValue).toBe(25);
    expect(r1.state.currentValue).toBe(30);
  });

  it('rejects illegal commands without mutating state', () => {
    const state = createInitialState(fixedConfig);

    // Negative result
    const smallConfig: NumberStepsConfig = { ...fixedConfig, startNumber: 3 };
    const sSmall = createInitialState(smallConfig);
    const rNeg = applyGameCommand(sSmall, { type: 'step', op: '-', value: 5 }, smallConfig);
    expect(rNeg.accepted).toBe(false);
    expect(rNeg.reason).toContain('cannot be negative');
    expect(sSmall.currentValue).toBe(3);

    // Step value not in allowed stepValues
    const rBadVal = applyGameCommand(state, { type: 'step', op: '+', value: 99 }, fixedConfig);
    expect(rBadVal.accepted).toBe(false);
    expect(rBadVal.reason).toContain('not in allowed steps');

    // Invalid operator
    const rBadOp = applyGameCommand(state, { type: 'step', op: '*' as any, value: 5 }, fixedConfig);
    expect(rBadOp.accepted).toBe(false);

    // Value exceeding 999
    const largeConfig: NumberStepsConfig = { ...fixedConfig, startNumber: 995, stepValues: [10] };
    const sLarge = createInitialState(largeConfig);
    const rOver = applyGameCommand(sLarge, { type: 'step', op: '+', value: 10 }, largeConfig);
    expect(rOver.accepted).toBe(false);
    expect(rOver.reason).toContain('cannot exceed 999');
  });

  it('handles undo correctly, updating current and best value', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const s2 = applyGameCommand(s1, { type: 'step', op: '+', value: 5 }, fixedConfig).state;
    expect(s2.currentValue).toBe(35);

    // Undo from playing state
    const s1_prime = createInitialState(fixedConfig);
    const step1 = applyGameCommand(s1_prime, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const step2 = applyGameCommand(step1, { type: 'step', op: '+', value: 2 }, fixedConfig).state;
    expect(step2.currentValue).toBe(32);

    const undoRes = applyGameCommand(step2, { type: 'undo' }, fixedConfig);
    expect(undoRes.accepted).toBe(true);
    expect(undoRes.state.currentValue).toBe(30);
    expect(undoRes.state.moves).toHaveLength(1);

    // Undo again to start
    const undoStart = applyGameCommand(undoRes.state, { type: 'undo' }, fixedConfig);
    expect(undoStart.accepted).toBe(true);
    expect(undoStart.state.currentValue).toBe(20);
    expect(undoStart.state.moves).toHaveLength(0);

    // Undo on empty history fails gracefully
    const undoEmpty = applyGameCommand(undoStart.state, { type: 'undo' }, fixedConfig);
    expect(undoEmpty.accepted).toBe(false);
    expect(undoEmpty.reason).toContain('Nothing to undo');
  });

  it('handles reset command properly', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const resetRes = applyGameCommand(s1, { type: 'reset' }, fixedConfig);
    expect(resetRes.accepted).toBe(true);
    expect(resetRes.state.currentValue).toBe(20);
    expect(resetRes.state.moves).toHaveLength(0);
  });

  it('completes game when reaching exact target or when moves are exhausted', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const s2 = applyGameCommand(s1, { type: 'step', op: '+', value: 5 }, fixedConfig);
    expect(s2.complete).toBe(true);
    expect(s2.state.status).toBe('finished');
    expect(s2.state.finishedBy).toBe('exact');

    // Reject commands on finished game
    const postCmd = applyGameCommand(s2.state, { type: 'step', op: '+', value: 2 }, fixedConfig);
    expect(postCmd.accepted).toBe(false);
    expect(postCmd.reason).toContain('already finished');
  });

  it('allows manual submit for partial progress', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const subRes = applyGameCommand(s1, { type: 'submit' }, fixedConfig);
    expect(subRes.accepted).toBe(true);
    expect(subRes.complete).toBe(true);
    expect(subRes.state.status).toBe('finished');
    expect(subRes.state.finishedBy).toBe('submit');
  });
});

describe('Number Steps - Validation & Integrity', () => {
  it('validates in-progress state correctly', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    expect(validateGameState(s1, fixedConfig).valid).toBe(true);

    // Tampered state: mismatched startNumber
    const tampered = { ...s1, startNumber: 99 };
    const res = validateGameState(tampered, fixedConfig);
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toContain('startNumber mismatch');
  });

  it('validates step replay and detects tampered move values', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;

    // Tamper the move history trace
    const tamperedMoves = [
      { id: 1, op: '+' as const, value: 10, before: 20, after: 999 }, // tampered after
    ];
    const tamperedState = { ...s1, moves: tamperedMoves };
    const res = validateGameState(tamperedState, fixedConfig);
    expect(res.valid).toBe(false);
  });

  it('validates terminal completion against canonical config', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const s2 = applyGameCommand(s1, { type: 'step', op: '+', value: 5 }, fixedConfig).state;

    expect(validateGameCompletion(s2, fixedConfig).valid).toBe(true);

    // False completion claim
    const falseComplete = { ...s1, status: 'finished' as const, finishedBy: 'exact' as const };
    const check = validateGameCompletion(falseComplete, fixedConfig);
    expect(check.valid).toBe(false);
    expect(check.errors.some((e) => e.includes('does not equal target'))).toBe(true);
  });
});

describe('Number Steps - Scoring System', () => {
  it('awards 1,000 points and 3 stars for matching par', () => {
    const s0 = createInitialState(fixedConfig);
    const s1 = applyGameCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig).state;
    const s2 = applyGameCommand(s1, { type: 'step', op: '+', value: 5 }, fixedConfig).state;
    const score = evaluateGameScore(s2, fixedConfig);

    expect(score.rawScore).toBe(1000);
    expect(score.stars).toBe(3);
    expect(score.reachedExact).toBe(true);
    expect(score.movesUsed).toBe(2);
  });

  it('penalizes extra moves beyond par and grants partial score for submitted distance', () => {
    // 4 moves instead of par 2: penalty -200 => 800
    const longMovesState = {
      ...createInitialState(fixedConfig),
      bestValue: 35,
      currentValue: 35,
      moves: [
        { id: 1, op: '+' as const, value: 5, before: 20, after: 25 },
        { id: 2, op: '+' as const, value: 2, before: 25, after: 27 },
        { id: 3, op: '-' as const, value: 2, before: 27, after: 25 },
        { id: 4, op: '+' as const, value: 10, before: 25, after: 35 },
      ],
      status: 'finished' as const,
      finishedBy: 'exact' as const,
    };
    const score = evaluateGameScore(longMovesState, fixedConfig);
    expect(score.rawScore).toBe(800);
    expect(score.stars).toBe(2);

    // Submitted with distance = 2 (off by 2) => 1000 - 200 = 800, capped at 600
    const partialState = {
      ...createInitialState(fixedConfig),
      bestValue: 33,
      currentValue: 33,
      moves: [{ id: 1, op: '+' as const, value: 10, before: 20, after: 30 }],
      status: 'finished' as const,
      finishedBy: 'submit' as const,
    };
    const partScore = evaluateGameScore(partialState, fixedConfig);
    expect(partScore.rawScore).toBe(600);
    expect(partScore.reachedExact).toBe(false);
  });
});

describe('Number Steps - Deterministic Generator & BFS Solver', () => {
  it('solves shortest path via BFS accurately', () => {
    const res = findShortestPath(10, 24, [3, 7]);
    expect(res).not.toBeNull();
    expect(res?.reachable).toBe(true);
    expect(res?.parMoves).toBe(2); // 10 + 7 + 7 = 24
  });

  it('generates deterministic puzzles for a given seed across easy, medium, hard', () => {
    const pEasy1 = generatePuzzle({ seed: 'daily-2026-11-17', difficulty: 'easy' });
    const pEasy2 = generatePuzzle({ seed: 'daily-2026-11-17', difficulty: 'easy' });
    expect(pEasy1.targetNumber).toBe(pEasy2.targetNumber);
    expect(pEasy1.startNumber).toBe(pEasy2.startNumber);
    expect(pEasy1.stepValues).toEqual(pEasy2.stepValues);
    expect(pEasy1.parMoves).toBe(pEasy2.parMoves);

    const pMed = generatePuzzle({ seed: 'daily-2026-11-17', difficulty: 'medium' });
    expect(pMed.difficulty).toBe('medium');
    expect(pMed.parMoves).toBeGreaterThanOrEqual(4);

    const pHard = generatePuzzle({ seed: 'daily-2026-11-17', difficulty: 'hard' });
    expect(pHard.difficulty).toBe('hard');
    expect(pHard.parMoves).toBeGreaterThanOrEqual(6);
  });

  it('hides private solution data in public challenge projection', () => {
    const config = generatePuzzle({ seed: 'secret-test', difficulty: 'medium' });
    expect(config.solution).toBeDefined();
    expect(config.solution?.length).toBeGreaterThan(0);

    const publicChallenge = toPublicChallenge(config);
    expect(publicChallenge).not.toHaveProperty('solution');
    expect(JSON.stringify(publicChallenge)).not.toContain('solution');
  });
});

describe('Number Steps - Contract v1 Adapter Conformance', () => {
  it('conforms to GameAdapter interface and manifest', () => {
    expect(gameAdapter.manifest.id).toBe('number-steps');
    expect(gameAdapter.manifest.contractVersion).toBe(1);
    expect(gameAdapter.manifest.status).toBe('draft');
    expect(manifest.difficulty).toEqual(['easy', 'medium', 'hard']);

    const s0 = gameAdapter.createInitialState(fixedConfig, dummyContext);
    expect(s0.currentValue).toBe(20);

    const t1 = gameAdapter.applyCommand(s0, { type: 'step', op: '+', value: 10 }, fixedConfig, dummyContext);
    expect(t1.accepted).toBe(true);
    expect(t1.complete).toBe(false);

    const t2 = gameAdapter.applyCommand(t1.state, { type: 'step', op: '+', value: 5 }, fixedConfig, dummyContext);
    expect(t2.accepted).toBe(true);
    expect(t2.complete).toBe(true);

    const progCheck = gameAdapter.validateProgress!(t1.state, fixedConfig, dummyContext);
    expect(progCheck.valid).toBe(true);

    const compCheck = gameAdapter.validateCompletion(t2.state, fixedConfig, dummyContext);
    expect(compCheck.valid).toBe(true);

    const score = gameAdapter.calculateScore(t2.state, fixedConfig, dummyContext);
    expect(score).toBe(1000);
  });
});

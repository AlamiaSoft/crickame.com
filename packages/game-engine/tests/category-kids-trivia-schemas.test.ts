import { describe, it, expect } from 'vitest';
import {
  calculateKidsStars,
  calculateSkillMastery,
  validateKidsActivity,
  KidsCategoryEngine
} from '../src/categories/kids';
import {
  TriviaCategoryEngine
} from '../src/categories/trivia';
import {
  CategorySchemaRegistry,
  CardCategorySchema,
  PuzzleCategorySchema,
  KidsCategorySchema,
  TriviaCategorySchema
} from '../src/categories/schemas';
import {
  createDefaultCategoryEngineRegistry
} from '../src/categories/category-registry';
import {
  CARD_STARTER_MANIFEST,
  PUZZLE_STARTER_MANIFEST,
  KIDS_STARTER_MANIFEST,
  TRIVIA_STARTER_MANIFEST
} from '../src/categories/templates';

describe('Kids, Trivia, Schemas & Starter Templates (P9-08 - P9-12)', () => {
  describe('Kids Category Engine & Objectives (P9-08, P9-09)', () => {
    it('awards positive reinforcement stars (1-3 stars, never 0)', () => {
      expect(calculateKidsStars(1).stars).toBe(3);
      expect(calculateKidsStars(2).stars).toBe(2);
      expect(calculateKidsStars(3).stars).toBe(2);
      expect(calculateKidsStars(10).stars).toBe(1);
    });

    it('aggregates skill mastery across objectives', () => {
      const records = [
        { objective: 'numeracy' as const, stars: 3 },
        { objective: 'numeracy' as const, stars: 3 },
        { objective: 'literacy' as const, stars: 2 }
      ];

      const mastery = calculateSkillMastery(records);
      expect(mastery.numeracy.totalStars).toBe(6);
      expect(mastery.numeracy.masteryPercent).toBe(100);
      expect(mastery.literacy.masteryPercent).toBe(67);
      expect(mastery.spatial.masteryPercent).toBe(0);
    });

    it('generates and verifies parent-gate arithmetic challenge', () => {
      const engine = new KidsCategoryEngine();
      const challenge = engine.generateParentGate();

      expect(challenge.question).toContain('Parent Gate');
      expect(typeof challenge.expectedAnswer).toBe('number');

      expect(engine.verifyParentGate(challenge, challenge.expectedAnswer)).toBe(true);
      expect(engine.verifyParentGate(challenge, challenge.expectedAnswer + 1)).toBe(false);
    });

    it('manages Kids engine level progression and celebration', () => {
      const engine = new KidsCategoryEngine();
      const state = engine.createInitialState({ maxLevels: 2 });

      // Play level 1
      const { nextState: state1, events: events1 } = engine.reduce(
        state,
        { type: 'SELECT_ITEM', itemId: 'target-correct-1' }
      );

      expect(state1.isLevelCompleted).toBe(true);
      expect(events1.some((e) => e.type === 'LEVEL_COMPLETED')).toBe(true);

      // Advance to level 2
      const { nextState: state2 } = engine.reduce(state1, { type: 'NEXT_LEVEL' });
      expect(state2.currentLevel).toBe(2);
      expect(state2.isLevelCompleted).toBe(false);

      // Complete level 2 (max levels reached -> celebration!)
      const { nextState: stateFinal, events: eventsFinal } = engine.reduce(
        state2,
        { type: 'SELECT_ITEM', itemId: 'target-correct-2' }
      );

      expect(stateFinal.isLevelCompleted).toBe(true);
      expect(eventsFinal.some((e) => e.type === 'SESSION_CELEBRATION')).toBe(true);
    });
  });

  describe('Trivia Category Engine (P9-10)', () => {
    it('manages timed trivia round and awards fast-finger bonus', () => {
      const engine = new TriviaCategoryEngine();
      const state = engine.createInitialState({
        matchId: 'trivia-test',
        questions: [
          {
            id: 'q1',
            prompt: 'Test Question?',
            options: ['A', 'B', 'C', 'D'],
            correctIndex: 2,
            timeLimitSeconds: 10,
            category: 'sports',
            difficulty: 'easy'
          }
        ]
      });

      expect(state.currentRound).toBeDefined();
      expect(state.currentRound?.roundNumber).toBe(1);

      // Masked client projection must hide correct answer!
      const masked = engine.maskTriviaStateForSeat(state, 0);
      expect(masked.currentRound?.question.correctIndex).toBeUndefined();
      expect(masked.currentRound?.question.prompt).toBe('Test Question?');

      // Submit correct answer fast (within 2 seconds)
      const submitTime = state.currentRound!.startedAt + 1500;
      const { nextState: stateAfterAnswer, events } = engine.reduce(
        state,
        { type: 'SUBMIT_ANSWER', optionIndex: 2, clientTimestamp: submitTime },
        0
      );

      expect(events[0].type).toBe('ANSWER_RECEIVED');
      // 100 base + 50 fast-finger bonus = 150 points
      expect(stateAfterAnswer.scores[0]).toBe(150);
      expect(stateAfterAnswer.streaks[0]).toBe(1);
    });
  });

  describe('Category Configuration Schemas (P9-11)', () => {
    it('validates card category configs', () => {
      const validRes = CategorySchemaRegistry.validateCategoryConfig('cards', {
        deckType: 'standard_52',
        turnDirection: 'clockwise'
      });
      expect(validRes.valid).toBe(true);

      const invalidRes = CategorySchemaRegistry.validateCategoryConfig('cards', {
        deckType: 'invalid_deck_type',
        cardsPerPlayer: 100
      });
      expect(invalidRes.valid).toBe(false);
      expect(invalidRes.errors.length).toBeGreaterThanOrEqual(2);
    });

    it('validates puzzle category configs', () => {
      const validRes = CategorySchemaRegistry.validateCategoryConfig('puzzles', {
        maxMoves: 25,
        difficulty: 'hard'
      });
      expect(validRes.valid).toBe(true);

      const invalidRes = CategorySchemaRegistry.validateCategoryConfig('puzzles', {
        difficulty: 'impossible'
      });
      expect(invalidRes.valid).toBe(false);
    });

    it('validates kids category configs', () => {
      const validRes = CategorySchemaRegistry.validateCategoryConfig('kids', {
        ageBand: '4-6',
        guardianPolicy: { timeLimitMinutes: 20 }
      });
      expect(validRes.valid).toBe(true);

      const invalidRes = CategorySchemaRegistry.validateCategoryConfig('kids', {
        ageBand: 'adult'
      });
      expect(invalidRes.valid).toBe(false);
    });
  });

  describe('Starter Templates & Default Registry (P9-12)', () => {
    it('provides valid starter manifests that pass category engine validation', () => {
      const registry = createDefaultCategoryEngineRegistry();
      expect(registry.list()).toHaveLength(4);

      // Card starter manifest
      const cardVal = registry.validateGameManifest(CARD_STARTER_MANIFEST);
      expect(cardVal.valid).toBe(true);

      // Puzzle starter manifest
      const puzzleVal = registry.validateGameManifest(PUZZLE_STARTER_MANIFEST);
      expect(puzzleVal.valid).toBe(true);

      // Kids starter manifest
      const kidsVal = registry.validateGameManifest(KIDS_STARTER_MANIFEST);
      expect(kidsVal.valid).toBe(true);

      // Trivia starter manifest
      const triviaVal = registry.validateGameManifest(TRIVIA_STARTER_MANIFEST);
      expect(triviaVal.valid).toBe(true);
    });
  });
});

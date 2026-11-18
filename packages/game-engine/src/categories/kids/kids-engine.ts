/**
 * GamePad Kids Category Engine Implementation (P9-08, P9-09)
 * Extends BaseCategoryEngine with age-band policies, guardian controls, and child-safe mechanics.
 */

import { BaseCategoryEngine } from '../category-engine-base';
import { calculateKidsStars } from './kids-contracts';
import type {
  KidsEngineState,
  KidsCommand,
  KidsEvent,
  CategoryEngineId,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  GameCategory,
  GameManifest,
  KidsCategoryConfig,
  KidsAgeBand
} from '@crickiq/shared';

export interface ParentGateChallenge {
  question: string;
  expectedAnswer: number;
}

export class KidsCategoryEngine extends BaseCategoryEngine<
  KidsEngineState,
  KidsCommand,
  KidsEvent
> {
  readonly id: CategoryEngineId = 'kids';
  readonly category: GameCategory = 'kids';
  readonly displayName = 'GamePad Kids Category Engine';
  readonly version = '1.0.0';
  readonly supportedGdkVersion = '1.0.0';
  readonly capabilities: readonly string[] = [
    'age_band_adaptation',
    'positive_reinforcement',
    'parent_gate',
    'guardian_policy',
    'audio_prompts',
    'zero_monetization_safety'
  ] as const;

  protected override onValidateManifest(
    manifest: GameManifest,
    errors: string[],
    _warnings: string[]
  ): void {
    if (manifest.category !== 'kids') {
      errors.push("Manifest category must be 'kids'.");
    }
  }

  createInitialState(configInput?: unknown): KidsEngineState {
    const config = (configInput ?? {}) as KidsCategoryConfig & {
      gameType?: KidsEngineState['gameType'];
      maxLevels?: number;
      audioPromptUrl?: string;
      items?: unknown[];
    };

    const ageBand: KidsAgeBand = config.ageBand ?? '7-9';

    return {
      ageBand,
      gameType: config.gameType ?? 'color_match',
      currentLevel: 1,
      maxLevels: config.maxLevels ?? 5,
      starsAwarded: 0,
      attemptsUsed: 0,
      audioPromptUrl: config.audioPromptUrl,
      isLevelCompleted: false,
      items: config.items ?? [],
      guardianPolicy: config.guardianPolicy ?? {
        timeLimitMinutes: 30,
        soundEnabled: true,
        requireParentGate: true,
        preventExternalLinks: true
      },
      masteryScore: 0
    };
  }

  validateCommand(
    state: KidsEngineState,
    command: KidsCommand,
    _actorSeatIndex = 0
  ): CategoryCommandValidationResult {
    switch (command.type) {
      case 'SELECT_ITEM': {
        if (!command.itemId) {
          return {
            valid: false,
            error: 'Item id cannot be empty.',
            code: 'ERR_INVALID_ITEM_ID'
          };
        }
        return { valid: true };
      }

      case 'DRAG_ITEM': {
        if (!command.sourceId || !command.targetId) {
          return {
            valid: false,
            error: 'Source and target IDs are required for drag operation.',
            code: 'ERR_INVALID_DRAG_TARGETS'
          };
        }
        return { valid: true };
      }

      case 'REPLAY_AUDIO': {
        if (!state.audioPromptUrl) {
          return {
            valid: false,
            error: 'No audio prompt URL configured for this level.',
            code: 'ERR_NO_AUDIO_PROMPT'
          };
        }
        return { valid: true };
      }

      case 'NEXT_LEVEL': {
        if (!state.isLevelCompleted) {
          return {
            valid: false,
            error: 'Cannot proceed to next level before completing current level.',
            code: 'ERR_LEVEL_INCOMPLETE'
          };
        }
        return { valid: true };
      }

      default:
        return {
          valid: false,
          error: `Unknown command type: ${(command as { type: string }).type}`,
          code: 'ERR_UNKNOWN_COMMAND'
        };
    }
  }

  reduce(
    state: KidsEngineState,
    command: KidsCommand,
    _actorSeatIndex = 0
  ): CategoryReduceResult<KidsEngineState, KidsEvent> {
    const events: KidsEvent[] = [];

    switch (command.type) {
      case 'SELECT_ITEM': {
        const newAttempts = state.attemptsUsed + 1;
        // In simple items model, check if itemId starts with 'correct' or has match
        const isCorrect = command.itemId.includes('correct') || command.itemId === 'target';

        events.push({
          type: 'ITEM_SELECTED',
          itemId: command.itemId,
          isCorrect
        });

        if (isCorrect) {
          const starResult = calculateKidsStars(newAttempts);
          const newTotalStars = state.starsAwarded + starResult.stars;

          events.push({
            type: 'LEVEL_COMPLETED',
            level: state.currentLevel,
            stars: starResult.stars
          });

          if (state.currentLevel >= state.maxLevels) {
            events.push({
              type: 'SESSION_CELEBRATION',
              totalStars: newTotalStars
            });
          }

          const nextState: KidsEngineState = {
            ...state,
            attemptsUsed: newAttempts,
            starsAwarded: newTotalStars,
            isLevelCompleted: true
          };

          return { nextState, events };
        }

        const nextState: KidsEngineState = {
          ...state,
          attemptsUsed: newAttempts
        };

        return { nextState, events };
      }

      case 'NEXT_LEVEL': {
        const nextLevel = Math.min(state.currentLevel + 1, state.maxLevels);
        const nextState: KidsEngineState = {
          ...state,
          currentLevel: nextLevel,
          attemptsUsed: 0,
          isLevelCompleted: false
        };

        return { nextState, events };
      }

      case 'REPLAY_AUDIO': {
        if (state.audioPromptUrl) {
          events.push({
            type: 'AUDIO_PLAYED',
            promptUrl: state.audioPromptUrl
          });
        }
        return { nextState: state, events };
      }

      default:
        return { nextState: state, events };
    }
  }

  /**
   * Generates an arithmetic parent-gate challenge (e.g., "7 + 5 = ?")
   * to protect adult sections or external settings from young children.
   */
  generateParentGate(): ParentGateChallenge {
    const a = Math.floor(Math.random() * 8) + 4; // 4 to 11
    const b = Math.floor(Math.random() * 8) + 3; // 3 to 10
    return {
      question: `Parent Gate: What is ${a} + ${b}?`,
      expectedAnswer: a + b
    };
  }

  /**
   * Verifies response to a parent-gate challenge.
   */
  verifyParentGate(challenge: ParentGateChallenge, answer: number): boolean {
    return challenge.expectedAnswer === answer;
  }
}

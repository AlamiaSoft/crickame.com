/**
 * GamePad Trivia Category Engine Implementation (P9-10)
 * Extends BaseCategoryEngine with timed question rounds, fast-finger bonuses, and answer secrecy.
 */

import { BaseCategoryEngine } from '../category-engine-base';
import type {
  TriviaEngineState,
  TriviaCommand,
  TriviaEvent,
  CategoryEngineId,
  CategoryCommandValidationResult,
  CategoryReduceResult,
  GameCategory,
  GameManifest,
  TriviaCategoryConfig,
  TriviaQuestion,
  TriviaRound,
  TriviaPlayerAnswer
} from '@crickiq/shared';

export interface MaskedTriviaRound {
  roundNumber: number;
  question: {
    id: string;
    prompt: string;
    options: string[];
    timeLimitSeconds: number;
    category: string;
    difficulty: string;
    mediaUrl?: string;
    // Note: correctIndex and explanation strictly hidden when not revealed!
    correctIndex?: number;
    explanation?: string;
  };
  hasAnswered: boolean;
  isRevealed: boolean;
  endsAt: number;
}

export class TriviaCategoryEngine extends BaseCategoryEngine<
  TriviaEngineState,
  TriviaCommand,
  TriviaEvent
> {
  readonly id: CategoryEngineId = 'trivia';
  readonly category: GameCategory = 'trivia';
  readonly displayName = 'GamePad Trivia Category Engine';
  readonly version = '1.0.0';
  readonly supportedGdkVersion = '1.0.0';
  readonly capabilities: readonly string[] = [
    'timed_rounds',
    'fast_finger_bonus',
    'streak_multiplier',
    'client_secrecy_projection',
    'explanation_reveals'
  ] as const;

  protected override onValidateManifest(
    manifest: GameManifest,
    errors: string[],
    _warnings: string[]
  ): void {
    if (manifest.category !== 'trivia') {
      errors.push("Manifest category must be 'trivia'.");
    }
  }

  createInitialState(configInput?: unknown): TriviaEngineState {
    const config = (configInput ?? {}) as TriviaCategoryConfig & {
      matchId?: string;
      questions?: TriviaQuestion[];
    };

    const questions: TriviaQuestion[] = config.questions ?? [
      {
        id: 'q-1',
        prompt: 'Which bowler took 8 wickets in a single innings at Lord’s in 1982?',
        options: ['Ian Botham', 'Bob Willis', 'Kapil Dev', 'Imran Khan'],
        correctIndex: 1,
        explanation: 'Bob Willis took 8 for 43 in 1982.',
        timeLimitSeconds: 15,
        category: 'cricket',
        difficulty: 'medium'
      }
    ];

    const firstQuestion = questions[0];
    const initialRound: TriviaRound | undefined =
      firstQuestion
        ? {
            roundNumber: 1,
            question: firstQuestion,
            answers: {},
            isRevealed: false,
            startedAt: Date.now(),
            endsAt: Date.now() + (firstQuestion.timeLimitSeconds ?? 15) * 1000
          }
        : undefined;

    return {
      matchId: config.matchId ?? `trivia-${Date.now()}`,
      questions,
      currentRoundIndex: 0,
      currentRound: initialRound,
      scores: {},
      streaks: {},
      isCompleted: false,
      config: {
        questionsPerMatch: config.questionsPerMatch ?? questions.length,
        defaultTimeLimitSeconds: config.defaultTimeLimitSeconds ?? 15,
        enableStreakBonus: config.enableStreakBonus ?? true,
        fastFingerBonus: config.fastFingerBonus ?? true
      }
    };
  }

  validateCommand(
    state: TriviaEngineState,
    command: TriviaCommand,
    actorSeatIndex = 0
  ): CategoryCommandValidationResult {
    if (state.isCompleted) {
      return {
        valid: false,
        error: 'Trivia match has concluded.',
        code: 'ERR_MATCH_COMPLETED'
      };
    }

    if (!state.currentRound) {
      return {
        valid: false,
        error: 'No active trivia round currently in progress.',
        code: 'ERR_NO_ACTIVE_ROUND'
      };
    }

    switch (command.type) {
      case 'SUBMIT_ANSWER': {
        if (state.currentRound.isRevealed) {
          return {
            valid: false,
            error: 'Round answer has already been revealed. No more submissions allowed.',
            code: 'ERR_ROUND_REVEALED'
          };
        }

        if (state.currentRound.answers[actorSeatIndex] !== undefined) {
          return {
            valid: false,
            error: 'Player has already submitted an answer for this round.',
            code: 'ERR_ALREADY_ANSWERED'
          };
        }

        const maxOption = state.currentRound.question.options.length - 1;
        if (command.optionIndex < 0 || command.optionIndex > maxOption) {
          return {
            valid: false,
            error: `Option index ${command.optionIndex} is out of bounds (0-${maxOption}).`,
            code: 'ERR_INVALID_OPTION'
          };
        }

        return { valid: true };
      }

      case 'NEXT_QUESTION': {
        if (!state.currentRound.isRevealed) {
          return {
            valid: false,
            error: 'Cannot advance to next question before current round is revealed.',
            code: 'ERR_ROUND_NOT_REVEALED'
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
    state: TriviaEngineState,
    command: TriviaCommand,
    actorSeatIndex = 0
  ): CategoryReduceResult<TriviaEngineState, TriviaEvent> {
    const events: TriviaEvent[] = [];

    switch (command.type) {
      case 'SUBMIT_ANSWER': {
        const round = state.currentRound!;
        const now = command.clientTimestamp ?? Date.now();
        const responseTimeMs = Math.max(0, now - round.startedAt);
        const isCorrect = command.optionIndex === round.question.correctIndex;

        // Calculate points
        let points = 0;
        let currentStreak = state.streaks[actorSeatIndex] ?? 0;

        if (isCorrect) {
          currentStreak += 1;
          const basePoints = 100;
          const isFast = state.config.fastFingerBonus && responseTimeMs <= 5000;
          const fastBonus = isFast ? 50 : 0;
          const streakMultiplier = state.config.enableStreakBonus
            ? currentStreak >= 3 ? 1.5 : currentStreak >= 2 ? 1.2 : 1.0
            : 1.0;

          points = Math.round((basePoints + fastBonus) * streakMultiplier);
        } else {
          currentStreak = 0;
        }

        const playerAnswer: TriviaPlayerAnswer = {
          seatIndex: actorSeatIndex,
          selectedIndex: command.optionIndex,
          answeredAtTimestamp: now,
          responseTimeMs,
          isCorrect,
          pointsAwarded: points
        };

        const updatedAnswers = {
          ...round.answers,
          [actorSeatIndex]: playerAnswer
        };

        const updatedScores = {
          ...state.scores,
          [actorSeatIndex]: (state.scores[actorSeatIndex] ?? 0) + points
        };

        const updatedStreaks = {
          ...state.streaks,
          [actorSeatIndex]: currentStreak
        };

        events.push({
          type: 'ANSWER_RECEIVED',
          seatIndex: actorSeatIndex
        });

        const nextRound: TriviaRound = {
          ...round,
          answers: updatedAnswers
        };

        const nextState: TriviaEngineState = {
          ...state,
          currentRound: nextRound,
          scores: updatedScores,
          streaks: updatedStreaks
        };

        return { nextState, events };
      }

      case 'NEXT_QUESTION': {
        const nextIndex = state.currentRoundIndex + 1;
        if (nextIndex >= state.questions.length) {
          // Finished all questions
          const scores = state.scores;
          let highestScore = -1;
          let winnerSeat: number | undefined = undefined;

          for (const [seatStr, score] of Object.entries(scores)) {
            if (score > highestScore) {
              highestScore = score;
              winnerSeat = Number(seatStr);
            }
          }

          events.push({
            type: 'MATCH_FINISHED',
            finalScores: scores,
            winnerSeatIndex: winnerSeat
          });

          return {
            nextState: {
              ...state,
              currentRoundIndex: nextIndex,
              currentRound: undefined,
              isCompleted: true
            },
            events
          };
        }

        const nextQuestion = state.questions[nextIndex]!;
        const newRound: TriviaRound = {
          roundNumber: nextIndex + 1,
          question: nextQuestion,
          answers: {},
          isRevealed: false,
          startedAt: Date.now(),
          endsAt: Date.now() + (nextQuestion.timeLimitSeconds ?? 15) * 1000
        };

        events.push({
          type: 'ROUND_STARTED',
          roundNumber: newRound.roundNumber,
          questionPrompt: nextQuestion.prompt,
          options: nextQuestion.options,
          timeLimitSeconds: nextQuestion.timeLimitSeconds
        });

        return {
          nextState: {
            ...state,
            currentRoundIndex: nextIndex,
            currentRound: newRound
          },
          events
        };
      }

      default:
        return { nextState: state, events };
    }
  }

  /**
   * Masks authoritative trivia state for a specific client seat:
   * Hides the correct answer index and explanation until round.isRevealed is true!
   */
  maskTriviaStateForSeat(state: TriviaEngineState, seatIndex: number): {
    matchId: string;
    currentRound?: MaskedTriviaRound;
    myScore: number;
    myStreak: number;
    isCompleted: boolean;
  } {
    const round = state.currentRound;
    let maskedRound: MaskedTriviaRound | undefined = undefined;

    if (round) {
      const isRevealed = round.isRevealed;
      maskedRound = {
        roundNumber: round.roundNumber,
        question: {
          id: round.question.id,
          prompt: round.question.prompt,
          options: [...round.question.options],
          timeLimitSeconds: round.question.timeLimitSeconds,
          category: round.question.category,
          difficulty: round.question.difficulty,
          mediaUrl: round.question.mediaUrl,
          correctIndex: isRevealed ? round.question.correctIndex : undefined,
          explanation: isRevealed ? round.question.explanation : undefined
        },
        hasAnswered: round.answers[seatIndex] !== undefined,
        isRevealed,
        endsAt: round.endsAt
      };
    }

    return {
      matchId: state.matchId,
      currentRound: maskedRound,
      myScore: state.scores[seatIndex] ?? 0,
      myStreak: state.streaks[seatIndex] ?? 0,
      isCompleted: state.isCompleted
    };
  }
}

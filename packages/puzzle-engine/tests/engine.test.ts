import { describe, it, expect } from 'vitest';
import {
  BaseEntity,
  PuzzleTemplate,
  validateDraftPuzzle,
  getMissingDates,
  generateReplenishmentBatch
} from '../src';

describe('Puzzle Engine: Validator & Replenisher', () => {
  const mockEntity: BaseEntity = {
    id: 'entity_wasim_akram',
    name: 'Wasim Akram',
    aliases: ['wasim', 'akram', 'sultan of swing'],
    category: 'bowler',
    difficulty: 'medium',
    attributes: {
      caps: 104,
      wickets: 414,
      role: 'Left-arm fast bowler',
      debutYear: 1985
    }
  };

  const mockTemplate: PuzzleTemplate = {
    id: 'template_bowler_career',
    name: 'Bowler Career Feats',
    category: 'bowler',
    generate: (entity) => ({
      entityId: entity.id,
      category: entity.category,
      difficulty: entity.difficulty,
      question: `I took ${entity.attributes.wickets} Test wickets as a legendary ${entity.attributes.role}.`,
      correctAnswer: entity.name,
      acceptedVariants: entity.aliases,
      progressiveHints: [
        { order: 1, text: `I made my Test debut in the year ${entity.attributes.debutYear}.` },
        { order: 2, text: `I played exactly ${entity.attributes.caps} Test matches.` },
        { order: 3, text: `I mastered the lethal art of reverse swing.` },
        { order: 4, text: `I took two wickets in two balls in the 1992 World Cup Final.` },
        { order: 5, text: `My famous nickname is 'The Sultan of Swing'.` }
      ],
      explanation: `${entity.name} is one of the greatest left-arm bowlers in cricket history.`,
      sourceNotes: 'Wisden Cricketers of the Century'
    })
  };

  it('validates a well-formed puzzle draft', () => {
    const draft = mockTemplate.generate(mockEntity)!;
    const report = validateDraftPuzzle(draft, [mockEntity]);
    expect(report.isValid).toBe(true);
    expect(report.errors).toHaveLength(0);
  });

  it('detects missing hints or short questions', () => {
    const invalidDraft = {
      entityId: 'e1',
      category: 'bowler' as const,
      difficulty: 'easy' as const,
      question: 'Short',
      correctAnswer: 'Player',
      acceptedVariants: ['player'],
      progressiveHints: [{ order: 1, text: 'Only one hint' }],
      explanation: 'Explanation',
      sourceNotes: 'Source'
    };

    const report = validateDraftPuzzle(invalidDraft, []);
    expect(report.isValid).toBe(false);
    expect(report.errors.length).toBeGreaterThan(0);
  });

  it('detects missing dates in scheduling horizon', () => {
    const existing = ['2026-11-12', '2026-11-13', '2026-11-15'];
    const missing = getMissingDates(existing, '2026-11-12', 4);
    expect(missing).toEqual(['2026-11-14']);
  });

  it('automatically replenishes missing puzzle dates from templates and entities', () => {
    const newPuzzles = generateReplenishmentBatch(
      [mockEntity],
      [mockTemplate],
      [],
      ['2026-11-14']
    );

    expect(newPuzzles).toHaveLength(1);
    expect(newPuzzles[0]!.scheduled_date).toBe('2026-11-14');
    expect(newPuzzles[0]!.correct_answer).toBe('Wasim Akram');
  });
});

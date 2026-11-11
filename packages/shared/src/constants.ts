export const MAX_ATTEMPTS = 6;
export const MAX_HINTS = 5;

export const PUZZLE_CATEGORIES = [
  'cricketer',
  'bowler',
  'match',
  'record',
  'pvp',
  'moment',
  'team'
] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  cricketer: 'Guess the Cricketer',
  bowler: 'Guess the Bowler',
  match: 'Identify the Match',
  record: 'Cricket Records',
  pvp: 'Player vs Player',
  moment: 'Historic Cricket Moment',
  team: 'Guess the Team'
};

export const BASE_SCORE_BY_ATTEMPT: Record<number, number> = {
  1: 600,
  2: 500,
  3: 400,
  4: 300,
  5: 200,
  6: 100
};

/**
 * Normalizes text for fair, case-insensitive, punctuation-agnostic cricket trivia matching.
 * Handles diacritics/accents, hyphens, and multiple spaces.
 */
export function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacritics
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '') // remove punctuation/symbols
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Calculates Levenshtein distance between two strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
    }
  }

  return dp[m]![n]!;
}

/**
 * Checks whether a player's guess matches the canonical answer or any accepted variants.
 * Permits 1 typo for strings >= 7 chars if edit distance is 1.
 */
export function isGuessCorrect(
  guess: string,
  correctAnswer: string,
  acceptedVariants: string[] = []
): boolean {
  const normalizedGuess = normalizeText(guess);
  if (!normalizedGuess) return false;

  const allTargets = [correctAnswer, ...acceptedVariants]
    .map(normalizeText)
    .filter(Boolean);

  for (const target of allTargets) {
    if (normalizedGuess === target) {
      return true;
    }
    // Allow 1 typo for longer names (e.g., "Muralitharan" vs "Muralitharn")
    if (target.length >= 7 && Math.abs(normalizedGuess.length - target.length) <= 1) {
      if (levenshteinDistance(normalizedGuess, target) <= 1) {
        return true;
      }
    }
  }

  return false;
}

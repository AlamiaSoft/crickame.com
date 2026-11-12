/**
 * Normalizes text for fair, case-insensitive, punctuation-agnostic cricket trivia matching.
 * Handles:
 * - Diacritics and accents (Latin)
 * - Urdu / Nastaliq / Arabic diacritics (tashkeel), character normalization (alif, yeh, kaf, heh)
 * - Hindi / Devanagari nuktas, anusvara, and virama variants
 * - Punctuation, hyphens, and multiple spaces
 * - Zero-width spaces and joiners
 */
export function normalizeText(str: string): string {
  if (!str) return '';

  return str
    // 1. Normalize Unicode composition
    .normalize('NFKC')
    // 2. Remove zero-width characters (ZWNJ, ZWJ, BOM, etc.)
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    // 3. Remove Latin combining diacritical marks
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    // 4. Lowercase Latin characters
    .toLowerCase()
    // 5. Urdu / Arabic Tashkeel (harakat/diacritics: fatha, damma, kasra, tanween, shaddah, sukun)
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // Standardize Arabic/Urdu letters:
    // Alif variants (آ أ إ) -> ا
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    // Yeh variants (ي ى) -> Urdu yeh (ی \u06CC)
    .replace(/[\u064A\u0649]/g, '\u06CC')
    // Arabic Kaf (ك) -> Urdu Kaf (ک \u06A9)
    .replace(/\u0643/g, '\u06A9')
    // Teh Marbuta (ة) -> Heh (ہ \u06C1)
    .replace(/\u0629/g, '\u06C1')
    // Heh variants (ه ۂ) -> Urdu Choti Heh (ہ \u06C1)
    .replace(/[\u0647\u06C2\u06C3]/g, '\u06C1')
    // Waw with Hamza (ؤ) -> Waw (و \u0648)
    .replace(/\u0624/g, '\u0648')
    // 6. Hindi / Devanagari normalization
    // Remove Nukta (\u093C) to match loanwords like क़/क, ज़/ज, फ़/फ
    .replace(/\u093C/g, '')
    // Chandrabindu (\u0901) -> Anusvara (\u0902)
    .replace(/\u0901/g, '\u0902')
    // 7. Remove punctuation & symbols, preserving Latin, Digits, Urdu/Arabic range, Devanagari range, and space
    .replace(/[^a-z0-9\u0600-\u06FF\u0900-\u097F\s]/g, '')
    // 8. Collapse whitespace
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
 * Handles multilingual matches across English, Urdu, and Hindi.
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

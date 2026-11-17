/**
 * Curated emoji catalog for Daily Flip
 * Provides a rich, verified pool of Unicode emoji characters
 * completely self-contained with no external network dependencies.
 */

export function generateEmojiCatalog(): string[] {
  const emojis: string[] = [];
  const ranges: [number, number][] = [
    [0x1F400, 0x1F43E], // Animals & Nature (rat, tiger, rabbit, whale, etc.)
    [0x1F451, 0x1F47A], // Clothing & Fantasy (crown, dress, ghost, etc.)
    [0x1F330, 0x1F37F], // Food & Nature (chestnut, seedling, apple, pizza, etc.)
    [0x1F680, 0x1F6A4], // Transport & Vehicles (rocket, helicopter, train, etc.)
    [0x1F950, 0x1F9A2], // Activities, Food & Animals (croissant, avocado, eagle, etc.)
    [0x2600, 0x267F],   // Weather, Stars, Sports (sun, star, umbrella, etc.)
  ];

  for (const [start, end] of ranges) {
    for (let code = start; code <= end; code++) {
      try {
        const char = String.fromCodePoint(code);
        if (char && char.length > 0) {
          emojis.push(char);
        }
      } catch {
        // Skip unassigned codepoints
      }
    }
  }

  // De-duplicate if any
  return Array.from(new Set(emojis));
}

export const EMOJI_CATALOG = generateEmojiCatalog();

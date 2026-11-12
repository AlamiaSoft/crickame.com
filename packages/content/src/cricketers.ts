import cricketersData from '../data/cricketers.json';
import { normalizeText } from '@crickiq/game-engine';

export interface CricketerItem {
  id: string;
  name: string;
  country: string;
  role: string;
  aliases: string[];
}

export const CRICKETERS: CricketerItem[] = cricketersData as CricketerItem[];

/**
 * Searches cricketers with zero-latency fuzzy matching across English, Urdu, and Hindi aliases.
 */
export function searchCricketers(query: string, limit: number = 8): CricketerItem[] {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) {
    return [];
  }

  const results: CricketerItem[] = [];

  for (const cricketer of CRICKETERS) {
    const normalizedName = normalizeText(cricketer.name);
    // Exact or prefix match on canonical name
    if (normalizedName.startsWith(normalizedQuery)) {
      results.push(cricketer);
      if (results.length >= limit) return results;
      continue;
    }

    // Substring match on canonical name
    if (normalizedName.includes(normalizedQuery)) {
      results.push(cricketer);
      if (results.length >= limit) return results;
      continue;
    }

    // Match against any alias (including Urdu and Hindi)
    const aliasMatch = cricketer.aliases.some((alias) => {
      const normAlias = normalizeText(alias);
      return normAlias.includes(normalizedQuery);
    });

    if (aliasMatch) {
      results.push(cricketer);
      if (results.length >= limit) return results;
    }
  }

  return results;
}

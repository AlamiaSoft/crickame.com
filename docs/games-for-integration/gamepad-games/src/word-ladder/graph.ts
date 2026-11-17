/**
 * Word graph built from an INJECTED word list. The game ships no dictionary:
 * the platform must supply a curated, licence-cleared, family-friendly list.
 */
export interface WordGraph {
  has(word: string): boolean;
  neighbors(word: string): readonly string[];
  /** Sorted words of a given length. */
  words(length: number): readonly string[];
}

export function buildWordGraph(rawWords: readonly string[]): WordGraph {
  const set = new Set<string>();
  for (const w of rawWords) {
    const word = w.trim().toLowerCase();
    if (/^[a-z]{2,}$/.test(word)) set.add(word);
  }
  const sorted = [...set].sort();
  const byLength = new Map<number, string[]>();
  const buckets = new Map<string, string[]>();
  for (const w of sorted) {
    (byLength.get(w.length) ?? byLength.set(w.length, []).get(w.length)!).push(w);
    for (let i = 0; i < w.length; i++) {
      const key = `${w.slice(0, i)}*${w.slice(i + 1)}`;
      (buckets.get(key) ?? buckets.set(key, []).get(key)!).push(w);
    }
  }
  const cache = new Map<string, readonly string[]>();
  return {
    has: (w) => set.has(w),
    words: (n) => byLength.get(n) ?? [],
    neighbors(word) {
      const hit = cache.get(word);
      if (hit) return hit;
      const out = new Set<string>();
      for (let i = 0; i < word.length; i++) {
        for (const n of buckets.get(`${word.slice(0, i)}*${word.slice(i + 1)}`) ?? []) {
          if (n !== word) out.add(n);
        }
      }
      const list = [...out].sort();
      cache.set(word, list);
      return list;
    },
  };
}

export function differsByOneLetter(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++diff > 1) return false;
  return diff === 1;
}

/** BFS distances (in steps) from `start` to every reachable word. */
export function distancesFrom(graph: WordGraph, start: string): Map<string, number> {
  const dist = new Map<string, number>([[start, 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head] as string;
    const d = dist.get(cur) as number;
    for (const n of graph.neighbors(cur)) {
      if (!dist.has(n)) { dist.set(n, d + 1); queue.push(n); }
    }
  }
  return dist;
}

/** One shortest path, start..end inclusive, or null if disconnected. */
export function shortestPath(graph: WordGraph, from: string, to: string): string[] | null {
  if (from === to) return [from];
  const prev = new Map<string, string>();
  const queue = [from];
  const seen = new Set([from]);
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head] as string;
    for (const n of graph.neighbors(cur)) {
      if (seen.has(n)) continue;
      seen.add(n);
      prev.set(n, cur);
      if (n === to) {
        const path = [to];
        for (let w = to; prev.has(w);) { w = prev.get(w) as string; path.push(w); }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

/** Largest connected component of words with the given length (sorted). */
export function largestComponent(graph: WordGraph, length: number): string[] {
  const seen = new Set<string>();
  let best: string[] = [];
  for (const w of graph.words(length)) {
    if (seen.has(w)) continue;
    const comp = [...distancesFrom(graph, w).keys()];
    comp.forEach((c) => seen.add(c));
    if (comp.length > best.length) best = comp;
  }
  return best.sort();
}

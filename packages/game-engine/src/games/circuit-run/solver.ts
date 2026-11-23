import { neighbours4, wallKey } from './rules';

export interface SolveOutput {
  paths: number[][];
  timeout: boolean;
}

/**
 * Enumerate solutions up to `limit` using backtracking with dead-end and connectivity pruning.
 */
export function solvePaths(
  rows: number,
  cols: number,
  numbers: number[],
  walls: Set<string>,
  limit = 2,
  maxNodes = 250_000
): SolveOutput {
  const n = rows * cols;
  const K = Math.max(...numbers);
  const start = numbers.indexOf(1);
  const end = numbers.indexOf(K);

  if (start < 0 || end < 0) {
    return { paths: [], timeout: false };
  }

  const adj: number[][] = [];
  for (let i = 0; i < n; i++) {
    adj.push(
      neighbours4(i, rows, cols).filter((j) => !walls.has(wallKey(i, j)))
    );
  }

  const visited = new Uint8Array(n);
  const path: number[] = [start];
  visited[start] = 1;
  const found: number[][] = [];
  let nodes = 0;
  let timeout = false;
  const stack = new Int32Array(n);
  const seen = new Uint8Array(n);

  const hopeless = (head: number, len: number): boolean => {
    let deadEnds = 0;
    for (let u = 0; u < n; u++) {
      if (visited[u]) continue;
      let free = 0;
      const neighbors = adj[u];
      if (neighbors) {
        for (const v of neighbors) {
          if (!visited[v] || v === head) free++;
        }
      }
      if (free === 0) return true;
      if (free === 1) {
        if (u !== end) return true;
        deadEnds++;
      }
    }
    if (deadEnds > 1) return true;

    // Connectivity: ensure all unvisited cells are reachable from head
    seen.fill(0);
    let sp = 0;
    let count = 0;
    stack[sp++] = head;
    seen[head] = 1;

    while (sp > 0) {
      const u = stack[--sp];
      if (u === undefined) break;
      const neighbors = adj[u];
      if (neighbors) {
        for (const v of neighbors) {
          if (!visited[v] && !seen[v]) {
            seen[v] = 1;
            count++;
            stack[sp++] = v;
          }
        }
      }
    }

    return count !== n - len;
  };

  const dfs = (head: number, len: number, next: number): boolean => {
    if (len === n) {
      if (head === end) {
        found.push(path.slice());
      }
      return found.length >= limit;
    }

    if (++nodes > maxNodes) {
      timeout = true;
      return true;
    }

    const neighbors = adj[head];
    if (!neighbors) return false;

    for (const v of neighbors) {
      if (visited[v]) continue;
      const k = numbers[v] ?? 0;
      if (k > 0 && k !== next) continue;
      if (v === end && len + 1 !== n) continue;

      visited[v] = 1;
      path.push(v);

      if (!hopeless(v, len + 1) && dfs(v, len + 1, k > 0 ? next + 1 : next)) {
        return true;
      }

      path.pop();
      visited[v] = 0;
    }

    return false;
  };

  if (!hopeless(start, 1)) {
    dfs(start, 1, 2);
  }

  return { paths: found, timeout };
}

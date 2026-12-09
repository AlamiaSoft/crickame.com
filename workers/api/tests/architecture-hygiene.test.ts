import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const API_SRC = path.resolve(__dirname, '../src');

describe('Backend Architecture Modularity Guardrails (T4.1)', () => {
  it('keeps workers/api/src/db.ts as a thin re-export barrel (< 15 KB)', () => {
    const barrelPath = path.join(API_SRC, 'db.ts');
    const bytes = fs.statSync(barrelPath).size;
    expect(bytes).toBeLessThan(15 * 1024);
  });

  it('keeps all domain repository modules under workers/api/src/db/ cohesive (< 35 KB each)', () => {
    const dbDir = path.join(API_SRC, 'db');
    const files = fs.readdirSync(dbDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThanOrEqual(7);

    const oversized: string[] = [];
    for (const file of files) {
      const size = fs.statSync(path.join(dbDir, file)).size;
      if (size >= 35 * 1024) {
        oversized.push(`${file} (${(size / 1024).toFixed(1)} KB)`);
      }
    }
    expect(oversized).toEqual([]);
  });
});

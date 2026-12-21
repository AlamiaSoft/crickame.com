import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = path.resolve(__dirname, '../../..');

describe('Local GPU (GTX 1080 Ti cu126 / SD 1.5) & Spiffy Asset Studio Tools', () => {
  it('generate-local-gpu.mjs builds a valid SD 1.5 batch_size=1 ComfyUI tileset workflow in --dry-run', () => {
    const scriptPath = path.join(REPO_ROOT, 'scripts/assets/generate-local-gpu.mjs');
    const raw = execFileSync(
      process.execPath,
      [
        scriptPath,
        '--game',
        'critterlink',
        '--recipe',
        'tileset_modular_platformer',
        '--subject',
        'Mossy Woodland Cliffs',
        '--dry-run',
      ],
      { cwd: REPO_ROOT, encoding: 'utf8' },
    );

    const parsed = JSON.parse(raw) as {
      ok: boolean;
      mode: string;
      checkpoint: string;
      size: { width: number; height: number };
      frameGrid: { cols: number; rows: number };
      chromaBackgroundHex: string;
      workflow: {
        '4': { inputs: { width: number; height: number; batch_size: number } };
      };
    };

    expect(parsed.ok).toBe(true);
    expect(parsed.mode).toBe('dry-run');
    expect(parsed.checkpoint).toContain('dreamshaper_8.safetensors');
    expect(parsed.size).toEqual({ width: 768, height: 512 });
    expect(parsed.frameGrid).toEqual({ cols: 4, rows: 2 });
    expect(parsed.chromaBackgroundHex).toBe('#FF00FF');
    expect(parsed.workflow['4'].inputs.batch_size).toBe(1);
    expect(parsed.workflow['4'].inputs.width).toBe(768);
    expect(parsed.workflow['4'].inputs.height).toBe(512);
  });

  it('import-spiffy-pack.mjs resizes/compresses under 150 KB and emits ApprovedAssetRef JSON', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gp-spiffy-test-'));
    try {
      const scriptPath = path.join(REPO_ROOT, 'scripts/assets/import-spiffy-pack.mjs');
      const inputPath = path.join(REPO_ROOT, 'apps/web/public/assets/critterlink/critter-hen-walk.jpg');
      const raw = execFileSync(
        process.execPath,
        [
          scriptPath,
          '--game',
          'critterlink',
          '--input',
          inputPath,
          '--out-dir',
          tmpDir,
          '--name',
          'test-hen-import',
          '--recipe',
          'pose_strip',
          '--cols',
          '4',
          '--rows',
          '1',
        ],
        { cwd: REPO_ROOT, encoding: 'utf8' },
      );

      const parsed = JSON.parse(raw) as {
        ok: boolean;
        count: number;
        assets: Array<{
          id: string;
          recipe: string;
          url: string;
          backend: string;
          cols: number;
          rows: number;
          bytes: number;
          withinBudget: boolean;
        }>;
      };

      expect(parsed.ok).toBe(true);
      expect(parsed.count).toBe(1);
      const asset = parsed.assets[0]!;
      expect(asset.id).toBe('critterlink-test-hen-import');
      expect(asset.recipe).toBe('pose_strip');
      expect(asset.url).toBe('/assets/critterlink/test-hen-import.jpg');
      expect(asset.backend).toBe('local_comfyui');
      expect(asset.cols).toBe(4);
      expect(asset.rows).toBe(1);
      expect(asset.withinBudget).toBe(true);
      expect(asset.bytes).toBeLessThanOrEqual(150 * 1024);
      expect(fs.existsSync(path.join(tmpDir, 'test-hen-import.jpg'))).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

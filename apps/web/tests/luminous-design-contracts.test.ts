import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getGameIconSvg } from '../src/assets/game-icons';
import {
  GAME_ART_CONTRACTS,
  LUMINOUS_FRAME_GRADIENTS,
  LUMINOUS_MATERIAL_PALETTES,
  renderFacetedEmblemSvg,
  renderLuminousRatingStars,
  type FacetedEmblemShape,
} from '../src/ui/luminous-primitives';
import { renderIconStageAuditHtml } from '../src/labs/icon-stage-harness';
import { compileSkinCss, SKIN_PRESETS } from '../src/labs/skin-engine';

const WEB_ROOT = resolve(__dirname, '..');

function readWebFile(relPath: string): string {
  return readFileSync(resolve(WEB_ROOT, relPath), 'utf8');
}

function collectSvgIds(markup: string): string[] {
  const matches = markup.matchAll(/\bid="([^"]+)"/g);
  return Array.from(matches, (m) => m[1]!);
}

describe('GAMEPAD Luminous 3D Design System Contracts (Foundation)', () => {
  const LUMINOUS_PRIMITIVE_FILES = [
    'src/ui/luminous-primitives/luminous-primitives.css',
    'src/ui/luminous-primitives/dom.ts',
    'src/ui/luminous-primitives/canvas.ts',
    'src/ui/luminous-primitives/contracts.ts',
  ];

  const BANNED_LEGACY_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
    { label: 'Legacy #0B1020 canvas hex', pattern: /#0B1020/i },
    { label: 'Legacy #c3f400 lime hex', pattern: /#c3f400/i },
    { label: 'Legacy Space Grotesk font', pattern: /Space[ _+]Grotesk/i },
    { label: 'Legacy Inter font reference', pattern: /['"]Inter['"]|family=Inter/i },
    { label: 'Cartoon #090E22 heavy dark outline', pattern: /#090E22/i },
  ];

  it('enforces zero banned legacy tokens across all Luminous primitive module files', () => {
    for (const file of LUMINOUS_PRIMITIVE_FILES) {
      const source = readWebFile(file);
      for (const banned of BANNED_LEGACY_PATTERNS) {
        expect(source, `${file} contains banned token: ${banned.label}`).not.toMatch(banned.pattern);
      }
    }
  });

  it('enforces Daylight Paper Light Mode parity in luminous-primitives.css', () => {
    const css = readWebFile('src/ui/luminous-primitives/luminous-primitives.css');
    expect(css).toContain('html[data-gamepad-mode="light"]');
  });

  it('safely clamps rating stars and produces zero duplicate SVG IDs across repeated renders', () => {
    const samples = [
      renderLuminousRatingStars(-3, 3, 'test'),
      renderLuminousRatingStars(0, 3, 'test'),
      renderLuminousRatingStars(2, 3, 'test'),
      renderLuminousRatingStars(9, 3, 'test'),
      renderLuminousRatingStars(Number.NaN, 3, 'test'),
    ];

    expect(samples[0]).toContain('0 out of 3 stars');
    expect(samples[1]).toContain('0 out of 3 stars');
    expect(samples[2]).toContain('2 out of 3 stars');
    expect(samples[3]).toContain('3 out of 3 stars');
    expect(samples[4]).toContain('0 out of 3 stars');

    const allIds = collectSvgIds(samples.join('\n'));
    expect(allIds.length).toBeGreaterThan(10);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('generates outline-free faceted emblems with unique SVG gradient IDs', () => {
    const shapes: FacetedEmblemShape[] = ['diamond', 'hex', 'prism', 'orb', 'bolt', 'crown'];
    const markup = shapes.map((s) => renderFacetedEmblemSvg(s, 'cyan', 32, 'emblem-test')).join('\n');

    expect(markup).not.toMatch(/#090E22/i);
    const ids = collectSvgIds(markup);
    expect(ids.length).toBe(shapes.length * 2);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('maintains complete referential integrity between Art Direction Contracts, official 3D SVG icons, and material specs', () => {
    expect(GAME_ART_CONTRACTS.length).toBeGreaterThanOrEqual(8);

    const seenIds = new Set<string>();
    for (const contract of GAME_ART_CONTRACTS) {
      expect(seenIds.has(contract.id), `Duplicate contract id: ${contract.id}`).toBe(false);
      seenIds.add(contract.id);

      const iconSvg = getGameIconSvg(contract.iconKey);
      expect(iconSvg, `Missing official 3D icon SVG for ${contract.iconKey}`).toContain('<svg');

      expect(LUMINOUS_FRAME_GRADIENTS[contract.frameArchetype]).toBeDefined();
      expect(LUMINOUS_MATERIAL_PALETTES[contract.stateMaterials.well]).toBeDefined();
      expect(LUMINOUS_MATERIAL_PALETTES[contract.stateMaterials.idle]).toBeDefined();
      expect(LUMINOUS_MATERIAL_PALETTES[contract.stateMaterials.active]).toBeDefined();
      expect(LUMINOUS_MATERIAL_PALETTES[contract.stateMaterials.locked]).toBeDefined();
      expect(contract.parityChecks.length).toBe(3);
    }
  });

  it('renders Labs Icon vs. Stage Audit harness cleanly in Dark & Daylight Paper modes', () => {
    const darkHtml = renderIconStageAuditHtml({ filter: 'all', theme: 'dark' });
    const lightHtml = renderIconStageAuditHtml({ filter: 'Daily Puzzle', theme: 'light' });

    expect(darkHtml).toContain('Icon vs. Stage Audit Harness');
    expect(darkHtml).toContain('data-audit-canvas="brickit"');
    expect(darkHtml).toContain('data-frame-archetype="chamfered-sapphire"');
    expect(lightHtml).toContain('data-luminous-theme="light"');
    expect(lightHtml).toContain('GridLock');
    expect(lightHtml).not.toContain('data-audit-canvas="brickit"');
  });

  it('ensures skin-engine.ts preserves upgraded data-luminous-stage GridLock and Daily Flip boards', () => {
    const css = compileSkinCss(SKIN_PRESETS['gamepad-luminous-os-dark']!);
    expect(css).toContain('.daily-flip-board:not([data-luminous-stage="true"])');
    expect(css).toContain('.gridlock-board:not([data-luminous-stage="true"])');
    expect(css).toContain('.gridlock-cell:not([data-luminous-stage="true"])');
  });
});

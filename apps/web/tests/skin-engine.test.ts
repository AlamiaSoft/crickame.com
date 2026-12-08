import { describe, it, expect } from 'vitest';
import {
  buildGoogleFontsUrl,
  compileSkinCss,
  darkenHex,
  PREVIEW_TARGETS,
  readableTextOnHex,
  SKIN_PRESETS,
} from '../src/labs/skin-engine';
import { isPreservedGameUiRoute, resolveActiveBrandSkin } from '../src/services/brand-skin';

describe('GAMEPAD Labs Brand Identity & Skin Engine', () => {
  it('exposes all canonical platform pages and games for live preview', () => {
    const paths = PREVIEW_TARGETS.map((t) => t.path);
    expect(paths).toContain('/');
    expect(paths).toContain('/ranks');
    expect(paths).toContain('/stats');
    expect(paths).toContain('/duels');
    expect(paths).toContain('/puzzles/gridlock');
    expect(paths).toContain('/puzzles/courtyard-craft');
    expect(paths).toContain('/cards/bhaabi');
    expect(paths).toContain('/cosmic-dash');
  });

  it('compiles Variant C Obsidian and Daylight skins with Gold CTA, typography, 2D uplift, and floating dock', () => {
    const darkCss = compileSkinCss(SKIN_PRESETS['vc-obsidian']!);
    expect(darkCss).toContain('--gp-bg: #0D0E12');
    expect(darkCss).toContain('--gp-uplift: 4px');
    expect(darkCss).toContain('[class~="bg-[#FFC857]"]');
    expect(darkCss).not.toContain('[class*="bg-amber-400"]');
    expect(darkCss).not.toContain('[class*="bg-amber-500"]');
    expect(darkCss).toContain("--gp-font-display: 'Outfit'");
    expect(darkCss).toContain('--accent-cards: #FF4D5A');
    expect(darkCss).toContain('In-Game 3D Tactile Keycap Cells');
    expect(darkCss).toContain('border-radius: 999px !important;');

    const lightCss = compileSkinCss(SKIN_PRESETS['vc-daylight']!);
    expect(lightCss).toContain('--gp-bg: #F4F2EC');
    expect(lightCss).toContain('Daylight Mode Smart Contrast Remapping');
  });

  it('computes darkened 3D bevel lips, readable foreground contrast, and Google Fonts URLs', () => {
    expect(darkenHex('#FFC83D', 0.65)).toBe('#a68228');
    expect(readableTextOnHex('#FFC83D')).toBe('#141103');
    expect(readableTextOnHex('#1E3A8A')).toBe('#FFFFFF');

    const url = buildGoogleFontsUrl(SKIN_PRESETS['vc-obsidian']!);
    expect(url).toContain('family=Outfit');
    expect(url).toContain('family=Inter');
    expect(url).toContain('family=JetBrains+Mono');
  });

  it('compiles card gradient, glass blur, pattern, background image overlay, and cover style rules', () => {
    const customCss = compileSkinCss({
      ...SKIN_PRESETS['vc-obsidian']!,
      cardStyle: 'glass',
      cardPattern: 'dots',
      cardBgImage: 'https://example.com/bg.webp',
      cardBgOpacity: 65,
      coverStyle: 'vibrant',
    });
    expect(customCss).toContain('backdrop-filter: blur(16px)');
    expect(customCss).toContain('radial-gradient');
    expect(customCss).toContain('url("https://example.com/bg.webp")');
    expect(customCss).toContain('saturate(1.24)');
  });

  it('includes authentic brand skins derived from Merge Rush, Circuit Run, and Courtyard Craft', () => {
    const mergeCss = compileSkinCss(SKIN_PRESETS['merge-rush-felt']!);
    expect(mergeCss).toContain('--gp-bg: #0E1716');
    expect(mergeCss).toContain('--gp-surface: #1F5F5B');
    expect(mergeCss).toContain('--gp-gold: #F4C542');

    const circuitCss = compileSkinCss(SKIN_PRESETS['circuit-run-blueprint']!);
    expect(circuitCss).toContain('--gp-bg: #0A0E17');
    expect(circuitCss).toContain('--gp-gold: #FF8A4C');
    expect(circuitCss).toContain('--gp-accent: #38BDF8');

    const courtyardCss = compileSkinCss(SKIN_PRESETS['courtyard-botanical']!);
    expect(courtyardCss).toContain('--gp-bg: #F3EFE6');
    expect(courtyardCss).toContain('--gp-accent: #4C7C59');
    expect(courtyardCss).toContain('Daylight Mode Smart Contrast Remapping');
  });

  it('compiles Emblem 3D Parametric SVG Kit with zero-network SVG data URIs reactive to dark and light skins', () => {
    const darkSpriteCss = compileSkinCss({
      ...SKIN_PRESETS['vc-obsidian']!,
      gameCellStyle: 'emblem-3d-sprite',
    });
    expect(darkSpriteCss).toContain('In-Game Emblem 3D Kit (Theme-Reactive Parametric SVG Cubes + 9-Slice Bezel)');
    expect(darkSpriteCss).toContain('border-image-source: url("data:image/svg+xml,');
    expect(darkSpriteCss).toContain('border-image-slice: 56 fill');
    expect(darkSpriteCss).toContain('background-image: url("data:image/svg+xml,');
    // Encodes the active dark skin's Cobalt accent (#4785FF) and Gold (#FFC83D) into the SVG cubes
    expect(darkSpriteCss.toLowerCase()).toContain(encodeURIComponent('#4785ff'));
    expect(darkSpriteCss.toLowerCase()).toContain(encodeURIComponent('#ffc83d'));

    const lightSpriteCss = compileSkinCss({
      ...SKIN_PRESETS['vc-daylight']!,
      gameCellStyle: 'emblem-3d-sprite',
    });
    expect(lightSpriteCss).toContain('border-image-source: url("data:image/svg+xml,');
    expect(lightSpriteCss).not.toEqual(darkSpriteCss);
  });

  it('compiles 6 varied per-game 9-slice board frames and 8 unique 3D SVG game card motifs', () => {
    const variedCss = compileSkinCss({
      ...SKIN_PRESETS['vc-obsidian']!,
      boardFrameStyle: 'varied',
      cardMotifStyle: 'varied-3d',
    });
    expect(variedCss).toContain('Parametric 9-Slice Board Frames — Auto-Varied Per Game');
    expect(variedCss).toContain(':is(.sb-board, #merge-board, .mr-board)');
    expect(variedCss).toContain(':is(.z-grid, #circuit-board, .cr-board, .minefield-board, #minefield-board)');
    expect(variedCss).toContain(':is(.daily-flip-board, #flip-board, .df-grid)');
    expect(variedCss).toContain(':is(.word-ladder-arena)');
    expect(variedCss).toContain(':is(.cc-board, #cc-board, .courtyard-board)');

    expect(variedCss).toContain('Parametric 3D SVG Game Card Cover Variations');
    expect(variedCss).toContain('.game-catalog-tile > div:first-child > i.rounded-full');
    expect(variedCss).toContain('a[href*="gridlock"]');
    expect(variedCss).toContain('a[href*="cosmic-dash"]');
    expect(variedCss).toContain('a[href*="courtyard-craft"]');

    const brassOnlyCss = compileSkinCss({
      ...SKIN_PRESETS['merge-rush-felt']!,
      boardFrameStyle: 'tabletop-brass',
      cardMotifStyle: 'original',
      gameIconStyle: 'material-flat',
    });
    expect(brassOnlyCss).toContain('Parametric 9-Slice Board Frame — tabletop-brass');
    expect(brassOnlyCss).not.toContain('Parametric 3D SVG Game Card Cover Variations');
    expect(brassOnlyCss).not.toContain('GAMEPAD Luminous 3D Studio SVG Game Icons');
  });

  it('compiles all 18 Luminous 3D Studio SVG Game Icons into Home, Dailies & Puzzles hubs', () => {
    const iconCss = compileSkinCss({
      ...SKIN_PRESETS['vc-obsidian']!,
      gameIconStyle: 'studio-3d-svg',
    });
    expect(iconCss).toContain('GAMEPAD Luminous 3D Studio SVG Game Icons (18 Games — Zero HTTP Requests)');
    expect(iconCss).toContain('a[href*="gridlock"]');
    expect(iconCss).toContain('a[href*="merge-rush"]');
    expect(iconCss).toContain('a[href*="courtyard-craft"]');
    expect(iconCss).toContain('a[href*="getaway.gamepad.win"]');
    expect(iconCss).toContain('a[href*="cosmic-dash"]');
    expect(iconCss).toContain('a[href*="brickit"]');
    expect(iconCss).toContain('a[href*="floodit"]');
    expect(iconCss).toContain('a[href*="sweepit"]');
    expect(iconCss).toContain('a[href*="galaxy-invaders"]');
    expect(iconCss).toContain('a[href="/kids"]');
    expect(iconCss).toContain('a[href*="piano"]');
    expect(iconCss).toContain('a[href*="bubbles"]');
  });

  it('ships canonical GAMEPAD Luminous OS dark and light flagship presets aligned to VISUAL-DIRECTION.md', () => {
    const dark = SKIN_PRESETS['gamepad-luminous-os-dark']!;
    const light = SKIN_PRESETS['gamepad-luminous-os-light']!;
    expect(dark).toBeDefined();
    expect(light).toBeDefined();
    expect(dark.bg).toBe('#070B1E');
    expect(dark.accent).toBe('#08BCEB');
    expect(dark.gold).toBe('#FFC21C');
    expect(dark.gameCellStyle).toBe('emblem-3d-sprite');
    expect(dark.boardFrameStyle).toBe('varied');
    expect(dark.cardMotifStyle).toBe('varied-3d');
    expect(dark.gameIconStyle).toBe('studio-3d-svg');
    expect(dark.isolateKids).toBe(true);
    expect(dark.navStyle).toBe('docked');
    expect(dark.floatingDock).toBe(false);
    expect(dark.navActiveStyle).toBe('glow');
    expect(dark.displayFont).toBe('Bricolage Grotesque');
    expect(dark.bodyFont).toBe('Plus Jakarta Sans');
    expect(dark.monoFont).toBe('DM Mono');

    expect(light.mode).toBe('light');
    expect(light.gameIconStyle).toBe('studio-3d-svg');
    expect(light.boardFrameStyle).toBe('varied');
    expect(light.navStyle).toBe('docked');
    expect(light.navActiveStyle).toBe('glow');
    expect(light.displayFont).toBe('Bricolage Grotesque');
    expect(light.bodyFont).toBe('Plus Jakarta Sans');
    expect(light.monoFont).toBe('DM Mono');

    // Default active platform skin resolves to gamepad-luminous-os-dark out of the box
    const resolved = resolveActiveBrandSkin();
    expect(resolved?.id).toBe('gamepad-luminous-os-dark');

    // GridLock, Circuit Run & SweepIt preserve their native UI/UX
    expect(isPreservedGameUiRoute('/gridlock')).toBe(true);
    expect(isPreservedGameUiRoute('/puzzles/gridlock')).toBe(true);
    expect(isPreservedGameUiRoute('/circuit-run')).toBe(true);
    expect(isPreservedGameUiRoute('/puzzles/circuit-run')).toBe(true);
    expect(isPreservedGameUiRoute('/sweepit')).toBe(true);
    expect(isPreservedGameUiRoute('/puzzles/sweepit')).toBe(true);
    expect(isPreservedGameUiRoute('/minefield')).toBe(true);
    expect(isPreservedGameUiRoute('/puzzles/minefield')).toBe(true);
    expect(isPreservedGameUiRoute('/')).toBe(false);
    expect(isPreservedGameUiRoute('/puzzles')).toBe(false);
    expect(isPreservedGameUiRoute('/puzzles/merge-rush')).toBe(false);
  });
});

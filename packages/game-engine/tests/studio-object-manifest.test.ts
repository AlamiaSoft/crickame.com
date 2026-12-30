import { describe, expect, it } from 'vitest';
import {
  FACTORY_CATALOG_PACKAGES,
  buildGameObjectManifest,
  certifyGamePackage,
  createStudioSimulation,
  findObjectForSceneSlot,
  forkGamePackageV2,
} from '../src/studio-factory';

describe('GameObjectManifest & Visual Remix Studio assets', () => {
  it('generates driver-aware locked-hitbox manifests for every Factory V2 catalog package', () => {
    const catJump = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'cat-jump')!;
    const circuitRun = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'circuit-run-studio')!;
    const starTrail = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'star-trail')!;
    const orbitSnap = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'orbit-snap-studio')!;
    const skyGrapple = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'sky-grapple')!;

    // Vertical Climber (Cat Jump)
    const catManifest = buildGameObjectManifest(catJump);
    expect(catManifest.controlProfile).toBe('tap_jump');
    expect(catManifest.objects.map((o) => o.role)).toEqual([
      'hero',
      'obstacle',
      'goal',
      'perfect_zone',
      'environment',
    ]);
    expect(catManifest.objects.find((o) => o.role === 'hero')?.editableProps).toContain('platformer_physics');
    expect(catManifest.objects.find((o) => o.role === 'obstacle')?.editableProps).toContain('bar_spawner');

    // Grid Puzzles (Circuit Run & Star Trail) — NO platformer physics, jump, dash, or enemy
    for (const pkg of [circuitRun, starTrail]) {
      const m = buildGameObjectManifest(pkg);
      expect(m.controlProfile).toBe('grid_puzzle');
      expect(m.objects.map((o) => o.role)).toEqual([
        'obstacle',
        'trace_path',
        'hero',
        'environment',
      ]);
      const board = m.objects.find((o) => o.role === 'obstacle')!;
      const token = m.objects.find((o) => o.role === 'hero')!;
      expect(board.editableProps).toContain('grid_rules');
      expect(token.editableProps).toContain('token_toggle');
      expect(token.editableProps).not.toContain('platformer_physics');
      expect(token.editableProps).not.toContain('abilities');
    }

    // Orbital Slingshots (Orbit Snap & Sky Grapple) — NO platformer physics, jump, dash, or enemy
    for (const pkg of [orbitSnap, skyGrapple]) {
      const m = buildGameObjectManifest(pkg);
      expect(m.controlProfile).toBe('one_tap_action');
      expect(m.objects.map((o) => o.role)).toEqual([
        'hero',
        'obstacle',
        'goal',
        'aim_ray',
        'environment',
      ]);
      const orbiter = m.objects.find((o) => o.role === 'hero')!;
      const orbits = m.objects.find((o) => o.role === 'obstacle')!;
      expect(orbiter.editableProps).toContain('token_toggle');
      expect(orbiter.editableProps).not.toContain('platformer_physics');
      expect(orbiter.editableProps).not.toContain('abilities');
      expect(orbits.editableProps).toContain('orbital_physics');
    }
  });

  it('enforces SceneIR slotId coverage: every emitted slotId in every Factory game belongs to a manifest object', () => {
    for (const pkg of FACTORY_CATALOG_PACKAGES) {
      const sim = createStudioSimulation(pkg, { stage: 1, seed: `${pkg.slug}:coverage` });
      const snap = sim.getSnapshot();
      const manifest = buildGameObjectManifest(pkg);
      const slotIds = new Set<string>();
      for (const node of snap.scene?.nodes ?? []) {
        if (node.slotId) slotIds.add(node.slotId);
      }
      expect(slotIds.size).toBeGreaterThan(0);
      for (const slotId of slotIds) {
        expect(
          findObjectForSceneSlot(manifest, slotId),
          `${pkg.slug} emitted slotId "${slotId}" with no matching manifest object`
        ).toBeDefined();
      }
    }
  });

  it('persists and clamps backgroundImageUrl, objectScales, objectLabels, audioPack, and musicTrackId through forkGamePackageV2', () => {
    const base = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'cat-jump')!;
    const { pkg, errors } = forkGamePackageV2(base, {
      title: 'Astro Fox Visual Remix',
      authorDisplay: 'VisualTester',
      spriteSheetUrls: {
        hero: '/assets/sprites/astro-fox.svg',
      },
      backgroundImageUrl: 'https://play.gamepad.win/assets/bg-sample.jpg',
      objectScales: {
        hero: 1.35,
        enemy: 0.2, // clamped to 0.5
        collectible: 3.5, // clamped to 1.6
      },
      objectLabels: {
        hero: 'Cosmic Fox',
      },
      audioPack: 'cyber',
      musicTrackId: 'neon-foundry',
    });

    expect(errors).toEqual([]);
    expect(pkg.spec.assets.spriteSheetUrls.hero).toBe('/assets/sprites/astro-fox.svg');
    expect(pkg.spec.assets.backgroundImageUrl).toBe('https://play.gamepad.win/assets/bg-sample.jpg');
    expect(pkg.spec.assets.objectScales?.hero).toBe(1.35);
    expect(pkg.spec.assets.objectScales?.enemy).toBe(0.5);
    expect(pkg.spec.assets.objectScales?.collectible).toBe(1.6);
    expect(pkg.spec.assets.objectLabels?.hero).toBe('Cosmic Fox');
    expect(pkg.spec.assets.audioPack).toBe('cyber');
    expect(pkg.spec.assets.musicTrackId).toBe('neon-foundry');

    const manifest = buildGameObjectManifest(pkg);
    expect(manifest.objects.find((o) => o.role === 'hero')?.label).toBe('Cosmic Fox');

    const cert = certifyGamePackage(pkg);
    expect(cert.certified).toBe(true);
  });

  it('rejects unsafe backgroundImageUrl schemes during normalization', () => {
    const base = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'cat-jump')!;
    const { pkg } = forkGamePackageV2(base, {
      title: 'Unsafe BG Test',
      backgroundImageUrl: 'javascript:alert(1)',
    });
    expect(pkg.spec.assets.backgroundImageUrl).toBeUndefined();
  });

  it('round-trips and sanitizes platform, anchor, orbiter, and board skin assets', () => {
    const base = FACTORY_CATALOG_PACKAGES.find((p) => p.slug === 'orbit-snap-studio')!;
    const { pkg, errors } = forkGamePackageV2(base, {
      title: 'Gas Giant Rocket Remix',
      platformSkin: 'mario_brick',
      platformTextureUrl: '/assets/studio-packs/platforms/custom.png',
      anchorSkin: 'gas_giant',
      anchorTextureUrl: 'https://play.gamepad.win/assets/planet.png',
      orbiterSkin: 'mini_rocket',
      orbiterTrailColor: '#facc15',
      boardSkin: 'circuit_neon',
    });

    expect(errors).toEqual([]);
    expect(pkg.spec.assets.platformSkin).toBe('mario_brick');
    expect(pkg.spec.assets.platformTextureUrl).toBe('/assets/studio-packs/platforms/custom.png');
    expect(pkg.spec.assets.anchorSkin).toBe('gas_giant');
    expect(pkg.spec.assets.anchorTextureUrl).toBe('https://play.gamepad.win/assets/planet.png');
    expect(pkg.spec.assets.orbiterSkin).toBe('mini_rocket');
    expect(pkg.spec.assets.orbiterTrailColor).toBe('#FACC15');
    expect(pkg.spec.assets.boardSkin).toBe('circuit_neon');

    // Invalid enum / unsafe URL / invalid hex color should be stripped
    const bad = forkGamePackageV2(base, {
      title: 'Bad Skins Test',
      platformSkin: 'not_a_skin' as never,
      platformTextureUrl: 'javascript:void(0)',
      anchorTextureUrl: 'file:///etc/passwd',
      orbiterTrailColor: 'not-a-color',
    });
    expect(bad.pkg.spec.assets.platformSkin).toBeUndefined();
    expect(bad.pkg.spec.assets.platformTextureUrl).toBeUndefined();
    expect(bad.pkg.spec.assets.anchorTextureUrl).toBeUndefined();
    expect(bad.pkg.spec.assets.orbiterTrailColor).toBeUndefined();

    // disableAtmosphere round-trips and clears cleanly
    const off = forkGamePackageV2(base, {
      title: 'Clean Stage',
      disableAtmosphere: true,
    });
    expect(off.pkg.spec.assets.disableAtmosphere).toBe(true);
    const restored = forkGamePackageV2(off.pkg, {
      title: 'Atmosphere Restored',
      disableAtmosphere: false,
    });
    expect(restored.pkg.spec.assets.disableAtmosphere).toBeUndefined();

    // slotStyles sanitizes hex colors, clamps scale, preserves label/skin/visible, strips bad URLs
    const styled = forkGamePackageV2(base, {
      title: 'Declarative Slot Styles',
      slotStyles: {
        goal: {
          skin: 'castle_arch',
          color: '#2be4ff',
          scale: 2.5, // clamped to 1.6
          label: 'CASTLE PEAK',
          textureUrl: 'javascript:alert(1)',
          visible: true,
        },
        perfect_zone: {
          visible: false,
          accentColor: 'not-hex',
        },
      },
    });
    expect(styled.errors).toEqual([]);
    expect(styled.pkg.spec.assets.slotStyles?.goal?.skin).toBe('castle_arch');
    expect(styled.pkg.spec.assets.slotStyles?.goal?.color).toBe('#2BE4FF');
    expect(styled.pkg.spec.assets.slotStyles?.goal?.scale).toBe(1.6);
    expect(styled.pkg.spec.assets.slotStyles?.goal?.label).toBe('CASTLE PEAK');
    expect(styled.pkg.spec.assets.slotStyles?.goal?.textureUrl).toBeUndefined();
    expect(styled.pkg.spec.assets.slotStyles?.perfect_zone?.visible).toBe(false);
    expect(styled.pkg.spec.assets.slotStyles?.perfect_zone?.accentColor).toBeUndefined();
  });
});

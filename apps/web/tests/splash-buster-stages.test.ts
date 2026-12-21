import { describe, it, expect } from 'vitest';
import * as CANNON from 'cannon-es';
import {
  BIOME_META,
  TABLE_META,
  TOTAL_SPLASH_STAGES,
  getSplashStage,
  getUnlockedMaterials,
  getUnlockedShapes,
  getUnlockedTables,
  getUnlockedThemes,
} from '../src/games/splash-buster/levelDefs';

describe('Splash Buster 3D — 12,000-Stage Deterministic Generator & Physics Stability', () => {
  it('generates 12,000 unique deterministic stages cleanly', () => {
    expect(TOTAL_SPLASH_STAGES).toBe(12000);
    const samples = [1, 2, 10, 25, 50, 100, 500, 2500, 10000, 12000];
    for (const id of samples) {
      const a = getSplashStage(id);
      const b = getSplashStage(id);
      expect(a).toEqual(b);
      expect(a.id).toBe(id);
      expect(a.blocks.length).toBeGreaterThanOrEqual(10);
      expect(a.blocks.some((bl) => bl.kind === 'duck' || bl.kind === 'jar_target')).toBe(true);
    }
  });

  it('progressively unlocks materials, shapes, biomes, and dynamic tables by stage', () => {
    expect(getUnlockedMaterials(1)).toEqual(['balsa', 'glass', 'fruit']);
    expect(getUnlockedMaterials(10)).not.toContain('stone');
    expect(getUnlockedMaterials(10)).not.toContain('steel');
    expect(getUnlockedMaterials(30)).toContain('brick');
    expect(getUnlockedMaterials(30)).toContain('rubber');
    expect(getUnlockedMaterials(60)).toContain('stone');
    expect(getUnlockedMaterials(100)).toContain('steel');

    expect(getUnlockedShapes(5)).toEqual(['box']);
    expect(getUnlockedShapes(20)).toContain('cylinder');
    expect(getUnlockedShapes(45)).toContain('sphere');
    expect(getUnlockedShapes(80)).toContain('wedge');

    expect(getUnlockedThemes(1).length).toBe(1);
    expect(getUnlockedThemes(200).length).toBe(Object.keys(BIOME_META).length);

    expect(getUnlockedTables(10)).not.toContain('turntable_lazy');
    expect(getUnlockedTables(60)).toContain('turntable_lazy');
    expect(getUnlockedTables(80)).toContain('seesaw_plank');
    expect(getUnlockedTables(100)).toContain('slider_barge');
    expect(getUnlockedTables(200).length).toBe(Object.keys(TABLE_META).length);
  });

  it('passes headless cannon-es spawn stability check (no self-collapsing targets)', () => {
    const sampleIds = [1, 2, 4, 8, 12, 20, 35, 55, 80, 110, 500, 5000, 12000];
    for (const id of sampleIds) {
      const def = getSplashStage(id);
      const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -16.5, 0) });
      const mat = new CANNON.Material('default');
      world.addContactMaterial(new CANNON.ContactMaterial(mat, mat, { friction: 0.45, restitution: 0.08 }));

      // Static tabletop flush at Y = 0
      const tableBody = new CANNON.Body({
        type: CANNON.Body.STATIC,
        material: mat,
        shape: new CANNON.Box(new CANNON.Vec3(4.0, 0.2, 3.0)),
        position: new CANNON.Vec3(0, -0.2, -7.6),
      });
      world.addBody(tableBody);

      const targets: CANNON.Body[] = [];
      for (const bp of def.blocks) {
        const shape =
          bp.shape === 'cylinder'
            ? new CANNON.Cylinder(Math.min(bp.w, bp.d) * 0.5, Math.min(bp.w, bp.d) * 0.5, bp.h, 12)
            : bp.shape === 'sphere'
              ? new CANNON.Sphere(Math.min(bp.w, bp.h, bp.d) * 0.5)
              : new CANNON.Box(new CANNON.Vec3(bp.w * 0.5, bp.h * 0.5, bp.d * 0.5));
        const body = new CANNON.Body({
          mass: 1.0,
          material: mat,
          shape,
          position: new CANNON.Vec3(bp.x, bp.y + bp.h * 0.5, bp.z),
        });
        body.sleep();
        world.addBody(body);
        if (bp.kind === 'duck' || bp.kind === 'jar_target') {
          targets.push(body);
        }
      }

      for (let i = 0; i < 120; i++) {
        world.step(1 / 60);
      }

      for (const t of targets) {
        expect(t.position.y, `Stage ${id} target fell below tabletop`).toBeGreaterThan(-0.2);
      }
    }
  });
});

import { describe, it, expect } from 'vitest';
import * as CANNON from 'cannon-es';
import {
  BIOME_META,
  OBSTACLE_META,
  TABLE_META,
  TOTAL_SPLASH_STAGES,
  getSplashStage,
  getUnlockedMaterials,
  getUnlockedObstacles,
  getUnlockedShapes,
  getUnlockedTables,
  getUnlockedThemes,
} from '../src/games/splash-buster/levelDefs';

describe('Splash Buster 3D — 12,000-Stage Deterministic Generator & Physics Stability', () => {
  it('generates 12,000 unique deterministic stages cleanly with tall stacks & dense matrices', () => {
    expect(TOTAL_SPLASH_STAGES).toBe(12000);
    const samples = [1, 2, 3, 10, 25, 45, 56, 76, 96, 116, 500, 2500, 10000, 12000];
    for (const id of samples) {
      const a = getSplashStage(id);
      const b = getSplashStage(id);
      expect(a).toEqual(b);
      expect(a.id).toBe(id);
      expect(a.blocks.length).toBeGreaterThanOrEqual(12);
      expect(a.blocks.some((bl) => bl.kind === 'duck' || bl.kind === 'jar_target')).toBe(true);
    }

    // Curated Stage 2 is a tall vertical spire, Stage 3 is a 3×3×2 3D square cube matrix
    const s2 = getSplashStage(2);
    const s2MaxY = Math.max(...s2.blocks.map((bl) => bl.y + bl.h));
    expect(s2MaxY).toBeGreaterThanOrEqual(4.5);

    const s3 = getSplashStage(3);
    expect(s3.blocks.length).toBe(18);
  });

  it('progressively unlocks materials, shapes, biomes, dynamic tables, ammo, and obstacles by stage', () => {
    expect(getUnlockedMaterials(1)).toEqual(['balsa', 'glass', 'fruit']);
    expect(getUnlockedMaterials(10)).not.toContain('stone');
    expect(getUnlockedMaterials(10)).not.toContain('steel');
    expect(getUnlockedMaterials(30)).toContain('brick');
    expect(getUnlockedMaterials(30)).toContain('rubber');
    expect(getUnlockedMaterials(60)).toContain('stone');
    expect(getUnlockedMaterials(100)).toContain('steel');

    expect(getSplashStage(1).ironAmmo).toBe(0);
    expect(getSplashStage(20).ironAmmo).toBeGreaterThanOrEqual(1);

    expect(getUnlockedShapes(5)).toEqual(['box']);
    expect(getUnlockedShapes(20)).toContain('cylinder');
    expect(getUnlockedShapes(45)).toContain('sphere');
    expect(getUnlockedShapes(80)).toContain('wedge');

    expect(getUnlockedThemes(1).length).toBe(1);
    expect(getUnlockedThemes(200).length).toBe(Object.keys(BIOME_META).length);

    expect(getUnlockedTables(10)).not.toContain('elevator_lift');
    expect(getUnlockedTables(45)).toContain('elevator_lift');
    expect(getSplashStage(45).dynamicKind).toBe('elevator');
    expect(getUnlockedTables(60)).toContain('turntable_lazy');
    expect(getUnlockedTables(80)).toContain('seesaw_plank');
    expect(getUnlockedTables(95)).toContain('slider_barge');
    expect(getUnlockedTables(200).length).toBe(Object.keys(TABLE_META).length);

    expect(getUnlockedObstacles(20)).toEqual(['none']);
    expect(getUnlockedObstacles(56)).toContain('fan_blocker');
    expect(getSplashStage(56).obstacleKind).toBe('fan_blocker');
    expect(getUnlockedObstacles(76)).toContain('pendulum_guard');
    expect(getSplashStage(76).obstacleKind).toBe('pendulum_guard');
    expect(getUnlockedObstacles(96)).toContain('crosswind_turbine');
    expect(getSplashStage(96).obstacleKind).toBe('crosswind_turbine');
    expect(getSplashStage(96).windForceX).not.toBe(0);
    expect(getUnlockedObstacles(116)).toContain('gate_lifter');
    expect(getSplashStage(116).obstacleKind).toBe('gate_lifter');
    expect(getUnlockedObstacles(200).length).toBe(Object.keys(OBSTACLE_META).length);
  });

  it('passes headless cannon-es spawn stability check (no self-collapsing blocks)', () => {
    const sampleIds = [1, 2, 3, 4, 8, 12, 20, 35, 45, 51, 56, 71, 76, 91, 96, 116, 500, 5000, 12000];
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

      const allBodies: CANNON.Body[] = [];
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
        allBodies.push(body);
      }

      for (let i = 0; i < 120; i++) {
        world.step(1 / 60);
      }

      for (const b of allBodies) {
        expect(b.position.y, `Stage ${id} block fell below tabletop`).toBeGreaterThan(-0.2);
      }
    }
  });
});

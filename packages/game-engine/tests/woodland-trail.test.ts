import { describe, expect, it } from 'vitest';
import {
  WOODLAND_TRAIL_STAGES,
  createInitialSideScrollerState,
  generateVerifiedWoodlandTrailStage,
  getPlatformBoundsAtTime,
  stepSideScrollerPhysics,
  verifySideScrollerStage,
  type SideScrollerStageSpec,
} from '../src';

const IDLE = { left: false, right: false, jumpHeld: false, jumpJustPressed: false, abilityJustPressed: false };

describe('Reusable Side-Scroller Engine & Woodland Trail', () => {
  it('verifies all 12 built-in Woodland Trail stages as reachable & valid', () => {
    expect(WOODLAND_TRAIL_STAGES).toHaveLength(12);
    for (const s of WOODLAND_TRAIL_STAGES) {
      const check = verifySideScrollerStage(s);
      expect(check.valid, `Stage ${s.id}: ${check.errors.join('; ')}`).toBe(true);
      expect(check.platformCount).toBeGreaterThanOrEqual(5);
      expect(check.collectibleCount).toBeGreaterThanOrEqual(3);
    }
    expect(WOODLAND_TRAIL_STAGES[1]!.platforms.some((p) => p.kind === 'ferry')).toBe(true);
  });

  it('supports running, coyote-time jump, Hazel flutter-glide, Pip dash, springs, ferries, checkpoints & goal', () => {
    const testStage: SideScrollerStageSpec = {
      id: 99,
      slug: 'test-trail',
      title: 'Test Trail',
      storyIntro: 'Test',
      biomeId: 'sunlit-meadow',
      backdropUrl: '/assets/critterlink/woodland-diorama-backdrop.jpg',
      defaultHeroId: 'hazel-hen',
      goalCritterId: 'chicks-nest',
      worldWidth: 1000,
      worldHeight: 580,
      waterLevelY: 510,
      spawn: { x: 40, y: 350 },
      goal: { x: 420, y: 340, w: 60, h: 60 },
      parTimeSec: 15,
      platforms: [
        { id: 'start', kind: 'ground', x: 0, y: 400, w: 260, h: 180 },
        { id: 'spring1', kind: 'spring', x: 180, y: 376, w: 50, h: 24, springBoost: 1.5 },
        { id: 'ferry1', kind: 'ferry', x: 300, y: 400, w: 120, h: 24, moveAxis: 'x', moveRange: 80, moveSpeed: 1.5, movePhase: 0, oneWay: true },
        { id: 'end', kind: 'ground', x: 400, y: 400, w: 200, h: 180 },
      ],
      hazards: [{ id: 'water1', kind: 'water', x: 260, y: 510, w: 140, h: 80 }],
      checkpoints: [{ id: 'cp1', x: 120, y: 400 }],
      collectibles: [{ id: 'col1', kind: 'berry', x: 95, y: 375, points: 50 }],
      storyBeats: [],
    };

    // Settle on ground, run right -> collect berry + activate checkpoint
    const hazel = createInitialSideScrollerState(testStage, 'hazel-hen');
    for (let i = 0; i < 15; i++) stepSideScrollerPhysics(hazel, testStage, IDLE, 1 / 60);
    expect(hazel.grounded).toBe(true);
    const startX = hazel.x;
    for (let i = 0; i < 25; i++) {
      stepSideScrollerPhysics(hazel, testStage, { ...IDLE, right: true }, 1 / 60);
    }
    expect(hazel.x).toBeGreaterThan(startX + 40);
    expect(hazel.collectedIds).toContain('col1');
    expect(hazel.activeCheckpoints).toContain('cp1');

    // Hazel flutter-glide reduces fall speed compared to free-fall
    const freeFall = createInitialSideScrollerState(testStage, 'hazel-hen');
    freeFall.y = 100; freeFall.vy = 260;
    const flutter = createInitialSideScrollerState(testStage, 'hazel-hen');
    flutter.y = 100; flutter.vy = 260;
    stepSideScrollerPhysics(freeFall, testStage, IDLE, 1 / 60);
    stepSideScrollerPhysics(flutter, testStage, { ...IDLE, jumpHeld: true }, 1 / 60);
    expect(flutter.fluttering).toBe(true);
    expect(flutter.vy).toBeLessThan(freeFall.vy);

    // Pip swift dash impulse
    const pip = createInitialSideScrollerState(testStage, 'pip-fox');
    for (let i = 0; i < 10; i++) stepSideScrollerPhysics(pip, testStage, IDLE, 1 / 60);
    stepSideScrollerPhysics(pip, testStage, { ...IDLE, right: true, abilityJustPressed: true }, 1 / 60);
    expect(pip.vx).toBeGreaterThan(500);

    // Spring bounce emits spring event & launches upward
    const jumper = createInitialSideScrollerState(testStage, 'hazel-hen');
    jumper.x = 186; jumper.y = 326; jumper.vy = 120;
    const springEvs = stepSideScrollerPhysics(jumper, testStage, IDLE, 1 / 60);
    expect(springEvs.some((e) => e.type === 'spring')).toBe(true);
    expect(jumper.vy).toBeLessThan(-700);

    // Moving ferry carries hero horizontally
    const rider = createInitialSideScrollerState(testStage, 'hazel-hen');
    const f0 = getPlatformBoundsAtTime(testStage.platforms[2]!, 0);
    rider.x = f0.x + 30; rider.y = f0.y - rider.h; rider.grounded = true; rider.ridingPlatformId = 'ferry1';
    const rx0 = rider.x;
    stepSideScrollerPhysics(rider, testStage, IDLE, 0.05);
    expect(rider.x).toBeGreaterThan(rx0);

    // Hazard respawn returns hero to checkpoint
    const fallen = createInitialSideScrollerState(testStage, 'hazel-hen');
    fallen.respawnPoint = { x: 100, y: 340 };
    fallen.x = 300; fallen.y = 520;
    const deathEvs = stepSideScrollerPhysics(fallen, testStage, IDLE, 1 / 60);
    expect(deathEvs.some((e) => e.type === 'respawn')).toBe(true);
    expect(fallen.deaths).toBe(1);
    expect(fallen.x).toBe(100);

    // Goal completion emits goal_reached
    const finisher = createInitialSideScrollerState(testStage, 'hazel-hen');
    finisher.x = 430; finisher.y = 345;
    const winEvs = stepSideScrollerPhysics(finisher, testStage, IDLE, 1 / 60);
    expect(winEvs.some((e) => e.type === 'goal_reached')).toBe(true);
    expect(finisher.won).toBe(true);
    expect(finisher.score).toBeGreaterThan(0);

    // Generator produces valid stage
    const custom = generateVerifiedWoodlandTrailStage({
      id: 200, title: 'Custom Run', storyIntro: 'Go!', biomeId: 'blossom-canopy',
      segments: 6, includeFerry: true, includeSprings: true, seed: 7777,
    });
    expect(verifySideScrollerStage(custom).valid).toBe(true);
  });
});

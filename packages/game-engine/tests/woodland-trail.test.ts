import { describe, expect, it } from 'vitest';
import {
  WOODLAND_TRAIL_CHAPTERS,
  WOODLAND_TRAIL_HEROES,
  WOODLAND_TRAIL_STAGES,
  WOODLAND_TRAIL_WORLDS,
  computeWoodlandTrailBonus,
  createInitialSideScrollerState,
  generateVerifiedWoodlandTrailStage,
  getEnemyPoseAtTime,
  getPlatformBoundsAtTime,
  stepSideScrollerPhysics,
  verifySideScrollerStage,
  type SideScrollerEnemy,
  type SideScrollerStageSpec,
} from '../src';

const IDLE = { left: false, right: false, jumpHeld: false, jumpJustPressed: false, abilityJustPressed: false };

describe('Reusable Platformer Engine & Woodland Trail v2 Campaign', () => {
  it('verifies all 40 built-in stages across 4 chapters, 8 biomes, vertical climbs, river crabs & night trails', () => {
    expect(WOODLAND_TRAIL_CHAPTERS).toHaveLength(4);
    expect(WOODLAND_TRAIL_WORLDS).toHaveLength(8);
    expect(WOODLAND_TRAIL_HEROES).toHaveLength(8);
    expect(WOODLAND_TRAIL_STAGES).toHaveLength(40);

    const verticalStages = WOODLAND_TRAIL_STAGES.filter((s) => s.scrollAxis === 'vertical');
    const ferryStages = WOODLAND_TRAIL_STAGES.filter((s) => s.platforms.some((p) => p.kind === 'ferry'));
    const crabStages = WOODLAND_TRAIL_STAGES.filter((s) => s.enemies.some((e) => e.kind === 'river_climber'));
    const nightStages = WOODLAND_TRAIL_STAGES.filter((s) => s.timeOfDay === 'night');
    const thornStages = WOODLAND_TRAIL_STAGES.filter((s) => s.hazards.some((h) => h.kind === 'thorns'));

    expect(verticalStages.length).toBeGreaterThanOrEqual(8);
    expect(ferryStages.length).toBeGreaterThanOrEqual(20);
    expect(crabStages.length).toBeGreaterThanOrEqual(15);
    expect(nightStages.length).toBeGreaterThanOrEqual(6);
    expect(thornStages.length).toBeGreaterThanOrEqual(20);

    for (const s of WOODLAND_TRAIL_STAGES) {
      const check = verifySideScrollerStage(s);
      expect(check.valid, `Stage ${s.id} (${s.title}): ${check.errors.join('; ')}`).toBe(true);
      expect(check.reachableGoal, `Stage ${s.id} (${s.title}) goal must be BFS-reachable from spawn`).toBe(true);
      expect(check.reachablePlatformCount).toBeGreaterThanOrEqual(4);
      expect(check.collectibleCount).toBeGreaterThanOrEqual(5);
      if (s.scrollAxis === 'horizontal') {
        expect(s.worldWidth, `Stage ${s.id} should be a longer trail`).toBeGreaterThanOrEqual(3000);
      } else {
        expect(s.worldHeight, `Vertical Stage ${s.id} should climb tall`).toBeGreaterThanOrEqual(1400);
        expect(s.goal.y, `Vertical Stage ${s.id} must have sky headroom`).toBeGreaterThanOrEqual(150);
      }
    }

    // Explicitly double-check Stage 15 (Mochi Waterfall Climb) end-to-end reachability
    const stage15 = WOODLAND_TRAIL_STAGES.find((s) => s.id === 15)!;
    expect(stage15.scrollAxis).toBe('vertical');
    const check15 = verifySideScrollerStage(stage15);
    expect(check15.valid).toBe(true);
    expect(check15.reachableGoal).toBe(true);

    // Hero-specific collectible themes & verified walk sheets
    for (const h of WOODLAND_TRAIL_HEROES) {
      expect(h.walkSheetUrl).toBeTruthy();
      expect(h.nativeFacing === 1 || h.nativeFacing === -1).toBe(true);
      expect(h.collectibleTheme.hudLabel.length).toBeGreaterThan(0);
    }
  });

  it('cycles river_climber deterministically through submerged -> telegraph -> climbing -> patrol -> descending', () => {
    const crab: SideScrollerEnemy = {
      id: 'crab_test',
      kind: 'river_climber',
      x: 100,
      y: 380,
      w: 50,
      h: 46,
      waterY: 520,
      bankX: 120,
      pathY: 420,
      pathEndX: 340,
      cycleSec: 10,
      phase: 0,
    };

    expect(getEnemyPoseAtTime(crab, 0.5).state).toBe('submerged');
    expect(getEnemyPoseAtTime(crab, 0.5).active).toBe(false);
    expect(getEnemyPoseAtTime(crab, 1.5).state).toBe('telegraph');
    expect(getEnemyPoseAtTime(crab, 2.8).state).toBe('climbing');
    expect(getEnemyPoseAtTime(crab, 2.8).active).toBe(true);
    const out = getEnemyPoseAtTime(crab, 4.5);
    expect(out.state).toBe('patrol');
    expect(out.facing).toBe(1);
    const ret = getEnemyPoseAtTime(crab, 6.5);
    expect(ret.state).toBe('patrol');
    expect(ret.facing).toBe(-1);
    expect(getEnemyPoseAtTime(crab, 8.0).state).toBe('descending');
    expect(getEnemyPoseAtTime(crab, 9.5).state).toBe('submerged');
  });

  it('supports Cozy 3-heart knockback, Classic 1-hit respawn +25% bonus, double jump & solid cliff walls', () => {
    const testStage: SideScrollerStageSpec = {
      id: 99,
      slug: 'test-trail',
      chapter: 1,
      scrollAxis: 'horizontal',
      timeOfDay: 'day',
      title: 'Test Trail',
      storyIntro: 'Test',
      biomeId: 'sunlit-meadow',
      backdropUrl: '/assets/critterlink/woodland-diorama-backdrop.jpg',
      defaultHeroId: 'koko-monkey',
      goalCritterId: 'chicks-nest',
      worldWidth: 1000,
      worldHeight: 600,
      waterLevelY: 520,
      spawn: { x: 40, y: 350 },
      goal: { x: 420, y: 340, w: 60, h: 60 },
      parTimeSec: 15,
      platforms: [
        { id: 'start', kind: 'ground', x: 0, y: 400, w: 260, h: 200 },
        { id: 'wall', kind: 'ground', x: 260, y: 320, w: 80, h: 280 },
        { id: 'ferry1', kind: 'ferry', x: 400, y: 400, w: 120, h: 24, moveAxis: 'x', moveRange: 80, moveSpeed: 1.5, movePhase: 0, oneWay: true },
      ],
      hazards: [{ id: 'thorn1', kind: 'thorns', x: 140, y: 376, w: 60, h: 24 }],
      enemies: [],
      checkpoints: [{ id: 'cp1', x: 100, y: 400 }],
      collectibles: [{ id: 'col1', kind: 'banana', x: 85, y: 370, points: 60 }],
      storyBeats: [],
    };

    // Cozy mode: thorn hit decrements heart from 3 -> 2 with knockback & i-frames
    const cozy = createInitialSideScrollerState(testStage, 'koko-monkey', 'cozy');
    cozy.x = 150; cozy.y = 352;
    const dmgEvs = stepSideScrollerPhysics(cozy, testStage, IDLE, 1 / 60);
    expect(dmgEvs.some((e) => e.type === 'damage')).toBe(true);
    expect(cozy.hearts).toBe(2);
    expect(cozy.invulnTimer).toBeGreaterThan(1.0);
    expect(cozy.deaths).toBe(0);

    // Classic mode: thorn hit respawns immediately at checkpoint & awards +25% bonus
    const classic = createInitialSideScrollerState(testStage, 'koko-monkey', 'classic');
    classic.respawnPoint = { x: 40, y: 340 };
    classic.x = 150; classic.y = 352;
    const clsEvs = stepSideScrollerPhysics(classic, testStage, IDLE, 1 / 60);
    expect(clsEvs.some((e) => e.type === 'respawn')).toBe(true);
    expect(classic.deaths).toBe(1);
    expect(classic.x).toBe(40);
    expect(computeWoodlandTrailBonus(12, 15, 0, 'classic')).toBeGreaterThan(computeWoodlandTrailBonus(12, 15, 0, 'cozy'));

    // Koko Monkey mid-air double jump
    const koko = createInitialSideScrollerState(testStage, 'koko-monkey', 'cozy');
    koko.y = 200; koko.vy = 180; koko.grounded = false;
    const djEvs = stepSideScrollerPhysics(koko, testStage, { ...IDLE, jumpJustPressed: true }, 1 / 60);
    expect(djEvs.some((e) => e.type === 'double_jump')).toBe(true);
    expect(koko.doubleJumpUsed).toBe(true);
    expect(koko.vy).toBeLessThan(-450);

    // Solid X-axis cliff wall blocking prevents sideways clipping
    const walker = createInitialSideScrollerState(testStage, 'hazel-hen', 'cozy');
    walker.x = 220; walker.y = 352; walker.vx = 260; walker.grounded = true;
    stepSideScrollerPhysics(walker, testStage, { ...IDLE, right: true }, 0.05);
    expect(walker.x + walker.w).toBeLessThanOrEqual(260);

    // Ferry carry check
    const rider = createInitialSideScrollerState(testStage, 'hazel-hen', 'cozy');
    const f0 = getPlatformBoundsAtTime(testStage.platforms[2]!, 0);
    rider.x = f0.x + 30; rider.y = f0.y - rider.h; rider.grounded = true; rider.ridingPlatformId = 'ferry1';
    const rx0 = rider.x;
    stepSideScrollerPhysics(rider, testStage, IDLE, 0.05);
    expect(rider.x).toBeGreaterThan(rx0);

    // Vertical stage generator passes reachability verification
    const climb = generateVerifiedWoodlandTrailStage({
      id: 300,
      chapter: 4,
      scrollAxis: 'vertical',
      timeOfDay: 'night',
      title: 'Starlit Test Climb',
      storyIntro: 'Climb!',
      biomeId: 'starlit-firefly-glade',
      heroId: 'koko-monkey',
      segments: 14,
      includeSprings: true,
      includeMoving: true,
      includeEnemies: true,
      seed: 9999,
    });
    expect(verifySideScrollerStage(climb).valid).toBe(true);
    expect(verifySideScrollerStage(climb).reachableGoal).toBe(true);
    expect(climb.scrollAxis).toBe('vertical');

    // Negative regression test: verifier MUST reject unplayable vertical stages!
    const brokenVertical: SideScrollerStageSpec = {
      ...climb,
      platforms: [
        { id: 'base', kind: 'ground', x: 100, y: 1200, w: 400, h: 100 },
        { id: 'too_high', kind: 'bridge', x: 100, y: 880, w: 300, h: 28, oneWay: true },
      ],
      checkpoints: [],
      spawn: { x: 200, y: 1140 },
      goal: { x: 200, y: 808, w: 60, h: 60 },
    };
    const brokenCheck = verifySideScrollerStage(brokenVertical);
    expect(brokenCheck.valid).toBe(false);
    expect(brokenCheck.reachableGoal).toBe(false);
  });
});

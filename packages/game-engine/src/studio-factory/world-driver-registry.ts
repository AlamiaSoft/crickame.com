import { validateCapabilityGraph } from './capability-registry';
import { GridPathPuzzleRuntime } from './grid-puzzle-sim';
import { ORBITAL_SLINGSHOT_DRIVER } from './orbital-slingshot-driver';
import { SideScrollerRuntime } from './side-scroller-sim';
import { VerticalClimbRuntime } from './vertical-climb-sim';
import type {
  GamePackageV2,
  StudioDriverFairnessResult,
  StudioHeadlessBotResult,
  StudioSimulationOptions,
  StudioWorldDriver,
} from './types';

const DRIVER_REGISTRY = new Map<string, StudioWorldDriver>();

export function registerStudioWorldDriver(driver: StudioWorldDriver): void {
  if (!driver || !driver.id.trim()) {
    throw new Error('StudioWorldDriver requires a non-empty id.');
  }
  DRIVER_REGISTRY.set(driver.id.trim(), driver);
}

export function unregisterStudioWorldDriver(id: string): boolean {
  return DRIVER_REGISTRY.delete(id.trim());
}

export function getStudioWorldDriver(id: string): StudioWorldDriver | undefined {
  return DRIVER_REGISTRY.get(id.trim());
}

export function listStudioWorldDrivers(): StudioWorldDriver[] {
  return [...DRIVER_REGISTRY.values()];
}

const GRID_PUZZLE_DRIVER: StudioWorldDriver = {
  id: 'grid_puzzle',
  title: 'Grid Path Logic Board',
  capabilityId: 'world.grid_path_board',
  controlProfile: 'grid_puzzle',
  aspectRatio: '420/520',
  maxWidthClass: 'max-w-[460px]',
  maxStageHeightClass: 'max-h-[580px]',
  supportsSpriteViewer: false,
  readyCopy: {
    description:
      'Trace one continuous path through every grid tile while linking numbered nodes (1 → 2 → 3…) without crossing barriers!',
    ctaLabel: 'Start Board',
    lostTitle: 'Board Stalled!',
  },
  matches: (_pkg, p) => Boolean(p['world.grid_path_board']),
  createRuntime: (pkg: GamePackageV2, options?: StudioSimulationOptions) =>
    new GridPathPuzzleRuntime(pkg, options),
  evaluateFairness: (_pkg, p, skilledRes, noviceRes): StudioDriverFairnessResult => {
    const gridSize = Number(p['world.grid_path_board']?.gridSize ?? 6);
    const findings: string[] = [];
    if (gridSize < 4 || gridSize > 8) {
      findings.push(`Configured gridSize (${gridSize}) must stay within 4..8.`);
    }
    if (!skilledRes.puzzleSolved) {
      findings.push('Solver bot did not finish the generated grid puzzle within 60s.');
    }
    if (skilledRes.score <= 0) {
      findings.push('Grid puzzle run scored 0 points.');
    }
    return {
      findings,
      metrics: {
        worldMode: 'grid_puzzle',
        skilledSolved: Boolean(skilledRes.puzzleSolved),
        uniqueSolutionVerified: Boolean(skilledRes.uniqueSolutionVerified),
        movesTaken: skilledRes.movesTaken ?? 0,
        noviceSolved: Boolean(noviceRes.puzzleSolved),
      },
      passSummary: `Grid puzzle fairness passed (solved in ${skilledRes.movesTaken ?? 0} moves, unique=${Boolean(skilledRes.uniqueSolutionVerified)}).`,
    };
  },
  getDifficultyAdvice: (skilledStage1: StudioHeadlessBotResult) => {
    const advice: string[] = [];
    if (!skilledStage1.puzzleSolved) {
      advice.push(
        'Lower botStepDelayTicks or gridSize so the solver bot completes Stage 1 within the 45s window.'
      );
    }
    if (!skilledStage1.uniqueSolutionVerified) {
      advice.push('Increase waypointCount or wallCount to tighten puzzle uniqueness.');
    }
    return advice;
  },
};

const SIDE_SCROLL_DRIVER: StudioWorldDriver = {
  id: 'side_scroll',
  title: 'Side-Scrolling Tilemap & Platforms',
  capabilityId: 'world.side_scroll_tilemap',
  controlProfile: 'side_platformer',
  aspectRatio: '720/420',
  maxWidthClass: 'max-w-[780px]',
  maxStageHeightClass: 'max-h-[460px]',
  supportsSpriteViewer: true,
  readyCopy: {
    description:
      'Run, double-jump, wall-kick, and stomp patrol slimes to collect gems and reach the glowing Goal Portal!',
    ctaLabel: 'Start Adventure',
    lostTitle: 'Out of Lives!',
  },
  matches: (_pkg, p) => Boolean(p['world.side_scroll_tilemap']),
  createRuntime: (pkg: GamePackageV2, options?: StudioSimulationOptions) =>
    new SideScrollerRuntime(pkg, options),
  evaluateFairness: (_pkg, p, skilledRes, noviceRes): StudioDriverFairnessResult => {
    const horizSpeed = Number(p['physics.platformer_2d']?.horizontalSpeed ?? 240);
    const jumpVel = Number(p['physics.platformer_2d']?.jumpVelocity ?? 560);
    const grav = Number(p['physics.platformer_2d']?.gravity ?? 1500);
    const singleJumpReach = horizSpeed * ((2 * jumpVel) / Math.max(200, grav));
    const maxGap = Number(p['world.side_scroll_tilemap']?.maxGapWidthPx ?? 110);
    const findings: string[] = [];

    if (maxGap > singleJumpReach * 0.9) {
      findings.push(
        `Configured maxGapWidthPx (${maxGap}px) exceeds single-jump reach (${Math.round(singleJumpReach)}px).`
      );
    }
    const dist = skilledRes.distanceReachedPx ?? 0;
    if (!skilledRes.goalReached && dist < 600) {
      findings.push(
        `Skilled bot only traversed ${dist}px without reaching goal (expected goal completion or >= 600px).`
      );
    }
    if (skilledRes.score <= 0) {
      findings.push('Skilled side-scroller run scored 0 points (check collectibles/goal setup).');
    }

    return {
      findings,
      metrics: {
        worldMode: 'side_scroll',
        skilledGoalReached: Boolean(skilledRes.goalReached),
        skilledDistancePx: dist,
        skilledCollectibles: skilledRes.collectiblesCollected ?? 0,
        noviceDistancePx: noviceRes.distanceReachedPx ?? 0,
      },
      passSummary: `Side-scroller fairness passed (skilled ${skilledRes.goalReached ? 'reached goal' : `${dist}px`}, ${skilledRes.collectiblesCollected ?? 0} collectibles).`,
    };
  },
  getDifficultyAdvice: (skilledStage1: StudioHeadlessBotResult) => {
    const advice: string[] = [];
    if (!skilledStage1.goalReached && (skilledStage1.distanceReachedPx ?? 0) < 900) {
      advice.push(
        'Reduce maxGapWidthPx or increase jumpVelocity so Stage 1 side-scroller gaps clear cleanly.'
      );
    }
    if (skilledStage1.status === 'LOST') {
      advice.push(
        'Lower patrolSpeed or enemyCount (or add heroLives) to smooth Stage 1 difficulty.'
      );
    }
    return advice;
  },
};

const VERTICAL_CLIMB_DRIVER: StudioWorldDriver = {
  id: 'vertical_climb',
  title: 'Vertical Climb Camera & Tower',
  capabilityId: 'world.vertical_climb_camera',
  controlProfile: 'tap_jump',
  aspectRatio: '390/720',
  maxWidthClass: 'max-w-[460px]',
  maxStageHeightClass: 'max-h-[760px]',
  supportsSpriteViewer: true,
  readyCopy: {
    description:
      "Tap anywhere to leap onto incoming sliding bars! Land cleanly in the glowing gold center for Perfect combos — don't get clipped from the side!",
    ctaLabel: 'Start Tower Climb',
    lostTitle: 'Tumbled Off Tower!',
  },
  matches: () => true, // Default fallback driver when no specialized world capability matches
  createRuntime: (pkg: GamePackageV2, options?: StudioSimulationOptions) =>
    new VerticalClimbRuntime(pkg, options),
  evaluateFairness: (_pkg, p, skilledRes, noviceRes): StudioDriverFairnessResult => {
    const hasSlidingBars = Boolean(p['behaviors.sliding_bar_spawner']);
    const declaredReactionMs = hasSlidingBars
      ? Number(p['behaviors.sliding_bar_spawner']?.minReactionWindowMs ?? 0)
      : 300;
    const findings: string[] = [];

    if (declaredReactionMs < 220) {
      findings.push(
        `Reaction window ${declaredReactionMs}ms is below 220ms human fairness threshold.`
      );
    }
    if (hasSlidingBars && skilledRes.barsCleared < 2) {
      findings.push(
        `Skilled bot only cleared ${skilledRes.barsCleared} sliding bars (expected >= 2). Check jump/gravity vs floor spacing.`
      );
    }
    if (hasSlidingBars && skilledRes.minObservedReactionMs < 200) {
      findings.push(
        `Minimum observed reaction window ${skilledRes.minObservedReactionMs}ms fell below 200ms.`
      );
    }

    return {
      findings,
      metrics: {
        declaredMinReactionMs: declaredReactionMs,
        observedMinReactionMs: skilledRes.minObservedReactionMs,
        skilledBarsCleared: skilledRes.barsCleared,
        skilledStatus: skilledRes.status,
        noviceBarsCleared: noviceRes.barsCleared,
      },
      passSummary: `Fairness passed (skilled cleared ${skilledRes.barsCleared} bars, min reaction ${skilledRes.minObservedReactionMs}ms).`,
    };
  },
  getDifficultyAdvice: (skilledStage1: StudioHeadlessBotResult) => {
    const advice: string[] = [];
    if (skilledStage1.barsCleared < 3) {
      advice.push('Increase baseBarWidth or jumpVelocity so Stage 1 allows cleaner clears.');
    }
    if (skilledStage1.minObservedReactionMs < 240) {
      advice.push('Increase minReactionWindowMs above 240ms for fairer mobile reaction times.');
    }
    return advice;
  },
};

// Register built-in world drivers (fallback last; custom/newly registered drivers are checked first)
registerStudioWorldDriver(VERTICAL_CLIMB_DRIVER);
registerStudioWorldDriver(SIDE_SCROLL_DRIVER);
registerStudioWorldDriver(GRID_PUZZLE_DRIVER);
registerStudioWorldDriver(ORBITAL_SLINGSHOT_DRIVER);

export function resolveStudioWorldDriver(
  pkg: GamePackageV2,
  resolvedParamsOverride?: Record<string, Record<string, number | boolean | string>>
): StudioWorldDriver {
  const resolved =
    resolvedParamsOverride ?? validateCapabilityGraph(pkg.spec.capabilities).resolvedParams;

  // Check newest custom/specialized drivers first so third-party drivers win over the vertical_climb fallback
  const drivers = [...DRIVER_REGISTRY.values()].reverse();
  for (const driver of drivers) {
    if (driver.id !== 'vertical_climb' && driver.matches(pkg, resolved)) {
      return driver;
    }
  }
  return DRIVER_REGISTRY.get('vertical_climb') ?? VERTICAL_CLIMB_DRIVER;
}

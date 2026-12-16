import { validateCapabilityGraph } from './capability-registry';
import { validateAndNormalizeGamePackageV2 } from './package-schema';
import { createStudioSimulation } from './simulation-core';
import type {
  CertificationCheckResult,
  CertificationReport,
  GamePackageV2,
} from './types';

const MAX_ASSET_BYTES = 150 * 1024; // 153,600 bytes (< 150 KB ceiling)
const MAX_PACKAGE_JSON_BYTES = 64 * 1024; // 65,536 bytes (64 KB ceiling)

function estimateDataUriBytes(uri: string): number {
  const commaIdx = uri.indexOf(',');
  if (!uri.startsWith('data:') || commaIdx === -1) return 0;
  const base64Part = uri.slice(commaIdx + 1).trim();
  return Math.ceil((base64Part.length * 3) / 4);
}

export function certifyGamePackage(
  rawPkg: GamePackageV2 | unknown,
  options?: {
    assetByteSizes?: Record<string, number>;
    nowIso?: string;
  }
): CertificationReport {
  const rawObj = rawPkg && typeof rawPkg === 'object' ? (rawPkg as Record<string, unknown>) : {};
  const rawSpec =
    rawObj.spec && typeof rawObj.spec === 'object'
      ? (rawObj.spec as Record<string, unknown>)
      : {};
  const rawScoring =
    rawSpec.scoring && typeof rawSpec.scoring === 'object'
      ? (rawSpec.scoring as Record<string, unknown>)
      : {};

  const { pkg, errors: schemaErrors, warnings: schemaWarnings } =
    validateAndNormalizeGamePackageV2(rawPkg);
  const graph = validateCapabilityGraph(pkg.spec.capabilities);
  const p = graph.resolvedParams;
  const checks: CertificationCheckResult[] = [];

  // 1. Schema & Capability Compatibility
  checks.push({
    gateId: 'schema_compatibility',
    passed: schemaErrors.length === 0 && graph.valid,
    severity: 'blocker',
    metrics: {
      capabilityCount: pkg.spec.capabilities.length,
      behaviorRuleCount: pkg.spec.behaviorRules.length,
      pluginCount: pkg.spec.plugins?.length ?? 0,
      warningCount: schemaWarnings.length,
    },
    findings:
      schemaErrors.length > 0
        ? schemaErrors
        : schemaWarnings.length > 0
          ? schemaWarnings
          : ['Capability graph and behavior rules valid.'],
  });

  // 2. Headless Determinism & Stability (two identical 60s seeded runs)
  const simA = createStudioSimulation(pkg, { seed: `${pkg.slug}:cert:a` });
  const resA = simA.runHeadlessBot(60, 'skilled');
  const simB = createStudioSimulation(pkg, { seed: `${pkg.slug}:cert:a` });
  const resB = simB.runHeadlessBot(60, 'skilled');
  const determinismOk =
    !resA.nanDetected &&
    !resB.nanDetected &&
    resA.replayHash === resB.replayHash &&
    resA.score === resB.score &&
    resA.barsCleared === resB.barsCleared;

  checks.push({
    gateId: 'headless_determinism',
    passed: determinismOk,
    severity: 'blocker',
    metrics: {
      replayHashA: resA.replayHash,
      replayHashB: resB.replayHash,
      ticks: resA.ticks,
      score: resA.score,
      barsCleared: resA.barsCleared,
      nanDetected: resA.nanDetected || resB.nanDetected,
    },
    findings: determinismOk
      ? [`Deterministic replay hash ${resA.replayHash} matched across 60s runs.`]
      : ['Headless simulation failed determinism or stability check.'],
  });

  // 3. Fairness, Reaction Window & Playability
  const hasSlidingBars = Boolean(p['behaviors.sliding_bar_spawner']);
  const isSideScroller = Boolean(p['world.side_scroll_tilemap']);
  const isGridPuzzle = Boolean(p['world.grid_path_board']);
  const declaredReactionMs = hasSlidingBars
    ? Number(p['behaviors.sliding_bar_spawner']?.minReactionWindowMs ?? 0)
    : 300;
  const noviceSim = createStudioSimulation(pkg, { seed: `${pkg.slug}:cert:novice` });
  const noviceRes = noviceSim.runHeadlessBot(30, 'novice');

  const fairnessFindings: string[] = [];
  if (isGridPuzzle) {
    const gridSize = Number(p['world.grid_path_board']?.gridSize ?? 6);
    if (gridSize < 4 || gridSize > 8) {
      fairnessFindings.push(`Configured gridSize (${gridSize}) must stay within 4..8.`);
    }
    if (!resA.puzzleSolved) {
      fairnessFindings.push('Solver bot did not finish the generated grid puzzle within 60s.');
    }
    if (resA.score <= 0) {
      fairnessFindings.push('Grid puzzle run scored 0 points.');
    }
  } else if (isSideScroller) {
    const horizSpeed = Number(p['physics.platformer_2d']?.horizontalSpeed ?? 240);
    const jumpVel = Number(p['physics.platformer_2d']?.jumpVelocity ?? 560);
    const grav = Number(p['physics.platformer_2d']?.gravity ?? 1500);
    const singleJumpReach = horizSpeed * ((2 * jumpVel) / Math.max(200, grav));
    const maxGap = Number(p['world.side_scroll_tilemap']?.maxGapWidthPx ?? 110);
    if (maxGap > singleJumpReach * 0.9) {
      fairnessFindings.push(
        `Configured maxGapWidthPx (${maxGap}px) exceeds single-jump reach (${Math.round(singleJumpReach)}px).`
      );
    }
    const dist = resA.distanceReachedPx ?? 0;
    if (!resA.goalReached && dist < 600) {
      fairnessFindings.push(
        `Skilled bot only traversed ${dist}px without reaching goal (expected goal completion or >= 600px).`
      );
    }
    if (resA.score <= 0) {
      fairnessFindings.push('Skilled side-scroller run scored 0 points (check collectibles/goal setup).');
    }
  } else {
    if (declaredReactionMs < 220) {
      fairnessFindings.push(
        `Reaction window ${declaredReactionMs}ms is below 220ms human fairness threshold.`
      );
    }
    if (hasSlidingBars && resA.barsCleared < 2) {
      fairnessFindings.push(
        `Skilled bot only cleared ${resA.barsCleared} sliding bars (expected >= 2). Check jump/gravity vs floor spacing.`
      );
    }
    if (hasSlidingBars && resA.minObservedReactionMs < 200) {
      fairnessFindings.push(
        `Minimum observed reaction window ${resA.minObservedReactionMs}ms fell below 200ms.`
      );
    }
  }

  checks.push({
    gateId: 'fairness_difficulty',
    passed: fairnessFindings.length === 0,
    severity: 'blocker',
    metrics: isGridPuzzle
      ? {
          worldMode: 'grid_puzzle',
          skilledSolved: Boolean(resA.puzzleSolved),
          uniqueSolutionVerified: Boolean(resA.uniqueSolutionVerified),
          movesTaken: resA.movesTaken ?? 0,
          noviceSolved: Boolean(noviceRes.puzzleSolved),
        }
      : isSideScroller
        ? {
            worldMode: 'side_scroll',
            skilledGoalReached: Boolean(resA.goalReached),
            skilledDistancePx: resA.distanceReachedPx ?? 0,
            skilledCollectibles: resA.collectiblesCollected ?? 0,
            noviceDistancePx: noviceRes.distanceReachedPx ?? 0,
          }
        : {
            declaredMinReactionMs: declaredReactionMs,
            observedMinReactionMs: resA.minObservedReactionMs,
            skilledBarsCleared: resA.barsCleared,
            skilledStatus: resA.status,
            noviceBarsCleared: noviceRes.barsCleared,
          },
    findings:
      fairnessFindings.length > 0
        ? fairnessFindings
        : isGridPuzzle
          ? [
              `Grid puzzle fairness passed (solved in ${resA.movesTaken ?? 0} moves, unique=${Boolean(resA.uniqueSolutionVerified)}).`,
            ]
          : isSideScroller
            ? [
                `Side-scroller fairness passed (skilled ${resA.goalReached ? 'reached goal' : `${resA.distanceReachedPx ?? 0}px`}, ${resA.collectiblesCollected ?? 0} collectibles).`,
              ]
            : [
                `Fairness passed (skilled cleared ${resA.barsCleared} bars, min reaction ${resA.minObservedReactionMs}ms).`,
              ],
  });

  // 4. Responsive Viewport Bounds (Portrait 390x844 + Desktop 1280x720)
  const simMobile = createStudioSimulation(pkg, {
    seed: `${pkg.slug}:cert:mobile`,
    viewportWidth: 390,
    viewportHeight: 844,
  });
  const resMobile = simMobile.runHeadlessBot(15, 'skilled');

  const simDesktop = createStudioSimulation(pkg, {
    seed: `${pkg.slug}:cert:desktop`,
    viewportWidth: 1280,
    viewportHeight: 720,
  });
  const resDesktop = simDesktop.runHeadlessBot(15, 'skilled');

  const viewportOob = resMobile.outOfBoundsCount + resDesktop.outOfBoundsCount;
  checks.push({
    gateId: 'responsive_viewport',
    passed: viewportOob === 0,
    severity: 'blocker',
    metrics: {
      mobileOutOfBounds: resMobile.outOfBoundsCount,
      desktopOutOfBounds: resDesktop.outOfBoundsCount,
    },
    findings:
      viewportOob === 0
        ? ['Actors and bars remained within portrait (390x844) and desktop (1280x720) safe bounds.']
        : [`Detected ${viewportOob} horizontal out-of-bounds violations across responsive viewports.`],
  });

  // 5. Visual & Brand Alignment
  const pres = p['presentation.luminous_vertical_stage'];
  const subscribesGlobalVisual = pres ? pres.subscribeGlobalVisualSettings === true : false;
  const visualFindings: string[] = [];
  if (!pres) {
    visualFindings.push('Missing presentation.luminous_vertical_stage capability.');
  } else if (!subscribesGlobalVisual) {
    visualFindings.push('Presentation must subscribe to global platform-visual-settings.ts.');
  }
  if (!pkg.spec.assets.paletteId.trim()) {
    visualFindings.push('Missing non-empty paletteId.');
  }

  checks.push({
    gateId: 'visual_brand_alignment',
    passed: visualFindings.length === 0,
    severity: 'blocker',
    metrics: {
      paletteId: pkg.spec.assets.paletteId,
      subscribesGlobalVisualSettings: subscribesGlobalVisual,
    },
    findings:
      visualFindings.length > 0
        ? visualFindings
        : ['Visual preset subscribes to global Neon Glow & Studio Lighting tokens.'],
  });

  // 6. Asset & Bundle Budget (<150 KB per asset, <64 KB package JSON)
  const jsonBytes = new TextEncoder().encode(JSON.stringify(pkg)).length;
  const budgetFindings: string[] = [];
  if (jsonBytes > MAX_PACKAGE_JSON_BYTES) {
    budgetFindings.push(
      `Package JSON size (${jsonBytes} B) exceeds 64 KB cap (${MAX_PACKAGE_JSON_BYTES} B).`
    );
  }
  let maxAssetBytesObserved = 0;
  for (const [assetKey, byteSize] of Object.entries(options?.assetByteSizes ?? {})) {
    maxAssetBytesObserved = Math.max(maxAssetBytesObserved, byteSize);
    if (byteSize > MAX_ASSET_BYTES) {
      budgetFindings.push(
        `Asset "${assetKey}" (${byteSize} B) exceeds 150 KB production budget.`
      );
    }
  }
  for (const [assetKey, url] of Object.entries(pkg.spec.assets.spriteSheetUrls)) {
    const uriBytes = estimateDataUriBytes(url);
    maxAssetBytesObserved = Math.max(maxAssetBytesObserved, uriBytes);
    if (uriBytes > MAX_ASSET_BYTES) {
      budgetFindings.push(
        `Embedded sprite data URI "${assetKey}" (${uriBytes} B) exceeds 150 KB cap.`
      );
    }
  }

  checks.push({
    gateId: 'asset_bundle_budget',
    passed: budgetFindings.length === 0,
    severity: 'blocker',
    metrics: {
      packageJsonBytes: jsonBytes,
      maxAssetBytesObserved,
    },
    findings:
      budgetFindings.length > 0
        ? budgetFindings
        : [`Package (${jsonBytes} B) and asset budgets within production limits.`],
  });

  // 7. Audio & Mastering Compliance
  const audioCap = p['audio.adaptive_tempo_synth'];
  const audioBusOk = audioCap ? audioCap.useEarSafeMasterBus === true : false;
  const masterCeiling = Number(audioCap?.masterCeiling ?? 1);
  const audioFindings: string[] = [];
  if (!audioCap) {
    audioFindings.push('Missing audio.adaptive_tempo_synth capability.');
  } else {
    if (!audioBusOk) {
      audioFindings.push('Audio must route through EarSafeMasterBus.');
    }
    if (masterCeiling > 0.95) {
      audioFindings.push(`Master ceiling ${masterCeiling} exceeds safe 0.95 limit.`);
    }
  }

  checks.push({
    gateId: 'audio_mastering',
    passed: audioFindings.length === 0,
    severity: 'blocker',
    metrics: {
      useEarSafeMasterBus: audioBusOk,
      masterCeiling,
      targetLufs: pkg.spec.audio.targetLufs,
    },
    findings:
      audioFindings.length > 0
        ? audioFindings
        : ['Audio routes cleanly through EarSafeMasterBus within safe headroom.'],
  });

  // 8. Scoring & Security Integrity (validate raw submitted bounds before normalization fallback)
  const submittedThresholds = Array.isArray(rawScoring.starThresholds)
    ? rawScoring.starThresholds.map((n) => Number(n))
    : [...pkg.spec.scoring.starThresholds];
  const monotonicStars =
    submittedThresholds.length === 5 &&
    submittedThresholds.every(
      (n, i) => Number.isFinite(n) && n > 0 && (i === 0 || n > (submittedThresholds[i - 1] ?? 0))
    );
  const submittedMaxRaw =
    rawScoring.maxValidRawScore !== undefined
      ? Number(rawScoring.maxValidRawScore)
      : pkg.spec.scoring.maxValidRawScore;
  const submittedMaxPerSec =
    rawScoring.maxScorePerSecond !== undefined
      ? Number(rawScoring.maxScorePerSecond)
      : pkg.spec.scoring.maxScorePerSecond;
  const ceilingValid =
    Number.isFinite(submittedMaxRaw) && submittedMaxRaw > (submittedThresholds[4] ?? 0);
  const securityFindings: string[] = [];
  if (!monotonicStars) {
    securityFindings.push('scoring.starThresholds must contain 5 strictly ascending positive integers.');
  }
  if (!ceilingValid) {
    securityFindings.push('scoring.maxValidRawScore must exceed the 5-star threshold.');
  }
  if (!Number.isFinite(submittedMaxPerSec) || submittedMaxPerSec <= 0) {
    securityFindings.push('scoring.maxScorePerSecond must be positive.');
  }

  checks.push({
    gateId: 'scoring_security',
    passed: securityFindings.length === 0,
    severity: 'blocker',
    metrics: {
      monotonicStars,
      maxValidRawScore: submittedMaxRaw,
      maxScorePerSecond: submittedMaxPerSec,
    },
    findings:
      securityFindings.length > 0
        ? securityFindings
        : ['Scoring star bands and server anti-cheat sanity caps verified.'],
  });

  const passedCount = checks.filter((c) => c.passed).length;
  const certified = checks.every((c) => c.severity !== 'blocker' || c.passed);

  return {
    packageId: pkg.packageId,
    packageVersion: pkg.version,
    certified,
    score: Math.round((passedCount / checks.length) * 100),
    certifiedAt: options?.nowIso ?? new Date().toISOString(),
    checks,
  };
}

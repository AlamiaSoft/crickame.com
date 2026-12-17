import type { MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';
import {
  applyDomThemeOverride,
  hydrateActiveStudioProject,
  mountCanvasBackdropStyle,
  mountStudioRemixBanner,
  resolveWorldSpecOverride,
} from '../../services/studio-slot-runtime';
import type { ArcadeUgcCreation } from './arcadeUgc';
import type { CarromEngine, CarromHudSnapshot } from './carromEngine';
import type {
  ClassicLudoEngine,
  ClassicLudoHudSnapshot,
  ClassicLudoMatchConfig,
} from './classicLudoEngine';
import type { HudSnapshot, OrbitSnapEngine } from './engine';
import type { FlipHudSnapshot, FlipStickEngine } from './flipEngine';
import type { GolfHudSnapshot, PocketGolfEngine } from './golfEngine';
import type { GolfUgcCourse } from './golfUgc';
import type { HordeHudSnapshot, TinyHordeEngine } from './hordeEngine';
import type { LudoEngine, LudoHudSnapshot } from './ludoEngine';
import type { MergeDropEngine, MergeHudSnapshot } from './mergeEngine';
import type { RicochetEngine, RicochetHudSnapshot } from './ricochetEngine';
import type { SliceBalanceEngine, SliceHudSnapshot } from './sliceEngine';
import type { StackCrushEngine, StackHudSnapshot } from './stackEngine';
import type {
  BladeSkin,
  DuelChallenge,
  GameId,
  GameMode,
  GameState,
  HordeUpgradeOption,
  RunStats,
  SavedProgress,
} from './types';

export interface ArcadeEngineRefs {
  orbit: MutableRefObject<OrbitSnapEngine | null>;
  horde: MutableRefObject<TinyHordeEngine | null>;
  ricochet: MutableRefObject<RicochetEngine | null>;
  stack: MutableRefObject<StackCrushEngine | null>;
  merge: MutableRefObject<MergeDropEngine | null>;
  slice: MutableRefObject<SliceBalanceEngine | null>;
  flip: MutableRefObject<FlipStickEngine | null>;
  golf: MutableRefObject<PocketGolfEngine | null>;
  carrom: MutableRefObject<CarromEngine | null>;
  ludo: MutableRefObject<LudoEngine | null>;
  classic_ludo: MutableRefObject<ClassicLudoEngine | null>;
}

export interface HudSetters {
  orbit: (snapshot: HudSnapshot) => void;
  horde: (snapshot: HordeHudSnapshot) => void;
  ricochet: (snapshot: RicochetHudSnapshot) => void;
  stack: (snapshot: StackHudSnapshot) => void;
  merge: (snapshot: MergeHudSnapshot) => void;
  slice: (snapshot: SliceHudSnapshot) => void;
  flip: (snapshot: FlipHudSnapshot) => void;
  golf: (snapshot: GolfHudSnapshot) => void;
  carrom: (snapshot: CarromHudSnapshot) => void;
  ludo: (snapshot: LudoHudSnapshot) => void;
  classic_ludo: (snapshot: ClassicLudoHudSnapshot) => void;
}

export interface MountArcadeEngineParams {
  canvas: HTMLCanvasElement;
  activeGame: GameId;
  mode: GameMode;
  activeDuel: DuelChallenge | null;
  skins: SavedProgress['equippedCosmetics'];
  sliceBladeSkin: BladeSkin;
  customGolf: { course: GolfUgcCourse; verifyMode: boolean } | null;
  customUgc: { creation: ArcadeUgcCreation; verifyMode: boolean } | null;
  classicLudoConfig: ClassicLudoMatchConfig | null;
  refs: ArcadeEngineRefs;
  hudSetters: HudSetters;
  onHordeLevelUp: (options: HordeUpgradeOption[]) => void;
  onGameOver: (stats: RunStats) => void;
  onVisibilityPause: () => void;
  onGolfVerified: (verifiedCourse: GolfUgcCourse) => void;
  onArcadeUgcVerified: (verifiedCreation: ArcadeUgcCreation) => void;
}

interface MountableEngine {
  resize: () => void;
  getState: () => string;
  pause: () => void;
  stopLoop: () => void;
}

/**
 * Dynamically imports the active game engine bundle (preserving ADR-009 code-splitting),
 * mounts it onto the arena canvas, binds window resize and tab-visibility pause listeners,
 * and returns a synchronous cleanup callback for React's useEffect teardown.
 */
const STUDIO_SUITE_ROUTE_MAP: Partial<
  Record<GameId, { baseGameId: string; route: string }>
> = {
  slice: { baseGameId: 'slice-balance', route: '/arcade/slice-balance' },
  merge: { baseGameId: 'snack-drop', route: '/arcade/snack-drop' },
  horde: { baseGameId: 'tiny-horde', route: '/arcade/tiny-horde' },
  stack: { baseGameId: 'stack-crush', route: '/arcade/stack-crush' },
  flip: { baseGameId: 'flip-stick', route: '/arcade/flip-stick' },
  golf: { baseGameId: 'pocket-golf', route: '/arcade/pocket-golf' },
  ricochet: { baseGameId: 'ricochet-shot', route: '/arcade/ricochet-shot' },
  carrom: { baseGameId: 'carrom-strike', route: '/board/carrom-strike' },
  ludo: { baseGameId: 'turbo-ludo', route: '/board/turbo-ludo' },
  classic_ludo: { baseGameId: 'classic-ludo', route: '/board/classic-ludo' },
};

export function mountArcadeEngine(params: MountArcadeEngineParams): () => void {
  const {
    canvas,
    activeGame,
    mode,
    activeDuel,
    skins,
    sliceBladeSkin,
    customGolf,
    customUgc,
    classicLudoConfig,
    refs,
    hudSetters,
    onHordeLevelUp,
    onGameOver,
    onVisibilityPause,
    onGolfVerified,
    onArcadeUgcVerified,
  } = params;

  let cancelled = false;
  let teardown: (() => void) | null = null;

  let studioCleanups: Array<() => void> = [];
  const disposeStudioHost = () => {
    for (const fn of studioCleanups) fn();
    studioCleanups = [];
  };
  const studioMeta = STUDIO_SUITE_ROUTE_MAP[activeGame];
  if (studioMeta) {
    const applySuiteStudio = (proj: ReturnType<typeof hydrateActiveStudioProject>) => {
      disposeStudioHost();
      if (!proj || cancelled) return;
      studioCleanups.push(applyDomThemeOverride(proj));
      studioCleanups.push(mountStudioRemixBanner(proj, studioMeta.route));
      studioCleanups.push(mountCanvasBackdropStyle(canvas, resolveWorldSpecOverride(proj)));
    };
    applySuiteStudio(hydrateActiveStudioProject(studioMeta.baseGameId, applySuiteStudio));
  }

  const attachLifecycle = (engine: MountableEngine, clearRef: () => void) => {
    let resizeRaf: number | null = null;
    const scheduleResize = () => {
      if (resizeRaf !== null) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = null;
        if (!cancelled) engine.resize();
      });
    };
    const onResize = () => scheduleResize();
    const onVis = () => {
      if (document.hidden && engine.getState() === 'PLAYING') {
        engine.pause();
        onVisibilityPause();
      }
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVis);

    let observer: ResizeObserver | null = null;
    const observeTarget = canvas.parentElement ?? canvas;
    if (typeof ResizeObserver !== 'undefined' && observeTarget) {
      observer = new ResizeObserver(() => scheduleResize());
      observer.observe(observeTarget);
    }

    // Ensure initial fit after flex container commits layout
    scheduleResize();

    teardown = () => {
      if (resizeRaf !== null) {
        window.cancelAnimationFrame(resizeRaf);
        resizeRaf = null;
      }
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVis);
      engine.stopLoop();
      clearRef();
    };
  };

  const completeUgcVerification = (
    verifiedCreation: ArcadeUgcCreation,
    metric: number,
    stopFn: () => void
  ) => {
    const updated: ArcadeUgcCreation = {
      ...verifiedCreation,
      verified: true,
      verifiedMetric: metric,
    };
    stopFn();
    onArcadeUgcVerified(updated);
  };

  void (async () => {
    if (activeGame === 'orbit') {
      const { OrbitSnapEngine } = await import('./engine');
      if (cancelled) return;
      const engine = new OrbitSnapEngine(
        canvas,
        {
          onHudUpdate: hudSetters.orbit,
          onGameOver,
        },
        skins.orbit
      );
      refs.orbit.current = engine;
      if (customUgc && customUgc.creation.game === 'orbit') {
        const c = customUgc.creation as ArcadeUgcCreation<'orbit'>;
        engine.startCustomConstellation(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (score) =>
            completeUgcVerification(c, score, () => {
              engine.stopLoop();
              refs.orbit.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();
      attachLifecycle(engine, () => {
        refs.orbit.current = null;
      });
    } else if (activeGame === 'horde') {
      const { TinyHordeEngine } = await import('./hordeEngine');
      if (cancelled) return;
      const engine = new TinyHordeEngine(
        canvas,
        {
          onHudUpdate: hudSetters.horde,
          onLevelUp: onHordeLevelUp,
          onGameOver,
        },
        skins.horde
      );
      refs.horde.current = engine;
      if (customUgc && customUgc.creation.game === 'horde') {
        const c = customUgc.creation as ArcadeUgcCreation<'horde'>;
        engine.startCustomSector(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (kills) =>
            completeUgcVerification(c, kills, () => {
              engine.stopLoop();
              refs.horde.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();
      attachLifecycle(engine, () => {
        refs.horde.current = null;
      });
    } else if (activeGame === 'stack') {
      const { StackCrushEngine } = await import('./stackEngine');
      if (cancelled) return;
      const engine = new StackCrushEngine(
        canvas,
        {
          onHudUpdate: hudSetters.stack,
          onGameOver,
        },
        skins.stack
      );
      refs.stack.current = engine;
      if (customUgc && customUgc.creation.game === 'stack') {
        const c = customUgc.creation as ArcadeUgcCreation<'stack'>;
        engine.startCustomChallenge(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (floors) =>
            completeUgcVerification(c, floors, () => {
              engine.stopLoop();
              refs.stack.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();
      attachLifecycle(engine, () => {
        refs.stack.current = null;
      });
    } else if (activeGame === 'merge') {
      const { MergeDropEngine } = await import('./mergeEngine');
      if (cancelled) return;
      const engine = new MergeDropEngine(
        canvas,
        {
          onHudUpdate: hudSetters.merge,
          onGameOver,
        },
        skins.merge
      );
      refs.merge.current = engine;
      if (customUgc && customUgc.creation.game === 'merge') {
        const c = customUgc.creation as ArcadeUgcCreation<'merge'>;
        engine.startCustomChallenge(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (score) =>
            completeUgcVerification(c, score, () => {
              engine.stopLoop();
              refs.merge.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();
      attachLifecycle(engine, () => {
        refs.merge.current = null;
      });
    } else if (activeGame === 'slice') {
      const { SliceBalanceEngine } = await import('./sliceEngine');
      if (cancelled) return;
      const engine = new SliceBalanceEngine(
        canvas,
        {
          onHudUpdate: hudSetters.slice,
          onGameOver,
        },
        sliceBladeSkin
      );
      refs.slice.current = engine;
      if (customUgc && customUgc.creation.game === 'slice') {
        const c = customUgc.creation as ArcadeUgcCreation<'slice'>;
        engine.startCustomShape(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (errPct) =>
            completeUgcVerification(c, Number(errPct.toFixed(1)), () => {
              engine.stopLoop();
              refs.slice.current = null;
            }),
        });
      } else {
        engine.startNewRun(mode, activeDuel);
      }
      engine.startLoop();
      attachLifecycle(engine, () => {
        refs.slice.current = null;
      });
    } else if (activeGame === 'flip') {
      const { FlipStickEngine } = await import('./flipEngine');
      if (cancelled) return;
      const engine = new FlipStickEngine(
        canvas,
        {
          onHudUpdate: hudSetters.flip,
          onGameOver,
        },
        skins.flip
      );
      refs.flip.current = engine;
      engine.startRun(mode, activeDuel);
      attachLifecycle(engine, () => {
        refs.flip.current = null;
      });
    } else if (activeGame === 'ricochet') {
      const { RicochetEngine } = await import('./ricochetEngine');
      if (cancelled) return;
      const engine = new RicochetEngine(
        canvas,
        {
          onHudUpdate: hudSetters.ricochet,
          onGameOver,
        },
        skins.ricochet
      );
      refs.ricochet.current = engine;
      if (customUgc && customUgc.creation.game === 'ricochet') {
        const c = customUgc.creation as ArcadeUgcCreation<'ricochet'>;
        engine.startCustomPuzzle(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (shotsUsed) =>
            completeUgcVerification(c, shotsUsed, () => {
              engine.stopLoop();
              refs.ricochet.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }
      attachLifecycle(engine, () => {
        refs.ricochet.current = null;
      });
    } else if (activeGame === 'carrom') {
      const { CarromEngine } = await import('./carromEngine');
      if (cancelled) return;
      const engine = new CarromEngine(
        canvas,
        {
          onHudUpdate: hudSetters.carrom,
          onGameOver,
        },
        skins.carrom
      );
      refs.carrom.current = engine;
      if (customUgc && customUgc.creation.game === 'carrom') {
        const c = customUgc.creation as ArcadeUgcCreation<'carrom'>;
        engine.startCustomTrickshot(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (shotsUsed) =>
            completeUgcVerification(c, shotsUsed, () => {
              engine.stopLoop();
              refs.carrom.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }
      attachLifecycle(engine, () => {
        refs.carrom.current = null;
      });
    } else if (activeGame === 'ludo') {
      const { LudoEngine } = await import('./ludoEngine');
      if (cancelled) return;
      const engine = new LudoEngine(
        canvas,
        {
          onHudUpdate: hudSetters.ludo,
          onGameOver,
        },
        skins.ludo
      );
      refs.ludo.current = engine;
      if (customUgc && customUgc.creation.game === 'ludo') {
        const c = customUgc.creation as ArcadeUgcCreation<'ludo'>;
        engine.startCustomPreset(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (turns) =>
            completeUgcVerification(c, turns, () => {
              engine.stopLoop();
              refs.ludo.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel);
      }
      attachLifecycle(engine, () => {
        refs.ludo.current = null;
      });
    } else if (activeGame === 'classic_ludo') {
      const { ClassicLudoEngine } = await import('./classicLudoEngine');
      if (cancelled) return;
      const engine = new ClassicLudoEngine(
        canvas,
        {
          onHudUpdate: hudSetters.classic_ludo,
          onGameOver,
        },
        skins.classic_ludo
      );
      refs.classic_ludo.current = engine;
      if (customUgc && customUgc.creation.game === 'classic_ludo') {
        const c = customUgc.creation as ArcadeUgcCreation<'classic_ludo'>;
        engine.startCustomPreset(c.data, {
          title: c.title,
          verifyMode: customUgc.verifyMode,
          onVerified: (turns) =>
            completeUgcVerification(c, turns, () => {
              engine.stopLoop();
              refs.classic_ludo.current = null;
            }),
        });
      } else {
        engine.startRun(mode, activeDuel, classicLudoConfig ?? undefined);
      }
      attachLifecycle(engine, () => {
        refs.classic_ludo.current = null;
      });
    } else {
      const { PocketGolfEngine } = await import('./golfEngine');
      if (cancelled) return;
      const engine = new PocketGolfEngine(
        canvas,
        {
          onHudUpdate: hudSetters.golf,
          onGameOver,
        },
        skins.golf
      );
      refs.golf.current = engine;
      if (customGolf) {
        engine.startCustomHole(customGolf.course.level, {
          title: customGolf.course.title,
          verifyMode: customGolf.verifyMode,
          onVerified: (strokes) => {
            const verifiedCourse: GolfUgcCourse = {
              ...customGolf.course,
              verified: true,
              verifiedStrokes: strokes,
              level: {
                ...customGolf.course.level,
                biome: customGolf.course.biome,
                par: customGolf.course.par,
              },
            };
            engine.stopLoop();
            refs.golf.current = null;
            onGolfVerified(verifiedCourse);
          },
        });
      } else {
        engine.startRun(mode, activeDuel);
      }
      attachLifecycle(engine, () => {
        refs.golf.current = null;
      });
    }
  })();

  return () => {
    cancelled = true;
    disposeStudioHost();
    teardown?.();
  };
}

export function createCanvasPointerHandlers(params: {
  activeGame: GameId;
  gameState: GameState;
  refs: ArcadeEngineRefs;
  unlockAudio: () => void;
}) {
  const { activeGame, gameState, refs, unlockAudio } = params;

  const handlePointerRelease = (pointerId: number, clientX: number, clientY: number) => {
    if (activeGame === 'horde') {
      refs.horde.current?.handlePointerUp(pointerId);
    } else if (activeGame === 'merge' && gameState === 'PLAYING') {
      refs.merge.current?.handlePointerUp(pointerId, clientX);
    } else if (activeGame === 'slice' && gameState === 'PLAYING') {
      refs.slice.current?.handlePointerUp(pointerId, clientX, clientY);
    } else if (activeGame === 'golf' && gameState === 'PLAYING') {
      refs.golf.current?.handlePointerUp(clientX, clientY);
    } else if (activeGame === 'ricochet' && gameState === 'PLAYING') {
      refs.ricochet.current?.handlePointerUp(clientX, clientY);
    } else if (activeGame === 'carrom' && gameState === 'PLAYING') {
      refs.carrom.current?.handlePointerUp(clientX, clientY);
    }
  };

  return {
    onPointerDown: (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (gameState !== 'PLAYING') return;
      unlockAudio();
      if (activeGame === 'orbit') {
        refs.orbit.current?.triggerAction();
      } else if (activeGame === 'stack') {
        refs.stack.current?.triggerDrop();
      } else if (activeGame === 'flip') {
        refs.flip.current?.flipGravity();
      } else if (activeGame === 'ludo') {
        refs.ludo.current?.handlePointerDown(e.clientX, e.clientY);
      } else if (activeGame === 'classic_ludo') {
        refs.classic_ludo.current?.handlePointerDown(e.clientX, e.clientY);
      } else if (activeGame === 'ricochet') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.ricochet.current?.handlePointerDown(e.clientX, e.clientY);
      } else if (activeGame === 'carrom') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.carrom.current?.handlePointerDown(e.clientX, e.clientY);
      } else if (activeGame === 'golf') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.golf.current?.handlePointerDown(e.clientX, e.clientY);
      } else if (activeGame === 'merge') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.merge.current?.handlePointerDown(e.pointerId, e.clientX);
      } else if (activeGame === 'slice') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.slice.current?.handlePointerDown(e.pointerId, e.clientX, e.clientY);
      } else {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        refs.horde.current?.handlePointerDown(e.pointerId, e.clientX, e.clientY);
      }
    },
    onPointerMove: (e: ReactPointerEvent<HTMLCanvasElement>) => {
      if (gameState !== 'PLAYING') return;
      if (activeGame === 'horde') {
        refs.horde.current?.handlePointerMove(e.pointerId, e.clientX, e.clientY);
      } else if (activeGame === 'merge') {
        refs.merge.current?.handlePointerMove(e.pointerId, e.clientX);
      } else if (activeGame === 'slice') {
        refs.slice.current?.handlePointerMove(e.pointerId, e.clientX, e.clientY);
      } else if (activeGame === 'golf') {
        refs.golf.current?.handlePointerMove(e.clientX, e.clientY);
      } else if (activeGame === 'ricochet') {
        refs.ricochet.current?.handlePointerMove(e.clientX, e.clientY);
      } else if (activeGame === 'carrom') {
        refs.carrom.current?.handlePointerMove(e.clientX, e.clientY);
      }
    },
    onPointerUp: (e: ReactPointerEvent<HTMLCanvasElement>) => {
      handlePointerRelease(e.pointerId, e.clientX, e.clientY);
    },
    onPointerCancel: (e: ReactPointerEvent<HTMLCanvasElement>) => {
      handlePointerRelease(e.pointerId, e.clientX, e.clientY);
    },
  };
}

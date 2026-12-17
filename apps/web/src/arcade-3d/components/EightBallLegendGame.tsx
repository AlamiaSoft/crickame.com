import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Box,
  Calendar,
  Camera,
  Check,
  Compass,
  Crosshair,
  Crown,
  Film,
  Flag,
  Layers,
  Lock,
  Magnet,
  PencilRuler,
  Play,
  RotateCcw,
  Shapes,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { EditorUI } from '../editor/EditorUI';
import {
  PLATFORM_STUDIO_PRESETS,
  getPlatformVisualSettings,
  resetPlatformVisualSettings,
  subscribePlatformVisualSettings,
  updatePlatformVisualSettings,
} from '../../services/platform-visual-settings';
import {
  resolveCueSkinOverride,
  resolvePoolBaizeOverride,
} from '../../services/studio-slot-runtime';
import { useStudioProject3D } from './Platform3DWrapper';
import { CUE_SKINS, getCueSkinById, isCueUnlocked } from '../game/pool/cues';
import {
  LETTER_BLUEPRINTS,
  LETTER_CATEGORIES,
  LetterCategory,
  createEditorPresetFromLetter,
  generateDailyGolfTour,
  generateLetterClassicStage,
  generateLetterPuzzleStage,
  generatePocketGolfHole,
  getGolfScoreLabel,
} from '../game/pool/letterTables';
import { computeAIShot } from '../game/pool/PoolAI';
import { PoolAudio } from '../game/pool/PoolAudio';
import { PoolPhysicsEngine, TurnOutcome } from '../game/pool/PhysicsEngine';
import { Renderer2D } from '../game/pool/Renderer2D';
import { Renderer3D } from '../game/pool/Renderer3D';
import {
  CAMPAIGN_STAGES,
  CAMPAIGN_WORLDS,
  CLASSIC_8BALL_TABLES,
  getDailyTrickShotStage,
  getTotalStars,
  loadPoolSave,
  savePoolSave,
} from '../game/pool/stages';
import {
  BALL_STYLES,
  Camera3DMode,
  ClassicOpponent,
  ControlScheme,
  CueSpin,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  OutcomeCinematic,
  PlayPhase,
  PocketGolfStyle,
  PoolSaveData,
  StageDefinition,
  StudioVisualSettings,
  TABLE_BAIZE_PRESETS,
  TableBaizePresetId,
  TableVisualStyle,
  TrickShotBadge,
  resolveTableBaize,
} from '../game/pool/types';

interface EightBallLegendGameProps {
  onBackToHub: () => void;
  initialSharedStage?: StageDefinition;
}

type ScreenView = 'menu' | 'play' | 'editor';
type MenuTab = 'campaign' | 'golf' | 'letters' | 'classic' | 'daily' | 'workshop';
type ActiveContext =
  | { kind: 'campaign'; stageIndex: number }
  | { kind: 'classic'; tableId: string; opponent: ClassicOpponent }
  | { kind: 'daily'; dateKey: string }
  | {
      kind: 'golf_endless';
      holeNum: number;
      seed: number;
      golfStyle: PocketGolfStyle;
      arcadeObstacles: boolean;
      runDiff: number;
      runAces: number;
      runCleared: number;
    }
  | {
      kind: 'golf_tour';
      dateKey: string;
      holeIndex: number;
      holes: StageDefinition[];
      strokesByHole: number[];
      golfStyle: PocketGolfStyle;
      arcadeObstacles: boolean;
    }
  | { kind: 'editor_test'; editorStage: StageDefinition }
  | { kind: 'custom'; stage: StageDefinition };

function formatGolfDiff(diff: number): string {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

/** Mini architectural SVG preview generated straight from stage JSON polygons & pockets */
function StageSilhouetteSVG({
  stage,
  visualStyle = 'gamepad_neon',
  baizeId = 'stage_auto',
}: {
  stage: StageDefinition;
  visualStyle?: TableVisualStyle;
  baizeId?: TableBaizePresetId;
}) {
  const isNeon = visualStyle !== 'classic_club';
  const resolvedFelt = resolveTableBaize(baizeId, stage.theme.felt).felt;
  const gradId = `gp-neon-${stage.stageId}-${stage.golfMeta?.seed ?? 0}-${stage.title.length}`;
  return (
    <svg
      viewBox={`0 0 ${LOGICAL_WIDTH} ${LOGICAL_HEIGHT}`}
      className="h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#00f0ff" />
          <stop offset="52%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <rect width={LOGICAL_WIDTH} height={LOGICAL_HEIGHT} fill={isNeon ? '#060812' : '#070a12'} />
      {stage.playablePolygons
        .filter((p) => p.winding === 'CCW')
        .map((p, i) => {
          const pts = p.vertices.map((v) => `${v[0]},${v[1]}`).join(' ');
          return (
            <g key={`o-${i}`}>
              {isNeon && (
                <polygon
                  points={pts}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth={38}
                  strokeLinejoin="round"
                  opacity={0.45}
                />
              )}
              <polygon
                points={pts}
                fill={resolvedFelt}
                stroke={isNeon ? '#261b22' : stage.theme.rail}
                strokeWidth={28}
                strokeLinejoin="round"
              />
              {isNeon && (
                <polygon
                  points={pts}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth={5.5}
                  strokeLinejoin="round"
                  opacity={0.85}
                />
              )}
            </g>
          );
        })}
      {stage.playablePolygons
        .filter((p) => p.winding === 'CW')
        .map((p, i) => {
          const pts = p.vertices.map((v) => `${v[0]},${v[1]}`).join(' ');
          return (
            <g key={`h-${i}`}>
              <polygon
                points={pts}
                fill={isNeon ? '#1a141d' : stage.theme.rail}
                stroke={isNeon ? '#d4a353' : stage.theme.accent}
                strokeWidth={isNeon ? 10 : 8}
                strokeLinejoin="round"
              />
              {isNeon && (
                <polygon
                  points={pts}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth={4}
                  strokeLinejoin="round"
                  opacity={0.85}
                />
              )}
            </g>
          );
        })}
      {stage.mechanics.map((m, i) => {
        if (m.type === 'portal') {
          return <circle key={`m-${i}`} cx={m.x} cy={m.y} r={m.r} fill={m.color} opacity={0.85} />;
        }
        if (m.type === 'bumper') {
          return <circle key={`m-${i}`} cx={m.x} cy={m.y} r={m.r} fill="#f43f5e" />;
        }
        if (m.type === 'boost') {
          return (
            <rect
              key={`m-${i}`}
              x={m.x}
              y={m.y}
              width={m.w}
              height={m.h}
              rx={6}
              fill="#fbbf24"
              opacity={0.75}
            />
          );
        }
        if (m.type === 'breakable') {
          return (
            <rect
              key={`m-${i}`}
              x={m.x - m.w * 0.5}
              y={m.y - m.h * 0.5}
              width={m.w}
              height={m.h}
              fill="#7dd3fc"
              opacity={0.85}
            />
          );
        }
        if (m.type === 'gate') {
          return (
            <line
              key={`m-${i}`}
              x1={m.x1}
              y1={m.y1}
              x2={m.x2}
              y2={m.y2}
              stroke="#10b981"
              strokeWidth={12}
            />
          );
        }
        if (m.type === 'mover') {
          return (
            <line
              key={`m-${i}`}
              x1={m.x1}
              y1={m.y1}
              x2={m.x2}
              y2={m.y2}
              stroke="#fb7185"
              strokeWidth={16}
              strokeLinecap="round"
            />
          );
        }
        return null;
      })}
      {stage.pockets.map((pk, i) => {
        const isGolfCup = stage.mode === 'pocket_golf' && pk.type === 'standard';
        return (
          <g key={`p-${i}`}>
            {isGolfCup && (
              <circle
                cx={pk.x}
                cy={pk.y}
                r={pk.r + 18}
                fill="none"
                stroke="#34d399"
                strokeWidth={5}
                opacity={0.7}
              />
            )}
            <circle
              cx={pk.x}
              cy={pk.y}
              r={pk.r + 4}
              fill={pk.type === 'hazard' ? '#991b1b' : '#02040a'}
              stroke={pk.type === 'hazard' ? '#f43f5e' : isGolfCup ? '#34d399' : '#eab308'}
              strokeWidth={isGolfCup ? 8 : 6}
            />
          </g>
        );
      })}
      {stage.balls.map((b, i) => {
        const st = BALL_STYLES[b.num] ?? BALL_STYLES[1];
        return (
          <circle
            key={`b-${i}`}
            cx={b.x}
            cy={b.y}
            r={16}
            fill={st.color}
            stroke="#ffffff"
            strokeWidth={b.num === 8 ? 4 : 1.5}
          />
        );
      })}
    </svg>
  );
}

export function EightBallLegendGame({
  onBackToHub,
  initialSharedStage,
}: EightBallLegendGameProps) {
  const [saveData, setSaveData] = useState<PoolSaveData>(() => loadPoolSave());
  const [screen, setScreen] = useState<ScreenView>('menu');
  const [menuTab, setMenuTab] = useState<MenuTab>('campaign');
  const [classicOpponent, setClassicOpponent] = useState<ClassicOpponent>('ai');
  const [activeContext, setActiveContext] = useState<ActiveContext>({
    kind: 'campaign',
    stageIndex: 0,
  });
  const [editorInitialStage, setEditorInitialStage] = useState<StageDefinition | undefined>(
    undefined
  );
  const [letterFilter, setLetterFilter] = useState<'all' | LetterCategory>('all');
  const [letterSeeds, setLetterSeeds] = useState<Record<string, number>>({});
  const [golfStyle, setGolfStyle] = useState<PocketGolfStyle>('direct');
  const [golfObstacles, setGolfObstacles] = useState<boolean>(true);
  const [golfPreviewSeed, setGolfPreviewSeed] = useState<number>(101);

  // Renderer, Camera, Table Visual Style, Cue Skin & Compact Viewport State
  const [renderMode, setRenderMode] = useState<'2d' | '3d'>('2d');
  const golfRenderPrefRef = useRef<'2d' | '3d'>('2d');
  const standardRenderPrefRef = useRef<'2d' | '3d'>('3d');
  const [camera3DMode, setCamera3DMode] = useState<Camera3DMode>('overhead');
  const studio3D = useStudioProject3D();
  const studioCueOverride = resolveCueSkinOverride(studio3D?.studioProject ?? null);
  const studioBaizeOverride = resolvePoolBaizeOverride(studio3D?.studioProject ?? null);

  const [tableVisualStyle, setTableVisualStyle] = useState<TableVisualStyle>(
    () => getPlatformVisualSettings().visualStyle
  );
  const [tableBaizeId, setTableBaizeId] = useState<TableBaizePresetId>(
    () => studioBaizeOverride ?? loadPoolSave().tableBaizeId
  );
  const [studioSettings, setStudioSettings] = useState<StudioVisualSettings>(
    () => getPlatformVisualSettings().studio
  );
  const [outcomeCinematic, setOutcomeCinematic] = useState<OutcomeCinematic | null>(null);
  const [outcomeModalReady, setOutcomeModalReady] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [spinOpen, setSpinOpen] = useState(false);
  const [muted, setMuted] = useState(() => loadPoolSave().muted);
  const [selectedCueId, setSelectedCueId] = useState(
    () => studioCueOverride ?? loadPoolSave().selectedCueId
  );

  useEffect(() => {
    if (studioBaizeOverride) {
      setTableBaizeId(studioBaizeOverride);
      if (engineRef.current) engineRef.current.tableBaizeId = studioBaizeOverride;
    }
    if (studioCueOverride) {
      setSelectedCueId(studioCueOverride);
      if (engineRef.current) engineRef.current.cueSkinId = studioCueOverride;
    }
  }, [studioBaizeOverride, studioCueOverride]);
  const [controlScheme, setControlScheme] = useState<ControlScheme>(
    () => loadPoolSave().controlScheme
  );
  const [isCompactViewport, setIsCompactViewport] = useState(
    () => window.innerWidth < 900 || window.innerHeight < 620
  );

  // Live HUD mirrored state (synced cleanly on turn / input changes without thrashing React)
  const [hudPhase, setHudPhase] = useState<PlayPhase>('aiming');
  const [shotsRemaining, setShotsRemaining] = useState(6);
  const [shotsTaken, setShotsTaken] = useState(0);
  const [pullPower, setPullPower] = useState(0);
  const [isPullingPower, setIsPullingPower] = useState(false);
  const [spin, setSpin] = useState<CueSpin>({ x: 0, y: 0 });
  const [extendedAim, setExtendedAim] = useState(false);
  const [magnetPocket, setMagnetPocket] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canReplay, setCanReplay] = useState(false);
  const [isRecordingClip, setIsRecordingClip] = useState(false);
  const [copiedDailyToast, setCopiedDailyToast] = useState(false);
  const [stageTrickBadges, setStageTrickBadges] = useState<TrickShotBadge[]>([]);
  const [remainingBallNums, setRemainingBallNums] = useState<number[]>([]);
  const [turnOutcome, setTurnOutcome] = useState<TurnOutcome | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<string>('');
  const [classicHud, setClassicHud] = useState<{
    currentPlayer: 1 | 2;
    p1Group: string;
    p2Group: string;
    opponent: ClassicOpponent;
    winner: 1 | 2 | null;
    winReason: string;
  } | null>(null);

  const engineRef = useRef<PoolPhysicsEngine | null>(null);
  const audioRef = useRef<PoolAudio | null>(null);
  const canvas2DRef = useRef<HTMLCanvasElement | null>(null);
  const renderer2DRef = useRef<Renderer2D | null>(null);
  const mount3DRef = useRef<HTMLDivElement | null>(null);
  const renderer3DRef = useRef<Renderer3D | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const sharedLaunchedRef = useRef(false);

  // Drag aiming & pull-bar state stored in refs for zero-lag pointer handling
  const pointerStateRef = useRef<{
    active: boolean;
    mode: 'slingshot' | 'rotate';
    startX: number;
    startY: number;
  }>({ active: false, mode: 'rotate', startX: 0, startY: 0 });
  const pullBarRef = useRef<{ active: boolean; startY: number; power: number }>({
    active: false,
    startY: 0,
    power: 0,
  });
  const fineWheelRef = useRef<{ active: boolean; lastY: number }>({ active: false, lastY: 0 });
  const keysHeldRef = useRef<Set<string>>(new Set());
  const aiTimerRef = useRef<number>(0);
  const outcomeTimerRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      window.clearTimeout(outcomeTimerRef.current);
    };
  }, []);

  if (!audioRef.current) {
    audioRef.current = new PoolAudio(muted);
  }

  const dailyChallenge = useMemo(() => getDailyTrickShotStage(), []);
  const dailyGolfTour = useMemo(
    () => generateDailyGolfTour(dailyChallenge.dateKey, golfStyle, golfObstacles),
    [dailyChallenge.dateKey, golfStyle, golfObstacles]
  );
  const golfSampleHole = useMemo(
    () =>
      generatePocketGolfHole({
        holeNum: 1,
        seed: golfPreviewSeed,
        golfStyle,
        arcadeObstacles: golfObstacles,
      }),
    [golfPreviewSeed, golfStyle, golfObstacles]
  );
  const totalStars = useMemo(() => getTotalStars(saveData), [saveData]);

  // Responsive mobile/tablet compact viewport detector
  useEffect(() => {
    const updateCompact = () => {
      const compact = window.innerWidth < 900 || window.innerHeight < 620;
      setIsCompactViewport(compact);
      if (engineRef.current) {
        engineRef.current.compactViewport = compact;
      }
    };
    updateCompact();
    window.addEventListener('resize', updateCompact);
    return () => window.removeEventListener('resize', updateCompact);
  }, []);

  const syncHudFromEngine = useCallback((eng: PoolPhysicsEngine) => {
    setHudPhase(eng.phase);
    setShotsRemaining(eng.shotsRemaining);
    setShotsTaken(eng.shotsTaken);
    setExtendedAim(eng.activeBoosters.extendedAim);
    setMagnetPocket(eng.activeBoosters.magnetPocket);
    setCanUndo(eng.undoStack.length > 0);
    setCanReplay(Boolean(eng.lastRecordedShot));
    setRemainingBallNums(
      eng.balls
        .filter((b) => b.num !== 0 && !b.pocketed)
        .map((b) => b.num)
        .sort((a, b) => a - b)
    );
    if (eng.classicState) {
      setClassicHud({
        currentPlayer: eng.classicState.currentPlayer,
        p1Group: eng.classicState.player1Group
          ? eng.classicState.player1Group.toUpperCase()
          : 'OPEN',
        p2Group: eng.classicState.player2Group
          ? eng.classicState.player2Group.toUpperCase()
          : 'OPEN',
        opponent: eng.classicState.opponent,
        winner: eng.classicState.winner,
        winReason: eng.classicState.winReason,
      });
      setNoticeBanner(eng.classicState.lastNotice);
    } else {
      setClassicHud(null);
      setNoticeBanner(eng.stage.hint ?? '');
    }
  }, []);

  const stopHighlightRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    mediaRecorderRef.current = null;
    setIsRecordingClip(false);
  }, []);

  const handleTurnResolved = useCallback(
    (outcome: TurnOutcome) => {
      const eng = engineRef.current;
      if (!eng) return;

      // Stop highlight video capture right after a replayed shot finishes
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        window.setTimeout(() => stopHighlightRecording(), 350);
      }

      setTurnOutcome(outcome);
      syncHudFromEngine(eng);

      const isTerminal =
        outcome.status === 'stage_clear' ||
        outcome.status === 'stage_failed' ||
        outcome.status === 'match_over';
      if (isTerminal) {
        window.clearTimeout(outcomeTimerRef.current);
        setOutcomeCinematic(eng.outcomeCinematic ? { ...eng.outcomeCinematic } : null);
        if (outcome.isReplay) {
          setOutcomeModalReady(true);
        } else {
          setOutcomeModalReady(false);
          const showcaseMs = outcome.status === 'stage_failed' ? 1400 : 1750;
          outcomeTimerRef.current = window.setTimeout(() => {
            setOutcomeModalReady(true);
          }, showcaseMs);
        }
      }

      if (!outcome.isReplay && outcome.trickBadges && outcome.trickBadges.length > 0) {
        setStageTrickBadges((prev) => [...prev, ...outcome.trickBadges!]);
      }

      // Skip re-awarding progression/score on deterministic replays
      if (outcome.isReplay) return;

      if (outcome.status === 'stage_clear') {
        const earnedStars = outcome.stars ?? 1;
        audioRef.current?.playVictoryFanfare(earnedStars);
        const trickPts = outcome.trickBonus ?? 0;
        const stageScore = earnedStars * 500 + Math.max(0, eng.shotsRemaining) * 150 + trickPts;

        setSaveData((prev) => {
          const next: PoolSaveData = {
            ...prev,
            stages: { ...prev.stages },
            dailyCompletedDates: [...prev.dailyCompletedDates],
            golfDailyScores: { ...prev.golfDailyScores },
            totalScore: prev.totalScore + stageScore,
          };

          if (activeContext.kind === 'campaign') {
            const st = CAMPAIGN_STAGES[activeContext.stageIndex];
            const prevRec = next.stages[st.stageId];
            next.stages[st.stageId] = {
              stars: Math.max(prevRec?.stars ?? 0, earnedStars),
              bestShots: prevRec ? Math.min(prevRec.bestShots, eng.shotsTaken) : eng.shotsTaken,
            };
            next.unlockedUpTo = Math.max(next.unlockedUpTo, st.stageId + 1);
          } else if (activeContext.kind === 'daily') {
            if (!next.dailyCompletedDates.includes(activeContext.dateKey)) {
              next.dailyCompletedDates.push(activeContext.dateKey);
              next.dailyStreak += 1;
            }
          } else if (activeContext.kind === 'golf_endless') {
            const clearedCount = activeContext.runCleared + 1;
            next.golfBestStreak = Math.max(prev.golfBestStreak, clearedCount);
            if (eng.shotsTaken === 1) {
              next.golfTotalAces = prev.golfTotalAces + 1;
            }
          } else if (activeContext.kind === 'golf_tour') {
            const updatedStrokes = [...activeContext.strokesByHole];
            updatedStrokes[activeContext.holeIndex] = eng.shotsTaken;
            if (eng.shotsTaken === 1) {
              next.golfTotalAces = prev.golfTotalAces + 1;
            }
            if (activeContext.holeIndex === activeContext.holes.length - 1) {
              const totalStrokes = updatedStrokes.reduce((acc, s) => acc + s, 0);
              const totalPar = activeContext.holes.reduce((acc, h) => acc + h.parShots, 0);
              const totalDiff = totalStrokes - totalPar;
              const aces = updatedStrokes.filter((s) => s === 1).length;
              const prevDaily = next.golfDailyScores[activeContext.dateKey];
              if (!prevDaily || totalDiff < prevDaily.totalDiff) {
                next.golfDailyScores[activeContext.dateKey] = {
                  totalDiff,
                  aces,
                  completed: true,
                };
              }
            }
          }
          savePoolSave(next);
          return next;
        });

        // Update live Tour scorecard strokes in activeContext immediately
        if (activeContext.kind === 'golf_tour') {
          const updatedStrokes = [...activeContext.strokesByHole];
          updatedStrokes[activeContext.holeIndex] = eng.shotsTaken;
          setActiveContext({ ...activeContext, strokesByHole: updatedStrokes });
        }
      } else if (outcome.status === 'stage_failed') {
        audioRef.current?.playDefeatSting();
      } else if (outcome.status === 'match_over') {
        const isPlayerWin =
          eng.classicState?.opponent === '2p' || eng.classicState?.winner === 1;
        if (isPlayerWin) {
          audioRef.current?.playVictoryFanfare(3);
        } else {
          audioRef.current?.playDefeatSting();
        }
        if (eng.classicState?.winner === 1) {
          setSaveData((prev) => {
            const next = {
              ...prev,
              totalScore: prev.totalScore + 1200 + (outcome.trickBonus ?? 0),
            };
            savePoolSave(next);
            return next;
          });
        }
      } else if (outcome.foul) {
        audioRef.current?.playFoulBuzz();
      } else if (outcome.trickBonus && outcome.trickBonus > 0) {
        setSaveData((prev) => {
          const next = { ...prev, totalScore: prev.totalScore + outcome.trickBonus! };
          savePoolSave(next);
          return next;
        });
      }
    },
    [activeContext, stopHighlightRecording, syncHudFromEngine]
  );

  // Keep turn callback fresh on engine instance
  useEffect(() => {
    if (engineRef.current) {
      engineRef.current.setCallbacks(
        (ev) => audioRef.current?.handleEvent(ev),
        handleTurnResolved
      );
    }
  }, [handleTurnResolved]);

  const startStage = useCallback(
    (stage: StageDefinition, ctx: ActiveContext) => {
      window.clearTimeout(aiTimerRef.current);
      window.clearTimeout(outcomeTimerRef.current);
      stopHighlightRecording();
      setActiveContext(ctx);
      const opponent = ctx.kind === 'classic' ? ctx.opponent : undefined;
      const eng = new PoolPhysicsEngine(stage, {
        classicOpponent: opponent,
        onEvent: (ev) => audioRef.current?.handleEvent(ev),
        onTurnResolved: handleTurnResolved,
      });
      eng.cueSkinId = selectedCueId;
      eng.tableVisualStyle = tableVisualStyle;
      eng.tableBaizeId = tableBaizeId;
      eng.compactViewport = isCompactViewport;
      engineRef.current = eng;
      setTurnOutcome(null);
      setOutcomeCinematic(null);
      setOutcomeModalReady(false);
      setStageTrickBadges([]);
      setSpin({ x: 0, y: 0 });
      setPullPower(0);
      setIsPullingPower(false);
      setDrawerOpen(false);
      setSpinOpen(false);
      setCopiedDailyToast(false);
      setRenderMode(
        stage.mode === 'pocket_golf'
          ? golfRenderPrefRef.current
          : standardRenderPrefRef.current
      );
      syncHudFromEngine(eng);
      setScreen('play');
    },
    [
      handleTurnResolved,
      isCompactViewport,
      selectedCueId,
      stopHighlightRecording,
      syncHudFromEngine,
      tableBaizeId,
      tableVisualStyle,
    ]
  );

  // Auto-launch a shared custom stage from URL hash (#/eight-ball-legend?stage=...)
  useEffect(() => {
    if (initialSharedStage && !sharedLaunchedRef.current) {
      sharedLaunchedRef.current = true;
      startStage(initialSharedStage, { kind: 'custom', stage: initialSharedStage });
    }
  }, [initialSharedStage, startStage]);

  const resetCurrentStage = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    window.clearTimeout(aiTimerRef.current);
    window.clearTimeout(outcomeTimerRef.current);
    stopHighlightRecording();
    const opponent = activeContext.kind === 'classic' ? activeContext.opponent : undefined;
    eng.loadStage(eng.stage, opponent);
    eng.cueSkinId = selectedCueId;
    eng.tableVisualStyle = tableVisualStyle;
    eng.tableBaizeId = tableBaizeId;
    eng.compactViewport = isCompactViewport;
    setTurnOutcome(null);
    setOutcomeCinematic(null);
    setOutcomeModalReady(false);
    setStageTrickBadges([]);
    setSpin({ x: 0, y: 0 });
    setPullPower(0);
    setIsPullingPower(false);
    setDrawerOpen(false);
    setSpinOpen(false);
    syncHudFromEngine(eng);
  }, [
    activeContext,
    isCompactViewport,
    selectedCueId,
    stopHighlightRecording,
    syncHudFromEngine,
    tableBaizeId,
    tableVisualStyle,
  ]);

  // AI Bot turn automation in Classic 8-Ball vs AI
  useEffect(() => {
    if (screen !== 'play' || hudPhase !== 'ai_thinking') return;
    const eng = engineRef.current;
    if (!eng) return;

    const decision = computeAIShot(eng);
    eng.aimAngle = decision.angle;
    eng.aimPower = 0.25;

    const t1 = window.setTimeout(() => {
      if (engineRef.current !== eng || eng.phase !== 'ai_thinking') return;
      eng.aimPower = decision.power;
    }, 450);

    aiTimerRef.current = window.setTimeout(() => {
      if (engineRef.current !== eng || eng.phase !== 'ai_thinking') return;
      eng.shoot(decision.angle, decision.power, decision.spin);
      syncHudFromEngine(eng);
    }, 920);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(aiTimerRef.current);
    };
  }, [screen, hudPhase, syncHudFromEngine]);

  // Mount & run unified physics + 2D/3D render loop when in Play screen
  useEffect(() => {
    if (screen !== 'play') return;

    let renderer2D: Renderer2D | null = null;
    let renderer3D: Renderer3D | null = null;
    let ro: ResizeObserver | null = null;

    if (renderMode === '2d' && canvas2DRef.current) {
      renderer2D = new Renderer2D(canvas2DRef.current);
      renderer2DRef.current = renderer2D;
      const parent = canvas2DRef.current.parentElement;
      if (parent) {
        renderer2D.resize(parent.clientWidth, parent.clientHeight, true);
        ro = new ResizeObserver(() => {
          renderer2D?.resize(parent.clientWidth, parent.clientHeight, true);
        });
        ro.observe(parent);
      }
    } else if (renderMode === '3d' && mount3DRef.current) {
      try {
        renderer3D = new Renderer3D(mount3DRef.current);
        renderer3D.setCameraMode(camera3DMode);
        renderer3D.setVisualSettings(studioSettings);
        renderer3DRef.current = renderer3D;
        const container = mount3DRef.current;
        ro = new ResizeObserver(() => {
          renderer3D?.resize(container.clientWidth, container.clientHeight);
        });
        ro.observe(container);
      } catch {
        // Graceful fallback to 2D if WebGL unavailable
        setRenderMode('2d');
      }
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      const eng = engineRef.current;
      if (eng) {
        // Keyboard fine aiming & power control
        if (eng.phase === 'aiming') {
          const keys = keysHeldRef.current;
          const fine = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 0.25 : 1.0;
          if (keys.has('ArrowLeft') || keys.has('KeyA')) {
            eng.aimAngle -= 1.55 * fine * dt;
          }
          if (keys.has('ArrowRight') || keys.has('KeyD')) {
            eng.aimAngle += 1.55 * fine * dt;
          }
          if (keys.has('ArrowUp') || keys.has('KeyW')) {
            eng.aimPower = Math.min(1, (eng.aimPower || 0.15) + 0.75 * dt);
            setPullPower(eng.aimPower);
          }
          if (keys.has('ArrowDown') || keys.has('KeyS')) {
            eng.aimPower = Math.max(0, eng.aimPower - 0.75 * dt);
            setPullPower(eng.aimPower);
          }
        }

        eng.step(dt);
        const snap = eng.getRenderSnapshot();
        if (renderer2D) {
          renderer2D.render(snap);
        } else if (renderer3D) {
          renderer3D.render(snap, dt);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      if (renderer3D) {
        renderer3D.dispose();
        renderer3DRef.current = null;
      }
      renderer2DRef.current = null;
    };
  }, [screen, renderMode]);

  // Sync camera3DMode & Studio lighting/glow changes into active Renderer3D without tearing down WebGL context
  useEffect(() => {
    renderer3DRef.current?.setCameraMode(camera3DMode);
  }, [camera3DMode]);

  useEffect(() => {
    renderer3DRef.current?.setVisualSettings(studioSettings);
  }, [studioSettings]);

  // Subscribe to global platform Neon & 3D Studio settings changes from header / quick panel
  useEffect(() => {
    return subscribePlatformVisualSettings((next) => {
      setTableVisualStyle(next.visualStyle);
      setStudioSettings(next.studio);
      if (engineRef.current) {
        engineRef.current.tableVisualStyle = next.visualStyle;
      }
      renderer3DRef.current?.setVisualSettings(next.studio);
    });
  }, []);

  // Keyboard shortcuts during Play
  useEffect(() => {
    if (screen !== 'play') return;

    const onKeyDown = (e: KeyboardEvent) => {
      keysHeldRef.current.add(e.code);
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'Escape') {
        if (pullBarRef.current.active) {
          pullBarRef.current.active = false;
          pullBarRef.current.power = 0;
          eng.aimPower = 0;
          setPullPower(0);
          setIsPullingPower(false);
        } else if (drawerOpen) {
          setDrawerOpen(false);
        } else if (spinOpen) {
          setSpinOpen(false);
        }
      } else if (e.code === 'Space' || e.code === 'Enter') {
        if (eng.phase === 'aiming') {
          e.preventDefault();
          const power = eng.aimPower >= 0.08 ? eng.aimPower : 0.6;
          eng.shoot(eng.aimAngle, power, spin);
          setPullPower(0);
          setIsPullingPower(false);
          setSpinOpen(false);
          syncHudFromEngine(eng);
        }
      } else if (e.code === 'KeyV') {
        setRenderMode((m) => {
          const next = m === '3d' ? '2d' : '3d';
          if (eng.stage.mode === 'pocket_golf') {
            golfRenderPrefRef.current = next;
          } else {
            standardRenderPrefRef.current = next;
          }
          return next;
        });
      } else if (e.code === 'KeyC') {
        setCamera3DMode((c) => (c === 'overhead' ? 'cue' : c === 'cue' ? 'iso' : 'overhead'));
      } else if (e.code === 'KeyR') {
        resetCurrentStage();
      } else if (e.code === 'KeyZ') {
        if (eng.restoreLastShot()) {
          setTurnOutcome(null);
          syncHudFromEngine(eng);
        }
      } else if (e.code === 'KeyM') {
        const nextMuted = audioRef.current?.toggleMute() ?? false;
        setMuted(nextMuted);
      } else if (e.code === 'KeyH') {
        setDrawerOpen((d) => !d);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysHeldRef.current.clear();
    };
  }, [screen, spin, drawerOpen, spinOpen, resetCurrentStage, syncHudFromEngine]);

  // Unified pointer-to-logical conversion for both 2D and 3D renderers
  const pointerToLogical = (clientX: number, clientY: number): { x: number; y: number } | null => {
    if (renderMode === '2d' && renderer2DRef.current) {
      return renderer2DRef.current.screenToLogical(clientX, clientY);
    }
    if (renderMode === '3d' && renderer3DRef.current) {
      return renderer3DRef.current.screenToLogical(clientX, clientY);
    }
    return null;
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Cancel active pull-back cleanly on right-click
    if (e.button === 2) {
      if (engineRef.current) engineRef.current.aimPower = 0;
      pullBarRef.current.active = false;
      setPullPower(0);
      setIsPullingPower(false);
      return;
    }

    if (drawerOpen) setDrawerOpen(false);
    if (spinOpen) setSpinOpen(false);

    const eng = engineRef.current;
    if (!eng) return;
    const pt = pointerToLogical(e.clientX, e.clientY);
    if (!pt) return;

    if (eng.phase === 'ball_in_hand') {
      if (eng.placeBallInHand(pt.x, pt.y)) {
        syncHudFromEngine(eng);
      }
      return;
    }

    if (eng.phase !== 'aiming') return;
    const cue = eng.getCueBall();
    if (!cue || cue.pocketed) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const distFromCue = Math.hypot(pt.x - cue.x, pt.y - cue.y);
    // Pocket Golf allows immediate slingshot drag from the ball (in addition to the right-edge Pull-Back strip!)
    const allowSlingshot =
      controlScheme === 'slingshot' || eng.stage.mode === 'pocket_golf';
    const mode: 'slingshot' | 'rotate' =
      allowSlingshot && distFromCue < 86 ? 'slingshot' : 'rotate';
    pointerStateRef.current = { active: true, mode, startX: pt.x, startY: pt.y };
    eng.isDraggingAim = true;

    if (mode === 'rotate') {
      // Smart tap-snap: if tapping directly on an object ball or pocket, snap cleanly toward its center
      let aimTargetX = pt.x;
      let aimTargetY = pt.y;
      for (const b of eng.balls) {
        if (b.num === 0 || b.pocketed) continue;
        if (Math.hypot(pt.x - b.x, pt.y - b.y) < 24) {
          aimTargetX = b.x;
          aimTargetY = b.y;
          break;
        }
      }
      eng.aimAngle = Math.atan2(aimTargetY - cue.y, aimTargetX - cue.x);
      eng.aimPower = 0;
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const eng = engineRef.current;
    if (!eng) return;
    const pt = pointerToLogical(e.clientX, e.clientY);
    if (!pt) return;

    if (eng.phase === 'ball_in_hand') {
      eng.ballInHandPos = {
        x: pt.x,
        y: pt.y,
        valid: eng.isValidCuePlacement(pt.x, pt.y),
      };
      return;
    }

    if (!pointerStateRef.current.active || eng.phase !== 'aiming') return;
    const cue = eng.getCueBall();
    if (!cue) return;

    if (pointerStateRef.current.mode === 'slingshot') {
      const dx = cue.x - pt.x;
      const dy = cue.y - pt.y;
      const pullDist = Math.hypot(dx, dy);
      if (pullDist > 8) {
        eng.aimAngle = Math.atan2(dy, dx);
        const p = Math.min(1, Math.max(0, (pullDist - 12) / 170));
        eng.aimPower = p;
        setPullPower(p);
      } else {
        eng.aimPower = 0;
        setPullPower(0);
      }
    } else {
      eng.aimAngle = Math.atan2(pt.y - cue.y, pt.x - cue.x);
    }
  };

  const handleStagePointerUp = () => {
    const eng = engineRef.current;
    if (!eng || !pointerStateRef.current.active) return;
    const wasSlingshot = pointerStateRef.current.mode === 'slingshot';
    pointerStateRef.current.active = false;
    eng.isDraggingAim = false;

    if (wasSlingshot && eng.phase === 'aiming' && eng.aimPower >= 0.08) {
      eng.shoot(eng.aimAngle, eng.aimPower, spin);
      setPullPower(0);
      syncHudFromEngine(eng);
    } else {
      eng.aimPower = 0;
      setPullPower(0);
    }
  };

  // Tactile vertical right-edge Cue Pull-Back Power Meter (drag down to retract cue, drag back to top to cancel, release to strike!)
  const handlePullBarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const eng = engineRef.current;
    if (!eng || eng.phase !== 'aiming') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    pullBarRef.current = { active: true, startY: e.clientY, power: ratio };
    eng.aimPower = ratio;
    setPullPower(ratio);
    setIsPullingPower(true);
    setSpinOpen(false);
  };

  const handlePullBarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!pullBarRef.current.active) return;
    const eng = engineRef.current;
    if (!eng || eng.phase !== 'aiming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const raw = (e.clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, raw));
    pullBarRef.current.power = clamped;
    eng.aimPower = clamped;
    setPullPower(clamped);
  };

  const handlePullBarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!pullBarRef.current.active) return;
    const p = pullBarRef.current.power;
    pullBarRef.current.active = false;
    pullBarRef.current.power = 0;
    setIsPullingPower(false);
    setPullPower(0);
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.phase === 'aiming' && p >= 0.07) {
      eng.shoot(eng.aimAngle, p, spin);
      syncHudFromEngine(eng);
    } else {
      eng.aimPower = 0;
    }
  };

  // Sub-degree Fine-Aim vertical thumb wheel for precision bank & portal shots
  const handleFineWheelDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!engineRef.current || engineRef.current.phase !== 'aiming') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fineWheelRef.current = { active: true, lastY: e.clientY };
  };

  const handleFineWheelMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!fineWheelRef.current.active || !engineRef.current) return;
    const dy = e.clientY - fineWheelRef.current.lastY;
    fineWheelRef.current.lastY = e.clientY;
    engineRef.current.aimAngle += dy * 0.0026;
  };

  const handleFineWheelUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    fineWheelRef.current.active = false;
  };

  const handleSelectCue = (cueId: string) => {
    const skin = getCueSkinById(cueId);
    if (!isCueUnlocked(skin, saveData)) return;
    setSelectedCueId(skin.id);
    if (engineRef.current) {
      engineRef.current.cueSkinId = skin.id;
    }
    setSaveData((prev) => {
      const updated = { ...prev, selectedCueId: skin.id };
      savePoolSave(updated);
      return updated;
    });
  };

  const handleControlSchemeChange = (scheme: ControlScheme) => {
    setControlScheme(scheme);
    setSaveData((prev) => {
      const updated = { ...prev, controlScheme: scheme };
      savePoolSave(updated);
      return updated;
    });
  };

  const handleTableVisualStyleChange = (style: TableVisualStyle) => {
    const updated = updatePlatformVisualSettings({ visualStyle: style });
    setTableVisualStyle(updated.visualStyle);
    if (engineRef.current) {
      engineRef.current.tableVisualStyle = updated.visualStyle;
    }
  };

  const handleTableBaizeChange = (baizeId: TableBaizePresetId) => {
    setTableBaizeId(baizeId);
    if (engineRef.current) {
      engineRef.current.tableBaizeId = baizeId;
    }
    setSaveData((prev) => {
      const updated = { ...prev, tableBaizeId: baizeId };
      savePoolSave(updated);
      return updated;
    });
  };

  const handleStudioSettingsChange = (next: StudioVisualSettings) => {
    const updated = updatePlatformVisualSettings({ studio: next });
    setStudioSettings(updated.studio);
    renderer3DRef.current?.setVisualSettings(updated.studio);
  };

  const startEndlessPocketGolf = (letter?: string) => {
    const seed = Math.floor(100 + Math.random() * 89999);
    const hole = generatePocketGolfHole({
      holeNum: 1,
      seed,
      letter,
      golfStyle,
      arcadeObstacles: golfObstacles,
    });
    startStage(hole, {
      kind: 'golf_endless',
      holeNum: 1,
      seed,
      golfStyle,
      arcadeObstacles: golfObstacles,
      runDiff: 0,
      runAces: 0,
      runCleared: 0,
    });
  };

  const startDailyGolfTour = () => {
    const firstHole = dailyGolfTour[0];
    if (!firstHole) return;
    startStage(firstHole, {
      kind: 'golf_tour',
      dateKey: dailyChallenge.dateKey,
      holeIndex: 0,
      holes: dailyGolfTour,
      strokesByHole: [],
      golfStyle,
      arcadeObstacles: golfObstacles,
    });
  };

  const advancePocketGolfHole = () => {
    const eng = engineRef.current;
    if (activeContext.kind === 'golf_endless') {
      const par = eng?.stage.parShots ?? 3;
      const holeStrokes = eng?.shotsTaken ?? par;
      const nextHoleNum = activeContext.holeNum + 1;
      const nextSeed = activeContext.seed + 37;
      const nextHole = generatePocketGolfHole({
        holeNum: nextHoleNum,
        seed: nextSeed,
        golfStyle: activeContext.golfStyle,
        arcadeObstacles: activeContext.arcadeObstacles,
      });
      startStage(nextHole, {
        ...activeContext,
        holeNum: nextHoleNum,
        seed: nextSeed,
        runDiff: activeContext.runDiff + (holeStrokes - par),
        runAces: activeContext.runAces + (holeStrokes === 1 ? 1 : 0),
        runCleared: activeContext.runCleared + 1,
      });
    } else if (activeContext.kind === 'golf_tour') {
      const nextIdx = activeContext.holeIndex + 1;
      const nextHole = activeContext.holes[nextIdx];
      if (!nextHole) {
        setScreen('menu');
        return;
      }
      startStage(nextHole, {
        ...activeContext,
        holeIndex: nextIdx,
      });
    }
  };

  const handleCopyGolfTourShareCard = async () => {
    if (activeContext.kind !== 'golf_tour') return;
    const totalStrokes = activeContext.strokesByHole.reduce((a, b) => a + b, 0);
    const totalPar = activeContext.holes.reduce((a, h) => a + h.parShots, 0);
    const diff = totalStrokes - totalPar;
    const aces = activeContext.strokesByHole.filter((s) => s === 1).length;
    const row = activeContext.holes
      .map((h, i) => {
        const st = activeContext.strokesByHole[i] ?? h.parShots + 2;
        const icon = st === 1 ? '⛳' : st <= h.parShots - 2 ? '🦅' : st < h.parShots ? '🐦' : st === h.parShots ? '🟢' : '⚪';
        return `${h.golfMeta?.letter ?? i + 1}:${icon}${st}`;
      })
      .join(' ');
    const text = `8-Ball Legend · 9-Hole Pocket Golf (${activeContext.dateKey})\nScore: ${totalStrokes} (${formatGolfDiff(diff)}) · ${aces} ${
      aces === 1 ? 'Ace' : 'Aces'
    }\n${row}\nPlay: ${window.location.origin}/arcade/eight-ball-legend`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDailyToast(true);
      window.setTimeout(() => setCopiedDailyToast(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handleReplayLastShot = (slowMo = false) => {
    const eng = engineRef.current;
    if (!eng) return;
    window.clearTimeout(outcomeTimerRef.current);
    setDrawerOpen(false);
    if (eng.replayLastShot(slowMo)) {
      setTurnOutcome(null);
      setOutcomeCinematic(null);
      setOutcomeModalReady(false);
      syncHudFromEngine(eng);
    }
  };

  const handleRecordHighlightClip = () => {
    const eng = engineRef.current;
    if (!eng || !eng.lastRecordedShot) return;
    const canvas =
      renderMode === '2d' ? canvas2DRef.current : renderer3DRef.current?.getCanvas() ?? null;
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      handleReplayLastShot(true);
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const rec = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `8ball-legend-${eng.stage.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      };
      mediaRecorderRef.current = rec;
      setIsRecordingClip(true);
      setDrawerOpen(false);
      rec.start();
      eng.replayLastShot(true);
      setTurnOutcome(null);
      syncHudFromEngine(eng);
    } catch {
      handleReplayLastShot(true);
    }
  };

  const handleCopyDailyShareCard = async () => {
    const stars = turnOutcome?.stars ?? 1;
    const starRow = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const medals = stageTrickBadges.map((b) => b.label).slice(0, 3).join(' · ');
    const text = `8-Ball Legend Daily (${dailyChallenge.dateKey})\n${starRow} Cleared in ${shotsTaken} ${
      shotsTaken === 1 ? 'shot' : 'shots'
    } (Par ${dailyChallenge.stage.parShots})${medals ? `\n${medals}` : ''}\nPlay: ${window.location.origin}/arcade/eight-ball-legend`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDailyToast(true);
      window.setTimeout(() => setCopiedDailyToast(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  const handleSpinPadInteract = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.buttons === 0 && e.type === 'pointermove') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    const len = Math.hypot(nx, ny);
    const clampedX = len > 0.85 ? (nx / len) * 0.85 : nx;
    const clampedY = len > 0.85 ? (ny / len) * 0.85 : ny;
    const nextSpin = { x: Number(clampedX.toFixed(2)), y: Number(clampedY.toFixed(2)) };
    setSpin(nextSpin);
    if (engineRef.current) {
      engineRef.current.spin = nextSpin;
    }
  };

  const toggleExtendedAim = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.activeBoosters.extendedAim = !eng.activeBoosters.extendedAim;
    setExtendedAim(eng.activeBoosters.extendedAim);
  };

  const toggleMagnetPocket = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.activeBoosters.magnetPocket = !eng.activeBoosters.magnetPocket;
    setMagnetPocket(eng.activeBoosters.magnetPocket);
  };

  const handleUndoShot = () => {
    const eng = engineRef.current;
    if (!eng) return;
    window.clearTimeout(outcomeTimerRef.current);
    if (eng.restoreLastShot()) {
      setTurnOutcome(null);
      setOutcomeCinematic(null);
      setOutcomeModalReady(false);
      syncHudFromEngine(eng);
    }
  };

  const handleToggleMute = () => {
    const next = audioRef.current?.toggleMute() ?? !muted;
    setMuted(next);
    setSaveData((prev) => {
      const updated = { ...prev, muted: next };
      savePoolSave(updated);
      return updated;
    });
  };

  const handleSaveCustomStage = (stage: StageDefinition) => {
    setSaveData((prev) => {
      const existingIdx = prev.customStages.findIndex((s) => s.stageId === stage.stageId);
      const nextList = [...prev.customStages];
      if (existingIdx >= 0) nextList[existingIdx] = stage;
      else nextList.unshift(stage);
      const updated = { ...prev, customStages: nextList };
      savePoolSave(updated);
      return updated;
    });
  };

  // === EDITOR VIEW ===
  if (screen === 'editor') {
    return (
      <main className="fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden bg-[#070910]">
        <EditorUI
          initialStage={editorInitialStage}
          savedCustomStages={saveData.customStages}
          onPlaytest={(stage) => {
            setEditorInitialStage(stage);
            startStage(stage, { kind: 'editor_test', editorStage: stage });
          }}
          onSaveCustomStage={handleSaveCustomStage}
          onExitEditor={() => setScreen('menu')}
        />
      </main>
    );
  }

  // === MENU / STAGE SELECT VIEW ===
  if (screen === 'menu') {
    const dailyDone = saveData.dailyCompletedDates.includes(dailyChallenge.dateKey);
    return (
      <main className="studio-backdrop fixed inset-0 flex h-dvh w-screen flex-col overflow-hidden text-slate-100">
        {/* Clean 3-Zone Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-6 border-b border-white/10 bg-[#070910]/90 px-4 sm:px-6">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-cyan-400/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
              <span>Games</span>
            </button>
            <span className="font-display text-lg font-black tracking-tight text-white whitespace-nowrap">
              8-BALL <span className="text-amber-400">LEGEND</span>
            </span>
          </div>

          <div className="hidden items-center gap-3 text-xs text-slate-400 md:flex">
            <span className="font-mono-num text-amber-300 font-bold">
              ★ {totalStars} / {CAMPAIGN_STAGES.length * 3}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num text-slate-200 font-semibold">
              Score {saveData.totalScore.toLocaleString()}
            </span>
            <span aria-hidden="true">·</span>
            <span>2D & 3D Engine</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              title={muted ? 'Unmute Audio' : 'Mute Audio'}
              className="rounded-lg border border-white/15 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditorInitialStage(undefined);
                setScreen('editor');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PencilRuler className="h-3.5 w-3.5" />
              <span>Stage Editor</span>
            </button>
          </div>
        </header>

        {/* Scrollable Lobby Content */}
        <div className="min-h-0 flex-1 overflow-y-auto touch-pan-y">
          <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
            {/* Hero Intro + Segmented Mode Selector */}
            <div className="mb-8 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
                  <span>Custom Table Billiards</span>
                  <span aria-hidden="true">·</span>
                  <span>{CAMPAIGN_STAGES.length} Stages</span>
                  <span aria-hidden="true">·</span>
                  <span>24 Letter Shapes & Pocket Golf</span>
                </div>
                <h1 className="font-display text-3xl font-black tracking-tight text-white [text-wrap:balance] sm:text-4xl">
                  Custom-shaped pool tables, trick-shot portals, and 3D felt precision.
                </h1>
              </div>

              {/* Interactive Segmented Mode Tabs */}
              <div className="inline-flex flex-wrap self-start rounded-xl border border-white/10 bg-[#0b0e17] p-1">
                {(
                  [
                    { id: 'campaign', label: 'Campaign', icon: Trophy },
                    { id: 'golf', label: 'Pocket Golf', icon: Flag },
                    { id: 'letters', label: 'Letters', icon: Shapes },
                    { id: 'classic', label: 'Classic 8-Ball', icon: Users },
                    { id: 'daily', label: 'Daily Shot', icon: Calendar },
                    { id: 'workshop', label: 'My Stages', icon: PencilRuler },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = menuTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMenuTab(tab.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1B: POCKET GOLF — SLINGSHOT PAR-GOLF ON RANDOM LETTER TABLES */}
            {menuTab === 'golf' && (() => {
              const todayTourRecord = saveData.golfDailyScores[dailyChallenge.dateKey];
              const tourTotalPar = dailyGolfTour.reduce((acc, h) => acc + h.parShots, 0);
              return (
                <section className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
                    <div>
                      <h2 className="font-display text-xl font-extrabold text-white">
                        Pocket Golf — Random-Shape Par Challenge
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-400">
                        One glowing Target Cup hidden at the farthest corner of a random letter table. Slingshot around corners, bank off 45° chutes, and beat Par for Aces, Eagles, and Birdies.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <div>
                        <span className="text-slate-400">Best Streak </span>
                        <span className="font-mono-num font-black text-emerald-300">
                          {saveData.golfBestStreak}
                        </span>
                      </div>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <div>
                        <span className="text-slate-400">Total Aces </span>
                        <span className="font-mono-num font-black text-amber-300">
                          {saveData.golfTotalAces}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Clean Rules & Course Toggles */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b0e17] p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-400">Shot Mode:</span>
                      <div className="inline-flex rounded-lg border border-white/10 bg-slate-950 p-0.5">
                        <button
                          type="button"
                          onClick={() => setGolfStyle('direct')}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            golfStyle === 'direct'
                              ? 'bg-emerald-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Direct Golf (1 Ball)
                        </button>
                        <button
                          type="button"
                          onClick={() => setGolfStyle('carom')}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            golfStyle === 'carom'
                              ? 'bg-emerald-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          1-Ball Trick Shot (Cue + 8)
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-slate-400">Course:</span>
                      <div className="inline-flex rounded-lg border border-white/10 bg-slate-950 p-0.5">
                        <button
                          type="button"
                          onClick={() => setGolfObstacles(true)}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            golfObstacles
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Arcade Obstacles
                        </button>
                        <button
                          type="button"
                          onClick={() => setGolfObstacles(false)}
                          className={`rounded-md px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                            !golfObstacles
                              ? 'bg-cyan-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          Pure Geometry
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Two Core Pocket Golf Modes */}
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {/* Endless Streak Card */}
                    <div className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e17]">
                      <div className="relative aspect-[16/9] w-full border-b border-white/8 bg-[#070a12]">
                        <StageSilhouetteSVG stage={golfSampleHole} visualStyle={tableVisualStyle} />
                        <button
                          type="button"
                          onClick={() => setGolfPreviewSeed((s) => s + 17)}
                          title="Preview another random letter hole"
                          className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0b0e17]/90 px-2.5 py-1 text-[11px] font-bold text-cyan-300 hover:border-cyan-400/60 cursor-pointer"
                        >
                          <Shuffle className="h-3 w-3" />
                          <span>Letter {golfSampleHole.golfMeta?.letter}</span>
                        </button>
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-5">
                        <div>
                          <div className="text-xs font-semibold text-emerald-400">
                            Endless Slingshot Streak · 24 Random Shapes
                          </div>
                          <h3 className="mt-1 font-display text-xl font-black text-white">
                            Endless Pocket Golf
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                            Chain hole after hole across randomized L, Z, S, O, H, and X tables. Escalating bumpers & skull hazards kick in as your streak climbs.
                          </p>
                        </div>
                        <div className="mt-5 flex items-center justify-between gap-3">
                          <span className="font-mono-num text-xs text-slate-400">
                            Drag ball to slingshot · Pull bar supported
                          </span>
                          <button
                            type="button"
                            onClick={() => startEndlessPocketGolf()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Start Hole 1</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Daily 9-Hole Tour Card */}
                    <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0e17] p-5">
                      <div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-amber-300">
                            Daily 9-Hole Letter Tour · {dailyChallenge.dateKey}
                          </span>
                          <span className="font-mono-num text-slate-400">
                            Par {tourTotalPar}
                          </span>
                        </div>
                        <h3 className="mt-1 font-display text-xl font-black text-white">
                          Today&apos;s 9-Hole Course
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          Everyone plays the same 9 distinct letter shapes today. Post your lowest under-par 9-hole scorecard and share your emoji card.
                        </p>

                        {/* 9-Hole Letter Course Strip */}
                        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-9">
                          {dailyGolfTour.map((hole, idx) => (
                            <div
                              key={hole.stageId}
                              className="flex flex-col items-center rounded-lg border border-white/10 bg-slate-950/80 py-2 text-center"
                            >
                              <span className="font-mono-num text-[10px] text-slate-500">
                                #{idx + 1}
                              </span>
                              <span className="font-display text-base font-black text-cyan-300">
                                {hole.golfMeta?.letter}
                              </span>
                              <span className="font-mono-num text-[10px] text-slate-400">
                                P{hole.parShots}
                              </span>
                            </div>
                          ))}
                        </div>

                        {todayTourRecord && (
                          <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-2.5 text-xs">
                            <span className="font-semibold text-emerald-200">
                              Today&apos;s Best Scorecard
                            </span>
                            <span className="font-mono-num font-black text-white">
                              {tourTotalPar + todayTourRecord.totalDiff} (
                              {formatGolfDiff(todayTourRecord.totalDiff)}) · {todayTourRecord.aces}{' '}
                              {todayTourRecord.aces === 1 ? 'Ace' : 'Aces'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-5 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={startDailyGolfTour}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          <span>{todayTourRecord ? 'Replay 9-Hole Tour' : 'Play 9-Hole Tour'}</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Tee-Off on Any Specific Letter Shape */}
                  <div className="rounded-2xl border border-white/10 bg-[#0b0e17] p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-xs font-bold text-white">
                        Practice Any Letter Hole
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Click a letter to tee off immediately
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                      {LETTER_BLUEPRINTS.map((bp) => (
                        <button
                          key={bp.letter}
                          type="button"
                          onClick={() => startEndlessPocketGolf(bp.letter)}
                          title={`Tee off on Letter ${bp.letter} (${bp.title})`}
                          className="flex h-10 items-center justify-center rounded-lg border border-white/10 bg-slate-900 font-display text-sm font-black text-slate-200 transition hover:border-emerald-400/70 hover:bg-emerald-400/15 hover:text-emerald-300 cursor-pointer"
                        >
                          {bp.letter}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              );
            })()}

            {/* TAB 1: CAMPAIGN WORLDS */}
            {menuTab === 'campaign' && (
              <div className="space-y-9">
                {CAMPAIGN_WORLDS.map((worldName, wIdx) => {
                  const worldStages = CAMPAIGN_STAGES.filter((s) => s.world === worldName);
                  return (
                    <section key={worldName}>
                      <div className="mb-3.5 flex items-baseline justify-between border-b border-white/10 pb-2">
                        <h2 className="font-display text-lg font-extrabold text-white">
                          0{wIdx + 1}. {worldName}
                        </h2>
                        <span className="text-xs text-slate-400">
                          {worldStages.length} custom stages
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {worldStages.map((st) => {
                          const stageIndex = CAMPAIGN_STAGES.findIndex(
                            (x) => x.stageId === st.stageId
                          );
                          const rec = saveData.stages[st.stageId];
                          const earned = rec?.stars ?? 0;
                          const unlocked = true; // All worlds playable immediately while tracking progression stars
                          return (
                            <button
                              key={st.stageId}
                              type="button"
                              disabled={!unlocked}
                              onClick={() =>
                                startStage(st, { kind: 'campaign', stageIndex })
                              }
                              className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0e17] text-left transition hover:border-amber-400/60 cursor-pointer"
                            >
                              <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/8 bg-[#070a12]">
                                <StageSilhouetteSVG stage={st} visualStyle={tableVisualStyle} />
                              </div>
                              <div className="flex flex-1 flex-col p-3.5">
                                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                                  <span className="font-mono-num">
                                    Stage {st.stageId} · Par {st.parShots}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5">
                                    {[1, 2, 3].map((n) => (
                                      <Star
                                        key={n}
                                        className={`h-3 w-3 ${
                                          n <= earned
                                            ? 'fill-amber-400 text-amber-400'
                                            : 'text-slate-600'
                                        }`}
                                      />
                                    ))}
                                  </span>
                                </div>
                                <div className="font-display text-sm font-bold text-white group-hover:text-amber-300 transition-colors">
                                  {st.title}
                                </div>
                                <div className="mt-1.5 text-[11px] text-slate-400">
                                  {st.balls.length - 1} target balls
                                  {st.mechanics.length > 0
                                    ? ` · ${st.mechanics.length} ${
                                        st.mechanics.length === 1 ? 'mechanic' : 'mechanics'
                                      }`
                                    : ' · Pure geometry'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}

            {/* TAB 2: ALPHABET ARENA — 24 LETTER TABLE SHAPES & SEEDED GENERATOR */}
            {menuTab === 'letters' && (
              <section className="space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Alphabet Arena — 24 Letter-Shaped Tables
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Right-angle alcoves, 45° diagonal chutes, sweeping curves, and closed-loop islands. Shuffle any letter to seed a fresh trick-shot puzzle or launch a full 15-ball match.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const pick =
                        LETTER_BLUEPRINTS[Math.floor(Math.random() * LETTER_BLUEPRINTS.length)];
                      const seed = Math.floor(2 + Math.random() * 999);
                      const seeded = generateLetterPuzzleStage(pick.letter, seed);
                      startStage(seeded, { kind: 'custom', stage: seeded });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Random Letter Challenge</span>
                  </button>
                </div>

                {/* Interactive Category Filter */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLetterFilter('all')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      letterFilter === 'all'
                        ? 'border-cyan-400/60 bg-cyan-400 text-slate-950'
                        : 'border-white/10 bg-[#0b0e17] text-slate-300 hover:text-white'
                    }`}
                  >
                    All Shapes ({LETTER_BLUEPRINTS.length})
                  </button>
                  {LETTER_CATEGORIES.map((cat) => {
                    const count = LETTER_BLUEPRINTS.filter((b) => b.category === cat.id).length;
                    const active = letterFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setLetterFilter(cat.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-cyan-400/60 bg-cyan-400 text-slate-950'
                            : 'border-white/10 bg-[#0b0e17] text-slate-300 hover:text-white'
                        }`}
                      >
                        {cat.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {letterFilter !== 'all' && (
                  <p className="text-xs text-slate-400">
                    {LETTER_CATEGORIES.find((c) => c.id === letterFilter)?.tagline}
                  </p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {LETTER_BLUEPRINTS.filter(
                    (bp) => letterFilter === 'all' || bp.category === letterFilter
                  ).map((bp) => {
                    const seed = letterSeeds[bp.letter] ?? 1;
                    const previewStage = generateLetterPuzzleStage(bp.letter, seed);
                    const catLabel =
                      LETTER_CATEGORIES.find((c) => c.id === bp.category)?.label ?? '';
                    return (
                      <div
                        key={bp.letter}
                        className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0e17] transition hover:border-amber-400/50"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            startStage(previewStage, { kind: 'custom', stage: previewStage })
                          }
                          className="aspect-[16/10] w-full overflow-hidden border-b border-white/8 bg-[#070a12] cursor-pointer"
                        >
                          <StageSilhouetteSVG stage={previewStage} visualStyle={tableVisualStyle} />
                        </button>

                        <div className="flex flex-1 flex-col justify-between p-3.5">
                          <div>
                            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-400">
                              <span>
                                Letter {bp.letter} · {catLabel}
                              </span>
                              <span className="font-mono-num text-cyan-300">
                                {seed === 1 ? `Par ${bp.parShots}` : `Seed #${seed}`}
                              </span>
                            </div>
                            <div className="font-display text-sm font-bold text-white">
                              {bp.title}
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                              {bp.blurb}
                            </p>
                          </div>

                          <div className="mt-3 flex items-center gap-1.5 border-t border-white/8 pt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                startStage(previewStage, { kind: 'custom', stage: previewStage })
                              }
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-[11px] font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap cursor-pointer"
                            >
                              <Play className="h-3 w-3 fill-current" />
                              <span>Puzzle</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const classic = generateLetterClassicStage(bp.letter);
                                startStage(classic, {
                                  kind: 'classic',
                                  tableId: `letter_${bp.letter}`,
                                  opponent: classicOpponent,
                                });
                              }}
                              title="Play 15-Ball Classic 8-Ball on this letter"
                              className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                            >
                              8-Ball
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setLetterSeeds((prev) => ({
                                  ...prev,
                                  [bp.letter]: ((prev[bp.letter] ?? 1) % 999) + 1 + Math.floor(Math.random() * 7),
                                }))
                              }
                              title="Shuffle new seeded layout on this letter"
                              className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-cyan-300 hover:bg-slate-800 cursor-pointer"
                            >
                              <Shuffle className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditorInitialStage(createEditorPresetFromLetter(bp.letter));
                                setScreen('editor');
                              }}
                              title="Customize this letter table in Stage Editor"
                              className="rounded-lg border border-white/15 bg-slate-900 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
                            >
                              <PencilRuler className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* TAB 3: CLASSIC 8-BALL */}
            {menuTab === 'classic' && (
              <section className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Classic 15-Ball 8-Ball Match
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Full Solids vs. Stripes rules, Ball-in-Hand fouls, and 8-Ball finale on any custom silhouette.
                    </p>
                  </div>

                  <div className="inline-flex rounded-xl border border-white/10 bg-[#0b0e17] p-1">
                    <button
                      type="button"
                      onClick={() => setClassicOpponent('ai')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                        classicOpponent === 'ai'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>Vs. AI Bot</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setClassicOpponent('2p')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
                        classicOpponent === '2p'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>2P Pass & Play</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {CLASSIC_8BALL_TABLES.map((tbl) => (
                    <button
                      key={tbl.id}
                      type="button"
                      onClick={() =>
                        startStage(tbl.stage, {
                          kind: 'classic',
                          tableId: tbl.id,
                          opponent: classicOpponent,
                        })
                      }
                      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0e17] text-left transition hover:border-cyan-400/60 cursor-pointer"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/8">
                        <StageSilhouetteSVG stage={tbl.stage} visualStyle={tableVisualStyle} />
                      </div>
                      <div className="p-4">
                        <div className="font-display text-base font-extrabold text-white group-hover:text-cyan-300">
                          {tbl.name}
                        </div>
                        <p className="mt-1 text-xs text-slate-400">{tbl.subtitle}</p>
                        <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>
                            Play {classicOpponent === 'ai' ? 'vs. Legend Bot' : '2P Match'}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* TAB 3: DAILY TRICK-SHOT */}
            {menuTab === 'daily' && (
              <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
                <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e17] lg:col-span-7">
                  <div className="aspect-[16/10] w-full">
                    <StageSilhouetteSVG stage={dailyChallenge.stage} visualStyle={tableVisualStyle} />
                  </div>
                </div>
                <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0e17] p-6 lg:col-span-5">
                  <div>
                    <div className="mb-2 text-xs font-semibold text-cyan-300">
                      Daily Trick-Shot Challenge · {dailyChallenge.dateKey}
                    </div>
                    <h2 className="font-display text-2xl font-black text-white">
                      {dailyChallenge.stage.title.replace(/\s*\(.*\)$/, '')}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {dailyChallenge.stage.hint}
                    </p>
                    <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 text-xs">
                      <div>
                        <div className="text-slate-400">Shot Par</div>
                        <div className="font-mono-num mt-0.5 text-lg font-extrabold text-white">
                          {dailyChallenge.stage.parShots} Shots
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-400">Daily Streak</div>
                        <div className="font-mono-num mt-0.5 text-lg font-extrabold text-amber-300">
                          {saveData.dailyStreak} {saveData.dailyStreak === 1 ? 'Day' : 'Days'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-emerald-400">
                      {dailyDone ? 'Completed Today' : 'Ready to Attempt'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        startStage(dailyChallenge.stage, {
                          kind: 'daily',
                          dateKey: dailyChallenge.dateKey,
                        })
                      }
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>{dailyDone ? 'Replay Challenge' : 'Play Daily Shot'}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* TAB 4: WORKSHOP / CUSTOM STAGES */}
            {menuTab === 'workshop' && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-extrabold text-white">
                      Stage Builder & Custom Tables
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Draw custom non-convex polygons, island cutouts, linked portals, bumpers, and export JSON.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditorInitialStage(undefined);
                      setScreen('editor');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                  >
                    <PencilRuler className="h-3.5 w-3.5" />
                    <span>Create New Stage</span>
                  </button>
                </div>

                {saveData.customStages.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0b0e17] p-10 text-center">
                    <p className="text-sm font-semibold text-slate-300">
                      No custom stages saved yet.
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Open the visual Stage Editor to craft your own custom-shaped tables, import/export JSON, and playtest in 2D or 3D.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {saveData.customStages.map((cs) => (
                      <div
                        key={cs.stageId}
                        className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0b0e17]"
                      >
                        <div className="aspect-[16/10] w-full border-b border-white/8">
                          <StageSilhouetteSVG stage={cs} visualStyle={tableVisualStyle} />
                        </div>
                        <div className="flex items-center justify-between gap-2 p-3.5">
                          <div className="min-w-0">
                            <div className="truncate font-display text-sm font-bold text-white">
                              {cs.title}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Par {cs.parShots} · {cs.balls.length - 1} balls
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditorInitialStage(cs);
                                setScreen('editor');
                              }}
                              className="rounded-lg border border-white/15 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => startStage(cs, { kind: 'custom', stage: cs })}
                              className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                            >
                              Play
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </main>
    );
  }

  // === LIVE PLAY VIEW (MOBILE-FIRST FULL-STAGE VIEWPORT + COMPACT FLOATING HUD & SINGLE CUSTOMIZE DRAWER) ===
  const activeStage = engineRef.current?.stage ?? CAMPAIGN_STAGES[0];
  const isEditorPlaytest = activeContext.kind === 'editor_test';
  const nextCampaignIndex =
    activeContext.kind === 'campaign' && activeContext.stageIndex + 1 < CAMPAIGN_STAGES.length
      ? activeContext.stageIndex + 1
      : null;
  const isAiming = hudPhase === 'aiming';
  const activeCue = getCueSkinById(selectedCueId);
  const uniqueBadges = stageTrickBadges.filter(
    (b, idx, arr) => arr.findIndex((x) => x.label === b.label) === idx
  );

  return (
    <main className="fixed inset-0 h-dvh w-screen overflow-hidden bg-[#060810] text-slate-100">
      {/* 100% Full-Viewport Unobstructed Stage (2D Canvas OR 3D WebGL) */}
      <div
        className="relative h-full w-full overflow-hidden select-none touch-none"
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        {renderMode === '2d' ? (
          <canvas ref={canvas2DRef} className="block h-full w-full cursor-crosshair" />
        ) : (
          <div ref={mount3DRef} className="h-full w-full cursor-crosshair" />
        )}

        {/* Top-Left Minimal Floating Corner Strip (zero full-width bar eating vertical stage space) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute left-2.5 top-2.5 z-20 flex max-w-[calc(100vw-110px)] items-center gap-1.5 rounded-xl border border-white/12 bg-[#0b0e17]/92 px-2 py-1.5 shadow-lg"
        >
          {isEditorPlaytest ? (
            <button
              type="button"
              onClick={() => {
                setEditorInitialStage(activeContext.editorStage);
                setScreen('editor');
              }}
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-amber-400 px-2 text-[11px] font-black text-slate-950 hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Editor</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setScreen('menu')}
              title="Back to Stages"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-200 hover:border-cyan-400/60 hover:text-white shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-cyan-400" />
            </button>
          )}

          <div className="flex min-w-0 items-center gap-2 px-1 text-xs">
            <span className="truncate font-display font-black text-white">
              {activeStage.title}
            </span>

            {activeContext.kind === 'golf_endless' || activeContext.kind === 'golf_tour' ? (
              <span className="font-mono-num shrink-0 font-extrabold text-emerald-300 whitespace-nowrap">
                Par {activeStage.parShots} · {shotsRemaining} left
                {activeContext.kind === 'golf_tour'
                  ? ` · ${activeContext.holeIndex + 1}/${activeContext.holes.length}`
                  : activeContext.runCleared > 0
                    ? ` · ${formatGolfDiff(activeContext.runDiff)}`
                    : ''}
              </span>
            ) : !classicHud ? (
              <span className="font-mono-num shrink-0 font-extrabold text-amber-300 whitespace-nowrap">
                {shotsRemaining} {shotsRemaining === 1 ? 'shot' : 'shots'}
              </span>
            ) : (
              <span className="shrink-0 whitespace-nowrap text-[11px]">
                <span
                  className={
                    classicHud.currentPlayer === 1 ? 'font-bold text-cyan-300' : 'text-slate-400'
                  }
                >
                  P1 ({classicHud.p1Group})
                </span>
                <span className="mx-1 text-slate-500">·</span>
                <span
                  className={
                    classicHud.currentPlayer === 2 ? 'font-bold text-amber-300' : 'text-slate-400'
                  }
                >
                  {classicHud.opponent === 'ai' ? 'Bot' : 'P2'} ({classicHud.p2Group})
                </span>
              </span>
            )}
          </div>

          {/* Mini Target Rack on desktop only so mobile stays ultra-clean */}
          {!isCompactViewport && remainingBallNums.length > 0 && (
            <div className="hidden items-center gap-1 border-l border-white/10 pl-2 lg:flex">
              {remainingBallNums.slice(0, 6).map((num) => {
                const st = BALL_STYLES[num] ?? BALL_STYLES[1];
                return (
                  <span
                    key={num}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-black ring-1 ring-white/25"
                    style={{
                      backgroundColor: st.color,
                      color: num === 1 || num === 9 ? '#0f172a' : '#ffffff',
                    }}
                  >
                    {num}
                  </span>
                );
              })}
              {remainingBallNums.length > 6 && (
                <span className="font-mono-num text-[10px] text-slate-400">
                  +{remainingBallNums.length - 6}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right Single Compact Customize/Menu Button (+ quick Undo when available) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="pointer-events-auto absolute right-2.5 top-2.5 z-20 flex items-center gap-1.5"
        >
          {isRecordingClip && (
            <span className="rounded-lg border border-rose-500/50 bg-[#0b0e17]/95 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 whitespace-nowrap">
              REC CLIP
            </span>
          )}

          {canUndo && isAiming && (
            <button
              type="button"
              onClick={handleUndoShot}
              title="Undo Last Shot (Z)"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0b0e17]/92 text-slate-200 shadow-lg hover:border-cyan-400/60 hover:text-white cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setDrawerOpen((o) => !o);
              setSpinOpen(false);
            }}
            title="Controls, Cues & View Settings (H)"
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold shadow-lg transition whitespace-nowrap cursor-pointer ${
              drawerOpen
                ? 'border-amber-400 bg-amber-400 text-slate-950'
                : 'border-white/15 bg-[#0b0e17]/92 text-slate-100 hover:border-amber-400/60'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>

        {/* Subtle Contextual Hint / Ball-in-Hand / AI Banner (only shown when actionable or on desktop) */}
        {(hudPhase === 'ball_in_hand' ||
          hudPhase === 'ai_thinking' ||
          (!isCompactViewport && noticeBanner && isAiming)) && (
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 max-w-[90vw] -translate-x-1/2 truncate rounded-lg border border-white/12 bg-[#0b0e17]/90 px-3 py-1 text-[11px] font-semibold text-slate-200 shadow-lg">
            {hudPhase === 'ball_in_hand'
              ? 'Ball in Hand — Tap any open felt spot to place the Cue Ball'
              : hudPhase === 'ai_thinking'
                ? 'Legend Bot is lining up a shot...'
                : noticeBanner}
          </div>
        )}

        {/* Ultra-Slim Right-Edge Shot Controls (ONLY visible during aiming; fades away cleanly while balls roll!) */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className={`absolute right-2.5 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-2 transition-opacity duration-200 ${
            isAiming && !drawerOpen
              ? 'pointer-events-auto opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          {/* 1. Tactile Vertical Cue Pull-Back Power Meter */}
          <div className="flex flex-col items-center gap-1">
            {isPullingPower && (
              <span
                className={`font-mono-num rounded-md px-1.5 py-0.5 text-[10px] font-black shadow ${
                  pullPower < 0.07
                    ? 'bg-slate-800 text-slate-300'
                    : pullPower > 0.78
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                }`}
              >
                {pullPower < 0.07 ? 'CANCEL' : `${Math.round(pullPower * 100)}%`}
              </span>
            )}

            <div
              onPointerDown={handlePullBarPointerDown}
              onPointerMove={handlePullBarPointerMove}
              onPointerUp={handlePullBarPointerUp}
              onPointerCancel={handlePullBarPointerUp}
              title="Drag down to pull back cue & release to shoot (slide back to top to cancel)"
              className="relative flex h-44 w-10 cursor-ns-resize flex-col items-center overflow-hidden rounded-2xl border border-white/20 bg-[#0b0e17]/92 p-1 shadow-2xl sm:h-52"
            >
              {/* Top Cancel Zone marker */}
              <div className="pointer-events-none z-10 w-full border-b border-dashed border-white/15 pb-1 text-center text-[8px] font-bold tracking-wider text-slate-400">
                PULL
              </div>

              {/* Power Fill Track */}
              <div className="relative mt-1 w-full flex-1 overflow-hidden rounded-xl bg-slate-900/90">
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 transition-[height] duration-75"
                  style={{
                    height: `${Math.round(pullPower * 100)}%`,
                    background:
                      pullPower > 0.78
                        ? 'linear-gradient(180deg, #fbbf24 0%, #f43f5e 100%)'
                        : pullPower > 0.42
                          ? 'linear-gradient(180deg, #38bdf8 0%, #fbbf24 100%)'
                          : 'linear-gradient(180deg, #22d3ee 0%, #38bdf8 100%)',
                  }}
                />

                {/* Mini Cue Handle Thumb */}
                <div
                  className="pointer-events-none absolute left-1/2 h-14 w-3 -translate-x-1/2 rounded-full border border-white/40 shadow-md"
                  style={{
                    top: `calc(${Math.round(pullPower * 72)}% + 4px)`,
                    background: `linear-gradient(180deg, ${activeCue.tipColor} 0%, ${activeCue.ferruleColor} 14%, ${activeCue.shaftLight} 52%, ${activeCue.collarColor} 64%, ${activeCue.buttPrimary} 100%)`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* 2. Compact Cue Spin Micro-Button (toggles floating English Spin popover) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSpinOpen((s) => !s)}
              title="Cue Ball English / Spin"
              className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-xl transition cursor-pointer ${
                spinOpen
                  ? 'border-amber-400 ring-2 ring-amber-400/40'
                  : Math.abs(spin.x) > 0.05 || Math.abs(spin.y) > 0.05
                    ? 'border-cyan-400'
                    : 'border-white/30 hover:border-white/60'
              } bg-gradient-to-br from-white via-slate-100 to-slate-300`}
            >
              <span
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-600 ring-1 ring-white"
                style={{
                  left: `${50 + spin.x * 38}%`,
                  top: `${50 - spin.y * 38}%`,
                }}
              />
            </button>

            {spinOpen && (
              <div className="absolute right-12 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-2 rounded-2xl border border-white/15 bg-[#0b0e17] p-3 shadow-2xl">
                <div className="flex w-full items-center justify-between gap-3 text-[11px]">
                  <span className="font-bold text-white whitespace-nowrap">English Spin</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSpin({ x: 0, y: 0 });
                      if (engineRef.current) engineRef.current.spin = { x: 0, y: 0 };
                    }}
                    className="font-semibold text-cyan-400 hover:underline cursor-pointer"
                  >
                    Center
                  </button>
                </div>

                <div
                  onPointerDown={handleSpinPadInteract}
                  onPointerMove={handleSpinPadInteract}
                  className="relative h-24 w-24 cursor-pointer rounded-full border-2 border-slate-300 bg-gradient-to-br from-white via-slate-100 to-slate-300 shadow-inner"
                >
                  <div className="pointer-events-none absolute left-1/2 top-2 bottom-2 w-px -translate-x-1/2 bg-slate-400/45" />
                  <div className="pointer-events-none absolute top-1/2 left-2 right-2 h-px -translate-y-1/2 bg-slate-400/45" />
                  <div
                    className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-600 ring-2 ring-white shadow"
                    style={{
                      left: `${50 + spin.x * 42}%`,
                      top: `${50 - spin.y * 42}%`,
                    }}
                  />
                </div>

                <div className="font-mono-num text-[10px] text-slate-400 whitespace-nowrap">
                  {Math.abs(spin.y) < 0.08 && Math.abs(spin.x) < 0.08
                    ? 'Center Strike'
                    : `${spin.y > 0.08 ? 'Top Follow' : spin.y < -0.08 ? 'Back Draw' : ''} ${
                        spin.x > 0.08 ? 'Right' : spin.x < -0.08 ? 'Left' : ''
                      }`.trim()}
                </div>
              </div>
            )}
          </div>

          {/* 3. Sub-Degree Fine-Aim Thumb Wheel */}
          <div
            onPointerDown={handleFineWheelDown}
            onPointerMove={handleFineWheelMove}
            onPointerUp={handleFineWheelUp}
            onPointerCancel={handleFineWheelUp}
            title="Drag up/down for precision sub-degree fine aiming"
            className="flex h-12 w-10 cursor-ns-resize flex-col items-center justify-center gap-1 rounded-xl border border-white/18 bg-[#0b0e17]/92 shadow-lg hover:border-cyan-400/50"
          >
            <span className="h-0.5 w-4 rounded-full bg-slate-500" />
            <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
            <span className="h-0.5 w-4 rounded-full bg-slate-500" />
          </div>
        </div>

        {/* SLIDE-OVER CUSTOMIZATION, CUE LOCKER & CONTROLS DRAWER (Solid surface, no backdrop-filter over WebGL) */}
        {drawerOpen && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-y-0 right-0 z-30 flex w-[min(320px,88vw)] flex-col border-l border-white/15 bg-[#0b0e17] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <span className="font-display text-sm font-black text-white">
                Table & Cue Controls
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain touch-pan-y p-4 text-xs">
              {/* View & 3D Camera */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold text-slate-400">View & Camera</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (engineRef.current?.stage.mode === 'pocket_golf') {
                        golfRenderPrefRef.current = '2d';
                      } else {
                        standardRenderPrefRef.current = '2d';
                      }
                      setRenderMode('2d');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 font-bold cursor-pointer ${
                      renderMode === '2d'
                        ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                        : 'border-white/12 bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" /> 2D Arcade
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (engineRef.current?.stage.mode === 'pocket_golf') {
                        golfRenderPrefRef.current = '3d';
                      } else {
                        standardRenderPrefRef.current = '3d';
                      }
                      setRenderMode('3d');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 font-bold cursor-pointer ${
                      renderMode === '3d'
                        ? 'border-cyan-400 bg-cyan-400 text-slate-950'
                        : 'border-white/12 bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Box className="h-3.5 w-3.5" /> 3D Studio
                  </button>
                </div>

                {renderMode === '3d' && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {(
                      [
                        { id: 'overhead', label: 'Overhead' },
                        { id: 'cue', label: 'Cue Cam' },
                        { id: 'iso', label: 'Lounge' },
                      ] as const
                    ).map((cam) => (
                      <button
                        key={cam.id}
                        type="button"
                        onClick={() => setCamera3DMode(cam.id)}
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                          camera3DMode === cam.id
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                            : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Camera className="h-3 w-3" />
                        <span>{cam.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Table Visual Style (GAMEPAD Neon vs Classic Club) */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-slate-400">
                  Global Visual Style <span className="text-cyan-400/80">(All Games)</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleTableVisualStyleChange('gamepad_neon')}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                      tableVisualStyle === 'gamepad_neon'
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    GAMEPAD Neon
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTableVisualStyleChange('classic_club')}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                      tableVisualStyle === 'classic_club'
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                    }`}
                  >
                    Classic Club
                  </button>
                </div>
              </div>

              {/* Table Baize Cloth Selector (Neon / GAMEPAD tuned baize finishes) */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-slate-400">Table Baize Cloth</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {TABLE_BAIZE_PRESETS.map((preset) => {
                    const active = tableBaizeId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleTableBaizeChange(preset.id)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'border-cyan-400 bg-cyan-400/18 text-white'
                            : 'border-white/10 bg-slate-900 text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                          style={{
                            background:
                              preset.id === 'stage_auto'
                                ? 'conic-gradient(#0c3b4a, #1e3a8a, #065f46, #701a75, #0c3b4a)'
                                : preset.swatch,
                          }}
                        />
                        <span className="truncate">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3D Studio Lighting & Glow Controls */}
              <div className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-400">
                    Global 3D Studio Lighting &amp; Glow
                  </span>
                  <button
                    type="button"
                    onClick={() => resetPlatformVisualSettings()}
                    className="text-[10px] font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                {renderMode === '2d' && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/75 px-2.5 py-1.5 text-[10px] text-slate-400">
                    <span>Applies in 3D Studio mode.</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (activeStage.mode === 'pocket_golf') {
                          golfRenderPrefRef.current = '3d';
                        } else {
                          standardRenderPrefRef.current = '3d';
                        }
                        setRenderMode('3d');
                      }}
                      className="font-bold text-cyan-300 hover:text-cyan-200 whitespace-nowrap cursor-pointer"
                    >
                      Switch to 3D
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-1">
                  {PLATFORM_STUDIO_PRESETS.map((preset) => {
                    const isActive =
                      Math.abs(studioSettings.neonGlow - preset.studio.neonGlow) < 0.02 &&
                      Math.abs(studioSettings.glowBlur - preset.studio.glowBlur) < 0.02 &&
                      Math.abs(studioSettings.lighting - preset.studio.lighting) < 0.02 &&
                      Math.abs(studioSettings.neonRim - preset.studio.neonRim) < 0.02;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleStudioSettingsChange({ ...preset.studio })}
                        className={`rounded-lg border px-1.5 py-1.5 text-[10px] font-bold cursor-pointer ${
                          isActive
                            ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                            : 'border-white/10 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-0.5">
                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-300">Neon Glow</span>
                      <span className="font-mono-num font-bold text-cyan-300">
                        {Math.round(studioSettings.neonGlow * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={studioSettings.neonGlow}
                      onChange={(e) =>
                        handleStudioSettingsChange({
                          ...studioSettings,
                          neonGlow: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-cyan-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-300">Glow Blur</span>
                      <span className="font-mono-num font-bold text-cyan-300">
                        {Math.round(studioSettings.glowBlur * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={studioSettings.glowBlur}
                      onChange={(e) =>
                        handleStudioSettingsChange({
                          ...studioSettings,
                          glowBlur: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-cyan-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-300">Studio Lighting</span>
                      <span className="font-mono-num font-bold text-amber-300">
                        {Math.round(studioSettings.lighting * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.4}
                      step={0.02}
                      value={studioSettings.lighting}
                      onChange={(e) =>
                        handleStudioSettingsChange({
                          ...studioSettings,
                          lighting: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-amber-400"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-semibold text-slate-300">Neon Rim Light</span>
                      <span className="font-mono-num font-bold text-fuchsia-300">
                        {Math.round(studioSettings.neonRim * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.02}
                      value={studioSettings.neonRim}
                      onChange={(e) =>
                        handleStudioSettingsChange({
                          ...studioSettings,
                          neonRim: Number(e.target.value),
                        })
                      }
                      className="h-1.5 w-full cursor-pointer accent-fuchsia-400"
                    />
                  </label>
                </div>
              </div>

              {/* Pro Cue Locker */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-400">Pro Cue Locker</span>
                  <span className="font-mono-num font-bold text-amber-300">★ {totalStars}</span>
                </div>
                <div className="space-y-1.5">
                  {CUE_SKINS.map((cue) => {
                    const unlocked = isCueUnlocked(cue, saveData);
                    const equipped = selectedCueId === cue.id;
                    return (
                      <button
                        key={cue.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => handleSelectCue(cue.id)}
                        className={`flex w-full flex-col gap-1.5 rounded-xl border p-2 text-left transition ${
                          equipped
                            ? 'border-amber-400 bg-amber-400/12'
                            : unlocked
                              ? 'border-white/10 bg-slate-900/90 hover:border-white/25 cursor-pointer'
                              : 'border-white/6 bg-slate-950/60 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-white">{cue.name}</span>
                          {equipped ? (
                            <span className="text-[10px] font-black text-amber-300">EQUIPPED</span>
                          ) : !unlocked ? (
                            <span className="inline-flex items-center gap-1 font-mono-num text-[10px] text-slate-400">
                              <Lock className="h-3 w-3" /> ★ {cue.unlockStars}
                              {cue.unlockDailyStreak ? ' or Daily' : ''}
                            </span>
                          ) : null}
                        </div>
                        {/* Mini Cue Stick Preview Bar */}
                        <div
                          className="h-2 w-full rounded-full border border-white/15"
                          style={{
                            background: `linear-gradient(90deg, ${cue.tipColor} 0%, ${cue.ferruleColor} 5%, ${cue.shaftLight} 10%, ${cue.shaftDark} 54%, ${cue.collarColor} 57%, ${cue.buttPrimary} 60%, ${cue.buttAccent} 100%)`,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Boosters */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-slate-400">Arcade Boosters</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={toggleExtendedAim}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[11px] font-bold cursor-pointer ${
                      extendedAim
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/12 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Compass className="h-3.5 w-3.5" /> 2-Bounce Aim
                  </button>
                  <button
                    type="button"
                    onClick={toggleMagnetPocket}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[11px] font-bold cursor-pointer ${
                      magnetPocket
                        ? 'border-amber-400 bg-amber-400/20 text-amber-200'
                        : 'border-white/12 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Magnet className="h-3.5 w-3.5" /> Magnet Pocket
                  </button>
                </div>
              </div>

              {/* Shot Control Scheme */}
              <div className="space-y-2 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-slate-400">Shot Control Style</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleControlSchemeChange('pullbar')}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                      controlScheme === 'pullbar'
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900 text-slate-400'
                    }`}
                  >
                    Pull-Back Strip
                  </button>
                  <button
                    type="button"
                    onClick={() => handleControlSchemeChange('slingshot')}
                    className={`rounded-lg border py-1.5 text-[11px] font-bold cursor-pointer ${
                      controlScheme === 'slingshot'
                        ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
                        : 'border-white/10 bg-slate-900 text-slate-400'
                    }`}
                  >
                    Direct Slingshot
                  </button>
                </div>
              </div>

              {/* Replays, Highlight Clip & Stage Actions */}
              <div className="space-y-1.5 border-t border-white/10 pt-4">
                <div className="text-[11px] font-semibold text-slate-400">Shot & Table Actions</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!canReplay}
                    onClick={() => handleReplayLastShot(false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-slate-900 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-cyan-400" /> Replay Shot
                  </button>
                  <button
                    type="button"
                    disabled={!canReplay || isRecordingClip}
                    onClick={handleRecordHighlightClip}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-slate-900 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5 text-amber-400" /> Save Clip
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-slate-900 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    {muted ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-rose-400" /> Unmute
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-cyan-400" /> Sound On
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={resetCurrentStage}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/12 bg-slate-900 py-2 text-[11px] font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-400" /> Restart
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* UNOBSTRUCTED CINEMATIC WIN / LOSS CELEBRATION BANNER (1.75s showcase before result card) */}
        {(hudPhase === 'stage_clear' ||
          hudPhase === 'stage_failed' ||
          hudPhase === 'match_over') &&
          !outcomeModalReady && (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                window.clearTimeout(outcomeTimerRef.current);
                setOutcomeModalReady(true);
              }}
              className="fixed inset-0 z-30 flex cursor-pointer flex-col items-center justify-between px-4 py-16 sm:py-20"
            >
              <div
                className={`rounded-2xl border px-6 py-4 text-center shadow-2xl ${
                  outcomeCinematic?.kind === 'loss' || hudPhase === 'stage_failed'
                    ? 'border-rose-400/50 bg-[#180a10]/90'
                    : 'border-cyan-400/55 bg-[#091221]/90'
                }`}
              >
                {outcomeCinematic?.kind === 'win' && outcomeCinematic.stars > 0 && (
                  <div className="mb-1.5 flex items-center justify-center gap-1.5">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-6 w-6 ${
                          n <= outcomeCinematic.stars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                )}
                <div
                  className="font-display text-2xl font-black tracking-tight sm:text-3xl"
                  style={{
                    color:
                      outcomeCinematic?.accentColor ??
                      (hudPhase === 'stage_failed' ? '#fb7185' : '#00f0ff'),
                  }}
                >
                  {outcomeCinematic?.headline ??
                    (hudPhase === 'stage_failed' ? 'SHOT MISSED' : 'STAGE CLEARED!')}
                </div>
                {outcomeCinematic?.subline && (
                  <div className="mt-1 text-xs font-semibold text-slate-200">
                    {outcomeCinematic.subline}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-white/15 bg-[#090d18]/85 px-3 py-1 text-[11px] font-semibold text-slate-300">
                Tap anywhere to continue
              </div>
            </div>
          )}

        {/* STAGE CLEAR / FAILED / MATCH OVER MODAL (translucent scrim keeps orbiting celebration visible) */}
        {(hudPhase === 'stage_clear' ||
          hudPhase === 'stage_failed' ||
          hudPhase === 'match_over') &&
          outcomeModalReady && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/48 p-4"
          >
            <div
              className={`w-full max-w-md max-h-full overflow-y-auto overscroll-contain touch-pan-y rounded-2xl border bg-[#0d1322]/96 p-5 sm:p-6 text-center shadow-2xl ${
                outcomeCinematic?.kind === 'loss' || hudPhase === 'stage_failed'
                  ? 'border-rose-400/40'
                  : 'border-cyan-400/40'
              }`}
            >
              {hudPhase === 'stage_clear' && (() => {
                const isGolfEndless = activeContext.kind === 'golf_endless';
                const isGolfTour = activeContext.kind === 'golf_tour';
                const isGolfMode = isGolfEndless || isGolfTour;
                const golfBadge = isGolfMode
                  ? getGolfScoreLabel(shotsTaken, activeStage.parShots)
                  : null;
                const isTourFinished =
                  isGolfTour && activeContext.holeIndex >= activeContext.holes.length - 1;
                const tourTotalStrokes = isGolfTour
                  ? activeContext.strokesByHole.reduce((a, b) => a + b, 0)
                  : 0;
                const tourTotalPar = isGolfTour
                  ? activeContext.holes.reduce((a, h) => a + h.parShots, 0)
                  : 0;

                return (
                  <>
                    <div className="mb-3 flex items-center justify-center gap-2">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-9 w-9 ${
                            n <= (turnOutcome?.stars ?? 1)
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                    <h2
                      className="font-display text-2xl font-black"
                      style={{ color: golfBadge ? golfBadge.color : '#ffffff' }}
                    >
                      {golfBadge ? golfBadge.label : 'Stage Cleared!'}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-300">
                      {turnOutcome?.reason ?? `Cleared in ${shotsTaken} shots`}
                    </p>

                    {isGolfEndless && (
                      <div className="mt-3 flex items-center justify-center gap-4 text-xs text-slate-300">
                        <span>
                          Streak{' '}
                          <strong className="font-mono-num text-emerald-300">
                            {activeContext.runCleared + 1}
                          </strong>
                        </span>
                        <span className="text-slate-600">·</span>
                        <span>
                          Run Score{' '}
                          <strong className="font-mono-num text-cyan-300">
                            {formatGolfDiff(
                              activeContext.runDiff + (shotsTaken - activeStage.parShots)
                            )}
                          </strong>
                        </span>
                      </div>
                    )}

                    {/* Compact 9-Hole Scorecard for Daily Golf Tour */}
                    {isGolfTour && (
                      <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/80 p-3">
                        <div className="mb-2 flex items-center justify-between text-[11px]">
                          <span className="font-semibold text-slate-400">9-Hole Scorecard</span>
                          <span className="font-mono-num font-black text-emerald-300">
                            {tourTotalStrokes} (
                            {formatGolfDiff(
                              tourTotalStrokes -
                                activeContext.holes
                                  .slice(0, activeContext.strokesByHole.length)
                                  .reduce((a, h) => a + h.parShots, 0)
                            )}
                            )
                          </span>
                        </div>
                        <div className="grid grid-cols-9 gap-1">
                          {activeContext.holes.map((h, i) => {
                            const st = activeContext.strokesByHole[i];
                            const under = st !== undefined && st < h.parShots;
                            const par = st !== undefined && st === h.parShots;
                            return (
                              <div
                                key={h.stageId}
                                className={`flex flex-col items-center rounded-md border py-1 text-[10px] ${
                                  i === activeContext.holeIndex
                                    ? 'border-cyan-400/70 bg-cyan-400/15'
                                    : 'border-white/8 bg-slate-900/70'
                                }`}
                              >
                                <span className="font-display font-bold text-slate-300">
                                  {h.golfMeta?.letter}
                                </span>
                                <span
                                  className={`font-mono-num font-black ${
                                    st === undefined
                                      ? 'text-slate-600'
                                      : under
                                        ? 'text-emerald-300'
                                        : par
                                          ? 'text-white'
                                          : 'text-amber-300'
                                  }`}
                                >
                                  {st ?? '–'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        {isTourFinished && (
                          <div className="mt-2.5 text-xs font-bold text-amber-300">
                            9-Hole Total: {tourTotalStrokes} / Par {tourTotalPar} (
                            {formatGolfDiff(tourTotalStrokes - tourTotalPar)})
                          </div>
                        )}
                      </div>
                    )}

                    {uniqueBadges.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-y border-white/10 py-3">
                        {uniqueBadges.map((badge) => (
                          <span
                            key={badge.label}
                            className="inline-flex items-center gap-1 text-xs font-extrabold"
                            style={{ color: badge.color }}
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {badge.label} +{badge.points}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                      {canReplay && (
                        <button
                          type="button"
                          onClick={() => handleReplayLastShot(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 text-cyan-400" />
                          <span>Replay Shot</span>
                        </button>
                      )}
                      {canReplay && (
                        <button
                          type="button"
                          onClick={handleRecordHighlightClip}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          <Film className="h-3.5 w-3.5 text-amber-400" />
                          <span>Save Clip</span>
                        </button>
                      )}
                      {activeContext.kind === 'daily' && (
                        <button
                          type="button"
                          onClick={handleCopyDailyShareCard}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-400/15 px-3.5 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400/25 cursor-pointer"
                        >
                          {copiedDailyToast ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span>Result Copied!</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="h-3.5 w-3.5" />
                              <span>Share Daily</span>
                            </>
                          )}
                        </button>
                      )}
                      {isTourFinished && (
                        <button
                          type="button"
                          onClick={handleCopyGolfTourShareCard}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/15 px-3.5 py-2.5 text-xs font-bold text-emerald-200 hover:bg-emerald-400/25 cursor-pointer"
                        >
                          {copiedDailyToast ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span>Scorecard Copied!</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="h-3.5 w-3.5" />
                              <span>Share Scorecard</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      {!isGolfTour && (
                        <button
                          type="button"
                          onClick={resetCurrentStage}
                          className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          Play Again
                        </button>
                      )}
                      {isGolfEndless && (
                        <button
                          type="button"
                          onClick={advancePocketGolfHole}
                          className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300 cursor-pointer"
                        >
                          Next Hole #{activeContext.holeNum + 1}
                        </button>
                      )}
                      {isGolfTour && !isTourFinished && (
                        <button
                          type="button"
                          onClick={advancePocketGolfHole}
                          className="rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-emerald-300 cursor-pointer"
                        >
                          Next Hole ({activeContext.holeIndex + 2}/{activeContext.holes.length})
                        </button>
                      )}
                      {isTourFinished && (
                        <button
                          type="button"
                          onClick={startDailyGolfTour}
                          className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                        >
                          Replay Tour
                        </button>
                      )}
                      {nextCampaignIndex !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            startStage(CAMPAIGN_STAGES[nextCampaignIndex], {
                              kind: 'campaign',
                              stageIndex: nextCampaignIndex,
                            })
                          }
                          className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                        >
                          Next Stage
                        </button>
                      )}
                      {isEditorPlaytest && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditorInitialStage(activeContext.editorStage);
                            setScreen('editor');
                          }}
                          className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                        >
                          Back to Editor
                        </button>
                      )}
                      {nextCampaignIndex === null &&
                        !isEditorPlaytest &&
                        !isGolfEndless &&
                        !(isGolfTour && !isTourFinished) && (
                          <button
                            type="button"
                            onClick={() => setScreen('menu')}
                            className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-cyan-300 cursor-pointer"
                          >
                            Stage Select
                          </button>
                        )}
                    </div>
                  </>
                );
              })()}

              {hudPhase === 'stage_failed' && (
                <>
                  <h2 className="font-display text-2xl font-black text-rose-400">
                    {turnOutcome?.foul ? 'Foul!' : 'Out of Shots'}
                  </h2>
                  <p className="mt-2 text-sm text-slate-300">
                    {turnOutcome?.reason ?? 'Give it another go with a fresh angle.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    {canUndo && (
                      <button
                        type="button"
                        onClick={handleUndoShot}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-400/15 px-4 py-2.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400/25 cursor-pointer"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                        <span>Undo Shot</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetCurrentStage}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>
                        {activeContext.kind === 'golf_endless' || activeContext.kind === 'golf_tour'
                          ? 'Retry Hole'
                          : 'Retry Stage'}
                      </span>
                    </button>
                    {activeContext.kind === 'golf_tour' &&
                      activeContext.holeIndex < activeContext.holes.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const updatedStrokes = [...activeContext.strokesByHole];
                            updatedStrokes[activeContext.holeIndex] = activeStage.parShots + 2;
                            const nextIdx = activeContext.holeIndex + 1;
                            startStage(activeContext.holes[nextIdx], {
                              ...activeContext,
                              holeIndex: nextIdx,
                              strokesByHole: updatedStrokes,
                            });
                          }}
                          className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          Skip (+2)
                        </button>
                      )}
                  </div>
                </>
              )}

              {hudPhase === 'match_over' && classicHud && (
                <>
                  <div className="mb-3 flex justify-center">
                    <Crown className="h-10 w-10 text-amber-400" />
                  </div>
                  <h2 className="font-display text-2xl font-black text-white">
                    {classicHud.winner === 1
                      ? 'Player 1 Wins!'
                      : classicHud.opponent === 'ai'
                        ? 'Legend Bot Wins'
                        : 'Player 2 Wins!'}
                  </h2>
                  <p className="mt-2 text-sm text-slate-300">{classicHud.winReason}</p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                    {canReplay && (
                      <button
                        type="button"
                        onClick={() => handleReplayLastShot(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Replay Winning Shot</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setScreen('menu')}
                      className="rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      Change Table
                    </button>
                    <button
                      type="button"
                      onClick={resetCurrentStage}
                      className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-slate-950 hover:bg-amber-300 cursor-pointer"
                    >
                      Rematch
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

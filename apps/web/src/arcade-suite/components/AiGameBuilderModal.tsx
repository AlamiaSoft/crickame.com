import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  GitFork,
  Heart,
  KeyRound,
  Layers,
  Library,
  Maximize2,
  Music,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Share2,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Upload,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchPublicAiConfig,
  fetchWizardAiSuggestions,
  generateGameSpecViaApi,
  type PublicAiBuilderConfig,
} from '../game/aiBuilderClient';
import {
  type ActorAssetPayload,
  applyAssetToGameSpec,
  type ArcadeAssetRecord,
  type ArcadeAssetType,
  type ArcadeGameRecord,
  type AudioAssetPayload,
  createExportedAssetBundle,
  createExportedGameBundle,
  extractActorAssetFromSpec,
  extractAudioAssetFromSpec,
  extractRuleAssetFromSpec,
  extractWorldAssetFromSpec,
  parseImportedJsonFile,
  type RuleAssetPayload,
  slugifyName,
  type TemplateKind,
  triggerJsonDownload,
  type WorldAssetPayload,
} from '../game/arcadeAssets';
import {
  buildShortGameShareUrl,
  deleteCloudAsset,
  deleteCloudGame,
  fetchCloudAssets,
  fetchCloudGames,
  remixCloudAsset,
  remixCloudGame,
  saveCloudAsset,
  saveCloudGame,
} from '../game/arcadeLibraryClient';
import { soundEngine } from '../game/audio';
import {
  AUDIO_PROFILE_META,
  buildTemplateGameSpecFromPrompt,
  encodeGameSpecForUrl,
  ENEMY_BEHAVIOR_META,
  GAME_SPEC_PRESETS,
  type GameSpecAudioProfile,
  type GameSpecEnemyBehavior,
  type GameSpecEnvironment,
  type GameSpecMechanic,
  type GameSpecPowerUpKind,
  type GameSpecRule,
  type GameSpecRuleEffect,
  type GameSpecRuleTrigger,
  type GameSpecSfxIntensity,
  type GameSpecV1,
  MECHANIC_META,
  POWERUP_META,
  resolveAudioProfile,
  RULE_EFFECT_META,
  RULE_TRIGGER_META,
} from '../game/gameSpec';
import {
  type GameSpecHudSnapshot,
  GameSpecRuntime,
} from '../game/gameSpecEngine';
import { verifyAndRepairGameSpec } from '../game/gameSpecVerifier';
import {
  createDraftFromSpec,
  type StudioDraftState,
  synthesizeStudioDraftSpec,
} from '../game/liveDraftSynthesizer';
import { useCoPilotAuthorized } from '../game/coPilotAccess';
import { createGameSpecCoPilotAdapter } from '../game/coPilotTester';
import {
  getDeterministicSuggestions,
  WIZARD_WORLD_PRESETS,
  type WizardAiSuggestions,
  type WizardBrief,
} from '../game/wizardOntology';
import { AnimatedSpriteCastPicker } from './AnimatedSpriteCastPicker';
import { AssetWorkshopPanel } from './AssetWorkshopPanel';
import {
  CoPilotCursorOverlay,
  CoPilotTesterBar,
  useCoPilotSession,
} from './CoPilotTesterBar';

interface AiGameBuilderModalProps {
  playerName: string;
  initialSpec?: GameSpecV1 | null;
  mySpecs: GameSpecV1[];
  onClose: () => void;
  onSaveSpec: (spec: GameSpecV1) => void;
  onDeleteSpec: (id: string) => void;
  onPlayFullscreen: (spec: GameSpecV1) => void;
  onOpenAdminAi: () => void;
}

const STARTER_PROMPTS = [
  'A small maze where a yellow duck moves from start to its cozy nest',
  'My own 2D Need for Speed street racer with nitro boost and police',
  'A flying parrot hero dodging swooping eagles in a sunlit sky',
  'Deep ocean starfish swimming past giant octopuses for pearls',
];

const ALL_MECHANICS: GameSpecMechanic[] = [
  'tile_maze',
  'road_racer',
  'platformer',
  'sky_dodge',
  'dodge_collect',
  'arena_shooter',
  'lane_runner',
  'brick_breaker',
  'tap_fly',
  'target_flick',
];

const ALL_AUDIO_PROFILES: GameSpecAudioProfile[] = [
  'auto',
  'ocean_chill',
  'city_synthwave',
  'meadow_playful',
  'sky_breeze',
  'space_cosmic',
  'volcano_tribal',
  'jungle_percussion',
  'desert_mirage',
  'retro_chiptune',
  'silent',
];

const ALL_POWERUP_KINDS: GameSpecPowerUpKind[] = [
  'shield',
  'magnet',
  'slow_mo',
  'freeze',
  'speed_surge',
];

const ALL_RULE_TRIGGERS: GameSpecRuleTrigger[] = [
  'on_streak',
  'on_collect',
  'every_n_sec',
  'on_near_miss',
  'on_damage',
];

const ALL_RULE_EFFECTS: GameSpecRuleEffect[] = [
  'freeze_hazards',
  'grant_shield',
  'speed_surge',
  'magnet_pull',
  'slow_mo',
  'score_burst',
];

const ALL_ENEMY_BEHAVIORS: GameSpecEnemyBehavior[] = [
  'chaser',
  'bouncer',
  'ambush',
  'sniper',
  'patrol',
];

export function AiGameBuilderModal({
  playerName,
  initialSpec,
  mySpecs,
  onClose,
  onSaveSpec,
  onDeleteSpec,
  onPlayFullscreen,
  onOpenAdminAi,
}: AiGameBuilderModalProps) {
  const startingSpec = initialSpec ?? GAME_SPEC_PRESETS[0];

  // Active spec rendered on the Right Live Stage
  const [spec, setSpec] = useState<GameSpecV1>(() => startingSpec);
  const [history, setHistory] = useState<GameSpecV1[]>([]);
  const [stagePulse, setStagePulse] = useState(false);

  // Left Pane navigation & mobile viewport switcher
  const [leftTab, setLeftTab] = useState<'wizard' | 'prompt' | 'workshop' | 'library'>(
    initialSpec ? 'prompt' : 'wizard'
  );
  const [mobilePane, setMobilePane] = useState<'director' | 'stage'>('director');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);

  // Staged left-pane draft (gated behind explicit "Apply & Preview" — ZERO auto API calls)
  const [draft, setDraft] = useState<StudioDraftState>(() => createDraftFromSpec(startingSpec));
  const [hasPendingDraft, setHasPendingDraft] = useState(false);

  // Contextual options (instant deterministic baseline; AI Ideas ONLY on explicit button click)
  const [suggestions, setSuggestions] = useState<WizardAiSuggestions>(() =>
    getDeterministicSuggestions({
      worldId: createDraftFromSpec(startingSpec).worldId,
      mechanic: startingSpec.mechanic,
    })
  );
  const [suggestBusy, setSuggestBusy] = useState(false);

  // Quick Prompt state
  const [prompt, setPrompt] = useState('');

  // Inline Rule Composer state (Step 4)
  const [newRuleWhen, setNewRuleWhen] = useState<GameSpecRuleTrigger>('on_streak');
  const [newRuleThreshold, setNewRuleThreshold] = useState<number>(3);
  const [newRuleEffect, setNewRuleEffect] = useState<GameSpecRuleEffect>('freeze_hazards');

  // Async AI & feedback state
  const [busyMode, setBusyMode] = useState<'new' | 'tweak' | 'polish' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiConfig, setAiConfig] = useState<PublicAiBuilderConfig | null>(null);

  // Cloud / Local Library & Modular Asset Studio state
  const [cloudGames, setCloudGames] = useState<ArcadeGameRecord[]>([]);
  const [cloudAssets, setCloudAssets] = useState<ArcadeAssetRecord[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [librarySubTab, setLibrarySubTab] = useState<'games' | 'assets'>('games');
  const [gameKindFilter, setGameKindFilter] = useState<'all' | TemplateKind>('all');
  const [assetTypeFilter, setAssetTypeFilter] = useState<'all' | ArcadeAssetType>('all');
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Audio & Co-Pilot controls on Right Stage
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [auditioningMusic, setAuditioningMusic] = useState(false);
  const canUseCoPilot = useCoPilotAuthorized();
  const [coPilotOpen, setCoPilotOpen] = useState(false);

  // Live Canvas Runtime
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeRef = useRef<GameSpecRuntime | null>(null);
  const coPilotAdapter = useMemo(
    () => createGameSpecCoPilotAdapter(() => runtimeRef.current, spec.title),
    [spec.id, spec.title]
  );
  const coPilotSession = useCoPilotSession(coPilotAdapter, coPilotOpen && canUseCoPilot);
  const [previewHud, setPreviewHud] = useState<GameSpecHudSnapshot>({
    score: 0,
    lives: startingSpec.player.lives,
    maxLives: startingSpec.player.lives,
    streak: 0,
    wave: 1,
    progressRatio: 0,
    timeRemainingSec: null,
    status: 'PLAYING',
    hasInteracted: false,
  });

  const refreshLibrary = useCallback(async () => {
    setLibraryLoading(true);
    try {
      const [gamesRes, assetsRes] = await Promise.all([
        fetchCloudGames().catch(() => [] as ArcadeGameRecord[]),
        fetchCloudAssets().catch(() => [] as ArcadeAssetRecord[]),
      ]);
      setCloudGames(gamesRes);
      setCloudAssets(assetsRes);
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPublicAiConfig().then((cfg) => setAiConfig(cfg));
    void refreshLibrary();
  }, [refreshLibrary]);

  // Mount & resize live playable runtime on Right Stage
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const runtime = new GameSpecRuntime(
      canvas,
      spec,
      (h) => setPreviewHud(h),
      undefined,
      { audioEnabled: !muted }
    );
    runtimeRef.current = runtime;
    runtime.startLoop();

    let observer: ResizeObserver | null = null;
    const target = canvas.parentElement ?? canvas;
    if (typeof ResizeObserver !== 'undefined' && target) {
      observer = new ResizeObserver(() => runtime.resize());
      observer.observe(target);
    }

    return () => {
      observer?.disconnect();
      runtime.stopLoop();
      runtimeRef.current = null;
      setAuditioningMusic(false);
    };
  }, [spec]);

  // Allow keyboard playtesting directly on the Right Stage when not typing in an input
  useEffect(() => {
    const isTypingTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      runtimeRef.current?.handleKeyDown(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      runtimeRef.current?.handleKeyUp(e.code);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Clean up music if modal closes
  useEffect(() => {
    return () => {
      soundEngine.stopWorldMusic();
    };
  }, []);

  const triggerStagePulse = () => {
    setStagePulse(true);
    window.setTimeout(() => setStagePulse(false), 220);
  };

  const commitNewSpec = (nextSpec: GameSpecV1, syncDraft = true) => {
    setHistory((prev) => [spec, ...prev].slice(0, 8));
    setSpec(nextSpec);
    if (syncDraft) {
      setDraft(createDraftFromSpec(nextSpec));
      setHasPendingDraft(false);
    }
    triggerStagePulse();
  };

  const updateDraft = (patch: Partial<StudioDraftState>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    setHasPendingDraft(true);
    setError(null);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const [previous, ...rest] = history;
    setHistory(rest);
    setSpec(previous);
    setDraft(createDraftFromSpec(previous));
    setHasPendingDraft(false);
    setStatusNotice(`Reverted to "${previous.title}".`);
    triggerStagePulse();
  };

  // Explicit "Apply & Preview" gate — <16ms local synthesis & playability verification, ZERO API calls!
  const handleApplyAndPreview = () => {
    if (draft.worldId === 'custom' && draft.customWorld.trim().length < 2) {
      setError('Enter a custom world name or select one of the built-in worlds first.');
      return;
    }
    setError(null);
    const result = synthesizeStudioDraftSpec(draft, playerName, spec);
    commitNewSpec(result.spec, false);
    if (!draft.titleEdited) {
      setDraft((prev) => ({ ...prev, title: result.spec.title }));
    }
    setHasPendingDraft(false);
    setStatusNotice(
      `Stage updated · ${draft.hero} vs ${draft.enemies} (${MECHANIC_META[result.spec.mechanic].label})`
    );
    setMobilePane('stage');

    if (auditioningMusic && !muted) {
      soundEngine.configureWorldAudio(
        result.spec.visuals.environment,
        result.spec.mechanic,
        result.spec.audio
      );
      soundEngine.startWorldMusic(2);
    }
  };

  const selectBuiltInWorld = (id: GameSpecEnvironment) => {
    const det = getDeterministicSuggestions({ worldId: id });
    setSuggestions(det);
    const nextMech = det.recommendedMechanics[0] ?? draft.mechanic;
    updateDraft({
      worldId: id,
      customWorld: '',
      mechanic: nextMech,
      hero: det.heroes[0] ?? draft.hero,
      enemies: det.enemies[0] ?? draft.enemies,
      goal: det.goals[0] ?? draft.goal,
      twist: det.twists[0] ?? draft.twist,
      nitroBoost: nextMech === 'road_racer',
      doubleJump: nextMech === 'platformer',
      patrolEnemies: nextMech === 'platformer',
      customBgTop: undefined,
      customBgBottom: undefined,
      customAccent: undefined,
      customPlayerColor: undefined,
      customHazardColor: undefined,
    });
  };

  const selectMechanic = (mech: GameSpecMechanic) => {
    const det = getDeterministicSuggestions({
      worldId: draft.worldId,
      customWorld: draft.customWorld,
      mechanic: mech,
    });
    if (suggestions.source !== 'ai') {
      setSuggestions(det);
    }
    updateDraft({
      mechanic: mech,
      nitroBoost: mech === 'road_racer',
      doubleJump: mech === 'platformer',
      patrolEnemies: mech === 'platformer' ? true : draft.patrolEnemies,
      twist: suggestions.source !== 'ai' && det.twists[0] ? det.twists[0] : draft.twist,
    });
  };

  // Strictly user-triggered AI Ideas (NEVER auto-fired on step navigation)
  const handleFetchAiIdeas = async () => {
    if (draft.worldId === 'custom' && draft.customWorld.trim().length < 2) {
      setError('Describe your custom world first before requesting AI ideas.');
      return;
    }
    setError(null);
    setSuggestBusy(true);
    try {
      const next = await fetchWizardAiSuggestions({
        worldId: draft.worldId,
        customWorld: draft.customWorld,
        mechanic: draft.mechanic,
        hero: draft.hero,
      });
      setSuggestions(next);
      setStatusNotice(
        next.source === 'ai'
          ? 'Fresh AI cast & twist ideas ready. Pick your favorites, then click Apply & Preview.'
          : 'Loaded tailored local ideas for this world.'
      );
    } finally {
      setSuggestBusy(false);
    }
  };

  // Explicit "Polish with AI" — calls configured LLM only when clicked
  const handlePolishWithAi = async () => {
    if (draft.worldId === 'custom' && draft.customWorld.trim().length < 2) {
      setError('Describe your custom world or select a built-in world first.');
      return;
    }
    setError(null);
    setStatusNotice(null);
    setBusyMode('polish');

    const worldPreset =
      draft.worldId !== 'custom'
        ? WIZARD_WORLD_PRESETS.find((w) => w.id === draft.worldId)
        : undefined;
    const worldLabel =
      draft.worldId === 'custom' && draft.customWorld.trim()
        ? draft.customWorld.trim()
        : worldPreset?.label ?? 'Arcade World';

    const brief: WizardBrief = {
      worldId: draft.worldId,
      worldLabel,
      mechanic: draft.mechanic,
      hero: draft.hero.trim() || 'Hero',
      enemies: draft.enemies.trim() || 'Enemies',
      goal: draft.goal.trim() || 'Reach the Goal',
      twist: draft.twist.trim(),
      pacing: draft.pacing,
      lives: draft.lives,
    };

    try {
      const result = await generateGameSpecViaApi({
        prompt: `${worldLabel} ${MECHANIC_META[draft.mechanic].label}: ${brief.hero} vs ${brief.enemies}, goal: ${brief.goal}. Soundtrack: ${draft.musicProfile}.`,
        wizardBrief: brief,
        author: playerName,
        currentSpec: null,
      });
      // Preserve explicit soundtrack selection, rules, power-ups, and secondary enemy if user configured them
      const localSynth = synthesizeStudioDraftSpec(draft, playerName, spec).spec;
      const mergedSpec: GameSpecV1 = {
        ...result.spec,
        audio: {
          musicProfile:
            draft.musicProfile !== 'auto'
              ? draft.musicProfile
              : result.spec.audio?.musicProfile ?? 'auto',
          tempoScale:
            result.spec.audio?.tempoScale ??
            (draft.pacing === 'turbo' ? 1.14 : draft.pacing === 'chill' ? 0.91 : 1.0),
          sfxIntensity: draft.sfxIntensity,
          audioTier: 'procedural',
        },
        rules:
          result.spec.rules && result.spec.rules.length > 0
            ? result.spec.rules
            : draft.rules.length > 0
            ? localSynth.rules
            : result.spec.rules,
        powerups:
          result.spec.powerups?.enabled
            ? result.spec.powerups
            : draft.powerupsEnabled
            ? localSynth.powerups
            : result.spec.powerups,
        secondaryEnemy:
          result.spec.secondaryEnemy?.enabled
            ? result.spec.secondaryEnemy
            : draft.secondaryEnemyEnabled
            ? localSynth.secondaryEnemy
            : result.spec.secondaryEnemy,
      };
      commitNewSpec(mergedSpec, true);
      const verifyNote = result.verifiedChecks?.[0] ? ` · ${result.verifiedChecks[0]}` : '';
      setStatusNotice(`Polished with ${result.provider} (${result.model})${verifyNote}`);
      setMobilePane('stage');
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Your local Apply & Preview draft still works offline.`
          : 'AI polish failed. Use Apply & Preview for an instant verified draft.'
      );
    } finally {
      setBusyMode(null);
    }
  };

  // Quick Prompt: explicit Build New Game vs Tweak Current
  const handleQuickPromptAi = async (mode: 'new' | 'tweak') => {
    const clean = prompt.trim();
    if (clean.length < 3) {
      setError('Describe the game or tweak you want first.');
      return;
    }
    setError(null);
    setStatusNotice(null);
    setBusyMode(mode);
    try {
      const result = await generateGameSpecViaApi({
        prompt: clean,
        author: playerName,
        currentSpec: mode === 'tweak' ? spec : null,
      });
      commitNewSpec(result.spec, true);
      const verifyNote = result.verifiedChecks?.[0] ? ` · ${result.verifiedChecks[0]}` : '';
      setStatusNotice(
        `${mode === 'new' ? 'Built new game' : 'Tweaked'} with ${result.provider} (${result.model})${verifyNote}`
      );
      setPrompt('');
      setMobilePane('stage');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setBusyMode(null);
    }
  };

  const handleQuickInstantDraft = () => {
    const clean = prompt.trim();
    if (clean.length < 2) {
      setError('Type a short game idea to synthesize an instant local draft.');
      return;
    }
    setError(null);
    const verified = verifyAndRepairGameSpec(buildTemplateGameSpecFromPrompt(clean, playerName));
    commitNewSpec(verified.spec, true);
    setStatusNotice(
      verified.checks[0]
        ? `Instant local draft · ${verified.checks[0]}`
        : `Instant local draft (${MECHANIC_META[verified.spec.mechanic].label})`
    );
    setMobilePane('stage');
  };

  // Soundtrack Audition / Mute Controls
  const handleToggleAuditionMusic = () => {
    if (auditioningMusic) {
      soundEngine.stopWorldMusic();
      setAuditioningMusic(false);
      return;
    }
    if (muted) {
      soundEngine.setMuted(false);
      setMuted(false);
      runtimeRef.current?.setAudioEnabled(true);
    }
    soundEngine.unlock();
    const previewEnv: GameSpecEnvironment =
      hasPendingDraft && draft.worldId !== 'custom' ? draft.worldId : spec.visuals.environment;
    const previewMech: GameSpecMechanic = hasPendingDraft ? draft.mechanic : spec.mechanic;
    const previewAudioProfile: GameSpecAudioProfile = hasPendingDraft
      ? draft.musicProfile
      : spec.audio?.musicProfile ?? 'auto';
    soundEngine.configureWorldAudio(previewEnv, previewMech, {
      musicProfile: previewAudioProfile,
      tempoScale:
        hasPendingDraft
          ? draft.customTempoScale ??
            (draft.pacing === 'turbo' ? 1.14 : draft.pacing === 'chill' ? 0.91 : 1.0)
          : spec.audio?.tempoScale ?? 1.0,
      sfxIntensity: hasPendingDraft ? draft.sfxIntensity : spec.audio?.sfxIntensity ?? 'arcade',
      synthWave: hasPendingDraft ? draft.customSynthWave : spec.audio?.synthWave,
      reverbMix: hasPendingDraft ? draft.customReverbMix : spec.audio?.reverbMix,
      audioTier: 'procedural',
    });
    soundEngine.startWorldMusic(2);
    setAuditioningMusic(true);
  };

  const handleToggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
    runtimeRef.current?.setAudioEnabled(!next);
    if (next) {
      setAuditioningMusic(false);
    }
  };

  const resolveCurrentWorkingSpec = (): GameSpecV1 => {
    if (!hasPendingDraft) return spec;
    const synthesized = synthesizeStudioDraftSpec(draft, playerName, spec).spec;
    commitNewSpec(synthesized, false);
    setHasPendingDraft(false);
    return synthesized;
  };

  const handleSaveToLibrary = async (templateKind: 'user' | 'community' = 'user') => {
    setError(null);
    setSavingCloud(true);
    try {
      const targetSpec = resolveCurrentWorkingSpec();
      onSaveSpec(targetSpec);
      const saved = await saveCloudGame({
        spec: targetSpec,
        slug: activeSlug ?? undefined,
        author: playerName,
        templateKind,
        promptSummary: draft.twist || targetSpec.tagline,
      });
      setActiveSlug(saved.game.slug);
      void refreshLibrary();
      setStatusNotice(`Saved "${saved.game.title}" to Library · short link ?game=${saved.game.slug}`);
    } catch {
      const targetSpec = resolveCurrentWorkingSpec();
      onSaveSpec(targetSpec);
      setStatusNotice(`Saved "${targetSpec.title}" locally.`);
    } finally {
      setSavingCloud(false);
    }
  };

  const handleExportCurrentGameJson = () => {
    const targetSpec = resolveCurrentWorkingSpec();
    const bundle = createExportedGameBundle(targetSpec, 'user');
    const slug = activeSlug ?? slugifyName(targetSpec.title, 'game');
    triggerJsonDownload(`${slug}.gamespec.json`, bundle);
    setStatusNotice(`Exported "${targetSpec.title}" as ${slug}.gamespec.json (ready for community or system seeding).`);
  };

  const handleExtractModularAsset = async (
    kind: 'world' | 'hero' | 'enemy' | 'audio' | 'rule',
    action: 'save' | 'export'
  ) => {
    setError(null);
    const targetSpec = resolveCurrentWorkingSpec();
    const asset =
      kind === 'world'
        ? extractWorldAssetFromSpec(targetSpec, `${targetSpec.title} World`, playerName)
        : kind === 'hero'
        ? extractActorAssetFromSpec(targetSpec, 'hero', draft.hero || `${targetSpec.title} Hero`, playerName)
        : kind === 'enemy'
        ? extractActorAssetFromSpec(targetSpec, 'enemy', draft.enemies || `${targetSpec.title} Foe`, playerName)
        : kind === 'rule'
        ? extractRuleAssetFromSpec(targetSpec, `${targetSpec.title} Rules`, playerName)
        : extractAudioAssetFromSpec(targetSpec, `${targetSpec.title} Audio`, playerName);

    if (action === 'export') {
      const bundle = createExportedAssetBundle(asset);
      triggerJsonDownload(`${asset.slug}.arcade-asset.json`, bundle);
      setStatusNotice(`Exported modular ${asset.assetType} asset (${asset.slug}.arcade-asset.json).`);
      return;
    }

    try {
      const saved = await saveCloudAsset(asset, playerName);
      void refreshLibrary();
      setStatusNotice(`Saved "${saved.name}" to Modular Assets library.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save asset.');
    }
  };

  const handleApplyModularAsset = (asset: ArcadeAssetRecord) => {
    setError(null);
    const nextSpec = applyAssetToGameSpec(spec, asset);
    commitNewSpec(nextSpec, true);
    setStatusNotice(`Applied ${asset.assetType} asset "${asset.name}" onto stage.`);
    setMobilePane('stage');
    if (asset.assetType === 'audio' && auditioningMusic && !muted) {
      soundEngine.configureWorldAudio(
        nextSpec.visuals.environment,
        nextSpec.mechanic,
        nextSpec.audio
      );
      soundEngine.startWorldMusic(2);
    }
  };

  const handleRemixGameRecord = async (game: ArcadeGameRecord) => {
    setError(null);
    try {
      const forked = await remixCloudGame(game.slug, playerName);
      commitNewSpec(forked.spec, true);
      setActiveSlug(forked.slug);
      onSaveSpec(forked.spec);
      void refreshLibrary();
      setStatusNotice(`Remixed "${game.title}" into "${forked.title}".`);
      setMobilePane('stage');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remix game.');
    }
  };

  const handleRemixAssetRecord = async (asset: ArcadeAssetRecord) => {
    setError(null);
    try {
      const forked = await remixCloudAsset(asset.slug, playerName);
      const nextSpec = applyAssetToGameSpec(spec, forked);
      commitNewSpec(nextSpec, true);
      void refreshLibrary();
      setStatusNotice(`Remixed & applied "${forked.name}".`);
      setMobilePane('stage');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remix asset.');
    }
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const rawText = await file.text();
      const parsed = parseImportedJsonFile(rawText, playerName);
      if (parsed.kind === 'game') {
        commitNewSpec(parsed.spec, true);
        setActiveSlug(null);
        onSaveSpec(parsed.spec);
        void saveCloudGame({
          spec: parsed.spec,
          author: playerName,
          templateKind: 'user',
          promptSummary: 'Imported JSON game',
        })
          .then((res) => {
            setActiveSlug(res.game.slug);
            void refreshLibrary();
          })
          .catch(() => {});
        setStatusNotice(`Imported game "${parsed.spec.title}" onto stage & saved to Library.`);
        setMobilePane('stage');
      } else {
        const nextSpec = applyAssetToGameSpec(spec, parsed.asset);
        commitNewSpec(nextSpec, true);
        void saveCloudAsset(
          { ...parsed.asset, templateKind: 'user' },
          playerName
        )
          .then(() => refreshLibrary())
          .catch(() => {});
        setStatusNotice(`Imported & applied ${parsed.asset.assetType} asset "${parsed.asset.name}".`);
        setMobilePane('stage');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleCopyShare = async (target: GameSpecV1, slug?: string | null) => {
    try {
      const url = slug
        ? buildShortGameShareUrl(slug)
        : `${window.location.origin}${window.location.pathname}?game_spec=${encodeGameSpecForUrl(target)}`;
      await navigator.clipboard.writeText(url);
      setCopiedId(slug || target.id);
      setStatusNotice(slug ? `Copied short share link (?game=${slug}).` : 'Copied shareable game link.');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const filteredCloudGames = useMemo(() => {
    if (gameKindFilter === 'all') return cloudGames;
    return cloudGames.filter((g) => g.templateKind === gameKindFilter);
  }, [cloudGames, gameKindFilter]);

  const filteredCloudAssets = useMemo(() => {
    if (assetTypeFilter === 'all') return cloudAssets;
    return cloudAssets.filter((a) => a.assetType === assetTypeFilter);
  }, [cloudAssets, assetTypeFilter]);

  const resolvedActiveAudio = useMemo(
    () =>
      resolveAudioProfile(
        spec.visuals.environment,
        spec.mechanic,
        spec.audio?.musicProfile ?? 'auto'
      ),
    [spec]
  );

  const activeWorldLabel = useMemo(() => {
    const found = WIZARD_WORLD_PRESETS.find((w) => w.id === spec.visuals.environment);
    return found?.label ?? spec.visuals.environment;
  }, [spec.visuals.environment]);

  const showProgressBar =
    spec.scoring.winScore > 0 ||
    spec.mechanic === 'road_racer' ||
    spec.mechanic === 'tile_maze' ||
    spec.mechanic === 'platformer';

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/90 backdrop-blur-sm sm:p-3 lg:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Always-mounted hidden JSON import input (accepts .gamespec.json & .arcade-asset.json from any tab) */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        onChange={(e) => void handleImportFileChange(e)}
        className="hidden"
      />
      <div className="w-full h-[100dvh] sm:h-[94dvh] max-w-[1440px] bg-[#090D16] sm:border sm:border-slate-800 sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Clean 3-Zone Top Studio Header (No Pills, Single-Line Controls) */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 h-14 border-b border-slate-800 bg-[#0B101C]">
          {/* Zone 1: Wordmark */}
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
              Game Studio
            </span>
            <span className="hidden xl:inline text-xs text-slate-500 truncate">
              {aiConfig
                ? `${aiConfig.provider} · ${aiConfig.model}`
                : 'Procedural & AI Engine'}
            </span>
          </div>

          {/* Zone 2: Clean Segmented Mode Controls */}
          <nav
            aria-label="Studio mode"
            className="hidden sm:flex items-center gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800 shrink-0"
          >
            <button
              type="button"
              onClick={() => setLeftTab('wizard')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                leftTab === 'wizard'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Guided Studio
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('prompt')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                leftTab === 'prompt'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Quick Prompt
            </button>
            <button
              type="button"
              onClick={() => setLeftTab('workshop')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                leftTab === 'workshop'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-cyan-400" />
              <span>Workshop</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLeftTab('library');
                void refreshLibrary();
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                leftTab === 'library'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Library className="w-3.5 h-3.5" />
              <span>Library ({Math.max(cloudGames.length, mySpecs.length)})</span>
            </button>
          </nav>

          {/* Zone 3: Admin & Close */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenAdminAi}
              className="px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 bg-[#111827] text-xs font-medium text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden md:inline">Admin AI</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Game Studio"
              className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Mobile Pane Switcher (Director vs Live Stage) */}
        <div className="lg:hidden shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-800 bg-[#0D1320]">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#111827] border border-slate-800 flex-1">
            <button
              type="button"
              onClick={() => setMobilePane('director')}
              className={`flex-1 min-h-[38px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobilePane === 'director'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Director
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('stage')}
              className={`flex-1 min-h-[38px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mobilePane === 'stage'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Live Stage
            </button>
          </div>

          <div className="sm:hidden flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setLeftTab(
                  leftTab === 'wizard'
                    ? 'prompt'
                    : leftTab === 'prompt'
                    ? 'workshop'
                    : leftTab === 'workshop'
                    ? 'library'
                    : 'wizard'
                );
                setMobilePane('director');
              }}
              className="min-h-[38px] px-2.5 rounded-lg border border-slate-800 bg-[#111827] text-xs font-medium text-slate-300 whitespace-nowrap cursor-pointer"
            >
              {leftTab === 'wizard'
                ? 'Prompt'
                : leftTab === 'prompt'
                ? 'Workshop'
                : leftTab === 'workshop'
                ? `Library (${mySpecs.length})`
                : 'Guided'}
            </button>
          </div>
        </div>

        {/* Main Split-Pane Studio Body */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* LEFT PANE: DIRECTOR CONTROLS (~42% on Desktop) */}
          <aside
            className={`${
              mobilePane === 'director' ? 'flex' : 'hidden lg:flex'
            } flex-col w-full lg:w-[440px] xl:w-[490px] shrink-0 min-h-0 bg-[#0C121E] lg:border-r border-slate-800`}
          >
            {/* Scrollable Director Content */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-5">
              {/* Inline Error / Status Feedback */}
              {error && (
                <div className="px-3.5 py-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-xs text-rose-200 leading-relaxed">
                  {error}
                </div>
              )}
              {statusNotice && !error && (
                <div className="px-3.5 py-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-xs text-emerald-200 leading-relaxed">
                  {statusNotice}
                </div>
              )}

              {/* === TAB 1: GUIDED 4-STEP STUDIO === */}
              {leftTab === 'wizard' && (
                <div className="space-y-5">
                  {/* Step Selector Rail */}
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
                    {(
                      [
                        [1, '1. World'],
                        [2, '2. Style'],
                        [3, '3. Cast'],
                        [4, '4. Rules'],
                      ] as const
                    ).map(([num, label]) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setWizardStep(num)}
                        className={`py-2 px-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          wizardStep === num
                            ? 'bg-cyan-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* STEP 1: WORLD */}
                  {wizardStep === 1 && (
                    <section className="space-y-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-white">
                          Choose your game world
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Later steps adapt cast, goals, and music to match this world. Click Apply & Preview whenever you want to test it on stage.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {WIZARD_WORLD_PRESETS.map((w) => {
                          const active = draft.worldId === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => selectBuiltInWorld(w.id)}
                              className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-cyan-400 bg-cyan-500/10'
                                  : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-white truncate">
                                  {w.label}
                                </span>
                                <span
                                  className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/15"
                                  style={{
                                    background: `linear-gradient(135deg, ${w.swatchTop}, ${w.swatchBottom})`,
                                  }}
                                />
                              </div>
                              <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                                {w.vibe}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-3 border-t border-slate-800/80 space-y-2">
                        <label
                          htmlFor="studio-custom-world"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Or invent a custom world
                        </label>
                        <input
                          id="studio-custom-world"
                          type="text"
                          value={draft.customWorld}
                          onChange={(e) => {
                            const val = e.target.value;
                            updateDraft({
                              customWorld: val,
                              worldId: val.trim() ? 'custom' : draft.worldId === 'custom' ? 'ocean' : draft.worldId,
                            });
                          }}
                          placeholder="e.g., Candy Kingdom, Clockwork Skyship, Haunted Library..."
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
                        />
                      </div>

                      {/* Remixable World Backdrop Palette & Modular Asset Export */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5">
                            <Palette className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Customize Backdrop Palette</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleExtractModularAsset('world', 'save')}
                              className="px-2 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
                            >
                              Save World
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleExtractModularAsset('world', 'export')}
                              title="Export world backdrop as .arcade-asset.json"
                              className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] font-medium text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>JSON</span>
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
                            <span>Sky</span>
                            <input
                              type="color"
                              value={draft.customBgTop ?? spec.theme.bgTop}
                              onChange={(e) => updateDraft({ customBgTop: e.target.value })}
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
                            <span>Base</span>
                            <input
                              type="color"
                              value={draft.customBgBottom ?? spec.theme.bgBottom}
                              onChange={(e) => updateDraft({ customBgBottom: e.target.value })}
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                          </label>
                          <label className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
                            <span>Accent</span>
                            <input
                              type="color"
                              value={draft.customAccent ?? spec.theme.accent}
                              onChange={(e) => updateDraft({ customAccent: e.target.value })}
                              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                            />
                          </label>
                        </div>
                      </div>

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (draft.worldId === 'custom' && draft.customWorld.trim().length < 2) {
                              setError('Enter a custom world name or select a built-in world.');
                              return;
                            }
                            const det = getDeterministicSuggestions({
                              worldId: draft.worldId,
                              customWorld: draft.customWorld,
                              mechanic: draft.mechanic,
                            });
                            setSuggestions(det);
                            setWizardStep(2);
                          }}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>Next: Style & Controls</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </section>
                  )}

                  {/* STEP 2: STYLE & CONTROLS */}
                  {wizardStep === 2 && (
                    <section className="space-y-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-white">
                          Gameplay style & controls
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                          Pick how the player moves, interacts, and wins.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        {ALL_MECHANICS.map((m) => {
                          const active = draft.mechanic === m;
                          const isRec = suggestions.recommendedMechanics.includes(m);
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => selectMechanic(m)}
                              className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-cyan-400 bg-cyan-500/10'
                                  : 'border-slate-800 bg-[#111827] hover:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-xs font-semibold text-white truncate">
                                  {MECHANIC_META[m].label}
                                </span>
                                {isRec && (
                                  <span className="text-[10px] font-medium text-cyan-400 shrink-0">
                                    Fit
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                                {MECHANIC_META[m].defaultGesture}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {/* Mechanic-Specific Controls */}
                      {draft.mechanic === 'tile_maze' && (
                        <div className="pt-3 border-t border-slate-800/80 space-y-3">
                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-medium">Maze Grid Size</span>
                              <span className="font-mono tabular-nums text-cyan-300">
                                {draft.mazeSize}×{draft.mazeSize}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={7}
                              max={13}
                              step={2}
                              value={draft.mazeSize}
                              onChange={(e) => updateDraft({ mazeSize: Number(e.target.value) })}
                              className="w-full accent-cyan-400"
                            />
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => updateDraft({ mazeKeys: !draft.mazeKeys })}
                              className={`py-2 px-3 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                                draft.mazeKeys
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                  : 'border-slate-800 bg-[#111827] text-slate-400'
                              }`}
                            >
                              Key & Lock: {draft.mazeKeys ? 'On' : 'Off'}
                            </button>
                            <button
                              type="button"
                              onClick={() => updateDraft({ patrolEnemies: !draft.patrolEnemies })}
                              className={`py-2 px-3 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                                draft.patrolEnemies
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                  : 'border-slate-800 bg-[#111827] text-slate-400'
                              }`}
                            >
                              Patrol Foes: {draft.patrolEnemies ? 'On' : 'Off'}
                            </button>
                          </div>
                        </div>
                      )}

                      {draft.mechanic === 'road_racer' && (
                        <div className="pt-3 border-t border-slate-800/80 space-y-3">
                          <label className="block space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-300 font-medium">Race Distance</span>
                              <span className="font-mono tabular-nums text-cyan-300">
                                {draft.raceDistance} m
                              </span>
                            </div>
                            <input
                              type="range"
                              min={1000}
                              max={3200}
                              step={200}
                              value={draft.raceDistance}
                              onChange={(e) => updateDraft({ raceDistance: Number(e.target.value) })}
                              className="w-full accent-cyan-400"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => updateDraft({ nitroBoost: !draft.nitroBoost })}
                            className={`w-full py-2 px-3 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                              draft.nitroBoost
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-800 bg-[#111827] text-slate-400'
                            }`}
                          >
                            Nitro Boost: {draft.nitroBoost ? 'Enabled' : 'Disabled'}
                          </button>
                        </div>
                      )}

                      {draft.mechanic === 'platformer' && (
                        <div className="pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => updateDraft({ doubleJump: !draft.doubleJump })}
                            className={`py-2 px-3 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                              draft.doubleJump
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-800 bg-[#111827] text-slate-400'
                            }`}
                          >
                            Double Jump: {draft.doubleJump ? 'On' : 'Off'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateDraft({ patrolEnemies: !draft.patrolEnemies })}
                            className={`py-2 px-3 rounded-lg border text-xs font-medium text-left transition-colors cursor-pointer ${
                              draft.patrolEnemies
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-800 bg-[#111827] text-slate-400'
                            }`}
                          >
                            Patrol Foes: {draft.patrolEnemies ? 'On' : 'Off'}
                          </button>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setWizardStep(1)}
                          className="px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>World</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setWizardStep(3)}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Next: Cast & Goal</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </section>
                  )}

                  {/* STEP 3: CAST & GOAL */}
                  {wizardStep === 3 && (
                    <section className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-display text-sm font-semibold text-white">
                            Hero, enemies & win goal
                          </h3>
                          <p className="text-xs text-slate-400 mt-0.5">
                            Tailored to {draft.worldId === 'custom' ? draft.customWorld || 'your world' : WIZARD_WORLD_PRESETS.find((w) => w.id === draft.worldId)?.label}.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={suggestBusy}
                          onClick={() => void handleFetchAiIdeas()}
                          className="px-3 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 text-xs font-semibold text-cyan-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${suggestBusy ? 'animate-spin' : ''}`} />
                          <span>{suggestBusy ? 'Thinking…' : 'AI Ideas'}</span>
                        </button>
                      </div>

                      {/* Hero */}
                      <div className="space-y-2.5">
                        <label className="block text-xs font-medium text-slate-300">
                          Hero (Animated Sprites or Quick Name)
                        </label>
                        <AnimatedSpriteCastPicker
                          role="hero"
                          selectedLabel={draft.hero}
                          selectedAtlasUrl={draft.customPlayerSpriteSheet?.atlasUrl}
                          onSelectSprite={(entry, sheetConfig) =>
                            updateDraft({
                              hero: entry.name,
                              customPlayerColor: undefined,
                              customPlayerRig: undefined,
                              customPlayerSpriteSheet: sheetConfig,
                            })
                          }
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          {suggestions.heroes.map((h) => (
                            <button
                              key={h}
                              type="button"
                              onClick={() =>
                                updateDraft({
                                  hero: h,
                                  customPlayerColor: undefined,
                                  customPlayerRig: undefined,
                                  customPlayerSpriteSheet: undefined,
                                })
                              }
                              className={`px-2.5 py-2 rounded-lg border text-xs text-left truncate transition-colors cursor-pointer ${
                                draft.hero === h
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white font-semibold'
                                  : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              {h}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={draft.hero}
                          onChange={(e) =>
                            updateDraft({
                              hero: e.target.value,
                              customPlayerColor: undefined,
                              customPlayerRig: undefined,
                              customPlayerSpriteSheet: undefined,
                            })
                          }
                          placeholder="Custom hero..."
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      {/* Enemies */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <label className="block text-xs font-medium text-slate-300">
                          Enemies / Obstacles (Animated Sprites or Quick Name)
                        </label>
                        <AnimatedSpriteCastPicker
                          role="enemy"
                          selectedLabel={draft.enemies}
                          selectedAtlasUrl={draft.customHazardSpriteSheet?.atlasUrl}
                          onSelectSprite={(entry, sheetConfig) =>
                            updateDraft({
                              enemies: entry.name,
                              customHazardColor: undefined,
                              customHazardRig: undefined,
                              customHazardSpriteSheet: sheetConfig,
                            })
                          }
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          {suggestions.enemies.map((en) => (
                            <button
                              key={en}
                              type="button"
                              onClick={() =>
                                updateDraft({
                                  enemies: en,
                                  customHazardColor: undefined,
                                  customHazardRig: undefined,
                                  customHazardSpriteSheet: undefined,
                                })
                              }
                              className={`px-2.5 py-2 rounded-lg border text-xs text-left truncate transition-colors cursor-pointer ${
                                draft.enemies === en
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white font-semibold'
                                  : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              {en}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={draft.enemies}
                          onChange={(e) =>
                            updateDraft({
                              enemies: e.target.value,
                              customHazardColor: undefined,
                              customHazardRig: undefined,
                              customHazardSpriteSheet: undefined,
                            })
                          }
                          placeholder="Custom enemy..."
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      {/* Optional 2nd Enemy Archetype (Multi-Archetype AI) */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-xs font-medium text-slate-300">
                              2nd Enemy Archetype
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              Mix in a rival with its own AI behavior
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const nextEnabled = !draft.secondaryEnemyEnabled;
                              const fallbackName =
                                suggestions.enemies.find((en) => en !== draft.enemies) ??
                                suggestions.enemies[0] ??
                                'Rival Drone';
                              updateDraft({
                                secondaryEnemyEnabled: nextEnabled,
                                secondaryEnemyName:
                                  nextEnabled && (!draft.secondaryEnemyName || draft.secondaryEnemyName === 'Rival')
                                    ? fallbackName
                                    : draft.secondaryEnemyName,
                              });
                            }}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                              draft.secondaryEnemyEnabled
                                ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                                : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {draft.secondaryEnemyEnabled ? 'Enabled' : 'Add 2nd Foe'}
                          </button>
                        </div>

                        {draft.secondaryEnemyEnabled && (
                          <div className="space-y-2.5 p-2.5 rounded-lg border border-slate-800 bg-[#111827]/70">
                            <div className="grid grid-cols-2 gap-1.5">
                              {suggestions.enemies.slice(0, 4).map((en) => (
                                <button
                                  key={en}
                                  type="button"
                                  onClick={() => updateDraft({ secondaryEnemyName: en })}
                                  className={`px-2 py-1.5 rounded-md border text-[11px] text-left truncate transition-colors cursor-pointer ${
                                    draft.secondaryEnemyName === en
                                      ? 'border-amber-400 bg-amber-500/10 text-white font-semibold'
                                      : 'border-slate-800 bg-[#0C121E] text-slate-300 hover:border-slate-700'
                                  }`}
                                >
                                  {en}
                                </button>
                              ))}
                            </div>
                            <input
                              type="text"
                              value={draft.secondaryEnemyName}
                              onChange={(e) =>
                                updateDraft({ secondaryEnemyName: e.target.value.slice(0, 28) })
                              }
                              placeholder="2nd enemy name (e.g., Sniper Drone, Jellyfish, Orca)..."
                              className="w-full rounded-md bg-[#0C121E] border border-slate-800 focus:border-amber-400 px-2.5 py-1.5 text-xs text-white focus:outline-none"
                            />
                            <div className="space-y-1">
                              <span className="block text-[11px] font-medium text-slate-400">
                                AI Behavior · {ENEMY_BEHAVIOR_META[draft.secondaryEnemyBehavior].desc}
                              </span>
                              <div className="grid grid-cols-5 gap-1">
                                {ALL_ENEMY_BEHAVIORS.map((beh) => (
                                  <button
                                    key={beh}
                                    type="button"
                                    onClick={() => updateDraft({ secondaryEnemyBehavior: beh })}
                                    className={`py-1.5 px-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                                      draft.secondaryEnemyBehavior === beh
                                        ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                        : 'border-slate-800 bg-[#0C121E] text-slate-400 hover:text-slate-200'
                                    }`}
                                  >
                                    {ENEMY_BEHAVIOR_META[beh].label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Goal */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2">
                        <label className="block text-xs font-medium text-slate-300">
                          Goal / Objective
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {suggestions.goals.map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => updateDraft({ goal: g })}
                              className={`px-2.5 py-2 rounded-lg border text-xs text-left truncate transition-colors cursor-pointer ${
                                draft.goal === g
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white font-semibold'
                                  : 'border-slate-800 bg-[#111827] text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={draft.goal}
                          onChange={(e) => updateDraft({ goal: e.target.value })}
                          placeholder="Custom win goal..."
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      {/* Actor Tint Customization & Modular Actor Asset Export */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5">
                            <Layers className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Customize & Save Actor Assets</span>
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2 rounded-lg border border-slate-800 bg-[#111827] space-y-1.5">
                            <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                              <span>Hero Color</span>
                              <input
                                type="color"
                                value={draft.customPlayerColor ?? spec.theme.playerColor}
                                onChange={(e) => updateDraft({ customPlayerColor: e.target.value })}
                                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                              />
                            </label>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('hero', 'save')}
                                className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                              >
                                Save Hero
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('hero', 'export')}
                                aria-label="Export hero asset JSON"
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          <div className="p-2 rounded-lg border border-slate-800 bg-[#111827] space-y-1.5">
                            <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                              <span>Enemy Color</span>
                              <input
                                type="color"
                                value={draft.customHazardColor ?? spec.theme.hazardColor}
                                onChange={(e) => updateDraft({ customHazardColor: e.target.value })}
                                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
                              />
                            </label>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('enemy', 'save')}
                                className="flex-1 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
                              >
                                Save Foe
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('enemy', 'export')}
                                aria-label="Export enemy asset JSON"
                                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setWizardStep(2)}
                          className="px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Style</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setWizardStep(4)}
                          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Next: Rules & Audio</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </section>
                  )}

                  {/* STEP 4: RULES, POWER-UPS, AUDIO & PACING */}
                  {wizardStep === 4 && (
                    <section className="space-y-4">
                      <div>
                        <h3 className="font-display text-sm font-semibold text-white">
                          Rules, power-ups & soundtrack
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Add safe When → Do gameplay rules, spawnable power-up orbs, soundtrack mood, and pacing.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label htmlFor="studio-title" className="block text-xs font-medium text-slate-300">
                          Game Title
                        </label>
                        <input
                          id="studio-title"
                          type="text"
                          value={draft.title}
                          onChange={(e) =>
                            updateDraft({
                              title: e.target.value.slice(0, 32),
                              titleEdited: e.target.value.trim().length > 0,
                            })
                          }
                          placeholder="Auto-named on Apply & Preview"
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      {/* Procedural World Audio Selector */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="studio-music-profile"
                            className="text-xs font-medium text-slate-300"
                          >
                            Procedural Soundtrack
                          </label>
                          <button
                            type="button"
                            onClick={handleToggleAuditionMusic}
                            className="px-2.5 py-1 rounded-md border border-slate-700 hover:border-cyan-400 bg-[#111827] text-[11px] font-medium text-cyan-300 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            {auditioningMusic ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                <span>Stop Music</span>
                              </>
                            ) : (
                              <>
                                <Music className="w-3 h-3" />
                                <span>Audition</span>
                              </>
                            )}
                          </button>
                        </div>

                        <select
                          id="studio-music-profile"
                          value={draft.musicProfile}
                          onChange={(e) =>
                            updateDraft({
                              musicProfile: e.target.value as GameSpecAudioProfile,
                            })
                          }
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        >
                          {ALL_AUDIO_PROFILES.map((prof) => (
                            <option key={prof} value={prof}>
                              {AUDIO_PROFILE_META[prof].label} — {AUDIO_PROFILE_META[prof].bpmLabel} ({AUDIO_PROFILE_META[prof].mood})
                            </option>
                          ))}
                        </select>

                        <div className="space-y-1.5">
                          <span className="block text-xs font-medium text-slate-300">
                            SFX Weight
                          </span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['subtle', 'arcade', 'punchy'] as GameSpecSfxIntensity[]).map(
                              (lvl) => (
                                <button
                                  key={lvl}
                                  type="button"
                                  onClick={() => updateDraft({ sfxIntensity: lvl })}
                                  className={`py-2 rounded-lg border text-xs font-medium capitalize transition-colors cursor-pointer ${
                                    draft.sfxIntensity === lvl
                                      ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                      : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {lvl}
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleExtractModularAsset('audio', 'save')}
                            className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                          >
                            Save Audio Patch
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleExtractModularAsset('audio', 'export')}
                            className="px-2.5 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] font-medium text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Export JSON</span>
                          </button>
                        </div>
                      </div>

                      {/* Power-Ups & Declarative When -> Do Rules Engine */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-300 inline-flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-amber-400" />
                            <span>Spawnable Power-Ups</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateDraft({ powerupsEnabled: !draft.powerupsEnabled })
                            }
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                              draft.powerupsEnabled
                                ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                                : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {draft.powerupsEnabled ? 'On' : 'Off'}
                          </button>
                        </div>

                        {draft.powerupsEnabled && (
                          <div className="grid grid-cols-5 gap-1">
                            {ALL_POWERUP_KINDS.map((kind) => {
                              const active = draft.powerupTypes.includes(kind);
                              const meta = POWERUP_META[kind];
                              return (
                                <button
                                  key={kind}
                                  type="button"
                                  title={meta.desc}
                                  onClick={() => {
                                    const next = active
                                      ? draft.powerupTypes.filter((k) => k !== kind)
                                      : [...draft.powerupTypes, kind];
                                    updateDraft({
                                      powerupTypes: next.length > 0 ? next : [kind],
                                    });
                                  }}
                                  className={`py-1.5 px-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer flex flex-col items-center gap-0.5 ${
                                    active
                                      ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                      : 'border-slate-800 bg-[#111827] text-slate-500 hover:text-slate-300'
                                  }`}
                                >
                                  <span
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: meta.color }}
                                  />
                                  <span className="truncate max-w-full">{meta.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="space-y-2 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-300">
                              Active Rules ({draft.rules.length}/4)
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('rule', 'save')}
                                className="px-2 py-1 rounded-md border border-slate-800 hover:border-amber-400/60 bg-[#111827] text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                              >
                                Save Rule Pack
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleExtractModularAsset('rule', 'export')}
                                title="Export rules & power-ups as .arcade-asset.json"
                                className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] font-medium text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>JSON</span>
                              </button>
                            </div>
                          </div>

                          {draft.rules.length > 0 && (
                            <div className="space-y-1.5">
                              {draft.rules.map((rule) => {
                                const trigMeta = RULE_TRIGGER_META[rule.when];
                                const effMeta = RULE_EFFECT_META[rule.effect];
                                return (
                                  <div
                                    key={rule.id}
                                    className="px-2.5 py-2 rounded-lg border border-slate-800 bg-[#111827] flex items-center justify-between gap-2 text-xs"
                                  >
                                    <div className="min-w-0 flex items-center gap-2">
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: effMeta.color }}
                                      />
                                      <span className="text-slate-300 truncate">
                                        {trigMeta.label}{' '}
                                        <span className="font-mono tabular-nums text-white">
                                          {rule.threshold}
                                        </span>{' '}
                                        →{' '}
                                        <span
                                          className="font-semibold"
                                          style={{ color: effMeta.color }}
                                        >
                                          {effMeta.label}
                                        </span>
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateDraft({
                                          rules: draft.rules.filter((r) => r.id !== rule.id),
                                        })
                                      }
                                      aria-label={`Remove ${rule.label}`}
                                      className="text-slate-500 hover:text-rose-400 p-1 cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {draft.rules.length < 4 && (
                            <div className="p-2.5 rounded-lg border border-slate-800 bg-[#0D1424] space-y-2">
                              <div className="grid grid-cols-[1fr_58px] gap-1.5">
                                <select
                                  aria-label="Rule trigger"
                                  value={newRuleWhen}
                                  onChange={(e) => {
                                    const nextWhen = e.target.value as GameSpecRuleTrigger;
                                    setNewRuleWhen(nextWhen);
                                    setNewRuleThreshold(RULE_TRIGGER_META[nextWhen].defaultThreshold);
                                  }}
                                  className="rounded-md bg-[#111827] border border-slate-800 px-2 py-1.5 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                                >
                                  {ALL_RULE_TRIGGERS.map((tr) => (
                                    <option key={tr} value={tr}>
                                      When: {RULE_TRIGGER_META[tr].label}
                                    </option>
                                  ))}
                                </select>
                                <input
                                  type="number"
                                  aria-label="Rule threshold"
                                  min={RULE_TRIGGER_META[newRuleWhen].min}
                                  max={RULE_TRIGGER_META[newRuleWhen].max}
                                  value={newRuleThreshold}
                                  onChange={(e) =>
                                    setNewRuleThreshold(
                                      Math.max(
                                        RULE_TRIGGER_META[newRuleWhen].min,
                                        Math.min(
                                          RULE_TRIGGER_META[newRuleWhen].max,
                                          Number(e.target.value) ||
                                            RULE_TRIGGER_META[newRuleWhen].defaultThreshold
                                        )
                                      )
                                    )
                                  }
                                  className="rounded-md bg-[#111827] border border-slate-800 px-2 py-1.5 text-[11px] font-mono tabular-nums text-white text-center focus:border-cyan-400 focus:outline-none"
                                />
                              </div>
                              <div className="flex items-center gap-1.5">
                                <select
                                  aria-label="Rule effect"
                                  value={newRuleEffect}
                                  onChange={(e) =>
                                    setNewRuleEffect(e.target.value as GameSpecRuleEffect)
                                  }
                                  className="flex-1 rounded-md bg-[#111827] border border-slate-800 px-2 py-1.5 text-[11px] text-white focus:border-cyan-400 focus:outline-none"
                                >
                                  {ALL_RULE_EFFECTS.map((ef) => (
                                    <option key={ef} value={ef}>
                                      Do: {RULE_EFFECT_META[ef].label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const effMeta = RULE_EFFECT_META[newRuleEffect];
                                    const nextRule: GameSpecRule = {
                                      id: `rule_${Date.now().toString(36)}_${draft.rules.length}`,
                                      when: newRuleWhen,
                                      threshold: newRuleThreshold,
                                      effect: newRuleEffect,
                                      durationSec: newRuleEffect === 'score_burst' ? 2 : 5,
                                      cooldownSec: newRuleWhen === 'every_n_sec' ? 3 : 5,
                                      label: effMeta.label,
                                    };
                                    updateDraft({ rules: [...draft.rules, nextRule] });
                                  }}
                                  className="px-2.5 py-1.5 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <Plus className="w-3 h-3" />
                                  <span>Add Rule</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Pacing & Lives */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-3">
                        <div className="space-y-1.5">
                          <span className="block text-xs font-medium text-slate-300">Pacing</span>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['chill', 'arcade', 'turbo'] as const).map((p) => (
                              <button
                                key={p}
                                type="button"
                                onClick={() => updateDraft({ pacing: p })}
                                className={`py-2 rounded-lg border text-xs font-medium capitalize transition-colors cursor-pointer ${
                                  draft.pacing === p
                                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                    : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {p}
                              </button>
                            ))}
                          </div>
                        </div>

                        <label className="block space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-300 font-medium">Starting Lives</span>
                            <span className="font-mono tabular-nums text-cyan-300">
                              {draft.lives}
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={5}
                            step={1}
                            value={draft.lives}
                            onChange={(e) => updateDraft({ lives: Number(e.target.value) })}
                            className="w-full accent-cyan-400"
                          />
                        </label>
                      </div>

                      {/* Gameplay Twist */}
                      <div className="pt-3 border-t border-slate-800/80 space-y-2">
                        <label className="block text-xs font-medium text-slate-300">
                          Twist / Tagline
                        </label>
                        <div className="space-y-1.5">
                          {suggestions.twists.slice(0, 3).map((tw) => (
                            <button
                              key={tw}
                              type="button"
                              onClick={() => updateDraft({ twist: tw })}
                              className={`w-full px-3 py-2 rounded-lg border text-xs text-left transition-colors cursor-pointer ${
                                draft.twist === tw
                                  ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                  : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {tw}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={draft.twist}
                          onChange={(e) => updateDraft({ twist: e.target.value })}
                          placeholder="Custom twist or tagline..."
                          className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setWizardStep(3)}
                          className="px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                          <span>Cast</span>
                        </button>
                      </div>
                    </section>
                  )}
                </div>
              )}

              {/* === TAB 2: QUICK PROMPT & TWEAK === */}
              {leftTab === 'prompt' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      Prompt a new game or tweak "{spec.title}"
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Use Build New Game for a fresh world, or Tweak Current to adjust the active game on stage.
                    </p>
                  </div>

                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={4}
                    placeholder="e.g., A small maze where a yellow duck navigates to its nest with a golden key, or make enemies faster and switch music to 8-bit arcade..."
                    className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3.5 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none resize-none"
                  />

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-medium text-slate-400">
                      Quick Starter Ideas
                    </span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {STARTER_PROMPTS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setPrompt(sp)}
                          className="px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 bg-[#111827] text-left text-xs text-slate-300 hover:text-white truncate cursor-pointer"
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyMode !== null}
                      onClick={() => void handleQuickPromptAi('new')}
                      className="min-h-[42px] px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{busyMode === 'new' ? 'Building…' : 'Build New Game'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyMode !== null}
                      onClick={() => void handleQuickPromptAi('tweak')}
                      className="min-h-[42px] px-3 py-2 rounded-lg border border-slate-700 hover:border-cyan-400 bg-[#111827] disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{busyMode === 'tweak' ? 'Tweaking…' : 'Tweak Current'}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={busyMode !== null}
                    onClick={handleQuickInstantDraft}
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-slate-800 hover:border-slate-700 bg-transparent text-xs font-medium text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Instant Local Draft (No AI Call)</span>
                  </button>

                  {/* Quick Audio Override for Active Game */}
                  <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">
                        Active Game Soundtrack
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {AUDIO_PROFILE_META[resolvedActiveAudio].bpmLabel}
                      </span>
                    </div>
                    <select
                      value={draft.musicProfile}
                      onChange={(e) =>
                        updateDraft({ musicProfile: e.target.value as GameSpecAudioProfile })
                      }
                      className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
                    >
                      {ALL_AUDIO_PROFILES.map((prof) => (
                        <option key={prof} value={prof}>
                          {AUDIO_PROFILE_META[prof].label} — {AUDIO_PROFILE_META[prof].mood}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* === TAB 3: VISUAL ASSET WORKSHOP (Vector Rigs, Biome Layers, Synth Patches) === */}
              {leftTab === 'workshop' && (
                <AssetWorkshopPanel
                  draft={draft}
                  activeSpec={spec}
                  auditioningMusic={auditioningMusic}
                  onUpdateDraft={updateDraft}
                  onToggleAuditionMusic={handleToggleAuditionMusic}
                  onExtractModularAsset={(kind, action) => {
                    void handleExtractModularAsset(kind, action);
                  }}
                />
              )}

              {/* === TAB 4: CLOUD/LOCAL GAMES & MODULAR ASSET LIBRARY === */}
              {leftTab === 'library' && (
                <div className="space-y-4">
                  {/* Sub-Tab & Import JSON Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#111827] border border-slate-800">
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('games')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          librarySubTab === 'games'
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Games ({cloudGames.length || mySpecs.length + GAME_SPEC_PRESETS.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('assets')}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          librarySubTab === 'assets'
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Assets ({cloudAssets.length})
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="px-2.5 py-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import JSON</span>
                    </button>
                  </div>

                  {/* SUB-TAB A: GAMES (System / Community / My Games) */}
                  {librarySubTab === 'games' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-4 gap-1">
                        {(
                          [
                            ['all', 'All'],
                            ['system', 'System'],
                            ['community', 'Community'],
                            ['user', 'Mine'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setGameKindFilter(val)}
                            className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                              gameKindFilter === val
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      {libraryLoading && cloudGames.length === 0 ? (
                        <div className="p-4 rounded-lg border border-slate-800 bg-[#111827] text-xs text-slate-400 text-center">
                          Loading library…
                        </div>
                      ) : filteredCloudGames.length === 0 ? (
                        <div className="p-4 rounded-lg border border-slate-800 bg-[#111827] text-center space-y-2">
                          <p className="text-xs text-slate-400">
                            No games in this view yet. Save your active game or import a .gamespec.json file.
                          </p>
                          <button
                            type="button"
                            onClick={() => setLeftTab('wizard')}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                          >
                            Back to Guided Studio
                          </button>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#111827] overflow-hidden">
                          {filteredCloudGames.map((item) => (
                            <div
                              key={item.slug}
                              className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/40 transition-colors"
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  commitNewSpec(item.spec, true);
                                  setActiveSlug(item.templateKind === 'system' ? null : item.slug);
                                  setStatusNotice(`Loaded "${item.title}" onto stage.`);
                                  setMobilePane('stage');
                                }}
                                className="min-w-0 text-left flex-1 cursor-pointer"
                              >
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-semibold text-white truncate">
                                    {item.title}
                                  </span>
                                  <span className="text-[10px] font-medium uppercase tracking-wide text-cyan-400/90 shrink-0">
                                    {item.templateKind === 'user' ? 'Saved' : item.templateKind}
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {MECHANIC_META[item.mechanic].label} · {item.environment} · {item.author}
                                </div>
                              </button>
                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => onPlayFullscreen(item.spec)}
                                  title="Play fullscreen"
                                  aria-label={`Play ${item.title}`}
                                  className="w-7 h-7 rounded-md hover:bg-slate-700 text-cyan-400 flex items-center justify-center cursor-pointer"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleRemixGameRecord(item)}
                                  title="Fork & Remix"
                                  aria-label={`Remix ${item.title}`}
                                  className="w-7 h-7 rounded-md hover:bg-slate-700 text-amber-300 flex items-center justify-center cursor-pointer"
                                >
                                  <GitFork className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyShare(item.spec, item.slug)}
                                  title="Copy short share link"
                                  aria-label={`Share ${item.title}`}
                                  className="w-7 h-7 rounded-md hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                                >
                                  {copiedId === item.slug ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <Share2 className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerJsonDownload(
                                      `${item.slug}.gamespec.json`,
                                      createExportedGameBundle(item.spec, item.templateKind)
                                    );
                                    setStatusNotice(`Exported ${item.slug}.gamespec.json`);
                                  }}
                                  title="Export .gamespec.json"
                                  aria-label={`Export ${item.title}`}
                                  className="w-7 h-7 rounded-md hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {item.templateKind !== 'system' && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        await deleteCloudGame(item.slug);
                                        onDeleteSpec(item.id);
                                        void refreshLibrary();
                                      } catch (err) {
                                        setError(err instanceof Error ? err.message : 'Delete failed.');
                                      }
                                    }}
                                    title="Delete saved game"
                                    aria-label={`Delete ${item.title}`}
                                    className="w-7 h-7 rounded-md hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* SUB-TAB B: MODULAR ASSETS (Worlds / Actors / Audio / Rules) */}
                  {librarySubTab === 'assets' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-5 gap-1">
                        {(
                          [
                            ['all', 'All'],
                            ['world', 'Worlds'],
                            ['actor', 'Actors'],
                            ['audio', 'Audio'],
                            ['rule', 'Rules'],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setAssetTypeFilter(val)}
                            className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                              assetTypeFilter === val
                                ? 'border-cyan-400 bg-cyan-500/10 text-white'
                                : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>

                      <p className="text-[11px] text-slate-400">
                        Click Apply to drop any world backdrop, actor sprite, soundtrack patch, or rule pack straight into your active game on stage.
                      </p>

                      {filteredCloudAssets.length === 0 ? (
                        <div className="p-4 rounded-lg border border-slate-800 bg-[#111827] text-center text-xs text-slate-400">
                          No modular assets yet. Save a world, hero, foe, audio patch, or rule pack from the Guided Studio or import an .arcade-asset.json file.
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-800/80 border border-slate-800 rounded-lg bg-[#111827] overflow-hidden">
                          {filteredCloudAssets.map((asset) => {
                            const worldPayload =
                              asset.assetType === 'world' ? (asset.payload as WorldAssetPayload) : null;
                            const actorPayload =
                              asset.assetType === 'actor' ? (asset.payload as ActorAssetPayload) : null;
                            const audioPayload =
                              asset.assetType === 'audio' ? (asset.payload as AudioAssetPayload) : null;
                            const rulePayload =
                              asset.assetType === 'rule' ? (asset.payload as RuleAssetPayload) : null;

                            return (
                              <div
                                key={asset.slug}
                                className="px-3 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-800/40 transition-colors"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {worldPayload && (
                                    <span
                                      className="w-7 h-7 rounded-md shrink-0 border border-white/15"
                                      style={{
                                        background: `linear-gradient(135deg, ${worldPayload.bgTop}, ${worldPayload.bgBottom})`,
                                      }}
                                    />
                                  )}
                                  {actorPayload && (
                                    <span
                                      className="w-7 h-7 rounded-md shrink-0 border border-white/15"
                                      style={{
                                        background: `linear-gradient(135deg, ${actorPayload.primaryColor} 50%, ${actorPayload.secondaryColor} 50%)`,
                                      }}
                                    />
                                  )}
                                  {audioPayload && (
                                    <span className="w-7 h-7 rounded-md shrink-0 border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 flex items-center justify-center">
                                      <Music className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                  {rulePayload && (
                                    <span className="w-7 h-7 rounded-md shrink-0 border border-amber-500/35 bg-amber-500/10 text-amber-300 flex items-center justify-center">
                                      <Zap className="w-3.5 h-3.5" />
                                    </span>
                                  )}
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-semibold text-white truncate">
                                        {asset.name}
                                      </span>
                                      <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400 shrink-0">
                                        {asset.assetType}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {asset.description}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleApplyModularAsset(asset)}
                                    className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                                  >
                                    Apply
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleRemixAssetRecord(asset)}
                                    title="Remix asset"
                                    aria-label={`Remix ${asset.name}`}
                                    className="w-7 h-7 rounded-md hover:bg-slate-700 text-amber-300 flex items-center justify-center cursor-pointer"
                                  >
                                    <GitFork className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      triggerJsonDownload(
                                        `${asset.slug}.arcade-asset.json`,
                                        createExportedAssetBundle(asset)
                                      );
                                      setStatusNotice(`Exported ${asset.slug}.arcade-asset.json`);
                                    }}
                                    title="Export .arcade-asset.json"
                                    aria-label={`Export ${asset.name}`}
                                    className="w-7 h-7 rounded-md hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                  </button>
                                  {asset.templateKind !== 'system' && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        try {
                                          await deleteCloudAsset(asset.slug);
                                          void refreshLibrary();
                                        } catch (err) {
                                          setError(err instanceof Error ? err.message : 'Delete failed.');
                                        }
                                      }}
                                      title="Delete asset"
                                      aria-label={`Delete ${asset.name}`}
                                      className="w-7 h-7 rounded-md hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* PINNED LEFT-PANE ACTION DOCK: Explicit "Apply & Preview" + On-Demand "Polish AI" + "Import / Export JSON" */}
            {leftTab !== 'library' && (
              <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-slate-800 bg-[#0B101C] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={
                      hasPendingDraft ? 'text-amber-300 font-medium' : 'text-slate-400'
                    }
                  >
                    {hasPendingDraft
                      ? 'Unapplied draft edits ready'
                      : 'Stage synced with draft'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      title="Import a .gamespec.json game or .arcade-asset.json asset"
                      className="text-cyan-300 hover:text-cyan-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import JSON</span>
                    </button>
                    <span className="text-slate-700" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={handleExportCurrentGameJson}
                      title="Export customized game as portable .gamespec.json"
                      className="text-emerald-300 hover:text-emerald-200 font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Export JSON</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleApplyAndPreview}
                    className={`flex-1 min-h-[42px] px-3.5 py-2 rounded-lg font-display font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      hasPendingDraft
                        ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Apply & Preview</span>
                  </button>

                  {leftTab === 'wizard' && (
                    <button
                      type="button"
                      disabled={busyMode !== null}
                      onClick={() => void handlePolishWithAi()}
                      className="min-h-[42px] px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-50 text-cyan-200 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{busyMode === 'polish' ? 'Polishing…' : 'Polish AI'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </aside>

          {/* RIGHT PANE: LIVE PLAYABLE STAGE (~58% on Desktop — Single Visual Focal Anchor) */}
          <main
            className={`${
              mobilePane === 'stage' ? 'flex' : 'hidden lg:flex'
            } flex-1 min-w-0 min-h-0 flex-col bg-[#070B14]`}
          >
            {/* Stage Toolbar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-2.5 border-b border-slate-800/80 bg-[#0A0F1A]">
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-base font-bold text-white truncate">
                  {spec.title}
                </h2>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                  <span>{activeWorldLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{MECHANIC_META[spec.mechanic].label}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {AUDIO_PROFILE_META[resolvedActiveAudio].label} (
                    {AUDIO_PROFILE_META[resolvedActiveAudio].bpmLabel})
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {canUseCoPilot && (
                <button
                  type="button"
                  onClick={() => setCoPilotOpen((v) => !v)}
                  title={coPilotOpen ? 'Close Co-Pilot Playtester' : 'Watch Co-Pilot auto-playtest this game on screen'}
                  className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    coPilotOpen
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#111827] text-slate-300 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="hidden sm:inline">Co-Pilot</span>
                </button>
                )}

                <button
                  type="button"
                  onClick={handleToggleAuditionMusic}
                  title={auditioningMusic ? 'Stop soundtrack preview' : 'Preview procedural soundtrack'}
                  className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    auditioningMusic
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-800 bg-[#111827] text-slate-300 hover:text-white hover:border-slate-700'
                  }`}
                >
                  {auditioningMusic ? (
                    <Square className="w-3 h-3 fill-current" />
                  ) : (
                    <Music className="w-3.5 h-3.5 text-cyan-400" />
                  )}
                  <span className="hidden sm:inline">
                    {auditioningMusic ? 'Stop BGM' : 'BGM'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                  className="w-9 h-9 rounded-lg border border-slate-800 bg-[#111827] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-slate-500" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={handleUndo}
                    title="Undo last stage change"
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-800 bg-[#111827] text-xs font-medium text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Undo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => runtimeRef.current?.reset()}
                  aria-label="Reset preview run"
                  title="Reset run"
                  className="w-9 h-9 rounded-lg border border-slate-800 bg-[#111827] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  disabled={savingCloud}
                  onClick={() => void handleSaveToLibrary('user')}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-700 hover:border-slate-600 bg-[#111827] disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{savingCloud ? 'Saving…' : 'Save'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyShare(spec, activeSlug)}
                  aria-label="Copy share link"
                  title={activeSlug ? `Copy short link (?game=${activeSlug})` : 'Copy share link'}
                  className="w-9 h-9 rounded-lg border border-slate-800 bg-[#111827] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  {copiedId && (copiedId === activeSlug || copiedId === spec.id) ? (
                    <Check className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onPlayFullscreen(spec)}
                  className="min-h-[36px] px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Play</span>
                </button>
              </div>
            </div>

            {/* Unobtrusive Live HUD Telemetry Strip (Outside Playfield) */}
            <div className="relative shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 py-2 bg-[#080C17] border-b border-slate-800/70 text-xs font-mono tabular-nums">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Score</span>
                  <span className="font-bold text-white">{previewHud.score.toLocaleString()}</span>
                </div>

                {previewHud.speedKmh !== undefined ? (
                  <div className="flex items-center gap-1 text-amber-300 font-semibold">
                    <Flame className="w-3.5 h-3.5" />
                    <span>{previewHud.speedKmh} km/h</span>
                  </div>
                ) : (
                  <div className="text-slate-300">
                    {spec.mechanic === 'tile_maze' || spec.mechanic === 'platformer'
                      ? `Stage ${previewHud.wave}/3`
                      : `Wave ${previewHud.wave}`}
                  </div>
                )}

                {previewHud.needsKey && (
                  <div
                    className={`flex items-center gap-1 ${
                      previewHud.hasKey ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{previewHud.hasKey ? 'Key ready' : 'Find key'}</span>
                  </div>
                )}

                {previewHud.streak > 1 && (
                  <span className="text-amber-400 font-bold">×{previewHud.streak}</span>
                )}

                {previewHud.activeBuffs && previewHud.activeBuffs.length > 0 && (
                  <div className="flex items-center gap-2">
                    {previewHud.activeBuffs.map((buff) => (
                      <span
                        key={buff.id}
                        className="font-bold tracking-tight whitespace-nowrap"
                        style={{ color: buff.color }}
                      >
                        {buff.shortTag}
                        {buff.remainingSec > 0 ? ` ${buff.remainingSec.toFixed(1)}s` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3">
                {previewHud.status !== 'PLAYING' && (
                  <span className="text-cyan-300 font-sans font-semibold">
                    {previewHud.status === 'WON'
                      ? 'Victory — Click to replay'
                      : previewHud.status === 'LOST'
                      ? 'Run ended — Click to retry'
                      : 'Paused'}
                  </span>
                )}
                <div className="flex items-center gap-0.5 text-rose-400">
                  {Array.from({ length: previewHud.maxLives }).map((_, idx) => (
                    <Heart
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx < previewHud.lives ? 'fill-current text-rose-400' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {showProgressBar && (
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-800 overflow-hidden">
                  <div
                    className="h-full w-full origin-left bg-cyan-400 transition-transform duration-150"
                    style={{ transform: `scaleX(${Math.max(0.02, previewHud.progressRatio)})` }}
                  />
                </div>
              )}
            </div>

            {canUseCoPilot && coPilotOpen && (
              <CoPilotTesterBar
                session={coPilotSession}
                gameTitle={spec.title}
                onClose={() => setCoPilotOpen(false)}
              />
            )}

            {/* Live Playable Canvas Stage */}
            <div className="relative flex-1 min-h-0 w-full p-2 sm:p-4 flex items-center justify-center overflow-hidden">
              <div
                className={`relative w-full h-full max-w-[820px] rounded-xl overflow-hidden border transition-all duration-150 ${
                  stagePulse
                    ? 'border-cyan-400 scale-[0.995]'
                    : 'border-slate-800'
                }`}
              >
                <canvas
                  ref={previewCanvasRef}
                  onPointerDown={(e) => {
                    coPilotSession.notifyHumanInput();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    runtimeRef.current?.handlePointerDown(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => runtimeRef.current?.handlePointerMove(e.clientX, e.clientY)}
                  onPointerUp={(e) => runtimeRef.current?.handlePointerUp(e.clientX, e.clientY)}
                  onPointerCancel={(e) => runtimeRef.current?.handlePointerUp(e.clientX, e.clientY)}
                  className="block w-full h-full touch-canvas cursor-pointer"
                  aria-label={`${spec.title} live preview playfield`}
                />

                {canUseCoPilot && coPilotOpen && <CoPilotCursorOverlay session={coPilotSession} />}

                {/* Non-Blocking AI Polish Banner (Canvas Stays Visible) */}
                {busyMode !== null && (
                  <div className="pointer-events-none absolute top-3 inset-x-3 z-20 flex justify-center">
                    <div className="px-3.5 py-2 rounded-lg bg-slate-950/90 border border-cyan-500/40 text-xs font-medium text-cyan-200 shadow-lg">
                      {busyMode === 'polish'
                        ? 'Polishing sprites, balance, and rules with AI…'
                        : busyMode === 'tweak'
                        ? 'Applying AI tweak to your game…'
                        : 'Generating new game with AI…'}
                    </div>
                  </div>
                )}

                {/* Subtle First-Interaction Gesture Prompt */}
                {previewHud.status === 'PLAYING' && !previewHud.hasInteracted && busyMode === null && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center px-3">
                    <div className="px-3.5 py-1.5 rounded-lg bg-slate-950/80 border border-white/10 text-xs font-medium text-slate-100">
                      {spec.controls.gestureLabel || MECHANIC_META[spec.mechanic].defaultGesture}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Contextual Touch & Quick-Test Controls Footer */}
            {(spec.mechanic === 'road_racer' ||
              spec.mechanic === 'platformer' ||
              spec.mechanic === 'tile_maze') && (
              <div className="shrink-0 px-4 pb-3 pt-1">
                <div className="max-w-md mx-auto">
                  {spec.mechanic === 'road_racer' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualMoveX(-1)}
                        onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                        onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                        aria-label="Steer Left"
                        className="min-h-[44px] px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualAction(true)}
                        onPointerUp={() => runtimeRef.current?.setVirtualAction(false)}
                        onPointerLeave={() => runtimeRef.current?.setVirtualAction(false)}
                        className="flex-1 min-h-[44px] px-3 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 font-semibold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Flame className="w-4 h-4 text-cyan-300" />
                        <span>Nitro</span>
                        <span className="w-16 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                          <span
                            className="block h-full bg-cyan-400"
                            style={{ width: `${Math.round((previewHud.nitroRatio ?? 1) * 100)}%` }}
                          />
                        </span>
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualMoveX(1)}
                        onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                        onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                        aria-label="Steer Right"
                        className="min-h-[44px] px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </button>
                    </div>
                  )}

                  {spec.mechanic === 'platformer' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualMoveX(-1)}
                        onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                        onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                        aria-label="Move Left"
                        className="min-h-[44px] px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualMoveX(1)}
                        onPointerUp={() => runtimeRef.current?.setVirtualMoveX(0)}
                        onPointerLeave={() => runtimeRef.current?.setVirtualMoveX(0)}
                        aria-label="Move Right"
                        className="min-h-[44px] px-5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onPointerDown={() => runtimeRef.current?.setVirtualAction(true)}
                        onPointerUp={() => runtimeRef.current?.setVirtualAction(false)}
                        className="flex-1 min-h-[44px] px-4 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-semibold text-xs cursor-pointer"
                      >
                        Jump
                      </button>
                    </div>
                  )}

                  {spec.mechanic === 'tile_maze' && (
                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => runtimeRef.current?.triggerMazeDirection(-1, 0)}
                        aria-label="Move Left"
                        className="min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => runtimeRef.current?.triggerMazeDirection(0, -1)}
                        aria-label="Move Up"
                        className="min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => runtimeRef.current?.triggerMazeDirection(0, 1)}
                        aria-label="Move Down"
                        className="min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => runtimeRef.current?.triggerMazeDirection(1, 0)}
                        aria-label="Move Right"
                        className="min-h-[44px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <ArrowRight className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}

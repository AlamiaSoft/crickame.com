import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Download,
  ExternalLink,
  Layers,
  Lock,
  Palette,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  AudioEngine,
  ThemeEngine,
  listFontPacks,
} from '@alamiasoft/juicekit';
import {
  PRO_COMPONENT_NAMES,
  PRO_TEMPLATE_IDS,
  applyBlueprintAnswers,
  buildBlueprintCliCommand,
  planGameFromPrompt,
  recomputeBlueprintTier,
} from '@alamiasoft/juicekit-schema/blueprint';
import {
  AUDIO_PACKS,
  MATERIAL_PRESETS,
  THEME_PRESETS,
  type AudioPack,
  type GameBlueprint,
  type GamePlanResult,
  type SfxHook,
  type TemplateIndexEntry,
  type ThemePresetName,
  type ThemeState,
} from '@alamiasoft/juicekit-schema';
import { getApiBaseUrl } from '../../services/storage';

const DEFAULT_JUICEKIT_ORIGIN = 'https://juicekit.gamepad.win';

const DEFAULT_PROMPT =
  'Side-scrolling auto-runner with High/Mid/Low routes and 3 zones (Emerald Coast, Neon Foundry, Sky Citadel)';

const EXAMPLE_PITCHES: ReadonlyArray<{ label: string; prompt: string }> = [
  {
    label: 'High/Mid/Low Auto-Runner',
    prompt: DEFAULT_PROMPT,
  },
  {
    label: 'Cozy Match-3 Puzzle',
    prompt:
      'Build a cute cozy match-3 puzzle with daily rewards, 5 worlds (Berry Grove, Honey Mill, Peach Dock, Star Peak, Sun Garden), no ads.',
  },
  {
    label: 'Neon Wave Shooter',
    prompt:
      'Create a neon sci-fi wave shooter with rapid-fire power-ups, bosses, upgrades shop, leaderboard, and optional rewarded-ad revives.',
  },
];

const CURATED_COMPONENTS: ReadonlyArray<{ name: string; label: string; tier: 'free' | 'pro' }> = [
  { name: 'achievement-toast', label: 'Achievement Toast', tier: 'free' },
  { name: 'countdown-timer', label: 'Countdown Timer', tier: 'free' },
  { name: 'touch-gesture-pad', label: 'Touch Gesture Pad', tier: 'free' },
  { name: 'virtual-thumbstick', label: 'Virtual Thumbstick', tier: 'free' },
  { name: 'floating-popups', label: 'Floating Popups', tier: 'free' },
  { name: 'level-select-grid', label: 'Level Select Grid', tier: 'pro' },
  { name: 'shop-upgrade-grid', label: 'Shop Upgrade Grid', tier: 'pro' },
  { name: 'daily-streak-wheel', label: 'Daily Streak Wheel', tier: 'pro' },
  { name: 'leaderboard-table', label: 'Leaderboard Table', tier: 'pro' },
  { name: 'revive-ad-gate', label: 'Revive Ad Gate', tier: 'pro' },
];

const SOUNDBOARD_HOOKS: readonly SfxHook[] = [
  'click',
  'combo',
  'super',
  'coin',
  'star',
  'hit',
  'victory',
  'defeat',
];

function buildPreviewUrl(origin: string, blueprint: Pick<GameBlueprint, 'templateId' | 'config'>): string {
  const encoded = encodeURIComponent(JSON.stringify(blueprint.config));
  return `${origin}/kit/template-previews/${encodeURIComponent(blueprint.templateId)}/?config=${encoded}`;
}

export function StudioJuiceKitBlueprintPanel() {
  const [mode, setMode] = useState<'blueprint' | 'theme' | 'templates'>('blueprint');
  const [origin, setOrigin] = useState(DEFAULT_JUICEKIT_ORIGIN);
  const [templates, setTemplates] = useState<TemplateIndexEntry[]>([]);
  const [canUseProTemplates, setCanUseProTemplates] = useState(false);
  const [templateFilter, setTemplateFilter] = useState<'all' | 'game' | 'system' | 'starter' | 'free' | 'pro'>('all');

  const initialPlan = useMemo(() => planGameFromPrompt({ prompt: DEFAULT_PROMPT, freeOnly: true }), []);
  const [prompt, setPrompt] = useState(DEFAULT_PROMPT);
  const [freeOnlyToggle, setFreeOnlyToggle] = useState(true);
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [plan, setPlan] = useState<GamePlanResult>(initialPlan);
  const [blueprint, setBlueprint] = useState<GameBlueprint>(initialPlan.blueprint);
  const [planningBusy, setPlanningBusy] = useState(false);

  const themeEngineRef = useRef<ThemeEngine | null>(null);
  const audioEngineRef = useRef<AudioEngine | null>(null);
  if (!themeEngineRef.current) {
    themeEngineRef.current = new ThemeEngine(initialPlan.blueprint.theme || 'cyber');
  }
  if (!audioEngineRef.current) {
    audioEngineRef.current = new AudioEngine({ initial: { pack: initialPlan.blueprint.audioPack || 'arcade' } });
  }

  const [themeState, setThemeState] = useState<ThemeState>(() => themeEngineRef.current!.getState());
  const [audioPack, setAudioPack] = useState<AudioPack>(initialPlan.blueprint.audioPack || 'arcade');
  const [pitchStep, setPitchStep] = useState(0);
  const [lastSfx, setLastSfx] = useState('Ready');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [themeSyncCount, setThemeSyncCount] = useState(0);
  const [iframeLoadCount, setIframeLoadCount] = useState(0);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const themeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const blueprintIframeRef = useRef<HTMLIFrameElement | null>(null);
  const fontPacks = useMemo(() => listFontPacks(), []);

  const effectiveFreeOnly = !canUseProTemplates || freeOnlyToggle;

  // Hydrate 23-template index & real entitlement state from Worker API
  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/juicekit/templates`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { origin?: string; templates?: TemplateIndexEntry[]; canUseProTemplates?: boolean } | null) => {
        if (cancelled || !data) return;
        if (data.origin) setOrigin(data.origin);
        if (Array.isArray(data.templates)) setTemplates(data.templates);
        const allowPro = Boolean(data.canUseProTemplates);
        setCanUseProTemplates(allowPro);
        if (!allowPro) setFreeOnlyToggle(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Push live themeState + audioPack to active iframe(s) without reloading!
  const broadcastLiveTheme = useCallback(
    (nextState: ThemeState, nextAudio: AudioPack) => {
      const payload = {
        type: 'juicekit:theme',
        themeState: nextState,
        audioPack: nextAudio,
      };
      let sent = false;
      if (themeIframeRef.current?.contentWindow) {
        themeIframeRef.current.contentWindow.postMessage(payload, '*');
        sent = true;
      }
      if (blueprintIframeRef.current?.contentWindow) {
        blueprintIframeRef.current.contentWindow.postMessage(payload, '*');
        sent = true;
      }
      if (sent) {
        setThemeSyncCount((c) => c + 1);
      }
    },
    []
  );

  // Sync live theme edits into iframe immediately (never mutates iframe key/src!)
  useEffect(() => {
    broadcastLiveTheme(themeState, audioPack);
  }, [themeState, audioPack, broadcastLiveTheme]);

  // Keep Theme Studio iframe src stable per templateId so live theme edits NEVER trigger reload
  const themeIframeSrc = useMemo(() => {
    const cfg = {
      ...(blueprint.config || {}),
      theme: themeState.preset !== 'custom' ? themeState.preset : blueprint.theme,
      audioPack,
      themeState,
    };
    return `${origin}/kit/template-previews/${encodeURIComponent(blueprint.templateId)}/?config=${encodeURIComponent(JSON.stringify(cfg))}`;
    // Intentionally keyed only on templateId & origin so theme edits stream via postMessage
  }, [origin, blueprint.templateId]);

  const blueprintPreviewUrl = useMemo(
    () => buildPreviewUrl(origin, blueprint),
    [origin, blueprint.templateId, blueprint.config]
  );

  const cliCommand = useMemo(() => buildBlueprintCliCommand(blueprint), [blueprint]);

  const systemTemplates = useMemo(
    () => templates.filter((t) => t.kind === 'system'),
    [templates]
  );

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (templateFilter === 'all') return true;
      if (templateFilter === 'free' || templateFilter === 'pro') return t.tier === templateFilter;
      return t.kind === templateFilter;
    });
  }, [templates, templateFilter]);

  const showNotice = useCallback((msg: string) => {
    setStatusNote(msg);
    window.setTimeout(() => setStatusNote(null), 2600);
  }, []);

  const composeFromPrompt = useCallback(
    async (nextPrompt: string, requestedFreeOnly: boolean) => {
      const cleaned = nextPrompt.trim();
      if (cleaned.length < 3) return;
      setPrompt(cleaned);
      setAnswers({});
      const nextFree = !canUseProTemplates || requestedFreeOnly;
      setFreeOnlyToggle(nextFree);
      setPlanningBusy(true);
      try {
        const res = await fetch(`${getApiBaseUrl()}/api/studio/juicekit/plan`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleaned, freeOnly: nextFree }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            plan: GamePlanResult;
            blueprint: GameBlueprint;
            enforcedFreeOnly: boolean;
          };
          const mergedBp: GameBlueprint = {
            ...data.blueprint,
            themeState: blueprint.themeState,
          };
          setPlan(data.plan);
          setBlueprint(mergedBp);
          if (mergedBp.theme) {
            themeEngineRef.current?.setPreset(mergedBp.theme);
            setThemeState(themeEngineRef.current!.getState());
          }
          if (mergedBp.audioPack) {
            setAudioPack(mergedBp.audioPack);
          }
          setPreviewNonce((n) => n + 1);
          showNotice(
            data.enforcedFreeOnly && !requestedFreeOnly
              ? `Planned ${mergedBp.templateId} (Free MIT enforced)`
              : `Planned ${mergedBp.templateId} (${mergedBp.stages.length} zones)`
          );
          return;
        }
      } catch {
        // Fall through to client-side planner (same @alamiasoft/juicekit-schema/blueprint)
      } finally {
        setPlanningBusy(false);
      }

      const fallback = planGameFromPrompt({ prompt: cleaned, freeOnly: nextFree });
      setPlan(fallback);
      setBlueprint(fallback.blueprint);
      setPreviewNonce((n) => n + 1);
    },
    [canUseProTemplates, blueprint.themeState, showNotice]
  );

  const handleAnswer = (qId: string, optionId: string, multiSelect: boolean) => {
    setAnswers((prev) => {
      const curr = Array.isArray(prev[qId]) ? (prev[qId] as string[]) : [];
      const nextVal = multiSelect
        ? curr.includes(optionId)
          ? curr.filter((x) => x !== optionId)
          : [...curr, optionId]
        : optionId;
      const nextAnswers = { ...prev, [qId]: nextVal };
      const updated = applyBlueprintAnswers(blueprint, nextAnswers, { freeOnly: effectiveFreeOnly });
      setBlueprint(updated);
      setPreviewNonce((n) => n + 1);
      return nextAnswers;
    });
  };

  const toggleSystem = (sysId: string) => {
    if (effectiveFreeOnly && PRO_TEMPLATE_IDS.has(sysId)) {
      showNotice(`"${sysId}" requires Creator Pass (Pro template).`);
      return;
    }
    setBlueprint((prev) => {
      const systems = prev.systems.includes(sysId)
        ? prev.systems.filter((s) => s !== sysId)
        : [...prev.systems, sysId];
      const next = { ...prev, systems, approved: false };
      next.tierRequired = recomputeBlueprintTier(next);
      return next;
    });
  };

  const toggleComponent = (compName: string) => {
    if (effectiveFreeOnly && PRO_COMPONENT_NAMES.has(compName)) {
      showNotice(`"${compName}" requires Creator Pass (Pro component).`);
      return;
    }
    setBlueprint((prev) => {
      const components = prev.components.includes(compName)
        ? prev.components.filter((c) => c !== compName)
        : [...prev.components, compName];
      const next = { ...prev, components, approved: false };
      next.tierRequired = recomputeBlueprintTier(next);
      return next;
    });
  };

  const updateTheme = (patch: Partial<ThemeState>) => {
    themeEngineRef.current?.update(patch);
    setThemeState(themeEngineRef.current!.getState());
  };

  const applyThemePreset = (preset: ThemePresetName) => {
    themeEngineRef.current?.setPreset(preset);
    setThemeState(themeEngineRef.current!.getState());
    try {
      audioEngineRef.current?.play('click', { pitchStep });
    } catch {
      // Ignore audio block
    }
  };

  const playSoundboardHook = (hook: SfxHook) => {
    try {
      audioEngineRef.current?.setPack(audioPack);
      audioEngineRef.current?.play(hook, { pitchStep });
      setLastSfx(`${hook} · ${audioPack} · pitch ${pitchStep >= 0 ? `+${pitchStep}` : pitchStep}`);
    } catch {
      setLastSfx(`${hook} (audio blocked)`);
    }
  };

  const applyThemeToBlueprint = () => {
    const nextTheme = themeState.preset !== 'custom' ? themeState.preset : blueprint.theme;
    setBlueprint((prev) => ({
      ...prev,
      theme: nextTheme,
      audioPack,
      themeState: { ...themeState },
      config: {
        ...prev.config,
        theme: nextTheme,
        audioPack,
        themeState: { ...themeState },
      },
      approved: false,
    }));
    setMode('blueprint');
    showNotice('Theme & audio pack saved into Blueprint JSON.');
  };

  const handleDownloadBlueprint = () => {
    const approved: GameBlueprint = {
      ...blueprint,
      themeState: blueprint.themeState ?? themeState,
      approved: true,
    };
    setBlueprint(approved);
    const blob = new Blob([`${JSON.stringify(approved, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${approved.gameId}.blueprint.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(`Downloaded ${approved.gameId}.blueprint.json`);
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleUseTemplate = (tpl: TemplateIndexEntry) => {
    if (tpl.kind === 'system') {
      toggleSystem(tpl.id);
      setMode('blueprint');
      return;
    }
    if (effectiveFreeOnly && tpl.tier === 'pro') {
      showNotice(`"${tpl.id}" is a Pro template — upgrade to Creator Pass to unlock.`);
      return;
    }
    setBlueprint((prev) => {
      const next: GameBlueprint = {
        ...prev,
        templateId: tpl.id,
        config: { ...prev.config, templateId: tpl.id },
        approved: false,
      };
      next.tierRequired = recomputeBlueprintTier(next);
      return next;
    });
    setPreviewNonce((n) => n + 1);
    setMode('blueprint');
    showNotice(`Selected template "${tpl.id}"`);
  };

  return (
    <div className="space-y-5">
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            <Sparkles className="w-3.5 h-3.5" />
            <span>JuiceKit Pro 0.1.2 · Blueprint &amp; Live Theme Studio</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mt-0.5">
            {mode === 'blueprint'
              ? 'Game Blueprint Builder'
              : mode === 'theme'
                ? 'Live Skin, Font & Audio Studio'
                : 'Composable 23-Template Library'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              ['blueprint', '1. Blueprint Wizard', Wand2],
              ['theme', '2. Theme & Audio Sync', Palette],
              ['templates', `3. Templates (${templates.length || 23})`, Layers],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                    : 'bg-[#12192A] border-[#26334C] text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusNote && (
        <div
          role="status"
          className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-bold text-cyan-200"
        >
          {statusNote}
        </div>
      )}

      {/* MODE 1: BLUEPRINT WIZARD */}
      {mode === 'blueprint' && (
        <div className="space-y-5">
          {/* Step 1: Plain-English Pitch */}
          <section className="rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                  Step 1 · Describe Your Game
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Powered by <code className="text-cyan-200">@alamiasoft/juicekit-schema/blueprint</code> — auto-selects template, zones, systems &amp; components.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={effectiveFreeOnly}
                  disabled={!canUseProTemplates}
                  onChange={(e) => void composeFromPrompt(prompt, e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>{canUseProTemplates ? 'Free MIT only' : 'Free MIT tier (Pro locked)'}</span>
                {!canUseProTemplates && <Lock className="w-3.5 h-3.5 text-amber-300" />}
              </label>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              aria-label="Describe your game idea"
              className="w-full rounded-xl bg-[#07090F] border border-[#26334C] focus:border-cyan-400 outline-none p-3 text-sm text-white placeholder:text-slate-500"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={planningBusy}
                onClick={() => void composeFromPrompt(prompt, freeOnlyToggle)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>{planningBusy ? 'Planning…' : 'Compose Blueprint'}</span>
              </button>
              {EXAMPLE_PITCHES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => void composeFromPrompt(ex.prompt, freeOnlyToggle)}
                  className="px-3 py-2 rounded-xl bg-[#12192A] hover:bg-[#1B2640] border border-[#26334C] text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  Try: {ex.label}
                </button>
              ))}
            </div>

            {plan.rationale.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {plan.rationale.map((r) => (
                  <span
                    key={r}
                    className="px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/25 text-[11px] text-cyan-200"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Step 2: Clarifying Visual Question Cards */}
          {plan.questions.length > 0 && (
            <section className="rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-4">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                Step 2 · Quick Visual Choices ({plan.questions.length})
              </div>
              {plan.questions.map((q) => {
                const ans = answers[q.id];
                const selectedIds = Array.isArray(ans)
                  ? ans
                  : typeof ans === 'string'
                    ? [ans]
                    : q.recommendedOptionIds;
                return (
                  <div key={q.id} className="space-y-2">
                    <div className="text-xs font-bold text-white">
                      {q.question}{' '}
                      <span className="font-normal text-slate-400">— {q.reason}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {q.options.map((opt) => {
                        const active = selectedIds.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleAnswer(q.id, opt.id, q.multiSelect)}
                            className={`text-left rounded-xl p-3 border cursor-pointer transition-colors ${
                              active
                                ? 'bg-cyan-400/12 border-cyan-400 text-white'
                                : 'bg-[#07090F] border-[#26334C] text-slate-300 hover:border-cyan-400/40'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold">{opt.label}</span>
                              {opt.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-500/20 text-[10px] font-bold text-violet-200">
                                  {opt.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">{opt.description}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Step 3 + 4 Split: Systems/Components + Live Preview */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
            <section className="rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-4">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                Step 3 · Systems &amp; Components
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Pure-TS Systems ({blueprint.systems.length} selected)
                </div>
                <div className="flex flex-wrap gap-2">
                  {(systemTemplates.length > 0
                    ? systemTemplates
                    : [
                        { id: 'stage-progression', tier: 'free' },
                        { id: 'wave-director', tier: 'free' },
                        { id: 'difficulty-curve', tier: 'free' },
                        { id: 'collectibles-powerups', tier: 'free' },
                        { id: 'economy-rewards', tier: 'pro' },
                      ]
                  ).map((sys) => {
                    const active = blueprint.systems.includes(sys.id);
                    const locked = effectiveFreeOnly && sys.tier === 'pro';
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        onClick={() => toggleSystem(sys.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : locked
                              ? 'bg-[#07090F] border-amber-500/30 text-amber-200/80'
                              : 'bg-[#07090F] border-[#26334C] text-slate-300 hover:border-cyan-400/50'
                        }`}
                      >
                        {locked ? <Lock className="w-3 h-3" /> : active ? <Check className="w-3 h-3" /> : null}
                        <span>{sys.id}</span>
                        <span className="text-[10px] uppercase opacity-75">{sys.tier}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  UI &amp; Shell Components ({blueprint.components.length} selected)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CURATED_COMPONENTS.map((comp) => {
                    const active = blueprint.components.includes(comp.name);
                    const locked = effectiveFreeOnly && comp.tier === 'pro';
                    return (
                      <button
                        key={comp.name}
                        type="button"
                        onClick={() => toggleComponent(comp.name)}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-cyan-400/15 border-cyan-400 text-white'
                            : locked
                              ? 'bg-[#07090F] border-amber-500/25 text-slate-400'
                              : 'bg-[#07090F] border-[#26334C] text-slate-300 hover:border-cyan-400/40'
                        }`}
                      >
                        <span className="truncate">{comp.label}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 ${
                            comp.tier === 'pro'
                              ? 'bg-amber-400/20 text-amber-200'
                              : 'bg-emerald-400/20 text-emerald-200'
                          }`}
                        >
                          {locked && <Lock className="w-2.5 h-2.5" />}
                          {comp.tier}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {blueprint.stages.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-[#26334C]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Parsed Zones / Stages ({blueprint.stages.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {blueprint.stages.map((st, idx) => (
                      <span
                        key={`${st.name}-${idx}`}
                        className="px-2.5 py-1 rounded-lg bg-[#12192A] border border-[#26334C] text-xs font-semibold text-white"
                      >
                        {idx + 1}. {st.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Step 4: Live Playable Preview */}
            <section className="rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                    Step 4 · Live Playable Preview
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <h3 className="font-display text-lg font-extrabold text-white">{blueprint.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                        blueprint.tierRequired === 'pro'
                          ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                          : 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/40'
                      }`}
                    >
                      {blueprint.tierRequired}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setMode('theme')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#12192A] hover:bg-[#1B2640] border border-cyan-400/40 text-xs font-bold text-cyan-200 cursor-pointer"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Tune Theme &amp; Audio →</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span>
                  Template: <code className="text-cyan-200">{blueprint.templateId}</code>
                </span>
                <span>·</span>
                <span>
                  Theme: <code className="text-cyan-200">{blueprint.themeState?.preset ?? blueprint.theme}</code>
                </span>
                <span>·</span>
                <span>
                  Audio: <code className="text-cyan-200">{blueprint.audioPack}</code>
                </span>
                {blueprint.themeState?.primary && (
                  <span className="inline-flex items-center gap-1 ml-1" title="Persisted Theme Studio palette">
                    {[blueprint.themeState.primary, blueprint.themeState.secondary, blueprint.themeState.accent].map(
                      (hex, idx) =>
                        hex ? (
                          <span
                            key={idx}
                            className="w-3 h-3 rounded-full border border-white/50"
                            style={{ backgroundColor: hex }}
                          />
                        ) : null
                    )}
                  </span>
                )}
              </div>

              <iframe
                ref={blueprintIframeRef}
                key={`${blueprint.templateId}-${previewNonce}`}
                src={blueprintPreviewUrl}
                title={`${blueprint.title} live template preview`}
                onLoad={() => broadcastLiveTheme(blueprint.themeState ?? themeState, blueprint.audioPack || audioPack)}
                style={{ height: '420px' }}
                className="w-full rounded-xl border border-[#26334C] bg-[#07090F]"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadBlueprint}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{blueprint.approved ? 'Download Blueprint JSON' : 'Approve & Download JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewNonce((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#12192A] border border-[#26334C] text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reload Preview</span>
                </button>
                <a
                  href={blueprintPreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#12192A] border border-[#26334C] text-xs font-bold text-slate-200 no-underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </a>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#26334C]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    CLI Scaffold Command
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy('cli', cliCommand)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 bg-transparent border-0 cursor-pointer"
                  >
                    {copiedKey === 'cli' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey === 'cli' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="m-0 p-2.5 rounded-xl bg-[#07090F] border border-[#26334C] text-[11px] text-amber-200 overflow-x-auto">
                  {cliCommand}
                </pre>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* MODE 2: LIVE THEME & AUDIO STUDIO */}
      {mode === 'theme' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <section className="xl:col-span-5 rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-5">
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Theme Presets
              </div>
              <div className="flex flex-wrap gap-1.5">
                {THEME_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyThemePreset(preset)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                      themeState.preset === preset
                        ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                        : 'bg-[#07090F] border-[#26334C] text-slate-200 hover:border-cyan-400/50'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(['primary', 'secondary', 'accent'] as const).map((slot) => (
                <label
                  key={slot}
                  className="flex flex-col gap-1 p-2.5 rounded-xl bg-[#07090F] border border-[#26334C] text-xs font-bold capitalize text-slate-300"
                >
                  <span>{slot}</span>
                  <input
                    type="color"
                    value={themeState[slot]}
                    onChange={(e) => updateTheme({ [slot]: e.target.value, preset: 'custom' })}
                    aria-label={`${slot} color`}
                    className="w-full h-9 rounded-lg border-0 bg-transparent cursor-pointer"
                  />
                  <span className="font-mono text-[10px] text-slate-400">{themeState[slot]}</span>
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                <span>Material Surface</span>
                <select
                  value={themeState.material}
                  onChange={(e) => updateTheme({ material: e.target.value as ThemeState['material'] })}
                  className="rounded-xl bg-[#07090F] border border-[#26334C] px-3 py-2 text-xs text-white capitalize"
                >
                  {MATERIAL_PRESETS.map((mat) => (
                    <option key={mat} value={mat}>
                      {mat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
                <span>Font Pack</span>
                <select
                  value={themeState.font}
                  onChange={(e) => updateTheme({ font: e.target.value as ThemeState['font'] })}
                  className="rounded-xl bg-[#07090F] border border-[#26334C] px-3 py-2 text-xs text-white"
                >
                  {fontPacks.map((fp) => (
                    <option key={fp.id} value={fp.id}>
                      {fp.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-bold text-slate-300">
              <span className="flex justify-between">
                <span>Corner Radius</span>
                <span className="font-mono text-cyan-300">{themeState.radius}px</span>
              </span>
              <input
                type="range"
                min={0}
                max={28}
                value={themeState.radius}
                onChange={(e) => updateTheme({ radius: Number(e.target.value) })}
                className="accent-cyan-400"
              />
            </label>

            <div className="space-y-2 pt-2 border-t border-[#26334C]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Audio Pack &amp; pitchStep Demo</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400">{lastSfx}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AUDIO_PACKS.map((pack) => (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => setAudioPack(pack)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold capitalize border cursor-pointer ${
                      audioPack === pack
                        ? 'bg-violet-500/25 border-violet-400 text-violet-100'
                        : 'bg-[#07090F] border-[#26334C] text-slate-300'
                    }`}
                  >
                    {pack}
                  </button>
                ))}
              </div>
              <label className="flex items-center gap-3 text-xs text-slate-300">
                <span className="shrink-0 font-mono">pitchStep: {pitchStep}</span>
                <input
                  type="range"
                  min={-12}
                  max={24}
                  value={pitchStep}
                  onChange={(e) => setPitchStep(Number(e.target.value))}
                  className="flex-1 accent-violet-400"
                />
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {SOUNDBOARD_HOOKS.map((hook) => (
                  <button
                    key={hook}
                    type="button"
                    onClick={() => playSoundboardHook(hook)}
                    className="py-1.5 rounded-lg bg-[#12192A] hover:bg-[#1B2640] border border-[#26334C] text-[11px] font-bold capitalize text-slate-200 cursor-pointer"
                  >
                    {hook}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={applyThemeToBlueprint}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Apply Theme to Blueprint
            </button>
          </section>

          <section className="xl:col-span-7 rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                  Zero-Reload Live Canvas Sync
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {blueprint.title} (<code>{blueprint.templateId}</code>)
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-mono text-emerald-200">
                syncs: {themeSyncCount} · loads: {iframeLoadCount}
              </span>
            </div>

            <iframe
              ref={themeIframeRef}
              key={blueprint.templateId}
              src={themeIframeSrc}
              title={`Live Theme Sync — ${blueprint.title}`}
              onLoad={() => {
                setIframeLoadCount((n) => n + 1);
                broadcastLiveTheme(themeState, audioPack);
              }}
              style={{ height: '540px' }}
              className="w-full rounded-xl border border-[#26334C] bg-[#07090F]"
            />
          </section>
        </div>
      )}

      {/* MODE 3: 23-TEMPLATE LIBRARY */}
      {mode === 'templates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['all', `All (${templates.length || 23})`],
                ['game', 'Games (14)'],
                ['system', 'Systems (5)'],
                ['starter', 'Starters (4)'],
                ['free', 'Free MIT (15)'],
                ['pro', 'Pro (8)'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTemplateFilter(id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                  templateFilter === id
                    ? 'bg-cyan-400 border-cyan-300 text-slate-950'
                    : 'bg-[#0B101C] border-[#26334C] text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredTemplates.map((tpl) => {
              const locked = effectiveFreeOnly && tpl.tier === 'pro';
              const summary =
                (tpl as unknown as { summary?: string; description?: string }).summary ||
                (tpl as unknown as { description?: string }).description ||
                'Composable JuiceKit 0.1.2 template.';
              return (
                <div
                  key={tpl.id}
                  className="rounded-2xl border border-[#26334C] bg-[#0B101C] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-cyan-300 uppercase">
                        {tpl.kind}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          tpl.tier === 'pro'
                            ? 'bg-amber-400/20 text-amber-200 border border-amber-400/35'
                            : 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/35'
                        }`}
                      >
                        {tpl.tier === 'pro' ? <Crown className="w-2.5 h-2.5" /> : null}
                        {tpl.tier}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-white">
                      {tpl.name || (tpl as unknown as { title?: string }).title || tpl.id}
                    </h3>
                    <p className="text-xs text-slate-400 line-clamp-2">{summary}</p>
                    <div className="font-mono text-[10px] text-slate-500">{tpl.id}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUseTemplate(tpl)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                      locked
                        ? 'bg-[#12192A] border border-amber-400/35 text-amber-200'
                        : 'bg-cyan-400/15 hover:bg-cyan-400/25 border border-cyan-400/40 text-cyan-200'
                    }`}
                  >
                    {locked ? <Lock className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {locked
                        ? 'Requires Creator Pass'
                        : tpl.kind === 'system'
                          ? 'Toggle System in Blueprint'
                          : 'Use in Blueprint'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

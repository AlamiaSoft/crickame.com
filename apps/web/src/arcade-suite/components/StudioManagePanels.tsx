import { useEffect, useMemo, useState } from 'react';
import {
  applyDeterministicWorldDirector,
  designDeterministicFxFromPrompt,
  designDeterministicUiThemeFromPrompt,
  FACTORY_CATALOG_PACKAGES,
  getStudioProjectById,
  getStudioWorkspaceStats,
  patchProjectSlot,
  proposeProjectSlotEditFromPrompt,
  STUDIO_FX_REGISTRY,
  STUDIO_MIGRATION_AUDIT,
  STUDIO_PROJECT_CATALOG,
  STUDIO_UI_REGISTRY,
  type GamePackageV2,
  type StudioFxPreset,
  type StudioProjectManifest,
  type StudioRegistryKind,
  type StudioUiThemeSpec,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  GitFork,
  History,
  Play,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  buildAbsolutePlayUrl,
  shareOrCopyUrl,
} from '../../services/studio-creations';
import {
  PLATFORM_STUDIO_PRESETS,
  getPlatformVisualSettings,
  setPlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { getApiBaseUrl } from '../../services/storage';
import {
  clearAllStudioLocalDrafts,
  deleteStudioProjectDraft,
  getStudioWorkspacePrefs,
  listStudioProjectDrafts,
  loadStudioProjectDraft,
  saveStudioProjectDraft,
  setStudioWorkspacePrefs,
  type StudioWorkspacePreferences,
} from '../../services/studio-slot-runtime';
import {
  fetchCommunityUgcLevels,
  recordCommunityUgcPlay,
  type CommunityUgcLevelDTO,
} from '../../services/ugc-cloud';
import type { UgcGameId } from '../game/arcadeUgc';
import { getGameLabel } from '../game/duel';
import { EditabilityPill, ProjectThumbArtwork } from './StudioSharedVisuals';

const STUDIO_LEVEL_GAMES: Array<{ id: UgcGameId; subtitle: string }> = [
  { id: 'ricochet', subtitle: 'Puzzle Maker' },
  { id: 'horde', subtitle: 'Sector Architect' },
  { id: 'carrom', subtitle: 'Trickshot Maker' },
  { id: 'orbit', subtitle: 'Constellation Editor' },
  { id: 'slice', subtitle: 'Shape Studio' },
  { id: 'classic_ludo', subtitle: 'House Rules Lab' },
  { id: 'ludo', subtitle: 'House Rules Lab' },
  { id: 'merge', subtitle: 'Challenge Designer' },
  { id: 'stack', subtitle: 'Challenge Designer' },
];

export interface StudioRemixTemplatesPanelProps {
  onOpenProject: (project: StudioProjectManifest) => void;
  onSelectGolfMaker: () => void;
  onSelectArcadeStudio: (game: UgcGameId) => void;
  onPlayCommunityLevel?: (level: CommunityUgcLevelDTO) => void;
  onOpenAiBuilder?: () => void;
  myAiGamesCount?: number;
}

export function StudioRemixTemplatesPanel({
  onOpenProject,
  onSelectGolfMaker,
  onSelectArcadeStudio,
  onPlayCommunityLevel,
  onOpenAiBuilder,
  myAiGamesCount = 0,
}: StudioRemixTemplatesPanelProps) {
  const [communityLevels, setCommunityLevels] = useState<CommunityUgcLevelDTO[]>([]);
  const [cloudFactoryPackages, setCloudFactoryPackages] = useState<GamePackageV2[]>([]);
  const [publicRemixCounts, setPublicRemixCounts] = useState<Record<string, number>>({});
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchCommunityUgcLevels().catch(() => [] as CommunityUgcLevelDTO[]),
      fetch(`${getApiBaseUrl()}/api/studio/factory/packages`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { packages?: GamePackageV2[]; publicRemixCounts?: Record<string, number> } | null) => ({
          packages: d?.packages ?? [],
          counts: d?.publicRemixCounts ?? {},
        }))
        .catch(() => ({ packages: [] as GamePackageV2[], counts: {} as Record<string, number> })),
    ]).then(([levels, pkgData]) => {
      if (!active) return;
      setCommunityLevels(levels);
      setCloudFactoryPackages(
        pkgData.packages.filter((p) => p.tier !== 'system' && p.tier !== 'factory_official')
      );
      setPublicRemixCounts(pkgData.counts);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCopySlug = async (slug: string, title: string, preferCopy: boolean) => {
    const outcome = await shareOrCopyUrl({
      title,
      text: `Play ${title} on GamePad`,
      url: buildAbsolutePlayUrl(slug),
      preferCopy,
    });
    if (outcome === 'copied') {
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug((prev) => (prev === slug ? null : prev)), 2000);
    }
  };

  const factoryProjects = STUDIO_PROJECT_CATALOG.filter((p) => p.kind === 'factory_v2');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Branch, Compose &amp; Publish
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Remix, Templates &amp; Level Makers
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Fork Factory V2 games, launch the split-pane V1 AI Builder, design custom UGC courses with Arcade &amp; Board makers, or browse live Community publishes.
          </p>
        </div>
        {onOpenAiBuilder && (
          <button
            type="button"
            onClick={onOpenAiBuilder}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Wand2 className="w-4 h-4" />
            <span>
              Launch AI Game Builder {myAiGamesCount > 0 ? `(${myAiGamesCount})` : ''}
            </span>
          </button>
        )}
      </div>

      {/* Remixable Factory Games */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-white">Remixable Factory V2 Projects</h3>
          <p className="text-[11px] text-slate-400">
            Creates an independent branch; official releases stay untouched.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {factoryProjects.map((proj) => (
            <div
              key={proj.projectId}
              className="rounded-2xl bg-[#0B1222] border border-white/10 overflow-hidden flex flex-col justify-between"
            >
              <ProjectThumbArtwork project={proj} />
              <div className="p-3.5 space-y-2">
                <div>
                  <div className="text-sm font-extrabold text-white">{proj.title}</div>
                  <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{proj.summary}</div>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <EditabilityPill editability={proj.editability} />
                    {(() => {
                      const baseSlug = proj.projectId.replace(/^factory:/, '');
                      const count = publicRemixCounts[baseSlug] || 0;
                      if (count <= 0) return null;
                      return (
                        <a
                          href={`/?remixedFrom=${encodeURIComponent(baseSlug)}`}
                          className="text-[11px] font-bold text-cyan-300 hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
                        >
                          <GitFork className="w-3 h-3" />
                          {count} {count === 1 ? 'Remix' : 'Remixes'}
                        </a>
                      );
                    })()}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    Remix →
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Arcade & Board Level Makers */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-extrabold text-white">Arcade &amp; Board Level Makers</h3>
          <p className="text-[11px] text-slate-400">
            Custom courses, trickshots, sectors, and house rules for standalone games
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={onSelectGolfMaker}
            className="p-3.5 rounded-xl bg-[#0B1222] hover:bg-slate-800/80 border border-emerald-400/35 text-left cursor-pointer transition-colors"
          >
            <div className="text-xs font-extrabold text-white">Pocket Golf — Course Maker</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Rails, bumpers, portals &amp; par targets</div>
          </button>
          {STUDIO_LEVEL_GAMES.map(({ id, subtitle }) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectArcadeStudio(id)}
              className="p-3.5 rounded-xl bg-[#0B1222] hover:bg-slate-800/80 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer transition-colors"
            >
              <div className="text-xs font-extrabold text-white">{getGameLabel(id)}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{subtitle}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Live Community Factory & UGC Feed */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-white">Community Publishes &amp; Remixes</h3>
          <span className="text-xs text-slate-400">
            {loading ? 'Loading...' : `${cloudFactoryPackages.length} Factory · ${communityLevels.length} UGC Levels`}
          </span>
        </div>
        {cloudFactoryPackages.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {cloudFactoryPackages.map((pkg) => (
              <div
                key={pkg.slug}
                className="p-3.5 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">{pkg.spec.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {pkg.tier} · By {pkg.provenance.authorDisplay}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopySlug(pkg.slug, pkg.spec.title, true)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                    aria-label={`Copy URL for ${pkg.spec.title}`}
                  >
                    {copiedSlug === pkg.slug ? (
                      <Check className="w-3.5 h-3.5 text-emerald-300" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopySlug(pkg.slug, pkg.spec.title, false)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-300 cursor-pointer"
                    aria-label={`Share ${pkg.spec.title}`}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                  <a
                    href={`/arcade/play/${pkg.slug}`}
                    className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 no-underline"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Play
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && communityLevels.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {communityLevels.map((lvl) => (
              <div
                key={lvl.id}
                className="p-3.5 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{lvl.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {lvl.gameId === 'golf' ? 'Pocket Golf' : getGameLabel(lvl.gameId as UgcGameId)} · By {lvl.authorName} · {lvl.playsCount} plays
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void recordCommunityUgcPlay(lvl.id);
                    onPlayCommunityLevel?.(lvl);
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Play
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export interface StudioAiDirectorPanelProps {
  initialPrompt?: string;
  onApplyWorldProposal: (world: StudioWorldSpec) => void;
  onApplyProjectProposal?: (manifest: StudioProjectManifest) => void;
  onOpenFxTab?: () => void;
  onOpenUiTab?: () => void;
}

type AiProposalState =
  | {
      kind: 'world';
      summary: string;
      changes: string[];
      willPreserve: string[];
      rejectedNotes: string[];
      source: string;
      worldSpec: StudioWorldSpec;
    }
  | {
      kind: 'project';
      summary: string;
      changes: string[];
      willPreserve: string[];
      rejectedNotes: string[];
      appliedSlots: string[];
      source: string;
      manifest: StudioProjectManifest;
    }
  | {
      kind: 'fx';
      summary: string;
      changes: string[];
      willPreserve: string[];
      rejectedNotes: string[];
      source: string;
      fxPreset: StudioFxPreset;
    }
  | {
      kind: 'ui';
      summary: string;
      changes: string[];
      willPreserve: string[];
      rejectedNotes: string[];
      source: string;
      uiTheme: StudioUiThemeSpec;
    };

export function StudioAiDirectorPanel({
  initialPrompt = '',
  onApplyWorldProposal,
  onApplyProjectProposal,
  onOpenFxTab,
  onOpenUiTab,
}: StudioAiDirectorPanelProps) {
  const editableProjects = useMemo(
    () =>
      STUDIO_PROJECT_CATALOG.filter(
        (p) => p.editability === 'adapted_editable' || p.editability === 'native_editable'
      ),
    []
  );

  const [target, setTarget] = useState('project:game:orbit-snap');
  const [mode, setMode] = useState<'create' | 'modify' | 'transform'>('modify');
  const [prompt, setPrompt] = useState(initialPrompt);
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<AiProposalState | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generateProposal = async () => {
    const clean = prompt.trim();
    if (clean.length < 3) {
      setErrorMsg('Enter at least 3 characters describing the desired creative direction.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
    setAppliedBanner(null);

    try {
      if (target.startsWith('project:')) {
        const projId = target.slice('project:'.length);
        const baseline = getStudioProjectById(projId);
        if (!baseline) {
          setErrorMsg(`Project ${projId} not found.`);
          return;
        }
        const activeDraft = loadStudioProjectDraft(baseline.baseGameId) ?? baseline;
        try {
          const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/project-edit`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              projectId: baseline.projectId,
              manifest: activeDraft,
              prompt: clean,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            manifest?: StudioProjectManifest;
            summary?: string;
            willChange?: string[];
            willPreserve?: string[];
            appliedSlots?: string[];
            rejectedNotes?: string[];
            source?: string;
          };
          if (res.ok && data.manifest) {
            setProposal({
              kind: 'project',
              summary: data.summary ?? clean,
              changes: data.willChange ?? [],
              willPreserve: data.willPreserve ?? ['Original baseline', 'Core gameplay physics'],
              rejectedNotes: data.rejectedNotes ?? [],
              appliedSlots: data.appliedSlots ?? [],
              source: data.source ?? 'ai_director',
              manifest: data.manifest,
            });
            return;
          }
        } catch {
          // Local deterministic fallback below
        }

        const local = proposeProjectSlotEditFromPrompt(activeDraft, clean);
        setProposal({
          kind: 'project',
          summary: local.summary,
          changes: local.willChange,
          willPreserve: local.willPreserve,
          rejectedNotes: local.rejectedNotes,
          appliedSlots: local.appliedSlots,
          source: 'offline_deterministic',
          manifest: local.manifest,
        });
        return;
      }

      if (target === 'fx:design') {
        try {
          const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/fx`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: clean }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            fx?: StudioFxPreset;
            summary?: string;
            changes?: string[];
            source?: string;
          };
          if (res.ok && data.fx) {
            setProposal({
              kind: 'fx',
              summary: data.summary ?? clean,
              changes: data.changes ?? ['Generated custom FX preset'],
              willPreserve: ['Gameplay physics & hitboxes', 'Built-in system FX presets'],
              rejectedNotes: [],
              source: data.source ?? 'ai_director',
              fxPreset: data.fx,
            });
            return;
          }
        } catch {
          // Fallback
        }
        const localFx = designDeterministicFxFromPrompt(clean, STUDIO_FX_REGISTRY[4]);
        setProposal({
          kind: 'fx',
          summary: localFx.summary,
          changes: localFx.changes,
          willPreserve: ['Gameplay physics & hitboxes', 'Built-in system FX presets'],
          rejectedNotes: [],
          source: 'offline_deterministic',
          fxPreset: localFx.fx,
        });
        return;
      }

      if (target === 'ui:design') {
        try {
          const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/ui-theme`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: clean }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            uiTheme?: StudioUiThemeSpec;
            summary?: string;
            changes?: string[];
            source?: string;
          };
          if (res.ok && data.uiTheme) {
            setProposal({
              kind: 'ui',
              summary: data.summary ?? clean,
              changes: data.changes ?? ['Generated UI theme specification'],
              willPreserve: ['Kids Zone COPPA visual isolation', 'Original platform themes'],
              rejectedNotes: [],
              source: data.source ?? 'ai_director',
              uiTheme: data.uiTheme,
            });
            return;
          }
        } catch {
          // Fallback
        }
        const localUi = designDeterministicUiThemeFromPrompt(clean, STUDIO_UI_REGISTRY[0]);
        setProposal({
          kind: 'ui',
          summary: localUi.summary,
          changes: localUi.changes,
          willPreserve: ['Kids Zone COPPA visual isolation', 'Original platform themes'],
          rejectedNotes: [],
          source: 'offline_deterministic',
          uiTheme: localUi.uiTheme,
        });
        return;
      }

      // World synthesis
      try {
        const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/world`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode, prompt: clean }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          worldSpec?: StudioWorldSpec;
          summary?: string;
          changes?: string[];
          source?: string;
        };
        if (res.ok && data.worldSpec) {
          setProposal({
            kind: 'world',
            summary: data.summary ?? clean,
            changes: data.changes ?? ['Synthesized WorldSpec draft'],
            willPreserve: ['Core gameplay physics · Scoring & anti-cheat · Original game release baseline'],
            rejectedNotes: [],
            source: data.source ?? 'ai_provider',
            worldSpec: data.worldSpec,
          });
          return;
        }
      } catch {
        // Offline / local fallback below
      }

      const fallback = applyDeterministicWorldDirector({ mode, prompt: clean });
      setProposal({
        kind: 'world',
        summary: fallback.summary,
        changes: fallback.changes,
        willPreserve: ['Core gameplay physics · Scoring & anti-cheat · Original game release baseline'],
        rejectedNotes: [],
        source: 'offline_deterministic',
        worldSpec: fallback.worldSpec,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyProposal = () => {
    if (!proposal) return;
    if (proposal.kind === 'project') {
      saveStudioProjectDraft(proposal.manifest);
      setAppliedBanner(`Saved draft remix for ${proposal.manifest.title}.`);
      onApplyProjectProposal?.(proposal.manifest);
      return;
    }
    if (proposal.kind === 'world') {
      onApplyWorldProposal(proposal.worldSpec);
      return;
    }
    if (proposal.kind === 'fx') {
      try {
        const key = 'gamepad_studio_custom_fx_v1';
        const raw = window.localStorage.getItem(key);
        const list = raw ? (JSON.parse(raw) as unknown[]) : [];
        const nextItem = {
          preset: proposal.fxPreset,
          config: {
            primaryColor: proposal.fxPreset.primaryColor,
            secondaryColor: proposal.fxPreset.secondaryColor ?? '#FFFFFF',
            intensity: 1,
            speed: 1,
            scale: 1,
          },
        };
        window.localStorage.setItem(key, JSON.stringify([nextItem, ...list].slice(0, 24)));
      } catch {
        // ignore storage
      }
      onOpenFxTab?.();
      return;
    }
    if (proposal.kind === 'ui') {
      try {
        const key = 'gamepad_studio_custom_ui_v1';
        const raw = window.localStorage.getItem(key);
        const list = raw ? (JSON.parse(raw) as unknown[]) : [];
        const t = proposal.uiTheme.tokens;
        const nextItem = {
          spec: proposal.uiTheme,
          config: {
            bgHex: String(t.bgVoid ?? '#07090F'),
            surfaceHex: String(t.surface ?? '#101728'),
            primaryHex: String(t.primary ?? '#2BE4FF'),
            secondaryHex: String(t.secondary ?? '#9B83FF'),
            glassOpacity: Number(t.surfaceOpacity ?? 0.82),
            blurPx: Number(t.backdropBlur ?? 14),
            neonGlow: Number(t.neonGlow ?? 0.3),
            glowBlur: Number(t.glowBlur ?? 0.4),
            lighting: Number(t.lighting ?? 0.9),
            visualStyle: t.visualStyle === 'classic_club' ? 'classic_club' : 'gamepad_neon',
          },
        };
        window.localStorage.setItem(key, JSON.stringify([nextItem, ...list].slice(0, 24)));
      } catch {
        // ignore storage
      }
      onOpenUiTab?.();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Natural Language Creation &amp; Editing
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            AI Director
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Inspect existing Studio projects or synthesize Worlds, FX presets, and UI themes through validated Studio contracts before applying non-destructive drafts.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-violet-500/20 border border-violet-400/30 text-violet-200 text-[11px] font-bold">
          Project-aware · Preview before apply
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#16233E] to-[#1D1B38] border border-violet-400/35 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">Creative Instruction</h3>
            <div className="flex items-center gap-1">
              {(['create', 'modify', 'transform'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                    mode === m ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-200'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-300">Target context</label>
            <select
              aria-label="AI Director target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full rounded-xl bg-[#0A101E] border border-white/15 px-3 py-2 text-xs text-white"
            >
              <optgroup label="Adapted Pilot &amp; Factory Projects">
                {editableProjects.map((p) => (
                  <option key={p.projectId} value={`project:${p.projectId}`}>
                    Project — {p.title} ({p.editability === 'adapted_editable' ? 'Pilot Slots' : 'Factory V2'})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Standalone Worlds">
                <option value="world:orbit-classic-cosmos">World — Classic Cosmos (Orbit Snap)</option>
                <option value="world:floating-islands">World — Floating Sky Islands</option>
                <option value="world:new">New Standalone World Draft</option>
              </optgroup>
              <optgroup label="FX &amp; UI Systems">
                <option value="fx:design">FX Library — Synthesize Particle / Trail Preset</option>
                <option value="ui:design">UI Library — Synthesize HUD &amp; Lighting Theme</option>
              </optgroup>
            </select>
          </div>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            placeholder="Transform Orbit Snap into a fiery volcanic cosmos with golden ember trails..."
            className="w-full rounded-xl bg-[#0A101E] border border-white/15 p-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
          />

          {errorMsg && <div className="text-xs text-amber-300">{errorMsg}</div>}
          {appliedBanner && <div className="text-xs text-emerald-300 font-bold">{appliedBanner}</div>}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">Drafts never mutate official baselines</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void generateProposal()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Synthesizing...' : 'Generate Proposal ↗'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-white">AI Capabilities Status</h3>
          {[
            ['Create / transform worlds', 'Ready', 'bg-emerald-500/20 text-emerald-300'],
            ['Generate / remix 4×2 sprite sheets', 'Ready (Quota)', 'bg-emerald-500/20 text-emerald-300'],
            ['Compose & certify Factory V2 packages', 'Ready (MCP)', 'bg-emerald-500/20 text-emerald-300'],
            ['Patch adapted standalone project slots', 'Ready (Live)', 'bg-emerald-500/20 text-emerald-300'],
            ['Tune FX & UI theme presets via AI', 'Ready (Live)', 'bg-emerald-500/20 text-emerald-300'],
          ].map(([label, badge, cls]) => (
            <div
              key={label}
              className="p-2.5 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2 text-xs"
            >
              <span className="text-slate-200 font-semibold">{label}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{badge}</span>
            </div>
          ))}
          <p className="text-[11px] text-slate-400 pt-1">
            AI operates strictly through validated Studio schemas and 31 scoped creator MCP tools—never arbitrary generated runtime code.
          </p>
        </div>
      </div>

      {/* Proposed Change Review */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">Proposed Change Review</h3>
            <p className="text-[11px] text-slate-400">
              {proposal
                ? `${proposal.summary} (${proposal.source})`
                : 'Generate a proposal above to inspect explicit diffs before applying.'}
            </p>
          </div>
          {proposal && (
            <button
              type="button"
              onClick={handleApplyProposal}
              className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              {proposal.kind === 'project'
                ? `Apply Proposal & Open ${proposal.manifest.title} →`
                : proposal.kind === 'fx'
                  ? 'Save & Open in FX Library →'
                  : proposal.kind === 'ui'
                    ? 'Save & Open in UI Library →'
                    : 'Open & Preview in World Studio →'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
            <div className="font-bold text-cyan-300">Will change</div>
            <div className="text-slate-300">
              {proposal ? proposal.changes.join(' · ') : 'Awaiting proposal'}
            </div>
            {proposal && proposal.rejectedNotes.length > 0 && (
              <div className="text-amber-300 text-[11px] pt-1">
                Preservation notice: {proposal.rejectedNotes.join(' ')}
              </div>
            )}
          </div>
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10 space-y-1">
            <div className="font-bold text-emerald-300">Will preserve</div>
            <div className="text-slate-300">
              {proposal
                ? proposal.willPreserve.join(' · ')
                : 'Core gameplay physics · Scoring & anti-cheat · Original game release baseline'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export interface StudioImportsMigrationPanelProps {
  onOpenProjectById?: (projectId: string) => void;
  onNavigateTab?: (tab: 'worlds' | 'assets' | 'effects' | 'ui') => void;
}

export function StudioImportsMigrationPanel({
  onOpenProjectById,
  onNavigateTab,
}: StudioImportsMigrationPanelProps) {
  const [gameFilter, setGameFilter] = useState('all');
  const [auditMessage, setAuditMessage] = useState<string | null>(null);
  const stats = getStudioWorkspaceStats();

  const rows = STUDIO_MIGRATION_AUDIT.filter(
    (r) => gameFilter === 'all' || r.pilotWave === gameFilter
  );

  const runLiveAudit = () => {
    const drafts = listStudioProjectDrafts();
    const totalSlots = STUDIO_PROJECT_CATALOG.reduce((acc, p) => acc + p.slots.length, 0);
    const editableSlots = STUDIO_PROJECT_CATALOG.reduce(
      (acc, p) => acc + p.slots.filter((s) => s.editability !== 'reference_only').length,
      0
    );
    setAuditMessage(
      `Live scan verified ${STUDIO_PROJECT_CATALOG.length} projects, ${editableSlots}/${totalSlots} editable visual slots, ${stats.harvestedWorldCount} harvested worlds, and ${drafts.length} active local draft(s).`
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Existing Game Audit &amp; Non-Destructive Rollout
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Imports &amp; Migration
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Verified repository audit tracking which assets are already extracted, which games are Phase 2 Pilots, and which standalone engines await Visual Slot Adapters.
          </p>
        </div>
        <button
          type="button"
          onClick={runLiveAudit}
          className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>Run Live Audit</span>
        </button>
      </div>

      {auditMessage && (
        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {auditMessage}
        </div>
      )}

      {/* Live Computed Migration KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#101728] border border-white/10">
          <div className="text-[11px] text-slate-400 font-semibold">Reusable registry items</div>
          <div className="font-mono text-2xl font-extrabold text-white mt-1">
            {stats.totalReusableAssets}
          </div>
          <div className="text-[10px] text-emerald-300">Live in 4 Studio registries</div>
        </div>
        <div className="p-4 rounded-2xl bg-[#101728] border border-white/10">
          <div className="text-[11px] text-slate-400 font-semibold">Native &amp; Pilot projects</div>
          <div className="font-mono text-2xl font-extrabold text-white mt-1">
            {stats.nativeEditableProjects + stats.adaptedEditableProjects}
          </div>
          <div className="text-[10px] text-emerald-300">
            {stats.nativeEditableProjects} Factory/V1 · {stats.adaptedEditableProjects} Pilots
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-[#101728] border border-white/10">
          <div className="text-[11px] text-slate-400 font-semibold">Harvested game worlds</div>
          <div className="font-mono text-2xl font-extrabold text-white mt-1">
            {stats.harvestedWorldCount}
          </div>
          <div className="text-[10px] text-cyan-300">Orbit Snap · Hellfire · 3D Kit</div>
        </div>
        <div className="p-4 rounded-2xl bg-[#101728] border border-white/10">
          <div className="text-[11px] text-slate-400 font-semibold">Standalone awaiting adapters</div>
          <div className="font-mono text-2xl font-extrabold text-white mt-1">
            {stats.referenceOnlyProjects}
          </div>
          <div className="text-[10px] text-amber-300">Original routes stay untouched</div>
        </div>
      </div>

      {/* Audit Table */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">Verified Migration Inventory</h3>
            <p className="text-[11px] text-slate-400">
              Jump straight from any audit family to its Project Inspector, World Registry, or Asset Library.
            </p>
          </div>
          <select
            aria-label="Filter migration wave"
            value={gameFilter}
            onChange={(e) => setGameFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#0B1222] border border-white/15 text-xs font-semibold text-slate-200"
          >
            <option value="all">All rollout waves</option>
            <option value="factory_native">Factory Native</option>
            <option value="mvp_pilot">Phase 2 MVP Pilots</option>
            <option value="wave_a">Wave A (3D &amp; Action 2D)</option>
            <option value="wave_b">Wave B (Isometric 2.5D)</option>
            <option value="wave_c">Wave C (Legacy 2D, DOM &amp; Kids)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-3 font-semibold">Game / Family</th>
                <th className="py-2 pr-3 font-semibold">Component Family</th>
                <th className="py-2 pr-3 font-semibold">Current State</th>
                <th className="py-2 pr-3 font-semibold">Rollout Notes</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3 font-bold text-white whitespace-nowrap">{row.gameName}</td>
                  <td className="py-2.5 pr-3">{row.componentFamily}</td>
                  <td className="py-2.5 pr-3">
                    <EditabilityPill editability={row.editability} />
                  </td>
                  <td className="py-2.5 pr-3 text-slate-400">{row.notes}</td>
                  <td className="py-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      {onOpenProjectById && (
                        <button
                          type="button"
                          onClick={() => onOpenProjectById(row.gameId)}
                          className="px-2 py-1 rounded-lg bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-200 text-[11px] font-bold cursor-pointer"
                        >
                          Inspect
                        </button>
                      )}
                      {onNavigateTab && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateTab(
                              row.id.includes('world') || row.id.includes('hellfire')
                                ? 'worlds'
                                : row.id.includes('fx')
                                  ? 'effects'
                                  : 'assets'
                            )
                          }
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-semibold cursor-pointer"
                        >
                          Library →
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

interface CloudProjectSummary {
  id: string;
  slug: string;
  baseGameId: string;
  title: string;
  author: string;
  revision: number;
  manifest: StudioProjectManifest;
  changesSummary: string;
  updatedAt: number;
}

interface CloudRevisionRowDto {
  id: string;
  revision: number;
  label: string;
  author: string;
  createdAt: number;
  manifest: StudioProjectManifest;
}

interface CloudAssetVersionDto {
  id: string;
  registry: StudioRegistryKind;
  assetId: string;
  version: number;
  name: string;
  sourceGameId: string;
  author: string;
  payload: Record<string, unknown>;
  createdAt: number;
}

export interface StudioVersionsPanelProps {
  onOpenProjectById?: (projectId: string) => void;
}

export function StudioVersionsPanel({ onOpenProjectById }: StudioVersionsPanelProps) {
  const [filter, setFilter] = useState<'all' | 'cloud' | 'local' | 'assets' | 'factory'>('all');
  const [packages, setPackages] = useState<GamePackageV2[]>([]);
  const [cloudProjects, setCloudProjects] = useState<CloudProjectSummary[]>([]);
  const [assetVersions, setAssetVersions] = useState<CloudAssetVersionDto[]>([]);
  const [localDrafts, setLocalDrafts] = useState<StudioProjectManifest[]>(() =>
    listStudioProjectDrafts()
  );
  const [expandedSlug, setExpandedSlug] = useState<string | null>(null);
  const [revisionsBySlug, setRevisionsBySlug] = useState<Record<string, CloudRevisionRowDto[]>>({});
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = async () => {
    setRefreshing(true);
    setLocalDrafts(listStudioProjectDrafts());
    try {
      const [pkgData, projData, wReg, mReg, fReg, uReg] = await Promise.all([
        fetch(`${getApiBaseUrl()}/api/studio/factory/packages`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${getApiBaseUrl()}/api/studio/projects`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${getApiBaseUrl()}/api/studio/registries/world`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${getApiBaseUrl()}/api/studio/registries/material`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${getApiBaseUrl()}/api/studio/registries/fx`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`${getApiBaseUrl()}/api/studio/registries/ui_theme`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      if (Array.isArray(pkgData?.packages)) setPackages(pkgData.packages);
      if (Array.isArray(projData?.cloudProjects)) setCloudProjects(projData.cloudProjects);

      const mergedAssets: CloudAssetVersionDto[] = [];
      for (const reg of [wReg, mReg, fReg, uReg]) {
        if (Array.isArray(reg?.cloudVersions)) {
          mergedAssets.push(...(reg.cloudVersions as CloudAssetVersionDto[]));
        }
      }
      mergedAssets.sort((a, b) => b.createdAt - a.createdAt);
      setAssetVersions(mergedAssets);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const toggleInspectRevisions = async (slug: string) => {
    if (expandedSlug === slug) {
      setExpandedSlug(null);
      return;
    }
    setExpandedSlug(slug);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/projects/${encodeURIComponent(slug)}`);
      const data = (await res.json().catch(() => ({}))) as { revisions?: CloudRevisionRowDto[] };
      if (Array.isArray(data.revisions)) {
        setRevisionsBySlug((prev) => ({ ...prev, [slug]: data.revisions! }));
      }
    } catch {
      // ignore network error
    }
  };

  const handleRollback = async (slug: string, revision: number) => {
    setStatusMsg(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/projects/${encodeURIComponent(slug)}/rollback`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, author: 'Creator' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        rolledBack?: boolean;
        revision?: number;
        error?: string;
      };
      if (res.ok && data.rolledBack) {
        setStatusMsg(`Rolled back "${slug}" to v${revision} (created new snapshot v${data.revision}).`);
        await loadAll();
        const revRes = await fetch(`${getApiBaseUrl()}/api/studio/projects/${encodeURIComponent(slug)}`);
        const revJson = (await revRes.json().catch(() => ({}))) as { revisions?: CloudRevisionRowDto[] };
        if (Array.isArray(revJson.revisions)) {
          setRevisionsBySlug((prev) => ({ ...prev, [slug]: revJson.revisions! }));
        }
        return;
      }
      setStatusMsg(data.error ?? 'Rollback failed.');
    } catch {
      setStatusMsg('Could not reach cloud API for rollback.');
    }
  };

  const handleAdoptAssetVersion = (av: CloudAssetVersionDto) => {
    let adoptedCount = 0;
    const updatedDrafts = localDrafts.map((draft) => {
      const matchingSlot = draft.slots.find(
        (s) =>
          s.editability !== 'reference_only' &&
          (s.activeRef ?? s.defaultRef).assetId === av.assetId &&
          (s.activeRef ?? s.defaultRef).version < av.version
      );
      if (!matchingSlot) return draft;
      const res = patchProjectSlot(
        draft,
        matchingSlot.slotId,
        { registry: av.registry, assetId: av.assetId, version: av.version },
        av.payload,
        'Creator'
      );
      if (res.ok) {
        saveStudioProjectDraft(res.manifest);
        adoptedCount += 1;
        return res.manifest;
      }
      return draft;
    });
    setLocalDrafts(updatedDrafts);
    setStatusMsg(
      adoptedCount > 0
        ? `Adopted ${av.assetId}@v${av.version} into ${adoptedCount} local draft(s).`
        : `No local drafts pinned to an older version of ${av.assetId}. Open a Pilot Editor to assign v${av.version} directly.`
    );
  };

  const displayPackages = packages.length > 0 ? packages : [...FACTORY_CATALOG_PACKAGES];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Traceability, Snapshots &amp; Safe Rollback
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Versions &amp; History
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Inspect cloud remix revisions, rollback non-destructively, manage local Pilot drafts, and adopt immutable `studio_asset_versions`.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={refreshing}
          className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh History</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', `All (${cloudProjects.length + localDrafts.length + assetVersions.length + displayPackages.length})`],
            ['cloud', `Cloud Remixes (${cloudProjects.length})`],
            ['local', `Local Drafts (${localDrafts.length})`],
            ['assets', `Cloud Asset Versions (${assetVersions.length})`],
            ['factory', `Factory Lineage (${displayPackages.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
              filter === id
                ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                : 'bg-[#101728] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* Local Drafts */}
      {(filter === 'all' || filter === 'local') && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">Local Workspace Drafts</h3>
            <span className="text-[11px] text-slate-400">{localDrafts.length} active</span>
          </div>
          {localDrafts.length === 0 ? (
            <p className="text-xs text-slate-400">
              No local Pilot drafts modified yet. Edit Orbit Snap, Domino Spark 3D, GridLock, or Daily Flip to create a non-destructive draft.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {localDrafts.map((draft) => {
                const modCount = draft.slots.filter((s) => s.activeRef).length;
                return (
                  <div
                    key={draft.projectId}
                    className="p-3.5 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">{draft.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">
                        {modCount} customized slot(s) · {draft.baseGameId}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onOpenProjectById && (
                        <button
                          type="button"
                          onClick={() => onOpenProjectById(draft.baseGameId)}
                          className="px-2.5 py-1.5 rounded-lg bg-cyan-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          deleteStudioProjectDraft(draft.baseGameId);
                          setLocalDrafts(listStudioProjectDrafts());
                          setStatusMsg(`Discarded local draft for ${draft.title}.`);
                        }}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 cursor-pointer"
                        title="Discard draft"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Cloud Remixes & Revision Rollback */}
      {(filter === 'all' || filter === 'cloud') && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">Cloud Remixes &amp; Revision History</h3>
            <span className="text-[11px] text-slate-400">{cloudProjects.length} published</span>
          </div>
          {cloudProjects.length === 0 ? (
            <p className="text-xs text-slate-400">
              No cloud project remixes published yet. Open any Pilot Editor and click &quot;Save &amp; Share Cloud Remix&quot;.
            </p>
          ) : (
            <div className="space-y-2.5">
              {cloudProjects.map((cp) => {
                const isOpen = expandedSlug === cp.slug;
                const revs = revisionsBySlug[cp.slug] ?? [];
                return (
                  <div
                    key={cp.slug}
                    className="rounded-xl bg-[#0B1222] border border-white/10 p-3.5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-extrabold text-white">{cp.title}</span>
                          <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 font-mono text-[10px] font-bold">
                            v{cp.revision}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          slug: <span className="font-mono text-slate-300">{cp.slug}</span> · {cp.changesSummary}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <a
                          href={`${cp.manifest.route}?studioProject=${encodeURIComponent(cp.slug)}`}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Play</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void toggleInspectRevisions(cp.slug)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <History className="w-3 h-3" />
                          <span>Revisions</span>
                          {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-white/10 pt-2.5 space-y-1.5">
                        {revs.length === 0 ? (
                          <div className="text-[11px] text-slate-400">Loading revisions...</div>
                        ) : (
                          revs.map((rev) => (
                            <div
                              key={rev.id}
                              className="p-2.5 rounded-lg bg-[#101728] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-mono font-bold text-cyan-300">v{rev.revision}</span>{' '}
                                <span className="text-slate-200">{rev.label}</span>{' '}
                                <span className="text-slate-500">by {rev.author}</span>
                              </div>
                              {rev.revision !== cp.revision && (
                                <button
                                  type="button"
                                  onClick={() => void handleRollback(cp.slug, rev.revision)}
                                  className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Rollback to v{rev.revision}</span>
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Cloud Asset Versions */}
      {(filter === 'all' || filter === 'assets') && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">Immutable Cloud Asset Versions (`studio_asset_versions`)</h3>
            <span className="text-[11px] text-slate-400">{assetVersions.length} versioned snapshots</span>
          </div>
          {assetVersions.length === 0 ? (
            <p className="text-xs text-slate-400">
              No custom asset versions published yet. Use &quot;Publish Cloud Version&quot; inside Asset Library, Effects, or UI Library.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {assetVersions.map((av) => (
                <div
                  key={av.id}
                  className="p-3 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-white truncate">
                      {av.name} <span className="font-mono text-cyan-300">@v{av.version}</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {av.registry}:{av.assetId} · by {av.author}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdoptAssetVersion(av)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/35 text-violet-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Adopt</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Factory Lineage */}
      {(filter === 'all' || filter === 'factory') && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <h3 className="text-sm font-extrabold text-white">Factory V2 Package Lineage</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Project</th>
                  <th className="py-2 pr-3 font-semibold">Schema Version</th>
                  <th className="py-2 pr-3 font-semibold">Provenance / Parent</th>
                  <th className="py-2 font-semibold">Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-slate-200">
                {displayPackages.map((pkg) => (
                  <tr key={pkg.slug}>
                    <td className="py-2.5 pr-3 font-bold text-white">{pkg.spec.title}</td>
                    <td className="py-2.5 pr-3 font-mono text-cyan-300">v{pkg.spec.schemaVersion}</td>
                    <td className="py-2.5 pr-3 text-slate-400">
                      {pkg.provenance.remixedFromSlug
                        ? `Forked from ${pkg.provenance.remixedFromSlug}`
                        : `Original (${pkg.provenance.authorDisplay})`}
                    </td>
                    <td className="py-2.5">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-bold uppercase">
                        {pkg.tier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function StudioSettingsPanel() {
  const [visualSettings, setVisualSettingsState] = useState<PlatformVisualSettings>(() =>
    getPlatformVisualSettings()
  );
  const [prefs, setPrefs] = useState<StudioWorkspacePreferences>(() => getStudioWorkspacePrefs());
  const [draftCount, setDraftCount] = useState(() => listStudioProjectDrafts().length);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const updateStudioField = (
    key: keyof PlatformVisualSettings['studio'],
    value: number
  ) => {
    const next = setPlatformVisualSettings({
      visualStyle: visualSettings.visualStyle,
      studio: { ...visualSettings.studio, [key]: value },
    });
    setVisualSettingsState(next);
  };

  const updatePref = (patch: Partial<StudioWorkspacePreferences>) => {
    const next = setStudioWorkspacePrefs(patch);
    setPrefs(next);
    setStatusMsg('Saved Studio workspace preference.');
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
          Workspace &amp; Platform Lighting Defaults
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
          Studio Settings
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
          Configure live Platform Visual Settings (`neonGlow`, `glowBlur`, `lighting`, `neonRim`), Studio preview preferences, and safety policies.
        </p>
      </div>

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-white">Global Visual Lighting Presets</h3>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORM_STUDIO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    const next = setPlatformVisualSettings({
                      visualStyle: 'gamepad_neon',
                      studio: preset.studio,
                    });
                    setVisualSettingsState(next);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyan-400 hover:text-slate-950 text-[11px] font-bold text-slate-200 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Neon Glow</span>
                <span className="font-mono text-cyan-300">{Math.round(visualSettings.studio.neonGlow * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(visualSettings.studio.neonGlow * 100)}
                onChange={(e) => updateStudioField('neonGlow', Number(e.target.value) / 100)}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Glow Blur</span>
                <span className="font-mono text-cyan-300">{Math.round(visualSettings.studio.glowBlur * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(visualSettings.studio.glowBlur * 100)}
                onChange={(e) => updateStudioField('glowBlur', Number(e.target.value) / 100)}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Studio Lighting</span>
                <span className="font-mono text-cyan-300">{Math.round(visualSettings.studio.lighting * 100)}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={140}
                value={Math.round(visualSettings.studio.lighting * 100)}
                onChange={(e) => updateStudioField('lighting', Number(e.target.value) / 100)}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>

        <div className="space-y-4">
          {/* Workspace Preferences */}
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-white">Workspace Preferences</h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B1222] border border-white/10">
                <span className="font-semibold text-slate-200">Default Factory Preview Renderer</span>
                <div className="flex gap-1">
                  {(['auto', '2d', '3d'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updatePref({ defaultPreviewRenderer: r })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase cursor-pointer ${
                        prefs.defaultPreviewRenderer === r
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B1222] border border-white/10 cursor-pointer">
                <span className="font-semibold text-slate-200">Show floating Remix bar inside launched remixes</span>
                <input
                  type="checkbox"
                  checked={prefs.showRemixBanner}
                  onChange={(e) => updatePref({ showRemixBanner: e.target.checked })}
                  className="accent-cyan-400 w-4 h-4"
                />
              </label>

              <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#0B1222] border border-white/10 cursor-pointer">
                <span className="font-semibold text-slate-200">Auto-save Pilot slot drafts locally</span>
                <input
                  type="checkbox"
                  checked={prefs.autoSaveDrafts}
                  onChange={(e) => updatePref({ autoSaveDrafts: e.target.checked })}
                  className="accent-cyan-400 w-4 h-4"
                />
              </label>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-400">{draftCount} saved local draft(s)</span>
                <button
                  type="button"
                  onClick={() => {
                    const cleared = clearAllStudioLocalDrafts();
                    setDraftCount(0);
                    setStatusMsg(`Cleared ${cleared} local Studio draft(s). Official baselines remain untouched.`);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-amber-400/35 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear Local Drafts</span>
                </button>
              </div>
            </div>
          </div>

          {/* Policies */}
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Safety &amp; Compatibility Policies</span>
            </div>
            {[
              ['Preserve original game versions', 'Always on', 'bg-emerald-500/20 text-emerald-300'],
              ['Require preview / certification before publish', 'On (8 gates)', 'bg-emerald-500/20 text-emerald-300'],
              ['Pin shared asset versions in remixes', 'Enforced', 'bg-emerald-500/20 text-emerald-300'],
              ['Arbitrary generated runtime code', 'Disabled', 'bg-slate-700/60 text-slate-300'],
            ].map(([label, state, cls]) => (
              <div
                key={label}
                className="p-2.5 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-slate-200 font-semibold">{label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{state}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

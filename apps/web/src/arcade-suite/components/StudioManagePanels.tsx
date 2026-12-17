import { useEffect, useState } from 'react';
import {
  applyDeterministicWorldDirector,
  FACTORY_CATALOG_PACKAGES,
  getStudioWorkspaceStats,
  STUDIO_MIGRATION_AUDIT,
  STUDIO_PROJECT_CATALOG,
  type GamePackageV2,
  type StudioProjectManifest,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import { Play, ShieldCheck, Wand2 } from 'lucide-react';
import {
  PLATFORM_STUDIO_PRESETS,
  getPlatformVisualSettings,
  setPlatformVisualSettings,
  type PlatformVisualSettings,
} from '../../services/platform-visual-settings';
import { getApiBaseUrl } from '../../services/storage';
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchCommunityUgcLevels().catch(() => [] as CommunityUgcLevelDTO[]),
      fetch(`${getApiBaseUrl()}/api/studio/factory/packages`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { packages?: GamePackageV2[] } | null) => d?.packages ?? [])
        .catch(() => [] as GamePackageV2[]),
    ]).then(([levels, pkgs]) => {
      if (!active) return;
      setCommunityLevels(levels);
      setCloudFactoryPackages(pkgs);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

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
                  <EditabilityPill editability={proj.editability} />
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold cursor-pointer"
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
                <a
                  href={`/arcade/play/${pkg.slug}`}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-current" />
                  Play
                </a>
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
}

export function StudioAiDirectorPanel({
  initialPrompt = '',
  onApplyWorldProposal,
}: StudioAiDirectorPanelProps) {
  const [target, setTarget] = useState('world:orbit-classic-cosmos');
  const [mode, setMode] = useState<'create' | 'modify' | 'transform'>('modify');
  const [prompt, setPrompt] = useState(initialPrompt);
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<{
    summary: string;
    changes: string[];
    source: string;
    worldSpec: StudioWorldSpec;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const generateProposal = async () => {
    const clean = prompt.trim();
    if (clean.length < 3) {
      setErrorMsg('Enter at least 3 characters describing the desired creative direction.');
      return;
    }
    setBusy(true);
    setErrorMsg(null);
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
          summary: data.summary ?? clean,
          changes: data.changes ?? ['Synthesized WorldSpec draft'],
          source: data.source ?? 'ai_provider',
          worldSpec: data.worldSpec,
        });
        return;
      }
    } catch {
      // Offline / local fallback below
    } finally {
      setBusy(false);
    }

    const fallback = applyDeterministicWorldDirector({ mode, prompt: clean });
    setProposal({
      summary: fallback.summary,
      changes: fallback.changes,
      source: 'offline_deterministic',
      worldSpec: fallback.worldSpec,
    });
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
            Draft non-destructive world, lighting, and schema proposals through validated Studio contracts before applying to World Studio or Factory V2.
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
              <option value="world:orbit-classic-cosmos">World — Classic Cosmos (Orbit Snap)</option>
              <option value="world:floating-islands">World — Floating Sky Islands</option>
              <option value="factory:cat-jump">Factory V2 — Cat Jump World Slot</option>
              <option value="new">New Standalone World Draft</option>
            </select>
          </div>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={5}
            placeholder="Make the nebula more subtle, add emerald shooting sparks, and warm up the horizon rim light. Keep core gameplay and original version intact."
            className="w-full rounded-xl bg-[#0A101E] border border-white/15 p-3 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
          />

          {errorMsg && <div className="text-xs text-amber-300">{errorMsg}</div>}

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
            ['Patch adapted standalone project slots', 'Phase 2/4', 'bg-amber-500/20 text-amber-200'],
            ['Tune FX & UI theme presets via AI', 'Phase 4', 'bg-violet-500/20 text-violet-200'],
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
            AI operates strictly through validated Studio schemas and 25 scoped MCP tools—never arbitrary generated runtime code.
          </p>
        </div>
      </div>

      {/* Proposed Change Review */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">Proposed Change Review</h3>
            <p className="text-[11px] text-slate-400">
              {proposal ? `${proposal.summary} (${proposal.source})` : 'Generate a proposal above to inspect explicit diffs before applying.'}
            </p>
          </div>
          {proposal && (
            <button
              type="button"
              onClick={() => onApplyWorldProposal(proposal.worldSpec)}
              className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold cursor-pointer"
            >
              Open &amp; Preview in World Studio →
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10">
            <div className="font-bold text-cyan-300 mb-1">Will change</div>
            <div className="text-slate-300">
              {proposal ? proposal.changes.join(' · ') : 'Awaiting proposal'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10">
            <div className="font-bold text-emerald-300 mb-1">Will preserve</div>
            <div className="text-slate-300">
              Core gameplay physics · Scoring &amp; anti-cheat · Original game release baseline
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudioImportsMigrationPanel() {
  const [gameFilter, setGameFilter] = useState('all');
  const stats = getStudioWorkspaceStats();

  const rows = STUDIO_MIGRATION_AUDIT.filter(
    (r) => gameFilter === 'all' || r.pilotWave === gameFilter
  );

  return (
    <div className="space-y-4">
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
          <div className="text-[11px] text-slate-400 font-semibold">Native editable projects</div>
          <div className="font-mono text-2xl font-extrabold text-white mt-1">
            {stats.nativeEditableProjects}
          </div>
          <div className="text-[10px] text-emerald-300">Factory V2 + Studio V1</div>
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
              Source of truth anchored in docs/studio/UNIFIED-CREATOR-STUDIO-ARCHITECTURE.md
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
                <th className="py-2 pr-3 font-semibold">Examples</th>
                <th className="py-2 pr-3 font-semibold">Current State</th>
                <th className="py-2 font-semibold">Rollout Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2.5 pr-3 font-bold text-white whitespace-nowrap">{row.gameName}</td>
                  <td className="py-2.5 pr-3">{row.componentFamily}</td>
                  <td className="py-2.5 pr-3 text-slate-400">{row.examples}</td>
                  <td className="py-2.5 pr-3">
                    <EditabilityPill editability={row.editability} />
                  </td>
                  <td className="py-2.5 text-slate-400">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function StudioVersionsPanel() {
  const [packages, setPackages] = useState<GamePackageV2[]>([]);

  useEffect(() => {
    let active = true;
    fetch(`${getApiBaseUrl()}/api/studio/factory/packages`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { packages?: GamePackageV2[] } | null) => {
        if (active && Array.isArray(d?.packages)) setPackages(d.packages);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const displayPackages = packages.length > 0 ? packages : [...FACTORY_CATALOG_PACKAGES];

  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
          Traceability &amp; Safe Rollback
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
          Versions &amp; History
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
          Live Factory package lineage alongside World Studio&apos;s non-destructive 30-step revision stack. Phase 3 adds D1 `studio_asset_versions` immutable snapshots.
        </p>
      </div>

      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-white">Package Provenance &amp; Remix Lineage</h3>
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

      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2">
        <h3 className="text-sm font-extrabold text-white">Versioning Invariants</h3>
        <ul className="text-xs text-slate-300 list-disc pl-5 space-y-1.5">
          <li>Original game releases stay immutable baselines (`isOfficialBaseline: true`).</li>
          <li>Studio edits fork into independent drafts or remixes via `patchProjectSlot()`.</li>
          <li>Shared assets pin to explicit integer versions (`assetId@v1`) with frozen snapshots so upstream updates never break existing games.</li>
        </ul>
      </div>
    </div>
  );
}

export function StudioSettingsPanel() {
  const [visualSettings, setVisualSettingsState] = useState<PlatformVisualSettings>(() =>
    getPlatformVisualSettings()
  );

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
          Configure live Platform Visual Settings (`neonGlow`, `glowBlur`, `lighting`, `neonRim`) synced across Studio, 3D arenas, and global CSS custom properties.
        </p>
      </div>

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

        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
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
              className="p-3 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2 text-xs"
            >
              <span className="text-slate-200 font-semibold">{label}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cls}`}>{state}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

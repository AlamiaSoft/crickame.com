import { useEffect, useMemo, useState } from 'react';
import {
  getStudioProjectById,
  getStudioWorkspaceStats,
  STUDIO_WORLD_REGISTRY,
  type StudioProjectManifest,
} from '@crickiq/game-engine';
import { Globe, Layers, Plus, Sparkles, Wand2, Wrench } from 'lucide-react';
import { getApiBaseUrl } from '../../services/storage';
import { listStudioProjectDrafts } from '../../services/studio-slot-runtime';
import {
  EditabilityPill,
  ProjectThumbArtwork,
  readRecentStudioProjectIds,
} from './StudioSharedVisuals';

export type StudioOverviewNavTarget =
  | 'visual-remix'
  | 'my-remixes'
  | 'projects'
  | 'worlds'
  | 'assets'
  | 'effects'
  | 'ui'
  | 'audio'
  | 'juicekit'
  | 'remix'
  | 'ai'
  | 'imports'
  | 'versions'
  | 'settings';

export interface StudioOverviewPanelProps {
  cloudPackageCount: number;
  cloudWorldCount: number;
  myRemixCount?: number;
  onNavigate: (tab: StudioOverviewNavTarget) => void;
  onOpenVisualRemix?: (baseSlug?: string) => void;
  onOpenProject: (project: StudioProjectManifest) => void;
  onOpenCreate: () => void;
  onRunAiDirection: (prompt: string) => void;
}

export function StudioOverviewPanel({
  cloudPackageCount,
  cloudWorldCount,
  myRemixCount = 0,
  onNavigate,
  onOpenVisualRemix,
  onOpenProject,
  onOpenCreate,
  onRunAiDirection,
}: StudioOverviewPanelProps) {
  const [promptInput, setPromptInput] = useState('');
  const [cloudRemixes, setCloudRemixes] = useState<
    Array<{
      slug: string;
      baseGameId: string;
      title: string;
      revision: number;
      changesSummary: string;
      route: string;
    }>
  >([]);
  const stats = useMemo(() => getStudioWorkspaceStats(), []);
  const localDrafts = useMemo(() => listStudioProjectDrafts(), []);
  const recentProjects = useMemo(() => {
    const ids = readRecentStudioProjectIds();
    return ids
      .map((id) => getStudioProjectById(id))
      .filter((p): p is StudioProjectManifest => Boolean(p))
      .slice(0, 3);
  }, []);

  useEffect(() => {
    let active = true;
    void fetch(`${getApiBaseUrl()}/api/studio/projects`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          d: {
            cloudProjects?: Array<{
              slug: string;
              baseGameId: string;
              title: string;
              revision: number;
              changesSummary: string;
              manifest?: { route?: string };
            }>;
          } | null
        ) => {
          if (!active || !Array.isArray(d?.cloudProjects)) return;
          setCloudRemixes(
            d.cloudProjects.slice(0, 4).map((cp) => ({
              slug: cp.slug,
              baseGameId: cp.baseGameId,
              title: cp.title,
              revision: cp.revision,
              changesSummary: cp.changesSummary || 'Cloud remix',
              route: cp.manifest?.route ?? `/arcade/${cp.baseGameId}`,
            }))
          );
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const totalProjects = stats.totalProjects + cloudPackageCount + cloudRemixes.length;
  const totalWorlds = stats.worldCount + cloudWorldCount;
  const totalAssets = stats.totalReusableAssets + cloudWorldCount;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#2BE4FF]">
            Your Creative Workspace
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
            Make something playable.
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Start from a proven JuiceKit template, visually remix any game by clicking objects on the live stage, or build a new world with AI.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (onOpenVisualRemix ? onOpenVisualRemix('cat-jump') : onNavigate('visual-remix'))}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#2BE4FF] via-[#9B83FF] to-[#FFC96B] text-[#070B1E] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg cursor-pointer hover:brightness-110"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Visual Remix a Game</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New game</span>
          </button>
        </div>
      </div>

      {/* Live Computed 4-KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="p-4 rounded-2xl bg-[#101728] border border-white/10 hover:border-cyan-400/35 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
            <span>Game projects</span>
            <Layers className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {totalProjects}
          </div>
          <div className="text-[11px] text-emerald-300 mt-0.5">
            {stats.nativeEditableProjects} native · {stats.referenceOnlyProjects} catalog baseline
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('assets')}
          className="p-4 rounded-2xl bg-[#101728] border border-white/10 hover:border-cyan-400/35 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
            <span>Reusable assets</span>
            <Sparkles className="w-3.5 h-3.5 text-violet-300" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {totalAssets}
          </div>
          <div className="text-[11px] text-emerald-300 mt-0.5">
            Across 4 unified registries
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('worlds')}
          className="p-4 rounded-2xl bg-[#101728] border border-white/10 hover:border-cyan-400/35 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
            <span>World presets</span>
            <Globe className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {totalWorlds}
          </div>
          <div className="text-[11px] text-cyan-300 mt-0.5">
            {stats.harvestedWorldCount} imported from existing games
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('my-remixes')}
          className="p-4 rounded-2xl bg-[#101728] border border-white/10 hover:border-amber-400/40 text-left cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
            <span>My remixes</span>
            <Wrench className="w-3.5 h-3.5 text-amber-300" />
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {myRemixCount}
          </div>
          <div className="text-[11px] text-amber-300 mt-0.5">
            Private, Friends &amp; Public
          </div>
        </button>
      </div>

      {/* Main Split: Recently Opened Projects + AI Prompt / Quick Start */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">Recently opened &amp; featured projects</h3>
              <p className="text-[11px] text-slate-400">
                Inspect editable slots or launch Factory V2 composer directly
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              View all →
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recentProjects.map((proj) => (
              <button
                key={proj.projectId}
                type="button"
                onClick={() => onOpenProject(proj)}
                className="rounded-2xl bg-[#0B1222] border border-white/10 hover:border-cyan-400/45 overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col"
              >
                <ProjectThumbArtwork project={proj} />
                <div className="p-3 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-white truncate">{proj.title}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {proj.subgenre} · {proj.slots.length} slots
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <EditabilityPill editability={proj.editability} />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 space-y-4">
          {/* AI Creative Director Inline Box */}
          <div className="rounded-2xl bg-gradient-to-br from-[#16233E] to-[#1D1B38] border border-violet-400/35 p-4 space-y-2.5">
            <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
              AI Creative Director
            </div>
            <h3 className="text-sm font-extrabold text-white">What do you want to create or adapt?</h3>
            <p className="text-[11px] text-slate-300">
              Describe a world shift, lighting mood, or project direction to draft inside AI Director.
            </p>
            <textarea
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              rows={3}
              placeholder="e.g. Give Orbit Snap Classic Cosmos a warmer amber horizon glow and shooting sparks..."
              className="w-full rounded-xl bg-[#0A101E] border border-white/15 p-2.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-400">Drafts non-destructively</span>
              <button
                type="button"
                onClick={() => onRunAiDirection(promptInput)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Open in AI Director</span>
              </button>
            </div>
          </div>

          {/* Quick Start 2x2 */}
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-white">Quick start</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('worlds')}
                className="p-3 rounded-xl bg-[#0B1222] border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer"
              >
                <div className="text-xs font-extrabold text-white">World Studio</div>
                <div className="text-[10px] text-slate-400 mt-0.5">18 canonical + imported worlds</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('assets')}
                className="p-3 rounded-xl bg-[#0B1222] border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer"
              >
                <div className="text-xs font-extrabold text-white">Browse assets</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Sprites, materials &amp; objects</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('juicekit')}
                className="p-3 rounded-xl bg-[#0B1222] border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer"
              >
                <div className="text-xs font-extrabold text-white">Templates</div>
                <div className="text-[10px] text-slate-400 mt-0.5">23 JuiceKit starters &amp; makers</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('audio')}
                className="p-3 rounded-xl bg-[#0B1222] border border-white/10 hover:border-amber-400/40 text-left cursor-pointer"
              >
                <div className="text-xs font-extrabold text-white">Audio Library</div>
                <div className="text-[10px] text-slate-400 mt-0.5">Soundtracks, SFX &amp; uploads</div>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Workspace Activity & Provenance Summary */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">Recent Workspace Activity &amp; Harvests</h3>
            <p className="text-[11px] text-slate-400">
              Active drafts, cloud remixes, and harvested baseline assets in your workspace
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('versions')}
            className="text-xs font-bold text-cyan-300 hover:text-cyan-200 cursor-pointer"
          >
            Versions &amp; History →
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-3 font-semibold">Item</th>
                <th className="py-2 pr-3 font-semibold">Source / Revision</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {localDrafts.slice(0, 3).map((draft) => (
                <tr key={draft.projectId}>
                  <td className="py-2.5 pr-3 font-bold text-white">{draft.title} (Local Draft)</td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    {draft.slots.filter((s) => s.activeRef).length} edited slot(s)
                  </td>
                  <td className="py-2.5 pr-3">
                    <EditabilityPill editability={draft.editability} />
                  </td>
                  <td className="py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const base = getStudioProjectById(draft.baseGameId);
                        if (base) onOpenProject(base);
                      }}
                      className="text-cyan-300 hover:underline font-bold cursor-pointer"
                    >
                      Open Editor →
                    </button>
                  </td>
                </tr>
              ))}
              {cloudRemixes.slice(0, 3).map((cp) => (
                <tr key={cp.slug}>
                  <td className="py-2.5 pr-3 font-bold text-white">{cp.title}</td>
                  <td className="py-2.5 pr-3 font-mono text-cyan-300">
                    {cp.slug} · v{cp.revision}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-200 text-[10px] font-bold">
                      Cloud Remix
                    </span>
                  </td>
                  <td className="py-2.5">
                    <a
                      href={`${cp.route}?studioProject=${encodeURIComponent(cp.slug)}`}
                      className="text-emerald-300 hover:underline font-bold"
                    >
                      Play →
                    </a>
                  </td>
                </tr>
              ))}
              {STUDIO_WORLD_REGISTRY.filter((w) => w.templateKind === 'game_import')
                .slice(0, 3)
                .map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 pr-3 font-bold text-white">{w.name}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{w.sourceGameName}</td>
                    <td className="py-2.5 pr-3">
                      <EditabilityPill editability={w.editability} />
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate('worlds')}
                        className="text-cyan-300 hover:underline font-bold cursor-pointer"
                      >
                        World Studio →
                      </button>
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

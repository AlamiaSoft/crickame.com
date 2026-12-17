import { useMemo, useState } from 'react';
import {
  listStudioProjects,
  STUDIO_PROJECT_CATALOG,
  type GamePackageV2,
  type StudioProjectManifest,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import { ArrowLeft, Globe, Layers, Play, Plus, ShieldCheck } from 'lucide-react';
import { StudioFactoryRemixModal } from './StudioFactoryRemixModal';
import {
  EditabilityPill,
  ProjectThumbArtwork,
  recordRecentStudioProject,
  RendererLabel,
} from './StudioSharedVisuals';

export interface StudioProjectsPanelProps {
  selectedProjectId: string | null;
  searchQuery: string;
  initialHeroSpriteUrl?: string;
  heroSpriteSelectionNonce?: number;
  initialWorld?: StudioWorldSpec;
  worldSelectionNonce?: number;
  onSelectProject: (project: StudioProjectManifest | null) => void;
  onPreviewPackage: (pkg: GamePackageV2, renderMode: '2d' | '3d') => void;
  onOpenSpriteViewer: () => void;
  onOpenWorldStudio: (world?: StudioWorldSpec) => void;
  onOpenCreate: () => void;
  onOpenImports: () => void;
}

type InspectorTab =
  | 'overview'
  | 'world'
  | 'objects'
  | 'effects'
  | 'ui'
  | 'gameplay'
  | 'settings';

export function StudioProjectsPanel({
  selectedProjectId,
  searchQuery,
  initialHeroSpriteUrl,
  heroSpriteSelectionNonce,
  initialWorld,
  worldSelectionNonce,
  onSelectProject,
  onPreviewPackage,
  onOpenSpriteViewer,
  onOpenWorldStudio,
  onOpenCreate,
  onOpenImports,
}: StudioProjectsPanelProps) {
  const [localQuery, setLocalQuery] = useState('');
  const [editFilter, setEditFilter] = useState('all');
  const [rendererFilter, setRendererFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');

  const combinedQuery = (localQuery || searchQuery).trim();

  const projects = useMemo(
    () =>
      listStudioProjects({
        editability: editFilter,
        renderer: rendererFilter,
        category: categoryFilter,
        query: combinedQuery,
      }),
    [editFilter, rendererFilter, categoryFilter, combinedQuery]
  );

  const activeProject = useMemo(
    () =>
      selectedProjectId
        ? STUDIO_PROJECT_CATALOG.find(
            (p) =>
              p.projectId === selectedProjectId ||
              p.baseGameId === selectedProjectId
          ) ?? null
        : null,
    [selectedProjectId]
  );

  const handleOpen = (proj: StudioProjectManifest) => {
    recordRecentStudioProject(proj.projectId);
    setInspectorTab('overview');
    onSelectProject(proj);
  };

  if (activeProject) {
    // Factory V2 project opens the real composable Factory V2 editor inside the Project workspace
    if (activeProject.kind === 'factory_v2') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                Factory V2 Project · Live Editor
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white mt-0.5">
                {activeProject.title}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectProject(null)}
                className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Projects</span>
              </button>
              <a
                href={activeProject.route}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Official</span>
              </a>
            </div>
          </div>

          <StudioFactoryRemixModal
            embedded
            playerName="Creator"
            initialBaseSlug={activeProject.baseGameId}
            initialHeroSpriteUrl={initialHeroSpriteUrl}
            heroSpriteSelectionNonce={heroSpriteSelectionNonce}
            initialWorld={initialWorld}
            worldSelectionNonce={worldSelectionNonce}
            onPreviewPackage={onPreviewPackage}
            onOpenSpriteViewer={onOpenSpriteViewer}
            onOpenWorldStudio={onOpenWorldStudio}
          />
        </div>
      );
    }

    // Adapted / Standalone Game Project Inspector (Phase 0/1 honest status + Phase 2 preview path)
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
                Game Project · Visual Slot Inspector
              </span>
              <EditabilityPill editability={activeProject.editability} />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
              {activeProject.title}
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              {activeProject.summary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Projects</span>
            </button>
            {!activeProject.route.startsWith('http') && (
              <a
                href={activeProject.route}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Launch Original</span>
              </a>
            )}
          </div>
        </div>

        {/* 7-Subtab Project Bar */}
        <div className="flex gap-1 border-b border-white/10 overflow-x-auto pb-0.5">
          {(
            [
              ['overview', 'Overview'],
              ['world', 'World'],
              ['objects', 'Objects & Sprites'],
              ['effects', 'Effects'],
              ['ui', 'Game UI'],
              ['gameplay', 'Gameplay'],
              ['settings', 'Safety & Pinning'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setInspectorTab(id)}
              className={`px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
                inspectorTab === id
                  ? 'border-cyan-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {inspectorTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-2xl bg-[#101728] border border-white/10 overflow-hidden">
              <ProjectThumbArtwork project={activeProject} />
              <div className="p-4 space-y-2">
                <div className="text-sm font-extrabold text-white">
                  {activeProject.title} · Preserved Original Baseline
                </div>
                <p className="text-xs text-slate-400">
                  Original route <span className="font-mono text-cyan-300">{activeProject.route}</span> remains untouched by default. Phase 2 runtime adapters (`Canvas2DSlotHost` / `Arcade3DSlotHost` / `DomThemeSlotHost`) will unlock non-destructive slot overrides on remixes without mutating the live baseline.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-white">Declared Visual Slots</h3>
                <span className="text-[10px] font-bold uppercase text-slate-400">
                  {activeProject.provenance.pilotWave.replace('_', ' ')}
                </span>
              </div>
              {activeProject.slots.map((slot) => (
                <div
                  key={slot.slotId}
                  className="p-3 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{slot.label}</div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {slot.defaultRef.registry}:{slot.defaultRef.assetId}@v{slot.defaultRef.version}
                    </div>
                  </div>
                  <EditabilityPill editability={slot.editability} />
                </div>
              ))}
            </div>
          </div>
        )}

        {inspectorTab === 'world' && (
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="text-sm font-extrabold text-white">Linked World Registry Asset</div>
              <p className="text-xs text-slate-400">
                Inspect or edit <span className="font-mono text-cyan-300">{activeProject.slots[0]?.defaultRef.assetId}</span> inside World Studio. Any edits create a versioned draft without altering the original release.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenWorldStudio()}
              className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Open World Studio ↗</span>
            </button>
          </div>
        )}

        {(inspectorTab === 'objects' || inspectorTab === 'effects' || inspectorTab === 'ui') && (
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 space-y-3">
            <div className="text-sm font-extrabold text-white">
              {inspectorTab === 'objects'
                ? 'Game Objects, Materials & Sprites'
                : inspectorTab === 'effects'
                  ? 'FX & Particle Slots'
                  : 'HUD & UI Treatments'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeProject.slots
                .filter((s) =>
                  inspectorTab === 'objects'
                    ? s.slotId.startsWith('entity')
                    : inspectorTab === 'effects'
                      ? s.slotId.startsWith('fx')
                      : s.slotId.startsWith('ui')
                )
                .map((slot) => (
                  <div
                    key={slot.slotId}
                    className="p-3.5 rounded-xl bg-[#0B1222] border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white">{slot.label}</span>
                      <EditabilityPill editability={slot.editability} />
                    </div>
                    <div className="text-[11px] font-mono text-cyan-300">
                      {slot.defaultRef.registry}:{slot.defaultRef.assetId}@v{slot.defaultRef.version}
                    </div>
                    <p className="text-[11px] text-slate-400">{slot.description}</p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {inspectorTab === 'gameplay' && (
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 space-y-2">
            <div className="text-sm font-extrabold text-white">Protected Core Gameplay</div>
            <p className="text-xs text-slate-400">
              Standalone game physics, scoring, anti-cheat tolerances, and daily deterministic seeds are protected. Only schema-validated Factory V2 games or explicit Level Makers expose gameplay rule edits.
            </p>
          </div>
        )}

        {inspectorTab === 'settings' && (
          <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-white">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Project Safety &amp; Lineage Guarantees</span>
            </div>
            <ul className="text-xs text-slate-300 list-disc pl-5 space-y-1">
              <li>Baseline ID: <span className="font-mono text-cyan-300">{activeProject.projectId}</span> (Immutable Official Baseline).</li>
              <li>Renderer Family: {RendererLabel(activeProject.rendererFamily)}.</li>
              <li>Rollout Phase: {activeProject.provenance.pilotWave.replace('_', ' ')}.</li>
            </ul>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            All GamePad Games · One Workspace
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Game Projects
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Open Factory V2 composable games to edit &amp; remix live, or inspect every standalone GamePad title&apos;s visual slots and adapter readiness.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImports}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Migration status
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New project</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          placeholder="Filter games by name or genre..."
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 min-w-[200px]"
        />
        <select
          aria-label="Filter by editability"
          value={editFilter}
          onChange={(e) => setEditFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
        >
          <option value="all">All editability</option>
          <option value="native_editable">Native editable ({STUDIO_PROJECT_CATALOG.filter((p) => p.editability === 'native_editable').length})</option>
          <option value="reference_only">Reference only ({STUDIO_PROJECT_CATALOG.filter((p) => p.editability === 'reference_only').length})</option>
        </select>
        <select
          aria-label="Filter by renderer"
          value={rendererFilter}
          onChange={(e) => setRendererFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
        >
          <option value="all">All renderers</option>
          <option value="dual">Dual 2D + 3D (Factory)</option>
          <option value="2d">Canvas 2D</option>
          <option value="3d">Three.js 3D</option>
          <option value="dom">DOM / 2.5D</option>
        </select>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
        >
          <option value="all">All categories</option>
          <option value="arcade">Arcade</option>
          <option value="puzzles">Puzzles</option>
          <option value="board">Board</option>
          <option value="cards">Cards</option>
          <option value="kids">Kids</option>
        </select>
        <span className="ml-auto text-xs font-bold text-slate-400">
          {projects.length} projects
        </span>
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {projects.map((proj) => (
          <button
            key={proj.projectId}
            type="button"
            onClick={() => handleOpen(proj)}
            className="rounded-2xl bg-[#101728] border border-white/10 hover:border-cyan-400/45 overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col"
          >
            <ProjectThumbArtwork project={proj} />
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-white truncate">{proj.title}</h3>
                  <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0">
                    {proj.category}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                  {proj.summary}
                </p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                <EditabilityPill editability={proj.editability} />
                <span className="text-[10px] font-semibold text-slate-400 inline-flex items-center gap-1">
                  <Layers className="w-3 h-3" />
                  {proj.slots.length} slots
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

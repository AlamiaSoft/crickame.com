import { useMemo, useState } from 'react';
import {
  listStudioProjects,
  STUDIO_PROJECT_CATALOG,
  type GamePackageV2,
  type StudioProjectManifest,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import { ArrowLeft, Layers, Play, Plus } from 'lucide-react';
import { StudioFactoryRemixModal } from './StudioFactoryRemixModal';
import { StudioPilotEditorPanel } from './StudioPilotEditorPanel';
import {
  EditabilityPill,
  ProjectThumbArtwork,
  recordRecentStudioProject,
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

    // Adapted / Standalone Game Project Inspector & Live Pilot Slot Editor
    return (
      <StudioPilotEditorPanel
        baselineProject={activeProject}
        onBackToAll={() => onSelectProject(null)}
        onOpenWorldStudio={onOpenWorldStudio}
      />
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
          <option value="adapted_editable">Adapted editable ({STUDIO_PROJECT_CATALOG.filter((p) => p.editability === 'adapted_editable').length})</option>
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

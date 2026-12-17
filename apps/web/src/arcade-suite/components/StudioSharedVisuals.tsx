import {
  getStudioProjectById,
  type StudioAssetEditability,
  type StudioProjectManifest,
  type StudioRendererFamily,
} from '@crickiq/game-engine';
import { getGameIconSvg, type GameIconId } from '../../assets/game-icons';

const RECENT_PROJECTS_KEY = 'gamepad_studio_recent_projects_v1';

export function readRecentStudioProjectIds(): string[] {
  const defaults = ['factory:cat-jump', 'game:orbit-snap', 'game:domino-spark'];
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(RECENT_PROJECTS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed
        .filter((x): x is string => typeof x === 'string' && Boolean(getStudioProjectById(x)))
        .slice(0, 6);
      return valid.length > 0 ? valid : defaults;
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function recordRecentStudioProject(projectId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const current = readRecentStudioProjectIds().filter((id) => id !== projectId);
    const next = [projectId, ...current].slice(0, 6);
    window.localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function EditabilityPill({ editability }: { editability: StudioAssetEditability }) {
  if (editability === 'native_editable') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-400/25">
        Native editable
      </span>
    );
  }
  if (editability === 'adapted_editable') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-200 border border-amber-400/25">
        Adapted editable
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/15 text-violet-200 border border-violet-400/25">
      Reference only
    </span>
  );
}

export function RendererLabel(family: StudioRendererFamily): string {
  switch (family) {
    case 'factory_dual':
      return '2D + 3D · Factory';
    case 'three3d':
      return '3D · Three.js';
    case 'canvas2d':
      return '2D · Canvas';
    case 'dom_svg':
      return 'DOM / 2.5D';
  }
}

const ICON_KEY_FALLBACK: Record<string, GameIconId> = {
  sweepit: 'minefield',
};

export function ProjectThumbArtwork({ project }: { project: StudioProjectManifest }) {
  const safeKey = (ICON_KEY_FALLBACK[project.iconKey] ?? project.iconKey) as GameIconId;
  let svg = '';
  try {
    svg = getGameIconSvg(safeKey) || getGameIconSvg('cat-jump');
  } catch {
    svg = getGameIconSvg('cat-jump');
  }
  const src = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

  return (
    <div
      className="h-32 relative overflow-hidden flex items-center justify-center border-b border-white/10"
      style={{
        background: `radial-gradient(circle at 35% 25%, ${project.gradient[0]}44, transparent 58%), radial-gradient(circle at 75% 75%, ${project.gradient[1]}2E, transparent 62%), linear-gradient(135deg, #0D1426 0%, #141E35 100%)`,
      }}
    >
      <img
        src={src}
        alt={project.title}
        className="w-20 h-20 object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.55)] select-none"
        loading="lazy"
      />
      <span className="absolute left-3 bottom-2.5 px-2 py-0.5 rounded-md bg-[#090E1D]/85 border border-white/15 text-[10px] font-semibold text-slate-100">
        {RendererLabel(project.rendererFamily)}
      </span>
    </div>
  );
}

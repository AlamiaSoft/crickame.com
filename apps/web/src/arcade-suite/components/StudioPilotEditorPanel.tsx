import { useEffect, useMemo, useRef, useState } from 'react';
import {
  patchProjectSlot,
  resetProjectSlot,
  STUDIO_ENTITY_REGISTRY,
  STUDIO_FX_REGISTRY,
  STUDIO_UI_REGISTRY,
  STUDIO_WORLD_REGISTRY,
  type StudioEntityAsset,
  type StudioFxPreset,
  type StudioProjectManifest,
  type StudioUiThemeSpec,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import {
  ArrowLeft,
  Check,
  CloudUpload,
  Copy,
  ExternalLink,
  Globe,
  Play,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { getApiBaseUrl } from '../../services/storage';
import {
  deleteStudioProjectDraft,
  loadStudioProjectDraft,
  resolveWorldSpecOverride,
  saveStudioProjectDraft,
} from '../../services/studio-slot-runtime';
import { renderStudioWorldSpec2D } from '../../services/world-backdrop-2d';
import { EditabilityPill, ProjectThumbArtwork, RendererLabel } from './StudioSharedVisuals';

type InspectorTab =
  | 'overview'
  | 'world'
  | 'objects'
  | 'effects'
  | 'ui'
  | 'gameplay'
  | 'settings';

export interface StudioPilotEditorPanelProps {
  baselineProject: StudioProjectManifest;
  onBackToAll: () => void;
  onOpenWorldStudio: (world?: StudioWorldSpec) => void;
}

export function StudioPilotEditorPanel({
  baselineProject,
  onBackToAll,
  onOpenWorldStudio,
}: StudioPilotEditorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>('overview');
  const [history, setHistory] = useState<Array<{ manifest: StudioProjectManifest; label: string }>>(() => {
    const existing = loadStudioProjectDraft(baselineProject.baseGameId);
    return [{ manifest: existing ?? baselineProject, label: existing ? 'Loaded Saved Remix' : 'Official Baseline' }];
  });
  const [histIdx, setHistIdx] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [savingCloud, setSavingCloud] = useState(false);
  const [cloudShare, setCloudShare] = useState<{
    slug: string;
    revision: number;
    remixUrl: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [cloudWorlds, setCloudWorlds] = useState<Array<{ id: string; name: string; version: number; worldSpec: StudioWorldSpec }>>([]);
  const [cloudEntities, setCloudEntities] = useState<StudioEntityAsset[]>([]);
  const [cloudFx, setCloudFx] = useState<StudioFxPreset[]>([]);
  const [cloudUi, setCloudUi] = useState<StudioUiThemeSpec[]>([]);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetch(`${getApiBaseUrl()}/api/studio/registries/world`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${getApiBaseUrl()}/api/studio/registries/material`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${getApiBaseUrl()}/api/studio/registries/fx`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch(`${getApiBaseUrl()}/api/studio/registries/ui_theme`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([wData, mData, fData, uData]) => {
      if (!active) return;
      if (Array.isArray(wData?.cloudVersions)) {
        setCloudWorlds(
          wData.cloudVersions.map((c: { assetId: string; name: string; version: number; payload: StudioWorldSpec }) => ({
            id: c.assetId,
            name: `${c.name} (@v${c.version})`,
            version: c.version,
            worldSpec: c.payload,
          }))
        );
      }
      if (Array.isArray(mData?.cloudVersions)) {
        setCloudEntities(
          mData.cloudVersions.map((c: { assetId: string; name: string; version: number; payload: StudioEntityAsset }) => ({
            ...c.payload,
            id: c.assetId,
            version: c.version,
            name: `${c.name} (@v${c.version})`,
          }))
        );
      }
      if (Array.isArray(fData?.cloudVersions)) {
        setCloudFx(
          fData.cloudVersions.map((c: { assetId: string; name: string; version: number; payload: StudioFxPreset }) => ({
            ...c.payload,
            id: c.assetId,
            version: c.version,
            name: `${c.name} (@v${c.version})`,
          }))
        );
      }
      if (Array.isArray(uData?.cloudVersions)) {
        setCloudUi(
          uData.cloudVersions.map((c: { assetId: string; name: string; version: number; payload: StudioUiThemeSpec }) => ({
            ...c.payload,
            id: c.assetId,
            version: c.version,
            name: `${c.name} (@v${c.version})`,
          }))
        );
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const existing = loadStudioProjectDraft(baselineProject.baseGameId);
    setHistory([
      {
        manifest: existing ?? baselineProject,
        label: existing ? 'Loaded Saved Remix' : 'Official Baseline',
      },
    ]);
    setHistIdx(0);
    setTab('overview');
    setStatusMsg(null);
    setCloudShare(null);
  }, [baselineProject.projectId]);

  const currentManifest = history[histIdx]?.manifest ?? baselineProject;
  const hasAnyOverride = currentManifest.slots.some(
    (s) => s.activeRef && s.activeRef.assetId !== s.defaultRef.assetId
  );

  const previewWorld = useMemo(() => {
    const overridden = resolveWorldSpecOverride(currentManifest);
    if (overridden) return overridden;
    const defaultWorldId = currentManifest.slots.find((s) => s.slotId === 'world.backdrop')?.defaultRef.assetId;
    return (
      STUDIO_WORLD_REGISTRY.find((w) => w.id === defaultWorldId)?.worldSpec ??
      STUDIO_WORLD_REGISTRY[0]!.worldSpec
    );
  }, [currentManifest]);

  // Live 2D Canvas preview of the current world slot
  useEffect(() => {
    if (tab !== 'overview' && tab !== 'world') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const render = (now: number) => {
      const elapsed = (now - start) * 0.001;
      renderStudioWorldSpec2D(ctx, canvas.width, canvas.height, previewWorld, elapsed, elapsed * 14, 0);
      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [tab, previewWorld]);

  const applySlotPatch = (
    slotId: string,
    registry: 'world' | 'entity' | 'material' | 'fx' | 'ui_theme',
    assetId: string,
    version: number,
    snapshot: unknown,
    friendlyLabel: string
  ) => {
    const res = patchProjectSlot(
      currentManifest,
      slotId,
      { registry, assetId, version },
      snapshot,
      'Creator'
    );
    if (!res.ok) {
      setStatusMsg(res.error ?? 'Could not apply slot change.');
      return;
    }
    saveStudioProjectDraft(res.manifest);
    setHistory((prev) => {
      const next = [...prev.slice(0, histIdx + 1), { manifest: res.manifest, label: friendlyLabel }];
      setHistIdx(next.length - 1);
      return next;
    });
    setStatusMsg(`Updated ${friendlyLabel}. Ready to Launch Live Remix!`);
  };

  const handleResetSlot = (slotId: string) => {
    const nextManifest = resetProjectSlot(currentManifest, slotId);
    const stillCustom = nextManifest.slots.some((s) => s.activeRef);
    if (stillCustom) {
      saveStudioProjectDraft(nextManifest);
    } else {
      deleteStudioProjectDraft(baselineProject.baseGameId);
    }
    setHistory((prev) => {
      const next = [...prev.slice(0, histIdx + 1), { manifest: nextManifest, label: `Reset ${slotId}` }];
      setHistIdx(next.length - 1);
      return next;
    });
    setStatusMsg(`Reset ${slotId} to preserved original baseline.`);
  };

  const handleResetAll = () => {
    deleteStudioProjectDraft(baselineProject.baseGameId);
    setHistory([{ manifest: baselineProject, label: 'Official Baseline' }]);
    setHistIdx(0);
    setCloudShare(null);
    setStatusMsg('Restored official baseline.');
  };

  const handleSaveCloudRemix = async () => {
    setSavingCloud(true);
    setStatusMsg(null);
    try {
      const slugBase = `${baselineProject.baseGameId}-studio-remix`;
      const res = await fetch(`${getApiBaseUrl()}/api/studio/projects`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          manifest: currentManifest,
          slug: cloudShare?.slug ?? slugBase,
          title: `${baselineProject.title} Remix`,
          author: 'Creator',
          changesSummary: history[histIdx]?.label ?? 'Studio Pilot Remix',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        saved?: boolean;
        slug?: string;
        revision?: number;
        remixUrl?: string;
        project?: StudioProjectManifest;
        error?: string;
      };
      if (res.ok && data.saved && data.slug && data.remixUrl) {
        if (data.project) {
          saveStudioProjectDraft(data.project, data.slug);
        }
        setCloudShare({
          slug: data.slug,
          revision: data.revision ?? 1,
          remixUrl: data.remixUrl,
        });
        setStatusMsg(`Saved Cloud Remix "${data.slug}" (revision v${data.revision ?? 1}).`);
        return;
      }
      setStatusMsg(data.error ?? 'Saved locally (cloud API returned non-200).');
    } catch {
      saveStudioProjectDraft(currentManifest);
      setStatusMsg('Saved local draft (cloud API unreachable; Share link ready locally).');
    } finally {
      setSavingCloud(false);
    }
  };

  const remixHref =
    baselineProject.route.startsWith('http')
      ? baselineProject.route
      : `${baselineProject.route}?studioProject=draft:${encodeURIComponent(baselineProject.baseGameId)}`;

  const worldSlot = currentManifest.slots.find((s) => s.slotId === 'world.backdrop');
  const entitySlot = currentManifest.slots.find((s) => s.slotId === 'entity.primary');
  const fxSlot = currentManifest.slots.find((s) => s.slotId === 'fx.gameplay');
  const uiSlot = currentManifest.slots.find((s) => s.slotId === 'ui.theme');

  return (
    <div className="space-y-4">
      {/* Header & Top Action Bar */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
              Game Project · {baselineProject.editability === 'adapted_editable' ? 'Live Slot Remix Editor' : 'Visual Slot Inspector'}
            </span>
            <EditabilityPill editability={baselineProject.editability} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-1">
            {baselineProject.title}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
            {baselineProject.summary}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBackToAll}
            className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Projects</span>
          </button>

          {histIdx > 0 && (
            <button
              type="button"
              onClick={() => {
                const nextIdx = histIdx - 1;
                setHistIdx(nextIdx);
                const m = history[nextIdx]!.manifest;
                if (m.slots.some((s) => s.activeRef)) saveStudioProjectDraft(m);
                else deleteStudioProjectDraft(baselineProject.baseGameId);
              }}
              className="px-2.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
          )}

          {histIdx < history.length - 1 && (
            <button
              type="button"
              onClick={() => {
                const nextIdx = histIdx + 1;
                setHistIdx(nextIdx);
                saveStudioProjectDraft(history[nextIdx]!.manifest);
              }}
              className="px-2.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
              <span>Redo</span>
            </button>
          )}

          {hasAnyOverride && (
            <button
              type="button"
              onClick={handleResetAll}
              className="px-3 py-2 rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset to Original</span>
            </button>
          )}

          {!baselineProject.route.startsWith('http') && (
            <>
              <a
                href={baselineProject.route}
                className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Original</span>
              </a>
              {baselineProject.editability === 'adapted_editable' && (
                <>
                  <button
                    type="button"
                    disabled={savingCloud}
                    onClick={() => void handleSaveCloudRemix()}
                    className="px-3.5 py-2 rounded-xl border border-emerald-400/45 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CloudUpload className="w-3.5 h-3.5" />
                    <span>{savingCloud ? 'Saving Cloud...' : 'Save & Share Cloud Remix'}</span>
                  </button>
                  <a
                    href={remixHref}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#2BE4FF] to-[#9B83FF] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Launch Live Remix</span>
                  </a>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {cloudShare && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#0D1A2B] border border-cyan-400/40 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-extrabold text-cyan-300">Cloud Remix v{cloudShare.revision}:</span>{' '}
            <span className="font-mono text-slate-200 break-all">{cloudShare.remixUrl}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const full = `${window.location.origin}${cloudShare.remixUrl}`;
                void navigator.clipboard?.writeText(full).catch(() => {});
                setCopiedUrl(true);
                setTimeout(() => setCopiedUrl(false), 1800);
              }}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedUrl ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
              <span>{copiedUrl ? 'Copied' : 'Copy Share Link'}</span>
            </button>
            <a
              href={cloudShare.remixUrl}
              className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 font-extrabold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Open Shared Remix</span>
            </a>
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {statusMsg}
        </div>
      )}

      {/* 7-Subtab Bar */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto pb-0.5">
        {(
          [
            ['overview', 'Overview'],
            ['world', 'World'],
            ['objects', 'Objects & Materials'],
            ['effects', 'Effects'],
            ['ui', 'Game UI'],
            ['gameplay', 'Gameplay'],
            ['settings', 'Safety & Pinning'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'border-cyan-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl bg-[#101728] border border-white/10 overflow-hidden">
            {worldSlot?.supports2D ? (
              <div className="relative h-56 bg-[#070B16] border-b border-white/10">
                <canvas
                  ref={previewCanvasRef}
                  width={480}
                  height={224}
                  className="w-full h-full block"
                />
                <span className="absolute left-3 bottom-3 px-2.5 py-1 rounded-lg bg-[#090E1D]/85 border border-white/15 text-[11px] font-bold text-white">
                  Active World: {previewWorld.name}
                </span>
              </div>
            ) : (
              <ProjectThumbArtwork project={baselineProject} />
            )}
            <div className="p-4 space-y-1.5">
              <div className="text-sm font-extrabold text-white">
                {baselineProject.title} · {hasAnyOverride ? 'Studio Draft Active' : 'Preserved Baseline'}
              </div>
              <p className="text-xs text-slate-400">
                Original route <span className="font-mono text-cyan-300">{baselineProject.route}</span> stays untouched unless launched with <span className="font-mono text-amber-300">?studioProject=draft:{baselineProject.baseGameId}</span>.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-white">Declared Visual Slots</h3>
            {currentManifest.slots.map((slot) => {
              const activeRef = slot.activeRef ?? slot.defaultRef;
              return (
                <div
                  key={slot.slotId}
                  className="p-3 rounded-xl bg-[#0B1222] border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {slot.label}{' '}
                      {slot.activeRef ? (
                        <span className="text-[10px] text-amber-300 font-bold">(Modified)</span>
                      ) : null}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {activeRef.registry}:{activeRef.assetId}@v{activeRef.version}
                    </div>
                  </div>
                  <EditabilityPill editability={slot.editability} />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'world' && worldSlot && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-white">World Preview</div>
              {worldSlot.activeRef && (
                <button
                  type="button"
                  onClick={() => handleResetSlot('world.backdrop')}
                  className="text-[11px] font-bold text-amber-300 hover:underline cursor-pointer"
                >
                  Reset World
                </button>
              )}
            </div>
            <div className="h-52 rounded-xl overflow-hidden border border-white/10 bg-[#070B16]">
              <canvas ref={previewCanvasRef} width={400} height={208} className="w-full h-full block" />
            </div>
            <button
              type="button"
              onClick={() => onOpenWorldStudio(previewWorld)}
              className="w-full px-3.5 py-2 rounded-xl border border-cyan-400/35 bg-cyan-400/10 hover:bg-cyan-400/20 text-xs font-bold text-cyan-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Customize Further in World Studio ↗</span>
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-white">
                Select World from Registry ({STUDIO_WORLD_REGISTRY.length})
              </h3>
              <EditabilityPill editability={worldSlot.editability} />
            </div>

            {worldSlot.editability === 'reference_only' ? (
              <p className="text-xs text-slate-400">
                World slot is reference-only until this game&apos;s runtime adapter ships in Phase 5.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
                {[
                  ...cloudWorlds.map((cw) => ({
                    id: cw.id,
                    version: cw.version,
                    name: cw.name,
                    sourceGameName: 'Cloud Version',
                    worldSpec: cw.worldSpec,
                  })),
                  ...STUDIO_WORLD_REGISTRY,
                ].map((w) => {
                  const selectedId = (worldSlot.activeRef ?? worldSlot.defaultRef).assetId;
                  const active = selectedId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() =>
                        applySlotPatch(
                          'world.backdrop',
                          'world',
                          w.id,
                          w.version,
                          w.worldSpec,
                          `World -> ${w.name}`
                        )
                      }
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'bg-cyan-400/15 border-cyan-300 shadow'
                          : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div
                        className="h-8 rounded-lg mb-1.5 border border-white/10 flex items-center justify-between px-1.5"
                        style={{
                          background: `linear-gradient(180deg, ${w.worldSpec.environment.skyTop}, ${w.worldSpec.environment.skyBottom})`,
                        }}
                      >
                        <span className="text-[9px] font-bold text-white/90 truncate">
                          {w.sourceGameName}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-white truncate">{w.name}</div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'objects' && entitySlot && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">{entitySlot.label}</h3>
              <p className="text-[11px] text-slate-400">{entitySlot.description}</p>
            </div>
            <EditabilityPill editability={entitySlot.editability} />
          </div>

          {entitySlot.editability === 'reference_only' ? (
            <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 text-xs text-slate-400">
              Entity slot <span className="font-mono text-cyan-300">{entitySlot.defaultRef.assetId}</span> is preserved as reference-only while world/FX/UI slots adapt safely around it.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                ...cloudEntities,
                ...STUDIO_ENTITY_REGISTRY,
              ].filter((e) =>
                entitySlot.acceptedRegistries.includes(e.registry)
              ).map((item) => {
                const active = (entitySlot.activeRef ?? entitySlot.defaultRef).assetId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      applySlotPatch(
                        'entity.primary',
                        item.registry,
                        item.id,
                        item.version,
                        item,
                        `Material -> ${item.name}`
                      )
                    }
                    className={`p-3 rounded-xl border text-left cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-cyan-400/15 border-cyan-300'
                        : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-full border border-white/25 shrink-0"
                      style={{
                        background: `radial-gradient(circle at 30% 30%, #FFF, ${item.swatchHex} 50%, ${item.secondaryHex || '#0F172A'})`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">{item.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{item.sourceGameName}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'effects' && fxSlot && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">{fxSlot.label}</h3>
              <p className="text-[11px] text-slate-400">{fxSlot.description}</p>
            </div>
            <EditabilityPill editability={fxSlot.editability} />
          </div>

          {fxSlot.editability === 'reference_only' ? (
            <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 text-xs text-slate-400">
              Gameplay FX slot is reference-only on this build.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[
                ...cloudFx.filter((f) => f.fxSystem === 'gameplay'),
                ...STUDIO_FX_REGISTRY.filter((f) => f.fxSystem === 'gameplay'),
              ].map((fx) => {
                const active = (fxSlot.activeRef ?? fxSlot.defaultRef).assetId === fx.id;
                return (
                  <button
                    key={fx.id}
                    type="button"
                    onClick={() =>
                      applySlotPatch('fx.gameplay', 'fx', fx.id, fx.version, fx, `FX -> ${fx.name}`)
                    }
                    className={`p-3 rounded-xl border text-left cursor-pointer flex items-center gap-3 ${
                      active
                        ? 'bg-cyan-400/15 border-cyan-300'
                        : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full shrink-0"
                      style={{
                        background: `radial-gradient(circle, ${fx.secondaryColor ?? '#FFF'}, ${fx.primaryColor})`,
                        boxShadow: `0 0 12px ${fx.primaryColor}`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">{fx.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{fx.sourceGameName}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'ui' && uiSlot && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-white">{uiSlot.label}</h3>
              <p className="text-[11px] text-slate-400">{uiSlot.description}</p>
            </div>
            <EditabilityPill editability={uiSlot.editability} />
          </div>

          {uiSlot.editability === 'reference_only' ? (
            <div className="p-4 rounded-xl bg-[#0B1222] border border-white/10 text-xs text-slate-400">
              UI slot is reference-only on this build.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {[...cloudUi, ...STUDIO_UI_REGISTRY].map((ui) => {
                const active = (uiSlot.activeRef ?? uiSlot.defaultRef).assetId === ui.id;
                return (
                  <button
                    key={ui.id}
                    type="button"
                    onClick={() =>
                      applySlotPatch('ui.theme', 'ui_theme', ui.id, ui.version, ui, `UI -> ${ui.name}`)
                    }
                    className={`p-3 rounded-xl border text-left cursor-pointer space-y-2 ${
                      active
                        ? 'bg-cyan-400/15 border-cyan-300'
                        : 'bg-[#0B1222] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex gap-1">
                      {ui.swatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-3 flex-1 rounded-sm border border-white/15"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="text-xs font-extrabold text-white truncate">{ui.name}</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'gameplay' && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 space-y-2">
          <div className="text-sm font-extrabold text-white">Protected Core Gameplay</div>
          <p className="text-xs text-slate-400">
            Standalone game physics, scoring tolerances, anti-cheat rules, and daily deterministic seeds stay untouched when remixing visual slots.
          </p>
        </div>
      )}

      {tab === 'settings' && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-5 space-y-2">
          <div className="flex items-center gap-2 text-sm font-extrabold text-white">
            <ShieldCheck className="w-4 h-4 text-emerald-300" />
            <span>Project Safety &amp; Pinning</span>
          </div>
          <ul className="text-xs text-slate-300 list-disc pl-5 space-y-1">
            <li>Official Baseline: <span className="font-mono text-cyan-300">{baselineProject.projectId}</span></li>
            <li>Active Draft ID: <span className="font-mono text-amber-300">{currentManifest.projectId}</span></li>
            <li>Renderer Family: {RendererLabel(baselineProject.rendererFamily)}</li>
            <li>Pinned Snapshots: {Object.keys(currentManifest.pinnedSnapshots).length} frozen asset copies</li>
          </ul>
        </div>
      )}
    </div>
  );
}

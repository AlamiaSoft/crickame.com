import {
  CheckCircle2,
  Download,
  Eye,
  GitFork,
  Layers,
  Play,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  FACTORY_CATALOG_PACKAGES,
  STUDIO_CAPABILITY_REGISTRY,
  certifyGamePackage,
  forkGamePackageV2,
  getStudioCapability,
  type CapabilityBinding,
  type CertificationReport,
  type GamePackageV2,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';

export interface StudioFactoryRemixModalProps {
  playerName: string;
  embedded?: boolean;
  initialHeroSpriteUrl?: string;
  onClose?: () => void;
  onPreviewPackage: (pkg: GamePackageV2, renderMode: '2d' | '3d') => void;
  onOpenSpriteViewer?: () => void;
}

export function StudioFactoryRemixModal({
  playerName,
  embedded = false,
  initialHeroSpriteUrl,
  onClose,
  onPreviewPackage,
  onOpenSpriteViewer,
}: StudioFactoryRemixModalProps) {
  const [catalogPackages, setCatalogPackages] = useState<GamePackageV2[]>(() => [
    ...FACTORY_CATALOG_PACKAGES,
  ]);
  const [selectedParentSlug, setSelectedParentSlug] = useState<string>(
    FACTORY_CATALOG_PACKAGES[0]?.slug ?? 'cat-jump'
  );
  const [title, setTitle] = useState('Cat Jump Remix');
  const [authorDisplay, setAuthorDisplay] = useState(playerName || 'Creator');
  const [bindings, setBindings] = useState<CapabilityBinding[]>(() =>
    (FACTORY_CATALOG_PACKAGES[0]?.spec.capabilities ?? []).map((c) => ({
      ...c,
      params: { ...(c.params ?? {}) },
    }))
  );
  const [heroSpriteUrl, setHeroSpriteUrl] = useState(
    initialHeroSpriteUrl ||
      FACTORY_CATALOG_PACKAGES[0]?.spec.assets.spriteSheetUrls.hero ||
      '/assets/sprites/cat-climber.png'
  );
  useEffect(() => {
    if (initialHeroSpriteUrl) setHeroSpriteUrl(initialHeroSpriteUrl);
  }, [initialHeroSpriteUrl]);
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{ playUrl?: string; error?: string } | null>(
    null
  );

  // Fetch any D1-promoted packages alongside built-in catalog
  useEffect(() => {
    let cancelled = false;
    void fetch(`${getApiBaseUrl()}/api/studio/factory/packages`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { packages?: GamePackageV2[] } | null) => {
        if (!cancelled && Array.isArray(data?.packages) && data.packages.length > 0) {
          setCatalogPackages(data.packages);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const parentPkg = useMemo(
    () =>
      catalogPackages.find((p) => p.slug === selectedParentSlug) ?? FACTORY_CATALOG_PACKAGES[0]!,
    [catalogPackages, selectedParentSlug]
  );

  const handleSelectParent = (slug: string) => {
    const found = catalogPackages.find((p) => p.slug === slug);
    if (!found) return;
    setSelectedParentSlug(slug);
    setTitle(`${found.spec.title} Remix`.slice(0, 48));
    setBindings(
      found.spec.capabilities.map((c) => ({ ...c, params: { ...(c.params ?? {}) } }))
    );
    setHeroSpriteUrl(found.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png');
    setPublishResult(null);
  };

  const updateParam = (capId: string, paramKey: string, val: number | boolean | string) => {
    setBindings((prev) =>
      prev.map((b) =>
        b.capabilityId === capId ? { ...b, params: { ...(b.params ?? {}), [paramKey]: val } } : b
      )
    );
    setPublishResult(null);
  };

  const draftPkg: GamePackageV2 = useMemo(() => {
    const forked = forkGamePackageV2(parentPkg, {
      title,
      authorDisplay,
      createdWith: 'studio_ui',
      patchCapabilities: bindings,
      now: parentPkg.provenance.updatedAt,
    });
    return {
      ...forked.pkg,
      spec: {
        ...forked.pkg.spec,
        assets: {
          ...forked.pkg.spec.assets,
          spriteSheetUrls: {
            ...forked.pkg.spec.assets.spriteSheetUrls,
            hero: heroSpriteUrl,
          },
        },
      },
    };
  }, [parentPkg, title, authorDisplay, bindings, heroSpriteUrl]);

  const certReport: CertificationReport = useMemo(() => certifyGamePackage(draftPkg), [draftPkg]);

  const handleSpriteUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setHeroSpriteUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublishRemix = async () => {
    setPublishing(true);
    setPublishResult(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(parentPkg.slug)}/remix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          authorDisplay,
          patchCapabilities: bindings,
          spriteSheetUrls: { hero: heroSpriteUrl },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        playUrl?: string;
        error?: string;
      };
      if (!res.ok) {
        setPublishResult({ error: data.error || `Publish failed (${res.status})` });
      } else {
        setPublishResult({ playUrl: data.playUrl });
      }
    } catch (err) {
      setPublishResult({ error: err instanceof Error ? err.message : 'Network error' });
    } finally {
      setPublishing(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draftPkg, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${draftPkg.slug}.package.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const panelContent = (
    <div
      className={
        embedded
          ? 'w-full bg-[#0D1528] border border-cyan-400/20 rounded-3xl p-4 sm:p-6 text-white'
          : 'w-full max-w-4xl bg-[#0D1528] border border-cyan-400/25 rounded-3xl p-4 sm:p-6 shadow-2xl max-h-[92dvh] overflow-y-auto text-white'
      }
    >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Factory V2 Capability Workbench ({STUDIO_CAPABILITY_REGISTRY.length} Capabilities)
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold">
              Remix &amp; Certify Composable Games
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Generated dynamically from capability schemas — tune physics, bar speed, and scoring rules with instant 8-gate certification.
            </p>
          </div>
          {!embedded && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Close capability remixer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Left + Center: Package Metadata & Schema-Driven Sliders */}
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="text-xs">
                <span className="block font-bold text-slate-300 mb-1">Base Template</span>
                <select
                  value={selectedParentSlug}
                  onChange={(e) => handleSelectParent(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-xs"
                >
                  {catalogPackages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.spec.title} ({p.tier})
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs">
                <span className="block font-bold text-slate-300 mb-1">Remix Title</span>
                <input
                  type="text"
                  value={title}
                  maxLength={48}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-xs"
                />
              </label>

              <label className="text-xs">
                <span className="block font-bold text-slate-300 mb-1">Creator Handle</span>
                <input
                  type="text"
                  value={authorDisplay}
                  maxLength={28}
                  onChange={(e) => setAuthorDisplay(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white text-xs"
                />
              </label>
            </div>

            {/* Dynamic Capability Parameters */}
            <div className="space-y-3 max-h-[46dvh] overflow-y-auto pr-1">
              {bindings.map((binding) => {
                const def = getStudioCapability(binding.capabilityId);
                if (!def) return null;
                const numericOrBoolParams = def.parameters.filter(
                  (p) => p.type === 'number' || p.type === 'boolean' || p.type === 'enum'
                );
                if (numericOrBoolParams.length === 0) return null;

                return (
                  <div
                    key={def.id}
                    className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <div>
                        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-300 mr-2">
                          {def.category}
                        </span>
                        <span className="text-xs font-extrabold text-white">{def.title}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">{def.id}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {numericOrBoolParams.map((param) => {
                        const currVal =
                          binding.params?.[param.key] !== undefined
                            ? binding.params[param.key]!
                            : param.defaultValue;

                        if (param.type === 'boolean') {
                          return (
                            <label
                              key={param.key}
                              className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-950/70 border border-white/5 text-xs cursor-pointer"
                            >
                              <span className="text-slate-300 truncate">{param.key}</span>
                              <input
                                type="checkbox"
                                checked={Boolean(currVal)}
                                onChange={(e) =>
                                  updateParam(def.id, param.key, e.target.checked)
                                }
                                className="accent-cyan-400"
                              />
                            </label>
                          );
                        }

                        if (param.type === 'enum' && param.enumValues) {
                          return (
                            <label
                              key={param.key}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-white/5 text-xs"
                            >
                              <span className="block text-[11px] text-slate-300 mb-1">
                                {param.key}
                              </span>
                              <select
                                value={String(currVal)}
                                onChange={(e) => updateParam(def.id, param.key, e.target.value)}
                                className="w-full px-2 py-1 rounded bg-slate-900 text-white text-xs border border-white/10"
                              >
                                {param.enumValues.map((ev) => (
                                  <option key={ev} value={ev}>
                                    {ev}
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        }

                        const numVal = Number(currVal);
                        return (
                          <label
                            key={param.key}
                            className="px-2.5 py-1.5 rounded-xl bg-slate-950/70 border border-white/5 text-xs"
                          >
                            <div className="flex items-center justify-between text-[11px] mb-1">
                              <span className="text-slate-300">{param.key}</span>
                              <span className="font-mono font-bold text-cyan-300">{numVal}</span>
                            </div>
                            <input
                              type="range"
                              min={param.min ?? 0}
                              max={param.max ?? 1000}
                              step={param.step ?? 1}
                              value={numVal}
                              onChange={(e) =>
                                updateParam(def.id, param.key, Number(e.target.value))
                              }
                              className="w-full accent-cyan-400"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Provenance, Hero Sprite, 8-Gate Certifier & Launch */}
          <div className="space-y-3">
            <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <GitFork className="w-3.5 h-3.5 text-cyan-300" />
                  Provenance &amp; Hero
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  fork of {parentPkg.slug}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-cyan-300" />
                  Swap 4×2 Sprite
                  <input
                    type="file"
                    accept="image/png,image/webp,image/jpeg"
                    onChange={handleSpriteUpload}
                    className="hidden"
                  />
                </label>
                {onOpenSpriteViewer && (
                  <button
                    type="button"
                    onClick={onOpenSpriteViewer}
                    className="px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-amber-300" />
                    Viewer
                  </button>
                )}
              </div>
            </div>

            {/* Live 8-Gate Certification Meter */}
            <div className="rounded-2xl bg-slate-900/80 border border-white/10 p-3.5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-extrabold">8-Gate Auto Certification</span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold ${
                    certReport.certified
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {certReport.certified ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <ShieldAlert className="w-3 h-3" />
                  )}
                  {certReport.score}%
                </span>
              </div>

              <div className="space-y-1">
                {certReport.checks.map((chk) => (
                  <div
                    key={chk.gateId}
                    className="flex items-center justify-between text-[11px] px-2 py-1 rounded-lg bg-slate-950/60"
                  >
                    <span className="text-slate-300 truncate">{chk.gateId}</span>
                    <span className={chk.passed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                      {chk.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onPreviewPackage(draftPkg, '2d')}
                  className="py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Preview 2D
                </button>
                <button
                  type="button"
                  onClick={() => onPreviewPackage(draftPkg, '3d')}
                  className="py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  Preview 3D
                </button>
              </div>

              <button
                type="button"
                disabled={!certReport.certified || publishing}
                onClick={handlePublishRemix}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                {publishing ? 'Publishing Certified Remix...' : 'Publish Remix to Play URL'}
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .package.json
              </button>

              {publishResult?.playUrl && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200">
                  Published! Play live:{' '}
                  <a href={publishResult.playUrl} className="underline font-bold">
                    {publishResult.playUrl}
                  </a>
                </div>
              )}
              {publishResult?.error && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200">
                  {publishResult.error}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
  );

  if (embedded) return panelContent;

  return (
    <div
      className="fixed inset-0 z-[65] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-label="Factory Capability Remixer"
    >
      {panelContent}
    </div>
  );
}

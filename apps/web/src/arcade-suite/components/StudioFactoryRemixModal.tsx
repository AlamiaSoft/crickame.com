import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  GitFork,
  Globe,
  Layers,
  Link2,
  Lock,
  Palette,
  Play,
  RotateCcw,
  Share2,
  ShieldAlert,
  Sliders,
  Sparkles,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { type ChangeEvent, useEffect, useMemo, useState } from 'react';
import {
  FACTORY_CATALOG_PACKAGES,
  STUDIO_CAPABILITY_REGISTRY,
  STUDIO_SPRITE_LIBRARY,
  certifyGamePackage,
  forkGamePackageV2,
  getStudioCapability,
  resolveStudioWorldDriver,
  type BehaviorRuleNode,
  type CapabilityBinding,
  type CertificationReport,
  type GamePackageV2,
  type StudioScenePalette,
  type StudioWorldBackdrop,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import {
  buildAbsolutePlayUrl,
  getStudioAuthHeaders,
  recordLocalPublishedRemix,
  shareOrCopyUrl,
  updateFactoryRemix,
  type StudioVisibility,
} from '../../services/studio-creations';
import { getApiBaseUrl } from '../../services/storage';
import { AnimatedSpriteThumbnail } from './AnimatedSpriteCastPicker';
import { StudioBehaviorRulesEditor } from './StudioBehaviorRulesEditor';
import { StudioPaletteEditor } from './StudioPaletteEditor';

function cloneBehaviorRules(rules: readonly BehaviorRuleNode[]): BehaviorRuleNode[] {
  return rules.map((r) => ({
    id: r.id,
    trigger: r.trigger,
    ...(r.condition ? { condition: { ...r.condition } } : {}),
    actions: r.actions.map((a) => ({ type: a.type, params: { ...a.params } })),
  }));
}

function withHeroSpriteEnabled(list: readonly CapabilityBinding[]): CapabilityBinding[] {
  return list.map((b) => {
    if (b.capabilityId === 'world.grid_path_board') {
      return { ...b, params: { ...(b.params ?? {}), showHeroToken: true } };
    }
    if (b.capabilityId === 'world.orbital_slingshot') {
      return { ...b, params: { ...(b.params ?? {}), showHeroSprite: true } };
    }
    return b;
  });
}

export interface StudioFactoryRemixModalProps {
  playerName: string;
  embedded?: boolean;
  initialBaseSlug?: string;
  initialHeroSpriteUrl?: string;
  heroSpriteSelectionNonce?: number;
  initialWorld?: StudioWorldSpec;
  worldSelectionNonce?: number;
  onClose?: () => void;
  onPreviewPackage: (pkg: GamePackageV2, renderMode: '2d' | '3d') => void;
  onOpenSpriteViewer?: () => void;
  onOpenWorldStudio?: (currentWorld?: StudioWorldSpec) => void;
}

export function StudioFactoryRemixModal({
  playerName,
  embedded = false,
  initialBaseSlug,
  initialHeroSpriteUrl,
  heroSpriteSelectionNonce,
  initialWorld,
  worldSelectionNonce,
  onClose,
  onPreviewPackage,
  onOpenSpriteViewer,
  onOpenWorldStudio,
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
  const [hasCustomHeroSprite, setHasCustomHeroSprite] = useState(Boolean(initialHeroSpriteUrl));
  const [behaviorRules, setBehaviorRules] = useState<BehaviorRuleNode[]>(() =>
    cloneBehaviorRules(FACTORY_CATALOG_PACKAGES[0]?.spec.behaviorRules ?? [])
  );
  const [customPalette, setCustomPalette] = useState<Partial<StudioScenePalette> | undefined>(() =>
    FACTORY_CATALOG_PACKAGES[0]?.spec.assets.customPalette
      ? { ...FACTORY_CATALOG_PACKAGES[0].spec.assets.customPalette }
      : undefined
  );
  const [backdrop, setBackdrop] = useState<StudioWorldBackdrop | undefined>(
    () => FACTORY_CATALOG_PACKAGES[0]?.spec.assets.backdrop
  );
  const [worldSpec, setWorldSpec] = useState<StudioWorldSpec | undefined>(
    () => initialWorld ?? FACTORY_CATALOG_PACKAGES[0]?.spec.assets.world
  );
  const [activeSection, setActiveSection] = useState<'capabilities' | 'rules' | 'palette'>(
    'capabilities'
  );
  const [visibility, setVisibility] = useState<'private' | 'friends' | 'public'>('private');
  const [publishing, setPublishing] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [updatingVis, setUpdatingVis] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    slug?: string;
    playUrl?: string;
    feedUrl?: string | null;
    visibility?: StudioVisibility;
    error?: string;
  } | null>(null);

  const applyCustomHeroSprite = (url: string) => {
    setHeroSpriteUrl(url);
    setHasCustomHeroSprite(true);
    setBindings((prev) => withHeroSpriteEnabled(prev));
    setPublishResult(null);
  };

  useEffect(() => {
    if (initialHeroSpriteUrl) {
      applyCustomHeroSprite(initialHeroSpriteUrl);
    }
  }, [initialHeroSpriteUrl, heroSpriteSelectionNonce]);

  useEffect(() => {
    if (initialBaseSlug && catalogPackages.some((p) => p.slug === initialBaseSlug)) {
      if (selectedParentSlug !== initialBaseSlug) {
        handleSelectParent(initialBaseSlug);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBaseSlug, catalogPackages]);

  useEffect(() => {
    if (initialWorld) {
      setWorldSpec(initialWorld);
      setCustomPalette(initialWorld.palette);
      setPublishResult(null);
    }
  }, [initialWorld, worldSelectionNonce]);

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

  const driverId = useMemo(() => resolveStudioWorldDriver(parentPkg).id, [parentPkg]);

  const handleSelectParent = (slug: string) => {
    const found = catalogPackages.find((p) => p.slug === slug);
    if (!found) return;
    setSelectedParentSlug(slug);
    setTitle(`${found.spec.title} Remix`.slice(0, 48));
    const nextBindings = found.spec.capabilities.map((c) => ({
      ...c,
      params: { ...(c.params ?? {}) },
    }));
    setBehaviorRules(cloneBehaviorRules(found.spec.behaviorRules));
    setCustomPalette(
      found.spec.assets.customPalette ? { ...found.spec.assets.customPalette } : undefined
    );
    setBackdrop(found.spec.assets.backdrop);
    setWorldSpec(found.spec.assets.world);
    if (hasCustomHeroSprite) {
      setBindings(withHeroSpriteEnabled(nextBindings));
    } else {
      setBindings(nextBindings);
      setHeroSpriteUrl(found.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png');
    }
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

  const handleRulesChange = (nextRules: BehaviorRuleNode[]) => {
    setBehaviorRules(nextRules);
    setPublishResult(null);
  };

  const handlePaletteChange = (nextPalette: Partial<StudioScenePalette> | undefined) => {
    setCustomPalette(nextPalette);
    if (!nextPalette && worldSpec) {
      setWorldSpec(undefined);
    }
    setPublishResult(null);
  };

  const handleBackdropChange = (nextBackdrop: StudioWorldBackdrop | undefined) => {
    setBackdrop(nextBackdrop);
    if (!nextBackdrop) {
      setWorldSpec(undefined);
    }
    setPublishResult(null);
  };

  const { pkg: draftPkg, errors: draftErrors } = useMemo(
    () =>
      forkGamePackageV2(parentPkg, {
        title,
        authorDisplay,
        createdWith: 'studio_ui',
        patchCapabilities: bindings,
        behaviorRules,
        customPalette: customPalette ?? null,
        backdrop: backdrop ?? null,
        world: worldSpec ?? null,
        spriteSheetUrls: { hero: heroSpriteUrl },
        now: parentPkg.provenance.updatedAt,
      }),
    [parentPkg, title, authorDisplay, bindings, behaviorRules, customPalette, backdrop, worldSpec, heroSpriteUrl]
  );

  const certReport: CertificationReport = useMemo(() => certifyGamePackage(draftPkg), [draftPkg]);

  const handleSpriteUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyCustomHeroSprite(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetHeroSprite = () => {
    setHasCustomHeroSprite(false);
    setHeroSpriteUrl(parentPkg.spec.assets.spriteSheetUrls.hero || '/assets/sprites/cat-climber.png');
    setPublishResult(null);
  };

  const matchedHeroSprite = useMemo(
    () => STUDIO_SPRITE_LIBRARY.find((s) => s.atlasUrl === heroSpriteUrl),
    [heroSpriteUrl]
  );

  const handlePublishRemix = async () => {
    setPublishing(true);
    setPublishResult(null);
    setCopiedUrl(false);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/factory/packages/${encodeURIComponent(parentPkg.slug)}/remix`, {
        method: 'POST',
        credentials: 'include',
        headers: getStudioAuthHeaders(true),
        body: JSON.stringify({
          title,
          authorDisplay,
          visibility,
          patchCapabilities: bindings,
          behaviorRules,
          customPalette: customPalette ?? null,
          backdrop: backdrop ?? null,
          world: worldSpec ?? null,
          spriteSheetUrls: { hero: heroSpriteUrl },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        slug?: string;
        playUrl?: string;
        feedUrl?: string | null;
        visibility?: StudioVisibility;
        error?: string;
      };
      if (!res.ok) {
        setPublishResult({ error: data.error || `Publish failed (${res.status})` });
      } else {
        const finalVis = data.visibility || visibility;
        if (data.slug) {
          recordLocalPublishedRemix({
            slug: data.slug,
            title,
            parentSlug: parentPkg.slug,
            visibility: finalVis,
          });
        }
        setPublishResult({
          slug: data.slug,
          playUrl: data.playUrl,
          feedUrl: data.feedUrl ?? null,
          visibility: finalVis,
        });
      }
    } catch (err) {
      setPublishResult({ error: err instanceof Error ? err.message : 'Network error' });
    } finally {
      setPublishing(false);
    }
  };

  const handleQuickVisibilityChange = async (next: 'private' | 'friends' | 'public') => {
    if (!publishResult?.slug || updatingVis) return;
    setUpdatingVis(true);
    try {
      const updated = await updateFactoryRemix(publishResult.slug, { visibility: next });
      setVisibility(next);
      setPublishResult((prev) =>
        prev
          ? {
              ...prev,
              visibility: updated.visibility,
              feedUrl: updated.feedUrl,
            }
          : prev
      );
    } catch (err) {
      setPublishResult((prev) => ({
        ...prev,
        error: err instanceof Error ? err.message : 'Could not update visibility',
      }));
    } finally {
      setUpdatingVis(false);
    }
  };

  const handleCopyPublishedUrl = async (preferCopy: boolean) => {
    if (!publishResult?.slug) return;
    const absUrl = buildAbsolutePlayUrl(publishResult.slug);
    const outcome = await shareOrCopyUrl({
      title,
      text: `Play my GamePad remix: ${title}`,
      url: absUrl,
      preferCopy,
    });
    if (outcome === 'copied') {
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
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

            {/* Workbench Section Switcher */}
            <div
              className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-900/90 border border-white/10"
              role="tablist"
              aria-label="Remix workbench sections"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'capabilities'}
                onClick={() => setActiveSection('capabilities')}
                className={`py-2 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  activeSection === 'capabilities'
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                Capabilities
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'rules'}
                onClick={() => setActiveSection('rules')}
                className={`py-2 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  activeSection === 'rules'
                    ? 'bg-amber-300 text-slate-950'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                Gameplay Rules ({behaviorRules.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeSection === 'palette'}
                onClick={() => setActiveSection('palette')}
                className={`py-2 px-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  activeSection === 'palette'
                    ? 'bg-indigo-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                World &amp; Palette{customPalette || backdrop ? ' • Custom' : ''}
              </button>
            </div>

            {activeSection === 'capabilities' && (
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
            )}

            {activeSection === 'rules' && (
              <StudioBehaviorRulesEditor
                driverId={driverId}
                rules={behaviorRules}
                onChange={handleRulesChange}
              />
            )}

            {activeSection === 'palette' && (
              <StudioPaletteEditor
                driverId={driverId}
                customPalette={customPalette}
                backdrop={backdrop}
                worldSpec={worldSpec}
                onChange={handlePaletteChange}
                onChangeBackdrop={handleBackdropChange}
                onChangeWorldSpec={(w) => {
                  setWorldSpec(w);
                  if (w) setCustomPalette(w.palette);
                  setPublishResult(null);
                }}
                onOpenWorldStudio={onOpenWorldStudio ? () => onOpenWorldStudio(worldSpec) : undefined}
              />
            )}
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

              {/* Active Hero Sprite Preview */}
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/75 border border-white/10">
                {matchedHeroSprite ? (
                  <AnimatedSpriteThumbnail entry={matchedHeroSprite} size={44} />
                ) : (
                  <div
                    className="w-11 h-11 rounded-lg bg-[#091124] border border-white/10 shrink-0"
                    style={{
                      backgroundImage: `url("${heroSpriteUrl}")`,
                      backgroundSize: '400% 200%',
                      backgroundPosition: '0% 0%',
                      backgroundRepeat: 'no-repeat',
                    }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">
                    {matchedHeroSprite ? matchedHeroSprite.name : 'Custom / AI Sprite'}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {hasCustomHeroSprite ? 'Custom override active' : 'Template default'}
                  </div>
                </div>
                {hasCustomHeroSprite && (
                  <button
                    type="button"
                    onClick={resetHeroSprite}
                    title="Reset to template default sprite"
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>

              {/* Quick Library Sprite Switcher */}
              <div className="flex flex-wrap gap-1.5">
                {STUDIO_SPRITE_LIBRARY.map((sp) => {
                  const selected = heroSpriteUrl === sp.atlasUrl;
                  return (
                    <button
                      key={sp.slug}
                      type="button"
                      onClick={() => applyCustomHeroSprite(sp.atlasUrl)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer transition-colors border ${
                        selected
                          ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {sp.name}
                    </button>
                  );
                })}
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

              {draftErrors.length > 0 && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 space-y-0.5">
                  <div className="font-extrabold">Fix package validation errors first:</div>
                  {draftErrors.slice(0, 3).map((err, i) => (
                    <div key={i} className="text-[11px]">
                      • {err}
                    </div>
                  ))}
                </div>
              )}

              {/* 3-Tier Visibility Picker (defaults to Private) */}
              <div className="rounded-xl bg-slate-900/90 border border-white/10 p-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                  <span>Visibility</span>
                  <span className="text-slate-300 normal-case font-medium">
                    {visibility === 'private'
                      ? 'Only you can play'
                      : visibility === 'friends'
                        ? 'Anyone with link'
                        : 'Live in Feed & Search'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['private', 'Private', Lock],
                      ['friends', 'Friends', Link2],
                      ['public', 'Public', Globe],
                    ] as const
                  ).map(([id, label, Icon]) => {
                    const active = visibility === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setVisibility(id)}
                        className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                          active
                            ? id === 'public'
                              ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                              : id === 'friends'
                                ? 'bg-amber-500/25 border border-amber-400/50 text-amber-200'
                                : 'bg-white/15 border border-white/30 text-white'
                            : 'bg-slate-950/60 border border-transparent text-slate-400 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={draftErrors.length > 0 || !certReport.certified || publishing}
                onClick={handlePublishRemix}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-orange-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                {publishing
                  ? 'Saving Certified Remix...'
                  : visibility === 'private'
                    ? 'Save Private Remix'
                    : visibility === 'friends'
                      ? 'Save Friends / Link Remix'
                      : 'Publish Remix to Feed'}
              </button>

              <button
                type="button"
                onClick={handleExportJson}
                className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export .package.json
              </button>

              {publishResult?.playUrl && publishResult.slug && (
                <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-100 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold">Remix saved!</span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-950/50 border border-white/15 text-[10px] font-bold uppercase tracking-wider">
                      {publishResult.visibility === 'friends'
                        ? 'Friends'
                        : publishResult.visibility || 'private'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-slate-950/70 border border-white/10">
                    <code className="text-[10px] text-cyan-200 truncate flex-1">
                      {buildAbsolutePlayUrl(publishResult.slug)}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyPublishedUrl(true)}
                      className="p-1 rounded bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                      aria-label="Copy play URL"
                    >
                      {copiedUrl ? (
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <a
                      href={publishResult.playUrl}
                      className="py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] inline-flex items-center justify-center gap-1 no-underline"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play Now
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyPublishedUrl(false)}
                      className="py-1.5 px-2 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/40 text-cyan-100 font-bold text-[11px] inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                      {copiedUrl ? 'Copied!' : 'Share URL'}
                    </button>
                  </div>

                  {/* Quick visibility flip after testing */}
                  <div className="grid grid-cols-3 gap-1 pt-0.5">
                    {(
                      [
                        ['private', 'Private'],
                        ['friends', 'Friends'],
                        ['public', 'Public'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        disabled={updatingVis}
                        onClick={() => void handleQuickVisibilityChange(id)}
                        className={`py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                          publishResult.visibility === id
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-slate-950/60 text-slate-300 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] pt-0.5">
                    <a
                      href="/studio?tab=my-remixes"
                      className="underline font-bold text-cyan-200 hover:text-white"
                    >
                      My Remixes →
                    </a>
                    {publishResult.visibility === 'public' && (
                      <a
                        href={`/?g=${encodeURIComponent(publishResult.slug)}`}
                        className="underline font-bold text-emerald-200 hover:text-white inline-flex items-center gap-0.5"
                      >
                        View in Feed
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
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

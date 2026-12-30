import { useEffect, useMemo, useRef, useState } from 'react';
import {
  listStudioEntities,
  STUDIO_ENTITY_REGISTRY,
  STUDIO_SPRITE_LIBRARY,
  type StudioEntityAsset,
  type StudioSpriteEntry,
} from '@crickiq/game-engine';
import { CloudUpload, Copy, Download, Link2, Pause, Play, RotateCcw, Sparkles } from 'lucide-react';
import { getApiBaseUrl } from '../../services/storage';
import {
  useStudioAssetPacks,
  type FlattenedStudioPackAsset,
  type StudioAssetPackCategory,
} from '../../services/studio-asset-packs';
import { EditabilityPill } from './StudioSharedVisuals';
import { StudioSpriteHubPanel } from './StudioSpriteHubPanel';
import { VisualIdentityComposer } from './VisualIdentityComposer';
import { JourneyStoryBuilder } from './JourneyStoryBuilder';

const CUSTOM_ASSETS_KEY = 'gamepad_studio_custom_entities_v1';

interface AssetCustomConfig {
  primaryColor: string;
  secondaryColor: string;
  glow: number; // 0..1
  roughness: number; // 0..1
  scale: number; // 0.6..1.6
  fps: number;
}

interface StoredCustomAsset {
  asset: StudioEntityAsset;
  config: AssetCustomConfig;
}

function readCustomAssets(): StoredCustomAsset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_ASSETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredCustomAsset[]) : [];
  } catch {
    return [];
  }
}

function saveCustomAssets(list: StoredCustomAsset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_ASSETS_KEY, JSON.stringify(list.slice(0, 24)));
  } catch {
    // ignore storage errors
  }
}

function defaultConfigFor(asset: StudioEntityAsset): AssetCustomConfig {
  return {
    primaryColor: asset.swatchHex || '#2BE4FF',
    secondaryColor: asset.secondaryHex || '#0F172A',
    glow: asset.kind === 'pbr_material_preset' ? 0.72 : 0.55,
    roughness: asset.id.includes('frosted') || asset.id.includes('slate') ? 0.55 : 0.22,
    scale: 1,
    fps: asset.frameMeta?.fps ?? 8,
  };
}

function recolorInlineSvg(
  svg: string,
  origPrimary: string,
  origSecondary: string | undefined,
  nextPrimary: string,
  nextSecondary: string
): string {
  let out = svg;
  if (origPrimary) {
    out = out.replace(new RegExp(origPrimary.replace('#', '\\#'), 'gi'), nextPrimary);
  }
  if (origSecondary) {
    out = out.replace(new RegExp(origSecondary.replace('#', '\\#'), 'gi'), nextSecondary);
  }
  return out;
}

const PACK_CATEGORY_LABELS: Record<StudioAssetPackCategory, string> = {
  biome: 'Biome',
  platform: 'Platform',
  planet: 'Planet',
  orbiter: 'Orbiter',
};

export interface StudioAssetLibraryPanelProps {
  initialSubTab?: 'all' | 'packs' | 'sheets' | 'objects' | 'materials';
  onUseSpriteInFactory: (entry: StudioSpriteEntry) => void;
  onUsePackAssetInRemix?: (item: FlattenedStudioPackAsset) => void;
  onOpenImports: () => void;
}

export function StudioAssetLibraryPanel({
  initialSubTab = 'all',
  onUseSpriteInFactory,
  onUsePackAssetInRemix,
  onOpenImports,
}: StudioAssetLibraryPanelProps) {
  const {
    packs: studioPacks,
    flatAssets: packAssets,
    totalCount: packTotalCount,
  } = useStudioAssetPacks();

  const [subTab, setSubTab] = useState<'all' | 'packs' | 'sheets' | 'objects' | 'materials'>(
    initialSubTab
  );
  const [packCategoryFilter, setPackCategoryFilter] = useState<'all' | StudioAssetPackCategory>('all');
  const [selectedPackKey, setSelectedPackKey] = useState<string | null>(null);
  const [tilePreviewMode, setTilePreviewMode] = useState<'contain' | 'tile'>('tile');
  const [query, setQuery] = useState('');
  const [editFilter, setEditFilter] = useState('all');

  const [customStored, setCustomStored] = useState<StoredCustomAsset[]>(() => readCustomAssets());
  const allAssets = useMemo<StudioEntityAsset[]>(
    () => [...customStored.map((c) => c.asset), ...STUDIO_ENTITY_REGISTRY],
    [customStored]
  );

  const [selectedId, setSelectedId] = useState<string>(
    () => allAssets[0]?.id ?? 'sprite-cat-climber'
  );
  const selectedAsset = useMemo(
    () => allAssets.find((a) => a.id === selectedId) ?? allAssets[0]!,
    [allAssets, selectedId]
  );

  const [config, setConfig] = useState<AssetCustomConfig>(() => defaultConfigFor(selectedAsset));
  const [playing, setPlaying] = useState(true);
  const [frameIdx, setFrameIdx] = useState(0);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const custom = customStored.find((c) => c.asset.id === selectedAsset.id);
    setConfig(custom ? { ...custom.config } : defaultConfigFor(selectedAsset));
    setFrameIdx(0);
    setStatusMsg(null);
  }, [selectedAsset.id]);

  useEffect(() => {
    if (subTab === 'packs' && !selectedPackKey && packAssets.length > 0) {
      setSelectedPackKey(packAssets[0]!.assetKey);
    }
  }, [subTab, selectedPackKey, packAssets]);

  const selectedPack = useMemo(
    () => (selectedPackKey ? packAssets.find((p) => p.assetKey === selectedPackKey) ?? null : null),
    [selectedPackKey, packAssets]
  );

  // Animated Canvas Preview Loop for Materials, Game Objects & Sprite Sheets
  useEffect(() => {
    if (subTab === 'sheets' || subTab === 'packs' || selectedPack) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let disposed = false;
    const spriteImg =
      selectedAsset.kind === 'sprite_sheet' && selectedAsset.atlasUrl
        ? (() => {
            const img = new Image();
            img.src = selectedAsset.atlasUrl!;
            return img;
          })()
        : null;

    const startTime = performance.now();

    const draw = (now: number) => {
      if (disposed) return;
      const elapsed = playing ? (now - startTime) * 0.001 : 0;
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;

      ctx.clearRect(0, 0, w, h);

      // Studio Backdrop
      const bg = ctx.createRadialGradient(cx, cy * 0.8, 12, cx, cy, w * 0.72);
      bg.addColorStop(0, `${config.primaryColor}33`);
      bg.addColorStop(0.55, '#0F182D');
      bg.addColorStop(1, '#070B16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle floor grid
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let gx = 24; gx < w; gx += 28) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 24; gy < h; gy += 28) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      if (selectedAsset.kind === 'sprite_sheet' && spriteImg && selectedAsset.frameMeta) {
        const meta = selectedAsset.frameMeta;
        const totalFrames = meta.cols * meta.rows;
        const activeFrame = playing
          ? Math.floor(elapsed * config.fps) % totalFrames
          : frameIdx % totalFrames;
        const col = activeFrame % meta.cols;
        const row = Math.floor(activeFrame / meta.cols);
        const drawSize = 112 * config.scale;

        if (spriteImg.complete && spriteImg.naturalWidth > 0) {
          const fw = spriteImg.naturalWidth / meta.cols;
          const fh = spriteImg.naturalHeight / meta.rows;
          ctx.save();
          ctx.shadowColor = config.primaryColor;
          ctx.shadowBlur = config.glow * 24;
          ctx.drawImage(
            spriteImg,
            col * fw,
            row * fh,
            fw,
            fh,
            cx - drawSize * 0.5,
            cy - drawSize * 0.5,
            drawSize,
            drawSize
          );
          ctx.restore();
        }
      } else if (
        selectedAsset.kind === 'pbr_material_preset' ||
        selectedAsset.kind === 'cosmetic_skin' ||
        selectedAsset.kind === 'cue_skin'
      ) {
        // 3D Material Orb + Beveled Architectural Tile with animated light sweep
        const r = 46 * config.scale;
        const lx = cx - r * 0.36 + Math.sin(elapsed * 1.4) * 14;
        const ly = cy - r * 0.38 + Math.cos(elapsed * 1.1) * 8;

        // Rim Glow Halo
        ctx.save();
        ctx.globalAlpha = 0.25 + config.glow * 0.55;
        const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.6);
        halo.addColorStop(0, config.primaryColor);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sphere Core
        const grad = ctx.createRadialGradient(lx, ly, r * 0.08, cx, cy, r);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.28, config.primaryColor);
        grad.addColorStop(0.82, config.secondaryColor);
        grad.addColorStop(1, '#050814');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();

        // Fresnel Edge Ring
        ctx.strokeStyle = config.primaryColor;
        ctx.globalAlpha = 0.4 + config.glow * 0.5;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Specular Sharpness driven by roughness (lower roughness = crisper glint)
        const specAlpha = Math.max(0.15, 1 - config.roughness);
        ctx.fillStyle = `rgba(255,255,255,${specAlpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(
          lx,
          ly,
          6 + config.roughness * 14,
          3.5 + config.roughness * 8,
          -0.45,
          0,
          Math.PI * 2
        );
        ctx.fill();

        if (selectedAsset.kind === 'cue_skin') {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(-0.4 + Math.sin(elapsed * 1.1) * 0.08);
          const cueGrad = ctx.createLinearGradient(-110, 0, 110, 0);
          cueGrad.addColorStop(0, config.secondaryColor);
          cueGrad.addColorStop(0.65, config.primaryColor);
          cueGrad.addColorStop(1, '#FFFFFF');
          ctx.fillStyle = cueGrad;
          ctx.fillRect(-105, -4, 210, 8);
          ctx.restore();
        }
      } else if (selectedAsset.kind === 'game_object') {
        const s = config.scale;
        if (selectedAsset.id.includes('orbit')) {
          const radius = 32 * s;
          const orbitR = 64 * s;
          ctx.strokeStyle = `${config.primaryColor}88`;
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.arc(cx, cy, orbitR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          const pGrad = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, radius);
          pGrad.addColorStop(0, '#FFFFFF');
          pGrad.addColorStop(0.4, config.primaryColor);
          pGrad.addColorStop(1, config.secondaryColor);
          ctx.fillStyle = pGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();

          // Orbiting comet dot
          const ang = elapsed * 2.1;
          ctx.fillStyle = '#FFE082';
          ctx.shadowColor = config.primaryColor;
          ctx.shadowBlur = 12 * config.glow;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * orbitR, cy + Math.sin(ang) * orbitR, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else if (selectedAsset.id.includes('gridlock')) {
          // Isometric beveled glowing cube
          const sz = 38 * s;
          const bob = Math.sin(elapsed * 2.2) * 5;
          ctx.save();
          ctx.translate(cx, cy + bob);
          ctx.shadowColor = config.primaryColor;
          ctx.shadowBlur = 18 * config.glow;
          ctx.fillStyle = config.primaryColor;
          ctx.beginPath();
          ctx.moveTo(0, -sz);
          ctx.lineTo(sz, -sz * 0.45);
          ctx.lineTo(0, sz * 0.1);
          ctx.lineTo(-sz, -sz * 0.45);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = config.secondaryColor;
          ctx.beginPath();
          ctx.moveTo(-sz, -sz * 0.45);
          ctx.lineTo(0, sz * 0.1);
          ctx.lineTo(0, sz);
          ctx.lineTo(-sz, sz * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          const r = 36 * s;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(elapsed * 0.6);
          ctx.fillStyle = config.primaryColor;
          ctx.shadowColor = config.primaryColor;
          ctx.shadowBlur = 18 * config.glow;
          ctx.fillRect(-r, -r, r * 2, r * 2);
          ctx.restore();
        }
      }

      if (playing) {
        raf = requestAnimationFrame(draw);
      }
    };

    if (playing) {
      raf = requestAnimationFrame(draw);
    } else {
      draw(startTime);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [subTab, selectedAsset, selectedPack, config, playing, frameIdx]);

  const filteredPackAssets = useMemo(() => {
    if (subTab !== 'all' && subTab !== 'packs') return [];
    if (editFilter === 'reference_only') return [];
    const q = query.trim().toLowerCase();
    return packAssets.filter((item) => {
      if (subTab === 'packs' && packCategoryFilter !== 'all' && item.category !== packCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.entry.label} ${item.entry.id} ${item.category} ${item.entry.source ?? ''} ${(item.entry.tags ?? []).join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [subTab, editFilter, query, packAssets, packCategoryFilter]);

  const filtered = useMemo(() => {
    if (subTab === 'packs') return [];
    const q = query.trim().toLowerCase();
    const baseFiltered = listStudioEntities({
      kind:
        subTab === 'objects'
          ? 'objects'
          : subTab === 'materials'
            ? 'materials'
            : 'all',
      editability: editFilter,
      query,
    });
    const customMatched = customStored
      .map((c) => c.asset)
      .filter((item) => {
        if (subTab === 'materials' && item.registry !== 'material') return false;
        if (subTab === 'objects' && item.registry === 'material' && item.kind !== 'cue_skin') return false;
        if (editFilter !== 'all' && item.editability !== editFilter) return false;
        if (q && !`${item.name} ${item.description} ${item.sourceGameName}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    return [...customMatched, ...baseFiltered];
  }, [customStored, subTab, editFilter, query]);

  const handleDuplicateVariant = () => {
    const suffix = Math.random().toString(36).slice(2, 6);
    const cloned: StudioEntityAsset = {
      ...selectedAsset,
      id: `custom-${selectedAsset.id}-${suffix}`,
      slug: `custom-${selectedAsset.slug}-${suffix}`,
      version: 1,
      name: `${selectedAsset.name.replace(/ \(Remix.*\)$/i, '')} (Remix)`,
      sourceGameName: `${selectedAsset.sourceGameName} · Remix`,
      editability: 'adapted_editable',
      swatchHex: config.primaryColor,
      secondaryHex: config.secondaryColor,
      ...(selectedAsset.inlineSvg
        ? {
            inlineSvg: recolorInlineSvg(
              selectedAsset.inlineSvg,
              selectedAsset.swatchHex,
              selectedAsset.secondaryHex,
              config.primaryColor,
              config.secondaryColor
            ),
          }
        : {}),
    };
    const nextList = [{ asset: cloned, config: { ...config } }, ...customStored];
    setCustomStored(nextList);
    saveCustomAssets(nextList);
    setSelectedId(cloned.id);
    setStatusMsg(`Saved custom remix "${cloned.name}" in Asset Library.`);
  };

  const handlePublishCloudVersion = async () => {
    setPublishing(true);
    setStatusMsg(null);
    const payloadAsset: StudioEntityAsset = {
      ...selectedAsset,
      swatchHex: config.primaryColor,
      secondaryHex: config.secondaryColor,
      ...(selectedAsset.inlineSvg
        ? {
            inlineSvg: recolorInlineSvg(
              selectedAsset.inlineSvg,
              selectedAsset.swatchHex,
              selectedAsset.secondaryHex,
              config.primaryColor,
              config.secondaryColor
            ),
          }
        : {}),
    };
    try {
      const res = await fetch(
        `${getApiBaseUrl()}/api/studio/registries/${selectedAsset.registry}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assetId: selectedAsset.id,
            name: selectedAsset.name,
            sourceGameId: selectedAsset.sourceGameId,
            author: 'Creator',
            payload: payloadAsset,
          }),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        saved?: boolean;
        version?: number;
        error?: string;
      };
      if (res.ok && data.saved && data.version) {
        const versioned: StudioEntityAsset = {
          ...payloadAsset,
          version: data.version,
        };
        const nextList = [
          { asset: versioned, config: { ...config } },
          ...customStored.filter((c) => c.asset.id !== versioned.id || c.asset.version !== data.version),
        ];
        setCustomStored(nextList);
        saveCustomAssets(nextList);
        setStatusMsg(
          `Published ${selectedAsset.registry}:${selectedAsset.id}@v${data.version} to immutable Cloud Registry.`
        );
        return;
      }
      setStatusMsg(data.error ?? 'Saved locally (offline cloud fallback).');
    } catch {
      handleDuplicateVariant();
      setStatusMsg('Saved local variant (API unavailable right now).');
    } finally {
      setPublishing(false);
    }
  };

  const handleExportAsset = () => {
    const payload =
      selectedAsset.kind === 'svg_actor' && selectedAsset.inlineSvg
        ? recolorInlineSvg(
            selectedAsset.inlineSvg,
            selectedAsset.swatchHex,
            selectedAsset.secondaryHex,
            config.primaryColor,
            config.secondaryColor
          )
        : JSON.stringify({ asset: selectedAsset, customization: config }, null, 2);
    const mime = selectedAsset.kind === 'svg_actor' ? 'image/svg+xml' : 'application/json';
    const ext = selectedAsset.kind === 'svg_actor' ? 'svg' : 'asset.json';
    const blob = new Blob([payload], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedAsset.slug}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${selectedAsset.slug}.${ext}`);
  };

  const liveSvgString =
    selectedAsset.kind === 'svg_actor' && selectedAsset.inlineSvg
      ? recolorInlineSvg(
          selectedAsset.inlineSvg,
          selectedAsset.swatchHex,
          selectedAsset.secondaryHex,
          config.primaryColor,
          config.secondaryColor
        )
      : null;

  const spriteMatch = STUDIO_SPRITE_LIBRARY.find(
    (s) => `sprite-${s.id}` === selectedAsset.id
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Unified Entities, Sprites &amp; 3D Materials Workbench
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            Asset Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Preview, recolor, tune PBR shading, duplicate custom variants, or animate sprite sheets across all harvested GamePad assets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImports}
            className="px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
          >
            Migration inventory
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sheets')}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold cursor-pointer"
          >
            + Sprite Studio &amp; AI Gen
          </button>
        </div>
      </div>

      {/* Game Visual Identity & Prompt Recipe Composer */}
      <VisualIdentityComposer />

      {/* Critterlink Multi-Zone Story & AI Director Builder */}
      <JourneyStoryBuilder />

      {/* Subtabs */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">
        {(
          [
            ['all', `All assets (${allAssets.length + packTotalCount})`],
            ['packs', `Biomes & Textures (${packTotalCount})`],
            ['sheets', 'Sprites & Procedural'],
            ['materials', '3D Materials & Skins'],
            ['objects', 'Objects & Game Props'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id);
              if (id !== 'packs' && id !== 'all') {
                setSelectedPackKey(null);
              }
            }}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              subTab === id
                ? 'border-cyan-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'sheets' ? (
        <StudioSpriteHubPanel onUseInFactory={onUseSpriteInFactory} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Cols: Filterable Asset Grid */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search assets, biomes, textures, or source game..."
                className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 flex-1 min-w-[180px]"
              />
              {subTab !== 'packs' && (
                <select
                  aria-label="Filter assets by editability"
                  value={editFilter}
                  onChange={(e) => setEditFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
                >
                  <option value="all">All editability ({filtered.length + filteredPackAssets.length})</option>
                  <option value="native_editable">Native editable</option>
                  <option value="adapted_editable">Adapted editable</option>
                  <option value="reference_only">Reference only</option>
                </select>
              )}
            </div>

            {subTab === 'packs' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', `All (${packAssets.length})`],
                    ['biome', `Biomes (${studioPacks.biomes.length})`],
                    ['platform', `Platforms (${studioPacks.platforms.length})`],
                    ['planet', `Planets (${studioPacks.planets.length})`],
                    ...(studioPacks.orbiters.length > 0
                      ? ([['orbiter', `Orbiters (${studioPacks.orbiters.length})`]] as const)
                      : []),
                  ] as ReadonlyArray<readonly ['all' | StudioAssetPackCategory, string]>
                ).map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPackCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      packCategoryFilter === cat
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-white/10 text-slate-300 hover:bg-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {filteredPackAssets.map((pack) => {
                const active = selectedPackKey === pack.assetKey;
                const paletteColors = pack.entry.palette
                  ? Object.values(pack.entry.palette).filter(Boolean).slice(0, 4)
                  : [];
                return (
                  <button
                    key={pack.assetKey}
                    type="button"
                    onClick={() => {
                      setSelectedPackKey(pack.assetKey);
                      setStatusMsg(null);
                    }}
                    className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                      active
                        ? 'border-cyan-400 ring-1 ring-cyan-400/35'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="h-24 relative overflow-hidden border-b border-white/10 bg-[#070B16] flex items-center justify-center">
                      <img
                        src={pack.entry.url}
                        alt={pack.entry.label}
                        loading="lazy"
                        className={
                          pack.category === 'planet'
                            ? 'w-16 h-16 rounded-full object-cover shadow-lg border border-white/20'
                            : 'w-full h-full object-cover'
                        }
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-extrabold uppercase tracking-wider text-white backdrop-blur-sm">
                        {PACK_CATEGORY_LABELS[pack.category]}
                      </span>
                      <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-300/40 text-[9px] font-bold text-cyan-200 backdrop-blur-sm">
                        {pack.entry.source === 'comfyui' ? 'ComfyUI' : 'Pack'}
                      </span>
                    </div>
                    <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-extrabold text-white truncate">
                          {pack.entry.label}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {pack.entry.tags?.slice(0, 3).join(' · ') || 'Studio asset pack'}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-[9px] font-bold text-emerald-200">
                          Studio Pack
                        </span>
                        {paletteColors.length > 0 && (
                          <div className="flex items-center gap-0.5">
                            {paletteColors.map((hex, i) => (
                              <span
                                key={`${pack.assetKey}-sw-${i}`}
                                className="w-2.5 h-2.5 rounded-full border border-white/40"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

              {filtered.map((item) => {
                const active = !selectedPackKey && selectedAsset.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedPackKey(null);
                      setSelectedId(item.id);
                    }}
                    className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                      active
                        ? 'border-cyan-400 ring-1 ring-cyan-400/35'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div
                      className="h-20 flex items-center justify-center p-2 border-b border-white/10"
                      style={{
                        background: `radial-gradient(circle at 50% 45%, ${item.swatchHex}33, #0B1222 72%)`,
                      }}
                    >
                      {item.inlineSvg ? (
                        <img
                          src={`data:image/svg+xml;utf8,${encodeURIComponent(item.inlineSvg)}`}
                          alt={item.name}
                          className="w-12 h-12 object-contain"
                        />
                      ) : item.atlasUrl ? (
                        <div
                          className="w-12 h-12 bg-no-repeat"
                          style={{
                            backgroundImage: `url("${item.atlasUrl}")`,
                            backgroundSize: '400% 200%',
                            backgroundPosition: '0% 0%',
                          }}
                        />
                      ) : (
                        <div
                          className="w-10 h-10 rounded-full border border-white/30 shadow-lg"
                          style={{
                            background: `radial-gradient(circle at 30% 30%, #FFF, ${item.swatchHex} 45%, ${item.secondaryHex || '#0F172A'})`,
                          }}
                        />
                      )}
                    </div>
                    <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="text-xs font-extrabold text-white truncate">{item.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {item.sourceGameName}
                        </div>
                      </div>
                      <EditabilityPill editability={item.editability} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: Interactive Asset Preview & Remix Workbench */}
          {selectedPack ? (
            <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-cyan-400/25 p-4 space-y-3.5 lg:sticky lg:top-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                    Studio Asset Pack · {PACK_CATEGORY_LABELS[selectedPack.category]}
                  </div>
                  <h3 className="text-base font-extrabold text-white truncate">
                    {selectedPack.entry.label}
                  </h3>
                  <div className="text-[11px] text-slate-400 truncate">
                    {selectedPack.entry.source === 'comfyui' ? 'ComfyUI' : 'Studio Pack'} · {selectedPack.entry.url}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-300/40 text-[10px] font-bold text-cyan-200 shrink-0">
                  {selectedPack.entry.source === 'comfyui' ? 'ComfyUI' : 'Pack'}
                </span>
              </div>

              {/* Category-aware Live Preview */}
              <div className="relative h-56 rounded-2xl overflow-hidden border border-white/10 bg-[#070B16] flex items-center justify-center">
                {selectedPack.category === 'biome' ? (
                  <img
                    src={selectedPack.entry.url}
                    alt={selectedPack.entry.label}
                    className="w-full h-full object-cover"
                  />
                ) : selectedPack.category === 'platform' ? (
                  <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-[radial-gradient(circle_at_50%_45%,#15223D,#070B16_75%)]">
                    {tilePreviewMode === 'tile' ? (
                      <div className="w-full max-w-[300px] space-y-3">
                        <div
                          className="h-10 rounded-xl border-2 border-white/25 shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
                          style={{
                            backgroundImage: `url("${selectedPack.entry.url}")`,
                            backgroundRepeat: 'repeat-x',
                            backgroundSize: 'auto 100%',
                          }}
                        />
                        <div
                          className="w-3/4 mx-auto h-8 rounded-lg border border-white/20 shadow-md"
                          style={{
                            backgroundImage: `url("${selectedPack.entry.url}")`,
                            backgroundRepeat: 'repeat-x',
                            backgroundSize: 'auto 100%',
                          }}
                        />
                      </div>
                    ) : (
                      <img
                        src={selectedPack.entry.url}
                        alt={selectedPack.entry.label}
                        className="max-w-full max-h-44 object-contain rounded-xl border border-white/15"
                      />
                    )}
                    <div className="absolute right-2.5 bottom-2.5 inline-flex rounded-lg overflow-hidden border border-white/15 bg-slate-950/90 text-[10px] font-bold">
                      <button
                        type="button"
                        onClick={() => setTilePreviewMode('tile')}
                        className={`px-2 py-1 cursor-pointer ${
                          tilePreviewMode === 'tile'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Seamless Bar
                      </button>
                      <button
                        type="button"
                        onClick={() => setTilePreviewMode('contain')}
                        className={`px-2 py-1 cursor-pointer ${
                          tilePreviewMode === 'contain'
                            ? 'bg-cyan-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        Single Tile
                      </button>
                    </div>
                  </div>
                ) : selectedPack.category === 'planet' ? (
                  <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_50%_45%,#182447,#050814_75%)]">
                    <div className="w-36 h-36 rounded-full overflow-hidden border border-white/25 shadow-[0_0_32px_rgba(43,228,255,0.35)]">
                      <img
                        src={selectedPack.entry.url}
                        alt={selectedPack.entry.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_50%_45%,#15223D,#070B16_75%)]">
                    <img
                      src={selectedPack.entry.url}
                      alt={selectedPack.entry.label}
                      className="max-w-36 max-h-36 object-contain"
                    />
                  </div>
                )}
              </div>

              {selectedPack.entry.palette && Object.keys(selectedPack.entry.palette).length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Harmonized Palette
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(selectedPack.entry.palette).map(([key, hex]) =>
                      hex ? (
                        <div
                          key={key}
                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#0B1222] border border-white/10 text-[10px]"
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-white/30"
                            style={{ backgroundColor: hex }}
                          />
                          <span className="font-semibold text-slate-300">{key}</span>
                          <span className="font-mono text-slate-400">{hex}</span>
                        </div>
                      ) : null
                    )}
                  </div>
                </div>
              )}

              {selectedPack.entry.tags && selectedPack.entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedPack.entry.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-semibold text-slate-300"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {statusMsg && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
                  {statusMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {onUsePackAssetInRemix && (
                  <button
                    type="button"
                    onClick={() => onUsePackAssetInRemix(selectedPack)}
                    className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Use in Visual Remix</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(selectedPack.entry.url).catch(() => {});
                    setStatusMsg(`Copied asset URL: ${selectedPack.entry.url}`);
                  }}
                  className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Copy URL</span>
                </button>
                <a
                  href={selectedPack.entry.url}
                  download={`${selectedPack.entry.id}.webp`}
                  className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              </div>
            </div>
          ) : (
          <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-cyan-400/25 p-4 space-y-3.5 lg:sticky lg:top-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                  Interactive Asset Workbench
                </div>
                <h3 className="text-base font-extrabold text-white">{selectedAsset.name}</h3>
                <div className="text-[11px] text-slate-400">
                  {selectedAsset.sourceGameName} · {selectedAsset.renderTargets.join(' · ')}
                </div>
              </div>
              <EditabilityPill editability={selectedAsset.editability} />
            </div>

            {/* Live Interactive Viewport */}
            <div className="relative h-56 rounded-2xl overflow-hidden border border-white/10 bg-[#070B16] flex items-center justify-center">
              {liveSvgString ? (
                <div className="w-full h-full flex items-center justify-center bg-[radial-gradient(circle_at_50%_45%,#15223D,#070B16_75%)]">
                  <img
                    src={`data:image/svg+xml;utf8,${encodeURIComponent(liveSvgString)}`}
                    alt={selectedAsset.name}
                    style={{
                      transform: `scale(${config.scale})`,
                      filter: `drop-shadow(0 0 ${Math.round(config.glow * 20)}px ${config.primaryColor})`,
                    }}
                    className="w-28 h-28 object-contain transition-transform"
                  />
                </div>
              ) : (
                <canvas ref={canvasRef} width={360} height={224} className="w-full h-full block" />
              )}

              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="absolute right-2.5 bottom-2.5 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? 'Pause' : 'Animate'}
              </button>
            </div>

            {/* Customization Sliders & Color Pickers */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
                <span className="font-semibold text-slate-300">Primary</span>
                <input
                  type="color"
                  value={config.primaryColor.startsWith('#') ? config.primaryColor.slice(0, 7) : '#2BE4FF'}
                  onChange={(e) => setConfig((c) => ({ ...c, primaryColor: e.target.value }))}
                  className="w-7 h-6 rounded bg-transparent cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
                <span className="font-semibold text-slate-300">Accent</span>
                <input
                  type="color"
                  value={config.secondaryColor.startsWith('#') ? config.secondaryColor.slice(0, 7) : '#0F172A'}
                  onChange={(e) => setConfig((c) => ({ ...c, secondaryColor: e.target.value }))}
                  className="w-7 h-6 rounded bg-transparent cursor-pointer"
                />
              </label>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block space-y-1">
                <div className="flex justify-between text-slate-300 font-semibold">
                  <span>Glow / Rim Intensity</span>
                  <span className="font-mono text-cyan-300">{Math.round(config.glow * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(config.glow * 100)}
                  onChange={(e) => setConfig((c) => ({ ...c, glow: Number(e.target.value) / 100 }))}
                  className="w-full accent-cyan-400"
                />
              </label>

              {selectedAsset.kind === 'pbr_material_preset' || selectedAsset.kind === 'cosmetic_skin' ? (
                <label className="block space-y-1">
                  <div className="flex justify-between text-slate-300 font-semibold">
                    <span>Surface Roughness</span>
                    <span className="font-mono text-cyan-300">{Math.round(config.roughness * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={Math.round(config.roughness * 100)}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, roughness: Number(e.target.value) / 100 }))
                    }
                    className="w-full accent-cyan-400"
                  />
                </label>
              ) : null}

              <label className="block space-y-1">
                <div className="flex justify-between text-slate-300 font-semibold">
                  <span>Scale</span>
                  <span className="font-mono text-cyan-300">{Math.round(config.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={150}
                  value={Math.round(config.scale * 100)}
                  onChange={(e) => setConfig((c) => ({ ...c, scale: Number(e.target.value) / 100 }))}
                  className="w-full accent-cyan-400"
                />
              </label>

              {selectedAsset.kind === 'sprite_sheet' && (
                <label className="block space-y-1">
                  <div className="flex justify-between text-slate-300 font-semibold">
                    <span>Animation Speed (FPS)</span>
                    <span className="font-mono text-cyan-300">{config.fps} FPS</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={16}
                    value={config.fps}
                    onChange={(e) => setConfig((c) => ({ ...c, fps: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>
              )}
            </div>

            {statusMsg && (
              <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
                {statusMsg}
              </div>
            )}

            {/* Workbench Action Buttons */}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={handleDuplicateVariant}
                className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Duplicate Variant</span>
              </button>
              <button
                type="button"
                disabled={publishing}
                onClick={() => void handlePublishCloudVersion()}
                className="px-3 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-extrabold text-emerald-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <CloudUpload className="w-3.5 h-3.5" />
                <span>{publishing ? 'Publishing...' : 'Publish Cloud Version'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfig(defaultConfigFor(selectedAsset));
                  setStatusMsg('Reset preview parameters.');
                }}
                className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={handleExportAsset}
                className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>

            {spriteMatch && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onUseSpriteInFactory(spriteMatch)}
                  className="flex-1 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Use in Factory Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('sheets')}
                  className="px-3 py-2 rounded-xl border border-cyan-400/35 text-cyan-200 text-xs font-bold cursor-pointer"
                >
                  Frame Inspector →
                </button>
              </div>
            )}
          </div>
          )}
        </div>
      )}
    </div>
  );
}

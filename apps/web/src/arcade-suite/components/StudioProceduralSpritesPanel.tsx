import { useEffect, useMemo, useRef, useState } from 'react';
import type { StudioSpriteEntry } from '@crickiq/game-engine';
import {
  Download,
  FlipHorizontal2,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  PRO_SPRITE_PACKS,
  PRO_SPRITE_REGISTRY,
  bakeProceduralActorToFactorySheet,
  exportSpritePngDataUrl,
  exportSpriteSheetDataUrl,
  loadActorConfig,
  renderProceduralSprite,
  resetActorConfig,
  saveActorConfig,
  type ActorRole,
  type StudioActorManifest,
  type StudioConfigMap,
  type StudioGameManifest,
} from '../../services/procedural-sprites-bridge';

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

function ProceduralActorThumb({
  actor,
  config,
  accent,
}: {
  actor: StudioActorManifest;
  config: StudioConfigMap;
  accent: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 84;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const glow = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.55);
    glow.addColorStop(0, `${accent}33`);
    glow.addColorStop(1, 'rgba(7, 11, 22, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    renderProceduralSprite(ctx, actor, size / 2, size * 0.54, 0.42, config, {
      anim: actor.animations[0]?.id ?? 'idle',
      time: 0.35,
      dir: 1,
      silhouette: false,
    });
  }, [actor, config, accent]);

  return (
    <canvas
      ref={ref}
      style={{ width: 84, height: 84 }}
      className="block mx-auto"
    />
  );
}

export interface StudioProceduralSpritesPanelProps {
  onUseBakedSprite?: (entry: StudioSpriteEntry, role: 'hero' | 'enemy') => void;
}

export function StudioProceduralSpritesPanel({
  onUseBakedSprite,
}: StudioProceduralSpritesPanelProps) {
  const allEntries = useMemo(() => PRO_SPRITE_REGISTRY.listSprites(), []);
  const [packFilter, setPackFilter] = useState<string>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | ActorRole>('all');
  const [query, setQuery] = useState('');

  const [selectedRendererId, setSelectedRendererId] = useState<string>(
    () => allEntries[0]?.rendererId ?? 'blink-katana:cyber-ronin'
  );

  // Per-rendererId config cache initialized lazily from localStorage
  const [configs, setConfigs] = useState<Record<string, StudioConfigMap>>(() => {
    const map: Record<string, StudioConfigMap> = {};
    for (const item of allEntries) {
      map[item.rendererId] = loadActorConfig(item.actor);
    }
    return map;
  });

  const selected = useMemo(
    () => allEntries.find((e) => e.rendererId === selectedRendererId) ?? allEntries[0]!,
    [allEntries, selectedRendererId]
  );

  const activeConfig = configs[selected.rendererId] ?? selected.actor.defaults;

  const [anim, setAnim] = useState<string>(
    () => selected.actor.animations[0]?.id ?? 'idle'
  );
  const [playing, setPlaying] = useState(true);
  const [dir, setDir] = useState<1 | -1>(1);
  const [silhouette, setSilhouette] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const firstAnim = selected.actor.animations[0]?.id ?? 'idle';
    setAnim((prev) =>
      selected.actor.animations.some((a) => a.id === prev) ? prev : firstAnim
    );
    setStatusMsg(null);
  }, [selected.rendererId, selected.actor.animations]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter(({ pack, actor, rendererId }) => {
      if (packFilter !== 'all' && pack.id !== packFilter) return false;
      if (roleFilter !== 'all' && actor.role !== roleFilter) return false;
      if (!q) return true;
      return `${actor.name} ${actor.subtitle} ${pack.name} ${pack.shortName} ${actor.role} ${rendererId}`
        .toLowerCase()
        .includes(q);
    });
  }, [allEntries, packFilter, roleFilter, query]);

  const spotlightRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = spotlightRef.current;
    if (!canvas) return;
    let raf = 0;
    let disposed = false;
    const startTime = performance.now();

    const draw = (now: number) => {
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 380));
      const h = Math.max(200, Math.round(rect.height || 240));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // Cosmic studio stage backdrop
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, w * 0.72);
        bg.addColorStop(0, `${selected.pack.accent}30`);
        bg.addColorStop(0.55, '#0F182D');
        bg.addColorStop(1, '#070B16');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Subtle alignment grid
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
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

        const elapsed = playing ? (now - startTime) * 0.001 : 0.35;
        renderProceduralSprite(ctx, selected.actor, w * 0.5, h * 0.54, 1.05, activeConfig, {
          anim,
          time: elapsed,
          dir,
          silhouette,
        });
      }
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
  }, [selected, activeConfig, anim, playing, dir, silhouette]);

  const updateConfigField = (key: string, value: string | number | boolean) => {
    const next: StudioConfigMap = { ...activeConfig, [key]: value };
    saveActorConfig(selected.actor, next);
    setConfigs((prev) => ({ ...prev, [selected.rendererId]: next }));
  };

  const applyPreset = (values: StudioConfigMap) => {
    const next: StudioConfigMap = { ...selected.actor.defaults, ...values };
    saveActorConfig(selected.actor, next);
    setConfigs((prev) => ({ ...prev, [selected.rendererId]: next }));
    setStatusMsg('Preset applied and saved to local game sync storage.');
  };

  const handleReset = () => {
    const fresh = resetActorConfig(selected.actor);
    setConfigs((prev) => ({ ...prev, [selected.rendererId]: fresh }));
    setStatusMsg(`Reset "${selected.actor.name}" to defaults.`);
  };

  const handleBakeToRemix = () => {
    try {
      const { entry } = bakeProceduralActorToFactorySheet(
        selected.pack,
        selected.actor,
        activeConfig
      );
      const targetRole: 'hero' | 'enemy' = selected.actor.role === 'hero' ? 'hero' : 'enemy';
      setStatusMsg(`Baked 4×2 sheet for "${selected.actor.name}" → opening Visual Remix.`);
      onUseBakedSprite?.(entry, targetRole);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to bake 4×2 spritesheet.');
    }
  };

  const handleExportPng = () => {
    try {
      const url = exportSpritePngDataUrl(selected.actor, activeConfig, {
        anim,
        dir,
        silhouette,
        size: 512,
      });
      downloadDataUrl(url, `${selected.pack.id}-${selected.actor.id}.png`);
      setStatusMsg(`Exported 512px PNG for "${selected.actor.name}".`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to export PNG.');
    }
  };

  const handleExportSheet = () => {
    try {
      const res = exportSpriteSheetDataUrl(selected.actor, activeConfig, {
        dir,
        silhouette,
      });
      downloadDataUrl(res.dataUrl, `${selected.pack.id}-${selected.actor.id}-sheet.png`);
      setStatusMsg(`Exported ${res.frames.length}-frame spritesheet PNG.`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to export sheet.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left 7 Cols: Filterable Procedural Sprite Gallery */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search procedural heroes, enemies, bosses, or games..."
            className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 flex-1 min-w-[200px]"
          />
          <select
            aria-label="Filter procedural sprites by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | ActorRole)}
            className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
          >
            <option value="all">All roles ({allEntries.length})</option>
            <option value="hero">Heroes</option>
            <option value="enemy">Enemies</option>
            <option value="boss">Bosses</option>
          </select>
        </div>

        {/* Game Pack Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPackFilter('all')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
              packFilter === 'all'
                ? 'bg-cyan-400 text-slate-950'
                : 'bg-white/10 text-slate-300 hover:bg-white/15'
            }`}
          >
            All ({allEntries.length})
          </button>
          {PRO_SPRITE_PACKS.map((pack: StudioGameManifest) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => setPackFilter(pack.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                packFilter === pack.id
                  ? 'bg-indigo-500 text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: pack.accent }}
              />
              {pack.shortName} ({pack.actors.length})
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {filtered.map(({ pack, actor, rendererId }) => {
            const active = selected.rendererId === rendererId;
            const cfg = configs[rendererId] ?? actor.defaults;
            return (
              <button
                key={rendererId}
                type="button"
                onClick={() => setSelectedRendererId(rendererId)}
                className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                  active
                    ? 'border-cyan-400 ring-1 ring-cyan-400/35'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="relative h-24 bg-[#070B16] border-b border-white/10 flex items-center justify-center">
                  <ProceduralActorThumb actor={actor} config={cfg} accent={pack.accent} />
                  <span
                    className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-extrabold text-white backdrop-blur-sm"
                    style={{ borderLeft: `2px solid ${pack.accent}` }}
                  >
                    {pack.shortName}
                  </span>
                  <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-violet-500/25 border border-violet-300/40 text-[9px] font-bold uppercase text-violet-200 backdrop-blur-sm">
                    {actor.role}
                  </span>
                </div>
                <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-white truncate">{actor.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{actor.subtitle}</div>
                  </div>
                  <div className="flex items-center justify-between pt-0.5 text-[9px] font-bold">
                    <span className="text-cyan-300">Procedural 2D</span>
                    {pack.liveSync && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        Live Sync
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right 5 Cols: Live Procedural Sprite Workbench */}
      <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-cyan-400/25 p-4 space-y-3.5 lg:sticky lg:top-4 max-h-[82vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
              Procedural Sprite · {selected.pack.name}
            </div>
            <h3 className="text-base font-extrabold text-white truncate">{selected.actor.name}</h3>
            <div className="text-[11px] text-slate-400 truncate">{selected.actor.subtitle}</div>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <span className="px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-300/40 text-[10px] font-bold uppercase text-violet-200">
              {selected.actor.role}
            </span>
            {selected.pack.liveSync && (
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-bold text-emerald-200">
                Auto-Saved Sync
              </span>
            )}
          </div>
        </div>

        {/* Animated Spotlight Canvas */}
        <div className="relative h-60 rounded-2xl overflow-hidden border border-white/10 bg-[#070B16]">
          <canvas ref={spotlightRef} className="w-full h-full block" />
          <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDir((d) => (d === 1 ? -1 : 1))}
              title="Flip horizontally"
              className="px-2 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-[10px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <FlipHorizontal2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setSilhouette((s) => !s)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                silhouette
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-950/85 text-slate-200 border-white/15'
              }`}
            >
              Silhouette
            </button>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-[10px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
            >
              {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {playing ? 'Pause' : 'Play'}
            </button>
          </div>
        </div>

        {/* Animation Pills */}
        {selected.actor.animations.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {selected.actor.animations.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAnim(a.id)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                  anim === a.id
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}

        {/* Quick Presets */}
        {selected.actor.presets.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Quick Presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selected.actor.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset.values)}
                  className="px-2.5 py-1 rounded-lg bg-[#0B1222] hover:bg-white/10 border border-white/10 text-[10px] font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-white/40"
                    style={{ backgroundColor: preset.swatch }}
                  />
                  {preset.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Color Fields */}
        {selected.actor.colorFields.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Colors
            </div>
            <div className="space-y-1.5">
              {selected.actor.colorFields.map((field) => {
                const rawVal = activeConfig[field.key];
                const hex =
                  typeof rawVal === 'string' && rawVal.startsWith('#')
                    ? rawVal.slice(0, 7)
                    : field.swatches[0] ?? '#2BE4FF';
                return (
                  <div
                    key={field.key}
                    className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-[#0B1222] border border-white/10 text-xs"
                  >
                    <span className="font-semibold text-slate-300">{field.label}</span>
                    <div className="flex items-center gap-1">
                      {field.swatches.slice(0, 6).map((sw) => (
                        <button
                          key={sw}
                          type="button"
                          aria-label={`${field.label} ${sw}`}
                          onClick={() => updateConfigField(field.key, sw)}
                          className={`w-4 h-4 rounded-full border cursor-pointer ${
                            hex.toLowerCase() === sw.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/30'
                          }`}
                          style={{ backgroundColor: sw }}
                        />
                      ))}
                      <input
                        type="color"
                        value={hex}
                        onChange={(e) => updateConfigField(field.key, e.target.value)}
                        className="w-6 h-5 ml-1 rounded bg-transparent cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Choice Fields */}
        {selected.actor.choiceFields.length > 0 && (
          <div className="space-y-2">
            {selected.actor.choiceFields.map((field) => {
              const current = String(activeConfig[field.key] ?? field.options[0]?.id ?? '');
              return (
                <div key={field.key} className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {field.label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {field.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateConfigField(field.key, opt.id)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer border ${
                          current === opt.id
                            ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                            : 'bg-[#0B1222] border-white/10 text-slate-300 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Slider Fields */}
        {selected.actor.sliderFields.length > 0 && (
          <div className="space-y-2 text-xs">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Proportions &amp; Style
            </div>
            {selected.actor.sliderFields.map((field) => {
              const numVal = Number(activeConfig[field.key] ?? field.min);
              return (
                <label key={field.key} className="block space-y-1">
                  <div className="flex justify-between text-slate-300 font-semibold">
                    <span>{field.label}</span>
                    <span className="font-mono text-cyan-300">
                      {Number.isFinite(numVal) ? numVal : field.min}
                      {field.unit ?? ''}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    value={Number.isFinite(numVal) ? numVal : field.min}
                    onChange={(e) => updateConfigField(field.key, Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </label>
              );
            })}
          </div>
        )}

        {statusMsg && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
            {statusMsg}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2 pt-1">
          {onUseBakedSprite && (
            <button
              type="button"
              onClick={handleBakeToRemix}
              className="w-full px-3 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Bake 4×2 Sheet → Use in Visual Remix</span>
            </button>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportPng}
              className="flex-1 px-2.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>512px PNG</span>
            </button>
            <button
              type="button"
              onClick={handleExportSheet}
              className="flex-1 px-2.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Sheet PNG</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

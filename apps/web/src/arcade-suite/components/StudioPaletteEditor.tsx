import { Loader2, Palette, Plus, RotateCcw, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  STUDIO_BACKDROP_HORIZON_KINDS,
  STUDIO_BACKDROP_PARTICLE_MOTIONS,
  STUDIO_BACKDROP_PARTICLE_SHAPES,
  STUDIO_BACKDROP_WASH_KINDS,
  STUDIO_PALETTE_FIELDS,
  STUDIO_PALETTE_PRESETS,
  STUDIO_WORLD_PRESETS,
  getDefaultBackdropForDriver,
  getDefaultPaletteForDriver,
  resolveScenePalette,
  type StudioBackdropHorizonKind,
  type StudioBackdropParticleLayer,
  type StudioBackdropParticleMotion,
  type StudioBackdropParticleShape,
  type StudioBackdropWashKind,
  type StudioBackdropWashLayer,
  type StudioScenePalette,
  type StudioWorldBackdrop,
  type StudioWorldDirectorMode,
  type StudioWorldSpec,
} from '@crickiq/game-engine';
import { getApiBaseUrl } from '../../services/storage';

export interface StudioPaletteEditorProps {
  driverId: string;
  customPalette?: Partial<StudioScenePalette>;
  backdrop?: StudioWorldBackdrop;
  worldSpec?: StudioWorldSpec;
  onChange: (nextPalette: Partial<StudioScenePalette> | undefined) => void;
  onChangeBackdrop?: (nextBackdrop: StudioWorldBackdrop | undefined) => void;
  onChangeWorldSpec?: (nextWorld: StudioWorldSpec | undefined) => void;
  onOpenWorldStudio?: () => void;
}

const HEX6_RE = /^#[0-9a-fA-F]{6}$/;

function toColorInputHex(hex: string): string {
  const trimmed = hex.trim();
  if (HEX6_RE.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed.split('');
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return '#2BE4FF';
}

export function StudioPaletteEditor({
  driverId,
  customPalette,
  backdrop,
  worldSpec,
  onChange,
  onChangeBackdrop,
  onChangeWorldSpec,
  onOpenWorldStudio,
}: StudioPaletteEditorProps) {
  const basePalette = getDefaultPaletteForDriver(driverId);
  const effectivePalette = resolveScenePalette(basePalette, customPalette);
  const defaultBackdrop = getDefaultBackdropForDriver(driverId);
  const effectiveBackdrop = backdrop ?? defaultBackdrop;

  const [hexDrafts, setHexDrafts] = useState<Partial<Record<keyof StudioScenePalette, string>>>({});
  const [directorMode, setDirectorMode] = useState<StudioWorldDirectorMode>('modify');
  const [worldPrompt, setWorldPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  useEffect(() => {
    setHexDrafts({});
  }, [driverId, customPalette]);

  const setColorKey = (key: keyof StudioScenePalette, hex: string) => {
    const normalized = hex.trim().toUpperCase();
    onChange({
      ...(customPalette ?? {}),
      [key]: normalized,
    });
  };

  const handleHexTextChange = (key: keyof StudioScenePalette, raw: string) => {
    setHexDrafts((prev) => ({ ...prev, [key]: raw }));
    if (HEX6_RE.test(raw.trim())) {
      setColorKey(key, raw);
    }
  };

  const handleHexBlur = (key: keyof StudioScenePalette) => {
    setHexDrafts((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const updateBackdrop = (patch: Partial<StudioWorldBackdrop>) => {
    if (!onChangeBackdrop) return;
    onChangeBackdrop({
      ...effectiveBackdrop,
      ...patch,
    });
  };

  const handleGenerateOrRefineWorld = async () => {
    const cleanPrompt = worldPrompt.trim();
    if (cleanPrompt.length < 3) {
      setAiStatus({ text: 'Describe the world you want (at least 3 characters).', tone: 'warn' });
      return;
    }
    setAiBusy(true);
    setAiStatus(null);
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/ai/world`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: worldSpec || backdrop ? directorMode : 'create',
          prompt: cleanPrompt,
          driverId,
          currentWorld: worldSpec,
          currentBackdrop: effectiveBackdrop,
          currentPalette: effectivePalette,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        themeLabel?: string;
        worldSpec?: StudioWorldSpec;
        palette?: Partial<StudioScenePalette>;
        backdrop?: StudioWorldBackdrop;
        summary?: string;
        source?: string;
        error?: string;
      };
      if (!res.ok || (!data.backdrop && !data.worldSpec)) {
        setAiStatus({ text: data.error || 'Could not synthesize world.', tone: 'warn' });
        return;
      }
      if (data.worldSpec) {
        onChangeWorldSpec?.(data.worldSpec);
      }
      if (data.palette) {
        onChange({ ...effectivePalette, ...data.palette });
      }
      if (data.backdrop) {
        onChangeBackdrop?.(data.backdrop);
      }
      setWorldPrompt('');
      setAiStatus({
        text: `${data.source === 'ai' ? 'AI' : 'Smart'} World applied: ${data.themeLabel || cleanPrompt}`,
        tone: 'ok',
      });
    } catch (err) {
      setAiStatus({
        text: err instanceof Error ? err.message : 'World synthesis failed.',
        tone: 'warn',
      });
    } finally {
      setAiBusy(false);
    }
  };

  const addParticleLayer = () => {
    if (effectiveBackdrop.particles.length >= 3) return;
    const nextLayer: StudioBackdropParticleLayer = {
      id: `particles-${Date.now().toString(36).slice(-4)}`,
      shape: 'star',
      motion: 'twinkle',
      density: 48,
      speed: 1.1,
      size: 2.0,
      color: effectivePalette.primary,
      parallax: 0.22,
    };
    updateBackdrop({ particles: [...effectiveBackdrop.particles, nextLayer] });
  };

  const addWashLayer = () => {
    if (effectiveBackdrop.washes.length >= 3) return;
    const nextWash: StudioBackdropWashLayer = {
      id: `wash-${Date.now().toString(36).slice(-4)}`,
      kind: 'nebula',
      color: '#9333EA',
      secondaryColor: effectivePalette.primary,
      intensity: 0.55,
      scale: 1.2,
      driftSpeed: 0.35,
    };
    updateBackdrop({ washes: [...effectiveBackdrop.washes, nextWash] });
  };

  const handleResetAll = () => {
    onChange(undefined);
    onChangeBackdrop?.(undefined);
    setAiStatus(null);
  };

  return (
    <div className="space-y-3 max-h-[46dvh] overflow-y-auto pr-1">
      {/* AI World Director */}
      {onChangeBackdrop && (
        <div className="rounded-2xl bg-slate-900/80 border border-indigo-400/25 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
                AI World Director (Describe &amp; Refine in Plain English)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Create a new world or refine your current one — e.g. &ldquo;more dense stars, violet nebula &amp; golden galaxy rays&rdquo; or &ldquo;neon rain rooftop&rdquo;.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {onOpenWorldStudio && (
                <button
                  type="button"
                  onClick={onOpenWorldStudio}
                  className="px-2.5 py-1.5 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/35 text-xs font-extrabold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  Open Full World Studio
                </button>
              )}
              <button
                type="button"
                disabled={!customPalette && !backdrop && !worldSpec}
                onClick={() => {
                  onChangeWorldSpec?.(undefined);
                  handleResetAll();
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Default
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(['create', 'modify', 'transform'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDirectorMode(m)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer border ${
                  directorMode === m
                    ? 'bg-indigo-500/25 border-indigo-300 text-indigo-200'
                    : 'bg-slate-950/70 border-white/10 text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <input
              type="text"
              value={worldPrompt}
              onChange={(e) => setWorldPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleGenerateOrRefineWorld();
                }
              }}
              placeholder="Describe atmosphere, lighting, particles, or tweaks..."
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs text-white focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={() => void handleGenerateOrRefineWorld()}
              className="px-3.5 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 disabled:opacity-50 text-white font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              {aiBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {backdrop ? 'Generate / Refine' : 'Generate World'}
            </button>
          </div>

          {aiStatus && (
            <div
              className={`text-[11px] px-2.5 py-1.5 rounded-lg ${
                aiStatus.tone === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-200'
              }`}
            >
              {aiStatus.text}
            </div>
          )}

          {/* Unified Canonical World Presets + Legacy Backdrop Presets */}
          <div className="pt-1 border-t border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Canonical 8 Biomes &amp; World Templates
            </div>
            <div className="flex flex-wrap gap-1.5">
            {(['create', 'modify', 'transform'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDirectorMode(m)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer border ${
                  directorMode === m
                    ? 'bg-indigo-500/25 border-indigo-300 text-indigo-200'
                    : 'bg-slate-950/70 border-white/10 text-slate-400'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
              {STUDIO_WORLD_PRESETS.map((wp) => (
                <button
                  key={wp.id}
                  type="button"
                  title={wp.summary}
                  onClick={() => {
                    onChange({ ...wp.palette });
                    onChangeWorldSpec?.(wp);
                    onChangeBackdrop({
                      themeLabel: wp.name,
                      particles: wp.particles.map((p) => ({ ...p })),
                      washes: wp.atmosphere.washes.map((w) => ({ ...w })),
                      ...(wp.landmarks[0]
                        ? {
                            horizon: {
                              kind:
                                wp.landmarks[0].kind === 'planet_rings' ||
                                wp.landmarks[0].kind === 'city_skyline' ||
                                wp.landmarks[0].kind === 'forest' ||
                                wp.landmarks[0].kind === 'grid_floor'
                                  ? wp.landmarks[0].kind
                                  : 'mountains',
                              color: wp.landmarks[0].color,
                              opacity: wp.landmarks[0].opacity,
                              parallax: wp.landmarks[0].parallax,
                            },
                          }
                        : {}),
                    });
                    setAiStatus({ text: `Loaded world: ${wp.name}`, tone: 'ok' });
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    worldSpec?.id === wp.id
                      ? 'bg-cyan-400/20 border-cyan-300 text-cyan-200'
                      : 'bg-slate-950/80 hover:bg-slate-800 border-white/10 text-slate-200'
                  }`}
                >
                  <span className="inline-flex items-center -space-x-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-950"
                      style={{ backgroundColor: wp.palette.bgTop }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-950"
                      style={{ backgroundColor: wp.palette.primary }}
                    />
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-slate-950"
                      style={{ backgroundColor: wp.palette.accent }}
                    />
                  </span>
                  {wp.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Mini-Stage Preview (Washes + Horizon + Particles + Palette) */}
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-cyan-300" />
              Live 2D + 3D World Preview
              {effectiveBackdrop.themeLabel ? (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-cyan-200">
                  {effectiveBackdrop.themeLabel}
                </span>
              ) : null}
            </div>
          </div>
          {!onChangeBackdrop && (
            <button
              type="button"
              disabled={!customPalette}
              onClick={handleResetAll}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset Default
            </button>
          )}
        </div>

        <div
          className="relative rounded-2xl p-3 overflow-hidden border border-white/15 shadow-inner"
          style={{
            background: `linear-gradient(180deg, ${effectivePalette.bgTop} 0%, ${effectivePalette.bgBottom} 100%)`,
          }}
        >
          {/* Preview Washes */}
          {effectiveBackdrop.washes.map((w, i) => (
            <div
              key={w.id}
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: Math.min(0.8, w.intensity * 0.75),
                background:
                  w.kind === 'fog_band'
                    ? `linear-gradient(180deg, transparent 45%, ${w.color} 100%)`
                    : `radial-gradient(circle at ${28 + i * 38}% ${32 + (i % 2) * 28}%, ${w.color}, transparent 62%)`,
              }}
            />
          ))}

          {/* Preview Particle Dots */}
          {effectiveBackdrop.particles.slice(0, 2).map((layer, li) => (
            <div key={layer.id} className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: Math.min(18, Math.round(layer.density / 3)) }).map((_, pi) => (
                <span
                  key={pi}
                  className="absolute rounded-full"
                  style={{
                    left: `${(pi * 23 + li * 37 + 9) % 94}%`,
                    top: `${(pi * 31 + li * 19 + 11) % 88}%`,
                    width: `${Math.max(2, Math.min(5, layer.size * 1.4))}px`,
                    height: layer.shape === 'rain' ? '8px' : `${Math.max(2, Math.min(5, layer.size * 1.4))}px`,
                    backgroundColor: layer.color,
                    opacity: 0.75,
                  }}
                />
              ))}
            </div>
          ))}

          <div className="relative z-10 flex items-center justify-between mb-3">
            <span
              className="text-xs font-extrabold tracking-wide"
              style={{ color: effectivePalette.text }}
            >
              SCORE 1,450 • ×4 COMBO
            </span>
            <span
              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-slate-950"
              style={{ backgroundColor: effectivePalette.accent }}
            >
              {effectiveBackdrop.horizon && effectiveBackdrop.horizon.kind !== 'none'
                ? effectiveBackdrop.horizon.kind.replace('_', ' ').toUpperCase()
                : 'FEVER READY'}
            </span>
          </div>

          <div className="relative z-10 h-14 flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <div
                className="w-8 h-8 rounded-xl shadow-lg"
                style={{
                  backgroundColor: effectivePalette.primary,
                  boxShadow: `0 0 18px ${effectivePalette.primary}99`,
                }}
              />
              <div
                className="h-2.5 w-24 rounded-full"
                style={{
                  backgroundColor: effectivePalette.primary,
                  opacity: 0.75,
                }}
              />
            </div>

            <div className="flex items-center gap-3">
              <div
                className="w-5 h-5 rotate-45 rounded-sm"
                style={{
                  backgroundColor: effectivePalette.accent,
                  boxShadow: `0 0 12px ${effectivePalette.accent}99`,
                }}
              />
              <div
                className="w-6 h-6 rounded-full border-2 border-white/30"
                style={{
                  backgroundColor: effectivePalette.danger,
                  boxShadow: `0 0 12px ${effectivePalette.danger}99`,
                }}
              />
            </div>
          </div>

          <div
            className="relative z-10 h-4 rounded-xl border border-white/10 flex items-center justify-center"
            style={{ backgroundColor: effectivePalette.surface }}
          >
            <div
              className="w-12 h-1.5 rounded-full"
              style={{ backgroundColor: effectivePalette.accent }}
            />
          </div>
        </div>
      </div>

      {/* Adaptive Active World Layers (Only renders controls for layers currently in the world) */}
      {onChangeBackdrop && (
        <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white">
                Active World Layers ({effectiveBackdrop.washes.length} Atmosphere ·{' '}
                {effectiveBackdrop.particles.length} Particles)
              </div>
              <p className="text-[11px] text-slate-400">
                Controls adapt automatically to the layers in your current world — add or remove any effect.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {effectiveBackdrop.washes.length < 3 && (
                <button
                  type="button"
                  onClick={addWashLayer}
                  className="px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/30 text-[11px] font-bold text-indigo-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Atmosphere
                </button>
              )}
              {effectiveBackdrop.particles.length < 3 && (
                <button
                  type="button"
                  onClick={addParticleLayer}
                  className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/30 text-[11px] font-bold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  Particles
                </button>
              )}
            </div>
          </div>

          {/* Active Wash Layers */}
          {effectiveBackdrop.washes.map((wash, wIdx) => (
            <div
              key={`${wash.id}-${wIdx}`}
              className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-indigo-400/15 text-indigo-300">
                  Atmosphere #{wIdx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateBackdrop({
                      washes: effectiveBackdrop.washes.filter((_, j) => j !== wIdx),
                    })
                  }
                  className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                  aria-label="Remove atmosphere layer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <select
                  value={wash.kind}
                  onChange={(e) =>
                    updateBackdrop({
                      washes: effectiveBackdrop.washes.map((w, j) =>
                        j === wIdx ? { ...w, kind: e.target.value as StudioBackdropWashKind } : w
                      ),
                    })
                  }
                  className="px-2 py-1.5 rounded-lg bg-slate-900 text-white text-xs border border-white/10"
                >
                  {STUDIO_BACKDROP_WASH_KINDS.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.label}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-slate-900 border border-white/10">
                  <span className="text-[10px] text-slate-400">Colors:</span>
                  <input
                    type="color"
                    value={toColorInputHex(wash.color)}
                    onChange={(e) =>
                      updateBackdrop({
                        washes: effectiveBackdrop.washes.map((w, j) =>
                          j === wIdx ? { ...w, color: e.target.value.toUpperCase() } : w
                        ),
                      })
                    }
                    className="w-6 h-6 rounded bg-transparent border border-white/20 cursor-pointer"
                  />
                  <input
                    type="color"
                    value={toColorInputHex(wash.secondaryColor)}
                    onChange={(e) =>
                      updateBackdrop({
                        washes: effectiveBackdrop.washes.map((w, j) =>
                          j === wIdx ? { ...w, secondaryColor: e.target.value.toUpperCase() } : w
                        ),
                      })
                    }
                    className="w-6 h-6 rounded bg-transparent border border-white/20 cursor-pointer"
                  />
                </div>
                <label className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span>Intensity</span>
                    <span className="font-mono text-indigo-300">{Math.round(wash.intensity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={wash.intensity}
                    onChange={(e) =>
                      updateBackdrop({
                        washes: effectiveBackdrop.washes.map((w, j) =>
                          j === wIdx ? { ...w, intensity: Number(e.target.value) } : w
                        ),
                      })
                    }
                    className="w-full accent-indigo-400"
                  />
                </label>
              </div>
            </div>
          ))}

          {/* Active Particle Layers */}
          {effectiveBackdrop.particles.map((layer, pIdx) => (
            <div
              key={`${layer.id}-${pIdx}`}
              className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-300">
                  Particles #{pIdx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateBackdrop({
                      particles: effectiveBackdrop.particles.filter((_, j) => j !== pIdx),
                    })
                  }
                  className="p-1 rounded bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                  aria-label="Remove particle layer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <select
                  value={layer.shape}
                  onChange={(e) =>
                    updateBackdrop({
                      particles: effectiveBackdrop.particles.map((p, j) =>
                        j === pIdx
                          ? { ...p, shape: e.target.value as StudioBackdropParticleShape }
                          : p
                      ),
                    })
                  }
                  className="px-2 py-1.5 rounded-lg bg-slate-900 text-white text-xs border border-white/10"
                >
                  {STUDIO_BACKDROP_PARTICLE_SHAPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  value={layer.motion}
                  onChange={(e) =>
                    updateBackdrop({
                      particles: effectiveBackdrop.particles.map((p, j) =>
                        j === pIdx
                          ? { ...p, motion: e.target.value as StudioBackdropParticleMotion }
                          : p
                      ),
                    })
                  }
                  className="px-2 py-1.5 rounded-lg bg-slate-900 text-white text-xs border border-white/10"
                >
                  {STUDIO_BACKDROP_PARTICLE_MOTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <label className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10">
                  <div className="flex justify-between text-[10px] text-slate-300">
                    <span>Count</span>
                    <span className="font-mono text-cyan-300">{layer.density}</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={140}
                    step={4}
                    value={layer.density}
                    onChange={(e) =>
                      updateBackdrop({
                        particles: effectiveBackdrop.particles.map((p, j) =>
                          j === pIdx ? { ...p, density: Number(e.target.value) } : p
                        ),
                      })
                    }
                    className="w-full accent-cyan-400"
                  />
                </label>
                <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-slate-900 border border-white/10">
                  <input
                    type="color"
                    value={toColorInputHex(layer.color)}
                    onChange={(e) =>
                      updateBackdrop({
                        particles: effectiveBackdrop.particles.map((p, j) =>
                          j === pIdx ? { ...p, color: e.target.value.toUpperCase() } : p
                        ),
                      })
                    }
                    className="w-6 h-6 rounded bg-transparent border border-white/20 cursor-pointer shrink-0"
                  />
                  <label className="flex-1 min-w-0">
                    <div className="flex justify-between text-[10px] text-slate-300">
                      <span>Spd</span>
                      <span className="font-mono">{layer.speed.toFixed(1)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={3.5}
                      step={0.1}
                      value={layer.speed}
                      onChange={(e) =>
                        updateBackdrop({
                          particles: effectiveBackdrop.particles.map((p, j) =>
                            j === pIdx ? { ...p, speed: Number(e.target.value) } : p
                          ),
                        })
                      }
                      className="w-full accent-cyan-400"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}

          {/* Horizon Silhouette Selector */}
          <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10 flex flex-wrap items-center gap-2.5">
            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-400/15 text-emerald-300">
              Horizon
            </span>
            <select
              value={effectiveBackdrop.horizon?.kind ?? 'none'}
              onChange={(e) => {
                const kind = e.target.value as StudioBackdropHorizonKind;
                if (kind === 'none') {
                  const { horizon: _drop, ...rest } = effectiveBackdrop;
                  onChangeBackdrop({ ...rest });
                } else {
                  updateBackdrop({
                    horizon: {
                      kind,
                      color: effectiveBackdrop.horizon?.color ?? effectivePalette.surface,
                      opacity: effectiveBackdrop.horizon?.opacity ?? 0.45,
                      parallax: effectiveBackdrop.horizon?.parallax ?? 0.2,
                    },
                  });
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs border border-white/10"
            >
              {STUDIO_BACKDROP_HORIZON_KINDS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>
            {effectiveBackdrop.horizon && effectiveBackdrop.horizon.kind !== 'none' && (
              <>
                <input
                  type="color"
                  value={toColorInputHex(effectiveBackdrop.horizon.color)}
                  onChange={(e) =>
                    updateBackdrop({
                      horizon: {
                        ...effectiveBackdrop.horizon!,
                        color: e.target.value.toUpperCase(),
                      },
                    })
                  }
                  className="w-7 h-7 rounded bg-transparent border border-white/20 cursor-pointer"
                />
                <label className="flex items-center gap-2 text-[11px] text-slate-300 flex-1 min-w-[120px]">
                  <span>Opacity</span>
                  <input
                    type="range"
                    min={0.1}
                    max={0.85}
                    step={0.05}
                    value={effectiveBackdrop.horizon.opacity}
                    onChange={(e) =>
                      updateBackdrop({
                        horizon: {
                          ...effectiveBackdrop.horizon!,
                          opacity: Number(e.target.value),
                        },
                      })
                    }
                    className="flex-1 accent-emerald-400"
                  />
                </label>
              </>
            )}
          </div>
        </div>
      )}

      {/* Curated Theme Swatches + 7 Color Controls */}
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Color Palette Swatches &amp; Custom Hex
        </div>
        <div className="flex flex-wrap gap-1.5 pb-1">
          {STUDIO_PALETTE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...preset.palette })}
              className="px-2 py-1 rounded-lg bg-slate-950/80 hover:bg-slate-800 border border-white/10 text-[10px] font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="inline-flex items-center -space-x-1">
                <span
                  className="w-2 h-2 rounded-full border border-slate-950"
                  style={{ backgroundColor: preset.palette.bgTop }}
                />
                <span
                  className="w-2 h-2 rounded-full border border-slate-950"
                  style={{ backgroundColor: preset.palette.primary }}
                />
              </span>
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {STUDIO_PALETTE_FIELDS.map((field) => {
            const currentVal = effectivePalette[field.key];
            const isOverridden = Boolean(customPalette?.[field.key]);
            const displayHex = hexDrafts[field.key] ?? currentVal;
            return (
              <div
                key={field.key}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-950/75 border border-white/10"
              >
                <input
                  type="color"
                  aria-label={`${field.label} color`}
                  value={toColorInputHex(currentVal)}
                  onChange={(e) => setColorKey(field.key, e.target.value)}
                  className="w-9 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer shrink-0 p-0.5"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white truncate">{field.label}</span>
                    {isOverridden && (
                      <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-cyan-400/15 text-cyan-300">
                        Custom
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mb-1">{field.role}</div>
                  <input
                    type="text"
                    maxLength={7}
                    aria-label={`${field.label} hex`}
                    value={displayHex}
                    onChange={(e) => handleHexTextChange(field.key, e.target.value)}
                    onBlur={() => handleHexBlur(field.key)}
                    className="w-full px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-[11px] font-mono text-cyan-200 uppercase"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

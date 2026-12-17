import { useMemo, useState } from 'react';
import {
  listStudioFxPresets,
  listStudioUiThemes,
  STUDIO_FX_REGISTRY,
  STUDIO_UI_REGISTRY,
  type StudioFxPreset,
  type StudioUiThemeSpec,
} from '@crickiq/game-engine';
import {
  getPlatformVisualSettings,
  setPlatformVisualSettings,
  type PlatformVisualStyle,
} from '../../services/platform-visual-settings';
import { EditabilityPill } from './StudioSharedVisuals';

export function StudioEffectsLibraryPanel() {
  const [fxSystem, setFxSystem] = useState<'all' | 'ambient' | 'gameplay'>('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedFx, setSelectedFx] = useState<StudioFxPreset | null>(
    () => STUDIO_FX_REGISTRY[0] ?? null
  );

  const items = useMemo(
    () => listStudioFxPresets({ fxSystem, category, query }),
    [fxSystem, category, query]
  );

  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
          Motion &amp; Feedback Systems
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
          Effects &amp; Animation
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
          Continuous ambient particles and event-triggered gameplay FX (Flame Comet, Ripple, Speed Streak, Shatter) managed as distinct reusable contracts.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">
        {(
          [
            ['all', `All effects (${STUDIO_FX_REGISTRY.length})`],
            ['ambient', 'Ambient particles'],
            ['gameplay', 'Gameplay FX & shader passes'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFxSystem(id)}
            className={`px-3.5 py-2 text-xs font-bold border-b-2 whitespace-nowrap cursor-pointer ${
              fxSystem === id
                ? 'border-cyan-400 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search effects..."
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 min-w-[200px]"
        />
        <select
          aria-label="Filter effect category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
        >
          <option value="all">All categories</option>
          <option value="trail">Trails</option>
          <option value="impact">Impact &amp; Ripples</option>
          <option value="destruction">Destruction</option>
          <option value="shader_fx">3D Shader Textures</option>
          <option value="weather">Weather</option>
          <option value="ambience">Ambience</option>
        </select>
        <span className="ml-auto text-xs font-bold text-slate-400">
          {items.length} presets
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((fx) => {
          const active = selectedFx?.id === fx.id;
          return (
            <button
              key={fx.id}
              type="button"
              onClick={() => setSelectedFx(fx)}
              className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                active ? 'border-cyan-400 ring-1 ring-cyan-400/30' : 'border-white/10 hover:border-white/25'
              }`}
            >
              <div
                className="h-24 flex items-center justify-center border-b border-white/10 relative"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${fx.primaryColor}40, #0A101E 74%)`,
                }}
              >
                <div
                  className="w-10 h-10 rounded-full blur-[1px] opacity-90"
                  style={{
                    background: `radial-gradient(circle, ${fx.secondaryColor ?? '#FFFFFF'}, ${fx.primaryColor})`,
                    boxShadow: `0 0 24px ${fx.primaryColor}`,
                  }}
                />
                <span className="absolute right-2.5 top-2 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10 text-[9px] font-bold uppercase text-slate-300">
                  {fx.fxSystem}
                </span>
              </div>
              <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-extrabold text-white truncate">{fx.name}</div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">
                    {fx.sourceGameName} · {fx.category.replace('_', ' ')}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <EditabilityPill editability={fx.editability} />
                  <span className="text-[10px] text-slate-400">
                    {fx.renderTargets.join('/')}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedFx && (
        <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-white">{selectedFx.name}</div>
              <p className="text-xs text-slate-400">{selectedFx.description}</p>
            </div>
            <EditabilityPill editability={selectedFx.editability} />
          </div>
          <div className="text-[11px] font-mono text-cyan-300">
            Contract Hook: {selectedFx.triggerHint}
          </div>
        </div>
      )}

      {/* Architectural Separation Banner */}
      <div className="rounded-2xl bg-[#101728] border border-white/10 p-4 space-y-2">
        <div className="text-xs font-extrabold text-white">Effect System Contract</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10">
            <span className="inline-block px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-200 text-[10px] font-bold mb-1">
              Ambient system
            </span>
            <p className="text-slate-400 text-[11px]">
              Continuous emitter · world-space parallax · density, drift speed, opacity, depth band.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#0B1222] border border-white/10">
            <span className="inline-block px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold mb-1">
              Gameplay system
            </span>
            <p className="text-slate-400 text-[11px]">
              Event-triggered · launch / impact / combo / shatter hooks · object pooling &amp; timing.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudioUiLibraryPanel() {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  const items = useMemo(() => listStudioUiThemes({ category, query }), [category, query]);

  const applyUiPreset = (item: StudioUiThemeSpec) => {
    if (item.category !== 'lighting_preset' && item.id !== 'ui-style-classic-club') {
      setAppliedMsg(`Inspecting "${item.name}" token contract (${item.sourceGameName}).`);
      return;
    }
    const current = getPlatformVisualSettings();
    const nextStyle =
      typeof item.tokens.visualStyle === 'string'
        ? (item.tokens.visualStyle as PlatformVisualStyle)
        : current.visualStyle;
    setPlatformVisualSettings({
      visualStyle: nextStyle,
      studio: {
        neonGlow:
          typeof item.tokens.neonGlow === 'number'
            ? item.tokens.neonGlow
            : current.studio.neonGlow,
        glowBlur:
          typeof item.tokens.glowBlur === 'number'
            ? item.tokens.glowBlur
            : current.studio.glowBlur,
        lighting:
          typeof item.tokens.lighting === 'number'
            ? item.tokens.lighting
            : current.studio.lighting,
        neonRim:
          typeof item.tokens.neonRim === 'number'
            ? item.tokens.neonRim
            : current.studio.neonRim,
      },
    });
    setAppliedMsg(`Applied "${item.name}" to live Platform Visual Settings.`);
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
          Interface Building Blocks &amp; Lighting Treatments
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
          UI Library
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
          Canonical `--gp-*` dark/daylight themes, Platform Visual Settings lighting presets, and Focus HUD overlays shared across Play &amp; Studio.
        </p>
      </div>

      {appliedMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200">
          {appliedMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search UI themes & presets..."
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 min-w-[200px]"
        />
        <select
          aria-label="Filter UI component category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
        >
          <option value="all">All categories ({STUDIO_UI_REGISTRY.length})</option>
          <option value="theme">Themes</option>
          <option value="lighting_preset">Lighting Presets</option>
          <option value="hud">HUDs</option>
          <option value="overlay">Overlays</option>
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {items.map((item) => (
          <div
            key={item.id}
            className="rounded-2xl bg-[#101728] border border-white/10 overflow-hidden flex flex-col justify-between"
          >
            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5">
                {item.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="h-5 flex-1 rounded-md border border-white/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
              <div>
                <div className="text-xs font-extrabold text-white">{item.name}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{item.sourceGameName}</div>
                <p className="text-[11px] text-slate-400 mt-1.5 line-clamp-2">
                  {item.description}
                </p>
              </div>
            </div>
            <div className="px-3.5 pb-3 pt-2 border-t border-white/5 flex items-center justify-between gap-2">
              <EditabilityPill editability={item.editability} />
              <button
                type="button"
                onClick={() => applyUiPreset(item)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-cyan-400 hover:text-slate-950 text-[11px] font-bold text-slate-100 cursor-pointer transition-colors"
              >
                {item.category === 'lighting_preset' || item.id === 'ui-style-classic-club'
                  ? 'Apply live'
                  : 'Inspect'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

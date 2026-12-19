import { useEffect, useMemo, useRef, useState } from 'react';
import {
  listStudioFxPresets,
  listStudioUiThemes,
  STUDIO_FX_REGISTRY,
  STUDIO_UI_REGISTRY,
  type StudioFxPreset,
  type StudioUiThemeSpec,
} from '@crickiq/game-engine';
import { CloudUpload, Copy, Download, Pause, Play, RotateCcw, Sparkles, Zap } from 'lucide-react';
import {
  getPlatformVisualSettings,
  setPlatformVisualSettings,
  type PlatformVisualStyle,
} from '../../services/platform-visual-settings';
import { getApiBaseUrl } from '../../services/storage';
import { EditabilityPill } from './StudioSharedVisuals';
import { StudioHudPreviewWorkbench } from './StudioHudPreviewWorkbench';

const CUSTOM_FX_KEY = 'gamepad_studio_custom_fx_v1';
const CUSTOM_UI_KEY = 'gamepad_studio_custom_ui_v1';

interface FxLiveConfig {
  primaryColor: string;
  secondaryColor: string;
  intensity: number; // 0.3..2.0
  speed: number; // 0.4..2.4
  scale: number; // 0.5..2.0
}

interface StoredCustomFx {
  preset: StudioFxPreset;
  config: FxLiveConfig;
}

interface LiveBurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  vRot: number;
  color: string;
  kind: 'shard' | 'orb' | 'drop' | 'ring';
}

function readStored<T>(key: string): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStored<T>(key: string, list: T[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(list.slice(0, 24)));
  } catch {
    // ignore
  }
}

function defaultFxConfig(fx: StudioFxPreset): FxLiveConfig {
  return {
    primaryColor: fx.primaryColor,
    secondaryColor: fx.secondaryColor ?? '#FFFFFF',
    intensity: 1,
    speed: 1,
    scale: 1,
  };
}

export function StudioEffectsLibraryPanel() {
  const [fxSystem, setFxSystem] = useState<'all' | 'ambient' | 'gameplay'>('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [customFx, setCustomFx] = useState<StoredCustomFx[]>(() => readStored<StoredCustomFx>(CUSTOM_FX_KEY));

  const allFx = useMemo<StudioFxPreset[]>(
    () => [...customFx.map((c) => c.preset), ...STUDIO_FX_REGISTRY],
    [customFx]
  );

  const [selectedId, setSelectedId] = useState<string>(() => allFx[0]?.id ?? 'fx-orbit-flame-comet');
  const selectedFx = useMemo(
    () => allFx.find((f) => f.id === selectedId) ?? allFx[0]!,
    [allFx, selectedId]
  );

  const [config, setConfig] = useState<FxLiveConfig>(() => defaultFxConfig(selectedFx));
  const [playing, setPlaying] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstParticlesRef = useRef<LiveBurstParticle[]>([]);
  const burstSeedRef = useRef(0);

  useEffect(() => {
    const found = customFx.find((c) => c.preset.id === selectedFx.id);
    setConfig(found ? { ...found.config } : defaultFxConfig(selectedFx));
    burstParticlesRef.current = [];
    setStatusMsg(null);
  }, [selectedFx.id]);

  const spawnBurstAt = (bx: number, by: number, fx: StudioFxPreset, cfg: FxLiveConfig) => {
    const count = Math.max(8, Math.round(18 * cfg.intensity));
    if (fx.id.includes('ripple') || fx.id.includes('merge-pop') || fx.id.includes('light-pool')) {
      burstParticlesRef.current.push({
        x: bx,
        y: by,
        vx: 0,
        vy: 0,
        life: 0.95,
        maxLife: 0.95,
        size: 10 * cfg.scale,
        rot: 0,
        vRot: 0,
        color: cfg.primaryColor,
        kind: 'ring',
      });
    }
    const isShard = fx.category === 'destruction';
    const isDrop = fx.id.includes('splash');
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (55 + Math.random() * 145) * cfg.speed;
      burstParticlesRef.current.push({
        x: bx,
        y: by,
        vx: Math.cos(ang) * spd,
        vy: isDrop ? Math.sin(ang) * spd - 95 : Math.sin(ang) * spd,
        life: 0.65 + Math.random() * 0.55,
        maxLife: 1.2,
        size: (3 + Math.random() * 5) * cfg.scale,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 8,
        color: i % 2 === 0 ? cfg.primaryColor : cfg.secondaryColor,
        kind: isShard ? 'shard' : isDrop ? 'drop' : 'orb',
      });
    }
  };

  // Real 60fps Live FX Playground Canvas Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let nextAutoTrigger = 0.1;

    spawnBurstAt(canvas.width * 0.5, canvas.height * 0.5, selectedFx, config);

    const frame = (now: number) => {
      const dt = playing ? Math.min(0.05, (now - lastTs) / 1000) : 0;
      lastTs = now;
      elapsed += dt;

      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;

      // Backdrop
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, w * 0.72);
      bg.addColorStop(0, `${config.primaryColor}22`);
      bg.addColorStop(0.6, '#0D1528');
      bg.addColorStop(1, '#060913');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (selectedFx.fxSystem === 'ambient') {
        const count = Math.round(36 * config.intensity);
        for (let i = 0; i < count; i++) {
          const seed = i * 97.3;
          let px = ((seed * 13) % w);
          let py = ((seed * 29) % h);
          const sp = config.speed * 48;
          if (selectedFx.id.includes('rain')) {
            px = (px + elapsed * sp * 0.45) % w;
            py = (py + elapsed * sp * 2.6) % h;
            ctx.strokeStyle = config.primaryColor;
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 1.6 * config.scale;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + 3, py + 12 * config.scale);
            ctx.stroke();
          } else if (selectedFx.id.includes('bubbles') || selectedFx.id.includes('embers')) {
            px = (px + Math.sin(elapsed * 1.8 + i) * 14 + w) % w;
            py = ((py - elapsed * sp * 1.1) % h + h) % h;
            ctx.fillStyle = i % 3 === 0 ? config.secondaryColor : config.primaryColor;
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            ctx.arc(px, py, (2.4 + (i % 3)) * config.scale, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Twinkling stars
            const tw = 0.3 + 0.7 * Math.abs(Math.sin(elapsed * config.speed * 2 + i));
            ctx.fillStyle = i % 4 === 0 ? config.secondaryColor : config.primaryColor;
            ctx.globalAlpha = tw;
            ctx.beginPath();
            ctx.arc(px, py, (1.4 + (i % 2)) * config.scale, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.globalAlpha = 1;
      } else if (selectedFx.category === 'trail') {
        // Orbiting multi-layer plasma comet / speed streak trail
        const orbitRx = 92 * config.scale;
        const orbitRy = 52 * config.scale;
        const tailSteps = 22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = tailSteps; i >= 0; i--) {
          const t = elapsed * config.speed * 2.2 - i * 0.045;
          const tx = cx + Math.cos(t) * orbitRx;
          const ty = cy + Math.sin(t) * orbitRy;
          const ratio = 1 - i / tailSteps;
          const r = (3 + ratio * 10) * config.scale;
          ctx.globalAlpha = ratio * 0.75 * Math.min(1, config.intensity);
          ctx.fillStyle = i % 3 === 0 ? config.secondaryColor : config.primaryColor;
          ctx.beginPath();
          ctx.arc(tx, ty, r, 0, Math.PI * 2);
          ctx.fill();
        }
        const hx = cx + Math.cos(elapsed * config.speed * 2.2) * orbitRx;
        const hy = cy + Math.sin(elapsed * config.speed * 2.2) * orbitRy;
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5 * config.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Triggered bursts / ripples / shatter / sparkle
        if (playing && elapsed >= nextAutoTrigger) {
          nextAutoTrigger = elapsed + Math.max(0.45, 1.35 / config.speed);
          burstSeedRef.current += 1;
          const bx = cx + Math.cos(burstSeedRef.current * 2.1) * 48;
          const by = cy + Math.sin(burstSeedRef.current * 1.7) * 28;
          spawnBurstAt(bx, by, selectedFx, config);
        }

        const list = burstParticlesRef.current;
        for (let i = list.length - 1; i >= 0; i--) {
          const p = list[i]!;
          p.life -= dt;
          if (p.life <= 0) {
            list.splice(i, 1);
            continue;
          }
          const alpha = Math.max(0, p.life / p.maxLife);
          if (p.kind === 'ring') {
            const rad = (1 - alpha) * 78 * config.scale + 8;
            ctx.save();
            ctx.globalAlpha = alpha * 0.85;
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 3 * config.scale;
            ctx.beginPath();
            ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.kind === 'drop' || p.kind === 'shard') {
              p.vy += 220 * dt;
            }
            p.vx *= 0.985;
            p.rot += p.vRot * dt;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = alpha;
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            if (p.kind === 'shard') {
              ctx.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size);
            } else {
              ctx.beginPath();
              ctx.arc(0, 0, p.size, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [selectedFx, config, playing]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = listStudioFxPresets({ fxSystem, category, query });
    const extras = customFx
      .map((c) => c.preset)
      .filter((fx) => {
        if (fxSystem !== 'all' && fx.fxSystem !== fxSystem) return false;
        if (category !== 'all' && fx.category !== category) return false;
        if (q && !`${fx.name} ${fx.description}`.toLowerCase().includes(q)) return false;
        return true;
      });
    return [...extras, ...base];
  }, [customFx, fxSystem, category, query]);

  const handleDuplicateFx = () => {
    const suffix = Math.random().toString(36).slice(2, 6);
    const cloned: StudioFxPreset = {
      ...selectedFx,
      id: `custom-${selectedFx.id}-${suffix}`,
      slug: `custom-${selectedFx.slug}-${suffix}`,
      version: 1,
      name: `${selectedFx.name.replace(/ \(Custom.*\)$/i, '')} (Custom)`,
      sourceGameName: `${selectedFx.sourceGameName} · Remix`,
      editability: 'adapted_editable',
      primaryColor: config.primaryColor,
      secondaryColor: config.secondaryColor,
    };
    const next = [{ preset: cloned, config: { ...config } }, ...customFx];
    setCustomFx(next);
    writeStored(CUSTOM_FX_KEY, next);
    setSelectedId(cloned.id);
    setStatusMsg(`Saved custom FX "${cloned.name}" to workspace.`);
  };

  const handlePublishFxVersion = async () => {
    const updatedPreset: StudioFxPreset = {
      ...selectedFx,
      primaryColor: config.primaryColor,
      secondaryColor: config.secondaryColor,
    };
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/studio/registries/fx`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: selectedFx.id,
          name: selectedFx.name,
          sourceGameId: selectedFx.sourceGameId,
          author: 'Creator',
          payload: updatedPreset,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { saved?: boolean; version?: number };
      if (res.ok && data.saved && data.version) {
        setStatusMsg(`Published fx:${selectedFx.id}@v${data.version} to immutable Cloud Registry.`);
        return;
      }
    } catch {
      // fallback below
    }
    handleDuplicateFx();
  };

  const handleExportFx = () => {
    const blob = new Blob([JSON.stringify({ preset: selectedFx, parameters: config }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedFx.slug}.fx.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Exported ${selectedFx.slug}.fx.json`);
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
          Motion &amp; Feedback Systems Playground
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
          Effects &amp; Animation
        </h2>
        <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
          Watch every emitter and burst live at 60fps, click the canvas to trigger bursts, tune speed &amp; colors, and duplicate custom FX presets.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto">
        {(
          [
            ['all', `All effects (${allFx.length})`],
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Cols: Grid */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search effects..."
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 flex-1 min-w-[180px]"
            />
            <select
              aria-label="Filter effect category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
            >
              <option value="all">All categories ({items.length})</option>
              <option value="trail">Trails</option>
              <option value="impact">Impact &amp; Ripples</option>
              <option value="destruction">Destruction</option>
              <option value="shader_fx">3D Shader Textures</option>
              <option value="weather">Weather</option>
              <option value="ambience">Ambience</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {items.map((fx) => {
              const active = selectedFx.id === fx.id;
              return (
                <button
                  key={fx.id}
                  type="button"
                  onClick={() => setSelectedId(fx.id)}
                  className={`rounded-2xl bg-[#101728] border overflow-hidden text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col ${
                    active
                      ? 'border-cyan-400 ring-1 ring-cyan-400/35'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div
                    className="h-20 flex items-center justify-center border-b border-white/10 relative"
                    style={{
                      background: `radial-gradient(circle at 50% 45%, ${fx.primaryColor}40, #0A101E 74%)`,
                    }}
                  >
                    <div
                      className="w-8 h-8 rounded-full opacity-90"
                      style={{
                        background: `radial-gradient(circle, ${fx.secondaryColor ?? '#FFFFFF'}, ${fx.primaryColor})`,
                        boxShadow: `0 0 20px ${fx.primaryColor}`,
                      }}
                    />
                    <span className="absolute right-2 top-2 px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10 text-[9px] font-bold uppercase text-slate-300">
                      {fx.fxSystem}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-extrabold text-white truncate">{fx.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {fx.sourceGameName} · {fx.category.replace('_', ' ')}
                      </div>
                    </div>
                    <EditabilityPill editability={fx.editability} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Live 60fps FX Playground */}
        <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-cyan-400/25 p-4 space-y-3.5 lg:sticky lg:top-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                Live FX Playground
              </div>
              <h3 className="text-base font-extrabold text-white">{selectedFx.name}</h3>
              <div className="text-[11px] text-slate-400">
                {selectedFx.sourceGameName} · Click canvas to spawn
              </div>
            </div>
            <EditabilityPill editability={selectedFx.editability} />
          </div>

          <div className="relative h-56 rounded-2xl overflow-hidden border border-white/10 bg-[#060913]">
            <canvas
              ref={canvasRef}
              width={360}
              height={224}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const bx = ((e.clientX - rect.left) / rect.width) * e.currentTarget.width;
                const by = ((e.clientY - rect.top) / rect.height) * e.currentTarget.height;
                spawnBurstAt(bx, by, selectedFx, config);
              }}
              className="w-full h-full block cursor-crosshair"
            />
            <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => spawnBurstAt(180, 112, selectedFx, config)}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <Zap className="w-3 h-3" />
                Trigger FX
              </button>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-[11px] font-bold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {playing ? 'Pause' : 'Play'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
              <span className="font-semibold text-slate-300">Primary</span>
              <input
                type="color"
                value={config.primaryColor.slice(0, 7)}
                onChange={(e) => setConfig((c) => ({ ...c, primaryColor: e.target.value }))}
                className="w-7 h-6 rounded bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
              <span className="font-semibold text-slate-300">Secondary</span>
              <input
                type="color"
                value={config.secondaryColor.slice(0, 7)}
                onChange={(e) => setConfig((c) => ({ ...c, secondaryColor: e.target.value }))}
                className="w-7 h-6 rounded bg-transparent cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Intensity / Particle Count</span>
                <span className="font-mono text-cyan-300">{Math.round(config.intensity * 100)}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={200}
                value={Math.round(config.intensity * 100)}
                onChange={(e) => setConfig((c) => ({ ...c, intensity: Number(e.target.value) / 100 }))}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Playback Speed</span>
                <span className="font-mono text-cyan-300">{config.speed.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={40}
                max={240}
                value={Math.round(config.speed * 100)}
                onChange={(e) => setConfig((c) => ({ ...c, speed: Number(e.target.value) / 100 }))}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Effect Scale</span>
                <span className="font-mono text-cyan-300">{config.scale.toFixed(1)}×</span>
              </div>
              <input
                type="range"
                min={50}
                max={200}
                value={Math.round(config.scale * 100)}
                onChange={(e) => setConfig((c) => ({ ...c, scale: Number(e.target.value) / 100 }))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>

          {statusMsg && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
              {statusMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDuplicateFx}
              className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate FX</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePublishFxVersion()}
              className="px-3 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-extrabold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Publish Cloud Version</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setConfig(defaultFxConfig(selectedFx));
                setStatusMsg('Reset FX parameters.');
              }}
              className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleExportFx}
              className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
          </div>

          <div className="text-[11px] font-mono text-cyan-300 pt-1 border-t border-white/10">
            Contract: {selectedFx.triggerHint}
          </div>
        </div>
      </div>
    </div>
  );
}

interface UiThemeConfig {
  bgHex: string;
  surfaceHex: string;
  primaryHex: string;
  secondaryHex: string;
  glassOpacity: number;
  blurPx: number;
  neonGlow: number;
  glowBlur: number;
  lighting: number;
  visualStyle: PlatformVisualStyle;
}

interface StoredCustomUi {
  spec: StudioUiThemeSpec;
  config: UiThemeConfig;
}

function defaultUiConfig(spec: StudioUiThemeSpec): UiThemeConfig {
  const t = spec.tokens;
  return {
    bgHex: typeof t.bgVoid === 'string' ? t.bgVoid : spec.swatches[0] ?? '#07090F',
    surfaceHex: typeof t.surface === 'string' ? t.surface : spec.swatches[1] ?? '#11182B',
    primaryHex:
      typeof t.primary === 'string'
        ? t.primary
        : typeof t.accentHex === 'string'
          ? t.accentHex
          : spec.swatches[spec.swatches.length - 1] ?? '#2BE4FF',
    secondaryHex: typeof t.secondary === 'string' ? t.secondary : '#9B83FF',
    glassOpacity: typeof t.glassOpacity === 'number' ? t.glassOpacity : 0.78,
    blurPx: typeof t.blurPx === 'number' ? t.blurPx : 14,
    neonGlow: typeof t.neonGlow === 'number' ? t.neonGlow : 0.3,
    glowBlur: typeof t.glowBlur === 'number' ? t.glowBlur : 0.4,
    lighting: typeof t.lighting === 'number' ? t.lighting : 0.9,
    visualStyle:
      t.visualStyle === 'classic_club' ? 'classic_club' : 'gamepad_neon',
  };
}

export function StudioUiLibraryPanel({
  initialView = 'themes',
}: {
  initialView?: 'themes' | 'hud';
} = {}) {
  const [subView, setSubView] = useState<'themes' | 'hud'>(initialView);
  const [category, setCategory] = useState('all');

  useEffect(() => {
    setSubView(initialView);
  }, [initialView]);

  const switchSubView = (next: 'themes' | 'hud') => {
    setSubView(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('tab', 'ui');
      if (next === 'hud') {
        url.searchParams.set('view', 'hud');
      } else {
        url.searchParams.delete('view');
      }
      window.history.replaceState({}, '', url.toString());
    }
  };
  const [query, setQuery] = useState('');
  const [customUi, setCustomUi] = useState<StoredCustomUi[]>(() => readStored<StoredCustomUi>(CUSTOM_UI_KEY));

  const allItems = useMemo<StudioUiThemeSpec[]>(
    () => [...customUi.map((c) => c.spec), ...STUDIO_UI_REGISTRY],
    [customUi]
  );

  const [selectedId, setSelectedId] = useState<string>(() => allItems[0]?.id ?? 'ui-theme-cosmic-sapphire');
  const selectedUi = useMemo(
    () => allItems.find((i) => i.id === selectedId) ?? allItems[0]!,
    [allItems, selectedId]
  );

  const [config, setConfig] = useState<UiThemeConfig>(() => defaultUiConfig(selectedUi));
  const [showOverlayPreview, setShowOverlayPreview] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    const custom = customUi.find((c) => c.spec.id === selectedUi.id);
    setConfig(custom ? { ...custom.config } : defaultUiConfig(selectedUi));
    setShowOverlayPreview(selectedUi.category === 'overlay');
    setAppliedMsg(null);
  }, [selectedUi.id]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = listStudioUiThemes({ category, query });
    const extras = customUi
      .map((c) => c.spec)
      .filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (q && !`${item.name} ${item.description}`.toLowerCase().includes(q)) return false;
        return true;
      });
    return [...extras, ...base];
  }, [customUi, category, query]);

  const applyGlobally = () => {
    const current = getPlatformVisualSettings();
    setPlatformVisualSettings({
      visualStyle: config.visualStyle,
      studio: {
        neonGlow: config.neonGlow,
        glowBlur: config.glowBlur,
        lighting: config.lighting,
        neonRim: current.studio.neonRim,
      },
    });
    setAppliedMsg(`Applied "${selectedUi.name}" lighting & visual style globally across GamePad.`);
  };

  const duplicateTheme = () => {
    const suffix = Math.random().toString(36).slice(2, 6);
    const cloned: StudioUiThemeSpec = {
      ...selectedUi,
      id: `custom-${selectedUi.id}-${suffix}`,
      slug: `custom-${selectedUi.slug}-${suffix}`,
      version: 1,
      name: `${selectedUi.name.replace(/ \(Custom.*\)$/i, '')} (Custom)`,
      sourceGameName: `${selectedUi.sourceGameName} · Custom`,
      swatches: [config.bgHex, config.surfaceHex, config.primaryHex, config.secondaryHex],
      tokens: {
        bgVoid: config.bgHex,
        surface: config.surfaceHex,
        primary: config.primaryHex,
        secondary: config.secondaryHex,
        glassOpacity: config.glassOpacity,
        blurPx: config.blurPx,
        neonGlow: config.neonGlow,
        glowBlur: config.glowBlur,
        lighting: config.lighting,
        visualStyle: config.visualStyle,
      },
    };
    const next = [{ spec: cloned, config: { ...config } }, ...customUi];
    setCustomUi(next);
    writeStored(CUSTOM_UI_KEY, next);
    setSelectedId(cloned.id);
    setAppliedMsg(`Saved custom UI theme "${cloned.name}".`);
  };

  const copyCssTokens = () => {
    const css = `:root {\n  --gp-bg-void: ${config.bgHex};\n  --gp-surface: ${config.surfaceHex};\n  --gp-primary: ${config.primaryHex};\n  --gp-secondary: ${config.secondaryHex};\n  --gp-neon-glow: ${config.neonGlow};\n  --gp-glow-blur: ${config.glowBlur};\n  --gp-studio-lighting: ${config.lighting};\n}`;
    void navigator.clipboard?.writeText(css);
    setAppliedMsg('Copied CSS custom properties to clipboard.');
  };

  const isLightBg = config.bgHex.toLowerCase().startsWith('#f');

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-cyan-300">
            Interactive Interface &amp; Lighting Workbench
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
            UI Library
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Preview HUD glass surfaces, pause overlays, and `--gp-*` visual treatments live, or test the canonical Dual-Orientation HUD v2 Workbench.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-white/15 bg-[#0D1528] shrink-0">
          <button
            type="button"
            onClick={() => switchSubView('themes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              subView === 'themes'
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Themes &amp; Tokens
          </button>
          <button
            type="button"
            onClick={() => switchSubView('hud')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              subView === 'hud'
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            HUD v2 Workbench
          </button>
        </div>
      </div>

      {subView === 'hud' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap shrink-0">
              Preview Theme:
            </span>
            {allItems.slice(0, 10).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  item.id === selectedUi.id
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-white/10 bg-[#0D1528] text-slate-300 hover:border-white/25'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white/20 shrink-0"
                  style={{ backgroundColor: item.swatches[2] ?? '#2BE4FF' }}
                />
                <span>{item.name}</span>
              </button>
            ))}
          </div>

          <StudioHudPreviewWorkbench
            themeConfig={{
              name: selectedUi.name,
              bgHex: config.bgHex,
              surfaceHex: config.surfaceHex,
              primaryHex: config.primaryHex,
              secondaryHex: config.secondaryHex,
              neonGlow: config.neonGlow,
            }}
          />
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 Cols: UI Presets */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search UI themes & presets..."
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400 flex-1 min-w-[180px]"
            />
            <select
              aria-label="Filter UI component category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#0D1528] border border-white/15 text-xs font-semibold text-slate-200"
            >
              <option value="all">All categories ({allItems.length})</option>
              <option value="theme">Themes</option>
              <option value="lighting_preset">Lighting Presets</option>
              <option value="hud">HUDs</option>
              <option value="overlay">Overlays</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {items.map((item) => {
              const active = selectedUi.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`rounded-2xl bg-[#101728] border p-3.5 text-left cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-2.5 ${
                    active
                      ? 'border-cyan-400 ring-1 ring-cyan-400/35'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-1.5 w-full">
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
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{item.description}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <EditabilityPill editability={item.editability} />
                    <span className="text-[10px] font-mono text-slate-400">{item.category}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Live Interactive HUD & Modal Stage */}
        <div className="lg:col-span-5 rounded-2xl bg-[#101728] border border-cyan-400/25 p-4 space-y-3.5 lg:sticky lg:top-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-300">
                Live UI &amp; HUD Stage
              </div>
              <h3 className="text-base font-extrabold text-white">{selectedUi.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => setShowOverlayPreview((s) => !s)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                showOverlayPreview
                  ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                  : 'bg-white/10 text-slate-200 border-white/15'
              }`}
            >
              {showOverlayPreview ? 'Hide Pause Modal' : 'Preview Pause Modal'}
            </button>
          </div>

          {/* Live Rendered Mini Arena + HUD */}
          <div
            className="relative h-60 rounded-2xl overflow-hidden border border-white/15 p-3 flex flex-col justify-between transition-all"
            style={{
              background: `radial-gradient(circle at 50% 35%, ${config.primaryHex}33, transparent 60%), linear-gradient(180deg, ${config.bgHex}, ${config.surfaceHex})`,
              filter: `brightness(${config.lighting})`,
            }}
          >
            {/* Glass Top HUD Bar */}
            <div
              className="rounded-xl px-3 py-2 border border-white/15 flex items-center justify-between gap-2"
              style={{
                backgroundColor: isLightBg
                  ? `rgba(255,255,255,${config.glassOpacity})`
                  : `rgba(13,19,34,${config.glassOpacity})`,
                backdropFilter: `blur(${config.blurPx}px)`,
                boxShadow: `0 0 ${Math.round(config.glowBlur * 28)}px rgba(43,228,255,${config.neonGlow})`,
              }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: config.primaryHex,
                    boxShadow: `0 0 10px ${config.primaryHex}`,
                  }}
                />
                <span className={`text-xs font-extrabold ${isLightBg ? 'text-slate-900' : 'text-white'}`}>
                  GamePad Arena
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold">
                <span
                  className="px-2 py-0.5 rounded-md border border-white/15"
                  style={{ color: config.primaryHex }}
                >
                  SCORE 1,420
                </span>
                <span
                  className="px-2 py-0.5 rounded-md border border-white/15"
                  style={{ color: config.secondaryHex }}
                >
                  6x
                </span>
              </div>
            </div>

            {/* Stage Focal Object */}
            <div className="flex items-center justify-center my-auto">
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold text-slate-950 shadow-lg cursor-default"
                style={{
                  background: `linear-gradient(110deg, ${config.primaryHex}, ${config.secondaryHex})`,
                  boxShadow: `0 8px ${14 + Math.round(config.glowBlur * 30)}px ${config.primaryHex}${Math.round(config.neonGlow * 255)
                    .toString(16)
                    .padStart(2, '0')}`,
                }}
              >
                Sample Primary Action
              </button>
            </div>

            {/* Optional Pause Overlay */}
            {showOverlayPreview && (
              <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
                <div
                  className="w-full max-w-[230px] rounded-2xl p-4 border border-white/20 text-center space-y-2"
                  style={{
                    backgroundColor: isLightBg ? '#FFFFFFF2' : '#0E1629F0',
                    boxShadow: `0 0 24px ${config.primaryHex}44`,
                  }}
                >
                  <div className={`text-sm font-extrabold ${isLightBg ? 'text-slate-900' : 'text-white'}`}>
                    Game Paused
                  </div>
                  <div
                    className="w-full py-1.5 rounded-lg text-[11px] font-extrabold text-slate-950"
                    style={{ backgroundColor: config.primaryHex }}
                  >
                    Resume Match
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Token & Lighting Controls */}
          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
              <span className="text-slate-300 font-semibold">Primary</span>
              <input
                type="color"
                value={config.primaryHex.slice(0, 7)}
                onChange={(e) => setConfig((c) => ({ ...c, primaryHex: e.target.value }))}
                className="w-6 h-5 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
              <span className="text-slate-300 font-semibold">Second</span>
              <input
                type="color"
                value={config.secondaryHex.slice(0, 7)}
                onChange={(e) => setConfig((c) => ({ ...c, secondaryHex: e.target.value }))}
                className="w-6 h-5 bg-transparent cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-2 rounded-xl bg-[#0B1222] border border-white/10">
              <span className="text-slate-300 font-semibold">Surface</span>
              <input
                type="color"
                value={config.surfaceHex.slice(0, 7)}
                onChange={(e) => setConfig((c) => ({ ...c, surfaceHex: e.target.value }))}
                className="w-6 h-5 bg-transparent cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Glass Opacity / Blur</span>
                <span className="font-mono text-cyan-300">
                  {Math.round(config.glassOpacity * 100)}% · {config.blurPx}px
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                value={Math.round(config.glassOpacity * 100)}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, glassOpacity: Number(e.target.value) / 100 }))
                }
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Neon Glow</span>
                <span className="font-mono text-cyan-300">{Math.round(config.neonGlow * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(config.neonGlow * 100)}
                onChange={(e) => setConfig((c) => ({ ...c, neonGlow: Number(e.target.value) / 100 }))}
                className="w-full accent-cyan-400"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between text-slate-300 font-semibold">
                <span>Studio Lighting</span>
                <span className="font-mono text-cyan-300">{Math.round(config.lighting * 100)}%</span>
              </div>
              <input
                type="range"
                min={70}
                max={140}
                value={Math.round(config.lighting * 100)}
                onChange={(e) => setConfig((c) => ({ ...c, lighting: Number(e.target.value) / 100 }))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>

          {appliedMsg && (
            <div className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-bold text-emerald-200">
              {appliedMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={applyGlobally}
              className="flex-1 px-3 py-2 rounded-xl bg-gradient-to-r from-cyan-400 to-violet-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Apply Globally</span>
            </button>
            <button
              type="button"
              onClick={duplicateTheme}
              className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void fetch(`${getApiBaseUrl()}/api/studio/registries/ui_theme`, {
                  method: 'POST',
                  credentials: 'include',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    assetId: selectedUi.id,
                    name: selectedUi.name,
                    sourceGameId: selectedUi.sourceGameId,
                    author: 'Creator',
                    payload: {
                      ...selectedUi,
                      swatches: [config.bgHex, config.surfaceHex, config.primaryHex, config.secondaryHex],
                      tokens: {
                        bgVoid: config.bgHex,
                        surface: config.surfaceHex,
                        primary: config.primaryHex,
                        secondary: config.secondaryHex,
                        glassOpacity: config.glassOpacity,
                        blurPx: config.blurPx,
                        neonGlow: config.neonGlow,
                        glowBlur: config.glowBlur,
                        lighting: config.lighting,
                        visualStyle: config.visualStyle,
                      },
                    },
                  }),
                })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((d: { saved?: boolean; version?: number } | null) => {
                    if (d?.saved && d.version) {
                      setAppliedMsg(`Published ui_theme:${selectedUi.id}@v${d.version} to Cloud Registry.`);
                    } else {
                      duplicateTheme();
                    }
                  })
                  .catch(() => duplicateTheme());
              }}
              className="px-3 py-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-extrabold text-emerald-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Publish Cloud Version</span>
            </button>
            <button
              type="button"
              onClick={copyCssTokens}
              className="px-3 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Copy CSS
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

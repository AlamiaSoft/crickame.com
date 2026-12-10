import { Download, Grid, Layers, Music, Palette, Plus, RotateCcw, Square, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { SpriteCreatorPanel } from './SpriteCreatorPanel';
import {
  AUDIO_PROFILE_META,
  type GameSpecAudioProfile,
  type GameSpecBiomeAtmosphere,
  type GameSpecEnvironment,
  type GameSpecSfxIntensity,
  type GameSpecSynthWave,
  type GameSpecV1,
  type VectorRigAnim,
  type VectorRigPart,
  type VectorRigShapeType,
} from '../game/gameSpec';
import type { StudioDraftState } from '../game/liveDraftSynthesizer';
import { WIZARD_WORLD_PRESETS } from '../game/wizardOntology';

interface AssetWorkshopPanelProps {
  draft: StudioDraftState;
  activeSpec: GameSpecV1;
  auditioningMusic: boolean;
  onUpdateDraft: (patch: Partial<StudioDraftState>) => void;
  onToggleAuditionMusic: () => void;
  onExtractModularAsset: (
    kind: 'world' | 'hero' | 'enemy' | 'audio' | 'rule',
    action: 'save' | 'export'
  ) => void;
}

const RIG_PRESETS: Record<string, { label: string; parts: VectorRigPart[] }> = {
  robot: {
    label: 'Mecha Bot',
    parts: [
      { type: 'rect', x: 0, y: -0.78, w: 0.14, h: 0.36, color: '#94A3B8' },
      { type: 'circle', x: 0, y: -0.96, w: 0.24, h: 0.24, color: '#22D3EE', anim: 'pulse' },
      { type: 'rect', x: 0, y: -0.22, w: 0.96, h: 0.72, color: '#38BDF8' },
      { type: 'rect', x: 0, y: -0.22, w: 0.68, h: 0.26, color: '#0F172A' },
      { type: 'circle', x: -0.18, y: -0.22, w: 0.16, h: 0.16, color: '#FACC15' },
      { type: 'circle', x: 0.18, y: -0.22, w: 0.16, h: 0.16, color: '#FACC15' },
      { type: 'rect', x: 0, y: 0.45, w: 0.84, h: 0.62, color: '#0284C7' },
    ],
  },
  penguin: {
    label: 'Penguin',
    parts: [
      { type: 'ellipse', x: -0.62, y: 0.16, w: 0.34, h: 0.72, rot: 0.3, color: '#0F172A', anim: 'flap' },
      { type: 'ellipse', x: 0.62, y: 0.16, w: 0.34, h: 0.72, rot: -0.3, color: '#0F172A', anim: 'flap' },
      { type: 'ellipse', x: 0, y: 0.08, w: 1.18, h: 1.48, color: '#1E293B' },
      { type: 'ellipse', x: 0, y: 0.22, w: 0.76, h: 1.06, color: '#F8FAFC' },
      { type: 'circle', x: -0.2, y: -0.34, w: 0.16, h: 0.16, color: '#FFFFFF' },
      { type: 'circle', x: 0.2, y: -0.34, w: 0.16, h: 0.16, color: '#FFFFFF' },
      { type: 'triangle', x: 0, y: -0.14, w: 0.36, h: 0.28, rot: Math.PI, color: '#F97316' },
    ],
  },
  ufo: {
    label: 'UFO Saucer',
    parts: [
      { type: 'ellipse', x: 0, y: -0.28, w: 0.88, h: 0.72, color: '#7DD3FC', anim: 'pulse' },
      { type: 'ellipse', x: 0, y: 0.12, w: 1.76, h: 0.56, color: '#A855F7' },
      { type: 'circle', x: -0.54, y: 0.12, w: 0.2, h: 0.2, color: '#FACC15', anim: 'pulse' },
      { type: 'circle', x: 0, y: 0.18, w: 0.22, h: 0.22, color: '#22D3EE', anim: 'pulse' },
      { type: 'circle', x: 0.54, y: 0.12, w: 0.2, h: 0.2, color: '#FACC15', anim: 'pulse' },
    ],
  },
  slime: {
    label: 'Slime',
    parts: [
      { type: 'ellipse', x: 0, y: 0.24, w: 1.48, h: 1.06, color: '#22C55E', anim: 'bob' },
      { type: 'ellipse', x: -0.26, y: 0.02, w: 0.42, h: 0.26, color: '#86EFAC' },
      { type: 'circle', x: -0.28, y: 0.18, w: 0.22, h: 0.22, color: '#0F172A' },
      { type: 'circle', x: 0.28, y: 0.18, w: 0.22, h: 0.22, color: '#0F172A' },
      { type: 'circle', x: -0.23, y: 0.13, w: 0.08, h: 0.08, color: '#FFFFFF' },
      { type: 'circle', x: 0.33, y: 0.13, w: 0.08, h: 0.08, color: '#FFFFFF' },
    ],
  },
};

const ATMOSPHERE_OPTIONS: Array<{ id: GameSpecBiomeAtmosphere; label: string }> = [
  { id: 'default', label: 'World Default' },
  { id: 'clear', label: 'Clear Sky' },
  { id: 'stars', label: 'Starfield' },
  { id: 'bubbles', label: 'Bubbles' },
  { id: 'embers', label: 'Lava Embers' },
  { id: 'snow', label: 'Snowfall' },
  { id: 'petals', label: 'Petals' },
  { id: 'rain', label: 'Neon Rain' },
  { id: 'neon_grid', label: 'Synth Horizon' },
];

const SYNTH_WAVES: Array<{ id: GameSpecSynthWave; label: string }> = [
  { id: 'default', label: 'Auto' },
  { id: 'sine', label: 'Sine' },
  { id: 'triangle', label: 'Tri' },
  { id: 'sawtooth', label: 'Saw' },
  { id: 'square', label: '8-Bit' },
];

const AUDIO_PROFILES: GameSpecAudioProfile[] = [
  'auto',
  'ocean_chill',
  'city_synthwave',
  'meadow_playful',
  'sky_breeze',
  'space_cosmic',
  'volcano_tribal',
  'jungle_percussion',
  'desert_mirage',
  'retro_chiptune',
  'silent',
];

const SHAPE_TYPES: VectorRigShapeType[] = ['circle', 'ellipse', 'rect', 'triangle', 'star'];
const ANIM_TYPES: VectorRigAnim[] = ['none', 'bob', 'flap', 'wag', 'spin', 'pulse'];

function buildStarPolygonPoints(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
  }
  return pts.join(' ');
}

function RigPreviewSvg({
  parts,
  selectedIdx,
  onSelect,
}: {
  parts: VectorRigPart[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
}) {
  const size = 180;
  const center = size / 2;
  const scale = 64;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full h-[180px] rounded-lg border border-slate-800 bg-[#080C17]"
      aria-label="Vector rig drafting preview"
    >
      {/* Subtle drafting crosshair */}
      <line x1={center} y1={12} x2={center} y2={size - 12} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
      <line x1={12} y1={center} x2={size - 12} y2={center} stroke="#1E293B" strokeWidth="1" strokeDasharray="3 3" />
      <circle cx={center} cy={center} r={scale} fill="none" stroke="#1E293B" strokeWidth="1" strokeDasharray="4 4" />

      {parts.map((part, idx) => {
        const px = center + part.x * scale;
        const py = center + part.y * scale;
        const pw = Math.max(4, part.w * scale);
        const ph = Math.max(4, part.h * scale);
        const deg = ((part.rot ?? 0) * 180) / Math.PI;
        const isSel = idx === selectedIdx;
        const strokeProps = isSel
          ? { stroke: '#22D3EE', strokeWidth: 2, strokeDasharray: '3 2' }
          : { stroke: 'rgba(15,23,42,0.55)', strokeWidth: 0.75 };

        return (
          <g
            key={idx}
            transform={`translate(${px}, ${py}) rotate(${deg})`}
            onClick={() => onSelect(idx)}
            className="cursor-pointer"
          >
            {part.type === 'circle' && (
              <circle cx={0} cy={0} r={pw * 0.5} fill={part.color} {...strokeProps} />
            )}
            {part.type === 'ellipse' && (
              <ellipse cx={0} cy={0} rx={pw * 0.5} ry={ph * 0.5} fill={part.color} {...strokeProps} />
            )}
            {part.type === 'rect' && (
              <rect
                x={-pw * 0.5}
                y={-ph * 0.5}
                width={pw}
                height={ph}
                rx={3}
                fill={part.color}
                {...strokeProps}
              />
            )}
            {part.type === 'triangle' && (
              <polygon
                points={`0,${(-ph * 0.5).toFixed(1)} ${(pw * 0.5).toFixed(1)},${(ph * 0.5).toFixed(1)} ${(-pw * 0.5).toFixed(1)},${(ph * 0.5).toFixed(1)}`}
                fill={part.color}
                {...strokeProps}
              />
            )}
            {part.type === 'star' && (
              <polygon
                points={buildStarPolygonPoints(0, 0, pw * 0.5, pw * 0.24)}
                fill={part.color}
                {...strokeProps}
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function AssetWorkshopPanel({
  draft,
  activeSpec,
  auditioningMusic,
  onUpdateDraft,
  onToggleAuditionMusic,
  onExtractModularAsset,
}: AssetWorkshopPanelProps) {
  const [subTab, setSubTab] = useState<'sprite' | 'rig' | 'biome' | 'synth'>('sprite');
  const [rigRole, setRigRole] = useState<'hero' | 'enemy'>('hero');
  const [selectedPartIdx, setSelectedPartIdx] = useState(0);

  const currentParts: VectorRigPart[] =
    rigRole === 'hero'
      ? draft.customPlayerRig ?? activeSpec.visuals.playerRig ?? []
      : draft.customHazardRig ?? activeSpec.visuals.hazardRig ?? [];

  const setParts = (next: VectorRigPart[] | undefined) => {
    if (rigRole === 'hero') {
      onUpdateDraft({ customPlayerRig: next });
    } else {
      onUpdateDraft({ customHazardRig: next });
    }
  };

  const activePart = currentParts[selectedPartIdx] ?? currentParts[0] ?? null;

  const updateSelectedPart = (patch: Partial<VectorRigPart>) => {
    if (!activePart) return;
    const idx = Math.min(selectedPartIdx, currentParts.length - 1);
    const next = currentParts.map((p, i) => (i === idx ? { ...p, ...patch } : p));
    setParts(next);
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-sm font-semibold text-white">
          Creator Asset Workshop
        </h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Craft custom Sprite Sheets, Vector Rigs, biome layers, and Web Audio synth patches—then apply to stage or export as modular assets.
        </p>
      </div>

      {/* Sub-tab Segmented Bar */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#111827] border border-slate-800">
        {(
          [
            ['sprite', 'Sprite', Grid],
            ['rig', 'Vector Rig', Layers],
            ['biome', 'Biome', Palette],
            ['synth', 'Synth', Music],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`py-1.5 px-1.5 rounded-md text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === id ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* SUB-TAB 0: ANIMATED SPRITE CREATOR (PIXEL / UPLOAD / AI) */}
      {subTab === 'sprite' && (
        <SpriteCreatorPanel
          draft={draft}
          activeSpec={activeSpec}
          onUpdateDraft={onUpdateDraft}
          onExtractModularAsset={(role, action) => onExtractModularAsset(role, action)}
        />
      )}

      {/* SUB-TAB 1: VISUAL VECTOR RIG EDITOR */}
      {subTab === 'rig' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-0.5 rounded-md bg-[#111827] border border-slate-800">
              {(['hero', 'enemy'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setRigRole(r);
                    setSelectedPartIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                    rigRole === r ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onExtractModularAsset(rigRole, 'save')}
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-200 cursor-pointer"
              >
                Save Actor
              </button>
              <button
                type="button"
                onClick={() => onExtractModularAsset(rigRole, 'export')}
                title="Export actor rig as .arcade-asset.json"
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <RigPreviewSvg
            parts={currentParts}
            selectedIdx={selectedPartIdx}
            onSelect={setSelectedPartIdx}
          />

          {/* Starter Rig Templates */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Starter Templates</span>
              {currentParts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setParts(undefined);
                    setSelectedPartIdx(0);
                  }}
                  className="text-[11px] text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Use Built-in Sprite</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {Object.entries(RIG_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setParts(preset.parts.map((p) => ({ ...p })));
                    setSelectedPartIdx(0);
                  }}
                  className="py-1.5 px-2 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-300 hover:text-white truncate cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Shape Layers */}
          <div className="pt-2 border-t border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">
                Shape Layers ({currentParts.length}/12)
              </span>
              {currentParts.length < 12 && (
                <button
                  type="button"
                  onClick={() => {
                    const next: VectorRigPart[] = [
                      ...currentParts,
                      {
                        type: 'circle',
                        x: 0,
                        y: 0,
                        w: 0.65,
                        h: 0.65,
                        color: rigRole === 'hero' ? '#38BDF8' : '#F43F5E',
                        anim: 'none',
                      },
                    ];
                    setParts(next);
                    setSelectedPartIdx(next.length - 1);
                  }}
                  className="px-2 py-1 rounded-md bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-[11px] font-semibold text-cyan-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add Shape</span>
                </button>
              )}
            </div>

            {currentParts.length === 0 ? (
              <p className="text-[11px] text-slate-400 p-2.5 rounded-lg border border-slate-800 bg-[#111827]">
                Currently using the built-in {rigRole} sprite. Pick a starter template above or click Add Shape to design a custom Vector Rig.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1">
                  {currentParts.map((part, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedPartIdx(idx)}
                      className={`px-2 py-1 rounded-md border text-[11px] font-mono tabular-nums inline-flex items-center gap-1.5 cursor-pointer ${
                        selectedPartIdx === idx
                          ? 'border-cyan-400 bg-cyan-500/15 text-white'
                          : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-sm border border-white/20"
                        style={{ backgroundColor: part.color }}
                      />
                      <span>
                        {idx + 1}.{part.type.slice(0, 4)}
                      </span>
                    </button>
                  ))}
                </div>

                {activePart && (
                  <div className="p-3 rounded-lg border border-slate-800 bg-[#111827] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Shape type"
                          value={activePart.type}
                          onChange={(e) =>
                            updateSelectedPart({ type: e.target.value as VectorRigShapeType })
                          }
                          className="rounded-md bg-[#0C121E] border border-slate-800 px-2 py-1 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        >
                          {SHAPE_TYPES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Shape animation"
                          value={activePart.anim ?? 'none'}
                          onChange={(e) =>
                            updateSelectedPart({ anim: e.target.value as VectorRigAnim })
                          }
                          className="rounded-md bg-[#0C121E] border border-slate-800 px-2 py-1 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        >
                          {ANIM_TYPES.map((an) => (
                            <option key={an} value={an}>
                              Anim: {an}
                            </option>
                          ))}
                        </select>
                        <input
                          type="color"
                          aria-label="Shape color"
                          value={activePart.color}
                          onChange={(e) => updateSelectedPart({ color: e.target.value })}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const next = currentParts.filter((_, i) => i !== selectedPartIdx);
                          setParts(next.length > 0 ? next : undefined);
                          setSelectedPartIdx(Math.max(0, selectedPartIdx - 1));
                        }}
                        aria-label="Delete selected shape"
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]">
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>X Offset</span>
                          <span className="font-mono tabular-nums text-cyan-300">
                            {activePart.x.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.04}
                          value={activePart.x}
                          onChange={(e) => updateSelectedPart({ x: Number(e.target.value) })}
                          className="w-full accent-cyan-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Y Offset</span>
                          <span className="font-mono tabular-nums text-cyan-300">
                            {activePart.y.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={-1}
                          max={1}
                          step={0.04}
                          value={activePart.y}
                          onChange={(e) => updateSelectedPart({ y: Number(e.target.value) })}
                          className="w-full accent-cyan-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Width</span>
                          <span className="font-mono tabular-nums text-cyan-300">
                            {activePart.w.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.12}
                          max={1.9}
                          step={0.04}
                          value={activePart.w}
                          onChange={(e) => updateSelectedPart({ w: Number(e.target.value) })}
                          className="w-full accent-cyan-400"
                        />
                      </label>
                      <label className="space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>Height</span>
                          <span className="font-mono tabular-nums text-cyan-300">
                            {activePart.h.toFixed(2)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.12}
                          max={1.9}
                          step={0.04}
                          value={activePart.h}
                          onChange={(e) => updateSelectedPart({ h: Number(e.target.value) })}
                          className="w-full accent-cyan-400"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PROCEDURAL BIOME & ATMOSPHERE DESIGNER */}
      {subTab === 'biome' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">Base Biome Architecture</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onExtractModularAsset('world', 'save')}
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-200 cursor-pointer"
              >
                Save World
              </button>
              <button
                type="button"
                onClick={() => onExtractModularAsset('world', 'export')}
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <select
            aria-label="Base world environment"
            value={draft.worldId === 'custom' ? activeSpec.visuals.environment : draft.worldId}
            onChange={(e) =>
              onUpdateDraft({ worldId: e.target.value as GameSpecEnvironment })
            }
            className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
          >
            {WIZARD_WORLD_PRESETS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label} — {w.vibe}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-3 gap-2">
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
              <span>Sky</span>
              <input
                type="color"
                value={draft.customBgTop ?? activeSpec.theme.bgTop}
                onChange={(e) => onUpdateDraft({ customBgTop: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
              <span>Base</span>
              <input
                type="color"
                value={draft.customBgBottom ?? activeSpec.theme.bgBottom}
                onChange={(e) => onUpdateDraft({ customBgBottom: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-800 bg-[#111827] text-[11px] text-slate-300 cursor-pointer">
              <span>Accent</span>
              <input
                type="color"
                value={draft.customAccent ?? activeSpec.theme.accent}
                onChange={(e) => onUpdateDraft({ customAccent: e.target.value })}
                className="w-5 h-5 rounded cursor-pointer bg-transparent border-0 p-0"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Atmosphere Particle Layer
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {ATMOSPHERE_OPTIONS.map((opt) => {
                const active = (draft.customBiomeAtmosphere ?? 'default') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateDraft({ customBiomeAtmosphere: opt.id })}
                    className={`py-1.5 px-2 rounded-md border text-[11px] font-medium transition-colors cursor-pointer truncate ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Background Grid Overlay</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {Math.round((draft.customGridOpacity ?? activeSpec.theme.gridOpacity) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.35}
              step={0.02}
              value={draft.customGridOpacity ?? activeSpec.theme.gridOpacity}
              onChange={(e) => onUpdateDraft({ customGridOpacity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>
        </div>
      )}

      {/* SUB-TAB 3: PROCEDURAL SYNTH PATCH TUNER */}
      {subTab === 'synth' && (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onToggleAuditionMusic}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                auditioningMusic
                  ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-[#111827] text-slate-200 hover:border-cyan-400'
              }`}
            >
              {auditioningMusic ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop Patch</span>
                </>
              ) : (
                <>
                  <Music className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Audition Patch</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onExtractModularAsset('audio', 'save')}
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-cyan-400/60 bg-[#111827] text-[11px] font-medium text-slate-200 cursor-pointer"
              >
                Save Audio
              </button>
              <button
                type="button"
                onClick={() => onExtractModularAsset('audio', 'export')}
                className="px-2 py-1 rounded-md border border-slate-800 hover:border-slate-600 bg-[#111827] text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>JSON</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="workshop-audio-profile" className="block text-xs font-medium text-slate-300">
              Base Soundtrack Profile
            </label>
            <select
              id="workshop-audio-profile"
              value={draft.musicProfile}
              onChange={(e) =>
                onUpdateDraft({ musicProfile: e.target.value as GameSpecAudioProfile })
              }
              className="w-full rounded-lg bg-[#111827] border border-slate-800 focus:border-cyan-400 px-3 py-2 text-xs text-white focus:outline-none"
            >
              {AUDIO_PROFILES.map((prof) => (
                <option key={prof} value={prof}>
                  {AUDIO_PROFILE_META[prof].label} — {AUDIO_PROFILE_META[prof].bpmLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Synth Lead & Bass Waveform
            </span>
            <div className="grid grid-cols-5 gap-1">
              {SYNTH_WAVES.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onUpdateDraft({ customSynthWave: w.id })}
                  className={`py-1.5 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                    (draft.customSynthWave ?? 'default') === w.id
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Tempo Scale</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {(draft.customTempoScale ?? 1.0).toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={draft.customTempoScale ?? 1.0}
              onChange={(e) => onUpdateDraft({ customTempoScale: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">Room Reverb Wetness</span>
              <span className="font-mono tabular-nums text-cyan-300">
                {Math.round((draft.customReverbMix ?? 0.26) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.6}
              step={0.04}
              value={draft.customReverbMix ?? 0.26}
              onChange={(e) => onUpdateDraft({ customReverbMix: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">SFX Weight</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['subtle', 'arcade', 'punchy'] as GameSpecSfxIntensity[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateDraft({ sfxIntensity: lvl })}
                  className={`py-1.5 rounded-md border text-xs font-medium capitalize transition-colors cursor-pointer ${
                    draft.sfxIntensity === lvl
                      ? 'border-cyan-400 bg-cyan-500/10 text-white'
                      : 'border-slate-800 bg-[#111827] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

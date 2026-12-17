import { Palette, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  STUDIO_PALETTE_FIELDS,
  STUDIO_PALETTE_PRESETS,
  getDefaultPaletteForDriver,
  resolveScenePalette,
  type StudioScenePalette,
} from '@crickiq/game-engine';

export interface StudioPaletteEditorProps {
  driverId: string;
  customPalette?: Partial<StudioScenePalette>;
  onChange: (nextPalette: Partial<StudioScenePalette> | undefined) => void;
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
  onChange,
}: StudioPaletteEditorProps) {
  const basePalette = getDefaultPaletteForDriver(driverId);
  const effectivePalette = resolveScenePalette(basePalette, customPalette);
  const [hexDrafts, setHexDrafts] = useState<Partial<Record<keyof StudioScenePalette, string>>>({});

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

  return (
    <div className="space-y-3 max-h-[46dvh] overflow-y-auto pr-1">
      {/* Live Mini-Stage Preview */}
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-cyan-300" />
              Luminous 3D Stage Palette (2D + 3D)
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Live hex colors project uniformly into both the Canvas 2D and Three.js 3D renderers.
            </p>
          </div>
          <button
            type="button"
            disabled={!customPalette}
            onClick={() => onChange(undefined)}
            className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
        </div>

        {/* Mini Stage Preview Card */}
        <div
          className="relative rounded-2xl p-3 overflow-hidden border border-white/15 shadow-inner"
          style={{
            background: `linear-gradient(180deg, ${effectivePalette.bgTop} 0%, ${effectivePalette.bgBottom} 100%)`,
          }}
        >
          <div className="flex items-center justify-between mb-3">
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
              FEVER READY
            </span>
          </div>

          <div className="relative h-14 flex items-center justify-between px-2">
            {/* Hero / Primary Glow Orb */}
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

            {/* Collectible & Hazard Preview */}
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

          {/* Surface bar */}
          <div
            className="h-4 rounded-xl border border-white/10 flex items-center justify-center"
            style={{ backgroundColor: effectivePalette.surface }}
          >
            <div
              className="w-12 h-1.5 rounded-full"
              style={{ backgroundColor: effectivePalette.accent }}
            />
          </div>
        </div>

        {/* Curated Presets */}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Curated Themes
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STUDIO_PALETTE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...preset.palette })}
                className="px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-white/10 text-[11px] font-bold text-slate-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center -space-x-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-950"
                    style={{ backgroundColor: preset.palette.bgTop }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-950"
                    style={{ backgroundColor: preset.palette.primary }}
                  />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-slate-950"
                    style={{ backgroundColor: preset.palette.accent }}
                  />
                </span>
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 7 Color Swatches */}
      <div className="rounded-2xl bg-slate-900/75 border border-white/10 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
  );
}

import {
  Maximize2,
  Monitor,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Tablet,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

export type StudioViewportPresetId =
  | 'fill'
  | 'mobile_portrait'
  | 'mobile_compact'
  | 'mobile_landscape'
  | 'tablet_portrait'
  | 'desktop_hd'
  | 'square_feed'
  | 'custom';

export interface StudioViewportPreset {
  id: StudioViewportPresetId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  category: 'fill' | 'phone' | 'tablet' | 'desktop' | 'square' | 'custom';
}

export const STUDIO_VIEWPORT_PRESETS: readonly StudioViewportPreset[] = [
  { id: 'fill', label: 'Fit Stage (Fluid)', shortLabel: 'Fit', width: 0, height: 0, category: 'fill' },
  { id: 'mobile_portrait', label: 'Phone 9:16 (390×844)', shortLabel: 'Phone', width: 390, height: 844, category: 'phone' },
  { id: 'mobile_compact', label: 'Compact Phone (360×640)', shortLabel: '360p', width: 360, height: 640, category: 'phone' },
  { id: 'mobile_landscape', label: 'Phone Landscape (844×390)', shortLabel: 'Land.', width: 844, height: 390, category: 'phone' },
  { id: 'tablet_portrait', label: 'Tablet (768×1024)', shortLabel: 'Tablet', width: 768, height: 1024, category: 'tablet' },
  { id: 'desktop_hd', label: 'Desktop 16:9 (1280×720)', shortLabel: 'Desktop', width: 1280, height: 720, category: 'desktop' },
  { id: 'square_feed', label: 'Square 1:1 (600×600)', shortLabel: '1:1', width: 600, height: 600, category: 'square' },
  { id: 'custom', label: 'Custom W×H', shortLabel: 'Custom', width: 420, height: 680, category: 'custom' },
] as const;

export const VIEWPORT_MIN_W = 240;
export const VIEWPORT_MAX_W = 1920;
export const VIEWPORT_MIN_H = 240;
export const VIEWPORT_MAX_H = 1440;

export function clampViewportDimension(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export interface ResponsiveFrameGeometryInput {
  presetId: StudioViewportPresetId;
  customWidth: number;
  customHeight: number;
  availableWidth: number;
  maxHeight: number;
}

export interface ResponsiveFrameGeometry {
  isFill: boolean;
  targetWidth: number;
  targetHeight: number;
  displayWidth: number;
  displayHeight: number;
  scale: number;
}

/**
 * Computes auto-fitted frame dimensions preserving exact device aspect ratio
 * without clipping or stretching across any Studio container width.
 */
export function computeResponsiveFrameGeometry({
  presetId,
  customWidth,
  customHeight,
  availableWidth,
  maxHeight,
}: ResponsiveFrameGeometryInput): ResponsiveFrameGeometry {
  const safeAvailW = Math.max(200, Math.round(availableWidth));
  const safeMaxH = Math.max(200, Math.round(maxHeight));

  if (presetId === 'fill') {
    return {
      isFill: true,
      targetWidth: safeAvailW,
      targetHeight: safeMaxH,
      displayWidth: safeAvailW,
      displayHeight: safeMaxH,
      scale: 1,
    };
  }

  const preset = STUDIO_VIEWPORT_PRESETS.find((p) => p.id === presetId);
  const rawW = presetId === 'custom' || !preset ? customWidth : preset.width;
  const rawH = presetId === 'custom' || !preset ? customHeight : preset.height;
  const targetWidth = clampViewportDimension(rawW, VIEWPORT_MIN_W, VIEWPORT_MAX_W);
  const targetHeight = clampViewportDimension(rawH, VIEWPORT_MIN_H, VIEWPORT_MAX_H);

  const scale = Math.max(0.15, Math.min(1, safeAvailW / targetWidth, safeMaxH / targetHeight));
  return {
    isFill: false,
    targetWidth,
    targetHeight,
    displayWidth: Math.max(120, Math.round(targetWidth * scale)),
    displayHeight: Math.max(120, Math.round(targetHeight * scale)),
    scale,
  };
}

export interface StudioResponsiveStageFrameProps {
  children: ReactNode;
  /** Default height when in 'fill' (Fluid) mode. Default 440. */
  fillHeight?: number;
  /** Max preview height when auto-fitting fixed/custom device frames. Default 540. */
  maxPreviewHeight?: number;
  /**
   * 'resize' sizes the inner frame directly to displayW x displayH (best for DPR-sharp
   * Canvas/WebGL + pixel-accurate Edit Mode hotspots & pointer hit-testing).
   * 'transform' renders at exact targetW x targetH CSS pixels scaled via CSS transform
   * (best for iframes so true responsive CSS media queries fire at targetW).
   */
  scaleMode?: 'resize' | 'transform';
  /** Optional initial preset (defaults to 'fill'). */
  defaultPreset?: StudioViewportPresetId;
  /** Extra class names for the outer stage backdrop container. */
  stageBackdropClassName?: string;
  /** Optional compact label displayed on the left of the responsive bar. */
  label?: string;
}

export function StudioResponsiveStageFrame({
  children,
  fillHeight = 440,
  maxPreviewHeight = 540,
  scaleMode = 'resize',
  defaultPreset = 'fill',
  stageBackdropClassName = '',
  label,
}: StudioResponsiveStageFrameProps) {
  const [presetId, setPresetId] = useState<StudioViewportPresetId>(defaultPreset);
  const [customWidth, setCustomWidth] = useState(420);
  const [customHeight, setCustomHeight] = useState(680);
  const [editingCustom, setEditingCustom] = useState(false);
  const [wellWidth, setWellWidth] = useState(760);
  const wellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = wellRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0) {
        setWellWidth(r.width);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Subtract modest bezel padding when showing a device frame on the dotted preview mat
  const availW = presetId === 'fill' ? wellWidth : Math.max(200, wellWidth - 32);
  const maxH = presetId === 'fill' ? fillHeight : Math.max(220, maxPreviewHeight - 28);

  const geom = useMemo(
    () =>
      computeResponsiveFrameGeometry({
        presetId,
        customWidth,
        customHeight,
        availableWidth: availW,
        maxHeight: maxH,
      }),
    [presetId, customWidth, customHeight, availW, maxH]
  );

  const isPortraitPhone =
    !geom.isFill &&
    geom.targetWidth <= 480 &&
    geom.targetHeight >= geom.targetWidth * 1.35;

  const handleSelectPreset = (next: StudioViewportPresetId) => {
    if (next === 'custom' && presetId !== 'custom') {
      const curr = STUDIO_VIEWPORT_PRESETS.find((p) => p.id === presetId);
      if (curr && curr.width > 0 && curr.height > 0) {
        setCustomWidth(curr.width);
        setCustomHeight(curr.height);
      }
      setEditingCustom(true);
    } else if (next !== 'custom') {
      setEditingCustom(false);
    }
    setPresetId(next);
  };

  const handleRotate = () => {
    if (presetId === 'fill') return;
    if (presetId === 'mobile_portrait') {
      setPresetId('mobile_landscape');
      return;
    }
    if (presetId === 'mobile_landscape') {
      setPresetId('mobile_portrait');
      return;
    }
    const nextW = clampViewportDimension(geom.targetHeight, VIEWPORT_MIN_W, VIEWPORT_MAX_W);
    const nextH = clampViewportDimension(geom.targetWidth, VIEWPORT_MIN_H, VIEWPORT_MAX_H);
    setCustomWidth(nextW);
    setCustomHeight(nextH);
    setPresetId('custom');
  };

  const showCustomInputs = presetId === 'custom' || editingCustom;

  const quickButtons: ReadonlyArray<{
    id: StudioViewportPresetId;
    title: string;
    icon: typeof Maximize2;
  }> = [
    { id: 'fill', title: 'Fit Stage (Fluid)', icon: Maximize2 },
    { id: 'mobile_portrait', title: 'Phone 9:16 (390×844)', icon: Smartphone },
    { id: 'tablet_portrait', title: 'Tablet (768×1024)', icon: Tablet },
    { id: 'desktop_hd', title: 'Desktop 16:9 (1280×720)', icon: Monitor },
    { id: 'custom', title: 'Custom W×H', icon: SlidersHorizontal },
  ];

  const isQuickActive = (id: StudioViewportPresetId) => {
    if (id === 'mobile_portrait') {
      return (
        presetId === 'mobile_portrait' ||
        presetId === 'mobile_compact' ||
        presetId === 'mobile_landscape'
      );
    }
    return presetId === id;
  };

  return (
    <div className="space-y-2 w-full">
      {/* Compact Responsive Viewport Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B1222] border border-[#26334C] px-2.5 py-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          {label && (
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mr-0.5 hidden sm:inline">
              {label}
            </span>
          )}

          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#070B1E] border border-[#26334C]">
            {quickButtons.map((btn) => {
              const Icon = btn.icon;
              const active = isQuickActive(btn.id);
              return (
                <button
                  key={btn.id}
                  type="button"
                  title={btn.title}
                  aria-label={btn.title}
                  aria-pressed={active}
                  onClick={() => handleSelectPreset(btn.id)}
                  style={active ? { backgroundColor: '#2BE4FF', color: '#070B1E' } : undefined}
                  className={`p-1.5 rounded-md cursor-pointer transition-colors ${
                    active ? 'shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          <select
            aria-label="Choose responsive viewport preset"
            value={presetId}
            onChange={(e) => handleSelectPreset(e.target.value as StudioViewportPresetId)}
            className="px-2 py-1 rounded-lg bg-[#070B1E] border border-[#26334C] text-[11px] font-bold text-slate-200 cursor-pointer max-w-[168px]"
          >
            {STUDIO_VIEWPORT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={geom.isFill}
            onClick={handleRotate}
            title="Rotate orientation (swap width and height)"
            aria-label="Rotate viewport orientation"
            className="p-1.5 rounded-lg bg-[#070B1E] border border-[#26334C] text-slate-300 hover:text-[#2BE4FF] hover:border-[#2BE4FF]/45 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          {showCustomInputs && (
            <div className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-300">
              <input
                type="number"
                aria-label="Custom viewport width"
                min={VIEWPORT_MIN_W}
                max={VIEWPORT_MAX_W}
                value={customWidth}
                onChange={(e) => {
                  setPresetId('custom');
                  setCustomWidth(Number(e.target.value));
                }}
                onBlur={() =>
                  setCustomWidth((w) => clampViewportDimension(w, VIEWPORT_MIN_W, VIEWPORT_MAX_W))
                }
                className="w-16 px-1.5 py-0.5 rounded bg-[#070B1E] border border-[#26334C] text-[#2BE4FF] text-[11px] font-mono text-center"
              />
              <span className="text-slate-500">×</span>
              <input
                type="number"
                aria-label="Custom viewport height"
                min={VIEWPORT_MIN_H}
                max={VIEWPORT_MAX_H}
                value={customHeight}
                onChange={(e) => {
                  setPresetId('custom');
                  setCustomHeight(Number(e.target.value));
                }}
                onBlur={() =>
                  setCustomHeight((h) => clampViewportDimension(h, VIEWPORT_MIN_H, VIEWPORT_MAX_H))
                }
                className="w-16 px-1.5 py-0.5 rounded bg-[#070B1E] border border-[#26334C] text-[#2BE4FF] text-[11px] font-mono text-center"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            if (geom.isFill) handleSelectPreset('custom');
            else setEditingCustom((v) => !v);
          }}
          title="Click to customize viewport dimensions"
          className="px-2 py-0.5 rounded-md bg-[#070B1E] border border-[#26334C] text-[10px] font-mono font-bold text-[#FFC96B] whitespace-nowrap cursor-pointer hover:border-[#FFC96B]/45"
        >
          {geom.isFill
            ? `Fluid · ${Math.round(geom.displayWidth)}×${geom.displayHeight}`
            : `${geom.targetWidth}×${geom.targetHeight} · ${Math.round(geom.scale * 100)}%`}
        </button>
      </div>

      {/* Stage Backdrop & Responsive Device Frame */}
      <div
        ref={wellRef}
        style={
          geom.isFill
            ? { height: `${fillHeight}px` }
            : {
                minHeight: `${Math.min(maxPreviewHeight, Math.max(geom.displayHeight + 28, 300))}px`,
                backgroundImage:
                  'radial-gradient(rgba(148,163,184,0.14) 1px, transparent 1px)',
                backgroundSize: '18px 18px',
              }
        }
        className={`relative w-full flex items-center justify-center overflow-hidden ${
          geom.isFill
            ? 'rounded-2xl border border-[#26334C] bg-[#070B1E]'
            : 'rounded-2xl border border-[#26334C]/90 bg-[#060916] p-3.5'
        } ${stageBackdropClassName}`}
      >
        {/* Single stable DOM wrapper tree so switching presets never unmounts Canvas or reloads iframes */}
        <div
          data-viewport-preset={presetId}
          data-viewport-size={geom.isFill ? 'fluid' : `${geom.targetWidth}x${geom.targetHeight}`}
          style={
            geom.isFill
              ? { width: '100%', height: '100%' }
              : {
                  width: `${geom.displayWidth}px`,
                  height: `${geom.displayHeight}px`,
                }
          }
          className={
            geom.isFill
              ? 'relative w-full h-full overflow-hidden'
              : `relative shrink-0 overflow-hidden bg-[#070B1E] shadow-[0_18px_50px_rgba(0,0,0,0.65)] ${
                  isPortraitPhone
                    ? 'rounded-[26px] border-[3px] border-[#324366]'
                    : 'rounded-2xl border-2 border-[#324366]'
                }`
          }
        >
          {isPortraitPhone && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 w-14 h-1 rounded-full bg-[#324366]/80 z-30"
            />
          )}

          <div
            style={
              !geom.isFill && scaleMode === 'transform'
                ? {
                    width: `${geom.targetWidth}px`,
                    height: `${geom.targetHeight}px`,
                    transform: `scale(${geom.scale})`,
                    transformOrigin: 'top left',
                  }
                : { width: '100%', height: '100%' }
            }
            className="relative overflow-hidden"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

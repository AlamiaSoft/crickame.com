import {
  Check,
  Copy,
  Dices,
  Eraser,
  Flag,
  Layers,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import {
  buildGolfUgcShareUrl,
  createStarterGolfCourse,
  DEFAULT_GOLF_BOUNDS,
  generateRandomGolfCourse,
  GolfUgcCourse,
} from '../game/golfUgc';
import { GolfBiome } from '../game/levelGenerator';

interface GolfMakerModalProps {
  initialCourse: GolfUgcCourse;
  myCourses: GolfUgcCourse[];
  playerName: string;
  onClose: () => void;
  onSaveCourse: (course: GolfUgcCourse) => void;
  onTestVerify: (course: GolfUgcCourse) => void;
  onPlayCourse: (course: GolfUgcCourse) => void;
  onDeleteCourse: (id: string) => void;
}

type MakerTool =
  | 'tee'
  | 'cup'
  | 'wall'
  | 'rail'
  | 'bumper'
  | 'sand'
  | 'boost'
  | 'portal'
  | 'erase';

type WallVariant = 'horiz' | 'vert' | 'moving';

const BIOME_OPTIONS: Array<{ id: GolfBiome; label: string; turfA: string; turfB: string; stroke: string }> = [
  { id: 'midnight_links', label: 'Midnight', turfA: '#081C2E', turfB: '#0B263D', stroke: '#38BDF8' },
  { id: 'neon_putting', label: 'Neon', turfA: '#0E1432', turfB: '#141D45', stroke: '#A78BFA' },
  { id: 'solar_dunes', label: 'Solar', turfA: '#1C141E', turfB: '#261B27', stroke: '#F59E0B' },
  { id: 'glacier_park', label: 'Glacier', turfA: '#071F23', turfB: '#0A2B30', stroke: '#34D399' },
];

const TOOL_OPTIONS: Array<{ id: MakerTool; label: string }> = [
  { id: 'wall', label: 'Wall' },
  { id: 'rail', label: 'Rail' },
  { id: 'bumper', label: 'Bumper' },
  { id: 'sand', label: 'Sand' },
  { id: 'boost', label: 'Boost' },
  { id: 'portal', label: 'Portal' },
  { id: 'tee', label: 'Move Tee' },
  { id: 'cup', label: 'Move Cup' },
  { id: 'erase', label: 'Erase' },
];

const MAX_WALLS = 14;
const MAX_RAILS = 10;
const MAX_BUMPERS = 10;
const MAX_ZONES = 8;
const MAX_PORTALS = 3;

function distToSeg(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const b = c1 / c2;
  return Math.hypot(px - (x1 + b * vx), py - (y1 + b * vy));
}

export function GolfMakerModal({
  initialCourse,
  myCourses,
  playerName,
  onClose,
  onSaveCourse,
  onTestVerify,
  onPlayCourse,
  onDeleteCourse,
}: GolfMakerModalProps) {
  const [course, setCourse] = useState<GolfUgcCourse>(() => ({
    ...initialCourse,
    level: JSON.parse(JSON.stringify(initialCourse.level)),
  }));
  const [tool, setTool] = useState<MakerTool>('wall');
  const [wallVariant, setWallVariant] = useState<WallVariant>('horiz');
  const [pendingPoint, setPendingPoint] = useState<{ x: number; y: number; forTool: 'rail' | 'portal' } | null>(null);
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const bounds = DEFAULT_GOLF_BOUNDS;

  const activeBiomeStyle = useMemo(
    () => BIOME_OPTIONS.find((b) => b.id === course.biome) ?? BIOME_OPTIONS[0],
    [course.biome]
  );

  const updateCourseGeometry = (mutator: (prev: GolfUgcCourse) => GolfUgcCourse) => {
    setCourse((prev) => {
      const next = mutator(prev);
      return {
        ...next,
        verified: false,
        verifiedStrokes: undefined,
      };
    });
    setNotice(null);
  };

  const clampPoint = (x: number, y: number, pad = 16) => ({
    x: Math.round(Math.max(bounds.x + pad, Math.min(bounds.x + bounds.w - pad, x))),
    y: Math.round(Math.max(bounds.y + pad, Math.min(bounds.y + bounds.h - pad, y))),
  });

  const clientToCourseCoords = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (clientX - rect.left) / rect.width;
    const ny = (clientY - rect.top) / rect.height;
    return {
      x: bounds.x + nx * bounds.w,
      y: bounds.y + ny * bounds.h,
    };
  };

  const handleSelectTool = (nextTool: MakerTool) => {
    setTool(nextTool);
    setPendingPoint(null);
    setNotice(null);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pt = clientToCourseCoords(e.clientX, e.clientY);
    if (!pt) return;

    if (tool === 'tee') {
      const clamped = clampPoint(pt.x, pt.y, 22);
      if (Math.hypot(clamped.x - course.level.cup.x, clamped.y - course.level.cup.y) < 46) {
        setNotice('Keep Tee at least 46px away from the Cup.');
        return;
      }
      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, tee: clamped },
      }));
      return;
    }

    if (tool === 'cup') {
      const clamped = clampPoint(pt.x, pt.y, 26);
      if (Math.hypot(clamped.x - course.level.tee.x, clamped.y - course.level.tee.y) < 46) {
        setNotice('Keep Cup at least 46px away from the Tee.');
        return;
      }
      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, cup: { ...prev.level.cup, x: clamped.x, y: clamped.y } },
      }));
      return;
    }

    if (tool === 'wall') {
      if (course.level.walls.length >= MAX_WALLS) {
        setNotice(`Maximum ${MAX_WALLS} walls reached.`);
        return;
      }
      const w = wallVariant === 'vert' ? 20 : wallVariant === 'moving' ? 104 : 96;
      const h = wallVariant === 'vert' ? 96 : 20;
      const x = Math.round(Math.max(bounds.x + 8, Math.min(bounds.x + bounds.w - w - 8, pt.x - w * 0.5)));
      const y = Math.round(Math.max(bounds.y + 8, Math.min(bounds.y + bounds.h - h - 8, pt.y - h * 0.5)));
      const newWall =
        wallVariant === 'moving'
          ? {
              x,
              y,
              w,
              h,
              axis: 'x' as const,
              moveRange: Math.min(82, Math.floor((bounds.w - w) * 0.35)),
              moveSpeed: 1.55,
              movePhase: 0,
            }
          : { x, y, w, h };

      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, walls: [...prev.level.walls, newWall] },
      }));
      return;
    }

    if (tool === 'rail') {
      if (course.level.rails.length >= MAX_RAILS) {
        setNotice(`Maximum ${MAX_RAILS} angled rails reached.`);
        return;
      }
      const clamped = clampPoint(pt.x, pt.y, 4);
      if (!pendingPoint || pendingPoint.forTool !== 'rail') {
        setPendingPoint({ x: clamped.x, y: clamped.y, forTool: 'rail' });
        setNotice('Tap the second endpoint to finish the angled rail.');
        return;
      }
      if (Math.hypot(clamped.x - pendingPoint.x, clamped.y - pendingPoint.y) < 18) {
        setNotice('Rail endpoints need at least 18px length.');
        return;
      }
      const rail = {
        x1: pendingPoint.x,
        y1: pendingPoint.y,
        x2: clamped.x,
        y2: clamped.y,
        bounciness: 0.94,
      };
      setPendingPoint(null);
      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, rails: [...prev.level.rails, rail] },
      }));
      return;
    }

    if (tool === 'bumper') {
      if (course.level.bumpers.length >= MAX_BUMPERS) {
        setNotice(`Maximum ${MAX_BUMPERS} bumpers reached.`);
        return;
      }
      const clamped = clampPoint(pt.x, pt.y, 24);
      if (
        Math.hypot(clamped.x - course.level.tee.x, clamped.y - course.level.tee.y) < 34 ||
        Math.hypot(clamped.x - course.level.cup.x, clamped.y - course.level.cup.y) < 34
      ) {
        setNotice('Place bumpers clear of the Tee and Cup.');
        return;
      }
      updateCourseGeometry((prev) => ({
        ...prev,
        level: {
          ...prev.level,
          bumpers: [...prev.level.bumpers, { x: clamped.x, y: clamped.y, r: 17, boost: 1.18 }],
        },
      }));
      return;
    }

    if (tool === 'sand' || tool === 'boost') {
      if (course.level.zones.length >= MAX_ZONES) {
        setNotice(`Maximum ${MAX_ZONES} zones reached.`);
        return;
      }
      const w = tool === 'sand' ? 72 : 56;
      const h = tool === 'sand' ? 48 : 76;
      const x = Math.round(Math.max(bounds.x + 8, Math.min(bounds.x + bounds.w - w - 8, pt.x - w * 0.5)));
      const y = Math.round(Math.max(bounds.y + 8, Math.min(bounds.y + bounds.h - h - 8, pt.y - h * 0.5)));
      const zone =
        tool === 'sand'
          ? { x, y, w, h, kind: 'sand' as const }
          : { x, y, w, h, kind: 'boost' as const, dirX: 0, dirY: -1 };
      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, zones: [...prev.level.zones, zone] },
      }));
      return;
    }

    if (tool === 'portal') {
      if (course.level.portals.length >= MAX_PORTALS) {
        setNotice(`Maximum ${MAX_PORTALS} portal pairs reached.`);
        return;
      }
      const clamped = clampPoint(pt.x, pt.y, 26);
      if (!pendingPoint || pendingPoint.forTool !== 'portal') {
        setPendingPoint({ x: clamped.x, y: clamped.y, forTool: 'portal' });
        setNotice('Tap where the linked exit portal should appear.');
        return;
      }
      if (Math.hypot(clamped.x - pendingPoint.x, clamped.y - pendingPoint.y) < 42) {
        setNotice('Portal entry and exit must be at least 42px apart.');
        return;
      }
      const portal = {
        ax: pendingPoint.x,
        ay: pendingPoint.y,
        bx: clamped.x,
        by: clamped.y,
        r: 18,
        color: '#A78BFA',
      };
      setPendingPoint(null);
      updateCourseGeometry((prev) => ({
        ...prev,
        level: { ...prev.level, portals: [...prev.level.portals, portal] },
      }));
      return;
    }

    if (tool === 'erase') {
      // Find closest matching element inside a generous tap radius
      const hitPad = 14;
      const portalIdx = course.level.portals.findIndex(
        (p) => Math.hypot(pt.x - p.ax, pt.y - p.ay) <= p.r + hitPad || Math.hypot(pt.x - p.bx, pt.y - p.by) <= p.r + hitPad
      );
      if (portalIdx !== -1) {
        updateCourseGeometry((prev) => ({
          ...prev,
          level: { ...prev.level, portals: prev.level.portals.filter((_, idx) => idx !== portalIdx) },
        }));
        return;
      }

      const bumperIdx = course.level.bumpers.findIndex((b) => Math.hypot(pt.x - b.x, pt.y - b.y) <= b.r + hitPad);
      if (bumperIdx !== -1) {
        updateCourseGeometry((prev) => ({
          ...prev,
          level: { ...prev.level, bumpers: prev.level.bumpers.filter((_, idx) => idx !== bumperIdx) },
        }));
        return;
      }

      const railIdx = course.level.rails.findIndex((r) => distToSeg(pt.x, pt.y, r.x1, r.y1, r.x2, r.y2) <= hitPad);
      if (railIdx !== -1) {
        updateCourseGeometry((prev) => ({
          ...prev,
          level: { ...prev.level, rails: prev.level.rails.filter((_, idx) => idx !== railIdx) },
        }));
        return;
      }

      const wallIdx = course.level.walls.findIndex(
        (w) => pt.x >= w.x - hitPad && pt.x <= w.x + w.w + hitPad && pt.y >= w.y - hitPad && pt.y <= w.y + w.h + hitPad
      );
      if (wallIdx !== -1) {
        updateCourseGeometry((prev) => ({
          ...prev,
          level: { ...prev.level, walls: prev.level.walls.filter((_, idx) => idx !== wallIdx) },
        }));
        return;
      }

      const zoneIdx = course.level.zones.findIndex(
        (z) => pt.x >= z.x - 6 && pt.x <= z.x + z.w + 6 && pt.y >= z.y - 6 && pt.y <= z.y + z.h + 6
      );
      if (zoneIdx !== -1) {
        updateCourseGeometry((prev) => ({
          ...prev,
          level: { ...prev.level, zones: prev.level.zones.filter((_, idx) => idx !== zoneIdx) },
        }));
      }
    }
  };

  const prepareCoursePayload = (): GolfUgcCourse => ({
    ...course,
    title: course.title.trim() || 'Custom Hole',
    author: course.author.trim() || playerName.trim() || 'Maker',
    level: {
      ...course.level,
      biome: course.biome,
      par: course.par,
    },
  });

  const handleCopyShareLink = async () => {
    const payload = prepareCoursePayload();
    if (!payload.verified) {
      setNotice('Sink your hole once with Test & Verify before copying a share link.');
      return;
    }
    onSaveCourse(payload);
    const shareUrl = buildGolfUgcShareUrl(payload);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setNotice(null);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setNotice('Could not copy automatically. Please check clipboard permissions.');
    }
  };

  const handleLoadNewCourse = () => {
    const fresh = createStarterGolfCourse(playerName);
    setCourse(fresh);
    setPendingPoint(null);
    setNotice(null);
  };

  const handleGenerateRandom = () => {
    const generated = generateRandomGolfCourse(playerName);
    setCourse(generated);
    setPendingPoint(null);
    setCopied(false);
    setNotice(`Generated "${generated.title}" — tweak or Test & Verify to share.`);
  };

  const handleClearObstacles = () => {
    updateCourseGeometry((prev) => ({
      ...prev,
      level: {
        ...prev.level,
        walls: [],
        rails: [],
        bumpers: [],
        zones: [],
        portals: [],
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-5 bg-slate-950/80 backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-4xl bg-[#0D1426] border border-white/10 rounded-3xl shadow-2xl max-h-[95dvh] flex flex-col overflow-hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-white truncate">
                Pocket Golf Course Maker
              </h2>
              <span
                className={`text-xs font-semibold font-mono-tabular whitespace-nowrap ${
                  course.verified ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {course.verified
                  ? `Verified${course.verifiedStrokes ? ` (${course.verifiedStrokes}p)` : ''}`
                  : 'Unverified'}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate">
              Design a hole, sink it once to verify solvability, and share a zero-server course link.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Course Maker"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
          {/* Interactive Course Canvas */}
          <div className="flex flex-col items-center gap-2.5">
            <div className="w-full max-w-[310px] rounded-2xl border-2 border-white/15 bg-[#060914] p-1.5 shadow-xl">
              <svg
                ref={svgRef}
                viewBox={`${bounds.x} ${bounds.y} ${bounds.w} ${bounds.h}`}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={(e) => {
                  const pt = clientToCourseCoords(e.clientX, e.clientY);
                  if (pt) setHoverPoint(pt);
                }}
                onPointerLeave={() => setHoverPoint(null)}
                className="w-full aspect-[372/492] rounded-xl touch-none select-none cursor-crosshair block"
                aria-label="Pocket Golf course editor canvas"
              >
                {/* Vertical turf bands */}
                {Array.from({ length: 10 }, (_, i) => {
                  const bandW = bounds.w / 10;
                  return (
                    <rect
                      key={i}
                      x={bounds.x + i * bandW}
                      y={bounds.y}
                      width={bandW + 0.5}
                      height={bounds.h}
                      fill={i % 2 === 0 ? activeBiomeStyle.turfA : activeBiomeStyle.turfB}
                    />
                  );
                })}

                {/* Zones (Sand & Boost) */}
                {course.level.zones.map((z, idx) =>
                  z.kind === 'sand' ? (
                    <g key={`z_${idx}`}>
                      <rect
                        x={z.x}
                        y={z.y}
                        width={z.w}
                        height={z.h}
                        rx={10}
                        fill="rgba(217, 179, 108, 0.28)"
                        stroke="rgba(251, 191, 36, 0.55)"
                        strokeWidth={2}
                      />
                      <text
                        x={z.x + z.w * 0.5}
                        y={z.y + z.h * 0.5 + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="#FDE68A"
                      >
                        SAND
                      </text>
                    </g>
                  ) : (
                    <g key={`z_${idx}`}>
                      <rect
                        x={z.x}
                        y={z.y}
                        width={z.w}
                        height={z.h}
                        rx={8}
                        fill="rgba(56, 189, 248, 0.2)"
                        stroke="rgba(56, 189, 248, 0.55)"
                        strokeWidth={2}
                      />
                      <polyline
                        points={`${z.x + z.w * 0.3},${z.y + z.h * 0.62} ${z.x + z.w * 0.5},${z.y + z.h * 0.38} ${z.x + z.w * 0.7},${z.y + z.h * 0.62}`}
                        fill="none"
                        stroke="#7DD3FC"
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </g>
                  )
                )}

                {/* Portals */}
                {course.level.portals.map((p, idx) => (
                  <g key={`p_${idx}`}>
                    <line
                      x1={p.ax}
                      y1={p.ay}
                      x2={p.bx}
                      y2={p.by}
                      stroke="rgba(167, 139, 250, 0.45)"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                    />
                    <circle cx={p.ax} cy={p.ay} r={p.r} fill="rgba(139, 92, 246, 0.28)" stroke="#C4B5FD" strokeWidth={2.5} />
                    <text x={p.ax} y={p.ay + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#F5F3FF">
                      A
                    </text>
                    <circle cx={p.bx} cy={p.by} r={p.r} fill="rgba(56, 189, 248, 0.26)" stroke="#7DD3FC" strokeWidth={2.5} />
                    <text x={p.bx} y={p.by + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#E0F2FE">
                      B
                    </text>
                  </g>
                ))}

                {/* Walls */}
                {course.level.walls.map((w, idx) => (
                  <g key={`w_${idx}`}>
                    <rect
                      x={w.x}
                      y={w.y}
                      width={w.w}
                      height={w.h}
                      rx={5}
                      fill="#1E293B"
                      stroke={w.moveRange ? '#F59E0B' : activeBiomeStyle.stroke}
                      strokeWidth={2.5}
                    />
                    {w.moveRange ? (
                      <line
                        x1={w.x + 12}
                        y1={w.y + w.h * 0.5}
                        x2={w.x + w.w - 12}
                        y2={w.y + w.h * 0.5}
                        stroke="#FCD34D"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                      />
                    ) : null}
                  </g>
                ))}

                {/* Angled Rails */}
                {course.level.rails.map((r, idx) => (
                  <g key={`r_${idx}`}>
                    <line
                      x1={r.x1}
                      y1={r.y1}
                      x2={r.x2}
                      y2={r.y2}
                      stroke="#38BDF8"
                      strokeWidth={6}
                      strokeLinecap="round"
                    />
                    <circle cx={r.x1} cy={r.y1} r={4} fill="#E0F2FE" />
                    <circle cx={r.x2} cy={r.y2} r={4} fill="#E0F2FE" />
                  </g>
                ))}

                {/* Bumpers */}
                {course.level.bumpers.map((b, idx) => (
                  <g key={`b_${idx}`}>
                    <circle cx={b.x} cy={b.y} r={b.r + 4} fill="none" stroke="rgba(251, 113, 133, 0.35)" strokeWidth={2} />
                    <circle cx={b.x} cy={b.y} r={b.r} fill="#F43F5E" stroke="#FFE4E6" strokeWidth={2.5} />
                    <circle cx={b.x} cy={b.y} r={b.r * 0.38} fill="#FFE4E6" />
                  </g>
                ))}

                {/* Pending 2-tap rail/portal preview */}
                {pendingPoint && (
                  <g>
                    {hoverPoint && (
                      <line
                        x1={pendingPoint.x}
                        y1={pendingPoint.y}
                        x2={hoverPoint.x}
                        y2={hoverPoint.y}
                        stroke={pendingPoint.forTool === 'rail' ? '#38BDF8' : '#C4B5FD'}
                        strokeWidth={3}
                        strokeDasharray="5 5"
                      />
                    )}
                    <circle
                      cx={pendingPoint.x}
                      cy={pendingPoint.y}
                      r={7}
                      fill={pendingPoint.forTool === 'rail' ? '#38BDF8' : '#A78BFA'}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                  </g>
                )}

                {/* Cup + Flag */}
                <g>
                  <circle
                    cx={course.level.cup.x}
                    cy={course.level.cup.y}
                    r={course.level.cup.r + 7}
                    fill="none"
                    stroke="rgba(52, 211, 153, 0.35)"
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                  />
                  <circle
                    cx={course.level.cup.x}
                    cy={course.level.cup.y}
                    r={course.level.cup.r}
                    fill="#030712"
                    stroke="#34D399"
                    strokeWidth={2.5}
                  />
                  <line
                    x1={course.level.cup.x}
                    y1={course.level.cup.y}
                    x2={course.level.cup.x}
                    y2={course.level.cup.y - 26}
                    stroke="#E2E8F0"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${course.level.cup.x},${course.level.cup.y - 26} ${course.level.cup.x + 18},${course.level.cup.y - 20} ${course.level.cup.x},${course.level.cup.y - 14}`}
                    fill="#FB7185"
                  />
                </g>

                {/* Tee + Ball */}
                <g>
                  <circle
                    cx={course.level.tee.x}
                    cy={course.level.tee.y}
                    r={14}
                    fill="rgba(255,255,255,0.08)"
                    stroke="rgba(248, 250, 252, 0.4)"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={course.level.tee.x}
                    cy={course.level.tee.y}
                    r={9.5}
                    fill="#F8FAFC"
                    stroke="#CBD5E1"
                    strokeWidth={2}
                  />
                  <text
                    x={course.level.tee.x}
                    y={course.level.tee.y + 24}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill="#CBD5E1"
                  >
                    TEE
                  </text>
                </g>
              </svg>
            </div>

            <div className="w-full max-w-[310px] flex items-center justify-between text-xs text-slate-400 font-mono-tabular px-1">
              <span>Walls {course.level.walls.length}/{MAX_WALLS}</span>
              <span>Rails {course.level.rails.length}/{MAX_RAILS}</span>
              <span>Bumpers {course.level.bumpers.length}/{MAX_BUMPERS}</span>
              <span>Portals {course.level.portals.length}/{MAX_PORTALS}</span>
            </div>
          </div>

          {/* Controls, Tools, Verify & Library */}
          <div className="space-y-4">
            {/* Title, Biome & Par */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Course Title</span>
                <input
                  type="text"
                  maxLength={28}
                  value={course.title}
                  onChange={(e) => setCourse((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="Neon Bank Alley"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
                />
              </label>

              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-400 block">Par Target</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[2, 3, 4].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => updateCourseGeometry((prev) => ({ ...prev, par: p, level: { ...prev.level, par: p } }))}
                      className={`min-h-[44px] rounded-xl text-sm font-semibold font-mono-tabular transition-colors cursor-pointer ${
                        course.par === p
                          ? 'bg-teal-400 text-slate-950 font-bold'
                          : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                      }`}
                    >
                      Par {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Biome Selector */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-slate-400 block">Stage Biome</span>
              <div className="grid grid-cols-4 gap-1.5">
                {BIOME_OPTIONS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() =>
                      updateCourseGeometry((prev) => ({
                        ...prev,
                        biome: b.id,
                        level: { ...prev.level, biome: b.id },
                      }))
                    }
                    className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      course.biome === b.id
                        ? 'bg-sky-400 text-slate-950 font-bold'
                        : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Placement Tool Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">Placement Tool</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGenerateRandom}
                    className="min-h-[32px] px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-xs font-semibold text-indigo-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <Dices className="w-3.5 h-3.5" />
                    <span>Auto-Generate</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearObstacles}
                    className="min-h-[32px] px-2 rounded-lg text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Clear Obstacles</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {TOOL_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectTool(opt.id)}
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      tool === opt.id
                        ? opt.id === 'erase'
                          ? 'bg-rose-500 text-white font-bold'
                          : 'bg-amber-400 text-slate-950 font-bold'
                        : 'bg-slate-900 text-slate-200 border border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {tool === 'wall' && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {(
                    [
                      { id: 'horiz', label: 'H-Bar' },
                      { id: 'vert', label: 'V-Bar' },
                      { id: 'moving', label: 'Moving Gate' },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setWallVariant(v.id)}
                      className={`min-h-[40px] px-2 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        wallVariant === v.id
                          ? 'bg-teal-400/20 text-teal-300 border border-teal-400/50'
                          : 'bg-slate-900/60 text-slate-400 border border-white/5 hover:text-slate-200'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {notice && (
              <p className="text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5">
                {notice}
              </p>
            )}

            {/* Primary Actions: Test & Verify, Play, Share */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const payload = prepareCoursePayload();
                  onSaveCourse(payload);
                  onTestVerify(payload);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{course.verified ? 'Re-Verify' : 'Test & Verify'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const payload = prepareCoursePayload();
                  onSaveCourse(payload);
                  onPlayCourse(payload);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Play Solo</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  course.verified
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer'
                    : 'bg-slate-900 text-slate-400 border border-white/10 hover:bg-slate-800 cursor-pointer'
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Copied Link</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 shrink-0" />
                    <span>Copy Share Link</span>
                  </>
                )}
              </button>
            </div>

            {/* Saved Local Courses Library */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Layers className="w-3.5 h-3.5 text-teal-400" />
                  <span>My Saved Courses ({myCourses.length})</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const saved = prepareCoursePayload();
                      onSaveCourse(saved);
                      setNotice('Saved draft to My Courses.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadNewCourse}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Hole</span>
                  </button>
                </div>
              </div>

              {myCourses.length > 0 ? (
                <div className="max-h-36 overflow-y-auto divide-y divide-white/10 rounded-xl bg-slate-950/60 border border-white/10">
                  {myCourses.map((saved) => {
                    const isCurrent = saved.id === course.id;
                    return (
                      <div
                        key={saved.id}
                        className={`px-3 py-2 flex items-center justify-between gap-2 ${
                          isCurrent ? 'bg-teal-500/10' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setCourse({
                              ...saved,
                              level: JSON.parse(JSON.stringify(saved.level)),
                            });
                            setPendingPoint(null);
                            setNotice(null);
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                            <Flag className="w-3 h-3 text-teal-400 shrink-0" />
                            <span className="truncate">{saved.title}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-tabular">
                            Par {saved.par}
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            {saved.verified ? 'Verified' : 'Draft'}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteCourse(saved.id)}
                          aria-label={`Delete ${saved.title}`}
                          className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="px-3.5 py-3 rounded-xl bg-slate-950/50 border border-white/5 text-xs text-slate-400 flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span>Save drafts or verify holes to build your personal Pocket Golf course library.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

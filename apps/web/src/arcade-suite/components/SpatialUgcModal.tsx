import { Check, Copy, Dices, Eraser, Layers, Pencil, Plus, Play, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { PointerEvent, useMemo, useState } from 'react';
import {
  ArcadeUgcCreation,
  buildArcadeUgcShareUrl,
  CarromUgcData,
  computeConvexHull,
  createStarterUgc,
  generateRandomUgc,
  generateUgcId,
  getUgcStudioMeta,
  HordeUgcData,
  OrbitUgcData,
  RicochetUgcData,
  SliceUgcData,
} from '../game/arcadeUgc';
import { HordeBiome } from '../game/levelGenerator';
import { PlanetKind } from '../game/types';

type SpatialGameId = 'ricochet' | 'horde' | 'carrom' | 'orbit' | 'slice';

interface SpatialUgcModalProps {
  game: SpatialGameId;
  initialCreation: ArcadeUgcCreation<SpatialGameId>;
  myCreations: ArcadeUgcCreation[];
  playerName: string;
  onClose: () => void;
  onSaveCreation: (creation: ArcadeUgcCreation) => void;
  onTestVerify: (creation: ArcadeUgcCreation) => void;
  onPlayCreation: (creation: ArcadeUgcCreation) => void;
  onDeleteCreation: (id: string) => void;
}

const HORDE_BIOMES: Array<{ id: HordeBiome; label: string; floor: string }> = [
  { id: 'orbital_dock', label: 'Orbital Dock', floor: '#0B1222' },
  { id: 'nebula_rift', label: 'Nebula Rift', floor: '#130D28' },
  { id: 'magma_core', label: 'Magma Forge', floor: '#200D11' },
  { id: 'cryo_sector', label: 'Cryo Vault', floor: '#091A26' },
];

const PLANET_KINDS: Array<{ id: PlanetKind; label: string; color: string }> = [
  { id: 'anchor', label: 'Anchor', color: '#38BDF8' },
  { id: 'spinner', label: 'Spinner', color: '#A78BFA' },
  { id: 'drifter', label: 'Drifter', color: '#F472B6' },
  { id: 'unstable', label: 'Unstable', color: '#FB7185' },
  { id: 'booster', label: 'Booster', color: '#FACC15' },
];

const SLICE_PRESETS: Array<{ name: string; verts: Array<{ x: number; y: number }> }> = [
  {
    name: 'Crafted Hexagon',
    verts: [
      { x: -68, y: -52 },
      { x: 48, y: -74 },
      { x: 96, y: -8 },
      { x: 72, y: 74 },
      { x: -34, y: 84 },
      { x: -94, y: 20 },
    ],
  },
  {
    name: 'Ruby Kite',
    verts: [
      { x: 0, y: -102 },
      { x: 88, y: -18 },
      { x: 0, y: 102 },
      { x: -88, y: -18 },
    ],
  },
  {
    name: 'Anvil Slab',
    verts: [
      { x: -95, y: -54 },
      { x: 95, y: -54 },
      { x: 64, y: 68 },
      { x: -78, y: 68 },
    ],
  },
  {
    name: 'Starship Wedge',
    verts: [
      { x: 0, y: -105 },
      { x: 92, y: 42 },
      { x: 34, y: 90 },
      { x: -34, y: 90 },
      { x: -92, y: 42 },
    ],
  },
];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function SpatialUgcModal({
  game,
  initialCreation,
  myCreations,
  playerName,
  onClose,
  onSaveCreation,
  onTestVerify,
  onPlayCreation,
  onDeleteCreation,
}: SpatialUgcModalProps) {
  const [creation, setCreation] = useState<ArcadeUgcCreation<SpatialGameId>>(() => ({
    ...initialCreation,
    data: JSON.parse(JSON.stringify(initialCreation.data)),
  }));
  const [tool, setTool] = useState<string>(() => {
    if (game === 'ricochet') return 'bot';
    if (game === 'horde') return 'pillar';
    if (game === 'carrom') return 'white';
    if (game === 'orbit') return 'add';
    return 'add';
  });
  const [selectedPlanetIdx, setSelectedPlanetIdx] = useState<number>(1);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const meta = useMemo(() => getUgcStudioMeta(game), [game]);
  const gameLibrary = useMemo(
    () => myCreations.filter((item): item is ArcadeUgcCreation<SpatialGameId> => item.game === game),
    [myCreations, game]
  );

  const svgViewBox = useMemo(() => {
    if (game === 'ricochet') return '0 0 420 640';
    if (game === 'horde') return '-480 -480 960 960';
    if (game === 'carrom') return '28 96 364 364';
    if (game === 'orbit') return '-220 -1160 440 1280';
    return '-145 -145 290 290';
  }, [game]);

  const toCanvasCoords = (e: PointerEvent<SVGSVGElement>): { x: number; y: number } => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const parts = svgViewBox.split(' ').map(Number);
    const [vx, vy, vw, vh] = parts;
    const x = vx + ((e.clientX - rect.left) / Math.max(1, rect.width)) * vw;
    const y = vy + ((e.clientY - rect.top) / Math.max(1, rect.height)) * vh;
    return { x: Math.round(x), y: Math.round(y) };
  };

  const mutateData = (updater: (prev: ArcadeUgcCreation<SpatialGameId>) => ArcadeUgcCreation<SpatialGameId>) => {
    setCreation((prev) => {
      const next = updater(prev);
      return {
        ...next,
        verified: false,
        verifiedMetric: undefined,
      };
    });
    setCopied(false);
    setNotice(null);
  };

  const preparePayload = (): ArcadeUgcCreation<SpatialGameId> => {
    const cleanTitle = creation.title.trim().slice(0, 28) || meta.studioTitle;
    return {
      ...creation,
      title: cleanTitle,
      author: creation.author || playerName,
      data: JSON.parse(JSON.stringify(creation.data)),
    };
  };

  const handleCopyShareLink = async () => {
    const payload = preparePayload();
    onSaveCreation(payload);
    const url = buildArcadeUgcShareUrl(payload);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setNotice(
        payload.verified
          ? 'Verified share link copied!'
          : 'Draft link copied! Run Test & Verify to stamp a Verified badge.'
      );
      window.setTimeout(() => setCopied(false), 2600);
    } catch {
      setNotice('Clipboard blocked — save and share from browser address bar.');
    }
  };

  const handleCreateNew = () => {
    const fresh = createStarterUgc(game, playerName);
    setCreation(fresh);
    setSelectedPlanetIdx(1);
    setCopied(false);
    setNotice('Started a new editable template.');
  };

  const handleGenerateRandom = () => {
    const generated = generateRandomUgc(game, playerName);
    setCreation(generated);
    setSelectedPlanetIdx(1);
    setCopied(false);
    setNotice(`Generated "${generated.title}" — tweak or Test & Verify to share.`);
  };

  const handleCanvasPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const pt = toCanvasCoords(e);

    if (game === 'ricochet') {
      const data = creation.data as RicochetUgcData;
      if (tool === 'erase') {
        const hitTarget = data.targets.findIndex((t) => Math.hypot(t.x - pt.x, t.y - pt.y) <= t.r + 14);
        if (hitTarget >= 0) {
          if (data.targets.filter((t) => t.kind !== 'barrel').length <= 1 && data.targets[hitTarget].kind !== 'barrel') {
            setNotice('Keep at least 1 enemy bot target.');
            return;
          }
          mutateData((prev) => {
            const d = prev.data as RicochetUgcData;
            return { ...prev, data: { ...d, targets: d.targets.filter((_, idx) => idx !== hitTarget) } };
          });
          return;
        }
        const hitWall = data.walls.findIndex(
          (w) => pt.x >= w.x - 10 && pt.x <= w.x + w.w + 10 && pt.y >= w.y - 10 && pt.y <= w.y + w.h + 10
        );
        if (hitWall >= 0) {
          mutateData((prev) => {
            const d = prev.data as RicochetUgcData;
            return { ...prev, data: { ...d, walls: d.walls.filter((_, idx) => idx !== hitWall) } };
          });
        }
        return;
      }

      if (tool === 'emitter') {
        const nextX = clamp(pt.x, 56, 364);
        mutateData((prev) => ({
          ...prev,
          data: { ...(prev.data as RicochetUgcData), emitterX: nextX },
        }));
        return;
      }

      const cx = clamp(pt.x, 44, 376);
      const cy = clamp(pt.y, 110, 480);

      if (tool === 'steel' || tool === 'glass') {
        if (data.walls.length >= 10) {
          setNotice('Maximum 10 walls per puzzle.');
          return;
        }
        const w = tool === 'steel' ? 120 : 88;
        const h = tool === 'steel' ? 18 : 14;
        const wx = clamp(cx - w / 2, 26, 394 - w);
        const wy = clamp(cy - h / 2, 108, 490 - h);
        mutateData((prev) => {
          const d = prev.data as RicochetUgcData;
          return { ...prev, data: { ...d, walls: [...d.walls, { x: wx, y: wy, w, h, kind: tool }] } };
        });
        return;
      }

      if (data.targets.length >= 10) {
        setNotice('Maximum 10 targets per puzzle.');
        return;
      }
      const kind = tool as 'bot' | 'armored' | 'barrel';
      const r = kind === 'barrel' ? 16 : kind === 'armored' ? 20 : 18;
      mutateData((prev) => {
        const d = prev.data as RicochetUgcData;
        return { ...prev, data: { ...d, targets: [...d.targets, { x: cx, y: cy, r, kind }] } };
      });
      return;
    }

    if (game === 'horde') {
      const data = creation.data as HordeUgcData;
      if (tool === 'erase') {
        const hitIdx = data.obstacles.findIndex((o) => Math.hypot(o.x - pt.x, o.y - pt.y) <= o.r + 18);
        if (hitIdx >= 0) {
          mutateData((prev) => {
            const d = prev.data as HordeUgcData;
            return { ...prev, data: { ...d, obstacles: d.obstacles.filter((_, i) => i !== hitIdx) } };
          });
        }
        return;
      }

      if (Math.hypot(pt.x, pt.y) < 70) {
        setNotice('Keep the center spawn zone (radius 70) clear.');
        return;
      }
      if (Math.hypot(pt.x, pt.y) > 410) {
        setNotice('Place pillars and beacons inside the arena ring.');
        return;
      }
      if (data.obstacles.length >= 14) {
        setNotice('Maximum 14 arena objects allowed.');
        return;
      }
      const kind = tool === 'beacon' ? 'beacon' : 'pillar';
      const r = kind === 'beacon' ? 18 : 24;
      mutateData((prev) => {
        const d = prev.data as HordeUgcData;
        return { ...prev, data: { ...d, obstacles: [...d.obstacles, { x: pt.x, y: pt.y, r, kind }] } };
      });
      return;
    }

    if (game === 'carrom') {
      const data = creation.data as CarromUgcData;
      if (tool === 'erase') {
        const hitIdx = data.discs.findIndex((d) => Math.hypot(d.x - pt.x, d.y - pt.y) <= 20);
        if (hitIdx >= 0) {
          if (data.discs.filter((d) => d.kind === 'white').length <= 1 && data.discs[hitIdx].kind === 'white') {
            setNotice('Keep at least 1 White piece to pocket.');
            return;
          }
          mutateData((prev) => {
            const d = prev.data as CarromUgcData;
            return { ...prev, data: { ...d, discs: d.discs.filter((_, i) => i !== hitIdx) } };
          });
        }
        return;
      }

      const cx = clamp(pt.x, 86, 334);
      const cy = clamp(pt.y, 154, 344);
      const overlaps = data.discs.some((d) => Math.hypot(d.x - cx, d.y - cy) < 22);
      if (overlaps) {
        setNotice('Pieces cannot overlap—pick an open spot on the board.');
        return;
      }
      if (tool === 'queen') {
        mutateData((prev) => {
          const d = prev.data as CarromUgcData;
          const withoutQueen = d.discs.filter((disc) => disc.kind !== 'queen');
          return { ...prev, data: { ...d, discs: [...withoutQueen, { kind: 'queen', x: cx, y: cy }] } };
        });
        return;
      }
      if (data.discs.length >= 18) {
        setNotice('Maximum 18 coins per trickshot.');
        return;
      }
      mutateData((prev) => {
        const d = prev.data as CarromUgcData;
        return {
          ...prev,
          data: { ...d, discs: [...d.discs, { kind: tool === 'dark' ? 'dark' : 'white', x: cx, y: cy }] },
        };
      });
      return;
    }

    if (game === 'orbit') {
      const data = creation.data as OrbitUgcData;
      const hitIdx = data.planets.findIndex((p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= p.orbitRadius + 14);
      if (tool === 'erase') {
        if (hitIdx <= 0) {
          if (hitIdx === 0) setNotice('Launch planet #1 cannot be removed.');
          return;
        }
        if (data.planets.length <= 4) {
          setNotice('Keep at least 4 planets in your constellation.');
          return;
        }
        mutateData((prev) => {
          const d = prev.data as OrbitUgcData;
          const filtered = d.planets.filter((_, idx) => idx !== hitIdx);
          return { ...prev, data: { planets: filtered } };
        });
        setSelectedPlanetIdx((idx) => Math.max(0, Math.min(idx, data.planets.length - 2)));
        return;
      }

      if (hitIdx >= 0) {
        setSelectedPlanetIdx(hitIdx);
        return;
      }

      if (data.planets.length >= 12) {
        setNotice('Maximum 12 planets per constellation.');
        return;
      }

      const px = clamp(pt.x, -150, 150);
      const py = clamp(pt.y, -1100, -90);
      mutateData((prev) => {
        const d = prev.data as OrbitUgcData;
        const nextPlanets = [
          ...d.planets,
          {
            x: px,
            y: py,
            kind: 'anchor' as PlanetKind,
            orbitRadius: 46,
            dir: (d.planets.length % 2 === 0 ? 1 : -1) as 1 | -1,
          },
        ].sort((a, b) => b.y - a.y);
        return { ...prev, data: { planets: nextPlanets } };
      });
      return;
    }

    if (game === 'slice') {
      const data = creation.data as SliceUgcData;
      if (tool === 'erase') {
        const hitIdx = data.vertices.findIndex((v) => Math.hypot(v.x - pt.x, v.y - pt.y) <= 18);
        if (hitIdx >= 0) {
          if (data.vertices.length <= 3) {
            setNotice('A convex polygon requires at least 3 vertices.');
            return;
          }
          const nextVerts = computeConvexHull(data.vertices.filter((_, idx) => idx !== hitIdx));
          if (nextVerts.length < 3) {
            setNotice('Polygon needs at least 3 distinct corners.');
            return;
          }
          mutateData((prev) => ({
            ...prev,
            data: { ...(prev.data as SliceUgcData), vertices: nextVerts },
          }));
        }
        return;
      }

      if (data.vertices.length >= 10) {
        setNotice('Maximum 10 hull vertices per shape.');
        return;
      }
      const vx = clamp(pt.x, -112, 112);
      const vy = clamp(pt.y, -112, 112);
      const nextVerts = computeConvexHull([...data.vertices, { x: vx, y: vy }]);
      mutateData((prev) => ({
        ...prev,
        data: { ...(prev.data as SliceUgcData), vertices: nextVerts },
      }));
    }
  };

  const renderCanvas = () => {
    if (game === 'ricochet') {
      const d = creation.data as RicochetUgcData;
      return (
        <>
          <rect x="0" y="0" width="420" height="640" fill="#070B19" />
          <rect x="20" y="96" width="380" height="474" rx="16" fill="#0D1426" stroke="rgba(148,163,184,0.35)" strokeWidth="3" />
          {d.walls.map((w, i) => (
            <rect
              key={`rw_${i}`}
              x={w.x}
              y={w.y}
              width={w.w}
              height={w.h}
              rx="4"
              fill={w.kind === 'steel' ? '#475569' : 'rgba(56,189,248,0.28)'}
              stroke={w.kind === 'steel' ? '#94A3B8' : '#7DD3FC'}
              strokeWidth="2"
            />
          ))}
          {d.targets.map((t, i) => (
            <g key={`rt_${i}`}>
              <circle
                cx={t.x}
                cy={t.y}
                r={t.r}
                fill={t.kind === 'barrel' ? '#F97316' : t.kind === 'armored' ? '#A855F7' : '#FB7185'}
                stroke="#F8FAFC"
                strokeWidth="2"
              />
              <text x={t.x} y={t.y + 4} textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF">
                {t.kind === 'barrel' ? 'TNT' : t.kind === 'armored' ? '2HP' : 'BOT'}
              </text>
            </g>
          ))}
          <g>
            <circle cx={d.emitterX} cy={546} r="14" fill="#10B981" stroke="#D1FAE5" strokeWidth="2.5" />
            <text x={d.emitterX} y={584} textAnchor="middle" fontSize="11" fontWeight="700" fill="#6EE7B7">
              EMITTER
            </text>
          </g>
        </>
      );
    }

    if (game === 'horde') {
      const d = creation.data as HordeUgcData;
      const biomeColor = HORDE_BIOMES.find((b) => b.id === d.biome)?.floor ?? '#0B1222';
      return (
        <>
          <rect x="-480" y="-480" width="960" height="960" fill="#060914" />
          <circle cx="0" cy="0" r="460" fill={biomeColor} stroke="rgba(56,189,248,0.4)" strokeWidth="6" />
          <circle cx="0" cy="0" r="70" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.35)" strokeWidth="2" strokeDasharray="10 8" />
          <circle cx="0" cy="0" r="14" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="3" />
          <text x="0" y="34" textAnchor="middle" fontSize="22" fontWeight="800" fill="#FDE68A">
            SPAWN
          </text>
          {d.obstacles.map((o, i) => (
            <g key={`ho_${i}`}>
              <circle
                cx={o.x}
                cy={o.y}
                r={o.r}
                fill={o.kind === 'beacon' ? 'rgba(56,189,248,0.32)' : '#475569'}
                stroke={o.kind === 'beacon' ? '#38BDF8' : '#CBD5E1'}
                strokeWidth="3"
              />
              <text x={o.x} y={o.y + 7} textAnchor="middle" fontSize="18" fontWeight="800" fill="#FFFFFF">
                {o.kind === 'beacon' ? '⚡' : '■'}
              </text>
            </g>
          ))}
        </>
      );
    }

    if (game === 'carrom') {
      const d = creation.data as CarromUgcData;
      return (
        <>
          <rect x="28" y="96" width="364" height="364" rx="18" fill="#6B3B25" />
          <rect x="50" y="118" width="320" height="320" rx="8" fill="#DFC391" stroke="#452110" strokeWidth="3" />
          {[
            { x: 66, y: 134 },
            { x: 354, y: 134 },
            { x: 66, y: 402 },
            { x: 354, y: 402 },
          ].map((p, idx) => (
            <circle key={`cp_${idx}`} cx={p.x} cy={p.y} r="17" fill="#0B0F19" stroke="#92400E" strokeWidth="2" />
          ))}
          <circle cx="210" cy="278" r="46" fill="none" stroke="rgba(180,83,9,0.45)" strokeWidth="2" />
          <circle cx="210" cy="278" r="14" fill="none" stroke="#E11D48" strokeWidth="2" />
          <line x1="88" y1="396" x2="332" y2="396" stroke="#B45309" strokeWidth="2.5" strokeDasharray="6 5" />
          <circle cx="210" cy="396" r="14" fill="#FFFDF7" stroke="#F59E0B" strokeWidth="3" />
          {d.discs.map((disc, idx) => (
            <circle
              key={`cd_${idx}`}
              cx={disc.x}
              cy={disc.y}
              r="10.5"
              fill={disc.kind === 'queen' ? '#E11D48' : disc.kind === 'white' ? '#FFFBEB' : '#1E293B'}
              stroke={disc.kind === 'queen' ? '#FDA4AF' : disc.kind === 'white' ? '#D97706' : '#64748B'}
              strokeWidth="2.2"
            />
          ))}
        </>
      );
    }

    if (game === 'orbit') {
      const d = creation.data as OrbitUgcData;
      return (
        <>
          <rect x="-220" y="-1160" width="440" height="1280" fill="#060914" />
          {d.planets.map((p, idx) => {
            const next = d.planets[idx + 1];
            if (!next) return null;
            return (
              <line
                key={`ol_${idx}`}
                x1={p.x}
                y1={p.y}
                x2={next.x}
                y2={next.y}
                stroke="rgba(56,189,248,0.28)"
                strokeWidth="3"
                strokeDasharray="10 10"
              />
            );
          })}
          {d.planets.map((p, idx) => {
            const color = PLANET_KINDS.find((k) => k.id === p.kind)?.color ?? '#38BDF8';
            const selected = idx === selectedPlanetIdx;
            const isGoal = idx === d.planets.length - 1;
            return (
              <g key={`op_${idx}`}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={p.orbitRadius}
                  fill="none"
                  stroke={selected ? '#FACC15' : color}
                  strokeWidth={selected ? '3.5' : '2'}
                  strokeDasharray="6 6"
                />
                <circle cx={p.x} cy={p.y} r="18" fill={color} stroke={isGoal ? '#34D399' : '#FFFFFF'} strokeWidth={isGoal ? '4' : '2'} />
                <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#060914">
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </>
      );
    }

    const d = creation.data as SliceUgcData;
    const ptsAttr = d.vertices.map((v) => `${v.x},${v.y}`).join(' ');
    return (
      <>
        <rect x="-145" y="-145" width="290" height="290" fill="#070B19" />
        <circle cx="0" cy="0" r="112" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="1.5" strokeDasharray="4 4" />
        <line x1="-130" y1="0" x2="130" y2="0" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
        <line x1="0" y1="-130" x2="0" y2="130" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
        <polygon points={ptsAttr} fill="rgba(56,189,248,0.24)" stroke="#38BDF8" strokeWidth="3" strokeLinejoin="round" />
        {d.vertices.map((v, i) => (
          <circle key={`sv_${i}`} cx={v.x} cy={v.y} r="5.5" fill="#FACC15" stroke="#0F172A" strokeWidth="1.5" />
        ))}
      </>
    );
  };

  const renderToolPalette = () => {
    let options: Array<{ id: string; label: string }> = [];
    if (game === 'ricochet') {
      options = [
        { id: 'bot', label: 'Bot (1 HP)' },
        { id: 'armored', label: 'Armored (2 HP)' },
        { id: 'barrel', label: 'TNT Barrel' },
        { id: 'steel', label: 'Steel Wall' },
        { id: 'glass', label: 'Glass Pane' },
        { id: 'emitter', label: 'Move Emitter' },
        { id: 'erase', label: 'Erase' },
      ];
    } else if (game === 'horde') {
      options = [
        { id: 'pillar', label: 'Cover Pillar' },
        { id: 'beacon', label: 'Fire Beacon' },
        { id: 'erase', label: 'Erase' },
      ];
    } else if (game === 'carrom') {
      options = [
        { id: 'white', label: 'White Coin' },
        { id: 'dark', label: 'Dark Coin' },
        { id: 'queen', label: 'Red Queen' },
        { id: 'erase', label: 'Erase' },
      ];
    } else if (game === 'orbit') {
      options = [
        { id: 'add', label: 'Place / Select Planet' },
        { id: 'erase', label: 'Delete Planet' },
      ];
    } else {
      options = [
        { id: 'add', label: 'Add Corner Vertex' },
        { id: 'erase', label: 'Remove Vertex' },
      ];
    }

    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTool(opt.id)}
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
    );
  };

  const renderGameControls = () => {
    if (game === 'ricochet') {
      const d = creation.data as RicochetUgcData;
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Shot Budget</span>
            <span className="font-mono-tabular font-bold text-emerald-300">{d.maxShots} shots</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={d.maxShots}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as RicochetUgcData), maxShots: Number(e.target.value) },
              }))
            }
            className="w-full accent-emerald-400 cursor-pointer"
          />
        </div>
      );
    }

    if (game === 'horde') {
      const d = creation.data as HordeUgcData;
      return (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {HORDE_BIOMES.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() =>
                  mutateData((prev) => ({ ...prev, data: { ...(prev.data as HordeUgcData), biome: b.id } }))
                }
                className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  d.biome === b.id
                    ? 'bg-sky-400 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <div className="flex justify-between text-xs text-slate-300">
                <span>Kill Quota</span>
                <span className="font-mono-tabular font-bold text-sky-300">{d.targetKills}</span>
              </div>
              <input
                type="range"
                min={10}
                max={40}
                step={2}
                value={d.targetKills}
                onChange={(e) =>
                  mutateData((prev) => ({
                    ...prev,
                    data: { ...(prev.data as HordeUgcData), targetKills: Number(e.target.value) },
                  }))
                }
                className="w-full accent-sky-400 cursor-pointer"
              />
            </label>

            <button
              type="button"
              onClick={() =>
                mutateData((prev) => ({
                  ...prev,
                  data: { ...(prev.data as HordeUgcData), hasBoss: !(prev.data as HordeUgcData).hasBoss },
                }))
              }
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                d.hasBoss
                  ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                  : 'bg-slate-900 border-white/10 text-slate-400'
              }`}
            >
              {d.hasBoss ? 'Sector Boss Enabled' : 'No Sector Boss'}
            </button>
          </div>
        </div>
      );
    }

    if (game === 'carrom') {
      const d = creation.data as CarromUgcData;
      return (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Striker Flicks Allowed</span>
            <span className="font-mono-tabular font-bold text-amber-300">{d.maxShots} shots</span>
          </div>
          <input
            type="range"
            min={2}
            max={12}
            step={1}
            value={d.maxShots}
            onChange={(e) =>
              mutateData((prev) => ({
                ...prev,
                data: { ...(prev.data as CarromUgcData), maxShots: Number(e.target.value) },
              }))
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>
      );
    }

    if (game === 'orbit') {
      const d = creation.data as OrbitUgcData;
      const safeIdx = clamp(selectedPlanetIdx, 0, Math.max(0, d.planets.length - 1));
      const planet = d.planets[safeIdx];
      if (!planet) return null;

      return (
        <div className="p-3 rounded-2xl bg-slate-900/70 border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
            <span>Selected Planet #{safeIdx + 1}</span>
            <button
              type="button"
              onClick={() =>
                mutateData((prev) => {
                  const od = prev.data as OrbitUgcData;
                  const next = od.planets.map((p, i) =>
                    i === safeIdx ? { ...p, dir: (p.dir === 1 ? -1 : 1) as 1 | -1 } : p
                  );
                  return { ...prev, data: { planets: next } };
                })
              }
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs cursor-pointer"
            >
              Spin: {planet.dir === 1 ? 'CW ↻' : 'CCW ↺'}
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1">
            {PLANET_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() =>
                  mutateData((prev) => {
                    const od = prev.data as OrbitUgcData;
                    const next = od.planets.map((p, i) => (i === safeIdx ? { ...p, kind: k.id } : p));
                    return { ...prev, data: { planets: next } };
                  })
                }
                className={`min-h-[36px] px-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  planet.kind === k.id
                    ? 'bg-sky-400 text-slate-950 font-bold'
                    : 'bg-slate-950 text-slate-300 border border-white/10'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Orbit Ring Radius</span>
              <span className="font-mono-tabular text-sky-300">{planet.orbitRadius}px</span>
            </div>
            <input
              type="range"
              min={36}
              max={64}
              step={2}
              value={planet.orbitRadius}
              onChange={(e) => {
                const val = Number(e.target.value);
                mutateData((prev) => {
                  const od = prev.data as OrbitUgcData;
                  const next = od.planets.map((p, i) => (i === safeIdx ? { ...p, orbitRadius: val } : p));
                  return { ...prev, data: { planets: next } };
                });
              }}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
        </div>
      );
    }

    const d = creation.data as SliceUgcData;
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {SLICE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() =>
                mutateData((prev) => ({
                  ...prev,
                  data: {
                    ...(prev.data as SliceUgcData),
                    shapeName: preset.name,
                    vertices: preset.verts.map((v) => ({ ...v })),
                  },
                }))
              }
              className="min-h-[38px] px-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Target Slice %</span>
              <span className="font-mono-tabular font-bold text-cyan-300">{d.targetPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={80}
              step={5}
              value={d.targetPct}
              onChange={(e) =>
                mutateData((prev) => ({
                  ...prev,
                  data: { ...(prev.data as SliceUgcData), targetPct: Number(e.target.value) },
                }))
              }
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </label>

          <label className="space-y-1 block">
            <div className="flex justify-between text-xs text-slate-300">
              <span>Spin Speed</span>
              <span className="font-mono-tabular font-bold text-amber-300">{d.rotSpeed.toFixed(2)} rad/s</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.05}
              value={d.rotSpeed}
              onChange={(e) =>
                mutateData((prev) => ({
                  ...prev,
                  data: { ...(prev.data as SliceUgcData), rotSpeed: Number(e.target.value) },
                }))
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-4xl my-auto bg-[#0D1426] border border-white/10 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-400">
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>{meta.badge}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className={creation.verified ? 'text-emerald-400' : 'text-amber-300'}>
                {creation.verified
                  ? `Verified (${creation.verifiedMetric ?? ''} ${meta.metricLabel})`
                  : 'Unverified Draft'}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
              {meta.studioTitle}
            </h2>
            <p className="text-xs text-slate-400">{meta.verifyRule}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-5 items-start">
          {/* Interactive Blueprint Canvas */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-full max-w-[310px] rounded-2xl overflow-hidden border border-white/15 bg-slate-950 shadow-inner">
              <svg
                viewBox={svgViewBox}
                onPointerDown={handleCanvasPointerDown}
                className={`w-full block touch-none select-none ${
                  game === 'horde' || game === 'carrom' || game === 'slice' ? 'aspect-square' : 'aspect-[420/560]'
                } cursor-crosshair`}
              >
                {renderCanvas()}
              </svg>
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Tap inside the blueprint to place or edit items.
            </p>
          </div>

          {/* Controls, Actions, Library */}
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-400">Creation Title</span>
              <input
                type="text"
                maxLength={28}
                value={creation.title}
                onChange={(e) => setCreation((prev) => ({ ...prev, title: e.target.value }))}
                placeholder={meta.studioTitle}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-900 border border-white/10 text-sm text-white focus:outline-none focus:border-teal-400"
              />
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">Blueprint Tool</span>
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
                    onClick={() => {
                      const fresh = createStarterUgc(game, playerName);
                      mutateData((prev) => ({ ...prev, data: fresh.data }));
                      setNotice('Reset layout to starter template.');
                    }}
                    className="min-h-[32px] px-2 rounded-lg text-xs font-medium text-rose-300 hover:text-rose-200 hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Reset Layout</span>
                  </button>
                </div>
              </div>
              {renderToolPalette()}
            </div>

            {renderGameControls()}

            {notice && (
              <p className="text-xs font-medium text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-2.5">
                {notice}
              </p>
            )}

            {/* Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const payload = preparePayload();
                  onSaveCreation(payload);
                  onTestVerify(payload);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-teal-400 hover:bg-teal-300 text-slate-950 font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{creation.verified ? 'Re-Verify' : 'Test & Verify'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const payload = preparePayload();
                  onSaveCreation(payload);
                  onPlayCreation(payload);
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Play Solo</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  creation.verified
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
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

            {/* Saved Library */}
            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <Layers className="w-3.5 h-3.5 text-teal-400" />
                  <span>My Saved Creations ({gameLibrary.length})</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const saved = preparePayload();
                      onSaveCreation(saved);
                      setNotice('Saved draft to My Creations.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateNew}
                    className="min-h-[36px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-teal-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>
              </div>

              {gameLibrary.length > 0 ? (
                <div className="max-h-36 overflow-y-auto divide-y divide-white/10 rounded-xl bg-slate-950/60 border border-white/10">
                  {gameLibrary.map((saved) => {
                    const isCurrent = saved.id === creation.id;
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
                            setCreation({
                              ...saved,
                              id: saved.id || generateUgcId(),
                              data: JSON.parse(JSON.stringify(saved.data)),
                            });
                            setNotice(null);
                          }}
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold text-white truncate">
                            {saved.title}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-tabular">
                            {saved.verified ? `Verified · ${saved.verifiedMetric ?? ''} ${meta.metricLabel}` : 'Draft'}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteCreation(saved.id)}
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
                  <span>Save drafts or verify stages to share custom links with friends.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { generateGolfLevel, GolfBiome, GolfLevel, TOTAL_GOLF_ARCHETYPES } from './levelGenerator';

export interface GolfUgcCourse {
  id: string;
  title: string;
  author: string;
  biome: GolfBiome;
  par: number;
  verified: boolean;
  verifiedStrokes?: number;
  createdAt: number;
  level: GolfLevel;
}

const STORAGE_KEY = 'gamepad_win_golf_ugc_v1';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export const DEFAULT_GOLF_BOUNDS = { x: 24, y: 84, w: 372, h: 492 };

export function createStarterGolfCourse(author: string): GolfUgcCourse {
  const id = `ugc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    title: 'Neon Bank Alley',
    author: author.trim().slice(0, 18) || 'Player',
    biome: 'midnight_links',
    par: 3,
    verified: false,
    createdAt: Date.now(),
    level: {
      holeIndex: 1,
      seed: 1337,
      biome: 'midnight_links',
      par: 3,
      bounds: { ...DEFAULT_GOLF_BOUNDS },
      tee: { x: 210, y: 520 },
      cup: { x: 210, y: 148, r: 18 },
      walls: [{ x: 140, y: 318, w: 140, h: 20 }],
      rails: [{ x1: 24, y1: 184, x2: 112, y2: 84, bounciness: 0.94 }],
      bumpers: [{ x: 326, y: 262, r: 17, boost: 1.18 }],
      zones: [{ x: 74, y: 388, w: 72, h: 44, kind: 'sand' }],
      portals: [],
    },
  };
}

const GOLF_TITLE_PREFIXES = [
  'Turbo',
  'Neon',
  'Prism',
  'Drift',
  'Laser',
  'Apex',
  'Velvet',
  'Solar',
  'Cobalt',
  'Mirage',
];

export function generateRandomGolfCourse(author: string): GolfUgcCourse {
  const id = `ugc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  let picked: GolfLevel | null = null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff) ^ (attempt * 2654435761)) >>> 0;
    const holeIndex = 1 + Math.floor(Math.random() * TOTAL_GOLF_ARCHETYPES);
    const candidate = generateGolfLevel(seed, holeIndex);
    const hasUnsupported =
      (candidate.spinners && candidate.spinners.length > 0) ||
      candidate.zones.some((z) => z.kind !== 'sand' && z.kind !== 'boost');
    picked = candidate;
    if (!hasUnsupported) break;
  }

  const level = picked ?? generateGolfLevel(Date.now() >>> 0, 1);
  const par = Math.max(2, Math.min(4, Math.round(level.par)));
  const prefix = GOLF_TITLE_PREFIXES[Math.floor(Math.random() * GOLF_TITLE_PREFIXES.length)];
  const baseName = level.setupName ? level.setupName : `${prefix} Links`;
  const title = (baseName.length <= 22 ? `${prefix} ${baseName}` : baseName).slice(0, 28);

  const sanitizedZones = level.zones
    .filter((z) => z.kind === 'sand' || z.kind === 'boost')
    .slice(0, 8)
    .map((z) => ({
      x: Math.round(z.x),
      y: Math.round(z.y),
      w: Math.round(z.w),
      h: Math.round(z.h),
      kind: z.kind,
      ...(z.kind === 'boost' ? { dirX: z.dirX ?? 0, dirY: z.dirY ?? -1 } : {}),
    }));

  const normalizedLevel: GolfLevel = {
    holeIndex: 1,
    seed: level.seed,
    biome: level.biome,
    par,
    bounds: { ...DEFAULT_GOLF_BOUNDS },
    tee: {
      x: Math.max(40, Math.min(380, Math.round(level.tee.x))),
      y: Math.max(100, Math.min(560, Math.round(level.tee.y))),
    },
    cup: {
      x: Math.max(40, Math.min(380, Math.round(level.cup.x))),
      y: Math.max(100, Math.min(560, Math.round(level.cup.y))),
      r: Math.max(15, Math.min(20, Math.round(level.cup.r))),
    },
    walls: level.walls.slice(0, 14).map((w) => ({
      x: Math.round(w.x),
      y: Math.round(w.y),
      w: Math.round(w.w),
      h: Math.round(w.h),
      ...(w.moveRange
        ? {
            axis: w.axis ?? ('x' as const),
            moveRange: Math.min(110, Math.round(w.moveRange)),
            moveSpeed: w.moveSpeed ?? 1.5,
            movePhase: w.movePhase ?? 0,
          }
        : {}),
    })),
    rails: level.rails.slice(0, 10).map((r) => ({
      x1: Math.round(r.x1),
      y1: Math.round(r.y1),
      x2: Math.round(r.x2),
      y2: Math.round(r.y2),
      bounciness: r.bounciness ?? 0.94,
    })),
    bumpers: level.bumpers.slice(0, 10).map((b) => ({
      x: Math.round(b.x),
      y: Math.round(b.y),
      r: Math.round(b.r),
      boost: b.boost ?? 1.18,
    })),
    zones: sanitizedZones,
    portals: level.portals.slice(0, 3).map((pt) => ({
      ax: Math.round(pt.ax),
      ay: Math.round(pt.ay),
      bx: Math.round(pt.bx),
      by: Math.round(pt.by),
      r: 18,
      color: pt.color || '#A78BFA',
    })),
  };

  return {
    id,
    title,
    author: author.trim().slice(0, 18) || 'Player',
    biome: level.biome,
    par,
    verified: false,
    createdAt: Date.now(),
    level: normalizedLevel,
  };
}

interface CompactGolfUgcPayload {
  v: 1;
  id: string;
  t: string;
  a: string;
  b: GolfBiome;
  p: number;
  vf: boolean;
  vs?: number;
  tee: [number, number];
  cup: [number, number, number];
  w: Array<[number, number, number, number, number?]>; // x,y,w,h,moveRange?
  r: Array<[number, number, number, number]>; // x1,y1,x2,y2
  bm: Array<[number, number, number]>; // x,y,r
  z: Array<[number, number, number, number, 's' | 'b']>; // sand or boost
  pt: Array<[number, number, number, number]>; // ax,ay,bx,by
}

export function encodeGolfUgcParam(course: GolfUgcCourse): string {
  const { level } = course;
  const payload: CompactGolfUgcPayload = {
    v: 1,
    id: course.id.slice(0, 24),
    t: course.title.trim().slice(0, 28) || 'Custom Hole',
    a: course.author.trim().slice(0, 18) || 'Maker',
    b: course.biome,
    p: Math.max(2, Math.min(5, Math.round(course.par))),
    vf: Boolean(course.verified),
    vs: course.verifiedStrokes,
    tee: [Math.round(level.tee.x), Math.round(level.tee.y)],
    cup: [Math.round(level.cup.x), Math.round(level.cup.y), Math.round(level.cup.r)],
    w: level.walls.slice(0, 14).map((wall) =>
      wall.moveRange
        ? [Math.round(wall.x), Math.round(wall.y), Math.round(wall.w), Math.round(wall.h), Math.round(wall.moveRange)]
        : [Math.round(wall.x), Math.round(wall.y), Math.round(wall.w), Math.round(wall.h)]
    ),
    r: level.rails.slice(0, 10).map((rail) => [
      Math.round(rail.x1),
      Math.round(rail.y1),
      Math.round(rail.x2),
      Math.round(rail.y2),
    ]),
    bm: level.bumpers.slice(0, 10).map((b) => [Math.round(b.x), Math.round(b.y), Math.round(b.r)]),
    z: level.zones.slice(0, 8).map((z) => [
      Math.round(z.x),
      Math.round(z.y),
      Math.round(z.w),
      Math.round(z.h),
      z.kind === 'sand' ? 's' : 'b',
    ]),
    pt: level.portals.slice(0, 3).map((pt) => [
      Math.round(pt.ax),
      Math.round(pt.ay),
      Math.round(pt.bx),
      Math.round(pt.by),
    ]),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeGolfUgcFromUrl(): GolfUgcCourse | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('golf_ugc');
    if (!raw) return null;
    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<CompactGolfUgcPayload>;
    if (parsed.v !== 1 || !Array.isArray(parsed.tee) || !Array.isArray(parsed.cup)) {
      return null;
    }

    const validBiomes: GolfBiome[] = ['midnight_links', 'neon_putting', 'solar_dunes', 'glacier_park'];
    const biome: GolfBiome = parsed.b && validBiomes.includes(parsed.b) ? parsed.b : 'midnight_links';
    const par = typeof parsed.p === 'number' ? Math.max(2, Math.min(5, Math.round(parsed.p))) : 3;
    const bounds = { ...DEFAULT_GOLF_BOUNDS };

    const clampX = (x: number) => Math.max(bounds.x + 14, Math.min(bounds.x + bounds.w - 14, x));
    const clampY = (y: number) => Math.max(bounds.y + 14, Math.min(bounds.y + bounds.h - 14, y));

    const level: GolfLevel = {
      holeIndex: 1,
      seed: 999,
      biome,
      par,
      bounds,
      tee: { x: clampX(Number(parsed.tee[0]) || 210), y: clampY(Number(parsed.tee[1]) || 520) },
      cup: {
        x: clampX(Number(parsed.cup[0]) || 210),
        y: clampY(Number(parsed.cup[1]) || 140),
        r: Math.max(14, Math.min(22, Number(parsed.cup[2]) || 18)),
      },
      walls: Array.isArray(parsed.w)
        ? parsed.w.slice(0, 14).map((w) => ({
            x: Number(w[0]) || 100,
            y: Number(w[1]) || 300,
            w: Math.max(16, Math.min(280, Number(w[2]) || 80)),
            h: Math.max(14, Math.min(240, Number(w[3]) || 20)),
            ...(w[4] ? { axis: 'x' as const, moveRange: Math.min(110, Number(w[4])), moveSpeed: 1.5, movePhase: 0 } : {}),
          }))
        : [],
      rails: Array.isArray(parsed.r)
        ? parsed.r.slice(0, 10).map((r) => ({
            x1: Number(r[0]) || 24,
            y1: Number(r[1]) || 160,
            x2: Number(r[2]) || 100,
            y2: Number(r[3]) || 84,
            bounciness: 0.94,
          }))
        : [],
      bumpers: Array.isArray(parsed.bm)
        ? parsed.bm.slice(0, 10).map((b) => ({
            x: clampX(Number(b[0]) || 210),
            y: clampY(Number(b[1]) || 300),
            r: Math.max(12, Math.min(26, Number(b[2]) || 17)),
            boost: 1.18,
          }))
        : [],
      zones: Array.isArray(parsed.z)
        ? parsed.z.slice(0, 8).map((z) => ({
            x: Number(z[0]) || 60,
            y: Number(z[1]) || 360,
            w: Math.max(36, Math.min(200, Number(z[2]) || 64)),
            h: Math.max(36, Math.min(200, Number(z[3]) || 50)),
            kind: z[4] === 'b' ? ('boost' as const) : ('sand' as const),
            ...(z[4] === 'b' ? { dirX: 0, dirY: -1 } : {}),
          }))
        : [],
      portals: Array.isArray(parsed.pt)
        ? parsed.pt.slice(0, 3).map((pt) => ({
            ax: clampX(Number(pt[0]) || 90),
            ay: clampY(Number(pt[1]) || 420),
            bx: clampX(Number(pt[2]) || 330),
            by: clampY(Number(pt[3]) || 180),
            r: 18,
            color: '#A78BFA',
          }))
        : [],
    };

    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : `ugc_${Date.now().toString(36)}`,
      title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t.trim() : 'Custom Hole',
      author: typeof parsed.a === 'string' && parsed.a.trim() ? parsed.a.trim() : 'Creator',
      biome,
      par,
      verified: Boolean(parsed.vf),
      verifiedStrokes: typeof parsed.vs === 'number' ? parsed.vs : undefined,
      createdAt: Date.now(),
      level,
    };
  } catch {
    return null;
  }
}

export function clearGolfUgcQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('golf_ugc')) {
      url.searchParams.delete('golf_ugc');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore history errors
  }
}

export function buildGolfUgcShareUrl(course: GolfUgcCourse): string {
  const encoded = encodeGolfUgcParam(course);
  if (typeof window === 'undefined') {
    return `https://gamepad.win/?golf_ugc=${encoded}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('golf_ugc', encoded);
  return url.toString();
}

export function loadMyGolfCourses(): GolfUgcCourse[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as GolfUgcCourse[]) : [];
  } catch {
    return [];
  }
}

export function saveMyGolfCourse(course: GolfUgcCourse): GolfUgcCourse[] {
  const existing = loadMyGolfCourses().filter((c) => c.id !== course.id);
  const next = [{ ...course, level: { ...course.level, biome: course.biome, par: course.par } }, ...existing].slice(0, 24);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function deleteMyGolfCourse(id: string): GolfUgcCourse[] {
  const next = loadMyGolfCourses().filter((c) => c.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

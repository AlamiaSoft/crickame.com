import { mulberry32 } from './prng';
import { DuelChallenge, GameId } from './types';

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

export function generateDuelId(): string {
  return Math.random().toString(36).slice(2, 8);
}

export function generateDuelSeed(): number {
  return Math.floor(100000 + Math.random() * 899999999);
}

const VALID_GAMES: GameId[] = [
  'orbit',
  'horde',
  'ricochet',
  'stack',
  'merge',
  'slice',
  'flip',
  'golf',
  'carrom',
  'ludo',
  'classic_ludo',
];

const BOT_RIVALS: Record<GameId, { name: string; baseScore: number; spread: number; metric: number }> = {
  orbit: { name: 'Bot · Nova', baseScore: 680, spread: 340, metric: 9 },
  horde: { name: 'Bot · Rook', baseScore: 950, spread: 420, metric: 4 },
  ricochet: { name: 'Bot · Vex', baseScore: 1450, spread: 500, metric: 5 },
  stack: { name: 'Bot · Apex', baseScore: 820, spread: 380, metric: 18 },
  merge: { name: 'Bot · Mochi', baseScore: 1350, spread: 520, metric: 6 },
  slice: { name: 'Bot · Razor', baseScore: 1650, spread: 480, metric: 6 },
  flip: { name: 'Bot · Volt', baseScore: 1350, spread: 460, metric: 4 },
  golf: { name: 'Bot · Eagle', baseScore: 1450, spread: 450, metric: 5 },
  carrom: { name: 'Bot · Ustad', baseScore: 1200, spread: 400, metric: 2 },
  ludo: { name: 'Bot · Royal', baseScore: 1050, spread: 320, metric: 1 },
  classic_ludo: { name: 'Bot · Maharaja', baseScore: 1320, spread: 380, metric: 4 },
};

export function createBotDuelChallenge(game: GameId, seed = generateDuelSeed()): DuelChallenge {
  const rng = mulberry32(seed);
  const spec = BOT_RIVALS[game];
  const score = Math.round((spec.baseScore + rng() * spec.spread) / 10) * 10;
  return {
    id: generateDuelId(),
    game,
    seed,
    challenger: spec.name,
    targetScore: score,
    targetMetric: spec.metric,
    isBot: true,
  };
}

interface CompactDuelPayload {
  v: 1;
  id: string;
  g: GameId;
  s: number;
  c: string;
  sc: number;
  m: number;
  vf?: DuelChallenge['variant'];
}

export function encodeDuelParam(challenge: DuelChallenge): string {
  const payload: CompactDuelPayload = {
    v: 1,
    id: challenge.id,
    g: challenge.game,
    s: challenge.seed,
    c: challenge.challenger.slice(0, 18) || 'Player',
    sc: Math.max(0, Math.round(challenge.targetScore)),
    m: Math.max(0, Math.round(challenge.targetMetric)),
    ...(challenge.variant ? { vf: challenge.variant } : {}),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeDuelFromUrl(): DuelChallenge | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('duel');
    if (!raw) return null;
    const parsed = JSON.parse(fromBase64Url(raw)) as Partial<CompactDuelPayload>;
    if (
      parsed.v !== 1 ||
      !parsed.g ||
      !VALID_GAMES.includes(parsed.g) ||
      typeof parsed.s !== 'number' ||
      typeof parsed.sc !== 'number'
    ) {
      return null;
    }
    const validVariants = new Set(['1v1', '2v2', '3p', '4p']);
    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : generateDuelId(),
      game: parsed.g,
      seed: parsed.s,
      challenger: typeof parsed.c === 'string' && parsed.c.trim() ? parsed.c.trim() : 'Friend',
      targetScore: Math.max(0, parsed.sc),
      targetMetric: typeof parsed.m === 'number' ? Math.max(0, parsed.m) : 0,
      variant: parsed.vf && validVariants.has(parsed.vf) ? parsed.vf : undefined,
    };
  } catch {
    return null;
  }
}

export function clearDuelQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('duel')) {
      url.searchParams.delete('duel');
      window.history.replaceState({}, '', url.toString());
    }
  } catch {
    // Ignore history restrictions
  }
}

export function buildDuelShareUrl(challenge: DuelChallenge): string {
  const encoded = encodeDuelParam(challenge);
  if (typeof window === 'undefined') {
    return `https://gamepad.win/?duel=${encoded}`;
  }
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('duel', encoded);
  return url.toString();
}

export function getDuelOutcome(
  myScore: number,
  targetScore: number
): 'won' | 'lost' | 'tied' {
  if (myScore > targetScore) return 'won';
  if (myScore < targetScore) return 'lost';
  return 'tied';
}

export function getGameLabel(game: GameId): string {
  if (game === 'orbit') return 'Orbit Snap';
  if (game === 'horde') return 'Tiny Horde';
  if (game === 'ricochet') return 'Ricochet Shot';
  if (game === 'stack') return 'Stack & Crush';
  if (game === 'merge') return 'Snack Drop';
  if (game === 'slice') return 'Slice & Balance';
  if (game === 'flip') return 'Flip & Stick';
  if (game === 'golf') return 'Pocket Golf';
  if (game === 'carrom') return 'Carrom Strike';
  if (game === 'classic_ludo') return 'Classic Ludo';
  return 'Turbo Ludo';
}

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

interface CompactDuelPayload {
  v: 1;
  id: string;
  g: GameId;
  s: number;
  c: string;
  sc: number;
  m: number;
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
      (parsed.g !== 'orbit' &&
        parsed.g !== 'horde' &&
        parsed.g !== 'signal' &&
        parsed.g !== 'stack' &&
        parsed.g !== 'merge' &&
        parsed.g !== 'slice' &&
        parsed.g !== 'flip' &&
        parsed.g !== 'golf') ||
      typeof parsed.s !== 'number' ||
      typeof parsed.sc !== 'number'
    ) {
      return null;
    }
    return {
      id: typeof parsed.id === 'string' && parsed.id ? parsed.id : generateDuelId(),
      game: parsed.g,
      seed: parsed.s,
      challenger: typeof parsed.c === 'string' && parsed.c.trim() ? parsed.c.trim() : 'Friend',
      targetScore: Math.max(0, parsed.sc),
      targetMetric: typeof parsed.m === 'number' ? Math.max(0, parsed.m) : 0,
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
  if (game === 'signal') return 'Signal Zero';
  if (game === 'stack') return 'Stack & Crush';
  if (game === 'merge') return 'Snack Drop';
  if (game === 'slice') return 'Slice & Balance';
  if (game === 'flip') return 'Flip & Stick';
  return 'Pocket Golf';
}

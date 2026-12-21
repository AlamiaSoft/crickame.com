import type { MelaProfile } from './types';

const STORAGE_KEY = 'mela_shot_profile_v1';

function createDefaultMelaProfile(): MelaProfile {
  return {
    version: 2,
    tokens: 50,
    totalClears: 0,
    totalTargetsHit: 0,
    bestScore: 0,
    unlockedPrizes: [],
    boardClears: {},
  };
}

export function loadMelaProfile(): MelaProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultMelaProfile();
    const parsed = JSON.parse(raw) as Partial<MelaProfile> & {
      pocketRs?: number;
    };
    const rawTokens =
      typeof parsed.tokens === 'number'
        ? parsed.tokens
        : typeof parsed.pocketRs === 'number'
          ? parsed.pocketRs
          : 50;
    return {
      version: 2,
      tokens: Math.max(0, Math.floor(rawTokens)),
      totalClears:
        typeof parsed.totalClears === 'number' ? parsed.totalClears : 0,
      totalTargetsHit:
        typeof parsed.totalTargetsHit === 'number' ? parsed.totalTargetsHit : 0,
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      unlockedPrizes: Array.isArray(parsed.unlockedPrizes)
        ? parsed.unlockedPrizes
        : [],
      boardClears:
        parsed.boardClears && typeof parsed.boardClears === 'object'
          ? parsed.boardClears
          : {},
    };
  } catch {
    return createDefaultMelaProfile();
  }
}

export function saveMelaProfile(profile: MelaProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function deductBoardFee(
  profile: MelaProfile,
  feeTokens: number
): MelaProfile | null {
  if (profile.tokens < feeTokens) return null;
  const next: MelaProfile = {
    ...profile,
    tokens: profile.tokens - feeTokens,
  };
  saveMelaProfile(next);
  return next;
}

export function addTokens(profile: MelaProfile, amount: number): MelaProfile {
  const next: MelaProfile = {
    ...profile,
    tokens: profile.tokens + Math.max(0, Math.floor(amount)),
  };
  saveMelaProfile(next);
  return next;
}

export function recordMelaRoundResult(
  profile: MelaProfile,
  boardId: number,
  fullClear: boolean,
  targetsHit: number,
  score: number,
  payoutTokens: number,
  prizeId: string | null
): { profile: MelaProfile; prizeWasNew: boolean } {
  const alreadyHas = prizeId ? profile.unlockedPrizes.includes(prizeId) : true;
  const unlockedPrizes =
    prizeId && !alreadyHas
      ? [...profile.unlockedPrizes, prizeId]
      : profile.unlockedPrizes;

  const boardClears = fullClear
    ? {
        ...profile.boardClears,
        [boardId]: (profile.boardClears[boardId] ?? 0) + 1,
      }
    : profile.boardClears;

  const next: MelaProfile = {
    ...profile,
    tokens: profile.tokens + payoutTokens,
    totalClears: profile.totalClears + (fullClear ? 1 : 0),
    totalTargetsHit: profile.totalTargetsHit + targetsHit,
    bestScore: Math.max(profile.bestScore, score),
    unlockedPrizes,
    boardClears,
  };
  saveMelaProfile(next);
  return { profile: next, prizeWasNew: Boolean(prizeId && !alreadyHas) };
}

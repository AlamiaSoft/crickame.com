import { DEFAULT_EQUIPPED_COSMETICS, DEFAULT_UNLOCKED_COSMETICS } from './cosmetics';
import { getDuelOutcome } from './duel';
import { BladeSkin, DuelRecord, GameId, RunStats, SavedProgress } from './types';

const STORAGE_KEY = 'gamepad_win_progress_v2';
const LEGACY_ORBIT_KEY = 'orbit_snap_progress_v1';

const DEFAULT_PROGRESS: SavedProgress = {
  playerName: 'Player',
  endlessBestScore: 0,
  endlessBestPlanets: 0,
  endlessBestStreak: 0,
  dailyBestScores: {},
  dailyCompletedDates: [],
  dailyCurrentStreak: 0,
  lastDailyDatePlayed: null,
  hordeBestScore: 0,
  hordeBestWave: 0,
  hordeBestLevel: 0,
  hordeDailyBestScores: {},
  ricochetBestScore: 0,
  ricochetBestStages: 0,
  ricochetDailyBestScores: {},
  stackBestScore: 0,
  stackBestFloors: 0,
  stackBestPerfects: 0,
  stackDailyBestScores: {},
  mergeBestScore: 0,
  mergeBestTier: 0,
  mergeDailyBestScores: {},
  sliceBestScore: 0,
  sliceBestRounds: 0,
  sliceBestPerfects: 0,
  sliceDailyBestScores: {},
  sliceBladeSkin: 'chef',
  sliceUnlockedBlades: ['chef'],
  flipBestScore: 0,
  flipBestLevel: 0,
  flipDailyBestScores: {},
  golfBestScore: 0,
  golfBestHoles: 0,
  golfBestAces: 0,
  golfDailyBestScores: {},
  carromBestScore: 0,
  carromBestRacks: 0,
  carromDailyBestScores: {},
  ludoBestScore: 0,
  ludoMatchesWon: 0,
  ludoDailyBestScores: {},
  classicLudoBestScore: 0,
  classicLudoMatchesWon: 0,
  classicLudoDailyBestScores: {},
  arcadeCoins: 120,
  adFreePass: false,
  runsSinceInterstitial: 0,
  unlockedCosmetics: {
    slice: [...DEFAULT_UNLOCKED_COSMETICS.slice],
    merge: [...DEFAULT_UNLOCKED_COSMETICS.merge],
    orbit: [...DEFAULT_UNLOCKED_COSMETICS.orbit],
    horde: [...DEFAULT_UNLOCKED_COSMETICS.horde],
    ricochet: [...DEFAULT_UNLOCKED_COSMETICS.ricochet],
    stack: [...DEFAULT_UNLOCKED_COSMETICS.stack],
    flip: [...DEFAULT_UNLOCKED_COSMETICS.flip],
    golf: [...DEFAULT_UNLOCKED_COSMETICS.golf],
    carrom: [...DEFAULT_UNLOCKED_COSMETICS.carrom],
    ludo: [...DEFAULT_UNLOCKED_COSMETICS.ludo],
    classic_ludo: [...DEFAULT_UNLOCKED_COSMETICS.classic_ludo],
  },
  equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
  duelHistory: [],
  muted: false,
};

function mergeCosmeticRecord(
  raw: Partial<Record<GameId, string[]>> | undefined,
  defaults: Record<GameId, string[]>,
  extraSlice?: BladeSkin[]
): Record<GameId, string[]> {
  return {
    slice: Array.from(new Set([...(defaults.slice ?? []), ...(raw?.slice ?? []), ...(extraSlice ?? [])])),
    merge: Array.from(new Set([...(defaults.merge ?? []), ...(raw?.merge ?? [])])),
    orbit: Array.from(new Set([...(defaults.orbit ?? []), ...(raw?.orbit ?? [])])),
    horde: Array.from(new Set([...(defaults.horde ?? []), ...(raw?.horde ?? [])])),
    ricochet: Array.from(new Set([...(defaults.ricochet ?? []), ...(raw?.ricochet ?? [])])),
    stack: Array.from(new Set([...(defaults.stack ?? []), ...(raw?.stack ?? [])])),
    flip: Array.from(new Set([...(defaults.flip ?? []), ...(raw?.flip ?? [])])),
    golf: Array.from(new Set([...(defaults.golf ?? []), ...(raw?.golf ?? [])])),
    carrom: Array.from(new Set([...(defaults.carrom ?? []), ...(raw?.carrom ?? [])])),
    ludo: Array.from(new Set([...(defaults.ludo ?? []), ...(raw?.ludo ?? [])])),
    classic_ludo: Array.from(new Set([...(defaults.classic_ludo ?? []), ...(raw?.classic_ludo ?? [])])),
  };
}

export function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      const sliceUnlockedBlades: BladeSkin[] =
        Array.isArray(parsed.sliceUnlockedBlades) && parsed.sliceUnlockedBlades.length > 0
          ? parsed.sliceUnlockedBlades
          : ['chef'];
      const unlockedCosmetics = mergeCosmeticRecord(
        parsed.unlockedCosmetics,
        DEFAULT_UNLOCKED_COSMETICS,
        sliceUnlockedBlades
      );
      const equippedCosmetics: Record<GameId, string> = {
        ...DEFAULT_EQUIPPED_COSMETICS,
        ...(parsed.equippedCosmetics ?? {}),
      };
      if (parsed.sliceBladeSkin && !parsed.equippedCosmetics?.slice) {
        equippedCosmetics.slice = parsed.sliceBladeSkin;
      }

      return {
        ...DEFAULT_PROGRESS,
        ...parsed,
        playerName: parsed.playerName?.trim() || 'Player',
        dailyBestScores: parsed.dailyBestScores ?? {},
        dailyCompletedDates: parsed.dailyCompletedDates ?? [],
        hordeDailyBestScores: parsed.hordeDailyBestScores ?? {},
        ricochetDailyBestScores: parsed.ricochetDailyBestScores ?? {},
        stackDailyBestScores: parsed.stackDailyBestScores ?? {},
        mergeDailyBestScores: parsed.mergeDailyBestScores ?? {},
        sliceDailyBestScores: parsed.sliceDailyBestScores ?? {},
        flipDailyBestScores: parsed.flipDailyBestScores ?? {},
        golfDailyBestScores: parsed.golfDailyBestScores ?? {},
        carromDailyBestScores: parsed.carromDailyBestScores ?? {},
        ludoDailyBestScores: parsed.ludoDailyBestScores ?? {},
        classicLudoDailyBestScores: parsed.classicLudoDailyBestScores ?? {},
        sliceBladeSkin: (equippedCosmetics.slice as BladeSkin) ?? parsed.sliceBladeSkin ?? 'chef',
        sliceUnlockedBlades: unlockedCosmetics.slice as BladeSkin[],
        arcadeCoins: (() => {
          const local = typeof parsed.arcadeCoins === 'number' ? Math.max(0, parsed.arcadeCoins) : DEFAULT_PROGRESS.arcadeCoins;
          const wallet = Number(localStorage.getItem('gamepad_wallet_credits'));
          return Number.isFinite(wallet) && wallet >= 0 ? Math.floor(wallet) : local;
        })(),
        adFreePass: Boolean(
          parsed.adFreePass ||
          (Array.isArray((parsed as any).activePasses) &&
            ((parsed as any).activePasses.includes('ad_free') ||
              (parsed as any).activePasses.includes('vip_all_access')))
        ),
        runsSinceInterstitial: typeof parsed.runsSinceInterstitial === 'number' ? Math.max(0, parsed.runsSinceInterstitial) : 0,
        unlockedCosmetics,
        equippedCosmetics,
        duelHistory: Array.isArray(parsed.duelHistory)
          ? parsed.duelHistory.filter((d) => (d.game as string) !== 'signal')
          : [],
      };
    }

    const legacyRaw = localStorage.getItem(LEGACY_ORBIT_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<SavedProgress>;
      const migrated: SavedProgress = {
        ...DEFAULT_PROGRESS,
        ...legacy,
        dailyBestScores: legacy.dailyBestScores ?? {},
        dailyCompletedDates: legacy.dailyCompletedDates ?? [],
      };
      saveProgress(migrated);
      return migrated;
    }

    return { ...DEFAULT_PROGRESS };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    localStorage.setItem('gamepad_wallet_credits', String(Math.max(0, Math.floor(progress.arcadeCoins))));
    window.dispatchEvent(
      new CustomEvent('gamepad-wallet-updated', { detail: { balance: progress.arcadeCoins } })
    );
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

function getYesterdayUTC(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Coin rewards are computed exclusively by @crickiq/game-engine + score-reporter.ts (SOT).
// Local storage only records gameplay history, personal bests, and duel records.

export function grantArcadeCoins(amount: number): SavedProgress {
  const progress = loadProgress();
  progress.arcadeCoins = Math.max(0, progress.arcadeCoins + Math.round(amount));
  saveProgress(progress);
  return progress;
}

export function spendArcadeCoins(amount: number): { ok: boolean; progress: SavedProgress } {
  const progress = loadProgress();
  if (progress.arcadeCoins < amount) {
    return { ok: false, progress };
  }
  progress.arcadeCoins -= amount;
  saveProgress(progress);
  return { ok: true, progress };
}

export function unlockAndEquipCosmetic(game: GameId, itemId: string, price: number): { ok: boolean; progress: SavedProgress } {
  const progress = loadProgress();
  const unlocked = new Set(progress.unlockedCosmetics[game] ?? []);
  if (!unlocked.has(itemId)) {
    if (progress.arcadeCoins < price) {
      return { ok: false, progress };
    }
    progress.arcadeCoins -= price;
    unlocked.add(itemId);
  }
  progress.unlockedCosmetics = {
    ...progress.unlockedCosmetics,
    [game]: Array.from(unlocked),
  };
  progress.equippedCosmetics = {
    ...progress.equippedCosmetics,
    [game]: itemId,
  };
  if (game === 'slice') {
    progress.sliceUnlockedBlades = Array.from(unlocked) as BladeSkin[];
    progress.sliceBladeSkin = itemId as BladeSkin;
  }
  saveProgress(progress);
  return { ok: true, progress };
}

export function unlockAdFreePass(price: number): { ok: boolean; progress: SavedProgress } {
  const progress = loadProgress();
  if (progress.adFreePass) {
    return { ok: true, progress };
  }
  if (progress.arcadeCoins < price) {
    return { ok: false, progress };
  }
  progress.arcadeCoins -= price;
  progress.adFreePass = true;
  progress.runsSinceInterstitial = 0;
  saveProgress(progress);
  return { ok: true, progress };
}

export function resetInterstitialCounter(): SavedProgress {
  const progress = loadProgress();
  progress.runsSinceInterstitial = 0;
  saveProgress(progress);
  return progress;
}

export function recordRunResult(stats: RunStats): { progress: SavedProgress; isNewBest: boolean } {
  const progress = loadProgress();
  let isNewBest = false;

  if (stats.game === 'orbit') {
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.dailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.dailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
      if (!progress.dailyCompletedDates.includes(stats.dailyDate)) {
        progress.dailyCompletedDates.push(stats.dailyDate);
        const yesterday = getYesterdayUTC(stats.dailyDate);
        if (progress.lastDailyDatePlayed === yesterday) {
          progress.dailyCurrentStreak += 1;
        } else if (progress.lastDailyDatePlayed !== stats.dailyDate) {
          progress.dailyCurrentStreak = 1;
        }
        progress.lastDailyDatePlayed = stats.dailyDate;
      }
    } else {
      if (stats.score > progress.endlessBestScore) {
        progress.endlessBestScore = stats.score;
        isNewBest = true;
      }
      if (stats.planetsReached > progress.endlessBestPlanets) {
        progress.endlessBestPlanets = stats.planetsReached;
      }
      if (stats.maxStreak > progress.endlessBestStreak) {
        progress.endlessBestStreak = stats.maxStreak;
      }
    }
  } else if (stats.game === 'horde') {
    const wave = stats.waveReached ?? 1;
    const level = stats.levelReached ?? 1;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.hordeDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.hordeDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.hordeBestScore) {
      progress.hordeBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (wave > progress.hordeBestWave) {
      progress.hordeBestWave = wave;
    }
    if (level > progress.hordeBestLevel) {
      progress.hordeBestLevel = level;
    }
  } else if (stats.game === 'ricochet') {
    const stages = stats.ricochetStages ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.ricochetDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.ricochetDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.ricochetBestScore) {
      progress.ricochetBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (stages > progress.ricochetBestStages) {
      progress.ricochetBestStages = stages;
    }
  } else if (stats.game === 'stack') {
    const floors = stats.stackFloors ?? 0;
    const perfects = stats.stackPerfects ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.stackDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.stackDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.stackBestScore) {
      progress.stackBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (floors > progress.stackBestFloors) {
      progress.stackBestFloors = floors;
    }
    if (perfects > progress.stackBestPerfects) {
      progress.stackBestPerfects = perfects;
    }
  } else if (stats.game === 'merge') {
    const tierMax = stats.mergeTierMax ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.mergeDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.mergeDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.mergeBestScore) {
      progress.mergeBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (tierMax > progress.mergeBestTier) {
      progress.mergeBestTier = tierMax;
    }
  } else if (stats.game === 'slice') {
    const rounds = stats.sliceRounds ?? 0;
    const perfects = stats.slicePerfects ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.sliceDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.sliceDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.sliceBestScore) {
      progress.sliceBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (rounds > progress.sliceBestRounds) {
      progress.sliceBestRounds = rounds;
    }
    if (perfects > progress.sliceBestPerfects) {
      progress.sliceBestPerfects = perfects;
    }

    const unlocked = new Set(progress.unlockedCosmetics.slice ?? ['chef']);
    unlocked.add('chef');
    if (progress.sliceBestRounds >= 3 || rounds >= 3) unlocked.add('katana');
    if (progress.sliceBestPerfects >= 2 || perfects >= 2) unlocked.add('laser');
    if (progress.sliceBestScore >= 1200 || stats.score >= 1200) unlocked.add('wheel');
    progress.unlockedCosmetics.slice = Array.from(unlocked);
    progress.sliceUnlockedBlades = Array.from(unlocked) as BladeSkin[];
  } else if (stats.game === 'flip') {
    const level = stats.flipLevel ?? 1;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.flipDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.flipDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.flipBestScore) {
      progress.flipBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (level > progress.flipBestLevel) {
      progress.flipBestLevel = level;
    }
  } else if (stats.game === 'golf') {
    const holes = stats.golfHoles ?? 0;
    const aces = stats.golfAces ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.golfDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.golfDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.golfBestScore) {
      progress.golfBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (holes > progress.golfBestHoles) {
      progress.golfBestHoles = holes;
    }
    if (aces > progress.golfBestAces) {
      progress.golfBestAces = aces;
    }
  } else if (stats.game === 'carrom') {
    const racks = stats.carromRacks ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.carromDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.carromDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.carromBestScore) {
      progress.carromBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    if (racks > progress.carromBestRacks) {
      progress.carromBestRacks = racks;
    }
  } else if (stats.game === 'ludo') {
    const wins = stats.ludoMatchesWon ?? 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.ludoDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.ludoDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.ludoBestScore) {
      progress.ludoBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    progress.ludoMatchesWon += wins;
  } else if (stats.game === 'classic_ludo') {
    const won = stats.classicLudoWon ? 1 : 0;
    if (stats.mode === 'daily') {
      const prevDailyBest = progress.classicLudoDailyBestScores[stats.dailyDate] ?? 0;
      if (stats.score > prevDailyBest) {
        progress.classicLudoDailyBestScores[stats.dailyDate] = stats.score;
        isNewBest = true;
      }
    }
    if (stats.score > progress.classicLudoBestScore) {
      progress.classicLudoBestScore = stats.score;
      if (stats.mode !== 'daily') isNewBest = true;
    }
    progress.classicLudoMatchesWon += won;
  }

  if (!progress.adFreePass) {
    progress.runsSinceInterstitial += 1;
  }

  if (stats.duelChallenge) {
    const record: DuelRecord = {
      id: stats.duelChallenge.id,
      game: stats.game,
      opponent: stats.duelChallenge.challenger,
      myScore: stats.score,
      opponentScore: stats.duelChallenge.targetScore,
      outcome: getDuelOutcome(stats.score, stats.duelChallenge.targetScore),
      seed: stats.duelChallenge.seed,
      timestamp: Date.now(),
    };
    progress.duelHistory = [record, ...progress.duelHistory.filter((d) => d.id !== record.id)].slice(0, 10);
  }

  // Persist local gameplay stats only (do not overwrite authoritative wallet balance)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota
  }
  return { progress, isNewBest };
}

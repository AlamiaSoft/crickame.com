import { RhythmSaveProfile, TrackSpec } from './types';

const PROFILE_KEY = 'gamepad_rhythm_wrecking_ball_profile_v1';
export const BEST_SCORE_KEY = 'gamepad_rhythm_wrecking_ball_best';

export const RHYTHM_TRACKS: TrackSpec[] = [
  {
    id: 'rwb-01',
    index: 0,
    title: 'Neon Pulse',
    subtitle: '116 BPM · Funk-Synth Conveyor',
    bpm: 116,
    beltSpeed: 102,
    totalWaves: 10,
    beatsPerWave: 6,
    accentColor: '#38bdf8',
    // C minor funk groove (16 eighth-note steps per 2 bars)
    bassNotes: [36, 36, 43, 36, 39, 39, 41, 43, 36, 36, 46, 43, 41, 39, 43, 41],
    leadNotes: [60, 0, 63, 67, 72, 0, 70, 67, 63, 0, 65, 67, 70, 67, 63, 0],
    starThresholds: [3200, 6400, 10200],
  },
  {
    id: 'rwb-02',
    index: 1,
    title: 'Bass Foundry',
    subtitle: '122 BPM · Electro-Groove Rush',
    bpm: 122,
    beltSpeed: 116,
    totalWaves: 12,
    beatsPerWave: 6,
    accentColor: '#f59e0b',
    // F minor driving octave groove
    bassNotes: [41, 53, 41, 44, 46, 58, 48, 46, 41, 53, 44, 48, 49, 48, 46, 44],
    leadNotes: [65, 68, 72, 0, 75, 72, 68, 65, 70, 0, 72, 75, 77, 75, 72, 68],
    starThresholds: [4500, 8600, 13400],
  },
  {
    id: 'rwb-03',
    index: 2,
    title: 'Prism Disco',
    subtitle: '128 BPM · Nu-Disco Blitz',
    bpm: 128,
    beltSpeed: 130,
    totalWaves: 14,
    beatsPerWave: 6,
    accentColor: '#e879f9',
    // A minor bouncy disco octave bass
    bassNotes: [45, 57, 45, 57, 48, 60, 50, 52, 41, 53, 43, 55, 45, 57, 52, 55],
    leadNotes: [69, 72, 76, 81, 79, 76, 72, 0, 74, 76, 79, 84, 81, 79, 76, 72],
    starThresholds: [5800, 10800, 16500],
  },
  {
    id: 'rwb-04',
    index: 3,
    title: 'Hyperdrive Finale',
    subtitle: '134 BPM · Synthwave Overdrive',
    bpm: 134,
    beltSpeed: 144,
    totalWaves: 16,
    beatsPerWave: 5,
    accentColor: '#f43f5e',
    // D minor high-energy synthwave
    bassNotes: [38, 38, 50, 38, 41, 41, 53, 45, 46, 46, 58, 46, 45, 43, 41, 45],
    leadNotes: [74, 0, 77, 81, 86, 81, 77, 74, 79, 77, 74, 72, 74, 77, 81, 86],
    starThresholds: [7200, 13200, 20500],
  },
];

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function generateDailyTrack(): TrackSpec {
  const key = getTodayKey();
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const base = RHYTHM_TRACKS[Math.abs(hash) % RHYTHM_TRACKS.length];
  return {
    ...base,
    id: `daily-${key}`,
    title: `Daily Groove · ${key}`,
    subtitle: `${base.bpm} BPM · Daily Seeded Mix`,
    totalWaves: 12,
  };
}

export function generateEndlessTrack(): TrackSpec {
  const base = RHYTHM_TRACKS[1];
  return {
    ...base,
    id: 'endless-jam',
    title: 'Endless Jam',
    subtitle: '124 BPM · Infinite Escalating Stacks',
    bpm: 124,
    beltSpeed: 112,
    totalWaves: 999,
    beatsPerWave: 6,
    accentColor: '#facc15',
    starThresholds: [5000, 12000, 24000],
  };
}

const DEFAULT_PROFILE: RhythmSaveProfile = {
  starsByTrack: {},
  bestScoreByTrack: {},
  bestOverallScore: 0,
  totalGoldCoins: 0,
  bestStreakEver: 0,
  bestEndlessWave: 1,
  dailyCompletedDate: '',
  dailyBestScore: 0,
};

export function loadRhythmProfile(): RhythmSaveProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<RhythmSaveProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      starsByTrack: parsed.starsByTrack ?? {},
      bestScoreByTrack: parsed.bestScoreByTrack ?? {},
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveRhythmProfile(profile: RhythmSaveProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    const prev = Number(localStorage.getItem(BEST_SCORE_KEY) || '0');
    if (profile.bestOverallScore > prev) {
      localStorage.setItem(BEST_SCORE_KEY, String(profile.bestOverallScore));
    }
  } catch {
    // ignore storage quota errors
  }
}

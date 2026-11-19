/**
 * GamePad Computer Player Population & Identity Registry
 * Conforms to docs/platform-revamp/computer-players/COMPUTER-PLAYER-POPULATION-ARCHITECTURE.md
 *
 * Provides persistent, curated international gamer personas from diverse global regions.
 * Each profile has a stable ID, display name, avatar, bio, skill tier, and playstyle.
 */

export type ComputerSkillTier = 'beginner' | 'casual' | 'intermediate' | 'advanced';
export type ComputerPlayStyle = 'cautious' | 'aggressive' | 'opportunistic' | 'balanced' | 'traditional';

export interface ComputerPlayerProfile {
  id: string;
  displayName: string;
  avatarUrl: string;
  countryCode: string;
  region: string;
  bio: string;
  skillTier: ComputerSkillTier;
  playStyle: ComputerPlayStyle;
  supportedGames: string[];
}

export const CURATED_INTERNATIONAL_AI_POPULATION: ComputerPlayerProfile[] = [
  {
    id: 'ai_elena_cautious',
    displayName: 'Elena Rostova',
    avatarUrl: '/assets/avatars/ai-elena.svg',
    countryCode: 'RU',
    region: 'Eastern Europe',
    bio: 'Master tactician who hoards escape suits and tracks high cards.',
    skillTier: 'advanced',
    playStyle: 'cautious',
    supportedGames: ['bhaabi', 'rung']
  },
  {
    id: 'ai_marcus_sharp',
    displayName: 'Marcus Vance',
    avatarUrl: '/assets/avatars/ai-marcus.svg',
    countryCode: 'US',
    region: 'North America',
    bio: 'Fast-paced player who aggressively seeks trick-breaking opportunities.',
    skillTier: 'intermediate',
    playStyle: 'aggressive',
    supportedGames: ['bhaabi']
  },
  {
    id: 'ai_kenji_analytical',
    displayName: 'Kenji Takahashi',
    avatarUrl: '/assets/avatars/ai-kenji.svg',
    countryCode: 'JP',
    region: 'East Asia',
    bio: 'Disciplined card counter who rarely makes unforced errors.',
    skillTier: 'advanced',
    playStyle: 'cautious',
    supportedGames: ['bhaabi', 'rung']
  },
  {
    id: 'ai_sofia_balanced',
    displayName: 'Sofia Morales',
    avatarUrl: '/assets/avatars/ai-sofia.svg',
    countryCode: 'MX',
    region: 'Latin America',
    bio: 'Instinctive and lively table player who keeps the flow moving.',
    skillTier: 'casual',
    playStyle: 'balanced',
    supportedGames: ['bhaabi']
  },
  {
    id: 'ai_liam_opportunistic',
    displayName: 'Liam O’Connor',
    avatarUrl: '/assets/avatars/ai-liam.svg',
    countryCode: 'IE',
    region: 'Western Europe',
    bio: 'Bold risk-taker who exploits opponents when they break suit.',
    skillTier: 'intermediate',
    playStyle: 'opportunistic',
    supportedGames: ['bhaabi']
  },
  {
    id: 'ai_amara_calculated',
    displayName: 'Amara Okafor',
    avatarUrl: '/assets/avatars/ai-amara.svg',
    countryCode: 'NG',
    region: 'West Africa',
    bio: 'Patient defensive master who clears dangerous lone suits early.',
    skillTier: 'advanced',
    playStyle: 'cautious',
    supportedGames: ['bhaabi', 'rung']
  },
  {
    id: 'ai_zaid_traditional',
    displayName: 'Zaid Malik',
    avatarUrl: '/assets/avatars/ai-zaid.svg',
    countryCode: 'PK',
    region: 'South Asia',
    bio: 'Classical street-rules player familiar with traditional tricks.',
    skillTier: 'casual',
    playStyle: 'traditional',
    supportedGames: ['bhaabi']
  },
  {
    id: 'ai_chloe_methodical',
    displayName: 'Chloé Dubois',
    avatarUrl: '/assets/avatars/ai-chloe.svg',
    countryCode: 'FR',
    region: 'Western Europe',
    bio: 'Methodical player with a sharp sense for penalty card distribution.',
    skillTier: 'intermediate',
    playStyle: 'balanced',
    supportedGames: ['bhaabi', 'rung']
  }
];

export class ComputerPlayerRegistry {
  public static getAllProfiles(): ReadonlyArray<ComputerPlayerProfile> {
    return CURATED_INTERNATIONAL_AI_POPULATION;
  }

  public static getProfileById(id: string): ComputerPlayerProfile | undefined {
    return CURATED_INTERNATIONAL_AI_POPULATION.find(p => p.id === id);
  }

  public static selectDistinctProfiles(count: number, excludedIds: string[] = []): ComputerPlayerProfile[] {
    const available = CURATED_INTERNATIONAL_AI_POPULATION.filter(p => !excludedIds.includes(p.id));
    const selected: ComputerPlayerProfile[] = [];
    const pool = [...available];

    while (selected.length < count && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      const picked = pool.splice(idx, 1)[0];
      if (picked) {
        selected.push(picked);
      }
    }

    return selected;
  }
}

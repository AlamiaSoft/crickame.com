import { PoolSaveData } from './types';
import { getTotalStars } from './stages';

export interface CueSkinDef {
  id: string;
  name: string;
  tagline: string;
  unlockStars: number;
  unlockDailyStreak?: number;
  tipColor: string;
  ferruleColor: string;
  shaftLight: string;
  shaftDark: string;
  collarColor: string;
  buttPrimary: string;
  buttAccent: string;
  inlayColor: string;
  chalkColor: string;
  trailColor: string;
}

export const CUE_SKINS: CueSkinDef[] = [
  {
    id: 'gamepad_pulse',
    name: 'GAMEPAD Pulse',
    tagline: 'Obsidian cyber-shaft with electric cyan laser trace',
    unlockStars: 0,
    tipColor: '#00f0ff',
    ferruleColor: '#e0f2fe',
    shaftLight: '#334155',
    shaftDark: '#0b1120',
    collarColor: '#00f0ff',
    buttPrimary: '#090d18',
    buttAccent: '#020617',
    inlayColor: '#00f0ff',
    chalkColor: '#00f0ff',
    trailColor: 'rgba(0, 240, 255, 0.72)',
  },
  {
    id: 'classic_maple',
    name: 'Classic Maple',
    tagline: 'Balanced tournament ash & ebony wrap',
    unlockStars: 0,
    tipColor: '#38bdf8',
    ferruleColor: '#f8fafc',
    shaftLight: '#fef3c7',
    shaftDark: '#d97706',
    collarColor: '#f59e0b',
    buttPrimary: '#1e293b',
    buttAccent: '#0f172a',
    inlayColor: '#fbbf24',
    chalkColor: '#38bdf8',
    trailColor: 'rgba(255, 255, 255, 0.45)',
  },
  {
    id: 'walnut_brass',
    name: 'Walnut Sovereign',
    tagline: 'Hand-rubbed dark walnut with brass diamonds',
    unlockStars: 4,
    tipColor: '#22d3ee',
    ferruleColor: '#fef9c3',
    shaftLight: '#d6a26c',
    shaftDark: '#7c3f18',
    collarColor: '#fbbf24',
    buttPrimary: '#3b1d0c',
    buttAccent: '#1c0d05',
    inlayColor: '#fde68a',
    chalkColor: '#fbbf24',
    trailColor: 'rgba(251, 191, 36, 0.5)',
  },
  {
    id: 'carbon_pro',
    name: 'Carbon Stealth',
    tagline: 'Low-deflection woven graphite & titanium',
    unlockStars: 10,
    tipColor: '#06b6d4',
    ferruleColor: '#cbd5e1',
    shaftLight: '#475569',
    shaftDark: '#1e293b',
    collarColor: '#38bdf8',
    buttPrimary: '#0f172a',
    buttAccent: '#020617',
    inlayColor: '#38bdf8',
    chalkColor: '#06b6d4',
    trailColor: 'rgba(56, 189, 248, 0.55)',
  },
  {
    id: 'glacier_crystal',
    name: 'Glacier Crystal',
    tagline: 'Frosted sapphire shaft with arctic frost dust',
    unlockStars: 18,
    tipColor: '#7dd3fc',
    ferruleColor: '#ffffff',
    shaftLight: '#e0f2fe',
    shaftDark: '#0284c7',
    collarColor: '#e2e8f0',
    buttPrimary: '#0c4a6e',
    buttAccent: '#082f49',
    inlayColor: '#bae6fd',
    chalkColor: '#bae6fd',
    trailColor: 'rgba(125, 211, 252, 0.65)',
  },
  {
    id: 'neon_prism',
    name: 'Neon Prism',
    tagline: 'Obsidian arcade cue with magenta-cyan plasma',
    unlockStars: 26,
    tipColor: '#f472b6',
    ferruleColor: '#f8fafc',
    shaftLight: '#c084fc',
    shaftDark: '#4c1d95',
    collarColor: '#22d3ee',
    buttPrimary: '#1e1b4b',
    buttAccent: '#09071a',
    inlayColor: '#f43f5e',
    chalkColor: '#f472b6',
    trailColor: 'rgba(244, 114, 182, 0.65)',
  },
  {
    id: 'legend_gold',
    name: '8-Ball Legend Gold',
    tagline: 'Fluted 24K gold championship crown cue',
    unlockStars: 36,
    unlockDailyStreak: 1,
    tipColor: '#fbbf24',
    ferruleColor: '#fef3c7',
    shaftLight: '#fde68a',
    shaftDark: '#b45309',
    collarColor: '#ffffff',
    buttPrimary: '#111827',
    buttAccent: '#030712',
    inlayColor: '#f59e0b',
    chalkColor: '#fde68a',
    trailColor: 'rgba(253, 224, 71, 0.72)',
  },
];

export function isCueUnlocked(cue: CueSkinDef, save: PoolSaveData): boolean {
  const stars = getTotalStars(save);
  if (stars >= cue.unlockStars) return true;
  if (cue.unlockDailyStreak && save.dailyStreak >= cue.unlockDailyStreak) return true;
  return false;
}

export function getCueSkinById(id?: string): CueSkinDef {
  return CUE_SKINS.find((c) => c.id === id) ?? CUE_SKINS[0];
}

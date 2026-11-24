import type {
  PianoKeyColors,
  PianoKeyDefinition,
  PianoSkinDefinition,
  PianoSkinId,
} from './types';

interface SolfegeInfo {
  solfege: string;
  animalEmoji: string;
  animalName: string;
  color: string;
  activeColor: string;
  textColor: string;
}

export const KIDS_SOLFEGE_MAP: Record<string, SolfegeInfo> = {
  C: {
    solfege: 'Do',
    animalEmoji: '🐱',
    animalName: 'Cat',
    color: '#EF4444',
    activeColor: '#DC2626',
    textColor: '#FFFFFF',
  },
  D: {
    solfege: 'Re',
    animalEmoji: '🐶',
    animalName: 'Dog',
    color: '#F97316',
    activeColor: '#EA580C',
    textColor: '#FFFFFF',
  },
  E: {
    solfege: 'Mi',
    animalEmoji: '🐘',
    animalName: 'Elephant',
    color: '#FACC15',
    activeColor: '#EAB308',
    textColor: '#1E293B',
  },
  F: {
    solfege: 'Fa',
    animalEmoji: '🐸',
    animalName: 'Frog',
    color: '#22C55E',
    activeColor: '#16A34A',
    textColor: '#FFFFFF',
  },
  G: {
    solfege: 'Sol',
    animalEmoji: '🦒',
    animalName: 'Giraffe',
    color: '#06B6D4',
    activeColor: '#0891B2',
    textColor: '#FFFFFF',
  },
  A: {
    solfege: 'La',
    animalEmoji: '🐊',
    animalName: 'Alligator',
    color: '#3B82F6',
    activeColor: '#2563EB',
    textColor: '#FFFFFF',
  },
  B: {
    solfege: 'Ti',
    animalEmoji: '🐻',
    animalName: 'Bear',
    color: '#8B5CF6',
    activeColor: '#7C3AED',
    textColor: '#FFFFFF',
  },
};

export const PIANO_SKINS: Record<PianoSkinId, PianoSkinDefinition> = {
  kids_rainbow: {
    id: 'kids_rainbow',
    label: 'Kids Rainbow',
    housingBackground: '#FFF8EC',
    housingBorder: '#F3D9B1',
    accentColor: '#F97316',
    showAnimalIcons: true,
    showSolfege: true,
    octaveMarkerColor: '#EA580C',
    getKeyColors(key: PianoKeyDefinition): PianoKeyColors {
      if (key.isBlack) {
        return {
          idleBackground: '#2B2D42',
          activeBackground: '#F59E0B',
          targetBackground: '#FB923C',
          textColor: '#F8FAFC',
          borderColor: '#1E2030',
        };
      }
      const base = KIDS_SOLFEGE_MAP[key.pitchClass] ?? KIDS_SOLFEGE_MAP.C!;
      return {
        idleBackground: base?.color || '#EF4444',
        activeBackground: base?.activeColor || '#DC2626',
        targetBackground: '#FEF08A',
        textColor: base?.textColor || '#FFFFFF',
        borderColor: 'rgba(15, 23, 42, 0.16)',
      };
    },
  },
  adult_studio: {
    id: 'adult_studio',
    label: 'Adult Studio Ivory',
    housingBackground: '#141518',
    housingBorder: '#2C2E35',
    accentColor: '#D4AF37',
    showAnimalIcons: false,
    showSolfege: false,
    octaveMarkerColor: '#D4AF37',
    getKeyColors(key: PianoKeyDefinition): PianoKeyColors {
      if (key.isBlack) {
        return {
          idleBackground: '#18181C',
          activeBackground: '#D4AF37',
          targetBackground: '#B89228',
          textColor: '#E5E7EB',
          borderColor: '#09090B',
        };
      }
      return {
        idleBackground: '#FAF7F0',
        activeBackground: '#EFE4C4',
        targetBackground: '#FDE68A',
        textColor: '#27272A',
        borderColor: '#D6D0C4',
      };
    },
  },
};

export function getPianoSkin(skinId: PianoSkinId): PianoSkinDefinition {
  return PIANO_SKINS[skinId];
}

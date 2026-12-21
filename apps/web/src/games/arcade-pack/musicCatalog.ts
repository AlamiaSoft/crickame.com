import type { BuiltInTrackId } from './musicSynthesizer';

export interface MusicTrackDefinition {
  id: string;
  title: string;
  mood: string;
  bpm: number;
  /** Built-in mastered synth track ID, or omit when supplying external .ogg/.mp3 URLs */
  builtInId?: BuiltInTrackId;
  /**
   * Drop-in Howler.js sources for adding your own music quickly:
   * Put files in /public/audio/ and list OGG first with MP3/M4A fallback for iOS Safari:
   *   src: ['/audio/arena-theme.ogg', '/audio/arena-theme.mp3']
   */
  src?: string[];
  format?: string[];
}

export const MUSIC_CATALOG: MusicTrackDefinition[] = [
  {
    id: 'sunstone',
    title: 'Sunstone Pulse',
    mood: 'Warm Arcade Funk',
    bpm: 120,
    builtInId: 'sunstone',
  },
  {
    id: 'obsidian',
    title: 'Obsidian Drift',
    mood: 'Deep Tactical Groove',
    bpm: 114,
    builtInId: 'obsidian',
  },
  {
    id: 'citadel',
    title: 'Citadel Rush',
    mood: 'Driving Arena Tempo',
    bpm: 126,
    builtInId: 'citadel',
  },
];

import { noteNameToMidi, type SongDefinition } from '../../audio/song-catalog';
import type {
  GuidedFallingNote,
  GuidedHitResult,
  GuidedJudgement,
  GuidedModeSnapshot,
} from './types';

interface TimelineEntry {
  index: number;
  note: string;
  midi: number;
  freq: number;
  lyric?: string;
  startTimeSec: number;
  durationSec: number;
  endTimeSec: number;
  hit: boolean;
  missed: boolean;
  judgement?: GuidedJudgement;
}

export interface GuidedModeOptions {
  lookAheadSec?: number;
  waitMode?: boolean;
  perfectWindowSec?: number;
  greatWindowSec?: number;
  lateWindowSec?: number;
}

/**
 * Guided Play-Along (Falling Notes / Synthesia) controller.
 * Pure TypeScript state machine with zero DOM/timer dependencies;
 * drive it from requestAnimationFrame or unit tests via `update(deltaSec)`.
 */
export class GuidedPlayAlongController {
  private song: SongDefinition;
  private entries: TimelineEntry[] = [];
  private totalDurationSec = 0;

  private lookAheadSec: number;
  private waitMode: boolean;
  private perfectWindowSec: number;
  private greatWindowSec: number;
  private lateWindowSec: number;

  private playing = false;
  private paused = false;
  private completed = false;
  private elapsedSec = 0;

  private score = 0;
  private streak = 0;
  private maxStreak = 0;
  private hitsCount = 0;
  private currentLyric = '';

  constructor(song: SongDefinition, options: GuidedModeOptions = {}) {
    this.song = song;
    this.lookAheadSec = options.lookAheadSec ?? 2.4;
    this.waitMode = options.waitMode ?? false;
    this.perfectWindowSec = options.perfectWindowSec ?? 0.1;
    this.greatWindowSec = options.greatWindowSec ?? 0.2;
    this.lateWindowSec = options.lateWindowSec ?? 0.35;
    this.buildTimeline(song);
  }

  private buildTimeline(song: SongDefinition): void {
    const secondsPerBeat = 60 / Math.max(30, song.bpm);
    let cursor = 0.8; // Gentle 0.8s lead-in before first note hits

    this.entries = song.notes.map((n, index) => {
      const durationSec = Math.max(0.15, n.durationBeats * secondsPerBeat);
      const entry: TimelineEntry = {
        index,
        note: n.note,
        midi: noteNameToMidi(n.note),
        freq: n.freq,
        lyric: n.lyric,
        startTimeSec: cursor,
        durationSec,
        endTimeSec: cursor + durationSec,
        hit: false,
        missed: false,
      };
      cursor += durationSec;
      return entry;
    });

    this.totalDurationSec = cursor + 0.5;
  }

  public loadSong(song: SongDefinition): void {
    this.song = song;
    this.buildTimeline(song);
    this.reset();
  }

  public setWaitMode(enabled: boolean): void {
    this.waitMode = enabled;
  }

  public start(): void {
    this.reset();
    this.playing = true;
    this.paused = false;
  }

  public pause(): void {
    if (this.playing) {
      this.paused = true;
    }
  }

  public resume(): void {
    if (this.playing) {
      this.paused = false;
    }
  }

  public stop(): void {
    this.playing = false;
    this.paused = false;
  }

  public reset(): void {
    this.elapsedSec = 0;
    this.completed = false;
    this.paused = false;
    this.score = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.hitsCount = 0;
    this.currentLyric = '';
    for (const entry of this.entries) {
      entry.hit = false;
      entry.missed = false;
      entry.judgement = undefined;
    }
  }

  public seek(timeSec: number): void {
    this.elapsedSec = Math.max(0, Math.min(this.totalDurationSec, timeSec));
  }

  public update(deltaSec: number): GuidedModeSnapshot {
    if (!this.playing || this.paused || this.completed || deltaSec <= 0) {
      return this.getSnapshot();
    }

    const stepSize = 0.05;
    let remaining = deltaSec;
    while (remaining > 0 && this.playing && !this.paused && !this.completed) {
      const dt = Math.min(stepSize, remaining);
      remaining -= dt;
      this.stepSimulation(dt);
    }

    return this.getSnapshot();
  }

  private stepSimulation(dt: number): void {
    const nextPending = this.entries.find((e) => !e.hit && !e.missed);

    if (this.waitMode && nextPending) {
      // Advance up to the exact target beat and hold until player hits the note
      const nextTime = this.elapsedSec + dt;
      if (nextTime >= nextPending.startTimeSec) {
        this.elapsedSec = nextPending.startTimeSec;
        if (nextPending.lyric) {
          this.currentLyric = nextPending.lyric;
        }
      } else {
        this.elapsedSec = nextTime;
      }
    } else {
      this.elapsedSec += dt;
      // Mark notes whose late window has elapsed as missed
      for (const entry of this.entries) {
        if (!entry.hit && !entry.missed) {
          if (this.elapsedSec - entry.startTimeSec > this.lateWindowSec) {
            entry.missed = true;
            entry.judgement = 'miss';
            this.streak = 0;
          }
        }
      }
    }

    // Update current lyric to most recent reached note with a lyric
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      if (!e) continue;
      if (e.lyric && (e.hit || this.elapsedSec >= e.startTimeSec - 0.15)) {
        this.currentLyric = e.lyric;
        break;
      }
    }

    const allResolved = this.entries.every((e) => e.hit || e.missed);
    if (allResolved || (!this.waitMode && this.elapsedSec >= this.totalDurationSec)) {
      this.completed = true;
      this.playing = false;
    }
  }

  /**
   * Evaluates a user-pressed note against active/incoming target notes.
   * Matches by MIDI number (or pitch class fallback if outside displayed octaves).
   */
  public handleNoteHit(playedNote: string): GuidedHitResult {
    const playedMidi = noteNameToMidi(playedNote);
    const expectedNotes = this.getTargetNotes();

    if (!this.playing || this.completed) {
      return { matched: false, pointsAwarded: 0, expectedNotes };
    }

    // Find closest unresolved note within the hit window (or next pending in waitMode)
    let candidate: TimelineEntry | undefined;
    if (this.waitMode) {
      const nextPending = this.entries.find((e) => !e.hit && !e.missed);
      if (
        nextPending &&
        nextPending.startTimeSec - this.elapsedSec <= 0.45 &&
        this.isMidiMatch(playedMidi, nextPending.midi)
      ) {
        candidate = nextPending;
      }
    } else {
      let bestDelta = Infinity;
      for (const entry of this.entries) {
        if (entry.hit || entry.missed) continue;
        const delta = Math.abs(this.elapsedSec - entry.startTimeSec);
        if (delta <= this.lateWindowSec && this.isMidiMatch(playedMidi, entry.midi)) {
          if (delta < bestDelta) {
            bestDelta = delta;
            candidate = entry;
          }
        }
      }
    }

    if (!candidate) {
      return { matched: false, pointsAwarded: 0, expectedNotes };
    }

    const absDelta = Math.abs(this.elapsedSec - candidate.startTimeSec);
    let judgement: GuidedJudgement = 'late';
    let points = 35;

    if (absDelta <= this.perfectWindowSec) {
      judgement = 'perfect';
      points = 100;
    } else if (absDelta <= this.greatWindowSec) {
      judgement = 'great';
      points = 65;
    }

    candidate.hit = true;
    candidate.judgement = judgement;
    if (candidate.lyric) {
      this.currentLyric = candidate.lyric;
    }

    this.hitsCount += 1;
    this.streak += 1;
    if (this.streak > this.maxStreak) {
      this.maxStreak = this.streak;
    }
    this.score += points;

    if (this.entries.every((e) => e.hit || e.missed)) {
      this.completed = true;
      this.playing = false;
    }

    return {
      matched: true,
      judgement,
      pointsAwarded: points,
      noteIndex: candidate.index,
      expectedNotes: this.getTargetNotes(),
    };
  }

  private isMidiMatch(playedMidi: number, targetMidi: number): boolean {
    if (playedMidi === targetMidi) return true;
    // Allow octave-folded match so 2-octave keyboards can still play songs spanning C4..B5
    return ((playedMidi % 12) + 12) % 12 === ((targetMidi % 12) + 12) % 12;
  }

  public getTargetNotes(): string[] {
    const active: string[] = [];
    if (this.waitMode) {
      const next = this.entries.find((e) => !e.hit && !e.missed);
      if (next && next.startTimeSec - this.elapsedSec <= 0.6) {
        active.push(next.note);
      }
      return active;
    }

    for (const entry of this.entries) {
      if (entry.hit || entry.missed) continue;
      if (
        this.elapsedSec >= entry.startTimeSec - this.greatWindowSec &&
        this.elapsedSec <= entry.startTimeSec + this.lateWindowSec
      ) {
        active.push(entry.note);
      }
    }

    if (active.length === 0) {
      const next = this.entries.find((e) => !e.hit && !e.missed);
      if (next && next.startTimeSec - this.elapsedSec <= 0.45) {
        active.push(next.note);
      }
    }
    return active;
  }

  public getSnapshot(): GuidedModeSnapshot {
    const windowStart = this.elapsedSec - 0.3;
    const windowEnd = this.elapsedSec + this.lookAheadSec;

    const visibleNotes: GuidedFallingNote[] = [];
    for (const entry of this.entries) {
      if (entry.hit) continue;
      if (entry.endTimeSec < windowStart || entry.startTimeSec > windowEnd) {
        continue;
      }
      const timeUntilHit = entry.startTimeSec - this.elapsedSec;
      const yProgress = Math.max(
        0,
        Math.min(1.15, 1 - timeUntilHit / this.lookAheadSec)
      );
      const heightProgress = Math.max(
        0.04,
        entry.durationSec / this.lookAheadSec
      );
      visibleNotes.push({
        ...entry,
        yProgress,
        heightProgress,
      });
    }

    return {
      songId: this.song.id,
      songTitle: this.song.title,
      playing: this.playing,
      paused: this.paused,
      waitMode: this.waitMode,
      completed: this.completed,
      elapsedSec: this.elapsedSec,
      totalDurationSec: this.totalDurationSec,
      score: this.score,
      streak: this.streak,
      maxStreak: this.maxStreak,
      hitsCount: this.hitsCount,
      totalNotes: this.entries.length,
      targetNotes: this.getTargetNotes(),
      visibleNotes,
      currentLyric: this.currentLyric,
    };
  }
}

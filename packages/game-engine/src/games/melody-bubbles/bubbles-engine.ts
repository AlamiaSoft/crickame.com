import { SONG_CATALOG, type MelodyNote, type SongDefinition } from '../../audio/song-catalog';
import { MelodyBubblesAudio } from './bubbles-audio';
import type {
  ActiveBubble,
  BubbleParticle,
  BubblePopResult,
  BubbleTimingJudgement,
  MelodyBubblesMode,
  MelodyBubblesOptions,
  MelodyBubblesSnapshot,
} from './types';

export const MAX_ACTIVE_BUBBLES = 6;

const KIDS_BUBBLE_PALETTE = [
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#06B6D4',
  '#3B82F6',
  '#8B5CF6',
] as const;

const ADULT_ORB_PALETTE = [
  '#93C5FD',
  '#A5B4FC',
  '#67E8F9',
  '#C4B5FD',
  '#5EEAD4',
] as const;

export function evaluateBubbleTiming(absDeltaMs: number): {
  judgement: BubbleTimingJudgement;
  points: number;
} {
  if (absDeltaMs <= 45) {
    return { judgement: 'perfect', points: 100 };
  }
  if (absDeltaMs <= 90) {
    return { judgement: 'great', points: 50 };
  }
  return { judgement: 'early_late', points: 20 };
}

export class MelodyBubblesEngine {
  private mode: MelodyBubblesMode;
  private song: SongDefinition;
  private maxActiveBubbles: number;
  private audio: MelodyBubblesAudio;

  private running = false;
  private paused = false;
  private completed = false;
  private elapsedSec = 0;
  private spawnTimerSec = 0;
  private nextBubbleId = 1;
  private nextParticleId = 1;

  private melodyIndex = 0;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private ambientPadActive = false;

  private lastPlayedNote?: MelodyNote;
  private lastJudgement?: BubbleTimingJudgement;
  private lastTimingDeltaMs?: number;

  private bubbles: ActiveBubble[] = [];
  private particles: BubbleParticle[] = [];

  constructor(options: MelodyBubblesOptions = {}) {
    this.mode = options.mode ?? 'kids';
    this.song = options.song ?? SONG_CATALOG[0]!;
    this.maxActiveBubbles = Math.min(
      MAX_ACTIVE_BUBBLES,
      Math.max(1, options.maxActiveBubbles ?? MAX_ACTIVE_BUBBLES)
    );
    this.audio = new MelodyBubblesAudio(options.audioContext);
  }

  public getAudio(): MelodyBubblesAudio {
    return this.audio;
  }

  public attachAudioContext(ctx: AudioContext): void {
    this.audio.attachContext(ctx);
  }

  public setMode(mode: MelodyBubblesMode): void {
    this.mode = mode;
    if (mode === 'kids') {
      this.ambientPadActive = false;
      this.audio.setAmbientPadActive(false);
    }
  }

  public getMode(): MelodyBubblesMode {
    return this.mode;
  }

  public setSong(song: SongDefinition): void {
    this.song = song;
    this.reset();
  }

  public getSong(): SongDefinition {
    return this.song;
  }

  public getSpawnIntervalSec(): number {
    return 60 / Math.max(30, this.song.bpm);
  }

  public getApproachLeadSec(): number {
    // 2 musical beats after spawn, the timing ring lands exactly at 1.0x
    return this.getSpawnIntervalSec() * 2;
  }

  public start(): MelodyBubblesSnapshot {
    this.reset();
    this.running = true;
    this.paused = false;
    // Spawn initial bubble immediately so the stage feels alive right away
    this.spawnBubble();
    return this.getSnapshot();
  }

  public pause(): void {
    if (this.running) {
      this.paused = true;
    }
  }

  public resume(): void {
    if (this.running) {
      this.paused = false;
    }
  }

  public stop(): void {
    this.running = false;
    this.paused = false;
    this.ambientPadActive = false;
    this.audio.setAmbientPadActive(false);
  }

  public reset(): void {
    this.running = false;
    this.paused = false;
    this.completed = false;
    this.elapsedSec = 0;
    this.spawnTimerSec = 0;
    this.melodyIndex = 0;
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.ambientPadActive = false;
    this.lastPlayedNote = undefined;
    this.lastJudgement = undefined;
    this.lastTimingDeltaMs = undefined;
    this.bubbles = [];
    this.particles = [];
    this.audio.setAmbientPadActive(false);
  }

  public spawnBubble(): ActiveBubble | null {
    if (this.bubbles.length >= this.maxActiveBubbles || this.completed) {
      return null;
    }

    const id = this.nextBubbleId++;
    const approachLeadSec = this.getApproachLeadSec();
    // Spread horizontal spawns smoothly across 0.14..0.86
    const baseX = 0.14 + (((id * 0.37) + Math.random() * 0.25) % 0.72);
    const palette =
      this.mode === 'kids' ? KIDS_BUBBLE_PALETTE : ADULT_ORB_PALETTE;
    const color = palette[(id - 1) % palette.length]!;

    const bubble: ActiveBubble = {
      id,
      x: baseX,
      y: 1.06,
      baseX,
      radiusNorm: this.mode === 'kids' ? 0.078 : 0.058,
      speedPerSec:
        this.mode === 'kids'
          ? 0.14 + (id % 3) * 0.02
          : 0.17 + (id % 3) * 0.025,
      swayAmp: 0.025 + (id % 4) * 0.008,
      swayFreq: 1.4 + (id % 3) * 0.45,
      swayPhase: (id * 1.3) % (Math.PI * 2),
      ageSec: 0,
      color,
      displayNumber: ((id - 1) % 8) + 1,
      iconType: id % 4 === 0 ? 'star' : 'number',
      targetBeatTimeSec: this.elapsedSec + approachLeadSec,
      ringScale: 2.2,
    };

    this.bubbles.push(bubble);
    return bubble;
  }

  public update(deltaSec: number): MelodyBubblesSnapshot {
    const dt = Math.max(0, Math.min(0.25, deltaSec));

    // Update particles even after final pop so celebratory bursts finish cleanly
    this.updateParticles(dt);

    if (!this.running || this.paused || this.completed) {
      return this.getSnapshot();
    }

    this.elapsedSec += dt;
    this.spawnTimerSec += dt;

    const spawnInterval = this.getSpawnIntervalSec();
    while (this.spawnTimerSec >= spawnInterval) {
      this.spawnTimerSec -= spawnInterval;
      if (this.bubbles.length < this.maxActiveBubbles) {
        this.spawnBubble();
      }
    }

    const approachLeadSec = this.getApproachLeadSec();
    const surviving: ActiveBubble[] = [];

    for (const b of this.bubbles) {
      b.ageSec += dt;
      b.y -= b.speedPerSec * dt;
      b.x = Math.max(
        0.08,
        Math.min(
          0.92,
          b.baseX + Math.sin(b.ageSec * b.swayFreq + b.swayPhase) * b.swayAmp
        )
      );

      const timeUntilBeat = b.targetBeatTimeSec - this.elapsedSec;
      b.ringScale = Math.max(
        0.55,
        1 + (timeUntilBeat / Math.max(0.1, approachLeadSec)) * 1.2
      );

      if (b.y > -0.12) {
        surviving.push(b);
      } else if (this.mode === 'adult') {
        // Adult mode resets combo on missed orb; Kids mode never penalizes!
        this.combo = 0;
        if (this.ambientPadActive) {
          this.ambientPadActive = false;
          this.audio.setAmbientPadActive(false);
        }
      }
    }

    this.bubbles = surviving;
    return this.getSnapshot();
  }

  private updateParticles(dt: number): void {
    const alive: BubbleParticle[] = [];
    for (const p of this.particles) {
      p.lifeSec += dt;
      if (p.lifeSec >= p.maxLifeSec) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.shape !== 'ripple') {
        p.vy += 0.35 * dt; // Gentle confetti gravity
      }
      alive.push(p);
    }
    this.particles = alive;
  }

  /**
   * Pops a bubble by normalized canvas coordinates (0..1 x, 0..1 y).
   * Returns null if no bubble covers the pointer coordinate.
   */
  public popBubbleAt(
    normX: number,
    normY: number,
    aspectRatio = 1
  ): BubblePopResult | null {
    // Check topmost/newest bubbles first
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      if (!b) continue;
      const dx = (normX - b.x) * aspectRatio;
      const dy = normY - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= b.radiusNorm * 1.25) {
        return this.popBubble(b.id);
      }
    }
    return null;
  }

  /**
   * Pops a specific bubble by ID.
   * Implements the "Melody Guarantee": always plays the next sequential note
   * in the active song so the melody stays 100% intact.
   */
  public popBubble(bubbleId: number): BubblePopResult {
    const idx = this.bubbles.findIndex((b) => b.id === bubbleId);
    if (idx === -1 || this.completed) {
      return {
        popped: false,
        bubbleId,
        noteIndex: this.melodyIndex,
        pointsAwarded: 0,
        combo: this.combo,
        ambientPadTriggered: false,
        songCompleted: this.completed,
      };
    }

    const bubble = this.bubbles.splice(idx, 1)[0];
    if (!bubble) {
      return {
        popped: false,
        bubbleId,
        noteIndex: this.melodyIndex,
        pointsAwarded: 0,
        combo: this.combo,
        ambientPadTriggered: false,
        songCompleted: this.completed,
      };
    }

    // Melody Guarantee: pull next sequential note in the active song
    const noteIndex = this.melodyIndex;
    const note = this.song.notes[noteIndex];
    this.melodyIndex += 1;
    this.lastPlayedNote = note;

    let pointsAwarded = 50;
    let judgement: BubbleTimingJudgement | undefined;
    let timingDeltaMs: number | undefined;
    let shimmer = false;
    let ambientPadTriggered = false;

    if (this.mode === 'adult') {
      timingDeltaMs = Math.round(
        (this.elapsedSec - bubble.targetBeatTimeSec) * 1000
      );
      const evalResult = evaluateBubbleTiming(Math.abs(timingDeltaMs));
      judgement = evalResult.judgement;
      pointsAwarded = evalResult.points;
      this.lastJudgement = judgement;
      this.lastTimingDeltaMs = timingDeltaMs;

      if (judgement === 'perfect') {
        shimmer = true;
        this.combo += 1;
      } else if (judgement === 'great') {
        this.combo += 1;
      } else {
        this.combo = 0;
      }

      if (this.combo > this.maxCombo) {
        this.maxCombo = this.combo;
      }

      const shouldPadBeActive = this.combo > 10;
      if (shouldPadBeActive && !this.ambientPadActive) {
        ambientPadTriggered = true;
      }
      this.ambientPadActive = shouldPadBeActive;
      this.audio.setAmbientPadActive(
        this.ambientPadActive,
        note?.freq ?? 261.63
      );
    } else {
      // Kids mode: gentle reward on every pop, zero penalty
      this.combo += 1;
      if (this.combo > this.maxCombo) {
        this.maxCombo = this.combo;
      }
      this.lastJudgement = undefined;
      this.lastTimingDeltaMs = undefined;
    }

    this.score += pointsAwarded;

    // Emit celebration particles
    this.emitPopParticles(bubble);

    // Play the guaranteed melody note
    if (note) {
      const noteDur = note.durationBeats * this.getSpawnIntervalSec();
      this.audio.playMelodyNote(note.freq, noteDur, shimmer);
    }

    const songCompleted = this.melodyIndex >= this.song.notes.length;
    if (songCompleted) {
      this.completed = true;
      this.running = false;
      this.ambientPadActive = false;
      this.audio.setAmbientPadActive(false);
    }

    return {
      popped: true,
      bubbleId,
      playedNote: note,
      noteIndex,
      judgement,
      timingDeltaMs,
      pointsAwarded,
      combo: this.combo,
      ambientPadTriggered,
      songCompleted,
    };
  }

  private emitPopParticles(bubble: ActiveBubble): void {
    if (this.mode === 'kids') {
      const count = 10;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
        const speed = 0.22 + Math.random() * 0.25;
        this.particles.push({
          id: this.nextParticleId++,
          x: bubble.x,
          y: bubble.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.12,
          color: KIDS_BUBBLE_PALETTE[(i + bubble.id) % KIDS_BUBBLE_PALETTE.length]!,
          shape: i % 2 === 0 ? 'star' : 'confetti',
          lifeSec: 0,
          maxLifeSec: 0.75,
        });
      }
    } else {
      this.particles.push({
        id: this.nextParticleId++,
        x: bubble.x,
        y: bubble.y,
        vx: 0,
        vy: 0,
        color: bubble.color,
        shape: 'ripple',
        lifeSec: 0,
        maxLifeSec: 0.48,
      });
    }
  }

  public getSnapshot(): MelodyBubblesSnapshot {
    return {
      mode: this.mode,
      songId: this.song.id,
      songTitle: this.song.title,
      running: this.running,
      paused: this.paused,
      completed: this.completed,
      elapsedSec: this.elapsedSec,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      ambientPadActive: this.ambientPadActive,
      notesPlayedCount: this.melodyIndex,
      totalNotesCount: this.song.notes.length,
      nextExpectedNote: this.song.notes[this.melodyIndex],
      lastPlayedNote: this.lastPlayedNote,
      lastJudgement: this.lastJudgement,
      lastTimingDeltaMs: this.lastTimingDeltaMs,
      bubbles: this.bubbles.map((b) => ({ ...b })),
      particles: this.particles.map((p) => ({ ...p })),
    };
  }
}

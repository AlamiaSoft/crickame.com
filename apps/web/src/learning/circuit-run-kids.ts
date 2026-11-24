/**
 * GamePad Kids Zone: Circuit Run (Kids Edition) - "Star Runner & Pet Trails"
 * Tactile, forgiving path-tracing puzzle designed for ages 2–12.
 * Zero sudden death, reversible 1-tap rewinds, musical scale chimes on checkpoints.
 */

import { recordKidsActivity } from './kids-progress';
import { awardRandomCollectible, getTrophyCatalog } from './collectibles';

export interface CircuitCell {
  index: number;
  row: number;
  col: number;
  checkpointNumber: number; // 0: regular cell, 1..K: sequential checkpoints
  checkpointLabel?: string;
  isVisited: boolean;
  isCurrent: boolean;
}

export interface CircuitRunKidsLevel {
  rows: number;
  cols: number;
  checkpoints: Array<{ cellIndex: number; number: number; emoji?: string }>;
  ageBand: '2-4' | '5-8' | '9-12';
}

export interface MascotBuddy {
  id: string;
  name: string;
  emoji: string;
  cheerPhrase: string;
}

export interface StepResult {
  success: boolean;
  reason?: 'not_adjacent' | 'checkpoint_order' | 'completed' | 'rewound';
  message?: string;
  suggestedCell?: number;
}

export const DEFAULT_MASCOT_BUDDIES: MascotBuddy[] = [
  { id: 'leo', name: 'Leo the Lion', emoji: '🦁', cheerPhrase: "You've got this! Step by step!" },
  { id: 'pip', name: 'Pip the Chick', emoji: '🐥', cheerPhrase: "Peep peep! What a fun trail!" },
  { id: 'sparky', name: 'Sparky the Robot', emoji: '🤖', cheerPhrase: "Beep boop! Star power activated!" },
  { id: 'ollie', name: 'Ollie the Owl', emoji: '🦉', cheerPhrase: "Whoo whoo! Great thinking!" }
];

export class CircuitRunKidsEngine {
  private audioCtx: AudioContext | null = null;
  public rows: number = 3;
  public cols: number = 3;
  public cells: CircuitCell[] = [];
  public path: number[] = []; // Sequence of cell indices
  public nextCheckpoint: number = 2; // Next checkpoint to visit (starts after 1)
  public totalCheckpoints: number = 3;
  public isCompleted: boolean = false;
  public startTime: number = Date.now();
  public hintsUsed: number = 0;
  public currentLevel: number = 1; // 1: 2-4, 2: 5-8, 3: 9-12
  public mascotHelperEnabled: boolean = true;
  public activeMascot: MascotBuddy = DEFAULT_MASCOT_BUDDIES[0]!;

  constructor(public age: number = 4) {
    if (typeof localStorage !== 'undefined') {
      this.mascotHelperEnabled = localStorage.getItem('gpad_kids_mascot_helper') !== 'off';
    }
    this.refreshActiveMascot();
    this.initLevel(age);
  }

  public refreshActiveMascot(): void {
    try {
      const catalog = getTrophyCatalog();
      const unlocked = catalog.find((c) => c.unlocked);
      if (unlocked) {
        this.activeMascot = {
          id: unlocked.id,
          name: unlocked.title,
          emoji: unlocked.icon || '🦁',
          cheerPhrase: `Cheering for you! Let's explore together!`
        };
      }
    } catch {
      // Fallback to default
    }
  }

  public toggleMascotHelper(): boolean {
    this.mascotHelperEnabled = !this.mascotHelperEnabled;
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('gpad_kids_mascot_helper', this.mascotHelperEnabled ? 'on' : 'off');
    }
    this.playTone(this.mascotHelperEnabled ? 523.25 : 329.63, 'sine', 0.15);
    return this.mascotHelperEnabled;
  }

  private initAudio() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
  }

  public playTone(freq: number, type: OscillatorType = 'sine', duration: number = 0.18): void {
    try {
      this.initAudio();
      if (!this.audioCtx) return;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      gain.gain.setValueAtTime(0.1, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch {
      // Audio autoplay gracefully handled
    }
  }

  public playCheckpointChime(checkpointNum: number): void {
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 659.25];
    const freq = scale[(checkpointNum - 1) % scale.length] ?? 440;
    this.playTone(freq, 'triangle', 0.25);
  }

  public playWinFanfare(): void {
    const notes = [392.0, 523.25, 659.25, 783.99]; // G4, C5, E5, G5
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, 'triangle', 0.35);
      }, idx * 100);
    });
  }

  public initLevel(age: number): void {
    this.age = age;
    this.isCompleted = false;
    this.hintsUsed = 0;
    this.startTime = Date.now();

    if (age <= 4) {
      this.rows = 3;
      this.cols = 3;
      this.totalCheckpoints = 3;
      this.currentLevel = 1;
    } else if (age <= 8) {
      this.rows = 4;
      this.cols = 4;
      this.totalCheckpoints = 4;
      this.currentLevel = 2;
    } else {
      this.rows = 5;
      this.cols = 5;
      this.totalCheckpoints = 5;
      this.currentLevel = 3;
    }

    const totalCells = this.rows * this.cols;
    this.cells = Array.from({ length: totalCells }, (_, idx) => ({
      index: idx,
      row: Math.floor(idx / this.cols),
      col: idx % this.cols,
      checkpointNumber: 0,
      isVisited: false,
      isCurrent: false
    }));

    // Place checkpoints dynamically along a random valid reachable path
    this.placeReachableCheckpoints();

    // Start at Checkpoint 1
    const startCell = this.cells.find((c) => c.checkpointNumber === 1);
    const startIndex = startCell ? startCell.index : 0;
    this.path = [startIndex];
    this.cells[startIndex]!.isVisited = true;
    this.cells[startIndex]!.isCurrent = true;
    this.nextCheckpoint = 2;
  }

  public getAdjacentNeighbors(idx: number): number[] {
    const cur = this.cells[idx];
    if (!cur) return [];
    const neighbors: number[] = [];
    const deltas = [
      { r: -1, c: 0 },
      { r: 1, c: 0 },
      { r: 0, c: -1 },
      { r: 0, c: 1 }
    ];
    deltas.forEach((d) => {
      const nr = cur.row + d.r;
      const nc = cur.col + d.c;
      if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
        neighbors.push(nr * this.cols + nc);
      }
    });
    return neighbors;
  }

  private placeReachableCheckpoints(): void {
    const totalCells = this.rows * this.cols;
    const emojiThemes = [
      ['🐥', '⭐', '🦆', '🌈', '👑'],
      ['🤖', '⭐', '🚀', '🛸', '🏆'],
      ['🐶', '🦴', '🐾', '🎾', '🥇'],
      ['🐱', '🧶', '🐟', '🥛', '🌟'],
      ['🦁', '🌴', '🍖', '👑', '🏆']
    ];
    const theme = emojiThemes[Math.floor(Math.random() * emojiThemes.length)]!;

    // Generate random walk path with guaranteed reachability
    let walkPath: number[] = [];
    const minLength = this.totalCheckpoints * 2 - 1;

    for (let attempt = 0; attempt < 50; attempt++) {
      const start = Math.floor(Math.random() * totalCells);
      const currentWalk: number[] = [start];
      const visited = new Set<number>([start]);

      let curr = start;
      while (currentWalk.length < minLength + 3) {
        const neighbors = this.getAdjacentNeighbors(curr).filter((n) => !visited.has(n));
        if (neighbors.length === 0) break;
        const next = neighbors[Math.floor(Math.random() * neighbors.length)]!;
        visited.add(next);
        currentWalk.push(next);
        curr = next;
      }

      if (currentWalk.length >= minLength) {
        walkPath = currentWalk;
        break;
      }
    }

    // Deterministic fallback if random walk got boxed in
    if (walkPath.length < minLength) {
      if (this.rows === 3) walkPath = [0, 1, 2, 5, 4, 3, 6, 7, 8];
      else if (this.rows === 4) walkPath = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15];
      else walkPath = [0, 1, 2, 3, 4, 9, 8, 7, 6, 5, 10, 11, 12, 13, 14, 19, 18, 17, 16, 15, 20, 21, 22, 23, 24];
    }

    // Distribute checkpoints along the path
    const stepSize = Math.floor((walkPath.length - 1) / (this.totalCheckpoints - 1));
    for (let i = 0; i < this.totalCheckpoints; i++) {
      const pathIndex = i === this.totalCheckpoints - 1 ? walkPath.length - 1 : i * stepSize;
      const cellIndex = walkPath[pathIndex]!;
      const num = i + 1;
      const emoji = theme[i % theme.length] || '⭐';
      this.cells[cellIndex]!.checkpointNumber = num;
      this.cells[cellIndex]!.checkpointLabel = `${num} ${emoji}`;
    }
  }

  public isAdjacent(idx1: number, idx2: number): boolean {
    const c1 = this.cells[idx1];
    const c2 = this.cells[idx2];
    if (!c1 || !c2) return false;
    const rowDiff = Math.abs(c1.row - c2.row);
    const colDiff = Math.abs(c1.col - c2.col);
    return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
  }

  public stepTo(
    targetIndex: number,
    onUpdate: () => void,
    onComplete: () => void
  ): StepResult {
    if (this.isCompleted) return { success: false, reason: 'completed' };
    const current = this.path[this.path.length - 1];
    if (current === undefined) return { success: false };

    // Check if target is already visited: if so, rewind to it (interactive undo)
    const visitedPos = this.path.indexOf(targetIndex);
    if (visitedPos !== -1 && visitedPos < this.path.length - 1) {
      this.rewindTo(visitedPos);
      onUpdate();
      return {
        success: true,
        reason: 'rewound',
        message: "Backing up! Let's explore another path!"
      };
    }

    // Must be adjacent to current cell
    if (!this.isAdjacent(current, targetIndex)) {
      this.playTone(180, 'sine', 0.1);
      const hintCell = this.getHint();
      return {
        success: false,
        reason: 'not_adjacent',
        message: "Oops! We can only take 1 step at a time to neighboring cells. Try the sparkling cell 👉",
        suggestedCell: hintCell ?? undefined
      };
    }

    const targetCell = this.cells[targetIndex];
    if (!targetCell) return { success: false };

    // Checkpoint order enforcement
    if (targetCell.checkpointNumber > 0 && targetCell.checkpointNumber !== this.nextCheckpoint) {
      if (targetCell.checkpointNumber > this.nextCheckpoint) {
        // Trying to skip a checkpoint: playful chime reminder
        this.playTone(220, 'sine', 0.15);
        const nextCpCell = this.cells.find((c) => c.checkpointNumber === this.nextCheckpoint);
        return {
          success: false,
          reason: 'checkpoint_order',
          message: `Checkpoint ${this.nextCheckpoint} ⭐ is waiting for us first! Let's visit Checkpoint ${this.nextCheckpoint}!`,
          suggestedCell: nextCpCell?.index
        };
      }
    }

    // Step into cell
    this.cells[current]!.isCurrent = false;
    this.path.push(targetIndex);
    targetCell.isVisited = true;
    targetCell.isCurrent = true;

    if (targetCell.checkpointNumber === this.nextCheckpoint) {
      this.playCheckpointChime(this.nextCheckpoint);
      this.nextCheckpoint += 1;
    } else {
      this.playTone(330, 'triangle', 0.08);
    }

    onUpdate();

    // Check completion condition: all checkpoints collected!
    if (this.nextCheckpoint > this.totalCheckpoints) {
      this.isCompleted = true;
      this.playWinFanfare();

      const durationSeconds = Math.max(5, Math.round((Date.now() - this.startTime) / 1000));
      recordKidsActivity({
        activityId: 'circuit-run-kids',
        pillar: 'numbers',
        level: this.currentLevel,
        completed: true,
        attempts: this.path.length,
        durationSeconds,
        hintsUsed: this.hintsUsed
      });
      awardRandomCollectible();

      setTimeout(() => {
        onComplete();
      }, 700);
    }

    return { success: true };
  }

  public undoOneStep(): boolean {
    if (this.path.length <= 1) return false;
    const removed = this.path.pop();
    if (removed !== undefined && this.cells[removed]) {
      this.cells[removed]!.isVisited = false;
      this.cells[removed]!.isCurrent = false;
      if (this.cells[removed]!.checkpointNumber === this.nextCheckpoint - 1) {
        this.nextCheckpoint -= 1;
      }
    }
    const current = this.path[this.path.length - 1];
    if (current !== undefined && this.cells[current]) {
      this.cells[current]!.isCurrent = true;
    }
    this.playTone(260, 'sine', 0.1);
    return true;
  }

  public rewindTo(position: number): void {
    while (this.path.length - 1 > position) {
      const removed = this.path.pop();
      if (removed !== undefined && this.cells[removed]) {
        this.cells[removed]!.isVisited = false;
        this.cells[removed]!.isCurrent = false;
        if (this.cells[removed]!.checkpointNumber === this.nextCheckpoint - 1) {
          this.nextCheckpoint -= 1;
        }
      }
    }
    const current = this.path[this.path.length - 1];
    if (current !== undefined && this.cells[current]) {
      this.cells[current]!.isCurrent = true;
    }
    this.playTone(280, 'sine', 0.12);
  }

  public getHint(): number | null {
    this.hintsUsed += 1;
    const current = this.path[this.path.length - 1];
    if (current === undefined) return null;
    const targetCell = this.cells.find((c) => c.checkpointNumber === this.nextCheckpoint);
    if (!targetCell) return null;

    const cur = this.cells[current]!;
    const deltas = [
      { r: -1, c: 0 }, // Up
      { r: 1, c: 0 },  // Down
      { r: 0, c: -1 }, // Left
      { r: 0, c: 1 }   // Right
    ];

    let bestIndex: number | null = null;
    let minDistance = 999;

    deltas.forEach((d) => {
      const nr = cur.row + d.r;
      const nc = cur.col + d.c;
      if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols) {
        const candidateIdx = nr * this.cols + nc;
        if (!this.path.includes(candidateIdx)) {
          const dist = Math.abs(nr - targetCell.row) + Math.abs(nc - targetCell.col);
          if (dist < minDistance) {
            minDistance = dist;
            bestIndex = candidateIdx;
          }
        }
      }
    });

    return bestIndex;
  }
}

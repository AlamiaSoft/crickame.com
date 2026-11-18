/**
 * GamePad Base Engine Lifecycle Controller (P5-05)
 * Strict 6-state deterministic lifecycle: uninitialized -> ready -> running -> paused -> finished -> disposed.
 */

import type {
  GameLifecycleState,
  IGameLifecycle,
  GameRuntimeConfig,
  ParticipantDescriptor,
} from '@crickiq/shared';

export class BaseLifecycleController implements IGameLifecycle {
  private state: GameLifecycleState = 'uninitialized';
  private summary?: unknown;

  getState(): GameLifecycleState {
    return this.state;
  }

  getSummary(): unknown | undefined {
    return this.summary;
  }

  init(_config: GameRuntimeConfig, _participants: ParticipantDescriptor[]): void {
    if (this.state !== 'uninitialized') {
      throw new Error(`Cannot initialize engine from state '${this.state}'.`);
    }
    this.state = 'ready';
  }

  start(): void {
    if (this.state !== 'ready') {
      throw new Error(`Cannot start engine from state '${this.state}'. Engine must be 'ready'.`);
    }
    this.state = 'running';
  }

  pause(): void {
    if (this.state !== 'running') {
      throw new Error(`Cannot pause engine from state '${this.state}'. Engine must be 'running'.`);
    }
    this.state = 'paused';
  }

  resume(): void {
    if (this.state !== 'paused') {
      throw new Error(`Cannot resume engine from state '${this.state}'. Engine must be 'paused'.`);
    }
    this.state = 'running';
  }

  finish(summary?: unknown): void {
    if (this.state !== 'running' && this.state !== 'paused') {
      throw new Error(`Cannot finish engine from state '${this.state}'. Engine must be 'running' or 'paused'.`);
    }
    this.state = 'finished';
    this.summary = summary;
  }

  dispose(): void {
    this.state = 'disposed';
  }
}

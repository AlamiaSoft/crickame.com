import { VERTICAL_FIXED_DT } from './vertical-climb-sim';
import { resolveStudioWorldDriver } from './world-driver-registry';
import type {
  GamePackageV2,
  StudioGridCommand,
  StudioHeadlessBotResult,
  StudioSimulationInput,
  StudioSimulationOptions,
  StudioSimulationSnapshot,
  StudioWorldDriver,
  StudioWorldRuntimeInstance,
} from './types';

export const FIXED_DT = VERTICAL_FIXED_DT;

export class StudioSimulation implements StudioWorldRuntimeInstance {
  private readonly driver: StudioWorldDriver;
  private readonly runtime: StudioWorldRuntimeInstance;

  constructor(pkg: GamePackageV2, options?: StudioSimulationOptions) {
    this.driver = resolveStudioWorldDriver(pkg);
    this.runtime = this.driver.createRuntime(pkg, options);
  }

  public getDriver(): StudioWorldDriver {
    return this.driver;
  }

  public step(input: StudioSimulationInput = {}, dt = FIXED_DT): StudioSimulationSnapshot {
    return this.runtime.step(input, dt);
  }

  public getSnapshot(): StudioSimulationSnapshot {
    return this.runtime.getSnapshot();
  }

  public getReplayHash(): string {
    return this.runtime.getReplayHash();
  }

  public getCoPilotInput(skillTier: 'novice' | 'skilled' = 'skilled'): StudioSimulationInput | undefined {
    return this.runtime.getCoPilotInput?.(skillTier);
  }

  public getCoPilotGridCommand(): StudioGridCommand | undefined {
    return this.runtime.getCoPilotInput?.('skilled')?.gridCommand;
  }

  public runHeadlessBot(
    durationSec = 60,
    skillTier: 'novice' | 'skilled' = 'skilled'
  ): StudioHeadlessBotResult {
    return this.runtime.runHeadlessBot(durationSec, skillTier);
  }
}

export function createStudioSimulation(
  pkg: GamePackageV2,
  options?: StudioSimulationOptions
): StudioSimulation {
  return new StudioSimulation(pkg, options);
}

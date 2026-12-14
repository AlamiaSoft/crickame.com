/**
 * Reusable OOP Entity Hierarchy for Side-Scrolling / Action Stage Games
 *
 * Provides encapsulated abstract base classes so concrete games can define
 * polymorphic enemies, hazards, and interactive props with distinct AI & visuals.
 */

import type { BoundingBox, EntityUpdateContext } from './types';

export abstract class BaseStageEntity {
  public readonly id: number;
  public x: number;
  public y: number; // height offset above ground (0 = resting on track/floor)
  public width: number;
  public height: number;
  public vx = 0;
  public vy = 0;
  public alive = true;
  public triggered = false;
  public grazed = false;
  public phase = 0;

  constructor(params: {
    id: number;
    x: number;
    y: number;
    width: number;
    height: number;
    vx?: number;
    vy?: number;
    phase?: number;
  }) {
    this.id = params.id;
    this.x = params.x;
    this.y = params.y;
    this.width = params.width;
    this.height = params.height;
    this.vx = params.vx ?? 0;
    this.vy = params.vy ?? 0;
    this.phase = params.phase ?? 0;
  }

  public getBounds(groundY: number): BoundingBox {
    return {
      left: this.x,
      right: this.x + this.width,
      top: groundY - this.y - this.height,
      bottom: groundY - this.y,
    };
  }

  public isOffscreen(leftMargin = 160): boolean {
    return this.x + this.width < -leftMargin;
  }

  public abstract update(ctx: EntityUpdateContext): void;
  public abstract render(ctx: CanvasRenderingContext2D, groundY: number): void;
}

export abstract class BaseEnemyEntity extends BaseStageEntity {
  public readonly archetype: string;
  public readonly displayName: string;
  public hp: number;
  public readonly maxHp: number;
  public readonly scoreValue: number;
  public readonly infernoReward: number;
  public readonly smashLabel: string;
  public readonly damageReason: string;
  public readonly accentColor: string;
  public hitFlash = 0;

  constructor(params: {
    id: number;
    archetype: string;
    displayName: string;
    x: number;
    y: number;
    width: number;
    height: number;
    vx?: number;
    vy?: number;
    phase?: number;
    hp?: number;
    scoreValue: number;
    infernoReward: number;
    smashLabel: string;
    damageReason: string;
    accentColor: string;
  }) {
    super(params);
    this.archetype = params.archetype;
    this.displayName = params.displayName;
    this.maxHp = Math.max(1, params.hp ?? 1);
    this.hp = this.maxHp;
    this.scoreValue = params.scoreValue;
    this.infernoReward = params.infernoReward;
    this.smashLabel = params.smashLabel;
    this.damageReason = params.damageReason;
    this.accentColor = params.accentColor;
  }

  /**
   * Template method: advances common scroll, timers, and delegates specialized
   * movement/AI behavior to subclasses via onUpdateAI().
   */
  public override update(ctx: EntityUpdateContext): void {
    this.x -= ctx.scrollDx;
    this.phase += ctx.dt * 4.8;
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - ctx.dt);
    }
    this.onUpdateAI(ctx);
  }

  /**
   * Applies damage to this enemy. Returns true if the enemy is defeated.
   */
  public takeDamage(amount = 1): boolean {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.25;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  }

  /**
   * Subclasses can report whether defeating them mid-air earns a special bonus label.
   */
  public getDefeatBanner(): string {
    return this.smashLabel;
  }

  protected abstract onUpdateAI(ctx: EntityUpdateContext): void;
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isCoPilotAuthorized,
  setRuntimeAdminSessionToken,
} from '../src/arcade-suite/game/coPilotAccess';
import {
  createBuiltinArcadeCoPilotAdapter,
  pickBestHordeUpgradeId,
} from '../src/arcade-suite/game/coPilotTester';
import type { ArcadeEngineRefs } from '../src/arcade-suite/game/engineMount';

function makeEmptyRefs(overrides?: Partial<ArcadeEngineRefs>): ArcadeEngineRefs {
  return {
    slice: { current: null },
    merge: { current: null },
    orbit: { current: null },
    horde: { current: null },
    ricochet: { current: null },
    stack: { current: null },
    flip: { current: null },
    golf: { current: null },
    carrom: { current: null },
    ludo: { current: null },
    classic_ludo: { current: null },
    ...overrides,
  };
}

function makeFakeCanvas(): HTMLCanvasElement {
  return {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }),
  } as unknown as HTMLCanvasElement;
}

describe('Co-Pilot Dev/Admin Access Guard & TinyHorde Reward Auto-Collection', () => {
  afterEach(() => {
    setRuntimeAdminSessionToken(null);
    vi.unstubAllGlobals();
  });

  it('blocks Co-Pilot on production hosts unless an admin session token is active', () => {
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'play.gamepad.win', adminToken: null })).toBe(false);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'gamepad.win', adminToken: null })).toBe(false);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'crickiq-web.workers.dev', adminToken: null })).toBe(false);

    expect(isCoPilotAuthorized({ isDev: true, hostname: 'play.gamepad.win', adminToken: null })).toBe(true);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'localhost', adminToken: null })).toBe(true);
    expect(isCoPilotAuthorized({ isDev: false, hostname: '127.0.0.1', adminToken: null })).toBe(true);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'platformadmin.gamepad.win', adminToken: null })).toBe(true);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'admin.gamepad.win', adminToken: null })).toBe(true);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'play.gamepad.win', adminToken: 'admin-jwt-123' })).toBe(true);

    setRuntimeAdminSessionToken('runtime-admin-token');
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'play.gamepad.win' })).toBe(true);
    setRuntimeAdminSessionToken(null);
    expect(isCoPilotAuthorized({ isDev: false, hostname: 'play.gamepad.win' })).toBe(false);
  });

  it('prioritizes optimal TinyHorde upgrades and Hull Repair when HP is low', () => {
    expect(pickBestHordeUpgradeId(['thrusters', 'twin_barrel', 'vitality'], false)).toBe('twin_barrel');
    expect(pickBestHordeUpgradeId(['thrusters', 'chain_arc', 'overclock'], false)).toBe('overclock');
    expect(pickBestHordeUpgradeId(['thrusters', 'twin_barrel', 'vitality'], true)).toBe('vitality');
    expect(pickBestHordeUpgradeId([], false)).toBeNull();
  });

  it('automatically clicks the best Horde upgrade card during LEVEL_UP and steers toward XP gems while evading', () => {
    const clicked: string[] = [];
    const fakeButtons = [
      { dataset: { hordeUpgradeOption: 'thrusters' }, click: () => clicked.push('thrusters') },
      { dataset: { hordeUpgradeOption: 'twin_barrel' }, click: () => clicked.push('twin_barrel') },
      { dataset: { hordeUpgradeOption: 'vitality' }, click: () => clicked.push('vitality') },
    ];
    vi.stubGlobal('document', {
      querySelectorAll: (sel: string) =>
        sel === '[data-horde-upgrade-option]' ? fakeButtons : [],
    });

    const pointerMoves: Array<{ x: number; y: number }> = [];
    const mockHorde = {
      handlePointerDown: vi.fn(),
      handlePointerMove: (_id: number, x: number, y: number) => pointerMoves.push({ x, y }),
      handlePointerUp: vi.fn(),
      getBotSnapshot: () => ({
        state: 'LEVEL_UP' as const,
        viewWidth: 400,
        viewHeight: 800,
        playerX: 0,
        playerY: 0,
        hp: 5,
        maxHp: 6,
        enemies: [{ x: -50, y: 0, radius: 18 }],
        gems: [{ x: 80, y: 0, value: 1 }],
      }),
    };

    let status: 'PLAYING' | 'LEVEL_UP' = 'LEVEL_UP';
    const adapter = createBuiltinArcadeCoPilotAdapter({
      activeGame: 'horde',
      refs: makeEmptyRefs({ horde: { current: mockHorde as any } }),
      getCanvas: makeFakeCanvas,
      getTelemetry: () => ({ score: 42, status }),
      onReset: vi.fn(),
    });

    // Wait tick before 0.42s delay
    const waitDecision = adapter.step(0.2);
    expect(waitDecision.acted).toBe(false);
    expect(clicked).toHaveLength(0);

    // Trigger pick after 0.42s delay
    const pickDecision = adapter.step(0.3);
    expect(pickDecision.acted).toBe(true);
    expect(pickDecision.actionLabel).toContain('twin_barrel');
    expect(clicked).toEqual(['twin_barrel']);

    // Resume PLAYING: should steer right (+X) toward XP gem and away from left (-X) enemy
    status = 'PLAYING';
    const moveDecision = adapter.step(0.05);
    expect(moveDecision.acted).toBe(true);
    expect(moveDecision.cursorNorm!.x).toBeGreaterThan(0.5);
    expect(pointerMoves.length).toBeGreaterThan(0);
  });

  it('uses direct roll/move actions for Turbo Ludo and Classic Ludo, and open-board aim for Carrom', () => {
    const ludoTrigger = vi.fn();
    const classicSpace = vi.fn();
    const carromDown = vi.fn();

    const ludoAdapter = createBuiltinArcadeCoPilotAdapter({
      activeGame: 'ludo',
      refs: makeEmptyRefs({ ludo: { current: { triggerAction: ludoTrigger } as any } }),
      getCanvas: makeFakeCanvas,
      getTelemetry: () => ({ score: 0, status: 'PLAYING' }),
      onReset: vi.fn(),
    });
    expect(ludoAdapter.step(0.9).acted).toBe(true);
    expect(ludoTrigger).toHaveBeenCalledTimes(1);

    const classicAdapter = createBuiltinArcadeCoPilotAdapter({
      activeGame: 'classic_ludo',
      refs: makeEmptyRefs({ classic_ludo: { current: { handleSpaceAction: classicSpace } as any } }),
      getCanvas: makeFakeCanvas,
      getTelemetry: () => ({ score: 0, status: 'PLAYING' }),
      onReset: vi.fn(),
    });
    expect(classicAdapter.step(0.9).acted).toBe(true);
    expect(classicSpace).toHaveBeenCalledTimes(1);

    const carromAdapter = createBuiltinArcadeCoPilotAdapter({
      activeGame: 'carrom',
      refs: makeEmptyRefs({
        carrom: {
          current: {
            handlePointerDown: carromDown,
            handlePointerMove: vi.fn(),
            handlePointerUp: vi.fn(),
          } as any,
        },
      }),
      getCanvas: makeFakeCanvas,
      getTelemetry: () => ({ score: 0, status: 'PLAYING' }),
      onReset: vi.fn(),
    });
    const shot = carromAdapter.step(1.5);
    expect(shot.dragFromNorm?.y).toBeCloseTo(0.52, 2);
    expect(carromDown).toHaveBeenCalledTimes(1);
  });
});

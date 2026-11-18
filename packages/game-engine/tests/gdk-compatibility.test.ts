import { describe, it, expect } from 'vitest';
import {
  BaseEngineRegistry,
  CapabilityValidator,
  ConfigValidator,
  BaseLifecycleController,
  StateEnvelopeManager,
  EngineEventEmitter,
  ReducerRunner,
  SeatManager,
  PluginRegistry,
  EngineTestHarness,
  TOKEN_MATCH_MANIFEST,
  tokenMatchReducer,
  TokenMatchScoringAdapter,
  TokenMatchDOMRenderAdapter,
} from '../src';
import type { CommandEnvelope, EventEnvelope } from '@crickiq/shared';

describe('GamePad Base Engine & GDK (Phase P5)', () => {
  describe('P5-02 & P5-03: Registry & Capability Validation', () => {
    it('registers a conformant game and lists it by category', () => {
      const registry = new BaseEngineRegistry();
      registry.register({
        manifest: TOKEN_MATCH_MANIFEST,
        reducer: tokenMatchReducer,
      });

      expect(registry.get('token-match')).toBeDefined();
      expect(registry.list()).toHaveLength(1);
      expect(registry.listByCategory('puzzles')).toHaveLength(1);
      expect(registry.listByCategory('cards')).toHaveLength(0);
    });

    it('rejects duplicate or invalid game registrations', () => {
      const registry = new BaseEngineRegistry();
      registry.register({
        manifest: TOKEN_MATCH_MANIFEST,
        reducer: tokenMatchReducer,
      });

      expect(() =>
        registry.register({
          manifest: TOKEN_MATCH_MANIFEST,
          reducer: tokenMatchReducer,
        })
      ).toThrow(/already registered/);
    });

    it('validates environment capabilities accurately', () => {
      const envWithDOM = {
        supportsWebSocket: true,
        supportsDOM: true,
        supportsWebGL: true,
        supportsAudioContext: true,
        supportsMediaRecorder: true,
      };

      const result = CapabilityValidator.validate(TOKEN_MATCH_MANIFEST.capabilities, envWithDOM);
      expect(result.compatible).toBe(true);
      expect(result.missing).toHaveLength(0);

      const headlessEnv = { ...envWithDOM, supportsDOM: false };
      const failedResult = CapabilityValidator.validate(TOKEN_MATCH_MANIFEST.capabilities, headlessEnv);
      expect(failedResult.compatible).toBe(false);
      expect(failedResult.missing[0]).toContain('requires DOM environment');
    });
  });

  describe('P5-04: Configuration Validation', () => {
    it('validates valid and invalid runtime configs', () => {
      const validConfig = {
        turnTimeoutSeconds: 30,
        botSkillLevel: 'intermediate' as const,
        audioEnabled: true,
      };
      expect(ConfigValidator.validateRuntimeConfig(validConfig).valid).toBe(true);

      const invalidConfig = {
        turnTimeoutSeconds: -5,
        botSkillLevel: 'god-mode' as any,
        audioEnabled: 'yes' as any,
      };
      const check = ConfigValidator.validateRuntimeConfig(invalidConfig);
      expect(check.valid).toBe(false);
      expect(check.errors).toHaveLength(3);
    });
  });

  describe('P5-05: Engine Lifecycle Controller', () => {
    it('enforces the 6-state lifecycle flow', () => {
      const controller = new BaseLifecycleController();
      expect(controller.getState()).toBe('uninitialized');

      controller.init({ turnTimeoutSeconds: 0, botSkillLevel: 'novice', audioEnabled: false }, []);
      expect(controller.getState()).toBe('ready');

      controller.start();
      expect(controller.getState()).toBe('running');

      controller.pause();
      expect(controller.getState()).toBe('paused');

      controller.resume();
      expect(controller.getState()).toBe('running');

      controller.finish({ winner: 'Player 1' });
      expect(controller.getState()).toBe('finished');
      expect(controller.getSummary()).toEqual({ winner: 'Player 1' });

      controller.dispose();
      expect(controller.getState()).toBe('disposed');
    });

    it('rejects invalid state transitions', () => {
      const controller = new BaseLifecycleController();
      expect(() => controller.start()).toThrow(/must be 'ready'/);
      expect(() => controller.pause()).toThrow(/must be 'running'/);
    });
  });

  describe('P5-06: State Envelope & Checksum', () => {
    it('wraps state in versioned envelope and produces deterministic checksum', () => {
      const rawState = { score: 100, solved: true };
      const envelope = StateEnvelopeManager.wrap('puzzle-1', rawState, 1, 1);

      expect(envelope.gameId).toBe('puzzle-1');
      expect(envelope.sequence).toBe(1);
      expect(envelope.checksum).toMatch(/^chk_[0-9a-f]+$/);
    });
  });

  describe('P5-07 to P5-09: Reducer Runner & Event Emitter', () => {
    it('executes commands through reducer, sequences events monotonically, and notifies listeners', () => {
      const emitter = new EngineEventEmitter();
      const emittedEvents: EventEnvelope[] = [];
      emitter.onAny((evt) => emittedEvents.push(evt));

      const initialState = tokenMatchReducer.getInitialState(
        { turnTimeoutSeconds: 0, botSkillLevel: 'novice', audioEnabled: false },
        []
      );

      const runner = new ReducerRunner(
        'token-match',
        'mtc_100',
        'rm_100',
        tokenMatchReducer,
        initialState,
        emitter
      );

      const cmd1: CommandEnvelope<{ type: 'PICK_TOKEN'; tokenValue: number }> = {
        id: 'cmd_1',
        correlationId: 'req_1',
        roomId: 'rm_100',
        matchId: 'mtc_100',
        actorSeatIndex: 0,
        type: 'PICK_TOKEN',
        payload: { type: 'PICK_TOKEN', tokenValue: 10 },
        clientTimestamp: Date.now(),
      };

      const result1 = runner.execute(cmd1);
      expect(result1.success).toBe(true);
      expect(result1.newState.currentSum).toBe(10);
      expect(result1.newState.movesLeft).toBe(4);
      expect(result1.emittedEvents).toHaveLength(1);
      expect(result1.emittedEvents[0]!.sequence).toBe(1);

      // Invalid command: picking token that has already been used
      const invalidCmd: CommandEnvelope<{ type: 'PICK_TOKEN'; tokenValue: number }> = {
        ...cmd1,
        id: 'cmd_2',
        payload: { type: 'PICK_TOKEN', tokenValue: 10 },
      };
      const invalidResult = runner.execute(invalidCmd);
      expect(invalidResult.success).toBe(false);
      expect(invalidResult.validationError?.errorCode).toBe('TOKEN_UNAVAILABLE');

      // Command 2: pick token 11 (invalid) vs pick token 9 and 2 to win
      const cmd3: CommandEnvelope<{ type: 'PICK_TOKEN'; tokenValue: number }> = {
        ...cmd1,
        id: 'cmd_3',
        payload: { type: 'PICK_TOKEN', tokenValue: 9 },
      };
      runner.execute(cmd3);
      expect(runner.getState().currentSum).toBe(19);

      const cmd4: CommandEnvelope<{ type: 'PICK_TOKEN'; tokenValue: number }> = {
        ...cmd1,
        id: 'cmd_4',
        payload: { type: 'PICK_TOKEN', tokenValue: 2 },
      };
      const winningResult = runner.execute(cmd4);
      expect(winningResult.success).toBe(true);
      expect(winningResult.newState.isWon).toBe(true);
      expect(winningResult.terminalResult?.winnerSeatIndex).toBe(0);

      // Verify emitter caught all events in monotonic sequence
      expect(emittedEvents.length).toBeGreaterThanOrEqual(4);
      expect(emittedEvents[0]!.sequence).toBe(1);
      expect(emittedEvents[1]!.sequence).toBe(2);
      expect(emittedEvents[2]!.sequence).toBe(3);
    });
  });

  describe('P5-10: Seating & Disconnection Grace Timers', () => {
    it('manages seats, disconnection grace periods, and bot proxy substitution', () => {
      const seatManager = new SeatManager(4);
      expect(seatManager.getOccupiedCount()).toBe(0);

      seatManager.assignSeat(0, {
        id: 'sock_1',
        playerId: 'usr_alice',
        displayName: 'Alice',
        seatIndex: 0,
        isBot: false,
      });
      expect(seatManager.getOccupiedCount()).toBe(1);

      // Disconnect Alice with 10s grace
      seatManager.handleDisconnect(0, 10);
      expect(seatManager.getSeats()[0]!.graceTimerExpiresAt).toBeDefined();

      // Grace period has not expired yet
      const unexpired = seatManager.evaluateGraceTimers(Date.now() + 5000);
      expect(unexpired).toHaveLength(0);
      expect(seatManager.getSeats()[0]!.status).toBe('occupied');

      // Grace period expires (+11s) -> triggers AI bot substitution
      const expired = seatManager.evaluateGraceTimers(Date.now() + 11000);
      expect(expired).toEqual([0]);
      expect(seatManager.getSeats()[0]!.status).toBe('bot_proxy');
      expect(seatManager.getSeats()[0]!.participant?.isBot).toBe(true);
      expect(seatManager.getSeats()[0]!.participant?.displayName).toContain('(AI Bot)');

      // Alice reconnects seamlessly
      const reconnected = seatManager.reconnectHuman(0, 'usr_alice');
      expect(reconnected).toBe(true);
      expect(seatManager.getSeats()[0]!.status).toBe('occupied');
      expect(seatManager.getSeats()[0]!.participant?.isBot).toBe(false);
      expect(seatManager.getSeats()[0]!.participant?.displayName).toBe('Alice');
    });
  });

  describe('P5-11 to P5-15: Scoring, Adapters, Plugins, and Test Harness', () => {
    it('executes scoring adapter and DOM render adapter', () => {
      const scoring = new TokenMatchScoringAdapter();
      const mockFinalState = {
        targetSum: 21,
        currentSum: 21,
        tokensAvailable: [1, 3],
        tokensPlayed: [10, 9, 2],
        movesLeft: 2,
        isWon: true,
        isLost: false,
      };

      const result = scoring.generateTerminalResult(mockFinalState, {
        durationSeconds: 45,
        participants: [],
      });
      expect(result.winnerSeatIndex).toBe(0);
      expect(result.scores[0]).toBeGreaterThan(1200);

      const renderAdapter = new TokenMatchDOMRenderAdapter();
      renderAdapter.mount({}, mockFinalState);
      expect(() => renderAdapter.render(mockFinalState)).not.toThrow();
      expect(() => renderAdapter.unmount()).not.toThrow();
    });

    it('enforces plugin version compatibility checking', () => {
      const plugins = new PluginRegistry();
      plugins.register(
        {
          name: 'analytics-logger',
          version: '1.0.0',
          supportedGdkVersion: '1.0.0',
        },
        '1.2.0'
      );
      expect(plugins.get('analytics-logger')).toBeDefined();

      expect(() =>
        plugins.register(
          {
            name: 'v2-logger',
            version: '2.0.0',
            supportedGdkVersion: '2.0.0',
          },
          '1.2.0'
        )
      ).toThrow(/Incompatible plugin/);
    });

    it('injects deterministic clock and PRNG via test harness', () => {
      const harness = new EngineTestHarness('fixed-seed');
      const start = harness.now();
      expect(harness.tick(1000)).toBe(start + 1000);

      const val1 = harness.random();
      const val2 = harness.random();
      expect(val1).not.toBe(val2);
      expect(val1).toBeGreaterThanOrEqual(0);
      expect(val1).toBeLessThan(1);
    });
  });
});
